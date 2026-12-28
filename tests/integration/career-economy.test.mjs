import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {warrantPlan} from '../../src/game/warrantPlan.js';
import {createOutfittingState} from '../../src/game/outfitting.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {LOCATIONS} from '../../src/game/data.js';
import {getLanguage, setLanguage} from '../../src/game/i18n.js';
import {warrantFormation, acceptMission, awardCareerProgress, checkWarrantCargo, completeBountyMission, completeMissionsAtDock,
    generateMissionOffers, joinGuild, journeySeconds, missionBriefing, missionTargetId, smuggleOffer, warrantReward} from '../../src/game/missions.js';

test('undisclosed wings survive promotion, reload and spawning', () => {
    setLanguage('en');
    for (const language of ['en','de']) {
        const s = session(), save = s.save;
        save.player.guildRank.bounty = 1;
        let offer;
        for (let cycle = 0; cycle < 30 && !offer; cycle++)
            offer = generateMissionOffers('helix', save, 7, cycle).find(m => m.kind === 'bounty'
                && m.hideout && m.escortCount === 1 && LOCATIONS[m.targetZone].systemId === save.player.systemId);
        assert.ok(offer);
        setLanguage(language);
        const wording = missionBriefing(offer);
        assert.doesNotMatch(wording + warrantFormation(offer), /escort|scout|wingman|solo|Späher|Begleit|Flügelmann|allein|Gruppe|wave|Welle/i);
        assert.equal(warrantFormation(offer).split(' · ').length,2);
        save.world.offers.helix = [offer];
        assert.ok(acceptMission(save, 'helix', offer.id).ok);
        awardCareerProgress(save, 'bounty', 150, 'concord');
        s.save = hydrateSave(save);
        const active = s.save.activeMissions[0];
        assert.equal(s.save.player.guildRank.bounty, 3);
        assert.equal(missionBriefing(active),wording);
        assert.equal(active.reward, offer.reward);
        s.activeInstanceId = active.targetZone;
        s.save.player.position = [...LOCATIONS[active.targetZone].position];
        s.activeFrigateEncounterNearby = () => false;
        s.visibleSpawnPosition = position => position;
        s.clearSpawnPosition = s.threatAcquireTarget = () => {};
        s.spawnShip = (role, position) => ({role,position});
        let wing;
        s.stageHunterGroup = (target, escorts) => { wing = escorts.length; };
        s.updateBountySpawns();
        assert.equal(wing, active.plan.groups[0].length - 1);
        setLanguage('en');
        delete active.plan; // Legacy warrants predate both fields.
        delete active.escortCount;
        assert.equal(hydrateSave(s.save).activeMissions[0].escortCount, 1);
    }
});

test('a tier I Morrigan ace posts with an escort and keeps the pinned roster after reload', () => {
    const save = createNewSave(4242, {tutorial:false});
    save.player.guildRank.bounty = 2;
    const mark = generateMissionOffers('helix',save,7,78).find(m => m.id === 'helix-78-5-62174');
    assert.equal(mark.pilot.tier, 'ace');
    assert.equal(mark.hullId, 'demon');
    assert.equal(mark.plan.tier, 1);
    assert.equal(mark.escortCount, 1);
    assert.deepEqual(mark.plan.groups, [[1,2],[3],[0,4]]);
    assert.doesNotMatch(mark.briefing, /wingman|scout/i);
    assert.equal(mark.reward, warrantReward('helix',mark.warrantDestination,'ace','demon',1,2,save.world)+mark.plan.premium);
    save.world.offers.helix = [mark];
    assert.ok(acceptMission(save,'helix',mark.id).ok);
    assert.equal(hydrateSave(structuredClone(save)).activeMissions[0].escortCount, 1);

    // Reconstruct the same slot as it appeared on an older board.
    const active = save.activeMissions[0];
    active.escortCount = 1;
    active.plan = warrantPlan(active,save.world.seed,1,1);
    active.reward = 17050;
    const old = hydrateSave(save).activeMissions[0];
    assert.deepEqual(old.plan.groups, [[0,1]]);
    assert.doesNotMatch(missionBriefing(old), /wingman|solo/i);
    assert.equal(old.reward, 17050);
});

