import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
    ShipDamageFx, DAMAGE_POOL, DRIVE_CRIPPLE_WEAR, KIND, driveStutter, driveWearLevel, trailDensity,
    emissionRates, hullDamageStage, recordDamageSite, ringRanges,
} from '../../src/game/shipDamageFx.js';

test('hull damage stages start below 65, 40 and 20 percent hull', () => {
    assert.deepEqual([1, .66, .64, .41, .39, .21, .19, 0].map(hullDamageStage), [0, 0, 1, 1, 2, 2, 3, 3]);
    assert.equal(hullDamageStage(NaN), 0);
});

test('drive wear shows from 30 percent of the cripple threshold and peaks at it', () => {
    assert.equal(driveWearLevel(0), 0);
    assert.equal(driveWearLevel(DRIVE_CRIPPLE_WEAR * .3), 0);
    assert.ok(Math.abs(driveWearLevel(DRIVE_CRIPPLE_WEAR * .65) - .5) < 1e-9);
    assert.equal(driveWearLevel(DRIVE_CRIPPLE_WEAR), 1);
    assert.equal(driveWearLevel(0, true), 1);
});

test('emission grows with stage, nozzle sparks start at 60 percent wear, phones emit half', () => {
    const none = emissionRates(0, 0);
    assert.equal(Object.values(none).reduce((a, b) => a + b, 0), 0);
    assert.ok(emissionRates(1, 0).light > 0 && emissionRates(1, 0).dark === 0);
    assert.ok(emissionRates(2, 0).dark > 0 && emissionRates(2, 0).arc > 0 && emissionRates(2, 0).fire === 0);
    assert.ok(emissionRates(3, 0).fire > 0 && emissionRates(3, 0).dark > 0);
    assert.equal(emissionRates(0, driveWearLevel(DRIVE_CRIPPLE_WEAR * .59)).nozzleSpark, 0);
    assert.ok(emissionRates(0, driveWearLevel(DRIVE_CRIPPLE_WEAR * .7)).nozzleSpark > 0);
    assert.equal(emissionRates(3, 1, {phone:true}).dark, emissionRates(3, 1).dark / 2);
    // A crippled drive hands over to the persistent leak.
    assert.equal(emissionRates(0, 1, {crippled:true}).puff, 0);
});

test('drive stutter stays within range and drops out more often with wear', () => {
    const drops = level => { let n = 0; for (let i = 0; i < 4000; i++) { const s = driveStutter(level, i / 120); assert.ok(s > 0 && s <= 1); if (s < .2) n++; } return n; };
    assert.equal(driveStutter(0, 3), 1);
    assert.ok(drops(1) > drops(.3) && drops(.3) >= 0);
});

test('fast ships emit denser smoke, capped at two and a half times', () => {
    assert.equal(trailDensity(0), 1);
    assert.equal(trailDensity(45), 1);
    assert.equal(trailDensity(90), 2);
    assert.equal(trailDensity(400), 2.5);
});

test('ring ranges cover wrapped and overflowing writes', () => {
    assert.deepEqual(ringRanges(10, 0, 64), []);
    assert.deepEqual(ringRanges(10, 5, 64), [[10, 5]]);
    assert.deepEqual(ringRanges(60, 8, 64), [[60, 4], [0, 4]]);
    assert.deepEqual(ringRanges(3, 90, 64), [[0, 64]]);
});

const fighter = () => {
    const mesh = new THREE.Group();
    const flare = new THREE.Object3D(); flare.position.set(0, 0, 6); mesh.add(flare);
    mesh.userData.engineFlares = [flare];
    mesh.visible = true;
    return mesh;
};
const camera = () => { const c = new THREE.PerspectiveCamera(60, 1.6, .1, 5000); c.position.set(0, 0, 80); c.lookAt(0, 0, 0); return c; };

