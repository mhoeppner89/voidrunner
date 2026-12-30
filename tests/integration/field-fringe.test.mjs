import test from 'node:test';
import assert from 'node:assert/strict';
import {Frustum, Matrix4, PerspectiveCamera, Quaternion, Vector3} from '../../vendor/three.module.min.js';
import {LOCATIONS, SHIPS, locationIdsForSystem, locationInstanceRadius} from '../../src/game/data.js';
import {BASE_OUTFIT_ITEMS} from '../../src/game/outfitting.js';
import {FIELD_FRINGE, fieldLanes} from '../../src/game/fieldLanes.js';
import {FringeView, fieldFringe} from '../../src/game/fieldFringe.js';
import {fieldWorld} from '../helpers/field-world.mjs';

const FIELDS = ['mourning-line', 'shardbelt', 'coppercut:crucible', 'keelworks:outer-ice-belt', 'kestrel-gap:kestrel-belt'];
const vec = p => new Vector3(...p);
const centre = id => vec(LOCATIONS[id].position);
const depth = (id, piece) => centre(id).distanceTo(vec(piece.position)) - LOCATIONS[id].radius;
function career(id, at) {
    const s = fieldWorld();
    s.arena = undefined;
    s.careerFields = true;
    s.save.player.systemId = LOCATIONS[id].systemId;
    s.save.player.position = (at ?? centre(id)).toArray();
    s.activeInstanceId = id;
    return s;
}

test('a two-minute burn with the standard speed booster cannot skip the exposed crossing', () => {
    const top = Math.max(...Object.values(SHIPS).map(hull => hull.afterburnSpeed || 0));
    const boosted = top * BASE_OUTFIT_ITEMS['engine-mk2'].effects.speedMultiplier;
    assert.ok(boosted > 0 && FIELD_FRINGE >= 120 * boosted);
    for (const id of FIELDS) {
        const depths = fieldFringe(id).map(piece => depth(id, piece));
        assert.ok(Math.max(...depths) > FIELD_FRINGE - 1500, id + ' has an empty outer edge');
        for (let i=0; i<5; i++) assert.ok(depths.some(d => d>=i*FIELD_FRINGE/5 && d<(i+1)*FIELD_FRINGE/5), id);
    }
});

test('every outskirt surrounds its field and leaves the core and the clearance edge alone', () => {
    for (const id of FIELDS) {
        const pieces = fieldFringe(id), sides = new Set();
        assert.equal(new Set(pieces.map(p => p.id)).size, pieces.length, id);
        for (const piece of pieces) {
            const d = depth(id, piece);
            assert.ok(d - piece.reach > 330, piece.id + ' reaches into the core');
            assert.ok(d + piece.reach < FIELD_FRINGE - 300, piece.id + ' crosses the clearance edge');
            const p = vec(piece.position).sub(centre(id));
            sides.add([p.x > 0, p.y > 0, p.z > 0].join());
        }
        assert.equal(sides.size, 8, id + ' has a bare side');
    }
    assert.equal(fieldFringe('pale-rings').length, 0);
});

test('cover thins out with distance, apart from a few large hiding places', () => {
    for (const id of FIELDS) {
        const {radius} = LOCATIONS[id], pieces = fieldFringe(id);
        const density = (a, b) => pieces.filter(p => depth(id, p) >= a && depth(id, p) < b).length / ((radius + b) ** 3 - (radius + a) ** 3);
        const step = FIELD_FRINGE / 3;
        const inner = density(0, step), middle = density(step, step*2), outer = density(step*2, FIELD_FRINGE);
        assert.ok(inner > middle * 1.7 && middle > outer * 1.7, `${id}: ${[inner, middle, outer].map(n => (n * 1e10).toFixed(2))}`);
        const refuges = new Set(pieces.filter(p => p.refuge !== undefined).map(p => p.refuge));
        assert.ok(refuges.size >= 6 && refuges.size <= 10, id + ' has ' + refuges.size + ' refuges');
    }
});

test('the marked lanes stay open to clear space and onward to every port', () => {
    for (const id of FIELDS) {
        const s = career(id), edge = LOCATIONS[id].radius + FIELD_FRINGE;
        const solids = s.fringeObstacles(id);
        const open = (a, b, width, label) => {
            const way = b.clone().sub(a), lengthSq = way.lengthSq();
            for (const o of solids) {
                const p = new Vector3(o.x, o.y, o.z), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(way) / lengthSq));
                assert.ok(p.distanceTo(a.clone().addScaledVector(way, t)) > o.maxReach + width, `${label} blocked by ${o.id}`);
            }
        };
        const ports = locationIdsForSystem(LOCATIONS[id].systemId).filter(port => port !== id);
        for (const lane of fieldLanes(id)) {
            const from = vec(lane.position);
            open(from, from.clone().addScaledVector(vec(lane.axis), edge * 2), 500, lane.id);
            for (const along of [0, lane.length]) for (const port of ports)
                open(from.clone().addScaledVector(vec(lane.axis), along), centre(port), 200, lane.id + ' > ' + port);
        }
        for (const port of ports) open(centre(id), centre(port), 500, id + ' > ' + port);
    }
});

