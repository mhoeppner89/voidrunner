// Azure Reach's own building stock: lime-washed terraces, sea-glass domes,
// orchard planting, harvest gear and the rounds of the people who tend it.
import {Mesh} from 'three';
import {Build,K,paint,tint,random,smooth} from './opusHelixKit.js';
import {P,lettering} from './opusHelixProps.js';

const {sin,cos,PI,abs,min,max,sqrt,hypot,floor}=Math;
export const TAU=PI*2,mix=(a,b,t)=>a+(b-a)*t;
export const C={
    lime:paint(0xe2dccb,K.metal,.26,0,0,.28),chalk:paint(0xc4bfae,K.metal,.24,0,0,.5),stone:paint(0x8b8a80,K.metal,.22,0,0,.6),
    teal:paint(0x1f7a78,K.metal,.5,0,0,.5),deep:paint(0x14464c,K.metal,.5,0,0,.5),navy:paint(0x1b2c42,K.metal,.4,0,0,.5),
    glass:paint(0x2f9a98,K.glass,.95,.10),pane:paint(0x8fd8d4,K.glass,.95,.22),
    teak:paint(0x85542c,K.wood,.34),drift:paint(0x9b7f5c,K.wood,.22),coral:paint(0xd0603c,K.metal,.34,0,0,.6),corn:paint(0xd9a12f,K.metal,.36,0,0,.8),
    sail:paint(0xe6d9b8,K.cloth,.1),aqua:paint(0x2a8f8c,K.cloth,.12),brick:paint(0xb4532f,K.cloth,.1),rope:paint(0xb79a68,K.cloth,.08),
    soil:paint(0x3b2a1c,K.cloth,.05),leaf:paint(0x3f7d35,K.cloth,.3),lime2:paint(0x8aa83a,K.cloth,.26),olive:paint(0x5a6f38,K.cloth,.2),pine:paint(0x1f5238,K.cloth,.25),
    hearth:paint(0xffb566,K.glow,.4,1.35),lagoon:paint(0x55e4d6,K.glow,.4,1.6),
};
export const disc=(b,x,y,z,r,p,n=48,inner=0,from=0,arc=TAU)=>b.sheet(n,1,(u,v)=>{const a=from-u*arc,R=inner+(r-inner)*v;return [x+sin(a)*R,y,z+cos(a)*R];},p);
export function azureSign(b,x,y,z,size,p,r=.05,back=.16){
    // The shared alphabet has no U.
    const gap=.32;let u=lettering(b,'AZ',x,y,z,size,p,r,gap,back)+gap*size;
    const cup=[[0,1],[0,.3],[.09,.08],[.3,0],[.51,.08],[.6,.3],[.6,1]].map(([a,h])=>[u+a*size,y+h*size,z]);
    b.ghost(()=>{b.tube(cup,r,6,p);b.rod(cup[0],[cup[0][0],cup[0][1],z-back],r*.7,P.black,5);});
    return lettering(b,'RE',u+(.6+gap)*size,y,z,size,p,r,gap,back);
}
export const azureSpan=size=>size*(.7+.32+.6+.32+.6+.32+.64+.32+.56);

