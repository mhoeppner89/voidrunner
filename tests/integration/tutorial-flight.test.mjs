import {SURVEY_FIXES} from '../../src/game/mourningCorridors.js';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {advanceSurveyFleet,checkpointSurveyFleet,SURVEY_LOOKOUT} from '../../src/game/flagshipFleet.js';
import {hydrateSave} from '../../src/game/save.js';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {tutorialWreckPoint} from '../../src/game/tutorialRuntime.js';
import {LOCATIONS,hyperdriveArrivalRadius} from '../../src/game/data.js';
import {graveyardWreckInteriorAt} from '../../src/game/worldData.js';

test('flight inputs and both cockpit monitor actions complete the flight lesson',()=>{
 const {save,quest,session}=tutorialFixture('flight-checks');save.player.dockedAt=undefined;save.player.velocity=[0,0,-session.playerStats().maxSpeed];save.player.throttle=1;
 session.updateTutorialFlightChecks(1,{yaw:.4});session.afterburning=true;session.updateTutorialFlightChecks(2,{});assert.ok(!quest.flags['learned-boost']);session.handleTutorialEvent('flight-lesson',{id:'target-monitor'});session.handleTutorialEvent('flight-lesson',{id:'ship-monitor'});assert.equal(quest.stepId,'fly-vesper');
});
test('afterburner learning starts only during the Vesper approach, and does not block landing',()=>{
 const {save,quest,session}=tutorialFixture('fly-vesper'),p=save.player,v=LOCATIONS.vesper;p.dockedAt=undefined;p.navTargetId=p.currentTargetId='vesper';p.position=[v.position[0],v.position[1],v.position[2]+v.radius+70000];p.velocity=[0,0,-session.playerStats().maxSpeed];session.afterburning=true;
 session.updateTutorialFlightChecks(3,{});assert.ok(!quest.flags['learned-boost']);p.position[2]=v.position[2]+hyperdriveArrivalRadius(v);session.autopilot=true;session.updateTutorialFlightChecks(3,{});assert.ok(!quest.flags['learned-boost']);session.autopilot=false;
 session.updateTutorialFlightChecks(1,{});session.afterburning=false;session.updateTutorialFlightChecks(1,{});assert.ok(!quest.flags['learned-boost'],'two seconds must be continuous');session.afterburning=true;session.updateTutorialFlightChecks(2,{});assert.ok(quest.flags['learned-boost']);assert.equal(quest.stepId,'fly-vesper');
 session.handleTutorialEvent('docked',{locationId:'vesper'});assert.equal(quest.stepId,'sell-supplies');
});
test('flight lessons remain in the ordinary comms field and never open a modal',()=>{
 const {save,session,lines}=tutorialFixture('flight-checks');save.player.dockedAt=undefined;session.playStoryLine=()=>assert.fail('flight instruction must not open a conversation');session.updateTutorialCampaignRuntime();assert.ok(lines.some(l=>/Swipe up over the right glove/.test(l[1])));assert.equal(session.ui.isModalOpen,false);
});
test('Paul calls at the frigate, waits at the next cruiser during the approach and joins there exactly once',()=>{
 const {save,quest,session:s,lines}=tutorialFixture('survey-graveyard'),p=save.player;
 p.dockedAt=undefined;s.activeInstanceId='mourning-line';quest.flags.wingOrders=true;
 const visit=()=>{p.position=[...s.tutorialFieldTarget().position];s.updateTutorialCampaignRuntime();};
 const calls=()=>lines.filter(l=>l[0]==='Paul' && /Mayday/.test(l[1]));
 visit();assert.equal(calls().length,0);
 visit();assert.equal(calls().length,1);assert.equal(quest.stepId,'paul-sos');
 const paul=s.ships.find(h=>h.storyPersonId==='paul'),fix=s.tutorialLocalWaypoint();
 assert.equal(fix.id,'tutorial-survey-2');assert.equal(paul.hullId,'torsas');
 assert.equal(s.campaignWingActive(),false);
 const position=[...paul.position];
 assert.ok(Math.abs(Math.hypot(...position.map((v,i)=>v-p.position[i]))-1000)<5);
 assert.ok(Math.hypot(...position.map((v,i)=>v-fix.position[i]))<100);
 s.updateTutorialCompanion(paul,1/60);s.ensureTutorialCompanion(true);
 assert.deepEqual(paul.position,position);assert.equal(s.ships.length,4);
 const resumed=tutorialFixture('paul-sos',hydrateSave(JSON.parse(JSON.stringify(save))));
 resumed.session.restoreTutorialRuntime();resumed.session.updateTutorialCampaignRuntime();
 assert.equal(resumed.lines.filter(l=>/Mayday/.test(l[1])).length,0);
 assert.deepEqual(resumed.session.ships.find(h=>h.storyPersonId==='paul').position,position);
 assert.equal(resumed.session.ships.filter(h=>h.tutorialEncounter==='rescue').length,3);
 s.autopilot=false;visit();assert.equal(quest.stepId,'rescue-paul');
 assert.equal(s.campaignWingCompanion(),paul);assert.deepEqual(paul.position,position);
 assert.equal(calls().length,1);assert.equal(quest.flags.surveyIndex,3);
 assert.equal(s.ships.filter(h=>h.tutorialEncounter==='rescue').length,3);
 assert.ok(!s.ships.some(h=>h.storyPersonId==='rin'));
});

