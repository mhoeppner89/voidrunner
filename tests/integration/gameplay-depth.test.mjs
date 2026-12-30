import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../../vendor/three.module.min.js';
import {session} from '../helpers/session.mjs';
import {hydrateSave} from '../../src/game/save.js';
import {acceptMission,generateMissionOffers} from '../../src/game/missions.js';
import {makeCareerWreck} from '../../src/game/careerLoot.js';
import {beforeMemoryJump,checkpointRival,rememberPilot,scheduleMemoryArrival,tickMemory,spawnRival,patrolGreeting} from '../../src/game/careerMemory.js';
import {planTerrainFlank} from '../../src/game/combatTactics.js';
import {LOCATIONS} from '../../src/game/data.js';
import {TUTORIAL_QUEST_ID} from '../../src/game/tutorialCampaign.js';
import {stationVisualSurfaceRadius} from '../../src/game/stationTraffic.js';

function flight(){
    const s=session();s.arena=undefined;s.save.player.systemId='meridian';
    s.lines=[];s.sayPilotLine=(ship,line)=>{s.lines.push([ship.name,line]);return true;};
    s.shipTracksPlayer=()=>true;s.lineBlocked=()=>false;
    s.persistSave=()=>true;s.lostTargetId=null;s.wreckNodes=[];s.hyperdriveInterceptIds=new Set();
    s.renderer.spawnHyperdriveStreak=(p,v,color,id)=>(s.departures??=[]).push(id);
    return s;
}
const pirate=s=>s.spawnShip('pirate',[0,0,-250],undefined,'Ash Moth',{tier:'ace',temperament:'steady'},{hullId:'scrapper',placed:true});
test('backup waits for real fighting, excludes a warrant, jumps out 15 seconds later, and has a five minute cooldown',()=>{
    const s=flight(),p=s.save.player,w=s.save.world;
    p.reputation.concord=45;const enemy=pirate(s);enemy.targetId='player';enemy.missionId='case';
    s.save.activeMissions.push({id:'case',kind:'bounty'});
    const at=time=>{w.time=time;tickMemory(s);};
    at(0);at(19);at(20);assert.equal(s.ships.length,1);
    delete enemy.missionId;s.activeRace={};at(21);delete s.activeRace;at(22);at(41);assert.equal(s.ships.length,1);
    at(42);assert.equal(s.ships.filter(x=>x.backup && x.targetId===enemy.id && x.jumpArrivalAt===42).length,2);
    at(90);assert.equal(s.ships.length,3);enemy.hull=0;at(91);at(105);assert.equal(s.departures,undefined);
    at(106);assert.equal(s.departures.length,2);at(107);
    const again=pirate(s);again.targetId='player';at(110);at(140);assert.equal(s.ships.length,4);
    at(342);assert.equal(s.ships.filter(x=>x.backup && x.hull>0).length,2);
});
test('hunter pairs honor the arrival roll, grace period, docking approach, and existing encounters',()=>{
    const s=flight(),p=s.save.player,w=s.save.world;p.reputation.concord=-100;w.time=10;
    scheduleMemoryArrival(s,false,()=>.5);assert.equal(w.memoryArrival,null);
    scheduleMemoryArrival(s,false,()=>.2);assert.equal(w.memoryArrival.at,46);
    w.time=45;tickMemory(s);assert.equal(s.ships.length,0);
    const port=LOCATIONS['gatehouse-twelve'];
    p.position=[...port.position];p.position[0]+=stationVisualSurfaceRadius(port.id)+190;
    w.time=46;tickMemory(s);assert.equal(s.ships.length,0);
    p.position=[0,0,0];scheduleMemoryArrival(s,false,()=>0);const other=pirate(s);w.time+=30;tickMemory(s);assert.equal(s.ships.length,1);
    other.hull=0;s.autopilot=true;scheduleMemoryArrival(s,false,()=>0);w.time+=30;tickMemory(s);
    assert.equal(s.ships.filter(h=>h.memoryHunter && h.targetId==='player' && h.hostile).length,2);
    assert.match(s.lines.at(-1)[1],/Hestia/);
});
test('friendly patrols hail once and a neutral patrol stays silent',()=>{
    const s=flight(),ship=s.spawnShip('patrol',[0,0,-120]);ship.proxRng=()=>0;
    patrolGreeting(s,ship);assert.equal(s.lines.length,0);
    s.save.player.reputation.concord=30;patrolGreeting(s,ship);patrolGreeting(s,ship);
    assert.equal(s.lines.length,1);assert.match(s.lines[0][1],/Hestia/);
});
test('rival birth and return gates survive save import and never reroll the pinned pilot',()=>{
    const s=flight(),ship=pirate(s),w=s.save.world;ship.targetId='player';
    ship.playerHullDamage=ship.maxHull*.49;assert.equal(rememberPilot(s,ship,'fled'),false);
    ship.playerHullDamage=ship.maxHull*.5;s.activeRace={};assert.equal(rememberPilot(s,ship,'fled'),false);
    delete s.activeRace;ship.missionId='pinned-ace';s.save.activeMissions.push({id:'pinned-ace',kind:'bounty'});
    ship.crippled=true;ship.voiceId='pirate-veteran-b';assert.ok(rememberPilot(s,ship,'fled'));ship.hull=-1;
    assert.equal(w.rival.originalWarrant,'pinned-ace');assert.equal(s.save.activeMissions[0].escapedVisit,true);
    s.save.activeMissions.length=0;
    const loaded=hydrateSave(JSON.parse(JSON.stringify(s.save)));assert.equal(loaded.world.rival.callsign,'Ash Moth');assert.equal(loaded.world.rival.voiceId,'pirate-veteran-b');
    const old=JSON.parse(JSON.stringify(s.save));delete old.world.rival;assert.equal(hydrateSave(old).world.rival,null);
    old.world.rival={gun:{}};assert.equal(hydrateSave(old).world.rival,null);
    s.save.player.systemId='redwake';scheduleMemoryArrival(s,false,()=>0);assert.equal(w.memoryArrival,null);
    scheduleMemoryArrival(s,false,()=>0);assert.equal(w.memoryArrival.kind,'rival');
    s.missionCommsActive=()=>true;tickMemory(s);assert.equal(w.rival.meetings,1);
    s.missionCommsActive=()=>false;scheduleMemoryArrival(s,false,()=>0);tickMemory(s);
    const lead=s.ships.find(pilot=>pilot.rival && pilot.hull>0);assert.ok(lead.noSurrender);
    assert.equal(lead.rivalWing.length,1,'a pilot who had to run comes back with help');
    assert.equal(w.rival.gun.tier,2,'the saved prize still progresses');
    assert.ok(lead.equipmentRecords.every(e=>e.item.tier===1),'the fitted prize respects the Balor hull cap');
    assert.equal(lead.voiceId,ship.voiceId);assert.equal(lead.hullId,ship.hullId);assert.equal(lead.portraitIndex,ship.portraitIndex);assert.match(s.lines.at(-1)[1],/Meridian/);
    lead.velocity=[3,0,-12];lead.gunWear=.1;checkpointRival(s,lead);
    const again=hydrateSave(JSON.parse(JSON.stringify(s.save)));assert.equal(again.world.rival.active.hull,lead.hull);
    const resumed=flight();resumed.save=again;tickMemory(resumed);
    const restored=resumed.ships.find(pilot=>pilot.rival);
    assert.deepEqual(restored.velocity,lead.velocity);assert.deepEqual(restored.rotation,lead.rotation);
    assert.equal(restored.voiceId,ship.voiceId);assert.equal(restored.gunWear,.1);assert.equal(again.world.rival.meetings,2);
    lead.targetId=undefined;s.shipTracksPlayer=()=>false;beforeMemoryJump(s);lead.hull=-1;
    assert.equal(w.rival.lastKind,'player-ran');assert.equal(w.rival.lastSystem,'redwake');
    scheduleMemoryArrival(s,false,()=>0);assert.equal(w.memoryArrival,null);
    w.time+=600;scheduleMemoryArrival(s,false,()=>0);assert.equal(w.memoryArrival.kind,'rival');
});
test('promotion casts a rival from its own temperament and preserves a legacy return voice',()=>{
    for(const [temperament,actor] of Object.entries({aggressive:'pirate-veteran-a',steady:'pirate-veteran-b',
        flamboyant:'pirate-ace-b',timid:'pirate-timid-a'})){
        const s=flight(),ship=s.spawnShip('pirate',[0,0,-250],undefined,'Rival',{tier:'veteran',temperament},{hullId:'scrapper'});
        assert.ok(rememberPilot(s,ship,'player-ran'));
        assert.equal(ship.voiceId,actor);
        assert.equal(spawnRival(s,[0,0,-250]).voiceId,actor);
        const old=hydrateSave(JSON.parse(JSON.stringify(s.save)));
        old.world.rival.voiceId='pirate-ace-a';
        const resumed=flight();resumed.save=old;
        assert.equal(spawnRival(resumed,[0,0,-250],undefined,true).voiceId,'pirate-ace-a');
    }
});
test('a returning warrant has the same pilot and pays once with the actual fitted gun',()=>{
    const s=flight(),w=s.save.world,ship=pirate(s);
    ship.targetId='player';assert.ok(beforeMemoryJump(s));assert.equal(w.rival.lastKind,'player-ran');ship.hull=-1;
    const second=spawnRival(s,[0,0,-1500]);assert.equal(w.rival.meetings,2);
    const offers=generateMissionOffers('gatehouse-twelve',s.save);
    const warrants=offers.filter(x=>x.rival);assert.equal(warrants.length,1);
    assert.deepEqual(warrants[0].pilot,{tier:'ace',temperament:'steady'});
    assert.equal(LOCATIONS[warrants[0].targetZone].systemId,'meridian');
    w.offers['gatehouse-twelve']=offers;assert.ok(acceptMission(s.save,'gatehouse-twelve',warrants[0].id).ok);
    rememberPilot(s,second,'player-ran');second.hull=-1;
    const zone=LOCATIONS[warrants[0].targetZone];
    s.save.player.position=[...zone.position];
    if(zone.kind==='station')s.save.player.position[0]+=stationVisualSurfaceRadius(zone.id)+300;
    s.updateBountySpawns();
    const third=s.ships.find(pilot=>pilot.rival && pilot.hull>0);assert.equal(third.rivalWing.length,1);
    checkpointRival(s,third);
    const resumed=flight();resumed.save=hydrateSave(structuredClone(s.save));
    const wing=spawnRival(resumed,third.position,undefined,true).rivalWing[0];
    assert.equal(wing.hullId,third.rivalWing[0].hullId);
    assert.equal(wing.livery,w.rival.active.wing[0].paint);
    const fitted=third.equipmentRecords.find(e=>e.key==='guns').item;
    const balance=s.save.player.credits;
    s.destroyShip(third,'player');
    assert.equal(w.rival,null);assert.equal(third.bountyValue,675);
    assert.deepEqual(w.deeds.map(d => [d.kind,d.name]), [['rival',third.name]]);
    assert.equal(s.save.player.credits-balance,warrants[0].reward+675);
    assert.equal(s.save.activeMissions.length,0);
    assert.equal(third.missionId,warrants[0].id);assert.equal(third.prizeGunId,fitted.id);
    const wreck=Object.values(w.combatWrecks).find(box=>box.prize);assert.ok(wreck);
    assert.deepEqual(wreck.contents.find(e=>e.id===fitted.id).item,{...fitted,recovered:true,factory:false,location:{kind:'wreck'}});
    assert.equal(makeCareerWreck(s,third),null);
});
test('shielded nose hits leave guns intact and damage doubles the next actual mount interval',()=>{
    const s=flight(),ship=pirate(s);ship.noSurrender=true;ship.rotation=[0,0,0,1];
    const hit=()=>s.damageShip(ship,ship.maxHull*.2,'player',ship.position,{kind:'pulse'},[0,0,-350],true);
    ship.shield=ship.maxHull;hit();assert.equal(ship.gunsDamaged,undefined);
    ship.shield=0;hit();assert.equal(ship.gunsDamaged,true);
    const fit=ship.combatFit;ship.targetId=undefined;s.playWorldSound=()=>{};s.save.world.time=20;
    const sample=damaged=>{
        ship.gunsDamaged=damaged;fit.fireAt[0]=0;ship.energy=fit.stats.energyCapacity;
        s.fireNpcGun(ship,new Vector3(0,0,-1),{index:0});
        return fit.fireAt[0]-s.save.world.time;
    };
    const normal=sample(false);assert.ok(normal>0);assert.ok(Math.abs(sample(true)-2*normal)<1e-8);
});

