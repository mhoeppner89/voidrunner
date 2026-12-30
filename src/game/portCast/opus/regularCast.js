// The six recurring regulars and the three service visitors, cut from their
// dialogue portraits. Hair, hats and masks sit on the fitted scalp. Coats use
// the contacts' pattern with collars that leave room for the hair above them.
import {K,paint,tint,random,smooth} from '../../opusHelixKit.js';
import {lock} from './hair.js';
import {mix,range,shades,BLACK,cap,hairline,fullBeard,groom,toward,bob,sweep,pulled,plait,curls,whiskers} from './contactHair.js';
import {steel,iron,black,brass,goggles,spectacles,scar,studs,hoops,scarf,tailored} from './contactGear.js';

const {sin,cos,abs,min,max,hypot,acos,PI}=Math,TAU=2*PI,RAD=PI/180;
const line=(b,pts,r,p,seg=5)=>b.tube(pts,r,seg,p);
const cloth=(hex,k=.13)=>paint(hex,K.cloth,k),hide=(hex,k=.28)=>paint(hex,K.leather,k);
const gold=paint(0xa87830,K.brass,.45),dullSteel=paint(0x767a80,K.metal,.42,0,0,.7);
const unit=(az,el)=>[sin(az*RAD)*cos(el*RAD),sin(el*RAD),cos(az*RAD)*cos(el*RAD)];
const norm=v=>{const l=hypot(...v)||1;return v.map(k=>k/l);};
const slerp=(a,b,t)=>norm(a.map((v,i)=>mix(v,b[i],t)));
const along=(shell,d,l)=>shell(Math.atan2(d[0],d[2])/RAD,Math.asin(max(-1,min(1,d[1])))/RAD,l);

const INK=shades(0x17151a,0x4c4a54,0x08070a),WHITE=shades(0x918e87,0xc4c1b8,0x55534f),
    COPPER=shades(0x7d3d1a,0xb8682f,0x2c1209),CURL=shades(0x221916,0x64503f,0x0c0808);

// ---- Hair ----------------------------------------------------------------
function moustache(b,face,tone,whisk=1.15){whiskers(b,face,tone,{cut:'moustache',whisk});}

