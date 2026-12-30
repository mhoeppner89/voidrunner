import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Euler, Quaternion, Vector3 } from '../../vendor/three.module.min.js';
import { fieldWorld } from '../helpers/field-world.mjs';
import { GameSession } from '../../src/game/game.js';
import { LOCATIONS } from '../../src/game/data.js';
import { corridorClear } from '../../src/game/fieldRoadmap.js';
import { CONVOY_POSITION, GRAVEYARD_CACHES } from '../../src/game/explorationData.js';
import { GRAVEYARD_MODEL_WRECKS } from '../../src/game/graveyardLayout.js';
import { MAIL_SITES } from '../../src/game/nightMailSites.js';
import { RACE_COURSES } from '../../src/game/racing.js';
import { PAUL_POSITION, setFlagshipEntry } from '../../src/game/storyRuntime.js';
import { SURVEY_LOOKOUT } from '../../src/game/flagshipFleet.js';
import { tutorialWreckPoint } from '../../src/game/tutorialRuntime.js';
import { generateGraveyardPieces, generateWreckNodes } from '../../src/game/worldData.js';
import { fits, pieceBox } from '../../src/game/multiplayer/driftGeometry.js';
import {
    EXIT_CLEARANCE, EXIT_LANE_OUT, EXIT_LANE_RADIUS, fitMourningCorridors, landmarks, MOURNING_EXITS, MOURNING_RUNS,
} from '../../src/game/mourningCorridors.js';

const FIELD = new Vector3(...LOCATIONS['mourning-line'].position);
const at = p => new Vector3(...p).add(FIELD);
const isNew = p => p.id.startsWith('mourning-');
const SEEDS = [718, 4242, 175, 941, 3, 90210];
const worlds = new Map();
function world(seed, corridors = true) {
    const key = seed + ':' + corridors;
    if (worlds.has(key)) return worlds.get(key);
    const s = fieldWorld(seed);
    s.arena = undefined;
    s.wreckNodes = generateWreckNodes(seed, [], []);
    s.save.player.systemId = 'helios-verge';
    s.save.player.position = FIELD.toArray();
    if (corridors) s.graveyard = fitMourningCorridors(s.graveyard, s.wreckNodes, { player: {}, world: { seed } });
    s.updateActiveInstance(true);
    assert.equal(s.activeInstanceId, 'mourning-line');
    worlds.set(key, s);
    return s;
}
const added = seed => world(seed).graveyard.filter(isNew);
const ports = Object.values(LOCATIONS).filter(l => l.systemId === 'helios-verge' && l.id !== 'mourning-line')
    .map(l => ({ id: l.id, d: new Vector3(...l.position).sub(FIELD) }))
    .filter(({ d }) => d.length() > 6000).map(({ id, d }) => ({ id, d: d.normalize() }));
const spheres = [...Array(80)].map((_, i) => {
    const y = 1 - 2 * (i + .5) / 80, a = i * 2.39996, r = Math.sqrt(1 - y * y);
    return new Vector3(r * Math.cos(a), y, r * Math.sin(a));
});
const cover = (s, p) => spheres.filter(d => s.lineBlocked(p, p.clone().addScaledVector(d, 1500))).length / spheres.length;

test('landmarks are the same for every career while secondary cover follows the seed', () => {
    const fixed = landmarks().map(p => p.id), known = new Set(fixed);
    assert.equal(known.size, fixed.length, 'piece ids are unique');
    const poses = seed => added(seed).filter(p => known.has(p.id)).map(p => [p.id, p.position, p.rotation, p.scale]);
    const loose = seed => added(seed).filter(p => !known.has(p.id));
    // A seeded salvage node may claim the odd plate. Nothing else moves.
    const reference = new Map(poses(718).map(p => [p[0], p]));
    for (const seed of SEEDS) {
        const own = poses(seed);
        assert.ok(own.length > fixed.length * .8, `${seed}: ${own.length} of ${fixed.length} landmark pieces remain`);
        for (const p of own) if (reference.has(p[0])) assert.deepEqual(p, reference.get(p[0]));
        assert.ok(loose(seed).length > 50, 'secondary cover is present');
        assert.equal(new Set(world(seed).graveyard.map(p => p.id)).size, world(seed).graveyard.length);
    }
    assert.notDeepEqual(loose(718).map(p => p.position), loose(4242).map(p => p.position));
});

