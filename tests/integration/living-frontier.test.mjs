import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {GameUI} from '../../src/game/ui.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {suspendBattle} from '../../src/game/careerWaves.js';
import {advanceFrontier, pirateKilled, localNest} from '../../src/game/frontier.js';
import {careerRegion, liveRegion, careerLootTier, careerGroupSize} from '../../src/game/careerDanger.js';
import {SYSTEMS, directlyConnectedSystems, jumpPiracyRisk} from '../../src/game/galaxy.js';
import {LOCATIONS, MISSION_LOCATION_IDS} from '../../src/game/data.js';
import {getTutorialQuest} from '../../src/game/tutorialCampaign.js';
import {acceptMission, contractRegionDanger, refreshMissionOffers, warrantReward} from '../../src/game/missions.js';
import {recentDeed} from '../../src/game/worldDeeds.js';

const reload = save => hydrateSave(JSON.parse(JSON.stringify(save)));
function advance(save, seconds) {
    save.world.time += seconds;
    advanceFrontier(save);
}
function flight() {
    const s = session();
    s.arena = undefined;
    s.persistSave = () => {};
    s.wreckNodes = [];
    s.hyperdriveInterceptIds = new Set();
    s.ui.pushSensor = () => {};
    s.ui.showPilotLine = () => {};
    s.threatAcquireTarget = () => {};
    advance(s.save, 0);
    return s;
}

test('legacy saves and closed gates keep authored profiles, flight only starts the frontier once', () => {
    const save = reload(createNewSave(42, {tutorial:true}));
    advance(save, 10000);
    pirateKilled(save, 'ace');
    assert.equal(save.world.frontier, undefined);
    assert.equal(liveRegion(save.world, 'helios-verge', 'mourning-line'), careerRegion('helios-verge', 'mourning-line'));
    getTutorialQuest(save).flags.gateOpen = true;
    advance(save, 0);
    for (const slot of Object.values(save.world.frontier.sectors))
        assert.ok(slot.due >= 11800 && slot.due <= 12700 && !slot.nest);
    assert.equal(liveRegion(save.world, 'helios-verge', 'mourning-line').danger, .30);
    const old = createNewSave(42);
    delete old.world.frontier;
    assert.equal(reload(old).world.frontier, undefined);
});

test('kills change the local profile, patrols count, drift restores one point per five minutes across reload', () => {
    const s = flight(), {world, player} = s.save;
    player.systemId = 'acheron';
    const patrol = s.spawnShip('patrol', [0,0,-200]);
    const kill = (tier, by) => s.destroyShip(s.spawnShip('pirate', [0,0,-400], undefined, undefined, {tier}), by);
    kill('novice', 'player');
    assert.equal(liveRegion(world, 'acheron').danger, .47);
    kill('veteran', patrol.id);
    kill('ace', 'player');
    kill('veteran', 'environment');
    assert.equal(liveRegion(world, 'acheron').danger, .42);
    assert.equal(liveRegion(world, 'acheron', 'acheron-belt').danger, .54);
    assert.equal(liveRegion(world, 'acheron', 'haven').danger, .18);
    assert.equal(contractRegionDanger('haven','league-yard',world), .42);
    assert.ok(jumpPiracyRisk('pale-acheron', 5000, {world, arrivalSystemId:'acheron'}) < jumpPiracyRisk('pale-acheron', 5000, {arrivalSystemId:'acheron'}));
    assert.equal(careerRegion('acheron').danger, .48);
    assert.equal(liveRegion(world,'acheron'), liveRegion(world,'acheron'));
    for (let i = 0; i < 10; i++) pirateKilled(s.save, 'ace');
    assert.equal(liveRegion(world,'acheron').danger, .38);
    player.systemId = 'meridian';
    pirateKilled(s.save, 'ace');
    assert.equal(liveRegion(world,'meridian','meridian-prime').danger, .05);
    advance(s.save, 299);
    const resumed = reload(s.save);
    assert.deepEqual(resumed.world.frontier, world.frontier);
    advance(resumed, 1);
    assert.equal(liveRegion(resumed.world, 'acheron').danger, .39);
    advance(resumed, 600);
    assert.equal(liveRegion(resumed.world, 'meridian').danger, .26);
});

