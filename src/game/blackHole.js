import * as THREE from 'three';
import {createFlightRayMaterial} from './flightDepth.js';
import {sunPositionForSystem} from './data.js';

const shadowRadius = 8200;
const extent = 4.65;
const normal = new THREE.Vector3(-.15, .95, .28).normalize();
const up = new THREE.Vector3(0, 1, 0);

// A small repeating noise field stretches into azimuthal wisps in the
// shader. Bilinear filtering keeps the brushed layers soft on close passes.
function turbulentGrain() {
    const size = 64, data = new Uint8Array(size * size);
    let state = 0xace;
    for (let i=0; i<data.length; ++i) {
        state = (Math.imul(state,1664525) + 1013904223) >>> 0;
        data[i] = state >>> 24;
    }
    const texture = new THREE.DataTexture(data,size,size,THREE.RedFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
}

// The back surface only bounds the work. Rays intersect the disk and shadow
// in the disk's own frame, even when the pilot flies inside this sphere.
export function createBlackHole(bearing = sunPositionForSystem('acheron'), touch = false) {
    const material = createFlightRayMaterial({
        transparent:true, side:THREE.BackSide, depthWrite:false, toneMapped:false,
        defines:touch ? {PHONE_DISK:1} : {},
        uniforms:{eye:{value:new THREE.Vector3()}, clock:{value:0}, sky:{value:null}, grain:{value:turbulentGrain()}},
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
            uniform sampler2D grain;
            varying vec3 localPos, worldRay;
            uniform mat4 diskFrame;

            // Shear the long filaments through shorter broken strands.
            vec4 plasma(float r, float az, float velocity){
                float spin = az - clock * .105 / (max(r,1.)*sqrt(max(r,1.)));
                float ripple = sin(3.*spin + 2.2*r) + .55*sin(6.*spin - 3.6*r);
                vec2 flow = vec2(spin*.15915494, r*.21);
                float knots = texture2D(grain,flow + vec2(r*.042, .018*ripple)).r;
                float phase = r*43. + 2.8*ripple + 2.*spin + 4.*knots;
                float lod = 1.-smoothstep(.6,3.,fwidth(phase));
                float veins = .42 + .48*knots + .22*lod*sin(phase) + .12*sin(r*18. - ripple*2.);
                #ifndef PHONE_DISK
                    veins += .24*texture2D(grain,flow*vec2(2.,2.8) + vec2(.11, .04*knots)).r;
                #endif
                float inner = smoothstep(1.11,1.42,r);
                float edge = 1.-smoothstep(2.35,4.27,r + .10*ripple);
                float heat = exp(-.82*max(r-1.42,0.));
                float beam = clamp(.54+.46*velocity,0.,1.);
                vec3 tint = mix(vec3(.37,.009,.004),vec3(1.32,.23,.031),heat);
                tint = mix(tint,vec3(2.3,1.86,1.35),heat*heat*beam);
                return vec4(tint*veins*(.48+1.24*beam),inner*edge*(.40+.60*heat));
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
                    vec3 bend = mat3(diskFrame)*impact * (2.65*lens/(max(.65,b*b)*max(1.,dist)));
                    color = textureCube(sky,world-bend).rgb*(1.-shadow)*lens;
                }
                // Secondary images crowd the critical curve. Their separation
                // closes toward the poles; the far rim is brighter above the plane.
                if(along>0. && b>.83 && b<1.96){
                    vec3 sight = eye/max(dist,.0001);
                    vec3 vertical = vec3(0.,1.,0.)-sight*sight.y;
                    float height = dot(impact,vertical)/max(b,.001);
                    float upper = .5+.5*clamp(height*8.,-1.,1.)*clamp(sight.y*14.,-1.,1.);
                    float arcSpread = abs(height) * mix(.25,.58,upper);
                    float arcRadius = 1.09 + .52*arcSpread;
                    float arcWidth = .028 + .22*arcSpread;
                    float arcT = (b-arcRadius)/arcWidth;
                    float arc = exp(-arcT*arcT)*abs(height)*step(0.,along);
                    float velocity = dot(cross(vec3(0.,1.,0.),sight),impact)/max(b,.01);
                    vec4 arcLight = plasma(1.56+.42*clamp(arcT,-1.,2.),atan(impact.z,impact.x+.00001),velocity);
                    float ring = exp(-pow((b-1.025)/max(.016,aa),2.))*step(0.,along);
                    color += (arcLight.rgb*arc*mix(.64,1.,upper) + vec3(1.5,.87,.43)*ring)*lens;
                    if(arc+ring>.02)depth=min(depth,max(.01,along));
                }
                color += vec3(.11,.027,.009)*exp(-4.*abs(b-1.18))*lens*(1.-shadow);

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
                    if(r>1.11 && r<4.43){
                        float az = atan(gas.z,gas.x+.00001);
                        vec4 glow = plasma(r,az,dot(vec3(-gas.z,0.,gas.x),-ray)/max(.01,r));
                        float opacity = glow.a * smoothstep(0.,.08,last-first);
                        color = mix(color,glow.rgb,opacity);
                        alpha = mix(alpha,1.,opacity);
                        if(opacity>.01)depth=min(depth,t);
                    }
                }
                if(alpha<.002) discard;
                flightEyeDepth = max(.081,forward * depth * ${shadowRadius.toFixed(1)});
                gl_FragColor = vec4(color/max(alpha,.001),alpha);
            }`,
    });
    // The lens vanishes at 3.8 shadow radii. Flatten its proxy toward the
    // poles, keeping a margin for the triangulated silhouette.
    const geometry = new THREE.SphereGeometry(extent,28,20);
    geometry.scale(1,.85,1);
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

// A static cube of the actual seeded sky. Shared geometry and materials keep
// the galaxy artwork, nebulae and star positions registered to flight. Only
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
            if(child.renderOrder<=-10)scene.add(child.clone(false));
        }
        cache = flight.blackHoleSky = {target,scene,camera:new THREE.CubeCamera(1,1500000,target)};
        uniforms.sky.value = target.texture;
    }
    const version = flight.galacticBandMaterial.map.version;
    if (cache.version !== version) {
        cache.camera.update(flight.renderer,cache.scene);
        cache.version = version;
    }
    return true;
}
