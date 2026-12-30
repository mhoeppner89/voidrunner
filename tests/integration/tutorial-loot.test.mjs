import test from 'node:test';
import assert from 'node:assert/strict';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {stepWreckDrift,makeCareerWreck,combatWreckNode,recoverWreckEntry,equipCareerItems} from '../../src/game/careerLoot.js';
import {OUTFIT_ITEMS} from '../../src/game/outfitting.js';
import {hydrateSave} from '../../src/game/save.js';
import {GameSession} from '../../src/game/game.js';
import {ADVENTURE_DIALOGUES,dialogueText} from '../../src/game/adventureDialogues.js';

function pirate(seed){
 const f=tutorialFixture('defeat-raider'),{session:s,save,quest,lines}=f;
 save.world.seed=seed;save.player.dockedAt=undefined;
 const first=s.ensureTutorialEnemy();
 assert.equal(first.tutorialIndex,0);
 assert.ok(first.guaranteedLootId);f.first=first;
 const now=save.world.time;
 s.damageShip(first,100000,seed%2?'player':'rin',first.position);
 assert.equal(first.hull,0);
 assert.equal(quest.flags['defeated-mining-0'],true);
 assert.equal(s.pickups.some(p=>p.tutorialLoot),false);
 f.wreck=save.world.combatWrecks[quest.flags.tutorialLootWreckId];assert.ok(f.wreck);
 f.enemy=s.ships.find(h=>h.tutorialEncounter==='mining'&&h.tutorialIndex===1);
 assert.ok(f.enemy && f.enemy.hull>0);assert.equal(f.enemy.guaranteedLootId,undefined);
 assert.equal(save.world.time,now);
 assert.equal(s.ensureTutorialEnemy(),f.enemy);
 assert.equal(lines.filter(l=>l[0]==='Rin Vek'&&l[1]==='Another one!').length,1);
 assert.equal(s.tutorialSummary().objective,'Defeat the remaining raider.');
 assert.equal(s.tutorialFlightGuidance(),undefined);
 return f;
}
test('the first Balor drops a real green tier I missile launcher that always survives, independent of kill credit',()=>{
 for(let seed=1;seed<=12;seed++){
  const {session,first:enemy,save,quest,wreck}=pirate(seed),record=enemy.equipmentRecords.find(e=>e.item.id===enemy.guaranteedLootId);
  assert.ok(record);assert.equal(record.key,'launchers');assert.equal(record.item.baseId,'seeker-launcher');assert.equal(enemy.combatFit.launchers[record.index],record.item.id);
  assert.equal(record.item.tier,1);assert.equal(record.item.rarity,'uncommon');assert.deepEqual(record.item.affixes,['quickLock']);
  assert.equal(OUTFIT_ITEMS[record.item.id].rarity,'uncommon');
  const entry=wreck.contents.find(e=>e.id===record.item.id);assert.ok(entry);assert.equal(entry.item.factory,false);assert.equal(wreck.contents.length,1,'only the launcher survives this tutorial encounter');
  assert.equal(makeCareerWreck(session,enemy),null,'destruction resolves only once');enemy.hull=0;
  assert.equal(quest.stepId,'defeat-raider');assert.equal(quest.flags.tutorialLootWreckId,wreck.id);
  const restored=hydrateSave(JSON.parse(JSON.stringify(save))),saved=restored.world.combatWrecks[wreck.id].contents.find(e=>e.id===entry.id);
  assert.deepEqual(saved.item,entry.item);assert.equal(restored.quests.find(q=>q.id===quest.id).flags['defeated-mining-0'],true);
 }
});
test('guaranteed loot uses unscanned, capacity-limited, one-time wreck recovery',()=>{
 const {session,first:enemy,save,wreck}=pirate(91),entry=wreck.contents.find(e=>e.id===enemy.guaranteedLootId),node=combatWreckNode(wreck);
 assert.equal(recoverWreckEntry(session,wreck.id,entry.id).ok,false,'wait for the launcher to leave the blast');
 stepWreckDrift(wreck,wreck.blast.clearAt+.1);
 save.player.position.splice(0,3,...wreck.position);
 assert.equal(node.scanned,false,'fly-over recovery does not require selection or scanning');
 const briefing=ADVENTURE_DIALOGUES['mining-return'];
 save.player.cargo.ore=1000;assert.equal(recoverWreckEntry(session,wreck.id,entry.id).ok,false);assert.ok(wreck.contents.includes(entry));
 assert.equal(briefing.startFor(save),'bar');
 save.player.cargo.ore=0;assert.equal(recoverWreckEntry(session,wreck.id,entry.id).ok,true);
 assert.equal(save.player.inventory.items[entry.id].location.kind,'cargo');assert.equal(save.player.inventory.items[entry.id].tier,1);assert.equal(save.player.inventory.items[entry.id].rarity,'uncommon');
 assert.equal(briefing.startFor(hydrateSave(JSON.parse(JSON.stringify(save)))),'launcher');
 assert.match(dialogueText(briefing.nodes.launcher.text,'de'),/Raketenwerfer.*einbauen.*Ausrüstung.*Service.*Raketen/);
 assert.match(dialogueText(briefing.nodes.launcher.text,'en'),/fit.*missile launcher.*Equipment.*SERVICES.*buy some missiles/);
 assert.equal(briefing.nodes.launcher.next,'bar');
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
 const {session,enemy,save,quest,wreck}=pirate(31),calls=[];enemy.hull=0;
 session.handleTutorialEvent('ship-defeated',{tutorialEncounter:'mining',tutorialIndex:1});

 session.playTutorialBriefing=GameSession.prototype.playTutorialBriefing;session.ui.showStoryLine=(...a)=>calls.push(a);
 session.restoreTutorialRuntime();session.restoreTutorialRuntime();assert.equal(calls.length,1);assert.equal(calls[0][3],'tutorial-loot');
 session.finishTutorialBriefing('tutorial-loot',true);session.restoreTutorialRuntime();assert.equal(calls.length,1);assert.equal(quest.flags['briefingRead-loot'],true);
 assert.ok(save.world.combatWrecks[wreck.id]);
});
test('the second pilot ejects on a lethal hit and recovery finishes the encounter',()=>{
 const {session:s,enemy,first,save,quest}=pirate(42),briefings=[];
 s.playTutorialBriefing=id=>briefings.push(id);enemy.shield=0;
 const bounty=enemy.bountyValue,before=save.player.credits;
 s.damageShip(enemy,enemy.maxHull*.7,'player',enemy.position);
 assert.ok(!enemy.derelict);
 s.damageShip(enemy,10000,'player',enemy.position);
 assert.equal(enemy.hull,enemy.maxHull*.25);
 assert.ok(enemy.derelict && !enemy.hostile && !enemy.pilot);
 const pod=s.pickups.find(p=>p.tutorialLoot);
 assert.equal(pod.tutorialLoot.tutorialIndex,1);
 assert.equal(s.tutorialSummary().objective,'Collect the second pilot’s escape pod.');
 assert.equal(save.player.currentTargetId,pod.id);
 assert.deepEqual(briefings,['ejection']);
 s.damageShip(enemy,10000,'player',enemy.position);
 assert.equal(enemy.hull,0);
 s.updatePickups(61);s.ensureTutorialEnemy();
 assert.ok(pod.life>0 && !quest.flags['reserve-mining']?.warning);
 save.player.position=s.pickupStore.getPos(pod.slot,s.tmpP0).toArray();
 s.updatePickups(1/60);
 assert.equal(quest.flags['defeated-mining-1'],true);
 assert.equal(save.player.credits-before,Math.round(1.2*bounty));
 assert.equal(quest.stepId,'land-mining');
 const wreck=save.world.combatWrecks[quest.flags.tutorialLootWreckId];
 assert.equal(wreck.contents.length,1);
 assert.equal(wreck.contents[0].item.id,first.guaranteedLootId);assert.deepEqual(Object.keys(save.world.combatWrecks),[wreck.id]);
 assert.deepEqual(briefings,['ejection','loot']);
});
test('the ejection lesson restores after a checkpoint or a legacy surrender',()=>{
 for (const legacy of [false,true]) {
  const {session:s,enemy,save,quest}=legacy?tutorialFixture('defeat-raider'):pirate(44);
  save.player.dockedAt=undefined;
  if (legacy) quest.flags.firstRaiderSurrendered=true;
  else s.damageShip(enemy,10000,'player',enemy.position);
  const restored=tutorialFixture('defeat-raider',hydrateSave(JSON.parse(JSON.stringify(save))));
  const r=restored.session;
  r.ensureTutorialEnemy();r.ensureTutorialEnemy();
  assert.equal(r.ships.filter(h=>h.derelict).length,1);
  assert.equal(r.pickups.length,1);
  assert.equal(r.save.player.credits,save.player.credits);
  r.updatePickups(1);
  r.collectPickup(r.pickups[0]);
  if(legacy){
   const next=r.ensureTutorialEnemy();
   assert.equal(next.tutorialIndex,1);
   assert.equal(next.guaranteedLootId,undefined);
   r.damageShip(next,100000,'player',next.position);
  }
  assert.equal(restored.quest.stepId,'land-mining');
  assert.ok(r.save.world.combatWrecks[restored.quest.flags.tutorialLootWreckId]);
 }
});
test('Rin’s ejection lesson opens immediately even near other hostiles',()=>{
 const {session:s,enemy}=pirate(45),shown=[];s.playTutorialBriefing=GameSession.prototype.playTutorialBriefing;
 s.hostilesVisibleNear=()=>true;s.flightDialogueAfter=999;s.ui.showStoryLine=(...args)=>shown.push(args);
 enemy.shield=0;s.damageShip(enemy,10000,'player',enemy.position);assert.equal(shown.at(-1)[3],'tutorial-ejection');
});

