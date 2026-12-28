import * as THREE from 'three';
import {paintBands} from './flightArt.js';
import {tracked} from './flightLighting.js';

// Heat haze behind engines and light from nearby drives and explosions.
// Both reuse the resolved HDR colour and depth of the frame. One instanced
// draw repeats the final resolve inside their screen bounds, with a bent
// coordinate and the added light. The scene is never rendered or copied
// again, no material learns about a light, and an empty sky costs nothing.
export const OPTICS_LIMIT=Object.freeze({
    desktop:Object.freeze({ships:4,steps:6}),
    phone:Object.freeze({ships:3,steps:3}),
});
const BLASTS=2,PORTS=2;
const {clamp,smoothstep}=THREE.MathUtils;

// Four independent, tileable noise fields. Their slopes bend the rays.
export function heatNoise(size=64){
    const data=new Uint8Array(size*size*4);
    let bits=71993;
    const rand=()=>((bits=Math.imul(bits,1664525)+1013904223>>>0)/4294967296);
    for(let channel=0;channel<4;channel++){
        const octaves=[8,16].map(cells=>({cells,grid:Float32Array.from({length:cells*cells},rand)}));
        for(let y=0;y<size;y++)for(let x=0;x<size;x++){
            let sum=0;
            for(const {cells,grid} of octaves){
                const u=x*cells/size,v=y*cells/size,i=Math.floor(u),j=Math.floor(v);
                const fx=smoothstep(u-i,0,1),fy=smoothstep(v-j,0,1);
                const at=(a,b)=>grid[(j+b)%cells*cells+(i+a)%cells];
                const n=(at(0,0)*(1-fx)+at(1,0)*fx)*(1-fy)+(at(0,1)*(1-fx)+at(1,1)*fx)*fy;
                sum+=n*(cells===8?.68:.32);
            }
            // Stretch to the full range. Interpolated noise bunches at .5.
            data[(y*size+x)*4+channel]=255*clamp((sum-.5)*1.7+.5,0,1);
        }
    }
    const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
    map.name='engine-heat';
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.minFilter=map.magFilter=THREE.LinearFilter;
    map.needsUpdate=true;
    return map;
}

