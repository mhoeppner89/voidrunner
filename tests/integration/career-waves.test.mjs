import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreWarrant, warrantPlan, warrantRisk} from '../../src/game/warrantPlan.js';
import {generateMissionOffers, missionBriefing, warrantReward} from '../../src/game/missions.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';

import {session} from '../helpers/session.mjs';
import {LOCATIONS, spawnClearance} from '../../src/game/data.js';
import {careerPilotTier, careerCombatHull, careerRegion} from '../../src/game/careerDanger.js';
import {getLanguage, setLanguage} from '../../src/game/i18n.js';
import {pirateKilled} from '../../src/game/frontier.js';
import {seededRandom} from '../../src/game/random.js';
import {rollPilot} from '../../src/game/pilots.js';
import {checkpointBattle, suspendBattle} from '../../src/game/careerWaves.js';
import {CRUCIBLE} from '../../src/game/locations/crucibleLayout.js';
import {mineState} from '../../src/game/locations/crucibleFlight.js';


const job = {id:'test', pilot:{tier:'ace', temperament:'steady'}, hullId:'lancer', escortCount:1, membersOnly:true};
test('extra pilots and arrivals increase guaranteed pay once and extend only timed jobs', () => {
    const patrol = warrantPlan({...job, pilot:{tier:'veteran'}, escortCount:0, factionPatrol:true}, 1, 2);
    assert.deepEqual(patrol.groups, [[1,2],[0]]);
    assert.equal(43813 + patrol.premium, 48313);
    assert.equal(patrol.extension, 30);
    const plan = warrantPlan(job, 1, 3);
    assert.deepEqual(plan.groups, [[1],[2],[0,3]]);
    assert.deepEqual(plan.slots.map(slot => slot.grade), ['ace','novice','veteran','veteran']);
    const acePatrol = warrantPlan({...job, escortCount:0, factionPatrol:true}, 1, 3);
    assert.deepEqual(acePatrol.groups, [[1],[2],[0]]);
    assert.equal(acePatrol.premium, 10000);
    assert.equal(warrantRisk({...job, plan}), 3);
    assert.equal(plan.extension, 60);
    assert.equal(18240 + plan.premium, 28240);
    assert.equal(105600 + plan.premium, 115600);
    const nest = warrantPlan({...job, nest:true, escortCount:4}, 1, 3);
    assert.equal(78000 + nest.premium, 83000);
    assert.equal(nest.extension, 0);
});

test('tier I and novice marks stay immediate, legacy jobs retain their terms', () => {
    const save = createNewSave(4242, {tutorial:false});
    save.player.guildRank.bounty = 2;
    const marks = Array.from({length:20}, (_, i) => generateMissionOffers('helix', save, 7, i)).flat()
        .filter(m => m.plan?.tier === 1 && !m.factionPatrol);
    assert.ok(marks.length > 10);
    for (const m of marks) {
        assert.equal(m.plan.groups.length, 1);
        assert.equal(m.reward, warrantReward(m.origin,m.warrantDestination,m.pilot.tier,m.hullId,m.escortCount,2,save.world));
    }
    assert.equal(warrantPlan({...job, pilot:{tier:'novice'}}, 1, 3).groups.length, 1);
    const legacy = {...marks[0], status:'active'};
    delete legacy.plan;
    save.activeMissions.push(legacy);
    const restored = hydrateSave(save).activeMissions[0];
    assert.equal(restored.plan, undefined);
    assert.equal(restored.reward, legacy.reward);
});

test('local hideouts and lanes pay the flat local fee for each added scout and arrival', () => {
    const local = {...job,kind:'bounty',origin:'claim-step',targetZone:'slatefall:slategate',hideout:true};
    const plan = warrantPlan(local,175,3);
    assert.equal(plan.premium,2000);
    assert.equal(plan.extension,60);
    assert.equal(warrantPlan({...local,origin:'helix'},175,3).premium,10000);
    const lane = {...job,kind:'bounty',origin:'towline-exchange',laneFrom:'towline-exchange',
        targetZone:'keelward--acheron-point'};
    assert.equal(warrantPlan(lane,175,2).premium,1500);
    assert.equal(warrantPlan({...lane,origin:'helix'},175,2).premium,4500);
    assert.equal(warrantPlan({...job,kind:'bounty',origin:'helix',targetZone:'shardbelt',hideout:true,
        pilot:{tier:'veteran',temperament:'steady'},factionPatrol:true,escortCount:0},175,1).premium,1000);
    assert.ok(restoreWarrant({...local,plan},175,0));
});

