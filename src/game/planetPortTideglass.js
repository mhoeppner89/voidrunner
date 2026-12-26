// Tideglass Cooperative. The polar basin of Rimewall never sees the sun, so
// the cooperative cut its cold stores straight into the ice and brings what
// light it needs down from mirrors on the rim.
import {Stage,still} from './planetPortStage.js';
import {smooth,tint} from './opusHelixKit.js';
import {P,pipe,gauge,span} from './opusHelixProps.js';
import {visit,onward} from './helixMotion.js';
import {lettering,M,G,K,TAU,mix,cloth,strut,box,tank,paint,donut} from './planetPortKit.js';

const {sin,cos,PI,abs,min,max,floor}=Math;
const C={white:M(0xdbece9,.45,.25),frost:M(0xa9cfd6,.55,.2),ice:paint(0x7fc4d4,K.glass,.95,.35),moss:M(0x5c745f,.35,.5),deep:M(0x24382f,.4,.5),slate:M(0x24343c,.4,.4),dark:M(0x121d24,.4,.3),steel:M(0x6b828a,.55,.35),
    cyan:G(0x7deaff,2.0),pale:G(0xc9f6ff,1.7),amber:G(0xffa850,1.9),heat:G(0xff7a35,2.4),red:G(0xff4a30,2.6,3),rug:cloth(0x5d7a58),wool:cloth(0xd9d2bc),
    deck:paint(0x33454c,K.deck,.93,0,0,.7)};
