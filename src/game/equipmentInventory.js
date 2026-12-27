import {shipModel} from './shipInstances.js';
import {dealerPeriod, shopEquipmentStock, shopItemTiers, exclusiveUtilityIndex} from './outfitting.js';
export {shopEquipmentTiers} from './outfitting.js';
import {recoveredEquipment,resaleValue,BASE_OUTFIT_ITEMS,OUTFIT_ITEMS,HULL_HARDPOINTS,LOADOUT_KEYS,normalizeOutfitting,normalizeLoadout,projectLegacyEquipment,projectLegacyWeaponId,itemFitsMount,itemAvailable} from './outfitting.js';
import {equipmentRating,resolveEquipmentDefinition,migratePulseRecord,runtimeEquipmentId,registerEquipmentDefinition,equipmentBaseId,forgetEquipmentDefinition,EQUIPMENT_RARITIES,EQUIPMENT_AFFIXES,NAMED_EQUIPMENT,RARITY_ORDER} from './equipmentCatalog.js';
import {getEffectiveShipStats} from './shipStats.js';
import {normalizeLauncherMagazines,launcherMagazineEntries,mountedLauncherEntries,weaponForOutfit} from './weapons.js';
import {DRONE_ITEM_IDS,DRONE_TYPES,createDroneUnit,droneInventoryId,droneUnitAccessible} from './droneData.js';
import {dealerOpen,dealerPrice,LOCATIONS,COMMODITIES} from './data.js';
import {cargoMass} from './economy.js';
import {seededRandom} from './random.js';
const clone=value=>JSON.parse(JSON.stringify(value));
// Common parts usually burn with their ship; better hardware is sturdier and
// legendary parts always survive (EQUIPMENT_RARITIES[rarity].survival).
export const ITEM_SURVIVAL_CHANCE=EQUIPMENT_RARITIES.common.survival;
export const itemSurvivalChance=rarity=>(EQUIPMENT_RARITIES[rarity]??EQUIPMENT_RARITIES.common).survival;
// Ordinary drop weights. Pilot luck multiplies each grade by (1+luck)^rank.
// Scarce on purpose: dealers are the dependable source of hardware, drops are
// the exciting one. Roughly 88% common, 9% uncommon, 2.2% rare, 0.45% epic and
// 0.15% legendary before luck.
export const RARITY_WEIGHTS=Object.freeze({common:88,uncommon:9.2,rare:2.2,epic:.45,named:.15});
export const CARGO_SURVIVAL_CHANCE=.55;
export function registerInventoryDefinitions(inventory){
 for(const [id,record] of Object.entries(inventory?.items??{})){
  migratePulseRecord(record);const base=BASE_OUTFIT_ITEMS[record?.baseId];if(!Object.hasOwn(BASE_OUTFIT_ITEMS,record?.baseId)||!base||record.id!==id||!id.startsWith('eq-')&&!id.startsWith('loot-'))continue;
  if(base.id==='beam-emitter')record.factory=false;
  record.tier=Math.max(base.tier??1,Math.min(3,Math.floor(Number(record.tier)||1)));
  if(!EQUIPMENT_RARITIES[record.rarity])record.rarity='common';
  if(record.rarity==='named'&&!NAMED_EQUIPMENT[record.baseId]&&!id.startsWith('eq-arena-'))record.rarity='epic';
  const raw=Array.isArray(record.affixes)?record.affixes:[],rolls=Array.isArray(record.rolls)?record.rolls:[],kept=[],keptRolls=[];
  if(base.category==='launcher'){const index=raw.indexOf('efficient');if(index>=0)raw[index]='quickLock';}
  for(const [i,a] of raw.entries())if(EQUIPMENT_AFFIXES[a]?.categories.includes(base.category)&&!kept.includes(a)&&kept.length<EQUIPMENT_RARITIES[record.rarity].affixes){kept.push(a);keptRolls.push(Number.isFinite(Number(rolls[i]))?Math.max(0,Math.min(1,Number(rolls[i]))):.5);}
  record.affixes=kept;if(kept.length)record.rolls=keptRolls;else delete record.rolls;
  registerEquipmentDefinition(id,resolveEquipmentDefinition(base,record));
 }
}
export function createEquipmentRecord(baseId,{id,tier=1,rarity='common',affixes=[],rolls,factory=false,location={kind:'cargo'}}={}){
 tier=Math.max(tier,OUTFIT_ITEMS[baseId]?.tier??1);baseId=equipmentBaseId(baseId);if(!Object.hasOwn(BASE_OUTFIT_ITEMS,baseId))return null;
 const item={id:id??`eq-${globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2)}`,baseId,tier,rarity,affixes:[...affixes],...(rolls?{rolls:[...rolls]}:{}),factory,location:{...location}};
 registerInventoryDefinitions({items:{[item.id]:item}});return item;
}
// Legendaries are unique: one you already own rolls as epic instead.
export const ownedLegendaries=player=>new Set(Object.values(player?.inventory?.items??{}).filter(item=>item?.rarity==='named').map(item=>item.baseId));
export function rollRarity(rng,{luck=0,named=true}={}){
 const weights=RARITY_ORDER.map((rarity,rank)=>RARITY_WEIGHTS[rarity]*(1+Math.max(0,luck))**rank);
 if(!named){weights[3]+=weights[4];weights[4]=0;}
 let pick=rng()*weights.reduce((a,b)=>a+b,0);
 for(const [rank,weight] of weights.entries()){pick-=weight;if(pick<0)return RARITY_ORDER[rank];}
 return 'common';
}
// Distinct affixes from the hardware's pool, each with a roll quality in [0,1].
export function rollAffixes(category,rarity,rng,affixPool){
 const pool=affixPool ? [...affixPool] : Object.keys(EQUIPMENT_AFFIXES).filter(a=>EQUIPMENT_AFFIXES[a].categories.includes(category));
 const affixes=[],rolls=[];
 while(affixes.length<(EQUIPMENT_RARITIES[rarity]?.affixes??0)&&pool.length){affixes.push(pool.splice(Math.floor(rng()*pool.length),1)[0]);rolls.push(Math.round(rng()*100)/100);}
 return {affixes,rolls};
}
export function rollEquipmentRecord(baseId,rng,tier=1,id,{luck=0,owned}={}){
 const category=BASE_OUTFIT_ITEMS[baseId]?.category;
 const rarity=category==='drone'?'common':rollRarity(rng,{luck,named:Boolean(NAMED_EQUIPMENT[baseId])&&!owned?.has(baseId)});
 return createEquipmentRecord(baseId,{id,tier,rarity,...rollAffixes(category,rarity,rng,BASE_OUTFIT_ITEMS[baseId]?.affixPool)});
}
const inLocker=(item,stationId)=>!item.droneUnitId && (item.location?.kind==='cargo'||
 item.location?.kind==='station' && item.location.stationId===stationId);
