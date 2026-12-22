import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three.module.min.js';
import {wingmanFitFor} from '../../src/game/shipPool.js';
import {DEPLOYMENT_DISTANCE} from '../../src/game/jumpArrival.js';
import {session} from '../helpers/session.mjs';
import {fieldWorld} from '../helpers/field-world.mjs';
const {ARENA_SITES,ARENA_SITE_IDS}=await import('../../src/game/arenaSites.js');
const {MIN_ENTRY_DISTANCE,ENTRY_CLEARANCE}=await import('../../src/game/arenaStaging.js');
const {RUN_WAVES}=await import('../../src/game/arenaRun.js');
const {SHARDBELT_PASSAGES}=await import('../../src/game/asteroidRoutes.js');
const {LOCATIONS}=await import('../../src/game/data.js');

const world=seed=>fieldWorld(seed,{arena:true});
const v=a=>new THREE.Vector3(...a);

function assertApproaches(session,site,label,count) {
 const paths=session.deploymentPaths,obstacles=session.activeFieldObstacles();
 assert.equal(paths.length,count,label);
 session.advanceDeployment(2,2);
 for(const [i,path] of paths.entries()){
  const from=v(path.actor.position),to=path.start,span=to.clone().sub(from);
  assert.ok(Math.abs(span.length()-DEPLOYMENT_DISTANCE)<1e-6,label+' clamped path '+i);
  const forward=new THREE.Vector3(0,0,-1).applyQuaternion(new THREE.Quaternion(...path.actor.rotation));
  assert.ok(span.normalize().dot(forward)>1-1e-10,label+' heading');
  const rear=from.clone().addScaledVector(forward,-path.radius-8);
  assert.ok(!session.lineBlocked(rear,to),label+' obstructed approach');
  for(let j=0;j<=160;j++)
   assert.ok(session.siteSpotClear(site,to.clone().lerp(rear,j/160),obstacles,path.radius+8),label+' hull clearance '+i);
  for(const other of paths.slice(0,i)){
   // The cross-section of both corridors must stay separate, even if
   // the pilots reach the closest points at different moments.
   const line=new THREE.Line3(v(other.actor.position),other.start),nearest=new THREE.Vector3();
   for(let k=0;k<=240;k++){
    const sample=from.clone().lerp(to,k/240);
    assert.ok(sample.distanceTo(line.closestPointToPoint(sample,true,nearest))>path.radius+other.radius+8,label+' crossing approaches');
   }
  }
 }
 session.advanceDeployment(2,0);
}

test('every Arena site stages a clear start in its own system with front and flanking entries',()=>{
 for(const seed of [175,718,941])for(const id of ARENA_SITE_IDS){
  const s=world(seed),site=ARENA_SITES[id],pose=s.stageArenaSite(id),p=s.save.player,label=`${id}@${seed}`;
  assert.equal(p.systemId,site.systemId,label);assert.equal(s.renderer.systemId,site.systemId,label);
  assert.equal(s.activeInstanceId,site.instanceId,label+' activates its field');
  assert.ok(p.position.every(Number.isFinite)&&p.rotation.every(Number.isFinite),label);
  assert.ok(LOCATIONS[p.navTargetId]?.systemId===site.systemId,label+' nav target in system');
  if(site.instanceId)assert.ok(s.siteSpotClear(site,v(p.position),s.activeFieldObstacles(site.instanceId),10),label+' start is clear of rock');
  const entries=s.arenaStage.entries;
  assert.ok(entries.filter(e=>e.front).length>=2,`${label} has two opening entries`);
  assert.ok(entries.some(e=>!e.front),`${label} has a flanking entry for reinforcements`);
  for(const e of entries){
   assert.ok(v(e.position).distanceTo(v(p.position))>=MIN_ENTRY_DISTANCE,`${label} ${e.label} keeps its distance`);
   if(site.instanceId)assert.ok(s.siteSpotClear(site,v(e.position),s.activeFieldObstacles(site.instanceId),ENTRY_CLEARANCE),`${label} ${e.label} is clear`);
  }
  const opening=s.arenaSiteEntry(0,false),reinforcement=s.arenaSiteEntry(1,true);
  assert.ok(opening?.front,label);assert.ok(reinforcement&&!reinforcement.front,`${label} reinforcement comes from another side`);
  s.save.arenaRun={wingmen:['talon','atlas'].map((hullId,i)=>({id:'wing'+i,name:'Wing '+i,hullId,alive:true,fit:wingmanFitFor(hullId)}))};
  s.spawnRunWingmen();
  assertApproaches(s,site,label,3);
 }
});

