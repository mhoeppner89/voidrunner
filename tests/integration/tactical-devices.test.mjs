import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../../vendor/three.module.min.js';
import {session} from '../helpers/session.mjs';
import {career,rig} from '../helpers/crew.mjs';
import {createNewSave} from '../../src/game/save.js';
import {LAUNCHERS} from '../../src/game/weapons.js';
import {updateMissileWarning} from '../../src/game/weaponFlight.js';
import {OrdnanceMarkers} from '../../src/game/ordnanceMarkers.js';
import {DE_CATALOG} from '../../src/game/i18n-de.js';
import {setLanguage} from '../../src/game/i18n.js';
import {checkpointTacticalDevices,restoreTacticalDevices,CHARGE_LIMIT,chargeDamage,chargeTriggerRadius,clearTacticalDevices,decoyChance,deployDecoy,dropProximityCharge,
 followsDecoy,seekerTakesDecoy,updateTacticalDevices} from '../../src/game/tacticalDevices.js';

setLanguage('en');
const dt=1/60,PROX={id:'prox',damageFlat:160,splashRadius:70,life:25,tier:1};
function flight(){
 const s=session(),stats=s.playerStats();s.playerStats=()=>stats;
 s.sounds=[];s.notes=[];s.bursts=0;
 s.audio.playCockpit=()=>{};s.playWorldSound=id=>s.sounds.push(id);
 s.setOwnMonitorStatus=(_,__,summary)=>s.notes.push(summary);s.setMonitorStatus=text=>s.notes.push(text);
 Object.assign(s.renderer,{spawnFlakBurst(){s.bursts++;},flashShield(){},weaponImpact(){}});
 s.kickCamera=()=>{};s.cockpitFlash=()=>{};s.cockpitHullHit=()=>{};s.deathTimer=0;
 return s;
}
function pirate(s,position,tier='novice',extra={}){
 const ship=s.spawnShip('pirate',position,undefined,'Trial',{tier,temperament:'steady'},{hullId:'speedster',faction:'pirates'});
 Object.assign(ship,{hostile:true,targetId:'player',playerAwareness:1,velocity:[0,0,0],holdFire:false},extra);
 return ship;
}
function run(s,seconds,each){
 for(let i=0;i<Math.round(seconds*60);i++){s.save.world.time+=dt;each?.(i);s.updateProjectiles(dt);s.cleanupEntities();}
}
function round(s,at,velocity,id='seeker'){
 const slot=s.projStore.alloc(),rack=LAUNCHERS[id];
 const shot={id:'shot'+slot,slot,kind:'missile',launcherId:id,hitWeapon:rack,homingSpeed:rack.homingSpeed,homingTurn:rack.homingTurn,acceleration:rack.acceleration,
  damage:rack.damage,targetId:'player',ownerId:'pirate',faction:'pirates',life:8};
 s.projStore.setPos(slot,...at);s.projStore.setVel(slot,...velocity);s.projectiles.push(shot);
 return shot;
}
const bolt=(s,at,velocity,ownerId='player')=>{
 const slot=s.projStore.alloc(),shot={id:'bolt'+slot,slot,kind:'laser',weaponId:'pulse',damage:15,ownerId,faction:ownerId,life:2};
 s.projStore.setPos(slot,...at);s.projStore.setVel(slot,...velocity);s.projectiles.push(shot);return shot;
};