const declarations=(ships,steps)=>/* glsl */`
#define PLUMES ${ships*PORTS}
#define GLOWS ${ships+BLASTS}
#define SHADOW_STEPS ${steps}
uniform vec4 plumeAt[PLUMES];   // eye space nozzle, radius
uniform vec4 plumeAxis[PLUMES]; // eye space direction aft, length
uniform vec2 plumeHeat[PLUMES]; // strength, phase
uniform vec4 glowAt[GLOWS];     // eye space position, reach
uniform vec3 glowTint[GLOWS];
uniform int plumeCount,glowCount;
uniform vec4 opticsView;        // eye slopes, projection offset
uniform float opticsTime;
uniform sampler2D heatField;
bool opticsTouched=false,glowNear=false;
float opticsDistance(vec2 uv){
    float d=texture2D(tDepth,uv).r;
    return isSky(d)?1e9:viewDistance(d);
}
vec3 opticsRay(vec2 uv){return vec3((uv*2.-1.+opticsView.zw)*opticsView.xy,-1.);}
`;
const functions=/* glsl */`
${paintBands}
// Closest approach of the eye ray to each plume axis. This holds from the
// side, in perspective and looking straight up the nozzle.
void bendHeat(){
    vUv=gl_FragCoord.xy/uResolution;
    float here=opticsDistance(vUv),front=1e9,focal=.5*uResolution.y/opticsView.y;
    // The monitors' depth cover sits right in front of the eye.
    if(here<1.)return;
    vec3 ray=opticsRay(vUv);
    for(int i=0;i<GLOWS;i++){
        if(i>=glowCount)break;
        vec3 to=glowAt[i].xyz-ray*here;
        if(dot(to,to)<glowAt[i].w*glowAt[i].w)glowNear=true;
    }
    if(plumeCount==0)return;
    float A=dot(ray,ray),sparkle=0.,column=0.,leverage=0.;
    vec2 bend=vec2(0.);
    for(int i=0;i<PLUMES;i++){
        if(i>=plumeCount)break;
        vec3 at=plumeAt[i].xyz,axis=plumeAxis[i].xyz;
        float radius=plumeAt[i].w,reach=plumeAxis[i].w;
        float b=dot(ray,axis),along=-dot(axis,at);
        float s=(A*along+b*dot(ray,at))/max(A-b*b,.0004*A);
        // Up the nozzle the whole column lies along one ray.
        float stern=smoothstep(.80,.985,abs(b)/sqrt(A));
        s=mix(clamp(s,0.,reach),.3*reach,stern);
        vec3 q=at+s*axis;
        float t=dot(q,ray)/A;
        if(t<1.)continue;
        vec3 delta=t*ray-q;
        float run=s/reach,width=radius*(1.3+2.6*run),rim=length(delta)/width;
        if(rim>=1.)continue;
        float density=(1.-rim*rim)*smoothstep(0.,.07,run)*(1.-smoothstep(.3,1.,run)*(1.-stern));
        // Only what lies beyond the column is seen through it.
        density*=smoothstep(-.3*width,1.1*width,here-t)*plumeHeat[i].x;
        if(density<.01)continue;
        vec2 cell=(t*ray-at).xy/radius,flow=axis.xy*opticsTime,seed=vec2(plumeHeat[i].y,plumeHeat[i].y*1.7);
        vec2 slow=texture2D(heatField,cell*.058-flow*.72+seed).rg-.5;
        vec2 fast=texture2D(heatField,cell*.131-flow*1.55+seed.yx+vec2(.13,-.09)*opticsTime).ba-.5;
        // The eddies break the image up, the column itself is a weak lens.
        vec2 push=slow*1.35+fast*.95-delta.xy/width*.16;
        // A bent ray needs distance to wander. The hull right behind its own
        // nozzle barely moves, the rocks and stars beyond it swim.
        float lever=max(0.,here-t)/here;
        float span=min(width*focal/t*.48,uResolution.y*.0135)*lever;
        bend+=push*density*span;
        if(density*lever>leverage){leverage=density*lever;column=t;}
        sparkle+=density*(slow.x+fast.y);
        front=min(front,t-width);
    }
    vec2 edge=.5/uResolution;
    if(max(abs(bend.x),abs(bend.y))>=.5){
        // The ray may land on something closer than what this pixel showed.
        // Shorten it to the lever of that surface, or silhouettes would tear.
        float there=opticsDistance(clamp(vUv+bend/uResolution,edge,1.-edge));
        bend*=clamp(max(0.,there-column)/there*here/max(here-column,.01),0.,1.);
        // Whole scene pixels keep hull edges and stars as crisp as the rest.
        vec2 to=clamp(vUv+floor(bend+.5)/uResolution,edge,1.-edge);
        // A nearer hull can't smear into the gas behind it.
        if(to!=vUv&&opticsDistance(to)>front){vUv=to;opticsTouched=true;}
    }
    if(abs(sparkle)>.004){shift*=1.+clamp(sparkle*.34,-.16,.3);opticsTouched=true;}
}
// Walk from the surface towards the lamp through the depth of the frame.
float glowShadow(vec3 at,vec3 to,vec3 n,float reach){
    float dither=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    // Stop short of the lamp. Its own nozzle or fireball is no obstacle.
    float bias=.35-.004*at.z,seen=1.,stretch=min(.8,1.-reach*.11/max(length(to),.01));
    if(stretch<.1)return 1.;
    at+=n*bias;
    for(int i=0;i<SHADOW_STEPS;i++){
        vec3 q=at+to*(float(i)+.3+.7*dither)*(stretch/float(SHADOW_STEPS));
        if(q.z>-1.)break;
        vec2 uv=.5+.5*(q.xy/(-q.z*opticsView.xy)-opticsView.zw);
        if(min(uv.x,uv.y)<0.||max(uv.x,uv.y)>1.)break;
        float gap=-q.z-opticsDistance(uv);
        if(gap>bias&&gap<reach*.22)seen-=1.7/float(SHADOW_STEPS);
    }
    return clamp(seen,.12,1.);
}
vec3 addGlow(vec3 colour,float depth){
    if(!glowNear||isSky(depth))return colour;
    float z=viewDistance(depth);
    if(z<1.)return colour;
    vec3 at=opticsRay(vUv)*z;
    // Take the flatter side of each axis so a silhouette keeps its own face.
    vec2 t=1./uResolution,ex=vec2(t.x,0.),ey=vec2(0.,t.y);
    float l=opticsDistance(vUv-ex),r=opticsDistance(vUv+ex),d=opticsDistance(vUv-ey),u=opticsDistance(vUv+ey);
    vec3 dx=abs(r-z)<abs(l-z)?opticsRay(vUv+ex)*r-at:at-opticsRay(vUv-ex)*l;
    vec3 dy=abs(u-z)<abs(d-z)?opticsRay(vUv+ey)*u-at:at-opticsRay(vUv-ey)*d;
    vec3 n=normalize(cross(dx,dy));
    vec3 sum=vec3(0.);
    for(int i=0;i<GLOWS;i++){
        if(i>=glowCount)break;
        vec3 to=glowAt[i].xyz-at;
        float reach=glowAt[i].w,q=dot(to,to)/(reach*reach);
        if(q>=1.)continue;
        float facing=smoothstep(-.12,.8,dot(n,to)/max(length(to),.01));
        if(facing<=0.)continue;
        float fall=(1.-q)*(1.-q)/(1.+11.*q);
        // The hull right beside its own nozzle keeps its dark paint.
        fall*=mix(.26,1.,smoothstep(.001,.032,q));
        // A trace of the painted hulls' steps. Full bands draw rings on rock.
        float lit=sqrt(fall*facing);
        lit=mix(lit,paintBand(lit,6.),.28);
        if(lit<.02)continue;
        sum+=glowTint[i]*lit*lit*glowShadow(at,to,n,reach);
    }
    float y=dot(colour,vec3(.26,.65,.09));
    // Recover a pigment from the frame. Bright paint and fire keep their own light.
    // The root keeps cracks and seams dark under a strong light.
    vec3 pigment=(colour+vec3(.018,.020,.023))/sqrt(y+.02)*.42;
    vec3 gain=pigment*sum/(1.+2.*y);
    if(max(gain.r,max(gain.g,gain.b))<.003)return colour;
    opticsTouched=true;
    return colour+gain;
}
`;

