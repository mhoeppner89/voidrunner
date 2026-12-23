// Articulated figures for Helix, sculpted in metres.
import * as THREE from 'three';
import {Build,K,paint,random,smooth,tint} from './opusHelixKit.js';

const {sin,cos,min,max,abs,sqrt,PI,hypot,sign}=Math, TAU=PI*2;
const gauss=(x,s)=>Math.exp(-x*x/(2*s*s)), mix=(a,b,t)=>a+(b-a)*t;
const cloth=(hex,g=.16,w=.4)=>paint(hex,K.cloth,g,0,0,w), hide=(hex,g=.42,w=.5)=>paint(hex,K.leather,g,0,0,w);
const gilt=paint(0xbc8444,K.brass,.39,0,0,.25), steel=paint(0x9aa3ad,K.brass,.6,0,0,.3), dark=paint(0x12161f,K.metal,.35,0,0,.3), black=cloth(0x171a22);

function spline(rows,y){
    let i=0;while(i<rows.length-2&&y>rows[i+1][0])i++;
    const a=rows[max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[min(rows.length-1,i+2)],t=min(1,max(0,(y-b[0])/(c[0]-b[0])));
    return [1,2,3].map(k=>{const p=a[k]??0,q=b[k]??0,r=c[k]??0,s=d[k]??0;return .5*(2*q+(r-p)*t+(2*p-5*q+4*r-s)*t*t+(3*q-p-3*r+s)*t*t*t);});
}
// Bare torsos by height: half width, half depth and how far the section sits
// forward. Bust, belly and waist are added per person.
const BUILD={
    f:[[.80,.156,.112,0],[.88,.166,.117,-.006],[.96,.146,.105,-.003],[1.05,.124,.095,.002],[1.12,.123,.094,.005],[1.22,.141,.106,.006],[1.31,.157,.110,.002],[1.385,.168,.098,-.006],[1.425,.146,.087,-.011],[1.455,.099,.066,-.013],[1.49,.054,.055,-.012],[1.56,.049,.051,-.004]],
    m:[[.80,.148,.112,0],[.88,.156,.116,-.004],[.96,.149,.111,0],[1.05,.146,.110,.003],[1.14,.158,.114,.005],[1.24,.175,.122,.006],[1.32,.187,.124,.003],[1.385,.194,.112,-.005],[1.425,.168,.099,-.010],[1.455,.114,.075,-.012],[1.49,.064,.064,-.012],[1.56,.059,.060,-.004]]
};
// A chest: point(theta,y,lift). Theta 0 is the sternum and grows to the left.
function chest({sex='m',wide=1,deep=1,bust=0,belly=0}={}){
    return (a,y,lift=0)=>{
        const [w,d,z]=spline(BUILD[sex],y),s=sin(a),c=cos(a),gut=belly*gauss(y-1.05,.085);
        const W=w*wide+lift+gut*.45,D=d*deep+lift+(c>0?bust*gauss(y-1.262,.046)*gauss(abs(a>PI?a-TAU:a)-.5,.36)+gut*c:0);
        return [sign(s)*abs(s)**.86*W,y,sign(c)*abs(c)**.86*D+z];
    };
}
// People settle into their backs. The curve is baked into the clothes once and
// carries the shoulders and neck with it; the head stays level on top.
function spine({slouch=0,tilt=0,twist=0}={}){
    const base=.97,n=20,step=.47/n,rows=[],at=new THREE.Vector3(0,base,0),up=new THREE.Vector3();
    for(let i=0;i<=n;i++){
        const s=smooth(0,1,i/n),m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(slouch*s,twist*s,tilt*s,'ZXY'));
        rows.push([at.clone(),m]);at.add(up.set(0,step,0).applyMatrix4(m));
    }
    const p=new THREE.Vector3(),q=new THREE.Vector3();
    return (v,normal)=>{
        if(v.y<=base)return v;
        const t=(v.y-base)/step,i=min(n-1,Math.floor(t)),k=min(1,t-i),extra=max(0,v.y-base-step*n);
        const [o0,m0]=rows[i],[o1,m1]=rows[i+1];
        if(normal){p.copy(normal).applyMatrix4(m0);q.copy(normal).applyMatrix4(m1);normal.copy(p).lerp(q,k).normalize();}
        p.set(v.x,extra,v.z).applyMatrix4(m0).add(o0);q.set(v.x,extra,v.z).applyMatrix4(m1).add(o1);
        return v.copy(p).lerp(q,k);
    };
}
function settle(b,warp){
    const v=new THREE.Vector3(),n=new THREE.Vector3();
    for(let i=0,j=0;i<b.pos.length;i+=3,j+=4){
        v.fromArray(b.pos,i);n.fromArray(b.nor,j).divideScalar(127);warp(v,n);
        b.pos[i]=v.x;b.pos[i+1]=v.y;b.pos[i+2]=v.z;b.nor[j]=n.x*127;b.nor[j+1]=n.y*127;b.nor[j+2]=n.z*127;
    }
}
// Cloth breaks slowly into a fold and turns over sharply.
const pleat=x=>{const f=x/TAU-Math.floor(x/TAU);return f<.7?-cos(PI*f/.7):cos(PI*(f-.7)/.3);};
// Weight of the cloth over a torso: pulls from the armpit, bunches at the belt.
function drape(a,y){
    const c=cos(a),s=abs(sin(a)),k=abs(a>PI?a-TAU:a);
    return pleat(y*50+k*1.7+.8*sin(a*2+1))*gauss(y-1.035,.05)
        +.75*pleat((y-1.2)*34+k*4.6)*gauss(y-1.21,.085)*smooth(.3,.9,s)
        +(c<0?.55*pleat(y*27+c*3.2)*gauss(y-1.2,.12):0);
}
// Occlusion the room's coarse light volume cannot hold.
const tuck=(a,y)=>1-.34*smooth(.62,1,abs(sin(a)))*smooth(1.0,1.2,y)*smooth(1.42,1.33,y)-.16*smooth(.93,.86,y);
// Draw in a frame given by its own axes.
function axes(b,o,x,y,z,draw){
    const m=b.m.clone(),n=b.nm.clone();
    b.m.multiply(new THREE.Matrix4().makeBasis(x,y,z).setPosition(o));b.nm.getNormalMatrix(b.m);draw(b);b.m.copy(m);b.nm.copy(n);
}
// Strip along points on a surface, standing slightly proud of it.
function strap(b,pts,width,thick,p){
    const n=pts.length,A=new THREE.Vector3(),T=new THREE.Vector3(),N=new THREE.Vector3(),S=new THREE.Vector3(),rows=[];b.next();
    let run=0;
    for(let i=0;i<n;i++){
        const [q,nn]=pts[i];T.set(...pts[min(n-1,i+1)][0]).sub(A.set(...pts[max(0,i-1)][0])).normalize();N.set(...nn).normalize();S.crossVectors(T,N).normalize();N.crossVectors(S,T).normalize();
        if(i)run+=A.set(...q).distanceTo(T.set(...pts[i-1][0]));
        const at=(s,h)=>[q[0]+S.x*s*width/2+N.x*h,q[1]+S.y*s*width/2+N.y*h,q[2]+S.z*s*width/2+N.z*h];
        const c=[at(-1,0),at(-.9,thick),at(.9,thick),at(1,0)],r=[];
        c.forEach((v,k)=>{const o=[-.75,-.3,.3,.75][k],m=[S.x*o+N.x,S.y*o+N.y,S.z*o+N.z];r.push(b.v(...v,...m,run,(k-1.5)*width*.33,p));});
        if(i)for(let k=0;k<3;k++)b.face(rows[i-1][k],r[k],r[k+1],rows[i-1][k+1]);
        rows.push(r);
    }
}
const out=(f,a,y,l=0)=>{const p=f(a,y,l),q=f(a,y,l+.02);return [p,[q[0]-p[0],q[1]-p[1]+.001,q[2]-p[2]]];};
function band(b,f,y0,y1,lift,p,a0=0,a1=TAU,nu=36,nv=2){
    b.sheet(nu,nv,(u,v)=>f(mix(a0,a1,u),mix(y0,y1,v),lift+(nv>1?.004*sin(v*PI):0)),p,true,3);
}
function buckle(b,f,a,y,w,h,p=steel){const [q,n]=out(f,a,y,.032);b.at(...q,()=>{b.box(0,0,-.004,w,h,.016,p,.003);b.box(0,0,.004,w*.6,h*.55,.006,dark,.002);b.box(0,0,.008,w*.14,h*.7,.005,p,.001);},Math.atan2(n[0],n[2]));}

