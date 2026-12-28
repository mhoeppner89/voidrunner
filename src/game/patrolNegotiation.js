// Faction-specific patrol inspections and in-flight negotiations (Pass G).
//
// Keeps the existing hands-off inspection flow intact for pilots who simply
// comply or evade, while giving Concord, Frontier League (Alliance),
// Independents (Free Port Wardens), and non-hostile Red Talon/Syndicate
// patrols distinct doctrines, circumstances, tradeoffs, written outcomes,
// and save/load continuity — with zero new unvoiced spoken lines.

import { ALLIED_REPUTATION, FACTION_IDS, canonicalFaction } from './factions.js';
import { buildPatrolDialogue, patrolReply } from './patrolDialogue.js';
import { COMMODITIES, SHIPS, displaySpeed } from './data.js';
import { SYSTEMS } from './galaxy.js';
import { SYNDICATE_DEN_FAVOR } from './economy.js';
import { careerRegion, liveRegion, POLICE_RADIUS, strengthenHostileFighter } from './careerDanger.js';
import { recordSortieCredit } from './careerMetrics.js';
import { failMission, missionTitle } from './missions.js';
import { clamp, formatCredits, seededRandom } from './random.js';
import { patrolReport, recordDeed, routineInspectionChance } from './worldDeeds.js';
import { sayDeed } from './careerMemory.js';
import { voicedIndex } from './shipVoices.js';
import { isTutorialGuided } from './tutorialCampaign.js';
import { getLanguage, t } from './i18n.js';

import {signPatrolManifest,normalizePatrolNegotiation,PATROL_INSPECTION_SCAN_SECONDS,PATROL_NEGOTIATION_HISTORY_LIMIT} from './patrolRecords.js';
export {normalizePatrolNegotiation,PATROL_INSPECTION_SCAN_SECONDS,PATROL_NEGOTIATION_HISTORY_LIMIT};
export const PATROL_INSPECTION_REPLY_SECONDS = 10;
export const PATROL_INSPECTION_RANGE = 420;
export const PATROL_INSPECTION_SPEED = 15;
export const PATROL_NEGOTIATION_REP_COOLDOWN = 900;
export const PATROL_NEGOTIATION_CLEAR_COOLDOWN = 90;
export const PATROL_NEGOTIATION_AUDIT_WINDOW = 600;

const SUPPLY_PRIORITY = Object.freeze(['medicine', 'machinery', 'food', 'arms']);
const CIVIL_GUILDS = Object.freeze(['merchant', 'bounty', 'mining', 'salvage']);

export const FACTION_INSPECTION_PROFILES = Object.freeze({
    concord: Object.freeze({
        id: 'concord',
        authority: ['Concord-Zoll', 'Concord Customs'],
        kicker: ['CONCORD-ZOLL · KONTROLLMELDUNG', 'CONCORD CUSTOMS · INSPECTION NOTICE'],
        sensorTitle: ['CONCORD-KONTROLLE', 'CONCORD HAIL'],
        refusalRep: -3,
        bustFineBase: 500,
        bustFinePerUnit: 60,
        bustRep: -8,
        armsRestricted: true,
        armsExemptStanding: 15,
        armsExemptBountyGuild: true,
        baseRoutineChance: 0.22,
        concordScrutinyExtraScan: 0,
    }),
    alliance: Object.freeze({
        id: 'alliance',
        authority: ['Sicherheitsdienst der Liga', 'Frontier League Security'],
        kicker: ['LIGA-SICHERHEIT · ÜBERPRÜFUNG', 'LEAGUE SECURITY · PATROL SWEEP'],
        sensorTitle: ['LIGA-KONTROLLE', 'LEAGUE HAIL'],
        refusalRep: -4,
        bustFineBase: 400,
        bustFinePerUnit: 50,
        bustRep: -6,
        armsRestricted: true,
        armsExemptStanding: 20,
        armsExemptBountyGuild: false,
        baseRoutineChance: 0.18,
        concordScrutinyExtraScan: 1.5,
    }),
    independents: Object.freeze({
        id: 'independents',
        authority: ['Freihafen-Aufsicht', 'Free Port Wardens'],
        kicker: ['FREIHAFEN-AUFSICHT · STRECKENCHECK', 'FREE PORT WARDEN · LANE CHECK'],
        sensorTitle: ['HAFENAUFSICHT', 'WARDEN HAIL'],
        refusalRep: -3,
        bustFineBase: 350,
        bustFinePerUnit: 50,
        bustRep: -5,
        armsRestricted: false,
        armsExemptStanding: -100,
        armsExemptBountyGuild: true,
        baseRoutineChance: 0.14,
        concordScrutinyExtraScan: 0,
    }),
    pirates: Object.freeze({
        id: 'pirates',
        authority: ['Rotkrallen-Wache', 'Red Talon Watch'],
        kicker: ['ROTKRALLEN-WACHE · DURCHFAHRT', 'RED TALON WATCH · PASSAGE CHECK'],
        sensorTitle: ['SYNDIKAT-FUNK', 'TALON HAIL'],
        refusalRep: -4,
        bustFineBase: 300,
        bustFinePerUnit: 40,
        bustRep: -4,
        armsRestricted: false,
        armsExemptStanding: -100,
        armsExemptBountyGuild: true,
        baseRoutineChance: 0.16,
        concordScrutinyExtraScan: 0,
    }),
});

export function inspectionText(pair, params, language = getLanguage()) {
    let out = Array.isArray(pair) ? (language === 'de' ? pair[0] : pair[1]) : String(pair ?? '');
    if (params) {
        for (const [key, value] of Object.entries(params))
            out = out.split(`{${key}}`).join(String(value));
    }
    return out;
}

export function factionInspectionProfile(faction) {
    const key = canonicalFaction(faction ?? 'concord');
    return FACTION_INSPECTION_PROFILES[key] ?? FACTION_INSPECTION_PROFILES.concord;
}

export function patrolNegotiationState(save) {
    const now = save?.world?.time ?? 0;
    const world = save?.world;
    if (!world) return normalizePatrolNegotiation(undefined, now);
    if (!world.patrolNegotiation || typeof world.patrolNegotiation !== 'object') {
        world.patrolNegotiation = normalizePatrolNegotiation(undefined, now);
    } else {
        world.patrolNegotiation.repCooldownUntil ??= {};
        world.patrolNegotiation.clearUntil ??= {};
        world.patrolNegotiation.auditUntil ??= {};
        if (!Array.isArray(world.patrolNegotiation.history)) world.patrolNegotiation.history = [];
    }
    return world.patrolNegotiation;
}

function recordOutcome(save, faction, action, patrolName, summaryDe, summaryEn) {
    const state = patrolNegotiationState(save);
    const entry = {
        at: save.world.time,
        faction,
        action,
        patrolName: patrolName ?? '',
        systemId: save.player.systemId,
        summaryDe,
        summaryEn,
    };
    state.history.push(entry);
    if (state.history.length > PATROL_NEGOTIATION_HISTORY_LIMIT)
        state.history.splice(0, state.history.length - PATROL_NEGOTIATION_HISTORY_LIMIT);
    return entry;
}

function adjustFactionRep(player, faction, delta) {
    if (!delta) return 0;
    const key = canonicalFaction(faction);
    if (!FACTION_IDS.includes(key)) return 0;
    const before = player.reputation[key] ?? 0;
    const after = clamp(before + delta, -100, 100);
    player.reputation[key] = after;
    return after - before;
}

