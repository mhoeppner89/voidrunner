import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from 'three';
import {career} from '../helpers/crew.mjs';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {LOCATIONS,hyperdriveArrivalRadius} from '../../src/game/data.js';
import {buoyApproach,entryBuoy,liveCharge,chargedBuoy,interferenceRadius,remainingDistance,localField,KEELWARD} from '../../src/game/fieldBuoys.js';
import {fieldLanes,laneDistance,BUOY_CHARGE,BUOY_WINDOW,FIELD_FRINGE} from '../../src/game/fieldLanes.js';
import {fieldEnabled,fieldBlock,fieldControl,fieldEcho,scanPassages,surveyedLanes,exitTarget,selectExit,updateFieldTravel,checkpointDeparture,approachRadius,endFieldVisit} from '../../src/game/fieldTravel.js';
import {corridorClear} from '../../src/game/fieldRoadmap.js';
import {MOURNING_RUNS} from '../../src/game/mourningCorridors.js';
import {SHARDBELT_PASSAGES} from '../../src/game/asteroidRoutes.js';
import {CRUCIBLE,west} from '../../src/game/locations/crucibleLayout.js';
import {getTutorialQuest} from '../../src/game/tutorialCampaign.js';
import {FREIGHTER_LOGS,FREIGHTER_WRECK_ID} from '../../src/game/explorationData.js';
import {recoverDrive} from '../../src/game/combatTravel.js';
import {planSilentPatrol,advanceSilentPatrol,checkpointSilentPatrol} from '../../src/game/silentPatrol.js';

const line='mourning-line', crown='shardbelt', ice='keelworks:outer-ice-belt', arches='kestrel-gap:kestrel-belt';
const sites=[line,crown,CRUCIBLE,ice,arches];
const vector=p=>new Vector3(...p);
const local=(id,offset)=>LOCATIONS[id].position.map((x,i)=>x+offset[i]);
const nudge=(p,a,d)=>vector(p).addScaledVector(vector(a),d).toArray();
function flight(site=line,offset=[110,1225,-260],loaded) {
    const s=career(loaded??createNewSave(718,{tutorial:false})),p=s.save.player;
    if (!loaded) {
        delete p.dockedAt;
        p.systemId=LOCATIONS[site].systemId;
        p.navTargetId=Object.values(LOCATIONS).find(q=>q.systemId===p.systemId && q.dockRadius).id;
        p.currentTargetId=p.navTargetId;
        p.position=local(site,offset);
    }
    s.updateActiveInstance(true);
    s.ensureObstacleGrid();
    return s;
}
function reload(s) {
    checkpointDeparture(s);
    return flight(undefined,undefined,hydrateSave(JSON.parse(JSON.stringify(s.save))));
}
function step(s) {
    s.save.world.time+=.3;
    updateFieldTravel(s);
}

test('free flight arrives on a surveyed buoy, then interference extends beyond the core in every direction',()=>{
    for (const id of sites) {
        const s=flight(id), p=s.save.player, site=LOCATIONS[id], nav=LOCATIONS[p.navTargetId];
        assert.equal(s.activeInstanceId,id);
        assert.ok(fieldEnabled(s));
        step(s);
        assert.equal(s.save.world.fieldVoyage.field,id);
        for (const axis of [[0,1,0],[0,-1,0],[.6,0,.8]]) {
            const out=vector(axis), arrival=new Vector3();
            const orientation=new Quaternion(), from=nudge(site.position,axis,interferenceRadius(id));
            s.setFieldEntryPosition(arrival,id,out,orientation);
            const lane=entryBuoy(id,from);
            assert.ok(!lane.secluded);
            assert.deepEqual(arrival.toArray(),lane.arrival,id);
            assert.ok(new Vector3(0,0,-1).applyQuaternion(orientation).dot(vector(lane.axis))<-.999);
            assert.equal(laneDistance(lane.arrival,lane),0);
            assert.ok(s.entryPositionClear(arrival,s.activeFieldObstacles(),s.playerSpawnClearance(),id===crown),id);
            p.position=nudge(site.position,axis,site.radius-1);
            assert.equal(s.hyperdriveBlockReason(nav,true)?.kind,'debris',id);
            p.position=nudge(site.position,axis,site.radius+1);
            assert.equal(fieldBlock(s,nav)?.kind,'debris');
            assert.ok(Math.abs(remainingDistance(s)-FIELD_FRINGE+1)<.01);
            p.position=nudge(site.position,axis,interferenceRadius(id)-1);
            assert.equal(fieldBlock(s,nav)?.kind,'debris');
            assert.equal(s.nearestInstance(p.position),id);
            p.position=nudge(site.position,axis,interferenceRadius(id)+1);
            assert.equal(fieldBlock(s,nav),undefined);
        }
    }
});