test('the board fixes the short hideout bonus through a refit, reload and settlement', () => {
    const port = 'slatefall-slatefall-quarry';
    for (const legacy of [false,true]) {
        const save = createNewSave(4242, {tutorial:false});
        const mark = generateMissionOffers(port,save,7,0).find(m => m.targetZone === 'slatefall:slategate');
        // 4,576 km, plus the reserved 60% of the combat fee.
        assert.equal(mark.complication.bonus, 31080 + 12456);
        if (legacy) mark.complication.bonus = 60000 + 14400;
        const quoted = mark.complication.bonus, before = save.player.credits;
        save.world.offers[port] = [mark];
        assert.ok(acceptMission(save,port,mark.id).ok);
        save.player.shipId = 'lancer';
        save.player.outfitting = createOutfittingState(['lancer']);
        const restored = hydrateSave(structuredClone(save));
        assert.equal(restored.activeMissions[0].complication.bonus, quoted);
        assert.ok(completeBountyMission(restored,mark.id).ok);
        assert.equal(restored.player.credits, before + mark.reward + quoted);
    }
});

test('a long local lane and a remote hideout keep the full regional intercept bonus', () => {
    const save = createNewSave(4242, {tutorial:false});
    const origin = 'claim-step';
    save.player.shipId = 'lancer';
    save.player.outfitting = createOutfittingState(['lancer']);
    const board = generateMissionOffers(origin,save,7,1);
    const lane = board.find(m => m.laneFrom === origin);
    const remote = board.find(m => m.targetZone === 'coppercut:talus');
    for (const mark of [lane,remote]) {
        const fee = warrantReward(origin,mark.warrantDestination,mark.pilot.tier,mark.hullId,mark.escortCount,0,save.world);
        assert.equal(mark.reward + mark.complication.bonus, fee + mark.plan.premium + 45000);
    }
    assert.equal(remote.reward - remote.plan.premium, 16368);
});

test('a tier III warrant keeps its pilot, hull and premium after promotion and reload', () => {
    const s = session(), save = s.save;
    s.arena = null;
    save.player.systemId = 'redwake';
    const offer = Array.from({length:30},(_,i)=>generateMissionOffers('blackglass',save,7,i)).flat()
        .find(m=>m.hullId==='lancer' && m.targetZone==='redwake-belt' && m.plan.groups.at(-1).includes(0));
    assert.equal(offer.pilot.tier, 'ace');
    assert.ok(offer.reward + (offer.complication?.bonus ?? 0) >= warrantReward('blackglass',offer.warrantDestination,'ace','lancer',offer.escortCount,0));
    assert.ok(offer.reward + (offer.complication?.bonus ?? 0) > warrantReward('blackglass',offer.warrantDestination,'ace','demon',offer.escortCount,0));
    save.world.offers.blackglass = [offer];
    assert.ok(acceptMission(save,'blackglass',offer.id).ok);
    awardCareerProgress(save,'bounty',150,'concord');
    s.save = hydrateSave(JSON.parse(JSON.stringify(save)));
    assert.equal(s.save.player.guildRank.bounty,3);
    const active = s.save.activeMissions[0];
    assert.equal(active.reward,offer.reward);
    assert.equal(active.hullId,offer.hullId);
    s.activeInstanceId = active.targetZone;
    s.save.player.position = [...LOCATIONS[active.targetZone].position];
    s.save.player.position[2] += LOCATIONS[active.targetZone].radius - 60;
    s.hyperdriveInterceptIds = new Set();
    s.wreckNodes = [];
    s.ui.pushSensor = s.ui.showPilotLine = () => {};
    s.visibleSpawnPosition = position => position;
    s.clearSpawnPosition = s.threatAcquireTarget = s.stageHunterGroup = () => {};
    const second = {...active, id:'other-warrant', targetName:'Second mark'};
    s.save.activeMissions.push(second);
    s.updateBountySpawns();
    function reachMark(mission) {
        for (let i=1; i<mission.plan.groups.length; i++) {
            for (const ship of s.ships) if (ship.hull>0) s.destroyShip(ship,'player');
            s.updateBountySpawns();
            s.save.world.time += 5;
            s.updateBountySpawns();
        }
        return s.ships.find(h=>h.missionId===mission.id);
    }
    const mark = reachMark(active);
    assert.equal(s.ships.filter(h => h.hull>0).length,1+offer.escortCount);
    assert.deepEqual(mark.pilot,offer.pilot);
    assert.equal(mark.name,offer.targetName);
    assert.equal(mark.hullId,offer.hullId);
    assert.equal(mark.combatFit.fitId,'lancer-pirate');
    s.destroyShip(mark,'player');
    s.updateBountySpawns();
    const next = reachMark(second);
    assert.equal(next.name,second.targetName);
    assert.equal(next.hullId,second.hullId);
});

