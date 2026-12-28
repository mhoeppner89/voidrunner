import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../../vendor/three.module.min.js';
import { session } from '../helpers/session.mjs';
import { LOCATIONS, hyperdriveArrivalRadius } from '../../src/game/data.js';
import { BAR_MESSAGES } from '../../src/game/localContracts.js';
import { createNewSave, hydrateSave } from '../../src/game/save.js';
import { getTutorialQuest, skipTutorialCampaign } from '../../src/game/tutorialCampaign.js';
import { GameUI } from '../../src/game/ui.js';
import { setLanguage } from '../../src/game/i18n.js';
import {
    acceptMission, barMessagesAt, changeClaimTerms, completeMissionsAtDock, failExpiredMissions,
    generateMissionOffers, hearBarMessage, joinGuild, missionTargetId, refreshMissionOffers, warrantReward,
} from '../../src/game/missions.js';

const reload = save => hydrateSave(JSON.parse(JSON.stringify(save)));
const posted = (save, port, id) => save.world.offers[port].find(m => m.id === id);

test('Paul leads free pilots to the ledger once, never during the family search', () => {
    setLanguage('en');
    for (const skip of [true, false]) {
        const save = createNewSave(42, {tutorial:true});
        const quest = getTutorialQuest(save);
        for (const step of ['meet-family', 'earn-standing', 'rin-cairn']) {
            quest.stepId = step;
            quest.flags.openWorld = step !== 'meet-family';
            refreshMissionOffers(save, true);
            assert.deepEqual(barMessagesAt(save, 'rook'), []);
            assert.ok(!posted(save, 'rook', 'paul-tag-1'));
            assert.ok(!save.world.offers.rook.some(m => m.id.includes('-field-')));
        }
        if (skip) skipTutorialCampaign(save);
        else { quest.stepId = 'complete'; quest.completedAt = 123; }
        save.world.localContractOffersDirty = true;
        refreshMissionOffers(save);
        const lead = posted(save, 'rook', 'paul-tag-1');
        assert.equal(lead.destination, 'cairn');
        assert.match(lead.briefing, /Merrit Voss/);
        assert.ok(acceptMission(save, 'rook', lead.id).ok);
        completeMissionsAtDock(save, 'cairn');
        refreshMissionOffers(save);
        const receipt = save.world.missionSettlements[0];
        assert.match(GameUI.contractNote(save, receipt), /Merrit Voss.*RACE DESK/);
        assert.ok(acceptMission(save, 'cairn', 'mourning-ledger-1').ok);
        assert.doesNotMatch(GameUI.contractNote(save, receipt), /Merrit Voss/);
        assert.ok(!posted(save, 'rook', lead.id));
    }
});

test('each bar recording leads to a persistent two-leg job, with retry and a single final payment', () => {
    for (const first of BAR_MESSAGES.values()) {
        if (first.stageIndex !== 1) continue;
        let save = createNewSave(171);
        assert.ok(!hearBarMessage(save, first.destination, first.id));
        if (first.personal) assert.ok(!posted(save, first.origin, first.id));
        assert.equal(hearBarMessage(save, first.origin, first.id), first);
        save = reload(save);
        const initial = posted(save, first.origin, first.id);
        assert.ok(acceptMission(save, first.origin, initial.id).ok);
        save = reload(save);
        assert.ok(!posted(save, first.origin, initial.id));
        assert.ok(!barMessagesAt(save, first.origin).includes(first));
        assert.equal(save.player.sealedCargo[0].label, first.cargo);
        assert.equal(completeMissionsAtDock(save, first.destination).length, 1);
        save = reload(save);
        const next = barMessagesAt(save, first.destination).find(m => m.chainId === first.chainId);
        assert.equal(next.stageIndex, 2);
        assert.ok(acceptMission(save, next.origin, next.id).ok);
        save.world.time += next.deadlineSeconds + 1;
        assert.equal(failExpiredMissions(save).length, 1);
        save = reload(save);
        assert.equal(save.player.sealedCargo.length, 0);
        assert.equal(save.world.localContractProgress[first.chainId], 1);
        assert.ok(acceptMission(save, next.origin, next.id).ok);
        save = reload(save);
        const before = save.player.credits;
        const signed = save.activeMissions.find(m => m.id === next.id);
        // The authored finale pays over twice the first leg. Each actual quote
        // also reflects its route and the finale's 75% minimum premium.
        assert.ok(next.reward > first.reward * 2);
        assert.ok(signed.storyPremium >= Math.ceil((signed.reward - signed.storyPremium) * .75));
        assert.equal(completeMissionsAtDock(save, next.destination).length, 1);
        assert.equal(save.player.credits - before, signed.reward + next.deposit);
        save = reload(save);
        assert.equal(save.world.localContractProgress[first.chainId], 2);
        assert.equal(completeMissionsAtDock(save, next.destination).length, 0);
        assert.ok(!barMessagesAt(save, next.origin).includes(next));
        assert.ok(GameUI.contractNote(save, save.world.missionSettlements.at(-1)));
    }
});

