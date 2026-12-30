// The two Vek jackets, cut on the fitted torso from their dialogue portraits.
import {K,paint,tint,smooth} from '../../opusHelixKit.js';

const {sin,cos,min,max,abs,PI}=Math,TAU=2*PI;
const mix=(a,b,t)=>a+(b-a)*t;
const range=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
const gold=paint(0x8f6430,K.brass,.30),brass=paint(0x77532a,K.brass,.26),steel=paint(0x2b2f38,K.metal,.4),
    ink=paint(0x0d0f15,K.leather,.2),cord=paint(0x3a2a1e,K.leather,.2);

// Point on the clothed torso. Angle zero is the breastbone, positive runs to
// the wearer's left.
export function torso(rows){
    const row=y=>{
        let j=0;
        while(j<rows.length-2&&rows[j+1][0]<y)j++;
        const r=rows[j],q=rows[j+1],u=min(1,max(0,(y-r[0])/(q[0]-r[0])));
        return [1,2,3].map(k=>mix(r[k],q[k],u*u*(3-2*u)));
    };
    const at=(a,y,lift=0)=>{
        const [w,d,z]=row(y);
        return [sin(a)*(w+lift),y,cos(a)*(d+lift)+z];
    };
    // Project the outer trim onto the same dressed cross-section as the shell.
    at.front=(x,y,lift)=>{
        const [w,d,z]=row(y);
        return [x,y,z+(d+lift)*Math.sqrt(max(0,1-(x/(w+lift))**2))];
    };
    return at;
}
// Slow folds: gathered at the waist, pulled from the arm on the chest.
const folds=(a,y)=>.55*sin(46*y+3.2*sin(a)+1.3*sin(2*a))*smooth(1.30,1.04,y)+.45*sin(9*a+11*y)*smooth(1.24,1.0,y)+.5*sin(70*(y-.11*abs(sin(a)))+2*a)*smooth(1.23,1.32,y)*smooth(1.42,1.35,y)*smooth(.55,.95,abs(sin(a)));
const line=(b,pts,r,p,seg=5)=>b.tube(pts,r,seg,p);
const snap=(b,p,r=.0062,m=gold)=>{b.ball(p[0],p[1],p[2],r,r,r*.62,m,9);b.ball(p[0],p[1],p[2]+r*.42,r*.45,r*.45,r*.35,tint(m,1.5),7);};
// A square buckle on the surface of a strap.
function buckle(b,p,turn,w,h,m=gold,roll=0){
    b.at(...p,()=>{
        for(const s of [-1,1]){b.box(s*w/2,0,.003,.006,h+.006,.010,m,.002);b.box(0,s*h/2,.003,w,.006,.010,m,.002);}
        b.box(0,0,.001,w*.72,.004,.007,m,.001);
    },turn,0,roll);
}
function strip(b,at,a,y0,y1,w,lift,p,edge){
    const f=(u,v)=>at(a(v)+(u-.5)*w,mix(y0,y1,v),lift+.003*sin(PI*u));
    b.sheet(5,16,f,p,true);
    for(const u of [0,1])line(b,range(12,v=>f(u,v)),.0019,edge??ink);
    return f;
}

