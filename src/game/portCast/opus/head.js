// Fitted heads with painted skin. Shape and paint share one unwrap, so the
// brow, lids and lips of a portrait stay on the same points while they move.
import * as T from 'three';
import {Build,K,paint,tint,smooth} from '../../opusHelixKit.js';

const {abs,sin,cos,min,max,round,exp,floor,PI}=Math;
const NAMES=['rin','mara','gage','suki','pearl','amos','cass','man','woman'];
const ACTIONS=['blinkL','blinkR','squint','browL','browR','frown','inner','smile','open','press'];
const SKINS=['rin','mara','man','woman'];
const mix=(a,b,t)=>a+(b-a)*t;

export async function loadHeads(){
    const archive=new URL('./heads.bin',import.meta.url);
    const loader=new T.TextureLoader();
    const [response,...maps]=await Promise.all([fetch(archive),
        ...SKINS.map(name=>loader.loadAsync(new URL(name+'.webp',archive).href))]);
    if(!response.ok)throw Error('Helix heads could not be loaded');
    const data=new Int16Array(await response.arrayBuffer());
    let at=0;
    const take=n=>data.subarray(at,at+=n);
    const [count,quads,people,actions]=take(5);
    if(people!==NAMES.length||actions!==ACTIONS.length)throw Error('Invalid head data');
    const faces=take(quads*4),uv=Float32Array.from(take(count*2),v=>v/30000);
    // The unwrap closes at the back of the head. Give the faces across that
    // seam their own corners beyond the right edge of the painting.
    const source=Array.from({length:count},(_,i)=>i),turn=new Map(),index=[];
    for(let i=0;i<faces.length;i+=4){
        const f=[...faces.subarray(i,i+4)],u=f.map(k=>uv[k*2]);
        const wrap=max(...u)-min(...u)>.5;
        const g=f.map((k,j)=>{
            if(!wrap||u[j]>.5)return k;
            if(!turn.has(k)){turn.set(k,source.length);source.push(k);}
            return turn.get(k);
        });
        index.push(g[0],g[1],g[2],g[0],g[2],g[3]);
    }
    const heads={};
    for(const name of NAMES){
        const xyz=Float32Array.from(take(count*3),v=>v*1e-5),eyes=Float32Array.from(take(8),v=>v*1e-5);
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.BufferAttribute(xyz,3));
        g.setIndex([...index].map(k=>source[k]));
        g.computeVertexNormals();
        heads[name]={name,xyz,normals:g.attributes.normal.array,eyes,shell:shellOf(xyz)};
    }
    const raw=ACTIONS.map(()=>{
        const [n]=take(1);
        return take(n*4);
    });
    // Moving skin first. A frame then uploads the face and throat but not
    // the scalp, ears and nape.
    const moving=new Uint8Array(count);
    for(const list of raw)for(let i=0;i<list.length;i+=4)moving[list[i]]=1;
    for(const {xyz} of Object.values(heads))for(let i=0;i<count;i++)if(throatWeight(xyz[i*3+1],xyz[i*3+2])<.995)moving[i]=1;
    const order=source.map((_,i)=>i).sort((a,b)=>moving[source[b]]-moving[source[a]]||a-b),place=[];
    order.forEach((old,i)=>{place[old]=i;});
    const over=Uint8Array.from(order,old=>old>=count?1:0),copies=Array.from({length:count},()=>[]);
    order.forEach((old,i)=>copies[source[old]].push(i));
    const moves={};
    ACTIONS.forEach((name,n)=>{
        const list=[];
        for(let i=0;i<raw[n].length;i+=4){
            const [k,x,y,z]=raw[n].subarray(i,i+4);
            for(const v of copies[k])list.push(v,x*1e-5,y*1e-5,z*1e-5);
        }
        moves[name]=Float32Array.from(list);
    });
    const vertices=order.map(old=>source[old]);
    if(at!==data.length)throw Error('Invalid head data');
    const skins={};
    SKINS.forEach((name,i)=>{
        const map=skins[name]=maps[i];
        map.wrapS=T.RepeatWrapping;map.anisotropy=4;
        map.colorSpace=T.NoColorSpace;
    });
    return {heads,moves,uv,source:vertices,over,movers:vertices.filter(k=>moving[k]).length,index:index.map(i=>place[i]),skins};
}

