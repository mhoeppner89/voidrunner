import * as THREE from 'three';
import {createFlightRayMaterial} from './flightDepth.js';
import {sunPositionForSystem} from './data.js';

const shadowRadius = 8200;
const extent = 4.65;
const normal = new THREE.Vector3(-.15, .95, .28).normalize();
const up = new THREE.Vector3(0, 1, 0);

// Paint one turn of the flow in polar coordinates. Mipmaps filter the fine
// threads at system distance. Shear the texture coordinates with radius in
// flight so neighbouring orbits gradually slip past one another.
function orbitalPaint(touch) {
    const width=touch?128:192, height=touch?128:160, data=new Uint8Array(width*height*4);
    for(let y=0;y<height;y++){
        const radius=1+(y+.5)*3.45/height;
        for(let x=0;x<width;x++){
            const angle=(x+.5)*Math.PI*2/width;
            const warp=.032*Math.sin(angle*2+radius*2.7)+.021*Math.cos(angle*3-radius);
            const lane=radius+warp;
            const thread=.5+.5*Math.cos(lane*57+1.5*Math.sin(angle+lane*4));
            const filament=.62+.38*Math.cos(angle*3-lane*5.7);
            const ribbon=.5+.5*Math.cos(lane*22+angle+.6*Math.sin(angle*2));
            const knot=Math.max(0,Math.cos(angle*2+radius*3.1))**12
                * Math.exp(-((radius-1.83)**2)/.018);
            const secondKnot=Math.max(0,Math.cos(angle-1.4))**15
                * Math.exp(-((radius-2.56)**2)/.035);
            const gap=(.81+.16*Math.sin(angle+.4))*Math.exp(-((lane-2.18)**2)/.006)
                +(.72+.24*Math.cos(angle*2))*Math.exp(-((lane-2.92)**2)/.018);
            const i=(y*width+x)*4;
            data[i]=255*(.19+.30*ribbon+.50*filament*thread**6);
            data[i+1]=255*(1-gap);
            data[i+2]=255*Math.min(1,knot+.8*secondKnot);
            data[i+3]=255;
        }
    }
    const texture=new THREE.DataTexture(data,width,height);
    texture.wrapS=THREE.RepeatWrapping;
    texture.magFilter=THREE.LinearFilter;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;
    texture.needsUpdate=true;
    return texture;
}

