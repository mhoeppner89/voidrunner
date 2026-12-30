// The outer reaches of the five career fields. Past the charted core the
// debris thins out towards clear space, with only a few pieces large enough
// to hide a ship. The core, its lanes and location.radius are not involved.
// Every save shares one layout, so ids and cover survive a reload.
import {Color, Euler, Group, BufferAttribute, BufferGeometry, InstancedMesh, MathUtils, Matrix4, Points, PointsMaterial, Quaternion, Sphere, Vector3, DynamicDrawUsage} from '../../vendor/three.module.min.js';
import {LOCATIONS, locationIdsForSystem, locationInstanceRadius} from './data.js';
import {FIELD_FRINGE, fieldLanes} from './fieldLanes.js';
import {CONVOY_POSITION, GRAVEYARD_CACHES} from './explorationData.js';
import {gateNormal} from './gateGeometry.js';
import {GRAVEYARD_MODEL_WRECKS} from './graveyardLayout.js';
import {randomBetween, seededRandom} from './random.js';
import {asteroidCollisionMesh, getAsteroidBaseMeshes, getGraveyardGeometry, graveyardCollisionMesh} from './worldData.js';

// Leave a clear moat around the core, where the old rim arrivals drop in,
// and end the last solid well inside the clearance edge.
const INNER = 500, OUTER = 600;
const CRUCIBLE = 'coppercut:crucible', ICE = 'keelworks:outer-ice-belt', KESTREL = 'kestrel-gap:kestrel-belt';
const none = Object.freeze([]);

// ---- Shared stock ----
// Each field repeats some twenty shapes under different rotations. Copies
// share one collision mesh and one search tree.
const rock = (shape, radius, scale, finish) => ({shape, radius, scale, finish});
const wreck = (kind, scale, finish = 'structure') => ({kind, scale, finish});
const STOCK = {
    shardbelt: {
        monolith: rock(2, 540, [.8, 1.62, .9], 'dark'), block: rock(0, 430, [1.35, .84, 1.05], 'dark'),
        splinter: rock(1, 260, [.4, 1.75, .5], 'dark'), blade: rock(3, 185, [.36, 1.8, .55], 'iron'),
        boulder: rock(0, 128, [1.1, .86, .95], 'iron'), lump: rock(2, 88, [.92, 1.15, 1], 'dark'),
        shard: rock(5, 62, [.5, 1.5, .7], 'iron'), frost: rock(6, 50, [1, .8, 1.1], 'ice'), chip: rock(4, 30, [1, .8, 1.2], 'iron'),
    },
    [CRUCIBLE]: {
        block: rock(0, 440, [1.28, .74, 1.42]), bench: rock(1, 350, [1.5, .44, 1.6]), buttress: rock(3, 300, [.8, 1.4, .9]),
        cinder: rock(2, 165, [1, .9, 1.1]), clinker: rock(1, 112, [1.12, .84, .95]), slag: rock(3, 74, [.95, 1.1, 1]),
        gob: rock(5, 46, [1.1, .85, 1]), chip: rock(6, 27, [1, 1, .9]),
    },
    [ICE]: {
        floe: rock(0, 470, [1.62, .22, 1.35]), raft: rock(2, 330, [1.55, .24, 1.2]), needle: rock(1, 350, [.36, 1.72, .5]),
        pane: rock(3, 172, [1.6, .24, 1.15]), spike: rock(1, 150, [.34, 1.8, .46]), brash: rock(0, 92, [1.2, .55, .95]),
        cake: rock(4, 60, [1.3, .4, 1.1]), chip: rock(7, 30, [1.1, .6, 1]),
    },
    [KESTREL]: {
        pillar: rock(2, 365, [.6, 1.7, .74]), lintel: rock(0, 350, [1.68, .52, .72]), stump: rock(3, 290, [.86, 1.05, .8]),
        rib: rock(1, 155, [.44, 1.75, .56]), knuckle: rock(0, 120, [1, .82, 1.05]), rubble: rock(3, 76, [1.1, .9, .9]),
        gravel: rock(7, 44, [1, .8, 1.2]), chip: rock(5, 27, [.9, 1.1, 1]),
    },
    'mourning-line': {
        armour: wreck('panel', [350, 96, 470]), deck: wreck('panel', [540, 120, 720]), plate: wreck('panel', [250, 78, 330]), strake: wreck('panel', [150, 70, 410], 'rust'),
        keel: wreck('girder', [54, 80, 1180]), rib: wreck('girder', [30, 46, 350]), frame: wreck('girder', [34, 50, 470]), strut: wreck('girder', [20, 30, 230]),
        tank: wreck('vessel', [128, 340, 128]), bell: wreck('engine', [170, 320, 170], 'metal'), engine: wreck('machinery', [390, 230, 520], 'machinery'),
        plant: wreck('machinery', [230, 74, 290], 'machinery'), crate: wreck('machinery', [92, 58, 118], 'machinery'),
        scrap: wreck('shard', [150, 160, 190], 'metal'), chip: wreck('shard', [56, 62, 74], 'metal'),
    },
};
export const KEELWORKS_ICE_TINT = 0x4ea2eb;
const TINT = {[CRUCIBLE]: 0x685149, [ICE]: KEELWORKS_ICE_TINT, [KESTREL]: 0x90725e, dark: 0x9e9fa8, iron: 0xd3cbbf, ice: 0x98d6ff};
const shapes = new Map();
function stock(field) {
    if (shapes.has(field)) return shapes.get(field);
    const list = Object.fromEntries(Object.entries(STOCK[field]).map(([name, row]) => {
        const mesh = row.kind ? graveyardCollisionMesh({...row}) : asteroidCollisionMesh({...row});
        return [name, {...row, name, mesh, reach: row.kind ? mesh.radius : mesh.maxReach}];
    }));
    shapes.set(field, list);
    return list;
}