test('the drive plots and cycles clear routes in the field and retains the actual destination',()=>{
    const s=flight(),p=s.save.player, nav=LOCATIONS.helix;
    p.currentTargetId=p.navTargetId=nav.id;
    assert.match(fieldControl(s,nav),/BUOY|BOJE/);
    s.toggleHyperdrive();
    const first=p.currentTargetId;
    assert.ok(first.startsWith('field-exit-'));
    assert.equal(p.navTargetId,nav.id);
    assert.ok(!s.autopilot);
    assert.ok(s.getTargetRef().fieldExit);
    s.toggleHyperdrive();
    assert.notEqual(p.currentTargetId,first);
    assert.equal(p.navTargetId,nav.id);
    assert.ok(!s.autopilot);
    assert.ok(!s.save.world.fieldDeparture);
    const copy=reload(s);
    assert.equal(copy.save.player.currentTargetId,p.currentTargetId);
    assert.equal(copy.save.player.navTargetId,nav.id);
    assert.ok(exitTarget(copy));
    copy.clearTarget();
    step(copy);
    assert.equal(copy.fieldCourse,undefined);
    assert.ok(!reload(copy).save.player.currentTargetId);
    s.selectTarget('location','vesper','map');
    step(s);
    assert.equal(s.fieldCourse,undefined);
    assert.equal(p.navTargetId,'vesper');
    assert.equal(p.currentTargetId,'vesper');
});

test('surveyed routes follow clear bends and only restore the port on reaching a real exit',()=>{
    for(const [id,offset] of [[line,MOURNING_RUNS[0].points[0]],[crown,SHARDBELT_PASSAGES[0].points[6]],
        [CRUCIBLE,west[2]],[ice,[0,40,2650]],[arches,[0,0,2800]]]) {
        const s=flight(id,offset),p=s.save.player,nav=p.navTargetId;
        const lane=fieldLanes(id)[0];
        assert.ok(s.selectTarget('waypoint',lane.id,'map'),id);
        let steps=0;
        while (exitTarget(s) && ++steps<20) {
            const waypoint=exitTarget(s);
            assert.equal(waypoint.id,lane.id);
            assert.equal(p.navTargetId,nav);
            assert.ok(corridorClear(s,vector(p.position),vector(waypoint.position)),id);
            p.position=waypoint.position.slice();
            step(s);
        }
        assert.ok(steps>0 && steps<20);
        assert.equal(laneDistance(p.position,lane),0);
        assert.equal(p.currentTargetId,nav);
        assert.ok(!s.autopilot);
        assert.equal(fieldBlock(s,LOCATIONS[nav])?.kind,'debris');
        s.toggleHyperdrive();
        assert.equal(liveCharge(s)?.id,lane.id);
        s.save.world.time+=BUOY_CHARGE;
        assert.equal(fieldBlock(s,LOCATIONS[nav]),undefined);
    }
});