export function rail(b,pts,h=1.02,every=1.5){
    b.ghost(()=>{for(let i=1;i<pts.length;i++){
        const [x0,z0,y0=0]=pts[i-1],[x1,z1,y1=0]=pts[i],l=hypot(x1-x0,z1-z0),n=max(1,Math.round(l/every));
        b.rod([x0,y0+h,z0],[x1,y1+h,z1],.038,C.teak,7);
        for(const k of [.32,.6])b.rod([x0,y0+h*k,z0],[x1,y1+h*k,z1],.012,P.steel,5);
        for(let k=0;k<=n;k++){const t=k/n,x=mix(x0,x1,t),y=mix(y0,y1,t),z=mix(z0,z1,t);b.lathe(x,y,z,[[.055,0],[.055,.05],[.024,.09],[.024,h-.09],[.05,h-.03]],7,C.lime);}
    }});
}
export function arcPoints(x,z,r,a0,a1,n,y){return Array.from({length:n+1},(_,i)=>{const a=mix(a0,a1,i/n);return y===undefined?[x+sin(a)*r,z+cos(a)*r]:[x+sin(a)*r,y,z+cos(a)*r];});}
export function dome(b,x,y,z,r,{rise=.86,ribs=10,skin=C.glass,seg=30,crown=true,warm=true}={}){
    const k=Array.from({length:9},(_,i)=>{const a=PI/2*i/8;return [max(0,cos(a))*r,sin(a)*r*rise];});
    b.lathe(x,y,z,[[r*1.05,-r*.10],[r*1.08,-r*.03],[r*1.05,r*.05],[r,r*.05]],seg,C.lime);
    if(warm)b.lathe(x,y-r*.075,z,[[r*1.062,0],[r*1.082,r*.025]],seg,C.hearth);
    b.lathe(x,y,z,k,seg,skin);
    b.ghost(()=>{for(let i=0;i<ribs;i++){const a=i*TAU/ribs+.17;b.tube(k.slice(0,8).map(([R,h])=>[x+sin(a)*R*1.012,y+h*1.012,z+cos(a)*R*1.012]),r*.022,5,C.lime);}
        for(const i of [3,6])b.lathe(x,y+k[i][1],z,[[k[i][0]*1.005,-r*.016],[k[i][0]*1.03,0],[k[i][0]*1.0,r*.016]],seg,C.lime);
        if(crown){b.lathe(x,y+r*rise*.965,z,[[r*.22,0],[r*.24,r*.05],[r*.15,r*.11],[r*.13,r*.25],[r*.17,r*.28],[0,r*.42]],12,C.lime);b.rod([x,y+r*(rise+.3),z],[x,y+r*(rise+.72),z],r*.014,P.brass,5);b.ball(x,y+r*(rise+.74),z,r*.03,r*.03,r*.03,P.red,6);}});
}
export function pylons(b,x,z,r,n,top,bottom,w=.55){
    b.ghost(()=>{for(let i=0;i<n;i++){const a=i*TAU/n+.4,u=x+sin(a)*r,v=z+cos(a)*r;
        b.lathe(u,bottom,v,[[w*1.5,0],[w*1.5,.8],[w,1.3],[w,top-bottom-.6],[w*1.45,top-bottom]],10,C.chalk);b.lathe(u,bottom+1.35,v,[[w*1.04,0],[w*1.04,.5]],10,C.olive);
        const c=a+TAU/n;b.rod([u,bottom+1.6,v],[x+sin(c)*r,top-.5,z+cos(c)*r],w*.22,P.iron,5);}});
}

