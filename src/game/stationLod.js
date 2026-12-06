import * as THREE from 'three';
import {inflateSync} from '../../vendor/fflate-0.8.2/browser.js';
import {stationFallbackData} from './stationFallbackData.js';
import {stationModelId} from './stationTemplates.js';
import {stationFinishIndex} from './stationDressing.js';
import {stationVisualSurfaceRadius, stationModelOffsetZ} from './stationTraffic.js';
import {stationRotatePoint, stationYaw} from './stationOrientation.js';

function decodeBlock(encoded) {
    const text=atob(encoded),compressed=new Uint8Array(text.length);
    for(let i=0;i<text.length;i++)compressed[i]=text.charCodeAt(i);
    return inflateSync(compressed);
}

function deltaReader(bytes,offset=0) {
    return function nextDelta(){
        let value=0,shift=0,byte;
        do{byte=bytes[offset++];value|=(byte&127)<<shift;shift+=7;}while(byte&128);
        return (value>>>1)^-(value&1);
    };
}

export function placeStation(model, id) {
    model.scale.setScalar(stationVisualSurfaceRadius(id)/100);
    model.rotation.y=stationYaw(id);
    model.position.fromArray(stationRotatePoint(id,[0,0,stationModelOffsetZ(id)]));
}

export function createStationLod(location, seed) {
    const {blocks,layouts,ports}=stationFallbackData;
    const port=ports[location.id], palette=port.palettes[stationFinishIndex(location.id,seed)];
    const parts=[...layouts[stationModelId(location)],...port.extra].map((id,i)=>{
        if(id===null)return null;
        const bytes=decodeBlock(blocks[id]), view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
        const count=view.getUint32(0,true);
        return {bytes,count,indices:view.getUint32(4,true),color:new THREE.Color(palette[i])};
    }).filter(Boolean);
    const vertices=parts.reduce((sum,p)=>sum+p.count,0);
    const positions=new Float32Array(3*vertices), colors=new Uint8Array(3*vertices);
    const Index=vertices<=65536?Uint16Array:Uint32Array,indices=new Index(parts.reduce((sum,p)=>sum+p.indices,0));
    let vertex=0,index=0;
    for(const part of parts){
        const {bytes,count,color}=part;
        const delta=deltaReader(bytes,8);
        for(let k=0;k<3;k++){
            let coord=0;
            for(let i=0;i<count;i++){coord+=delta();positions[(vertex+i)*3+k]=coord/64;}
        }
        for(let i=0;i<count;i++){
            const start=(vertex+i)*3;colors[start]=Math.round(color.r*255);colors[start+1]=Math.round(color.g*255);colors[start+2]=Math.round(color.b*255);
        }
        let local=0;
        for(let i=0;i<part.indices;i++){local+=delta();indices[index++]=vertex+local;}
        vertex+=count;
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3,true));
    geometry.setIndex(new THREE.BufferAttribute(indices,1));geometry.computeBoundingSphere();
    const material=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.65,metalness:.28,side:THREE.DoubleSide,fog:false,envMapIntensity:.3});
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name='distant-'+location.id;
    mesh.raycast=function(ray,hits){if(this.visible)THREE.Mesh.prototype.raycast.call(this,ray,hits);};
    placeStation(mesh,location.id);mesh.updateMatrix();mesh.matrixAutoUpdate=false;
    return mesh;
}

// Complementary screen pixels retain opaque depth and keep both hulls solid
// across the handover, even where their painted surfaces coincide.
export function stationCoverage(material, coverage, distant) {
    const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer);
        shader.uniforms.stationDetail=coverage;
        shader.fragmentShader='uniform float stationDetail;\n'+shader.fragmentShader.replace('void main() {',`void main() {
            if (stationDetail ${distant?'> 0.0':'< 1.0'}) {
                vec2 p = mod(floor(gl_FragCoord.xy), 4.0);
                vec2 q = mod(p, 2.0);
                float low = 2.0 * mod(q.x + q.y, 2.0) + q.y;
                vec2 hi = floor(p * 0.5);
                float rank = 4.0 * low + 2.0 * mod(hi.x + hi.y, 2.0) + hi.y;
                if ((rank + 0.5) / 16.0 ${distant?'<':'>='} stationDetail) discard;
            }`);
    };
    material.customProgramCacheKey=()=>key+(distant?'/station-far':'/station-detail');
}

export function updateStationLod(state, depth, focalHeight, elapsed) {
    const previous=state.lastDraw;
    state.lastDraw=elapsed;
    if(!state.full)return;
    const pixels=state.radius*focalHeight/Math.max(1,Math.abs(depth)-state.radius);
    const desired=THREE.MathUtils.smoothstep(pixels,20,42);
    // A close ship can already be in sight when a cold asset finishes linking.
    const step=previous===undefined?1:Math.min(.2,Math.max(0,elapsed-previous))/.65;
    const blend=THREE.MathUtils.clamp(desired,state.coverage.value-step,state.coverage.value+step);
    state.coverage.value=blend;
    state.far.visible=blend<1;
    state.full.visible=blend>0;
}

// Production packing restores exact station positions and preserves index
// order. A changed or older GLB can still draw its full authored geometry.
export function stationGeometryKey(geometry){
    const p=geometry.attributes.position.array;
    const words=new Uint32Array(p.buffer,p.byteOffset,p.length);
    let hash=2166136261;
    for(let i=0;i<words.length;i++)hash=Math.imul(hash^words[i],16777619);
    const indices=geometry.index.array;
    for(let i=0;i<geometry.index.count;i++)hash=Math.imul(hash^indices[i],16777619);
    return hash>>>0;
}

