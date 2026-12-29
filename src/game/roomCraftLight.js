// Light thrown into a port by the ships that are really there. The pilot's
// hull carries its plume and landing lamps through the berth. Traffic outside
// shines in through the room's own gate or windows. Four moving sources at
// most, evaluated in the shared surface shader, with no lights to add to a room.
import * as T from 'three';

export const CRAFT_SLOTS=4;
const {min,max,abs,ceil,floor,exp,hypot,sin}=Math;
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t);};

// ---- Shader ---------------------------------------------------------------
// uCraftP: position and range. uCraftD: beam axis, its length setting how
// tight the beam is, and the share that spills outside it. uGate: corner and inverse size of the opening's mask.
// uGateN: the wall's normal into the room (x, z) and its distance.
// uGuide: ship z, running direction, movement at the berth, passing traffic.
export const CRAFT_UNIFORMS=`
uniform int uCraftN;uniform vec4 uCraftP[4],uCraftD[4];uniform vec3 uCraftC[4];
uniform sampler2D tGate;uniform vec4 uGate;uniform vec3 uGateN;`;
export const GUIDE_GLSL=`
uniform vec4 uGuide;uniform vec3 uPad;
// Approach lamps wait at a low standby. They run towards the gate for a
// departure and towards the pad for an arrival, and hold while a ship passes.
float guideRun(vec3 p){
    float t=fract(uGuide.y*(p.z+.3*p.x)*.105+uTime*1.7);
    return smoothstep(.45,.72,t)*(1.-smoothstep(.86,1.,t));
}
float guideLamp(vec3 p){
    float near=exp(-abs(p.z-uGuide.x)*.22);
    return .2+uGuide.z*(.22+1.15*guideRun(p)+.5*near)+uGuide.w*.5;
}
// The lamps set into each port's own pad join the same signal.
float padLamp(vec3 p){
    vec2 q=p.xz-uPad.xy;
    float on=step(p.y,.95)*step(dot(q,q),uPad.z*uPad.z);
    return mix(1.,.86+uGuide.z*(.05+1.25*guideRun(p))+uGuide.w*.38,on);
}`;
export const CRAFT_GLSL=`
// Share of a source reaching p. A source beyond the end wall can only shine
// through the opening, so the frame, its mullions and the sill throw a shadow.
float craftGate(vec3 p,vec3 s){
    float a=dot(s.xz,uGateN.xy)-uGateN.z,b=dot(p.xz,uGateN.xy)-uGateN.z;
    if(a>=0.)return 1.;
    // The yard outside keeps its own light, with a hint of the ship's.
    if(b<=0.)return .1;
    vec3 h=mix(s,p,a/(a-b));
    vec2 q=(vec2(dot(h.xz,vec2(uGateN.y,-uGateN.x)),h.y)-uGate.xy)*uGate.zw;
    vec2 e=step(vec2(0.),q)*step(q,vec2(1.));
    return texture(tGate,q).r*e.x*e.y;
}
float craftReach(int i,vec3 p,out vec3 l){
    l=uCraftP[i].xyz-p;float d=length(l);l/=d;
    float f=max(0.,1.-d/uCraftP[i].w);f*=f;
    if(f<=0.)return 0.;
    // The beam falls to a third at an angle of sqrt(2/tight).
    float tight=length(uCraftD[i].xyz);
    f*=mix(uCraftD[i].w,1.,exp(-max(0.,tight+dot(l,uCraftD[i].xyz))));
    return f*craftGate(p,uCraftP[i].xyz);
}
// Hand-painted light: five flat tones with a short dithered step between.
float craftTone(float v,float n){
    v=v*5.+(n-.5)*.22;
    return max(0.,(floor(v)+smoothstep(.34,.66,fract(v)))*.2);
}`;
// Runs with N, V, R, sharp, gloss and k in scope. The wash keeps the colour of
// the lamp on dark blue plating, where a plain product would turn it grey.
export const CRAFT_SURFACE=`
        vec3 wash=vec3(0.);
        for(int i=0;i<4;i++){
            if(i>=uCraftN)break;
            vec3 l;float f=craftReach(i,vP+N*.06,l);if(f<.004)continue;
            float face=max(0.,(dot(N,l)+.22)/1.22);
            // Floors meet an outside beam almost edge-on. Let them take it.
            if(k==10&&uCraftP[i].w>60.)face=max(face,.34);
            vec3 lit=uCraftC[i]*craftTone(min(1.2,f*face*2.2),ign(gl_FragCoord.xy));
            wash+=lit;
            // A polished deck draws the lamp out into a streak below it.
            vec3 a=k==10?vec3(1.,.3,1.):vec3(1.);
            float glint=pow(max(0.,dot(normalize(R*a),normalize(l*a))),k==10?46.:sharp*.5);
            spec+=uCraftC[i]*sqrt(f)*glint*gloss*(k==10?1.5:.9);
        }`;
