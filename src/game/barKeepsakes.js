// What a finished side story leaves behind in its bar. The words are in
// sideStories.js; `path` is the ending and `visits` counts the returns.
// Everything goes into the room's own static batch as ghost geometry, so
// the baked light and the visitors' places stay the same with or without it.
import {Object3D} from 'three';
import {K,A,paint,tint} from './opusHelixKit.js';
import {P,GLYPH,lettering,span} from './opusHelixProps.js';
import {slab,poly,TAU} from './planetPortKit.js';

const {sin,cos,PI,min,max}=Math,both=[-1,1];
const brass=paint(0xf0b64a,K.brass,.82,.16,0,.12),bronze=paint(0x9a5a2a,K.brass,.7,.05,0,.3),copper=paint(0xd07a4c,K.brass,.72,.08,0,.2);
const silver=paint(0xc3ccd2,K.brass,.8,.06,0,.15),black=paint(0x2a2320,K.brass,.6,.02,0,.2);
const paper=paint(0xeee4cd,K.cloth,.1,.12),paper2=paint(0xd2c5a8,K.cloth,.1,.06),ink=paint(0x2b3448,K.cloth,.1),stamp=paint(0xc93a2c,K.cloth,.1,.2);
const red=paint(0xc23a34,K.cloth,.12,.12),deep=paint(0x8b2426,K.cloth,.12,.06),gold=paint(0xf6c873,K.cloth,.12,.2);
const linen=paint(0xe7ecea,K.cloth,.1,.12),mint=paint(0x8fc0b4,K.cloth,.12,.06),navy=paint(0x2c4568,K.cloth,.12,.06),teal=paint(0x3fc6c0,K.cloth,.14,.16);
const leaf=[paint(0x5fae45,K.cloth,.3,.12),paint(0x3f8a3a,K.cloth,.3,.08),paint(0x8ccf5a,K.cloth,.3,.16)];
const peel=paint(0xf28a24,K.leather,.5,.2,0,.1),pith=paint(0xfff0cf,K.leather,.3,.2,0,0),flesh=paint(0xffab3b,K.leather,.7,.34,0,0);

// ---- Shared pieces ---------------------------------------------------------
// A narrow standing shelf near the camera. Small things have to be close to
// read on a phone, and a shelf at elbow height hides only the empty floor.
const oval=(w,d)=>{
    const r=d/2,k=w/2-r,p=[];
    for(const s of [1,-1])for(let i=0;i<=8;i++){const a=-PI/2+PI*i/8;p.push([s*(k+cos(a)*r),s*sin(a)*r]);}
    return p;
};
function shelf(b,w,d,y,{top,body,edge}){
    slab(b,0,y-.07,0,oval(w-.34,d-.18),y-.07,body);
    slab(b,0,.09,0,oval(w-.26,d-.1),.09,edge);
    slab(b,0,y-.05,0,oval(w-.04,d-.04),.035,edge);
    slab(b,0,y,0,oval(w,d),.055,top);
}
// Cloth of one width along a path. at(v) gives its middle and half its width.
// Each stripe is a sheet of its own, which keeps the edges between them sharp.
function weave(b,at,bands,{nu=6,nv=10,fold=.012,waves=2.5}={}){
    for(const [from,to,p] of bands)b.sheet(nu,max(1,Math.ceil(nv*(to-from))),(u,v)=>{
        const t=from+(to-from)*v,{c,w,n=[0,0,1]}=at(t),k=2*u-1,f=fold*sin(k*waves*PI+t*5);
        return c.map((q,i)=>q+w[i]*k+n[i]*f);
    },p,true);
}
const stripes=(n,a=red,c=gold,thin=.3)=>Array.from({length:n},(_,i)=>[[i/n,(i+1-thin)/n,a],[(i+1-thin)/n,(i+1)/n,c]]).flat();
function fringe(b,{c,w},drop,p=gold,n=9){
    for(let i=0;i<n;i++){
        const k=2*i/(n-1)-1,q=c.map((v,j)=>v+w[j]*k*.94);
        b.rod(q,[q[0]+.012*sin(i*2.3),q[1]-drop*(.85+.15*cos(i*4)),q[2]+.006],.0075,p,4);
    }
}
// Straight runs joined by rounded folds, as [x,y,z] at an even speed.
function run(points){
    const len=points.slice(1).map((p,i)=>Math.hypot(...p.map((v,j)=>v-points[i][j]))),all=len.reduce((a,l)=>a+l,0);
    return t=>{
        let s=min(1,max(0,t))*all,i=0;
        while(i<len.length-1&&s>len[i])s-=len[i++];
        const k=s/len[i];return points[i].map((v,j)=>v+(points[i+1][j]-v)*k);
    };
}
function sheetOfPaper(b,w,d,p,{lines=6,mark}={}){
    b.box(0,0,0,w,.006,d,p,0);
    for(let i=0;i<lines;i++)b.box(-w*.06*(i%3),.0045,d*(-.36+.62*i/lines),w*(.74-.12*(i%3)),.002,d*.035,ink,0);
    if(mark)b.at(w*.2,.007,d*.33,()=>b.box(0,0,0,w*.34,.002,d*.13,mark,0),.3);
}
function clock(b,x,y,z,r,hour){
    b.at(x,y,z,()=>{
        b.at(0,0,0,()=>{
            b.lathe(0,-.03,0,[[0,0],[r,0],[r*1.06,.02],[r*1.06,.045],[r*.95,.05],[r*.93,.036],[0,.036]],24,P.brass);
            b.lathe(0,.007,0,[[r*.92,0],[0,.001]],24,paint(0xfff0cc,K.glow,.4,.62));
        },0,PI/2);
        for(let i=0;i<12;i++){const a=i*TAU/12,l=i%3?.1:.2;b.rod([sin(a)*r*.86,cos(a)*r*.86,.013],[sin(a)*r*(.86-l),cos(a)*r*(.86-l),.013],r*(i%3?.022:.04),P.black,4);}
        const a=hour*TAU/12;b.rod([0,0,.018],[sin(a)*r*.5,cos(a)*r*.5,.018],r*.06,P.black,5);b.rod([0,0,.023],[0,r*.74,.023],r*.04,P.black,5);
        b.ball(0,0,.024,r*.09,r*.09,.008,P.red,8);
        for(const k of both)b.rod([k*r*.5,-r*.82,0],[k*r*.72,-r*1.16,0],r*.08,P.brass,6);
    });
}