// Derive the program from the resolve in use, so depth filtering, ink, bloom,
// the black hole and the tone curve stay identical at the border.
export function opticsShader(resolve,ships,steps){
    let source=resolve.fragmentShader;
    const swap=(from,to)=>{
        if(!source.includes(from))throw Error('Local optics lost its place in the resolve: '+from);
        source=source.replace(from,to);
    };
    swap('varying vec2 vUv;','vec2 vUv;');
    if(source.includes('varying vec3 shift, light;'))swap('varying vec3 shift, light;','vec3 shift=vec3(1.),light=vec3(0.);');
    else{
        swap('vec2 vUv;','vec2 vUv;\nvec3 shift=vec3(1.);');
        swap('colour=sRGBTransferOETF(','colour*=shift;\ncolour=sRGBTransferOETF(');
    }
    swap('void main(){',declarations(ships,steps)+functions+'void main(){\nbendHeat();\nif(!opticsTouched&&!glowNear){discard;return;}');
    swap('colour=sRGBTransferOETF(','colour=addGlow(colour,depth);\nif(!opticsTouched)discard;\ncolour=sRGBTransferOETF(');
    return source;
}

const point=new THREE.Vector3(),axis=new THREE.Vector3(),turn=new THREE.Quaternion(),tint=new THREE.Color();