// ---- Formations ----
// A frame has Z pointing out of the field. Rows are [stock, offset, turn].
const q = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z));
const wobble = (r, n) => randomBetween(r, -n, n);
const tail = (r, name, count, from, step, spread) => Array.from({length: count}, (_, i) =>
    [name, [wobble(r, spread), wobble(r, spread), from + i * step + wobble(r, step * .3)], q(r() * 6, r() * 6, r() * 6)]);

// These few places have enough mass to break a line of sight. A gap at least
// 250 wide always leads through or behind them.
const REFUGES = {
    shardbelt: [
        // One parent split by the blast. The halves lean apart over a slot.
        r => [['monolith', [-560, 0, 0], q(.12, .2, .2)], ['monolith', [590, 90, 60], q(-.1, 2.9, -.24)], ['splinter', [-130, 1010, 250], q(.4, 0, 1.1)],
            ['blade', [420, -850, 420], q(.9, .3, .2)], ...tail(r, 'boulder', 4, 850, 330, 420), ...tail(r, 'shard', 5, 700, 390, 520)],
        // Upright splinters stand around an open middle.
        r => [...Array.from({length: 6}, (_, i) => { const a = i * 1.047 + .2;
            return [i % 3 ? 'splinter' : 'monolith', [Math.cos(a) * 890, wobble(r, 130), Math.sin(a) * 890], q(wobble(r, .24), a, wobble(r, .24))]; }),
        ['block', [80, -1110, 0], q(.1, .4, .2)], ...tail(r, 'lump', 4, 1300, 280, 390)],
    ],
    [CRUCIBLE]: [
        // Two stepped spoil banks with a haul cut between them.
        r => [-1, 1].flatMap(side => [0, 1, 2].map(i => ['bench', [side * (650 + i * 280), -330 + i * 330, side * i * 160], q(.05, side * .16, side * .06)]))
            .concat([['buttress', [-930, -100, 790], q(.1, .3, .1)], ...tail(r, 'cinder', 5, 800, 300, 390)]),
        // A tip that slid: the block is still up, its spill runs away from it.
        r => [['block', [0, 0, 0], q(.18, .3, .1)], ['block', [-720, -330, 390], q(.4, 1.2, -.3)], ['bench', [510, 460, 380], q(-.3, .2, .4)],
            ...tail(r, 'cinder', 4, 740, 260, 300), ...tail(r, 'clinker', 5, 1450, 260, 380), ...tail(r, 'slag', 5, 2100, 270, 460)],
    ],
    [ICE]: [
        // Floes slipped like cards, with a sheltered layer between each pair.
        r => [...[0, 1, 2, 3].map(i => ['floe', [i * 290 - 430, i * 480 - 720, i * 170 - 250], q(.06 * i, .25 * i, .09)]),
            ['needle', [920, 80, 350], q(.2, 0, .3)], ...tail(r, 'pane', 4, 980, 340, 430)],
        // Needles frozen upright beneath a single raft.
        r => [...[[-650, -430], [-690, 480], [640, -510], [610, 420], [10, 850]].map(([x, z], i) => ['needle', [x, wobble(r, 90), z], q(wobble(r, .15), i, wobble(r, .15))]),
            ['floe', [0, 760, 0], q(.08, .3, -.06)], ['raft', [120, -790, 130], q(-.1, .8, .1)], ...tail(r, 'brash', 6, 1100, 230, 430)],
    ],
    [KESTREL]: [
        // A standing arch. The eye takes any ship that can reach it.
        r => [...Array.from({length: 7}, (_, i) => { const a = -.32 + i * .63;
            return [i % 2 ? 'pillar' : 'stump', [Math.cos(a) * 960, Math.sin(a) * 960, wobble(r, 90)], q(wobble(r, .14), wobble(r, .4), a)]; }),
        ...tail(r, 'knuckle', 5, 600, 340, 480)],
        // Ribs lean over one another along a curved spine.
        r => [...[0, 1, 2, 3].flatMap(i => [-1, 1].map(side => ['pillar', [side * 570 + i * i * 45, side * wobble(r, 80), i * 640 - 960], q(.1, .12 * i, side * .42)])),
            ['lintel', [30, 730, -560], q(.1, .5, 0)], ['lintel', [250, 740, 620], q(0, .9, .15)], ...tail(r, 'rubble', 4, 1400, 260, 420)],
    ],
    'mourning-line': [
        // Half a hull section, open below, with its deck still hanging inside.
        r => [...shell(r, 470, 7, 3), ['deck', [-40, -90, 60], q(.05, .2, .12)], ['engine', [150, 40, -330], q(.1, .3, .1)],
            ['keel', [30, 610, 120], q(.03, .02, .1)], ...tail(r, 'scrap', 5, 1000, 290, 430)],
        // Two decks and their machinery, burnt out and open at either end.
        r => [['deck', [0, 370, 40], q(.05, .1, .06)], ['deck', [120, -390, -90], q(-.05, .15, -.07)], ['deck', [-90, 350, -720], q(-.12, 0, .14)],
            ...[-1, 1].flatMap(i => [['keel', [i * 300, i * 40, -80], q(.04, .03, i * .3)], ['engine', [i * 460, -170 * i, 240 * i], q(.1, .2, i * .3)]]),
            ...[-1, 0, 1].map(i => ['frame', [i * 220, 0, 470], q(1.5, .1 * i, 0)]), ...[0, 1, 2].map(i => ['tank', [760 + i * 155, -40, 330], q(1.5, .2, 0)]), ...tail(r, 'crate', 5, 900, 260, 440)],
        // Drive section, thrown clear with its bells still in line.
        r => [...shell(r, 380, 5, 2), ['engine', [0, 110, 140], q(0, 0, .1)], ['engine', [-60, -130, -210], q(.1, .1, .3)], ...[-1, 0, 1].map(i => ['bell', [i * 370, i * 50, 960], q(1.5, .1 * i, .2)]),
            ['keel', [0, -330, 180], q(.04, 0, .2)], ...tail(r, 'plate', 3, 1550, 390, 420)],
    ],
};
// Curved hull plating over its ribs, open on the underside.
function shell(r, radius, count, rows) {
    const list = [], lost = Math.floor(r() * count);
    for (let row = 0; row < rows; row++) for (let i = 0; i < count; i++) {
        const a = (i - (count - 1) / 2) * .62, z = (row - (rows - 1) / 2) * 430;
        const at = d => [Math.sin(a) * d, Math.cos(a) * d];
        list.push(['rib', [...at(radius), z - 180], q(0, Math.PI / 2, 0).premultiply(q(0, 0, -a))]);
        if (i === lost && row || r() < .12) continue;
        list.push(['armour', [...at(radius + 62 + (i + row) % 2 * 16), z + wobble(r, 30)], q(wobble(r, .04), 0, -a + wobble(r, .07))]);
    }
    return list;
}
const arc = (r, name, radius, count, step, other = name) => Array.from({length: count}, (_, i) => { const a = i * step;
    return [i % 2 ? other : name, [Math.cos(a) * radius, wobble(r, 60), Math.sin(a) * radius], q(wobble(r, .4), -a, wobble(r, .4))]; });