test('the first pair of masts does not trigger a blocked jump or bypass recovery',()=>{
    const s=flight(),p=s.save.player, lane=fieldLanes(line)[1];
    p.navTargetId='helix';
    assert.ok(selectExit(s,lane.id));
    p.position=lane.position.slice();
    assert.equal(s.driveObstruction(LOCATIONS.helix,vector(p.position))?.kind,'danger');
    step(s);
    assert.equal(p.currentTargetId,lane.id);
    assert.ok(s.fieldCourse.extending);
    p.position=exitTarget(s).position.slice();
    recoverDrive(s);
    step(s);
    assert.equal(p.currentTargetId,'helix');
    assert.equal(s.hyperdriveBlockReason(LOCATIONS.helix,true)?.kind,'info');
    s.toggleHyperdrive();
    assert.ok(!s.autopilot);
    s.save.world.time+=BUOY_CHARGE;
    assert.equal(s.hyperdriveBlockReason(LOCATIONS.helix,true)?.kind,'info');
    s.save.world.time+=BUOY_WINDOW+2;
    assert.equal(s.hyperdriveBlockReason(LOCATIONS.helix,true)?.kind,'debris');
    s.toggleHyperdrive();
    assert.ok(!s.autopilot);
    s.save.world.time+=BUOY_CHARGE;
    assert.equal(s.hyperdriveBlockReason(LOCATIONS.helix,true),null);
    const direction=vector(LOCATIONS.helix.position).sub(vector(p.position)).normalize();
    p.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),direction).toArray();
    s.toggleHyperdrive();
    assert.ok(s.autopilot);
});

test('a concealed passage is physical before discovery, found by pulse or sight, and remembered',()=>{
    const s=flight(),p=s.save.player, lane=fieldLanes(line).find(l=>l.secluded);
    p.position=nudge(lane.position,lane.axis,-1050);
    assert.ok(!selectExit(s,lane.id));
    scanPassages(s);
    assert.ok(!surveyedLanes(s).includes(lane));
    scanPassages(s,true);
    scanPassages(s,true);
    assert.equal(s.save.world.scannedNodes.filter(id=>id===lane.id).length,1);
    assert.ok(surveyedLanes(reload(s)).includes(lane));
    const other=flight();
    other.save.player.position=lane.position.slice();
    assert.equal(fieldBlock(other,LOCATIONS.helix)?.kind,'debris');
    assert.ok(!surveyedLanes(other).includes(lane));
    step(other);
    assert.ok(surveyedLanes(other).includes(lane));
});

test('the ungated Keelward passage leaves the surrounding graveyard solid and can still be entered by hand',()=>{
    const s=flight(),p=s.save.player,gate=LOCATIONS['helios-verge--keelward-point'];
    s.save.world.discoveredRouteIds=[gate.discoveryRouteId];
    p.position=gate.position.slice();
    p.currentTargetId=p.navTargetId=gate.id;
    s.updateActiveInstance(true);
    assert.equal(s.activeInstanceId,line);
    assert.equal(fieldControl(s,gate),undefined);
    assert.equal(s.hyperdriveBlockReason(gate),null);
    assert.equal(fieldBlock(s,LOCATIONS.helix)?.kind,'debris');
    assert.equal(s.readyJumpPoint()?.id,gate.id);
});

test('survey fixes require main engines while races and chapter encounters retain their own routes',()=>{
    const s=flight(), site=LOCATIONS[line];
    for (const step of [5,6,7]) {
        s.save.story.ch1.step=step;
        assert.equal(approachRadius(s,site),hyperdriveArrivalRadius(site));
        assert.equal(fieldControl(s,LOCATIONS.helix),undefined);
        assert.deepEqual(surveyedLanes(s),[]);
    }
    s.save.story.ch1.briefed=true;
    assert.ok(fieldEnabled(s));
    assert.equal(fieldBlock(s,LOCATIONS.helix)?.kind,'debris');
    s.save.story.ch1.step=8;
    for (const key of ['arena','squad','activeRace']) {
        s[key]={};
        assert.ok(!fieldEnabled(s));
        delete s[key];
    }
    assert.equal(fieldBlock(s,{kind:'waypoint',id:'tutorial-survey',chartFix:true,position:site.position})?.kind,'debris');
    assert.equal(fieldBlock(s,{kind:'waypoint',id:'distress',position:LOCATIONS.helix.position})?.kind,'debris');
    const guided=career(createNewSave(718,{tutorial:true}));
    delete guided.save.player.dockedAt;
    assert.equal(fieldEnabled(guided,crown),true);
});

