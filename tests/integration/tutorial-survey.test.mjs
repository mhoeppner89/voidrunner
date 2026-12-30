import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {syncSurveyMarkers, PASSIVE_MARKER} from '../../src/game/surveyMarkers.js';
import {KIND} from '../../src/game/shipDamageFx.js';
import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three.module.min.js';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {hydrateSave} from '../../src/game/save.js';
import {career} from '../helpers/crew.mjs';
import {GameSession} from '../../src/game/game.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {AudioManager} from '../../src/game/audio.js';
import {PIECES_BY_CONTEXT,isApproved} from '../../src/game/musicScore.js';
import {LOCATIONS,hyperdriveArrivalRadius} from '../../src/game/data.js';
import {SURVEY_FIXES,RESCUE_ENTRY} from '../../src/game/mourningCorridors.js';
import {fieldLanes} from '../../src/game/fieldLanes.js';
import {corridorClear} from '../../src/game/fieldRoadmap.js';
import {advanceSurveyFleet,SURVEY_LOOKOUT} from '../../src/game/flagshipFleet.js';
import {tutorialWreckPoint} from '../../src/game/tutorialRuntime.js';
import {DE_CATALOG} from '../../src/game/i18n-de.js';
import {ADVENTURE_DIALOGUES,dialogueText} from '../../src/game/adventureDialogues.js';
const axes={pitch:0,yaw:0,roll:0,throttleDelta:0};
function surveyFlight(range=3000,step='survey-graveyard',existing){
 const f=tutorialFixture(step,existing),s=f.session,p=f.save.player;s.activeInstanceId='mourning-line';p.dockedAt=undefined;p.navTargetId='mourning-line';
 if(step==='paul-sos')f.quest.flags.surveyIndex=2;
 if(step==='survey-carrier')f.quest.flags.surveyIndex=3;
 s.ensureTutorialFieldTarget();const marker=s.tutorialFieldTarget();p.position=marker.position.map((v,i)=>v+(i===2?range:0));p.rotation=[0,0,0,1];p.velocity.fill(0);p.angularVelocity.fill(0);p.throttle=.35;
 Object.assign(s,{hyperdriveEncounterAt:null,hyperdriveFx:'none',playerEmissionHeat:0,hyperdriveReturnThrottle:.35});
 Object.assign(s,{readyJumpPoint:()=>undefined,resolvePlayerCollisions(){},ensurePlayerEntryClearance(){},resetPlayerInterpolation(){},getAvoidanceVector:()=>s.tmpAvoidance.set(0,0,0),setHyperdriveStatus(message){s.hyperdriveStatus=message;},requestDroneDeparture:()=>true,recallMiningDrones(){},hyperdriveCooldownRemaining:()=>0});
 return {...f,marker};
}
function flyToDrop(s){
 assert.equal(s.autopilot,true);
 for(let i=0;i<600&&s.autopilot;i++){
  s.save.world.time+=1/60;
  s.updatePlayer(1/60,axes);
  if(s.autopilot)assert.ok(!s.ships.some(h=>h.tutorialEncounter==='rescue'));
 }
 assert.equal(s.hyperdriveFx,'drop');
}
test('the rescue flight closes on Paul from the far side under thrust',()=>{
 const {session:s,save,quest,marker}=surveyFlight(1000,'paul-sos');
 save.player.position=[...SURVEY_FIXES[1]];
 s.updateTutorialCampaignRuntime();
 const paul=s.ensureTutorialCompanion(),position=[...paul.position];
 const v=p=>new THREE.Vector3(...p);
 const incoming=s.ships.filter(h=>h.tutorialEncounter==='rescue');
 assert.equal(incoming.length,3);
 assert.deepEqual(incoming[0].position,RESCUE_ENTRY);
 assert.equal(v(marker.position).distanceTo(v(save.player.position)),1000);
 assert.equal(v(marker.position).distanceTo(v(RESCUE_ENTRY)),1000);
 for(const ship of incoming){
  assert.equal(ship.jumpArrivalAt,undefined);
  assert.ok(v(ship.position).distanceTo(v(save.player.position))>1500);
  assert.ok(v(ship.velocity).dot(v(marker.position).sub(v(ship.position)))>0);
 }
 save.player.position=marker.position.map((n,i)=>n+(i===0?400:0));
 s.updateTutorialCampaignRuntime();
 assert.equal(quest.stepId,'rescue-paul');
 assert.equal(quest.flags.surveyIndex,3);
 assert.deepEqual(paul.position,position);
 assert.equal(paul.awaitingRescue,false);
 assert.equal(s.ships.length,4);
});
test('Paul warns once under power, then teaches coasting without requiring it',()=>{
 const {session:s,lines,save,quest}=surveyFlight(1200,'survey-carrier');
 const p=save.player;p.transponder=true;p.velocity[0]=100;
 s.fieldLesson(quest,1);s.fieldLesson(quest,3);
 assert.equal(lines.length,1);assert.match(lines[0][1],/transponder/);
 const r=surveyFlight(1200,'survey-carrier',hydrateSave(JSON.parse(JSON.stringify(save))));
 r.save.player.velocity[0]=100;
 r.session.fieldLesson(r.quest,11);r.session.fieldLesson(r.quest,22);
 assert.equal(r.lines.length,1);assert.match(r.lines[0][1],/coasting/);
 assert.equal(r.save.player.transponder,true);
 const dark=surveyFlight(1200,'survey-carrier');
 dark.save.player.transponder=false;dark.save.player.velocity[0]=100;dark.session.coasting=true;
 dark.session.fieldLesson(dark.quest,1);dark.session.fieldLesson(dark.quest,5);
 assert.equal(dark.lines.length,0);
});
function homeFlight(){
 const f=surveyFlight(5000,'survey-carrier'),{session:s,quest,save}=f;
 quest.stepId='return-helix';quest.flags['briefingRead-paul-clear']=quest.flags['briefingShown-paul-clear']=true;
 quest.flags.paulWarnedCruiser=2;
 s.activeInstanceId=undefined;
 Object.assign(save.player,{navTargetId:'helix',currentTargetId:'helix',position:LOCATIONS.helix.position.map((n,i)=>n+(i===2?6000:0)),transponder:false});
 s.playTutorialBriefing=GameSession.prototype.playTutorialBriefing;
 const calls=[];s.ui.showStoryLine=(...args)=>calls.push(args);
 return {...f,calls};
}
test('returning dark after a second command gets a peaceful Helix check, including a reload during the call',()=>{
 const {session:s,save,quest,lines,calls}=homeFlight();
 s.toggleHyperdrive();assert.ok(!s.autopilot);assert.match(lines[0][1],/back on/);
 s.toggleHyperdrive();assert.equal(lines[1][1],'Have it your way...');
 assert.equal(calls.length,0);
 flyToDrop(s);
 assert.deepEqual(calls.map(c=>c[3]),['tutorial-helix-patrol']);
 assert.ok(quest.flags.helixPatrolPending);
 assert.equal(save.player.transponder,false);
 assert.equal(s.ships.some(h=>h.hostile),false);
 const restored=tutorialFixture('return-helix',hydrateSave(JSON.parse(JSON.stringify(save))));
 const r=restored.session;
 r.playTutorialBriefing=GameSession.prototype.playTutorialBriefing;
 r.ui.showStoryLine=(...args)=>calls.push(args);
 r.restoreTutorialRuntime();
 assert.equal(calls.length,2);
 assert.equal(calls[1][3],'tutorial-helix-patrol');
 r.finishTutorialBriefing('tutorial-helix-patrol',true);
 assert.equal(restored.save.player.transponder,true);
 assert.ok(!restored.quest.flags.helixPatrolPending);
 assert.equal(restored.quest.stepId,'return-helix');
 r.restoreTutorialRuntime();assert.equal(calls.length,2);
 r.handleTutorialEvent('docked',{locationId:'helix'});assert.equal(restored.quest.stepId,'mara-debrief');
});
test('complying, cancelling a jump and other destinations do not provoke the Helix patrol',()=>{
 const {session:s,save,calls,lines}=homeFlight();
 assert.equal(s.paulDriveWarning(LOCATIONS.vesper),false);
 s.toggleHyperdrive();s.toggleTransponder();s.toggleHyperdrive();flyToDrop(s);
 assert.equal(lines.length,1);assert.equal(calls.length,0);
 const cancelled=homeFlight();
 cancelled.session.toggleHyperdrive();cancelled.session.toggleHyperdrive();cancelled.session.toggleHyperdrive();
 assert.equal(cancelled.session.autopilot,false);assert.equal(cancelled.calls.length,0);
 assert.ok(!cancelled.quest.flags.helixPatrolPending);
 assert.equal(save.player.transponder,true);
});
test('survey fixes never permit short jumps through interference, even at long range',()=>{
 for(const range of [1200,2000,2500]){
  const {session:s,save}=surveyFlight(range);
  save.world.fieldVoyage={field:'mourning-line'};
  assert.equal(s.hyperdriveBlockReason()?.kind,'debris');
  s.toggleHyperdrive();assert.ok(!s.autopilot);
  assert.equal(save.player.navTargetId,'mourning-line');
 }
});
test('local survey markers stay usable without repeated targeting and jump advice',()=>{
 const {session:s,save,marker}=surveyFlight(3000);save.player.currentTargetId='paul';assert.equal(s.tutorialFlightGuidance(),undefined);
 save.player.currentTargetId=marker.id;assert.equal(s.tutorialFlightGuidance(),undefined);assert.equal(s.tutorialLocalWaypoint().id,marker.id);
});
test('entering the survey field during a location jump does not silently retarget it',()=>{
 const {session:s,save}=surveyFlight();s.autopilot=true;s.hyperdriveWaypoint=undefined;
 assert.equal(s.hyperdriveDestination(),LOCATIONS['mourning-line']);s.autopilot=false;assert.equal(s.hyperdriveDestination().kind,'waypoint');assert.equal(save.player.navTargetId,'mourning-line');
});
test('survey visits need less than 100 km, accept speed and catch swept flybys once',()=>{
 const {session:s,save,quest,marker}=surveyFlight();const p=save.player;p.position=marker.position.map((v,i)=>v+(i===0?100:0));p.velocity=[900,0,0];
 assert.equal(s.updateTutorialSurveyProgress(),false);p.position[0]-=.1;assert.equal(s.updateTutorialSurveyProgress(),true);assert.equal(quest.flags.surveyIndex,1);assert.equal(s.updateTutorialSurveyProgress(),false);
 const next=s.tutorialFieldTarget();p.position=next.position.map((v,i)=>v+(i===0?-180:0));s.tutorialSurveyTrack=undefined;assert.equal(s.updateTutorialSurveyProgress(),false);p.position[0]+=360;
 assert.equal(s.updateTutorialSurveyProgress(),true);assert.equal(quest.flags.surveyIndex,2);
 const third=s.tutorialFieldTarget();p.position=[...third.position];s.autopilot=true;assert.equal(s.updateTutorialSurveyProgress(),false);assert.equal(quest.stepId,'paul-sos');
});
test('survey legs, intercept and service buoy have clear flight corridors',()=>{
 const v=p=>new THREE.Vector3(...p),lanes=fieldLanes('mourning-line');
 for(const seed of [718,4242,175,941,3,90210]){
  const {save}=tutorialFixture('survey-graveyard');save.world.seed=seed;
  const s=career(save),p=save.player;
  delete p.dockedAt;p.position=[...lanes[0].arrival];s.updateActiveInstance(true);s.ensureObstacleGrid();
  const route=[p.position,...SURVEY_FIXES,SURVEY_LOOKOUT,lanes[3].position];
  for(let i=1;i<route.length;i++){
   const a=v(route[i-1]),b=v(route[i]),km=a.distanceTo(b);
   if(i<=5)assert.ok(i===3?km===1000:km>=1200&&km<=2000,'leg '+i+' '+km);
   assert.ok(corridorClear(s,a,b),seed+' leg '+i);
  }
  assert.ok(corridorClear(s,v(RESCUE_ENTRY),v(route[3])));
  assert.ok(!s.driveObstruction(LOCATIONS.helix,v(lanes[3].position)));
 }
});
test('Paul closes a full-cruise gap and clears the carrier approach while calling the radar returns in order',()=>{
 const {save,quest}=tutorialFixture('survey-carrier'),p=save.player;
 save.world.seed=718;quest.flags.surveyIndex=4;
 p.dockedAt=undefined;p.position=[...SURVEY_FIXES[3]];p.velocity.fill(0);p.throttle=1;p.transponder=false;
 const v=a=>new THREE.Vector3(...a),d=v(SURVEY_FIXES[4]).sub(v(p.position)).normalize();
 new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,-1),d).toArray(p.rotation);
 d.clone().multiplyScalar(50).toArray(p.velocity);
 const s=career(save);
 s.updateActiveInstance(true);s.ensureObstacleGrid();s.updateTutorialCampaignRuntime();
 const paul=s.ships.find(h=>h.storyPersonId==='paul');
 paul.rotation.splice(0,4,...p.rotation);paul.velocity.splice(0,3,...p.velocity);v(paul.position).addScaledVector(d,-220).toArray(paul.position);
 const f=quest.flags, fleet=s.tutorialFleet;
 assert.ok(f.carrierRemark&&!f.fleetContact&&!fleet.contact);
 let unidentified=false,identified=false;
 for(let i=0;i<60*40&&!f.fleetCovered;i++){
  s.updateSimulation(1/60,{throttleSet:1});s.updateTutorialRadio();
  if(!unidentified&&f.fleetContact){
   const marks=s.radarContacts([]);
   assert.equal(marks.filter(m=>m.type==='unresolved').length,1);
   assert.ok(!marks.some(m=>m.surveyFlyby));unidentified=true;
  }
  if(!identified&&f.fleetIdentified){
   assert.ok(unidentified);assert.ok(s.radarContacts([]).some(m=>m.surveyFlyby));identified=true;
   assert.equal(p.currentTargetId,'tutorial-hide');
   assert.ok(v(p.position).distanceTo(v(SURVEY_FIXES[4]))>100,'no trip to the old scan point');
   assert.equal(s.tutorialFieldTarget().id,'tutorial-hide');
  }
 }
 assert.ok(identified&&f.fleetCovered);assert.equal(quest.stepId,'hide-patrol');
 // Keep flying through the old scan point. It must not retake the lock.
 for(let i=0;i<60*40&&v(p.position).distanceTo(v(SURVEY_FIXES[4]))>95;i++)s.updateSimulation(1/60,{throttleSet:1});
 assert.equal(p.currentTargetId,'tutorial-hide');
 const gap=v(p.position).distanceTo(v(paul.position));
 assert.ok(gap<170,'separation at the carrier: '+gap);assert.equal(paul.hull,paul.maxHull);
});
test('the convoy enters as a single unknown, resolves, then Paul gives live cover instructions',()=>{
 const {session:s,save,quest,lines}=tutorialFixture('carrier-wait'),p=save.player;
 p.dockedAt=undefined;p.position=[...SURVEY_FIXES[4]];p.transponder=false;p.velocity.fill(0);quest.flags.surveyIndex=5;
 s.playTutorialBriefing=()=>assert.fail('paused flight');s.ensureTutorialEnemy();
 const fleet=s.tutorialFleet;
 assert.ok(fleet.ships.every(h=>Math.hypot(...h.position.map((x,i)=>x-p.position[i]))>s.playerStats().radarRange));
 for(let i=0;i<120&&!quest.flags.fleetCovered;i++){
  save.world.time++;advanceSurveyFleet(s);s.updateTutorialCampaignRuntime();
  if(fleet.approaching && fleet.contact)assert.equal(quest.flags.fleetContact,true);
 }
 assert.equal(quest.stepId,'hide-patrol');assert.ok(quest.flags.fleetCovered);
 const radio=lines.filter(l=>l[0]==='Paul').map(l=>l[1]);
 assert.equal(radio.length,3);assert.match(radio[0],/No ID/);assert.match(radio[1],/frigate/);assert.match(radio[2],/hangar/);
});
test('resuming an unread patrol briefing restores it once, then respects completion',()=>{
 for(const [step,id]of [['return-helix','paul-clear']]){
  const {session:s,quest,save}=tutorialFixture(step),shown=[];save.player.dockedAt=undefined;s.activeInstanceId='mourning-line';quest.flags['briefingShown-'+id]=true;
  s.ensureTutorialHidePosition=()=>tutorialWreckPoint('concord-carrier-wreck',true);s.hostilesVisibleNear=()=>true;s.playTutorialBriefing=GameSession.prototype.playTutorialBriefing;s.ui.showStoryLine=(...args)=>shown.push(args);
  s.restoreTutorialRuntime();s.restoreTutorialRuntime();assert.equal(shown.length,1);assert.equal(shown[0][3],'tutorial-'+id);
  s.finishTutorialBriefing('tutorial-'+id,true);s.restoreTutorialRuntime();assert.equal(shown.length,1);
 }
});
test('hidden Paul chatter is spaced, one-off, and the post-patrol briefing opens despite nearby pirates',()=>{
 const {session:s,save,quest,lines}=tutorialFixture('hide-patrol'),p=save.player;p.dockedAt=undefined;p.position=tutorialWreckPoint('concord-carrier-wreck',true);p.velocity.fill(0);p.transponder=false;s.playerEmissionHeat=0;
 s.ensureTutorialCompanion=()=>{};s.queueTutorialMaraCall=()=>{};s.lineBlocked=()=>true;s.ships=[{id:'patrol',tutorialPatrol:true,tutorialEncounter:'patrol',hull:100,position:[...p.position],holdFire:true}];quest.flags['briefingRead-paul-hide']=true;
 const shown=[];s.ui.showStoryLine=(...args)=>shown.push(args);s.hostilesVisibleNear=()=>true;s.playTutorialBriefing=GameSession.prototype.playTutorialBriefing;const start=save.world.time;
 assert.equal(s.tutorialMusicContext(),'stealth');
 s.ensureTutorialEnemy();
 for(const elapsed of [0,1,6,7,8,13,14,15,19,60,67,86,118]){save.world.time=start+elapsed;advanceSurveyFleet(s);s.updateTutorialCampaignRuntime();}
 const chatter=lines.filter(l=>l[0]==='Paul');assert.equal(chatter.length,3);assert.match(chatter[1][1],/two tugs/);assert.match(chatter[2][1],/Thanks/);
 save.world.time=start+122;advanceSurveyFleet(s);s.updateTutorialCampaignRuntime();assert.equal(quest.stepId,'return-helix');assert.equal(s.tutorialMusicContext(),undefined);assert.equal(shown.at(-1)[3],'tutorial-paul-clear');assert.ok(quest.flags['briefingShown-paul-clear']);
 const count=shown.length;s.updateTutorialCampaignRuntime();assert.equal(shown.length,count);
});
test('Paul resumes formation after a real scenery contact clears his route',()=>{
 const {session:s,save}=tutorialFixture('hide-patrol');save.player.dockedAt=undefined;const paul=s.ensureTutorialCompanion(true);
 s.currentDockLocationIds=()=>[];const panel={id:'carrier-panel',x:paul.position[0]+35,y:paul.position[1],z:paul.position[2],radius:50,collisionRadius:50,losRadius:50};
 s.forEachObstacleInBox=(...args)=>args.at(-1)(panel);paul.velocity.splice(0,3,25,0,0);s.resolveNpcCollisions(paul);assert.equal(paul.destination,undefined);assert.equal(paul.poweredDown,false);
 const goal=s.tutorialFormationGoal().clone().addScaledVector(s.tmpTutorialRight,-96);paul.position.splice(0,3,goal.x+80,goal.y,goal.z);paul.velocity.fill(0);
 let travel=0;s.updateTravelAI=()=>travel++;s.updateTutorialCompanion(paul,1/60);assert.equal(travel,1);assert.deepEqual(paul.destination,goal.toArray());
});
test('stealth score yields to actual aggression and uses the audio context transition',()=>{
 const {session:s,save}=tutorialFixture('hide-patrol');save.player.dockedAt=undefined;s.ships=[{tutorialPatrol:true,hull:50,holdFire:true,targetId:undefined}];assert.equal(s.tutorialMusicContext(),'stealth');
 s.ships[0].targetId='player';s.ships[0].holdFire=false;assert.equal(s.tutorialMusicContext(),'combat');
 // The manager resolves stealth/combat/ambient and hands the result to the score.
 const a=Object.create(AudioManager.prototype),changes=[];Object.assign(a,{context:{currentTime:0},enabled:true,stationMode:false,musicContext:'graveyard',currentContext:'graveyard',dangerLevel:.8,musicVolume:0,effectsVolume:0,engine:{update(){}},ambience:{update(){}},music:{update(dt,context){if(changes.at(-1)!==context)changes.push(context);}}});
 a.update(1/60,0,false,0,0,'stealth');assert.equal(a.currentContext,'stealth');a.update(1/60,0,false,0,1,'stealth');assert.equal(a.currentContext,'combat');a.dangerLevel=0;a.update(1/60,0,false,0,0,'graveyard');assert.equal(a.currentContext,'combat','the fight holds briefly after the last attacker');a.context.currentTime=20;a.update(1/60,0,false,0,0,'graveyard');assert.deepEqual(changes,['stealth','combat','graveyard']);
 // Hiding plays a recorded western piece held on its loop.
 const stealth=PIECES_BY_CONTEXT.stealth.filter(isApproved);
 assert.ok(stealth.length);
 for(const piece of stealth){assert.match(piece.track,/^score\/.+\.mp3$/);assert.ok(!piece.once);assert.ok(piece.loop[1]>piece.loop[0]);}
});
test('both languages explain genuine transponder controls and station access matches the lesson',()=>{
 for(const language of ['de','en']){
  const hide=Object.values(ADVENTURE_DIALOGUES['paul-hide'].nodes).map(n=>dialogueText(n.text,language)).join(' '),clear=Object.values(ADVENTURE_DIALOGUES['paul-clear'].nodes).map(n=>dialogueText(n.text,language)).join(' ');
  const rescue=dialogueText(ADVENTURE_DIALOGUES['paul-rescue'].nodes.transponder.text,language);
  assert.doesNotMatch(hide,/XPDR/);
  assert.match(ADVENTURE_DIALOGUES['paul-hide'].nodes.cover.choices[0].label[language],/Nachbrenner.*Radarimpuls|boost.*radar pulse/);
  for(const line of [rescue,clear]){assert.match(line,/XPDR/);assert.doesNotMatch(line,/\bB\b/);}
  const controls=Object.entries(DE_CATALOG).filter(([en])=>en.includes('XPDR switch, or press B.'));
  assert.equal(controls.length,2);
  for(const [en,de] of controls){const line=language==='en'?en:de;assert.match(line,/gedrückt|hold/i);assert.match(line,/\bB\b/);}
  assert.match(hide,language==='de'?/Fregatte und zwei Korvetten/:/frigate and two corvettes/);
  assert.match(rescue,/Einladung|einladen|invitation/);
  assert.match(rescue,/grün|green/);
  assert.match(ADVENTURE_DIALOGUES['paul-rescue'].nodes.route.choices[0].label[language],/gefunden|find you/);
  assert.match(clear,/TRANSPONDER (AUS|OFF)/);assert.match(clear,/Patrouillen|patrols/);assert.match(clear,/mit oder ohne|with or without/);
 }
 const {session:s}=tutorialFixture();for(const location of Object.values(LOCATIONS).filter(l=>l.kind==='station'))assert.notEqual(s.darkDockPolicy(location.id),'deny',location.id);assert.equal(s.darkDockPolicy('helix'),'syndicate');
});
test('SV-12 keeps its authored dimensions, spin axis, HUD range and pooled jets', async t => {
    const {session:s,marker} = surveyFlight();
    const view = Object.assign(Object.create(SpaceRenderer.prototype), {
        scene:new THREE.Scene(), camera:new THREE.PerspectiveCamera(), systemId:'helios-verge', skyTime:0,
        locationMeshes:new Map(), surveyMissions:[],
    });
    const bitmap = globalThis.createImageBitmap;
    globalThis.createImageBitmap = async () => ({width:512,height:512});
    t.after(() => { globalThis.createImageBitmap = bitmap; view.disposeObject(view.scene); });
    const requests = t.mock.method(globalThis,'fetch',async url => new Response(await readFile(new URL(url))));
    syncSurveyMarkers(view);
    assert.equal(requests.mock.callCount(),0,'no survey download for ordinary departures');
    for (const kind of ['asteroid','wreck']) {
        view.setMissionMarker({...marker,kind});
        syncSurveyMarkers(view);
        assert.equal(requests.mock.callCount(),0,kind);
    }
    view.setMissionMarker(marker);
    syncSurveyMarkers(view);
    assert.ok(marker.chartFix);
    assert.equal(requests.mock.callCount(),0,'chart fixes use only HUD and radar');
    assert.equal(view.missionMarker,undefined);
    const hide=tutorialFixture('hide-patrol').session.tutorialFieldTarget();
    assert.equal(hide.id,'tutorial-hide');
    view.setMissionMarker(hide);
    syncSurveyMarkers(view);
    assert.ok(hide.chartFix);
    assert.equal(requests.mock.callCount(),0,'no satellite in the hangar sightline');
    view.setMissionMarker({kind:'waypoint',id:'survey-probe',position:marker.position});
    view.camera.position.fromArray(LOCATIONS.vesper.position);
    syncSurveyMarkers(view);
    const batch = view.surveyMarkers;
    await batch.ready;
    syncSurveyMarkers(view);
    const {mesh} = batch;
    assert.ok(mesh.isInstancedMesh && mesh.geometry.index.count / 3 <= 1200);
    assert.equal(mesh.visible,false);
    assert.equal(s.save.player.currentTargetId,marker.id,'distant target remains selected');
    const points = mesh.geometry.attributes.position;
    let ring = 0, core = 0, tip = 0;
    for (let i=0; i<points.count; i++) {
        const radius = Math.hypot(points.getX(i),points.getZ(i)), y = points.getY(i);
        if (Math.abs(y-.43)<1e-4) ring = Math.max(ring,radius);
        if (Math.abs(y-1.34)<1e-4) core = Math.max(core,radius);
        tip = Math.max(tip,y);
    }
    assert.ok(Math.abs(core-3.5)<1e-4 && Math.abs(ring-5.5)<1e-4 && Math.abs(tip-3.22-7)<1e-4);
    const pose = () => { const matrix = new THREE.Matrix4(); mesh.getMatrixAt(0,matrix); return matrix; };
    const emissions = [], fx = {emit(kind,pos,vel){emissions.push({kind,pos:pos.clone(),vel:vel.clone()});}};
    const near = () => view.camera.position.fromArray(marker.position).addScalar(250);
    near();
    syncSurveyMarkers(view,fx);
    assert.ok(mesh.visible && mesh.count === 1);
    const start = pose();
    view.camera.rotation.set(.6,.4,.2);
    syncSurveyMarkers(view,fx);
    assert.ok(pose().equals(start),'the probe never billboards');
    const jetAt = batch.slots[0].nextPuff;
    assert.ok(jetAt >= 3 && jetAt <= 5);
    view.skyTime = jetAt;
    syncSurveyMarkers(view,fx);
    const spun = pose();
    assert.ok(!spun.equals(start));
    assert.deepEqual(spun.elements.slice(4,7),start.elements.slice(4,7),'fixed spin axis');
    assert.ok(Math.abs(spun.getMaxScaleOnAxis()-1)<1e-6);
    assert.equal(emissions.length,4);
    for (const {kind,pos,vel} of emissions) {
        assert.equal(kind,KIND.coldGas);
        assert.ok(pos.equals(emissions[0].pos));
        const normal = pos.clone().sub(new THREE.Vector3(...marker.position));
        assert.ok(Math.abs(normal.length()-6.88)<1e-5 && normal.angleTo(vel)<1e-6);
    }
    view.skyTime = batch.slots[0].nextPuff;
    assert.ok(view.skyTime-jetAt >= 3 && view.skyTime-jetAt <= 5);
    view.camera.position.fromArray(marker.position).z += 2000;
    syncSurveyMarkers(view,fx);
    assert.ok(mesh.visible && Math.abs(pose().getMaxScaleOnAxis()-1)<1e-6);
    assert.equal(emissions.length,4,'no distant jets');
    near();
    view.reducedHyperdriveMotion = true;
    view.skyTime += 30;
    syncSurveyMarkers(view,fx);
    assert.ok(pose().equals(start) && batch.clock.value === 0 && emissions.length === 4);
    view.setMissionMarker();
    syncSurveyMarkers(view);
    assert.equal(mesh.visible,false);

    view.systemId = 'hushstep';
    const proxy = new THREE.Group();
    view.locationMeshes.set(PASSIVE_MARKER,{surveyProxy:proxy});
    view.camera.position.fromArray(LOCATIONS[PASSIVE_MARKER].position).z += 200;
    const job = {kind:'survey',destination:'hushstep:work-deadwater-service-drift'};
    view.surveyMissions.push(job,job,{kind:'survey',destination:PASSIVE_MARKER});
    syncSurveyMarkers(view);
    assert.equal(proxy.visible,false);
    assert.equal(batch.count,2,'a single probe per site, even with repeated jobs');
    assert.equal(mesh.count,2,'the nearby passive marker and survey share a draw');
    view.surveyMissions.length = 0;
    syncSurveyMarkers(view);
    assert.equal(mesh.count,1);
    view.systemId = 'triskel';
    view.surveyMissions.push({kind:'survey',destination:'triskel:sample-buoy'});
    syncSurveyMarkers(view);
    assert.equal(batch.count,0,'the sample buoy has its own hardware');
    assert.equal(mesh.visible,false);
    assert.equal(requests.mock.callCount(),1);
});

