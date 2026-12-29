import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from '../../vendor/three.module.min.js';
import { segmentMeshHit, invalidateMeshQueryCache, visitRayTriangleRanges } from '../../src/game/meshQueries.js';
import { CRUISER_COLLISION_TRIANGLES } from '../../src/game/cruiserCollisionData.js';
import { segmentCruiserHullHit } from '../../src/game/cruiserCombat.js';
import { indexObstacleCells, visitObstacleCells } from '../../src/game/obstacleQueries.js';
import { GameSession } from '../../src/game/game.js';

test('cruiser batteries keep the nearest hull hit from either side while skipping distant faces', () => {
    const points = CRUISER_COLLISION_TRIANGLES, indices = new Uint16Array(points.length/3);
    for (let i=0;i<indices.length;i++) indices[i]=i;
    const ship = {position:[0,0,0], rotation:[0,0,0,1]};
    const a=new THREE.Vector3(), b=a.clone(), c=a.clone(), contact=a.clone();
    let tested=0, total=0;
    for (const z of [-500,-420,-200,0,200,300,480]) for (const side of [-1,1]) {
        const start=new THREE.Vector3(side*250,0,z), end=new THREE.Vector3(-side*250,0,z);
        const ray=new THREE.Ray(start,new THREE.Vector3(-side,0,0));
        let nearest=Infinity;
        for(let i=0;i<points.length;i+=9) {
            if(ray.intersectTriangle(a.fromArray(points,i),b.fromArray(points,i+3),c.fromArray(points,i+6),false,contact))
                nearest=Math.min(nearest,start.distanceTo(contact));
        }
        const hit=segmentCruiserHullHit(start,end,ship);
        if(nearest>500) assert.equal(hit,undefined);
        else assert.ok(Math.abs(hit*500-nearest)<1e-8);
        visitRayTriangleRanges(points,indices,ray,500,(first,last)=>{tested+=last-first;});
        total+=indices.length;
    }
    assert.ok(tested<total/3, `visited ${tested} of ${total} indices`);
});

function fixture() {
    // Many separated triangles on z=0, arranged in authored order.
    const meshVerts = new Float32Array(3 * 3 * 120);
    const meshIndices = new Uint16Array(3 * 120);
    for (let i = 0; i < 120; i++) {
        const x = i * 10;
        meshVerts.set([x - 1, -1, 0, x + 1, -1, 0, x, 1, 0], i * 9);
        meshIndices.set([i * 3, i * 3 + 1, i * 3 + 2], i * 3);
    }
    return { id: 'triangles', x: 0, y: 0, z: 0, losRadius: 2000, radius: 2000,
        box: { qx: 0, qy: 0, qz: 0, qw: 1 }, meshVerts, meshIndices };
}

test('entry clearance skips distant boxes and keeps the rotated corners of a wreck', () => {
    const session = Object.create(GameSession.prototype);
    let transforms = 0;
    class CountedPoint extends THREE.Vector3 {
        applyQuaternion(q) { transforms++; return super.applyQuaternion(q); }
    }
    session.tmpEntryLocal = new CountedPoint();
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 4);
    const box = { hx: 90, hy: 90, hz: 1, qx: rotation.x, qy: rotation.y, qz: rotation.z, qw: rotation.w };
    const plates = Array.from({ length: 128 }, (_, i) => ({ x: 1000 + i * 20, y: 0, z: 0, box }));
    plates.push({ x: 0, y: 0, z: 0, box });
    // This corner extends farther along world X than the largest local half-extent.
    const corner = new THREE.Vector3(89, -89, 0).applyQuaternion(rotation);
    for (const [z, clear] of [[0, false], [5.99, false], [6, true], [8, true]]) {
        corner.z = z;
        assert.equal(session.entryPositionClear(corner, plates, 5), clear);
    }
    assert.equal(transforms, 4, 'only the nearby plate needs a local-space test at each pose');
});

test('field visibility checks leave the dock list alone and still use the streamed station collider', () => {
    const session = Object.create(GameSession.prototype);
    session.save = { player: { systemId: 'helios-verge' } };
    let lookups = 0;
    session.currentDockLocationIds = function () {
        lookups++;
        return GameSession.prototype.currentDockLocationIds.call(this);
    };
    for (const id of [undefined, 'shardbelt', 'mourning-line', 'verge-meridian-point']) {
        session.activeInstanceId = id;
        assert.equal(session.activeDockObstacle(), undefined);
    }
    assert.equal(lookups, 0);
    session.activeInstanceId = 'helix';
    assert.equal(session.activeDockObstacle().id, 'helix');
    const collider = {};
    session.renderer = { stationColliders: new Map([['helix', collider]]) };
    assert.equal(session.activeDockObstacle().stationCollider, collider);
    session.save.player.systemId = 'redwake';
    session.activeInstanceId = 'redwake-belt';
    assert.equal(session.activeDockObstacle(), undefined);
});

