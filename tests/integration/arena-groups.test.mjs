import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three.module.min.js';
import {t} from '../../src/game/i18n.js';
import {career} from '../helpers/crew.mjs';
import {fixture} from '../helpers/session.mjs';
import {newArenaRun,RUN_WAVES,readArenaRun,writeArenaRun} from '../../src/game/arenaRun.js';
import {CAPITAL_HULLS} from '../../src/game/capitalHulls.js';
import {tickBattle} from '../../src/game/arenaBattle.js';
import {CAPITAL_BLAST_HOLD} from '../../src/game/game.js';

function stage(level,hard=false) {
 const store=new Map();
 globalThis.window={localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}};
 const s=fixture(),save=s.save=newArenaRun(hard,718),run=save.arenaRun;
 Object.assign(run,{wave:level-1,rewardChosen:true,hullChosen:true,openingPicks:2,decisions:{[level-1]:true}});
 save.player.outfitting.loadouts[save.player.shipId].guns[0]='pulse-cannon';
 s.arena={run:true};s.ui={pushEvent(){},hideArena(){},hidePause(){},showHud(){},showArenaRun(){},logCommsLine(name,line){s.log.push(line);},showPilotLine(name,line){s.radio.push(line);}};
 s.audio={setStationMode(){}};s.log=[];s.radio=[];s.jumps=[];
 Object.assign(s.renderer,{spawnExplosion(){},spawnImpact(){}});s.audio.playAtDirection=()=>{};s.audio.play=()=>{};
 s.hyperdriveInterceptIds=new Set();s.tmpAudioLocal=new THREE.Vector3();s.tmpAudioOrientation=new THREE.Quaternion();
 s.renderer.spawnHyperdriveStreak=(...args)=>s.jumps.push(args);
 s.updateActiveInstance=()=>{};s.tmpEntryDirection=new THREE.Vector3();
 s.clearTransientSpace=()=>{s.ships=[];};s.selectTarget=(_,id)=>save.player.currentTargetId=id;
 s.startRunWave();s.tickArenaRun(3);return s;
}
function advance(s,dt){s.save.world.time+=dt;s.tickArenaRun(dt);}
const opponents=s=>s.ships.filter(x=>x.arenaRunEnemy&&x.hull>0);

