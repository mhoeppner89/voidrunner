import {runStartupWork} from './startupWork.js';
import {Triangle,Vector3} from '../../vendor/three.module.min.js';
export {MARCH_HULL_EXTENTS} from './marchHullExtents.js';
import {CIVILIAN_COLLIDER_LOADERS} from './marchShipCollisionData.js';
import {SHIP_COLLISION_DATA} from './shipCollisionData.js';
import {segmentMeshHit,prepareMeshQueryIndex} from './meshQueries.js';
import {prepareSurfaceMeshIndex} from './surfaceMeshCandidates.js';
import {triangleCellContact,boxBoxContact,boxBoxOverlap} from './collisionSat.js';
import {graveyardCollisionMesh} from './worldData.js';
// Small contact tolerance only. Weapon hulls are identical for player/NPC.
export const PLAYER_CONTACT_SCALE=.96;
function decode(value, Type) {
    if (value instanceof Type) return value;
    const raw = atob(value), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Type(bytes.buffer);
}
function boxTree(boxes) {
    const nodes = [], order = new Uint32Array(boxes.length / 6);
    for (let i=0; i<order.length; i++) order[i] = i * 6;
    // Stable centre order determines which equivalent cell is visited
    // first. Sort in a single workspace shared by every split of the hull.
    const scratch = new Uint32Array(order.length);
    function compare(a, b) {
        return boxes[a] + boxes[a+3] - boxes[b] - boxes[b+3];
    }
    function sort(first, end, axis) {
        if (end-first <= 20) {
            for (let i=first+1; i<end; i++) {
                const b=order[i];
                let j=i;
                while (j>first && compare(b+axis,order[j-1]+axis)<0) {
                    order[j]=order[j-1];
                    j--;
                }
                order[j]=b;
            }
            return;
        }
        const mid=(first+end)>>1;
        sort(first,mid,axis);
        sort(mid,end,axis);
        if (compare(order[mid-1]+axis,order[mid]+axis)<=0) return;
        let l=first, r=mid, at=first;
        while (l<mid && r<end) {
            const a=order[l]+axis, b=order[r]+axis;
            scratch[at++]=compare(a,b)<=0 ? order[l++] : order[r++];
        }
        // The unconsumed right tail, if any, is already in place.
        while (l<mid) scratch[at++]=order[l++];
        for(let i=first;i<at;i++) order[i]=scratch[i];
    }
    function build(first,end) {
        const node = {minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity,
            first,end,leaf:end-first<=4,skip:0};
        nodes.push(node);
        for (let i=first; i<end; i++) {
            const b = order[i];
            node.minX = Math.min(node.minX,boxes[b]);
            node.minY = Math.min(node.minY,boxes[b+1]);
            node.minZ = Math.min(node.minZ,boxes[b+2]);
            node.maxX = Math.max(node.maxX,boxes[b+3]);
            node.maxY = Math.max(node.maxY,boxes[b+4]);
            node.maxZ = Math.max(node.maxZ,boxes[b+5]);
        }
        if (!node.leaf) {
            const x=node.maxX-node.minX, y=node.maxY-node.minY, z=node.maxZ-node.minZ;
            const axis = y>x ? (z>y ? 2 : 1) : (z>x ? 2 : 0);
            sort(first,end,axis);
            const middle=(first+end)>>1;
            build(first,middle);
            build(middle,end);
        }
        node.skip=nodes.length;
    }
    build(0,order.length);
    return {nodes,order};
}
function decodeProfile(data){
    const meshVerts=decode(data.vertices,Float32Array),meshIndices=decode(data.indices,data.indexBytes===2?Uint16Array:Uint32Array),boxes=decode(data.boxes,Float32Array);
    prepareMeshQueryIndex(meshVerts,meshIndices);
    const tree=boxTree(boxes),root=tree.nodes[0];
    const contactRadius=Math.hypot(Math.max(Math.abs(root.minX),Math.abs(root.maxX)),Math.max(Math.abs(root.minY),Math.abs(root.maxY)),Math.max(Math.abs(root.minZ),Math.abs(root.maxZ)));
    return {extent:data.extent,min:data.min,max:data.max,sha256:data.sha256,meshVerts,meshIndices,boxes,...tree,radius:Math.hypot(...data.extent),contactRadius};
}
// Encounters can introduce a hull synchronously. Keep all combat records
// available, but construct an index only for hulls that actually enter play.
export const SHIP_COLLIDER_EXTENTS = {};
export const SHIP_COLLIDERS = {};
for (const [id, data] of Object.entries(SHIP_COLLISION_DATA)) {
    SHIP_COLLIDER_EXTENTS[id] = data.extent;
    Object.defineProperty(SHIP_COLLIDERS, id, {enumerable:true, configurable:true, get() {
        const profile = decodeProfile(data);
        if (id === 'picket') {
            picketBody = collisionPart('picket', 'body');
            picketMast = collisionPart('picket', 'emitter');
            picketRotor = collisionPart('picket', 'emitter_rotor');
        }
        Object.defineProperty(SHIP_COLLIDERS, id, {value:profile});
        return profile;
    }});
}