test('neighbouring places keep their own collision zones and room to manoeuvre', () => {
    for (const id of FIELDS) for (const port of locationIdsForSystem(LOCATIONS[id].systemId)) {
        if (port === id) continue;
        const keep = locationInstanceRadius(port) + (LOCATIONS[port].kind === 'station' ? 1500 : 300);
        for (const piece of fieldFringe(id))
            assert.ok(vec(piece.position).distanceTo(centre(port)) > keep + piece.reach, `${piece.id} crowds ${port}`);
    }
});

test('the visible debris is solid, blocks sight and can be flown past', () => {
    for (const id of FIELDS) {
        const big = fieldFringe(id).filter(p => p.refuge !== undefined && p.kind !== 'girder' && p.kind !== 'engine').sort((a, b) => b.reach - a.reach)[0];
        const at = vec(big.position), side = new Vector3(0, 1, 0).cross(at.clone().sub(centre(id)).normalize()).normalize();
        const s = career(id, at.clone().addScaledVector(side, 2000));
        s.obstacleGrid = undefined;
        // A shallow offset avoids a seam through the exact middle of a plate.
        let blocked = 0;
        for (const axis of [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)])
            if (s.lineBlocked(at.clone().addScaledVector(axis, 1600).addScalar(4), at.clone().addScaledVector(axis, -1600).addScalar(4))) blocked++;
        assert.ok(blocked >= 2, big.id);
        assert.equal(s.entryPositionClear(at, s.activeFieldObstacles(), 20, false), false, big.id);
        assert.ok(s.launchRailObstacles().some(o => o.id === big.id && o.fringe));
    }
});

test('only career flights index it, after the field and in stable order', () => {
    for (const id of FIELDS) {
        const s = career(id), all = s.activeFieldObstacles(id, undefined, false, true);
        const first = all.findIndex(o => o.fringe);
        assert.equal(all.filter(o => o.fringe).length, fieldFringe(id).length);
        s.careerFields = false;
        const plain = s.activeFieldObstacles(id, undefined, false, true);
        assert.equal(plain.some(o => o.fringe), false);
        assert.ok(first > 0);
        s.careerFields = true;
        // The NPC route grid must not span the whole envelope.
        assert.equal(s.activeFieldObstacles(id, undefined, true).some(o => o.fringe), false);
        const lead = plain.slice(0, 40).map(o => o.id);
        assert.deepEqual(all.slice(0, 40).map(o => o.id), lead);
        s.ensureObstacleGrid();
        const before = s.gridObstacleList.map(o => o.id), solid = s.gridObstacleList.find(o => o.fringe);
        s.save.world.time += 1;
        s.ensureObstacleGrid();
        assert.deepEqual(s.gridObstacleList.map(o => o.id), before);
        assert.equal(s.gridObstacleList.find(o => o.fringe), solid, id + ' rebuilt its outskirts');
        assert.notEqual(career(id).fringeObstacles(id)[0], solid, 'query stamps must stay with their session');
    }
});

test('a ship arriving by hand meets the same solids from open space or a neighbouring port', () => {
    for (const id of FIELDS) {
        const big = fieldFringe(id).filter(p => p.refuge !== undefined && !p.kind || p.kind === 'shell').sort((a, b) => b.reach - a.reach)[0]
            ?? fieldFringe(id).toSorted((a, b) => b.reach - a.reach)[0];
        const at = vec(big.position), out = at.clone().sub(centre(id)).normalize(), edge = LOCATIONS[id].radius + FIELD_FRINGE;
        const s = career(id, centre(id).addScaledVector(out, edge + 9000));
        s.activeInstanceId = undefined;
        s.ensureObstacleGrid();
        assert.equal(s.gridObstacleList.some(o => o.fringe), false, id + ' loads from too far away');
        // Close by, the whole outskirts are there well before the first piece.
        s.save.player.position = centre(id).addScaledVector(out, edge + 2500).toArray();
        s.ensureObstacleGrid();
        assert.equal(s.gridObstacleList.filter(o => o.fringe).length, fieldFringe(id).length);
        const contacts = [], tips = o => o.id === big.id && contacts.push(o);
        s.forEachHullObstacle(at.clone().addScaledVector(out, big.reach), 900, 12, tips);
        assert.equal(contacts.length, 1, big.id);
        const blocked = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)].filter(axis =>
            s.lineBlocked(at.clone().addScaledVector(axis, 1600).addScalar(4), at.clone().addScaledVector(axis, -1600).addScalar(4)));
        assert.ok(blocked.length >= 1, big.id);
        // Nothing out here drifts, so later refreshes keep the same grid.
        const grid = s.obstacleGrid;
        s.save.world.time += 5;
        s.ensureObstacleGrid();
        assert.equal(s.obstacleGrid, grid, id + ' rebuilds in open space');
        assert.equal(s.activeFieldObstacles(undefined, undefined, true).some(o => o.fringe), false, 'the NPC route grid stays local');
        // Hovering at the threshold must not swap grids back and forth.
        s.save.player.position = centre(id).addScaledVector(out, edge + 3500).toArray();
        s.ensureObstacleGrid();
        assert.equal(s.obstacleGrid, grid);
        // A running drive passes without them; dropping out brings them back.
        s.autopilot = true;
        s.hyperdriveFx = 'active';
        s.ensureObstacleGrid();
        assert.equal(s.gridObstacleList.some(o => o.fringe), false);
        s.autopilot = false;
        s.save.player.position = at.clone().addScaledVector(out, big.reach + 500).toArray();
        s.ensureObstacleGrid();
        assert.ok(s.gridObstacleList.some(o => o.id === big.id));
        assert.ok(s.activeFieldObstacles().some(o => o.id === big.id), 'spawn checks see it');
    }
    const s = career('mourning-line', centre('cairn').add(new Vector3(0, 700, 0)));
    s.activeInstanceId = 'cairn';
    s.ensureObstacleGrid();
    assert.equal(s.gridObstacleList.filter(o => o.fringe).length, fieldFringe('mourning-line').length);
    s.careerFields = false;
    s.ensureObstacleGrid();
    assert.equal(s.gridObstacleList.some(o => o.fringe), false);
});

