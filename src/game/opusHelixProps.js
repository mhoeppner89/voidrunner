// Shared fittings for the two Helix sets.
import {K,A,paint,tint,curve,smooth} from './opusHelixKit.js';
const {sin,cos,min,max,abs,PI,sqrt}=Math,TAU=PI*2;
export const P={
    hull:paint(0x2b3547,K.metal,.42,0,0,.5),hullDark:paint(0x171e2b,K.metal,.36,0,0,.5),hullLight:paint(0x46536a,K.metal,.48,0,0,.6),bone:paint(0x8b8f92,K.metal,.4,0,0,.7),
    black:paint(0x0c0f16,K.metal,.3,0,0,.2),iron:paint(0x3a4250,K.brass,.45,0,0,.7),steel:paint(0x9aa5b1,K.brass,.62,0,0,.35),brass:paint(0xa27a42,K.brass,.72,0,0,.45),copper:paint(0x9c5c3e,K.brass,.7,0,0,.55),bronze:paint(0x8a5a2c,K.brass,.5,0,0,.6),
    walnut:paint(0x4c2717,K.wood,.5),oak:paint(0x643a20,K.wood,.4),ebony:paint(0x24140f,K.wood,.45),
    ox:paint(0x4c1912,K.leather,.34,0,0,.35),tan:paint(0x80502c,K.leather,.42,0,0,.5),amberPaint:paint(0xc98a2b,K.metal,.4,0,0,.9),rust:paint(0x7a3f22,K.metal,.25,0,0,.9),
    lamp:paint(0xffb45e,K.glow,.5,2.3),lampSoft:paint(0xff9440,K.glow,.5,1.5),ice:paint(0x8fd0ff,K.glow,.5,3),teal:paint(0x35e0c8,K.glow,.5,2.6),flame:paint(0xffb35a,K.glow,.5,5,A.flame),red:paint(0xff4a2e,K.glow,.5,4,A.beacon),
};
// Stroke lettering for signs. Each glyph sits in a unit box.
const O=(cx,cy,rx,ry,a=0,b=TAU,n=14)=>Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n;return [cx+sin(t)*rx,cy+cos(t)*ry];});
export const GLYPH={
    J:[[[.55,1],[.55,.18],[.43,.02],[.13,.02],[0,.18],[0,.32]]],
    U:[[[0,1],[0,.18],[.15,0],[.47,0],[.62,.18],[.62,1]]],
    W:[[[0,1],[.14,0],[.42,.64],[.7,0],[.84,1]]],
    G:[O(.36,.5,.36,.5,PI*.28,-PI*1.5),[[.72,.5],[.41,.5]]],
    A:[[[0,0],[.35,1],[.7,0]],[[.14,.36],[.56,.36]]],B:[[[0,0],[0,1],[.4,1],[.58,.88],[.58,.64],[.4,.53],[0,.53]],[[.4,.53],[.64,.4],[.64,.14],[.42,0],[0,0]]],
    C:[O(.36,.5,.36,.5,PI*.28,-PI*1.28).map(([a,b])=>[a,b]).reverse()],D:[[[0,0],[0,1],[.34,1],[.6,.76],[.6,.24],[.34,0],[0,0]]],V:[[[0,1],[.33,0],[.66,1]]],E:[[[.56,1],[0,1],[0,0],[.56,0]],[[0,.52],[.46,.52]]],F:[[[.56,1],[0,1],[0,0]],[[0,.52],[.46,.52]]],H:[[[0,0],[0,1]],[[.6,0],[.6,1]],[[0,.52],[.6,.52]]],
    I:[[[0,0],[0,1]]],K:[[[0,0],[0,1]],[[.58,1],[0,.45]],[[.17,.6],[.6,0]]],L:[[[0,1],[0,0],[.54,0]]],M:[[[0,0],[0,1],[.38,.4],[.76,1],[.76,0]]],N:[[[0,0],[0,1],[.62,0],[.62,1]]],O:[O(.38,.5,.38,.5)],
    P:[[[0,0],[0,1],[.42,1],[.6,.88],[.6,.6],[.42,.47],[0,.47]]],R:[[[0,0],[0,1],[.42,1],[.6,.88],[.6,.6],[.42,.47],[0,.47]],[[.36,.47],[.64,0]]],S:[[[.58,.84],[.44,.98],[.16,.98],[.02,.83],[.04,.64],[.5,.42],[.6,.24],[.5,.05],[.18,.0],[0,.14]]],T:[[[0,1],[.68,1]],[[.34,1],[.34,0]]],X:[[[0,0],[.62,1]],[[0,1],[.62,0]]],Y:[[[0,1],[.33,.5],[.66,1]],[[.33,.5],[.33,0]]],Z:[[[0,1],[.6,1],[0,0],[.6,0]]],'8':[O(.3,.75,.26,.24),O(.3,.27,.3,.26)],' ':[],
};
// End a tube at a sharp turn. Carrying its normal around a hairpin
// pinches strokes like the diagonal in N almost completely flat.
export function lettering(b,text,x,y,z,size,p,r=.011,gap=.3,back){
    let u=x;
    b.ghost(()=>{
        for(const c of text){
            let width=c===' '?.35:0;
            const at=([a,h])=>[u+a*size,y+h*size,z];
            for(const line of GLYPH[c]??[]){
                let first=0;
                for(let i=1;i<line.length;i++){
                    const a=line[i-1],o=line[i],q=line[i+1];
                    if(q){
                        const dx=o[0]-a[0],dy=o[1]-a[1],ex=q[0]-o[0],ey=q[1]-o[1];
                        if(dx*ex+dy*ey>=-.05*Math.hypot(dx,dy)*Math.hypot(ex,ey))continue;
                    }
                    b.tube(line.slice(first,i+1).map(at),r,6,p);
                    first=i;
                }
                for(const q of line)width=max(width,q[0]);
                if(back)for(const q of [line[0],line.at(-1)])b.rod(at(q),[u+q[0]*size,y+q[1]*size,z-back],r*.7,P.black,5);
            }
            u+=(width+gap)*size;
        }
    });
    return u-gap*size;
}
export const span=(text,size,gap=.3)=>[...text].reduce((s,c)=>s+(Math.max(c===' '?.35:0,...(GLYPH[c]??[]).flat().map(q=>q[0]))+gap)*size,0)-gap*size;