export function prepareFlightColliders(variants) {
    function* prepare() {
        for (const id of new Set(variants)) {
            // A scheduled liner can be alongside the player at launch. Start
            // only its own import. A slow or offline request must never hold
            // the departure screen open. The timetable can still retry it.
            if (!Object.hasOwn(SHIP_COLLIDERS,id) && Object.hasOwn(CIVILIAN_COLLIDER_LOADERS,id)) {
                loadCivilianCollider(id).then(() => { void SHIP_COLLIDERS[id]; }).catch(() => {});
            } else void SHIP_COLLIDERS[id];
            yield;
        }
    }
    return runStartupWork(prepare());
}
// A scheduled civilian loads only its own contact and weapon surfaces.
const civilianLoads = new Map();
export function loadCivilianCollider(id) {
    if (!civilianLoads.has(id)) {
        const load = CIVILIAN_COLLIDER_LOADERS[id]().then(({default:data}) => {
            Object.defineProperty(SHIP_COLLIDERS, id, {configurable:true, get() {
                const profile = decodeProfile(data);
                Object.defineProperty(SHIP_COLLIDERS, id, {value:profile});
                return profile;
            }});
        }).catch(error => {
            civilianLoads.delete(id);
            throw error;
        });
        civilianLoads.set(id, load);
    }
    return civilianLoads.get(id);
}
if (typeof window === 'undefined') await Promise.all(Object.keys(CIVILIAN_COLLIDER_LOADERS).map(loadCivilianCollider));
// Only a pod loss changes this shape. All ships with the same remaining hold
// share one prepared collision profile for shots, physical contact and HUD sightlines.
const cargoParts=new Map();
function collisionPart(variant,name){
    const key=variant+'/'+name;
    if(!cargoParts.has(key))cargoParts.set(key,decodeProfile(SHIP_COLLISION_DATA[variant].parts[name]));
    return cargoParts.get(key);
}
let picketBody, picketMast, picketRotor;
const picketRanges={};
let firstVertex=0;
for(const [name,end] of Object.entries(SHIP_COLLISION_DATA.picket.groupEnds)){
    picketRanges[name]={start:firstVertex,end};
    firstVertex=end;
}
const face=new Triangle(),hitPoint=new Vector3(),closest=new Vector3();
// Weapon hits arrive in flight units. The bake preserves each assembly’s
// contiguous vertex range even after spatially reordering its triangles.
const rotorPoint=new Vector3(),rotorPivot=SHIP_COLLISION_DATA.picket.rotorPivot;
// Test against the immutable shipping mesh by turning the query back about
// the authored vertical bearing. The pivot and rays are both in bake units.
function rotorLocal(input,out,c,s){
    const x=input.x-rotorPivot[0],z=input.z-rotorPivot[2];
    out.x=rotorPivot[0]+c*x-s*z;out.y=input.y;out.z=rotorPivot[2]+s*x+c*z;
}
export function surfaceGroupAt(variant,local,angle=0,emitterOffline=false){
    const ends=SHIP_COLLISION_DATA[variant]?.groupEnds;
    if(!ends)return;
    const hull=SHIP_COLLIDERS[variant],v=hull.meshVerts,idx=hull.meshIndices;
    hitPoint.copy(local).multiplyScalar(.5);
    const radar=variant==='picket';
    if(radar)rotorLocal(hitPoint,rotorPoint,Math.cos(angle),Math.sin(angle));
    let best=.5*.5,vertex=-1;
    for(let i=0;i<idx.length;i+=3){
        face.a.fromArray(v,3*idx[i]);face.b.fromArray(v,3*idx[i+1]);face.c.fromArray(v,3*idx[i+2]);
        const vi=idx[i],rotor=radar&&vi>=picketRanges.emitter_rotor.start&&vi<picketRanges.emitter_rotor.end;
        if(emitterOffline&&(rotor||vi>=picketRanges.emitter.start&&vi<picketRanges.emitter.end))continue;
        const point=rotor?rotorPoint:hitPoint;
        face.closestPointToPoint(point,closest);
        const d=closest.distanceToSquared(point);
        if(d<best){best=d;vertex=idx[i];}
    }
    if(vertex>=0)for(const name in ends)if(vertex<ends[name])return name==='emitter_rotor'?'emitter':name;
}
export const droverCollisionVariant=missing=>capitalCollisionVariant('drover',missing);
export function capitalCollisionVariant(variant,missing){
    if(!missing)return variant;
    const key=variant+'-pods-'+missing;
    if(SHIP_COLLIDERS[key])return key;
    const groups=SHIP_COLLISION_DATA[variant].parts,vertices=[],indices=[],boxes=[];
    for(const name of Object.keys(groups)){
        if(name==='emitter'||name==='emitter_rotor'){if(missing&1)continue;}else if(name!=='body'&&(missing&(1<<Number(name.split('_')[1]))))continue;
        const part=collisionPart(variant,name),offset=vertices.length/3;
        for(const v of part.meshVerts)vertices.push(v);
        for(const i of part.meshIndices)indices.push(offset+i);
        for(const v of part.boxes)boxes.push(v);
    }
    const meshVerts=new Float32Array(vertices),meshIndices=new Uint16Array(indices),solid=new Float32Array(boxes);
    prepareMeshQueryIndex(meshVerts,meshIndices);
    Object.defineProperty(SHIP_COLLIDERS,key,{value:{...SHIP_COLLIDERS[variant],meshVerts,meshIndices,boxes:solid,...boxTree(solid)}});
    return key;
}
// Warm data is numeric and shared. No renderer traversal, arrays, clones or
// vectors are allocated by the queries below; scratches never alias live state.
const localStart={x:0,y:0,z:0},localEnd={x:0,y:0,z:0},rotated={x:0,y:0,z:0};
function rotate(x,y,z,qx,qy,qz,qw,out){const tx=2*(qy*z-qz*y),ty=2*(qz*x-qx*z),tz=2*(qx*y-qy*x);out.x=x+qw*tx+qy*tz-qz*ty;out.y=y+qw*ty+qz*tx-qx*tz;out.z=z+qw*tz+qx*ty-qy*tx;return out;}
const rayObstacle={x:0,y:0,z:0,losRadius:0,meshVerts:null,meshIndices:null,box:{qx:0,qy:0,qz:0,qw:1}};
export function segmentShipColliderHit(start,end,position,rotation,variant,scale=1,padding=0,stats,rotorAngle=0){
    const p=SHIP_COLLIDERS[variant]??SHIP_COLLIDERS.kestrel;
    rotate(start.x-position[0],start.y-position[1],start.z-position[2],-rotation[0],-rotation[1],-rotation[2],rotation[3],localStart);
    rotate(end.x-position[0],end.y-position[1],end.z-position[2],-rotation[0],-rotation[1],-rotation[2],rotation[3],localEnd);
    localStart.x/=scale;localStart.y/=scale;localStart.z/=scale;localEnd.x/=scale;localEnd.y/=scale;localEnd.z/=scale;
    const pad=padding/scale;
    if(variant==='picket'&&rotorAngle){
        const c=Math.cos(rotorAngle),s=Math.sin(rotorAngle);
        rotorLocal(localStart,rotorStartPoint,c,s);
        rotorLocal(localEnd,rotorEndPoint,c,s);
        const body=localSegmentHit(picketBody,pad,stats),mast=localSegmentHit(picketMast,pad,stats);
        const moving=localSegmentHit(picketRotor,pad,stats,rotorStartPoint,rotorEndPoint);
        const nearest=Math.min(body??Infinity,mast??Infinity,moving??Infinity);
        return nearest===Infinity?undefined:nearest;
    }
    return localSegmentHit(p,pad,stats);
}
const rotorStartPoint=new Vector3(),rotorEndPoint=new Vector3();
function localSegmentHit(p,pad,stats,start=localStart,end=localEnd){
    if(Math.max(start.x,end.x)<p.min[0]-pad||Math.min(start.x,end.x)>p.max[0]+pad
        ||Math.max(start.y,end.y)<p.min[1]-pad||Math.min(start.y,end.y)>p.max[1]+pad
        ||Math.max(start.z,end.z)<p.min[2]-pad||Math.min(start.z,end.z)>p.max[2]+pad)return undefined;
    rayObstacle.meshVerts=p.meshVerts;rayObstacle.meshIndices=p.meshIndices;rayObstacle.losRadius=p.radius+pad;
    let hit=segmentMeshHit(start,end,rayObstacle,false,stats);
    if(hit!==undefined||pad<=0)return hit;
    // Four offset rays provide the existing small projectile contact margin.
    // They still hit real triangles: padding never turns an engine gap solid.
    const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z,len=Math.hypot(dx,dy,dz);
    if(len<1e-12)return undefined;
    let ux=-dz,uy=0,uz=dx,ul=Math.hypot(ux,uz);if(ul<1e-12){ux=1;uz=0;ul=1;}
    ux/=ul;uz/=ul;const vx=dy*uz/len,vy=(dz*ux-dx*uz)/len,vz=-dy*ux/len;
    const sx=start.x,sy=start.y,sz=start.z,ex=end.x,ey=end.y,ez=end.z;
    for(let i=0;i<4;i++){const sign=i%2?1:-1,x=sign*pad*(i<2?ux:vx),y=sign*pad*(i<2?uy:vy),z=sign*pad*(i<2?uz:vz);
        start.x=sx+x;start.y=sy+y;start.z=sz+z;end.x=ex+x;end.y=ey+y;end.z=ez+z;
        const t=segmentMeshHit(start,end,rayObstacle,false,stats);if(t!==undefined&&(hit===undefined||t<hit))hit=t;
    }
    start.x=sx;start.y=sy;start.z=sz;end.x=ex;end.y=ey;end.z=ez;
    return hit;
}
// Review/test query for the same solid boxes used by hard contacts.
export function segmentShipContactHullHit(start,end,position,rotation,variant,scale=1){
    const p=SHIP_COLLIDERS[variant]??SHIP_COLLIDERS.kestrel;
    rotate(start.x-position[0],start.y-position[1],start.z-position[2],-rotation[0],-rotation[1],-rotation[2],rotation[3],localStart);
    rotate(end.x-position[0],end.y-position[1],end.z-position[2],-rotation[0],-rotation[1],-rotation[2],rotation[3],localEnd);
    const sx=localStart.x/scale,sy=localStart.y/scale,sz=localStart.z/scale,dx=(localEnd.x-localStart.x)/scale,dy=(localEnd.y-localStart.y)/scale,dz=(localEnd.z-localStart.z)/scale,b=p.boxes;
    let hit=Infinity;
    function box(loX,loY,loZ,hiX,hiY,hiZ){let near=0,far=Math.min(1,hit);for(let a=0;a<3;a++){const s=a===0?sx:a===1?sy:sz,d=a===0?dx:a===1?dy:dz,lo=a===0?loX:a===1?loY:loZ,hi=a===0?hiX:a===1?hiY:hiZ;
        if(Math.abs(d)<1e-14){if(s<lo||s>hi)return Infinity;}else{const u=(lo-s)/d,v=(hi-s)/d;near=Math.max(near,Math.min(u,v));far=Math.min(far,Math.max(u,v));if(near>far)return Infinity;}}
        return near;
    }
    for(let at=0;at<p.nodes.length;){const n=p.nodes[at];if(!Number.isFinite(box(n.minX,n.minY,n.minZ,n.maxX,n.maxY,n.maxZ))){at=n.skip;continue;}at++;if(!n.leaf)continue;
        for(let i=n.first;i<n.end;i++){const j=p.order[i];hit=Math.min(hit,box(b[j],b[j+1],b[j+2],b[j+3],b[j+4],b[j+5]));}
    }return hit<=1?hit:undefined;
}