const GROUPS = {
    shardbelt: [r => [['splinter', [0, 0, 0], q(.4, .1, .2)], ...tail(r, 'boulder', 2, 330, 260, 190), ...tail(r, 'shard', 3, 450, 230, 280)],
        r => [['blade', [-190, 0, 0], q(.1, 0, .5)], ['blade', [200, 40, 90], q(0, .4, -.5)], ...tail(r, 'chip', 4, 250, 190, 300)]],
    [CRUCIBLE]: [r => [['cinder', [0, 0, 0], q(.4, .1, .2)], ...arc(r, 'clinker', 520, 4, .42, 'slag'), ...arc(r, 'gob', 760, 4, .3)],
        r => [['buttress', [0, 0, 0], q(.5, .1, .2)], ...tail(r, 'slag', 4, 440, 210, 230)]],
    [ICE]: [r => [['raft', [0, 0, 0], q(.05, .1, .04)], ['pane', [620, 40, 130], q(.1, .7, 0)], ['pane', [190, -50, 610], q(0, 1.7, .1)], ...tail(r, 'cake', 4, 800, 200, 340)],
        r => [...arc(r, 'spike', 370, 5, .8), ...tail(r, 'chip', 3, 300, 180, 240)]],
    [KESTREL]: [r => [...arc(r, 'rib', 610, 5, .46, 'knuckle'), ...tail(r, 'gravel', 3, 700, 210, 300)],
        r => [['stump', [0, 0, 0], q(.3, .7, .2)], ['rib', [420, 90, 100], q(.2, 0, .9)], ...tail(r, 'rubble', 3, 450, 230, 260)]],
    'mourning-line': [r => [...[0, 1, 2].map(i => ['tank', [(i - 1) * 158, i * 12, i === 2 ? 210 : 0], q(1.57, .1 * i, 0)]), ['frame', [0, -170, 40], q(0, 1.5, 0)]],
        r => [['plant', [0, 0, 0], q(.2, .6, .3)], ['plate', [260, 160, 90], q(.4, .3, .8)], ['strut', [-190, 90, 180], q(.7, .2, 0)], ...tail(r, 'chip', 3, 380, 170, 220)],
        r => [['bell', [0, 0, 0], q(1.1, .4, .2)], ['strake', [340, 120, 250], q(.2, .5, .9)], ['scrap', [-230, 180, 390], q(.4, 1, .3)]]],
};
// Loose pieces, from the inner shoulder to the outer edge.
const STRAYS = {
    shardbelt: ['splinter', 'boulder', 'blade', 'boulder', 'lump', 'frost', 'shard', 'chip'],
    [CRUCIBLE]: ['buttress', 'cinder', 'cinder', 'clinker', 'clinker', 'slag', 'gob', 'chip'],
    [ICE]: ['raft', 'pane', 'spike', 'pane', 'brash', 'brash', 'cake', 'chip'],
    [KESTREL]: ['stump', 'rib', 'knuckle', 'rib', 'knuckle', 'rubble', 'gravel', 'chip'],
    'mourning-line': ['deck', 'plate', 'strake', 'tank', 'frame', 'scrap', 'crate', 'chip'],
};

