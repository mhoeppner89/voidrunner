// Contact poses for the portrait-fitted cast at the ports. A hand always
// follows the thing it touches: its wrist and rotation come from the prop, the
// other arm, the table or the thigh, never from a second set of coordinates.
// Everything is in chest space, like the props and the arms.
import {Matrix4,Quaternion,Vector3} from 'three';
import {K,paint,smooth} from './opusHelixKit.js';
import {P} from './opusHelixProps.js';

const {sin,cos,PI}=Math,mix=(a,b,t)=>a+(b-a)*t;
const beat=(c,a,b,d,e)=>smooth(a,b,c)*(1-smooth(d,e,c));
const V=()=>new Vector3(),R=()=>new Quaternion();
const X=V(),Y=V(),Z=V(),basis=new Matrix4(),inverse=R(),spin=R();
const w=V(),v=V(),n=V(),f=V(),turn=R(),w2=V(),turn2=R(),UP=new Vector3(0,1,0);

// Fingers run along the hand's +Y and the palm faces +Z.
function facing(out,fingers,palm){
    Y.copy(fingers).normalize();
    Z.copy(palm).addScaledVector(Y,-palm.dot(Y)).normalize();
    return out.setFromRotationMatrix(basis.makeBasis(X.crossVectors(Y,Z),Y,Z));
}
// Move the arm, then lock the hand to its contact instead of the forearm.
function set(arm,wrist,rotation){
    arm.reach(wrist.x,wrist.y,wrist.z);
    arm.hand.quaternion.copy(rotation);
}
// A sculpted grip around something 80 mm wide. `at` is the height of the
// middle of the grip on the prop's axis and `twist` walks the hand around it.
function cradle(arm,prop,at=0,twist=0){
    const s=arm.hand.scale.x;
    turn.copy(prop.quaternion).multiply(spin.setFromAxisAngle(UP,twist));
    w.set(arm.side*.078,-.021,-.073).multiplyScalar(s).applyQuaternion(turn);
    w.add(v.set(0,at,0).applyQuaternion(prop.quaternion)).add(prop.position);
    set(arm,w,turn);
}
// A closed fist on a thin handle, thumb towards the prop's +Y. The knuckles
// line up with the forearm as far as the handle allows.
function grasp(arm,prop,at,wrist=w,rotation=turn,apply=true){
    const s=arm.hand.scale.x,k=arm.side;
    n.set(0,1,0).applyQuaternion(prop.quaternion);
    v.copy(n).multiplyScalar(at).add(prop.position);
    X.copy(n).multiplyScalar(-k);
    f.copy(v).sub(arm.shoulder);f.x-=k*.07;f.y+=.26;
    Y.copy(f).addScaledVector(X,-f.dot(X)).normalize();
    Z.crossVectors(X,Y);
    rotation.setFromRotationMatrix(basis.makeBasis(X,Y,Z));
    wrist.copy(v).addScaledVector(Y,-.078*s).addScaledVector(Z,-.028*s);
    if(apply)set(arm,wrist,rotation);
}
// Lay a palm against a surface point. `depth` is the thickness of the hand
// between the wrist and the contact.
function press(point,normal,fingers,depth,along=.075,wrist=w,rotation=turn){
    facing(rotation,fingers,Z.copy(normal).negate());
    wrist.copy(point).addScaledVector(normal,depth).addScaledVector(Y,-along);
}
// The pointing hand is sculpted at an angle to its wrist. `aimed` is the
// direction of the index finger there and `under` the side of the palm.
const aimed=k=>new Vector3(-k*.76,-.55,-.34).normalize();
const pointing=[-1,1].map(k=>{
    const y=aimed(k),z=new Vector3(k*.55,.76,0).cross(y).multiplyScalar(k).normalize();
    return facing(R(),y,z).invert();
});
const aim=(arm,direction,palm,out)=>facing(out,direction,palm).multiply(pointing[arm.side>0?1:0]);

