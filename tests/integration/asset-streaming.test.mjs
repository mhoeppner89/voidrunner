import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import * as THREE from 'three';
import {LOCATIONS} from '../../src/game/data.js';
import {SpaceRenderer, GLB_SHIP_CONFIG} from '../../src/game/render.js';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {session} from '../helpers/session.mjs';
import {careerRegion} from '../../src/game/careerDanger.js';
import {seededRandom} from '../../src/game/random.js';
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
    r.queueTrafficHull(ship,'torsas',true);
    assert.deepEqual(loads.splice(0), ['torsas']);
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

test('a hostile Artemis requests its atlas immediately and fades into pirate paint in view', async () => {
    const s = session();
    s.arena = null;
    s.save.player.systemId = 'redwake';
    const ship = s.spawnCareerRaider('pirate',[0,0,-800],careerRegion('redwake'),seededRandom(2));
    const loads = [], variant = ship.variant, config = GLB_SHIP_CONFIG[variant];
    const r = Object.assign(Object.create(SpaceRenderer.prototype), {
        scene:new THREE.Scene(), dynamicRoot:new THREE.Group(), effects:[], shipMeshes:new Map(),
        glbShipModels:new Map(), glbShipLoading:new Map(), forecastVariants:new Set(['lancer']),
        departureQuietUntil:Infinity, hullWithinView:()=>true, radialTexture:()=>new THREE.Texture(),
        ensureGlbShipModel:(id, background=false)=>loads.push([id,background]), wreckFactory:{schedule(){}},
    });
    r.queueTrafficHull(ship,variant);
    assert.deepEqual(loads,[['lancer',false]]);
    r.glbShipLoading.set(variant,Promise.resolve());
    r.queueTrafficHull(ship,variant);
    assert.equal(r.forecastHeld(variant),false);
    assert.equal(loads.length,1);
    const bytes = await readFile('assets/models/ships/'+config.file);
    const previous = globalThis.createImageBitmap;
    globalThis.createImageBitmap = async()=>({width:1,height:1});
    try {
        const model = await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
        const voxel = new THREE.Group();
        voxel.position.fromArray(ship.position);
        voxel.userData.presented = true;
        r.swapShipMesh(ship,voxel,r.prepareGlbShip(model,config,variant),variant);
        const mesh = r.shipMeshes.get(ship.id);
        assert.equal(mesh.userData.swapCoverage,0);
        assert.ok(mesh.userData.emissiveMaterials.some(m=>m.map && m.userData.livery==='pirates'));
        assert.equal(r.effects[0].object,voxel);
        r.effects[0].update(.2);
        assert.equal(voxel.userData.coverage,.5);
    } finally {
        if (previous) globalThis.createImageBitmap = previous;
        else delete globalThis.createImageBitmap;
    }
});

test('settled flight prefetches local distant traffic and urgent ships can start sooner', () => {
    const loads = [];
    const r = Object.assign(Object.create(SpaceRenderer.prototype), {
        camera:new THREE.PerspectiveCamera(60,1), tmpPosition:new THREE.Vector3(),
        glbShipModels:new Map(), glbShipLoading:new Map(),
        ensureGlbShipModel:(id, background = false) => loads.push([id,background])
    });
    const ship = {id:'trader', position:[0,0,-3500]};
    r.queueTrafficHull(ship,'torsas',false);
    assert.deepEqual(loads,[]);
    r.queueTrafficHull(ship,'torsas',true);
    assert.deepEqual(loads.splice(0),[['torsas',true]]);
    r.glbShipLoading.set('torsas',Promise.resolve());
    r.queueTrafficHull({...ship,hostile:true},'torsas',true);
    assert.deepEqual(loads,[]);
    r.glbShipLoading.clear();
    ship.position[2] = -12000;
    r.queueTrafficHull(ship,'torsas',true);
    assert.deepEqual(loads,[]);
    r.targetId = ship.id;
    r.queueTrafficHull(ship,'torsas',false);
    assert.deepEqual(loads.splice(0),[['torsas',false]]);
    r.targetId = undefined;
    ship.position[2] = -2200;
    r.queueTrafficHull(ship,'torsas',false);
    assert.deepEqual(loads,[['torsas',false]]);
});

