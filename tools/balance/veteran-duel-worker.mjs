import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parentPort } from 'node:worker_threads';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createEnemyLoadout } from '../../src/game/enemyLoadouts.js';
import { createEquipmentRecord } from '../../src/game/equipmentInventory.js';
import { EntityStore } from '../../src/game/entityStore.js';
import { updateNpcDrones } from '../../src/game/npcDrones.js';
import { BASE_OUTFIT_ITEMS, OUTFIT_ITEMS } from '../../src/game/outfitting.js';
import { seededRandom } from '../../src/game/random.js';
import { LAUNCHERS, PDC_TURRET, TRACKING_LASER, WEAPONS, weaponRange } from '../../src/game/weapons.js';
import { session } from '../../tests/helpers/session.mjs';

export const SECONDS = 600;
export const START_RANGE = 2200;
export const SEEDS = [718, 1501, 9007, 27019, 68281];
const STEP = 1 / 60;
const FORWARD = new Vector3(0, 0, -1);
const SHAPES = { Vector3, Quaternion, Matrix4 };
const noop = () => {};
// Match the real flight session's scratch objects without initializing WebGL.
const source = readFileSync(new URL('../../src/game/game.js', import.meta.url), 'utf8');
const scratches = Array.from(source.matchAll(/^    (\w+) = new THREE\.(Vector3|Quaternion|Matrix4)\(\);/gm));
const maxRange = Math.max(...[...Object.values(WEAPONS), PDC_TURRET, TRACKING_LASER].map(weaponRange),
    ...Object.values(LAUNCHERS).map(weapon => Math.max(weapon.lockRange, weapon.speed * weapon.life)));
assert.ok(START_RANGE > maxRange, 'duels must begin outside both gun and missile range');

function stockItem(id) {
    if (!id || OUTFIT_ITEMS[id]) return id;
    const [, base, tier] = /^eq-duel-(.*)-(2|3)$/.exec(id) ?? [];
    assert.ok(BASE_OUTFIT_ITEMS[base], `Unknown duel item ${id}`);
    return createEquipmentRecord(base, { id, tier: Number(tier) }).id;
}

function fittedShip(sim, kit, side, position, rotation) {
    const faction = side === 0 ? 'concord' : 'pirates';
    const ship = sim.spawnShip('escort', position, undefined, undefined, { tier: 'veteran', temperament: 'steady' },
        { hullId: kit.hull, faction });
    const fit = createEnemyLoadout(ship, side, {
        guns: kit.guns.map(stockItem), utilities: kit.utility.map(stockItem),
        launchers: kit.launchers.map(stockItem), turrets: kit.turrets.map(stockItem),
    });
    fit.droneTypes = kit.drones;
    // Defensive stock aids for the human cockpit are evaluated in the same
    // observer path as everything else. No extra AI assist is applied here.
    for (const key of ['guns', 'launchers', 'turrets', 'utility'])
        assert.deepEqual(fit[key].filter(Boolean), kit[key].filter(Boolean), `Dropped equipment in ${kit.id} (${key})`);
    Object.assign(ship, {
        combatFit: fit, hull: fit.stats.hull, maxHull: fit.stats.hull, shield: fit.stats.shield, maxShield: fit.stats.shield,
        energy: fit.stats.energyCapacity, shieldDelay: 0, rotation, velocity: [0, 0, 0],
        observerTeam: side === 0 ? 'blue' : 'red', observerAimErrorFactor: 1,
        hostile: side === 1, authorizedTarget: side === 1, noSurrender: true,
        holdFire: false, mugCapable: false, fireCooldown: 0, missileCooldown: 0,
        task: { kind: 'hunt', anchor: position.slice() }, destination: undefined,
    });
    return ship;
}

export function duel(a, b, seed, swap, seconds = SECONDS, observe = undefined) {
    const previousRandom = Math.random;
    Math.random = seededRandom(`duel-sim:${seed}`);
    try {
        const sim = session();
        for (const [, name, shape] of scratches) sim[name] = new SHAPES[shape]();
        Object.assign(sim, {
            arena: { observer: true, environment: 'open' }, observerStarted: true,
            pickups: [], pickupStore: new EntityStore(8), pdcAssignments: new Map(),
            pdcDefenseChannels: new Map(), hyperdriveInterceptIds: new Set(),
            lineBlocked: () => false, firstObstacleHitInfo: () => undefined, forEachHullObstacle: noop,
            chatterOpen: () => false,
        });
        Object.assign(sim.ui, { pushSensor: noop, logCommsLine: noop });
        Object.assign(sim.renderer, { spawnPilotWreck: noop, clearTurrets: noop });
        sim.save.world.seed = seed;
        sim.save.player.position = [1e6, 1e6, 1e6];
        sim.save.player.dockedAt = 'helix';
        const poseRandom = seededRandom(`duel-pose:${seed}`);
        const sides = (swap ? [b, a] : [a, b]).map((kit, side) => {
            const sign = side === 0 ? 1 : -1;
            const position = [0, 0, sign * START_RANGE / 2];
            const bearing = new Vector3((poseRandom() - .5) * .35, (poseRandom() - .5) * .18, -sign).normalize();
            return fittedShip(sim, kit, side, position, new Quaternion().setFromUnitVectors(FORWARD, bearing).toArray());
        });
        sides[0].targetId = sides[1].id;
        sides[1].targetId = sides[0].id;
        const withDrones = a.drones.length + b.drones.length > 0;
        let tick = 0;
        for (; tick < seconds * 60 && sides.every(ship => ship.hull > 0); tick++) {
            sim.save.world.time = (tick + 1) * STEP;
            // Same tick order as live open-space Observer flight.
            sim.updateShips(STEP);
            sim.resolveShipContacts();
            if (withDrones) updateNpcDrones(sim, STEP);
            sim.updateProjectiles(STEP);
            sim.cleanupEntities();
            if (observe && (tick + 1) % 3600 === 0) observe(sim, sides);
        }
        for (const ship of sides) assert.ok([ship.hull, ship.shield, ship.energy, ...ship.position, ...ship.rotation].every(Number.isFinite),
            `Non-finite state after ${tick} ticks in ${a.id} / ${b.id} seed ${seed}`);
        const live = sides.map(ship => ship.hull > 0);
        const winningSide = live[0] === live[1] ? -1 : (live[0] ? 0 : 1);
        const winner = winningSide < 0 ? 'draw' : ((winningSide === 0) !== swap ? 'a' : 'b');
        const survivor = sides[winningSide];
        return { seed, swap, winner, seconds: tick * STEP, drawReason: winner === 'draw' ? (live[0] ? 'time' : 'mutual') : undefined,
            hullLeft: survivor ? survivor.hull : null, maxHull: survivor ? survivor.maxHull : null };
    } finally {
        Math.random = previousRandom;
    }
}

if (parentPort) parentPort.on('message', ({ key, a, b, seconds, seeds = SEEDS }) => {
    try {
        const results = seeds.flatMap(seed => [duel(a, b, seed, false, seconds), duel(a, b, seed, true, seconds)]);
        parentPort.postMessage({ key, results });
    } catch (error) {
        parentPort.postMessage({ key, error: error.stack });
    }
});
