import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addStationActivity, updateStationActivity} from '../../src/game/stationActivity.js';
import {addStationWorksites, MAX_RIGS} from '../../src/game/stationWorksites.js';
import {STATION_WORKSITES} from '../../src/game/stationWorksites.generated.js';
import {STATION_DOCKS} from '../../src/game/stationDocks.js';
import {STATION_TEMPLATES} from '../../src/game/stationTemplates.js';

const layouts = [...Object.keys(STATION_DOCKS), ...Object.keys(STATION_TEMPLATES)];
function works(id, metres = STATION_WORKSITES[id].metres) {
    const station = new THREE.Group();
    station.scale.setScalar(metres);
    return {station, works: addStationWorksites(station, id, 0)};
}
const dispose = station => station.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });

test('every flight station has working machinery on its own hull', () => {
    for (const id of layouts) {
        const plan = STATION_WORKSITES[id];
        assert.ok(plan, id);
        const kinds = new Set(plan.sites.map(s => s[0]));
        // The small shipyards are open trusses. Their few decks are lanes.
        const small = plan.metres < 3, least = small ? 1 : 3;
        assert.ok(small || kinds.has('patch') || kinds.has('yard') || kinds.has('loader'), `${id}: no crew at work`);
        assert.ok(plan.sites.filter(s => s[0] !== 'mast').length >= least, `${id}: ${[...kinds]}`);
    }
});

test('the works stay within a small phone budget and never upload geometry in flight', () => {
    for (const id of layouts) {
        const {station, works: w} = works(id);
        assert.ok(w.clusters.length <= 3, id);
        let draws = 0, triangles = 0, coarse = 0;
        w.root.traverse(o => { if (o.isMesh) { draws++; triangles += o.geometry.index.count / 3; } });
        for (const c of w.clusters) {
            assert.ok(c.rigs <= MAX_RIGS, `${id}: ${c.rigs} rigs`);
            coarse += c.coarse / 3;
        }
        assert.ok(draws <= 6, `${id}: ${draws} draws`);
        assert.ok(triangles < 47000 && coarse < 17000, `${id}: ${triangles} / ${coarse} triangles`);
        const versions = w.clusters.map(c => Object.values(c.mesh.geometry.attributes).map(a => a.version));
        for (let t = 0; t < 5; t += .5) for (const c of w.clusters) c.animate(t);
        assert.deepEqual(w.clusters.map(c => Object.values(c.mesh.geometry.attributes).map(a => a.version)), versions);
        dispose(station);
    }
});

test('distance shortens the draw and stops the work cycle', () => {
    const {station, works: w} = works('helix'), [c] = w.clusters, camera = new THREE.PerspectiveCamera(55, 1.8, .1, 1e5);
    station.updateMatrixWorld(true);
    const look = metres => {
        // Out along +Z from the front of the whole batch.
        const {max, min} = c.mesh.geometry.boundingBox;
        camera.position.set((min.x + max.x) / 2, (min.y + max.y) / 2, max.z).applyMatrix4(station.matrixWorld);
        camera.position.z += metres;
        camera.updateMatrixWorld();
        w.time++;
        c.mesh.onBeforeRender(null, null, camera);
        return c.mesh.geometry.drawRange.count;
    };
    assert.equal(look(50), c.count);
    assert.equal(look(650), c.medium);
    assert.equal(look(1800), c.coarse);
    assert.equal(c.time, w.time);
    assert.equal(look(6000), 0);
    assert.notEqual(c.time, w.time, 'an invisible yard costs nothing');
    // The station film draws the same model at about a fiftieth of the size.
    station.scale.setScalar(.18); station.updateMatrixWorld(true);
    camera.position.fromArray(c.sites[0].position).multiplyScalar(w.unit).applyMatrix4(station.matrixWorld); camera.updateMatrixWorld();
    c.mesh.onBeforeRender(null, null, camera);
    assert.equal(c.mesh.geometry.drawRange.count, c.count);
    // At 200 m a phone already leaves out fittings that a desktop shows.
    station.scale.setScalar(8.36); station.updateMatrixWorld(true);
    const phone = {domElement: {height: 414}, getRenderTarget: () => null};
    look(250);
    assert.equal(c.mesh.geometry.drawRange.count, c.count);
    c.mesh.onBeforeRender(phone, null, camera);
    assert.equal(c.mesh.geometry.drawRange.count, c.medium);
    dispose(station);
});