test('a fooled hunter loses the ship and searches for the moving canister',()=>{
 const s=flight(),ship=pirate(s,[0,0,600]);
 s.save.player.velocity=[0,0,-90];
 assert.equal(s.shipTracksPlayer(ship),true);
 assert.equal(deployDecoy(s,1),true);
 run(s,.2);
 assert.equal(followsDecoy(s,ship),true);
 assert.equal(s.shipTracksPlayer(ship),false);
 const first=[...ship.search.anchor];
 run(s,1);
 const d=s.tacticalDevices.decoy;
 assert.deepEqual(ship.search.anchor,d.position);
 assert.ok(Math.hypot(...ship.search.anchor.map((v,i)=>v-first[i]))>80);
 assert.deepEqual(ship.lastResolvedPlayer,d.position);
 assert.ok(s.notes.includes('1 FOOLED'));
 run(s,5.2);
 assert.equal(d.live,false);
 assert.equal(s.tacticalDevices.live,false);
 assert.equal(followsDecoy(s,ship),false);
 assert.ok(ship.playerAwareness<=.3);
});
test('the hunter really flies and shoots at the canister through the ordinary AI',()=>{
 const save=rig(createNewSave(3,{tutorial:false})),at=[40000,9000,40000];
 save.player.dockedAt=null;save.player.position=[...at];
 const s=career(save),p=s.save.player;
 Object.assign(p,{position:[...at],rotation:[0,0,0,1],velocity:[0,0,-90]});s.ships.length=0;
 const ship=s.spawnShip('pirate',[at[0],at[1],at[2]+300],undefined,'Trial',{tier:'novice',temperament:'steady'},{hullId:'speedster',faction:'pirates'});
 // The spawner places arrivals on the entry shell. This one starts in the chase.
 Object.assign(ship,{position:[at[0],at[1],at[2]+300],rotation:[0,0,0,1],velocity:[0,0,-90],jumpPursuit:undefined,mugCapable:false,holdFire:false,
  hostile:true,targetId:'player',playerAwareness:1});
 const from=new Vector3(),course=new Vector3(),bearing=new Vector3();
 const off=at=>bearing.copy(at).sub(from).angleTo(course)*180/Math.PI;
 let shots=0,fooled=0,widest=0;
 const fire=s.fireNpcGun;
 s.fireNpcGun=function(shooter,direction,options){
  const count=this.projectiles.length,energy=shooter.energy,result=fire.call(this,shooter,direction,options);
  if(options?.target===this.tacticalDevices?.decoy&&(this.projectiles.length>count||shooter.energy<energy))shots++;
  return result;
 };
 for(let i=0;i<60*8;i++){
  s.save.world.time+=dt;
  if(i===60){assert.equal(deployDecoy(s,3),true);p.velocity=[-90,0,0];}
  p.position=p.position.map((v,k)=>v+p.velocity[k]*dt);
  s.updateShips(dt);s.updateProjectiles(dt);s.cleanupEntities();
  if(followsDecoy(s,ship)&&s.tacticalDevices.decoy.live){
   fooled++;from.fromArray(ship.position);course.fromArray(ship.velocity);
   // Once the ship has slipped away sideways, the pursuit still follows the canister.
   if(i>200){assert.ok(off(s.tacticalDevices.decoy.point)<12);widest=Math.max(widest,off({x:p.position[0],y:p.position[1],z:p.position[2]}));}
  }
 }
 assert.ok(fooled>120,`fooled for ${fooled} steps`);
 assert.ok(widest>25,`the ship lies ${widest}° off the pursuit`);
 assert.ok(shots>0);
 assert.ok(s.save.world.regulars.facts['used-decoy']>0);
 assert.ok(p.hull>0);
});
test('skill and device tier decide who takes the bait, and capital optics never do',()=>{
 assert.equal(decoyChance('novice',1),1);
 for(const tier of ['veteran','ace'])assert.ok(decoyChance(tier,3)>decoyChance(tier,1));
 assert.ok(decoyChance('ace',3)<decoyChance('veteran',1));
 const s=flight(),aces=Array.from({length:60},(_,i)=>pirate(s,[i*20-600,0,700],'ace'));
 const capital=pirate(s,[0,60,900],'novice',{capitalClass:'corvette'}),neutral=pirate(s,[0,90,900],'novice',{hostile:false});
 deployDecoy(s,1);run(s,.2);
 const taken=aces.filter(ship=>followsDecoy(s,ship)).length;
 assert.ok(taken>18&&taken<42,`${taken}/60`);
 assert.equal(followsDecoy(s,capital),false);assert.equal(followsDecoy(s,neutral),false);
});
test('firing, a clear look at the canister and terrain settle the trick',()=>{
 let s=flight(),ship=pirate(s,[0,0,600]);
 deployDecoy(s,1);run(s,.3);assert.ok(followsDecoy(s,ship));
 s.lastWingFire=s.save.world.time+dt;run(s,.2);
 assert.equal(followsDecoy(s,ship),false);assert.equal(s.shipTracksPlayer(ship),false);
 run(s,1);assert.equal(followsDecoy(s,ship),false);

 s=flight();ship=pirate(s,[0,0,600]);
 deployDecoy(s,1);run(s,.3);
 ship.position=s.tacticalDevices.decoy.point.clone().add(new Vector3(0,60,0)).toArray();
 run(s,.2);assert.equal(followsDecoy(s,ship),false);

 // A hunter behind a rock never receives the return.
 s=flight();ship=pirate(s,[0,0,600]);
 s.obstacles=[{id:'rock',x:0,y:0,z:450,radius:90,collisionRadius:90,losRadius:90}];
 deployDecoy(s,1);run(s,1);assert.equal(followsDecoy(s,ship),false);
});
test('a round in its cone chases the canister, a late press does not save the ship',()=>{
 const target=new Vector3(),decoy=new Vector3(30,10,-60),speed=new Vector3(0,0,-200);
 assert.ok(seekerTakesDecoy(new Vector3(0,0,400),speed,decoy,target));
 assert.equal(seekerTakesDecoy(new Vector3(0,0,140),speed,decoy,target),false);
 assert.equal(seekerTakesDecoy(new Vector3(0,0,400),new Vector3(200,0,0),decoy,target),false);
 for(const id of ['seeker','swarm','torpedo']){
  const s=flight(),shot=round(s,[0,0,400],[0,0,-200],id),flak=round(s,[0,20,400],[0,0,-90],'seeker');
  flak.launcherId='flak';flak.targetId='player';s.advanceFlak=()=>{};
  // The plume lock on the ship's hull must not outlive the track.
  shot.plumeOffset=4;shot.lockAxis=new Vector3(0,0,1);shot.lockVelocity=new Vector3();
  deployDecoy(s,1);run(s,dt*2);
  assert.equal(shot.targetId,undefined);assert.equal(shot.plumeOffset,undefined);assert.equal(flak.targetId,'player');
  const warning={};updateMissileWarning(warning,s.projectiles.filter(p=>p!==flak),s.projStore,s.save.player);
  assert.equal(warning.trackingMissile,false);
 }
 const s=flight();s.save.player.velocity=[0,0,0];
 const shot=round(s,[0,0,500],[0,0,-200]);
 deployDecoy(s,3);
 run(s,7.9,()=>{s.save.player.position[0]-=90*dt;});
 assert.equal(s.save.player.hull+s.save.player.shield,s.playerStats().hull+s.playerStats().shield);
 assert.ok(shot.life<=0||shot.lostTrack);
});
test('hostile guns can shoot the decoy down and its owner cannot',()=>{
 const s=flight();deployDecoy(s,1);
 const d=s.tacticalDevices.decoy;d.motion.set(0,0,0);
 const at=d.point.clone().add(new Vector3(0,0,30)).toArray();
 bolt(s,at,[0,0,-400]);run(s,.3);assert.equal(d.hull,150);
 for(let i=0;i<10;i++){bolt(s,at,[0,0,-400],'pirate');run(s,.2);}
 assert.equal(d.live,false);assert.ok(s.notes.includes('DECOY LOST'));
});

