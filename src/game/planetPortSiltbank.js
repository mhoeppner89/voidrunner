// Siltbank Colony. People here live under one brick-red pressure dome on the
// floor of the Black Mare, and make the seals that keep everyone else's air in.
import {Stage,still} from './planetPortStage.js';
import {smooth,A} from './opusHelixKit.js';
import {P,pipe,gauge,seal,span} from './opusHelixProps.js';
import {visit,onward} from './helixMotion.js';
import {lettering,M,G,K,TAU,mix,disc,strut,rail,paint,donut,archWall,pallet,ridge,boulder} from './planetPortKit.js';

const {sin,cos,PI,abs,max,floor}=Math;
const C={brick:M(0xa65749,.26,.6),dust:M(0xb76c60,.26,.5),dark:M(0x6a332c,.24,.6),grey:M(0x6d6b69,.35,.5),coal:M(0x2a2829,.3,.4),bone:M(0xd9cdbd,.35,.5),white:M(0xe8e0d2,.4,.35),steel:M(0x7d7c7a,.5,.5),rubber:paint(0x1c1a1b,K.leather,.5,0,0,.2),
    hot:G(0xff6a24,3.0),ember:G(0xff8a3a,1.6),lamp:G(0xffbf74,1.9),day:G(0xffc79a,1.05),red:G(0xff4a30,2.6,A.beacon),teal:G(0x79d8cf,1.6),yellow:M(0xd79a34,.4,.9),
    deck:paint(0x6b5a54,K.deck,.62,0,0,.8)};