test('pulsing highlights one reachable anomaly without identifying or mining it, and respects a deliberate lock',()=>{
    for (const [site,offset] of [[line,[110,1225,-260]],[ice,[0,40,2650]],[CRUCIBLE,west[2]]]) {
        const s=flight(site,offset),p=s.save.player, original=p.currentTargetId;
        assert.ok(!fieldEcho(s));
        s.handleActions({radarPulse:true});
        const echo=fieldEcho(s);
        assert.ok(echo,site);
        assert.equal(echo.node.scanned,false);
        assert.equal(p.currentTargetId,original);
        assert.equal(s.buildNavigationMapModel().contacts.filter(c=>c.id===echo.id).length,1);
        assert.equal(s.radarContacts([]).filter(c=>c.type==='signal' && c.id===echo.id).length,1);
        s.selectTarget(echo.kind,echo.id,'map');
        s.save.world.time+=31;
        s.maintainTargetLock();
        step(s);
        assert.equal(p.currentTargetId,echo.id);
        assert.ok(fieldEcho(s));
        echo.node.scanned=true;
        step(s);
        assert.ok(!fieldEcho(s));
    }
    const blocked=flight();
    blocked.lineBlocked=()=>true;
    scanPassages(blocked,true);
    assert.ok(!fieldEcho(blocked));
});

test('a dark patrol searches the surveyed lane and starts behind real cover, without knowing the pilot position',()=>{
    const s=flight(line,[0,-420,-3300]),lane=fieldLanes(line)[0],p=s.save.player;
    assert.ok(planSilentPatrol(s,[{tier:'novice',hullId:'talon',fitSeed:'test'}],lane));
    const h=s.ships.find(a=>a.silentPatrol);
    assert.ok(h?.dark);
    assert.ok(s.lineBlocked(vector(p.position),vector(h.position)));
    assert.equal(laneDistance(h.destination,lane),0);
    assert.notDeepEqual(h.destination,p.position);
    assert.ok(!h.shouldWait);
    assert.equal(s.save.world.silentPatrol.watch,lane.id);
});

test('the eight-second charge and twenty-second window survive reload and cannot travel with the pilot',()=>{
    const s=flight(),p=s.save.player, [lane,other]=fieldLanes(line);
    p.navTargetId=p.currentTargetId='helix';
    p.position=lane.arrival.slice();
    step(s);
    const start=s.save.world.time;
    assert.match(fieldControl(s,LOCATIONS.helix),/CHARGE|LADEN/);
    s.toggleHyperdrive();
    assert.equal(liveCharge(s).readyAt,start+8);
    assert.equal(liveCharge(s).until,start+28);
    s.save.world.time+=3;
    s.toggleHyperdrive();
    assert.equal(liveCharge(s).readyAt,start+8);
    const copy=reload(s), world=copy.save.world, pilot=copy.save.player;
    assert.equal(liveCharge(copy).readyAt,start+8);
    world.time=start+7.999;
    assert.equal(fieldBlock(copy,LOCATIONS.helix).kind,'debris');
    world.time=start+8;
    updateFieldTravel(copy);
    assert.equal(chargedBuoy(copy),lane);
    assert.equal(fieldBlock(copy,LOCATIONS.helix),undefined);
    assert.ok(!copy.autopilot);
    assert.match(fieldControl(copy,LOCATIONS.helix),/20 s/);
    pilot.position=other.arrival.slice();
    assert.equal(fieldBlock(copy,LOCATIONS.helix).kind,'debris');
    pilot.position=nudge(lane.position,lane.axis,-lane.width-180);
    assert.equal(chargedBuoy(copy),lane);
    pilot.position=nudge(lane.position,lane.axis,-lane.width-265);
    assert.equal(fieldBlock(copy,LOCATIONS.helix).kind,'debris');
    pilot.position=lane.position.slice();
    world.time=start+27.999;
    assert.equal(chargedBuoy(copy),lane);
    world.time=start+28;
    updateFieldTravel(copy);
    assert.equal(chargedBuoy(copy),undefined);
    assert.equal(fieldBlock(copy,LOCATIONS.helix).kind,'debris');
    assert.ok(!copy.autopilot);
    assert.ok(!world.fieldVoyage.charge);
});

