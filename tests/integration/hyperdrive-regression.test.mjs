import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(s==='three'?new URL('../../vendor/three.module.min.js',import.meta.url).href:s,c);}});
const THREE=await import('../../vendor/three.module.min.js');
const {GameSession}=await import('../../src/game/game.js');
const {createNewSave}=await import('../../src/game/save.js');
const {getEffectiveShipStats}=await import('../../src/game/shipStats.js');
const {LOCATIONS,hyperdriveArrivalRadius}=await import('../../src/game/data.js');
import {entryBuoy} from '../../src/game/fieldBuoys.js';
import {flight} from '../helpers/hyperdrive-flight.mjs';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {SpaceRenderer} from '../../src/game/render.js';
import {t} from '../../src/game/i18n.js';
const axes={pitch:0,yaw:0,roll:0,throttleDelta:0};

for (const alreadyArmed of [false, true]) {
 test(`the selected local leg can leave an arrival gate (${alreadyArmed ? 'armed' : 'in range'})`, () => {
  const session = flight();
  session.readyJumpPoint = GameSession.prototype.readyJumpPoint;
  session.tmpGateRelative = new THREE.Vector3();
  session.tmpGateNormal = new THREE.Vector3();
  const player = session.save.player;
  const gate = LOCATIONS['meridian-verge-point'];
  const destination = LOCATIONS['meridian-prime'];
  const exitDirection = new THREE.Vector3(...gate.position).normalize().negate();
  const position = new THREE.Vector3(...gate.position).addScaledVector(exitDirection, gate.radius * 0.82);
  const heading = new THREE.Vector3(...destination.position).sub(position).normalize();
  player.systemId = gate.systemId;
  player.position = position.toArray();
  player.rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), heading).toArray();
  player.navTargetId = destination.id;
  assert.equal(session.readyJumpPoint(), gate);
  if (alreadyArmed) assert.ok(session.startGalaxyJump(gate));

  session.toggleHyperdrive();
  assert.equal(session.hyperdriveFx, 'spooling');
  assert.ok(!session.armedJumpPointId);
  session.updatePlayer(1 / 60, axes);
  assert.ok(!session.armedJumpPointId, 'spooling does not arm the gate again');
 });
}

