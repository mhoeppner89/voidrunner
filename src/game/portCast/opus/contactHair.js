// Cuts, braids and beards for the named contacts. Everything is combed over
// the fitted scalp with the same inked lock as the Vek portraits.
import * as T from 'three';
import {K,paint,tint,random,smooth} from '../../opusHelixKit.js';

const {sin,cos,asin,atan2,min,max,abs,hypot,sqrt,floor,PI}=Math,TAU=2*PI,RAD=PI/180;
const p0=new T.Vector3(),t0=new T.Vector3(),u0=new T.Vector3(),s0=new T.Vector3();
const toward2=(p,q,t)=>({...p,r:p.r+(q.r-p.r)*t,g:p.g+(q.g-p.g)*t,b:p.b+(q.b-p.b)*t});
const section=[[-1,-.10],[-.60,.62],[0,1],[.60,.62],[1,-.10],[0,-.42]];
// One tapered lock. The normals stay close to the scalp direction, so the
// cool back light draws the outline of the hair instead of every lock in it.
// open leaves out the hidden underside of hair that lies on the scalp.
// from is the centre a lock curves around when that is not the skull.
export function lock(b,points,width,[dark,mid,light],{streak=.4,at=.45,thick=.42,steps=11,up,from,open=false}={}){
    if(b.detail<1&&steps>3)steps=max(3,Math.round(steps*b.detail));
    const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal'),n=open?5:6,start=b.count,edge=toward2(dark,mid,.45);
    b.next();
    for(let i=0;i<=steps;i++){
        const t=i/steps;
        line.getPoint(t,p0);line.getTangent(t,t0);
        if(up)u0.set(...up);
        else if(from)u0.set(p0.x-from[0],p0.y-from[1],p0.z-from[2]);
        else u0.set(p0.x,max(-.01,p0.y-.005)*.9,p0.z+.012);
        u0.addScaledVector(t0,-u0.dot(t0)).normalize();s0.crossVectors(t0,u0);
        const k=t*(width.length-1),j=min(width.length-2,floor(k)),w=width[j]+(width[j+1]-width[j])*(k-j),band=Math.exp(-(((t-at)/.19)**2))*streak;
        for(let a=0;a<n;a++){
            const [x,y]=section[a],h=y*w*thick,l=a===5?-1:1,q=x*.42;
            b.v(p0.x+s0.x*x*w+u0.x*h,p0.y+s0.y*x*w+u0.y*h,p0.z+s0.z*x*w+u0.z*h,s0.x*q+u0.x*l,s0.y*q+u0.y*l,s0.z*q+u0.z*l,x*w,t*.2,
                a===5?dark:a===0||a===4?edge:toward2(mid,light,band*(a===2?1:.45)));
        }
    }
    for(let i=0;i<steps;i++)for(let a=0;a<(open?4:6);a++){
        const e=(a+1)%6,p=start+i*n+a,q=start+i*n+e;
        b.addFace(p,q,q+n);b.addFace(p,q+n,p+n);
    }
}
export const mix=(a,b,t)=>a+(b-a)*t;
export const range=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));

// Dark underside, body colour and the painted streak.
const scale=(hex,k)=>[16,8,0].reduce((n,s)=>n|min(255,Math.round((hex>>s&255)*k))<<s,0);
export const shades=(mid,light=scale(mid,1.75),dark=scale(mid,.42))=>[paint(dark,K.hair,.07),paint(mid,K.hair,.12),paint(light,K.hair,.24)];
export const BLACK=shades(0x151b27,0x5d7390,0x07090e);

// Short strands overlap. A lighter underside keeps them from reading as scales.
const soft=([dark,mid,light])=>[tint(mid,.74),mid,tint(light,.86),dark];

// Lowest elevation with hair, from the forehead round to the nape.
const LINE=[[0,34],[28,33],[44,29],[56,20],[66,9],[80,4],[98,8],[110,-8],[128,-28],[150,-34],[180,-38]];
export function hairline(az){
    const a=abs(((az+180)%360+360)%360-180);
    let i=0;
    while(i<LINE.length-2&&LINE[i+1][0]<a)i++;
    const [p,q]=[LINE[i],LINE[i+1]];
    return mix(p[1],q[1],smooth(p[0],q[0],a));
}
const unit=(az,el)=>[sin(az*RAD)*cos(el*RAD),sin(el*RAD),cos(az*RAD)*cos(el*RAD)];
const norm=v=>{const l=hypot(...v)||1;return v.map(k=>k/l);};
const on=(shell,d,l)=>shell(atan2(d[0],d[2])/RAD,asin(max(-1,min(1,d[1])))/RAD,l*.001);