// The back surface only bounds the work. Rays intersect the disk and shadow
// in the disk's own frame, even when the pilot flies inside this sphere.
export function createBlackHole(bearing = sunPositionForSystem('acheron'), touch = false) {
    const material = createFlightRayMaterial({
        transparent:true, side:THREE.BackSide, depthWrite:false, toneMapped:false,
        uniforms:{eye:{value:new THREE.Vector3()}, clock:{value:0}, sky:{value:null}, skyFloor:{value:new THREE.Color()}, paint:{value:orbitalPaint(touch)}},
        vertexShader:`
            varying vec3 localPos, worldRay;
            void main(){
                localPos = position;
                worldRay = (modelMatrix * vec4(position,1.)).xyz - cameraPosition;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
            }`,
        fragmentShader:`
            uniform vec3 eye;
            uniform float clock;
            uniform samplerCube sky;
            uniform vec3 skyFloor;
            uniform sampler2D paint;
            varying vec3 localPos, worldRay;
            uniform mat4 diskFrame;

            vec4 plasma(float r, float az, float velocity){
                float spin=az - clock*.20/(r*sqrt(r));
                vec3 brush=texture2D(paint,vec2(spin*.15915494,(r-1.)/3.45)).rgb;
                float beam=clamp(velocity,-1.,1.);
                float thermalRadius=r - beam*.27 - .30*brush.b;
                vec3 ember=vec3(.31,.006,.0005);
                vec3 orange=vec3(.94,.155,.0015);
                vec3 gold=vec3(1.02,.52,.008);
                vec3 whiteHot=vec3(4.4,3.8,1.9);
                vec3 tint=mix(ember,orange,1.-smoothstep(2.26,3.55,thermalRadius));
                tint=mix(tint,gold,1.-smoothstep(1.68,2.48,thermalRadius));
                tint=mix(tint,whiteHot,1.-smoothstep(1.11,1.47,thermalRadius));
                float glow=(.24+1.34*brush.r+brush.b*1.7)*(.96+.60*beam);
                float body=smoothstep(1.035,1.10,r)*(1.-smoothstep(2.7,4.28,r));
                // Red outer gas and the two thin dust lanes transmit the sky.
                float opacity=body*brush.g*mix(.36,.97,1.-smoothstep(1.8,3.45,r));
                return vec4(tint*glow,opacity);
            }
            void main(){
                vec3 ray = normalize(localPos-eye);
                float along = -dot(eye,ray);
                vec3 impact = eye + ray*along;
                float b = length(impact);
                float dist = length(eye);
                float aa = clamp(fwidth(b),.002,.08);
                float shadow = (1.-smoothstep(1.-aa,1.+aa,b))*step(0.,along);
                vec3 world = normalize(worldRay);
                float forward = -(mat3(viewMatrix)*world).z;
                if(dist<1.){
                    float exitDistance = along+sqrt(max(0.,1.-b*b));
                    flightEyeDepth = max(.081,forward*exitDistance*${shadowRadius.toFixed(1)});
                    gl_FragColor = vec4(0.,0.,0.,1.);
                    return;
                }
                float hit = max(0.,along-sqrt(max(0.,1.-b*b)));
                float depth = shadow>.01 ? max(.0001,hit) : 150.;
                float lens = (1.-smoothstep(2.35,3.8,b))*step(0.,along);
                float alpha = max(lens,shadow);
                vec3 color = vec3(0.);
                if(lens>.001 && shadow<1.){
                    // Strong deflection just outside the capture cone brings a second,
                    // reversed image of the sky into the dark lanes of the disk.
                    vec3 radial = mat3(diskFrame)*impact/max(b,.001);
                    float bend = lens*(5.6/(max(1.,dist)*max(b,.9)) + 4.8/max(.85,b*b*b));
                    vec3 skyRay=world-radial*bend;
                    vec4 skySample=textureCube(sky,skyRay);
                    float magnification=1.+5.2*exp(-1.6*abs(b-2.48));
                    // RGB holds diffuse sky. Alpha isolates tiny point sources, so
                    // the outer streaks can fade without erasing the galaxy.
                    float falloff=1.-smoothstep(1.6,3.55,b);
                    vec3 skyLight=skyFloor+skySample.rgb*magnification
                        +vec3(.85,.91,1.)*skySample.a*falloff*min(magnification,2.1);
                    color=skyLight*(1.-shadow)*lens;
                }
                // The returning images arrive from above and below the far
                // surface. Composite them after that surface but before any
                // gas physically between the observer and the shadow.
                vec3 returning=vec3(0.);
                float atmosphere=0., lowerWindow=0.;
                if(along>0. && b>.85 && b<2.10){
                    vec3 sight=eye/max(dist,.001);
                    vec3 vertical=vec3(0.,1.,0.)-sight*sight.y;
                    float elevation=dot(impact,vertical)/max(b,.001);
                    float height=abs(elevation);
                    float upper=.5+.5*clamp(elevation*8.,-1.,1.)*clamp(sight.y*14.,-1.,1.);
                    float center=1.04+height*mix(.27,.64,upper);
                    float width=.014+height*mix(.043,.100,upper);
                    float offset=(b-center)/width;
                    float altitude=smoothstep(.015,.39,height);
                    float image=exp(-offset*offset)*altitude;
                    float gap=exp(-pow((offset+1.35)*.78,2.))*altitude;
                    float velocity=dot(cross(vec3(0.,1.,0.),sight),impact)/max(b,.01);
                    vec4 farDisk=plasma(1.28+.32*clamp(offset,-.5,2.),atan(impact.z,impact.x+.00001),velocity);
                    float ringWidth=max(.010,aa*.57);
                    float ring=exp(-pow((b-1.008)/ringWidth,2.));
                    float side=.88+.48*velocity;
                    float innerRim=exp(-pow((b-1.045)/(.031+.024*height),2.));
                    returning=farDisk.rgb*image*mix(.67,1.,upper)
                        +side*(vec3(4.3,3.1,1.35)*ring+vec3(.89,.34,.037)*innerRim);
                    atmosphere=clamp((image*.94+gap*.78)+ring*.64,0.,1.);
                    // In an inclined view the lower image shines through the
                    // translucent inner gas; the edge-on foreground stays dense.
                    lowerWindow=(1.-upper)*smoothstep(.20,.64,abs(sight.y))*altitude;
                    if(image+ring>.02)depth=min(depth,max(.01,along));
                }
                color+=vec3(.085,.028,.001)*exp(-4.*abs(b-1.20))*lens*(1.-shadow);
                float foreground=0.;

                // Intersect a thin slab. At grazing incidence sample the
                // closest bright orbit along the segment inside the gas.
                float dy = abs(ray.y)<.00001 ? (ray.y<0.?-.00001:.00001) : ray.y;
                float mid = -eye.y/dy;
                float halfSpan = .075/abs(dy);
                float first = max(0.,mid-halfSpan);
                float last = min(mid+halfSpan,shadow>.5 ? hit : along+4.4);
                if(last>=first && dist>1.){
                    float peak = along-sqrt(max(0.,2.15*2.15-b*b));
                    float t = clamp(mix(peak,mid,smoothstep(.02,.17,abs(dy))),first,last);
                    vec3 gas = eye+t*ray;
                    float r = length(gas.xz);
                    if(r>1.035 && r<4.43){
                        float az = atan(gas.z,gas.x+.00001);
                        vec4 glow = plasma(r,az,dot(vec3(-gas.z,0.,gas.x),-ray)/max(.01,r));
                        float opacity = glow.a * smoothstep(0.,.08,last-first);
                        foreground=opacity*(1.-smoothstep(along-.08,along+.08,t));
                        color = mix(color,glow.rgb,opacity);
                        alpha = mix(alpha,1.,opacity);
                        if(opacity>.01)depth=min(depth,t);
                    }
                }
                color=mix(color, color*(1.-atmosphere)+returning,1.-foreground*(1.-.86*lowerWindow));
                if(alpha<.002) discard;
                flightEyeDepth = max(.081,forward * depth * ${shadowRadius.toFixed(1)});
                gl_FragColor = vec4(color/max(alpha,.001),alpha);
            }`,
    });
    // The lens vanishes at 3.8 shadow radii. Flatten its proxy toward the
    // poles, keeping a margin for the triangulated silhouette.
    const geometry = new THREE.SphereGeometry(extent,touch?12:20,touch?8:14);
    geometry.scale(1,touch?.88:.85,1);
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = 'Acheron black hole';
    mesh.position.fromArray(bearing).multiplyScalar(.13);
    mesh.quaternion.setFromUnitVectors(up,normal);
    mesh.scale.setScalar(shadowRadius);
    mesh.renderOrder = -1;
    mesh.raycast = () => {};
    material.uniforms.diskFrame = {value:new THREE.Matrix4().makeRotationFromQuaternion(mesh.quaternion)};
    mesh.geometry.computeBoundingSphere();
    mesh.updateMatrixWorld();
    return mesh;
}