test('the tutorial gate, Arena and races exclude outlaw encounters and pilot memory',()=>{
    const s=flight(),ship=pirate(s);
    s.save.player.reputation.concord=-100;ship.targetId='player';
    for(const mode of ['arena','race','tutorial']){
        s.arena=mode==='arena'?{}:undefined;s.activeRace=mode==='race'?{}:undefined;
        if(mode==='tutorial')s.save.quests=[{id:TUTORIAL_QUEST_ID,flags:{},stepId:'fly-vesper'}];
        scheduleMemoryArrival(s,false,()=>0);assert.equal(s.save.world.memoryArrival,null,mode);
        assert.equal(rememberPilot(s,ship,'killed-player'),false,mode);
    }
});
test('a veteran who destroys the pilot is remembered on the actual lethal hit',()=>{
    const s=flight(),ship=pirate(s),p=s.save.player;
    p.hull=2;p.shield=0;
    s.damagePlayer(100,'weapons fire',false,{},undefined,undefined,ship.id);
    assert.equal(s.save.world.rival.lastKind,'killed-player');
    assert.equal(s.save.world.rival.callsign,ship.name);
});

test('one attacking wingman crosses the mark while the pilot keeps firing',()=>{
    const s=flight(),mark=pirate(s),p=s.save.player;
    const wing=s.spawnShip('patrol',[40,0,-30]),other=s.spawnShip('patrol',[-35,0,-25]);
    p.currentTargetId=mark.id;
    const target=new Vector3(...mark.position);
    const team={members:[wing,other],leader:wing};
    for(const pilot of team.members)Object.assign(pilot,{arenaRunWingman:true,wingOrder:'aggressive',targetId:mark.id,fireRange:450});
    const attempt=pilot=>planTerrainFlank(s,pilot,{position:new Vector3(...pilot.position),visible:true,
        targetVelocity:new Vector3(8,0,0),recovery:{active:false}},team,target,s.save.world.time);
    attempt(wing);assert.ok(!wing.fieldTactic?.kind);
    Object.assign(s,{lastPlayerGunMark:mark.id,lastPlayerGunAt:s.save.world.time,lastPlayerGunRange:450});
    attempt(wing);attempt(other);
    assert.equal(wing.fieldTactic?.kind,'flank');assert.equal(wing.fieldTactic.bait,p);
    assert.ok(!other.fieldTactic?.kind);
    const endpoint=new Vector3(...wing.fieldTactic.route.at(-1)).sub(target);
    assert.ok(endpoint.dot(new Vector3(...p.position).sub(target))<0);
});
