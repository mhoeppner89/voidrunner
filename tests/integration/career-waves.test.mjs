import {checkpointEjections,restoreEjections} from '../../src/game/careerEjection.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {closeEscorts, restoreWarrant, warrantPlan, warrantRisk} from '../../src/game/warrantPlan.js';
import {generateMissionOffers, missionBriefing, warrantReward} from '../../src/game/missions.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';

import {session} from '../helpers/session.mjs';
import {LOCATIONS, spawnClearance} from '../../src/game/data.js';
import {careerRegion} from '../../src/game/careerDanger.js';
import {getLanguage, setLanguage} from '../../src/game/i18n.js';
import {pirateKilled} from '../../src/game/frontier.js';
import {checkpointBattle, suspendBattle} from '../../src/game/careerWaves.js';
import {CRUCIBLE} from '../../src/game/locations/crucibleLayout.js';
import {mineState} from '../../src/game/locations/crucibleFlight.js';


const job = {id:'test', pilot:{tier:'ace', temperament:'steady'}, hullId:'lancer', escortCount:1, membersOnly:true};
test('version 3 rosters send whole groups by tier and keep the mark last for every grade', () => {
    for (const tier of [1,2,3]) for (const grade of ['novice','veteran','ace']) for (const factionPatrol of [false,true]) {
        const m = {...job,postedDanger:.2, pilot:{tier:grade,temperament:'steady'},factionPatrol};
        const plan = warrantPlan(m,1,tier,3);
        assert.equal(plan.version,3);
        assert.deepEqual(plan.groups.map(g=>g.length), [null,[2,2],[3,3],[3,3,3]][tier]);
        assert.ok(plan.groups.every(g => g.length > 0 && g.length <= 3));
        assert.equal(plan.groups.at(-1)[0],0);
        assert.equal(plan.slots.length,new Set(plan.groups.flat()).size);
        assert.equal(plan.extension,30*(plan.groups.length-1));
        assert.equal(plan.premium,[0,500,750,1100][tier]*(plan.groups.length-1+plan.slots.filter(h=>h.scout).length));
        assert.ok(warrantRisk({...m,plan})>=2);
    }
    const nest = warrantPlan({...job,nest:true,escortCount:8},1,3);
    assert.equal(nest.extension,0);
    assert.equal(nest.premium,2200);
});

test('pre-tuning version 3 plans restore the original seeded slots and reject tampering', () => {
    const m={...job,kind:'bounty',postedDanger:.2,hullId:'scrapper',factionPatrol:true};
    const original=warrantPlan(m,42,1,3,true);
    m.plan=structuredClone(original);
    assert.notDeepEqual(original.slots,warrantPlan(m,42,1,3).slots);
    assert.equal(restoreWarrant(m,42,10),true);
    assert.deepEqual(m.plan,original);
    m.plan=structuredClone(original);
    m.plan.slots[1].fitSeed='wrong';
    assert.equal(restoreWarrant(m,42,10),false);
});

test('tier I plans pay for the posted formation and legacy jobs retain their terms', () => {
    const save = createNewSave(4242, {tutorial:false});
    save.player.guildRank.bounty = 2;
    const marks = Array.from({length:20}, (_, i) => generateMissionOffers('helix', save, 7, i)).flat()
        .filter(m => m.plan?.tier === 1 && !m.factionPatrol);
    assert.ok(marks.length > 10);
    for (const m of marks) {
        assert.equal(m.plan.groups.length, {duel:1,'mark-first':2,screen:3}[m.plan.template]);
        assert.equal(m.reward, warrantReward(m.origin,m.warrantDestination,m.pilot.tier,m.hullId,m.escortCount,2,save.world)+m.plan.premium);
    }
    const legacy = {...marks[0], status:'active'};
    delete legacy.plan;
    save.activeMissions.push(legacy);
    const restored = hydrateSave(save).activeMissions[0];
    assert.equal(restored.plan, undefined);
    assert.equal(restored.reward, legacy.reward);
});

test('local hideouts and lanes pay the flat local fee for each added scout and arrival', () => {
    const local = {...job,template:'screen',escortCount:2,kind:'bounty',origin:'claim-step',targetZone:'slatefall:slategate',hideout:true};
    const plan = warrantPlan(local,175,3);
    assert.equal(plan.premium,2250);
    assert.equal(plan.extension,90);
    assert.equal(warrantPlan({...local,origin:'helix'},175,3).premium,11000);
    const lane = {...job,template:'screen',kind:'bounty',origin:'towline-exchange',laneFrom:'towline-exchange',
        targetZone:'keelward--acheron-point'};
    assert.equal(warrantPlan(lane,175,2).premium,900);
    assert.equal(warrantPlan({...lane,origin:'helix'},175,2).premium,3000);
    assert.ok(restoreWarrant({...local,plan},175,0));
});

