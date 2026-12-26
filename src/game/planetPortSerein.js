// Serein Colony. The White Eye is a salt basin with air worth paying for:
// clinics in thin white shells, brine pans, and a cold chain that never stops.
import {Stage,still} from './planetPortStage.js';
import {smooth,A} from './opusHelixKit.js';
import {P,span,seal,tumbler} from './opusHelixProps.js';
import {visit,onward} from './helixMotion.js';
import {lettering,M,G,K,TAU,mix,cloth,disc,strut,truss,paint,pallet,ridge,slab,polyFloor} from './planetPortKit.js';

const {sin,cos,PI,abs,max,floor,sqrt}=Math;
const C={white:paint(0xf0ece0,K.metal,.42,0,0,.12),salt:paint(0xe6e4d5,K.metal,.2,0,0,.3),coral:M(0xcf7f72,.36,.3),deep:M(0x9c5450,.3,.4),sand:M(0xcbb79c,.25,.4),grey:M(0x8f9797,.5,.3),dark:M(0x39474b,.45,.25),steel:M(0xaab2b2,.65,.3),
    teal:G(0x58d6d2,1.5),aqua:G(0x8fe9e0,1.1),pink:G(0xff9f92,1.4),lamp:G(0xfff0d2,1.7),red:G(0xff6a58,2.2,A.beacon),brine:paint(0x2f9aa0,K.metal,.95,.05),deck:paint(0xaca38f,K.deck,.36,0,0,2.6),tile:paint(0xd6d6cc,K.deck,.62,0,0,1.0)};