test('changing navigation immediately drops cruise speed and restores throttle',()=>{
 const s=flight();s.autopilot=true;s.hyperdriveFx='active';s.save.player.velocity=[0,0,-50000];s.save.player.throttle=1;s.hyperdriveEncounterAt=20;
 s.setNav('vesper');assert.equal(s.autopilot,false);assert.ok(Math.hypot(...s.save.player.velocity)<=s.playerStats().maxSpeed*1.05);assert.equal(s.save.player.throttle,.37);assert.equal(s.hyperdriveEncounterAt,null);assert.equal(s.hyperdriveFx,'drop');
});
test('destination surface beyond the arrival shell does not block engagement; intervening cover does',()=>{
 const s=flight(5000);s.activeInstanceId='helix';s.lineBlocked=GameSession.prototype.lineBlocked;s.firstObstacleHitInfo=GameSession.prototype.firstObstacleHitInfo;
 assert.equal(s.hyperdriveBlockReason(),null);
 s.activeDockObstacle=()=>({id:'cover',x:s.save.player.position[0],y:s.save.player.position[1],z:s.save.player.position[2]-500,radius:100,losRadius:100});
 assert.equal(s.hyperdriveBlockReason()?.kind,'danger');
});
test('a planet outside the active instance blocks a hyperdrive leg before it charges', () => {
 const session = flight();
 const player = session.save.player;
 const gate = LOCATIONS['crosswind--breakwater-point'];
 // The old Breakwater bearing still runs through Bale from open space.
 const position = new THREE.Vector3(200000, -22000, 163000);
 player.systemId = gate.systemId;
 player.position = position.toArray();
 session.activeInstanceId = gate.id;
 function plot(id) {
  player.navTargetId = id;
  const heading = new THREE.Vector3(...LOCATIONS[id].position).sub(position).normalize();
  player.rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), heading).toArray();
 }
 plot('march-crosswind-exchange');
 assert.deepEqual(session.hyperdriveBlockReason(), {
  kind: 'danger',
  message: t('Hyperdrive path obstructed by {name}.', { name: 'Bale' }),
 });
 session.toggleHyperdrive();
 assert.equal(session.hyperdriveFx, 'none');
 assert.deepEqual(player.position, position.toArray());
 position.fromArray(gate.position);
 player.position = position.toArray();
 plot('march-crosswind-exchange');
 assert.equal(session.hyperdriveBlockReason(), null);
 plot('turntable-mooring');
 assert.equal(session.hyperdriveBlockReason(), null);
});
test('charge completes and arrives without the renderer advancing drive state',()=>{
 const s=flight();s.toggleHyperdrive();assert.equal(s.hyperdriveFx,'spooling');
 for(let i=0;i<600&&s.autopilot;i++){s.save.world.time+=1/60;s.updatePlayer(1/60,axes);}
 assert.equal(s.autopilot,false);assert.equal(s.hyperdriveFx,'drop');
});
test('all accepted initial headings reach small arrival zones without orbiting',()=>{
 for(const distance of [5000,20000,200000])for(const angle of [0,.45,-.45]){
  const s=flight(distance,angle);s.toggleHyperdrive();assert.equal(s.autopilot,true);const leg=s.hyperdriveDestination();
  for(let i=0;i<1800&&s.autopilot;i++){s.save.world.time+=1/60;s.hyperdriveFxState();s.updatePlayer(1/60,axes);}
  assert.equal(s.autopilot,false,JSON.stringify({distance,angle,position:s.save.player.position}));
  assert.ok(Math.abs(new THREE.Vector3(...s.save.player.position).distanceTo(new THREE.Vector3(...leg.position))-hyperdriveArrivalRadius(leg))<20);
 }
});
test('reselecting the current nav point preserves the jump; actual changes cancel drone recovery',()=>{
 const s=flight();s.toggleHyperdrive();s.setNav('helix');assert.equal(s.autopilot,true);
 s.autopilot=false;s.pendingDroneDeparture={navTargetId:'helix',throttle:.22};s.save.player.throttle=0;s.setNav('vesper');assert.equal(s.pendingDroneDeparture,null);assert.equal(s.save.player.throttle,.22);
});
test('HUD reads are pure, spool holds position, and manual input drops to normal speed',()=>{
 const s=flight();const sounds=[];s.audio.play=k=>sounds.push(k);s.toggleHyperdrive();const position=[...s.save.player.position];
 for(let i=0;i<90;i++){s.save.world.time+=1/60;s.updatePlayer(1/60,axes);}
 assert.deepEqual(s.save.player.position,position);assert.equal(s.hyperdriveFx,'spooling');
 s.save.world.time+=2;for(let i=0;i<8;i++)s.hyperdriveFxState();assert.equal(s.hyperdriveFx,'spooling');assert.equal(sounds.filter(k=>k==='hyperActive').length,0);
 s.updatePlayer(1/60,axes);assert.equal(s.hyperdriveFx,'active');assert.equal(sounds.filter(k=>k==='hyperActive').length,1);
 s.updatePlayer(1/60,{...axes,yaw:.5});assert.equal(s.autopilot,false);assert.ok(Math.hypot(...s.save.player.velocity)<s.playerStats().maxSpeed*1.06);assert.equal(s.save.player.throttle,.37);
});

test('a hyperdrive leg schedules the distress pickup only when a call is due',()=>{
 const due=flight();
 due.save.world.distress={active:null,history:[],nextAt:0,counter:0,lastVariants:[],migrated:true};
 due.toggleHyperdrive();
 assert.equal(due.autopilot,true);
 assert.ok(Number.isFinite(due.distressPickupAt),'the leg listens on the emergency band');
 assert.ok(due.distressPickupAt>due.save.world.time,'the call arrives in flight, not at the spool');
 const quiet=flight();
 quiet.save.world.distress={active:null,history:[],nextAt:9e9,counter:0,lastVariants:[],migrated:true};
 quiet.toggleHyperdrive();
 assert.equal(quiet.distressPickupAt??null,null,'a call inside its gap is not scheduled');
 // Dropping the leg cancels whatever was pending on it.
 due.autopilot=false;
 due.updateDistress();
 assert.equal(due.distressPickupAt,null);
});

test('guided docking cannot engage hyperdrive or overwrite a safe checkpoint',()=>{const s=flight();s.playerDocking={id:'helix',launch:true};s.toggleHyperdrive();assert.notEqual(s.autopilot,true);assert.equal(s.persistSave(),true);});

test('nearby hostiles no longer block or cancel a local jump',()=>{const s=flight();s.hostilesVisibleNear=()=>true;assert.equal(s.hyperdriveBlockReason(),null);s.toggleHyperdrive();assert.equal(s.autopilot,true);for(let i=0;i<90;i++){s.save.world.time+=1/60;s.updatePlayer(1/60,axes);}assert.equal(s.autopilot,true);});

