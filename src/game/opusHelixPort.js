// Helix Freeport. Passenger galleries and the lift atrium overlook the working apron.
import * as THREE from 'three';
import {portPeople,samplePerson,legPose,tugX,TUG_Z,liftHeight,progress} from './helixMotion.js';
import {Build,Glows,Mirror,K,A,paint,tint,random,smooth,contacts} from './opusHelixKit.js';
import {P,lettering,span,pipe,crate,gauge} from './opusHelixProps.js';
import {Figure,PLANT} from './opusHelixPeople.js';

const {sin,cos,PI,abs,min,max,sqrt}=Math,TAU=PI*2;
const SPINE=[-6.92,-32],PAD=[5.2,-1.2],PARK=2.28,GATE={x:7.2,z:-17.5,w:15.4,h:11.4,cut:3.1};
const windowWarm=paint(0xffa64a,K.glow,.4,1.25),windowDim=paint(0xc8702c,K.glow,.4,.55),windowCool=paint(0x7fc6ff,K.glow,.4,1.1);

function rail(b,pts,h=1.05,p=P.hullLight){
    for(let i=1;i<pts.length;i++){
        const [x0,z0]=pts[i-1],[x1,z1]=pts[i],l=Math.hypot(x1-x0,z1-z0),n=max(1,Math.round(l/1.3));
        b.ghost(()=>{b.rod([x0,h,z0],[x1,h,z1],.035,P.amberPaint,7);b.rod([x0,h*.55,z0],[x1,h*.55,z1],.02,p,6);
            for(let k=0;k<=n;k++){const t=k/n;b.box(x0+(x1-x0)*t,h/2,z0+(z1-z0)*t,.07,h,.07,p,.01);}});
    }
}
// The public gallery is an inset pressure module. Its two ribs continue up
// through the next deck, and its passenger doors retract into the side walls.
function gallery(b){
    const white=paint(0xabb9c5,K.metal,.32,0,0,.7),orange=paint(0xcf5424,K.metal,.34);
    b.at(-11.3,0,-5.6,()=>{
        b.box(0,7.8,-3.3,10,15.6,3,P.hullDark,.18);
        for(const y of [0,3.7,7.6,11.6]){
            b.box(0,y,-.15,10.2,.56,4.7,P.hull,.09);
            b.box(0,y-.06,2.19,9.95,.28,.14,white,.035);
            b.box(0,y+.11,2.19,10.2,.07,.11,P.black);
            if(y)b.box(0,y-.31,1.9,8.8,.05,.22,P.ice);
            if(y>3)b.at(0,y+.28,0,()=>rail(b,[[-4.8,2.07],[4.8,2.07]],.96));
            // Windows of the lounge below, crew quarters above.
            for(const sign of [-1,1]){
                const x=sign*3.04;
                b.box(x,y+1.93,-.9,2.98,3.31,1.7,P.hullDark,.08);
                b.box(x,y+.82,.06,2.93,1.04,.42,white,.06);
                b.box(x,y+3.01,.08,2.94,.76,.44,P.hullLight,.08);
                for(let j=-1;j<2;j++){
                    const u=x+j*.91;
                    b.box(u,y+1.98,.01,.79,1.14,.11,y===0?windowWarm:(j===sign?windowDim:windowCool),.05);
                    b.box(u,y+2.38,.09,.81,.062,.1,P.hullDark);
                    b.box(u,y+.66,.28,.64,.12,.02,P.hull);
                }
                b.box(x,y+1.28,.19,2.94,.1,.38,orange);
                b.box(x,y+2.78,.31,2.48,.06,.02,y?P.ice:P.lamp);
                // Pressure ribs, recessed conduits and quick-release clamps.
                b.at(sign*4.74,y,0,()=>{
                    b.box(0,1.94,.04,.62,4,2.97,P.hull,.1);
                    b.box(0,1.98,1.55,.47,3.5,.15,white,.04);
                    for(const n of [-1,1])b.rod([n*.155,0,1.71],[n*.155,4,1.71],.072,n===sign?P.copper:P.steel,8);
                    for(const h of [.46,2.88,3.36])b.box(0,h,1.64,.76,.24,.63,P.iron,.045);
                    b.rod([0,2.87,1.6],[0,3.58,2.22],.15,white,6);
                    b.box(0,1.31,1.67,.66,.72,.48,orange,.07);
                    b.box(0,1.4,1.92,.36,.08,.04,P.lamp);
                });
            }
            if(y){
                b.box(0,y+1.88,-.43,3.04,3.55,1.46,P.hullLight,.12);
                for(let j=-2;j<=2;j++)b.box(0,y+1.87+j*.36,.32,2.64,.28,.2,P.hull,.04);
            }
        }
        // Raised viewport band on the control deck.
        b.box(0,8.79,.22,8.84,1.81,1.85,P.hull,.21);
        for(let i=-4;i<=4;i++)b.box(i*.92,8.87,1.19,.8,.68,.13,i%3?windowCool:windowDim,.06);
        b.box(0,9.69,1.07,9.2,.28,1.12,white,.08);
        // Enclosed boarding bridge and illuminated terminal name.
        b.box(0,6.84,1.19,9.3,1.54,1.97,P.hullDark,.18);
        for(const k of [-1,1]){
            b.box(k*3.44,6.83,2.14,2.04,1.34,.31,white,.06);
            b.box(k*2.7,6.84,2.31,.27,1.3,.04,orange);
            for(let j=-2;j<=2;j++)b.box(k*3.72,6.84+j*.18,2.31,1.07,.076,.05,P.hullDark);
        }
        lettering(b,'HELIX',-span('HELIX',.87,.42)/2,6.38,2.24,.87,P.ice,.058,.42);
        // Deep, chamfered airlock with a visible warm corridor behind it.
        b.box(0,1.65,-1.7,2.5,2.84,.06,windowWarm);
        for(const k of [-1,1]){
            b.box(k*1.35,1.78,.21,.53,3.07,1.64,P.hullLight,.08);
            b.box(k*1.34,1.65,1.07,.32,2.62,.12,white,.03);
            b.box(k*1.18,1.62,1.14,.055,2.36,.06,P.teal);
            b.box(k*1.46,1.51,1.21,.28,.54,.2,P.black,.04);
            b.box(k*1.46,1.58,1.32,.19,.23,.012,P.ice);
            b.rod([k*1.2,2.54,1.12],[k*.82,2.98,1.12],.14,orange,6);
            b.at(0,.28,0,()=>rail(b,[[k*1.75,2.03],[k*4.6,2.03]],.93));
        }
        b.box(0,3.07,1.26,3.6,.68,1.48,P.hullDark,.12);
        // A glass and two inset strips stay legible behind translated labels.
        for(const k of [-1,1]){
            b.rod([k*.31,3.28,2.045],[0,3.02,2.045],.037,P.lamp,6);
            b.box(k*1.03,3.07,2.041,.95,.072,.036,P.lamp);
        }
        b.rod([-.31,3.28,2.045],[.31,3.28,2.045],.035,P.lamp,6);
        b.rod([0,3.02,2.045],[0,2.84,2.045],.034,P.lamp,6);
        b.rod([-.16,2.84,2.045],[.16,2.84,2.045],.031,P.lamp,6);
        for(let j=0;j<3;j++){
            b.box(0,.23-j*.094,2.4+j*.38,3.43,.094,.48,P.hullLight,.025);
            b.box(0,.23-j*.094,2.65+j*.38,3.26,.04,.02,j===0?P.lamp:P.amberPaint);
        }
    },.6);
}