function visitNest(s) {
    const {save} = s, {player,world} = save;
    advance(save, 2701);
    const nest = world.frontier.sectors['acheron-reach'].nest;
    player.systemId = nest.system;
    const port = MISSION_LOCATION_IDS.find(id => LOCATIONS[id].systemId === nest.system && LOCATIONS[id].services.missions);
    refreshMissionOffers(save, true);
    const offer = world.offers[port].find(m => m.nest);
    assert.equal(offer.reward, warrantReward(port, nest.zone, nest.pilot.tier, nest.hullId, nest.escortCount, 0, world) + nest.plan.premium);
    assert.ok(acceptMission(save, port, nest.id).ok);
    player.position = [...LOCATIONS[nest.zone].position];
    player.position[2] += 500;
    return nest;
}

test('one staging site per sector, same-sector pressure and movement, live local reports and pinned warrant', () => {
    const s = flight(), {save} = s, {world} = save;
    const nest = visitNest(s);
    assert.equal(Object.keys(world.frontier.sectors).length, 5);
    for (const [sector, {nest:n}] of Object.entries(world.frontier.sectors)) {
        assert.equal(SYSTEMS[n.system].sectorId, sector);
        assert.equal(world.frontier.offsets[n.system], .1);
        assert.ok(['ace','veteran'].includes(n.pilot.tier));
        assert.equal(n.escortCount,[0,3,5,8][n.plan.tier]);
        for (const id of directlyConnectedSystems(n.system))
            if (SYSTEMS[id].sectorId === sector) assert.equal(world.frontier.offsets[id], .05);
    }
    assert.equal(recentDeed(save, 'traffic'), nest);
    nest.heard.traffic = world.time;
    const copy = reload(save);
    assert.equal(recentDeed(copy,'traffic'), undefined);
    assert.equal(recentDeed(copy,'patron').id, nest.id);
    const fee = copy.activeMissions[0].reward;
    advance(copy, nest.at + 3599 - world.time);
    assert.equal(localNest(copy.world, nest.system).id, nest.id);
    advance(copy, 1);
    const moved = copy.world.frontier.sectors[nest.sector].nest;
    assert.ok(directlyConnectedSystems(nest.system).includes(moved.system));
    assert.equal(localNest(copy.world, nest.system), undefined);
    assert.equal(copy.activeMissions[0].targetZone, moved.zone);
    assert.equal(copy.activeMissions[0].reward, fee);
    assert.equal(recentDeed(copy, 'patron'), undefined);
});

test('a nest pays once after all defenders are gone, persists losses, and keeps its system quiet for an hour', () => {
    const s = flight(), nest = visitNest(s);
    s.updateBountySpawns();
    assert.equal(s.ships.length, nest.plan.groups[0].length);
    assert.ok(s.ships.every(ship => ship.hostile && ship.nestId === nest.id && ship.nestIndex > 0));
    s.destroyShip(s.ships[0], 'player');
    assert.equal(s.save.activeMissions.length, 1);
    const resumed = flight();
    resumed.save = reload(s.save);
    resumed.updateBountySpawns();
    assert.deepEqual(resumed.ships.map(h=>h.nestIndex),nest.plan.groups[0].slice(1));
    const {save} = resumed, {world} = save;
    const reward = save.activeMissions[0].reward;
    while (!resumed.ships.some(h=>h.nestIndex===0)) {
        for (const h of resumed.ships) if (h.hull>0) resumed.destroyShip(h,'player');
        resumed.updateBountySpawns();
        assert.ok(resumed.waveOwner.battle.warning);
        advance(save,5);
        resumed.updateBountySpawns();
    }
    const leader = resumed.ships.find(h=>h.nestIndex===0);
    assert.equal(leader.name,nest.targetName);
    resumed.destroyShip(leader,'player');
    assert.equal(save.activeMissions.length,1);
    const before = save.player.credits;
    const guards=resumed.ships.filter(h=>h.hull>0);
    const bounties=guards.reduce((n,h)=>n+h.bountyValue,0);
    for(const h of guards) resumed.ejectPilot(h);
    assert.equal(save.player.credits - before, reward+bounties);
    assert.equal(save.activeMissions.length, 0);
    assert.equal(world.bountyKills.filter(name => name === nest.targetName).length, 1);
    assert.equal(recentDeed(save, 'patron').kind, 'cleared');
    assert.equal(world.frontier.offsets[nest.system], -.10);
    const next = reload(save);
    advance(next, 3599);
    assert.ok(next.world.frontier.sectors[nest.sector].nest);
    assert.equal(next.world.frontier.offsets[nest.system], -.10);
    advance(next, 1);
    assert.ok((next.world.frontier.offsets[nest.system] ?? 0) >= 0);
});

