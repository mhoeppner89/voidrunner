import test from 'node:test';
import assert from 'node:assert/strict';
import {career, hire, rig} from '../helpers/crew.mjs';
import {createNewSave} from '../../src/game/save.js';
import {createDroneUnit} from '../../src/game/droneData.js';
import {startBattle, tickBattle} from '../../src/game/careerWaves.js';
import {warrantPlan} from '../../src/game/warrantPlan.js';
import {startCrewSortie} from '../../src/game/careerCrew.js';
import {spawnCrew} from '../../src/game/crewFlight.js';
import {getTutorialQuest} from '../../src/game/tutorialCampaign.js';

test('a tutorial tow only credits Rin if she is flying and able to help',()=>{
    for(const stepId of ['survey-graveyard','paul-sos','rescue-paul','survey-carrier','hide-patrol','return-helix','mine-shardbelt','defeat-raider']){
        const save=createNewSave(42,{tutorial:true}), q=getTutorialQuest(save);
        q.stepId=stepId;
        const s=career(save), messages=[];
        s.ui.showToast=m=>messages.push(m);
        delete save.player.dockedAt;
        if(stepId==='mine-shardbelt'||stepId==='defeat-raider'){
            const rin=s.spawnCampaignCompanion('rin',[0,0,500],{placed:true});
            rin.poweredDown=stepId==='defeat-raider';
        }
        save.player.hull=0;
        s.recoverPlayer();
        assert.equal(messages.some(m=>/Rin/.test(m)),stepId==='mine-shardbelt',stepId);
        if(stepId!=='mine-shardbelt')assert.ok(messages.some(m=>/tug|Schlepper/.test(m)),stepId);
    }
});

const step = 1 / 60;
function warrantFlight(type, withWing = false) {
    const save = createNewSave(4242, {tutorial:false});
    if (withWing) rig(save, 'astra');
    const s = career(save), p = save.player, fleet = p.droneFleet;
    const drone = createDroneUnit('drone-unit-' + fleet.nextUnitId++, type);
    fleet.unitsById[drone.id] = drone;
    fleet.lockerIds.push(drone.id);
    assert.ok(s.setDroneBayMode(p.outfitting.loadouts[p.shipId].droneBays[0].bayId, type).ok);
    if (withWing) {
        hire(save);
        startCrewSortie(save, p.dockedAt);
    }
    p.dockedAt = undefined;
    p.position = [-30000, 200, -30000];
    save.world.time = 60;
    if (withWing) {
        spawnCrew(s);
        const ally = s.ships.find(h => h.crewPilot);
        ally.hull *= .6;
        ally.position = [-30000, 200, -29950];
    }
    const job = {id:'test', template:'screen', kind:'bounty', status:'active', origin:'helix', targetZone:'rook', targetName:'Red',
        pilot:{tier:'veteran', temperament:'steady'}, hullId:'scrapper', escortCount:1, postedDanger:.2, deadline:500};
    job.plan = warrantPlan(job, save.world.seed, 1);
    save.activeMissions.push(job);
    assert.ok(startBattle(s, job));
    for (let i = 0; i < 200; i++) {
        save.world.time += step;
        s.updatePdcDrones(step);
    }
    assert.equal(drone.state, 'escorting');
    s.destroyShip(s.ships.find(h=>h.encounterId===job.id),'player');
    // Placement searches up to eight bearings in 1 ms slices. A busy runner
    // can exhaust a slice on the first, now obstructed by the wreck.
    for (let i=0; i<8 && !job.battle.warning; i++) {
        tickBattle(s);
        if (!job.battle.warning) save.world.time += step;
    }
    assert.ok(job.battle.warning);
    assert.equal(job.battle.warning.at, save.world.time + 5);
    if (withWing) s.ships.find(h => h.crewPilot).velocity[0] = 50;
    const attacker = s.ships.find(h => h.hostile);
    s.damagePlayer(10000, 'weapons fire', true, {}, undefined, undefined, attacker.id);
    return {s, p, job, drone};
}

function advance(s, ticks) {
    for (let i = 0; i < ticks && !s.save.player.dockedAt; i++) s.updateSimulation(step, {});
}

test('a repair drone docks during death drift and a tow suspends the incoming warrant group', () => {
    const {s, p, job, drone} = warrantFlight('repair');
    const credits = p.credits;
    let receipt;
    s.ui.showDock = (_, dock, options) => { receipt = options.recovery; };
    advance(s, 120);
    assert.ok(s.deathTimer > 0);
    assert.equal(drone.state, 'stowed');
    advance(s, 10);
    assert.equal(p.dockedAt, 'helix');
    assert.equal(p.credits, credits - Math.max(500, Math.floor(credits * .15)));
    assert.equal(receipt.loss.kind, 'guns');
    assert.ok(receipt.loss.hull > 0 && receipt.loss.hull < 10000, 'exclude overkill');
    assert.equal(s.waveOwner, undefined);
    assert.equal(job.battle.warning, undefined);
    assert.ok(job.battle.suspendedAt);
    assert.equal(job.battle.survivors.filter(Boolean).length, 1);
    assert.ok(s.save.activeMissions.includes(job));
});

test('a repair drone can leave a moving wingman when combat freezes on pilot loss', () => {
    const {s, p, drone} = warrantFlight('repair', true);
    const ally = s.ships.find(h => h.crewPilot);
    assert.equal(drone.repairTargetId, ally.id);
    const initialSite = drone.repairSite;
    advance(s, 120);
    // A long route around the wingman's hull can outlast the death drift.
    assert.notEqual(drone.repairSite, initialSite);
    advance(s, 10);
    assert.equal(p.dockedAt, p.lastDockedAt);
    assert.equal(drone.state, 'stowed');
    assert.deepEqual(s.save.wing.deployed, []);
});

test('the tow stows a stranded PDC drone without replacing it or servicing it', () => {
    const {s, p, drone} = warrantFlight('pdc');
    drone.position[0] += 5000;
    drone.hull = 12;
    const ammo = drone.ammo;
    advance(s, 120);
    assert.equal(drone.state, 'returning');
    advance(s, 10);
    assert.equal(p.dockedAt, p.lastDockedAt);
    assert.equal(p.droneFleet.unitsById[drone.id], drone);
    assert.equal(drone.state, 'stowed');
    assert.equal(drone.hull, 12);
    assert.equal(drone.ammo, ammo);
    assert.ok(!s.pdcRecallReason);
});

test('a failed cleanup cannot strand the pilot or charge twice', t => {
    const {s, p} = warrantFlight('pdc');
    const error = new Error('story cleanup failed');
    s.leaveStorySite = () => { throw error; };
    const log = t.mock.method(console, 'error', () => {});
    const credits = p.credits;
    let shown, saved;
    s.ui.showDock = (_, dock, options) => {
        if (options?.recovery) throw new Error('receipt failed');
        shown = dock;
    };
    s.persistSave = () => { saved = p.dockedAt; };
    advance(s, 130);
    assert.equal(shown, 'helix');
    assert.equal(saved, 'helix');
    assert.ok(p.hull > 0);
    assert.equal(s.deathTimer, 0);
    assert.equal(p.credits, credits - Math.max(500, Math.floor(credits * .15)));
    assert.ok(log.mock.calls.some(call => call.arguments.includes(error)));
});
