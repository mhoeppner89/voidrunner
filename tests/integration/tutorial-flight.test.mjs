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
 const {save,session,lines}=tutorialFixture('flight-checks');save.player.dockedAt=undefined;session.playStoryLine=()=>assert.fail('flight instruction must not open a conversation');session.updateTutorialCampaignRuntime();assert.ok(lines.some(l=>/thrust slider/.test(l[1])));assert.equal(session.ui.isModalOpen,false);
});
test('survey coordinates reach the cruiser rescue, and no generic wreck visit counts as the recorder',()=>{
 const {save,quest,session}=tutorialFixture('survey-graveyard');save.player.dockedAt=undefined;session.activeInstanceId='mourning-line';
 for(let i=0;i<3;i++){const marker=session.tutorialFieldTarget();save.player.position=[...marker.position];session.updateTutorialCampaignRuntime();}
 assert.equal(quest.stepId,'rescue-paul');assert.equal(session.ships.filter(s=>s.tutorialEncounter==='rescue').length,3);assert.ok(session.ships.some(s=>s.storyPersonId==='paul'&&s.hullId==='torsas'));assert.ok(!session.ships.some(s=>s.storyPersonId==='rin'));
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
 resumed.save.world.time=start+19;advanceSurveyFleet(r);r.updateTutorialCampaignRuntime();
 assert.equal(resumed.quest.stepId,'hide-patrol');
 resumed.save.world.time=start+20;advanceSurveyFleet(r);r.updateTutorialCampaignRuntime();
 assert.equal(resumed.quest.stepId,'return-helix');
 assert.equal(r.tutorialFleet.ships.length,8,'the tugs keep moving after Paul gives the all clear');
 resumed.save.world.time=start+48;advanceSurveyFleet(r);
 assert.equal(r.tutorialFleet,undefined);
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

test('rushing the fleet sends the tugs away and leaves the warships in pursuit until the pilot escapes',()=>{
 const {session:s,save}=hideFixture();save.player.position=[...s.tutorialFleet.ships[3].position];
 advanceSurveyFleet(s);checkpointSurveyFleet(s);
 assert.equal(s.tutorialFleet.guards.length,6);assert.equal(s.tutorialFleet.ships.length,0);
 const {session:r,save:restored,quest}=tutorialFixture('hide-patrol',hydrateSave(JSON.parse(JSON.stringify(save))));
 r.restoreTutorialRuntime();assert.equal(r.tutorialFleet.ships.length,0);
 restored.world.time+=26;restored.player.position[0]+=5000;r.updateTutorialCampaignRuntime();
 assert.equal(quest.stepId,'return-helix');assert.equal(r.tutorialFleet,undefined);
 assert.ok(!r.ships.some(h=>h.tutorialEnemy && h.hull>0));
});

test('the approach and crossing clear the physical wreck and seeded debris',async()=>{
 const {GameSession}=await import('../../src/game/game.js'),{generateGraveyardPieces,generateWreckNodes}=await import('../../src/game/worldData.js'),T=await import('../../vendor/three.module.min.js');
 for(const seed of [1,91,73201]){
  const {save,quest,session}=hideFixture();save.world.seed=seed;session.graveyard=generateGraveyardPieces(seed);session.wreckNodes=generateWreckNodes(seed,{},[]);session.obstacleCellSize=256;
  for(const method of ['activeFieldObstacles','lineBlocked','forEachObstacleAlongSegment','forEachObstacleInBox'])session[method]=GameSession.prototype[method];
  const hiding=session.ensureTutorialHidePosition(),eye=new T.Vector3(...hiding),start=new T.Vector3(...tutorialWreckPoint('concord-carrier-wreck'));
  assert.equal(graveyardWreckInteriorAt(hiding.map((v,i)=>v-LOCATIONS['mourning-line'].position[i]),5),'concord-carrier-wreck');
  assert.ok(session.tutorialHidingPositionClear(eye));assert.ok(!session.lineBlocked(start,eye));
  save.player.position=hiding;session.updateTutorialCampaignRuntime();
  const obstacles=session.activeFieldObstacles(),forward=eye.clone().sub(start).normalize();
  for(const elapsed of [0,5,10,15,20]){
   save.world.time=quest.flags.hiddenSince+elapsed;advanceSurveyFleet(session);
   for(const ship of session.tutorialFleet.ships){
    const pos=new T.Vector3(...ship.position);
    assert.ok(session.entryPositionClear(pos,obstacles,ship.capitalClass?52:12),ship.variant);
    assert.ok(!session.lineBlocked(eye,pos),ship.variant);
    if(elapsed===10 && ship.capitalClass){
     assert.ok(eye.distanceTo(pos)>500 && eye.distanceTo(pos)<900);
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