// Room coordinates, measured from the figure's own feet, to chest space. The
// table and the thighs stay put while the chest breathes and sways.
function toChest(q,point){
    point.sub(q.torso.position).applyQuaternion(inverse.copy(q.torso.quaternion).invert());
    return point.sub(q.inner.position).divide(q.inner.scale);
}
// Wrist height for a hand lying on the table, or on its own trouser leg when
// there is no table. Sampled once, when the figure first settles.
function settle(q,arm,rotation,x,z){
    const hand=arm.hand.geometry.attributes.position,s=arm.hand.scale.x;
    const legs=q.root.children.find(o=>o.isMesh)?.geometry.attributes.position,cloth=[];
    if(q.table===undefined)for(let i=0;i<legs.count;i++){
        const p=new Vector3().fromBufferAttribute(legs,i);
        if(p.y>.75&&Math.abs(p.x-x)<.13&&p.z>z-.06&&p.z<z+.21)cloth.push(p);
    }
    let y=q.table===undefined?0:-Infinity;
    for(let i=0;i<hand.count;i+=q.table===undefined?3:1){
        X.fromBufferAttribute(hand,i).multiplyScalar(s).applyQuaternion(rotation);
        if(q.table!==undefined)y=Math.max(y,q.table-.02-X.y);
        else for(const p of cloth)if((p.x-x-X.x)**2+(p.z-z-X.z)**2<.00016)y=Math.max(y,p.y-X.y);
    }
    return y+.001;
}
const ease=arm=>arm.side*.25;
// Where an idle hand belongs: on the table, on the thigh or by the hip.
function idle(q,arm,wrist=w,rotation=turn){
    const k=arm.side;
    if(!q.seated){
        facing(rotation,f.set(k*.04,-.96,.27),n.set(-k*.9,0,-.35));
        return wrist.set(ease(arm),.90,.07);
    }
    // On a table the fingertips carry the hand and the cuff clears the edge.
    facing(rotation,f.set(-k*.26,q.table===undefined?-.06:-.36,.96),n.set(0,-1,-.06));
    const x=k*(q.table===undefined?.165:.18),z=q.table===undefined?.215:.33;
    wrist.set(x,arm.level??=settle(q,arm,rotation,x,z),z);
    toChest(q,wrist);
    rotation.premultiply(inverse);
    return wrist;
}
function rest(q,arm){idle(q,arm);set(arm,w,turn);}
// Travel from the idle place to a gesture, over the edge of the table.
function blend(q,arm,wrist,rotation,e,arc=0){
    idle(q,arm);
    w.lerp(wrist,e).y+=q.seated?arc*sin(PI*e):0;
    set(arm,w,turn.slerp(rotation,e));
}
// Grips are sculpted at full size. A table also lifts both elbows clear.
function ready(q,setup){
    if(q.handwork)return;
    q.handwork=true;
    for(const arm of [q.left,q.right]){
        arm.hand.scale.setScalar(1);
        if(q.seated&&q.table!==undefined)arm.bend.set(arm.side,-.32,-.3);
    }
    setup?.();
}