test('triangle hierarchy preserves surface hits and prunes unrelated triangles', () => {
    const o = fixture(), stats = {};
    assert.equal(segmentMeshHit({ x: 0, y: 0, z: 10 }, { x: 0, y: 0, z: -10 }, o, false, stats), .5);
    assert.ok(stats.triangleTests < 20, JSON.stringify(stats));
    assert.equal(stats.treeBuilds, 1);
    assert.equal(segmentMeshHit({ x: 5, y: 0, z: 10 }, { x: 5, y: 0, z: -10 }, o), undefined);
    assert.equal(segmentMeshHit({ x: -1, y: -1, z: 10 }, { x: -1, y: -1, z: 0 }, o), 1, 'edge and endpoint');
    assert.equal(segmentMeshHit({ x: 0, y: 0, z: 10 }, { x: 0, y: 0, z: 10 }, o), undefined, 'zero-length ray');
    assert.equal(segmentMeshHit({ x: -2, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, o), undefined, 'coplanar convention unchanged');
});

test('geometry cache survives grid-object replacement, drift and rotation', () => {
    const o = fixture(), stats = {};
    segmentMeshHit({ x: 0, y: 0, z: 10 }, { x: 0, y: 0, z: -10 }, o, false, stats);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(.4, .7, -.2));
    const moved = { ...o, x: 100, y: -200, z: 300, box: { qx: q.x, qy: q.y, qz: q.z, qw: q.w } };
    const transform = v => new THREE.Vector3(...v).applyQuaternion(q).add(new THREE.Vector3(100, -200, 300));
    assert.ok(Math.abs(segmentMeshHit(transform([0, 0, 10]), transform([0, 0, -10]), moved, false, stats) - .5) < 1e-12);
    assert.equal(stats.treeBuilds, 1);
    invalidateMeshQueryCache(o.meshVerts);
    segmentMeshHit(transform([0, 0, 10]), transform([0, 0, -10]), moved, false, stats);
    assert.equal(stats.treeBuilds, 2);
});

test('inside-envelope exclusion and nearest-hit/any-hit semantics remain separate', () => {
    const o = fixture(); o.minReach = 5;
    assert.equal(segmentMeshHit({ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -10 }, o), undefined);
    delete o.minReach;
    for (let i = 0; i < o.meshVerts.length; i += 9) {
        o.meshVerts[i] = -1; o.meshVerts[i + 3] = 1; o.meshVerts[i + 6] = 0;
        o.meshVerts[i + 2] = o.meshVerts[i + 5] = o.meshVerts[i + 8] = i === 0 ? -5 : 5;
    }
    const a = { x: 0, y: 0, z: 10 }, b = { x: 0, y: 0, z: -10 };
    assert.equal(segmentMeshHit(a, b, o), .25);
    assert.equal(segmentMeshHit(a, b, o, true), .75, 'boolean caller may stop on an earlier authored triangle');

    // The packed spatial order starts with the more negative Z faces. Both
    // queries still return their respective authored results after a rebuild.
    o.shape = 'wreck-mesh'; o.surfaceOnly = true;
    assert.equal(segmentMeshHit(a, b, o), .25);
    assert.equal(segmentMeshHit(a, b, o, true), .75);
    for (let i=2; i<o.meshVerts.length; i+=3) o.meshVerts[i] += 2.5;
    invalidateMeshQueryCache(o.meshVerts);
    assert.equal(segmentMeshHit(a, b, o), .125);
    const work = {};
    assert.equal(segmentMeshHit(a, b, o, true, work), .625);
    assert.equal(work.treeBuilds ?? 0, 0, 'ordered rays reuse the surface index');
    // Visit nearer negative-Z faces first, but the first authored face
    // lies in the last spatial leaf. Its hit must still win in order mode.
    for (let i=2; i<o.meshVerts.length; i+=3) o.meshVerts[i] = i<9 ? 5 : -5;
    invalidateMeshQueryCache(o.meshVerts);
    o.shape = 'asteroid'; o.terrain = true;
    assert.equal(segmentMeshHit(b, a, o), .25);
    assert.equal(segmentMeshHit(b, a, o, true, work), .75);
    assert.equal(work.treeBuilds ?? 0, 0);
});