test('old saves en route to the cruiser get the missed distress call once',()=>{
 const f=tutorialFixture('survey-graveyard');f.save.player.dockedAt=undefined;f.quest.flags.surveyIndex=2;
 f.save.player.position=tutorialWreckPoint('concord-frigate-beta-wreck');
 const {session:s,lines,quest}=tutorialFixture('survey-graveyard',hydrateSave(JSON.parse(JSON.stringify(f.save))));
 s.activeInstanceId='mourning-line';s.restoreTutorialRuntime();
 s.updateTutorialCampaignRuntime();s.updateTutorialCampaignRuntime();
 assert.equal(quest.stepId,'paul-sos');assert.equal(lines.filter(l=>/Mayday/.test(l[1])).length,1);
 assert.equal(s.ships.length,4);assert.equal(s.tutorialLocalWaypoint().id,'tutorial-survey-2');
});
function hideFixture(){
 const result=tutorialFixture('hide-patrol'),{save,session}=result;
 Object.assign(save.player,{dockedAt:undefined,position:[...SURVEY_LOOKOUT],transponder:false});
 session.playerEmissionHeat=session.playerDriveHeat=0;
 session.ensureTutorialEnemy();
 return result;
}

test('the eight flagship ships pass a cold pilot, resume in formation and leave without combat',()=>{
 const {session:s,save,quest}=hideFixture(),p=save.player;
 assert.deepEqual(s.tutorialFleet.ships.map(h=>h.variant).sort(),['barge','demon','demon','ironjaw','kestrel','kestrel','lancer','rookery']);
 assert.ok(!s.ships.some(h=>h.tutorialEnemy || h.capitalClass),'no capital AI, bay launches or fighter combat on a quiet run');
 for(const [object,key,value] of [[p,'transponder',true],[p,'velocity',[0,0,12]],[s,'utilityActive',true],[s,'playerEmissionHeat',40],[p,'position',tutorialWreckPoint('concord-carrier-wreck')]]){
  const before=object[key];object[key]=value;s.updateTutorialCampaignRuntime();assert.equal(quest.flags.hiddenSince,undefined,key);object[key]=before;
 }
 s.updateTutorialCampaignRuntime();
 const start=save.world.time,positions=r=>r.tutorialFleet.ships.map(h=>[...h.position]),initial=positions(s);
 save.world.time=start+9;advanceSurveyFleet(s);
 assert.notDeepEqual(positions(s),initial);
 const resumed=tutorialFixture('hide-patrol',hydrateSave(JSON.parse(JSON.stringify(save))));
 const r=resumed.session;
 r.restoreTutorialRuntime();r.restoreTutorialRuntime();
 assert.deepEqual(positions(r),positions(s));
 assert.equal(r.ships.filter(h=>h.storyPersonId==='paul').length,1);
 resumed.save.world.time=start+120;advanceSurveyFleet(r);r.updateTutorialCampaignRuntime();
 assert.equal(resumed.quest.stepId,'hide-patrol');
 resumed.save.world.time=start+122;advanceSurveyFleet(r);r.updateTutorialCampaignRuntime();
 assert.equal(resumed.quest.stepId,'return-helix');
 assert.equal(r.tutorialFleet.ships.length,8,'the tugs keep moving after Paul gives the all clear');
 resumed.save.world.time=start+235;advanceSurveyFleet(r);
 assert.equal(r.tutorialFleet,undefined);
});

