import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Scene, Vector3 } from '../../vendor/three.module.min.js';
import { squad, squadSave } from '../helpers/squad.mjs';
import { SquadDevices } from '../../src/game/multiplayer/squadDevices.js';
import { SquadFlight } from '../../src/game/multiplayer/squadFlight.js';
import { SquadSession } from '../../src/game/multiplayer/squadSession.js';
import { SquadSimulation } from '../../src/game/multiplayer/squadSimulation.js';
import { SpaceRenderer } from '../../src/game/render.js';
import { GameSession } from '../../src/game/game.js';
import { deviceReadout } from '../../src/game/flightEquipment.js';
import { createDroneUnit, normalizeDroneFleet } from '../../src/game/droneData.js';
import { DE_CATALOG } from '../../src/game/i18n-de.js';
import { getLanguage, setLanguage } from '../../src/game/i18n.js';
import { LAUNCHERS } from '../../src/game/weapons.js';

const STEP = 1 / 60;

// One pilot's cockpit: everything it shows comes from the events of the host.
function cockpit(s, id) {
    const log = { sounds: [], cues: [], notes: [], main: [], salvos: [], puffs: 0, news: [] };
    const seat = s.squad.byId.get(id), player = structuredClone({ ...seat.save.player, deviceReadyAt: undefined });
    // main.js starts every multiplayer flight without a fleet.
    player.droneFleet = normalizeDroneFleet(undefined, player.outfitting.loadouts, { activeShipId: player.shipId });
    const session = { save: { player, world: { time: 0 } }, ships: [],
        renderer: { spawnImpact: () => log.puffs++, showFlareSalvo: salvo => log.salvos.push(salvo) },
        audio: { playCockpit: sound => log.cues.push(sound) }, ui: { pushEvent: text => log.news.push(text) },
        playWorldSound: sound => log.sounds.push(sound),
        setOwnMonitorStatus: (text, ms, summary) => log.notes.push(summary ?? text), setMonitorStatus: text => log.main.push(text) };
    const flight = { controller: { localId: id }, session, shipsById: new Map(), devices: new SquadDevices(), pendingActions: {} };
    return { id, log, session, player, flight, get devices() { return flight.devices; },
        show(events, tick) {
            for (const e of JSON.parse(JSON.stringify(events))) flight.devices.receive(flight, e);
            const pose = (ship, id = ship.id) => ({ id, hostile: !!ship.hostile, position: [...ship.position], rotation: [...ship.rotation], velocity: [...ship.velocity] });
            for (const row of s.squad.seats) flight.shipsById.set(row.id, pose(row.ship, row.id));
            for (const ship of s.ships) if (!ship.squadId) flight.shipsById.set(ship.id, pose(ship));
            Object.assign(player, { ...pose(seat.ship, id), shield: seat.ship.shield, energy: seat.ship.energy });
            session.save.world.time = tick * STEP;
            flight.devices.sample(flight, tick);
        } };
}
// Runs the host and feeds every view at the ordinary 20 snapshots per second.
function run(world, ids = ['host', 'p1', 'p2']) {
    const { s } = world, views = new Map(ids.filter(id => s.squad.byId.has(id)).map(id => [id, cockpit(s, id)]));
    let message, bytes = 0;
    const sim = new SquadSimulation(data => { message = data; });
    sim.session = s;
    const publish = () => {
        sim.snapshot();
        const events = message.events.filter(e => ['devices', 'device-note', 'flare'].includes(e.type));
        bytes += JSON.stringify(events).length;
        for (const view of views.values()) view.show(events, s.tick);
        return events;
    };
    return { ...world, sim, views, publish, get bytes() { return bytes; },
        go(actions = {}, count = 3) {
            const events = [];
            for (let i = 0; i < count || s.tick % 3; i++) { world.step(i ? {} : actions); if (s.tick % 3 === 0) events.push(...publish()); }
            return events;
        } };
}
const kit = { launchers: ['prox-launcher', 'seeker-launcher'], utility: ['radar-decoy', 'countermeasures'] };
// A seeker already on its way, in the form the NPC racks launch it.
function inbound(s, foe, targetId, from) {
    const slot = s.projStore.alloc(), rack = LAUNCHERS.seeker, start = new Vector3(...from);
    const to = targetId === 'player' ? s.save.player : s.ships.find(ship => ship.id === targetId);
    s.projStore.setPosV(slot, start);
    s.projStore.snapshot(slot);
    s.projStore.setVelV(slot, new Vector3(...to.position).sub(start).normalize().multiplyScalar(rack.speed));
    s.projectiles.push({ id: 'p-' + ++s.projectileCounter, kind: 'missile', ownerId: foe.id, slot, salvo: 1, damage: rack.damage, life: rack.life, targetId,
        faction: foe.faction, launcherId: 'seeker', hitWeapon: rack, homingSpeed: rack.homingSpeed, homingTurn: rack.homingTurn, shield: rack.projectileShield });
}
const near = (a, b, limit) => assert.ok(a.distanceTo(b) < limit, `${a.distanceTo(b).toFixed(3)} units apart`);

