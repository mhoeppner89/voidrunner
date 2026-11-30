import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {countermeasureTrial} from '../helpers/missile-flight.mjs';
import {updateCountermeasures,FlareSalvo} from '../../src/game/countermeasures.js';
import {OrdnanceMarkers} from '../../src/game/ordnanceMarkers.js';
import {updateMissileWarning} from '../../src/game/weaponFlight.js';
import {seededRandom} from '../../src/game/random.js';
import {equipmentAction,createEquipmentRecord} from '../../src/game/equipmentInventory.js';
import {OUTFIT_ITEMS,itemAvailable} from '../../src/game/outfitting.js';
import {hydrateSave} from '../../src/game/save.js';
import {getEffectiveShipStats} from '../../src/game/shipStats.js';
import {DE_CATALOG} from '../../src/game/i18n-de.js';
import {newArenaRun,runOffers,writeArenaRun,readArenaRun,chooseRunReward} from '../../src/game/arenaRun.js';

function flight(tier=1){
 const s=session(),p=s.save.player,item=createEquipmentRecord('countermeasures',{tier});
 p.outfitting.loadouts[p.shipId].utility[0]=item.id;
 const stats=s.playerStats();s.playerStats=()=>stats;
 s.flareSalvo=new FlareSalvo();s.sounds=[];s.audio.playCockpit=id=>s.sounds.push(id);
 return s;
}
function round(s,range,launcherId='seeker',kind='missile'){
 const slot=s.projStore.alloc(),shot={slot,kind,launcherId,targetId:'player',ownerId:'pirate',life:20};
 s.projStore.setPos(slot,0,0,range);s.projStore.setVel(slot,0,0,-200);s.projectiles.push(shot);
 return shot;
}
test('a salvo rolls once per live guided round in range and reloads on simulation time',()=>{
 const s=flight(),fire=()=>updateCountermeasures(s,1/60,()=>0);
 for(const id of ['flak','mortar','gauss'])round(s,42,id,id==='flak'?'missile':id);
 const outside=round(s,1201),edge=round(s,1200,'torpedo'),swarm=round(s,801,'swarm');
 fire();assert.deepEqual(s.sounds,[]);
 const trigger=round(s,800);fire();
 assert.deepEqual(s.sounds,['flare-dispense']);
 for(const shot of [edge,swarm,trigger])assert.ok(Number.isInteger(shot.flareIndex));
 for(const shot of [outside,...s.projectiles.slice(0,3)])assert.equal(shot.targetId,'player');
 const late=round(s,600);
 for(let i=0;i<1799;i++)fire();
 assert.equal(late.targetId,'player');fire();
 assert.equal(late.targetId,undefined);assert.equal(s.sounds.length,2);
});
test('each tier rolls its specified chance across independently targeted missiles',()=>{
 const random=seededRandom(716);
 for(let tier=1;tier<=3;tier++){
  const s=flight(tier),expected=60+tier*10;
  assert.equal(s.playerStats().decoyChance,expected);
  for(let i=0;i<800;i++)round(s,700);
  let successes=0;
  for(let salvo=0;salvo<30;salvo++){
   s.save.player.countermeasureCooldown=0;
   for(const shot of s.projectiles){shot.targetId='player';shot.flareIndex=undefined;}
   updateCountermeasures(s,1/60,random);
   successes+=s.projectiles.filter(p=>p.flareIndex!==undefined).length;
  }
  assert.ok(Math.abs(successes/240-expected)<1);
 }
});
test('diverted rounds leave the inbound display and audio while a surviving lane still cues BREAK',()=>{
 const s=flight(),a=round(s,240),b=round(s,250);a.salvo=b.salvo=1;
 let roll=0;updateCountermeasures(s,1/60,()=>roll++);
 const m=new OrdnanceMarkers();s.renderer.camera={position:s.tmpP0};s.renderer.projectToScreen=(_,out)=>out;s.markerPointVisible=()=>true;
 assert.equal(m.update(s),1);assert.equal(m.entries[0].inbound,true);
 const f={};updateMissileWarning(f,s.projectiles,s.projStore,s.save.player);
 assert.ok(f.trackingMissile&&f.missileBreak);
 s.save.player.countermeasureCooldown=0;updateCountermeasures(s,1/60,()=>0);
 assert.equal(m.update(s),0);updateMissileWarning(f,s.projectiles,s.projStore,s.save.player);
 assert.equal(f.missileThreat,0);assert.equal(f.missileBreak,false);assert.equal(f.trackingMissile,false);
});
test('holding course takes damage only from the lanes that retain the pilot',()=>{
 for(const id of ['seeker','swarm']){
  const lanes=id==='swarm'?4:1;
  assert.equal(countermeasureTrial(id,false).damage,60);
  for(let seed=1;seed<=12;seed++){
   const {damage,decoyed}=countermeasureTrial(id,true,seed);
   assert.equal(damage,60*(lanes-decoyed)/lanes);
  }
 }
});
test('career stocks, fits and restores the strongest dispenser',()=>{
 const s=session(),p=s.save.player;
 assert.equal(DE_CATALOG['Fire Control'],'Zielhilfe');
 for(const yard of ['league-yard','rook','blackglass'])assert.ok(itemAvailable(p,'countermeasures',yard));
 for(const port of ['helix','haven','azure'])assert.equal(itemAvailable(p,'countermeasures',port),false);
 p.dockedAt='rook';p.credits=100000;
 for(const [index,tier] of [2,1].entries()){
  const item=createEquipmentRecord('countermeasures',{tier,location:{kind:'station',stationId:'rook'}});
  p.inventory.items[item.id]=item;
  assert.ok(equipmentAction(p,'install',{id:item.id,mountId:'wayfarer-utility-'+index}).ok);
 }
 p.countermeasureCooldown=17;
 const restored=hydrateSave(JSON.parse(JSON.stringify(s.save))).player;
 assert.equal(restored.countermeasureCooldown,17);
 assert.equal(getEffectiveShipStats(restored).decoyChance,80);
});
test('new Arena rewards unlock on schedule and a chosen dispenser survives its checkpoint',()=>{
 const seen=new Set(),store=new Map();
 globalThis.window={localStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)}};
 for(let wave=1;wave<=3;wave++){
  const expected=['armor-mk2','fire-control','countermeasures'][wave-1];
  for(let seed=1;seed<=160;seed++){
   const save=newArenaRun(false,seed),r=save.arenaRun;
   save.player.outfitting.loadouts.wayfarer.guns[0]='pulse-cannon';
   Object.assign(r,{wave,hullChosen:true,openingPicks:2,rewardChosen:false,phase:'prepare',decisions:{[wave]:true}});
   r.offers=runOffers(save);
   const ids=r.offers.map(id=>OUTFIT_ITEMS[id]?.baseId??id);
   if(wave<2)assert.ok(!ids.includes('fire-control'));
   if(wave<3)assert.ok(!ids.includes('countermeasures'));
   if(!ids.includes(expected))continue;
   const id=r.offers[ids.indexOf(expected)];
   assert.equal(OUTFIT_ITEMS[id].rarity,wave===3?'rare':'uncommon');
   if(wave===3){assert.ok(chooseRunReward(save,id));writeArenaRun(save);assert.equal(getEffectiveShipStats(readArenaRun().player).decoyChance,70);}
   seen.add(expected);break;
  }
 }
 assert.equal(seen.size,3);
});
