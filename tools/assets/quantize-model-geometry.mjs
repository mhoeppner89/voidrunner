// Optional delivery experiment. Standard glTF readers use each primitive's
// uniform decode transform. Voidrunner can also restore the authored positions
// for station collision, dressing and assembly bounds.
import {createHash} from 'node:crypto';
import {Matrix4,Quaternion,Vector3} from 'three';
import {MeshoptEncoder} from 'meshoptimizer';
import {LOCATIONS} from '../../src/game/data.js';
import {stationModelPath} from '../../src/game/stationTemplates.js';
import {GLB_SHIP_CONFIG,npcShipScaleForVariant} from '../../src/game/render.js';

const sizes = {5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
const dimensions = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
const worldScales = new Map();
for (const location of Object.values(LOCATIONS)) {
    if (location.kind !== 'station') continue;
    const path = stationModelPath(location).replace('assets/models/','');
    const scale = location.radius * (location.id === 'blackglass' ? .2 : .95) / 100;
    worldScales.set(path, Math.max(scale,worldScales.get(path) ?? 0));
}
for (const [id, config] of Object.entries(GLB_SHIP_CONFIG)) {
    for (const path of [config.path,config.armamentPaintPath]) if (path)
        worldScales.set(path.replace('assets/models/',''), config.scale * (config.baseScale ?? 1) * npcShipScaleForVariant(id));
}

function instanceMatrices(scene) {
    const matrices = new Map();
    function visit(id,parent) {
        const node = scene.nodes[id];
        const local = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
            new Vector3(...(node.translation ?? [0,0,0])),new Quaternion(...(node.rotation ?? [0,0,0,1])),
            new Vector3(...(node.scale ?? [1,1,1])));
        const world = parent.clone().multiply(local);
        if (node.mesh !== undefined) {
            for (const p of scene.meshes[node.mesh].primitives) {
                const index = p.attributes.POSITION;
                if (!matrices.has(index)) matrices.set(index,[]);
                matrices.get(index).push(world.elements);
            }
        }
        for (const child of node.children ?? []) visit(child,world);
    }
    for (const root of scene.scenes[scene.scene ?? 0].nodes) visit(root,new Matrix4());
    return matrices;
}