test('every cockpit shows a guest decoy where the authority flies it, until it burns out', () => {
    const w = run(squad({ guests: [kit, {}] })), own = w.pilot.flight;
    w.go({ device: true });
    const [mine, host] = [w.views.get('p1'), w.views.get('host')];
    assert.ok(own.tacticalDevices.decoy.live);
    assert.equal(mine.session.tacticalDevices.decoy.live, true);
    assert.equal(host.session.tacticalDevices, undefined, 'the host has no markers for a device of another pilot');
    assert.equal(host.session.squadDevices.length, 1);
    let quiet = 0;
    for (let i = 0; i < 100; i++) {
        if (!w.go().some(e => e.put)) quiet++;
        if (!own.tacticalDevices.decoy.live) break;
        near(mine.session.tacticalDevices.decoy.point, own.tacticalDevices.decoy.point, .1);
        near(host.session.squadDevices[0].decoy.point, own.tacticalDevices.decoy.point, .1);
    }
    assert.ok(quiet > 90, 'an undisturbed decoy needs no traffic');
    for (let i = 0; i < 60; i++) w.go();
    assert.equal(own.tacticalDevices.decoy.live, false);
    assert.equal(mine.session.tacticalDevices.live, false);
    assert.equal(host.session.squadDevices[0].live, false);
    assert.deepEqual(mine.log.sounds, ['flak-launch']);
    assert.deepEqual([mine.log.puffs, host.log.puffs], [1, 1]);
});

test('charges of two pilots arm, trip and burst in every cockpit', () => {
    const w = run(squad({ host: kit, guests: [kit] })), { s, ship, place, at, opponent } = w;
    place(ship, at(0, 0, 0)); place(s.save.player, at(-900, 0, 0));
    const host = w.views.get('host'), mine = w.views.get('p1');
    w.go({ proximity: true });
    s.inputPacket('host', { sequence: 1, proximity: true }); w.go();
    const real = w.pilot.flight.tacticalDevices.charges[0], seen = mine.session.tacticalDevices.charges[0];
    assert.ok(real.live && s.tacticalDevices.charges[0].live);
    assert.deepEqual([real.ownerId, s.tacticalDevices.charges[0].ownerId], [ship.id, 'player']);
    assert.deepEqual([mine.session.squadDevices.length, host.session.squadDevices.length], [1, 1]);
    assert.ok(host.session.tacticalDevices.charges[0].live && host.session.squadDevices[0].charges[0].live);
    place(ship, at(0, 0, -400));
    for (let i = 0; i < 30; i++) w.go();
    near(seen.point, real.point, .1);
    assert.equal(seen.armed, true);
    assert.ok(Math.abs(seen.armedAge - real.armedAge) < .02);
    assert.equal(seen.trigger, Math.round(real.trigger * 100) / 100);
    const foe = opponent(real.point.toArray().map((v, i) => v + (i ? 0 : 8)));
    let fuse = false, burst;
    for (let i = 0; i < 40 && !burst; i++) {
        w.step();
        if (s.tick % 3) continue;
        burst = s.squad.events.find(e => e.type === 'flak');
        w.publish();
        fuse ||= seen.fuse >= 0;
    }
    assert.ok(fuse, 'the tripped fuse is visible');
    assert.equal(burst.sound, 'ward-mine-burst');
    assert.equal(seen.live, false);
    assert.ok(foe.hull < foe.maxHull || foe.shield < foe.maxShield);
    assert.deepEqual(mine.log.sounds.filter(id => id.startsWith('ward')), ['ward-mine-alert']);
    assert.ok(mine.log.main.length === 1 && host.log.main.length === 0, 'only the owner reads the hit');
});

