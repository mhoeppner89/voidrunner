// The Tide Exchange: a glazed quay where the terraces' harvest, the diving
// crews' gear and newly rigged hulls change hands between two tides.
import {flyAlong} from './dockHulls.js';
import * as T from 'three';
import {Build,Glows,Mirror,K,A,paint,tint,random,smooth,contacts} from './opusHelixKit.js';
import {P,pipe,gauge,guardRail,serviceBridge} from './opusHelixProps.js';
import {Figure,PLANT,LEAN} from './opusHelixPeople.js';
import {Crowd} from './dockCrowd.js';
import {visit,onward} from './helixMotion.js';
import {Day} from './azureRoomsDay.js';
import {C,TAU,CROPS,mix,disc,dome,pylons,bush,palm,vine,planter,petalHouse,turbine,rotor,awning,harbourLamp,tray,jar,basket,skiff,flock} from './azureRoomsKit.js';

const {sin,cos,PI,max,min,abs,floor,sqrt}=Math;
const SPAN=9.6,SPRING=4.92,RISE=3.28,FRONT=6.5,BACK=-10.4,SEA=-4.8,BAY=4.225;
const STALL=[-5.55,-1.5,.47],BENCH=[-.15,-5.2],SLIP=[5.52,-1.72,-.82],MILLS=[[-46,-74,13],[34,-92,15]];
const vault=(a,z,k=0)=>[sin(a)*(SPAN+k),SPRING+cos(a)*(RISE+k),z];
const pulse=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
const place=([x,z,yaw=0],u,y,v)=>[x+u*cos(yaw)+v*sin(yaw),y,z-u*sin(yaw)+v*cos(yaw)];

