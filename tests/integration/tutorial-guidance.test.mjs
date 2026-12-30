import test from 'node:test';import assert from 'node:assert/strict';
import {GameUI} from '../../src/game/ui.js';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {LOCATIONS,hyperdriveArrivalRadius} from '../../src/game/data.js';
import {equipmentInstallMount,inventoryMounts,mountItemId,normalizeEquipmentInventory,equipmentAction,createEquipmentRecord} from '../../src/game/equipmentInventory.js';
import {BASE_OUTFIT_ITEMS} from '../../src/game/outfitting.js';
import {renderEquipmentInventory} from '../../src/game/equipmentUi.js';

test('the solo survey and Paul’s rescue never credit Rin in comms or on the Story card',()=>{
 const {session,quest,save}=tutorialFixture('survey-graveyard');
 save.player.dockedAt=undefined;
 save.player.transponder=true;
 session.activeInstanceId='mourning-line';
 const ui={save,portraitImage:id=>`portrait-${id}`};
 for(const [step,speaker,portrait] of [
  ['survey-graveyard',undefined,null],['paul-sos',undefined,'paul'],['rescue-paul','Paul','paul'],
  ['talk-paul','Wanderer','paul'],['survey-carrier',undefined,'paul'],
  ['carrier-wait','Wanderer','paul'],['hide-patrol','Paul','paul'],['return-helix',undefined,'paul'],
 ]){
  quest.stepId=step;
  const line=session.tutorialFlightGuidance();
  assert.equal(line?.speaker,speaker,step);
  if(step==='talk-paul')assert.equal(line.text,'Open Paul’s transmission.');
  ui.tutorialHint=line;
  const html=GameUI.prototype.renderTutorialNotice.call(ui);
  assert.doesNotMatch(html,/portrait-rin-vek/);
  if(portrait)assert.ok(html.includes('portrait-'+portrait),step);
  else assert.doesNotMatch(html,/portrait-/);
 }
 quest.stepId='rescue-paul';
 session.activeInstanceId=undefined;
 assert.equal(session.tutorialFlightGuidance(),undefined);
 quest.stepId='mine-shardbelt';
 assert.equal(session.tutorialFlightGuidance(),undefined);
 assert.match(GameUI.prototype.renderTutorialNotice.call(ui),/portrait-rin-vek/);
});

test('the solo trip to Cairn uses ship instructions even with a leftover Rin ship',()=>{
 const {session:s,save,quest}=tutorialFixture('fly-vesper'),p=save.player;
 p.dockedAt=undefined;
 s.ensureTutorialCompanion();
 quest.stepId='meet-cairn';
 p.navTargetId=p.currentTargetId='cairn';
 p.position=[...LOCATIONS.cairn.position];p.position[2]+=50000;
 p.rotation=[0,0,0,1];
 const drive=s.tutorialFlightGuidance();
 assert.equal(drive.key,'meet-cairn:drive');
 assert.equal(drive.speaker,'Wanderer');
 s.ensureTutorialCompanion();
 s.activeInstanceId='cairn';s.stationLandingClearanceGranted=true;p.throttle=.6;
 const dock=s.tutorialFlightGuidance();
 assert.equal(dock.key,'meet-cairn:station-dock');
 assert.equal(dock.speaker,'Wanderer');
 const card=GameUI.prototype.renderTutorialNotice.call({save,tutorialHint:dock,portraitImage:id=>'portrait-'+id});
 assert.doesNotMatch(card,/portrait-rin-vek/);
});

test('Rin needs a working ship for personal calls and mining lessons',()=>{
 const {session:s,save,quest,lines}=tutorialFixture('fly-vesper');
 save.player.dockedAt=undefined;
 s.flightCase={source:'practice'};
 assert.equal(s.tutorialFlightGuidance(),undefined);
 const rin=s.ensureTutorialCompanion();
 assert.equal(s.tutorialFlightGuidance().speaker,'Rin Vek');
 rin.poweredDown=true;
 assert.equal(s.tutorialFlightGuidance(),undefined);
 quest.stepId='mine-shardbelt';quest.flags.oreRecovered=1;s.activeInstanceId='shardbelt';
 s.fieldLesson(quest,1);
 assert.equal(lines.length,0);
 rin.poweredDown=false;
 s.fieldLesson(quest,2);
 assert.equal(lines[0][0],'Rin Vek');
 assert.match(lines[0][1],/gold/);
});