test('cockpit flashes follow the local hit direction and respect range, reduced effects and observer mode',()=>{
    const {session:s,save}=surveyFlight();
    const seen=[];
    s.ui.cockpitArtwork={active:true,flashLight:(...args)=>seen.push(args)};
    save.player.position=[0,0,10];
    save.player.rotation=[0,1,0,0];
    s.cockpitFlash('shield',[20,0,10],10);
    assert.deepEqual(seen[0].slice(0,3),['shield',-1,0]);
    s.cockpitFlash('blast',[130,0,10],1);
    assert.equal(seen[1][3],.5);
    s.cockpitFlash('blast',[400,0,10],1);
    save.settings.reducedDamageEffects=true;
    s.cockpitFlash('shield',[20,0,10],10);
    save.settings.reducedDamageEffects=false;
    s.arena={observer:true};
    s.cockpitFlash('blast',[5,0,10],1);
    assert.equal(seen.length,2);
});

test('Paul calls again after an interrupted rescue conversation and locks survey fix four on completion',()=>{
 const {session:s,save,quest}=tutorialFixture('rescue-paul');
 save.player.dockedAt=undefined;quest.flags.surveyIndex=3;
 const shown=[];s.ui.showStoryLine=(...args)=>shown.push(args[3]);
 s.playTutorialBriefing=GameSession.prototype.playTutorialBriefing;
 for(let i=0;i<9;i++)quest.flags['defeated-rescue-'+i]=true;
 s.updateTutorialCampaignRuntime();
 assert.equal(quest.stepId,'talk-paul');
 assert.deepEqual(shown,['tutorial-paul-rescue']);
 s.finishTutorialBriefing('tutorial-paul-rescue',false);
 save.world.time+=5;
 s.updateTutorialCampaignRuntime();s.updateTutorialCampaignRuntime();
 assert.deepEqual(shown,['tutorial-paul-rescue','tutorial-paul-rescue']);
 s.finishTutorialBriefing('tutorial-paul-rescue',true);
 assert.equal(quest.stepId,'survey-carrier');
 assert.equal(save.player.currentTargetId,'tutorial-survey-3');
 s.updateTutorialCampaignRuntime();assert.equal(shown.length,2);
});

