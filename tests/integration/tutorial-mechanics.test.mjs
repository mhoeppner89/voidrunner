import {SURVEY_FIXES} from '../../src/game/mourningCorridors.js';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {loadoutFor} from '../../src/game/outfitting.js';
import {equipmentBaseId} from '../../src/game/equipmentCatalog.js';
import {weaponForOutfit} from '../../src/game/weapons.js';
import {hydrateSave} from '../../src/game/save.js';
import {completeMissionsAtDock} from '../../src/game/missions.js';
import {TUTORIAL_MINING_CONTRACT_ID} from '../../src/game/tutorialCampaign.js';
import {quoteCommodityTrade} from '../../src/game/economy.js';

test('the opening max purchase tracks the complete load and sells it profitably in one transaction',()=>{
 const {save,quest,session}=tutorialFixture('buy-supplies'),p=save.player,before=p.credits;
 const quote=quoteCommodityTrade(save,'helix','food','buy',999);assert.ok(quote.quantity>=16);const count=quote.quantity;
 const bought=session.trade('buy','food',999);assert.equal(bought.quantity,count);assert.equal(bought.total,count*80);assert.equal(quest.stepId,'launch-helix');assert.equal(quest.flags.deliveryRequired,count);
 quest.stepId='sell-supplies';p.dockedAt='vesper';const sale=session.trade('sell','food',999);assert.equal(sale.quantity,count);assert.equal(sale.total,count*175);assert.equal(p.credits-before,count*95);assert.equal(quest.stepId,'fit-upgrade');
 assert.equal(quoteCommodityTrade(save,'vesper','food','buy',count).total,sale.total);
});
test('the reactor gift fits through the real equipment transaction, free and exactly once',()=>{
 const {save,quest,session}=tutorialFixture('fit-upgrade');save.player.dockedAt='vesper';session.syncWeaponProjection=()=>{};
 session.ensureTutorialEquipment();session.ensureTutorialEquipment();const draft=loadoutFor(save.player);draft.utility[draft.utility.indexOf(null)]='sustained-reactor';
 const before=save.player.credits,quote=session.previewOutfitting(save.player.shipId,draft);assert.ok(quote.ok,quote.code);
 assert.ok(session.applyOutfitting(quote).ok);assert.equal(save.player.credits,before);assert.equal(quest.stepId,'mining-contract');
 const restored=tutorialFixture('mining-contract',hydrateSave(JSON.parse(JSON.stringify(save))));restored.session.ensureTutorialEquipment();
 assert.equal(Object.values(loadoutFor(restored.save.player).utility).filter(id=>equipmentBaseId(id)==='sustained-reactor').length,1);
});
test('the bar contract requires Rin, tracks real extraction, pays normally and cannot be discarded mid-lesson',()=>{
 const {save,quest,session}=tutorialFixture('mining-contract');save.player.dockedAt='vesper';session.setMissionNavigation=()=>{};session.ensureTutorialMiningContract();
 assert.equal(session.acceptMission(TUTORIAL_MINING_CONTRACT_ID).ok,false);
 session.talkToNpc('rin-vek');assert.ok(session.acceptMission(TUTORIAL_MINING_CONTRACT_ID).ok);assert.equal(quest.stepId,'mine-shardbelt');assert.equal(session.discardMission(TUTORIAL_MINING_CONTRACT_ID).ok,false);
 const m=save.activeMissions[0];assert.equal(m.quantity,6);assert.equal(m.deposit,0);assert.equal(m.deadline,null);
 save.player.cargo[m.commodity]=6;assert.equal(completeMissionsAtDock(save,'vesper').length,0,'bought cargo cannot clear a claim');
 session.recordClaimMining(m.claimNodeId,6);const before=save.player.credits;assert.equal(completeMissionsAtDock(save,'vesper').length,1);assert.equal(save.player.credits-before,3000);
 assert.equal(completeMissionsAtDock(save,'vesper').length,0,'no duplicate settlement');
});
test('PDC switching moves the real mining drones to cargo without deleting them or opening another bay',()=>{
 const {save,quest,session}=tutorialFixture('fit-pdc');save.player.dockedAt='vesper';session.ensureTutorialEquipment();session.ensureTutorialEquipment();
 const fit=loadoutFor(save.player),bay=fit.droneBays[0],miners=[...bay.unitIds];assert.ok(miners.filter(Boolean).length>0);
 const gift=Object.values(save.player.droneFleet.unitsById).filter(u=>u.type==='pdc').length;assert.equal(gift,1);
 assert.ok(session.setDroneBayMode(bay.bayId,'pdc').ok);assert.equal(quest.stepId,'survey-graveyard');
 assert.equal(loadoutFor(save.player).droneBays.length,1);assert.ok(miners.filter(Boolean).every(id=>save.player.droneFleet.lockerIds.includes(id)));assert.equal(Object.values(save.player.droneFleet.unitsById).filter(u=>u.type==='pdc').length,gift);
});
test('one coordinated mining intercept happens during the return drive, followed by a real standoff',()=>{
 const {save,quest,session}=tutorialFixture('return-mining');const briefings=[];session.playTutorialBriefing=id=>briefings.push(id);save.player.dockedAt=undefined;save.player.navTargetId='vesper';session.autopilot=true;session.hyperdriveFx='active';session.disengageHyperdrive=()=>{session.autopilot=false;};
 session.updateTutorialCampaignRuntime();assert.equal(quest.stepId,'raider-standoff');assert.equal(session.autopilot,false);const enemy=session.ships.find(s=>s.tutorialEnemy);assert.ok(enemy.holdFire);assert.equal(enemy.hullId,'scrapper');
 save.world.time=3;session.updateTutorialCampaignRuntime();assert.equal(quest.stepId,'raider-standoff');save.world.time=5;session.updateTutorialCampaignRuntime();assert.equal(quest.stepId,'defeat-raider');assert.equal(enemy.holdFire,false);assert.equal(enemy.pursuitHoldFire,false);assert.deepEqual(briefings,['combat']);
});
test('shooting the standoff pirate early does not strand the story',()=>{const {session,quest}=tutorialFixture('raider-standoff');session.handleTutorialEvent('ship-defeated',{tutorialEncounter:'mining',tutorialIndex:0});assert.equal(quest.stepId,'defeat-raider');session.handleTutorialEvent('ship-defeated',{tutorialEncounter:'mining',tutorialIndex:1});assert.equal(quest.stepId,'land-mining');});
test('encounter casualties persist and only surviving enemies return after reload',()=>{
 const {save,quest,session}=tutorialFixture('black-box-fight');save.player.dockedAt=undefined;session.ensureTutorialEnemy();assert.equal(session.ships.filter(s=>s.tutorialEnemy).length,3);
 session.ships.find(s=>s.tutorialIndex===0).hull=0;session.handleTutorialEvent('ship-defeated',{tutorialEncounter:'black-box',tutorialIndex:0});
 const restored=tutorialFixture('black-box-fight',hydrateSave(JSON.parse(JSON.stringify(save))));restored.session.ensureTutorialEnemy();assert.equal(restored.session.ships.filter(s=>s.tutorialEnemy).length,2);
 for(const enemy of restored.session.ships.filter(s=>s.tutorialEnemy)){enemy.hull=0;restored.session.handleTutorialEvent('ship-defeated',{tutorialEncounter:'black-box',tutorialIndex:enemy.tutorialIndex});}
 restored.session.updateTutorialCampaignRuntime();
 assert.equal(restored.quest.stepId,'black-box-fight');
 restored.save.world.time+=5;
 restored.session.updateTutorialCampaignRuntime();
 const reserve=restored.session.ships.filter(h=>h.tutorialEnemy&&h.hull>0);
 assert.equal(reserve.length,2);
 for(const enemy of reserve){enemy.hull=0;restored.session.handleTutorialEvent('ship-defeated',{tutorialEncounter:'black-box',tutorialIndex:enemy.tutorialIndex});}
 restored.session.updateTutorialCampaignRuntime();assert.equal(restored.quest.stepId,'deliver-black-box');assert.equal(quest.stepId,'black-box-fight');
});

