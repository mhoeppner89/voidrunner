import test from 'node:test';
import assert from 'node:assert/strict';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {fieldLanes,BUOY_WINDOW} from '../../src/game/fieldLanes.js';
import {SURVEY_LOOKOUT} from '../../src/game/flagshipFleet.js';
import {companionText} from '../../src/game/companionRadio.js';
import {updateCompanionCoaching} from '../../src/game/tutorialCoaching.js';
import {escortRadio} from '../../src/game/storyRuntime.js';
import {CONTACT_CALL} from '../../src/game/storyCampaign.js';

function flight(step){
    const {session:s,quest:q,save,lines}=tutorialFixture(step);
    const {player:p,world:w}=save;
    p.dockedAt=undefined;
    p.velocity.fill(0);
    const wing=s.ensureTutorialCompanion();
    function run(seconds=0,update=()=>updateCompanionCoaching(s,q,w.time)){
        update();
        for(let i=0;i<seconds*4;i++){w.time+=.25;update();}
    }
    const calls=()=>lines.filter(l=>l[9]).map(l=>l[1]);
    return {p,w,s,q,f:q.flags,wing,run,calls};
}
const words=(...keys)=>keys.map(k=>companionText(k,'en'));

test('a turn, a missing wingmate or a missile warning cancels the Vesper reminder',()=>{
    const {p,s,wing,run,calls}=flight('fly-vesper');
    p.navTargetId='vesper';
    p.position=[...LOCATIONS.vesper.position];p.position[2]+=100000;
    p.rotation=[0,1,0,0];
    run(2);
    p.rotation=[0,0,0,1];run(.5);
    p.rotation=[0,1,0,0];wing.poweredDown=true;run(12);
    wing.poweredDown=false;s.audioFlight={missileThreat:true};run(12);
    s.audioFlight.missileThreat=false;run(2);
    assert.deepEqual(calls(),[]);
    run(20);
    assert.deepEqual(calls(),words('align'));
});

test('the flight radio can finish a reminder across one-second frame deadlines',()=>{
    const {p,s,q,w,calls}=flight('flight-checks');
    p.throttle=.18;
    s.updateTutorialRadio();
    w.time+=62/60;
    s.updateTutorialRadio();
    assert.deepEqual(calls(),words('wing'));
    assert.ok(q.flags['heard-wing']);
});

test('Rin coaches the first flight on a live bearing and leaves a blocked drive alone',()=>{
    const {p,s,q,run,calls}=flight('flight-checks');
    p.throttle=0;
    run(1.5);
    assert.deepEqual(calls(),words('wing'));
    q.stepId='fly-vesper';
    p.navTargetId=p.currentTargetId='vesper';
    p.position=[...LOCATIONS.vesper.position];p.position[2]+=100000;
    p.rotation=[0,0,0,1];p.throttle=1;
    s.hyperdriveBlockReason=()=>({kind:'warning'});
    run(12);assert.deepEqual(calls(),words('wing'));
    s.hyperdriveBlockReason=()=>null;
    run(3);assert.deepEqual(calls(),words('wing','steady'));
    s.autopilot=true;run(12);
    s.autopilot=false;p.position[2]=LOCATIONS.vesper.position[2]+LOCATIONS.vesper.dockRadius+900;
    p.velocity=[0,0,-36];run(1);
    assert.deepEqual(calls(),words('wing','steady','approach'));
    p.position[2]-=960;p.throttle=0;run(12);
    assert.deepEqual(calls(),words('wing','steady','approach','glide'));
});
test('a pilot already under way hears no launch or afterburner prompt',()=>{
    const {p,s,q,run,calls}=flight('flight-checks');
    p.throttle=1;run(6);
    q.stepId='fly-vesper';p.currentTargetId=p.navTargetId='vesper';
    p.position=[...LOCATIONS.vesper.position];p.position[2]+=LOCATIONS.vesper.dockRadius+900;
    s.afterburning=true;p.velocity=[0,0,-100];run(5);
    assert.deepEqual(calls(),[]);
});

test('Rin waits for an idle pilot at the Crown and acknowledges actual ore delivery once',()=>{
    const {p,s,f,w,run,calls}=flight('mine-shardbelt');
    s.activeInstanceId='shardbelt';
    const rock=s.asteroids[0];f.oreTargetId=rock.id;
    p.position=[...rock.position];p.position[2]+=1300;p.velocity[2]=-35;
    run(15);assert.deepEqual(calls(),[]);
    p.velocity.fill(0);run(12);
    assert.deepEqual(calls(),words('rock'));
    run(10);f.oreRecovered=3;f['lesson-seam']=true;s.tutorialOreAt=w.time;run(2);
    assert.deepEqual(calls(),words('rock','mining'));
});

function buoy(){
    const a=flight('return-mining'),lane=fieldLanes('shardbelt')[0];
    a.p.position=[...lane.arrival];a.p.navTargetId='vesper';
    a.s.activeInstanceId='shardbelt';
    a.w.fieldVoyage={field:'shardbelt',charge:{id:lane.id,readyAt:a.w.time,until:a.w.time+BUOY_WINDOW}};
    return a;
}
test('time spent listening to the buoy briefing does not count as hesitation',()=>{
    const {w,s,run,calls}=buoy();
    delete w.fieldVoyage.charge;
    s.ui.commsMessage={story:true};run(12);
    s.ui.commsMessage=undefined;run(8);
    assert.deepEqual(calls(),[]);
    run(1);assert.deepEqual(calls(),words('signal'));
});

