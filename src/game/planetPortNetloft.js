// Netloft Workshop. A town strung through one long hexagonal truss across a
// dust crater. Homes and shops hang from it; the nets catch what falls.
import {Stage,still} from './planetPortStage.js';
import {A} from './opusHelixKit.js';
import {P,span,seal} from './opusHelixProps.js';
import {visit,onward} from './helixMotion.js';
import {lettering,M,G,K,TAU,mix,cloth,disc,strut,truss,rail,paint,donut,drum,ridge,poly,slab,polyFloor} from './planetPortKit.js';

const {sin,cos,PI,abs,max,floor}=Math;
const C={ivory:M(0xe6d8bc,.35,.55),pale:M(0xf2e8d2,.35,.35),orange:M(0xc4703a,.3,.7),rust:M(0x8d4f30,.26,.7),grey:M(0x5e5a55,.4,.5),coal:M(0x2c2a2a,.3,.4),steel:M(0x8b8880,.5,.5),net:paint(0xd8b98a,K.cloth,.1),netO:paint(0xc4703a,K.cloth,.1),netD:paint(0x6a5a49,K.cloth,.1),
    lamp:G(0xffc27a,2),glass:G(0xffd49a,1.25),red:G(0xff5a34,2.4,A.beacon),teal:M(0x3f8d8c,.35,.5),blue:M(0x4b6f86,.35,.5),deck:paint(0x9b8d78,K.deck,.42,0,0,1.6),plank:paint(0x8a6a4a,K.wood,.3)};