test('field warrants keep the destination terms and wait for a visible entrance', () => {
    for (const [origin, zone] of [['rook','shardbelt'], ['helix','mourning-line'], ['meridian-prime','foundry-lanes']]) {
        const s = session(), site = LOCATIONS[zone];
        s.arena = undefined;
        s.save.player.systemId = site.systemId;
        let mark;
        for (let cycle = 0; cycle < 100 && !mark; cycle++) {
            const board = generateMissionOffers(origin, s.save, 7, cycle);
            mark = board.find(m => m.fieldEntrance && m.targetZone === zone);
        }
        assert.ok(mark, zone);
        assert.equal(mark.reward, warrantReward(origin, mark.warrantDestination, mark.pilot.tier, mark.hullId, mark.escortCount, 0)+mark.plan.premium);
        s.save.world.offers[origin] = [mark];
        assert.ok(acceptMission(s.save, origin, mark.id).ok);
        const eye = new Vector3(...site.position);
        eye.z += hyperdriveArrivalRadius(site);
        s.save.player.position = eye.toArray();
        s.activeInstanceId = zone;
        let point;
        s.stageHunterGroup = s.threatAcquireTarget = () => {};
        s.spawnShip = (role, position) => {
            if (role === 'escort') point = new Vector3(...position);
            return {role, position};
        };
        s.obstacles = [{id:'wall', shape:'asteroid', x:eye.x, y:eye.y, z:eye.z-350,
            radius:90, collisionRadius:90, losRadius:90}];
        const blocked = new Vector3(...site.position);
        assert.ok(s.lineBlocked(eye, blocked));
        s.ships = [{hostile:true, hull:100, position:eye.toArray()}];
        s.updateBountySpawns();
        assert.equal(point, undefined);
        s.ships = [];
        const lineBlocked = s.lineBlocked;
        s.lineBlocked = () => true;
        s.updateBountySpawns();
        assert.equal(point, undefined);
        s.save.world.time++;
        s.lineBlocked = lineBlocked;
        s.updateBountySpawns();
        assert.ok(point && !s.lineBlocked(eye, point));
        assert.ok(s.entryPositionClear(point, s.obstacles, 45));
        assert.ok(point.distanceTo(eye) >= 1500 && point.distanceTo(eye) <= 2000);
    }
});