function flight(save) {
    const s = session();
    s.arena = null;
    s.hyperdriveInterceptIds = new Set();
    s.wreckNodes = [];
    s.threatAcquireTarget = s.ui.pushSensor = s.ui.showPilotLine = () => {};
    s.persistSave = () => checkpointBattle(s);
    if (save) s.save = hydrateSave(JSON.parse(JSON.stringify(save)));
    return s;
}
function fight(tier = 2, patrol = true, grade = 'veteran', beforeArrival) {
    const s = flight();
    const m = {...job,kind:'bounty',status:'active',factionPatrol:patrol,escortCount:patrol ? 0 : 1,
        pilot:{tier:grade,temperament:'steady'}, hullId:'scrapper',guild:'bounty',guildRep:12,faction:'concord',
        origin:'helix',targetZone:'rook',postedDanger:.05,targetName:'Red One',deadline:500,deposit:0,reward:15000};
    m.plan = warrantPlan(m,s.save.world.seed,tier);
    s.save.activeMissions.push(m);
    s.save.player.position = [...LOCATIONS.rook.position];
    s.save.player.position[2] += LOCATIONS.rook.dockRadius + 150;
    beforeArrival?.(s);
    s.updateBountySpawns();
    return s;
}
function step(s,time) { s.save.world.time += time; s.updateBountySpawns(); }
test('a warrant scout answers fire without pursuing passing traffic away from its site', () => {
    const s = fight();
    const scout = s.ships.find(ship => ship.encounterId === s.waveOwner.id);
    const trader = s.spawnShip('trader',[...scout.position]);
    scout.targetId = trader.id;
    s.resolveShipTarget(scout);
    assert.equal(scout.targetId,'player');
    trader.targetId = scout.id;
    s.resolveShipTarget(scout);
    assert.equal(scout.targetId,trader.id);
    trader.position[0] += 5000;
    s.resolveShipTarget(scout);
    assert.equal(scout.targetId,'player');
});

test('a parked convoy leaves a clear warrant approach while a live attack blocks it', () => {
    for (const convoy of ['drover','caravan']) {
        const s = fight(1,false,'ace',s => {
            const [x,y,z] = s.save.player.position;
            s.spawnShip('trader',[x+843,y,z],undefined,undefined,undefined,{convoy});
            s.spawnShip('pirate',[x+700,y,z]);
        });
        assert.ok(!s.waveOwner);
        assert.equal(s.careerFrigateEncounterOpen(),false);
        const pirate = s.ships.at(-1);
        pirate.position[0] += 3000;
        pirate.targetId = 'player';
        pirate.playerAwareness = 1;
        step(s,1);
        assert.ok(!s.waveOwner);
        pirate.targetId = undefined;
        for (let i=0; i<20 && !s.waveOwner; i++) step(s,.5);
        assert.equal(s.waveOwner?.battle.index,1);
        const group = s.ships.filter(h => h.encounterId === job.id);
        assert.equal(group.length,2);
        for (const ship of group) {
            const radius = Math.hypot(...ship.position.map((v,i) => v-LOCATIONS.rook.position[i]));
            assert.ok(radius >= spawnClearance(LOCATIONS.rook));
        }
    }
});

test('tier I escorts roll the posted regional pilot and hull once, independent of later danger', () => {
    const region = careerRegion('helios-verge','vesper');
    const seen = new Set();
    for (let seed=0; seed<200; seed++) {
        const escort = warrantPlan({...job,postedDanger:region.danger},seed,1).slots[1];
        const rng = seededRandom(escort.fitSeed + ':pilot');
        const pilot = rollPilot(rng,0,'pirates',{tier:careerPilotTier(region,rng)});
        assert.equal(escort.grade,pilot.tier);
        assert.equal(escort.temperament,pilot.temperament);
        assert.equal(escort.hullId,careerCombatHull('pirates','escort',region,rng));
        seen.add(escort.grade);
        seen.add(escort.hullId);
    }
    assert.deepEqual(seen,new Set(['novice','veteran','ace','scrapper','demon']));
    const s = fight(1,false);
    pirateKilled(s.save,'ace');
    const r = flight(s.save);
    assert.deepEqual(r.save.activeMissions[0].plan,s.waveOwner.plan);
});

