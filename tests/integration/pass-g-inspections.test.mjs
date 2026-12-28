import test from 'node:test';
import assert from 'node:assert/strict';
import { session } from '../helpers/session.mjs';
import { completeMissionsAtDock, discardMission } from '../../src/game/missions.js';
import { portWire, patrolCorrespondence } from '../../src/game/portWire.js';
import { answerPatrolLetter } from '../../src/game/patrolRecords.js';
import { hydrateSave } from '../../src/game/save.js';
import { checkpointFrigateEncounter, restoreFrigateEncounter } from '../../src/game/frigateEncounters.js';
import { SYNDICATE_DEN_FAVOR } from '../../src/game/economy.js';
import { setLanguage, getLanguage } from '../../src/game/i18n.js';
import { recordDeed, patrolReport } from '../../src/game/worldDeeds.js';
import {
    PATROL_INSPECTION_SCAN_SECONDS,
    PATROL_NEGOTIATION_REP_COOLDOWN,
    assessConcordBribe,
    buildPatrolInspectionScript,
    buildPatrolNegotiationOptions,
    canNegotiatePatrolInspection,
    checkpointPatrolInspection,
    factionRoutineChance,
    normalizePatrolNegotiation,
} from '../../src/game/patrolNegotiation.js';

function flight(seed = 4242, systemId = 'helios-verge') {
    const s = session();
    s.save.world.seed = seed;
    s.arena = undefined;
    s.squad = undefined;
    s.activeRace = undefined;
    s.save.player.dockedAt = undefined;
    s.save.player.systemId = systemId;
    s.save.player.position = [0, 0, 0];
    s.save.player.velocity = [0, 0, 0];
    s.save.player.throttle = 0;
    s.save.player.transponder = true;
    s.save.player.credits = 5000;
    s.save.player.cargo = {};
    s.save.player.sealedCargo = [];
    s.save.activeMissions = [];
    s.save.world.time = 100;
    s.shipTracksPlayer = () => true;
    s.persistSave = () => {};
    s.wreckNodes = [];
    s.hyperdriveInterceptIds = new Set();
    s.lines = [];
    s.events = [];
    s.sensors = [];
    s.sounds = [];
    s.ui.adventure = undefined;
    s.ui.startAdventure = (person, script, space) => {
        s.ui.adventure = { person, script, space, nodeId: script.start };
    };
    s.ui.closeAdventure = () => {
        s.ui.adventure = undefined;
    };
    s.ui.hideShipMenu = () => {};
    s.ui.pushEvent = (msg, tone, dur, title) => s.events.push({ msg, tone, title });
    s.ui.pushSensor = (msg, tone, dur, title) => s.sensors.push({ msg, tone, title });
    s.ui.showPilotLine = (speaker, text) => s.lines.push({ speaker, text });
    s.audio.play = (id) => s.sounds.push(id);
    return s;
}

function spawnPatrol(s, faction = 'concord', opts = {}) {
    const ship = s.spawnShip(
        'patrol',
        opts.position ?? [0, 0, -140],
        undefined,
        opts.name,
        opts.pilot ?? { tier: 'novice', temperament: opts.temperament ?? 'steady' },
        { faction, hostile: false, placed: true },
    );
    ship.playerIdentified = opts.identified ?? s.save.player.transponder !== false;
    return ship;
}

function addSmuggleJob(s, units = 3) {
    const mission = {
        id: 'smuggle-test-1',
        kind: 'smuggle',
        title: 'Dark Run',
        guildRep: 8, commodity:'arms', quantity:units,
        faction: 'pirates',
        guild: 'syndicate',
        status: 'active',
        destination: 'rook',
        reward: 3200,
        deposit: 400,
        units,
    };
    s.save.activeMissions.push(mission);
    s.save.player.sealedCargo.push({ missionId: mission.id, smuggled: true, units, commodity: 'arms' });
    return mission;
}

test('players who do nothing keep familiar scan/bust/refusal behavior with faction-specific penalties', () => {
    // 1. Concord clean scan -> clear
    {
        const s = flight(101, 'meridian');
        const p = spawnPatrol(s, 'concord');
        assert.ok(s.beginPatrolInspection(p));
        s.updatePatrolInspection(p, PATROL_INSPECTION_SCAN_SECONDS, true);
        assert.equal(p.inspection, undefined);
        assert.equal(s.save.world.patrolNegotiation.history.at(-1).action, 'scan-clear');
        assert.equal(s.sounds.at(-1), 'confirm');
    }

    // 2. Concord smuggle scan -> exact legacy Concord bust fine (500 + 60*3 = 680) & -8 Concord
    {
        const s = flight(102, 'meridian');
        const repBefore = s.save.player.reputation.concord;
        const crBefore = s.save.player.credits;
        addSmuggleJob(s, 3);
        const p = spawnPatrol(s, 'concord');
        assert.ok(s.beginPatrolInspection(p));
        s.updatePatrolInspection(p, PATROL_INSPECTION_SCAN_SECONDS, true);
        assert.equal(s.save.player.sealedCargo.length, 0);
        assert.equal(s.save.activeMissions.length, 0);
        assert.equal(s.save.player.credits, crBefore - 680);
        assert.equal(s.save.player.reputation.concord, repBefore - 8);
        assert.equal(patrolReport(s.save).kind, 'busted');
    }

    // 3. Alliance smuggle scan -> Alliance fine (400 + 50*3 = 550) & -6 Alliance (Concord untouched!), non-Concord hail
    {
        const s = flight(103, 'acheron');
        const concordBefore = s.save.player.reputation.concord;
        const allianceBefore = s.save.player.reputation.alliance;
        const crBefore = s.save.player.credits;
        addSmuggleJob(s, 3);
        const p = spawnPatrol(s, 'alliance');
        assert.ok(s.beginPatrolInspection(p));
        assert.ok(!s.lines[0].text.toLowerCase().includes('concord'), `Alliance hail must not say Concord: ${s.lines[0].text}`);
        s.updatePatrolInspection(p, PATROL_INSPECTION_SCAN_SECONDS, true);
        assert.equal(s.save.player.credits, crBefore - 550);
        assert.equal(s.save.player.reputation.alliance, allianceBefore - 6);
        assert.equal(s.save.player.reputation.concord, concordBefore);
    }

    // 4. Independents smuggle scan -> lighter commercial fine (350 + 50*2 = 450) & -5 Independents; loose arms NOT seized
    {
        const s = flight(104, 'spindle');
        const indBefore = s.save.player.reputation.independents;
        const concordBefore = s.save.player.reputation.concord;
        s.save.player.cargo.arms = 4;
        const p = spawnPatrol(s, 'independents');
        assert.ok(s.beginPatrolInspection(p));
        s.updatePatrolInspection(p, PATROL_INSPECTION_SCAN_SECONDS, true);
        assert.equal(s.save.player.cargo.arms, 4, 'Independents do not seize loose arms');
        assert.equal(s.save.player.reputation.independents, indBefore);
        assert.equal(s.save.player.reputation.concord, concordBefore);

        // Now with smuggled crates
        addSmuggleJob(s, 2);
        const crBefore = s.save.player.credits;
        const p2 = spawnPatrol(s, 'independents');
        assert.ok(s.beginPatrolInspection(p2));
        s.updatePatrolInspection(p2, PATROL_INSPECTION_SCAN_SECONDS, true);
        assert.equal(s.save.player.credits, crBefore - 450);
        assert.equal(s.save.player.reputation.independents, indBefore - 5);
        assert.equal(s.save.player.reputation.concord, concordBefore);
    }

    // 5. Refusal hits the patrol's own faction standing (Alliance -4, Independents -3)
    for (const [faction, delta] of [['concord', -3], ['alliance', -4], ['independents', -3]]) {
        const s = flight(105, faction === 'alliance' ? 'acheron' : 'helios-verge');
        const before = { ...s.save.player.reputation };
        s.save.player.throttle = 1;
        const p = spawnPatrol(s, faction);
        assert.ok(s.beginPatrolInspection(p));
        s.save.world.time = p.inspection.replyUntil;
        s.updatePatrolInspection(p, 1 / 60, true);
        assert.equal(p.inspection.phase, 'pursuit');
        assert.equal(s.save.player.reputation[faction], before[faction] + delta, faction);
    }
});

