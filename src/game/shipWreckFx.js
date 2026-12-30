import * as THREE from 'three';
import {hashString,seededRandom} from './random.js';
import {fractureGeometry} from './shipGeometry.js';
import {restoreAuthoredCoverage} from './hullPresentation.js';
import {vacateCanopy} from './canopyInterior.js';
import {finishStartupWork,yieldStartup} from './startupWork.js';
import {blastHeft} from './explosionFx.js';
// Hull diagonal (world units) up to which a break-up stays fighter-violent.
const WRECK_FIGHTER_LENGTH=36;

// Sealed visual and collision sections share their fracture planes and branch IDs.
const axisY = new THREE.Vector3(0,1,0);
const isSolid = mesh => mesh.isMesh && mesh.geometry?.attributes.position &&
    (Array.isArray(mesh.material)?mesh.material:[mesh.material]).some(m=>m?.isMeshStandardMaterial);
const mix3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
function interpolate(a,b,t,collisionOnly){
    const p=mix3(a.p,b.p,t);
    if(collisionOnly)return {p};
    return {p,n:mix3(a.n,b.n,t),uv:[a.uv[0]+(b.uv[0]-a.uv[0])*t,a.uv[1]+(b.uv[1]-a.uv[1])*t],
        c:mix3(a.c,b.c,t),pp:mix3(a.pp??a.p,b.pp??b.p,t),pn:mix3(a.pn??a.n,b.pn??b.n,t)};
}
const distance = (v,plane) => v.p[0]*plane.n.x+v.p[1]*plane.n.y+v.p[2]*plane.n.z-plane.d;
const fan=(out,vertices,mat)=>{for(let i=1;i+1<vertices.length;i++)out.push({v:[vertices[0],vertices[i],vertices[i+1]],mat});};
function* closeCut(segments,plane,negative,positive,epsilon,tile,collisionOnly) {
    // Weld once. Both ends refer to the same edge, so walking a loop needs
    // neither new string keys nor a temporary list of unused neighbours.
    const nodes=new Map();
    const key=p=>Math.round(p[0]/epsilon)+','+Math.round(p[1]/epsilon)+','+Math.round(p[2]/epsilon);
    let processed=0;
    for(const [a,b]of segments){
        if(++processed%128===0)yield;
        const ka=key(a),kb=key(b);
        if(ka===kb)continue;
        let left=nodes.get(ka),right=nodes.get(kb);
        if(!left)nodes.set(ka,left={p:a,edges:new Map()});
        if(!right)nodes.set(kb,right={p:b,edges:new Map()});
        if(left.edges.has(right))continue;
        const edge={used:false};
        left.edges.set(right,edge);
        right.edges.set(left,edge);
    }
    const sideA=new THREE.Vector3(),sideB=new THREE.Vector3(),base=new THREE.Vector3();
    const u=new THREE.Vector3().crossVectors(Math.abs(plane.n.y)<.9?axisY:new THREE.Vector3(1,0,0),plane.n).normalize(),v=new THREE.Vector3().crossVectors(plane.n,u);
    const project=p=>new THREE.Vector2(p[0]*u.x+p[1]*u.y+p[2]*u.z,p[0]*v.x+p[1]*v.y+p[2]*v.z);
    for(const start of nodes.values())for(const [next,first] of start.edges){
        if(first.used)continue;
        first.used=true;
        const loop=[start.p];let current=next,closed=false;
        for(let guard=0;guard<=nodes.size;guard++){
            if(current===start){closed=true;break;}
            loop.push(current.p);
            let following;
            for(const [neighbor,edge] of current.edges){
                if(edge.used)continue;
                edge.used=true;following=neighbor;break;
            }
            if(!following)break;
            current=following;
        }
        if(!closed||loop.length<3)continue;
        const points=loop.map(project),faces=THREE.ShapeUtils.triangulateShape(points,[]);
        for(const face of faces){
            if(++processed%128===0)yield;
            const vertices=face.map(i=>collisionOnly?{p:loop[i]}:({p:loop[i],n:plane.n.toArray(),uv:[points[i].x/tile,points[i].y/tile],c:[1,1,1]}));
            // Correct outward winding on both sides; the original UVs/normals
            // on the exterior are left untouched.
            base.fromArray(vertices[0].p);
            sideA.fromArray(vertices[1].p).sub(base);
            sideB.fromArray(vertices[2].p).sub(base);
            if(sideA.cross(sideB).dot(plane.n)<0)vertices.reverse();
            negative.push({v:vertices,mat:-1});
            const back=[vertices[2],vertices[1],vertices[0]];
            positive.push({v:collisionOnly?back:back.map(x=>({...x,n:x.n.map(n=>-n)})),mat:-1});
        }
    }
}
function* split(triangles,plane,epsilon,tile,collisionOnly=false){
    const negative=[],positive=[],segments=[];
    let processed=0;
    for(const t of triangles){
        if(++processed%512===0)yield;
        const a=distance(t.v[0],plane),b=distance(t.v[1],plane),c=distance(t.v[2],plane);
        if(a>=-epsilon&&b>=-epsilon&&c>=-epsilon){positive.push(t);continue;}
        if(a<=epsilon&&b<=epsilon&&c<=epsilon){negative.push(t);continue;}
        const snapped=[a,b,c].map(d=>Math.abs(d)<epsilon?0:d);
        const lo=[],hi=[],cut=[];
        for(let i=0;i<3;i++){
            const j=(i+1)%3,da=snapped[i],db=snapped[j],vertex=t.v[i];
            if(da<=0)lo.push(vertex);
            if(da>=0)hi.push(vertex);
            if(da===0)cut.push(vertex.p);
            if((da<0&&db>0)||(da>0&&db<0)){
                // Both clipped polygons have the same edge vertex. Fracture
                // passes only read these attributes after interpolation.
                const hit=interpolate(vertex,t.v[j],da/(da-db),collisionOnly);
                lo.push(hit);hi.push(hit);
                // The cap owns its vertex independently of the exterior.
                cut.push(hit.p.slice());
            }
        }
        fan(negative,lo,t.mat);
        fan(positive,hi,t.mat);
        if(cut.length===2)segments.push(cut);
    }
    yield* closeCut(segments,plane,negative,positive,epsilon*4,tile,collisionOnly);return[negative,positive];
}
function fractureTree(bounds,seed){
    const size=bounds.getSize(new THREE.Vector3()),c=bounds.getCenter(new THREE.Vector3()),random=seededRandom(seed??size.toArray().map(n=>n.toFixed(3)).join(':'));
    const plane=(normal,point)=>{const n=new THREE.Vector3(...normal).normalize();return{n,d:n.dot(point)};};
    const p=(x,y,z)=>new THREE.Vector3(c.x+x*size.x,c.y+y*size.y,c.z+z*size.z);
    // Bow/canopy, offset midship break and separate port/centre/starboard
    // propulsion sections. Slightly oblique planes avoid identical bread slices.
    return {plane:plane([.11,.13,1],p(0,0,-.23+(random()-.5)*.07)),lo:{plane:plane([.12,1,.18],p(0,.015,-.35))},hi:{plane:plane([-.09,-.12,1],p(0,0,.15+(random()-.5)*.08)),lo:{plane:plane([1,.16,-.12],p(-.06+(random()-.5)*.08,0,0))},hi:{plane:plane([1,-.13,.08],p(-.19,0,.35)),hi:{plane:plane([1,.11,-.06],p(.19,0,.35))}}}};
}
export function* fractureLeaves(triangles,bounds,seed,collisionOnly=false){
    const size=bounds.getSize(new THREE.Vector3()),epsilon=Math.max(size.x,size.y,size.z)*1e-6;
    const tile=Math.max(.1,Math.min(size.x,size.z)*.12),leaves=[];
    function* visit(tris,node,key,planes){
        if(!tris.length)return;
        if(!node){leaves.push({tris,planes,key});return;}
        const [lo,hi]=yield* split(tris,node.plane,epsilon,tile,collisionOnly);
        yield;
        yield* visit(lo,node.lo,key*2,[...planes,node.plane]);
        yield* visit(hi,node.hi,key*2+1,[...planes,node.plane]);
    }
    yield* visit(triangles,fractureTree(bounds,seed),1,[]);
    return leaves;
}
function collect(source){
    source.updateWorldMatrix(true,true);
    const hull=source.userData.glb?source.children[0]:source;
    return collectHull(hull,source.matrixWorld.clone().invert(),source.userData,fighterSurfaces.has(source.wreckModel));
}
function collectHull(hull,inverse,settings,local=false){
    const meshes=[],hardware=[],bounds=new THREE.Box3();
    const detached=new Set(),hullMatrices=local?new Map():null;
    hull.traverse(mesh=>{
        // Flight position cancels analytically. Form a fighter's transform
        // inside its hull so distant or rotated ships get the same cut bytes.
        if(hullMatrices)hullMatrices.set(mesh,mesh===hull?mesh.matrix:
            new THREE.Matrix4().multiplyMatrices(hullMatrices.get(mesh.parent),mesh.matrix));
        if(!isSolid(mesh))return;
        let component,attachment=false,rotating=false;
        for(let p=mesh;p;p=p.parent){
            if(p===settings.rotor)rotating=true;
            const cargo=/^(?:pod_[0-5]|stack_[0-3]|rack_[0-5])$/.test(p.name);
            if(cargo&&settings.fractureBounds){
                component=p.name;
                if(!p.visible)detached.add(component);
            }else if(!p.visible)return;
            if(p===hull)break;
            if(p.userData.yaw||p.userData.pitch||/(?:[_.](?:yaw|pitch)|armament)$/i.test(p.name)
                ||!settings.fractureBounds&&(cargo||/^bay_(?:port|starboard)(?:_damaged)?$/.test(p.name)))attachment=true;
        }
        const matrix=hullMatrices?.get(mesh)??new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
        if(attachment){hardware.push({mesh,matrix});return;}
        const geometry=fractureGeometry(mesh);
        if(!geometry.boundingBox)geometry.computeBoundingBox();
        bounds.union(geometry.boundingBox.clone().applyMatrix4(matrix));
        meshes.push({mesh,geometry,matrix,component,rotating});
    });
    // Material sharing is part of the key, but UUIDs are not: livery clones
    // retain the same slot relationships while owning their colour/textures.
    const ids=new Map(),materials=[],slots=[];
    const signature=meshes.map(({mesh,matrix},i)=>{
        const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
        slots[i]=mats.map((m,j)=>{if(!ids.has(m)){ids.set(m,materials.length);materials.push({mesh:i,slot:j});}return ids.get(m);});
        return `${mesh.geometry.id}:${matrix.elements.map(n=>Math.round(n*1e5)).join(',')}:${slots[i]}`;
    }).join(';');
    return{meshes,hardware,bounds,materials,slots,signature,detached,fractureBounds:settings.fractureBounds,variant:settings.variant};
}
// Index the authored primitive layout by its geometry, component and transform.
// The live material partition is applied when reserving its draw objects.
const geometryHashes=new WeakMap();
function* hashGeometry(geometry){
    if(geometryHashes.has(geometry))return geometryHashes.get(geometry);
    let hash=2166136261;
    for(const attribute of [geometry.attributes.position,geometry.index]){
        if(!attribute)continue;
        const array=attribute.array??attribute.data.array;
        const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
        for(let start=0; start<bytes.length; start+=65536){
            const end=Math.min(start+65536,bytes.length);
            for(let i=start;i<end;i++)hash=Math.imul(hash^bytes[i],16777619);
            yield;
        }
    }
    hash=hashString(JSON.stringify(geometry.groups),hash);
    geometryHashes.set(geometry,hash);
    return hash;
}
function geometryHash(geometry){
    return geometryHashes.get(geometry)??finishStartupWork(hashGeometry(geometry));
}
export function wreckLayoutKey(data, rotorIndependent=false){
    const bounds=data.fractureBounds;
    const quantize=n=>Math.round(n*1e5);
    const schema=hashString('wreck-planes-and-layout-v2');
    let hash=hashString(bounds?[...bounds.min.toArray(),...bounds.max.toArray()].map(quantize).join(','):'',schema);
    for(const {geometry,matrix,component,rotating} of data.meshes)
        hash=hashString(`${geometryHash(geometry)};${rotorIndependent&&rotating?'rotor':matrix.elements.map(quantize)};${component??''}|`,hash);
    return data.variant+(rotorIndependent?'-rotor-':'-')+hash.toString(36);
}
function fillSurface(geometry,attributes) {
    for(const [name,attribute] of Object.entries(attributes))geometry.setAttribute(name,attribute);
    if(!attributes.normal)geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    geometry.userData.shared=true;
    return geometry;
}
const newGeometry=attributes=>fillSurface(new THREE.BufferGeometry(),attributes);
// Keep the arithmetic in a plain loop. The generator only carries the
// output arrays and the next batch across idle callbacks.
function writeCutFaces(triangles,start,end,origin,planes,length,tearScale,buffers){
    const {positions,normals,colors,paintPositions,paintNormals,uvs}=buffers;
    for(let i=start;i<end;i++){
        const t=triangles[i];
        const recess=t.mat===-1?length*.012:0;
        for(let j=0;j<3;j++){
            const v=t.v[j],index=i*3+j;
            let near=Infinity;
            for(let k=0;k<planes.length;k++)near=Math.min(near,Math.abs(distance(v,planes[k])));
            const edge=Math.max(0,1-near/(length*.018));
            const tear=near<length*1e-5?Math.sin((v.p[0]*4.7+v.p[1]*3.3+v.p[2]*4.1)/Math.max(.01,tearScale*30))*tearScale:0;
            const offset=index*3,shade=t.mat>=0?1-edge*.72:1;
            // The torn silhouette and recessed plate share the original paint coordinates.
            positions[offset]=v.p[0]+tear*.35-v.n[0]*recess-origin.x;
            positions[offset+1]=v.p[1]+tear*.8-v.n[1]*recess-origin.y;
            positions[offset+2]=v.p[2]+tear*.45-v.n[2]*recess-origin.z;
            const pp=v.pp??v.p,pn=v.pn??v.n;
            for(let c=0;c<3;c++){
                normals[offset+c]=v.n[c];
                paintPositions[offset+c]=pp[c];
                paintNormals[offset+c]=pn[c];
                colors[offset+c]=v.c[c]*shade;
            }
            uvs[index*2]=v.uv[0];uvs[index*2+1]=v.uv[1];
        }
    }
}
function* geometryFor(triangles,origin,planes=[],size=new THREE.Vector3(1,1,1),allocate=newGeometry){
    const length=Math.max(size.x,size.y,size.z),tearScale=Math.min(size.x,size.z)*.004;
    const count=triangles.length*3;
    const data=new Float32Array(count*17),span=count*3;
    const positions=data.subarray(0,span),normals=data.subarray(span,2*span),colors=data.subarray(2*span,3*span);
    const paintPositions=data.subarray(3*span,4*span),paintNormals=data.subarray(4*span,5*span),uvs=data.subarray(5*span);
    const buffers={positions,normals,colors,paintPositions,paintNormals,uvs};
    for(let i=0;i<triangles.length;i+=128){
        writeCutFaces(triangles,i,Math.min(i+128,triangles.length),origin,planes,length,tearScale,buffers);
        if(i+128<=triangles.length)yield;
    }
    return allocate({
        position:new THREE.BufferAttribute(positions,3),normal:new THREE.BufferAttribute(normals,3),
        uv:new THREE.BufferAttribute(uvs,2),color:new THREE.BufferAttribute(colors,3),
        wreckSourcePosition:new THREE.BufferAttribute(paintPositions,3),wreckSourceNormal:new THREE.BufferAttribute(paintNormals,3),
    });
}
// Extruded cut rims and transverse internal frames. Bars are clipped to the
// actual cross-section, including separated engine nacelles and thin wings.
function* structureFor(triangles,origin,size,allocate,headerOnly){
    const groups=new Map(),length=Math.max(size.x,size.y,size.z),width=length*.0022,depth=length*.012,positions=[];
    let processed=0;
    for(const t of triangles){
        if(++processed%128===0)yield;
        if(t.mat!==-1)continue;
        const n=t.v[0].n,key=Math.round(n[0]*1e5)+','+Math.round(n[1]*1e5)+','+Math.round(n[2]*1e5);
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(t);
    }
    const add=(p)=>positions.push(p.x-origin.x,p.y-origin.y,p.z-origin.z);
    const quad=(a,b,c,d)=>{add(a);add(b);add(c);add(a);add(c);add(d);};
    const bar=(a,b,n)=>{const delta=b.clone().sub(a);if(delta.length()<width*4)return;const side=new THREE.Vector3().crossVectors(delta,n).normalize().multiplyScalar(width),thick=n.clone().multiplyScalar(width*1.6);
        a.addScaledVector(n,-depth*.45);b.addScaledVector(n,-depth*.45);
        const corners=[a.clone().sub(side).sub(thick),a.clone().add(side).sub(thick),b.clone().add(side).sub(thick),b.clone().sub(side).sub(thick),a.clone().sub(side).add(thick),a.clone().add(side).add(thick),b.clone().add(side).add(thick),b.clone().sub(side).add(thick)];
        const [p,q,r,s,t,u,v,w]=corners;
        quad(p,q,r,s);quad(t,w,v,u);quad(p,t,u,q);
        quad(s,r,v,w);quad(p,s,w,t);quad(q,u,v,r);
    };
    for(const ts of groups.values()){
        yield;const n=new THREE.Vector3(...ts[0].v[0].n),u=new THREE.Vector3().crossVectors(Math.abs(n.y)<.9?axisY:new THREE.Vector3(1,0,0),n).normalize(),v=new THREE.Vector3().crossVectors(n,u),d=n.dot(new THREE.Vector3(...ts[0].v[0].p)),edges=new Map();
        // A cap can contain thousands of triangles. Project each corner
        // once and reuse the packed coordinates for all six frame cuts.
        const projected=new Float64Array(ts.length*6),lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
        const coord=(x,y)=>u.clone().multiplyScalar(x).addScaledVector(v,y).addScaledVector(n,d);
        const epsilon=length*1e-6,keys=[];
        let cursor=0;
        for(const triangle of ts){
            if(++processed%64===0)yield;
            const points=triangle.v;
            for(let i=0;i<3;i++){
                const p=points[i].p;
                const x=p[0]*u.x+p[1]*u.y+p[2]*u.z,y=p[0]*v.x+p[1]*v.y+p[2]*v.z;
                projected[cursor++]=x;projected[cursor++]=y;
                lo[0]=Math.min(lo[0],x);lo[1]=Math.min(lo[1],y);
                hi[0]=Math.max(hi[0],x);hi[1]=Math.max(hi[1],y);
                keys[i]=Math.round(p[0]/epsilon)+','+Math.round(p[1]/epsilon)+','+Math.round(p[2]/epsilon);
            }
            for(let i=0;i<3;i++){
                const j=(i+1)%3,ka=keys[i],kb=keys[j];
                const key=ka<kb?ka+'|'+kb:kb+'|'+ka;
                if(!edges.delete(key))edges.set(key,[points[i].p,points[j].p]);
            }
        }
        if(headerOnly&&edges.size)return true; // every exposed rim emits a quad
        const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),e=new THREE.Vector3();
        for(const edge of edges.values()){
            if(++processed%128===0)yield;
            a.fromArray(edge[0]);b.fromArray(edge[1]);
            quad(a,b,c.copy(b).addScaledVector(n,-depth),e.copy(a).addScaledVector(n,-depth));
        }
        for(const axis of [0,1]){if(hi[axis]-lo[axis]<width*12)continue;
            for(let i=1;i<=3;i++){const at=lo[axis]+(hi[axis]-lo[axis])*i/4,intervals=[];
                for(let first=0;first<projected.length;first+=6){
                    if(++processed%128===0)yield;
                    let hit;
                    for(let j=0;j<6;j+=2){
                        const from=first+j,to=first+(j+2)%6;
                        const x=projected[from+axis],y=projected[to+axis];
                        if((x<=at)===(y<=at))continue;
                        const a=projected[from+1-axis],b=projected[to+1-axis];
                        const cut=a+(b-a)*(at-x)/(y-x);
                        if(hit===undefined)hit=cut;
                        else intervals.push(hit<=cut?[hit,cut]:[cut,hit]);
                    }
                }
                intervals.sort((a,b)=>a[0]-b[0]);const merged=[];for(const pair of intervals){const last=merged.at(-1);if(last&&pair[0]<=last[1]+width*.1)last[1]=Math.max(last[1],pair[1]);else merged.push([...pair]);}
                for(const [a,b]of merged)bar(axis===0?coord(at,a):coord(a,at),axis===0?coord(at,b):coord(b,at),n);
            }
        }
    }
    if(headerOnly)return positions.length>0;
    if(!positions.length)return null;
    return allocate({position:new THREE.Float32BufferAttribute(positions,3)});
}
// A three-element literal keeps a clipped vertex compact. Vector3.toArray()
// without a destination grows an initially empty array for every triple.
const point3=v=>[v.x,v.y,v.z];
function writeHullVertices(vertices,start,end,a,matrix,normal,headerOnly){
    const p=new THREE.Vector3(),n=new THREE.Vector3();
    const up=[0,1,0],white=[1,1,1],zero=[0,0];
    for(let j=start;j<end;j++){
        p.fromBufferAttribute(a.position,j);
        if(headerOnly){vertices[j]={p:point3(p.applyMatrix4(matrix)),n:up,uv:zero,c:white};continue;}
        const pp=point3(p);
        const pn=a.normal?point3(n.fromBufferAttribute(a.normal,j)):up;
        const uv=a.uv?[a.uv.getX(j),a.uv.getY(j)]:zero;
        const c=a.color?[a.color.getX(j),a.color.getY(j),a.color.getZ(j)]:white;
        vertices[j]={p:point3(p.applyMatrix4(matrix)),n:a.normal?point3(n.applyMatrix3(normal).normalize()):up,pp,pn,uv,c};
    }
}
function* compile(data,owned,allocate,headerOnly=false){
    const components=new Map(),p=new THREE.Vector3();
    for(let i=0;i<data.meshes.length;i++){
        const {geometry:g,matrix}=data.meshes[i],a=g.attributes,normal=new THREE.Matrix3().getNormalMatrix(matrix);
        const vertices=new Array(a.position.count);
        for(let j=0;j<vertices.length;j+=2048){
            yield;
            writeHullVertices(vertices,j,Math.min(j+2048,vertices.length),a,matrix,normal,headerOnly);
        }
        const component=data.meshes[i].component;
        if(!components.has(component))components.set(component,[]);
        const triangles=components.get(component);
        const ranges=g.groups.length?g.groups:[{start:0,count:g.index?.count??a.position.count,materialIndex:0}];
        for(const range of ranges){
            const mat=data.slots[i][range.materialIndex??0]??data.slots[i][0];
            for(let j=range.start;j<range.start+range.count;j+=3){
                if(j%3072===0)yield;
                const first=g.index?g.index.getX(j):j;
                const second=g.index?g.index.getX(j+1):j+1;
                const third=g.index?g.index.getX(j+2):j+2;
                triangles.push({v:[vertices[first],vertices[second],vertices[third]],mat});
            }
        }
    }
    const size=data.bounds.getSize(new THREE.Vector3()),epsilon=Math.max(...size.toArray())*1e-6;
    // Clip detachable assemblies separately on the same planes. A missing pod
    // simply omits its prepared surfaces and cut faces at the next death.
    const regions=new Map();
    for(const [component,triangles] of components){
        const leaves=yield* fractureLeaves(triangles,data.fractureBounds??data.bounds,data.variant);
        for(const leaf of leaves){
            if(!regions.has(leaf.key))regions.set(leaf.key,[]);
            regions.get(leaf.key).push({...leaf,component});
        }
    }
    const sections=[];
    for(const [key,leaves] of regions){
        yield;
        const box=new THREE.Box3();let mass=0;const a=new THREE.Vector3(),b=new THREE.Vector3();
        let processed=0;
        for(const {tris} of leaves)for(const t of tris){
            if(++processed%512===0)yield;
            for(const v of t.v)box.expandByPoint(p.fromArray(v.p));
            if(t.mat!==-1){a.fromArray(t.v[1].p).sub(p.fromArray(t.v[0].p));b.fromArray(t.v[2].p).sub(p);mass+=a.cross(b).length()*.5;}
        }
        const origin=box.getCenter(new THREE.Vector3()),parts=[];
        for(const {tris,component,planes} of leaves){
            const byMaterial=new Map();
            for(const t of tris){if(!byMaterial.has(t.mat))byMaterial.set(t.mat,[]);byMaterial.get(t.mat).push(t);}
            for(const [slot,t]of byMaterial){
                yield;const geometry=headerOnly?undefined:yield* geometryFor(t,origin,planes,size,allocate);
                if(!headerOnly)owned?.add(geometry);parts.push({slot,geometry,component});
            }
            yield;const structure=yield* structureFor(tris,origin,size,allocate,headerOnly);
            if(structure){if(!headerOnly)owned?.add(structure);parts.push({slot:-2,geometry:structure,component});}
        }
        sections.push({key,origin,mass:Math.max(epsilon,mass),radius:box.getSize(new THREE.Vector3()).length()*.5,parts,...(headerOnly?{box}:{})});
    }
    return{sections,size,materials:data.materials};
}
// Paint can split or share materials on the same fighter. Clip once per GLB,
// keeping the authored primitive slots until the dying ship supplies its paint.
const fighterSurfaces=new WeakMap();
function nextCutSlice(speculative){
    if(speculative?.()){
        if(globalThis.requestIdleCallback && !globalThis.document?.hidden)
            return new Promise(resolve=>globalThis.requestIdleCallback(resolve,{timeout:60}));
        return yieldStartup();
    }
    return globalThis.scheduler?.yield?.() ?? yieldStartup();
}
export async function prepareFighterWreckSurfaces(model,variant,bounds,scale,stopped,speculative) {
    if(!bounds||stopped?.())return;
    if(speculative?.())await nextCutSlice(speculative);
    if(stopped?.())return;
    // The first capital death can need its layout header while cuts are still
    // pending. Hash the original (pre-batching) geometry during model loading.
    const geometries=new Set();
    model.traverse(mesh=>{if(isSolid(mesh))geometries.add(fractureGeometry(mesh));});
    let deadline=performance.now()+(speculative?.() ? 2 : 3);
    for(const geometry of geometries)for(const _ of hashGeometry(geometry)){
        if(stopped?.())return;
        if(performance.now()>=deadline){
            await nextCutSlice(speculative);
            if(stopped?.())return;
            deadline=performance.now()+(speculative?.() ? 2 : 3);
        }
    }
    if(bounds.getSize(new THREE.Vector3()).length()*scale>WRECK_FIGHTER_LENGTH)return;
    model.updateWorldMatrix(true,true);
    const data=collectHull(model,new THREE.Matrix4(),{variant,fractureBounds:bounds});
    if(!data.meshes.length||data.bounds.getSize(new THREE.Vector3()).length()*scale>WRECK_FIGHTER_LENGTH)return;
    let primitive=0;
    data.slots=data.slots.map(slots=>slots.map(()=>primitive++));
    const key=wreckLayoutKey(data);
    // Keep CPU attributes only. Geometry objects (and their random UUIDs)
    // are still created in the original order when the wreck is instantiated.
    const build=compile(data,null,attributes=>attributes);
    if(!speculative?.())deadline=performance.now()+4;
    try {
        do {
            if(stopped?.())return;
            do {
                const result=build.next();
                if(result.done){
                    fighterSurfaces.set(model,{key,sections:result.value.sections,size:result.value.size});
                    return;
                }
            } while(performance.now()<deadline);
            await nextCutSlice(speculative);
            deadline=performance.now()+(speculative?.() ? 2 : 4);
        } while(true);
    } finally { build.return(); }
}
function joinSurfaces(chunks) {
    if(chunks.length===1){
        // Share immutable CPU arrays, not Three's GPU buffer ownership.
        const attributes={};
        for(const [name,a] of Object.entries(chunks[0]))
            attributes[name]=new THREE.BufferAttribute(a.array,a.itemSize,a.normalized);
        return attributes;
    }
    const attributes={};
    for(const [name,first] of Object.entries(chunks[0])){
        const values=new Float32Array(chunks.reduce((n,chunk)=>n+chunk[name].array.length,0));
        let offset=0;
        for(const chunk of chunks){const a=chunk[name].array;values.set(a,offset);offset+=a.length;}
        attributes[name]=new THREE.BufferAttribute(values,first.itemSize);
    }
    return attributes;
}
function* fighterTemplate(surfaces,data,owned,allocate) {
    const slots=data.slots.flat(), sections=[];
    for(const section of surfaces.sections){
        const parts=[];
        let component,groups=new Map();
        for(const part of section.parts){
            if(component!==part.component){component=part.component;groups=new Map();}
            const slot=part.slot<0?part.slot:slots[part.slot];
            if(!groups.has(slot)){
                const chunks=[];
                groups.set(slot,chunks);parts.push({slot,component,chunks});
            }
            groups.get(slot).push(part.geometry);
        }
        const draws=[];
        for(const {slot,component,chunks} of parts){
            yield;
            const geometry=allocate(joinSurfaces(chunks));
            owned.add(geometry);
            draws.push({slot,component,geometry});
        }
        sections.push({...section,parts:draws});
    }
    return {sections,size:surfaces.size,materials:data.materials};
}
function interiorTexture(){
    const size=128,bytes=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const xx=x%64,yy=y%64,rim=xx<3||yy<3,well=xx>9&&xx<54&&yy>12&&yy<53,vent=well&&yy%7<2;
        const cable=xx>44&&xx<48&&yy>8&&yy<58,bolt=(xx-6)**2+(yy-6)**2<3;
        const value=bolt?120:rim?88:vent?12:well?26:46+((x*17+y*31)%7),i=(y*size+x)*4;
        bytes.set(cable?[89,66,39,255]:[value*.93,value,value*1.03,255],i);
    }
    const texture=new THREE.DataTexture(bytes,size,size);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.needsUpdate=true;texture.userData.shared=true;texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