function flight(save) {
    const s = session();
    s.arena = null;
    s.hyperdriveInterceptIds = new Set();
    s.wreckNodes = [];
    s.threatAcquireTarget = s.ui.pushSensor = s.ui.showPilotLine = () => {};
    s.persistSave = () => {checkpointBattle(s);checkpointEjections(s);};
    if (save) s.save = hydrateSave(JSON.parse(JSON.stringify(save)));
    return s;
}
// Exercise persisted version-one flights as well as today's board.
function fight(tier = 2, patrol = true, grade = 'veteran', beforeArrival, version = 1, template) {
    const s = flight();
    const m = {...job,kind:'bounty',status:'active',factionPatrol:patrol,escortCount:version === 3 ? (tier === 1 ? 1 : 2) : patrol ? 0 : 1,
        pilot:{tier:grade,temperament:'steady'}, hullId:'scrapper',guild:'bounty',guildRep:12,faction:'concord',
        origin:'helix',targetZone:'rook',postedDanger:.05,targetName:'Red One',deadline:500,deposit:0,reward:15000};
    if (template) m.template = template;
    m.plan = warrantPlan(m,s.save.world.seed,tier,version);
    if (version === 4) m.escortCount = closeEscorts(m.plan);
    s.save.activeMissions.push(m);
    s.save.player.position = [...LOCATIONS.rook.position];
    s.save.player.position[2] += LOCATIONS.rook.dockRadius + 150;
    beforeArrival?.(s);
    s.updateBountySpawns();
    return s;
}
function step(s,time) { s.save.world.time += time; s.updateBountySpawns(); }
test('a lone duel triples career capacity once and restores damaged hull and shields verbatim', () => {
    let s = fight(2,false,'veteran',undefined,4,'duel');
    const mark = s.ships[0], {stats} = mark.combatFit;
    assert.equal(mark.maxHull,stats.hull*3);
    assert.equal(mark.maxShield,stats.shield*1.5*3);
    assert.equal(mark.hull,mark.maxHull);
    assert.equal(mark.shield,mark.maxShield);
    assert.equal(mark.combatFit.resources.shield,mark.maxShield);
    mark.hull -= 81;
    mark.shield -= 97;
    for (const suspend of [false,true]) {
        if (suspend) suspendBattle(s);
        else s.persistSave();
        s = flight(s.save);
        step(s,suspend ? 10 : 0);
        const [r] = s.ships;
        assert.equal(r.maxHull,mark.maxHull);
        assert.equal(r.maxShield,mark.maxShield);
        assert.equal(r.hull,mark.hull);
        assert.equal(r.shield,mark.shield);
        assert.equal(r.combatFit.resources.shield,r.shield);
        assert.equal(r.combatFit.stats.hull,stats.hull);
        assert.equal(r.combatFit.stats.shield,stats.shield);
        assert.deepEqual(r.equipmentRecords,mark.equipmentRecords);
    }
});

test('mark-first warns after five seconds with either one or two survivors and restores the pending pair', () => {
    for (const tier of [1,2,3]) for (const alone of [false,true]) {
        const s = fight(tier,false,'veteran',undefined,4,'mark-first');
        const {arrivedAt} = s.waveOwner.battle;
        const [mark,wing] = s.ships;
        assert.equal(mark.maxShield,mark.combatFit.stats.shield*1.5);
        assert.equal(mark.maxHull,mark.combatFit.stats.hull);
        if (alone) s.destroyShip(wing,'player');
        step(s,4.99);
        assert.ok(!s.waveOwner.battle.warning);
        step(s,.01);
        assert.equal(s.waveOwner.battle.warning.at,arrivedAt+10);
        step(s,2);
        s.persistSave();
        const r = flight(s.save);
        step(r,0);
        assert.equal(r.waveOwner.battle.warning.at,arrivedAt+10);
        step(r,2.99);
        assert.equal(r.ships.length,alone ? 1 : 2);
        step(r,.01);
        assert.deepEqual(r.ships.slice(-2).map(h=>h.encounterSlot),[2,3]);
        assert.equal(r.ships.length,alone ? 3 : 4);
        if (tier===1) continue;
        for (const h of r.ships.slice(2)) r.destroyShip(h,'player');
        step(r,19.99);
        assert.ok(!r.waveOwner.battle.warning);
        if (alone) r.destroyShip(r.ships[1],'player');
        step(r,alone ? 0 : .01);
        assert.equal(r.waveOwner.battle.warning.at,r.save.world.time+5);
    }
});