test('both protected companions retain their disabled state after save hydration',()=>{
 const {save,session}=tutorialFixture('black-box-fight');save.player.dockedAt=undefined;save.quests[0].flags.paulInvited=true;session.ensureTutorialCompanion();
 for(const companion of session.ships.filter(s=>s.tutorialCompanion))session.damageShip(companion,100000,'pirate',companion.position);
 const loaded=tutorialFixture('black-box-fight',hydrateSave(JSON.parse(JSON.stringify(save))));loaded.session.ensureTutorialCompanion();assert.equal(loaded.session.ships.filter(s=>s.tutorialCompanion).length,2);
 for(const companion of loaded.session.ships){assert.equal(companion.hull,1);assert.equal(companion.poweredDown,true);}
});
test('graveyard encounters stay at the graveyard after an off-route death or repair stop',()=>{
 const {save,session,quest}=tutorialFixture('rescue-paul');save.player.dockedAt=undefined;session.activeInstanceId='helix';session.ensureTutorialEnemy();assert.equal(session.ships.length,0);
 session.activeInstanceId='mourning-line';session.ensureTutorialEnemy();const origin=[...quest.flags['origin-rescue']];
 const loaded=tutorialFixture('rescue-paul',hydrateSave(JSON.parse(JSON.stringify(save))));loaded.save.player.position=origin.map(v=>v+600);loaded.session.ensureTutorialEnemy();assert.deepEqual(loaded.quest.flags['origin-rescue'],origin);
});

