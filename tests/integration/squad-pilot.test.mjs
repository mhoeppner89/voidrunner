import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from '../../vendor/three.module.min.js';
import { SHIP_MOUNT_ANCHORS } from '../../src/game/shipMounts.js';
import { LAUNCHERS, WEAPONS } from '../../src/game/weapons.js';
import { npcShipScaleForVariant } from '../../src/game/render.js';
import { syncSquadPilot as pilotApiSync, releaseSquadPilot, stepSquadPilot } from '../../src/game/multiplayer/squadPilot.js';
import { squadFriendly } from '../../src/game/multiplayer/squadSide.js';
import { facing, shots, squad } from '../helpers/squad.mjs';

const where = (s, shot) => s.projStore.getPos(shot.slot, new Vector3());
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// A seeker already on its way, in the form the NPC racks launch it.
const inbound = (s, foe, targetId, from) => {
    const slot = s.projStore.alloc(), rack = LAUNCHERS.seeker, to = targetId === 'player' ? s.save.player : s.ships.find(ship => ship.id === targetId);
    s.projStore.setPosV(slot, new Vector3(...from));
    s.projStore.snapshot(slot);
    s.projStore.setVelV(slot, new Vector3(...to.position).sub(new Vector3(...from)).normalize().multiplyScalar(rack.speed));
    const round = { id: 'p-' + ++s.projectileCounter, kind: 'missile', ownerId: foe.id, slot, salvo: 1, damage: rack.damage, life: rack.life, targetId,
        faction: foe.faction, launcherId: 'seeker', hitWeapon: rack, homingSpeed: rack.homingSpeed, homingTurn: rack.homingTurn, shield: rack.projectileShield };
    s.projectiles.push(round);
    return round;
};
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);

test('a guest and the host fly the same fit through the same manoeuvre', () => {
    const { s, ship, step, at } = squad(), host = s.save.player;
    const starts = [[...host.position], [...ship.position]];
    let sequence = 0;
    for (const [actions, count] of [[{ throttleSet: 1, yaw: .5 }, 90], [{ pitch: -.4, roll: .6, afterburner: true }, 90], [{ throttleSet: .2, flightAssist: false }, 60]])
        for (let i = 0; i < count; i++) { s.inputPacket('host', { sequence: sequence++, ...actions }); step(actions); }
    const [flown, own] = [host.position, ship.position].map((p, i) => p.map((v, axis) => v - starts[i][axis]));
    for (let i = 0; i < 3; i++) { near(own[i], flown[i], 1e-3); near(ship.velocity[i], host.velocity[i], 1e-6); }
    for (let i = 0; i < 4; i++) near(ship.rotation[i], host.rotation[i], 1e-9);
    near(ship.energy, host.energy, 1e-6);
    assert.ok(gap(own, [0, 0, 0]) > 100);
});

test('a guest flies the real hull: throttle, turn, boost and energy land on the ship', () => {
    const { ship, player, step, s } = squad();
    step({ throttleSet: 1, yaw: .5 }, 120);
    assert.ok(Math.abs(ship.rotation[1]) > .1, 'the nose turned');
    assert.ok(ship.angularVelocity.every(Number.isFinite) && Math.abs(ship.angularVelocity[1]) > .05);
    assert.equal(ship.burning, false);
    const charge = ship.energy;
    step({ throttleSet: 1, afterburner: true }, 90);
    assert.ok(Math.hypot(...ship.velocity) > 1.2 * ship.speed, 'boost speed');
    assert.equal(ship.burning, true);
    assert.ok(ship.energy < charge, 'the boost draws from the ship');
    assert.deepEqual(player.position, [...ship.position]);
    assert.equal(player.energy, ship.energy);
    assert.equal(s.afterburning, false, 'the host is not boosting');
});

test('every gun of the selected group fires from its own muzzle under the ship id', () => {
    const { s, ship, step } = squad({ guests: [{ guns: ['pulse-cannon', 'gauss-cannon', 'pulse-cannon'] }] });
    step({ fire: true });
    const fired = shots(s, ship.id);
    assert.equal(fired.length, 3);
    assert.deepEqual(fired.map(shot => shot.mountId), [0, 1, 2].map(i => `${ship.id}:talon-gun-${i}`));
    const scale = npcShipScaleForVariant(ship.variant);
    for (const [i, shot] of fired.entries()) {
        const muzzle = new Vector3(...SHIP_MOUNT_ANCHORS.talon.guns[i]).multiplyScalar(scale).applyQuaternion(new Quaternion(...ship.rotation)).add(new Vector3(...ship.position));
        const drift = where(s, shot).sub(muzzle);
        assert.ok(Math.hypot(drift.x, drift.y) < .6 && drift.z < 0 && drift.z > -40, `gun ${i} offset ${drift.toArray()}`);
    }
    assert.equal(ship.fireGroup, 'ALL');
    assert.equal(shots(s, 'player').length, 0);
});