export function patrolCanInspect(session, ship) {
    if (!session?.save || !ship || ship.hull <= 0) return false;
    if (ship.role !== 'patrol' || ship.hostile || ship.derelict || ship.surrendered || ship.poweredDown ||
        ship.standingDown || ship.breakOffAt || session.deferentialPilot?.(ship)) return false;
    if (ship.fleetId || ship.tutorialCompanion || ship.crewPilot || ship.arenaRunWingman || ship.backup || ship.regularShip || ship.returningCaptain)
        return false;
    // A scripted escort or rescue ship has a patrol hull, not a customs assignment.
    // The chapter relay deliberately keeps its own non-negotiable inspection.
    if (!ship.relayPatrol && (ship.storyRole || ship.storyPersonId || ship.missionId || ship.distressEventId ||
        (ship.convoyLeader && ship.convoyLeader.role !== 'patrol'))) return false;
    if (session.arena || session.squad || session.activeRace || session.save.player?.raceReturn || session.save.player?.dockedAt)
        return false;
    if (isTutorialGuided(session.save)) return false;
    return true;
}

export function canNegotiatePatrolInspection(session, ship) {
    if (!patrolCanInspect(session, ship)) return false;
    const inspection = ship.inspection;
    if (!inspection || inspection.resolved || inspection.refusalLogged || inspection.phase === 'pursuit')
        return false;
    if (ship.relayPatrol || inspection.negotiable === false) return false;
    if (session.patrolInspectionBlocked?.()) return false;
    return true;
}

export function factionRoutineChance(session, ship, report = patrolReport(session.save)) {
    const save = session.save;
    const faction = canonicalFaction(ship.faction ?? 'concord');
    const system = save.player.systemId;
    const zone = session.careerLocationAt?.();
    const shift = liveRegion(save.world, system, zone).danger - careerRegion(system, zone).danger;
    const state = patrolNegotiationState(save);
    const auditBonus = (state.auditUntil?.[faction] ?? 0) > save.world.time ? 0.12 : 0;

    if (faction === 'concord') {
        return clamp(routineInspectionChance(report) + shift / 2 + auditBonus, 0.05, 0.75);
    }
    if (faction === 'alliance') {
        const rep = save.player.reputation ?? {};
        let base = FACTION_INSPECTION_PROFILES.alliance.baseRoutineChance;
        if ((rep.concord ?? 0) >= ALLIED_REPUTATION) base += 0.12;
        if ((rep.alliance ?? 0) >= ALLIED_REPUTATION) base -= 0.08;
        if (report?.kind === 'refused' || report?.kind === 'busted') base += 0.08;
        else if (report?.kind === 'assist') base -= 0.04;
        return clamp(base + shift / 2 + auditBonus, 0.05, 0.75);
    }
    if (faction === 'independents') {
        const members = save.player.guildMembers ?? {};
        const hasGuild = CIVIL_GUILDS.some((g) => Boolean(members[g]));
        let base = FACTION_INSPECTION_PROFILES.independents.baseRoutineChance;
        if (hasGuild) base -= 0.06;
        if (report?.kind === 'refused' || report?.kind === 'busted') base += 0.08;
        return clamp(base + shift / 2 + auditBonus, 0.04, 0.65);
    }
    return clamp(FACTION_INSPECTION_PROFILES.pirates.baseRoutineChance + shift / 2, 0.05, 0.65);
}

// Evaluates once on first contact whether a patrol schedules a routine check.
// Preserves Concord's exact single seeded `routineInspectionRoll` behavior.
export function evaluateRoutineInspection(session, ship, resolvedNow, distance, dark, localAlert) {
    if (!patrolCanInspect(session, ship)) return false;
    if (ship.routineInspectionDone || !resolvedNow || distance > PATROL_INSPECTION_RANGE || dark || localAlert || ship.search)
        return false;
    const faction = canonicalFaction(ship.faction ?? 'concord');
    const state = patrolNegotiationState(session.save);
    const reliefActive = (state.clearUntil?.[faction] ?? 0) > session.save.world.time;

    if (faction === 'concord') {
        if (ship.routineInspectionRoll === undefined) return false;
        const report = patrolReport(session.save);
        const chance = reliefActive ? 0 : factionRoutineChance(session, ship, report);
        ship.routineInspectionDue = ship.routineInspectionRoll < chance;
        ship.routineInspectionRoll = undefined;
        if (!ship.routineInspectionDue && report?.kind === 'assist' && !session.playerInspectionPatrol() && session.chatterOpen?.())
            sayDeed(session, ship, 'patrol', { report });
        return ship.routineInspectionDue;
    }

    if (ship.routineInspectionRolled) return false;
    ship.routineInspectionRolled = true;
    if (reliefActive) {
        ship.routineInspectionDue = false;
        return false;
    }
    const roll = ship.routineInspectionRoll !== undefined
        ? ship.routineInspectionRoll
        : seededRandom(`${session.save.world.seed}:faction-inspection:${faction}:${ship.id}`)();
    ship.routineInspectionRoll = undefined;
    ship.routineInspectionDue = roll < factionRoutineChance(session, ship);
    return ship.routineInspectionDue;
}

// A civilian can recover weapons from a wreck. Check their serials on
// the normal scan. Only sealed contraband is grounds for confiscation.
function checkWeapons(player,profile) {
    return player.cargo?.arms>=1 && profile.armsRestricted &&
        (player.reputation?.[profile.id]??0)<profile.armsExemptStanding &&
        !(profile.armsExemptBountyGuild && (player.guildMembers?.bounty || player.guildRank?.bounty>=1));
}

