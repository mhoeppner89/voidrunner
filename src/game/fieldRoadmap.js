import {CRUCIBLE,main,west,east,galleryBypass} from './locations/crucibleLayout.js';
import {npcPathBlocked} from './npcNav.js';
import {plannedCover,sightBlocked} from './locations/thunderheadWeather.js';
import * as THREE from '../../vendor/three.module.min.js';
import { LOCATIONS } from './data.js';
import {gateNormal} from './gateGeometry.js';
import { SHARDBELT_PASSAGES } from './asteroidRoutes.js';
import { GRAVEYARD_MODEL_WRECKS } from './graveyardLayout.js';

import { DRYDOCK, dockPortals } from './locations/drydockLayout.js';

// Field roadmap: pathfinding for combat pilots through terrain.
//
// The combat steering (fieldCombatSteering) is local: it sees ~500 km ahead
// and picks a side around the next blocker. That is right for rocks in the
// way, and wrong when the target sits behind a parent asteroid, inside a
// tunnel or on the far side of a wrecked battleship: the pilot grinds along
// the surface, brakes and loses the fight. The roadmap is the global layer:
//
// - Nodes: a lattice of free points around the fight (spacing per field) plus
//   "portal" points the lattice is too coarse for — the Shardbelt bores and
//   the open wreck interiors. A node is free when the conservative box test
//   says so, or (wreck fields, where hangars lie inside their section's box)
//   when six short mesh rays meet nothing. Mesh rays are double-sided, so a
//   point inside solid plating never counts as free.
// - Edges: neighbouring nodes whose straight segment is clear at the centre
//   and around the hull perimeter.
// - Query: A* from the ship to the nearest node that can see the target inside
//   engagement range, then string-pulled so the pilot cuts every corner the
//   terrain allows.
//
// The build is sliced (advanceFieldRoadmap, a few ms per simulation step) and
// centred on the fight. A battle wider than one cube keeps up to MAX_ROADMAPS
// of them: with a single slot, pilots at either end threw away each other's
// build every second and neither ever got a route. session.fieldRoadmap is
// the one in use, and its `siblings` list holds the others. Arena staging
// requests it at the site start, so it is complete during the countdown;
// career fights request it on the first blocked pursuit and fall back to the
// local controller until it is ready.
const SPACING = Object.freeze({ shardbelt: 270, 'mourning-line': 340 });
const DEFAULT_SPACING = 420;
// Half-width of the cube the roadmap covers around its centre.
const RADIUS = 1850;
// Free space a node needs (a fighter's reach plus a margin).
const NODE_CLEARANCE = 30;
// Radius of the wing rays around the centreline.
const EDGE_HALF_WIDTH = 16;
const WING_OFFSETS = Array.from({length: 8}, (_, i) => [
    EDGE_HALF_WIDTH * Math.cos(i * Math.PI / 4), EDGE_HALF_WIDTH * Math.sin(i * Math.PI / 4)
]);
const MAX_EXPANSIONS = 2500;
const NODES_PER_BATCH = 16, EDGE_NODES_PER_BATCH = 4;
const MAX_ROADMAPS = 4;
// A waiting roadmap keeps building while somebody still asks for it. Blocked
// pilots ask once a second.
const ROADMAP_DEMAND = 3;
// A failed search can expand thousands of nodes. In a large battle the blocked
// pilots retry together, so later ones wait for the next steps.
const SEARCHES_PER_STEP = 2;
// The 13 forward lattice neighbours (the other 13 are their reverses).
const HALF_NEIGHBOURS = (() => {
    const list = [];
    for (let z = -1; z <= 1; z += 1) for (let y = -1; y <= 1; y += 1) for (let x = -1; x <= 1; x += 1) {
        if (z > 0 || (z === 0 && y > 0) || (z === 0 && y === 0 && x > 0)) list.push([x, y, z]);
    }
    return list;
})();
const RAYS = Object.freeze([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((d) => new THREE.Vector3(...d)));

// Bores and open wreck interiors: free space the lattice is too coarse for.
function portalPoints(instanceId, wrecks = GRAVEYARD_MODEL_WRECKS) {
    if(instanceId===CRUCIBLE){
        const origin=LOCATIONS[instanceId].position;
        const chains=[main,[main[0],...west,main[4],...main.slice(5)],
            [main.at(-1),...east,main[3],...main.slice(0,3).reverse()],galleryBypass];
        return chains.map(chain=>chain.map(point=>point.map((n,i)=>n+origin[i])));
    }
    if (instanceId === DRYDOCK) return dockPortals(LOCATIONS[instanceId].position);
    if (instanceId === 'shardbelt') {
        const origin = LOCATIONS.shardbelt.position;
        return SHARDBELT_PASSAGES.map((passage) => passage.points.map((p) => [p[0] + origin[0], p[1] + origin[1], p[2] + origin[2]]));
    }
    if (instanceId === 'mourning-line') {
        const field = LOCATIONS['mourning-line'].position, chains = [];
        for (const wreck of wrecks) {
            if (!wreck.interior) continue;
            const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...wreck.rotation, 'XYZ'));
            const center = new THREE.Vector3(...wreck.interior.center).multiplyScalar(wreck.scale).applyQuaternion(rotation)
                .add(new THREE.Vector3(field[0] + wreck.local[0], field[1] + wreck.local[1], field[2] + wreck.local[2]));
            const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(rotation), half = wreck.interior.halfLength * wreck.scale + 200;
            const chain = [];
            for (let along = -half; along <= half; along += 110) chain.push(center.clone().addScaledVector(axis, along).toArray());
            chains.push(chain);
        }
        return chains;
    }
    return [];
}

