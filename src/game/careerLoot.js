import {logFlight} from './pilotLog.js';
import {Quaternion,Vector3} from 'three';
import {t} from './i18n.js';
import {KEY,SCRIP,SURVEY} from './storyCampaign.js';
import {highestLootRarity,tradeCommodity,wreckContainer} from './lootVisuals.js';
import {beginLootStep,placeWreck,resolveLootContacts} from './lootSeparation.js';
import {capitalHull} from './capitalHulls.js';
import {registerInventoryDefinitions,refreshInventoryProjection} from './equipmentInventory.js';
import {LAUNCHERS, weaponForOutfit} from './weapons.js';
import {OUTFIT_ITEMS,BASE_OUTFIT_ITEMS,LOADOUT_KEYS} from './outfitting.js';
import {createEquipmentRecord,rollEquipmentRecord,receiveEquipment,itemSurvivalChance,ownedLegendaries,CARGO_SURVIVAL_CHANCE} from './equipmentInventory.js';
import {equipmentBaseId,equipmentName,migratePulseRecord,forgetEquipmentDefinition,rarityRank,EQUIPMENT_RARITIES} from './equipmentCatalog.js';
import {seededRandom} from './random.js';
import {careerLootTier} from './careerDanger.js';
import {getEffectiveShipStats} from './shipStats.js';
import {cargoFree} from './economy.js';
import {hasSystem} from './galaxy.js';
import {COMMODITIES,SHIPS} from './data.js';
import {createDroneUnit,DRONE_TYPES,canonicalDroneType} from './droneData.js';
const DRONE_SURVIVAL_CHANCE=.18;
// Replace a stock seeker's first tube, never add a mount. Only the flight
// lead rolls in tier I. The draw is independent of the pilot and gear rolls.
function snareCarrier(ship, tier, seed, lead) {
 if(ship.faction!=='pirates' || !['pirate','escort','bounty'].includes(ship.role)
    || ship.combatFit.racks?.[0]?.launcher!=='seeker')return false;
 const chance=tier===1 ? (lead ? .2 : 0) : ['veteran','ace'].includes(ship.pilot?.tier) ? .5 : 0;
 return chance>0 && seededRandom(seed+':snare')()<chance;
}