function jacket(b,f,o){
    const {body,trim=gilt,open=()=>.03,hem=.84,top=1.45,lift=.016,lapel,yoke,flare=.010}=o,nu=48,nv=38;
    b.sheet(nu,nv,(u,v)=>{
        const y=mix(hem,top,v),a=open(y),t=mix(a,TAU-a,u),d=drape(t,y),q=f(t,y,lift+.0062*d+flare*smooth(.94,hem,y)*(1+.35*sin(t*6)));
        q[3]=tint(yoke&&y>1.335+.02*cos(t)?yoke:body,(1+.2*d)*tuck(t,y));return q;
    },body,true,3);
    // Shoulder yoke and centre back seam.
    b.tube(Array.from({length:23},(_,i)=>{const t=mix(1.0,TAU-1.0,i/22);return f(t,1.335+.02*cos(t),lift+.003);}),.0036,4,tint(body,.55));
    b.tube(Array.from({length:12},(_,i)=>f(PI,mix(hem+.02,1.32,i/11),lift+.004)),.003,4,tint(body,.55));
    band(b,f,hem-.004,hem+.035,lift+.014,o.belt??body,open(hem),TAU-open(hem));
    if(trim)for(const s of [0,1]){
        const pts=[];for(let i=0;i<=22;i++){const y=mix(hem,top-.01,i/22),a=open(y);pts.push(f(s?TAU-a:a,y,lift+.004));}
        b.tube(pts,.0048,5,trim);
        for(let i=1;i<9;i++){const y=mix(hem+.03,1.18,i/9),a=open(y)+.09;const [q]=out(f,s?TAU-a:a,y,lift+.004);b.ball(...q,.006,.006,.006,trim,6);}
    }
    if(lapel)for(const s of [1,-1]){
        const g=(u,v)=>{const y=mix(1.13,1.452,v),a=open(y),w=lapel*sin(min(1,v*1.18)*PI*.62)**1.3*(v>.86?mix(1,.55,(v-.86)/.14):1),t=a+w*u;return f(s>0?t:TAU-t,y,lift+.009+.012*u*v);};
        b.sheet(6,18,g,o.lapelPaint??body,true,2);
        const e=[];for(let i=0;i<=20;i++)e.push(g(1,i/20));b.tube(e,.0046,5,trim??tint(o.lapelPaint??body,.6));
        const [q]=[g(.62,.74)];b.ball(q[0],q[1],q[2]+.004,.008,.008,.005,trim??gilt,8);
    }
    // Popped collar, standing away from the neck.
    if(o.collar){
        const {h,flare,gap,back=.02}=o.collar,g=(u,v)=>{const t=mix(gap,TAU-gap,u),r=.078+v*flare,front=max(0,cos(t));return [sin(t)*r*1.12,1.421+v*(h+back*max(0,-cos(t))-.0*front)+.012*max(0,-cos(t)),cos(t)*r*.98-.012+v*front*.012];};
        b.sheet(30,6,g,o.collar.paint??body,true,2);
        const rim=[];for(let i=0;i<=30;i++)rim.push(g(i/30,1));b.tube(rim,.0046,5,trim??tint(o.collar.paint??body,.62));
        for(const s of [0,1]){const e=[];for(let i=0;i<=6;i++)e.push(g(s,i/6));b.tube(e,.0046,5,trim??tint(o.collar.paint??body,.62));}
    }
}
function epaulet(b,p,edge,ribs=5){
    for(const k of [1,-1])for(let i=0;i<ribs;i++){
        const x=.088+i*.019,drop=(x-.1)**2*3.4;
        b.tube([[k*x,1.408-drop,.074-i*.003],[k*(x+.002),1.452-drop,.03],[k*(x+.002),1.456-drop,-.02],[k*x,1.408-drop,-.085]],.0122,6,p,undefined,1,3);if(i===ribs-1)b.tube([[k*(x+.011),1.40-drop,.076],[k*(x+.013),1.446-drop,.03],[k*(x+.013),1.45-drop,-.02],[k*(x+.011),1.40-drop,-.086]],.0055,6,edge,undefined,1,4);
    }
}
function harness(b,f,p,at=.52,metal=steel){
    for(const k of [1,-1]){
        const g=[];for(let i=0;i<=18;i++){const y=mix(.99,1.44,i/18);g.push(out(f,k>0?at:TAU-at,y,.02));}
        for(let i=1;i<=6;i++){const z=mix(.05,-.09,i/6);g.push([[k*.1,1.462-abs(z)*.12,z],[0,1,0]]);}
        strap(b,g,.034,.007,p);
        buckle(b,f,k>0?at:TAU-at,1.27,.046,.036,metal);buckle(b,f,k>0?at:TAU-at,1.12,.04,.024,metal);
    }
}
// Trousers and boots. The seat is one piece, folds gather at the hip, behind
// the knee and on the boot, and the boot has a shaft, welt, heel and toe cap.
function legs(b,pose,{pant,boot,sole=dark,pad,pocket,strapped,lace,girth=1,tuck:shaftTop=.25}){
    b.sheet(30,9,(u,v)=>{
        const a=u*TAU,y=mix(1.0,.795,v),s=sin(a),c=cos(a),shut=v>.62?sqrt(max(0,1-((v-.62)/.38)**2)):1;
        const w=mix(.142,.160,smooth(0,.5,v))*girth*shut,d=mix(.106,.116,smooth(0,.5,v))*girth*shut*(c<0?1.09:1);
        return [sign(s)*abs(s)**.9*w,y,sign(c)*abs(c)**.9*d-.004,tint(pant,1-(c>0?.10:.26)*gauss(s,.2)*smooth(.35,.8,v))];
    },pant,false,2);
    if(pose!==SIT&&pose!==PERCH){b.tube([[0,.985,.108],[.004,.93,.117],[0,.87,.1]],.0035,4,tint(pant,.6));for(const k of [-1,1])b.tube([[k*.07,.985,.1],[k*.115,.955,.082],[k*.142,.93,.04]],.0036,4,tint(pant,.6));}
    for(const k of [1,-1]){
        const {hip,knee,ankle,toe=0,tip=0}=pose[k>0?'left':'right'],sit=hip[2]<knee[2]-.2,H=new THREE.Vector3(...hip),N=new THREE.Vector3(...knee),A=new THREE.Vector3(...ankle);
        const line=new THREE.CatmullRomCurve3([H,H.clone().lerp(N,.5).add(new THREE.Vector3(k*.008,sit?.006:.004,sit?0:.014)),N,N.clone().lerp(A,.40).add(new THREE.Vector3(k*.007,0,-.022)),A],false,'centripetal'),n=34,seg=16;
        const at=new THREE.Vector3(),tan=new THREE.Vector3(),side=new THREE.Vector3(),fwd=new THREE.Vector3(),rows=[],hint=new THREE.Vector3(1,0,0);b.next();
        for(let i=0;i<=n;i++){
            const t=i/n,r=spline([[0,.078,.090],[.09,.086,.097],[.18,.088,.098],[.34,.074,.083],[.47,.060,.066],[.53,.058,.064],[.66,.058,.071],[.80,.052,.060],[1,.046,.049]].map(q=>[...q,0]),t);
            line.getPoint(t,at);line.getTangent(t,tan);side.copy(hint).addScaledVector(tan,-hint.dot(tan)).normalize();fwd.crossVectors(side,tan).normalize();const row=[];
            for(let q=0;q<=seg;q++){
                const a=TAU*q/seg,c=cos(a),e=sin(a),back=max(0,e);
                const d=(sit?1:.65)*pleat(t*58+c*1.5)*gauss(t-.5,.055)*(.35+back)+.9*pleat(t*66+c*1.8+k)*gauss(t-.79,.065)
                    +.8*pleat(t*44+c*k*2.2)*gauss(t-.10,.075)*(.35+max(0,-e))+.35*pleat(t*22+c*2.4)*gauss(t-.3,.1);
                const R=(r[0]*girth+.0068*d),D=r[1]*girth+.0068*d+(t>.56&&t<.78?.006*back:0),shade=(1+.21*d)*(1-.22*smooth(.55,1,-c*k)*smooth(.55,.1,t));
                row.push(b.v(at.x+side.x*c*R+fwd.x*e*D,at.y+side.y*c*R+fwd.y*e*D,at.z+side.z*c*R+fwd.z*e*D,side.x*c+fwd.x*e,side.y*c+fwd.y*e,side.z*c+fwd.z*e,q/seg*.4,t*.9,tint(pant,shade)));
            }
            if(i)for(let q=0;q<seg;q++)b.face(rows[i-1][q],rows[i-1][q+1],row[q+1],row[q]);rows.push(row);
        }
        const limb=(t,draw,turn=0)=>{line.getPoint(t,at);line.getTangent(t,tan);const y=tan.clone().negate(),x=new THREE.Vector3(1,0,0).addScaledVector(y,-y.x).normalize(),z=new THREE.Vector3().crossVectors(x,y);x.applyAxisAngle(y,turn);z.applyAxisAngle(y,turn);axes(b,at,x,y,z,draw);};
        if(pocket)limb(.28,()=>{b.box(0,0,.087*girth,.088,.125,.026,tint(pant,.92),.009);b.box(0,.047,.1*girth,.096,.04,.012,tint(pant,1.18),.004);b.ball(0,.036,.108*girth,.006,.006,.004,dark,6);},k*PI/2);
        if(strapped===k){limb(.33,()=>b.lathe(0,0,0,[[.078,-.013],[.086,-.013],[.086,.013],[.078,.013]],16,hide(0x2a1d15,.4)));limb(.24,()=>{b.box(0,-.01,.1,.052,.16,.034,hide(0x3a281c,.45),.01);b.box(0,.09,.103,.03,.06,.026,dark,.007);b.box(0,.05,.119,.05,.014,.006,gilt,.002);},k*PI/2);}
        // Shaft follows the shin; the foot turns out from the ankle.
        const up=N.clone().sub(A).normalize(),shaft=[[-.012,.050],[.05,.055],[.13,.060],[shaftTop,.066]],on=d=>A.clone().addScaledVector(up,d);
        b.tube(shaft.map(([d])=>on(d).toArray()),1,14,boot,shaft.map(q=>q[1]),1,3);
        const sx=new THREE.Vector3(1,0,0).addScaledVector(up,-up.x).normalize(),sz=new THREE.Vector3().crossVectors(sx,up),hoop=(d,r,w,p)=>b.tube(Array.from({length:17},(_,i)=>{const a=i*TAU/16;return on(d).addScaledVector(sx,sin(a)*r).addScaledVector(sz,cos(a)*r).toArray();}),w,6,p);
        hoop(shaftTop,.066,.0075,tint(boot,1.28));
        if(lace){for(let i=0;i<4;i++){const q=on(.05+i*.04).addScaledVector(sz,.056+i*.003);b.rod([q.x-sx.x*.022,q.y,q.z-sx.z*.022],[q.x+sx.x*.022,q.y,q.z+sx.z*.022],.0045,tint(boot,.45),5);}}
        else{hoop(.125,.064,.0095,tint(boot,.55));const q=on(.125).addScaledVector(sx,k*.069);axes(b,q,sz,up,sx.clone().multiplyScalar(k),()=>b.box(0,0,0,.03,.028,.01,steel,.003));}
        b.at(...ankle,()=>{
            b.sheet(20,14,(u,v)=>{const a=u*TAU,z=mix(-.066,.180,v),e=sqrt(max(0,1-abs(v*2-1)**(v>.5?2.8:5))),w=(.039+.013*gauss(v-.66,.2))*e,h=mix(.072,.036,smooth(.25,.95,v))*e,lift=.014*smooth(.8,1,v);return [sin(a)*w,-.084+lift+max(0,h*(1+cos(a))*.66),z,tint(boot,v>.76?1.32:1)];},boot,false,3);
            b.sheet(20,2,(u,v)=>{const a=u*TAU,z=sin(a)*.118+.058;return [cos(a)*(.049-.008*smooth(.05,-.05,z))*(1-v*.03),-.092+.024*v+.010*smooth(.12,.18,z),z];},sole,true,1);
            b.box(0,-.076,-.036,.074,.036,.056,sole,.008);
            b.tube([[-.054,-.022,.012],[-.03,-.008,.060],[0,-.003,.074],[.03,-.008,.060],[.054,-.022,.012]],.0095,6,tint(boot,.6),undefined,.5,3);
        },toe,tip);
        if(pad){const o=sit?[0,.056,.018]:[0,.006,.062];b.at(knee[0]+o[0],knee[1]+o[1],knee[2]+o[2],()=>{b.sheet(12,8,(u,v)=>{const x=u*2-1,y=v*2-1;return [x*.05*(1-.18*y*y),y*.068,.022*(1-x*x)*(1-.4*y*y)];},pad,true,1);b.box(0,0,.018,.046,.055,.008,tint(pad,1.35),.004);for(const y of [-.04,.036])b.tube([[-.056,y,-.034],[-.034,y,.006],[.034,y,.006],[.056,y,-.034]],.0055,5,dark);},0,sit?-.95:0);}
    }
}
// A long coat below the belt: folds open towards the hem, split at the back.
function skirt(b,p,{hem=.42,open=.62,flare=1,sit=false,edge,sway=0}={}){
    const top=.93,g=(u,v)=>{
        const a=mix(open*(1-.25*v),TAU-open*(1-.25*v),u),y=mix(top,hem,v),s=sin(a),c=cos(a),spread=v**.8*flare,fold=(.012*sin(a*7+1)+.009*sin(a*12+2))*smooth(.12,1,v);
        const w=.148+.085*spread+fold,d=.112+.10*spread+fold,vent=.020*gauss(a-PI,.10)*v;
        return [sign(s)*abs(s)**.88*w+sway*v*v,y+.018*sin(a*3)*v*v,sign(c)*abs(c)**.88*d*(c<0?1.16:1)-.004-(sit?.05*v:0)+vent];
    };
    b.sheet(58,18,g,p,true,3);
    if(edge)for(const u of [0,1])b.tube(Array.from({length:14},(_,i)=>g(u,i/13)),.005,5,edge);
    b.tube(Array.from({length:59},(_,i)=>g(i/58,1)),.0055,5,tint(p,.8));
}
// Hips shift over the standing leg and the other knee hangs loose.
export const STAND={left:{hip:[.088,.900,0],knee:[.150,.50,.088],ankle:[.186,.092,.085],toe:.55},right:{hip:[-.076,.925,0],knee:[-.070,.505,.004],ankle:[-.058,.092,-.045],toe:-.16}};
// Feet planted wide, the way people stand when they expect to lift something.
export const PLANT={left:{hip:[.090,.905,0],knee:[.158,.50,.040],ankle:[.205,.092,-.012],toe:.42},right:{hip:[-.090,.905,0],knee:[-.150,.50,.052],ankle:[-.186,.092,.030],toe:-.38}};
export const SIT={left:{hip:[.08,.92,0],knee:[.17,.94,.40],ankle:[.19,.50,.33],toe:.3},right:{hip:[-.08,.92,0],knee:[-.16,.91,.40],ankle:[-.12,.46,.44],toe:-.12}};
// On a bar stool: one boot hooked on the ring, the other reaching for the deck.
export const PERCH={left:{hip:[.08,.92,0],knee:[.190,.945,.385],ankle:[.150,.535,.235],toe:.35,tip:.25},right:{hip:[-.08,.92,0],knee:[-.165,.83,.405],ankle:[-.170,.40,.470],toe:-.22}};
// Weight on the near leg, the other ankle crossed in front of it.
export const LEAN={left:{hip:[.088,.922,0],knee:[.094,.505,.010],ankle:[.088,.092,-.030],toe:.30},right:{hip:[-.076,.902,.004],knee:[-.030,.515,.120],ankle:[.055,.112,.150],toe:.10,tip:.16}};