// ---- Space that stays open ----
// Cones widen with the size of the port at the far end. They cover jumps in
// and out of every lane, the traffic between ports and the mission legs.
const reserves = new Map();
export function fringeReserves(field) {
    if (reserves.has(field)) return reserves.get(field);
    const site = LOCATIONS[field], origin = new Vector3(...site.position), edge = site.radius + FIELD_FRINGE;
    const list = [], local = p => new Vector3(...p).sub(origin);
    const cone = (id, from, axis, length, radius, slope = 0) => list.push({id, from, axis: axis.clone().normalize(), length, radius, slope});
    const ports = locationIdsForSystem(site.systemId).filter(id => id !== field).map(id => {
        const place = LOCATIONS[id], at = local(place.position);
        return {id, at, size: Math.max(place.radius, place.dockRadius ?? 0), near: at.length() < 35000, station: place.kind === 'station'};
    });
    // A drive can start from either end of a lane or anywhere between them.
    const zero = new Vector3(), starts = fieldLanes(field).flatMap(l => [0, .5, 1].map(f =>
        ({id: l.id, at: local(l.position).addScaledVector(new Vector3(...l.axis), l.length * f), radius: 560})));
    starts.push({id: field, at: zero, radius: 900});
    if (field === 'mourning-line') {
        // The survey, the rescues and the salvage work all jump to a wreck.
        for (const w of GRAVEYARD_MODEL_WRECKS) starts.push({id: w.id, at: new Vector3(...w.local), radius: 620});
        for (const p of [CONVOY_POSITION, ...GRAVEYARD_CACHES.map(c => c.position)]) if (p) starts.push({id: 'cache', at: local(p), radius: 420});
    }
    for (const lane of fieldLanes(field))
        cone(lane.id, local(lane.position), new Vector3(...lane.axis), edge * 2, 800, .035);
    for (const {id, at, size, near, station} of ports) {
        for (const start of starts) {
            if (start.at.lengthSq() > edge * edge) continue;
            const way = at.clone().sub(start.at), distance = way.length();
            const wide = near && start.at === zero ? (station ? 2000 : 1500) : start.radius;
            cone(start.id + ' > ' + id, start.at, way, Math.min(distance, edge * 2), wide, (size + 700) / Math.max(distance, 12000));
        }
        // Another place owns the collision grid inside its own zone.
        if (at.length() < edge + size + 5000)
            cone(id, at, new Vector3(0, 0, 1), 0, locationInstanceRadius(id) + (station ? 2600 : 1200));
    }
    // Freighters and patrols also cross on their way somewhere else.
    for (const [i, a] of ports.entries()) for (const b of ports.slice(i + 1)) {
        const way = b.at.clone().sub(a.at), distance = way.length();
        if (distance < 1) continue;
        cone(a.id + ' > ' + b.id, a.at, way, distance, 500 + Math.min(1600, Math.max(a.size, b.size) * .1));
    }
    // The old passage is flown by hand through its plane.
    for (const {id, at} of ports) if (LOCATIONS[id].discoveryRouteId && at.length() < edge) {
        const axis = gateNormal(LOCATIONS[id], new Vector3());
        for (const sign of [-1, 1]) cone(id + ' passage', at, axis.clone().multiplyScalar(sign), edge * 2, 700);
    }
    reserves.set(field, list);
    return list;
}
const across = new Vector3();
export function fringeClear(field, point, reach) {
    for (const {from, axis, length, radius, slope} of fringeReserves(field)) {
        const along = MathUtils.clamp(across.subVectors(point, from).dot(axis), 0, length), keep = radius + slope * along + reach;
        if (across.addScaledVector(axis, -along).lengthSq() < keep * keep) return false;
    }
    return true;
}

