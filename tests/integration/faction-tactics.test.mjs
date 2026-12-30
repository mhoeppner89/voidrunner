import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {session} from '../helpers/session.mjs';
import {regenerateCombatResources} from '../../src/game/combatResources.js';
import {updateShipAI} from '../../src/game/shipAI.js';
import {advanceFieldRoadmap, requestFieldRoadmap} from '../../src/game/fieldRoadmap.js';

const dt = 1/60;
const vector = values => new THREE.Vector3().fromArray(values);
function career() {
    const s = session();
    s.arena = null;
    s.hyperdriveInterceptIds = new Set();
    s.tmpRadarPlayer = new THREE.Vector3();
    s.tmpRadarPos = new THREE.Vector3();
    s.tmpCollide = new THREE.Vector3();
    s.tmpEuler = new THREE.Euler();
    s.announceSearchStart = () => {};
    s.inspectionsSuspended = true;
    s.ui.pushSensor = () => {};
    s.tacticalBark = () => {};
    return s;
}
function fighter(s, faction, position, role = 'patrol') {
    const ship = s.spawnShip(role, position, undefined, undefined, {tier:'veteran', temperament:'steady'},
        {faction, hullId:'talon', placed:true, physical:true});
    ship.velocity.fill(0);
    ship.rotation = [0,0,0,1];
    ship.combatFit.turrets = [];
    for (const rack of ship.combatFit.racks) rack.missiles = 0;
    s.npcFlightStats(ship);
    return ship;
}
function step(s, h) {
    h.fireCooldown -= dt;
    regenerateCombatResources(h,h.combatFit.resources,dt,h.shieldDelay);
    updateShipAI(s, h, dt);
    s.resolveNpcCollisions(h);
}
function rock(x, z, radius) {
    return {id:'rock',shape:'asteroid',x,y:0,z,radius,collisionRadius:radius,losRadius:radius};
}
function pair(s, faction, positions) {
    const pirate = faction === 'pirates';
    const lead = fighter(s, faction, positions[0], pirate ? 'pirate' : 'patrol');
    const wing = fighter(s, faction, positions[1], pirate ? 'escort' : 'patrol');
    for (const h of [lead,wing]) Object.assign(h,{hostile:true,memoryHunter:!pirate});
    if (pirate) s.stageRaid(lead,[wing],s.careerRegionAt(),()=>.5,false,2);
    s.stageHunterGroup(lead,[wing]);
    return [lead,wing];
}

test('Concord hunters cut across a moving contact, separate and both enter firing range', t => {
    const s = career(), [lead,wing] = pair(s,'concord',[[0,0,760],[35,0,795]]);
    s.save.player.velocity[0] = 32;
    let cutoff = 0, separation = 0;
    for (let i=0; i<900; i++) {
        s.save.world.time = i*dt;
        s.save.player.position[0] = 32*i*dt;
        step(s,lead);
        step(s,wing);
        if (wing.combatPlan?.interceptRole === 'cutoff') {
            cutoff++;
            assert.equal(lead.combatPlan?.interceptRole,undefined);
            separation = Math.max(separation,wing.position[0]-lead.position[0]);
        }
        if (lead.lastCombatShotAt && wing.lastCombatShotAt) break;
    }
    t.diagnostic(JSON.stringify({cutoff,separation,lead:lead.lastCombatShotAt,wing:wing.lastCombatShotAt}));
    assert.ok(cutoff>60 && separation>65);
    assert.ok(lead.lastCombatShotAt && wing.lastCombatShotAt);
});

test('the flanking pirate covers a demand without firing and breaks off on compliance', () => {
    const s = career(), [lead,wing] = pair(s,'pirates',[[0,0,440],[45,0,465]]);
    s.sayPilotLine = () => true;
    s.beginMug(lead,[wing],{kind:'credits',amount:100});
    for(let i=0;i<120;i++){
        s.save.world.time=i*dt;
        step(s,lead);
        step(s,wing);
    }
    assert.equal(wing.combatPlan?.interceptRole,'contain');
    assert.ok(wing.position[0]-lead.position[0]>55);
    assert.equal(s.projectileCounter,0);
    s.standDownMug(lead);
    for(const h of [lead,wing]){
        assert.ok(h.standingDown && !h.hostile);
        assert.equal(s.resolveShipTarget(h),undefined);
    }
});