test('loot resists brief recrossings at both boundaries without delaying live danger', () => {
    for (const [id, threshold, upper] of [['tripoint', .45, 2], ['torchline', .70, 3]]) {
        const save = createNewSave(42);
        save.player.systemId = id;
        pirateKilled(save, 'ace');
        const region = liveRegion(save.world, id);
        assert.ok(region.danger < threshold);
        assert.equal(careerLootTier(region), upper);
        pirateKilled(save, 'veteran');
        assert.equal(careerLootTier(liveRegion(save.world,id)), upper - 1);
        advance(save, 900);
        const resumed = reload(save);
        assert.equal(careerLootTier(liveRegion(resumed.world,id)), upper - 1);
        advance(resumed, 600);
        assert.equal(careerLootTier(liveRegion(resumed.world,id)), upper);
    }
});

test('a pirate port offers the Concord contract, but the band is present without acceptance', () => {
    const s = flight(), {save} = s;
    save.world.seed = 4245;
    delete save.world.frontier;
    advance(save, 0);
    advance(save, 2701);
    const nest = localNest(save.world, 'slatefall');
    const port = 'slatefall-slatefall-quarry';
    refreshMissionOffers(save, true);
    assert.equal(save.world.offers[port].find(m => m.nest).faction, 'concord');
    save.player.systemId = 'slatefall';
    save.player.position = [...LOCATIONS[nest.zone].position];
    save.player.position[2] += 500;
    s.updateBountySpawns();
    assert.equal(s.ships.length, nest.plan.groups[0].length);
    assert.ok(s.ships.every(ship => ship.hostile && ship.nestId === nest.id && !ship.missionId));
    for (let i=0; i<nest.plan.groups.length; i++) {
        for (const ship of s.ships) if (ship.hull>0) s.destroyShip(ship,'player');
        if (s.waveOwner) {
            s.updateBountySpawns();
            advance(save,5);
            s.updateBountySpawns();
        }
    }
    assert.equal(s.ships.length,nest.escortCount+1);
    assert.equal(save.world.bountyKills.length, 0);
    assert.equal(save.world.frontier.offsets.slatefall, -.1);
    refreshMissionOffers(save);
    assert.ok(!save.world.offers[port].some(m => m.nest));
});

test('a quieter route lowers its premium while warrants still cover the retained equipment tier', () => {
    const save = createNewSave(42);
    save.player.systemId = 'slatefall';
    const reward = () => warrantReward('claim-step', 'slatefall-slatefall-quarry', 'veteran', 'scrapper', 1, 0, save.world);
    assert.equal(reward(), 11640);
    assert.equal(careerGroupSize(careerRegion('slatefall'), () => .75), 4);
    const ui = Object.assign(Object.create(GameUI.prototype), {save});
    const offer = {kind:'bounty', targetZone:'claim-step', danger:2.55, postedDanger:.78};
    assert.equal(ui.missionRisk(offer).tone, 'extreme');
    for (let i = 0; i < 4; i++) pirateKilled(save, 'ace');
    const region = liveRegion(save.world, 'slatefall');
    assert.equal(region.danger, .68);
    assert.equal(careerLootTier(region), 3);
    assert.equal(reward(), 11204);
    assert.equal(careerGroupSize(region, () => .75), 2, 'raid sizes follow .70 even while the loot buffer retains III');
    assert.equal(ui.missionRisk(offer).tone, 'high');
    refreshMissionOffers(save, true);
    const mark = save.world.offers['claim-step'].find(m => m.kind === 'bounty' && LOCATIONS[m.targetZone].systemId === 'slatefall' && !m.nest);
    const fee = warrantReward(mark.origin, mark.warrantDestination, mark.pilot.tier, mark.hullId, mark.escortCount, 0, save.world);
    assert.equal(mark.reward, Math.round(.2 * fee) + mark.plan.premium);
    // 10,025 km to the hideout. Apply the 20% relief to its quoted bonus.
    assert.equal(mark.targetZone, 'slatefall:slatefall-group');
    assert.equal(mark.reward + mark.complication.bonus, fee + Math.round(41297 * 1.2) + mark.plan.premium);
});