export const FRINGE_FIELDS = Object.keys(STOCK);

// ---- Layout ----
const layouts = new Map();
export function fieldFringe(field) {
    if (!STOCK[field] || !LOCATIONS[field]) return none;
    if (layouts.has(field)) return layouts.get(field);
    const site = LOCATIONS[field], parts = stock(field), pieces = [], taken = [];
    const start = site.radius + INNER, depth = FIELD_FRINGE - INNER - OUTER;
    const centre = new Vector3(), point = new Vector3(), turn = new Quaternion(), out = new Vector3(0, 0, 1), roll = new Quaternion();
    const angles = new Euler();
    function put(id, name, local, rotation, refuge) {
        const {mesh, reach, kind, shape, radius, scale, finish} = parts[name];
        const position = local.toArray().map((v, i) => v + site.position[i]);
        const piece = {id: field + '-fringe-' + id, fieldId: field, fringe: true, refuge, position, scale, finish, reach, moving: false,
            rotation: angles.setFromQuaternion(rotation).toArray().slice(0, 3), _collisionMesh: mesh};
        pieces.push(kind ? Object.assign(piece, {kind, halfExtents: mesh.halfExtents, collisionRadius: mesh.radius})
            : Object.assign(piece, {shape, radius, landmark: true, velocity: [0, 0, 0], rotationSpeed: [0, 0, 0]}));
    }
    // Even bearings with some jitter, so no side of the field is left bare.
    function bearing(r, index, count, attempt) {
        const y = 1 - 2 * (index + .5) / count, a = index * 2.399963 + attempt * 1.7, w = Math.sqrt(1 - y * y), j = .16 + attempt * .05;
        return centre.set(w * Math.cos(a) + wobble(r, j), y + wobble(r, j), w * Math.sin(a) + wobble(r, j)).normalize();
    }
    const free = (p, reach, gap) => p.length() - reach > start && p.length() + reach < start + depth && fringeClear(field, p, reach) &&
        taken.every(t => t.at.distanceToSquared(p) > (t.reach + reach + gap) ** 2);
    function place(label, builders, count, range, gap) {
        for (let i = 0; i < count; i++) {
            const r = seededRandom('fringe:' + field + ':' + label + ':' + i);
            const rows = builders[i % builders.length](r);
            const reach = Math.max(...rows.map(([name, p]) => Math.hypot(...p) + parts[name].reach));
            const wanted = range(i, r);
            for (let attempt = 0; attempt < 30; attempt++) {
                const at = bearing(r, i, count, attempt).clone();
                turn.setFromUnitVectors(out, at).multiply(roll.setFromAxisAngle(out, r() * 6.283)).multiply(q(wobble(r, .5), wobble(r, .5), 0));
                at.multiplyScalar(MathUtils.clamp(start + depth * wanted, start + reach + 1, start + depth - reach - 1));
                if (!free(at, reach, gap)) continue;
                taken.push({at, reach});
                for (const [n, [name, offset, own]] of rows.entries())
                    put(label + '-' + i + '-' + n, name, point.set(...offset).applyQuaternion(turn).add(at), turn.clone().multiply(own), label === 'refuge' ? i : undefined);
                break;
            }
        }
    }
    // Shuffle depth against bearing. The third dimension of the few large
    // hiding places should not wind around the field like a staircase.
    place('refuge', REFUGES[field], 10, i => .3 + .058 * ((i * 7 + 3) % 10), 1500);
    place('group', GROUPS[field], 34, (i, r) => .015 + .62 * r() ** 1.7, 260);
    const names = STRAYS[field], count = 300;
    for (let i = 0; i < count; i++) {
        const r = seededRandom('fringe:' + field + ':stray:' + i), fraction = r() ** 2.25;
        // Smaller scraps carry furthest. Large rock stays near the shoulder.
        const name = names[Math.min(names.length - 1, Math.floor((r() * .66 + fraction * .85) * names.length))], {reach} = parts[name];
        for (let attempt = 0; attempt < 6; attempt++) {
            const at = bearing(r, i, count, attempt).clone();
            at.multiplyScalar(start + reach + 1 + (depth - reach * 2 - 2) * fraction);
            if (!free(at, reach, 70)) continue;
            taken.push({at, reach});
            put('stray-' + i, name, at, q(r() * 6.283, r() * 6.283, r() * 6.283));
            break;
        }
    }
    layouts.set(field, pieces);
    return pieces;
}