// A single arched shoulder guard. Share every border sample with the
// stitched edge so the piping follows the ribs even at phone detail.
function shoulder(b,at,s,cloth,mara){
    const ribs=mara?5:4,steps=12;
    const on=(u,v)=>{
        const x=mix(.129,.19,u),y0=1.389-.004*s-.013*u;
        const front=at.front(x,y0,.044),d=front[2],a=PI*v;
        const rib=abs(sin(u*PI*ribs));
        return [s*x,y0+(.070-.021*u+.003*rib)*sin(a),
            (d+.005*rib)*cos(a),tint(cloth,.70+.6*rib)];
    };
    // These are static and small. Preserve the count across both detail levels.
    const detail=b.detail;
    b.detail=1;
    b.sheet(ribs*4,steps,on,cloth,true);
    const trim=mara?gold:brass;
    for(const u of [0,1])line(b,range(steps,v=>on(u,v)),.0024,trim);
    for(const v of [0,1])line(b,range(ribs*4,u=>on(u,v)),.0024,trim);
    // Fold the cloth underneath the ribbed panel around the armhole.
    b.sheet(steps,3,(u,v)=>{
        const [x,y,z]=on(1,u);
        return [x+.014*s*v,y-.039*v,z*(1-.38*v)];
    },cloth,true);
    b.sheet(steps,3,(u,v)=>{
        const [x,y,z]=on(0,u);
        return [x-.016*s*v,y-.033*v,z*(1-.18*v)];
    },cloth,true);
    for(const v of [0,1])b.sheet(ribs*4,2,(u,w)=>{
        const [x,y,z]=on(u,v);
        return [x,y-.012*w,z*(1-.48*w)];
    },cloth,true);
    b.detail=detail;
}

function shell(b,at,{open,lift,y0=.875,y1=1.424,cloth,yoke,nu=54,nv=30}){
    b.sheet(nu,nv,(u,v)=>{
        const y=mix(y0,y1,v),o=open(y),a=mix(o,TAU-o,u),f=folds(a,y);
        const q=at(a,y,lift(a,y)+.0042*f);
        const c=y>1.352?yoke??cloth:cloth;
        q[3]=tint(c,(1+.30*f)*(.86+.18*cos(a-.6)));
        return q;
    },cloth,true);
    // Close the shoulder seam and tuck the inside edge under the collar.
    b.sheet(nu,4,(u,v)=>{
        const o=open(y1),a=mix(o,TAU-o,u);
        const outer=at(a,y1,lift(a,y1)+.0042*folds(a,y1));
        const inner=mix(o?1.54:0,o?TAU-1.54:TAU,u);
        return [mix(outer[0],.079*sin(inner),v),y1+.010*v,mix(outer[2],.059*cos(inner),v)];
    },yoke??cloth,true);
}

// The ends meet the front panels at the same vertices as their gold trim.
// Taper under the throat before flaring out behind the jaw.
function stand(b,anchor,cloth,rin){
    const edge=(u,v)=>{
        const a=mix(.78,TAU-.78,u),end=mix(.93,TAU-.93,u);
        const front=smooth(.08,.70,cos(a)),back=smooth(.10,-.8,cos(a));
        const x=mix(.098*sin(a),Math.sign(sin(a))*anchor[0],front);
        const z=mix(.085*cos(a),anchor[2],front);
        return [mix(x,.118*sin(end),v),mix(mix(1.429,anchor[1],front),1.481+.023*back-.025*front,v),
            mix(z,(rin?.117:.120)*cos(end)-.003,v)+.008*front*sin(PI*v)];
    };
    b.sheet(46,8,(u,v)=>[...edge(u,v),tint(cloth,.72+.5*v)],cloth,true);
    // Continuous lining up to the rolled edge. The facing turns in against
    // the neck and hides the armhole seam when the wearer turns away.
    b.sheet(44,4,(u,v)=>{
        const [x,y,z]=edge(u,0);
        return [x*(1-.28*v),y-.038*v,z*(1-.42*v)];
    },cloth,true);
    line(b,range(46,u=>edge(u,1)),.0030,gold,6);
    for(const u of [0,1])line(b,range(10,v=>edge(u,v)),.0030,gold,6);
    line(b,range(46,u=>edge(u,.87)),.001,ink);
}