export function inspectPlayerCircumstances(session, ship) {
    const save = session.save;
    const player = save.player;
    const world = save.world;
    const now = world.time;
    const faction = canonicalFaction(ship?.faction ?? 'concord');
    const profile = factionInspectionProfile(faction);
    const systemId = player.systemId;
    const systemName = SYSTEMS[systemId]?.name ?? systemId;
    const zone = session.careerLocationAt?.();
    const region = liveRegion(world, systemId, zone);
    const rep = player.reputation ?? {};
    const standing = rep[faction] ?? 0;
    const rivalStanding = faction === 'concord' ? (rep.alliance ?? 0) : faction === 'alliance' ? (rep.concord ?? 0) : 0;
    const dark = !session.playerIdentityBroadcasting();
    const localAlert = Boolean(session.localSecurityAlertActive?.());
    const smuggledCrates = (player.sealedCargo ?? []).filter((cargo) => cargo.smuggled);
    const smuggledUnits = smuggledCrates.reduce((sum, cargo) => sum + (cargo.units ?? 1), 0);
    // Only the pilot recovered at Redwake can corroborate this particular
    // shipment. His name cannot be used to wave a second job through.
    const clinicWitness = !!world.sideStories?.leads?.rescue && smuggledCrates.length === 1 &&
        smuggledCrates[0].missionId === 'cinder-crown-3' && smuggledCrates[0].commodity === 'medicine' &&
        save.activeMissions?.some(m=>m.id==='cinder-crown-3' && m.kind==='smuggle');
    const armsUnits = Math.max(0, Math.floor(player.cargo?.arms ?? 0));
    const guildMembers = player.guildMembers ?? {};
    const guildRank = player.guildRank ?? {};
    const hasBountyLicence = Boolean(guildMembers.bounty || (guildRank.bounty ?? 0) >= 1);
    const hasCivilGuild = CIVIL_GUILDS.some((g) => Boolean(guildMembers[g]));
    const hasSyndicateTies = Boolean(
        guildMembers.syndicate
        || Object.values(world.underworld ?? {}).some((value) => Number(value) >= SYNDICATE_DEN_FAVOR),
    );
    const unlicensedArms=checkWeapons(player,profile);

    const cargo = player.cargo ?? {};
    let legalCargoUnits = 0;
    for (const [id, qty] of Object.entries(cargo)) {
        if (qty > 0 && COMMODITIES[id]?.legal) legalCargoUnits += Math.floor(qty);
    }
    const supplyCandidate = SUPPLY_PRIORITY.find((id) => Math.floor(cargo[id] ?? 0) >= 1);

    const missions = save.activeMissions ?? [];
    const activeBounty = missions.find((m) => m.kind === 'bounty' && m.faction === faction)
        ?? missions.find((m) => m.kind === 'bounty');
    const activeExpress = missions.find((m) => ['delivery', 'transport'].includes(m.kind) && Number.isFinite(m.deadline));
    const activeLegalFreight = missions.find((m) => ['delivery', 'transport'].includes(m.kind));

    const report = patrolReport(save);
    const knownDeeds = (world.deeds ?? []).filter((deed) => {
        const age = now - deed.at;
        return age >= 0 && age < 1800 && (deed.system === systemId || (age >= 120 && deed.sector === SYSTEMS[systemId]?.sectorId));
    });
    const hasRecentAssist = knownDeeds.some((d) => d.kind === 'assist' || d.kind === 'cleared');
    const hasBadRecord = report?.kind === 'refused' || report?.kind === 'busted';
    const hasIntelProof = knownDeeds.some((d) => ['warrant', 'rival', 'cleared', 'rescue'].includes(d.kind))
        || (world.bountyKills?.length ?? 0) >= 2
        || Boolean(activeBounty)
        || (world.discoveredRouteIds?.length ?? 0) >= 1;

    const state = patrolNegotiationState(save);
    const promise = state.promises?.[faction];
    const auditActive = (state.auditUntil?.[faction] ?? 0) > now ||
        ['signed','question','refused'].includes(promise?.stage);
    const repOnCooldown = (state.repCooldownUntil?.[faction] ?? 0) > now;
    const credits = Math.max(0, Math.floor(player.credits ?? 0));
    const temperament = ship?.pilot?.temperament ?? 'steady';

    return {
        faction,
        profile,
        systemId,
        systemName,
        danger: region.danger,
        standing,
        rivalStanding,
        dark,
        localAlert,
        smuggledCrates,
        clinicWitness,
        smuggledUnits,
        armsUnits,
        unlicensedArms,
        legalCargoUnits,
        supplyCandidate,
        guildMembers,
        guildRank,
        hasBountyLicence,
        hasCivilGuild,
        hasSyndicateTies,
        activeBounty,
        activeExpress,
        activeLegalFreight,
        report,
        hasRecentAssist,
        hasBadRecord,
        hasIntelProof,
        auditActive,
        promise,
        repOnCooldown,
        credits,
        temperament,
    };
}

// One private draw per stop, separate from flight/combat RNG. Pin it at the
// hail so reopening the channel, drifting into a new zone or reloading the
// encounter cannot change the officer's answer. Only the price is public.
function bribeCost(ctx) {
    return Math.min(2600, 350 + ctx.smuggledUnits * 90 + ctx.armsUnits * 55 + (ctx.dark ? 120 : 0));
}

function acceptsBribe(seed, id, ctx) {
    const temperament = {flamboyant: .20, steady: 0, timid: -.03, aggressive: -.16}[ctx.temperament] ?? 0;
    const chance = .26 + .34 * ctx.danger + temperament + clamp(ctx.standing / 300, -.12, .08)
        - (ctx.systemId === 'meridian' ? .22 : 0) - (ctx.hasBadRecord ? .10 : 0)
        - (ctx.auditActive ? .18 : 0) - (ctx.localAlert ? .18 : 0);
    return seededRandom(`${seed}:customs:${ctx.systemId}:${id}`)() < clamp(chance, .05, .80);
}

export function assessConcordBribe(session, ship, ctx = inspectPlayerCircumstances(session,ship)) {
    const accepted = ship.inspection?.bribeAccepted ??
        acceptsBribe(session.save.world.seed, ship.inspection?.id ?? ship.id, ctx);
    return { cost: bribeCost(ctx), accepted };
}

export function createPatrolInspection(session, ship) {
    const save = session.save;
    const now = save.world.time;
    const faction = canonicalFaction(ship.faction ?? 'concord');
    const profile = factionInspectionProfile(faction);
    const dark = !session.playerIdentityBroadcasting();
    const localAlert = Boolean(session.localSecurityAlertActive?.());
    const concordAligned = (save.player.reputation?.concord ?? 0) >= ALLIED_REPUTATION
        && (save.player.reputation?.alliance ?? 0) < 10;
    const trigger = ship.relayPatrol
        ? 'relay'
        : dark
            ? 'dark'
            : localAlert
                ? 'alert'
                : faction === 'alliance' && concordAligned
                    ? 'scrutiny'
                    : 'routine';
    const scanDuration = PATROL_INSPECTION_SCAN_SECONDS
        + (faction === 'alliance' && concordAligned ? profile.concordScrutinyExtraScan : 0)
        + (!ship.relayPatrol && checkWeapons(save.player,profile) ? 4 : 0);

    const id = `patrol-inspection-${ship.id}-${Math.floor(now * 10)}`;
    return {
        id,
        bribeAccepted: faction === 'concord' && !ship.relayPatrol
            ? acceptsBribe(save.world.seed, id, inspectPlayerCircumstances(session, ship)) : undefined,
        phase: 'hail',
        startedAt: now,
        replyUntil: now + PATROL_INSPECTION_REPLY_SECONDS,
        pursuitUntil: 0,
        scanProgress: 0,
        scanDuration,
        refusalLogged: false,
        holdPoint: [...ship.position],
        faction,
        trigger,
        darkAtStart: dark,
        drawId: ship.id,
        negotiable: !ship.relayPatrol,
        resolved: false,
    };
}

export function selectInspectionHailLine(session, ship, pool, speed) {
    const faction = canonicalFaction(ship.faction ?? 'concord');
    if (faction === 'concord') {
        const index = voicedIndex(session.voice, ship, pool, Math.floor(ship.proxRng() * pool.length), { name: ship.name, speed });
        return t(pool[index], { name: ship.name, speed });
    }
    // Non-Concord patrols avoid pool[1] ("Concord patrol: ...").
    // Prefer pool[2] (recorded for stock-patrol-alliance) or pool[0].
    const neutralIndices = [2, 0].filter((i) => i < pool.length);
    const preferred = neutralIndices[Math.floor(ship.proxRng() * neutralIndices.length)] ?? 0;
    const candidatePool = neutralIndices.map((i) => pool[i]);
    const localIdx = voicedIndex(session.voice, ship, candidatePool, Math.max(0, neutralIndices.indexOf(preferred)), { name: ship.name, speed });
    return t(candidatePool[localIdx] ?? pool[0], { name: ship.name, speed });
}

export function inspectionHailSensorMessage(ship, speed) {
    const profile = factionInspectionProfile(ship?.faction);
    if (profile.id === 'concord') {
        return {
            message: t('PATROL HAIL · TRANSMIT ID · SLOW BELOW {speed}', { speed }),
            title: t('PATROL HAIL'),
        };
    }
    return {
        message: inspectionText([
            '{authority} · ID SENDEN · UNTER {speed} BREMSEN',
            '{authority} · TRANSMIT ID · SLOW BELOW {speed}',
        ], { authority: inspectionText(profile.authority).toUpperCase(), speed }),
        title: inspectionText(profile.sensorTitle),
    };
}

function patrolSnapshot(session, ship) {
    return {
        shipId: ship.id,
        tier: ship.pilot?.tier,
        hull: ship.hull,
        shield: ship.shield,
        groupMember: !!(ship.capitalClass || ship.frigateEncounterId || ship.convoyLeader || ship.launchOwner || ship.scheduleGroup),
        shipName: ship.name,
        faction: ship.faction,
        hullId: ship.hullId,
        temperament: ship.pilot?.temperament ?? 'steady',
        portraitIndex: ship.portraitIndex ?? 0,
        systemId: session.save.player.systemId,
        playerIdentified: Boolean(ship.playerIdentified),
        position: [...ship.position],
        velocity: [...ship.velocity],
        rotation: [...ship.rotation],
    };
}

