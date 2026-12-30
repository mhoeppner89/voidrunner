// Hair as tapered, pointed locks over the fitted scalp. Every lock has a
// ridge, a dark underside and a painted streak, like the inked portraits.
import * as T from 'three';
import {K,paint,random,smooth} from '../../opusHelixKit.js';

const {sin,cos,asin,min,max,abs,PI}=Math;
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(p,q,t)=>({...p,r:mix(p.r,q.r,t),g:mix(p.g,q.g,t),b:mix(p.b,q.b,t)});
const section=[[-1,-.10],[-.62,.62],[-.05,1],[.55,.66],[1,-.10],[0,-.42]];
const t0=new T.Vector3(),u0=new T.Vector3(),s0=new T.Vector3(),q0=new T.Vector3();

export const tones=(dark,mid,light)=>[dark,mid,light].map((c,i)=>paint(c,K.hair,[.05,.09,.22][i]));
// Points in metres. width is the half width along the lock, streak 0..1.
export function lock(b,points,width,[dark,mid,light],{streak=.4,at=.45,thick=.42,steps=11,up}={}){
    if(b.detail<1&&steps>3)steps=max(3,Math.round(steps*b.detail));
    const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal');
    const start=b.count,n=section.length;
    b.next();
    for(let i=0;i<=steps;i++){
        const t=i/steps,p=line.getPoint(t);
        line.getTangent(t,t0);
        if(up)u0.set(...up);else u0.set(p.x,max(-.01,p.y-.005)*.9,p.z+.012);
        u0.addScaledVector(t0,-u0.dot(t0)).normalize();s0.crossVectors(t0,u0);
        const k=t*(width.length-1),j=min(width.length-2,Math.floor(k)),w=mix(width[j],width[j+1],k-j);
        const band=Math.exp(-(((t-at)/.19)**2))*streak;
        for(let a=0;a<n;a++){
            const [x,y]=section[a];
            q0.copy(p).addScaledVector(s0,x*w).addScaledVector(u0,y*w*thick);
            const nx=s0.x*x*.7+u0.x*(y+.12),ny=s0.y*x*.7+u0.y*(y+.12),nz=s0.z*x*.7+u0.z*(y+.12);
            const c=a===5||a===0?dark:a===4?blend(dark,mid,.5):blend(mid,light,band*(a===2?1:a===1?.55:.05));
            b.v(q0.x,q0.y,q0.z,nx,ny,nz,x*w,t*.2,c);
        }
    }
    for(let i=0;i<steps;i++)for(let a=0;a<n;a++){
        const e=(a+1)%n,p=start+i*n+a,q=start+i*n+e;
        b.addFace(p,q,q+n);b.addFace(p,q+n,p+n);
    }
}
// Walk across the scalp through [azimuth, elevation, lift in mm] stations.
const over=(shell,path)=>path.map(([a,e,l])=>shell(a,e,l*.001));

// Slices across the head keep neighbouring locks side by side from the part
// to their tips. z is the distance in front of the ears in millimetres and
// roll the angle around that axis, positive on the wearer's left.
const slicer=shell=>(z,roll,lift)=>{
    const r=roll*PI/180;
    let k=0,p;
    for(let i=0;i<5;i++){
        const x=sin(r),y=cos(r),l=Math.hypot(x,y,k);
        p=shell(Math.atan2(x,k)*180/PI,asin(y/l)*180/PI);
        const wide=Math.hypot(p[0],p[1]-.012);
        k+=(z*.001-(p[2]-.002))/max(.035,wide);
        k=max(-3,min(2.4,k));
    }
    const x=p[0],y=p[1]-.012,d=p[2]-.002,l=Math.hypot(x,y,d*.55),h=lift*.001/l;
    return [x+x*h,p[1]+y*h,p[2]+d*h*.55];
};
const PART={rin:38,mara:37};
// One wave from the part across the forehead. Each ribbon follows the
// same flow, with the shorter locks tucked behind the fringe.
function quiff(b,shell,tone,rand,long){
    const layers=long?15:13;
    for(let i=0;i<layers;i++){
        const t=i/(layers-1),lift=.004*sin(PI*t),curl=rand(-.004,.004);
        const root=shell(31-14*t,40+11*t,-.005);
        const line=[root,
            [.034-.014*t,.073+.022*t,.068-.013*t],
            [.017-.011*t,.078+.040*t+lift,.082-.013*t],
            [-.017-.007*t,.067+.050*t+lift,.093-.018*t],
            [-.038-.028*t,.051+.039*t,.094-.022*t]];
        if(long){
            line.push([-.043-.043*t,.029+.035*t,.104-.041*t],
                [-.058-.045*t,.012-.009*t,.104-.050*t],
                [-.080-.024*t,-.006-.073*t,.101-.048*t],
                [-.102+.032*t+curl,.003-.144*t+curl,.091-.032*t]);
        }else{
            line.push([-.042-.038*t,.036+.029*t,.093-.041*t],
                [-.034-.055*t+curl,.028+.014*t+curl,.089-.053*t]);
        }
        const w=rand(.006,.010);
        lock(b,line,[.003,w,w*1.35,w*1.25,w*.86,w*.53,.00015],tone,
            {up:[0,.32,1],thick:.43,streak:rand(.25,.68),at:.4+.08*t,steps:long?19:15});
    }
}
function cap(b,at,part,z0,z1,roll,lift,dark){
    b.sheet(24,18,(u,v)=>[...at(mix(z0,z1,u),mix(part,roll,v),lift*sin(PI*min(1,v*1.02+.02))**.6-1),dark],dark,true);
}

