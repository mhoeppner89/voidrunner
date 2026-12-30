// Work for the named figures at the seven surface ports. Every job supplies
// a pose, a pair of moving hands and whatever those hands are holding.
import {K,paint,smooth} from './opusHelixKit.js';
import {P,tumbler} from './opusHelixProps.js';
import {STAND,PLANT,SIT,PERCH,LEAN} from './opusHelixPeople.js';
import {FITTED} from './portHandwork.js';

const {sin,PI}=Math,mix=(a,b,t)=>a+(b-a)*t;
export const pulse=(c,a,b,d,e)=>smooth(a,b,c)*(1-smooth(d,e,c));
export const STANCES={stand:[STAND,0],plant:[PLANT,0],lean:[LEAN,0],sit:[SIT,-.44],perch:[PERCH,-.13]};
const down=(q,arm)=>arm==='r'?q.right.reach(-.21,.89,.09,[.08,-.95,.3],[.8,0,-.2]):q.left.reach(.22,.89,.09,[-.08,-.95,.3],[-.8,0,-.2]);
// Hands on a tabletop, or resting on the thighs when there is no table.
const rest=(q,arm)=>{
    const k=arm==='r'?-1:1,a=arm==='r'?q.right:q.left;
    if(!q.seated)return down(q,arm);
    a.reach(k*.17,q.table??1.06,.36,[-k*.2,-.1,.95],[0,-1,.1]);
};
const pale=paint(0xe6e2d6,K.metal,.3);

