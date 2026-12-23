import * as THREE from 'three';
import {stabilizeMaterialNormals} from './materialNormals.js';

// Round light in perceptual space. A short shoulder softens the transition
// when a face rotates through a band. HDR values can still exceed one.
export const paintBands=/* glsl */`
    float paintBand(float x,float count){
        float z=max(x,0.)*count;
        return (floor(z)+smoothstep(.42,.58,fract(z)))/count;
    }
`;

// Two shared positions cover overlapping detonations without any per-ship
// search or point lights. Keep a slot for its full fade, even during a salvo.
export class HullFlashes {
    sources=[null,null];
    uniform={value:[new THREE.Vector4(0,0,0,0),new THREE.Vector4(0,0,0,0)]};
    clear(){
        this.sources.fill(null);
        for(const point of this.uniform.value)point.w=0;
    }
    add(effect){
        const index=this.sources.indexOf(null);
        if(index!==-1)this.sources[index]=effect;
    }
    update(view){
        for(let i=0;i<2;i++){
            const burst=this.sources[i];
            if(!burst)continue;
            const point=this.uniform.value[i];
            const age=(burst.maxLife-burst.life)/burst.blastPace;
            if(age>=1.35||burst.life<=0||!burst.object.parent){
                point.w=0;
                this.sources[i]=null;
                continue;
            }
            const p=burst.object.position;
            point.set(p.x,p.y,p.z,1).applyMatrix4(view);
            point.w=1-THREE.MathUtils.smoothstep(age,.65,1.35);
        }
    }
}

const reflection=/* glsl */`
    uniform vec4 hullFlash[2];
    float bounce(vec4 source,vec3 n,vec3 eye){
        if(source.w<=0.)return 0.;
        vec3 delta=source.xyz+eye;
        float range=length(delta);
        float face=dot(n,delta)/max(range,.001);
        return source.w*paintBand(smoothstep(-.06,.78,face),4.)*(1.-smoothstep(14.,55.,range));
    }
`;
const finishes=new WeakMap();

// Install after livery and normal-map hooks. Material clones used by wrecks
// and fades also copy the resulting compiler and its program cache key.
export function finishHull(material,flashes){
    if(!material || finishes.get(material)===material.onBeforeCompile)return;
    stabilizeMaterialNormals(material);
    if(!material.isMeshStandardMaterial||material.transparent)return;
    const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+(flashes?':flight-hull':':display-hull');
    material.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer);
        if(flashes)shader.uniforms.hullFlash=flashes.uniform;
        shader.fragmentShader=paintBands+(flashes?reflection:'')+shader.fragmentShader.replace('#include <opaque_fragment>',`
            {
                float y=max(.001,dot(outgoingLight,vec3(.26,.65,.09)));
                float a=sqrt(y);
                float q=paintBand(a,5.);
                vec3 ink=outgoingLight*(.01+q*q)/(.01+y);
                ink=mix(vec3(.012,.024,.062),ink*1.38,smoothstep(.045,.41,a)*.57+.43);
                float rim=1.-abs(dot(normal,normalize(vViewPosition)));
                ink+=vec3(.35,.38,.53)*smoothstep(.78,.87,rim)*smoothstep(.05,.35,a);
                ${flashes?`float hot=max(bounce(hullFlash[0],normal,vViewPosition),bounce(hullFlash[1],normal,vViewPosition));
                ink+=vec3(1.12,.34,.044)*hot*(.42+.58*rim);`:''}
                outgoingLight=ink*mix(vec3(.69,.85,1.08),vec3(1.08,1.03,1.),smoothstep(.14,.46,a));
            }
            #include <opaque_fragment>`);
    };
    finishes.set(material,material.onBeforeCompile);
}