// ---- Sleeves ---------------------------------------------------------------
const L1=.285,L2=.265;
class Arm {
    constructor(parent,material,side,o){
        const fine=o.detail,rough=fine<.6;
        this.side=side;this.shoulder=o.at;
        const rows=this.rows=rough?22:28,seg=this.seg=rough?10:14,cap=3,b=new Build(side+11),{bulk=1,roll,bare}=o;
        this.along=[];const radius=[];this.r=new Float32Array((rows+1)*(seg+1));this.lean=new Float32Array(this.r.length);
        for(let i=0;i<=rows;i++){
            // The first rings close the sleeve over the deltoid.
            const e=i/cap*PI/2,s=i<cap?-.05*cos(e):(i-cap)/(rows-cap)*(L1+L2),t=max(0,s)/(L1+L2),skin=roll&&t>roll;this.along.push(s);
            let r=spline(skin?[[.4,.046,0,0],[.62,.044,0,0],[.82,.032,0,0],[1,.027,0,0]]:[[0,.068],[.08,.072],[.2,.065],[.36,.057],[.5,.054],[.62,.054],[.8,.046],[.92,.041],[1,.039]].map(([a,q])=>[a,q,0,0]),t)[0]*(skin?1:bulk);
            if(i<cap)r*=sin(e);if(roll&&!skin)r+=.009*gauss(t-roll,.035);radius.push(r);
            for(let j=0;j<=seg;j++){
                const w=TAU*j/seg,inner=max(0,sin(w));let d=0;
                if(!skin&&i>=cap)d=pleat(t*70+cos(w)*1.6)*gauss(t-.51,.075)*(.25+1.1*inner)+.7*pleat(t*82+cos(w)*2)*gauss(t-.85,.07)*(roll?0:1)+.55*pleat(t*36+cos(w)*2.6)*gauss(t-.2,.1);
                this.r[i*(seg+1)+j]=r+.0062*bulk*d;
                b.v(0,0,0,0,1,0,t*.55,j/seg*.35,skin?tint(bare,1.02-.12*inner):tint(o.paint(t),(1+.22*d)*(1-.2*smooth(.5,1,cos(w)*-side)*smooth(.45,.1,t))));
            }
            if(i)for(let j=0;j<seg;j++){const a=(i-1)*(seg+1)+j,c=i*(seg+1)+j;b.idx.push(a,c,c+1,a,c+1,a+1);}
        }
        for(let i=0;i<=rows;i++)for(let j=0;j<=seg;j++){const a=max(0,i-1),c=min(rows,i+1);this.lean[i*(seg+1)+j]=max(-1.6,min(3,(this.r[c*(seg+1)+j]-this.r[a*(seg+1)+j])/(this.along[c]-this.along[a])));}
        this.mesh=b.mesh(material,parent);this.mesh.frustumCulled=false;
        this.pos=this.mesh.geometry.attributes.position;this.nor=this.mesh.geometry.attributes.normal;
        this.pos.setUsage(THREE.DynamicDrawUsage);this.nor.setUsage(THREE.DynamicDrawUsage);
        const put=draw=>{if(!draw)return null;const k=new Build(side+31,fine);draw(k,side);return k.mesh(material,parent);};
        this.upper=put(o.upper);this.cuff=put(o.cuff);this.hand=put(k=>hand(k,side,o.hand));
        this.bend=new THREE.Vector3(side*.5,-1,-.35);
        this.E=new THREE.Vector3();this.W=new THREE.Vector3();
    }
    // Wrist target in chest space, then the way the fingers and palm face.
    reach(x,y,z,fingers,palm){
        const {shoulder:S,E,W}=this;W.set(x,y,z);A.subVectors(W,S);let d=A.length();const most=(L1+L2)*.995;if(d>most){A.multiplyScalar(most/d);W.addVectors(S,A);d=most;}
        A.normalize();B.copy(this.bend);B.addScaledVector(A,-B.dot(A)).normalize();
        const along=(d*d+L1*L1-L2*L2)/(2*d);E.copy(S).addScaledVector(A,along).addScaledVector(B,sqrt(max(0,L1*L1-along*along)));
        H.crossVectors(B,A).normalize();
        const p=this.pos.array,n=this.nor.array,{rows,seg}=this,r=.07;let o=0,q=0,g=0;
        U.subVectors(E,S).normalize();F.subVectors(W,E).normalize();
        for(let i=0;i<=rows;i++){
            const s=this.along[i],a=s-L1;
            if(a<-r){C.copy(S).addScaledVector(U,s);T.copy(U);}
            else if(a>r){C.copy(E).addScaledVector(F,a);T.copy(F);}
            else{const t=(a+r)/(2*r);P.copy(E).addScaledVector(U,-r);Q.copy(E).addScaledVector(F,r);C.copy(P).multiplyScalar((1-t)*(1-t)).addScaledVector(E,2*t*(1-t)).addScaledVector(Q,t*t);T.copy(U).lerp(F,t).normalize();}
            N.crossVectors(H,T).normalize();
            for(let j=0;j<=seg;j++,g++){
                const w=TAU*j/seg,c=cos(w),e=sin(w),nx=H.x*c+N.x*e,ny=H.y*c+N.y*e,nz=H.z*c+N.z*e,R=this.r[g],k=this.lean[g],l=127/sqrt(1+k*k);
                p[o++]=C.x+nx*R;p[o++]=C.y+ny*R;p[o++]=C.z+nz*R;n[q++]=(nx-T.x*k)*l;n[q++]=(ny-T.y*k)*l;n[q++]=(nz-T.z*k)*l;q++;
            }
        }
        this.pos.needsUpdate=this.nor.needsUpdate=true;
        const frame=(m,y,z,at)=>{Q.copy(y).normalize();P.copy(z).addScaledVector(Q,-z.dot(Q)).normalize();T.crossVectors(Q,P);M.makeBasis(T,Q,P);m.quaternion.setFromRotationMatrix(M);m.position.copy(at);};
        if(this.upper)frame(this.upper,C.copy(U).negate(),N.set(this.side,0,.55),S);
        if(this.cuff)frame(this.cuff,C.copy(F).negate(),N.set(this.side*.5,.2,1),W);
        frame(this.hand,fingers?C.set(...fingers):C.copy(F),palm?N.set(...palm):N.set(-this.side,0,.1),W);
    }
}
const [A,B,C,H,U,F,T,P,Q,N]=Array.from({length:10},()=>new THREE.Vector3()),M=new THREE.Matrix4();
// A tapered palm with a thumb pad, knuckles on an arc and fingers that close
// one after the other. Palm faces +Z, fingers run along +Y.
function hand(b,side,{skin,curl=.5,spread=.0035,glove,tipless}={}){
    const t=-side,p=glove??skin,fat=glove?1.13:1,tip=tipless?skin:p,ease=max(.15,curl);
    b.sheet(16,8,(u,v)=>{
        const a=u*TAU,s=sin(a),c=cos(a),w=mix(.0265,.0425,smooth(.05,.75,v))*fat*(v>.86?sqrt(1-((v-.86)/.16)**2):1),d=mix(.0215,.0145,smooth(0,.8,v))*fat;
        return [sign(s)*abs(s)**.8*w+t*.004*v,mix(-.022,.096,v)-.007*abs(s)*v*(s*t<0?1.6:.5),sign(c)*abs(c)**.8*d+(c>0?.007*gauss(s*t-.75,.35)*gauss(v-.38,.22):0),tint(p,1-.16*(c>0?1:0))];
    },p,false,2);
    for(let i=0;i<4;i++){
        const x=t*(.0315-i*.0205),len=[.95,1.07,1.0,.8][i];let y=.088-[.002,0,.003,.010][i],z=.001,a=ease*(.22+i*.10);const pts=[[x,y-.016,z-.002]];
        for(const [q,l] of [.040,.027,.022].entries()){a+=ease*[.62,.86,.6][q]*(1+i*.07);y+=cos(a)*l*len;z+=sin(a)*l*len;pts.push([x+t*(1.5-i)*spread*(q+1)*(1.2-min(1,curl)),y,z]);}
        b.tube(pts,.0095,7,tip,[.0108*fat,.0102*fat,.0094*fat,.0068*fat],1,2);
        if(tipless)b.tube(pts.slice(0,2),.0118*fat,7,p);
        b.ball(x,.087-[.002,0,.003,.010][i],-.0075,.0108*fat,.012,.0092*fat,tint(p,1.2),6);
    }
    const c=min(1.2,curl);b.tube([[t*.024,.012,.008],[t*.045,.036,.015+c*.010],[t*(.056-c*.012),.062,.024+c*.026],[t*(.054-c*.026),.080,.031+c*.040]],.0112,7,tip,[.0165*fat,.0135*fat,.0112*fat,.0078*fat],1,3);
}

