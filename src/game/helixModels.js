// Fixed-camera Helix sets. Y up, +Z toward the viewer. Actors are built in
// centimetres. Each independently moving piece has a single vertex buffer.
import * as T from 'three';
import {createVekHead} from './opusHelixPeople.js';

export const ink=0x111726, rubber=0x202636, steel=0x556277, alloy=0xb3b6b0,
    brass=0xbb803f, copper=0x8c4c2b, hide=0x3c2925, gold=0xf6be61, cyan=0x73ddff;
const sin=Math.sin, cos=Math.cos, turn=Math.PI*2;
const colourCache=new Map();
function rgb(c) {
    if(!colourCache.has(c))colourCache.set(c,[(c>>16)/255,(c>>8&255)/255,(c&255)/255]);
    return colourCache.get(c);
}

// Shade in the palette's display space. A warm key over the counter and
// cool edge from the window replace shadow maps and environment captures.
export function studioMaterial({costume=false}={}) {
    return new T.ShaderMaterial({
        side:T.DoubleSide,
        defines:costume?{COSTUME:1}:{},
        vertexShader:`
            attribute vec3 pigment;
            attribute float shine;
            varying vec3 vPaint,vN,vLocal;
            varying float vShine;
            void main(){
                vLocal=position;vPaint=pigment; vN=normalMatrix*normal; vShine=shine;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
        fragmentShader:`
            varying vec3 vPaint,vN,vLocal;
            varying float vShine;
            void main(){
                vec3 n=normalize(vN);
                if(n.z<0.) n=-n;
                float key=max(0.,dot(n,vec3(.62,.67,.40)));
                float edge=max(0.,dot(n,vec3(-.84,.5,-.13)));
                float spec=pow(max(0.,dot(n,vec3(.37,.45,.81))),18.);
                float rim=pow(1.-max(0.,n.z),3.);
                vec3 c=vPaint*(vec3(.42,.46,.58)+key*vec3(.91,.67,.37)+edge*vec3(.35,.63,1.05));
                c+=spec*vec3(.64,.40,.19)*(.13+.87*vShine);
                // Soft colour variation across each plane, with a quiet dither at
                // the output pixel scale to keep the painted wall's grain.
                float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))-.5;
                float stripLight=.5+.5*cos(dot(vLocal,vec3(.039,.071,.061)));
                c*=.81+.16*stripLight+.085*grain;
                c+=rim*mix(vec3(.12,.34,.58),vec3(.76,.38,.1),smoothstep(-.4,.4,n.x))*(.26+.44*vShine);
                #ifdef COSTUME
                // The window outlines the cool side, the lanterns pick up
                // shoulders and cuffs. Hold the midtones in broad steps.
                c*=vec3(.88,.81,.82);
                c+=vec3(.12,.29,.43)*smoothstep(.48,.97,-n.x);
                c+=vec3(.32,.14,.04)*smoothstep(.51,.96,n.x+.35*n.y);
                c=floor(c*28.+.5+grain*.54)/28.;
                #endif
                if(vShine>1.5)c=vPaint;
                if(vShine<-.5) {
                    float d=distance(vLocal.xz,vec2(0.,54.));
                    float spill=exp(-d*.009);
                    c*=.5+.26*cos(vLocal.z*.22+vLocal.x*.026);
                    c+=vec3(.5,.22,.07)*spill;
                }
                gl_FragColor=vec4(floor(c*48.+.5)/48.,1.);
            }`
    });
}

export function group(parent,x=0,y=0,z=0) {
    const g=new T.Group();
    g.position.set(x,y,z);
    parent.add(g);
    return g;
}

export class Parts {
    positions=[]; colours=[]; shine=[];
    tri(a,b,c,paint,s=0) {
        this.positions.push(...a,...b,...c);
        const col=rgb(paint);
        this.colours.push(...col,...col,...col);
        this.shine.push(s,s,s);
    }
    quad(a,b,c,d,p,s=0) {
        this.tri(a,b,c,p,s);this.tri(a,c,d,p,s);
    }
    // A series of elliptical cross sections [height, half width, half
    // depth, forward offset, horizontal offset] makes one tapered shell.
    rings(x,y,z,levels,p,s=0,n=12) {
        let prev;
        for(const [h,w,d=w,f=0,l=0] of levels){
            const row=[];
            for(let i=0;i<n;i++){
                const a=(i+.5)*turn/n;
                row.push([x+l+sin(a)*w,y+h,z+f+cos(a)*d]);
            }
            if(prev)for(let i=0;i<n;i++){
                const j=(i+1)%n;
                this.quad(prev[i],prev[j],row[j],row[i],p,s);
            }
            else for(let i=2;i<n;i++)this.tri(row[0],row[i],row[i-1],p,s);
            prev=row;
        }
        for(let i=2;i<n;i++)this.tri(prev[0],prev[i-1],prev[i],p,s);
    }
    cyl(x,y,z,r,h,c,s=0,n=12) {
        this.rings(x,y,z,[[0,r],[h,r]],c,s,n);
    }
    box(x,y,z,w,h,d,c,s=0) {
        this.rings(x,y,z,[[-h/2,w/Math.SQRT2,d/Math.SQRT2],[h/2,w/Math.SQRT2,d/Math.SQRT2]],c,s,4);
    }
    orb(x,y,z,w,h,d,c,s=0,n=10) {
        this.rings(x,y,z,[[-h,w*.22,d*.22],[-h*.65,w*.8,d*.8],[0,w,d],[h*.65,w*.8,d*.8],[h,w*.22,d*.22]],c,s,n);
    }
    strip(a,b,w,c,s=0) {
        const [x,y,z]=a,[u,v,q]=b;
        const f=w*.5/(Math.hypot(u-x,v-y)||1),dx=(y-v)*f,dy=(u-x)*f;
        this.quad([x-dx,y-dy,z],[u-dx,v-dy,q],[u+dx,v+dy,q],[x+dx,y+dy,z],c,s);
    }
    build(parent,material) {
        const geo=new T.BufferGeometry();
        for(const [name,array,size] of [['position',this.positions,3],['pigment',this.colours,3],['shine',this.shine,1]])
            geo.setAttribute(name,new T.Float32BufferAttribute(array,size));
        geo.computeVertexNormals();
        const mesh=new T.Mesh(geo,material);
        parent.add(mesh);
        return mesh;
    }
}

export function part(parent,material,paint,x=0,y=0,z=0) {
    const p=new Parts();
    paint(p);
    const mesh=p.build(parent,material);
    mesh.position.set(x,y,z);
    return mesh;
}

function uniform(p,style) {
    const {jacket,trim,skin,rin,mara,worker}=style;
    const w=worker?1.13:1;
    p.rings(0,0,0,[[86,17,11],[96,16,11],[107,14,10],[117,15,10.5],[128,18*w,13,1],
        [136,20*w,12],[143,20*w,10],[147,14,8],[149,7,7]],jacket,.15,16);
    p.rings(0,139,1,[[0,9],[8,6],[17,5.6,6,1]],0x794229);
    p.rings(0,143,-3,[[0,9,8],[10,12,8]],ink,.2);
    p.rings(0,152,-3,[[0,12,8],[.65,12.3,8.2]],trim,.6);
    if(!rin&&!mara) {
        p.tri([-11,148,10],[0,118,15],[11,148,10],0x181d26);
        for(const k of [-1,1]){
            p.strip([k*10,147,11],[0,118,15],2,trim,.7);
            p.strip([k*16,145,9],[k*10,97,11],5,worker?0xc68a39:hide);
            p.strip([k*16,142,10],[k*10,99,12],2.7,worker?alloy:ink);
            p.box(k*14,132,13,5,4,1,brass,.8);
            p.box(k*14,132,14,3,2,1,ink);
            p.box(k*16,144,5,8,2,11,ink,.5);
        }
        p.strip([0,118,14],[0,94,12],1.4,brass,.45);
    }
    if(rin||mara){
        // Folded lapels sit proud of the fabric. The left one catches
        // window light, while the other folds under the turned collar.
        for(const k of [-1,1]){
            const c=rin?0x344961:0x372d36;
            p.quad([k*7,151,7],[k*16,144,10],[k*11,135,15],[k*6,140,14],c);
            p.tri([k*11,135,15],[k*6,140,14],[k*4,120,15],c);
            p.strip([k*7,151,8],[k*15,144,11],.86,trim,.4);
        }
        p.box(13,130,13,6,1.5,1,brass,.55);
    }
    p.rings(0,93,0,[[0,17,12],[5,16.7,12]],ink);
    p.box(0,96,12,8,5,2,alloy,.6);
    p.box(0,96,13.3,6,3,.8,steel);
    p.box(-14,94,7,7,12,6,hide);
    p.box(-14,97,10,7,4,1,copper);
}

function sleeve(p,style,fore) {
    const {jacket,trim}=style;
    if(fore){
        p.rings(0,0,0,[[-27,3.8],[-19,5],[-16,5.6],[-14,5],[-9,6],[-3,5.8],[2,5]],jacket,.15,9);
        p.cyl(0,-27,0,4.35,5,ink);
        p.cyl(0,-24,0,4.6,1.3,trim,.4);
        p.cyl(0,-20,0,5.2,.7,steel);
        return;
    }
    p.rings(0,0,0,[[-33,5],[-27,5.6],[-25,6.6],[-23,5.8],[-17,6.7],[-12,7],[-6,8],[0,7],[4,4]],jacket,.12,10);
    p.cyl(0,-13,0,7.3,1.2,trim,.2);
    p.cyl(0,-17,0,7,3.8,ink,.1);
    p.box(0,-16,6.6,8,8,1.2,ink);
    p.box(0,-16,7.4,6.4,6,.45,trim,.3);
    p.box(0,-15,7.7,5.6,3,.4,0x293449);
    p.cyl(0,-4,0,8.2,.9,steel,.2);
    p.cyl(0,-18,0,7,.5,alloy);
    p.cyl(0,-7,0,8.1,1,ink);
    p.orb(0,-31,0,5.6,5.5,5.6,rubber);
}

export function tablet(p) {
    p.box(0,0,0,24,16,1.8,ink);
    p.box(0,0,1,21,13,.4,0x224466);
    p.box(0,0,-1,22,14,.5,steel);
    p.box(0,0,-1.4,20,12,.5,rubber);
    for(const i of [-1,1]){
        p.box(i*11,0,0,1.3,16,2.4,brass,.7);
        p.box(i*7,5,-2,4,.65,.3,cyan,2);
    }
    for(let i=0;i<5;i++)p.box(-5,-4+i*2,1.3,9-i,.65,.2,cyan,2);
    p.box(6,1,1.25,5,7,.2,cyan,2);
    p.box(0,0,-2,6,2,.4,0x6abdda,2);
}

export function tumbler(p,x,y,z) {
    p.cyl(x,y,z,4,1,alloy,.7);
    p.cyl(x,y+1,z,3.7,7,0xbc5915,.58);
    p.cyl(x,y+6,z,3.85,1,gold,2);
    p.cyl(x,y+8,z,4,1,steel,.8);
    p.cyl(x,y+8.8,z,4,.45,alloy,.6);
    p.cyl(x,y+9.3,z,3.5,.1,hide);
    p.strip([x-2,y+2,z+3.4],[x-2,y+7,z+3.4],.6,0xffefa8,2);
}

const down=new T.Vector3(0,-1,0);
function limb(parent,mat,draw) {
    const mesh=part(parent,mat,draw), direction=new T.Vector3();
    return (a,b,length)=>{
        mesh.position.copy(a);
        direction.subVectors(b,a);
        mesh.scale.y=direction.length()/length;
        mesh.quaternion.setFromUnitVectors(down,direction.normalize());
    };
}

// The elbow hinges around the shoulder-to-wrist axis. Keep the hands on
// the prop as it moves instead of swinging the entire figure as one unit.
function arm(body,mat,style,k) {
    const upper=limb(body,mat,p=>sleeve(p,style,false));
    const lower=limb(body,mat,p=>sleeve(p,style,true));
    const skin=style.worker?rubber:style.skin;
    const hand=part(body,mat,p=>{
        p.rings(0,0,0,[[-4,2.7,2],[-1,3.4,2.7],[3,3,2.4],[4,2,1.8]],skin,0,8);
        for(let i=0;i<4;i++){
            const l=i===3?1.95:2.55;
            p.orb(-k*l,2.25-i*1.5,2.1,l+.68,.84,1.17,skin,0,6);
        }
        p.orb(-k*3,2.6,-.6,1.8,1.44,2.5,skin);
    });
    const shoulder=new T.Vector3(k*20,139,0),elbow=new T.Vector3(),wrist=new T.Vector3();
    const axis=new T.Vector3(),bend=new T.Vector3();
    return (x,y,z)=>{
        wrist.set(x,y,z);
        axis.subVectors(wrist,shoulder);
        const length=axis.length();
        axis.normalize();
        bend.set(k*.32,-1,-.43);
        bend.addScaledVector(axis,-bend.dot(axis)).normalize();
        const along=Math.min(32,(length*length+32*32-29*29)/(2*length));
        elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,32*32-along*along)));
        upper(shoulder,elbow,31);
        lower(elbow,wrist,28);
        hand.position.copy(wrist);
        hand.rotation.set(.16-.45*axis.y,-k*.21,k*.14);
    };
}
function leg(parent,mat,k,seated) {
    const thigh=limb(parent,mat,p=>{
        p.rings(0,0,0,[[-42,6.6],[-29,7.4],[-14,9],[0,9.5]],rubber,0,8);
        p.rings(0,0,0,[[-30,7.6,8],[-29,7.2,7.4],[-26,8.4,8.7],[-24,7.6,8]],0x30374a,0,8);
        p.box(k*7,-20,0,4,13,12,0x384458);
        p.box(k*7,-16,0,4.5,3,13,ink);
        p.orb(0,-41,1,7,8,7.8,ink,0,8);
    });
    const shin=limb(parent,mat,p=>{
        p.rings(0,0,0,[[-41,5],[-28,6.5],[-16,7],[-8,6],[1,6.2]],rubber,0,8);
        p.cyl(0,-42,0,6,16,ink,0,8);
        p.cyl(0,-30,0,6.5,2,brass,.3,8);
    });
    const boot=part(parent,mat,p=>{
        p.box(0,2,4,12,4,24,ink);
        p.rings(0,4,4,[[0,6.5,13],[4,6.3,13],[8,5,7,-4]],0x26282a,.3,8);
    });
    const hip=new T.Vector3(k*8,88,0),knee=new T.Vector3(),heel=new T.Vector3();
    return (step,lift)=>{
        knee.set(k*10,49+lift*.55,step*.54+4+lift*1.7);
        heel.set(k*12,8+lift,step);
        if(seated){
            hip.y=81;
            knee.set(k*14,k<0?66:53,k<0?38:29);
            heel.set(k*14,k<0?29:9,k<0?19:43);
        }
        boot.position.set(heel.x,heel.y-8,heel.z);
        boot.rotation.y=k*.22;
        thigh(hip,knee,41);shin(knee,heel,41);
    };
}

export function actor(parent,mat,id) {
    const rin=id==='rin-vek',mara=id==='mara-vek',worker=id==='worker';
    const patron=id==='lane-patron',hauler=id==='stock-traffic';
    const style={rin,mara,worker,skin:worker?0x87523b:patron?0x965839:0xc48355,
        jacket:rin?0x283952:mara?0x2a2931:worker?0x96511e:id==='crew'?0x36505b:patron?0x48503a:hauler?0x894435:0x643333,
        trim:worker?0xe9bb55:mara?0xb37736:rin?0x9c6636:brass};
    const root=group(parent),body=group(root),head=group(body,0,148.5,6.6);
    part(body,mat,p=>uniform(p,style));
    let face;
    if(rin||mara){
        face=createVekHead(head,mat,id);
        const g=face.mesh.geometry;
        g.setAttribute('pigment',g.attributes.aC);
        g.setAttribute('shine',new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(.12),1));
        face.mesh.position.set(0,12,-2.5);
        face.mesh.scale.setScalar(113);
        body.scale.x=.92;
    }
    else part(head,mat,p=>{
        p.rings(0,0,0,[[0,5,6,2],[5,8,9],[14,9,10],[22,9,9],[25,6,6]],style.skin);
        if(patron){
            // Weathered prospector in an upturned hat and a wool scarf.
            p.rings(0,17,-1,[[0,18,16],[1.3,18.5,16],[2,11,12],[9,9,10],[10,7,8]],0x68422b,.24,16);
            p.cyl(0,19,-1,11,2,hide,.5);
            p.box(-5,20,9,3,2,1,brass,.6);
            p.rings(0,-2,1,[[0,4,5,4],[4,7,8,2],[9,8.4,9]],0xa39a89);
            p.box(0,9,10,2.4,4,2,style.skin);
            for(const k of [-1,1]){
                p.box(k*4,13.2,9,5.6,1.3,2,hide);
                p.box(k*4,12,9.3,3,1,1.6,ink);
            }
            p.rings(0,-4,0,[[0,11,10],[3,12,13],[7,10,11]],0x994735);
            return;
        }
        if(hauler){
            // The freighter pilot keeps her headset on between sorties.
            const hair=0x5d291d;
            p.orb(0,21,-2,10,7,11,hair);
            p.orb(0,26,-9,6.6,6.8,7,hair);
            for(const k of [-1,1]){
                p.orb(k*8,15,-2,3,9,9,hair);
                p.box(k*4,13.7,9,5,1.2,1.4,hide);
                p.box(k*4,11.9,9,3,1,1.8,ink);
                p.box(k*10,12,0,4,9,8,rubber);
                p.box(k*12,12,0,2,6,6,brass,.7);
            }
            p.box(0,8.7,9.8,2,4,1.9,style.skin);
            p.box(0,5.4,10,5,1.4,1,0x793327);
            p.strip([-10,10,6],[-5,4,12],1.2,steel);
            p.box(-4,4,12,4,2,2,ink);
            p.rings(0,0,0,[[-1,6,7,2],[4,8.2,9.6]],rubber);
            return;
        }
        p.orb(0,21,-1,10,7,11,worker?brass:ink);
        p.box(0,18,6,20,2,13,worker?brass:rubber);
        p.box(0,12,9,16,5,2,ink,.5);
        p.box(-3,13,10.3,7,1,.4,cyan,2);
        for(const k of [-1,1])p.box(k*9,13,0,4,10,9,steel,.6);
        p.rings(0,0,0,[[-1,6,7,2],[6,8.2,9.6]],worker?rubber:hide);
    });
    const left=arm(body,mat,style,-1), right=arm(body,mat,style,1);
    const legs=[leg(root,mat,-1,rin),leg(root,mat,1,rin)];
    const device=rin||id==='crew';
    const prop=worker?null:part(body,mat,p=>device?tablet(p):tumbler(p,0,-4,0));
    const cloth=mara?part(body,mat,p=>{
        p.rings(0,0,0,[[-10,1,1,0,4],[-9,3,2,0,4],[-4,3,3,1,4],[1,4,4],[5,5,3]],0xb6c1c6);
        p.cyl(0,-2,0,4.3,1,0x793726);
    }):null;
    let attention=0;
    function pose(t,engaged=false,stride=0) {
        const beat=sin(t*1.8),nod=sin(t*.93), glance=sin(t*.64+1);
        face?.updateLids(t+id.length*1.7);
        attention+=((engaged?1:0)-attention)*.18;
        // Tip the torso about the pelvis. Boots and the seat stay planted.
        const lean=rin?.18-.13*attention:mara?.085-.06*attention:0;
        const cant=worker?0:rin?-.048:mara?.042:.065;
        body.rotation.set(lean,nod*.046,cant,'ZXY');
        body.position.set(88*sin(cant), (rin?81:88)-88*cos(lean)+(worker?Math.abs(sin(stride))*1.6:beat*.38),-88*sin(lean));
        head.rotation.y=(glance*.13)*(1-attention)+(mara?.035:rin?-.13-attention*.36:.16);
        head.rotation.z=nod*.034-cant*.52;
        head.rotation.x=(device?.16+.13*glance:mara?.09+.09*nod:0)*(1-attention)-.13*attention+beat*.017;
        if(worker){
            for(const [index,k] of [[0,-1],[1,1]]) {
                const s=sin(stride)*k,lift=Math.max(0,cos(stride)*k);
                legs[index](s*23,lift*10);
                (k<0?left:right)(k*23,86+lift*4,-s*20+5);
            }
        } else {
            legs[0](-6,0);legs[1](6,0);
            if(device){
                const x=rin?3:0,y=(rin?108:115)+beat*.94-3*attention,z=35+glance;
                prop.position.set(x,y,z);
                prop.rotation.x=(rin?.81:.44)+nod*.055;
                prop.rotation.y=rin?.14:0;
                left(x-12,y-1,z+2);
                // A short tap with the free hand, then back to the bezel.
                const tap=rin?Math.max(0,cos(t*1.67))**8:0;
                right(x+12-7*tap,y+1+2*tap,z-1-3*tap);
            } else if(mara){
                const x=-5+nod*3,y=114+beat*1.8,z=33;
                prop.position.set(x,y,z);prop.rotation.z=beat*.12;
                left(x-5,y-2,z);
                right(x+6+cos(t*3)*1.8,y+5+sin(t*3)*1.8,z+1);
                cloth.position.set(x+2,y+5+sin(t*3)*1.9,z+3);
                cloth.rotation.z=sin(t*3)*.4;
            } else {
                const raise=Math.max(0,cos(t*.65))**5;
                const y=114+raise*35,z=28-raise*12;
                prop.position.set(-7,y,z);prop.rotation.z=-raise*.35;
                left(-12,y,z);right(16,101,12);
            }
        }
    }
    pose(0);
    return {root,pose};
}