test('group selection limits the salvo and is replicated', () => {
    const { s, ship, step } = squad({ guests: [{ guns: ['pulse-cannon', 'gauss-cannon', 'pulse-cannon'], groups: 'B' }] });
    step({ fire: true });
    assert.equal(ship.fireGroup, 'B');
    assert.equal(ship.weaponId, 'gauss');
    assert.deepEqual(shots(s, ship.id).map(shot => shot.kind), ['gauss']);
    step({ weaponCycle: true });
    assert.notEqual(ship.fireGroup, 'B');
    assert.equal(s.save.player.outfitting.loadouts.talon.fireGroups.activeGroup, 'ALL', 'host group untouched');
});

test('a beam hits from the guest hull and draws only guest energy', () => {
    const { s, ship, step, at, opponent } = squad({ guests: [{ guns: ['beam-emitter'] }] });
    const foe = opponent(at(0, 0, -200)), host = s.save.player.energy;
    step({ targetId: foe.id });
    const charge = ship.energy;
    step({ fire: true });
    assert.ok(foe.shield < foe.maxShield, 'beam damage');
    assert.ok(ship.energy < charge);
    assert.equal(s.save.player.energy, host);
    const beam = [...s.squad.beams.values()].at(-1);
    assert.ok(beam && gap(beam.a, ship.position) < 20, 'beam starts at the hull');
});

test('a rack locks on the clock, launches under the ship id and strikes', () => {
    const { s, ship, step, at, opponent, player } = squad({ guests: [{ launchers: ['seeker-launcher'] }] });
    const foe = opponent(at(0, 0, -500));
    step({ targetId: foe.id }, 5);
    assert.ok(ship.rackProgress > 0 && ship.rackProgress < 1);
    assert.equal(s.rackProgress, 0, 'host rack untouched');
    step({}, 120);
    assert.equal(ship.rackProgress, 1);
    const rounds = ship.missiles;
    step({ missile: true });
    const [round] = shots(s, ship.id);
    assert.equal(round.kind, 'missile');
    assert.equal(round.targetId, foe.id);
    assert.equal(round.faction, ship.faction);
    assert.equal(ship.missiles, rounds - 1);
    assert.equal(player.missiles, rounds - 1);
    step({}, 240);
    assert.ok(foe.shield < foe.maxShield, 'seeker damage');
});

test('guided racks refuse a friend and a lock can be cleared', () => {
    const { s, ship, step, at, opponent } = squad({ guests: [{ launchers: ['seeker-launcher'] }, {}] });
    const friend = s.squad.seats[2].ship, foe = opponent(at(0, 0, -400));
    step({ targetId: friend.id }, 120);
    step({ missile: true });
    assert.equal(shots(s, ship.id).length, 0);
    step({ targetId: foe.id });
    assert.equal(ship.targetId, foe.id);
    step({ targetId: null });
    assert.equal(ship.targetId, undefined);
    assert.equal(ship.targetPart, undefined);
});

test('sub-targets cycle on the guest and stay off the host', () => {
    const { s, ship, step, at, opponent } = squad();
    const drover = opponent(at(0, 0, -900), { spec: { hullId: 'ironjaw', capital: true } });
    // An arriving capital locks itself for the host. Start both seats clean.
    s.clearTarget();
    assert.equal(s.save.player.currentTargetId, undefined);
    step({ targetId: drover.id });
    const seen = new Set([ship.targetPart]);
    for (let i = 0; i < 4; i++) { step({ subTarget: true }); seen.add(ship.targetPart); }
    assert.ok(seen.size > 2, 'parts ' + [...seen]);
    assert.equal(s.capitalSubtarget, undefined);
    assert.equal(s.save.player.currentTargetId, undefined);
});

