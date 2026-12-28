// Boreal. A bore field on black ice: water is cut here, melted here and sold
// by the block. The town keeps low, on legs, and keeps its lamps on.
import {Stage,still} from './planetPortStage.js';
import {smooth,A} from './opusHelixKit.js';
import {P,span,seal,bottle,tumbler,pipe,gauge} from './opusHelixProps.js';
import {visit,onward} from './helixMotion.js';
import {barKeepsake} from './barKeepsakes.js';
import {lettering,M,G,K,TAU,mix,disc,strut,truss,rail,paint,donut,pallet,ridge,polyFloor,boulder} from './planetPortKit.js';

const {sin,cos,PI,abs,min,max,floor,sqrt}=Math;
const C={coal:M(0x20272c,.35,.4),iron:M(0x48525a,.4,.5),slate:M(0x35414a,.34,.45),steel:M(0x7d8b94,.6,.35),snow:paint(0xdfeaee,K.leather,.10,0,0,0),snow2:paint(0xb9cdd8,K.leather,.10,0,0,0),rust:M(0x8a4a2c,.26,.8),orange:M(0xd0702c,.38,.6),yellow:M(0xd8a03a,.4,.6),
    ice:paint(0x8fd0ea,K.metal,.96,.10),iceHot:paint(0x58c2f0,K.glow,.5,.85),iceDeep:paint(0x1f7fb8,K.glow,.5,.7),lamp:G(0xffb45a,2.2),warm:G(0xff9a3c,1.6),blue:G(0x8fe2ff,1.5),red:G(0xff4a30,2.6,A.beacon),deck:paint(0x606e78,K.deck,.5,0,0,1.5),plate:paint(0x4d5a63,K.deck,.62,0,0,.9)};
