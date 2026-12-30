// Instanced pedestrians and freight handling shared by the working docks.
import * as THREE from 'three';
import {samplePerson,legPose,progress} from './helixMotion.js';
import {Build,K,paint,tint,random,smooth,contacts} from './opusHelixKit.js';
import {P} from './opusHelixProps.js';

const {sin,cos,PI,abs,max,sqrt}=Math,TAU=PI*2;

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
        if(look.crowdHead)look.crowdHead(b,kind,face,gear(hair,0,K.hair));
        else{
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
        }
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

// Instanced walkers and their soft floor contacts advance on the same clock.
export function berthCrew({look,scene,updates},people){
    const crew=new Crowd(look,scene,people);
    const feet=contacts(scene,crew.shades.map(()=>[0,0,0,.39,.39,.82]));
    updates.push(t=>{
        crew.update(t);
        for(let i=0;i<crew.shades.length;i++){
            const p=crew.shades[i];feet.at.setXYZ(i,p.x,p.y,p.z);
        }
        feet.at.needsUpdate=true;
    });
}