// 0 stays with the shoulders, 1 with the skull.
const throatWeight=(y,z)=>smooth(-.155,-.072,y+.9*max(0,z-.018));
// Distance from the middle of the skull to the scalp in any direction.
// Hair and hats sit on this shell instead of on a generic ellipsoid.
function shellOf(xyz){
    const cy=.012,cz=.002,nu=36,nv=18,table=new Float32Array(nu*(nv+1)),points=[];
    for(let i=0;i<xyz.length;i+=3){
        const x=xyz[i],y=xyz[i+1]-cy,z=xyz[i+2]-cz;
        if(abs(x)>.069&&y<.024&&y>-.075&&z<.02||y<-.09)continue;
        const r=Math.hypot(x,y,z);
        if(r>.05)points.push(x/r,y/r,z/r,r);
    }
    for(let j=0;j<=nv;j++)for(let i=0;i<nu;i++){
        const a=i/nu*2*PI,e=(j/nv-.5)*PI,X=sin(a)*cos(e),Y=sin(e),Z=cos(a)*cos(e);
        let sum=0,all=0;
        for(let k=0;k<points.length;k+=4){
            const d=X*points[k]+Y*points[k+1]+Z*points[k+2];
            if(d<.93)continue;
            const w=exp((d-1)*130);sum+=w*points[k+3];all+=w;
        }
        // Removing the ears can leave an empty sample at the temple.
        // Use the nearest surrounding scalp rather than a zero radius,
        // which sends a whole strip of hair or a hat band into the skull.
        if(!all)for(let k=0;k<points.length;k+=4){
            const d=X*points[k]+Y*points[k+1]+Z*points[k+2];
            const w=exp((d-1)*32);sum+=w*points[k+3];all+=w;
        }
        table[j*nu+i]=sum/all;
    }
    // Azimuth runs from the face to the wearer's left, both in degrees.
    return (az,el,lift=0)=>{
        const u=((az/360)%1+1)%1*nu,v=min(nv-.001,max(0,(el/180+.5)*nv));
        const i=floor(u)%nu,j=floor(v),n=(i+1)%nu,s=u-floor(u),t=v-j;
        const r=mix(mix(table[j*nu+i],table[j*nu+n],s),mix(table[(j+1)*nu+i],table[(j+1)*nu+n],s),t)+lift;
        const a=az*PI/180,e=el*PI/180;
        return [r*sin(a)*cos(e),cy+r*sin(e),cz+r*cos(a)*cos(e)];
    };
}