// Join neighbouring nozzles into at most two columns per ship. The result is
// in the mesh frame and stays with it, so a live frame only transforms it.
export function engineColumns(mesh){
    const data=mesh.userData;
    if(data.opticsColumns)return data.opticsColumns;
    const ports=[];
    if(data.capitalExhaust?.children.length){
        for(const drive of data.capitalExhaust.children){
            const {position,radius}=drive.userData.layout;
            ports.push({x:position[0],y:position[1],z:position[2],r:radius,drive});
        }
    }else for(const flare of data.engineFlares??[]){
        point.copy(flare.position);
        let scale=1;
        for(let node=flare.parent;node&&node!==mesh;node=node.parent){
            if(node.matrixAutoUpdate)node.updateMatrix();
            point.applyMatrix4(node.matrix);
            scale*=node.matrix.getMaxScaleOnAxis();
        }
        ports.push({x:point.x,y:point.y,z:point.z,r:(flare.userData.baseSize??flare.scale.x)*scale*.55});
    }
    const join=list=>{
        const n=list.length,sum=k=>list.reduce((s,p)=>s+p[k],0)/n,x=sum('x'),y=sum('y');
        return {x,y,z:Math.max(...list.map(p=>p.z)),ports:list,
            r:Math.max(...list.map(p=>p.r+Math.hypot(p.x-x,p.y-y)*.8))};
    };
    let columns=[];
    if(ports.length){
        const all=join(ports),left=ports.filter(p=>p.x<all.x),right=ports.filter(p=>p.x>=all.x);
        const size=Math.max(...ports.map(p=>p.r));
        columns=left.length&&right.length&&all.r>size*2.1?[join(left),join(right)]:[all];
    }
    columns.radius=Math.max(0,...columns.map(c=>c.r));
    return data.opticsColumns=columns;
}

// Bounds of a sphere on one screen axis, in clip coordinates. The tangent
// planes stay exact beside the eye, where projecting the centre would not.
export function sphereSpan(offset,depth,radius,scale,out){
    const range=Math.hypot(offset,depth);
    if(range<=radius*1.001){out[0]=-1;out[1]=1;return true;}
    const angle=Math.atan2(offset,depth),half=Math.asin(radius/range),limit=1.55;
    const low=angle-half,high=angle+half;
    if(low>=limit||high<=-limit){out[0]=1;out[1]=-1;return false;}
    out[0]=clamp(Math.tan(Math.max(-limit,low))*scale,-1,1);
    out[1]=clamp(Math.tan(Math.min(limit,high))*scale,-1,1);
    return out[1]>out[0];
}

