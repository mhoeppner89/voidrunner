// Centred on the eye line. Hair and accessories are baked into the animated
// head mesh, leaving the eyelid and mouth patches free to move.
import {K,paint,tint,smooth} from './opusHelixKit.js';
import {buildFace} from './opusHelixPeople.js';

const {sin,cos,PI,abs,max,pow}=Math,TAU=2*PI;
const brass=paint(0xce9b51,K.brass,.54,0,0,.7),rubber=paint(0x28212a,K.leather,.24);
const ring=fn=>Array.from({length:29},(_,i)=>fn(i*TAU/28));

function hairline(b,hair,style){
    // Comb the crown toward the nape, where the band or braid starts.
    const long=style==='bob';
    b.sheet(56,18,(u,v)=>{
        const a=u*TAU,c=cos(a),s=sin(a),front=smooth(.15,.80,c);
        const edge=long?-.139+.196*front+.013*sin(3*a):-.069+.091*smooth(-.62,.12,c)+.048*front;
        const y=edge+(.144-edge)*v;
        const d=Math.sqrt(max(0,1-pow(max(0,y-.012)/.133,2)));
        const lock=cos(17*a+2*v+sin(a*4));
        const r=d*(1+.024*lock+(long?.13+.12*(1-v):0));
        return [.087*s*r-.014*v*(long?1:0),y,.110*c*r-.003,
            tint(hair,.89+.1*lock+.22*sin(PI*v))];
    },hair,true);
}

function braid(b,hair,trim,side){
    const path=(t,i)=>{
        const a=t*24+i*TAU/3,r=.012*(1-.45*t);
        return [side*(.078+.029*sin(PI*t))+r*sin(a),.046-.204*t,-.041-.05*t+r*cos(a)];
    };
    for(let i=0;i<3;i++)b.tube(Array.from({length:17},(_,j)=>path(j/16,i)),.011,6,tint(hair,.85+.15*i));
    b.cyl(side*.081,-.153,-.088,.022,.023,trim,10);
}

function cap(b,style,trim){
    const beret=style==='beret',watch=style==='watchcap';
    b.sheet(40,14,(u,v)=>{
        const a=u*TAU,e=v*PI/2,c=cos(a),s=sin(a);
        const billow=beret?1+.29*sin(PI*v):1;
        const r=cos(e)*(1+.12*sin(PI*v))*billow;
        const y=.035+.018*c+sin(e)*(beret?.104:watch?.135:.116);
        return [s*r*.094+(beret?.052*sin(PI*v):0),y-(beret?.046*s*r:0),c*.111*r,
            tint(trim,1+(watch?.14*cos(34*a):.06*sin(9*a))+.16*v)];
    },trim,true);
    b.sheet(44,5,(u,v)=>{
        const a=u*TAU,c=cos(a),s=sin(a);
        return [s*.096,(watch?.008:.03)+.019*c+v*(watch?.058:.025),c*.114,
            watch?tint(trim,.85+.16*cos(35*a)):rubber];
    },trim,true);
    if(watch)return;
    if(!beret){
        b.sheet(22,5,(u,v)=>{
            const a=(u-.5)*2.65,r=1+v*.54*cos(a);
            return [.095*sin(a)*r,.051-.024*v-.024*abs(sin(a)),.11*cos(a)*r];
        },rubber,true);
        b.tube(ring(a=>[.097*sin(a),.041+.019*cos(a),.115*cos(a)]),.004,5,brass);
    }
    b.at(beret?-.042:0,.085,beret?.104:.111,()=>{
        b.box(0,0,0,.034,.034,.008,brass,.004);
        b.box(0,0,.006,.02,.02,.005,rubber);
    },beret?-.33:0,0,.785);
}