test('traffic priorities reach the GLB fetch and promotion keeps the pending download', async t => {
    const r = Object.assign(Object.create(SpaceRenderer.prototype), {
        glbShipModels:new Map(), glbShipLoading:new Map(),
    });
    const calls = [];
    let finish;
    const response = new Promise(resolve => { finish = resolve; });
    t.mock.method(globalThis, 'fetch', (url, options) => {
        calls.push([String(url), options.priority]);
        return response;
    });
    t.mock.method(console, 'warn', () => {}); // The offline response below releases the pending requests.
    r.ensureGlbShipModel('torsas', true);
    const pending = r.glbShipLoading.get('torsas');
    r.ensureGlbShipModel('torsas');
    assert.equal(r.glbShipLoading.get('torsas'), pending);
    r.ensureGlbShipModel('lancer');
    r.ensureGlbShipModel('talon');
    assert.deepEqual(calls, [
        ['assets/models/ships/torsas.glb', 'low'], ['assets/models/ships/lancer.glb', 'high'],
        ['assets/models/ships/talon.glb', 'auto'],
    ]);
    finish(new Response(null, {status:503}));
    await Promise.all(r.glbShipLoading.values());
    assert.equal(r.glbShipLoading.size, 0);
});

test('the first flight draw and in-view combat hull replacements share the 0.4 second fade', async () => {
    const {GameSession} = await import('../../src/game/game.js');
    const createHull = () => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());
        mesh.userData.variant = 'torsas';
        return mesh;
    };
    for (const flags of [{hostile:true},{distressEventId:'signal'},{frigateEncounterId:'convoy'},{missionId:'contract'},{campaignCombat:true},{id:'locked'},{position:[0,0,-960]}]) {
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
    const payload = Buffer.from([0,0,0,0,0x1f,0x8b,0x08,0]);
    payload.writeUInt32LE(COLLISION_MAGIC);
    for (const [body,headers] of [[payload,{'content-encoding':'gzip'}],[gzipSync(payload),{'content-encoding':'gzip'}],[gzipSync(payload),{}]]) {
        assert.deepEqual(Buffer.from(await readGzipResponse(new Response(body,{headers}),COLLISION_MAGIC)),payload);
    }
});

test('foreground demand shares the same ordinary fetch through inflation', async () => {
    const {fetchModelBytes} = await import('../../src/game/modelDelivery.js');
    const original = globalThis.fetch, calls = [];
    const model = Buffer.from([0x67,0x6c,0x54,0x46,2,0,0,0,12,0,0,0]);
    const gzip = gzipSync(model);
    let stream;
    globalThis.fetch = async (url,options) => {
        calls.push({url,options});
        return new Response(new ReadableStream({start(controller) {
            stream = controller;
            controller.enqueue(gzip.subarray(0,12));
        }}));
    };
    try {
        const path = 'https://example.test/torsas.glb.gz';
        const background = fetchModelBytes(path,'low');
        assert.equal(fetchModelBytes(path,'high'),background);
        await new Promise(resolve => setImmediate(resolve));
        assert.equal(fetchModelBytes(path),background);
        stream.enqueue(gzip.subarray(12));
        stream.close();
        assert.deepEqual(Buffer.from(await background),model);
        assert.deepEqual(calls,[{url:path,options:{priority:'low',cache:'default'}}]);
    } finally {globalThis.fetch = original;}
});

test('only an explicit in-flight chart course primes its destination',()=>{
    const s=session(),courses=[];
    s.arena=undefined;
    s.save.player.systemId='helios-verge';
    s.renderer={setTarget(){},primeChartCourse:nav=>courses.push(nav.id)};
    s.save.player.dockedAt='helix';
    s.selectTarget('location','rook','map');
    s.save.player.dockedAt=undefined;
    s.selectTarget('location','rook','automatic');
    s.selectTarget('location','helix');
    s.selectTarget('location','no-such-port','map');
    assert.deepEqual(courses,[]);
    s.selectTarget('location','mourning-line','map');
    assert.deepEqual(courses,['mourning-line']);
});