// A clinic shell: a thin vault that rises to a mouth and closes behind it.
function shell(b,W,H,D,p,{rim=C.coral,rimR=.22,lift=0,lean=.0,seg=26,rows=9,solids=true,inner}={}){
    const at=(u,v,g=0)=>{const a=PI*u,q=sqrt(max(0,1-v*v)),k=.28+.72*q;return [cos(a)*(W-g)*(v>=1?0:k*q+.0),lift+sin(a)*(H-g)*(v>=1?0:q*(1+lean*(1-v))),-v*(D-g)+(1-v)*sin(a)*H*lean];};
    b.ghost(()=>{b.sheet(seg,rows,(u,v)=>at(u,v),p,true);if(inner)b.sheet(seg,rows,(u,v)=>at(u,v,.35),inner,true);b.tube(Array.from({length:seg+1},(_,i)=>at(i/seg,0)),rimR,7,rim);});
    if(solids)for(let i=0;i<5;i++)for(const k of [-1,1])b.solid(k*W*.92*sqrt(1-(i/5)**2),H*.3,-D*i/5,.6,H*.35,D/9);if(solids)b.solid(0,H*.3,-D*.96,W*.45,H*.3,.7);
}
const cylinders=(b,x,y,z,n,s,p)=>{for(let i=0;i<n;i++)b.at(x+i*s*1.25,y,z,()=>{b.lathe(0,0,0,[[0,0],[.42*s,0],[.42*s,.18*s],[.36*s,.2*s]],10,C.white);b.lathe(0,.2*s,0,[[.36*s,0],[.36*s,1.0*s]],10,p?.[i%p.length]??C.teal);b.lathe(0,1.2*s,0,[[.42*s,0],[.42*s,.16*s],[.2*s,.24*s],[0,.24*s]],10,C.coral);});};
function basin(s,level,{shift=0}={}){
    const {b,glow,r}=s;b.ghost(()=>{
        const S1=M(0xe9e6da,.1,.1),S2=M(0xc6b8a2,.1,.1);ridge(b,{from:-1.6,to:1.6,near:560,deep:150,base:level-3,h:30,seg:70,rows:4,p:S2,p2:S1,seed:4,steps:0});
        for(const [x,z,h] of [[-96,-86,15],[-116,-104,20],[92,-120,17],[112,-104,12],[74,-196,20],[-64,-226,18]])b.lathe(x+shift,level,z,[[h*1.35,0],[h*.9,h*.36],[h*.42,h*.78],[h*.10,h],[0,h]],20,C.white);
        // Rakes and pump houses stand in the pans.
        for(let i=0;i<9;i++){const x=-124+i*29+shift,z=-60-((i*47)%120);b.box(x,level+1.3,z,4,2.6,3,i%3?C.white:C.coral,.2);b.box(x,level+2.9,z,4.6,.5,3.6,C.white,.1);b.box(x+1,level+1.4,z+1.55,1.4,1.2,.1,C.teal,0);}
        // The high clinic across the water.
        for(const [x,z,q] of [[18,-232,1.5],[-24,-244,1.1],[58,-250,1.2],[-150,-190,1]])b.at(x+shift,level,z,()=>{for(const [dx,dz,w] of [[0,0,20],[-17,-5,14],[18,-7,15]])b.at(dx*q,0,dz*q,()=>shell(b,w*q,w*.92*q,w*1.1*q,C.white,{rimR:.6*q,seg:18,rows:6,solids:false,lean:.10}));b.box(0,7*q,-9*q,30*q,2.4*q,.6,C.aqua,0);b.lathe(6*q,18*q,-12*q,[[1.4*q,0],[.9*q,26*q],[0,27*q]],10,C.white);glow.add(x+shift+6*q,level+46*q,z-12*q,3,0xff6a58,.7,3);});
        for(let i=0;i<4;i++){const x=-150+i*92+shift;for(let j=0;j<8;j++){const z=-46-j*21;strut(b,[x,level,z],[x,level+3.4,z],.4,C.white);if(j<7)b.rod([x,level+3.4,z],[x,level+3.4,z-21],.34,j%2?C.coral:C.white,7);}}
    });
}
const sail=(soft,A0,B0,C0,D0,hex,sag,n=14)=>soft.sheet(n,n,(u,v)=>{const q=[0,1,2].map(i=>mix(mix(A0[i],B0[i],u),mix(D0[i],C0[i],u),v));q[1]-=sag*(sin(u*PI)*.6+sin(v*PI)*.6-(sin(u*PI)*sin(v*PI))*.35);return [...q,cloth(hex,.35*sin(u*PI)*sin(v*PI))];},cloth(hex),true);
export function* concourse(params){
    const s=new Stage(params,8201),{b,t,deck,glow,r,soft}=s,PAD=[-4.6,-7.6],L=-1.6;
    const edge=Array.from({length:44},(_,i)=>{const a=i*TAU/44,q=1+.05*sin(a*3+1)+.035*sin(a*5);return [1.5+sin(a)*25*q,-1+cos(a)*25*q*(cos(a)<0?.80:1)];});polyFloor(deck,0,0,0,edge,C.deck);slab(b,0,-.03,0,edge,2.2,C.salt,C.white);
    basin(s,L);yield;
    // Three shells for the sick, one for the people who look after them.
    b.at(15.4,0,-10.6,()=>{shell(b,7.2,7.6,10.5,C.white,{lean:.16,inner:C.salt});b.at(0,0,-3.4,()=>{b.box(0,1.7,-.4,11.6,3.4,.3,C.salt,.05);b.box(0,2.2,-.2,8.8,1.7,.08,C.aqua,0);for(let i=0;i<6;i++)b.box(-4.4+i*1.76,2.2,-.12,.14,1.8,.1,C.white,0);b.box(0,3.7,-.2,10,.5,.4,C.coral,.05);b.box(-2.6,.55,2.2,3.6,1.1,1.0,C.white,.12);b.box(-2.6,1.13,2.2,3.8,.08,1.2,C.coral,.02);cylinders(b,-3.8,1.17,2.1,3,.45);});
        b.at(-span('CLINIC',1.0)/2-1.0,5.0,.8,()=>lettering(b,'CLINIC',0,0,0,1.0,C.deep,.15,.3,.12));},-.62);
    b.at(25.4,0,-15.6,()=>shell(b,5.6,5.8,8,C.white,{lean:.16,inner:C.salt}),-1.0);b.at(6.4,0,-19.4,()=>{shell(b,5.0,5.2,7,C.white,{lean:.16,inner:C.salt});b.box(0,1.3,-2.6,6.6,2.6,.3,C.salt,.05);b.box(0,1.6,-2.4,5,1.3,.08,C.pink,0);},-.26);
    s.lamp([13.6,3.6,-7.8],18,12,.8);s.lamp([5.6,2.8,-18.4],12,10,.8);
    // The rest-house shell stands closest, with its water column alight.
    b.at(13.2,0,2.2,()=>{shell(b,5.4,5.9,7.6,C.white,{lean:.18,inner:C.coral});b.at(-1.0,0,-2.2,()=>{b.lathe(0,0,0,[[1.0,0],[1.0,.5],[.8,.62]],20,C.white);b.lathe(0,.6,0,[[.72,0],[.72,2.9]],20,C.teal);b.lathe(0,3.5,0,[[.8,0],[1,.1],[1,.4],[0,.5]],20,C.white);});for(const k of [0,1])b.at(1.6+k*1.1,0,-1.4-k*1.6,()=>{b.lathe(0,0,0,[[0,0],[.5,.03],[.08,.08],[.08,.7],[.6,.74],[.6,.8],[0,.8]],16,C.coral);});},-1.02);
    s.lamp([10.6,2.8,2.4],12,9,.7);glow.add(12.6,2,1.2,3,0x7fe9e0,.22,1);
    // Pallet lift: the tallest thing in the basin, always moving.
    const MX=-19.6,MZ=-13.4;b.at(MX,0,MZ,()=>{b.lathe(0,-.02,0,[[4.2,0],[4.2,.5],[3.6,.9],[0,.9]],24,C.white);truss(b,[0,.8,0],[0,31,0],2.6,2.6,C.white,{bay:2.6,chord:.17,up:[0,0,1]});b.solid(0,8,0,1.4,8,1.4);b.box(0,31.5,0,4.4,1.2,4.4,C.coral,.15);b.lathe(0,32,0,[[1.6,0],[1.6,2.4],[0,3]],14,C.white);for(const k of [-1,1])b.rod([k*1.7,31,1.6],[k*1.7,1,1.6],.05,C.dark,5);strut(b,[0,31.4,0],[13,29.4,3],.7,C.white);b.rod([0,34,0],[12.6,29.8,3],.06,C.dark,5);});glow.add(MX,35.6,MZ,2,0xff6a58,.8,3);
    const lift=s.prop(q=>{q.box(0,0,0,4.6,.3,3.6,C.coral,.04);for(const k of [-1,1])q.box(k*2.1,1.4,-1.5,.24,2.8,.3,C.coral,.03);for(let i=0;i<4;i++)q.box((i%2-.5)*1.7,.85+floor(i/2)*1.25,.2,1.5,1.15,2.2,i%3?C.white:C.coral,.08);q.box(0,.75,1.34,3,.5,.04,C.teal,0);});s.every(q=>{const c=(q%44)/44,h=smooth(.04,.42,c)*(1-smooth(.54,.94,c));lift.position.set(MX,1.4+25*h,MZ+3.45);});
    // Pallet posts: each slot is somebody's treatment, waiting for a hull.
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){const x=-21.4+i*.7+j*3.4,z=2.0+i*4.1;b.at(x,0,z,()=>{for(const k of [-1,1])for(const e of [-1,1])b.box(k*1.35,2.0-.0,e*1.35,.18,4.0,.18,C.white,.02);for(let l=0;l<3;l++){b.box(0,.22+l*1.3,0,2.9,.12,2.9,C.steel,.02);if((i+j*2+l)%4)b.box(0,.78+l*1.3,0,2.3,.98,2.3,[C.coral,C.white,C.sand][(i+l+j)%3],.08);if((i+j+l)%3===0)b.box(1.17,.8+l*1.3,0,.04,.34,1.2,C.teal,0);}b.box(0,4.05,0,3.2,.14,3.2,C.white,.03);},.16);}
    // Brine main runs along the apron edge to the pans.
    b.ghost(()=>{for(const [o,p] of [[0,C.coral],[.9,C.white]]){b.tube([[-13+o,.55,-18.6+o*.2],[2.2,.55,-21.6+o*.5],[2.4,-.9,-26],[2+o,-.9,-60]],.3,8,p);}for(let i=0;i<6;i++)b.box(-11+i*2.7,.15,-18.9-i*.55,.5,.5,1.8,C.grey,.03);});
    // Sails on leaning poles give the arrival walk its shade.
    const poles=[[-24.6,5.4,-1.2],[-24.4,4.4,15.4],[-13.0,5.0,15.2],[-13.4,6.6,-.6]];for(const [x,h,z] of poles){b.rod([x,0,z],[x*1.01,h+.4,z],.12,C.white,8);b.lathe(x,0,z,[[.4,0],[.4,.15],[.18,.3],[0,.3]],12,C.coral);}
    sail(soft,[-24.6,5.4,-1.2],[-13.4,6.6,-.6],[-13.2,5.4,6.6],[-24.5,4.9,6.8],0xd98d7e,.7);sail(soft,[-24.5,4.9,7.2],[-13.2,5.4,7.0],[-13,5.0,15.2],[-24.4,4.4,15.4],0xf3eee0,.7);
    // Pad: concentric salt rings, one coral and one lit.
    const [px,pz]=PAD;disc(t,px,.006,pz,9.0,C.coral,60,8.4);disc(t,px,.006,pz,8.2,C.white,60,7.9);disc(t,px,.006,pz,4.0,C.coral,44,3.75);t.box(px,.006,pz,3.6,.008,1.0,C.coral,0);t.box(px,.007,pz,1.0,.008,3.6,C.coral,0);for(let i=0;i<20;i++){const a=i*TAU/20;b.lathe(px+sin(a)*8.7,0,pz+cos(a)*8.7,[[.17,0],[.15,.06],[0,.08]],8,C.aqua);}
    // Planters of salt grass, and a trolley train of insulated boxes.
    for(const [x,z,q] of [[11.4,11.6,1.7],[3.6,-17.2,1.3],[-17.4,-6.6,1.4]]){b.lathe(x,0,z,[[q,0],[q*1.08,.5],[q*.96,.56],[q*.94,.42],[0,.42]],22,C.white);b.ghost(()=>{for(let i=0;i<46;i++){const a=i*2.4,k=q*.85*sqrt(i/46);b.rod([x+sin(a)*k,.4,z+cos(a)*k],[x+sin(a)*k*1.25,.4+r(.6,1.5),z+cos(a)*k*1.25],.024,i%4?paint(0x7f9a6d,K.cloth,.1):C.coral,3);}});}
    b.at(.6,0,13.2,()=>{for(let i=0;i<3;i++)b.at(i*2.5-2.5,0,0,()=>{b.box(0,.45,0,2.1,.18,1.5,C.grey,.04);for(const k of [-1,1])for(const e of [-1,1])b.at(k*.75,.2,e*.7,()=>b.at(0,0,0,()=>b.lathe(0,-.06,0,[[0,0],[.2,0],[.2,.12],[0,.12]],10,C.dark),0,PI/2));if(i)b.box(0,1.05,0,1.8,1.05,1.3,i===1?C.white:C.coral,.12);else{b.box(-.5,.85,0,.7,.7,1.2,C.coral,.1);b.rod([-.2,1,0],[.1,1.45,0],.04,C.dark,6);}if(i)b.box(0,1.1,.67,1.1,.3,.03,C.teal,0);});},.34);
    s.climate.streams(s.scene,[[[-70,L+3.8,-110],[60,L+3.8,-150],6,4,.6,0x8ff0e6,1.6]],r);
    for(let i=0;i<34;i++)glow.drift(r(-20,20),r(.5,7),r(-20,14),r(.03,.05),0xffffff,.34,r(.05,.18),r(3,6),1.2);
    s.cool([0,14,0],120,36,5);
    s.walk=[visit(-9.6,20,-10.2,9.2,1.1,-2,-1.4),onward(visit(-10.8,18.3,-11.4,5.8,1.1,1,-1.4),visit(-11.4,5.8,-11.6,.6,1,18,-1.4)),visit(6.6,20,8.9,5.4,1.05,-1,1.6),visit(5.0,20.6,7.8,-3.4,1.15,3,1.9),onward(visit(14.2,-7.4,9.8,-6.0,.9,6,2.6),visit(9.8,-6.0,8.9,.6,1,20,1.6)),
        ...still([[11.6,-4.4,2.4],[12.3,-5.4,-.8],[5.6,-14.6,2.9],[-14.6,-6.4,1.2],[3.6,16.2,2.7],[-7.8,12.6,-1.9]])];
    s.person('crew',5.4,-1.4,-1.7,'read',{tag:'ship',dress:{coat:0xcf7f72}});yield;s.person('docker',-13.7,-2.0,1.5,'marshal',{dress:{vest:0xcf7f72}});yield;s.person('drifter',-2.4,6.4,-1.2,'carry',{dress:{coat:0xb9ad98}});yield;
    s.lanes({from:[-292,34,-150],to:[292,40,-170],speed:9,start:272,bank:.1},{from:[205,30,-96],to:[-205,22,-110],speed:10,start:165,bank:-.14});
    s.mark('ship',[px,4.4,pz]);s.mark('bar',[11.8,6.9,2.0]);s.mark('market',[14.2,9.4,-9]);s.mark('services',[MX+1.6,12.0,MZ+3]);
    return yield* s.open({eye:[-1.4,9.4,25.8],aim:[.6,3.9,-9],level:L,wet:.34,volume:[[-24,0,-24],[27,14,26]],cell:1.15,ambient:[.01,.26],bounce:.62,sunAt:[0,3,-2],sunHalf:33,sunDepth:140,gain:.76,haze:.0008,castFittings:false,
        pad:{at:PAD,park:2.55,leave:[-6,20,-72],lift:5.2,wash:0xffffff,power:.34}});
}
export function* bar(params){
    const s=new Stage(params,8301,{orb:[.12,.22,-1]}),{b,t,deck,glow,r,soft}=s,L=-2.2;
    // Inside one shell: a single white surface with an eye cut in it.
    deck.quad([-7,0,8],[7,0,8],[7,0,-7],[-7,0,-7],C.tile);b.box(0,-.4,.5,14,.7,15,C.salt,.02);
    const EX=1.3,EY=2.15,EW=3.0,EH=1.55,at=(u,v)=>{const a=mix(-2.02,2.02,u),q=1-.34*v*v;return [sin(a)*5.7*q,1.35+cos(a)*3.9*q,8-13.2*v];};
    b.ghost(()=>{b.sheet(36,14,(u,v)=>at(u,v),C.white,true);for(const v of [.22,.44,.66,.86])b.tube(Array.from({length:37},(_,i)=>{const p=at(i/36,v);return [p[0]*.985,1.35+(p[1]-1.35)*.985,p[2]];}),.055,6,C.coral);
        // The end wall is spun outward from the opening to the vault.
        b.sheet(56,8,(u,v)=>{const a=u*TAU,w=[EX+sin(a)*EW,EY+cos(a)*EH],o=[sin(a)*4.6,1.35+cos(a)*(cos(a)>0?2.75:1.6)],k=smooth(0,1,v);return [mix(w[0],o[0],v),mix(w[1],o[1],v),-5.75+.55*k];},C.white,true);b.tube(Array.from({length:57},(_,i)=>{const a=i*TAU/56;return [EX+sin(a)*EW,EY+cos(a)*EH,-5.72];}),.13,8,C.coral);b.tube(Array.from({length:57},(_,i)=>{const a=i*TAU/56;return [EX+sin(a)*(EW+.42),EY+cos(a)*(EH+.36)-0,-5.45];}),.035,6,C.lamp);});
    for(let i=0;i<7;i++)for(const k of [-1,1]){b.solid(k*5.6,1.6,7-i*2,.4,1.6,1);b.solid(k*3.2,4.6,7-i*2,1.7,.4,1);}b.solid(-4,1.5,-5.8,1.5,1.5,.2);b.solid(0,4.6,-5.6,4,.7,.2);b.solid(0,.25,-5.8,4,.25,.2);
    s.pane.at(EX,EY,-5.82,()=>s.pane.at(0,0,0,()=>s.pane.lathe(0,0,0,[[1,0],[0,.004]],40,P.black),0,PI/2));s.pane.at(0,0,0,()=>{});yield;
    // The column is the clinic's reserve. Everyone sits where they can hear it.
    const WX=-2.0,WZ=-2.1;b.lathe(WX,0,WZ,[[1.02,0],[1.02,.16],[.8,.24],[.72,.62],[.62,.7]],30,C.white);b.lathe(WX,.24,WZ,[[.815,0],[.83,.05],[.80,.1]],30,C.coral);b.lathe(WX,.68,WZ,[[.52,0],[.52,2.62]],28,paint(0x4fc4c4,K.glow,.4,1.05));b.lathe(WX,3.28,WZ,[[.60,0],[.74,.1],[.76,.4],[.92,.75]],28,C.white);for(const y of [1.2,1.95,2.7])b.lathe(WX,y,WZ,[[.53,-.03],[.57,-.02],[.57,.03],[.53,.04]],28,C.white);
    for(let i=0;i<16;i++)glow.drift(WX+r(-.36,.36),.8,WZ+.5,r(.16,.34),0xd6fffa,.8,r(.03,.07),r(5,7),.10);glow.add(WX,2,WZ,2.6,0x7fe9e0,.26,1);s.cool([WX,1.9,WZ+.9],6,5,.6);
    b.ghost(()=>{for(let i=0;i<20;i++){const a=i*TAU/20;b.rod([WX+sin(a)*.66,.62,WZ+cos(a)*.66],[WX+sin(a)*.8,.62+r(.25,.6),WZ+cos(a)*.8],.014,i%3?paint(0x7f9a6d,K.cloth,.1):C.coral,3);}});
    // Coral booths grow out of the starboard wall.
    const booth=(x,z,ry,w=1.0)=>b.at(x,0,z,()=>{const f=(q,y,z0)=>Array.from({length:19},(_,i)=>{const a=mix(-1.45,1.45,i/18);return [sin(a)*q*w,y,-cos(a)*q+z0];});b.ghost(()=>{b.sheet(18,5,(u,v)=>{const a=mix(-1.5,1.5,u),q=1.35+.18*v;return [sin(a)*q*w,.42+.92*v,-cos(a)*q];},C.coral,true);b.sheet(18,1,(u,v)=>{const a=mix(-1.5,1.5,u),q=1.38-.52*v;return [sin(a)*q*w,.44,-cos(a)*q];},{...P.ox},true);b.sheet(18,1,(u,v)=>{const a=mix(-1.5,1.5,u);return [sin(a)*.88*w,.44*(1-v),-cos(a)*.88];},C.white,true);b.tube(f(1.54,1.36,0),.055,6,C.white);});b.solid(0,.7,-1.45,1.3,.65,.2);b.lathe(0,0,.12,[[0,0],[.28,.02],[.05,.07],[.05,.68],[.42,.72],[.44,.75],[0,.76]],20,C.white);b.ghost(()=>{tumbler(b,.14,.765,.05,.9);tumbler(b,-.16,.765,.2,.9,0x59bdb8);b.lathe(.02,.76,-.14,[[.05,0],[.07,.05],[.03,.12],[0,.12]],10,C.lamp);});},ry);
    booth(3.65,-2.55,-.72);booth(3.95,1.15,-1.30);for(const [x,z] of [[3.6,-2.5],[3.9,1.15]]){b.ghost(()=>{b.rod([x,2.3,z],[x,4.2,z],.012,C.dark,4);b.lathe(x,2.05,z,[[.30,0],[.36,.08],[.30,.22],[.1,.3],[0,.3]],20,C.lamp);});glow.add(x,2.15,z,.9,0xffe2b8,.34);s.lamp([x,1.9,z],3,4.2,.4);}
    // Low table by the column.
    b.lathe(-.15,0,.35,[[0,0],[.34,.02],[.06,.08],[.06,.66],[.60,.71],[.62,.75],[0,.76]],26,C.white);b.ghost(()=>{b.lathe(-.1,.765,.3,[[0,0],[.10,0],[.12,.12],[.06,.24],[.05,.3],[0,.3]],14,C.brine);tumbler(b,-.42,.765,.42,.9,0x59bdb8);tumbler(b,.14,.765,.55,.9);});for(const [x,z] of [[-1.15,.45],[.85,.55]]){b.lathe(x,0,z,[[.30,0],[.36,.1],[.34,.38],[0,.40]],20,C.white);b.lathe(x,.38,z,[[.33,0],[.35,.05],[.3,.09],[0,.09]],20,C.coral);}
    s.lamp([-.1,2.6,1.0],2.6,4.6,.5);
    // Appointment board on the port wall, records desk below the eye.
    b.at(-3.95,0,-2.05,()=>{b.at(0,2.05,0,()=>{b.box(0,0,0,.12,1.45,1.9,C.white,.05);b.box(.07,0,0,.02,1.22,1.70,P.black,0);b.box(.085,0,0,.012,1.12,1.6,paint(0xffc4b4,K.flap,.5,1.55),0);b.box(.02,-.80,0,.34,.06,1.9,C.coral,.02);});},-1.12);s.lamp([-3.3,2.7,-.9],1.4,2.6,.3);
    b.at(.95,0,-4.75,()=>{b.box(0,.45,0,2.0,.9,.6,C.white,.14);b.box(0,.92,0,2.15,.06,.74,C.coral,.02);b.box(.35,1.18,-.05,.62,.42,.07,C.dark,.03);b.box(.35,1.18,-.012,.54,.34,.01,paint(0x9ff0e4,K.screen,.5,1.4,0,.3),0);b.ghost(()=>cylinders(b,-.75,.95,0,3,.17));},.0);
    b.at(EX,4.22,-5.35,()=>seal(b,0,0,0,.36,'trade'));
    basin(s,L,{shift:10});yield;
    s.cool([1,2.4,-5],10,8,1);s.cool([0,3.6,4],5,8,1.4);
    const spots=[{x:.85,z:.55,yaw:-1.75,stance:'sit',job:'talk',table:.80},{x:2.92,z:-3.0,yaw:.1,stance:'sit',job:'sip',table:.80},{x:-1.15,z:.45,yaw:1.7,stance:'sit',job:'mug',table:.80},{x:3.75,z:.15,yaw:-.15,stance:'sit',job:'listen',table:.80},{x:-3.2,z:-.8,yaw:-2.6,job:'read'},{x:-1.2,z:-3.8,yaw:.4,stance:'plant',job:'listen'},{x:2.1,z:1.9,yaw:-2.3,stance:'plant',job:'mug'},{x:-.4,z:-2.9,yaw:.9,job:'talk'}];
    s.person('lane-patron',1.0,-5.38,0,'work',{tag:'message',bench:1.08,stance:'plant',dress:{coat:0xf0ece0}});yield;
    const rin=yield* s.company(spots,{'elin-rua':'talk'});
    s.lanes({from:[-278,20,-150],to:[278,26,-160],speed:7,start:268,bank:.1},{from:[205,22,-100],to:[-205,20,-110],speed:7,start:175,bank:-.12});
    s.blob(WX,0,WZ,1.4,1.4,.55);s.blob(-.15,0,.35,.8,.8,.5);s.blob(3.65,0,-2.6,1.7,1.6,.5);s.blob(3.95,0,1.15,1.6,1.7,.5);s.blob(.95,0,-4.75,1.3,.6,.5);
    s.mark('missions',[-3.8,2.95,-2.0]);s.mark('guilds',[EX,4.75,-5.2]);s.mark('message',[1.5,2.0,-4.9]);
    return yield* s.open({rin,eye:[.1,1.95,7.1],aim:[.05,1.95,-2],fov:62,level:L,wet:.55,volume:[[-5.8,0,-6],[5.8,5.4,8]],cell:.32,ambient:[.03,.22],bounce:.62,sunAt:[0,1.4,0],sunHalf:11,sunDepth:70,gain:.88,haze:.001});
}
export function* market(params){
    const s=new Stage(params,8401,{sun:[.34,.80,.30]}),{b,t,deck,glow,r}=s,L=-3,R=15.5,CZ=-5.4;
    // A rotunda for the cold chain. Stock climbs the walls in glowing files.
    disc(deck,0,0,CZ,R+4,C.tile,64);b.box(0,-.45,CZ,44,.8,44,C.salt,.02);
    const N=20,face=(i,q)=>{const a=(i+.5)*TAU/N;return [sin(a)*q,cos(a)*q+CZ,a];};
    for(let i=0;i<N;i++){const [x,z,a]=face(i,R);if(cos(a)>.62)continue;const gate=abs(sin(a))<.2&&cos(a)<0,w=2*R*Math.tan(PI/N)+.08;b.at(x,0,z,()=>{
        if(gate){b.box(0,5.2,0,w,2.2,.9,C.white,.03);b.box(0,3.98,.4,w,.3,.3,C.coral,.02);}
        else{b.box(0,3.1,.0-.45,w,6.4,.5,C.white,.02);for(let j=0;j<4;j++){b.box(0,.62+j*1.34,.28,w-.5,.1,1.0,C.steel,.01);const hue=(i+j)%5===0?C.pink:C.teal;b.ghost(()=>cylinders(b,-1.56,.68+j*1.34,.28,5,.62,[hue]));b.box(0,1.3+j*1.34,-.17,w-.7,1.1,.05,paint(0x2f5f66,K.metal,.5,.12),0);}b.box(0,.3,.3,w-.4,.55,1.05,C.coral,.04);}
        b.box(w/2-.02,3.1,.55,.34,6.4,1.5,C.white,.04);b.box(0,6.45,.5,w,.36,1.6,C.coral,.03);b.box(0,6.75,.2,w,.3,.9,C.white,.02);},a+PI);}
    // Petal roof round a wide oculus. Daylight falls straight on the tower.
    b.ghost(()=>{const roof=[[R+.2,6.8],[R*.86,8.9],[R*.64,10.4],[R*.40,11.1]];for(let i=0;i<N;i++){const a=i*TAU/N,c=(i+1)*TAU/N;for(let k=0;k<3;k++){const g=k===1&&i%2===0,q=(e,j)=>[sin(e)*roof[j][0],roof[j][1],cos(e)*roof[j][0]+CZ];b.quad(q(a,k),q(c,k),q(c,k+1),q(a,k+1),g?C.lamp:k%2?C.salt:C.white,true);}b.tube(roof.map(([q,y])=>[sin(a)*q*.99,y-.1,cos(a)*q*.99+CZ]),.13,6,i%2?C.coral:C.white);}b.lathe(0,10.9,CZ,[[R*.40,0],[R*.37,-.1],[R*.37,.6],[R*.42,.6]],40,C.coral);});
    for(let i=0;i<14;i++){const a=i*TAU/14;b.solid(sin(a)*R*.72,10,CZ+cos(a)*R*.72,2.6,.6,2.6);}yield;
    // Dispensing tower: two stacked carousels and a picker arm.
    const TZ=-7.0;b.lathe(0,0,TZ,[[3.0,0],[3.0,.5],[2.7,.72],[2.7,.9],[0,.9]],40,C.white);b.lathe(0,.52,TZ,[[3.02,0],[3.06,.06],[3.0,.12]],40,C.coral);b.lathe(0,.9,TZ,[[.8,0],[.8,8.2],[1.4,9.0],[1.4,9.4],[0,9.4]],24,C.white);
    const car=[0,1].map(k=>s.prop(q=>{q.lathe(0,0,0,[[2.35-k*.45,0],[2.45-k*.45,.05],[2.45-k*.45,.2],[.8,.24]],36,C.steel);for(let i=0;i<14-k*3;i++){const a=i*TAU/(14-k*3),e=1.95-k*.45;q.at(sin(a)*e,.22,cos(a)*e,()=>{q.lathe(0,0,0,[[0,0],[.34,0],[.34,.14],[.29,.16]],10,C.white);q.lathe(0,.16,0,[[.29,0],[.29,1.5]],10,k||i%4===0?C.pink:C.teal);q.lathe(0,1.66,0,[[.34,0],[.34,.14],[.14,.22],[0,.22]],10,C.coral);});}q.lathe(0,2.1,0,[[.8,.1],[2.4-k*.45,.1],[2.4-k*.45,.24],[.8,.3]],36,C.white);},{name:'carousel'}));for(const [k,m] of car.entries()){m.position.set(0,1.1+k*2.7,TZ);s.every(q=>{m.rotation.y=q*(k?-.10:.07);});}
    const arm=s.prop(q=>{q.box(0,0,1.6,.5,.4,3.4,C.coral,.05);q.box(0,-1.25,3.0,.34,2.65,.34,C.white,.04);q.box(0,-2.61,3.0,.8,.14,.5,C.dark,.02);q.lathe(0,-.4,0,[[.95,0],[.95,.8],[.82,.86]],22,C.coral);});s.every(q=>{arm.position.set(0,7.88+.52*sin(q*.23),TZ);arm.rotation.y=.72*sin(q*.31)+PI;});
    b.at(0,6.6,TZ+3.2,()=>{for(const k of [-1,1])b.rod([k*2.7,.5,0],[k*2.7,3.6,-.6],.05,C.steel,5);b.box(0,0,0,6.4,1.15,.18,C.white,.08);b.at(-span('MEDIGEL',.72)/2,-.33,.14,()=>lettering(b,'MEDIGEL',0,0,0,.72,C.coral,.075,.3,.1));});glow.add(0,2.6,TZ+1.8,4.2,0x7fe9e0,.16,1);s.cool([0,3.0,TZ+4],16,10,.8);
    // A covered line runs through the rear door. The crates wrap
    // inside its end housings, clear of the door's centre support.
    const bx=1.65;
    b.box(bx,.10,-16.2,2.4,.2,12.6,C.dark,.02);
    for(let i=0;i<17;i++)b.box(bx,.23,-10.4-i*.72,2.2,.05,.4,C.steel,.01);
    for(const z of [-11.3,-21]){
        for(const k of [-1,1])b.box(bx+k*1.08,.87,z,.16,1.74,2.7,C.steel,.03);
        b.box(bx,1.74,z,2.36,.2,2.7,C.coral,.04);
        if(z===-11.3)b.box(bx,.86,z+1.34,2.36,1.68,.16,C.white,.04);
    }
    const crates=[0,1,2].map(i=>s.prop(q=>{
        q.box(0,.55,0,1.7,1.1,1.5,i%2?C.coral:C.white,.1);
        q.box(0,.55,.76,1,.3,.02,C.teal,0);
    },{name:'cold-chain'}));
    s.every(q=>{
        for(const [i,m] of crates.entries())m.position.set(bx,.255,-11.3-((q*.45+i*9.7/3)%9.7));
    });
    // Front counters: medicine to port, instruments to starboard.
    b.at(-6.5,0,2.4,()=>{b.sheet(18,1,(u,v)=>[mix(-2.2,2.2,u),1.0*v,.65-.35*(2*u-1)**2],C.white,true);b.box(0,.5,-.1,4.2,1.0,.8,C.white,.1);b.box(0,1.03,.05,4.5,.09,1.3,C.coral,.03);cylinders(b,-1.7,1.08,-.05,4,.42);b.lathe(1.2,1.08,0,[[.3,0],[.3,.05],[.06,.1],[.06,.42],[.34,.46],[.34,.5],[0,.5]],16,C.steel);b.box(.4,1.1,.2,.5,.03,.36,C.white,.01);b.ghost(()=>{for(const k of [-1,1])b.rod([k*2.0,1,-.55],[k*2.0,3.3,-.55],.05,C.white,6);});b.box(0,3.1,-.5,4.1,.86,.14,C.white,.05);b.box(0,3.1,-.42,3.85,.66,.02,P.black,0);b.box(0,3.1,-.405,3.76,.58,.02,paint(0xffc4b4,K.flap,.5,1.6),0);},.56);s.lamp([-5.4,2.6,3.9],5,6,.5);
    b.at(6.0,0,1.8,()=>{b.box(0,.46,0,3.8,.92,1.2,C.white,.1);b.box(0,.96,0,4.0,.09,1.4,C.steel,.02);b.at(-.8,1.02,0,()=>{b.lathe(0,0,0,[[.5,0],[.5,.12],[.34,.2],[.30,.5],[.62,.72],[.66,1.2],[.5,1.42],[0,1.5]],22,C.steel);b.lathe(0,.78,0,[[.66,0],[.68,.05],[.67,.3]],22,C.teal);});b.at(.95,1.02,0,()=>{b.box(0,.42,0,1.2,.84,.7,C.coral,.1);b.box(0,.5,.36,.86,.44,.03,paint(0x9ff0e4,K.screen,.5,1.4,0,.3),0);});
        b.at(0,0,-1.4,()=>{b.box(0,1.75,0,4.2,3.5,.24,C.white,.06);for(let i=0;i<4;i++)for(let j=0;j<2;j++){b.box(-1.5+i,1.5+j*.98,.16,.86,.8,.08,C.dark,.03);b.box(-1.5+i,1.5+j*.98,.26,[.5,.3,.6][(i+j)%3],.42,.2,[C.coral,C.steel,C.white][(i+j*2)%3],.08);}b.box(0,3.32,.14,4.2,.12,.2,C.coral,.02);});b.at(-.75,3.9,-1.35,()=>{b.box(0,0,0,2.7,.68,.16,C.white,.05);b.at(-span('REPAIRS',.36)/2,-.17,.13,()=>lettering(b,'REPAIRS',0,0,0,.36,C.coral,.05,.3,.08));});},-.56);s.lamp([5,2.8,3.5],5.4,6,.5);
    for(const [x,z] of [[-10.6,-1.4],[10.8,-2.0]]){pallet(b,x,z,1.9,1.9,.3,C.steel);b.at(x,.17,z,()=>{for(let i=0;i<4;i++)b.box((i%2-.5)*.95,.45+floor(i/2)*.92,0,.88,.86,1.6,i%3?C.white:C.coral,.08);},.3);}
    basin(s,L,{shift:0});yield;
    s.cool([0,10,-6],70,20,4);s.cool([0,7,4],20,12,3);for(let i=0;i<8;i++){const a=i*TAU/8;s.cool([sin(a)*9,7.2,CZ+cos(a)*9],16,8,1.6);}for(const [x,z] of [[-8,-8],[8,-8],[0,-13],[-5,-1],[5,-1]])s.lamp([x,5.6,z],11,9,1);
    s.beam.sheet(24,5,(u,v)=>{const a=u*TAU,q=5.6-.5*v;return [sin(a)*q-2.6*v,10.6-10.6*v,CZ+cos(a)*q-1.6*v,paint(0xffffff,0,.10*(1-v)+.012)];},P.black);
    for(let i=0;i<30;i++)glow.drift(r(-8,8),r(.4,6),r(-13,4),r(.012,.022),0xffffff,.42,r(.04,.1),r(2,4),.6);
    s.walk=[visit(-1.6,8.6,-2.4,1.6,1,-1,.2),onward(visit(-12.4,-9.8,-6.2,-6.6,1,2,1.5),visit(-6.2,-6.6,-11.8,-5.4,1,18,-1.6)),visit(11.6,-10,6.0,-7.2,1.05,-2,-1.5),visit(1.4,8.8,1.6,.8,1,4,.2),visit(-3.4,-17.4,-3.6,-11.8,.95,6,.5),
        ...still([[-7.4,-11.8,.6],[8.4,-12.6,2.8],[12.2,-6.2,1.4],[3.4,-13.8,-.7]])];
    s.person('docker',-7.0,1.3,.5,'offer',{tag:'commodities',stance:'plant',dress:{vest:0xcf7f72,coat:0xf0ece0}});yield;s.person('stock-traffic',-4.6,4.2,-2.7,'listen',{dress:{coat:0x6f8488}});yield;
    s.person('crew',4.85,2.95,PI-.55,'wrench',{tag:'equipment',dress:{coat:0xf0ece0}});yield;s.person('drifter',2.9,3.0,-1.7,'read',{dress:{coat:0x9a7f6c}});
    s.lanes({from:[-228,18,-120],to:[228,19,-126],speed:6,start:228,bank:.1});
    s.blob(-6.5,0,2.4,2.4,1.2,.55,.55);s.blob(6.6,0,2.1,2.3,1.3,.55,-.55);s.blob(0,0,TZ,3.7,3.7,.55);
    s.mark('commodities',[-6.0,4.2,2.2]);s.mark('equipment',[5.6,4.9,1.0]);
    return yield* s.open({eye:[0,3.3,11.6],aim:[0,3.6,-5],fov:72,level:L,wet:.6,volume:[[-16,0,-21],[16,11.2,10]],cell:.72,ambient:[.03,.18],bounce:.62,gain:.92,haze:.002,sunAt:[0,3,-5],sunHalf:22,sunDepth:90});
}