// ---- Nacre: the brass pawn ------------------------------------------------
const turned={
    pawn:[[.31,0],[.32,.05],[.27,.1],[.21,.14],[.19,.2],[.12,.33],[.1,.48],[.12,.56],[.21,.6],[.21,.64],[.12,.67],[.16,.73],[.185,.82],[.16,.91],[.09,.975],[0,1]],
    stout:[[.36,0],[.37,.09],[.29,.13],[.29,.2],[.2,.24],[.17,.46],[.24,.5],[.24,.56],[.17,.59],[.23,.7],[.24,.8],[.18,.93],[0,1]],
    slim:[[.25,0],[.26,.04],[.16,.09],[.09,.2],[.075,.55],[.15,.6],[.09,.64],[.15,.69],[.09,.73],[.13,.81],[.135,.88],[.08,.98],[0,1]],
    facet:[[.33,0],[.33,.1],[.24,.16],[.13,.24],[.13,.58],[.23,.62],[.23,.67],[.1,.7],[.21,.84],[0,1]],
    ringed:[[.3,0],[.31,.07],[.22,.11],[.24,.16],[.17,.2],[.19,.25],[.13,.3],[.11,.54],[.2,.58],[.12,.64],[.17,.74],[.17,.86],[.1,.96],[0,1]],
};
function pawn(b,h,p=brass,kind='pawn',seg=kind==='facet'?6:16){
    b.lathe(0,0,0,turned[kind].map(([r,y])=>[r*h,y*h]),seg,p);
}
const taller=(h,neck,head)=>[[.33,0],[.34,.05],[.27,.1],[.2,.15],[.13,.32],[.105,neck],[.19,neck+.05],[.19,neck+.08],...head].map(([r,y])=>[r*h,y*h]);
function piece(b,kind,p){
    const s=.098;
    if(kind==='P')return pawn(b,s,p,'pawn',10);
    if(kind==='R'){
        b.lathe(0,0,0,taller(s,.7,[[.13,.82],[.2,.88],[.2,1.12],[0,1.12]]),10,p);
        for(let i=0;i<4;i++)b.at(0,s*1.16,0,()=>b.box(0,0,s*.155,s*.13,s*.13,s*.08,p,.002),i*TAU/4+.4);
    }else if(kind==='N'){
        b.lathe(0,0,0,taller(s,.36,[[.14,.47],[0,.47]]),10,p);
        const o=[[-.17,.44],[.17,.44],[.15,.66],[.06,.76],[.29,.73],[.33,.86],[.12,1.09],[.07,1.25],[-.03,1.13],[-.17,.98],[-.22,.72]];
        b.prism(o.map(([x,y])=>[x*s,y*s]),s*.2,p);
    }else if(kind==='B')b.lathe(0,0,0,taller(s,.76,[[.11,.88],[.165,1],[.15,1.14],[.06,1.29],[.05,1.33],[0,1.38]]),10,p);
    else if(kind==='Q'){
        b.lathe(0,0,0,taller(s,.96,[[.12,1.08],[.23,1.42],[.13,1.42],[0,1.47]]),10,p);
        for(let i=0;i<6;i++){const a=i*TAU/6;b.ball(sin(a)*s*.2,s*1.46,cos(a)*s*.2,s*.05,s*.06,s*.05,p,6);}
        b.ball(0,s*1.53,0,s*.07,s*.07,s*.07,p,8);
    }else{
        b.lathe(0,0,0,taller(s,1.04,[[.12,1.15],[.21,1.46],[.12,1.55],[0,1.56]]),10,p);
        b.box(0,s*1.71,0,s*.075,s*.3,s*.075,p,.001);b.box(0,s*1.74,0,s*.24,s*.075,s*.07,p,.001);
    }
}
// Shavings come off a lathe as springs.
function curl(b,x,y,z,r,l,ry,p=brass,turns=3.4){
    b.at(x,y,z,()=>b.tube(Array.from({length:28},(_,i)=>{const t=i/27,a=t*TAU*turns;return [(t-.5)*l,r+cos(a)*r*(1-.45*t),sin(a)*r*(1-.45*t)];}),.008,4,p,undefined,.4),ry);
}
const nacre={
    witness(b){
        // One corner of the good handkerchief is still folded over.
        for(let i=0;i<3;i++)b.at(-.02,.008+i*.016,.01,()=>b.box(0,0,0,.36-i*.02,.014,.29-i*.02,i%2?linen:navy,.005),.18+i*.05);
        b.at(-.02,.047,.01,()=>pawn(b,.3),.3);
        // Her certificate, rolled and tied.
        b.at(.4,.043,.03,()=>{
            b.rod([-.17,0,0],[.17,0,0],.042,paper,14);
            for(const k of both)b.at(k*.171,0,0,()=>b.lathe(0,-.001,0,[[.033,0],[.026,.002],[.021,.002],[.014,.003]],12,ink),0,0,-k*PI/2);
            b.at(0,0,0,()=>b.lathe(0,-.015,0,[[.0435,0],[.0455,.004],[.0455,.026],[.0435,.03]],14,stamp),0,0,PI/2);
            for(const k of both)b.prism([[0,0],[k*.05,.022],[k*.055,-.014]],.008,stamp,0,.02,.042);
            for(const k of both)b.prism([[0,.01],[k*.022,-.055],[k*.043,-.047]],.004,stamp,0,.012,.044);
        },-.24);
        return .38;
    },
    witnessLater(b,s){
        let y=0;
        for(let i=0;i<15;i++){
            const thick=i%4===1?.02:.011,p=i%4===1?paper2:i%3?paper:linen;
            b.at(.018*sin(i*2.7)-.03,y+thick/2,.014*cos(i*1.9)-.02,()=>b.box(0,0,0,.46,thick-.002,.31,p,.002),.11*sin(i*4.1));
            y+=thick;
        }
        b.at(-.03,y+.004,-.02,()=>sheetOfPaper(b,.45,.31,paper,{lines:5}),.07);
        // An older one has slid forward and hangs over the edge.
        const drop=run([[.52,.006,-.12],[.52,.006,s.d/2-.012],[.522,-.012,s.d/2+.012],[.53,-.27,s.d/2+.02]]);
        b.sheet(1,14,(u,v)=>{const c=drop(v);return [c[0]+(u-.5)*.27,c[1],c[2]];},paper,true);
        for(let i=0;i<5;i++)b.box(.526-.012*(i%2),-.055-i*.03,s.d/2+.025,.2-.05*(i%2),.009,.003,ink,0);
        b.at(.55,-.225,s.d/2+.026,()=>{b.box(0,0,0,.13,.046,.003,stamp,0);b.box(0,0,.002,.105,.024,.003,paper,0);b.box(0,0,.004,.08,.009,.002,stamp,0);},0,0,.16);
        b.at(-.06,y+.008,-.01,()=>pawn(b,.25));
        return y+.27;
    },
    erase(b){
        // The scrap tray from under the lathe.
        b.at(-.3,0,-.02,()=>{
            b.box(0,.008,0,.46,.014,.3,P.iron,.003);
            for(const k of both){b.at(k*.235,.065,0,()=>b.box(0,0,0,.012,.13,.32,P.steel,.003),0,0,-k*.16);b.at(0,.065,k*.155,()=>b.box(0,0,0,.47,.13,.012,P.steel,.003),0,k*.16);}
            b.at(0,.07,.176,()=>{for(let i=0;i<5;i++)b.at(-.14+i*.07,0,0,()=>b.box(0,0,0,.034,.046,.004,i%2?P.black:P.amberPaint,0),0,0,-.5);},0,.16);
            for(const [x,z,r,l,a,p] of [[-.12,.04,.036,.2,.3,brass],[.06,-.05,.042,.22,-.6,brass],[.12,.06,.032,.18,1.1,copper],[-.03,.05,.03,.17,2.1,brass],[-.13,-.07,.034,.2,1.7,bronze],[.0,-.01,.038,.2,.8,brass]])curl(b,x,.06+r*.7,z,r,l,a,p);
            b.rod([-.05,.05,-.08],[.24,.21,-.03],.022,brass,12);b.rod([-.2,.05,.02],[-.27,.2,-.05],.017,copper,10);
        });
        curl(b,.36,0,.12,.03,.17,-.5);curl(b,.09,0,.15,.022,.12,.7,brass,2.6);
        b.at(.2,0,.0,()=>pawn(b,.33));
        // Its blank: the same bar, faced off and scored for the next cut.
        b.lathe(.5,0,-.03,[[0,0],[.05,0],[.052,.01],[.052,.06],[.047,.064],[.047,.07],[.052,.074],[.052,.13],[.046,.136],[0,.137]],16,brass);
        return .38;
    },
    eraseLater(b){
        const q=.066,n=8,light=paint(0xd9c79a,K.wood,.6,.05),dark=paint(0x5a3220,K.wood,.6);
        b.at(0,0,0,()=>{
            b.box(0,.014,0,q*n+.07,.028,q*n+.07,P.walnut,.006);
            for(let i=0;i<n;i++)for(let j=0;j<n;j++)b.box((i-3.5)*q,.03,(j-3.5)*q,q,.005,q,(i+j)%2?light:dark,0);
            // Her side is nearest. The ranks run across the view.
            for(const k of both){
                const p=k>0?brass:bronze;
                [...'RNBQKBNR'].forEach((c,i)=>{
                    b.at((i-3.5)*q,.0325,k*3.5*q,()=>piece(b,c,p),k*.5);
                    // The game has already started.
                    const step=k>0&&i===4||k<0&&i===3?2:0;
                    b.at((i-3.5)*q,.0325,k*(2.5-step)*q,()=>piece(b,'P',p));
                });
            }
            // A dated ticket by every piece in the front row and on the frame.
            for(let i=0;i<8;i++)b.at((i-3.5)*q,.022,q*4+.037,()=>{b.box(0,0,0,.046,.03,.003,paper,0);b.box(0,.005,.002,.032,.004,.002,ink,0);b.box(-.005,-.005,.002,.022,.004,.002,i%2?ink:stamp,0);},0,-.42);
        },.27);
        return .25;
    },
    blank(b){
        // The attendance book stands half open with its back to the room.
        const cover=paint(0x7c2a2a,K.leather,.4,.06),h=.4;
        b.at(-.14,0,-.06,()=>{
            for(const k of both)b.at(k*.03,h/2,0,()=>{
                b.box(k*.15,0,0,.3,h,.016,cover,.004);
                for(let i=0;i<5;i++)b.box(k*(.145-i*.002),-.004,-.013-i*.006,.275-.006*i,h-.03,.005,i%2?paper2:paper,0);
                b.box(k*.15,.07,.0095,.17,.12,.004,paper,0);b.box(k*.15,0,.009,.26,h-.05,.0015,tint(cover,.75),0);
                for(let i=0;i<6;i++)b.box(k*.15-.06+i*.024,.075,.0125,.006,.06,.002,ink,0);
                for(const e of both)b.box(k*.283,e*(h/2-.02),0,.04,.04,.021,P.brass,.004);
            },k*.62);
            // Hollow spine, split at the foot.
            b.lathe(0,.12,.004,[[.052,0],[.052,.28]],12,cover,PI,-PI/2);b.lathe(0,.0,.004,[[.052,0],[.052,.12]],6,cover,PI*.42,PI*.08);
            b.lathe(0,.002,.004,[[.045,0],[.045,.39]],10,paint(0x120c0c,K.cloth,.05),PI,-PI/2);
            for(const y of [.17,.27,.36])b.lathe(0,y,.004,[[.053,0],[.057,.006],[.053,.012]],12,P.brass,PI,-PI/2);
        },.2);
        // Rolling on its widest ring and its head.
        const s=.24;b.at(.17,.0,.13,()=>b.at(0,s*.32,0,()=>pawn(b,s),0,0,-PI/2+.115),-.32);
        for(let i=0;i<4;i++)b.at(.0+.034*i,.002,.125-.004*i,()=>b.box(0,0,0,.012,.002,.05,paint(0xb9a68a,K.cloth,.05),0),-.32);
        return .45;
    },
    blankLater(b){
        const row=[['pawn',.33,brass],['stout',.26,bronze],['slim',.21,silver],['facet',.155,copper],['ringed',.1,brass]];
        let x=-.5;
        for(const [kind,h,p] of row){const r=turned[kind][1][0]*h;x+=r;b.at(x,0,0,()=>pawn(b,h,p,kind));x+=r+.045;}
        // The last is a grain of rice, on black cloth under a jeweller's glass.
        b.at(.42,0,.02,()=>{
            b.at(0,.004,0,()=>b.box(0,0,0,.2,.008,.2,paint(0x1c2230,K.cloth,.05),.003),.5);
            b.at(0,.008,-.01,()=>pawn(b,.034,brass,'pawn',10));
            // The rim stands up to frame the grain. Clean glass needs no surface.
            b.at(.0,.05,.055,()=>{
                b.lathe(0,-.006,0,[[.05,0],[.058,.002],[.058,.012],[.05,.014],[.05,0]],22,silver);
                b.rod([.056,0,0],[.15,0,.012],.009,P.ebony,8);
            },-.12,PI/2-.2,.16);
        });
        return .38;
    },
};

