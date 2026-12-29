import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DriftWeather } from '../../src/game/multiplayer/driftWeather.js';

const at = [-149994, 21496, 142758];
const camera = (x = 300, y = 80, z = 500) => {
    const c = new THREE.PerspectiveCamera(74, 2, .08, 2e6);
    c.position.set(at[0] + x, at[1] + y, at[2] + z);
    c.updateMatrixWorld();
    return c;
};
const event = (kind, extra = {}) => ({ kind, position: at, radius: kind === 'storm' ? 1450 : 900, endsAt: 100, ...extra });
const alarm = { site: 'carrier', position: at, radius: 900, startsAt: 480 };
function play(weather, activity, warning, view, time, seconds, remaining = 500) {
    for (let t = 0; t <= seconds + 1e-9; t += 1 / 30) weather.update(activity, warning, view, time + t, remaining - t);
    return time + seconds;
}
// A wall 300 out along +X.
const wall = (from, to) => { const d = to.x - from.x; return d > 300 ? 300 / d : undefined; };
const drawn = stage => Object.keys(stage.parts).filter(key => stage.group.visible && stage.parts[key].visible);

test('Only the three kinds of weather are drawn, and each fades out when it ends', () => {
    const scene = new THREE.Scene(), weather = new DriftWeather(scene), view = camera();
    let time = play(weather, undefined, undefined, view, 0, .2);
    for (const kind of ['reactor', 'distress']) time = play(weather, { kind, site: 'east', endsAt: 1, position: at }, undefined, view, time + .03, .5);
    assert.equal(drawn(weather.event).length + drawn(weather.alarm).length, 0);
    for (const kind of ['storm', 'sweep', 'radiation']) {
        time = play(weather, event(kind), undefined, view, time + .03, 4);
        assert.equal(weather.event.kind, kind);
        assert.ok(drawn(weather.event).length >= 2 && drawn(weather.event).length <= 5);
        assert.ok(weather.event.uniforms.uPower.value > .95);
        time = play(weather, undefined, undefined, view, time + .03, 2);
        assert.equal(drawn(weather.event).length, 0);
    }
    weather.dispose();
});

test('Every uniform stays finite and steady flight allocates no new buffers', () => {
    const weather = new DriftWeather(new THREE.Scene()), view = camera(0, 0, 0);
    weather.trace = wall;
    const held = weather.event.uniforms.uReach.value[4];
    let time = 0;
    for (const kind of ['storm', 'sweep', 'radiation']) time = play(weather, event(kind), kind === 'sweep' ? alarm : undefined, view, time + 3, 3);
    const check = (value, name) => {
        if (typeof value === 'number') assert.ok(Number.isFinite(value), name);
        else if (value?.isTexture) return;
        else for (const part of value.toArray?.() ?? value) check(part, name);
    };
    for (const stage of [weather.event, weather.alarm]) for (const key in stage.parts)
        for (const [name, { value }] of Object.entries(stage.parts[key].material.uniforms)) check(value, name);
    assert.equal(weather.event.uniforms.uReach.value[4], held);
    weather.dispose();
});

test('Cover is measured from the source, during the warning, and passes to the burst', () => {
    const weather = new DriftWeather(new THREE.Scene()), view = camera();
    weather.trace = wall;
    play(weather, undefined, alarm, view, 0, 8);
    const map = weather.alarm.shade, texel = (x, y) => map.data[y * 64 + x];
    // The octahedral map has +X on its right edge, -X on its left.
    assert.ok(Math.abs(texel(62, 31) / 253 - 1 / 3) < .03, 'the wall is found at 300 of 900');
    assert.equal(texel(1, 31), 255);
    let calls = 0;
    weather.trace = (a, b) => { calls++; return wall(a, b); };
    play(weather, event('radiation'), undefined, view, 8.03, 1);
    assert.equal(weather.event.shade, map);
    assert.equal(weather.event.uniforms.uShade.value, map.texture);
    assert.equal(calls, 0, 'the burst reuses the finished map');
    assert.ok(weather.event.uniforms.uFront.value < 900, 'the wind is still on its way out');
    play(weather, event('radiation'), undefined, view, 9.06, 2);
    assert.ok(weather.event.uniforms.uFront.value > 900);
    weather.dispose();
});

test('Two pilots see the fan on the same bearing whenever they arrive', () => {
    const early = new DriftWeather(new THREE.Scene()), late = new DriftWeather(new THREE.Scene());
    play(early, event('sweep'), undefined, camera(), 0, 10);
    play(late, event('sweep'), undefined, camera(900, 0, 0), 8, 2);
    assert.ok(Math.abs(early.event.uniforms.uPhase.value - late.event.uniforms.uPhase.value) < 1e-6);
    early.dispose(); late.dispose();
});

test('The first frame shows a running event at full strength', () => {
    const weather = new DriftWeather(new THREE.Scene());
    weather.update(event('radiation'), undefined, camera(), 40, 500);
    assert.equal(weather.event.uniforms.uPower.value, 1);
    assert.ok(weather.event.uniforms.uFront.value > 900);
    weather.dispose();
});

test('Lightning keeps clear of the cockpit and repeats with the clock', () => {
    const run = view => {
        const weather = new DriftWeather(new THREE.Scene()), seen = [], a = new THREE.Vector3(), b = new THREE.Vector3(), near = new THREE.Vector3();
        weather.calm = false;
        const eye = view.position.clone().sub(new THREE.Vector3(...at));
        for (let t = 0; t < 120; t += .05) {
            weather.update(event('storm'), undefined, view, t, 500);
            const { uFrom, uTo, uLit } = weather.event.uniforms;
            for (let i = 0; i < 3; i++) if (uLit.value[i] > 0) {
                new THREE.Line3(a.copy(uFrom.value[i]), b.copy(uTo.value[i])).closestPointToPoint(eye, true, near);
                assert.ok(near.distanceTo(eye) > 260);
                seen.push(uTo.value[i].x);
            }
        }
        weather.dispose();
        return seen;
    };
    const first = run(camera());
    assert.ok(first.length > 100);
    assert.deepEqual(first, run(camera()));
});

test('Weather never intercepts picking and dispose releases everything once', () => {
    const scene = new THREE.Scene(), weather = new DriftWeather(scene), freed = [], owned = new Set();
    play(weather, event('sweep'), alarm, camera(), 0, 2);
    assert.equal(new THREE.Raycaster(new THREE.Vector3(...at), new THREE.Vector3(0, 0, 1)).intersectObject(scene, true).length, 0);
    for (const stage of [weather.event, weather.alarm]) owned.add(stage.shade.texture);
    scene.traverse(o => { if (o.isMesh) owned.add(o.geometry).add(o.material); });
    for (const resource of owned) resource.addEventListener('dispose', () => freed.push(resource));
    weather.dispose();
    weather.dispose();
    weather.update(event('storm'), undefined, camera(), 9, 400);
    assert.equal(scene.children.length, 0);
    assert.equal(freed.length, owned.size);
});
