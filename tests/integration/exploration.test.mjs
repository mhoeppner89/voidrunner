import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {wearFighterDrive} from '../../src/game/weaponFlight.js';
import {ExplorationMethods} from '../../src/game/exploration.js';
import {FREIGHTER_LOGS,GRAVEYARD_CACHES,FREIGHTER_POSITION,FREIGHTER_WRECK_ID,CONVOY_POSITION,explorationLootId,normalizeExploration,explorationJournal,explorationDialogue} from '../../src/game/explorationData.js';
import {combatWreckNode,updateCombatLoot,recoverWreckEntry} from '../../src/game/careerLoot.js';
import {shardbeltSolidDistance} from '../../src/game/asteroidFieldLayout.js';
import {LOCATIONS} from '../../src/game/data.js';
function make(){const s=session();delete s.arena;s.save.arena=undefined;s.save.world.time=100;s.wreckNodes=[];s.lootRetryAt=new WeakMap();s.save.player.prevPosition=undefined;s.lineBlocked=()=>false;s.persistSave=()=>{};s.setOwnMonitorStatus=()=>{};s.playerHullExtents=()=>[5,5,5];s.ui.showStoryLine=(...args)=>{s.lastDialogue=args;};s.ui.hideShipMenu=()=>{};s.ui.pushEvent=()=>{};s.playStoryLine=()=>{};s.spawnShip=(role,position,missionId,name,pilot,options)=>{const a={id:'actor-'+s.ships.length,role,position:[...position],velocity:[0,0,0],rotation:[0,0,0,1],hull:250,maxHull:250,shield:50,maxShield:50,hostile:options.faction==='pirates'};s.ships.push(a);return a;};s.initializeExploration();return s;}
function recover(s,def){const w=s.save.world.combatWrecks[explorationLootId(def.id)];s.save.player.position=[...w.position];s.save.player.prevPosition=undefined;updateCombatLoot(s);}
function unlock(s){for(const def of [...FREIGHTER_LOGS].reverse())recover(s,def);s.save.player.position=[...FREIGHTER_POSITION];s.updateExploration();}
function tick(s){s.save.world.time+=1;s.updateExploration();}
test('six stable authored caches; packages hug tunnel walls with fly-over clearance',()=>{const s=make();assert.equal(Object.values(s.save.world.combatWrecks).length,6);for(const p of FREIGHTER_LOGS){const gap=shardbeltSolidDistance(...p.position.map((v,i)=>v-LOCATIONS.shardbelt.position[i]));assert.ok(gap>9&&gap<22,`${p.id}: ${gap} km from rock`);}s.initializeExploration();assert.equal(Object.values(s.save.world.combatWrecks).length,6);});
test('existing caches move to fitted sites without refilling partial cargo or resetting progress',()=>{const s=make(),def=GRAVEYARD_CACHES[0],id=explorationLootId(def.id),record=s.save.world.combatWrecks[id],node=s.wreckNodes.find(n=>n.id===id);record.position=[1,2,3];node.position=[1,2,3];record.contents[0].quantity=1;record.scanned=true;s.save.world.exploration.recovered.push('wake');delete s.save.world.combatWrecks[explorationLootId('wake')];s.initializeExploration();assert.deepEqual(record.position,def.position);assert.deepEqual(node.position,def.position);assert.equal(record.contents[0].quantity,1);assert.equal(record.scanned,true);assert.equal(s.save.world.combatWrecks[explorationLootId('wake')],undefined);});
test('cargo full keeps package and story; fly-over transfers log and reward once',()=>{const s=make();s.save.player.cargo={ore:100000};recover(s,FREIGHTER_LOGS[0]);assert.deepEqual(s.save.world.exploration.recovered,[]);assert.ok(s.save.world.combatWrecks[explorationLootId('wake')]);s.save.player.cargo={};s.save.world.time++;recover(s,FREIGHTER_LOGS[0]);assert.equal(s.save.player.cargo.electronics,1);assert.deepEqual(s.save.world.exploration.recovered,['wake']);s.initializeExploration();assert.equal(s.save.world.combatWrecks[explorationLootId('wake')],undefined);assert.match(s.lastDialogue[3],/exploration-log/);});
test('unordered packages reveal deep-space wreck and journal navigation; claim cannot be stolen via loot API',()=>{const s=make();unlock(s);assert.equal(s.save.world.exploration.finale,'available');assert.equal(explorationJournal(s.save).length,4);const w=s.save.world.combatWrecks[FREIGHTER_WRECK_ID];assert.ok(w.locked);assert.ok(!recoverWreckEntry(s,w.id,w.contents[0].id).ok);const nav=s.save.player.navTargetId;assert.ok(s.explorationJournalAction('navigate'));assert.equal(s.explorationWaypoint().kind,'waypoint');assert.equal(s.save.player.navTargetId,nav);});
test('sharing gives normal recoverable loot, ends claim and never refills partial manifest on reload',()=>{const s=make();unlock(s);assert.ok(s.chooseExploration('share').ok);let w=s.save.world.combatWrecks[FREIGHTER_WRECK_ID];assert.equal(w.contents[0].quantity,2);assert.equal(w.contents.filter(e=>e.kind==='equipment').length,1);assert.ok(!s.chooseExploration('fight').ok);assert.ok(recoverWreckEntry(s,w.id,w.contents[0].id).ok);const loaded=hydrateSave(JSON.parse(JSON.stringify(s.save)));assert.equal(loaded.world.combatWrecks[w.id].contents[0].quantity,1);s.save=loaded;s.wreckNodes=Object.values(loaded.world.combatWrecks).map(combatWreckNode);s.initializeExploration();assert.equal(s.save.world.combatWrecks[w.id].contents[0].quantity,1);});
test('fight only unlocks full salvage after both crew are defeated; wreck remains after cargo recovered',()=>{const s=make();unlock(s);s.chooseExploration('fight');assert.equal(s.save.world.exploration.finale,'fighting');assert.equal(s.ships.length,2);s.ships[0].hull=0;tick(s);assert.equal(s.save.world.exploration.finale,'fighting');s.ships[1].hull=0;tick(s);assert.equal(s.save.world.exploration.finale,'won');const w=s.save.world.combatWrecks[FREIGHTER_WRECK_ID];assert.equal(w.contents[0].quantity,4);assert.equal(w.contents.filter(e=>e.kind==='equipment').length,2);updateCombatLoot(s);assert.equal(w.contents.length,0);const loaded=hydrateSave(JSON.parse(JSON.stringify(s.save)));assert.ok(loaded.world.exploration.recovered.includes('finale'));assert.ok(loaded.world.combatWrecks[w.id].derelict);});
test('active claim resumes damaged actors instead of healing or respawning dead crew',()=>{const s=make();unlock(s);s.chooseExploration('fight');s.ships[0].hull=40;s.ships[1].hull=0;tick(s);s.save=hydrateSave(JSON.parse(JSON.stringify(s.save)));s.ships=[];tick(s);assert.equal(s.ships.length,1);assert.equal(s.ships[0].hull,40);});
test('legacy Lantern progress migrates into the recurring distress lifecycle without replaying a finished rescue',()=>{
 const active=make();active.save.world.exploration.convoy='active';active.save.world.exploration.convoyDeadline=280;active.save.world.exploration.actors.convoy=[{key:'lantern-1',name:'Lantern 1',hull:77,shield:0,position:[10,20,30]}];
 const loaded=hydrateSave(JSON.parse(JSON.stringify(active.save)));assert.equal(loaded.world.distress.active.variant,'convoy');assert.equal(loaded.world.distress.active.phase,'involved');assert.equal(loaded.world.distress.active.deadline,280);assert.equal(loaded.world.distress.active.actors[0].key,'lantern-1');assert.equal(loaded.world.distress.active.actors[0].name,'Lantern 1');
 for(const outcome of ['rewarded','declined']){const s=make();s.save.world.exploration.convoy=outcome;s.save.world.exploration.convoyReward=outcome==='rewarded'?4000:0;const save=hydrateSave(JSON.parse(JSON.stringify(s.save)));assert.equal(save.world.distress.active,null);assert.equal(save.world.distress.history[0].outcome,outcome==='rewarded'?'rescued':'declined');assert.equal(save.world.distress.history[0].reward,outcome==='rewarded'?4000:0);}
});
test('race and arena cannot launch exploration encounters or collect authored packages',()=>{const s=make();s.activeRace={};s.save.player.position=[...CONVOY_POSITION];tick(s);assert.equal(s.save.world.exploration.convoy,'unseen');recover(s,FREIGHTER_LOGS[0]);assert.equal(s.save.world.exploration.recovered.length,0);delete s.activeRace;s.arena={};tick(s);assert.equal(s.save.world.exploration.convoy,'unseen');});
test('normalization rejects unknown progress and invalid actor positions',()=>{const world={exploration:{recovered:['wake','wake','bad'],finale:'bad',actors:{salvagers:[{key:'sera',hull:100,position:[NaN,0,0]}]}}};const q=normalizeExploration(world);assert.deepEqual(q.recovered,['wake']);assert.equal(q.finale,'locked');assert.deepEqual(q.actors.salvagers,[]);});