test('all three Practice layouts stage full approaches for the pilot and wingman',()=>{
 for(const seed of [175,718,941])for(const environment of ['open','asteroid-field','debris-field']){
  const s=world(seed);
  s.arena={scenario:'2v3',environment};
  s.audio.setStationMode=()=>{};
  s.setupArena(s.arena,false);
  s.updateActiveInstance(true);
  assertApproaches(s,ARENA_SITES['verge-lanes'],environment+'@'+seed,2);
 }
});

test('a blocked exit moves the drop point, and a crossing wing approach is restaged',()=>{
 const s=session();
 s.audio.setStationMode=()=>{};
 s.obstacles=[{id:'rock',x:0,y:0,z:190,radius:150,collisionRadius:150,losRadius:150}];
 s.setupArena({scenario:'free-flight'},false);
 const p=s.save.player;
 assert.ok(p.position[2]>340,'the pilot drops beyond the rock obstructing all forward-facing approaches');
 const wing=s.spawnShip('patrol',[100,0,p.position[2]+500]);
 wing.practiceWingman=true;
 const forward=new THREE.Vector3(0,0,-1);
 wing.rotation=new THREE.Quaternion().setFromUnitVectors(forward,new THREE.Vector3(1,0,0)).toArray();
 const slot=[...wing.position];
 s.stageWingApproach(wing);
 assert.deepEqual(wing.position,slot,'turning the wingman keeps its clear slot');
 assert.deepEqual(wing.rotation,p.rotation,'the crossing line is replaced by a parallel approach');
 assertApproaches(s,ARENA_SITES['verge-lanes'],'blocked exit',2);
});

test('all 25 level groups have a staged opening and reinforcement entry on their authored site',()=>{
 for(const seed of [175,718,941]){
  const s=world(seed);
  for(const wave of RUN_WAVES){
   s.stageArenaSite(wave.site);
   assert.equal(s.arenaStage.siteId,wave.site);
   for(const [i,group] of wave.groups.entries()){
    assert.ok(group.enemies.length);
    assert.ok(s.arenaSiteEntry(i,i>0),wave.name+' group '+(i+1));
   }
  }
 }
});

test('sites use their terrain on purpose',()=>{
 const s=world(718);s.stageArenaSite('shardbelt-heart');
 const bore=SHARDBELT_PASSAGES.find(p=>p.id==='heart'),origin=v(LOCATIONS.shardbelt.position);
 const inBore=point=>bore.points.some(q=>v(q).add(origin).distanceTo(v(point))<bore.radius);
 assert.ok(inBore(s.save.player.position),'the tunnel start is inside the bore');
 assert.ok(s.arenaStage.entries.filter(e=>e.where==='ahead').every(e=>inBore(e.position)),'opponents enter down the same bore');
 const cover=world(718);cover.stageArenaSite('redwake-belt');
 const hidden=cover.arenaStage.entries.filter(e=>e.where==='cover');
 assert.ok(hidden.length>=1&&hidden.every(e=>cover.lineBlocked(v(cover.save.player.position),v(e.position))),'redwake contacts start behind rock');
 const bay=world(718);bay.stageArenaSite('mourning-carrier');
 const deck=bay.arenaStage.entries.filter(e=>e.label.includes('hangar deck'));
 assert.ok(deck.length>=1,'the hangar joust has entries at the far end of the deck');
 const axis=bay.carrierBayAxis(),along=p=>v(p).sub(axis.center).dot(axis.axis),off=p=>{const d=v(p).sub(axis.center);return d.sub(axis.axis.clone().multiplyScalar(d.dot(axis.axis))).length();};
 assert.ok(along(bay.save.player.position)<-axis.halfLength&&off(bay.save.player.position)<160,'the pilot starts off the open end');
 assert.ok([0,.45,.9].every(k=>!bay.lineBlocked(v(bay.save.player.position),axis.center.clone().addScaledVector(axis.axis,axis.halfLength*k))),'and sees down the whole deck');
 assert.ok(deck.every(e=>along(e.position)>axis.halfLength&&off(e.position)<100),'deck contacts enter at the far end, on the same axis');
 const lane=world(718);lane.stageArenaSite('foundry-lanes');
 assert.ok(lane.arenaStage.entries.filter(e=>e.where==='ahead').every(e=>!lane.lineBlocked(v(lane.save.player.position),v(e.position))),'the lane joust is a clear line');
 const sheet=world(718);sheet.stageArenaSite('pale-rings');
 assert.ok(sheet.arenaStage.entries.filter(e=>e.where==='below').every(e=>e.position[1]<sheet.save.player.position[1]-300),'ring contacts rise from below');
});