test('Concord checks papers, honours a signature, accepts surrendered crates and responds to attempted bribery', () => {
    // A. Concord credentials clean pass (Express charges 180 cr; Allied is free)
    {
        const s = flight(201, 'meridian');
        s.save.player.reputation.concord = 15;
        s.save.activeMissions.push({ id: 'exp-1', kind: 'delivery', deadline: s.save.world.time + 300 });
        const p = spawnPatrol(s, 'concord');
        assert.ok(s.beginPatrolInspection(p));
        const res = s.choosePatrolInspection('credentials');
        assert.equal(res.ok, true);
        assert.equal(res.action, 'credentials');
        assert.equal(s.save.player.credits, 5000 - 180);
        assert.equal(p.inspection, undefined);
    }

    // B. The signature flags a later check. No immediate penalty for something the officer hasn't seen.
    {
        const s = flight(202, 'meridian');
        s.save.player.reputation.concord = 40;
        addSmuggleJob(s, 2);
        const p1 = spawnPatrol(s, 'concord');
        assert.ok(s.beginPatrolInspection(p1));
        const res = s.choosePatrolInspection('credentials');
        assert.equal(res.ok, true);
        assert.equal(res.action, 'credentials-cover');
        assert.equal(s.save.player.sealedCargo.length, 1, 'crates preserved');
        assert.equal(s.save.player.reputation.concord, 40);
        assert.ok(s.save.world.patrolNegotiation.auditUntil.concord > s.save.world.time);

        // Second patrol while audit is active: credentials no longer offered and routine chance raised by +0.12
        const p2 = spawnPatrol(s, 'concord');
        const auditedChance = factionRoutineChance(s, p2);
        assert.ok(auditedChance >= 0.30, `audit raises chance: ${auditedChance}`);
        assert.ok(s.beginPatrolInspection(p2));
        const opts = buildPatrolNegotiationOptions(s, p2);
        assert.ok(!opts.some((o) => o.id === 'credentials'), 'priority credentials suspended during audit');
    }

    // C. Voluntary contraband surrender reduces fine to 40%, -2 Concord, -3 Pirates, no 'busted' deed
    {
        const s = flight(203, 'meridian');
        addSmuggleJob(s, 3); // full fine 680 -> 40% = 272
        const repC = s.save.player.reputation.concord;
        const repP = s.save.player.reputation.pirates;
        const p = spawnPatrol(s, 'concord');
        assert.ok(s.beginPatrolInspection(p));
        const res = s.choosePatrolInspection('surrender-contraband');
        assert.equal(res.ok, true);
        assert.equal(s.save.player.sealedCargo.length, 0);
        assert.equal(s.save.activeMissions.length, 0);
        assert.equal(s.save.player.credits, 5000 - 272);
        assert.equal(s.save.player.reputation.concord, repC - 2);
        assert.equal(s.save.player.reputation.pirates, repP - 3);
        assert.equal(patrolReport(s.save), undefined, 'voluntary surrender avoids busted deed');
    }

    // D. A permit skips the extended check on civilian arms. Salvaged guns stay in the hold.
    {
        const s = flight(204, 'meridian');
        s.save.player.reputation.concord = 0;
        s.save.player.cargo.arms = 3;
        const p1 = spawnPatrol(s, 'concord');
        assert.ok(s.beginPatrolInspection(p1));
        const dutyOpt = buildPatrolNegotiationOptions(s, p1).find((o) => o.id === 'pay-duty');
        assert.ok(dutyOpt && dutyOpt.costCredits === 160 + 3 * 45);
        assert.equal(s.choosePatrolInspection('pay-duty').ok, true);
        assert.equal(s.save.player.cargo.arms, 3, 'arms retained after paying tariff');
        assert.equal(s.save.player.credits, 5000 - dutyOpt.costCredits);

        // Without negotiating, customs spend extra time checking the serials.
        const p2 = spawnPatrol(s, 'concord');
        assert.ok(s.beginPatrolInspection(p2));
        s.updatePatrolInspection(p2, PATROL_INSPECTION_SCAN_SECONDS, true);
        assert.equal(p2.inspection.phase,'scan');
        s.updatePatrolInspection(p2,4,true);
        assert.equal(p2.inspection,undefined);
        assert.equal(s.save.player.cargo.arms, 3);
        assert.equal(s.save.player.reputation.concord, 0);
        assert.equal(s.save.player.credits,5000-dutyOpt.costCredits);

        // With Bounty Registry licence, arms pass clean on scan
        s.save.player.cargo.arms = 3;
        s.save.player.guildMembers.bounty = true;
        const p3 = spawnPatrol(s, 'concord');
        assert.ok(s.beginPatrolInspection(p3));
        s.updatePatrolInspection(p3, PATROL_INSPECTION_SCAN_SECONDS, true);
        assert.equal(p3.inspection,undefined);
        assert.equal(s.save.player.cargo.arms, 3);
    }

    // E. A refusal starts a fight even if the player is still an ally after the incident.
    {
        const s = flight(7, 'meridian');
        s.save.player.reputation.concord=36;
        addSmuggleJob(s, 2);
        const crBefore = s.save.player.credits;
        const repBefore = s.save.player.reputation.concord;
        const p = spawnPatrol(s, 'concord', { temperament: 'flamboyant' });
        assert.ok(s.beginPatrolInspection(p));
        const assess = assessConcordBribe(s, p);
        assert.equal(assess.accepted, false);
        assert.ok(!('risk' in assess));
        const res = s.choosePatrolInspection('bribe');
        assert.equal(res.ok, true);
        assert.equal(res.action, 'bribe-rejected');
        assert.equal(s.save.player.credits, crBefore, 'no credits deducted on rejected bribe');
        assert.equal(s.save.player.reputation.concord, repBefore - 6);
        assert.equal(s.localSecurityAlertActive(), true);
        assert.equal(res.outcome, 'hostile');
        assert.equal(p.inspection, undefined);
        assert.equal(p.hostile,true);
        assert.equal(p.targetId,'player');
        assert.equal(patrolReport(s.save).kind, 'refused');
    }

    // F. Bribe in high-danger frontier with receptive officer is deterministic across identical seeds
    {
        let acceptedSeed = null;
        for (let seed = 1; seed <= 40; seed++) {
            const probe = flight(seed, 'pale-ring');
            addSmuggleJob(probe, 1);
            const p = spawnPatrol(probe, 'concord', { temperament: 'flamboyant' });
            probe.beginPatrolInspection(p);
            if (assessConcordBribe(probe, p).accepted) {
                acceptedSeed = seed;
                break;
            }
        }
        assert.ok(acceptedSeed !== null, 'found deterministic frontier bribe acceptance');
        const run = () => {
            const s = flight(acceptedSeed, 'pale-ring');
            addSmuggleJob(s, 1);
            const p = spawnPatrol(s, 'concord', { temperament: 'flamboyant' });
            s.beginPatrolInspection(p);
            const cost = assessConcordBribe(s, p).cost;
            const res = s.choosePatrolInspection('bribe');
            return { res, cost, credits: s.save.player.credits, crates: s.save.player.sealedCargo.length, rep: s.save.player.reputation.concord };
        };
        const a = run();
        const b = run();
        assert.deepEqual(a, b, 'bribe outcome is deterministic');
        assert.equal(a.res.action, 'bribe-accepted');
        assert.equal(a.credits, 5000 - a.cost);
        assert.equal(a.crates, 1);
        assert.equal(a.rep, 10);
    }
});