function gridSession(obstacles) {
    const s = Object.create(GameSession.prototype);
    s.save = { world: { time: 0 } }; s.activeInstanceId = 'test'; s.obstacleCellSize = 16; s.obstacleQueryStamp = 0;
    s.activeFieldObstacles = () => obstacles; s.activeDockObstacle = () => undefined;
    return s;
}

test('short weapon rays skip unreachable meshes but retain grazing faces and full steering corridors', () => {
    const body = { x: 5, y: 4, z: 5, radius: 2, losRadius: 2, meshVerts: new Float32Array(9) };
    const s = gridSession([{ ...body, id: 'outside', x: 8 }, { ...body, id: 'grazing' }]);
    const a = { x: 3, y: 4, z: 4 }, b = { x: 3, y: 4, z: 6 };
    const visit = (end, sweep) => {
        const ids = [];
        s.forEachObstacleAlongSegment(a, end, o => { ids.push(o.id); }, false, sweep);
        return ids;
    };
    assert.deepEqual(visit(b, false), ['grazing']);
    assert.deepEqual(visit(b, true), ['grazing']);
    assert.deepEqual(visit({ ...b, x: 10 }, false), ['outside', 'grazing']);
    assert.deepEqual(visit(b), ['outside', 'grazing']);
});

test('reused avoidance visitor snapshots its inputs and resets after a nearby obstacle', () => {
    const s = gridSession([{ id: 'chip', x: 6, y: 0, z: 0, radius: 2, smallDebris: true }]);
    s.tmpAvoidance = new THREE.Vector3(1, 0, 0);
    const from = new THREE.Vector3();
    const first = s.getAvoidanceVector(from, s.tmpAvoidance, 10).clone();
    assert.ok(first.x < 0 && first.z < 0);
    const visitor = s.avoidanceQuery.visit;
    const direction = new THREE.Vector3(1, 0, 0);
    assert.equal(s.getAvoidanceVector(from, direction, 10, 0, true).lengthSq(), 0);
    assert.deepEqual(s.getAvoidanceVector(from, direction, 10), first);
    assert.equal(s.avoidanceQuery.visit, visitor);
});

test('sparse box query retains exactly the old cell and bucket order', () => {
    const obstacles = Array.from({ length: 80 }, (_, i) => ({ id: String(i),
        x: (i % 7 - 3) * 16, y: (i % 5 - 2) * 16, z: (i % 11 - 5) * 16, radius: 1 }));
    const s = gridSession(obstacles); s.ensureObstacleGrid();
    let stamp = 100;
    for (let radius = 0; radius < 12; radius++) {
        const expected = [];
        for (let x = -radius; x <= radius; x++) for (let y = -radius; y <= radius; y++) for (let z = -radius; z <= radius; z++)
            expected.push(...(s.obstacleGrid.get(s.cellKey(x, y, z)) ?? []).map(o => o.id));
        const actual = [], stats = {};
        visitObstacleCells(s.obstacleBoxIndex, -radius, -radius, -radius, radius, radius, radius, ++stamp, o => actual.push(o.id), stats);
        assert.deepEqual(actual, expected);
        assert.ok((stats.buckets ?? 0) <= s.obstacleGrid.size);
    }
    const out = [];
    visitObstacleCells(s.obstacleBoxIndex, 1000, 1000, 1000, 2000, 2000, 2000, ++stamp, o => out.push(o));
    assert.deepEqual(out, []);
});

test('spatial keys distinguish the full documented coordinate range and outliers', () => {
    const key = GameSession.prototype.cellKey;
    assert.notEqual(key(0, 0, 4095), key(0, 1, -1));
    assert.notEqual(key(0, 4095, 0), key(1, -1, 0));
    const keys = new Set();
    for (const x of [-9000, -4096, -1, 0, 4095, 9000]) for (const y of [-4096, -1, 0, 4095]) for (const z of [-4096, -1, 0, 4095]) {
        const k = key(x, y, z); assert.ok(!keys.has(k)); keys.add(k);
    }
});

test('boolean LOS stops early; projectiles retain nearest obstacle and ignored IDs', () => {
    const near = { id: 'near', x: 0, y: 0, z: 30, radius: 3, losRadius: 3 };
    const far = { id: 'far', x: 0, y: 0, z: 80, radius: 3, losRadius: 3 };
    const s = gridSession([far, near]); const start = { x: 0, y: 0, z: 0 }, end = { x: 0, y: 0, z: 200 };
    s.ensureObstacleGrid();
    assert.equal(s.firstObstacleHitInfo(start, end).obstacle.id, 'near');
    assert.equal(s.firstObstacleHitInfo(start, end, 'near').obstacle.id, 'far');
    assert.equal(s.lineBlocked(start, end), true);
    let visits = 0;
    assert.equal(s.forEachObstacleAlongSegment(start, end, () => { visits++; return true; }), true);
    assert.equal(visits, 1);
    visits = 0;
    s.forEachObstacleAlongSegment(start, end, () => { visits++; });
    assert.equal(visits, 2);
});

