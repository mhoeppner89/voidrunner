import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';
import {paleRingDepth,paleRingInnerRadius} from './paleRingBands.js';
import {iceBodyGeometry} from './paleIceGeometry.js';
import {iceSurfaceTexture,iceSurfaceVertex,iceSurfaceFragment} from './paleIcePaint.js';
import {paleRingMist} from './paleRingMist.js';
import {seededRandom} from './random.js';

// Optical-depth slices give translucent material an actual depth test against
// hulls, weapons and Cantle on both flight depth paths. Their combined optical
// depth is independent of the number of slices. Nearby material resolves into
// individual bodies before a slice crosses the pilot.
export function createPaleRing(host, field, sunPosition, touchDevice) {
    const root=new THREE.Group(), inner=paleRingInnerRadius(host), outer=field.ringOuterRadius;
    const samples=2048, profile=new Uint8Array(samples*4);
    for(let i=0;i<samples;i++){
        const u=(i+.5)/samples;
        profile[i*4]=Math.round(127*paleRingDepth(u));
        // Broad density for close haze. Average over the width of a dust
        // stream so fine radial structure never projects as converging lines.
        let sum=0;
        for(let tap=-6;tap<=6;tap++)sum+=(7-Math.abs(tap))*paleRingDepth(u+tap*.008);
        profile[i*4+1]=Math.round(165*sum/49);
        profile[i*4+3]=255;
    }
    const bands=new THREE.DataTexture(profile,samples,1);
    bands.magFilter=bands.minFilter=THREE.LinearFilter;
    bands.needsUpdate=true;
    const uniforms={
        nearMix:{value:0},minerals:{value:iceSurfaceTexture()},depthScale:{value:1}, bands:{value:bands}, limits:{value:new THREE.Vector2(inner,outer)},
        sun:{value:new THREE.Vector3(...sunPosition).sub(new THREE.Vector3(...host.position)).normalize()},
        eye:{value:new THREE.Vector3()}, clock:{value:0},
    };
    const density=`
        uniform sampler2D bands;
        uniform vec2 limits;
        float depthAt(vec2 p) {
            float u=(length(p)-limits.x)/(limits.y-limits.x);
            return texture2D(bands,vec2(clamp(u,0.,1.),.5)).r*2.;
        }`;
    const material=createFlightEffectMaterial({uniforms,transparent:true,side:THREE.DoubleSide,
        forceSinglePass:true,depthWrite:false,
        vertexShader:`varying vec3 here; varying float weight;
            attribute float layerWeight;
            void main(){here=position;weight=layerWeight;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:density+`
            uniform vec3 eye,sun;uniform float depthScale,nearMix;
            varying vec3 here; varying float weight;
            void main(){
                vec3 ray=here-eye;float d=length(ray);ray/=max(1.,d);
                float grazing=abs(ray.y);
                if(d<=480. || grazing<=.001)discard;
                float ripple=18.*sin(here.z*.00051+here.x*.00013)+9.*sin(here.z*.00131);
                float tau=depthAt(here.xz+normalize(here.xz)*ripple);
                float fade=smoothstep(480.,6800.,d)*smoothstep(.001,.065,grazing);
                float a=(1.-nearMix)*(1.-exp(-tau*weight*depthScale*fade/max(.22,grazing)));
                if(a<.002)discard;
                float along=dot(here,sun);
                float shadow=along<0.?smoothstep(.94,1.05,length(here-along*sun)/${host.radius.toFixed(1)}):1.;
                float light=.51+.26*step(0.,-ray.y*sun.y)+.65*pow(max(0.,dot(ray,sun)),6.);
                vec3 ice=mix(vec3(.32,.48,.60),vec3(.85,.91,.92),min(1.,tau));
                gl_FragColor=vec4(ice*light*mix(.28,1.,shadow),a);
            }`});
    material.map=bands; // Owned by this location and released with its meshes.
    const positions=[],weights=[],indices=[];
    for(const [height,weight] of [[0,.4],[-62,.23],[62,.23],[-140,.07],[140,.07]]) {
        const start=weights.length;
        for(let i=0;i<=192;i++){
            const angle=i*Math.PI/96;
            for(const r of [inner,outer]) {
                positions.push(r*Math.cos(angle),height,r*Math.sin(angle));weights.push(weight);
            }
            const j=start+i*2;
            if(i<192)indices.push(j,j+1,j+2,j+2,j+1,j+3);
        }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('layerWeight',new THREE.Float32BufferAttribute(weights,1));geo.setIndex(indices);
    const haze=new THREE.Mesh(geo,material);haze.renderOrder=-2;root.add(haze);

    // Recycle a tile in the orbital plane on the GPU. Fade out at the tile
    // boundary before wrapping. Instance matrices never change after upload.
    const wrap=`uniform vec3 eye; uniform float clock;
        vec2 tile(vec2 seed,float span){
            vec2 tangent=vec2(-eye.z,eye.x)/max(1.,length(eye.xz));
            return mod(seed+tangent*mod(clock,65536.)*.9-eye.xz+span*.5,span)-span*.5+eye.xz;
        }`;
    const rng=seededRandom('cantle crushed ice');
    const ice=createFlightEffectMaterial({uniforms,defines:touchDevice?{ICE_COMPACT:1}:{},
        vertexShader:density+wrap+iceSurfaceVertex+`
            void main(){
                vec3 center=instanceMatrix[3].xyz;
                center.xz=tile(center.xz,3600.);
                float tau=depthAt(center.xz);
                float range=length(center-eye);
                float scale=smoothstep(0.,.48,tau)*(1.-smoothstep(1350.,1780.,range));
                mat3 basis=mat3(instanceMatrix);
                vec3 p=center+basis*position*scale;
                setIceSurface(basis,eye-p);
                gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
            }`,fragmentShader:iceSurfaceFragment});
    ice.map=uniforms.minerals.value;
    const part=new THREE.Object3D();
    function debris(variant,detail,count,minimum,span){
        const mesh=new THREE.InstancedMesh(iceBodyGeometry(variant,detail),ice,count);
        for(let i=0;i<count;i++){
            part.position.set(rng()*3600,(rng()-rng())*220,rng()*3600);
            const size=minimum+span*rng()**2;
            // Stubby aggregates, slivers and occasional spalled plates.
            const shape=i%9;
            part.scale.set(size*(shape===2?2.1:.7+rng()*.58),
                size*(shape===1?.26:.59+rng()*.48),size*(.78+rng()*.48));
            part.rotation.set(rng()*6,rng()*6,rng()*6);
            part.updateMatrix();mesh.setMatrixAt(i,part.matrix);
        }
        mesh.frustumCulled=false;root.add(mesh);return mesh;
    }
    const chips=debris(2,0,touchDevice?255:1050,.2,2.4);
    const chunks=debris(4,1,touchDevice?65:250,2.4,6.8);

    // Debris shed from the ridge. This cluster stays at its real orbital
    // coordinates when the camera moves, including across recycling tiles.
    const fragments=new THREE.InstancedMesh(iceBodyGeometry(3,2),paleBergMaterial(sunPosition,host.position,touchDevice),30);
    for(let i=0;i<fragments.count;i++){
        const t=rng(), size=2.2+8.6*rng()**2;
        part.position.set(field.orbitRadius+780+145*t+(rng()-.5)*95,
            38+(rng()-.5)*80,720-130*t+(rng()-.5)*100);
        part.scale.set(size*(i%5===0?1.82:1.04),size*(i%6===0?.34:.86),size);
        part.rotation.set(rng()*6,rng()*6,rng()*6);part.updateMatrix();fragments.setMatrixAt(i,part.matrix);
    }
    fragments.computeBoundingSphere();root.add(fragments);
    const mist=paleRingMist(uniforms,touchDevice);root.add(mist);
    const grains=new THREE.BufferGeometry(), offsets=new Float32Array(400*3);
    for(let i=0;i<offsets.length;i++)offsets[i]=rng()*96;
    grains.setAttribute('position',new THREE.BufferAttribute(offsets,3));
    const frost=new THREE.Points(grains,createFlightEffectMaterial({uniforms,transparent:true,depthWrite:false,
        vertexShader:density+wrap+`varying float alpha;
            void main(){vec3 p=mod(position-eye+48.,96.)-48.;
                float dist=length(p);vec3 world=p+eye;
                alpha=.68*min(1.,depthAt(world.xz))*(1.-smoothstep(45.,230.,abs(world.y)))
                    *(1.-smoothstep(28.,47.,dist))*smoothstep(1.,5.,dist);
                gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
                gl_PointSize=clamp(28./max(1.,dist),1.,3.);
            }`,fragmentShader:`varying float alpha;void main(){
                gl_FragColor=vec4(.76,.89,1.,alpha*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}`}));
    frost.frustumCulled=false;root.add(frost);
    root.traverse(mesh=>{mesh.raycast=()=>{};});
    const center=new THREE.Vector3(...host.position);
    root.userData.update=(camera,time,quality,adaptiveScale)=>{
        const low=quality==='low', economical=touchDevice || quality==='auto' && adaptiveScale<.85;
        const eye=uniforms.eye.value.copy(camera).sub(center), radius=Math.hypot(eye.x,eye.z);
        uniforms.clock.value=time;
        chunks.visible=Math.abs(eye.y)<2010 && radius>inner-1800 && radius<outer+1800;
        chips.visible=chunks.visible;
        chips.count=touchDevice?(low?135:255):(low?260:economical?440:1050);
        chunks.count=touchDevice?(low?35:65):(low?65:economical?110:250);
        // Keep the approved high-altitude band profile. Inside the annulus
        // replace it completely with the integrated mist.
        const altitude=THREE.MathUtils.smoothstep(Math.abs(eye.y),470,3400);
        const outside=Math.max(inner-radius,radius-outer,0);
        const nearMix=(1-altitude)*(1-THREE.MathUtils.smoothstep(outside,1000,7000));
        uniforms.nearMix.value=nearMix;
        haze.visible=nearMix<.999;
        mist.visible=nearMix>.001;
        mist.position.copy(eye);
        fragments.visible=chunks.visible && eye.distanceToSquared(fragments.boundingSphere.center)<3600*3600;
        const layers=low?2:economical?3:5;
        geo.setDrawRange(low?192*6:0,layers*192*6);
        uniforms.depthScale.value=low?1/.46:layers===3?1/.86:1;
        frost.visible=Math.abs(eye.y)<280 && radius>inner-48 && radius<outer+48;
        grains.setDrawRange(0,touchDevice?(low?64:112):(low?180:400));
    };
    return root;
}

export function paleBergMaterial(sunPosition,hostPosition,touchDevice) {
    const minerals=iceSurfaceTexture();
    const material=createFlightEffectMaterial({
        defines:touchDevice?{ICE_COMPACT:1}:{},
        uniforms:{minerals:{value:minerals},sun:{value:new THREE.Vector3(...sunPosition).sub(new THREE.Vector3(...hostPosition)).normalize()}},
        vertexShader:iceSurfaceVertex+`
            void main(){
                vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
                setIceSurface(mat3(instanceMatrix),cameraPosition-world.xyz);
                gl_Position=projectionMatrix*viewMatrix*world;
            }`,
        fragmentShader:iceSurfaceFragment,
    });
    material.map=minerals;
    return material;
}