// A close layer below the locks, or a complete cropped cut on its own.
export function cap(b,shell,p,{lift=5,low=0,grain=.10,side=1,top=0,where}={}){
    const rand=random(5),speck=Array.from({length:49*19},()=>rand(-1,1));
    b.sheet(48,18,(u,v)=>{
        const az=u*360,start=hairline(az)+low,el=mix(start,90,v**.85);
        const crown=smooth(20,62,el),k=where?where(az,el):1;
        const l=mix(-1.5,(mix(lift*side,lift,crown)+top*crown)*k,smooth(0,.13,v));
        const n=speck[Math.round(v*18)*49+Math.round(u*48)%48];
        return [...shell(az,el,l*.001),tint(p,1+grain*n+.22*smooth(.3,1,v))];
    },p,true);
}
function* roots(gap){
    const n=floor(4*PI/(gap*RAD)**2),g=PI*(3-sqrt(5));
    for(let i=0;i<n;i++){
        const y=1-2*(i+.5)/n;
        yield [atan2(sin(i*g),cos(i*g))/RAD,asin(y)/RAD];
    }
}
// Follow a flow field across the scalp from evenly spread roots.
export function groom(b,shell,tone,{seed=11,gap=13,len=.05,lift=[-2,7,9,3],width=.0085,flow,where,from=1,layers=2,streak=[.10,.60],steps=6,thick=.24,bend=.0}){
    const rand=random(seed);
    tone=soft(tone);
    for(let layer=0;layer<layers;layer++)for(const [a,e] of roots(gap*(1+.28*layer))){
        const az=a+layer*17+rand(-3,3),el=e+rand(-3,3),h=el-hairline(az);
        if(h<from||where&&!where(((az+180)%360+360)%360-180,el,h))continue;
        const high=typeof lift==='function',n=high?3:lift.length-1,L=(typeof len==='function'?len(az,el,h):len)*rand(.78,1.16),pts=[];
        let d=unit(az,el);const turn=rand(-bend,bend);
        for(let k=0;k<=n;k++){
            pts.push(on(shell,d,(high?lift(k/n,az,el):lift[k])+(k?layer*2.6+rand(-1,1.5):0)));
            const f=flow(d,k/n),dot=f[0]*d[0]+f[1]*d[1]+f[2]*d[2];
            const t=norm(f.map((v,i)=>v-dot*d[i])),c=[d[1]*t[2]-d[2]*t[1],d[2]*t[0]-d[0]*t[2],d[0]*t[1]-d[1]*t[0]];
            d=norm(d.map((v,i)=>v+(t[i]+c[i]*turn*(k+1))*L/n/.098));
        }
        const w=width*rand(.75,1.3);
        lock(b,pts,[w*.35,w*.9,w*1.05,w*.8,.0003],tone,{streak:rand(...streak),at:rand(.3,.65),steps,thick,open:thick<.29});
    }
}
// Hair combed flat behind the temple on the short side of a parting.
export function combed(b,shell,tone,{side=1,top=50,lift=6,seed=77}={}){
    cap(b,shell,tint(tone[1],.80),{lift:4,side:.7,grain:.05});
    groom(b,shell,tone,{seed,gap:11,len:.062,lift:[-1,lift,lift+1.5,lift-2],width:.0082,flow:toward(0,-.42,-1),where:(az,el)=>az*side>26&&el<top,layers:2,steps:6,thick:.24,streak:[.1,.6]});
}
// Growth directions. The whorl sits at the back of the crown.
export const away=(whorl=[0,.82,-.57])=>d=>d.map((v,i)=>v-whorl[i]);
export const toward=(x,y,z)=>()=>[x,y,z];