function roof(b){
    const arch=(z,k,w,p,n=24)=>b.tube(Array.from({length:n+1},(_,i)=>vault(mix(-PI/2,PI/2,i/n),z,k)),w,8,p);
    b.ghost(()=>{
        for(let i=0;i<=4;i++){
            const z=BACK+i*BAY;arch(z,0,.13,C.lime);arch(z,-.55,.06,C.teal);
            for(let j=0;j<=18;j++){const a=mix(-PI/2,PI/2,j/18),q=vault(a,z,-.55);b.rod(vault(a,z,0),q,.03,C.lime,5);if(j<18)b.rod(q,vault(mix(-PI/2,PI/2,(j+1)/18),z,0),.022,P.brass,5);}
            for(const k of [-1,1]){b.lathe(k*SPAN,SPRING-.42,z,[[.17,0],[.30,.18],[.34,.34],[.34,.44],[.2,.48]],12,C.teal);}
        }
        for(let j=1;j<12;j++){const a=mix(-PI/2,PI/2,j/12),q=vault(a,0);b.rod([q[0],q[1],BACK],[q[0],q[1],FRONT],j===6?.10:.045,j===6?C.teal:C.lime,6);}
        for(let i=0;i<4;i++)for(let k=1;k<4;k++)arch(BACK+(i+k/4)*BAY,.02,.022,C.lime,16);
        // The seaward end is a rising sun in iron and coloured glass.
        for(let j=1;j<12;j++){const a=mix(-PI/2,PI/2,j/12);b.rod([sin(a)*2.1,SPRING+cos(a)*.95,BACK],vault(a,BACK,-.5),.035,C.lime,6);}
        b.tube(Array.from({length:19},(_,i)=>{const a=mix(-PI/2,PI/2,i/18);return [sin(a)*2.1,SPRING+cos(a)*.95,BACK];}),.07,7,C.teal);b.box(0,SPRING,BACK,SPAN*2,.26,.24,C.lime,.05);b.box(0,SPRING-.17,BACK+.02,SPAN*2,.05,.18,C.hearth,.01);
        for(let j=0;j<12;j++){const a0=mix(-PI/2,PI/2,j/12),a1=mix(-PI/2,PI/2,(j+1)/12);if(j%2)continue;b.sheet(3,1,(u,v)=>{const a=mix(a0,a1,u),p=[sin(a)*2.1,SPRING+cos(a)*.95],q=vault(a,BACK,-.5);return [mix(p[0],mix(p[0],q[0],.34),v),mix(p[1],mix(p[1],q[1],.34),v),BACK];},j%4?C.coral:C.corn,true);}
    });
    for(const x of [-4.3,3.0])b.at(x,0,BACK,()=>{b.lathe(0,0,0,[[.36,0],[.36,.14],[.22,.24],[.19,.6],[.16,SPRING-.7],[.30,SPRING-.35],[.34,SPRING-.12]],16,C.lime);b.lathe(0,.62,0,[[.20,0],[.225,.04],[.20,.08]],16,P.brass);for(const k of [-1,1])b.ghost(()=>b.tube([[k*.14,SPRING-1.15,0],[k*.40,SPRING-.55,0],[k*1.05,SPRING-.16,0]],.05,7,C.teal,undefined,1,5));});
}
// Lime arcades with a trade in every arch.
function arcade(b,g,r,side){
    for(let i=0;i<4;i++){
        const z=BACK+(i+.5)*BAY;
        if(side>0&&(i===1||i===2))continue; // open service arch behind the stern
        b.at(side*(SPAN+.25),0,z,()=>{
            b.box(-BAY/2,SPRING/2,0,.62,SPRING,.9,C.lime,.06);b.box(-BAY/2,.35,.04,.74,.7,1,C.chalk,.05);b.box(0,SPRING-.22,0,BAY,.5,.86,C.lime,.05);b.box(0,SPRING+.05,.10,BAY,.14,1.06,C.teal,.03);
            b.box(0,2,-1.55,BAY,4.1,.2,[C.teal,paint(0xb0654a,K.metal,.2,0,0,.5),C.deep,C.teal][i],.02);
            b.ghost(()=>{b.at(0,2.35,.02,()=>{for(const [q,w,p] of [[1.78,.16,C.chalk],[1.60,.05,C.coral]])b.tube(Array.from({length:17},(_,k)=>{const a=mix(-PI/2,PI/2,k/16);return [sin(a)*q,cos(a)*q*.92,.38];}),w,7,p);});
                for(const [y,n] of [[1.12,9],[1.75,8],[2.38,7]]){b.box(0,y-.04,-1.15,3.2,.06,.55,C.teak,.01);for(let k=0;k<n;k++){const u=-1.45+k*2.9/(n-1),q=r();if(q<.4)jar(b,u,y,-1.1,r(.28,.46),[0xd98a22,0x4f8f3a,0xb8412c,0x2f9490,0xe0b33c][floor(r(0,4.99))],.8);else if(q<.7)basket(b,u,y,-1.1,.17,floor(r(0,6)),r);else b.box(u,y+.15,-1.1,.24,.3,.3,[C.aqua,C.coral,C.sail,C.corn][k%4],.03);}}
                b.box(0,3.05,-1.2,2.6,.05,.12,C.hearth,.01);b.box(0,.5,-.55,3.2,1,.7,i%2?C.teak:C.deep,.04);b.box(0,1.03,-.55,3.35,.07,.85,C.chalk,.02);for(let k=0;k<3;k++)tray(b,-1.05+k*1.05,1.06,-.5,.92,.6,k+i,r,{rx:.18,h:.18});});
            awning(b,0,3.35,.35,3.35,1.25,.62,{n:9,poles:false,a:[C.aqua,C.brick,C.aqua,C.brick][(i+(side>0))%4],sag:.08});
            b.ghost(()=>{b.rod([-BAY/2,2.95,.5],[-BAY/2,2.95,.86],.02,P.brass,5);b.lathe(-BAY/2,2.52,.86,[[.03,0],[.10,.04],[.13,.18],[.10,.32],[.02,.40]],10,paint(0xffb966,K.glow,.5,1.9));});
        },side>0?-PI/2:PI/2);
        for(let k=0;k<4;k++)vine(g,side*(SPAN-.35),SPRING+.02,z+r(-1.8,1.8),r(.4,1.1),r,k%2?0:C.corn);
    }
}
function sack(b,x,y,z,s,hex,r,ry=0){
    b.at(x,y,z,()=>{b.lathe(0,0,0,[[0,0],[.20,0],[.27,.07],[.27,.24],[.21,.36],[.22,.40],[.265,.44],[.25,.47],[.19,.43]],13,tint(C.rope,r(.95,1.25)));b.ghost(()=>{b.lathe(0,.40,0,[[.215,0],[.10,.10],[0,.15]],12,paint(hex,K.leather,.12));b.at(.02,.24,.262,()=>b.box(0,0,0,.17,.12,.01,C.teal,.003));});},ry,0,0,s);
}
function produce(b,g,r){
    b.at(STALL[0],0,STALL[1],()=>{
        // Three banked rows let the whole season be seen at once.
        for(const [y,z,h] of [[.52,.62,.52],[.86,-.05,.86],[1.20,-.72,1.20]])b.box(0,h/2-.04,z,5.1,h-.08,.70,z>0?C.teal:C.deep,.04);
        b.ghost(()=>{for(let i=0;i<18;i++)b.box(-2.42+i*.285,.26,.985,.20,.40,.025,i%3===1?C.aqua:C.teal,.008);b.box(0,.50,.99,5.14,.06,.05,C.teak,.01);b.box(0,.04,.99,5.14,.08,.06,C.navy,.01);});
        const kinds=[0,3,2,1,4, 2,0,5,3,1, 4,1,0,2,5];for(let k=0;k<3;k++)for(let i=0;i<5;i++)if(k||i!==4)tray(b,-2.02+i*1.01,[.54,.88,1.22][k],[.62,-.05,-.72][k],.95,.64,kinds[k*5+i],r,{rx:.20,h:.20});
        // Ground spices from the high terraces, heaped to a point.
        b.ghost(()=>{for(let i=0;i<4;i++)b.at(1.72+(i%2)*.40,.52,.47+floor(i/2)*.36,()=>{b.lathe(0,0,0,[[0,0],[.10,0],[.175,.09],[.18,.115],[.16,.10]],15,P.brass);b.lathe(0,.095,0,[[.158,0],[.05,.15],[0,.185]],15,paint([0xd8621e,0xe2b02f,0x8f2f22,0x6f8a35][i],K.leather,.08));});});
        awning(b,0,3.42,-1.15,5.5,2.75,.55,{n:13,a:C.aqua,sag:.12});b.ghost(()=>{for(const k of [-1,1])b.rod([k*2.75,0,-1.15],[k*2.75,3.42,-1.15],.05,C.teak,8);});
        for(let i=0;i<9;i++)b.ghost(()=>{const u=-2.4+i*.6,q=CROPS[(i*2+1)%6];b.rod([u,2.96,.55],[u,2.62,.55],.006,C.rope,4);for(let k=0;k<7;k++)b.ball(u+.05*sin(k*2.4),2.62-k*.048,.55+.05*cos(k*2.4),.038,.045,.038,paint(q.p[k%3],K.leather,.4),6);});
        // A dial balance hangs from the middle pole.
        b.ghost(()=>{b.rod([.55,2.9,.85],[.55,2.44,.85],.01,P.steel,5);b.at(.55,2.28,.85,()=>{b.at(0,0,0,()=>b.lathe(0,-.04,0,[[0,0],[.16,0],[.17,.02],[.17,.07],[.14,.08],[0,.075]],18,P.brass),0,PI/2);b.at(0,0,.043,()=>b.lathe(0,0,0,[[.135,0],[0,.002]],18,C.lime),0,PI/2);b.box(.03,.03,.052,.012,.10,.006,P.red,0,);});for(let i=0;i<3;i++){const a=i*TAU/3;b.rod([.55,2.12,.85],[.55+sin(a)*.2,1.66,.85+cos(a)*.2],.005,P.steel,4);}b.lathe(.55,1.60,.85,[[0,0],[.12,0],[.215,.07],[.22,.08],[.19,.075],[0,.02]],18,P.brass);for(let i=0;i<6;i++)b.ball(.55+.07*sin(i*2.1),1.66,.85+.07*cos(i*2.1),.05,.048,.05,paint(CROPS[0].p[i%3],K.leather,.5),7);});
    },STALL[2]);
    for(const [u,v,s,h] of [[-2.35,1.65,1.12,0xe4c878],[-1.70,1.78,1.0,0xb4532f],[-2.05,2.28,1.05,0x6e4a34],[1.05,1.75,1.0,0xdfd7c2]]){const p=place(STALL,u,0,v);sack(b,...p,s,h,r,STALL[2]);}
    for(const [u,v,k] of [[.35,1.55,0],[-.25,1.60,3]])basket(b,...place(STALL,u,0,v),.25,k,r);
    // Lots already sold, strapped up and waiting for a berth.
    for(const [x,z,ry,n,c] of [[-7.6,4.0,.35,3,0],[-6.35,4.5,.28,2,2],[-2.4,-8.4,.1,4,1],[-3.6,-8.9,-.1,3,4],[1.55,-8.9,.12,3,0]])for(let i=0;i<n;i++)tray(b,x+.04*sin(i*5),i*.30,z,1.2,.86,c+i,r,{ry:ry+.07*sin(i*7),h:.28,wood:i%2?C.drift:C.teak});
    planter(b,g,-8.15,0,2.55,1.0,1.0,r,{h:.62,size:.95});planter(b,g,8.2,0,4.0,1.0,1.0,r,{h:.62,size:1.0,bloom:paint(0xf07a3c,K.cloth,.2)});
}
function* chandlery(b,scene,look,r){
    const [x,z]=BENCH;
    b.at(x,0,z,()=>{
        // Travelling frame and chain block.
        for(const k of [-1,1]){for(const e of [-1,1]){b.rod([k*2.35,.12,e*.75],[k*2.05,3.72,0],.075,C.coral,9);b.at(k*2.35,.14,e*.75,()=>b.lathe(0,-.05,0,[[0,0],[.14,0],[.14,.10],[0,.10]],12,P.black),0,0,PI/2);}b.rod([k*2.27,1.0,-.56],[k*2.27,1.0,.56],.04,C.coral,7);b.box(k*2.35,.27,0,.12,.10,1.6,C.coral,.02);}
        b.box(0,3.78,0,4.7,.26,.30,C.coral,.03);b.ghost(()=>{for(let i=0;i<9;i++)b.box(-2.05+i*.51,3.78,.155,.22,.17,.012,i%2?P.black:C.corn,0);b.box(0,3.58,0,.50,.26,.44,C.teal,.05);b.ball(.16,3.58,.24,.035,.035,.02,P.red,7);for(const k of [-.62,.62]){b.rod([k*.28,3.46,0],[k,2.93,0],.016,P.steel,5);}});
        // Cradle, bench and a spread of overhauled gear.
        b.box(0,.42,.98,3.7,.10,.86,C.teak,.02);b.box(0,.80,.98,3.9,.09,.98,C.teak,.02);for(const k of [-1,1])for(const e of [-.36,.36])b.box(k*1.72,.40,.98+e,.12,.80,.12,C.teal,.02);
        b.ghost(()=>{
            b.box(-.02,.852,1.02,2.3,.012,.72,C.aqua,.004);
            b.at(-1.18,.94,1.02,()=>{b.lathe(0,-.34,0,[[.075,0],[.075,.42],[.052,.46],[.045,.92],[.062,.94],[.062,1.0],[.035,1.0]],12,P.steel);b.lathe(0,-.20,0,[[.09,0],[.10,.02],[.10,.20],[.09,.22]],12,C.coral);b.lathe(0,.10,0,[[.082,0],[.082,.03]],12,C.lagoon);b.box(0,.02,-.11,.10,.34,.09,C.deep,.02);},-1.2,0,PI/2);
            b.at(.62,.86,1.0,()=>{b.lathe(0,0,0,[[0,0],[.21,0],[.23,.03],[.23,.08],[.17,.12],[.15,.22],[.09,.27],[0,.28]],18,C.lime);b.lathe(0,.125,0,[[.165,0],[.172,.03],[.158,.07]],18,C.lagoon);for(let i=0;i<8;i++){const a=i*TAU/8;b.ball(sin(a)*.20,.09,cos(a)*.20,.016,.016,.016,P.brass,6);}});
            for(let i=0;i<4;i++)b.lathe(1.12+i*.15,.848,1.12-.10*(i%2),[[0,0],[.045,0],[.045,.12],[.03,.16],[.03,.20],[0,.20]],9,[C.teal,C.coral,C.corn,C.teal][i]);
            for(let i=0;i<7;i++)b.box(-.55+i*.10,.862,1.24,.026,.016,.20+.05*(i%3),i%3?P.steel:C.coral,.004);
            for(let i=0;i<4;i++)b.at(-1.3+i*.85,.63,.98,()=>{b.box(0,0,0,.62,.30,.6,[C.teal,C.corn,C.deep,C.coral][i],.03);b.box(0,.05,.305,.26,.05,.02,P.brass,.006);});
        });
        // Diving lungs and propulsors on the rack behind.
        for(const k of [-1,1])b.at(k<0?-3.45:1.55,0,k<0?-.35:-1.55,()=>{b.box(0,1.15,-.22,1.5,2.3,.08,C.teak,.02);for(const e of [-.7,.7])b.box(e,1.15,-.12,.08,2.36,.12,C.teal,.02);b.ghost(()=>{for(let i=0;i<3;i++){const u=-.42+i*.42;b.lathe(u,.32,.05,[[0,0],[.13,.02],[.15,.10],[.15,.62],[.10,.74],[.05,.77],[.05,.86],[0,.87]],12,k>0?[C.corn,C.lime,C.corn][i]:[C.coral,C.lime,C.teal][i]);for(const y of [.48,.88])b.lathe(u,y,.05,[[.155,0],[.165,.02],[.155,.05]],12,P.black);b.at(u,1.72,-.10,()=>{if(k>0){b.ball(0,0,.10,.15,.16,.14,P.brass,12);b.ball(0,0,.20,.09,.09,.06,C.pane,10);}else{for(let j=0;j<4;j++)b.at(0,0,.04,()=>b.box(0,.10,0,.07,.18,.02,P.brass,.01),0,0,j*TAU/4+.4);b.ball(0,0,.06,.045,.045,.05,C.coral,8);}});}b.box(0,2.34,.02,1.56,.05,.4,C.teak,.01);b.box(0,2.30,.10,1.3,.025,.05,C.hearth,.004);});},k*-.28);
    });
    yield;
    // The drive hangs free, its fan turning over for the buyer.
    const pod=new Build(171);pod.ghost(()=>pod.at(0,0,0,()=>{
        pod.lathe(0,-1.0,0,[[.24,0],[.40,.06],[.50,.30],[.56,.62]],26,C.lime);pod.lathe(0,-.38,0,[[.56,0],[.60,.02],[.60,.16],[.56,.18]],26,P.copper);pod.lathe(0,-.20,0,[[.55,0],[.62,.18],[.70,.62],[.74,.94],[.70,1.02],[.60,.98],[.52,.70],[.50,.40],[0,.38]],28,C.teal);pod.lathe(0,.72,0,[[.745,0],[.765,.03],[.745,.07]],28,P.brass);
        for(let i=0;i<8;i++){const a=i*TAU/8;pod.at(sin(a)*.60,-.10,cos(a)*.60,()=>pod.box(0,.15,.02,.10,.52,.10,i%2?C.lime:C.coral,.03),a);}pod.lathe(0,-1.03,0,[[.22,0],[0,.02]],20,C.lagoon);
        for(let i=0;i<3;i++)pipe(pod,[[.40*sin(i*2),-.86,.40*cos(i*2)],[.66*sin(i*2),-.55,.66*cos(i*2)],[.68*sin(i*2),-.10,.68*cos(i*2)]],.028,P.copper,.5);
        for(const y of [-.55,.50])pod.lathe(0,y,0,[[.62+.1*(y>0),0],[.645+.1*(y>0),.02],[.62+.1*(y>0),.05]],28,P.steel);
    },0,PI/2));const drive=new T.Group();pod.mesh(look.surface,drive);
    const fan=new Build(172);for(let i=0;i<11;i++)fan.at(0,0,0,()=>fan.sheet(2,4,(u,v)=>[(u-.5)*(.12+.10*v)+.10*v*v,.10+.42*v,(u-.5)*-.12],P.steel,true),0,0,i*TAU/11);fan.at(0,0,0,()=>fan.lathe(0,-.05,0,[[0,0],[.15,0],[.13,.14],[.05,.24],[0,.25]],16,C.coral),0,PI/2);
    const blades=fan.mesh(look.surface,drive);blades.position.z=.52;drive.position.set(x,2.42,z);scene.add(drive);
    return {drive,blades};
}
// A greased slip: the hull on show can be in the water by the next tide.
const liftHeight=.92;
function slipway(b,r){
    b.at(SLIP[0],0,SLIP[1],()=>{
        for(const k of [-1,1]){b.box(k*.92,.16,-1.55,.30,.30,9.3,C.teak,.04);b.box(k*.92,.325,-1.55,.12,.04,9.3,P.steel,.008);}for(let i=0;i<8;i++)b.box(0,.09,-5.7+i*1.2,3.0,.16,.34,C.drift,.03);
        for(const z of [-1.75,1.55]){b.box(0,.50,z,3.0,.22,.42,C.coral,.04);b.box(0,.80,z,.62,.40,.50,C.teak,.05);b.box(0,1.01,z,.66,.06,.54,C.rope,.02);for(const k of [-1,1]){b.rod([k*1.30,.56,z],[k*1.05,1.94,z],.075,C.coral,8);b.box(k*.98,1.97,z,.46,.13,.44,C.rope,.05);b.at(k*.92,.40,z,()=>b.lathe(0,-.07,0,[[0,0],[.13,0],[.13,.14],[0,.14]],12,P.iron),0,0,PI/2);}}
        // Padded saddles meet the lower fuselage just inside the fins.
        for(const [z,h] of [[-1.75,2.227],[1.55,2.448]]){
            b.box(0,(h+1)/2,z,.49,h-1,.38,P.steel,.03);
            b.box(0,h-.05,z,.77,.1,.4,C.rope,.025);
        }
        for(const k of [-1,1])b.box(k*.98,.52,-.1,.14,.16,3.4,C.coral,.03);
        // Rigger's steps, paint pots and a teal sail with the yard's sheer line.
        b.at(2.25,0,.55,()=>{for(let i=0;i<4;i++){b.box(0,.22+i*.25,-.42+i*.27,.82,.06,.27,C.teak,.012);}for(const k of [-1,1]){b.rod([k*.42,.06,-.62],[k*.42,1.02,.44],.04,C.coral,7);b.rod([k*.42,1.0,.44],[k*.42,0,.62],.035,C.coral,7);b.rod([k*.42,1.02,.44],[k*.42,1.85,.44],.022,P.brass,6);}},.35);
        b.ghost(()=>{for(let i=0;i<4;i++){const u=-1.98+.26*(i%2),v=1.7+.25*floor(i/2);b.lathe(u,0,v,[[0,0],[.10,0],[.11,.20],[.095,.20],[.09,.17]],11,P.steel);b.lathe(u,.17,v,[[.09,0],[0,.004]],10,[C.teal,C.coral,C.corn,C.lime][i]);}});
    },SLIP[2],0,0,[1,liftHeight,1]);
    serviceBridge(b,5.69,-7.21,5.88,5.38,C.teal,C.hearth);
    guardRail(b,4.61,2.34,3.7,C.coral);
    // Carry the cut-away arcade on a deep lintel, leaving clearance
    // under the vault for the stabilisers to pass out to the quay.
    const z0=BACK+BAY,z1=BACK+3*BAY;
    b.box(SPAN,SPRING-.085,(z0+z1)/2,.4,.21,z1-z0,C.deep);
    for(const z of [z0,z1]){
        b.box(SPAN,SPRING/2,z,.33,SPRING,.36,C.lime);
        b.box(SPAN-.185,2.29,z,.066,3.98,.14,C.coral);
        b.box(SPAN-.21,1.66,z,.06,.57,.17,C.hearth);
    }
    // Two hose drums share the slipway's seaward footing.
    for(const x of [3.38,4.12])b.at(x,.56,-6.92,()=>{
        b.box(0,-.32,0,.49,.48,.42,C.deep);
        b.at(0,0,0,()=>b.lathe(0,0,0,[[.31,0],[.31,.05],[.23,.05],[.23,.38],[.31,.38],[.31,.44],[0,.44]],12,C.coral),0,PI/2);
    });
}
function harbour(b,g,r){
    b.box(-.6,-.12,BACK-1.8,20.5,.24,4.0,C.chalk,.04);b.box(-.6,-.44,BACK-3.72,20.6,.62,.24,C.stone,.05);for(let i=0;i<8;i++)b.lathe(-9.4+i*2.52,SEA-1,BACK-2.6,[[.42,0],[.42,1.6],[.30,2],[.30,-SEA+.8]],9,C.chalk);
    b.ghost(()=>{for(const x of [-7.6,-2.0,1.3]){b.lathe(x,0,BACK-3.15,[[.22,0],[.22,.08],[.12,.16],[.12,.42],[.21,.50],[.19,.60],[0,.63]],11,C.navy);}for(const x of [-9.0,-4.9,.0])harbourLamp(b,x,0,BACK-3.2,3.3);});
    // The terraces across the water, stepped down to their own small quay.
    b.at(-29,SEA,-62,()=>{for(const [k,[q,y,h]] of [[17,0,4.4],[13,4.4,3.6],[9.2,8,3.2],[5.6,11.2,3]].entries()){b.lathe(0,y,0,[[q,0],[q,h-.4],[q+.35,h-.3],[q+.35,h],[0,h]],40,C.lime);for(let i=0;i<11-k*2;i++){const a=.42+(i-(10-k*2)/2)*2.6/q;b.at(sin(a)*q,y+h*.46,cos(a)*q,()=>{b.box(0,0,0,1.0,h*.44,.2,i%3?C.hearth:C.deep,.08);},a);}for(let i=0;i<9-k;i++){const a=-.6+i*.27;bush(g,sin(a)*(q-.8),y+h,cos(a)*(q-.8),1.7,r,undefined,6);}}dome(b,0,14.2,0,4.6,{ribs:10,seg:22});});
    dome(b,8,SEA+3.4,-74,6.4,{ribs:10,seg:24});pylons(b,8,-74,5.6,8,SEA+3,SEA,.6);dome(b,20,SEA+2.6,-66,4.2,{ribs:9,seg:20});pylons(b,20,-66,3.6,7,SEA+2.4,SEA,.5);b.rod([13,SEA+3.4,-72],[17,SEA+3,-68],.7,C.lime,10);
    petalHouse(b,g,-3,-2.2,-36,4.1,r,{sea:SEA,crop:2});for(const m of MILLS)turbine(b,m[0],SEA,m[1],m[2]);
    // Distant archipelago headlands visible through the seaward vault.
    for(const [x,z,q,h] of [[-96,-480,82,24],[94,-460,86,26]]){const k=[];for(let i=0;i<=10;i++){const v=i/10,w=q*(1-v)**1.5+q*.08;k.push([w,h*v],[w*.985,h*(v+.06)]);}b.lathe(x,SEA,z,k.map(([a,y],i)=>[a,y,i<2?tint(C.sail,.92):tint([C.leaf,C.olive,C.lime2,C.pine][(i>>1)%4],.84)]),24,C.leaf);}
}