test('the pool uses its device cap and uploads only what a frame wrote', () => {
    const scene = new THREE.Scene(), fx = new ShipDamageFx(scene, {phone:true});
    assert.equal(fx.capacity, DAMAGE_POOL.phone);
    assert.equal(new ShipDamageFx(scene).capacity, DAMAGE_POOL.desktop);
    fx.begin(1 / 30, camera());
    const v = new THREE.Vector3();
    for (let i = 0; i < 5; i++) fx.emit(KIND.dark, v, v);
    fx.end();
    assert.equal(fx.geometry.instanceCount, 5);
    assert.deepEqual(fx.birth.updateRanges, [{start:0, count:20}]);
    fx.begin(1 / 30, camera());
    fx.end();
    assert.deepEqual(fx.birth.updateRanges, [{start:0, count:20}], 'a skipped draw retains its pending upload');
    fx.begin(1 / 30, camera());
    fx.emit(KIND.light, v, v);
    fx.end();
    assert.deepEqual(fx.birth.updateRanges, [{start:0, count:24}]);
    for (const {attribute} of fx.uploads) attribute.clearUpdateRanges();
    fx.begin(1 / 30, camera());
    for (let i = 0; i < fx.capacity - 4; i++) fx.emit(KIND.dark, v, v);
    fx.end();
    assert.deepEqual(fx.birth.updateRanges, [{start:24, count:(fx.capacity-6)*4}, {start:0,count:8}]);
    assert.equal(fx.geometry.instanceCount, fx.capacity);
    fx.begin(5, camera());
    fx.emit(KIND.light, v, v);
    fx.end();
    assert.equal(fx.geometry.instanceCount, 3, 'slots beyond the ring head expired');
    fx.clear();
    assert.equal(fx.head, 0);
    assert.ok(fx.birth.array.every((value, i) => i % 4 !== 3 || value < -1e5));
});

test('hit sites keep the newest three in local space', () => {
    const mesh = fighter();
    mesh.position.set(100, 0, 0);
    for (let i = 0; i < 5; i++) recordDamageSite(mesh, [100 + i, 2, 0], [0, 1, 0]);
    const sites = mesh.userData.damageSites;
    assert.equal(sites.length, 3);
    assert.deepEqual(sites.map(s => Math.round(s.position.x)).sort(), [0, 3, 4]);
    assert.ok(sites.every(s => Math.abs(s.position.y - 2) < 1e-9));
});

test('a damaged fighter trails smoke and a failing drive blows out once', () => {
    const scene = new THREE.Scene(), fx = new ShipDamageFx(scene), mesh = fighter(), cam = camera();
    const ship = {hull:30, maxHull:100, velocity:[0, 0, -80], driveWear:DRIVE_CRIPPLE_WEAR * .8, crippled:false};
    let blowouts = 0;
    for (let frame = 0; frame < 60; frame++) {
        if (frame === 40) ship.crippled = true;
        fx.begin(1 / 30, cam);
        mesh.position.z -= 80 / 30;
        if (fx.syncShip(mesh, ship, 1)) blowouts++;
        fx.end();
    }
    assert.equal(blowouts, 1);
    const kinds = new Set();
    for (let i = 0; i < fx.head; i++) kinds.add(fx.kind.array[i * 2]);
    for (const kind of [KIND.dark, KIND.puff, KIND.spark, KIND.fire]) assert.ok(kinds.has(kind), `kind ${kind}`);
    // The trail spreads along the flight path instead of clumping per frame.
    const zs = new Set();
    for (let i = 0; i < fx.head; i++) zs.add(Math.round(fx.birth.array[i * 4 + 2]));
    assert.ok(zs.size > 30);
});

test('a restored crippled drive, a far ship and a hidden ship emit nothing new', () => {
    const scene = new THREE.Scene(), fx = new ShipDamageFx(scene), cam = camera();
    const restored = fighter();
    fx.begin(1 / 30, cam);
    assert.equal(fx.syncShip(restored, {hull:100, maxHull:100, crippled:true}, 1), false);
    const far = fighter(); far.position.set(0, 0, -3000);
    fx.syncShip(far, {hull:5, maxHull:100}, 1);
    const hidden = fighter(); hidden.visible = false;
    fx.syncShip(hidden, {hull:5, maxHull:100}, 1);
    const clouded = fighter();
    fx.syncShip(clouded, {hull:5, maxHull:100}, .01);
    assert.equal(fx.written, 0);
    fx.end();
});