// Slices across the head keep neighbouring locks side by side from the part
// to their tips, on either side of the head.
const mirrored=(shell,s)=>(az,el,l)=>{const p=shell(s*az,el,l);return [s*p[0],p[1],p[2]];};
const slicer=shell=>(z,roll,lift)=>{
    const x=sin(roll*RAD),y=cos(roll*RAD);
    let k=0,p;
    for(let i=0;i<5;i++){
        p=shell(atan2(x,k)/RAD,asin(y/hypot(x,y,k))/RAD);
        k=max(-3,min(2.4,k+(z*.001-(p[2]-.002))/max(.035,hypot(p[0],p[1]-.012))));
    }
    const u=p[0],v=p[1]-.012,d=p[2]-.002,h=lift*.001/hypot(u,v,d*.55);
    return [u+u*h,p[1]+v*h,p[2]+d*h*.55];
};
// Hair thrown over from a side part. side is +1 when it falls to the wearer's
// left. drop lets it hang free as [front, back] heights of the ends.
export function sweep(b,skull,tone,{side=1,part=36,height=28,end=[-50,-88],drop,seed=41,front=54,quiff=11,forehead=0,wide=1,back=-88,flick=.004}={}){
    const s=-side,shell=mirrored(skull,s),at=slicer(shell),rand=random(seed);
    const put=(pts,w,o)=>lock(b,pts.map(([x,y,z])=>[s*x,y,z]),w,tone,o.up?{...o,up:[s*o.up[0],o.up[1],o.up[2]]}:o);
    const under=(nu,nv,f)=>b.sheet(nu,nv,(u,v)=>{const [x,y,z]=f(u,v);return [s*x,y,z,tone[0]];},tone[0],true);
    const high=(k,v)=>height*(1-.36*k)*sin(PI*min(1,v*(drop?.86:.97)))**.78;
    const hang=(k,v,out=0)=>{
        const a=mix(-44,-158,k)*RAD,y=mix(.030,mix(drop[0],drop[1],k),v);
        const r=.096+.010*sin(PI*min(1,v*1.15))-.010*v+out;
        return [sin(a)*r*.97,y,cos(a)*r+.012*v*(1-k)-.004];
    };
    const last=drop?-62:-54;
    under(24,16,(u,v)=>at(mix(front-3,back,u),mix(part-8,drop?-70:last-14*smooth(.05,.4,u),v),height*.55*sin(PI*min(1,v*1.02+.02))**.6-1));
    if(drop)under(20,9,(u,v)=>hang(mix(.03,.97,u),v*.80-.12,-.008));
    for(let layer=0;layer<3;layer++){
        const n=[15,12,8][layer];
        for(let i=0;i<n;i++){
            const k=min(1,max(0,(i+.5*(layer&1)+rand(-.2,.2))/(n-1))),z=mix(front,back,k),from=layer*.03+rand(-.015,.015),e=layer*3.4+rand(-1,2),drift=mix(-6,-11,k);
            const w=(rand()>.72?rand(.012,.0155):rand(.0064,.0106))*(1-.12*layer)*wide;
            if(drop){
                const down=rand(.76,1.07)-(layer===2?.12:0),out=layer*.0035+rand(-.001,.003);
                const top=[0,.27,.55,.85].map((v,j)=>at(z+drift*v*v,mix(part,-62,mix(from,1,v)),j?high(k,mix(from,1,v))+e:1));
                put([...top,hang(k,.20,out),hang(k,.50,out+.001),hang(k+rand(-.02,.02),.78*down,out),hang(k+rand(-.05,.03),down,out-.004+rand(-.008,.010))],
                    [w*.5,w*.95,w*1.1,w*1.15,w*1.1,w,w*.66,.0002],{streak:rand(.15,1)*(layer?1:.6),at:rand(.22,.5),steps:14});
            }else{
                const stop=mix(end[0],end[1],smooth(0,.55,k))-rand(0,8)+layer*7;
                put([0,.2,.42,.64,.84,1].map((v,j)=>at(z+drift*v*v,mix(part,stop,mix(from,1,v)),j?high(k,mix(from,.92,v))+e+(j===5?rand(1,1+flick*1500):0):-2)),
                    [w*.5,w,w*1.1,w*1.05,w*.66,.0003],{streak:rand(.15,1)*(layer?1:.6),at:rand(.3,.55),steps:10});
            }
        }
    }
    // One wave across the forehead.
    for(let i=0;i<quiff;i++){
        const t=i/max(1,quiff-1),l=.004*sin(PI*t),h=height/36,q=forehead;
        const pts=[shell(31-14*t,40+11*t,-.005),
            [.034-.014*t,.070+(.004+.022*t)*h,.070-.013*t],
            [.015-.011*t,.074+(.006+.038*t)*h+l,.083-.013*t],
            [-.018-.007*t,.068+(.001+.048*t)*h+l-.010*q*(1-t),.091-.016*t],
            [-.040-.026*t,.054+.037*t*h-.018*q*(1-t),.090-.021*t]];
        if(drop)pts.push([-.052-.034*t,.030+.030*t,.093-.036*t],[-.066-.034*t,.008-.012*t,.090-.044*t],[-.080-.018*t,mix(-.012,drop[0]*.8,t),.084-.040*t],[-.078-.010*t+rand(-.006,.006),mix(-.040,drop[0],t),.078-.034*t]);
        else pts.push([-.050-.030*t,.034+.029*t-.012*q*(1-t),.082-.034*t],[-.052-.034*t,.018+.022*t-.010*q*(1-t),.074-.046*t]);
        const w=rand(.006,.0095)*wide;
        put(pts,[.003,w,w*1.35,w*1.25,w*.86,w*.5,.00015],{up:[0,.32,1],thick:.42,streak:rand(.25,.7),at:.4+.08*t,steps:drop?16:12});
    }
    // Comb the short roots up into the part.
    for(let i=0;i<16;i++){
        const z=mix(front-6,back+6,i/15),r=part+rand(-2,3);
        put([at(z,r+4,-4),at(z-4,r-3,4),at(z-10,r-14,height*.36),at(z-20,r-31,height*.62)],[.0002,.004,.0065,.0002],{streak:rand(.16,.58),at:.46,steps:6});
    }
}