test('a turret tracks the locked opponent and spares the host in its line', () => {
    const { s, ship, step, at, place, opponent } = squad({ guests: [{ shipId: 'legionary', guns: ['pulse-cannon'], turrets: ['tracking-turret'] }] });
    const foe = opponent(at(0, 0, 100));
    for (let i = 0; i < 180; i++) { place(ship, at(0, 0, 0)); step({ targetId: foe.id, throttleSet: 0 }); }
    assert.ok(foe.shield < foe.maxShield, 'turret damage');
    foe.shield = foe.maxShield;
    const mid = at(0, 0, 50);
    const hull = s.save.player.hull, shield = s.save.player.shield;
    for (let i = 0; i < 90; i++) { place(ship, at(0, 0, 0)); place(s.save.player, mid); step(); }
    assert.equal(s.save.player.hull, hull);
    assert.equal(s.save.player.shield, shield);
});

test('rock stops the guest hull', () => {
    const { s, ship, step, place } = squad();
    const rock = [...s.asteroids].sort((a, b) => b.radius - a.radius)[0], centre = [...rock.position];
    const beside = [centre[0] + 1500, centre[1], centre[2]];
    place(s.save.player, beside);
    step();
    assert.equal(s.activeInstanceId, 'shardbelt');
    const start = [centre[0], centre[1], centre[2] + rock.radius + 160];
    place(ship, start, facing(start, centre));
    const vitals = ship.hull + ship.shield;
    let closest = Infinity;
    for (let i = 0; i < 360; i++) { step({ throttleSet: 1 }); closest = Math.min(closest, gap(ship.position, centre)); }
    assert.ok(closest > .3 * rock.radius, `went ${closest} deep into a ${rock.radius} rock`);
    assert.ok(ship.hull + ship.shield < vitals, 'contact damage');
});

for (const guns of [['pulse-cannon', 'pulse-cannon'], ['beam-emitter'], ['mortar']])
    test('no friendly fire with ' + guns[0], () => {
        const { s, ship, step, at, place } = squad({ host: { guns }, guests: [{ guns }, {}] });
        const other = s.squad.seats[2].ship, host = s.save.player;
        const vitals = () => [host.hull, host.shield, ship.hull, ship.shield, other.hull, other.shield];
        const before = vitals();
        for (let i = 0; i < 180; i++) {
            place(ship, at(0, 0, 0)); place(host, at(0, 0, -120)); place(other, at(0, 0, -200));
            step({ fire: true });
        }
        assert.ok(s.projectileCounter > 0 || s.squad.beams.size, 'shots were fired');
        for (let i = 0; i < 180; i++) {
            place(host, at(0, 0, 0)); place(ship, at(0, 0, -120)); place(other, at(0, 0, -200));
            s.inputPacket('host', { sequence: i, fire: true });
            step();
        }
        assert.deepEqual(vitals(), before);
        assert.ok(squadFriendly(s, ship.id, host) && squadFriendly(s, 'player', ship));
    });

test('opponents still hurt guests, with the pilot shield delay and no drive wear', () => {
    const { s, ship, step, at, opponent } = squad();
    const foe = opponent(at(0, 0, 200));
    step();
    s.damageShip(ship, ship.shield + 60, foe.id, [...ship.position], undefined, undefined, true);
    assert.ok(ship.hull < ship.maxHull);
    near(ship.shieldDelay, 5.2, .02);
    assert.ok(!ship.driveWear, 'no NPC drive wear');
    step({}, 60);
    assert.equal(ship.shield, 0);
    step({}, 300);
    assert.ok(ship.shield > 0, 'recharges after the delay');
});

test('an active guest leaves the host pilot and instruments alone', () => {
    const run = active => {
        const q = squad({ guests: [{ guns: ['pulse-cannon', 'gauss-cannon', 'pulse-cannon'], launchers: ['seeker-launcher'], utility: ['radar-decoy', 'countermeasures'] }] });
        const foe = q.opponent(q.at(0, 0, -300)), keys = new Set(Object.keys(q.s));
        const actions = i => active ? { throttleSet: .6, yaw: .3, fire: i % 90 > 20, afterburner: i > 200, missile: i === 150, device: i === 60, targetId: foe.id, subTarget: i === 30, weaponCycle: i === 100 } : {};
        for (let i = 0; i < 300; i++) q.step(actions(i));
        const { s } = q, fields = 'afterburning gunCooldown rackProgress capitalSubtarget miningMissileHeld lostTargetId ownMonitorStatus monitorStatus targetCycle utilityActive playerShieldDelay'.split(' ');
        return { player: JSON.parse(JSON.stringify(s.save.player)), fields: fields.map(f => [f, s[f]]), clocks: { ...s.mountFireAt }, tactical: s.tacticalDevices?.live, added: Object.keys(s).filter(k => !keys.has(k)), settings: { ...s.save.settings }, used: shots(s, q.ship.id).length + s.projectileCounter };
    };
    const idle = run(false), busy = run(true);
    assert.ok(busy.used > idle.used);
    for (const key of ['player', 'fields', 'clocks', 'tactical', 'settings']) assert.deepEqual(busy[key], idle[key], key);
    // Only shared world scratch may appear on the session.
    const shared = ['tmpSoundLocal', 'tmpSoundOrientation', 'projectileSweepBounds', 'struckDevices'];
    assert.deepEqual(busy.added.filter(key => !idle.added.includes(key) && !shared.includes(key)), []);
});