export function refreshInventoryProjection(player){
 const inventory=player.inventory;if(!inventory)return;
 syncDroneInventory(player);
 registerInventoryDefinitions(inventory);
 const installed=new Set();
 for(const [shipId,fit] of Object.entries(player.outfitting?.loadouts??{}))for(const key of LOADOUT_KEYS)for(const [index,id] of (fit[key]??[]).entries())if(id){
  const item=inventory.items[id];if(!item)continue;
  item.location={kind:'installed',shipId,mountId:HULL_HARDPOINTS[shipModel(shipId)]?.[key]?.[index]?.id};installed.add(id);
 }
 for(const item of Object.values(inventory.items))if(!item.droneUnitId&&item.location?.kind==='installed'&&!installed.has(item.id))item.location=player.dockedAt?{kind:'station',stationId:player.dockedAt}:{kind:'cargo'};
 const locker={},factoryLocker={};let cargo=0;
 for(const item of Object.values(inventory.items)){
  if(item.droneUnitId)continue; // Physical fleet ownership is counted once by cargoMass.
  if(item.location?.kind==='cargo')cargo+=OUTFIT_ITEMS[item.id]?.mass??1;
  if(inLocker(item,player.dockedAt)){locker[item.id]=1;if(item.factory)factoryLocker[item.id]=1;}
 }
 player._inventoryCargoMass=cargo;player.outfitting.locker=locker;player.outfitting.factoryLocker=factoryLocker;
 player.equipment=projectLegacyEquipment(player);player.weaponId=projectLegacyWeaponId(player);
}
// Equipment records own presentation/storage; fleet units own live health and
// flight state. A stable one-to-one ID keeps reloads, losses and role changes
// from creating extra stock. Existing two-miner bays retain the spare in cargo.
function syncDroneInventory(player){
 const fleet=player.droneFleet;if(!fleet)return;
 const inventory=player.inventory,assigned=new Map();
 for(const [shipId,fit]of Object.entries(player.outfitting?.loadouts??{}))for(const bay of fit.droneBays??[])for(const id of bay.unitIds)if(id)assigned.set(id,{kind:'installed',shipId,mountId:`${shipId}-${bay.bayId}`});
 for(const item of Object.values(inventory.items))if(item.droneUnitId&&(!fleet.unitsById[item.droneUnitId]||fleet.unitsById[item.droneUnitId].hull<=0||fleet.unitsById[item.droneUnitId].state==='destroyed')){delete inventory.items[item.id];forgetEquipmentDefinition(item.id);}
 for(const unit of Object.values(fleet.unitsById)){
  if(unit.hull<=0||unit.state==='destroyed')continue;
  const id=droneInventoryId(unit.id);let item=inventory.items[id];
  if(!item)item=inventory.items[id]=createEquipmentRecord(DRONE_ITEM_IDS[unit.type],{id});
  item.droneUnitId=unit.id;item.factory=false;
  item.location=assigned.get(unit.id)??(item.location?.kind==='station'?item.location:{kind:'cargo'});
 }
}
export function normalizeEquipmentInventory(player,{disabled=false}={}){
 if(disabled){registerInventoryDefinitions(player.inventory);for(const fit of Object.values(player.outfitting?.loadouts??{}))for(const key of LOADOUT_KEYS)fit[key]=(fit[key]??[]).map(id=>id?runtimeEquipmentId(id):null);const stock={};for(const [id,n] of Object.entries(player.outfitting?.locker??{})){const base=runtimeEquipmentId(id);stock[base]=(stock[base]??0)+n;}if(player.outfitting)player.outfitting.locker=stock;delete player.inventory;delete player._inventoryCargoMass;return;}
 const had=Boolean(player.inventory?.version===1);
 player.inventory=had?player.inventory:{version:1,items:{}};
 if(!player.inventory.items||typeof player.inventory.items!=='object'||Array.isArray(player.inventory.items))player.inventory.items={};registerInventoryDefinitions(player.inventory);
 const state=normalizeOutfitting(player),seen=new Set();
 const retain=(raw,location,factory)=>{
  if(player.inventory.items[raw]){if(seen.has(raw))return null;seen.add(raw);return raw;}
  const base=equipmentBaseId(raw);if(!BASE_OUTFIT_ITEMS[base])return null;
  const item=createEquipmentRecord(raw,{location,factory});player.inventory.items[item.id]=item;seen.add(item.id);return item.id;
 };
 for(const [shipId,fit] of Object.entries(state.loadouts))for(const key of LOADOUT_KEYS)for(let i=0;i<fit[key].length;i++)if(fit[key][i])fit[key][i]=retain(fit[key][i],{kind:'installed',shipId,mountId:HULL_HARDPOINTS[shipModel(shipId)][key][i].id},state.factory?.[shipId]?.[key]?.[i]===true);
 for(const [raw,count] of Object.entries(state.locker)){
  const item=player.inventory.items[raw], location=item?.location;
  const stationId=player.storedShips?.[location?.shipId]?.locationId??player.dockedAt??player.lastDockedAt??'helix';
  if(location?.kind==='installed' && ['gun','launcher'].includes(OUTFIT_ITEMS[raw]?.category))
   item.location={kind:'station',stationId};
  for(let i=0;i<count;i++)retain(raw,{kind:'station',stationId},i<(state.factoryLocker?.[raw]??0));
 }
 for(const [id,item] of Object.entries(player.inventory.items)){
  if(!Object.hasOwn(BASE_OUTFIT_ITEMS,item?.baseId)||item.id!==id||!id.startsWith('eq-')&&!id.startsWith('loot-')){delete player.inventory.items[id];continue;}
  if(!['installed','cargo','station'].includes(item.location?.kind)||item.location.kind==='station'&&!LOCATIONS[item.location.stationId])item.location=player.dockedAt?{kind:'station',stationId:player.dockedAt}:{kind:'cargo'};
 }
 refreshInventoryProjection(player);
}
export const inventoryMounts=shipId=>{
 const spec=HULL_HARDPOINTS[shipModel(shipId)];if(!spec)return [];
 return [...['guns','launchers','turrets','utility'].flatMap(key=>spec[key].map((mount,index)=>({mount,index,key}))),...spec.droneBays.map((bay,index)=>({mount:{id:`${shipId}-${bay.bayId}`,category:'drone',bayId:bay.bayId},index,key:'droneBays'}))];
};
export const mountItemId=(fit,mount)=>!mount?undefined:mount.key==='droneBays'?(fit.droneBays[mount.index]?.unitIds[0]?droneInventoryId(fit.droneBays[mount.index].unitIds[0]):undefined):fit[mount.key]?.[mount.index];
export const equipmentFitsMount=(item,slot)=>Boolean(slot && itemFitsMount(item,slot.mount));
export function equipmentInstallMount(player,item,requestedId){
 const slots=inventoryMounts(player.shipId).filter(slot=>equipmentFitsMount(item,slot)),fit=player.outfitting.loadouts[player.shipId];
 const existing=exclusiveUtilityIndex(fit,item);
 if(existing>=0)return slots.find(slot=>slot.key==='utility'&&slot.index===existing);
 return slots.find(slot=>slot.mount.id===requestedId)??slots.find(slot=>!mountItemId(fit,slot));
}
const specialChance = {hub:.7, port:.5, outpost:.3};
// Small, rotating station stock. The generated offers depend only on the
// saved world seed and time; a purchase ledger prevents duplicates after reload.
export function specialEquipmentOffers(player, stationId, world = {}) {
 if(!LOCATIONS[stationId]?.services?.outfitting||!dealerOpen(player,stationId))return [];
 const size=LOCATIONS[stationId].portSize,period=dealerPeriod(world);
 const rng=seededRandom(`${world.seed??0}:special-equipment:${stationId}:${period}`);
 if(rng()>=specialChance[size])return [];
 const candidates=Object.values(BASE_OUTFIT_ITEMS).filter(base=>!base.lootOnly&&base.category!=='drone'&&itemAvailable(player,base,stationId));
 const result=[];
 for(let i=0;i<(size==='hub'?2:1)&&candidates.length;i++){
  const base=candidates.splice(Math.floor(rng()*candidates.length),1)[0];
  const tiers=shopItemTiers(base,stationId);if(!tiers.length)continue;
  const tier=tiers[Math.floor(rng()*tiers.length)],grade=rng();
  const rarity=size==='hub' ? (grade<.06?'epic':grade<.3?'rare':'uncommon')
      : size==='port' && grade<.15 ? 'rare' : 'uncommon';
  const {affixes,rolls}=rollAffixes(base.category,rarity,rng,base.affixPool);
  const offerId=`${stationId}:${period}:${i}`;
  if(!player.inventory?.shopPurchases?.[offerId])result.push({offerId,baseId:base.id,tier,rarity,affixes,rolls});
 }
 return result;
}
export function captureEquipmentAmmo(player){
 if(!player.inventory)return;
 for(const entry of launcherMagazineEntries(player)){const item=player.inventory.items[entry.itemId];if(item)item.rounds=entry.rounds;}
}
export function equipmentSaleEligibility(player,item){
 if(item?.factory)return {ok:false,code:'Bundled equipment has no separate resale value.'};
 if(item?.baseId==='beam-emitter'){
  const fit=player.outfitting?.loadouts?.[player.shipId];
  if(!fit?.guns?.some(id=>id&&id!==item.id&&weaponForOutfit(id)&&!weaponForOutfit(id).ammoId))return {ok:false,code:'Install another ammo-free weapon before selling this laser.'};
 }
 return {ok:true};
}
export const equipmentSaleValue=(player,item)=>Math.floor(resaleValue(item.id,item)*(item.droneUnitId?Math.max(0,player.droneFleet?.unitsById[item.droneUnitId]?.hull??0)/DRONE_TYPES[OUTFIT_ITEMS[item.id].droneType].maxHull:1));
// The locker projection can still describe the previous port until the outfitter
// opens. Use the same location rule at the market and check every berth's fit.
export function junkQuote(player){
 const {shipId,dockedAt,inventory,outfitting}=player;
 const open=Boolean(LOCATIONS[dockedAt]?.services?.outfitting && dealerOpen(player));
 const parts=[];
 const fit=outfitting?.loadouts?.[shipId];
 if(!dockedAt||!fit||!inventory)return {open:false,parts,total:0};
 const fitted=new Set();
 for(const loadout of Object.values(outfitting.loadouts))
  for(const key of LOADOUT_KEYS)for(const id of loadout[key]??[])if(id)fitted.add(id);
 const mounts=inventoryMounts(shipId);
 for(const item of Object.values(inventory.items)){
  if(!inLocker(item,dockedAt)||fitted.has(item.id)||item.keep||!recoveredEquipment(item.id,item))continue;
  if(!['common','uncommon'].includes(item.rarity)||!equipmentSaleEligibility(player,item).ok)continue;
  const definition=OUTFIT_ITEMS[item.id];
  if(!definition||definition.category==='drone')continue;
  const rating=equipmentRating(definition);
  // A free socket or any weaker compatible part makes this a potential upgrade.
  if(mounts.some(slot=>{
   if(!equipmentFitsMount(definition,slot))return false;
   const current=OUTFIT_ITEMS[mountItemId(fit,slot)];
   return !current||rating>equipmentRating(current);
  }))continue;
  parts.push({id:item.id,value:equipmentSaleValue(player,item)});
 }
 return {open,parts,total:parts.reduce((sum,part)=>sum+part.value,0)};
}
export function sellJunk(player,{ids,total}){
 const quote=junkQuote(player);
 if(!quote.open)return {ok:false,code:'Equipment unavailable.'};
 // Revalidate the exact selection before removing anything. A stale sheet
 // must never sell newly acquired loot or pay twice for the same record.
 const selected=new Set(ids);
 const parts=quote.parts.filter(part=>selected.has(part.id));
 const credit=parts.reduce((sum,part)=>sum+part.value,0);
 if(!parts.length||parts.length!==ids.length||credit!==total)return {ok:false,code:'Item is no longer available.'};
 for(const {id} of parts){
  delete player.inventory.items[id];
  forgetEquipmentDefinition(id);
 }
 player.credits+=credit;
 refreshInventoryProjection(player);
 return {ok:true,count:parts.length,credit};
}
export function equipmentAction(player,action,{id,baseId,tier=1,mountId,stationId=player.dockedAt,offerId,world,holdShip}={}){
 if(!['buy','install','remove','store','carry','sell'].includes(action))return {ok:false,code:'Invalid equipment action.'};
 const droneRefit=['install','remove'].includes(action)&&Boolean(player.inventory?.items?.[id]?.droneUnitId);
 if((!player.dockedAt&&!droneRefit)||stationId!==player.dockedAt)return {ok:false,code:'Dock at a station to change equipment.'};
 if(stationId&&!dealerOpen(player))return {ok:false,code:'Equipment unavailable.'};
 normalizeEquipmentInventory(player);captureEquipmentAmmo(player);const draft=clone(player),inventory=draft.inventory;delete draft.prevPosition;delete draft.prevRotation;delete draft.turretRuntime;
 const accessible=item=>item&&(item.location.kind==='cargo'||item.location.kind==='station'&&item.location.stationId===stationId);
 let item=inventory.items[id],credit=0;
 if(action==='buy'){
  const offer=offerId?specialEquipmentOffers(player,stationId,world).find(entry=>entry.offerId===offerId):undefined;
  const base=BASE_OUTFIT_ITEMS[baseId];
  if(offerId ? !offer || offer.baseId!==baseId || offer.tier!==Number(tier)
      : !shopEquipmentStock(player,stationId,world).includes(base) || !shopItemTiers(base,stationId).includes(Number(tier)))
   return {ok:false,code:'Equipment unavailable.'};
  const type=BASE_OUTFIT_ITEMS[baseId].droneType,fleet=draft.droneFleet;
  if(type&&(Number(tier)!==1||!Number.isSafeInteger(fleet?.nextUnitId)||fleet.nextUnitId>=Number.MAX_SAFE_INTEGER))return {ok:false,code:'Equipment unavailable.'};
  const unitId=type?`drone-unit-${fleet.nextUnitId}`:undefined;
  const record=createEquipmentRecord(baseId,{id:unitId?droneInventoryId(unitId):undefined,tier:Number(tier),rarity:offer?.rarity??'common',affixes:offer?.affixes??[],rolls:offer?.rolls,location:{kind:'station',stationId}}),price=dealerPrice(player,OUTFIT_ITEMS[record.id].price);
  if(draft.credits<price){forgetEquipmentDefinition(record.id);return {ok:false,code:'Not enough credits.'};}
  record.purchasePrice=price;
  inventory.items[record.id]=record;draft.credits-=price;item=record;id=record.id;credit=-price;
  if(offer){inventory.shopPurchases??={};inventory.shopPurchases[offer.offerId]=true;}
  if(type){record.droneUnitId=unitId;fleet.nextUnitId++;fleet.unitsById[unitId]=createDroneUnit(unitId,type);fleet.lockerIds.push(unitId);}
 }else if(!item)return {ok:false,code:'Item is no longer available.'};
 const fit=draft.outfitting.loadouts[draft.shipId];
 const drone=item.droneUnitId?draft.droneFleet?.unitsById[item.droneUnitId]:undefined;
 if(item.droneUnitId&&!drone)return {ok:false,code:'Item is no longer available.'};
 if(drone&&['install','remove','store','carry','sell'].includes(action)&&drone.state!=='stowed')return {ok:false,code:'Drones are returning automatically.'};
 if(drone&&['install','remove'].includes(action)){
  if(action==='install'&&!accessible(item)&&!(item.location.kind==='installed'&&item.location.shipId===draft.shipId))return {ok:false,code:'Item is stored elsewhere.'};
  const slot=inventoryMounts(draft.shipId).find(s=>s.mount.id===(mountId??item.location.mountId)&&s.key==='droneBays');
  if(!slot)return {ok:false,code:'Select a mount.'};
  const bay=fit.droneBays[slot.index],fleet=draft.droneFleet;
  if(bay.unitIds.some(id=>fleet.unitsById[id]?.state!=='stowed'&&fleet.unitsById[id]))return {ok:false,code:'Drones are returning automatically.'};
  if(action==='remove'&&!bay.unitIds.includes(drone.id))return {ok:false,code:'Item is not installed here.'};
  for(const b of fit.droneBays)if(b.unitIds.includes(drone.id))b.unitIds=[null];
  for(const oldId of bay.unitIds)if(oldId&&oldId!==drone.id){fleet.lockerIds.push(oldId);const old=inventory.items[droneInventoryId(oldId)];if(old)old.location={kind:'cargo'};}
  delete bay.pendingMode;delete bay.pendingInventoryDrone;
  bay.unitIds=action==='install'?[drone.id]:[null];if(action==='install')bay.mode=drone.type;
  fleet.lockerIds=fleet.lockerIds.filter(value=>value!==drone.id);if(action==='remove'){fleet.lockerIds.push(drone.id);item.location=draft.dockedAt?{kind:'station',stationId}:{kind:'cargo'};}
 }else
 if(action==='install'){
  if(!accessible(item)&&!(item.location.kind==='installed'&&item.location.shipId===draft.shipId))return {ok:false,code:'Item is stored elsewhere.'};
  const slot=inventoryMounts(draft.shipId).find(s=>s.mount.id===mountId);if(!slot)return {ok:false,code:'Select a mount.'};
  const definition=OUTFIT_ITEMS[id],valid=equipmentFitsMount(definition,slot);
  if(!valid)return {ok:false,code:'This equipment does not fit this mount.'};
  const existing=exclusiveUtilityIndex(fit,definition);
  if(existing>=0 && existing!==slot.index && fit.utility[existing]!==id)
   return {ok:false,code:definition.activeDevice?'Replace the fitted active device.':'This utility can only be fitted once.'};
  for(const key of LOADOUT_KEYS)for(let i=0;i<fit[key].length;i++)if(fit[key][i]===id){fit[key][i]=null;draft.outfitting.factory[draft.shipId][key][i]=false;}
  const displaced=mountItemId(fit,slot);if(displaced&&inventory.items[displaced])inventory.items[displaced].location={kind:'station',stationId};
  const key=slot.key;
  fit[key][slot.index]=id;draft.outfitting.factory[draft.shipId][key][slot.index]=Boolean(item.factory);
 }else if(action==='remove'){
  if(item.location.kind!=='installed'||item.location.shipId!==draft.shipId)return {ok:false,code:'Item is not installed here.'};
  for(const key of LOADOUT_KEYS)for(let i=0;i<fit[key].length;i++)if(fit[key][i]===id){fit[key][i]=null;draft.outfitting.factory[draft.shipId][key][i]=false;}
  item.location={kind:'station',stationId};
 }else if(action==='store'||action==='carry'){
  if(!accessible(item))return {ok:false,code:'Remove the item before transferring it.'};item.location=action==='store'?{kind:'station',stationId}:{kind:'cargo'};
 }else if(action==='sell'){
  if(!accessible(item))return {ok:false,code:'Remove the item before selling it.'};const eligibility=equipmentSaleEligibility(draft,item);if(!eligibility.ok)return eligibility;
  credit=equipmentSaleValue(draft,item);draft.credits+=credit;delete inventory.items[id];
  if(drone){delete draft.droneFleet.unitsById[drone.id];draft.droneFleet.lockerIds=draft.droneFleet.lockerIds.filter(value=>value!==drone.id);}
 }
 refreshInventoryProjection(draft);
 if(['carry','install','remove'].includes(action)&&cargoMass(draft)>getEffectiveShipStats(holdShip?{...draft,shipId:holdShip}:draft).cargo+1e-6)return {ok:false,code:'Cargo hold is full.'};
 // An extension adds empty space. On removal keep excess paid ordnance
 // with its physical rack, sealed until the capacity grows again.
 const magazines={};
 for(const entry of mountedLauncherEntries(draft)){
  const rack=inventory.items[entry.itemId],capacity=entry.launcher.capacity;
  let rounds=rack?.rounds??0;
  if(rack && (rounds>capacity || rack.reserve)){
   const previous=rack.reserveCapacity??capacity;
   const returned=Math.min(rack.reserve??0,Math.max(0,capacity-previous));
   const spare=(rack.reserve??0)-returned+Math.max(0,rounds-capacity);
   rounds=rack.rounds=Math.min(capacity,rounds+returned);
   if(spare>0){rack.reserve=spare;rack.reserveCapacity=capacity;}
   else {delete rack.reserve;delete rack.reserveCapacity;}
  }
  magazines[entry.mount.id]={launcherId:entry.launcherId,rounds};
 }
 draft.launcherMagazines=magazines;
 normalizeLauncherMagazines(draft);const prevPosition=player.prevPosition,prevRotation=player.prevRotation;Object.assign(player,draft);if(prevPosition)player.prevPosition=prevPosition;if(prevRotation)player.prevRotation=prevRotation;
 if(action==='sell')forgetEquipmentDefinition(id);
 return {ok:true,id,credit,code:action==='buy'?'Purchased into station storage.':'Equipment updated.'};
}
export function receiveEquipment(player,record){
 migratePulseRecord(record);
 if(!record?.id||!record.id.startsWith('eq-')&&!record.id.startsWith('loot-')||!Object.hasOwn(BASE_OUTFIT_ITEMS,record.baseId)||player.inventory?.items?.[record.id])return {ok:false,code:'invalid-item'};
 registerInventoryDefinitions({items:{[record.id]:record}});
 const mass=OUTFIT_ITEMS[record.id].mass;if(cargoMass(player)+mass>getEffectiveShipStats(player).cargo+1e-6)return {ok:false,code:'cargo-full'};
 player.inventory??={version:1,items:{}};
 if(OUTFIT_ITEMS[record.id]?.droneType){
  const fleet=player.droneFleet;if(!Number.isSafeInteger(fleet?.nextUnitId)||fleet.nextUnitId>=Number.MAX_SAFE_INTEGER)return {ok:false,code:'invalid-fleet'};
  const id=`drone-unit-${fleet.nextUnitId++}`;fleet.unitsById[id]=createDroneUnit(id,OUTFIT_ITEMS[record.id].droneType);fleet.lockerIds.push(id);
  record={...clone(record),id:droneInventoryId(id),droneUnitId:id};
 }
 player.inventory.items[record.id]={...clone(record),factory:Boolean(record.factory),location:{kind:'cargo'}};refreshInventoryProjection(player);return {ok:true};
}