function implant(b){
    const lens=paint(0x38def7,K.glow,.6,1.3);
    b.tube([[.083,-.002,-.006],[.081,.018,.052],[.051,.012,.095],[.03,.007,.102]],.009,6,rubber);
    b.at(.034,.004,.102,()=>{
        b.lathe(0,-.015,0,[[0,0],[.032,0],[.032,.024],[.025,.032],[0,.032]],14,brass);
        b.cyl(0,.017,0,.021,.005,rubber);
        b.cyl(0,.022,0,.012,.003,lens);
    },.18,PI/2);
    b.at(.08,0,-.003,()=>b.cyl(0,0,0,.032,.018,rubber),0,0,-PI/2);
}

export function customerPortrait(b,skin,{rig,style,hair:colour,trim:accent,id}){
    const hair=paint(colour,K.hair,.32),trim=paint(accent,K.cloth,.18);
    const female=rig==='crew'||rig==='stock-traffic'||style==='bob'||style==='braid'||id==='regular-fenna';
    const older=rig==='drifter'||id==='regular-lars';
    const profile=female?'stock-traffic':older?'drifter':'docker';
    const traits={fade:style!=='shaved',earring:style==='bun'||style==='coils',
        age:older?.95:style==='shaved'?.62:.18,scar:style==='crest',
        freckles:style==='bob',moustache:!female&&style==='beret',
        beard:older?(style==='crest'?.008:.031):!female&&style==='turban'?.017:0,
        wide:style==='shaved'?1.09:style==='bun'?.95:1};
    const patches=buildFace(b,profile,skin,hair,style==='officer'?.36:0,traits);
    customerHair(b,style,hair,trim);
    return patches;
}

// The fitted review heads share each regular's signature headgear.
export function customerHair(b,style,hair,trim){
    if(style==='shaved')implant(b);
    else if(style==='crest'){
        // A narrow strip of swept blades over clipped temples.
        for(let i=0;i<13;i++){
            const a=-.8+i*.20,r=.064-.026*abs(sin(a));
            const point=t=>[.014*t,.012+(.12+r*t)*cos(a+.12*t),-(.097+.04*t)*sin(a+.18*t)];
            b.tube([point(0),point(.58),point(1)],.019,7,tint(hair,.84+.24*sin(i*7)),[.022,.023,.005]);
        }
    }else if(style==='coils'){
        // Interlocking curls give the crown a broken outline even at low resolution.
        b.ball(0,.074,-.028,.116,.107,.116,hair,14);
        for(let i=0;i<35;i++){
            const a=i*2.4,h=(i+.5)/35,r=Math.sqrt(1-h*h),s=.031+.011*sin(7*i);
            b.ball(.106*r*sin(a),.059+.106*h+.021*cos(a),-.023+.103*r*cos(a),
                s,s*1.1,s,tint(hair,.92+.20*sin(i*5)),7);
        }
    }else if(style==='turban'){
        b.ball(0,.077,-.012,.107,.099,.126,trim,16);
        for(let i=0;i<5;i++){
            const r=1-.028*i;
            b.tube(ring(a=>[.093*r*sin(a),.05+.021*i+.025*cos(a)+.022*sin(a+i*.6),.113*r*cos(a)-.009]),
                .024,8,tint(trim,.79+.07*i));
        }
    }else if(['beret','watchcap','officer'].includes(style))cap(b,style,trim);
    else{
        hairline(b,hair,style);
        if(style==='braid'){
            for(const k of [-1,1])braid(b,hair,trim,k);
            b.tube(ring(a=>[.086*sin(a),.043+.014*cos(a),.106*cos(a)]),.013,6,trim);
        }
        if(style==='bun'){
            b.ball(0,.132,-.068,.068,.071,.072,hair,16);
            for(let i=0;i<5;i++)b.tube(ring(a=>[.064*sin(a),.107+.012*i+.011*sin(a),-.068+.066*cos(a)]),
                .008,5,tint(hair,.84+i*.09));
            b.rod([-.096,.142,-.071],[.102,.097,-.071],.005,brass,6);
        }
    }
}
