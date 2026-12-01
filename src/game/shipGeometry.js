// Some authored hulls store individually editable pieces in exactly the same
// local coordinate system. Draw their opaque triangles together. Keep the
// original primitive partition available to the fracture and livery paths.
import {BufferAttribute} from 'three';
const fractureInputs=new WeakMap();
export const fractureGeometry=mesh=>fractureInputs.get(mesh.geometry)??mesh.geometry;

function combine(meshes) {
    if(meshes.length<2)return;
    const first=meshes[0].geometry,attributes=Object.entries(first.attributes);
    if(meshes.some(({geometry:g})=>g.groups.length||g.drawRange.start||g.drawRange.count!==Infinity
        ||Object.keys(g.attributes).length!==attributes.length
        ||attributes.some(([key,a])=>{
            const b=g.attributes[key];
            return !b||a.isInterleavedBufferAttribute||b.isInterleavedBufferAttribute
                ||a.normalized!==b.normalized||a.itemSize!==b.itemSize||a.array.constructor!==b.array.constructor;
        })))return;
    const vertices=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
    const indices=meshes.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count),0);
    const index=vertices>65535?new Uint32Array(indices):new Uint16Array(indices);
    const combined={};
    for(const [key,attribute] of attributes){
        const array=new attribute.array.constructor(vertices*attribute.itemSize);
        let offset=0;
        for(const mesh of meshes){
            const values=mesh.geometry.attributes[key].array;
            array.set(values,offset);offset+=values.length;
        }
        const output=new BufferAttribute(array,attribute.itemSize,attribute.normalized);
        output.gpuType=attribute.gpuType;
        combined[key]=output;
    }
    let base=0,offset=0;
    for(const {geometry} of meshes){
        const count=geometry.index?.count??geometry.attributes.position.count;
        for(let i=0;i<count;i++)index[offset++]=base+(geometry.index?geometry.index.getX(i):i);
        base+=geometry.attributes.position.count;
    }
    if(!first.boundingBox)first.computeBoundingBox();
    fractureInputs.set(first,{id:first.id,attributes:first.attributes,index:first.index,
        groups:first.groups,boundingBox:first.boundingBox});
    first.attributes=combined;
    first.setIndex(new BufferAttribute(index,1));
    first.boundingBox=null;first.boundingSphere=null;
    first.computeBoundingBox();first.computeBoundingSphere();
    // The logical meshes and their names survive for damage, clipping and
    // authored mounts. The camera and picking ray see their combined surface.
    for(let i=1;i<meshes.length;i++)meshes[i].layers.mask=0;
}

export function batchStaticShipPrimitives(model, componentRoots){
    const groups=new Map(),uses=new Map();
    model.updateMatrixWorld(true);
    model.traverse(mesh=>{
        if(!mesh.isMesh)return;
        uses.set(mesh.geometry,(uses.get(mesh.geometry)??0)+1);
        if(!mesh.visible||!mesh.layers.mask||mesh.material?.transparent||Array.isArray(mesh.material))return;
        let component=model;
        for(let node=mesh;node&&node!==model;node=node.parent){
            if(node.matrixAutoUpdate||!node.visible)return;
            if(component===model&&componentRoots?.has(node))component=node;
        }
        if(componentRoots&&component===model)return;
        const key=[component.id,mesh.material.id,mesh.castShadow,mesh.receiveShadow,mesh.layers.mask,mesh.renderOrder,...mesh.matrixWorld.elements].join('|');
        const group=groups.get(key);
        if(group)group.push(mesh);else groups.set(key,[mesh]);
    });
    for(const meshes of groups.values())combine(meshes.filter(mesh=>uses.get(mesh.geometry)===1));
}