function freightDesk(b,x,z,ry,i,lamps){
    const trim=i%2?P.amberPaint:P.ice;
    b.at(x,0,z,()=>{
        b.box(0,1.46,-1.23,3.24,2.92,.52,P.hull,.09);
        for(const k of [-1,1]){
            b.box(k*1.51,1.48,-.38,.24,2.94,1.86,P.hullLight,.055);
            b.box(k*1.51,1.67,.57,.13,1.48,.07,trim);
            b.box(k*1.51,.7,.57,.32,.49,.28,P.bone,.05);
            b.box(k*.79,1.86,-.94,1.21,1.26,.12,P.black,.04);
            for(let j=0;j<5;j++)b.box(k*.81,2.24-j*.19,-.87,j%2?.83:.62,.075,.04,j%3?windowCool:P.lampSoft);
        }
        b.box(0,.51,.24,3.12,1.02,.73,P.hull,.12);
        b.box(0,1.05,.27,3.24,.16,.87,P.bone,.05);
        for(let j=-1;j<=1;j++){
            b.box(j*.9,.52,.62,.77,.71,.12,P.hullLight,.04);
            b.box(j*.9,.72,.69,.36,.12,.02,P.black);
        }
        b.at(.7,1.29,.34,()=>{
            b.box(0,0,0,.73,.47,.12,P.black,.04);
            b.box(0,0,.065,.63,.36,.02,paint(0x46dbff,K.screen,.3,1.8));
        },0,-.45);
        b.box(0,2.95,-.23,3.48,.52,2.32,P.hullLight,.11);
        b.box(0,2.65,.46,2.92,.08,.36,P.ice);
        b.box(0,2.94,.95,3.21,.45,.12,P.black,.025);
        if(!i)lettering(b,'CARGO',-span('CARGO',.31)/2,2.78,1.03,.31,P.lamp,.025);
        else for(let j=-1;j<2;j++)b.box(j*.75,2.93,1.025,.55,.09,.04,j?trim:P.lamp);
    },ry);
    lamps.push([x+.74*sin(ry),2.37,z+.74*cos(ry)]);
}
function spindle(b){
    const [x,z]=SPINE;
    b.at(x,0,z,()=>{
        b.lathe(0,0,0,[[4.6,0],[4.6,1.2],[3.4,1.8],[1.9,2.4],[1.9,34]],28,P.hullLight);
        for(let k=0;k<6;k++){const y=4+k*4;b.lathe(0,y,0,[[1.9,0],[3,.5],[3.4,.7],[3.4,1.9],[3,2.1],[1.9,2.5]],30,P.hull);b.lathe(0,y+.92,0,[[3.42,0],[3.42,.6]],30,k%2?windowWarm:windowCool);b.lathe(0,y+1.75,0,[[3.42,0],[3.47,.05],[3.42,.1]],30,P.lamp);}
        for(let i=0;i<8;i++){const a=i*TAU/8;b.at(sin(a)*1.95,17,cos(a)*1.95,()=>b.box(0,0,0,.35,32,.18,P.iron,.04),a);}
        for(let i=-4;i<=4;i++){
            const a=i*.34;
            b.at(sin(a)*3.45,0,cos(a)*3.45,()=>{
                for(let k=0;k<4;k++){
                    b.box(0,5.2+k*4,0,.15,1.85,.21,P.hullDark,.02);
                    b.box(0,4.7+k*4,.14,.12,.19,.09,P.lamp);
                }
            },a);
        }
        // The double helix: twin conveyor ramps climbing the column.
        for(const o of [0,PI]){const pts=Array.from({length:121},(_,i)=>{const t=i/120,a=o+t*TAU*2.6;return [sin(a)*4.6,1+t*32,cos(a)*4.6];});b.tube(pts,.26,8,P.copper);b.tube(pts.map(([a,h,c])=>[a*1.055,h+.1,c*1.055]),.09,5,o?paint(0xffa445,K.glow,.5,3.2):paint(0x35d8e8,K.glow,.5,2.6));for(let i=6;i<120;i+=10)b.rod([pts[i][0]*.42,pts[i][1],pts[i][2]*.42],pts[i],.1,P.iron,5);}
    });
    // Separate lift shafts outside the spiral conveyor and a transverse
    // gantry over the freight desks, short of the pressure wall.
    for(const a of [-.55,0,.55]){
        for(const k of [-1,1])b.box(x+sin(a)*6.32+k*1.03,14,z+cos(a)*6.32-.38,.09,28,.12,P.iron);
    }
    b.box(-9,14.48,-23.65,13.5,.36,.91,P.hullDark,.04);
    b.box(-9,14.51,-23.14,13.5,.11,.14,P.amberPaint);
    // Terraces wrapping the atrium, lit homes and shops all the way up.
    const r=random(31);
    for(let k=0;k<6;k++){
        const y=4+k*4,R=19+k*.5,n=34;
        b.at(x,0,z,()=>{
            for(let i=0;i<n;i++){
                const a=-1.9+i*2.75/n;if(sin(a)*R+x>-1.8)continue;
                b.at(sin(a)*R,y,-cos(a)*R,()=>{
                    b.box(0,-.1,.2,1.75,.75,2.6,P.hull,.08);b.box(0,2.3,-.85,1.75,4.1,.3,P.hullDark,.05);b.box(0,.82,1.42,1.75,.07,.07,P.amberPaint,.01);b.box(0,.45,1.42,1.75,.05,.04,P.iron,.01);b.box(0,-.12,1.53,1.5,.11,.04,(i+k)%5?P.lampSoft:P.ice,0);
                    if(i%3===0)b.box(.87,2.1,-.3,.3,4.4,1.3,P.hullLight,.05);
                    const w=r();if(w>.16)b.box(0,1.55+r(-.1,.1),-.66,1.15,w>.8?2.2:1.35,.08,w>.74?windowCool:w>.34?windowWarm:windowDim,0);if(r()<.55)b.box(0,3.2,-.66,1.2,.42,.08,r()<.75?windowWarm:windowCool,0);
                    if(r()<.3)b.box(0,2.6,.3,1.6,.1,1.5,paint([0xa84a30,0x267a72,0xb98634][i%3],K.cloth,.1),.03);
                    if(r()<.4)b.lathe(r(-.6,.6),.27,1.0,[[.16,0],[.2,.6],[.17,1.05],[.09,1.2],[.12,1.35],[.08,1.55],[0,1.56]],7,paint([0x4a5a78,0x7a3b28,0x5c5a48][i%3],K.cloth,.1));
                },-a);
            }
        });
    }
}
// Plated station walls with lit cabins, run between two floor points.
function wall(b,x0,z0,x1,z1,h,seed,lit=.55,base=0){
    const r=random(seed),l=Math.hypot(x1-x0,z1-z0),n=Math.round(l/3.2),w=l/n;
    b.at(x0,base,z0,()=>{for(let i=0;i<n;i++){const u=(i+.5)*w;
        b.box(u,h/2,-.3,w,h,.5,P.hullDark,.04);b.box(u-w/2,h/2,.05,.5,h,.7,P.hull,.08);
        for(let y=.4;y<h-2;y+=3.6){b.box(u,y+3.2,.05,w,.4,.55,P.hull,.06);b.box(u+.25,y+1.4,-.03,w-1.1,2.3,.1,tint(P.hull,.75+r(0,.4)),.05);const q=r()/lit;if(q<1){const g=q>.75?windowCool:q>.3?windowWarm:windowDim;for(const k of [-.48,0,.48])b.box(u+.25+k,y+1.6,.03,.36,1.0,.08,g,0);b.box(u+.25,y+1.02,.1,w-1.4,.09,.16,P.hullLight,.02);}else for(let k=0;k<4;k++)b.box(u+.25,y+.75+k*.42,.04,w-1.6,.2,.08,P.hull,.03);}
    }},Math.atan2(-(z1-z0),x1-x0));
}
function gate(b){
    const {x,z,w,h,cut}=GATE,W=w/2;
    b.at(x,0,z,()=>{
        const inner=[[-W,.5+cut*.55],[-W,h-cut],[-W+cut,h],[W-cut,h],[W,h-cut],[W,.5+cut*.55],[W-cut*.6,.5],[-W+cut*.6,.5]];
        for(const [grow,d,t,p] of [[1.15,0,2.6,P.hullDark],[.62,.95,1.5,P.hull],[.26,1.7,.6,P.hullLight]]){
            for(let i=0;i<8;i++){
                const a=inner[i],c=inner[(i+1)%8],l=Math.hypot(c[0]-a[0],c[1]-a[1]),ang=Math.atan2(c[1]-a[1],c[0]-a[0]),nx=-(c[1]-a[1])/l,ny=(c[0]-a[0])/l;
                b.at((a[0]+c[0])/2+nx*grow*.5*1,(a[1]+c[1])/2+ny*grow*.5*1,d,()=>{b.box(0,0,0,l+grow*.8,grow,t,p,.08);
                    if(d>1.5)for(let q=0;q<l-.6;q+=.8)b.box(-l/2+.6+q,-.02,.32,.42,.1,.04,paint(0xffa53a,K.glow,.5,2.8,A.chase),.01);
                    if(d>.5&&d<1.5)for(let q=0;q<l-1;q+=1.9){b.box(-l/2+1+q,.12,.78,1.3,.5,.12,P.hullLight,.04);b.box(-l/2+1+q,.12,.86,.7,.07,.03,q%3.8<1?P.ice:P.amberPaint,.01);}
                },0,0,ang);
            }
        }
        // Bulkhead filling the bay around the gate.
        b.box(-W-1.05,8,-1,1.3,17,1.4,P.hullDark,.05);b.box(W+4.6,8,-1,7.6,17,1.4,P.hullDark,.05);for(const k of [-1,1])b.prism([[k*(W+1.6),h-cut-1.4],[k*(W-cut-1.4),h+1.8],[k*(W+1.6),h+1.8]],1.2,P.hullDark,0,0,-.95);b.box(0,h+4.2,-1,w+3.4,6,1.4,P.hullDark,.05);b.box(0,-.1,-.6,w+4,.9,2.4,P.hullDark,.05);
        for(let i=0;i<9;i++){const u=-W+.5+i*1.85;b.box(u,h+2.1,-.2,1.6,1.3,.3,P.hull,.06);b.box(u,h+3.8,-.2,1.6,1.6,.3,tint(P.hull,.8),.06);if(i%3===1&&i!==4)b.box(u,h+2.1,0,1,.14,.06,P.lamp,.01);}
        const s=1.0,ww=span('DOCK 8',s);lettering(b,'DOCK 8',-ww/2,h+1.62,.05,s,paint(0xd9a24a,K.metal,.4,.35),.07,.34);
    });
}
function pad(b,t){
    const [x,z]=PAD,oct=r=>Array.from({length:8},(_,i)=>[sin((i+.5)*TAU/8)*r,cos((i+.5)*TAU/8)*r]);
    // Painted markings sit a finger above the deck so the mirror still works.
    t.at(x,.006,z,()=>{
        const ring=(r0,r1,p,a0=0,a1=TAU,n=64)=>t.sheet(n,1,(u,v)=>{const a=a0+(a1-a0)*u,r=r0+(r1-r0)*v;return [sin(a)*r,0,cos(a)*r];},p,true);
        const white=paint(0x9aa6b2,K.metal,.4,0,0,.8),amber=tint(P.amberPaint,.95);
        ring(3.5,3.62,white);ring(5.1,5.3,amber);for(let i=0;i<12;i++)ring(4.2,4.65,white,i*TAU/12,i*TAU/12+.16,6);
        for(let i=0;i<4;i++){const a=i*TAU/4+PI/4;t.at(sin(a)*6.3,0,cos(a)*6.3,()=>t.box(0,0,0,.16,.006,1.7,white,0),a);}
        const o=oct(7.6);for(let i=0;i<8;i++){const p=o[i],q=o[(i+1)%8],l=Math.hypot(q[0]-p[0],q[1]-p[1]),a=Math.atan2(q[0]-p[0],q[1]-p[1]);t.at((p[0]+q[0])/2,0,(p[1]+q[1])/2,()=>{t.box(0,0,0,.24,.008,l,amber,0);t.box(.42,0,0,.07,.008,l,white,0);},a);}
    });
    b.at(x,0,z,()=>{
        const o=oct(8.3);for(let i=0;i<8;i++){const p=o[i],q=o[(i+1)%8];for(const f of [0,.33,.67]){const u=p[0]+(q[0]-p[0])*f,v=p[1]+(q[1]-p[1])*f;b.lathe(u,0,v,[[.2,0],[.2,.1],[.13,.14],[.13,.34],[.16,.36],[.16,.42],[0,.44]],10,P.iron);b.lathe(u,.17,v,[[.135,0],[.135,.13]],10,P.lamp);}}
        // Cradle arms with soft lifter pads.
        for(const [u,v] of [[-1.5,-1.9],[1.5,-1.9],[-1.5,1.9],[1.5,1.9]]){b.box(u,.08,v,1.0,.16,1.2,P.hullDark,.04);b.box(u,.22,v,.55,.16,.7,P.amberPaint,.04);b.box(u,.32,v,.4,.05,.5,paint(0x65c8ff,K.glow,.5,2.6,A.pulse),.01);}
    },0);
}
function services(b){
    // Open workshop: tool wall, gantry arm, spares and a fuel bowser.
    b.at(16.9,0,-8.6,()=>{
        b.box(0,3.4,-3.2,8,6.8,.4,P.hullDark,.05);b.box(-3.9,3.4,-1.4,.5,6.8,3.8,P.hull,.08);b.box(3.9,3.4,-1.4,.5,6.8,3.8,P.hull,.08);b.box(0,6.7,-1.3,8.4,.9,4.2,P.hull,.08);b.box(0,6.7,.86,8,.5,.12,P.amberPaint,.03);
        b.box(0,6.72,.95,3.8,.78,.08,P.black,.025);
        for(const k of [-1,1]){
            b.box(k*1.23,6.72,1.02,1.02,.1,.04,P.lamp);
            b.at(0,6.72,1.065,()=>{
                b.rod([0,-.4,0],[0,.2,0],.062,P.lamp,6);
                for(const j of [-1,1])b.rod([0,.16,0],[j*.14,.35,0],.047,P.lamp,6);
            },0,0,k*.81);
        }
        for(let i=0;i<3;i++)b.box(-2.4+i*2.4,6.2,-.8,1.5,.08,.3,P.lamp,.01);
        b.box(0,2.5,-2.95,6.4,2.4,.06,tint(P.hullLight,.9),.02);const r=random(8);for(let i=0;i<30;i++){const x=-2.9+(i%10)*.64,y=1.65+Math.floor(i/10)*.78;b.box(x,y,-2.86,r(.08,.3),r(.2,.55),.08,[P.steel,P.amberPaint,P.ox,P.iron][i%4],.02);}
        b.box(-1.6,.55,-2.4,3.4,1.1,.9,P.ox,.04);for(let i=0;i<4;i++)for(let j=0;j<3;j++)b.box(-2.85+i*.83,.27+j*.32,-1.93,.72,.26,.04,tint(P.ox,1.15),.02);b.box(-1.6,1.13,-2.4,3.6,.08,1,P.steel,.02);
        b.at(1.9,0,-2.1,()=>{b.lathe(0,.35,0,[[0,-.7],[.55,-.7],[.7,-.5],[.72,.3],[.5,.7],[.42,.9],[0,.9]],16,P.iron);b.lathe(0,.35,0,[[.4,.9],[.36,.95],[0,.7]],16,paint(0x58c4ff,K.glow,.5,1.6,A.pulse));},0,PI/2,0);
        for(const y of [4.2,5.0])pipe(b,[[-3.6,y,-2.9],[0,y,-2.9],[3.6,y,-2.9]],.1,y>4.5?P.copper:P.iron,1.6);
    },-.62);
    b.at(9.6,0,6.4,()=>{ // bowser
        b.box(0,.42,0,1.5,.26,3.2,P.hull,.05);for(const x of [-.72,.72])for(const z of [-1.05,1.05])b.at(x,.32,z,()=>b.lathe(0,-.13,0,[[0,0],[.32,0],[.32,.26],[0,.26]],14,P.black),0,0,PI/2);
        b.at(0,1.12,-.35,()=>{b.lathe(0,-1.15,0,[[0,0],[.45,.03],[.6,.18],[.6,2.1],[.45,2.27],[0,2.3]],18,P.amberPaint);for(const y of [-.75,0,.75])b.lathe(0,y,0,[[.6,0],[.63,.02],[.63,.1],[.6,.12]],18,P.iron);},0,PI/2);
        b.box(0,.95,1.25,1.2,.8,.5,P.hullLight,.05);gauge(b,-.25,1.12,1.52,.13);gauge(b,.2,1.12,1.52,.1,0x9fe8ff);b.ball(.45,1.45,1.25,.07,.09,.07,P.red,8);
        b.tube([[-.5,.8,1.3],[-1.2,.35,1.6],[-1.9,.06,.6],[-2.3,.05,-1.2],[-2.0,.1,-2.6],[-2.3,.9,-3.6]],.065,8,P.black,undefined,1,6);
    },.5);
}
function framing(b,g){
    const r=random(6);
    // Overhead girders, runway lights and long service pipes.
    for(let i=0;i<6;i++){const z=i===4?-29:6-i*8;if(i<4){b.box(-1,15.6,z,48,.9,.8,P.hullDark,.06);b.box(-1,15.1,z,48,.12,1.1,P.hull,.03);}else{b.box(-14,15.6,z,24,.9,.8,P.hullDark,.06);continue;}if(i)for(const x of [-14,-6,2,10,18])b.box(x,14.98,z,1.6,.1,.4,P.lamp,.01);}
    for(const [x,z,h] of [[-1.4,-16.2,16],[-15.6,.2,16],[13.9,.4-14,16]]){b.box(x,h/2,z,1.05,h,1.05,P.hull,.12);b.box(x,h/2,z+.56,.4,h,.1,P.hullLight,.03);for(let k=0;k<4;k++){b.box(x,2.6+k*3.6,z,1.35,.3,1.35,P.hullDark,.06);b.box(x,3.9+k*3.6,z+.63,.12,1.1,.03,k%2?P.ice:P.lamp,.01);}b.box(x,.4,z,1.6,.8,1.6,P.hullDark,.1);for(let q=0;q<4;q++)b.box(x-.6+q*.4,1.05,z+.55,.18,.36,.03,q%2?P.black:P.amberPaint,0);}
    pipe(b,[[-20.5,13.2,-9],[-9,13.2,-10.4],[-1.7,13.2,-15.0],[-1.7,16.5,-15.6]],.24,P.copper,3);
    // Power and coolant trunk between the pressure modules and dock 8.
    b.box(-3.92,6.2,-12.2,5.64,.53,.85,P.hull,.05);
    for(const x of [-6.6,-1.25]){
        b.box(x,3.1,-12.2,.42,6.2,.64,P.hull,.06);
        b.box(x,4.8,-11.86,.19,1.94,.08,P.ice);
    }
    for(let i=0;i<3;i++)b.rod([-6.6,6.62+i*.24,-12.2],[-1.28,6.62+i*.24,-12.2],.109,i?P.steel:P.copper,9);
    for(let i=0;i<5;i++)b.box(-6.3+i*1.2,6.53,-12.2,.18,1.52,1.05,P.hullLight,.025);
    b.box(-3.95,5.89,-12.09,3.7,.12,.6,P.ice);
    for(const [x,z,ry] of [[-10.2,2.6,.3]])b.at(x,0,z,()=>{crate(b,1.5,1.15,1.5,P.hullLight);b.at(-.1,1.17,.05,()=>crate(b,1.1,.85,1.1,ry>0?P.amberPaint:P.rust),.35);},ry);
    b.at(-10.6,0,4.6,()=>crate(b,1.0,.75,1.3,P.rust),-.5);b.at(8.6,0,8.4,()=>crate(b,1.3,.9,1.2,P.hullLight),.3);b.at(8.6,.92,8.4,()=>crate(b,.8,.55,.8,P.amberPaint),.1);b.at(7.3,0,8.9,()=>crate(b,.8,.6,.8,P.rust),-.2);b.at(-1.9,0,-6.3,()=>crate(b,1.1,.8,1.1,P.hullLight),.2);
    rail(b,[[-3.4,3.6],[-3.4,-3.4],[-1.4,-6.8],[-1.4,-9.4]],1.05);
    b.box(0,16.6,2,50,.5,42,P.hullDark,.05);for(let i=0;i<6;i++)b.box(-18+i*7.2,16.2,2,.5,.5,40,P.hull,.05);
    wall(b,-22,14,-22,-26,16,4);wall(b,-1.55,-60,-1.55,-18.6,30,9);wall(b,21.5,-17,21.5,14,16,5,.3);wall(b,15.6,-16.6,22,-16.6,16,6,.3);for(const [x,y,z,ry] of [[17.2,9.4,-16,0],[21,7.6,-8,-PI/2],[21,7.6,0,-PI/2]])b.at(x,y,z,()=>{b.box(0,0,0,.5,.7,.3,P.hullDark,.04);b.box(0,-.38,.02,.36,.06,.24,P.lamp,.01);},ry);
    void g;void r;
}
export function beyond(b){
    const r=random(44),rock=paint(0x967f6d,K.rock,.1,0,0,1);
    for(let i=0;i<54;i++){const t=r(-1,1),R=230+r(-30,30),s=r(.45,1)**3*r(2,9);b.at(48+t*110,-4-t*28+r(-1,1)*(7+6*abs(t)),-R,()=>{const q=random(i+5),k=Array.from({length:6},()=>q(.6,1.25));b.lathe(0,-1,0,[[0,0],[.62*k[0],.22],[.98*k[1],.7],[1.02*k[2],1.15],[.6*k[3],1.72],[0,1.95]],8,rock);},r(0,6),r(0,6),r(0,6),[s*r(.7,1.4),s,s*r(.7,1.3)]);}
}
// Four shared rigs for all the people crossing the apron: loader, traveller,
// off-duty pilot and trader. The instance tint colours the main garment only.
const mix=(a,b,t)=>a+(b-a)*t;
const LIMB={body:0,legL:1,legR:2,armL:3,armR:4};
function folk(look,kind){
    const b=new Build(51+kind,look.lowPower?.6:.8);
    const [loader,traveller,pilot,trader]=[0,1,2,3].map(k=>k===kind);
    const wear=(limb=0)=>paint(0xffffff,K.cloth,.14,0,limb,1);
    const gear=(hex,limb=0,k=K.cloth)=>paint(hex,k,.2,0,limb,.3);
    const skin=limb=>gear([0x9c6044,0x7a4a34,0xc08a64,0xa8704e][kind],limb,K.skin);
    const trouser=[0x3b4a66,0x4a4038,0x63584a,0x3d4350][kind],leather=[0x5d4129,0x3b2a20,0x54392a,0x6a4a2e][kind];
    const hair=[0x2a1d18,0x17161c,0x7e3a1e,0x8c857c][kind],rubber=gear(0x1c2432),lamp=paint(0x51deff,K.glow,.4,1.8);
    const slim=pilot?.88:trader?1.04:1;
    const ring=(x,y,z,r,h,p,seg=8)=>b.lathe(x,y,z,[[r,0],[r,h]],seg,p);
    // Oval sections read as a ribcage instead of a barrel.
    const oval=(rows,p,seg=14)=>{const d=b.detail;b.detail=1;b.sheet(seg,rows.length-1,(u,v)=>{const [y,w,d,z=0,q]=rows[Math.round(v*(rows.length-1))],a=u*TAU,s=sin(a),c=cos(a);return [Math.sign(s)*abs(s)**.85*w,y,Math.sign(c)*abs(c)**.85*d+z,q];},p,false,2);b.detail=d;};
    b.ghost(()=>{
        for(const k of [-1,1]){
            const leg=k===1?LIMB.legL:LIMB.legR,swing=k===1?LIMB.armL:LIMB.armR;
            // The pilot keeps a helmet under one arm, the trader grips a pack strap.
            const held=(pilot||traveller)&&k===1||trader&&k===-1,arm=held?0:swing;
            const boot=gear(leather,leg,K.leather),glove=loader?gear(0xa87a3a,arm,K.leather):skin(arm);
            b.tube([[k*.080,.93,0],[k*.090,.70,.018],[k*.098,.51,.022],[k*.100,.34,-.008],[k*.104,.14,-.010]],
                .08,9,gear(trouser,leg),[.092*slim,.082*slim,.060,.064,.052]);
            b.tube([[k*.102,.34,-.006],[k*.104,.20,-.010],[k*.105,.07,-.006]],.06,8,boot,[.068,.062,.056]);
            b.sheet(10,5,(u,v)=>{const a=u*TAU,e=sqrt(max(0,1-abs(v*2-1)**3)),z=mix(-.075,.190,v);return [k*(.106+.014*v)+sin(a)*.050*e,.004+max(0,(1+cos(a))*.5)*mix(.110,.058,smooth(.2,.8,v))*e,z];},boot,false);
            b.box(k*.112,.014,.056,.098,.028,.250,gear(0x14181f,leg),.008);
            if(loader)b.box(k*.098,.50,.082,.09,.13,.03,gear(0x262d38,leg),.01);
            const elbow=held&&(pilot||traveller)?[k*.286,1.13,-.052]:held?[k*.250,1.12,.040]:[k*.226,1.102,-.049],wrist=held&&traveller?[.244,1.095,.055]:held&&pilot?[k*.215,1.04,.165]:held?[k*.150,1.27,.165]:[k*.218,.875,.044];
            const sleeve=trader?gear(0xb7a784,arm):wear(arm);
            b.tube([[k*.166*slim,1.405,-.004],[k*.205*slim,1.352,-.008],[k*.226*slim,1.26,-.020],elbow,elbow.map((q,i)=>q+(wrist[i]-q)*.55),wrist],
                .062,8,sleeve,[.050,.074*slim,.064*slim,.052,.046,.036],1,2);
            const [hx,hy,hz]=wrist.map((q,i)=>q+(q-elbow[i])*.26);
            b.ball(hx,hy,hz,.029,.056,.038,glove,7);
            if(!held){
                b.tube([[hx,hy-.018,hz],[hx-k*.004,hy-.052,hz+.009],[hx-k*.018,hy-.089,hz+.005]],
                    .023,6,glove,[.027,.023,.013]);
                b.ball(hx-k*.021,hy-.011,hz+.029,.013,.028,.016,glove,6);
            }
            if(loader)ring(k*.231,1.185,-.024,.066,.040,gear(0xf0d48c,arm));
        }
        // Seat, ribcage and neck.
        oval([[.80,.03,.03],[.83,.120*slim,.090],[.92,.156*slim,.112],[1.0,.140*slim,.100]],gear(trouser));
        const waist=pilot?.126:trader?.150:.142,top=pilot?.158:.180,bust=pilot?.022:0;
        oval([[.90,.158*slim,.116],[.99,waist+.012,.106],[1.06,waist,.100],[1.16,(waist+top)/2,.108+bust*.4,.004],[1.27,top*.96,.116+bust,.006],[1.37,top,.104,-.002],[1.43,top*.80,.086,-.010],[1.475,.074,.064,-.010]],wear());
        b.lathe(0,1.43,-.004,[[.066,0],[.054,.05],[.052,.13]],9,skin(0));
        oval([[.985,waist+.034,.126],[1.020,waist+.028,.120]],gear(0x2d2119,0,K.leather));b.box(0,1.002,.127,.05,.034,.012,gear(0xc9a25a,0,K.brass),.003);
        if(loader){
            // High-visibility vest, air pack and hard hat over a tinted coverall.
            const vest=gear(0xe07a22),tape=paint(0xf0d9a0,K.cloth,.4,.3,0,.3);
            oval([[1.02,waist+.018,.116],[1.10,waist+.018,.116,0,tape],[1.13,waist+.022,.118],[1.27,top*.97,.130],[1.38,top*.86,.114],[1.44,top*.62,.090,-.008]],vest);
            for(const k of [-1,1])b.box(k*.085,1.285,.119,.026,.21,.012,tape,.002);
            b.box(0,1.26,-.155,.235,.30,.105,rubber,.03);b.box(0,1.27,-.212,.17,.18,.02,gear(0x90a0b4,0,K.metal),.01);b.box(0,1.33,-.226,.085,.016,.008,lamp,0);
        }else if(traveller){
            // Long coat, open at the front, with a scarf and a slung case.
            const coat=wear(),n=24;
            b.sheet(n,8,(u,v)=>{
                const slit=.18+.54*v,a=mix(slit,TAU-slit,u),f=.007*sin(a*7)*v;
                // The front splits around the thighs, with a fuller cut
                // than the trouser tubes even at maximum knee flexion.
                return [sin(a)*(.202+.058*v+f),mix(.998,.49,v),cos(a)*(.152+.093*v+f)];
            },coat,true,2);
            for(const k of [-1,1])b.tube([[k*.030,1.43,.092],[k*.058,1.30,.128],[k*.034,1.05,.112]],.011,5,gear(0x2b2320),undefined,.6,3);
            b.sheet(12,6,(u,v)=>{const a=u*TAU,w=v*TAU,r=.030+.004*sin(a*4);return [sin(a)*(.076+cos(w)*r),1.482+sin(w)*r,cos(a)*(.076+cos(w)*r)];},gear(0xb04a30));b.box(.036,1.36,.128,.052,.19,.018,gear(0xb04a30),.006);
            b.tube([[-.12,1.43,.05],[-.046,1.335,.133],[.02,1.244,.143],[.17,1.02,.125]],.014,5,gear(0x6a4a2c));b.rod([-.12,1.43,-.06],[.18,1.02,-.115],.014,gear(0x6a4a2c),5);b.box(.247,.93,.0,.09,.20,.28,gear(0x7a5530,0,K.leather),.02);
        }else if(pilot){
            // Short jacket with a stand collar, thigh holster, helmet on the hip.
            oval([[1.435,.092,.082,-.006],[1.50,.100,.092,-.014]],gear(0xd2c3a0));
            for(const k of [-1,1])b.box(k*.070,1.29,.136,.062,.050,.012,gear(0xcfa250),.003);b.tube([[0,1.44,.080],[0,1.27,.146],[0,1.02,.112]],.006,4,gear(0x2b2320),undefined,1,3);
            b.box(-.158,.76,.012,.05,.17,.085,gear(0x33241a,1+1,K.leather),.012);
            b.ball(.262,.995,.070,.098,.108,.118,gear(0xd9dde2,0,K.metal),10);b.ball(.280,.990,.110,.086,.066,.088,gear(0x163a58,0,K.glass),9);
        }else{
            // A striped poncho, pack and wide hat.
            const cream=gear(0xd8c08a);
            b.sheet(26,6,(u,v)=>{const a=u*TAU,s=sin(a),c=cos(a),r=mix(.066,.268,v**.8),f=.010*sin(a*8)*v;return [s*(r+f),mix(1.500,1.02-.10*abs(c)**2,v**1.6),c*(r*.72+f)+.004,v>.60&&v<.72?cream:undefined];},wear(),true,2);
            b.box(0,1.24,-.235,.30,.40,.16,gear(0x6b5134,0,K.leather),.04);b.lathe(0,1.475,-.235,[[0,-.05],[.05,-.05],[.05,.05],[0,.05]],8,gear(0x9a4a34));b.rod([-.19,1.475,-.235],[.19,1.475,-.235],.055,gear(0x9a4a34),8);
            b.rod([-.120,1.44,.060],[-.150,1.16,.150],.013,gear(0x3b2a1d),5);
        }
        // Head: jaw, cranium, nose and hair, then whatever is worn on top.
        const face=skin(0);
        b.sheet(16,10,(u,v)=>{
            const a=u*TAU,y=mix(-.118,.118,v),e=sqrt(max(0,1-(y/.119)**2));
            const jaw=smooth(.02,-.10,y),s=sin(a),c=cos(a);
            return [s*.080*(.35*jaw+e*(1-.35*jaw))*(1-.22*jaw),1.632+y,
                c*.095*(.5*jaw+e*(1-.5*jaw))+.012*jaw+.006];
        },face);
        // Keep features broad enough to survive the flight pixel resolve.
        const shadow=tint(face,.48);
        for(const k of [-1,1]){
            b.ball(k*.080,1.622,0,.010,.024,.016,face,6);
            b.at(k*.033,1.64,.092,()=>{
                b.box(0,.014,0,.046,.009,.009,gear(hair,0,K.hair),0);
                b.box(0,-.002,0,.032,.009,.009,rubber,0);
            },k*.43,0,k*.093);
        }
        b.rod([0,1.645,.097],[0,1.607,.113],.008,face,6,.013);
        b.box(0,1.587,.100,.042,.006,.007,shadow,0);
        if(loader||traveller){
            const lens=gear(loader?0x324359:0x274448,0,K.glass);
            for(const k of [-1,1])b.at(k*.036,1.635,.103,()=>{
                b.box(0,0,0,.073,.039,.017,rubber,.006);
                b.box(0,0,.009,.062,.03,.008,lens,.004);
                b.box(0,.009,.014,.048,.004,.002,gear(0xa6cdd4,0,K.metal),0);
            },k*.39);
            b.box(0,1.64,.112,.017,.007,.01,rubber,0);
        }
        const mane=gear(hair,0,K.hair);
        if(!loader)b.sheet(18,7,(u,v)=>{const a=u*TAU,c=cos(a),e=mix(c>.25?.42:mix(-.45,.42,smooth(-.2,.25,c)),1,v),k=cos(e*PI/2);return [sin(a)*k*.089,1.636+sin(e*PI/2)*.126,c*k*.108-.002];},mane,true);
        else b.sheet(14,3,(u,v)=>{const a=mix(1.2,TAU-1.2,u);return [sin(a)*.084,mix(1.665,1.575,v),cos(a)*.101];},mane,true);
        if(loader){
            const shell=gear(0xe9a033,0,K.metal);b.lathe(0,1.672,-.004,[[.090,0],[.106,.008],[.106,.028],[.092,.066],[.062,.092],[0,.102]],12,shell);
            b.sheet(8,2,(u,v)=>{const a=mix(-1.1,1.1,u),R=.100+.04*v;return [sin(a)*R,1.682-.010*v,cos(a)*R*1.05];},shell,true);b.box(0,1.715,.106,.044,.026,.02,lamp,.004);
            for(const k of [-1,1])b.box(k*.096,1.625,-.004,.034,.078,.060,rubber,.01);
        }else if(pilot){b.ball(0,1.690,-.115,.044,.044,.042,mane,8);b.tube([[0,1.69,-.13],[.012,1.60,-.150],[.004,1.50,-.140]],.02,6,mane,[.022,.028,.008],1,3);}
        else if(trader){
            const felt=gear(0x4d3524,0,K.leather);b.sheet(20,3,(u,v)=>{const a=u*TAU,R=mix(.085,.178,v);return [sin(a)*R*.94,1.694+.040*abs(sin(a))**3*v*v-.018*abs(cos(a))*v,cos(a)*R*1.08];},felt,true);
            b.lathe(0,1.694,0,[[.090,0],[.088,.07],[.076,.104],[.030,.094],[0,.092]],12,felt);b.lathe(0,1.698,0,[[.091,0],[.093,.006],[.091,.022]],12,gear(0xb0833f));
            b.sheet(12,4,(u,v)=>{const a=mix(-1.25,1.25,u);return [sin(a)*(.078-.030*v),mix(1.590,1.490,v),cos(a)*(.094-.012*v)+.008];},mane,true);
        }
    });
    const geo=b.geometry(),g=new THREE.InstancedBufferGeometry();g.index=geo.index;for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);
    return {geometry:g,material:look.crowd??=look.material({CROWD:1,PERSON:1})};
}
export class Crowd {
    constructor(look,scene,list){
        const r=random(17),tints=[0x5d7198,0x9c4d36,0x857d60,0x3f827a,0xae8444,0x735b78,0x5c7160,0x8d6b50];
        this.shades=list.map(()=>({x:0,y:0,z:0}));list.forEach((q,i)=>{q.shade=this.shades[i];});
        this.sets=[0,1,2,3].filter(h=>h<list.length).map(h=>{
            const items=list.filter((_,i)=>i%4===h),{geometry:g,material}=folk(look,h),n=items.length,pose=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4),gait=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4),tone=new THREE.InstancedBufferAttribute(new Uint8Array(n*3),3,true);
            pose.setUsage(THREE.DynamicDrawUsage);gait.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iPose',pose);g.setAttribute('iLook',gait);g.setAttribute('iTint',tone);g.instanceCount=n;
            const stance=new THREE.InstancedBufferAttribute(new Float32Array(n*2),2);
            g.setAttribute('iStance',stance.setUsage(THREE.DynamicDrawUsage));
            const legs=['iLeft','iRight'].map(key=>{
                const data=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);
                g.setAttribute(key,data.setUsage(THREE.DynamicDrawUsage));
                return data;
            });
            const first=Math.floor(r(0,8));
            items.forEach((q,i)=>{
                const c=tints[(first+i*3)%8];
                tone.setXYZ(i,(c>>16)/255,(c>>8&255)/255,(c&255)/255);
                q.height=(h===2?.965:1)*r(.95,1.06);
                q.phase=r(0,1);
                q.stance=(q.phase<.5?-1:1)*(.56+.44*abs(sin(q.phase*21)));
                gait.setZ(i,q.height);
            });
            const mesh=new THREE.Mesh(g,material);mesh.frustumCulled=false;scene.add(mesh);
            return {items,pose,gait,legs,tone,stance};
        });
    }
    update(t){
        for(const {items,pose,gait,legs,tone,stance} of this.sets){
            for(let i=0;i<items.length;i++){
                const q=items[i],p=q.shade;
                samplePerson(q,t,p);
                if(q.airlock&&p.booking!==q.booking){
                    // Change coats only behind the closed door or below frame.
                    q.booking=p.booking;
                    const c=[0xbd8045,0x538a91,0x96534c,0x6a728b,0x638271][p.booking%5];
                    tone.setXYZ(i,(c>>16)/255,(c>>8&255)/255,(c&255)/255);
                    tone.needsUpdate=true;
                }
                const phase=q.phase+p.distance/(1.16*q.height);
                const swing=cos(phase*TAU),bob=-.045*swing*swing*p.walk;
                const glance=p.look+.19*sin(.86*t+q.phase*TAU)*max(0,sin(.48*t+q.phase*21));
                pose.setXYZW(i,p.x,p.y,p.z,p.yaw);
                gait.setX(i,swing*p.walk);gait.setY(i,bob);gait.setW(i,glance);
                const rest=1-max(p.walk,p.turn);
                stance.setXY(i,q.stance*rest,(q.stance*.046+.016*sin(.69*t+q.phase*18))*rest);
                const step=phase+p.pivot;
                legPose(legs[0],i,step,p.walk,p.turn,bob);
                legPose(legs[1],i,step+.5,p.walk,p.turn,bob);
            }
            stance.needsUpdate=pose.needsUpdate=gait.needsUpdate=legs[0].needsUpdate=legs[1].needsUpdate=true;
        }
    }
}