export function rinCoat(b,rows){
    const at=torso(rows),navy=paint(0x18263a,K.leather,.30),panel=paint(0x141f30,K.leather,.34),rib=paint(0x1e2d42,K.leather,.38),
        lining=paint(0x101723,K.leather,.22),tee=paint(0x202229,K.cloth,.10),strapping=paint(0x14161b,K.leather,.42);
    const neckline=a=>1.418-.033*max(0,cos(a))**3;
    b.sheet(44,26,(u,v)=>{
        const a=(u-.5)*2*1.9,y=mix(.955,neckline(a),v),f=folds(a*1.3,y);
        const q=at(a,y,.004+.002*f);q[3]=tint(tee,1+.28*f);return q;
    },tee);
    line(b,range(30,t=>at((t-.5)*3.4,neckline((t-.5)*3.4)-.002,.006)),.0050,tint(tee,1.45),6);
    line(b,range(30,t=>at((t-.5)*3.4,neckline((t-.5)*3.4)-.013,.0055)),.0012,ink);

    const open=y=>.33+.10*smooth(.98,1.26,y)+.19*smooth(1.39,1.422,y);
    const lift=(a,y)=>.021+.006*smooth(1.0,.90,y)+.004*smooth(1.36,1.43,y);
    shell(b,at,{open,lift,cloth:navy,yoke:panel});
    const edge=s=>t=>{const y=mix(.875,1.218,t);return at.front(s*mix(.068,.062,t),y,.033);};
    for(const s of [-1,1]){
        line(b,range(18,edge(s)),.0042,gold,6);
        // Zip teeth beside the piping.
        for(let i=0;i<34;i++){const t=(i+.5)/34,y=mix(.885,1.225,t),p=at(s*(open(y)-.055),y,.022);b.box(...p,.0065,.0038,.004,brass,.001);}
        // Lapel, folded back from the opening up to the notch.
        const lapel=(u,v)=>{
            const y=mix(1.218,1.404,v)-.020*u*smooth(.64,1,v);
            const x=mix(.062,.060,v)+.061*u*v;
            return at.front(s*x,y,.033+.010*sin(PI*u)*v+.014*u*v);
        };
        b.sheet(9,18,(u,v)=>{const q=lapel(u,v);q[3]=tint(panel,1.4-.35*u);return q;},panel,true);
        line(b,range(20,v=>lapel(1,v)),.0032,gold,6);
        line(b,range(9,u=>lapel(u,1)),.0032,gold,6);
        if(s>0)stand(b,lapel(.35,1),lining,true);
        // Turn the lapel back into the open collar instead of leaving a gap
        // down either side of the undershirt.
        const facing=(u,v)=>{
            const [x,y,z]=lapel(.35*u,1);
            return [mix(x,s*(.054+.042*u),v),mix(y,1.450-.019*u,v),
                mix(z,.007+.015*u,v)+.027*sin(PI*v)];
        };
        b.sheet(8,8,facing,lining,true);
        const turn=(u,v)=>{
            const [x,y,z]=lapel(0,u);
            return [x+.008*s*v,y-.003*v,z-.039*v];
        };
        b.sheet(12,3,turn,lining,true);
        line(b,range(12,v=>facing(0,v)),.0023,ink);
        line(b,range(16,u=>turn(u,0)),.0023,ink);
        line(b,range(20,v=>lapel(.85,v*.95)),.0010,ink);
        snap(b,lapel(.62,.85).map((v,i)=>v+(i===2?.004:0)));
        shoulder(b,at,s,rib,false);
        // Seams from the arm to the waist.
        line(b,range(16,t=>at(s*mix(1.22,.98,t),mix(1.34,.89,t),lift(1,1)+.004)),.0016,ink);
        line(b,range(14,t=>at(s*(open(1.33)+.62-.10*t),mix(1.345,1.29,t),.026)),.0015,ink);
    }
    // Breast pocket on the wearer's left, sling buckles on the right.
    const pocket=(u,v)=>at(.86+.46*(u-.5),mix(1.158,1.262,v),.030);
    b.sheet(8,8,pocket,tint(navy,1.12),true);
    for(const u of [0,1])line(b,range(8,v=>pocket(u,v)),.0018,ink);
    line(b,range(8,u=>pocket(u,0)),.0018,ink);
    const flap=(u,v)=>at(.86+.50*(u-.5),1.270-v*(.030+.020*(1-abs(2*u-1))),.036+.003*v);
    b.sheet(10,5,flap,tint(panel,1.35),true);
    line(b,range(12,u=>flap(u,1)),.0022,brass);
    snap(b,flap(.5,.70).map((v,i)=>v+(i===2?.003:0)));
    const sling=strip(b,at,v=>-1.02+.10*v,1.10,1.34,.20,.033,strapping);
    for(const [v,h] of [[.42,.030],[.80,.026]])buckle(b,sling(.5,v),-.98+.1*v,.040,h);
    b.sheet(4,4,(u,v)=>{const q=sling(u,.52+.20*v);q[2]+=.007;return q;},tint(strapping,1.6),true);
    // Cord and triangular pendant.
    const drop=1.345,on=(x,y)=>[x,y,at(0,y,.015)[2]-x*x*2];
    for(const k of [-1,1])b.tube([[k*.037,1.475,-.020],[k*.050,1.448,.045],[k*.049,1.420,at(.55,1.420,.012)[2]],on(k*.028,1.382),on(k*.003,drop)],.0014,4,cord,undefined,1,5);
    const tri=[[-.0155,drop-.004],[.0155,drop-.004],[0,drop-.042]],inset=([x,y])=>[x*.42,mix(drop-.0165,y,.42)];
    for(let i=0;i<3;i++){
        const p=tri[i],q=tri[(i+1)%3];
        b.rod(on(...p),on(...q),.0023,gold,5);
        b.rod(on(...inset(p)),on(...inset(q)),.0013,brass,4);
    }
    belt(b,at);
}

