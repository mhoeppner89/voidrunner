// The ordered roster carries changes of phase, not a stream of countdown
// values. The launch tick also identifies one frozen ray across snapshots.
import { Quaternion, Vector3 } from 'three';
import { bargeLauncher, FLAK } from '../bargeLaunchers.js';
import { t } from '../i18n.js';

export function writeSquadWarning(session, ship, actor) {
    if (ship.capitalClass) {
        actor.capitalDisarmed = !!ship.capitalDisarmed;
        if (ship.capitalAttack === 'CHARGING' && (ship.variant === 'siege' || ship.variant === 'barge'))
            actor.chargeTick = session.tick + Math.round(60 * ship.capitalAttackRemaining);
    }
    if (!ship.arenaRunEnemy || ship.poweredDown || ship.surrendered) return;
    const fit = ship.combatFit, lance = ship.lance;
    // The frozen lance can outlive a change of pursuit target. A frigate
    // can also train its torpedoes on a different ship from its batteries.
    if (lance?.active) {
        actor.lockTargetId = session.pilotId(lance.target);
        actor.lockCue = 'LANCE LOCK';
        actor.locked = !!lance.frozen;
        return;
    }
    if (!(fit?.lock > 0) || fit.lockCheckedAt !== session.save.world.time) return;
    actor.lockTargetId = session.pilotId(fit.lockTarget);
    actor.locked = fit.lock >= 1;
    if (fit.lockRack === 'barge') {
        const guided = bargeLauncher(ship) === FLAK;
        actor.lockCue = ship.bargeLaunch.phase === 'warning'
            ? guided ? 'BARRAGE LAUNCH' : 'BARRAGE LAUNCH — BREAK LOCK'
            : guided ? 'BARRAGE LOCK' : 'BARRAGE LOCK · CROSS FAST';
    } else actor.lockCue = ship.capitalTorpedoWarning ? 'TORPEDO LOCK · EVADE' : 'MISSILE LOCK — BREAK AWAY';
}

export function syncSquadWarnings(flight, snapshot) {
    const { me, session, audioFlight } = flight;
    let cue, priority = 0, warble = false, regular = false;
    for (const actor of snapshot.actors) {
        const ship = flight.shipsById.get(actor.id);
        if (!ship || !ship.hostile) continue;
        const local = !me.poweredDown && actor.lockTargetId === me.id;
        ship.lockTargetId = actor.lockTargetId;
        ship.lockProgress = local ? actor.locked ? 1 : .5 : 0;
        ship.capitalAttackRemaining = actor.chargeTick == null ? undefined : Math.max(0, actor.chargeTick - snapshot.tick) / 60;
        ship.capitalTorpedoWarning = local && actor.lockCue === 'TORPEDO LOCK · EVADE';
        if (!local) continue;
        const barrage = actor.variant === 'barge', lance = actor.variant === 'siege';
        if (barrage) {
            // The dish can keep its lock between salvos. Sound one 0.3 s
            // cycle only at the start of the three-second launch warning.
            if (ship.capitalAttackRemaining > 2.7) warble = true;
        } else regular = true;
        if (lance && actor.locked && ship.lastFreezeTick !== actor.chargeTick) {
            ship.lastFreezeTick = actor.chargeTick;
            session.ui.flashBreakCue?.();
            session.audio.playCockpit?.('lance-freeze');
        }
        const rank = lance && actor.locked ? 4 : actor.chargeTick != null ? 3 : actor.locked ? 2 : 1;
        if (rank > priority) { priority = rank; cue = actor.lockCue; }
    }
    audioFlight.lockSound = warble ? 'locked' : regular ? undefined : 'off';
    if (cue) session.warnPlayerLock(t(cue), cue !== flight.lockCue);
    flight.lockCue = cue;
}

// Squad objective text is sent as untranslated catalogue keys with optional
// parameters. Pilot names and other free text stay untouched.
export function objectiveText(value) {
    if (Array.isArray(value)) return value.map(objectiveText).join(' ');
    if(!value?.key)return value;
    // Nested catalogue keys name equipment and terrain. Pilot callsigns
    // remain literal strings, even if they happen to match a catalogue key.
    const params=value.params&&Object.fromEntries(Object.entries(value.params).map(([k,v])=>[k,objectiveText(v)]));
    return t(value.key,params);
}

// A launch bay moves with its carrier. Send the socket once and project it
// from the local carrier pose, keeping the reliable stream off the frame clock.
export function squadInbound(battle, elapsed) {
    if (battle.outcome) return;
    const warning = battle.warning ?? battle.hunterWarning ?? battle.wingWarning;
    if (warning?.announced) {
        const seconds = Math.max(0, Math.ceil(warning.at - elapsed));
        const bay = warning.bay;
        if (bay) return { carrier: battle.target.id, position: bay.anchor?.game_position ?? bay.mount.localPosition, seconds };
        return { position: warning.entry.position, seconds };
    }
    const ally = battle.fleet?.friends.warning;
    if (ally && elapsed < ally.at) return { position: ally.position, seconds: Math.ceil(ally.at - elapsed) };
}

const socket = new Vector3(), origin = new Vector3(), rotation = new Quaternion();
export function inboundPosition(inbound, ships) {
    if (!inbound.carrier) return inbound.position;
    const carrier = ships.get(inbound.carrier);
    if (carrier) return socket.fromArray(inbound.position).applyQuaternion(rotation.fromArray(carrier.rotation))
        .add(origin.fromArray(carrier.position));
}