test('a raid escort outside the solo ambush roll conceals itself and springs only on a real shot', t => {
    const s = career();
    s.activeInstanceId = 'shardbelt';
    s.obstacles = [rock(120,160,60)];
    requestFieldRoadmap(s,[0,0,0]);
    advanceFieldRoadmap(s,Infinity);
    const [lead,wing] = pair(s,'pirates',[[-240,0,225],[50,0,230]]);
    lead.passPhase = 0;
    wing.passPhase = 5;
    wing.rotation = new THREE.Quaternion().setFromUnitVectors(vector([0,0,-1]),vector([1,0,1]).normalize()).toArray();
    const events=[];
    s.onFieldTactic = (h,kind) => events.push([h.id,kind,s.save.world.time]);
    let hidden=0;
    for(let i=0;i<720;i++){
        s.save.world.time=i*dt;
        s.save.player.position[2]=30*i*dt;
        s.save.player.velocity[2]=30;
        step(s,lead);
        step(s,wing);
        if (wing.fieldTactic?.kind==='ambush' && wing.fieldTactic.holdUntil && !s.shipTracksPlayer(wing)) {
            hidden++;
            assert.ok(s.lineBlocked(vector(wing.position),vector(s.save.player.position)));
            assert.notEqual(wing.lastCombatShotAt,s.save.world.time);
        }
        if(events.at(-1)?.[1]==='spring') break;
    }
    t.diagnostic(JSON.stringify({events,hidden,lead:lead.lastCombatShotAt,wing:wing.lastCombatShotAt}));
    assert.ok(hidden>=30);
    assert.deepEqual(events.map(([id,event])=>[id,event]),[[wing.id,'ambush'],[wing.id,'spring']]);
    assert.ok(s.shipTracksPlayer(wing) && lead.lastCombatShotAt>0);
    assert.equal(wing.lastCombatShotAt,events.at(-1)[2]);
    assert.equal(wing.combatBumpAt,undefined);
});

function guardFight() {
    const s=career();
    s.save.player.position=[1200,0,300];
    const guard=fighter(s,'alliance',[0,0,300]), ally=fighter(s,'alliance',[110,0,300]);
    const near=fighter(s,'pirates',[-90,0,215],'pirate'), attacker=fighter(s,'pirates',[70,0,5],'pirate');
    guard.targetId=near.id;
    Object.assign(ally,{shield:0,combatThreatId:attacker.id,combatThreatUntil:2});
    return {s,guard,ally,near,attacker};
}
test('League patrol breaks its current lock to cover an exposed ally and both shoot the attacker', t => {
    const {s,guard,ally,attacker}=guardFight();
    for(let i=0;i<200;i++){
        s.save.world.time=i*dt;
        step(s,guard);
        step(s,ally);
        if(!i)assert.equal(guard.npcTargetReason,'protect');
        if(guard.lastCombatShotAt && ally.lastCombatShotAt)break;
    }
    t.diagnostic(JSON.stringify({guard:guard.lastCombatShotAt,ally:ally.lastCombatShotAt}));
    for(const ship of [guard,ally]){
        assert.equal(ship.targetId,attacker.id);
        assert.ok(ship.lastCombatShotAt);
    }
});
test('support orders respect cover, surrender, personal threats and scripted flights', () => {
    for(const blocked of ['rock','dark','surrender','threat','fleet','tutorial','distress','arena','squad']){
        const {s,guard,near,attacker}=guardFight();
        if(blocked==='rock')s.obstacles=[rock(35,150,30)];
        if(blocked==='dark'){
            attacker.position[2]=-550;
            assert.equal(s.canSee(guard.position,attacker.position,true,0,attacker.speed,attacker,guard),false);
        }
        if(blocked==='surrender')attacker.surrendered=true;
        if(blocked==='threat')Object.assign(guard,{combatThreatId:near.id,combatThreatUntil:2});
        if(blocked==='fleet')guard.fleetId='fleet';
        if(blocked==='tutorial')guard.tutorialPatrol=true;
        if(blocked==='distress')guard.distressEventId='test';
        if(blocked==='arena')s.arena={run:true};
        if(blocked==='squad')s.squad={};
        s.resolveShipTarget(guard);
        assert.equal(guard.targetId,near.id,blocked);
    }
});

test('a healthy League patrol joins a confirmed burst, then releases a surrender immediately', () => {
    const {s,guard,ally,near,attacker}=guardFight();
    ally.shield=ally.maxShield;
    ally.targetId=attacker.id;
    assert.equal(s.resolveShipTarget(guard).position.x,near.position[0]);
    for(let i=0;i<120&&!ally.lastCombatShotAt;i++){
        s.save.world.time=i*dt;
        step(s,ally);
    }
    assert.equal(ally.lastPatrolShot,attacker.id);
    s.save.world.time+=.45;
    s.resolveShipTarget(guard);
    assert.equal(guard.npcTargetReason,'focus');
    assert.equal(guard.targetId,attacker.id);
    attacker.surrendered=true;
    s.resolveShipTarget(guard);
    assert.equal(guard.targetId,near.id);
});

test('a jump fix alone cannot trigger a coordinated interception', () => {
    const s = career(), [lead,wing] = pair(s,'concord',[[0,0,760],[35,0,795]]);
    s.save.player.dark=true;
    s.playerExposureRange=()=>10;
    for(let i=0;i<60;i++){
        s.save.world.time=i*dt;
        step(s,lead);
        step(s,wing);
        assert.equal(wing.combatPlan?.interceptRole,undefined);
    }
    assert.ok(wing.entryIntelUntil>s.save.world.time && !wing.radioClearSeconds);
    assert.equal(s.projectileCounter,0);
});