export function fieldRoadmapState(session) { return session.fieldRoadmap; }

// Keep a graph while the target has a full cell of neighbours. Opponents at
// opposite ends of one tunnel are then both inside its lattice.
function covers(map, center) {
    const interior = (map.n - 3) * map.spacing / 2;
    return Math.max(Math.abs(map.center[0] - center[0]), Math.abs(map.center[1] - center[1]),
        Math.abs(map.center[2] - center[2])) <= interior;
}

// The kept roadmap for this request: the current one even while it builds,
// then another ready one, then whichever is still building.
function keptRoadmap(current, center) {
    if (covers(current, center)) return current;
    let building;
    for (const map of current.siblings) {
        if (map === current || !covers(map, center)) continue;
        if (map.ready) return map;
        building ??= map;
    }
    return building;
}

// Ask for a roadmap around `center` in the active field. Keeps the current
// one when it is for the same field and close enough, or switches to another
// kept one; otherwise starts a new build. Returns the roadmap (possibly still
// building), undefined outside a field, or null while pilots elsewhere in the
// battle still need every kept one.
export function requestFieldRoadmap(session, center, recenter = false) {
    const instanceId = session.activeInstanceId;
    // A gate can obstruct a pursuit before the player enters its zone.
    // The visibility query has already loaded the system's gate fields.
    let nearGate;
    if (session.gateFields) for (const {gate} of session.gateFields) {
        const p=gate.position;
        if ((center[0]-p[0])**2+(center[1]-p[1])**2+(center[2]-p[2])**2<RADIUS**2) {
            nearGate=gate;
            break;
        }
    }
    if (!LOCATIONS[instanceId] && !nearGate) return undefined;
    if(instanceId===CRUCIBLE && !recenter){
        // A graph centred at the main mouth otherwise omits the far vent.
        const origin=LOCATIONS[instanceId].position;
        if(Math.max(Math.abs(center[0]-origin[0]),Math.abs(center[1]-origin[1]),Math.abs(center[2]-origin[2]))<=RADIUS)center=origin;
    }
    const current = session.fieldRoadmap?.instanceId === instanceId ? session.fieldRoadmap : undefined;
    const now = session.save?.world?.time ?? 0;
    const spacing = SPACING[instanceId] ?? DEFAULT_SPACING, n = Math.floor(RADIUS * 2 / spacing) + 1;
    const snap = (v) => Math.round(v / spacing) * spacing;
    const kept = !recenter && current && keptRoadmap(current, center);
    if (kept) {
        kept.askedAt = now;
        return session.fieldRoadmap = kept;
    }
    const siblings = current?.siblings ?? [];
    if (siblings.length >= MAX_ROADMAPS) {
        let oldest = 0;
        for (let i = 1; i < siblings.length; i++) if (siblings[i].askedAt < siblings[oldest].askedAt) oldest = i;
        if (!recenter && now - siblings[oldest].askedAt <= ROADMAP_DEMAND) return null;
        siblings.splice(oldest, 1);
    }
    const portals = portalPoints(instanceId,session.driftField?.wrecks);
    if (nearGate) {
        // The lattice spacing can skip the entire bore. The usual hull
        // rays validate these links, including any intervening wreckage.
        const axis=gateNormal(nearGate,new THREE.Vector3());
        portals.push([-350,0,350].map(z=>new THREE.Vector3(...nearGate.position).addScaledVector(axis,z).toArray()));
    }
    // The full-speed schedule includes one portal-node batch, then one link
    // batch per portal point (an empty chain still takes one iteration).
    const portalLinks = portals.reduce((count, chain) => count + Math.max(1, chain.length), 0);
    session.fieldRoadmap = {
        instanceId, spacing, n, center: [snap(center[0]), snap(center[1]), snap(center[2])],
        phase: 'nodes', cursor: 0, portals, portalCursor: 0,
        nominalBatchesLeft: Math.ceil(n ** 3 / NODES_PER_BATCH) + 1 + Math.ceil(n ** 3 / EDGE_NODES_PER_BATCH) + Math.max(1, portalLinks),
        lattice: new Int32Array(n * n * n).fill(-1), positions: [], edgeA: [], edgeB: [],
        meshFallback: instanceId === 'mourning-line', obstacles: session.activeFieldObstacles(instanceId).filter(o=>!o.cover),
        ready: false, buildMs: 0, askedAt: now, siblings,
        searches: current?.searches ?? { at: -1, count: 0 },
    };
    siblings.push(session.fieldRoadmap);
    return session.fieldRoadmap;
}

