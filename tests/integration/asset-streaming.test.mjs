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

test('distant atlases start in the launch queue without promoting far visible traffic', () => {
    const loads = [];
    const r = Object.assign(Object.create(SpaceRenderer.prototype), {
        camera:new THREE.PerspectiveCamera(60,1), tmpPosition:new THREE.Vector3(),
        glbShipModels:new Map(), glbShipLoading:new Map(), backgroundHullLoads:new Set(),
        ensureGlbShipModel:(id, background = false) => loads.push([id,background])
    });
    const ship = {id:'trader', position:[0,0,-3500]};
    r.queueTrafficHull(ship,'torsas');
    assert.deepEqual(loads,[]);
    r.startFlightHullStreaming();
    assert.deepEqual(loads.splice(0),[['torsas',true]]);
    r.backgroundHullLoads.add('torsas');
    r.glbShipLoading.set('torsas',Promise.resolve());
    ship.position[2] = -12000;
    r.queueTrafficHull(ship,'torsas');
    assert.deepEqual(loads,[]);
    ship.position[2] = -2200;
    r.queueTrafficHull(ship,'torsas');
    assert.deepEqual(loads,[['torsas',false]]);
});

test('the first flight draw and in-view combat hull replacements share the 0.4 second fade', async () => {
    const {GameSession} = await import('../../src/game/game.js');
    const createHull = () => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());
        mesh.userData.variant = 'torsas';
        return mesh;
    };
    for (const flags of [{hostile:true},{distressEventId:'signal'},{frigateEncounterId:'convoy'},{missionId:'contract'},{campaignCombat:true},{id:'locked'}]) {
        const ship = {id:'traffic',variant:'torsas',role:'trader',hull:50,maxHull:50,
            position:[0,0,-1500],rotation:[0,0,0,1],...flags};
        const voxel = createHull(), glb = createHull();
        glb.userData.glb = true;
        const r = Object.assign(Object.create(SpaceRenderer.prototype), {
            scene:new THREE.Scene(), dynamicRoot:new THREE.Group(), effects:[],
            camera:new THREE.PerspectiveCamera(60,1), tmpPosition:new THREE.Vector3(),
            shipSyncRevision:0, glbShipModels:new Map(), glbShipLoading:new Map(),
            shipMeshes:new Map([[ship.id,voxel]]), ensureGlbShipModel(){},
            createGlbShipMesh:()=>glb, updateCamera(){}, prepareActiveScene(){}, syncProjectiles(){}, syncPickups(){},
            render(){assert.equal(voxel.userData.presented,true);}
        });
        r.dynamicRoot.add(voxel);
        const session = {renderer:r,save:{player:{shipId:'wayfarer',dockedAt:'helix',currentTargetId:'locked'}},ships:[ship]};
        await GameSession.prototype.prepareFlightScene.call(session);
        assert.equal(voxel.material.opacity,1);
        r.glbShipModels.set('torsas',{});
        r.syncShips([ship],0,undefined,.2);
        assert.equal(r.shipMeshes.get(ship.id),glb);
        assert.equal(r.effects[0].object,voxel);
        assert.equal(r.effects[0].maxLife,.4);
        r.effects[0].update(.2);
        assert.equal(voxel.material.opacity,.5);
        assert.equal(glb.material.opacity,.5);
        r.syncShips([ship],0,undefined,.2);
        r.effects[0].update(.2);
        assert.equal(voxel.material.opacity,0);
        assert.equal(glb.material.opacity,1);
    }
});

test('encounter preloading includes large atlases and the whole announced distress roster', async () => {
    const {DistressMethods} = await import('../../src/game/distressEvents.js');
    const calls = [];
    const renderer = Object.assign(Object.create(SpaceRenderer.prototype),{ensureGlbShipModel:id=>calls.push(id)});
    renderer.preloadGlbShips(['torsas','lancer'], {encounter:true});
    assert.deepEqual(calls.splice(0),['torsas','lancer']);
    DistressMethods.distressPreloadHulls.call({renderer},{variant:'convoy',setup:0});
    assert.deepEqual(calls,['mule','scrapper']);
});

test('collision header distinguishes transport decoding and double gzip with gzip-like coordinates', async () => {
    const payload = Buffer.from([0x56,0x52,0x43,0x32,0x1f,0x8b,0x08,0]);
    for (const [body,headers] of [[payload,{'content-encoding':'gzip'}],[gzipSync(payload),{'content-encoding':'gzip'}],[gzipSync(payload),{}]]) {
        assert.deepEqual(Buffer.from(await readGzipResponse(new Response(body,{headers}),COLLISION_MAGIC)),payload);
    }
});

test('foreground demand promotes an ordinary low-priority hull fetch for every waiting consumer', async () => {
    const {fetchModelBytes,promoteHullDownload} = await import('../../src/game/modelDelivery.js');
    const original = globalThis.fetch, calls = [], payload = new Uint8Array([5,8,2]);
    globalThis.fetch = async (url,options) => {
        calls.push({url,priority:options.priority,range:options.headers?.Range});
        if (options.priority === 'low') {
            return new Promise((resolve,reject) => options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));
        }
        return new Response(payload);
    };
    try {
        const path = 'https://example.test/torsas.glb';
        const background = fetchModelBytes(path,'low');
        assert.equal(fetchModelBytes(path,'low'),background);
        promoteHullDownload(path);
        assert.equal(fetchModelBytes(path,'high'),background);
        assert.deepEqual(new Uint8Array(await background),payload);
        assert.deepEqual(calls, ['low','high'].map(priority => ({url:path,priority,range:undefined})));
    } finally {globalThis.fetch = original;}
});