const SEALS=[C.dust,C.rubber,C.bone,C.dark,C.rubber,C.yellow];
const stack=(b,x,z,R,r,n,k=0,y=0)=>{for(let i=0;i<n;i++)donut(b,x+.04*sin(i*4+k),y+i*r*1.92,z+.04*cos(i*3+k),R,r,SEALS[(i+k)%6],R>1.4?28:20,8);b.solid(x,y+n*r,z,R+r,n*r,R+r,true);};
// Worked ground beyond the airlock: raised factory frames and other domes.
function mare(s,level,{shift=0}={}){
    const {b,glow}=s;b.ghost(()=>{
        ridge(b,{from:-1.2,to:1.2,near:620,deep:190,base:level-4,h:92,seg:64,rows:5,p:M(0x54453f,.1),p2:M(0x483b37,.1),seed:3,steps:14});ridge(b,{from:-1.3,to:1.3,near:330,deep:60,base:level-3,h:20,seg:64,rows:4,p:M(0x3a3332,.1),seed:7});
        for(const [x,z,w,n] of [[-34,-96,17,4],[34,-122,20,5],[-88,-168,22,4],[4,-206,26,5]])b.at(x+shift,level,z,()=>{for(let i=0;i<n;i++){const e=-i*13;for(const k of [-1,1]){strut(b,[k*w,0,e],[k*w*.82,17,e],1.0,C.white);b.box(k*w,.5,e,3,1,3,C.grey,.1);}strut(b,[-w*.82,17,e],[0,22,e],.9,C.white);strut(b,[w*.82,17,e],[0,22,e],.9,C.white);strut(b,[-w*.9,9,e],[w*.9,9,e],.7,C.white);if(i<n-1){for(const k of [-1,1]){strut(b,[k*w*.82,17,e],[k*w*.82,17,e-13],.6,C.white);strut(b,[k*w*.9,9,e],[k*w*.9,9,e-13],.6,C.bone);}b.box(0,9.6,e-6.5,w*1.7,.8,12,C.grey,.05);b.box((i%2?-.35:.3)*w,13,e-6.5,w*.7,6,8,[C.dust,C.bone,C.brick][i%3],.2);b.box((i%2?-.35:.3)*w,13,e-2.4,w*.5,1.5,.3,C.ember,0);}}
            strut(b,[w*.3,22,-6],[w*.3,36,-6],1.6,C.brick);b.box(w*.3,36,-6,2.4,1,2.4,C.white,.1);glow.add(x+shift+w*.3,level+38,z-6,2.2,0xff4a38,.7,3);});
        for(const [x,z,q] of [[70,-150,26],[-58,-240,40],[128,-260,46]]){const y=level;b.lathe(x+shift,y,z,[[q,0],[q,q*.22],[q*.97,q*.26],[q*.88,q*.5],[q*.66,q*.72],[q*.34,q*.85],[0,q*.89]],26,C.dust);for(let i=0;i<13;i++){const a=i*TAU/13;b.tube([[q,.2],[.99*q,.26*q],[.9*q,.5*q],[.68*q,.73*q],[.36*q,.87*q],[0,.91*q]].map(([u,v])=>[x+shift+sin(a)*u,y+v,z+cos(a)*u]),q*.022,4,C.bone);}b.lathe(x+shift,y+q*.12,z,[[q*1.005,0],[q*1.005,q*.05]],26,C.ember);}
        for(let i=0;i<22;i++){const a=-1.1+i*.1,q=60+((i*37)%70);boulder(b,sin(a)*q+shift,level,-cos(a)*q,1.4+((i*13)%5)*.7,M(0x322c2b,.1),s.r);}
    });
    s.climate.streams(s.scene,[[[-140+shift,level+1.6,-88],[150+shift,level+1.6,-96],9,7,.7,0xffc080,2.2],[[150+shift,level+1.6,-101],[-140+shift,level+1.6,-93],7,6,.7,0xff5a38,2]],s.r);
}
export function* concourse(params){
    const s=new Stage(params,6201,{sun:[.10,.30,-.95],power:1.9,shade:.24}),{b,t,deck,glow,r}=s,PAD=[2.6,-5.6],DOOR=2.6,DZ=-25.5,R=29;
    deck.quad([-28,0,25],[30,0,25],[30,0,-31],[-28,0,-31],C.deck);
    // The shell: brick drum, ribs, and one ring of daylight panes.
    const prof=[[1,0],[1,.21],[.965,.33],[.88,.46],[.74,.575],[.56,.665],[.34,.725],[.15,.75]],N=26,CZ=1.5;
    const at=(a,k)=>{const [q,h]=prof[k];return [sin(a)*R*q,h*R,CZ+cos(a)*R*q];};
    b.ghost(()=>{for(let i=0;i<N;i++){const a=i*TAU/N,c=(i+1)*TAU/N,m=(a+c)/2;if(cos(m)>.72)continue;const door=abs(sin(m)*R-DOOR)<13&&cos(m)<0;
        for(let k=0;k<7;k++){if(door&&k<2)continue;const p=k===3?C.day:k===0?C.brick:[C.dust,C.brick,C.dust,C.dark][(i+k)%4],w=k===3?.10:.02;b.quad(at(mix(a,c,w),k),at(mix(a,c,1-w),k),at(mix(a,c,1-w),k+1),at(mix(a,c,w),k+1),p,sin(m)*0-1<0);}
        b.tube(prof.slice(door?2:0).map((_,k)=>at(a,k+(door?2:0))).map(([x,y,z])=>[x*.985,y,(z-CZ)*.985+CZ]),.42,5,C.grey);}
        for(const k of [2,3,4,6])b.tube(Array.from({length:49},(_,i)=>{const [x,y,z]=at(i*TAU/48,k);return [x*.98,y,(z-CZ)*.98+CZ];}),k===6?.5:.24,5,k===6?C.bone:C.steel);});
    for(let i=0;i<N;i++){const a=(i+.5)*TAU/N;if(cos(a)>.72||abs(sin(a)*R-DOOR)<13&&cos(a)<0)continue;b.solid(sin(a)*R,3,CZ+cos(a)*R,1.6,3,1.6);}
    yield;
    // Airlock portal. Both leaves are rolled back and the field holds the air.
    b.at(DOOR,0,DZ,()=>{
        for(const k of [-1,1]){b.box(k*12.1,5.8,0,3.6,11.6,6,C.bone,.12);b.box(k*10.5,5.5,2.6,.5,11,.5,C.coal,.03);for(let i=0;i<7;i++)b.at(k*12.1,1+i*1.6,3.03,()=>b.box(0,0,0,3.5,.62,.06,i%2?C.yellow:C.coal,0),0,0,k*.42);b.box(k*13.9,5.4,1.8,4.2,10.6,.8,C.dust,.06);for(let i=0;i<6;i++)b.box(k*(12.3+i*.62),5.4,2.26,.16,10.2,.12,C.dark,0);b.box(k*10.24,5.5,2.2,.06,10,.18,C.teal,0);}
        b.box(0,12.7,0,27.8,2.7,6,C.bone,.15);b.box(0,11.5,3.05,20.4,.5,.12,C.yellow,0);b.box(0,13.0,3.06,12,1.2,.1,C.coal,.02);b.at(-span('AIR LOCK',.78)/2,12.62,3.2,()=>lettering(b,'AIR LOCK',0,0,0,.78,C.lamp,.075,.3,.1));
        for(const k of [-1,1]){b.lathe(k*8.7,13,3.1,[[0,0],[.5,.1],[.5,.5],[0,.7]],12,C.red);glow.add(DOOR+k*8.7,13.4,DZ+3.6,1.5,0xff4a30,.6,3);}
        for(let i=0;i<9;i++)t.box(-9+i*2.25,.01,1.2,1.1,.012,.5,i%2?C.yellow:C.coal,0);
    });
    // The great press, still red from its last ring.
    const PX=-14.2,PZ=-9.4;
    b.at(PX,0,PZ,()=>{b.box(0,.6,0,8.2,1.2,6.2,C.coal,.08);for(const k of [-1,1])for(const e of [-1,1])b.lathe(k*2.9,1.2,e*1.9,[[.62,0],[.62,.3],[.44,.45],[.44,7.4],[.62,7.6],[.62,8]],14,C.steel);
        b.box(0,9.7,0,8.4,2.2,6,C.dust,.14);b.box(0,9.7,3.05,5.6,1.3,.12,C.dark,.03);b.at(-span('SEALS',1)/2,9.25,3.25,()=>lettering(b,'SEALS',0,0,0,1,C.lamp,.09,.3,.12));b.lathe(0,10.8,0,[[1.9,0],[1.9,1.5],[1.5,1.9],[0,1.9]],20,C.steel);for(const k of [-1,1])b.lathe(k*2.9,10.8,0,[[.8,0],[.8,1.0],[.5,1.3],[0,1.3]],14,C.brick);
        b.lathe(0,1.2,0,[[3.0,0],[3.0,.5],[2.6,.6],[0,.6]],30,C.steel);donut(b,0,1.84,0,1.9,.42,C.hot,34,8);
        for(const k of [-1,1])b.ghost(()=>pipe(b,[[k*3.8,10,-2],[k*4.7,9,-2],[k*4.7,1,-2.4]],.2,P.copper,1.6));for(let i=0;i<3;i++)gauge(b,3.0+i*.5,3.4,2.45,.2);},.34);
    const ram=s.prop(q=>{q.lathe(0,0,0,[[2.6,0],[2.7,.2],[2.7,.8],[1.2,1.1],[1.0,1.2],[1.0,6.2]],26,C.bone);q.lathe(0,-.02,0,[[2.4,0],[1.4,-.05]],26,C.ember);});
    s.every(q=>{const c=(q%9)/9,d=smooth(.0,.35,c)*(1-smooth(.55,.72,c));ram.position.set(PX,5.8-2.85*d,PZ);});ram.rotation.y=.34;
    s.lamp([PX+1.2,2.9,PZ+3.4],26,13,.7);glow.add(PX,2.4,PZ+.8,4.4,0xff6a24,.34,1);for(let i=0;i<9;i++)glow.drift(PX+r(-2,2),2.8,PZ+r(-1,1.6),r(1,2),0xb08a78,.18,r(.8,1.5),6,.8);
    yield;
    // Seals wait in stacks taller than the people who pour them.
    for(const [x,z,R2,q,n,k] of [[-20.6,-3,1.9,.36,6,0],[-19.4,2.4,1.5,.3,5,2],[-14.6,1.6,1.25,.26,6,4],[-17.2,6.6,1.7,.34,4,1],[17.8,4.4,2.1,.4,5,3],[21.8,.4,1.6,.32,7,5]])stack(b,x,z,R2,q,n,k);
    // Dispatch lives in a pressure cylinder that never passed inspection.
    b.at(18.4,0,-9.4,()=>{for(const e of [-3.4,2.6]){b.box(0,1.0,e,6.2,2.0,1.2,C.coal,.06);for(const k of [-1,1])strut(b,[k*2.8,0,e],[k*2.4,3.2,e],.6,C.grey);}
        b.at(0,4.5,0,()=>{b.at(0,0,0,()=>{b.lathe(0,-5.4,0,[[0,0],[1.6,.2],[2.8,.8],[3.3,1.6],[3.3,9.4],[3.05,10.0],[2.1,10.2],[2.1,10.0],[0,10]],30,C.bone);for(const e of [-3.4,-.6,2.6,3.9])b.lathe(0,e,0,[[3.3,-.18],[3.55,-.1],[3.55,.14],[3.3,.22]],30,C.dust);b.lathe(0,4.62,0,[[2.1,0],[0,.06]],28,C.ember);b.lathe(0,4.7,0,[[2.08,0],[2.3,.05],[2.3,.3],[2.08,.36]],28,C.coal);},0,PI/2);b.ghost(()=>{for(let i=0;i<4;i++)b.at(0,0,4.95,()=>b.box(0,0,0,4.2,.10,.12,C.coal,0),0,0,i*PI/4);});for(let i=0;i<3;i++)b.at(-3.28,.5,-2.6+i*1.9,()=>b.at(0,0,0,()=>{b.lathe(0,0,0,[[.55,0],[.62,.12],[.5,.2]],14,C.coal);b.lathe(0,.12,0,[[.5,0],[0,.02]],14,C.lamp);},0,0,PI/2));},0);
        for(let i=0;i<9;i++)b.box(-4.6,(i+.5)*.27,5.2-i*.42,2.2,.27*(i+1)*.12+.1,.44,C.steel,.01);b.box(-4.2,2.4,.2,2.0,.14,3.2,C.steel,.02);rail(b,[[-5.2,1.6,2.45],[-5.2,-1.2,2.45]],1,C.steel,C.yellow,1.4);},-.42);
    s.lamp([15.6,4.4,-3.4],17,12,.8);
    // Fitters' arcade: brick arches built from the dome's own clay.
    b.at(-15.4,0,-20.2,()=>{for(let i=0;i<3;i++)b.at(-5+i*5,0,0,()=>{archWall(b,5,6.2,3.3,4.2,1.4,i%2?C.brick:C.dark,{seg:12});b.box(0,2.2,-1.6,4.4,4.4,.2,C.coal,0);b.box(0,2.9,-1.44,2.6,.16,.1,C.lamp,0);if(i!==1){b.box(-.6,.55,-1,1.6,1.1,.8,C.steel,.04);b.box(.7,.9,-1.1,.8,1.8,.6,C.dust,.04);}else b.box(0,1.6,-1.38,2.4,3.2,.12,C.ember,0);});b.box(0,6.5,0,15.6,.5,2.0,C.bone,.05);for(let i=0;i<12;i++)b.box(-7+i*1.27,6.95,.5,.7,.45,.9,C.brick,.03);},.52);
    s.lamp([-13.8,3,-16.6],20,11,.8);
    // Polar crane: one beam on a ring rail, always carrying something.
    b.lathe(0,14.18,CZ,[[18.8,0],[20.6,0],[20.6,.35],[18.8,.35],[18.8,0]],48,C.steel);
    for(let i=0;i<24;i++){
        const a=i*TAU/24;
        b.rod([sin(a)*20.35,14.5,CZ+cos(a)*20.35],[sin(a)*20.35,17.4,CZ+cos(a)*20.35],.11,C.steel,6);
    }
    const crane=s.prop(q=>{q.box(0,0,0,39.2,1.3,1.5,C.yellow,.06);q.box(0,.85,0,39.2,.24,1.9,C.coal,.03);for(let i=0;i<16;i++)q.box(-18+i*2.4,0,.8,.16,1.1,.12,C.coal,0);q.box(-9.5,-1.0,0,3.4,1.1,2.4,C.dust,.1);q.box(-9.5,-1.0,1.24,2,.5,.06,C.lamp,0);for(const k of [-1,1])q.rod([-9.5+k*.4,-1.4,0],[-9.5+k*.4,-4.3,0],.05,C.coal,5);q.box(-9.5,-4.4,0,1.2,.5,.5,C.coal,.05);for(const k of [-1,1])q.rod([-9.5,-4.5,0],[-9.5+k*1.3,-5.3,0],.05,C.steel,5);donut(q,-9.5,-5.8,0,1.35,.3,C.dust,26,8);});
    crane.position.set(0,15.2,CZ);s.every(q=>{crane.rotation.y=.42+.55*sin(q*.045);});
    // Pad: a worn brick ring sunk in the floor, with fused marks at its centre.
    const [px,pz]=PAD;disc(t,px,.006,pz,9.3,C.dust,60,8.7);disc(t,px,.006,pz,8.5,C.bone,60,8.38);disc(t,px,.006,pz,3.8,C.bone,40,3.62);for(let i=0;i<12;i++)t.at(px,.007,pz,()=>t.box(0,0,6.3,.5,.008,2.2,i%3?C.bone:C.dust,0),i*TAU/12);
    for(let i=0;i<16;i++){const a=i*TAU/16;b.at(px+sin(a)*9.0,0,pz+cos(a)*9.0,()=>b.lathe(0,0,0,[[.2,0],[.2,.05],[.1,.09],[0,.1]],8,C.lamp));}for(const [u,v] of [[-1.5,-1.9],[1.5,-1.9],[-1.5,1.9],[1.5,1.9]]){b.box(px+u,.08,pz+v,1,.16,1.2,C.coal,.04);b.box(px+u,.24,pz+v,.55,.18,.7,C.yellow,.04);}
    // A flatbed with today's shipment, and pallets of regrind.
    b.at(-6.2,0,9.4,()=>{b.box(0,.62,0,2.6,.22,5,C.coal,.05);for(const k of [-1,1])for(const e of [-1.6,0,1.6])b.at(k*1.15,.36,e,()=>b.lathe(0,-.16,0,[[0,0],[.36,0],[.36,.32],[0,.32]],14,C.rubber),0,0,PI/2);stack(b,0,-1.2,.95,.2,3,1,.74);stack(b,0,1.2,.95,.2,2,4,.74);b.box(0,1.2,-2.4,2.4,1.1,.2,C.dust,.04);},.36);
    for(const [x,z,ry] of [[12.6,9.6,.3],[15.4,10.6,-.2]]){pallet(b,x,z,1.9,1.6,ry,C.grey);b.at(x,.16,z,()=>{for(let i=0;i<4;i++)b.box((i%2-.5)*.9,.36+floor(i/2)*.7,0,.84,.66,1.4,i%2?C.dust:C.bone,.12);},ry);}
    for(const [x,z] of [[-10.4,3.6],[13.4,1.2]]){b.ghost(()=>{b.lathe(x,0,z,[[.24,0],[.24,.14],[.08,.3],[.07,4.6]],8,C.coal);b.lathe(x,4.4,z,[[.55,0],[.5,.12],[.1,.44],[0,.46]],14,C.dust);b.lathe(x,4.39,z,[[.46,0],[0,.02]],14,C.lamp);});glow.add(x,4.3,z,1.1,0xffb060,.5);s.lamp([x,4.1,z],9,9,.7);}
    mare(s,-3.4);yield;
    s.cool([DOOR,6,-24],120,26,4);s.cool([0,17,-8],150,34,5);s.cool([-10,14,14],50,24,4);
    for(const [x,z,k] of [[-13,-17,1],[13,-19,-1],[-20,-4,.6]])s.beam.sheet(1,6,(u,v)=>[x+(u-.5)*4+k*v*7,13-13*v,z+v*7,paint(0xffc090,0,.13*(1-v)+.02)],P.black);
    for(let i=0;i<40;i++)glow.drift(r(-22,22),r(.5,6),r(-20,16),r(.016,.03),0xffd0a0,.4,r(.04,.12),r(3,5),.8);
    s.walk=[visit(-10.2,18,-9.2,5.2,1.1,-2,-1.6),onward(visit(-9.4,-15.0,-8.2,-9.6,1,2,-2.0),visit(-8.2,-9.6,-8.4,-.7,1.05,17,2.4)),visit(9.8,18,9.9,6.6,1.1,1,.6),visit(12.0,-19.4,12.0,-15.6,1,7,-1.7),visit(-2.6,20.5,-2.9,6.2,1.15,4,2.2),
        ...still([[-9.9,-5.2,-1.3],[-9.6,-4.3,-1.8],[12.4,-2.2,2.7],[-14.2,-16.0,.4],[-12.9,5.7,-2.2],[.6,13.0,.6]])];
    s.person('crew',8.6,4.6,-2.4,'read',{tag:'ship',dress:{coat:0x8c4b3f}});yield;s.person('docker',-5.6,1.2,1.5,'marshal',{dress:{vest:0xd79a34}});yield;
    s.person('drifter',-4.7,5.9,-1.0,'carry',{dress:{coat:0x5c5450}});yield;
    s.lanes({from:[-217,24,-110],to:[217,28,-118],speed:7,start:207,bank:.1},{from:[167,9,-76],to:[-167,13,-84],speed:9,start:143,bank:-.16});
    s.mark('ship',[px,4.3,pz]);s.mark('bar',[16.6,9,-5.6]);s.mark('market',[PX+1,8.2,PZ+3]);s.mark('services',[-13,7.6,-17]);
    return yield* s.open({eye:[-1.2,5.0,22.2],aim:[.9,5.3,-8],level:-3.4,wet:.7,volume:[[-29,0,-30],[30,22,25]],cell:1.0,ambient:[.02,.13],bounce:.5,sunAt:[2,4,-12],sunHalf:33,sunDepth:140,gain:.96,haze:.0028,cool:[.62,.50,.50],
        pad:{at:PAD,park:-2.35,leave:[0,1.4,-60],lift:2.6,squat:.2,first:.36,wash:0xb08468,power:.34,shield:{x:DOOR,z:DZ+.4,w:20.4,h:11.4}}});
}
export function* bar(params){
    const s=new Stage(params,6301,{sun:[.16,.27,-.95],power:1.9,shade:.24}),{look,b,t,deck,glow,r}=s,R=4.5,CY=2.0;
    // Looking down the drum: hoops, bolted staves, and a round end window.
    b.box(0,-.4,1.5,9,.7,15,C.coal,.02);deck.quad([-4.05,0,8.4],[4.05,0,8.4],[4.05,0,-5.6],[-4.05,0,-5.6],paint(0x6a5148,K.deck,.72,0,0,.3));
    b.sheet(26,13,(u,v)=>{const a=mix(-2.05,2.05,u);return [sin(a)*R,CY+cos(a)*R,8.4-14*v,floor(u*26)%2?C.bone:M(0xc9b9a6,.32,.55)];},C.bone,true);for(let j=0;j<7;j++)for(const a of [-1.9,-1.3,-.7,0,.7,1.3,1.9])b.solid(sin(a)*(R+.4),CY+cos(a)*(R+.4),7.4-j*2,.9,.9,1);
    for(let j=0;j<6;j++){const z=6.6-j*2.4;b.ghost(()=>{b.tube(Array.from({length:23},(_,i)=>{const a=mix(-2.1,2.1,i/22);return [sin(a)*(R-.1),CY+cos(a)*(R-.1),z];}),.15,5,C.dust);for(let i=0;i<17;i++){const a=mix(-1.9,1.9,i/16);b.ball(sin(a)*(R-.26),CY+cos(a)*(R-.26),z,.045,.045,.045,C.steel,5);}});}
    const Z=-5.6,q=1.95,wy=2.25;
    b.at(0,wy,Z,()=>{b.at(0,0,0,()=>{b.lathe(0,-.3,0,[[q,0],[R+.4,0],[R+.4,.3],[q+.6,.3],[q+.5,.62],[q,.62],[q,0]],40,C.bone);b.lathe(0,.33,0,[[q+.08,0],[q+.45,.06],[q+.45,.18],[q+.08,.22]],36,C.dust);},0,PI/2);b.ghost(()=>{for(let i=0;i<18;i++){const a=i*TAU/18;b.ball(sin(a)*(q+.75),cos(a)*(q+.75),.06,.08,.08,.07,C.steel,6);}for(const k of [-1,1]){b.box(k*q*.36,0,.1,.08,q*1.88,.1,C.coal,0);b.box(0,k*q*.36,.1,q*1.88,.08,.1,C.coal,0);}});});
    look.opening={at:[0,wy-q,Z],w:2*q,h:2*q,round:true,panes:[3,3]};
    s.pane.at(0,wy,Z+.1,()=>s.pane.at(0,0,0,()=>s.pane.lathe(0,0,0,[[q,0],[0,.02]],28,P.black),0,PI/2));yield;
    // One long table does for meals, rosters and arguments.
    b.at(.1,0,-.55,()=>{b.box(0,.74,0,1.08,.09,5.0,{...P.oak},.03);b.box(0,.67,0,.92,.08,4.7,C.dark,.02);for(const e of [-1.8,0,1.8]){b.box(0,.34,e,.16,.66,.5,C.coal,.02);b.box(0,.05,e,.95,.09,.55,C.coal,.02);}
        for(const k of [-1,1]){b.box(k*1.08,.44,0,.38,.07,4.7,{...P.oak},.02);for(const e of [-1.9,0,1.9])b.box(k*1.08,.21,e,.3,.42,.12,C.coal,.02);}
        b.ghost(()=>{b.lathe(-.1,.785,.9,[[0,0],[.13,0],[.15,.07],[.13,.18],[.05,.23],[.05,.28],[0,.28]],14,C.dust);b.tube([[.03,.86,.9],[.14,.9,.9],[.17,1.0,.9]],.02,6,C.dust);donut(b,.18,.785,-.2,.12,.03,C.rubber,16,6);donut(b,.2,.785,-.55,.09,.025,C.yellow,16,6);for(const [x,z] of [[-.38,.35],[.42,1.3],[-.4,-1.3],[.4,-1.1]])b.lathe(x,.785,z,[[0,0],[.045,0],[.045,.1],[.038,.1],[.036,.03],[0,.03]],10,C.white);b.box(-.05,.79,-1.5,.46,.012,.34,C.white,0);b.box(-.05,.80,-1.5,.34,.006,.02,C.dark,0);});});
    for(const z of [2.0,-.4,-2.8]){b.ghost(()=>{b.rod([.1,2.62,z],[.1,CY+R-.2,z],.014,C.coal,4);b.lathe(.1,2.36,z,[[.36,0],[.38,.03],[.12,.24],[.1,.3],[0,.3]],16,C.dust);b.lathe(.1,2.355,z,[[.33,0],[0,.02]],16,C.lamp);});glow.add(.1,2.3,z,.9,0xffb060,.42);s.lamp([.1,2.16,z],2.7,5,.35);}
    // Roster wall to port, valve wheels and air bottles between the hoops.
    b.at(-3.55,0,-2.5,()=>{b.box(-.05,1.95,0,.18,1.75,2.5,C.dust,.04);b.box(.06,1.95,0,.05,1.5,2.24,P.black,0);b.box(.09,1.95,0,.02,1.38,2.12,paint(0xffc78a,K.flap,.5,1.5),0);b.box(0,2.92,0,.3,.14,2.6,C.coal,.02);b.box(.06,2.84,0,.05,.05,2.3,C.lamp,0);},.24);
    s.lamp([-2.6,2.75,-2.2],1.5,2.8,.3);
    b.at(-3.75,0,1.3,()=>{for(let i=0;i<4;i++)b.lathe(.1,.1,-.9+i*.52,[[0,0],[.21,.02],[.22,.12],[.22,1.15],[.13,1.35],[.06,1.38],[.06,1.5],[0,1.5]],12,[C.yellow,C.bone,C.yellow,C.dust][i]);b.box(.1,.95,-.1,.5,.06,2.2,C.coal,.01);b.ghost(()=>{for(const [y,z] of [[2.4,-.5],[2.4,.6]]){b.tube(Array.from({length:17},(_,i)=>[.15,y+sin(i*TAU/16)*.26,z+cos(i*TAU/16)*.26]),.028,5,C.brick);for(let i=0;i<2;i++)b.at(.15,y,z,()=>b.box(0,0,0,.04,.05,.5,C.brick,0),0,i*PI/2+.4);b.rod([-.4,y,z],[.15,y,z],.05,C.steel,7);}});});
    // Radio desk to starboard, built into the curve of the drum.
    b.at(3.2,0,-2.1,()=>{b.box(.1,.45,0,.75,.9,2.7,C.dust,.05);b.box(.05,.94,0,.95,.08,2.9,{...P.oak},.02);b.box(.32,1.5,0,.35,1.0,2.6,C.coal,.05);for(let i=0;i<3;i++){b.box(.13,1.62,-.85+i*.85,.03,.42,.68,i===1?paint(0xffc78a,K.screen,.5,1.6,0,.7):paint(0x79d8cf,K.screen,.5,1.3,0,.3),0);for(let k=0;k<4;k++)b.at(.12,1.18,-1.1+i*.85+k*.17,()=>b.lathe(0,-.02,0,[[.045,0],[.04,.05],[0,.05]],8,k===2?C.yellow:C.steel),0,0,PI/2);}b.ghost(()=>{b.tube([[-.05,1,.95],[-.1,1.3,.95],[-.24,1.42,.92]],.018,5,C.steel,undefined,1,4);b.ball(-.26,1.43,.92,.05,.045,.045,C.coal,7);});b.box(.05,.5,1.36,.5,.5,.03,C.dark,.01);},-.10);
    s.lamp([2.6,1.7,-2],1.4,3,.3);
    b.at(0,4.62,Z+.5,()=>seal(b,0,0,0,.48,'trade'));s.lamp([0,4.4,Z+1.6],1.3,2.6,.3);
    b.at(3.6,0,1.4,()=>{for(let i=0;i<3;i++){b.box(.1,.95,-.8+i*.75,.55,1.9,.68,[C.brick,C.dust,C.brick][i],.03);b.box(-.19,1.45,-.8+i*.75,.03,.26,.4,C.dark,0);b.box(-.19,.95,-.62+i*.75,.03,.14,.05,C.bone,0);}},0);
    mare(s,-5,{shift:4});yield;
    s.cool([0,2.4,-4.8],9,7,.8);s.cool([0,4.6,4],4,8,1.5);
    const spots=[{x:-.98,z:.35,yaw:PI/2,stance:'sit',job:'mug',table:.80},{x:1.18,z:-1.15,yaw:-PI/2,stance:'sit',job:'talk',table:.80},{x:-.98,z:-1.35,yaw:PI/2+.1,stance:'sit',job:'listen',table:.80},{x:1.18,z:1.0,yaw:-PI/2,stance:'sit',job:'sip',table:.80},{x:-2.45,z:-1.4,yaw:-2.2,job:'read'},{x:-2.6,z:1.6,yaw:1.4,stance:'plant',job:'listen'},{x:2.5,z:1.2,yaw:-2.1,stance:'plant',job:'mug'},{x:1.9,z:-3.8,yaw:-.7,job:'talk'}];
    s.person('lane-patron',2.35,-1.75,PI/2-.2,'work',{tag:'message',bench:1.12,dress:{coat:0x8c4b3f}});yield;
    const rin=yield* s.company(spots);
    s.lanes({from:[-217,24,-110],to:[217,28,-118],speed:5,start:209,bank:.1},{from:[167,9,-76],to:[-167,13,-84],speed:7,start:151,bank:-.16});
    s.blob(.1,0,-.55,1.5,2.7,.6);s.mark('missions',[-3.4,3.25,-2.4]);s.mark('guilds',[0,4.95,Z+.6]);s.mark('message',[2.9,2.3,-2]);
    return yield* s.open({rin,eye:[.05,2.12,7.2],aim:[-.02,1.85,-2],fov:62,level:-5,wet:.7,volume:[[-4.6,0,-6],[4.6,6.6,8.4]],cell:.29,ambient:[.02,.09],bounce:.5,gain:1.12,haze:.004,fogFar:3,cool:[.62,.50,.50],glass:[.12,.07,.05],dirt:.14,sunAt:[0,1.4,0],sunHalf:10,sunDepth:60});
}
export function* market(params){
    const s=new Stage(params,6401,{sun:[-.55,.62,-.30],power:1.7,shade:.24}),{b,t,deck,glow,r}=s;
    deck.quad([-14,0,10],[14,0,10],[14,0,-20],[-14,0,-20],C.deck);
    // Sawtooth roof: north lights over a brick casting floor.
    for(let i=0;i<4;i++){const z=6-i*6.6;b.ghost(()=>{b.quad([-13,9.2,z-6.6],[13,9.2,z-6.6],[13,12.4,z],[-13,12.4,z],C.dark);});b.solid(0,11,z-3.3,13,1.2,3);b.box(0,9.1,z-6.6,26,.5,.5,C.grey,.03);for(let k=0;k<9;k++){const x=-11.6+k*2.9;b.box(x,10.8,z-6.55,.12,3.2,.14,C.coal,0);if(k<8)b.box(x+1.45,10.9,z-6.7,2.7,2.9,.06,C.day,0);}for(const k of [-1,1]){b.box(k*12.6,4.6,z-6.6,.9,9.2,1,C.brick,.04);strut(b,[k*12.2,6.2,z-6.6],[k*8.6,9.1,z-6.6],.34,C.grey);}}
    for(const k of [-1,1])for(let i=0;i<4;i++)b.at(k*13.1,0,2.7-i*6.6,()=>{archWall(b,6.6,9,4.2,5.6,.7,i%2?C.brick:C.dark,{seg:12});b.box(0,2.6,-.5,4.6,5.4,.2,i===1?C.ember:C.coal,0);},-k*PI/2);yield;
    // Curing furnace fills the end wall; the line of rings starts here.
    b.at(.2,0,-18.6,()=>{archWall(b,26,9.2,7.2,6.8,1.6,C.brick,{seg:18});b.at(0,3.3,-.6,()=>b.at(0,0,0,()=>{b.lathe(0,-.4,0,[[2.6,0],[4.2,.0],[4.2,1.4],[3.6,1.8],[2.6,1.9],[2.6,0]],36,C.steel);b.lathe(0,-.2,0,[[2.6,0],[0,.03]],30,G(0xff7a2c,1.5));for(let i=0;i<4;i++)b.lathe(0,-.1+i*.42,0,[[2.42,0],[2.6,.05],[2.6,.2],[2.42,.25]],30,C.hot);b.lathe(0,1.42,0,[[3.7,0],[3.9,.05],[3.7,.1]],36,C.dust);},0,PI/2));
        b.ghost(()=>{for(let i=0;i<14;i++){const a=i*TAU/14;b.ball(sin(a)*3.35,3.3+cos(a)*3.35,1.25,.18,.18,.14,C.coal,7);}for(const k of [-1,1])pipe(b,[[k*5.2,0,1.2],[k*5.2,6,1.2],[k*4.2,7.7,1.1],[k*2,8.3,1]],.34,k>0?P.copper:C.steel,1.6);});for(const k of [-1,1]){b.box(k*7.7,1.9,1.4,2.6,3.8,1.6,C.dust,.08);for(let i=0;i<2;i++)gauge(b,k*7.7-.5+i,2.9,2.24,.32);b.box(k*7.7,1.7,2.23,1.9,.7,.04,paint(0xffc78a,K.screen,.5,1.4,0,.7),0);}});
    s.lamp([.2,3.3,-15.4],60,19,1);glow.add(.2,3.3,-16.6,5.6,0xff6a24,.36,1);for(let i=0;i<8;i++)glow.drift(.2+r(-3,3),4,-16,r(1.2,2),0xc08868,.16,r(.6,1.2),5,.8);
    // Rings cool as they ride out along the roller line.
    b.box(.2,.62,-7.6,2.9,.22,17,C.coal,.04);for(let i=0;i<34;i++)b.at(.2,.8,.5-i*.5,()=>b.at(0,0,0,()=>b.lathe(0,-1.3,0,[[0,0],[.11,0],[.11,2.6],[0,2.6]],8,C.steel),0,0,PI/2));for(const k of [-1,1])b.box(.2+k*1.5,.92,-7.6,.12,.3,17,C.yellow,.02);for(let i=0;i<6;i++)for(const k of [-1,1])b.box(.2+k*1.3,.28,.2-i*3.2,.2,.56,.3,C.grey,.02);
    // The intake and packing hood conceal both ends of the roller line.
    const hood=(z,depth,finish,closed)=>{
        for(const k of [-1,1])b.box(.2+k*1.41,.84,z,.17,1.66,depth,C.coal,.03);
        b.box(.2,1.56,z,3.06,.22,depth,finish,.04);
        for(const end of [-1,1])b.box(.2,1.62,z+end*(depth/2-.16),3.12,.17,.13,C.steel,.02);
        if(closed){
            b.box(.2,.82,z+depth/2,3.0,1.64,.15,C.grey,.04);
            b.box(.2,1.12,z+depth/2+.085,2.7,.26,.06,C.yellow,.01);
            for(let i=0;i<5;i++)b.box(-.6+i*.4,.65,z+depth/2+.09,.22,.21,.08,C.coal,.01);
            for(const x of [-1,1.4])b.box(x,1.55,z+depth/2+.09,.28,.09,.04,C.teal,.01);
            s.lamp([.2,2.7,z+depth/2+.9],3,4,.55);
        }
    };
    hood(-16.1,3.3,C.brick,false);
    hood(.42,3.38,C.dust,true);
    const rings=Array.from({length:6},(_,i)=>{
        const mesh=s.prop(q=>donut(q,0,0,0,.98,.22,M(0xe06335),28,8),{name:'seal'});
        return {mesh,phase:i/6,heat:-1};
    });
    s.every(q=>{
        for(const ring of rings){
            const u=(q/46+ring.phase)%1;
            // Feed up to roller height inside the furnace housing.
            ring.mesh.position.set(.2,.92*smooth(0,.026,u),-16.25+16.8*u);
            // Cool the metal in place. Only rewrite the emission bytes on
            // a change of intensity, retaining the shared surface shader.
            const heat=Math.round(62*(1-smooth(.14,.81,u)));
            if(ring.heat===heat)continue;
            ring.heat=heat;
            const material=ring.mesh.geometry.attributes.aM;
            for(let j=2;j<material.array.length;j+=4)material.array[j]=heat;
            material.needsUpdate=true;
        }
    });
    yield;
    // The whole port wall is stock: seals by gauge, hung on pegs.
    b.at(-9.4,0,-4.4,()=>{b.box(-.5,3.4,0,.3,6.8,10.6,C.coal,.03);for(let i=0;i<5;i++)for(let j=0;j<4;j++){const R2=[.78,.6,.88,.66,.74][(i+j*2)%5],z=-4.2+i*2.1,y=1.05+j*1.62;b.at(-.1,y,z,()=>b.at(0,0,0,()=>{donut(b,0,-.1,0,R2-.14,.14,SEALS[(i*3+j*2)%6],24,7);if((i+j)%2===0)donut(b,0,.12,0,R2*.55,.10,SEALS[(i+j*3+1)%6],18,6);},0,0,-PI/2));}for(let j=0;j<5;j++)b.box(-.2,.2+j*1.62,0,.4,.1,10.6,C.steel,.01);b.box(-.1,7.05,0,.5,.5,10.8,C.dust,.04);},.20);
    s.cool([-7.4,6,-3],26,10,1.2);
    b.at(-6.4,0,1.6,()=>{b.box(0,.5,0,3.7,1,1.1,C.dust,.06);b.box(0,1.04,0,3.95,.1,1.35,{...P.oak},.02);b.box(0,.6,.58,3.2,.5,.05,C.coal,0);for(let i=0;i<4;i++)b.at(-1.2+i*.8,.6,.62,()=>b.at(0,0,0,()=>donut(b,0,0,0,.17,.05,SEALS[(i*2+1)%6],16,6),0,PI/2));for(let i=0;i<3;i++)donut(b,-1.3,1.09+i*.15,0,.32-.05*i,.08,SEALS[i*2%6],18,6);b.lathe(1.2,1.09,0,[[.3,0],[.3,.05],[.06,.08],[.06,.45],[.34,.5],[.34,.54],[0,.54]],16,P.brass);b.box(.2,1.12,.1,.6,.05,.42,C.white,.01);b.ghost(()=>{for(const k of [-1,1])b.rod([k*1.8,1,-.4],[k*1.8,3.35,-.4],.05,C.steel,6);});b.box(0,3.35,-.38,4,.8,.16,C.coal,.03);b.box(0,3.35,-.28,3.8,.62,.03,paint(0xffc78a,K.flap,.5,1.6),0);},.52);
    s.lamp([-5.4,2.7,3],5,6,.5);
    // Starboard: scrap comes in by magnet, serviced gear goes out by bench.
    b.at(8.9,0,-7.4,()=>{b.box(0,.7,0,5.6,1.4,.3,C.grey,.04).box(0,.7,-4.6,5.6,1.4,.3,C.grey,.04);for(const k of [-1,1])b.box(k*2.8,.7,-2.3,.3,1.4,4.9,C.grey,.04);b.box(0,1.46,.02,5.8,.14,.42,C.yellow,.02);b.ghost(()=>{for(let i=0;i<46;i++){const x=r(-2.4,2.4),z=r(-4.3,-.3),y=.5+1.6*max(0,1-Math.hypot(x/2.8,(z+2.3)/2.4))+r(0,.3),p=[C.steel,C.dust,P.copper,C.coal,C.bone,C.yellow][i%6];b.at(x,y,z,()=>{if(i%4===0)donut(b,0,0,0,.4,.1,p,12,5);else if(i%4===1)b.lathe(0,0,0,[[.2,0],[.2,.9],[.14,.95],[0,.95]],8,p);else b.box(0,0,0,r(.4,1.1),r(.08,.3),r(.3,.8),p,.02);},r(0,6),r(-.7,.7),r(-.7,.7));}});b.solid(0,1,-2.3,2.4,.9,2);},-.10);
    b.box(9,8.4,-7,.5,.6,24,C.yellow,.04);const mag=s.prop(q=>{q.box(0,0,0,1.6,.6,1.3,C.dust,.06);for(const k of [-1,1])q.rod([k*.3,-.2,0],[k*.3,-3.4,0],.04,C.coal,5);q.lathe(0,-4.0,0,[[0,0],[.95,0],[1.0,.14],[1.0,.45],[.4,.6],[.2,.75],[0,.75]],20,C.coal);q.lathe(0,-3.72,0,[[1.01,0],[1.03,.05],[1.01,.1]],20,C.yellow);for(let i=0;i<7;i++)q.box(sin(i*2.4)*.55,-4.12-.1*(i%3),cos(i*2.4)*.55,.6,.12,.3,[C.steel,P.copper,C.bone][i%3],.02);});s.every(q=>{mag.position.set(9,7.9,-9.5+3.2*sin(q*.17));});
    b.at(6.1,0,1.0,()=>{b.box(0,.42,0,3.5,.84,1.3,C.coal,.05);b.box(0,.89,0,3.7,.1,1.5,C.steel,.02);b.at(-.6,1.4,0,()=>b.at(0,0,0,()=>{b.lathe(0,-.75,0,[[0,0],[.42,.02],[.46,.12],[.46,.5],[.6,.6],[.6,.78],[.46,.88],[.46,1.3],[.3,1.42],[0,1.45]],22,C.bone);b.lathe(0,-.14,0,[[.61,0],[.63,.05],[.61,.1]],22,C.dust);},0,0,PI/2));b.lathe(1.1,.94,0,[[.34,0],[.34,.1],[.14,.2],[.14,.7],[.26,.8],[.26,.95],[0,1]],14,C.yellow);
        b.at(0,0,-1.3,()=>{b.box(0,1.9,0,3.9,3.8,.22,C.dark,.03);for(let i=0;i<4;i++)for(let j=0;j<2;j++){b.box(-1.4+i*.93,1.55+j*.95,.15,.8,.76,.06,C.coal,.02);if((i+j)%2)b.at(-1.4+i*.93,1.55+j*.95,.24,()=>b.at(0,0,0,()=>donut(b,0,0,0,.2,.07,[P.copper,C.bone][j],16,6),0,PI/2));else b.box(-1.4+i*.93,1.55+j*.95,.28,.5,.36,.24,[C.dust,C.steel][j],.05);}b.at(-span('FITTERS',.4)/2,3.3,.2,()=>lettering(b,'FITTERS',0,0,0,.4,C.lamp,.045,.3,.08));});},-.55);
    s.lamp([5.5,2.9,3],5.4,6,.5);
    for(const [x,z,R2,n,k] of [[-9.9,3.4,1.15,4,1],[-11,.4,.95,6,3]])stack(b,x,z,R2,.26,n,k);
    s.cool([0,13,-2],90,24,4);s.cool([0,12,-12],50,20,3);
    for(let i=0;i<3;i++)for(const x of [-6,3])s.beam.sheet(1,6,(u,v)=>[x+(u-.5)*3.4+v*5,9.6-9.6*v,-.5-i*6.6+v*3,paint(0xffc8a0,0,.10*(1-v)+.015)],P.black);
    for(let i=0;i<34;i++)glow.drift(r(-9,9),r(.4,4),r(-14,6),r(.012,.024),0xffd0a0,.45,r(.04,.12),r(2,4),.6);yield;
    s.walk=[visit(-2.4,8,-3.4,2.8,1,-1,-1.9),onward(visit(-3.0,-14,-2.8,-6.2,1.05,2,1.5),visit(-2.8,-6.2,-6.2,-4.2,.9,18,-1.5)),visit(3.4,-13,3.3,-3.2,1.1,-2,-1.5),visit(2.6,7.6,3.2,3.4,.95,4,1.0),visit(-6.4,-13.4,-7.0,-7.6,.9,6,-1.3),
        ...still([[-3.0,-1.9,1.6],[5.2,-4.8,.3],[4.3,-15,2.8],[-5.5,-14.6,.7]])];
    s.person('docker',-7.05,.55,.5,'offer',{tag:'commodities',stance:'plant',dress:{vest:0x8c4b3f}});yield;s.person('stock-traffic',-4.7,3.6,-2.6,'listen',{dress:{coat:0x5a514e}});yield;
    s.person('crew',5.3,2.35,PI-.6,'wrench',{tag:'equipment',dress:{coat:0x8c4b3f}});yield;s.person('drifter',2.6,.2,-1.7,'read',{dress:{coat:0x6d5a4c}});
    s.lanes({from:[-263,30,-150],to:[263,34,-150],speed:7,start:259,bank:.1});
    s.blob(-6.4,0,1.6,2.3,1.2,.55,.5);s.blob(6.5,0,1.2,2.3,1.2,.55,-.5);s.blob(.2,0,-7.6,1.8,8.8,.55);
    s.mark('commodities',[-6.0,4.3,1.7]);s.mark('equipment',[5.9,4.3,.4]);
    return yield* s.open({eye:[0,4.15,11.7],aim:[0,3.5,-4],fov:72,level:-6,wet:.75,volume:[[-13,0,-19],[13,13,10]],cell:.66,ambient:[.02,.10],bounce:.5,gain:1.02,haze:.004,fogFar:3,cool:[.66,.54,.52],sunAt:[0,3,-6],sunHalf:22,sunDepth:90});
}