// Advance one build for up to `budgetMs`: the current roadmap, or else another
// one that is still in demand. Cheap once they are ready.
export function advanceFieldRoadmap(session, budgetMs = 4, maxBatches = Infinity) {
    const current = session.fieldRoadmap;
    if (!current || current.ready && current.siblings.length === 1) return current;
    if (current.instanceId !== session.activeInstanceId) {
        if (current.ready) return current;
        session.fieldRoadmap = undefined;
        return undefined;
    }
    let map = current;
    if (current.ready) {
        const now = session.save?.world?.time ?? 0;
        map = undefined;
        for (const other of current.siblings)
            if (!other.ready && Math.abs(now - other.askedAt) <= ROADMAP_DEMAND && !(map?.askedAt >= other.askedAt)) map = other;
        if (!map) return current;
    }
    if (Number.isFinite(maxBatches) && budgetMs > 0) map.nominalBatchesLeft = Math.max(0, map.nominalBatchesLeft - maxBatches);
    // The cached graph outlives drifting wreck cover: build it against the
    // field alone. Live route checks (entry legs, string-pulling) still see large cover.
    session.ignoreCover = true;
    try { buildFieldRoadmap(session, map, budgetMs, maxBatches); } finally { session.ignoreCover = false; }
    return current;
}
function buildFieldRoadmap(session, map, budgetMs, maxBatches) {
    const started = performance.now(), deadline = started + budgetMs;
    const scratch = map.scratch ??= { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), side: new THREE.Vector3(), up: new THREE.Vector3() };
    const { n, spacing } = map, half = (n - 1) / 2;
    // Narrow the field once per Z layer, then once per Y row. Keep the
    // original obstacle order and refresh each slice as obstacles drift.
    let rowY, rowZ;
    const layer = scratch.layer ??= [], reaches = scratch.reaches ??= [];
    const row = scratch.row ??= [];
    const includesTerrain = map.obstacles.some(o=>o.terrain);
    const nodeFree = (point) => {
        if (rowZ !== point.z) {
            rowZ = point.z;
            rowY = undefined;
            layer.length = reaches.length = 0;
            for (const o of map.obstacles) {
                const b=o.box, reach=(b ? b.hx+b.hy+b.hz : Math.abs(o.collisionRadius)) + NODE_CLEARANCE + 1e-6;
                if (Math.abs(o.z-rowZ)>reach) continue;
                layer.push(o);
                reaches.push(reach);
            }
        }
        if (rowY !== point.y) {
            rowY = point.y;
            row.length = 0;
            for (let i=0; i<layer.length; i++) {
                if (Math.abs(layer[i].y-rowY)>reaches[i]) continue;
                row.push(layer[i]);
            }
        }
        if (session.entryPositionClear(point, row, NODE_CLEARANCE, Boolean(includesTerrain))) return true;
        if (!map.meshFallback) return false;
        for (const ray of RAYS) if (session.lineBlocked(point, scratch.d.copy(point).addScaledVector(ray, NODE_CLEARANCE * 1.3))) return false;
        return true;
    };
    const addNode = (x, y, z) => { map.positions.push(x, y, z); return map.positions.length / 3 - 1; };
    const timeUp = () => budgetMs !== Infinity && performance.now() >= deadline;
    build: for (let batch = 0; batch < maxBatches && !timeUp(); batch++) {
        if (map.phase === 'nodes') {
            const total = n * n * n;
            for (let step = 0; step < NODES_PER_BATCH && map.cursor < total; step += 1, map.cursor += 1) {
                if (timeUp()) break build;
                const i = map.cursor, ix = i % n, iy = Math.floor(i / n) % n, iz = Math.floor(i / (n * n));
                scratch.a.set(map.center[0] + (ix - half) * spacing, map.center[1] + (iy - half) * spacing, map.center[2] + (iz - half) * spacing);
                if (nodeFree(scratch.a)) map.lattice[i] = addNode(scratch.a.x, scratch.a.y, scratch.a.z);
            }
            if (map.cursor >= total) { map.phase = 'portals'; map.cursor = 0; map.latticeCount = map.positions.length / 3; map.portalNodes = []; }
        }
        else if (map.phase === 'portals') {
            // Every portal point inside the cube becomes a node; consecutive
            // points of one bore are linked in the edge phase.
            for (; map.cursor < map.portals.length; map.cursor++) {
                const chain = map.portals[map.cursor], ids = map.portalNodes[map.cursor] ??= [];
                for (; ids.length < chain.length;) {
                    if (timeUp()) break build;
                    const p = chain[ids.length];
                    if (Math.abs(p[0] - map.center[0]) > RADIUS || Math.abs(p[1] - map.center[1]) > RADIUS || Math.abs(p[2] - map.center[2]) > RADIUS) { ids.push(-1); continue; }
                    ids.push(nodeFree(scratch.a.fromArray(p)) ? addNode(p[0], p[1], p[2]) : -1);
                }
            }
            map.phase = 'edges'; map.cursor = 0;
        }
        else if (map.phase === 'edges') {
            const total = n * n * n;
            for (let step = 0; step < EDGE_NODES_PER_BATCH && map.cursor < total; step += 1, map.cursor += 1) {
                if (timeUp()) break build;
                const i = map.cursor, a = map.lattice[i];
                if (a < 0) continue;
                const ix = i % n, iy = Math.floor(i / n) % n, iz = Math.floor(i / (n * n));
                for (const [dx, dy, dz] of HALF_NEIGHBOURS) {
                    const jx = ix + dx, jy = iy + dy, jz = iz + dz;
                    if (jx < 0 || jy < 0 || jz < 0 || jx >= n || jy >= n || jz >= n) continue;
                    const b = map.lattice[(jz * n + jy) * n + jx];
                    if (b >= 0 && edgeClear(session, map, a, b, scratch)) { map.edgeA.push(a); map.edgeB.push(b); }
                }
            }
            if (map.cursor >= total) { map.phase = 'portal-edges'; map.cursor = 0; }
        }
        else if (map.phase === 'portal-edges') {
            const chains = map.portalNodes;
            const ids = chains[map.cursor];
            const k = map.portalCursor;
            const a = ids?.[k];
            if (a !== undefined && a >= 0) {
                // Along the bore: the next free point, and the one after
                // so a single blocked sample does not cut the chain.
                if (map.portalLayer === undefined) {
                    for (const step of [1, 2]) {
                        const b = ids[k + step];
                        if (b !== undefined && b >= 0 && edgeClear(session, map, a, b, scratch)) { map.edgeA.push(a); map.edgeB.push(b); break; }
                    }
                    map.portalLayer = -1;
                }
                // Out to the lattice: neighbouring cells within ~1.5 spacing.
                const p = map.positions, x = p[a * 3], y = p[a * 3 + 1], z = p[a * 3 + 2];
                const cx = Math.round((x - map.center[0]) / spacing + half), cy = Math.round((y - map.center[1]) / spacing + half), cz = Math.round((z - map.center[2]) / spacing + half);
                for (; map.portalLayer <= 1; map.portalLayer++) {
                    if (timeUp()) break build;
                    const jz = cz + map.portalLayer;
                    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
                        const jx = cx + dx, jy = cy + dy;
                        if (jx < 0 || jy < 0 || jz < 0 || jx >= n || jy >= n || jz >= n) continue;
                        const b = map.lattice[(jz * n + jy) * n + jx];
                        if (b >= 0 && edgeClear(session, map, a, b, scratch)) { map.edgeA.push(a); map.edgeB.push(b); }
                    }
                }
                map.portalLayer = undefined;
            }
            map.portalCursor++;
            if (!ids || map.portalCursor >= ids.length) {
                map.cursor++;
                map.portalCursor = 0;
            }
            if (map.cursor >= chains.length) finishRoadmap(map);
        }
        if (map.ready) break;
    }
    map.buildMs += performance.now() - started;
    return map;
}