test('Vesper coaching waits for arrival and the 5,000 km boundary before asking the player to brake',()=>{
 const {session,save}=tutorialFixture('fly-vesper'),p=save.player,vesper=LOCATIONS.vesper;p.dockedAt=undefined;p.navTargetId=p.currentTargetId='vesper';p.rotation=[0,0,0,1];p.position=[vesper.position[0],vesper.position[1],vesper.position[2]+vesper.radius+70000];
 assert.match(session.tutorialFlightGuidance().text,/HYPERDRIVE/);session.autopilot=true;assert.equal(session.tutorialFlightGuidance(),undefined);
 save.world.time+=500;assert.equal(session.tutorialFlightGuidance(),undefined,'no premature arrival advice during cruise');
 session.autopilot=false;p.position[2]=vesper.position[2]+hyperdriveArrivalRadius(vesper);p.throttle=1;assert.equal(session.tutorialFlightGuidance().text,'Use the afterburner to get there quicker.');assert.doesNotMatch(session.tutorialFlightGuidance().text,/zero|slow down/);
 p.position[2]=vesper.position[2]+vesper.radius+4990;p.throttle=.5;p.velocity=[0,0,-30];assert.match(session.tutorialFlightGuidance().text,/thrust to zero/);
 p.throttle=0;assert.equal(session.tutorialFlightGuidance(),undefined,'already braking');p.velocity.fill(0);assert.equal(session.tutorialFlightGuidance(),undefined);
});

test('the first flight never blocks on a retired prompt and braking supersedes afterburner advice',()=>{
 const {session,save,quest}=tutorialFixture('flight-checks'),p=save.player;
 p.dockedAt=undefined;
 for(const id of ['thrust','target-monitor','ship-monitor']){
  assert.equal(session.tutorialFlightGuidance().key,'flight-checks:'+id);
  session.handleTutorialEvent('flight-lesson',{id});
 }
 assert.equal(quest.stepId,'fly-vesper');
 const v=LOCATIONS.vesper;
 p.navTargetId=p.currentTargetId='vesper';
 p.position=[v.position[0],v.position[1],v.position[2]+hyperdriveArrivalRadius(v)];
 p.throttle=.5;
 assert.match(session.tutorialFlightGuidance().text,/thrust to maximum/);
 p.throttle=1;
 assert.match(session.tutorialFlightGuidance().text,/afterburner to get there quicker/);
 session.afterburning=true;
 assert.equal(session.tutorialFlightGuidance(),undefined);
 p.position[2]=v.position[2]+v.radius+5000;
 assert.equal(session.tutorialFlightGuidance().key,'fly-vesper:brake');
});

test('hint speech plays once per step, leaves ship notices silent and cannot dismiss a mission transmission',async()=>{
 const ui=Object.create(GameUI.prototype),heard=[];
 ui.voice={play(name,text){heard.push([name,text]);return {done:Promise.resolve(true)};}};
 ui.showPilotLine=(name,line)=>{ui.commsMessage={line};ui.speakTransmission(name,true);};
 ui.clearPilotLine=()=>{ui.commsMessage=undefined;};
 const pick=()=>ui.setTutorialHint('Rin Vek','Select the raider as your target.','defeat-raider:select-raider');
 pick();await ui.commsMessage.ended;ui.setTutorialHint();pick();
 assert.equal(heard.length,1);
 assert.equal(ui.commsMessage.line,heard[0][1]);
 ui.setTutorialHint('Wanderer','Open Paul’s transmission.','talk-paul:talk-paul');
 assert.equal(heard.length,1);
 ui.commsMessage={line:'Mayday!',story:true};ui.setTutorialHint();
 assert.equal(ui.commsMessage.line,'Mayday!');
});

test('an active call delays advice without losing the next lesson',()=>{
 const {session,save}=tutorialFixture('flight-checks');
 save.player.dockedAt=undefined;
 const hint=session.tutorialFlightGuidance(),ui=session.ui;
 let attempts=0;
 ui.setTutorialHint=()=>++attempts>1;
 session.updateTutorialGuidance(hint);assert.equal(session.lastTutorialHint,undefined);
 session.updateTutorialGuidance(hint);assert.equal(session.lastTutorialHint,hint.key);
 session.updateTutorialGuidance(undefined);assert.equal(session.lastTutorialHint,undefined);
});

test('owned equipment gets a free compatible mount; a full fit requires an explicit replacement',()=>{
 const {save}=tutorialFixture(),p=save.player;normalizeEquipmentInventory(p);const reactor=BASE_OUTFIT_ITEMS['sustained-reactor'];const free=equipmentInstallMount(p,reactor);assert.equal(free.key,'utility');assert.equal(mountItemId(p.outfitting.loadouts[p.shipId],free),null);
 const fit=p.outfitting.loadouts[p.shipId];for(const slot of inventoryMounts(p.shipId).filter(s=>s.key==='utility'))fit.utility[slot.index]='shield-mk2';
 assert.equal(equipmentInstallMount(p,reactor),undefined);const explicit=inventoryMounts(p.shipId).find(s=>s.key==='utility');assert.equal(equipmentInstallMount(p,reactor,explicit.mount.id).mount.id,explicit.mount.id);
});