test('a blocked return line at the Kestrel drop gives a clear bearing before transmitting',()=>{
    const s=flight(arches),p=s.save.player, lane=fieldLanes(arches)[0];
    p.position=lane.arrival.slice();
    const nav=LOCATIONS[p.navTargetId];
    assert.ok(s.driveObstruction(nav,vector(p.position)));
    s.toggleHyperdrive();
    assert.ok(!liveCharge(s));
    assert.equal(exitTarget(s)?.id,lane.id);
    assert.ok(s.fieldCourse.extending);
    p.position=exitTarget(s).position.slice();
    assert.ok(!s.driveObstruction(nav,vector(p.position)));
    step(s);
    assert.equal(p.currentTargetId,nav.id);
    s.toggleHyperdrive();
    assert.equal(liveCharge(s)?.id,lane.id);
});

test('an outside Keelward course stops at a public mast and the remaining passage is flown by hand',()=>{
    const s=flight(),p=s.save.player,gate=LOCATIONS[KEELWARD];
    s.save.world.discoveredRouteIds=[gate.discoveryRouteId];
    p.position=LOCATIONS.helix.position.slice();
    p.currentTargetId=p.navTargetId=gate.id;
    s.updateActiveInstance(true);
    const nav=buoyApproach(s,gate);
    assert.equal(nav.buoyDrop,line);
    assert.deepEqual(s.getTargetRef().position,nav.surfaceArrival);
    p.position=nav.surfaceArrival.slice();
    s.updateActiveInstance(true);
    step(s);
    assert.equal(s.hyperdriveBlockReason(gate,true)?.kind,'debris');
    assert.equal(buoyApproach(s,gate),gate);
    assert.deepEqual(s.getTargetRef().position,gate.position);
    p.position=gate.position.slice();
    assert.equal(s.readyJumpPoint()?.id,gate.id);
});

test('a remote salvage or distress bearing cannot bypass the buoy and returns after the last bend',()=>{
    for (const kind of ['salvage','distress']) {
        const s=flight(crown,[287,900,800]), {player:p,world}=s.save;
        if (kind==='salvage') {
            s.initializeExploration();
            world.exploration.recovered=FREIGHTER_LOGS.map(l=>l.id);
            world.exploration.finale='available';
            s.initializeExploration();
            s.selectTarget('wreck',FREIGHTER_WRECK_ID,'map');
        } else {
            const id='distress-x';
            world.distress={active:{id,type:'power',systemId:p.systemId,position:local(crown,[0,60000,0]),
                phase:'signal',createdAt:world.time,caller:'X',progress:{}},nextAt:1e9,completed:[]};
            p.currentTargetId=id;
        }
        const original=p.currentTargetId;
        assert.equal(s.hyperdriveDestination().kind,'waypoint');
        assert.equal(s.hyperdriveBlockReason(s.hyperdriveDestination(),true)?.kind,'debris');
        s.toggleHyperdrive();
        assert.ok(!s.autopilot);
        assert.equal(s.hyperdriveDestination().id,original);
        assert.equal(s.fieldCourse.intent,original);
        p.position=s.fieldCourse.lane.position.slice();
        step(s);
        if (s.fieldCourse?.extending) {p.position=exitTarget(s).position.slice();step(s);}
        assert.equal(p.currentTargetId,original);
        assert.equal(s.hyperdriveDestination().id,original);
    }
});