export function equipCareerItems(session,ship,{tutorialMiningPirate=false,fitSeed,postedTier,snapshot,
    stockFighter=false,snareTier,snareSeed,snareLead=ship.role!=='escort'}={}){
 if(session.arena||ship.capitalClass||ship.equipmentRecords)return;
 const fit=ship.combatFit;if(!fit)return;
 if(fitSeed)ship.lootKey='loot-'+fitSeed;
 else {
  const serial=++session.save.world.lootShipCounter|| (session.save.world.lootShipCounter=1);
  ship.lootKey=`loot-${session.save.world.seed}-${serial}`;
 }
 const rng=seededRandom(ship.lootKey),regionTier=postedTier ?? careerLootTier(session.careerRegionAt(ship.position));
 // Even one oversized item costs a quarter of the hull's reactor output.
 const hullTier=SHIPS[fit.hullId].tier;
 const luck={veteran:.15,ace:.35}[ship.pilot?.tier]??0,owned=ownedLegendaries(session.save.player);
 const snare=stockFighter && !snapshot && snareCarrier(ship,snareTier??regionTier,snareSeed??ship.lootKey,snareLead);
 ship.equipmentRecords=[];
 for(const key of LOADOUT_KEYS)for(let i=0;i<(fit[key]?.length??0);i++)if(fit[key][i]){
  const baseId=equipmentBaseId(fit[key][i]),id=`${ship.lootKey}-${key}-${i}`;
  const tier=Math.min(hullTier,Math.max(regionTier,OUTFIT_ITEMS[fit[key][i]]?.tier??1));
  // The pilot who ejects in the mining lesson carries the exact green tier I weapon that introduces loot.
  const guaranteed=tutorialMiningPirate&&key==='launchers'&&!ship.guaranteedLootId;
  const saved=snapshot?.items.find(entry=>entry.key===key && entry.index===i)?.item;
  let item=saved ? createEquipmentRecord(baseId,{...saved,id}) : guaranteed?createEquipmentRecord(baseId,{id,tier:1,rarity:'uncommon',affixes:['quickLock']}):rollEquipmentRecord(baseId,rng,tier,id,{luck,owned});if(!item)continue;
  // Keep the original rarity and affix draws, including any unique Longbow.
  if(key==='launchers' && i===0 && (saved?.baseId==='snare-launcher' || snare && item.rarity!=='named')){
   item=createEquipmentRecord('snare-launcher',item);
   const rack=fit.racks[0];
   fit.missiles-=rack.missiles-LAUNCHERS.snare.capacity;
   rack.missiles=LAUNCHERS.snare.capacity;
   fit.launcher=rack.launcher='snare';
  }
  if(guaranteed)ship.guaranteedLootId=item.id;
  fit[key][i]=item.id;ship.equipmentRecords.push({item,key,index:i});
 }
 // A trader may carry an unfitted dispenser as freight. Salvage rolls normally.
 if(ship.role==='trader' && rng()<.05){
  const item=rollEquipmentRecord('countermeasures',rng,Math.min(regionTier,hullTier),ship.lootKey+'-freight',{luck,owned});
  ship.equipmentRecords.push({item,key:'freight',index:0});
 }
 fit.weaponDefinitions=fit.gunIndices.map(i=>weaponForOutfit(fit.guns[i]));
 const stats=getEffectiveShipStats({shipId:fit.hullId,outfitting:{schema:6,locker:{},loadouts:{[fit.hullId]:{...fit,mountSchema:5}}}});
 fit.stats=stats;fit.resources={...stats,shield:stats.shield};ship.energy=stats.energyCapacity;
 for(const rack of fit.racks??[])rack.itemId=fit.launchers[rack.index];
}
export function equipCapitalLoot(session,ship){
 if(session.arena)return;
 for(const {item} of ship.equipmentRecords??[])forgetEquipmentDefinition(item.id);
 ship.equipmentRecords=[];
 const mounts=capitalHull(ship)?.mounts??[];
 for(const [index,m] of mounts.entries()){
  if(!['laser','engine','generator','torpedo','pdc','battery'].includes(m.kind))continue;
  const base=m.kind==='laser'?'tracking-turret':m.kind==='engine'?'engine-mk2':m.kind==='generator'?'capital-shield-generator':m.kind==='torpedo'?'torpedo-launcher':m.label==='PDC'||m.kind==='pdc'?'pdc':ship.capitalClass==='cruiser'?'cruiser-battery':'frigate-battery';
  const item=createEquipmentRecord(base,{id:`${ship.lootKey}-capital-${index}`,tier:BASE_OUTFIT_ITEMS[base]?.tier??1});
  ship.equipmentRecords.push({item,key:'capital',index});
 }
 for(const baseId of ['sustained-reactor',...(mounts.length?[]:['shield-mk2','engine-mk2','engine-mk2','pulse-cannon'])])ship.equipmentRecords.push({item:createEquipmentRecord(baseId),key:'utility',index:-1});
}
// Only the live node needs interpolation history. Keep it out of the save.
const previousPositions=new WeakMap();
export function combatWreckNode(wreck, distress){
 const prevPosition=new Float64Array(wreck.position);
 previousPositions.set(wreck,prevPosition);
 const flightRecorder = wreck.contents.some(entry => entry.tutorialRecorder) ||
  (distress?.variant === 'recorder' && distress.id === wreck.distressEventId);
 for(const entry of wreck.contents)if(entry.item)registerInventoryDefinitions({items:{[entry.item.id]:entry.item}});
 const count=wreck.contents.reduce((n,e)=>n+(e.quantity??1),0);
 const commodity=tradeCommodity(wreck),container=wreckContainer(wreck);
 return {id:wreck.id,flightRecorder,container,commodity,name:wreck.name,position:wreck.position,prevPosition,blast:wreck.blast,rotation:[0,0,0],radius:wreck.radius,shape:0,salvage:'scrap',remaining:count,scanned:wreck.scanned??false,combatLoot:true,prize:wreck.prize===true,locked:Boolean(wreck.locked),derelict:wreck.derelict,sensorRange:wreck.sensorRange,lootRarity:highestLootRarity(wreck.contents),systemId:wreck.systemId,instanceId:wreck.instanceId};
}
const DROP_LABELS={rare:'RARE DROP',epic:'EPIC DROP',named:'LEGENDARY DROP'};
export function announceWreckDrop(session,wreck,node){
 const label=DROP_LABELS[node.lootRarity];
 if(!label){if(wreck.prize)session.audio?.play('lootDrop');return;}
 const item=wreck.contents.find(entry=>entry.item?.rarity===node.lootRarity)?.item;
 const name=equipmentName(OUTFIT_ITEMS[item?.id]);
 const summary=t(label);
 session.ui.pushEvent(name?t('{grade} drop · {item}',{grade:t(EQUIPMENT_RARITIES[node.lootRarity].name),item:name}):summary,'success',3600,summary);
 session.audio?.play('lootDrop');
 node.lootPulseUntil=session.save.world.time+3;
}
export function orphanNpcDrone(session,ship,unit){
 if(unit.orphaned)return;
 unit.orphaned=true;unit.state='orphaned';unit.targetId=undefined;
 if(ship.variant==='caravan'&&unit.type==='repair'){
  unit.expiresAt=session.save.world.time+20;unit.targetable=true;unit.repairing=false;
  unit.repairAttached=false;unit.repairTargetId=null;unit.thrust=0;
 }
 (session.save.world.orphanDrones??={})[unit.id]={id:unit.id,type:unit.type,hull:unit.hull,ammo:unit.ammo,
  position:[...unit.position],velocity:[...(unit.velocity??[0,0,0])],rotation:[...(unit.rotation??[0,0,0,1])],
  expiresAt:unit.expiresAt,targetable:unit.targetable,systemId:session.save.player.systemId};
}
// One persistent container owns the entire surviving manifest. Start it at
// the explosion centre, moving with the hull plus a local blast impulse.
export function throwWreck(wreck,ship,half) {
 const direction=new Vector3().fromArray(wreck.velocity);
 if(direction.lengthSq()<1e-8)direction.y=1;
 direction.normalize();
 const reach=Math.min(half[0]/Math.abs(direction.x),half[1]/Math.abs(direction.y),half[2]/Math.abs(direction.z));
 const speed=Math.min(65,Math.max(12,Math.max(...half)*(wreck.contents.length<=2?1.65:1.2)));
 // Travel at launch speed for the first flash, then integrate drag. The
 // grab becomes available as soon as the crate clears the former hull.
 const remaining=Math.max(0,reach/speed-.2);
 wreck.blast={age:0,clearAt:remaining ? .2-Math.log(Math.max(.05,1-remaining)) : reach/speed};
 if(ship.rotation)direction.applyQuaternion(new Quaternion().fromArray(ship.rotation));
 direction.multiplyScalar(speed);
 if(ship.velocity)direction.add(new Vector3().fromArray(ship.velocity));
 direction.toArray(wreck.velocity);
}
export function makeCareerWreck(session,ship,{intact=false,blast=false}={}){
 if(session.arena||ship.lootResolved)return null;
 ship.lootResolved=true;
 if(ship.scout || ship.noFleetLoot){
  for(const {item} of ship.equipmentRecords??[])forgetEquipmentDefinition(item.id);
  return null;
 }
 session.save.world.combatWrecks??={};
 if(!ship.lootKey){const serial=(session.save.world.lootShipCounter??0)+1;session.save.world.lootShipCounter=serial;ship.lootKey=`loot-${session.save.world.seed}-${serial}`;}
 const rng=seededRandom(`${ship.lootKey}:survival`),contents=[];
 const survives=chance=>intact||rng()<chance;
 const tutorialOnly=Boolean(ship.guaranteedLootId);
 const equipment=ship.equipmentRecords??[];
 for(const {item,key,index} of equipment){
  if(tutorialOnly&&item.id!==ship.guaranteedLootId){forgetEquipmentDefinition(item.id);continue;}
  if(['turrets','capital'].includes(key)&&ship.capitalMountHull?.[index]<=0){forgetEquipmentDefinition(item.id);continue;}
  const rack=ship.combatFit?.racks?.find(r=>r.itemId===item.id);if(rack)item.rounds=rack.missiles;
  const recovered=item.id===ship.prizeGunId || survives(itemSurvivalChance(item.rarity)) || item.id===ship.guaranteedLootId;
  if(recovered && (item.baseId!=='snare-launcher' || rarityRank(item.rarity)>=rarityRank('rare')))contents.push({id:item.id,kind:'equipment',item:{...item,recovered:true,factory:false,location:{kind:'wreck'}}});
  else forgetEquipmentDefinition(item.id);
 }
 for(const [commodity,raw] of Object.entries(tutorialOnly?{}:ship.cargo??{})){
  if(commodity===SCRIP || commodity===KEY || commodity===SURVEY){
   contents.push({id:ship.lootKey+'-'+commodity,kind:'cargo',commodity,quantity:raw});
   continue;
  }
  if(!COMMODITIES[commodity])continue;let quantity=0;
  for(let i=0;i<Math.min(100000,Math.max(0,Math.floor(raw)));i++)if(intact||rng()<CARGO_SURVIVAL_CHANCE)quantity++;
  if(quantity)contents.push({id:`${ship.lootKey}-cargo-${commodity}`,kind:'cargo',commodity,quantity});
 }
 for(const unit of Object.values(tutorialOnly?{}:ship.droneFleet?.unitsById??{}))if(unit.hull>0){
  if(!intact&&unit.state!=='stowed'&&unit.position){
   orphanNpcDrone(session,ship,unit);
   continue;
  }
  if(survives(DRONE_SURVIVAL_CHANCE))contents.push({id:`${ship.lootKey}-${unit.id}`,kind:'drone',type:unit.type,hull:unit.hull,ammo:unit.ammo});
 }
 // Cosmetic debris always appears; an empty hull does not advertise loot.
 if(!contents.length)return null;
 const velocity=ship.velocity??[0,0,0],speed=Math.hypot(...velocity),scale=!blast&&speed?Math.min(5,speed*.08)/speed:0;
 const drift=[velocity[0]*scale+(rng()-.5)*4,velocity[1]*scale+(rng()-.5)*4,velocity[2]*scale+(rng()-.5)*4];
 const driftSpeed=Math.hypot(...drift);if(driftSpeed>8)for(let i=0;i<3;i++)drift[i]*=8/driftSpeed;
 const ext=session.npcHullExtents(ship),wreck={id:`wreck-${ship.lootKey}`,name:`${ship.name} — ${t('Loot')}`,position:[...ship.position],velocity:drift,driftActive:true,radius:Math.max(3,Math.min(35,Math.max(...ext)*.5)),systemId:session.save.player.systemId,instanceId:session.activeInstanceId,contents,scanned:intact};
 if(blast)throwWreck(wreck,ship,ext);
 if(ship.prizeGunId)wreck.prize=true;
 placeWreck(session,wreck);
 session.save.world.combatWrecks[wreck.id]=wreck;return wreck;
}
// Test the swept hull envelope so a fast fly-over cannot
// jump past a small crate between fixed steps. Long teleports are never swept.
export function lootCollectionEnabled(session){
 const p=session.save.player;
 return !p.dockedAt && p.hull>0 && !session.autopilot && !session.galaxyJump && !session.playerDocking && !(session.deathTimer>0) && session.hyperdriveFx!=='spool';
}
export function lootInReach(session,position,range=0,swept=false,ignoreId,checkSight=true){
 if(!lootCollectionEnabled(session))return false;
 const p=session.save.player,now=p.position,prev=swept?p.prevPosition:undefined;
 let x=now[0],y=now[1],z=now[2];
 const dx=position[0]-x,dy=position[1]-y,dz=position[2]-z;
 const beam=range>0 && dx*dx+dy*dy+dz*dz<=range*range;
 if(!beam){
  if(prev){
   const vx=x-prev[0],vy=y-prev[1],vz=z-prev[2],length2=vx*vx+vy*vy+vz*vz;
   if(length2>0&&length2<=10000){
    const along=Math.max(0,Math.min(1,((position[0]-prev[0])*vx+(position[1]-prev[1])*vy+(position[2]-prev[2])*vz)/length2));
    x=prev[0]+vx*along;y=prev[1]+vy*along;z=prev[2]+vz*along;
   }
  }
  const ext=session.playerHullExtents?.(),contact=3.2+(ext?Math.max(ext[0],ext[1],ext[2]):0);
  if((position[0]-x)**2+(position[1]-y)**2+(position[2]-z)**2>contact*contact)return false;
 }
 return !checkSight || !session.lineBlocked?.(session.tmpP3.set(x,y,z),session.tmpP4.fromArray(position),ignoreId);
}
export function stepWreckDrift(wreck,dt){
  const coast=wreck.blast?Math.min(dt,Math.max(0,.2-wreck.blast.age)):0;
  if(wreck.blast)wreck.blast.age+=dt;
  const damping=wreck.salvageDrift ? .65 : wreck.blast ? 1 : 1.25;
  const factor=Math.exp(-damping*(dt-coast)),distance=coast+(1-factor)/damping;
  for(let i=0;i<3;i++){wreck.position[i]+=wreck.velocity[i]*distance;wreck.velocity[i]*=factor;}
  if(Math.hypot(wreck.velocity[0],wreck.velocity[1],wreck.velocity[2])<.03){wreck.velocity.fill(0);wreck.driftActive=false;}
}
const insideHull=wreck=>wreck.blast && wreck.blast.age<wreck.blast.clearAt;
export function advanceCombatLoot(session,dt,contacts=beginLootStep(session)){
 // Only newly released boxes drift; anchored exploration wrecks and legacy
 // saves remain in place. Their bounded momentum is persisted with the box.
 if(dt>0)for(const id in session.save.world.combatWrecks){
  const wreck=session.save.world.combatWrecks[id];
  if(wreck.derelict||wreck.systemId!==session.save.player.systemId)continue;
  previousPositions.get(wreck)?.set(wreck.position);
  if(!wreck.driftActive){
   if(wreck.blast?.age<3.3)wreck.blast.age+=dt;
   continue;
  }
  stepWreckDrift(wreck,dt);
 }
 resolveLootContacts(contacts);
}
export function updateCombatLoot(session,dt=0){
 if(dt>0)advanceCombatLoot(session,dt);
 if(session.arena||!lootCollectionEnabled(session))return;
 const range=session.playerStats().lootRange??0;
 const retry=session.lootRetryAt??=new WeakMap();
 let changed=false,departureChanged=false,beams=0;
 for(const id in session.save.world.combatWrecks){
  const wreck=session.save.world.combatWrecks[id];
  if(!wreck.contents.length||wreck.explorationId&&session.explorationLootAllowed?.()===false||wreck.locked||wreck.systemId!==session.save.player.systemId)continue;
  if(wreck.ownerMustLeave){
   const p=session.save.player.position,clearance=Math.max(40,range+10);
   if((p[0]-wreck.position[0])**2+(p[1]-wreck.position[1])**2+(p[2]-wreck.position[2])**2<=clearance*clearance)continue;
   wreck.ownerMustLeave=false;departureChanged=true;
  }
  if(insideHull(wreck)||session.save.world.time<(wreck.collectAfter??0) || session.save.world.time<(retry.get(wreck)??0))continue;
  if(!lootInReach(session,wreck.position,range,true,wreck.id))continue;
  // Bounded work even for imported wrecks with a very large manifest. Cargo
  // stacks transfer in bulk, retaining any remainder when the hold fills.
  let recovered=false,blocked=false;
  for(const entry of wreck.contents.slice(0,64)){
   const result=transferWreckEntry(session,wreck,entry.id,true);
   if(result.ok){changed=true;recovered=true;}
   if(result.code==='Cargo hold is full.'||result.code==='cargo-full'||result.ok&&entry.kind==='cargo'&&entry.quantity>0)blocked=true;
  }
  if(blocked){
   const warnings=session.lootFullWarningAt??=new WeakMap(),now=session.save.world.time;
   if(now>=(warnings.get(wreck)??-Infinity)){
    session.ui.pushEvent?.(t('Cargo hold full.'),'warning',2400,t('CARGO FULL'));
    session.audio?.play('deny',.55);
    warnings.set(wreck,now+3);
   }
  }
  if(recovered){
   if(range>0&&beams<4){session.renderer?.showCombatBeam?.('loot-collector-'+beams++,session.tmpP3.fromArray(session.save.player.position),session.tmpP4.fromArray(wreck.position),0x74d5c4,session.save.player);}
   if(!blocked&&!(session.lootStatusUntil>session.save.world.time))session.setOwnMonitorStatus?.('+'+t('Loot'));
  }
  if(wreck.contents.length)retry.set(wreck,session.save.world.time+.5);
 }
 if(changed)session.audio?.play('pickup',.7);
 if(changed||departureChanged)session.persistSave?.();
}
export function recoverWreckEntry(session,wreckId,entryId){
 if(session.arena)return {ok:false,code:'Career salvage only.'};
 const wreck=session.save.world.combatWrecks?.[wreckId];
 if(!wreck||wreck.systemId!==session.save.player.systemId)return {ok:false,code:'Loot is unavailable.'};
 if(wreck.ownerMustLeave)return {ok:false,code:'Dropped cargo too close.'};
 if(insideHull(wreck)||session.save.world.time<(wreck.collectAfter??0))return {ok:false,code:'Loot is not ready for collection.'};
 if(!lootInReach(session,wreck.position,session.playerStats().lootRange??0,false,wreck.id,false))return {ok:false,code:'Loot is outside collection range.'};
 if(session.lineBlocked?.(session.tmpP3.fromArray(session.save.player.position),session.tmpP4.fromArray(wreck.position),wreck.id))return {ok:false,code:'BEAM OBSTRUCTED'};
 return transferWreckEntry(session,wreck,entryId,false);
}
function transferWreckEntry(session,wreck,entryId,bulk){
 const node=session.wreckNodes.find(n=>n.id===wreck.id);
 if(!node||wreck.locked||wreck.explorationId&&session.explorationLootAllowed?.()===false)return {ok:false,code:'Loot is unavailable.'};
 const index=wreck.contents.findIndex(e=>e.id===entryId),entry=wreck.contents[index];if(!entry)return {ok:false,code:'Already recovered.'};
 let result;
 if(entry.kind==='equipment'){
  if(cargoFree(session.save.player)+.0001<(OUTFIT_ITEMS[entry.item.id]?.mass??Infinity))return {ok:false,code:'Cargo hold is full.'};
  result=receiveEquipment(session.save.player,entry.item);
 }
 else if(entry.kind==='cargo' && (entry.commodity===SCRIP || entry.commodity===KEY || entry.commodity===SURVEY)){
  const c=session.save.story.ch1;
  if(entry.commodity===KEY)c.foundKey=true;
  else if(entry.commodity===SCRIP)c.foundScrip=true;
  c.cargo[entry.commodity]=entry.quantity;
  result={ok:true,amount:entry.quantity};
  entry.quantity=0;
 }
 else if(entry.kind==='cargo'){
  if(cargoFree(session.save.player)<COMMODITIES[entry.commodity].mass)return {ok:false,code:'Cargo hold is full.'};
  const amount=bulk?Math.min(entry.quantity,Math.floor((cargoFree(session.save.player)+.0001)/COMMODITIES[entry.commodity].mass)):1;
  session.save.player.cargo[entry.commodity]=(session.save.player.cargo[entry.commodity]??0)+amount;entry.quantity-=amount;result={ok:true,amount};
 }else{
  if(cargoFree(session.save.player)<1)return {ok:false,code:'Cargo hold is full.'};
  const fleet=session.save.player.droneFleet,id=`drone-unit-${fleet.nextUnitId++}`;fleet.unitsById[id]=createDroneUnit(id,entry.type);if(entry.hull!=null)fleet.unitsById[id].hull=entry.hull;if(entry.ammo!=null)fleet.unitsById[id].ammo=entry.ammo;fleet.lockerIds.push(id);refreshInventoryProjection(session.save.player);result={ok:true};
 }
 if(!result.ok)return result;
 session.ui.queueSpacePickup?.({...entry,quantity:result.amount??1});
 // A rare or better part is an event: a sting and its grade on the monitor.
 const rank=entry.kind==='equipment'?rarityRank(entry.item?.rarity):0;
 if(rank>=2){
  const found=logFlight(session.save,'find',{id:entry.item.baseId,level:entry.item.rarity,tier:entry.item.tier});
  session.audio?.play?.(found?['rareFind','epicFind','legendaryFind'][rank-2]:'reward',[.55,.8,1][rank-2]);
  session.setOwnMonitorStatus?.(`+${t(EQUIPMENT_RARITIES[entry.item.rarity].name).toUpperCase()}`,rank>=3?4200:3000);
  session.lootStatusUntil=session.save.world.time+3;
 }
 session.recordExtractionProgress?.('salvage',result.amount??1);
 if(entry.kind==='cargo' && entry.sourceNodeId && entry.sourceClaimId && entry.commodity===(session.wreckNodes.find(n=>n.id===entry.sourceNodeId)?.salvage ?? session.activeSalvageClaim?.(entry.sourceNodeId)?.commodity))
  session.recordClaimSalvage?.(entry.sourceNodeId,result.amount??1,entry.sourceClaimId);
 if(entry.kind!=='cargo'||entry.quantity<=0)wreck.contents.splice(index,1);
 node.lootRarity=highestLootRarity(wreck.contents);
 node.container=wreckContainer(wreck);
 if(!DROP_LABELS[node.lootRarity])delete node.lootPulseUntil;
 node.remaining=wreck.contents.reduce((n,e)=>n+(e.quantity??1),0);session._statsDirty=true;
 if(!node.remaining&&!wreck.derelict){delete session.save.world.combatWrecks[wreck.id];session.wreckNodes.splice(session.wreckNodes.indexOf(node),1);session.renderer?.removeCombatLootNode?.(node.id);if(session.save.player.currentTargetId===node.id)session.save.player.currentTargetId=undefined;}
 if(entry.tutorialRecorder)session.handleTutorialEvent?.('extracted',{nodeId:entry.sourceNodeId,commodityId:entry.commodity,amount:result.amount??1,source:'salvage',instanceId:wreck.instanceId});
 session.onExplorationLoot?.(wreck);
 session.onDistressLoot?.(wreck);
 return {ok:true,code:'Recovered into cargo.'};
}