// Fat ringlets, each a rounded coil with one lit turn lying across it.
function coils(b,shell,tone,{lift=.022,size=.0185,seed=19}={}){
    const few=b.detail<1,rand=random(seed),n=few?116:146,golden=PI*(3-Math.sqrt(5));
    cap(b,shell,tone[0],{lift:lift*755,side:.46,low:-1});
    for(let i=0;i<n;i++){
        const y=1-2*(i+.5)/n,az=Math.atan2(sin(i*golden),cos(i*golden))/RAD,el=Math.asin(y)/RAD;
        if(el<max(-6,hairline(az)+3))continue;
        const up=smooth(0,45,el),r=size*mix(.84,1.08,up)*rand(.94,1.15)*(few?1.10:1),l=lift*mix(.23,1.03,up)+rand(-.002,.003),p=shell(az,el,l),d=norm([p[0],p[1]-.012,p[2]]);
        const x=norm([d[2],0,-d[0]+1e-6]),z=norm([d[1]*x[2]-d[2]*x[1],d[2]*x[0]-d[0]*x[2],d[0]*x[1]-d[1]*x[0]]),turn=rand(0,TAU);
        b.ball(...p,r,r*.94,r,tint(tone[1],rand(.55,.95)),7);
        lock(b,range(5,t=>{const a=turn+t*3.6,k=r*(.97-.5*t),h=r*(.30+.60*sin(PI*t*.8));return p.map((v,j)=>v+x[j]*cos(a)*k+z[j]*sin(a)*k+d[j]*h);}),
            [r*.14,r*.46,r*.58,r*.42,.0004],tone,{streak:rand(.35,1),at:rand(.35,.6),steps:few?4:6,up:d,thick:.48});
    }
}
// Tall blades between clipped temples, thrown up and slightly forward.
function crest(b,shell,tone){
    const rand=random(71);
    b.sheet(8,26,(u,v)=>{const x=mix(-1,1,u),arc=mix(40,206,v),el=arc>90?180-arc:arc,[,y,z]=shell(arc>90?180:0,el,.0022);return [x*.026*sin(PI*min(1,.18+v*.8))**.5,y-.0045*x*x,z,tone[0]];},tone[0],true);
    for(let row=0;row<5;row++)for(let i=0;i<14;i++){
        const x=(row-2)*.0095+rand(-.002,.002),t=(i+.5*(row&1)+rand(-.2,.2))/13.5,arc=mix(41,204,t),el=arc>90?180-arc:arc;
        const p=shell(arc>90?180:0,el,-.003),q=shell(arc>90?180:0,el,.020),n=norm([0,q[1]-p[1],q[2]-p[2]]);
        // Blades fan from the forehead to the nape with the highest in front.
        const tall=(mix(.074,.034,smooth(.28,1,t))+.018*smooth(0,.22,t))*(1-.13*abs(row-2))*rand(.86,1.14);
        const d=norm([x*4,n[1]+.42,n[2]+.16-.30*t]),w=rand(.0090,.0128),bow=rand(-.003,.003);
        lock(b,[0,.38,.74,1].map((k,j)=>[x+d[0]*tall*k*.35+(j&1?bow:0),p[1]+mix(n[1],d[1],k)*tall*k-.004*x*x/.0004*.2,p[2]+mix(n[2],d[2],k)*tall*k]),
            [w*.9,w*1.1,w*.62,.0002],tone,{streak:rand(.15,.85),at:rand(.35,.65),steps:7,up:[row<2?-1:row>2?1:rand(-1,1),.1,.5],thick:.40});
    }
}
// Twisted ropes combed from the whole hairline to one gathering point.
function ropes(b,shell,tone,{knot,n=21,r=.0086}={}){
    const goal=norm([knot[0],knot[1]-.012,knot[2]-.002]);
    cap(b,shell,tone[0],{lift:3.2,low:0});
    for(let i=0;i<n;i++){
        const az=mix(-126,126,i/(n-1)),d=unit(az,hairline(az)+1),mid=norm([d[0]*.80+goal[0]*.2,max(.12,d[1]*.55+.52*cos(az*RAD*.62)),d[2]*.35+goal[2]*.55]);
        const path=t=>along(shell,slerp(slerp(d,mid,min(1,t*1.25)),slerp(mid,goal,t),t),.0042+.0022*sin(PI*t));
        for(const o of [0,PI])b.tube(range(30,t=>{const p=path(t),a=t*34+o,q=norm([p[0],p[1]-.012,p[2]]);return [p[0]+q[0]*sin(a)*r*.32,p[1]+cos(a)*r*.46+q[1]*sin(a)*r*.32,p[2]+q[2]*sin(a)*r*.32];}),r*.70,5,tint(tone[o?1:2],o?1.12:.72),[r*.42,r*.72,r*.72,r*.5]);
    }
}
// ---- Headwear ------------------------------------------------------------
// A broad cloth band with its folds, tied behind the head.
function wrapBand(b,shell,hex){
    const p=cloth(hex,.12),mid=az=>mix(12,37,.5+.5*cos(az*RAD)),half=az=>mix(.0115,.0150,.5+.5*cos(az*RAD));
    const on=(az,v,l=0)=>{const [x,y,z]=shell(az,mid(az),mix(.0145,.013,smooth(-.2,.9,cos(az*RAD)))+l);return [x*(1-.028*v),y+v*half(az),z*(1-.041*v*smooth(-.5,1,cos(az*RAD)))];};
    b.sheet(64,9,(u,v)=>{
        const az=u*360,k=2*v-1,f=sin(k*8+1.6*sin(az*RAD*2+.6))*(1-k*k);
        return [...on(az,k,.0016*f+.0024*(1-k*k)),tint(p,1+.20*f-.12*k*k)];
    },p,true);
    for(const v of [-1,1])line(b,range(56,u=>on(u*360,v,.0002)),.0017,tint(p,.62));
    const [,y,z]=on(180,0);
    b.ball(0,y,z-.006,.015,.013,.009,tint(p,.9),9);
    for(const s of [-1,1])b.sheet(4,7,(u,v)=>[s*(.006+.026*v)+(u-.5)*.018*(1+.4*v),y-.004-.058*v,z-.010-.010*sin(PI*v)+.003*sin(u*9),tint(p,.8+.3*u)],p,true);
}
// An officer's cap: braid band, sloping leather peak and a wide soft crown.
function peakedCap(b,shell,{crown=0xb9a47e,band=0x8f6d33}={}){
    const c=cloth(crown,.13),peak=hide(0x15171d,.55),rim=az=>mix(3,30,.5+.5*cos(az*RAD))-6*sin(az*RAD)**2;
    const base=(az,h=0,l=.0095)=>{const [x,y,z]=shell(az,rim(az),l);return [x,y+h,z];};
    const at=(az,v)=>{
        // Sides, flared welt, then the top falling back toward the middle.
        const p=base(az,.022),a=az*RAD,front=.5+.5*cos(a),w=[.119*sin(a),.077+.030*front,.131*cos(a)-.004];
        if(v<.45){const t=v/.45;return p.map((k,i)=>mix(k,w[i],i===1?t:sin(t*PI/2)));}
        const t=(v-.45)/.55,k=cos(t*PI/2);
        return [w[0]*k,w[1]+.013*sin(PI*min(1,t*2.2))*(1-t*.5)+(.118-w[1]+.004*sin(a*3))*smooth(.1,1,t),w[2]*k-.004*t];
    };
    b.sheet(52,18,(u,v)=>{const q=at(u*360,v);q[3]=tint(c,(v<.42?.80+.35*v:1.02)*(1+.05*sin(u*TAU*5+v*4)));return q;},c,true);
    line(b,range(52,u=>at(u*360,.45)),.0024,tint(c,.72));
    b.sheet(52,3,(u,v)=>[...base(u*360,-.003+.028*v,.0110)],hide(0x1b1c22,.3),true);
    for(const h of [.004,.019])line(b,range(52,u=>base(u*360,h,.0122)),.0021,gold);
    b.sheet(40,2,(u,v)=>[...base(mix(-100,100,u),.006+.011*v,.0128),tint(gold,.70+.3*abs(sin(u*90)))],gold,true);
    for(const s of [-1,1])b.ball(...base(s*68,.011,.0145),.0065,.0065,.0065,gold,9);
    const lip=(u,v)=>{const a=mix(-68,68,u),[x,y,z]=base(a,.001,.0105),f=cos((u-.5)*PI)**.7;return [x*(1+.05*v),y-.026*v*(.35+.65*f)-.004*v*v,z+.045*f*v];};
    b.sheet(28,6,(u,v)=>[...lip(u,v),tint(peak,1+.9*smooth(.5,.8,v)*(1-smooth(.8,1,v)))],peak,true);
    line(b,range(28,u=>lip(u,1)),.0022,tint(peak,1.5));
    // Diamond badge on the raised front.
    const q=at(0,.34);
    b.at(q[0],q[1]+.001,q[2]+.006,()=>{b.box(0,0,0,.021,.021,.004,gold,.001);b.box(0,0,.0026,.012,.012,.003,black,.001);},0,-.32,PI/4,[1,1.45,1]);
}
// Kit never takes the mask off. The leather helmet leaves the lined face free.
function flightMask(b,shell){
    const leather=hide(0x5b3624,.24),seam=tint(leather,1.45),liner=hide(0x201b1b,.2);
    const rim=az=>{const a=abs((az+180)%360-180);return mix(41,-52,smooth(38,72,a));};
    const helm=(az,v,l=.0100)=>shell(az,mix(rim(az),90,v),l);
    b.sheet(64,18,(u,v)=>{const az=u*360,q=helm(az,v);q[3]=tint(leather,.84+.22*v+.06*sin(az*.21+v*7));return q;},leather,true);
    line(b,range(64,u=>helm(u*360,0,.0108)),.0036,tint(leather,.55),6);
    line(b,range(64,u=>helm(u*360,.045,.0112)),.0010,seam,4);
    for(const x of [-26,0,26])line(b,range(18,t=>{const arc=mix(46,204,t),el=arc>90?180-arc:arc;return shell(arc>90?180-x:x,el,.0112);}),.0024,seam);
    // Lined face under the lenses.
    b.sheet(26,16,(u,v)=>{const az=mix(-68,68,u),el=mix(-44,45,v);return [...shell(az,el,.0060),tint(liner,1+.15*sin(v*17))];},liner,true);
    const strap=hide(0x7d5430,.3);
    b.sheet(40,3,(u,v)=>{const az=mix(42,318,u),[x,y,z]=shell(az,mix(-6,4,.5-.5*cos(az*RAD)),.0150);return [x,y+.0095*(2*v-1),z,tint(strap,1.1-.3*abs(2*v-1))];},strap,true);
    const rimPaint=paint(0xa5762c,K.brass,.55),glass=paint(0x11151c,K.metal,.92);
    for(const s of [-1,1])b.at(s*.0365,-.001,.080,()=>{
        b.lathe(0,-.012,0,[[.029,0],[.033,.006],[.033,.018],[.0315,.026],[.0265,.029],[.0245,.024]],24,rimPaint);
        b.lathe(0,.004,0,[[.0338,0],[.0348,.003],[.0338,.006]],24,tint(rimPaint,.65));
        b.lathe(0,.006,0,[[.0255,0],[.020,.0050],[.010,.0078],[0,.0084]],20,glass);
        b.at(-.008,.0140,-.008,()=>b.box(0,0,0,.010,.0008,.003,paint(0x7f97a8,K.glow,.3,.35),0),.6);
    },s*.20,PI/2);
    b.rod([-.008,.004,.101],[.008,.004,.101],.0042,rimPaint,7);
    // Respirator with a slotted plate and two canisters.
    b.at(0,-.066,.094,()=>{
        b.prism([[-.021,.027],[.021,.027],[.035,.002],[.030,-.029],[-.030,-.029],[-.035,.002]],.034,dullSteel,0,0,-.002,tint(dullSteel,.62));
        b.prism([[-.015,.020],[.015,.020],[.022,.001],[.019,-.024],[-.019,-.024],[-.022,.001]],.010,tint(dullSteel,1.2),0,0,.018,tint(dullSteel,.7));
        for(let i=0;i<4;i++)b.box(0,.011-i*.0088,.0236,.024,.0042,.003,black,.001);
    },0,-.06);
    for(const s of [-1,1]){
        b.at(s*.050,-.062,.074,()=>{
            b.lathe(0,-.012,0,[[0,0],[.021,0],[.024,.005],[.024,.020],[.021,.026],[.018,.026],[.017,.021],[0,.021]],18,dullSteel);
            b.lathe(0,.004,0,[[.0246,0],[.0254,.003],[.0246,.006]],18,tint(dullSteel,.55));
            b.lathe(0,.0095,0,[[.0165,0],[0,.001]],14,black);
        },s*.72,PI/2);
        // Tuck the lower strap under the goggle band behind the ear.
        b.sheet(18,2,(u,v)=>{
            const [x,y,z]=shell(s*mix(48,130,u),mix(-40,0,u),.016-.004*smooth(.87,1,u));
            return [x,y+.006*(2*v-1),z];
        },strap,true);
    }
}