function edgeClear(session, map, a, b, s) {
    const p = map.positions;
    s.a.set(p[a * 3], p[a * 3 + 1], p[a * 3 + 2]);
    s.b.set(p[b * 3], p[b * 3 + 1], p[b * 3 + 2]);
    return corridorClear(session, s.a, s.b, s);
}

// Apply the graph's hull-width test to entry legs and shortcuts too. A
// visible node across a rock corner may still scrape a passing wing.
const corridorScratch = {
    c: new THREE.Vector3(), d: new THREE.Vector3(), side: new THREE.Vector3(), up: new THREE.Vector3()
};
export function corridorClear(session, start, end, s = corridorScratch) {
    if (session.emptyFlightCorridor?.(start, end, EDGE_HALF_WIDTH + 1e-5)) return true;
    if (npcPathBlocked(session, start, end, undefined, true)) return false;
    s.c.copy(end).sub(start).normalize();
    s.side.crossVectors(s.c, Math.abs(s.c.y) > .9 ? s.up.set(1,0,0) : s.up.set(0,1,0)).normalize();
    s.up.crossVectors(s.side, s.c).normalize();
    for (const [side, up] of WING_OFFSETS) {
        s.c.copy(start).addScaledVector(s.side, side).addScaledVector(s.up, up);
        s.d.copy(end).addScaledVector(s.side, side).addScaledVector(s.up, up);
        if (npcPathBlocked(session, s.c, s.d, undefined, true)) return false;
    }
    return true;
}