export function syncActivePatrolInspection(session, ship) {
    if (!session?.save?.world || !ship?.inspection || ship.relayPatrol || session.arena || session.squad) return;
    const state = patrolNegotiationState(session.save);
    const inspection = ship.inspection;
    const existing = state.active;
    if (existing && existing.id === inspection.id) {
        existing.hull=ship.hull;
        existing.shield=ship.shield;
        existing.phase = inspection.phase;
        existing.reply = inspection.reply;
        existing.replyUntil = inspection.replyUntil;
        existing.pursuitUntil = inspection.pursuitUntil;
        existing.scanProgress = inspection.scanProgress;
        existing.refusalLogged = Boolean(inspection.refusalLogged);
        existing.playerIdentified = Boolean(ship.playerIdentified);
        for (let i = 0; i < 3; i++) {
            existing.holdPoint[i] = inspection.holdPoint[i];
            existing.position[i] = ship.position[i];
            existing.velocity[i] = ship.velocity[i];
        }
        for (let i = 0; i < 4; i++) existing.rotation[i] = ship.rotation[i];
        return;
    }
    state.active = {
        id: inspection.id,
        drawId: inspection.drawId,
        bribeAccepted: inspection.bribeAccepted,
        ...patrolSnapshot(session, ship),
        phase: inspection.phase,
        reply: inspection.reply,
        trigger: inspection.trigger ?? 'routine',
        startedAt: inspection.startedAt,
        replyUntil: inspection.replyUntil,
        pursuitUntil: inspection.pursuitUntil,
        scanProgress: inspection.scanProgress,
        scanDuration: inspection.scanDuration ?? PATROL_INSPECTION_SCAN_SECONDS,
        refusalLogged: Boolean(inspection.refusalLogged),
        darkAtStart: Boolean(inspection.darkAtStart),
        holdPoint: [...inspection.holdPoint],
    };
}

export function clearActivePatrolInspectionSnapshot(session, inspectionId) {
    const state = session?.save?.world?.patrolNegotiation;
    if (!state?.active) return;
    if (!inspectionId || state.active.id === inspectionId) state.active = null;
}

export function checkpointPatrolInspection(session) {
    const ledger=session.save.world.patrolNegotiation;
    if (ledger?.response) checkpointPatrolResponse(session);
    const active=ledger?.active;
    if (!active) return;
    const ship=!session.save.player.dockedAt && session.playerInspectionPatrol();
    if (ship && ship.inspection.id===active.id && active.systemId===session.save.player.systemId)
        syncActivePatrolInspection(session,ship);
    else clearActivePatrolInspectionSnapshot(session);
}

function restorePatrolShip(session, snap) {
    // Initial traffic and the capital checkpoint have already restored whole
    // convoys. Reattach a hail to its owner. Only ordinary, independent
    // fighters can be recreated here. Never pass a capital to a fighter yard.
    let ship=session.ships.find(h=>h.role==='patrol' && h.id===snap.shipId && h.name===snap.shipName && h.faction===snap.faction);
    if (!ship) {
        if (snap.groupMember || !Object.hasOwn(SHIPS,snap.hullId)) return null;
        const pilot={temperament:snap.temperament};
        if(snap.tier)pilot.tier=snap.tier;
        ship=session.spawnShip('patrol',snap.position,undefined,snap.shipName,pilot,
            {placed:true,physical:true,faction:snap.faction,hostile:false,hullId:snap.hullId});
        if (!ship) return null;
    }
    return ship;
}

function applyPatrolSnapshot(ship, snap) {
    ship.portraitIndex=snap.portraitIndex;
    ship.position=snap.position;
    ship.velocity=snap.velocity;
    ship.rotation=snap.rotation;
    if(snap.hull)ship.hull=Math.min(ship.maxHull,snap.hull);
    if(snap.shield!=null)ship.shield=ship.combatFit.resources.shield=Math.min(ship.maxShield,snap.shield);
}

function checkpointPatrolResponse(session) {
    const ledger = patrolNegotiationState(session.save);
    const player = session.save.player;
    const response = [];
    if (!player.dockedAt) for (const ship of session.ships) {
        if (ship.customsResponse !== player.systemId || !ship.hostile || ship.hull <= 0 ||
            ship.derelict || ship.surrendered || ship.poweredDown || ship.standingDown || ship.breakOffAt) continue;
        const snap = patrolSnapshot(session, ship);
        // Frigate/convoy members have their own combat checkpoint.
        if (!snap.groupMember) response.push({...snap, lastResolvedPlayer: ship.lastResolvedPlayer?.slice(),
            shieldDelay: ship.shieldDelay});
    }
    ledger.response = response.length ? response : undefined;
}

export function restorePatrolInspection(session) {
    const state=session.save?.world?.patrolNegotiation;
    if (!state || session.playerInspectionPatrol?.()) return null;
    const {active:snap, response}=normalizePatrolNegotiation(state,session.save.world.time);
    state.active=null;
    state.response=undefined;
    const player=session.save.player;
    if (player.dockedAt || session.arena || session.squad || isTutorialGuided(session.save)) return null;
    if (response) {
        for (const record of response) {
            if (record.systemId!==player.systemId) continue;
            const ship=restorePatrolShip(session,record);
            if (!ship || ship.customsResponse || ship.hull<=0 || ship.derelict || ship.surrendered) continue;
            ship.hostile=true;
            ship.targetId='player';
            ship.customsResponse=record.systemId;
            ship.routineInspectionDone=true;
            strengthenHostileFighter(ship);
            applyPatrolSnapshot(ship,record);
            ship.shieldDelay=record.shieldDelay;
            ship.playerIdentified=record.playerIdentified;
            ship.lastResolvedPlayer=record.lastResolvedPlayer;
            ship.resolvedPlayerLast=Boolean(record.lastResolvedPlayer);
        }
        checkpointPatrolResponse(session);
    }
    if (!snap || snap.systemId!==player.systemId || session.patrolInspectionBlocked?.()) return null;
    const ship=restorePatrolShip(session,snap);
    if (!patrolCanInspect(session,ship)) return null;
    if (!snap.groupMember) applyPatrolSnapshot(ship,snap);
    ship.routineInspectionDone = true;
    ship.routineInspectionRolled = true;
    ship.routineInspectionRoll = undefined;
    ship.playerAwareness = 1;
    ship.playerSensorAwareness = 1;
    ship.resolvedPlayerLast = true;
    ship.lastResolvedPlayer = [...session.save.player.position];
    ship.playerIdentified = snap.playerIdentified || session.playerIdentityBroadcasting();
    ship.searchHold = true;
    ship.inspection = {
        id: snap.id,
        drawId:snap.drawId??snap.shipId,
        bribeAccepted:snap.bribeAccepted,
        phase: snap.phase,
        reply: snap.reply,
        startedAt: snap.startedAt,
        replyUntil: snap.replyUntil,
        pursuitUntil: snap.pursuitUntil,
        scanProgress: snap.scanProgress,
        scanDuration: snap.scanDuration,
        refusalLogged: snap.refusalLogged,
        holdPoint: [...snap.holdPoint],
        faction: snap.faction,
        trigger: snap.trigger,
        darkAtStart: snap.darkAtStart,
        negotiable: true,
        resolved: false,
    };
    ship.destination = ship.inspection.holdPoint;
    syncActivePatrolInspection(session,ship);
    return ship;
}