test('new story fighters use the shared hull flight and actual fitted weapons, rather than legacy tutorial guns',async()=>{
 const {GameSession}=await import('../../src/game/game.js'),T=await import('../../vendor/three.module.min.js');
 const {save,session,quest}=tutorialFixture('black-box-fight');save.player.dockedAt=undefined;quest.flags.paulInvited=true;session.ensureTutorialEnemy();
 for(const actor of session.ships){assert.equal(actor.campaignCombat,true);assert.equal(session.npcFlightStats(actor),actor.combatFit.stats);}
 const rin=session.ships.find(s=>s.storyPersonId==='rin');rin.position=[0,0,0];rin.velocity=[0,0,0];rin.rotation=[0,0,0,1];rin.combatWeaponIndex=0;rin.targetId='test-enemy';session.ships=[rin,{id:'test-enemy',position:[0,0,-200],velocity:[0,0,0],rotation:[0,0,0,1],hull:200,hostile:true,hullId:'scrapper',variant:'scrapper'}];
 session.fireNpcGun(rin,new T.Vector3(0,0,-1));assert.ok(session.projectiles.length>0);assert.equal(session.projectiles[0].damage,weaponForOutfit(rin.combatFit.guns[0]).damageFlat);
});

test('entering Paul’s rescue advances navigation while preserving an obscured ship',()=>{
 const {save,session}=tutorialFixture('rescue-paul');save.player.dockedAt=undefined;
 const tracked=session.spawnShip('pirate',[0,0,-120]);
 session.applyTarget({kind:'ship',id:tracked.id});session.dropTargetLock(tracked);
 session.applyTutorialTransition({stepId:'rescue-paul'});
 assert.equal(save.player.navTargetId,'mourning-line');
 assert.equal(session.lostTargetId,tracked.id);
 assert.equal(save.player.currentTargetId,undefined);
});
test('Paul never repeats the targeting lesson, including after a kill',()=>{
 const {save,quest,session}=tutorialFixture('rescue-paul');save.player.dockedAt=undefined;save.player.position=[...SURVEY_FIXES[1]];
 const first=session.ensureTutorialEnemy();
 assert.equal(save.player.currentTargetId,undefined);
 const hints=[];session.ui.setTutorialHint=(speaker,text)=>hints.push(text);
 const update=()=>session.updateTutorialGuidance(session.tutorialFlightGuidance());
 update();assert.ok(!hints.some(Boolean));
 session.handleActions({targetNext:true});assert.equal(save.player.currentTargetId,first.id);
 update();assert.equal(hints.at(-1),undefined);
 first.hull=0;quest.flags['defeated-rescue-0']=true;save.player.currentTargetId=undefined;
 const survivor=session.ensureTutorialEnemy();assert.notEqual(survivor.id,first.id);
 assert.equal(save.player.currentTargetId,undefined);
 update();assert.ok(!hints.some(Boolean));
});
test('a resumed Ash Moth fight prompts with an empty monitor even with the legacy focus flag',()=>{
 const {save,quest}=tutorialFixture('defeat-raider');save.player.dockedAt=undefined;
 quest.flags['focused-mining']=true;
 const resumed=tutorialFixture('defeat-raider',hydrateSave(JSON.parse(JSON.stringify(save))));
 resumed.session.ensureTutorialEnemy();
 assert.ok(!Object.hasOwn(resumed.quest.flags,'focused-mining'));
 assert.equal(resumed.save.player.currentTargetId,undefined);
 assert.equal(resumed.session.tutorialFlightGuidance().text,'Select the raider as your target.');
});
test('a black-box wreck and a new route preserve a hostile selected by the pilot',()=>{
 const {save,quest,session}=tutorialFixture('salvage-black-box');save.player.dockedAt=undefined;
 const pirate=session.spawnShip('pirate',[0,0,-100]);
 session.applyTarget({kind:'ship',id:pirate.id});
 const drop={id:'released-recorder',position:[0,0,-30],remaining:1};session.wreckNodes.push(drop);quest.flags.blackBoxDropId=drop.id;
 assert.equal(session.ensureTutorialFieldTarget().id,drop.id);
 assert.equal(save.player.currentTargetId,pirate.id);
 session.setTutorialDestination('mourning-line');
 assert.equal(save.player.currentTargetId,pirate.id);
 session.clearTarget();session.ensureTutorialFieldTarget();
 assert.equal(save.player.currentTargetId,drop.id);
});