test('Rook to Helix remains one direct leg even though it passes near the Crown',()=>{const s=flight(),p=s.save.player;p.position=[...LOCATIONS.rook.position];p.navTargetId=p.currentTargetId='helix';p.rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,-1),new THREE.Vector3(...LOCATIONS.helix.position).sub(new THREE.Vector3(...p.position)).normalize()).toArray();s.toggleHyperdrive();assert.equal(s.hyperdriveDestination().id,'helix');for(let i=0;i<1800&&s.autopilot;i++){s.save.world.time+=1/60;s.updatePlayer(1/60,axes);}assert.equal(s.autopilot,false);assert.equal(p.navTargetId,'helix');assert.ok(Math.abs(new THREE.Vector3(...p.position).distanceTo(new THREE.Vector3(...LOCATIONS.helix.position))-hyperdriveArrivalRadius(LOCATIONS.helix))<20);assert.match(s.hyperdriveStatus,/Helix/);});

test('engaging hyperdrive owns the steering gesture already held while aligning',()=>{
 const s=flight(200000),held={...axes,yaw:.8};s.toggleHyperdrive(held);
 for(let i=0;i<150;i++){s.save.world.time+=1/60;s.updatePlayer(1/60,held);assert.equal(s.autopilot,true,'the pre-existing steering gesture must not cancel warm-up');}
 assert.equal(s.hyperdriveFx,'active');
 // Easing the same stick/key back to neutral is release, not a new turn.
 for(const yaw of [.6,.3,0]){s.save.world.time+=1/60;s.updatePlayer(1/60,{...axes,yaw});assert.equal(s.autopilot,true);}
 s.save.world.time+=1/60;s.updatePlayer(1/60,{...axes,pitch:.6});
 assert.equal(s.autopilot,false,'a fresh steering gesture still cancels the drive');assert.equal(s.hyperdriveStatus,t('DISENGAGED · MANUAL INPUT'));
 assert.ok(Math.hypot(...s.save.player.velocity)<s.playerStats().maxSpeed*1.06);assert.equal(s.save.player.throttle,.37);
});

test('a deliberate reversal or new axis can interrupt warm-up before returning to neutral',()=>{
 for(const turn of [{yaw:-.6},{pitch:.7},{roll:.7}]){
  const s=flight();s.toggleHyperdrive({...axes,yaw:.8});s.save.world.time+=1/60;s.updatePlayer(1/60,{...axes,yaw:.8});assert.equal(s.autopilot,true);
  s.save.world.time+=1/60;s.updatePlayer(1/60,{...axes,yaw:.8,...turn});assert.equal(s.autopilot,false);assert.equal(s.hyperdriveFx,'drop');
 }
});


test('renewing steering after easing off and explicitly toggling out do not keep an old engagement gesture',()=>{
 const s=flight();s.toggleHyperdrive({...axes,yaw:1});
 s.save.world.time+=1/60;s.updatePlayer(1/60,{...axes,yaw:.4});assert.equal(s.autopilot,true);
 s.save.world.time+=1/60;s.updatePlayer(1/60,{...axes,yaw:1});assert.equal(s.autopilot,false,'a renewed push interrupts');
 s.toggleHyperdrive({...axes,yaw:.8});assert.equal(s.autopilot,true);s.toggleHyperdrive();assert.equal(s.autopilot,false);assert.equal(s.hyperdriveEntrySteering,undefined);
 s.toggleHyperdrive();assert.equal(s.autopilot,true);s.save.world.time+=1/60;s.updatePlayer(1/60,{...axes,yaw:.6});assert.equal(s.autopilot,false,'a new neutral engagement has no stale tolerance');
});

test('fixed steps drive charge, travel and the 0.6 second collapse once per leg',()=>{
 const s=flight(100500),sounds=[];s.audio.play=id=>sounds.push(id);
 s.toggleHyperdrive();
 const advance=n=>{for(let i=0;i<n;i++){s.save.world.time+=1/60;s.updatePlayer(1/60,axes);}};
 advance(60);
 assert.equal(s.hyperdriveFxState().fx,'spooling');
 assert.ok(Math.abs(s.hyperdriveFxState().progress-.5)<1e-8);
 advance(61);
 assert.equal(s.hyperdriveFxState().fx,'active');
 for(let i=0;i<180&&s.autopilot;i++)advance(1);
 assert.equal(s.hyperdriveFxState().fx,'drop');
 advance(18);
 assert.ok(Math.abs(s.hyperdriveFxState().progress-.5)<1e-7);
 advance(19);
 assert.equal(s.hyperdriveFxState().fx,'none');
 assert.deepEqual(sounds.filter(id=>id.startsWith('hyper')),['hyperSpool','hyperActive','hyperDrop']);
});

test('entering a passage by hand starts full destination preparation before the 0.52 second transfer',()=>{
    const s=flight(),gate=LOCATIONS['helios-verge--keelward-point'],calls=[];
    s.save.player.position=[...gate.position];
    s.save.world.discoveredRouteIds=[gate.discoveryRouteId];
    s.save.world.plannedDestinationId='rivet-yard';
    s.renderer.prepareGateArrival=(...args)=>calls.push(args);
    s.recallMiningDrones=()=>{};
    s.updateHyperdriveDroneRecovery=()=>{};
    s.persistSave=()=>{};
    assert.equal(s.startGalaxyJump(gate),true);
    assert.deepEqual(calls,[[gate,'rivet-yard']]);
    assert.equal(s.save.player.systemId,gate.systemId);
    assert.ok(Math.abs(s.galaxyJump.completeAt-s.galaxyJump.startedAt-.52)<.00001);
});