// ---- Heads -----------------------------------------------------------------
// Head space puts the origin between the ears at eye height.
function skull(dx,dy,dz,k={}){
    const jaw=smooth(.1,-.95,dy),ax=.0735-(k.jaw??.021)*jaw,ay=dy>0?.122:.115,az=.094-.012*jaw;
    let x=sign(dx)*abs(dx)**.94*ax,y=dy*ay,z=sign(dz)*abs(dz)**.9*az;
    if(dz>0){
        const f=smooth(0,.35,dz);z+=.013*jaw*f;
        z+=f*(.023*gauss(x,.0085)*smooth(.016,-.034,y)*smooth(-.055,-.041,y)+.004*gauss(x,.011)*gauss(y-.008,.014));
        z+=f*(-.0095*(gauss(x-.031,.0135)+gauss(x+.031,.0135))*gauss(y-.0,.0095)+.0058*(gauss(x-.03,.019)+gauss(x+.03,.019))*gauss(y-.022,.0068));
        z+=f*(.0048*(gauss(x-.045,.014)+gauss(x+.045,.014))*gauss(y+.024,.014));
        z+=f*(.0055*gauss(x,.016)*(gauss(y+.0625,.0042)+1.05*gauss(y+.0725,.0045))-.0035*gauss(x,.018)*gauss(y+.0675,.0022)-.0045*gauss(x,.024)*gauss(y+.0835,.006)+.0085*gauss(x,.0165)*gauss(y+.101,.011));
    }else y+=.004*dz*dz;
    if(y<-.06&&dz<.2)y=mix(y,-.075,.6*smooth(.2,-.3,dz));
    return [x,y,z+.004];
}
function headMesh(b,colour,k,lift=0,from=-1,to=1,nu=48,nv=38){
    b.sheet(nu,nv,(u,v)=>{const a=(u-.5)*TAU,s=mix(from,to,v),e=sin(s*PI/2),r=cos(s*PI/2),q=skull(sin(a)*r,e,cos(a)*r,k),l=1+lift;return [q[0]*l,q[1]*l,q[2]*l,colour?.(q)];},colour([0,0,.1]),false,2);
}
function lock(b,pts,w,p,thick=.42,taper=.22){
    const line=new THREE.CatmullRomCurve3(pts.map(q=>new THREE.Vector3(...q)),false,'centripetal'),n=12,seg=7,rows=[];b.next();
    for(let i=0;i<=n;i++){
        const t=i/n;line.getPoint(t,C);line.getTangent(t,T);N.copy(C).setY(C.y*.6).normalize();H.crossVectors(T,N).normalize();N.crossVectors(H,T).normalize();
        const R=w*(.55+.45*sin(min(1,t*2.6)*PI/2))*(1-smooth(taper,1.0,t)**1.3*.94),row=[];
        for(let j=0;j<=seg;j++){const a=TAU*j/seg,c=cos(a),s=sin(a);row.push(b.v(C.x+H.x*c*R+N.x*s*R*thick,C.y+H.y*c*R+N.y*s*R*thick,C.z+H.z*c*R+N.z*s*R*thick,H.x*c*.8+N.x*s,H.y*c*.8+N.y*s,H.z*c*.8+N.z*s,c*.25,t*.12,p));}
        if(i)for(let j=0;j<seg;j++)b.face(rows[i-1][j],rows[i-1][j+1],row[j+1],row[j]);
        rows.push(row);
    }
}
// Everyone with a bare face shares this construction. Bone structure, brows,
// mouth, age and beard differ. Measurements are in metres around the eyes.
const FACE={
    'mara-vek':{jaw:.047,bridge:.008,brow:[.0095,.0066,.003],eye:[.0315,.0168,.0022],iris:0x8a5222,lips:[0x7a3036,0xc0655a],mouth:[.0245,.0038,.0016],fade:true,stud:true},
    'rin-vek':{jaw:.053,bridge:.0092,brow:[.0055,.0086,0],eye:[.032,.0162,.001],iris:0x6a4a38,lips:[0x74403a,0xbc6e58],mouth:[.025,.0014,0],fade:true},
    // Freighter pilot: round cheeks, a crooked half smile.
    'stock-traffic':{jaw:.050,bridge:.009,brow:[.0060,.0070,.001],eye:[.0315,.0160,.0016],iris:0x4d6b6a,lips:[0x7c4038,0xb96a58],mouth:[.0245,.0034,.0022],freckles:true},
    // Weathered, broad and bearded.
    drifter:{jaw:.058,wide:1.04,bridge:.0112,nose:1.25,brow:[.0030,.0112,-.001],eye:[.032,.0142,-.001],iris:0x55697a,lips:[0x6a3830,0x98584a],mouth:[.025,-.001,0],age:1,beard:.034},
    docker:{jaw:.060,wide:1.05,bridge:.0106,nose:1.12,brow:[.0036,.0100,0],eye:[.032,.0150,0],iris:0x4a3326,lips:[0x633630,0x945648],mouth:[.0265,.0008,.001],age:.45,stubble:.42,moustache:true}
};
export function buildFace(b,id,skin,hair){
    const traits=FACE[id],{jaw,wide=1,age=0}=traits;
    // Height, half width, front and back depths. The first rings turn back
    // under the chin, leaving room for the neck at the jaw hinge.
    const rings=[
        [-.109,.003,.062,.060],[-.106,.02,.08,.026],[-.096,.036,.088,-.005],
        [-.074,jaw,.088,-.047],[-.052,mix(jaw,.071,.55),.091,-.074],[-.025,.072,.094,-.089],
        [.004,.073,.092,-.096],[.032,.073,.096,-.095],[.066,.068,.084,-.086],
        [.094,.055,.064,-.067],[.114,.031,.038,-.039],[.122,.001,.002,-.002]
    ].map(([y,w,...r])=>[y,w*wide,...r]);
    // A continuous surface from the bridge to the tip of the nose, with
    // recessed sockets, cheek planes, nostril wings and a shaped chin.
    function front(x,y,section=spline(rings,y)){
        const [width,z,back]=section,side=abs(x),a=side/width;
        const curve=max(0,1-a*a)**.37;
        const eye=gauss(side-.032,.016),bridge=gauss(x,traits.bridge),nz=traits.nose??1;
        const nose=nz*(bridge*(.015*gauss(y+.017,.027)+.014*gauss(y+.036,.009))
            +.011*gauss(side-.011*nz,.005)*gauss(y+.04,.005));
        const orbital=eye*(.006*gauss(y-.018,.008)-.009*gauss(y,.009));
        const cheek=.0045*gauss(side-.042,.017)*gauss(y+.024,.012);
        const mouth=.005*gauss(x,.022)*gauss(y+.064,.011);
        const chin=.004*gauss(x,.017)*(gauss(y+.098,.012)-gauss(y+.083,.006));
        return mix((z+back)*.5,z,curve)+curve*(nose+orbital+cheek+mouth+chin);
    }
    const rows=50,sections=Array.from({length:rows+1},(_,i)=>spline(rings,mix(-.109,.122,i/rows)));
    b.sheet(68,rows,(u,v)=>{
        // Spend more of the rings on the face than on the back of the skull.
        const s=u*2-1,a=s*PI*(.55+.45*abs(s)),y=mix(-.109,.122,v);
        const section=sections[Math.round(v*rows)],[width,z,back]=section;
        const x=sin(a)*width,c=cos(a),depth=c>0?front(x,y,section):mix(back,z,(1+c)*.5);
        const temple=smooth(.04,.068,abs(x)),brow=gauss(abs(x)-.033,.021);
        const shade=1.04+.13*gauss(x,.006)*gauss(y+.022,.026)-.33*brow*gauss(y-.006,.012)-.19*temple-.075*gauss(abs(x)-.048,.014)*gauss(y+.045,.013)-.28*gauss(y+.048,.004)*gauss(x,.016)
            -.20*gauss(y+.082,.006)*gauss(x,.023)-.34*smooth(-.088,-.115,y)
            // Lines from the nostril to the mouth and under tired eyes.
            -age*(.26*gauss(abs(x)-mix(.016,.034,smooth(-.042,-.078,y)),.0036)*smooth(-.036,-.046,y)*smooth(-.084,-.07,y)+.2*gauss(y+.017+.12*abs(abs(x)-.032),.0035)*gauss(abs(x)-.033,.013)+.14*gauss(abs(y-.052)-.007,.0022)*gauss(x,.03));
        const tone=tint(skin,shade);
        tone.r=min(255,tone.r+14*gauss(abs(x)-.042,.016)*gauss(y+.03,.013)+age*16*gauss(x,.012)*gauss(y+.036,.012));
        if(traits.stubble){const k=traits.stubble*smooth(-.036,-.062,y+.5*max(0,.05-abs(x))*smooth(-.075,-.05,y))*smooth(-.7,.1,c)*(1-.8*gauss(x,.02)*gauss(y+.067,.008));tone.r*=1-k*.72;tone.g*=1-k*.6;tone.b*=1-k*.42;}
        if(traits.freckles&&gauss(y+.02,.012)*gauss(abs(x)-.024,.02)>.35&&sin(x*2100)*sin(y*1900)>.55){tone.r*=.8;tone.g*=.68;tone.b*=.6;}
        return [x,y,depth,tone];
    },skin);
    // Join the shaved temple continuously to the hairline behind the ear.
    // The boundary has its own ring so it cannot stair-step across the brow.
    if(traits.fade)b.sheet(56,10,(u,v)=>{
        const a=(u-.5)*TAU,c=cos(a);
        const edge=mix(-.052,.008,smooth(-.52,.04,c))+.056*smooth(.28,.78,c)
            -.011*gauss(a+.41,.22)+.004*sin(4*a);
        const y=mix(edge,.122,v),section=spline(rings,y),[width,z,back]=section;
        const x=width*sin(a),depth=c>0?front(x,y,section):mix(back,z,(1+c)*.5);
        return [x*1.018,y+.001,depth*1.017,tint(hair,1.3+.6*(1-v))];
    },hair);
    for(const k of [-1,1]){
        b.ball(k*.073*wide,-.007,-.001,.01,.026,.016,skin,10);
        b.ball(k*.08*wide,-.006,.003,.004,.016,.009,tint(skin,.6),8);
        b.tube([[k*.078,-.021,.009],[k*.083,-.006,.012],[k*.08,.009,.007],
            [k*.077,.013,-.006]],.0026,6,tint(skin,1.1));
        if(traits.stud)b.ball(k*.079,-.03,.002,.003,.003,.003,gilt,6);
    }
    const line=paint(0x26171b,K.skin,.05),crease=paint(0x693627,K.skin,.09);
    const upper=paint(traits.lips[0],K.skin,.12);
    const lower=paint(traits.lips[1],K.skin,.2);
    const ink=paint(0x170f14,K.skin,.03),brow=age>.8?tint(hair,.62):ink;
    const onFace=(x,y,lift,p)=>[x,y,front(x,y)+lift,p];
    const lids=[];
    for(const k of [-1,1]){
        // Brow ribbons taper at the temples. One raised arch for Mara.
        b.sheet(14,3,(u,v)=>{
            const x=k*(.012+.045*u),arch=1-abs(u-.64)*1.48;
            const y=.0125+traits.brow[0]*arch+(k===1?traits.brow[2]:0)
                +(v-.5)*traits.brow[1]*(.39+.61*sin(u*PI))*(1-.86*u*u);
            return onFace(x,y,.002+(.0015+.003*age)*sin(v*PI));
        },brow,true);
        const [centre,half,tilt]=traits.eye;
        // The eye is a convex almond embedded in the socket. Each lid follows
        // the surface of that same cornea, including during a blink.
        const eyePoint=(s,v,offset=0)=>{
            const x=k*(centre+s*half),aperture=max(0,1-s*s)**.77;
            const y=s*tilt+aperture*mix(-.0050,.0064,v)*(1-.16*age);
            return [x,y,front(x,y)+.0014+aperture*(.0038+.0009*sin(PI*v))+offset];
        };
        const white=paint(0xcdbfae,K.skin,.1);
        b.sheet(16,6,(u,v)=>eyePoint(2*u-1,v),white,true);
        const iris=paint(traits.iris,K.skin,.12);
        // Keep the pupil inside the lid contour even on an oblique view.
        for(const [radius,depth,p] of [[.0069,.00035,ink],[.0058,.00055,iris],[.0034,.00072,ink]]){
            b.sheet(12,2,(u,v)=>{
                const a=u*TAU,s=(sin(a)*radius*v-.0013)/half;
                return eyePoint(s,.57+cos(a)*v*radius/.0155,depth);
            },p,true);
        }
        b.ball(...eyePoint(-k*.16,.73,.001),.0011,.001,.0004,paint(0xffe6be,K.glow,.2,.9),6);
        for(const top of [true,false]){
            // Eyelid and lash vertices are contiguous in the head mesh.
            const start=b.pos.length;
            b.sheet(16,4,(u,v)=>{
                const s=u*2-1,q=eyePoint(s,top?1:0,.0007),edge=(top?1:-1)*.006*(1-s*s);
                const y=q[1]+v*edge;
                return [q[0],y,mix(q[2],front(q[0],y)+.0003,v),tint(skin,top?.72:.91)];
            },skin,true);
            b.sheet(16,2,(u,v)=>{
                const s=u*2-1,q=eyePoint(s,top?1:0,.0013);
                q[1]+=(v-.5)*(top?.0031:.0016)*(.35+.65*(1-s*s));
                return q;
            },top?ink:crease,true);
            const end=b.pos.length,open=new Float32Array(b.pos.slice(start,end));
            const delta=new Float32Array(open.length);
            for(let i=0;i<open.length;i+=3){
                const s=(abs(open[i])-centre)/half;
                const edge=eyePoint(s,top?1:0),shut=eyePoint(s,.29);
                const weight=1-smooth(.0019,.006,abs(open[i+1]-edge[1]));
                delta[i+1]=(shut[1]-edge[1])*weight;
                // Clear the iris and its highlight through the middle of the arc.
                delta[i+2]=(shut[2]-edge[2]+.0035)*sqrt(weight);
            }
            lids.push({start,open,delta});
        }
        // Underside of the nostril and a short alar crease.
        b.sheet(8,3,(u,v)=>{
            const x=k*(.004+.01*u),y=-.044+.0025*sin(PI*u)+.0036*(v-.5)*sin(PI*u);
            return onFace(x,y,.0018);
        },crease,true);
    }
    // Lips wrap around the muzzle. Both halves meet at the same seam.
    for(const part of [-1,1,0]){
        b.sheet(22,4,(u,v)=>{
            const s=u*2-1,x=s*traits.mouth[0],t=1-s*s;
            const seam=-.066+traits.mouth[1]*s*s+traits.mouth[2]*s-.0007*gauss(s,.15);
            const h=part>0?.005+.0025*gauss(abs(s)-.26,.16):.0066;
            const y=seam+t*(part?part*v*h:(v-.5)*.0024);
            return onFace(x,y,.00065+t*(part?.0025*(1-v)+.002*sin(PI*v):.00332));
        },part===0?line:part>0?upper:lower,true);
    }
    if(traits.beard){
        // One mass from sideburn to sideburn, then locks to break its edge.
        const point=(a,v,lift=0)=>{
            const s=abs(a),y0=mix(-.077,.004,smooth(.42,1.35,s)),low=mix(-.112-traits.beard*(1-.25*s*s),-.050,smooth(.5,1.65,s)),y=mix(y0,low,v),ys=max(y,-.080);
            const [w,z,back]=spline(rings,ys),x=sin(a)*w*(1.05-.34*smooth(-.095,-.150,y)),c=cos(a);
            return [x,y,(c>0?front(x,ys):mix(back,z,(1+c)*.5))+lift+.013*sin(PI*min(1,v*.75+.06))-.020*smooth(-.10,-.150,y)];
        };
        b.sheet(40,10,(u,v)=>{const a=mix(-1.7,1.7,u),q=point(a,v,.0018*sin(u*70)*v);q[3]=tint(hair,.72+.5*v+.16*sin(u*44+v*5));return q;},hair,true);
        for(let i=0;i<13;i++){const a=mix(-.95,.95,i/12),q=point(a,.72,.003),e=point(a,1);lock(b,[q,[mix(q[0],e[0],.6),mix(q[1],e[1],.7),mix(q[2],e[2],.4)+.004],[e[0]*.9,e[1]-.012-.006*(i%3),e[2]+.002]],.0082,tint(hair,i%2?1.25:.85),.6,.2);}
    }
    if(traits.beard||traits.moustache)for(const k of [-1,1])b.sheet(14,4,(u,v)=>{
        const x=k*u*(traits.beard?.036:.031),y=-.0525-.020*u*u+(v-.5)*.0125*(1-.55*u*u);
        return [x,y,front(x,y)+.001+.0062*sin(PI*v)*(1-.5*u),tint(hair,.8+.35*v)];
    },hair,true);
    return lids;
}
function goggles(b,shapes,metal=gilt,lens=paint(0x0b0f12,K.glass,.95,.2)){
    for(const [x,y,r,square] of shapes)b.at(x,y,.092,()=>{
        if(square){b.box(0,0,0,r*2.1,r*2,.03,metal,.006);b.box(0,0,.014,r*1.6,r*1.5,.012,lens,.004);for(const i of [-1,1])for(const j of [-1,1])b.ball(i*r*.88,j*r*.84,.016,.0035,.0035,.003,metal,6);}
        else b.at(0,0,0,()=>b.lathe(0,-.014,0,[[r*.92,0],[r*1.12,.008],[r*1.14,.024],[r*.98,.031],[r*.86,.027],[r*.84,.022,lens],[r*.5,.031,lens],[0,.034,lens]],18,metal),0,PI/2);
    },x*5.2,.02);
    b.tube([[-.012,.004,.108],[0,.009,.112],[.012,.004,.108]],.004,6,metal);
}
function lensPoint(k,u,v){
    const lower=-.006-.014*sin(PI*u)+.009*u;
    const upper=.005+.005*sin(PI*u)+.006*u;
    return [k*(.006+u*.061),mix(lower,upper,v),.112-.04*u*u];
}