test('the buoy hint matches the current window, heading and jump clearance',()=>{
    const {s,run,calls}=buoy();
    s.driveAligned=()=>false;
    run(4);assert.deepEqual(calls(),words('blue'));
    s.driveAligned=()=>true;run(13);assert.deepEqual(calls(),words('blue'));
    const b=buoy();b.s.driveAligned=()=>true;
    b.s.hyperdriveBlockReason=()=>'Blocked';b.run(10);assert.deepEqual(b.calls(),[]);
    b.s.hyperdriveBlockReason=()=>undefined;b.run(6);assert.deepEqual(b.calls(),words('jump'));
    const c=buoy();c.f['lesson-charge']=true;c.s.autopilot=true;c.run(BUOY_WINDOW);
    c.s.autopilot=false;c.run(9);assert.deepEqual(c.calls(),words('signal'));
});

test('Paul distinguishes a fast coast from active braking and a search from a pursuit',()=>{
    const {s,p,f,w,run,calls}=flight('hide-patrol');
    f.fleetIdentified=true;
    p.position=[...SURVEY_LOOKOUT];
    p.transponder=false;s.coasting=true;
    for(let i=0;i<8;i++){p.velocity[2]=130-i*5;run(.25);}
    assert.deepEqual(calls(),[]);
    run(1);assert.deepEqual(calls(),words('brake'));
    p.velocity.fill(0);p.transponder=true;run();
    assert.deepEqual(calls(),words('brake','dark'));
    p.transponder=false;f.fleetAlertAt=w.time;run(10);
    f.fleetLostAt=w.time;run(3);
    assert.deepEqual(calls(),words('brake','dark','lost'));
});

test('no stale recorder prompts after scanning, moving toward the drop, or recovering it',()=>{
    const {s,p,f,w,run,calls}=flight('salvage-black-box');
    s.activeInstanceId='mourning-line';
    const node=s.wreckNodes[0];p.currentTargetId=f.blackBoxTargetId=node.id;
    node.scanned=false;s.tutorialUnscannedShot=w.time;s.voice={current:{}};run(1);
    node.scanned=true;s.voice.current=undefined;run(1);assert.deepEqual(calls(),[]);
    node.scanned=false;s.tutorialUnscannedShot=w.time;run();
    f.blackBoxDropId='drop';w.combatWrecks={drop:{position:[0,0,0],contents:[{tutorialRecorder:true,commodity:'ore'}]}};
    p.position=[0,0,200];p.velocity[2]=-30;run(12);
    assert.deepEqual(calls(),words('scan'));
    p.cargo.ore=1000;run();assert.deepEqual(calls(),words('scan','full'));
    p.cargo.ore=0;p.velocity.fill(0);run(5);f.blackBoxRecovered=true;run(15);
    assert.deepEqual(calls(),words('scan','full'));
});

test('draw fire requires two actual pursuers behind the pilot and a usable wing order',()=>{
    const {s,p,wing,run,calls}=flight('black-box-fight');
    p.shield=0;p.position=[0,0,0];p.rotation=[0,0,0,1];
    wing.position=[50,0,0];s.shipTracksPlayer=()=>true;
    const enemy=z=>({hull:50,tutorialEnemy:true,targetId:'player',position:[0,0,z]});
    const second=enemy(-100);s.ships.push(enemy(180),second);run(3);
    assert.deepEqual(calls(),[]);
    second.position[2]=130;run(3);
    assert.deepEqual(calls(),words('draw'));
});

test('Paul offers a repair only when his drones can actually help',()=>{
    const {p,wing,run,calls}=flight('rescue-paul');
    p.position=[0,0,0];p.hull=10;
    wing.position=[0,0,450];wing.energy=wing.combatFit.stats.energyCapacity;
    const drone={type:'repair',hull:0};wing.droneFleet={unitsById:{one:drone}};
    run(6);drone.hull=5;p.velocity[2]=50;run(6);assert.deepEqual(calls(),[]);
    p.velocity.fill(0);run(5);assert.deepEqual(calls(),words('repair'));
});

test('Cairn escort asks for help only under pressure and thanks the pilot after actual diversion',()=>{
    const {s,w,wing,run,calls}=flight('rescue-paul');
    s.storyPaul=wing;wing.position=[0,0,0];
    const c={meeting:CONTACT_CALL},tick=()=>escortRadio(s,c,400);
    run(12,tick);assert.deepEqual(calls(),words('range'));
    c.enginesOut=c.raid=true;wing.shield=0;
    const raiders=[1,2].map(()=>({encounterId:'last-call',hull:10,targetId:wing.id}));
    s.ships.push(...raiders);s.lastPlayerGunAt=w.time;run(4,tick);
    assert.deepEqual(calls(),words('range'));
    run(2,tick);assert.deepEqual(calls(),words('range','help'));
    for(const h of raiders){h.targetId='player';h.storyRetaliateUntil=w.time+30;}
    run(12,tick);assert.deepEqual(calls(),words('range','help','saved'));
});

test('Paul offers turret cover on the way to Cairn even without a distress call',()=>{
    const {s,wing,run,calls}=flight('rescue-paul');
    s.storyPaul=wing;wing.shield=50;wing.holdFire=false;
    const c={raid:{battle:{}},enginesOut:true,escortDistance:1200};
    run(1,()=>escortRadio(s,c,1100));assert.deepEqual(calls(),[]);
    run(14,()=>escortRadio(s,c,400));assert.deepEqual(calls(),words('escort'));
});

test('the short-range beacon tip belongs to the hidden course, before charging',()=>{
    const {s,p,run,calls}=flight('return-helix');
    s.activeInstanceId='mourning-line';p.position=[...SURVEY_LOOKOUT];
    const lanes=fieldLanes('mourning-line');
    s.fieldCourse={lane:lanes.find(l=>!l.secluded)};
    run();assert.deepEqual(calls(),[]);
    s.fieldCourse.lane=lanes.find(l=>l.secluded);
    run(12);assert.deepEqual(calls(),words('beacon'));
});
