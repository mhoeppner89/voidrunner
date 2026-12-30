// Career's flight paths through the Mourning Line. Slabs of shed hull bank
// around the longer runs and leave the short crossings open. The wrecks, the
// salvage, the races and every mission point keep their old positions.
import { Matrix4, Quaternion, Vector3 } from '../../vendor/three.module.min.js';
import { LOCATIONS } from './data.js';
import {finishStartupWork} from './startupWork.js';
import { CONVOY_POSITION, GRAVEYARD_CACHES } from './explorationData.js';
import { GRAVEYARD_MODEL_WRECKS, graveyardModelPoint } from './graveyardLayout.js';
import { MAIL_SITES } from './nightMailSites.js';
import { raceBoostLayout } from './raceDynamics.js';
import { RACE_COURSES } from './racing.js';
import { randomBetween, seededRandom } from './random.js';
import { angles, box, fits, pieceBox, rotation } from './multiplayer/driftGeometry.js';
import { graveyardCollidersFor, graveyardCollisionMesh } from './worldData.js';

const FIELD = LOCATIONS['mourning-line'].position;
const HOME = 'helios-verge';
const toLocal = p => p.map((v, i) => v - FIELD[i]);
const toWorld = p => p.map((v, i) => v + FIELD[i]);
const vec = p => new Vector3(...p);
const up = new Vector3(0, 1, 0);
const hull = name => 'concord-' + name + '-wreck';
const wreckOf = name => GRAVEYARD_MODEL_WRECKS.find(w => w.id === hull(name));
const on = (name, p) => graveyardModelPoint(hull(name), p);
const along = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Physical ways out, in field coordinates. The axis points out of the field.
// The hollow lies far below the starboard cruiser with its armour to the core.
const exit = (id, local, axis, secluded = false) => Object.freeze({
    id, secluded, local: Object.freeze(local), position: Object.freeze(toWorld(local)),
    axis: Object.freeze(vec(axis).normalize().toArray()),
});
export const MOURNING_EXITS = Object.freeze([
    exit('north', [0, -520, -4350], [0, -.119, -.993]),
    exit('southeast', [3150, 1060, 2770], [.728, .245, .639]),
    exit('hollow', [1900, -1700, -1650], [.43, -.15, -.89], true),
    exit('service', [-1650, 1150, -2790], [-.65, .24, -.72], true),
]);
// Scan stations are viewing positions, independent of the salvagers' drill
// sites. The frigate, Paul and the incoming lead pilot are 1,000 km apart.
export const SURVEY_ROUTE = [
    [1350,-100,-3150], [3020,430,-2600], [2660,1230,-2120],
    [760,1060,-1740], on('carrier',[0,.21,.36]),
];
export const SURVEY_FIXES = SURVEY_ROUTE.map(toWorld);
const pirates = [2300,2030,-1640];
export const RESCUE_ENTRY = toWorld(pirates);
// The open lanes also run a thousand units back into the field.
export const EXIT_CLEARANCE = 260, EXIT_LANE_RADIUS = 175, EXIT_LANE_OUT = 450;
const exitLaneIn = ({ secluded }) => secluded ? 300 : 1000;

// The covered runs hug the hulls and pass through their breaks. An open run
// joins the same two wrecks over bare space, and is always the shorter one.
const COVERED = 75, OPEN = 135;
const run = (id, covered, ...points) => Object.freeze({ id, covered, points: Object.freeze(points) });
const carrier = [-563, 865, -1799], battleship = [420, -625, 1968];
const starboard = [2842, 960, -1488], port = [-2958, -547, 1200];
const hollow = MOURNING_EXITS[2].local;
export const MOURNING_RUNS = Object.freeze([
    run('core', false, carrier, [-268, 1010, -1009], [110, 1225, -260], [450, 330, 1360], battleship),
    run('spine', true, carrier, [-268, 1010, -1009], [-130, 820, -620], [-530, 520, -120], [-795, 135, 210],
        [-675, -480, 600], [-214, -781, 1136], [-386, -838, 2563], [240, -560, 2690], battleship),
    run('bow', false, carrier, [-676, 1045, -2090], [110, 1170, -2410], [2260, 936, -1746], starboard),
    run('shoal', true, carrier, [-716, 1030, -2197], [-1450, 980, -1810], [-1494, 796, -2341], [-275, 814, -2801],
        [645, 475, -2340], [1510, 780, -2160], [2260, 936, -1746], starboard),
    run('keel', false, battleship, [-890, -120, 2070], [-2120, -140, 2170], [-2626, -503, 1497], port),
    run('undertow', true, battleship, [-398, -650, 1869], [-630, -500, 1200], [-1140, -1000, 880],
        [-1770, -1320, 1230], [-2260, -1060, 1560], [-2626, -503, 1497], port),
    run('north', false, carrier, [-872, 1097, -2607], [0, -458, -3829], [0, -520, -4350]),
    run('north-lee', true, carrier, [-872, 1097, -2607], [-1398, 797, -2378], [-1640, 820, -2940],
        [-1420, 190, -3420], [-620, -550, -3520], [0, -458, -3829], [0, -520, -4350]),
    run('southeast', false, battleship, [460, 380, 1770], [1760, 900, 2260], [2768, 931, 2434], [3150, 1060, 2770]),
    run('southeast-lee', true, battleship, [1144, -545, 2059], [1064, -774, 2795], [1470, -530, 3400],
        [2310, 40, 3310], [2470, 670, 2770], [2768, 931, 2434], [3150, 1060, 2770]),
    run('hollow-north', true, starboard, [3230, 1100, -1325], [3458, 899, -1628], [3340, 550, -2480],
        [3070, -120, -2540], [2560, -980, -2250], hollow),
    run('hollow-drop', true, [645, 475, -2340], [900, -450, -2420], [1350, -1250, -2150], hollow),
    run('hollow-south', true, [2090, -950, 3000], [2800, -1460, 1170], [2720, -1850, -480], hollow),
    run('flank', false, starboard, [2651, 1072, -1099], [2400, 100, -100], [2250, -1100, 1500], [2090, -950, 3000]),
]);