test('rescue guidance distinguishes distant reinforcements, a masked survivor and leaving the graveyard',()=>{
 const {session:s,save,quest}=tutorialFixture('rescue-paul');
 save.player.dockedAt=undefined;
 s.ensureTutorialEnemy();
 const first=s.ships.filter(h=>h.tutorialEncounter==='rescue');
 assert.equal(first.length,3);
 for(const ship of first){
  ship.hull=0;
  s.handleTutorialEvent('ship-defeated',{tutorialEncounter:'rescue',tutorialIndex:ship.tutorialIndex});
 }
 s.updateTutorialCampaignRuntime();
 assert.equal(s.tutorialSummary().progress,'3/9');
 const wave=s.ships.filter(h=>h.tutorialEncounter==='rescue'&&h.hull>0);
 assert.equal(wave.length,3);assert.ok(wave.every(h=>h.jumpArrivalAt==null));
 save.player.position=wave[0].position.map((x,i)=>x+(i===0?400:0));
 save.world.time+=5;s.updateTutorialCampaignRuntime();
 s.lineBlocked=()=>true;
 assert.equal(s.tutorialFlightGuidance(),undefined,'a brief occlusion is not a lost flight');
 s.updateRescueSearch(quest,save.world.time);
 save.world.time+=10;s.updateRescueSearch(quest,save.world.time);
 save.player.position=[...s.rescueFix.position];
 assert.equal(s.tutorialFlightGuidance().key,'rescue-paul:search');
 assert.equal(quest.stepId,'rescue-paul');
 s.lineBlocked=()=>false;
 assert.equal(s.tutorialFlightGuidance(),undefined);
 s.activeInstanceId=undefined;
 assert.equal(s.tutorialFlightGuidance(),undefined);
});