// A continuously turning dish or a destroyed component can produce a layout
// that does not occur in the authored pose. Walk positions and material slots
// to reserve exactly its draw objects without generating any vertex buffers.
function liveWreckHeader(data){
    const iterator=compile(data,null,null,true);
    let result;
    do{result=iterator.next();}while(!result.done);
    return result.value.sections.map(s=>[s.key,s.origin.toArray(),s.mass,s.radius,
        s.parts.map(p=>p.component?[p.slot,p.component]:p.slot)]);
}

// The rotating Tacita emitter crosses the stern cuts. Its mesh is separate
// from the stationary shell. Summarize the shell at export and clip only the
// moving emitter at death, in the same fixed fracture planes.
export function rotorSectionHeaders(data, rotating) {
    const meshes=[], slots=[];
    let nextSlot=0;
    for(let i=0;i<data.meshes.length;i++){
        const primitiveSlots=data.slots[i].map(()=>nextSlot++);
        if(data.meshes[i].rotating!==rotating)continue;
        meshes.push(data.meshes[i]);slots.push(primitiveSlots);
    }
    const iterator=compile({...data,meshes,slots},null,null,true);
    let result;
    do {result=iterator.next();} while(!result.done);
    return result.value.sections.map(s=>[s.key,s.box.min.toArray(),s.box.max.toArray(),s.mass,s.parts.map(p=>p.slot)]);
}
function rotatingLayout(data, layouts) {
    if(data.variant!=='picket'||!data.fractureBounds)return;
    const shell=layouts[wreckLayoutKey(data,true)];
    if(!shell)return;
    const moving=new Map(rotorSectionHeaders(data,true).map(s=>[s[0],s]));
    const box=new THREE.Box3(),point=new THREE.Vector3();
    return shell.map(([key,min,max,mass,slots])=>{
        box.min.fromArray(min);box.max.fromArray(max);
        const dish=moving.get(key);
        if(dish){
            box.expandByPoint(point.fromArray(dish[1]));box.expandByPoint(point.fromArray(dish[2]));
            mass+=dish[3];
            // Exterior triangles retain primitive order, followed by cut
            // faces and the internal structure. Map to live materials later.
            slots=[...new Set([...slots,...dish[4]])].sort((a,b)=>a<0||b<0?b-a:a-b);
        }
        return [key,box.getCenter(point).toArray(),mass,box.getSize(point).length()*.5,slots];
    });
}