test('a patrol holds for ten seconds with a survivor, then gives five seconds of warning and needs every ship', () => {
    const s = fight();
    assert.equal(s.ships.length,2);
    const [first,second] = s.ships;
    s.destroyShip(first,'player');
    step(s,9);
    assert.ok(!s.waveOwner.battle.warning);
    step(s,1);
    assert.ok(s.waveOwner.battle.warning);
    step(s,4.9);
    assert.equal(s.ships.length,2);
    step(s,.1);
    const leader = s.ships[2];
    assert.equal(leader.encounterSlot,0);
    s.destroyShip(leader,'player');
    assert.equal(s.save.activeMissions.length,1);
    const before = s.save.player.credits;
    s.surrenderShip(second,{action:'down'});
    assert.equal(s.save.player.credits-before,15000);
    assert.equal(s.save.activeMissions.length,0);
    assert.equal(s.save.world.bountyKills.length,1);
});
test('a patrol can add a third fighter after thirty seconds, never a fourth', () => {
    const s = fight();
    step(s,29);
    assert.ok(!s.waveOwner.battle.warning);
    step(s,1);
    step(s,5);
    assert.equal(s.ships.length,3);
});
test('reload keeps warning time, damaged ships, weapons, spent rounds and defeated slots', () => {
    const s = fight();
    s.destroyShip(s.ships[0],'player');
    const wing = s.ships[1];
    wing.hull -= 8;
    wing.combatFit.racks[0].missiles = 0;
    step(s,11);
    step(s,3);
    s.persistSave();
    const r = flight(s.save);
    step(r,0);
    assert.equal(r.ships.length,1);
    assert.equal(r.ships[0].id,wing.id);
    assert.equal(r.ships[0].hull,wing.hull);
    assert.deepEqual(r.ships[0].equipmentRecords,wing.equipmentRecords);
    assert.equal(r.ships[0].combatFit.missiles,0);
    step(r,2);
    assert.equal(r.ships.length,2);
    for (const ship of r.ships) r.destroyShip(ship,'player');
    const after = flight(r.save);
    step(after,50);
    assert.equal(after.save.player.credits,r.save.player.credits);
    assert.equal(after.ships.length,0);
    assert.equal(after.save.world.bountyKills.length,1);
});
test('withdrawal freezes the surviving roster and reissues the full warning on return', () => {
    const s = fight();
    s.destroyShip(s.ships[0],'player');
    step(s,10);
    step(s,4);
    const deadline = s.waveOwner.deadline;
    suspendBattle(s);
    assert.ok(!s.waveOwner);
    const r = flight(s.save);
    step(r,40);
    assert.equal(r.waveOwner.deadline,deadline);
    assert.equal(r.ships.length,1);
    step(r,0);
    step(r,4);
    assert.equal(r.ships.length,1);
    step(r,1);
    assert.equal(r.ships.length,2);
});

test('the mark arrives last, the three-fighter cap wins over the timer, and a late crew shot ends the job', () => {
    const s = fight(3,false,'ace');
    const lang = getLanguage();
    try {
        setLanguage('en');
        assert.match(missionBriefing(s.waveOwner),/A second scout follows/);
        setLanguage('de');
        assert.match(missionBriefing(s.waveOwner),/Ein zweiter Späher folgt/);
    } finally { setLanguage(lang); }
    assert.equal(s.ships.length,1);
    step(s,10); step(s,5);
    assert.equal(s.ships.length,2);
    assert.ok(s.ships.every(h => h.scout && !h.missionId));
    step(s,40);
    assert.ok(!s.waveOwner.battle.warning);
    s.destroyShip(s.ships[0],'player');
    assert.equal(Object.keys(s.save.world.combatWrecks ?? {}).length,0);
    step(s,0); step(s,5);
    const mark = s.ships.find(h => h.missionId);
    assert.equal(mark.name,s.save.activeMissions[0].targetName);
    assert.equal(s.ships.filter(h => h.hull > 0).length,3);
    const cash = s.save.player.credits;
    s.destroyShip(mark,'hire-ejected');
    assert.equal(s.save.player.credits-cash,15000+mark.bountyValue);
    assert.equal(s.save.activeMissions.length,0);
    step(s,5);
    for (const h of s.ships.filter(h => h.hull>0)) s.updateShip(h,1/60);
    assert.ok(s.ships.every(h => h.hull<=0));
});

