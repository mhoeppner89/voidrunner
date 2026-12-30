import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {EJECTION_CHANCE,CAPTURE_BOUNTY_MULTIPLIER,checkpointEjections,restoreEjections} from '../../src/game/careerEjection.js';
import {hydrateSave} from '../../src/game/save.js';
import {combatTargetEligible} from '../../src/game/combatTargeting.js';
import {launchCargo} from '../../src/game/pickupLaunch.js';
import {makeCareerWreck} from '../../src/game/careerLoot.js';
import {setLanguage} from '../../src/game/i18n.js';
import {PILOT_LINES} from '../../src/game/pilots.js';

function flight(save){
 const s=session();
 setLanguage('en');
 if(save)s.save=hydrateSave(JSON.parse(JSON.stringify(save)));
 Object.assign(s,{arena:null,hyperdriveInterceptIds:new Set(),wreckNodes:[],events:[],blasts:0,
  persistSave:()=>checkpointEjections(s),chatterOpen:()=>false,lineBlocked:()=>false,kickCamera:()=>{}});
 s.ui.pushEvent=line=>s.events.push(line);
 s.renderer.spawnExplosion=()=>{s.blasts++;};
 s.renderer.setTarget=()=>{};
 s.tmpRadarPlayer=s.tmpA;s.tmpRadarPos=s.tmpB;
 if(save)restoreEjections(s);
 return s;
}
function fighter(s,temperament='steady'){
 const h=s.spawnShip('pirate',[0,0,-180],undefined,'Moth',{tier:'veteran',temperament},{placed:true,hullId:'scrapper'});
 return Object.assign(h,{shield:0,aiRng:()=>0,bountyValue:1000});
}
function listen(s){
 delete s.chatterOpen;
 const lines=[];
 s.ui.showPilotLine=(name,line,relation,duration,story,faction,portrait,identity,id,chatter,voice)=>lines.push({name,line,id,voice});
 return lines;
}
test('a timid career pirate that fails the ejection roll calls for help without pleading',()=>{
 const s=flight(),h=fighter(s,'timid'),lines=listen(s);
 h.aiRng=()=>.99;
 s.damageShip(h,h.maxHull*.31,'player');
 s.save.world.time+=31;
 s.damageShip(h,h.maxHull*.5,'player');
 assert.ok(h.hull>0 && h.hull<h.maxHull*.25 && !h.derelict && !s.pickups.length);
 assert.deepEqual(lines.map(l=>l.line),[PILOT_LINES.timid.distress[0],PILOT_LINES.timid.distress[2]]);
});
test('a tracked escape pod waits for range, a recorded take and the ambient channel, then stays quiet across reload',()=>{
 const s=flight(),h=fighter(s,'timid'),lines=listen(s);
 const {voiceId,name}=h, line=PILOT_LINES.timid.plead[1];
 h.radioRng=()=>.99;
 h.proxRng=()=>0;
 const pod=s.ejectPilot(h);
 assert.equal(lines[0].line,PILOT_LINES.timid.ejection[1]);
 s.voice={barkTexts:new Map([[voiceId,new Set([line])]])};
 s.save.player.currentTargetId=pod.id;
 s.save.world.time=12;
 s.updatePickups(1);
 assert.equal(lines.length,1,'the ambient gap outlasts the shared chatter gap');
 s.save.world.time=31;
 s.ui.commsMessage={reserved:true};
 s.updatePickups(.01);
 assert.equal(lines.length,1);
 s.persistSave();
 const r=flight(s.save),heard=listen(r),loaded=r.pickups[0];
 r.voice=s.voice;
 r.save.player.currentTargetId=undefined;
 r.updatePickups(.01);
 assert.deepEqual(heard,[],'passing an untargeted pod');
 r.save.player.currentTargetId=loaded.id;
 r.pickupStore.setVel(loaded.slot,0,0,0);
 r.pickupStore.setPos(loaded.slot,0,0,-351);
 r.updatePickups(.01);
 assert.deepEqual(heard,[],'outside proximity range');
 r.pickupStore.setPos(loaded.slot,0,0,-350);
 r.updatePickups(.01);
 assert.deepEqual(heard,[{name,line,id:pod.id,voice:voiceId}]);
 r.save.world.time+=301;
 r.updatePickups(.01);
 assert.equal(heard.length,1);
 const again=flight(r.save),replayed=listen(again);
 again.voice=s.voice;
 again.save.player.currentTargetId=pod.id;
 again.updatePickups(.01);
 assert.deepEqual(replayed,[]);
});
test('a pod never substitutes an unrecorded plea or another actor or temperament',()=>{
 for(const type of ['timid','steady']){
  const s=flight(),h=fighter(s,type),pod=s.ejectPilot(h),lines=listen(s);
  s.save.player.currentTargetId=pod.id;
  s.updatePickups(.01);
  s.voice={barkTexts:new Map([[h.voiceId,new Set(type==='steady'?PILOT_LINES.timid.plead:PILOT_LINES.timid.ejection)],
      ['other',new Set(PILOT_LINES.timid.plead)]])};
  s.updatePickups(.01);
  assert.deepEqual(lines,[]);
 }
});
test('only a nearly beaten or crippled career fighter rolls by temperament',()=>{
 assert.deepEqual(EJECTION_CHANCE,{timid:.6,flamboyant:.4,steady:.2,aggressive:.01});
 for(const [temperament,rate] of Object.entries(EJECTION_CHANCE)){
  const s=flight(),h=fighter(s,temperament);
  s.damageShip(h,h.maxHull*.7,'player');
  assert.ok(!h.derelict && !h.surrendered);
  h.aiRng=()=>rate;
  s.damageShip(h,h.hull-h.maxHull*.25,'player');
  assert.ok(!h.derelict);
  h.aiRng=()=>rate-.001;
  s.damageShip(h,1,'player');
  assert.ok(h.derelict);
 }
 for(const flag of ['arena','noSurrender','rival','storyRole','crippled']){
  const s=flight(),h=fighter(s);h.crippled=true;
  if(flag==='arena')s.arena={};else h[flag]=true;
  s.damageShip(h,1,'player');
  assert.equal(h.derelict,flag==='crippled');
 }
});
test('an empty hull drifts, cannot attack or draw NPC fire and breaks up only for the player, with normal loot',()=>{
 const s=flight(),h=fighter(s),p=s.save.player;
 h.cargo={water:100};h.velocity=[10,0,0];h.burn={until:100,dps:1e6,tick:0,attackerId:'player'};
 const expected=makeCareerWreck(flight(),structuredClone({name:h.name,position:h.position,velocity:h.velocity,variant:h.variant,
  role:h.role,lootKey:h.lootKey,cargo:h.cargo,combatFit:h.combatFit,equipmentRecords:h.equipmentRecords}));
 const before=p.credits;
 const pod=s.ejectPilot(h);
 assert.equal(s.blasts,0);assert.equal(p.credits-before,1000);assert.equal(p.stats.kills,1);
 assert.ok(!h.pilot && !h.hostile && !h.targetId && !combatTargetEligible(h));
 assert.ok(!s.ships.includes(pod) && !combatTargetEligible(pod));
 assert.ok(s.canTargetShip(h));
 assert.equal(s.pickupLabel(pod),'ESCAPE POD');
 const reputation={...p.reputation},events=s.events.length;
 s.updateShip(h,1,s.tmpShipPlayer);assert.ok(Math.abs(h.velocity[0]-10*Math.exp(-.5))<1e-8);
 for(const id of ['environment','hire-1','patrol'])s.damageShip(h,1e6,id);
 assert.equal(s.blasts,0);
 s.damageShip(h,1,'player');assert.equal(s.events.length,events);
 s.damageShip(h,1e6,'player');s.damageShip(h,1e6,'player');
 assert.equal(s.blasts,1);assert.equal(p.credits-before,1000);assert.equal(p.stats.kills,1);
 assert.deepEqual(p.reputation,reputation);assert.ok(!h.playerDamageTaken);
 assert.deepEqual(s.save.world.combatWrecks[expected.id].contents,expected.contents);
 assert.equal(pod.life,60);
 s.cleanupEntities();assert.ok(!s.ships.includes(h));
});
test('pod contact and tractor collection pay a single bonus across saves, even with a full hold',()=>{
 assert.equal(CAPTURE_BOUNTY_MULTIPLIER,1.2);
 for(const range of [0,300]){
  const s=flight(),h=fighter(s),before=s.save.player.credits;
  const pod=s.ejectPilot(h);
  s.updatePickups(.5);s.persistSave();
  const r=flight(s.save),loaded=r.pickups[0];
  assert.equal(loaded.life,pod.life);assert.equal(r.ships.length,1);
  r.save.player.cargo.ore=10000;r.playerStats=()=>({lootRange:range});
  r.updatePickups(.49);r.collectPickup(loaded);
  assert.equal(r.save.player.credits-before,1000);
  assert.ok(loaded.life>0);
  if(!range)r.save.player.position=r.pickupStore.getPos(loaded.slot,r.tmpP0).toArray();
  r.updatePickups(.01);assert.equal(loaded.life,0);r.collectPickup(loaded);
  assert.equal(r.save.player.credits-before,1200);
  assert.match(r.events.at(-1),/Bonus 200/);
  assert.equal(r.save.world.surrenderedTo.Moth,'captured');
  const again=flight(r.save);assert.equal(again.pickups.length,0);
  assert.equal(again.ships.length,1);assert.equal(again.save.player.credits-before,1200);
 }
});
test('an expired veteran pod can return as a rival after hull loss and reload',()=>{
 const s=flight(),h=fighter(s);s.ejectPilot(h);s.damageShip(h,1e6,'player');
 const r=flight(s.save);
 r.updatePickups(59);assert.ok(!r.save.world.rival);
 r.updatePickups(1);assert.equal(r.save.world.rival.callsign,'Moth');
 assert.equal(r.save.world.rival.lastKind,'fled');assert.equal(r.save.world.surrenderedTo.Moth,undefined);
});
test('uncredited ejection and wreck retirement never pay the player',()=>{
 for(const range of [false,true]){
  const s=flight(),h=fighter(s),before=s.save.player.credits;
  s.ejectPilot(h,'patrol');
  assert.equal(s.save.player.credits,before);assert.equal(s.save.player.stats.kills,0);
  h.velocity.fill(0);if(range)h.position[0]=3001;
  else{
   // Ten minutes are up, but nothing vanishes in front of the pilot.
   h.derelictAge=600;
   s.updateShip(h,.01,s.tmpShipPlayer);assert.ok(h.hull>0);
   s.save.player.rotation=[0,1,0,0];
  }
  s.updateShip(h,.01,s.tmpShipPlayer);assert.ok(h.hull<0);assert.equal(s.blasts,0);
 }
});
test('traders and miners announce each concession and can plead once more on approach',()=>{
 for(const role of ['trader','miner'])for(const action of ['flee','eject','pay']){
  const s=flight(),h=s.spawnShip(role,[0,0,-100],undefined,'Orion',{temperament:'timid'}),lines=listen(s);
  h.playerAwareness=1;
  s.surrenderShip(h,{action});
  assert.ok(PILOT_LINES.timid.surrender[action].includes(lines[0].line));
  for(const time of [10,50]){
   s.save.world.time=time;
   s.maybeProximityLine(h,s.tmpA.fromArray(h.position),s.tmpB.fromArray(s.save.player.position));
  }
  assert.equal(lines.length,2);
  assert.ok(PILOT_LINES.timid.plead.includes(lines[1].line));
 }
});
test('civilian concessions announce the actual goods and payment and leave the pilot flying',()=>{
 for(const action of ['flee','eject','pay']){
  const s=flight(),h=s.spawnShip('trader',[0,0,-50],undefined,'Orion');
  h.cargo={water:4};h.bountyValue=1000;
  s.surrenderShip(h,{action});
  assert.ok(h.fleeing && !h.poweredDown);
  assert.match(s.events.at(-1),{flee:/Orion flees/,eject:/Orion dumps cargo: 2 × Water/i,pay:/Orion pays 600/}[action]);
  if(action!=='flee')assert.equal(s.pickups[0].source,'jettison');
  h.shield=0;h.crippled=true;h.aiRng=()=>0;
  s.damageShip(h,1,'player');assert.ok(h.fleeing && !h.poweredDown);
  s.damageShip(h,h.hull*.8,'player');assert.ok(h.derelict);
 }
});