test('a nested visibility check cannot replace a projectile impact or leave its visitor busy', () => {
    const near = {id:'near', x:0, y:0, z:30, radius:3, losRadius:3};
    const far = {id:'far', x:0, y:0, z:80, radius:3, losRadius:3};
    const s = gridSession([near, far]), start = {x:0, y:0, z:0}, end = {x:0, y:0, z:200};
    const walk = s.forEachObstacleAlongSegment;
    const retained = s.firstObstacleHitInfo(start, end);
    const visitor = s.segmentQuery.visit;
    s.forEachObstacleAlongSegment = function (from, to, visit) {
        this.forEachObstacleAlongSegment = walk;
        visit(far);
        assert.equal(this.lineBlocked(start, end), true);
        visit(near);
    };
    assert.equal(s.firstObstacleHitInfo(start, end, 'near').obstacle, far);
    assert.equal(s.segmentQuery.visit, visitor);
    assert.equal(s.firstObstacleHitInfo(end, {x:0,y:0,z:240}), undefined);
    assert.equal(retained.obstacle, near);
});

test('long departures keep the outermost obstacle and skip cells beyond the field', () => {
    const s = gridSession([{id:'edge', x:0, y:0, z:80, radius:20}]);
    s.ensureObstacleGrid();
    let cells = 0;
    const key = s.cellKey;
    s.cellKey = (x,y,z) => { cells++; return key(x,y,z); };
    for (const sign of [-1,1]) {
        const ids = [];
        s.forEachObstacleAlongSegment({x:0,y:0,z:100}, {x:0,y:0,z:sign*100000}, o => ids.push(o.id));
        assert.deepEqual(ids, ['edge']);
    }
    assert.ok(cells < 25, String(cells));
});

test('grid rebuild cadence and instance switches rebuild the sparse index together', () => {
    const nodes = [{ id: 'a', x: 0, y: 0, z: 0, radius: 1 }], s = gridSession(nodes);
    s.ensureObstacleGrid(); const old = s.obstacleBoxIndex;
    s.save.world.time = .2; s.ensureObstacleGrid(); assert.equal(s.obstacleBoxIndex, old);
    s.save.world.time = .6; nodes[0].x = 64; s.ensureObstacleGrid(); assert.notEqual(s.obstacleBoxIndex, old);
    const found = []; s.forEachObstacleInBox(60, -1, -1, 70, 1, 1, o => found.push(o.id)); assert.deepEqual(found, ['a']);
    const changed = s.obstacleBoxIndex; s.activeInstanceId = 'other'; s.ensureObstacleGrid(); assert.notEqual(s.obstacleBoxIndex, changed);
});

test('radar traces terrain only when occlusion could change a contact', async () => {
    const { tutorialFixture } = await import('../helpers/tutorial.mjs');
    const { session, save } = tutorialFixture('earn-standing');
    save.world.time = 100;
    save.player.currentTargetId = 'locked';
    const position = [...save.player.position];
    position[2] -= 25;
    session.ships = ['unresolved', 'locked', 'resolved'].map(id => ({
        id, position, hull: 1, playerSensorAwareness: id === 'unresolved' ? 0 : 1,
    }));
    session.lockTrackedRange = () => 100;
    let rays = 0;
    session.lineBlocked = () => { rays++; return true; };
    const contacts = session.radarContacts();
    assert.equal(rays, 1);
    assert.ok(contacts.some(contact => contact.type === 'neutral' && contact.selected));
    assert.deepEqual(session.ships.map(ship => ship.lastSeenAt), [undefined, 100, undefined]);
});

test('hull queries include large neighbours and follow the live hull after a contact', () => {
    const near={id:'near',x:3,y:0,z:0,radius:2};
    const unreachable={id:'far',x:5,y:8,z:8,radius:1};
    const large={id:'large',x:41,y:0,z:0,radius:1,meshVerts:[],maxReach:38};
    const next={id:'next',x:61,y:0,z:0,radius:1};
    const grid=new Map([[0,[near,unreachable]],[4,[large]],[6,[next]]]);
    const index=indexObstacleCells(grid,10),position={x:1,y:0,z:0},hits=[];
    visitObstacleCells(index,-10,-10,-10,10,10,10,1,o=>{
        hits.push(o.id);
        if(o===near)position.x=3;
        if(o===large)position.x=60;
    },undefined,position,1);
    assert.deepEqual(hits,['near','large','next']);
});
