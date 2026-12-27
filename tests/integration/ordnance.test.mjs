import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {session} from '../helpers/session.mjs';
import {LAUNCHERS,fillLauncherMagazines,launcherMagazineEntries} from '../../src/game/weapons.js';
import {closestHullPoint} from '../../src/game/weaponFlight.js';
import {weaponDamage} from '../../src/game/weaponDamage.js';
import {loadoutFor} from '../../src/game/outfitting.js';
import {ORDNANCE_MODEL_DATA} from '../../src/game/ordnanceModelData.js';
import {SHIP_MOUNT_ANCHORS} from '../../src/game/shipMounts.js';
import {createOrdnanceModel} from '../../src/game/ordnanceModels.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {LaserFx} from '../../src/game/laserFx.js';
import * as THREE from '../../vendor/three.module.min.js';

const profiles={seeker:[120,60],'shield-seeker':[60,120],swarm:[30,15],'shield-swarm':[15,30]};
test('rocket damage matches requested hull/shield values and one seeker matches a full cluster salvo',()=>{
 for(const [id,[hull,shield]] of Object.entries(profiles)){
  const l=LAUNCHERS[id];assert.deepEqual(weaponDamage(0,l.damage,l),{shield:0,hull});
  assert.deepEqual(weaponDamage(1000,l.damage,l),{shield,hull:0});
 }
 assert.equal(LAUNCHERS.swarm.volley,4);assert.equal(LAUNCHERS['shield-swarm'].volley,4);
 for(const prefix of ['', 'shield-'])for(const layer of ['hull','shield']){
  const single=LAUNCHERS[prefix+'seeker'],cluster=LAUNCHERS[prefix+'swarm'];
  assert.ok(weaponDamage(layer==='shield'?1000:0,single.damage,single)[layer]===weaponDamage(layer==='shield'?1000:0,cluster.damage,cluster)[layer]*4);
 }
});
test('partial shields consume only the matching damage budget, with correct hull overflow',()=>{
 assert.deepEqual(weaponDamage(25,50,LAUNCHERS.seeker),{shield:25,hull:50});
 assert.deepEqual(weaponDamage(50,50,LAUNCHERS['shield-seeker']),{shield:50,hull:25});
 assert.deepEqual(weaponDamage(5,10,LAUNCHERS.swarm),{shield:5,hull:10});
 assert.deepEqual(weaponDamage(10,10,LAUNCHERS['shield-swarm']),{shield:10,hull:5});
});
test('all four profiles reach actual NPC/player damage entry points with identical results',()=>{
 for(const [id,[hullDamage,shieldDamage]] of Object.entries(profiles))for(const shield of [0,500]){
  const s=session(),p=s.save.player;p.hull=500;p.shield=shield;
  const ship={tutorialCompanion:true,hull:500,shield,position:[0,0,0]};
  s.damagePlayer(LAUNCHERS[id].damage,'test',false,LAUNCHERS[id]);s.damageShip(ship,LAUNCHERS[id].damage,'enemy',undefined,LAUNCHERS[id]);
  assert.equal(p.hull,500-(shield?0:hullDamage));assert.equal(p.shield,shield-(shield?shieldDamage:0));
  assert.equal(p.hull,ship.hull);assert.equal(p.shield,ship.shield);
 }
});
test('anti-shield racks fire their typed volleys and persist separate one-canister magazines',()=>{
 for(const id of ['shield-seeker','shield-swarm']){
  const s=session(),p=s.save.player;p.shipId='lancer';p.ownedShips=['lancer'];
  const fit=loadoutFor(p);fit.launchers=[id+'-launcher',null];p.outfitting.loadouts.lancer=fit;
  fillLauncherMagazines(p);const before=launcherMagazineEntries(p)[0].rounds;
  const enemy=s.spawnShip('pirate',[0,0,-100]);s.getTargetRef=()=>({kind:'ship',id:enemy.id});
  p.currentTargetId=enemy.id;s.updatePlayerRackLocks(3);
  s.fireMissile();assert.equal(s.projectiles.length,LAUNCHERS[id].volley);
  const tube=new THREE.Vector3(...SHIP_MOUNT_ANCHORS.lancer.launchers[0])
   .applyQuaternion(new THREE.Quaternion(...p.rotation)).add(new THREE.Vector3(...p.position));
  const directions=new Set();
  for(const missile of s.projectiles){
   const direction=s.projStore.getVel(missile.slot,new THREE.Vector3()).sub(new THREE.Vector3(...p.velocity)).normalize();
   const origin=s.projStore.getPos(missile.slot,new THREE.Vector3()).addScaledVector(direction,-.45);
   assert.ok(origin.distanceTo(tube)<1e-5,'each missile emerges from the installed tube');
   directions.add(direction.toArray().join(','));
  }
  assert.equal(directions.size,LAUNCHERS[id].volley,'each swarm missile has a distinct heading');
  assert.equal(launcherMagazineEntries(p)[0].rounds,before-1);
  assert.ok(s.projectiles.every(m=>m.launcherId===id&&m.damage===LAUNCHERS[id].damage));
 }
});
test('automatic ship locks enter combat mode and stale tool modes still fire at a locked ship',()=>{
 for(const mode of ['mining','salvage']){
  const s=session(),p=s.save.player;p.shipId='wayfarer';p.ownedShips=['wayfarer'];
  const fit=loadoutFor(p);fit.launchers[0]='seeker-launcher';p.outfitting.loadouts.wayfarer=fit;
  fillLauncherMagazines(p);const before=launcherMagazineEntries(p)[0].rounds;
  const enemy=s.spawnShip('pirate',[0,0,-100]);s.renderer.setTarget=()=>{};
  s.getTargetRef=()=>({kind:'ship',id:enemy.id,position:enemy.position});
  p.mode=mode;s.applyTarget({kind:'ship',id:enemy.id,position:enemy.position});
  assert.equal(p.mode,'combat',`automatic lock from ${mode}`);
  p.mode=mode;let dronesToggled=false;s.toggleMiningDrones=()=>{dronesToggled=true;};
  s.updatePlayerRackLocks(3);s.handleActions({missile:true});
  assert.equal(dronesToggled,false);assert.equal(p.mode,'combat');
  assert.equal(s.projectiles.length,1);assert.equal(s.projectiles[0].targetId,enemy.id);
  assert.equal(launcherMagazineEntries(p)[0].rounds,before-1);
 }
});
test('missile control still operates mining drones when an asteroid is selected',()=>{
 const s=session();s.save.player.mode='mining';s.save.player.currentTargetId='ore';
 s.getTargetRef=()=>({kind:'asteroid',id:'ore'});let calls=0;s.toggleMiningDrones=()=>calls++;
 s.handleActions({missile:true});assert.equal(calls,1);assert.equal(s.projectiles.length,0);
});
test('swept missile impacts preserve anti-shield and anti-hull profiles',()=>{
 for(const [id,[hullDamage,shieldDamage]] of Object.entries(profiles))for(const shield of [0,500]){
  const s=session();s.save.player.position=[1000,1000,0];const ship=s.spawnShip('pirate',[0,0,0]);
  ship.tutorialCompanion=true;ship.hull=500;ship.shield=shield;
  const slot=s.projStore.alloc();s.projStore.setPos(slot,0,0,-10);s.projStore.setVel(slot,0,0,200);
  s.projectiles.push({slot,kind:'missile',launcherId:id,ownerId:'player',damage:LAUNCHERS[id].damage,life:1,acceleration:0});
  s.updateProjectiles(.1);assert.equal(ship.hull,500-(shield?0:hullDamage),id);assert.equal(ship.shield,shield-(shield?shieldDamage:0),id);
 }
});
test('Blender assets stay under 300 triangles, have UVs and closed nondegenerate surfaces',()=>{
 for(const [id,d] of Object.entries(ORDNANCE_MODEL_DATA)){
  assert.ok(d.triangles<=300);assert.equal(d.positions.length,d.triangles*9);assert.equal(d.normals.length,d.positions.length);assert.equal(d.uvs.length,d.triangles*6);
  assert.ok(d.positions.every(Number.isFinite));assert.ok(d.uvs.every(v=>v>=0&&v<=1));
  const edges=new Map();
  for(let i=0;i<d.positions.length;i+=9){
   const a=new THREE.Vector3(...d.positions.slice(i,i+3)),b=new THREE.Vector3(...d.positions.slice(i+3,i+6)),c=new THREE.Vector3(...d.positions.slice(i+6,i+9));
   assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).lengthSq()>1e-12,id);
   const keys=[a,b,c].map(p=>p.toArray().join(','));
   for(let k=0;k<3;k++){const key=[keys[k],keys[(k+1)%3]].sort().join('|');edges.set(key,(edges.get(key)??0)+1);}
  }
  assert.ok([...edges.values()].every(n=>n%2===0),id+' has an open edge');
  const glb=readFileSync(new URL('../../assets/models/ordnance/'+id+'.glb',import.meta.url));assert.equal(glb.toString('ascii',0,4),'glTF');
  const json=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));assert.equal(json.meshes.length,1);assert.equal(json.meshes[0].primitives.length,1);assert.equal(json.images.length,1);
 }
});
test('projectile disposal keeps shared ordnance geometry and material alive for the next salvo',()=>{
 const a=createOrdnanceModel('seeker'),b=createOrdnanceModel('seeker');assert.equal(a.geometry,b.geometry);assert.equal(a.material,b.material);
 let disposed=0;a.geometry.addEventListener('dispose',()=>disposed++);a.material.addEventListener('dispose',()=>disposed++);
 SpaceRenderer.prototype.disposeObject.call({deferShaderDisposal:()=>false},a);assert.equal(disposed,0);
});

