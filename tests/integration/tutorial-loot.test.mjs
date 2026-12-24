import test from 'node:test';
import assert from 'node:assert/strict';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {makeCareerWreck,combatWreckNode,recoverWreckEntry,equipCareerItems} from '../../src/game/careerLoot.js';
import {OUTFIT_ITEMS} from '../../src/game/outfitting.js';
import {hydrateSave} from '../../src/game/save.js';
import {GameSession} from '../../src/game/game.js';

function finishReserve(s){
 const q=s.save.quests.find(q=>q.stepId==='defeat-raider');
 assert.ok(q);
 s.ensureTutorialEnemy();
 assert.equal(q.flags['reserve-mining'].warning.at,s.save.world.time+1.25);
 s.save.world.time+=1;
 assert.equal(s.ensureTutorialEnemy(),undefined);
 s.save.world.time+=.25;
 const wing=s.ensureTutorialEnemy();
 assert.equal(wing.tutorialIndex,1);
 assert.equal(wing.guaranteedLootId,undefined);
 wing.hull=0;
 s.handleTutorialEvent('ship-defeated',{tutorialEncounter:'mining',tutorialIndex:1});
}
const pirate=seed=>{const f=tutorialFixture('defeat-raider');f.save.world.seed=seed;f.save.player.dockedAt=undefined;f.enemy=f.session.ensureTutorialEnemy();return f;};
test('the first pirate carries a real green tier I missile launcher that always survives, independent of kill credit',()=>{
 for(let seed=1;seed<=12;seed++){
  const {session,enemy,save,quest}=pirate(seed),record=enemy.equipmentRecords.find(e=>e.item.id===enemy.guaranteedLootId);
  assert.ok(record);assert.equal(record.key,'launchers');assert.equal(record.item.baseId,'seeker-launcher');assert.equal(enemy.combatFit.launchers[record.index],record.item.id);
  assert.equal(record.item.tier,1);assert.equal(record.item.rarity,'uncommon');assert.deepEqual(record.item.affixes,['quickLock']);
  assert.equal(OUTFIT_ITEMS[record.item.id].rarity,'uncommon');
  const wreck=makeCareerWreck(session,enemy),entry=wreck.contents.find(e=>e.id===record.item.id);assert.ok(entry);assert.equal(entry.item.factory,false);assert.equal(wreck.contents.length,1,'only the launcher survives this tutorial encounter');
  assert.equal(makeCareerWreck(session,enemy),null,'destruction resolves only once');enemy.hull=0;
  const briefings=[];session.playTutorialBriefing=id=>briefings.push(id);
  session.handleTutorialEvent('ship-defeated',{tutorialEncounter:'mining',tutorialIndex:0,attackerId:seed%2?'player':'rin',wreckId:wreck.id});
  finishReserve(session);assert.equal(quest.stepId,'land-mining');assert.equal(quest.flags.tutorialLootWreckId,wreck.id);assert.deepEqual(briefings,['loot']);
  const restored=hydrateSave(JSON.parse(JSON.stringify(save))),saved=restored.world.combatWrecks[wreck.id].contents.find(e=>e.id===entry.id);
  assert.deepEqual(saved.item,entry.item);assert.equal(restored.quests.find(q=>q.id===quest.id).flags['defeated-mining-0'],true);
 }
});
test('guaranteed loot uses unscanned, capacity-limited, one-time wreck recovery',()=>{
 const {session,enemy,save}=pirate(91),wreck=makeCareerWreck(session,enemy),entry=wreck.contents.find(e=>e.id===enemy.guaranteedLootId),node=combatWreckNode(wreck);
 session.wreckNodes.push(node);save.player.position.splice(0,3,...wreck.position);
 assert.equal(node.scanned,false,'fly-over recovery does not require selection or scanning');
 save.player.cargo.ore=1000;assert.equal(recoverWreckEntry(session,wreck.id,entry.id).ok,false);assert.ok(wreck.contents.includes(entry));
 save.player.cargo.ore=0;assert.equal(recoverWreckEntry(session,wreck.id,entry.id).ok,true);
 assert.equal(save.player.inventory.items[entry.id].location.kind,'cargo');assert.equal(save.player.inventory.items[entry.id].tier,1);assert.equal(save.player.inventory.items[entry.id].rarity,'uncommon');
 assert.equal(recoverWreckEntry(session,wreck.id,entry.id).ok,false);
});
test('non-career modes cannot receive the tutorial guarantee',()=>{
 for(const arena of [{},{run:true},{observer:true}]){
  const {session}=tutorialFixture('defeat-raider');session.arena=arena;
  const ship={combatFit:{guns:['pulse-cannon']},position:[0,0,0]};equipCareerItems(session,ship,{tutorialMiningPirate:true});
  assert.equal(ship.guaranteedLootId,undefined);assert.equal(makeCareerWreck(session,ship),null);
 }
});
test('Rin’s loot lesson restores while its wreck exists and does not repeat once read',()=>{
 const {session,enemy,save,quest}=pirate(31),wreck=makeCareerWreck(session,enemy),calls=[];enemy.hull=0;
 session.handleTutorialEvent('ship-defeated',{tutorialEncounter:'mining',tutorialIndex:0,wreckId:wreck.id});
 finishReserve(session);
 session.playTutorialBriefing=GameSession.prototype.playTutorialBriefing;session.ui.showStoryLine=(...a)=>calls.push(a);
 session.restoreTutorialRuntime();session.restoreTutorialRuntime();assert.equal(calls.length,1);assert.equal(calls[0][3],'tutorial-loot');
 session.finishTutorialBriefing('tutorial-loot',true);session.restoreTutorialRuntime();assert.equal(calls.length,1);assert.equal(quest.flags['briefingRead-loot'],true);
 assert.ok(save.world.combatWrecks[wreck.id]);
});
test('Ash Moth ejects on a lethal hit and the second Balor waits for pod collection',()=>{
 const {session:s,enemy,save,quest}=pirate(42),briefings=[];
 s.playTutorialBriefing=id=>briefings.push(id);enemy.shield=0;
 const bounty=enemy.bountyValue,before=save.player.credits;
 s.damageShip(enemy,enemy.maxHull*.7,'player',enemy.position);
 assert.ok(!enemy.derelict);
 s.damageShip(enemy,10000,'player',enemy.position);
 assert.equal(enemy.hull,enemy.maxHull*.25);
 assert.ok(enemy.derelict && !enemy.hostile && !enemy.pilot);
 const pod=s.pickups[0];
 assert.equal(save.player.currentTargetId,pod.id);
 assert.deepEqual(briefings,['ejection']);
 s.damageShip(enemy,10000,'player',enemy.position);
 assert.equal(enemy.hull,0);
 s.updatePickups(61);s.ensureTutorialEnemy();
 assert.ok(pod.life>0 && !quest.flags['reserve-mining']?.warning);
 save.player.position=s.pickupStore.getPos(pod.slot,s.tmpP0).toArray();
 s.updatePickups(1/60);
 assert.equal(quest.flags['reserve-mining'].warning.at,save.world.time+1.25);
 assert.equal(save.player.credits-before,Math.round(1.2*bounty));
 finishReserve(s);
 assert.equal(quest.stepId,'land-mining');
 const wreck=save.world.combatWrecks[quest.flags.tutorialLootWreckId];
 assert.equal(wreck.contents.length,1);
 assert.equal(wreck.contents[0].item.id,enemy.guaranteedLootId);
 assert.deepEqual(briefings,['ejection','loot']);
});
test('the ejection lesson restores after a checkpoint or a legacy surrender',()=>{
 for (const legacy of [false,true]) {
  const {session:s,enemy,save,quest}=pirate(44);
  if (legacy) quest.flags.firstRaiderSurrendered=true;
  else s.damageShip(enemy,10000,'player',enemy.position);
  const restored=tutorialFixture('defeat-raider',hydrateSave(JSON.parse(JSON.stringify(save))));
  const r=restored.session;
  r.ensureTutorialEnemy();r.ensureTutorialEnemy();
  assert.equal(r.ships.filter(h=>h.derelict).length,1);
  assert.equal(r.pickups.length,1);
  assert.equal(r.save.player.credits,save.player.credits);
  r.updatePickups(1);
  r.collectPickup(r.pickups[0]);finishReserve(r);
  assert.ok(r.save.world.combatWrecks[restored.quest.flags.tutorialLootWreckId]);
 }
});
test('Rin’s ejection lesson opens immediately even near other hostiles',()=>{
 const {session:s,enemy}=pirate(45),shown=[];s.playTutorialBriefing=GameSession.prototype.playTutorialBriefing;
 s.hostilesVisibleNear=()=>true;s.flightDialogueAfter=999;s.ui.showStoryLine=(...args)=>shown.push(args);
 enemy.shield=0;s.damageShip(enemy,10000,'player',enemy.position);assert.equal(shown.at(-1)[3],'tutorial-ejection');
});