const GLASS=[0x1f6a4e,0x8a4413,0x27506e,0x6b1f2c,0xb06d18,0x3a6a2b,0x9aa8a0];
export function bottle(b,x,y,z,h,i,back=1.1){
    const r=h*(.135+(i*7%5)*.012),c=paint(GLASS[i*5%7],K.glass,.9,back),label=paint([0xd8c39a,0x23283a,0xb5542a,0xe4dfcd][i%4],K.cloth,.15),square=i%4===3;
    const prof=square?[[0,0],[r,.004],[r,h*.6],[r*.4,h*.69],[r*.34,h*.92],[r*.42,h*.93],[r*.42,h],[0,h]]:[[0,0],[r*.92,0],[r,h*.03],[r,h*.5],[r*.72,h*.63],[r*.34,h*.74],[r*.3,h*.92],[r*.4,h*.93],[r*.4,h],[0,h]];
    b.lathe(x,y,z,prof,square?4:9,c,TAU,square?PI/4:0);
    b.lathe(x,y+h*.14,z,[[r*1.02,0],[r*1.02,h*.24]],square?4:9,label,TAU,square?PI/4:0);
    b.cyl(x,y+h*.93,z,r*.43,h*.08,i%3?P.brass:P.black,7);
}
export function tumbler(b,x,y,z,s=1,fill=0xc8701c){
    const pale=paint(0x54707e,K.glass,1,.12),wet=fill?paint(fill,K.glass,.95,1.5):pale;b.lathe(x,y,z,[[0,0],[.034*s,0,pale],[.0375*s,.012*s,pale],[.0392*s,.055*s,wet],[.0405*s,.092*s,pale],[.037*s,.092*s,pale],[.0355*s,.056*s,pale]],12,pale);
    if(fill)b.lathe(x,y+.054*s,z,[[.0365*s,0],[0,.001]],12,paint(fill,K.glass,.8,1.8));
}
export function lantern(b,x,y,z,s=1){
    b.at(x,y,z,()=>{
        b.lathe(0,0,0,[[0,0],[.07,0],[.072,.018],[.056,.03],[.05,.05]],12,P.brass);
        b.lathe(0,.05,0,[[.04,0],[.047,.05],[.045,.13],[.036,.15]],12,paint(0xff9d3d,K.glow,.6,2.4,A.flame));b.ball(0,.1,0,.016,.034,.016,P.flame,8);
        for(let i=0;i<4;i++){const a=i*TAU/4+.4;b.rod([sin(a)*.055,.035,cos(a)*.055],[sin(a)*.052,.21,cos(a)*.052],.0045,P.brass,5);}
        b.lathe(0,.2,0,[[.058,0],[.06,.012],[.03,.05],[.026,.075],[0,.078]],12,P.brass);
        b.tube([[-.05,.21,0],[-.046,.3,0],[0,.335,0],[.046,.3,0],[.05,.21,0]],.004,5,P.iron,undefined,1,4);
    },0,0,0,s);
}
export function pendant(b,x,y,z,top,r=.17,p=P.bronze){
    b.ghost(()=>{
        b.rod([x,y+.16,z],[x,top,z],.007,P.black,5);
        b.lathe(x,y,z,[[r,0],[r*1.02,.008],[r*.72,.06],[r*.3,.105],[r*.22,.15],[r*.24,.17],[0,.18]],18,p);
        b.lathe(x,y+.004,z,[[r*.97,0],[r*.66,.05],[r*.2,.095]],18,paint(0xffb870,K.glow,.4,1.6));b.lathe(x,y,z,[[r*.97,.0],[r*.97,.006]],18,P.brass);
        b.ball(x,y+.034,z,.036,.042,.036,P.lamp,10);
    });
}
export function stool(b,x,z,h=.76,seat=P.ox){
    b.at(x,0,z,()=>{
        b.lathe(0,0,0,[[0,0],[.19,0],[.19,.016],[.12,.034],[.036,.055],[.03,.1]],18,P.iron);b.cyl(0,.05,0,.027,h-.09,P.steel,10);
        b.lathe(0,h-.12,0,[[.05,0],[.12,.055],[.165,.07]],16,P.iron);
        b.lathe(0,h-.05,0,[[.17,0],[.178,.012],[.178,.028],[.17,.036]],20,P.brass);b.lathe(0,h-.018,0,[[.168,0],[.172,.03],[.15,.052],[0,.058]],20,seat);
        b.tube(Array.from({length:17},(_,i)=>[sin(i*TAU/16)*.15,.28,cos(i*TAU/16)*.15]),.009,6,P.brass);for(let i=0;i<3;i++)b.rod([0,.28,0],[sin(i*TAU/3)*.15,.28,cos(i*TAU/3)*.15],.007,P.brass,5);
    });
}
export function pipe(b,pts,r,p=P.iron,every=.9){
    b.tube(pts,r,10,p,undefined,1,7);
    const c=curve(pts,7);let run=every*.5;
    for(let i=1;i<c.length-1;i++){const d=Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1],c[i][2]-c[i-1][2]);run+=d;if(run>every){run=0;b.tube([c[i],[c[i][0]+(c[i+1][0]-c[i][0])/ (d||1)*.05,c[i][1]+(c[i+1][1]-c[i][1])/(d||1)*.05,c[i][2]+(c[i+1][2]-c[i][2])/(d||1)*.05]],r*1.28,10,P.hullLight);}}
}
export function gauge(b,x,y,z,r=.05,face=0xffe2b0){b.at(x,y,z,()=>{b.lathe(0,0,0,[[r,-.02],[r*1.12,.006],[r*1.05,.016],[r*.9,.012]],14,P.brass);b.lathe(0,.004,0,[[r*.92,0],[0,.001]],14,paint(face,K.glow,.4,1.1));b.box(0,.009,-r*.25,.006,.004,r*.8,P.black,.001);},0,PI/2);}
export function crate(b,w,h,d,p,stripe=P.amberPaint){
    b.box(0,h/2,0,w,h,d,p,.02);
    for(const x of [-1,1])for(const z of [-1,1])b.box(x*(w/2-.03),h/2,z*(d/2-.03),.09,h+.03,.09,P.hullDark,.016);
    for(const y of [.07,h-.07])for(const z of [-1,1])b.box(0,y,z*(d/2),w*.86,.05,.03,P.hullLight,.008);
    for(const z of [-1,1]){b.box(0,h*.55,z*(d/2+.004),w*.5,h*.3,.014,stripe,.004);b.box(w*.32,h*.3,z*(d/2+.006),.09,.05,.02,P.black,.004);}
    for(const x of [-1,1]){b.box(x*(w/2+.002),h*.55,0,.018,h*.5,d*.6,tint(p,.7),.004);b.box(x*(w/2+.014),h*.68,0,.02,.03,d*.3,P.iron,.006);}
    b.box(0,h+.006,0,w*.72,.016,d*.66,tint(p,.75),.005);
}
// A brass guild seal. kind picks the relief.
export function seal(b,x,y,z,r,kind,p=P.bronze){
    b.at(x,y,z,()=>{
        const oct=q=>Array.from({length:8},(_,i)=>[sin((i+.5)*TAU/8)*q,cos((i+.5)*TAU/8)*q]);
        b.prism(oct(r),.05,P.ebony);b.prism(oct(r*.93),.03,p,0,0,.024);b.prism(oct(r*.8),.012,tint(p,.45),0,0,.036);
        const m=P.brass,t=.018,h=.05;
        if(kind==='trade'){b.at(0,0,h,()=>{b.lathe(0,0,0,[[r*.5,-t],[r*.52,0],[r*.44,.006]],20,m);},0,PI/2);for(let i=0;i<4;i++){const a=i*TAU/4;b.prism([[-r*.06,0],[r*.06,0],[0,r*.66]].map(([u,v])=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a)]),t,m,0,0,h);}b.ball(0,0,h,r*.12,r*.12,.02,m,10);}
        else if(kind==='salvage'){b.tube([[0,r*.62,h],[0,r*.1,h],[r*.05,-r*.3,h],[-r*.22,-r*.52,h],[-r*.42,-r*.28,h],[-r*.4,-r*.06,h]],r*.07,8,m,[r*.06,r*.07,r*.075,r*.07,r*.05,.002],1,5);b.tube(O(0,r*.6,r*.12,r*.12).map(([a,c])=>[a,c,h]),r*.035,6,m);b.rod([-r*.4,r*.24,h],[r*.4,r*.24,h],r*.04,m,6);}
        else if(kind==='star')for(let i=0;i<8;i++){const a=i*TAU/8,l=i%2?.42:.7;b.prism([[-r*.09,0],[r*.09,0],[0,r*l]].map(([u,v])=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a)]),t,m,0,0,h);}
        else{b.prism([[-r*.5,-r*.32],[r*.5,-r*.32],[0,r*.6]],t,m,0,0,h);b.prism([[-r*.24,-r*.18],[r*.24,-r*.18],[0,r*.26]],t,tint(p,.4),0,0,h+.006);}
        for(let i=0;i<8;i++){const a=i*TAU/8;b.ball(sin(a)*r*.86,cos(a)*r*.86,.042,.009,.009,.006,P.brass,6);}
    });
}
export function longhorn(b,x,y,z,s=1,p=paint(0xcbb48c,K.leather,.35,0,0,.2)){
    b.at(x,y,z,()=>{
        b.sheet(18,14,(u,v)=>{const a=(u-.5)*TAU,w=[.055,.075,.09,.115,.135,.12,.07],i=min(5.99,v*6),k=Math.floor(i),R=w[k]+(w[k+1]-w[k])*(i-k);return [sin(a)*R,-.3+v*.42,cos(a)*(.05+.03*sin(v*PI))];},p,false,1);
        for(const k of [1,-1]){b.ball(k*.068,-.02,.052,.03,.036,.03,P.black,8);b.ball(k*.022,-.25,.05,.012,.022,.014,P.black,6);b.tube([[k*.09,.07,0],[k*.24,.09,.02],[k*.4,.07,.03],[k*.52,.17,.03],[k*.56,.32,.01]],.03,9,p,[.036,.036,.032,.025,.004],1,5);}
    },0,0,0,s);
}
export function rug(b,x,z,w,d,ry=0){b.at(x,.006,z,()=>{b.quad([-w/2,0,d/2],[w/2,0,d/2],[w/2,0,-d/2],[-w/2,0,-d/2],paint(0x5c1f1a,K.cloth,.05));},ry);}
export {smooth};