const contactScratch={x:0,y:0,z:0,push:0},halfA=new Float64Array(3),halfB=new Float64Array(3),matrix=new Float64Array(9);
const bounds=new Float64Array(6),triangle=new Float64Array(9);
let currentProfile,result,queryStats;
const pose={scale:1,x:0,y:0,z:0,w:1,depth:0};
function begin(position,q,variant,scale,out,stats){currentProfile=SHIP_COLLIDERS[variant]??SHIP_COLLIDERS.kestrel;pose.scale=scale;pose.x=q.x;pose.y=q.y;pose.z=q.z;pose.w=q.w;pose.depth=0;result=out;queryStats=stats;}
function record(){const push=contactScratch.push*pose.scale+.015;if(push<=pose.depth)return;
    rotate(contactScratch.x,contactScratch.y,contactScratch.z,pose.x,pose.y,pose.z,pose.w,rotated);
    result.x=rotated.x;result.y=rotated.y;result.z=rotated.z;result.push=push;pose.depth=push;
}
function visits(callback){const p=currentProfile,b=p.boxes;
    for(let at=0;at<p.nodes.length;){const n=p.nodes[at];if(queryStats)queryStats.boundsTests=(queryStats.boundsTests??0)+1;
        if(n.maxX<bounds[0]||n.minX>bounds[3]||n.maxY<bounds[1]||n.minY>bounds[4]||n.maxZ<bounds[2]||n.minZ>bounds[5]){at=n.skip;continue;}at++;if(!n.leaf)continue;
        for(let i=n.first;i<n.end;i++){const j=p.order[i];if(b[j+3]<bounds[0]||b[j]>bounds[3]||b[j+4]<bounds[1]||b[j+1]>bounds[4]||b[j+5]<bounds[2]||b[j+2]>bounds[5])continue;
            if(queryStats)queryStats.partTests=(queryStats.partTests??0)+1;callback(j);
        }
    }
}
function triangleContact(j){const b=currentProfile.boxes;
    if(triangleCellContact(triangle,b,j,contactScratch)){
        // An individual cell can cross a wall before the ship centre does.
        // Resolve toward the actor's side, not toward that penetrated cell's
        // side, which would pull the whole ship farther into a solid wall.
        let x=contactScratch.x,y=contactScratch.y,z=contactScratch.z;
        if(x*(triangle[0]+triangle[3]+triangle[6])+y*(triangle[1]+triangle[4]+triangle[7])+z*(triangle[2]+triangle[5]+triangle[8])>0){
            x=-x;y=-y;z=-z;contactScratch.x=x;contactScratch.y=y;contactScratch.z=z;
            const cx=(b[j]+b[j+3])/2,cy=(b[j+1]+b[j+4])/2,cz=(b[j+2]+b[j+5])/2,hx=(b[j+3]-b[j])/2,hy=(b[j+4]-b[j+1])/2,hz=(b[j+5]-b[j+2])/2;
            const hi=Math.max(x*triangle[0]+y*triangle[1]+z*triangle[2],x*triangle[3]+y*triangle[4]+z*triangle[5],x*triangle[6]+y*triangle[7]+z*triangle[8]);
            contactScratch.push=Math.max(0,hi-(cx*x+cy*y+cz*z-hx*Math.abs(x)-hy*Math.abs(y)-hz*Math.abs(z)));
        }record();
    }
}
// A rock or station facet is usually much larger than the hull, so its bounding
// box covers every fitted cell while its plane passes the hull by. Reject whole
// branches against that plane. The exact cell test begins with the same axis and
// has a tighter tolerance, so a skipped cell could never have been a contact.
// Surviving cells keep their order.
function queryTriangle(){
    const t=triangle,ax=t[0],ay=t[1],az=t[2];
    const ux=t[3]-ax,uy=t[4]-ay,uz=t[5]-az,vx=t[6]-ax,vy=t[7]-ay,vz=t[8]-az;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const loX=Math.min(ax,t[3],t[6]),loY=Math.min(ay,t[4],t[7]),loZ=Math.min(az,t[5],t[8]);
    const hiX=Math.max(ax,t[3],t[6]),hiY=Math.max(ay,t[4],t[7]),hiZ=Math.max(az,t[5],t[8]);
    const px=Math.abs(nx)/2,py=Math.abs(ny)/2,pz=Math.abs(nz)/2;
    const nodes=currentProfile.nodes,order=currentProfile.order,b=currentProfile.boxes,root=nodes[0];
    if(!root)return;
    // Offsets compare centre sums with full extents. The slack is far above the
    // rounding of either test, including the normal of a long thin sliver.
    const offset=nx*ax+ny*ay+nz*az;
    const reach=Math.max(Math.abs(loX),Math.abs(hiX),Math.abs(loY),Math.abs(hiY),Math.abs(loZ),Math.abs(hiZ))
        +Math.max(root.maxX-root.minX,root.maxY-root.minY,root.maxZ-root.minZ);
    const slack=2e-9+1e-9*(px+py+pz)*reach+1e-14*reach*reach*(hiX-loX+hiY-loY+hiZ-loZ);
    for(let at=0;at<nodes.length;){
        const n=nodes[at];
        if(queryStats)queryStats.boundsTests=(queryStats.boundsTests??0)+1;
        if(n.maxX<loX||n.minX>hiX||n.maxY<loY||n.minY>hiY||n.maxZ<loZ||n.minZ>hiZ
            ||Math.abs(offset-(nx*(n.minX+n.maxX)+ny*(n.minY+n.maxY)+nz*(n.minZ+n.maxZ))/2)
                >px*(n.maxX-n.minX)+py*(n.maxY-n.minY)+pz*(n.maxZ-n.minZ)+slack){at=n.skip;continue;}
        at++;
        if(!n.leaf)continue;
        for(let i=n.first;i<n.end;i++){
            const j=order[i];
            if(b[j+3]<loX||b[j]>hiX||b[j+4]<loY||b[j+1]>hiY||b[j+5]<loZ||b[j+2]>hiZ
                ||Math.abs(offset-(nx*(b[j]+b[j+3])+ny*(b[j+1]+b[j+4])+nz*(b[j+2]+b[j+5]))/2)
                    >px*(b[j+3]-b[j])+py*(b[j+4]-b[j+1])+pz*(b[j+5]-b[j+2])+slack)continue;
            if(queryStats)queryStats.partTests=(queryStats.partTests??0)+1;
            triangleContact(j);
        }
    }
}
export function shipVsStation(position,q,variant,scale,collider,out,stats){
    if(!collider?.nodes.length)return false;begin(position,q,variant,scale,out,stats);
    const x=position.x-collider.origin[0],y=position.y-collider.origin[1],z=position.z-collider.origin[2],reach=currentProfile.radius*scale;
    const {nodes,stack,vertices,order}=collider;let pending=1;stack[0]=0;
    while(pending){const n=nodes[stack[--pending]],{min,max}=n;
        if(x+reach<min[0]||x-reach>max[0]||y+reach<min[1]||y-reach>max[1]||z+reach<min[2]||z-reach>max[2])continue;
        if(n.left>=0){stack[pending++]=n.left;stack[pending++]=n.right;continue;}
        for(let i=n.first;i<n.last;i++){const t=order[i]*9;for(let k=0;k<9;k+=3){rotate(vertices[t+k]-x,vertices[t+k+1]-y,vertices[t+k+2]-z,-pose.x,-pose.y,-pose.z,pose.w,rotated);triangle[k]=rotated.x/scale;triangle[k+1]=rotated.y/scale;triangle[k+2]=rotated.z/scale;}queryTriangle();}
    }return pose.depth>0;
}
const sphere={x:0,y:0,z:0,radius:0};
function sphereContact(j){const b=currentProfile.boxes,x=Math.max(b[j],Math.min(b[j+3],sphere.x)),y=Math.max(b[j+1],Math.min(b[j+4],sphere.y)),z=Math.max(b[j+2],Math.min(b[j+5],sphere.z));
    const dx=x-sphere.x,dy=y-sphere.y,dz=z-sphere.z,d=Math.hypot(dx,dy,dz);if(d>=sphere.radius)return;
    if(d>1e-12){contactScratch.x=dx/d;contactScratch.y=dy/d;contactScratch.z=dz/d;contactScratch.push=sphere.radius-d;}
    else{let best=Infinity,axis=0,sign=1;for(let a=0;a<3;a++){const c=a===0?sphere.x:a===1?sphere.y:sphere.z,lo=c-b[j+a],hi=b[j+a+3]-c;if(lo<best){best=lo;axis=a;sign=1;}if(hi<best){best=hi;axis=a;sign=-1;}}
        contactScratch.x=axis===0?sign:0;contactScratch.y=axis===1?sign:0;contactScratch.z=axis===2?sign:0;contactScratch.push=best+sphere.radius;
    }record();
}
export function shipVsSphere(position,q,variant,scale,x,y,z,radius,out,stats){
    begin(position,q,variant,scale,out,stats);rotate(x-position.x,y-position.y,z-position.z,-pose.x,-pose.y,-pose.z,pose.w,rotated);
    sphere.x=rotated.x/scale;sphere.y=rotated.y/scale;sphere.z=rotated.z/scale;sphere.radius=radius/scale;
    // At low altitude the moon's bounding box can cover the entire fighter.
    // Reject clear air before visiting every fitted hull cell, in hull units.
    const reach=sphere.radius+currentProfile.contactRadius+1e-5;
    if(sphere.x*sphere.x+sphere.y*sphere.y+sphere.z*sphere.z>reach*reach)return false;
    bounds[0]=sphere.x-sphere.radius;bounds[1]=sphere.y-sphere.radius;bounds[2]=sphere.z-sphere.radius;bounds[3]=sphere.x+sphere.radius;bounds[4]=sphere.y+sphere.radius;bounds[5]=sphere.z+sphere.radius;
    visits(sphereContact);return pose.depth>0;
}
function relativeMatrix(bq){
    rotate(1,0,0,bq.x,bq.y,bq.z,bq.w,rotated);rotate(rotated.x,rotated.y,rotated.z,-pose.x,-pose.y,-pose.z,pose.w,rotated);matrix[0]=rotated.x;matrix[3]=rotated.y;matrix[6]=rotated.z;
    rotate(0,1,0,bq.x,bq.y,bq.z,bq.w,rotated);rotate(rotated.x,rotated.y,rotated.z,-pose.x,-pose.y,-pose.z,pose.w,rotated);matrix[1]=rotated.x;matrix[4]=rotated.y;matrix[7]=rotated.z;
    rotate(0,0,1,bq.x,bq.y,bq.z,bq.w,rotated);rotate(rotated.x,rotated.y,rotated.z,-pose.x,-pose.y,-pose.z,pose.w,rotated);matrix[2]=rotated.x;matrix[5]=rotated.y;matrix[8]=rotated.z;
}
const boxCenter = {x:0, y:0, z:0};
function boxContact(j){const b=currentProfile.boxes;halfA[0]=(b[j+3]-b[j])/2;halfA[1]=(b[j+4]-b[j+1])/2;halfA[2]=(b[j+5]-b[j+2])/2;
    if(boxBoxContact(boxCenter.x-(b[j]+b[j+3])/2,boxCenter.y-(b[j+1]+b[j+4])/2,boxCenter.z-(b[j+2]+b[j+5])/2,halfA,halfB,matrix,contactScratch))record();
}
function boxBounds(){const ex=Math.abs(matrix[0])*halfB[0]+Math.abs(matrix[1])*halfB[1]+Math.abs(matrix[2])*halfB[2],ey=Math.abs(matrix[3])*halfB[0]+Math.abs(matrix[4])*halfB[1]+Math.abs(matrix[5])*halfB[2],ez=Math.abs(matrix[6])*halfB[0]+Math.abs(matrix[7])*halfB[1]+Math.abs(matrix[8])*halfB[2];
    bounds[0]=boxCenter.x-ex;bounds[1]=boxCenter.y-ey;bounds[2]=boxCenter.z-ez;bounds[3]=boxCenter.x+ex;bounds[4]=boxCenter.y+ey;bounds[5]=boxCenter.z+ez;
}
const obstacleQuaternion={x:0,y:0,z:0,w:1};
export function shipVsBox(position,q,variant,scale,obstacle,out,stats){
    begin(position,q,variant,scale,out,stats);const b=obstacle.box;obstacleQuaternion.x=b.qx;obstacleQuaternion.y=b.qy;obstacleQuaternion.z=b.qz;obstacleQuaternion.w=b.qw;relativeMatrix(obstacleQuaternion);
    rotate(obstacle.x-position.x,obstacle.y-position.y,obstacle.z-position.z,-pose.x,-pose.y,-pose.z,pose.w,rotated);boxCenter.x=rotated.x/scale;boxCenter.y=rotated.y/scale;boxCenter.z=rotated.z/scale;
    halfB[0]=b.hx/scale;halfB[1]=b.hy/scale;halfB[2]=b.hz/scale;boxBounds();visits(boxContact);return pose.depth>0;
}
export function shipVsMesh(position,q,variant,scale,obstacle,out,stats){
    const v=obstacle.meshVerts,indices=obstacle.meshIndices;if(!v||!indices)return false;
    const profile=SHIP_COLLIDERS[variant]??SHIP_COLLIDERS.kestrel,b=obstacle.box;
    // Field geometry already knows its farthest vertex. Most neighbouring
    // rocks never need a triangle tree. Allow for the Float32 vertex write
    // performed after the baker measured the radius at full precision.
    let tree, meshReach;
    if (obstacle.maxReach !== undefined) meshReach = obstacle.maxReach * 1.0000001;
    else {
        tree = prepareSurfaceMeshIndex(v,indices);
        meshReach = tree.radius;
    }
    const dx=position.x-obstacle.x,dy=position.y-obstacle.y,dz=position.z-obstacle.z;
    const radius=meshReach+profile.contactRadius*scale+1e-5;
    if(dx*dx+dy*dy+dz*dz>radius*radius){
        if(stats)stats.meshRejects=(stats.meshRejects??0)+1;
        return embeddedMeshContact(position,q,variant,scale,obstacle,out,stats);
    }
    tree ??= prepareSurfaceMeshIndex(v,indices);
    rotate(dx,dy,dz,-b.qx,-b.qy,-b.qz,b.qw,rotated);
    const lx=rotated.x,ly=rotated.y,lz=rotated.z;
    // Most grid neighbours are far outside the hull. Reject them before building
    // relative transforms; use the mesh's actual bounds, not its visual radius.
    const root=tree.nodes[0],reach=profile.radius*scale;
    if(!root||root.maxX<lx-reach||root.minX>lx+reach||root.maxY<ly-reach||root.minY>ly+reach||root.maxZ<lz-reach||root.minZ>lz+reach){
        if(stats)stats.meshRejects=(stats.meshRejects??0)+1;
        return embeddedMeshContact(position,q,variant,scale,obstacle,out,stats);
    }
    begin(position,q,variant,scale,out,stats);
    obstacleQuaternion.x=b.qx;obstacleQuaternion.y=b.qy;obstacleQuaternion.z=b.qz;obstacleQuaternion.w=b.qw;relativeMatrix(obstacleQuaternion);
    // Bound the fitted solid cells in obstacle space. The old sphere cube was
    // particularly loose for thin fighters beside a large rock surface. Keep
    // the original traversal/contact order and pad only for floating arithmetic.
    const hull=profile.nodes[0],hx=(hull.maxX-hull.minX)*scale/2,hy=(hull.maxY-hull.minY)*scale/2,hz=(hull.maxZ-hull.minZ)*scale/2;
    const sx=(hull.minX+hull.maxX)*scale/2,sy=(hull.minY+hull.maxY)*scale/2,sz=(hull.minZ+hull.maxZ)*scale/2;
    const cx=lx+matrix[0]*sx+matrix[3]*sy+matrix[6]*sz,cy=ly+matrix[1]*sx+matrix[4]*sy+matrix[7]*sz,cz=lz+matrix[2]*sx+matrix[5]*sy+matrix[8]*sz;
    const pad=1e-7*Math.max(1,reach,Math.abs(lx),Math.abs(ly),Math.abs(lz));
    const ex=Math.abs(matrix[0])*hx+Math.abs(matrix[3])*hy+Math.abs(matrix[6])*hz+pad,ey=Math.abs(matrix[1])*hx+Math.abs(matrix[4])*hy+Math.abs(matrix[7])*hz+pad,ez=Math.abs(matrix[2])*hx+Math.abs(matrix[5])*hy+Math.abs(matrix[8])*hz+pad;
    const minX=cx-ex,minY=cy-ey,minZ=cz-ez,maxX=cx+ex,maxY=cy+ey,maxZ=cz+ez;
    const nodeMinX=Math.max(lx-reach,minX),nodeMinY=Math.max(ly-reach,minY),nodeMinZ=Math.max(lz-reach,minZ),nodeMaxX=Math.min(lx+reach,maxX),nodeMaxY=Math.min(ly+reach,maxY),nodeMaxZ=Math.min(lz+reach,maxZ);
    rotate(obstacle.x-position.x,obstacle.y-position.y,obstacle.z-position.z,-pose.x,-pose.y,-pose.z,pose.w,rotated);
    const ox=rotated.x,oy=rotated.y,oz=rotated.z;
    for(let at=0;at<tree.nodes.length;){const n=tree.nodes[at];if(stats)stats.meshBoundsTests=(stats.meshBoundsTests??0)+1;
        if(n.maxX<nodeMinX||n.minX>nodeMaxX||n.maxY<nodeMinY||n.minY>nodeMaxY||n.maxZ<nodeMinZ||n.minZ>nodeMaxZ){at=n.skip;continue;}at++;if(!n.leaf)continue;
        for(let i=n.first;i<n.end;i++){
            const t=tree.order[i],a=indices[t]*3,c=indices[t+1]*3,d=indices[t+2]*3;
            // A leaf contains up to twelve triangles. Its neighbours need not
            // touch this hull even when the leaf's combined bounds do.
            if(Math.max(v[a],v[c],v[d])<minX||Math.min(v[a],v[c],v[d])>maxX
                ||Math.max(v[a+1],v[c+1],v[d+1])<minY||Math.min(v[a+1],v[c+1],v[d+1])>maxY
                ||Math.max(v[a+2],v[c+2],v[d+2])<minZ||Math.min(v[a+2],v[c+2],v[d+2])>maxZ)continue;
            if(stats)stats.meshTriangles=(stats.meshTriangles??0)+1;
            for(let k=0;k<3;k++){const j=indices[t+k]*3,x=v[j],y=v[j+1],z=v[j+2];triangle[k*3]=(matrix[0]*x+matrix[1]*y+matrix[2]*z+ox)/scale;triangle[k*3+1]=(matrix[3]*x+matrix[4]*y+matrix[5]*z+oy)/scale;triangle[k*3+2]=(matrix[6]*x+matrix[7]*y+matrix[8]*z+oz)/scale;}queryTriangle();
        }
    }
    return pose.depth>0||embeddedMeshContact(position,q,variant,scale,obstacle,out,stats);
}
function embeddedMeshContact(position,q,variant,scale,obstacle,out,stats){
    if(!obstacle.surfaceOnly&&obstacle.minReach>0){
        const dx=position.x-obstacle.x,dy=position.y-obstacle.y,dz=position.z-obstacle.z;
        // Only an actual inscribed solid core permits embedded-spawn recovery.
        // Never infer a filled interior for wreck shells, rings or engine bores.
        if(dx*dx+dy*dy+dz*dz<obstacle.minReach*obstacle.minReach)
            return shipVsSphere(position,q,variant,scale,obstacle.x,obstacle.y,obstacle.z,obstacle.minReach,out,stats);
    }return false;
}
const hollowMeshes=new WeakMap();
export function shipVsObstacle(position,q,variant,scale,obstacle,out,stats){
    if(obstacle.meshVerts)return shipVsMesh(position,q,variant,scale,obstacle,out,stats);
    if(obstacle.shape==='ring'||obstacle.shape==='engine'){
        let mesh=hollowMeshes.get(obstacle);
        if(!mesh){const source=graveyardCollisionMesh({kind:obstacle.shape,scale:obstacle.scale});mesh={...obstacle,meshVerts:source.verts,meshIndices:source.indices,surfaceOnly:true};hollowMeshes.set(obstacle,mesh);}
        return shipVsMesh(position,q,variant,scale,mesh,out,stats);
    }
    if(obstacle.box)return shipVsBox(position,q,variant,scale,obstacle,out,stats);
    return shipVsSphere(position,q,variant,scale,obstacle.x,obstacle.y,obstacle.z,obstacle.collisionRadius??obstacle.radius,out,stats);
}
const pairs=new Uint32Array(1024);
export function shipVsShip(posA,qA,variantA,scaleA,posB,qB,variantB,scaleB,out,stats){
    const a=SHIP_COLLIDERS[variantA]??SHIP_COLLIDERS.kestrel,b=SHIP_COLLIDERS[variantB]??SHIP_COLLIDERS.kestrel;
    const dx=posB.x-posA.x, dy=posB.y-posA.y, dz=posB.z-posA.z;
    // contactRadius encloses the root box, including its off-centre corners.
    const reach=a.contactRadius*scaleA + b.contactRadius*scaleB + 1e-5;
    if (dx*dx + dy*dy + dz*dz > reach*reach) {
        if (stats) stats.boundsTests=(stats.boundsTests??0)+1;
        return false;
    }
    begin(posA,qA,variantA,scaleA,out,stats);
    const ratio=scaleB/scaleA;
    relativeMatrix(qB);rotate(dx,dy,dz,-pose.x,-pose.y,-pose.z,pose.w,rotated);const ox=rotated.x/scaleA,oy=rotated.y/scaleA,oz=rotated.z/scaleA;
    let pending=2;pairs[0]=0;pairs[1]=0;
    while(pending){const ib=pairs[--pending],ia=pairs[--pending],na=a.nodes[ia],nb=b.nodes[ib];
        const x=(nb.minX+nb.maxX)*ratio/2,y=(nb.minY+nb.maxY)*ratio/2,z=(nb.minZ+nb.maxZ)*ratio/2;
        boxCenter.x=matrix[0]*x+matrix[1]*y+matrix[2]*z+ox;boxCenter.y=matrix[3]*x+matrix[4]*y+matrix[5]*z+oy;boxCenter.z=matrix[6]*x+matrix[7]*y+matrix[8]*z+oz;
        halfB[0]=(nb.maxX-nb.minX)*ratio/2;halfB[1]=(nb.maxY-nb.minY)*ratio/2;halfB[2]=(nb.maxZ-nb.minZ)*ratio/2;boxBounds();
        if(stats)stats.boundsTests=(stats.boundsTests??0)+1;
        if(na.maxX<bounds[0]||na.minX>bounds[3]||na.maxY<bounds[1]||na.minY>bounds[4]||na.maxZ<bounds[2]||na.minZ>bounds[5])continue;
        halfA[0]=(na.maxX-na.minX)*.5;halfA[1]=(na.maxY-na.minY)*.5;halfA[2]=(na.maxZ-na.minZ)*.5;
        if(!boxBoxOverlap(boxCenter.x-(na.minX+na.maxX)*.5,boxCenter.y-(na.minY+na.maxY)*.5,boxCenter.z-(na.minZ+na.maxZ)*.5,halfA,halfB,matrix))continue;
        // Keep authored traversal order: the first solid cell supplies the
        // response normal. Prune empty regions without changing that contact.
        if(!na.leaf){pairs[pending++]=ia+1;pairs[pending++]=ib;pairs[pending++]=a.nodes[ia+1].skip;pairs[pending++]=ib;continue;}
        if(!nb.leaf){
            // A leaf groups several fitted solids. Its enclosing box can
            // bridge an entire empty bay. Visit the other hull's children
            // only if at least one of those solids can reach their parent.
            let touches=false;
            const cells=a.boxes, pad=1e-7*(1+Math.abs(boxCenter.x)+Math.abs(boxCenter.y)+Math.abs(boxCenter.z)+halfB[0]+halfB[1]+halfB[2]);
            for(let i=na.first;i<na.end;i++){
                const k=a.order[i];
                if(cells[k+3]>=bounds[0]-pad && cells[k]<=bounds[3]+pad &&
                   cells[k+4]>=bounds[1]-pad && cells[k+1]<=bounds[4]+pad &&
                   cells[k+5]>=bounds[2]-pad && cells[k+2]<=bounds[5]+pad){touches=true;break;}
            }
            if(touches){pairs[pending++]=ia;pairs[pending++]=ib+1;pairs[pending++]=ia;pairs[pending++]=b.nodes[ib+1].skip;}
            continue;
        }
        for(let j=nb.first;j<nb.end;j++){const k=b.order[j],v=b.boxes,x=(v[k]+v[k+3])*ratio/2,y=(v[k+1]+v[k+4])*ratio/2,z=(v[k+2]+v[k+5])*ratio/2;
            boxCenter.x=matrix[0]*x+matrix[1]*y+matrix[2]*z+ox;boxCenter.y=matrix[3]*x+matrix[4]*y+matrix[5]*z+oy;boxCenter.z=matrix[6]*x+matrix[7]*y+matrix[8]*z+oz;
            halfB[0]=(v[k+3]-v[k])*ratio/2;halfB[1]=(v[k+4]-v[k+1])*ratio/2;halfB[2]=(v[k+5]-v[k+2])*ratio/2;
            boxBounds();
            for(let i=na.first;i<na.end;i++){
                const part=a.order[i],cells=a.boxes;
                if(cells[part+3]<bounds[0]-1e-9||cells[part]>bounds[3]+1e-9||cells[part+4]<bounds[1]-1e-9||cells[part+1]>bounds[4]+1e-9||cells[part+5]<bounds[2]-1e-9||cells[part+2]>bounds[5]+1e-9)continue;
                if(stats)stats.partTests=(stats.partTests??0)+1;boxContact(part);
                if(pose.depth>0){
                    // One real solid contact is sufficient to detect a pair.
                    // Deep spawn/ram overlaps need a whole-body exit, otherwise
                    // thousands of internal cell pairs add work but barely push.
                    const ar=a.nodes[0],br=b.nodes[0];
                    const acx=(ar.minX+ar.maxX)/2,acy=(ar.minY+ar.maxY)/2,acz=(ar.minZ+ar.maxZ)/2;
                    const bx=(br.minX+br.maxX)*ratio/2,by=(br.minY+br.maxY)*ratio/2,bz=(br.minZ+br.maxZ)*ratio/2;
                    const rx=matrix[0]*bx+matrix[1]*by+matrix[2]*bz+ox-acx,ry=matrix[3]*bx+matrix[4]*by+matrix[5]*bz+oy-acy,rz=matrix[6]*bx+matrix[7]*by+matrix[8]*bz+oz-acz;
                    halfA[0]=(ar.maxX-ar.minX)/2;halfA[1]=(ar.maxY-ar.minY)/2;halfA[2]=(ar.maxZ-ar.minZ)/2;
                    if((rx/halfA[0])**2+(ry/halfA[1])**2+(rz/halfA[2])**2<.36){
                        halfB[0]=(br.maxX-br.minX)*ratio/2;halfB[1]=(br.maxY-br.minY)*ratio/2;halfB[2]=(br.maxZ-br.minZ)*ratio/2;
                        if(boxBoxContact(rx,ry,rz,halfA,halfB,matrix,contactScratch))record();
                    }
                    return true;
                }
            }
        }
    }return pose.depth>0;
}