test('a manual escape remains exposed and persistent until the true outer edge',()=>{
    const s=flight(), p=s.save.player;
    p.navTargetId=p.currentTargetId='helix';
    step(s);
    const inner=s.playerPhysicalSignatureRange();
    p.position=local(line,[0,LOCATIONS[line].radius+1800,0]);
    s.updateActiveInstance();
    step(s);
    assert.equal(s.activeInstanceId,line);
    assert.ok(s.playerPhysicalSignatureRange()>inner);
    assert.ok(s.save.world.fieldVoyage.outward);
    assert.ok(s.buildNavigationMapModel().contacts.some(x=>x.id==='field-exit-rim'));
    assert.ok(selectExit(s,'field-exit-rim'));
    const copy=reload(s);
    assert.equal(localField(copy),line);
    assert.equal(copy.save.player.currentTargetId,'field-exit-rim');
    assert.equal(fieldBlock(copy,LOCATIONS.helix).kind,'debris');
    copy.save.player.position=exitTarget(copy).position.slice();
    copy.updateActiveInstance();
    step(copy);
    assert.equal(copy.save.player.currentTargetId,'helix');
    assert.equal(copy.save.world.fieldVoyage,undefined);
    assert.equal(fieldBlock(copy,LOCATIONS.helix),undefined);
    // Launching at a nearby station does not start a new expedition.
    copy.save.player.position=LOCATIONS.cairn.position.slice();
    copy.updateActiveInstance();
    step(copy);
    assert.equal(localField(copy),undefined);
});

test('a vertical crossing starts one distant search flight on a fixed course and saves it',()=>{
    for (const sign of [-1,1]) {
        const s=flight(),{player:p,world}=s.save;
        step(s);
        p.position=local(line,[0,sign*5500,0]);
        p.transponder=false;
        s.updateActiveInstance();
        step(s);
        s.nextEncounterAt=Infinity;
        s.updateDynamicEncounters();
        const trip=world.fieldVoyage, patrol=world.silentPatrol;
        assert.equal(trip.swept,true);
        assert.ok(patrol?.flight?.length);
        assert.ok(!s.ships.some(h=>h.silentPatrol));
        const first=patrol.flight[0];
        assert.ok(vector(first.position).distanceTo(vector(p.position))>4200);
        const destination=first.destination.slice();
        p.position[0]+=450;
        world.time+=3;
        advanceSilentPatrol(s);
        assert.deepEqual(first.destination,destination);
        assert.ok(vector(first.position).distanceTo(vector(p.position))>3600);
        assert.ok(!s.crossingPatrol(trip));
        // The crew helper constructs a docked session, which correctly ends
        // ambient flights. Test the actual in-flight checkpoint separately.
        checkpointSilentPatrol(s);
        const copy=hydrateSave(JSON.parse(JSON.stringify(s.save)));
        assert.equal(copy.world.fieldVoyage.swept,true);
        assert.deepEqual(copy.world.silentPatrol.flight[0].destination,destination);
        p.position[1]+=sign*1490;
        world.time+=1.1;
        advanceSilentPatrol(s);
        const hunter=s.ships.find(h=>h.silentPatrol);
        assert.ok(hunter && hunter.dark && !hunter.shouldWait && !hunter.playerAwareness);
        assert.deepEqual(hunter.destination,destination);
    }
});

test('a charge gives unoccupied pirates the transmitter bearing, not a sensor lock',()=>{
    const s=flight(),p=s.save.player, lane=fieldLanes(line)[0];
    p.position=lane.arrival.slice();
    p.navTargetId=p.currentTargetId='helix';
    const ship=(d,flags={})=>({id:'h'+d,position:nudge(lane.position,lane.axis,d),hull:50,
        faction:'pirates',hostile:true,targetId:'player',shouldWait:true,...flags});
    s.ships=[ship(1000),ship(1200,{missionId:'escort'}),ship(1500,{fleeing:true}),ship(4100),ship(1880)];
    s.lineBlocked=(_a,_b,id)=>id==='h1880';
    s.shipTracksPlayer=()=>false;
    s.toggleHyperdrive();
    assert.deepEqual(s.ships[0].search?.anchor,lane.arrival);
    assert.equal(s.ships[0].shouldWait,false);
    assert.ok(!s.ships[0].playerAwareness);
    assert.ok(s.ships.slice(1).every(h=>!h.search));
});