const slerp=(a,b,t)=>norm(a.map((v,i)=>mix(v,b[i],t)));
// Combed back into a knot. Every lock runs from the hairline to the knot, so
// no row of blunt roots shows on the forehead. part splits the front.
export function pulled(b,shell,tone,{knot=[0,.028,-.106],part=0,lift=7,seed=23,n=38,low=-2,wide=1.25}={}){
    const rand=random(seed),goal=norm([knot[0],knot[1]-.012,knot[2]-.002]);
    cap(b,shell,tint(tone[1],.66),{lift:lift*.60,side:.42,top:lift*.40,low:low+1,grain:.05});
    for(let layer=0;layer<3;layer++)for(let i=0,m=n-7*layer;i<m;i++){
        const az=-172+344*(i+.5*(layer&1)+rand(-.22,.22))/m,el=min(82,hairline(az)+low+layer*1.4+rand(0,2));
        const d=unit(az,el),long=1-(d[0]*goal[0]+d[1]*goal[1]+d[2]*goal[2]);
        // Arch over the crown instead of cutting around the temple.
        const mid=norm([d[0]*.72+goal[0]*.3+(part&&el>25?.10*Math.sign(az-part):0),max(d[1],0)*.6+.55*smooth(.3,1.7,long)+goal[1]*.35,d[2]*.5+goal[2]*.42]);
        const q=t=>slerp(slerp(d,mid,min(1,t*1.4)),slerp(mid,goal,max(0,t*1.4-.4)),t),own=layer*1.5+rand(-.5,1.1),full=smooth(.15,1.1,long);
        const pts=[0,.05,.14,.30,.50,.72,.95].map(t=>on(shell,q(t),t?lift*(mix(.40,.62,full)*smooth(0,.16,t)+mix(.25,.70,full)*sin(PI*min(1,t*1.04)))+own*smooth(0,.14,t):-1.8));
        pts.push(knot);
        const w=rand(.0070,.0106)*wide*(1-.14*layer),k=rand(.84,1.14);
        lock(b,pts,[w*.16,w*.72,w,w*1.08,w,w*.8,w*.5,.002],tone.map(p=>tint(p,k)),{streak:rand(.10,.60),at:rand(.2,.55),steps:10,thick:.26,open:true});
    }
}
// Loose strands from the temple. Each path is written out by hand.
// They hang close to the cheek.
export function wisps(b,tone,paths,width=.0042){
    const near=([x,y,z])=>[x*(1-.05*smooth(.055,.02,y)-.09*smooth(.02,-.05,y)),y,z];
    for(const p of paths)lock(b,p.map(near),[width*.5,width,width*1.1,width*.8,.0001],tone,{streak:.55,steps:12,up:[Math.sign(p[1][0])*.5,.1,p[1][2]<-.05?-1:1],thick:.5});
}
// A knot wound in on itself. The locks spiral over a full ball from its base
// to the middle, facing away from the head.
export function bun(b,tone,[x,y,z],r=.030,seed=3){
    const rand=random(seed),a=norm([x,y-.012,z-.002]),X=norm([a[2],0,-a[0]+1e-6]),Y=[a[1]*X[2]-a[2]*X[1],a[2]*X[0]-a[0]*X[2],a[0]*X[1]-a[1]*X[0]],n=11;
    b.ball(x,y,z,r*.90,r*.90,r*.90,tint(tone[1],.55),10);
    for(let i=0;i<n;i++){
        const first=(i+rand(-.2,.2))*TAU/n,k=rand(.94,1.05),c=rand(.84,1.16);
        lock(b,range(6,t=>{
            const e=mix(118,9,t**.9)*RAD,u=first+2.7*t,o=r*k*(1+.05*sin(PI*t));
            return [0,1,2].map(j=>[x,y,z][j]+o*(sin(e)*(cos(u)*X[j]+sin(u)*Y[j])+cos(e)*.92*a[j]));
        }),[r*.20,r*.36,r*.38,r*.33,r*.20,r*.03],tone.map(p=>tint(p,c)),{streak:rand(.2,.8),at:rand(.3,.65),steps:9,from:[x,y,z],thick:.42,open:true});
    }
}
// A real three-strand plait along a curve.
export function plait(b,points,r,tone,{turns=5,tie,taper=.55,tail=.03}={}){
    const start=b.count;
    const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal'),n=turns*8,p=new T.Vector3(),t0=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
    for(let k=0;k<3;k++){
        const pts=range(n,t=>{
            line.getPoint(t,p);line.getTangent(t,t0);
            u.set(p.x,0,p.z).normalize();u.addScaledVector(t0,-u.dot(t0)).normalize();v.crossVectors(t0,u);
            const a=t*turns*TAU+k*TAU/3,w=r*mix(1,taper,t);
            return [0,1,2].map(i=>p.getComponent(i)+v.getComponent(i)*sin(a)*w*.80+u.getComponent(i)*sin(2*a)*w*.42);
        });
        b.tube(pts,r*.62,6,tint(k===1?tone[2]:tone[1],k===1?.80:k?1.25:.95),[r*.62,r*.62,r*.62*taper]);
    }
    const e=line.getPoint(1),d=line.getTangent(1),q=[e.x,e.y,e.z];
    if(tie)b.ball(...q,r*.62,r*.5,r*.62,tie,8);
    if(tail)for(let i=0;i<5;i++){
        const a=i*TAU/5,o=r*.35;
        lock(b,[q,[q[0]+d.x*tail*.5+o*cos(a),q[1]+d.y*tail*.5,q[2]+d.z*tail*.5+o*sin(a)],[q[0]+d.x*tail,q[1]+d.y*tail,q[2]+d.z*tail]],[r*.4,r*.45,.0002],tone,{steps:4,streak:.5});
    }
    // Keep the tie and tuft in the same shoulder blend as the strands.
    (b.plaits??=[]).push([start,b.count]);
}
// Straight hair cut to one length. tuck clears the ear on that side.
export function bob(b,shell,tone,{part=8,ends=[-.082,-.098],tuck=0,seed=19,lift=9,flare=0,fringe=1,wide=1}={}){
    const rand=random(seed);
    cap(b,shell,tint(tone[1],.62),{lift:4,grain:.04});
    for(const side of [-1,1]){
        const behind=tuck===side,first=behind?98:45;
        const hang=(k,v,out=0)=>{
            const a=mix(first,177,k)*RAD,r=.091+.010*sin(PI*min(1,v*1.1))+out+flare*v*v*(1-k*.5);
            return [side*sin(a)*r*.98,mix(behind?.016:.026,mix(ends[0],ends[1],k),v),cos(a)*r*1.02+.010*(1-k)*v*(behind?0:1)-.005];
        };
        const top=(k,v,l)=>{
            // Along the parting and over the crown, down to the side.
            const d=slerp(unit(part,mix(50,128,k)),unit(side*mix(first+2,176,k),20),smooth(0,1,v*.55+.45*v*v));
            return on(shell,d,l+lift*sin(PI*min(1,v))**.7);
        };
        b.sheet(20,7,(u,v)=>[...top(u,v,3),tone[0]],tone[0],true);
        b.sheet(20,8,(u,v)=>[...hang(u,v*.9-.05,-.006),tone[0]],tone[0],true);
        for(let layer=0;layer<2;layer++)for(let i=0;i<19;i++){
            const k=min(1,max(0,(i+.5*layer+rand(-.2,.2))/18)),o=layer*.004+rand(0,.002),d=rand(.88,1.05);
            const pts=[...[0,.28,.58,.86].map(v=>top(k,v,3+layer*3.4)),hang(k,.12,o),hang(k,.45,o),hang(k,.78*d,o),hang(k,d,o-.006)];
            const w=rand(.0072,.0112)*wide;
            lock(b,pts,[w*.45,w,w*1.15,w*1.2,w*1.15,w*1.1,w*.98,w*.55],tone,{streak:rand(.1,.75),at:rand(.2,.65),steps:12,thick:.22});
        }
    }
    // The fringe leaves the part and falls away from the tucked ear.
    const s=fringe;
    if(s)for(let i=0;i<9;i++){
        const t=i/8,side=s*(.074+.010*t);
        lock(b,[shell(part-s*6*t,60+8*t,.006),shell(part+s*(12+4*t),54+10*t,.013),shell(part+s*(30+6*t),41+12*t,.014),shell(part+s*(46+8*t),24+12*t,.013),
            [side,.004-.004*t,.060-.028*t],[side*1.05,mix(-.020,ends[0]*.7,t),.056-.030*t],[side*.98,mix(-.046,ends[0],t),.054-.026*t]],
            [.003,.0085,.0105,.0100,.0088,.0066,.0003],tone,{streak:rand(.3,1),at:rand(.2,.6),steps:13,thick:.32});
    }
}
// Separate open curls. Each one is a rising comma with a pointed end.
export function curls(b,shell,tone,{seed=31,gap=14,size=.013,lift=9,layers=2,where,low=0,hang=0,streaks,bald=false}={}){
    const rand=random(seed);
    if(!bald)cap(b,shell,tint(tone[1],.60),{lift:lift*.95,low,grain:.25});
    for(let layer=0;layer<layers;layer++)for(const [a,e] of roots(gap*(1+.2*layer))){
        const az=a+layer*21+rand(-4,4),el=e+rand(-4,4);
        if(el<hairline(az)+low||where&&!where(((az+180)%360+360)%360-180,el))continue;
        const d=unit(az,el),p=on(shell,d,(lift+layer*size*560)*mix(.55,1,smooth(-22,24,el))),r=size*rand(.75,1.25),dir=rand()>.5?1:-1,phase=rand(0,TAU);
        const x=norm([d[2],0,-d[0]+1e-6]),y=norm([d[1]*x[2]-d[2]*x[1],d[2]*x[0]-d[0]*x[2],d[0]*x[1]-d[1]*x[0]]);
        const pts=range(7,t=>{
            const u=phase+dir*t*3.9,k=r*(.92-.58*t),o=r*(.12+.55*sin(PI*min(1,t*1.1)));
            return p.map((v,i)=>v+x[i]*cos(u)*k+y[i]*sin(u)*k+d[i]*o-(i===1?hang*t:0));
        });
        const tn=streaks?.(az,el,rand)??tone;
        lock(b,pts,[r*.38,r*.66,r*.70,r*.54,.0004],tn,{streak:rand(.15,.75),at:rand(.3,.6),steps:7,up:d,thick:.50});
    }
}
// A tied puff of the same curls.
export function puff(b,tone,c,r,seed=5){
    const rand=random(seed),n=30;
    b.ball(...c,r*.80,r*.76,r*.78,tint(tone[1],.60),12);
    for(let i=0;i<n;i++){
        const h=1-2*(i+.5)/n,a=i*2.4+seed,q=sqrt(1-h*h),d=[q*cos(a),h,q*sin(a)],l=r*rand(.30,.42),dir=rand()>.5?1:-1,phase=rand(0,TAU),k=rand(.8,1.25);
        const x=norm([d[2],0,-d[0]+1e-6]),y=[d[1]*x[2]-d[2]*x[1],d[2]*x[0]-d[0]*x[2],d[0]*x[1]-d[1]*x[0]];
        lock(b,range(6,t=>{const u=phase+dir*t*4,m=l*(.95-.60*t),o=r*(.76+.24*sin(PI*min(1,t*1.1)));return c.map((v,j)=>v+d[j]*o*(j===1?.94:1)+(x[j]*cos(u)+y[j]*sin(u))*m);}),[l*.34,l*.62,l*.66,l*.48,.0004],tone.map(p=>tint(p,k)),{streak:rand(.15,.7),at:rand(.3,.6),steps:7,up:d,thick:.55});
    }
}
// Tight natural curls, clipped to a clean round outline. The coils are a
// fine relief in the surface with a few larger ones breaking the edge.
export function afro(b,shell,tone,{lift=12,side=.45,seed=9,rough=1,streaks}={}){
    const rand=random(seed),nu=132,nv=40,height=el=>mix(lift*side,lift,smooth(5,58,el));
    const bump=Array.from({length:(nu+1)*(nv+1)},()=>rand());
    b.sheet(nu,nv,(u,v)=>{
        const i=Math.round(u*nu)%nu,j=Math.round(v*nv),az=u*360,start=hairline(az),el=mix(start,90,v**.88);
        const n=bump[j*nu+i],edge=smooth(0,.10,v),pole=smooth(1,.90,v);
        const t=streaks?.(az>180?az-360:az,el,()=>bump[(j*nu+i*7+3)%bump.length])??tone;
        return [...shell(az,el,(mix(-1.5,height(el),edge)+rough*edge*(n*3.2-1.2)*pole)*.001),tint(n>.80?t[2]:t[1],n>.80?.72:.62+.85*n)];
    },tone[1]);
    for(const [a,e] of roots(15)){
        const h=e-hairline(a);
        if(h<7)continue;
        const p=on(shell,unit(a,e),height(e)+.4),r=rand(.0032,.0050)*rough,t=streaks?.(a,e,rand)??tone;
        b.ball(...p,r,r,r,tint(t[1],rand(.8,1.4)),6);
    }
}
// Rows plaited close to the scalp, over clipped sides.
export function cornrows(b,shell,tone,{rows=7,reach=30,r=.0068,streaks,end=[0,.0,-.103]}={}){
    for(let i=0;i<rows;i++){
        const k=mix(-1,1,i/(rows-1)),az=k*reach,t=streaks?.(i)??tone,first=unit(az,hairline(az)+1),last=norm([end[0]+k*.030,end[1]+.01,end[2]]),top=norm([k*.40,1,-.1]);
        const path=s=>on(shell,slerp(slerp(first,top,s),slerp(top,last,s),s),3.4);
        for(const o of [0,PI])b.tube(range(46,s=>{const p=path(s),w=sin(s*46+o)*r*.42;return [p[0]+w,p[1]+cos(s*46+o)*.0012,p[2]];}),r*.66,6,tint(t[o?1:2],o?1.3:.72),[r*.35,r*.70,r*.70,r*.62]);
    }
}