const GOODS=[C.orange,C.teal,C.ivory,C.blue,C.rust,C.steel];
const web=(b,fn,nu,nv,r,p,sub=2)=>{for(let i=0;i<=nu;i++)b.tube(Array.from({length:nv*sub+1},(_,j)=>fn(i/nu,j/(nv*sub))),r,4,p);for(let j=0;j<=nv;j++)b.tube(Array.from({length:nu*sub+1},(_,i)=>fn(i/(nu*sub),j/nv)),r,4,p);};
// A lift net pulled to a hook, full of parcels.
function bundle(b,x,y,z,s=1,rope=3,k=0){
    b.at(x,y,z,()=>{const q=(a,v)=>{const w=v<.55?sin(v/.55*PI/2):Math.pow(max(0,1-(v-.55)/.45),.8);return [sin(a)*1.05*s*w,(-1.0+2.5*v*v+.5*v)*s,cos(a)*1.05*s*w];};
        web(b,(u,v)=>q(u*TAU,v),10,7,.028*s,C.net,1);b.rod([0,2*s,0],[0,2*s+rope,0],.035,C.coal,5);b.lathe(0,2*s-.12,0,[[0,0],[.13,.04],[.13,.2],[0,.26]],8,C.orange);
        for(let i=0;i<9;i++){const a=i*2.4+k,w=.52*s*(i%3?.9:.3);b.at(sin(a)*w,(-.55+.32*floor(i/3))*s,cos(a)*w,()=>i%4===1?b.lathe(0,-.2*s,0,[[0,0],[.24*s,0],[.24*s,.5*s],[0,.5*s]],10,GOODS[(i+k)%6]):b.box(0,0,0,.55*s,.45*s,.5*s,GOODS[(i+k)%6],.04),a,.2,.15);}});
}
// The rail and every trolley use the same pair of straight runs and
// semicircular returns. The hoist remains on the rail through each bend.
function parcelLine(s,{across,y,z,half,count,period}){
    const b=s.b,r=1.9,run=2*half,leg=run+PI*r;
    const at=(d,out)=>{
        const side=d<leg?1:-1,u=d%leg,a=max(0,u-run)/r;
        const along=side*(u<run?u-half:half+r*sin(a)),lateral=side*r*cos(a);
        out[0]=across?along:lateral;out[1]=y;out[2]=z+(across?lateral:along);
        return out;
    };
    b.ghost(()=>{
        const path=[];
        for(const start of [0,leg])for(let i=0;i<=12;i++)path.push(at(start+run+PI*r*i/12,[]));
        path.push(path[0]);b.tube(path,.075,6,C.coal);
        for(const side of [-1,1]){
            const x=across?side*half:0,k=across?z:z+side*half;
            b.lathe(x,y-.07,k,[[0,0],[r-.1,0],[r-.1,.14],[0,.14]],22,C.orange);
            b.rod([x,y,k],[x,across?21.4:10.7,k],.10,C.steel,6);
        }
        // Cross members transfer the hoist load to the structural trusses.
        if(across)for(const x of [-half,half])b.rod([x,21.4,-5],[x,21.4,-16.5],.15,C.ivory,6);
        else b.rod([0,10.6,1.3],[0,10.6,-18.8],.15,C.ivory,6);
    });
    const pos=[],cars=Array.from({length:count},(_,i)=>{
        const scale=across?1.31-i*.15:1.12-.10*(i%2),drop=across?5.0:4.85;
        return s.prop(q=>{
            bundle(q,0,-drop,0,scale,drop-2*scale,i*2+(across?0:1));
            q.box(0,0,0,.32,.32,.32,C.orange,.04);
        },{name:'parcel-hoist'});
    });
    s.every(t=>{
        for(let i=0;i<count;i++){
            const car=cars[i];at(((t/period+i/count)%1)*2*leg,pos);
            car.position.fromArray(pos);car.rotation.set(.03*sin(t*.8+i),i+.22*sin(t*.3+i),.03*sin(t*.9+i));
        }
    });
}
// A hanging workshop: portholes, a skirt light, and a hatch.
function pod(b,glow,x,y,z,R,h,p,{cable=6,lit=C.glass,band=C.orange}={}){
    b.at(x,y,z,()=>{b.lathe(0,0,0,[[0,0],[R*.35,.02*h],[R*.8,.10*h],[R,.24*h],[R,.74*h],[R*.86,.86*h],[R*.42,.96*h],[R*.3,h],[0,h]],22,p);
        for(const k of [.24,.74])b.lathe(0,k*h,0,[[R,-.1],[R*1.07,-.06],[R*1.07,.08],[R,.12]],22,band);b.lathe(0,.38*h,0,[[R*1.005,0],[R*1.02,.02],[R*1.02,.24*h],[R*1.005,.25*h]],22,lit);
        for(let i=0;i<11;i++){const a=i*TAU/11;b.at(sin(a)*R*1.03,.5*h,cos(a)*R*1.03,()=>b.box(0,0,0,.16*R,.27*h,.12,p,0),a);}
        b.lathe(0,.06*h,0,[[R*.62,0],[R*.7,.06]],20,C.lamp);b.lathe(0,h,0,[[R*.2,0],[R*.2,.5],[0,.6]],10,C.coal);for(let i=0;i<3;i++){const a=i*TAU/3+.4;b.rod([sin(a)*R*.7,.88*h,cos(a)*R*.7],[sin(a)*R*.2,h+cable,cos(a)*R*.2],.07,C.coal,5);}});
    glow.add(x,y+.5*h,z,R*2.2,0xffb666,.14);
}
const HEX=(R,cy)=>Array.from({length:6},(_,i)=>{const a=i*PI/3+PI/6;return [sin(a)*R,cy+cos(a)*R];});
// Vertices: 0 upper right, then clockwise as seen from the deck.
function hexSpan(b,pts,z0,n,bay,p,{w=.8,fine=0,open=[],cross=3}={}){
    b.ghost(()=>{for(let i=0;i<=n;i++){const z=z0-i*bay;for(let k=0;k<6;k++){const a=pts[k],c=pts[(k+1)%6];
        if(i<fine)truss(b,[...a,z],[...c,z],w*1.5,w*1.7,p,{bay:w*2.4,chord:w*.17});else strut(b,[...a,z],[...c,z],w,p);
        if(i<n){strut(b,[...a,z],[...a,z-bay],w*.9,p);if(i<cross&&!open.includes(k)){strut(b,[...a,z],[...c,z-bay],w*.42,p);strut(b,[...c,z],[...a,z-bay],w*.42,p);}}
        b.at(a[0],a[1],z,()=>b.box(0,0,0,w*1.9,w*1.9,w*1.9,C.orange,w*.3),0,0,PI/6);}}});
}
function crater(s,level){
    const {b,glow}=s;b.ghost(()=>{
        const A1=M(0xa46f49,.08,.1),A2=M(0x86573b,.08,.1);ridge(b,{from:-1.9,to:1.9,near:330,deep:120,base:level-6,h:78-level*.55,seg:84,rows:6,p:A1,p2:A2,seed:11,steps:9,rough:.22});ridge(b,{from:-1.9,to:-.55,near:190,deep:60,base:level-6,h:52,seg:40,rows:5,p:A2,p2:A1,seed:5,steps:8});ridge(b,{from:.7,to:1.9,near:210,deep:60,base:level-6,h:44,seg:40,rows:5,p:A1,p2:A2,seed:8,steps:8});
    });
}
export function* concourse(params){
    const s=new Stage(params,7201),{b,t,deck,glow,r,soft}=s,PAD=[.6,-3.6],R=17.5,CY=6.2,H=HEX(R,CY),L=-34;
    // The deck is a tray in the truss, cut at the sides so the drop shows.
    const outline=[[-11.8,24],[11.8,24],[11.8,9],[14.2,5.5],[14.2,-9.5],[11.4,-14.5],[-6.6,-14.5],[-8.6,-11.5],[-8.6,-4.2],[-11.8,-1.6]];polyFloor(deck,0,0,0,outline,C.deck);slab(b,0,-.03,0,outline,.7,C.rust,C.orange);
    hexSpan(b,H,18,2,11.5,C.ivory,{w:.86,fine:3,open:[2]});hexSpan(b,H,-5-11.5+.0,9,13,C.ivory,{w:.95,open:[2]});
    for(let i=0;i<6;i++)b.at(0,0,20-i*6.6,()=>{b.box(0,-1.1,0,24,.8,.5,C.ivory,.04);});for(const k of [-1,1])for(const z of [18,6.5,-5])strut(b,[k*11.6,-.6,z],[k*8.9,-8.8,z],.42,C.ivory);yield;
    crater(s,L);
    // A second crossing far down the crater, with its own lit pods.
    b.at(0,0,-170,()=>b.at(0,0,0,()=>{hexSpan(b,HEX(11,4),150,14,21,C.ivory,{w:1.2,open:[2]});for(let i=0;i<9;i++)pod(b,glow,-0+(i%2?4:-5),-13-((i*5)%7),120-i*28,4,8,i%3?C.ivory:C.orange,{cable:9});},PI/2-.16));
    b.ghost(()=>{for(const [x,z,R2] of [[-46,-120,.8],[58,-96,.8]])b.at(x,L,z,()=>{for(let i=0;i<4;i++){const a=i*PI/2+.5;strut(b,[sin(a)*13,0,cos(a)*13],[sin(a)*2.4,46,cos(a)*2.4],R2*1.4,C.ivory);strut(b,[sin(a)*9.3,16,cos(a)*9.3],[sin(a+PI/2)*9.3,16,cos(a+PI/2)*9.3],.8,C.ivory);strut(b,[sin(a)*5.8,31,cos(a)*5.8],[sin(a+PI/2)*5.8,31,cos(a+PI/2)*5.8],.8,C.ivory);}b.lathe(0,46,0,[[4,0],[5,1],[5,3],[3,4.5],[0,5]],14,C.orange);b.lathe(0,47.2,0,[[5.05,0],[5.05,1]],14,C.glass);});});
    // The far rim station that every span is tied to.
    b.at(0,0,-138,()=>{b.ghost(()=>{for(const k of [-1,1]){strut(b,[k*13,-30,0],[k*13,32,0],4,C.rust);b.box(k*13,33,0,6,3,6,C.ivory,.3);glow.add(k*13,36.5,0,3,0xff5a34,.7,3);}b.box(0,28,0,24,2.4,4,C.ivory,.2);b.box(0,24.4,.4,20,1.2,3,C.glass,0);});});
    // Workshops hanging in the vault; the biggest is the crew loft.
    pod(b,glow,-11.4,8.2,-9,3.0,5.6,C.orange,{cable:7});pod(b,glow,-9.8,12.2,-24,3.1,5.4,C.ivory,{cable:3});pod(b,glow,-12.4,5.6,-33,2.9,5.6,C.orange,{cable:9});pod(b,glow,11.6,12.2,-30,3.1,5.4,C.orange,{cable:3});pod(b,glow,13.0,4.8,-47,3.6,6,C.ivory,{cable:9});pod(b,glow,-11,11,-52,3.4,5.6,C.ivory,{cable:4});
    b.at(13.2,0,-3.6,()=>{pod(b,glow,.6,3.5,0,3.9,6.6,C.ivory,{cable:7});b.box(-2.0,3.65,1.5,3.0,.16,2.4,C.plank,.02);for(const e of [.4,2.6])b.rod([-3.4,3.7,e],[-3.4,8.6,e],.04,C.coal,4);
        for(let i=0;i<13;i++)b.box(-3.3+.0,.14+i*.27,6.4-i*.31,1.3,.07,.36,C.plank,.01);for(const e of [-.68,.68])b.rod([-3.3+e,.1,6.6],[-3.3+e,3.7,2.5],.055,C.ivory,6);for(let i=0;i<5;i++)b.rod([-3.98,.2+i*.8,6.4-i*.95],[-3.98,1.2+i*.8,6.4-i*.95],.03,C.orange,5);b.rod([-3.98,1.15,6.5],[-3.98,4.6,2.5],.035,C.orange,5);
        b.at(-3.1,5.9,2.0,()=>{b.at(-span('CREWS',.72)/2,0,0,()=>lettering(b,'CREWS',0,0,0,.72,C.lamp,.07,.3,.1));},-.6);});
    s.lamp([9.7,5.2,0],20,12,.8);s.lamp([-9.6,7.6,-6],22,12,.8);
    // Trading loft on the port side, two trays of goods under slung nets.
    b.at(-10.2,0,5.4,()=>{b.box(-.3,1.2,-.4,3.6,2.4,6.2,C.rust,.08);b.box(-.3,2.5,-.4,4.2,.2,6.8,C.ivory,.04);for(const e of [-3.4,2.6])for(const k of [-1.9,1.5])b.rod([k,2.5,e],[k,8.8,e],.07,C.ivory,6);b.box(-.2,5.3,-.4,4,.16,6.6,C.plank,.03);
        for(let i=0;i<10;i++)b.box(-1.2+(i%2)*1.3,2.95+(i%3===2?.75:0),-3+floor(i/2)*1.25,1,.7,.95,GOODS[i%6],.05);for(let i=0;i<6;i++)b.lathe(-.9+(i%2)*1.1,5.4,-2.8+floor(i/2)*1.9,[[0,0],[.42,0],[.42,1],[.3,1.15],[0,1.15]],12,GOODS[(i*2+1)%6]);
        b.box(1.56,1.25,-.4,.08,1.5,5.2,C.coal,0);for(let i=0;i<4;i++)b.box(1.62,1.25,-2.4+i*1.35,.06,1.1,1.0,i%2?C.glass:C.lamp,0);
        b.at(1.9,7.6,.4,()=>{b.box(0,0,0,4.4,1.5,.2,C.orange,.05);b.at(-span('NETS',.95)/2,-.42,.17,()=>lettering(b,'NETS',0,0,0,.95,C.lamp,.09,.3,.1));},.22);},.18);
    web(t,(u,v)=>[mix(-15.4,-7.4,u),9.6-1.6*sin(v*PI)*(.4+.6*sin(u*PI)),mix(1,10.4,v)],9,10,.04,C.net);
    s.lamp([-7.6,2.7,5.6],18,9,.7);
    // Catch nets under the edge, holding a week of dropped cargo.
    const catcher=(x0,x1,z0,z1,y,p)=>{const f=(u,v)=>[mix(x0,x1,u),y-3.2*sin(u*PI)*sin(v*PI),mix(z0,z1,v)];web(b,f,14,12,.06,p);for(let i=0;i<7;i++){const u=.3+((i*37)%41)/100,v=.3+((i*23)%43)/100,q=f(u,v);b.at(q[0],q[1]+.5,q[2],()=>b.box(0,0,0,1.2,.9,1,GOODS[i%6],.06),i,.2,.2);}};
    b.ghost(()=>{catcher(-14.5,14.5,-15.6,-38,-1.4,C.net);catcher(-14.5,14.5,-42,-66,-2.4,C.netO);web(b,(u,v)=>[mix(-15.2,-8.9,u),-1.2-1.6*sin(u*PI),mix(-15,-2,v)],6,10,.05,C.netO);});
    // Slack nets drying down the starboard wall of the truss.
    b.ghost(()=>{web(b,(u,v)=>{const z=mix(17,8.6,u);return [16.6-3.6*v-1.1*sin(v*PI),12.5-9.4*v-1.2*sin(u*PI)*(1-v),z];},10,11,.045,C.netO);web(b,(u,v)=>[mix(-8.6,-5,u),20.9-3.0*sin(u*PI)-.5*sin(v*PI),mix(-6,-15,v)],8,8,.05,C.net);});yield;
    // Trolley line: parcels cross the vault on a loop of cable.
    parcelLine(s,{across:true,y:16.55,z:-10.9,half:4.15,count:3,period:68});
    // Tie the waiting loads to the next frame, outboard of both
    // wingtips even during the last few degrees of the launch turn.
    bundle(b,-9.6,8.2,-16.5,1.6,8.5,1);
    bundle(b,9.6,11.2,-16.5,1.3,6.1,3);
    // Pad: a hexagon of orange bars, hung from four cables.
    const [px,pz]=PAD,hex=poly(6,8.5);for(let i=0;i<6;i++){const a=hex[i],c=hex[(i+1)%6];b.rod([px+a[0]*.98,.03,pz+a[1]*.98],[px+c[0]*.98,.03,pz+c[1]*.98],.04,C.orange,4);t.quad([px+a[0],.008,pz+a[1]],[px+c[0],.008,pz+c[1]],[px+c[0]*.93,.008,pz+c[1]*.93],[px+a[0]*.93,.008,pz+a[1]*.93],C.orange,true);b.lathe(px+a[0],0,pz+a[1],[[.24,0],[.24,.06],[.1,.12],[0,.12]],8,C.lamp);}
    disc(t,px,.007,pz,3.7,C.pale,6,3.35);for(let i=0;i<6;i++)t.at(px,.008,pz,()=>t.box(0,0,5.6,.4,.008,1.8,C.pale,0),i*PI/3+PI/6);for(const [u,v] of [[-1.5,-1.9],[1.5,-1.9],[-1.5,1.9],[1.5,1.9]])b.box(px+u,.14,pz+v,.8,.28,1,C.orange,.05);
    rail(b,[[-6.4,-14.2],[-1.4,-14.2]],1,C.ivory,C.orange,1.6);rail(b,[[5.8,-14.2],[11.2,-14.2],[13.9,-9.4],[13.9,-7.8]],1,C.ivory,C.orange,1.6);rail(b,[[-8.3,-4.4],[-8.3,-11.4],[-6.6,-14.0]],1,C.ivory,C.orange,1.6);rail(b,[[11.5,20],[11.5,9.2],[13.9,5.6],[13.9,4.6]],1,C.ivory,C.orange,1.7);
    // The reject bins are the best-known shop in the crater.
    b.at(7.3,0,10.2,()=>{for(let i=0;i<2;i++)b.at(i*2.3-1.1,0,0,()=>{b.box(0,.1,0,2,.12,1.6,C.coal,.02);for(const [w,d,x,z] of [[2,.08,0,.78],[2,.08,0,-.78],[.08,1.6,.98,0],[.08,1.6,-.98,0]])b.box(x,.62,z,w,1.0,d,i?C.teal:C.orange,.02);for(let k=0;k<8;k++)b.at(-.6+(k%3)*.55,1.0+.2*floor(k/4),-.45+floor(k/3)*.4,()=>k%3?b.box(0,0,0,.5,.3,.42,GOODS[(k+i*2)%6],.03):donut(b,0,0,0,.26,.08,GOODS[(k+i)%6],12,5),k,.4,.3);});b.at(0,2.35,-.7,()=>{for(const k of [-1,1])b.rod([k*1.6,-2.3,0],[k*1.6,.4,0],.05,C.ivory,6);b.box(0,0,0,3.5,.8,.1,C.rust,.02);b.at(-span('REJECTS',.42)/2,-.2,.09,()=>lettering(b,'REJECTS',0,0,0,.42,C.lamp,.045,.3,.08));});},-.42);
    s.lamp([6.8,3,11.6],8,7,.6);
    b.at(-7.0,0,12.6,()=>{drum(b,0,.95,0,.8,1.5,C.netO,.3);for(const k of [-1,1]){b.at(0,.95,0,()=>b.at(sin(.3)*k*.85,0,cos(.3)*k*.85,()=>b.at(0,0,0,()=>b.lathe(0,-.05,0,[[0,0],[.95,0],[.95,.1],[0,.1]],22,C.plank),0,PI/2),.3));}},.5);
    for(const [x,z] of [[-9.6,14.5],[11,18]])bundle(b,x,1.05,z,1,0,x>0?2:4);
    for(const [x,y,z,w,d,sx] of [[-14.6,4.4,-12,3,9,1],[15.0,1.5,-14,3,8,-1]])soft.sheet(12,8,(u,v)=>[x+sx*(v-.5)*w,y+2.6-1.1*sin(u*PI)-v*.8,z-u*d,cloth(0xc4703a,.5*sin(u*PI))],cloth(0xc4703a),true);
    s.cool([0,13,-6],110,34,5);s.cool([-10,8,16],50,22,4);
    s.climate.streams(s.scene,[[[-9,17.6,-20],[-9,17.6,-140],7,5,.55,0xffc07a,2],[[9,17.6,-140],[9,17.6,-20],7,5,.55,0xff6a3a,2]],r);
    for(let i=0;i<40;i++)glow.drift(r(-16,16),r(-3,9),r(-34,14),r(.02,.04),0xffd9a4,.4,r(.05,.16),r(3,6),1);
    s.walk=[visit(-3.8,20,-4.9,10.9,1.1,-2,-1.4),onward(visit(-1.4,21,-4.6,6.4,1.1,1,-1.7),visit(-4.6,6.4,-7.0,2.9,1,18,-1.7)),visit(8.6,21,5.6,13.4,1,-1,2.7),visit(5,22,4.4,9.0,1.1,3,1.9),visit(-7.65,-11,-7.65,-5.2,1,6,-1.5),
        ...still([[10.6,-12.2,2.4],[9.6,-11.7,-1.9],[-5.2,-12.6,.7],[6.0,7.6,.3],[-9.2,1.2,.6],[7.6,4.6,2.7]])];
    s.person('crew',9.5,3.2,-2.2,'read',{tag:'ship',dress:{coat:0xc4703a}});yield;s.person('docker',-7.9,-.9,1.5,'marshal',{dress:{vest:0xc4703a}});yield;s.person('drifter',-1.6,8.8,-1.3,'carry',{dress:{coat:0x6d5a4c}});yield;
    s.lanes({from:[-205,31,-110],to:[205,32,-110],speed:9,start:165,bank:.1},{from:[198,26,-92],to:[-198,25,-105],speed:9,start:138,bank:-.12});
    s.mark('ship',[px,4.3,pz]);s.mark('bar',[11.2,10.4,-1.8]);s.mark('market',[-8,9.7,5]);s.mark('services',[7.2,3.6,9.9]);
    return yield* s.open({eye:[-.6,5.6,24.4],aim:[.2,4.7,-10],level:L,wet:.45,volume:[[-16,0,-18],[16,17,25]],cell:.9,ambient:[.01,.20],bounce:.45,sunAt:[0,3,-2],sunHalf:34,sunDepth:140,castFittings:true,gain:.86,haze:.0010,
        pad:{at:PAD,park:2.2,leave:[0,2.6,-72],lift:4.2,squat:.2,wash:0xe8c08c,power:.22}});
}
export function* bar(params){
    const s=new Stage(params,7301,{orb:[.24,.20,-1]}),{b,t,deck,glow,r,soft}=s,L=-26;
    // A sail loft: six posts, a canvas roof, and nothing at all behind you.
    const out=[[-5.6,6.6],[5.6,6.6],[5.6,-1.2],[3.1,-4.6],[-3.1,-4.6],[-5.6,-1.2]];polyFloor(deck,0,0,0,out,{...C.plank,...{}});slab(b,0,-.03,0,out,.4,C.rust,C.orange);t.ghost(()=>{for(let i=0;i<22;i++){const x=-5.25+i*.5,z=max(-4.5,-1.2-(5.6-abs(x))*1.36);t.box(x,.004,(6.6+z)/2,.022,.006,6.6-z,C.coal,0);}});
    const posts=[[-5.3,-1.1],[-2.95,-4.35],[2.95,-4.35],[5.3,-1.1],[5.3,5],[-5.3,5]];for(const [x,z] of posts){b.rod([x,0,z],[x*.93,3.35,z*.93],.085,C.ivory,8);b.lathe(x,0,z,[[.2,0],[.2,.08],[.1,.2]],10,C.orange);}
    for(let i=0;i<6;i++){const a=posts[i],c=posts[(i+1)%6];b.rod([a[0]*.93,3.35,a[1]*.93],[c[0]*.93,3.35,c[1]*.93],.07,C.ivory,7);b.rod([a[0]*.93,3.35,a[1]*.93],[0,5.7,.2],.06,C.ivory,6);if(i!==4){b.ghost(()=>{for(const y of [.42,.74,1.02])b.rod([a[0],y,a[1]],[c[0],y,c[1]],y>1?.035:.016,y>1?C.orange:C.net,5);});}
        const N=12;soft.sheet(N,7,(u,v)=>{const x=mix(a[0],c[0],u)*.95,z=mix(a[1],c[1],u)*.95,w=v,sag=.34*sin(v*PI)+.14*sin(u*PI)*(1-v);return [x*(1-w)*1.05,3.42+(5.7-3.42)*w-sag,z*(1-w)*1.05+.2*w,cloth(i%2?0xe6d3ae:0xc97a43,.12*sin(v*PI))];},cloth(0xe6d3ae),true);}
    b.rod([0,5.6,.2],[0,9,.2],.07,C.coal,6);b.lathe(0,5.4,.2,[[0,0],[.3,.06],[.34,.2],[.2,.5],[0,.55]],12,C.orange);yield;
    // One round net on a hoop is the table, and everybody works on it.
    const HX=0,HZ=-.35,HR=1.2;b.at(HX,.76,HZ,()=>{donut(b,0,0,0,HR,.045,C.ivory,34,7);b.lathe(0,-.05,0,[[0,0],[HR-.02,.02],[HR-.02,.035],[0,.03]],30,paint(0x7a4b2e,K.leather,.35));web(b,(u,v)=>{const a=u*TAU,q=HR*(.08+.92*v);return [sin(a)*q,.022,cos(a)*q];},18,6,.011,C.net,3);for(let i=0;i<3;i++){const a=i*TAU/3+.5;b.rod([sin(a)*HR*.86,0,cos(a)*HR*.86],[-sin(a)*HR*.5,-.76,-cos(a)*HR*.5],.035,C.ivory,6);}
        b.ghost(()=>{for(const [x,z] of [[.55,.45],[-.6,.35],[.3,-.65],[-.5,-.5]])b.lathe(x,.03,z,[[0,0],[.045,0],[.05,.1],[.042,.1],[.04,.03],[0,.03]],10,C.pale);b.lathe(0,.03,0,[[0,0],[.1,0],[.12,.1],[.07,.2],[.05,.26],[.07,.27],[0,.29]],12,C.teal);drum(b,.62,.08,-.1,.06,.14,C.netO,.5);});});
    b.ghost(()=>{b.rod([0,5.4,.2],[0,2.75,HZ],.015,C.coal,4);b.lathe(0,2.45,HZ,[[.44,0],[.46,.03],[.16,.26],[.1,.34],[0,.34]],18,C.orange);b.lathe(0,2.445,HZ,[[.41,0],[0,.02]],18,C.lamp);});s.lamp([0,2.3,HZ],4.6,6,.4);glow.add(0,2.38,HZ,1.1,0xffb666,.4);
    // Slung seats round it.
    const seats=[[1.95,-.1,-PI/2],[-1.95,-.35,PI/2],[-1.05,-2.0,.5],[1.1,-1.95,-.52]];for(const [x,z] of seats){b.lathe(x,0,z,[[.24,0],[.24,.03],[.05,.06],[.05,.36],[.2,.40]],12,C.coal);b.lathe(x,.40,z,[[.24,0],[.29,.03],[.28,.08],[0,.09]],16,C.orange);}
    // Mission slate, hung by its corners.
    b.at(-3.7,0,-1.5,()=>{b.at(0,2.05,0,()=>{b.box(0,0,0,2.3,1.35,.07,C.rust,.03);b.box(0,0,.04,2.12,1.17,.02,P.black,0);b.box(0,0,.055,2.04,1.09,.01,paint(0xffd29a,K.flap,.5,1.55),0);for(const k of [-1,1])b.rod([k*1.0,.66,0],[k*.9,1.5,0],.015,C.net,4);});},.62);s.lamp([-3.0,2.6,-.7],1.2,2.6,.3);
    b.at(3.75,0,-1.55,()=>{b.box(0,.46,0,1.7,.92,.62,C.orange,.05);b.box(0,.95,0,1.85,.07,.76,C.plank,.02);b.box(-.1,1.28,-.12,1.1,.58,.35,C.ivory,.06);b.box(-.3,1.30,.07,.52,.38,.02,paint(0x9fdcd0,K.screen,.5,1.4,0,.3),0);for(let i=0;i<3;i++)b.at(.22,1.16+i*.13,.06,()=>b.at(0,0,0,()=>b.lathe(0,0,0,[[.045,0],[.04,.04],[0,.04]],8,i===1?C.orange:C.coal),0,PI/2));b.ghost(()=>{b.rod([.35,1.55,-.15],[.5,3.0,-.25],.012,C.steel,4);b.ball(.5,3.02,-.25,.04,.04,.04,C.lamp,6);b.tube([[.6,1,.15],[.72,1.2,.2],[.66,1.38,.22]],.014,5,C.steel);b.ball(.66,1.4,.22,.05,.045,.045,C.coal,7);});},-.62);s.lamp([3.3,1.9,-.7],1.2,2.8,.3);
    // Net lockers and hammocks at the open edges.
    b.at(-4.75,0,2.0,()=>{for(let i=0;i<3;i++)b.box(-.1,.32+i*.62,0,.75,.55,2.1-.3*i,[C.rust,C.teal,C.ivory][i],.05);b.ghost(()=>{for(let i=0;i<4;i++)donut(b,.05,2.0+.08*i,-.3+.2*i,.28,.05,[C.netO,C.net][i%2],16,6);});},.04);
    soft.sheet(16,6,(u,v)=>{const z=mix(4.6,-.6,u);return [4.75+(v-.5)*.9*(.35+sin(u*PI)*.8),2.35-1.35*sin(u*PI)+.34*(2*v-1)*(2*v-1),z,cloth(0x4f8f8c,.10*sin(u*PI))];},cloth(0x4f8f8c),true);b.ghost(()=>{for(const [z,y] of [[4.9,2.5],[-1.05,2.6]])b.rod([5.1,y,z],[4.75,2.33,z<0?-.6:4.6],.02,C.net,4);});
    b.ghost(()=>web(b,(u,v)=>[mix(-5.2,-3,u),3.3-1.5*v*(1-.4*u)-.2*sin(u*PI),mix(-1.05,-4.3,u)+.05],8,6,.012,C.net));
    b.at(0,3.12,-4.12,()=>seal(b,0,0,0,.40,'trade'));s.lamp([0,3.2,-3.4],1.1,2.2,.3);
    // Outside hang the neighbours, one long span, and the crater.
    b.ghost(()=>{hexSpan(b,HEX(15,2),-34,9,16,C.ivory,{w:1.0,open:[2,3]});});b.at(0,0,-34,()=>{});
    pod(b,glow,-10.5,-1.6,-19,3.2,5.6,C.orange,{cable:14});pod(b,glow,8.6,-5.4,-23,3.2,5.6,C.ivory,{cable:18});pod(b,glow,15.4,1.4,-31,3.6,6,C.orange,{cable:10});pod(b,glow,-19,-7,-40,4,7,C.ivory,{cable:18});bundle(b,2.6,-1.4,-17,1.5,14,2);
    crater(s,L);yield;
    s.cool([0,3,-4],8,8,1.2);s.cool([0,2.6,5],3.5,6,1);
    const spots=[{x:1.95,z:-.1,yaw:-PI/2,stance:'sit',job:'mug',table:.80},{x:-1.95,z:-.35,yaw:PI/2,stance:'sit',job:'talk',table:.80},{x:-1.05,z:-2.0,yaw:.5,stance:'sit',job:'listen',table:.80},{x:1.1,z:-1.95,yaw:-.52,stance:'sit',job:'sip',table:.80},{x:-2.75,z:-.5,yaw:-2.5,job:'read'},{x:1.9,z:-3.6,yaw:-.5,stance:'plant',job:'listen'},{x:-3.4,z:1.4,yaw:1.6,stance:'plant',job:'mug'},{x:2.9,z:1.6,yaw:-2.0,job:'talk'}];
    s.person('lane-patron',3.25,-.75,PI-.62,'work',{tag:'message',bench:1.04,dress:{coat:0xc4703a}});yield;
    const rin=yield* s.company(spots);
    s.lanes({from:[-156,20,-70],to:[156,24,-76],speed:6,start:136,bank:.1},{from:[205,29,-110],to:[-205,28,-100],speed:7,start:175,bank:-.12});
    s.climate.streams(s.scene,[[[-15,10,-34],[-15,10,-170],6,5,.6,0xffc07a,2]],r);
    s.blob(HX,0,HZ,1.4,1.4,.55);s.mark('missions',[-3.6,2.95,-1.4]);s.mark('guilds',[0,3.65,-4]);s.mark('message',[3.6,2.0,-1.5]);
    return yield* s.open({rin,eye:[.05,2.05,6.3],aim:[0,1.72,-2],fov:62,level:L,wet:.3,volume:[[-6,0,-5],[6,5.8,6.6]],cell:.30,ambient:[.02,.34],bounce:.5,sunAt:[0,1.4,0],sunHalf:11,sunDepth:70,gain:.9,haze:.0010});
}
export function* market(params){
    const s=new Stage(params,7401,{sun:[-.62,.50,-.36],orb:[-.36,.22,-1]}),{b,t,deck,glow,r}=s,L=-30;
    // The floor is a horseshoe. Everything heavy moves through the open well.
    const wx=4.1,w0=-1.6,w1=-15.5;for(const [x0,x1,z0,z1] of [[-12.5,12.5,10,w0],[-12.5,-wx,w0,w1],[wx,12.5,w0,w1],[-12.5,12.5,w1,-19]]){deck.quad([x0,0,z0],[x1,0,z0],[x1,0,z1],[x0,0,z1],C.deck);b.box((x0+x1)/2,-.4,(z0+z1)/2,x1-x0,.7,z0-z1,C.rust,.02);}
    b.ghost(()=>rail(b,[[-wx,w1],[-wx,w0],[-1.4,w0]],1.02,C.ivory,C.orange,1.4));b.ghost(()=>rail(b,[[1.4,w0],[wx,w0],[wx,w1]],1.02,C.ivory,C.orange,1.4));b.box(0,.01,w0-.0,2.9,.05,.24,C.orange,.01);
    b.ghost(()=>{web(b,(u,v)=>[mix(-wx,wx,u),-1.1-2.0*sin(u*PI)*sin(v*PI),mix(w0-.2,w1+.2,v)],12,16,.035,C.netO);for(let i=0;i<8;i++){const u=.3+((i*29)%41)/100,v=.24+((i*17)%53)/100;b.at(mix(-wx,wx,u),-.75-2*sin(u*PI)*sin(v*PI),mix(w0,w1,v),()=>b.box(0,0,0,.9,.7,.8,GOODS[i%6],.05),i,.2,.2);}});
    // Rafters: a hexagonal hall, its far face open to the crater.
    const H=[[-13,4.6],[-7.6,10.6],[7.6,10.6],[13,4.6]];for(let i=0;i<5;i++){const z=8-i*6.7;b.ghost(()=>{for(let k=0;k<3;k++)truss(b,[...H[k],z],[...H[k+1],z],.62,.8,C.ivory,{bay:1.3,chord:.085});for(const k of [-1,1])strut(b,[k*13,4.6,z],[k*12.2,0,z],.55,C.ivory);if(i<4)for(const [x,y] of H)strut(b,[x,y,z],[x,y,z-6.7],.42,C.orange);});
        if(i<4){for(const k of [-1,1]){b.quad([k*13.2,4.6,z],[k*13.2,4.6,z-6.7],[k*7.7,10.9,z-6.7],[k*7.7,10.9,z],i%2?C.ivory:C.pale,k<0);b.solid(k*10.4,8,z-3.3,2.6,.6,3.3);b.box(k*13.1,2.3,z-3.35,.24,4.6,6.6,i%2?C.rust:C.orange,.03);b.box(k*12.93,2.9,z-3.35,.06,1.5,4.2,C.glass,0);}
            if(i!==1){b.quad([-7.6,10.9,z],[7.6,10.9,z],[7.6,10.9,z-6.7],[-7.6,10.9,z-6.7],C.ivory);b.solid(0,11.2,z-3.3,7.6,.4,3.3);}}}
    yield;
    // Gallery loft: lockers and small workshops above the far end of the well.
    for(const k of [-1,1]){b.box(k*9.0,4.0,-9.6,7.0,.26,13.4,C.plank,.03);b.box(k*5.5,4.0,-9.6,.14,.4,13.5,C.orange,.02);b.ghost(()=>rail(b,[[k*5.6,-3,4.13],[k*5.6,-16.2,4.13]],1,C.ivory,C.orange,1.5));for(const z of [-3.2,-9.6,-16])b.rod([k*5.7,0,z],[k*5.7,4,z],.11,C.ivory,8);
        for(let i=0;i<4;i++){const z=-4.4-i*3.3;b.at(k*10.6,4.13,z,()=>{b.box(0,1.2,0,2.4,2.4,3.0,[C.orange,C.teal,C.ivory,C.rust][(i+(k>0?1:0))%4],.06);b.box(-k*1.22,1.35,0,.05,1.0,1.9,C.glass,0);b.box(-k*1.3,2.25,0,.5,.1,2.6,C.pale,.02);},0);}
        s.lamp([k*7.4,6.3,-7],9,8,.6);s.lamp([k*7.6,3.0,-9],8,7,.6);for(let i=0;i<4;i++){b.ghost(()=>{b.rod([k*7.6,3.88,-4-i*3.6],[k*7.6,3.2,-4-i*3.6],.014,C.coal,4);b.lathe(k*7.6,2.98,-4-i*3.6,[[.26,0],[.28,.03],[.08,.22],[0,.24]],12,C.orange);b.lathe(k*7.6,2.975,-4-i*3.6,[[.23,0],[0,.02]],12,C.lamp);});glow.add(k*7.6,2.9,-4-i*3.6,.8,0xffb666,.35);}
        for(let i=0;i<5;i++){const z=-4.3-i*2.6;b.at(k*11.4,0,z,()=>{b.box(0,1.5,0,1.7,.08,2.3,C.ivory,.01);b.box(0,2.7,0,1.7,.08,2.3,C.ivory,.01);b.box(0,.3,0,1.7,.6,2.3,C.rust,.03);for(let j=0;j<6;j++)b.box(-k*.3,.95+floor(j/2)*1.12-(j>3?.0:0),(j%2-.5)*1.1,.9,.68,.92,GOODS[(i*2+j)%6],.05);});}}
    parcelLine(s,{across:false,y:9.2,z:-9.2,half:6.1,count:4,period:58});
    // Net counter, front left. A bale scale hangs over it.
    b.at(-6.0,0,1.7,()=>{b.box(0,.48,0,4.3,.96,1.15,C.rust,.05);b.box(0,1.0,0,4.6,.09,1.4,C.plank,.02);b.ghost(()=>web(b,(u,v)=>[mix(-2,2,u),.92-.78*v,.62+.03*sin(u*20)],16,5,.014,C.net,1));for(let i=0;i<3;i++)drum(b,-1.6+i*.52,1.28,-.1,.22,.42,[C.netO,C.net,C.netD][i],PI/2);b.lathe(1.55,1.05,0,[[0,0],[.3,0],[.34,.2],[.3,.22],[.28,.05],[0,.05]],16,C.steel);
        b.ghost(()=>{for(const k of [-1,1])b.rod([k*2.15,0,-.7],[k*2.15,3.6,-.7],.07,C.ivory,7);b.rod([-2.2,3.6,-.7],[2.2,3.6,-.7],.07,C.ivory,7);});b.box(0,3.02,-.66,3.9,.86,.12,C.coal,.02);b.box(0,3.02,-.585,3.72,.68,.02,paint(0xffd29a,K.flap,.5,1.6),0);
        b.ghost(()=>{const f=(u,v)=>[mix(-2.1,2.1,u),3.65+.9*v-.3*sin(u*PI)*v,-.6+1.9*v];web(b,f,10,5,.018,C.netO,1);});},.50);bundle(b,-10.6,1.05,.8,1.05,3,1);bundle(b,-11,1.0,4.4,.9,0,3);
    s.lamp([-5,2.6,3],7,6,.5);
    // Fitting frame, front right: a drive hangs in slings while it is mended.
    b.at(6.4,0,.9,()=>{b.ghost(()=>{for(const k of [-1,1]){strut(b,[k*2.2,0,.8],[k*1.8,4.1,0],.22,C.ivory);strut(b,[k*2.2,0,-.8],[k*1.8,4.1,0],.22,C.ivory);}strut(b,[-2,4.1,0],[2,4.1,0],.3,C.orange);for(const k of [-.8,.7])b.rod([k,4,0],[k,2.45,0],.04,C.coal,5);});
        b.at(0,1.75,0,()=>{b.at(0,0,0,()=>b.lathe(0,-1.35,0,[[0,0],[.3,.03],[.36,.15],[.36,.6],[.62,.75],[.66,1.5],[.5,1.7],[.5,1.95],[.8,2.65],[.72,2.68],[.4,2.0],[0,1.98]],24,C.steel),0,0,-PI/2);for(const k of [-.8,.7])b.at(k,0,0,()=>b.at(0,0,0,()=>donut(b,0,0,0,k<0?.42:.66,.06,C.netO,20,6),0,0,PI/2));for(let i=0;i<5;i++)b.box(-.25+i*.14,.62,.1,.06,.12,.5,C.orange,.01);});
        b.box(0,.42,-1.5,4.2,.84,.75,C.teal,.05);b.box(0,.88,-1.5,4.35,.08,.9,C.plank,.02);for(let i=0;i<5;i++)b.box(-1.6+i*.8,1.12,-1.5,.5,.4,.5,GOODS[(i+2)%6],.05);b.box(-.55,4.66,0,2.9,.7,.1,C.rust,.03);b.at(-.55-span('MENDING',.36)/2,4.49,.11,()=>lettering(b,'MENDING',0,0,0,.36,C.lamp,.045,.3,.08));},-.52);
    s.lamp([5.2,2.9,2.6],7,6,.5);
    crater(s,L);b.ghost(()=>{hexSpan(b,HEX(14,2),-40,7,18,C.ivory,{w:1.1,open:[2]});});pod(b,glow,-9,1,-34,3.4,6,C.orange,{cable:9});pod(b,glow,10,3.4,-42,3.4,6,C.ivory,{cable:8});pod(b,glow,3,-7,-50,3.6,6,C.orange,{cable:16});yield;
    s.cool([0,7,-14],60,20,3);s.cool([0,8,4],30,14,3);
    for(const x of [-5,1])s.beam.sheet(1,6,(u,v)=>[x+(u-.5)*3+v*6,10.8-10.8*v,-2-v*2,paint(0xffd9a0,0,.13*(1-v)+.02)],P.black);
    for(let i=0;i<36;i++)glow.drift(r(-9,9),r(.4,6),r(-14,7),r(.014,.026),0xffdca8,.45,r(.04,.12),r(2,4),.6);
    s.walk=[visit(-1.6,8.6,-1.7,.6,1,-1,.4),onward(visit(-8.4,-17,-8.6,-5,1.05,2,-1.5),visit(-8.6,-5,-7.4,-1.2,.95,17,-1.2)),visit(8.4,-17,8.5,-4.6,1.1,-2,1.5),visit(1.6,8.8,1.2,.2,1,4,-.3),visit(-6,-17.4,5.4,-17.2,1,6,.2),
        ...still([[-7.2,-9.4,.6],[7.0,-11.6,-1.5],[-7.0,-7.2,1.5,4.13],[7.0,-9,-1.5,4.13],[-6.6,-13.4,1.4,4.13]])];
    s.person('docker',-6.45,.5,.5,'offer',{tag:'commodities',stance:'plant',dress:{vest:0xc4703a}});yield;s.person('stock-traffic',-4.2,3.5,-2.7,'listen',{dress:{coat:0x5a6a6a}});yield;
    s.person('crew',5.3,2.2,PI-.5,'wrench',{tag:'equipment',dress:{coat:0xc4703a}});yield;s.person('drifter',2.5,2.6,-1.6,'read',{dress:{coat:0x6d5a4c}});
    s.lanes({from:[-214,22,-110],to:[214,25,-116],speed:7,start:210,bank:.1});
    s.blob(-6,0,1.7,2.5,1.2,.55,.5);s.blob(6.4,0,.9,2.3,1.8,.5,-.5);
    s.mark('commodities',[-5.8,4.0,1.4]);s.mark('equipment',[5.4,5.7,.6]);
    return yield* s.open({eye:[0,3.9,11.8],aim:[0,3.1,-5],fov:72,level:L,wet:.45,volume:[[-13,0,-19],[13,11.5,10]],cell:.66,ambient:[.02,.30],bounce:.5,gain:.94,haze:.0011,sunAt:[0,3,-5],sunHalf:22,sunDepth:90});
}