// A load goes onto a receiving shelf. The cable then winds up and the
// empty trolley parks. All transforms also work when seeking directly.
export function unload(scene,look,trolley,box,{from,to,y,z,drop,height,width,depth,boxHeight,duration}){
    const deck=y-height-drop;
    const shelf=new Build(142);
    shelf.box(to,deck-.13,z,width+.5,.23,depth+.34,P.hullDark,.04);
    shelf.box(to,deck-.11,z+depth*.5+.18,width+.52,.12,.04,P.amberPaint);
    for(const k of [-1,1]){
        const x=to+k*(width*.5+.2);
        shelf.box(x,(y+deck)/2,z-depth*.5-.24,.12,y-deck,.14,P.iron);
        shelf.rod([x,deck-.13,z+.55],[x,deck+1.6,z-depth*.5-.24],.065,P.iron,6);
    }
    shelf.mesh(look.surface,scene);
    const cables=new Build(143),grab=new Build(144);
    for(const k of [-1,1])for(const j of [-1,1])
        cables.rod([k*.84,0,j*.48],[k*.84,-1,j*.48],.027,P.iron,6);
    grab.box(0,0,0,width+.1,.22,depth+.06,P.amberPaint,.04);
    for(const k of [-1,1])grab.box(k*.88,0,depth*.5+.05,.19,.08,.04,P.lamp);
    const line=cables.mesh(look.surface,trolley),head=grab.mesh(look.surface,trolley);
    const load=box.mesh(look.surface,scene);
    const cable=height-boxHeight-.13;
    trolley.name='gantry';load.name='delivered-freight';line.position.y=-.4;
    return t=>{
        const across=progress(t,0,duration),down=progress(t,duration+.25,2.4);
        const up=progress(t,duration+3.45,3.2),park=progress(t,duration+7.3,4.7);
        const x=from+(to-from)*across;
        trolley.position.set(x+(from-to)*.65*park,y,z);
        line.scale.y=cable-.4+drop*down-(cable+drop-1.1)*up;
        head.position.y=-.4-line.scale.y;
        load.position.set(x,y-height-drop*down,z);
    };
}