test('results reach the pilot who pressed, in the language of that cockpit, with the real cooldown', () => {
    const w = run(squad({ guests: [{ utility: ['shield-capacitor'] }, {}] })), language = getLanguage();
    const mine = w.views.get('p1'), others = [w.views.get('host'), w.views.get('p2')];
    const seat = w.guest, readout = () => deviceReadout(mine.session.save, seat.stats);
    try {
        setLanguage('en');
        w.go();
        assert.equal(readout().ready, false, 'full shields');
        w.go({ device: true });
        assert.deepEqual(mine.log.notes, ['SHIELDS FULL']);
        w.ship.shield = 5;
        w.go({ device: true });
        assert.match(mine.log.notes.at(-1), /^SHIELDS \+\d+$/);
        assert.deepEqual(mine.log.cues, ['shieldRestore']);
        assert.equal(readout().surge, true);
        assert.equal(readout().seconds, 20);
        w.go({}, 300);
        const real = seat.save.player.deviceReadyAt - w.s.save.world.time;
        assert.ok(Math.abs(readout().seconds - real) <= 1);
        setLanguage('de');
        w.go({ device: true });
        assert.equal(mine.log.notes.at(-1), DE_CATALOG['RECHARGING · {s}s'].replace('{s}', Math.ceil(real)));
        w.go({}, 1000);
        w.ship.shield = 5; w.ship.energy = 100; w.go();
        assert.equal(readout().ready, true);
    } finally { setLanguage(language); }
    for (const view of others) {
        assert.deepEqual(view.log.notes, []);
        assert.deepEqual(view.log.cues, []);
        assert.equal(view.player.deviceReadyAt, undefined);
    }
});

test('a hunter of the host and one of the guest each follow the decoy of their own target', () => {
    const w = run(squad({ host: kit, guests: [kit] })), { s, ship, at, place, opponent } = w;
    place(s.save.player, at(-600, 0, 0)); place(ship, at(600, 0, 0));
    const hunters = [['player', -600], [ship.id, 600]].map(([targetId, x]) => {
        const foe = opponent(at(x, 0, -1100));
        Object.assign(foe, { targetId, playerAwareness: 1, rotation: [0, 1, 0, 0] });
        return foe;
    });
    w.go({}, 30);
    hunters[0].targetId = 'player'; hunters[1].targetId = ship.id;
    s.inputPacket('host', { sequence: 1, device: true });
    w.go({ device: true });
    const sets = [s.tacticalDevices, w.pilot.flight.tacticalDevices];
    assert.deepEqual(sets.map(state => state.decoy.live), [true, true]);
    assert.deepEqual(sets.map(state => state.decoy.ownerId), ['player', ship.id]);
    const followed = [new Set(), new Set()];
    for (let i = 0; i < 80; i++) { w.go(); hunters.forEach((foe, n) => foe.decoyed && followed[n].add(foe.decoyed)); }
    assert.deepEqual(followed.map(set => [...set]), sets.map(state => [state.decoy.serial]));
});