// Keep the original triangles at the front for collision, rays, shadow maps
// and inspection cameras. The station colour draw alone addresses the suffix.
export function prepareStationSides(model, layout) {
    const masks=stationFallbackData.solids[layout];
    let primitive=0;
    model.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const encoded=masks[primitive++];
        if(!encoded)return;
        const g=mesh.geometry,source=g.index;
        if(!source || g.groups.length || stationGeometryKey(g)!==encoded[0])return;
        const count=source.count,bytes=decodeBlock(encoded[1]);
        const labels=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
        if(labels.length!==count/3 || !encoded[2])return;
        const nextNeighbor=deltaReader(decodeBlock(encoded[2]));
        const neighbors=labels.length<=65536?new Uint16Array(count):new Uint32Array(count);
        for(let i=0;i<labels.length;i++){
            if(!labels[i])continue;
            for(let edge=0;edge<3;edge++)neighbors[3*i+edge]=i+nextNeighbor();
        }
        const indices=new source.array.constructor(2*count);
        indices.set(source.array);
        const attribute=new THREE.BufferAttribute(indices,1).setUsage(THREE.DynamicDrawUsage);
        attribute.count=count;
        g.setIndex(attribute);g.setDrawRange(0,count);
        const planes=new Float32Array(4*count/3),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
        const pos=g.attributes.position,boxes=[null];
        for(let i=0;i<count/3;i++){
            const label=labels[i];
            if(!label)continue;
            const box=boxes[label]??=new THREE.Box3();
            a.fromBufferAttribute(pos,indices[3*i]);
            b.fromBufferAttribute(pos,indices[3*i+1]);c.fromBufferAttribute(pos,indices[3*i+2]);
            box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
            b.sub(a).cross(c.sub(a)).normalize();b.toArray(planes,4*i);planes[4*i+3]=b.dot(a);
        }
        const cached=new THREE.Vector3(Infinity,0,0),eye=new THREE.Vector3(),inverse=new THREE.Matrix4();
        const world=new THREE.Matrix4().makeScale(0,0,0);
        const outside=new Uint8Array(boxes.length),back=new Uint8Array(labels.length);
        const upload={start:count,count:0};
        let travel=0,visible=count,lastNear=0;
        if(!g.boundingBox)g.computeBoundingBox();
        mesh.userData.stationDrawRange=(camera,range)=>{
            // A station film can move its model after preparing the buffers.
            if(!world.equals(mesh.matrixWorld)){
                world.copy(mesh.matrixWorld);inverse.copy(world).invert();cached.x=Infinity;
            }
            eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse);
            const p=camera.projectionMatrix.elements;
            const near=camera.near*Math.hypot(1,1/p[0],1/p[5])*inverse.getMaxScaleOnAxis()*Math.sqrt(3);
            if(eye.distanceToSquared(cached)>travel*travel || near>lastNear){
                lastNear=near;
                cached.copy(eye);
                const clearance=g.boundingBox.distanceToPoint(eye);
                travel=Math.max(g.boundingSphere.radius*.035,clearance*.055,.001);
                for(let i=1;i<boxes.length;i++)outside[i]=boxes[i].distanceToPoint(eye)>travel+near;
                const margin=travel+.0001*g.boundingSphere.radius;
                for(let i=0;i<labels.length;i++){
                    const j=4*i;
                    back[i]=outside[labels[i]] && planes[j]*eye.x+planes[j+1]*eye.y+planes[j+2]*eye.z-planes[j+3]<-margin;
                }
                let dest=count,run=0;
                for(let i=0;i<labels.length;i++){
                    const end=3*i;
                    // Opposite faces can cover the same boundary sample in
                    // rasterization. Keep both sides of each visible outline.
                    if(!back[i] || !back[neighbors[end]] || !back[neighbors[end+1]] || !back[neighbors[end+2]])continue;
                    if(run<end){indices.copyWithin(dest,run,end);dest+=end-run;}
                    run=end+3;
                }
                if(run<count){indices.copyWithin(dest,run,count);dest+=count-run;}
                visible=dest-count;
                if(visible<count){
                    // Three clears the ranges after each upload. Reuse this
                    // span when the pilot moves beyond the cached eye position.
                    upload.count=visible;
                    attribute.clearUpdateRanges();
                    attribute.updateRanges.push(upload);
                    attribute.needsUpdate=true;
                }
            }
            range.start=visible===count?0:count;range.count=visible;
        };
    });
}

export function installStationDrawRanges(renderer,viewCamera){
    const original=renderer.renderBufferDirect;
    function draw(camera,scene,geometry,material,mesh,group){
        const clip=mesh.userData.stationDrawRange;
        if(!clip || camera!==viewCamera || group)return original.call(this,camera,scene,geometry,material,mesh,group);
        const range=geometry.drawRange,start=range.start,count=range.count,index=geometry.index,canonical=index.count;
        try{
            clip(camera,range);
            index.count=index.array.length;
            return original.call(this,camera,scene,geometry,material,mesh,group);
        }finally{index.count=canonical;range.start=start;range.count=count;}
    }
    renderer.renderBufferDirect=draw;
    return ()=>{if(renderer.renderBufferDirect===draw)renderer.renderBufferDirect=original;};
}