function amberLenses(head){
    const glass=new Build(14);
    for(const k of [-1,1])glass.sheet(12,2,(u,v)=>lensPoint(k,u,v),gilt);
    glass.mesh(new THREE.MeshBasicMaterial({
        color:0xd7790c,transparent:true,opacity:.24,depthWrite:false,side:THREE.DoubleSide,
        forceSinglePass:true
    }),head);
}

const BUILDERS={
    'mara-vek'(b,skin){
        const hair=paint(0x151a26,K.hair,.3),glint=paint(0x2a364d,K.hair,.42),r=random(41);
        const lids=buildFace(b,'mara-vek',skin,hair);
        // Fill the swept fringe right down to the brow on the long side.
        for(let i=0;i<9;i++){
            const t=i/8;
            lock(b,[[.038,.085,.071-t*.028],[.003,.100,.089-t*.018],[-.025,.072-t*.023,.098],
                [-.061,.044-t*.045,.080],[-.081,-.014-t*.068,.060]],.014,i%4===2?glint:hair,.55,.5);
        }
        // Temple shadow and a full sweep over one ear, tapering at the collar.
        b.sheet(26,16,(u,v)=>{
            const a=mix(-2.87,-.84,u),fall=.160+.025*sin(u*PI),h=mix(.071,-fall,v);
            const w=.086+.016*sin(v*PI)+.008*u+.002*sin(u*40+v*4);
            return [sin(a)*w,h,cos(a)*(.111+.014*v)-.006,tint(hair,1+.35*sin(u*34+v*3))];
        },hair,true);
        // Amber half-rims follow the cheeks.
        for(const k of [-1,1]){
            const rim=[];
            for(let i=0;i<=12;i++){
                const v=i/12;
                rim.push(lensPoint(k,v,0));
            }
            b.tube(rim,.0016,5,paint(0x86441b,K.skin,.12));
            b.tube(Array.from({length:13},(_,i)=>lensPoint(k,i/12,1)),.0009,4,dark);
            b.rod(rim.at(-1),lensPoint(k,1,1),.002,dark,5);
            b.rod(rim.at(-1),[k*.081,.006,-.009],.0032,dark,5);
        }
        b.rod([-.009,-.006,.112],[.009,-.006,.112],.0016,paint(0x965328,K.skin,.12),5);
        // Two loose layers. The upper one lifts at the parting and catches light.
        for(let i=0;i<34;i++){
            const t=(i%17)/16,layer=i<17?0:1,z0=mix(.084,-.087,t),o=()=>r(-.005,.005),lift=.018+layer*.012;
            const fall=mix(-.176,-.140,t)+r(-.022,.014),z1=mix(.064,-.088,t);
            lock(b,[[.032+o(),.110-.35*max(0,abs(z0)-.05)+layer*.005,z0*.86],[-.018+o(),.126+lift-.28*max(0,abs(z0)-.045),z0+o()+.004],[-.068+o(),.080+lift*.5,mix(.078,-.086,t)+o()],[-.098-layer*.007+o(),.012,mix(.058,-.09,t)+o()],[-.101-layer*.008+o(),-.062,z1+o()],[-.092+r(-.016,.012)+.008*(t<.3),fall,z1+.014+o()]],.0172+r(0,.004),(i+layer)%4===1?glint:hair,.36,.55);
        }
        for(let i=0;i<4;i++)lock(b,[[.03,.110,.066],[-.004-i*.006,.120,.086],[-.040-i*.008,.088,.098],[-.067-i*.004,.036,.088],[-.079,-.03+i*.012,.071]],.0085,i%2?glint:hair,.4);
        return lids;
    },
    'rin-vek'(b,skin){
        const hair=paint(0x161b26,K.hair,.25),glint=paint(0x2b3850,K.hair,.4),r=random(77);
        const lids=buildFace(b,'rin-vek',skin,hair);
        b.sheet(20,10,(u,v)=>{const a=u*TAU,e=mix(.46,1,v),c=cos(e*PI/2),q=skull(sin(a)*c,sin(e*PI/2),cos(a)*c);return [q[0]*1.05,q[1]*1.07,q[2]*1.03];},hair,false,1);
        // A short undercut with real height. Tips lift off the crown and fall
        // to one side, so the outline stays broken at the room's pixel scale.
        for(let i=0;i<26;i++){
            const t=i/25,z=mix(.074,-.080,t),h=.136-.040*t*t+r(-.006,.007);
            lock(b,[[.066,.046,z*.76],[.064,h-.040,z*.86],[.026,h-.004,z+.004],
                [-.036,h-.004,z+.006],[-.080,.082-t*.03+r(-.008,.010),z*.92],[-.090-r(0,.008),.028-t*.043,z*.82]],
                .0165+r(0,.004),i%3===1?glint:hair,.5,.34);
        }
        for(let i=0;i<12;i++){const z=mix(.075,-.085,i/11),x=.045-(i*7%12)*.0085;lock(b,[[x+.012,.104,z],[x-.006,.134-.03*(i/11)**2,z+.004],[x-.034,.150+r(-.008,.006)-.034*(i/11),z+.012]],.0105,i%3?hair:glint,.6,.1);}
        for(let i=0;i<17;i++){
            const t=i/16,x=.058-t*.025,fall=.034+.015*sin(t*9)+r(-.012,.012);
            lock(b,[[x,.063,.05],[x-.018,.103+t*.012,.076],[x-.052,.106-.033*t,.092],
                [x-.076,.074-.025*t,.102-t*.026],[x-.088-t*.021,fall,.094-t*.034]],
                .008+r(.002,.006),i%4===1?glint:hair,.77,.3);
        }
        return lids;
    },
    crew(b){
        const cream=paint(0xd2c6a4,K.metal,.34,0,0,.7),olive=paint(0x62683f,K.metal,.3,0,0,.7),mask=cloth(0xb2aca0,.12),hair=paint(0xc2431a,K.hair,.5),hair2=paint(0xe4692f,K.hair,.55),rimp=hide(0x33342a);
        headMesh(b,([x,y,z])=>tint(mask,1-.16*gauss(y+.055,.006)*smooth(.0,.05,z)-.22*smooth(-.07,-.11,y)),{jaw:.02},.045,-1,.4);
        // Close-fitting flight helmet: cream stripe over olive, cut high behind the jaw.
        const shell=(a,e,l)=>{const c=cos(e*PI/2),q=skull(sin(a)*c,sin(e*PI/2),cos(a)*c);return [q[0]*l*1.05,q[1]*(l-.045)+.004,q[2]*l*.99-.006];};
        const edge=a=>{const c=cos(a);return c>.2?.16:mix(-.42,.16,smooth(-.15,.2,c));};
        b.sheet(48,20,(u,v)=>{const a=(u-.5)*TAU,q=shell(a,mix(edge(a),1,v),1.15);q[3]=abs(q[0])<.034?cream:q[2]<-.052&&q[1]>.0?cream:olive;return q;},cream,false,2);
        b.tube(Array.from({length:41},(_,i)=>{const a=(i/40-.5)*TAU;return shell(a,edge(a),1.155);}),.0062,6,rimp);
        for(const k of [-1,1])b.tube(Array.from({length:14},(_,i)=>{const e=mix(.18,1.78,i/13),n=e>1?2-e:e,q=shell(e>1?PI:0,n,1.158);return [k*.036,q[1]-.002,q[2]];}),.003,4,rimp);
        // Visor wraps from temple to temple.
        b.sheet(26,8,(u,v)=>{const a=mix(-1.24,1.24,u),r=.099+.010*sin(v*PI);return [sin(a)*r*.96,mix(-.032,.040,v),cos(a)*r*1.12+.004];},paint(0x1f8f58,K.glass,.95,.95),true,1);
        for(const y of [-.034,.042])b.tube(Array.from({length:17},(_,i)=>{const a=mix(-1.28,1.28,i/16);return [sin(a)*.099,y,cos(a)*.113+.004];}),.0055,6,rimp);
        for(const k of [1,-1])b.at(k*.088,-.006,-.008,()=>b.lathe(0,0,0,[[.034,-.012],[.038,.004],[.032,.014],[.025,.016],[.023,.01,dark],[.012,.012],[.009,.02,gilt],[0,.021,gilt]],16,olive),k*PI/2,0,0);
        b.lathe(0,-.185,-.010,[[.066,0],[.063,.03],[.059,.05],[.057,.085]],18,tint(mask,.85));
        // Three-strand braid over the right shoulder.
        for(let k=0;k<3;k++){
            const pts=[];for(let i=0;i<=44;i++){const t=i/44,f=t*TAU*3.6+k*TAU/3,w=.021*(1-.45*t)*smooth(0,.05,t);pts.push([-.05-.056*smooth(0,.4,t)+sin(f)*w,.0-.42*t,-.080+.226*smooth(.10,.60,t)+sin(f*2)*w*.62]);}
            b.tube(pts,.015,7,k===1?hair2:hair,[.014,.021,.020,.0185,.016,.012]);
        }
        b.ball(-.106,-.425,.146,.015,.013,.015,dark,8);for(let i=0;i<5;i++)lock(b,[[-.106,-.43,.146],[-.110+i*.004,-.46,.151],[-.116+i*.006,-.505-i%2*.014,.150]],.0095,i%2?hair:hair2,.8);
    },
    'stock-traffic'(b,skin,{masked}={}){
        const cap=hide(masked?0x6a4b30:0x553522,.35,.7),mask=cloth(0x646a48,.2),metal=paint(0x8b8d88,K.brass,.5,0,0,.6),hair=paint(0x5e3219,K.hair,.4),fair=paint(0x8a4a24,K.hair,.45),seam=hide(0x8e6c49);
        const lids=masked?undefined:buildFace(b,'stock-traffic',skin,hair);
        if(masked)headMesh(b,()=>hide(0x3a2d22,.3),{jaw:.018},.02,-1,.5);
        // Leather flying cap with ear flaps, cut back from the face.
        const g=(a,v,l)=>{const c0=cos(a),e=mix(c0>.45?.42:mix(-.70,.42,smooth(-.05,.45,c0)),1,v),c=cos(e*PI/2),q=skull(sin(a)*c,sin(e*PI/2),cos(a)*c);return [q[0]*l*1.03,q[1]*l*.985,q[2]*l];};
        b.sheet(46,20,(u,v)=>{const a=(u-.5)*TAU,q=g(a,v,1.10);q[3]=tint(cap,.86+.28*v);return q;},cap,true,2);
        b.tube(Array.from({length:45},(_,i)=>g((i/44-.5)*TAU,0,1.105)),.0062,6,masked?tint(cap,.6):hide(0xb09a78,.2));
        for(const a of [-.45,0,.45])b.tube(Array.from({length:12},(_,i)=>{const e=mix(.72,2.5,i/11),m=hypot(1,sin(a)),q=skull(sin(a)/m,sin(e)/m,cos(e)/m);return [q[0]*1.135,q[1]*1.09,q[2]*1.105];}),.0035,5,seam);
        const up=masked?0:.070,back=masked?0:-.004;
        b.at(0,up,back,()=>goggles(b,[[-.035,.006,.030],[.035,.006,.030]]),0,masked?0:-.32);
        b.tube(Array.from({length:21},(_,i)=>{const a=mix(.62,TAU-.62,i/20);return [sin(a)*.090,(masked?.008:mix(.078,.030,smooth(.5,-1,cos(a)))),cos(a)*.108-.002];}),.011,6,hide(0x9a6a3e),undefined,.45);
        const respirator=()=>{
            b.lathe(0,0,0,[[.044,-.05],[.047,-.02],[.036,.02],[.026,.034],[0,.036]],12,mask);b.box(0,-.012,.044,.034,.052,.02,metal,.006);for(let i=0;i<4;i++)b.box(0,-.029+i*.0115,.0545,.022,.005,.004,dark,.001);
            for(const k of [1,-1])b.at(k*.05,-.010,-.003,()=>b.lathe(0,0,0,[[.018,-.014],[.024,-.006],[.025,.018],[.02,.024],[.017,.022,dark],[0,.024,dark]],14,metal),k*.85,PI/2);
        };
        if(masked)b.at(0,-.062,.088,respirator);
        else{
            // Off duty: goggles up, and hair escapes the cap.
            const r=random(5);
            for(let i=0;i<8;i++){const x=mix(.052,-.040,i/7);lock(b,[[x*.7+.012,.086,.070],[x*.95,.074,.097],[x-.022-.01*(i/7),.050-.014*(i/7)+r(-.004,.004),.102-.02*(i/7)]],.0110,i%3?hair:fair,.55,.35);}
            for(const k of [-1,1])for(let i=0;i<5;i++)lock(b,[[k*.072,.03-i*.004,.040-i*.014],[k*.084,-.03,.040-i*.016],[k*(.080+r(-.006,.008)),-.098-i*.008+r(-.012,.01),.036-i*.015]],.0095,i%2?fair:hair,.5,.4);
        }
        return lids;
    },
    'lane-patron'(b){
        const hood=cloth(0x73744a,.14),mask=cloth(0x35343c,.12),grey=paint(0xbdbcb6,K.hair,.4),r=random(9);
        headMesh(b,([x,y,z])=>tint(mask,1+.18*pleat(y*90+abs(x)*30)*smooth(.02,.06,z)),{jaw:.016},.03,-1,.35);headMesh(b,()=>paint(0x9a6446,K.skin,.25),{},0,-.2,.6);
        // The hood stands off the brow, comes to a soft point behind and slumps on the neck.
        const g=(u,v,l=0)=>{const a=mix(.80,TAU-.80,u),e=mix(-1.25,1,v),c=cos(max(-.75,e)*PI/2),s=sin(e*PI/2),drop=smooth(-.35,-1.25,e),bk=max(0,-cos(a)),fold=pleat(a*3.1+v*5)*.0055*(.4+drop+bk);
            const R=.114+.04*drop+fold+l;return [sin(a)*c*R*(1+drop*.55),(e>-.75?s*.144:-.13-.09*(-.75-e)*2)+.004+.020*bk*smooth(.25,.9,e)*smooth(1.05,.8,e),cos(a)*c*R*1.18-.012+.01*drop-.030*bk*smooth(-.1,.7,e)*smooth(1.0,.75,e),tint(hood,(1+22*fold)*(1-.25*drop))];};
        b.sheet(44,26,g,hood,true,2);
        b.tube(Array.from({length:19},(_,i)=>{const e=mix(-1,1,i/18)*1.62;return [sin(e)*.085,.016+cos(e)*.118,.056+.034*cos(e)];}),.0125,7,tint(hood,1.25));
        b.tube(Array.from({length:25},(_,i)=>{const a=mix(.0,TAU,i/24);return [sin(a)*.114,.066+.012*cos(a),cos(a)*.130-.012+(cos(a)<0?.022*cos(a):0)];}),.012,6,hide(0x8a5e36),undefined,.4);
        b.at(-.052,.076,.110,()=>{b.box(0,0,0,.036,.032,.007,steel,.002);b.box(0,0,.003,.022,.018,.007,dark,.001);},-.45);
        goggles(b,[[-.034,.002,.03,true],[.037,-.002,.027]],gilt,paint(0x2a2417,K.glass,.95,.6));
        for(let i=0;i<9;i++)lock(b,[[.02+r(0,.045),.07,.09],[.045+r(0,.03),.05,.112],[.06+r(0,.03),.016+r(-.02,.02),.104+r(-.01,.01)]],.0065,grey,.5);
        b.lathe(0,-.21,-.004,[[.105,0],[.098,.03],[.086,.05],[.09,.07],[.074,.1],[.07,.13]],20,mask);
    },
    drifter(b,skin){
        const felt=hide(0x6b4a30,.28,.6),hair=paint(0x8d857a,K.hair,.3),lids=buildFace(b,'drifter',skin,hair);
        for(const k of [-1,1])for(let i=0;i<5;i++)lock(b,[[k*.066,.05,.026-i*.024],[k*.082,.0,.016-i*.024],[k*.080,-.062-i*.010,.002-i*.022]],.014,tint(hair,i%2?1.2:.8),.5,.45);
        b.sheet(20,8,(u,v)=>{const a=mix(1.7,TAU-1.7,u);return [sin(a)*.081,mix(.05,-.095,v),cos(a)*.103+.004*sin(u*40),tint(hair,.75+.25*sin(u*38))];},hair,true);
        b.at(0,.056,-.004,()=>{
            b.sheet(44,8,(u,v)=>{const a=u*TAU,R=mix(.082,.172,v),roll=.056*abs(sin(a))**3*v*v-.022*abs(cos(a))*v;return [sin(a)*R*.92,roll,cos(a)*R*1.1,tint(felt,1.2-.35*v)];},felt,true,3);
            b.tube(Array.from({length:45},(_,i)=>{const a=i/44*TAU;return [sin(a)*.158,.056*abs(sin(a))**3-.022*abs(cos(a)),cos(a)*.189];}),.0048,5,tint(felt,.62));
            b.sheet(32,14,(u,v)=>{const a=u*TAU,R=.087*(1-.17*v)*(v>.8?sqrt(max(0,1-((v-.8)/.2)**2)):1),dent=.034*gauss(sin(a)*R,.02)*smooth(.72,1,v),pinch=1-.10*gauss(abs(a>PI?a-TAU:a)-.5,.22)*smooth(.4,.9,v);return [sin(a)*R*.95*pinch,min(.118,v*.137)-dent,cos(a)*R*1.18*pinch,tint(felt,.85+.3*v)];},felt,false,2);
            b.lathe(0,.004,0,[[.085,0],[.089,.006],[.087,.026]],24,hide(0x2c1d14,.5));b.box(.086,.018,.012,.008,.022,.022,gilt,.002);
        },0,-.085);
        return lids;
    },
    docker(b,skin,{bare}={}){
        const hair=paint(bare?0x17151a:0x3a261b,K.hair,.24),lids=buildFace(b,'docker',skin,hair);
        const shell=paint(0xe2922c,K.metal,.4,0,0,.5),seal=hide(0x1d2634,.24);
        // Cropped hair, visible under the cap or on its own.
        b.sheet(40,12,(u,v)=>{const a=(u-.5)*TAU,c=cos(a),e=mix(c>.3?.50:mix(-.30,.50,smooth(-.1,.3,c)),1,v),k=cos(e*PI/2),q=skull(sin(a)*k,sin(e*PI/2),cos(a)*k),l=1.045+.03*smooth(0,.4,v);return [q[0]*l,q[1]*l,q[2]*l,tint(hair,.8+.5*v)];},hair,true);
        for(const k of [-1,1])b.sheet(4,5,(u,v)=>[k*(.0755-.002*v),mix(.04,-.030,v),mix(.034,.012,u)-.006*v],hair,true);
        const cups=()=>{for(const k of [-1,1]){
            b.box(k*.090,-.003,-.006,.034,.078,.058,seal,.012);
            b.box(k*.107,-.006,-.006,.017,.056,.046,bare?steel:shell,.008);
            b.box(k*.118,-.004,-.003,.006,.009,.025,steel);
        }
        b.tube([[.108,-.02,.01],[.101,-.05,.074],[.054,-.062,.107]],.005,6,dark);
        b.box(.046,-.062,.107,.032,.016,.013,dark,.004);};
        cups();
        if(bare){b.tube(Array.from({length:17},(_,i)=>{const e=mix(-1.5,1.5,i/16);return [sin(e)*.098,.018+cos(e)*.118,-.006];}),.008,6,seal);return lids;}
        // Bump cap with a short peak. The smoked shield is parked on the crown.
        b.lathe(0,.045,-.009,[[.083,0],[.098,.008],[.101,.024],[.097,.050],[.085,.076],
            [.063,.096],[.034,.107],[0,.110]],20,shell);
        b.lathe(0,.046,-.009,[[.097,0],[.1005,.010],[.097,.017]],20,seal);
        b.sheet(18,3,(u,v)=>{const a=mix(-1.05,1.05,u),R=.094+.036*v*cos(a*1.2);return [sin(a)*R,.052-.008*v,cos(a)*R*1.06-.006];},shell,true);
        for(const k of [-1,1])b.box(k*.023,.152,-.008,.014,.010,.085,tint(shell,.7),.004);
        b.sheet(22,5,(u,v)=>{
            const a=(u-.5)*2.6;
            return [sin(a)*(.106-.010*v),.088+v*.036,cos(a)*(.122-.020*v)-.004];
        },paint(0x24485a,K.metal,.5),true);
        b.box(0,.076,.114,.050,.026,.018,dark,.005);
        b.box(0,.077,.125,.034,.014,.006,paint(0xa6ecff,K.glow,.5,1.5));
        return lids;
    }
};