// Everything a mission, race or drop already relies on. Each entry is a
// swept sphere. No added plate may enter one, whatever the save seed draws.
let reserved;
export function mourningReserves() {
    if (reserved) return reserved;
    const list = reserved = [];
    const keep = (id, a, b, r) => list.push({ id, a: vec(a), b: vec(b), r });
    const spot = (id, p, r) => keep(id, p, p, r);
    const bearings = [];
    for (const site of Object.values(LOCATIONS)) {
        if (site.systemId !== HOME || site.id === 'mourning-line') continue;
        const d = vec(toLocal(site.position));
        // The old passage lies inside the field, so no drive ever starts there.
        if (d.length() > 6000) bearings.push(d.normalize());
    }
    const beyond = (p, d, n) => vec(p).addScaledVector(d, n).toArray();

    spot('entry pocket', [0, 0, 0], 500);
    for (const d of bearings) {
        const p = wreckOf('battleship').local;
        keep('rim arrival', beyond([0, 0, 0], d, 4500), beyond([0, 0, 0], d, 5700), 330);
        keep('arrival', beyond(p, d, 1500), beyond(p, d, 2080), 395);
        keep('arrival view', beyond(p, d, 1500), p, 170);
    }
    // Retain legacy checkpoint corridors for careers already en route.
    const fixes = ['battleship', 'frigate-beta', 'cruiser-alpha', 'cruiser-beta', 'carrier']
        .map(name => on(name, [0, .3, .55]));
    for (const [i, p] of fixes.entries()) {
        spot('survey fix', p, i === 2 ? 420 : 250);
        if (i) keep('survey leg', fixes[i - 1], p, 100);
        for (const d of bearings) keep('survey drive', p, beyond(p, d, 5600), 48);
    }
    // The fleet crosses in front of the open flight deck.
    const deck = (x, y, z) => {
        const { local, rotation: turn } = wreckOf('carrier');
        return new Vector3(x, y, z).applyQuaternion(rotation(turn)).add(vec(local)).toArray();
    };
    const lookout = deck(0, 115, -185);
    keep('fleet pass', deck(-2150, 14, -743), deck(3500, 14, -743), 310);
    for (const x of [-560, -180, 200, 620]) keep('fleet view', lookout, deck(x, 14, -743), 120);

    // The Last Call. The drop, the screen of capitals and the cutters above
    // the bridge share one open volume. Paul's fight runs on to Cairn.
    const flagship = wreckOf('battleship').local;
    const nearFlagship = (x, y, z) => [flagship[0] + x, flagship[1] + y, flagship[2] + z];
    keep('flagship approach', nearFlagship(1600, 200, 500), nearFlagship(760, 480, 170), 640);
    keep('flagship cutters', nearFlagship(480, 330, 60), nearFlagship(480, 900, 200), 330);
    const paul = vec(wreckOf('frigate-epsilon').local).add(new Vector3(-480, 220, 320)).toArray();
    spot('Paul', paul, 1000);
    keep('Paul to Cairn', paul, toLocal(LOCATIONS.cairn.position), 560);

    const safe = toLocal(MAIL_SITES.safe.position), mouth = toLocal(MAIL_SITES.safe.surfaceArrival);
    keep('archive', safe, mouth, 135);
    keep('archive approach', mouth, beyond(mouth, vec(MAIL_SITES.safe.surfaceNormal), 1500), 190);
    for (const d of bearings) keep('archive drive', mouth, beyond(mouth, d, 5600), 48);
    for (const cache of GRAVEYARD_CACHES) spot('hidden cargo', toLocal(cache.position), 210);
    spot('convoy', toLocal(CONVOY_POSITION), 560);
    const passage = toLocal(LOCATIONS[HOME + '--keelward-point'].position);
    spot('Keelward passage', passage, 1100);
    for (const d of bearings) keep('Keelward drive', passage, beyond(passage, d, 5600), 60);

    // Past a marker the way to every port is open. The drive will not start
    // toward metal, and a hunted pilot has no time to look for a gap.
    for (const { local, axis } of MOURNING_EXITS) for (const n of [0, 200, EXIT_LANE_OUT]) {
        const from = beyond(local, vec(axis), n);
        for (const d of bearings) keep('exit drive', from, beyond(from, d, 5600), 60);
    }

    for (const wreck of GRAVEYARD_MODEL_WRECKS) {
        const at = p => graveyardModelPoint(wreck.id, p);
        for (const { center: [x, y], openingHalfWidth, halfLength } of wreck.passages ?? []) {
            const z = halfLength + .2;
            keep('break', at([x, y, -z]), at([x, y, z]), openingHalfWidth * wreck.scale);
        }
        if (wreck.interior) {
            const { center: [x, y, z], halfLength, halfHeight } = wreck.interior, end = halfLength + 300 / wreck.scale;
            keep('bay', at([x - end, y, z]), at([x + end, y, z]), halfHeight * wreck.scale);
        } else spot('escort', wreck.local, wreck.class === 'frigate' ? 215 : 70);
    }
    for (const course of Object.values(RACE_COURSES)) {
        if (course.zone !== 'mourning-line') continue;
        const line = course.localPoints;
        for (let i = 1; i < line.length; i++) keep('race', line[i - 1], line[i], 170);
        const start = vec(line[0]), back = start.clone().sub(vec(line[1])).setLength(420).add(start);
        keep('race grid', line[0], back.toArray(), 190);
        for (const p of raceBoostLayout(line)) {
            keep('race boost', p.approach, p.position, 80);
            keep('race boost', p.position, p.rejoin, 80);
        }
    }
    for (const body of list) {
        body.a.add(vec(FIELD));
        body.b.add(vec(FIELD));
    }
    return reserved;
}

