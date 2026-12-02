import * as THREE from 'three';
import {hashString,seededRandom} from './random.js';
import {fractureGeometry} from './shipGeometry.js';
import {blastHeft} from './explosionFx.js';
// Hull diagonal (world units) up to which a break-up stays fighter-violent.
const WRECK_FIGHTER_LENGTH=36;

// Sealed visual and collision sections share their fracture planes and branch IDs.
const axisY = new THREE.Vector3(0,1,0);
const isSolid = mesh => mesh.isMesh && mesh.geometry?.attributes.position &&
    (Array.isArray(mesh.material)?mesh.material:[mesh.material]).some(m=>m?.isMeshStandardMaterial);
const interpolate = (a,b,t) => ({p:a.p.map((x,i)=>x+(b.p[i]-x)*t),n:a.n.map((x,i)=>x+(b.n[i]-x)*t),uv:a.uv.map((x,i)=>x+(b.uv[i]-x)*t),c:a.c.map((x,i)=>x+(b.c[i]-x)*t),pp:(a.pp??a.p).map((x,i)=>x+((b.pp??b.p)[i]-x)*t),pn:(a.pn??a.n).map((x,i)=>x+((b.pn??b.n)[i]-x)*t)});
const distance = (v,plane) => v.p[0]*plane.n.x+v.p[1]*plane.n.y+v.p[2]*plane.n.z-plane.d;
const fan=(out,vertices,mat)=>{for(let i=1;i+1<vertices.length;i++)out.push({v:[vertices[0],vertices[i],vertices[i+1]],mat});};
function closeCut(segments,plane,negative,positive,epsilon,tile) {
    const nodes=new Map(),key=p=>p.map(x=>Math.round(x/epsilon)).join(',');
    for(const [a,b]of segments){const ka=key(a),kb=key(b);if(ka===kb)continue;
        for(const [k,p,next]of [[ka,a,kb],[kb,b,ka]]){if(!nodes.has(k))nodes.set(k,{p,next:new Set()});nodes.get(k).next.add(next);}
    }
    const used=new Set(),edge=(a,b)=>a<b?`${a}|${b}`:`${b}|${a}`;
    const u=new THREE.Vector3().crossVectors(Math.abs(plane.n.y)<.9?axisY:new THREE.Vector3(1,0,0),plane.n).normalize(),v=new THREE.Vector3().crossVectors(plane.n,u);
    const project=p=>new THREE.Vector2(p[0]*u.x+p[1]*u.y+p[2]*u.z,p[0]*v.x+p[1]*v.y+p[2]*v.z);
    for(const [start,node]of nodes)for(const next of node.next){if(used.has(edge(start,next)))continue;
        const loop=[node.p];let previous=start,current=next,closed=false;
        for(let guard=0;guard<=nodes.size;guard++){
            used.add(edge(previous,current));if(current===start){closed=true;break;}loop.push(nodes.get(current).p);
            const choices=[...nodes.get(current).next].filter(k=>k!==previous&&!used.has(edge(current,k)));
            if(!choices.length)break;previous=current;current=choices[0];
        }
        if(!closed||loop.length<3)continue;
        const points=loop.map(project),faces=THREE.ShapeUtils.triangulateShape(points,[]);
        for(const face of faces){
            const vertices=face.map(i=>({p:loop[i],n:plane.n.toArray(),uv:[points[i].x/tile,points[i].y/tile],c:[1,1,1]}));
            // Correct outward winding on both sides; the original UVs/normals
            // on the exterior are left untouched.
            const a=new THREE.Vector3(...vertices[1].p).sub(new THREE.Vector3(...vertices[0].p)),b=new THREE.Vector3(...vertices[2].p).sub(new THREE.Vector3(...vertices[0].p));
            if(a.cross(b).dot(plane.n)<0)vertices.reverse();negative.push({v:vertices,mat:-1});
            positive.push({v:[...vertices].reverse().map(x=>({...x,n:x.n.map(n=>-n)})),mat:-1});
        }
    }
}
function* split(triangles,plane,epsilon,tile){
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
                const hit=interpolate(vertex,t.v[j],da/(da-db));
                lo.push(hit);hi.push(hit);
                // The cap owns its vertex independently of the exterior.
                cut.push(hit.p.slice());
            }
        }
        fan(negative,lo,t.mat);
        fan(positive,hi,t.mat);
        if(cut.length===2)segments.push(cut);
    }
    closeCut(segments,plane,negative,positive,epsilon*4,tile);return[negative,positive];
}
function fractureTree(bounds,seed){
    const size=bounds.getSize(new THREE.Vector3()),c=bounds.getCenter(new THREE.Vector3()),random=seededRandom(seed??size.toArray().map(n=>n.toFixed(3)).join(':'));
    const plane=(normal,point)=>{const n=new THREE.Vector3(...normal).normalize();return{n,d:n.dot(point)};};
    const p=(x,y,z)=>new THREE.Vector3(c.x+x*size.x,c.y+y*size.y,c.z+z*size.z);
    // Bow/canopy, offset midship break and separate port/centre/starboard
    // propulsion sections. Slightly oblique planes avoid identical bread slices.
    return {plane:plane([.11,.13,1],p(0,0,-.23+(random()-.5)*.07)),lo:{plane:plane([.12,1,.18],p(0,.015,-.35))},hi:{plane:plane([-.09,-.12,1],p(0,0,.15+(random()-.5)*.08)),lo:{plane:plane([1,.16,-.12],p(-.06+(random()-.5)*.08,0,0))},hi:{plane:plane([1,-.13,.08],p(-.19,0,.35)),hi:{plane:plane([1,.11,-.06],p(.19,0,.35))}}}};
}
export function* fractureLeaves(triangles,bounds,seed){
    const size=bounds.getSize(new THREE.Vector3()),epsilon=Math.max(size.x,size.y,size.z)*1e-6;
    const tile=Math.max(.1,Math.min(size.x,size.z)*.12),leaves=[];
    function* visit(tris,node,key,planes){
        if(!tris.length)return;
        if(!node){leaves.push({tris,planes,key});return;}
        const [lo,hi]=yield* split(tris,node.plane,epsilon,tile);
        yield;
        yield* visit(lo,node.lo,key*2,[...planes,node.plane]);
        yield* visit(hi,node.hi,key*2+1,[...planes,node.plane]);
    }
    yield* visit(triangles,fractureTree(bounds,seed),1,[]);
    return leaves;
}
function collect(source){
    source.updateWorldMatrix(true,true);
    const inverse=source.matrixWorld.clone().invert(),hull=source.userData.glb?source.children[0]:source,meshes=[],hardware=[],bounds=new THREE.Box3();
    const detached=new Set();
    hull.traverse(mesh=>{
        if(!isSolid(mesh))return;
        let component,attachment=false,rotating=false;
        for(let p=mesh;p;p=p.parent){
            if(p===source.userData.rotor)rotating=true;
            const cargo=/^(?:pod_[0-5]|stack_[0-3]|rack_[0-5])$/.test(p.name);
            if(cargo&&source.userData.fractureBounds){
                component=p.name;
                if(!p.visible)detached.add(component);
            }else if(!p.visible)return;
            if(p===hull)break;
            if(p.userData.yaw||p.userData.pitch||/(?:[_.](?:yaw|pitch)|armament)$/i.test(p.name)
                ||!source.userData.fractureBounds&&(cargo||/^bay_(?:port|starboard)(?:_damaged)?$/.test(p.name)))attachment=true;
        }
        const matrix=new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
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
    return{meshes,hardware,bounds,materials,slots,signature,detached,fractureBounds:source.userData.fractureBounds,variant:source.userData.variant};
}
// Index the authored primitive layout by its geometry, component and transform.
// The live material partition is applied when reserving its draw objects.
const geometryHashes=new WeakMap();
function geometryHash(geometry){
    if(geometryHashes.has(geometry))return geometryHashes.get(geometry);
    let hash=2166136261;
    for(const attribute of [geometry.attributes.position,geometry.index]){
        if(!attribute)continue;
        const array=attribute.array??attribute.data.array;
        const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
        for(let i=0;i<bytes.length;i++)hash=Math.imul(hash^bytes[i],16777619);
    }
    hash=hashString(JSON.stringify(geometry.groups),hash);
    geometryHashes.set(geometry,hash);
    return hash;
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
const newGeometry=fill=>{const geometry=new THREE.BufferGeometry();fill?.(geometry);return geometry;};
function* geometryFor(triangles,origin,planes=[],size=new THREE.Vector3(1,1,1),allocate=newGeometry){
    const length=Math.max(size.x,size.y,size.z),tearScale=Math.min(size.x,size.z)*.004;
    const count=triangles.length*3;
    const positions=new Float32Array(count*3),normals=new Float32Array(count*3),colors=new Float32Array(count*3);
    const paintPositions=new Float32Array(count*3),paintNormals=new Float32Array(count*3),uvs=new Float32Array(count*2);
    let index=0,processed=0;
    for(const t of triangles){
        const recess=t.mat===-1?length*.012:0;
        for(const v of t.v){
            let near=Infinity;
            for(const plane of planes)near=Math.min(near,Math.abs(distance(v,plane)));
            const edge=Math.max(0,1-near/(length*.018));
            const tear=near<length*1e-5?Math.sin((v.p[0]*4.7+v.p[1]*3.3+v.p[2]*4.1)/Math.max(.01,tearScale*30))*tearScale:0;
            const offset=index*3,shade=t.mat>=0?1-edge*.72:1;
            // The torn silhouette and recessed plate share the original paint coordinates.
            positions[offset]=v.p[0]+tear*.35-v.n[0]*recess-origin.x;
            positions[offset+1]=v.p[1]+tear*.8-v.n[1]*recess-origin.y;
            positions[offset+2]=v.p[2]+tear*.45-v.n[2]*recess-origin.z;
            normals.set(v.n,offset);
            paintPositions.set(v.pp??v.p,offset);
            paintNormals.set(v.pn??v.n,offset);
            uvs.set(v.uv,index*2);
            for(let c=0;c<3;c++)colors[offset+c]=v.c[c]*shade;
            index++;
        }
        if((++processed&255)===0)yield;
    }
    return allocate(g=>{
    g.setAttribute('position',new THREE.BufferAttribute(positions,3));
    g.setAttribute('normal',new THREE.BufferAttribute(normals,3));
    g.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    g.setAttribute('wreckSourcePosition',new THREE.BufferAttribute(paintPositions,3));
    g.setAttribute('wreckSourceNormal',new THREE.BufferAttribute(paintNormals,3));
    g.computeBoundingSphere();g.userData.shared=true;
    });
}
// Extruded cut rims and transverse internal frames. Bars are clipped to the
// actual cross-section, including separated engine nacelles and thin wings.
function* structureFor(triangles,origin,size,allocate,headerOnly){
    const groups=new Map(),length=Math.max(size.x,size.y,size.z),width=length*.0022,depth=length*.012,positions=[];
    for(const t of triangles)if(t.mat===-1){const key=t.v[0].n.map(x=>Math.round(x*1e5)).join(',');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t);}
    const add=(p)=>positions.push(p.x-origin.x,p.y-origin.y,p.z-origin.z);
    const quad=(a,b,c,d)=>{for(const p of [a,b,c,a,c,d])add(p);};
    const bar=(a,b,n)=>{const delta=b.clone().sub(a);if(delta.length()<width*4)return;const side=new THREE.Vector3().crossVectors(delta,n).normalize().multiplyScalar(width),thick=n.clone().multiplyScalar(width*1.6);
        a.addScaledVector(n,-depth*.45);b.addScaledVector(n,-depth*.45);
        const corners=[a.clone().sub(side).sub(thick),a.clone().add(side).sub(thick),b.clone().add(side).sub(thick),b.clone().sub(side).sub(thick),a.clone().sub(side).add(thick),a.clone().add(side).add(thick),b.clone().add(side).add(thick),b.clone().sub(side).add(thick)];
        for(const ids of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]])quad(...ids.map(i=>corners[i]));
    };
    for(const ts of groups.values()){
        yield;const n=new THREE.Vector3(...ts[0].v[0].n),u=new THREE.Vector3().crossVectors(Math.abs(n.y)<.9?axisY:new THREE.Vector3(1,0,0),n).normalize(),v=new THREE.Vector3().crossVectors(n,u),d=n.dot(new THREE.Vector3(...ts[0].v[0].p)),edges=new Map();
        const points=ts.map(t=>t.v.map(p=>new THREE.Vector3(...p.p))),projected=points.map(t=>t.map(p=>[p.dot(u),p.dot(v)]));
        const coord=(x,y)=>u.clone().multiplyScalar(x).addScaledVector(v,y).addScaledVector(n,d);
        for(const t of points)for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],ka=a.toArray().map(x=>Math.round(x/(length*1e-6))).join(','),kb=b.toArray().map(x=>Math.round(x/(length*1e-6))).join(','),key=ka<kb?ka+'|'+kb:kb+'|'+ka;if(edges.has(key))edges.delete(key);else edges.set(key,[a,b]);}
        if(headerOnly&&edges.size)return true; // every exposed rim emits a quad
        for(const [a,b]of edges.values()){quad(a,b,b.clone().addScaledVector(n,-depth),a.clone().addScaledVector(n,-depth));}
        for(const axis of [0,1]){const values=projected.flat().map(p=>p[axis]),lo=Math.min(...values),hi=Math.max(...values);if(hi-lo<width*12)continue;
            for(let i=1;i<=3;i++){const at=lo+(hi-lo)*i/4,intervals=[];
                for(const t of projected){const cuts=[];for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3];if((a[axis]<=at&&b[axis]>at)||(b[axis]<=at&&a[axis]>at))cuts.push(a[1-axis]+(b[1-axis]-a[1-axis])*(at-a[axis])/(b[axis]-a[axis]));}if(cuts.length===2)intervals.push(cuts.sort((a,b)=>a-b));}
                intervals.sort((a,b)=>a[0]-b[0]);const merged=[];for(const pair of intervals){const last=merged.at(-1);if(last&&pair[0]<=last[1]+width*.1)last[1]=Math.max(last[1],pair[1]);else merged.push([...pair]);}
                for(const [a,b]of merged)bar(axis===0?coord(at,a):coord(a,at),axis===0?coord(at,b):coord(b,at),n);
            }
        }
    }
    if(headerOnly)return positions.length>0;
    if(!positions.length)return null;
    return allocate(geometry=>{
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geometry.computeVertexNormals();geometry.computeBoundingSphere();geometry.userData.shared=true;
    });
}
function* compile(data,owned,allocate,headerOnly=false){
    const up=[0,1,0],white=[1,1,1],zero=[0,0];
    const components=new Map(),p=new THREE.Vector3(),n=new THREE.Vector3();
    for(let i=0;i<data.meshes.length;i++){const {geometry:g,matrix}=data.meshes[i],a=g.attributes,normal=new THREE.Matrix3().getNormalMatrix(matrix),vertices=[];
        for(let j=0;j<a.position.count;j++){
            if(j%2048===0)yield;
            p.fromBufferAttribute(a.position,j).applyMatrix4(matrix);
            if(headerOnly){vertices.push({p:p.toArray(),n:up,uv:zero,c:white});continue;}
            if(a.normal)n.fromBufferAttribute(a.normal,j).applyMatrix3(normal).normalize();else n.set(0,1,0);
            vertices.push({p:p.toArray(),n:n.toArray(),pp:[a.position.getX(j),a.position.getY(j),a.position.getZ(j)],pn:a.normal?[a.normal.getX(j),a.normal.getY(j),a.normal.getZ(j)]:[0,1,0],uv:a.uv?[a.uv.getX(j),a.uv.getY(j)]:[0,0],c:a.color?[a.color.getX(j),a.color.getY(j),a.color.getZ(j)]:[1,1,1]});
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
        for(const {tris} of leaves)for(const t of tris){
            for(const v of t.v)box.expandByPoint(p.fromArray(v.p));
            if(t.mat!==-1){a.fromArray(t.v[1].p).sub(p.fromArray(t.v[0].p));b.fromArray(t.v[2].p).sub(p);mass+=a.cross(b).length()*.5;}
        }
        const origin=box.getCenter(new THREE.Vector3()),parts=[];
        for(const {tris,component,planes} of leaves){
            const byMaterial=new Map();
            for(const t of tris){if(!byMaterial.has(t.mat))byMaterial.set(t.mat,[]);byMaterial.get(t.mat).push(t);}
            for(const [slot,t]of byMaterial){
                yield;const geometry=headerOnly?undefined:yield* geometryFor(t,origin,planes,size,allocate);
                if(!headerOnly)owned.add(geometry);parts.push({slot,geometry,component});
            }
            yield;const structure=yield* structureFor(tris,origin,size,allocate,headerOnly);
            if(structure){if(!headerOnly)owned.add(structure);parts.push({slot:-2,geometry:structure,component});}
        }
        sections.push({key,origin,mass:Math.max(epsilon,mass),radius:box.getSize(new THREE.Vector3()).length()*.5,parts,...(headerOnly?{box}:{})});
    }
    return{sections,size,materials:data.materials};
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

// A small fighter starts separating after 160 ms. Give every section its
// painted exterior while the sealed cuts, torn rims and interior frames fill.
function* fighterExterior(data) {
    const tree=fractureTree(data.fractureBounds??data.bounds,data.variant);
    const bySection=new Map(),point=new THREE.Vector3();
    for(const [sourceIndex,{mesh,matrix}] of data.meshes.entries()){
        if(!mesh.layers.mask)continue;
        yield;
        const g=mesh.geometry,pos=g.attributes.position,n=pos.count;
        const xyz=[],leaf=new Uint8Array(n),crossings=[];
        const side=(i,plane)=>xyz[i*3]*plane.n.x+xyz[i*3+1]*plane.n.y+xyz[i*3+2]*plane.n.z-plane.d;
        for(let i=0;i<n;i++){
            if ((i & 511) === 0) yield;
            point.fromBufferAttribute(pos,i).applyMatrix4(matrix);
            xyz.push(point.x,point.y,point.z);
            let node=tree,key=1;
            while(node){const high=side(i,node.plane)>=0;node=high?node.hi:node.lo;key=key*2+Number(high);}
            leaf[i]=key;
        }
        const ranges=g.groups.length?g.groups:[{start:0,count:g.index?.count??n,materialIndex:0}];
        for(const range of ranges){
            const pieces=new Map();
            const surface=key=>{let out=pieces.get(key);if(!out){out=[];pieces.set(key,out);}return out;};
            function clip(poly,node,key){
                if(!node){
                    const out=surface(key);
                    for(let i=1;i+1<poly.length;i++)out.push(poly[0],poly[i],poly[i+1]);
                    return;
                }
                const lo=[],hi=[];
                for(let i=0;i<poly.length;i++){
                    const a=poly[i],b=poly[(i+1)%poly.length],da=side(a,node.plane),db=side(b,node.plane);
                    if(da<=0)lo.push(a);
                    if(da>=0)hi.push(a);
                    if(da*db<0){
                        const t=da/(da-db),id=xyz.length/3;
                        for(let c=0;c<3;c++)xyz.push(xyz[a*3+c]+(xyz[b*3+c]-xyz[a*3+c])*t);
                        crossings.push([a,b,t]);lo.push(id);hi.push(id);
                    }
                }
                if(lo.length>=3)clip(lo,node.lo,key*2);
                if(hi.length>=3)clip(hi,node.hi,key*2+1);
            }
            for(let i=range.start;i<range.start+range.count;i+=3){
                if ((i - range.start) % 768 === 0) yield;
                const a=g.index?g.index.getX(i):i,b=g.index?g.index.getX(i+1):i+1,c=g.index?g.index.getX(i+2):i+2;
                if(leaf[a]===leaf[b]&&leaf[a]===leaf[c])surface(leaf[a]).push(a,b,c);
                else clip([a,b,c],tree,1);
            }
            // Attribute values on each new edge are the same linear
            // interpolants the GPU used on the intact triangle.
            const attributes={};
            for(const [name,attr] of Object.entries(g.attributes)){
                yield;
                const dim=attr.itemSize,values=new Float32Array((n+crossings.length)*dim);
                if(!attr.isInterleavedBufferAttribute&&attr.array instanceof Float32Array&&!attr.normalized)values.set(attr.array);
                else for(let i=0;i<n;i++)for(let c=0;c<dim;c++)values[i*dim+c]=attr.getComponent(i,c);
                for(let i=0;i<crossings.length;i++){
                    const [a,b,t]=crossings[i];
                    for(let c=0;c<dim;c++)values[(n+i)*dim+c]=values[a*dim+c]+(values[b*dim+c]-values[a*dim+c])*t;
                }
                attributes[name]={values,dim};
            }
            for(const [key,indices] of pieces){
                yield;
                const remap=new Map(),vertices=[];
                for(let i=0;i<indices.length;i++){
                    const id=indices[i];
                    if(!remap.has(id)){remap.set(id,vertices.length);vertices.push(id);}
                    indices[i]=remap.get(id);
                }
                const attrs={};
                for(const [name,{values,dim}] of Object.entries(attributes)){
                    const packed=new Float32Array(vertices.length*dim);
                    for(let i=0;i<vertices.length;i++)for(let c=0;c<dim;c++)packed[i*dim+c]=values[vertices[i]*dim+c];
                    attrs[name]=new THREE.BufferAttribute(packed,dim);
                }
                if(!attrs.color)attrs.color=new THREE.BufferAttribute(new Float32Array(vertices.length*3).fill(1),3);
                attrs.wreckSourcePosition=attrs.position;attrs.wreckSourceNormal=attrs.normal;
                const list=bySection.get(key)??[];bySection.set(key,list);
                list.push({attrs,index:new THREE.BufferAttribute(vertices.length>=65536?new Uint32Array(indices):new Uint16Array(indices),1),matrix,sourceIndex,materialIndex:range.materialIndex});
            }
        }
    }
    return bySection;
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
function prepareWreckPreviews(job, data, exterior) {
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
    if(exterior){
        for(const section of sections)
            for(const view of exterior.get(section.key)??[])place(view,[section]);
    }else{
        for(const [sourceIndex,{mesh,matrix}] of data.meshes.entries()){
            if(!mesh.layers.mask)continue;
            const source=mesh.geometry;
            if(!source.boundingBox)source.computeBoundingBox();
            source.boundingBox.getCenter(point).applyMatrix4(matrix);
            place({sourceIndex,matrix,source},sections);
        }
    }
    job.originals??=new Map();
    for(const section of sections){
        const list=views.get(section.key);
        // Preserve the collision proxy when the authored hull has no
        // painted surface in this physical section.
        if(exterior&&!list.some(Boolean)){
            views.set(section.key,job.views.get(section.key));
            continue;
        }
        for(const [i,{geometry:g}] of section.parts.entries()){
            if(job.views?.get(section.key)?.[i] || g.userData.collisionPreview)clearWreckPreview(g);
            const view=list[i];
            if(!view)continue;
            if(!g.userData.awaitingFracture&&!job.originals.has(g))
                job.originals.set(g,{attributes:g.attributes,index:g.index,sphere:g.boundingSphere});
            if(view.source){
                const source=view.source;g.attributes={...source.attributes};
                if(!g.attributes.color)g.attributes.color=g.userData.previewColors=new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3);
                g.attributes.wreckSourcePosition=g.attributes.position;g.attributes.wreckSourceNormal=g.attributes.normal;
                g.setIndex(source.index);g.groups=source.groups;g.userData.borrowedExterior=true;
            }else{g.attributes=view.attrs;g.setIndex(view.index);}
            g.boundingSphere=null;g.boundingBox=null;
            g.setDrawRange(view.source?.drawRange.start??0,view.source?.drawRange.count??Infinity);
        }
    }
    return views;
}

export class ShipWreckFactory {
    cache=new Map();jobs=new Map();geometries=new Set();disposed=false;
    job(data){
        let job=this.jobs.get(data.signature);
        if(job)return job;
        job={data,geometries:[],next:0};
        const allocate=fill=>{
            const index=job.next++;
            let geometry=job.geometries[index];
            if(!geometry){geometry=newGeometry();job.geometries.push(geometry);}
            if(geometry.userData.awaitingFracture)job.fills.set(geometry,fill);
            else fill(geometry);
            return geometry;
        };
        job.iterator=compile(data,this.geometries,allocate);
        this.jobs.set(data.signature,job);
        return job;
    }
    step(key,job){
        if(job.exteriorWork){
            const work=job.exteriorWork.next();
            if(work.done){
                job.exteriorWork=undefined;
                job.views=prepareWreckPreviews(job,job.data,work.value);
                for(const update of job.refresh)update();
            }
            return false;
        }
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
                    if(fill){fill(geometry);job.fills.delete(geometry);}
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
            this.cache.set(key,result.value);this.jobs.delete(key);
        }
        return result.done;
    }
    prepare(source,layouts){
        if(this.disposed)return;
        const data=collect(source);
        if(!data.meshes.length)return;
        let template=this.cache.get(data.signature);
        if(!template){
            const job=this.job(data);
            if(layouts){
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
                                geometry=newGeometry();geometry.userData.shared=true;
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
        return {template,data};
    }
    schedule(source){
        if(this.disposed)return;
        const data=collect(source);
        if(!data.meshes.length||this.cache.has(data.signature))return;
        this.job(data);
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
                const until=performance.now()+4;
                do{if(this.step(key,job))break;}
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
    create(source,ship,externalHardware=[],layouts){
        const prepared=this.prepare(source,layouts);if(!prepared)return null;
        const {template,data}=prepared,root=new THREE.Group();source.getWorldPosition(root.position);source.getWorldQuaternion(root.quaternion);source.getWorldScale(root.scale);
        const random=seededRandom(`${ship.id}:${ship.position.join(':')}:fracture`),materials=new Map(),ownedHardware=new Set();
        // Borrow the live hull atlas; custom effect cleanup owns only these
        // material clones. Duplicating texture handles would upload the same
        // large atlas again for every wreck in a battle.
        const damaged=original=>{if(materials.has(original))return materials.get(original);const m=original.clone();m.userData.shared=false;m.emissiveIntensity=0;m.roughness=Math.max(.82,m.roughness);m.side=THREE.DoubleSide;m.vertexColors=true;m.onBeforeCompile=shader=>{
                original.onBeforeCompile.call(m,shader);
                // Faction patterns are projected in the original mesh's frame.
                // Moving/recentering fragments must not slide those patterns.
                shader.vertexShader='attribute vec3 wreckSourcePosition;attribute vec3 wreckSourceNormal;\n'+shader.vertexShader.replace(/(vrPaintFrame|wfPaintFrame|ipFrame)\*vec4\(position,/g,'$1*vec4(wreckSourcePosition,').replace(/mat3\((vrPaintFrame|ipFrame)\)\*normal/g,'mat3($1)*wreckSourceNormal');
            };m.customProgramCacheKey=()=>original.customProgramCacheKey.call(original)+':wreck-source-frame';
            materials.set(original,m);return m;};
        this.texture??=interiorTexture();const interior=new THREE.MeshStandardMaterial({color:0xaaa69a,map:this.texture,roughness:.94,metalness:.58,emissive:0x8e3211,emissiveIntensity:.25,flatShading:true,side:THREE.DoubleSide});
        const structureMaterial=new THREE.MeshStandardMaterial({color:0x727d85,roughness:.76,metalness:.62,side:THREE.DoubleSide});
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
        }
        let pending=prepared.pending, reveal, stopPreview;
        if(pending){
            if(!pending.views){
                pending.views=prepareWreckPreviews(pending,data);
                if(worldLength<=WRECK_FIGHTER_LENGTH)pending.exteriorWork=fighterExterior(data);
            }
            const waiting=new Map();
            for(const [i,section] of template.sections.entries()){
                if(section.ready)continue;
                const visibleParts=section.parts.filter(p=>!data.detached.has(p.component));
                const records=parts[i].group.children.map((mesh,j)=>({
                    mesh,material:mesh.material,index:section.parts.indexOf(visibleParts[j]),
                }));
                waiting.set(section.key,{part:parts[i],records});
            }
            const refresh=()=>{
                for(const [key,{part,records}] of waiting){
                    for(const {mesh,index,material} of records){
                        const view=pending.views.get(key)?.[index];
                        mesh.visible=Boolean(view)||Boolean(mesh.geometry.userData.collisionPreview);
                        mesh.material=mesh.geometry.userData.collisionPreview?structureMaterial:material;mesh.matrixAutoUpdate=true;mesh.updateMatrix();
                        if(!view)continue;
                        // Retirement fades and disposes the ship's own paint.
                        // A wreck already owns its damage materials and atlas references.
                        const src=data.meshes[view.sourceIndex].mesh.material;
                        mesh.material=Array.isArray(src)?(view.materialIndex===undefined?src.map(damaged):damaged(src[view.materialIndex])):damaged(src);
                        mesh.matrixAutoUpdate=false;
                        mesh.matrix.makeTranslation(-part.origin.x,-part.origin.y,-part.origin.z).multiply(view.matrix);
                    }
                }
            };
            refresh();
            (pending.refresh??=new Set()).add(refresh);
            stopPreview=()=>{pending.refresh.delete(refresh);pending.ready.delete(reveal);};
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
        if(source.userData.glb)for(const extra of source.children.slice(1)){if(extra.name==='drone-docking-ports')continue;extra.traverseVisible(child=>{if(isSolid(child))attach(child,new THREE.Matrix4().multiplyMatrices(inverse,child.matrixWorld));});}
        for(const extra of externalHardware){extra.updateWorldMatrix(true,true);extra.traverseVisible(child=>{if(isSolid(child))attach(child,new THREE.Matrix4().multiplyMatrices(inverse,child.matrixWorld));});}
        root.name=`wreck-${ship.id}`;root.userData.wreckSections=parts;const drift=new THREE.Vector3().fromArray(ship.velocity??[0,0,0]),q=new THREE.Quaternion(),colors=[...materials.values()].filter(m=>m.color).map(m=>[m,m.color.clone()]);let age=0,disposed=false;
        let owners=1;
        const release=()=>{
            if(--owners)return;
            if(reveal){stopPreview();pending=undefined;reveal=undefined;}
            for(const material of materials.values())material.dispose();
            interior.dispose();structureMaterial.dispose();for(const geometry of ownedHardware)geometry.dispose();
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
            return {mesh,dispose:release};
        },object:root,combatWreck:true,life:180,maxLife:180,sections:parts,update(dt){
            age+=dt;root.position.addScaledVector(drift,dt);const elapsed=eased(Math.max(0,age-hold));
            for(const p of parts){p.group.position.copy(p.origin).addScaledVector(p.velocity,elapsed);q.setFromAxisAngle(p.spinAxis,p.spinRate*elapsed);p.group.quaternion.copy(q);p.group.scale.setScalar(Math.min(1,Math.max(0,(180-age)/8)));}
            const cooling=Math.exp(-age*.65);interior.emissiveIntensity=Math.exp(-age*1.5)*.25;
            for(const [m,color]of colors)m.color.copy(color).multiplyScalar(.64+cooling*.18);
        },dispose(){
            if(disposed)return;disposed=true;release();
        }};effect.update(0);return effect;
    }
    dispose(){
        if(this.disposed)return;this.disposed=true;if(this.task!==undefined)this.cancelSlice();
        for(const job of this.jobs.values()){
            job.exteriorWork?.return();job.iterator.return();
        }
        this.urgent?.clear();this.jobs.clear();
        for(const geometry of this.geometries){
            if(geometry.userData.borrowedExterior)clearWreckPreview(geometry);
            else geometry.dispose();
        }
        this.geometries.clear();this.cache.clear();this.texture?.dispose();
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