test('Alliance negotiations: Concord scrutiny, threat telemetry tradeoff, supply donation, and zero-fine Talon surrender', () => {
    // A. Concord-allied pilot faces longer scan (5.5s) and higher routine chance in Alliance space
    {
        const s = flight(301, 'acheron');
        s.save.player.reputation.concord = 35;
        s.save.player.reputation.alliance = 0;
        const p = spawnPatrol(s, 'alliance');
        const scrutinyChance = factionRoutineChance(s, p);
        s.save.player.reputation.concord = 0;
        const neutralChance = factionRoutineChance(s, p);
        assert.ok(scrutinyChance > neutralChance + 0.10, 'Concord allegiance raises Alliance scrutiny');

        s.save.player.reputation.concord = 35;
        assert.ok(s.beginPatrolInspection(p));
        assert.equal(p.inspection.trigger, 'scrutiny');
        assert.equal(p.inspection.scanDuration, 5.5);
        s.updatePatrolInspection(p, 4.0, true);
        assert.ok(p.inspection, 'still scanning at 4.0s under Alliance Concord scrutiny');
        s.updatePatrolInspection(p, 1.6, true);
        assert.equal(p.inspection, undefined, 'completes at 5.5s');
    }

    // B. Share threat telemetry (+2 Alliance, -2 Concord, -1 Pirates) + anti-farm standing cooldown
    {
        const s = flight(302, 'acheron');
        s.save.world.bountyKills = ['Iron Jack', 'Red Vane'];
        const repBefore = { ...s.save.player.reputation };
        const p1 = spawnPatrol(s, 'alliance');
        assert.ok(s.beginPatrolInspection(p1));
        const r1 = s.choosePatrolInspection('share-intel');
        assert.equal(r1.ok, true);
        assert.equal(s.save.player.reputation.alliance, repBefore.alliance + 2);
        assert.equal(s.save.player.reputation.concord, repBefore.concord - 2);
        assert.equal(s.save.player.reputation.pirates, repBefore.pirates - 1);

        // Immediately trying again with a second patrol clears passage but grants NO extra Alliance standing
        const p2 = spawnPatrol(s, 'alliance');
        assert.ok(s.beginPatrolInspection(p2));
        const r2 = s.choosePatrolInspection('share-intel');
        assert.equal(r2.ok, true);
        assert.equal(s.save.player.reputation.alliance, repBefore.alliance + 2, 'standing farm blocked by cooldown');

        // After the cooldown expires, standing can be earned again
        s.save.world.time += PATROL_NEGOTIATION_REP_COOLDOWN + 1;
        const p3 = spawnPatrol(s, 'alliance');
        assert.ok(s.beginPatrolInspection(p3));
        assert.equal(s.choosePatrolInspection('share-intel').ok, true);
        assert.equal(s.save.player.reputation.alliance, repBefore.alliance + 4);
    }

    // C. Supply donation sacrifices 1 real cargo unit to clear hold & authorize remaining arms
    {
        const s = flight(303, 'acheron');
        s.save.player.cargo = { medicine: 2, arms: 3 };
        const p = spawnPatrol(s, 'alliance');
        assert.ok(s.beginPatrolInspection(p));
        const res = s.choosePatrolInspection('supply-levy');
        assert.equal(res.ok, true);
        assert.equal(s.save.player.cargo.medicine, 1, '1 medicine transferred to patrol');
        assert.equal(s.save.player.cargo.arms, 3, 'remaining arms kept');
        assert.equal(s.save.player.reputation.alliance, 2);
    }

    // D. Surrendering Red Talon smuggle crates to Alliance: 0 cr fine, +1 Alliance, -3 Pirates, no 'busted' deed
    {
        const s = flight(304, 'acheron');
        addSmuggleJob(s, 4);
        const crBefore = s.save.player.credits;
        const p = spawnPatrol(s, 'alliance');
        assert.ok(s.beginPatrolInspection(p));
        const res = s.choosePatrolInspection('surrender-contraband');
        assert.equal(res.ok, true);
        assert.equal(s.save.player.credits, crBefore, 'Alliance charges 0 cr fine for Talon surrender');
        assert.equal(s.save.player.sealedCargo.length, 0);
        assert.equal(s.save.player.reputation.alliance, 1);
        assert.equal(s.save.player.reputation.pirates, -15);
        assert.equal(patrolReport(s.save), undefined);
    }
});

test('Independents negotiations: guild pass, discreet tariff with Syndicate rate, unmarked dark lane, and trade exchange', () => {
    // A. Guild membership lowers routine chance and grants free clean guild pass
    {
        const s = flight(401, 'spindle');
        const p = spawnPatrol(s, 'independents');
        const nonMemberChance = factionRoutineChance(s, p);
        s.save.player.guildMembers.merchant = true;
        const memberChance = factionRoutineChance(s, p);
        assert.ok(memberChance < nonMemberChance);

        assert.ok(s.beginPatrolInspection(p));
        const res = s.choosePatrolInspection('guild-pass');
        assert.equal(res.ok, true);
        assert.equal(s.save.player.credits, 5000);
        assert.equal(p.inspection, undefined);
    }

    // B. Discreet harbour tariff with Syndicate ties gets 25% discount and preserves smuggled crates
    {
        const s1 = flight(402, 'spindle');
        addSmuggleJob(s1, 2);
        const p1 = spawnPatrol(s1, 'independents');
        s1.beginPatrolInspection(p1);
        const fullFee = buildPatrolNegotiationOptions(s1, p1).find((o) => o.id === 'port-tariff').costCredits;

        const s2 = flight(402, 'spindle');
        addSmuggleJob(s2, 2);
        s2.save.world.underworld = { helix: SYNDICATE_DEN_FAVOR };
        const p2 = spawnPatrol(s2, 'independents');
        s2.beginPatrolInspection(p2);
        const discFee = buildPatrolNegotiationOptions(s2, p2).find((o) => o.id === 'port-tariff').costCredits;
        assert.equal(discFee, Math.round(fullFee * 0.75));
        assert.equal(s2.choosePatrolInspection('port-tariff').ok, true);
        assert.equal(s2.save.player.credits, 5000 - discFee);
        assert.equal(s2.save.player.sealedCargo.length, 1, 'smuggled crates kept');
        assert.equal(patrolReport(s2.save), undefined, 'no bust deed recorded');
    }

    // C. Unmarked dark lane fee lets a dark clean ship keep its transponder OFF
    {
        const s = flight(403, 'spindle');
        s.save.player.transponder = false;
        const p = spawnPatrol(s, 'independents', { identified: false });
        assert.ok(s.beginPatrolInspection(p));
        const res = s.choosePatrolInspection('port-tariff');
        assert.equal(res.ok, true);
        assert.equal(res.action, 'port-tariff-dark');
        assert.equal(s.save.player.transponder, false, 'transponder stays off after unmarked lane fee');
        assert.equal(s.save.player.credits, 5000 - 320);
    }

    // D. Clean trader shares manifest & lane report for +1 Independents (respects rep cooldown)
    {
        const s = flight(404, 'spindle');
        s.save.player.cargo.ore = 5;
        const indBefore = s.save.player.reputation.independents;
        const p = spawnPatrol(s, 'independents');
        assert.ok(s.beginPatrolInspection(p));
        assert.equal(s.choosePatrolInspection('trade-exchange').ok, true);
        assert.equal(s.save.player.reputation.independents, indBefore + 1);
    }
});

