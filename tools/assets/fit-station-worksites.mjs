// node --import ./tests/helpers/offline-imports.mjs tools/assets/fit-station-worksites.mjs [layout...]
// Fit the working machinery to the dressed shipping meshes. Every deck site is
// level, supported across its whole footprint and clear up to the crane head.
// Every wall site is flush. Landing lanes, moorings, the radar circle and the
// parked hulls stay free. Kit sizes are metres, positions normalized GLB units.
import {readFile, writeFile} from 'node:fs/promises';
import {fork} from 'node:child_process';
import {availableParallelism} from 'node:os';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {modelGeometry} from '../../tests/helpers/station-model.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {STATION_DOCKS} from '../../src/game/stationDocks.js';
import {STATION_TEMPLATES, stationModelId, stationModelPath} from '../../src/game/stationTemplates.js';
import {STATION_OCCUPANTS, addStationOccupants} from '../../src/game/stationOccupants.js';
import {stationBerth, stationDockRoute, stationModelOffsetZ, stationPlayerBerths, stationTrafficBerthCount,
    stationVisualSurfaceRadius} from '../../src/game/stationTraffic.js';
import {stationRotatePoint} from '../../src/game/stationOrientation.js';
import {addStationDressing} from '../../src/game/stationDressing.js';
import {addStationRadar} from '../../src/game/stationRadar.js';
import {buildStationCollider, segmentStationHit} from '../../src/game/stationCollision.js';
import {PORT_LOCKS} from '../../src/game/portLaunch.js';
import {TRANSFER_MOUNTS} from '../../src/game/transferMounts.js';
import {loadStationAssemblyShip, stationOccupantScale} from '../../src/game/render.js';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {WORKSITE_SIZES} from '../../src/game/stationWorksites.js';

globalThis.createImageBitmap = async () => ({width: 1, height: 1});
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = v(0, 1, 0);
// Half the largest hull at each mooring, with room for it to slide in.
const MOORING = {utility: 65, cargo: 95, tanker: 80, passenger: 90, capital: 150};
const loadShip = async url => {
    const bytes = await readFile(url.startsWith('file:') ? fileURLToPath(url) : url);
    return buildGlbScene(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), undefined, {omitDetailMaps: true});
};
export const layouts = new Map();
for (const location of Object.values(LOCATIONS)) {
    const id = stationModelId(location);
    if (location.kind !== 'station' || !(STATION_DOCKS[id] || STATION_TEMPLATES[id])) continue;
    layouts.set(id, [...layouts.get(id) ?? [], location]);
}

for (const [id, ports] of [...layouts]) {
    const smallest = Math.min(...ports.map(p => p.radius)), large = ports.filter(p => p.radius > smallest * 1.9);
    if (!large.length) continue;
    layouts.set(id, ports.filter(p => !large.includes(p)));
    layouts.set(id + '/large', large);
}