export function rinHair(b,shell){
    const tone=tones(0x06080d,0x131927,0x617796),rand=random(41),at=slicer(shell),part=PART.rin;
    cap(b,at,part-10,53,-90,-62,19,tone[0]);
    const height=(s,v)=>(36-14*s)*sin(PI*min(1,v*.97))**.77;
    for(let layer=0;layer<3;layer++){
        const n=[16,14,9][layer];
        for(let i=0;i<n;i++){
            const s=min(1,max(0,(i+.5*(layer&1)+rand(-.2,.2))/(n-1))),z=mix(56,-87,s),from=layer*.022+rand(-.015,.015);
            const end=mix(-51,-90,smooth(0,.55,s))-rand(0,8)+layer*8,drift=mix(-9,-12,s)+rand(-5,5),e=layer*3.5+rand(-1,2);
            const pts=[0,.2,.42,.64,.84,1].map((v,k)=>at(z+drift*v*v,mix(part,end,mix(from,1,v)),
                k?height(s,mix(from,.90,v))+e+(k===5?rand(3,10):0):-2));
            const w=(rand()>.72?rand(.013,.0165):rand(.0062,.0108))*(1-.12*layer);
            lock(b,pts,[w*.5,w,w*1.1,w*1.05,w*.66,.0003],tone,{streak:rand(.15,1)*(layer?1:.6),at:rand(.30,.55),steps:12});
        }
    }
    quiff(b,shell,tone,rand,false);
    // Tapered, separated fringe, clear of the brow.
    for(let i=0;i<5;i++){
        const w=i*.004;
        lock(b,[[.031,.076,.064],[-.008,.076+w,.087],[-.031-w,.059+w,.096-w*.35],
            [-.040-w,.041,.093-w*.75],[-.029-w,.032+rand(-.004,.004),.091-w]],
            [.003,.005,.006,.003,.0001],tone,{up:[0,.2,1],streak:.55,steps:13});
    }
    parting(b,at,part,tone,rand);
}

// Comb short root strands across the shaved side. Start below the scalp,
// then blend into the crown without a visible strip at the part.
function parting(b,at,part,tone,rand){
    for(let i=0;i<20;i++){
        const z=mix(50,-82,i/19),r=part+rand(-2,3);
        lock(b,[at(z,r+4,-4),at(z-4,r-3,4),at(z-10,r-14,13),at(z-20,r-31,22)],
            [.0002,.004,.0065,.0002],tone,{streak:rand(.16,.58),at:.46,steps:7});
    }
}

export function maraHair(b,shell){
    const tone=tones(0x06070c,0x141926,0x657d99),rand=random(77),at=slicer(shell),part=PART.mara;
    const height=(s,v)=>(35-12*s)*sin(PI*min(1,v*.86))**.8;
    // The curtain below the temple hangs clear of the ear and jaw.
    const hang=(s,v,out=0)=>{
        const a=mix(-44,-158,s)*PI/180,y=mix(.030,mix(-.122,-.098,s),v);
        const r=.097+.010*sin(PI*min(1,v*1.15))-.010*v+out;
        return [sin(a)*r*.97,y,cos(a)*r+.012*v*(1-s)-.004];
    };
    cap(b,at,part-10,58,-92,-70,22,tone[0]);
    b.sheet(22,9,(u,v)=>[...hang(mix(.03,.97,u),v*.82-.12,-.008),tone[0]],tone[0],true);
    for(let layer=0;layer<3;layer++){
        const n=[16,14,9][layer];
        for(let i=0;i<n;i++){
            const s=min(1,max(0,(i+.5*(layer&1)+rand(-.2,.2))/(n-1))),z=mix(56,-87,s),from=layer*.022+rand(-.015,.015),e=layer*3.4+rand(-1,2);
            const down=rand(.74,1.08)-(layer===2?.12:0),out=layer*.0035+rand(-.001,.003),drift=mix(-2,-10,s);
            const top=[0,.27,.55,.85].map((v,k)=>at(z+drift*v*v,mix(part,-62,mix(from,1,v)),k?height(s,mix(from,1,v))+e:1));
            const pts=[...top,hang(s,.20,out),hang(s,.46,out+.001),hang(s+rand(-.02,.02),.76*down,out),hang(s+rand(-.05,.03),down,out-.004+rand(-.008,.010))];
            const w=(rand()>.72?rand(.0135,.017):rand(.0066,.0112))*(1-.12*layer);
            lock(b,pts,[w*.5,w*.95,w*1.1,w*1.15,w*1.1,w,w*.66,.0002],tone,{streak:rand(.15,1)*(layer?1:.6),at:rand(.22,.50),steps:17});
        }
    }
    quiff(b,shell,tone,rand,true);
    // A few wisp tips curl back out just above the glasses.
    for(let i=0;i<2;i++){
        const w=i*.005;
        lock(b,[[.016,.098,.081],[-.030,.092+w,.097],[-.051-w,.069,.097-w],
            [-.064-w,.030,.091-w],[-.078-w,.005-w,.091-w],[-.117+w,.015-w*2,.089-w]],
            [.003,.005,.0046,.0032,.0018,.0001],tone,{up:[0,.2,1],streak:.55,steps:15});
    }
    // Flyaway ends break the outline.
    for(let i=0;i<8;i++){
        const s=i/7,o=rand(.006,.013);
        lock(b,[hang(s,.32,.004),hang(s,.60,.010),hang(s-.03,.86,.012+o),hang(s-.05,1.02,.016+o*1.6)],[.002,.0042,.0030,.0001],tone,{streak:.5,steps:8});
    }
    parting(b,at,part,tone,rand);
}
// Only the hanging curtain moves with a turn of the head.
export const maraSway=(x,y)=>x<-.02?smooth(.015,-.13,y):0;