const LOOKS={
    'mara-vek':{skin:paint(0xb0693f,K.skin,.18),pant:cloth(0x3a3f4e),boot:hide(0x3b2c24),coat:cloth(0x353b4d,.2),frame:{sex:'f',bust:.024},sleeve:0x353b4d,at:.158,bulk:.86,hands:.93,spine:{tilt:.02}},
    'rin-vek':{skin:paint(0xb56d44,K.skin,.18),pant:cloth(0x5f4d3b),boot:hide(0x4d3526),girth:.93,coat:cloth(0x2c4d80,.22),frame:{sex:'f',wide:1.05,bust:.017},sleeve:0x2a4876,at:.166,bulk:.90,hands:.95,pocket:true,strapped:-1,lace:true},
    crew:{skin:paint(0xc08a68,K.skin,.3),pant:cloth(0x424d61),boot:hide(0x5b412c),girth:.95,coat:cloth(0x74767a,.16),frame:{sex:'f',bust:.022,wide:1.02},sleeve:0x7a7c80,glove:hide(0x5a4631),at:.160,bulk:.88,hands:.93,pocket:true,pad:hide(0x43402f)},
    'stock-traffic':{skin:paint(0xc48259,K.skin,.2),pant:cloth(0x57563f),boot:hide(0x5a3f2c),coat:hide(0x70502f,.3,.7),frame:{sex:'f',wide:1.10,deep:1.10,bust:.018},sleeve:0x6a4a2c,skirt:{hem:.46,open:.55},glove:hide(0x8a6240),tipless:true,at:.172,pad:hide(0x3d3628)},
    'lane-patron':{skin:hide(0x2b241f),pant:cloth(0x45474f),boot:hide(0x4a382a),coat:cloth(0x5c6251,.15),frame:{wide:.95,deep:.95},sleeve:0x5c6251,skirt:{hem:.34,open:.4},glove:hide(0x6a4c31),at:.170,bulk:.94},
    drifter:{skin:paint(0xa8674a,K.skin,.3),pant:cloth(0x3c465c),boot:hide(0x6a4226),coat:hide(0x7c5230,.35,.7),frame:{wide:1.06,belly:.042},sleeve:0x77502f,skirt:{hem:.34,open:.75,flare:1.1},at:.188,bulk:1.05,hands:1.06,girth:1.06},
    docker:{skin:paint(0xaa6c49,K.skin,.3),pant:cloth(0x3f506a),boot:hide(0x6b4e30),coat:cloth(0x46597a,.15),vest:cloth(0xd9731c,.2),frame:{wide:1.04,belly:.014},sleeve:0x46597a,glove:hide(0x9a7038),at:.186,bulk:1.02,hands:1.04,pocket:true,pad:hide(0x2f3340)}
};
function dress(b,id,l){
    const f=chest(l.frame),webbing=cloth(0x6a7048,.15),leather=hide(0x6a4428,.45),bare=id==='mara-vek'||id==='rin-vek'||id==='drifter'||id==='docker'||id==='stock-traffic'&&!l.masked;
    const shirt={'mara-vek':cloth(0x2a2d38),'rin-vek':cloth(0x3b4250),crew:cloth(0x6e7446),drifter:cloth(0x46505f),'stock-traffic':cloth(0x8b8466),docker:cloth(0x2b313d)}[id]??l.coat;
    const scoop=id==='rin-vek'?1.368:id==='mara-vek'?1.42:id==='docker'||id==='stock-traffic'?1.43:9;
    // Only the part inside an open jacket and the yoke under the collar show.
    for(const [nu,nv,lo,hi,wide] of [[24,30,id==='drifter'?.915:.95,1.40,1.2],[44,8,1.40,1.5,PI]])b.sheet(nu,nv,(u,v)=>{const a=(mix(-wide,wide,u)+TAU)%TAU,y=mix(lo,hi,v),q=f(a,y,0),k=min(a,TAU-a);const d=drape(a,y);q[3]=y>scoop+.085*min(1,(k/.75)**2)?l.skin:tint(shirt,(1+.14*d)*tuck(a,y));return q;},shirt,false,3);
    // Neck: a column leaning into the skull, tendons and collar bones on bare throats.
    const male=l.frame.sex!=='f',nr=male?.064:.0535;
    // The tendons run from behind the ears to the pit of the throat, raised out of the column itself.
    b.sheet(30,8,(u,v)=>{
        const a=u*TAU,c=cos(a),t=bare?gauss(min(a,TAU-a)-mix(.30,1.55,v),.17)*sin(PI*min(1,.18+v)):0,r=nr*(1+.20*(1-v)**3)+.0045*t;
        return [sin(a)*r,mix(1.44,1.575,v),c*r*1.02+mix(-.014,.004,v),bare?tint(l.skin,(c>0?1-.38*smooth(.35,1,v):.9)*(1+.07*t)):black];
    },l.skin,false,1);
    if(id==='rin-vek')for(const k of [-1,1])b.tube([[k*.018,1.426,.0705],[k*.060,1.435,.0625],[k*.110,1.440,.0305]],.0072,6,tint(l.skin,1.03),[.005,.0072,.004],.6,3);
    band(b,f,.955,1.0,.022,leather);buckle(b,f,0,.978,.062,.042,id==='crew'||id==='stock-traffic'?steel:gilt);
    if(id==='mara-vek'){
        jacket(b,f,{body:l.coat,yoke:tint(l.coat,1.22),open:y=>.035+.50*smooth(1.27,1.45,y),hem:.86,collar:{h:.069,flare:.045,gap:.70,paint:cloth(0x434a5f,.22)},lapel:.36,lapelPaint:cloth(0x49516a,.22)});
        epaulet(b,hide(0x4a5166,.4),gilt);harness(b,f,hide(0x24242c,.45),.72,gilt);
        for(const k of [1,-1]){
            const a=k>0?.42:TAU-.42;b.sheet(8,4,(u,v)=>{const y=mix(1.235,1.165,v);return f(a+(u-.5)*.5,y+(.012*(abs(u-.5)<.25?-v:0)),.03);},cloth(0x444b60,.2),true,1);
            const e=[];for(let i=0;i<=8;i++)e.push(f(a+(i/8-.5)*.5,1.165,.033));b.tube(e,.0038,5,gilt);
        }
    }else if(id==='rin-vek'){
        jacket(b,f,{body:l.coat,yoke:cloth(0x35598f,.22),open:y=>.42+.34*smooth(1.0,1.36,y)-.05*smooth(1.38,1.45,y),hem:.85,flare:.024,collar:{h:.074,flare:.050,gap:.84,paint:cloth(0x39598c,.24)},lapel:.46,lapelPaint:cloth(0x41649a,.24)});
        epaulet(b,hide(0x3b557c,.4),gilt);
        // A heavy leather utility sling with a metal catch and enamel pin.
        strap(b,Array.from({length:18},(_,i)=>{
            const t=i/17;return out(f,mix(-.94,-.68,t),1.01+t*.43,.044);
        }),.038,.009,hide(0x33261f));
        b.at(...f(-.76,1.30,.053),()=>{
            b.box(0,0,0,.05,.052,.011,steel,.004);
            b.box(0,0,.006,.028,.032,.006,dark,.002);
        },-.56);
        b.at(...f(.84,1.32,.047),()=>b.box(0,0,0,.046,.017,.008,gilt,.003),.58);
        for(const k of [1,-1]){const a=k>0?1.16:TAU-1.16;b.sheet(8,6,(u,v)=>f(a+(u-.5)*.42,mix(1.255,1.13,v),.028),cloth(0x34558a,.2),true,1);const e=[];for(let i=0;i<=8;i++)e.push(f(a+(i/8-.5)*.42,1.225-.012*(1-abs(i-4)/4),.034));b.tube(e,.0034,5,gilt);const [q]=out(f,a,1.215,.036);b.ball(...q,.007,.007,.006,gilt,6);}
        // Stitching on the ribbed undershirt.
        for(const y of [1.207,1.221,1.235])band(b,f,y,y+.005,.002,cloth(0x4a5262),-.52,.52,12,1);
        b.tube(Array.from({length:15},(_,i)=>{const k=mix(-.74,.74,i/14);return f(k<0?k+TAU:k,1.366+.085*(k/.75)**2,.003);}),.005,5,cloth(0x2b303b));
        // Triangle pendant.
        for(const k of [1,-1])b.tube([[k*.055,1.47,.02],[k*.046,1.42,.082],[k*.022,1.36,.112],[0,1.318,.128]],.0022,5,gilt,undefined,1,5);
        for(let i=0;i<3;i++){const a=i*TAU/3+PI/2,c=a+TAU/3;b.rod([cos(-a)*.017,1.302+sin(-a)*.017,.133],[cos(-c)*.017,1.302+sin(-c)*.017,.133],.0028,gilt,5);}
    }else if(id==='crew'){
        jacket(b,f,{body:l.coat,yoke:cloth(0x908c80,.16),trim:null,open:y=>.56+.16*smooth(1.1,1.4,y),hem:.845,flare:.030,collar:{h:.07,flare:.050,gap:.95,paint:cloth(0x6b7244,.18)}});
        for(const k of [1,-1])b.sheet(8,12,(u,v)=>{const y=mix(.98,1.40,v),a=k*mix(.10,.62,u);return f(a<0?a+TAU:a,y,.013);},cloth(0x7c8450,.18),true,2);
        harness(b,f,hide(0x7b5a34,.35),.6);b.at(...f(0,1.12,.028),()=>{b.box(0,0,0,.075,.055,.018,steel,.006);b.box(0,0,.009,.04,.03,.008,dark,.003);});
        for(const k of [1,-1])strap(b,Array.from({length:7},(_,i)=>out(f,(k>0?mix(.1,.6,i/6):TAU-mix(.1,.6,i/6)),1.12,.022)),.03,.006,hide(0x7b5a34,.35));
        // Slung document case and its strap across the back.
        strap(b,Array.from({length:16},(_,i)=>{const t=i/15,a=mix(1.55,PI+1.0,t);return out(f,a,mix(.99,1.42,t),.030);}),.026,.007,hide(0x4e3622));
        b.at(.205,.905,-.02,()=>{b.box(0,0,0,.075,.19,.24,hide(0x7a5532,.4),.018);b.box(.036,.045,0,.012,.10,.245,hide(0x8d6840,.4),.006);b.box(.045,-.008,0,.008,.03,.034,gilt,.003);},0,0,.10);
    }else if(id==='stock-traffic'){
        jacket(b,f,{body:l.coat,yoke:tint(l.coat,1.25),trim:null,open:()=>l.masked?.05:.30,hem:.82,lift:.022});harness(b,f,webbing,.5);
        const red=cloth(0xb8432a,.14,.6);
        b.sheet(34,12,(u,v)=>{const a=u*TAU,w=v*TAU,R=.090+.006*sin(a*5),d=pleat(w*1+a*2.5),r=.034+.006*sin(a*3+1)+.004*d;return [sin(a)*(R+cos(w)*r)*1.1,1.468+sin(w)*r*1.05+.008*cos(a+2.4)-.006*max(0,cos(a)),cos(a)*(R+cos(w)*r)+.004,tint(red,(1+.24*d)*(.86+.2*sin(w)))];},red,false,4);
        b.sheet(16,14,(u,v)=>{const w=mix(-1,1,u)*(1-v*.95),y=mix(1.460,1.225,v)+.012*w*w,d=pleat(u*11+v*2.5);const q=f(0,min(1.40,y),.046+.007*d*(1-v)-.012*v);q[0]=w*.118;q[1]=y;q[2]-=w*w*.055+.03*smooth(1.40,1.46,y);q[3]=tint(red,1+.26*d);return q;},red,true,3);
        const plate=paint(0x9a9a94,K.brass,.48,0,0,.8);
        // Riveted shoulder plates, strapped over the coat.
        for(const k of [1,-1])b.at(k*.158,1.374,-.004,()=>{
            for(let n=0;n<3;n++)b.sheet(14,5,(u,v)=>{const a=mix(-1.25,1.25,u),e=mix(1.45-n*.42,.88-n*.42,v),R=.092+n*.005;return [k*cos(e)*cos(a*.8)*R*1.04,sin(e)*R*.92,sin(a)*R*1.06*cos(e*.45),tint(plate,(1.12-n*.14)*(v>.8?.7:1))];},plate,true,1);
            for(const z of [-.055,.055])b.ball(k*.04,.066,z,.007,.006,.007,gilt,6);
        });
        if(!l.masked)b.at(-.150,.905,.085,()=>{b.lathe(0,-.05,0,[[.034,0],[.040,.012],[.036,.05],[.022,.075],[0,.078]],12,cloth(0x646a48,.2));for(const k of [-1,1])b.at(k*.032,-.012,.018,()=>b.lathe(0,0,0,[[.016,-.01],[.021,0],[.020,.018],[0,.020]],12,plate),k*.8,PI/2);},-.5);
        // Freight company roundel across the shoulder blades, and a back strap.
        const cream=paint(0xd6c49a,K.cloth,.1);
        for(const [r0,r1] of [[.060,.074],[.0,.020]])b.sheet(28,2,(u,v)=>{const a=u*TAU,R=mix(r0,r1,v);return f(PI+sin(a)*R*6.2,1.235+cos(a)*R,.0305);},cream,true,1);
        for(let i=0;i<4;i++){const a=i*TAU/4+PI/4;b.tube([.022,.040,.060].map(R=>f(PI+sin(a)*R*6.2,1.235+cos(a)*R,.032)),.0062,4,cream);}
        strap(b,Array.from({length:14},(_,i)=>out(f,mix(1.6,TAU-1.6,i/13),1.065,.030)),.034,.007,leather);
    }else if(id==='lane-patron'){
        jacket(b,f,{body:l.coat,trim:null,open:()=>.03,hem:.82,lift:.02});strap(b,Array.from({length:18},(_,i)=>{const t=i/17;return out(f,mix(-1.0,.7,t),mix(1.01,1.36,t),.024);}),.036,.008,hide(0x8a6238,.4,.8));buckle(b,f,TAU-.35,1.135,.05,.044);
        // The hood runs into a short mantle with heavy folds and a worn hem.
        const wool=cloth(0x73744a,.14),cape=(a,v)=>{const c=cos(a),r=mix(.082,.212,v**.75),d=pleat(a*5+.6*sin(a*3))*v;return [sin(a)*(r*1.10+.006*d),mix(1.490,1.275-.060*max(0,c),v**1.5)-.012*max(0,sin(a*4))*v,c*(r*(c>0?.90:.82)+.010*d)-.008,tint(wool,(1+.26*d)*(1.06-.16*v))];};
        b.sheet(54,10,(u,v)=>cape(u*TAU,v),wool,true,3);
        b.tube(Array.from({length:55},(_,i)=>cape(i/54*TAU,1)),.0055,5,cloth(0xa08a55,.14));
        // Bedroll low on the back.
        b.at(0,1.02,-.165,()=>{b.lathe(0,-.17,0,[[0,0],[.052,.004],[.058,.02],[.058,.32],[.052,.336],[0,.34]],14,cloth(0x7c4a33,.12));for(const y of [-.10,.08])b.lathe(0,y,0,[[.058,0],[.063,.004],[.063,.022],[.058,.026]],14,leather);},0,0,PI/2);
    }else if(id==='drifter'){
        // Duster over a buttoned waistcoat and a knotted neckerchief.
        jacket(b,f,{body:l.coat,yoke:tint(l.coat,1.2),trim:null,open:y=>.62+.18*smooth(1.0,1.35,y)-.18*smooth(1.36,1.45,y),hem:.86,lift:.026,collar:{h:.060,flare:.045,gap:.85,paint:hide(0x8f6340,.35)},lapel:.40,lapelPaint:hide(0x8f6340,.35)});
        const cream=cloth(0xc2ae86,.1);
        b.sheet(10,8,(u,v)=>{const y=mix(1.30,1.47,v),w=mix(.10,.52,v),a=mix(-w,w,u),q=f(a<0?a+TAU:a,y,.006);q[3]=tint(cream,abs(u*8%1-.5)<.16?.72:1);return q;},cream,true,2);
        for(let i=0;i<5;i++){const [q]=out(f,0,1.03+i*.058,.006);b.ball(...q,.008,.008,.006,gilt,6);}
        b.tube([f(.10,1.10,.008),f(.30,1.075,.014),f(.5,1.10,.012)],.0035,5,gilt,undefined,1,4);
        const red=cloth(0xa33a28,.14);
        b.sheet(30,8,(u,v)=>{const a=u*TAU,w=v*TAU,R=.083,r=.024+.004*sin(a*4);return [sin(a)*(R+cos(w)*r)*1.04,1.462+sin(w)*r-.016*max(0,cos(a)),cos(a)*(R+cos(w)*r)+.002,tint(red,1+.3*pleat(a*3+w))];},red,false,3);
        for(const k of [-1,1])b.sheet(5,6,(u,v)=>[k*(.006+.040*v)+(u-.5)*.040*(.4+v),1.432-.085*v,.118+.012*sin(u*7)-.006*v,tint(red,1+.25*pleat(u*9))],red,true,1);
        b.ball(0,1.436,.118,.017,.014,.013,red,8);
    }else{
        // Coverall under a padded high-visibility vest.
        jacket(b,f,{body:l.coat,trim:null,open:()=>.10,hem:.84,lift:.010,collar:{h:.052,flare:.034,gap:.62}});
        const vest=l.vest,refl=paint(0xf0dca0,K.cloth,.5,.28),open=y=>.07+.34*smooth(1.20,1.45,y);
        b.sheet(46,24,(u,v)=>{const y=mix(.935,1.452,v),a=open(y),t=mix(a,TAU-a,u),d=drape(t,y),q=f(t,y,.030+.005*d+.010*smooth(1.0,.935,y));q[3]=tint(vest,(1+.17*d)*tuck(t,y));return q;},vest,true,3);
        for(const s of [0,1]){const pts=[];for(let i=0;i<=16;i++){const y=mix(.935,1.445,i/16),a=open(y);pts.push(f(s?TAU-a:a,y,.034));}b.tube(pts,.0055,5,tint(vest,.5));}
        band(b,f,1.075,1.118,.040,refl,open(1.1),TAU-open(1.1));
        for(const k of [1,-1])for(const [a0,a1] of [[.62,.52],[PI-.55,PI-.42]])strap(b,Array.from({length:14},(_,i)=>{const t=i/13,y=mix(1.118,1.435,t),a=mix(a0,a1,t);return out(f,k>0?a:TAU-a,y,.036);}),.036,.004,refl);
        // Radio, name patch, chest pocket.
        b.at(...f(.74,1.285,.048),()=>{b.box(0,0,0,.046,.074,.024,dark,.006);b.box(0,.014,.013,.03,.02,.004,paint(0x68d9ff,K.glow,.4,1.4),.001);b.rod([.014,.034,0],[.020,.105,.002],.004,dark,5);},.66);
        b.at(...f(TAU-.62,1.225,.040),()=>{b.box(0,0,0,.088,.085,.012,tint(vest,.8),.004);b.box(0,.036,.006,.092,.022,.008,tint(vest,1.15),.003);b.rod([.02,.045,.008],[.02,.072,.008],.0045,gilt,5);},-.56);
        // A slim air pack with a coiled line.
        b.box(0,1.265,-.176,.185,.215,.062,dark,.018);b.box(0,1.27,-.212,.135,.150,.018,paint(0x7f8ea2,K.metal,.4),.01);
        b.box(0,1.318,-.223,.070,.013,.006,paint(0x68d9ff,K.glow,.4,1.7));for(let i=0;i<3;i++)b.box(0,1.232+i*.024,-.222,.09,.009,.006,black);
        for(const k of [-1,1]){
            b.box(k*.176,.945,-.030,.060,.13,.11,leather,.011);
            b.box(k*.206,.985,-.030,.010,.05,.112,hide(0x855a36),.003);
        }
        b.rod([.196,1.02,.02],[.200,.90,.030],.009,steel,6);b.rod([.200,.90,.030],[.201,.84,.034],.014,paint(0xc23a26,K.metal,.4),7);
    }
}
// The two room variants use different shaders and units. Share one head
// construction and only upload the changed lid vertices during a blink.
export const createVekHead=createHead;
function createHead(parent,material,id,{skin=LOOKS[id].skin,detail=1,...o}={}){
    const head=new Build(id.length+9,detail),lids=BUILDERS[id](head,skin,o);
    const mesh=head.mesh(material,parent);
    mesh.name=id+'-head';
    if(id==='mara-vek')amberLenses(mesh);
    if(!lids)return {mesh};
    const pos=mesh.geometry.attributes.position;
    pos.setUsage(THREE.DynamicDrawUsage);
    let last=0;
    function updateLids(p){
        const cycle=(p+.4*sin(p*.31))%4.3;
        const blink=smooth(0,.085,cycle)*(1-smooth(.11,.23,cycle));
        if(blink===last)return;
        last=blink;
        for(const {start,open,delta} of lids){
            for(let i=0;i<open.length;i++)pos.array[start+i]=open[i]+delta[i]*blink;
            pos.addUpdateRange(start,open.length);
        }
        pos.needsUpdate=true;
    }
    return {mesh,updateLids};
}