test('a surrender alone leaves the mark claimable across reload and never repeats a payment', () => {
    const s = fight(1,false);
    s.surrenderShip(s.ships[0],{action:'down'});
    s.ships[0].boardingProgress = .5;
    s.persistSave();
    const r = flight(s.save);
    step(r,0);
    const mark = r.ships[0];
    assert.equal(mark.boardingProgress,.5);
    assert.ok(r.claimSurrendered(mark));
    const cash = r.save.player.credits;
    assert.equal(r.save.activeMissions.length,0);
    r.destroyShip(mark,'player');
    assert.equal(r.save.player.credits,cash);
});
test('a third-party kill fails a bounty and added scouts cannot jettison or yield salvage', () => {
    const s = fight(2,false);
    s.surrenderShip(s.ships[0],{action:'downEject'});
    assert.ok(s.claimSurrendered(s.ships[0]));
    assert.equal(Object.keys(s.save.world.combatWrecks ?? {}).length,0);
    step(s,0);step(s,5);
    s.destroyShip(s.ships[1],'environment');
    assert.ok(s.save.world.failedMissionIds.includes(job.id));
    assert.equal(s.save.world.bountyKills.length,0);
});

test('a blocked reservation retries with a full warning and cannot be taken by another job', () => {
    const s = fight(2,false);
    const owner = s.waveOwner;
    s.save.activeMissions.push({...owner,id:'second',battle:undefined});
    s.destroyShip(s.ships[0],'player');
    step(s,0);
    const b = owner.battle;
    assert.ok(b.warning);
    assert.equal(s.careerFrigateEncounterOpen(),false);
    const visible = s.lineBlocked;
    s.lineBlocked = () => true;
    step(s,5);
    assert.equal(b.warning,undefined);
    assert.equal(b.index,1);
    step(s,11);
    assert.equal(s.waveOwner,owner);
    s.lineBlocked = visible;
    step(s,.5);
    assert.equal(b.warning.at,s.save.world.time+5);
    step(s,5);
    assert.equal(b.index,2);
    assert.ok(s.ships.every(ship=>ship.encounterId===owner.id));
});

test('a blocked wave tries a visible outer ring even with one candidate per retry', t => {
    const s = fight(2,false), b = s.waveOwner.battle;
    s.destroyShip(s.ships[0],'player');
    const eye = s.save.player.position;
    const range = p => Math.hypot(p.x-eye[0],p.y-eye[1],p.z-eye[2]);
    s.currentDockLocationIds = () => [];
    s.visibleSpawnPosition = p => range(p) > 1100 ? p : undefined;
    let clock = 0;
    t.mock.method(performance,'now',() => clock += 2);
    step(s,0);
    step(s,9.5);
    assert.ok(!b.warning);
    step(s,.5);
    if (!b.warning) step(s,.5);
    assert.ok(b.warning && !b.warning.covered);
    assert.equal(Math.round(Math.hypot(...b.warning.point.map((v,i) => v-eye[i]))),1200);
    step(s,5);
    assert.equal(b.index,2);
});

test('a pilot holding in the Crucible east gallery sees the next group inside the mine', () => {
    const s = fight(), b = s.waveOwner.battle;
    for (const ship of s.ships) s.destroyShip(ship,'player');
    s.waveOwner.targetZone = b.site = s.activeInstanceId = CRUCIBLE;
    const {position,systemId} = LOCATIONS[CRUCIBLE];
    s.save.player.systemId = systemId;
    s.obstacles = mineState(position).obstacles;
    const local = (x,y,z) => [position[0]+x,position[1]+y,position[2]+z];
    // Seed 4252. The previous arrival is visible but only 370 units away.
    b.lastClear = local(465,55,-455);
    b.origin = s.save.player.position = local(335,48,-801);
    s.save.player.rotation = [.36142,-.85156,0,.37976];
    step(s,0);
    assert.ok(!b.warning);
    for (let i=0;i<40 && !b.warning;i++) step(s,.5);
    assert.ok(b.warning && !b.warning.covered);
    assert.deepEqual(b.warning.point,local(475,60,-315));
    step(s,5);
    assert.equal(b.index,2);
});