// ---- Drawing ----
// Only pieces in view and larger than about a pixel reach the GPU. A piece
// grows out of that first pixel, so neither range nor speed makes one appear.
const VISIBLE = 72000, FULL = 52000;
export class FringeView {
    root = new Group();
    batches = [];
    sphere = new Sphere();
    constructor(field, {geometry = g => g, phone = false} = {}) {
        this.field = field;
        this.centre = new Vector3(...LOCATIONS[field].position);
        this.floor = phone ? 1.1 : .75;
        this.root.name = field + '-fringe';
        this.root.position.copy(this.centre);
        this.root.updateMatrix();
        this.root.matrixAutoUpdate = false;
        const groups = new Map(), pieces = fieldFringe(field);
        for (const piece of pieces) {
            const key = (piece.kind ?? piece.shape) + ':' + (piece.finish ?? field);
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(piece);
        }
        const position = new Vector3(), scale = new Vector3(), rotation = new Quaternion(), euler = new Euler(), matrix = new Matrix4(), tint = new Color();
        for (const [key, entries] of groups) {
            const {kind, shape, finish} = entries[0];
            const source = kind ? getGraveyardGeometry(kind) : getAsteroidBaseMeshes()[shape].geometry;
            const mesh = new InstancedMesh(geometry(source), undefined, entries.length);
            const matrices = new Float32Array(entries.length * 16), colors = kind ? undefined : new Float32Array(entries.length * 3);
            for (const [i, piece] of entries.entries()) {
                position.fromArray(piece.position).sub(this.centre);
                scale.fromArray(piece.scale).multiplyScalar(kind ? 1 : piece.radius);
                matrix.compose(position, rotation.setFromEuler(euler.set(...piece.rotation)), scale).toArray(matrices, i * 16);
                if (colors) tint.setHex(TINT[finish ?? field]).offsetHSL((i % 5 - 2) * .006, 0, (i % 7 - 3) * .018).toArray(colors, i * 3);
            }
            mesh.instanceMatrix.setUsage(DynamicDrawUsage);
            if (colors) mesh.setColorAt(0, tint);
            mesh.name = 'fringe-' + key;
            mesh.count = 0;
            mesh.visible = mesh.frustumCulled = mesh.matrixAutoUpdate = false;
            mesh.raycast = () => {};
            this.root.add(mesh);
            this.batches.push({mesh, entries, matrices, colors, finish: finish ?? field, shown: new Int16Array(entries.length).fill(-1), sizes: new Float32Array(entries.length)});
        }
        this.addDust(pieces, phone ? 240 : 480);
    }
    addDust(pieces, count) {
        const r = seededRandom('fringe-dust:' + this.field), points = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const {position, reach} = pieces[Math.floor(r() * pieces.length)], a = r() * 6.283, y = wobble(r, 1), w = Math.sqrt(1 - y * y);
            const d = reach + 40 + 900 * r() ** 2;
            points.set([position[0] - this.centre.x + d * w * Math.cos(a), position[1] - this.centre.y + d * y, position[2] - this.centre.z + d * w * Math.sin(a)], i * 3);
        }
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new BufferAttribute(points, 3));
        this.dust = new Points(geometry, new PointsMaterial({color: DUST[this.field], size: 6, transparent: true, opacity: .3, depthWrite: false, fog: false}));
        this.dust.name = this.field + '-fringe-dust';
        this.dust.matrixAutoUpdate = false;
        this.dust.raycast = () => {};
        this.root.add(this.dust);
    }
    // Borrow the core's finishes. The outskirts need no paint of their own.
    dress(finishFor) {
        for (const {mesh, finish} of this.batches) mesh.material = finishFor(finish) ?? mesh.material;
    }
    update(eye, frustum, pixels) {
        const away = eye.distanceTo(this.centre), near = 1 - MathUtils.smoothstep(away, FULL, VISIBLE);
        this.root.visible = near > 0;
        if (!near) return;
        this.dust.material.opacity = .3 * near;
        const {sphere, floor} = this;
        for (const {mesh, entries, matrices, colors, shown, sizes} of this.batches) {
            const target = mesh.instanceMatrix.array, paint = mesh.instanceColor?.array;
            let count = 0, first = Infinity, last = 0;
            for (let i = 0; i < entries.length; i++) {
                const {position, reach} = entries[i];
                sphere.center.set(position[0], position[1], position[2]);
                sphere.radius = reach;
                const size = reach * pixels / Math.max(1, sphere.center.distanceTo(eye));
                if (size <= floor || frustum && !frustum.intersectsSphere(sphere)) continue;
                const scale = Math.fround(near * MathUtils.smoothstep(size, floor, floor * 2.4));
                if (shown[count] !== i || sizes[count] !== scale) {
                    for (let k = 0; k < 16; k++) target[count * 16 + k] = matrices[i * 16 + k] * (k < 12 ? scale : 1);
                    if (paint) for (let k = 0; k < 3; k++) paint[count * 3 + k] = colors[i * 3 + k];
                    shown[count] = i;
                    sizes[count] = scale;
                    first = Math.min(first, count);
                    last = count + 1;
                }
                count++;
            }
            mesh.count = count;
            mesh.visible = count > 0;
            if (last > first) for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) if (attribute) span(attribute, first * attribute.itemSize, last * attribute.itemSize);
        }
    }
}
const DUST = {shardbelt: 0xb3a692, 'mourning-line': 0x8797a4, [CRUCIBLE]: 0xd89562, [ICE]: 0x82d0ff, [KESTREL]: 0xd5a878};
// Merge with a span the GPU has not taken yet.
function span(attribute, start, end) {
    for (const range of attribute.updateRanges) {
        start = Math.min(start, range.start);
        end = Math.max(end, range.start + range.count);
    }
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(start, end - start);
    attribute.needsUpdate = true;
}