test('every device message has a German text', () => {
    for (const file of ['tacticalDevices', 'flightEquipment', 'multiplayer/squadDevices']) {
        const source = fs.readFileSync(new URL(`../../src/game/${file}.js`, import.meta.url), 'utf8');
        const keys = [...source.matchAll(/(?:key:|refuse\(|status\(session,)([^\n]*)/g)].flatMap(row => [...row[1].matchAll(/'([^']{4,})'/g)]).map(row => row[1]).filter(key => key !== 'reward' && key !== 'shieldRestore');
        if (file !== 'multiplayer/squadDevices') assert.ok(keys.length >= 5, file);
        for (const key of keys) assert.ok(DE_CATALOG[key], key);
    }
});

test('two salvos burn at once, each from its own ship', () => {
    const w = run(squad({ host: kit, guests: [kit] })), { s, ship, at, opponent } = w;
    const foe = opponent(at(0, 0, -700)), view = w.views.get('host');
    for (const flight of [s, w.pilot.flight]) flight.playerStats = (stats => () => ({ ...stats.call(flight), decoyChance: 100 }))(flight.playerStats);
    for (const target of ['player', ship.id]) inbound(s, foe, target, at(target === 'player' ? -400 : 0, 0, -600));
    const events = w.go();
    assert.deepEqual(events.filter(e => e.type === 'flare').map(e => e.id).sort(), ['host', 'p1']);
    assert.equal(view.log.salvos.length, 2);
    assert.deepEqual(view.log.cues, ['flare-dispense'], 'only the own dispenser is heard in the cockpit');
    for (const [salvo, owner] of [[view.devices.salvos.get('host').salvo, s.flareSalvo], [view.devices.salvos.get('p1').salvo, w.pilot.flight.flareSalvo]]) {
        near(salvo.origin, owner.origin, .02);
        assert.ok(Math.abs(salvo.age - owner.age) <= .051);
    }
    for (let i = 0; i < 70; i++) w.go();
    assert.equal(view.devices.salvos.get('p1').salvo.age, 3);
});

function withDrones(seat, types) {
    const p = seat.save.player, bays = p.outfitting.loadouts[p.shipId].droneBays;
    for (const id in p.droneFleet.unitsById) delete p.droneFleet.unitsById[id];
    types.forEach((type, i) => {
        const id = 'drone-unit-' + (i + 1);
        p.droneFleet.unitsById[id] = createDroneUnit(id, type);
        Object.assign(bays[i], { mode: type, unitIds: [id] });
    });
}
test('drones of host and guest fly beside their own ships in every cockpit through hard turns', () => {
    const roster = ['host', 'p1'].map((id, index) => ({ id, name: id, paint: 0, index, save: squadSave({ shipId: 'torsas' }) }));
    for (const seat of roster) withDrones(seat, ['pdc', 'repair']);
    const s = new SquadSession({ roster, seed: 718 });
    s.tickArenaRun = () => {}; s.save.arenaRun.countdown = 0; s.arenaDeployment = undefined;
    const [lead, guest] = s.squad.seats, origin = [...s.save.player.position];
    s.save.player.position[1] = guest.ship.position[1] = origin[1] + 6000; guest.ship.position[0] = origin[0] + 300; guest.ship.position[2] = s.save.player.position[2];
    let sequence = 0;
    const step = () => { for (const id of ['host', 'p1']) s.inputPacket(id, { sequence, pitch: Math.sin(s.tick / 90), yaw: .8, roll: .3, throttleSet: .8, afterburner: s.tick % 400 > 300 }); sequence++; s.step(); };
    const w = run({ s, step }), views = [...w.views.values()], errors = [];
    for (let i = 0; i < 300; i++) {
        w.go();
        for (const { id, session, player } of views) {
            const units = { ...player.droneFleet.unitsById, ...session.npcDroneUnits };
            for (const seat of [lead, guest]) for (const [name, unit] of Object.entries(seat.save.player.droneFleet.unitsById)) {
                const real = seat === lead ? unit : Object.values(s.npcDroneUnits).find(u => u.ownedUnit === unit);
                if (!(real?.position && real.state === 'escorting')) continue;
                const shown = units[seat.id === id ? name : seat.id + '/' + name];
                assert.ok(shown?.position, `${id} sees ${seat.id} ${name}`);
                errors.push(new Vector3(...shown.position).distanceTo(new Vector3(...real.position)));
            }
        }
    }
    errors.sort((a, b) => a - b);
    assert.ok(errors.length > 2000);
    assert.ok(errors[Math.floor(.99 * errors.length)] < 1.2, 'p99 ' + errors[Math.floor(.99 * errors.length)]);
    const seconds = s.tick / 60;
    assert.ok(w.bytes / seconds < 2000, `${(w.bytes / seconds).toFixed(0)} bytes per second for four drones`);

    // A lost drone leaves the bay readout of its owner and every other view.
    const bays = view => GameSession.prototype.droneFleetSummary.call({ save: { player: view.player }, dronePdcPolicy: () => 'defend' }).bays.map(bay => [bay.mode, bay.operational]);
    for (const view of views) assert.deepEqual(bays(view), [['pdc', 1], ['repair', 1]]);
    const lostUnit = Object.values(s.npcDroneUnits)[0], name = lostUnit.ownedUnit.id;
    lostUnit.hull = lostUnit.ownedUnit.hull = 0; lostUnit.state = 'destroyed';
    w.go();
    const [host, mine] = [w.views.get('host'), w.views.get('p1')];
    assert.equal(mine.player.droneFleet.unitsById[name].state, 'destroyed');
    assert.deepEqual(bays(mine), [['pdc', 0], ['repair', 1]]);
    assert.deepEqual(bays(host), [['pdc', 1], ['repair', 1]]);
    assert.equal(host.session.npcDroneUnits['p1/' + name], undefined);
    assert.deepEqual([mine.log.news.length, host.log.news.length], [1, 0]);

    // A pilot who comes back starts from nothing and sees the whole field.
    s.presence('p1', true); w.sim.process({ type: 'presence', id: 'p1', away: true });
    w.go();
    w.sim.process({ type: 'presence', id: 'p1', away: false, wake: 2 });
    const back = cockpit(s, 'p1');
    w.views.set('p1', back);
    w.go();
    assert.deepEqual(bays(back), [['pdc', 0], ['repair', 1]]);
    assert.ok(Object.keys(back.session.npcDroneUnits).length === 2);
    assert.equal(host.devices.drones.size, 3, 'the others keep what they already show');
});

test('a returning pilot finds decoys and charges in place without hearing old launches', () => {
    const w = run(squad({ host: kit, guests: [kit] })), { s } = w;
    s.inputPacket('host', { sequence: 1, device: true, proximity: true });
    w.go({}, 60);
    w.sim.process({ type: 'presence', id: 'p1', away: true }); w.go();
    w.sim.process({ type: 'presence', id: 'p1', away: false, wake: 1 });
    const back = cockpit(s, 'p1'), host = w.views.get('host'), before = host.log.sounds.length;
    w.views.set('p1', back);
    w.go();
    const [state] = back.session.squadDevices;
    near(state.decoy.point, s.tacticalDevices.decoy.point, .1);
    near(state.charges[0].point, s.tacticalDevices.charges[0].point, .1);
    assert.deepEqual(back.log.sounds, []);
    assert.equal(host.log.sounds.length, before, 'the repeat is silent for the others');
});

test('host and guest can lock a Brigid repair drone on screen and on the target key', () => {
    const w = run(squad({ guests: [{}] })), { s, ship, at, place, opponent } = w;
    place(ship, at(0, 0, 0)); place(s.save.player, at(60, 0, 0));
    const brigid = opponent(at(0, 0, -500), { spec: { capital: true, hullId: 'caravan' } });
    brigid.capitalMountHull[0] *= .2; brigid.hull = brigid.maxHull * .4;
    let drone;
    for (let i = 0; i < 200 && !drone; i++) { w.go(); drone = Object.values(s.npcDroneUnits ?? {}).find(u => u.targetable && u.state === 'escorting'); }
    assert.ok(drone, 'the carrier sends out a repair drone');
    for (const id of ['host', 'p1']) {
        const { flight, session } = w.views.get(id);
        const unit = session.npcDroneUnits[drone.id];
        assert.ok(unit.targetable);
        assert.equal(unit.ownerId, brigid.id);
        const view = Object.assign(Object.create(SquadFlight.prototype), flight);
        view.session = Object.assign(session, { ships: [...flight.shipsById.values()].filter(a => a.id !== id).map(a => ({ ...a, hull: 1 })), playerStats: () => ({ radarRange: 5000 }) });
        GameSession.prototype.selectPickedTarget.call({ arena: { multiplayer: view } }, { kind: 'drone', id: drone.id });
        assert.equal(view.pendingActions.targetId, drone.id);
        const seen = new Set();
        for (let i = 0; i < 8; i++) { view.cycleTarget(); seen.add(view.pendingActions.targetId); }
        assert.ok(seen.has(drone.id));
        view.cycleTarget(true);
        assert.equal(view.pendingActions.targetId, brigid.id);
        s.inputPacket(id, { sequence: 100000, targetId: drone.id });
        w.s.step();
        const seat = s.squad.byId.get(id);
        assert.equal(id === 'host' ? s.save.player.currentTargetId : seat.ship.targetId, drone.id);
        const contact = GameSession.prototype.targetableRepairDrone.call({ npcDroneUnits: session.npcDroneUnits, save: session.save, playerStats: () => ({ radarRange: 5000 }) }, drone.id);
        assert.equal(contact, unit);
    }
});

test('the renderer draws several salvos and device sets and returns them to the pool', () => {
    const r = Object.create(SpaceRenderer.prototype);
    r.scene = new Scene();
    const salvo = age => ({ age, origin: new Vector3(), drift: new Vector3(), starts: Array.from({ length: 6 }, () => new Vector3()), directions: Array.from({ length: 6 }, () => new Vector3()) });
    const a = salvo(0), b = salvo(0);
    r.showFlareSalvo(a); r.showFlareSalvo(b);
    assert.equal(r.flareSalvos.filter(v => v.salvo).length, 2);
    r.clearFlares(); r.showFlareSalvo(a);
    assert.equal(r.flareSalvos.length, 2);
    const states = ['p1', 'p2'].map(() => ({ live: true, decoy: { live: false }, charges: Array.from({ length: 3 }, () => ({ live: false })) }));
    r.syncTacticalDevices(undefined, 1, states);
    assert.equal(r.tacticalFx, undefined);
    assert.equal(r.squadFx.length, 2);
    r.syncTacticalDevices(states[0], 1);
    assert.ok(r.tacticalFx);
    assert.ok(r.squadFx.every(fx => fx.root.parent !== r.scene));
});
