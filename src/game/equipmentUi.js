import {storyCargo} from './storyCampaign.js';
import {crewHull} from './careerCrew.js';
import {shipModel,shipNumber,localFits} from './shipInstances.js';
import {PDC_TURRET,TRACKING_LASER,weaponForOutfit,launcherForOutfit} from './weapons.js';
import {modifiedWeapon,equipmentName,EQUIPMENT_RARITIES,resolveEquipmentDefinition,registerEquipmentDefinition,equipmentRating,equipmentAffixLines} from './equipmentCatalog.js';
import {OUTFIT_ITEMS,BASE_OUTFIT_ITEMS,shopEquipmentStock,shopItemTiers,exclusiveUtilityIndex} from './outfitting.js';
import {junkQuote,inventoryMounts,mountItemId,normalizeEquipmentInventory,specialEquipmentOffers,equipmentFitsMount,equipmentInstallMount,equipmentSaleEligibility,equipmentSaleValue} from './equipmentInventory.js';
import {getEffectiveShipStats,higherTierLoadFraction} from './shipStats.js';
import {cargoMass} from './economy.js';
import {dealerOpen,dealerPrice,COMMODITIES,LOCATIONS,SHIPS} from './data.js';
import {t} from './i18n.js';
import {DRONE_TYPES} from './droneData.js';
import {equipmentIcon,commodityIcon,dockEquipmentIcon} from './itemIcons.js';
import {magazineLabel,equipmentStatChanges,equipmentEffectStats,sustainedDps,previewOutfitting,runShipTotals,renderShipAfter} from './equipmentStatPresentation.js';
import {formatCredits} from './random.js';
import {uiIcon} from './uiIcons.js';

const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=(n,digits=1)=>Number(n??0).toFixed(digits).replace(/(\.\d*?[1-9])0+$|\.0+$/,'$1');
const button=(action,label,data='',disabled=false,cls='')=>`<button type="button" ${cls?`class="${cls}" `:''}data-inventory-action="${action}" ${data} ${disabled?'disabled':''}>${html(t(label))}</button>`;
const ROMAN=['','I','II','III','IV','V'];
const CATEGORY_GROUP={gun:'weapons',launcher:'weapons',turret:'turrets',drone:'drones'};
const groupOf=d=>CATEGORY_GROUP[d?.category]??'systems';
const GROUPS=[['weapons','Weapons'],['turrets','Turrets'],['systems','Systems'],['drones','Drones']];
const CATEGORY_LABEL={gun:'Gun',launcher:'Launcher',turret:'Turret',drone:'Drone'};
const quality=d=>Object.hasOwn(EQUIPMENT_RARITIES,d?.rarity)?d.rarity:'common';
const rarityStyle=d=>`data-rarity="${quality(d)}" style="--item-color:var(--loot-${quality(d)})"`;
const itemName=d=>equipmentName(d);
const itemLabel=d=>equipmentName(d,{affixes:false});
const flight=d=>!d?undefined:d.category==='turret'?modifiedWeapon(d.turretKind==='pdc'?PDC_TURRET:TRACKING_LASER,d):weaponForOutfit(d.id)??launcherForOutfit(d.id);
const tabLabels={cargo:'Aboard',storage:'Station storage',shop:'SHOP',remote:'Other stations',loot:'Loot'};
const SORT_LABELS={name:'Name',tier:'Tier',mass:'Mass',rating:'Rating ↓',price:'Price ↑'};
function compareItems(a,b,sort){
 const left=OUTFIT_ITEMS[a.id],right=OUTFIT_ITEMS[b.id];
 if(sort==='mass')return left.mass-right.mass;
 if(sort==='tier')return right.tier-left.tier;
 if(sort==='price')return left.price-right.price;
 if(sort==='rating')return (right.category==='drone'?0:equipmentRating(right))-(left.category==='drone'?0:equipmentRating(left));
 return left.name.localeCompare(right.name);
}

export function renderJunkKey(player){
 const {parts,total,open}=junkQuote(player);
 if(!parts.length)return '';
 return `<button type="button" class="sell-junk sx-btn sx-btn-secondary" data-ui-command="sell-junk" aria-haspopup="dialog" ${open?'':'disabled'}>
  <span>${t('Sell junk')} · ${parts.length}</span><small>${formatCredits(total)}</small>${open?'':`<span>${t('Outfitter closed')}</span>`}</button>`;
}

function updateJunkSale(ui){
 const {dialog,parts}=ui.junkSale;
 const selected=parts.filter(part=>!ui.save.player.inventory.items[part.id]?.keep);
 const total=selected.reduce((sum,part)=>sum+part.value,0);
 const confirm=dialog.querySelector('[data-ui-command="confirm-junk"]');
 dialog.querySelector('.sx-chip b').textContent=selected.length;
 confirm.disabled=!selected.length;
 confirm.innerHTML=`<span>${t(selected.length===1?'Sell 1 part':'Sell {count} parts',{count:selected.length})}</span><small>${formatCredits(total)}</small>`;
 return {ids:selected.map(part=>part.id),total};
}

export function handleJunkSale(ui,command,element){
 if(command==='sell-junk'){
  const {open,parts}=junkQuote(ui.save.player);
  if(!open||!parts.length||ui.junkSale?.dialog.isConnected)return;
  const dialog=document.createElement('dialog');
  dialog.id='junk-sale';
  dialog.className='sx-panel';
  dialog.setAttribute('aria-labelledby','junk-title');
  dialog.innerHTML=`<header class="sx-panel-head"><h3 id="junk-title">${t('Sell junk')}</h3><span class="sx-spacer"></span><span class="sx-chip">${uiIcon('equipment',18)}<b></b></span></header>
   <div class="sx-scroll sx-list">${parts.map(({id,value})=>{
    const d=OUTFIT_ITEMS[id];
    return `<button type="button" class="sx-row" data-ui-command="junk-keep" data-item-id="${html(id)}" aria-pressed="false" ${rarityStyle(d)}>
     <span class="sx-row-icon">${dockEquipmentIcon(d)}</span>
     <span class="sx-row-main"><b>${html(itemName(d))}</b><small>${t(EQUIPMENT_RARITIES[quality(d)].name)}</small></span>
     <span class="junk-bid"><span class="sx-price">${formatCredits(value)}</span><span class="sx-filter">${t('Keep')}</span></span>
    </button>`;
   }).join('')}</div>
   <footer><button type="button" class="sx-btn sx-btn-secondary" data-ui-command="cancel-junk">${t('CANCEL')}</button>
    <button type="button" class="sx-btn sx-btn-primary" data-ui-command="confirm-junk" autofocus></button></footer>`;
  ui.junkSale={dialog,parts};
  updateJunkSale(ui);
  // Let the native dialog handle Tab and Escape before the flight bindings.
  dialog.addEventListener('keydown',event=>{
   if(event.key==='Tab'||event.key==='Escape')event.stopPropagation();
   if(event.repeat&&(event.key==='Enter'||event.key===' ')){
    event.preventDefault();
    event.stopPropagation();
   }
  });
  dialog.addEventListener('close',()=>{
   dialog.remove();
   ui.junkSale=undefined;
   ui.refreshDock(ui.save);
   const dock=ui.root.querySelector('#dock-screen');
   (dock.querySelector('.sell-junk:enabled')??dock.querySelector('.sx-tab.is-active'))?.focus({preventScroll:true});
  },{once:true});
  ui.root.querySelector('#dock-screen').append(dialog);
  dialog.showModal();
  return;
 }
 const dialog=ui.junkSale?.dialog;
 if(!dialog?.open||!dialog.contains(element))return;
 if(command==='junk-keep'){
  const result=ui.actions.inventoryCommand('keep',{id:element.dataset.itemId});
  if(result.ok){
   element.setAttribute('aria-pressed',result.keep);
   updateJunkSale(ui);
  }
  return;
 }
 if(command==='confirm-junk'){
  const sale=updateJunkSale(ui);
  if(!sale.ids.length)return;
  const result=ui.actions.inventoryCommand('sell-junk',sale);
  if(!result.ok)ui.showToast(t(result.code),'warning',3400,t('NO SALE'));
  else if(sale.ids.includes(ui.inventoryItemId))ui.inventoryItemId=undefined;
 }
 dialog.close();
}

