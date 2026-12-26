// Crownlight City. Old money on a chain of islands: limestone, blue roofs and
// a marble mole where ships are received the way guests are.
import {Stage,still} from './planetPortStage.js';
import {smooth,A} from './opusHelixKit.js';
import {P,span,seal,bottle} from './opusHelixProps.js';
import {visit,onward} from './helixMotion.js';
import {lettering,M,G,K,TAU,mix,cloth,disc,rail,paint,donut,archWall,archRing,stairs,slab,polyFloor} from './planetPortKit.js';

const {sin,cos,PI,abs,max,floor,sqrt}=Math;
const C={lime:paint(0xded4b9,K.metal,.26,0,0,.2),pale:paint(0xefe7d2,K.metal,.34,0,0,.1),warm:paint(0xcbb58d,K.metal,.22,0,0,.3),blue:M(0x3f6b8e,.45,.35),deep:M(0x264a68,.5,.3),gold:M(0xd6a84f,.78,.15),bronze:M(0x7d5a36,.55,.3),dark:M(0x24303b,.4,.2),shade:M(0x2c3a48,.3,.1),green:paint(0x54704c,K.cloth,.1),
    lamp:G(0xffd597,2),glass:G(0xffcf8c,1.25),sea:G(0x7fc4ff,1.2),red:G(0xff6a48,2.2,A.beacon),marble:paint(0xd9d2c2,K.deck,.86,0,0,2.4),floor:paint(0xc8bca3,K.deck,.80,0,0,1.6),wine:paint(0x7c2f38,K.leather,.35),navy:paint(0x2c4a6b,K.cloth,.12)};