const surveyLanes = [
    ...SURVEY_ROUTE.map((b,i)=>({id:'survey flight',a:i?SURVEY_ROUTE[i-1]:[0,-480,-4015],b,r:105})),
    {id:'rescue flight',a:pirates,b:SURVEY_ROUTE[2],r:205},
    {id:'rescue fight',a:SURVEY_ROUTE[2],b:SURVEY_ROUTE[2],r:350},
    {id:'hangar approach',a:SURVEY_ROUTE[4],b:on('carrier',[-.55,.125,-.2]),r:80},
    {id:'carrier service',a:on('carrier',[-.55,.125,-.2]),b:MOURNING_EXITS[3].local,r:90},
];
let lanes;
export function mourningLanes() {
    if (lanes) return lanes;
    lanes = [];
    const keep = (id, a, b, r) => lanes.push({ id, a: vec(toWorld(a)), b: vec(toWorld(b)), r });
    for(const lane of surveyLanes)keep(lane.id,lane.a,lane.b,lane.r);
    for (const { id, points, covered } of MOURNING_RUNS)
        for (let i = 1; i < points.length; i++) keep(id, points[i - 1], points[i], covered ? COVERED : OPEN);
    for (const gate of MOURNING_EXITS) {
        const { id, local, axis } = gate, at = n => local.map((v, i) => v + axis[i] * n);
        keep(id, local, local, EXIT_CLEARANCE);
        keep(id, at(-exitLaneIn(gate)), at(EXIT_LANE_OUT), EXIT_LANE_RADIUS);
        keep(id, local, at(2600), 120);
    }
    return lanes;
}

// Pieces use the shapes and finishes the graveyard already draws. A frame has
// Z along the lane, Y away from it and its origin on the lane itself.
const FINISH = { shard: 'metal', engine: 'metal' };
const turned = turn => Array.isArray(turn) ? rotation(turn) : turn;
function assembly(id, frame) {
    const pieces = [];
    const put = (name, kind, offset, scale, turn = [0, 0, 0], finish = FINISH[kind] ?? 'structure') => {
        const piece = {
            id: 'mourning-' + id + '-' + name, kind, finish, scale, moving: false, drift: [0, 0, 0], spin: [0, 0, 0],
            position: vec(offset).applyQuaternion(frame.q).add(frame.origin).add(vec(FIELD)).toArray(),
            rotation: angles(frame.q.clone().multiply(turned(turn))),
        };
        const mesh = graveyardCollisionMesh(piece);
        piece.halfExtents = [...mesh.halfExtents];
        piece.collisionRadius = mesh.radius;
        pieces.push(piece);
    };
    return { pieces, put };
}
function frameOn(origin, direction, side) {
    const z = direction.clone().normalize();
    const y = vec(side).projectOnPlane(z).normalize();
    return { origin, q: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z)) };
}
function frameAt(id, leg, fraction, side) {
    const { points } = MOURNING_RUNS.find(r => r.id === id);
    const a = vec(points[leg]), b = vec(points[leg + 1]);
    return frameOn(a.clone().lerp(b, fraction), b.clone().sub(a), side);
}