test('the guided mining lock is usable en route to the Crown and after leaving its active area',()=>{
    const s=career(createNewSave(718,{tutorial:true})),p=s.save.player;
    delete p.dockedAt;
    const quest=getTutorialQuest(s.save);
    quest.stepId='mining-contract';
    s.ensureTutorialMiningContract();
    quest.stepId='mine-shardbelt';
    s.renderer.projectTargetToScreen=()=>({x:200,y:200,visible:true});
    s.renderer.viewportWidth=900;
    s.renderer.viewportHeight=600;
    for (const offset of [[0,0,4000],[0,0,2200],[-20000,8000,120000]]) {
        p.position=local(crown,offset);
        s.updateActiveInstance(true);
        const marker=s.tutorialFieldTarget();
        s.selectTarget(marker.kind,marker.id);
        assert.equal(s.getTargetRef().id,marker.id);
        assert.ok(s.buildHudModel().target);
        assert.equal(localField(s),offset[2]===2200?crown:undefined);
    }
});

test('legacy saves clear new outer debris even without an active core, retaining cargo',()=>{
    const s=flight(),{player,world}=s.save;
    const solids=s.fringeObstacles(line);
    const [a,b]=solids.filter(o=>o.radius>60 && Math.hypot(o.x-LOCATIONS[line].position[0],
        o.y-LOCATIONS[line].position[1],o.z-LOCATIONS[line].position[2])>8000);
    player.position=[a.x,a.y,a.z];
    const cargo={id:'wreck-legacy',position:[b.x,b.y,b.z],systemId:player.systemId,contents:[{id:'ore',quantity:1}]};
    world.combatWrecks={[cargo.id]:cargo};
    s.updateActiveInstance(true);
    assert.ok(!s.activeInstanceId);
    assert.ok(!s.entryPositionClear(vector(player.position),solids,.01,false));
    assert.ok(!s.entryPositionClear(vector(cargo.position),solids,.01,false));
    s.clearLegacyFieldPositions();
    assert.ok(s.entryPositionClear(vector(player.position),solids,.01,false));
    assert.ok(s.entryPositionClear(vector(cargo.position),solids,.01,false));
    assert.equal(cargo.contents[0].quantity,1);
    assert.ok(vector(player.position).distanceTo(new Vector3(a.x,a.y,a.z))<a.radius+60);
    assert.equal(world.fieldLayoutVersion,1);
});

test('from deep approaches even the long surveyed detours beat a straight vertical escape',()=>{
    // Give open space every advantage: a clear radial line, no patrol, and
    // the fastest stock cruise. Count all the plotted bends and the charge.
    for (const [id,offset] of [[line,[-2958,-547,1200]],[crown,[-1550,100,-180]],
        [CRUCIBLE,[145,0,-1580]],[ice,[0,0,-4800]],[arches,[0,0,-4480]]]) {
        const s=flight(id,offset),p=s.save.player,nav=LOCATIONS[p.navTargetId];
        const distance=remainingDistance(s,id);
        fieldControl(s,nav,true);
        const lane=s.fieldCourse?.lane;
        assert.ok(lane && !lane.rim && !lane.secluded,id);
        let travelled=0, bends=0;
        while (exitTarget(s) && ++bends<20) {
            const to=exitTarget(s).position;
            travelled+=vector(p.position).distanceTo(vector(to));
            p.position=to.slice();
            step(s);
        }
        assert.ok(bends>0 && bends<20,id);
        assert.equal(laneDistance(p.position,lane),0,id);
        assert.ok(!s.driveObstruction(nav,vector(p.position)),id);
        assert.ok(travelled+85*BUOY_CHARGE<distance*.8,id+' needs a shorter buoy route');
    }
});