// Pilot at rest: the charge drifts a short way astern and stops.
function laid(launcher=PROX){
 const s=flight();
 assert.equal(dropProximityCharge(s,launcher),true);
 const c=s.tacticalDevices.charges.find(charge=>charge.live);
 return {s,c};
}
function armed(){
 const {s,c}=laid();s.save.player.position=[0,0,-300];run(s,1.5);
 assert.equal(c.armed,true);
 return {s,c};
}
test('a charge sheds the speed of the ship, arms clear of it and expires',()=>{
 const s=flight(),p=s.save.player;p.velocity=[0,0,-120];
 dropProximityCharge(s,PROX);
 const c=s.tacticalDevices.charges[0];
 run(s,.9,()=>{p.position[2]-=2;});assert.equal(c.armed,false);
 run(s,2,()=>{p.position[2]-=2;});
 assert.equal(c.armed,true);assert.ok(c.motion.length()<2);assert.ok(c.point.z>-60);
 run(s,22.2);assert.equal(c.live,false);assert.equal(s.bursts,0);assert.equal(s.tacticalDevices.live,false);
 const parked=laid();run(parked.s,5);
 assert.equal(parked.c.armed,false,'a charge beside its own ship stays safe');
});
test('three live charges are the limit and refusals leave the caller’s ammunition alone',()=>{
 const s=flight();
 for(let i=0;i<CHARGE_LIMIT;i++)assert.equal(dropProximityCharge(s,PROX),true);
 assert.equal(dropProximityCharge(s,PROX),false);assert.equal(s.notes.at(-1),'3 CHARGES OUT');
 clearTacticalDevices(s);assert.equal(dropProximityCharge(s,PROX),true);
 for(const block of [{stationLandingClearanceId:'helix'},{departureClearance:{}},{playerDocking:{}},{autopilot:true}]){
  const other=flight();Object.assign(other,block);assert.equal(dropProximityCharge(other,PROX),false);
 }
 const rock=flight();rock.obstacles=[{id:'wall',x:0,y:0,z:14,radius:8,collisionRadius:8,losRadius:8}];
 assert.equal(dropProximityCharge(rock,PROX),false);assert.equal(rock.notes.at(-1),'DROP BLOCKED');
 const decoy=flight();assert.equal(deployDecoy(decoy,1),true);assert.equal(deployDecoy(decoy,1),false);
});
test('a passing hostile trips the chirp and takes the blast at its closest approach',()=>{
 const {s,c}=armed(),at=c.point.clone(),ship=pirate(s,[at.x+18,at.y,at.z+70],'novice');
 s.arena=undefined;ship.shield=0;ship.hull=ship.maxHull=1000;
 let trippedAt,burstAt;
 run(s,1.2,i=>{
  ship.position[2]-=100*dt;
  if(c.fuse>=0)trippedAt??=i;
  if(s.bursts)burstAt??=ship.position[2]-at.z;
 });
 assert.ok(s.sounds.includes('ward-mine-alert'));assert.ok(trippedAt>0);
 assert.equal(s.bursts,1);assert.ok(Math.abs(burstAt)<14,`${burstAt}`);
 assert.ok(ship.hull<900&&ship.hull>=840,`${ship.hull}`);
 assert.equal(ship.combatThreatId,'player');assert.ok(s.notes.includes('CHARGE HIT'));
 assert.ok(s.save.world.regulars.facts['used-charge']>0);
});
test('allies, neutrals and a surrendered ship neither trip a charge nor take its damage',()=>{
 const {s,c}=armed(),near=c.point.toArray();
 const safe=[{hostile:false},{surrendered:true},{arenaRunWingman:true},{standingDown:true},{mug:{}},{arenaAlly:true}].map(extra=>pirate(s,[near[0]+15,near[1],near[2]],'novice',extra));
 run(s,1);assert.equal(s.bursts,0);
 const before=safe.map(ship=>ship.hull+ship.shield),enemy=pirate(s,[near[0]-20,near[1],near[2]]),health=enemy.hull+enemy.shield;
 run(s,.8);
 assert.equal(s.bursts,1);assert.ok(enemy.hull+enemy.shield<health);
 assert.deepEqual(safe.map(ship=>ship.hull+ship.shield),before);
});
test('rock shields a ship from the blast and the owner takes half',()=>{
 const {s,c}=armed(),[x,y,z]=c.point.toArray(),covered=pirate(s,[x+45,y,z]),health=covered.hull+covered.shield;
 s.obstacles=[{id:'rock',x:x+20,y,z,radius:8,collisionRadius:8,losRadius:8}];
 run(s,1);assert.equal(s.bursts,0);
 let taken=0;s.damagePlayer=amount=>{taken=amount;};
 s.obstacles.push();s.save.player.position=[x,y+20,z];
 bolt(s,[x,y,z+30],[0,0,-400]);run(s,.2);
 assert.equal(s.bursts,1);assert.equal(covered.hull+covered.shield,health);
 assert.ok(taken>40&&taken<=80,`${taken}`);
});
test('the pilot can set off an armed charge, but one still arming only breaks',()=>{
 let {s,c}=armed();const [x,y,z]=c.point.toArray(),ship=pirate(s,[x+60,y,z]),health=ship.hull+ship.shield;
 bolt(s,[x,y,z+30],[0,0,-400]);run(s,.2);
 assert.equal(s.bursts,1);assert.ok(ship.hull+ship.shield<health);
 ({s,c}=laid());run(s,.4);
 bolt(s,c.point.clone().add(new Vector3(0,30,0)).toArray(),[0,-400,0]);run(s,.2);
 assert.equal(c.live,false);assert.equal(s.bursts,0);
 assert.equal(chargeDamage(160,70,0),160);assert.equal(chargeDamage(160,70,70),0);assert.equal(chargeTriggerRadius(70),42);
});
test('a beam reaches a charge, and a ship in front stops it',()=>{
 const beam={id:'beam',kind:'beam',damageFlat:5,range:400};
 const {s,c}=armed(),start=c.point.clone().add(new Vector3(0,0,150));
 const screen=pirate(s,[c.point.x,c.point.y,c.point.z+90]);
 s.fireBeam('player',beam,start,new Vector3(0,0,-1),0);assert.equal(s.bursts,0);
 s.ships=s.ships.filter(ship=>ship!==screen);
 s.fireBeam('player',beam,start,new Vector3(0,0,-1),0);assert.equal(s.bursts,1);
});
test('trained pilots swerve after their reaction time, novices hold course',async()=>{
 const {chargeAvoidance}=await import('../../src/game/tacticalDevices.js');
 for(const [tier,turns] of [['novice',false],['veteran',true],['ace',true]]){
  const {s,c}=armed(),ship=pirate(s,[c.point.x+4,c.point.y,c.point.z+75],tier,{velocity:[0,0,-90],rotation:[0,0,0,1]});
  run(s,.2);
  const desired=new Vector3(0,0,-1);chargeAvoidance(s,ship,desired);
  assert.equal(desired.z,-1,'no reaction yet');
  s.save.world.time+=1;chargeAvoidance(s,ship,desired);
  assert.equal(desired.z>-1,turns,tier);
 }
});
test('live devices keep one pooled state and show the pilot small markers',()=>{
 const s=flight();dropProximityCharge(s,PROX);deployDecoy(s,1);
 const state=s.tacticalDevices,charges=[...state.charges],m=new OrdnanceMarkers();
 s.renderer.camera={position:new Vector3()};s.renderer.projectToScreen=(_,out)=>Object.assign(out,{x:5,y:6});s.markerPointVisible=()=>true;
 assert.equal(m.update(s),2);assert.deepEqual(m.entries.slice(0,2).map(e=>e.kind),['charge arming','decoy']);
 run(s,30);assert.equal(m.update(s),0);
 dropProximityCharge(s,PROX);
 assert.equal(s.tacticalDevices,state);assert.ok(state.charges.every((c,i)=>c===charges[i]));
 updateTacticalDevices(flight(),dt);
 for(const key of ['Decoy away.','DECOY AWAY','{count} FOOLED','CHARGE HIT','3 CHARGES OUT','DOCKING LANE','DROP BLOCKED'])assert.ok(DE_CATALOG[key],key);
});
test('a career checkpoint carries live devices, their state and the pilots who saw through the decoy',()=>{
 const load=from=>{
  const s=flight();s.save.world.time=from.save.world.time;
  s.save.world.tacticalDevices=JSON.parse(JSON.stringify(from.save.world.tacticalDevices));
  restoreTacticalDevices(s);
  return s;
 };
 const s=flight(),near=pirate(s,[0,0,600]),wise=pirate(s,[60,0,600]);
 dropProximityCharge(s,{...PROX,name:'Fitted'});run(s,1.5,()=>{s.save.player.position[2]-=1;});
 dropProximityCharge(s,PROX);deployDecoy(s,2);run(s,.3);
 assert.ok(followsDecoy(s,near));wise.decoyed=undefined;
 checkpointTacticalDevices(s);
 const copy=load(s),was=s.tacticalDevices,now=copy.tacticalDevices;
 assert.equal(copy.save.world.tacticalDevices,undefined);
 assert.deepEqual(now.charges.map(c=>[c.live,c.armed]),[[true,true],[true,false],[false,false]]);
 for(const key of ['age','life','blast','damage','trigger'])assert.equal(now.charges[0][key],was.charges[0][key]);
 assert.deepEqual(now.charges[0].point.toArray(),was.charges[0].point.toArray());
 assert.equal(now.decoy.hull,190);assert.equal(now.decoy.age,was.decoy.age);
 // Restored hunters settle the same question the same way.
 const again=pirate(copy,[0,0,600],'novice',{id:near.id}),still=pirate(copy,[60,0,600],'novice',{id:wise.id});
 run(copy,.3);
 assert.ok(followsDecoy(copy,again));assert.equal(followsDecoy(copy,still),false);
 run(copy,25);assert.equal(now.live,false);
 checkpointTacticalDevices(copy);assert.equal(copy.save.world.tacticalDevices,undefined);

 // A tripped fuse still bursts after loading. Another system or a broken record leaves nothing.
 s.tacticalDevices.charges[0].fuse=.2;checkpointTacticalDevices(s);
 const lit=load(s);run(lit,.6);assert.equal(lit.bursts,1);
 for(const spoil of [w=>w.system='elsewhere',w=>{w.decoy.position=[0,null,0];w.charges=[{age:0,life:5,position:[0,0,0],velocity:[0,0,0]},null];}]){
  spoil(s.save.world.tacticalDevices);
  assert.ok(!load(s).tacticalDevices?.live);checkpointTacticalDevices(s);
 }
 s.save.player.dockedAt='helix';checkpointTacticalDevices(s);assert.equal(s.save.world.tacticalDevices,undefined);
});
test('a decoy launch or a blast gives away a pilot hiding from the survey fleet',()=>{
 let s=flight();s.tutorialFleet={fired:false};
 deployDecoy(s,1);assert.equal(s.tutorialFleet.fired,true);
 ({s}=armed());s.tutorialFleet={fired:false};
 s.tacticalDevices.charges[0].fuse=.45;run(s,.2);
 assert.equal(s.bursts,1);assert.equal(s.tutorialFleet.fired,true);
});
test('the career autosave writes live devices and docking removes them',()=>{
 const save=rig(createNewSave(5,{tutorial:false}));save.player.dockedAt=null;save.player.position=[40000,9000,40000];
 const s=career(save);delete s.persistSave;
 dropProximityCharge(s,PROX);deployDecoy(s,1);
 s.persistSave();
 assert.equal(save.world.tacticalDevices.charges.length,1);assert.ok(save.world.tacticalDevices.decoy);
 s.dockAt('helix');
 assert.equal(s.tacticalDevices.live,false);assert.equal(save.world.tacticalDevices,undefined);
});
