import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../helpers/session.mjs';
import * as THREE from '../../vendor/three.module.min.js';
const {npcForwardCone,npcShotDirection,npcTriggerReady,recordNpcShot,npcGunneryProfile,closeDefenceDirection}=await import('../../src/game/npcGunnery.js');
import {WEAPONS,weaponAssistCone} from '../../src/game/weapons.js';
import {seededRandom} from '../../src/game/random.js';
const dir=degrees=>new THREE.Vector3(Math.sin(degrees*Math.PI/180),0,-Math.cos(degrees*Math.PI/180));
test('skill changes physical shot accuracy with identical weapon specifications',()=>{
 for(const w of [WEAPONS.pulse,WEAPONS.beam,WEAPONS.gauss,WEAPONS.ripper,WEAPONS.ion,WEAPONS.mortar,WEAPONS.pdc]){
  const before=JSON.stringify(w),hits=[];
  for(const tier of ['novice','veteran','ace']){
   const ship=pilot(tier),out=new THREE.Vector3();let landed=0;
   for(let i=0;i<1200;i++){
    assert.ok(npcShotDirection(ship,w,dir(0),out,i*.17,250));
    if(Math.hypot(out.x,out.y)*250/Math.max(.001,-out.z)<3)landed++;
   }
   hits.push(landed);
  }
  assert.ok(hits[0]<hits[1]&&hits[1]<hits[2],`${w.id}: ${hits}`);
  assert.equal(JSON.stringify(w),before,'aiming never changes damage, energy or projectile stats');
 }
});
function pilot(tier){return {rotation:[0,0,0,1],pilot:{tier},aiRng:seededRandom('gunnery-'+tier)};}
test('Njord deck guns use veteran beam slip and one intentional miss roll per PDC burst',()=>{
 const profile=npcGunneryProfile(pilot('veteran'));
 for(const tier of ['novice','ace'])assert.equal(npcGunneryProfile(pilot(tier),true),profile);
 const rolls=[.8,.5,0,.2,0, .05,1,0, .5,1,0];
 const s={direction:dir(90),scratch:new THREE.Vector3(),local:new THREE.Vector3(),desired:new THREE.Vector3(),aimRng:()=>rolls.shift()};
 const shot=(beam,time)=>closeDefenceDirection(s,profile,time,250,3,beam,1).clone();
 const miss=shot(false,0);s.burstRemaining=2;
 const next=shot(false,.1);
 assert.ok(miss.distanceTo(next)>0);
 for(const ray of [miss,next])assert.ok(Math.abs(Math.tan(s.direction.angleTo(ray))*250-6)<1e-8);
 s.burstRemaining=0;
 assert.ok(shot(false,1).equals(dir(90)));
 assert.ok(Math.abs(s.direction.angleTo(shot(true,2))-profile.beamWide)<1e-8);
 assert.ok(Math.abs(s.direction.angleTo(shot(true,3))-profile.beam)<1e-8);
 assert.equal(rolls.length,0);
});
function installWeapon(ship,index,id){
 const fit=ship.combatFit,physical=fit.gunIndices?.[index]??index;
 fit.gunIndices[index]=physical;fit.guns[physical]=id;fit.weapons[index]=id;fit.weaponDefinitions[index]=WEAPONS[id];fit.fireAt[index]=0;
}
test('forward aim correction stays narrow, while beams retain the shared acquisition cone',()=>{
 for(const tier of ['novice','veteran','ace']){
  const ship=pilot(tier),out=new THREE.Vector3();
  assert.ok(npcShotDirection(ship,WEAPONS.pulse,dir(5.9),out));
  assert.equal(npcShotDirection(ship,WEAPONS.pulse,dir(6.1),out),false);
  for(const angle of [30,90,180])assert.equal(npcShotDirection(ship,WEAPONS.pulse,dir(angle),out),false);
  assert.equal(npcForwardCone(WEAPONS.beam),weaponAssistCone(WEAPONS.beam));
  assert.ok(npcShotDirection(ship,WEAPONS.beam,dir(10),out));assert.ok(out.angleTo(dir(10))<1.5*Math.PI/180);
  assert.equal(npcShotDirection(ship,WEAPONS.beam,dir(11),out),false);
 }
});
test('novice pulse fire uses seven-shot bursts with clear pauses',()=>{
 const ship=pilot('novice'),w=WEAPONS.pulse;
 assert.equal(npcTriggerReady(ship,w,1,0),true);assert.equal(npcTriggerReady(ship,w,1,.1),true);
 for(const at of [.13,.4,.7,1,1.3,1.6,1.9])recordNpcShot(ship,at);
 assert.equal(npcTriggerReady(ship,w,1,2.44),false);assert.equal(npcTriggerReady(ship,w,1,2.46),true);
 assert.equal(npcTriggerReady(ship,w,0,2.5),false);assert.equal(npcTriggerReady(ship,w,1,2.6),true);
});
test('novice forward shots miss much more often even when aligned; dispersion rotates with the hull',()=>{
 const hits={};for(const tier of ['novice','veteran','ace']){const ship=pilot(tier);let count=0;for(let i=0;i<1000;i++){const shot=new THREE.Vector3();npcShotDirection(ship,WEAPONS.pulse,dir(0),shot);if(Math.hypot(shot.x,shot.y)*180<3)count++;}hits[tier]=count;}
 assert.ok(hits.novice<hits.veteran*.4);assert.ok(hits.ace>=hits.veteran);
 const a=pilot('novice'),b=pilot('novice'),rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),1.4);b.rotation=rotation.toArray();
 const x=new THREE.Vector3(),y=new THREE.Vector3();npcShotDirection(a,WEAPONS.pulse,dir(2),x);npcShotDirection(b,WEAPONS.pulse,dir(2).applyQuaternion(rotation),y);assert.ok(x.applyQuaternion(rotation).distanceTo(y)<1e-8);
});
test('actual NPC firing rejects sideways shots without spending energy and uses a fixed muzzle position',()=>{
 const s=fixture(),ship=s.spawnShip('pirate',[0,0,0],undefined,undefined,{tier:'ace'});ship.rotation=[0,0,0,1];ship.combatWeaponIndex=0;installWeapon(ship,0,'pulse');s.save.world.time=1;
 const energy=ship.energy;s.fireNpcGun(ship,dir(30));assert.equal(s.projectiles.length,0);assert.equal(ship.energy,energy);
 s.fireNpcGun(ship,dir(3));assert.equal(s.projectiles.length,1);const first=s.projStore.getPos(s.projectiles[0].slot,new THREE.Vector3()).clone();
 s.save.world.time=2;s.fireNpcGun(ship,dir(-3));const second=s.projStore.getPos(s.projectiles[1].slot,new THREE.Vector3());assert.deepEqual(second.toArray(),first.toArray());
});