// The painted skin runs through the shared room shader. Only the base
// colour changes, so lamps, haze and the pixel resolve all stay the same.
const painted=new WeakMap();
const BASE='vec3 base=lin(vC.rgb),c;';
const LIGHT='vec3 light=mix(vec3(.32,.33,.48),vec3(1.52,1.42,1.37),plane);';
function skinMaterial(m,name,map){
    let set=painted.get(m);
    if(!set){
        painted.set(m,set={});
        m.addEventListener('dispose',()=>{
            for(const k of Object.values(set))k.dispose();
            painted.delete(m);
        });
    }
    if(set[name])return set[name];
    const neutral=name==='man'||name==='woman';
    if(!m.fragmentShader.includes(BASE)||!m.fragmentShader.includes(LIGHT))throw Error('Room shader changed: the painted skin needs its base colour hook');
    const fragmentShader=m.fragmentShader
        .replace('uniform sampler2D tGrit;','uniform sampler2D tGrit; uniform sampler2D tFace; uniform vec3 uFace;')
        .replace(BASE,`${BASE}
    bool face=k==5&&seed<-.5;
    if(face){
        vec3 q=texture2D(tFace,vU.xy).rgb;
        ${neutral?`// Only the skin is packed at 62% intensity. The eye tiles below it are full colour.
        if(vU.y>.16){
            q=mix(q,vec3(.62),-1.-seed);
            // Feather silver into the painted hairs, retaining the dark
            // roots and avoiding a rectangular patch above each eyelid.
            float brow=(1.-smoothstep(.13,.31,q.g))*(1.-smoothstep(.057,.081,abs(abs(vU.x-.5)-.0985)))
                        *smoothstep(.650,.665,vU.y)*(1.-smoothstep(.708,.726,vU.y));
            q=min(q*1.613*vC.rgb,vec3(1.));
            q+=vec3(.43,.39,.33)*brow*wear;
        }else{
            // The eye tiles include their own highlights and lid shadow.
            q*=vec3(.84,.80,.77)+.25*smoothstep(.78,.97,q.r);
        }
        wear=0.;`:''}
        ${name==='rin'?`// Let the moving brows carry the expression. Soften the portrait's
        // painted crease above the bridge while preserving the eyebrow scar.
        float crease=(1.-smoothstep(.016,.043,abs(vU.x-.5)))*(1.-smoothstep(.015,.040,abs(vU.y-.669)));
        q=mix(q,vec3(.75,.445,.20),.67*crease);`:''}
        base=lin(q)*uFace;
    }`)
        // The portrait already carries its own soft shading.
        .replace(LIGHT,`${LIGHT} if(face)light=mix(light,vec3(1.07,.99,.95),${neutral?'.24':'.42'});`);
    const k=new T.ShaderMaterial({vertexShader:m.vertexShader,fragmentShader,defines:{...m.defines},
        uniforms:{...m.uniforms,tFace:{value:map},uFace:{value:neutral?new T.Vector3(.91,.88,.83):name==='rin'?new T.Vector3(.90,1.02,1.16):new T.Vector3(.98,1.08,1.20)}}});
    return set[name]=k;
}

const EYE=[[79,79],[237,79],[395,79]].map(([x,y])=>[x/1024,y/1024]);
const span=75/1024,ring=9,spokes=18;
function eyeball(b,[x,y,z,r],tile){
    const [cu,cv]=EYE[tile],start=b.count,p=paint(0xffffff,K.skin,.5);
    b.seed=-1;
    for(let i=0;i<=ring;i++)for(let j=0;j<=spokes;j++){
        const e=i/ring*1.12,a=j/spokes*2*PI,s=sin(e),nx=s*cos(a),ny=s*sin(a),nz=cos(e);
        const k=min(.96,s*r/.0133);
        b.v(x+nx*r,y+ny*r,z+nz*r,nx,ny,nz,cu+span*k*cos(a),cv+span*k*sin(a),p);
    }
    for(let i=0;i<ring;i++)for(let j=0;j<spokes;j++){
        const a=start+i*(spokes+1)+j,c=a+spokes+1;
        b.addFace(a,c,c+1);b.addFace(a,c+1,a+1);
    }
    return {from:start*3,to:b.count*3,centre:[x,y,z]};
}

const hash=n=>{const s=sin(n*127.1+311.7)*43758.5453;return s-floor(s);};
// Lids close fast, open slower and now and then blink twice.
function blinkAt(t){
    const beat=3.4,n=floor(t/beat);
    let close=0;
    for(const k of [n-1,n]){
        const at=(k+.12+.7*hash(k))*beat,u=t-at;
        for(const s of hash(k+.5)>.78?[0,.27]:[0])close=max(close,smooth(0,.075,u-s)*(1-smooth(.10,.27,u-s)));
    }
    return close;
}
// Small quick eye movements between held glances.
function dart(t,seed){
    const beat=.83,n=floor(t/beat),u=t/beat-n,at=k=>[(hash(k+seed)-.5),(hash(k*1.7+seed+9)-.5)];
    const a=at(n-1),b=at(n),s=smooth(0,.07,u);
    return [mix(a[0],b[0],s),mix(a[1],b[1],s)];
}