function reachPrimary(s) {
 for(let i=0;i<300&&!s.runBattle.target;i++){
  for(const ship of opponents(s))ship.hull=0;
  advance(s,1);
 }
 assert.ok(s.runBattle.target);
 return s;
}
test('Freight lane opens with four, sends four more into one survivor and closes with three',()=>{
 const groups=RUN_WAVES[5].groups;
 assert.deepEqual(groups.map(g=>g.limit),[4,5,4]);
 assert.deepEqual(groups.map(g=>g.enemies.map(e=>[e.hullId,e.tier,e.missiles??0])),[
  [['mule','novice',0],['speedster','veteran',1],['speedster','novice',0],['jackal','veteran',0]],
  [['torsas','veteran',1],['speedster','veteran',0],['speedster','novice',0],['jackal','veteran',0]],
  [['mule','veteran',0],['torsas','veteran',1],['speedster','veteran',1]],
 ]);

 const s=stage(6),cards=[];s.ui.showRangeCue=(...args)=>cards.push(args);
 s.nextChatterAt=999;assert.equal(opponents(s).length,4);
 advance(s,1);assert.equal(s.runBattle.warning,undefined);
 opponents(s).slice(1).forEach(ship=>ship.hull=0);advance(s,9);assert.ok(s.runBattle.warning);
 assert.deepEqual(cards,[[t('WAVE {wave}/{total}',{wave:2,total:3}),t('INBOUND {seconds} S',{seconds:5})]]);assert.deepEqual(s.radio,[]);assert.ok(s.log.includes(s.runBattle.warning.line));
 assert.equal(s.nextChatterAt,999);s.nextChatterAt=0;assert.equal(s.chatterOpen(),true);const point=s.runBattle.warning.entry.position;
 advance(s,4.99);assert.equal(s.runBattle.group,1);
 advance(s,.02);assert.equal(s.runBattle.group,2);assert.equal(opponents(s).length,5);
 assert.deepEqual(opponents(s)[1].position,point);assert.equal(cards.length,1);
});
test('Claim jumpers doubles the Hestias and admits all five final fighters together',()=>{
 const s=stage(7),b=s.runBattle;
 assert.deepEqual(b.groups.map(g=>g.enemies.map(e=>[e.hullId,e.tier,e.missiles??0])),[
  [['prospector','veteran',0],['wayfarer','novice',0],['wayfarer','novice',0]],
  [['prospector','novice',0],['torsas','veteran',1],['maul','veteran',1]],
  [['prospector','veteran',0],...Array(4).fill(['wayfarer','veteran',0])],
 ]);
 assert.equal(opponents(s).length,3);
 opponents(s).slice(1).forEach(ship=>ship.hull=0);advance(s,10);advance(s,5);
 assert.equal(b.group,2);assert.equal(opponents(s).length,4);
 opponents(s).slice(1).forEach(ship=>ship.hull=0);advance(s,10);assert.ok(!b.warning);
 opponents(s)[0].hull=0;advance(s,1);advance(s,5);
 assert.equal(b.group,3);assert.equal(opponents(s).length,5);
});
test('Convoy admits the Njord with one survivor and the final group 40 seconds later with all escorts alive',()=>{
 const s=stage(8),b=s.runBattle;
 assert.deepEqual(b.groups.map(g=>g.enemies.map(e=>[e.hullId,e.tier,e.missiles??0])),[
  [['prospector','veteran',0],['torsas','veteran',0],['mule','veteran',0],['longshot','veteran',0]],
  [['drover','novice',0],['wayfarer','veteran',0],['wayfarer','veteran',0],['speedster','veteran',0]],
  [['torsas','veteran',0],['wayfarer','novice',0],['wayfarer','novice',0]],
 ]);
 const [first,...rest]=opponents(s);rest.forEach(ship=>ship.hull=0);advance(s,10);advance(s,5);
 assert.equal(b.group,2);assert.equal(opponents(s).length,5);assert.ok(!first.arenaGuard);
 first.hull=0;advance(s,34.99);assert.ok(!b.warning);advance(s,.01);assert.ok(b.warning);
 advance(s,5);assert.equal(b.lastArrival-b.primaryAt,40);assert.equal(b.group,3);
 assert.equal(opponents(s).length,7);
 assert.deepEqual(opponents(s).filter(ship=>ship.arenaGuard===b.target).map(ship=>ship.hullId),['wayfarer','wayfarer','speedster']);
});
for(const level of [8,9]){
 test('level '+level+' guards hold the flanks, answer hits and return inside the leash',()=>{
  const s=reachPrimary(stage(level)),leader=s.runBattle.target,guards=opponents(s).filter(ship=>ship!==leader);
  assert.equal(guards.length,3);
  assert.ok(guards.every(ship=>ship.arenaGuard===leader));
  s.tmpShipPos=new THREE.Vector3();s.pilotLineHistory=new Map();
  const gap=ship=>new THREE.Vector3(...ship.position).distanceTo(new THREE.Vector3(...leader.position));
  const fly=()=>{
   const p=new THREE.Vector3(...s.save.player.position);
   if(level===8)s.updateShip(leader,1/60,p);
   for(const guard of guards)s.updateShip(guard,1/60,p);
   advance(s,1/60);
  };
  distanceFromBoss(s,4000);
  for(let i=0;i<60*15;i++){
   fly();
   for(const guard of guards)assert.ok(!guard.targetId&&gap(guard)<500);
  }
  if(level===8)assert.ok(Math.abs(s.runBattle.remaining-135)<.01);
  distanceFromBoss(s,901);advance(s,.1);assert.ok(guards.every(ship=>!ship.targetId));
  s.damageShip(leader,5,'player');advance(s,.1);
  assert.ok(guards.every(ship=>ship.targetId==='player'));
  advance(s,3);assert.ok(guards.every(ship=>!ship.targetId));
  distanceFromBoss(s,899);advance(s,.1);assert.ok(guards.every(ship=>ship.targetId==='player'));
  const [guard]=guards;
  guard.position=[leader.position[0]+1201,...leader.position.slice(1)];
  advance(s,.01);assert.ok(!guard.targetId);
  for(let i=0;i<60*35&&gap(guard)>500;i++){
   distanceFromBoss(s,850);
   assert.ok(!guard.targetId);
   s.updateShip(guard,1/60,new THREE.Vector3(...s.save.player.position));advance(s,1/60);
  }
  assert.ok(gap(guard)<=500);assert.equal(guard.targetId,'player');
 });
}
test('the veteran Lokis fight freely after Brigid is gone',()=>{
 for(const jumped of [false,true]){
  const s=reachPrimary(stage(9)),leader=s.runBattle.target,escort=opponents(s).find(ship=>ship!==leader);
  assert.equal(escort.hullId,'speedster');assert.equal(escort.pilot.tier,'veteran');
  distanceFromBoss(s,3000);advance(s,.1);assert.ok(!escort.targetId);
  if(jumped)leader.arenaJumped=true;
  else leader.hull=0;
  advance(s,.1);assert.ok(!escort.arenaGuard);assert.equal(escort.targetId,'player');
 }
});
function distanceFromBoss(s,distance){
 const [x,y,z]=s.runBattle.target.position;
 s.save.player.position=[x+distance,y,z];
}
const hunters=s=>opponents(s).filter(ship=>ship.arenaHunter);
for(const [level,range,tier] of [[4,1450,'novice'],[5,800,'veteran']]){
 test('level '+level+' warns after ten seconds outside reach, cancels on return and sends one unscored pair',()=>{
  const s=reachPrimary(stage(level)),b=s.runBattle,run=s.save.arenaRun,cards=[];
  s.ui.showRangeCue=(...args)=>cards.push(args);
  for(const ship of opponents(s))if(ship!==b.target)ship.hull=0;
  distanceFromBoss(s,range);advance(s,12);assert.ok(!b.hunterWarning);
  distanceFromBoss(s,range+1);advance(s,9.99);assert.ok(!b.hunterWarning);
  advance(s,.01);assert.ok(b.hunterWarning);assert.ok(!b.warning);
  assert.deepEqual(cards,[[t('CONTACTS'),t('Hunters inbound.')]]);
  advance(s,4.99);assert.equal(hunters(s).length,0);
  distanceFromBoss(s,range);advance(s,.01);assert.ok(!b.hunterWarning);
  assert.equal(hunters(s).length,0);
  distanceFromBoss(s,range+1);advance(s,10);
  const point=b.hunterWarning.entry.position;
  advance(s,5);const pair=hunters(s);
  assert.deepEqual(pair.map(h=>[h.hullId,h.pilot.tier]),[['scrapper',tier],['scrapper',tier]]);
  assert.deepEqual(pair[0].position,point);assert.equal(b.group,b.groups.length);
  const {credits,reputation}=s.save.player,standing=reputation.concord;
  s.damageShip(pair[0],10,'player');s.damageShip(pair[0],1e6,'player');
  assert.equal(run.dealtWorth,0);assert.equal(s.save.player.credits,credits);assert.equal(reputation.concord,standing);
  advance(s,30);assert.ok(!b.hunterWarning);assert.equal(hunters(s).length,1);
  pair[1].hull=0;advance(s,9.99);assert.ok(!b.hunterWarning);
  advance(s,.01);assert.ok(b.hunterWarning);advance(s,5);assert.equal(hunters(s).length,2);
  b.target.hull=0;advance(s,1);assert.equal(b.outcome,'success');
  assert.ok(hunters(s).every(ship=>ship.holdFire&&ship.arenaExit));
  advance(s,10);assert.equal(hunters(s).length,0);
 });
 test('level '+level+' waits for the authored escorts and uses the longest surviving mount',()=>{
  const s=reachPrimary(stage(level)),b=s.runBattle,boss=b.target;
  const disable=kind=>{for(const m of CAPITAL_HULLS[boss.variant].mounts)if(m.kind===kind)boss.capitalMountHull[m.index]=0;};
  distanceFromBoss(s,range+1);advance(s,16);assert.ok(!b.hunterWarning);
  for(const ship of opponents(s))if(ship!==boss)ship.hull=0;
  advance(s,.1);assert.ok(b.hunterWarning);
  distanceFromBoss(s,range);advance(s,1);assert.ok(!b.hunterWarning);
  if(level===4){
   disable('dish');distanceFromBoss(s,850);advance(s,10);assert.ok(!b.hunterWarning);
   distanceFromBoss(s,851);advance(s,10);assert.ok(b.hunterWarning);
  }
  disable(level===4?'rack':'broadside');
  distanceFromBoss(s,650);advance(s,10);assert.ok(!b.hunterWarning);
  distanceFromBoss(s,651);advance(s,10);assert.ok(b.hunterWarning);
  boss.hull=0;advance(s,1);assert.ok(!b.hunterWarning);advance(s,5);assert.equal(hunters(s).length,0);
 });
}
test('career Red Njord never calls Arena hunters',async()=>{
 const s=career();await s.launch();
 const p=s.save.player,boss=s.spawnCorvette('ironjaw',[p.position[0]+2000,...p.position.slice(1)]);
 boss.hostile=true;boss.targetId='player';
 for(let i=0;i<16*60;i++)s.updateSimulation(1/60,{});
 assert.ok(boss.hull>0);assert.ok(!s.runBattle);assert.ok(!s.ships.some(ship=>ship.arenaHunter));
});
test('Act I timer warns after 40 s. The next pair waits until both fighters fit',()=>{
 // Use a pair from the opening screen to exercise the capacity and timer independently.
 const pair=s=>{s.runBattle.groups[1].enemies=s.runBattle.groups[0].enemies.map(e=>({...e}));return s;};
 const s=pair(stage(5));advance(s,45);assert.equal(s.runBattle.group,1);
 assert.equal(s.runBattle.warning,undefined,'two alive plus two incoming exceeds three');
 opponents(s)[1].hull=0;advance(s,1);advance(s,5);assert.equal(s.runBattle.group,2);
 const v=pair(stage(5));v.runBattle.groups[1].enemies.pop();
 advance(v,39.99);assert.equal(v.runBattle.warning,undefined);
 advance(v,.02);assert.ok(v.runBattle.warning);advance(v,5);assert.equal(v.runBattle.group,2);
 const duel=stage(3);duel.runBattle.group=duel.runBattle.groups.length-1;
 advance(duel,60);assert.equal(duel.runBattle.warning,undefined);
 opponents(duel).forEach(ship=>ship.hull=0);advance(duel,1);advance(duel,5);
 assert.deepEqual(opponents(duel).map(ship=>ship.hullId),['demon']);
});
test('a later act sends a fitting solo reinforcement after 60 seconds with two survivors',()=>{
 const s=stage(7);s.runBattle.groups[2].enemies=s.runBattle.groups[2].enemies.slice(0,1);opponents(s).slice(1).forEach(ship=>ship.hull=0);advance(s,10);advance(s,5);
 assert.equal(s.runBattle.group,2);
 opponents(s).slice(2).forEach(ship=>ship.hull=0);assert.equal(opponents(s).length,2);
 advance(s,54.99);assert.equal(s.runBattle.warning,null);
 advance(s,.01);assert.ok(s.runBattle.warning);
 advance(s,5);assert.equal(s.runBattle.group,3);assert.equal(opponents(s).length,3);
});
test('Act V hull trigger and 60-second fallback both wait for free ace slots',()=>{
 for(const damaged of [false,true]){
  const s=stage(25,true),b=s.runBattle;
  b.target.hull=b.target.maxHull*(damaged?.5:1);
  advance(s,damaged?1:60);assert.equal(b.warning,undefined);
  for(const ship of opponents(s))if(ship!==b.target)ship.hull=0;
  advance(s,10);assert.ok(b.warning);advance(s,5);assert.equal(b.group,2);
  assert.equal(opponents(s).filter(x=>!x.capitalClass&&x.pilot.tier==='ace').length,2);
 }
});
test('intercept ends on hull or both engines; retreat jumps leave the pilot alive and the objective in the log',()=>{
 for(const engines of [false,true]){
  const s=reachPrimary(stage(8)),b=s.runBattle,target=b.target;
  if(engines)for(const m of CAPITAL_HULLS.drover.engines)target.capitalMountHull[m.index]=0;
  else target.hull=0;
  advance(s,1);assert.equal(b.outcome,'success');
  assert.ok(opponents(s).every(x=>x.arenaExit&&x.holdFire&&!x.surrendered));
  advance(s,9);assert.equal(opponents(s).length,0);if(engines)assert.ok(target.hull>0&&!target.arenaJumped);assert.ok(s.jumps.length>=2);assert.ok(s.log.length>=2);
  advance(s,2);assert.equal(s.save.arenaRun.wave,8);assert.equal(s.save.arenaRun.rewardChosen,false);
 }
});
test('transport escape skips equipment, preserves the level-nine hire, and checkpoints at that decision',()=>{
 const s=reachPrimary(stage(8)),b=s.runBattle,r=s.save.arenaRun;
 b.target.position=[...b.target.arenaJumpPoint];advance(s,1);assert.equal(b.outcome,'failed');
 assert.equal(b.target.arenaJumped,true);advance(s,9);advance(s,2);
 assert.equal(r.cleared,8);assert.equal(r.phase,'prepare');assert.equal(r.rewardChosen,true);assert.equal(r.hullChosen,false);
 assert.equal(r.offers.length,0);s.arenaRunAction('wingman',r.wingmanOffers[0].id);assert.equal(r.offers.length,0);
 assert.equal(readArenaRun().arenaRun.rewardChosen,true);
});
test('escort broadcasts each threshold and wins only when the living Drover jumps',()=>{
 const s=stage(13),b=s.runBattle,d=b.target;
 const at=seconds=>{d.position=[d.arenaJumpPoint[0]+seconds*d.arenaCruise,...d.arenaJumpPoint.slice(1)];advance(s,1);};
 assert.equal(d.hostile,false);assert.ok(d.velocity.some(Boolean));
 for(const time of [60,30,10])at(time);assert.equal(s.log.length,4);
 at(0);assert.equal(b.outcome,'success');assert.equal(d.arenaJumped,true);
 const fail=stage(13);
 fail.runBattle.target.hull=0;advance(fail,1);assert.equal(fail.runBattle.outcome,'failed');
});
test('Arena carriers fill their own hangars once and replace only losses from intact bays',()=>{
 for(const [level,id,count] of [[10,'rookery',4],[15,'skidbladnir',6]]){
  const s=reachPrimary(stage(level));
  const wave=RUN_WAVES[level-1],b=s.runBattle,carrier=b.target,mounts=CAPITAL_HULLS[id].mounts;
  assert.equal(carrier.variant,id);assert.equal(wave.launch.bays.length,count);
  const step=duration=>{for(let i=0;i<Math.round(duration*10);i++)advance(s,.1);};
  const alive=()=>opponents(s).filter(x=>x.arenaLaunched);
  for(let i=0;i<24;i++){
   step(1);
   for(const fighter of alive())fighter.position[1]+=100;
  }
  assert.equal(alive().length,count);
  assert.equal(new Set(alive().map(f=>f.launchBay)).size,count);
  const calls=()=>s.log.filter(line=>line===t('Carrier fighter inbound.')).length;
  assert.equal(calls(),1,'one call covers the initial wing');
  const original=alive().map(f=>f.id);
  step(60);assert.deepEqual(alive().map(f=>f.id),original);
  const [disabled,loss]=alive();
  const mount=mounts.find(m=>m.node===disabled.launchBay);
  carrier.capitalMountHull[mount.index]=0;
  const mast=mounts.find(m=>m.kind==='mast');if(mast)carrier.capitalMountHull[mast.index]=0;
  assert.equal(alive().length,count,'disabling a bay leaves its deployed fighter aloft');
  disabled.hull=0;loss.hull=0;
  step(.1); // The scripted loss is observed on the next fixed step.
  step(39.9);assert.equal(alive().length,count-2);
  step(.1);assert.equal(alive().length,count-1);
  assert.ok(alive().some(f=>f.launchBay===loss.launchBay&&f.id!==loss.id));
  assert.equal(calls(),2,'a replacement after 90 flight seconds gets another call');
  assert.ok(!alive().some(f=>f.launchBay===disabled.launchBay));
  step(60);assert.equal(alive().length,count-1);
 }
});
test('destroy objectives resolve on the primary; the carrier also requires all launched fighters',()=>{
 const s=reachPrimary(stage(10)),b=s.runBattle;
 for(let i=0;i<24;i++)advance(s,1);
 const launched=opponents(s).filter(x=>x.arenaLaunched);
 assert.equal(launched.length,4);b.target.hull=0;advance(s,1);assert.equal(b.outcome,null);
 launched.forEach(x=>x.hull=0);advance(s,1);assert.equal(b.outcome,'success');
 for(const level of [5,10,25]){
  const s=stage(level);s.loseArenaRun();assert.equal(s.save.arenaRun.phase,'lost');
  const complete=reachPrimary(stage(level));complete.runBattle.target.hull=0;advance(complete,1);assert.equal(complete.runBattle.outcome,'success');
 }
});
test('a destroyed big ship keeps the level running until its explosion has played out',()=>{
 const s=reachPrimary(stage(4)),b=s.runBattle,run=s.save.arenaRun;
 assert.equal(b.target.variant,'barge');
 for(const ship of opponents(s))if(ship!==b.target)ship.hull=0;
 b.target.shield=0;s.damageShip(b.target,1e6,'player',b.target.position);
 const killed=s.save.world.time;assert.ok(s.capitalBlastUntil>=killed+CAPITAL_BLAST_HOLD.corvette);
 const before=run.cleared;
 for(let t=0;t<CAPITAL_BLAST_HOLD.corvette-.5;t+=.5){advance(s,.5);assert.equal(run.cleared,before,'still watching at '+t);}
 advance(s,1);advance(s,.5);assert.equal(run.cleared,4);
});
test('old level-start combat checkpoints restore the same level with a fresh opening group',()=>{
 const s=reachPrimary(stage(4)),run=s.save.arenaRun;
 for(const ship of opponents(s))if(ship!==s.runBattle.target)ship.hull=0;
 distanceFromBoss(s,1500);advance(s,10);assert.ok(s.runBattle.hunterWarning);
 run.nextEnemy=3;run.entry=[40,8,0];run.warned=2;
 assert.ok(writeArenaRun(s.save));s.save=readArenaRun();s.setupRun();
 assert.equal(s.save.arenaRun.wave,3);assert.equal(s.save.arenaRun.phase,'prepare');
 s.startRunWave();s.tickArenaRun(3);assert.equal(s.runBattle.group,1);
 assert.equal(s.runBattle.target,undefined);assert.ok(!s.runBattle.hunterWarning);
 assert.equal(opponents(s).length,RUN_WAVES[3].groups[0].enemies.length);
});