// A placeholder owns its VAO and any temporary colours or section indices.
// Intact source attributes remain owned by the GLB and can be used by other ships.
function clearWreckPreview(geometry) {
    if(geometry.userData.borrowedExterior){
        geometry.attributes=geometry.userData.previewColors?{color:geometry.userData.previewColors}:{};
        geometry.setIndex(null);
        delete geometry.userData.borrowedExterior;delete geometry.userData.previewColors;
    }
    geometry.dispose();geometry.setIndex(null);geometry.attributes={};geometry.groups=[];
    delete geometry.userData.collisionPreview;
    geometry.boundingBox=null;geometry.boundingSphere=null;geometry.setDrawRange(0,Infinity);
}
function prepareWreckPreviews(job, data) {
    const sections=job.preview.sections.filter(section=>!section.ready);
    const views=new Map(sections.map(section=>[section.key,[]]));
    const point=new THREE.Vector3();
    function place(view, candidates) {
        const {component}=data.meshes[view.sourceIndex];
        let nearest, slot, distance=Infinity;
        for(const section of candidates){
            const list=views.get(section.key);
            const i=section.parts.findIndex((part,i)=>part.component===component&&!list[i]);
            if(i<0)continue;
            const d=section.origin.distanceToSquared(point);
            if(d<distance){nearest=section;slot=i;distance=d;}
        }
        if(nearest)views.get(nearest.key)[slot]=view;
    }
    for(const [sourceIndex,{mesh,matrix}] of data.meshes.entries()){
        if(!mesh.layers.mask)continue;
        const source=mesh.geometry;
        if(!source.boundingBox)source.computeBoundingBox();
        source.boundingBox.getCenter(point).applyMatrix4(matrix);
        place({sourceIndex,matrix,source},sections);
    }
    job.originals??=new Map();
    for(const section of sections){
        const list=views.get(section.key);
        for(const [i,{geometry:g}] of section.parts.entries()){
            const view=list[i];
            if(!view)continue;
            if(!g.userData.awaitingFracture&&!job.originals.has(g))
                job.originals.set(g,{attributes:g.attributes,index:g.index,sphere:g.boundingSphere});
            const source=view.source;g.attributes={...source.attributes};
            if(!g.attributes.color)g.attributes.color=g.userData.previewColors=new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3);
            g.attributes.wreckSourcePosition=g.attributes.position;g.attributes.wreckSourceNormal=g.attributes.normal;
            g.setIndex(source.index);g.groups=source.groups;g.userData.borrowedExterior=true;
            g.boundingSphere=null;g.boundingBox=null;
            g.setDrawRange(view.source?.drawRange.start??0,view.source?.drawRange.count??Infinity);
        }
    }
    return views;
}