// A curved length of outer hull with the pilot on the inside. Overlapping
// armour lies behind the ribs, stringers and pipework that carried it. The
// ribs run past the torn plating at both ends.
function shell(id, frame, random, { radius = 170, arc = 110, length = 620, rows = 2, bare = .1 } = {}) {
    const { pieces, put } = assembly(id, frame);
    const open = arc * Math.PI / 180, n = Math.max(2, Math.round(open / .63)), step = open / n;
    const angleOf = i => (i + .5) * step - open / 2;
    const polar = (angle, r, z) => [Math.sin(angle) * r, Math.cos(angle) * r, z];
    const span = length / rows, width = 2 * radius * Math.tan(step / 2) * 1.2;
    const worn = Math.floor(random() * n);
    for (let row = 0; row < rows; row++) for (let i = 0; i < n; i++) {
        const angle = angleOf(i), long = span * randomBetween(random, 1.02, 1.36);
        const shift = randomBetween(random, -.12, .12) * span, wide = width * randomBetween(random, .97, 1.14);
        const tilt = randomBetween(random, -.05, .05), roll = randomBetween(random, -.08, .08);
        const open = random() < bare, fitted = random();
        // One strake along the shell has lost its paint.
        const finish = i === worn || random() < .1 ? 'rust' : 'structure';
        if (!open) put('plate-' + row + '-' + i, 'panel', polar(angle, radius + 44 + (i + row) % 2 * 15, (row + .5) * span - length / 2 + shift),
            [wide, 82, long], [tilt, 0, -angle + roll], finish);
        if (!open && fitted < .3) put('plant-' + row + '-' + i, 'machinery', polar(angle, radius + 21, (row + .5) * span - length / 2 + shift),
            [width * randomBetween(random, .4, .62), 30, span * randomBetween(random, .24, .42)], [0, 0, -angle], 'machinery');
    }
    const across = rotation([0, Math.PI / 2, 0]), ribs = rows * 2, inner = radius + 6;
    for (let k = 0; k <= ribs; k++) {
        // Now and then a rib has sprung and hangs clear of its neighbours.
        const z = (k / ribs - .5) * length * 1.06, heavy = k % 2 === 0, bent = randomBetween(random, -.05, .05);
        for (let i = 0; i < n; i++) if (heavy || random() > .16) put('rib-' + k + '-' + i, 'girder',
            polar(angleOf(i), inner + (heavy ? 0 : 9), z + bent * i * 30), [heavy ? 20 : 12, heavy ? 34 : 22, 2 * inner * Math.tan(step / 2) * 1.12],
            rotation([0, 0, -angleOf(i)]).multiply(across), heavy ? 'structure' : 'metal');
    }
    for (let i = 0; i < n; i += 2) {
        const angle = angleOf(i) + step * .5 * (i ? 1 : -1);
        put('stringer-' + i, 'girder', polar(angle, radius + 27, randomBetween(random, -.1, .1) * length),
            [14, 24, length * randomBetween(random, 1.1, 1.36)], [randomBetween(random, -.02, .02), 0, -angle], i % 4 ? 'rust' : 'metal');
    }
    const lip = random() < .5 ? -1 : 1, edge = lip * open / 2;
    put('peel', 'shard', polar(edge + lip * .3, radius + 94, randomBetween(random, -.3, .3) * length),
        [width * .9, 150, span * .85], [-.1, -.2 * lip, -edge - lip * .8]);
    return pieces;
}

// A broken deck block: machinery sandwiched between two torn plates.
function slab(id, frame, random, { size = 420, lift = 0 } = {}) {
    const { pieces, put } = assembly(id, frame), sign = random() < .5 ? -1 : 1;
    put('core', 'machinery', [0, lift, 0], [size * .72, 58, size], [0, 0, 0], 'machinery');
    put('deck', 'panel', [size * .04 * sign, lift + 44, size * .06], [size * .98, 92, size * 1.2], [.03, .06, -.04]);
    put('keel', 'panel', [-size * .07 * sign, lift - 44, -size * .05], [size * .9, 84, size * 1.08], [-.04, -.1, .05]);
    for (const [i, x] of [-.29, 0, .29].entries())
        put('beam-' + i, 'girder', [size * x, lift, size * randomBetween(random, .3, .52)], [22, 32, size * randomBetween(random, .5, .95)],
            [randomBetween(random, -.09, .09), randomBetween(random, -.12, .12), 0]);
    put('flap', 'shard', [sign * size * .52, lift + 40, -size * .22], [size * .5, 150, size * .6], [.1, .2, sign * .8]);
    return pieces;
}