export function buildPort({scene,camera,people,ship,look}){
    const b=new Build(77),glow=new Glows(),lamps=[],r=random(13),marks=new Build(5);
    gallery(b);[[-4.9,-9.6,.28],[-.2-1.6,-14.6,-.5],[-6.0,-16.8,.5],[-2.0,-22.5,-.45],[-6.0,-25.5,.4]].forEach(([x,z,ry],i)=>freightDesk(b,x,z,ry,i,lamps));
    spindle(b);gate(b);marks.ghost(()=>pad(b,marks));services(b);framing(b,glow);b.ghost(()=>beyond(b));
    b.solid(PAD[0],1.5,PAD[1],2.3,.7,3.4);
    const set=b.mesh(look.surface,scene);set.name='architecture';set.frustumCulled=false;
    marks.ghost(()=>{for(let i=0;i<10;i++)marks.box(-2.75,.006,7.5-i*2.4,.14,.008,1.5,tint(P.amberPaint,.8),0);for(let i=0;i<22;i++)marks.at(-7.4+i*.62,.006,8.3,()=>marks.box(0,0,0,.16,.008,.8,tint(P.amberPaint,.75),0),.6);marks.box(-2.9,.006,-9.6,.07,.008,38,paint(0x7f8b98,K.metal,.4,0,0,.8),0);});
    marks.mesh(look.surface,scene).frustumCulled=false;
    const sky=new Build(2);sky.at(0,0,-420,()=>sky.quad([-700,-400,0],[700,-400,0],[700,400,0],[-700,400,0],paint(0,K.sky)));sky.mesh(look.surface,scene).frustumCulled=false;
    const deck=new Build(3);deck.quad([-34,0,24],[30,0,24],[30,0,-17.6],[-34,0,-17.6],paint(0x2b3340,K.deck,.82,0,0,.78));deck.quad([-34,0,-17.6],[-1.6,0,-17.6],[-1.6,0,-80],[-34,0,-80],paint(0x2b3340,K.deck,.82,0,0,.78));
    const floor=deck.mesh(look.surface,scene);floor.frustumCulled=false;const mirror=new Mirror(look,floor,{scale:look.lowPower?.34:.5,wet:1.55});

    const facade=(u,y,v)=>[-11.3+u*cos(.6)+v*sin(.6),y,-5.6-u*sin(.6)+v*cos(.6)],bay=(u,y,v)=>[16.9+u*cos(-.62)+v*sin(-.62),y,-8.6-u*sin(-.62)+v*cos(-.62)];
    const lights=[
        ...[-3,3].map(u=>({p:facade(u,2.7,2.1),i:4.6,r:9,soft:.6})),{p:facade(0,1.8,1.0),i:5,r:9,soft:.6},...[-3,0,3].map(u=>({p:facade(u,5.2,1.9),i:3,r:8,soft:.7})),{p:facade(0,7.6,1.6),i:4.5,r:8,soft:.7},
        ...lamps.map(p=>({p,i:2.5,r:6.5,soft:.5})),{p:[-3.7,5.2,-10.6],i:3,r:7,soft:.7},
        ...[-2,2].map(u=>({p:bay(u,5.2,-.6),i:9,r:12,soft:.8})),
        // Floods on the ship, thrown from the girders.
        {p:[-.5,12.5,8.5],i:150,r:30,soft:1.5,dir:[.42,-.82,-.4],inner:.93,outer:.74,spill:.02},{p:[11,13,3.5],i:80,r:26,soft:1.5,dir:[-.4,-.88,-.28],inner:.94,outer:.72,spill:.02},
        ...[3,9,15].map(x=>({p:[x,14.4,-13.2],i:20,r:12,soft:1,dir:[0,-.75,-.66],inner:.85,outer:.45})),{p:[17.2,8.8,-15.4],i:7,r:9,soft:.7},{p:[20.4,7,-8],i:9,r:10,soft:.7},{p:[20.4,7,0],i:9,r:10,soft:.7},
        {p:[-4.4,9.5,10.5],i:34,r:16,soft:1,dir:[-.3,-.85,-.43],inner:.92,outer:.6},{p:[-8,12,5],i:26,r:20,soft:1,dir:[0,-1,0],inner:.9,outer:.5},{p:[-4,13,-20],i:26,r:20,soft:1,dir:[0,-1,0],inner:.9,outer:.5},
        ...Array.from({length:8},(_,i)=>({p:[PAD[0]+sin(i*TAU/8)*8.1,.5,PAD[1]+cos(i*TAU/8)*8.1],i:.75,r:4,soft:.4})),
        ...[0,1,2,3,4,5].map(i=>({cool:1,p:[2.4+(i%3)*4.8,3+Math.floor(i/3)*5,-15.4],i:34,r:27,soft:1.5,dir:[-.12,-.28,.95],inner:.7,outer:.0})),
        {cool:1,p:[-4.5,14,-33],i:120,r:34,soft:2,dir:[0,-.4,.9],inner:.6,outer:-.2},{cool:1,p:[-4.5,7,-36],i:60,r:26,soft:2},{cool:1,p:[-6,14,14],i:46,r:26,soft:2},{cool:1,p:[14,12,10],i:46,r:24,soft:2},
        {cool:1,p:[PAD[0],.7,PAD[1]],i:2.2,r:5,soft:.7},
    ];
    look.light({min:[-22,0,-36],max:[23,15.4,18],cell:look.lowPower?.95:.8},b.solids,lights,{bounce:.4,ambient:[.012,.05]});
    const u=look.uniforms;u.uOpen.value=0;u.uHaze.value=.00135;u.uFar.value=3.2;u.uFog.value.setRGB(.028,.066,.135);u.uGain.value=.66;u.uSun.value.set(.375,.085,-.921).normalize();
    look.accent(0,facade(0,6.8,2.8),6,.1,.35,.76);look.accent(1,facade(4.9,5.6,2),4,.05,.5,.45);look.accent(2,[PAD[0],.5,PAD[1]],5,.05,.22,.4);

    for(const p of lamps)glow.add(...p,.78,0x6abaff,.22);
    glow.add(...facade(0,6.82,2.4),5,0x296ad4,.28,0,.35).add(...facade(0,3,2.25),2.2,0xff8a30,.24);
    for(let i=0;i<24;i++){const k=Math.floor(i/3),f=[0,.33,.67][i%3],a=(k+.5)*TAU/8,c=(k+1.5)*TAU/8;glow.add(PAD[0]+(sin(a)+(sin(c)-sin(a))*f)*8.3,.26,PAD[1]+(cos(a)+(cos(c)-cos(a))*f)*8.3,.7,0xff9a40,.45);}
    for(let i=1;i<6;i++)for(const x of [-14,-6,2,10,18])if(i<4)glow.add(x,14.8,6-i*8,1.8,0xffa050,.26);
    for(let k=0;k<6;k++)glow.add(SPINE[0],5.1+k*4,SPINE[1]+3.6,5,k%2?0xff9238:0x3f9cff,.2);
    glow.add(SPINE[0],13,-37,22,0x1f5cb0,.2,0,1.2);glow.add(...bay(0,5.4,-.4),4,0xff9a44,.25);glow.add(PAD[0],.6,PAD[1],3.4,0x2f8fe0,.22,A.pulse,.5);
    glow.add(-.5,12.2,8,2,0xffd9a8,.4).add(11,12.7,3.2,2,0xffd9a8,.35);
    for(let i=0;i<60;i++)glow.drift(r(-12,14),r(.5,4),r(-16,10),r(.018,.034),i%3?0x9fc8ff:0xffc890,.5,r(.05,.14),r(2,5),.5);
    for(const [x,z] of [[-6.9,-20],[1.0,-6.9],[12.6,1.8]])for(let i=0;i<8;i++)glow.drift(x+r(-.15,.15),.05,z,r(.5,.8),0x3c4c62,.17,r(.55,.8),3.4,.22);
    glow.mesh(look,scene);

    // Moving machinery.
    const doors=[-1,1].map(k=>{
        const d=new Build(60+k);
        d.ghost(()=>{
            d.box(0,0,0,1.1,2.64,.14,P.hullLight,.05);
            d.box(0,-.56,.075,.92,1.08,.12,P.bone,.07);
            d.box(0,.52,.075,.76,.86,.1,P.black,.08);
            d.box(0,.52,.135,.58,.67,.04,windowWarm,.04);
            d.box(-k*.47,0,.1,.095,2.57,.14,P.amberPaint);
            d.box(0,-.15,.17,.81,.09,.05,P.iron);
        });
        const m=d.mesh(look.surface,scene);
        m.rotation.y=.6;
        return m;
    });
    const cab=new Build(64);cab.ghost(()=>{cab.box(0,0,0,1.1,1.9,1,P.hullLight,.1);cab.box(0,.1,.52,.8,1.2,.04,P.lamp,0);cab.box(0,1.1,0,.8,.3,.7,P.iron,.05);});const lifts=[0,1,2].map(i=>{const m=cab.mesh(look.surface,scene),a=-.55+i*.55;m.position.set(SPINE[0]+sin(a)*6.32,4,SPINE[1]+cos(a)*6.32);m.rotation.y=a;m.scale.setScalar(1.25);return m;});
    const carriage=new Build(65),freight=new Build(66);
    carriage.box(0,0,0,2.4,.8,1.6,P.amberPaint,.08);
    carriage.box(0,-.5,0,1.2,.3,1,P.iron,.04);
    carriage.ball(1.05,-.5,.6,.13,.13,.13,P.red,8);
    crate(freight,2.4,1.5,1.8,P.rust);
    const crane=unload(scene,look,carriage.mesh(look.surface,scene),freight,
        {from:-4,to:-14,y:13.9,z:-23.65,drop:1.75,height:6.2,width:2.4,depth:1.8,boxHeight:1.5,duration:12});
    const tug=new THREE.Group();scene.add(tug);{const c=new Build(67);c.ghost(()=>{c.box(0,.5,1.4,1.4,.55,1.9,P.amberPaint,.12);c.box(0,1.15,1.1,1.2,.8,.1,P.black,.03);c.box(0,1.6,.7,1.3,.08,1.1,P.hullDark,.03);for(const k of [-.6,.6])c.rod([k,.75,.3],[k,1.58,.3],.035,P.iron,5);for(const k of [-.45,.45])c.box(k,.55,2.37,.24,.16,.05,paint(0xffe2b0,K.glow,.5,5),.02);for(const z of [-1.2,-3.4]){c.box(0,.38,z,1.4,.14,1.8,P.hull,.04);c.at(0,.45,z,()=>crate(c,1.2,.9,1.4,z<-2?P.rust:P.hullLight));}for(const z of [2,.9,-.7,-1.7,-2.9,-3.9])for(const k of [-.62,.62])c.at(k,.2,z,()=>c.lathe(0,-.1,0,[[0,0],[.2,0],[.2,.2],[0,.2]],10,P.black),0,0,PI/2);c.ball(0,1.72,.7,.08,.1,.08,P.red,8);});c.mesh(look.surface,tug);}
    const drone=new Build(68);drone.ghost(()=>{drone.lathe(0,-.18,0,[[0,0],[.2,.05],[.3,.2],[.2,.34],[0,.38]],12,P.bone);drone.box(0,0,.24,.16,.08,.08,P.ice,.02);for(const k of [-1,1]){drone.box(k*.42,.02,0,.3,.05,.12,P.iron,.02);drone.lathe(k*.6,-.05,0,[[.16,0],[.2,.05],[.16,.1]],12,P.amberPaint);}drone.ball(0,.26,0,.045,.045,.045,P.red,6);});
    // Dispatch to the freight arch, servicing bay and launch clearance
    // point, respectively. Inspect on approach and hold station there.
    const drones=[[-3.4,8.35,-1.7,-3.9,-9.2,2,7],[1,10.48,-5.1,10,-4,9,8],[6,11.94,1,7,-11,19,10]].map(
        ([x,y,z,endX,endZ,start,duration])=>({mesh:drone.mesh(look.surface,scene),x,y,z,endX,endZ,start,duration}));
    for(const lift of lifts)lift.name='lift';
    for(const {mesh} of drones)mesh.name='drone';
    tug.name='freight-tug';
    const spark=new Glows();for(let i=0;i<14;i++)spark.drift(0,0,0,r(.03,.055),0xffd080,1,-r(1.6,2.8),r(.9,1.5),.28);spark.add(0,0,0,.55,0xbfe4ff,1.2);const weld=spark.mesh(look,scene);weld.position.set(0,0,0);
    const arm=welder(look);scene.add(arm.root);
    spark.items.forEach((q,i)=>{const w=arm.tip;weld.geometry.attributes.iA.setXYZ(i,w[0],w[1],w[2]);});

    // The atrium: passengers, customers, cargo handlers, gallery passengers.
    const pedestrians=portPeople();
    for(const [k,v,y,w] of [[-3.28,1.48,.28,2.2],[-2.27,1.49,.28,-1.6],[2.2,1.7,.28,.4],[-2.6,1.48,3.98,.2],[-1.66,1.48,3.98,-.5],[2.4,1.48,3.98,.1]]){const q=facade(k,y,v);pedestrians.push({x:q[0],y:q[1],z:q[2],yaw:w+.6});}
    const crowd=new Crowd(look,scene,pedestrians);
    const shade=contacts(scene,[...crowd.shades.map(()=>[0,0,0,.36,.36,.72]),[0,0,0,3.8,1.0,.75],[PAD[0],0,PAD[1],3.4,5.2,.62,PARK],[9.9,0,1.9,1.1,1.1,.6],[9.6,0,6.4,1.1,2.1,.65,.5],...[[-.7,5.2],[-7.7,5.0],[-6.95,5.7]].map(([x,z])=>[x,0,z,.42,.42,.75]),[-10.2,0,2.6,1.2,1.2,.6],[8.6,0,8.4,1.1,1.1,.6],[-10.6,0,4.6,.8,1,.6]]);

    // Detailed people close to the lens.
    const anchors={},cast=[],put=(id,x,z,yaw,o={})=>{const f=new Figure(look,id,o);f.root.position.set(x,o.y??0,z);f.root.rotation.y=yaw;scene.add(f.root);cast.push(f);return f;};
    let wands;
    // The marshal only gives guidance while the hull is in transit.
    const chief=put('docker',-.7,5.2,2.44,{
        legs:PLANT,spine:{slouch:-.06,twist:.13,tilt:.04},hands:[1.24,1.24],
        attention(g,t){
            g.yaw-=.24;
            g.pitch-=.16+.26*aloft;
        },
        move(g,t){
            const guide=smooth(.01,.26,aloft);
            const wave=guide*(.5+.5*sin(t*3.2));
            const y=.89+.46*guide+.16*wave,x=.285+.095*guide,z=.115+.16*guide;
            for(let i=0;i<2;i++){
                const k=i===0?-1:1,w=wands[i];
                const angle=2.28-2.06*guide;
                w.rotation.set(angle,0,-k*(.24+.32*wave));
                w.position.set(k*(x-.033),y+.016,z+.069);
                const arm=i?g.left:g.right;
                arm.reach(k*x,y,z,[-k*.25,-.35+guide*.61,1],[-k,.15,.1]);
            }
        }
    });
    wands=[0,1].map(()=>chief.hold(q=>{q.cyl(0,-.1,0,.017,.16,P.black,8);q.lathe(0,.06,0,[[.02,0],[.024,.02],[.022,.34],[0,.36]],8,paint(0xff7a2a,K.glow,.5,4));},look.surface));
    put('docker',...(()=>{const q=facade(-1.35,.28,1.85);return [q[0],q[2]];})(),.75,{y:.28,gaze:{yaw:.15,pitch:.12},spine:{slouch:.08,tilt:.06},lean:[-.04,0,.03],hands:[.7,.7],move:g=>{g.right.reach(-.17,1.0,.19,[.8,-.5,.1],[.1,-.1,-1]);g.left.reach(.17,1.0,.19,[-.8,-.5,.1],[-.1,-.1,-1]);}});
    // A quote on the slate. The pilot reads it, looks up, then nods
    // while the dispatcher indicates the price with her free hand.
    let quote;
    const dispatch=put('crew',-7.7,5,1.05,{
        phase:2,spine:{tilt:-.065,twist:.07,slouch:.09},hands:[.38,.84],
        attention(g,t){
            const point=smooth(.12,.83,sin(t*.59+.55));
            g.point=point;
            g.yaw-=.18+.08*point;
            g.pitch+=.035+.32*point;
        },
        move(g,t){
            const a=g.point,y=1.145+.056*a;
            quote.position.set(.007,y,.367);
            quote.rotation.set(-1.26+.26*a,.02,.055);
            g.left.reach(.15,y-.068,.322,[-.48,.13,.83],[-.55,.91,.07]);
            g.right.reach(-.24+.093*a,1.034+.234*a,.186+.105*a,
                [.44,-.7*a,.78],[.52,.83-1.6*a,-.14]);
        }
    });
    quote=dispatch.hold(q=>{
        q.box(0,0,0,.25,.175,.017,P.black,.008);
        q.box(0,0,.01,.222,.145,.004,P.hullDark);
        for(let i=0;i<4;i++)q.box(-.017,i*.027-.042,.014,.134-i*.014,.008,.003,i===3?P.lamp:P.teal);
    },look.surface);
    put('stock-traffic',-6.95,5.7,-1.89,{
        phase:9,spine:{slouch:.17,twist:-.17,tilt:-.09},lean:[.03,-.08,.015],hands:[.56,.62],
        attention(g,t){
            const read=smooth(-.3,.57,sin(t*.59+.12));
            g.yaw-=.34+.09*read;
            g.torso.rotation.x+=.076*read;
            g.torso.rotation.y-=.13*read;
            g.pitch+=.03+.36*read+.10*smooth(.85,1,sin(t*.59-2.4));
            g.tilt+=.085*(1-read);
            g.brow+=.78*read;g.smile=.68*(1-read);
        },
        move:g=>{
            g.right.reach(-.217,.871,.078,[.19,-1,.12],[1,.12,.1]);
            g.left.reach(.13,1.038,.171,[-.86,-.38,.21],[-.1,.16,-1]);
        }
    });
    const spots={'mara-vek':[-9.66,-.34,.55],'rin-vek':[-10.74,.35,1.64],crew:[-5.0,-1.4,.5],'stock-traffic':[-6.4,-4.2,.5],'lane-patron':[-9.48,.78,-2.75]};
    for(const id of people){const s=spots[id];if(!s||cast.some(f=>f.id===id))continue;const f=put(id,...s,{gaze:{yaw:id==='mara-vek'?-.2:0},move:(g,t,p)=>{const d=sin(p*.8)*.006;g.right.reach(-.2,1.02+d,.16,[.6,-.6,.3],[.6,-.2,-.6]);g.left.reach(.23,.93+d,.08,[0,-1,.15],[-1,0,.1]);}});anchors[id]=f.mark;}

    // The pilot's own hull, lit by real lamps to keep its authored materials.
    const berth=new THREE.Group();berth.position.set(PAD[0],0,PAD[1]);scene.add(berth);let aloft=0,inbound=false,rest=.46,tall=3,long=9;const tail=new THREE.Vector3(),flare=new Glows();for(let i=0;i<2;i++)flare.add(0,0,0,1.5,0x5fb4ff,1.1,A.flame);const burn=flare.mesh(look,scene);burn.visible=false;
    if(ship){
        ship.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(ship),size=box.getSize(new THREE.Vector3()),mid=box.getCenter(new THREE.Vector3()),k=11/max(size.x,size.y,size.z,.001);
        const fit=new THREE.Group();ship.position.sub(mid);fit.add(ship);fit.scale.setScalar(k);tall=size.y*k;long=size.z*k;fit.position.y=tall/2;berth.add(fit);
        berth.rotation.y=PARK;
        scene.add(new THREE.HemisphereLight(0x7f9cc8,0x2a221c,1.15));const lamp=(c,i,x,y,z)=>{const l=new THREE.DirectionalLight(c,i);l.position.set(x+PAD[0],y,z+PAD[1]);l.target=berth;scene.add(l);return l;};
        lamp(0xffd8ac,3.1,-6,10,9);lamp(0x5fa8ff,2.8,3,5,-12);lamp(0xff9a50,.9,-9,2,-3);
        const W=64,H=32,px=new Uint8Array(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const e=y/H,o=(x+y*W)*4,strip=e>.62&&e<.7&&x%16<9?1:0,gate=x>38&&x<54&&e>.45&&e<.72?1:0;px[o]=18+strip*210+e*22;px[o+1]=26+strip*160+gate*50+e*28;px[o+2]=42+strip*105+gate*120+e*38;px[o+3]=255;}
        const env=new THREE.DataTexture(px,W,H);env.mapping=THREE.EquirectangularReflectionMapping;env.colorSpace=THREE.SRGBColorSpace;env.magFilter=THREE.LinearFilter;env.needsUpdate=true;scene.environment=env;scene.environmentIntensity=1.1;scene.userData.opusEnvironment=env;
    }
    const mark=(id,p)=>{const o=new THREE.Object3D();o.position.set(...p);scene.add(o);anchors[id]=o;return o;};
    const shipMark=mark('ship',[PAD[0],rest+tall+.7,PAD[1]]);void shipMark;mark('bar',facade(0,4.65,1.05));mark('market',[-3.6,3.6,-9]);mark('missions',[-3.7,6.7,-12]);mark('services',bay(0,7.5,1));

    mirror.hidden=cast.flatMap(f=>f.trifles);
    const eye=new THREE.Vector3(-4.6,5.7,22.6),aim=new THREE.Vector3(.25,3.95,-6);
    return {anchors,mirror,
        resize(aspect){const h=THREE.MathUtils.degToRad(63);camera.fov=THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(h/2)/max(.4,aspect))),30.5,58);camera.aspect=aspect;camera.updateProjectionMatrix();},
        update(t,hovered,pan=0){
            u.uTime.value=t;
            camera.position.set(eye.x+sin(t*.1)*.22+pan*.8,eye.y+sin(t*.077+1)*.07,eye.z);camera.up.set(0,1,0);camera.lookAt(aim);
            if(!aloft){berth.position.set(PAD[0],rest+sin(t*.8)*.035,PAD[1]);berth.rotation.set(0,PARK,sin(t*.55)*.004);}
            crowd.update(t);for(const f of cast)f.update(t,f.id===hovered);arm.update(t);
            const open=pedestrians[0].shade.door;
            doors.forEach((d,i)=>d.position.set(...facade((i?1:-1)*(.56+open*1.04),1.61,.48)));
            lifts.forEach((m,i)=>{m.position.y=liftHeight(t,i);});
            crane(t);
            tug.position.set(tugX(t),0,TUG_Z);tug.rotation.y=PI/2;
            for(const {mesh,x,y,z,endX,endZ,start,duration} of drones){
                const travel=progress(t,start,duration),inspect=progress(t,start+duration,2.6);
                mesh.position.set(x+(endX-x)*travel,y+.05*sin(t*1.45+x),z+(endZ-z)*travel);
                mesh.rotation.set(.19*inspect,Math.atan2(endX-x,endZ-z)+.45*inspect,0,'YXZ');
            }
            weld.visible=!aloft&&sin(t*.6)>-.35&&sin(t*31)+sin(t*47)>-1.1;
            for(const [i,q] of crowd.shades.entries())shade.at.setXYZ(i,q.x,q.y,q.z);shade.at.setXYZ(crowd.shades.length,tug.position.x-1,0,tug.position.z);shade.at.needsUpdate=true;
        },
        // 0 parked, 1 gone. Ships leave nose first and come home nose first.
        flight(f){
            if(f>=.999)inbound=true;else if(f<=0)inbound=false;const lit=f>.12&&f<.985;aloft=f;berth.visible=f<.985;shade.size.setZ(crowd.shades.length+1,.62*max(0,1-f*3.2));shade.size.needsUpdate=true;burn.visible=lit;if(!f)return;
            const s=(a,b)=>{const k=max(0,min(1,(f-a)/(b-a)));return k*k*(3-2*k);},up=s(0,.34),turn=s(.1,.52),go=max(0,(f-.36)/.64)**2.1;
            berth.position.set(PAD[0]+(GATE.x-PAD[0])*s(.2,.6),rest+up*(4.9-tall*.35),PAD[1]-go*62);
            berth.rotation.set(-.10*sin(PI*s(.3,.8)),PARK+turn*((inbound?PI:0)-PARK),(inbound?-.1:.1)*sin(PI*turn));
            if(lit){berth.updateMatrixWorld();const e=burn.geometry.attributes.iA;for(const [i,h] of [.70,.28].entries()){tail.set(0,tall*h,long*.5+.25).applyMatrix4(berth.matrixWorld);e.setXYZ(i,tail.x,tail.y,tail.z);}e.needsUpdate=true;}
        },dispose(){scene.environment=null;scene.userData.opusEnvironment?.dispose();}};
}
// Six-axis welder working on the flank of the parked hull.
function welder(look){
    const root=new THREE.Group(),b=new Build(90),base=[9.9,0,1.9];b.ghost(()=>{b.box(0,.16,0,1.3,.32,1.3,P.hullDark,.05);for(let i=0;i<4;i++)b.box(-.45+i*.3,.17,.66,.14,.26,.02,i%2?P.black:P.amberPaint,0);b.lathe(0,.32,0,[[.42,0],[.42,.3],[.3,.42],[.3,.6]],14,P.amberPaint);});b.mesh(look.surface,root).position.set(...base);
    const seg=(l,w)=>{const s=new Build(91);s.ghost(()=>{s.box(0,l/2,0,w,l,w*.8,P.amberPaint,.06);s.lathe(-w*.62,0,0,[[0,0],[w*.62,0],[w*.62,.02],[0,.02]],12,P.iron);s.at(0,0,0,()=>s.lathe(0,-w*.65,0,[[0,0],[w*.6,0],[w*.6,w*1.3],[0,w*1.3]],14,P.iron),0,0,PI/2);s.box(0,l*.55,w*.45,w*.3,l*.6,.05,P.black,.02);});const m=s.mesh(look.surface,root);return m;};
    const a=seg(2.1,.42),c=seg(1.9,.3),tool=new Build(92);tool.ghost(()=>{tool.ball(0,0,0,.16,.16,.16,P.iron,10);tool.rod([0,0,0],[-.3,-.24,-.1],.05,P.steel,8,.02);});const tip=[7.6,1.75,1.0],t=tool.mesh(look.surface,root);
    const S=new THREE.Vector3(base[0],.95,base[2]),E=new THREE.Vector3(),W=new THREE.Vector3(),d=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
    return {root,tip,update(time){
        W.set(tip[0]+.32+sin(time*.9)*.03,tip[1]+.25,tip[2]+.1);d.subVectors(W,S);const l=min(d.length(),3.95),k=(l*l+2.1*2.1-1.9*1.9)/(2*l);d.normalize();E.copy(S).addScaledVector(d,k);const h=sqrt(max(0,2.1*2.1-k*k));const bx=-d.x*d.y,by=1-d.y*d.y,bz=-d.z*d.y,n=Math.hypot(bx,by,bz)||1;E.x+=bx/n*h;E.y+=by/n*h;E.z+=bz/n*h;
        a.position.copy(S);a.quaternion.setFromUnitVectors(up,d.subVectors(E,S).normalize());c.position.copy(E);c.quaternion.setFromUnitVectors(up,d.subVectors(W,E).normalize());t.position.copy(W);
    }};
}