// One socket per real mount, in loadout order. The selected socket is the
// destination for every offer in the adjacent list.
const socketIcons={guns:'equipment', launchers:'missile', turrets:'weapons', utility:'gear', droneBays:'drones'};
function fittingChanges(player,slot,installed,part){
 const a=flight(installed),b=flight(part);
 if(b)return [
  ['Damage',a?.damageFlat??a?.damage,b.damageFlat??b.damage],
  b.id==='prox'?['Blast radius (km)',a?.splashRadius,b.splashRadius]:['Range (km)',a?.range??a?.lockRange,b.range??b.lockRange],
  ['Energy',a?.energyCost,b.energyCost,true]
 ].map(([label,before,after,lower])=>({label,before,after,improved:lower?after<before:after>before}));
 if(slot.key==='droneBays'){
  const hp=d=>DRONE_TYPES[d?.droneType]?.maxHull;
  return [{label:'Hull',before:hp(installed),after:hp(part),improved:hp(part)>hp(installed)}];
 }
 const preview=previewOutfitting(player,[slot],part.id);
 return preview?equipmentStatChanges(getEffectiveShipStats(player),getEffectiveShipStats({...player,outfitting:preview}),part):[];
}

const mountLabel=s=>t(s.key==='guns'?'Gun':s.key==='launchers'?'Missile':s.key==='turrets'?'Turret':s.key==='droneBays'?'Drone bay':'Utility')+' '+(s.index+1);

function equipmentShop(ui,player){
 const owner=ui.save.player;
 const shop=[];
 for(const base of shopEquipmentStock(owner,owner.dockedAt,ui.save.world))for(const tier of shopItemTiers(base,owner.dockedAt)){
  const id=`shop-${base.id}-${tier}`,definition=resolveEquipmentDefinition(base,{id,baseId:base.id,tier,rarity:'common',affixes:[]});
  registerEquipmentDefinition(id,definition);shop.push({id,baseId:base.id,tier,shop:true});
 }
 for(const offer of specialEquipmentOffers(player,player.dockedAt,ui.save.world)){
  const id=`shop-special-${offer.offerId}`,base=BASE_OUTFIT_ITEMS[offer.baseId];
  registerEquipmentDefinition(id,resolveEquipmentDefinition(base,{id,...offer}));shop.push({id,...offer,shop:true});
 }
 return shop;
}

function fittingSelection(ui,player,fit,mounts,owned,shop){
 const slot=mounts.find(s=>s.mount.id===ui.inventoryMountId)??mounts[0];
 ui.inventoryMountId=slot.mount.id;
 const installedId=mountItemId(fit,slot),installed=OUTFIT_ITEMS[installedId];
 const local=owned.filter(r=>r.location.kind==='cargo'||r.location.kind==='station'&&r.location.stationId===player.dockedAt);
 const stock=local.concat(shop).filter(r=>equipmentFitsMount(OUTFIT_ITEMS[r.id],slot));
 const picked=stock.find(r=>r.id===ui.inventoryItemId);
 const part=picked&&OUTFIT_ITEMS[picked.id];
 const rows=stock.map(r=>{
  const d=OUTFIT_ITEMS[r.id];
  const source=r.shop?formatCredits(dealerPrice(player,d.price)):t(r.location.kind==='cargo'?'CARGO':'STORAGE');
  return `<button class="sx-row" data-inventory-id="${html(r.id)}" ${rarityStyle(d)} aria-pressed="${r===picked}">${dockEquipmentIcon(d)}<span>${html(itemName(d))}</span><b>${source}</b></button>`;
 }).join('');
 let actions='',info='';
 if(part){
  const exclusive=exclusiveUtilityIndex(fit,part);
  const replace=exclusive>=0?mounts.find(s=>s.key==='utility'&&s.index===exclusive):slot;
  const mount=`data-mount-id="${replace.mount.id}"`;
  if(picked.shop){
   const cost=dealerPrice(player,part.price);
   const attrs=`${mount} data-base-id="${picked.baseId}" data-tier="${picked.tier}" ${picked.offerId?`data-offer-id="${html(picked.offerId)}"`:''}`;
   actions=`<button class="sx-btn sx-btn-primary" data-inventory-action="buy-install" ${attrs} ${cost>player.credits?'disabled':''}>${t('Buy & fit')}<b>${formatCredits(cost)}</b></button>`;
  }else{
   const key=`data-item-id="${html(picked.id)}"`;
   actions=button('install','Install',mount+' '+key,false,'sx-btn sx-btn-primary');
   if(!picked.keep&&equipmentSaleEligibility(player,picked).ok)
    actions+=button('sell',t('Sell')+' · '+formatCredits(equipmentSaleValue(player,picked)),key,false,'sx-btn sx-btn-secondary');
  }
  const previous=OUTFIT_ITEMS[mountItemId(fit,replace)];
  const changes=fittingChanges(player,replace,previous,part).filter(c=>Number.isFinite(c.after)&&c.before!==c.after).slice(0,2);
  if(changes.length)info=`<div class="fit-deltas">${changes.map(c=>
   `<span>${html(t(c.label))}<b class="${c.before==null?'':c.improved?'is-better':'is-worse'}">${c.before==null?'':'<s>'+number(c.before)+'</s> → '}${number(c.after)}</b></span>`
  ).join('')}</div>`;
  if(previous)info+=`<small>${replace!==slot?mountLabel(replace)+' · ':''}${html(itemLabel(previous))} → ${t(slot.key==='droneBays'?'CARGO':'STORAGE')}</small>`;
 }else if(installed){
  const stored=local.find(r=>r.id===ui.fittingReceipt);
  info=stored?`<small role="status">${html(itemLabel(OUTFIT_ITEMS[stored.id]))} → ${t(stored.location.kind==='cargo'?'CARGO':'STORAGE')}</small>`
   :`<small>${t('Choose a replacement or inspect the fitted part.')}</small>`;
 }
 const detail=(part||installed)?button('inspect','Details','',false,'sx-btn sx-btn-secondary'):'';
 const readout=`<b>${mountLabel(slot)}</b><span>${installed?html(itemLabel(installed)):t('EMPTY')}</span>`;
 const stockHtml=`${installed?`<button class="sx-row fitted-row" data-inventory-action="inspect" data-item-id="${html(installedId)}" aria-pressed="${!picked}">${dockEquipmentIcon(installed)}<span>${html(itemLabel(installed))}</span><b>${t('Fitted')}</b></button>`:''}
    ${rows||`<p class="sx-hint">${t('No compatible items.')}</p>`}`;
 const showing=part||installed;
 if(showing?.activeDevice){
  const shield=showing.effects.shieldPulse>0;
  const touch=globalThis.matchMedia?.('(pointer:coarse)').matches;
  info+=`<small class="fit-trigger">${uiIcon(shield?'shieldPulse':'radarDecoy',16)} ${touch?t(shield?'Tap to divert energy to shields':'Tap to launch a decoy, then turn away'):t(shield?'U · Divert energy to shields':'U · Launch decoy and turn away')}</small>`;
 }else if(showing?.weaponId==='prox'){
  info+=`<small class="fit-trigger">${uiIcon('proxCharge',16)} ${t('PROX · Drop behind you')}</small>`;
 }else if(showing?.effects.vectorThrust){
  info+=`<small>${t('Boost through a turn with flight assist on.')}</small>`;
 }else if(showing?.effects.missileSlots||showing?.effects.torpedoSlots){
  const tubes=Boolean(showing.effects.torpedoSlots);
  const matches=fit.launchers.some(id=>{const rack=launcherForOutfit(id);return rack&&rack.id!=='prox'&&(rack.id==='torpedo')===tubes;});
  info+=`<small>${t(!matches?'No matching launcher fitted.':'Rearm to fill the extra space.')}</small>`;
 }
 const inspection=showing?`<div class="fit-inspection" ${rarityStyle(showing)}>
    ${dockEquipmentIcon(showing,'fit-part')}
    <div class="fit-summary"><strong>${html(itemLabel(showing))}</strong>${info}</div>
   </div>`:'';
 const orderHtml=`${ui.inventoryNotice?`<p role="status" class="sx-hint is-danger">${html(t(ui.inventoryNotice))}</p>`:inspection}
    <div class="fit-actions">${actions}${detail}</div>`;
 return {slot,readout,stockHtml,orderHtml,atRest:!part};
}

