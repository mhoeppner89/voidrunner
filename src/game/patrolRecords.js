// Save the officer who challenged the player, never a second copy of a flight.
import {FACTION_IDS,canonicalFaction} from './factions.js';
import {SYSTEMS} from './galaxy.js';
import {clamp} from './random.js';

export const PATROL_INSPECTION_SCAN_SECONDS = 4;
export const PATROL_NEGOTIATION_HISTORY_LIMIT = 8;

function finiteCooldownMap(raw, now) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const id of FACTION_IDS) {
        const value = Number(raw[id]);
        if (Number.isFinite(value) && value > now) out[id] = value;
    }
    return out;
}

function cleanTuple(raw) {
    return Array.isArray(raw) && raw.length === 3 && raw.every(Number.isFinite) ? [raw[0], raw[1], raw[2]] : undefined;
}

function cleanQuat(raw) {
    return Array.isArray(raw) && raw.length === 4 && raw.every(Number.isFinite) ? [raw[0], raw[1], raw[2], raw[3]] : undefined;
}

function cleanHistoryEntry(entry, now) {
    if (!entry || typeof entry !== 'object') return null;
    const faction = canonicalFaction(entry.faction ?? '');
    if (!FACTION_IDS.includes(faction)) return null;
    const at = Number(entry.at);
    if (!Number.isFinite(at) || at < 0 || at > now + 1) return null;
    if (typeof entry.action !== 'string' || !entry.action.length || entry.action.length > 48) return null;
    if (typeof entry.summaryDe !== 'string' || typeof entry.summaryEn !== 'string') return null;
    return {
        at,
        faction,
        action: entry.action,
        patrolName: typeof entry.patrolName === 'string' ? entry.patrolName.slice(0, 80) : '',
        systemId: typeof entry.systemId === 'string' && Object.hasOwn(SYSTEMS, entry.systemId) ? entry.systemId : '',
        summaryDe: entry.summaryDe.slice(0, 240),
        summaryEn: entry.summaryEn.slice(0, 240),
    };
}

function cleanPatrolShip(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const faction = canonicalFaction(raw.faction ?? '');
    if (!FACTION_IDS.includes(faction)) return null;
    if (typeof raw.systemId !== 'string' || !Object.hasOwn(SYSTEMS, raw.systemId)) return null;
    const position = cleanTuple(raw.position);
    if (!position) return null;
    return {
        shipName: typeof raw.shipName === 'string' && raw.shipName.trim() ? raw.shipName.slice(0, 80) : 'Patrol',
        faction,
        shipId: typeof raw.shipId==='string' ? raw.shipId.slice(0,80) : undefined,
        groupMember: raw.groupMember===true,
        tier: ['novice','veteran','ace'].includes(raw.tier) ? raw.tier : undefined,
        hull: Number.isFinite(raw.hull) && raw.hull>0 ? raw.hull : undefined,
        shield: Number.isFinite(raw.shield) && raw.shield>=0 ? raw.shield : undefined,
        hullId: typeof raw.hullId === 'string' ? raw.hullId.slice(0, 40) : undefined,
        temperament: ['timid', 'steady', 'aggressive', 'flamboyant'].includes(raw.temperament) ? raw.temperament : 'steady',
        portraitIndex: Number.isInteger(raw.portraitIndex) && raw.portraitIndex >= 0 && raw.portraitIndex < 6 ? raw.portraitIndex : 0,
        systemId: raw.systemId,
        playerIdentified: Boolean(raw.playerIdentified),
        position,
        velocity: cleanTuple(raw.velocity) ?? [0, 0, 0],
        rotation: cleanQuat(raw.rotation) ?? [0, 0, 0, 1],
    };
}

function cleanPatrolResponse(raw) {
    if (!Array.isArray(raw)) return;
    const ships = [];
    for (const entry of raw.slice(0,20)) {
        const ship = cleanPatrolShip(entry);
        if (!ship?.shipId || !ship.hull || !ship.hullId || ship.groupMember ||
            ships.some(other => other.shipId === ship.shipId)) continue;
        ships.push({...ship, lastResolvedPlayer: cleanTuple(entry.lastResolvedPlayer),
            shieldDelay: Number.isFinite(entry.shieldDelay) ? clamp(entry.shieldDelay, 0, 60) : 0});
    }
    return ships.length ? ships : undefined;
}

function cleanActiveSnapshot(raw, now) {
    const ship = cleanPatrolShip(raw);
    if (!ship) return null;
    const startedAt = Number(raw.startedAt);
    const replyUntil = Number(raw.replyUntil);
    const pursuitUntil = Number(raw.pursuitUntil) || 0;
    const scanProgress = Number(raw.scanProgress) || 0;
    const scanDuration = Number(raw.scanDuration) || PATROL_INSPECTION_SCAN_SECONDS;
    if (!Number.isFinite(startedAt) || !Number.isFinite(replyUntil)) return null;
    if (startedAt<0 || startedAt>now+1 || !Number.isFinite(scanDuration) || !Number.isFinite(scanProgress)) return null;
    if (raw.refusalLogged ? !Number.isFinite(pursuitUntil) || now>=pursuitUntil :
        raw.phase!=='scan' && now>=replyUntil) return null;
    const phase = raw.phase === 'scan' || raw.phase === 'pursuit' ? raw.phase : 'hail';
    return {
        id: typeof raw.id === 'string' ? raw.id.slice(0, 80) : `patrol-inspection-${Math.floor(startedAt * 10)}`,
        ...ship,
        holdPoint: cleanTuple(raw.holdPoint) ?? [...ship.position],
        bribeAccepted: typeof raw.bribeAccepted === 'boolean' ? raw.bribeAccepted : undefined,
        drawId: typeof raw.drawId==='string' ? raw.drawId.slice(0,80) : undefined,
        phase,
        reply: typeof raw.reply === 'string' && /^[a-z]{2,16}$/.test(raw.reply) ? raw.reply : undefined,
        trigger: typeof raw.trigger === 'string' ? raw.trigger.slice(0, 24) : 'routine',
        startedAt,
        replyUntil,
        pursuitUntil,
        scanProgress: clamp(scanProgress, 0, Math.max(PATROL_INSPECTION_SCAN_SECONDS, scanDuration)),
        scanDuration: clamp(scanDuration, PATROL_INSPECTION_SCAN_SECONDS, 10),
        refusalLogged: Boolean(raw.refusalLogged),
        darkAtStart: Boolean(raw.darkAtStart),
    };
}