export function wreckHullMaterial(original){
    const m=original.clone();
    vacateCanopy(m);
    restoreAuthoredCoverage(m,original);
    m.userData.shared=false;
    m.roughness=Math.max(.82,m.roughness);
    // The lamps lose power with the hull. Only the ember of battle damage stays.
    m.emissiveIntensity=Math.min(m.emissiveIntensity,.46);
    m.side=THREE.DoubleSide;
    m.vertexColors=true;
    const paint=original.onBeforeCompile,paintKey=original.customProgramCacheKey();
    m.onBeforeCompile=(shader,renderer)=>{
        paint.call(m,shader,renderer);
        // Project the original livery, including custom paint, in its
        // authored frame. The section itself is free to move and spin.
        shader.vertexShader='attribute vec3 wreckSourcePosition;attribute vec3 wreckSourceNormal;\n'+shader.vertexShader
            .replace(/(vrPaintFrame|wfPaintFrame|ipFrame|cpFrame)\*vec4\(position,/g,'$1*vec4(wreckSourcePosition,')
            .replace(/(mat3\((?:vrPaintFrame|ipFrame)\)|cpNormalFrame)\*normal/g,'$1*wreckSourceNormal');
    };
    m.customProgramCacheKey=()=>paintKey+':wreck-source-frame';
    return m;
}
export function wreckInteriorMaterial(texture){
    return new THREE.MeshStandardMaterial({color:0xaaa69a,map:texture,roughness:.94,metalness:.58,emissive:0x8e3211,emissiveIntensity:.25,flatShading:true,side:THREE.DoubleSide});
}
export function wreckStructureMaterial(){
    return new THREE.MeshStandardMaterial({color:0x727d85,roughness:.76,metalness:.62,side:THREE.DoubleSide});
}

// Keep six reusable inactive layouts. Live cosmetic wrecks and their released
// cover bodies pin the exact rotor pose and material partition they were born with.
const INACTIVE_WRECK_LIMIT=6;
export class ShipWreckFactory {
    cache=new Map();jobs=new Map();geometries=new Set();disposed=false;
    users=new Map();
    interiorMap(){ return this.texture??=interiorTexture(); }
    trimCache(){
        let inactive=0;
        for(const key of this.cache.keys())if(!this.users.has(key))inactive++;
        for(const [key,template] of this.cache){
            if(inactive<=INACTIVE_WRECK_LIMIT)break;
            if(this.users.has(key))continue;
            this.cache.delete(key);inactive--;
            for(const section of template.sections)for(const {geometry} of section.parts){
                this.geometries.delete(geometry);geometry.dispose();
            }
        }
    }
    job(data,model){
        let job=this.jobs.get(data.signature);
        if(job)return job;
        job={data,geometries:[],next:0};
        const allocate=attributes=>{
            const index=job.next++;
            let geometry=job.geometries[index];
            if(!geometry){geometry=new THREE.BufferGeometry();job.geometries.push(geometry);}
            if(geometry.userData.awaitingFracture)job.fills.set(geometry,attributes);
            else fillSurface(geometry,attributes);
            return geometry;
        };
        const surfaces=fighterSurfaces.get(model);
        job.fighter=Boolean(surfaces&&surfaces.key===wreckLayoutKey(data));
        job.iterator=job.fighter?fighterTemplate(surfaces,data,this.geometries,allocate):compile(data,this.geometries,allocate);
        this.jobs.set(data.signature,job);
        return job;
    }
    step(key,job){
        const result=job.iterator.next();
        // A collision or painted preview owns its buffers until all draw
        // surfaces of this section are ready. Publish the whole section at
        // once, including for two simultaneous deaths sharing a template.
        if(job.preview){
            for(const section of job.preview.sections){
                if(section.ready||job.next<section.end)continue;
                for(const {geometry} of section.parts){
                    const fill=job.fills.get(geometry);
                    const original=job.originals?.get(geometry);
                    if(!fill&&!original)continue;
                    clearWreckPreview(geometry);
                    delete geometry.userData.awaitingFracture;
                    if(fill){fillSurface(geometry,fill);job.fills.delete(geometry);}
                    else{
                        geometry.attributes=original.attributes;geometry.setIndex(original.index);
                        geometry.boundingSphere=original.sphere;job.originals.delete(geometry);
                    }
                }
                section.ready=true;
                for(const reveal of job.ready??[])reveal(section.key);
            }
        }
        if(result.done){
            this.cache.set(key,result.value);this.jobs.delete(key);this.trimCache();
            job.finish?.(true);
        }
        return result.done;
    }
    prepare(source,layouts){
        if(this.disposed)return;
        const data=collect(source);
        if(!data.meshes.length)return;
        let template=this.cache.get(data.signature);
        if(!template){
            const job=this.job(data,source.wreckModel);
            // Raw models supplied by offline tools can bypass flight's model
            // preparation. Even there a small fighter must show its true cuts
            // on the first frame. Large hulls retain their sliced preparation.
            const scale=source.getWorldScale(new THREE.Vector3());
            const length=data.bounds.getSize(new THREE.Vector3()).length()*Math.max(scale.x,scale.y,scale.z,source.userData.baseScale??1);
            if(layouts&&!job.fighter&&length>WRECK_FIGHTER_LENGTH){
                if(!job.preview){
                    const generated=layouts[wreckLayoutKey(job.data)]??rotatingLayout(job.data,layouts);
                    const header=generated??liveWreckHeader(job.data);
                    // The generated header keeps each authored primitive slot
                    // separate. Apply the living hull's material ownership
                    // here, including isolated paint on a damaged component.
                    const slotMap=generated?job.data.slots.flat():null;
                    let index=0;
                    job.fills=new Map();
                    const sections=header.map(([key,origin,mass,radius,entries])=>{
                        const parts=[],seen=new Set();
                        let component;
                        for(const entry of entries){
                            const primitive=Array.isArray(entry)?entry[0]:entry;
                            const nextComponent=Array.isArray(entry)?entry[1]:undefined;
                            if(nextComponent!==component){component=nextComponent;seen.clear();}
                            const slot=primitive>=0&&slotMap?slotMap[primitive]:primitive;
                            if(seen.has(slot))continue;
                            seen.add(slot);
                            // Preserve the UUID and object creation order of a
                            // synchronous kill, even halfway through an idle job.
                            let geometry=job.geometries[index++];
                            if(!geometry){
                                geometry=new THREE.BufferGeometry();geometry.userData.shared=true;
                                geometry.userData.awaitingFracture=true;
                                geometry.setDrawRange(0,0);
                                job.geometries.push(geometry);this.geometries.add(geometry);
                            }
                            parts.push({slot,component,geometry});
                        }
                        return {key,origin:new THREE.Vector3(...origin),mass,radius,parts,end:index,ready:job.next>=index};
                    });
                    job.preview={sections,size:job.data.bounds.getSize(new THREE.Vector3()),materials:job.data.materials};
                }
                (this.urgent??=new Set()).add(data.signature);
                this.scheduleSlice();
                return {template:job.preview,data,pending:job};
            }
            while(!this.step(data.signature,job)){}
            template=this.cache.get(data.signature);
        }
        this.cache.delete(data.signature);this.cache.set(data.signature,template);
        return {template,data};
    }
    schedule(source){
        if(this.disposed)return;
        const data=collect(source);
        if(!data.meshes.length||this.cache.has(data.signature))return;
        this.job(data,source.wreckModel);
        this.scheduleSlice();
    }
    scheduleSlice(){
        if(this.task!==undefined){
            if(!this.urgent?.size||this.urgentTask)return;
            this.cancelSlice();
        }
        this.urgentTask=Boolean(this.urgent?.size);
        const run=deadline=>{
            this.task=undefined;
            if(this.disposed)return;
            const key=this.urgent?.values().next().value??this.jobs.keys().next().value;
            const job=this.jobs.get(key);
            if(job){
                const until=performance.now()+(this.urgentTask?4:this.budget?.sliceMs??4);
                do{
                    if(this.step(key,job)){
                        const completed=this.cache.get(key);
                        if(completed && !this.users.has(key))this.onIdleTemplate?.(completed);
                        break;
                    }
                }
                while(performance.now()<until&&(!deadline||deadline.timeRemaining()>1));
            }
            if(!this.jobs.has(key))this.urgent?.delete(key);
            if(this.jobs.size)this.scheduleSlice();
        };
        // A pending kill gets a short task after paint even if idle time is
        // scarce. Ordinary encounter preparation still uses idle callbacks.
        this.useTimer=this.urgentTask||!globalThis.requestIdleCallback;
        this.task=this.useTimer?setTimeout(run,this.urgentTask?4:16):requestIdleCallback(run,{timeout:1500});
    }
    cancelSlice(){
        if(this.useTimer)clearTimeout(this.task);else globalThis.cancelIdleCallback?.(this.task);
        this.task=undefined;
    }
    create(source,ship,externalHardware=[],layouts,{awaitGeometry=false,debris}={}){
        const prepared=this.prepare(source,layouts);if(!prepared)return null;
        const {template,data}=prepared,root=new THREE.Group();source.getWorldPosition(root.position);source.getWorldQuaternion(root.quaternion);source.getWorldScale(root.scale);
        const random=seededRandom(`${ship.id}:${ship.position.join(':')}:fracture`),materials=new Map(),ownedHardware=new Set();
        // Borrow the live hull atlas; custom effect cleanup owns only these
        // material clones. Duplicating texture handles would upload the same
        // large atlas again for every wreck in a battle.
        const damaged=original=>{
            if(!materials.has(original))materials.set(original,wreckHullMaterial(original));
            return materials.get(original);
        };
        const interior=wreckInteriorMaterial(this.interiorMap()),structureMaterial=wreckStructureMaterial();
        const length=template.size.length(),worldLength=length*Math.max(root.scale.x,root.scale.y,root.scale.z),
            heft=blastHeft(worldLength,WRECK_FIGHTER_LENGTH,1.75),
            // Big hulls hold together a moment, then ease apart (user: capital
            // break-ups looked too sudden). 0 for fighters, 1 from ~76 units.
            settle=Math.max(0,Math.min(1,(worldLength-WRECK_FIGHTER_LENGTH)/40)),hold=.16+.5*settle,ramp=1.4*settle,
            eased=t=>ramp>0?t-ramp*(1-Math.exp(-t/ramp)):t,spinScale=worldLength<=WRECK_FIGHTER_LENGTH?Math.min(1.4,Math.sqrt(WRECK_FIGHTER_LENGTH/Math.max(worldLength,1))):heft,centre=data.bounds.getCenter(new THREE.Vector3()),parts=[],momentum=new THREE.Vector3();let mass=0;
        for(const section of template.sections){
            const group=new THREE.Group();group.position.copy(section.origin);root.add(group);
            for(const p of section.parts){if(data.detached.has(p.component))continue;const slot=template.materials[p.slot],original=slot?(Array.isArray(data.meshes[slot.mesh].mesh.material)?data.meshes[slot.mesh].mesh.material[slot.slot]:data.meshes[slot.mesh].mesh.material):null;
                const mesh=new THREE.Mesh(p.geometry,p.slot===-1?interior:p.slot===-2?structureMaterial:damaged(original));mesh.userData.wreckCutFace=p.slot===-1;mesh.raycast=()=>undefined;group.add(mesh);}
            const direction=section.origin.clone().sub(centre);if(direction.lengthSq()<1e-6)direction.set(1,.4,.3);direction.normalize().add(new THREE.Vector3(random()-.5,random()-.5,random()-.5).multiplyScalar(.3)).normalize();
            // A violent break-up: sections leave at about half to one ship
            // length per second, smaller ones faster and tumbling harder
            // (equal blast energy).
            // Heft: fighters (up to 36 units across) keep the violent break-up;
            // heavier hulls slow steeply with size, so a frigate drifts apart.
            const smallness=Math.sqrt(length/Math.max(section.radius,1e-3));
            const speed=length*(.45+random()*.55)*Math.min(2.6,smallness*.6)*heft*(1-.4*settle),velocity=direction.multiplyScalar(speed);
            const spinAxis=new THREE.Vector3(random()-.5,random()-.5,random()-.5).normalize(),spinRate=(.4+random()**2*2.2)*Math.min(3,smallness*.6)*spinScale;
            const part={key:section.key,group,origin:section.origin,velocity,spinAxis,spinRate,mass:section.mass};parts.push(part);momentum.addScaledVector(velocity,part.mass);mass+=part.mass;
            if(debris)part.clearance=section.radius*Math.max(root.scale.x,root.scale.y,root.scale.z);
        }
        let pending=prepared.pending, reveal, stopPreview;
        if(pending){
            pending.views??=prepareWreckPreviews(pending,data);
            const waiting=new Map();
            for(const [i,section] of template.sections.entries()){
                if(section.ready)continue;
                const visibleParts=section.parts.filter(p=>!data.detached.has(p.component));
                const records=parts[i].group.children.map((mesh,j)=>({
                    mesh,material:mesh.material,index:section.parts.indexOf(visibleParts[j]),
                }));
                waiting.set(section.key,{part:parts[i],records});
            }
            for(const [key,{part,records}] of waiting){
                for(const {mesh,index,material} of records){
                    const view=pending.views.get(key)?.[index];
                    mesh.visible=Boolean(view)||Boolean(mesh.geometry.userData.collisionPreview);
                    mesh.material=mesh.geometry.userData.collisionPreview?structureMaterial:material;
                    if(!view)continue;
                    const src=data.meshes[view.sourceIndex].mesh.material;
                    mesh.material=Array.isArray(src)?src.map(damaged):damaged(src);
                    mesh.matrixAutoUpdate=false;
                    mesh.matrix.makeTranslation(-part.origin.x,-part.origin.y,-part.origin.z).multiply(view.matrix);
                }
            }
            stopPreview=()=>pending.ready.delete(reveal);
            reveal=key=>{
                for(const {mesh,material} of waiting.get(key)?.records??[]){
                    mesh.material=material;mesh.visible=true;mesh.matrixAutoUpdate=true;mesh.updateMatrix();
                }
                waiting.delete(key);
                if(!waiting.size){stopPreview();pending=undefined;reveal=undefined;}
            };
            (pending.ready??=new Set()).add(reveal);
            if(!waiting.size){stopPreview();pending=undefined;reveal=undefined;}
        }
        momentum.divideScalar(Math.max(1e-9,mass));for(const p of parts)p.velocity.sub(momentum);
        // Keep mounted external hardware with the nearest section. Glows,
        // forcefields and docked drone proxies are intentionally not wreckage.
        const inverse=source.matrixWorld.clone().invert(),point=new THREE.Vector3();
        const attach=(child,local)=>{
            if(!child.geometry.boundingBox)child.geometry.computeBoundingBox();point.copy(child.geometry.boundingBox.getCenter(new THREE.Vector3())).applyMatrix4(local);
            let closest=parts[0];for(const p of parts)if(p.origin.distanceToSquared(point)<closest.origin.distanceToSquared(point))closest=p;
            const mesh=new THREE.Mesh(child.geometry.clone(),Array.isArray(child.material)?child.material.map(damaged):damaged(child.material));mesh.geometry.userData.shared=false;ownedHardware.add(mesh.geometry);if(!mesh.geometry.attributes.color){const colors=new Float32Array(mesh.geometry.attributes.position.count*3);colors.fill(1);mesh.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));}mesh.geometry.setAttribute('wreckSourcePosition',mesh.geometry.attributes.position);mesh.geometry.setAttribute('wreckSourceNormal',mesh.geometry.attributes.normal);mesh.matrixAutoUpdate=false;mesh.matrix.makeTranslation(-closest.origin.x,-closest.origin.y,-closest.origin.z).multiply(local);mesh.raycast=()=>undefined;closest.group.add(mesh);
        };
        for(const {mesh,matrix}of data.hardware)attach(mesh,matrix);
        if(source.userData.glb)for(const extra of source.children.slice(1)){if(extra.name==='drone-docking-ports')continue;extra.traverseVisible(child=>{if(isSolid(child)&&!child.userData.joinedPanels)attach(child,new THREE.Matrix4().multiplyMatrices(inverse,child.matrixWorld));});}
        for(const extra of externalHardware){extra.updateWorldMatrix(true,true);extra.traverseVisible(child=>{if(isSolid(child)&&!child.userData.joinedPanels)attach(child,new THREE.Matrix4().multiplyMatrices(inverse,child.matrixWorld));});}
        root.name=`wreck-${ship.id}`;root.userData.wreckSections=parts;const drift=new THREE.Vector3().fromArray(ship.velocity??[0,0,0]),q=new THREE.Quaternion(),colors=[...materials.values()].filter(m=>m.color).map(m=>[m,m.color.clone()]);let age=0,disposed=false;
        const signature=data.signature;
        this.users.set(signature,(this.users.get(signature)??0)+1);
        let owners=1;
        const release=()=>{
            if(--owners)return;
            const count=this.users.get(signature);
            if(count>1)this.users.set(signature,count-1);
            else {this.users.delete(signature);this.trimCache();}
            if(reveal){stopPreview();pending=undefined;reveal=undefined;}
            for(const material of materials.values())material.dispose();
            interior.dispose();structureMaterial.dispose();for(const geometry of ownedHardware)geometry.dispose();
        };
        // A cover body can outlive the cosmetic wreck. Its exposed ribs
        // finish cooling even if the remaining fragments retire early.
        let lastHeat=-1;
        const cool=seconds=>{
            const heat=Math.max(0,1-seconds/(ship.capitalClass?19:10));
            if(heat>=lastHeat && lastHeat>=0)return;
            lastHeat=heat;
            interior.emissiveIntensity=heat**3*1.65;
            for(const [m,color]of colors){
                m.color.copy(color).multiplyScalar(.51+.31*heat*heat);
                m.emissiveIntensity=Math.min(m.emissiveIntensity,.46*heat);
            }
        };
        const effect={releaseSection(key,origin,scale=1,body){
            const i=parts.findIndex(p=>p.key===key);if(i<0)return;
            const [part]=parts.splice(i,1),mesh=new THREE.Group();
            mesh.add(part.group);part.group.scale.setScalar(scale);
            part.group.position.copy(part.origin).multiplyScalar(scale).sub(origin);
            // On a first kill the physical section appears immediately and
            // keeps moving with the same body as the detailed hull fills in.
            // Tiny source meshes can all lie on one side of a cut. Give a
            // genuinely uncovered body its physical surface until the cut lands.
            const uncovered=body&&pending&&!part.group.children.some(child=>child.visible);
            const temporary=uncovered&&part.group.children.find(child=>child.geometry.userData.awaitingFracture);
            if(temporary){
                const preview=temporary.geometry;
                if(!preview.attributes.position){
                    const position=new Float32Array(body.meshVerts.length);
                    for(let j=0;j<position.length;j+=3){
                        position[j]=(body.meshVerts[j]+origin.x)/scale-part.origin.x;
                        position[j+1]=(body.meshVerts[j+1]+origin.y)/scale-part.origin.y;
                        position[j+2]=(body.meshVerts[j+2]+origin.z)/scale-part.origin.z;
                    }
                    preview.userData.collisionPreview=true;
                    preview.setAttribute('position',new THREE.BufferAttribute(position,3));
                    preview.setIndex(new THREE.BufferAttribute(body.meshIndices,1));
                    preview.computeVertexNormals();preview.computeBoundingSphere();preview.setDrawRange(0,Infinity);
                }
                temporary.material=structureMaterial;temporary.visible=true;
            }
            owners++;
            return {mesh,dispose:release,cool};
        },object:root,combatWreck:true,life:180,maxLife:180,sections:parts,update(dt){
            age+=dt;
            if(debris)debris.advance(root,drift,dt);
            else root.position.addScaledVector(drift,dt);
            const elapsed=eased(Math.max(0,age-hold));
            for(const p of parts){
                p.group.position.copy(p.origin).addScaledVector(p.velocity,elapsed);
                const spin=debris?debris.place(root,p,p.group.position,p.clearance,elapsed):elapsed;
                q.setFromAxisAngle(p.spinAxis,p.spinRate*spin);
                p.group.quaternion.copy(q);
                p.group.scale.setScalar(Math.min(1,Math.max(0,(180-age)/8)));
            }
            cool(age);
        },dispose(){
            if(disposed)return;disposed=true;release();
        }};
        if(awaitGeometry && prepared.pending){
            const job=prepared.pending;
            effect.geometryReady=job.completion??=new Promise(resolve=>{job.finish=resolve;});
        }
        effect.update(0);return effect;
    }
    dispose(){
        if(this.disposed)return;this.disposed=true;if(this.task!==undefined)this.cancelSlice();
        for(const job of this.jobs.values()){
            job.iterator.return();
            job.finish?.(false);
        }
        this.urgent?.clear();this.jobs.clear();
        for(const geometry of this.geometries){
            if(geometry.userData.borrowedExterior)clearWreckPreview(geometry);
            else geometry.dispose();
        }
        this.geometries.clear();this.cache.clear();this.users.clear();this.texture?.dispose();
    }
}