export const CRAFT_WASH=`
            c+=wash*mix(base,vec3(.03+max(base.r,max(base.g,base.b))),.7);`;
// Dusty air in the opening shows the shaft itself. Desktop only.
export const CRAFT_AIR=`
    #ifdef CRAFT_AIR
    if(uCraftN>0&&k!=13){
        vec3 shaft=vec3(0.),l;
        for(int i=0;i<5;i++){
            vec3 p=cameraPosition+rd*L*(float(i)+j)*.2;
            for(int n=0;n<4;n++){if(n>=uCraftN)break;shaft+=uCraftC[n]*craftReach(n,p,l);}
        }
        c+=shaft*.2*min(L,26.)*.0016;
    }
    #endif`;

// ---- Openings ---------------------------------------------------------------
// Draw the end wall once, from the blocks that already shade the baked light.
// White is open. Each room therefore projects its real frame and mullions.
export function openingMask(solids,lo,hi){
    const w=hi[0]-lo[0],h=hi[1]-lo[1],nx=160,ny=max(48,min(128,ceil(nx*h/w)));
    const boxes=[],corner=new T.Vector3(),points=new Float64Array(solids.length*16);
    for(const s of solids){
        if(s.pane)continue;
        const base=boxes.length*16;
        let z0=Infinity,z1=-Infinity,x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
        for(let i=0;i<8;i++){
            corner.set(s.x+(i&1?1:-1)*s.hx,s.y+(i&2?1:-1)*s.hy,s.z+(i&4?1:-1)*s.hz).applyMatrix4(s.m);
            const {x,y,z}=corner;
            points[base+2*i]=x;points[base+2*i+1]=y;
            z0=min(z0,z);z1=max(z1,z);x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y);
        }
        if(z1<lo[2]-2||y1<=lo[1]||x1<=lo[0]||x0>=hi[0])continue;
        boxes.push({base,y0,y1,z0,z1,face:max(0,min(x1,hi[0])-max(x0,lo[0]))*max(0,min(y1,hi[1])-max(y0,lo[1]))});
    }
    // The end wall is the most built-up slice in the far half of the room.
    const step=.25,far=lo[2]-1,slices=ceil((lo[2]*.12-far)/step),area=new Float64Array(max(1,slices));
    for(const {z0,z1,face} of boxes)if(z1-z0<3.2)
        for(let i=max(0,floor((z0-far)/step));i<=min(area.length-1,floor((z1-far)/step));i++)area[i]+=face;
    let best=0;
    for(let i=1;i<area.length;i++)if(area[i]>area[best]*1.02)best=i;
    const z=far+(best+.5)*step;
    const data=new Uint8Array(nx*ny).fill(255);
    for(const {base,y0,y1,z0,z1} of boxes){
        if(z0>z+.35||z1<z-.9)continue;
        // Only rows crossed by this block can close the opening. Keep one
        // spare row on either edge for corners exactly on cell boundaries.
        const first=max(0,floor((y0-lo[1])/h*ny)-1),last=min(ny-1,floor((y1-lo[1])/h*ny)+1);
        for(let j=first;j<=last;j++){
            const a=lo[1]+j*h/ny,b=a+h/ny;let l=Infinity,r=-Infinity;
            for(let e=0;e<12;e++){
                const axis=e>>2,q=e&3,u=axis===0?q<<1:axis===1?(q&1)|(q&2)<<1:q;
                const start=base+2*u,end=base+2*(u|1<<axis);
                const ax=points[start],ay=points[start+1],bx=points[end],by=points[end+1];
                if(max(ay,by)<a||min(ay,by)>b)continue;
                const d=by-ay,s=abs(d)<1e-6?0:min(1,max(0,(a-ay)/d)),t=abs(d)<1e-6?1:min(1,max(0,(b-ay)/d));
                l=min(l,ax+(bx-ax)*s,ax+(bx-ax)*t);r=max(r,ax+(bx-ax)*s,ax+(bx-ax)*t);
            }
            if(r<=l)continue;
            const from=max(0,floor((l-lo[0])/w*nx+.5)),to=min(nx,floor((r-lo[0])/w*nx+.5));
            if(to>from)data.fill(0,j*nx+from,j*nx+to);
        }
    }
    // Above the lintel there is a roof, which the slice cannot show.
    for(let j=ny-1;j>ny*.3;j--){
        let shut=0;for(let i=0;i<nx;i++)if(!data[j*nx+i])shut++;
        if(shut>nx*.92){data.fill(0,j*nx);break;}
    }
    let open=0;for(const v of data)open+=v;
    return {data,nx,ny,n:[0,1],d:z,x:lo[0],y:lo[1],w,h,open:open/255/data.length};
}
function maskTexture(data,nx,ny){
    const t=new T.DataTexture(data,nx,ny,T.RedFormat);
    t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t;
}
// A window the end wall can't describe: in a side wall, or cut round.
// at: middle of the sill. n: normal into the room. panes: across, then up.
export function drawOpening({at:[x,y,z],n=[0,1],w,h,round=false,panes=[1,1],bar=.09,cut=()=>Infinity}){
    const nx=128,ny=64,data=new Uint8Array(nx*ny),u0=x*n[1]-z*n[0]-w/2;
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
        const a=(i+.5)/nx*w,b=(j+.5)/ny*h;
        let edge=round?(1-hypot(2*a/w-1,2*b/h-1))*min(w,h)/2:min(a,w-a,b,h-b);
        edge=min(edge,cut(a-w/2,b));
        for(const [v,size,count] of [[a,w,panes[0]],[b,h,panes[1]]]){
            const line=max(1,min(count-1,floor(v/size*count+.5)))*size/count;
            if(count>1)edge=min(edge,abs(v-line)-bar);
        }
        data[j*nx+i]=255*smooth(-.02,.12,edge);
    }
    return {data,nx,ny,n,d:x*n[0]+z*n[1],x:u0,y,w,h};
}
export function openingTexture(mask){mask.texture=maskTexture(mask.data,mask.nx,mask.ny);return mask;}

