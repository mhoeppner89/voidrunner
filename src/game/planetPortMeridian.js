// Meridian Prime. A landing stage forty floors above a coastal megacity.
// Every hull and every crate clears Concord customs before it goes down.
import {Stage,still} from './planetPortStage.js';
import {P} from './opusHelixProps.js';
import {visit,onward} from './helixMotion.js';
import {lettering,M,G,K,TAU,mix,cloth,disc,poly,polyFloor,slab,strut,truss,rail,ring,box,lampPost,paint} from './planetPortKit.js';

const {sin,cos,PI,abs}=Math;
export const C={stone:M(0xc9ced4,.4,.3),pale:M(0x9aa5b2,.4,.4),navy:M(0x22344f,.5,.4),deep:M(0x131d31,.5,.3),steel:M(0x54657c,.5,.4),blue:M(0x6fa9c8,.5,.4),
    amber:G(0xffa348,1.5),soft:G(0xff9438,.75),ice:G(0x86d4ff,1.9),window:paint(0xffb469,K.glow,.4,.85),white:G(0xf4ead6,1.3),flag:cloth(0x24426e,6),gold:cloth(0xe0a848,6),red:G(0xff4a30,2.6,3),
    deck:paint(0x46536a,K.deck,.94,0,0,.62),glass:paint(0x6f9cc0,K.glass,.95,.2)};
export const GROUND=-150,EX=[-6.4,0,-36.5];