test('decoy, charges and flares belong to the guest that used them', () => {
    const { s, ship, pilot, step, at, opponent } = squad({ guests: [{ launchers: ['prox-launcher'], utility: ['radar-decoy', 'countermeasures'] }] });
    const foe = opponent(at(0, 0, -600), { still: true });
    foe.targetId = ship.id;
    step({ device: true });
    const devices = pilot.flight.tacticalDevices;
    assert.equal(devices.decoy.live, true);
    assert.equal(devices.decoy.ownerId, ship.id);
    assert.equal(s.tacticalDevices?.live ?? false, false);
    step({ proximity: true });
    assert.equal(devices.charges.filter(c => c.live).length, 1);
    const charge = devices.charges.find(c => c.live);
    step({}, 90);
    const { hull, shield } = foe;
    foe.position.splice(0, 3, ...charge.point.toArray().map((v, i) => v + (i === 0 ? 12 : 0)));
    const own = [ship.hull, ship.shield, s.save.player.hull];
    step({ throttleSet: 1 }, 90);
    assert.ok(foe.hull + foe.shield < hull + shield, 'the charge went off under the opponent');
    assert.equal(s.save.player.hull, own[2]);
});

// The target crosses at speed. The pilot fires where it was `delay` ago.
function crossing(steps, lagSeconds) {
    const q = squad({ guests: [{ guns: ['beam-emitter'] }] }), { s, ship, step, at, place, opponent } = q;
    const foe = opponent(at(-60, 0, -250)), track = [];
    foe.velocity[0] = 300;
    for (let i = 0; i < 14; i++) { place(ship, at(0, 0, 0)); step({ aimAssist: false }); track.push([...foe.position]); }
    place(ship, at(0, 0, 0), facing(at(0, 0, 0), track.at(-Math.max(1, steps))));
    const { damageShip } = s, next = foe.position[0] + 5;
    s.inputPacket('p1', { sequence: 1e6, aimAssist: false, fire: true }, lagSeconds);
    s.step();
    near(foe.position[0], next, 1e-6);
    assert.equal(foe.velocity[0], 300);
    assert.equal(s.damageShip, damageShip);
    return foe.maxShield - foe.shield;
}
test('lag compensation tests the shot against the picture the pilot had', () => {
    assert.ok(crossing(6, .1) > 0, 'the compensated shot connects');
    assert.equal(crossing(9, 0), 0, 'without it the same shot is behind the target');
    assert.ok(crossing(0, 0) > 0, 'a local shot needs none');
    assert.ok(crossing(9, .9) > 0, 'capped at 150 ms');
});

test('a stand-in takes over and hands back with the same ship and stores', () => {
    const { s, ship, player, step, at, opponent } = squad({ guests: [{ launchers: ['seeker-launcher'] }] });
    const foe = opponent(at(0, 0, -400));
    step({ targetId: foe.id, throttleSet: .5 }, 120);
    step({ missile: true });
    const rounds = ship.missiles, energy = ship.energy;
    s.presence('p1', true);
    for (let i = 0; i < 240; i++) s.step();
    assert.ok(ship.position.every(Number.isFinite));
    s.presence('p1', false);
    const pose = [...ship.position];
    const flown = ship.combatFit.racks?.[0]?.missiles;
    step({}, 1);
    assert.ok(gap(pose, ship.position) < 5, 'no jump on return');
    assert.ok(ship.missiles <= rounds && ship.missiles === flown);
    assert.equal(player.missiles, ship.missiles);
    assert.ok(Number.isFinite(energy) && ship.energy <= ship.combatFit.stats.energyCapacity);
});

