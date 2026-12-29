import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BAY_PLATE, BAY_SOLIDS, BAY_TRAVEL, DriftArt, GATE_APERTURE, HIT_RADIUS, SLIP_APERTURE } from '../../src/game/multiplayer/driftArt.js';
import { MODELS, driftModel } from '../../src/game/multiplayer/driftArtModels.js';
import { GATE_RADIUS } from '../../src/game/multiplayer/blackBox.js';

const eye = new THREE.Vector3(0, 40, 200);
const item = (kind, state = 'idle', extra = {}) => ({ id: kind, kind, state, position: [0, 0, 0], ...extra });
function play(art, objects, from, to, step = 1 / 30) {
    for (let t = from; t <= to + 1e-9; t += step) art.update(objects, eye, t);
}
// Every drawn vertex of the solid batches, in world space.
function* vertices(art, only) {
    const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
    for (const mesh of art.root.children) {
        if (!mesh.isInstancedMesh || !mesh.visible || mesh.material !== art.material || only && !only.test(mesh.name)) continue;
        const { position } = mesh.geometry.attributes;
        for (let i = 0; i < mesh.count; i++) {
            matrix.fromArray(mesh.instanceMatrix.array, i * 16);
            for (let v = 0; v < position.count; v++) yield point.fromBufferAttribute(position, v).applyMatrix4(matrix);
        }
    }
}
const instances = (art, name) => {
    const mesh = art.root.getObjectByName(name);
    return mesh?.visible ? mesh.count : 0;
};

test('Drift hardware fills its hit sphere without reaching past it', () => {
    for (const [kind, radius] of Object.entries(HIT_RADIUS)) {
        const art = new DriftArt(new THREE.Scene());
        play(art, [item(kind)], 0, 1);
        let reach = 0;
        for (const p of vertices(art)) reach = Math.max(reach, p.length());
        assert.ok(reach > radius * .9 && reach < radius * 1.04, `${kind} reaches ${reach.toFixed(1)} of ${radius}`);
        art.dispose();
    }
});

test('No solid enters the gate or slip opening at any stage, from either side', () => {
    assert.equal(GATE_APERTURE, GATE_RADIUS);
    for (const [kind, radius] of [['gate', GATE_APERTURE], ['slip', SLIP_APERTURE]]) {
        const axis = new THREE.Vector3(.4, -.2, -.89).normalize(), art = new DriftArt(new THREE.Scene());
        let time = 0;
        for (const [state, progress] of [['idle', 0], ['working', .3], ['working', .8], ['open', 1], ['closed', 0]]) {
            for (let i = 0; i < 24; i++) {
                art.update([item(kind, state, { progress, axis: axis.toArray() })], eye, time += .12);
                if (i % 8) continue;
                let closest = Infinity;
                for (const p of vertices(art)) closest = Math.min(closest, Math.sqrt(p.lengthSq() - p.dot(axis) ** 2));
                assert.ok(closest > radius + .5, `${kind} ${state} leaves ${closest.toFixed(1)}`);
            }
        }
        art.dispose();
    }
});