test('the first gate, a tougher mark and its wingman earn separate premiums', () => {
    const pay = (zone, tier = 'veteran', hull = 'scrapper', escorts = 0) =>
        warrantReward('helix', zone, tier, hull, escorts, 1);
    assert.equal(pay('march-breakwater-bastion') - pay('rook'), 3000);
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
    assert.equal(express.complication.bonus, seconds * 35);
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
        assert.equal(p.credits, before + mark.reward + (cargo.ore ? 0 : 10500));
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
        if (guild === 'bounty') assert.ok(['veteran','ace'].includes(offer.pilot.tier));
        const outsider = structuredClone(save);
        outsider.world.offers[port] = [offer];
        assert.ok(!acceptMission(outsider,port,offer.id).ok);
        assert.ok(acceptMission(member,port,offer.id).ok);
        assert.ok(hydrateSave(member).player.guildMembers[guild]);
    }
});

test('the route sets sealed freight rates and only an empty departure earns the regional intercept fee', () => {
    const save = createNewSave(4242);
    save.player.shipId = 'lancer';
    save.player.outfitting = createOutfittingState(['lancer']);
    for (const [from, to, extra, rate, risk, bonus] of [
        ['helix', 'rook', 0, 100, 1, 10500],
        ['rivet-yard', 'towline-exchange', 1, 900, 1.3, 10168],
        ['slatefall-slatefall-quarry', 'claim-step', 3, 1000, 1.6, 31080],
    ]) {
        const board = Array.from({length: 10}, (_, i) => generateMissionOffers(from, save, 7, i)).flat();
        const jobs = board.filter(m => m.destination === to && ['delivery', 'transport'].includes(m.kind));
        assert.ok(jobs.some(m => m.kind === 'delivery') && jobs.some(m => m.kind === 'transport'));
        for (const job of jobs) {
            const express = job.kind === 'transport';
            const lot = job.quantity - extra;
            assert.ok(lot >= (express ? 2 : 3) && lot <= (express ? 5 : 6));
            assert.equal(job.reward, Math.round((3000 + rate * job.quantity) * risk * (express ? 1.15 : 1)));
        }
        const mark = board.find(m => m.kind === 'bounty' && m.hideout && LOCATIONS[m.targetZone].systemId === LOCATIONS[from].systemId);
        const purse = warrantReward(from, mark.warrantDestination, mark.pilot.tier, mark.hullId, mark.escortCount, 0);
        const dedicated = extra ? Math.round(purse * .6) : 0;
        assert.equal(mark.reward, purse - dedicated + (mark.plan?.premium ?? 0));
        assert.equal(mark.complication.bonus, bonus + dedicated);
        assert.equal(mark.deposit, Math.round(mark.reward * .05));
        save.activeMissions = [mark];
        save.player.cargo = {ore: 1};
        checkWarrantCargo(save);
        assert.equal(mark.complication.intact, false);
        save.activeMissions = [];
    }
    assert.equal(warrantReward('helix', 'rook', 'ace', 'demon', 1, 1), 8125);
    assert.equal(warrantReward('rivet-yard', 'towline-exchange', 'ace', 'demon', 1, 1), 13203);
    assert.equal(warrantReward('slatefall-slatefall-quarry', 'claim-step', 'ace', 'lancer', 1, 1), 24060);
});

test('a dark run names the live radio button and explains that a close patrol can still see you',()=>{
    const language=getLanguage();
    try {
        setLanguage('en');
        const job=smuggleOffer(session().save,{id:'proof',locationId:'helix',destination:'rook',commodity:'gold',quantity:2,rng:()=>.5});
        assert.equal(job.briefing,missionBriefing(job));
        assert.match(job.briefing,/2 t.*Rookhaven.*transponder.*up close.*HAIL.*scan/);
        setLanguage('de');
        assert.match(missionBriefing(job),/2 t.*Rookhaven.*Transponder.*Nähe.*Scans.*FUNK/);
    } finally {setLanguage(language);}
});