test('a busy arrival retries without a phantom warning and a reload does not announce the same Balor again',()=>{
 const {session:s,save,quest,lines}=tutorialFixture('defeat-raider');
 save.player.dockedAt=undefined;
 const first=s.ensureTutorialEnemy();
 const visible=s.visibleSpawnPosition;
 s.visibleSpawnPosition=()=>undefined;
 s.damageShip(first,100000,'player',first.position);
 assert.ok(!quest.flags['reinforced-mining']);
 assert.equal(lines.some(l=>l[1]==='Another one!'),false);
 s.visibleSpawnPosition=visible;
 save.world.time=s.waveRetry;
 s.updateTutorialCampaignRuntime();
 assert.equal(lines.filter(l=>l[1]==='Another one!').length,1);
 const resumed=tutorialFixture('defeat-raider',hydrateSave(JSON.parse(JSON.stringify(save))));
 resumed.session.playTutorialBriefing=()=>assert.fail('first combat briefing on the second Balor');
 resumed.session.restoreTutorialRuntime();
 const live=resumed.session.ships.filter(h=>h.tutorialEnemy && h.hull>0);
 assert.deepEqual(live.map(h=>h.tutorialIndex),[1]);
 assert.equal(live[0].guaranteedLootId,undefined);assert.ok(resumed.save.world.combatWrecks[resumed.quest.flags.tutorialLootWreckId]);
 assert.equal(resumed.lines.some(l=>l[1]==='Another one!'),false);
});