test('Paul rescue and the full recorder wing call three complete flights with five seconds of warning and no split groups',()=>{
 for(const [step,encounter,size] of [['rescue-paul','rescue',3],['black-box-fight','black-box',4]]){
  const {session:s,save,quest}=tutorialFixture(step);
  save.player.dockedAt=undefined;
  quest.flags.paulInvited=true;
  // A full career has already recorded flight lessons and dialogue choices.
  for(let i=0;i<60;i++)quest.flags['learned-'+i]=true;
  const live=()=>s.ships.filter(h=>h.tutorialEnemy&&h.hull>0);
  const defeat=h=>{h.hull=0;s.handleTutorialEvent('ship-defeated',{tutorialEncounter:encounter,tutorialIndex:h.tutorialIndex});};
  s.ensureTutorialEnemy();
  assert.equal(live().length,size);
  const rescueFlight=()=>assert.deepEqual(live().slice(-3).map(h=>h.hullId),['scrapper','scrapper','jackal']);
  if(encounter==='rescue')rescueFlight();
  for(let wave=1;wave<3;wave++){
   live().slice(2).forEach(defeat);
   s.ensureTutorialEnemy();
   save.world.time+=6;
   s.ensureTutorialEnemy();
   assert.equal(live().length,2);
   defeat(live()[0]);
   s.ensureTutorialEnemy();
   if(size===4){
    save.world.time+=20;
    s.ensureTutorialEnemy();
    assert.equal(live().length,1);
    defeat(live()[0]);s.ensureTutorialEnemy();
   }
   if(encounter==='rescue'){
    assert.equal(quest.flags['reserve-rescue'],undefined);
    assert.ok(live().length===4&&live().every(h=>h.jumpArrivalAt==null));
   }else assert.equal(quest.flags['reserve-'+encounter].warning.at,save.world.time+5);
   save.world.time+=5;
   s.ensureTutorialEnemy();
   assert.equal(live().length,size+(size===3?1:0));
   assert.equal(new Set(live().slice(-size).map(h=>h.jumpArrivalAt)).size,1);
   if(encounter==='rescue')rescueFlight();
   else assert.equal(live().slice(-size).filter(h=>h.hullId==='demon').length,wave===2?1:0);
  }
  const resumed=tutorialFixture(step,hydrateSave(JSON.parse(JSON.stringify(save))));
  resumed.session.ensureTutorialEnemy();
  assert.deepEqual(resumed.session.ships.filter(h=>h.tutorialEnemy).map(h=>h.tutorialIndex),live().map(h=>h.tutorialIndex));
  live().forEach(defeat);
  s.updateTutorialCampaignRuntime();
  assert.equal(quest.stepId,encounter==='rescue'?'talk-paul':'deliver-black-box');
 }
});
