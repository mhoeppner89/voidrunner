import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';
import {FLARE_LIFE} from './countermeasures.js';

// One billboard for each burning head and six progressively older puffs per
// trail. The near-plane size limit keeps a newly ejected head off the glass.
export function createFlareFx(){
    const quad=new THREE.PlaneGeometry(1,1),geo=new THREE.InstancedBufferGeometry();
    geo.index=quad.index;geo.attributes.position=quad.attributes.position;geo.attributes.uv=quad.attributes.uv;
    const lanes=[],tails=[];
    for(let lane=0;lane<6;lane++)for(let puff=0;puff<=6;puff++){lanes.push(lane);tails.push(puff);}
    geo.setAttribute('lane',new THREE.InstancedBufferAttribute(new Float32Array(lanes),1));
    geo.setAttribute('puff',new THREE.InstancedBufferAttribute(new Float32Array(tails),1));
    geo.instanceCount=lanes.length;
    const vectors=()=>Array.from({length:6},()=>new THREE.Vector3());
    const uniforms={age:{value:0},drift:{value:new THREE.Vector3()},starts:{value:vectors()},dirs:{value:vectors()}};
    const material=createFlightEffectMaterial({uniforms,transparent:true,depthWrite:false,
        vertexShader:`
        uniform float age; uniform vec3 drift, starts[6], dirs[6];
        attribute float lane,puff; varying float tail,fade; varying vec2 coord;
        void main(){
            float lag=.045*puff;
            float t=max(0.,age-lag);
            vec3 center=starts[int(lane)]+drift*t+dirs[int(lane)]*(1.-exp(-.6*t))/.6;
            vec4 eye=modelViewMatrix*vec4(center,1.);
            float size=puff==0.?2.4:1.+.26*puff;
            eye.xy+=position.xy*min(size,max(.01,-eye.z)*.045);
            gl_Position=projectionMatrix*eye; coord=uv*2.-1.; tail=puff;
            fade=step(lag,age)*(1.-smoothstep(2.45,${FLARE_LIFE.toFixed(1)},age));
        }`,
        fragmentShader:`
        varying float tail,fade; varying vec2 coord;
        void main(){
            float r=length(coord); if(r>=1.)discard;
            vec3 color=tail==0.?mix(vec3(1.,.12,.65),vec3(1.,.98,1.),1.-smoothstep(.18,.55,r)):vec3(.52,.37,.49);
            float alpha=tail==0.?1.-smoothstep(.4,1.,r):.42*(1.-r)*(1.-tail/8.);
            gl_FragColor=vec4(color,alpha*fade);
        }`});
    const mesh=new THREE.Mesh(geo,material);
    mesh.frustumCulled=false; mesh.renderOrder=4;
    return mesh;
}
