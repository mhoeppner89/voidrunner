import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { LARKSPUR } from '../../src/game/larkspurArt.js';
import { LARKSPUR_SOLIDS } from '../../src/game/larkspurShape.js';
import { DriftArt } from '../../src/game/multiplayer/driftArt.js';
import { Forge } from '../../src/game/multiplayer/driftArtKit.js';
import { driftModel } from '../../src/game/multiplayer/driftArtModels.js';

const eye = new THREE.Vector3(0, 40, 500), matrix = new THREE.Matrix4();
const item = (state, progress = 0) => ({ id: 'larkspur', kind: 'larkspur', state, progress, position: [0, 0, 0], axis: [0, 0, 1], side: [1, 0, 0] });
function settle(state, progress) {
    const art = new DriftArt(new THREE.Scene(), { larkspur: LARKSPUR });
    for (let t = 0; t <= 2; t += .1) art.update([item(state, progress)], eye, t);
    return art;
}
// Every drawn triangle, where the flight puts it.
function* triangles(art) {
    const points = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (const mesh of art.root.children) if (mesh.isInstancedMesh && mesh.visible) for (let i = 0; i < mesh.count; i++) {
        matrix.fromArray(mesh.instanceMatrix.array, i * 16);
        const { position } = mesh.geometry.attributes;
        for (let v = 0; v < position.count; v += 3) {
            points.forEach((p, k) => p.fromBufferAttribute(position, v + k).applyMatrix4(matrix));
            yield { name: mesh.name.replace('larkspur ', ''), points, solid: mesh.material === art.material };
        }
    }
}
const inside = (p, { low, high }, edge) => p.x >= low[0] - edge && p.x <= high[0] + edge && p.y >= low[1] - edge && p.y <= high[1] + edge && p.z >= low[2] - edge && p.z <= high[2] + edge;

test('The Larkspur keeps its size, its axes and a clear bore in every state', () => {
    assert.equal(LARKSPUR.exact, true);
    assert.equal(LARKSPUR.scale, 1);
    assert.ok(!LARKSPUR.wander && !LARKSPUR.spin && !LARKSPUR.list);
    const bore = new THREE.Box3(new THREE.Vector3(-55.99, -39.99, -400), new THREE.Vector3(55.99, 39.99, 400));
    for (const state of ['idle', 'working', 'open', 'closed']) {
        const art = settle(state, .5), bounds = new THREE.Box3();
        for (const { name, points } of triangles(art)) {
            assert.ok(!bore.intersectsTriangle({ a: points[0], b: points[1], c: points[2] }), `${name} enters the bore at ${points[0].toArray()}`);
            for (const p of points) bounds.expandByPoint(p);
        }
        for (const [k, half] of [['x', 250], ['y', 200], ['z', 130]]) {
            assert.ok(bounds.min[k] >= -half && bounds.max[k] <= half, `${state} ${k} ${bounds.min[k]} to ${bounds.max[k]}`);
        }
        assert.ok(bounds.max.x - bounds.min.x > 470 && bounds.max.y - bounds.min.y > 370);
        art.dispose();
    }
});

test('The solids cover the station, hug it and leave the bore and the cradle open', () => {
    assert.ok(LARKSPUR_SOLIDS.length <= 110);
    const drawn = [], middle = new THREE.Vector3(), art = settle('idle');
    for (const { name, points, solid } of triangles(art)) {
        if (!solid || name === 'rigging' || name === 'aerial') continue;
        middle.copy(points[0]).add(points[1]).add(points[2]).divideScalar(3);
        for (const p of [...points, middle]) {
            assert.ok(LARKSPUR_SOLIDS.some(box => inside(p, box, 2.5)), `${name} is not solid at ${p.toArray().map(Math.round)}`);
            drawn.push(p.clone());
        }
    }
    art.dispose();
    for (const box of LARKSPUR_SOLIDS) {
        assert.ok(box.low.every((v, k) => Number.isFinite(v) && box.high[k] - v >= 4), JSON.stringify(box));
        assert.ok(box.low[0] >= 56 || box.high[0] <= -56 || box.low[1] >= 40 || box.high[1] <= -40, 'a solid blocks the bore');
        // Each face has metal behind it, so nothing invisible hangs in open space.
        const at = drawn.filter(p => inside(p, box, 1));
        for (const [k, key] of ['x', 'y', 'z'].entries()) {
            let low = Infinity, high = -Infinity;
            for (const p of at) { low = Math.min(low, p[key]); high = Math.max(high, p[key]); }
            assert.ok(low - box.low[k] < 9 && box.high[k] - high < 9, `${JSON.stringify(box)} is loose on ${key}`);
        }
    }
    // The boat is gone. Its cradle can be entered from ahead.
    const cradle = { low: [98, -108, 22], high: [130, -70, 130] };
    assert.ok(!drawn.some(p => inside(p, cradle, 0)));
    assert.ok(!LARKSPUR_SOLIDS.some(({ low, high }) => low.every((v, k) => v < cradle.high[k] && high[k] > cradle.low[k])));
});

test('Sleeping cells burn a faint amber and the restored bus turns everything cyan-white', () => {
    const idle = settle('idle'), working = settle('working', .5), open = settle('open', 1);
    const view = art => art.views.get('larkspur'), shown = (art, name) => art.root.getObjectByName('larkspur ' + name).visible;
    const light = art => { const { tint } = art.flares.mesh.geometry.attributes; let sum = 0; for (let i = 0; i < art.flares.mesh.geometry.instanceCount * 4; i++) if (i % 4 < 3) sum += tint.array[i]; return sum; };
    assert.equal(view(idle).power, 0);
    assert.ok(view(idle).live > .2 && view(idle).live < .5);
    assert.ok(view(idle).ink.r > view(idle).ink.b * 5 && view(open).ink.b > view(open).ink.r);
    assert.deepEqual([idle, working, open].map(art => [shown(art, 'wash'), shown(art, 'focus')]), [[false, false], [true, false], [true, true]]);
    assert.ok(light(open) > light(idle) * 6, `${light(idle)} to ${light(open)}`);
    for (const art of [idle, working, open]) art.dispose();
});

test('The station stays inside its phone budget', () => {
    const { solids, fields } = driftModel('larkspur', LARKSPUR), all = Object.values(solids);
    assert.ok(all.length + Object.keys(fields).length <= 9);
    assert.ok(all.reduce((sum, m) => sum + m.count / 3, 0) <= 42000);
    assert.ok(all.reduce((sum, m) => sum + m.flares.length, 0) <= 60);
});

test('Building pauses often enough for a phone frame and yields the same model', () => {
    const { solids } = driftModel('larkspur', LARKSPUR);
    for (const [name, [draw, cell]] of Object.entries(LARKSPUR.parts)) {
        const forge = new Forge('larkspur' + name, cell), drawing = draw(forge);
        // Triangles between two pauses stand in for time, which varies by machine.
        let drawn = 0;
        const pause = () => {
            const count = forge.position.length / 9;
            assert.ok(count - drawn <= 1900, `${name} draws ${count - drawn} triangles without a pause`);
            drawn = count;
        };
        if (drawing?.next) while (!drawing.next().done) pause();
        pause();
        const steps = forge.bakeSteps();
        let pauses = 0, step;
        while (!(step = steps.next()).done) pauses++;
        assert.ok(pauses >= drawn * 3 / 768 * 2, `${name} bakes in ${pauses} steps`);
        for (const key of ['position', 'normal', 'color', 'skin', 'lamp']) assert.deepEqual(step.value[key], solids[name][key], `${name} ${key}`);
        assert.deepEqual(step.value.flares, solids[name].flares);
    }
});