function renderFittingBay(ui,player,fit,mounts,owned,shop){
 const ship=SHIPS[shipModel(player.shipId)];
 const {slot,readout,stockHtml,orderHtml,atRest}=fittingSelection(ui,player,fit,mounts,owned,shop);
 const slots=mounts.map(s=>{
  const d=OUTFIT_ITEMS[mountItemId(fit,s)];
  const label=html(mountLabel(s)+' · '+(d?itemName(d):t('EMPTY')));
  return `<button data-inventory-mount="${s.mount.id}" aria-pressed="${s===slot}" title="${label}" aria-label="${label}">
    ${d?dockEquipmentIcon(d):uiIcon(socketIcons[s.key],24)}<small>${s.index+1}</small></button>`;
 }).join('');
 return `<section class="fitting-bay sx-yard" data-inventory-view="bay">
  <section class="ship-showroom-stage sx-panel">
   <div class="ship-silhouette ship-silhouette-large" data-hangar data-variant="${ship.variant}" role="img" aria-label="${html(ship.name)}">
    <span class="fit-pin" data-group="${slot.key}" data-index="${slot.index}" hidden></span>
   </div>
   <div class="ship-stage-title"><h3>${html(ship.name+shipNumber(player.shipId))}</h3></div>
   <div class="socket-readout">${readout}</div>
  </section>
  <nav class="fit-slots" aria-label="${t('INSTALLED EQUIPMENT')}">${slots}</nav>
  <section class="sx-panel fit-rail">
   <nav class="bay-nav" aria-label="${t('Inventory section')}">
    <span aria-current="page">${uiIcon('repair',19)}${t('Fitting')}</span>
    <button data-inventory-action="tab" data-tab="shop">${t('SHOP')}</button>
    <button data-inventory-action="locker">${uiIcon('cargo',19)}${t('Inventory')}</button>
   </nav>
   <div class="fit-stock sx-scroll">${stockHtml}</div>
   <div class="fit-order ${atRest?'at-rest':''}">${orderHtml}</div>
  </section>
 </section>`;
}