// Reaction tanks still racked together, with one shaken half out.
function tanks(id, frame, random, { size = 90, lift = 0, count = 4 } = {}) {
    const { pieces, put } = assembly(id, frame), lying = rotation([Math.PI / 2, 0, 0]);
    const wide = size * 1.12;
    for (let i = 0; i < count; i++) {
        const loose = i === count - 1, x = (i % 2 - .5) * wide, y = lift + (Math.floor(i / 2) - .5) * wide;
        put('tank-' + i, 'vessel', [x, y, loose ? size * 1.4 : randomBetween(random, -.2, .2) * size],
            [size, size * randomBetween(random, 2.5, 3.1), size], loose ? rotation([.22, -.18, 0]).multiply(lying) : lying);
    }
    for (const [i, z] of [-.9, .7].entries()) {
        put('cradle-' + i, 'girder', [0, lift - wide * 1.08, z * size], [18, 26, wide * 2.7], [0, Math.PI / 2, 0]);
        put('strap-' + i, 'girder', [wide * 1.08, lift, z * size], [16, 22, wide * 2.5], [Math.PI / 2, 0, 0]);
    }
    return pieces;
}

// Drive bells shed in a row, big enough to dive through the largest one.
function bells(id, frame, random, { size = 105, lift = 0, count = 3 } = {}) {
    const { pieces, put } = assembly(id, frame);
    for (let i = 0; i < count; i++) {
        const r = size * (1 - i * .2), z = (i - (count - 1) / 2) * size * 2.35;
        put('bell-' + i, 'engine', [randomBetween(random, -.5, .5) * size, lift + randomBetween(random, -.3, .3) * size, z],
            [r, r * 1.9, r], [randomBetween(random, .9, 1.9), randomBetween(random, -.7, .7), randomBetween(random, -.5, .5)]);
    }
    put('mount', 'machinery', [size * 1.5, lift, 0], [size * 1.1, size * .8, size * 1.5], [.3, .2, -.4], 'machinery');
    put('thrust-frame', 'girder', [size * .9, lift - size * .9, 0], [22, 32, size * count * 2.3], [.05, .08, .4]);
    return pieces;
}
const KINDS = { shell, slab, tanks, bells };

// Permanent geography, drawn from fixed streams so every save shares it.
// Sides point from the lane to the metal, in field axes.
const place = (id, leg, fraction, side, kind = 'shell', options) => ({ id, leg, fraction, side, kind, options });
export const MOURNING_LANDMARKS = Object.freeze([
    // The nave beside the core: a hull section reduced to its frames.
    place('spine', 4, .5, [-.2, -.6, -.8], 'shell', { arc: 300, radius: 190, length: 780, rows: 3, bare: .42 }),
    place('spine', 2, .6, [-.8, .5, -.4], 'shell', { arc: 165, length: 600 }),
    place('spine', 3, .3, [-.4, .7, .5], 'shell', { arc: 110, length: 420 }),
    place('spine', 5, .27, [-.8, -.2, .6], 'shell', { arc: 150, length: 520 }),
    place('shoal', 4, .78, [.2, -.4, -.9], 'shell', { arc: 150, length: 560 }),
    place('shoal', 5, .53, [.2, -.6, -.1], 'shell', { arc: 200, length: 800, rows: 3 }),
    place('shoal', 6, .35, [.3, -.6, -.4], 'shell', { arc: 165, length: 680 }),
    place('undertow', 2, .3, [-.5, .8, -.3], 'shell', { arc: 170, length: 600 }),
    place('undertow', 3, .45, [0, 1, .35], 'shell', { arc: 170, length: 720, rows: 3 }),
    place('undertow', 3, .55, [0, -1, -.2], 'bells', { lift: 330, size: 130 }),
    place('undertow', 4, .3, [-.7, -.5, -.6], 'shell', { arc: 130, length: 460 }),
    place('undertow', 5, .2, [-.8, -.6, -.1], 'shell', { arc: 105, length: 420 }),
    place('north-lee', 2, .8, [-.6, -.6, .3], 'shell', { arc: 110, length: 420 }),
    place('north-lee', 3, .45, [-.7, -.4, .2], 'shell', { arc: 200, length: 720, rows: 3 }),
    place('north-lee', 4, .3, [-.1, 0, -1], 'shell', { arc: 150, length: 640 }),
    place('north-lee', 4, .74, [.2, -.6, 1], 'shell', { arc: 130, length: 560 }),
    place('north-lee', 5, .2, [-.1, -.9, -.5], 'shell', { arc: 130, length: 440 }),
    place('southeast-lee', 2, .8, [-.6, .8, .1], 'shell', { arc: 105, length: 460 }),
    place('southeast-lee', 3, .3, [-.4, .7, .5], 'shell', { arc: 160, length: 640 }),
    place('southeast-lee', 3, .75, [.5, -.7, .4], 'tanks', { lift: 300, size: 118, count: 6 }),
    place('southeast-lee', 4, .4, [.6, .3, .5], 'shell', { arc: 170, length: 700 }),
    place('hollow-north', 2, .75, [-.5, .8, -.3], 'shell', { arc: 115, length: 460 }),
    place('hollow-north', 3, .5, [-.9, .4, -.2], 'shell', { arc: 150, length: 600 }),
    place('hollow-north', 4, .35, [-.7, .4, -.3], 'shell', { arc: 180, length: 740, rows: 3 }),
    place('hollow-north', 5, .3, [-.5, .8, .4], 'shell', { arc: 130, length: 600 }),
    place('hollow-drop', 0, .5, [.3, 0, 1], 'shell', { arc: 180, length: 700 }),
    place('hollow-drop', 1, .38, [-.4, 0, .9], 'shell', { arc: 190, length: 720, rows: 3 }),
    place('hollow-south', 0, .6, [.9, -.1, .4], 'shell', { arc: 150, length: 700 }),
    place('hollow-south', 0, .88, [.9, .5, .2], 'slab', { lift: 260, size: 430 }),
    place('hollow-south', 1, .28, [-.6, .5, -.1], 'shell', { arc: 200, length: 760, rows: 3 }),
    place('hollow-south', 1, .72, [-1, .6, 0], 'shell', { arc: 150, length: 720 }),
    place('hollow-south', 2, .35, [.1, 1, .1], 'shell', { arc: 150, length: 680 }),
]);