// Lift, tip, swallow and lower. Someone spoken to mid-sip finishes it before
// turning, and a pilot who is already talking leaves the drink alone.
const START=6,END=10.7,CYCLE=14;
function drinking(q,t){
    q.respond??=(g,now,engaged)=>{
        const c=(now+g.phase)%CYCLE;
        if(c<START)g.skipSip=engaged||g.look>.12;
        return engaged&&(g.skipSip||c<START||c>END);
    };
    const c=(t+q.phase)%CYCLE,drink=!q.skipSip&&q.updateLids;
    const lift=drink?beat(c,START,7.35,9.3,END):0,swallow=drink?beat(c,8.5,8.7,8.8,9.1):0;
    q.tip=drink?beat(c,7.35,8.25,8.8,9.32):0;
    q.busy=lift;
    q.yaw=(q.yaw+.22*beat(c,1,1.8,4,5))*(1-lift);
    q.pitch+=.05+.10*lift-.25*q.tip+.06*swallow;
    q.tilt*=1-lift;
    q.smile=.3*(1-lift)*beat(c,1.2,2,3.8,4.8);
    q.closeEyes=.89*swallow+.27*q.tip;
}
// Set the near edge of the rim on the lower lip wherever the head has gone.
function toLips(q,cup,x,top,radius){
    const s=q.busy,low=q.seated&&q.table!==undefined?q.table+.095:1.17;
    cup.rotation.set(-.19*s-.43*q.tip,0,0);
    w.set(0,-.067,.096).multiply(q.head.scale).add(q.head.position)
        .applyQuaternion(q.neck.quaternion).add(q.neck.position);
    w.sub(v.set(0,top,-radius).applyQuaternion(cup.quaternion));
    cup.position.set(x,low,q.seated?.34:.29).lerp(w,s);
    cup.position.z+=.085*sin(PI*s);
}

// Lead the elbow out and forward as the drink comes up. At a table it starts
// out to the side, above the edge.
function guide(q,s){
    if(q.seated&&q.table!==undefined)q.right.bend.set(-1,-.25-.7*s,-.25+.35*s);
    else q.right.bend.set(-.32-.56*s,-1,-.55+.73*s);
}

const steel=paint(0x77818a,K.metal,.4),cell=paint(0x55d8dc,K.screen,.5,1.2);
const extra=(q,draw)=>q.hold(draw,q.right.hand.material);

