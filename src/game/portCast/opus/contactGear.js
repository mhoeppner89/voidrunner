// Headwear, instruments and the tailored coats of the named contacts.
import * as T from 'three';
import {Build,K,paint,tint,smooth} from '../../opusHelixKit.js';
import {pilot,traveller} from '../../helixTailoring.js';
import {torso} from './coats.js';
import {hairline,mix,range,skinAt} from './contactHair.js';

const {sin,cos,min,max,abs,sqrt,PI}=Math,TAU=2*PI,RAD=PI/180;
export const steel=paint(0x8b919b,K.metal,.5),iron=paint(0x2a2e36,K.metal,.42),black=paint(0x101218,K.leather,.26),
    brass=paint(0xb58242,K.brass,.45),glassy=paint(0x141a24,K.metal,.85),hide=paint(0x5b3b25,K.leather,.32);
const line=(b,pts,r,p,seg=5)=>b.tube(pts,r,seg,p);
const wrap=az=>((az+180)%360+360)%360-180;

// ---- Heads ---------------------------------------------------------------
const rimAt=(az,front=33,back=-6)=>mix(back,front,.5+.5*cos(az*RAD))-9*sin(az*RAD)**2;
// A six-panel cap that follows the skull. The brim dips at the temples.
export function ballcap(b,shell,{cloth=0x57564a,brim=cloth,band,stitch,visor=.060,tall=.016,badge,patches}={}){
    const p=paint(cloth,K.cloth,.16),under=tint(paint(brim,K.cloth,.14),.55),edge=stitch?paint(stitch,K.brass,.3):tint(p,.55);
    const dome=(az,v,l=0)=>shell(az,mix(rimAt(az),90,v),.007+l+tall*smooth(0,.55,v)*(.62+.38*cos(az*RAD)));
    b.sheet(54,16,(u,v)=>{
        const az=u*360,seam=abs(((u*6+.5)%1)-.5)*2;
        const fold=.05*sin(az*.13+v*9)+.04*sin(az*.31);
        const q=patches?.(wrap(az),v);
        return [...dome(az,v,.0014*smooth(0,.12,seam)),tint(q?paint(q,K.cloth,.16):p,(1+fold)*(.80+.24*smooth(0,.10,seam)))];
    },p,true);
    for(let i=0;i<6;i++)line(b,range(14,v=>dome(i*60,v,.0010)),.0011,edge);
    b.ball(...dome(0,1,.001),.006,.004,.006,edge,8);
    b.sheet(54,3,(u,v)=>[...shell(u*360,rimAt(u*360)-3+8*v,.0095),tint(band&&cos(u*TAU)>.2?paint(band,K.cloth,.18):p,.72)],p,true);
    const lip=(u,v)=>{
        const a=mix(-66,66,u),[x,y,z]=shell(a,rimAt(a)-1.5,.0085),f=cos((u-.5)*PI)**.62;
        return [x*(1+.10*v*f),y-.012*v*f-.007*v*abs(2*u-1)**2,z+visor*v*f];
    };
    b.sheet(26,7,(u,v)=>{const q=lip(u,v);q[1]+=.0022;q[3]=tint(paint(brim,K.cloth,.18),1.06-.14*v);return q;},p,true);
    b.sheet(26,7,(u,v)=>{const q=lip(u,v);q[1]-=.0014;q[3]=under;return q;},under,true);
    line(b,range(30,u=>lip(u,1)),.0024,tint(paint(brim,K.cloth,.2),.8),6);
    if(stitch){line(b,range(30,u=>{const q=lip(u,.80);q[1]+=.003;return q;}),.0009,edge);line(b,range(40,u=>shell(u*360,rimAt(u*360)+5.5,.0112)),.0011,edge);}
    if(badge){const q=dome(0,.30,.002);b.at(...q,()=>{b.box(0,0,0,.030,.020,.004,paint(badge,K.brass,.4),.003);b.box(0,0,.002,.018,.010,.004,iron,.002);},0,-.35);}
}
export function beanie(b,shell,{cloth=0x2b3a55,cuff=.034,slouch=0}={}){
    const p=paint(cloth,K.cloth,.12),rim=az=>mix(-4,27,.5+.5*cos(az*RAD))-7*sin(az*RAD)**2;
    const rib=az=>cos(az*RAD*36);
    b.sheet(108,14,(u,v)=>{
        const az=u*360,q=shell(az,mix(rim(az)+8,90,v),.013+.012*sin(PI*min(1,v*.8))+.0016*rib(az)*(1-v)+slouch*v*max(0,-cos(az*RAD)));
        return [...q,tint(p,.92+.22*rib(az)*(1-.7*v)+.08*v)];
    },p,true);
    b.sheet(108,5,(u,v)=>{
        const az=u*360,[x,y,z]=shell(az,rim(az),.012+.006*sin(PI*v)+.0018*rib(az));
        return [x,y+cuff*(v-.12),z,tint(p,1.06+.26*rib(az)+.12*v)];
    },p,true);
}
// The strap runs from the lenses to the back of the skull.
function strapRound(b,shell,p,{front,back=6,w=.011,l=.011,from=40}){
    b.sheet(40,3,(u,v)=>{
        const az=mix(from,360-from,u),el=mix(front,back,.5-.5*cos(az*RAD)),[x,y,z]=shell(az,el,l);
        return [x,y+w*(2*v-1),z,p];
    },p,true);
}
export function goggles(b,shell,{el=37,round=true,rim=brass,lens=0x1d2430,strap=0x2a2523}={}){
    const p=paint(strap,K.leather,.25),glass=paint(lens,K.metal,.92);
    strapRound(b,shell,p,{front:el,back:4,l:.017,from:round?36:42});
    if(round)for(const s of [-1,1]){
        const [x,y,z]=shell(s*21,el,.010);
        b.at(x,y,z,()=>{
            b.lathe(0,-.006,0,[[.024,0],[.027,.004],[.026,.016],[.022,.021],[.019,.021],[.018,.015],[0,.015]],20,black);
            b.lathe(0,.011,0,[[.0255,0],[.0258,.008],[.0205,.0115],[.0190,.009]],20,rim);
            b.lathe(0,.008,0,[[.0192,0],[.0165,.0042],[.010,.0066],[0,.0074]],18,glass);
            b.at(-.007,.0142,.006,()=>b.box(0,0,0,.008,.0008,.0028,paint(0x8fb2cc,K.glow,.3,.5),0),.5);
        },s*21*RAD,PI/2-el*RAD*.72);
    }else{
        const on=(u,v,l)=>{const a=mix(-44,44,u),q=shell(a,el+mix(-10,9,v)*(1-.22*abs(2*u-1)**3)-(abs(u-.5)<.09?(1-v)*0+(v<.5?3*(1-abs(u-.5)/.09):0):0),l);return q;};
        b.sheet(26,6,(u,v)=>[...on(u,v,.012+.007*sin(PI*v)**.5*sin(PI*min(1,max(0,u)))**.3),black],black,true);
        for(const s of [0,1])b.sheet(12,5,(u,v)=>{const q=on(mix(s?.545:.06,s?.94:.455,u),mix(.17,.83,v),.0205);q[3]=tint(glass,1+1.8*smooth(.55,.75,u+v*.3)*(1-smooth(.75,.95,u+v*.3)));return q;},glass,true);
        for(const v of [0,1])line(b,range(28,u=>on(u,v,.0155)),.0030,rim,6);
        for(const u of [0,1])line(b,range(6,v=>on(u,v,.0150)),.0034,rim,6);
        line(b,range(6,v=>on(.5,v,.0195)),.0028,rim,6);
    }
    // Side buckles.
    for(const s of [-1,1])b.at(...shell(s*(round?47:52),el-3,.014),()=>{b.box(0,0,0,.010,.024,.006,rim,.002);},s*50*RAD);
}
export function headband(b,shell,{colour=0x3fc4cf,el=22,back=5,h=.0088,l=.0085}={}){
    const p=paint(colour,K.glow,.5,.55),seam=tint(p,.55);
    b.sheet(64,5,(u,v)=>{
        const az=u*360,[x,y,z]=shell(az,mix(back,el,.5+.5*cos(az*RAD)),l+.0020*sin(PI*v));
        return [x,y+h*(2*v-1),z,tint(p,(abs(u*24%1-.5)>.44?.68:1)*(.78+.34*v))];
    },p,true);
    for(const v of [-1,1])line(b,range(64,u=>{const az=u*360,[x,y,z]=shell(az,mix(back,el,.5+.5*cos(az*RAD)),l+.0003);return [x,y+v*h,z];}),.0013,seam);
}
export function headset(b,shell,{side=-1,boom=true,band=true,colour=0x6b4a30,both=false}={}){
    const p=paint(colour,K.leather,.35);
    for(const s of both?[-1,1]:[side])b.at(s*.088,-.016,-.006,()=>{
        b.lathe(0,-.006,0,[[0,0],[.028,0],[.031,.006],[.029,.015],[0,.016]],18,black);
        b.lathe(0,.009,0,[[.027,0],[.026,.010],[.019,.014],[0,.015]],18,p);
        b.lathe(0,.021,0,[[.018,0],[.017,.004],[.011,.005],[.010,.002],[0,.002]],16,brass);
    },0,0,-s*PI/2);
    if(band)line(b,range(26,t=>{const e=mix(-6,186,t),s=both||side<0?1:-1,az=e>90?s*90:-s*90;return shell(az,e>90?180-e:e,.024);}).slice(both?0:0,both?27:22),.0058,black,6);
    if(boom){const s=side;b.tube([[s*.096,-.034,.004],[s*.092,-.058,.030],[s*.066,-.072,.074],[s*.038,-.073,.098]],.0022,6,iron,undefined,1,5);b.ball(s*.035,-.073,.1,.0062,.0050,.0062,black,8);}
}
// A small ear-side relay with one lit pip.
export function earpiece(b,side,{colour=steel,light=0x54dfff,wire=false}={}){
    b.at(side*.0885,-.020,-.004,()=>{b.lathe(0,-.002,0,[[0,0],[.0085,0],[.0090,.005],[.0060,.008],[0,.008]],12,colour);b.ball(0,.007,.003,.0016,.0012,.0016,paint(light,K.glow,.4,1.5),6);},0,0,-side*PI/2);
    if(wire)b.tube([[side*.086,-.030,-.006],[side*.084,-.056,-.018],[side*.070,-.092,-.026]],.0013,5,black,undefined,1,4);
}
export function templePlate(b,shell,side){
    const [x,y,z]=shell(side*66,15,.011);
    b.at(x,y,z,()=>{
        b.lathe(0,-.010,0,[[0,0],[.0155,0],[.0168,.004],[.0160,.013],[.0125,.017],[.0115,.014],[0,.014]],20,steel);
        b.lathe(0,.004,0,[[.0085,0],[.0078,.005],[0,.0056]],14,iron);
        b.ball(0,.0100,0,.0028,.0014,.0028,paint(0x54dfff,K.glow,.4,1.4),7);
    },side*66*RAD,PI/2);
    line(b,range(8,t=>shell(side*mix(70,116,t),mix(12,-3,t),.0115)),.0032,iron,6);
}
// The lowest point of the ear on this head. The nine heads differ here by up
// to two centimetres, so jewellery is hung from the skin itself.
const lobes=new WeakMap();
function lobe(b,side){
    const xyz=b.wearer?.xyz;
    if(!xyz)return [side*.0770,-.044,-.004];
    let q=lobes.get(xyz);
    if(!q){
        q=[0,-9,0];let low=9;
        for(let i=0;i<xyz.length;i+=3)if(xyz[i]>.0735&&xyz[i+2]>-.030&&xyz[i+2]<.016&&xyz[i+1]>-.060&&xyz[i+1]<low){low=xyz[i+1];q=[xyz[i],xyz[i+1],xyz[i+2]];}
        lobes.set(xyz,q);
    }
    return [side*(q[0]+.0010),q[1]+.0035,q[2]];
}
export function studs(b,p=brass,sides=[-1,1],r=.0023){for(const s of sides){const [x,y,z]=lobe(b,s);b.ball(x+s*r*.4,y,z+r*.4,r,r,r,p,7);}}
export function rings(b,side,p=brass){const [x,y,z]=lobe(b,side);for(let i=0;i<2;i++)b.tube(range(12,t=>[x+side*(.0012+i*.0014),y-.0035+i*.006+.0060*cos(t*TAU),z-i*.007+.0060*sin(t*TAU)]),.0011,5,p);}
// Open hoops, turned a little toward the viewer.
export function hoops(b,p=brass,r=.0125,sides=[-1,1]){for(const s of sides){const [x,y,z]=lobe(b,s);b.tube(range(20,t=>[x+s*(.0022+r*.42*sin(t*TAU)),y-r*.94+r*cos(t*TAU),z+r*.90*sin(t*TAU)]),.0016,6,p);}}
// Thin round wire glasses at the eyes, without a tinted sheet.
export function spectacles(b,face,{rim=iron,w=.0245,h=.0185,y=-.004,out=.0225}={}){
    const [ex,ey,ez]=face.eyes;
    const at=(s,a)=>{const c=cos(a),q=sin(a),x=ex+.0012+w*Math.sign(c)*abs(c)**.82,dx=(x-ex)/w;return [s*x,ey+y+h*Math.sign(q)*abs(q)**.80,ez+out-.0088*max(0,dx)**2-.0010*max(0,-q)];};
    for(const s of [-1,1]){
        b.tube(range(30,t=>at(s,t*TAU)),.00115,6,rim);
        const h0=at(s,.42);
        b.tube([h0,[s*.0725,h0[1]+.001,h0[2]-.030],[s*.0800,h0[1]-.002,-.002],[s*.0790,h0[1]-.010,-.020]],.0014,6,rim,undefined,1,4);
        b.tube([at(s,PI*.92),[s*.0075,ey+y+.001,ez+out-.002],[s*.0072,ey+y-.006,ez+out-.007]],.0008,5,rim,undefined,1,3);
    }
    b.tube([at(-1,PI*.90),[0,ey+y+.0068,ez+out+.0022],at(1,PI*.90)],.0012,6,rim,undefined,1,5);
}
// Yara's lit traffic visor is the only translucent piece in the set.
export const visor=(colour=0x35d3d8)=>(mesh,shell,face)=>{
    const [,ey,ez]=face.eyes,glass=new Build(91),frame=new Build(92),white=paint(0xffffff,K.skin,.3);
    const at=(u,v)=>{const a=mix(-1.22,1.22,u);return [.0815*sin(a),ey-.0155+.034*v-.004*abs(2*u-1)*(1-v),mix(ez+.034,.016,1-cos(a))+.001];};
    glass.sheet(28,5,at,white,true);
    for(const v of [0,1])frame.tube(range(30,u=>at(u,v)),.0012,6,paint(colour,K.glow,.4,1.0));
    for(const s of [0,1]){const q=at(s,.5),k=s?1:-1;frame.box(q[0]+k*.002,q[1],q[2]-.006,.006,.030,.020,iron,.002);frame.tube([[q[0]+k*.002,q[1],q[2]-.014],[k*.087,.006,-.012]],.0034,6,iron);}
    for(let i=0;i<3;i++)frame.tube(range(5,t=>at(.70+.13*t,.30+.18*i)),.0007,4,paint(0xc8ffff,K.glow,.3,1.1));
    frame.mesh(mesh.material,mesh).name='visor-frame';
    const tinted=new T.MeshBasicMaterial({color:colour,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
    glass.mesh(tinted,mesh).name='visor-glass';
    mesh.material.addEventListener('dispose',()=>tinted.dispose());
};
// A healed or fresh cut that follows the skin.
export function scar(b,face,points,{colour=0x6e3524,r=.0011}={}){
    const p=paint(colour,K.skin,.2);
    b.tube(points.map(([x,y])=>[x,y,skinAt(face,x,y)+.0002]),r,5,p,[r*.3,r,r*.9,r*.2],1,4);
}

// ---- Coats ---------------------------------------------------------------
const leatherOf=(hex,k=.26)=>paint(hex,K.leather,k),clothOf=(hex,k=.15)=>paint(hex,K.cloth,k);
const folds=(a,y)=>.55*sin(46*y+3.2*sin(a)+1.3*sin(2*a))*smooth(1.30,1.04,y)+.45*sin(9*a+11*y)*smooth(1.24,1.0,y)+.5*sin(70*(y-.11*abs(sin(a)))+2*a)*smooth(1.23,1.32,y)*smooth(1.42,1.35,y)*smooth(.55,.95,abs(sin(a)));
const plate=(b,p,turn,w,h,m,{t=.008,roll=0,dark}={})=>b.at(...p,()=>{b.box(0,0,0,w,h,t,m,.003);if(dark)b.box(0,0,t*.55,w*.62,h*.52,.004,dark,.001);},turn,0,roll);

// One pattern for all contacts. A profile chooses the front, the collar and
// what is sewn or strapped to it. All measures are metres on the torso.
export function tailored(b,skin,c){
    const rows=(c.female?pilot:traveller).rows,at=torso(rows),mat=c.leather?leatherOf:clothOf;
    const coat=mat(c.coat),yoke=c.yoke!=null?mat(c.yoke):coat,lining=mat(c.lining??0x15181f),shirt=clothOf(c.shirt??0x23262e,.11),
        edge=c.edge!=null?paint(c.edge,c.edgeKind??K.brass,.30):tint(coat,.45),ink=tint(coat,.36),strapping=leatherOf(c.strap??0x1a1c22,.34),metal=c.metal??steel;
    const vee=c.vee??.030,neck=a=>1.452-vee*max(0,cos(a))**3;
    // Beyond the collar the shirt drops under the coat.
    const closed=!c.open&&!c.lapel,under=closed?tint(coat,.62):c.roll?clothOf(c.roll,.13):null;
    const hem=a=>neck(a)-(closed?.050:0)-.075*smooth(.50,.95,Math.acos(cos(a)));
    b.sheet(38,24,(u,v)=>{
        const a=(u-.5)*3.6,y=mix(.955,hem(a),v),f=folds(a*1.3,y),q=at(a,y,.004+.002*f);
        q[3]=tint(shirt,1+.28*f);return q;
    },shirt);
    b.sheet(40,14,(u,v)=>{
        const a=u*TAU,y=mix(hem(a)-.003,1.538,v),q=at(a,y,-.007*smooth(1.43,1.49,y));
        q[3]=under&&y<1.462?under:tint(skin,1-.48*smooth(1.423,1.523,y));return q;
    },skin);
    if(!under)line(b,range(24,t=>{const a=mix(-.7,.7,t);return at(a,hem(a)-.002,.006);}),.0042,tint(shirt,1.5),6);
    if(c.roll){
        // Roll-neck or neck seal, turned over under the chin.
        const p=clothOf(c.roll,.13);
        b.sheet(44,8,(u,v)=>{
            const a=u*TAU,front=max(0,cos(a)),y=1.418+.018*(1-front)+v*(c.rollHeight??.068)-.010*front*v;
            const r=mix(.079,.066,v)+.006*sin(PI*smooth(.45,1,v));
            return [sin(a)*r,y,cos(a)*(r+.002)+.002,tint(p,.86+.26*v+.10*sin(a*40))];
        },p,true);
    }
    // The coat.
    const base=c.open??0,wide=c.wide??.34;
    const open=y=>base+(base||c.lapel?wide*smooth(c.fold??1.20,1.42,y):0);
    const lift=(a,y)=>.021+.007*smooth(1.0,.90,y)+.004*smooth(1.36,1.43,y),y0=.872,y1=1.420;
    // Contrast panels need tighter rows for a clean seam.
    b.sheet(c.panel?96:54,c.panel?62:30,(u,v)=>{
        const y=mix(y0,y1,v),o=open(y),a=mix(o,TAU-o,u),f=folds(a,y),q=at(a,y,lift(a,y)+.0042*f);
        const side=abs(sin(a)),p=c.panel?.(a>PI?a-TAU:a,y);
        const m=p!=null?mat(p):y>1.352-.02*side&&c.yoke!=null?yoke:coat;
        q[3]=tint(m,(1+.30*f)*(.86+.18*cos(a-.6)));return q;
    },coat,!c.panel);
    b.sheet(54,4,(u,v)=>{
        const o=open(y1),a=mix(o,TAU-o,u),p=at(a,y1,lift(a,y1)+.0042*folds(a,y1)),i=mix(o?1.54:0,o?TAU-1.54:TAU,u);
        return [mix(p[0],.079*sin(i),v),y1+.034*sin(v*PI/2),mix(p[2],.059*cos(i),v)];
    },yoke,true);
    line(b,range(50,u=>at(open(y0)+u*(TAU-2*open(y0)),y0+.004,.029)),.0030,ink);
    const front=(s,v,l=.030)=>{const y=mix(y0,y1-.004,v);return at(s*max(.004,open(y)),y,l);};
    if(base||c.lapel)for(const s of [-1,1])line(b,range(26,v=>front(s,v)),.0034,edge,6);
    else{
        // Closed front with a storm flap and zip.
        const over=(u,v)=>at(mix(.13,-.06,u),mix(y0+.01,1.412,v),.033+.004*sin(PI*u));
        b.sheet(6,30,(u,v)=>[...over(u,v),tint(coat,1.10)],coat,true);
        line(b,range(24,v=>over(1,v)),.0028,edge,6);
        for(let i=0;i<44;i++){const p=over(.84,(i+.5)/44);b.box(p[0],p[1],p[2]+.002,.0055,.0036,.003,metal,.001);}
    }
    if(c.lapel)for(const s of [-1,1]){
        const p=mat(c.lapelPaint??c.lining??c.coat),bottom=c.fold??1.20;
        const fold=(u,v)=>{const y=mix(bottom,1.408,v)-.018*u*smooth(.64,1,v),a=open(y);return at(s*(a+u*(c.lapel===true?.46:c.lapel)*v**.8),y,.034+.012*sin(PI*u)*v+.006*u*v);};
        b.sheet(9,18,(u,v)=>[...fold(u,v),tint(p,1.3-.34*u)],p,true);
        for(const [f,n] of [[v=>fold(1,v),18],[u=>fold(u,1),9],[v=>fold(0,v),18]])line(b,range(n,f),.0028,edge,6);
        if(c.snaps!==false){const q=fold(.66,.84);b.ball(q[0],q[1],q[2]+.004,.0058,.0058,.0040,metal,9);}
    }
    collar(b,at,c,{mat,edge,lining,coat,ink,open,metal});
    // Panels over the shoulder seam.
    if(c.shoulder!=null)for(const s of c.shoulderSide?[c.shoulderSide]:[-1,1]){
        const p=mat(c.shoulder),on=(u,v)=>{const x=mix(.092,.190,u),y=1.404-.030*u-.006*v,d=at.front(min(x,.165),1.385,.040)[2],a=PI*v;return [s*x,y+(.050-.016*u)*sin(a),d*cos(a)-.004];};
        b.sheet(10,12,(u,v)=>[...on(u,v),tint(p,.94+.18*sin(PI*v))],p,true);
        for(const u of [0,1])line(b,range(12,v=>on(u,v)),.0022,edge);
        for(const v of [0,1])line(b,range(8,u=>on(u,v)),.0022,edge);
        if(c.rivets)for(const u of [.2,.8])for(const v of [.12,.30])b.ball(...on(u,v),.0045,.0045,.0040,metal,7);
    }
    // Braces or a single sling, each with a square buckle.
    for(const s of c.straps??[]){
        const w=c.strapWidth??.17,f=(u,v)=>at(s*(mix(.92,.68,v)+(u-.5)*w),mix(1.02,1.408,v),.037+.003*sin(PI*u));
        b.sheet(5,20,f,strapping,true);
        for(const u of [0,1])line(b,range(16,v=>f(u,v)),.0018,tint(strapping,.55));
        const q=f(.5,.70);
        b.at(q[0],q[1],q[2]+.005,()=>{for(const k of [-1,1]){b.box(k*.021,0,0,.006,.040,.010,metal,.002);b.box(0,k*.017,0,.046,.006,.010,metal,.002);}b.box(0,0,0,.034,.004,.007,metal,.001);},s*.72);
        if(c.strapMark!=null){const [,k]=[0,f(.5,.86)];plate(b,[k[0],k[1],k[2]+.003],s*.70,.040,.013,paint(c.strapMark,K.cloth,.2),{t:.005});}
        // The strap carries on over the shoulder blade.
        b.sheet(5,12,(u,v)=>at(s*(PI-mix(.62,.80,v)+(u-.5)*w),mix(1.408,1.02,v),.036),strapping,true);
    }
    // Pockets on the chest.
    if(c.pockets!==false)for(const s of [-1,1]){
        const pocket=(u,v)=>at(s*mix(.40,.94,u),mix(1.120,1.212,v),.028),flap=(u,v)=>at(s*mix(.38,.97,u),mix(1.236,1.196,v)-.006*sin(PI*u)*v,.033+.003*v),p=mat(c.pocket??c.coat);
        b.sheet(7,7,(u,v)=>[...pocket(u,v),tint(p,1.12)],p,true);
        b.sheet(8,4,(u,v)=>[...flap(u,v),tint(p,1.28-.2*v)],p,true);
        for(const u of [0,1])line(b,range(7,v=>pocket(u,v)),.0014,ink);
        line(b,range(7,u=>pocket(u,0)),.0014,ink);
        line(b,range(10,u=>flap(u,1)),.0022,edge);
        for(const t of [0])line(b,range(12,k=>at(s*mix(1.24,1.02,k),mix(1.33,.89,k),.027+t)),.0015,ink);
    }
    const belt=leatherOf(c.belt??0x33251d,.34);
    b.sheet(40,3,(u,v)=>at(u*TAU,.946+.036*v,.034),belt,true);
    b.at(...at(0,.964,.040),()=>{b.box(0,0,0,.054,.038,.007,metal,.003);b.box(0,0,.004,.036,.021,.004,iron,.002);});
    for(const sew of c.extra??[])sew(b,{at,mat,edge,metal});
}

function collar(b,at,c,{mat,edge,lining,coat,open,metal}){
    const p=mat(c.collarPaint??c.lining??c.coat),kind=c.collar??'stand';
    if(kind==='none')return;
    if(kind==='band'){
        // Closed uniform collar, notched at the throat.
        const h=c.tall??.052,f=(u,v)=>{const g=.10+.16*v,a=mix(g,TAU-g,u),k=max(0,cos(a));return [sin(a)*mix(.089,.080,v),1.413+.020*(1-k)+v*(h-.012*k),cos(a)*mix(.086,.076,v)+.004*k];};
        b.sheet(44,7,(u,v)=>[...f(u,v),tint(p,.88+.3*v)],p,true);
        line(b,range(44,u=>f(u,1)),.0028,edge,6);
        for(const u of [0,1])line(b,range(7,v=>f(u,v)),.0026,edge,6);
        line(b,range(44,u=>f(u,0)),.0030,tint(coat,.5),6);
        return;
    }
    if(kind==='ring'){
        // The locking ring of a pressure suit.
        const f=(a,w)=>{const k=max(0,cos(a));return [sin(a)*(.098+.013*cos(w)),1.446-.014*k+.018*sin(w),cos(a)*(.095+.013*cos(w))+.004];};
        const m=paint(0x3a4049,K.metal,.55);
        b.sheet(48,12,(u,v)=>[...f(u*TAU,v*TAU),tint(m,1+.4*sin(v*TAU))],m,true);
        for(const w of [.9,-.6])line(b,range(48,t=>{const q=f(t*TAU,w);return [q[0]*1.012,q[1],q[2]*1.012];}),.0024,edge,6);
        for(const a of [-.5,.5,2.4,-2.4]){const q=f(a,0);plate(b,q,a,.030,.022,steel,{t:.012,dark:iron});}
        return;
    }
    const h=c.tall??.060,flare=c.flare??.020,gap=c.gap??.62,s0=max(.080,.10*sin(open(1.40)));
    const ends=at.front(min(.115,s0+.004),1.392,.040);
    const f=(u,v,l=0)=>{
        const a=mix(gap,TAU-gap,u),up=mix(gap+.16,TAU-gap-.16,u),k=smooth(.08,.75,cos(a)),back=smooth(.10,-.8,cos(a));
        const x=mix(.098*sin(a),Math.sign(sin(a))*ends[0],k*.9),z=mix(.085*cos(a),ends[2],k*.9);
        const r=.100+flare;
        return [mix(x,r*sin(up)*(1+l),v),mix(mix(1.427,ends[1],k),1.424+h+.020*back-.022*k,v),mix(z,(r*cos(up)-.002)*(1+l),v)+.008*k*sin(PI*v)];
    };
    if(kind==='fleece'||kind==='hood'){
        const fur=paint(c.fleece??0xc9b48c,K.cloth,.06,0,0,.8);
        // A lumpy roll lies over the lapels and round the nape.
        const spine=t=>{const a=mix(.40,TAU-.40,t),k=smooth(.25,.95,cos(a)),low=at.front(Math.sign(sin(a))*.088,1.322,.045);const q=[.123*sin(a),1.446+.020*smooth(0,-.8,cos(a)),.108*cos(a)-.004];return q.map((v,i)=>mix(v,low[i],k));};
        const r=c.fleeceSize??.027;
        b.sheet(64,11,(u,v)=>{
            const q=spine(u),n=spine(min(1,u+.01)),m=spine(max(0,u-.01)),d=[n[0]-m[0],n[1]-m[1],n[2]-m[2]],l=Math.hypot(...d)||1,a=v*TAU;
            const out=[-d[2]/l,0,d[0]/l],k=Math.hypot(out[0],out[2])||1,lump=1+.11*sin(u*71+3*sin(a*2))+.08*sin(u*133+a*3),rr=r*lump*(.62+.38*sin(PI*min(1,max(0,u)))**.4);
            return [q[0]+out[0]/k*cos(a)*rr,q[1]+sin(a)*rr*1.05,q[2]+out[2]/k*cos(a)*rr,tint(fur,.80+.30*(lump-.8)+.16*sin(a))];
        },fur,true);
        if(kind==='fleece')return;
        // Hood resting on the shoulder blades.
        b.sheet(40,12,(u,v)=>{
            const a=mix(.95,TAU-.95,u),w=v*PI,back=smooth(.45,-.9,cos(a));
            return [sin(a)*(.112+.052*sin(w)),1.482-.085*v-.030*back*v+.020*back*(1-v),cos(a)*(.100+(.026+.070*back)*sin(w))-.010-.030*back*v,tint(coat,.84+.30*sin(w)+.08*sin(a*9+v*5))];
        },coat,true);
        return;
    }
    b.sheet(46,8,(u,v)=>[...f(u,v),tint(v>.5?p:lining,.76+.5*v)],p,true);
    b.sheet(46,6,(u,v)=>{const q=f(u,mix(.18,1,v),.035);q[3]=tint(coat,.84+.3*v);return q;},coat,true);
    line(b,range(46,u=>f(u,1,.018)),.0030,edge,6);
    for(const u of [0,1])line(b,range(9,v=>f(u,v,.016)),.0030,edge,6);
    for(const u of [0,1]){const q=f(u,.18,.05);b.ball(q[0],q[1],q[2]+.004,.0055,.0055,.004,metal,8);}
}

// ---- Things sewn, hung or strapped on ------------------------------------
export const patch=(a,y,w,h,colour,{kind=K.cloth,emblem,l=.036}={})=>(b,{at})=>{
    const p=paint(colour,kind,.22);
    b.sheet(6,6,(u,v)=>at(a+(u-.5)*w/.15,y+(v-.5)*h,l),p,true);
    const rim=tint(p,.55),c=[[0,0],[1,0],[1,1],[0,1],[0,0]];
    line(b,c.map(([u,v])=>at(a+(u-.5)*w/.15,y+(v-.5)*h,l+.001)),.0016,rim);
    if(emblem==='cross')for(const [x,z] of [[.30,.78],[.78,.30]])b.sheet(4,4,(u,v)=>at(a+(u-.5)*w*x/.15,y+(v-.5)*h*z,l+.004),paint(0x1f8088,K.cloth,.2),true);
};
export const pin=(a,y,shape,colour=0xb58242)=>(b,{at})=>{
    const p=paint(colour,K.brass,.5);
    b.at(...at(a,y,.044),()=>{
        if(shape==='wings'){b.box(0,0,0,.008,.030,.006,p,.002);for(const s of [-1,1])for(const k of [0,1])b.box(s*.017,.006-k*.010,0,.026-k*.007,.0052,.005,p,.001);}
        else if(shape==='gear'){for(const r of [0,PI/2])b.box(0,0,0,.040,.014,.008,p,.002),b.box(0,0,0,.014,.040,.008,p,.002);b.ball(0,0,.004,.012,.012,.007,p,12);b.ball(0,0,.009,.006,.006,.004,iron,10);}
        else if(shape==='bars')for(const k of [-1,0,1])b.box(0,k*.011,0,.034,.005,.005,p,.001);
        else b.ball(0,0,0,.009,.009,.006,p,12);
    },a);
};
export const radio=(a,y,light=0x54c9ff)=>(b,{at})=>b.at(...at(a,y,.052),()=>{
    b.box(0,0,0,.050,.088,.024,iron,.006);b.box(.002,.012,.013,.034,.034,.004,black,.002);
    for(let i=0;i<4;i++)b.box(.002,.024-i*.008,.016,.024-(i%2)*.006,.003,.002,paint(light,K.glow,.4,1.4),0);
    b.rod([-.018,.044,0],[-.018,.088,0],.004,black,6);b.lathe(.014,.044,0,[[.006,0],[.006,.010],[0,.010]],8,steel);
},a);
export const pens=(a,y,colours=[0x8b919b,0xb58242])=>(b,{at})=>colours.forEach((c,i)=>{const q=at(a+i*.10,y,.044);b.rod([q[0],q[1]-.030,q[2]],[q[0],q[1]+.024,q[2]],.0052,paint(c,K.metal,.5),7);b.ball(q[0],q[1]+.024,q[2],.0052,.005,.0052,steel,7);});
export const stripe=(points,colour,r=.0045)=>(b,{at})=>line(b,points.map(([a,y])=>at(a,y,.0315)),r,paint(colour,K.cloth,.2),6);
// Cloth wound round the neck, with the loose end across the chest. Each turn
// lies at its own slant, so the folds cross instead of stacking like rings.
export const scarf=(colour,{full=1,tail=true,side=-1,drop=0}={})=>(b,{at})=>{
    const p=clothOf(colour,.12),dark=tint(p,.62);
    [[.096,1.464,.010,.4,.018,.018],[.106,1.443,-.020,-.5,.023,.038],[.117,1.420,.016,.9,.026,.058],[.110,1.402,-.012,-1.2,.024,.072]].forEach(([R,y,slant,turn,size,fall],n)=>{
        b.sheet(56,10,(u,v)=>{
            const a=u*TAU,w=v*TAU,k=max(0,cos(a))**1.4,pleat=sin(w*3+a*2.2+n*1.7),d=.7*pleat+.4*sin(a*5+n*2+w),r=size*full*(1+.30*k+.10*d);
            return [sin(a)*(R+cos(w)*r*.82)*1.03,y+sin(w)*r*1.18-(fall+drop)*k+slant*sin(a+turn),cos(a)*(R+cos(w)*r*.82)*.95+.004+(.010+.010*n)*k,tint(p,.84+.17*d+.17*sin(w))];
        },p,true);
        // The shaded crease below each turn.
        line(b,range(40,t=>{const a=t*TAU,k=max(0,cos(a))**1.4;return [sin(a)*(R+.004)*1.03,y-size*full*1.12*(1+.30*k)-(fall+drop)*k+slant*sin(a+turn),cos(a)*(R+.004)*.95+.004+(.010+.010*n)*k];}),.0050,dark,5);
    });
    if(tail)b.sheet(12,16,(u,v)=>{
        const a=side*mix(.10,.44,v)+(u-.5)*mix(.62,.50,v),d=sin(u*17+v*5),y=mix(1.405,1.185-.030*u,v),q=at(a,y,.050+.006*d-.006*v);
        q[3]=tint(p,.90+.22*d);return q;
    },p,true);
};
export const phones=(colour=0x2a2e36)=>b=>{
    const p=paint(colour,K.leather,.35);
    line(b,range(26,t=>{const a=mix(.95,TAU-.95,t);return [.118*sin(a),1.474-.030*max(0,cos(a)),.108*cos(a)-.002];}),.0072,black,7);
    for(const s of [-1,1])b.at(s*.078,1.434,.104,()=>{b.lathe(0,-.010,0,[[0,0],[.024,0],[.027,.006],[.025,.018],[.016,.023],[0,.023]],16,p);b.lathe(0,.013,0,[[.017,0],[.013,.003],[0,.003]],14,steel);},s*.75,PI/2-.15,s*.2);
};
export const choker=b=>{
    const f=(a,w)=>[sin(a)*(.063+.004*cos(w)),1.476-.010*max(0,cos(a))+.011*sin(w),cos(a)*(.063+.004*cos(w))+.002];
    b.sheet(40,9,(u,v)=>[...f(u*TAU,v*TAU),tint(iron,1+.4*sin(v*TAU))],iron,true);
    for(const a of [0,.42,-.42])plate(b,f(a,0),a,.024,.020,black,{t:.008,dark:a?steel:paint(0xc98232,K.glow,.4,.7)});
};