const column=(b,x,y,z,h,r=.42,p=C.pale)=>{b.lathe(x,y,z,[[r*1.5,0],[r*1.5,.18],[r*1.25,.26],[r*1.05,.42],[r,.6],[r*.86,h-.6],[r*1.0,h-.5],[r*1.35,h-.22],[r*1.5,h-.18],[r*1.5,h]],16,p);};
// Pyramid roof with a drawn-in eave and a gilt finial.
const roof=(b,x,y,z,w,h,p=C.blue)=>{b.lathe(x,y,z,[[w*.76,0],[w*.80,.10*w],[w*.62,h*.22],[w*.30,h*.62],[.03*w,h]],4,p,TAU,PI/4);b.lathe(x,y+h*.96,z,[[.05*w,0],[.09*w,.05*h],[.02*w,.12*h],[0,.24*h]],8,C.gold);};
function spire(b,glow,x,y,z,w,h,{tiers=3,top=1.3,p=C.lime,lit=true}={}){
    b.at(x,y,z,()=>{let q=w,Y=0;for(let i=0;i<tiers;i++){const H=h*[.5,.3,.2][i]*(tiers===2?1.25:1);b.box(0,Y+H/2,0,q,H,q,p,.03*w);b.box(0,Y+H,0,q*1.14,.05*w+.3,q*1.14,C.pale,.02*w);
        for(const [ax,az,ry] of [[0,1,0],[1,0,PI/2],[-1,0,-PI/2]])for(let k=0;k<3;k++)for(let j=0;j<max(1,floor(H/(w*.55)));j++)b.at(ax*q*.503,Y+(j+.55)*H/max(1,floor(H/(w*.55))),az*q*.503,()=>b.box((k-1)*q*.28,0,0,q*.12,w*.24,.05*w,lit&&(i+k*2+j)%3?C.glass:C.shade,0),ry);Y+=H;q*=.70;}
        roof(b,0,Y+.2,0,q*1.42,w*top);});
    glow.add(x,y+h*1.0+w*top*1.2,z,w*.22,0xffd08a,.6);
}
const cypress=(b,x,y,z,h)=>b.lathe(x,y,z,[[.08*h,0],[.08*h,.05*h],[.13*h,.1*h],[.15*h,.28*h],[.10*h,.66*h],[0,h]],9,C.green);
function arcade(b,n,w,h,d,p=C.lime,{rim=C.pale,back}={}){for(let i=0;i<n;i++)b.at((i-(n-1)/2)*w,0,0,()=>{archWall(b,w,h,w*.66,h*.74,d,p,{seg:14});b.at(0,0,d*.5+.02,()=>archRing(b,w*.66,h*.74,w*.075,.12,rim,{seg:14,feet:false}));if(back)b.box(0,h*.4,-d*.6,w*.9,h*.8,.15,back,0);});}
// The islands: quays, bridges, houses going up in steps, and the Assembly dome.
function archipelago(s,level,{shift=0,near=true}={}){
    const {b,glow,r}=s;b.ghost(()=>{
        const isle=(x,z,R,h,n)=>b.at(x+shift,level,z,()=>{b.lathe(0,-1,0,[[R,0],[R,2.2],[R*.96,2.6],[R*.94,2.4],[R*.72,h*.5],[R*.70,h*.5+.5],[R*.46,h],[0,h]],26,C.warm);for(let i=0;i<n;i++){const a=i*TAU/n+R,q=R*(i%2?.84:.60),y=i%2?2.4:h*.5+.4,w=R*.15+((i*7)%5)*.5,H=w*(1+((i*3)%4)*.35);b.at(sin(a)*q,y,cos(a)*q,()=>{b.box(0,H/2,0,w,H,w*.9,[C.lime,C.pale,C.warm][i%3],.1);if(i%4)roof(b,0,H,0,w,w*.55,i%3?C.blue:C.deep);else b.box(0,H+.2,0,w*1.1,.4,w,C.pale,.05);for(let j=0;j<2;j++)for(let k=0;k<2;k++)b.box((k-.5)*w*.44,H*(.34+j*.34),w*.46,w*.14,w*.2,.06,(i+j+k)%3?C.glass:C.shade,0);},a*.3);if(i%3===0)cypress(b,sin(a+.25)*q,y,cos(a+.25)*q,R*.2);}});
        isle(-62,-104,27,15,16);isle(54,-132,33,20,18);isle(-14,-210,44,26,20);isle(116,-176,30,14,12);isle(-150,-190,36,17,14);
        spire(b,glow,-62+shift,level+14,-104,9,38);spire(b,glow,-50+shift,level+6,-96,5,20,{tiers:2});spire(b,glow,62+shift,level+18,-134,8,30);spire(b,glow,-34+shift,level+18,-204,8,36);spire(b,glow,116+shift,level+12,-176,9,34);spire(b,glow,-150+shift,level+15,-190,10,44);
        // The Assembly, ringed with columns.
        b.at(-10+shift,level+24,-212,()=>{b.lathe(0,0,0,[[22,0],[22,3],[20,3.4],[0,3.4]],36,C.pale);for(let i=0;i<22;i++){const a=i*TAU/22;b.rod([sin(a)*18,3,cos(a)*18],[sin(a)*18,15,cos(a)*18],1.1,C.pale,7);}b.lathe(0,3,0,[[14.6,0],[14.6,12]],30,C.glass);b.lathe(0,15,0,[[20,0],[20,2.4],[18,3],[16.5,6],[16,7]],36,C.lime);b.lathe(0,22,0,[[16,0],[15.4,5],[12.4,10],[7,13.6],[3,15]],36,C.blue);for(let i=0;i<12;i++){const a=i*TAU/12;b.tube([[16.2,22],[15.6,27],[12.6,32.2],[7.1,35.8],[3,37]].map(([q,y])=>[sin(a)*q,y,cos(a)*q]),.35,5,C.gold);}b.lathe(0,36.6,0,[[3.2,0],[3.2,4],[3.8,4.4],[2,7],[0,12]],12,C.gold);});
        // Viaduct from isle to isle, with the first train on it.
        b.at(-4+shift,level,-152,()=>arcade(b,17,11,19,3.4,C.lime),.10);b.at(-4+shift,level+19.3,-152,()=>{b.box(0,0,0,190,.7,4.4,C.pale,.1);},.10);
        if(near)for(let i=0;i<8;i++){const x=-70+i*21+shift,z=[-43,-75,-58,-79][i%4];b.lathe(x,level-.2,z,[[.5,0],[.5,3.6],[.8,3.8],[.8,4.4],[0,5]],8,i%2?C.blue:C.pale);b.lathe(x,level+3.7,z,[[.62,0],[.62,.5]],8,C.lamp);}
    });
    for(const [i,q] of [[-152,-70,3.4,152],[143,-63,-2.6,143],[-132,-53,2.4,132]].entries()){const m=s.prop(B=>{B.sheet(10,6,(u,v)=>{const l=mix(-4.6,5.4,u),w=1.35*sqrt(max(0,1-Math.pow(abs(2*u-1),3))),a=mix(-1.5,1.5,v);return [l,.75-1.0*cos(a)*(w/1.35)+.5*Math.pow(abs(2*u-1),3),sin(a)*w];},i%2?C.deep:C.blue,true);B.box(-.8,1.1,0,4,1.1,1.7,C.pale,.1);B.box(-.8,1.75,0,4.4,.16,2,C.gold,.04);B.box(-.8,1.15,.87,3.2,.6,.04,C.glass,0);},{mirror:false,cull:true});const [x0,z,v,range]=q;s.every(t=>{const u=((t*abs(v)+i*37)%(range*2));const d=v>0?1:-1;m.position.set(shift+x0+d*u,level+.1*sin(t*.8+i),z);m.rotation.set(.02*sin(t*.9+i),d>0?0:PI,0);});}
}
export function* concourse(params){
    const s=new Stage(params,9201,{orb:[.31,.215,-1]}),{b,t,deck,glow,r,soft}=s,PAD=[-1.4,-9.5],L=-5.2;
    // The mole: a square nosed out to sea, and steps down to the water on both sides.
    const out=[[-27,24],[26,24],[26,-10],[19,-14],[11,-16],[8,-21],[-7.6,-21],[-14,-17],[-27,-17]];polyFloor(deck,0,0,0,out,C.marble);slab(b,0,-.03,0,out,5.6,C.warm,C.lime);
    archipelago(s,L);yield;
    // West side: the gallery colonnade, two storeys, shadow behind it.
    b.at(-16.6,0,-1.6,()=>{b.at(0,0,0,()=>{b.at(-span('GALLERY',.8)/2+1.6,6.56,.98,()=>lettering(b,'GALLERY',0,0,0,.72,C.deep,.09,.42,.12));for(let i=0;i<6;i++)column(b,-10+i*4,0,0,6.4,.46);b.box(0,6.92,-.6,24.6,1.04,3.0,C.pale,.06);b.box(0,7.55,-.6,25.4,.34,3.6,C.gold,.03);b.at(0,7.5,-1,()=>arcade(b,6,4,4.4,1.0,C.lime,{back:C.shade}));b.box(0,12.2,-1,24.8,.5,2.2,C.pale,.06);b.box(0,3.2,-4.4,24.6,6.4,.5,C.warm,.04);for(let i=0;i<6;i++){b.box(-10+i*4,2.4,-4.1,2,4.2,.1,i%2?C.glass:C.shade,0);b.box(-10+i*4,9.2,-1.65,1.7,2.6,.05,i%3?C.glass:C.shade,0);}
        for(let i=0;i<5;i++)b.at(-8+i*4,5.6,.2,()=>{b.rod([0,1,0],[0,.35,0],.03,C.bronze,4);b.lathe(0,-.2,0,[[.05,0],[.24,.12],[.24,.46],[.05,.6]],8,C.lamp);});},0);},.95,0,0,.82);
    s.lamp([-15.4,4.0,2],14,10,.7);s.lamp([-12.4,4.0,-3.4],12,9,.7);
    // The campanile holds the corner; the crown of the city stands on the pad.
    spire(b,glow,-21.4,0,-13,6,33,{top:1.5});b.solid(-21.4,9,-13,2.7,9,2.7);b.at(-21.4+2.76,0,-13,()=>{b.at(0,0,0,()=>archRing(b,2,3.8,.3,.3,C.gold,{seg:12}),PI/2);b.at(.0,0,0,()=>b.box(0,1.8,0,.1,3.4,1.9,C.glass,0));});
    const clock=[-21.4,14.0,-9.9];b.at(...clock,()=>{b.at(0,0,0,()=>{b.lathe(0,0,0,[[1.35,0],[1.5,.1],[1.35,.2]],28,C.gold);b.lathe(0,.06,0,[[1.35,0],[0,.02]],28,C.lamp);},0,PI/2);b.box(0,.35,.22,.12,.8,.05,C.dark,0);b.at(.3,-.15,.22,()=>b.box(0,0,0,.66,.12,.05,C.dark,0),0,0,-.4);});
    // East: the auction house, up a grand stair.
    b.at(18.6,0,-1.6,()=>{stairs(b,0,0,4.6,13,9,.24,.46,C.pale,0);b.box(0,1.08,-2.6,14.6,2.16,6.2,C.lime,.04);for(let i=0;i<5;i++)column(b,-5.6+i*2.8,2.16,-.2,6.2,.40);b.box(0,8.7,-1.8,14.4,.7,4.6,C.pale,.06);b.at(0,9.05,.3,()=>{b.prism([[-7.4,0],[7.4,0],[0,3.0]],.7,C.lime,0,0,-.35,C.pale);b.lathe(0,1.15,.42,[[.8,0],[.8,.05]],20,C.gold);});b.box(0,5.4,-3.7,14,6.6,.4,C.warm,.03);for(let i=0;i<3;i++)b.at(-4.2+i*4.2,2.16,-3.45,()=>{archRing(b,2,4.6,.24,.2,C.gold,{seg:12});b.box(0,2.1,0,1.8,4.1,.05,i===1?C.lamp:C.glass,0);});b.at(-6.6,8.36,.62,()=>lettering(b,'AUCTION',0,0,0,.72,C.deep,.09,.42,.12));
        for(const k of [-1,1]){b.box(k*7.0,.9,4.2,1.1,1.8,4.4,C.lime,.05);b.lathe(k*7.0,1.8,5.6,[[.5,0],[.5,.2],[.12,.4],[.12,1.9],[.3,2.1],[.42,2.5],[.3,2.9],[0,3]],12,C.bronze);b.lathe(k*7.0,3.95,5.6,[[.34,0],[.44,.3],[.32,.66]],12,C.lamp);}},-.95,0,0,.86);
    s.lamp([14.2,5.2,2.0],22,12,.8);
    // The crown ring frames every arrival. Hulls lift through the open side.
    const [px,pz]=PAD;b.at(px,0,pz,()=>{disc(t,0,.006,0,9.4,C.blue,60,8.9);disc(t,0,.006,0,8.7,C.gold,60,8.56);disc(t,0,.006,0,4.4,C.blue,44,4.0);for(let i=0;i<16;i++)t.at(0,.007,0,()=>t.box(0,0,6.6,i%2?.24:.6,.008,3.2,i%2?C.gold:C.blue,0),i*TAU/16);});
    for(const [a,h] of [[-2.5,5.2],[-2.05,7.2],[-1.6,8.6],[1.6,8.6],[2.05,7.2],[2.5,5.2]]){const x=px+sin(a)*10.2,z=pz+cos(a)*10.2;b.lathe(x,0,z,[[.85,0],[.85,.5],[.6,.8],[.52,1],[.36,h-1.4],[.7,h-1.0],[.7,h-.8]],12,C.pale);b.lathe(x,h-.8,z,[[.24,0],[.5,.5],[.36,1.0],[.05,1.9],[0,2.2]],10,C.gold);b.lathe(x,.52,z,[[.87,0],[.87,.12]],12,C.lamp);glow.add(x,h+.1,z,1.4,0xffd08a,.35);}
    b.ghost(()=>{for(const k of [-1,1])b.tube(Array.from({length:21},(_,i)=>{const a=k*mix(1.6,2.5,i/20);return [px+sin(a)*10.2,mix(7.3,3.9,smooth(0,1,i/20)),pz+cos(a)*10.2];}),.2,8,C.gold);});
    // Garden urns, a fountain, benches; a barrow of crated paintings.
    b.at(-6.2,0,8.6,()=>{b.lathe(0,0,0,[[3.0,0],[3.0,.5],[2.75,.6],[2.65,.5],[2.6,.3],[0,.3]],36,C.pale);b.lathe(0,.40,0,[[2.62,0],[0,.01]],36,paint(0x3f86a8,K.metal,1,.12));b.lathe(0,.3,0,[[.5,0],[.24,.4],[.2,1.3],[1.1,1.7],[1.15,1.8],[.3,1.75],[.16,2.5],[.5,2.7],[.1,2.8],[0,3.2]],18,C.lime);});for(let i=0;i<26;i++){const a=i*TAU/26;glow.drift(-6.2+sin(a)*.7,1.9,8.6+cos(a)*.7,-.42,0xcfeaff,.5,r(.05,.11),1.6,.5);}
    for(const [x,z] of [[11.6,14.6],[-11.6,-17.6],[8.2,-17.4],[-10.8,4.8]]){b.lathe(x,0,z,[[.8,0],[.8,.3],[.45,.5],[.8,1.0],[1.0,1.5],[.9,1.55],[.8,1.4],[0,1.4]],18,C.lime);b.ghost(()=>cypress(b,x,1.35,z,4.4));}
    b.at(4.6,0,13.6,()=>{b.box(0,.5,0,3.4,.16,1.5,C.bronze,.03);for(const k of [-1,1])for(const e of [-1,1])b.at(k*1.2,.26,e*.72,()=>b.at(0,0,0,()=>{b.lathe(0,-.05,0,[[0,0],[.26,0],[.26,.1],[0,.1]],14,C.gold);},0,PI/2));for(let i=0;i<3;i++){b.box(-.9+i*.9,1.3,0,.24,1.4,1.3,[C.deep,C.warm,C.wine][i],.03);b.box(-.77+i*.9,1.3,0,.03,1.0,.9,C.gold,0);}b.rod([1.7,.55,0],[2.7,1.15,0],.045,C.gold,6);},.5);
    rail(b,[[-13.8,-16.6],[-7.4,-20.6],[7.8,-20.6],[10.8,-15.7],[18.6,-13.7]],.95,C.pale,C.gold,1.3);
    for(const [x,z,k] of [[-14.6,-14.6,1],[12.4,-13.2,-1]])soft.sheet(6,14,(u,v)=>[x+k*(u-.5)*1.6,9.4-6*v,z+.1*sin(u*6),cloth(k>0?0x3f6b8e:0x7c2f38,.6*v)],cloth(0x3f6b8e),true);for(const [x,z] of [[-14.6,-14.6],[12.4,-13.2]]){b.lathe(x,0,z-.12,[[.4,0],[.4,.4],[.12,.6],[.08,10],[0,10.4]],10,C.bronze);b.rod([x-.9,9.45,z],[x+.9,9.45,z],.05,C.gold,6);}
    s.climate.streams(s.scene,[[[-95,L+20.6,-143],[92,L+20.6,-162],6,9,.8,0xffd08a,2.4],[[-120,46,-140],[150,40,-190],5,8,.8,0xbfdcff,1.8]],r);
    s.cool([2,13,-4],110,34,5);s.cool([-6,10,14],40,20,4);
    for(let i=0;i<30;i++)glow.drift(r(-18,18),r(.5,8),r(-20,18),r(.02,.04),0xffe6b8,.4,r(.05,.14),r(3,5),1);
    s.walk=[visit(-9.2,21,-9.9,12.4,1,-2,-1.5),onward(visit(-14.2,20,-13.6,5.0,1.05,1,-2.4),visit(-13.6,5.0,-9.0,1.4,.9,18,-2.6)),visit(8.6,21,8.0,10.4,1,-1,1.6),visit(2.0,21.6,.8,11.6,1.05,3,-1.7),onward(visit(9.0,-3.8,6.8,2.6,1,6,.6),visit(6.8,2.6,3.6,7.2,1,20,-.9)),
        ...still([[-1.6,8.0,-1.7],[-2.2,9.2,-1.9],[6.6,7.4,1.2],[7.5,8.4,-2.6],[-6.0,12.8,3.0],[-12.6,9.0,2.0]])];
    s.person('crew',8.8,4.4,-2.6,'read',{tag:'ship',dress:{coat:0x2f5575}});yield;s.person('docker',-9.8,-1.4,1.6,'marshal',{dress:{vest:0xd6a84f,coat:0x2f5575}});yield;s.person('drifter',-1.8,15.2,1.9,'carry',{dress:{coat:0x7c2f38}});yield;
    s.lanes({from:[-278,44,-130],to:[278,50,-160],speed:8,start:258,bank:.1},{from:[169,30,-85],to:[-169,24,-85],speed:10,start:119,bank:-.14});
    s.mark('ship',[px,4.4,pz]);s.mark('bar',[14.6,9.4,-2.2]);s.mark('market',[-12.4,8.9,-2.4]);s.mark('services',[-18.6,14.6,-10.4]);
    return yield* s.open({eye:[-1.8,6.2,25.6],aim:[.4,7.2,-9],level:L,wet:.62,volume:[[-25,0,-22],[25,14,25]],cell:1.1,ambient:[.01,.2],bounce:.5,sunAt:[0,3,-1],sunHalf:33,sunDepth:140,gain:.86,haze:.0009,
        pad:{at:PAD,park:-1.95,leave:[8,17,-76],lift:6.4,wash:0xe8dcc4,power:.22}});
}
export function* bar(params){
    const s=new Stage(params,9301,{orb:[-.02,.27,-1]}),{b,t,deck,glow,r,soft}=s,L=-9;
    // The sale room: a little amphitheatre that looks past the rostrum to sea.
    deck.quad([-7,0,8],[7,0,8],[7,0,-7],[-7,0,-7],C.floor);b.box(0,-.4,.5,15,.7,15.4,C.warm,.02);
    const Z=-6.2;for(const k of [-1,1]){b.box(k*5.6,2.9,Z,3.6,5.8,.6,C.lime,.03);b.box(k*6.6,2.9,.4,.5,5.8,14,C.lime,.03);for(const z of [-3.6,-.2,3.2]){b.at(k*6.32,0,z,()=>{b.at(0,0,0,()=>archRing(b,2.0,4.2,.22,.24,C.pale,{seg:14}),-k*PI/2);b.box(k*.0,1.9,0,.08,3.6,1.9,z===-.2?C.wine:C.deep,0);});}}
    b.at(0,0,Z,()=>{archWall(b,7.8,5.8,6.0,5.0,.6,C.lime,{seg:26});b.at(0,0,.34,()=>archRing(b,6.0,5.0,.34,.24,C.pale,{seg:26,feet:false}));b.at(0,0,.40,()=>archRing(b,6.6,5.34,.07,.2,C.gold,{seg:26,feet:false}));});
    for(const k of [-1,1])column(b,k*3.75,0,Z+.75,4.9,.26,C.pale);b.box(0,5.15,Z+.7,15,.4,1.1,C.pale,.05);b.box(0,5.42,Z+.7,15,.14,1.3,C.gold,.02);
    // A shallow blue dome with gilt ribs.
    b.ghost(()=>{b.lathe(0,5.4,.2,[[6.9,0],[6.6,.5],[5.4,1.2],[3.4,1.75],[1.4,2.0],[0,2.05]],40,{...C.deep},0);b.sheet(40,5,(u,v)=>{const a=u*TAU,q=6.8*(1-v);return [sin(a)*q,5.45+1.9*sqrt(max(0,1-(1-v)**2)),.2+cos(a)*q];},C.deep,true);for(let i=0;i<16;i++){const a=i*TAU/16;b.tube(Array.from({length:8},(_,j)=>{const q=6.7*(1-j/8);return [sin(a)*q,5.42+1.86*sqrt(max(0,1-(q/6.8)**2)),.2+cos(a)*q];}),.05,5,C.gold);}});b.solid(0,8.2,0,6.6,.6,6.6);b.ghost(()=>b.sheet(40,1,(u,v)=>{const a=u*TAU,q=6.7+5*v;return [sin(a)*q,5.47,max(-5.9,.2+cos(a)*q)];},C.lime,true));yield;
    // Chandelier: a crown, same as the one on the pad.
    b.ghost(()=>{b.rod([0,7.3,-.6],[0,4.6,-.6],.03,C.gold,5);donut(b,0,4.05,-.6,1.25,.05,C.gold,36,6);donut(b,0,4.45,-.6,.7,.04,C.gold,28,6);for(let i=0;i<12;i++){const a=i*TAU/12;b.rod([sin(a)*.7,4.45,-.6+cos(a)*.7],[sin(a)*1.25,4.05,-.6+cos(a)*1.25],.018,C.gold,4);b.lathe(sin(a)*1.25,4.08,-.6+cos(a)*1.25,[[.05,0],[.09,.08],[.05,.24],[0,.3]],7,C.lamp);}for(let i=0;i<4;i++)b.rod([sin(i*PI/2)*.7,4.45,-.6+cos(i*PI/2)*.7],[0,5.2,-.6],.018,C.gold,4);});glow.add(0,4.2,-.6,2.6,0xffd08a,.28);s.lamp([0,3.9,-.6],13,9,.9);
    // Rostrum and lot, on a round blue carpet.
    disc(t,0,.007,-3.2,2.5,C.navy,48);disc(t,0,.008,-3.2,2.3,C.gold,48,2.2);b.lathe(0,0,-3.75,[[1.55,0],[1.55,.14],[1.45,.16],[0,.16]],36,C.pale);
    b.at(1.75,0,-4.15,()=>{b.prism([[-.62,0],[.62,0],[.54,1.0],[-.54,1.0]],.6,{...P.oak},0,0,-.3,C.bronze);b.at(0,1.05,.05,()=>b.box(0,0,0,1.3,.07,.78,{...P.oak},.02),0,.20);b.at(0,.55,.32,()=>b.at(0,0,0,()=>b.lathe(0,0,0,[[.26,0],[.26,.03],[0,.04]],20,C.gold),0,PI/2));b.ghost(()=>{b.rod([-.35,1.1,.1],[-.35,1.42,.16],.012,C.gold,5);b.ball(-.35,1.44,.17,.035,.035,.035,C.dark,6);b.lathe(.35,1.1,.1,[[.09,0],[.09,.05],[0,.05]],10,C.bronze);});},-.28);
    b.lathe(0,.16,-3.75,[[.42,0],[.42,.08],[.30,.14],[.27,.82],[.40,.9],[.40,.98],[0,.98]],20,C.lime);const lot=s.prop(q=>{q.lathe(0,0,0,[[0,0],[.17,0],[.2,.03],[.08,.12],[.1,.2],[.3,.44],[.33,.66],[.24,.86],[.13,.92],[.16,1.02],[.14,1.02]],22,C.blue);q.lathe(0,.62,0,[[.335,0],[.34,.03],[.335,.06]],22,C.gold);for(const k of [-1,1])q.tube([[k*.3,.66,0],[k*.46,.8,0],[k*.36,.98,0],[k*.15,.95,0]],.02,5,C.gold);});s.every(q=>{lot.position.set(0,1.14,-3.75);lot.rotation.y=q*.35;});s.lamp([0,3.0,-2.9],3.4,4,.3);glow.add(0,1.75,-3.7,1.1,0xffe0a8,.28);
    // Two curved tiers of bidders with a gangway between them.
    const tier=(q,y,a0,a1)=>{b.ghost(()=>{b.sheet(16,1,(u,v)=>{const a=mix(a0,a1,u),R=q+.52*v;return [sin(a)*R,y+.46,-3.4+cos(a)*R];},C.navy,true);b.sheet(16,1,(u,v)=>{const a=mix(a0,a1,u);return [sin(a)*(q+.52),y+.46+.5*v,-3.4+cos(a)*(q+.52+.08*v)];},C.navy,true);b.sheet(16,1,(u,v)=>{const a=mix(a0,a1,u);return [sin(a)*q,y+.46*v,-3.4+cos(a)*q];},{...P.oak},true);b.sheet(16,1,(u,v)=>{const a=mix(a0,a1,u);return [sin(a)*(q+.56),y+.98*v,-3.4+cos(a)*(q+.56+.08*v)];},{...P.oak},true);b.tube(Array.from({length:17},(_,i)=>{const a=mix(a0,a1,i/16);return [sin(a)*(q+.60),y+.98,-3.4+cos(a)*(q+.60)];}),.045,6,C.gold);});for(let i=0;i<3;i++){const a=mix(a0,a1,(i+.5)/3);b.solid(sin(a)*(q+.3),y+.4,-3.4+cos(a)*(q+.3),.45,.4,.45);}};
    tier(3.55,0,.52,1.42);tier(3.55,0,-1.42,-.52);
    for(const k of [-1,1]){const T=[];for(let i=0;i<=8;i++){const a=k*mix(.46,1.40,i/8);T.push([sin(a)*4.9,-3.4+cos(a)*4.9]);}for(let i=8;i>=0;i--){const a=k*mix(.46,1.40,i/8);T.push([sin(a)*6.2,-3.4+cos(a)*6.2]);}}
    // Lot board, guild medallion, and the clerk's telephone desk.
    b.at(-4.7,0,-4.85,()=>{b.box(0,2.25,0,2.0,2.7,.12,C.gold,.05);b.box(0,2.25,.07,1.8,2.5,.03,P.black,0);b.box(0,2.25,.09,1.7,2.4,.01,paint(0xffd79a,K.flap,.5,1.55),0);b.box(0,.45,0,1.7,.9,.3,C.lime,.03);},.52);s.lamp([-3.9,2.9,-3.7],1.5,2.8,.3);
    b.at(4.65,0,-4.45,()=>{b.box(0,.46,0,1.7,.92,.62,{...P.oak},.03);b.box(0,.95,0,1.85,.07,.76,C.deep,.02);b.box(-.3,1.27,-.1,.66,.5,.09,C.gold,.03);b.box(-.3,1.27,-.045,.56,.4,.01,paint(0xffe0a0,K.screen,.5,1.4,0,.7),0);b.ghost(()=>{b.lathe(.45,.985,0,[[.14,0],[.12,.08],[.04,.12],[.03,.26],[0,.26]],14,C.bronze);b.tube([[.27,1.2,0],[.3,1.28,0],[.6,1.28,0],[.63,1.2,0]],.03,6,C.gold);b.lathe(.0,.985,.2,[[.04,0],[.04,.12],[0,.12]],8,C.lamp);});},-.52);s.lamp([4.1,1.9,-3.5],1.4,2.8,.3);
    b.at(0,5.17,Z+1.3,()=>seal(b,0,0,0,.42,'trade'));s.lamp([0,5.0,Z+2.1],1.2,2.2,.3);
    for(const k of [-1,1])soft.sheet(10,16,(u,v)=>{const w=.62-.30*sin(v*PI*.8);return [k*(3.45-w*u*1.4),5.0-4.9*v,Z+.72+.10*sin(u*22),cloth(0x3a6486,.10*v)];},cloth(0x3a6486),true);
    archipelago(s,L,{near:false});yield;
    s.cool([0,2.8,-5.2],11,8,1);s.cool([0,4.4,4],4,8,1.4);
    const place=(a,q=3.72)=>[sin(a)*q,-3.4+cos(a)*q],yaw=a=>a+PI;const [s1,s2,s3,s4]=[-.72,.74,-1.12,1.14].map(a=>{const [x,z]=place(a);return {x,z,yaw:yaw(a),stance:'sit'};});
    const spots=[{...s1,job:'talk'},{...s2,job:'sip',table:undefined},{...s3,job:'listen'},{...s4,job:'read'},{x:-3.6,z:-3.9,yaw:-2.6,job:'read'},{x:-.9,z:1.6,yaw:PI-.1,stance:'plant',job:'listen'},{x:-1.75,z:-4.6,yaw:.5,stance:'plant',job:'mug'},{x:.85,z:2.0,yaw:PI+.2,job:'talk'}];
    s.person('lane-patron',4.0,-3.75,PI-.5,'work',{tag:'message',bench:1.02,dress:{coat:0x2f5575}});yield;s.person('stock-traffic',1.88,-5.1,-.28,'point',{dress:{coat:0x7c2f38}});yield;
    const rin=yield* s.company(spots);
    s.lanes({from:[-263,36,-140],to:[263,42,-150],speed:7,start:253,bank:.1},{from:[159,18,-78],to:[-159,14,-78],speed:7,start:129,bank:-.12});
    s.blob(1.75,0,-4.15,1,.8,.5);s.mark('missions',[-4.4,3.95,-4.6]);s.mark('guilds',[0,5.34,Z+1.4]);s.mark('message',[4.4,2.0,-4.3]);
    return yield* s.open({rin,eye:[.05,2.35,7.0],aim:[0,2.38,-2],fov:62,level:L,wet:.6,volume:[[-6.4,0,-6],[6.4,6.6,8]],cell:.34,ambient:[.02,.22],bounce:.5,sunAt:[0,1.4,0],sunHalf:11,sunDepth:80,gain:1.02,haze:.0010});
}
export function* market(params){
    const s=new Stage(params,9401,{sun:[-.72,.42,-.12],orb:[.10,.17,-1]}),{b,t,deck,glow,r,soft}=s,L=-15;
    // A covered bridge: shops down both sides, the sea under your feet.
    deck.quad([-10,0,11],[10,0,11],[10,0,-34],[-10,0,-34],C.floor);b.box(0,-.6,-11.5,20.6,1.1,46,C.lime,.03);
    for(let i=0;i<13;i++)t.at(0,.006,8-i*3.4,()=>{t.box(0,0,0,1.5,.006,1.5,i%2?C.blue:C.wine,0);t.box(0,.002,0,.8,.006,.8,C.gold,0);},PI/4);
    const Bn=7,Bw=5.6;for(let i=0;i<Bn;i++){const z=5.2-i*Bw;for(const k of [-1,1]){b.at(k*8.4,0,z,()=>{b.at(0,0,0,()=>{archWall(b,Bw,5.6,3.7,4.5,1.0,C.lime,{seg:16});b.at(0,0,.54,()=>archRing(b,3.7,4.5,.24,.14,C.pale,{seg:16,feet:false}));},-k*PI/2);if(k>0||i%3===1){b.box(k*1.3,2.4,0,.2,4.8,4.4,i%2?C.wine:C.deep,0);b.box(k*.9,2.0,0,.08,2.2,2.8,C.glass,0);}else b.box(k*.5,.55,0,.3,1.1,3.9,C.pale,.03);});column(b,k*7.5,0,z-Bw/2,5.6,.34);b.box(k*7.7,5.95,z,1.9,.6,Bw,C.pale,.04);b.box(k*7.0,6.18,z,.4,.2,Bw,C.gold,.01);}
        // Barrel vault, coffered, with a glazed crown.
        b.ghost(()=>{const at=(a,q=0)=>[sin(a)*(7.2-q),6.2+cos(a)*(4.7-q)];b.tube(Array.from({length:21},(_,j)=>{const [x,y]=at(mix(-PI/2,PI/2,j/20),.05);return [x,y,z-Bw/2];}),.22,6,C.pale);for(let j=0;j<10;j++){const a=mix(-PI/2,PI/2,j/10),c=mix(-PI/2,PI/2,(j+1)/10),[x0,y0]=at(a),[x1,y1]=at(c);if(j===4||j===5){b.rod([x0,y0,z],[x1,y1,z],.05,C.gold,4);continue;}b.quad([x0,y0,z+Bw/2],[x0,y0,z-Bw/2],[x1,y1,z-Bw/2],[x1,y1,z+Bw/2],j%2?C.deep:C.blue);b.rod([x0,y0,z+Bw/2],[x0,y0,z-Bw/2],.07,C.gold,4);const [u0,w0]=at((a+c)/2,.08);b.at(u0,w0,z,()=>b.box(0,0,0,.9,.06,2.9,C.pale,.02),0,0,-(a+c)/2);}});for(const k of [-1,1])b.solid(k*5,9.2,z,1.8,.9,Bw/2);
        for(const k of [-1,1])if(i<6){b.ghost(()=>{b.rod([k*4.0,9.8,z-Bw/2],[k*4.0,5.7,z-Bw/2],.02,C.gold,4);donut(b,k*4.0,5.3,z-Bw/2,.5,.035,C.gold,22,5);for(let j=0;j<6;j++){const a=j*TAU/6;b.lathe(k*4+sin(a)*.5,5.32,z-Bw/2+cos(a)*.5,[[.05,0],[.09,.08],[.05,.24],[0,.28]],6,C.lamp);b.rod([k*4+sin(a)*.5,5.3,z-Bw/2+cos(a)*.5],[k*4,5.9,z-Bw/2],.014,C.gold,4);}});glow.add(k*4,5.4,z-Bw/2,1.6,0xffd08a,.26);if(i<4)s.lamp([k*4,5.1,z-Bw/2],10,7.5,.7);}}
    yield;
    // Vitrines on the centre line, each holding one very expensive thing.
    const vit=(x,z,k)=>{b.box(x,.45,z,1.5,.9,1.5,C.lime,.05);b.box(x,.94,z,1.66,.10,1.66,C.gold,.02);s.pane.box(x,1.75,z,1.4,1.5,1.4,P.black,.01);b.ghost(()=>{for(const e of [-1,1])for(const f of [-1,1])b.rod([x+e*.7,1,z+f*.7],[x+e*.7,2.5,z+f*.7],.025,C.gold,4);});b.box(x,2.54,z,1.5,.08,1.5,C.gold,.02);b.box(x,2.49,z,1.1,.02,1.1,C.lamp,0);s.lamp([x,2.3,z],1.6,2.2,.3);const m=s.prop(q=>{if(k===0){q.lathe(0,0,0,[[.2,0],[.24,.04],[.06,.14],[.05,.3],[.34,.42],[.40,.7],[.36,.72]],20,C.gold);for(let i=0;i<8;i++){const a=i*TAU/8;q.lathe(sin(a)*.38,.68,cos(a)*.38,[[.05,0],[.07,.06],[0,.24]],6,i%2?C.wine:C.blue);}}else if(k===1){q.ball(0,.5,0,.36,.36,.36,C.blue,20);q.at(0,.5,0,()=>{donut(q,0,0,0,.5,.025,C.gold,30,5);q.at(0,0,0,()=>donut(q,0,0,0,.5,.02,C.gold,30,5),0,PI/2.4);});q.lathe(0,0,0,[[.24,0],[.2,.05],[.04,.1],[.03,.15]],14,C.gold);}else{q.lathe(0,0,0,[[.2,0],[.2,.1],[.03,.13],[.03,.26]],12,C.bronze);q.lathe(0,.26,0,[[0,0],[.30,.24],[.22,.46],[0,.56]],7,paint(0x79d8ff,K.metal,1,.35));}},{name:'exhibit'});s.every(q=>{m.position.set(x,1.02,z);m.rotation.y=q*.3+k*2;});};
    vit(0,-3.6,0);vit(0,-10.6,1);vit(0,-17.6,2);
    // Far gate: the bridge ends in a clear arch onto the morning.
    b.at(0,0,-33.4,()=>{archWall(b,15,11.2,8.4,9.0,1.2,C.lime,{seg:26});b.at(0,0,.66,()=>archRing(b,8.4,9.0,.5,.2,C.gold,{seg:26,feet:false}));});
    // Commodity desk, with samples of cloth, oil and tea.
    b.at(-5.7,0,2.7,()=>{b.box(0,.5,0,4.0,1,1.0,{...P.oak},.04);b.box(0,1.05,0,4.3,.10,1.3,C.pale,.02);for(let i=0;i<5;i++)b.box(-1.6+i*.8,.5,.52,.62,.7,.04,i%2?C.deep:C.wine,.01);for(const k of [-1,1])b.box(k*1.95,.5,.52,.12,.96,.08,C.gold,.01);b.ghost(()=>{for(let i=0;i<4;i++)bottle(b,-1.7+i*.24,1.1,-.1,.36,i,1);b.lathe(1.35,1.1,0,[[.2,0],[.16,.05],[.03,.08],[.03,.6],[0,.6]],12,C.gold);b.rod([.95,1.62,0],[1.75,1.66,0],.02,C.gold,5);for(const k of [-1,1]){const x=1.35+k*.4;b.rod([x,1.64+k*.02,0],[x,1.36,0],.006,C.gold,3);b.lathe(x,1.32,0,[[0,0],[.13,.02],[.16,.06]],12,C.gold);}});for(let i=0;i<3;i++)b.box(-.3+i*.32,1.2,-.1,.26,.2,.5,[C.wine,C.blue,C.warm][i],.06);
        for(const k of [-1,1])b.lathe(k*1.95,1.1,-.5,[[.1,0],[.05,.06],[.05,2.1],[.1,2.2],[0,2.3]],8,C.gold);b.box(0,3.0,-.5,4.2,.86,.14,C.bronze,.03);b.box(0,3.0,-.42,3.95,.68,.02,P.black,0);b.box(0,3.0,-.405,3.86,.6,.02,paint(0xffd79a,K.flap,.5,1.6),0);},.54);s.lamp([-4.7,2.6,4.2],6,6,.5);
    // Finishing bench: the same drives as anywhere, polished until they are not.
    b.at(5.3,0,1.7,()=>{b.box(0,.46,0,3.7,.92,1.2,C.deep,.05);b.box(0,.97,0,3.9,.10,1.4,C.pale,.02);b.box(0,.86,.62,3.7,.06,.04,C.gold,0);b.at(-.55,1.62,0,()=>b.at(0,0,0,()=>{b.lathe(0,-.95,0,[[0,0],[.24,.02],[.28,.12],[.28,.5],[.48,.62],[.50,1.25],[.38,1.38],[.36,1.55],[.56,1.98],[.5,2.0],[.28,1.5],[0,1.48]],26,C.pale);for(const y of [-.35,.28])b.lathe(0,y,0,[[.5,0],[.54,.04],[.5,.08]],26,C.gold);},0,0,-PI/2));for(const k of [-1,.1])b.box(-.55+k*.7,1.12,0,.16,.3,.9,C.gold,.02);b.lathe(1.35,1.02,.1,[[.28,0],[.28,.1],[.1,.18],[.1,.5],[.2,.6],[.2,.75],[0,.78]],14,C.bronze);
        b.at(0,0,-1.4,()=>{b.box(0,1.75,0,4.2,3.5,.22,{...P.oak},.03);for(let i=0;i<4;i++)for(let j=0;j<2;j++){b.box(-1.5+i,1.5+j*.98,.14,.88,.82,.06,C.gold,.02);b.box(-1.5+i,1.5+j*.98,.18,.76,.70,.04,C.dark,0);b.box(-1.5+i,1.5+j*.98,.30,[.5,.3,.56][(i+j)%3],.40,.2,[C.blue,C.pale,C.bronze][(i+j*2)%3],.08);}b.box(0,3.55,.05,4.5,.16,.5,C.gold,.02);b.box(0,4.02,0,3.6,.72,.16,C.pale,.04);b.at(-span('ATELIER',.44)/2-.25,3.82,.12,()=>lettering(b,'ATELIER',0,0,0,.44,C.deep,.06,.3,.08));});},-.58);s.lamp([5.0,2.8,3.7],6,6,.5);
    archipelago(s,L,{near:false});yield;
    s.cool([0,9,-10],70,24,4);s.cool([0,8,4],24,13,3);s.cool([0,5,-30],40,14,3);
    for(let i=0;i<5;i++)s.beam.sheet(1,6,(u,v)=>[-8.2+v*8.5,4.4-4.4*v,1.6-i*5.6+(u-.5)*3+v*1.4,paint(0xffd9a0,0,.16*(1-v)+.02)],P.black);
    for(let i=0;i<34;i++)glow.drift(r(-6,6),r(.4,6),r(-20,7),r(.012,.022),0xffe0ac,.45,r(.04,.11),r(2,4),.6);
    for(const [i,z] of [-.4,-11.6].entries())soft.sheet(6,12,(u,v)=>[(u-.5)*1.7,9.9-2.5*v,z+.08*sin(u*8),cloth(i?0x7c2f38:0xd6a84f,.35*v)],cloth(0x3f6b8e),true);
    s.walk=[visit(-1.8,8.6,-2.0,-.6,1,-1,-.4),onward(visit(-3.4,-26,-3.2,-13.8,1,2,-1.5),visit(-3.2,-13.8,-1.9,-9.2,.9,18,1.5)),visit(3.9,-27,3.6,-6.0,1.1,-2,1.4),visit(2.4,8.6,2.6,-1.6,1,4,-2.4),visit(-5.2,-22,-5.0,-6.4,1.05,6,-1.5),
        ...still([[2.0,-11.2,-1.5],[2.4,-10.0,-1.8],[-5.8,-10.6,-1.4],[5.4,-14.6,1.5],[-1.9,-18.2,1.4]])];
    s.person('docker',-6.25,1.65,.5,'offer',{tag:'commodities',stance:'plant',dress:{coat:0x2f5575,vest:0xd6a84f}});yield;s.person('stock-traffic',-3.9,4.4,-2.6,'listen',{dress:{coat:0x7c2f38}});yield;
    s.person('crew',4.1,2.8,PI-.55,'wrench',{tag:'equipment',dress:{coat:0x3a5a78}});yield;s.person('drifter',1.7,1.9,2.8,'read',{dress:{coat:0x4c4a5c}});
    s.lanes({from:[-212,12,-115],to:[212,15,-115],speed:6,start:212,bank:.1});
    s.blob(-5.7,0,2.7,2.2,1.1,.55,.54);s.blob(5.3,0,1.6,2.2,1.3,.55,-.56);for(const z of [-3.6,-10.6,-17.6])s.blob(0,0,z,1.05,1.05,.5);
    s.mark('commodities',[-5.4,4.1,2.4]);s.mark('equipment',[4.9,4.8,.9]);
    return yield* s.open({eye:[0,3.2,11.2],aim:[0,3.5,-6],fov:72,level:L,wet:.66,volume:[[-9.6,0,-34],[9.6,11,10]],cell:.72,ambient:[.02,.24],bounce:.5,gain:.95,haze:.0014,sunAt:[0,3,-8],sunHalf:24,sunDepth:110});
}
