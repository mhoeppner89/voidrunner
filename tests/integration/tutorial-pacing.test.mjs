import assert from 'node:assert/strict';
import {test} from 'node:test';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {isTutorialGuided,tutorialContentUnlocked,tutorialGateOpen,TUTORIAL_STEPS} from '../../src/game/tutorialCampaign.js';
import {storyReadiness, playerStrengthValue} from '../../src/game/playerStrength.js';
import {LOCATIONS} from '../../src/game/data.js';

test('guided stages suppress ambient combat, while the earning interval restores normal career encounters',()=>{
 for(const step of Object.keys(TUTORIAL_STEPS).filter(s=>!['earn-standing','meet-cairn','rin-cairn','complete'].includes(s))){const {save,session}=tutorialFixture(step);assert.equal(isTutorialGuided(save),true);assert.equal(session.combatEncounterScale(),0);assert.equal(session.spawnHyperdriveIntercept(),false);}
 const {save,quest,session}=tutorialFixture('earn-standing');quest.flags.openWorld=true;session.combatCalmFactor=()=>1;assert.equal(tutorialContentUnlocked(save),true);assert.equal(session.combatEncounterScale(),1);assert.equal(tutorialGateOpen(save),false);
 for(const step of ['meet-cairn','rin-cairn']){const open=tutorialFixture(step);open.quest.flags.openWorld=true;open.session.combatCalmFactor=()=>1;
  assert.equal(isTutorialGuided(open.save),false,step+' keeps accepted board work alive on the way to Cairn');assert.equal(open.session.combatEncounterScale(),1);}
});
test('Mara’s call uses prologue readiness and waits for quiet flight',()=>{
 const {save,quest,session}=tutorialFixture('earn-standing');const calls=[];session.playTutorialBriefing=id=>calls.push(id);quest.flags.openWorld=true;assert.ok(storyReadiness(save.player)<50000);session.queueTutorialMaraCall();assert.equal(quest.stepId,'earn-standing');
 save.player.credits=100000;assert.ok(storyReadiness(save.player)>=50000);session.ui.isModalOpen=true;session.queueTutorialMaraCall();assert.equal(quest.stepId,'earn-standing');session.ui.isModalOpen=false;
 session.activeRace={state:'running'};session.queueTutorialMaraCall();assert.equal(quest.stepId,'earn-standing','story waits until the borrowed race hull is returned');session.activeRace=null;
 session.ships=[{hostile:true,hull:100,position:[...save.player.position]}];session.queueTutorialMaraCall();assert.equal(quest.stepId,'earn-standing');session.ships=[];session.queueTutorialMaraCall();assert.equal(quest.stepId,'meet-cairn');assert.deepEqual(calls,['mara-cairn']);session.queueTutorialMaraCall();assert.equal(calls.length,1);
});
test('both gate entry paths stay closed until Rin’s Cairn conversation',()=>{
 const {save,quest,session}=tutorialFixture('earn-standing');session.setHyperdriveStatus=()=>{};
 const gate=LOCATIONS['verge-meridian-point'];assert.equal(session.startGalaxyJump(gate),false);assert.equal(session.beginGalaxyGateTransition(gate),false);
 quest.flags.gateOpen=true;session.requestDroneDeparture=()=>false;assert.equal(tutorialGateOpen(save),true);assert.equal(session.startGalaxyJump(gate),false,'the normal drone-recall gate still applies');
});
test('docked preparation cannot be bypassed by launching',async()=>{
 const {save,session}=tutorialFixture('mining-contract');save.player.dockedAt='vesper';assert.equal(await session.launch(),false);
});
test('opening departure reports missing keys without changing the quest or preparing flight',async()=>{
 const {save,quest,session}=tutorialFixture();const messages=[];
 session.ui.showLaunchBlocked=message=>messages.push(message);
 session.prepareDockedFlightRuntime=()=>{throw Error('Blocked launch prepared flight');};
 for(let i=0;i<2;i++)assert.equal(await session.launch(),false);
 assert.equal(messages.length,2);assert.match(messages[0],/keys|Schlüssel/);
 assert.equal(save.player.dockedAt,'helix');assert.equal(quest.stepId,'meet-family');assert.ok(!session.launchPreparing);
});
test('failed flight preparation releases the launch lock for another attempt',async()=>{
 const {session}=tutorialFixture('launch-helix');session.save.player.cargo.food=16;session.flightPrepared=false;
 session.prepareDockedFlightRuntime=async()=>{throw Error('Expected preparation failure');};
 await assert.rejects(session.launch(),/Expected preparation failure/);assert.equal(session.launchPreparing,false);
 session.prepareDockedFlightRuntime=async()=>false;assert.equal(await session.launch(),false);assert.equal(session.launchPreparing,false);
});
test('while the gate is closed every starting-system board posts only local work, and opens up with the gate',async()=>{
 const {missionAvailableThroughGate,refreshMissionOffers}=await import('../../src/game/missions.js');
 const {SYSTEMS}=await import('../../src/game/galaxy.js');
 const {save,quest}=tutorialFixture('earn-standing');quest.flags.openWorld=true;quest.flags.gateOpen=false;
 const home=LOCATIONS.helix.systemId,boards=SYSTEMS[home].locationIds.filter(id=>LOCATIONS[id].services?.missions);
 for(const time of [4000,9000,15000]){
  save.world.time=time;refreshMissionOffers(save,true);
  for(const id of boards){
   const work=save.world.offers[id].filter(o=>o.kind!=='race');
   assert.ok(work.length>=5,`${id} at ${time}s posts a full board`);
   for(const offer of work)assert.ok(missionAvailableThroughGate(save,offer,id),`${id} ${offer.kind} → ${offer.destination??offer.targetZone} stays in ${home}`);
  }
 }
 quest.flags.gateOpen=true;refreshMissionOffers(save,true);
 assert.ok(boards.some(id=>save.world.offers[id].some(o=>[o.destination,o.targetZone].some(l=>l&&LOCATIONS[l].systemId!==home))),'an open gate brings outbound work back');
});

test('repricing starter lasers and paid upgrades leaves Mara’s threshold at the same earnings',()=>{
 const {save,quest,session}=tutorialFixture('earn-standing');
 quest.flags.openWorld=true;
 const p=save.player;
 p.credits=80000;
 assert.ok(playerStrengthValue(p)>50000);
 assert.equal(storyReadiness(p),45050);
 session.queueTutorialMaraCall();
 assert.equal(quest.stepId,'earn-standing');
 const purchase=session.inventoryCommand('buy',{baseId:'shield-mk2',tier:1,mountId:'wayfarer-utility-0'});
 assert.ok(purchase.ok);
 assert.equal(p.credits,66000);
 assert.equal(storyReadiness(p),49050,'the old 8000 upgrade added 4000 after spending cash');
 p.credits+=1898;
 session.queueTutorialMaraCall();
 assert.equal(quest.stepId,'earn-standing');
 p.credits+=2;
 session.queueTutorialMaraCall();
 assert.equal(quest.stepId,'meet-cairn');
});
