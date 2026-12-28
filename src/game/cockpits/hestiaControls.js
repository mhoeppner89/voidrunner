import { BufferAttribute, Group, MathUtils, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { Parts, at, V, enamel, iron, alloy, rim, ochre } from './hestiaKit.js';
import { STICK_WRIST, WRIST, gloveMaterial, leftGlove, rightGlove, sleeve, fitSleeve } from './hestiaGloves.js';

// The controls are laid out in the perspective of the side consoles: about
// 1.2 units to the millimetre, mounted in the console sockets 800 units out
// and tilted with the deck. On shells without a physical socket,
// bring the rig closer by the same factor in size and distance so the
// silhouette stays clear of the panel without changing the projection.
const MM=1.22,NEARER=.66,PIVOT_TO_GRIP=75;
// Share of the control travel taken up by the arm, relative to the elbow.
const ELBOW_GIVE=.6;
const rubber=0x1c222c,moulded=0x4a5058,steel=0x6b7178;

// Attitude from three readable angles: tilt back towards the seat, lean to
// starboard and a turn about the handle itself.
const attitude=(tilt,lean,turn=0)=>new Quaternion()
    .setFromAxisAngle(new Vector3(0,0,1),-lean)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),tilt))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),turn));
const basis=(a,u,v)=>new Matrix4().makeBasis(new Vector3(...a),new Vector3(...u),new Vector3(...v));
// Handle axes of each hand: towards the index finger, out through the back of
// the hand, forward over the knuckles. One hand is the mirror of the other.
const LEFT=basis([0,1,0],[-1,0,0],[0,0,-1]),RIGHT=basis([-1,0,0],[0,1,0],[0,0,-1]);

function mounted(geometry,...steps){
    for(const m of steps)geometry.applyMatrix4(m);
    return geometry;
}

function column(){
    const p=new Parts();
    // Parts measure Y down and Z away from the pilot, in millimetres here.
    const swell=[[0,53,0,25,23],[0,49,0,25,23],[0,46,0,17,18],[0,40,0,15.5,17.5],[0,20,0,17,19],[0,0,0,17.5,19.5],[0,-22,0,16,18],[0,-40,0,16.5,18.5],[0,-52,1,18.5,19]];
    p.loft(swell,moulded,18);
    // A rubbed alloy lip and alternating worn ribs under the fingertips.
    p.tube([0,49,0],[0,50,0],24,alloy,24,18);
    // Chequered strip down the near side, between the thumb and fingertips.
    for(let y=-34;y<46;y+=7)p.plate(-8,y,17,4.4,-20.4,y>24||y<0?rubber:0x333943,1.2,1,5);
    p.tube([0,53,0],[0,56,0],19,alloy,18,16);
    p.tube([0,56,0],[0,PIVOT_TO_GRIP,0],11,steel,9,16);
    return p;
}
function head(){
    const p=new Parts();
    p.plate(-22,-21,46,40,-15,moulded,12,4.5,28);
    p.plate(-18,-17,38,32,-16.4,rubber,9.5,1.4,3);
    // The trim hat meets the thumb pad, below the guarded release.
    p.tube([10,8,-15],[10,8,-20],8,iron,7,12);
    p.tube([10,8,-20],[10,8,-25],4.6,alloy,6,8);
    p.tube([10,8,-25],[10,8,-27],6,rim,4.2,8);
    // Weapon release under a raised collar, and the trim rocker beside it.
    p.tube([-10,-11,-15],[-10,-11,-20],7.2,alloy,6.6,12);
    p.tube([-10,-11,-18],[-10,-11,-23.5],5.2,0xc23824,4.4,12);
    p.plate(-13,-12,4,1,-23.7,0xf58e56,.3,.2,1);
    p.plate(4,-17,14,4.4,-18.6,ochre,1.4,1,4);
    return p;
}
function throttleHandle(){
    const p=new Parts();
    p.tube([-46,0,0],[50,0,0],16,moulded,16,18);
    for(const [x,w,c] of [[-52,8,alloy],[46,7,iron]])p.tube([x,0,0],[x+w,0,0],19,c,19,18);
    p.tube([-55,0,0],[-52,0,0],14,iron,18,18);
    p.tube([-57.5,2,0],[-54,2,0],6,0xc23824,7,12);
    return p;
}