const VEKS=new Set(['mara-vek','rin-vek']);
export class Figure {
    constructor(look,id,o={}){
        const l={...LOOKS[id],...o.dress},m=look.people??=look.material({PERSON:1}),pose=o.legs??STAND,sit=pose===SIT||pose===PERCH;this.id=id;this.root=new THREE.Group();this.phase=(o.phase??id.length*1.7);
        const trim=VEKS.has(id),fine=o.detail??(look.lowPower?.5:.66),warp=spine({...l.spine,...o.spine});
        this.torso=new THREE.Group();this.root.add(this.torso);
        const hip=this.hip=.93;this.torso.position.y=hip;if(pose===STAND)this.torso.position.x=-.010;this.inner=new THREE.Group();this.inner.position.y=-hip;this.torso.add(this.inner);
        const lower=new Build(id.length+3,fine);legs(lower,pose,l);
        if(l.skirt)skirt(lower,l.coat,{...l.skirt,sit,...(sit?{open:1.32,hem:.50,flare:.8}:{})});lower.mesh(m,this.root);
        const body=new Build(id.length+5,fine);dress(body,id,l);
        this.neck=new THREE.Group();warp(this.neck.position.set(0,1.5,-.004));this.inner.add(this.neck);
        const scale=o.head??(trim?1.10:1.07);
        const {mesh,updateLids}=createHead(this.neck,m,id,{skin:l.skin,detail:trim?1:min(1,fine*1.25),masked:l.masked,bare:l.bare});
        this.head=mesh;this.updateLids=updateLids;
        this.head.position.set(0,.106*scale,.022);this.head.scale.setScalar(scale);
        const sleeve=cloth(l.sleeve,.2),leather=id==='stock-traffic'||id==='drifter'?hide(l.sleeve,.3,.7):sleeve;
        const patchy=t=>id==='crew'?(t>.16&&t<.34?cloth(0xa58d5c,.15):t>.66&&t<.8?cloth(0x6d7549,.15):leather):t>.965&&trim?gilt:leather;
        const {bulk=1,at:reach=.175}=l;
        const arm=(k,curl)=>new Arm(this.inner,m,k,{paint:patchy,detail:fine,bulk,roll:l.roll,bare:l.skin,at:warp(new THREE.Vector3(k*reach,1.376,-.006)),hand:{skin:l.skin,curl,glove:l.glove,tipless:l.tipless},
            upper:trim?(b,s)=>{
                // Shoulder badge and buckled band, as in the portraits.
                b.at(0,-.125,.062,()=>{b.box(0,0,0,.060,.078,.014,paint(0xb0742f,K.leather,.45),.004);b.box(0,.02,.007,.046,.020,.006,dark,.002);b.box(0,-.014,.007,.042,.030,.005,paint(0xd89a48,K.leather,.5),.002);});
                b.lathe(0,-.2,0,[[.048,0],[.054,.005],[.054,.019],[.048,.024]],14,hide(0x2a2621));b.box(0,-.188,.054,.026,.028,.008,gilt,.003);
            }:id==='docker'?b=>b.lathe(0,-.185,0,[[.056,0],[.064,.004],[.064,.030],[.056,.034]],14,paint(0xf0dca0,K.cloth,.5,.28)):undefined,
            cuff:l.roll?(id==='docker'&&k>0?b=>{b.lathe(0,.030,0,[[.028,0],[.032,.004],[.032,.022],[.028,.026]],12,dark);b.box(0,.043,.031,.034,.036,.010,steel,.004);b.box(0,.043,.037,.024,.026,.003,paint(0x54dfff,K.screen,.6,1.4,0,.3),.001);}:undefined):(b,s)=>{
                b.lathe(0,.006,0,[[0,.004],[.036,.004],[.0405,.0],[.0425,.006],[.0425,.034],[.038,.038]],14,trim?hide(0x2a2621):l.glove?tint(l.glove,.8):tint(leather,.7));if(trim)b.lathe(0,.003,0,[[.036,0],[.0425,.002],[.043,.005],[.04,.008]],14,gilt);
                if(l.glove&&!l.tipless)b.lathe(0,-.004,0,[[.036,.05],[.046,.012],[.048,-.022],[.044,-.024]],14,l.glove);
                if(id==='crew'||id==='rin-vek'&&s<0){b.box(0,.06,.05,.05,.07,.016,dark,.005);b.box(0,.06,.0585,.038,.05,.004,paint(0x54dfff,K.screen,.6,1.4,0,.3),.001);}}});
        // Fills the armhole behind the moving sleeve.
        for(const k of [-1,1])body.ball(k*(reach-.030),1.366,-.006,.066*bulk,.066*bulk,.076*bulk,tint(patchy(0),.85),12);
        settle(body,warp);body.mesh(m,this.inner);
        this.right=arm(-1,o.hands?.[0]??.4);this.left=arm(1,o.hands?.[1]??.4);
        for(const a of [this.left,this.right])a.hand.scale.setScalar(l.hands??1);
        this.mark=new THREE.Object3D();this.mark.position.set(0,.33,0);this.neck.add(this.mark);
        this.base={yaw:0,pitch:0,...o.gaze};this.pose=o.move??(()=>{});this.lean=o.lean??(pose===STAND?[.015,-.05,.028]:[0,0,0]);this.look=0;
    }
    // Small parts nobody can make out in a wet floor.
    get trifles(){return [this.left,this.right].flatMap(a=>[a.upper,a.cuff,a.hand]).filter(Boolean).concat(this.held??[]);}
    // Hold a prop in chest space.
    hold(draw,material,seed=3){const b=new Build(seed);b.ghost(draw);const g=b.mesh(material,this.inner);(this.held??=[]).push(g);return g;}
    update(t,engaged){
        const p=t+this.phase,breath=sin(p*1.55),slow=sin(p*.41),glance=sin(p*.23)+.6*sin(p*.57+1);
        this.look+=((engaged?1:0)-this.look)*.16;const k=this.look;
        this.inner.scale.set(1+breath*.0022,1,1+breath*.006);
        this.torso.rotation.set(this.lean[0]+breath*.004,this.lean[1]+slow*.03,this.lean[2]+slow*.012);
        this.neck.rotation.set(mix(this.base.pitch+.05*sin(p*.37)+.025*slow,-.02,k),mix(this.base.yaw+glance*.13,this.base.meet??this.base.yaw,k),(slow*.03)*(1-k)+(this.base.tilt??0));
        this.pose(this,t,p,k);
        this.updateLids?.(p);
    }
}