test('a pilot holding behind cover still gets a full warning and both arrivals', () => {
    const s = fight(2,false), b = s.waveOwner.battle;
    s.destroyShip(s.ships[0],'player');
    s.currentDockLocationIds = () => [];
    s.visibleSpawnPosition = () => undefined;
    s.lineBlocked = () => true;
    const eye = [...s.save.player.position];
    step(s,0);
    for (let i=0;i<39;i++) step(s,.5);
    assert.ok(!b.warning);
    step(s,.5);
    assert.equal(b.warning.covered,true);
    assert.equal(b.warning.at,s.save.world.time+5);
    assert.equal(b.warning.points.length,2);
    const reserved = b.warning.points;
    for (const point of reserved) assert.ok(Math.hypot(...point.map((v,i) => v-eye[i])) >= 500);
    step(s,4.9);
    assert.equal(b.index,1);
    step(s,.1);
    assert.equal(b.index,2);
    assert.deepEqual(s.ships.filter(h => h.hull > 0).map(h => h.position),reserved);
    assert.deepEqual(s.save.player.position,eye);
});

test('a covered reservation survives reload but cannot place a partial group in terrain', () => {
    const s = fight(2,false);
    s.destroyShip(s.ships[0],'player');
    s.lineBlocked = () => true;
    step(s,0);
    step(s,20);
    assert.ok(s.waveOwner.battle.warning.covered);
    s.persistSave();
    const r = flight(s.save);
    r.lineBlocked = () => true;
    step(r,0);
    const b = r.waveOwner.battle;
    assert.ok(b.warning.covered);
    let checks = 0;
    r.entryPositionClear = () => ++checks % 2 === 1;
    step(r,5);
    assert.equal(b.warning,undefined);
    assert.equal(b.index,1);
    assert.equal(r.ships.length,0);
    r.entryPositionClear = () => true;
    r.lineBlocked = () => false;
    step(r,.5);
    assert.equal(b.warning.at,r.save.world.time+5);
    step(r,5);
    assert.equal(r.ships.length,2);
});

test('hydration rejects corrupt masks, coordinates and timers instead of reissuing a paid ship', () => {
    const s = fight(2,false);
    s.destroyShip(s.ships[0],'player');
    step(s,0);
    for (const corrupt of [
        b => b.paid=63, b => b.index=42, b => b.warning.at=1e9,
        b => b.warning.point[0]=null, b => b.warning.covered=1, b => b.site='missing', b => b.resolved=0,
    ]) {
        const save = structuredClone(s.save);
        corrupt(save.activeMissions[0].battle);
        const r = flight(save);
        assert.equal(r.save.activeMissions.length,0);
        assert.equal(r.save.player.credits,s.save.player.credits);
    }
});

test('a timed-out warrant cannot launch its reserve or pay on a late claim', () => {
    const s = fight(2,false);
    s.destroyShip(s.ships[0],'player');
    step(s,0);
    s.waveOwner.deadline = 4;
    step(s,5);
    assert.ok(!s.waveOwner);
    assert.equal(s.ships.length,1);
    assert.ok(s.save.world.failedMissionIds.includes(job.id));
});

test('a combat patrol cleared entirely by third parties fails without a fee', () => {
    const s = fight();
    const before = s.save.player.credits;
    for (const ship of s.ships) s.destroyShip(ship,'environment');
    step(s,0); step(s,5);
    s.destroyShip(s.ships.at(-1),'environment');
    assert.equal(s.save.player.credits,before);
    assert.ok(s.save.world.failedMissionIds.includes(job.id));
});

test('three grades of gate guards keep their slots and only the leader can be an ace', () => {
    for (const tier of [1,2,3]) for (const count of [3,4,5]) {
        const plan = warrantPlan({...job,kind:'nest',escortCount:count},43,tier);
        assert.equal(plan.groups.flat().length,count+1);
        assert.deepEqual(plan.groups.at(-1),[count,0]);
        assert.equal(plan.slots.filter(s=>s.grade==='ace').length,1);
        assert.equal(plan.slots.filter(s=>s.scout).length,0);
        assert.equal(Math.max(...plan.groups.map(g=>g.length)),2);
    }
});