function finishRoadmap(map) {
    const count = map.positions.length / 3, degree = new Int32Array(count + 1);
    for (let e = 0; e < map.edgeA.length; e += 1) { degree[map.edgeA[e] + 1] += 1; degree[map.edgeB[e] + 1] += 1; }
    for (let i = 0; i < count; i += 1) degree[i + 1] += degree[i];
    // Endpoints are node IDs, while offsets index the much longer edge
    // list. Retain the prefix sum and use the smallest safe endpoint type.
    const offsets = degree, fill = degree.slice(0, count);
    const NodeId = count <= 65536 ? Uint16Array : Uint32Array;
    const neighbours = new NodeId(map.edgeA.length * 2);
    for (let e = 0; e < map.edgeA.length; e += 1) {
        const a = map.edgeA[e], b = map.edgeB[e];
        neighbours[fill[a]++] = b; neighbours[fill[b]++] = a;
    }
    map.positionsArray = Float64Array.from(map.positions);
    map.offsets = offsets; map.neighbours = neighbours; map.nodeCount = count; map.edgeCount = map.edgeA.length;
    // Query scratch, reused across plans (a stamp avoids refilling).
    const ParentId = count <= 32768 ? Int16Array : Int32Array; // includes the -1 sentinel
    map.cost = new Float64Array(count); map.parent = new ParentId(count); map.stamp = new Uint32Array(count); map.closed = new Uint32Array(count); map.query = 0;
    map.positions = map.edgeA = map.edgeB = map.obstacles = undefined;
    map.scratch.layer = map.scratch.reaches = map.scratch.row = undefined;
    // Links are bidirectional. Label each connected region once, reusing
    // the neighbour write cursors as the traversal stack.
    const region = map.region = new Uint32Array(count);
    let regions = 0;
    for (let i = 0; i < count; i++) {
        if (region[i]) continue;
        region[i] = ++regions;
        let size = 1;
        fill[0] = i;
        while (size) {
            const a = fill[--size];
            for (let k = offsets[a]; k < offsets[a + 1]; k++) {
                const b = neighbours[k];
                if (region[b]) continue;
                region[b] = regions;
                fill[size++] = b;
            }
        }
    }
    map.entered = new Uint32Array(regions + 1);
    map.phase = 'ready'; map.ready = true;
}