// Keep the diffuse sky in RGB and star luminance in alpha. Only the baked
// lens image has fewer stars; the ordinary sky keeps its full star field.
export function createLensLayer(source,pointLimit=Infinity) {
    const layer=source.clone(false), material=source.material.clone();
    layer.material=material;
    // Uniform cloning copies textures. Keep the one already on the GPU.
    if(material.uniforms?.paint)material.uniforms.paint.value=source.material.uniforms.paint.value;
    material.blending=THREE.CustomBlending;
    material.blendSrc=source.isPoints?THREE.ZeroFactor:THREE.SrcAlphaFactor;
    material.blendDst=source.isPoints||source.material.blending===THREE.AdditiveBlending
        ? THREE.OneFactor:THREE.OneMinusSrcAlphaFactor;
    material.blendSrcAlpha=source.isPoints?THREE.OneFactor:THREE.ZeroFactor;
    material.blendDstAlpha=THREE.OneFactor;
    if(source.isPoints){
        const {position,color}=source.geometry.attributes;
        const count=Math.min(pointLimit,Math.floor(position.count/2)), rgba=new Float32Array(count*4);
        for(let i=0;i<count;i++){
            rgba[i*4+3]=.2126*color.getX(i)+.7152*color.getY(i)+.0722*color.getZ(i);
        }
        layer.geometry=new THREE.BufferGeometry();
        layer.geometry.setAttribute('position',new THREE.BufferAttribute(position.array.slice(0,count*3),3));
        layer.geometry.setAttribute('color',new THREE.BufferAttribute(rgba,4));
        material.opacity*=.5;
        material.size*=.62;
    }
    return layer;
}

// A black shadow rejects bloom spilling over its foreground disk edge.
// Camera-space cone membership also works at the edge of a wide-angle view.
const viewCenter=new THREE.Vector3();
export function bindBlackHoleShadow(uniforms,camera,mesh) {
    const cone=uniforms.uShadowCone.value;
    if(!mesh){cone.w=2;return;}
    viewCenter.copy(mesh.position).applyMatrix4(camera.matrixWorldInverse);
    const square=viewCenter.lengthSq();
    viewCenter.normalize();
    cone.set(viewCenter.x,viewCenter.y,viewCenter.z,1-shadowRadius*shadowRadius/Math.max(1,square));
    const p=camera.projectionMatrix.elements;
    uniforms.uViewSlopes.value.set(1/p[0],1/p[5],p[8],p[9]);
}

// A static cube of the actual seeded sky. Its galaxy texture, nebulae
// and star positions stay registered to the ordinary flight sky. Only
// sky layers participate, so ships cannot appear twice around the ring.
export function updateBlackHole(flight) {
    const mesh = flight.blackHole;
    if (!mesh?.visible || !flight.viewFrustum.intersectsObject(mesh)) return false;
    const uniforms = mesh.material.uniforms;
    mesh.worldToLocal(uniforms.eye.value.copy(flight.camera.position));
    uniforms.clock.value = flight.skyTime;
    let cache = flight.blackHoleSky;
    if (!cache) {
        const target = new THREE.WebGLCubeRenderTarget(flight.touchDevice?256:512, {depthBuffer:false});
        const scene = new THREE.Scene();
        for (const child of flight.skyRoot.children) {
            if(child.renderOrder<=-10)scene.add(createLensLayer(child));
        }
        cache = flight.blackHoleSky = {target,scene,camera:new THREE.CubeCamera(1,1500000,target)};
        uniforms.sky.value = target.texture;
    }
    const version = flight.galacticBandMaterial.map.version;
    if (cache.version !== version) {
        flight.renderer.getClearColor(uniforms.skyFloor.value);
        const clearAlpha=flight.renderer.getClearAlpha();
        flight.renderer.setClearColor(0,0);
        try { cache.camera.update(flight.renderer,cache.scene); }
        finally { flight.renderer.setClearColor(uniforms.skyFloor.value,clearAlpha); }
        cache.version = version;
    }
    return true;
}