test('all discovery dialogue screens expose readable text and choices through the real adventure text API',async()=>{const {dialogueText}=await import('../../src/game/adventureDialogues.js');for(const id of ['exploration-log-wake','exploration-log-silence','exploration-log-last-light','exploration-salvagers']){const script=explorationDialogue(id);for(const node of Object.values(script.nodes)){assert.ok(dialogueText(node.text,'de').length>20,id);for(const choice of node.choices??[])assert.ok(dialogueText(choice.label,'de').length>3,id);}}});

test('dead quest actors are recorded before normal same-step corpse cleanup',()=>{const s=make();unlock(s);s.chooseExploration('fight');for(const ship of s.ships){ship.hull=0;s.onExplorationActorDefeated(ship);}s.ships=[];tick(s);assert.equal(s.ships.length,0);assert.equal(s.save.world.exploration.finale,'won');});
test('shooting the claimants starts the same fight before a dialogue choice',()=>{const s=make();unlock(s);s.onExplorationActorHit(s.ships[0],'player',1);assert.equal(s.save.world.exploration.finale,'fighting');assert.ok(s.ships.every(a=>a.hostile&&!a.poweredDown&&a.explorationTargetId==='player'));});

test('an unresolved claim cannot lock ambient traffic after leaving its area',()=>{const s=make();unlock(s);s.chooseExploration('fight');s.save.player.position=[0,0,0];tick(s);assert.equal(s.ships.filter(a=>a.explorationGroup==='salvagers').length,0);assert.equal(s.save.world.exploration.finale,'fighting');});
test('a freighter waypoint cannot address a wreck in another system',()=>{const s=make();unlock(s);s.explorationJournalAction('navigate');s.save.player.systemId='meridian-reach';assert.equal(s.explorationWaypoint(),undefined);});