test('all in-game rocket and torpedo bodies keep authored size at near and far camera distances',()=>{
 const s=session(),r=Object.create(SpaceRenderer.prototype);
 Object.assign(r,{projectileMeshes:new Map(),projectileSyncRevision:0,dynamicRoot:new THREE.Group(),camera:new THREE.PerspectiveCamera(),tmpPrevPos:new THREE.Vector3(),forward:new THREE.Vector3(),tmpQuaternion:new THREE.Quaternion(),skyTime:0,radialTexture:()=>new THREE.Texture(),laserFx:new LaserFx(new THREE.Scene(),[])});
 // Proximity charges stay out of the projectile store.
 for(const id of Object.keys(LAUNCHERS).filter(id=>LAUNCHERS[id].speed>0)){
  const slot=s.projStore.alloc();s.projStore.setPos(slot,0,0,0);s.projStore.setVel(slot,0,0,-100);
  s.projectiles.push({slot,kind:'missile',launcherId:id,shield:12});
 }
 for(const distance of [0,1,100,1000]){
  r.camera.position.set(0,0,distance);r.syncProjectiles(s.projectiles,s.projStore);
  for(const p of s.projectiles){
   const casing=p.launcherId==='snare'?'seeker':p.launcherId;
   const root=r.projectileMeshes.get(p.slot),body=root.getObjectByName('ordnance-'+casing),d=ORDNANCE_MODEL_DATA[casing];
   assert.equal(root.getObjectByName('torpedo-shield'),undefined,'No blue wireframe cage');assert.equal(p.shield,12,'Interception protection remains intact');assert.deepEqual(root.scale.toArray(),[1,1,1]);assert.deepEqual(body.getWorldScale(new THREE.Vector3()).toArray(),[1,1,1]);
   const extent=new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3());
   assert.ok(Math.abs(extent.z-body.geometry.boundingBox.getSize(new THREE.Vector3()).z)<1e-6,p.launcherId);
   assert.ok(extent.z>=d.length*.9);
   assert.ok(root.getObjectByName('ordnance-exhaust').scale.x<=1);
  }
 }
});

