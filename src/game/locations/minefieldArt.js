import * as T from 'three';
import {loadLocationPaint} from './locationPaint.js';
import {createShockRing} from '../impactFx.js';
import {createHullDebris} from '../explosionFx.js';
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
    float cycle=mix(time*.28+phase,progress*(2.+progress*5.),armed);
    float flash=pow(.5+.5*cos(cycle*6.283),mix(2.,5.,armed));
`;

function casingPaint(clock,simClock){
    const material=new T.MeshBasicMaterial({vertexColors:true});
    if(typeof document==='undefined')return material;
    const primer=document.createElement('canvas');primer.width=primer.height=32;
    const g=primer.getContext('2d');g.fillStyle='#748086';g.fillRect(0,0,32,32);g.fillStyle='white';g.fillRect(30,0,2,2);
    material.userData.paintReady=loadLocationPaint(material,new URL('../../../assets/textures/locations/wardline-plate.webp',import.meta.url),primer,map=>{material.map=map;});
    material.onBeforeCompile=s=>{
        s.uniforms.time=clock;s.uniforms.simTime=simClock;
        s.vertexShader='uniform float time,simTime; attribute float fuseEnd,signalLens; varying vec3 wardNormal,wardView; varying float lamp;\n'+s.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
            float deadline=fuseEnd, phase=instanceMatrix[3].x*.013;
            ${pulse}
            lamp=signalLens*mix(.10+.13*flash,.34+flash*(1.65+progress*2.),armed);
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
    const mat=createFlightEffectMaterial({uniforms:{time:clock,simTime:simClock,tiles:uniform(null)},transparent:true,depthWrite:false,
        vertexShader:`attribute vec3 site; attribute float fuseEnd;
        uniform float time,simTime; varying vec2 disc,tile,lens;
        varying float bright,detail,flare,haze;
        void main(){
            float phase=site.x*.013,deadline=fuseEnd;${pulse}
            vec4 center=modelViewMatrix*vec4(site,1.);
            haze=smoothstep(240.,2050.,length(center.xyz));
            detail=step(length(center.xyz),${detailRange.toFixed(1)});
            float id=float(gl_InstanceID);
            vec3 tip=vec3(-sin(.15*cos(id)),cos(.15*cos(id)),0.)*9.;
            tip=vec3(tip.x*cos(id*1.7),tip.y,-tip.x*sin(id*1.7));
            float pitch=.13*sin(id);
            tip=vec3(tip.x,tip.y*cos(pitch)-tip.z*sin(pitch),tip.y*sin(pitch)+tip.z*cos(pitch));
            center.xyz+=detail*mat3(modelViewMatrix)*tip;
            vec2 up=vec2(modelViewMatrix[1].xy);
            up=length(up)>.01?normalize(up):vec2(0.,1.);
            vec2 right=vec2(up.y,-up.x);
            flare=mix(.42,clamp(-center.z*.0011,.48,1.8)*(1.+progress*(.68+flash*.66)),armed);
            disc=position.xy*(17.+8.*flare);
            center.xy+=right*disc.x+up*disc.y;
            bright=mix((.05+.12*flash)*(1.-.72*haze)*(1.-detail),.38+flash*(.68+.54*progress),armed);
            lens=vec2(0.,(1.-detail)*9.);
            tile=vec2(mod(id,4.),1.-mod(floor(id/4.),2.));
            gl_Position=projectionMatrix*center;if(deadline<0.)gl_Position=vec4(2.,2.,2.,1.);
        }`,
        fragmentShader:`uniform sampler2D tiles;varying vec2 disc,tile,lens;
        varying float bright,detail,flare,haze;
        void main(){
            vec2 uv=disc/32.+.5;
            vec4 body=texture2D(tiles,(tile+clamp(uv,.002,.998))/vec2(4.,2.));
            // The atlas includes the photographed lamp. Dim that patch under
            // the live signal so eight baked red lenses cannot masquerade as
            // eight armed mines on a distant string.
            float glass=smoothstep(6.,8.5,disc.y)*smoothstep(.07,.24,body.r-max(body.g,body.b));
            body.rgb*=1.-.84*glass;
            body.rgb=mix(body.rgb,body.rgb*.18+vec3(.007,.009,.016),haze);
            body.a*=1.-detail;
            vec2 eye=(disc-lens)/flare;
            float halo=exp(-dot(eye,eye)*.28)*bright*.43;
            float core=(1.-smoothstep(.48,1.52,length(eye)))*bright;
            float a=max(core,halo);
            float alpha=a+body.a*(1.-a);if(alpha<.006)discard;
            vec3 rgb=body.rgb*body.a*(1.-a)+(vec3(1.,.026,.004)+core*vec3(.55,.21,.045))*a;
            gl_FragColor=vec4(rgb/alpha,alpha);
        }`});
    let retired=false;
    mat.addEventListener('dispose',()=>{retired=true;mat.uniforms.tiles.value?.dispose();});
    const ready=typeof document==='undefined'||new T.TextureLoader().loadAsync(
        new URL('../../../assets/textures/locations/wardline-contacts.webp',import.meta.url).href).then(map=>{
        if(retired){map.dispose();return false;}
        map.colorSpace=T.SRGBColorSpace;mat.uniforms.tiles.value=map;return true;
    }).catch(()=>false);
    const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.raycast=()=>{};
    return {mesh,sites,states,ready};
}

// Keep the shock and casing programs in the location warm-up traversal.
// The flak pool supplies flash and smoke. A chain can reuse the oldest slot.
function burstPool(group){
    const slots=[];
    for(let i=0;i<6;i++){
        const ring=createShockRing({radius:87,life:.63,thickness:.1,hex:0xffc48d,opacity:.84});
        const shards=createHullDebris([i,0,0],1.8);
        const root=new T.Group();root.add(ring.object,shards.object);root.visible=false;group.add(root);
        slots.push({ring,shards,root,age:0,start:0});
    }
    let next=0;
    function burst(x,y,z,now){
        const slot=slots[next];next=(next+1)%slots.length;
        slot.ring.update(-slot.age);slot.shards.update(-slot.age);
        slot.age=0;slot.start=now;slot.root.position.set(x,y,z);
        slot.ring.object.visible=true;slot.shards.object.position.set(0,0,0);
        slot.root.visible=true;
    }
    function advance(now){
        for(let i=0;i<slots.length;i++){
            const s=slots[i];if(!s.root.visible)continue;
            const age=now-s.start,dt=age-s.age;
            if(age<0||age>s.shards.maxLife){s.root.visible=false;continue;}
            s.ring.update(dt);s.ring.object.visible=age<.63;
            s.shards.update(dt);
            s.age=age;
        }
    }
    return {burst,advance,reset(){for(const slot of slots)slot.root.visible=false;}};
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
    const lod=new T.LOD();lod.raycast=()=>{};lod.add(body,far.mesh);group.add(lod);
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
    const scenery=dressField(group,clock,phone),blasts=burstPool(group);
    return {setMine,clock,blast:blasts.burst,reset:blasts.reset,advance(now){simClock.value=now;blasts.advance(now);},paintReady:Promise.all([body.material.userData.paintReady,far.ready,scenery]).then(results=>results.every(Boolean))};
}
