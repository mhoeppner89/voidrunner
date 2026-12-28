// A real Squadron Run session with chosen fits. Arrivals are held back so each
// test places its own opponents. A `still` ship keeps its course and pose.
import { Quaternion, Vector3 } from '../../vendor/three.module.min.js';
import { newArenaRun } from '../../src/game/arenaRun.js';
import { createPilotFitting } from '../../src/game/multiplayer/pilotFitting.js';
import { SquadSession } from '../../src/game/multiplayer/squadSession.js';
import * as pilotApi from '../../src/game/multiplayer/squadPilot.js';

const storage = {};
globalThis.window ??= {};
globalThis.window.localStorage ??= { getItem: key => storage[key] ?? null, setItem: (key, value) => { storage[key] = value; }, removeItem: key => { delete storage[key]; } };

export function squadSave({ shipId = 'talon', groups = 'ALL', guns = ['pulse-cannon', 'pulse-cannon'], launchers = [], turrets = [], utility = [], defense = [] } = {}, seed = 718) {
    const save = newArenaRun(false, seed), player = createPilotFitting(shipId).player;
    const loadout = player.outfitting.loadouts[shipId];
    for (const [key, ids] of Object.entries({ guns, launchers, turrets, utility, defense })) loadout[key] = loadout[key].map((_, i) => ids[i] ?? null);
    loadout.fireGroups.activeGroup = groups;
    Object.assign(save.player, createPilotFitting(shipId, player.outfitting).player);
    Object.assign(save.arenaRun, { rewardChosen: true, hullChosen: true, decisions: { 0: true }, kills: 0, levels: 0, revives: 0, knockouts: 0 });
    save.arena = { run: true, preview: true };
    return { player: save.player, arenaRun: save.arenaRun, settings: { flightAssist: true, targetTracking: false }, arena: save.arena };
}

export function squad({ host = {}, guests = [{}], seed = 718 } = {}) {
    const roster = [host, ...guests].map((fit, index) => ({ id: index ? 'p' + index : 'host', name: 'Pilot ' + index, paint: 0, index, save: squadSave(fit, seed) }));
    const s = new SquadSession({ roster, seed, pilotApi });
    s.tickArenaRun = () => {};
    s.save.arenaRun.countdown = 0;
    s.arenaDeployment = undefined;
    const update = s.updateShip;
    s.updateShip = function (ship, dt, ...rest) {
        if (!ship.still) return update.call(this, ship, dt, ...rest);
        for (let i = 0; i < 3; i++) ship.position[i] += ship.velocity[i] * dt;
    };
    const guest = s.squad.seats[1];
    let sequence = 0;
    const step = (actions = {}, count = 1, delay = 0) => {
        for (let i = 0; i < count; i++) {
            s.inputPacket('p1', { sequence: sequence++, ...actions }, delay);
            s.step();
        }
    };
    // Far from the site's own terrain, all ships at rest.
    const origin = new Vector3(...s.save.player.position).add(new Vector3(0, 6000, 0));
    const at = (x, y, z) => [origin.x + x, origin.y + y, origin.z + z];
    const place = (ship, position, rotation = [0, 0, 0, 1], velocity = [0, 0, 0]) => {
        for (let i = 0; i < 3; i++) { ship.position[i] = position[i]; ship.velocity[i] = velocity[i]; }
        for (let i = 0; i < 4; i++) ship.rotation[i] = rotation[i];
        ship.flightAngularVelocity?.set(0, 0, 0);
        ship.prevPosition = new Float64Array(ship.position);
        ship.prevRotation = new Float64Array(ship.rotation);
        ship.throttle = 0;
        return ship;
    };
    place(s.save.player, at(-400, 0, 0));
    s.squad.seats.slice(1).forEach((seat, i) => place(seat.ship, at(i * 200, 0, 0)));
    const opponent = (position, { still = true, spec = {}, ...fields } = {}) => {
        const ship = s.spawnRunShip({ hullId: 'scrapper', tier: 'novice', faction: 'pirates', ...spec }, s.ships.length, { position, largeClear: true });
        place(ship, position);
        return Object.assign(ship, { still }, fields);
    };
    return { s, guest, ship: guest.ship, pilot: guest.pilot, player: guest.save.player, step, at, place, opponent };
}

export const facing = (from, to) => new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(...to).sub(new Vector3(...from)).normalize()).toArray();
export const shots = (s, id) => s.projectiles.filter(shot => shot.ownerId === id);