test('fitting is repeatable, leaves its input alone and draws with the existing batches', () => {
    for (const seed of SEEDS.slice(0, 3)) {
        const field = generateGraveyardPieces(seed), before = JSON.stringify(field), nodes = generateWreckNodes(seed, [], []);
        const save = { player: {}, world: { seed } };
        const first = fitMourningCorridors(field, nodes, save), second = fitMourningCorridors(field, nodes, save);
        assert.equal(JSON.stringify(field), before);
        assert.deepEqual(first, second);
        // The renderer's own choice for a piece without a finish.
        const batch = p => p.kind + ':' + (p.finish ?? (p.kind === 'panel' || p.id.includes('carrier') ? 'rust' : 'metal'));
        const batches = new Set(field.map(batch));
        for (const p of first.filter(isNew)) {
            assert.ok(batches.has(batch(p)), batch(p) + ' would add a draw');
            assert.equal(p.moving, false);
        }
        // Only a few drifting scraps make way. Hulls and race debris stay.
        const kept = new Set(first.map(p => p.id)), gone = field.filter(p => !kept.has(p.id));
        assert.ok(gone.length < 40, gone.length + ' old pieces removed');
        assert.ok(gone.every(p => !p.attachedWreckId && !/^(boost|turn)-debris-/.test(p.id)));
    }
});

test('every run fits a banking hull, and its covered twin is longer and better hidden', () => {
    const measured = {};
    for (const seed of SEEDS) {
        const s = world(seed), old = world(seed, false);
        for (const { id, points, covered } of MOURNING_RUNS) {
            let length = 0, now = 0, was = 0, n = 0;
            for (let i = 1; i < points.length; i++) {
                const a = at(points[i - 1]), b = at(points[i]);
                // Salvage at the cruiser's break can sit on a leg in some saves.
                assert.ok(corridorClear(s, a, b) || !corridorClear(old, a, b), `${seed}: ${id} leg ${i - 1} is blocked`);
                length += a.distanceTo(b);
                if (seed === 718) for (const t of [.2, .5, .8]) {
                    const p = a.clone().lerp(b, t);
                    now += cover(s, p);
                    was += cover(old, p);
                    n++;
                }
            }
            if (seed === 718) measured[id] = { length, covered, now: now / n, was: was / n };
        }
    }
    for (const [open, sheltered] of [['core', 'spine'], ['bow', 'shoal'], ['keel', 'undertow'], ['north', 'north-lee'], ['southeast', 'southeast-lee']]) {
        const a = measured[open], b = measured[sheltered];
        assert.ok(b.length > a.length * 1.15, `${sheltered} should be the longer way`);
        assert.ok(b.now >= a.now - .01, `${sheltered} ${b.now} against ${a.now}`);
    }
    for (const [id, m] of Object.entries(measured)) if (m.covered)
        assert.ok(m.now > .27 && m.now > m.was + .1, `${id} cover rose from ${m.was} to ${m.now}`);
});

test('each exit keeps its lane, and only the hollow stays out of sight', () => {
    const middle = [[0, 0, 0], ...['battleship', 'carrier', 'cruiser-alpha', 'cruiser-beta']
        .map(n => GRAVEYARD_MODEL_WRECKS.find(w => w.id === `concord-${n}-wreck`).local)];
    for (const seed of SEEDS) {
        // The pair of buoys at a marker leaves its own gap for the pilot.
        const s = world(seed), obstacles = s.activeFieldObstacles().filter(o => !o.id.includes('-mast-'));
        for (const { id, local, axis, position, secluded } of MOURNING_EXITS) {
            assert.deepEqual(position, at(local).toArray());
            assert.ok(Math.abs(new Vector3(...axis).length() - 1) < 1e-9);
            assert.ok(s.entryPositionClear(at(local), obstacles, EXIT_CLEARANCE - 20), `${seed}: ${id} pocket`);
            const lane = [{ a: at(local).addScaledVector(new Vector3(...axis), secluded ? -300 : -1000), b: at(local).addScaledVector(new Vector3(...axis), EXIT_LANE_OUT), r: EXIT_LANE_RADIUS }];
            for (const p of s.graveyard.filter(isNew)) assert.ok(fits(pieceBox(p), lane), `${seed}: ${p.id} in ${id}`);
            // The drive refuses to start when metal covers the way out.
            for (const n of [0, 200, 440]) for (const { id: port, d } of ports) {
                const from = at(local).addScaledVector(new Vector3(...axis), n), to = from.clone().addScaledVector(d, 6000);
                assert.ok(!s.lineBlocked(from, to) || world(seed, false).lineBlocked(from, to), `${seed}: ${id} +${n} cannot leave for ${port}`);
            }
            if (id==='hollow') for (const p of middle) assert.ok(s.lineBlocked(at(p), at(local)), `${seed}: ${p} sees the hollow`);
        }
    }
});