test('restrictions, combat cancellation, anti-exploit guards, and Chapter 1 relay integrity', () => {
    // A. Chapter 1 relayPatrol cannot be negotiated away and still logs Concord on scan
    {
        const s = flight(501, 'meridian');
        s.save.player.reputation.concord = 50;
        const p = spawnPatrol(s, 'concord');
        p.relayPatrol = true;
        assert.ok(s.beginPatrolInspection(p));
        assert.equal(canNegotiatePatrolInspection(s, p), false);
        assert.equal(s.openPatrolInspection(), false);
        assert.equal(s.choosePatrolInspection('credentials').ok, false);
        assert.equal(s.patrolReplyActive(), undefined, 'relay patrol does not expose negotiation chip');
        s.updatePatrolInspection(p, PATROL_INSPECTION_SCAN_SECONDS, true);
        assert.equal(s.save.story.ch1.loggedByConcord, true);
    }

    // B. Squad, Arena, Race, Docked, and helper/companion ships are excluded
    {
        const s = flight(502, 'helios-verge');
        const p = spawnPatrol(s, 'concord');
        for (const [label, setup, teardown] of [
            ['squad', () => { s.squad = {}; }, () => { s.squad = undefined; }],
            ['arena', () => { s.arena = {}; }, () => { s.arena = undefined; }],
            ['race', () => { s.activeRace = {}; }, () => { s.activeRace = undefined; }],
            ['raceReturn', () => { s.save.player.raceReturn = {}; }, () => { s.save.player.raceReturn = undefined; }],
            ['docked', () => { s.save.player.dockedAt = 'helix'; }, () => { s.save.player.dockedAt = undefined; }],
        ]) {
            setup();
            assert.equal(s.beginPatrolInspection(p), false, `${label} blocks inspection`);
            teardown();
        }
        for (const flag of ['fleetId', 'tutorialCompanion', 'crewPilot', 'arenaRunWingman', 'backup', 'regularShip', 'returningCaptain']) {
            const helper = spawnPatrol(s, 'independents');
            helper[flag] = true;
            assert.equal(s.beginPatrolInspection(helper), false, `${flag} cannot inspect`);
        }
    }

    // C. Combat silently cancels active inspection AND closes open negotiation panel with zero side effects
    {
        const s = flight(503, 'meridian');
        addSmuggleJob(s, 2);
        const repBefore = { ...s.save.player.reputation };
        const p = spawnPatrol(s, 'concord');
        assert.ok(s.beginPatrolInspection(p));
        assert.ok(s.openPatrolInspection());
        assert.ok(s.ui.adventure, 'negotiation panel opened');
        s.events.length = 0;
        s.sensors.length = 0;
        s.lines.length = 0;
        s.spawnShip('pirate', [0, 0, -200]);
        assert.equal(s.updateSearchAI(p, 1 / 60), false);
        assert.equal(p.inspection, undefined);
        assert.equal(s.ui.adventure, undefined, 'combat silently closes inspection panel');
        assert.equal(s.save.world.patrolNegotiation.active, null);
        assert.equal(s.save.player.sealedCargo.length, 1);
        assert.deepEqual(s.save.player.reputation, repBefore);
        assert.equal(s.events.length, 0);
        assert.equal(s.sensors.length, 0);
        assert.equal(s.lines.length, 0);
    }

    // D. Double-execution, insufficient credits, and timer preservation when opening/closing comms
    {
        const s = flight(504, 'spindle');
        s.save.player.credits = 50;
        const p = spawnPatrol(s, 'independents');
        assert.ok(s.beginPatrolInspection(p));
        const originalReplyUntil = p.inspection.replyUntil;
        assert.ok(s.openPatrolInspection());
        s.ui.closeAdventure();
        assert.equal(p.inspection.replyUntil, originalReplyUntil, 'closing comms never resets reply timer');
        assert.equal(s.choosePatrolInspection('port-tariff').reason, 'credits');
        assert.equal(s.save.player.credits, 50);

        s.save.player.credits = 500;
        assert.equal(s.choosePatrolInspection('port-tariff').ok, true);
        assert.equal(s.choosePatrolInspection('port-tariff').ok, false, 'double execution blocked');
    }

    // E. Post-clearance relief prevents immediate back-to-back routine stops by the same faction
    {
        const s = flight(505, 'meridian');
        const p1 = spawnPatrol(s, 'concord');
        assert.ok(s.beginPatrolInspection(p1));
        s.updatePatrolInspection(p1, PATROL_INSPECTION_SCAN_SECONDS, true);
        const p2 = spawnPatrol(s, 'concord');
        p2.routineInspectionRoll = 0.01;
        s.updateSearchAI(p2, 1 / 60);
        assert.equal(p2.inspection, undefined, 'relief cooldown suppresses immediate second routine stop');
    }
});

test('save/load round-trip preserves active inspection timers, faction, cooldowns, history, and sanitizes corrupt data', () => {
    const s = flight(601, 'acheron');
    s.save.player.reputation.concord = 35;
    s.save.player.reputation.alliance = 0;
    s.save.world.bountyKills = ['Vane', 'Kestrel'];
    const p = spawnPatrol(s, 'alliance', { name: 'FNS Borealis', temperament: 'timid' });
    assert.ok(s.beginPatrolInspection(p));
    s.updatePatrolInspection(p, 2.25, true);
    assert.equal(p.inspection.phase, 'scan');
    assert.ok(Math.abs(p.inspection.scanProgress - 2.25) < 1e-6);

    // Round-trip save through JSON + hydrateSave into a fresh flight session
    const serialized = JSON.parse(JSON.stringify(s.save));
    const hydrated = hydrateSave(serialized);
    const s2 = flight(601, 'acheron');
    s2.save = hydrated;
    const restored = s2.restorePatrolInspection();
    assert.ok(restored, 'active inspection restored on reload');
    assert.equal(restored.name, 'FNS Borealis');
    assert.equal(restored.faction, 'alliance');
    assert.equal(restored.inspection.phase, 'scan');
    assert.equal(restored.inspection.trigger, 'scrutiny');
    assert.equal(restored.inspection.scanDuration, 5.5);
    assert.ok(Math.abs(restored.inspection.scanProgress - 2.25) < 1e-6);
    assert.equal(restored.inspection.replyUntil, p.inspection.replyUntil);

    // Negotiating on the restored inspection works cleanly and persists outcome + cooldown
    const res = s2.choosePatrolInspection('share-intel');
    assert.equal(res.ok, true);
    const hydratedAfter = hydrateSave(JSON.parse(JSON.stringify(s2.save)));
    assert.equal(hydratedAfter.world.patrolNegotiation.active, null);
    assert.equal(hydratedAfter.world.patrolNegotiation.history.length, 1);
    assert.ok(hydratedAfter.world.patrolNegotiation.repCooldownUntil.alliance > s2.save.world.time);

    // Corrupt payloads sanitize safely
    const sanitized = normalizePatrolNegotiation({
        repCooldownUntil: { concord: -5, alliance: 'bad', independents: 500 },
        history: [null, { faction: 'fake', action: 'x', at: 10 }, { faction: 'concord', action: 'ok', at: 50, summaryDe: 'DE', summaryEn: 'EN' }],
        active: { faction: 'bad', systemId: 'nope' },
    }, 100);
    assert.deepEqual(sanitized.repCooldownUntil, { independents: 500 });
    assert.equal(sanitized.history.length, 1);
    assert.equal(sanitized.active, null);
});

test('the reply chip opens a short conversation with no predicted outcomes in either language', () => {
    const prevLang = getLanguage();
    try {
        for (const lang of ['de', 'en']) {
            setLanguage(lang);
            for (const [faction, systemId] of [['concord', 'meridian'], ['alliance', 'acheron'], ['independents', 'spindle']]) {
                const s = flight(701, systemId);
                addSmuggleJob(s, 2);
                s.save.player.guildMembers.merchant = true;
                s.save.player.cargo.medicine = 2;
                s.save.world.bountyKills = ['A', 'B'];
                const p = spawnPatrol(s, faction);
                assert.ok(s.beginPatrolInspection(p));

                // HUD chip exposes live inspection reply without breaking greeting priority
                const chip = s.patrolReplyActive();
                assert.ok(chip && chip.inspection === true && chip.faction === faction);
                const opened = s.patrolReply();
                assert.ok(opened && opened.script);
                const main = opened.script.nodes.main;
                assert.equal(main.silent, true, 'comms negotiation node must be silent (no unvoiced speech)');
                assert.equal(main.mission.rows.length,2);
                assert.equal(main.mission.kicker,lang==='de'?'MEIN SCHIFF':'MY SHIP');
                assert.match(main.mission.rows[0].value,lang==='de'?/unangemeldet/:/undeclared/);
                checkConversation(opened);
                assert.ok(buildPatrolInspectionScript(s, p));
            }
        }
    } finally {
        setLanguage(prevLang);
    }
});

function reloaded(s) {
    const other=flight();
    other.save=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    other.prepareCapitalSections=()=>{};
    return other;
}