test('an undisturbed Thor holds a real torpedo lock on the escort objective',()=>{
 const s=stage(13),d=s.runBattle.target,bomber=s.ships.find(x=>x.arenaObjectiveAttacker);
 const dir=new THREE.Vector3(...d.velocity).normalize();
 bomber.position=new THREE.Vector3(...d.position).addScaledVector(dir,-410).toArray();
 bomber.rotation=[...d.rotation];bomber.velocity=[...d.velocity];s.pilotLineHistory=new Map();
 const rounds=bomber.combatFit.racks.reduce((sum,r)=>sum+r.missiles,0);
 for(let i=0;i<420&&!s.projectiles.some(p=>p.launcherId==='torpedo');i++){
  s.save.world.time+=1/60;s.flyRunBombingPass(bomber,1/60);
 }
 const torpedo=s.projectiles.find(p=>p.launcherId==='torpedo');
 assert.equal(torpedo?.ownerId,bomber.id);assert.equal(torpedo.targetId,d.id);
 assert.equal(bomber.combatFit.racks.reduce((sum,r)=>sum+r.missiles,0),rounds-1);
});

test('fleet allies stage their own paints, take losses and share neither orders nor damage score',()=>{
 assert.deepEqual(RUN_WAVES.flatMap((w,i)=>w.allies?[i+1]:[]),[14,20,25]);
 for(const [level,count,reserve,faction,flights] of [
  [14,4,3,'independents',[8,4,4]],
  [20,4,4,'alliance',[8,6,6]],
  [25,5,4,'alliance',[10,5,5]],
 ]){
  const s=stage(level),battle=s.runBattle,run=s.save.arenaRun,prepared=s.preloadRunWaveModels();
  assert.equal(battle.limit,10);
  assert.deepEqual(battle.groups.map(g=>g.enemies.filter(e=>!e.capital).length),flights);
  const ships=s.ships.filter(h=>h.arenaAlly);
  assert.equal(ships.length,count);
  assert.equal(RUN_WAVES[level-1].allies[1].length,reserve);
  for(const spec of RUN_WAVES[level-1].allies.flat())
   assert.ok(prepared.some(h=>h.hullId===spec.hullId && h.faction===faction));
  assert.ok(ships.every(h=>h.faction===faction && !h.arenaRunWingman && !h.hostile && h.noSurrender));
  const foe=opponents(s).find(h=>!h.capitalClass),ally=ships[0],before=run.dealt;
  assert.equal(s.shipRelation(ally),'ally');
  s.damageShip(foe,10,ally.id);
  s.damageShip(ally,10,'player');
  assert.equal(run.dealt,before);
  s.damageShip(ally,1e6,foe.id);
  assert.ok(ally.hull<=0);
  assert.equal(run.dealt,before);
  for(const ship of ships.slice(1,Math.ceil(count/2)))ship.hull=0;
  advance(s,1);advance(s,5);
  assert.equal(battle.fleet.friends.index,2);
  assert.ok(s.ships.filter(h=>h.hull>0).length<=19);
 }
});