test('hydration discards invalid frontier state and any pressure before the prologue gate opens', () => {
    const save = createNewSave(42, {tutorial:true});
    const late = createNewSave(99);
    advance(late, 0);
    advance(late, 2700);
    save.world.frontier = late.world.frontier;
    assert.equal(reload(save).world.frontier, undefined);
    late.world.frontier = {offsets:{slatefall:9}};
    assert.equal(reload(late).world.frontier, undefined);
});

test('pirate bands never stage in the start system', () => {
    const {save} = flight();
    const seen = new Set();
    for (let hour = 0; hour < 48; hour++) {
        advance(save, 1800);
        const nest = save.world.frontier.sectors['helios-march'].nest;
        if (nest) seen.add(nest.system);
        assert.notEqual(nest?.system, 'helios-verge');
        assert.ok((liveRegion(save.world, 'helios-verge').danger) <= .30);
    }
    assert.ok(seen.size > 1, 'the Helios March band still moves between systems');
});

test('a warning holds the gate, then a withdrawn band moves with its original pilots and losses', () => {
    const s = flight(), nest = visitNest(s);
    s.updateBountySpawns();
    s.destroyShip(s.ships[0],'player');
    const survivor = s.ships[1];
    if (s.ships[2]) s.destroyShip(s.ships[2],'player');
    const hull = survivor.hull -= 12;
    s.updateBountySpawns();
    assert.equal(nest.battle.warning.at,s.save.world.time+5);
    const sector = s.save.world.frontier.sectors[nest.sector];
    advance(s.save,sector.due-s.save.world.time);
    assert.equal(sector.nest,nest);
    suspendBattle(s);
    advance(s.save,61);
    const moved = sector.nest;
    assert.notEqual(moved.zone,nest.zone);
    assert.equal(moved.battle.warning,undefined);
    assert.equal(moved.defeated,nest.plan.groups[0].length===3 ? 10 : 2);
    assert.equal(s.save.activeMissions[0].targetZone,moved.zone);
    const r = flight();
    r.save = reload(s.save);
    r.save.player.systemId = moved.system;
    r.save.player.position = [...LOCATIONS[moved.zone].position];
    r.save.player.position[2] += 500;
    r.updateBountySpawns();
    assert.deepEqual(r.ships.map(h=>h.nestIndex),[2]);
    assert.equal(r.ships[0].hull,hull);
    assert.equal(r.ships[0].id,survivor.id);
    assert.ok(Math.hypot(...r.ships[0].position.map((x,i)=>x-r.save.player.position[i])) >= 1500);
});

test('legacy gate bands keep their mask and simultaneous formation', () => {
    const s = flight(), nest = visitNest(s);
    nest.hullId = s.save.activeMissions[0].hullId = 'demon';
    nest.escortCount = s.save.activeMissions[0].escortCount = 4;
    delete nest.plan;
    delete s.save.activeMissions[0].plan;
    nest.defeated = 2;
    s.save = reload(s.save);
    s.updateBountySpawns();
    assert.equal(s.ships.length,nest.escortCount);
    assert.ok(s.ships.every(h=>h.nestIndex!==1));
    assert.ok(!s.waveOwner);
});