test('a lost last raider searches the charted cruiser without getting a lock or a free kill',()=>{
 const {session:s,save,quest}=tutorialFixture('rescue-paul'),p=save.player;
 const fix=tutorialWreckPoint('concord-cruiser-alpha-wreck');
 p.dockedAt=undefined;p.position=[...fix];p.position[0]+=900;
 quest.flags.surveyIndex=3;quest.flags['survey-position-2']=fix;
 for(const key of ['entered-rescue','reinforced-rescue','reinforced-rescue-6'])quest.flags[key]=true;
 for(let i=0;i<8;i++)quest.flags['defeated-rescue-'+i]=true;
 const h=s.ensureTutorialEnemy();
 const oldAnchor=fix.map((x,i)=>i===1?x+3200:x);
 Object.assign(h,{position:[...oldAnchor],playerAwareness:0,playerSensorAwareness:0,entryIntelUntil:0});
 h.task.anchor=oldAnchor;
 s.updateTutorialCampaignRuntime();
 assert.equal(s.tutorialSummary().progress,'8/9');
 assert.equal(s.tutorialFieldTarget(),undefined);
 save.world.time+=10;s.updateTutorialCampaignRuntime();
 const search=h.search;
 assert.deepEqual(search.anchor,fix);assert.notDeepEqual(search.anchor,p.position);
 assert.deepEqual(h.position,oldAnchor);assert.equal(s.canTargetShip(h),false);
 assert.equal(p.currentTargetId,'tutorial-rescue-cruiser');
 assert.equal(s.tutorialFlightGuidance().key,'rescue-paul:regroup');
 save.world.time++;s.updateTutorialCampaignRuntime();assert.equal(h.search,search);
 h.position=p.position.map((x,i)=>i===2?x+100:x);h.playerSensorAwareness=1;
 s.updateTutorialCampaignRuntime();assert.equal(s.tutorialFieldTarget(),undefined);
 assert.equal(p.currentTargetId,undefined);assert.equal(quest.stepId,'rescue-paul');
 let saved=0;s.persistSave=()=>saved++;
 h.hull=0;s.handleTutorialEvent('ship-defeated',{tutorialEncounter:'rescue',tutorialIndex:8});
 assert.equal(saved,1);s.updateTutorialCampaignRuntime();assert.equal(quest.stepId,'talk-paul');
});