test('the gifted reactor can be installed directly from local storage without a carry step',()=>{
 const {save,session}=tutorialFixture('fit-upgrade'),p=save.player;p.dockedAt='vesper';normalizeEquipmentInventory(p);const gift=createEquipmentRecord('sustained-reactor',{location:{kind:'station',stationId:'vesper'}});p.inventory.items[gift.id]=gift;
 const ui={save,inventoryItemId:gift.id,inventoryTab:'storage'},markup=renderEquipmentInventory(ui);assert.match(markup,/data-inventory-action="install"/);assert.match(markup,/Install · Utility/);
 const mount=equipmentInstallMount(p,BASE_OUTFIT_ITEMS['sustained-reactor']),credits=p.credits;assert.ok(equipmentAction(p,'install',{id:gift.id,mountId:mount.mount.id}).ok);assert.equal(p.credits,credits);assert.equal(p.inventory.items[gift.id].location.kind,'installed');
});

test('the first targeting lesson waits for a free channel and never repeats after a lock, a shot or a reload',async()=>{
 const {hydrateSave}=await import('../../src/game/save.js');
 for(const action of ['hint','lock','fire']){
  const {session:s,save,quest}=tutorialFixture('defeat-raider');
  save.player.dockedAt=undefined;
  const ash=s.ensureTutorialEnemy(),spoken=[];
  const update=()=>s.updateTutorialGuidance(s.tutorialFlightGuidance());
  s.ui.setTutorialHint=()=>false;
  update();
  assert.ok(!quest.flags.targetLessonDone);
  s.ui.setTutorialHint=(who,text)=>{if(text)spoken.push([who,text]);};
  if(action==='lock')s.applyTarget({kind:'ship',id:ash.id});
  if(action==='fire')s.lastPlayerGunAt=save.world.time;
  update();update();
  assert.deepEqual(spoken,action==='hint'?[['Rin Vek','Select the raider as your target.']]:[]);
  s.applyTarget({kind:'ship',id:ash.id});update();s.clearTarget();
  save.world.time+=70;update();
  assert.equal(s.tutorialFlightGuidance(),undefined);
  const resumed=tutorialFixture('defeat-raider',hydrateSave(JSON.parse(JSON.stringify(save))));
  resumed.session.ensureTutorialEnemy();
  assert.equal(resumed.session.tutorialFlightGuidance(),undefined);
 }
});

test('a nearby wingmate can acknowledge a player kill once, without talking over a call or praising another pilot',()=>{
 for(const [step,person,words] of [['rescue-paul','paul','Nice flying!'],['black-box-fight','rin','Nice shot!']]){
  const {session:s,save,lines,quest}=tutorialFixture(step);
  save.player.dockedAt=undefined;
  const first=s.ensureTutorialEnemy();
  const wing=s.ships.find(h=>h.tutorialCompanion && h.storyPersonId===person);
  assert.ok(wing);
  const count=()=>lines.filter(l=>l[1]===words).length;
  wing.position.splice(0,3,...first.position);
  s.acknowledgeTutorialKill(first,wing.id);
  wing.poweredDown=true;s.acknowledgeTutorialKill(first,'player');wing.poweredDown=false;
  s.ui.commsMessage={story:true};s.acknowledgeTutorialKill(first,'player');s.ui.commsMessage=undefined;
  assert.equal(count(),0);
  s.damageShip(first,100000,'player',first.position);
  assert.equal(count(),1);
  assert.equal(quest.flags['praised-'+first.tutorialEncounter],true);
  save.world.time+=180;
  const next=s.ships.find(h=>h.tutorialEncounter===first.tutorialEncounter&&h.hull>0);
  wing.position.splice(0,3,...next.position);
  s.damageShip(next,100000,'player',next.position);
  assert.equal(count(),1);
  assert.notEqual(s.tutorialFlightGuidance()?.key,step+':select-raider');
 }
});

test('Mara’s handoff keeps every seat occupied by the same guest until the next bar visit',async()=>{
 const {barRoster}=await import('../../src/game/barCustomers.js');
 const {session:s,save,quest}=tutorialFixture('decode-black-box');
 save.player.dockedAt='helix';quest.flags.rinDeparted=true;
 const ui=Object.create(GameUI.prototype);
 Object.assign(ui,{save,dockLocation:'helix',dockTerminal:'bar'});
 const ids=()=>ui.barPeople().map(p=>p.id);
 const seats=()=>barRoster('helix',ids(),save.world.seed+':'+save.world.time);
 const before=ids(),cast=seats();
 assert.ok(before.includes('mara-vek') && !before.includes('crew'));
 s.handleTutorialEvent('talked',{personId:'mara-vek',locationId:'helix'});
 assert.equal(quest.stepId,'complete');
 assert.deepEqual(ids(),before);
 assert.deepEqual(seats(),cast);
 // An independent visit observes the unlocked cast. The campaign browser
 // check also exercises leaving and re-entering through renderDock.
 const next=Object.assign(Object.create(GameUI.prototype),{save,dockLocation:'helix',dockTerminal:'bar'});
 const after=next.barPeople().map(p=>p.id);
 assert.ok(after.includes('crew') && after.some(id=>id.startsWith('regular-')));
});