// Low fixtures that a level test accepts but nobody would build across.
const FITTING = /glass|glaz|window|panes|lamp|light(?!ing)|sign|amber|sodium|warm|cool|molten|flare|gold|cores|solar|radiator|louvre|fronds|palm|crop|crowns|beds/i;
function fixtures(model) {
    const list = [], a = v(), b = v(), c = v();
    model.traverse(mesh => {
        if (!mesh.isMesh || !FITTING.test(mesh.material.name)) return;
        const {index, attributes: {position}} = mesh.geometry;
        for (let i = 0; i < (index?.count ?? position.count); i += 3) {
            [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
            for (const u of [0, .5, 1]) for (const w of [0, .5, 1]) if (u + w <= 1)
                list.push(a.x + (b.x - a.x) * u + (c.x - a.x) * w, a.y + (b.y - a.y) * u + (c.y - a.y) * w, a.z + (b.z - a.z) * u + (c.z - a.z) * w);
        }
    });
    return Float32Array.from(list);
}
// Footprint axes X and Z on a deck, X and Y on a wall. Depth is along the normal.
function coversFixture(list, point, x, y, normal, width, height) {
    for (let i = 0; i < list.length; i += 3) {
        const dx = list[i] - point.x, dy = list[i + 1] - point.y, dz = list[i + 2] - point.z;
        if (Math.abs(dx * normal.x + dy * normal.y + dz * normal.z) < 1.2 && Math.abs(dx * x.x + dy * x.y + dz * x.z) < width / 2
            && Math.abs(dx * y.x + dy * y.y + dz * y.z) < height / 2) return true;
    }
    return false;
}

// All solids in metres, before system yaw, with the traffic that has to pass.
export async function surveyStation(key) {
    const id = key.replace('/large', ''), ports = layouts.get(key).sort((a, b) => a.radius - b.radius), location = ports[0];
    const unit = stationVisualSurfaceRadius(location.id) / 100;
    const model = modelGeometry(stationModelPath(location));
    if (location.stationTemplate) addStationDressing(model, location.faction, 0, 0, location.stationTemplate, location.systemId);
    if (location.assemblyHull) await loadStationAssemblyShip(model, location, loadShip);
    const parked = [];
    model.scale.setScalar(unit);
    model.updateMatrixWorld(true);
    if (STATION_OCCUPANTS[id]) {
        const dock = await addStationOccupants(null, id, loadShip, hull => stationOccupantScale(location.id, hull));
        model.add(dock);
        model.updateMatrixWorld(true);
        dock.traverse(node => { if (node.userData.stationOccupant)
            parked.push({box: new THREE.Box3().setFromObject(node), moored: Boolean(node.userData.stationBerth.moored)}); });
    }
    const fittings = fixtures(model);
    const hull = buildStationCollider(model, [0, 0, 0]);
    const local = (port, point) => {
        const p = stationRotatePoint(port.id, point, port.position, true);
        return v(...p.map((n, i) => n - port.position[i] - (i === 2 ? stationModelOffsetZ(port.id) : 0)))
            .multiplyScalar(unit / (stationVisualSurfaceRadius(port.id) / 100));
    };
    const lanes = [], bays = STATION_TEMPLATES[id]?.bays, spec = STATION_DOCKS[id];
    const berths = [...stationPlayerBerths(location.id, 2)];
    for (let i = 0; i < stationTrafficBerthCount(location.id); i++) berths.push(stationBerth(location.id, i, 2));
    berths.forEach((berth, i) => {
        const route = stationDockRoute(berth).map(p => local(location, p)).reverse();
        route[0].y -= 3.75;
        for (const p of route) p.y = route[0].y;
        const width = bays ? bays[i].width * .8 * unit : spec.lanes[0][3] * 100 / spec.radius * unit;
        // The guide lamps and the scanner rails lie on both edges of the lane.
        lanes.push({route, half: Math.max(22, width / 2 + 2), player: i < stationPlayerBerths(location.id, 2).length});
    });
    const mounts = [];
    for (const port of ports) for (const [type, m] of Object.entries(TRANSFER_MOUNTS[port.id] ?? {}))
        mounts.push({point: v(...m).multiplyScalar(unit), normal: v(m[3], m[4], m[5]), radius: MOORING[type]});
    const mast = addStationRadar(new THREE.Group(), id)?.rotor.parent;
    const radar = mast && {point: mast.position.clone().multiplyScalar(unit), radius: 9 * unit * mast.scale.x};
    // The passenger launch runs across the outer wall below the landing lip.
    let launch;
    if (PORT_LOCKS[id]) {
        const [left, right, y, a, b, front, sill = y] = PORT_LOCKS[id];
        const out = v(...(bays?.[0].outward ?? [0, 0, 1])), side = UP.clone().cross(out);
        launch = {out, side, box: new THREE.Box3(v(left - 2.6, y - 1, Math.min(a, b) - .5),
            v(right + 2.6, Math.max(y + 2.5, sill + 1), front + 4)).expandByScalar(4 / unit)};
        launch.box.min.multiplyScalar(unit); launch.box.max.multiplyScalar(unit);
    }
    return {id, unit, fittings, launch, hull, lanes, parked, mounts, radar, model, radius: 100 * unit};
}

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function alongRoute(p, {route}) {
    let best = Infinity;
    for (let i = 1; i < route.length; i++) {
        const a = route[i - 1].clone(), b = route[i];
        if (i === 1) a.addScaledVector(b.clone().sub(a).normalize(), -26);
        const line = b.clone().sub(a), t = THREE.MathUtils.clamp(p.clone().sub(a).dot(line) / line.lengthSq(), 0, 1);
        best = Math.min(best, flat(p, a.addScaledVector(line, t)));
    }
    return best;
}

// Shared with the integration test.
export function trafficClear(points, height, s) {
    for (const p of points) {
        for (const lane of s.lanes) if (p.y + height > lane.route[0].y - 8 && p.y < lane.route[0].y + 28
            && alongRoute(p, lane) < lane.half) return false;
        for (const {point, normal, radius} of s.mounts) {
            const d = p.clone().sub(point), along = d.dot(normal);
            if (along > -12 && d.addScaledVector(normal, -along).length() < radius) return false;
        }
        if (s.launch) {
            const {box, side, out} = s.launch, x = p.dot(side), z = p.dot(out);
            if (x > box.min.x && x < box.max.x && z > box.min.z && z < box.max.z
                && p.y + height > box.min.y && p.y < box.max.y) return false;
        }
        for (const {box} of s.parked) if (box.clone().expandByScalar(5).containsPoint(p)) return false;
        if (s.radar && flat(p, s.radar.point) < s.radar.radius && p.y + height > s.radar.point.y - 2) return false;
    }
    return true;
}
const grid = (size, step) => {
    const count = Math.max(1, Math.ceil(size / step));
    return Array.from({length: count + 1}, (_, i) => (i / count - .5) * size);
};
export function deckFits(site, [length, width, height], s, tolerance = .3) {
    const {point, yaw} = site, across = v(1, 0, 0).applyAxisAngle(UP, yaw), deep = v(0, 0, 1).applyAxisAngle(UP, yaw);
    const at = (x, y, z) => point.clone().addScaledVector(across, x).addScaledVector(deep, z).setY(point.y + y);
    const L = length + 2, W = width + 2, xs = grid(L, 3.2), zs = grid(W, 3.2);
    const edge = [];
    for (const x of [-L / 2, -L / 4, 0, L / 4, L / 2]) for (const z of [-W / 2, 0, W / 2]) edge.push(at(x, 0, z));
    if (!trafficClear(edge, height, s)) return false;
    const support = (x, z) => {
        const t = segmentStationHit(at(x, height, z), at(x, -1, z), s.hull);
        return t !== undefined && Math.abs(t * (height + 1) - height) <= tolerance;
    };
    for (const x of [-L / 2, 0, L / 2]) for (const z of [-W / 2, 0, W / 2]) if (!support(x, z)) return false;
    for (const x of xs) for (const z of zs) if (!support(x, z)) return false;
    // Thin posts and walls can stand between two vertical rays.
    for (const y of [.7, 1.8, 3.5, 6, height * .6, height - .5]) {
        if (y > height) continue;
        for (const z of grid(W, 1.6)) if (segmentStationHit(at(-L / 2, y, z), at(L / 2, y, z), s.hull, true) !== undefined) return false;
        for (const x of grid(L, 1.6)) if (segmentStationHit(at(x, y, -W / 2), at(x, y, W / 2), s.hull, true) !== undefined) return false;
    }
    return !coversFixture(s.fittings, point, across, deep, UP, length, width);
}
export function wallFits(site, [width, height, depth], s, tolerance = .3) {
    const {point, normal} = site, side = UP.clone().cross(normal).normalize();
    const at = (x, y, z) => point.clone().addScaledVector(side, x).addScaledVector(normal, z).setY(point.y + y + normal.y * z);
    const corners = [];
    for (const x of [-width / 2, 0, width / 2]) for (const z of [0, depth]) corners.push(at(x, -height / 2, z));
    if (!trafficClear(corners, height, s)) return false;
    for (const x of grid(width, 2.4)) for (const y of grid(height, 2.4)) {
        const t = segmentStationHit(at(x, y, depth), at(x, y, -1), s.hull);
        if (t === undefined || Math.abs(t * (depth + 1) - depth) > tolerance) return false;
    }
    for (const z of [1, 3, depth * .6, depth - .5]) for (const y of grid(height, 2)) {
        if (segmentStationHit(at(-width / 2, y, z), at(width / 2, y, z), s.hull, true) !== undefined) return false;
    }
    return !coversFixture(s.fittings, point, side, UP, normal, width, height);
}

async function fit(id) {
    const s = await surveyStation(id), {hull, unit, radius} = s;
    id = s.id;
    const sees = (eye, p) => segmentStationHit(eye, p, hull, true) === undefined;
    // What a pilot sees on final, over the pad and while flying around the port.
    const eyes = [];
    s.lanes.forEach(({route, player}) => {
        const pad = route[0], out = route.at(-1).clone().sub(route.at(-2)).normalize(), side = v(out.z, 0, -out.x);
        const start = route.at(-2);
        for (const [d, x, y, w] of [[45, 0, 9, 3], [160, 0, 14, 3], [300, 50, 45, 2], [300, -50, 45, 2], [650, 0, 60, 1]])
            eyes.push({p: start.clone().addScaledVector(out, d).addScaledVector(side, x).add(v(0, y, 0)), w: player ? w : w * .4});
        eyes.push({p: pad.clone().add(v(0, 7, 0)), w: player ? 4 : 1});
    });
    const OUTER = .35, outer = [];
    for (let i = 0; i < 8; i++) for (const pitch of [.28, .75, -.3])
        outer.push({p: v(Math.sin(i * Math.PI / 4) * Math.cos(pitch), Math.sin(pitch), Math.cos(i * Math.PI / 4) * Math.cos(pitch)).multiplyScalar(radius * 1.7), w: OUTER});
    const worth = p => {
        let sum = 0;
        for (const {p: eye, w} of eyes) { const d = eye.distanceTo(p); if (d < 1100 && sees(eye, p)) sum += w * Math.min(1, 160 / d); }
        for (const {p: eye, w} of outer) if (sees(eye, p)) sum += w * .5;
        return sum;
    };
    // Every level surface below a descending column of rays.
    const step = Math.max(7, radius / 75), floors = [];
    const stations = [[0, 0]];
    for (let x = -radius; x <= radius; x += step) for (let z = -radius; z <= radius; z += step) if (Math.hypot(x, z) < radius) stations.push([x, z]);
    // A finer set around the pads, where the deck meets the pilot.
    for (const lane of s.lanes) for (let x = -130; x <= 130; x += 6.5) for (let z = -130; z <= 130; z += 6.5)
        stations.push([lane.route[0].x + x, lane.route[0].z + z]);
    for (const [x, z] of stations) {
        let top = radius * 1.1;
        for (let layer = 0; layer < 9; layer++) {
            const span = top + radius * 1.1, t = segmentStationHit(v(x, top, z), v(x, top - span, z), hull);
            if (t === undefined) break;
            const y = top - t * span;
            if (top - y > 8 || layer === 0) floors.push({point: v(x, y, z), room: layer ? top - y : Infinity});
            top = y - .05;
        }
    }
    // Measure exactly the rounded positions that the table publishes.
    const snap = p => p.set(...p.toArray().map(n => Math.round(n / unit * 1000) / 1000 * unit));
    for (const floor of floors) snap(floor.point);
    // Four short rays reject roofs, stairs and ledges before the sight tests.
    const seen = new Set();
    const usable = floors.filter(({point: p, room}) => {
        const key = [p.x / 5, p.y, p.z / 5].map(Math.round).join();
        if (room < 8 || seen.has(key)) return false;
        seen.add(key);
        return trafficClear([p], 8, s) && [[6, 0], [-6, 0], [0, 6], [0, -6]].every(([x, z]) => {
            const t = segmentStationHit(v(p.x + x, p.y + 7, p.z + z), v(p.x + x, p.y - 1, p.z + z), hull);
            return t !== undefined && Math.abs(t * 8 - 7) < .3;
        });
    });
    const padDistance = p => Math.min(...s.lanes.map(l => p.distanceTo(l.route[0])));
    const yaws = [0, 90];
    for (const bay of STATION_TEMPLATES[id]?.bays ?? []) yaws.push(Math.round(Math.atan2(bay.outward[0], bay.outward[2]) * 180 / Math.PI));
    for (const n of [30, 45, 60]) yaws.push(n, n + 90);
    const headings = [...new Set(yaws.flatMap(n => [((n % 180) + 180) % 180, (((n + 90) % 180) + 180) % 180]))];
    const taken = [], result = [];
    const free = (p, reach) => taken.every(t => t.p.distanceTo(p) > t.reach + reach);
    function decks(kind, sizes, limit, rank, apart = 60, gap = 4) {
        const list = usable.map(f => ({...f, score: rank(f)})).filter(f => f.score > 0).sort((a, b) => b.score - a.score);
        let added = 0;
        for (const size of sizes) {
            if (added >= limit) break;
            const reach = Math.hypot(size[0], size[1]) / 2 + gap;
            for (const f of list) {
                if (added >= limit) break;
                if (f.room < size[2] || !free(f.point, reach)) continue;
                if (result.some(r => r.kind === kind && r.point.distanceTo(f.point) < apart)) continue;
                const yaw = headings.find(h => deckFits({point: f.point, yaw: h * Math.PI / 180}, size, s));
                if (yaw === undefined) continue;
                taken.push({p: f.point, reach});
                result.push({kind, point: f.point, yaw, size, open: f.room === Infinity});
                added++;
            }
        }
    }
    const scores = new Map();
    const value = (f, h) => {
        const key = f.point.toArray().map(Math.round).join() + h;
        if (!scores.has(key)) scores.set(key, worth(f.point.clone().add(v(0, h, 0))));
        return scores.get(key);
    };
    const near = f => padDistance(f.point) < 190;
    // One of each machine serves the pilot's own landing space. The others go
    // out on the open hull, well apart, where a fly-past finds them.
    const roof = f => f.room === Infinity && padDistance(f.point) > 90;
    decks('yard', WORKSITE_SIZES.yard, 1, f => near(f) ? value(f, 9) / (1 + padDistance(f.point) / 200) : 0);
    decks('loader', WORKSITE_SIZES.loader, 2, f => near(f) ? value(f, 3) / (1 + padDistance(f.point) / 120) : 0);
    decks('plant', WORKSITE_SIZES.plant, 1, f => near(f) ? value(f, 4) / (1 + padDistance(f.point) / 200) : 0);
    decks('yard', WORKSITE_SIZES.yard.slice(1), 2, f => roof(f) ? value(f, 9) : 0, 190);
    decks('plant', WORKSITE_SIZES.plant, 2, f => roof(f) ? value(f, 4) : 0, 190);
    // Flood masts belong to one berth. The lamps point at its deck centre.
    const goals = [...s.parked.filter(p => !p.moored).map(p => ({at: p.box.getCenter(v()).setY(p.box.min.y), wide: 24})),
        ...s.lanes.map(l => ({at: l.route[0].clone(), wide: 24}))].slice(0, 7);
    const pools = [];
    for (const {at, wide} of goals) {
        const hit = segmentStationHit(at.clone().add(v(0, 1.5, 0)), at.clone().add(v(0, -9, 0)), hull);
        if (hit === undefined) continue;
        const floor = at.clone().add(v(0, 1.5 - hit * 10.5, 0));
        const masts = [];
        for (const size of WORKSITE_SIZES.mast) for (const f of floors.map(f => ({...f, d: flat(f.point, floor)}))
            .filter(f => f.d > 20 && f.d < 78 && Math.abs(f.point.y - floor.y) < 9).sort((a, b) => a.d - b.d)) {
            if (masts.length === 2 || result.length + masts.length > 16) break;
            if (f.room < size[2] || !free(f.point, 5) || masts.some(m => flat(m.point, f.point) < 24)) continue;
            if (!deckFits({point: f.point, yaw: 0}, size, s)) continue;
            if (!sees(f.point.clone().add(v(0, size[2] - 1, 0)), floor.clone().add(v(0, 2, 0)))) continue;
            const aim = Math.atan2(floor.x - f.point.x, floor.z - f.point.z);
            masts.push({kind: 'mast', point: f.point, yaw: aim * 180 / Math.PI, size, reach: f.d});
            taken.push({p: f.point, reach: 5});
        }
        result.push(...masts);
        // A pool never bridges a gap in the deck.
        for (let r = masts.length ? wide : 0; r >= 9; r -= 3) {
            let level = true;
            for (let i = 0; i < 20 && level; i++) for (const q of [r, r * .55]) {
                const p = floor.clone().add(v(Math.sin(i * Math.PI / 10) * q, 0, Math.cos(i * Math.PI / 10) * q));
                const t = segmentStationHit(p.clone().add(v(0, .5, 0)), p.clone().add(v(0, -1, 0)), hull);
                if (t === undefined || Math.abs(t * 1.5 - .5) > .4) level = false;
            }
            if (level) { pools.push({point: floor, radius: r}); break; }
        }
    }
    // Bulkheads seen on final come first, then the outer hull.
    const walls = [];
    for (const {p: eye, w} of [...eyes, ...outer]) {
        for (let yaw = 0; yaw < 48; yaw++) for (let pitch = -4; pitch <= 5; pitch++) {
            const a = yaw * Math.PI / 24, b = pitch * .12;
            const ray = v(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
            const t = segmentStationHit(eye, eye.clone().addScaledVector(ray, radius * 3), hull);
            if (t === undefined) continue;
            const far = t * radius * 3, point = eye.clone().addScaledVector(ray, far);
            const probe = [v(0, .8, 0), v(ray.z, 0, -ray.x).normalize().multiplyScalar(.8)].map(d => {
                const from = eye.clone().add(d), k = segmentStationHit(from, from.clone().addScaledVector(ray, radius * 3), hull);
                return k === undefined ? undefined : from.addScaledVector(ray, k * radius * 3).sub(point);
            });
            if (!probe[0] || !probe[1]) continue;
            const normal = probe[0].cross(probe[1]).normalize();
            if (normal.dot(ray) > 0) normal.negate();
            if (Math.abs(normal.y) > .02) continue;
            normal.setY(0).normalize();
            walls.push({point, normal, inside: w !== OUTER, score: w * -normal.dot(ray) * Math.min(1, 140 / far)});
        }
    }
    for (const wall of walls) snap(wall.point);
    walls.sort((a, b) => b.score - a.score);
    let patches = 0;
    for (const inside of [true, false]) for (const size of WORKSITE_SIZES.patch) for (const wall of walls) {
        if (patches >= (inside ? 1 : 3)) break;
        if (wall.inside !== inside) continue;
        const reach = Math.hypot(size[0], size[1]) / 2 + 3;
        if (!free(wall.point, reach) || result.some(r => r.kind === 'patch' && r.point.distanceTo(wall.point) < 150)) continue;
        if (!wallFits(wall, size, s)) continue;
        taken.push({p: wall.point, reach});
        result.push({kind: 'patch', point: wall.point, yaw: Math.atan2(wall.normal.x, wall.normal.z) * 180 / Math.PI, size, open: !inside});
        patches++;
    }
    const round = (n, k = 1000) => Math.round(n * k) / k;
    const position = p => p.toArray().map(n => round(n / unit));
    return {metres: round(unit),
        sites: result.map(r => [r.kind, ...position(r.point), round(r.yaw, 100), ...r.size, r.kind === 'mast' ? round(r.reach, 10) : +r.open]),
        pools: pools.map(p => [...position(p.point), round(p.radius)])};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    if (args[0] === '--worker') {
        // One layout per message. The parent writes the only file.
        process.on('message', async id => process.send({id, result: await fit(id)}));
        process.send({});
    } else {
        const file = new URL('../../src/game/stationWorksites.generated.js', import.meta.url);
        const queue = args.length ? [...args] : [...layouts.keys()], total = queue.length;
        for (const id of queue) if (!layouts.has(id)) throw Error(`Unknown station layout ${id}`);
        const table = args.length ? {...(await import(file)).STATION_WORKSITES} : {};
        // Leave cores for the browser and the other tools on this machine.
        const jobs = Math.min(total, +(process.env.JOBS ?? Math.max(1, Math.floor(availableParallelism() * .6))));
        await Promise.all(Array.from({length: jobs}, () => new Promise((resolve, reject) => {
            const child = fork(fileURLToPath(import.meta.url), ['--worker'], {execArgv: process.execArgv});
            child.on('message', ({id, result}) => {
                if (id) {
                    table[id] = result;
                    const count = {};
                    for (const [kind] of result.sites) count[kind] = (count[kind] ?? 0) + 1;
                    console.log(id, result.metres, JSON.stringify(count), 'pools', result.pools.length);
                }
                const next = queue.shift();
                if (next) child.send(next); else child.disconnect();
            });
            child.on('exit', code => code ? reject(Error(`Fitting worker exited with ${code}`)) : resolve());
        })));
        const lines = Object.keys(table).sort().map(id => `    '${id}': {metres: ${table[id].metres}, sites: [\n`
            + table[id].sites.map(s => `        ${JSON.stringify(s)},\n`).join('') + `    ], pools: ${JSON.stringify(table[id].pools)}},`);
        await writeFile(file, `// Generated by tools/assets/fit-station-worksites.mjs. Normalized station GLB positions, before system yaw.\n`
            + `// Sites: kind, x, y, z, heading in degrees, length, width and height in metres.\n`
            + `// Masts add the distance to their berth. The others end in 1 under open sky and 0 below a roof.\n`
            + `export const STATION_WORKSITES = {\n${lines.join('\n')}\n};\n`);
    }
}
