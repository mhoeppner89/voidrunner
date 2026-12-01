import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import * as THREE from 'three';
import {LOCATIONS} from '../../src/game/data.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {createAsteroidTerrain, approachingAsteroidTerrain, SHARDBELT_VISIBILITY_RANGE} from '../../src/game/asteroidTerrain.js';
import {readGzipResponse} from '../../src/game/modelDelivery.js';
import {COLLISION_MAGIC} from '../../src/game/packedColliders.js';

test('Shattered Crown appears complete at the distant visibility boundary and warms on crossing routes', () => {
    const center = LOCATIONS.shardbelt.position, system = LOCATIONS.shardbelt.systemId;
    const at = x => [center[0]+x,center[1],center[2]];
    assert.equal(approachingAsteroidTerrain(system, at(-80000)), false);
    assert.equal(approachingAsteroidTerrain(system, at(-80000), at(80000)), true);
    assert.equal(approachingAsteroidTerrain(system, at(-80000), at(-40000)), false);
    assert.equal(approachingAsteroidTerrain('another-system', at(-80000), at(0)), false);
    const renderer = Object.create(SpaceRenderer.prototype), group = new THREE.Group();
    renderer.asteroidTerrain = createAsteroidTerrain(true);
    renderer.instanceRoots = new Map([['shardbelt',group]]);
    renderer.camera = new THREE.PerspectiveCamera();
    renderer.systemId = system;
    renderer.updateGraveyardModelVisibility = () => {};
    for (const [range,visible] of [[SHARDBELT_VISIBILITY_RANGE+1,false],[SHARDBELT_VISIBILITY_RANGE,true],[3000,true]]) {
        renderer.camera.position.fromArray(at(range));
        renderer.updateDistantInstanceVisibility();
        assert.equal(group.visible, visible);
        if (visible) {
            assert.equal(renderer.asteroidTerrain.userData.terrainWarmup, undefined);
            assert.equal(renderer.asteroidTerrain.children.length,10);
            assert.ok(renderer.asteroidTerrain.children.every(mesh => mesh.geometry.attributes.position.count > 0));
        }
    }
});

test('first-frame camera, closing speed and combat decide large hull transfer and swap timing', () => {
    const r = Object.create(SpaceRenderer.prototype), loads = [];
    Object.assign(r, {camera:new THREE.PerspectiveCamera(60,1), tmpPosition:new THREE.Vector3(),
        glbShipModels:new Map(),glbShipLoading:new Map(),ensureGlbShipModel:id=>loads.push(id)});
    r.camera.rotation.y = Math.PI;
    const ship = {id:'traffic',role:'trader',position:[0,0,1800],velocity:[0,0,0]};
    r.queueTrafficHull(ship,'torsas');
    assert.deepEqual(loads.splice(0), ['torsas']);
    const voxel = new THREE.Group();
    voxel.position.fromArray(ship.position);
    voxel.userData.presented = true;
    r.swapShipMesh(ship,voxel,{},'torsas'); // a visible stand-in stays intact
    ship.position[2] = -1800;
    r.queueTrafficHull(ship,'torsas');
    assert.deepEqual(loads, []);
    r.startFlightHullStreaming();
    assert.deepEqual(loads.splice(0), ['torsas']);
    r.flightHullStreaming = false;
    ship.velocity[2] = 500;
    r.queueTrafficHull(ship,'lancer');
    assert.deepEqual(loads.splice(0), ['lancer']);
    ship.position[2] = -4000;
    r.hullCameraSpeed = 1800;
    r.queueTrafficHull(ship,'torsas');
    assert.deepEqual(loads.splice(0), ['torsas']);
    r.hullCameraSpeed = 0;
    ship.position[2] = -12000;
    for (const flags of [{hostile:true},{missionId:'ambush'},{frigateEncounterId:'convoy'}]) {
        r.queueTrafficHull({...ship,...flags},'torsas');
        assert.deepEqual(loads.splice(0), ['torsas']);
    }
    r.combatHullPriority = true;
    r.queueTrafficHull(ship,'lancer');
    assert.deepEqual(loads,['lancer']);
});

test('collision header distinguishes transport decoding and double gzip with gzip-like coordinates', async () => {
    const payload = Buffer.from([0x56,0x52,0x43,0x32,0x1f,0x8b,0x08,0]);
    for (const [body,headers] of [[payload,{'content-encoding':'gzip'}],[gzipSync(payload),{'content-encoding':'gzip'}],[gzipSync(payload),{}]]) {
        assert.deepEqual(Buffer.from(await readGzipResponse(new Response(body,{headers}),COLLISION_MAGIC)),payload);
    }
});

test('a speculative hull fetch starts now, promotes in place and handles a host without ranges', async () => {
    const {fetchBackgroundHull} = await import('../../src/game/backgroundHull.js');
    const original = globalThis.fetch, data = new Uint8Array(400000).map((_,i)=>i%251);
    const ranges=[], state={foreground:false};
    try {
        globalThis.fetch=async (_url,{headers})=>{
            ranges.push(headers.Range);
            const [,a,b]=/^bytes=(\d+)-(\d*)$/.exec(headers.Range);
            const start=+a,end=b?+b:data.byteLength-1;
            return new Response(data.subarray(start,end+1),{status:206,headers:{'content-range':`bytes ${start}-${end}/${data.length}`,etag:'"fixture"'}});
        };
        const loading=fetchBackgroundHull('hull',state);
        assert.equal(ranges.length,1);
        while (!state.wake) await new Promise(resolve=>setTimeout(resolve,0));
        state.foreground=true;state.wake();
        const {response,blob}=await loading;
        assert.deepEqual(ranges,['bytes=0-131071','bytes=131072-']);
        assert.deepEqual(new Uint8Array(await response.arrayBuffer()),data);
        assert.equal(blob.size,data.length);
        globalThis.fetch=async()=>new Response(data);
        const fallback=await fetchBackgroundHull('hull',{foreground:false});
        assert.deepEqual(new Uint8Array(await fallback.response.arrayBuffer()),data);
        assert.equal(fallback.blob,undefined);
    } finally {globalThis.fetch=original;}
});
