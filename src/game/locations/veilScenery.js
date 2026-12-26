import * as T from 'three';
import {center,dustClearanceSquared} from './veil.js';
import {veilDepth} from './veilGas.js';
import {createVeilVolume} from './veilVolume.js';
import {createVeilCurtains} from './veilCurtains.js';
import {createVeilBeacon} from './veilBeacon.js';

export function createVeil(phone){
    const root=new T.Group(),volume=createVeilVolume({phone});
    volume.origin.set(...center);
    const curtains=createVeilCurtains(root,volume),beacon=createVeilBeacon();
    // One local light slot serves the relay's lamps and the brightest nearby
    // discharge. The volume lights its gas from the same position.
    const light=new T.PointLight(0xffbf79,8,95,2);
    // Keep the lamp on the relay's parent so crossing the gas boundary
    // doesn't force every visible hull and planet to link a new shader.
    root.userData.lamp=light;
    root.traverse(node=>{node.raycast=()=>{};});
    root.userData.beacon=beacon.root;root.userData.ready=curtains.ready;root.userData.volume=volume;
    const eye=new T.Vector3(),point=new T.Vector3(),origin=new T.Vector3(...center),seen=new T.Vector3(),world=new T.Vector3();
    // Hull effects fade through the gameplay density of the shell. A dust
    // lane between them hides the hull outright, like the sensors.
    root.userData.transmission=(position,camera)=>{
        eye.subVectors(camera,origin);
        world.set(position.x??position[0],position.y??position[1],position.z??position[2]);
        seen.subVectors(world,origin);
        const dust=T.MathUtils.smoothstep(dustClearanceSquared(camera,world),1,1.38);
        return dust*Math.exp(-veilDepth(eye,seen));
    };
    root.userData.update=(cam,time,fog,style,states)=>{
        eye.subVectors(cam,origin);const r=eye.length();
        fog.color.setHex(style.fog);fog.density=style.density;
        root.visible=r<35000;
        if(!root.visible){light.intensity=0;return;}
        const blink=beacon.blink(time),strength=curtains.update(time,states,eye,point);
        volume.setLights(time,strength,point,blink);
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