test('the synced record is plain, repeatable and matches the ship', () => {
    const { ship, pilot, step } = squad({ guests: [{ launchers: ['seeker-launcher'] }] });
    step({ throttleSet: 1, fire: true, afterburner: true }, 60);
    const sync = () => JSON.stringify(pilot.flight && pilotApiSync(pilot));
    const once = sync();
    assert.equal(sync(), once);
    const record = JSON.parse(once);
    assert.deepEqual([record.hull, record.shield, record.energy, record.missiles], [ship.hull, ship.shield, ship.energy, ship.missiles]);
    assert.doesNotThrow(() => structuredClone(pilot.save.player));
});

test('a knocked-out guest neither flies nor fires', () => {
    const { s, ship, step } = squad();
    step({ throttleSet: 1 }, 60);
    s.damageShip(ship, 1e5, 'environment', [...ship.position]);
    assert.equal(ship.poweredDown, true);
    const count = shots(s, ship.id).length;
    step({ fire: true, afterburner: true, throttleSet: 1 }, 30);
    assert.equal(shots(s, ship.id).length, count);
    assert.equal(ship.burning, false);
    assert.equal(ship.targetId, undefined);
});

test('releasing a pilot clears its devices and its registration', () => {
    const { s, ship, pilot, step } = squad({ guests: [{ utility: ['radar-decoy'] }] });
    step({ device: true });
    assert.equal(pilot.flight.tacticalDevices.decoy.live, true);
    releaseSquadPilot(s, pilot);
    assert.equal(pilot.flight.tacticalDevices.live, false);
    assert.equal(s.squadFlights.has(ship.id), false);
});

test('a knock-out inside the pilot step is not overwritten by it', () => {
    const { s, ship, pilot, step, at, opponent } = squad({ guests: [{ launchers: ['seeker-launcher'] }] });
    const foe = opponent(at(0, 0, -400));
    step({ targetId: foe.id, throttleSet: 1, afterburner: true }, 30);
    assert.ok(ship.burning && ship.rackProgress > 0);
    // The ship meets something solid: damage arrives in the middle of its own step.
    pilot.flight.resolvePlayerCollisions = () => pilot.flight.damagePlayer(1e5, 'collision');
    step({ throttleSet: 1, afterburner: true });
    assert.equal(ship.poweredDown, true);
    const down = () => assert.deepEqual([ship.burning, ship.targetId, ship.targetPart, ship.rackProgress, ship.energy, ship.throttle], [false, undefined, undefined, 0, 0, 0]);
    down();
    step({}, 5);
    down();
});

test('a lock does not survive a knock-out from outside', () => {
    const { s, ship, pilot, step, at, opponent, player } = squad({ guests: [{ launchers: ['seeker-launcher'] }] });
    const foe = opponent(at(0, 0, -400));
    step({ targetId: foe.id }, 30);
    s.damageShip(ship, 1e5, foe.id, [...ship.position], undefined, undefined, true);
    step({}, 2);
    assert.deepEqual([ship.poweredDown, ship.rackProgress, ship.targetPart], [true, 0, undefined]);
    // The lead's revive only restores the ship.
    Object.assign(ship, { hull: 60, poweredDown: false, dark: false, holdFire: false, pursuitHoldFire: false });
    step({ throttleSet: 1 }, 30);
    assert.equal(player.hull, ship.hull);
    assert.equal(ship.targetId, undefined);
    assert.ok(Math.hypot(...ship.velocity) > 5);
});

test('hunters of a guest take its canister, hunters of the host do not', () => {
    const { s, ship, pilot, step, at, opponent } = squad({ guests: [{ utility: ['radar-decoy'] }] });
    const foe = opponent(at(0, 0, -700)), other = opponent(at(-400, 0, -700));
    foe.targetId = ship.id;
    other.targetId = 'player';
    // Opponents answer the pilot who has them locked.
    step({ targetId: foe.id, device: true });
    const { decoy } = pilot.flight.tacticalDevices;
    let bait;
    for (let i = 0; i < 90 && !bait; i++) { foe.targetId = ship.id; step(); if (foe.decoyed) bait = s.resolveShipTarget(foe); }
    assert.ok(bait, 'the hunter took the canister');
    assert.ok(gap(bait.position.toArray?.() ?? bait.position, decoy.position) < 5);
    assert.equal(other.decoyed, undefined);
    step({}, 600);
    assert.equal(decoy.live, false);
    assert.equal(foe.decoyed === pilot.flight.tacticalDevices.decoySerial, false, 'the track ends with the canister');
    assert.ok(gap(s.resolveShipTarget(foe).position.toArray(), ship.position) < 5);
});