export function quantizeGeometry(name,scene,views) {
    const instances = instanceMatrices(scene), uses = new Map(), filters = new Map();
    const scale = worldScales.get(name) ?? 1200;
    const stats = {file:name, worldScale:scale, quantizedVertices:0, retainedVertices:0, maxWorldError:0,normals:0,tangents:0};
    for (const mesh of scene.meshes) for (const p of mesh.primitives) {
        for (const [attribute,index] of Object.entries(p.attributes)) uses.set(index,attribute);
    }
    const originalViews = scene.bufferViews;
    const packedViews = [], bytes = [], interned = new Map(), transforms = new Map();
    function insert(data,view,filter) {
        const key = JSON.stringify([view,filter])+createHash('sha256').update(data).digest('hex');
        if (interned.has(key)) return interned.get(key);
        const id = bytes.length;
        packedViews.push({...view,buffer:0,byteLength:data.byteLength});
        bytes.push(data);
        if (filter) filters.set(id,filter);
        interned.set(key,id);
        return id;
    }
    for (const image of scene.images ?? []) if (image.bufferView !== undefined)
        image.bufferView = insert(views[image.bufferView],{});
    for (const [index,a] of scene.accessors.entries()) {
        const view = originalViews[a.bufferView], source = views[a.bufferView];
        const components = dimensions[a.type], item = components*sizes[a.componentType];
        if (!item || a.sparse) throw Error('Unsupported quantization accessor in '+name);
        const stride = view.byteStride ?? item;
        let data = Buffer.alloc(a.count*item);
        for (let i=0;i<a.count;i++) {
            const offset = (a.byteOffset ?? 0)+i*stride;
            source.copy(data,i*item,offset,offset+item);
        }
        delete a.byteOffset;
        const layout = view.target ? {target:view.target} : {};
        let filter;
        const semantic = uses.get(index);
        if (a.componentType===5126 && ['NORMAL','TANGENT'].includes(semantic)) {
            const values = new Float32Array(data.buffer,data.byteOffset,a.count*components);
            const input = new Float32Array(a.count*4);
            for (let i=0;i<a.count;i++) input.set(values.subarray(i*components,i*components+components),4*i);
            data = Buffer.from(MeshoptEncoder.encodeFilterOct(input,a.count,8,12));
            layout.byteStride=8; a.componentType=5122; a.normalized=true;
            delete a.min; delete a.max;
            filter='OCTAHEDRAL';
            stats[semantic==='NORMAL'?'normals':'tangents']+=a.count;
        }
        if (semantic==='POSITION' && a.componentType===5126) {
            const values = new Float32Array(data.buffer,data.byteOffset,a.count*3);
            const bits = new Uint32Array(data.buffer,data.byteOffset,values.length);
            const origin=[...a.min];
            const step=Math.max(...a.max.map((v,k)=>v-origin[k]))/65535 || 1;
            const packed=Buffer.alloc(a.count*8), residuals=Buffer.alloc(values.length*4);
            const restored = new Float32Array(3), restoredBits=new Uint32Array(restored.buffer);
            const max=[0,0,0];
            let error=0;
            for (let i=0;i<a.count;i++) {
                for (let k=0;k<3;k++) {
                    const j=i*3+k,q=Math.round((values[j]-origin[k])/step);
                    packed.writeUInt16LE(q,i*8+k*2);
                    max[k]=Math.max(max[k],q);
                    restored[k]=q*step+origin[k];
                    const residual=(bits[j]^restoredBits[k])>>>0;
                    residuals.writeUInt32LE(residual,j*4);
                    if (((restoredBits[k]^residual)>>>0)!==bits[j]) throw Error('Position parity: '+name);
                }
                const dx=values[i*3]-restored[0],dy=values[i*3+1]-restored[1],dz=values[i*3+2]-restored[2];
                for (const m of instances.get(index) ?? []) {
                    error=Math.max(error,scale*Math.hypot(m[0]*dx+m[4]*dy+m[8]*dz,
                        m[1]*dx+m[5]*dy+m[9]*dz,m[2]*dx+m[6]*dy+m[10]*dz));
                }
            }
            if (error <= .001) {
                const corrections=insert(residuals,{});
                transforms.set(index,{origin,step});
                a.extras={...a.extras,voidPositionResiduals:corrections};
                a.min=[0,0,0]; a.max=max; a.componentType=5123;
                layout.byteStride=8; data=packed;
                stats.quantizedVertices+=a.count;stats.maxWorldError=Math.max(stats.maxWorldError,error);
            } else stats.retainedVertices+=a.count;
        }
        a.bufferView=insert(data,layout,filter);
    }
    // Preserve authored node transforms and pivots. A standard reader sees a
    // separate decoding node for each draw, also for multi-material meshes.
    const originals=scene.meshes, nodes=[...scene.nodes], meshes=[], parts=new Map();
    for(const node of nodes) {
        if(node.mesh===undefined)continue;
        const id=node.mesh,mesh=originals[id];delete node.mesh;
        if(!parts.has(id))parts.set(id,mesh.primitives.map(p=>{
            const meshId=meshes.length;meshes.push({...mesh,primitives:[p]});return meshId;
        }));
        const children=parts.get(id).map((meshId,i)=>{
            const transform=transforms.get(mesh.primitives[i].attributes.POSITION);
            const child={mesh:meshId,extras:{voidPackedPrimitive:true}};
            if(transform){child.translation=transform.origin;child.scale=Array(3).fill(transform.step);}
            scene.nodes.push(child);return scene.nodes.length-1;
        });
        node.children=[...children,...(node.children??[])];
    }
    scene.meshes=meshes;scene.bufferViews=packedViews;
    for(const field of ['extensionsUsed','extensionsRequired'])(scene[field]??=[]).push('KHR_mesh_quantization');
    views.splice(0,views.length,...bytes);
    return {filters,stats};
}
