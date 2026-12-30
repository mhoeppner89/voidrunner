import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {AIR_SECONDS, cargoWatched, derelictLamp, derelictSeed, derelictVent, driftHull, hullExpired, inPilotView} from '../../src/game/derelictHull.js';

const world = () => {
    const s = session();
    s.arena = undefined;
    s.lineBlocked = () => false;
    return s;
};
const hull = (over = {}) => ({id:'ship-9', hullId:'scrapper', variant:'scrapper', role:'pirate', derelict:true, derelictAge:0, hull:20, maxHull:100,
    position:[0,0,-300], velocity:[24,0,0], rotation:[0,0,0,1], ...over});
const speed = ship => Math.hypot(...ship.velocity);

test('an empty hull keeps its heading, sheds way and tumbles slowly without ever stopping dead', () => {
    const s = world(), ship = hull();
    for (let i = 0; i < 60 * 30; i++) driftHull(s, ship, 1/60);
    assert.ok(ship.velocity[0] > .7 && speed(ship) < 1, String(speed(ship)));
    assert.ok(ship.position[0] > 40 && ship.position[0] < 80);
    assert.ok(Math.abs(Math.hypot(...ship.rotation) - 1) < 1e-6);
    const spin = ship.flightAngularVelocity.length() * 180 / Math.PI;
    assert.ok(spin > 1.9 && spin < 5, String(spin));
    // A hull left at rest is never set moving by itself.
    const still = hull({velocity:[0,0,0]});
    driftHull(s, still, 1);
    assert.deepEqual(still.position, [0,0,-300]);
});
test('a drifting hull glances off rock instead of sinking into it', () => {
    const s = world(), ship = hull();
    s.lineBlocked = (from, to) => to.x > 30;
    for (let i = 0; i < 60 * 20; i++) driftHull(s, ship, 1/60);
    assert.ok(ship.position[0] < 30);
    assert.ok(ship.velocity[0] < 0);
});
test('old wrecks go only when nobody is looking, and always beyond three kilometres', () => {
    const s = world(), p = s.save.player, ship = hull({derelictAge:700});
    assert.equal(hullExpired(s, ship), false);
    p.rotation = [0,1,0,0];
    assert.equal(inPilotView(s, ship.position), false);
    p.currentTargetId = ship.id;
    assert.equal(hullExpired(s, ship), false, 'the locked hull stays');
    p.currentTargetId = undefined;
    assert.equal(hullExpired(s, ship), true);
    assert.equal(hullExpired(s, hull({derelictAge:5})), false);
    p.rotation = [0,0,0,1];
    assert.equal(hullExpired(s, hull({position:[0,0,-3100]})), true);
});
test('only loose freight in plain view outlives its timer', () => {
    const s = world(), slot = s.pickupStore.alloc(), cargo = {id:'c', slot, source:'combat', life:0};
    s.pickups.push(cargo);
    s.pickupStore.setPos(slot, 0, 0, -200);
    assert.equal(cargoWatched(s, cargo), true);
    for (const other of [{source:'escapePod'}, {caseKind:'mail'}, {distressEventId:'d'}]) assert.equal(cargoWatched(s, {...cargo, ...other}), false);
    s.pickupStore.setPos(slot, 0, 0, 200);
    assert.equal(cargoWatched(s, cargo), false);
});
test('lamps catch less and less, air runs out, and both follow the saved age', () => {
    for (const id of ['ship-1','ship-2','ship-77']) {
        const seed = derelictSeed(id), share = (from, to) => {
            let lit = 0, n = 0;
            for (let t = from; t < to; t += .05, n++) {
                const lamp = derelictLamp(t, seed), air = derelictVent(t, seed);
                assert.ok(lamp >= 0 && lamp <= 1 && air >= 0 && air <= 1);
                lit += lamp > 0;
            }
            return lit / n;
        };
        const early = share(0, 90), late = share(500, 900);
        assert.ok(early > .08 && early < .5, id + ' ' + early);
        assert.ok(late > 0 && late < early * .6, id + ' ' + late);
        assert.equal(derelictLamp(31.4, seed), derelictLamp(31.4, derelictSeed(id)));
        assert.equal(derelictVent(AIR_SECONDS, seed), 0);
    }
    assert.equal(derelictLamp(undefined, .5), 0);
});