test('reloading a capital or its escort binds to the same restored patrol exactly once',()=>{
    for(const [variant,faction,system] of [['picket','concord','meridian'],['siege','alliance','acheron'],['skidbladnir','alliance','acheron']]) {
        for(const member of ['leader','escort']){
            const s=flight(9,system);
            s.prepareCapitalSections=()=>{};
            const leader=s.spawnShip('patrol',[0,0,-300],undefined,undefined,undefined,{faction,patrolCapital:variant});
            const officer=member==='leader'?leader:s.ships.find(h=>h.convoyLeader===leader);
            if(!officer && variant==='skidbladnir' && member==='escort')continue;
            assert.ok(officer,variant+member);
            s.save.player.transponder=false;
            s.updateSearchAI(officer,1/60);
            assert.ok(officer.inspection);
            checkpointFrigateEncounter(s);
            const q=reloaded(s);
            assert.ok(restoreFrigateEncounter(q,5000));
            const total=q.ships.length;
            const restored=q.restorePatrolInspection();
            assert.ok(restored,variant+member);
            assert.equal(restored.id,officer.id);
            assert.equal(restored.maxHull,officer.maxHull);
            assert.equal(restored.variant,officer.variant);
            assert.equal(q.ships.length,total);
            assert.equal(q.restorePatrolInspection(),null);
            assert.equal(q.ships.length,total);
            assert.equal(q.playerInspectionPatrol(),restored);
        }
    }
});

test('missing patrol groups, docking, expiry and lost traffic never invent a new refusal',()=>{
    const s=flight(9,'meridian'),officer=spawnPatrol(s);
    assert.ok(s.beginPatrolInspection(officer));
    const data=s.save.world.patrolNegotiation;
    data.active.groupMember=true;
    const q=reloaded(s);
    assert.equal(q.restorePatrolInspection(),null);
    assert.equal(q.ships.length,0);
    data.active.groupMember=false;
    s.save.player.dockedAt='helix';
    assert.equal(reloaded(s).save.world.patrolNegotiation.active,null);
    delete s.save.player.dockedAt;
    s.save.world.time+=11;
    assert.equal(reloaded(s).restorePatrolInspection(),null);
    s.save.world.time-=11;
    data.active.hullId='picket';
    assert.equal(reloaded(s).restorePatrolInspection(),null);
    s.ships.length=0;
    checkpointPatrolInspection(s);
    assert.equal(data.active,null);
});

test('paying for dark passage keeps the next warden from opening a second hail',()=>{
    const s=flight(8,'spindle');
    s.save.player.transponder=false;
    const h=spawnPatrol(s,'independents');
    s.updateSearchAI(h,1/60);
    assert.equal(s.choosePatrolInspection('port-tariff').ok,true);
    assert.equal(s.save.player.transponder,false);
    const next=spawnPatrol(s,'independents');
    s.updateSearchAI(next,1/60);
    assert.equal(next.inspection,undefined);
    s.save.world.time=s.save.world.patrolNegotiation.clearUntil.independents+1;
    s.updateSearchAI(next,1/60);
    assert.ok(next.inspection);
});

test('an interrupted hail reopens on sight, and cannot be rerolled by a different spawn order',()=>{
    const s=flight(68,'pale-ring');
    for(let i=0;i<4;i++)spawnPatrol(s,'independents');
    const h=spawnPatrol(s,'concord',{temperament:'flamboyant'});
    h.hull=24;h.shield=11;
    s.save.player.transponder=false;
    s.save.player.throttle=1;
    assert.ok(s.beginPatrolInspection(h));
    s.updatePatrolInspection(h,1/60,false);
    assert.equal(canNegotiatePatrolInspection(s,h),false);
    s.updatePatrolInspection(h,1/60,true);
    assert.ok(canNegotiatePatrolInspection(s,h));
    const q=reloaded(s),same=q.restorePatrolInspection();
    assert.equal(same.hull,24);
    assert.equal(same.shield,11);
    assert.notEqual(h.id,same.id);
    assert.equal(h.inspection.drawId,same.inspection.drawId);
    assert.deepEqual(assessConcordBribe(s,h),assessConcordBribe(q,same));
    assert.ok(q.choosePatrolInspection('comply').ok);
    assert.equal(q.save.player.throttle,0);
    assert.ok(q.save.player.transponder);
});

test('the League checks sealed cargo even if the pilot offers a cheap crate or flight data',()=>{
    const s=flight(55,'acheron');
    s.save.player.cargo={food:5};
    s.save.world.bountyKills=['A','B'];
    addSmuggleJob(s,6);
    const h=spawnPatrol(s,'alliance');
    s.beginPatrolInspection(h);
    for(const option of ['share-intel','supply-levy']){
        assert.equal(s.choosePatrolInspection(option).ok,false);
        assert.equal(s.save.player.cargo.food,5);
    }
    assert.ok(s.save.player.sealedCargo.length);
    const q=flight(55,'acheron');
    q.save.player.cargo={medicine:1};q.save.player.transponder=false;
    q.beginPatrolInspection(spawnPatrol(q,'alliance'));
    assert.ok(q.choosePatrolInspection('supply-levy').ok);
    assert.ok(q.save.player.transponder);
});

function checkConversation({script,briefing}) {
    const reachable = new Set();
    function check(id) {
        const node=script.nodes[id];
        assert.ok(node.text.length>5 && !node.text.includes('{'),node.text);
        assert.ok(node.choices.length>=2 && node.choices.length<=3,id+': '+node.choices.length);
        for(const c of node.choices){
            assert.ok(c.label.length>=4 && !c.label.includes('{'),c.label);
            assert.doesNotMatch(c.label,/([−+-]\d|%|standing|los[et] the job|Ruf\b|Kontrollen|Auftrag verloren|noch \d+ s)/i);
            assert.ok(!('detail' in c || 'warning' in c || 'primary' in c));
            if(c.next) {
                assert.equal(id,'main','two turns at most');
                assert.ok(c.next!=='main' && script.nodes[c.next]);
                check(c.next);
            } else {
                assert.ok(briefing.options.some(o=>o.id===c.patrolChoice && o.affordable),c.patrolChoice);
                reachable.add(c.patrolChoice);
            }
        }
    }
    check('main');
    for (const o of briefing.options)
        if(o.affordable)assert.ok(reachable.has(o.id),o.id);
}

test('the patrol only makes offers that fit the actual flight, and quotes payment in conversation',()=>{
    const before=getLanguage();
    try {
        for(const lang of ['en','de']){
            setLanguage(lang);
            for(const faction of ['concord','alliance','independents','pirates']){
                for(const cargo of ['none','arms','medicine','sealed']){
                    for(const dark of [true,false]){
                        const s=flight(125,'acheron'), player=s.save.player;
                        player.transponder=!dark;
                        const ship=spawnPatrol(s,faction);
                        assert.ok(s.beginPatrolInspection(ship));
                        if(cargo==='sealed')addSmuggleJob(s);
                        else if(cargo!=='none')player.cargo[cargo]=3;
                        for(const high of [false,true]){
                            player.reputation[faction]=high?40:0;
                            player.guildMembers.merchant=high;
                            s.save.world.bountyKills=high?['A','B']:[];
                            for(const funds of [0,5000]){
                                player.credits=funds;
                                const built=buildPatrolInspectionScript(s,ship);
                                checkConversation(built);
                                const {main,queue,help,declare}=built.script.nodes;
                                assert.doesNotMatch(main.text,/\bcr\b|%|[−+]\d/);
                                if(!funds)assert.doesNotMatch(JSON.stringify(built.script.nodes),/\d+ cr\b/);
                                if(funds && faction==='independents' && dark && cargo==='none')assert.match(queue.text,/320/);
                                if(faction==='alliance' && cargo==='medicine')assert.match(help.choices[0].label,/Medi-?gel/i);
                                if(faction==='concord' && cargo==='sealed' && funds && !dark)assert.match(declare.text,/272/);
                            }
                        }
                    }
                }
            }
        }
    } finally {setLanguage(before);}
});