// Reject broken records at the save boundary; do not reroll valid wrecks.
export function normalizeCareerLoot(world, player) {
 const tuple=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>typeof x==='number'&&Number.isFinite(x));
 const used=new Set(Object.keys(player.inventory?.items??{})),wrecks={};
 for(const [id,raw] of Object.entries(world.combatWrecks??{})) {
  if(!raw||raw.id!==id||!id.startsWith('wreck-')||!hasSystem(raw.systemId)||!tuple(raw.position,3)||!Array.isArray(raw.contents))continue;
  const contents=[];
  for(const entry of raw.contents) {
   if(!entry||typeof entry.id!=='string'||used.has(entry.id))continue;
   if(entry.kind==='equipment') {
    const item=migratePulseRecord(entry.item);
    if(!item||item.id!==entry.id||!Object.hasOwn(BASE_OUTFIT_ITEMS,item.baseId)||!item.id.startsWith('eq-')&&!item.id.startsWith('loot-'))continue;
    registerInventoryDefinitions({items:{[item.id]:item}});
   } else if(entry.kind==='cargo') {
    if(!(entry.commodity===SCRIP && entry.quantity===3 || (entry.commodity===KEY || entry.commodity===SURVEY) && entry.quantity===1 || Object.hasOwn(COMMODITIES,entry.commodity))||!Number.isFinite(entry.quantity)||entry.quantity<1)continue;
    entry.quantity=Math.min(100000,Math.floor(entry.quantity));
   } else if(entry.kind==='drone') {
    entry.type=canonicalDroneType(entry.type);
    if(!Object.hasOwn(DRONE_TYPES,entry.type))continue;
    entry.hull=Math.max(1,Math.min(DRONE_TYPES[entry.type].maxHull,Number(entry.hull)||DRONE_TYPES[entry.type].maxHull));
   } else continue;
   used.add(entry.id);contents.push(entry);
  }
  if(!contents.length&&!(raw.derelict==='atlas-freighter'&&raw.explorationId==='finale'))continue;
  const validDrift=raw.driftActive===true&&!raw.derelict&&tuple(raw.velocity,3);
  const blast=Number.isFinite(raw.blast?.age) && raw.blast.age>=0 && Number.isFinite(raw.blast.clearAt)
   ? {age:raw.blast.age,clearAt:Math.max(0,Math.min(3.2,raw.blast.clearAt))} : undefined;
  // Any crate can pick up blast momentum from another drop. The initial
  // non-blast drift still caps at 8 when the wreck is created.
  const limit=400;
  const speed=validDrift?Math.hypot(...raw.velocity):0,scale=speed>limit?limit/speed:1;
  wrecks[id]={...raw,blast,name:String(raw.name??'Ship wreck').slice(0,150),contents,radius:Math.max(1,Math.min(35,Number(raw.radius)||3)),velocity:validDrift?raw.velocity.map(v=>v*scale):[0,0,0],driftActive:validDrift&&speed>.03,scanned:Boolean(raw.scanned)};
 }
 if(world.combatWrecks)world.combatWrecks=wrecks;
 const orphans={};
 for(const [id,raw] of Object.entries(world.orphanDrones??{})) {
  if(raw)raw.type=canonicalDroneType(raw.type);
  if(!raw||raw.id!==id||!Object.hasOwn(DRONE_TYPES,raw.type)||!hasSystem(raw.systemId)||!tuple(raw.position,3)||!(raw.hull>0)||player.droneFleet?.unitsById?.[id])continue;
  orphans[id]={...raw,hull:Math.min(DRONE_TYPES[raw.type].maxHull,raw.hull),velocity:tuple(raw.velocity,3)?raw.velocity:[0,0,0],rotation:tuple(raw.rotation,4)&&Math.hypot(...raw.rotation)>.001?raw.rotation:[0,0,0,1]};
 }
 if(world.orphanDrones)world.orphanDrones=orphans;
 world.lootShipCounter=Number.isFinite(Number(world.lootShipCounter))?Math.max(0,Math.floor(Number(world.lootShipCounter))):0;
}