export function landmarks() {
    const pieces = [];
    for (const [i, { id, leg, fraction, side, kind, options }] of MOURNING_LANDMARKS.entries()) {
        const name = id + '-' + leg + '-' + i;
        pieces.push(...KINDS[kind](name, frameAt(id, leg, fraction, side), seededRandom('mourning-line:' + name), options));
    }
    const atExit = (gate, distance, side) => {
        const { local, axis } = gate;
        return frameOn(vec(local).addScaledVector(vec(axis), distance), vec(axis), side);
    };
    const [north, southeast, hollow] = MOURNING_EXITS;
    // A separated drive and a broken section of the second cruiser frame
    // the two survey stops between the intact landmarks.
    pieces.push(...bells('survey-drive', frameOn(vec(SURVEY_ROUTE[0]),vec([1,0,.4]).normalize(),[0,-1,0]),
        seededRandom('survey-drive'), {lift:340,size:105,count:2}));
    pieces.push(...shell('survey-hull', frameOn(vec(SURVEY_ROUTE[3]),vec([-1,0,.12]).normalize(),[0,1,0]),
        seededRandom('survey-hull'), {radius:320,arc:155,length:530,rows:2,bare:.03}));
    // Half a bow curves over the northern lane and stops short of the buoys.
    pieces.push(...shell('north-bow', atExit(north, -640, [.92, -.38, .05]), seededRandom('north-bow'),
        { radius: 330, arc: 150, length: 760, rows: 2, bare: .05 }));
    // The southeastern lane passes a tender in the order it broke: drive, tanks, hull.
    pieces.push(...bells('southeast-drive', atExit(southeast, -1160, [.66, 0, -.75]), seededRandom('tender-drive'), { lift: 440, size: 130, count: 2 }));
    pieces.push(...tanks('southeast-tanks', atExit(southeast, -880, [-.18, .97, -.16]), seededRandom('tender-tanks'), { lift: 420, size: 150, count: 6 }));
    pieces.push(...shell('southeast-hull', atExit(southeast, -250, [-.18, .97, -.16]), seededRandom('tender'),
        { radius: 340, arc: 110, length: 640, rows: 2, bare: .05 }));
    // The hollow is the lower half of a burnt-out magazine.
    const inward = vec(hollow.local).negate().normalize();
    pieces.push(...shell('hollow-cradle', atExit(hollow, -200, [.59, -.7, .4]), seededRandom('hollow'),
        { radius: 330, arc: 200, length: 800, rows: 2, bare: .05 }));
    // One great deck block stands where the open middle would look straight in.
    const shield = frameOn(vec(hollow.local).addScaledVector(inward, 850), up.clone().cross(inward).cross(inward), inward.toArray());
    shield.q.multiply(rotation([.35, 0, 0]));
    pieces.push(...slab('hollow-shield', shield, seededRandom('hollow-shield'), { size: 560 }));
    return pieces;
}

