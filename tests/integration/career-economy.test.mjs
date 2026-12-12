import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {LOCATIONS} from '../../src/game/data.js';
import {setLanguage} from '../../src/game/i18n.js';
import {acceptMission, awardCareerProgress, checkWarrantCargo, completeBountyMission, completeMissionsAtDock,
    generateMissionOffers, joinGuild, journeySeconds, missionBriefing, warrantReward} from '../../src/game/missions.js';

test('advertised wings survive promotion, reload and spawning', () => {
    setLanguage('en');
    for (const count of [0, 1]) {
        const s = session(), save = s.save;
        save.player.guildRank.bounty = 1;
        let offer;
        for (let cycle = 0; cycle < 30 && !offer; cycle++)
            offer = generateMissionOffers('helix', save, 7, cycle).find(m => m.kind === 'bounty'
                && m.escortCount === count && LOCATIONS[m.targetZone].systemId === save.player.systemId);
        assert.ok(offer);
        const wording = count ? 'Flies with one wingman.' : 'Flies solo.';
        assert.ok(offer.briefing.includes(wording));
        save.world.offers.helix = [offer];
        assert.ok(acceptMission(save, 'helix', offer.id).ok);
        awardCareerProgress(save, 'bounty', 150, 'concord');
        s.save = hydrateSave(save);
        const active = s.save.activeMissions[0];
        assert.equal(s.save.player.guildRank.bounty, 3);
        assert.ok(missionBriefing(active).includes(wording));
        assert.equal(active.reward, offer.reward);
        s.save.player.position = [...LOCATIONS[active.targetZone].position];
        s.activeFrigateEncounterNearby = () => false;
        s.visibleSpawnPosition = position => position;
        s.clearSpawnPosition = s.threatAcquireTarget = () => {};
        s.spawnShip = (role, position) => ({role,position});
        let wing;
        s.stageHunterGroup = (target, escorts) => { wing = escorts.length; };
        s.updateBountySpawns();
        assert.equal(wing, count);
        delete active.escortCount;
        assert.equal(hydrateSave(s.save).activeMissions[0].escortCount, 1);
    }
});

test('a tier III warrant keeps its pilot, hull and premium after promotion and reload', () => {
    const s = session(), save = s.save;
    s.arena = null;
    save.player.systemId = 'redwake';
    const offer = generateMissionOffers('blackglass',save,7,4).find(m=>m.hullId==='lancer' && m.targetZone==='cinder');
    assert.equal(offer.pilot.tier, 'ace');
    assert.equal(offer.reward, warrantReward('blackglass','cinder','ace','lancer',offer.escortCount,0));
    assert.ok(offer.reward > warrantReward('blackglass','cinder','ace','demon',offer.escortCount,0));
    save.world.offers.blackglass = [offer];
    assert.ok(acceptMission(save,'blackglass',offer.id).ok);
    awardCareerProgress(save,'bounty',150,'concord');
    s.save = hydrateSave(JSON.parse(JSON.stringify(save)));
    assert.equal(s.save.player.guildRank.bounty,3);
    const active = s.save.activeMissions[0];
    assert.equal(active.reward,offer.reward);
    assert.equal(active.hullId,offer.hullId);
    s.save.player.position = [...LOCATIONS.cinder.position];
    s.visibleSpawnPosition = position => position;
    s.clearSpawnPosition = s.threatAcquireTarget = s.stageHunterGroup = () => {};
    const second = {...active, id:'other-warrant', targetName:'Second mark'};
    s.save.activeMissions.push(second);
    s.updateBountySpawns();
    const [mark] = s.ships;
    assert.equal(s.ships.length,1+offer.escortCount);
    assert.deepEqual(mark.pilot,offer.pilot);
    assert.equal(mark.name,offer.targetName);
    assert.equal(mark.hullId,offer.hullId);
    assert.equal(mark.combatFit.fitId,'lancer-pirate');
    mark.hull = 0;
    s.save.activeMissions.shift();
    s.updateBountySpawns();
    const next = s.ships.find(ship=>ship.missionId===second.id);
    assert.equal(next.name,second.targetName);
    assert.equal(next.hullId,second.hullId);
});