// ---- Clothes -------------------------------------------------------------
// Shearling: a standing roll round the neck that opens into broad lapels.
const shearling=(hex,{open,wide,rolled=false,ink=0x2a1812}={})=>(b,{at,metal})=>{
    const fur=paint(hex,K.cloth,.05,0,0,.85),edge=hide(ink,.3),gap=rolled?.40:.56;
    const begin=y=>open+wide*smooth(1.20,1.42,y);
    const grain=random(hex),nap=()=>grain(-1,1);
    // Both ends come down onto the lapel instead of ending in the air.
    const spine=u=>{
        const a=mix(gap,TAU-gap,u),k=smooth(rolled?.16:.13,0,min(u,1-u)),low=at.front(Math.sign(sin(a))*(rolled?.098:.104),rolled?1.350:1.396,.030),back=smooth(.2,-.9,cos(a));
        return [.126*sin(a),1.452+.018*back,.114*cos(a)-.006].map((v,i)=>mix(v,low[i],k));
    };
    const roll=(u,w,l=0)=>{
        const q=spine(u),a=mix(gap,TAU-gap,u),end=min(u,1-u),fat=(rolled?mix(.86,1,smooth(0,.05,end)):mix(.62,1,smooth(0,.14,end)))*(rolled?1+.10*sin(u*34)*smooth(0,.1,end):1);
        const cap=smooth(0,.022,end)**.5,h=(rolled?.036:.043)*fat*cap,r=(rolled?.034:.030)*fat*cap,x=cos(w)*(r+l)+.010*sin(w),y=sin(w)*(h+l);
        return [q[0]+sin(a)*x,q[1]+y,q[2]+cos(a)*x];
    };
    // Uneven pile on a seam that still closes round the roll.
    b.sheet(132,20,(u,v)=>{const w=v*TAU,n=v%1?nap()*smooth(.01,.07,min(u,1-u)):0;return [...roll(u,w,.0021*n+.0018*sin(u*47+4*sin(w))),tint(fur,.86+.15*n+.14*sin(w))];},fur,true);
    for(const s of [-1,1]){
        const width=v=>(rolled?.42:.60)*(.05+.95*smooth(0,.70,v)**.8)*(1-.16*smooth(.90,1,v));
        const fold=(u,v,l=0)=>{const y=mix(1.075,1.412,v)-.016*u*smooth(.6,1,v);return at(s*(begin(y)-.03+u*width(v)),y,.034+.012*sin(PI*min(1,u*1.05))+l);};
        b.sheet(18,44,(u,v)=>{const n=u&&u<1&&v&&v<1?nap():0;return [...fold(u,v,.0020*n),tint(fur,.98+.15*n-.16*u)];},fur,true);
        for(const [f,n] of [[v=>fold(1,v,-.002),24],[u=>fold(u,1,-.002),10],[u=>fold(u,0),6]])line(b,range(n,f),.0036,edge,6);
        const q=fold(.72,.70,.004);b.ball(...q,.0066,.0066,.0045,metal,9);
    }
};
// The neck ring of a pressure suit, wide enough for a chin to clear it.
const helmetRing=({shell=0x9b9789,rim=0x747a82,button=0xc6a873})=>b=>{
    const s=paint(shell,K.metal,.42,0,0,.7),r=paint(rim,K.metal,.42,0,0,.6),line0=paint(0x17191e,K.leather,.3);
    b.at(0,1.432,.002,()=>{
        b.lathe(0,0,0,[[.104,-.026,line0],[.139,-.026,line0],[.143,-.012,line0],[.139,.000,s],[.1405,.006,s],[.1385,.022,r],[.1335,.031,r],[.1235,.033,r],[.1165,.026,line0],[.108,-.006,line0],[.090,-.024,line0]],44,s);
        for(const a of [0,2.15,-2.15])b.at(.143*sin(a),-.001,.143*cos(a),()=>{b.box(0,0,0,.040,.036,.012,black,.004);b.box(0,.001,.007,.021,.016,.006,cloth(button,.4),.002);},a);
        for(let i=0;i<9;i++){const a=(i+.5)*TAU/9;b.ball(.1395*sin(a),.013,.1395*cos(a),.0030,.0030,.0030,iron,6);}
    },0,.10,0,[1,1,.96]);
};
const zipper=(b,{at})=>{
    const p=hide(0x15161a,.3);
    b.sheet(5,26,(u,v)=>at(mix(-.10,.16,u),mix(.97,1.415,v),.0385+.002*sin(PI*u)),p,true);
    for(let i=0;i<34;i++){const q=at(.03,mix(.98,1.405,(i+.5)/34),.0415);b.box(...q,.0085,.0048,.003,i&1?brass:tint(brass,.6),.001);}
};
const seam=(y,hex)=>(b,{at})=>{for(const turn of [0,PI])line(b,range(24,u=>at(turn+mix(-1.12,1.12,u),y,.0275)),.0034,hide(hex,.2));};
const vents=hex=>(b,{at})=>{for(const s of [-1,1])b.at(...at(s*.62,1.248,.036),()=>{
    b.lathe(0,-.010,0,[[.030,0],[.038,.004],[.038,.013],[.032,.019],[.028,.017],[.027,.011],[0,.011]],22,steel);
    b.lathe(0,.002,0,[[.021,0],[.020,.005],[.016,.007],[0,.007]],18,black);
    b.ball(0,.008,0,.0135,.0045,.0135,paint(hex,K.metal,.7),12);
},s*.62,PI/2-.08);};
// A folded cowl running into a short cape. It clears both upper arms.
const mantle=({colour,band,brooch=gold,drop=.030,seed=0,girth=0})=>(b,{at})=>{
    const wool=cloth(colour,.12),rows=[[0,.084,.082,1.434],[.09,.100,.098,1.462],[.18,.121,.117,1.464],[.27,.137,.130,1.443],[.36,.140,.131,1.428],[.48,.181,.142,1.430],[.62,.236,.156,1.408],[.76,.268,.168,1.362],[1,.279,.184,1.232]];
    const fold=(a,v)=>{const lower=smooth(.40,.95,v),neck=smooth(.02,.14,v)*(1-smooth(.26,.42,v));return lower*(.010*sin(6*a+1.3*sin(2*a)+v*2+seed)+.004*sin(13*a-v*4))+neck*.0055*sin(3*a+v*30+seed);};
    const body=(a,v,l=0)=>{
        let j=0;while(j<rows.length-2&&rows[j+1][0]<v)j++;
        const p=rows[j],q=rows[j+1],t=min(1,max(0,(v-p[0])/(q[0]-p[0]))),[w,d,y]=[1,2,3].map(k=>mix(p[k],q[k],t));
        const f=fold(a,v)+l,front=max(0,cos(a)),low=smooth(.55,1,v);
        const full=girth*smooth(.36,.66,v);
        return [sin(a)*(w+f+full),y-(.016+.010*sin(a))*front*smooth(0,.2,v)-low*(drop*sin(a-.25)+.028*front),cos(a)*(d+f+full*.75)+.002];
    };
    b.sheet(66,30,(u,v)=>{const a=u*TAU,f=fold(a,v),e=band!=null&&(v>.965||v>.86&&v<.915);return [...body(a,v),tint(e?cloth(band):wool,(1+20*f)*(.90+.12*cos(a-.5))*(v<.10?.55:1))];},wool,true);
    line(b,range(60,u=>body(u*TAU,1)),.0042,tint(band!=null?cloth(band):wool,.8),6);
    // The loose end crosses the chest from the brooch to the far shoulder.
    const over=(u,v)=>{const a=mix(-.62,1.95,u),top=.30+.03*sin(u*5),low=mix(.44,.74,sin(PI*min(1,.15+u*.72)));return body(a,mix(top,low,v),.0085+.0065*sin(PI*v)+.0025*sin(v*15+u*4));};
    b.sheet(34,12,(u,v)=>[...over(u,v),tint(wool,(1.12-.20*v)*(1+.13*sin(v*15+u*4)))],wool,true);
    line(b,range(34,u=>over(u,1)),.0034,tint(wool,.62),6);
    const c=over(.07,.52);
    b.at(c[0],c[1],c[2]+.008,()=>{b.lathe(0,-.006,0,[[0,0],[.024,0],[.026,.005],[.023,.010],[.019,.008],[.016,.012],[0,.014]],22,brooch);for(let i=0;i<6;i++){const a=i*TAU/6;b.ball(.0185*cos(a),.006,.0185*sin(a),.0024,.002,.0024,tint(brooch,1.4),6);}},-.55,PI/2-.25);
};
// Overlapping steel on one shoulder with rolled edges.
const pauldron=side=>b=>b.at(side*.160,1.362,-.002,()=>{
    for(let n=0;n<3;n++){
        const on=(u,v)=>{const a=mix(-1.25,1.25,u),e=mix(1.52-n*.56,.84-n*.56,v),r=.0885+n*.0035;return [side*cos(e)*cos(a*.8)*r*1.02,sin(e)*r*.90,sin(a)*r*1.06*cos(e*.45)];};
        b.sheet(16,5,(u,v)=>[...on(u,v),tint(dullSteel,(1.08-n*.10)*(.92+.12*sin(u*7+n)))],dullSteel,true);
        for(const v of [0,1])line(b,range(16,u=>on(u,v)),.0024,tint(dullSteel,v?.55:.8));
        for(const u of [.10,.90])b.ball(...on(u,.62),.0042,.0042,.0042,iron,7);
    }
});
const ribbons=(b,{at})=>{
    const front=(u,v)=>at(mix(-.30,.17,u),mix(.90,1.405,v),.0385),dark=cloth(0x1f232e);
    b.sheet(8,22,front,dark,true);line(b,range(22,v=>front(0,v)),.0024,tint(dark,1.7));
    for(const y of [1.300,1.279]){b.sheet(10,2,(u,v)=>at(mix(.24,.80,u),y+.013*v+.010*u,.034),gold,true);line(b,range(10,u=>at(mix(.24,.80,u),y+.010*u,.0345)),.0015,tint(gold,.5));}
    for(const y of [1.225,1.135,1.045])for(const s of [-1,1])b.ball(...at(s*.40,y,.036),.0085,.0085,.0055,gold,9);
};