export function controls(touch,makeGlove){
    // Only the hands use morph targets. Sharing one material with the
    // rigid sleeves made Three rebuild the shader key on every draw.
    const metal=enamel(),fabric=gloveMaterial(),suit=gloveMaterial();
    const root=new Group(),stick=new Group(),lever=new Group();
    const stickFrame=new Group(),throttleFrame=new Group();
    throttleFrame.scale.setScalar(NEARER);
    root.add(stickFrame,throttleFrame);
    const fallbackPivot=V(at(233,790,797));
    stick.position.copy(fallbackPivot);
    // The throttle swings from a shaft under the console, so its arm slides
    // along the slot instead of turning on the spot.
    const slot=V(at(1624,776,806)),deck=new Vector3(.166,.808,.566).multiplyScalar(34);
    lever.position.copy(slot).sub(deck);
    const metric=mm=>new Matrix4().makeScale(mm,mm,mm);
    const put=(group,name,geometry,material)=>{
        const m=new Mesh(geometry,material);m.name=name;m.frustumCulled=false;
        group.add(m);
        return m;
    };
    // Hands stay in their own frame, so the sculpture may arrive later. They
    // are told where the pilot's eye is and skip what it can never see.
    const hold=(group,name,glove,held,mm)=>{
        const eye=group.position.clone().negate().applyMatrix4(held.clone().invert()).divideScalar(mm);
        const geometry=makeGlove?makeGlove(glove===leftGlove?'left':'right',mm,eye):glove(mm,eye);
        const hand=put(group,name,geometry,fabric);
        hand.matrixAutoUpdate=false;
        hand.matrix.copy(held);
        return hand;
    };
    const solid=(parts,mm,...steps)=>mounted(parts.mesh('',metal).geometry,metric(mm),...steps);

    // Left hand. The grip leans back with the deck and turns its face to the eye.
    const grip=attitude(.35,.07),centre=new Vector3(0,PIVOT_TO_GRIP*MM,0).applyQuaternion(grip);
    const gripAt=new Matrix4().compose(centre,grip,new Vector3(1,1,1));
    const twist=new Matrix4().makeRotationY(.48);
    put(stick,'Control column',solid(column(),MM,twist,gripAt),metal);
    const face=new Matrix4().compose(new Vector3(2,70,-6).multiplyScalar(MM),attitude(-.24,0,.32),new Vector3(1,1,1));
    put(stick,'Grip switches',solid(head(),MM,face,gripAt),metal);
    // Turn the hand around the grip until its bones run along the forearm.
    const rest=grip.clone().multiply(attitude(0,0,.38));
    const heldLeft=new Matrix4().compose(centre,rest,new Vector3(1,1,1)).multiply(LEFT);
    const left=hold(stick,'Left glove',leftGlove,heldLeft,MM);
    // Pivot behind the index finger. The flared outer end is visible
    // beside the knuckle. Use the glove's local axes for both motions.
    const paddle=new Parts();
    paddle.plate(-12,-6,25,11,-4,rubber,2,1.3,9);
    paddle.plate(8,-6,6,11,-4.5,ochre,1,1,8);
    paddle.tube([-12,0,0],[-12,0,10],3.2,steel,3.2,8);
    const trigger=put(stick,'Gun trigger',solid(paddle,MM),metal);
    const pivot=new Vector3(1,46.5,-12).multiplyScalar(MM).applyQuaternion(rest).add(centre);
    trigger.position.copy(pivot);
    const triggerAxis=new Vector3(1,0,0);
    const hinge=new Quaternion();
    let squeeze=0,pressure=0,phase=0;
    function bindFinger(){
        // Worker and synchronous gloves share this short, local bend.
        const g=left.geometry;
        if(g.morphAttributes.position)return;
        const pos=g.attributes.position,deltas=new Float32Array(pos.count*3);
        for(let i=0;i<pos.count;i++){
            const along=pos.getX(i)/MM,back=pos.getY(i)/MM,reach=pos.getZ(i)/MM;
            const weight=MathUtils.smoothstep(along,20,28)*(1-MathUtils.smoothstep(along,39,46))
                *(1-MathUtils.smoothstep(back,8,31))*MathUtils.smoothstep(reach,-11,15);
            deltas[i*3]=-1.3*MM*weight;
            deltas[i*3+2]=-2.5*MM*weight;
        }
        g.morphTargetsRelative=true;
        g.morphAttributes.position=[new BufferAttribute(deltas,3)];
        left.updateMorphTargets();
    }

    // Right hand, palm down over the horizontal throttle handle.
    // Touch controls cover the right of the console. There the handle is
    // cranked inboard and squared to the eye, clear of the weapon keys.
    const near=touch?MM*.73:MM;
    const bar=touch?attitude(.66,-.06,-.42):attitude(.66,-.12,-.2);
    const top=(touch?new Vector3(-62,42,20):new Vector3(-16,66,32)).add(deck);
    const barAt=new Matrix4().compose(top,bar,new Vector3(1,1,1));
    put(lever,'Throttle handle',solid(throttleHandle(),near,barAt),metal);
    const shaft=new Parts();
    const foot=deck.clone().multiplyScalar(1.02/MM),knob=top.clone().divideScalar(MM);
    shaft.tube([foot.x,-foot.y,-foot.z],[knob.x,-knob.y,-knob.z],8.5,steel,7,10);
    shaft.plate(foot.x-13,-foot.y-4,26,8,-foot.z-9,iron,3,1.5,16);
    put(lever,'Throttle arm',solid(shaft,MM),metal);
    const heldRight=barAt.clone().multiply(RIGHT);
    const right=hold(lever,'Right glove',rightGlove,heldRight,near);
    function bindThrottle(){
        // Curl towards the underside of the bar as the lever moves. The
        // thumb presses the end cap independently of the finger pads.
        const g=right.geometry;
        if(g.morphAttributes.position)return;
        const pos=g.attributes.position,deltas=new Float32Array(pos.count*3);
        for(let i=0;i<pos.count;i++){
            const along=pos.getX(i)/near,back=pos.getY(i)/near,reach=pos.getZ(i)/near;
            const thumb=MathUtils.smoothstep(along,49,64);
            const curl=MathUtils.smoothstep(reach,-3,25)*(1-MathUtils.smoothstep(back,14,39));
            deltas[i*3]=-1.6*near*thumb;
            deltas[i*3+1]=-2.2*near*curl;
            deltas[i*3+2]=near*(.8*thumb-1.6*curl);
        }
        g.morphTargetsRelative=true;
        g.morphAttributes.position=[new BufferAttribute(deltas,3)];
        right.updateMorphTargets();
    }

    // Sleeves turn on the wrists. The elbow gives a little as the control
    // moves, so the arm shares the travel with the wrist.
    const arms=[[stick,heldLeft,new Vector3(-500,-480,-360)],[lever,heldRight,touch?new Vector3(345,-560,-390):new Vector3(545,-480,-390)]].map(([group,held,elbow],i)=>{
        const cuff=put(i?throttleFrame:stickFrame,i?'Right sleeve':'Left sleeve',i?sleeve(near,-1,4):sleeve(MM,1,32),suit);
        return {cuff,group,elbow,
            wrist:new Vector3(...(i?WRIST:STICK_WRIST)).multiplyScalar(i?near:MM).applyMatrix4(held),
            across:new Vector3().setFromMatrixColumn(held,0),along:new Vector3()};
    });
    const x=new Vector3(),y=new Vector3(),z=new Vector3(),turn=new Matrix4();
    function reach(){
        for(const {cuff,group,elbow,wrist,across,along} of arms){
            cuff.position.copy(wrist).applyQuaternion(group.quaternion).add(group.position);
            z.copy(along).applyQuaternion(group.quaternion).multiplyScalar(ELBOW_GIVE).add(y.copy(elbow).sub(cuff.position).normalize()).normalize();
            x.copy(across).applyQuaternion(group.quaternion);
            y.crossVectors(z,x).normalize();
            x.crossVectors(y,z);
            cuff.quaternion.setFromRotationMatrix(turn.makeBasis(x,y,z));
            fitSleeve(cuff.geometry,cuff.position,turn);
        }
    }
    stickFrame.add(stick);
    throttleFrame.add(lever);
    function mountStick(pivot){
        // Use the physical joint supplied by the console. Other prototypes
        // have no socket and use the forward layer shared with the throttle.
        trigger.visible=!!pivot;
        if(pivot){bindFinger();bindThrottle();}
        if(left.morphTargetInfluences)left.morphTargetInfluences[0]=0;
        if(right.morphTargetInfluences)right.morphTargetInfluences[0]=0;
        squeeze=pressure=phase=0;
        stickFrame.scale.setScalar(pivot?1:NEARER);
        stick.position.copy(pivot??fallbackPivot);
        for(const {group,elbow,wrist,along} of arms)along.copy(elbow).sub(group.position).sub(wrist).normalize();
        reach();
    }
    mountStick();
    return {root,stick,lever,mountStick,update(dt,pose,throttle,burn,systems){
        // Boost advances the throttle and tightens the grip. Continuous
        // vibration makes the gloves shimmer against the fixed pixel grid.
        const recoil=systems?.quiet?0:(systems?.shot??0)*.009;
        phase=(phase+dt*62)%(Math.PI*2);
        const leverAngle=.19-.48*throttle-(burn?.1:0);
        if(trigger.visible){
            const effort=burn?1:Math.min(.7,Math.abs(leverAngle-lever.rotation.x)*6);
            pressure=systems?.quiet?0:MathUtils.lerp(pressure,effort,1-Math.exp(-dt*17));
            right.morphTargetInfluences[0]=pressure;
            const pressed=systems?.firing?1:0;
            squeeze=systems?.quiet?pressed:MathUtils.lerp(squeeze,pressed,1-Math.exp(-dt*38));
            left.morphTargetInfluences[0]=squeeze;
            trigger.quaternion.copy(rest).multiply(hinge.setFromAxisAngle(triggerAxis,-.22*squeeze));
        }
        const t=1-Math.exp(-dt*13);
        stick.rotation.z=MathUtils.lerp(stick.rotation.z,-pose.x*.34+recoil*Math.sin(phase),t);
        stick.rotation.x=MathUtils.lerp(stick.rotation.x,-pose.y*.27+recoil*(1+Math.cos(phase)),t);
        lever.rotation.x=MathUtils.lerp(lever.rotation.x,leverAngle+recoil*Math.cos(phase),t);
        reach();
    }};
}