const band=(a,b,v)=>max(0,min(1,(v-a)/(b-a)));
// One curtain of cut ice. h is its height by bearing; doors stay flush.
function cliff(s,{at=[0,-4],radius=30,from=-1.35,to=1.6,h,base=-1,lean=.16,seg=92,rows=16,glow=.5,flat=[],hole,dark=[.022,.075,.11],tone=[.42,.70,.77]}={}){
    const q=s.b,n=(a,k,p=0)=>sin(a*k+p+1.7*sin(a*k*.37+p));
    q.ghost(()=>q.sheet(seg,rows,(u,v)=>{
        const a=mix(from,to,u),H=h(a),y=H*v;let k=1;for(const [c,w] of flat)k*=smooth(w*.82,w*1.25,abs(a-c)+max(0,y-13)*.02);
        // Tool marks run up the face; the crest is left to the weather.
        const facet=(.9*(floor(a*24+.5*sin(y))%3-1)*.55+.8*n(a,9)+.55*n(a,23,2))*k,R=radius+facet+y*lean+(v>.9?(v-.9)*34:0)+(hole&&Math.hypot(at[0]+sin(a)*radius-hole[0],base+y-hole[1])<hole[2]?60:0);
        const lit=smooth(.62,.97,v),c=.86+.20*n(a,31,y*.4);const m=mix(0,1,band(0,.8,v)**1.4);
        const rgb=dark.map((d,i)=>mix(d,tone[i],m)*c),hex=(Math.round(min(1,rgb[0]+lit*.42)*255)<<16)|(Math.round(min(1,rgb[1]+lit*.22)*255)<<8)|Math.round(min(1,rgb[2]+lit*.16)*255);
        return [at[0]+sin(a)*R,base+y+(v>.95?n(a,14)*.9:0),at[1]-cos(a)*R,paint(hex,K.metal,.62,lit*glow,0,.12)];
    },C.white));
}
// Round pressure door, two metres of insulation thick.
function vault(b,glow,x,y,z,r,ry,open){
    b.at(x,y,z,()=>{
        b.at(0,0,0,()=>{
            b.lathe(0,-1.4,0,[[r,0],[r+1.5,0],[r+1.5,2.0],[r+.75,2.4],[r,2.4],[r,0]],40,C.white);b.lathe(0,1.0,0,[[r+.02,0],[r+.32,.03],[r+.32,.16],[r+.02,.18]],40,open?C.pale:C.cyan);
            b.ghost(()=>{for(let i=0;i<20;i++){const a=i*TAU/20;b.at(sin(a)*(r+.72),1.02,cos(a)*(r+.72),()=>b.cyl(0,0,0,.17,.16,C.steel,8));}});
        },0,PI/2);
        const leaf=()=>{b.at(0,0,0,()=>{b.lathe(0,0,0,[[0,0],[r*.97,0],[r*.97,1.1],[r*.86,1.45],[r*.5,1.5],[r*.46,1.32],[0,1.32]],40,C.moss);b.lathe(0,1.46,0,[[r*.80,0],[r*.74,.06],[r*.70,0]],40,C.white);},0,PI/2);
            for(let i=0;i<8;i++)b.at(0,0,1.5,()=>b.box(0,r*.64,0,.42,r*.30,.22,i%2?C.white:C.deep,.05),0,0,i*TAU/8);
            b.at(0,0,1.62,()=>{for(let i=0;i<3;i++)b.box(0,0,0,r*.72,.17,.16,C.steel,.04).at(0,0,0,()=>0);},0,0,.3);b.ghost(()=>{for(let i=0;i<4;i++)b.at(0,0,1.66,()=>b.rod([0,0,0],[0,r*.38,0],.11,C.steel,7),0,0,i*TAU/4+.4);b.tube(Array.from({length:21},(_,i)=>[sin(i*TAU/20)*r*.38,cos(i*TAU/20)*r*.38,1.7]),.12,7,C.steel);});b.ball(0,0,1.75,.42,.42,.3,C.white,12);};
        if(!open){leaf();glow.add(x+sin(ry)*2,y,z+cos(ry)*2,r*1.2,0x5fdcf0,.10);}
        else{b.at(r+.5,0,1.1,()=>b.at(r*.98,0,0,leaf),-1.75);
            // Lit galleries run back into the ice behind the open door.
            for(let i=0;i<6;i++){const d=-2.4-i*4.6;b.at(0,0,d,()=>{b.at(0,0,0,()=>b.lathe(0,-2.2,0,[[r-.12,0],[r-.12,4.4]],30,tint(C.frost,1-.11*i)),0,PI/2);b.ghost(()=>b.at(0,0,0,()=>b.lathe(0,0,0,[[r-.35,0],[r-.15,.05],[r-.15,.3],[r-.35,.34]],30,i%2?C.pale:C.white),0,PI/2));});
                for(const k of [-1,1])for(let j=0;j<3;j++)b.box(k*(r-1.35),-r*.52+j*1.75,d,1.5,1.35,3.5,[C.white,C.moss,C.frost][(i+j)%3],.08).ghost(()=>b.box(k*(r-2.12),-r*.52+j*1.75+.35,d+.8,.04,.13,.8,C.cyan,0));}
            b.box(0,-r*.79,-14,r*1.15,.3,32,C.slate,.02);b.at(0,0,-30,()=>b.lathe(0,0,0,[[r,0],[0,.1]],28,paint(0xb9f1fb,K.glow,.4,1.0)),0,PI/2);
            glow.add(x+sin(ry)*3,y,z+cos(ry)*3,r*2.3,0x8fe9ff,.26);}
    },ry);
}
function heliostat(s,x,y,z,aim,w=5){
    const {b,beam,glow}=s,ry=Math.atan2(aim[0]-x,aim[2]-z);
    b.ghost(()=>{b.lathe(x,y-3,z,[[.9,0],[.5,1],[.26,7],[.34,7.2]],8,C.steel);b.at(x,y+4.4,z,()=>{b.box(0,0,-.14,w+.3,w*.86+.3,.2,C.moss,.04);for(let i=0;i<3;i++)for(let j=0;j<3;j++)b.box((i-1)*w/3,(j-1)*w*.286,0,w/3-.12,w*.286-.12,.08,paint(0xfff0cf,K.glow,.4,2.1+.35*((i+j)%2)),0);},ry,.5);});
    glow.add(x,y+4.4,z,w*1.25,0xffe2b0,.55);
    const d=[aim[0]-x,aim[1]-y-4.4,aim[2]-z],q=cos(ry),e=-sin(ry);
    for(const [u,v,k] of [[1,0,1],[.3,1,.6]])beam.sheet(1,8,(a,t)=>{const p=(a-.5)*(w*.8+t*1.4),o=k*(1-t)**.7;return [x+d[0]*t+q*p*u,y+4.4+d[1]*t+p*v,z+d[2]*t+e*p*u,paint(0xffe6bc,0,.17*o+.03)];},P.black);
}
export function* concourse(params){
    const s=new Stage(params,5201),{b,t,deck,glow,r}=s,PAD=[-3.6,-4.4],R=9.8,A=[4.6,5.0,-33.6],B=[14.6,4.1,-30];
    deck.quad([-32,0,25],[34,0,25],[34,0,-34],[-32,0,-34],C.deck);
    cliff(s,{h:a=>14.5+9*smooth(-.35,.75,a)+2.4*sin(a*5+1)-5.5*smooth(-.1,-.55,a),flat:[[.155,.24],[.51,.22]],from:-1.4,to:1.35,hole:[A[0],A[1],6.5]});
    // The far side of the basin stands in full sun.
    cliff(s,{radius:240,h:a=>48+15*sin(a*7)+8*sin(a*17),from:-1.5,to:1.3,seg:90,rows:7,glow:1.1,base:-10,tone:[.60,.78,.82],dark:[.05,.16,.20]});yield;
    vault(b,glow,...A,6.0,-.10,true);vault(b,glow,...B,4.6,-.42,false);yield;
    // Hexagonal pad: heated grid, moss border and six frost lamps.
    slab2(t,PAD,R);
    b.ghost(()=>{for(let i=0;i<6;i++){const a=i*TAU/6+PI/6,x=PAD[0]+sin(a)*R,z=PAD[1]+cos(a)*R;b.lathe(x,0,z,[[.5,0],[.5,.25],[.3,.4],[.22,1.0],[.34,1.05],[.34,1.2]],6,C.white);b.lathe(x,1.2,z,[[.24,0],[.28,.4],[0,.5]],6,C.pale);glow.add(x,1.4,z,.9,0x9feeff,.55);s.cool([x,1.7,z],2.0,5,.4);}
        for(let i=0;i<6;i++){const a=i*TAU/6+PI/6,c=a+TAU/6;strut(b,[PAD[0]+sin(a)*(R-.0),.1,PAD[1]+cos(a)*(R)],[PAD[0]+sin(c)*R,.1,PAD[1]+cos(c)*R],.42,C.moss,.2);}});
    for(const [u,v] of [[-1.5,-1.9],[1.5,-1.9],[-1.5,1.9],[1.5,1.9]]){b.box(PAD[0]+u,.08,PAD[1]+v,1,.16,1.2,C.dark,.04);b.box(PAD[0]+u,.24,PAD[1]+v,.55,.18,.7,C.moss,.04);}
    // Sled track from the open vault, past the pad.
    for(const k of [-1,1]){b.box(8.4+k*.8,.05,-5,.14,.1,36,C.steel,0);}for(let i=0;i<21;i++)t.box(8.4,.02,12-i*1.75,2.3,.04,.34,C.slate,0);
    const sled=s.prop(q=>{q.box(0,.42,0,2.0,.3,4.4,C.moss,.06);for(const k of [-1,1])for(const e of [-1.5,1.5])q.at(k*.8,.22,e,()=>q.lathe(0,-.09,0,[[0,0],[.22,0],[.22,.18],[0,.18]],12,C.dark),0,0,PI/2);for(let i=0;i<2;i++)for(let j=0;j<2;j++){q.at(-.46+i*.92,.58,-1.05+j*2.0,()=>{q.lathe(0,0,0,[[0,0],[.38,.04],[.42,.2],[.42,1.35],[.3,1.6],[0,1.66]],14,C.white);q.lathe(0,.5,0,[[.43,0],[.45,.05],[.45,.5],[.43,.55]],14,C.cyan);});}},{name:'cold-sled',cast:false});
    s.every(t0=>{const c=(t0%52)/52,k=c<.38?smooth(0,.38,c):c<.52?1:c<.9?1-smooth(.52,.9,c):0;sled.position.set(8.4,.1,mix(-18.4,8.2,k));});
    yield;
    // Cryogenic spheres and the pump house: coolant for half the system.
    for(const [x,z,q] of [[15.4,-15.6,3.4],[21.4,-13.4,3.7]]){
        b.ball(x,q+1.7,z,q,q,q,C.white,26);b.solid(x,q+1.7,z,q*.86,q*.86,q*.86,true);b.lathe(x,q+1.3,z,[[q*1.0,0],[q*1.06,.1],[q*1.06,.7],[q*1.0,.8]],30,C.moss);b.lathe(x,q+1.63,z,[[q*1.065,0],[q*1.075,.06],[q*1.065,.12]],30,C.cyan);
        b.ghost(()=>{for(let i=0;i<8;i++){const a=i*TAU/8+.2;b.rod([x+sin(a)*q*.86,0,z+cos(a)*q*.86],[x+sin(a)*q*.9,q+1.6,z+cos(a)*q*.9],.16,C.steel,7);const c=a+TAU/8;b.rod([x+sin(a)*q*.87,.3,z+cos(a)*q*.87],[x+sin(c)*q*.88,q+.6,z+cos(c)*q*.88],.06,C.steel,4);}
            b.lathe(x,q*2+1.6,z,[[.8,0],[.8,.5],[.3,.7],[.3,1.4],[0,1.4]],12,C.moss);b.tube(Array.from({length:19},(_,i)=>{const a=-.9+i*.12,k=i/18;return [x+sin(a)*(q+.35)*max(.35,sin(PI*(.5+.42*k))),1.4+k*(q*1.95),z+cos(a)*(q+.35)*max(.3,sin(PI*(.5+.42*k)))];}),.05,5,C.steel);});
        for(let i=0;i<5;i++)glow.drift(x+r(-2,2),q*2+2,z+r(-1,1),r(1,1.7),0x9fc8d0,.13,r(.4,.8),3.5,.6);
        s.blob(x,0,z,q*1.15,q*1.15,.6);
    }
    b.at(16.2,0,-8.6,()=>{b.box(0,1.35,0,5.4,2.7,3.2,C.white,.12);b.box(0,2.8,0,5.7,.3,3.5,C.moss,.06);b.box(-1.5,1.05,1.62,1.2,2.1,.08,C.amber,0);b.box(.9,1.6,1.63,2.2,.9,.07,C.amber,0);for(let i=0;i<4;i++)b.box(.07+i*.55,1.6,1.68,.06,.9,.05,C.dark,0);b.box(0,2.95,1.6,2.6,.6,.12,C.dark,.03);for(let i=0;i<3;i++)gauge(b,2.35,.7+i*.45,1.66,.15);b.ghost(()=>{for(const u of [-2,-1,2])pipe(b,[[u,2.9,-.4],[u,3.8,-.6],[u-.8,4.4,-3],[u-1.0,4.4,-6]],.19,u===2?C.moss:C.steel,1.5);});},-.42);
    // Dispatch lodge: a half-buried shell with a warm mouth.
    b.at(-17.2,0,-12.4,()=>{
        b.sheet(26,10,(u,v)=>{const a=(u-.5)*TAU,e=v*PI/2;return [sin(a)*cos(e)*5.2,sin(e)*4.5,cos(a)*cos(e)*5.2,floor(v*10)%2?C.white:C.frost];},C.white);b.solid(0,2,0,4.2,2,4.2,true);
        b.at(0,0,0,()=>{b.at(0,0,4.5,()=>{b.at(0,1.7,0,()=>b.at(0,0,0,()=>{b.lathe(0,-.7,0,[[1.75,0],[2.3,.05],[2.3,2.0],[1.75,2.1],[1.75,0]],26,C.moss);b.lathe(0,.5,0,[[1.74,0],[0,.02]],26,G(0xff9a44,1.0));},0,PI/2));b.box(0,1.2,.76,1.5,2.4,.14,C.slate,.03);b.box(0,1.35,.85,1.1,1.6,.04,C.amber,0);b.box(0,.06,1.7,3.4,.12,2,C.slate,.03);});},.62);
        b.ghost(()=>{b.lathe(-1,4.2,-1,[[.5,0],[.42,2.0],[.7,2.2],[.7,2.5],[0,2.7]],12,C.steel);for(let i=0;i<9;i++){const a=.62+(i-4)*.34;if(abs(i-4)<2)continue;b.at(sin(a)*4.85,1.75,cos(a)*4.85,()=>b.at(0,0,0,()=>{b.lathe(0,0,0,[[.55,0],[.78,.05],[.78,.25],[.55,.3]],14,C.moss);b.lathe(0,.12,0,[[.55,0],[0,.02]],14,C.amber);},0,PI/2),a);}});
        for(let i=0;i<6;i++)glow.drift(-18.2,6.7,-13.4,r(.7,1.4),0xb9a898,.2,r(.6,1),4,.7);
    });
    s.lamp([-14,2.2,-7.6],16,10,.7);s.lamp([16.4,2,-5.8],10,9,.7);s.blob(-17.2,0,-12.4,5.6,5.6,.5);
    // Cold cases waiting under a stretched windbreak.
    for(const [x,z,ry,n] of [[-15.4,1.2,.2,2],[-15.2,3.4,.1,1],[14.6,1.8,-.2,2],[17.3,.4,-.35,3],[13.9,4.8,.3,1]])for(let k=0;k<n;k++)box(b,x+.08*sin(k*5),k*1.32,z,2.1,1.3,1.5,[C.white,C.moss,C.frost][(k+n)%3],{ry:ry+.04*sin(k*3),stripe:C.cyan,light:C.pale});
    s.glow.add(-17.4,4,-4,0,0xffffff,0);
    for(const [x,z] of [[-13.6,8.6],[13.2,-4.4],[13.6,10.4]]){b.ghost(()=>{b.lathe(x,0,z,[[.3,0],[.3,.2],[.1,.4],[.08,4.4]],8,C.steel);b.rod([x,4.35,z],[x,4.5,z+1.4],.06,C.steel,5);b.lathe(x,4.2,z+1.4,[[.42,0],[.3,.3],[0,.36]],12,C.moss);b.lathe(x,4.19,z+1.4,[[.34,0],[0,.02]],12,C.amber);});glow.add(x,4.1,z+1.4,.9,0xffb060,.5);s.lamp([x,3.9,z+1.4],7,8,.6);}
    // Heliostats along the rim: two for the pad, one for the vault road.
    heliostat(s,-24,8.6,-30.5,[-6,0,-3],4.4);heliostat(s,-14.6,11,-37.8,[-2,0,-6],4.2);heliostat(s,20,22,-34,[8.4,0,-19],5);
    s.cool([PAD[0],9,PAD[1]],62,18,3);s.cool([8,8,-19],50,18,3);s.cool([4.4,5,-29],70,26,3);s.cool([14,4,-25],14,11,1);
    for(const z of [-22,-15])for(let i=0;i<8;i++)glow.drift(r(-22,24),.3,z+r(-4,4),r(1.6,3.0),0x5c94a0,.10,r(.05,.14),1.6,2.4);
    for(let i=0;i<60;i++)glow.drift(r(-20,22),r(8,12),r(-26,16),r(.018,.034),0xe6f8ff,.7,-r(.25,.6),9,1.4);
    // Coop flags stitched from old insulation.
    for(const [x,z] of [[-10.6,12.4],[10.1,-13]]){b.ghost(()=>b.rod([x,0,z],[x,6.4,z],.07,C.steel,6));s.soft.sheet(8,5,(u,v)=>[x+u*2.6,6.3-v*1.5-.1*sin(u*5),z+.16*sin(u*7)*u,{...cloth(v<.34?0xdbece9:v<.67?0x5c745f:0x8fd8e0),a:Math.round(10*u)}],C.rug,true);}
    s.walk=[visit(-12.4,18,-12.5,3.4,1.1,-3,-2.2),onward(visit(5.4,-27,5.6,-14.4,1.15,-2,.9),visit(5.6,-14.4,5.1,-9.6,1.1,16,1.3)),visit(12.3,16,10.9,3.4,1.1,2,1.2),visit(-9.6,-20,-10.4,-14.2,.9,7,-1.9),visit(11.2,-18,11.4,-5.0,.9,4,1.2),
        ...still([[-10.4,6.6,1.8],[-9.5,7.1,-2.0],[5.0,12.0,1.6],[14.6,-5.2,2.9],[6.6,-24.2,-.5],[-15.3,6.4,.4]])];
    s.person('crew',6.0,1.6,-1.1,'read',{tag:'ship',dress:{coat:0x5c745f,headgear:0xdbece9}});yield;s.person('docker',-11.6,1.0,1.7,'marshal',{dress:{vest:0x7ea486,coat:0xd8ded6}});yield;
    s.person('stock-traffic',12.8,7.9,-.9,'carry',{dress:{coat:0x7c9484}});yield;s.person('drifter',11.7,-2.2,2.8,'mug',{dress:{coat:0x49604f}});yield;
    s.lanes({from:[-212,31,-115],to:[212,36,-103],speed:8,start:182,bank:.1},{from:[205,20,-86],to:[-205,38,-110],speed:12,start:195,bank:-.18});
    s.mark('ship',[PAD[0],4.2,PAD[1]]);s.mark('bar',[-15.6,5.6,-9.4]);s.mark('market',[4.6,12.2,-31]);s.mark('services',[16.2,4.9,-8]);
    return yield* s.open({eye:[.6,4.5,22.6],aim:[.6,6.0,-8],level:-1.2,wet:1,volume:[[-32,0,-34],[32,22,25]],cell:1.0,ambient:[.008,.16],bounce:.42,sunAt:[0,4,-8],sunHalf:36,sunDepth:140,
        pad:{at:PAD,park:-2.5,leave:[-4,36,-78],lift:4.8,wash:0x9fcbd4,power:.3}});
}
function slab2(t,[x,z],R){
    const line=(q,w,p,y=.006)=>{for(let i=0;i<6;i++){const a=i*TAU/6+PI/6,c=a+TAU/6;strut(t,[x+sin(a)*q,y,z+cos(a)*q],[x+sin(c)*q,y,z+cos(c)*q],w,p,.008);}};
    line(R*.82,.34,C.white);line(R*.74,.1,C.moss);line(R*.40,.14,C.white);
    for(let i=0;i<6;i++)t.at(x,.006,z,()=>{t.box(0,0,R*.61,.5,.008,1.5,i%2?C.moss:C.white,0);for(let k=-2;k<3;k++)t.box(k*.7,.004,R*.92,.34,.012,.09,C.heat,0);},i*TAU/6);
}
// Rough-sawn blocks of ice around a round-headed hall.
function iceVault(b,w,h,z0,z1,n,{bricks=11,spring=1.9,glow=.10}={}){
    const d=(z0-z1)/n;
    for(let j=0;j<n;j++)for(let i=0;i<bricks;i++){const a=-PI/2+PI*(i+(j%2?.5:0))/bricks,c=a+PI/bricks*.97;if(c>PI/2+.02)continue;const f=(q,R)=>[sin(q)*(w+R),spring+cos(q)*(h-spring+R)],p=paint([0x6fb0c0,0x86c4d0,0x5a9cb0,0x9ad4da][(i*3+j*5)%4],K.glass,.9,glow+.06*((i*7+j*3)%4));
        const [x0,y0]=f(a,0),[x1,y1]=f(c,0),[x2,y2]=f(c,.9),[x3,y3]=f(a,.9);b.prism([[x0,y0],[x1,y1],[x2,y2],[x3,y3]],d*.97,p,0,0,z0-d*(j+.5));}
    for(const k of [-1,1])for(let j=0;j<n;j++)for(let i=0;i<3;i++)b.box(k*(w+.45),spring*(i+.5)/3,z0-d*(j+.5)+(i%2?d*.2:0),.9,spring/3*.97,d*.97,paint([0x5a9cb0,0x6fb0c0,0x86c4d0][(i+j)%3],K.glass,.9,glow+.04*((i+j*3)%3)),.04);
}
function basinOutside(s){
    cliff(s,{radius:210,h:a=>40+13*sin(a*7+1)+7*sin(a*17),from:-1.1,to:1.1,seg:70,rows:6,glow:1.1,base:-8,tone:[.60,.78,.82],dark:[.05,.16,.20]});
}
export function* bar(params){
    const s=new Stage(params,5301,{orb:[-.02,.09,-1]}),{b,t,deck,glow,r}=s;
    deck.quad([-6.4,0,8.4],[6.4,0,8.4],[6.4,0,-6],[-6.4,0,-6],paint(0x3a4d54,K.deck,.9,0,0,.4));
    b.box(0,-.4,1.5,13,.7,15,C.dark,.02);iceVault(b,5.2,4.6,8.2,-5.6,7,{bricks:13});yield;
    // End wall of drawn drawers around one great round window on Eider.
    const Z=-5.5,q=2.05;
    b.at(.9,2.35,Z,()=>{b.at(0,0,0,()=>{b.lathe(0,-.35,0,[[q,0],[q+.42,0],[q+.42,.62],[q+.2,.75],[q,.75],[q,0]],36,C.moss);b.lathe(0,.42,0,[[q+.02,0],[q+.12,.03],[q+.02,.06]],36,C.pale);},0,PI/2);b.ghost(()=>{for(let i=0;i<3;i++)b.at(0,0,.05,()=>b.box(0,0,0,q*2,.07,.1,C.white,0),0,0,i*PI/3+.2);for(let i=0;i<14;i++){const a=i*TAU/14;b.ball(sin(a)*(q+.3),cos(a)*(q+.3),.42,.05,.05,.04,C.steel,6);}});});
    for(let i=0;i<14;i++)for(let j=0;j<7;j++){const x=-4.55+i*.7,y=.38+j*.62,dx=x-.9,dy=y-2.35;if(Math.hypot(dx,dy)<q+.62||Math.hypot(x,max(0,y-1.9)*1.92)>5.1)continue;const lit=(i*5+j*3)%4;b.box(x,y,Z,.66,.58,.5,lit?C.frost:C.white,.02);b.box(x,y,Z+.27,.52,.43,.03,lit===1?paint(0x7deaff,K.glow,.4,.9):lit===2?paint(0x4f9db0,K.glow,.4,.55):lit===3?C.moss:C.amber,0);b.box(x,y-.12,Z+.31,.2,.03,.03,C.dark,0);}
    b.ghost(()=>{for(const [x,y,w,h] of [[-3.4,2.6,4.2,5.4],[4.6,2.6,3.2,5.4],[.9,.1,3.6,.5],[.9,5.0,3.6,.7]])b.box(x,y,Z-.5,w,h,.3,C.dark,0);});
    yield;
    // Light table: the basin in etched glass, every consignment a bright bead.
    const TX=.2,TZ=-.15;
    b.at(TX,0,TZ,()=>{b.lathe(0,0,0,[[.9,0],[.9,.08],[.42,.2],[.42,.72],[1.5,.86],[1.56,.90],[1.56,1.0],[1.44,1.0]],8,C.moss,TAU,PI/8);b.lathe(0,.985,0,[[1.44,0],[0,.004]],8,paint(0x9beaf4,K.glow,.4,1.0),TAU,PI/8);
        b.ghost(()=>{for(const [k,z] of [.9,.65,.4].entries())b.lathe(.1*k,1.0+.02*k,0,[[z+.03,0],[z,.014],[z-.03,0]],20,C.white);for(let i=0;i<7;i++){const a=i*2.4,x=sin(a)*.9*sqrt2(i),z=cos(a)*.9*sqrt2(i);b.rod([x,1,z],[x,1.12+.07*(i%3),z],.012,C.dark,4);b.ball(x,1.14+.07*(i%3),z,.045,.045,.045,i%3?C.amber:C.heat,7);}b.tube([[-1,1.02,.3],[-.4,1.03,.1],[.2,1.03,.5],[.9,1.02,-.2]],.018,5,C.deep);});});
    s.cool([TX,1.35,TZ],5.0,5.4,.35);glow.add(TX,1.1,TZ,2.2,0x7fe4f4,.20,0,.5);s.blob(TX,0,TZ,1.6,1.6,.6);
    // Heater alcove to port with fleece on the bench.
    b.at(-3.75,0,.3,()=>{b.box(-.35,.24,0,.95,.48,3.6,C.frost,.05);b.box(-.35,.5,0,.98,.09,3.5,C.wool,.04);b.box(-.78,.92,0,.16,.75,3.5,C.rug,.05);for(let i=0;i<4;i++)b.box(-.68,.86,-1.3+i*.87,.12,.42,.62,i%2?C.wool:cloth(0xa8b89c),.05);},.12);
    b.at(-2.3,0,-2.65,()=>{b.lathe(0,0,0,[[.55,0],[.55,.10],[.3,.16],[.3,.34],[.5,.44],[.52,.52]],18,C.dark);b.ghost(()=>{for(let i=0;i<5;i++)b.lathe(0,.5+i*.11,0,[[.30-.02*i,0],[.35-.02*i,.035],[.30-.02*i,.07]],18,C.heat);for(let i=0;i<8;i++){const a=i*TAU/8;b.tube([[sin(a)*.5,.5,cos(a)*.5],[sin(a)*.46,.8,cos(a)*.46],[sin(a)*.2,1.12,cos(a)*.2]],.016,5,C.steel,undefined,1,3);}b.lathe(0,1.1,0,[[.24,0],[.16,.1],[.14,3.6]],12,C.steel);});});
    glow.add(-2.3,.8,-2.65,1.3,0xff8a3c,.46,1);s.lamp([-2.3,1.0,-2.3],5.4,5.6,.3);s.blob(-2.3,0,-2.65,.6,.6,.6);
    // Dispatcher's desk, hewn from the wall and capped in timber.
    b.at(3.0,0,-1.55,()=>{b.box(0,.5,0,.7,1.0,3.2,C.frost,.06);b.box(0,1.03,0,.86,.08,3.4,{...P.oak},.02);b.box(-.37,.55,0,.05,.5,2.6,C.moss,.02);for(let i=0;i<4;i++)b.box(-.40,.55,-1.0+i*.66,.03,.34,.44,i%2?C.cyan:C.deep,0);b.at(.05,1.1,-1.0,()=>{b.box(0,.22,0,.12,.42,.6,C.dark,.02);b.box(-.07,.22,0,.02,.34,.5,paint(0x9beaf4,K.screen,.5,1.5,0,.3),0);});b.ghost(()=>{b.lathe(0,1.07,.9,[[.11,0],[.11,.03],[.03,.05],[.03,.36]],10,P.brass);b.lathe(-.04,1.38,.9,[[.17,0],[.09,.12],[0,.14]],12,C.moss);b.lathe(-.04,1.38,.9,[[.13,0],[0,.02]],12,C.amber);});},-.16);
    glow.add(3.0,1.4,-.65,.6,0xffb060,.4);s.lamp([2.9,1.5,-.6],1.6,3,.3);
    // Work board in moss-green steel; the coop's seal over the drawers.
    b.at(-3.85,0,-3.9,()=>{b.box(0,2.15,0,2.3,1.7,.16,C.moss,.04);b.box(0,2.15,.1,2.08,1.46,.03,P.black,0);b.box(0,2.15,.13,1.98,1.36,.02,paint(0xa8f2ff,K.flap,.5,1.5),0);for(const k of [-1,1])b.box(k*1.0,.7,0,.1,1.4,.12,C.steel,.01);b.box(0,3.06,.05,2.1,.08,.1,C.pale,0);},.62);
    b.ghost(()=>{for(let i=0;i<30;i++){const a=r(-1.25,1.25),z=r(-5,5.4),x=sin(a)*5.0,y=1.9+cos(a)*2.66,l=r(.12,.5);b.lathe(x,y-l+.12,z,[[0,0],[l*.09,l*.75],[l*.13,l]],6,C.ice);}});
    for(let i=0;i<5;i++){const z=5.6-i*2.5;b.ghost(()=>{b.rod([0,4.55,z],[0,3.86,z],.015,C.dark,4);b.lathe(0,3.62,z,[[.32,0],[.36,.04],[.2,.22],[0,.26]],14,C.moss);b.lathe(0,3.615,z,[[.29,0],[0,.02]],14,C.amber);});glow.add(0,3.55,z,.9,0xffb468,.32);s.lamp([0,3.3,z],2.3,5,.5);}
    basinOutside(s);yield;
    s.cool([.9,2.4,-4.4],5,6,1);s.cool([0,3.4,3],5,9,2);
    const table=1.02,spots=[{x:-3.72,z:.45,yaw:1.42,stance:'sit',job:'mug',table:.66},{x:.2,z:-2.15,yaw:.05,stance:'plant',job:'point',gaze:{pitch:.25,meet:.1}},{x:-1.75,z:.25,yaw:1.45,stance:'plant',job:'work',bench:1.08},{x:-3.72,z:-.68,yaw:1.35,stance:'sit',job:'talk',table:.62},{x:1.35,z:1.65,yaw:-2.35,stance:'plant',job:'listen'},{x:2.2,z:.55,yaw:2.3,job:'read'},{x:-1.4,z:-1.6,yaw:-2.5,stance:'plant',job:'mug'},{x:-3.9,z:2.3,yaw:1.6,job:'listen'}];
    s.person('stock-traffic',3.92,-1.62,-PI/2-.1,'read',{tag:'message',stance:'plant',dress:{coat:0x5c745f,sleeve:0x54695a}});yield;
    const rin=yield* s.company(spots);
    s.lanes({from:[-172,20,-94],to:[172,26,-94],speed:6,start:162,bank:.1},{from:[176,13,-90],to:[-176,18,-90],speed:8,start:166,bank:-.15});
    s.mark('missions',[-3.7,3.25,-3.7]);s.mark('guilds',[2.6,3.45,-5]);s.mark('message',[3.1,1.75,-1.6]);
    b;void table;
    return yield* s.open({rin,eye:[.5,1.95,7.1],aim:[-.12,1.62,-2],fov:63,level:-6,wet:.95,volume:[[-6.4,0,-6.2],[6.4,4.8,8.4]],cell:.29,ambient:[.012,.10],bounce:.5,gain:1.08,haze:.004,fogFar:3,sunAt:[0,1,0],sunHalf:10,sunDepth:60});
}
const sqrt2=i=>Math.sqrt((i+.6)/7);
export function* market(params){
    const s=new Stage(params,5401,{orb:[.05,.06,-1]}),{b,t,deck,glow,r}=s,W=5.9,FAR=-30;
    deck.quad([-13,0,10],[13,0,10],[13,0,FAR],[-13,0,FAR],C.deck);
    // Two walls of racking, four bays high, run back to the round door.
    const bays=9,pitch=3.7;
    for(const k of [-1,1])for(let i=0;i<=bays;i++){const z=-1.6-i*pitch;b.box(k*W,5.2,z,.24,10.4,.24,C.moss,.02);b.box(k*(W+3),5.2,z,.24,10.4,.24,C.deep,.02);if(i===bays)continue;
        for(let j=0;j<4;j++){const y=.35+j*2.5;b.box(k*W,y,z-pitch/2,.2,.22,pitch,j%2?C.moss:C.white,.01);b.box(k*(W+1.5),y,z-pitch/2,3,.10,pitch,C.slate,0);b.box(k*(W-.02),y+.02,z-pitch/2,.12,.07,pitch*.94,(i+j)%3?C.cyan:C.pale,0);
            for(let n=0;n<2;n++){if((i*7+j*5+n*3+(k>0?2:0))%7===0)continue;const c=(i*5+j*3+n+(k>0?1:0))%5,zz=z-pitch*(.27+n*.47);if(c===1){b.at(k*(W+1.15),y+.05,zz,()=>{b.lathe(0,0,0,[[0,0],[.62,.05],[.68,.25],[.68,1.5],[.5,1.85],[0,1.9]],14,C.white);b.lathe(0,.62,0,[[.69,0],[.71,.04],[.71,.5],[.69,.54]],14,C.cyan);});}else{const h=[1.9,0,1.55,1.75,1.3][c];b.box(k*(W+1.35),y+.1+h/2,zz,2.1,h,1.55,[C.white,C.white,C.moss,C.frost,M(0x9a6f45,.3)][c],.05);b.box(k*(W+.28),y+.1+h*.62,zz,.05,h*.26,.8,c===2?C.pale:C.deep,0);b.box(k*(W+.28),y+.24,zz+.5,.05,.09,.24,C.amber,0);}}}
        if(i%2)b.ghost(()=>b.rod([k*W,.4,z],[k*W,10.2,z-pitch],.04,C.steel,4));}
    yield;
    // Hoar on the ceiling pipes; ice shows between the frames.
    iceVault(b,9.6,11.6,1.5,FAR,9,{bricks:9,spring:3,glow:.04});
    b.ghost(()=>{for(const [x,y,q,p] of [[-2.6,9.5,.3,C.white],[-1.7,9.8,.2,C.moss],[2.4,9.6,.34,C.white],[3.4,9.3,.16,C.steel]]){b.rod([x,y,4],[x,y,FAR],q,p,9);for(let i=0;i<9;i++)b.lathe(x,y-q-.3,2-i*3.6,[[0,0],[.05,.24],[.08,.34]],5,C.ice);}});
    for(let i=0;i<8;i++){const z=1.5-i*4;b.box(0,8.9,z,3.4,.14,.3,C.dark,.02);b.box(0,8.82,z,3.1,.05,.18,C.pale,0);if(!s.lite||i%2)glow.add(0,8.6,z,2.0,0xaef0ff,.16,0,.3);s.cool([0,8,z],14,14,1.2);}
    vaultFrame(b,glow,[0,5.4,FAR],5.4);
    // Stacker crane rides floor and ceiling rails between the walls.
    for(const x of [-.55,.55])b.box(x,.05,-15,.12,.1,30,C.steel,0);b.box(0,8.6,-13.5,.3,.3,33,C.steel,.02);for(const k of [-1,1])t.box(k*2.6,.007,-13,.14,.006,33,k>0?C.moss:C.white,0);
    const mast=s.prop(q=>{q.box(0,.3,0,1.7,.5,3.4,C.moss,.08);for(const z of [-1.2,1.2]){q.box(0,4.4,z,.34,8,.34,C.white,.03);}for(let i=0;i<7;i++)q.box(0,1.2+i*1.15,-1.28,.6,.08,.14,C.steel,0);q.box(0,8.35,0,.7,.4,3,C.moss,.05);q.box(0,.62,1.72,.7,.16,.06,C.amber,0);},{name:'stacker',mirror:true});
    const car=s.prop(q=>{q.box(0,0,0,1.9,.22,2.0,C.dark,.04);q.box(0,.1,.98,1.7,.3,.08,C.amber,0);q.box(0,1.0,0,1.5,1.6,1.5,C.white,.05);q.box(0,1.15,.77,.8,.5,.04,C.cyan,0);for(const k of [-1,1])q.box(k*.86,1.0,.95,.09,2,.09,C.moss,.01);});
    s.every(q=>{const c=q/17,i=floor(c),f=smooth(.06,.5,c-i),g=smooth(.3,.8,c-i),h=n=>[-7.4,-14.8,-11.1,-22.2][((n%4)+4)%4],y=n=>[.7,5.7,3.2,5.7][((n%4)+4)%4],z=mix(h(i),h(i+1),f);mast.position.set(0,0,z);car.position.set(0,mix(y(i),y(i+1),g),z);});
    yield;
    // Trade counter to port: a chest of samples under clear lids.
    b.at(-5.35,0,1.5,()=>{b.box(0,.5,0,4.1,1.0,1.15,C.moss,.06);b.box(0,1.03,0,4.3,.09,1.35,C.white,.03);for(let i=0;i<4;i++){const x=-1.5+i;b.box(x,.54,.6,.84,.7,.05,C.white,.02);b.box(x,.54,.63,.62,.44,.03,[paint(0x7deaff,K.glow,.4,.8),C.amber,paint(0x9fe0a8,K.glow,.4,.7),C.cyan][i],0);}
        for(let i=0;i<5;i++)b.at(-1.65+i*.82,1.09,-.05,()=>{b.lathe(0,0,0,[[0,0],[.17,0],[.18,.04],[.18,.42],[.1,.52],[0,.53]],12,paint([0x8fe8f4,0xb8d89a,0xe8f4f0,0x8fe8f4,0xd9a860][i],K.glass,.95,.8));b.lathe(0,.5,0,[[.11,0],[.11,.09],[0,.1]],10,C.white);});
        b.ghost(()=>{for(const k of [-1,1])b.rod([k*1.95,1.05,-.4],[k*1.95,3.3,-.4],.05,C.steel,6);});b.box(0,3.2,-.38,4.3,.78,.14,C.dark,.03);b.box(0,3.2,-.3,4.1,.6,.03,paint(0x9beaf4,K.flap,.5,1.6),0);},.5);
    for(const [x,z,n,ry] of [[-10,-.1,3,.3],[-9.9,4.6,2,.6]])for(let k=0;k<n;k++)box(b,x,k*1.22,z,1.9,1.2,1.5,[C.white,C.moss,C.frost][(k+n)%3],{ry,stripe:C.cyan,light:C.pale});
    // Equipment bay to starboard: chillers and a pump rotor on the bench.
    b.at(5.5,0,1.3,()=>{b.box(0,.42,0,3.9,.84,1.3,C.slate,.05);b.box(0,.88,0,4.1,.09,1.45,C.steel,.02);b.at(-.7,1.3,0,()=>{b.at(0,0,0,()=>{b.lathe(0,-.9,0,[[0,0],[.34,0],[.36,.1],[.36,.55],[.5,.62],[.5,.86],[.36,.93],[.36,1.6],[.2,1.75],[0,1.75]],20,C.white);b.lathe(0,-.27,0,[[.51,0],[.53,.05],[.51,.1]],20,C.cyan);},0,0,PI/2);for(let i=0;i<10;i++)b.box(-.85+i*.075,0,0,.03,.86,.86,C.steel,0);});
        b.box(1.25,1.3,0,.9,.75,.8,C.moss,.05);b.box(1.25,1.36,.41,.6,.4,.03,paint(0x9beaf4,K.screen,.5,1.5,0,.7),0);
        b.at(0,0,-1.35,()=>{b.box(0,1.9,0,4.3,3.8,.24,C.deep,.03);for(let i=0;i<5;i++)for(let k=0;k<2;k++){const x=-1.7+i*.85,y=2.0+k*1.0;if((i+k)%2){b.at(x,y,.2,()=>b.lathe(0,-.3,0,[[0,0],[.2,.03],[.22,.12],[.22,.5],[.14,.62],[.05,.64],[.05,.74],[0,.74]],12,[C.white,C.moss,P.copper][(i+k)%3]));}else donut(b,x,y-.22,.3,.24,.08,[C.steel,P.copper][k],16,6);}
            b.at(-span('COLD GEAR',.36)/2,3.35,.18,()=>lettering(b,'COLD GEAR',0,0,0,.36,C.pale,.04,.3,.1));});
        tank(b,2.75,0,-.4,.55,2.4,C.white,{band:C.moss,feet:.3});tank(b,3.4,0,-1.2,.55,2.9,C.moss,{band:C.white,feet:.3});gauge(b,2.75,1.5,.16,.15);},-.5);
    s.lamp([-4.5,2.8,2.9],3.6,5,.4);s.lamp([4.6,2.9,2.7],4.4,5.4,.4);s.cool([-6,3,3],3,5,.6);s.lamp([0,5,7],5,12,1.2);
    basinOutside(s);yield;
    for(let i=0;i<26;i++)glow.drift(r(-5,5),r(.1,.3),r(-26,2),r(.9,1.8),0x7fb8c4,.09,r(.05,.15),1.2,1);for(let i=0;i<40;i++)glow.drift(r(-6,6),r(6,8),r(-20,7),r(.012,.022),0xe6f8ff,.6,-r(.12,.3),6,.7);
    s.walk=[visit(-1.6,7.4,-2.0,2.8,1.0,-1,-1.7),visit(-1.9,-22,-2.0,-5.0,1.2,-3,.8),onward(visit(2.8,-4.2,3.0,-12.6,1.05,1,1.5),visit(3.0,-12.6,3.0,-24,1.05,20,1.4)),visit(2.2,7.8,2.7,2.9,.9,3,1.3),visit(1.6,-26,1.55,-16.4,1.0,0,-1.5),
        ...still([[-3.3,-9.4,-1.4],[-3.2,-13.4,1.4],[-3.6,-3.6,-1.1]])];
    s.person('stock-traffic',-5.9,.55,.5,'offer',{tag:'commodities',stance:'plant',dress:{coat:0x5c745f}});yield;
    s.person('drifter',-3.6,3.4,-2.75,'listen',{dress:{coat:0x8a6844}});yield;s.person('docker',4.55,2.5,PI-.6,'work',{tag:'equipment',bench:1.0,dress:{vest:0x7ea486,coat:0xd8ded6}});yield;
    s.person('crew',3.1,-1.9,-1.9,'read',{dress:{coat:0x3f5a5c}});
    s.lanes({from:[-172,22,-94],to:[172,28,-94],speed:7,start:168,bank:.1});
    s.blob(-5.35,0,1.5,2.4,1.2,.55,.5);s.blob(5.5,0,1.3,2.4,1.2,.55,-.5);
    s.mark('commodities',[-5.2,4.1,1.3]);s.mark('equipment',[5.0,4.4,.6]);
    return yield* s.open({eye:[0,3.3,11.6],aim:[0,3.7,-4],fov:72,level:-6,wet:1,volume:[[-10.6,0,FAR],[10.6,11.4,10]],cell:.72,ambient:[.008,.08],bounce:.42,gain:1,haze:.005,fogFar:3,sunAt:[0,3,-10],sunHalf:24,sunDepth:90});
}
function vaultFrame(b,glow,[x,y,z],r){
    b.at(x,y,z,()=>{b.at(0,0,0,()=>{b.lathe(0,-.8,0,[[r,0],[r+1,0],[r+1,1.6],[r+.6,1.9],[r,1.9],[r,0]],40,C.white);b.lathe(0,.95,0,[[r+.05,0],[r+.3,.03],[r+.3,.14],[r+.05,.16]],40,C.pale);},0,PI/2);
        for(let i=0;i<9;i++)for(let j=0;j<7;j++){const u=-9+i*2.25,v=-5.4+j*2;if(Math.hypot(u,v)<r+1.1)continue;b.box(u,v+.5,-.4,2.2,1.95,.8,paint([0x5a9cb0,0x6fb0c0,0x86c4d0][(i+j)%3],K.glass,.9,.06),.04);}});
    glow.add(x,y,z+1,r*1.6,0x8fe9ff,.10);
}
