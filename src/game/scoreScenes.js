import { SENSOR_TRACK_THRESHOLD } from './sensors.js';
import { PIECES_BY_CONTEXT, isApproved } from './musicScore.js';
import { RELAY } from './storyCampaign.js';
import { RUN_WAVES } from './arenaRun.js';

// Reuse the mixer's fly-by pass. A resolved sighting can carry tension through
// cover, but an unseen ship or the simulation's search state cannot start it.
export function resetScoreContacts(flight) {
    flight.threats = 0;
    flight.capital = flight.pirate = flight.military = flight.patrol = false;
    flight.combatCue = undefined;
}

export function noteScoreContact(flight, ship, distanceSq, now) {
    if (ship.jumpPursuit || now - (ship.lastSeenAt ?? -Infinity) > 0.5 ||
        !(ship.playerSensorAwareness >= SENSOR_TRACK_THRESHOLD)) return 0;
    if (ship.dark && !ship.identifiedByPlayer && !ship.scanned && !ship.hostile) return 0;
    if (ship.role === 'patrol' && !ship.hostile) flight.patrol = true;
    if (!ship.hostile && ship.role !== 'pirate' && ship.role !== 'bounty') return 0;
    flight.threats++;
    if (ship.identifiedByPlayer || ship.scanned || !ship.dark) {
        if (ship.capitalClass) flight.capital = true;
        if (ship.role === 'pirate' || ship.faction === 'pirates') flight.pirate = true;
        if (ship.role === 'patrol' || ship.faction === 'concord' || ship.faction === 'alliance') flight.military = true;
    }
    return ship.targetId === 'player' && distanceSq < 625 ** 2 ? 1 : 0;
}

// Arena wave data is public in the briefing. Pick the theme before the
// countdown, even if the previous wave's combat hold is still running.
const arenaCues = RUN_WAVES.map((wave, i) => i === RUN_WAVES.length - 1 ||
    wave.groups.some(group => group.enemies.some(enemy => enemy.capital)) ? 'boss' : 'arena');
export const arenaCue = wave => arenaCues[wave] ?? 'arena';
const smuggling = mission => mission.kind === 'smuggle';
const races = PIECES_BY_CONTEXT.race.some(isApproved);
export function flightScore(session, flight, context) {
    const {player, world, arenaRun} = session.save;
    if (flight.systemId !== player.systemId) flight.lastThreat = undefined;
    flight.combatCue = session.arena?.multiplayer ? 'multi'
        : session.arena ? (flight.capital ? 'boss' : arenaCue(arenaRun?.wave))
        : session.afterburning && flight.shield < .25 ? 'escape'
        : flight.threats >= 5 ? 'fleet'
        : flight.capital ? 'capital'
        : flight.military ? 'military'
        : flight.pirate ? 'pirate' : 'skirmish';
    if (session.arena) return context;
    if (races && session.activeRace?.state === 'running') return 'race';
    if (flight.threats) flight.lastThreat = world.time;
    const hiding = world.time - (flight.lastThreat ?? -Infinity) < 14;
    const chapter = session.save.story?.ch1;
    const intercept = chapter?.step === 3 && player.currentTargetId === RELAY && chapter.read > 0;
    const surveillance = chapter?.step === 8 && chapter.scene && !chapter.scene.attacked;
    const slippingPast = flight.patrol && player.sealedCargo?.length && session.save.activeMissions?.some(smuggling);
    const runningDark = player.transponder === false && (flight.patrol || hiding);
    const behindCover = hiding && !flight.threats && session.activeInstanceId;
    if (!session.afterburning && (intercept || surveillance || slippingPast || runningDark || behindCover)) return 'stealth';
    return context;
}
