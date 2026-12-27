import * as THREE from '../../vendor/three.module.min.js';
import {applyRockSurface,rockSurfaceMaps} from './asteroidSurface.js';
import {stoneNoise} from './asteroidFieldLayout.js';

export const ASTEROID_FINISH_PALETTES = Object.freeze({
    iron: {base:0xd3cbbf,accent:0xd0a060},
    ice: {base:0x98d6ff,accent:0xe6f4ff},
    dark: {base:0x9e9fa8,accent:0xb0483a},
});

// One field-sized sunlight map. Cache it between updates: the major chunks
// are static, while small drifting casters only need a low-frequency refresh.
export function configureAsteroidShadows(renderer,sun,center,size=1024){
    // Three r179 only checks the upper Z bound. With reversed depth, receivers
    // beyond the light's far plane have negative Z and sample a false shadow.
    // Fix the shared receiver chunk before compiling shadowed field materials.
    const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
    THREE.ShaderChunk.shadowmap_pars_fragment = chunk.replace(
        'inFrustum && shadowCoord.z <= 1.0',
        'inFrustum && shadowCoord.z >= 0.0 && shadowCoord.z <= 1.0',
    );
    const direction=sun.position.clone().sub(sun.target.position).normalize();
    sun.target.position.fromArray(center);sun.target.updateMatrixWorld();
    sun.position.copy(sun.target.position).addScaledVector(direction,6500);
    sun.castShadow=true;
    sun.shadow.mapSize.set(size,size);
    Object.assign(sun.shadow.camera,{left:-2700,right:2700,top:2700,bottom:-2700,near:100,far:12000});
    if (renderer.capabilities?.reversedDepthBuffer) sun.shadow.camera._reversedDepth = true;
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias=renderer.capabilities?.reversedDepthBuffer ? .00045 : -.00045;sun.shadow.normalBias=7;sun.shadow.intensity=.95;
    sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
}

// Keep a soft visibility floor in tunnels, without letting the scene's strong
// ship/station fill flatten unlit rock faces. Direct sunlight is unchanged.
export function applyAsteroidLightResponse(shader){
    // Reuse Three's existing sunlight visibility sample, rather than tracing
    // a second shadow ray. Enclosed rock also receives less artificial fill.
    const lighting=THREE.ShaderChunk.lights_fragment_begin.replace(
        /directLight\.color \*= ([^;]*directionalShadowMap[^;]+);/,
        'float rockShadow=$1; rockSunVisibility=min(rockSunVisibility,rockShadow); directLight.color*=rockShadow;');
    shader.fragmentShader=shader.fragmentShader
        // Both rock finishes have roughness 1. Three adds a nonnegative
        // derivative term and clamps it back to 1. At that endpoint diffuse
        // and specular environment light sample the same normal and mip.
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.roughness = 1.0;')
        .replace('#include <lights_fragment_maps>', `#if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
vec3 rockEnvironment = textureCubeUV(envMap, envMapRotation * inverseTransformDirection(geometryNormal, viewMatrix), 1.0).rgb;
iblIrradiance += PI * rockEnvironment * envMapIntensity;
radiance += rockEnvironment * envMapIntensity;
#endif`)
        // Cap only long-range haze: nearby walls and tunnels retain their fog.
        .replace('#include <fog_fragment>',THREE.ShaderChunk.fog_fragment.replace(/vFogDepth/g,'min(vFogDepth,6000.0)'))
        .replace('#include <lights_fragment_begin>','float rockSunVisibility=1.0;\n'+lighting)
        .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
float rockFill=0.60*mix(0.35,1.0,rockSunVisibility);
float rockRim=mix(0.45,1.0,rockSunVisibility);
reflectedLight.indirectDiffuse *= rockFill;
reflectedLight.indirectSpecular *= rockFill;
reflectedLight.directDiffuse *= rockRim;
reflectedLight.directSpecular *= rockRim;`);
}

// Feed the two existing flight flashes to the rock vertices. Other cameras
// (maps, arena cards and sky captures) see an unlit pair.
const quiet=[new THREE.Vector4(0,0,0,0),new THREE.Vector4(0,0,0,0)];
function bindRockFlash(shader,lights){
    shader.uniforms.rockLights=lights;
    shader.vertexShader=`uniform vec4 rockLights[2];
varying float rockBounce;
float rockBurst(vec4 light, vec3 point, vec3 n){
    if(light.w<=0.)return 0.;
    vec3 toSource=light.xyz-point;
    float d=length(toSource);
    return light.w*(1.-smoothstep(8.,128.,d))*smoothstep(-.18,.66,dot(n,toSource)/max(.01,d));
}
`+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
rockBounce=rockBurst(rockLights[0],mvPosition.xyz,transformedNormal)+rockBurst(rockLights[1],mvPosition.xyz,transformedNormal);`);
    shader.fragmentShader='varying float rockBounce;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