test('each of the 25 levels uses a different Arena site',()=>{
 assert.equal(ARENA_SITE_IDS.length,25);
 assert.equal(RUN_WAVES.length,25);
 for(const wave of RUN_WAVES){assert.ok(ARENA_SITES[wave.site],wave.name);assert.equal(wave.environment,ARENA_SITES[wave.site].environment);}
 assert.deepEqual(new Set(RUN_WAVES.map(w=>w.site)),new Set(ARENA_SITE_IDS));
 for(let i=1;i<RUN_WAVES.length;i++)assert.notEqual(RUN_WAVES[i].site,RUN_WAVES[i-1].site,`waves ${i} and ${i+1}`);
 assert.deepEqual(new Set(RUN_WAVES.map(w=>ARENA_SITES[w.site].systemId)),new Set(Object.values(ARENA_SITES).map(s=>s.systemId)));
 assert.equal(RUN_WAVES[22].site,'wardline-minefield','the ace screen holds the Wardline sweep');
});

test('Pale Rings berg blocks a bolt and the pilot at the surface indexed for steering',()=>{
 const s=world(718);s.stageArenaSite('pale-rings');
 const rocks=s.regionalFields.get('pale-rings'),berg=rocks.find(rock=>rock.landmark);
 const center=v(berg.position),from=center.clone();from.y+=300;
 const hit=s.firstObstacleHitInfo(from,center);
 assert.equal(hit?.obstacle.id,berg.id);
 const nearby=[];s.forEachObstacleInBox(center.x-1,center.y-1,center.z-1,center.x+1,center.y+1,center.z+1,o=>nearby.push(o.id));
 assert.ok(nearby.includes(berg.id),'steering sees the authored ridge');
 const gap=v(LOCATIONS['pale-rings'].position).add(new THREE.Vector3(145,0,0));
 assert.ok(!s.lineBlocked(gap.clone().add(new THREE.Vector3(0,350,0)),gap.clone().sub(new THREE.Vector3(0,350,0))),'the outer division has a crossing');
 const expected=from.clone().lerp(center,hit.t),pilot=expected.clone();
 s.tmpCollide=new THREE.Vector3();s.resolvePlayerCollisions(pilot,new THREE.Vector3());
 assert.ok(expected.distanceTo(pilot)>.01,'ship separates at the visible surface');
 let impact;s.renderer.spawnImpact=()=>{};s.renderer.spawnRockImpact=point=>{impact=v(point);};
 const slot=s.projStore.alloc();
 s.projStore.setPosV(slot,from);s.projStore.setVel(slot,0,-18000,0);
 const bolt={slot,id:'ice-test',kind:'laser',ownerId:'player',damage:1,life:5};
 s.projectiles.push(bolt);s.updateProjectiles(1/60);
 assert.equal(bolt.life,0);assert.ok(impact.distanceTo(expected)<.02);
 assert.equal(s.fieldGridDrift.entries.length,rocks.filter(r=>r.moving).length);
});