// The face after its own reshaping, so whiskers grow from the visible skin.
export const reshaped=(face,fit)=>{
    if(!fit)return face;
    const xyz=face.xyz.slice();
    for(let i=0;i<xyz.length;i+=3)xyz.set(fit(xyz[i],xyz[i+1],xyz[i+2])??[xyz[i],xyz[i+1],xyz[i+2]],i);
    return {...face,xyz};
};
// Front of the skin at x, y.
export function skinAt(face,x,y){
    const {xyz,normals:n}=face;let sum=0,all=1e-9;
    for(let i=0;i<xyz.length;i+=3){
        if(n[i+2]<.05||xyz[i+2]<.0)continue;
        const d=((xyz[i]-x)**2+(xyz[i+1]-y)**2)/.0045**2;
        if(d>6)continue;
        const w=Math.exp(-d*1.6);sum+=w*xyz[i+2];all+=w;
    }
    return sum/all;
}
// Short whiskers cover the cheeks. Along the jaw they run into one shaped
// mass, so the long locks share a surface instead of standing out as scales.
export function fullBeard(b,face,tone,{tip=-.140,square=.45,seed=17,rows=6,reach=0,gap=.0058,thin=b.detail<1?.8:1}={}){
    const rand=random(seed),jaw=range(30,u=>{
        const a=mix(-1.30,1.30,u),c=cos(a),x=.0625*sin(a),y=mix(-.040,-.0800,smooth(.20,.72,c));
        return [x,y,max(skinAt(face,x,y),.012+.074*c)+.0012];
    });
    const rim=u=>{const k=min(29.999,max(0,u*30)),i=Math.floor(k);return jaw[i].map((v,j)=>mix(v,jaw[i+1][j],k-i));};
    whiskers(b,face,tone,{length:.0130,gap:gap/thin**.5,whisk:0,seed:seed+4});
    const hull=(u,v,l=0)=>{
        const a=mix(-1.30,1.30,u),q=sin(a),c=max(0,cos(a)),w=max(0,v),[x,y,z]=rim(u);
        const low=mix(-.100,tip,smooth(.22,mix(1,.80,square),c)),bulge=(.0045+.0065*c)*sin(PI*min(1,w))**.7+l;
        return [mix(x,q*mix(.026,.040,square),w**2.0)+q*bulge,mix(y,low,v),mix(z,.030+(.040+reach)*c,w**1.6)+bulge*c];
    };
    b.sheet(30,8,(u,v)=>[...hull(u,v*.93,-.0015),tint(tone[0],1+.5*v)],tone[0],true);
    for(let row=0;row<rows;row++){
        const n=Math.round((24-row)*thin),v0=mix(-.03,.70,row/(rows-1));
        for(let i=0;i<n;i++){
            const u=min(1,max(0,(i+.5*(row&1)+rand(-.25,.25))/(n-1))),in1=mix(u,.5,.05),in2=mix(u,.5,.12+.1*rand()),l=rand(.36,.50),w=rand(.0040,.0066)/thin;
            lock(b,[hull(u,v0,-.002),hull(u,v0+l*.33,.0022),hull(in1,v0+l*.68,.0024),hull(in2,v0+l,-.0006)],
                [w*.5,w,w*.9,.0002],tone,{streak:rand(.05,.55),at:rand(.3,.6),steps:5,up:[sin(mix(-1.3,1.3,u)),.05,.4+cos(mix(-1.3,1.3,u))],thick:.24});
        }
    }
}
// Trimmed beards. cut chooses the outline: full, vandyke (moustache joined to
// the chin), tuft (chin only) or moustache. whisk sets the moustache width.
export function whiskers(b,face,tone,{cut='full',length=.016,seed=29,gap=.0058,whisk=1,cheek=0}={}){
    const rand=random(seed),{xyz,normals:n}=face,list=[];
    tone=soft(tone);
    for(let i=0;i<xyz.length;i+=3){
        const x=xyz[i],y=xyz[i+1],z=xyz[i+2],k=abs(x);
        if(y<-.114||y>(k>.060&&cut==='full'?.004:-.018)||z<(y>-.018?-.002:.012)-.35*max(0,-.03-y)||n[i+1]<-.95)continue;
        if(cut==='full'){
            const top=mix(-.082,-.034,smooth(.024,.060,k))+cheek;
            if(y>top&&k<.058||y>-.077&&k<.030)continue;
            // The cheek line slopes from the sideburn to the jaw.
            if(k>=.058&&y>mix(.004,-.040,smooth(.004,.040,z))+cheek)continue;
        }else if(cut==='vandyke'){
            if(k>.0285||y>-.056||y>-.083&&k<.0215||y<-.110)continue;
        }else if(cut!=='tuft'||k>.0175||y>-.0815)continue;
        if(list.every(([a,c,d])=>hypot(a-x,c-y,d-z)>gap))list.push([x,y,z,n[i],n[i+1],n[i+2]]);
    }
    for(const [x,y,z,nx,ny,nz] of list){
        const chin=smooth(-.050,-.098,y)*smooth(.062,.018,abs(x)),side=smooth(-.040,-.010,y),l=max(.014+.005*side,length*(.45+.55*chin))*rand(.85,1.15),o=.0008+.0018*chin,w=mix(.0048,.0049,chin)+.0014*side;
        const px=x+nx*o,py=y+ny*o*.5,pz=z+nz*o,k=rand(.87,1.12),low=smooth(-.082,-.104,y);
        // The lowest rows turn in under the chin instead of hanging free.
        lock(b,[[x-nx*.002,y+.003,z-nz*.002],[px,py-l*.2,pz],[px*.99,py-l*.60,pz+.002-.002*low],[px*.94,py-l*(1-.18*low),pz+.003-.010*low]],[w*.4,w,w*.85,.0003],tone.map(p=>tint(p,k)),{streak:rand(.05,.45),at:rand(.3,.6),steps:4,up:[nx,.10,nz],thick:.20,open:true});
    }
    if(cut==='tuft'||!whisk)return;
    // Two full wings lie along the upper lip and turn down past its corners.
    for(const s of [-1,1])for(let row=0;row<2;row++)for(let i=0;i<8;i++){
        const t=(i+.5*row)/7.5,x=s*(.0010+.0185*t)*whisk,x2=x+s*(.0065+.0055*t)*whisk,y=-.0462-.0030*row-.0012*t,y2=-.0540-.0016*row-.0062*t*t,z=skinAt(face,x,y),z2=skinAt(face,x2,y2),k=rand(.82,1.2);
        lock(b,[[x,y,z-.0006],[mix(x,x2,.45),mix(y,y2,.42),mix(z,z2,.45)+.0026],[mix(x,x2,.8),mix(y,y2,.8),mix(z,z2,.8)+.0022],[x2,y2,z2+.0006]],[.0012,.0033,.0027,.0002],tone.map(p=>tint(p,k)),{streak:rand(.1,.5),at:.4,steps:5,up:[s*.25,.15,1],thick:.34,open:true});
    }
    if(cut==='vandyke')for(const s of [-1,1])for(let i=0;i<8;i++){
        const x=s*(.0245+.0016*(i%3)),y=-.054-.0032*i,e=y-.010,k=rand(.82,1.2);
        lock(b,[[x,y,skinAt(face,x,y)-.0004],[x+s*.0006,y-.004,skinAt(face,x,y-.004)+.0016],[x-s*.0006,e,skinAt(face,x,e)+.0006]],[.0010,.0031,.0002],tone.map(p=>tint(p,k)),{streak:rand(.1,.4),steps:4,up:[s*.3,.1,1],thick:.28,open:true});
    }
}
// A tied tail. Locks leave the band in a fan and follow one curve.
export function tail(b,tone,path,{r=.020,n=20,seed=7,band}={}){
    const rand=random(seed),[a]=path,last=path.length-1;
    for(let i=0;i<n;i++){
        const u=i*2.4,k=sqrt((i+.5)/n),c=rand(.80,1.18),end=rand(.45,1.10),around=[cos(u),.25*sin(u),sin(u)];
        const pts=path.map((p,j)=>{const t=j/last,o=r*k*(j?.62+.80*sin(PI*min(1,t*1.15))**.7:.42)*(j===last?.85:1);return p.map((v,m)=>v+o*around[m]+(j===last?(v-path[last-1][m])*(end-1)*2:0));});
        const w=r*rand(.36,.50);
        lock(b,pts,[w*.6,w,w*1.15,w*1.1,w*.8,.0004],tone.map(p=>tint(p,c)),{streak:rand(.15,.7),at:rand(.25,.55),steps:13,thick:.50,up:[cos(u),.15,sin(u)]});
    }
    if(band)b.at(...a,()=>b.ball(0,0,0,r*.74,r*.74,r*.74,band,10));
}
// Round locs, rooted across the scalp. Those at the front run back over the
// crown and fall behind the temples.
export function locs(b,shell,tone,{seed=12,low=[-.128,-.108],rings}={}){
    const rand=random(seed);
    cap(b,shell,tint(tone[1],.60),{lift:5,low:1,grain:.2});
    for(const [row,n] of [[0,27],[1,21],[2,13]])for(let i=0;i<n;i++){
        const az=-174+348*(i+rand(-.2,.2))/(n-1),k=abs(az),side=Math.sign(az)||1,el=[hairline(az)+rand(1,3),max(34,hairline(az)+14),62][row]+rand(-2,2);
        const end=k<88?side*(156-.80*k-(row?14*row:0)):az,back=smooth(100,140,abs(end));
        const d=unit(az,min(84,el)),to=unit(end,14),over=slerp(d,to,.45);
        if(k<88)over[1]+=.34*(1-k/110);
        const mid=norm(over),r=rand(.0050,.0066),a=end*RAD,o=.004*row+rand(-.002,.004),drop=mix(low[0],low[1],back)*rand(.86,1.08),x=sin(a),z=cos(a),c=rand(.75,1.35);
        const pts=[on(shell,d,1),on(shell,slerp(d,mid,.35),6+row*3),on(shell,mid,8+row*3.5),on(shell,slerp(mid,to,.6),9+row*3),[x*(.096+o),-.012,z*(.098+o)-.008],[x*(.098+o)+rand(-.004,.004),drop*.6,z*(.098+o)-.006],[x*(.093+o)+rand(-.005,.005),drop,z*(.094+o)-.004]];
        b.tube(pts,r,5,tint(tone[i%4?1:2],i%4?c:c*.55),[r*.7,r,r*1.05,r*.95,r*1.05,r*.95,r*1.02,r*.55],1,3);
        if(rings&&k>70&&k<125&&i%3===1&&!row){const p=pts[5];b.lathe(p[0],p[1],p[2],[[r*1.05,-.004],[r*1.35,-.003],[r*1.35,.003],[r*1.05,.004]],10,rings);}
    }
}