export class LocalOptics {
    glows=[];
    presence=1;
    plumes=0;
    bounds=[];
    materials=new Map();
    drawn=new WeakSet();
    constructor({phone=false}={}){
        const {ships,steps}=OPTICS_LIMIT[phone?'phone':'desktop'];
        this.ships=ships;
        this.steps=steps;
        this.slots=Array.from({length:ships},()=>({mesh:undefined,level:0}));
        this.ranked=Array.from({length:ships},()=>({mesh:undefined,score:0}));
        const vectors=(n,make)=>({value:Array.from({length:n},make)});
        this.uniforms={
            plumeAt:vectors(ships*PORTS,()=>new THREE.Vector4()),
            plumeAxis:vectors(ships*PORTS,()=>new THREE.Vector4()),
            plumeHeat:vectors(ships*PORTS,()=>new THREE.Vector2()),
            glowAt:vectors(ships+BLASTS,()=>new THREE.Vector4()),
            glowTint:vectors(ships+BLASTS,()=>new THREE.Color()),
            plumeCount:{value:0},glowCount:{value:0},
            opticsView:{value:new THREE.Vector4(1,1,0,0)},opticsTime:{value:0},heatField:{value:null},
        };
        const count=ships*PORTS+ships+BLASTS;
        this.rects=Array.from({length:count},()=>new Float32Array(4));
        this.spanX=[0,0];this.spanY=[0,0];
        const plane=new THREE.PlaneGeometry(2,2),geometry=new THREE.InstancedBufferGeometry();
        geometry.setIndex(plane.index);
        geometry.setAttribute('position',plane.attributes.position);
        this.boundsData=new THREE.InstancedBufferAttribute(new Float32Array(count*4),4);
        this.boundsData.setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute('bounds',this.boundsData);
        geometry.instanceCount=0;
        this.mesh=new THREE.Mesh(geometry);
        this.mesh.name='local-optics';
        this.mesh.frustumCulled=false;
        this.mesh.renderOrder=1;
        this.mesh.raycast=()=>{};
    }
    // Rank by apparent engine size. A newcomer waits for a free slot and
    // everyone fades, so four busy fighters never trade a light back and forth.
    chooseShips(view,dt){
        const eye=view.camera.position,{ranked,slots}=this;
        for(const entry of ranked){entry.mesh=undefined;entry.score=0;}
        for(const mesh of view.shipMeshes?.values()??[]){
            const ship=mesh.presentationActor,power=mesh.userData.enginePower;
            if(!ship||!mesh.visible||!(ship.hull>0)||!(power>.02)||!tracked(ship))continue;
            const columns=engineColumns(mesh);
            if(!columns.length)continue;
            const radius=columns.radius*mesh.scale.x,distance=mesh.position.distanceTo(eye);
            if(distance>140+radius*190)continue;
            const score=(radius+.4)*(.35+power)/Math.max(12,distance);
            for(let i=0;i<ranked.length;i++){
                if(score<=ranked[i].score)continue;
                const last=ranked[ranked.length-1];
                for(let j=ranked.length-1;j>i;j--)ranked[j]=ranked[j-1];
                ranked[i]=last;last.mesh=mesh;last.score=score;
                break;
            }
        }
        const ease=1-Math.exp(-dt*7);
        for(const slot of slots){
            slot.wanted=false;
            for(const entry of ranked)if(entry.mesh&&entry.mesh===slot.mesh){slot.wanted=true;entry.mesh=undefined;}
            slot.level+=((slot.wanted?1:0)-slot.level)*ease;
            // A destroyed or departed hull has no engine left to fade.
            if(!slot.wanted&&(slot.level<.03||slot.mesh?.parent===null)){slot.mesh=undefined;slot.level=0;}
        }
        for(const entry of ranked){
            if(!entry.mesh)continue;
            for(const slot of slots)if(!slot.mesh){
                slot.mesh=entry.mesh;
                slot.level=dt>0?0:1;
                break;
            }
        }
    }
    update(view){
        const time=view.skyTime??0,dt=clamp(time-(this.time??time),0,.1),u=this.uniforms;
        this.time=time;
        u.opticsTime.value=time%600;
        this.glows.length=0;
        this.plumes=this.bounds.length=0;
        u.plumeCount.value=u.glowCount.value=0;
        // The drive bends the whole resolve. Hand over before its lens opens.
        const travelling=(view.hyperdriveFxState??'none')!=='none';
        this.presence=clamp(this.presence+(travelling?-dt*14:dt*3),0,1);
        if(view.warpLens?.uniforms.warp.value.x>0||view.gateCoversSky)this.presence=0;
        this.chooseShips(view,dt);
        if(!this.presence)return;
        const camera=view.camera,P=camera.projectionMatrix.elements;
        u.opticsView.value.set(1/P[0],1/P[5],P[8],P[9]);
        this.scaleX=P[0];this.scaleY=P[5];
        for(const slot of this.slots)if(slot.mesh)this.addShip(slot,view);
        const flashes=view.hullFlashes;
        for(let i=0;i<(flashes?.uniform.value.length??0);i++){
            const at=flashes.uniform.value[i],source=flashes.sources[i];
            if(!at.w||!source)continue;
            const size=source.object.scale.x,flicker=.9+.1*Math.sin(time*37+i*2.4)*Math.sin(time*23);
            if(source.variant==='breach')tint.setRGB(.62,1.05,1.75);
            else tint.setRGB(1.9,.80,.24);
            // Rock and hull paints already answer these two slots themselves.
            this.addGlow(at,Math.min(340,84+34*size),tint,at.w*at.w*1.1*flicker*this.presence);
        }
        u.plumeCount.value=this.plumes;
        u.glowCount.value=this.glows.length;
        this.packBounds();
    }
    addShip({mesh,level},view){
        const {camera}=view,data=mesh.userData,ship=mesh.presentationActor,power=data.enginePower??0,u=this.uniforms;
        const columns=engineColumns(mesh),scale=mesh.scale.x,distance=mesh.position.distanceTo(camera.position);
        const range=140+columns.radius*scale*190;
        const sputter=ship.crippled?.45+.4*Math.sin(this.time*31):1;
        const coverage=level*this.presence*sputter*(data.cloudCoverage??1)*(data.entryCoverage??1)*
            (1-smoothstep(distance,range*.7,range));
        if(coverage<.01||!mesh.visible)return;
        axis.set(0,0,1).applyQuaternion(mesh.quaternion).applyQuaternion(turn.copy(camera.quaternion).invert());
        let lamp;
        for(const column of columns){
            let output=0;
            for(const port of column.ports)output+=port.drive?.visible===false?0:1;
            output*=coverage/column.ports.length;
            if(!output)continue;
            const radius=Math.max(.3,column.r*scale);
            point.set(column.x,column.y,column.z).multiplyScalar(scale).applyQuaternion(mesh.quaternion)
                .add(mesh.position).applyMatrix4(camera.matrixWorldInverse);
            if(!lamp||output>lamp.output)lamp={output,x:point.x,y:point.y,z:point.z,radius};
            else if(output===lamp.output){lamp.x=(lamp.x+point.x)/2;lamp.y=(lamp.y+point.y)/2;lamp.z=(lamp.z+point.z)/2;}
            const heat=view.reducedHyperdriveMotion?0:output*smoothstep(power,.03,.62)*(.62+.38*power);
            const length=Math.min(150,radius*(7+15*power));
            if(heat<.02||!this.boundPlume(length,radius*3.9))continue;
            const i=this.plumes++;
            u.plumeAt.value[i].set(point.x,point.y,point.z,radius);
            u.plumeAxis.value[i].set(axis.x,axis.y,axis.z,length);
            u.plumeHeat.value[i].set(heat,(mesh.id*.137+i*.31)%1);
        }
        if(!lamp)return;
        point.set(lamp.x,lamp.y,lamp.z).addScaledVector(axis,lamp.radius*2.2);
        tint.setHex(data.engineColor??0x64c3ff);
        // Running hot whitens the core of the exhaust and the light it casts.
        const hot=power*power;
        tint.r+=.55*hot;tint.g+=.33*hot;tint.b+=.12*hot;
        this.addGlow(point,Math.min(300,36+30*Math.sqrt(lamp.radius)+20*hot),tint,lamp.output*(.22+1.5*hot));
    }
    addGlow(at,reach,color,strength){
        const u=this.uniforms,i=this.glows.length;
        if(strength<.02||i===u.glowAt.value.length)return;
        const position=u.glowAt.value[i].set(at.x,at.y,at.z,reach);
        const light=u.glowTint.value[i].copy(color).multiplyScalar(strength);
        // The canopy glass reflects a lamp even when nothing else is near it.
        this.glows.push({position,light});
        this.boundSphere(at.x,at.y,-at.z,reach);
    }
    boundSphere(x,y,depth,radius,target=this.rects[this.bounds.length]){
        const a=this.spanX,b=this.spanY;
        if(!sphereSpan(x,depth,radius,this.scaleX,a)||!sphereSpan(y,depth,radius,this.scaleY,b))return false;
        target[0]=a[0];target[1]=b[0];target[2]=a[1];target[3]=b[1];
        this.bounds.push(target);
        return true;
    }
    // A column is the hull of a sphere at each end. Beside the eye it can
    // leave through any edge, so stop measuring and let the shader decide.
    boundPlume(length,radius){
        const depth=-point.z,end=depth-axis.z*length;
        if(Math.max(depth,end)<1)return false;
        const rect=this.rects[this.bounds.length];
        if(Math.min(depth,end)<radius+1){
            rect[0]=rect[1]=-1;rect[2]=rect[3]=1;
            this.bounds.push(rect);
            return true;
        }
        if(!this.boundSphere(point.x,point.y,depth,radius*.36)){
            return this.boundSphere(point.x+axis.x*length,point.y+axis.y*length,end,radius);
        }
        const a=this.spanX,b=this.spanY;
        if(sphereSpan(point.x+axis.x*length,end,radius,this.scaleX,a)|sphereSpan(point.y+axis.y*length,end,radius,this.scaleY,b)){
            rect[0]=Math.min(rect[0],a[0]);rect[1]=Math.min(rect[1],b[0]);
            rect[2]=Math.max(rect[2],a[1]);rect[3]=Math.max(rect[3],b[1]);
        }
        return true;
    }
    // Every fragment evaluates the complete list, so rectangles can be joined
    // freely. Join those whose union shades fewer pixels than the pair.
    packBounds(){
        const list=this.bounds,area=r=>(r[2]-r[0])*(r[3]-r[1]);
        for(let i=0;i<list.length;i++)for(let j=list.length-1;j>i;j--){
            const a=list[i],b=list[j];
            const x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]),X=Math.max(a[2],b[2]),Y=Math.max(a[3],b[3]);
            if((X-x)*(Y-y)>area(a)+area(b))continue;
            a[0]=x;a[1]=y;a[2]=X;a[3]=Y;
            list.splice(j,1);
            j=list.length;
        }
    }
    material(resolve){
        let material=this.materials.get(resolve);
        if(material)return material;
        this.uniforms.heatField.value??=heatNoise();
        material=new THREE.ShaderMaterial({
            defines:{...resolve.defines},
            // Share the live values, including the scene and depth textures.
            uniforms:{...resolve.uniforms,...this.uniforms},
            vertexShader:'attribute vec4 bounds;void main(){gl_Position=vec4(mix(bounds.xy,bounds.zw,position.xy*.5+.5),0.,1.);}',
            fragmentShader:opticsShader(resolve,this.ships,this.steps),
            depthTest:false,depthWrite:false,toneMapped:false,
        });
        material.name='local-optics';
        this.materials.set(resolve,material);
        return material;
    }
    // Join the resolve's own render call. Its first draw submits an empty
    // rectangle too, which builds the pipeline behind the departure cover.
    // The parallel shader warm-up attaches it without drawing.
    attach(quad,draw=true){
        const cold=!this.drawn.has(quad.material);
        if(!cold&&!this.bounds.length)return;
        if(draw)this.drawn.add(quad.material);
        const {mesh}=this,array=this.boundsData.array;
        array.fill(0);
        for(let i=0;i<this.bounds.length;i++)array.set(this.bounds[i],i*4);
        this.boundsData.needsUpdate=true;
        mesh.geometry.instanceCount=Math.max(1,this.bounds.length);
        mesh.material=this.material(quad.material);
        quad.add(mesh);
        return mesh;
    }
    dispose(){
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        for(const material of this.materials.values())material.dispose();
        this.materials.clear();
        this.uniforms.heatField.value?.dispose();
        for(const slot of this.slots)slot.mesh=undefined;
    }
}