export const TASKS={
    // Checking a tally, with a look up at whatever is being counted.
    read:{hands:[.4,.8],
        attention(q,t){const e=smooth(-.3,.5,sin(t*.7));q.busy=e;q.pitch+=.05+.30*e;q.yaw+=.26*(1-e);},
        move(q,t){const [s]=q.prop;s.position.set(.02,1.13,.34);s.rotation.set(-1,.05,.05);q.left.reach(.14,1.08,.29,[-.45,.3,.8],[-.6,.5,.1]);q.right.reach(-.15+.05*sin(t*3.1)*q.busy,1.20,.24,[.6,-.4,.7],[.25,-1,.2]);},
        props:[q=>{q.box(0,0,0,.25,.18,.016,P.black,.006);q.box(0,0,.010,.22,.15,.004,paint(0x8fe6e0,K.screen,.6,1.2,0,.3),0);}]},
    sip:{hands:[1,.45],
        attention(q,t){const c=(t+q.phase)%13;q.busy=pulse(c,6,7,8.2,9.2)*(1-q.look);q.pitch+=.08*q.busy;q.yaw+=.22*pulse(c,1,1.8,4,5);},
        move(q){const s=q.busy,low=q.seated?(q.table??1.06)+.11:1.13,y=mix(low,1.42,s),z=mix(.35,.25,s);q.prop[0].position.set(-.13+.10*s,y,z);q.prop[0].rotation.x=-.6*s;q.right.reach(-.205+.10*s,y,z-.03,[.55,.1,.75],[.8,0,-.4]);rest(q,'l');},
        props:[q=>tumbler(q,0,-.05,0,1.05,0xd99a30)]},
    mug:{hands:[1,1],
        attention(q,t){const c=(t+q.phase)%15;q.busy=pulse(c,8,9,10.6,11.8)*(1-q.look);q.pitch+=.10*q.busy+.05;q.smile=.3*(1-q.busy);},
        move(q){const s=q.busy,low=q.seated?(q.table??1.06)+.09:1.15,y=mix(low,1.41,s),z=mix(.35,.24,s);q.prop[0].position.set(0,y,z);q.prop[0].rotation.x=-.5*s;q.right.reach(-.075,y,z-.02,[.4,.1,.85],[.9,0,.2]);q.left.reach(.075,y,z-.02,[-.4,.1,.85],[-.9,0,.2]);},
        props:[q=>q.lathe(0,-.055,0,[[0,0],[.042,0],[.046,.02],[.044,.105],[.038,.105],[.037,.09],[0,.09]],12,pale)]},
    talk:{hands:[.3,.35],
        attention(q,t){const c=(t+q.phase)%9;q.busy=pulse(c,1,1.7,5.8,6.8);q.yaw+=.16*sin(t*.8);q.smile=.4*q.busy;q.brow+=.4*q.busy;},
        move(q,t){const e=q.busy,w=.04*sin(t*3.4)*e,b=q.seated?.12:0;q.right.reach(mix(-.20,-.19,e),mix(.90+b,1.19,e)+w,mix(.10+b*2,.36,e),[mix(.1,.05,e),mix(-.9,.3,e),.9],[mix(.8,.3,e),mix(0,.9,e),-.1]);rest(q,'l');}},
    listen:{hands:[.55,.55],
        attention(q,t){q.pitch+=.05+.04*sin(t*1.3)*smooth(.2,.7,sin(t*.4));q.tilt+=.05*sin(t*.31);},
        move(q){if(q.seated){rest(q,'r');rest(q,'l');return;}q.right.reach(.03,1.13,.23,[.85,.15,.3],[.1,-.2,-1]);q.left.reach(-.02,1.08,.25,[-.85,.1,.3],[-.1,-.2,-1]);}},
    // Both hands busy on a surface at waist height.
    work:{hands:[.8,.7],
        attention(q,t){const e=pulse((t+q.phase)%12,8,8.8,10.6,11.5);q.busy=1-e;q.pitch+=.36*q.busy;q.yaw-=.2*e;},
        move(q,t){const e=q.busy,y=q.bench??1.06;q.right.reach(-.13+.06*sin(t*2.6)*e,y+.03+.02*sin(t*5.2)*e,.38,[.35,-.35,.85],[.2,-.9,.1]);q.left.reach(.15,y,.36,[-.4,-.2,.9],[-.1,-1,.1]);}},
    wrench:{hands:[1.05,.4],
        attention(q,t){const c=(t+q.phase)%10;q.pull=c<6.4?.5-.5*Math.cos(c*PI/.8):0;q.busy=pulse(c,6.6,7.2,9,9.8);q.yaw+=.35*q.busy;q.torso.rotation.y+=.08*q.pull;},
        move(q){const e=q.busy,a=.75-.75*q.pull,x=mix(-.12,-.22,e),y=mix(1.36-.2*(1-a),.98,e),z=mix(.40,.18,e);q.prop[0].position.set(x,y,z);q.prop[0].rotation.set(mix(.4+a*.5,2.4,e),0,.1);q.right.reach(x-.02,y-.02,z-.02,[.4,.3,.8],[.7,-.2,-.4]);q.left.reach(mix(.18,.24,e),mix(1.36,.95,e),mix(.40,.12,e),[-.3,.6-.9*e,.7],[-.2,-.1,1-e]);},
        props:[q=>{q.box(0,.12,0,.03,.34,.014,P.steel,.005);q.at(0,.31,0,()=>q.lathe(0,-.009,0,[[.026,0],[.05,0],[.05,.018],[.026,.018],[.026,0]],10,P.steel),0,PI/2);q.box(0,-.02,0,.036,.10,.02,P.amberPaint,.006);}]},
    // Show the piece, then turn it so the buyer sees the other side.
    offer:{hands:[.62,.5],
        attention(q,t){const e=pulse((t+q.phase)%10,1,2,6.5,7.6);q.busy=e;q.pitch+=.18-.18*e;q.smile=.7*e;q.brow+=.4*e;},
        move(q,t){const e=q.busy,y=mix(1.05,1.22,e),z=mix(.32,.43,e);q.right.reach(-.10,y,z-.09,[.1,.1,1],[0,1,0]);q.left.reach(.12,y,z-.09,[-.2,.1,.95],[-.3,.9,0]);q.prop[0].position.set(.01,y+.05,z);q.prop[0].rotation.y=t*.4*e;},
        props:[q=>{q.lathe(0,0,0,[[.055,0],[.075,.01],[.075,.05],[.055,.06],[.055,0]],14,P.brass);}]},
    carry:{hands:[.7,.7],lean:[-.05,0,0],
        attention(q){q.pitch+=.06;},
        move(q){q.right.reach(-.19,1.02,.30,[.5,-.1,.8],[.9,.3,0]);q.left.reach(.19,1.02,.30,[-.5,-.1,.8],[-.9,.3,0]);q.prop[0].position.set(0,1.07,.37);},
        props:[q=>{q.box(0,0,0,.36,.24,.28,pale,.02);q.box(0,.0,.145,.2,.1,.01,P.amberPaint,0);q.box(0,.125,0,.37,.02,.29,P.hullLight,.006);}]},
    // Pad marshal. The batons only rise while a hull is moving.
    marshal:{hands:[1.2,1.2],
        attention(q){q.pitch-=.08+.22*q.stage.aloft;},
        move(q,t){const e=smooth(.01,.2,q.stage.aloft),w=e*(.5+.5*sin(t*3));for(let i=0;i<2;i++){const k=i?1:-1,y=.88+.54*e+.16*w,x=.27+.16*e,z=.13+.12*e;(i?q.left:q.right).reach(k*x,y,z,[k*.2,-1+1.7*e,.5],[-k,.1,.1]);q.prop[i].position.set(k*x,y+.02,z+.05);q.prop[i].rotation.set(2.7-2.5*e,0,-k*(.12+.4*w));}},
        props:[0,1].map(()=>q=>{q.rod([0,-.09,0],[0,.06,0],.018,P.black,6);q.rod([0,.06,0],[0,.42,0],.022,paint(0xff9a3c,K.glow,.5,2.6),7);})},
    watch:{hands:[.5,.4],
        attention(q,t){q.yaw+=.4*sin(t*.23+q.phase);q.pitch-=.08;},
        move(q){q.right.reach(-.18,1.02,.30,[.3,-.2,.9],[0,-1,.1]);q.left.reach(.18,1.02,.30,[-.3,-.2,.9],[0,-1,.1]);}},
    // Bar and canteen staff.
    pour:{hands:[.95,.5],
        attention(q,t){const c=(t+q.phase)%11;q.busy=pulse(c,1.2,2.4,5,6);q.pitch+=.28*q.busy;q.smile=.5*(1-q.busy);q.yaw+=.2*(1-q.busy)*sin(t*.5);},
        move(q){
            const e=q.busy,lip=q.bench??1.06;
            q.prop[0].position.set(-.10,lip+.11+.12*e,.34);
            q.prop[0].rotation.set(0,0,-1.25*e);
            q.prop[1].position.set(.075,lip,.40);
            q.right.reach(-.17,lip+.12+.12*e,.31,[.5,.1,.8],[.9,.1,-.3]);
            q.left.reach(.17,q.bench===undefined?1.10:lip+.09,.35,[-.62,-.05,.78],[-.7,-.4,-.2]);
        },
        props:[q=>q.lathe(0,-.10,0,[[0,0],[.036,0],[.038,.13],[.014,.19],[.014,.25],[0,.25]],10,paint(0x8a4413,K.glass,.9,1)),q=>tumbler(q,0,0,0,1.05,0xc8701c)]},
    // One arm out, pointing along the figure's own bearing.
    point:{hands:[.35,.5],
        attention(q,t){const e=pulse((t+q.phase)%11,1,1.8,5,6);q.busy=e;q.yaw+=.3*(1-e)*sin(t*.6);},
        move(q){const e=q.busy;q.right.reach(mix(-.21,-.20,e),mix(.9,1.40,e),mix(.09,.54,e),[.05,mix(-.95,.08,e),mix(.3,1,e)],[mix(.8,.2,e),mix(0,-.9,e),-.2]);down(q,'l');}},
};
// Portrait-fitted figures have sculpted hands. Their grips and contacts are in
// portHandwork.js, everybody else keeps the poses above.
for(const [job,fitted] of Object.entries(FITTED)){
    const task=TASKS[job],{attention,move}=task;
    task.grips=fitted.grips;
    task.attention=(q,t,p)=>(q.fittedCast&&fitted.attention||attention)?.(q,t,p);
    task.move=(q,t,p,k)=>(q.fittedCast?fitted.move:move)(q,t,p,k);
}
// Hands are built with the figure, so choose them before constructing it.
export const taskHands=(task,fitted)=>fitted?task.grips.map(name=>(b,side,o)=>o.fitted(b,side,o,name)):task.hands;

const RIGS=['stock-traffic','drifter','crew','docker','lane-patron'],OWN=new Set(['mara-vek','rin-vek','crew','drifter','docker','stock-traffic','lane-patron']);
const NAMED={
    // The cold-chain dispatcher at Serein wears the clinic's coral piping.
    'elin-rua':{id:'elin-rua',rig:'stock-traffic',style:'bun',outfit:'officer',coat:0xe9e4d6,trim:0xc56a5c,skin:0xb9794f,hair:0x2a1c1a},
};
// Anybody with a line of dialogue gets a body, including later arrivals.
export function castMember(id){
    if(typeof id!=='string'||OWN.has(id))return id;
    if(NAMED[id])return {...NAMED[id]};
    let n=0;for(const c of id)n=(n*31+c.charCodeAt(0))>>>0;
    return {id,rig:RIGS[n%5],style:null,outfit:null,coat:[0x2f5d74,0x8a5a34,0x586b43,0x7a3f3a,0x51507a,0xa58a4a][n%6],trim:0xc49a56};
}