// ---- Blackglass: the away scarf -------------------------------------------
// Stitched letters stand a finger proud of the cloth.
function patch(b,letter,x,y,z,h,p=gold,rz=0){
    b.at(x,y,z,()=>lettering(b,letter,-span(letter,h)/2,-h/2,0,h,p,h*.075),0,0,rz);
}
function scarf(b,at,n,o){weave(b,at,stripes(n),o);fringe(b,at(1),.075);}
function portrait(b,cinder){
    const skin=[paint(0xa86c4c,K.skin,.3,.12),paint(0xc98a63,K.skin,.3,.12),paint(0xb87a55,K.skin,.3,.12)],hair=[paint(0x8d8a86,K.hair,.2),paint(0x4a2d20,K.hair,.2),paint(0x221a1a,K.hair,.2)];
    b.box(0,0,0,.33,.4,.03,P.brass,.008);b.box(0,0,.0165,.29,.36,.004,paint(0x0f141c,K.metal,.2),0);
    b.box(0,0,.02,.262,.332,.003,paint(cinder?0xc7b79c:0x9fb4bd,K.cloth,.1,.22),0);
    // Father, mother, and their son in front of them.
    const oval=(x,y,rx,ry,p,z)=>b.prism(poly(14,1).map(([u,v])=>[u*rx,v*ry]),.004,p,x,y,z);
    for(const [i,x,y,s,coat] of [[0,-.07,.045,1,navy],[1,.075,.03,.94,mint],[2,.003,-.035,1.08,paint(0x3b3f4a,K.cloth,.1,.05)]]){
        const z=.024+(i===2?.012:i*.004);
        b.prism([[-.068,-.128-y*.99],[-.06,-.055],[-.028,-.032],[.028,-.032],[.06,-.055],[.068,-.128-y*.99]].map(([u,v])=>[u*(v<-.1?1:s),max(v*s,-.166-y)]),.004,coat,x,y,z);
        oval(x,y+.012*s,.034*s,.04*s,hair[i],z+.002);oval(x,y+.003*s,.027*s,.034*s,skin[i],z+.005);
        if(i<2)continue;
        // The scarf decides which picture this is.
        const a=cinder?red:paint(0x15191f,K.cloth,.2),c=cinder?gold:teal;
        b.box(x,y-.04,z+.005,.075,.02,.005,a,.002);b.box(x+.022,y-.085,z+.005,.026,.085,.005,a,.002);
        for(let j=0;j<3;j++)b.box(x+.022,y-.062-j*.026,z+.0085,.026,.009,.003,c,0);
        for(const k of both)b.box(x+k*.02,y-.04,z+.0085,.009,.02,.003,c,0);
    }
    b.rod([0,.2,-.004],[0,.225,-.004],.005,P.brass,5);
}
function crutch(b,h){
    const alu=paint(0xb9c4cc,K.brass,.7,.08,0,.2),pad=paint(0x2b3038,K.leather,.3);
    for(const k of both)b.tube([[k*.055,h-.05,0],[k*.05,h*.62,0],[k*.014,h*.36,0],[k*.012,h*.3,0]],.011,7,alu,undefined,1,4);
    b.rod([0,.03,0],[0,h*.4,0],.013,alu,8);b.lathe(0,0,0,[[0,0],[.026,0],[.022,.05],[.014,.055]],10,pad);
    b.rod([-.05,h*.66,0],[.05,h*.66,0],.017,pad,8);b.rod([-.085,h-.03,0],[.085,h-.03,0],.028,pad,10);
}
// A line across the room, from the sign to beyond the left wall.
const line=x=>3.93-.26*(1-((x+3.3)/4.05)**2);
const cinder=[...'CINDER'];
const blackglass={
    // World coordinates for everything that hangs in the room itself.
    flag(b){
        const L=.76,R=-7.35,at=t=>{const x=L+(R-L)*t;return {c:[x,line(x)-.385-.012*sin(x*3),-2.32+.03*sin(x*2.3)],w:[0,.36,0]};};
        weave(b,at,[[0,.018,gold],[.018,.075,deep],[.075,.087,gold],[.087,.86,red],[.86,.872,gold],[.872,1,deep]],{nu:5,nv:72,fold:.022,waves:1.2});
        // The hems carry the rope, with an eyelet every metre.
        for(const [e,p] of [[.365,gold],[-.365,gold]])b.tube(Array.from({length:37},(_,i)=>{const {c}=at(i/36);return [c[0],c[1]+e,c[2]];}),.019,5,p);
        cinder.forEach((c,i)=>{const x=-5.72+i*1.0,m=at((L-x)/(L-R)).c;patch(b,c,x,m[1],m[2]+.052,.47,gold,.03*sin(x*1.1));});
        b.tube([[L,line(L),-2.32],[L+.1,line(L)+.05,-2.36],[L+.16,3.34,-2.43]],.012,5,P.steel);
        // Below the last letter, where its label leaves the name readable.
        return [-.3,2.35,-2.25];
    },
    flagLater(b){
        b.tube(Array.from({length:33},(_,i)=>{const x=.92-8.3*i/32;return [x,line(x),-2.32];}),.014,5,P.steel);
        b.rod([.92,line(.92),-2.32],[.92,3.3,-2.42],.012,P.steel,5);
        // Six people, six scarves, and tonight two of them sat down wrong.
        [...'CIDNER'].forEach((c,i)=>{
            const x=-5.72+i*1.0,y=line(x),lean=.05*sin(i*2.7),w=[.2,0,0];
            const drop=run([[0,-.5,-.035],[0,.002,-.03],[0,.02,0],[0,.002,.03],[0,-.79,.042]]);
            b.at(x,y,-2.32,()=>{
                weave(b,t=>({c:drop(t),w}),[[0,.37,deep],[.37,.45,gold],[.45,.5,red],[.5,.53,gold],[.53,.88,red],[.88,.91,gold],[.91,.95,red],[.95,1,gold]],{nu:6,nv:18,fold:.012,waves:1.6});
                fringe(b,{c:drop(1),w},.08);patch(b,c,0,-.36,.066,.3);
                for(const k of both)b.box(k*.13,.012,.01,.022,.07,.06,P.oak,.004);
            },0,0,lean);
        });
        return [-.3,2.35,-2.2];
    },
    pilot(b){
        // The chair by the door: his flag over the back of it, his crutch beside it.
        const wood=paint(0x7a4a28,K.wood,.5,.05);
        b.at(.17,0,3.02,()=>{
            for(const k of both){b.rod([k*.2,0,.2],[k*.2,.5,.19],.022,wood,8);b.rod([k*.21,0,-.23],[k*.19,.62,-.2],.024,wood,8);b.rod([k*.19,.62,-.2],[k*.23,1.32,-.28],.024,wood,8);b.ball(k*.231,1.335,-.282,.034,.034,.034,wood,9);b.rod([k*.2,.2,.2],[k*.205,.2,-.215],.012,wood,6);}
            b.box(0,.52,0,.48,.045,.46,P.ox,.015);b.box(0,.49,0,.44,.04,.42,wood,.01);b.box(0,1.21,-.265,.46,.09,.035,wood,.012);
            for(let i=-1;i<=1;i++)b.rod([i*.1,.54,-.195],[i*.1,1.18,-.262],.011,wood,6);
            const over=run([[0,.6,-.345],[0,1.18,-.335],[0,1.272,-.3],[0,1.285,-.262],[0,1.262,-.222],[0,.6,-.155],[0,.55,-.12],[0,.549,.2],[0,.53,.25],[0,.2,.27]]);
            // Wider than the chair, so it slopes off the corners like shoulders.
            const at=t=>({c:over(t).map((q,i)=>i?q:-.09),w:[.3,0,0]});
            for(const [from,to,p] of [[0,.36,deep],[.36,.4,gold],[.4,.72,red],[.72,.75,gold],[.75,.96,red],[.96,1,gold]])b.sheet(14,max(2,Math.ceil(26*(to-from))),(u,v)=>{
                const c=over(from+(to-from)*v),k=2*u-1,off=max(0,Math.abs(k)-.68)/.32;
                return [k*.3-.09,max(.12,c[1]-off*off*.17),c[2]+.012*sin(k*8+c[1]*5)*(c[1]>.62?1:.3)];
            },p,true);
            fringe(b,at(1),.07,gold,13);
            b.at(-.09,.91,-.158,()=>patch(b,'C',0,0,0,.34),0,-.1);
            b.at(.47,0,.1,()=>crutch(b,1.36),.2,-.2,.1);
        },.2);
        return [.17,1.45,2.86];
    },
    home(b,s){
        // Dressings in their open case.
        const shell=paint(0xdfe6e2,K.metal,.4,.1,0,.3),lining=paint(0x2d6f70,K.cloth,.1,.08);
        b.at(-.33,0,-.02,()=>{
            b.box(0,.055,0,.46,.11,.27,shell,.012);b.box(0,.112,0,.43,.006,.24,lining,0);
            b.at(0,.112,-.135,()=>{b.box(0,.12,0,.46,.24,.05,shell,.012);b.box(0,.12,.026,.42,.2,.004,lining,0);
                b.box(0,.12,.03,.13,.042,.005,linen,0);b.box(0,.12,.0305,.042,.13,.006,linen,0);},0,-.2);
            for(const k of both)b.box(k*.14,.075,.138,.04,.045,.012,P.steel,.004);
            for(let i=0;i<4;i++)b.at(-.15+i*.1,.15,.03-.02*(i%2),()=>{b.lathe(0,-.05,0,[[0,0],[.045,0],[.047,.008],[.047,.092],[.045,.1],[0,.1]],14,linen);b.lathe(0,.051,0,[[.036,0],[.03,.001],[.02,.001],[.014,.001]],12,paper2);},.3*(i%3),PI/2);
        },.16);
        b.lathe(-.02,0,.1,[[0,0],[.04,0],[.042,.008],[.042,.09],[.04,.098],[0,.098]],14,linen);
        // Her folded coat, and what she kept inside it.
        b.at(.3,0,-.03,()=>{
            for(let i=0;i<4;i++)b.box(.004*sin(i*3),.022+i*.036,0,.4-i*.008,.034,.27-i*.006,i%2?tint(mint,1.12):mint,.014);
            b.at(.0,.155,.0,()=>{for(const k of both)b.prism([[0,-.13],[k*.13,-.1],[k*.1,.11],[k*.03,.12]],.012,tint(mint,1.2),0,0,0);b.box(.12,.005,.09,.08,.012,.03,navy,.003);},0,-PI/2);
        },-.1);
        const out=run([[.2,.09,-.03],[.21,.176,.03],[.225,.17,.1],[.235,.05,.125],[.24,.012,.16],[.245,.012,s.d/2-.008],[.25,-.012,s.d/2+.014],[.27,-.4,s.d/2+.022]]);
        scarf(b,t=>({c:out(t),w:[.1,0,0],n:[0,.4,.9]}),7,{nv:44,fold:.006,waves:1.5});
        return .42;
    },
    pilotLater(b){
        const wood=P.walnut;
        b.box(0,.27,-.17,1.12,.54,.035,wood,.008);for(let i=-3;i<=3;i++)b.box(i*.15,.27,-.151,.006,.5,.003,P.ebony,0);b.box(0,.55,-.165,1.18,.035,.07,P.oak,.008);
        for(const k of both)b.at(k*.36,.275,-.13,()=>{portrait(b,k<0);b.rod([0,.22,-.004],[0,.225,-.02],.009,P.brass,6);},0,-.03,-k*.025);
        // Hung by its middle from one brass hook.
        b.rod([0,.47,-.15],[0,.47,-.07],.009,P.brass,6);b.ball(0,.475,-.066,.016,.016,.016,P.brass,8);
        for(const k of both){
            const end=run([[k*.012,.482,-.1],[k*.05,.44,-.095],[k*.062,.3,-.1],[k*.066,k<0?.06:.1,-.1]]);
            scarf(b,t=>({c:end(t),w:[.026+.032*min(1,t*3),0,0]}),4,{nv:16,fold:.007,waves:1.4});
        }
        return .66;
    },
    homeLater(b){
        // The room is seen through its own front door. This is the lintel.
        const steel=paint(0x40332f,K.metal,.4,.03,0,.7);
        b.box(.35,2.72,4.72,5.6,.82,.2,steel,.03);b.box(.35,2.335,4.62,5.6,.05,.07,P.copper,.01);
        for(let i=-4;i<=4;i++)b.ball(.35+i*.5,2.42,4.612,.02,.02,.012,P.brass,7);
        // A coat rail hangs off it, and the scarf is folded over the rail.
        const y=2.225,z=4.54;
        for(const x of [.02,.58]){b.rod([x,2.34,z+.05],[x,y,z],.011,P.brass,7);b.ball(x,y,z,.019,.019,.019,P.brass,8);}
        b.rod([.02,y,z],[.58,y,z],.0125,P.brass,8);
        const w=[.075,0,0];
        for(const [x,low,side,lean] of [[.35,1.83,-1,.015],[.25,1.7,1,-.02]]){
            const over=run([[x,y-.02,z+.024*side*-1],[x,y+.012,z-.014*side],[x,y+.02,z],[x,y+.012,z+.016*side],[x+lean,low,z+.03*side]]);
            scarf(b,t=>({c:over(t),w}),side>0?7:5,{nv:36,fold:.007,waves:1.6});
        }
        // Just clear of the broker, whose label would push this one up.
        return [.36,1.44,z];
    },
};