test('The hidden bay is drawn inside the boxes the host collides with', () => {
    const axis = new THREE.Vector3(.4, -.2, -.89).normalize(), side = new THREE.Vector3(0, 1, 0).cross(axis).normalize().applyAxisAngle(axis, .7);
    const frame = new THREE.Matrix4().makeBasis(side, axis.clone().cross(side), axis), anchor = [900, -40, 300];
    const inverse = frame.clone().setPosition(...anchor).invert();
    const inside = (p, { low, high }, shift = 0) => p.x >= low[0] + shift - .05 && p.x <= high[0] + shift + .05
        && p.y >= low[1] - .05 && p.y <= high[1] + .05 && p.z >= low[2] - .05 && p.z <= high[2] + .05;
    const art = new DriftArt(new THREE.Scene());
    let time = 0;
    for (const [state, progress] of [['idle', 0], ['working', .001], ['working', .37], ['working', .99], ['open', 1]]) {
        // One frame is enough: moving cover never lags behind the host.
        art.update([item('bay', state, { progress, position: anchor, axis: axis.toArray(), side: side.toArray() })], eye, time += .1);
        for (const p of vertices(art, /plate/)) assert.ok(inside(p.applyMatrix4(inverse), BAY_PLATE, progress * BAY_TRAVEL), `plate ${p.toArray()} at ${progress}`);
    }
    for (const p of vertices(art, /shell|jam/)) {
        assert.ok(p.distanceTo(new THREE.Vector3(...anchor)) < 130);
        p.applyMatrix4(inverse);
        assert.ok(BAY_SOLIDS.some(box => inside(p, box)), 'stray fitting at ' + p.toArray().map(v => v.toFixed(1)));
    }
    // Shut, the plate and the jam leave no gap. Open, the way in is clear.
    assert.ok(BAY_PLATE.low[0] <= -60 && BAY_PLATE.high[0] >= BAY_SOLIDS[5].low[0]);
    assert.ok(BAY_PLATE.low[0] + BAY_TRAVEL >= BAY_SOLIDS[5].low[0]);
    art.dispose();
});

test('A sentry swings to its bearing and a burnt or emptied find goes dark', () => {
    const art = new DriftArt(new THREE.Scene()), bearing = new THREE.Vector3(1, .3, 0).normalize();
    const facing = () => new THREE.Vector3(0, 0, 1).applyQuaternion(art.views.get('sentry').base);
    play(art, [item('sentry', 'idle', { axis: [0, 0, 1] })], 0, .2);
    art.update([item('sentry', 'working', { axis: bearing.toArray() })], eye, .23);
    assert.ok(facing().dot(bearing) < .9, 'the turn is visible');
    play(art, [item('sentry', 'working', { axis: bearing.toArray() })], .26, 1.4);
    assert.ok(facing().dot(bearing) > .999);
    assert.equal(instances(art, 'sentry ring'), 1);
    play(art, [item('sentry', 'open')], 1.5, 5);
    assert.ok(facing().dot(bearing) > .999, 'a wreck keeps its last bearing');
    assert.deepEqual(['body', 'ring', 'husk', 'hoop'].map(name => instances(art, 'sentry ' + name)), [0, 0, 1, 1]);
    for (const kind of ['sentry', 'pod', 'wreckage']) {
        play(art, [item(kind, 'open')], 6, 10);
        assert.equal(art.views.get(kind).live, 0);
        assert.equal(art.views.get(kind).power, 0);
    }
    art.dispose();
});

test('A fresh view shows the current state and later changes are animated', () => {
    const art = new DriftArt(new THREE.Scene());
    // Two jaws are already gone when the pilot arrives.
    play(art, [item('pallet', 'working', { progress: .5 })], 10, 10.6);
    assert.equal(instances(art, 'pallet clamp'), 2);
    // The third is thrown clear and burns out.
    art.update([item('pallet', 'working', { progress: .75 })], eye, 10.65);
    assert.equal(instances(art, 'pallet clamp'), 2);
    play(art, [item('pallet', 'working', { progress: .75 })], 10.7, 13.6);
    assert.equal(instances(art, 'pallet clamp'), 1);
    play(art, [item('pallet', 'open')], 13.7, 17);
    assert.equal(instances(art, 'pallet clamp'), 0);
    assert.equal(instances(art, 'pallet crate'), 4);
    art.dispose();
    const late = new DriftArt(new THREE.Scene());
    play(late, [item('vault', 'open')], 90, 90.2);
    assert.equal(late.views.get('vault').open, 1);
    late.dispose();
});