export function normalizePatrolNegotiation(raw, now = 0) {
    const time = Number.isFinite(now) ? now : 0;
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
        promises: cleanPromises(src.promises, time),
        repCooldownUntil: finiteCooldownMap(src.repCooldownUntil, time),
        clearUntil: finiteCooldownMap(src.clearUntil, time),
        auditUntil: finiteCooldownMap(src.auditUntil, time),
        history: Array.isArray(src.history)
            ? src.history.slice(-PATROL_NEGOTIATION_HISTORY_LIMIT).map((entry) => cleanHistoryEntry(entry, time)).filter(Boolean)
            : [],
        active: cleanActiveSnapshot(src.active, time),
        response: cleanPatrolResponse(src.response),
    };
}

// One outstanding signature per authority. Only the jobs actually on board
// when that officer signed can implicate them. Keep play and reload identical.
const signatories = ['concord','alliance','independents'];
const stages = ['signed','question','clinic','declared','owned','refused'];
function cleanPromises(raw, now) {
    const result = {};
    for (const faction of signatories) {
        const p = raw?.[faction];
        if (!p || !stages.includes(p.stage) || typeof p.officer !== 'string' || !p.officer.trim() ||
            !Number.isFinite(p.at) || p.at < 0 || p.at > now+1) continue;
        const jobs = Array.isArray(p.jobs) ? p.jobs.filter(id=>typeof id === 'string' && id.length > 0 && id.length <= 160).slice(0,16) : [];
        if (p.stage === 'signed' && !jobs.length) continue;
        result[faction] = {
            officer:p.officer.slice(0,80), portraitIndex:Number.isInteger(p.portraitIndex) && p.portraitIndex >= 0 && p.portraitIndex < 6 ? p.portraitIndex : 0,
            stage:p.stage, at:p.at, jobs, rifles:p.rifles === true, medical:p.medical === true
        };
    }
    return result;
}

export function signPatrolManifest(save, ship, ctx) {
    const jobs = ctx.smuggledCrates.map(crate=>crate.missionId).filter(id=>
        save.activeMissions.some(m=>m.kind==='smuggle' && m.id===id));
    if (!jobs.length || !signatories.includes(ctx.faction)) return;
    const ledger = save.world.patrolNegotiation;
    (ledger.promises ??= {})[ctx.faction] = {
        officer:ship.name, portraitIndex:ship.portraitIndex ?? 0, stage:'signed', at:save.world.time,
        jobs, rifles:false, medical:false
    };
}

export function settlePatrolPromise(save, mission, reason) {
    if (mission.kind !== 'smuggle') return;
    const ledger = save.world.patrolNegotiation;
    if (!ledger?.promises) return;
    for (const faction of signatories) {
        const p = ledger.promises[faction];
        if (p?.stage !== 'signed' || !p.jobs.includes(mission.id)) continue;
        p.jobs = p.jobs.filter(id=>id!==mission.id);
        const delivered = reason === 'delivered';
        p.medical ||= delivered && mission.id === 'cinder-crown-3';
        // A seizure carries its own documentation. A fence unloading an
        // unmarked ship leaves no arrival record to match to the signature.
        const loggedDelivery = delivered && mission.commodity === 'arms' && save.player.transponder !== false;
        if (reason === 'seized' || loggedDelivery) {
            p.stage = 'question';
            p.rifles = delivered;
            p.jobs.length = 0;
        } else if (p.jobs.length) continue;
        else if (p.medical) p.stage = 'clinic';
        else if (reason === 'declared') p.stage = 'declared';
        else {
            // An unremarkable delivery, expiry or jettison leaves no evidence.
            delete ledger.promises[faction];
            continue;
        }
        p.at = save.world.time;
    }
}

export function answerPatrolLetter(save, faction, answer) {
    if (!save.player.dockedAt || !signatories.includes(faction) || !['owned','refused'].includes(answer)) return false;
    const ledger = save.world.patrolNegotiation;
    const p = ledger?.promises?.[faction];
    if (p?.stage !== 'question') return false;
    if (answer === 'owned') {
        const cost = {concord:6,alliance:3,independents:4}[faction];
        const rep = save.player.reputation;
        rep[faction] = clamp((rep[faction] ?? 0)-cost,-100,100);
        delete ledger.auditUntil[faction];
    }
    p.stage = answer;
    p.at = save.world.time;
    return true;
}