// ---- Unmoored Assembly: the kitchen window --------------------------------
function orange(b,x,y,z,r){b.ball(x,y+r,z,r,r*.95,r,peel,14);b.lathe(x,y+r*1.92,z,[[r*.13,0],[r*.09,r*.05],[0,r*.05]],6,leaf[1]);}
// Cut face up the +Z axis, with ten segments round the core.
function cut(b,r){
    b.at(0,0,0,()=>{
        b.lathe(0,0,0,[[0,-r*.95],[r*.5,-r*.82],[r*.86,-r*.5],[r,-.0]],16,peel);
        b.lathe(0,0,0,[[r,0],[r*.98,.003],[r*.88,.003],[0,.003]],16,pith);
        for(let i=0;i<9;i++)b.at(0,.0045,0,()=>b.prism([[-r*.02,r*.1],[r*.02,r*.1],[r*.25,r*.72],[r*.13,r*.83],[-r*.13,r*.83],[-r*.25,r*.72]],.003,flesh),i*TAU/9,-PI/2);
    },0,PI/2);
}
const unmoored={
    fruit(b){
        const board=paint(0xb98550,K.wood,.5,.05);
        b.box(0,.014,0,.62,.028,.27,board,.01);b.box(.345,.014,0,.09,.026,.08,board,.01);b.lathe(.365,.0275,0,[[.018,0],[.0,.001]],10,P.black);
        b.at(-.17,.1,.03,()=>cut(b,.078),.25,-.3);b.at(.015,.098,.05,()=>cut(b,.075),-.15,-.42);
        // Quarters on their backs, ready to hand round.
        const half=r=>Array.from({length:9},(_,i)=>{const t=-PI/2+PI*i/8;return [sin(t)*r,-cos(t)*r*.94];});
        for(const [x,z,a] of [[.15,.085,.3],[.24,.03,-.35],[.155,-.045,.1]])b.at(x,.086,z,()=>{
            b.lathe(0,0,0,[[0,-.047],[.028,-.04],[.044,-.022],[.05,0]],10,peel,PI,PI/2);
            for(const [r,p,o] of [[.05,pith,0],[.043,flesh,.002]]){b.prism(half(r),.003,p,0,0,o);b.at(0,o,0,()=>b.prism(half(r).map(([u,v])=>[u,-v]),.003,p),0,-PI/2);}
        },a,.35,0,1.15);
        b.at(-.26,.036,-.075,()=>{b.box(.12,0,0,.24,.006,.034,P.steel,.001);b.box(-.05,.003,0,.12,.018,.028,P.ebony,.004);},.1);
        for(const [x,z] of [[-.52,.03],[-.43,-.05],[-.6,-.05]])orange(b,x,0,z,.07);orange(b,-.515,.105,-.025,.066);
        // The boy's cup, with one or two that missed.
        b.lathe(.52,0,.02,[[0,0],[.056,0],[.062,.1],[.066,.104],[.059,.102],[.054,.08],[0,.08]],16,P.steel);
        b.tube([[.58,.085,.02],[.62,.075,.02],[.62,.035,.02],[.576,.025,.02]],.008,6,P.steel,undefined,1,3);
        const pip=(x,y,z,a)=>b.at(x,y,z,()=>b.ball(0,0,0,.013,.0075,.008,pith,6),a);
        for(let i=0;i<9;i++)pip(.52+.036*sin(i*2.4)*(i%3+1)/3,.086+.004*(i%3),.02+.036*cos(i*2.4)*(i%3+1)/3,i);
        for(const [x,z] of [[.42,.09],[.45,.04],[.4,.02],[.44,.12]])pip(x,.008,z,x*50);
        return .34;
    },
    fruitLater(b){
        const labels=[paint(0xb8432f,K.cloth,.2,.08),paint(0x2f6f8c,K.cloth,.2,.08),paint(0xd19a35,K.cloth,.2,.1)],tin=paint(0x9fb3bf,K.brass,.7,.06,0,.4),soil=paint(0x3a271c,K.rock,.1);
        for(const [i,x] of [-.47,0,.47].entries()){
            const h=.17,r=.088,tall=[.34,.45,.27][i];
            b.at(x,0,[.0,.03,-.01][i],()=>{
                b.lathe(0,0,0,[[0,0],[r,0],[r*1.03,.006],[r,.014],[r,h-.012],[r*1.04,h-.004],[r*1.02,h],[r*.95,h],[r*.95,h-.02],[0,h-.018]],18,tin);
                b.lathe(0,.03,0,[[r*1.012,0],[r*1.012,h-.058]],18,labels[i]);b.lathe(0,h-.022,0,[[r*.94,0],[r*.4,.012],[0,.014]],14,soil);
                // A steaming cup on the label.
                b.at(0,.085,r*1.02,()=>{b.prism([[-.028,.018],[.028,.018],[.018,-.022],[-.018,-.022]],.006,paper);b.box(0,-.027,0,.066,.006,.006,paper,0);for(const k of both)b.box(k*.01,.032,0,.005,.016,.005,paper,0);},[-.5,.35,-.3][i]);
                const top=[.03*sin(i*3+1),h+tall,.02],stem=[[0,h-.02,0],[.012*(i-1),h+tall*.4,.008],top];
                b.tube(stem,.011,6,P.walnut,[.013,.01,.005],1,4);
                // Glossy leaves in opposite pairs, longest in the middle.
                const n=[16,21,13][i];
                for(let j=0;j<n;j++){
                    const t=.24+.76*j/(n-1),a=j*2.4+i,y=h+tall*t,l=(.175-.1*Math.abs(t-.5))*(1-.25*(t>.93)),lift=.25+.75*t;
                    b.at(top[0]*t*t,y,top[2]*t,()=>b.sheet(3,4,(u,v)=>{const w=.047*sin(PI*min(1,.08+v*.94)),k=2*u-1;return [k*w,.35*w*Math.abs(k)+l*v*lift*.6-.05*v*v,l*v];},leaf[(j+i)%3],true),a,.42+.2*sin(j*1.7));
                }
                // One of them has set its first fruit.
                if(i===1)for(const [q,y,z,s] of [[.062,h+.22,.062,.03],[-.062,h+.3,.045,.024]]){b.rod([q*.3,y+s*2,z*.3],[q,y+s*.9,z],.004,P.walnut,4);b.ball(q,y,z,s,s,s,peel,10);}
                // A price tag on a string round the rim.
                b.at([.045,-.05,.04][i],h-.03,r+.012,()=>{
                    b.rod([0,.028,-.014],[0,.0,.004],.003,pith,4);
                    b.at(0,-.05,.008,()=>{b.prism([[-.036,-.05],[.036,-.05],[.036,.03],[.018,.05],[-.018,.05],[-.036,.03]],.005,paper);b.box(0,.005,.004,.044,.007,.002,ink,0);b.box(0,-.012,.004,[.03,.05,.02][i],.007,.002,ink,0);b.box(0,-.032,.004,.038,.011,.002,stamp,0);},0,-.12,[.08,-.1,.05][i]);
                });
            },[.2,-.1,.5][i]);
        }
        return .7;
    },
};