test('a fleet that passed without contact needs no second hide timer',()=>{
 const {session:s,save,quest}=hideFixture();
 save.world.time+=235;advanceSurveyFleet(s);
 assert.ok(quest.flags.fleetGone);
 s.updateTutorialCampaignRuntime();
 assert.equal(quest.stepId,'return-helix');
});

test('defeating the guards leaves the passing tugs on their original course',()=>{
 const {session:s,save,quest}=hideFixture();
 save.world.time+=12;s.lastPlayerGunAt=save.world.time;advanceSurveyFleet(s);
 for(const ship of s.tutorialFleet.guards)ship.hull=0;
 checkpointSurveyFleet(s);
 const tug=s.tutorialFleet.ships[0],start=[...tug.position];
 s.updateTutorialCampaignRuntime();
 assert.equal(quest.stepId,'return-helix');
 assert.ok(s.tutorialFleet?.departing);
 save.world.time++;advanceSurveyFleet(s);
 assert.ok(Math.abs(Math.hypot(...tug.position.map((v,i)=>v-start[i]))-20)<.001);
});

test('firing commits all six warships and a checkpoint preserves losses, fighter damage and capital mounts',()=>{
 const {session:s,save,quest}=hideFixture();
 s.updateTutorialCampaignRuntime();
 const ids=s.tutorialFleet.ships.map(h=>h.id);
 save.world.time+=3;s.lastPlayerGunAt=save.world.time;s.playerEmissionHeat=95;advanceSurveyFleet(s);
 assert.equal(quest.flags.hiddenSince,undefined);
 const [first,other]=s.tutorialFleet.guards;
 assert.deepEqual([...s.tutorialFleet.guards,...s.tutorialFleet.ships].map(h=>h.id),ids);
 assert.equal(s.tutorialFleet.guards.length,6);
 assert.deepEqual(s.tutorialFleet.guards.map(h=>h.variant),['demon','demon','lancer','rookery','ironjaw','barge']);
 assert.deepEqual(s.tutorialFleet.guards.slice(0,3).map(h=>h.pilot.tier),['veteran','veteran','ace']);
 assert.equal(s.tutorialFieldTarget(),undefined);
 const frigate=s.tutorialFleet.guards[3];
 frigate.capitalMountHull[0]=0;frigate.shield=12;
 assert.equal(first.targetId,'player');assert.equal(s.tutorialMusicContext(),'combat');
 first.hull=0;other.hull-=17;other.shield=0;other.position[0]+=200;
 checkpointSurveyFleet(s);
 const resumed=tutorialFixture('hide-patrol',hydrateSave(JSON.parse(JSON.stringify(save))));
 const r=resumed.session;r.restoreTutorialRuntime();r.restoreTutorialRuntime();
 assert.equal(r.tutorialFleet.ships.length,2);
 assert.equal(r.ships.filter(h=>h.tutorialPatrol).length,5);
 const restored=r.ships.find(h=>h.variant==='rookery');
 assert.equal(restored.capitalMountHull[0],0);assert.equal(restored.shield,12);
 assert.deepEqual(restored.position,frigate.position);
 const [guard]=r.tutorialFleet.guards;
 assert.equal(guard.id,other.id);assert.equal(guard.hull,other.hull);assert.equal(guard.shield,0);
 assert.deepEqual(guard.position,other.position);assert.equal(guard.targetId,'player');
 guard.hull=0;r.handleTutorialEvent('ship-defeated',guard);r.updateTutorialCampaignRuntime();
 assert.equal(resumed.quest.stepId,'hide-patrol','killing the original pair must not finish the encounter');
 for(const h of r.tutorialFleet.guards.slice(1)){h.hull=0;r.handleTutorialEvent('ship-defeated',h);}
 r.updateTutorialCampaignRuntime();
 assert.equal(resumed.quest.stepId,'return-helix');assert.equal(resumed.save.world.surveyScreen,undefined);
});