function belt(b,at){
    const hide=paint(0x4a2d22,K.leather,.34);
    b.sheet(40,3,(u,v)=>at(u*TAU,.948+.036*v,.015),hide,true);
    b.at(...at(0,.966,.020),()=>{b.box(0,0,0,.054,.038,.007,gold,.003);b.box(0,0,.004,.036,.021,.004,steel,.002);});
}

export function maraCoat(b,rows){
    const at=torso(rows),coal=paint(0x1d2029,K.cloth,.17),yoke=paint(0x20242e,K.cloth,.18),flapping=paint(0x242833,K.cloth,.19),
        inner=paint(0x14161d,K.cloth,.12),strapping=paint(0x111319,K.leather,.36);
    const lift=(a,y)=>.022+.007*smooth(1.0,.90,y)+.004*smooth(1.36,1.43,y);
    shell(b,at,{open:()=>0,lift,cloth:coal,yoke,y0:.865,y1:1.415});
    // The storm flap crosses to the wearer's right and opens at the top.
    const fold=(u,v)=>{
        const y=mix(.90,1.417,v),hem=-.10-.15*smooth(1.20,1.40,y);
        return at(mix(.16,hem,u),y,.038+.004*sin(PI*u)+.008*smooth(.7,1,v)*u);
    };
    b.sheet(8,48,(u,v)=>{const q=fold(u,v);q[3]=tint(coal,1.12+.2*folds(u*2,q[1]));return q;},coal,true);
    line(b,range(26,v=>fold(0,v)),.0012,ink);
    line(b,range(26,v=>fold(1,v)),.0030,gold,6);
    for(let i=0;i<54;i++){const p=fold(.90,(i+.5)/54);b.box(p[0],p[1],p[2]+.002,.0055,.0034,.003,brass,.001);}
    const pull=fold(1,.52);b.box(pull[0],pull[1],pull[2]+.006,.009,.016,.005,gold,.002);b.box(pull[0],pull[1]-.015,pull[2]+.006,.006,.016,.003,gold,.001);
    // Quilted inner collar, zipped up under the chin.
    const throat=(u,v)=>{
        const g=.10+.36*v*v,a=mix(g,TAU-g,u),front=max(0,cos(a));
        return [sin(a)*mix(.074,.069,v),1.402+.028*(1-front)+v*(.062-.016*front),cos(a)*mix(.074,.066,v)-.001+.012*front*(1-v)];
    };
    // A continuous dark undershirt closes the opening below the chin.
    b.sheet(28,5,(u,v)=>{
        const a=u*TAU;
        return [sin(a)*.060,1.406+.045*v,cos(a)*(.065-.005*v)];
    },inner);
    b.sheet(34,8,(u,v)=>{const q=throat(u,v);q[3]=tint(inner,1+.45*v+.12*sin(u*70));return q;},inner,true);
    line(b,range(34,u=>throat(u,1)),.0024,tint(inner,2.1));
    for(const u of [0,1])line(b,range(8,v=>throat(u,v)),.0016,brass);
    stand(b,at.front(.083,1.386,.047),flapping,false);
    for(const s of [-1,1]){
        const button=at.front(s*.082,1.361,.047);
        line(b,[at.front(s*.083,1.386,.047),button],.003,gold);
        snap(b,button);
        // Quilted shoulder boards with a gold border.
        shoulder(b,at,s,strapping,true);
        // Suspender with its square buckle and spare tab.
        const sling=strip(b,at,v=>s*mix(.92,.70,v),1.13,1.39,s*.17,.043,strapping);
        buckle(b,sling(.5,.80).map((v,i)=>v+(i===2?.004:0)),s*.66,.046,.034);

        buckle(b,sling(.5,.50),s*.76,.028,.022,brass);
        // Chest pocket below a slanted flap.
        const pocket=(u,v)=>at(s*mix(.34,.96,u),mix(1.160,1.262,v)-.010*u,.029);
        b.sheet(9,8,pocket,tint(coal,1.15),true);
        for(const u of [0,1])line(b,range(8,v=>pocket(u,v)),.0014,ink);
        const flap=(u,v)=>at(s*mix(.32,.99,u),mix(1.292,1.240,v)-.016*u,.035+.003*v);
        b.sheet(10,5,(u,v)=>{const q=flap(u,v);q[3]=tint(flapping,1.2-.25*v);return q;},flapping,true);
        line(b,range(12,u=>flap(u,1)),.0028,s>0?gold:brass,6);
        line(b,range(6,v=>flap(0,v)),.0028,s>0?gold:brass,6);
        line(b,range(12,u=>flap(u,.80)),.0009,ink);
        line(b,range(14,t=>at(s*mix(1.25,1.02,t),mix(1.33,.88,t),.027)),.0015,ink);
    }
    belt(b,at);
}