test('flares and decoys draw rounds aimed at their own pilot only', () => {
    const { s, ship, pilot, step, at, opponent } = squad({ host: { utility: ['countermeasures'] }, guests: [{ utility: ['countermeasures'] }] });
    const foe = opponent(at(0, 0, -900));
    pilot.flight.playerStats = (stats => () => ({ ...stats(), decoyChance: 100 }))(pilot.flight.playerStats);
    const atGuest = inbound(s, foe, ship.id, at(0, 0, -600));
    step();
    assert.equal(atGuest.targetId, undefined);
    assert.equal(atGuest.flares, pilot.flight.flareSalvo);
    assert.ok(pilot.save.player.countermeasureCooldown > 0);
    assert.ok(!(s.save.player.countermeasureCooldown > 0), 'the host still has its flares');
    const vitals = ship.hull + ship.shield;
    step({}, 240);
    assert.equal(ship.hull + ship.shield, vitals);
});

test('blast damage spares the squad and still counts on the opponent', () => {
    const { s, ship, step, at, place, opponent } = squad({ guests: [{ guns: ['mortar'] }] });
    const foe = opponent(at(0, 0, -160)), host = s.save.player;
    const before = [host.hull, host.shield, ship.hull, ship.shield], full = foe.hull + foe.shield;
    for (let i = 0; i < 240; i++) { place(ship, at(0, 0, 0)); place(host, at(18, 0, -160)); step({ targetId: foe.id, fire: true, throttleSet: 0 }); }
    assert.ok(foe.hull + foe.shield < full, 'mortar damage');
    assert.deepEqual([host.hull, host.shield, ship.hull, ship.shield], before);
});

test('a lagged gun round flies on in the present after it has caught up', () => {
    const { s, ship, step, at, opponent } = squad();
    opponent(at(0, 0, -2500));
    step({ throttleSet: 0 }, 12);
    const fire = delay => {
        step({ fire: true, aimAssist: false }, 1, delay);
        const [round] = shots(s, ship.id);
        const flown = ship.position[2] - where(s, round).z;
        step({}, 240);
        assert.equal(shots(s, ship.id).length, 0);
        return flown;
    };
    const plain = fire(0), lagged = fire(.1), speed = WEAPONS.pulse.speed;
    near(lagged - plain, 6 * speed / 60, .15 * speed / 60);
});

test('opponents choose a guest like any other pilot', () => {
    const { s, ship, step, at, place, opponent } = squad();
    const foe = opponent(at(200, 0, -500));
    place(s.save.player, at(-3000, 0, 0));
    foe.targetId = undefined;
    step({}, 2);
    assert.equal(ship.holdFire, false);
    s.resolveShipTarget(foe);
    assert.equal(foe.targetId, ship.id, 'the nearer guest');
    foe.still = false;
    const vitals = ship.hull + ship.shield;
    let least = vitals;
    for (let i = 0; i < 60 * 40 && least === vitals; i++) { step({ throttleSet: .3 }); least = Math.min(least, ship.hull + ship.shield); }
    assert.ok(least < vitals, 'the opponent fired on the guest');
});

test('a guest remembers their own last fix independently of the host',()=>{
    const {s,pilot,at,opponent}=squad();
    const step=actions=>stepSquadPilot(s,pilot,actions,1/60);
    const foe=opponent(at(0,0,-200)), flight=pilot.flight;
    const hostFix=[100,200,300];
    foe.lastSeenPosition=[...hostFix];
    foe.playerLockOccludedUntil=5;
    step({targetId:foe.id});
    assert.deepEqual(foe.lastSeenPosition,hostFix);
    assert.equal(foe.playerLockOccludedUntil,5);
    assert.ok(!flight.getTargetRef().memory);
    const seen=[...foe.position];
    flight.lineBlocked=()=>true;
    foe.position[0]+=10;
    step({});
    assert.ok(flight.getTargetRef().memory);
    assert.deepEqual(flight.getTargetRef().position,seen);
    assert.deepEqual(foe.lastSeenPosition,hostFix);
});