// The flight display asks only for the time. Building the possible deals
// reads contracts, cargo and recent deeds, and belongs on the paused channel.
export function patrolInspectionSeconds(inspection, now) {
    const remaining = inspection.phase==='scan'
        ? (inspection.scanDuration ?? PATROL_INSPECTION_SCAN_SECONDS) - inspection.scanProgress
        : (inspection.phase==='pursuit' ? inspection.pursuitUntil : inspection.replyUntil) - now;
    return Math.max(1,Math.ceil(remaining));
}

export function buildPatrolNegotiationOptions(session, ship) {
    return canNegotiatePatrolInspection(session,ship) ? inspectionOptions(session,ship,inspectPlayerCircumstances(session,ship)) : [];
}

// Each smuggling job fails separately and costs three points with the
// pirates. The saved receipt includes every job on board.
function contractLoss(count, surrender=false) {
    if (!count) return surrender ? ['−3 Piraten','−3 Pirates'] : ['',''];
    const loss = '−' + 3*count;
    return [
        (count===1 ? 'Auftrag verloren' : count+' Aufträge verloren')+' · '+loss+' Piraten',
        (count===1 ? 'Job lost' : count+' jobs lost')+' · '+loss+' Pirates'
    ];
}

// Settlement terms stay separate from the conversation. Re-evaluate the
// cargo, credentials and price against the live ship when the pilot accepts.
function inspectionOptions(session, ship, ctx) {
    const options = [];
    const add = (id, terms = {}) => options.push({
        id, affordable: (terms.costCredits ?? 0) <= ctx.credits || id === 'surrender-contraband', ...terms
    });
    const sealed = ctx.smuggledUnits > 0;
    add('comply');
    if (ctx.faction === 'concord') {
        if (ctx.clinicWitness && !ctx.auditActive && !ctx.unlicensedArms) {
            add('clinic-pass');
            add('refuse');
            return options;
        }
        const credentialKind = ctx.standing >= ALLIED_REPUTATION && !ctx.hasBadRecord ? 'allied'
            : ctx.activeBounty && ctx.hasBountyLicence ? 'warrant'
            : ctx.hasRecentAssist && !ctx.hasBadRecord ? 'assist'
            : ctx.activeExpress && ctx.standing >= 10 && !ctx.hasBadRecord ? 'express' : null;
        if (credentialKind && !ctx.auditActive) {
            add('credentials', { credentialKind, costCredits: credentialKind === 'express' && !sealed && !ctx.unlicensedArms ? 180 : 0 });
        }
        if (sealed) {
            const fine = ctx.profile.bustFineBase + ctx.profile.bustFinePerUnit * ctx.smuggledUnits;
            add('surrender-contraband', { costCredits: Math.round(fine * .4) });
        } else if (ctx.unlicensedArms) {
            const discount = ctx.guildRank.merchant >= 1 || ctx.guildRank.bounty >= 1 ? .8 : 1;
            add('pay-duty', { costCredits: Math.round((160 + ctx.armsUnits * 45) * discount) });
        } else if (ctx.dark) add('transponder-waiver', { costCredits: 220 });
        if (sealed || ctx.unlicensedArms || ctx.dark || ctx.localAlert) {
            add('bribe', { costCredits: bribeCost(ctx) });
        }
    } else if (ctx.faction === 'alliance') {
        if (!sealed && ctx.hasIntelProof) add('share-intel');
        if (!sealed && ctx.supplyCandidate) add('supply-levy', { costCommodity: ctx.supplyCandidate });
        if (ctx.standing >= ALLIED_REPUTATION && !ctx.auditActive) add('league-charter');
        if (sealed) add('surrender-contraband');
        else add('transit-levy', { costCredits: ctx.unlicensedArms ? 380 + ctx.armsUnits * 55 : 260 });
    } else if (ctx.faction === 'independents') {
        if ((ctx.hasCivilGuild || ctx.standing >= 25) && !ctx.auditActive) {
            add('guild-pass', { costCredits: sealed ? 250 : 0 });
        }
        if (sealed) {
            const rate = 320 + ctx.smuggledUnits * 75;
            add('port-tariff', { costCredits: ctx.hasSyndicateTies ? Math.round(rate * .75) : rate });
        } else if (ctx.dark) add('port-tariff', { costCredits: 320, keepDark: true });
        else add('port-tariff', { costCredits: 180 });
        if (!sealed && (ctx.legalCargoUnits > 0 || ctx.activeLegalFreight)) add('trade-exchange');
    } else {
        if (ctx.hasSyndicateTies || ctx.standing >= 0) add('syndicate-pass');
        add('tribute', { costCredits: 250 + ctx.smuggledUnits * 50 });
    }
    add('refuse');
    return options;
}

export function patrolInspectionBriefing(session, ship=session?.playerInspectionPatrol?.(), ctx) {
    if(!ship?.inspection) return;
    ctx??=inspectPlayerCircumstances(session,ship);
    const i=ship.inspection,negotiable=canNegotiatePatrolInspection(session,ship);
    const scanDuration=i.scanDuration??PATROL_INSPECTION_SCAN_SECONDS;
    return {
        id:i.id, shipId:ship.id, shipName:ship.name, faction:ctx.faction, authority:inspectionText(ctx.profile.authority),
        phase:i.phase, trigger:i.trigger??'routine', secondsLeft:patrolInspectionSeconds(i,session.save.world.time),
        scanPercent:Math.round(clamp(i.scanProgress/scanDuration,0,1)*100),negotiable,
        options:negotiable?inspectionOptions(session,ship,ctx):[]
    };
}

export function buildPatrolInspectionScript(session, ship) {
    if(!ship?.inspection)return;
    const ctx=inspectPlayerCircumstances(session,ship);
    const briefing=patrolInspectionBriefing(session,ship,ctx);
    if(!briefing?.negotiable) return;
    return buildPatrolDialogue(ship, briefing, ctx);
}

function playVoicedPatrolPool(session, ship, pool) {
    if (!pool?.length || !session?.sayPilotLine) return;
    const rng = typeof ship?.proxRng === 'function' ? ship.proxRng() : 0;
    const index = voicedIndex(session.voice, ship, pool, Math.floor(rng * pool.length));
    session.sayPilotLine(ship, pool[index]);
}

export function closeInspectionAdventureIfOpen(session, inspectionId) {
    const adv = session?.ui?.adventure;
    if (adv && adv.script?.patrolInspectionId && (!inspectionId || adv.script.patrolInspectionId === inspectionId)) {
        session.ui.closeAdventure?.(false, false);
    }
}

export function applyPatrolSmuggleBust(session, patrol, { bustLines } = {}) {
    const save = session.save;
    const player = save.player;
    const faction = canonicalFaction(patrol?.faction ?? 'concord');
    const profile = factionInspectionProfile(faction);

    session.smugglerBustCooldownUntil = save.world.time + 45;
    const seized = (player.sealedCargo ?? []).filter((cargo) => cargo.smuggled);
    player.sealedCargo = (player.sealedCargo ?? []).filter((cargo) => !cargo.smuggled);

    const failed = [];
    for (const mission of [...(save.activeMissions ?? [])]) {
        if (mission.kind !== 'smuggle') continue;
        if (failMission(save, mission, {reason:'seized'})) failed.push(missionTitle(mission));
    }
    if (seized.length) recordDeed(session, 'busted');

    const units = seized.reduce((sum, cargo) => sum + (cargo.units ?? 1), 0);
    const fine = profile.bustFineBase + units * profile.bustFinePerUnit;
    const paid = Math.min(fine, player.credits ?? 0);
    player.credits = (player.credits ?? 0) - paid;
    recordSortieCredit(save, -paid, 'fees');
    adjustFactionRep(player, faction, profile.bustRep);

    playVoicedPatrolPool(session, patrol, bustLines);

    const [noteDe, noteEn] = contractLoss(failed.length).map(text=>text?' '+text+'.':'');
    const summaryDe = `${patrol.name}: ${units} t Schmuggelware beschlagnahmt. Strafe ${formatCredits(paid)} · ${profile.bustRep} Ruf.${noteDe}`;
    const summaryEn = `${patrol.name}: Patrol seized ${units} t of contraband. Fine of ${formatCredits(paid)} · ${profile.bustRep} standing.${noteEn}`;
    recordOutcome(save, faction, 'busted', patrol.name, summaryDe, summaryEn);

    if (faction === 'concord') {
        session.ui?.pushEvent?.(
            t('Busted by {patrol}: {units} units seized, {fine} fine.{note}', {
                patrol: patrol.name,
                units,
                fine: formatCredits(paid),
                note: failed.length ? t(' Contract failed: {name}.', { name: failed[0] }) : '',
            }),
            'danger',
            6200,
            t('CARGO SEIZED'),
        );
    } else {
        session.ui?.pushEvent?.(
            inspectionText([summaryDe, summaryEn]),
            'danger',
            6200,
            t('CARGO SEIZED'),
        );
    }
    session.audio?.play?.('warning');
}