const wob=(x,z)=>.5*sin(x*.31+z*.17)+.3*sin(x*.13-z*.41+2)+.2*sin(x*.71+z*.63);
// Snow that has settled, slumped and refrozen on a roof.
const cap=(b,x,y,z,w,d,h=.5,ry=0)=>b.at(x,y,z,()=>b.ghost(()=>b.sheet(12,8,(u,v)=>{const p=1-Math.pow(abs(2*u-1),7),q=1-Math.pow(abs(2*v-1),7),k=sqrt(max(0,p*q));return [(u-.5)*w,k*h*(1+.35*wob(x*3+u*9,z*3+v*7))-.02-(1-k)*.18*h,(.5-v)*d];},C.snow)),ry);
// Ice faces: a jagged sheet with light behind it.
function iceWall(b,path,top,bottom,{rows=6,rough=.8,hot=.5}={}){
    const n=path.length-1;b.ghost(()=>b.sheet(n*3,rows,(u,v)=>{const q=u*n,i=min(n-1,floor(q)),f=q-i,x=mix(path[i][0],path[i+1][0],f),z=mix(path[i][1],path[i+1][1],f),k=v*(1-v)*4,j=sin(u*41+v*7)+.6*sin(u*97-v*13);
        const lit=v<.12?0:v<.5?hot*(v-.1)*2:hot*(1.15-v*.7);return [x+rough*k*j*.6,mix(top,bottom,v),z+rough*k*sin(u*57+v*11)*.5,paint([0x9fd6ea,0x62b9de,0x2f8fc4,0x1c6fa8][min(3,floor(v*4))],K.glow,.5,.18+lit)];},C.ice,true));
}
function derrick(b,glow,x,y,z,s=1,{ry=0,h=25}={}){
    b.at(x,y,z,()=>b.ghost(()=>{const B=4*s,T2=1.0*s,H=h*s,at=(k,e,f)=>[k*mix(B,T2,f),H*f+4*s,e*mix(B,T2,f)];
        for(const k of [-1,1])for(const e of [-1,1]){strut(b,at(k,e,0),at(k,e,1),.42*s,C.coal);strut(b,[k*B,0,e*B],at(k,e,0),.8*s,C.coal);}b.box(0,3.7*s,0,B*2.5,.7*s,B*2.5,C.iron,.05);cap(b,0,4.05*s,0,B*2.5,B*2.5,.4*s);
        for(let i=0;i<5;i++){const f=i/5,g=(i+1)/5;for(const [a,c] of [[[-1,1],[1,1]],[[1,1],[1,-1]],[[1,-1],[-1,-1]],[[-1,-1],[-1,1]]]){strut(b,at(...a,f),at(...c,g),.18*s,C.coal);strut(b,at(...c,f),at(...a,g),.18*s,C.coal);strut(b,at(...a,g),at(...c,g),.26*s,C.coal);}}
        b.box(0,H+4.6*s,0,3.4*s,1.1*s,3.0*s,C.orange,.1);cap(b,0,H+5.15*s,0,3.4*s,3*s,.5*s);b.box(B*.72,6.2*s,B*.4,3.0*s,3.4*s,3.4*s,C.slate,.1);b.box(B*.72,6.6*s,B*.4+1.74*s,2.2*s,1.2*s,.08,C.lamp,0);b.rod([0,H+4*s,0],[0,0,0],.14*s,C.steel,5);}),ry);
    glow.add(x,y+(h+6.2)*s,z,2.0*s,0xff4a30,.8,3);glow.add(x,y+6.6*s,z+3*s,3.4*s,0xffa04a,.16);
}
// A hut on legs, with its long window and its snow.
function hut(b,glow,x,y,z,w,h,d,ry,{p=C.slate,legs=2.4,win=true,lit=C.lamp,vent=true}={}){
    b.at(x,y,z,()=>{for(const k of [-1,1])for(const e of [-1,1]){b.box(k*w*.38,legs/2,e*d*.36,.5,legs,.5,C.coal,.04);b.box(k*w*.38,.12,e*d*.36,1.2,.24,1.2,C.iron,.03);}for(const k of [-1,1])strut(b,[k*w*.38,.3,d*.36],[k*w*.10,legs,d*.36],.2,C.coal);
        b.at(0,legs,0,()=>{b.box(0,h/2,0,w,h,d,p,min(.6,h*.16));b.box(0,.16,0,w+.3,.32,d+.3,C.iron,.05);b.box(0,h*.96,0,w*.94,.3,d*.94,C.coal,.06);cap(b,0,h+.08,0,w*1.0,d*1.0,.62);for(let i=1;i<w/2.2;i++)b.box(-w/2+i*2.2,h*.5,d/2+.03,.16,h*.8,.12,C.iron,0);
            if(win){b.box(0,h*.60,d/2+.05,w*.78,h*.26,.10,C.coal,.02);const n=max(2,floor(w/1.7));for(let i=0;i<n;i++)b.box((i-(n-1)/2)*w*.76/n,h*.60,d/2+.11,w*.76/n-.16,h*.19,.03,lit,0);}
            if(vent){b.lathe(w*.3,h,-d*.2,[[.34,0],[.34,1.5],[.5,1.6],[.5,1.9],[0,2]],10,C.iron);}for(let i=0;i<7;i++)b.lathe(-w*.44+i*w*.147,-.02-.0,d/2+.16,[[0,-.35-.3*abs(sin(i*2.3))],[.07,0]],5,C.ice);});},ry);
    glow.add(x+sin(ry)*(d/2+.6),y+legs+h*.6,z+cos(ry)*(d/2+.6),w*.55,0xffa850,.16);
}
function field(s,{shift=0,lead=1}={}){
    const {b,glow,r}=s;
    for(const [x,z,q,ry] of [[34,-52,1.05,.3],[47,-84,1.15,.6],[62,-122,1.3,.2],[80,-168,1.4,.5],[-52,-128,1.2,.4],[-84,-176,1.4,.1]])if(lead||z<-60){derrick(b,glow,x+shift,0,z,q,{ry});for(let i=0;i<4;i++)glow.drift(x+shift+4,8*q,z,r(1.6,3.0),0xb8ccd8,.20,r(4,8),r(5,8),2.4);}
    b.ghost(()=>{ridge(b,{from:-1.5,to:1.5,near:300,deep:90,base:-4,h:44,seg:70,rows:5,p:M(0x5c7386,.1,.1),p2:M(0xc2d5de,.1,.1),seed:9,rough:.6});ridge(b,{from:-1.5,to:.2,near:150,deep:40,base:-4,h:16,seg:44,rows:4,p:C.snow2,p2:C.snow,seed:2,rough:.5});
        // Trestle mains, wrapped and steaming, from every bore to the port.
        for(const [z,y] of [[-46,8]])for(let i=0;i<12;i++){const x=-66+i*11+shift;for(const k of [-1,1])strut(b,[x+k*1.9,-1,z],[x+k*.9,y-.4,z],.3,C.coal);b.box(x,y-.3,z,2.8,.35,2.8,C.coal,.03);if(i<11)for(const [k,p] of [[-.8,C.orange],[.8,C.steel]])b.rod([x,y+.4,z+k],[x+11,y+.4,z+k],.62,p,8);if(i<11)cap(b,x+5.5,y+.95,z,11,2.4,.35);}});
    for(const [x,z,w,ry] of [[-38,-62,11,.5],[-20,-84,14,.2],[12,-96,16,-.1],[-64,-88,12,.6]])hut(b,glow,x+shift,-.8,z,w,4.4,7,ry,{legs:3});
}
const snowfall=(s,n,[x0,x1],[y0,y1],[z0,z1],wind=1)=>{for(let i=0;i<(s.lite?n*.6:n);i++)s.glow.drift(s.r(x0,x1),s.r(y0,y1),s.r(z0,z1),-s.r(1.1,2.1),0xeaf6ff,.8,s.r(.08,.20),s.r(4,7),2.6*wind);};
export function* concourse(params){
    const s=new Stage(params,10201),{b,t,deck,glow,r,soft}=s,PAD=[3.8,-6.4];
    // The pad stands on one lip of a crevasse. The town is on the other.
    const lip=[[-4.6,25],[-5.6,12],[-6.8,3],[-9.2,-6],[-12.4,-15],[-15.6,-24],[-23,-44]],bank=[[-14.2,25],[-14.8,12],[-15.6,3],[-18.0,-6],[-21.6,-15],[-27,-26],[-36,-44]];
    polyFloor(deck,0,0,0,[[-4.6,25],[27,25],[27,-24],[-15.6,-24],[-12.4,-15],[-9.2,-6],[-6.8,3],[-5.6,12]],C.deck);
    iceWall(b,lip,-.05,-15,{hot:.6});iceWall(b,bank,.35,-15,{hot:1.15,rough:1.3});iceWall(b,[[-38,-44.4],[-22,-44.4]],-.2,-15,{hot:.9});b.ghost(()=>b.sheet(26,16,(u,v)=>{const x=mix(-1,-62,v),z=mix(26,-62,u),n=.5+.5*sin(x*.9+3*sin(z*.35))*cos(z*.6);return [x,-12.6-1.6*n,z,paint(n>.7?0x9fe4ff:n>.4?0x3f9fd4:0x15567f,K.glow,.5,.28+.5*n)];},C.iceHot,true));
    // Snowfield round both lips, cut back along the crack.
    b.ghost(()=>{b.sheet(18,14,(u,v)=>{const z=mix(25,-44,v),i=min(5,max(0,bank.findIndex((q,j)=>j<bank.length-1&&z<=q[1]&&z>=bank[j+1][1]))),f=(bank[i][1]-z)/(bank[i][1]-bank[i+1][1]),x=mix(bank[i][0],bank[i+1][0],f);return [mix(x,-90,u*u),.35+.8*u+.35*wob(u*30,z)*min(1,u*5),z];},C.snow,true);
        b.sheet(34,10,(u,v)=>{const x=mix(-95,95,u),z=mix(-44,-190,v);return [x,-.6+.8*wob(x*.5,z*.4)*min(1,v*3),z];},C.snow,true);b.sheet(26,6,(u,v)=>{const z=mix(-24.1,-44,v),x=mix(mix(-15.6,-23,v),95,u);return [x,-.1-.5*v+.4*wob(x*.6,z)*min(1,v*4),z];},C.snow,true);b.sheet(10,10,(u,v)=>{const x=mix(27.1,95,u),z=mix(25,-24.1,v);return [x,.1+1.2*u+.4*wob(x*.6,z)*min(1,u*4),z];},C.snow,true);});
    glow.add(-11,-5,6,9,0x3fb8ff,.16,1);glow.add(-14,-5,-8,10,0x3fb8ff,.18,1);glow.add(-20,-5,-20,11,0x3fb8ff,.18,1);s.cool([-10.5,-2.4,4],26,11,2);s.cool([-14,-2.4,-9],30,12,2);yield;
    // The Bore Head: a drum of a building, glowing at every seam.
    b.at(-24.6,.3,-15.5,()=>{for(let i=0;i<8;i++){const a=i*TAU/8+.2;b.rod([sin(a)*4.8,0,cos(a)*4.8],[sin(a)*4.8,2.4,cos(a)*4.8],.32,C.coal,8);}b.lathe(0,2.3,0,[[0,0],[6.1,0],[6.3,.3],[6.3,1.3],[6.0,1.4],[6.0,2.9],[6.3,3.0],[6.3,3.8],[5.5,4.4],[2.0,5.2],[0,5.3]],30,C.slate);b.lathe(0,3.75,0,[[6.04,0],[6.04,1.35]],30,C.lamp);for(let i=0;i<20;i++){const a=i*TAU/20;b.at(sin(a)*6.06,4.4,cos(a)*6.06,()=>b.box(0,0,0,.34,1.5,.2,C.iron,0),a);}
        b.ghost(()=>b.lathe(0,6.1,0,[[6.4,0],[6.35,.35],[5.4,1.05],[3.4,1.55],[2.0,1.75],[1.5,1.8]],28,C.snow));b.lathe(0,7.5,0,[[1.5,0],[1.5,1.7],[1.9,1.9],[1.9,2.4],[1.3,2.5]],18,C.iron);b.lathe(0,9.7,0,[[1.35,0],[0,.02]],18,C.warm);
        b.at(0,0,0,()=>{b.at(-span('BORE',1.05)/2,7.5,6.15,()=>lettering(b,'BORE',0,0,0,1.05,C.lamp,.11,.3,.12));},.86);},0);for(let i=0;i<7;i++)glow.drift(-24.6,10.4,-15.5,r(1.4,2.4),0xe0c8b4,.24,r(2,4),r(4,6),1.6);
    b.at(-15.9,0,-10.8,()=>{for(const k of [-1,1]){truss(b,[-6.2,-.5,k*1.1],[7.1,-.5,k*1.1],.5,.9,C.coal,{bay:1.3,chord:.07});b.ghost(()=>rail(b,[[-6.0,k*1.15],[6.6,k*1.15]],1.05,C.orange,C.orange,1.5));}b.box(.45,-.03,0,13.3,.1,2.3,C.iron,.01);},-.42);
    // Beyond it, bunkhouses walk away down the lip.
    hut(b,glow,-31,.5,-31,10,4.2,7,.55);hut(b,glow,-19.5,-.4,-38,9,4,6.4,.35,{p:C.iron});
    // East: the cutting hall. Its door is up and the saws are lit.
    b.at(18.4,0,-6.4,()=>{b.box(0,4.6,-5.2,17,9.2,8.6,C.slate,.5);b.box(0,9.3,-5.2,17.4,.5,9.0,C.coal,.08);cap(b,0,9.55,-5.2,17.4,9,1.0);for(let i=0;i<8;i++)b.box(-7.6+i*2.17,5,-.82,.32,8.6,.3,C.iron,.03);b.box(-1.6,3.1,-.66,8.6,6.2,.3,C.coal,.04);b.box(-1.6,3.0,-.48,7.8,5.6,.06,G(0xffa24a,.95),0);for(let i=0;i<4;i++)b.box(-1.6,5.9-i*.42,-.40,7.9,.36,.12,C.iron,.02);
        for(const [x,h] of [[-3.6,2.6],[-.9,3.2],[1.4,2.2]])b.lathe(x,.1,-.1,[[.9,0],[.95,h*.3],[.88,h],[0,h+.04]],12,C.ice);b.box(-1.6,6.6,-.3,9.4,.3,1.4,C.orange,.05);cap(b,-1.6,6.75,-.3,9.4,1.4,.3);b.at(-7.4,7.35,-.5,()=>lettering(b,'ICE WORKS',0,0,0,.95,C.lamp,.10,.3,.12));
        for(const k of [5.2,6.9])b.lathe(k,9.3,-4,[[.7,0],[.7,3.6],[.95,3.8],[.95,4.3],[.6,4.3]],14,C.iron);b.box(5.6,1.4,.0,3.0,2.8,1.8,C.iron,.12);for(let i=0;i<3;i++)gauge(b,4.8+i*.8,2.1,.94,.26);},-.98);
    s.lamp([13.2,3.6,-4.4],34,13,.8);glow.add(15.6,3,-6,5,0xff9a40,.16,1);for(let i=0;i<8;i++)glow.drift(23.5,14,-9,r(1.2,2.2),0xb9c8d2,.24,r(2.4,4.4),r(4,7),2);
    // Racks of core, the port's money, lit so nobody trips over it.
    b.at(9.6,0,11.4,()=>{for(const k of [-1,1])for(const e of [-2.2,2.2]){b.box(e,1.35,k*1.0,.22,2.7,.22,C.coal,.02);}for(let j=0;j<3;j++){for(const e of [-2.2,2.2])b.box(e,.32+j*.86,0,.26,.18,2.3,C.orange,.02);for(let i=0;i<3-(j===2?1:0);i++)b.at(-2.9,.80+j*.86,-.7+i*.70+(j===2?.35:0),()=>b.at(0,0,0,()=>{b.lathe(0,0,0,[[0,0],[.31,.02],[.33,.2],[.31,2.6+.5*((i+j)%2)],[0,2.62+.5*((i+j)%2)]],12,(i+j)%3?C.ice:C.iceHot);b.lathe(0,2.9,0,[[0,0],[.33,0],[.31,2.2],[.2,2.5],[0,2.55]],12,C.ice);},0,0,-PI/2));}cap(b,0,2.75,0,4.8,2.4,.3);},.34);
    s.cool([8.4,1.6,13.4],7,6,.6);
    // The near bore stands over the pad road, always feeding.
    derrick(b,glow,20.5,0,-25.5,.92,{ry:.2});const block=s.prop(q=>{q.box(0,0,0,1.5,1.5,1.1,C.orange,.12);q.lathe(0,-1.4,0,[[.3,0],[.42,.3],[.2,.7]],10,C.steel);q.rod([0,-1.4,0],[0,-9,0],.20,C.ice,8);for(const k of [-1,1])q.rod([k*.4,.7,0],[k*.4,6,0],.04,C.coal,4);});s.every(q=>{const c=(q%16)/16;block.position.set(20.5,21-7*smooth(.05,.55,c)*(1-smooth(.68,.9,c)),-25.5);});
    for(let i=0;i<8;i++)glow.drift(20.5+r(-2,2),3,-25,r(1.2,2.6),0xc0d2dc,.26,r(2,4.5),r(4,7),2);
    // Pad: heated plate, black where it stays clear, wet at the rim.
    const [px,pz]=PAD;disc(t,px,.006,pz,8.9,C.orange,8,8.5);disc(t,px,.006,pz,8.3,C.yellow,8,8.1);disc(t,px,.006,pz,3.7,C.yellow,40,3.4);for(let i=0;i<8;i++)t.at(px,.007,pz,()=>{for(let k=0;k<3;k++)t.box(0,0,4.6+k*.9,1.5-.3*k,.008,.3,C.yellow,0);},i*PI/4+PI/8);for(let i=0;i<16;i++){const a=(i+.5)*TAU/16;b.lathe(px+sin(a)*9.2,0,pz+cos(a)*9.2,[[.2,0],[.2,.1],[.12,.22],[0,.22]],8,i%2?C.lamp:C.blue);}
    // Ploughed snow rounds every edge that nobody has to walk on.
    for(const [x,z,w,d,h,ry] of [[-3.4,20,3,9,1.0,.06],[-9.6,-14.4,3.6,9,1.2,.36],[-3,-21.6,14,3.4,1.5,.04],[10.6,-20.6,10,3.6,1.3,-.1],[17.4,13.6,7,8,1.8,.3],[-5.0,6.4,1.8,6,.7,.2]])cap(b,x,0,z,w,d,h,ry);for(const [x,z,q] of [[-8.6,-19.6,1.1],[-2.0,-22.2,.8],[13.6,-19.4,1.2],[-4.0,16.0,.7],[16.4,8.8,1.1]])b.ghost(()=>boulder(b,x,.1,z,q,C.ice,r,.9));
    // A tracked hauler with a tank of melt, engine running.
    b.at(-2.6,0,6.4,()=>{for(const k of [-1,1]){b.box(k*1.05,.48,0,.55,.9,4.6,C.coal,.22);for(let i=0;i<5;i++)b.at(k*1.34,.42,-1.7+i*.85,()=>b.at(0,0,0,()=>b.lathe(0,-.04,0,[[0,0],[.3,0],[.3,.08],[0,.08]],12,C.steel),0,0,PI/2));}b.box(0,1.0,0,2.0,.3,4.5,C.iron,.05);b.box(0,1.95,1.45,2.0,1.6,1.5,C.orange,.16);b.box(0,2.15,2.22,1.7,.7,.06,C.lamp,0);b.at(0,1.95,-.85,()=>b.at(0,0,0,()=>{b.lathe(0,-1.4,0,[[0,0],[.7,.04],[.85,.3],[.85,2.4],[.7,2.66],[0,2.7]],20,C.steel);for(const y of [-.8,.6])b.lathe(0,y,0,[[.85,0],[.89,.04],[.85,.12]],20,C.orange);},0,PI/2));cap(b,0,2.74,1.45,2,1.5,.22);b.rod([.8,2,.6],[.8,3.3,.6],.08,C.coal,7);for(const k of [-1,1])b.lathe(k*.75,1.45,2.24,[[.16,0],[.16,.1],[0,.1]],10,C.lamp);},2.86);for(let i=0;i<5;i++)glow.drift(-3.2,3.4,5.8,r(1,1.6),0xb9c8d2,.22,r(.6,1.4),r(2,3),1);
    for(const [x,z] of [[-5.6,-5.4],[15.4,7.4],[11.4,-16.4]]){b.ghost(()=>{b.lathe(x,0,z,[[.3,0],[.3,.2],[.09,.4],[.08,6]],8,C.coal);b.box(x,6,z,1.6,.2,.3,C.coal,.03);for(const k of [-1,1])b.box(x+k*.6,5.8,z,.55,.24,.44,C.lamp,.04);});cap(b,x,6.1,z,1.7,.5,.16);glow.add(x,5.7,z,2.4,0xffa850,.5);s.lamp([x,5.3,z],26,12,.9);}
    field(s);snowfall(s,210,[-22,24],[3,15],[-30,20],1);yield;
    s.cool([4,16,-2],90,38,6);
    s.climate.streams(s.scene,[[[-70,1.4,-58],[80,1.4,-66],5,5,.8,0xffb060,2.2]],r);
    s.walk=[onward(visit(-20.0,-12.6,-9.35,-7.95,1,-2,1.2),visit(-9.35,-7.95,-6.99,-3.6,1,18,1.0)),visit(3.6,21,3.4,13.8,1.1,1,2.6),visit(5.9,21,5.6,8.0,1.05,-1,.9),onward(visit(13.2,1.6,11.0,6.4,.9,3,-.6),visit(11.0,6.4,7.0,4.8,1,19,-2.4)),visit(1.2,20.6,1.6,14.6,.95,6,-1.9),
        ...still([[13.6,-3.0,2.0],[12.8,-4.0,-.9],[-7.1,-9.6,.6],[2.4,9.4,-1.4],[4.4,14.4,-.8],[-8.3,-9.6,-2.0]])];
    s.person('crew',10.4,3.2,-2.3,'read',{tag:'ship',dress:{coat:0xd0702c}});yield;s.person('docker',-5.4,1.8,1.6,'marshal',{dress:{vest:0xd8a03a,coat:0x35414a}});yield;s.person('drifter',2.0,7.4,.7,'carry',{dress:{coat:0x48525a}});yield;
    s.lanes({from:[-202,34,-108],to:[202,38,-108],speed:9,start:172,bank:.1},{from:[188,20,-98],to:[-188,21,-98],speed:10,start:138,bank:-.14});
    s.mark('ship',[px,4.4,pz]);s.mark('bar',[-21.6,9.8,-12.6]);s.mark('market',[14.6,9.0,-6.6]);s.mark('services',[7.9,3.8,10.6]);
    return yield* s.open({eye:[.4,5.7,25.4],aim:[-.4,3.8,-10],level:-16,wet:.62,volume:[[-27,-3,-27],[27,13,26]],cell:1.1,ambient:[.01,.2],bounce:.45,sunAt:[0,3,-2],sunHalf:33,sunDepth:140,gain:.98,haze:.0018,
        pad:{at:PAD,park:-2.55,leave:[-10,19,-72],lift:5.6,wash:0xe6f2fa,power:.42}});
}
export function* bar(params){
    const s=new Stage(params,10301),{b,t,deck,glow,r}=s,R=6.1,CZ=.6;
    // A round, low room built over the first bore. The heat comes up the pipe.
    disc(deck,0,0,CZ,R+1.8,C.plate,48);b.box(0,-.45,CZ,16,.8,16,C.coal,.02);
    const N=20;for(let i=0;i<N;i++){const a=(i+.5)*TAU/N;if(cos(a)>.70)continue;const x=sin(a)*R,z=CZ+cos(a)*R,w=2*R*Math.tan(PI/N)+.04,back=cos(a)<-.72,win=!back&&(i===5||i===6||i===13||i===14);
        b.at(x,0,z,()=>{if(back){b.box(0,.5,-.2,w,1.0,.3,C.coal,.02);b.box(0,3.3,-.2,w,.5,.4,C.iron,.03);b.box(0,2.0,-.42,w,2.4,.1,i%2?C.iceHot:C.iceDeep,0);b.ghost(()=>{for(let k=0;k<3;k++)b.at(-w/3+k*w/3,1.0+r(.5,1.6),-.34,()=>b.box(0,0,0,r(.5,.8),r(.5,.9),.12,paint([0x9fdcf4,0x4aa8d8,0x79c8ea][k],K.glow,.5,.6+.22*k),.06),0,0,r(-.4,.4));});}
            else if(win){b.box(0,.75,-.2,w,1.5,.5,C.slate,.03);b.box(0,3.0,-.2,w,1.1,.5,C.slate,.03);b.box(0,1.54,.08,w,.10,.4,C.orange,.02);}
            else{b.box(0,1.75,-.2,w,3.5,.5,C.slate,.03);b.box(0,.45,.08,w*.9,.7,.05,C.iron,.02);b.box(0,2.1,.08,w*.86,1.9,.05,C.rust,.02);}
            b.box(w/2,1.75,.08,.22,3.5,.3,C.coal,.03);},a+PI);}
    // Beams run up to the ring that carries the hoist.
    b.ghost(()=>{for(let i=0;i<N;i++){const a=i*TAU/N;strut(b,[sin(a)*(R-.05),3.35,CZ+cos(a)*(R-.05)],[sin(a)*1.7,4.55,-.7+cos(a)*1.7],.2,C.coal,.3);}for(let i=0;i<N;i++){const a=i*TAU/N,c=(i+1)*TAU/N,q=(e,k)=>[sin(e)*mix(R+.4,1.7,k),mix(3.42,4.66,k),mix(CZ,-.7,k)+cos(e)*mix(R+.4,1.7,k)];b.sheet(2,3,(u,v)=>{const m=q(mix(a,c,u),v);return m;},i%2?C.rust:C.slate,true);}});b.lathe(0,4.45,-.7,[[1.55,0],[1.85,0],[1.85,.5],[1.55,.5],[1.55,0]],32,C.orange);b.lathe(0,4.5,-.7,[[1.55,0],[1.5,3.2],[.9,3.6]],28,C.coal);
    for(let i=0;i<8;i++){const a=i*TAU/8;b.solid(sin(a)*4,4.5,CZ+cos(a)*4,1.8,.35,1.8);}yield;
    // The bore itself, railed with a table that half the town has leaned on.
    const WZ=-.7;b.lathe(0,0,WZ,[[1.02,0],[1.02,.70],[.86,.72],[.86,0]],36,C.iron);b.lathe(0,.70,WZ,[[.88,0],[1.36,0],[1.40,.03],[1.40,.07],[1.34,.09],[.90,.09],[.88,.06],[.88,0]],40,{...P.oak});b.lathe(0,.12,WZ,[[1.03,0],[1.06,.04],[1.06,.12],[1.03,.16]],36,C.orange);for(let i=0;i<12;i++){const a=i*TAU/12;b.at(sin(a)*1.04,.42,WZ+cos(a)*1.04,()=>b.box(0,0,0,.18,.3,.05,i%2?C.warm:C.coal,.01),a);}
    b.lathe(0,-.0,WZ,[[.86,.3],[0,.31]],30,G(0xff8a34,1.5));glow.add(0,.75,WZ,1.9,0xff8a34,.34,1);s.lamp([0,1.2,WZ],5.4,5,.7);for(let i=0;i<9;i++)glow.drift(r(-.4,.4),.8,WZ+r(-.4,.4),r(.5,.9),0xd8c4b8,.16,r(.4,.9),r(3,4.5),.3);
    const core=s.prop(q=>{for(const k of [-1,1])q.rod([k*.10,1.3,0],[k*.10,4.4,0],.018,C.steel,4);q.box(0,1.2,0,.5,.22,.3,C.orange,.03);for(const k of [-1,1])q.rod([k*.2,1.15,0],[k*.3,.72,0],.03,C.coal,5);q.lathe(0,-.62,0,[[0,0],[.26,.03],[.30,.2],[.29,1.25],[.2,1.36],[0,1.38]],16,C.ice);q.lathe(0,-.1,0,[[.302,0],[.302,.10]],16,C.iceHot);});s.every(q=>{core.position.set(0,2.15+.55*sin(q*.22),WZ);core.rotation.y=.4*sin(q*.31);});
    b.ghost(()=>{for(const [a,f] of [[.8,0xc8701c],[-.9,0x9fdcf4],[2.4,0xc8701c],[-2.3,0xc8701c]])tumbler(b,sin(a)*1.12,.80,WZ+cos(a)*1.12,1,f);b.lathe(sin(.1)*1.14,.795,WZ+cos(.1)*1.14,[[0,0],[.1,0],[.11,.14],[.05,.24],[.05,.3],[0,.3]],12,C.orange);});
    const S=[[1.62,.95],[-1.62,.95],[2.05,-.35-.5],[-2.05,-.85]];for(const [x,z] of S){b.lathe(x,0,z,[[.24,0],[.24,.04],[.05,.08],[.05,.36],[.2,.40]],12,C.coal);b.lathe(x,.40,z,[[.24,0],[.28,.03],[.27,.08],[0,.09]],16,C.rust);}
    // The bar is an arc in front of the ice, and the ice is the display.
    b.ghost(()=>{const A0=-.62,A1=.62,Q=4.25;b.sheet(22,1,(u,v)=>{const a=PI-mix(A0,A1,u);return [sin(a)*Q,1.02*v,CZ+cos(a)*Q];},C.rust,true);b.sheet(22,3,(u,v)=>{const a=PI-mix(A0-.02,A1+.02,u),q=mix(Q-.12,Q+.40,v);return [sin(a)*q,1.06,CZ+cos(a)*q];},{...P.oak},true);b.tube(Array.from({length:23},(_,i)=>{const a=PI-mix(A0-.02,A1+.02,i/22);return [sin(a)*(Q-.12),1.04,CZ+cos(a)*(Q-.12)];}),.05,7,C.orange);b.tube(Array.from({length:23},(_,i)=>{const a=PI-mix(A0,A1,i/22);return [sin(a)*(Q-.16),.18,CZ+cos(a)*(Q-.16)];}),.035,6,C.steel);
        for(let j=0;j<2;j++){b.sheet(22,1,(u,v)=>{const a=PI-mix(-.60,.60,u),q=R-.42-.36*(1-v);return [sin(a)*q,1.62+j*.70,CZ+cos(a)*q];},C.coal,true);for(let i=0;i<19;i++){const a=PI-mix(-.57,.57,i/18),q=R-.60;b.at(sin(a)*q,1.63+j*.70,CZ+cos(a)*q,()=>{if((i+j*2)%4===1)b.lathe(0,0,0,[[0,0],[.09,0],[.10,.36],[.08,.4],[0,.4]],8,C.ice);else bottle(b,0,0,0,.30+.10*((i*3+j)%3)/2,i+j*5,1.5);},a+PI);}}});for(const x of [-1.6,0,1.6])b.solid(x,.5,CZ-4.4+.12*x*x,.8,.5,.3);
    s.cool([0,2.2,-4.0],10,6,.6);s.cool([-2.4,2.2,-3.4],6,5,.6);s.cool([2.4,2.2,-3.4],6,5,.6);
    b.at(0,3.22,-4.95,()=>seal(b,0,0,0,.34,'trade'));
    for(const [x,z] of [[-3.0,.9],[3.0,.9],[-2.6,-2.6],[2.6,-2.6]]){b.ghost(()=>{b.rod([x,2.75,z],[x,3.9,z],.014,C.coal,4);b.lathe(x,2.45,z,[[.26,0],[.28,.03],[.14,.2],[.08,.32],[0,.32]],14,C.orange);b.lathe(x,2.445,z,[[.24,0],[0,.02]],14,C.lamp);});glow.add(x,2.4,z,.9,0xffa850,.42);s.lamp([x,2.2,z],3.4,4,.4);}
    // Shift board to port. Radio and stove pipe to starboard.
    b.at(-4.35,0,-1.55,()=>{b.at(0,2.0,0,()=>{b.box(0,0,0,2.0,1.4,.10,C.coal,.03);b.box(0,0,.06,1.84,1.24,.02,P.black,0);b.box(0,0,.075,1.76,1.16,.01,paint(0xffbe78,K.flap,.5,1.55),0);b.box(0,.80,.1,2.0,.07,.26,C.orange,.02);});},1.0);s.lamp([-3.5,2.55,-1.0],1.2,2.6,.3);
    b.at(4.25,0,-1.75,()=>{b.box(0,.46,0,1.6,.92,.62,C.iron,.04);b.box(0,.95,0,1.75,.07,.74,{...P.oak},.02);b.box(-.1,1.3,-.1,1.15,.62,.4,C.slate,.05);b.box(-.32,1.33,.115,.5,.40,.02,paint(0x8fe2ff,K.screen,.5,1.4,0,.3),0);for(let i=0;i<3;i++)gauge(b,.12+i*.13,1.42,.12,.05);b.ghost(()=>{b.tube([[.55,1,.1],[.66,1.2,.14],[.6,1.38,.16]],.014,5,C.steel);b.ball(.6,1.4,.16,.05,.045,.045,C.coal,7);});},-1.0);s.lamp([3.5,1.9,-1.2],1.2,2.6,.3);
    b.ghost(()=>{for(const k of [-1,1])pipe(b,[[k*5.4,.3,2.6],[k*5.5,2.9,1.8],[k*5.4,3.0,-1.2]],.10,k>0?P.copper:C.steel,1.2);});for(let i=0;i<4;i++)b.box(-5.15,1.3,.6+i*.44,.10,1.2,.36,[C.orange,C.slate,C.yellow,C.iron][i],.10);
    field(s,{shift:0});b.ghost(()=>{for(const [x,z,ry] of [[-17,-4,1.1],[16,-3,-1.1]])hut(b,glow,x,-1,z,9,4,6,ry);b.sheet(20,20,(u,v)=>{const x=mix(-50,50,u),z=mix(-45,45,v);return [x,-1.2+.4*wob(x*.6,z),z];},C.snow,true);});snowfall(s,60,[-15,-7.5],[1,6],[-7,6],.6);snowfall(s,60,[7.5,15],[1,6],[-7,6],.6);yield;
    s.cool([-5,2.3,1],5,5,.8);s.cool([5,2.3,1],5,5,.8);
    const face=(x,z)=>Math.atan2(-x,WZ-z),spots=[{x:S[0][0],z:S[0][1],yaw:face(...S[0]),stance:'sit',job:'mug',table:.80},{x:S[1][0],z:S[1][1],yaw:face(...S[1]),stance:'sit',job:'talk',table:.80},{x:S[3][0],z:S[3][1],yaw:face(...S[3]),stance:'sit',job:'listen',table:.80},{x:S[2][0],z:S[2][1],yaw:face(...S[2]),stance:'sit',job:'sip',table:.80},{x:-3.4,z:-1.1,yaw:-2.2,job:'read'},{x:1.0,z:-3.0,yaw:PI-.2,stance:'plant',job:'mug'},{x:-1.1,z:-3.0,yaw:PI+.3,stance:'plant',job:'listen'},{x:3.3,z:.9,yaw:-2,job:'talk'}];
    s.person('lane-patron',3.57,-1.32,PI-1.0,'work',{tag:'message',bench:1.11,dress:{coat:0xd0702c}});yield;s.person('docker',.42,-4.42,0,'pour',{dress:{coat:0x8a4a2c,vest:0xdfeaee}});yield;
    const rin=yield* s.company(spots);
    s.lanes({from:[-205,16,-110],to:[205,18,-110],speed:5,start:197,bank:.1},{from:[185,9,-96],to:[-185,13,-96],speed:7,start:169,bank:-.16});
    s.blob(0,0,WZ,1.7,1.7,.6);s.mark('missions',[-4.1,2.98,-1.5]);s.mark('guilds',[0,3.62,-4.8]);s.mark('message',[4.0,1.95,-1.7]);
    barKeepsake(s.port,s.life?.memory,{...s,shadow:(x,z,w,d,k)=>s.blob(x,0,z,w,d,k)});
    return yield* s.open({rin,eye:[.05,2.0,6.7],aim:[0,1.62,-2],fov:62,level:-6,wet:.7,volume:[[-6.4,0,-6],[6.4,4.7,7]],cell:.30,ambient:[.02,.08],bounce:.5,sunAt:[0,1.4,0],sunHalf:11,sunDepth:60,gain:1.12,haze:.004,fogFar:3});
}
export function* market(params){
    const s=new Stage(params,10401),{b,t,deck,glow,r}=s;
    // The cutting hall: portal frames, wet plate, and a door that never shuts.
    deck.quad([-13,0,11],[13,0,11],[13,0,-22],[-13,0,-22],C.plate);
    const H=[[-12.4,0],[-12.4,5.2],[-4.4,9.6],[4.4,9.6],[12.4,5.2],[12.4,0]];for(let i=0;i<6;i++){const z=9-i*6;b.ghost(()=>{for(let k=0;k<5;k++)strut(b,[...H[k],z],[...H[k+1],z],k===0||k===4?.7:.62,C.coal,.8);for(const k of [-1,1]){strut(b,[k*12.4,3.2,z],[k*9.6,6.6,z],.36,C.orange);strut(b,[k*7.4,7.9,z],[k*3.4,9.5,z],.3,C.orange);}});
        if(i<5)b.ghost(()=>{for(let k=0;k<5;k++){const [x0,y0]=H[k],[x1,y1]=H[k+1];const n=k===0||k===4?3:4;for(let j=0;j<n;j++){const a=j/n,c=(j+1)/n,sky=k===2&&(j===1||j===2)&&i%2===0;b.quad([mix(x0,x1,a)*1.03,mix(y0,y1,a)+.1,z],[mix(x0,x1,a)*1.03,mix(y0,y1,a)+.1,z-6],[mix(x0,x1,c)*1.03,mix(y0,y1,c)+.1,z-6],[mix(x0,x1,c)*1.03,mix(y0,y1,c)+.1,z],sky?C.blue:(k===0||k===4)?(j===0?C.rust:j===1?C.slate:C.iron):j%2?C.slate:C.iron);}}});
        for(const k of [-1,1]){if(i<5){b.solid(k*13,2.6,z-3,.4,2.6,3);b.solid(k*8.4,8,z-3,4,.7,3);}}if(i<5)b.solid(0,10.2,z-3,4.4,.4,3);}
    // End wall and the open door: the bore field, seen through steam.
    for(const k of [-1,1]){b.box(k*8.9,4.2,-21.4,7.2,8.4,.7,C.slate,.03);b.box(k*5.3,3.6,-20.9,.6,7.2,.8,C.yellow,.04);for(let i=0;i<6;i++)b.box(k*5.3,.7+i*1.2,-20.48,.62,.5,.04,C.coal,0);}b.box(0,8.6,-21.4,12,2.6,.7,C.slate,.03);for(let i=0;i<3;i++)b.box(0,7.2+i*.42,-20.8,10,.36,.24,C.iron,.03);b.box(0,8.4,-20.8,3.2,.3,.3,C.lamp,.03);cap(b,-3.4,0,-19.6,4.6,3.2,.7);cap(b,3.9,0,-20,3.4,2.6,.5);yield;
    // The cradle: a core as wide as a hull, and the ring saw going through it.
    const IZ=-9.6,IY=2.75,axis=-.265;
    b.at(0,0,IZ,()=>{b.box(0,.22,0,3.6,.44,12.4,C.coal,.05);for(const e of [-4.8,-1.6,1.6,4.8]){for(const k of [-1,1])strut(b,[k*2.3,.3,e],[k*1.1,1.4,e],.5,C.orange,.6);b.box(0,.6,e,4.8,.5,.7,C.iron,.04);}for(const k of [-1,1])b.box(k*2.5,.5,0,.2,.24,12.4,C.yellow,.02);},axis);
    // Strata run along the sample. The saw exposes the pressured blue
    // ice, darker trapped silt and a few bright fractures at the rim.
    b.at(0,IY,IZ,()=>{
        b.at(0,0,0,()=>b.lathe(0,-6,0,[[0,0],[1.75,.02],[1.86,.14],[1.88,2],[1.84,4.6],[1.88,7.2],[1.84,11.8],[1.75,11.96]],36,C.ice),0,PI/2);
        b.ghost(()=>{
            const tints=[0x235282,0x367aa8,0x61acc4,0x93d9ed,0xe6fcff].map((p,i)=>G(p,.57+i*.09));
            b.sheet(56,24,(u,v)=>{
                const a=u*TAU,x=sin(a)*v*1.76,y=cos(a)*v*1.76;
                const band=sin(y*11+x*4+sin(x*2.4)*1.3)+.55*sin(y*25+x*7+sin(7*x));
                const light=2.18+.59*band+.52*sin(.65*x+2.7*y)+.63*y;
                const i=v>.945?4:min(4,max(0,floor(light)));
                return [x,y,5.976+.009*sin(y*12+x),tints[i]];
            },C.ice);
            for(let j=0;j<7;j++){
                const a=j*2.41+.38,len=j%3===0?1.54:.74;
                const pt=(r,h)=>[r*sin(a+h),r*cos(a+h),6.004];
                const joint=pt(1.71-len*.41,-.09);
                b.tube([pt(1.7,0),joint,pt(1.71-len*.55,-.03),pt(1.71-len,.025)],.019,4,tints[j%2?0:4]);
                b.rod(joint,pt(1.71-len*.72,-.26),.013,tints[3],4);
            }
            for(let j=0;j<5;j++){
                const z=-4.82+j*2.1;
                b.at(0,0,z,()=>b.lathe(0,0,0,[[1.89,0],[1.89,.062]],32,tints[3]),0,PI/2);
            }
        });
        b.solid(0,0,0,1.6,1.6,6);
    },axis);
    s.cool([-1.65,3.2,-2.0],9,7,.7);
    s.cool([-3.4,3,-9],10,7,.8);s.cool([3.4,3,-9],10,7,.8);
    const saw=s.prop(q=>{q.at(0,0,0,()=>{q.at(0,0,0,()=>{q.lathe(0,-.22,0,[[2.25,0],[2.75,0],[2.75,.44],[2.25,.44],[2.25,0]],28,C.orange,1.28*PI,.36*PI);for(let i=4;i<=16;i++){const a=i*TAU/20;q.at(sin(a)*2.5,.24,cos(a)*2.5,()=>q.box(0,0,0,.34,.05,.3,i%2?C.coal:C.yellow,0),a);}},0,PI/2);});for(const k of [-1,1]){q.box(k*2.75,-1.1,0,.6,2.0,1.0,C.iron,.06);q.box(k*2.75,.65,.0,.5,1.66,.7,C.coal,.05);}q.box(0,2.95,0,1.6,.7,1.0,C.coal,.06);q.box(0,2.95,.52,.9,.24,.04,C.warm,0);});saw.rotation.y=axis;
    s.every(q=>{
        const z=1.02+3.75*cos(q*.16);
        saw.position.set(sin(axis)*z,IY,IZ+cos(axis)*z);
    });
    for(let i=0;i<14;i++)glow.drift(r(-1.8,1.8),4.8,-9+r(-4,4),-r(.4,.9),0xd8f2ff,.4,r(.05,.12),r(2.4,4),.8);
    // Overhead crane with a second core on its hooks.
    for(const k of [-1,1])b.box(k*6.9,6.4,-6,.5,.6,30,C.yellow,.03);const cr=s.prop(q=>{q.box(0,6.98,0,14.1,.62,1.0,C.orange,.06);q.box(-5.6,6.3,0,1.8,.7,1.3,C.coal,.06);for(const k of [-1,1]){q.rod([-5.6+k*.9,6.2,0],[-5.6+k*.9,4.55,0],.035,C.steel,4);q.box(-5.6+k*.9,4.0,0,.16,1.2,1.2,C.coal,.04);}q.at(-5.6,4.0,0,()=>q.lathe(0,-1.5,0,[[0,0],[.48,.03],[.52,.16],[.52,2.8],[.48,2.97],[0,3]],18,C.ice),0,0,PI/2);});s.every(q=>{cr.position.set(0,0,-11+3.4*sin(q*.11));});
    // Finished blocks, stacked and stamped.
    for(const [x,z,n,ry] of [[-9.4,-7.4,3,.06],[-9.6,-12.6,2,-.08],[9.4,-14.4,3,.1]])b.at(x,0,z,()=>{pallet(b,0,0,3.4,2.6,0,C.coal);for(let j=0;j<n;j++)for(let i=0;i<3-(j===n-1?1:0);i++){b.box(-1.1+i*1.1+(j===n-1?.5:0),.62+j*.94,0,1.0,.88,2.2,(i+j)%3===1?C.iceHot:C.ice,.07);}},ry);
    s.cool([-7.4,2.4,-6],7,6,.8);
    // Counter to port, with the assay drip and a lit sample shelf.
    b.at(-6.0,0,1.9,()=>{b.box(0,.5,0,4.0,1,1.1,C.rust,.05);b.box(0,1.05,0,4.3,.10,1.35,{...P.oak},.02);for(let i=0;i<4;i++)b.box(-1.5+i,.52,.57,.84,.66,.03,C.coal,.02);for(let i=0;i<4;i++)b.lathe(-1.65+i*.36,1.10,-.1,[[0,0],[.13,0],[.14,.42+.1*(i%2)],[0,.44+.1*(i%2)]],10,i%2?C.iceHot:C.ice);b.lathe(1.3,1.1,0,[[.3,0],[.3,.05],[.06,.1],[.06,.46],[.36,.5],[.36,.54],[0,.54]],16,C.steel);b.ghost(()=>{for(const k of [-1,1])b.rod([k*1.95,1,-.45],[k*1.95,3.35,-.45],.055,C.coal,6);});b.box(0,3.05,-.42,4.2,.9,.16,C.coal,.03);b.box(0,3.05,-.325,3.95,.7,.02,paint(0xffbe78,K.flap,.5,1.6),0);b.box(0,3.62,-.3,4.3,.12,.6,C.orange,.02);},.54);s.lamp([-5.0,2.6,3.4],7,6,.5);
    // Pumps are what Boreal buys. This wall is where they are kept alive.
    b.at(6.1,0,1.5,()=>{b.box(0,.3,0,4.0,.6,1.7,C.coal,.05);b.at(-.75,1.55,0,()=>b.at(0,0,0,()=>{b.lathe(0,-.55,0,[[0,0],[.9,.03],[1.0,.15],[1.0,.85],[.8,1.0],[.4,1.05],[.4,1.3],[0,1.32]],28,C.orange);for(let i=0;i<10;i++){const a=i*TAU/10;b.ball(sin(a)*.86,.42,cos(a)*.86,.06,.05,.06,C.steel,6);}},0,PI/2));b.ghost(()=>{pipe(b,[[-.75,2.4,0],[-.75,3.3,0],[-.2,3.6,-.3],[1.2,3.6,-.8]],.24,C.steel,1);});b.at(.95,1.35,0,()=>b.at(0,0,0,()=>{b.lathe(0,-.7,0,[[0,0],[.5,.02],[.56,.1],[.56,1.4],[.5,1.5],[0,1.52]],20,C.slate);for(let i=0;i<14;i++){const a=i*TAU/14;b.at(sin(a)*.58,.05,cos(a)*.58,()=>b.box(0,0,0,.05,1.2,.12,C.iron,0),a);}},0,0,PI/2));for(let i=0;i<3;i++)gauge(b,.5+i*.42,2.2,.4,.16);
        b.at(0,0,-1.5,()=>{b.box(0,1.75,0,4.3,3.5,.24,C.iron,.04);for(let i=0;i<4;i++)for(let j=0;j<2;j++){b.box(-1.5+i,1.55+j*.98,.16,.86,.80,.06,C.coal,.02);if((i+j)%2)b.at(-1.5+i,1.55+j*.98,.26,()=>b.at(0,0,0,()=>donut(b,0,0,0,.24,.07,[C.steel,C.orange][j],16,6),0,PI/2));else b.box(-1.5+i,1.55+j*.98,.28,.5,.4,.22,[C.orange,C.steel][j],.06);}b.box(-.95,4.36,.05,2.5,.72,.14,C.coal,.03);for(const k of [-1,1])b.box(-.95+k*.9,3.8,0,.12,.6,.12,C.iron,.01);b.at(-.95-span('PUMPS',.46)/2,4.15,.18,()=>lettering(b,'PUMPS',0,0,0,.46,C.lamp,.055,.3,.09));});},-.56);s.lamp([5.0,2.8,3.4],7,6.5,.5);
    for(let i=0;i<5;i++)for(const k of [-1,1]){const z=6-i*6;b.ghost(()=>{b.rod([k*6.6,8.2,z],[k*6.6,5.9,z],.03,C.coal,4);b.lathe(k*6.6,5.5,z,[[.62,0],[.66,.05],[.3,.4],[.14,.5],[0,.5]],14,C.orange);b.lathe(k*6.6,5.49,z,[[.58,0],[0,.02]],14,C.lamp);});glow.add(k*6.6,5.35,z,2.0,0xffa850,.4);if(i<4)s.lamp([k*6.6,5.0,z],15,8,.7);}
    field(s);b.ghost(()=>b.sheet(26,12,(u,v)=>{const x=mix(-70,70,u),z=mix(-21.8,-140,v);return [x,-.15-.5*v+.5*wob(x*.5,z*.5)*min(1,v*5),z];},C.snow,true));derrick(b,glow,-5.5,-.4,-46,1.1,{ry:.4});for(let i=0;i<10;i++)glow.drift(r(-4,4),.6,-20.5,r(.5,1.2),0xc8dae4,.24,r(1.4,3),r(4,6),1.8);snowfall(s,90,[-6,6],[3,8],[-34,-17],1);yield;
    s.cool([0,4,-20],40,16,2);s.cool([0,8,-4],40,18,4);
    s.walk=[visit(-1.6,8.8,-1.9,1.4,1,-1,-.3),onward(visit(-4.6,-16.8,-5.2,-8.0,1.05,2,1.5),visit(-5.2,-8.0,-4.2,-2.4,.95,18,1.4)),visit(4.6,-19.2,4.6,-6.4,1.1,-2,-1.5),visit(1.2,8.8,1.4,.6,1,4,.4),visit(-6.9,-17.6,-6.6,-10.4,.95,6,1.3),
        ...still([[-3.4,-13.6,1.5],[5.4,-10.6,-1.4],[6.4,-17.2,.6],[4.2,-2.6,-2.4]])];
    s.person('docker',-6.5,.75,.5,'offer',{tag:'commodities',stance:'plant',dress:{coat:0x48525a,vest:0xd8a03a}});yield;s.person('stock-traffic',-4.1,3.7,-2.6,'listen',{dress:{coat:0x7b3f28}});yield;
    s.person('crew',5.0,2.95,PI-.5,'wrench',{tag:'equipment',dress:{coat:0xd0702c}});yield;s.person('drifter',2.5,3.0,-1.7,'read',{dress:{coat:0x6a7a84}});
    s.lanes({from:[-193,12,-102],to:[193,15,-102],speed:6,start:193,bank:.1});
    s.blob(-6,0,1.9,2.3,1.1,.55,.54);s.blob(6.1,0,1.3,2.2,1.5,.55,-.56);s.blob(0,0,IZ,2.6,6.6,.6,axis);
    s.mark('commodities',[-5.7,4.2,1.7]);s.mark('equipment',[5.6,5.3,.8]);
    return yield* s.open({eye:[0,3.0,11.6],aim:[0,3.2,-5],fov:72,level:-9,wet:.8,volume:[[-12.6,0,-22],[12.6,10,10]],cell:.72,ambient:[.02,.08],bounce:.5,gain:1.06,haze:.0042,sunAt:[0,3,-6],sunHalf:22,sunDepth:90});
}