export function renderEquipmentInventory(ui,{embedded=false}={}){
 const owner=ui.save.player;
 const choices=owner.dockedAt?localFits(owner):[owner.shipId];
 if(!choices.includes(ui.fitShip))ui.fitShip=owner.shipId;
 const player=ui.fitShip===owner.shipId?owner:crewHull(owner,ui.fitShip);
 if(player.dockedAt&&!dealerOpen(player))return '<p class="sx-hint">'+t('Equipment unavailable.')+'</p>';
 normalizeEquipmentInventory(player);
 const fit=player.outfitting.loadouts[player.shipId],stats=getEffectiveShipStats(player),mounts=inventoryMounts(player.shipId);
 let selectedMount=mounts.find(m=>m.mount.id===ui.inventoryMountId);const docked=Boolean(player.dockedAt);
 const wreck=!docked?ui.save.world.combatWrecks?.[player.currentTargetId]:undefined;
 const orphans=!docked?(ui.actions?.orphanDrones?.()??[]):[];
 const owned=Object.values(player.inventory.items);
 const remote=owned.filter(i=>i.location.kind==='station'&&i.location.stationId!==player.dockedAt);
 const tabs=['cargo',...(docked?['storage','shop',...(remote.length?['remote']:[])]:wreck||orphans.length?['loot']:[])];
 const view=tabs.includes(ui.inventoryTab)?ui.inventoryTab:!docked&&wreck?'loot':'cargo';
 const firstSalvage=view==='loot'&&wreck?.scanned&&!ui.inventoryFreight?wreck.contents.find(e=>e.item)?.item.id:undefined;
 const selectedId=ui.inventoryItemId??firstSalvage;
 const shop=docked&&(view==='shop'||ui.fittingBay&&!embedded)?equipmentShop(ui,player):[];
 if(ui.fittingBay&&docked&&!embedded&&player===owner&&mounts.length)
  return renderFittingBay(ui,player,fit,mounts,owned,shop);
 if(view==='remote'||view==='loot')selectedMount=undefined;
 const compatible=item=>view!=='shop'||!selectedMount||equipmentFitsMount(item,selectedMount);
 const candidates=view==='shop'?shop:owned.filter(i=>view==='cargo'?i.location.kind==='cargo':view==='storage'?i.location.kind==='station'&&i.location.stationId===player.dockedAt:view==='remote'?i.location.kind==='station'&&i.location.stationId!==player.dockedAt:false);
 const presentGroups=GROUPS.filter(([g])=>candidates.some(r=>compatible(OUTFIT_ITEMS[r.id])&&groupOf(OUTFIT_ITEMS[r.id])===g));
 const category=presentGroups.some(([g])=>g===ui.inventoryCategory)?ui.inventoryCategory:'all';
 const visible=candidates.filter(r=>compatible(OUTFIT_ITEMS[r.id])&&(category==='all'||groupOf(OUTFIT_ITEMS[r.id])===category)).sort((a,b)=>compareItems(a,b,ui.inventorySort));
 const lootEntry=view==='loot'&&wreck?.scanned?wreck.contents.find(e=>e.item?.id===selectedId):undefined;
 const record=view==='loot'?(lootEntry?{...lootEntry.item,loot:true}:undefined)
  :candidates.find(i=>i.id===selectedId)??owned.find(i=>i.id===selectedId&&i.location.kind==='installed'&&i.location.shipId===player.shipId);
 const item=record?OUTFIT_ITEMS[selectedId]:undefined;
 const canInstall=(docked||item?.category==='drone')&&item&&!record.shop&&!record.loot&&(record.location.kind==='cargo'||record.location.kind==='station'&&record.location.stationId===player.dockedAt);
 if(canInstall)selectedMount=mounts.find(s=>s.key==='droneBays'&&fit.droneBays[s.index]?.pendingInventoryDrone?.id===record.id)??equipmentInstallMount(player,item,ui.inventoryFitExplicit||item.category!=='drone'?ui.inventoryMountId:undefined);
 else if(record?.location?.kind==='installed')selectedMount=mounts.find(s=>s.mount.id===record.location.mountId)??selectedMount;

 const fitTag=d=>{if(view==='remote'||!docked&&view!=='loot'||!d)return '';const free=mounts.some(m=>equipmentFitsMount(d,m)&&!mountItemId(fit,m)),any=mounts.some(m=>equipmentFitsMount(d,m));return free?`<em class="inventory-fit is-free">${t('Free mount')}</em>`:any?`<em class="inventory-fit is-swap">${t('Replace')}</em>`:`<em class="inventory-fit">${t('No mount')}</em>`;};
 // Upgrade arrows compare against the weakest fitted copy of the same hardware.
 const fittedRating={};for(const key of ['guns','launchers','turrets','utility'])for(const id of fit[key]??[]){const d=id&&OUTFIT_ITEMS[id];if(d&&d.category!=='drone'){const base=d.baseId??d.id,value=equipmentRating(d);fittedRating[base]=Math.min(fittedRating[base]??Infinity,value);}}
 const ratingMark=(r,d)=>{if(!d||d.category==='drone')return '';const value=equipmentRating(d),fitted=fittedRating[d.baseId??d.id],up=r.location?.kind!=='installed'&&fitted!=null&&value>fitted;return `<i class="inventory-rating ${up?'is-up':''}" title="${html(t('Rating')+(up?' · '+t('Upgrade'):''))}">${up?'▲':''}${value}</i>`;};

 // Offline flight can inspect new salvage before the art has been cached.
 const offline=globalThis.navigator?.onLine===false;
 const partArt=offline?equipmentIcon:dockEquipmentIcon;
 const card=r=>{
  const d=OUTFIT_ITEMS[r.id],rare=EQUIPMENT_RARITIES[quality(d)];
  const tag=view==='remote'?html(LOCATIONS[r.location.stationId]?.shortName??r.location.stationId)
   :r.shop?formatCredits(dealerPrice(player,d.price)):number(d.mass)+' '+t('MASS');
  return `<button type="button" class="inventory-item rack-slot ${r.id===selectedId?'selected':''}" ${rarityStyle(d)} aria-label="${html(itemName(d)+', '+t(rare.name))}" aria-pressed="${r.id===selectedId}" draggable="${!r.shop&&!r.loot}" data-inventory-id="${html(r.id)}">
   <span class="rack-art">${partArt(d)}${ratingMark(r,d)}${r.keep?'<i class="rack-kept">◆</i>':''}</span>
   <b>${html(itemLabel(d))}</b><span class="rack-tag"><small>${tag}</small>${fitTag(d)}</span>
  </button>`;
 };
 // Freight and sealed parcels have no equipment ID. Their keys are only
 // for the presentation layer, never passed to an equipment transaction.
 const freight=[];
 if(view==='cargo'){
  for(const [id,n] of Object.entries(player.cargo??{})){
   if(COMMODITIES[id]&&n>0)freight.push({id,key:id,n});
  }
  if(player===owner)for(const [id,n] of Object.entries(ui.save.story?.ch1.cargo??{}))
   freight.push({key:'story-'+id,n,name:t(storyCargo[id]),sealed:true});
  for(const [i,c] of (player.sealedCargo??[]).entries())
   freight.push({key:'sealed-'+i,n:c.units,name:c.label,sealed:true});
 }else if(view==='loot'&&wreck?.scanned){
  for(const [i,e] of wreck.contents.entries()){
   if(e.item)continue;
   if(e.kind==='cargo')freight.push({key:'wreck-'+i,id:e.commodity,n:e.quantity,name:storyCargo[e.commodity]&&t(storyCargo[e.commodity])});
   else freight.push({key:'wreck-'+i,drone:e.type,n:1,name:t(e.type+' drone')});
  }
 }
 const lot=(!item&&!selectedMount&&category==='all')?(freight.find(c=>c.key===ui.inventoryFreight)??freight[0]):undefined;
 const cargoName=c=>c.name??t(COMMODITIES[c.id]?.name??'CARGO');
 const crate=(c,large=false)=>{
  if(c.drone){
   const drone=Object.values(BASE_OUTFIT_ITEMS).find(d=>d.droneType===c.drone);
   if(drone)return partArt(drone,large?'inventory-detail-art':'');
  }
  const key=COMMODITIES[c.id]?.id??'electronics';
  if(offline)return commodityIcon(key,large?'inventory-detail-art':'');
  return `<img class="item-icon commodity-icon ${large?'inventory-detail-art':''}" data-commodity-icon="${html(key)}" src="./art/dock/${key}${large?'':'-small'}.webp" alt="">`;
 };
 const cargoSummary=category==='all'?freight.map(c=>`<button type="button" class="rack-slot inventory-commodity ${lot===c?'selected':''} ${COMMODITIES[c.id]?.legal===false?'is-illegal':''}" data-inventory-action="freight" data-freight="${html(c.key)}" aria-pressed="${lot===c}">
  <span class="rack-art">${crate(c)}<i class="rack-count">×${number(c.n)}</i></span><b>${html(cargoName(c))}</b>
  <span class="rack-tag">${c.sealed?t('MISSION CARGO'):COMMODITIES[c.id]?number(c.n*COMMODITIES[c.id].mass)+' '+t('MASS'):t('Drone')}</span>
 </button>`).join(''):'';
 let demand=0;
 for(const id of [...fit.guns,...fit.launchers,...fit.turrets].filter(Boolean)){const w=flight(OUTFIT_ITEMS[id]);if(w){const interval=w.burstSize?((w.shotInterval??w.cooldown)*w.burstSize+(w.burstPause??0))/w.burstSize:w.cooldown;if(interval>0)demand+=(w.energyCost??0)/interval;}}
 const budgetMarkup=`<dl class="inventory-readouts"><div><dt>${t('Energy capacity')}</dt><dd>${number(stats.energyCapacity)}</dd></div><div><dt>${t('Energy regeneration')}</dt><dd>${number(stats.reactorOutput)}/s</dd></div>${stats.overTierLoad>0?`<div class="power-demand-high"><dt>${t('Higher-tier load')}</dt><dd>−${number(stats.overTierLoad)}/s</dd></div>`:''}<div class="${demand>stats.reactorOutput?'power-demand-high':''}"><dt>${t('Weapon draw')}</dt><dd>${number(demand)}/s</dd></div><div><dt>${t('Cargo')}</dt><dd>${number(cargoMass(player))}/${number(stats.cargo)}</dd></div></dl>`;

 const close=view==='loot'?'':button('close-detail','×',`aria-label="${html(t('Items'))}" title="${html(t('Items'))}"`,false,'inventory-close');
 const inspection=(art,name,meta,buttons,caption)=>`<section class="inventory-identity">
  <div class="bench-stage">${art}</div>
  <div class="bench-label">
   <div class="bench-tools">${buttons}</div>
   <h3>${html(name)}</h3>
   <div class="inventory-meta">${meta}</div>
   <small>${html(caption)}</small>
  </div>
 </section>`;

 let panel='';
 if(item){
  const buyMount=record.shop&&docked&&item.category!=='drone'?equipmentInstallMount(player,item,ui.inventoryMountId):undefined;
  // A shop item compares against the mount Buy & install would fill.
  const showProjection=item.category!=='drone'&&(record.shop||record.loot||['cargo','station'].includes(record.location?.kind)&&view!=='remote');
  const cmpMount=buyMount??(selectedMount&&equipmentFitsMount(item,selectedMount)?selectedMount:undefined)
   ??(showProjection?mounts.find(slot=>equipmentFitsMount(item,slot)):undefined);
  const old=cmpMount?OUTFIT_ITEMS[mountItemId(fit,cmpMount)]:undefined;
  const preview=cmpMount&&item.category!=='drone'?previewOutfitting(player,[cmpMount],item.id):undefined;
  const shipAfter=showProjection?(preview?renderShipAfter(runShipTotals(player),runShipTotals(player,preview),{career:true}):`<p class="inventory-hint">${html(t('This ship has no compatible mount.'))}</p>`):'';
  const w=flight(item),before=flight(old),rare=EQUIPMENT_RARITIES[quality(item)];
  const stat=(label,a,b,digits=1,lowerBetter=false)=>{const same=a==null||item.id===old?.id,diff=same?0:(b??0)-(a??0),cls=same||Math.abs(diff)<1e-6?'':(lowerBetter?diff<0:diff>0)?'is-better':'is-worse',max=Math.max(a??0,b??0)*1.15||1;return `<div class="inventory-stat ${cls}"><span>${html(t(label))}</span><b>${same?'':`<small>${number(a,digits)} → </small>`}${number(b,digits)}${cls?`<em>${diff>0?'+':'−'}${number(Math.abs(diff),digits)}</em>`:''}</b><i class="inventory-stat-bar" aria-hidden="true" style="--a:${((a??0)/max*100).toFixed(1)}%;--b:${((b??0)/max*100).toFixed(1)}%"></i></div>`;};
  let values='';
  if(item.category==='drone'){
   const d=DRONE_TYPES[item.droneType],unit=player.droneFleet?.unitsById[record.droneUnitId];
   values=stat('Hull',undefined,unit?.hull??d.maxHull)+stat('Range',undefined,item.droneType==='repair'?200:item.droneType==='mining'?100:300);
   if(item.droneType==='mining')values+=stat('Yield per trip',undefined,d.payloadUnits)+stat('Mining time',undefined,d.cutSecondsPerUnit);
   if(item.droneType==='repair')values+=stat('Repair per second',undefined,d.repairRate);
   if(selectedMount&&fit.droneBays[selectedMount.index]?.pendingInventoryDrone)values+=`<p role="status">${t('Drones are returning automatically.')}</p>`;
  }else if(w?.id==='prox'){
   values=stat('Damage',undefined,w.damageFlat)+stat('Blast radius (km)',undefined,w.splashRadius)+stat('Lifetime (s)',undefined,w.life);
  }else if(item.category==='launcher'&&w){
   values=['shield','hull'].map(surface=>`<div class="inventory-stat"><span>${t(surface==='shield'?'Shield damage':'Hull damage')}</span><b>${magazineLabel(w,surface)}</b></div>`).join('')
    +stat('Lock time (s)',before?.lockTime,w.lockTime,2,true)
    +stat('Seeker cone (°)',before?.seekerCone,w.seekerCone)
    +stat('Range (km)',before?.lockRange,w.lockRange);
  }else if(w){const dps=sustainedDps(w);values=(dps!=null?stat('Damage per second',before?sustainedDps(before):undefined,dps):'')+stat('Damage',before?(before.damageFlat??before.damage):undefined,(w.damageFlat??w.damage))+stat('Energy per shot',before?.energyCost,w.energyCost,1,true)+stat('Shot interval',before?.cooldown??before?.shotInterval,w.cooldown??w.shotInterval,3,true)+stat('Range',before?.range??before?.lockRange,w.range??w.lockRange);if((w.gunneryAccuracy??1)!==1||(before?.gunneryAccuracy??1)!==1)values+=stat('Aim correction',before?(before.gunneryAccuracy??1)*100:undefined,(w.gunneryAccuracy??1)*100);}
  else if(cmpMount?.key==='utility'){
   const after=getEffectiveShipStats({...player,outfitting:preview});
   for(const row of equipmentStatChanges(stats,after,item,true)){
    const changed=item.id!==old?.id&&Math.abs(row.after-row.before)>1e-6,max=Math.max(row.before,row.after)*1.15||1;
    values+=`<div class="inventory-stat ${changed?(row.improved?'is-better':'is-worse'):''}" data-stat="${row.key}"><span>${html(t(row.label))}</span><b>${item.id===old?.id?'':`<small>${number(row.before)} → </small>`}${number(row.after)}${row.unit?`<small class="stat-unit">${row.unit}</small>`:''}${changed?`<em>${row.after>row.before?'+':'−'}${number(Math.abs(row.after-row.before))}</em>`:''}</b><i class="inventory-stat-bar" aria-hidden="true" style="--a:${(row.before/max*100).toFixed(1)}%;--b:${(row.after/max*100).toFixed(1)}%"></i></div>`;
   }
  }else values=equipmentEffectStats(item).map(row=>`<div class="inventory-stat ${(row.lowerBetter?row.value<0:row.value>0)?'is-better':(row.lowerBetter?row.value>0:row.value<0)?'is-worse':''}" data-stat="${row.key}"><span>${html(t(row.label))}</span><b>${row.value>0?'+':''}${number(row.value)}${row.unit}</b></div>`).join('')||`<p class="inventory-hint">${html(t('Select a mount.'))}</p>`;
  if(item.category!=='drone')values=stat('Rating',old&&old.category!=='drone'?equipmentRating(old):undefined,equipmentRating(item),0)+values;
  const affixLines=equipmentAffixLines(item);
  const modifiers=affixLines.length||item.trait?`<section class="inventory-affixes"><span class="sx-label">${t('Modifiers')}</span><ul>${affixLines.map(a=>`<li data-affix="${html(a.id)}"><b>${html(a.name)}</b><span>${html(a.text)}</span><i class="inventory-roll" aria-hidden="true" style="--q:${Math.round(a.quality*100)}%"></i></li>`).join('')}</ul>${item.trait?`<p class="inventory-trait"><b>★ ${html(t('Legendary trait'))}</b><span>${html(t(item.trait))}</span></p>`:''}</section>`:'';
  const tierLoad=higherTierLoadFraction(item.tier,SHIPS[shipModel(player.shipId)]?.tier);
  if(tierLoad)values+=`<p class="inventory-hint">${html(t('Higher-tier load: up to −{amount}/s.',{amount:number((SHIPS[shipModel(player.shipId)]?.reactorOutput??0)*tierLoad)}))}</p>`;
  let actions='',warning='';
  if(record.loot)actions=`<p class="inventory-hint">${t('Fly over dropped loot to collect it.')}</p>`;
  else if(record.shop){
   // Buy & install in one key when a mount can take it (the chosen mount, else a free one).
   const offer=`data-base-id="${html(record.baseId)}" data-tier="${record.tier}" ${record.offerId?`data-offer-id="${html(record.offerId)}"`: ''}`,price=dealerPrice(player,item.price),poor=player.credits<price;
   if(buyMount){const occupied=OUTFIT_ITEMS[mountItemId(fit,buyMount)];actions=button('buy-install',`${t(occupied?'Buy & replace':'Buy & install')} · ${mountLabel(buyMount)} · ${number(price)} CR`,`${offer} data-mount-id="${html(buyMount.mount.id)}"`,poor,'sx-btn sx-btn-primary inventory-buy-install')+button('buy',`${t('Buy only')} · ${number(price)} CR`,offer,poor,'sx-btn sx-btn-ghost');if(occupied)warning=t('Replaces {item}. The old item stays in station storage.',{item:itemLabel(occupied)});}
   else actions=button('buy',`${t('BUY')} · ${number(price)} CR`,offer,poor,'sx-btn sx-btn-primary');
  }
  else if(docked||item.category==='drone'){
   const pendingDrone=item.category==='drone'&&selectedMount&&fit.droneBays[selectedMount.index]?.pendingInventoryDrone;
   if(record.location.kind==='installed'){
    actions=button('remove','Remove',`data-item-id="${html(record.id)}"`,Boolean(pendingDrone),'sx-btn sx-btn-secondary');
    if(docked&&!embedded)actions+=button('tab','SHOP','data-tab="shop"',false,'sx-btn sx-btn-ghost');
   }

   else if(record.location.kind==='cargo'||record.location.kind==='station'&&record.location.stationId===player.dockedAt){
    const choices=mounts.filter(s=>equipmentFitsMount(item,s));
    const key=`data-item-id="${html(record.id)}"`;
    if(selectedMount){
     actions+=button('install',`${t(old?'Replace':'Install')} · ${mountLabel(selectedMount)}`,`${key} data-mount-id="${html(selectedMount.mount.id)}"`,Boolean(pendingDrone),'sx-btn sx-btn-primary');
     if(old)warning=t(item.category==='drone'?'Replaces {item}. The old drone stays in cargo.':'Replaces {item}. The old item stays in station storage.',{item:itemLabel(old)});
    }
    if(!choices.length)warning=t('This ship has no compatible mount.');
    else if(!selectedMount||choices.length>1){
     const rows=choices.map(s=>{
      const d=OUTFIT_ITEMS[mountItemId(fit,s)];
      return `<button data-inventory-action="fit-mount" data-mount-id="${html(s.mount.id)}" aria-pressed="${s.mount.id===selectedMount?.mount.id}">
       ${d?partArt(d):uiIcon('plus',18)}<span>${mountLabel(s)}</span><b>${d?html(itemLabel(d)):t('EMPTY')}</b></button>`;
     }).join('');
     actions+=`<details class="inventory-mount-picker ${selectedMount?'alternate':''}"><summary aria-label="${t(selectedMount?'Choose another mount':'Choose a mount')}"><span>${selectedMount?'▾':t('Fit…')}</span><span>${t('CANCEL')}</span></summary>
      <div class="mount-options"><strong>${t('Choose a mount')} · ${html(itemLabel(item))}</strong>${rows}</div></details>`;
    }
    if(docked)actions+=button(record.location.kind==='cargo'?'store':'carry',record.location.kind==='cargo'?'Store':'To ship',key,false,'sx-btn sx-btn-ghost');
    if(docked&&!record.factory){
     const sale=equipmentSaleEligibility(player,record);
     actions+=button('sell',`${t('SELL')} · ${formatCredits(equipmentSaleValue(player,record))}`,`${key} title="${html(sale.ok?'':t(sale.code))}"`,!sale.ok,'sx-btn sx-btn-ghost');
     if(!sale.ok)warning=t(sale.code);
    }
   }
  }
  if(!docked&&!record.loot&&!record.shop&&record.location?.kind==='cargo')actions+=button('jettison','JETTISON',`data-item-id="${html(record.id)}"`,false,'sx-btn sx-btn-danger');
  const group=selectedMount?.key==='guns'&&item.category==='gun'&&record.location?.kind==='installed'?`<div class="inventory-fire-group"><span>${t('FIRE GROUP')}</span>${['A','B'].map(g=>button('group',g,`data-mount-id="${selectedMount.mount.id}" data-group="${g}" aria-pressed="${fit.fireGroups.assignments[selectedMount.mount.id]===g}"`)).join('')}</div>`:'';
  const compareLabel=cmpMount&&w?`${t('Compared with')} ${mountLabel(cmpMount)} · ${old?itemLabel(old):t('EMPTY')}`:cmpMount?mountLabel(cmpMount):t('Effect');
  const keep=!record.loot&&['cargo','station'].includes(record.location?.kind)?button('keep','Keep',`data-item-id="${html(record.id)}" aria-pressed="${Boolean(record.keep)}"`,false,'sx-filter inventory-keep'):'';


  const meta=`<b class="is-rarity">${html(t(rare.name))}</b> · ${number(item.mass)} ${t('MASS')}${record.location?.kind==='station'?` · ${html(LOCATIONS[record.location.stationId]?.shortName??record.location.stationId)}`:''}`;
  const hero=inspection(partArt(item,'inventory-detail-art'),itemLabel(item),meta,keep+close,record.factory?t('Bundled — no resale'):t(CATEGORY_LABEL[item.category]??'System'));
  panel=`<aside class="inventory-comparison sx-panel" ${rarityStyle(item)}>
   <div class="inventory-detail-scroll">
    ${hero}${group}${shipAfter}${modifiers}
    <section class="inventory-stat-block"><span class="sx-label">${html(compareLabel)}</span><div class="inventory-stats">${values}</div></section>
    <p class="inventory-description">${html(t(item.description))}</p>
    <details class="inventory-context"><summary>${t('Ship systems')}</summary>${budgetMarkup}</details>
   </div>
   ${warning?`<p class="locker-warning">${html(warning)}</p>`:''}
   <div class="inventory-actions">${actions}</div></aside>`;
 }else if(lot){
  const good=COMMODITIES[lot.id];
  const info=lot.sealed?t('MISSION CARGO'):good?number(lot.n*good.mass)+' '+t('MASS'):t('Drone');
  const controls=view==='loot'?`<p class="inventory-hint">${t('Fly over dropped loot to collect it.')}</p>`
   :good&&!docked&&lot.n>=1?`<div class="inventory-commodity eject-order">
    <label>${t('QUANTITY')} <input type="number" inputmode="numeric" min="1" max="${Math.min(100000,Math.floor(lot.n))}" step="1" value="1" data-jettison-quantity aria-label="${html(t('QUANTITY')+' · '+cargoName(lot))}"></label>
    ${button('jettison-cargo','JETTISON',`data-jettison-commodity="${html(lot.id)}"`,false,'sx-btn sx-btn-danger')}</div>`:'';
  panel=`<aside class="inventory-comparison sx-panel"><div class="inventory-detail-scroll">
   ${inspection(crate(lot,true),cargoName(lot),`${number(lot.n)}× · ${info}`,'',good&&!good.legal?t('Illegal cargo'):'')}
   ${good?`<p class="inventory-description">${html(t(good.description))}</p>`:''}
   </div><div class="inventory-actions">${controls}</div></aside>`;
 }
 const orphanRows=orphans.map(u=>{const distance=Math.hypot(...u.position.map((v,i)=>v-player.position[i]));return `<div class="inventory-loot"><span><b>${html(t(u.type+' drone'))}</b><small>${number(distance)} km</small></span>${button('recover-drone','Recover',`data-item-id="${html(u.id)}"`,distance>stats.salvageRange)}</div>`;}).join('');
 const lootRows=view==='loot'&&wreck?.scanned?wreck.contents.filter(e=>e.item).map(e=>card({...e.item,loot:true})).join(''):'';
 const holdMass=cargoMass(player),holdCapacity=stats.cargo,holdPercent=holdCapacity>0?Math.round(holdMass/holdCapacity*100):0;
 const cargoUsage=view==='cargo'||view==='loot'?`<div class="inventory-cargo-usage ${holdMass>=holdCapacity?'is-full':''}"><div><span>${t('CARGO')}</span><b>${number(holdMass)} / ${number(holdCapacity)} ${t('MASS')} · ${holdPercent}%</b></div><div class="inventory-cargo-meter" role="progressbar" aria-label="${t('CARGO')}" aria-valuemin="0" aria-valuemax="${holdCapacity}" aria-valuenow="${Math.min(holdMass,holdCapacity)}" aria-valuetext="${number(holdMass)} / ${number(holdCapacity)} ${t('MASS')}"><i style="width:${Math.max(0,Math.min(100,holdPercent))}%"></i></div></div>`:'';
 const mountButton=s=>{const id=mountItemId(fit,s),d=OUTFIT_ITEMS[id];return `<button type="button" class="inventory-mount ${d?'':'is-empty'} ${s.mount.id===selectedMount?.mount.id?'selected':''}" ${rarityStyle(d)} data-inventory-mount="${html(s.mount.id)}" aria-pressed="${s.mount.id===selectedMount?.mount.id}" title="${html(mountLabel(s)+' · '+(d?itemLabel(d):t('EMPTY')))}"><span class="inventory-mount-art">${d?partArt(d):uiIcon('plus',18)}</span><span class="inventory-mount-copy"><small>${html(mountLabel(s))}</small><b>${html(d?itemLabel(d):t('EMPTY'))}</b></span>${d?`<i class="inventory-tier">${ROMAN[d.tier??1]??d.tier}</i>`:''}</button>`;};
 const ship=SHIPS[shipModel(player.shipId)];
 const current=choices.indexOf(ui.fitShip);
 const cycle=(step,icon)=>{
  const id=choices[(current+step+choices.length)%choices.length];
  const label=html(SHIPS[shipModel(id)].name+shipNumber(id));
  return button('fit-ship',icon,`data-fit-ship="${html(id)}" aria-label="${label}"`);
 };
 const selector=choices.length<2?'':`<span class="crew-fit" role="group" aria-label="${t('Ship to fit')}">${cycle(-1,'‹')}<span>${html(ship.name+shipNumber(ui.fitShip))}<small>${current?current+1+' / '+choices.length:t('CURRENT SHIP')}</small></span>${cycle(1,'›')}</span>`;

 const filterKeys=presentGroups.length>1?[['all','All'],...presentGroups]:[];
 const sortLabel=t(SORT_LABELS[ui.inventorySort]??'Name');
 const sortMenu=view==='loot'?'':`<details class="inventory-sort">
  <summary aria-label="${html(t('Sort inventory')+': '+sortLabel)}"><span>${html(sortLabel)}</span><i aria-hidden="true">▾</i></summary>
  <div class="inventory-sort-menu">
   <div role="group" aria-label="${t('Sort inventory')}">
    <strong>${t('Sort inventory')}</strong>
    ${Object.entries(SORT_LABELS).map(([v,label])=>button('sort',label,`data-sort="${v}" aria-pressed="${(ui.inventorySort??'name')===v}"`)).join('')}
   </div>
   ${filterKeys.length?`<div role="group" aria-label="${t('Filter modules')}"><strong>${t('Filter modules')}</strong>
    ${filterKeys.map(([g,label])=>button('category',label,`data-category="${g}" aria-pressed="${category===g}"`)).join('')}
   </div>`:''}
  </div>
 </details>`;
 const chips=(view==='shop'&&selectedMount?button('clear-mount','All items',`aria-label="${t('All items')}"`,false,'sx-filter inventory-clear-mount'):'')
  +(category!=='all'?button('category',t(GROUPS.find(([g])=>g===category)[1])+' ×','data-category="all"',false,'sx-filter'):'');
 const shipName=html(ship.name+shipNumber(player.shipId));
 const showBay=docked&&!embedded;
 const stockTabs=tabs.filter(v=>v!=='shop'&&v!=='remote');
 const tabKey=v=>button('tab',tabLabels[v],`data-tab="${v}" aria-pressed="${v===view}"`);
 const back=showBay?button('bay','‹ '+t('Fitting')):'';
 const remoteKey=remote.length&&docked&&view!=='shop'?tabKey('remote'):'';
 const fitted=mounts.filter(slot=>mountItemId(fit,slot)||slot.key==='droneBays');
 const installed=view==='cargo'&&fitted.length&&category==='all'?`<section class="mounted-parts">
  <h4>${shipName} · ${t('Fitted')}</h4>
  <div class="inventory-mounts">${fitted.map(mountButton).join('')}</div>
 </section>`:'';
 const stock=view==='loot'?`<div class="inventory-loot-list">
  <h3>${html(wreck?.name??t('Loot'))}</h3>
  ${wreck&&!wreck.scanned?`<p>${t('Scan this wreck first.')}</p>`:`<div class="inventory-items">${cargoSummary}${lootRows}</div>`}
  ${orphanRows}
 </div>`:`<div class="inventory-items">${cargoSummary}${visible.map(card).join('')}</div>`;
 const blank=!visible.length&&!cargoSummary&&!lootRows&&!orphanRows&&!(wreck&&!wreck.scanned);
 const footer=showBay?`<footer class="rack-footer">
  ${back}${view==='shop'?button('locker','Inventory'):remoteKey}
  ${view==='shop'?'':renderJunkKey(owner)}
 </footer>`:'';
 const emptyLabel=view==='cargo'?t('Cargo hold empty.'):t('No equipment here.');
 const context=view==='loot'?t('Loot'):view==='storage'?t('Station storage'):view==='shop'?t('SHOP'):shipName;
 const overview=`<aside class="inventory-comparison inventory-overview sx-panel">
   <div class="inventory-detail-scroll">
    ${inspection('',context,'','',wreck&&!wreck.scanned&&view==='loot'?t('Scan this wreck first.'):blank&&!installed?emptyLabel:t('Select an item to compare it with your equipment.'))}
    ${view==='cargo'?`<section class="inventory-context">${budgetMarkup}</section>`:''}
   </div>
  </aside>`;
 return `<section data-inventory-view="${view}" data-inventory-context="${docked?'station':'flight'}" class="equipment-inventory ${panel?'has-detail':''} ${embedded?'is-embedded':''}">
  ${ui.inventoryNotice?`<p class="inventory-notice sx-hint is-danger" role="status">${html(t(ui.inventoryNotice))}</p>`:''}
  <div class="inventory-layout" data-selection="${html(item?.id??lot?.key)}">
   <section class="inventory-stock sx-panel">
    ${selector?`<div class="inventory-ship">${selector}</div>`:''}
    <nav class="inventory-tabs"><div class="inventory-tab-buttons">${view==='shop'?`<strong>${t('SHOP')}</strong>`:stockTabs.map(tabKey).join('')}</div>${sortMenu}</nav>
    ${cargoUsage}${chips?`<div class="inventory-filters sx-chips">${chips}</div>`:''}
    <div class="inventory-stock-body sx-scroll">
     ${stock}${blank&&installed?`<p class="inventory-hint">${emptyLabel}</p>`:''}${installed}
    </div>${footer}
   </section>
   ${panel||overview}
  </div>
 </section>`;

}