// A route from `start` to a point that can see `target` within `engage`
// range: an array of [x, y, z] waypoints (the last one has the line of
// sight), or undefined when the roadmap is not ready or has no answer.
export function planCombatRoute(session, ship, start, target, engage, tactic, pressureAxis, maxLength = Infinity) {
    const map = session.fieldRoadmap;
    if (!map?.ready || map.instanceId !== session.activeInstanceId) return undefined;
    const s = map.planScratch ??= { a: new THREE.Vector3(), b: new THREE.Vector3(), heap: [] };
    const p = map.positionsArray, q = ++map.query, n = map.n, half = (n - 1) / 2, spacing = map.spacing;
    const cell = (v, k) => Math.round((v - map.center[k]) / spacing + half);
    const node = (i, out) => out.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    const heap = s.heap; heap.length = 0;
    // A shadow or a side-on firing position can lie in any direction. Set
    // the heuristic to zero to find the nearest reachable one by route length.
    const priority = map.priority ??= new Float64Array(map.nodeCount);
    const push = (i) => {
        priority[i] = tactic ? map.cost[i] : map.cost[i] + Math.max(0,
            Math.hypot(p[i*3]-target.x, p[i*3+1]-target.y, p[i*3+2]-target.z) - engage*.8);
        let k = heap.length;
        while (k > 0) {
            const up = (k - 1) >> 1;
            if (priority[i] >= priority[heap[up]]) break;
            heap[k] = heap[up];
            k = up;
        }
        heap[k] = i;
    };
    const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
            let k = 0;
            for (let l = 1; l < heap.length; l = k * 2 + 1) {
                const r = l + 1;
                const child = r < heap.length && priority[heap[r]] < priority[heap[l]] ? r : l;
                if (priority[heap[child]] >= priority[last]) break;
                heap[k] = heap[child];
                k = child;
            }
            heap[k] = last;
        }
        return top;
    };
    // Entry: the visible nodes in the ship's 5x5x5 neighbourhood, plus any
    // portal node close by (a ship inside a bore sits between lattice cells).
    const sx = cell(start.x, 0), sy = cell(start.y, 1), sz = cell(start.z, 2);
    let entries = 0;
    const enter = (i) => {
        if (i < 0 || map.stamp[i] === q) return;
        node(i, s.a);
        const d = s.a.distanceTo(start);
        if (d > maxLength || d > spacing * 2.6 || !corridorClear(session,start,s.a,map.scratch)) return;
        map.entered[map.region[i]] = q;
        map.stamp[i] = q; map.cost[i] = d; map.parent[i] = -1; push(i); entries += 1;
    };
    for (let dz = -2; dz <= 2; dz += 1) for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
        const x = sx + dx, y = sy + dy, z = sz + dz;
        if (x < 0 || y < 0 || z < 0 || x >= n || y >= n || z >= n) continue;
        enter(map.lattice[(z * n + y) * n + x]);
    }
    for (let i = map.latticeCount; i < map.nodeCount; i += 1)
        if (Math.abs(p[i * 3] - start.x) < spacing * 2 && Math.abs(p[i * 3 + 1] - start.y) < spacing * 2 && Math.abs(p[i * 3 + 2] - start.z) < spacing * 2) enter(i);
    if (!entries) {
        if (tactic) return undefined;
        // A target can be inside a shared graph while its hunter is beyond
        // the edge and cannot reach even one entry. Use another kept graph
        // that holds the pair, or build around it once. Every graph samples
        // the same lattice, so a hunter deep inside this one gains nothing.
        const center = [start.x + target.x, start.y + target.y, start.z + target.z]
            .map(sum => Math.round(sum / (2 * spacing)) * spacing);
        const fits = (point, middle, radius) => Math.max(Math.abs(point.x-middle[0]),
            Math.abs(point.y-middle[1]), Math.abs(point.z-middle[2])) <= radius;
        // Far enough inside for all of its entry cells to exist.
        const inside = middle => fits(start, middle, (half-2.5)*spacing);
        if (inside(map.center)) return undefined;
        const recentred = middle => middle.every((value, axis) => value === center[axis]);
        const now = session.save.world.time;
        let building = false;
        for (const other of map.siblings) {
            if (other !== map && fits(target, other.center, (half-1)*spacing) && (inside(other.center) || recentred(other.center))) {
                other.askedAt = now;
                if (!other.ready) return undefined;
                session.fieldRoadmap = other;
                return planCombatRoute(session, ship, start, target, engage, tactic, pressureAxis, maxLength);
            }
            building ||= !other.ready;
        }
        if (!building && !recentred(map.center) && fits(start, center, half*spacing) && fits(target, center, (half-1)*spacing))
            requestFieldRoadmap(session, center, true);
        return undefined;
    }
    // A concealed target can have no reachable firing position. Check only
    // nodes in range in regions this ship can actually enter. Cover has a
    // different goal, and a flank still needs its normal approach checks.
    if (tactic !== 'cover') {
        let possible = false;
        const rangeSq = engage * engage * (1 + 1e-9);
        for (let i = 0; i < map.nodeCount; i++) {
            const x = p[3*i] - target.x, y = p[3*i+1] - target.y, z = p[3*i+2] - target.z;
            if (x*x + y*y + z*z > rangeSq || map.entered[map.region[i]] !== q) continue;
            if (!sightBlocked(session, node(i, s.a), target, ship?.id)) {
                possible = true;
                break;
            }
        }
        if (!possible) return undefined;
    }
    let goal = -1, expansions = 0;
    while (heap.length && expansions < MAX_EXPANSIONS) {
        const i = pop();
        if (map.closed[i] === q) continue;
        map.closed[i] = q; expansions += 1;
        node(i, s.a);
        if (tactic === 'cover') {
            if (plannedCover(session,s.a,target,ship.id)) { goal = i; break; }
        } else if (s.a.distanceTo(target) <= engage && !sightBlocked(session,s.a, target, ship?.id)) {
            // The pressure axis points from the target to the bait. Require
            // at least a 90-degree split, reached by going around terrain.
            if (!tactic || (map.parent[i] >= 0 && s.b.subVectors(s.a, target).dot(pressureAxis) <= 0
                && sightBlocked(session,start, s.a))) { goal = i; break; }
        }
        for (let k = map.offsets[i]; k < map.offsets[i + 1]; k += 1) {
            const j = map.neighbours[k];
            if (map.closed[j] === q) continue;
            node(j, s.b);
            const cost = map.cost[i] + s.a.distanceTo(s.b);
            if (cost <= maxLength && (map.stamp[j] !== q || cost < map.cost[j])) { map.stamp[j] = q; map.cost[j] = cost; map.parent[j] = i; push(j); }
        }
    }
    if (goal < 0) return undefined;
    const chain = [];
    for (let i = goal; i >= 0; i = map.parent[i]) chain.push(i);
    chain.reverse();
    // String-pull: from the ship, skip to the furthest node still in clear
    // reach through a hull-width corridor.
    const waypoints = [];
    let from = s.b.copy(start), index = 0;
    while (index < chain.length) {
        let reach = index;
        for (let k = chain.length - 1; k > index; k -= 1) { if (corridorClear(session,from,node(chain[k], s.a),map.scratch)) { reach = k; break; } }
        const pick = chain[reach];
        waypoints.push([p[pick * 3], p[pick * 3 + 1], p[pick * 3 + 2]]);
        from = node(pick, s.b);
        index = reach + 1;
    }
    return waypoints;
}

