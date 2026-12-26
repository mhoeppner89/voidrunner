import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import * as THREE from 'three';
import {SYSTEMS} from '../../src/game/galaxy.js';
import {LOCATIONS} from '../../src/game/data.js';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {loadStationSystem} from '../../src/game/stationArchives.js';
import {createStationLod,createStationView,attachStationLod,updateStationLod,prepareStationSides,installStationDrawRanges} from '../../src/game/stationLod.js';
import {stationVisualSurfaceRadius,stationModelOffsetZ} from '../../src/game/stationTraffic.js';
import {stationYaw,stationRotatePoint} from '../../src/game/stationOrientation.js';
import {closedStationSolids} from '../../tools/assets/station-closed-solids.mjs';

test('every career port starts with one indexed hull in its authored docking frame',async()=>{
    for(const port of Object.values(LOCATIONS).filter(p=>p.kind==='station')){
        const mesh=createStationLod(port),g=mesh.geometry;
        attachStationLod({far:mesh,coverage:{value:0}},await loadStationSystem(port.systemId),port,718);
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

test('system files include the fitted transfer berths, both station finishes and all face masks',async()=>{
    const directory=new URL('../../assets/station-lod/',import.meta.url),ports=new Map(),solids=new Map();
    const files=await readdir(directory);
    assert.deepEqual(files.sort(),Object.keys(SYSTEMS).map(id=>id+'.bin.gz').sort());
    for(const file of files){
        const system=file.replace(/\.bin\.gz$/,'');
        const data=await loadStationSystem(system);
        assert.equal(file,data.system+'.bin.gz');
        for(const [layout,masks] of Object.entries(data.solids)){
            const canonical=masks.map(row=>row && [row[0],...row.slice(1).map(i=>data.blocks[i])]);
            if(solids.has(layout))assert.deepEqual(canonical,solids.get(layout));
            else solids.set(layout,canonical);
        }
        for(const id of Object.keys(data.ports)){
            assert.equal(LOCATIONS[id].kind,'station');
            assert.equal(LOCATIONS[id].systemId,system);
            assert.ok(!ports.has(id),id+' was duplicated');
            ports.set(id,data);
        }
    }
    const ids=[...ports.keys()].sort();
    assert.deepEqual(ids,Object.values(LOCATIONS).filter(p=>p.kind==='station').map(p=>p.id).sort());
    assert.equal(ids.length,80);
    const geometry=createHash('sha256');
    for(const id of ids){
        geometry.update(id+'\0');
        for(const seed of [0,1]){
            const state={far:createStationLod(LOCATIONS[id]),coverage:{value:0}};
            attachStationLod(state,ports.get(id),LOCATIONS[id],seed);
            const g=state.far.geometry;
            for(const a of [g.attributes.position.array,g.attributes.color.array,g.index.array])
                geometry.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
        }
    }
    assert.equal(geometry.digest('hex'),'310f187c2b83a97c0540df2821b64bf15bcd2c38daad04462743acf60fe4a94b');
    const faces=createHash('sha256');
    for(const layout of [...solids.keys()].sort()){
        faces.update(layout+'\0');
        for(const row of solids.get(layout)){
            faces.update(JSON.stringify(row?.[0]??null));
            if(row)for(const bytes of row.slice(1))faces.update(bytes);
        }
    }
    assert.equal(faces.digest('hex'),'086b72fb53f32c10a618a09d58d819d3b89c805439272ea0160aa727efb8f9c7');
});

test('each system loads on demand and coalesces flight and film requests',async()=>{
    const {SpaceRenderer}=await import('../../src/game/render.js');
    const r=Object.create(SpaceRenderer.prototype);
    r.locationMeshes=new Map();
    for(const id of ['helix','rook','march-crosswind-exchange']){
        const far=createStationLod(LOCATIONS[id]);
        r.locationMeshes.set(id,{stationLod:{far,coverage:{value:0}}});
    }
    r.systemId='helios-verge';
    assert.ok([...r.locationMeshes.values()].every(o=>!o.stationLod.far.geometry.index));
    const request=r.ensureStationLods(r.systemId);
    assert.equal(request,r.ensureStationLods(r.systemId));
    await request;
    assert.ok(r.locationMeshes.get('helix').stationLod.farReady && r.locationMeshes.get('rook').stationLod.farReady);
    const crosswind=r.locationMeshes.get('march-crosswind-exchange').stationLod;
    assert.ok(!crosswind.farReady);
    assert.equal(loadStationSystem('crosswind','low'),loadStationSystem('crosswind'));
    await r.prefetchStationSystem('crosswind','low');
    assert.ok(!crosswind.farReady,'prefetch keeps the other system out of the scene');
    r.systemId='crosswind';
    const arrival=r.ensureStationLods(r.systemId);
    assert.ok(crosswind.farReady,'a warmed jump can draw on the entry frame');
    await arrival;
    const revisit={far:createStationLod(LOCATIONS['march-crosswind-exchange']),coverage:{value:0}};
    attachStationLod(revisit,await loadStationSystem('crosswind'),LOCATIONS['march-crosswind-exchange']);
    assert.equal(revisit.far.geometry.attributes.position,crosswind.far.geometry.attributes.position);
});

test('a quiet gate prefetch respects Save-Data and drops an abandoned approach',async t=>{
    const {SpaceRenderer}=await import('../../src/game/render.js');
    const previous=Object.getOwnPropertyDescriptor(globalThis,'navigator');
    t.after(()=>previous?Object.defineProperty(globalThis,'navigator',previous):delete globalThis.navigator);
    const connection={saveData:true,effectiveType:'4g'};
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{connection,onLine:true,serviceWorker:{controller:{}}}});
    const gate=Object.values(LOCATIONS).find(p=>p.kind==='jump-point' && p.destinationSystemId);
    const r=Object.assign(Object.create(SpaceRenderer.prototype),{systemId:gate.systemId,backgroundStationsReady:gate.systemId,
        wreckCacheDone:true,camera:{position:new THREE.Vector3()},tmpPosition:new THREE.Vector3()});
    const requests=[];
    r.prefetchStationSystem=(id,priority)=>requests.push([id,priority]);
    r.prepareDestination(gate.position,gate);
    r.updateWreckCache(0,true);
    connection.saveData=false;
    r.updateWreckCache(4999,true);
    assert.deepEqual(requests,[]);
    r.updateWreckCache(5000,true);
    assert.deepEqual(requests,[],'the pilot turned away before reaching the gate');
    r.camera.position.fromArray(gate.position);
    r.setArmedJumpPoint(gate.id);
    r.updateWreckCache(5001,true);
    assert.deepEqual(requests,[[gate.destinationSystemId,'low']]);
});

test('every station has a visible model before IO and the same frame and silhouette scale after IO',async()=>{
    for(const port of Object.values(LOCATIONS).filter(p=>p.kind==='station')){
        for(const seed of [0,1]){
            const root=new THREE.Group();
            root.position.fromArray(port.position);
            createStationView(root,port,seed);
            const state=root.stationLod,{horizon,far}=state;
            updateStationLod(state,100,720,1);
            assert.ok(horizon.visible && !far.visible && !state.farReady,port.id);
            assert.deepEqual(horizon.matrix.elements,far.matrix.elements,port.id);
            const geo=horizon.geometry;
            assert.equal(geo.attributes.color.count,geo.attributes.position.count);
            assert.ok(geo.index.array.every(v=>v<geo.attributes.position.count));
            assert.ok(geo.boundingSphere.radius>0);
            attachStationLod(state,await loadStationSystem(port.systemId),port,seed);
            assert.ok(geo.index.count>0 && geo.index.count<far.geometry.index.count*.25,port.id);
            assert.ok(geo.boundingSphere.radius>far.geometry.boundingSphere.radius*.67,port.id);
            assert.ok(geo.boundingSphere.radius<far.geometry.boundingSphere.radius*1.12,port.id);
            geo.dispose();far.geometry.dispose();horizon.material.dispose();far.material.dispose();
        }
    }
});

test('each screen rank belongs to one mesh in either download order, including a failed archive',()=>{
    for(const first of ['full','far']){
        const root=new THREE.Group();
        createStationView(root,LOCATIONS.helix,42);
        const state=root.stationLod;
        const frame=t=>{
            updateStationLod(state,1200,720,t);
            const detail=state.coverage.value,ready=state.resolved.value;
            for(let i=0;i<16;i++){
                const rank=(i+.5)/16;
                assert.equal(Number(!!state.full?.visible && rank<detail)+Number(state.far.visible && rank>=detail && rank<ready)
                    +Number(state.horizon.visible && rank>=ready),1);
            }
        };
        frame(1);
        assert.equal(state.horizon.visible,true);
        if(first==='far')state.farReady=true;
        else state.full={};
        frame(1.1);
        assert.ok(state.resolved.value>0 && state.resolved.value<.2);
        if(first==='full')assert.equal(state.far.visible,false);
        for(let i=2;i<=10;i++)frame(1+i*.1);
        assert.equal(state.horizon.visible,false);
        assert.equal(state[first].visible,true);
        state.farReady=true;
        state.full??={};
        for(let i=1;i<=9;i++)frame(2+i*.1);
        assert.equal(state.full.visible,true);
        assert.equal(state.far.visible,false);
        assert.equal(state.horizon.visible,false);
    }
});

test('a late stream, drive approach and reversal never leave a coverage gap',()=>{
    const root=new THREE.Group();
    createStationView(root,LOCATIONS.helix,42);
    const state=root.stationLod;
    state.farReady=true;
    updateStationLod(state,1500,720,1);
    state.full={};
    updateStationLod(state,1500,720,1.1);
    assert.ok(state.far.visible && state.full.visible && state.coverage.value<.2);
    for(let i=1;i<=8;i++)updateStationLod(state,1500,720,1.1+i*.1);
    assert.equal(state.coverage.value,1);assert.equal(state.far.visible,false);
    updateStationLod(state,300000,720,2);
    assert.ok(state.horizon.visible && state.full.visible && state.coverage.value>.8);
    for(let i=1;i<=8;i++)updateStationLod(state,300000,720,2+i*.1);
    assert.equal(state.coverage.value,0);assert.equal(state.horizon.visible,true);
    for(let i=1;i<=60;i++)updateStationLod(state,101000-i*50000/30,440,3+i/30,true);
    assert.equal(state.coverage.value,1,'real hull is completely established at drive drop');
    assert.ok(state.full.visible && !state.far.visible && !state.horizon.visible);
});

test('only the committed exit stages a close port and its collider stays detached until arrival',async()=>{
    const {SpaceRenderer,approachStation}=await import('../../src/game/render.js');
    const gate=LOCATIONS['helios-verge--keelward-point'],exit=LOCATIONS[gate.destinationLocationId];
    const id=approachStation(exit.systemId,exit.position);
    assert.equal(id,'rivet-yard');
    assert.equal(approachStation('helios-verge',gate.position),'cairn');
    assert.equal(approachStation('helios-verge',LOCATIONS.vesper.position),undefined);
    const loads=[],archives=[];
    const r=Object.assign(Object.create(SpaceRenderer.prototype),{
        renderer:{},locationMeshes:new Map(),locationRoot:new THREE.Group(),instanceRoots:new Map(),
        stationColliders:new Map(),stationDockObstacles:new Map(),stationModelLoads:new Map(),
        prefetchStationSystem:system=>archives.push(system),
        ensureStationModels:(system,id)=>{loads.push([system,id]);r.stationModelLoads.set(id,Promise.resolve());},
    });
    r.prepareGateArrival(gate);
    assert.deepEqual(archives,[exit.systemId]);
    assert.deepEqual(loads,[[exit.systemId,id]]);
    assert.equal(r.locationMeshes.size,0);
    assert.equal(r.locationRoot.children.length,0);
    const first=r.arrivalStation.root;
    r.prepareGateArrival(LOCATIONS['helios-verge--crosswind-point']);
    assert.ok(r.arrivalStation?.id!==id);
    assert.ok(!r.stationModelLoads.has(id),'abandoned preview releases its slot');
    r.prepareGateArrival(gate);
    const current=r.arrivalStation;
    assert.notEqual(current.root,first);
    current.collider={};current.obstacles=[];
    assert.equal(r.stationColliders.size,0);
    r.createGenericLocation(id);
    assert.equal(r.locationMeshes.get(id),current.root);
    assert.equal(r.stationColliders.get(id),current.collider);
    assert.equal(r.stationDockObstacles.get(id),current.obstacles);
    assert.equal(r.arrivalStation,undefined);
    r.discardArrivalStation();
    assert.equal(r.gateStationId,undefined);
    r.prepareGateArrival(gate);
    assert.equal(r.gateStationId,id,'a retained station still gets arrival priority');
    assert.equal(r.arrivalStation,undefined,'never allocate a duplicate root');
    assert.equal(r.locationMeshes.get(id),current.root);
});

test('only the station camera uses the compact draw indices and preserves the exact source order',async t=>{
    const old=globalThis.createImageBitmap;globalThis.createImageBitmap=async()=>({width:1,height:1});
    t.after(()=>old?globalThis.createImageBitmap=old:delete globalThis.createImageBitmap);
    const bytes=await readFile(new URL('../../assets/models/stations/generic-trade-port.glb',import.meta.url));
    const model=await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    const original=new Map();model.traverse(m=>{if(m.isMesh)original.set(m,m.geometry.index.array.slice());});
    prepareStationSides(model,'generic-trade-port',await loadStationSystem('crosswind'));model.updateMatrixWorld(true);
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
