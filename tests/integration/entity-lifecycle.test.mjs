import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
registerHooks({ resolve(s, c, next) {
    return next(s === 'three' ? new URL('../../vendor/three.module.min.js', import.meta.url).href : s, c);
} });
const THREE = await import('three');
const { SpaceRenderer } = await import(process.env.RENDER_MODULE || '../../src/game/render.js');
const { LaserFx } = await import('../../src/game/laserFx.js');
function renderer() {
    const r = Object.create(SpaceRenderer.prototype);
    Object.assign(r, {
        dynamicRoot: new THREE.Group(), shipMeshes: new Map(), projectileMeshes: new Map(), pickupMeshes: new Map(),
        shipSyncRevision: 0, projectileSyncRevision: 0, pickupSyncRevision: 0,
        shipMeshCount: 0, projectileMeshCount: 0, pickupMeshCount: 0,
        glbShipModels: new Map(), glbShipLoading: new Map(),
        tmpPrevPos: new THREE.Vector3(), forward: new THREE.Vector3(), tmpQuaternion: new THREE.Quaternion(),
        radialTexture: () => { const t = new THREE.Texture(); t.userData.shared = true; return t; },
        createShipMesh: e => { const m = new THREE.Group(); m.userData.variant = e.variant; return m; },
    });
    return r;
}
const store = { pos: new Float32Array(12), prevPos: new Float32Array(12), vel: new Float32Array(12) };
test('equal-count ship replacement removes old mesh and remains stable', () => {
    const r = renderer();
    const ship = id => ({ id, variant: 'test-hull', position: [0,0,0], rotation: [0,0,0,1], hull: 10, maxHull: 10 });
    r.syncShips([ship('a')]); const old = r.shipMeshes.get('a');
    r.syncShips([ship('b')]);
    assert.deepEqual([...r.shipMeshes.keys()], ['b']); assert.equal(old.parent, null);
    const current = r.shipMeshes.get('b'); r.syncShips([ship('b')]); assert.equal(r.shipMeshes.get('b'), current);
    r.syncShips([]); assert.equal(r.dynamicRoot.children.length, 0);
});
test('a system crossing releases the old ships once without scheduling departure effects', () => {
    const r = renderer(), disposed = [];
    Object.assign(r, {scene:new THREE.Scene(), effects:[], frigateBatches:[{}],
        disposeGlbShip:mesh => disposed.push(['glb', mesh.name]),
        disposeObject:mesh => disposed.push(['proxy', mesh.name]),
        spawnShipArrival:() => assert.fail('the old system cannot draw a departure')});
    for (const [id, glb] of [['freighter', true], ['escort', false]]) {
        const mesh = new THREE.Group();
        mesh.name = id;
        Object.assign(mesh.userData, {glb, presented:true, departureColor:0xffffff});
        r.dynamicRoot.add(mesh);
        r.shipMeshes.set(id, mesh);
    }
    r.clearSystemShips();
    r.clearSystemShips();
    assert.deepEqual(disposed, [['glb','freighter'],['proxy','escort']]);
    assert.equal(r.dynamicRoot.children.length + r.shipMeshes.size + r.effects.length + r.frigateBatches.length, 0);
});
test('equal-count projectile replacement pools the old slot visual for reuse', () => {
    const r = renderer();
    r.syncProjectiles([{ slot: 0, kind: 'pdc', faction: 'player' }], store);
    const old = r.projectileMeshes.get(0); let disposed = 0; old.geometry.addEventListener('dispose', () => disposed++);
    r.syncProjectiles([{ slot: 1, kind: 'pdc', faction: 'player' }], store);
    assert.deepEqual([...r.projectileMeshes.keys()], [1]); assert.equal(disposed, 0); assert.equal(old.parent, null);
    assert.equal(r.projectilePools.get('pdc|player||')?.includes(old),true,'the retired mesh remains available in its matching pool');
    const replacement=r.projectileMeshes.get(1);
    r.syncProjectiles([], store);
    r.syncProjectiles([{ slot: 2, kind: 'pdc', faction: 'player' }], store);
    assert.equal(r.projectileMeshes.get(2),replacement,'a retired mesh is reused when a matching visual is needed');
    assert.equal(disposed,0);
});
test('recycled projectile slots refresh kind and faction but reuse matching visuals', () => {
    const r = renderer(); const sync = (kind, faction) => r.syncProjectiles([{ slot: 0, kind, faction }], store);
    sync('pdc', 'player'); const old = r.projectileMeshes.get(0);
    sync('pdc', 'pirate'); assert.notEqual(r.projectileMeshes.get(0), old);
    assert.equal(r.projectileMeshes.get(0).material.color.getHex(), 0xff8a5b);
    sync('ripper', 'pirate'); const current = r.projectileMeshes.get(0);
    assert.equal(current.geometry.type, 'CapsuleGeometry'); sync('ripper', 'pirate'); assert.equal(r.projectileMeshes.get(0), current);
});
test('pickup replacement updates target identity, source geometry and live slots', () => {
    const r = renderer(); const sync = (id, source, slot = 0) => r.syncPickups([{ id, source, slot }], store);
    sync('a', 'mining'); const old = r.pickupMeshes.get(0);
    sync('b', 'mining'); assert.equal(r.pickupMeshes.get(0), old); assert.equal(old.userData.targetId, 'b');
    sync('c', 'salvage'); assert.equal(r.pickupMeshes.get(0).children[0].geometry.type, 'BoxGeometry');
    sync('d', 'salvage', 1); assert.deepEqual([...r.pickupMeshes.keys()], [1]);
    r.syncPickups([], store); assert.equal(r.dynamicRoot.children.length, 0);
});
test('new beam, PDC and muzzle effects survive their first slow render, then expire', () => {
    const r = renderer();
    Object.assign(r, {scene:new THREE.Scene(),effects:[],jumpPointVisuals:[],instanceRoots:new Map(),locationMeshes:new Map(),updateHyperdriveFx:()=>{}});
    const start=new THREE.Vector3(),end=new THREE.Vector3(0,0,-30);
    r.showCombatBeam('test',start,end,0xffffff);
    r.showPdcTracer(start,end,0xffffff);
    const flash=new THREE.Sprite(new THREE.SpriteMaterial());r.scene.add(flash);
    r.effects.push({object:flash,life:.04,maxLife:.04,muzzle:true});
    r.pendingWorldVisualDt=.1;r.updateWorldVisuals();
    assert.equal(r.combatBeams.get('test').visible,true);
    assert.equal(r.pdcTracers[0].visible,true);
    assert.equal(r.effects.length,1);assert.equal(flash.parent,r.scene);
    r.pendingWorldVisualDt=.1;r.updateWorldVisuals();
    assert.equal(r.combatBeams.get('test').visible,false);
    assert.equal(r.pdcTracers[0].visible,false);
    assert.equal(r.effects.length,0);
});
test('clearing a reused scene preserves the LaserFx expiry list for later combat',()=>{
    const r=renderer();Object.assign(r,{scene:new THREE.Scene(),effects:[]});
    const fx=r.laserFx=new LaserFx(r.scene,r.effects);
    fx.flashMaterial=()=>new THREE.SpriteMaterial();
    const list=r.effects;
    for(let scene=0;scene<3;scene++){
        fx.muzzleFlash(1,2,3,0xffffff);
        assert.equal(r.effects.length,1);
        r.clearEffects();assert.equal(r.effects,list);assert.equal(fx.effects,r.effects);assert.equal(r.scene.children.length,0);
        fx.muzzleFlash(4,5,6,0xffffff);const flash=r.effects[0].object;
        r.updateEffects(.1);r.updateEffects(.1);
        assert.equal(r.effects.length,0);assert.equal(flash.parent,null);
    }
});
test('rock and wreck hits share masked dust and fade from their own opacity',()=>{
    const r=renderer();
    Object.assign(r,{scene:new THREE.Scene(),effects:[]});
    const fx=r.laserFx=new LaserFx(r.scene,r.effects);
    fx.rockImpact([0,0,1],[0,0,0]);
    fx.salvageImpact([0,0,1],[0,0,0]);
    const [chip,dust,soot]=r.effects.map(e=>e.points.material);
    assert.equal(dust.map,soot.map);
    assert.notEqual(chip.map,dust.map);
    let disposed=0;
    for(const map of [chip.map,dust.map]){
        const {data,width,height}=map.image;
        const alpha=(x,y)=>data[(y*width+x)*4+3];
        assert.ok(alpha(width/2,height/2)>0);
        for(const x of [0,width-1])for(const y of [0,height-1])assert.equal(alpha(x,y),0);
        map.addEventListener('dispose',()=>disposed++);
    }
    r.updateEffects(0);
    r.updateEffects(.4);
    assert.equal(dust.opacity,.2);
    assert.ok(soot.opacity>0&&soot.opacity<.32);
    r.updateEffects(1);
    assert.equal(disposed,0);
    fx.dispose();
    assert.equal(disposed,2);
});
test('only expired weapon effects lend their buffers to the next volley',()=>{
    const r=renderer();
    Object.assign(r,{scene:new THREE.Scene(),effects:[]});
    const fx=r.laserFx=new LaserFx(r.scene,r.effects);
    fx.flashMaterial=()=>new THREE.SpriteMaterial();
    const hit=(x,tint)=>fx.weaponImpact({kind:'ion',position:[x,0,-12],normal:[0,0,1],shielded:true,heavy:true,tint});
    hit(1,0x55ccff);
    const first=r.effects.map(e=>e.object);
    assert.equal(first.length,4,'flash, sparks, ring and ion arc');
    let disposed=0;
    for (const mesh of first) {
        mesh.material.addEventListener('dispose',()=>disposed++);
        if (!mesh.isSprite) mesh.geometry.addEventListener('dispose',()=>disposed++);
    }
    hit(2,0x55ccff);
    const second=r.effects.slice(4).map(e=>e.object);
    for (let i=0;i<4;i++) {
        assert.notEqual(first[i].material,second[i].material);
        if (!first[i].isSprite) assert.notEqual(first[i].geometry,second[i].geometry);
    }
    r.updateEffects(.01);
    r.updateEffects(.05);
    assert.ok(first[0].material.opacity<1);
    assert.equal(first[1].material.uniforms.time.value,.05);
    r.updateEffects(2);
    assert.equal(r.effects.length,0);
    assert.equal(r.scene.children.length,0);
    assert.equal(disposed,0);
    hit(3,0x55ccff);
    for (const [i,{object}] of r.effects.entries()) {
        assert.equal(object.material,first[i].material);
        assert.equal(object.position.x,3);
        assert.ok(object.id>second.at(-1).id,'transparent draw order follows the new impact');
        if (object.isSprite) assert.equal(object.material.opacity,1);
        else {
            assert.equal(object.geometry,first[i].geometry);
            assert.equal(Math.abs(object.material.uniforms.time.value),0);
            if (object.geometry.attributes.dir) assert.equal(object.geometry.attributes.dir.version,1);
        }
    }
    r.clearEffects();
    hit(4,0xff7755);
    assert.equal(r.effects[1].object.material.uniforms.cool.value.getHex(),0xff7755);
    assert.notEqual(r.effects[0].object.material,first[0].material);
    r.clearEffects();
    fx.dispose();
    assert.equal(disposed,7,'all four materials and three private geometries released');
});
test('salvage breakup uses temporary instanced solid fragments and shared resources',()=>{
    const r=renderer();Object.assign(r,{scene:new THREE.Scene(),effects:[]});const fx=r.laserFx=new LaserFx(r.scene,r.effects);
    fx.salvageRelease([2,3,4],{x:0,y:0,z:-1},2);assert.equal(r.effects.length,1);
    const fragment=r.effects[0].object;assert.ok(fragment.isInstancedMesh);assert.equal(fragment.count,9);
    fragment.geometry.computeBoundingBox();assert.ok(fragment.geometry.boundingBox.getSize(new THREE.Vector3()).y>0,'metal pieces have thickness');
    const matrix=new THREE.Matrix4();fragment.getMatrixAt(0,matrix);const before=new THREE.Vector3().setFromMatrixPosition(matrix);
    r.updateEffects(.01);r.updateEffects(.25);fragment.getMatrixAt(0,matrix);const after=new THREE.Vector3().setFromMatrixPosition(matrix);assert.ok(after.distanceTo(before)>0);assert.ok(after.z>0,'fragments leave the impact face');
    let disposed=0;fragment.geometry.addEventListener('dispose',()=>disposed++);r.updateEffects(1.3);assert.equal(r.effects.length,0);assert.equal(fragment.parent,null);assert.equal(disposed,0,'shared mesh remains usable');
    fx.dispose();assert.equal(disposed,1);
});
test('retiring a hit hull can remove its scorch while other effects are expiring',()=>{
    const r=renderer(),hull=new THREE.Group(),scorch=new THREE.Group();
    hull.userData.scorches=true;hull.add(scorch);
    const survivor={object:new THREE.Group(),life:1,maxLife:1,presented:true};
    const mark={object:scorch,life:1,maxLife:1,presented:true,dispose:()=>scorch.removeFromParent()};
    const retiring={object:hull,hullId:'hit',life:0,maxLife:1,presented:true,dispose:()=>r.disposeGlbShip(hull)};
    Object.assign(r,{scene:new THREE.Scene(),effects:[survivor,mark,retiring]});
    r.updateEffects(.1);
    assert.deepEqual(r.effects,[survivor]);
    assert.equal(survivor.life,.9);
    assert.equal(scorch.parent,null);
});

test('Arena restarts recycle live projectiles and pickups without growing either store', async () => {
    const {session} = await import('../helpers/session.mjs');
    const s = session();
    Object.assign(s, {
        pdcAssignments:new Map(), hyperdriveInterceptIds:new Set(),
        setupArena(){}, recallPdcDrones(){}, hasDeployedPdcDrones:()=>false, abandonMiningDrones(){},
    });
    s.ui.hideDock=s.ui.showHud=s.renderer.setCockpitVisible=s.audio.setStationMode=()=>{};
    for (let attempt=0;attempt<50;attempt++) {
        for(let i=0;i<32;i++)s.projectiles.push({slot:s.projStore.alloc()});
        for(let i=0;i<4;i++)s.pickups.push({slot:s.pickupStore.alloc()});
        s.restartArena();
        assert.equal(s.projectiles.length+s.pickups.length,0);
        assert.equal(s.projStore.nextSlot,32);
        assert.equal(s.pickupStore.nextSlot,4);
        assert.equal(s.projStore.freeSlots.length,32);
        assert.equal(s.pickupStore.freeSlots.length,4);
    }
});
