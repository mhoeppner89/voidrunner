// Fixed-step damage on small hulls. The incoming bearing chooses the circuit,
// the actual strike point chooses a nozzle or a gun on that circuit.
import { Vector3 } from 'three';
import { struckSystem, hitSide, closestMount } from './fighterImpact.js';
import { shipModel } from './shipInstances.js';
import { SHIP_MOUNT_ANCHORS } from './shipMounts.js';
import { explorationText as tr } from './explorationData.js';

import { FAILURE_WEAR, FAILURE_HULL, BYPASS_DELAY, receiverSweep } from './fighterWear.js';
export { FAILURE_WEAR, FAILURE_HULL, BYPASS_DELAY, receiverSweep, radarDamaged } from './fighterWear.js';
const systems = ['drive', 'guns', 'radar'];
const offset = new Vector3();

// Only the first critical circuit trips. Once the emergency bus is carrying
// it, more hits in that sector can knock it out again. No stacking debuffs.
export function damagePilotSystem(player, hull, amount, position, origin) {
    if (!(player.hull > 0 && hull > 0 && amount > 0)) return false;
    const zone = struckSystem(player, position, origin);
    if (!zone) return false;
    const state = player.fighterDamage ??= {drive:0, guns:0, radar:0, quiet:0};
    if (state.kind && state.quiet < BYPASS_DELAY) state.quiet = 0;
    if (state.kind && state.kind !== zone) return false;
    state[zone] = Math.min(1, state[zone] + amount / hull);
    if (player.hull > hull * FAILURE_HULL || state[zone] < FAILURE_WEAR ||
        state.kind && state.quiet < BYPASS_DELAY) return false;
    const anchors = SHIP_MOUNT_ANCHORS[shipModel(player.shipId)];
    if (zone === 'guns') {
        const guns = player.outfitting?.loadouts?.[player.shipId]?.guns;
        state.mount = closestMount(anchors?.guns, guns);
        if (state.mount < 0) return false;
        state.side = Math.sign(anchors?.guns?.[state.mount]?.[0] ?? 0);
    } else if (zone === 'drive') {
        const i = closestMount(anchors?.drive);
        state.side = hitSide() ? Math.sign(anchors?.drive?.[i]?.[0] ?? 0) : 0;
    }
    state.kind = zone;
    state.quiet = 0;
    state[zone] = 0;
    return true;
}

export function restorePilotSystems(player, hull) {
    const d = player.fighterDamage;
    if (!d) return;
    if (typeof d !== 'object' || Array.isArray(d) || player.hull >= hull - .001 ||
        (d.kind != null && !systems.includes(d.kind))) {
        delete player.fighterDamage;
        return;
    }
    for (const key of systems) d[key] = Number.isFinite(d[key]) ? Math.min(1,Math.max(0,d[key])) : 0;
    d.quiet = Number.isFinite(d.quiet) ? Math.min(BYPASS_DELAY,Math.max(0,d.quiet)) : 0;
    if (d.kind === 'drive' && d.side !== -1 && d.side !== 1) d.side = 0;
    if (d.kind === 'guns' && (!Number.isInteger(d.mount) || d.mount < 0 || d.mount > 15)) d.mount = 0;
}

export function stepBypass(d, dt, busy) {
    if (!d?.kind || d.quiet >= BYPASS_DELAY) return false;
    d.quiet = busy ? 0 : d.quiet + dt;
    if (d.quiet < BYPASS_DELAY - 1e-8) return false;
    d.quiet = BYPASS_DELAY;
    return true;
}

// The healthy nozzle keeps pushing. Under power the pilot feels a short pull
// each time the damaged side cuts. Do not steer the camera or change coasting.
export function damagedThrust(d, velocity, orientation, acceleration, time, dt) {
    if (d.quiet >= BYPASS_DELAY) return acceleration * .9;
    const drop = time % 1.65 < .33 || time % 1.65 > 1.43;
    if (d.side && drop) velocity.addScaledVector(offset.set(1,0,0).applyQuaternion(orientation), d.side * acceleration * .09 * dt);
    return acceleration * (drop ? .48 : .76);
}

export const gunDelay = (d, index) => d?.kind === 'guns' && d.mount === index ?
    (d.quiet < BYPASS_DELAY ? 2 : 1.25) : 1;

// Only the passive long-range receiver is affected. Pilots keep optical
// contacts, their selected track and active echoes. No random skill rolls.
export function receiverGain(d, time) {
    if (d?.kind !== 'radar') return 1;
    if (d.quiet >= BYPASS_DELAY) return .85;
    return receiverSweep(time);
}

const label = d => d.kind === 'guns' ? tr(['Kanone ', 'Gun ']) + (d.mount+1)
    : d.kind === 'radar' ? 'Radar'
    : d.side === -1 ? tr(['Antrieb links','Left drive'])
    : d.side === 1 ? tr(['Antrieb rechts','Right drive']) : tr(['Antrieb','Drive']);
export function faultSummary(d) {
    return d.quiet >= BYPASS_DELAY ? tr(['NOTBETRIEB', 'ON BYPASS']) :
        (d.kind === 'drive' ? tr(['ANTRIEB','DRIVE']) : label(d).toUpperCase()) +
        (d.quiet > 0 ? ' '+Math.ceil(BYPASS_DELAY-d.quiet)+'s' : ' !');
}
// A short action cue shares the existing event line. The long version
// lives on the flight deck, never over the canopy.
export function bypassCue(d, boosting, firing) {
    if (boosting) return tr(['BOOST AUS · 5s', 'NO BOOST · 5s']);
    if (firing) return tr(['FEUERPAUSE · 5s', 'HOLD FIRE · 5s']);
    return tr(['NOTBETRIEB ', 'BYPASS ']) + Math.ceil(BYPASS_DELAY-d.quiet) + 's';
}
export function faultReport(d) {
    if (!d?.kind) return;
    const bypass = d.quiet >= BYPASS_DELAY;
    const effect = d.kind === 'drive' ? (bypass
        ? tr(['Schub stabil, aber verringert.', 'Thrust is steady but reduced.'])
        : tr(['Der Schub setzt immer wieder aus.', 'Thrust cuts in and out.']))
        : d.kind === 'guns' ? (bypass
        ? tr(['Die Kanone lädt noch etwas langsamer nach.', 'The gun still cycles a little slower.'])
        : tr(['Die Kanone braucht doppelt so lange zum Nachladen.', 'The gun takes twice as long to reload.']))
        : (bypass ? tr(['Reichweite leicht verringert.', 'Range is slightly reduced.'])
        : tr(['Ferne Kontakte fallen aus. Der Radarimpuls funktioniert.', 'Distant contacts drop out. You can still pulse the radar.']));
    const advice = bypass
        ? tr(['Lass die Hülle im Hafen reparieren.', 'Repair the hull in port for full power.'])
        : tr(['Feuere 5 Sekunden lang nicht, lass den Nachbrenner aus und vermeide Hüllentreffer. Dann greift der Notbetrieb.',
            'To engage the bypass, go 5 seconds without firing, boosting or taking hull damage.']);
    return {title:label(d) + (bypass ? tr([' · Notbetrieb',' · On bypass']) : tr([' · beschädigt',' · Damaged'])),
        effect, advice, bypass};
}