// Keep the WebGL canvas and its camera connected while browsing. Replacing
// the hangar loses a frame even when mountShipPreviews reuses the renderer.
function updateFittingSelection(ui,bay){
 const player=ui.save.player;
 const {slot,readout,stockHtml,orderHtml,atRest}=fittingSelection(ui,player,player.outfitting.loadouts[player.shipId],
  inventoryMounts(player.shipId),Object.values(player.inventory.items),equipmentShop(ui,player));
 for(const button of bay.querySelectorAll('[data-inventory-mount]'))
  button.setAttribute('aria-pressed',String(button.dataset.inventoryMount===slot.mount.id));
 bay.querySelector('.socket-readout').innerHTML=readout;
 bay.querySelector('.fit-stock').innerHTML=stockHtml;
 const order=bay.querySelector('.fit-order');
 order.classList.toggle('at-rest',atRest);
 order.innerHTML=orderHtml;
 const pin=bay.querySelector('.fit-pin');
 pin.dataset.group=slot.key;
 pin.dataset.index=slot.index;
 // If the hull is still loading, its first render projects the current pin.
 ui.shipPreviews.find(p=>p.container===pin.parentElement)?.projectMount();
}

export function bindEquipmentInventory(ui){
 const activeInventory=()=>ui.root.querySelector('#ship-panel:not(.is-hidden) .equipment-inventory')??ui.root.querySelector('#dock-screen:not(.is-hidden) .equipment-inventory');
 const redraw=(browsing=false)=>{
  const bay=ui.root.querySelector('#dock-screen .fitting-bay');
  if(bay&&ui.fittingBay){
   const scrollTop=bay.querySelector('.fit-stock').scrollTop,key=bay.querySelector('[data-inventory-mount][aria-pressed=true]')?.dataset.inventoryMount;
   if(browsing)updateFittingSelection(ui,bay);
   else ui.refreshDock(ui.save);
   const next=ui.root.querySelector('#dock-screen .fit-stock');
   if(next){
    next.scrollTop=key===ui.inventoryMountId&&ui.inventoryItemId?scrollTop:0;
    const row=next.querySelector('[aria-pressed=true]');
    if(row)row.scrollIntoView({block:'nearest',inline:'nearest'});
   }
   return;
  }
  const selectors=['.inventory-mounts','.inventory-stock-body','.inventory-detail-scroll'];
  const previous=activeInventory(),oldView=previous?.dataset.inventoryView;
  const previousId=previous?.querySelector('.inventory-layout')?.dataset.selection;
  ui.inventoryScroll??={};
  for(const selector of selectors){const e=previous?.querySelector(selector);if(e?.getClientRects().length)ui.inventoryScroll[`${oldView}:${selector}`]=e.scrollTop;}
  if(ui.root.querySelector('#ship-panel:not(.is-hidden)'))ui.showShipMenu();else ui.refreshDock(ui.save);
  const next=activeInventory(),nextView=next?.dataset.inventoryView;
  for(const selector of selectors){const e=next?.querySelector(selector);if(e){
   const changed=selector==='.inventory-detail-scroll'&&previousId!==next.querySelector('.inventory-layout')?.dataset.selection;
   e.scrollTop=changed?0:ui.inventoryScroll[`${nextView}:${selector}`]??0;
  }}
 };
 ui.root.addEventListener('click',event=>{
  for(const menu of ui.root.querySelectorAll('.inventory-sort[open],.inventory-mount-picker[open]'))if(!menu.contains(event.target))menu.open=false;
  const b=event.target.closest('[data-inventory-id],[data-inventory-mount],[data-inventory-action]');if(!b)return;
  const fitting=b.closest?.('.fitting-bay');
  const action=b.dataset.inventoryAction;
  // Closing a part inspected from the bay should restore the socket and
  // candidate. Browsing elsewhere in the inventory leaves that inspection.
  if(ui.inspectingFit && action==='close-detail'){
   ui.fittingBay=true;
   ui.inspectingFit=false;
   ui.inventoryNotice=undefined;
   redraw();
   ui.root.querySelector('.fit-stock [aria-pressed=true]')?.scrollIntoView({block:'nearest'});
   return;
  }
  if(action!=='sort')ui.inspectingFit=false;
  if(fitting){
   if(action!=='locker')ui.fittingReceipt=undefined;
   ui.inventoryNotice=undefined;
  }
  if(action==='freight'){
   ui.inventoryFreight=b.dataset.freight;
   ui.inventoryMountId=ui.inventoryItemId=ui.inventoryNotice=undefined;
   redraw();return;
  }
  if(action==='fit-ship'){
   ui.fitShip=b.dataset.fitShip;
   ui.inventoryItemId=ui.inventoryMountId=ui.inventoryNotice=undefined;
   redraw();return;
  }
  if(action==='locker'){
   ui.fittingBay=false;
   ui.inventoryFreight=ui.inventoryNotice=undefined;
   const parts=Object.values(ui.save.player.inventory.items);
   const stored=parts.find(i=>i.id===ui.fittingReceipt&&i.location.kind==='station'&&i.location.stationId===ui.save.player.dockedAt)
    ??parts.find(i=>i.location.kind==='station'&&i.location.stationId===ui.save.player.dockedAt);
   ui.fittingReceipt=undefined;
   ui.inventoryTab=stored?'storage':'cargo';
   ui.inventoryItemId=(stored??parts.find(i=>i.location.kind==='cargo'))?.id;
   ui.inventoryMountId=ui.inventoryCategory=undefined;
   ui.inventoryFitExplicit=false;
   redraw();return;
  }
  if(action==='bay'||(fitting&&b.dataset.inventoryMount)){
   ui.fittingBay=true;ui.fitShip=ui.save.player.shipId;
   ui.inventoryMountId=b.dataset.inventoryMount??ui.inventoryMountId;
   ui.inventoryItemId=undefined;ui.inventoryNotice=undefined;redraw(!!fitting);return;
  }
  if(action==='inspect'){
   ui.inspectingFit=true;
   ui.fittingBay=false;
   ui.inventoryCategory=undefined;
   const player=ui.save.player,slot=inventoryMounts(player.shipId).find(m=>m.mount.id===ui.inventoryMountId);
   ui.inventoryItemId=b.dataset.itemId??ui.inventoryItemId??mountItemId(player.outfitting.loadouts[player.shipId],slot);
   ui.inventoryTab=ui.inventoryItemId?.startsWith('shop-')?'shop':player.inventory.items[ui.inventoryItemId]?.location.kind==='station'?'storage':'cargo';
   redraw();return;
  }
  if(b.dataset.inventoryId){
   if(!fitting&&ui.inventoryTab!=='shop')ui.inventoryMountId=undefined;
   ui.inventoryFreight=undefined;
   ui.inventoryItemId=b.dataset.inventoryId;ui.inventoryNotice=undefined;ui.inventoryFitExplicit=false;redraw(!!fitting);return;}
  if(b.dataset.inventoryMount){
   ui.inventoryMountId=b.dataset.inventoryMount;
   ui.inventoryNotice=ui.inventoryFreight=undefined;
   const slot=inventoryMounts(ui.fitShip).find(s=>s.mount.id===ui.inventoryMountId);
   ui.inventoryItemId=mountItemId(ui.save.player.outfitting.loadouts[ui.fitShip],slot);
   if(!ui.inventoryItemId)ui.inventoryTab=ui.save.player.dockedAt?'shop':'cargo';
   redraw();return;
  }
  if(action==='fit-mount'){ui.inventoryNotice=undefined;ui.inventoryMountId=b.dataset.mountId;ui.inventoryFitExplicit=true;redraw();return;}
  if(action==='open'){ui.inventoryView=true;ui.showShipMenu();return;}
  if(action==='tab'){
   ui.fittingBay=false;
   ui.inventoryTab=b.dataset.tab;
   ui.inventoryItemId=ui.inventoryFreight=ui.inventoryCategory=ui.inventoryNotice=undefined;
   if(fitting||ui.inventoryTab!=='shop')ui.inventoryMountId=undefined;
   ui.inventoryFitExplicit=false;
   redraw();return;
  }
  if(action==='category'){
   ui.inventoryCategory=b.dataset.category;
   ui.inventoryItemId=ui.inventoryNotice=undefined;
   redraw();activeInventory()?.querySelector('.inventory-stock-body')?.scrollTo(0,0);return;
  }
  if(action==='sort'&&Object.hasOwn(SORT_LABELS,b.dataset.sort)){ui.inventorySort=b.dataset.sort;redraw();activeInventory()?.querySelector('.inventory-sort > summary')?.focus({preventScroll:true});return;}
  if(action==='close-detail'){ui.inventoryItemId=ui.inventoryNotice=undefined;if(ui.inventoryTab!=='shop')ui.inventoryMountId=undefined;redraw();return;}
  if(action==='clear-mount'){ui.inventoryMountId=undefined;ui.inventoryItemId=undefined;redraw();return;}
  if(action==='keep'){
   const result=ui.actions.inventoryCommand('keep',{id:b.dataset.itemId});
   ui.inventoryNotice=result.ok?undefined:result.code;
   redraw();
   activeInventory()?.querySelector('.inventory-keep')?.focus({preventScroll:true});
   return;
  }
  if(action==='buy-install'){
   const result=ui.actions.inventoryCommand('buy-install',{fitShip:ui.fitShip,baseId:b.dataset.baseId,tier:b.dataset.tier,offerId:b.dataset.offerId,mountId:b.dataset.mountId});
   ui.inventoryNotice=result?.ok?undefined:result?.code;
   if(result?.ok){
    if(!fitting){ui.inventoryTab='cargo';ui.inventoryMountId=ui.inventoryCategory=undefined;}
    ui.inventoryItemId=fitting?undefined:result.id;
    ui.inventoryFitExplicit=false;
    const displaced=ui.save.player.inventory.items[result.displacedId];
    if(fitting)ui.inventoryMountId=b.dataset.mountId;
    if(fitting&&displaced)ui.fittingReceipt=displaced.id;
   }
   redraw();return;
  }
  if(action==='jettison-cargo'){
   const input=b.closest('.inventory-commodity')?.querySelector('[data-jettison-quantity]');
   if(!input||!input.reportValidity())return;
   ui.actions.jettison(b.dataset.jettisonCommodity,input.valueAsNumber);redraw();return;
  }
  const result=ui.actions.inventoryCommand(action,{fitShip:ui.fitShip,id:b.dataset.itemId,baseId:b.dataset.baseId,tier:b.dataset.tier,offerId:b.dataset.offerId,mountId:b.dataset.mountId,wreckId:b.dataset.wreckId,group:b.dataset.group});
  // Success is already visible in the updated cards. Keep only failures as text.
  ui.inventoryNotice=result?.ok?undefined:result?.code==='cargo-full'?'Cargo hold is full.':result?.code;
  if(result?.ok&&fitting&&action==='install')ui.inventoryMountId=b.dataset.mountId;
  if(result?.ok&&result.id)ui.inventoryItemId=fitting?undefined:result.id;
  if(result?.ok&&!fitting&&['buy','install','remove','store','carry'].includes(action)){
   const record=ui.save.player.inventory.items[result.id??b.dataset.itemId];
   ui.inventoryTab=record?.location.kind==='station'?'storage':'cargo';
   ui.inventoryItemId=record?.id;
   ui.inventoryCategory=ui.inventoryMountId=undefined;
   ui.inventoryFitExplicit=false;
  }
  if(result?.ok&&['recover','recover-drone','sell','jettison'].includes(action))ui.inventoryItemId=undefined;
  redraw();
 });
 ui.root.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const menu=e.target.closest('.inventory-sort[open],.inventory-mount-picker[open]');if(menu){e.preventDefault();e.stopPropagation();menu.open=false;menu.querySelector('summary')?.focus();}},true);
 ui.root.addEventListener('dragstart',e=>{const b=e.target.closest('[data-inventory-id]');if(b)e.dataTransfer.setData('text/plain',b.dataset.inventoryId);});
 ui.root.addEventListener('dragover',e=>{if(e.target.closest('[data-inventory-mount]'))e.preventDefault();});
 ui.root.addEventListener('drop',e=>{const b=e.target.closest('[data-inventory-mount]');if(!b)return;e.preventDefault();const result=ui.actions.inventoryCommand('install',{fitShip:ui.fitShip,id:e.dataTransfer.getData('text/plain'),mountId:b.dataset.inventoryMount});ui.inventoryNotice=result.ok?undefined:result.code;redraw();});
}