// Each secondary cluster has a fixed shape and a few possible positions
// along its run. A whole assembly moves together, or stays where it was.
function* clusters(random) {
    for (const { id, covered, points } of MOURNING_RUNS) {
        if (!covered) continue;
        for (let leg = 1; leg < points.length - 1; leg++) {
            const fraction = randomBetween(random, .15, .85), turn = random() * Math.PI * 2, kind = random();
            const seed = random(), distance = randomBetween(random, 330, 560);
            if (random() < .22) continue;
            yield attempt => {
                const frame = frameAt(id, leg, fraction, [Math.sin(1.3), Math.cos(1.3), .4]);
                frame.q.multiply(rotation([0, 0, turn + attempt * 1.9]));
                const options = kind < .45 ? { lift: distance, size: 300 + 180 * seed }
                    : kind < .75 ? { lift: distance, size: 62 + 40 * seed, count: 4 } : { lift: distance, size: 70 + 45 * seed, count: 2 };
                const name = id + '-' + leg + '-drift';
                return KINDS[kind < .45 ? 'slab' : kind < .75 ? 'tanks' : 'bells'](name, frame, seededRandom(name + seed), options);
            };
        }
    }
}

// Salvage moves with the seed. Leave room to fly up to every piece, and the
// whole measured approach to the prologue's recorder.
function* salvageSpace(wreckNodes) {
    let recorder = false;
    for (const node of wreckNodes) {
        if (node.combatLoot || (node.instanceId ?? 'mourning-line') !== 'mourning-line') continue;
        const first = !recorder && node.zone === 'frigate-alpha' && !node.insideWreckId;
        recorder ||= first;
        const p = vec(node.position);
        yield { id: node.id, a: p, b: p, r: first ? 330 : 95 + node.radius * 2 };
    }
}
// A career saved before this layout can hold a ship or loot where metal now
// stands. Leave out just the plate that would close over it.
function* savedSpace({ player, world }) {
    // Reserve the legacy positions once. Taking new samples at every save
    // would move entire banks whenever the pilot parked beside a panel.
    if (!world.fieldLayoutVersion && !world.mourningClearance) {
        const protectedSpots=[];
        const protect=(body,r)=>{
            const p=body.position;
            if (body.systemId===HOME && p?.length===3 && vec(p).distanceToSquared(vec(FIELD))<6000**2)
                protectedSpots.push([...p,r]);
        };
        if (!player.dockedAt) protect(player,24);
        for (const wreck of Object.values(world.combatWrecks ?? {})) protect(wreck,40);
        if (protectedSpots.length) world.mourningClearance=protectedSpots;
    }
    for (const p of world.mourningClearance ?? []) {
        if (p?.length===4 && p.every(Number.isFinite)) yield {a:vec(p), b:vec(p), r:p[3]};
    }
}

// Loose debris may drift for a quarter of an hour without entering a lane.
const DRIFT_SECONDS = 900;
const loose = piece => !piece.attachedWreckId && !piece.id.startsWith('boost-debris-') && !piece.id.startsWith('turn-debris-');
const sweep = piece => {
    const a = vec(piece.position);
    return { a, b: a.clone().addScaledVector(vec(piece.drift), piece.moving ? DRIFT_SECONDS : 0), r: Math.hypot(...piece.halfExtents) };
};
const line = new Vector3(), other = new Vector3(), gap = new Vector3();
// Closest approach of two swept spheres, sampled along the drifting one.
function meets(path, lane) {
    line.subVectors(lane.b, lane.a);
    const lengthSq = line.lengthSq() || 1, steps = Math.ceil(path.a.distanceTo(path.b) / 60);
    for (let i = 0; i <= steps; i++) {
        other.copy(path.a).lerp(path.b, steps ? i / steps : 0);
        const t = Math.max(0, Math.min(1, gap.subVectors(other, lane.a).dot(line) / lengthSq));
        if (gap.addScaledVector(line, -t).lengthSq() < (path.r + lane.r) ** 2) return true;
    }
    return false;
}

// Career only. Returns a new piece list for the session and leaves the
// caller's untouched. Finish this before the renderer batches the pieces or
// the obstacle grid indexes them.
export const fitMourningCorridors=(graveyard,nodes,save)=>finishStartupWork(buildMourningCorridors(graveyard,nodes,save));