export function completePatrolScan(session, ship, { clearLines, bustLines } = {}) {
    const inspection = ship.inspection;
    const faction = canonicalFaction(inspection?.faction ?? ship.faction ?? 'concord');

    if (ship.relayPatrol) session.save.story.ch1.loggedByConcord = true;
    closeInspectionAdventureIfOpen(session, inspection?.id);

    const state = patrolNegotiationState(session.save);
    state.clearUntil[faction] = session.save.world.time + PATROL_NEGOTIATION_CLEAR_COOLDOWN;
    if (session.holdingSmuggleCargo()) {
        session.clearPatrolInspection(ship, 45);
        session.bustSmuggler(ship);
        return 'busted';
    }
    if (state.promises?.[faction]?.stage === 'refused') {
        delete state.promises[faction];
        delete state.auditUntil[faction];
    }
    playVoicedPatrolPool(session, ship, clearLines);
    const summaryDe = `${ship.name}: Kontrolle beendet. Keine Schmuggelware gefunden.`;
    const summaryEn = `${ship.name}: Scan complete. No contraband found.`;
    recordOutcome(session.save, faction, 'scan-clear', ship.name, summaryDe, summaryEn);
    session.ui?.pushSensor?.(t('INSPECTION COMPLETE · MANIFEST CLEAR'), 'success', 4200, t('MANIFEST CLEAR'));
    session.clearPatrolInspection(ship);
    session.audio?.play?.('confirm');
    return 'clear';
}

// Going dark cannot erase an ID the officer has already read. With no
// identification, the patrol can still fight, but the incident stays local.
function patrolKnowsPilot(session, ship) {
    return ship.playerIdentified || session.playerIdentityBroadcasting();
}

// Refusing over the radio and offering a bribe that is turned down end
// the inspection. A missed call still leaves a window to stop and comply.
function engageInspectionPatrol(session, officer) {
    const faction = canonicalFaction(officer.faction);
    const player = session.save.player;
    const identified = patrolKnowsPilot(session, officer);
    const contact = session.shipTracksPlayer(officer) ? player.position : officer.lastResolvedPlayer;
    session.clearPatrolInspection(officer, 0);
    for (const ship of session.ships) {
        if (ship !== officer) {
            if (ship.relayPatrol || canonicalFaction(ship.faction) !== faction || !patrolCanInspect(session, ship)) continue;
            const dx = ship.position[0] - officer.position[0], dy = ship.position[1] - officer.position[1],
                dz = ship.position[2] - officer.position[2];
            if (dx * dx + dy * dy + dz * dz > POLICE_RADIUS * POLICE_RADIUS) continue;
        }
        if (ship.search) session.clearSearch(ship);
        if (ship.arrest) session.endPatrolArrest(ship, session.ships.find(s => s.id === ship.arrest.smugglerId), true);
        ship.hostile = true;
        ship.targetId = 'player';
        ship.routineInspectionDone = true;
        ship.patrolMemory = undefined;
        ship.patrolMemoryActive = false;
        ship.pursuitHoldFire = false;
        strengthenHostileFighter(ship);
        if (identified) ship.playerIdentified = true;
        // A shared position starts a search. Each responder still needs its
        // own sensor track to shoot, even if it is close to the officer.
        if (contact) {
            ship.lastResolvedPlayer = [...contact];
            ship.resolvedPlayerLast = true;
            ship.searchCooldownUntil = 0;
        }
        ship.customsResponse = player.systemId;
    }
    checkpointPatrolResponse(session);
}

export function resolvePatrolRefusal(session, ship, { refusalLines, deliberate = false } = {}) {
    const inspection = ship.inspection;
    if (!inspection || inspection.refusalLogged) return false;
    const faction = canonicalFaction(inspection.faction ?? ship.faction ?? 'concord');
    const profile = factionInspectionProfile(faction);

    inspection.refusalLogged = true;
    inspection.phase = 'pursuit';
    inspection.pursuitUntil = session.save.world.time + 20;
    closeInspectionAdventureIfOpen(session, inspection.id);

    const identified = patrolKnowsPilot(session, ship);
    const [summaryDe, summaryEn] = identified ? [
        `${ship.name}: Kontrolle verweigert. Die Streife verfolgt dich (${profile.refusalRep} Ruf).`,
        `${ship.name}: You refused the scan. The patrol is chasing you (${profile.refusalRep} standing).`,
    ] : [
        `${ship.name}: Die Streife konnte dich nicht identifizieren und hat Alarm ausgelöst.`,
        `${ship.name}: The patrol couldn’t identify your ship and alerted the other patrols.`,
    ];
    if (identified) {
        recordDeed(session, 'refused');
        adjustFactionRep(session.save.player, faction, profile.refusalRep);
    } else session.raiseLocalSecurityAlert(90);
    recordOutcome(session.save, faction, identified ? 'refused' : 'evaded-dark', ship.name, summaryDe, summaryEn);
    const notice = deliberate
        ? inspectionText([summaryDe, summaryEn])
        : session.playerIdentityBroadcasting()
            ? inspectionText(['Die Streife verfolgt dich. Bremse jetzt für den Scan ab.', 'The patrol is following you. Slow down now for the scan.'])
            : inspectionText(['Die Streife verfolgt dich. Schalte den Transponder ein und bremse für den Scan ab.',
                'The patrol is following you. Switch on your transponder and slow down for the scan.']);
    session.ui?.pushEvent?.(notice, deliberate ? 'danger' : 'warning', 4400, identified ? t('SCAN REFUSED') : t('PATROL ALERT'));
    if (deliberate) engageInspectionPatrol(session, ship);
    else {
        playVoicedPatrolPool(session, ship, faction === 'concord' ? refusalLines : refusalLines?.slice(0,1));
        syncActivePatrolInspection(session, ship);
    }
    return true;
}

