// A relief pilot walks the aisle to the empty end of the bar. The feet
// have absolute landing marks so a pause, skipped frame or replay is safe.
import * as THREE from 'three';
import {Build,paint,K,tint,smooth} from './opusHelixKit.js';
import {traveller} from './helixTailoring.js';

const {sin,cos,PI,atan2,acos,hypot,min,max}=Math;
const stride=.48, step=.54, count=9, endZ=.134, startZ=endZ+stride*count;

function lowerBody(root,material,{pant,boot}){
    const seam=tint(pant,.68),sole=paint(0x171c24,K.leather,.24);
    const part=(name,draw)=>{
        const b=new Build(23,.62);
        draw(b);
        const mesh=b.mesh(material,root);
        mesh.name=name;
        return mesh;
    };
    const pelvis=part('hip',b=>b.ball(0,0,0,.177,.113,.119,pant,14));
    const legs=[-1,1].map(side=>{
        const thigh=part('thigh',b=>{
            b.lathe(0,0,0,[[.068,-.437],[.079,-.34],[.092,-.21],[.096,-.09],[.084,0],[.056,.045],[0,.057]],12,pant);
            b.box(side*.085,-.209,0,.036,.152,.117,seam,.012);
            b.box(side*.101,-.155,0,.023,.047,.124,pant,.009);
            b.ball(0,-.43,0,.072,.077,.077,seam,10);
        });
        const shin=part('shin',b=>{
            b.lathe(0,0,0,[[.053,-.43],[.064,-.27],[.074,-.15],[.066,0]],12,pant);
            b.lathe(0,0,0,[[.053,-.46],[.064,-.33],[.075,-.24],[.074,-.21]],12,boot);
            b.lathe(0,0,0,[[.077,-.24],[.077,-.218],[.062,-.213]],12,sole);
            b.box(0,-.025,.066,.102,.127,.034,boot,.014);
        });
        const shoe=part('boot',b=>{
            b.box(0,-.071,.052,.118,.038,.253,sole,.013);
            b.box(0,-.037,.053,.11,.058,.24,boot,.018);
            b.ball(0,-.005,.009,.057,.063,.078,boot,10);
        });
        return {side,thigh,shin,shoe};
    });
    let previous;
    return (s,bob,shift)=>{
        if(previous===s)return;
        previous=s;
        const y=.904+bob;
        pelvis.position.set(shift,y,0);
        for(const {side,thigh,shin,shoe} of legs){
            const even=side===1?0:1;
            const last=2*Math.floor((s-even)/2)+even;
            const u=smooth(.04,.96,s-last-1);
            const from=last<=0?0:min(count+.12,last+.5),to=min(count+.12,last+2.5);
            const swing=sin(PI*u),z=stride*(from+(to-from)*u-s);
            const x=side*traveller.hip;
            // Each thigh and shin has a fixed length. Solve the knee in the
            // sagittal plane, then roll the toe forward during swing.
            const h=.09+swing*(.091-.021*cos(PI*u)),drop=y-h;
            const angle=atan2(z,drop),flex=acos(min(1,hypot(drop,z)/.86));
            thigh.position.set(x+shift,y,0);
            thigh.rotation.x=-angle-flex;
            shin.position.set(x+shift,y-.43*cos(angle+flex),.43*sin(angle+flex));
            shin.rotation.set(flex-angle,0,-atan2(shift,.43));
            shoe.position.set(x,h,z);
            shoe.rotation.set(.18*sin(2*PI*u),side*.085,0);
        }
    };
}

export function arrivingPilot(put){
    const visitor={id:'relief-pilot',rig:'docker',style:'coils',outfit:'flight',
        coat:0x326060,trim:0xe49947,skin:0x965439,hair:0x352421};
    const pilot=put(visitor,3.23,startZ,PI,{
        fit:traveller,walkRig:lowerBody,detail:.5,phase:1.3,
        hands:[.46,.38],
        attention(g,t){
            const s=min(count,max(0,(t-.55)/step));
            // Ease into the first step and decelerate during the final one.
            const d=s<1?s*s*(2-s):s>count-1?count-(count-s)**2*(2-count+s):s;
            const moving=smooth(0,.66,d)*(1-smooth(count-1,count,d));
            const wave=sin(PI*d),shift=.029*wave*moving;
            const bob=.032*wave*wave*moving;
            g.root.position.z=startZ-stride*d;
            g.torso.position.set(shift,.921+bob,0);
            g.walkRig(d,bob,shift);
            g.swing=-cos(PI*d)*moving;
            g.signal=smooth(5.5,6.08,t)*(1-smooth(6.48,7.17,t));
            g.leanIn=smooth(6.85,7.75,t);
            const turn=smooth(4.4,5.75,t);
            g.torso.rotation.x+=.07*moving+.082*g.leanIn;
            g.torso.rotation.y+=.14*g.swing+.44*turn;
            g.torso.rotation.z-=.034*wave*moving;
            g.yaw=.64*smooth(3.9,5.25,t)+.07*sin(t*.71);
            g.pitch=.15*moving+.14*smooth(6.6,6.9,t)*(1-smooth(6.9,7.25,t));
        },
        move(g){
            const a=g.signal,k=g.leanIn,s=g.swing;
            g.left.reach(.244+.09*a,.856+.046*s*s+.586*a,.09+.175*s+.21*a,
                [.06,-1+1.91*a,.26+.28*a],[ -1+.6*a,0,.1+.84*a]);
            g.right.reach(-.24+.096*k,.858+.053*s*s+.18*k,.083-.175*s+.063*k,
                [.10+.63*k,-1+.64*k,.36-.38*k],[1-.82*k,-.36*k,.1-.94*k]);
        }
    });
    pilot.root.userData.arrival=true;
    return pilot;
}
