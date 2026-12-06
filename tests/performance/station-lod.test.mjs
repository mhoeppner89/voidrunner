import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {LOCATIONS} from '../../src/game/data.js';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {createStationLod,updateStationLod,prepareStationSides,installStationDrawRanges} from '../../src/game/stationLod.js';
import {stationVisualSurfaceRadius,stationModelOffsetZ} from '../../src/game/stationTraffic.js';
import {stationYaw,stationRotatePoint} from '../../src/game/stationOrientation.js';
import {closedStationSolids} from '../../tools/assets/station-closed-solids.mjs';

test('every career port starts with one indexed hull in its authored docking frame',()=>{
    for(const port of Object.values(LOCATIONS).filter(p=>p.kind==='station')){
        const mesh=createStationLod(port,718),g=mesh.geometry;
        assert.ok(mesh.isMesh && g.index.count>0 && !g.groups.length,port.id);
        assert.equal(mesh.scale.x,stationVisualSurfaceRadius(port.id)/100);
        assert.equal(mesh.rotation.y,stationYaw(port.id));
        assert.deepEqual(mesh.position.toArray(),stationRotatePoint(port.id,[0,0,stationModelOffsetZ(port.id)]));
        assert.ok(Number.isFinite(g.boundingSphere.radius));
        assert.equal(g.attributes.color.count,g.attributes.position.count);
        assert.ok(g.index.array.every(v=>v<g.attributes.position.count));
        g.dispose();mesh.material.dispose();
    }
});

test('a late stream and a reversed approach keep coverage continuous',()=>{
    const state={far:{visible:true},coverage:{value:0},radius:100};
    updateStationLod(state,150,720,1);
    state.full={};
    updateStationLod(state,150,720,1.1);
    assert.ok(state.far.visible && state.full.visible && state.coverage.value<.2);
    for(let i=1;i<=8;i++)updateStationLod(state,150,720,1.1+i*.1);
    assert.equal(state.coverage.value,1);assert.equal(state.far.visible,false);
    updateStationLod(state,30000,720,2);
    assert.ok(state.full.visible && state.far.visible && state.coverage.value>.8);
    for(let i=1;i<=8;i++)updateStationLod(state,30000,720,2+i*.1);
    assert.equal(state.coverage.value,0);assert.equal(state.full.visible,false);assert.equal(state.far.visible,true);
});

test('only the station camera uses the compact draw indices and preserves the exact source order',async t=>{
    const old=globalThis.createImageBitmap;globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>old?globalThis.createImageBitmap=old:delete globalThis.createImageBitmap);
    const bytes=await readFile(new URL('../../assets/models/stations/generic-trade-port.glb',import.meta.url));
    const model=await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    const original=new Map();model.traverse(m=>{if(m.isMesh)original.set(m,m.geometry.index.array.slice());});
    prepareStationSides(model,'generic-trade-port');model.updateMatrixWorld(true);
    const flight=new THREE.PerspectiveCamera(),other=new THREE.PerspectiveCamera();
    flight.position.z=180;flight.updateMatrixWorld();
    let submitted,fail=false;
    const renderer={renderBufferDirect(camera,scene,g){
        submitted=g.index.array.slice(g.drawRange.start,g.drawRange.start+g.drawRange.count);
        if(fail)throw Error('interrupted draw');
    }};
    const release=installStationDrawRanges(renderer,flight);
    let removed=0;
    for(const [mesh,source] of original){
        const g=mesh.geometry;
        if(!mesh.userData.stationDrawRange)continue;
        renderer.renderBufferDirect(flight,null,g,mesh.material,mesh,null);
        removed+=source.length-submitted.length;
        const kept=new Uint8Array(source.length/3);
        let i=0;
        for(let j=0;j<submitted.length;j+=3){
            while(i<source.length && (source[i]!==submitted[j]||source[i+1]!==submitted[j+1]||source[i+2]!==submitted[j+2]))i+=3;
            assert.ok(i<source.length);kept[i/3]=1;i+=3;
        }
        const {labels,neighbors}=closedStationSolids(g),front=new Uint8Array(kept.length);
        const eye=mesh.worldToLocal(flight.position.clone()),tri=new THREE.Triangle(),normal=new THREE.Vector3();
        for(let face=0;face<kept.length;face++){
            tri.setFromAttributeAndIndices(g.attributes.position,source[3*face],source[3*face+1],source[3*face+2]);
            tri.getNormal(normal);
            front[face]=normal.dot(eye)>=normal.dot(tri.a);
        }
        let edge=0;
        for(let face=0;face<kept.length;face++){
            if(!labels[face]){assert.ok(kept[face]);continue;}
            for(let k=0;k<3;k++){
                const other=face+neighbors[edge++];
                if(front[face]||front[other])assert.ok(kept[face],'a silhouette edge must use its original triangles');
            }
        }
        renderer.renderBufferDirect(other,null,g,mesh.material,mesh,null);
        assert.deepEqual(submitted,source);
        fail=true;assert.throws(()=>renderer.renderBufferDirect(flight,null,g,mesh.material,mesh,null));fail=false;
        assert.equal(g.index.count,source.length);
        assert.deepEqual(g.drawRange,{start:0,count:source.length});
    }
    assert.ok(removed>1000);
    release();
});