test('only the final receipt counts the smuggling jobs actually lost',()=>{
    const s=flight(566,'meridian');
    const before=s.save.player.reputation.pirates;
    addSmuggleJob(s,3);
    const second=addSmuggleJob(s,1);
    second.id=s.save.player.sealedCargo[1].missionId='test-second-run';
    const ship=spawnPatrol(s,'concord');
    assert.ok(s.beginPatrolInspection(ship));
    checkConversation(buildPatrolInspectionScript(s,ship));
    const receipt=s.choosePatrolInspection('surrender-contraband');
    assert.equal(s.save.player.reputation.pirates,before-6);
    assert.match(receipt.summaryEn,/2 jobs lost · −6 Pirates/);
    assert.match(receipt.summaryDe,/2 Aufträge verloren · −6 Piraten/);
});


function signedRun(faction='concord',commodity='arms',id='dark-freight'){
    const s=flight(405,'meridian');
    const job=addSmuggleJob(s);
    job.id=id;
    job.commodity=commodity;
    Object.assign(s.save.player.sealedCargo[0],{missionId:id,commodity});
    s.save.player.reputation[faction]=40;
    const officer=spawnPatrol(s,faction,{name:'Open Vigil'});
    assert.ok(s.beginPatrolInspection(officer));
    assert.ok(s.choosePatrolInspection({concord:'credentials',alliance:'league-charter',independents:'guild-pass'}[faction]).ok);
    assert.equal(s.save.player.reputation[faction],40);
    assert.equal(s.save.world.patrolNegotiation.promises[faction].stage,'signed');
    return s;
}

test('reopening or reloading a hail keeps the officer’s last question and cannot switch stories',()=>{
    const s=flight(405,'meridian');
    addSmuggleJob(s);
    s.save.player.reputation.concord=40;
    const h=spawnPatrol(s,'concord');
    assert.ok(s.beginPatrolInspection(h));
    const {script}=s.openPatrolInspection();
    assert.equal(s.continuePatrolInspection('other','vouch'),false);
    assert.equal(s.continuePatrolInspection(script.patrolInspectionId,'help'),false);
    assert.ok(s.continuePatrolInspection(script.patrolInspectionId,'vouch'));
    s.ui.closeAdventure();
    assert.equal(s.openPatrolInspection().script.start,'vouch');
    assert.equal(s.continuePatrolInspection(script.patrolInspectionId,'declare'),false);
    const fresh=reloaded(s);
    assert.ok(fresh.restorePatrolInspection());
    assert.equal(fresh.openPatrolInspection().script.start,'vouch');
    assert.equal(fresh.save.player.credits,5000);
    assert.equal(fresh.save.world.patrolNegotiation.history.length,0);
    assert.ok(fresh.choosePatrolInspection('credentials').ok);
    assert.equal(fresh.save.world.patrolNegotiation.promises.concord.officer,h.name);
});

test('a later discovery follows the officer who signed and a statement changes standing only once',()=>{
    const before=getLanguage();
    try{
        for(const [faction,cost] of [['concord',6],['alliance',3],['independents',4]]){
            const s=reloaded(signedRun(faction));
            const officer=s.save.world.patrolNegotiation.promises[faction].officer;
            const another=spawnPatrol(s,faction);
            assert.ok(s.beginPatrolInspection(another));
            assert.ok(s.openPatrolInspection().script.nodes.main.text.includes(officer));
            s.clearPatrolInspection(another);
            const {save}=s;
            save.player.dockedAt='rook';
            assert.ok(!patrolCorrespondence(save,faction));
            assert.equal(completeMissionsAtDock(save,'rook').length,1);
            const q=reloaded(s).save;
            const rep=q.player.reputation[faction];
            for(const lang of ['en','de']){
                setLanguage(lang);
                const letter=portWire(q,'rook').lead;
                assert.equal(letter.action,'statement');
                assert.equal(letter.from,officer);
                assert.match(letter.body,lang==='de'?/Gewehre/:/rifles/);
                const dialog=patrolCorrespondence(q,faction);
                assert.equal(dialog.person.name,officer);
                assert.equal(dialog.script.nodes.main.choices.length,2);
                assert.deepEqual(dialog.script.nodes.main.choices.map(c=>c.statement),['owned','refused']);
            }
            assert.ok(!answerPatrolLetter(q,faction,'maybe'));
            assert.ok(answerPatrolLetter(q,faction,'owned'));
            assert.equal(q.player.reputation[faction],rep-cost);
            assert.ok(!answerPatrolLetter(q,faction,'owned'));
            assert.equal(q.player.reputation[faction],rep-cost);
            assert.ok(!patrolCorrespondence(q,faction));
            const loaded=hydrateSave(JSON.parse(JSON.stringify(q)));
            assert.equal(loaded.world.patrolNegotiation.promises[faction].stage,'owned');
            loaded.world.time+=90;
            assert.ok(portWire(loaded,'rook').notes.some(n=>n.from===officer && /Unterschrift|Chefin/.test(n.body)));
        }
    }finally{setLanguage(before);}
});

test('a second inspection, a clinic delivery and an abandoned shipment leave different evidence',()=>{
    const s=signedRun();
    const inspector=spawnPatrol(s,'alliance');
    s.beginPatrolInspection(inspector);
    s.updatePatrolInspection(inspector,8,true);
    const p=s.save.world.patrolNegotiation.promises.concord;
    assert.equal(p.stage,'question');
    assert.equal(p.rifles,false);
    assert.equal(answerPatrolLetter(s.save,'concord','refused'),false);
    s.save.player.dockedAt='rook';
    assert.ok(answerPatrolLetter(s.save,'concord','refused'));
    const next=reloaded(s);
    next.save.player.dockedAt=undefined;
    next.save.world.time+=700;
    const newOfficer=spawnPatrol(next,'concord');
    next.beginPatrolInspection(newOfficer);
    assert.ok(!buildPatrolNegotiationOptions(next,newOfficer).some(o=>o.id==='credentials'));
    next.updatePatrolInspection(newOfficer,8,true);
    assert.ok(!next.save.world.patrolNegotiation.promises.concord);
    const {save}=signedRun('concord','medicine','cinder-crown-3');
    save.player.dockedAt='blackglass';
    save.activeMissions[0].destination='blackglass';
    completeMissionsAtDock(save,'blackglass');
    assert.equal(save.world.patrolNegotiation.promises.concord.stage,'clinic');
    assert.match(portWire(save,'blackglass').lead.body,/nurse|Pflegerin/);
    assert.equal(patrolCorrespondence(save,'concord'),undefined);
    const q=signedRun();
    assert.ok(discardMission(q.save,'dark-freight').ok);
    assert.equal(q.save.world.patrolNegotiation.promises.concord,undefined);
    const trade=signedRun('concord','electronics');
    completeMissionsAtDock(trade.save,'rook');
    assert.equal(trade.save.world.patrolNegotiation.promises.concord,undefined);
});


test('unmarked delivery leaves no link to the officer and the Redwake rescue only vouches for the clinic shipment',()=>{
    const unmarked=signedRun();
    unmarked.save.player.transponder=false;
    completeMissionsAtDock(unmarked.save,'rook');
    assert.equal(unmarked.save.world.patrolNegotiation.promises.concord,undefined);
    const s=flight(377,'meridian'), job=addSmuggleJob(s);
    job.id='cinder-crown-3';
    job.destination='blackglass';
    job.commodity='medicine';
    Object.assign(s.save.player.sealedCargo[0],{missionId:job.id,commodity:job.commodity});
    const officer=spawnPatrol(s,'concord');
    assert.ok(s.beginPatrolInspection(officer));
    assert.equal(s.choosePatrolInspection('clinic-pass').ok,false);
    s.save.world.sideStories={leads:{rescue:true}};
    const built=s.openPatrolInspection();
    checkConversation(built);
    assert.ok(built.script.nodes.main.choices.some(c=>c.next==='clinic'));
    s.save.player.sealedCargo.push({missionId:'something-else',smuggled:true,commodity:'arms',units:3});
    assert.equal(s.choosePatrolInspection('clinic-pass').ok,false);
    s.save.player.sealedCargo.pop();
    assert.ok(s.continuePatrolInspection(built.script.patrolInspectionId,'clinic'));
    assert.equal(s.choosePatrolInspection('bribe').ok,false);
    assert.ok(s.choosePatrolInspection('clinic-pass').ok);
    assert.equal(s.save.world.patrolNegotiation.promises.concord.stage,'signed');
    completeMissionsAtDock(s.save,job.destination);
    assert.equal(s.save.world.patrolNegotiation.promises.concord.stage,'clinic');
});