// ---- Sources ----------------------------------------------------------------
const LAMP=new T.Color().setRGB(1,.56,.21),PLUME=new T.Color().setRGB(.10,.42,1);
// A freighter burns warm sodium floods, an escort whiter ones.
const PASSING=[new T.Color().setRGB(1,.55,.20),new T.Color().setRGB(1,.78,.50)];

// A route repeats by jumping back to its start. Find both ends once and dim
// the source before it gets there, so the light can never blink off.
export function laneEnds(route,crafts,seconds=900){
    const poses=crafts.map(c=>[c.position.clone(),c.quaternion.clone()]);
    const ends=crafts.map(()=>null),last=[];
    let left=crafts.length;
    for(let t=0;t<seconds&&left;t+=.5){
        route(t);
        crafts.forEach((c,i)=>{
            if(ends[i])return;
            if(t&&last[i].distanceToSquared(c.position)>400){ends[i]=[last[i],c.position.clone()];left--;}
            else (last[i]??=new T.Vector3()).copy(c.position);
        });
    }
    crafts.forEach((c,i)=>{c.position.copy(poses[i][0]);c.quaternion.copy(poses[i][1]);});
    return ends;
}
export function laneFade(ends,p){
    if(!ends)return 1;
    const ramp=.16*ends[0].distanceTo(ends[1]);
    return smooth(.12,1,p.distanceTo(ends[0])/ramp)*smooth(.12,1,p.distanceTo(ends[1])/ramp);
}