test('course priming hands one hull to the drive, respects Data Saver and releases abandoned bytes',async t=>{
    const {fetchModelBytes}=await import('../../src/game/modelDelivery.js');
    const r=Object.create(SpaceRenderer.prototype),calls=[];
    t.mock.timers.enable({apis:['setTimeout']});
    const connection={saveData:true};
    const previous=Object.getOwnPropertyDescriptor(navigator,'connection');
    Object.defineProperty(navigator,'connection',{configurable:true,value:connection});
    t.after(()=>previous?Object.defineProperty(navigator,'connection',previous):delete navigator.connection);
    t.mock.method(globalThis,'fetch',async (url,options)=>{
        calls.push({url,priority:options.priority});
        return new Response(new Uint8Array([1,2,3]));
    });
    const nav=LOCATIONS['mourning-line'];
    assert.equal(r.primeChartCourse(nav),undefined);
    connection.saveData=false;
    const primed=r.primeChartCourse(nav);
    assert.equal(r.primeChartCourse(nav),primed);
    assert.equal(r.primeChartCourse(LOCATIONS.cairn),undefined,'no second transfer while the first one runs');
    assert.equal(calls.length,1);
    assert.match(calls[0].url,/battleship-wreck/);
    assert.equal(calls[0].priority,'low');
    assert.equal(await fetchModelBytes(calls[0].url),await primed);
    assert.equal(calls.length,1);
    const returning=r.primeChartCourse(LOCATIONS['keelward--helios-verge-point']);
    assert.equal(r.primeChartCourse(LOCATIONS.cairn),returning);
    await returning;
    assert.match(calls[1].url,/cairn\.glb/,'the return passage primes its exit port before the wreck field');
    t.mock.timers.tick(15001);
    await fetchModelBytes(calls[1].url);
    assert.equal(calls.length,3,'abandoned bytes are no longer pinned');
});

test('a manually flown passage warms only on a locked intercept and leaves arming to the pilot',t=>{
    const s=session(),player=s.save.player,calls=[];
    s.arena=undefined;
    const gate=LOCATIONS['keelward--helios-verge-point'];
    const link={saveData:false};
    const previous=Object.getOwnPropertyDescriptor(navigator,'connection');
    Object.defineProperty(navigator,'connection',{configurable:true,value:link});
    t.after(()=>previous?Object.defineProperty(navigator,'connection',previous):delete navigator.connection);
    s.renderer.prepareGateArrival=(point,id)=>calls.push([point.id,id]);
    player.systemId=gate.systemId;
    player.currentTargetId=player.navTargetId=gate.id;
    s.save.world.plannedDestinationId='helix';
    const at=distance=>player.position=[gate.position[0]-distance,gate.position[1],gate.position[2]];
    const check=()=>s.updateAssetWarmup(true);
    at(4500);player.velocity=[180,0,0];check();
    at(2300);player.velocity=[-180,0,0];check();
    player.velocity=[180,160,0];check();
    player.velocity=[180,0,0];player.currentTargetId=null;check();
    player.currentTargetId=gate.id;link.saveData=true;check();
    assert.deepEqual(calls,[]);
    link.saveData=false;check();check();
    assert.deepEqual(calls,[[gate.id,'helix']]);
    assert.ok(!s.galaxyJump && !s.armedJumpPointId);
});

test('the automatic gate coast does not preload a distant port, but a drive loads it immediately',()=>{
    const s=session(),player=s.save.player,rooms=[];
    s.arena=undefined;
    player.systemId='pale-ring';
    player.dockedAt=undefined;
    player.position=[...LOCATIONS['pale-verge-point'].position];
    player.navTargetId='nacre';
    s.autopilot=true;
    s.galaxyJump={emerging:{}};
    s.hyperdriveDestination=()=>LOCATIONS.nacre;
    s.ui.predictLocationAssets=id=>rooms.push(id);
    s.updateAssetWarmup(true);
    assert.deepEqual(rooms,['shepherd']);
    s.galaxyJump=undefined;
    s.autopilot=false;
    s.updateAssetWarmup(true);
    assert.deepEqual(rooms,['shepherd']);
    s.autopilot=true;
    s.updateAssetWarmup(true);
    assert.deepEqual(rooms,['shepherd','nacre']);
});