// Read back what the vertex shader draws, one box per rigid part.
function rigBounds(cluster) {
    const {position, work} = cluster.mesh.geometry.attributes, boxes = Array.from({length: cluster.rigs}, () => new THREE.Box3());
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) boxes[work.getX(i)].expandByPoint(p.fromBufferAttribute(position, i));
    return boxes;
}
const only = (kind, run) => {
    // One machine on its own, in metres, from a real entry of its size.
    const seen = new Set();
    for (const id of layouts) for (const site of STATION_WORKSITES[id]?.sites ?? []) {
        const key = site.slice(5, 8).join();
        if (site[0] !== kind || seen.has(key)) continue;
        seen.add(key);
        STATION_WORKSITES['test-site'] = {metres: 1, sites: [[kind, 0, 0, 0, 0, ...site.slice(5)]], pools: []};
        try {
            const {station, works: w} = works('test-site', 1);
            run(w.clusters[0], site.slice(5, 8), key);
            dispose(station);
        } finally { delete STATION_WORKSITES['test-site']; }
    }
    assert.ok(seen.size, `no ${kind} fitted anywhere`);
};
const pose = (c, i) => new THREE.Vector4().fromArray(c.pose, i * 4);
const placed = (c, boxes, i, q = new THREE.Quaternion()) => {
    const {x, y, z, w} = pose(c, i);
    return boxes[i].clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.fromArray(c.heading, i * 4), new THREE.Vector3(w, w, w)));
};
const overlap = (a, b, slack = .02) => a.min.x < b.max.x - slack && b.min.x < a.max.x - slack && a.min.y < b.max.y - slack
    && b.min.y < a.max.y - slack && a.min.z < b.max.z - slack && b.min.z < a.max.z - slack;

for (const [kind, seconds, speed] of [['yard', 280, 6], ['loader', 60, 9], ['patch', 160, 7], ['plant', 20, 1]]) {
    test(`${kind}: parts move smoothly and stay inside the fitted footprint`, () => only(kind, (c, [length, width, height], key) => {
        const boxes = rigBounds(c), limit = new THREE.Box3();
        if (kind === 'patch') limit.set(new THREE.Vector3(-length / 2 - .5, -width / 2 - .5, -.1), new THREE.Vector3(length / 2 + .5, width / 2 + .5, height));
        else limit.set(new THREE.Vector3(-length / 2 - 1, -.01, -width / 2 - 1), new THREE.Vector3(length / 2 + 1, height + .1, width / 2 + 1));
        assert.ok(limit.containsBox(boxes[0]), `${key}: fixed parts ${JSON.stringify(boxes[0])}`);
        const last = [], step = 1 / 20;
        for (let t = 0; t < seconds; t += step) {
            c.animate(t);
            for (let i = 1; i < c.rigs; i++) {
                const now = pose(c, i);
                assert.ok(Object.values(now).every(Number.isFinite));
                // Sparks are born at the arc. Everything else has inertia.
                const spark = boxes[i].getSize(new THREE.Vector3()).length() < 1;
                if (spark) continue;
                // The next box comes out of a lock the last one went into.
                const inside = kind === 'loader' && last[i] && Math.min(Math.abs(now.x), Math.abs(last[i].x)) > length / 2 - 4.9;
                if (last[i] && !inside) assert.ok(Math.hypot(now.x - last[i].x, now.y - last[i].y, now.z - last[i].z) / step < speed * 2.6,
                    `${key}: part ${i} jumps at ${t.toFixed(2)} s`);
                last[i] = now;
                assert.ok(limit.containsBox(placed(c, boxes, i)), `${key}: part ${i} leaves the site at ${t.toFixed(2)} s ${JSON.stringify(placed(c, boxes, i))}`);
            }
        }
    }));
}

test('crane loads and freight boxes never pass through one another', () => {
    only('yard', (c, size, key) => {
        const boxes = rigBounds(c);
        for (let t = 0; t < 280; t += .1) {
            c.animate(t);
            const loads = [];
            for (let i = 4; i < c.rigs; i++) loads.push(placed(c, boxes, i));
            loads.forEach((a, i) => loads.slice(i + 1).forEach(b => assert.ok(!overlap(a, b), `${key}: loads meet at ${t.toFixed(1)} s`)));
        }
    });
    only('loader', (c, size, key) => {
        const boxes = rigBounds(c);
        for (let t = 0; t < 60; t += .1) {
            c.animate(t);
            for (let i = 1; i + 2 < c.rigs + 1; i += 3)
                // The locks hide a store of boxes. Only the open track counts.
                assert.ok(Math.max(Math.abs(pose(c, i + 1).x), Math.abs(pose(c, i + 2).x)) > size[0] / 2 - 4.9
                    || !overlap(placed(c, boxes, i + 1), placed(c, boxes, i + 2)), `${key}: two boxes on one bed at ${t.toFixed(1)} s`);
        }
    });
});

test('the hauling and welding drones keep clear of each other', () => only('patch', (c, size, key) => {
    const boxes = rigBounds(c);
    for (let t = 0; t < 160; t += .05) {
        c.animate(t);
        assert.ok(!overlap(placed(c, boxes, 4), placed(c, boxes, 5)), `${key}: drones collide at ${t.toFixed(2)} s`);
        for (let i = 1; i <= 3; i++) assert.ok(!overlap(placed(c, boxes, i), placed(c, boxes, 5), .1), `${key}: the welder meets plate ${i} at ${t.toFixed(2)} s`);
    }
}));

test('station activity drives the works from the shared clock', () => {
    const station = new THREE.Group();
    station.scale.setScalar(8.36);
    const activity = addStationActivity(station, 'helix');
    updateStationActivity(activity, 12.5);
    assert.equal(activity.works.time, 12.5);
    dispose(station);
});