test('stock torpedoes hit small craft for 360 (shields absorb first) with triple blast falloff, and pierce capital shields',()=>{
 const capital=weaponDamage(500,LAUNCHERS.torpedo.damage,LAUNCHERS.torpedo,{capitalClass:'corvette'});
 assert.deepEqual(capital,{shield:0,hull:360});
 assert.deepEqual(weaponDamage(500,LAUNCHERS.torpedo.damage,LAUNCHERS.torpedo,{}),{shield:360,hull:0});
 const rack=LAUNCHERS.torpedo;
 for(const hullId of ['talon','atlas']){
  const s=session();s.save.player.position=[500,500,0];
  const target=s.spawnShip('patrol',[0,0,0],undefined,'Target',undefined,{hullId});
  target.rotation=[0,0,0,1];target.hull=target.maxHull=800;target.shield=200;target.noSurrender=true;
  const slot=s.projStore.alloc();s.projStore.setPos(slot,0,0,-70);s.projStore.setVel(slot,0,0,200);
  s.projectiles.push({slot,kind:'missile',ownerId:'player',hitWeapon:rack,damage:rack.damage,life:2,
   acceleration:0,splashMin:rack.splashMin,splashRadius:rack.splashRadius});
  const splash=s.spawnShip('patrol',[12,0,-25]);splash.rotation=[0,0,0,1];
  splash.hull=splash.maxHull=800;splash.shield=0;splash.noSurrender=true;
  const extents=s.npcHullExtents(splash),impact=new THREE.Vector3();
  splash.position=[extents[0]+8,0,-s.npcHullExtents(target)[2]];
  s.renderer.weaponImpact=(_actor,_extents,hit)=>impact.copy(hit);
  s.updateProjectiles(.6);
  assert.equal(target.hull,640,hullId);assert.equal(target.shield,0);
  const distance=closestHullPoint(impact,splash,extents,new THREE.Vector3()).distanceTo(impact);
  assert.ok(distance>0&&distance<20);
  const oldBlast=16+(120-16)*(1-distance/20);
  assert.ok(Math.abs((800-splash.hull)-3*oldBlast)<.001,hullId);
 }
});