test('the first gate, a tougher mark and its wingman earn separate premiums', () => {
    const pay = (zone, tier = 'veteran', hull = 'scrapper', escorts = 0) =>
        warrantReward('helix', zone, tier, hull, escorts, 1);
    assert.equal(pay('march-breakwater-bastion') - pay('rook'), 4000);
    assert.ok(pay('rook', 'ace') > pay('rook'));
    assert.ok(pay('rook', 'ace', 'demon', 1) > pay('rook', 'ace', 'demon'));
    assert.equal(journeySeconds('helix','rook'), 20);
    assert.equal(journeySeconds('helix','vesper'), 40);
    assert.equal(journeySeconds('helix','march-breakwater-bastion'), 45);
    const save = createNewSave(42);
    let express;
    for (let cycle = 0; cycle < 50 && !express; cycle++)
        express = generateMissionOffers('helix', save, 7, cycle).find(m => m.complication?.kind === 'early');
    save.world.offers.helix = [express];
    save.world.time = 100;
    assert.ok(acceptMission(save, 'helix', express.id).ok);
    const seconds = journeySeconds('helix', express.destination);
    assert.equal(express.complication.bonusDeadline, 100 + seconds + 30);
    assert.equal(express.complication.bonus, seconds * 50);
});

test('the intercept bonus is separate from the guaranteed warrant and bond', () => {
    for (const cargo of [{}, {ore:1}]) {
        const save = createNewSave(728), p = save.player;
        const mark = save.world.offers.helix.find(m => m.kind === 'bounty');
        const before = p.credits;
        assert.ok(acceptMission(save,'helix',mark.id).ok);
        p.cargo = cargo;
        checkWarrantCargo(save);
        p.cargo = {};
        assert.ok(completeBountyMission(save,mark.id).ok);
        assert.equal(p.credits, before + mark.reward + (cargo.ore ? 0 : 8000));
    }
});

test('public standing, paid access, legacy membership and private postings are independent', () => {
    const save = createNewSave(4242);
    const job = save.world.offers.helix.find(m => m.kind === 'delivery');
    assert.ok(acceptMission(save,'helix',job.id).ok);
    completeMissionsAtDock(save, job.destination);
    const rep = save.player.guildRep.merchant;
    assert.ok(rep > 0);
    assert.ok(!hydrateSave(save).player.guildMembers.merchant);
    const legacy = structuredClone(save);
    delete legacy.player.guildMembers;
    assert.ok(hydrateSave(legacy).player.guildMembers.merchant);
    const desks = {merchant:'helix', bounty:'rook', mining:'vesper', salvage:'helix', syndicate:'blackglass'};
    const kinds = {merchant:'transport', bounty:'bounty', mining:'mining', salvage:'salvage', syndicate:'smuggle'};
    for (const [guild, port] of Object.entries(desks)) {
        const member = structuredClone(save);
        assert.ok(joinGuild(member,guild,port).ok);
        assert.ok(!joinGuild(member,guild,port).ok);
        const offer = member.world.offers[port].find(m => m.membersOnly && m.guild === guild);
        assert.equal(offer.kind, kinds[guild]);
        assert.ok(!member.world.offers.helix.some(m => m.id === job.id));
        if (guild === 'merchant') assert.equal(member.player.guildRep.merchant, rep + 1);
        if (guild === 'bounty') assert.equal(offer.pilot.tier, 'ace');
        const outsider = structuredClone(save);
        outsider.world.offers[port] = [offer];
        assert.ok(!acceptMission(outsider,port,offer.id).ok);
        assert.ok(acceptMission(member,port,offer.id).ok);
        assert.ok(hydrateSave(member).player.guildMembers[guild]);
    }
});