test('rushing the fleet leaves the tugs on course and leaves the warships in pursuit until the pilot escapes',()=>{
 const {session:s,save}=hideFixture();save.player.position=[...s.tutorialFleet.ships[3].position];
 advanceSurveyFleet(s);checkpointSurveyFleet(s);
 assert.equal(s.tutorialFleet.guards.length,6);assert.equal(s.tutorialFleet.ships.length,2);
 const {session:r,save:restored,quest}=tutorialFixture('hide-patrol',hydrateSave(JSON.parse(JSON.stringify(save))));
 r.restoreTutorialRuntime();assert.equal(r.tutorialFleet.ships.length,2);
 restored.world.time+=26;restored.player.position[0]+=5000;r.updateTutorialCampaignRuntime();
 assert.equal(quest.stepId,'return-helix');assert.equal(r.tutorialFleet,undefined);
 assert.ok(!r.ships.some(h=>h.tutorialEnemy && h.hull>0));
});

test('the last pursuer must lose contact for 20 uninterrupted seconds, even after the tugs have left',()=>{
 for(const signal of ['gun','boost','transponder','pulse','utility','track']){
  const {session:s,save,quest}=hideFixture(),{player:p,world:w}=save;
  s.tutorialFleet.fired=true;advanceSurveyFleet(s);
  const guards=s.tutorialFleet.guards;
  for(const ship of guards){
   assert.equal(ship.entryIntelUntil,undefined);
   if(ship.tutorialIndex<2)ship.hull=0;
   else ship.playerTrackOccluded=true;
  }
  const ace=guards[2];
  w.time+=235;advanceSurveyFleet(s);
  assert.equal(s.tutorialFleet.ships.length,0);
  assert.equal(quest.flags.fleetLostAt,w.time);
  w.time+=19.98;
  if(signal==='gun')s.tutorialFleet.fired=true;
  if(signal==='boost')s.afterburning=true;
  if(signal==='transponder')p.transponder=true;
  if(signal==='pulse')s.tutorialFleet.pulsed=true;
  if(signal==='utility')s.utilityActive=true;
  if(signal==='track')ace.playerTrackOccluded=false;
  advanceSurveyFleet(s);
  assert.equal(quest.flags.fleetLostAt,undefined,signal);
  p.transponder=s.afterburning=s.utilityActive=false;ace.playerTrackOccluded=true;
  w.time+=1/60;advanceSurveyFleet(s);s.updateTutorialCampaignRuntime();
  assert.equal(quest.stepId,'hide-patrol');
  assert.equal(s.tutorialSummary().progress,'20 s');
  const paul=s.ships.find(h=>h.tutorialCompanion);
  s.updateTutorialCompanion(paul,1/60);assert.ok(paul.holdFire);
  w.time+=19.99;advanceSurveyFleet(s);s.updateTutorialCampaignRuntime();
  assert.equal(quest.stepId,'hide-patrol');
  w.time+=.02;advanceSurveyFleet(s); // No radio update needed to close the search.
  assert.equal(quest.stepId,'return-helix');
  assert.ok(!s.ships.some(h=>h.tutorialPatrol&&h.hull>0));
  assert.equal(quest.flags['defeated-screen-2'],undefined);
 }
});

test('reloading in cover preserves the remaining search time and the last sighting, not a new fix',()=>{
 const {session:s,save,quest}=hideFixture();
 s.tutorialFleet.fired=true;advanceSurveyFleet(s);
 const sighting=[...save.player.position];
 save.player.position=tutorialWreckPoint('concord-carrier-wreck',true);
 for(const h of s.tutorialFleet.guards)h.playerTrackOccluded=true;
 save.world.time+=3;advanceSurveyFleet(s);save.world.time+=12;
 checkpointSurveyFleet(s);
 const resumed=tutorialFixture('hide-patrol',hydrateSave(JSON.parse(JSON.stringify(save))));
 const r=resumed.session;
 r.restoreTutorialRuntime();advanceSurveyFleet(r);
 assert.equal(resumed.quest.flags.fleetLostAt,quest.flags.fleetLostAt);
 assert.equal(r.tutorialSummary().progress,'8 s');
 for(const h of r.tutorialFleet.guards){
  assert.equal(r.shipTracksPlayer(h),false);
  assert.deepEqual(h.search.anchor,sighting);
 }
 resumed.save.world.time+=8;advanceSurveyFleet(r);r.updateTutorialCampaignRuntime();
 assert.equal(resumed.quest.stepId,'return-helix');
 assert.equal(resumed.save.world.surveyScreen,undefined);
});

