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
  ['survey-graveyard',undefined,null],['rescue-paul','Paul','paul'],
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

test('Vesper coaching waits for arrival and the 5,000 km boundary before asking the player to brake',()=>{
 const {session,save}=tutorialFixture('fly-vesper'),p=save.player,vesper=LOCATIONS.vesper;p.dockedAt=undefined;p.navTargetId=p.currentTargetId='vesper';p.rotation=[0,0,0,1];p.position=[vesper.position[0],vesper.position[1],vesper.position[2]+vesper.radius+70000];
 assert.match(session.tutorialFlightGuidance().text,/HYPERDRIVE/);session.autopilot=true;assert.equal(session.tutorialFlightGuidance(),undefined);
 save.world.time+=500;assert.equal(session.tutorialFlightGuidance(),undefined,'no premature arrival advice during cruise');
 session.autopilot=false;p.position[2]=vesper.position[2]+hyperdriveArrivalRadius(vesper);p.throttle=1;assert.equal(session.tutorialFlightGuidance().text,'Use the afterburner to get there quicker.');assert.doesNotMatch(session.tutorialFlightGuidance().text,/zero|slow down/);
 p.position[2]=vesper.position[2]+vesper.radius+4990;p.throttle=.5;p.velocity=[0,0,-30];assert.match(session.tutorialFlightGuidance().text,/thrust to zero/);
 p.throttle=0;p.velocity.fill(0);assert.equal(session.tutorialFlightGuidance(),undefined);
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
 const pick=()=>ui.setTutorialHint('Paul','Select the raider as your target.','rescue-paul:select-raider');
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