test('NPC beam assistance aims from the physical mount and refuses a target outside the shared cone',()=>{
 const s=fixture(),ship=s.spawnShip('pirate',[0,0,0],undefined,undefined,{tier:'novice'});ship.rotation=[0,0,0,1];ship.targetId='player';ship.combatWeaponIndex=0;installWeapon(ship,0,'beam');s.save.world.time=1;
 s.save.player.position=dir(4).multiplyScalar(150).toArray();let shots=0;
 s.fireBeam=(owner,w,start,ray)=>{shots++;const error=ray.angleTo(new THREE.Vector3().fromArray(s.save.player.position).sub(start));assert.ok(error>0&&error<2.1*Math.PI/180);};
 s.fireNpcGun(ship,dir(4));assert.equal(shots,1);
 s.save.world.time=2;s.save.player.position=dir(11).multiplyScalar(150).toArray();s.fireNpcGun(ship,dir(11));assert.equal(shots,1);
});


test('ordinary novice shots require forward alignment and retain bounded spread and tracking error',()=>{
 const ship=pilot('novice'),out=new THREE.Vector3();for(let i=0;i<200;i++){assert.ok(npcShotDirection(ship,WEAPONS.pulse,dir(5.9),out));assert.ok(out.angleTo(dir(0))<=8*Math.PI/180+1e-8);}
 assert.equal(npcShotDirection(pilot('novice'),WEAPONS.pulse,dir(6.1),out),false);
});