test('the open crossing patrol acquires a transmitting pilot but a dark ship can slip past',()=>{
    for (const lit of [false,true]) {
        const s=flight(),{player:p,world}=s.save;
        step(s);
        p.position=local(line,[0,5500,0]);
        p.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),new Vector3(0,1,0)).toArray();
        p.transponder=lit;
        p.throttle=1;
        p.velocity=[0,50,0];
        s.updateActiveInstance();
        step(s);
        s.nextEncounterAt=Infinity;
        s.updateDynamicEncounters();
        const actions={pitch:0,yaw:0,roll:0,throttleDelta:0,strafe:0,lift:0};
        let nearest=Infinity, detection;
        for (let i=0;i<60*66;i++) {
            s.updateSimulation(1/60,actions);
            if (i%6) continue;
            for (const h of s.ships) if (h.silentPatrol) {
                const d=vector(h.position).distanceTo(vector(p.position));
                nearest=Math.min(nearest,d);
                if (s.shipTracksPlayer(h)) detection??=d;
            }
        }
        assert.ok(world.fieldVoyage.swept);
        assert.ok(nearest<1100,'the flight actually crosses the escape path');
        if (lit) assert.ok(detection>1500 && nearest<600);
        else assert.equal(detection,undefined);
    }
});

test('only a completed Mourning visit shifts secondary cover, with the same positions on reload and in the grid',()=>{
    const s=flight(), w=s.save.world;
    const positions=session=>new Map(session.graveyard.filter(p=>p.id.startsWith('mourning-'))
        .map(p=>[p.id,[...p.position,...p.rotation]]));
    const before=positions(s);
    step(s);
    assert.ok(w.visitedMourning);
    assert.deepEqual(positions(reload(s)),before);
    endFieldVisit(s);
    const after=positions(s);
    const changed=[...after.keys()].filter(id=>after.get(id).some((x,i)=>x!==before.get(id)[i]));
    assert.ok(changed.length>0 && changed.every(id=>id.includes('-drift-')));
    assert.equal(w.mourningShift.visit,1);
    endFieldVisit(s);
    assert.deepEqual(positions(s),after);
    assert.equal(w.mourningShift.visit,1);
    s.ensureObstacleGrid();
    for(const id of changed) {
        const obstacle=s.gridObstacleList.find(o=>o.id===id);
        assert.deepEqual([obstacle.x,obstacle.y,obstacle.z],after.get(id).slice(0,3));
    }
    assert.deepEqual(positions(reload(s)),after);
    for(const run of MOURNING_RUNS) {
        const path=run.points.map(p=>vector(local(line,p)));
        for(let i=1;i<path.length;i++) assert.ok(corridorClear(s,path[i-1],path[i]),run.id);
    }
    const guarded=flight(), id=changed[0];
    step(guarded);
    guarded.save.world.combatWrecks={cargo:{position:after.get(id).slice(0,3),radius:20,instanceId:line}};
    endFieldVisit(guarded);
    assert.deepEqual(positions(guarded).get(id),before.get(id),'a bank cannot move onto abandoned cargo');
});

test('Helix sits within the outer belt but an ordinary flight leaving port never needs a buoy',()=>{
    const toward=vector(LOCATIONS.vesper.position).sub(vector(LOCATIONS.helix.position)).normalize();
    const s=flight('helix',toward.clone().multiplyScalar(1350).toArray()), p=s.save.player;
    assert.ok(vector(p.position).distanceTo(vector(LOCATIONS[crown].position))<interferenceRadius(crown));
    assert.equal(s.nearbyFringe(),crown);
    p.navTargetId=p.currentTargetId='vesper';
    p.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),toward).toArray();
    step(s);
    assert.equal(localField(s),undefined);
    assert.equal(fieldControl(s,LOCATIONS.vesper),undefined);
    s.toggleHyperdrive();
    assert.ok(s.autopilot);
    assert.equal(s.save.world.fieldVoyage,undefined);
});