// A removed thruster collar on a repair stand. The torch can work on this
// seam regardless of which hull is parked or how far its wingtips reach.
export function weldStand(b,[x,y,z],paint){
    b.at(x,0,z,()=>{
        b.box(0,.1,0,1.18,.2,.91,P.hullDark,.04);
        for(const k of [-1,1]){
            b.box(.37*k,.56,0,.19,.95,.62,paint,.03);
            b.box(.37*k,.78,.32,.2,.1,.04,P.black);
        }
        b.box(0,.97,0,1.12,.14,.83,P.iron,.03);
        b.cyl(0,1.04,0,.42,y-1.08,P.hull,16);
        b.cyl(0,y-.09,0,.47,.08,P.steel,16);
        b.box(0,y-.015,0,.91,.03,.095,P.copper);
    });
}

// Service bays. The jack controls sit outside the yellow line, away from
// the moving carriage. All fittings are part of the room's static batch.
export function guardRail(b,x,z,width,trim=P.amberPaint,angle=0){
    b.at(x,0,z,()=>{
        const n=Math.ceil(width/1.65);
        for(let i=0;i<=n;i++){
            const u=width*(i/n-.5);
            b.box(u,.085,0,.24,.17,.26,P.iron);
            b.box(u,.56,0,.105,1,.115,P.hullDark);
            b.box(u,.88,0,.118,.15,.13,trim);
            b.box(u,1.08,0,.14,.08,.14,P.lampSoft);
        }
        b.box(0,.99,0,width,.075,.09,trim);
        b.box(0,.49,0,width,.045,.055,P.steel);
        b.box(0,.12,0,width,.16,.054,P.hullLight);
        for(let i=0;i<width*2;i++)b.at(-width/2+.24+i*.5,.014,.3,()=>b.box(0,0,0,.20,.012,.39,trim),.62);
    },angle);
}