// Offline graveyard authoring reuses the exact hull clipping and sealed-cut
// construction used by combat wrecks; this does not add runtime work.
export {split as splitWreckTriangles, geometryFor as wreckGeometryFor};

// A released cargo assembly keeps its authored transform and parent momentum.
// The same hull-length falloff as a wreck section keeps a heavy pod tumbling slowly.
export function createDetachedPod(pod,ship,side){
    pod.updateWorldMatrix(true,true);
    const root=new THREE.Group(),model=pod.clone(true),materials=new Map();
    root.add(model);pod.matrixWorld.decompose(root.position,root.quaternion,root.scale);
    model.matrixAutoUpdate=true;model.position.set(0,0,0);model.quaternion.identity();model.scale.setScalar(1);
    model.traverse(mesh=>{
        if(!mesh.isMesh)return;
        if(!materials.has(mesh.material)){
            const m=mesh.material.clone();m.transparent=true;m.depthWrite=true;materials.set(mesh.material,m);
        }
        mesh.material=materials.get(mesh.material);mesh.raycast=()=>{};
    });
    const length=ship.variant==='caravan'?104:56,heft=blastHeft(length,WRECK_FIGHTER_LENGTH,1.75),q=new THREE.Quaternion().fromArray(ship.rotation);
    const velocity=new THREE.Vector3(side,.15,.1).normalize().multiplyScalar(length*.45*heft).applyQuaternion(q).add(new THREE.Vector3().fromArray(ship.velocity));
    const axis=new THREE.Vector3(.3,side,.6).normalize();let age=0;
    return {object:root,life:12,maxLife:12,update(dt){
        age+=dt;root.position.addScaledVector(velocity,dt);root.rotateOnAxis(axis,.8*heft*dt);
        if(age>9)for(const m of materials.values())m.opacity=Math.max(0,(12-age)/3);
    },dispose(){for(const m of materials.values())m.dispose();}};
}
