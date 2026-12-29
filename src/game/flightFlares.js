import * as THREE from 'three';

// Preserve the sprite projection, gradient, fog and logarithmic depth used by
// individual sprites. Each nozzle or laser head supplies its camera-space centre,
// billboard dimensions, rotation, anchor and RGBA.
const capacity = 128;
const stride = 11;
const vertexShader = `
    attribute vec3 nozzlePosition;
    attribute vec4 nozzleShape;
    attribute vec4 nozzleColour;
    varying vec4 tint;
    varying vec2 vMapUv;
    varying float vNozzle;
    #include <common>
    #include <fog_pars_vertex>
    #include <logdepthbuf_pars_vertex>
    void main() {
        tint = nozzleColour;
        vMapUv = uv;
        vNozzle = nozzleShape.w;
        vec2 p = (position.xy + vec2(.5-vNozzle,0.)) * nozzleShape.xy;
        float c = cos(nozzleShape.z), s = sin(nozzleShape.z);
        vec4 mvPosition = vec4(nozzlePosition,1.);
        mvPosition.xy += mat2(c,s,-s,c) * p;
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
    }`;

export function exhaustSprite(shader){
    shader.vertexShader='varying float vNozzle;\n'+shader.vertexShader
        .replace('#include <uv_vertex>','#include <uv_vertex>\n vNozzle=center.x;');
    exhaustFragment(shader);
}

function exhaustFragment(shader){
    shader.fragmentShader='varying float vNozzle;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
            float extension=1.-2.*vNozzle;
            float axial=vMapUv.x-vNozzle;
            float tail=max(0.,axial)/(1.-vNozzle);
            float across=(vMapUv.y-.5)*(1.+extension*tail*2.);
            vec2 jetUv=vec2(.5+axial*.5/(axial<0.?vNozzle:1.-vNozzle),.5+across);
            diffuseColor*=texture2D(map,jetUv);
            diffuseColor.a*=1.-smoothstep(.0,1.,tail)*extension;
            diffuseColor.rgb+=extension*vec3(.85,.54,.25)*(1.-smoothstep(.0,.48,abs(across)*2.+abs(axial)*2.));
        `);
}

export function flareBatch(map, exhaust = true) {
    const source = THREE.ShaderLib.sprite;
    const uniforms = THREE.UniformsUtils.clone(source.uniforms);
    uniforms.map.value = map;
    const material = new THREE.ShaderMaterial({
        uniforms, vertexShader, defines:{USE_MAP:1}, fog:exhaust, toneMapped:exhaust, transparent:true,
        blending:THREE.AdditiveBlending, depthWrite:false,
        fragmentShader:'varying vec4 tint;\n'+source.fragmentShader.replace('vec4( diffuse, opacity )','tint')
    });
    if(exhaust)exhaustFragment(material);
    const quad = new THREE.PlaneGeometry(1,1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(quad.index);
    geometry.setAttribute('position',quad.attributes.position);
    geometry.setAttribute('uv',quad.attributes.uv);
    const data = new THREE.InstancedInterleavedBuffer(new Float32Array(stride*capacity), stride);
    data.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('nozzlePosition',new THREE.InterleavedBufferAttribute(data,3,0));
    geometry.setAttribute('nozzleShape',new THREE.InterleavedBufferAttribute(data,4,3));
    geometry.setAttribute('nozzleColour',new THREE.InterleavedBufferAttribute(data,4,7));
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = exhaust ? 'Engine nozzles' : 'Laser heads';
    mesh.userData.borrowedWarmupTextures = true;
    mesh.frustumCulled = mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {};
    return mesh;
}

// Scene.onBeforeRender runs after Three updates the interpolated transforms,
// before it builds the render list. Hide individual sprites for this draw only.
export class FlightFlares {
    batches = new Map();
    hidden = [];
    centre = new THREE.Vector3();

    begin(scene,ships,bolts) {
        this.bolts = bolts;
        this.ships = ships;
        this.previous = scene.onBeforeRender;
        scene.onBeforeRender = this.collect;
    }
    collect = (renderer,scene,camera,target) => {
        this.previous?.call(scene,renderer,scene,camera,target);
        if (this.bolts) {
            for (const bolt of this.bolts) {
                if (bolt.visible && bolt.parent?.visible) this.submit(bolt.children[2],camera,false);
            }
        }
        if (this.ships) for (const ship of this.ships.values()) {
            const ports = ship.userData.engineFlares;
            if (!ship.visible || !ports?.length || !ship.parent?.visible) continue;
            const parent = ports[0].parent;
            if (!parent?.visible) continue;
            for (const flare of ports) this.submit(flare,camera,true);
        }
        for (const batch of this.batches.values()) {
            const geometry = batch.geometry;
            if (!geometry.instanceCount) continue;
            const data = geometry.attributes.nozzlePosition.data;
            data.clearUpdateRanges();
            data.addUpdateRange(0,geometry.instanceCount*stride);
            data.needsUpdate = true;
            scene.add(batch);
        }
    };
    submit(flare,camera,exhaust) {
        if (!flare?.visible || !flare.material.visible) return;
        const map = flare.material.map;
        if (!map?.userData.shared) return;
        let batch = this.batches.get(map);
        if (!batch) {
            batch = flareBatch(map,exhaust);
            this.batches.set(map,batch);
        }
        const geometry = batch.geometry;
        if (geometry.instanceCount === capacity) return;
        const m = flare.matrixWorld.elements, material = flare.material;
        const p = this.centre.set(m[12],m[13],m[14]).applyMatrix4(camera.matrixWorldInverse);
        const values = geometry.attributes.nozzlePosition.data.array;
        const i = stride*geometry.instanceCount++;
        values[i] = p.x;
        values[i+1] = p.y;
        values[i+2] = p.z;
        values[i+3] = Math.sqrt(m[0]*m[0]+m[1]*m[1]+m[2]*m[2]);
        values[i+4] = Math.sqrt(m[4]*m[4]+m[5]*m[5]+m[6]*m[6]);
        values[i+5] = material.rotation;
        values[i+6] = flare.center.x;
        material.color.toArray(values,i+7);
        values[i+10] = material.opacity;
        flare.visible = false;
        this.hidden.push(flare);
        if (i===0) batch.matrixWorld.copyPosition(flare.matrixWorld);
    }
    end(scene) {
        scene.onBeforeRender = this.previous;
        this.bolts = this.ships = this.previous = undefined;
        for (const flare of this.hidden) flare.visible = true;
        this.hidden.length = 0;
        for (const mesh of this.batches.values()) {
            mesh.removeFromParent();
            mesh.geometry.instanceCount = 0;
        }
    }
    dispose() {
        for (const mesh of this.batches.values()) {
            mesh.geometry.dispose();
            mesh.material.dispose();
        }
        this.batches.clear();
    }
}