// A bridge hoist with a stowed lifting beam, twin sheaves and power feed.
export function serviceBridge(b,x,z,w,h,trim,light){
    b.at(x,0,z,()=>{
        for(const k of [-1,1]){
            const u=k*w/2;
            b.box(u,h/2,0,.24,h,.38,P.iron);
            b.box(u,h/2,.2,.11,h,.04,trim);
            b.box(u,.52,0,.46,1.04,.59,P.hullDark,.04);
            b.box(u,.86,.31,.34,.12,.028,trim);
            b.rod([u,h-1.42,0],[u-k*1.41,h,0],.115,P.hullLight,5);
            b.box(u,h-.53,.23,.12,.51,.07,light);
            b.box(0,h+k*.19,0,w+.57,.083,.46,P.iron);
        }
        b.box(0,h,0,w+.3,.33,.23,trim);
        b.box(0,h,-.26,w,.22,.11,P.black);
        for(let j=0;j<4;j++){
            const u=w/2-j*.68;
            b.tube([[u,h,-.27],[u-.32,h-.54-j*.09,-.27],[u-.68,h,-.27]],.041,5,P.black,undefined,1,3);
        }
        b.at(.34,h,0,()=>{
            b.box(0,0,0,1.8,.72,.81,P.hullDark,.055);
            b.box(0,0,.41,1.55,.47,.09,trim);
            for(let j=-2;j<=2;j++)b.at(j*.28,0,.47,()=>b.box(0,0,0,.13,.43,.03,P.black),0,0,-.43);
            for(const k of [-1,1]){
                b.box(.74*k,-.37,.19,.3,.085,.36,light);
                for(const d of [-1,1])b.rod([.52*k,-.3,d*.13],[.52*k,-1.02,d*.13],.028,P.steel,5);
                b.box(k*1.02,-1.11,0,.17,.33,.36,trim);
            }
            b.box(0,-1.02,0,2.38,.19,.31,P.iron);
            b.box(0,-1.13,0,1.51,.05,.22,light);
        });
    });
}

// Quick-release filter cassettes on the air return. Slats, captive latches
// and the indicator are readable even when the panel is only 30 pixels wide.
export function filterBank(b,x,y,z,width,count,trim,light){
    const pitch=width/count;
    b.box(x,y,z,width,.51,.24,P.hullDark,.035);
    for(let i=0;i<count;i++){
        const u=x-width/2+(i+.5)*pitch;
        b.box(u,y,z+.125,pitch-.045,.44,.038,trim);
        b.box(u,y,z+.15,pitch-.13,.33,.021,P.black);
        for(let j=-1;j<=1;j++)b.box(u-.03,y+j*.083,z+.168,pitch-.29,.028,.03,P.hullLight);
        b.box(u+pitch*.5-.124,y+.08,z+.17,.046,.09,.024,light);
        b.box(u+pitch*.5-.124,y-.075,z+.17,.05,.065,.028,P.steel);
    }
}