// The spine bends the finished torso once. Send the lower throat through the
// torso's builder without faces, so it can be read back in the same shape.
const MARK=-7;
export function pinThroat(b,cast,o){
    const {xyz}=cast.heads[o.face],{source}=cast,ids=[];
    b.seed=MARK;
    const start=b.count;
    source.forEach((k,i)=>{
        const p=[xyz[k*3],xyz[k*3+1],xyz[k*3+2]],[x,y,z]=o.fit(...p)??p;
        if(y>-.066||y<o.low-.02)return;
        ids.push(i);b.v(x,y+1.582,z+.018,0,1,0,0,0,o.look);
    });
    b.next();
    return {start,ids};
}
function readThroat(figure,{start,ids}){
    for(const {geometry:g} of figure.inner.children){
        const uv=g?.attributes.aUv;
        if(!uv||uv.count<start+ids.length||uv.getZ(start)!==MARK)continue;
        const p=g.attributes.position,n=figure.neck.position;
        return new Map(ids.map((k,i)=>[k,[p.getX(start+i)-n.x,p.getY(start+i)-n.y,p.getZ(start+i)-n.z]]));
    }
    return new Map();
}
const rotation=new T.Matrix4(),own=new T.Matrix4(),quat=new T.Quaternion(),euler=new T.Euler(),p0=new T.Vector3();
// Build one head. hair(b,shell) adds the groom on top of the skin.
export function buildHead(parent,material,id,cast,o,detail=1){
    const {heads,moves,uv,source,over,movers,index,skins}=cast,face=heads[o.face],{xyz,normals:n}=face;
    const b=new Build(71),neutral=o.skinMap==='man'||o.skinMap==='woman';
    const low=o.low??-.124,scalp=o.scalp??0,hair=o.hair,skin=neutral?o.skin:paint(0xffffff,K.skin,.17);
    const arch=o.face==='pearl'||o.face==='cass'?.010:o.face==='suki'?.004:.006;
    const thickness=o.face==='amos'||o.face==='suki'?.32:o.face==='gage'?.10:.21;
    b.seed=-1;
    for(const k of source){
        const i=k*3,fit=o.fit?.(xyz[i],xyz[i+1],xyz[i+2]),[x,y,z]=fit??[xyz[i],xyz[i+1],xyz[i+2]];
        let c=skin;
        if(neutral){
            // Clipped roots around the hairline, above and behind the ear.
            const root=smooth(-.061,-.049,y-.070*smooth(-.062,.003,z)-.062*smooth(.022,.074,z));
            const jaw=o.beard?smooth(.036,.058,abs(x))*smooth(-.012,-.044,y)*smooth(-.03,.0,z)+smooth(-.078,-.094,y)*smooth(.02,.05,z):0;
            const cheekLine=mix(-.077,-.026,smooth(.025,.062,abs(x)));
            const whiskers=o.beard>1?smooth(.012,-.004,y-cheekLine)*smooth(.008,.025,z):0;
            const h=max(root*scalp,.56*min(1,jaw)*(o.beard??0),.88*whiskers);
            // Soft occlusion beneath the jaw and at the roots. Keep a little
            // skin between the hairline and the last row of locks.
            const throat=smooth(-.072,-.110,y)*smooth(.078,.046,z);
            const shade=1-.28*throat-.11*smooth(.018,.056,y)*scalp;
            c={...skin,r:mix(skin.r,hair.r,h)*shade,g:mix(skin.g,hair.g,h)*shade,b:mix(skin.b,hair.b,h)*shade,w:o.grey?.86:0};
        }
        c=tint(c,1-.30*smooth(-.105,-.150,y)*smooth(.03,-.02,z)-.34*smooth(-.088,-.118,y)*smooth(-.17,-.125,y)*smooth(.075,.05,z));
        // Tuck the throat of the shared mesh inside collars cut for it.
        const tuck=o.slim?1-o.slim*smooth(-.069,-.111,y)*smooth(.065,.037,z):1;
        const u=uv[k*2],v=1-(1-max(.035,uv[k*2+1]))*.84;
        if(neutral){
            // Fade out the old painted black hairline and dotted nape.
            // The fitted mesh and vertex colours supply the actual hair.
            // Store the blend in the unused part of the skin's negative seed.
            const d=abs(u-.5);
            const forehead=smooth(.738,.803,v);
            const temple=smooth(.166,.226,d)*smooth(.585,.655,v);
            const nape=smooth(.286,.355,d);
            const cheek=.56*smooth(.104,.151,d)*smooth(.58,.50,v)*smooth(.31,.43,v);
            b.seed=-1-max(o.widowsPeak?0:forehead,temple,nape,cheek);
        }
        // Lift the painted inside brow along with the relaxed brow shape.
        const relax=o.face==='rin'?.009*smooth(.119,.038,abs(u-.5))*smooth(.053,.010,abs(v-.676)):0;
        // Tailor the shared brow paint to the brow ridge at build time.
        // Leave the eyelids, eyes and the animated mouth exactly registered.
        let sample=v-relax;
        if(neutral&&v>.637&&v<.765){
            const d=abs(u-.5),band=smooth(.637,.665,v)*smooth(.765,.71,v)*smooth(.196,.14,d);
            const inner=smooth(.120,.038,d),peak=o.skinMap==='man'?.686:.680;
            sample+=band*((v-peak)*thickness+arch*inner+.003*(o.frown??0));
        }
        b.v(x*tuck,y,z*tuck,n[i],n[i+1],n[i+2],u+over[b.count],sample,c);
    }
    for(let i=0;i<index.length;i+=3){
        const f=[index[i],index[i+1],index[i+2]];
        if(f.some(k=>xyz[source[k]*3+1]<low||o.bib&&xyz[source[k]*3+1]<-.125&&(abs(xyz[source[k]*3])>o.bib||xyz[source[k]*3+2]<-.028)))continue;
        b.addFace(...f);
    }
    const eyes=[0,4].map(k=>eyeball(b,face.eyes.subarray(k,k+4),o.eye??0));
    const body=b.count;
    b.next();
    // Reduce only hair and accessory subdivisions on small screens.
    // Facial animation depends on the exact ordering of the earlier vertices.
    b.detail=detail;
    b.wearer=face;
    o.dress?.(b,face.shell,face);
    const mesh=b.mesh(skinMaterial(material,o.skinMap,skins[o.skinMap]),parent);
    mesh.name=id+'-head';
    o.extras?.(mesh,face.shell,face);

    const g=mesh.geometry,pos=g.attributes.position,all=pos.array,rest=all.slice();
    pos.setUsage(T.DynamicDrawUsage);
    const moving=g.userData.expressionVertices=new Uint8Array(pos.count),count=source.length;
    // Which part of the throat stays with the shoulders.
    const throat=[],changed=new Uint8Array(count);
    for(let i=0;i<count;i++){
        const y=rest[i*3+1],z=rest[i*3+2],w=throatWeight(y,z);
        if(w<.995&&y>low-.02){throat.push(i,w);changed[i]=1;}
    }
    for(const list of Object.values(moves))for(let i=0;i<list.length;i+=4)changed[list[i]]=1;
    for(let i=0;i<count;i++)moving[i]=changed[i];
    moving.fill(1,count,body);
    // The roots turn with the scalp. Below the collar each braid lies
    // against the coat, so a glance shouldn't pull it through the chest.
    const braids=[];
    for(const [from,to] of b.plaits??[])for(let i=from;i<to;i++){
        const w=smooth(-.035,-.121,rest[i*3+1]);
        if(w>0){braids.push(i,w);moving[i]=1;}
    }
    // Long locks trail the head a little.
    const loose=[];
    if(o.sway)for(let i=body;i<pos.count;i++){
        const w=o.sway(rest[i*3],rest[i*3+1],rest[i*3+2]);
        if(w>.02){loose.push(i,w);moving[i]=1;}
    }
    const looseFrom=loose.length?loose[0]*3:0,looseTo=loose.length?loose.at(-2)*3+3:0;
    const offset=new Float32Array(count*3),state={},seed=o.phase??id.length*3.7;
    const side=new Float32Array(count);
    for(let i=0;i<count;i++)side[i]=smooth(-.012,.012,rest[i*3]);
    const lean=o.smirk??0,lag={x:0,z:0,vx:0,vz:0,yaw:null,shown:0};
    function add(name,v,left=1,right=1){
        if(v<.0005&&v>-.0005)return;
        const d=moves[name];
        for(let i=0;i<d.length;i+=4){
            const k=d[i],w=v*mix(right,left,side[k]);
            offset[k*3]+=d[i+1]*w;offset[k*3+1]+=d[i+2]*w;offset[k*3+2]+=d[i+3]*w;
        }
    }
    let key='',gaze='',turned='',last=null,pinned;
    function updateLids(t,look=0,brow=0,smile=0,close=0){
        const sip=this?.sip??0,free=1-smooth(0,.12,sip);
        const [dx,dy]=dart(t,seed),sx=round((look*.17+dx*.085)*200)/200,sy=round((dy*.075-.03*(this?.look??0))*200)/200;
        const mood=.5+.5*sin(t*.37+seed),blink=max(close,blinkAt(t+seed),o.hood??0);
        smile=max(o.warmth??0,smile)*free;
        const q=v=>round(v*64)/64;
        state.blink=q(blink);state.smile=q(smile*(o.grin??.62));state.brow=q(brow+(o.lift??0));
        state.press=q(.24*free*smooth(.86,1,sin(t*.61+seed*2)));state.frown=q((o.frown??0)*(1-smile)+.07*mood*(1-min(1,abs(brow))));
        const next=Object.values(state).join();
        const neck=this?.neck;
        // A still head shifts its weight. The offset goes when a glass is at
        // the lips, because the rim is placed on the lower lip.
        if(neck)mesh.rotation.set((.012*sin(t*.83+seed)+.010*sin(t*.31))*free,.018*sin(t*.47+seed*1.3)*free,(.014*sin(t*.39+seed)-.020*(o.tilt??0))*free);
        const pose=neck?[neck.rotation.x,neck.rotation.y,neck.rotation.z,mesh.rotation.x,mesh.rotation.y,mesh.rotation.z].map(v=>round(v*320)).join():'';
        if(next!==key||pose!==turned){
            key=next;turned=pose;offset.fill(0);
            // The upper lids follow the pupils and a smile lifts the lower ones.
            add('blinkL',max(0,state.blink));add('blinkR',max(0,state.blink));
            add('squint',.42*state.smile*(1-state.blink)+(o.squint??0)*(1-state.blink));
            add('browL',.62*state.brow*(o.raise?.[0]??1));add('browR',.62*state.brow*(o.raise?.[1]??1));
            add('inner',.25*max(0,state.brow)+(o.inner??0));add('frown',state.frown);
            add('smile',state.smile,1+lean,1-lean);add('press',state.press);
            for(let i=0;i<movers;i++)if(changed[i]){
                const j=i*3;
                all[j]=rest[j]+offset[j];all[j+1]=rest[j+1]+offset[j+1];all[j+2]=rest[j+2]+offset[j+2];
            }
            if(neck){
                rotation.makeRotationFromQuaternion(quat.setFromEuler(neck.rotation)).transpose();
                own.makeRotationFromQuaternion(quat.setFromEuler(mesh.rotation)).transpose();
                const h=mesh.position;
                pinned??=o.pin?readThroat(this,o.pin):new Map();
                for(let i=0;i<throat.length;i+=2){
                    const j=throat[i]*3,w=throat[i+1];
                    const q=pinned.get(throat[i]);
                    if(q)p0.set(...q);else p0.set(all[j],all[j+1],all[j+2]).add(h);
                    p0.applyMatrix4(rotation).sub(h).applyMatrix4(own);
                    all[j]=mix(p0.x,all[j],w);all[j+1]=mix(p0.y,all[j+1],w);all[j+2]=mix(p0.z,all[j+2],w);
                }
                if(braids.length){
                    for(let i=0;i<braids.length;i+=2){
                        const j=braids[i]*3,w=braids[i+1];
                        p0.fromArray(rest,j).add(h).applyMatrix4(rotation).sub(h).applyMatrix4(own);
                        all[j]=mix(rest[j],p0.x,w);all[j+1]=mix(rest[j+1],p0.y,w);all[j+2]=mix(rest[j+2],p0.z,w);
                    }
                    pos.addUpdateRange(braids[0]*3,(braids.at(-2)-braids[0]+1)*3);
                }
            }
            pos.addUpdateRange(0,movers*3);pos.needsUpdate=true;
        }
        const aim=sx+','+sy;
        if(aim!==gaze){
            gaze=aim;own.makeRotationFromEuler(euler.set(-sy,sx,0));
            for(const {from,to,centre} of eyes){
                for(let i=from;i<to;i+=3){
                    p0.fromArray(rest,i);p0.x-=centre[0];p0.y-=centre[1];p0.z-=centre[2];
                    p0.applyMatrix4(own);
                    all[i]=p0.x+centre[0];all[i+1]=p0.y+centre[1];all[i+2]=p0.z+centre[2];
                }
            }
            pos.addUpdateRange(eyes[0].from,eyes[1].to-eyes[0].from);pos.needsUpdate=true;
        }
        if(loose.length&&neck){
            const yaw=neck.rotation.y+(this.torso?.rotation.y??0),roll=neck.rotation.z+(this.torso?.rotation.z??0);
            const dt=last==null?0:t-last;
            if(lag.yaw==null||dt<=0||dt>.25){lag.yaw=yaw;lag.roll=roll;lag.x=lag.z=lag.vx=lag.vz=0;}
            else{
                // A damped spring follows the head, stepped finely enough to
                // stay stable at 30 fps.
                const n=Math.ceil(dt/.012),h=dt/n,wx=-(yaw-lag.yaw)/dt,wz=-(roll-lag.roll)/dt;
                for(let i=0;i<n;i++){
                    lag.vx+=(wx*3-lag.x*70-lag.vx*7)*h;lag.x+=lag.vx*h;
                    lag.vz+=(wz*3-lag.z*70-lag.vz*7)*h;lag.z+=lag.vz*h;
                }
                lag.yaw=yaw;lag.roll=roll;
            }
            const x=max(-.3,min(.3,lag.x))*.06-mesh.rotation.z*.05-neck.rotation.z*.05+.0011*sin(t*.9),z=max(-.3,min(.3,lag.z))*.05;
            if(abs(x-lag.shown)>.0002||dt>.25){
                lag.shown=x;
                for(let i=0;i<loose.length;i+=2){
                    const j=loose[i]*3,w=loose[i+1];
                    all[j]=rest[j]+x*w;all[j+2]=rest[j+2]+z*w;
                }
                pos.addUpdateRange(looseFrom,looseTo-looseFrom);pos.needsUpdate=true;
            }
        }
        last=t;
        o.after?.(this,t);
    }
    return {mesh,updateLids};
}