outgoingLight+=diffuseColor.rgb*vec3(2.4,.86,.21)*rockBounce;
#include <opaque_fragment>`);
}

// Shardbelt uses vertex paint. The other belts supply their own instance
// tints, so their mineral colours are applied exactly once. Both use the
// same two resident maps, even after visiting several different systems.
export function createRockMaterial({color=0xffffff, metalness=.025, vertexColors=false, fog=true, ore}={}) {
    const material=new THREE.MeshStandardMaterial({color, vertexColors, roughness:1, metalness, fog});
    const surface=rockSurfaceMaps();
    const lights={value:quiet};
    material.onBeforeRender=(_renderer,_scene,camera)=>{lights.value=camera.rockFlashes?.value??quiet;};
    material.rockDetailMap=surface.detail;
    material.rockStrataMap=surface.strata;
    material.onBeforeCompile=shader=>{
        applyAsteroidLightResponse(shader);
        applyRockSurface(shader,surface);
        bindRockFlash(shader,lights);
        // Reuse the two sampled mineral masks. Broken veins glow through
        // oxidised iron, with copper catching the backlight on Redwake.
        if(ore) {
            shader.uniforms.oreLight={value:new THREE.Color(ore)};
            shader.fragmentShader=shader.fragmentShader
                .replace('#include <common>', '#include <common>\nuniform vec3 oreLight;')
                .replace('#include <opaque_fragment>',`
float seam=smoothstep(.22,.85,rockStrata.w)*(1.0-rockDetail.w)*smoothstep(.36,.63,rockDetail.x)*mix(.15,1.0,rockWear);
float grazing=1.0-abs(dot(normal,geometryViewDir));
float edge=grazing*grazing*smoothstep(.28,.65,rockDetail.x);
outgoingLight+=oreLight*(seam*1.28+edge*.21);
outgoingLight=mix(outgoingLight,vec3(.039,.032,.066),.55*smoothstep(530.,3000.,vViewPosition.z));
#include <opaque_fragment>`);
        }
    };
    material.customProgramCacheKey=()=> ore ? 'rock-ore' : 'rock-surface-v12';
    return material;
}

// A single 64px skin wraps each fragment, with matching longitude edges.
// Nearest filtering retains visible stone pixels up close; mipmaps keep tiny
// distant rocks stable. All fragment instances share these three textures.
export function createAsteroidFragmentMaterials(){
    const finishes={iron:[148,140,125],dark:[111,105,96],ice:[188,204,209]};
    return Object.fromEntries(Object.entries(finishes).map(([kind,base],variant)=>{
        const size=64,data=new Uint8Array(size*size*4),phase=variant*27+13;
        for(let y=0;y<size;y++)for(let x=0;x<size;x++){
            const angle=x/(size-1)*Math.PI*2,u=Math.cos(angle),v=Math.sin(angle),height=y/(size-1);
            const patch=stoneNoise(u*2.8+phase,v*2.8-19,height*6+31);
            const grain=stoneNoise(u*12+phase,v*12+47,height*21);
            const seam=Math.max(0,1-Math.abs(stoneNoise(u*5+19,v*5+phase,height*10-7))*15);
            const light=.85+patch*.32+grain*.14;
            const at=(y*size+x)*4;
            data[at]=Math.min(255,base[0]*light+seam*17);
            data[at+1]=Math.min(255,base[1]*light+seam*13);
            data[at+2]=Math.min(255,base[2]*light+seam*8);data[at+3]=255;
        }
        const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
        map.name=`asteroid-${kind}-64px`;map.colorSpace=THREE.SRGBColorSpace;
        map.magFilter=THREE.NearestFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
        map.wrapS=THREE.RepeatWrapping;map.wrapT=THREE.ClampToEdgeWrapping;
        map.generateMipmaps=true;map.needsUpdate=true;
        const material=new THREE.MeshStandardMaterial({map,color:0xffffff,roughness:1,metalness:kind==='iron'?.035:.01,flatShading:true});
        material.name=`asteroid-fragment-${kind}`;
        material.onBeforeCompile=applyAsteroidLightResponse;
        material.customProgramCacheKey=()=>'asteroid-fragment-light-v4-rough-light';
        return [kind,material];
    }));
}