// ---- Planting. The fourth paint channel is how freely a vertex moves. ----
const loose=(p,a,f=1)=>({...tint(p,f),a});
export function frond(g,o,a,len,wide,droop,p,lift=.5,move=5){
    const s=sin(a),c=cos(a);
    g.sheet(6,2,(u,v)=>{const k=(v-.5)*2,w=wide*sin(PI*min(1,.08+u*.95))**.7,out=len*(u-.12*u*u),y=len*(lift*u-droop*u*u)-abs(k)*w*.45;return [o[0]+s*out+c*k*w,o[1]+y,o[2]+c*out-s*k*w,loose(p,move*u*u,.72+.5*u+(k===0?.25:0))];},p);
}
export function bush(g,x,y,z,s,r,kinds=[C.leaf,C.olive,C.lime2],n=9,bloom){
    for(let i=0;i<n;i++)frond(g,[x+r(-.1,.1)*s,y,z+r(-.1,.1)*s],i*2.4+r(-.3,.3),s*r(.6,1.1),s*r(.11,.19),r(.3,.8),tint(kinds[i%kinds.length],r(.8,1.2)),r(.5,1.3),2+s*2);
    if(bloom)for(let i=0;i<n*.7;i++){const a=r(0,TAU),q=s*r(.2,.62);g.ball(x+sin(a)*q,y+s*r(.3,.62),z+cos(a)*q,s*.062,s*.055,s*.062,bloom,5);}
}
export function palm(b,g,x,y,z,h,r,lean=.12){
    const a=r(0,TAU),top=[x+sin(a)*h*lean,y+h,z+cos(a)*h*lean],pts=[[x,y,z],[mix(x,top[0],.3),y+h*.42,mix(z,top[2],.3)],top];
    b.tube(pts,.1,7,C.drift,[.17,.11,.10,.12],1,4);
    for(let i=1;i<7;i++){const t=i/7;b.ghost(()=>b.lathe(mix(x,top[0],t*t*.6+t*.4),y+h*t,mix(z,top[2],t*t*.6+t*.4),[[.12,0],[.145,.04],[.11,.09]],7,tint(C.drift,.7)));}
    for(let i=0;i<11;i++)frond(g,top,i*TAU/11+r(-.2,.2),h*r(.42,.56),.2+h*.028,r(.55,1.05),tint(i%3?C.leaf:C.olive,r(.8,1.2)),r(.25,.75),7);
    for(let i=0;i<5;i++){const q=i*TAU/5;g.ball(top[0]+sin(q)*.16,top[1]-.14,top[2]+cos(q)*.16,.09,.11,.09,C.corn,6);}
}
export function vine(g,x,y,z,len,r,bloom){
    const n=max(3,Math.round(len/.11)),a=r(0,TAU);
    g.tube([[x,y,z],[x+.04*sin(a),y-len*.5,z+.04*cos(a)],[x+.02,y-len,z]],.007,4,loose(C.olive,3),undefined,1,3);
    for(let i=0;i<n;i++){const t=(i+.5)/n;frond(g,[x,y-len*t,z],i*2.4+a,r(.10,.19),.045,.9,tint(i%3?C.leaf:C.lime2,r(.75,1.25)),.1,2+5*t);if(bloom&&i%4===1)g.ball(x+.05*sin(i),y-len*t,z+.06*cos(i),.035,.035,.035,bloom,5);}
}
export function planter(b,g,x,y,z,w,d,r,{ry=0,bloom,h=.5,kinds,size=.55}={}){
    b.at(x,y,z,()=>{b.box(0,h/2,0,w,h,d,C.lime,.05);b.box(0,h,0,w+.1,.08,d+.1,C.chalk,.03);b.box(0,h+.03,0,w-.14,.05,d-.14,C.soil,.01);},ry);
    g.at(x,y+h,z,()=>{for(let u=-w/2+.25;u<w/2-.1;u+=.42)bush(g,u,0,r(-d*.18,d*.18),size*r(.75,1.15),r,kinds,7,bloom);},ry);
}
// An orchard under glass whose panes fold back by day.
export function petalHouse(b,g,x,y,z,r,rand,{sea=-7,open=.42,crop=0}={}){
    pylons(b,x,z,r*.72,6,y,sea,r*.06);
    b.lathe(x,y-r*.10,z,[[r*.8,0],[r*1.1,r*.05],[r*1.12,r*.12],[r*1.04,r*.16],[r*.98,r*.13]],30,C.lime);
    b.ghost(()=>b.lathe(x,y-r*.02,z,[[r*1.125,0],[r*1.125,r*.025]],30,C.hearth));
    const greens=[[C.leaf,C.lime2],[C.olive,C.corn],[C.pine,C.lime2]][crop%3];
    for(let k=0;k<3;k++){
        const R=r*(.92-k*.27),h=y+r*(.05+k*.17);
        b.lathe(x,h-r*.17,z,[[R,0],[R,r*.17],[R*1.02,r*.19],[R*.96,r*.2]],26,C.chalk);disc(b,x,h+r*.02,z,R*.96,C.soil,24);
        const n=Math.round(20-k*5);for(let i=0;i<n;i++){const a=i*TAU/n+k;bush(g,x+sin(a)*R*.84,h+r*.02,z+cos(a)*R*.84,r*.16,rand,greens,5);}
    }
    b.cyl(x,y+r*.4,z,r*.055,r*.62,C.lime,9);b.lathe(x,y+r*.95,z,[[r*.05,0],[r*.16,r*.05],[r*.16,r*.1],[r*.04,r*.16],[0,r*.3]],12,C.teal);
    b.ghost(()=>{for(let i=0;i<8;i++)b.at(x,y+r*.06,z,()=>b.at(0,0,r*1.0,()=>{
        const f=(u,v)=>{const e=v*1.28,q=(u-.5)*.72*cos(e*.86);return [sin(q)*r*(1-.5*v),sin(e)*r*.9,(cos(e)-1)*r*.98+(cos(q)-1)*r*.4];};
        b.sheet(5,7,f,C.glass,true);for(const u of [0,.5,1])b.tube(Array.from({length:8},(_,j)=>f(u,j/7)),r*.016,4,C.lime);b.tube(Array.from({length:6},(_,j)=>f(j/5,.5)),r*.011,4,C.lime);
    },0,open*(i%2?1:.75)),i*TAU/8);});
}
// Sail mills lift fresh water to the terraces: lime tower, cap and eight jibs.
// Salt-resistant offshore turbines. The nacelle projects over the tower
// so even the flexed tips have clearance on the downstroke.
export function turbine(b,x,y,z,h){
    b.at(x,y,z,()=>{
        b.lathe(0,0,0,[[.114,0],[.104,.065],[.062,.12],[.024,.89],[0,.91]],12,C.lime);
        for(const y of [.08,.12,.8])b.cyl(0,y,0,y===.08?.098:y===.12?.067:.034,.018,C.coral,12);
        b.box(0,.9,.024,.094,.084,.268,C.lime,.017);
        b.box(0,.9,-.112,.083,.061,.023,C.teal);
        b.rod([0,.9,.143],[0,.9,.2],.03,P.iron,8);
        b.box(0,.95,-.064,.022,.021,.022,P.red);
    },0,0,0,h);
}
export function rotor(b,h){
    b.ghost(()=>b.at(0,0,0,()=>{
        b.ball(0,0,0,.044,.044,.063,C.teal,10);
        for(let i=0;i<3;i++)b.at(0,0,0,()=>{
            b.rod([0,.018,0],[0,.092,0],.017,P.steel,7);
            // Swept blade with a broad root, twisted chord and striped tip.
            for(const [a,end,p] of [[.06,.81,C.lime],[.81,.86,C.coral],[.86,.91,C.lime],[.91,1,C.coral]]){
                b.sheet(3,a<.1?6:1,(u,v)=>{
                    const t=mix(a,end,v),chord=(1-t)*.05+.012;
                    return [(u-.5)*chord-.061*t*t,.037+.47*t,.014*t*t+sin(PI*u)*.008+(u-.5)*.032*(1-t)];
                },p,true);
            }
        },0,0,i*TAU/3+.31);
    },0,0,0,h));
}
export function awning(b,x,y,z,w,d,drop,{ry=0,a=C.aqua,c=C.sail,n=8,poles=true,sag=.12}={}){
    b.at(x,y,z,()=>{
        for(let i=0;i<n;i++){const p=i%2?c:a,u0=-w/2+w*i/n,k=w/n;
            b.sheet(2,6,(u,v)=>[u0+u*k,-drop*v-sag*sin(PI*v)-.02*sin(PI*u),d*v,p],p,true);
            b.sheet(6,1,(u,v)=>[u0+u*k,-drop-v*(.10+.13*sin(PI*u)),d+.012,p],p,true);}
        b.ghost(()=>{b.rod([-w/2,-drop,d],[w/2,-drop,d],.026,P.brass,6);b.rod([-w/2,0,0],[w/2,0,0],.03,P.brass,6);
            if(poles)for(const k of [-1,1])b.rod([k*w/2,-drop,d],[k*w/2,-y,d],.032,C.teak,7);});
    },ry);
}
export function harbourLamp(b,x,y,z,h=3.2){
    b.lathe(x,y,z,[[.16,0],[.16,.1],[.09,.2],[.045,.5],[.04,h-.4],[.09,h-.34],[.15,h-.3],[.15,h-.26]],9,C.deep);
    b.ghost(()=>{b.lathe(x,y+h-.26,z,[[.10,0],[.135,.10],[.12,.30]],9,paint(0xffc277,K.glow,.5,2.2));for(let i=0;i<5;i++){const a=i*TAU/5;b.rod([x+sin(a)*.14,y+h-.26,z+cos(a)*.14],[x+sin(a)*.13,y+h+.05,z+cos(a)*.13],.011,P.brass,4);}b.lathe(x,y+h+.04,z,[[.17,0],[.16,.04],[.06,.13],[0,.2]],9,C.deep);});
}
// Slatted harvest tray, heaped with something recognisable at a few pixels.
export const CROPS=[
    {p:[0xe58a1f,0xd9711a,0xeda83a],s:.062},{p:[0xc63c28,0xa92c22,0xdc5a35],s:.052},{p:[0x7fa62f,0x5d8a2b,0x9dbb45],s:.075},
    {p:[0x5b2d63,0x77427d,0x412050],s:.055,l:1.7},{p:[0xe4d28a,0xd3b85f,0xf0e4b0],s:.045},{p:[0x2d6d58,0x1f5244,0x3f8a6a],s:.07,l:2},
];
// Heaped fruit only ever shows its upper half.
const berry=(b,x,y,z,rx,ry,rz,p)=>b.at(x,y,z,()=>b.lathe(0,0,0,[[1,-.3],[.94,.34],[.5,.86],[0,1]],6,p),0,0,0,[rx,ry,rz]);
export function tray(b,x,y,z,w,d,kind,r,{ry=0,rx=0,h=.24,wood=C.drift}={}){
    const q=CROPS[kind%CROPS.length];
    b.at(x,y,z,()=>{
        b.box(0,.02,0,w,.04,d,tint(wood,.7),.008);for(const k of [-1,1]){for(const f of [.3,.78]){b.box(k*w/2,h*f,0,.028,h*.36,d,wood,.008);b.box(0,h*f,k*d/2,w,h*.36,.028,wood,.008);}for(const j of [-1,1])b.box(k*(w/2-.02),h/2,j*(d/2-.02),.05,h+.03,.05,tint(wood,.75),.008);}
        b.box(0,h*.62,0,w-.05,.05,d-.05,paint(q.p[1],K.leather,.25),.01);
        b.ghost(()=>{const s=q.s*1.25;for(let u=-w/2+s;u<w/2-s*.4;u+=s*1.75)for(let v=-d/2+s;v<d/2-s*.4;v+=s*1.75){const e=1-max(abs(u)/w,abs(v)/d)*1.7;berry(b,u+r(-.01,.01),h*.72+max(0,e)*.10+r(0,.03),v+r(-.01,.01),s*(q.l??1),s*r(.85,1.05),s,paint(q.p[floor(r(0,2.99))],K.leather,.5,0,0,.12));}});
    },ry,rx);
}
export function jar(b,x,y,z,h,hex,glow=1.1){
    const r=h*.30;b.lathe(x,y,z,[[0,0],[r,0],[r*1.03,h*.06],[r*1.03,h*.68],[r*.72,h*.8],[r*.72,h*.86]],10,paint(hex,K.glass,.95,glow));b.lathe(x,y+h*.86,z,[[r*.8,0],[r*.8,h*.09],[0,h*.12]],10,P.brass);
}
export function basket(b,x,y,z,r0,kind,r){
    b.lathe(x,y,z,[[0,0],[r0*.74,0],[r0,r0*.95],[r0*1.05,r0],[r0*.94,r0]],12,C.rope);for(const f of [.3,.62])b.ghost(()=>b.lathe(x,y+r0*f,z,[[r0*(.76+.25*f),0],[r0*(.8+.25*f),.03],[r0*(.76+.25*f),.06]],12,tint(C.rope,.7)));
    const q=CROPS[kind%CROPS.length];b.ghost(()=>{for(let i=0;i<13;i++){const a=i*2.4,R=r0*.72*sqrt(i/13);berry(b,x+sin(a)*R,y+r0*(1.0+.24*(1-i/13)),z+cos(a)*R,q.s*1.2*(q.l??1),q.s*1.15,q.s*1.2,paint(q.p[i%3],K.leather,.5,0,0,.1));}});
}
// A double-ended harvest skiff, bow towards +Z.
export function skiff(b,len=6,hull=C.lime,load=1,r=random(3)){
    const w=len*.17,sec=(u,v)=>{const z=(v-.5)*len,k=(1-abs(2*v-1)**2.6),a=(u-.5)*PI;return [sin(a)*w*k,.62+.30*abs(2*v-1)**2.2-cos(a)*(.62*k+.06),z];};
    b.sheet(10,14,sec,hull,true);b.sheet(2,14,(u,v)=>{const q=sec(u,v);return [q[0]*.94,q[1]-.16,q[2]];},C.teak,true);
    b.ghost(()=>{for(const u of [0,1])b.tube(Array.from({length:15},(_,i)=>sec(u,i/14)),.05,6,C.coral);for(const u of [.18,.82])b.tube(Array.from({length:13},(_,i)=>{const q=sec(u,.04+i*.076);return [q[0]*1.03,q[1],q[2]];}),.022,5,C.teal);});
    b.box(0,1.0,-len*.22,w*1.1,.95,len*.15,C.lime,.08);b.box(0,1.18,-len*.22+len*.078,w*.95,.42,.03,C.pane,.02);b.box(0,1.52,-len*.22,w*1.4,.08,len*.2,C.teal,.03);b.ghost(()=>{b.rod([0,1.5,-len*.25],[0,2.6,-len*.25],.02,P.brass,5);b.ball(0,2.62,-len*.25,.05,.05,.05,P.lamp,6);});
    if(load)for(let i=0;i<3;i++)tray(b,(i%2-.5)*w*.5,.48,len*(.02+i*.1),w*.75,len*.085,i+load,r);
}
// Gulls beat for a while, then hold their wings and slide on the wind.
export function flock(look,scene,n,[x,y,z],r){
    const b=new Build(31);b.ghost(()=>{for(const k of [-1,1])b.sheet(5,2,(u,v)=>[k*u*.72,.16*sin(u*PI*.8),(v-.5)*(.24-.15*u)-.12*u*u,u>.75?P.black:C.lime],C.lime,true);b.ball(0,0,.02,.055,.05,.2,C.lime,6);});
    const shape=b.geometry(),birds=Array.from({length:n},()=>{const mesh=new Mesh(shape,look.surface);scene.add(mesh);return {mesh,a:r(0,TAU),R:r(5,15),h:r(-2,2.5),w:r(.11,.19)*(r()<.5?-1:1),p:r(0,9)};});
    return t=>{for(const q of birds){const a=q.a+t*q.w,glide=.5+.5*sin(t*.5+q.p),d=Math.sign(q.w);
        q.mesh.position.set(x+sin(a)*q.R*1.6,y+q.h+.6*sin(t*.4+q.p),z+cos(a)*q.R);q.mesh.rotation.set(0,Math.atan2(d*1.6*cos(a),-d*sin(a)),-d*.32,'YXZ');
        q.mesh.scale.y=mix(.67+.55*sin(t*8.5+q.p*3),1,smooth(.49,.67,glide));}};
}