test('the same remark can precede either answer to a bribe, and a deal never calls a clean scan',()=>{
    const initial=getLanguage();
    try{
        for(const lang of ['en','de']){
            setLanguage(lang);
            const attempt=seed=>{
                const s=flight(seed,'pale-ring');
                s.save.player.reputation.concord=0;
                addSmuggleJob(s);
                const ship=spawnPatrol(s,'concord',{temperament:'flamboyant'});
                assert.ok(s.beginPatrolInspection(ship));
                const {script}=s.openPatrolInspection();
                const question=script.nodes.declare;
                assert.ok(question.choices.some(c=>c.patrolChoice==='bribe'));
                assert.ok(s.continuePatrolInspection(script.patrolInspectionId,'declare'));
                s.sayPilotLine=()=>assert.fail('an offer is not a cargo scan');
                const result=s.choosePatrolInspection('bribe');
                assert.ok(result.ok && result.reply);
                assert.doesNotMatch(result.reply,/[−+\-]\d|standing|Ruf\b|credits|Piraten|Pirates/);
                return {question,action:result.action,reply:result.reply};
            };
            const outcomes=Array.from({length:16},(_,i)=>attempt(i+1));
            const accepted=outcomes.find(r=>r.action==='bribe-accepted'),rejected=outcomes.find(r=>r.action==='bribe-rejected');
            assert.ok(accepted && rejected,'same circumstances must allow both outcomes');
            assert.deepEqual(accepted.question,rejected.question);
            assert.equal(accepted.action,'bribe-accepted');
            assert.equal(rejected.action,'bribe-rejected');
            assert.notEqual(accepted.reply,rejected.reply);
            assert.match(rejected.reply,lang==='de'?/Behalten Sie/:/Keep your money/);
        }
    }finally{setLanguage(initial)}
});

test('an attempted payoff has one roll per hail, including across reloads, on both sides of the border', () => {
    const totals = {};
    for (const system of ['meridian','pale-ring']) {
        const s = flight(975,system);
        addSmuggleJob(s);
        const p = spawnPatrol(s,'concord',{temperament:'steady'});
        const outcomes = new Set();
        let accepted = 0;
        for (let i=0; i<128; ++i) {
            s.save.world.time += 120;
            assert.ok(s.beginPatrolInspection(p));
            const initial = assessConcordBribe(s,p);
            if (initial.accepted) accepted++;
            if (!outcomes.has(initial.accepted)) {
                outcomes.add(initial.accepted);
                const opened=s.openPatrolInspection();
                assert.ok(s.continuePatrolInspection(opened.script.patrolInspectionId,'declare'));
                s.ui.closeAdventure();
                s.openPatrolInspection();
                const q = reloaded(s);
                q.entityCounter=43;
                const again = q.restorePatrolInspection();
                assert.ok(again && again.id !== p.id);
                assert.deepEqual(assessConcordBribe(q,again),initial);
                const result=q.choosePatrolInspection('bribe');
                assert.equal(result.outcome,initial.accepted?'cleared':'hostile');
                assert.equal(q.save.player.credits,5000-(initial.accepted?initial.cost:0));
                assert.equal(q.choosePatrolInspection('bribe').ok,false);
                assert.equal(q.save.player.sealedCargo.length,1);
                assert.equal(q.save.world.patrolNegotiation.history.length,1);
            }
            s.clearPatrolInspection(p,0);
        }
        assert.equal(outcomes.size,2,system);
        totals[system] = accepted;
    }
    assert.ok(totals['pale-ring'] > totals.meridian, JSON.stringify(totals));
});

test('rejecting a bribe mid-scan calls only nearby local patrols and never finishes the scan',()=>{
    const s = flight(7,'meridian');
    const player=s.save.player;
    player.reputation.concord=36;
    addSmuggleJob(s);
    const officer=spawnPatrol(s);
    const help=spawnPatrol(s,'concord',{position:[600,0,0]});
    const excluded = [
        spawnPatrol(s,'alliance'),
        spawnPatrol(s,'concord',{position:[2400,0,0]}),
        ...[{crewPilot:true},{relayPatrol:true},{fleetId:'patrol'},{hull:0},{derelict:true},
            {surrendered:true},{poweredDown:true},{regularShip:true},{standingDown:true},
            {convoyLeader:{role:'trader'}},{distressEventId:'rescue'},{storyRole:'witness'},
            {storyPersonId:'paul'},{missionId:'prisoner'}, {recognizesPlayer:true}].map(
                props=>Object.assign(spawnPatrol(s),props))
    ];
    s.shipTracksPlayer = h => h===officer;
    for (const ship of excluded.filter(h=>h.missionId || h.storyRole || h.storyPersonId || h.distressEventId || h.convoyLeader))
        assert.ok(!s.beginPatrolInspection(ship), 'mission and civilian escorts cannot initiate customs stops');
    assert.ok(s.beginPatrolInspection(officer));
    s.updatePatrolInspection(officer,3.8,true);
    assert.equal(officer.inspection.phase,'scan');
    const result = s.choosePatrolInspection('bribe');
    assert.equal(result.action,'bribe-rejected');
    assert.equal(result.outcome,'hostile');
    assert.ok(excluded.every(h=>!h.hostile && h.targetId!=='player'));
    assert.equal(s.playerInspectionPatrol(),undefined);
    assert.equal(s.save.world.patrolNegotiation.active,null);
    assert.equal(s.save.world.patrolNegotiation.response.length,2);
    for(const h of [officer,help]) {
        assert.equal(h.hostile,true);
        assert.equal(h.targetId,'player');
        assert.equal(s.shipRelation(h),'hostile');
        assert.equal(h.inspection,undefined);
    }
    assert.ok(s.resolveShipTarget(officer));
    assert.equal(s.resolveShipTarget(help),undefined,'a radio call alone cannot aim a gun');
    player.position[2]=30;
    s.updateSearchAI(help,1/60);
    assert.equal(help.search.kind,'hostile');
    assert.deepEqual(help.search.anchor,[0,0,0]);
    s.shipTracksPlayer=()=>true;
    s.updateSearchAI(help,1/60);
    assert.ok(s.resolveShipTarget(help));
    assert.equal(s.updatePatrolInspection(officer,10,true),false);
    assert.equal(player.credits,5000);
    assert.equal(player.reputation.concord,30);
    assert.equal(player.sealedCargo.length,1);
    assert.equal(s.save.activeMissions.length,1);
    assert.equal(s.save.world.patrolNegotiation.history.length,1);
    officer.shield=0;
    officer.hull=35;
    checkpointPatrolInspection(s);
    const q=reloaded(s);
    assert.equal(q.restorePatrolInspection(),null);
    assert.equal(q.ships.length,2);
    assert.ok(q.ships.every(h=>h.hostile && h.targetId==='player' && !h.inspection));
    const survivor=q.ships.find(h=>h.name===officer.name);
    assert.equal(survivor.hull,35);
    assert.equal(survivor.shield,0);
    survivor.hull=0;
    checkpointPatrolInspection(q);
    assert.equal(q.save.world.patrolNegotiation.response.length,1);
    q.save.player.dockedAt='helix';
    checkpointPatrolInspection(q);
    assert.ok(!q.save.world.patrolNegotiation.response);
});

