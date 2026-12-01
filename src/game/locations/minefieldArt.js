import * as T from 'three';
import {loadLocationPaint} from './locationPaint.js';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {mines} from './minefieldLayout.js';
import {contactMine} from './minefieldMetal.js';
import {dressField} from './minefieldScenery.js';

const detailRange=225;
const uniform=value=>({value});
const pulse=`
    float fuse=max(0.,deadline-simTime);
    float armed=step(.0001,fuse);
    float progress=armed*(1.-clamp(fuse/1.85,0.,1.));
    float cycle=mix(time*.38+phase,progress*(2.+progress*5.),armed);
    float flash=pow(.5+.5*cos(cycle*6.283),mix(2.,5.,armed));
`;

function casingPaint(clock,simClock){
    const material=new T.MeshBasicMaterial({vertexColors:true});
    const primer=document.createElement('canvas');primer.width=primer.height=32;
    const g=primer.getContext('2d');g.fillStyle='#748086';g.fillRect(0,0,32,32);g.fillStyle='white';g.fillRect(30,0,2,2);
    material.userData.paintReady=loadLocationPaint(material,new URL('../../../assets/textures/locations/wardline-plate.webp',import.meta.url),primer,map=>{material.map=map;});
    material.onBeforeCompile=s=>{
        s.uniforms.time=clock;s.uniforms.simTime=simClock;
        s.vertexShader='uniform float time,simTime; attribute float fuseEnd,signalLens; varying vec3 wardNormal,wardView; varying float lamp;\n'+s.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
            float deadline=fuseEnd, phase=instanceMatrix[3].x*.013;
            ${pulse}
            lamp=signalLens*(.28+flash*(1.55+progress*2.));
            wardNormal=mat3(instanceMatrix)*normal;
            wardView=cameraPosition-(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`);
        s.fragmentShader='varying vec3 wardNormal,wardView; varying float lamp;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
            vec3 N=normalize(wardNormal), V=normalize(wardView);
            vec3 L=normalize(vec3(-.562,.265,.810));
            float sun=max(dot(N,L),0.);
            float metal=clamp(diffuseColor.b*2.5+.13,0.,.85);
            float spec=pow(max(0.,dot(N,normalize(L+V))),mix(12.,57.,metal));
            float rim=pow(1.-max(0.,dot(V,N)),3.);
            diffuseColor.rgb=diffuseColor.rgb*(vec3(.18,.22,.29)+vec3(1.35,1.13,.91)*sun)
                +metal*(vec3(.67,.53,.36)*spec+vec3(.13,.21,.25)*rim);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.04,.008)*lamp,step(.01,lamp));`);
    };
    return material;
}