// ---- Boreal: the ferry radio ----------------------------------------------
const casing=paint(0x5f93bb,K.metal,.4,.22,0,.5),rim=paint(0xb9c8d0,K.brass,.6,.05,0,.4),dark=paint(0x101923,K.metal,.3),glowTeal=paint(0x74f2e5,K.glow,.5,1.5),glowAmber=paint(0xffb65c,K.glow,.5,1.7);
const amberTape=paint(0xd98a35,K.cloth,.3,.16),tealTape=paint(0x43b7b0,K.cloth,.3,.16),tape=paint(0x5a3320,K.leather,.7,.05);
function radio(b,x,z,ry=0,s=1){
    b.at(x,0,z,()=>{
        for(const k of both)b.box(k*.2,.01,0,.05,.02,.14,P.black,.004);
        b.box(0,.155,0,.56,.27,.19,casing,.02);b.box(0,.155,.094,.53,.24,.01,rim,.006);b.box(0,.155,.0985,.515,.225,.006,tint(casing,.7),0);
        // Dial glass over the ferry band, needle just off the end stop.
        b.box(-.075,.21,.103,.32,.082,.008,dark,.002);b.box(-.075,.185,.108,.29,.008,.002,glowTeal,0);
        for(let i=0;i<13;i++)b.box(-.21+i*.0225,.205+(i%3?0:.005),.108,.005,i%3?.018:.03,.002,glowTeal,0);
        b.box(-.02,.212,.11,.006,.064,.003,glowAmber,0);
        b.box(-.075,.108,.103,.32,.076,.006,dark,.002);for(let i=0;i<5;i++)b.box(-.075,.08+i*.014,.107,.3,.006,.005,rim,0);
        for(const [y,r,p] of [[.215,.042,glowAmber],[.115,.03,rim]])b.at(.18,y,.1,()=>{b.lathe(0,0,0,[[r*1.25,0],[r*1.25,.006],[r,.007],[r*.92,.036],[0,.038]],14,P.black);b.box(0,.039,-r*.5,.008,.003,r*.8,p,0);},.7,PI/2);
        b.tube([[-.2,.285,0],[-.19,.34,0],[.19,.34,0],[.2,.285,0]],.011,7,P.black,undefined,1,5);
        b.rod([.24,.28,-.06],[.31,.62,-.1],.0065,P.steel,6,.0035);b.ball(.31,.62,-.1,.011,.011,.011,P.red,7);b.lathe(.24,.28,-.06,[[.018,0],[.012,.02],[0,.02]],8,P.black);
    },ry,0,0,s);
}
// Ear cups along X; the band rests on y=0 when it hangs from a peg.
function headset(b,r,cup,band){
    const arc=Array.from({length:15},(_,i)=>{const a=-PI*.56+PI*1.12*i/14;return [sin(a)*r,(cos(a)-1)*r*1.12,0];});
    b.tube(arc,r*.085,7,band,undefined,1);b.tube(arc.slice(3,12).map(([x,y,z])=>[x*.96,y-r*.05,z]),r*.11,7,P.black);
    for(const k of both){
        const [x,y]=arc[k<0?0:14];
        b.at(x,y-r*.22,0,()=>{b.lathe(0,-r*.16,0,[[0,0],[r*.33,0],[r*.38,r*.08],[r*.38,r*.2],[r*.3,r*.3],[0,r*.32]],14,cup);b.lathe(0,-r*.3,0,[[r*.24,0],[r*.36,r*.02],[r*.37,r*.13],[r*.3,r*.15]],14,P.black);},0,0,-k*PI/2);
        b.rod([x,y+r*.12,0],[x,y-r*.2,0],r*.05,P.steel,5);
    }
}
function reel(b,x,y,r,full,p){
    b.at(x,y,0,()=>{
        b.lathe(0,0,0,[[r*.3,0],[r*full,.001],[r*full,.018],[r*.3,.019]],18,tape);
        for(const h of [-.004,.02])b.lathe(0,h,0,[[r*.24,0],[r*.3,.002],[r*.3,.004]],14,p);
        for(let i=0;i<3;i++)b.at(0,.023,0,()=>b.prism([[-r*.1,r*.2],[r*.1,r*.2],[r*.24,r*.98],[-r*.24,r*.98]],.004,p),i*TAU/3+.3,-PI/2);
        b.lathe(0,.018,0,[[r,0],[r*1.02,.004],[r,.008],[r*.94,.008],[r*.94,0]],20,p);b.lathe(0,.02,0,[[r*.16,0],[r*.13,.02],[0,.02]],8,P.steel);
    },0,PI/2);
}
// A field recorder leaning back on its stand, reels to the front.
function deck(b,x,z,p,ry=0,fill=[.86,.55]){
    b.at(x,0,z,()=>b.at(0,.012,.03,()=>{
        b.box(0,.17,-.035,.44,.34,.07,casing,.014);b.box(0,.17,.001,.42,.32,.004,rim,0);b.box(0,.205,.0035,.405,.235,.003,dark,0);
        for(const [k,f] of [[-1,fill[0]],[1,fill[1]]])reel(b,k*.1,.225,.083,f,p);
        b.rod([-.1-.083*fill[0],.2,.016],[-.05,.112,.016],.0035,tape,4);b.rod([.1+.083*fill[1],.2,.016],[.05,.112,.016],.0035,tape,4);b.rod([-.05,.112,.016],[.05,.112,.016],.0035,tape,4);
        b.box(0,.112,.012,.07,.034,.022,P.steel,.004);b.box(0,.052,.006,.4,.062,.006,P.hullDark,.002);
        b.box(-.13,.052,.011,.12,.036,.003,p===amberTape?glowAmber:glowTeal,0);for(let i=0;i<4;i++)b.box(.0+i*.05,.05,.014,.036,.03,.014,i===3?P.red:P.bone,.003);
        b.rod([-.12,.2,-.06],[-.12,.02,-.17],.008,P.steel,5);b.rod([.12,.2,-.06],[.12,.02,-.17],.008,P.steel,5);
    },0,-.2),ry);
}
// Paper trace on a clip. The cough is the same shape on every strip.
function trace(b,x,y,z,p,seed){
    b.at(x,y,z,()=>{
        b.box(0,0,0,.42,.1,.005,paper,0);b.box(0,.056,.002,.44,.016,.014,P.black,.003);
        for(let i=0;i<27;i++){
            const cough=i>16&&i<21,h=cough?[.05,.08,.066,.036][i-17]:.012+.034*Math.abs(sin(i*1.7+seed)*cos(i*.6+seed*2));
            b.box(-.19+i*.0146,-.006,.004,.0085,h,.003,cough?stamp:p,0);
        }
        b.tube(Array.from({length:17},(_,i)=>[.0805+sin(i*TAU/16)*.05,-.006+cos(i*TAU/16)*.047,.007]),.0035,4,stamp);
    },0,-.12);
}
function placard(b,x,z,p,dir,ry=0){
    b.at(x,0,z,()=>{
        b.box(0,.012,0,.16,.024,.1,P.black,.005);b.box(0,.05,0,.02,.07,.02,P.steel,.002);
        b.box(0,.2,0,.27,.25,.018,p,.008);b.box(0,.2,.0098,.235,.215,.003,paper,0);
        b.prism([[.085,0],[.01,.07],[.01,.028],[-.08,.028],[-.08,-.028],[.01,-.028],[.01,-.07]].map(([u,v])=>[u*dir,v+.215]),.005,ink,0,0,.012);
        for(let i=0;i<2;i++)b.box(-.02*i,.125-i*.02,.012,.18-.04*i,.008,.003,ink,0);
    },ry);
}
const question=[[-.28,.62],[-.25,.86],[0,1],[.26,.88],[.29,.64],[.1,.46],[0,.32],[0,.24]];
const boreal={
    private(b){
        radio(b,-.16,-.01,.12);clock(b,.36,.15,.0,.125,4);
        // Her lead still runs off the back towards the console.
        b.tube([[-.4,.12,.11],[-.47,.05,.14],[-.55,.018,.06],[-.5,.018,-.06],[-.56,.018,-.14],[-.6,.012,-.2],[-.62,-.12,-.265],[-.6,-.5,-.29]],.0095,6,P.black,undefined,1,6);b.lathe(-.4,.1,.105,[[.014,0],[.014,.035],[0,.036]],8,P.brass);
        b.lathe(.58,0,.08,[[0,0],[.042,0],[.047,.1],[.043,.1],[.04,.07],[0,.07]],14,linen);
        return .56;
    },
    privateLater(b){
        radio(b,-.32,-.01,.14,.88);
        const wood=P.oak;b.box(.3,.014,0,.6,.028,.16,wood,.008);for(const k of both)b.rod([.3+k*.27,.02,-.03],[.3+k*.27,.5,-.03],.015,P.steel,8);b.box(.3,.48,-.03,.6,.055,.035,wood,.01);
        for(const [x,y] of [[.17,.455],[.45,.4]]){b.rod([x,y-.02,-.02],[x,y-.012,.055],.011,P.brass,7);b.ball(x,y-.008,.06,.015,.015,.015,P.brass,7);}
        b.box(.45,.44,-.03,.05,.1,.03,wood,.004);
        b.at(.17,.455,.028,()=>headset(b,.118,tint(casing,.9),P.steel));
        b.at(.45,.4,.028,()=>headset(b,.072,paint(0xf0a83a,K.metal,.4,.2),paint(0xf2c25a,K.metal,.4,.16)));
        return .62;
    },
    proof(b){
        deck(b,-.31,-.03,amberTape,.1);deck(b,.31,-.03,tealTape,-.1,[.6,.82]);
        for(const [x,p,q] of [[-.31,amberTape,1],[.31,tealTape,3]]){
            for(const k of both)b.rod([x+k*.19,.3,-.115],[x+k*.19,.5,-.135],.006,P.steel,5);
            trace(b,x,.45,-.115,p,q);
        }
        return .7;
    },
    proofLater(b){
        radio(b,-.33,-.03,.16,.9);clock(b,.52,.13,-.04,.105,4);
        // Today's question is at the front of the rack.
        b.box(.16,.012,.02,.34,.024,.17,P.black,.006);
        for(const [i,p] of [teal,red,navy,gold].entries())b.at(.075+i*.048,.024,-.045+i*.04,()=>{
            b.box(0,.155-.012*i,0,.23,.28-.02*i,.007,p,.002);b.box(0,.155-.012*i,.0045,.2,.25-.02*i,.002,paper,0);
            b.tube(question.map(([u,v])=>[u*.13,.06+v*.17,.009]),.011,6,i===3?stamp:ink,undefined,1,3);b.ball(0,.052,.009,.014,.014,.006,i===3?stamp:ink,8);
        },.1-.1*i,-.1,(1.5-i)*.09);
        return .56;
    },
    public(b){
        deck(b,-.24,-.05,amberTape,.12);
        // A loop drawn out of the recorder and pinned over the light box.
        b.at(.32,0,-.01,()=>{
            b.box(0,.035,0,.42,.07,.24,P.hullDark,.012);b.at(0,.145,-.03,()=>{b.box(0,0,0,.42,.19,.03,P.hullLight,.008);b.box(0,0,.016,.38,.15,.004,paint(0xe9fbff,K.glow,.4,.85),0);
                for(const [y,p,q] of [[.036,amberTape,0],[-.036,tealTape,1]]){
                    b.box(0,y,.021,.42,.03,.004,tape,0);for(let i=0;i<14;i++)b.box(-.182+i*.028,y,.0235,.006,.022-.012*Math.abs(sin(i*2+q*(i>8?2:0))),.002,p,0);
                }
                b.at(.055,.036,.025,()=>b.box(0,0,0,.034,.044,.004,linen,0),0,0,.35);
                b.tube(Array.from({length:19},(_,i)=>[.055+sin(i*TAU/18)*.052,.034+cos(i*TAU/18)*.05,.028]),.0055,5,stamp);
            },0,-.32);
        },-.12);
        b.tube([[-.05,.16,.02],[.02,.05,.1],[.06,.09,.09],[.1,.17,.03]],.0045,4,tape,undefined,1,6);
        b.rod([.25,.012,.16],[.42,.012,.13],.009,stamp,7);b.rod([.42,.012,.13],[.445,.012,.1255],.009,pith,7,.002);
        b.at(-.58,.13,.05,()=>headset(b,.085,P.bone,P.steel),.5,-.25);
        return .56;
    },
    publicLater(b){
        deck(b,0,-.05,tealTape);placard(b,-.4,-.05,amberTape,-1,.14);placard(b,.4,-.05,tealTape,1,-.14);
        // The class's answers. The two piles are the same height.
        for(const k of both)for(let i=0;i<9;i++)b.at(k*(.4+.006*sin(i*3)),.005+i*.0095,.115+.004*cos(i*2),()=>{b.box(0,0,0,.2,.008,.1,i%2?paper2:paper,0);if(i===8)b.box(0,.005,.02,.12,.002,.012,ink,0);},.09*sin(i*2.7+k));
        return .54;
    },
};