const FLIGHT={female:true,collar:'none',roll:0x15171c,rollHeight:.070,pockets:false,metal:brass};
const SHEARLING={leather:true,collar:'none',open:.36,wide:.25,vee:.072,edge:0x2a1812,edgeKind:K.leather,belt:0x3a271b,metal:iron};
const shear=(c,fur,rolled)=>({...SHEARLING,...c,extra:[shearling(fur,{open:SHEARLING.open,wide:SHEARLING.wide,rolled})]});
const make=({cut,...p})=>({...p,dressBody:(b,skin)=>tailored(b,skin,{coat:p.coat,...cut})});

export const namedRegulars={
    gage:make({coat:0x3f2720,skin:0x7b4a30,hair:0x17151a,faceOptions:{beard:1.35,scalp:1,frown:.06,smirk:.35,warmth:.15,eye:1},
        dressHead(b,shell,face){
            coils(b,shell,INK);
            groom(b,shell,INK,{seed:6,gap:9,len:.020,lift:[-1,3,3],width:.0050,flow:toward(0,-1,-.3),where:(az,el)=>abs(az)>56&&el<22,layers:1,steps:3});
            fullBeard(b,face,INK,{tip:-.146,square:.5});moustache(b,face,INK);hoops(b,gold,.009,[-1]);
        },
        cut:shear({shirt:0x3b3f49},0xb09a75)}),
    suki:make({coat:0x5a2a1f,skin:0xb87c50,hair:0x151b27,faceOptions:{scalp:.72,smirk:.35,raise:[1.2,.7],eye:1},
        dressHead(b,shell){crest(b,shell,BLACK);studs(b,steel);},
        cut:shear({female:true,shirt:0x6f624d},0xb3a182)}),
    cass:make({coat:0xa3967e,skin:0x76442c,hair:0x17151a,faceOptions:{scalp:.9,smirk:.25,raise:[.8,1.2],eye:1},
        dressHead(b,shell){
            pulled(b,shell,INK,{knot:[.006,-.004,-.100],lift:6,n:34});
            plait(b,[[.006,-.004,-.102],[.046,-.030,-.112],[.078,-.063,-.120],[.108,-.106,-.128],[.127,-.157,-.136],[.127,-.253,-.135]],.0200,INK,{turns:7,tie:iron,tail:.034});
            wrapBand(b,shell,0x6c3422);studs(b,steel);
        },
        cut:{...FLIGHT,yoke:0x6b3020,edge:0x2a2a2c,edgeKind:K.leather,panel:(a,y)=>y>1.322?0x6b3020:null,
            extra:[helmetRing({shell:0x8f8878,rim:0x703423,button:0xb87b2e}),vents(0xa8451c),zipper,seam(1.319,0x3a1b14)]}}),
    amos:make({coat:0x1c1f29,skin:0x855132,hair:0xb9b5ab,faceOptions:{scalp:.6,grey:true,beard:1.3,frown:.14,hood:.05,eye:1},
        dressHead(b,shell,face){
            groom(b,shell,WHITE,{seed:6,gap:8.5,len:.024,lift:[-1,4,4.5],width:.0052,flow:toward(0,-1,-.35),where:(az,el)=>abs(az)>52&&el<16,layers:1,steps:4});
            fullBeard(b,face,WHITE,{tip:-.166,square:.12,seed:23,rows:6,reach:.004,gap:.0050});moustache(b,face,WHITE,1.25);peakedCap(b,shell);
        },
        cut:{collarPaint:0x20242f,lining:0x20242f,edge:0xa87830,tall:.058,flare:.016,gap:.52,shoulder:0x20242f,pockets:false,metal:iron,belt:0x1a1c22,extra:[ribbons]}}),
    pearl:make({coat:0x3a1c26,skin:0x87543a,hair:0xc4c0b6,faceOptions:{scalp:.35,grey:true,warmth:.2,smirk:.2,raise:[1.1,.8],eye:1},
        dressHead(b,shell){bob(b,shell,shades(0x9a978f,0xc8c5bc,0x605e5a),{part:18,ends:[-.104,-.088],lift:13,fringe:-1,seed:19,flare:-.010});},
        cut:{female:true,collar:'none',pockets:false,extra:[mantle({colour:0x866630,band:0x3f1f2a})]}}),
    kit:make({coat:0x652a20,skin:0x2a2220,hair:0x201b1b,hands:true,faceOptions:{scalp:1,eye:1,fit:(x,y,z)=>[x*(1-.18*smooth(.060,.074,abs(x))*smooth(.030,.010,z)),y,z]},
        dressHead:flightMask,
        cut:{female:true,leather:true,collar:'none',roll:0x1a1718,edge:0x3a1a15,edgeKind:K.leather,straps:[-1],strap:0x6b5236,strapWidth:.24,pockets:false,metal:steel,extra:[scarf(0x70271c,{full:1.1,drop:.034}),pauldron(-1)]}})
};
// Figure rigs, faces and colours for pilots who come in with their helmets off.
export const serviceVisitors={
    crew:make({rig:'crew',face:'suki',skinMap:'woman',coat:0x5b5038,trim:0x3f3a2c,skin:0xb87850,hair:0x7e3218,outfit:'flight',faceOptions:{scalp:.75,smirk:.18,eye:2},
        dressHead(b,shell){
            ropes(b,shell,COPPER,{knot:[-.030,-.036,-.078]});
            plait(b,[[-.026,-.034,-.072],[-.070,-.056,-.062],[-.112,-.076,-.022],[-.140,-.096,.036],[-.138,-.140,.090],[-.108,-.205,.119],[-.088,-.285,.130]],.0235,COPPER,{turns:8,tie:steel,tail:.042,taper:.70});
        },
        cut:{...FLIGHT,yoke:0x6a5e42,edge:0x24231f,edgeKind:K.leather,panel:(a,y)=>abs(a)>1.05&&y>1.16?0x3f3a2c:null,
            extra:[helmetRing({shell:0x565b62,rim:0x6d737a,button:0xb8a078}),zipper,seam(1.349,0x2c281d)]}}),
    'stock-traffic':make({rig:'drifter',face:'man',skinMap:'man',coat:0x3d2820,trim:0x8a3b22,skin:0xa8693f,hair:0x221916,outfit:'bomber',faceOptions:{beard:1.25,scalp:.95,frown:.08,squint:.09,eye:1},
        dressHead(b,shell,face){
            curls(b,shell,CURL,{seed:31,gap:12.5,size:.0150,lift:13,layers:2,low:-7,hang:.010,where:(az,el)=>abs(az)>44||el>66||el<30});
            whiskers(b,face,CURL,{length:.0135,gap:.0052});goggles(b,(a,e,l=0)=>shell(a,e,l+.009),{el:46});
            scar(b,face,[[-.050,-.012],[-.046,-.022],[-.042,-.030]],{colour:0x6e3524});
        },
        cut:shear({shirt:0x3a3e47},0x7c3c20,true)}),
    'lane-patron':make({rig:'drifter',face:'amos',skinMap:'man',coat:0x2f2c22,trim:0x5f5530,skin:0x94603f,hair:0xb9b5ab,outfit:'wrap',faceOptions:{scalp:.35,smirk:.3,warmth:.15,eye:1},
        dressHead(b,shell,face){
            sweep(b,shell,WHITE,{side:1,part:33,height:24,end:[-34,-60],seed:47,wide:1.1,flick:.002});spectacles(b,face,{rim:steel});
        },
        cut:{collar:'none',roll:0x17181b,pockets:false,extra:[mantle({colour:0x5a5026,brooch:paint(0x80583a,K.brass,.45),drop:.040,seed:2,girth:.026})]}})
};
