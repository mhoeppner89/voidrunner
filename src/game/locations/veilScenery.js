import * as T from 'three';
import {center,radius,eyeRadius,dustClearanceSquared} from './veil.js';
import {createVeilGas} from './veilGas.js';
import {createVeilCurtains} from './veilCurtains.js';
import {createVeilBeacon} from './veilBeacon.js';

export function createVeil(phone){
    const root=new T.Group(),gas=createVeilGas(root,phone);
    const curtains=createVeilCurtains(root,phone),beacon=createVeilBeacon();
    // One local light slot serves the relay's lamps and the brightest nearby
    // discharge. The same position lights the translucent gas in its shaders.
    const light=new T.PointLight(0xffbf79,8,95,2);
    root.add(light);
    root.traverse(node=>{node.raycast=()=>{};});
    root.userData.beacon=beacon.root;root.userData.ready=Promise.all([gas.ready,curtains.ready]);
    const eye=new T.Vector3(),point=new T.Vector3(),origin=new T.Vector3(...center);
    const fogColor=new T.Color(0x24323e),base=new T.Color();
    root.userData.update=(cam,time,fog,style,states)=>{
        eye.subVectors(cam,origin);const r=eye.length();
        const density=T.MathUtils.smoothstep(radius-r,0,235)*T.MathUtils.smoothstep(r,eyeRadius-8,eyeRadius+95);
        base.setHex(style.fog);fog.color.copy(base).lerp(fogColor,density);
        fog.density=style.density+density*.00168;
        root.visible=r<35000;
        if(!root.visible)return;
        const blink=beacon.blink(time),strength=curtains.update(time,states,eye,point);
        gas.update(eye,r,blink,point,strength);
        if(strength>.002){
            light.color.setHex(0x90d8ff);light.position.copy(point);light.position.y+=9;
            light.intensity=6500*strength;light.distance=230;
        }else{
            light.color.setHex(0xffbd72);light.position.set(-2,6,5);
            light.intensity=9+23*blink;light.distance=95;
        }
    };
    return root;
}

// The detection boundary is the opaque core. Attenuate the hull across its
// outer smoke fringe first. Alpha hashing retains the hull's depth buffer.
export function updateVeilShip(mesh,camera,now,active){
    const data=mesh.userData;
    if(active && now<(data.veilCheckAt??0)){
        mesh.visible=data.veilTransmission>0;return;
    }
    const transmission=active?T.MathUtils.smoothstep(dustClearanceSquared(camera,mesh.position),1,1.38):1;
    data.veilCheckAt=now+.10;mesh.visible=transmission>0;
    if(transmission===(data.veilTransmission??1)){
        data.veilTransmission=transmission;return;
    }
    data.veilTransmission=transmission;
    for(const material of data.emissiveMaterials??[]){
        if(material.userData.shared)continue;
        if(material.userData.veilOpacity===undefined){
            material.userData.veilOpacity=material.opacity;
            material.userData.veilHash=material.alphaHash;
        }
        material.opacity=material.userData.veilOpacity*transmission;
        const hash=material.userData.veilHash || !material.transparent && transmission<1;
        if(material.alphaHash!==hash){material.alphaHash=hash;material.needsUpdate=true;}
    }
}