test('the original tier III mark-first triples keep their slots, fees and cap on reload', () => {
    const s = fight(3,false,'veteran',undefined,4,'mark-first');
    const m = s.waveOwner;
    const plan = {...m.plan,groups:[[0,1],[2,3,4],[5,6,7]],extension:60,premium:8800};
    m.plan = plan;
    s.persistSave();
    const r = flight(s.save);
    step(r,0);
    assert.deepEqual(r.waveOwner.plan,plan);
    step(r,5);
    assert.ok(!r.waveOwner.battle.warning);
    r.destroyShip(r.ships[1],'player');
    step(r,0);
    assert.equal(r.waveOwner.battle.warning.points.length,3);
    step(r,5);
    assert.deepEqual(r.ships.filter(h=>h.hull>0).map(h=>h.encounterSlot),[0,2,3,4]);
});

test('a mark-first kill cancels the pending reserve and orders the wingman out', () => {
    const s = fight(2,false,'veteran',undefined,4,'mark-first');
    const [mark,wing] = s.ships;
    assert.ok(mark.warrantMark && !wing.scout);
    step(s,4);
    assert.ok(!s.waveOwner.battle.warning);
    step(s,1);
    assert.equal(s.waveOwner.battle.warning.at,s.save.world.time+5);
    s.destroyShip(mark,'player');
    assert.equal(s.waveOwner,undefined);
    assert.equal(s.save.activeMissions.length,0);
    assert.equal(wing.breakOffAt,s.save.world.time+5);
    step(s,6);
    assert.equal(s.ships.length,2);
});

test('a pack restores all four fighters together and admits only the entire next group', () => {
    const start = fight(3,false,'ace',undefined,4,'pack');
    start.persistSave();
    const s = flight(start.save);
    step(s,0);
    assert.deepEqual(s.ships.map(h=>h.encounterSlot),[0,1,2,3]);
    step(s,25);
    for (const h of s.ships.slice(1,3)) s.destroyShip(h,'player');
    step(s,0);
    assert.ok(!s.waveOwner.battle.warning);
    s.destroyShip(s.ships[3],'player');
    step(s,0);
    assert.equal(s.waveOwner.battle.warning.points.length,3);
    step(s,5);
    assert.deepEqual(s.ships.filter(h=>h.hull>0).map(h=>h.encounterSlot),[0,4,5,6]);
    assert.ok(s.ships.slice(-3).every(h=>h.scout));
});

test('version two restores its exact scouts, fees and remaining roster', () => {
    const s = fight(3,false,'ace',undefined,2);
    const {plan} = s.waveOwner;
    s.destroyShip(s.ships[0],'player');
    s.persistSave();
    const r = flight(s.save);
    step(r,0);
    assert.deepEqual(r.waveOwner.plan,plan);
    assert.equal(r.ships.length,1);
    assert.equal(r.ships[0].encounterSlot,s.ships[1].encounterSlot);
});

test('tier III stages whole groups with one survivor and reloads all four active slots', () => {
    const s = fight(3,false,'ace',undefined,3);
    assert.equal(s.ships.length,3);
    assert.deepEqual(s.ships.map(h=>h.attackRole),['pressure','flank','pressure']);
    for(const h of s.ships){
        const away=h.position.map((v,i)=>v-s.save.player.position[i]);
        assert.ok(away.reduce((dot,v,i)=>dot+v*h.velocity[i],0)<0);
        assert.ok(Math.hypot(...h.velocity)>=h.speed);
    }
    for (const h of s.ships.slice(0,2)) s.destroyShip(h,'player');
    step(s,0);
    assert.equal(s.waveOwner.battle.warning.at,s.save.world.time+5);
    step(s,5);
    assert.equal(s.ships.filter(h=>h.hull>0).length,4);
    s.persistSave();
    const r = flight(s.save);
    step(r,0);
    step(r,0); // Restore at most three slots per dispatch.
    assert.equal(r.ships.length,4);
    assert.equal(r.ships.filter(h=>h.attackRole==='flank').length,1);
    assert.equal(r.waveOwner.escortCount,2);
    step(r,30);
    assert.ok(!r.waveOwner.battle.warning);
    for (const h of r.ships.slice(0,3)) r.destroyShip(h,'player');
    step(r,0);
    step(r,5);
    assert.deepEqual(r.ships.slice(-3).map(h=>h.encounterSlot),[0,7,8]);
    assert.equal(r.ships.filter(h=>h.hull>0).length,4);
});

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