// The distant batch has one facing quad per mine. At inspection range the
// steel body replaces its silhouette; the optical halo stays on the lens.
function distantMines(clock,simClock){
    const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));
    const sites=new T.InstancedBufferAttribute(new Float32Array(mines.flat()),3);
    const states=new T.InstancedBufferAttribute(new Float32Array(mines.length),1);
    geo.setAttribute('site',sites);geo.setAttribute('fuseEnd',states);geo.instanceCount=mines.length;
    const mat=createFlightEffectMaterial({uniforms:{time:clock,simTime:simClock},transparent:true,depthWrite:false,
        vertexShader:`attribute vec3 site; attribute float fuseEnd;
        uniform float time,simTime; varying vec2 disc; varying float bright,detail,flare,turn;
        void main(){
            float phase=site.x*.013,deadline=fuseEnd;${pulse}
            vec4 center=modelViewMatrix*vec4(site,1.);
            detail=step(length(center.xyz),${detailRange.toFixed(1)});
            center.xyz+=mat3(viewMatrix)*vec3(0.,detail*9.,0.);
            float size=clamp(-center.z*.011,15.,36.);
            float grow=1.+progress*(.75+flash*.72);
            center.xy+=position.xy*size*grow;
            disc=position.xy*size*grow;
            bright=.34+.66*flash+armed*.35; flare=size/15.*grow;turn=phase;
            gl_Position=projectionMatrix*center;if(deadline<0.)gl_Position=vec4(2.,2.,2.,1.);
        }`,
        fragmentShader:`varying vec2 disc; varying float bright,detail,flare,turn;
        void main(){
            float r=length(disc);
            float horn=pow(max(0.,cos(atan(disc.y,disc.x)*7.+turn)),15.);
            float shell=(1.-detail)*(1.-smoothstep(7.6+4.5*horn,8.6+4.5*horn,r));
            vec2 eye=disc-vec2(0.,(1.-detail)*8.2);
            float d=length(eye);float halo=exp(-d*d/(22.*flare*flare))*bright;
            float core=1.-smoothstep(1.,2.8*flare,d);
            vec2 n=disc/8.;float key=clamp(dot(vec3(n,sqrt(max(0.,1.-dot(n,n)))),vec3(-.54,.48,.68)),0.,1.);
            vec3 hull=mix(vec3(.045,.065,.077),vec3(.45,.44,.32),key);
            float seam=1.-smoothstep(.4,1.25,abs(disc.y+disc.x*.13));
            hull*=1.-seam*.36;
            float alpha=max(shell,max(core,halo*.79));if(alpha<.012)discard;
            gl_FragColor=vec4(mix(hull,vec3(1.,.115,.037)+core*vec3(.35,.39,.18),max(core,halo)),alpha);
        }`});
    const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.raycast=()=>{};
    return {mesh,sites,states};
}

export function createMinefieldArt(group,phone){
    const clock=uniform(0),simClock=uniform(0),far=distantMines(clock,simClock);
    const body=new T.InstancedMesh(contactMine(),casingPaint(clock,simClock),mines.length);
    const timers=new T.InstancedBufferAttribute(new Float32Array(mines.length),1);
    body.geometry.setAttribute('fuseEnd',timers);body.frustumCulled=false;body.raycast=()=>{};
    const matrices=new Float32Array(mines.length*16),pose=new T.Object3D(),eye=new T.Vector3();
    const setMine=(i,spent,armed,x=mines[i][0],y=mines[i][1],z=mines[i][2],deadline=0)=>{
        pose.position.set(x,y,z);pose.rotation.set(.13*Math.sin(i),i*1.7,.15*Math.cos(i));
        pose.updateMatrix();pose.matrix.toArray(matrices,i*16);
        far.sites.setXYZ(i,x,y,z);far.sites.needsUpdate=true;
        const state=spent?-1:armed?deadline:0;
        if(far.states.getX(i)!==Math.fround(state)){far.states.setX(i,state);far.states.needsUpdate=true;}
    };
    for(let i=0;i<mines.length;i++)setMine(i,false,false);
    // Three visits LOD.update before uploading child instance attributes.
    const lod=new T.LOD();lod.add(body,far.mesh);group.add(lod);
    lod.update=camera=>{
        camera.getWorldPosition(eye);lod.worldToLocal(eye);
        let count=0;
        for(let i=0;i<mines.length;i++){
            const offset=i*16,state=far.states.getX(i);
            if(state<0 || (matrices[offset+12]-eye.x)**2+(matrices[offset+13]-eye.y)**2+(matrices[offset+14]-eye.z)**2>detailRange**2)continue;
            for(let j=0;j<16;j++)body.instanceMatrix.array[count*16+j]=matrices[offset+j];
            timers.setX(count++,state);
        }
        body.count=count;body.visible=count>0;
        if(count){body.instanceMatrix.needsUpdate=true;timers.needsUpdate=true;}
    };
    const scenery=dressField(group,clock,phone);
    return {setMine,clock,simClock,paintReady:Promise.all([body.material.userData.paintReady,scenery]).then(results=>results.every(Boolean))};
}