test('the two mining bids share one stake and cut history, with surplus and no repeat fee', () => {
    for (const sampleFirst of [true, false]) {
        const s = session();
        s.persistSave = s.triggerClaimDispute = () => {};
        const sample = s.save.world.offers.rook.find(m => m.sample);
        const node = sample.claimNodeId;
        const full = s.save.world.offers.rook.find(m => m.claimNodeId === node && !m.sample);
        assert.ok(full.reward > sample.reward);
        assert.equal(sample.quantity, 6);
        const offer = sampleFirst ? sample : full;
        const before = s.save.player.credits;
        assert.ok(acceptMission(s.save, 'rook', offer.id).ok);
        assert.ok(!Object.values(s.save.world.offers).flat().some(m => m.claimNodeId === node));
        s.save.player.cargo.ore = 9;
        s.recordClaimMining('another-rock', 10);
        assert.deepEqual(completeMissionsAtDock(s.save, 'rook'), []);
        s.recordClaimMining(node, 7);
        s.save.world.depletedAsteroids[node] = full.quantity - 7;
        s.save = reload(s.save);
        const active = s.save.activeMissions[0];
        assert.equal(active.mined, 7);
        if (sampleFirst) {
            assert.ok(s.switchMiningOrder(offer.id));
            assert.equal(active.reward, full.reward);
            assert.equal(missionTargetId(s.save, active), 'shardbelt');
        }
        assert.ok(s.switchMiningOrder(offer.id));
        assert.equal(missionTargetId(s.save, active), 'rook');
        assert.equal(active.reward, sample.reward);
        assert.equal(completeMissionsAtDock(s.save, 'rook').length, 1);
        assert.equal(s.save.player.credits, before + sample.reward);
        assert.equal(s.save.player.cargo.ore, 3);
        s.save = reload(s.save);
        assert.ok(s.save.world.settledClaims.includes(node));
        refreshMissionOffers(s.save, true);
        assert.ok(!Object.values(s.save.world.offers).flat().some(m => m.claimNodeId === node));
        assert.ok(!s.switchMiningOrder(offer.id));
    }
    assert.ok(!changeClaimTerms({kind:'mining', tutorial:true, alternative:{quantity:6}}));
});

test('joining the prospectors posts both private bids with the same premium', () => {
    const save = createNewSave(4242);
    assert.ok(joinGuild(save, 'mining', 'vesper').ok);
    const privateBids = save.world.offers.vesper.filter(m => m.membersOnly && m.kind === 'mining');
    assert.equal(privateBids.length, 2);
    const [full, sample] = privateBids;
    assert.equal(full.claimNodeId, sample.claimNodeId);
    assert.equal(full.reward, Math.round(Math.round((7000 + full.quantity * 350) * 1.1) * 1.25));
    assert.equal(sample.reward, full.alternative.reward);
    assert.equal(sample.alternative.reward, full.reward);
});

test('a miner returning early can settle the smaller bid at the issuing desk', () => {
    const s = session();
    s.persistSave = () => {};
    s.save.player.dockedAt = 'rook';
    const full = s.save.world.offers.rook.find(m => m.alternative && !m.sample);
    assert.ok(acceptMission(s.save, 'rook', full.id).ok);
    s.save.activeMissions[0].mined = 6;
    s.save.player.cargo.ore = 6;
    assert.deepEqual(completeMissionsAtDock(s.save, 'rook'), []);
    assert.ok(s.switchMiningOrder(full.id));
    assert.equal(s.save.player.cargo.ore, 0);
    assert.equal(s.save.world.missionSettlements[0].reward, full.alternative.reward);
    assert.ok(!s.switchMiningOrder(full.id));
});

test('a warrant accepted before Mara’s call still spawns on the way to Cairn', () => {
    const run = step => {
        const s = session(), site = LOCATIONS.shardbelt;
        s.arena = undefined;
        s.save.player.systemId = site.systemId;
        let mark;
        for (let cycle = 0; cycle < 100 && !mark; cycle++)
            mark = generateMissionOffers('rook', s.save, 7, cycle).find(m => m.fieldEntrance && m.targetZone === 'shardbelt');
        s.save.world.offers.rook = [mark];
        assert.ok(acceptMission(s.save, 'rook', mark.id).ok);
        s.save.quests = createNewSave(175, {tutorial:true}).quests;
        const quest = getTutorialQuest(s.save);
        quest.stepId = step;
        quest.flags.openWorld = true;
        const eye = new Vector3(...site.position);
        eye.z += hyperdriveArrivalRadius(site);
        s.save.player.position = eye.toArray();
        s.activeInstanceId = 'shardbelt';
        s.stageHunterGroup = s.threatAcquireTarget = () => {};
        const spawned = [];
        s.spawnShip = (role, position) => { spawned.push(role); return {role, position}; };
        s.lineBlocked = () => false;
        s.updateBountySpawns();
        return spawned;
    };
    assert.ok(run('meet-cairn').length, 'the warrant group arrives during the Cairn leg');
    assert.equal(run('launch-black-box').length, 0, 'the black-box chapter keeps the field to itself');
});