test('a direct refusal is final, a late stop can still comply, and a paid clearance survives the same alert',()=>{
    for (const faction of ['concord','alliance','independents','pirates']) {
        const s=flight();
        const p=spawnPatrol(s,faction);
        addSmuggleJob(s);
        assert.ok(s.beginPatrolInspection(p));
        s.updatePatrolInspection(p,2,true);
        assert.equal(s.choosePatrolInspection('refuse').outcome,'hostile',faction);
        assert.ok(p.hostile && !p.inspection && s.resolveShipTarget(p));
        assert.equal(s.save.player.sealedCargo.length,1);
        assert.equal(s.save.player.credits,5000);
        assert.equal(s.choosePatrolInspection('comply').ok,false);

        const q=flight();
        const far=spawnPatrol(q,faction,{position:[0,0,-500]});
        assert.ok(q.beginPatrolInspection(far));
        for (let k=0;k<14;k++) {
            q.save.world.time++;
            q.updatePatrolInspection(far,1,true);
        }
        assert.equal(far.inspection.refusalLogged,false);
        q.save.player.throttle=1;
        q.save.world.time=far.inspection.replyUntil+.1;
        q.updatePatrolInspection(far,1,true);
        assert.ok(far.inspection.refusalLogged && !far.hostile);
        q.save.player.throttle=0;
        far.position[2]=-140;
        q.updatePatrolInspection(far,10,true);
        assert.ok(!far.inspection && !far.hostile);
        assert.equal(q.resolveShipTarget(far),undefined);
        assert.equal(q.save.world.patrolNegotiation.history.at(-1).action,'scan-clear');
    }
    const s=flight(5,'meridian');
    s.raiseLocalSecurityAlert(120);
    const p=spawnPatrol(s,'concord',{temperament:'flamboyant'});
    s.updateSearchAI(p,1/60);
    assert.equal(s.choosePatrolInspection('bribe').action,'bribe-accepted');
    const other=spawnPatrol(s);
    s.updateSearchAI(other,1/60);
    assert.equal(other.inspection,undefined);
    s.raiseLocalSecurityAlert(90);
    s.updateSearchAI(other,1/60);
    assert.ok(other.inspection);
});

test('an unidentified ship can be attacked locally without a permanent crime report',()=>{
    for(const action of ['bribe','refuse']){
        const s=flight(7,'meridian');
        s.save.player.transponder=false;
        const rep = {...s.save.player.reputation};
        const officer=spawnPatrol(s);
        assert.ok(s.beginPatrolInspection(officer));
        assert.equal(s.choosePatrolInspection(action).outcome,'hostile');
        assert.ok(s.localSecurityAlertActive() && officer.hostile && !officer.playerIdentified);
        assert.deepEqual(s.save.player.reputation,rep);
        assert.ok(!patrolReport(s.save));
        assert.ok(!s.save.world.patrolNegotiation.auditUntil.concord);
    }
});

test('every negotiated clearance closes the hail, settles once, and leaves both patrols neutral',()=>{
    for(const [faction,actions] of [
        ['concord',['credentials','pay-duty','transponder-waiver','surrender-contraband','clinic-pass']],
        ['alliance',['supply-levy','share-intel','league-charter','transit-levy','surrender-contraband']],
        ['independents',['guild-pass','port-tariff','trade-exchange']],
        ['pirates',['syndicate-pass','tribute']]
    ]) for(const id of actions) {
        const s=flight(), player=s.save.player;
        player.transponder=false;
        if (['league-charter','credentials','syndicate-pass'].includes(id)) player.reputation[faction]=40;
        if (id==='guild-pass') player.guildMembers.merchant=true;
        if (id==='pay-duty') player.cargo.arms=2;
        if (id==='supply-levy' || id==='trade-exchange') player.cargo.food=2;
        if (id==='share-intel') s.save.world.bountyKills=['A','B'];
        if (id==='surrender-contraband' || id==='guild-pass') addSmuggleJob(s);
        if (id==='clinic-pass') {
            s.save.world.sideStories={leads:{rescue:true}};
            const job=addSmuggleJob(s);
            job.id='cinder-crown-3';
            job.commodity='medicine';
            job.destination='blackglass';
            Object.assign(player.sealedCargo[0],{missionId:job.id,commodity:job.commodity});
        }
        const officer=spawnPatrol(s,faction);
        const wing=spawnPatrol(s,faction,{position:[-200,0,20]});
        assert.ok(s.beginPatrolInspection(officer));
        const built=buildPatrolInspectionScript(s,officer);
        const offered=built.briefing.options.find(o=>o.id===id);
        assert.ok(offered?.affordable,id);
        const route=built.script.nodes.main.choices.find(c=>c.patrolChoice===id ||
            c.next && built.script.nodes[c.next].choices.some(a=>a.patrolChoice===id));
        assert.ok(route,id);
        if(route.next) assert.ok(s.continuePatrolInspection(built.briefing.id,route.next),id);
        const answer=s.choosePatrolInspection(id);
        assert.equal(answer.outcome,'cleared',id);
        assert.ok(answer.reply,id);
        assert.equal(s.choosePatrolInspection(id).ok,false,id);
        assert.equal(player.credits,5000-(offered.costCredits??0),id);
        assert.equal(player.transponder,!['port-tariff','syndicate-pass','tribute'].includes(id),id);
        if(id==='supply-levy') assert.equal(player.cargo.food,1);
        if(id==='surrender-contraband') assert.equal(player.sealedCargo.length,0);
        if(id==='clinic-pass'||id==='guild-pass') assert.equal(player.sealedCargo.length,1);
        for(const h of [officer,wing]){
            s.updateSearchAI(h,1/60);
            assert.ok(!h.inspection && !h.hostile && !s.resolveShipTarget(h),id);
        }
        assert.equal(s.save.world.patrolNegotiation.history.length,1,id);
    }
});


test('private payments cost money but only identified pilots lose standing, even after going dark',()=>{
    for(const identified of [false,true])for(const action of ['bribe','port-tariff']){
        const faction=action==='bribe'?'concord':'independents';
        const s=flight(211,faction==='concord'?'pale-ring':'spindle'), player=s.save.player;
        player.transponder=false;
        addSmuggleJob(s);
        const officer=spawnPatrol(s,faction,{identified,temperament:'flamboyant'});
        const original={...player.reputation};
        assert.ok(s.beginPatrolInspection(officer));
        // A willing officer. The separate seed panel covers the actual draws.
        if(action==='bribe')officer.inspection.bribeAccepted=true;
        const quoted=buildPatrolNegotiationOptions(s,officer).find(o=>o.id===action).costCredits;
        const paid=s.choosePatrolInspection(action);
        assert.equal(paid.outcome,'cleared');
        assert.equal(player.credits,5000-quoted);
        assert.equal(player.transponder,false);
        assert.equal(player.sealedCargo.length,1);
        assert.equal(officer.hostile,false);
        assert.equal(patrolReport(s.save),undefined);
        if(identified)assert.equal(player.reputation.concord,original.concord-(action==='bribe'?2:1));
        else {
            assert.deepEqual(player.reputation,original);
            assert.doesNotMatch(paid.summaryEn+paid.summaryDe,/Concord|Independents|Unabhängige/);
        }
    }
});

test('a customs fight stays with the patrol formation across a combat save',()=>{
    for(const [variant,faction,system] of [['picket','concord','meridian'],['siege','alliance','acheron'],['skidbladnir','alliance','acheron']]) {
        const s=flight(9,system);
        s.prepareCapitalSections=()=>{};
        const leader=s.spawnShip('patrol',[0,0,-300],undefined,undefined,undefined,{faction,patrolCapital:variant});
        const formation=s.ships.filter(h=>h===leader||h.convoyLeader===leader);
        const officer=formation.find(h=>h!==leader)??leader;
        assert.ok(s.beginPatrolInspection(officer),variant);
        assert.equal(s.choosePatrolInspection('refuse').outcome,'hostile');
        assert.ok(formation.every(h=>h.hostile && h.targetId==='player'),variant);
        checkpointFrigateEncounter(s);
        checkpointPatrolInspection(s);
        const after=reloaded(s);
        assert.ok(restoreFrigateEncounter(after,5000));
        assert.equal(after.restorePatrolInspection(),null);
        for(const h of formation){
            const peers=after.ships.filter(p=>p.id===h.id);
            assert.equal(peers.length,1);
            const restored=peers[0];
            assert.ok(restored.hostile && !restored.inspection && restored.targetId==='player',h.name);
            assert.ok(after.resolveShipTarget(restored),h.name);
        }
    }
});