test('scripted and free arrivals reach the same clear poses as before', () => {
    const position = new Vector3(), before = new Vector3(), turn = new Quaternion(), oldTurn = new Quaternion();
    const marker = new Vector3(...GRAVEYARD_MODEL_WRECKS.find(w => w.id === 'concord-battleship-wreck').local).add(FIELD);
    for (const seed of SEEDS) {
        const s = world(seed), old = world(seed, false);
        // Step 6 drops the pilot beside the battleship. No step is a free flight.
        for (const step of [6, undefined]) for (const { id, d } of ports) {
            for (const w of [s, old]) w.save.story = step ? { ch1: { step } } : undefined;
            assert.ok(old.setMourningEntryPosition(before, d, oldTurn));
            assert.ok(s.setMourningEntryPosition(position, d, turn));
            assert.ok(position.distanceTo(before) < 1e-6, `${seed}: step ${step} from ${id} moved ${position.distanceTo(before)}`);
            if (step) assert.ok(position.distanceTo(marker) < 2400, 'the battleship fills the view');
            assert.ok(s.entryPositionClear(position, s.activeFieldObstacles(), 60));
        }
        for (const w of [s, old]) w.save.story = undefined;
        assert.ok(setFlagshipEntry(old, before, oldTurn, old.activeFieldObstacles()));
        assert.ok(setFlagshipEntry(s, position, turn, s.activeFieldObstacles()));
        assert.ok(position.distanceTo(before) < 1e-6, `${seed}: flagship drop`);
    }
});

test('no new plate stands on a mission point, a drive line or a race', () => {
    const fixes = ['battleship', 'frigate-beta', 'cruiser-alpha', 'cruiser-beta', 'carrier'].map(n => tutorialWreckPoint(`concord-${n}-wreck`));
    const spots = [
        ...fixes.map((p, i) => ['survey ' + i, p, 240]),
        ['fleet lookout', SURVEY_LOOKOUT, 100], ['Paul', PAUL_POSITION, 990], ['convoy', CONVOY_POSITION, 550],
        ['archive', MAIL_SITES.safe.surfaceArrival, 130], ['Keelward', LOCATIONS['helios-verge--keelward-point'].position, 1090],
        ...GRAVEYARD_CACHES.map(c => ['cache ' + c.id, c.position, 200]),
    ];
    const keep = spots.map(([id, p, r]) => ({ id, a: new Vector3(...p), b: new Vector3(...p), r }));
    keep.push({ id: 'Paul to Cairn', a: new Vector3(...PAUL_POSITION), b: new Vector3(...LOCATIONS.cairn.position), r: 550 });
    keep.push({ id: 'archive mouth', a: new Vector3(...MAIL_SITES.safe.position), b: new Vector3(...MAIL_SITES.safe.surfaceArrival), r: 130 });
    for (const [i, p] of fixes.entries()) for (const { id, d } of ports)
        keep.push({ id: `drive to survey ${i} from ${id}`, a: new Vector3(...p), b: new Vector3(...p).addScaledVector(d, 5600), r: 40 });
    for (let i = 1; i < fixes.length; i++) keep.push({ id: 'survey leg ' + i, a: new Vector3(...fixes[i - 1]), b: new Vector3(...fixes[i]), r: 95 });
    for (const course of Object.values(RACE_COURSES)) if (course.zone === 'mourning-line')
        for (let i = 1; i < course.localPoints.length; i++)
            keep.push({ id: `${course.id} leg ${i}`, a: at(course.localPoints[i - 1]), b: at(course.localPoints[i]), r: 160 });
    for (const seed of SEEDS) for (const p of added(seed)) {
        const body = pieceBox(p);
        for (const lane of keep) assert.ok(fits(body, [lane]), `${seed}: ${p.id} enters ${lane.id}`);
    }
});