test('a free Mourning Line jump preloads the actual wrecks seen at the inbound buoy',()=>{
    const s=flight(),p=s.save.player,nav=LOCATIONS['mourning-line'];
    const start=[30000,-8000,-212000],marker=new THREE.Vector3(...nav.position);
    const outward=new THREE.Vector3(...start).sub(marker).normalize();
    p.position=start.slice();
    p.rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,-1),outward.clone().negate()).toArray();
    p.navTargetId=p.currentTargetId=nav.id;
    for (const key of ['tmpEntryPreferredDirection','tmpEntryAnchor','tmpEntryCandidate']) s[key]=new THREE.Vector3();
    s.activeFieldObstacles=()=>[];
    let preview;
    s.renderer.prepareDestination=(eye,gate,plannedId,facing)=>{preview={eye,facing};};
    s.toggleHyperdrive();
    assert.ok(s.autopilot);
    assert.deepEqual(p.position,start);
    const drop=marker.clone();
    s.setMourningEntryPosition(drop,outward,new THREE.Quaternion());
    const lane=entryBuoy(nav.id,start);
    assert.equal(s.hyperdriveWaypoint.buoyId,lane.id);
    assert.deepEqual(drop.toArray(),lane.arrival);
    assert.ok(new THREE.Vector3(0,0,-1).applyQuaternion(preview.facing).dot(new THREE.Vector3(...lane.axis))<-.9999);
    assert.deepEqual(preview.eye,drop.toArray());
    const r=Object.create(SpaceRenderer.prototype);
    r.camera=new THREE.PerspectiveCamera(60,2,1,1e6);
    const files=r.orderedWreckFiles(preview.eye,preview.facing);
    assert.ok(files.slice(0,3).some(f=>/carrier/.test(f)));
    assert.ok(files.slice(0,4).every(f=>/battleship|carrier|cruiser/.test(f)),files.join(', '));
    assert.equal(new Set(files).size,files.length);
});

test('a course to Paul forecasts the signal approach rather than the field entry',()=>{
    const s=flight(),p=s.save.player;
    p.currentTargetId=p.navTargetId='mourning-line';
    s.save.story.ch1.step=6;
    const nav=s.hyperdriveDestination();
    assert.equal(nav.kind,'waypoint');
    assert.equal(nav.id,'mourning-line');
    const signal=new THREE.Vector3(...nav.position);
    p.position=signal.clone().add(new THREE.Vector3(0,0,50000)).toArray();
    let eye;
    s.renderer.prepareDestination=position=>{eye=position;};
    s.toggleHyperdrive();
    assert.ok(s.autopilot);
    assert.deepEqual(eye,signal.clone().add(new THREE.Vector3(0,0,hyperdriveArrivalRadius(nav)+8)).toArray());
    for(let i=0;i<240 && s.autopilot;i++){
        s.save.world.time+=1/60;
        s.updatePlayer(1/60,axes);
    }
    assert.ok(!s.autopilot);
    assert.deepEqual(p.position,eye);
});

test('previewing salvage uses the saved recorder without repairing, moving or selecting it',()=>{
    const {session:s,save,quest}=tutorialFixture('salvage-black-box');
    const node=s.wreckNodes.filter(n=>!n.insideWreckId && n.zone==='frigate-alpha').at(-1);
    node.remaining=0;
    quest.flags.blackBoxTargetId=node.id;
    quest.flags.blackBoxDropId='old-missing-drop';
    const before=JSON.stringify(save);
    const position=new THREE.Vector3(),outward=new THREE.Vector3(0,0,1),facing=new THREE.Quaternion();
    assert.ok(s.setMourningEntryPosition(position,outward,facing,true));
    assert.equal(JSON.stringify(save),before);
    assert.equal(node.remaining,0);
    assert.ok(!s.tutorialRecorder);
    const target=new THREE.Vector3(...node.position).sub(position);
    assert.ok(Math.abs(target.length()-220)<1e-6);
    assert.ok(new THREE.Vector3(0,0,-1).applyQuaternion(facing).dot(target.normalize())>.9999);
    const actual=new THREE.Vector3();
    s.setMourningEntryPosition(actual,outward,new THREE.Quaternion());
    assert.deepEqual(actual.toArray(),position.toArray());
    assert.equal(s.tutorialRecorder,node);
    assert.equal(node.remaining,1);
});