// One tower: stacked blocks, a lit crown and a warning lamp.
export function tower(s,x,z,w,d,h,{base=GROUND,turn=0,tone=0x2c3650,lit=.8,crown=0,steps=2}={}){
    // Keep the transit reserve open below both orbital taxi lanes.
    if(Math.abs(z+85)<Math.hypot(w,d)*.51+2&&h<150)h=Math.min(h,-17-base);
    const {city:q,glow,r}=s,skin=paint(tone,0,lit),dark=paint(tone,0,0);
    q.at(x,base,z,()=>{
        let y=0,u=w,v=d;
        for(let i=0;i<steps;i++){const k=i===steps-1?h-y:h*(i?.24:.55);q.box(0,y+k/2,0,u,k,v,skin,0);q.box(0,y+k+.5,0,u*1.03,1,v*1.03,dark,0);y+=k;u*=.76;v*=.78;}
        if(crown===1){for(const k of [-1,1])q.box(k*u*.42,y+h*.03,0,u*.10,h*.06,v,dark,0);q.box(0,y+h*.05,0,u*.7,h*.014,v*.7,paint(0xffc070,0,1),0);}
        else if(crown===2)q.lathe(0,y,0,[[u*.6,0],[u*.45,h*.05],[u*.12,h*.12],[0,h*.24]],4,dark,TAU,PI/4);
        else if(crown===3)q.lathe(0,y,0,[[u*.55,0],[u*.75,h*.02],[u*.75,h*.045],[u*.5,h*.06],[0,h*.065]],14,skin);
        if(crown)glow.add(x,base+h*(crown===2?1.24:1.07),z,1.6+h*.004,0xff4a38,.7,3);
    },turn);void r;
}
export function* cityscape(s,{shift=0,clear=[-9,25],near=true}={}){
    const {r,glow}=s,tones=[0x2b3552,0x36405c,0x243150,0x40425a,0x2f3a4a,0x4a4452];
    // Two walls of towers make a canyon that opens on the bay.
    if(near)for(const [x,z,w,d,h,c,k] of [[-58,-62,24,22,196,1,2],[-92,-108,30,30,232,2,3],[62,-66,26,24,204,3,2],[96,-109,34,30,246,1,3],[-46,-128,20,20,168,2,2],[70,-150,26,26,190,2,2],[124,-52,30,40,214,0,2],[-118,-46,34,34,190,0,2]])tower(s,x+shift,z,w,d,h,{tone:tones[(k+c+h)%6],crown:c,steps:k,turn:.12*sin(x)});
    for(let i=0;i<(s.lite?46:78);i++){const a=r(-1.25,1.25),q=r(150,460),x=sin(a)*q+shift,z=-cos(a)*q;if(x>clear[0]*q*.022&&x<clear[1]*q*.022)continue;const h=r(46,150)*(1-.35*q/460);tower(s,x,z,r(15,34),r(15,32),h,{tone:tones[i%6],crown:i%5===0?1+i%3:0,steps:1+i%2,turn:r(-.2,.2),lit:.95});}
    yield;
    // Roofs of the lower city fill the canyon below eye level.
    for(let i=0;i<34;i++){const z=-r(46,330),x=r(-34,86)+(-z*.05);tower(s,x+shift,z,r(13,26),r(13,26),r(84,132)-z*.02,{tone:tones[i%6],crown:i%4===0?1:0,steps:1+i%2,turn:r(-.3,.3),lit:1});}
    for(let i=0;i<46;i++){const x=r(-150,240),z=r(-420,-190);s.city.box(x+shift,GROUND+9,z,r(14,34),r(12,42),r(12,30),paint(tones[i%6],0,.8),0);}
    // The sister cities keep their waterfronts lit right round the bay.
    for(let i=0;i<60;i++){const u=i/59,x=mix(-900,1250,u);glow.add(x,GROUND+10+6*sin(i*3),-1650+260*sin(u*PI*1.4),26,0xff9a3c,.40+.2*sin(i*5),0,.35);}
}
export function cityTraffic(s,shift=0){
    const S=[];for(let i=0;i<7;i++){const y=[-34,-22,-52,6,14,-70,-12][i],z=[-78,-116,-140,-180,-240,-170,-210][i],k=i%2?1:-1;S.push([[-k*190+shift,y,z],[k*190+shift,y+4*k,z-30*k],s.lite?14:24,9+i*1.6,.42,k>0?0xffc890:0xff6c48,2.4]);}
    S.push([[10+shift,-70,-20],[34+shift,-90,-420],20,12,.5,0xffd6a4,2.4],[[30+shift,-88,-420],[4+shift,-66,-20],20,12,.5,0xff5b3c,2.2]);
    s.climate.streams(s.scene,S,s.r);
}
// A Concord banner with its eight-pointed star.
export function banner(s,x,y,z,w,h,ry=0){
    const q=s.soft;q.at(x,y,z,()=>{q.sheet(6,12,(u,v)=>[(u-.5)*w,-h*v-(v>.99?.35*(1-abs(u-.5)*2):0),.06*sin(u*7+v*5)*v,{...cloth(u<.08||u>.92?0xd9a94e:0x223f6e),a:Math.round(6*v)}],C.flag,true);
        for(let i=0;i<8;i++){const a=i*TAU/8,l=(i%2?.22:.36)*w;q.at(0,-h*.34,.07,()=>q.prism([[-.05*w,0],[.05*w,0],[0,l]],.012,C.gold),0,0,a);}
        q.box(0,-h*.72,.08,w*.5,.08*w,.012,C.gold,0);q.box(0,-h*.79,.08,w*.34,.05*w,.012,C.gold,0);},ry);
    s.t.box(x,y+.03,z,w+.2,.08,.08,P.brass,.02);
}
export function* concourse(params){
    const s=new Stage(params,4201,{}),{b,t,deck,glow,r}=s,PAD=[8.4,-3.4],R=10.4;
    // Terrace, pad and what holds them up.
    const plaza=[[-34,25],[-1.4,25],[-1.4,8.5],[-1.2,-14],[-3.6,-23],[-34,-23]];
    slab(b,0,-.02,0,plaza,1.1,C.steel,C.pale);polyFloor(deck,0,0,0,[],C.deck);
    deck.quad([-34,0,25],[-1.4,0,25],[-1.4,0,-14],[-34,0,-14],C.deck);deck.quad([-34,0,-14],[-1.4,0,-14],[-3.6,0,-23],[-34,0,-23],C.deck);
    polyFloor(deck,PAD[0],0,PAD[1],poly(8,R,PI/8),C.deck);
    slab(b,PAD[0],-.02,PAD[1],poly(8,R+.1,PI/8),.8,C.navy,C.stone);
    b.lathe(PAD[0],-.62,PAD[1],[[R+.16,0],[R+.3,.1],[R+.3,.3],[R+.16,.4]],8,C.ice,TAU,PI/8);
    b.lathe(PAD[0],-8.6,PAD[1],[[2.2,0],[3.2,2.6],[R-2.6,6.6],[R-.8,7.6]],8,C.deep,TAU,PI/8);
    b.ghost(()=>{for(let i=0;i<8;i++){const a=i*TAU/8+PI/8,x=sin(a),z=cos(a);strut(b,[PAD[0]+x*(R-.2),-.9,PAD[1]+z*(R-.2)],[PAD[0]+x*3,-7.4,PAD[1]+z*3],.34,C.stone);
        b.lathe(PAD[0]+x*(R-.25),0,PAD[1]+z*(R-.25),[[.24,0],[.24,.5],[.15,.62],[.15,.95],[0,1]],8,C.navy);b.box(PAD[0]+x*(R-.25),.78,PAD[1]+z*(R-.25),.34,.1,.34,C.ice,.02);glow.add(PAD[0]+x*(R-.25),.8,PAD[1]+z*(R-.25),.55,0x7fd0ff,.6);}
        truss(b,[-6,-3.4,-3],[PAD[0]-2,-3.4,PAD[1]],3,3,C.steel);});
    // Painted approach: a double octagon and a lead-in from the bay.
    for(const [q,w,p] of [[8.4,.22,M(0xe7e2d2,.3)],[7.7,.1,M(0x6fb4d6,.4)],[4.4,.16,M(0xe7e2d2,.3)]]){const o=poly(8,q,PI/8);for(let i=0;i<8;i++){const a=o[i],c=o[(i+1)%8];strut(t,[PAD[0]+a[0],.004,PAD[1]+a[1]],[PAD[0]+c[0],.004,PAD[1]+c[1]],w,p,.008);}}
    for(const [u,v] of [[-1.5,-1.9],[1.5,-1.9],[-1.5,1.9],[1.5,1.9]]){b.box(PAD[0]+u,.08,PAD[1]+v,1,.16,1.2,C.deep,.04);b.box(PAD[0]+u,.24,PAD[1]+v,.55,.18,.7,C.blue,.04);}
    rail(b,ring(PAD[0],PAD[1],R-.1,PI/8,PI*5/8,2),1.05,C.steel,C.stone,1.6);rail(b,[[-1.55,24],[-1.55,9]],1.05,C.steel,C.stone,1.8);
    yield;
    // Customs hall: tall white fins, warm glass between them and a roof that
    // reaches over the inspection lanes.
    b.at(-15.4,0,-9,()=>{
        b.box(-4.6,8.5,0,8,17,30,C.navy,.1);b.box(-.5,7.2,0,.3,12.6,27,C.window,0);
        for(let i=0;i<11;i++){const z=-13.5+i*2.7;b.prism([[0,0],[1.5,0],[2.9,14.2],[0,14.2]],.34,C.stone,0,0,z);for(const y of [3.1,6.1,9.1,12.1])b.box(1.2+y*.05,y,z,1.7+y*.13,.07,.4,C.deep,0);b.box(1.56,.35,z,.2,.7,.5,C.navy,.02);if(i<10){for(const y of [4.4,8.2,11.8])b.box(-.15,y,z+1.35,.45,.26,2.4,C.steel,0);for(let k=0;k<3;k++)b.box(-.1,6.3+k*3.7,z+1.35,.42,3.2,.07,C.deep,0);}}
        for(let i=0;i<10;i++){const z=-12.15+i*2.7;if(i%3===1){b.box(.2,1.5,z,.5,3,2,C.amber,0);b.box(.55,3.1,z,1.3,.18,2.3,C.stone,.03);}else b.box(.05,1.7,z,.6,3.4,2.4,C.deep,.02);}
        b.prism([[-9,0],[6.6,.5],[6.6,1.0],[-9,1.9]],31,C.stone,0,14.2,0,C.pale);b.box(3.2,14.32,0,5.6,.08,29,C.navy,0);
        for(let i=0;i<6;i++){b.box(3.1,14.28,-12.5+i*5,5,.05,.34,C.white,0);}
        b.box(6.65,14.95,0,.12,.4,31,C.ice,0);
        // Upper block and mast above the roofline.
        b.box(-4.4,21,2,7.4,10,16,C.stone,.1);for(let i=0;i<7;i++)for(let k=0;k<3;k++)b.box(-.66,18.3+k*2.7,-4+i*2.05,.12,1.7,1.5,(i*3+k)%4?C.soft:C.deep,0);
    },.10);
    for(const [z,y] of [[2.6,11.6],[-5.5,11.6],[-13.4,11.6]])banner(s,-11.2+z*.1,y,-9+z,1.7,5.4,PI/2-.35);
    // The lounge hangs off the hall like a lit ship's bridge.
    b.at(-10.2,8.0,-15.5,()=>{b.lathe(0,-1.3,0,[[0,0],[2.6,.5],[4.3,1.1],[4.55,1.5]],28,C.stone);b.lathe(0,.2,0,[[4.2,0],[4.35,2.1]],28,C.window);b.ghost(()=>{for(let i=0;i<20;i++){const a=i*TAU/20;b.rod([sin(a)*4.4,.1,cos(a)*4.4],[sin(a)*4.55,2.4,cos(a)*4.55],.07,C.deep,4);}});b.lathe(0,2.3,0,[[4.7,0],[5.1,.18],[4.9,.5],[2,.95],[0,1]],28,C.navy);b.lathe(0,2.42,0,[[5.02,0],[5.14,.06],[5.02,.12]],28,C.amber);b.lathe(0,3.2,0,[[1.1,0],[1,.7],[0,.72]],14,C.stone);b.rod([0,-1.2,0],[-3.4,-4.6,-1],.5,C.steel,8);});
    yield;
    // Three inspection arches across the terrace: travellers left and right,
    // baggage and small freight through the middle on a belt.
    for(const [i,x] of [-10.9,-7.7,-4.5].entries())b.at(x,0,-8,()=>{for(const k of [-1,1]){b.box(k*1.34,1.55,0,.4,3.1,1.1,C.stone,.06);b.box(k*1.12,1.5,0,.05,2.7,.6,C.ice,0);b.box(k*1.34,1.6,.56,.14,2.3,.03,C.ice,0);}b.box(0,3.3,0,3.2,.62,1.3,C.navy,.08);b.box(0,3.3,.67,1.9,.26,.03,i===1?G(0xffa348,2):C.ice,0);b.box(0,2.96,0,2.2,.05,.7,C.ice,0);glow.add(x,1.6,-7.6,2.0,0x5fb6ff,.13,0,1.1);});
    b.box(-7.7,.42,-8,1.5,.5,9.4,C.deep,.05);b.box(-7.7,.70,-8,1.2,.06,9.3,P.black,.01);for(const k of [-1,1])b.box(-7.7+k*.72,.74,-8,.1,.12,9.4,C.blue,.02);
    for(const [z,w,h,p] of [[-11.6,.9,.6,C.blue],[-5.6,1,.5,M(0xb46a3c,.3)],[-4.2,.7,.7,C.pale]])box(b,-7.7,.72,z,w,h,.8,p,{stripe:C.stone});
    for(const [x,y,z,w,h,d,p,ry] of [[-3.3,0,-18.4,2.4,1.5,1.5,C.navy,.1],[-3.4,1.5,-18.4,1.9,1.1,1.3,C.blue,.16],[-13.2,0,13.0,2.5,1.5,1.6,C.steel,.3],[-12.6,0,16,1.5,1.2,1.4,C.navy,-.2]])box(b,x,y,z,w,h,d,p,{ry,stripe:M(0xe0a040,.3),light:C.ice});
    // The exchange stands at the foot of the next tower: three lit tiers
    // under a running price band.
    b.at(...EX,()=>{
        for(const [i,[q,y,h]] of [[7.4,0,4.4],[6.7,4.4,3.8],[6,8.2,3.6]].entries()){b.lathe(0,y,0,[[q-.9,0],[q-.9,h]],32,C.window);b.lathe(0,y+h-.7,0,[[q-.6,0],[q+.35,.12],[q+.35,.62],[q-.3,.72]],32,C.stone);for(let k=0;k<15;k++){const a=-1.5+k*.215;b.at(sin(a)*(q-.6),y+h*.44,cos(a)*(q-.6),()=>b.box(0,0,0,.2,h*.9,.4,C.stone,.03),a);if(k%2)b.at(sin(a+.1)*(q-.8),y+1.2,cos(a+.1)*(q-.8),()=>b.box(0,0,.1,.9,1.5,.1,[C.deep,C.amber,C.blue][(k+i)%3],0),a);}}
        b.lathe(0,4.02,0,[[7.78,0],[7.86,.05],[7.86,.5],[7.78,.55]],32,G(0xffa33c,1.9,4));b.lathe(0,11.8,0,[[6.6,0],[6.9,.3],[6.4,.9],[4.4,1.2]],32,C.navy);
        b.lathe(0,12.6,0,[[4.3,0],[4.3,46]],20,C.navy);for(let i=0;i<15;i++)b.lathe(0,14+i*3,0,[[4.33,0],[4.38,.05],[4.38,1.3],[4.33,1.35]],20,i%4===2?C.deep:C.soft);b.lathe(0,58,0,[[4.9,0],[5.4,.6],[0,1.4]],20,C.stone);
    });
    slab(b,EX[0],-.02,EX[2],poly(20,9.6),1,C.steel,C.pale);disc(deck,EX[0],0,EX[2],9.5,C.deck,40);slab(b,-8,-.03,-26,[[-3.4,4],[3.4,4],[3.4,-4],[-3.4,-4]],.7,C.steel);deck.quad([-11.4,0,-23],[-4.6,0,-23],[-4.6,0,-30],[-11.4,0,-30],C.deck);
    yield;
    // Garage tower to starboard: hulls are parked in the wall like books.
    b.at(26.5,0,-13,()=>{
        b.box(5,4,0,8,54,17,C.navy,.1);for(let y=-3;y<5;y++)for(let i=0;i<2;i++){const z=-4+i*8,h=y*4.7+1;b.box(1.1,h+2,z,.5,3.6,6.9,y===0?C.amber:(y*3+i)%4===1?C.soft:C.deep,0);b.box(.6,h-.2,z,2.6,.34,7.6,C.stone,.04);if((y+i)%3===1){b.at(.7,h+.9,z,()=>{b.prism([[-2.3,0],[2.5,0],[1.6,.8],[-1.6,1.1]],1.6,[C.blue,C.pale,M(0xa65a3a,.4)][(y+i+9)%3]);b.box(.4,.95,0,1.2,.5,1.1,C.deep,.1);});}}
        for(const z of [-8.4,0,8.4])b.box(.7,4,z,1.6,54,.7,C.stone,.06);
        b.box(-.6,7.3,-4,.4,.5,9,C.amber,0);b.box(-1.4,9.9,0,.5,1.7,6.2,C.navy,.05);b.at(-1.68,9.45,-1.95,()=>lettering(b,'DOCKS',0,0,0,.9,G(0xffc066,2.3),.07,.3,.1),-PI/2);
    },-.18);
    b.ghost(()=>truss(b,[17,-2.4,-6],[24,-2.4,-10],3,2.4,C.steel));slab(b,20.4,-.02,-8.2,[[-3.6,3.6],[3.4,2.2],[4.4,-3.6],[-3,-2.8]],.7,C.steel,C.pale);polyFloor(deck,20.4,0,-8.2,[[-3.6,3.6],[3.4,2.2],[4.4,-3.6],[-3,-2.8]],C.deck);
    yield* cityscape(s);yield;
    // Maglev: one line threads the canyon below the stage.
    const lineZ=-85,level=-12;
    b.ghost(()=>{
        b.rod([-212,level,lineZ],[212,level,lineZ],1.1,C.pale,6);
        b.rod([-212,level+1.1,lineZ],[212,level+1.1,lineZ],.18,C.ice,5);
        for(let x=-200;x<=200;x+=40)b.box(x,(level+GROUND)/2,lineZ,2.4,level-GROUND,2.4,C.steel,0);
    });
    const train=s.prop(q=>{for(let i=0;i<5;i++){q.at(0,0,-i*9.4,()=>{q.box(0,1.7,0,2.7,2.6,9,C.stone,.5);q.box(0,2.1,0,2.76,.8,8.2,C.window,0);q.box(0,.7,0,2.8,.3,9,C.blue,0);});}q.box(0,1.6,4.7,2,1.4,.3,C.white,.1);},{mirror:false});
    train.rotation.y=PI/2;
    s.every(t=>train.position.set(-204+(t*21.6+132)%456,level+1.1,lineZ));
    cityTraffic(s);
    for(const [x,z] of [[-3.1,15],[-3.1,5.6],[-20,17]])lampPost(b,glow,x,0,z,4.2,C.deep,0xffc890);
    b.at(-6.6,0,18.8,()=>{b.box(0,.24,0,4.6,.48,1.4,C.stone,.06);b.box(0,.5,0,4.4,.06,1.2,C.deep,.02);b.box(0,.12,.72,4.4,.06,.04,C.ice,0);},.12);
    // Lamps for the baked volume.
    for(const z of [-17,-9,-1,6])s.lamp([-12,8,z],9,13,1.4);for(const x of [-10.9,-7.7,-4.5])s.cool([x,2,-7.6],3.2,6,.5);s.lamp([-7,3,-27],26,15,1);s.lamp([22.5,2,-10],16,11,1);s.lamp([-7.4,9,-12],16,13,1.2);
    for(const [x,z] of [[-3.1,15],[-3.1,5.6]])s.lamp([x,4,z],5,7,.6);s.cool([20,40,10],700,220,9);s.cool([-10,46,-30],560,220,9);
    s.walk=[visit(-10.9,-19,-10.9,15.6,1.15,-4,1.0),onward(visit(-5.6,-16.4,-4.5,-3.2,1.1,3,1.4),visit(-4.5,-3.2,-3.4,3.4,1.0,22,1.5)),visit(-9.4,22,-9.2,3.4,1.2,1,2.9),visit(-11.9,3.4,-11.9,-3.4,.9,9,3.0),visit(-9.4,-27,-9.5,-13.6,1.05,6,1.6),
        ...still([[-8.6,-29,.3],[-7.6,-29.2,-1.0],[-2.7,-1.0,1.3],[-6.0,8.6,.7],[-5.2,8.9,-1.9],[-12.2,7.4,1.9],[-3.3,-12.8,.4]])];
    // People first, then the open sky above them.
    const spec={eye:[-4.2,6.0,22.4],aim:[1.0,5.0,-8],level:GROUND,wet:1.0,volume:[[-34,0,-34],[24,18,25]],ambient:[.012,.42],bounce:.5,cell:.95,sunAt:[0,3,-6],sunHalf:30,
        city:{lit:.46,glow:1.0,up:[.20,.27,.52],edge:[1.05,.42,.24],from:[.1,.08,-1],mix:.2},
        pad:{at:PAD,park:2.5,leave:[15,15,-74],lift:4.6,wash:0x8ea6c4}};
    s.person('crew',4.0,2.0,1.15,'read',{tag:'ship'});yield;s.person('docker',.2,1.6,1.9,'marshal',{dress:{vest:0x2f6f9a}});yield;
    s.person('stock-traffic',-6.1,-3.5,-.6,'read',{stance:'plant',dress:{coat:0x24426e}});yield;s.person('drifter',-7.6,12.4,.55,'listen',{dress:{coat:0x7a4a34}});yield;s.person('lane-patron',-6.7,13.2,-2.4,'talk',{dress:{coat:0x35506e}});yield;
    s.lanes({from:[-263,24,-150],to:[263,34,-120],speed:11,start:233,bank:.12},{from:[170,12,-86],to:[-170,20,-86],speed:15,start:170,bank:-.2});
    s.mark('ship',[PAD[0],4.4,PAD[1]]);s.mark('bar',[-10.2,12,-14]);s.mark('market',[-6,6.6,-28]);s.mark('services',[24.6,11.6,-12]);
    return yield* s.open(spec);
}
export {bar} from './planetPortMeridianHalls.js';
export {market} from './planetPortMeridianHalls.js';