test('avoidance queries only widen near the outskirts', () => {
    const s = career('shardbelt');
    s.ensureObstacleGrid();
    const inside = s.fieldGridDrift.maxReach;
    s.save.player.position = centre('shardbelt').add(new Vector3(0, 5000, 0)).toArray();
    s.save.world.time += 1;
    s.ensureObstacleGrid();
    assert.ok(inside < 250);
    assert.ok(s.fieldGridDrift.maxReach >= Math.max(...s.fringeObstacles('shardbelt').map(o => o.radius)));
});

test('the drawn surface is the collision surface and grows from a single pixel', () => {
    const camera = new PerspectiveCamera(74, 16 / 9, .1, 2e6), matrix = new Matrix4(), world = new Vector3(), scale = new Vector3(), turn = new Quaternion();
    for (const id of FIELDS) {
        const view = new FringeView(id), pieces = fieldFringe(id), target = vec(pieces[0].position);
        const pose = distance => {
            camera.position.copy(target).add(new Vector3(0, 0, distance));
            camera.lookAt(target);
            camera.updateMatrixWorld();
            view.update(camera.position, new Frustum().setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), 600);
        };
        const drawn = () => {
            for (const {mesh, entries, shown} of view.batches) for (let i = 0; i < mesh.count; i++) if (entries[shown[i]] === pieces[0]) {
                mesh.getMatrixAt(i, matrix);
                matrix.decompose(world, turn, scale);
                return {at: world.clone().add(view.centre), scale: scale.clone()};
            }
        };
        pose(1500);
        const near = drawn(), full = vec(pieces[0].scale).multiplyScalar(pieces[0].kind ? 1 : pieces[0].radius);
        assert.ok(near.at.distanceTo(target) < .05);
        assert.ok(near.scale.distanceTo(full) < full.length() * .001);
        let last = 1;
        for (let distance = 30000; distance < 90000; distance += 250) {
            pose(distance);
            const share = view.root.visible ? (drawn()?.scale.length() ?? 0) / full.length() : 0;
            assert.ok(last - share < .06, `${id} pops at ${distance}`);
            last = share;
        }
        assert.equal(view.root.visible, false);
        assert.ok(view.batches.length <= 12, id + ' uses ' + view.batches.length + ' draws');
    }
});

test('old rim drops and lane mouths remain clear points', () => {
    for (const id of FIELDS) {
        const s = career(id);
        for (const lane of fieldLanes(id)) for (const at of [vec(lane.position), ...lane.marks.map(mark => vec(mark.position))])
            assert.ok(s.fringeObstacles(id).every(o => Math.hypot(o.x - at.x, o.y - at.y, o.z - at.z) > o.maxReach + 500), lane.id);
        for (const port of locationIdsForSystem(LOCATIONS[id].systemId)) {
            if (port === id) continue;
            const way = centre(port).sub(centre(id)).normalize();
            for (const d of [LOCATIONS[id].radius + 40, LOCATIONS[id].radius + FIELD_FRINGE + 40]) {
                const at = centre(id).addScaledVector(way, d);
                assert.ok(s.fringeObstacles(id).every(o => Math.hypot(o.x - at.x, o.y - at.y, o.z - at.z) > o.maxReach + 120), id + ' > ' + port);
            }
        }
    }
});