export function* buildMourningCorridors(graveyard, wreckNodes, save) {
    const clear = [...mourningReserves(), ...mourningLanes(), ...salvageSpace(wreckNodes), ...savedSpace(save)];
    const added = [], candidates = [];
    let batch=0;
    for (const piece of landmarks()) {
        if (fits(pieceBox(piece),clear)) added.push(piece);
        if (++batch%64===0) yield;
    }
    const bodies = added.map(pieceBox);
    const hulls = graveyardCollidersFor().map(c => box(vec(c.position), new Quaternion(...c.quaternion), vec(c.halfExtents)));
    const fixed = graveyard.filter(piece => !loose(piece) && piece.collidable !== false).map(pieceBox);
    for (const propose of clusters(seededRandom(save.world.seed + ':mourning-corridors'))) {
        if (++batch%16===0) yield;
        for (let attempt = 0; attempt < 4; attempt++) {
            const pieces = propose(attempt), boxes = pieces.map(pieceBox);
            if (!boxes.every(b => fits(b, clear))) continue;
            const own = pieces.map(p => ({ a: vec(p.position), b: vec(p.position), r: p.collisionRadius * .6 }));
            if (![...hulls, ...fixed, ...bodies].every(b => fits(b, own))) continue;
            added.push(...pieces);
            bodies.push(...boxes);
            candidates.push({pieces,boxes,propose,attempt});
            break;
        }
    }
    const lanes = mourningLanes();
    const kept=[], looseSpace=[];
    for (const piece of graveyard) {
        if (++batch%64===0) yield;
        if (!loose(piece)) { kept.push(piece); continue; }
        const path = sweep(piece);
        if (lanes.some(lane => meets(path, lane))) continue;
        const core = [{ a: path.a, b: path.a, r: path.r * .5 }];
        if (piece.moving || piece.debrisCloud || bodies.every(b => fits(b, core))) {
            kept.push(piece);
            if (piece.collidable!==false) looseSpace.push(path);
        }
    }
    // Reserve each alternative against *both* poses of the other banks.
    // The pilot can come back to a different arrangement of side openings,
    // but no combination closes a route, a salvage pocket or a story leg.
    const all=kept.concat(added), banks=[];
    const occupied=hulls.concat(fixed,bodies);
    const shifted=new Set(Array.isArray(save.world.mourningShift?.banks) ? save.world.mourningShift.banks : []);
    for (const {pieces,boxes:home,propose,attempt} of candidates) {
        if (++batch%4===0) yield;
        for (let j=1;j<=6;j++) {
            const next=propose(attempt+j), boxes=next.map(pieceBox);
            if (!boxes.every(b=>fits(b,clear) && fits(b,looseSpace))) continue;
            const envelope=next.map(p=>({a:vec(p.position),b:vec(p.position),r:p.collisionRadius}));
            if (!occupied.every(b=>fits(b,envelope) || home.includes(b))) continue;
            occupied.push(...boxes);
            const id=pieces[0].id;
            const bank={id,pieces,poses:[pieces.map(p=>({position:p.position,rotation:p.rotation})),next]};
            banks.push(bank);
            if (shifted.has(id)) moveBank(bank,1);
            break;
        }
    }
    driftingBanks.set(all,banks);
    return all;
}

// These references are shared with the renderer. The save keeps only the
// selected bank IDs. Loading a checkpoint never rolls a new configuration.
const driftingBanks=new WeakMap();
function moveBank({pieces,poses},index) {
    for (let i=0;i<pieces.length;i++) {
        const pose=poses[index][i];
        pieces[i].position=pose.position;
        pieces[i].rotation=pose.rotation;
    }
}

export function settleMourningDrift(s) {
    const w=s.save.world;
    if (!w.visitedMourning || s.arena || s.squad) return;
    delete w.visitedMourning;
    const banks=driftingBanks.get(s.graveyard);
    if (!banks?.length) return;
    const visit=Number.isSafeInteger(w.mourningShift?.visit) ? w.mourningShift.visit+1 : 1;
    const rng=seededRandom(w.seed+':mourning-return:'+visit);
    const shifted=new Set(Array.isArray(w.mourningShift?.banks) ? w.mourningShift.banks : []);
    const cargo=Object.values(w.combatWrecks??{}).filter(item=>item?.position?.length===3)
        .map(item=>({a:vec(item.position),b:vec(item.position),r:Math.max(item.radius||0,40)}));
    const first=Math.floor(rng()*banks.length);
    let moved=false;
    for (let i=0;i<banks.length;i++) {
        const bank=banks[(first+i)%banks.length];
        if (moved && rng()>=.45) continue;
        const to=shifted.has(bank.id)?0:1;
        if (cargo.length && bank.pieces.some((piece,i)=>
            !fits(pieceBox({...piece,...bank.poses[to][i]}),cargo))) continue;
        moveBank(bank,to);
        moved=true;
        if (to) shifted.add(bank.id);
        else shifted.delete(bank.id);
    }
    w.mourningShift={visit,banks:[...shifted]};
    s.renderer?.invalidateGraveyardInstances?.();
    s.obstacleGridBuiltAt=-Infinity;
    if (s.fieldRoadmap?.instanceId==='mourning-line') s.fieldRoadmap=undefined;
}