const rooms={
    nacre:{set:nacre,lift:.03,at:[.12,0,3.88],w:1.5,d:.5,y:1.12,glow:0xffd9a0,shelf:i=>({top:i.trim,body:i.shell,edge:i.edge})},
    blackglass:{set:blackglass,lift:.08,at:[.2,0,3.16],w:1.34,d:.46,y:1.1,glow:0xff9a60,free:['flag','flagLater','pilot','homeLater'],shelf:i=>({top:P.oak,body:i.shell,edge:P.brass})},
    'unmoored-assembly':{set:unmoored,lift:.2,at:[.24,0,.21],ry:.22,table:[0,.953,1.99],glow:0xffc488},
    'boreal-boreal':{set:boreal,lift:.34,at:[.03,0,3.24],w:1.52,d:.48,y:1.12,glow:0xffc890,shelf:()=>({top:P.oak,body:paint(0x35414a,K.metal,.34,0,0,.45),edge:paint(0xd0702c,K.metal,.38,0,0,.6)})},
};
// room: {b, glow, interior?, scene, anchors, shadow?}. Adds the props to b
// and a 'keepsake' marker where a label can sit clear of them. Does nothing without a memory.
export function barKeepsake(port,memory,{b,glow,scene,anchors,interior,shadow}){
    const site=rooms[port],key=memory?.visits>0&&memory.path+(memory.visits>1?'Later':''),draw=site?.set[key];
    if(!draw)return;
    const first=b.mat.length,[x,,z]=site.at;let mark;
    b.ghost(()=>{
        if(site.free?.includes(key)){mark=draw(b);if(key==='pilot')shadow?.(x,z,.42,.42,.7);}
        else if(site.table){
            const [u,y,w]=site.table,a=site.ry;
            b.at(...site.at,()=>b.at(u,y,w,()=>{mark=[x+cos(a)*u+sin(a)*w,y+draw(b),z-sin(a)*u+cos(a)*w];}),a);
        }else{
            b.at(...site.at,()=>{shelf(b,site.w,site.d,site.y,site.shelf(interior));b.at(0,site.y,0,()=>{mark=[x,site.y+draw(b,site),z];});});
            shadow?.(x,z,site.w*.5,site.d*.62,.74);
        }
    });
    // The nearest part of the room gets little of its lamplight. Raise the
    // props slightly here so the lamps can stay as they are.
    for(let i=first;i<b.mat.length;i+=4)if(b.mat[i]!==K.glow)b.mat[i+2]=min(255,b.mat[i+2]+site.lift*20);
    if(!site.free?.includes(key))glow.add(mark[0],mark[1]-.16,mark[2]-.22,.62,site.glow,.13);
    const marker=new Object3D();marker.name='keepsake';marker.position.set(...mark);
    scene.add(marker);anchors.keepsake=marker;
}
