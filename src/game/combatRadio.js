// One transient record per flight. Retain the original strength after wrecks
// leave the ship list, without keeping the wrecks or their meshes alive.
import {PILOT_CUES, PILOT_LINES} from './pilots.js';
import {center, radius} from './locations/veil.js';
import {deckDensity} from './locations/thunderheadWeather.js';

const mayday = [PILOT_CUES.timid.distress[0]];
const withdrawal = [PILOT_CUES.timid.distress[2]];
const help = [PILOT_CUES.timid.distress[5]];
export const hitDistress = PILOT_LINES.timid.distress.filter(line => line !== withdrawal[0]);

const grade = {novice: 1, veteran: 2, ace: 3};
const terrain = new Set(['asteroid', 'ice', 'wreck-mesh', 'wreck-node-mesh', 'debris-mesh', 'ring', 'engine']);

// Stop only live chatter. A rescuer, an ejected pilot and a story page
// can all have a voice even after the original ship has been lost.
export function cutPilotRadio(ui,id) {
    const message=ui?.commsMessage;
    if (id!=null && message?.speakerId===id && !message.reserved && !message.story && !message.pinned)
        ui.clearPilotLine?.();
}

export function groupRadio(ships) {
    const group = {size: ships.length, radioOpened: false};
    for (const ship of ships) ship.radioGroup = group;
}

export function canSpeak(ship) {
    if (!ship.hostile || !ship.pilot || ship.hull <= 0 || ship.captured || ship.surrendered
        || ship.poweredDown || ship.standingDown || ship.storyRole || ship.mug || ship.pendingMugLeaderId
        || ship.holdFire && !ship.fleeing || ship.combatLines >= 2) return false;
    const type = ship.pilot.temperament;
    return !(type === 'aggressive' || type === 'flamboyant') || ship.hull >= .35 * ship.maxHull;
}

export function defending(session, ship) {
    return !session.arena && ship.defendingPlayerHit && !ship.missionId && !ship.encounterId
        && !ship.nestId && !ship.tutorialEnemy && !ship.distressEventId && !ship.radioGroup;
}

// A briefing and a fading track both let a hunter keep chasing. Neither
// counts as seeing the pilot. Preserve the completed interval for search AI.
export function sampleContact(ship, clear, dt) {
    if (clear) {
        ship.radioClearSeconds = (ship.radioClearSeconds ?? 0) + dt;
        ship.lostClearSeconds = 0;
    } else if (ship.radioClearSeconds) {
        ship.lostClearSeconds = ship.radioClearSeconds;
        ship.radioClearSeconds = 0;
    }
}

export function updateCombatRadio(session, ship) {
    if (!ship.hostile || !ship.pilot) return;
    if (ship.fleeing) {
        if (!ship.wasFleeing && ship.pilot.temperament === 'timid')
            session.sayCombatLine(ship, 'distress', withdrawal);
        ship.wasFleeing = true;
        return;
    }
    ship.wasFleeing = false;
    const group = ship.radioGroup ?? ship;
    if (group.radioOpened || !ship.radioClearSeconds || ship.targetId !== 'player') return;
    // Wait for the best eligible speaker's own sighting. Ties follow spawn
    // order. Steady pilots have no contact recording and never borrow one.
    if (ship.radioGroup && group.size > 1 && !group.openerId) {
        let best;
        for (const other of session.ships) {
            if (other.radioGroup !== group || other.hull <= 0 || other.surrendered || other.fleeing
                || other.targetId !== 'player' || !other.pilot || other.pilot.temperament === 'timid'
                || !PILOT_LINES[other.pilot.temperament]?.contact) continue;
            if (!best || grade[other.pilot.tier] > grade[best.pilot.tier]) best = other;
        }
        group.openerId = best?.id;
    }
    if (group.openerId && ship.id !== group.openerId) return;
    group.radioOpened = true; // Busy channel or a demand consumes the moment too.
    if (PILOT_LINES[ship.pilot.temperament]?.contact && (ship.pilot.temperament !== 'timid' || defending(session, ship)))
        session.sayCombatLine(ship, 'contact');
}

export function hurtLines(ship, before) {
    const type = ship.pilot?.temperament;
    const was = before / ship.maxHull, now = ship.hull / ship.maxHull;
    if (type === 'timid') {
        if (was >= .45 && now < .45) return help;
        if (was >= .7 && now < .7) return mayday;
    } else if ((type === 'aggressive' || type === 'flamboyant') && was >= .6 && now < .6 && !ship.wasPressed) {
        ship.wasPressed = true;
        if (now >= .35) return PILOT_LINES[type].pressed;
    }
}

export function holdingOwn(session, ship) {
    if (ship.hull < .5 * ship.maxHull) return false;
    if (!ship.radioGroup) return true;
    let alive = 0;
    for (const other of session.ships)
        if (other.radioGroup === ship.radioGroup && other.hostile && other.hull > 0 && !other.surrendered && !other.captured) alive++;
    return 2 * alive >= ship.radioGroup.size;
}

export function openingRange(player, ship, burning) {
    let relative = 0, away = 0;
    for (let i = 0; i < 3; i++) {
        const d = player.position[i] - ship.position[i];
        away += d * player.velocity[i];
        relative += d * (player.velocity[i] - ship.velocity[i]);
    }
    return relative > 0 || burning && away > 0;
}

export function terrainNear(session, anchor) {
    if (!anchor) return false;
    const [x,y,z] = anchor;
    if (session.save.player.systemId === 'sidereal'
        && Math.hypot(x-center[0], y-center[1], z-center[2]) <= radius + 600) return true;
    if (session.activeInstanceId === 'thunderhead-deck' && deckDensity(anchor, session.deckWeather) > 0) return true;
    let found = false;
    session.forEachObstacleInBox(x-600,y-600,z-600,x+600,y+600,z+600, body => {
        if (found || !terrain.has(body.shape)) return;
        // Dock cranes and mining drums also use the wreck collision format.
        if (session.drydock?.obstacles.includes(body) || session.crucible?.moving.includes(body)) return;
        found = (body.x-x)**2 + (body.y-y)**2 + (body.z-z)**2 <= (600 + (body.radius ?? 0))**2;
    });
    return found;
}