export function executePatrolNegotiation(session, choiceId, { refusalLines } = {}) {
    const ship = session?.playerInspectionPatrol?.();
    if (!ship || !canNegotiatePatrolInspection(session, ship)) {
        return { ok: false, reason: 'unavailable' };
    }
    const inspection = ship.inspection;
    const ctx = inspectPlayerCircumstances(session, ship);
    const options = inspectionOptions(session,ship,ctx);
    const picked = options.find((opt) => opt.id === choiceId);
    if (!picked) return { ok: false, reason: 'invalid-choice' };
    if (inspection.reply) {
        const script = buildPatrolInspectionScript(session,ship)?.script;
        const answers = script?.nodes[script.start].choices;
        if (!answers?.some(c=>c.patrolChoice===choiceId)) return {ok:false,reason:'invalid-choice'};
    }

    const save = session.save;
    const player = save.player;
    const now = save.world.time;
    const state = patrolNegotiationState(save);
    const faction = ctx.faction;
    const profile = ctx.profile;

    // 1. Comply: keep inspection active, bring transponder online if needed, close panel.
    if (choiceId === 'comply') {
        player.throttle=0;
        if (player.transponder === false) {
            player.transponder = true;
            ship.playerIdentified = true;
        }
        closeInspectionAdventureIfOpen(session, inspection.id);
        const speed = displaySpeed(PATROL_INSPECTION_SPEED);
        session.ui?.pushSensor?.(
            inspectionText(['SCAN BEREIT · UNTER {speed} HALTEN', 'READY FOR SCAN · HOLD BELOW {speed}'], { speed }),
            'info',
            3600,
            inspectionText(profile.sensorTitle),
        );
        session.audio?.play?.('ui');
        return { ok: true, action: 'comply', resolved: false };
    }

    // 2. A pilot who explicitly runs cannot be scanned again on the next step.
    if (choiceId === 'refuse') {
        resolvePatrolRefusal(session, ship, { refusalLines, deliberate: true });
        session.audio?.play?.('warning');
        session.persistSave?.();
        return { ok: true, action: 'refuse', resolved: true, outcome: 'hostile', reply: patrolReply('refuse',ctx) };
    }

    // Validate credit or commodity cost before mutating any state.
    if (picked.costCredits > 0 && choiceId !== 'surrender-contraband' && ctx.credits < picked.costCredits) {
        session.audio?.play?.('deny');
        return { ok: false, reason: 'credits', needed: picked.costCredits };
    }
    if (picked.costCommodity && Math.floor(player.cargo?.[picked.costCommodity] ?? 0) < 1) {
        session.audio?.play?.('deny');
        return { ok: false, reason: 'cargo', commodity: picked.costCommodity };
    }

    // Only a completed physical scan gets the recorded “manifest clear”.
    // Settling at the hail leaves a short written reply and a private receipt.
    const finishClear = (action, summaryDe, summaryEn, sound = 'confirm') => {
        inspection.resolved = true;
        state.clearUntil[faction] = now + PATROL_NEGOTIATION_CLEAR_COOLDOWN;
        closeInspectionAdventureIfOpen(session, inspection.id);
        recordOutcome(save, faction, action, ship.name, summaryDe, summaryEn);
        session.clearPatrolInspection(ship, 60);
        session.ui?.pushEvent?.(
            inspectionText([summaryDe, summaryEn]),
            'success',
            5200,
            t('CLEARED'),
        );
        session.audio?.play?.(sound);
        session.persistSave?.();
        return { ok: true, action, resolved: true, outcome: 'cleared', reply: patrolReply(action,ctx), summaryDe, summaryEn };
    };

    const payCredits = (amount) => {
        if (!(amount > 0)) return 0;
        const paid = Math.min(amount, Math.max(0, player.credits ?? 0));
        player.credits = (player.credits ?? 0) - paid;
        recordSortieCredit(save, -paid, 'fees');
        return paid;
    };

    const ensureOnline = () => {
        if (player.transponder === false) {
            player.transponder = true;
            ship.playerIdentified = true;
        }
    };

    const surrenderSmuggleCrates = () => {
        const seized = (player.sealedCargo ?? []).filter((cargo) => cargo.smuggled);
        const units = seized.reduce((sum, cargo) => sum + (cargo.units ?? 1), 0);
        player.sealedCargo = (player.sealedCargo ?? []).filter((cargo) => !cargo.smuggled);
        let failed = 0;
        for (const mission of [...(save.activeMissions ?? [])]) {
            if (mission.kind === 'smuggle' && failMission(save, mission, {reason:'declared'})) failed++;
        }
        return { units, failed };
    };

    const vouch = (action, paid=0) => {
        signPatrolManifest(save,ship,ctx);
        state.auditUntil[faction] = now + PATROL_NEGOTIATION_AUDIT_WINDOW;
        const fee = paid ? ` (${formatCredits(paid)})` : '';
        return finishClear(action,
            `${ship.name}: Ich hab unterschrieben. Guten Flug.${fee}`,
            `${ship.name}: I’ve signed it. Safe flight.${fee}`, paid ? 'purchase' : 'confirm');
    };

    switch (choiceId) {
        case 'clinic-pass':
            ensureOnline();
            return vouch('clinic-pass');
        case 'credentials': {
            ensureOnline();
            const paid = payCredits(picked.costCredits ?? 0);
            if (ctx.smuggledUnits) return vouch('credentials-cover',paid);
            const feeDe = paid > 0 ? ` (${formatCredits(paid)} Eilgebühr)` : '';
            const feeEn = paid > 0 ? ` (${formatCredits(paid)} filing fee)` : '';
            return finishClear(
                'credentials',
                `${ship.name}: Papiere akzeptiert${feeDe}. Du kannst weiterfliegen.`,
                `${ship.name}: Papers accepted${feeEn}. You’re free to go.`,
                paid > 0 ? 'purchase' : 'confirm',
            );
        }

        case 'pay-duty': {
            ensureOnline();
            const paid = payCredits(picked.costCredits);
            return finishClear(
                'pay-duty',
                `${ship.name}: Du hast ${formatCredits(paid)} bezahlt und darfst ${ctx.armsUnits} t Waffen mitnehmen.`,
                `${ship.name}: You paid ${formatCredits(paid)} to carry ${ctx.armsUnits} t of weapons.`,
                'purchase',
            );
        }

        case 'transponder-waiver': {
            ensureOnline();
            const paid = payCredits(picked.costCredits);
            return finishClear(
                'transponder-waiver',
                `${ship.name}: Transponder wieder an. Du hast ${formatCredits(paid)} bezahlt.`,
                `${ship.name}: Transponder back on. You paid ${formatCredits(paid)} to skip the scan.`,
                'purchase',
            );
        }

        case 'surrender-contraband': {
            ensureOnline();
            const { units, failed } = surrenderSmuggleCrates();
            const [noteDe, noteEn] = contractLoss(failed,true);
            // failMission already applies the contract's -3 syndicate/pirates standing hit.
            if (!failed) adjustFactionRep(player, 'pirates', -3);
            if (faction === 'alliance') {
                let repGain = 0;
                if (!ctx.repOnCooldown) {
                    repGain = adjustFactionRep(player, 'alliance', 1);
                    state.repCooldownUntil.alliance = now + PATROL_NEGOTIATION_REP_COOLDOWN;
                }
                const repDe = repGain > 0 ? ' · +1 Liga' : '';
                const repEn = repGain > 0 ? ' · +1 League' : '';
                return finishClear(
                    'surrender-contraband',
                    `${ship.name}: ${units} t Schmuggelware abgegeben. Keine Strafe${repDe}. ${noteDe}.`,
                    `${ship.name}: You handed over ${units} t of contraband. No fine${repEn}. ${noteEn}.`,
                    'confirm',
                );
            }
            const paid = payCredits(picked.costCredits ?? 0);
            adjustFactionRep(player, 'concord', -2);
            return finishClear(
                'surrender-contraband',
                `${ship.name}: ${units} t Schmuggelware abgegeben. Gebühr ${formatCredits(paid)} · −2 Concord. ${noteDe}.`,
                `${ship.name}: You handed over ${units} t of contraband. Fee of ${formatCredits(paid)} · −2 Concord. ${noteEn}.`,
                'purchase',
            );
        }

        case 'bribe': {
            const bribe = assessConcordBribe(session, ship, ctx);
            const identified = patrolKnowsPilot(session, ship);
            if (bribe.accepted) {
                const paid = payCredits(bribe.cost);
                if (identified) adjustFactionRep(player, 'concord', -2);
                return finishClear(
                    'bribe-accepted',
                    `${ship.name}: Die Streife hat deine ${formatCredits(paid)} angenommen und lässt dich durch${identified?' (−2 Concord)':''}.`,
                    `${ship.name}: The patrol took your ${formatCredits(paid)} and let you through${identified?' (−2 Concord)':''}.`,
                    'purchase',
                );
            }
            // The incident is local. Friendly standing elsewhere cannot cancel it.
            if (identified) {
                adjustFactionRep(player, 'concord', -6);
                state.auditUntil.concord = now + PATROL_NEGOTIATION_AUDIT_WINDOW;
                recordDeed(session, 'refused');
            }
            session.raiseLocalSecurityAlert(120);
            engageInspectionPatrol(session, ship);
            const summaryDe = `${ship.name}: Die Streife lehnt dein Bestechungsgeld ab und greift an${identified ? ' (−6 Concord)' : ''}.`;
            const summaryEn = `${ship.name}: The patrol rejected your bribe and is attacking${identified ? ' (−6 Concord)' : ''}.`;
            recordOutcome(save, 'concord', 'bribe-rejected', ship.name, summaryDe, summaryEn);
            session.ui?.pushEvent?.(
                inspectionText([summaryDe, summaryEn]),
                'danger',
                5800,
                t('BRIBE LOGGED'),
            );
            session.audio?.play?.('warning');
            session.persistSave?.();
            return { ok: true, action: 'bribe-rejected', resolved: true, outcome: 'hostile', reply: patrolReply('bribe-rejected',ctx), summaryDe, summaryEn };
        }

        case 'share-intel': {
            ensureOnline();
            let gained = 0;
            if (!ctx.repOnCooldown) {
                gained = adjustFactionRep(player, 'alliance', 2);
                state.repCooldownUntil.alliance = now + PATROL_NEGOTIATION_REP_COOLDOWN;
            }
            adjustFactionRep(player, 'concord', -2);
            adjustFactionRep(player, 'pirates', -1);
            const gainDe = gained > 0 ? '+2 Liga, ' : '';
            const gainEn = gained > 0 ? '+2 League, ' : '';
            return finishClear(
                'share-intel',
                `${ship.name}: Du hast der Liga deine Flugdaten geschickt (${gainDe}−2 Concord, −1 Piraten).`,
                `${ship.name}: You sent your flight log to the League (${gainEn}−2 Concord, −1 Pirates).`,
                'confirm',
            );
        }

        case 'supply-levy': {
            ensureOnline();
            const good = picked.costCommodity;
            player.cargo[good] = Math.max(0, Math.floor(player.cargo[good] ?? 0) - 1);
            let gained = 0;
            if (!ctx.repOnCooldown) {
                gained = adjustFactionRep(player, 'alliance', 2);
                state.repCooldownUntil.alliance = now + PATROL_NEGOTIATION_REP_COOLDOWN;
            }
            // Both receipts must still read correctly after a language change.
            const name = COMMODITIES[good].name;
            const nameDe = good==='arms'?'Waffen':good==='machinery'?'Maschinen':name;
            const gainDe = gained > 0 ? ' (+2 Liga)' : '';
            const gainEn = gained > 0 ? ' (+2 League)' : '';
            return finishClear(
                'supply-levy',
                `${ship.name}: Du hast dem Außenposten 1 t ${nameDe} gespendet${gainDe}.`,
                `${ship.name}: You gave the outpost 1 t of ${name}${gainEn}.`,
                'confirm',
            );
        }

        case 'league-charter': {
            ensureOnline();
            if (ctx.smuggledUnits) return vouch('league-charter-cover');
            return finishClear(
                'league-charter',
                `${ship.name}: Genehmigung gültig. Du kannst weiterfliegen.`,
                `${ship.name}: League permit accepted. You’re free to go.`,
                'confirm',
            );
        }

        case 'transit-levy': {
            ensureOnline();
            const paid = payCredits(picked.costCredits);
            return finishClear(
                'transit-levy',
                `${ship.name}: Du hast ${formatCredits(paid)} für ${ctx.unlicensedArms?'den Waffentransport':'die Durchfahrt'} bezahlt.`,
                `${ship.name}: You paid ${formatCredits(paid)} for ${ctx.unlicensedArms?'a weapons permit':'passage'}.`,
                'purchase',
            );
        }

        case 'guild-pass': {
            ensureOnline();
            const paid = payCredits(picked.costCredits ?? 0);
            if (ctx.smuggledUnits) return vouch('guild-pass-cover',paid);
            return finishClear(
                'guild-pass',
                `${ship.name}: Du darfst ohne Kontrolle weiterfliegen.`,
                `${ship.name}: The port let you through without a scan.`,
                'confirm',
            );
        }

        case 'port-tariff': {
            const paid = payCredits(picked.costCredits);
            if (ctx.smuggledUnits > 0) {
                const identified = patrolKnowsPilot(session, ship);
                if (identified) {
                    adjustFactionRep(player, 'concord', -1);
                    if (!ctx.hasCivilGuild) adjustFactionRep(player, 'independents', -1);
                }
                const cost = other => !identified ? '' : ctx.hasCivilGuild ? ' (−1 Concord)' : ` (−1 Concord, −1 ${other})`;
                return finishClear(
                    'port-tariff-smuggle',
                    `${ship.name}: Du hast ${formatCredits(paid)} bezahlt und die Kisten behalten${cost('Unabhängige')}.`,
                    `${ship.name}: You paid ${formatCredits(paid)} to keep the crates${cost('Independents')}.`,
                    'purchase',
                );
            }
            if (picked.keepDark) {
                return finishClear(
                    'port-tariff-dark',
                    `${ship.name}: Du hast ${formatCredits(paid)} bezahlt. Der Transponder bleibt aus.`,
                    `${ship.name}: You paid ${formatCredits(paid)} to keep your transponder off.`,
                    'purchase',
                );
            }
            ensureOnline();
            return finishClear(
                'port-tariff',
                `${ship.name}: Für ${formatCredits(paid)} darfst du ohne Kontrolle weiter.`,
                `${ship.name}: You paid ${formatCredits(paid)} to skip the scan.`,
                'purchase',
            );
        }

        case 'trade-exchange': {
            ensureOnline();
            let gained = 0;
            if (!ctx.repOnCooldown) {
                gained = adjustFactionRep(player, 'independents', 1);
                state.repCooldownUntil.independents = now + PATROL_NEGOTIATION_REP_COOLDOWN;
            }
            const gainDe = gained > 0 ? ' (+1 Unabhängige)' : '';
            const gainEn = gained > 0 ? ' (+1 Independents)' : '';
            return finishClear(
                'trade-exchange',
                `${ship.name}: Du hast der Hafenaufsicht deine Handelsroute geschickt${gainDe}.`,
                `${ship.name}: You sent your trade route to the port authority${gainEn}.`,
                'confirm',
            );
        }

        case 'syndicate-pass': {
            return finishClear(
                'syndicate-pass',
                `${ship.name}: Syndikatskennung akzeptiert. Durchfahrt offen.`,
                `${ship.name}: Syndicate code accepted. You’re free to go.`,
                'confirm',
            );
        }

        case 'tribute': {
            const paid = payCredits(picked.costCredits);
            return finishClear(
                'tribute',
                `${ship.name}: Wegzoll bezahlt (${formatCredits(paid)}). Patrouille dreht ab.`,
                `${ship.name}: You paid the ${formatCredits(paid)} toll. The patrol turned away.`,
                'purchase',
            );
        }

        default:
            return { ok: false, reason: 'invalid-choice' };
    }
}