test('the approach and crossing clear the physical wreck and seeded debris',async()=>{
 const {GameSession}=await import('../../src/game/game.js'),{generateGraveyardPieces,generateWreckNodes}=await import('../../src/game/worldData.js'),T=await import('../../vendor/three.module.min.js');
 for(const seed of [1,91,73201]){
  const {save,quest,session}=hideFixture();save.world.seed=seed;session.graveyard=generateGraveyardPieces(seed);session.wreckNodes=generateWreckNodes(seed,{},[]);session.obstacleCellSize=256;
  for(const method of ['activeFieldObstacles','lineBlocked','forEachObstacleAlongSegment','forEachObstacleInBox'])session[method]=GameSession.prototype[method];
  const hiding=session.ensureTutorialHidePosition(),eye=new T.Vector3(...hiding),start=new T.Vector3(...SURVEY_FIXES[4]);
  assert.equal(graveyardWreckInteriorAt(hiding.map((v,i)=>v-LOCATIONS['mourning-line'].position[i]),5),'concord-carrier-wreck');
  assert.ok(session.tutorialHidingPositionClear(eye));assert.ok(!session.lineBlocked(start,eye));
  save.player.position=hiding;session.updateTutorialCampaignRuntime();
  const obstacles=session.activeFieldObstacles(),forward=eye.clone().sub(start).normalize();
  for(let elapsed=0;elapsed<=210;elapsed++){
   save.world.time=quest.flags.hiddenSince+elapsed;advanceSurveyFleet(session);
   for(const ship of session.tutorialFleet.ships){
    const pos=new T.Vector3(...ship.position);
    assert.ok(session.entryPositionClear(pos,obstacles,ship.capitalClass?52:12),ship.variant);
    // Far out, debris can briefly cross the sightline. The whole close
    // pass should be visible, and the flight path must be clear throughout.
    if(eye.distanceTo(pos)<=750)assert.ok(!session.lineBlocked(eye,pos),ship.variant);
    assert.ok(Math.abs(Math.hypot(...ship.velocity)-20)<.001);
    if(elapsed===65 && !ship.capitalClass && ship.variant!=='kestrel')assert.ok(eye.distanceTo(pos)>300 && eye.distanceTo(pos)<400);
    if(elapsed===80 && ship.capitalClass){
     assert.ok(eye.distanceTo(pos)>350 && eye.distanceTo(pos)<465);
     assert.ok(forward.angleTo(pos.sub(eye))<Math.PI/8,'visible on the approach heading');
    }
   }
  }
 }
});

test('a resumed departure waiting only for the old boost lesson can continue',()=>{
 const {save,quest,session}=tutorialFixture('flight-checks');save.player.dockedAt=undefined;
 for(const id of ['thrust','steering','target-monitor','ship-monitor'])quest.flags['learned-'+id]=true;
 session.updateTutorialFlightChecks(1/60,{});assert.equal(quest.stepId,'fly-vesper');assert.ok(!quest.flags['learned-boost']);
});

test('the observation point conceals a cold hull, but only solid cover blocks a visible emission',()=>{
 const {session:s,save}=hideFixture();
 s.updateTutorialCampaignRuntime();
 save.world.time+=80;
 s.playerExposureRange=()=>450;
 s.lineBlocked=()=>true;
 s.lastPlayerGunAt=save.world.time;
 advanceSurveyFleet(s);
 assert.equal(s.tutorialFleet.guards.length,0);
 s.lineBlocked=()=>false;
 save.world.time+=.3;
 advanceSurveyFleet(s);
 assert.equal(s.tutorialFleet.guards.length,6);
});