export function* buildExchangeSteps({scene,camera,look}){
    const r=random(171),d=look.lowPower?.72:1,b=new Build(171,d),g=new Build(174,look.lowPower?.75:1),marks=new Build(175),glow=new Glows();g.occlude=false;
    const day=new Day(look,{sun:[-.52,.66,-.42],colour:[1,.87,.66],power:1.38,sky:.34,ring:[-.28,.73,.62]}),u=look.uniforms;
    roof(b);yield;arcade(b,g,r,-1);yield;arcade(b,g,r,1);yield;produce(b,g,r);yield;
    const engine=yield* chandlery(b,scene,look,r);slipway(b,r);yield;
    b.ghost(()=>harbour(b,g,r));yield;
    // Dyed shade cloths between the arches, one for every growing season.
    b.ghost(()=>{for(const [i,[x,z,w,l]] of [[-4.6,-4.1,4.8,3.2],[.9,-.1,4.6,3.1],[5.4,-4.3,4.6,3.2],[-2.3,-8.2,4.4,3.0]].entries()){b.sheet(12,7,(s,t)=>{const a=(s-.5)*w,c=(t-.5)*l,k=max(0,1-((x+a)/(SPAN))**2);return [x+a,SPRING+RISE*sqrt(k)-.85-.42*sin(PI*s)*sin(PI*t),z+c];},[0xe6d9b8,0xb4532f,0x2a8f8c,0xd9a436].map(c=>paint(c,K.cloth,.1,.6))[i],true);}});
    // The tide line in the paving leads from the water to the counters.
    for(let i=0;i<26;i++)marks.at(-1.15+.55*sin(i*.42),.006,6.2-i*.62,()=>marks.sheet(4,1,(s,t)=>[(s-.5)*.95,0,(t-.5)*.16+.10*sin(s*TAU)],i%4===2?C.coral:C.teal),0);
    for(const k of [-1,1])marks.box(k*7.35,.006,-2,.07,.006,16.4,C.teal,0);disc(marks,.9,.006,1.2,1.25,C.teal,48,1.14);disc(marks,.9,.006,1.2,.98,C.coral,48,.93);for(let i=0;i<8;i++)marks.at(.9,.006,1.2,()=>marks.sheet(1,1,(s,t)=>[(s-.5)*(1-t)*.22,0,.10+.76*t],i%2?C.corn:C.teal),i*TAU/8);
    const set=b.mesh(look.surface,scene);set.name='architecture';set.frustumCulled=false;const green=g.mesh(day.leaves,scene);green.name='planting';green.frustumCulled=false;marks.mesh(look.surface,scene);
    const deck=new Build(176);deck.quad([-11.6,0,10],[11.6,0,10],[11.6,0,BACK-3.6],[-11.6,0,BACK-3.6],paint(0x8d8a7c,K.deck,.76,0,0,.55));const mirror=new Mirror(look,deck.mesh(look.surface,scene),{scale:look.lowPower?.3:.46,wet:.94});
    const glass=new Build(177);for(let i=0;i<4;i++)glass.sheet(16,1,(s,t)=>vault(mix(-PI/2,PI/2,s),BACK+(i+t)*BAY,.03),C.pane);day.panes(glass,scene);
    day.horizon(scene,{level:SEA,lagoon:[-4,-40,92],farms:[[19,-38,9,12,.2],[-20,-34,8,10,-.3],[48,-60,14,15,.1]],foam:[[-3,-36,3.4],[-29,-62,17.4],[8,-74,6],[20,-66,4],...MILLS.map(([x,z,h])=>[x,z,h*.17])]});
    yield;
    const lamps=[...[-1,1].flatMap(k=>[0,1,2,3].map(i=>({p:[k*(SPAN-.15),2.4,BACK+(i+.5)*BAY],i:4.2,r:5.5,soft:.6}))),{p:place(STALL,0,2.6,.7),i:4,r:5,soft:.6},{p:[BENCH[0],3.1,BENCH[1]+1.6],i:5,r:6,soft:.6},{p:place(SLIP,-.6,3.2,2.4),i:6,r:7,soft:.7},
        {cool:1,p:[0,16,-6],i:230,r:40,soft:6},{cool:1,p:[-3,6,14],i:85,r:30,soft:4}];
    yield* look.lightSteps({min:[-11.4,0,-14],max:[11.4,8.6,9],cell:look.lowPower?.72:.55},b.finishRoom(),lamps,{bounce:.42,ambient:[.014,.16]});
    u.uWarm.value.setRGB(1,.60,.29);u.uCool.value.setRGB(.42,.67,.91);u.uFog.value.setRGB(.44,.71,.79);u.uHaze.value=.0012;u.uFar.value=6.5;u.uGain.value=.66;
    look.accent(0,[BENCH[0],2.42,BENCH[1]-1.1],2.6,.05,.5,.46);
    for(const k of [-1,1])for(let i=0;i<4;i++)glow.add(k*(SPAN-.62),2.72,BACK+i*BAY,.95,0xffa850,.40,A.flame);for(let i=0;i<36;i++)glow.drift(r(-8,8),r(.4,3.5),r(-9,7),r(.010,.020),0xffe9b8,.45,r(.03,.09),r(2,3.4),.5);glow.mesh(look,scene);

    // Baskets ride an endless rope from the quay to the stalls and back.
    const ropeY=5.15,turnRadius=.35,near=FRONT+3,far=BACK-2.6,span=near-far;
    const turnLength=PI*turnRadius,halfLoop=span+turnLength,centre=-7.25;
    const lineShape=new Build(178);
    lineShape.ghost(()=>{
        for(const x of [-7.6,-6.9])lineShape.rod([x,ropeY,far],[x,ropeY,near],.012,P.black,5);
        for(const end of [-1,1]){
            const z=end>0?near:far;
            lineShape.tube(Array.from({length:13},(_,i)=>[centre-turnRadius*cos(i*PI/12),ropeY,z+end*turnRadius*sin(i*PI/12)]),.012,5,P.black);
            lineShape.lathe(centre,ropeY,z,[[0,0],[.335,0],[.335,.055],[0,.055]],24,P.brass);
            lineShape.rod([centre,ropeY+.09,z],[centre,ropeY+.10,z-end*(end>0?3:2.6)],.048,C.teal,6);
        }
        for(let i=0;i<=4;i++){
            const z=BACK+i*BAY;
            lineShape.box(centre,ropeY+.10,z,.95,.07,.09,C.teal,.02);
            for(const x of [-7.6,-6.9])lineShape.at(x,ropeY-.02,z,()=>lineShape.lathe(0,-.03,0,[[0,0],[.10,0],[.075,.03],[.10,.06],[0,.06]],10,P.brass),0,0,PI/2);
            lineShape.rod([centre,ropeY+.1,z],[centre,SPRING+RISE*sqrt(1-(centre/SPAN)**2),z],.025,C.lime,5);
        }
    });
    lineShape.mesh(look.surface,scene);
    const carrier=[0,1,2].map(k=>{const q=new Build(179+k);q.ghost(()=>{q.lathe(0,-.02,0,[[0,0],[.06,0],[.06,.05],[0,.05]],8,P.brass);for(const [a,c] of [[-.24,-.16],[.24,-.16],[-.24,.16],[.24,.16]])q.rod([0,0,0],[a,-.72,c],.008,C.rope,4);tray(q,0,-1.0,0,.62,.46,k*2+1,r,{h:.28});});return q.geometry();}),line=Array.from({length:look.lowPower?6:9},(_,i)=>{const m=new T.Mesh(carrier[i%3],look.surface);m.name='produce-basket';scene.add(m);return m;});
    const boat=(seed,len,p,load)=>{const q=new Build(seed);skiff(q,len,p,load,r);return q.mesh(look.surface,scene);},moor=boat(183,7.6,C.lime,1),second=boat(184,6.2,C.teal,2),launch=boat(185,7,C.coral,1);
    const mills=MILLS.map(([x,z,h],i)=>{const m=new Build(186);rotor(m,h);const o=m.mesh(look.surface,scene);o.position.set(x,SEA+h*.9,z+h*.2);o.userData.rate=.4+.08*i;return o;}),birds=flock(look,scene,look.lowPower?3:6,[2,6,-34],r);
    yield;
    const walkers=[
        onward(visit(-1.72,4,-1.64,-1.69,1.05,-2,-1.68),visit(-1.64,-1.69,-1.72,7.9,.98,17,0)),
        visit(.12,-12.1,.12,-7.3,1.1,4,0),
        visit(.38,6.3,.47,-2.68,1.0,.2,1.75),
        visit(-8.6,-8.2,-5.5,-8.2,.95,6,-.52),
        visit(8.65,-10.2,4.52,-10.2,1,1,-2.1),
        ...[[-7.7,-2.9,-1.9],[-7.1,-6.0,-1.2],[6.39,3.62,-2.62],[7.34,3.57,-1.65],[-1.4,-12.1,2.6],[-.65,-12.6,-2.3]].map(([x,z,yaw])=>({x,z,yaw}))];
    const crowd=new Crowd(look,scene,walkers);yield;
    const cast=[],put=(id,[x,y,z],yaw,o)=>{const f=new Figure(look,id,o);f.root.position.set(x,y,z);f.root.rotation.y=yaw;scene.add(f.root);cast.push(f);return f;};let scoop,grain,fruit,wrench,slate;
    // Grain runs through the seller's hand so a buyer can hear that it is dry.
    const seller=put('docker',place(STALL,2.95,0,.95),STALL[2]-.75,{phase:2,legs:PLANT,spine:{slouch:.10,twist:.06},gaze:{meet:.3},hands:[1,.75],dress:{vest:paint(0xd8c79b,K.cloth,.1),coat:paint(0x2b7c78,K.cloth,.14),sleeve:0x2a7672,roll:.5},
        attention(q,t){const c=t%8,e=pulse(c,1,2,5.4,6.4);q.lift=e;q.run=pulse(c,2,2.25,4.7,5.0);q.pitch+=.26-.14*e;q.yaw+=.16-.34*pulse(c,5,5.6,7.2,7.9);q.smile=.5+.3*sin(t);q.brow+=.5*e;},
        move(q){const e=q.lift,y=1.06+.36*e,w=.9*q.run;scoop.position.set(-.13,y,.34);scoop.rotation.set(0,0,-w*.8,'YXZ');q.right.reach(-.22,y+.01,.32,[.6,0,.8],[.6,.6,-.3]);q.left.reach(.07,1.02,.36,[-.55,.05,.8],[0,1,.1]);grain.visible=q.run>.04;const top=y-.02;grain.position.set(.035,1.05,.37);grain.scale.set(q.run,max(.01,top-1.05),q.run);}});
    scoop=seller.hold(q=>{q.rod([-.10,0,0],[0,0,0],.014,C.teak,6);q.sheet(8,3,(a,c)=>{const w=(a-.5)*PI;return [c*.16,-cos(w)*.05+.02,sin(w)*.05];},P.brass,true);q.ball(.08,-.008,0,.065,.018,.036,paint(0xe4c878,K.leather,.1),8);},look.surface);grain=seller.hold(q=>{q.rod([0,0,0],[0,1,0],.009,paint(0xe9cf86,K.leather,.1),6);},look.surface);
    yield;
    const buyer=put('crew',place(STALL,2.10,0,2.05),STALL[2]+2.45,{phase:5,spine:{slouch:.08,twist:-.08},gaze:{pitch:.18,meet:-1.2},hands:[.6,.7],dress:{coat:paint(0xb8583a,K.cloth,.12),sleeve:0xb0533a},
        attention(q,t){const n=smooth(-.2,.6,sin(t*.62+1));q.weigh=n;q.pitch+=.22-.16*n;q.yaw+=.18*(1-n);q.tilt+=.10*n;q.smile=.6*n;},move(q,t){const e=q.weigh;q.right.reach(-.11,1.04+.14*e+.02*sin(t*3)*e,.33,[.1,.1,1],[0,1,0]);fruit.position.set(-.10,1.095+.14*e+.02*sin(t*3)*e,.43);q.left.reach(.16,1.0,.18,[-.8,.1,.4],[-.1,-.2,-1]);}});
    fruit=buyer.hold(q=>{q.ball(0,0,0,.062,.058,.062,paint(0xe0862a,K.leather,.55),10);q.box(0,.058,0,.03,.01,.012,C.leaf,.003);},look.surface);
    yield;
    // The fitter brings a mounting ring up to torque, then tries the fan.
    const fitter=put('docker',[BENCH[0]+1.28,0,BENCH[1]+.12],-PI/2+.28,{phase:4,legs:PLANT,spine:{slouch:.02,tilt:.04},gaze:{pitch:-.16,yaw:-.12,meet:1.2},hands:[1.05,.4],dress:{vest:paint(0xd9a12f,K.cloth,.2),coat:paint(0x2f4a63,K.cloth,.14),sleeve:0x2f4a63},
        attention(q,t){const c=t%10;q.pull=c<6.4?.5-.5*cos(c*PI/1.6*2):0;q.rest=pulse(c,6.6,7.2,9.0,9.8);q.yaw+=.35*q.rest;q.pitch+=.1*q.rest;q.torso.rotation.y+=.08*q.pull;},
        move(q){const e=q.rest,a=.75-.75*q.pull,x=mix(-.12,-.22,e),y=mix(1.50-.22*(1-a),.98,e),z=mix(.40,.18,e);wrench.position.set(x,y,z);wrench.rotation.set(mix(.4+a*.5,2.4,e),0,.1);q.right.reach(x-.02,y-.02,z-.02,[.4,.3,.8],[.7,-.2,-.4]);q.left.reach(mix(.20,.24,e),mix(1.52,.95,e),mix(.40,.12,e),[-.3,.6-.9*e,.7],[-.2,-.1,1-e]);}});
    wrench=fitter.hold(q=>{q.box(0,.12,0,.030,.34,.014,P.steel,.005);q.at(0,.31,0,()=>q.lathe(0,-.009,0,[[.026,0],[.05,0],[.05,.018],[.026,.018],[.026,0]],10,P.steel),0,PI/2);q.box(0,-.02,0,.036,.10,.02,C.coral,.006);},look.surface);
    yield;
    const wright=put('stock-traffic',place(SLIP,1.84,0,3.11),SLIP[2]-1.43,{phase:6,legs:LEAN,spine:{slouch:.08,twist:.08},gaze:{yaw:.55,pitch:.0,meet:-.62},hands:[.75,.4],dress:{coat:paint(0xd9cda8,K.cloth,.12),sleeve:0xd2c69f},
        attention(q,t){const read=pulse(t%11,5,5.8,8.6,9.6);q.read=read;q.yaw-=.55*read;q.pitch+=.42*read-.04;q.point=pulse(t%11,1,1.9,3.8,4.8)*(1-q.look);},
        move(q,t){slate.position.set(.05,1.10,.31);slate.rotation.set(-1,.10,.05);q.left.reach(.17,1.06,.26,[-.45,.3,.8],[-.6,.5,.1]);const e=q.point;q.right.reach(mix(-.13+.04*sin(t*3)*q.read,-.16,e),mix(1.17,1.42,e),mix(.24,.52,e),[mix(.6,.32,e),mix(-.4,.12,e),.8],[.25,-1,.2]);}});
    slate=wright.hold(q=>{q.box(0,0,0,.26,.19,.014,C.teak,.005);q.box(0,0,.010,.23,.16,.003,C.lime);q.tube([[-.09,-.02,.013],[-.03,-.045,.013],[.06,-.03,.013],[.09,.02,.013]],.004,4,C.teal,undefined,1,3);for(let i=0;i<3;i++)q.box(-.02,.055-i*.022,.013,.13-.02*i,.006,.002,P.black);},look.surface);
    yield;
    const shopper=put('lane-patron',[-.75,0,-2.2],2.75,{phase:9,spine:{slouch:.14},gaze:{yaw:.1,meet:2.0},hands:[.4,.9],dress:{coat:paint(0x8c4a3a,K.cloth,.14),sleeve:0x8c4a3a},attention(q,t){q.yaw+=.45*smooth(-.2,.4,sin(t*.41));q.pitch-=.04;},move(q){q.right.reach(-.20,.90,.10,[.1,-.9,.4],[.8,0,-.2]);q.left.reach(.25,.80,.10,[-.05,-1,.2],[-.9,0,0]);}});
    shopper.hold(q=>{basket(q,.29,.42,.12,.16,0,random(4));q.tube([[.14,.56,.12],[.17,.76,.12],[.29,.82,.12],[.41,.76,.12],[.44,.56,.12]],.010,6,C.rope,undefined,1,4);},look.surface);yield;

    for(const m of [set,green])day.cast(m);for(const f of cast)f.root.traverse(o=>{if(o.isMesh)day.cast(o);});engine.drive.traverse(o=>{if(o.isMesh)day.cast(o);});day.cover(scene,[0,1.5,-3.2],14.5,90);
    const n=crowd.shades.length,shade=contacts(scene,[...crowd.shades.map(()=>[0,0,0,.36,.36,.6]),...cast.map(f=>[f.root.position.x,0,f.root.position.z,.42,.42,.66]),[STALL[0],0,STALL[1],2.95,1.35,.6,STALL[2]],[BENCH[0],0,BENCH[1]+.95,2.1,.7,.55],[BENCH[0],0,BENCH[1],.9,1.1,.45],[SLIP[0],0,SLIP[1],2.7,3.4,.72,SLIP[2]]]);
    const anchors={},mark=(id,p)=>{const o=new T.Object3D();o.position.set(...p);scene.add(o);anchors[id]=o;};mark('commodities',place(STALL,0,3.95,-.4));mark('equipment',[BENCH[0],4.3,BENCH[1]]);mark('shipyard',place(SLIP,0,4.58,1.6));
    mirror.hidden=[...cast.flatMap(f=>f.trifles),...mills];day.lampShips(scene,3.1);
    const display=new T.Object3D();
    display.position.set(...place(SLIP,0,2.12*liftHeight,-.32));
    display.rotation.y=SLIP[2]+PI;
    return {anchors,mirror,display,
        resize(aspect){camera.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(.73/max(.4,aspect))),27.5,62);camera.aspect=aspect;camera.updateProjectionMatrix();},
        update(t,hovered,pan=0){
            u.uTime.value=t;camera.position.set(.56*pan+.11*sin(t*.17),3.55+.02*sin(t*.09),12);camera.up.set(0,1,0);camera.lookAt(0,2.65,-4);
            crowd.update(t);for(const f of cast)f.update(t,hovered==='commodities'?f===seller:hovered==='equipment'?f===fitter:hovered==='shipyard'&&f===wright);birds(t);
            engine.drive.rotation.set(.02*sin(t*.7),.42+.05*sin(t*.31),.012*sin(t*.9));engine.blades.rotation.z=-t*1.7;for(const m of mills)m.rotation.z=-t*m.userData.rate;
            for(const [i,m] of line.entries()){
                const d=((t*.030+i/line.length)%1)*2*halfLoop,sign=d<halfLoop?1:-1;
                const leg=d%halfLoop,bend=max(0,leg-span)/turnRadius;
                m.position.set(centre-sign*turnRadius*cos(bend),ropeY-.05,
                    (sign>0?far:near)+sign*(min(span,leg)+turnRadius*sin(bend)));
                m.rotation.set(.05*sin(t*1.5+i),0,.05*sin(t*1.9+i*2));
            }
            moor.position.set(-6.2,SEA+.05+sin(t*.9)*.07,-18.4);moor.rotation.set(sin(t*.7)*.02,1.40+sin(t*.2)*.03,sin(t*.83)*.045,'YXZ');second.position.set(1.0,SEA+.05+sin(t*.8+2)*.07,-19.5);second.rotation.set(sin(t*.6)*.02,-1.7,sin(t*.77+1)*.05,'YXZ');
            const a=t*.05;launch.position.set(6+sin(a)*17,SEA+sin(t*1.3)*.07,-40+cos(a)*9);launch.rotation.set(-.05,Math.atan2(cos(a)*17,-sin(a)*9),.06,'YXZ');
            for(const [i,q] of crowd.shades.entries())shade.at.setXYZ(i,q.x,q.y,q.z);shade.at.needsUpdate=true;
        },
        // A freighter keeps its lane outside. The small hull is the one for sale.
        traffic(t,hauler){
            const a=(t*1.5+155)%356-178;
            flyAlong(hauler,a,11.6,-111,1,0,0,.10);
        },
        dispose(){day.dispose();}};
}
