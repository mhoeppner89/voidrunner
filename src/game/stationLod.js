import * as THREE from 'three';
import {screenCoverage} from './screenCoverage.js';
import {fillStationHorizon} from './stationHorizon.js';
import {stationFinishIndex} from './stationDressing.js';
import {stationVisualSurfaceRadius, stationModelOffsetZ} from './stationTraffic.js';
import {stationRotatePoint, stationYaw} from './stationOrientation.js';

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

function decodeStationGeometry(data, id, finish) {
    const port=data.ports[id],palette=port.palettes[finish];
    const parts=port.parts.map((block,i)=>{
        if(block===null)return null;
        const bytes=data.blocks[block],view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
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
    return {position:new THREE.BufferAttribute(positions,3),color:new THREE.BufferAttribute(colors,3,true),
        index:new THREE.BufferAttribute(indices,1)};
}

export function createStationLod(location) {
    const geometry=new THREE.BufferGeometry();
    const material=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.65,metalness:.28,side:THREE.DoubleSide,fog:false,envMapIntensity:.3});
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name='distant-'+location.id;
    mesh.visible=false;
    mesh.raycast=function(ray,hits){if(this.visible)THREE.Mesh.prototype.raycast.call(this,ray,hits);};
    placeStation(mesh,location.id);mesh.updateMatrix();mesh.matrixAutoUpdate=false;
    return mesh;
}

export function prepareStationGeometry(data, id, seed) {
    const finish=stationFinishIndex(id,seed),key=id+'/'+finish;
    let attributes=data.geometry.get(key);
    if(!attributes){
        attributes=decodeStationGeometry(data,id,finish);
        data.geometry.set(key,attributes);
    }
    return attributes;
}

// Keep the scene node, transform and draw order stable while the file travels.
export function attachStationLod(state, data, location, seed) {
    if(state.farReady)return;
    const attributes=prepareStationGeometry(data,location.id,seed);
    const geometry=state.far.geometry;
    geometry.setAttribute('position',attributes.position);
    geometry.setAttribute('color',attributes.color);
    geometry.setIndex(attributes.index);
    geometry.computeBoundingSphere();
    state.archive=data;
    state.farReady=true;
    state.far.visible=(state.resolved?.value??1)>state.coverage.value;
}

// The three meshes share one ordered screen mask. Each pixel goes to exactly
// one level even if the full GLB arrives before the intermediate archive.
export function createStationView(group,location,seed){
    const far=createStationLod(location),horizon=createStationLod(location);
    horizon.name='horizon-'+location.id;
    fillStationHorizon(horizon.geometry,location,seed);
    horizon.visible=true;
    const coverage={value:0},resolved={value:0};
    screenCoverage(horizon.material,resolved);
    screenCoverage(far.material,coverage,resolved);
    group.add(horizon,far);
    group.stationLod={id:location.id,far,horizon,farReady:false,coverage,resolved,radius:stationVisualSurfaceRadius(location.id),
        center:group.position.clone().add(far.position),accent:location.accent??'#b4d6e8'};
}

export function coverStationDetail(material,state){
    screenCoverage(material,undefined,state.coverage);
}

export function updateStationLod(state, depth, focalHeight, elapsed, inDrive=false) {
    const previous=state.lastDraw;
    state.lastDraw=elapsed;
    const pixels=state.radius*focalHeight/Math.max(1,Math.abs(depth)-state.radius);
    const small=THREE.MathUtils.smoothstep(pixels,6,14);
    const detail=state.full ? (state.farReady?THREE.MathUtils.smoothstep(pixels,20,42):small) : 0;
    // During a drive the final 30,000 km take less than a second. Follow
    // projected size directly for resident models, but always soften late IO.
    const delta=previous===undefined?1:Math.min(.2,Math.max(0,elapsed-previous))/.65;
    const step=inDrive?Math.max(delta,.25):delta;
    const full=state.coverage,ready=state.resolved;
    const target=state.farReady?small:detail;
    ready.value=THREE.MathUtils.clamp(target,ready.value-step,ready.value+step);
    full.value=state.farReady?Math.min(ready.value,THREE.MathUtils.clamp(detail,full.value-step,full.value+step)):ready.value;
    state.horizon.visible=ready.value<1;
    state.far.visible=state.farReady && ready.value>full.value;
    if(state.full)state.full.visible=full.value>0;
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
export function prepareStationSides(model, layout, data) {
    const masks=data.solids[layout];
    let primitive=0;
    model.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const encoded=masks[primitive++];
        if(!encoded)return;
        const g=mesh.geometry,source=g.index;
        if(!source || g.groups.length || stationGeometryKey(g)!==encoded[0])return;
        const count=source.count,bytes=data.blocks[encoded[1]];
        const labels=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
        if(labels.length!==count/3)return;
        const nextNeighbor=deltaReader(data.blocks[encoded[2]]);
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
        const data=mesh.userData,pilot=camera===viewCamera;
        if(pilot && data.asteroidViewCount!==undefined){
            const count=mesh.count;
            if(!data.asteroidViewCount)return;
            try{
                mesh.count=data.asteroidViewCount;
                return original.call(this,camera,scene,geometry,material,mesh,group);
            }finally{mesh.count=count;}
        }
        const clip=pilot ? data.stationDrawRange ?? data.terrainDrawRange
            : material?.isMeshDepthMaterial && data.terrainShadowRange;
        if(!clip || group)return original.call(this,camera,scene,geometry,material,mesh,group);
        const range=geometry.drawRange,start=range.start,count=range.count,index=geometry.index,canonical=index.count;
        try{
            clip(camera,range,this.info?.render?.frame,material);
            index.count=index.array.length;
            return original.call(this,camera,scene,geometry,material,mesh,group);
        }finally{index.count=canonical;range.start=start;range.count=count;}
    }
    renderer.renderBufferDirect=draw;
    return ()=>{if(renderer.renderBufferDirect===draw)renderer.renderBufferDirect=original;};
}