// Seconds a pursuit must stay blocked before it plans a route: a passing
// rock is the local controller's business.
export const ROUTE_BLOCKED_DELAY = 0.4;
const ROUTE_REPLAN = 2.5;
const ROUTE_TARGET_MOVED = 260;
const WAYPOINT_REACHED = 60;

// The waypoint a pilot should fly while its line to `target` is blocked by
// terrain, written to `out`; undefined while the line is clear (normal
// combat) or no route exists. Route state lives on ship.combatRoute.
export function combatRouteWaypoint(session, ship, position, target, engage, out) {
    const now = session.save.world.time;
    const r = ship.combatRoute ??= { waypoints: null, index: 0, plannedAt: -Infinity, target: [0, 0, 0], blockedSince: undefined, checkAt: 0, blocked: false, failedUntil: 0, active: false, leg: 0, scratch: new THREE.Vector3() };
    if (now >= r.checkAt || now < r.checkAt - 1) {
        r.checkAt = now + 0.2;
        r.blocked = npcPathBlocked(session, position, target, ship.id);
        // Corner-cutting: the next waypoint is in sight, so this one is done.
        if (r.active && r.waypoints && r.index + 1 < r.waypoints.length && session.fieldRoadmap && corridorClear(session,position,r.scratch.fromArray(r.waypoints[r.index + 1]))) r.index += 1;
    }
    if (!r.blocked) {
        r.blockedSince = undefined;
        r.active = false; r.waypoints = null;
        return undefined;
    }
    r.blockedSince ??= now;
    if (now - r.blockedSince < ROUTE_BLOCKED_DELAY) return undefined;
    const moved = Math.hypot(r.target[0] - target.x, r.target[1] - target.y, r.target[2] - target.z);
    const searches = session.fieldRoadmap?.searches;
    if (searches && searches.at !== now) { searches.at = now; searches.count = 0; }
    if ((!r.waypoints || r.index >= r.waypoints.length || now - r.plannedAt > ROUTE_REPLAN || moved > ROUTE_TARGET_MOVED) && now >= r.failedUntil
        && !(searches?.count >= SEARCHES_PER_STEP)) {
        if (searches) searches.count++;
        target.toArray(r.target);
        const plan = requestFieldRoadmap(session, r.target) === null ? undefined
            : planCombatRoute(session, ship, position, target, engage);
        r.plannedAt = now;
        if (plan?.length) { r.waypoints = plan; r.index = 0; }
        else { r.waypoints = null; r.failedUntil = now + 1; }
    }
    if (!r.waypoints || r.index >= r.waypoints.length) { r.active = false; return undefined; }
    // The checked corner cut above is the only handoff. Proximity alone
    // cannot authorize a shortcut across a wall.
    const waypoint = r.scratch.fromArray(r.waypoints[r.index]);
    r.leg = position.distanceTo(waypoint);
    if (r.index === r.waypoints.length - 1 && r.leg < WAYPOINT_REACHED) { r.active = false; return undefined; }
    r.active = true;
    return out.copy(waypoint);
}