export const FITTED={
    // The slate lies on the left hand and the index finger scrolls the list.
    read:{grips:['point','tablet'],
        attention(q,t){
            const e=smooth(-.3,.5,sin(t*.7)),c=(t+q.phase)%6.4;
            q.busy=e;q.pitch+=.06+.34*e;q.yaw+=.26*(1-e);
            q.scroll=beat(c,1.3,2,2.3,2.7);
            q.tap=e*(beat(c,.9,1.2,2,2.3)+beat(c,3.5,3.7,3.8,4.05));
        },
        move(q,t,p,k){
            const [slate]=q.prop;
            ready(q,()=>q.right.bend.set(-.95,-.31,-.42));
            slate.position.set(.03,Math.max(1.15,q.seated&&q.table?q.table+.11:0)+.03*k,.33);
            slate.rotation.set(-2.01,-.12,.05);
            const place=(arm,x,y,z)=>set(arm,w.set(x,y,z).applyQuaternion(slate.quaternion).add(slate.position),slate.quaternion);
            place(q.left,.120,.087,-.02715);
            place(q.right,-.18,.112-.052*q.scroll,.0812+.034*(1-q.tap));
        }},
    sip:{grips:['glass','rest'],attention:drinking,
        move(q){
            const s=q.busy;
            ready(q);
            toLips(q,q.prop[0],-.14,.0466,.041);
            guide(q,s);
            cradle(q.right,q.prop[0],-.004,.35+.62*s);
            rest(q,q.left);
        }},
    // One hand around the mug, the other flat beneath it between sips.
    mug:{grips:['glass','rest'],attention:drinking,
        move(q){
            const [cup]=q.prop,s=q.busy;
            ready(q,()=>cup.scale.setScalar(.88));
            toLips(q,cup,-.03,.044,.0365);
            guide(q,s);
            cradle(q.right,cup,.004,.45+.5*s);
            // At a table that arm would run through the edge. Rest it instead.
            if(q.seated&&q.table!==undefined){rest(q,q.left);return;}
            q.left.bend.set(.6,-1,-.4);
            // The lower hand lets go as the mug leaves for the lips.
            press(v.set(0,-.0484,0).applyQuaternion(cup.quaternion).add(cup.position),
                n.set(0,-1,0).applyQuaternion(cup.quaternion),f.set(-.62,0,.78).applyQuaternion(cup.quaternion),.0235,.075,w2,turn2);
            blend(q,q.left,w2,turn2,1-smooth(.03,.7,s),.06);
        }},
    talk:{grips:['relax','rest'],
        move(q,t){
            const e=q.busy,a=.04*sin(t*3.4)*e;
            ready(q);
            // Open the palm on the way up.
            facing(turn2,f.set(.06,.28+a*2,.95),n.set(.42,.82,-.2));
            blend(q,q.right,w2.set(-.20,1.17+a+(q.table>1.1?.13:0),.33),turn2,e,.09);
            rest(q,q.left);
        }},
    // Seated listeners rest their hands. Standing ones fold them at the belt.
    listen:{grips:['relax','rest'],
        move(q){
            ready(q);
            if(q.seated){rest(q,q.right);rest(q,q.left);return;}
            facing(turn,f.set(.56,-.80,.16),n.set(0,-.1,-1));
            set(q.right,w.set(-.06,.965,.215),turn);
            clasp(q.left,q.right,.055);
        }},
    // Closing the collar on a power cell, held above whatever bench is there.
    work:{grips:['glass','glass'],
        move(q,t){
            ready(q,()=>{
                q.part=extra(q,b=>{
                    b.lathe(0,-.105,0,[[0,0],[.034,0],[.0405,.006],[.0405,.098],[.034,.1]],16,steel);
                    b.lathe(0,-.012,0,[[.036,0],[.036,.016]],16,cell);
                });
                q.cap=extra(q,b=>b.lathe(0,-.005,0,[[.034,0],[.041,.003],[.041,.094],[.032,.102],[0,.102]],16,P.amberPaint));
                q.right.bend.set(-.9,-.75,-.3);q.left.bend.set(.9,-.75,-.3);
            });
            const e=q.busy,screw=.32*sin(t*2.6)*e,{part,cap}=q;
            part.position.set(.015,Math.max(1.17,(q.bench??1)+.02),.34);
            part.rotation.set(-.12,0,.7);
            cap.quaternion.copy(part.quaternion).multiply(spin.setFromAxisAngle(UP,screw));
            cap.position.set(0,.006+.004*sin(t*.33),0).applyQuaternion(part.quaternion).add(part.position);
            cradle(q.left,part,-.056,.25);
            cradle(q.right,cap,.052,.5);
        }},
    // The ring stays on its bolt and the handle swings around it.
    wrench:{grips:['curl','relax'],
        move(q){
            const [tool]=q.prop,e=q.busy,a=mix(-1.08,-.38,q.pull);
            ready(q,()=>{tool.scale.set(.76,1,1);q.right.bend.set(-.7,-1,-.4);});
            tool.rotation.set(0,0,a);
            v.set(0,.31,0).applyQuaternion(tool.quaternion);
            tool.position.set(-.045,1.39,.44).sub(v);
            // Hold it upright in front of the hip between turns.
            tool.position.lerp(v.set(-.25,1.04,.27),e);
            tool.quaternion.slerp(turn2.setFromAxisAngle(X.set(1,0,0),.55),e);
            grasp(q.right,tool,-.02);
            press(v.set(.007,1.39,.44),n.set(1,0,0),f.set(-.05,.72,.69),.029,.07,w2,turn2);
            blend(q,q.left,w2,turn2,1-e);
        }},
    // Tip the piece towards the buyer and turn it with both hands.
    offer:{grips:['rest','rest'],
        move(q,t){
            const [piece]=q.prop,e=q.busy;
            ready(q);
            piece.position.set(0,mix(1.08,1.21,e),mix(.32,.40,e));
            piece.rotation.set(.25*e,.22*sin(t*1.1)*e,0,'YXZ');
            for(const arm of [q.right,q.left]){
                const k=arm.side;
                press(v.set(k*.075,.03,0).applyQuaternion(piece.quaternion).add(piece.position),
                    n.set(k,0,0).applyQuaternion(piece.quaternion),f.set(-k*.06,.30*e,1),.0185);
                set(arm,w,turn);
            }
        }},
    // The crate sits on both palms, with the wrists clear of its near edge.
    carry:{grips:['rest','rest'],
        move(q){
            const [crate]=q.prop;
            ready(q);
            crate.position.set(0,1.18,.40);
            for(const arm of [q.right,q.left]){
                const k=arm.side;
                press(v.set(k*.11,1.06,.31),n.set(0,-1,0),f.set(-k*.1,0,1),.0285);
                set(arm,w,turn);
            }
        }},
    marshal:{grips:['curl','curl'],
        move(q,t){
            const e=smooth(.01,.2,q.stage.aloft),a=e*(.5+.5*sin(t*3));
            ready(q,()=>{for(const baton of q.prop)baton.scale.set(.76,1,.76);});
            for(const [i,arm] of [q.right,q.left].entries()){
                const k=arm.side,baton=q.prop[i];
                baton.position.set(k*mix(.25,.38,e),.86+.32*e+.14*a,mix(.11,.34,e));
                baton.rotation.set(mix(1.5,.15,e),0,-k*(.10+.35*a));
                grasp(arm,baton,-.02);
            }
        }},
    // Hands clasped behind the back, so no rail is needed.
    watch:{grips:['relax','rest'],
        move(q){
            ready(q,()=>{q.right.bend.set(-1,-.25,-.45);q.left.bend.set(1,-.25,-.45);});
            facing(turn,f.set(.80,-.58,-.08),n.set(0,0,-1));
            set(q.right,w.set(-.045,1.0,-.195),turn);
            clasp(q.left,q.right,.055,-1);
        }},
    // Both the bottle and the glass stay in the hands. The mouth of the bottle
    // finds the glass, so the stream always lands inside the rim.
    pour:{grips:['glass','glass'],
        move(q){
            const [bottle,glass]=q.prop,e=q.busy;
            ready(q,()=>{
                q.right.hand.scale.setScalar(.93);
                q.stream=extra(q,b=>b.rod([0,0,0],[0,1,0],.0035,paint(0xc8701c,K.glass,.8,1.4),6));
                q.right.bend.set(-1,-.55,-.2);q.left.bend.set(.8,-.8,-.4);
            });
            const y=Math.max(1.08,(q.bench??1)+.02),tilt=smooth(.35,1,e);
            glass.position.set(.085,y,.33);
            glass.rotation.set(0,0,.16*tilt);
            bottle.rotation.set(0,0,-1.75*tilt);
            // Bring the bottle over first, then tip it about its mouth.
            w2.set(-.012,.128,0).applyQuaternion(glass.quaternion).add(glass.position);
            bottle.position.set(-.16,y+.10,.30).lerp(v.set(0,-.15,0).applyQuaternion(bottle.quaternion).add(w2),smooth(0,.6,e));
            cradle(q.right,bottle,-.035,.3-1.2*tilt);
            cradle(q.left,glass,.05,.3);
            q.stream.visible=tilt>.93;
            q.stream.position.set(0,.056,0).applyQuaternion(glass.quaternion).add(glass.position);
            q.stream.position.x=w2.x;
            q.stream.scale.y=w2.y-q.stream.position.y;
        }},
    point:{grips:['point','relax'],
        move(q){
            ready(q);
            const e=q.busy;
            aim(q.right,f.set(.05,mix(-.95,.04,e),mix(.3,1,e)),n.set(mix(.8,.1,e),-e,mix(0,.05,e)),turn2);
            set(q.right,w2.set(mix(ease(q.right),-.17,e),mix(.90,1.35,e),mix(.07,.47,e)+.03*sin(PI*e)),turn2);
            rest(q,q.left);
        }}
};
// One hand closes over the back of the other, in front or behind.
function clasp(over,under,along,k=1){
    v.set(0,along,-.019).applyQuaternion(under.hand.quaternion).add(under.W);
    n.set(0,0,-1).applyQuaternion(under.hand.quaternion);
    press(v,n,f.set(-over.side*.86,-.5,k*.05),.0285,.07);
    set(over,w,turn);
}