export class CraftLight {
    constructor(look,scene,{room,ship,display}){
        this.look=look;this.u=look.uniforms;this.room=room;this.ship=ship;
        this.f=0;this.inbound=false;this.lit=0;
        this.v=new T.Vector3();this.dir=new T.Vector3();this.to=new T.Vector3();this.q=new T.Quaternion();this.c=new T.Color();
        this.berth=ship?.parent?.parent??null;
        if(this.berth){
            this.fit=ship.parent.userData;
            const p=this.berth.position;this.u.uPad.value.set(p.x,p.z,9.6);
        }
        this.aperture(scene);
        // Hulls have their own paint shader. One shared lamp per room stands
        // in for the strongest source outside. It stays in the scene at zero
        // so the hull programs never change.
        this.hull=display?display.position:this.berth?this.u.uPad.value.clone().set(this.berth.position.x,2,this.berth.position.z):null;
        if(this.hull){
            this.rim=new T.DirectionalLight(0xffffff,0);this.rim.name='craft-wash';
            this.rim.target.position.copy(this.hull);scene.add(this.rim,this.rim.target);
        }
    }
    // A pressure field already describes its berth's opening. Elsewhere use
    // the drawing of the end wall. Open decks are lit from every side.
    aperture(scene){
        const u=this.u,shield=scene.getObjectByName('atmospheric-shield');
        if(shield){
            const {aperture:a,profile:arch}=shield.material.uniforms,w=2*a.value.x,h=2*a.value.y,p=shield.position;
            // Freestanding emitters hold the field without walls around it.
            if(!arch.value.z){
                this.mask=drawOpening({at:[p.x,p.y-h/2,p.z],w,h,cut:(x,y)=>{
                    x=abs(x);const dy=abs(y-h/2),spring=arch.value.x,rise=arch.value.y;
                    const edge=.7071*(w/2-x+h/2-dy-(y>h/2?a.value.z:a.value.w));
                    return rise>0&&y>spring?min(edge,(1-hypot(x/(w/2),(y-spring)/rise))*rise):edge;
                }});
                this.owned=openingTexture(this.mask).texture;
            }
        }else if(this.look.opening){
            this.mask=drawOpening(this.look.opening);
            this.owned=openingTexture(this.mask).texture;
        }else if(this.room!=='concourse'){
            const wall=this.look.volume?.opening;
            if(wall){this.mask=wall;if(!wall.texture)openingTexture(wall);}
        }
        const m=this.mask;
        if(m){u.tGate.value=m.texture;u.uGate.value.set(m.x,m.y,1/m.w,1/m.h);u.uGateN.value.set(m.n[0],m.n[1],m.d);}
    }
    // How much of a source reaches a point, for the lights three.js draws.
    reach(p,s){
        const m=this.mask;
        if(!m)return 1;
        const [a,c]=m.n,from=s.x*a+s.z*c-m.d,to=p.x*a+p.z*c-m.d;
        if(from>=0||to<=0)return 1;
        const k=from/(from-to),across=(s.x+(p.x-s.x)*k)*c-(s.z+(p.z-s.z)*k)*a;
        const x=floor((across-m.x)/m.w*m.nx),y=floor((s.y+(p.y-s.y)*k-m.y)/m.h*m.ny);
        if(x<0||y<0||x>=m.nx||y>=m.ny)return 0;
        let sum=0,n=0;
        for(let j=-3;j<=3;j+=3)for(let i=-3;i<=3;i+=3){
            const a=x+i,b=y+j;n++;
            if(a>=0&&b>=0&&a<m.nx&&b<m.ny)sum+=m.data[b*m.nx+a];
        }
        return sum/n/255;
    }
    put(x,y,z,range,axis,tight,spill,colour,power){
        if(power<.004||this.lit===CRAFT_SLOTS)return;
        const i=this.lit++,u=this.u;
        u.uCraftP.value[i].set(x,y,z,range);u.uCraftD.value[i].set(axis.x*tight,axis.y*tight,axis.z*tight,spill);
        u.uCraftC.value[i].copy(colour).multiplyScalar(power);
    }
    flight(f,landing){
        if(landing!==undefined)this.inbound=landing;else if(f>=.999)this.inbound=true;else if(f<=0)this.inbound=false;
        this.f=f;
    }
    // The pilot's own hull: a plume astern and two lamps under the nose. The
    // beams turn with the ship, across the people and the walls around it.
    own(){
        const {f,inbound,berth,fit}=this;
        if(!berth||!this.busy)return;
        const {v,dir,q}=this,long=fit.long??9,tall=fit.tall??3;
        berth.updateMatrix();q.copy(berth.quaternion);
        // Spool up on the pad, open the throttle for the gate. An arrival
        // brakes on idle thrust and lets the landing lamps do the work.
        const burn=inbound?.26*smooth(.04,.3,f):.62*smooth(.02,.3,f)+.75*smooth(.28,.6,f);
        dir.set(0,-.1,1).normalize().applyQuaternion(q);
        v.set(0,tall*.5,long*.5+.9).applyMatrix4(berth.matrix);
        this.put(v.x,v.y,v.z,32,dir,2.6,.16,PLUME,3.6*burn*this.busy);
        const lamps=this.busy;
        dir.set(0,-.55,-1).normalize().applyQuaternion(q);
        v.set(0,tall*.42,-long*.5-.2).applyMatrix4(berth.matrix);
        this.put(v.x,v.y,v.z,40,dir,7,.06,LAMP,(inbound?2.3:1.9)*lamps);
    }
    passing(lane){
        const {v,dir,to,c}=this;let strongest=0,sum=0;
        const m=this.mask,[nx,nz]=m?.n??[0,1],middle=m?m.x+m.w/2:0,wall=m?.d??-30;
        // Floodlamps hardly register on a sunlit deck.
        // The pilot's own ship takes the stage while she moves.
        const sun=((this.u.uDay?.value.w??0)>.5?.3:1)*(this.room==='concourse'?.78:1)*(1-.4*this.busy);
        this.ends??=laneEnds(this.route,lane.children);
        for(const [i,craft] of lane.children.entries()){
            // No hull, no light: loading and hidden ships stay dark.
            if(craft===lane.showroom||!craft.visible||!craft.children.length)continue;
            v.copy(craft.position);
            const fade=laneFade(this.ends[i],v);
            dir.set(0,0,-1).applyQuaternion(craft.quaternion);
            to.set(this.hull?.x??0,2,this.hull?.z??-1).sub(v);
            const far=to.length();to.multiplyScalar(1/far);
            // Bearing off the opening. Side-on beams only graze the frame.
            const side=abs(v.x*nz-v.z*nx-middle)/max(8,wall-v.x*nx-v.z*nz+12);
            const power=fade*(1-smooth(1.1,2.3,side));
            if(power<=.002)continue;
            // Approaching lamps first, then the warm drive as she draws away.
            c.copy(PLUME).lerp(PASSING[i%2],smooth(-.42,.12,dir.dot(to)));
            // The floods play on the opening she passes. Carry them above the
            // hull, as from a mast, so the shaft comes down on the deck.
            let y=v.y+far*.13,pool=6;
            if(m){
                const cy=m.y+m.h*.5,cx=middle*nz+wall*nx,cz=wall*nz-middle*nx;
                const run=hypot(cx-v.x,cz-v.z),land=this.room==='concourse'?max(9,-wall-1):5.5;
                y=cy+run*min(.36,max(.12,cy/land));
                to.set(cx-v.x,cy-y,cz-v.z);pool=min(4.2,max(1.6,m.w*.19));
            }
            const run=to.length();to.multiplyScalar(1/run);
            this.put(v.x,y,v.z,run*2.8,to,2*(run/pool)**2,.2,c,(i?.95:1.25)*power*sun);
            sum=max(sum,power*(1-smooth(.35,1.2,side)));
            if(this.rim&&power>strongest){
                strongest=power;this.rim.color.copy(c);
                this.rim.position.set(v.x,y,v.z);
                this.rim.intensity=2.2*sun*power*this.reach(this.hull,this.rim.position);
            }
        }
        if(this.rim&&!strongest)this.rim.intensity=0;
        return sum;
    }
    // Once a frame, after the ships have moved.
    update(lane,route,off=false){
        const u=this.u;this.lit=0;this.route=route;
        const f=off?0:this.f;
        // Lamps and guides come up over the first metres and settle at rest,
        // so neither end of a flight switches the room.
        this.busy=smooth(0,.28,f)*(1-smooth(this.inbound?.8:.66,1,f));
        let traffic=0;
        if(!off){this.own();if(lane)traffic=this.passing(lane);}
        else if(this.rim)this.rim.intensity=0;
        u.uCraftN.value=this.lit;
        u.uGuide.value.set(this.berth?.position.z??0,this.inbound?-1:1,this.busy,off?0:traffic*.8);
    }
    dispose(){this.owned?.dispose();this.rim?.removeFromParent();this.rim?.target.removeFromParent();}
}