test('version 3 tier I plans pin one Morrigan in the final group regardless of later danger', () => {
    for(const hullId of ['demon','scrapper'])for(const nest of [false,true]){
        const plan=warrantPlan({...job,hullId,nest,postedDanger:.2},1,1,3);
        assert.deepEqual(plan.groups[0].map(i=>plan.slots[i].hullId),['scrapper','scrapper']);
        assert.deepEqual(plan.groups[1].map(i=>plan.slots[i].hullId).sort(),['demon','scrapper']);
        assert.equal(plan.slots[0].hullId,hullId);
    }
    const s = fight(1,false);
    pirateKilled(s.save,'ace');
    const r = flight(s.save);
    assert.deepEqual(r.save.activeMissions[0].plan,s.waveOwner.plan);
});

test('a patrol warns immediately with one survivor and needs every ship', () => {
    const s = fight();
    assert.equal(s.ships.length,2);
    const [first,second] = s.ships;
    s.destroyShip(first,'player');
    step(s,0);
    assert.equal(s.waveOwner.battle.warning.at,s.save.world.time+5);
    step(s,4.9);
    assert.equal(s.ships.length,2);
    step(s,.1);
    const leader = s.ships[2];
    assert.equal(leader.encounterSlot,0);
    s.destroyShip(leader,'player');
    assert.equal(s.save.activeMissions.length,1);
    const before = s.save.player.credits;
    const bounty=second.bountyValue;
    s.ejectPilot(second);
    assert.equal(s.save.player.credits-before,15000+bounty);
    assert.equal(s.save.activeMissions.length,0);
    assert.equal(s.save.world.bountyKills.length,1);
});
test('a saved patrol warns after twenty seconds with two fighters still active', () => {
    const s = fight();
    step(s,19);
    assert.ok(!s.waveOwner.battle.warning);
    step(s,1);
    step(s,5);
    assert.equal(s.ships.length,3);
});
test('the 20-second timer starts on arrival and cannot split a three-fighter reserve', () => {
    for(const tier of [1,2]){
        const s=fight(tier,false,'veteran',undefined,3);
        step(s,19.99);
        assert.ok(!s.waveOwner.battle.warning);
        step(s,.01);
        if(tier===2){
            assert.ok(!s.waveOwner.battle.warning);
            s.destroyShip(s.ships[0],'player');
            step(s,1);
            assert.ok(!s.waveOwner.battle.warning);
            s.ejectPilot(s.ships[1]);
            step(s,0);
        }
        assert.equal(s.waveOwner.battle.warning.at,s.save.world.time+5);
        step(s,5);
        assert.equal(s.ships.filter(h=>h.hull>0&&!h.derelict).length,4);
    }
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

test('the mark arrives last, the four-fighter cap wins over the timer, and a late crew shot ends the job', () => {
    const s = fight(3,false,'ace',undefined,2);
    assert.equal(s.ships.length,2);
    step(s,30); step(s,5);
    assert.equal(s.ships.length,4);
    assert.ok(s.ships.every(h => h.scout && !h.missionId));
    step(s,40);
    assert.ok(!s.waveOwner.battle.warning);
    for(const i of [0,1]) s.destroyShip(s.ships[i],'player');
    step(s,0); step(s,5);
    assert.equal(s.ships.length,6);
    step(s,40);
    assert.ok(!s.waveOwner.battle.warning);
    for(const i of [2,3]) s.destroyShip(s.ships[i],'player');
    assert.equal(Object.keys(s.save.world.combatWrecks ?? {}).length,0);
    step(s,0); step(s,5);
    const mark = s.ships.find(h => h.missionId);
    assert.equal(mark.name,s.save.activeMissions[0].targetName);
    assert.equal(s.ships.filter(h => h.hull > 0).length,4);
    const cash = s.save.player.credits;
    s.destroyShip(mark,'hire-ejected');
    assert.equal(s.save.player.credits-cash,15000+mark.bountyValue);
    assert.equal(s.save.activeMissions.length,0);
    step(s,5);
    for (const h of s.ships.filter(h => h.hull>0)) s.updateShip(h,1/60);
    assert.ok(s.ships.every(h => h.hull<=0));
});

test('ejecting a warrant mark settles once and saves the pod separately from the hull', () => {
    const s = fight(1,false), mark=s.ships[0], before=s.save.player.credits, bounty=mark.bountyValue;
    s.ejectPilot(mark);
    assert.equal(s.save.player.credits,before+15000+bounty);
    assert.equal(s.save.activeMissions.length,0);
    assert.equal(s.save.player.stats.kills,1);
    const r=flight(s.save);
    restoreEjections(r);
    const hull=r.ships.find(h=>h.derelict);
    assert.ok(hull && !hull.pilot);
    assert.equal(r.pickups.length,1);
    r.destroyShip(hull,'player');
    assert.equal(r.save.player.stats.kills,1);
    assert.equal(r.save.player.credits,before+15000+bounty);
    r.updatePickups(1);
    r.collectPickup(r.pickups[0]);
    assert.equal(r.save.player.credits,before+15000+Math.round(bounty*1.2));
});
test('a legacy powered-down mark becomes an empty hull without another kill or bounty',()=>{
    const s=fight(1,false), mark=s.ships[0];
    mark.surrendered=mark.poweredDown=true;
    s.persistSave();
    const r=flight(s.save);
    step(r,0);
    const hull=r.ships.find(h=>h.derelict);
    assert.ok(hull && !hull.pilot && !hull.hostile);
    assert.equal(r.save.activeMissions.length,0);
    assert.equal(r.save.player.credits,s.save.player.credits+15000);
    r.destroyShip(hull,'player');
    assert.equal(r.save.player.stats.kills,0);
    assert.equal(r.save.player.credits,s.save.player.credits+15000);
});
test('a previously captured mark never repeats the warrant, bounty or loot',()=>{
    const s=fight(1,false);
    s.persistSave();
    const state=s.save.activeMissions[0].battle.survivors[0];
    state.captured=true;
    const r=flight(s.save);
    step(r,0);
    const hull=r.ships.find(h=>h.derelict);
    assert.ok(hull && hull.lootResolved && !hull.pilot);
    assert.equal(r.save.activeMissions.length,0);
    r.destroyShip(hull,'player');
    assert.equal(r.save.player.stats.kills,0);
    assert.equal(r.save.player.credits,s.save.player.credits);
    assert.equal(Object.keys(r.save.world.combatWrecks??{}).length,0);
});
test('a third-party kill fails a bounty and added scouts cannot jettison or yield salvage', () => {
    const s = fight(2,false);
    assert.ok(s.ejectPilot(s.ships[0]));
    s.destroyShip(s.ships[0],'player');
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
    s.visibleSpawnPosition = p => range(p) > 1850 ? p : undefined;
    let clock = 0;
    t.mock.method(performance,'now',() => clock += 2);
    step(s,0);
    step(s,9.5);
    assert.ok(!b.warning);
    step(s,.5);
    if (!b.warning) step(s,.5);
    assert.ok(b.warning && !b.warning.covered);
    assert.equal(Math.round(Math.hypot(...b.warning.point.map((v,i) => v-eye[i]))),1900);
    step(s,5);
    assert.equal(b.index,2);
});

test('a pilot in the Crucible east gallery gets a distant entry even without a clear sight line', () => {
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
    assert.ok(b.warning);
    const distance = Math.hypot(...b.warning.point.map((v,i)=>v-b.origin[i]));
    assert.ok(distance>=1500 && distance<=2000);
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
    for (const point of reserved) assert.ok(Math.hypot(...point.map((v,i) => v-eye[i])) >= 1500);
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

test('legacy gate guards keep their slots and only the leader can be an ace', () => {
    for (const tier of [1,2,3]) for (const count of [3,4,5]) {
        const plan = warrantPlan({...job,kind:'nest',escortCount:count},43,tier,2);
        assert.equal(plan.groups.flat().length,count+1);
        assert.deepEqual(plan.groups.at(-1),[count,0]);
        assert.equal(plan.slots.filter(s=>s.grade==='ace').length,1);
        assert.equal(plan.slots.filter(s=>s.scout).length,0);
        assert.equal(Math.max(...plan.groups.map(g=>g.length)),2);
    }
});