test('Batches grow, stay finite, reuse their buffers and empty after a removal', () => {
    const art = new DriftArt(new THREE.Scene()), objects = [];
    for (const kind of Object.keys(MODELS)) for (let i = 0; i < 9; i++)
        objects.push({ id: kind + i, kind, state: ['idle', 'working', 'open', 'closed'][i % 4], progress: i / 9, position: [i * 300, 0, 0], ...(i % 2 ? { axis: [0, i % 3 ? 1 : -1, 0] } : {}) });
    play(art, objects, 0, 1.5);
    const buffers = art.root.children.map(m => m.isInstancedMesh ? m.instanceMatrix.array : m.geometry.attributes.place.array);
    play(art, objects, 1.6, 3);
    art.root.children.forEach((m, i) => {
        const data = m.isInstancedMesh ? m.instanceMatrix.array : m.geometry.attributes.place.array;
        assert.equal(data, buffers[i], m.name + ' reallocated in steady flight');
        assert.ok(data.every(Number.isFinite), m.name);
    });
    assert.equal(instances(art, 'pallet sled'), 9);
    const parts = Object.values(MODELS).reduce((sum, m) => sum + Object.keys(m.parts).length + Object.keys(m.fields ?? {}).length, 0);
    assert.ok(art.root.children.length <= parts + 1, 'one draw per part plus the lamps');
    play(art, objects.filter(o => o.kind !== 'pallet'), 3.1, 3.7);
    assert.equal(instances(art, 'pallet sled'), 0);
    assert.equal(art.views.size, objects.length - 9);
    play(art, [], 3.8, 4.4);
    assert.ok(art.root.children.every(m => !m.visible));
    art.dispose();
});

test('Hardware never intercepts target picking and an unknown kind is ignored', () => {
    const scene = new THREE.Scene(), art = new DriftArt(scene);
    play(art, [item('freighter'), item('mystery')], 0, 1);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 300), new THREE.Vector3(0, 0, -1));
    assert.equal(ray.intersectObject(scene, true).length, 0);
    assert.equal(art.views.size, 1);
    art.dispose();
});

test('Dispose releases every buffer once and leaves the cached models usable', () => {
    const scene = new THREE.Scene(), art = new DriftArt(scene), freed = [];
    play(art, Object.keys(MODELS).map(kind => item(kind, 'open', { axis: [0, 0, 1] })), 0, 1);
    const owned = new Set([art.material, art.field, art.skins, art.flares.material]);
    art.root.traverse(m => { if (m.geometry) owned.add(m.geometry); });
    for (const resource of owned) resource.addEventListener('dispose', () => freed.push(resource));
    art.dispose();
    art.dispose();
    assert.equal(scene.children.length, 0);
    assert.equal(freed.length, owned.size);
    art.update([item('tug')], eye, 2);
    const next = new DriftArt(scene);
    play(next, [item('tug')], 0, .1);
    assert.equal(next.root.getObjectByName('tug hull').geometry.attributes.position.array, driftModel('tug').solids.hull.position);
    next.dispose();
});

test('Preparation holds the hardware back until its models exist', async () => {
    const art = new DriftArt(new THREE.Scene()), ready = art.prepare(null, ['tug']);
    art.update([item('tug')], eye, 0);
    assert.equal(art.views.size, 0);
    assert.equal(await ready, true);
    art.update([item('tug')], eye, .1);
    assert.equal(art.views.size, 1);
    const cancelled = art.prepare(null);
    art.dispose();
    assert.equal(await cancelled, false);
});

test('Models still in preparation wait their turn after the time limit', async () => {
    const art = new DriftArt(new THREE.Scene()), ready = art.prepare(null, ['tug', 'bay']);
    art.prepareUntil = 0;
    art.kind('tug');
    art.update([item('tug'), item('bay')], eye, 0);
    assert.deepEqual([...art.views.keys()], ['tug']);
    await ready;
    art.update([item('tug'), item('bay')], eye, .1);
    assert.equal(art.views.size, 2);
    art.dispose();
});
