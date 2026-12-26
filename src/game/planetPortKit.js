// Structural parts shared by the surface ports. Everything here is plain
// construction: each port brings its own proportions, paint and purpose.
import {K,A,paint,tint} from './opusHelixKit.js';
import {P,gauge} from './opusHelixProps.js';

const {sin,cos,PI,abs,min,max,hypot,atan2,sqrt,round,floor}=Math;
export const TAU=PI*2,mix=(a,b,t)=>a+(b-a)*t;
export const M=(hex,gloss=.3,wear=.45)=>paint(hex,K.metal,gloss,0,0,wear);
export const G=(hex,power=1.5,anim=0)=>paint(hex,K.glow,.4,power,anim);
export const cloth=(hex,loose=0)=>({...paint(hex,K.cloth,.1),a:loose});
export const disc=(b,x,y,z,r,p,n=48,inner=0,from=0,arc=TAU)=>b.sheet(n,1,(u,v)=>{const a=from-u*arc,R=inner+(r-inner)*v;return [x+sin(a)*R,y,z+cos(a)*R];},p);
export const poly=(n,r,turn=0)=>Array.from({length:n},(_,i)=>[sin(turn+i*TAU/n)*r,cos(turn+i*TAU/n)*r]);
// A flat polygonal slab: outline in x/z, top at y.
export function slab(b,x,y,z,outline,thick,p,side=p){b.at(x,y-thick/2,z,()=>b.prism(outline.map(([u,v])=>[u,-v]),thick,p,0,0,0,side),0,-PI/2);}
export function polyFloor(b,x,y,z,outline,p){
    const n=outline.length;for(let i=0;i<n;i++){const a=outline[i],c=outline[(i+1)%n];b.next();const q=[b.v(x,y,z,0,1,0,0,0,p),b.v(x+a[0],y,z+a[1],0,1,0,a[0],a[1],p),b.v(x+c[0],y,z+c[1],0,1,0,c[0],c[1],p)];b.tri(...q);}
}
export function strut(b,a,c,w,p,d=w){
    // Square-section member between two points.
    const v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],l=hypot(...v);
    b.at((a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2,()=>b.box(0,0,0,w,d,l,p,min(.03,w*.2)),atan2(v[0],v[2]),-Math.asin(v[1]/l));
}
// Four-chord box truss with warren bracing.
export function truss(b,a,c,w,h,p,{bay=w*1.3,chord=w*.11,web=chord*.6,up=[0,1,0],seg=6}={}){
    const d=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],l=hypot(...d),f=d.map(v=>v/l);
    let s=[f[1]*up[2]-f[2]*up[1],f[2]*up[0]-f[0]*up[2],f[0]*up[1]-f[1]*up[0]];const k=hypot(...s);s=s.map(v=>v/k);
    const t=[s[1]*f[2]-s[2]*f[1],s[2]*f[0]-s[0]*f[2],s[0]*f[1]-s[1]*f[0]],n=max(1,round(l/bay));
    const at=(i,u,v)=>a.map((q,j)=>q+d[j]*i/n+s[j]*u*w/2+t[j]*v*h/2);
    b.ghost(()=>{
        for(const u of [-1,1])for(const v of [-1,1])b.rod(at(0,u,v),at(n,u,v),chord,p,seg);
        for(let i=0;i<n;i++){const z=i%2;
            for(const v of [-1,1])b.rod(at(i,z?-1:1,v),at(i+1,z?1:-1,v),web,p,4);
            for(const u of [-1,1])b.rod(at(i,u,z?-1:1),at(i+1,u,z?1:-1),web,p,4);
        }
        for(let i=0;i<=n;i+=max(1,round(n/8))){b.rod(at(i,-1,1),at(i,1,1),web,p,4);b.rod(at(i,-1,-1),at(i,1,-1),web,p,4);for(const u of [-1,1])b.rod(at(i,u,-1),at(i,u,1),web,p,4);}
    });
}
export function rail(b,pts,h=1.02,post=P.steel,top=post,every=1.5,panel){
    b.ghost(()=>{for(let i=1;i<pts.length;i++){
        const [x0,z0,y0=0]=pts[i-1],[x1,z1,y1=0]=pts[i],l=hypot(x1-x0,z1-z0),n=max(1,round(l/every));
        b.rod([x0,y0+h,z0],[x1,y1+h,z1],.04,top,6);b.rod([x0,y0+h*.5,z0],[x1,y1+h*.5,z1],.016,post,4);
        if(panel)b.quad([x0,y0+.12,z0],[x1,y1+.12,z1],[x1,y1+h-.1,z1],[x0,y0+h-.1,z0],panel);
        for(let k=0;k<=n;k++){const t=k/n;b.rod([mix(x0,x1,t),mix(y0,y1,t),mix(z0,z1,t)],[mix(x0,x1,t),mix(y0,y1,t)+h,mix(z0,z1,t)],.026,post,5);}
    }});
}
export const ring=(x,z,r,a0,a1,n,y)=>Array.from({length:n+1},(_,i)=>{const a=mix(a0,a1,i/n);return y===undefined?[x+sin(a)*r,z+cos(a)*r]:[x+sin(a)*r,y,z+cos(a)*r];});
// Straight flight climbing towards -z from the origin.
export function stairs(b,x,y,z,w,n,rise,run,p,ry=0,nose){
    b.at(x,y,z,()=>{for(let i=0;i<n;i++){b.box(0,rise*(i+1)/2,-(i+.5)*run,w,rise*(i+1),run,i%2?p:tint(p,1.05),.015);if(nose)b.box(0,rise*(i+1)+.004,-i*run-.05,w*.98,.012,.06,nose,0);}},ry);
}
// Semicircular or pointed arch as an open frame. Width is the clear opening.
export function archRing(b,w,h,thick,depth,p,{seg=18,point=0,feet=true}={}){
    const r=w/2,spring=h-r*(1+point),f=(a,R)=>[sin(a)*R,spring+cos(a)*R*(1+point*(R/r))];
    const inner=[],outer=[];for(let i=0;i<=seg;i++){const a=-PI/2+PI*i/seg;inner.push(f(a,r));outer.push(f(a,r+thick));}
    for(let i=0;i<seg;i++)b.prism([inner[i],inner[i+1],outer[i+1],outer[i]],depth,i%2?p:tint(p,.94));
    if(feet&&spring>.05)for(const k of [-1,1])b.box(k*(r+thick/2),spring/2,0,thick,spring,depth,p,.03);
    return spring;
}
// A wall of height H with an arched opening cut from it.
export function archWall(b,W,H,w,h,depth,p,{seg=16,side=p}={}){
    const r=w/2,spring=h-r;
    for(const k of [-1,1]){const e=(W-w)/2;b.box(k*(w/2+e/2),spring/2,0,e,spring,depth,p,.02);}
    for(let i=0;i<seg;i++){const a=-PI/2+PI*i/seg,c=a+PI/seg,x0=i?sin(a)*r:-W/2,x1=i<seg-1?sin(c)*r:W/2,u0=sin(a)*r,u1=sin(c)*r,y0=spring+cos(a)*r,y1=spring+cos(c)*r;
        const e0=[u0,y0],e1=[u1,y1];
        if(i===0)b.prism([[x0,spring],e0,e1,[u1,H],[x0,H]],depth,p,0,0,0,side);
        else if(i===seg-1)b.prism([e0,[W/2,spring],[W/2,H],[u0,H]],depth,p,0,0,0,side);
        else b.prism([e0,e1,[u1,H],[u0,H]],depth,p,0,0,0,side);}
}
// Rolled collar, seal or tyre lying flat.
export function donut(b,x,y,z,R,r,p,seg=20,ring2=8){
    b.lathe(x,y,z,Array.from({length:ring2+1},(_,i)=>{const a=-PI/2+TAU*i/ring2;return [R+cos(a)*r,r+sin(a)*r];}),seg,p);
}
// Vertical-axis pressure tank with dished ends and lifting bands.
export function tank(b,x,y,z,r,h,p,{band=P.steel,seg=18,feet=0}={}){
    const e=r*.34;b.lathe(x,y+feet,z,[[0,0],[r*.5,e*.12],[r*.86,e*.5],[r,e],[r,h-e],[r*.86,h-e*.5],[r*.5,h-e*.12],[0,h]],seg,p);
    b.ghost(()=>{for(const k of [e*1.05,h-e*1.2])b.lathe(x,y+feet+k,z,[[r*1.005,0],[r*1.03,.03*r+.02],[r*1.005,.06*r+.04]],seg,band);
        if(feet)for(let i=0;i<4;i++){const a=i*TAU/4+.5;b.rod([x+sin(a)*r*.8,y,z+cos(a)*r*.8],[x+sin(a)*r*.8,y+feet+e,z+cos(a)*r*.8],r*.07,band,6);}});
}
export function drum(b,x,y,z,r,l,p,ry=0){b.at(x,y,z,()=>{b.at(0,0,0,()=>{b.lathe(0,-l/2,0,[[0,0],[r*.9,0],[r,.04],[r,l-.04],[r*.9,l],[0,l]],16,p);for(const k of [-.28,.28])b.ghost(()=>b.lathe(0,k*l,0,[[r,-.03],[r*1.04,0],[r,.03]],16,tint(p,.7)));},0,0,PI/2);},ry);}
// Standard sealed freight case; the face carries the port's own stripe.
export function box(b,x,y,z,w,h,d,p,{ry=0,stripe=P.amberPaint,light}={}){
    b.at(x,y,z,()=>{
        b.box(0,h/2,0,w,h,d,p,.035);
        for(const k of [-1,1]){for(const e of [-1,1])b.box(k*(w/2-.05),h/2,e*(d/2-.05),.12,h+.04,.12,tint(p,.55),.02);b.box(k*w*.2,h/2,d/2+.012,.05,h*.84,.03,tint(p,.72),0);b.box(k*w*.2,h/2,-d/2-.012,.05,h*.84,.03,tint(p,.72),0);}
        b.box(0,h*.62,d/2+.015,w*.3,h*.24,.025,stripe,0);b.box(0,h*.62,-d/2-.015,w*.3,h*.24,.025,stripe,0);
        if(light)b.box(w*.36,h*.8,d/2+.02,.1,.06,.03,light,0);
    },ry);
}
export function pallet(b,x,z,w,d,ry=0,p=M(0x6d5a44,.2)){b.at(x,0,z,()=>{for(const k of [-1,0,1])b.box(k*(w/2-.08),.06,0,.13,.10,d,p,.01);b.box(0,.13,0,w,.05,d,tint(p,1.1),.01);},ry);}
export function lampPost(b,glow,x,y,z,h,post,hex=0xffc277,arm=0,ry=0){
    b.at(x,y,z,()=>{b.lathe(0,0,0,[[.15,0],[.15,.12],[.07,.22],[.05,h-.1],[.06,h]],8,post);
        b.box(arm/2,h,0,abs(arm)+.22,.07,.24,post,.02);b.box(arm,h-.05,0,.34,.05,.2,G(hex,2.4),0);},ry);
    glow.add(x+arm*cos(ry),y+h-.12,z-arm*sin(ry),.8,hex,.42,0,1);
}
export function sideTable(b,x,z,r,h,p,leg=P.iron){b.lathe(x,0,z,[[0,0],[r*.55,0],[r*.55,.03],[.05,.07],[.05,h-.08],[r*.3,h-.04]],14,leg);b.lathe(x,h-.045,z,[[r*.9,0],[r,.01],[r,.04],[r*.96,.05],[0,.05]],22,p);}
export function chair(b,x,z,ry,frame,seat,h=.46){
    b.at(x,0,z,()=>{b.box(0,h,0,.48,.07,.46,seat,.03);b.at(0,h+.30,-.23,()=>b.box(0,0,0,.46,.42,.06,seat,.03),0,-.14);
        b.ghost(()=>{for(const k of [-1,1]){b.rod([k*.2,0,.18],[k*.2,h,.18],.018,frame,5);b.rod([k*.2,0,-.24],[k*.2,h+.5,-.24],.018,frame,5);}});},ry);
}
export function gantryScreen(b,x,y,z,w,h,p,ry=0,frame=P.black){b.at(x,y,z,()=>{b.box(0,0,0,w,h,.08,frame,.02);b.box(0,0,.045,w-.1,h-.1,.012,p,0);},ry);}
export function console2(b,x,z,ry,p,face,w=1.1){b.at(x,0,z,()=>{b.box(0,.45,0,w,.9,.55,p,.04);b.at(0,.96,.04,()=>{b.box(0,0,0,w,.08,.62,tint(p,.7),.02);b.box(0,.05,-.02,w*.8,.02,.4,face,0);},0,.35);},ry);}
export {gauge};
// Terrain. Far land uses plain metal paint so that the port's haze reaches it.
export function ridge(b,{from=-1.4,to=1.4,near=200,deep=60,base=-10,h=40,seg=70,rows=5,p,p2,seed=0,steps=0,rough=.35,snow}){
    const n=(a,k)=>.5+.5*sin(a*k+seed*3.7+1.3*sin(a*k*.43+seed)),H=a=>h*(.28+.5*n(a,3.1)+.3*n(a,7.7)*rough*2+.16*n(a,19)*rough);
    b.sheet(seg,rows,(u,v)=>{const a=mix(from,to,u),t=H(a),q=near+deep*v*(.8+.4*n(a,9)),e=v<=0?0:min(1,v**.8);let y=t*e;if(steps)y=floor(y/steps)*steps+min(steps,(y%steps)*3)*.9;
        const c=.82+.36*n(a+v,23);return [sin(a)*q,base+y,-cos(a)*q,snow&&e>.72?tint(snow,c):tint(p2&&(floor(v*rows)+floor(u*seg*.5))%3===0?p2:p,c)];},p);
}
export function boulder(b,x,y,z,s,p,r,flat=.62){
    const k=r(0,TAU);b.ghost(()=>b.sheet(9,5,(u,v)=>{const a=u*TAU,e=(v-.18)*PI*.61,R=s*(1+.22*sin(a*3+k)+.12*sin(a*5+k*2+v*4));return [x+sin(a)*R*max(0,cos(e)),y+sin(e)*R*flat,z+cos(a)*R*max(0,cos(e))];},p));
}
export {K,A,paint,tint,P,sqrt,round};
export {lettering} from './opusHelixProps.js';