test('only full tier III dark runs get a higher unit rate before the smuggling premium', () => {
    const save = createNewSave(4242, {tutorial:false});
    for (const [locationId, destination, quantity, rate, risk] of [
        ['rook', 'helix', 4, 100, 1],
        ['rivet-yard', 'towline-exchange', 5, 900, 1.3],
        ['slatefall-slatefall-quarry', 'claim-step', 4, 100, 1.6],
        ['slatefall-slatefall-quarry', 'claim-step', 5, 1300, 1.6],
    ]) {
        const job = smuggleOffer(save, {id:'dark-run', locationId, destination, commodity:'gold', quantity, rng:() => .5});
        assert.equal(job.reward, Math.round((3000 + rate * quantity) * risk * 1.3));
    }
});

test('a lone local destination cannot turn every Hestia posting into a tier III bulk lot', () => {
    const save = createNewSave(4242), port = 'slatefall-slatefall-quarry';
    const local = () => Array.from({length: 50}, (_, i) => generateMissionOffers(port, save, 7, i))
        .flat().filter(m => m.destination === 'claim-step' && ['delivery','transport'].includes(m.kind));
    const small = local();
    const bulk = small.filter(m => m.quantity >= 5);
    assert.ok(bulk.length > 0 && bulk.length < small.length * .2);
    for (const m of small.filter(m => m.quantity < 5))
        assert.equal(m.reward, Math.round((3000 + 100 * m.quantity) * 1.6 * (m.kind === 'transport' ? 1.15 : 1)));
    save.player.shipId = 'lancer';
    save.player.outfitting = createOutfittingState(['lancer']);
    const large = local();
    assert.ok(large.every(m => m.quantity >= 5));
    assert.deepEqual(large.map(m => m.id), small.map(m => m.id));
    const prices = new Map(large.map(m => [m.id, m.reward]));
    for (const m of bulk) assert.equal(m.reward, prices.get(m.id));
});

test('regional desks charter one industrial ship for one real field deposit and the return voyage', () => {
    for (const [port, shipId, tier, gates, risk] of [
        ['boreal-boreal', 'prospector', 2, 7000, 1.3],
        ['ember-drift-ember-quarry', 'atlas', 3, 9000, 1.6],
    ]) {
        const save = createNewSave(4242);
        assert.ok(!generateMissionOffers(port, save).some(m => m.fieldCharter));
        Object.assign(save.player, {shipId, ownedShips: [shipId], outfitting: createOutfittingState([shipId]),
            credits: 100000, dockedAt: port, systemId: LOCATIONS[port].systemId});
        const board = save.world.offers[port] = generateMissionOffers(port, save);
        const [mine, salvage] = board.filter(m => m.fieldCharter);
        assert.equal(mine.kind, 'mining');
        assert.equal(salvage.kind, 'salvage');
        assert.equal(mine.reward, Math.round((gates + tier * (7000 + mine.quantity * 350 + gates)) * risk));
        assert.equal(salvage.reward, Math.round((gates + tier * (12500 + salvage.quantity * 650 + gates)) * risk));
        assert.equal(missionTargetId(save, mine), 'shardbelt');
        assert.equal(missionTargetId(save, salvage), 'mourning-line');
        assert.equal(mine.alternative, undefined);
        assert.ok(acceptMission(save, port, mine.id).ok);
        assert.equal(acceptMission(save, port, salvage.id).ok, false);
        const restored = hydrateSave(JSON.parse(JSON.stringify(save)));
        const active = restored.activeMissions[0];
        assert.equal(active.fieldCharter, true);
        restored.player.cargo.ore = active.quantity;
        assert.equal(completeMissionsAtDock(restored, port).length, 0);
        active.mined = active.quantity;
        assert.equal(missionTargetId(restored, active), port);
        assert.equal(completeMissionsAtDock(restored, 'helix').length, 0);
        assert.equal(completeMissionsAtDock(restored, port).length, 1);
        assert.equal(restored.player.credits, 100000 + mine.reward);
        assert.equal(completeMissionsAtDock(restored, port).length, 0);
    }
});