// Gold unit patch with a dark flag, wrapped around the upper arm.
export function maraPatch(b,side){
    const field=paint(0x9a6a30,K.leather,.30),flag=paint(0x1b1e27,K.cloth,.2);
    const on=(u,v,r)=>{const a=(u-.5)*1.22;return [sin(a)*r,-.085-.092*v,cos(a)*r];};
    b.sheet(9,9,(u,v)=>{const q=on(u,v,.0725);q[3]=tint(field,1.12-.35*v+.14*sin(9*u+5*v));return q;},field,true);
    b.sheet(8,3,(u,v)=>on(.10+.80*u,.08+.30*v,.0745),flag,true);
    for(const r of [[0,0,1,0],[1,0,1,1],[1,1,0,1],[0,1,0,0]])line(b,range(8,t=>on(mix(r[0],r[2],t),mix(r[1],r[3],t),.0735)),.0024,gold);
    for(const v of [.17,.27])line(b,range(6,t=>on(.18+.64*t,v,.0752)),.0010,brass);
    // A pen pocket behind the patch.
    b.sheet(3,6,(u,v)=>on(-.42+.16*u,.72+.42*v,.0700),flag,true);
    for(const u of [0,1])line(b,range(5,v=>on(-.42+.16*u,.72+.42*v,.0705)),.0012,brass);
}