test('salvage keeps an open approach from most sides it had before', () => {
    for (const seed of SEEDS.slice(0, 4)) {
        const s = world(seed), old = world(seed, false), obstacles = s.activeFieldObstacles(), former = old.activeFieldObstacles();
        for (const node of s.wreckNodes.filter(n => (n.instanceId ?? 'mourning-line') === 'mourning-line')) {
            const p = new Vector3(...node.position), open = (w, list) => spheres.filter((d, i) => {
                if (i % 4) return false;
                for (const n of [60, 120, 180]) if (!w.entryPositionClear(p.clone().addScaledVector(d, node.radius + n), list, 20)) return false;
                return true;
            }).length;
            const was = open(old, former), now = open(s, obstacles);
            assert.ok(now >= Math.min(was, 4) && now >= was * .6, `${seed}: ${node.id} opens on ${now} of ${was} sides`);
        }
    }
});

test('a saved pilot or lost cargo never wakes up inside new metal', () => {
    const field = generateGraveyardPieces(718), nodes = generateWreckNodes(718, [], []);
    const save = (player, combatWrecks) => ({ player, world: { seed: 718, combatWrecks } });
    const ids = s => new Set(fitMourningCorridors(field, nodes, s).map(p => p.id));
    const plain = ids(save({}, {})), plates = landmarks().filter(p => p.kind === 'panel' && plain.has(p.id));
    const pilot = plates[10], cargo = plates.at(-10);
    const legacy = save({ systemId: 'helios-verge', position: pilot.position },
        { box: { id: 'box', systemId: 'helios-verge', position: cargo.position } });
    const fitted = ids(legacy);
    legacy.world.fieldLayoutVersion=1;
    legacy.player.position=plates[14].position;
    legacy.world.combatWrecks={};
    assert.deepEqual(ids(JSON.parse(JSON.stringify(legacy))),fitted,'the field stays fixed after leaving the old save point');
    assert.ok(!fitted.has(pilot.id) && !fitted.has(cargo.id));
    assert.ok(fitted.size > plain.size - 30, 'only the plates around them are left out');
    const elsewhere = ids(save({ systemId: 'helios-verge', dockedAt: 'rook', position: pilot.position },
        { box: { id: 'box', systemId: 'keelward', position: cargo.position } }));
    assert.deepEqual(elsewhere, plain);
});

test('career pilots fly the covered runs without touching the new banks', () => {
    for (const [id, hull] of [['undertow', 'wayfarer'], ['hollow-south', 'torsas'], ['north-lee', 'scrapper'], ['shoal', 'talon']]) {
        const s = world(718), route = MOURNING_RUNS.find(r => r.id === id).points.map(at);
        s.ships = [];
        const nose = new Vector3(0, 0, -1), way = route[1].clone().sub(route[0]).normalize();
        const ship = s.spawnShip('patrol', route[0].toArray(), undefined, undefined, { tier: 'veteran', temperament: 'steady' }, { hullId: hull });
        ship.instanceId = 'mourning-line';
        ship.task = { kind: 'patrol' };
        ship.rotation = new Quaternion().setFromUnitVectors(nose, way).toArray();
        ship.velocity = way.multiplyScalar(40).toArray();
        const health = ship.hull + ship.shield;
        let leg = 1, contacts = 0;
        for (let i = 0; i < 60 * 300 && leg < route.length; i++) {
            s.save.world.time += 1 / 60;
            ship.destination = route[leg].toArray();
            s.updateTravelAI(ship, 1 / 60);
            const before = [...ship.position];
            s.resolveNpcCollisions(ship);
            if (ship.position.some((v, j) => Math.abs(v - before[j]) > .001)) contacts++;
            if (route[leg].distanceTo(new Vector3(...ship.position)) < 60) leg++;
        }
        assert.equal(leg, route.length, `${hull} stopped on ${id} leg ${leg} at ${ship.position.map((v, i) => Math.round(v - FIELD.toArray()[i]))}`);
        assert.equal(contacts, 0, `${hull} touched metal on ${id}`);
        assert.equal(ship.hull + ship.shield, health);
    }
});