test('pod leaves the rolled cockpit under thrust and a checkpoint continues the same burn',()=>{
 const s=flight(),h=fighter(s);
 h.rotation=[0,0,Math.SQRT1_2,Math.SQRT1_2];
 h.velocity=[0,12,0];
 let blasts=0,cracks=0;
 s.renderer.jettisonCanopy=()=>blasts++;
 s.playWorldSound=id=>{if(id==='eject')cracks++;};
 const pod=s.ejectPilot(h), start=s.pickupStore.getPos(pod.slot,s.tmpP0);
 assert.ok(start.x<0 && -start.x<=s.npcHullExtents(h)[1]+.01 && start.z<h.position[2]);
 assert.deepEqual(s.pickupStore.getVel(pod.slot,s.tmpP4).toArray(),[-9,12,0]);
 assert.equal(blasts,1);assert.equal(cracks,1);
 for(let i=0;i<27;i++)s.updatePickups(1/60);
 assert.ok(Math.abs(s.pickupStore.vel[0]+46)<.001);
 s.persistSave();
 const r=flight(s.save);
 assert.equal(r.pickups[0].launch.age,pod.launch.age);
 for(let i=27;i<60;i++){s.updatePickups(1/60);r.updatePickups(1/60);}
 assert.deepEqual(r.pickupStore.pos,s.pickupStore.pos);
 assert.deepEqual(r.pickupStore.vel,s.pickupStore.vel);
 assert.ok(Math.abs(r.pickupStore.vel[0]+16)<.001);
 r.updatePickups(2);
 assert.ok(Math.abs(r.pickupStore.vel[0])<2);
});
test('a queued canister follows the hatch, survives a checkpoint and vents only on release',()=>{
 const s=flight(),h=s.spawnShip('trader',[0,0,-200],undefined,'Orion');
 h.rotation=[0,0,0,1];h.velocity=[10,0,0];
 const first=launchCargo(s,h,'water',2),next=launchCargo(s,h,'ore',3,1);
 assert.equal(first.launch.age,0);assert.ok(next.launch.age<0);
 h.position[0]+=1;
 s.updatePickups(.1);s.collectPickup(next);
 assert.equal(next.amount,3);
 assert.equal(s.pickupStore.getPos(next.slot,s.tmpP0).x,h.position[0]);
 s.persistSave();
 const r=flight(s.save);let vents=0;r.renderer.ventCargo=()=>vents++;
 assert.equal(r.pickups.length,2);
 for(let i=0;i<5;i++)r.updatePickups(1/60);
 assert.equal(vents,0);
 r.updatePickups(1/60);
 assert.equal(vents,1);assert.equal(r.pickups[1].launch.age,0);
 r.persistSave();const again=flight(r.save);
 again.renderer.ventCargo=()=>vents++;
 again.updatePickups(1/60);
 assert.equal(vents,1);
 assert.deepEqual(again.pickups.map(p=>p.amount),[2,3]);
});
test('a moving wreck carries its manifest through the blast and only exposes it beyond the hull',()=>{
 const s=flight(),h=fighter(s);
 h.cargo={water:100};h.equipmentRecords=[];h.velocity=[35,0,0];
 s.destroyShip(h,'player');
 const w=Object.values(s.save.world.combatWrecks)[0];
 assert.deepEqual(w.position,h.position);
 const speed=Math.hypot(...w.velocity);
 assert.ok(speed>8 && w.blast.clearAt>0);
 const save=hydrateSave(JSON.parse(JSON.stringify(s.save)));
 assert.deepEqual(save.world.combatWrecks[w.id].velocity,w.velocity);
 s.playerStats=()=>({lootRange:300});
 const initial=s.save.player.cargo.water??0;
 s.updatePickups(w.blast.clearAt*.9);
 assert.equal(s.save.player.cargo.water??0,initial);
 s.updatePickups(w.blast.clearAt*.11);
 assert.ok(s.save.player.cargo.water>initial);
});