test('triangulated coordinates hold their target lock beyond the sensor horizon',()=>{const s=make();unlock(s);s.explorationJournalAction('navigate');s.save.player.position=[...LOCATIONS.shardbelt.position];s.clearTarget=()=>{throw Error('Known coordinates were dropped');};s.maintainTargetLock();assert.equal(s.save.player.currentTargetId,FREIGHTER_WRECK_ID);});

test('guided careers and isolated racing sessions do not seed distracting discovery crates',()=>{for(const race of [false,true]){const s=make();s.save=createNewSave(175,{tutorial:!race});if(race)s.save.player.raceReturn={shipId:'wayfarer'};s.wreckNodes=[];s.explorationSupplied=false;s.initializeExploration();assert.equal(Object.keys(s.save.world.combatWrecks??{}).length,0);}});

test('exploration restores drive wear and applies the crippled penalty once per fresh fit',()=>{
 const s=make();delete s.spawnShip;unlock(s);s.chooseExploration('fight');
 let ship=s.ships.find(a=>a.explorationActor==='escort');ship.rotation=[0,0,0,1];
 const speed=ship.combatFit.stats.maxSpeed;
 const reload=()=>{tick(s);s.save=hydrateSave(JSON.parse(JSON.stringify(s.save)));s.ships=[];tick(s);return s.ships.find(a=>a.explorationActor==='escort');};
 const hit=()=>wearFighterDrive(ship,ship.maxHull*.1,ship.position,[ship.position[0],ship.position[1],ship.position[2]+20]);
 hit();ship=reload();assert.equal(ship.driveWear,.1);assert.ok(!ship.crippled);
 hit();ship=reload();assert.equal(ship.driveWear,.2);assert.ok(ship.crippled);
 assert.equal(ship.combatFit.stats.maxSpeed,speed*.5);assert.equal(ship.combatFit.stats.afterburnSpeed,ship.combatFit.stats.maxSpeed);
 ship=reload();assert.equal(ship.combatFit.stats.maxSpeed,speed*.5);
});

test('Kestrel Nine tells the pilot how to find the next log and what to do at the wreck',async()=>{
 const {getLanguage,setLanguage}=await import('../../src/game/i18n.js');
 const language=getLanguage();
 try {
  for(const lang of ['de','en']){
   const s=make(); setLanguage(lang);
   recover(s,FREIGHTER_LOGS[2]);
   assert.match(explorationJournal(s.save).at(-1).text,/Shattered Crown.*2/);
   recover(s,FREIGHTER_LOGS[0]);
   assert.match(explorationJournal(s.save).at(-1).text,/letzten Frachtbehälter|last cargo container/);
   recover(s,FREIGHTER_LOGS[1]);
   assert.match(explorationDialogue('exploration-log-silence',s.save).nodes.log.text,/Entdeckungen|Discoveries/);
   const visit=explorationJournal(s.save).at(-1);
   assert.equal(visit.action,'navigate');
   assert.match(visit.text,/Helios Verge.*450 km/);
   const choice=explorationDialogue('exploration-salvagers',s.save).nodes.offer.choices;
   assert.match(choice.find(c=>c.explorationChoice==='share').label,/Goldbarren|gold bars/);
   assert.match(choice.find(c=>c.explorationChoice==='fight').label,/schieße|open fire/);
   s.save.world.exploration.finale='fighting';
   assert.match(explorationJournal(s.save).at(-1).text,/beide Bergungsschiffe|both salvage ships/);
  }
 } finally {setLanguage(language);}
});
