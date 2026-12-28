import {getLanguage,t} from './i18n.js';
import {PDC_TURRET,TRACKING_LASER,weaponForOutfit,mountedLauncherEntries} from './weapons.js';
import {modifiedWeapon} from './equipmentCatalog.js';
import {getEffectiveShipStats} from './shipStats.js';
import {loadoutFor,OUTFIT_ITEMS} from './outfitting.js';
import {weaponDamage} from './weaponDamage.js';
import {displaySpeed} from './data.js';
// Shared concrete labels/conversions for comparisons. Values come from the
// actual staged ship stats, including losses caused by replaced equipment.
export const EQUIPMENT_STAT_FIELDS=[
 {key:'missileCapacity',label:'Ordnance capacity',effects:['missileSlots','torpedoSlots']},
 {key:'shieldPulse',label:'Shield boost',effects:['shieldPulse']},
 {key:'decoySeconds',label:'Decoy duration',unit:' s',effects:['decoySeconds']},
 {key:'vectorThrust',label:'Boost drift correction',unit:'%',effects:['vectorThrust']},
 {key:'energyCapacity',label:'Energy capacity',effects:['capacityMultiplier']},
 {key:'reactorOutput',label:'Energy regeneration',unit:'/s',effects:['outputMultiplier']},
 {key:'shield',label:'Shield capacity',effects:['shieldCapacity','shieldMultiplier']},
 {key:'shieldRegeneration',label:'Shield regeneration',unit:'/s',effects:['rechargeMultiplier']},
 {key:'hull',label:'Hull integrity',effects:['hullCapacity']},
 {key:'maxSpeed',label:'Max speed',unit:'km/s',convert:displaySpeed,effects:['speedMultiplier']},
 {key:'acceleration',label:'Acceleration',unit:'km/s²',convert:displaySpeed,effects:['accelerationMultiplier']},
 {key:'angularAcceleration',label:'Turn accel.',unit:'°/s²',scale:180/Math.PI,effects:['turnMultiplier']},
 {key:'cargo',label:'Cargo capacity',effects:['cargoCapacity']},
 {key:'radarRange',label:'Radar range',unit:'km',effects:['radarMultiplier']},
 {key:'scanRange',label:'Scan range',unit:'km',effects:['scanMultiplier']},
 {key:'decoyChance',label:'Decoy chance',unit:'%',effects:['decoyChance']},
 {key:'trackingCone',label:'Tracking cone',unit:'°',effects:['trackingCone']},
 {key:'trackingAuthority',label:'Steering assist',unit:'%',effects:['trackingAuthority']},
 {key:'assistMultiplier',label:'Aim cone',unit:'%',scale:100,effects:['assistMultiplier']},
 {key:'lootRange',label:'Loot collection range',unit:'km',effects:['lootRange']},
 {key:'salvageRange',label:'Drone recovery range',unit:'km',effects:['salvageRange']},
 {key:'salvageRate',label:'Salvage impact',unit:'×',effects:['salvageRate']},
 {key:'burnEnergyMultiplier',label:'Boost energy use',unit:'%',scale:100,lowerBetter:true,effects:['burnEnergyMultiplier']},
 {key:'lateralMultiplier',label:'Drift correction',unit:'%',scale:100,effects:['lateralMultiplier']},
];
export function equipmentStatChanges(before,after,item,includeUnchanged=false){
 const convert=(field,value)=>field.convert?field.convert(value):value*(field.scale??1);
 return EQUIPMENT_STAT_FIELDS.filter(f=>Number.isFinite(before[f.key])&&Number.isFinite(after[f.key])&&(Math.abs(after[f.key]-before[f.key])>.001||includeUnchanged&&f.effects.some(key=>item?.effects?.[key]!=null)))
  .map(field=>({...field,before:convert(field,before[field.key]),after:convert(field,after[field.key]),delta:before[field.key]?(after[field.key]/before[field.key]-1)*100:undefined,improved:field.lowerBetter?after[field.key]<before[field.key]:after[field.key]>before[field.key],primary:field.effects.some(key=>item?.effects?.[key]!=null)}))
  .sort((a,b)=>Number(b.primary)-Number(a.primary));
}

// Unmounted shop/loot utilities show their actual bonuses, without guessing a
// mount or presenting the ship's current total as the item's own effect.
export function equipmentEffectStats(item){
 return EQUIPMENT_STAT_FIELDS.flatMap(field=>{
  const effect=field.effects.find(key=>typeof item?.effects?.[key]==='number');
  if(!effect)return [];
  const ratio=effect.endsWith('Multiplier')||effect==='salvageRate';
  const value=ratio?(item.effects[effect]-1)*100:item.effects[effect];
  const label=effect==='missileSlots'?'Extra rounds per missile rack':effect==='torpedoSlots'?'Extra torpedoes per tube':field.label;
  return [{key:field.key,label,value,unit:ratio?'%':field.unit==='km'?' km':field.unit??'',...(field.lowerBetter?{lowerBetter:true}:{})}];
 });
}

export function magazineLabel(rack,surface){
 if(!rack)return '—';
 const volley=rack.volley>1?` × ${rack.volley}`:'';
 const damage=weaponDamage(surface==='shield'?Infinity:0,rack.damage,rack)[surface];
 return `${Number(damage.toFixed(1))}${volley} × ${rack.capacity}`;
}

function shotsPerSecond(weapon) {
    if (!weapon.burstSize) return 1 / (weapon.cooldown || 1);
    const interval = weapon.shotInterval ?? weapon.cooldown;
    return weapon.burstSize / (interval * weapon.burstSize + (weapon.burstPause ?? 0));
}

export function sustainedDps(weapon) {
    if (!weapon || weapon.ordnanceId) return undefined;
    const crit = weapon.critEvery ? 1 + ((weapon.critMultiplier ?? 2) - 1) / weapon.critEvery : 1;
    return (weapon.damageFlat ?? weapon.damage ?? 0) * (weapon.pellets ?? 1) * shotsPerSecond(weapon) * crit;
}

export function runShipTotals(player, outfitting = player.outfitting) {
    const ship = {...player, outfitting}, stats = getEffectiveShipStats(ship), fit = loadoutFor(ship);
    let firepower = 0, draw = 0, turret = 0, missile = 0;
    for (const id of fit.guns) {
        const gun = id && weaponForOutfit(id);
        if (!gun) continue;
        firepower += sustainedDps(gun) ?? 0;
        draw += (gun.energyCost ?? 0) * shotsPerSecond(gun);
    }
    for (const id of fit.turrets) {
        const item = id && OUTFIT_ITEMS[id];
        if (!item) continue;
        const weapon = item.turretKind === 'pdc' ? PDC_TURRET : TRACKING_LASER;
        turret += sustainedDps(modifiedWeapon(weapon, item)) ?? 0;
    }
    for (const {launcher:rack} of mountedLauncherEntries(ship))
        missile += rack.damage * rack.volley * rack.capacity;
    const regen = stats.reactorOutput ?? 0;
    return {
        overTierLoad:stats.overTierLoad,
        firepower, sustained: draw > 0 ? firepower * Math.min(1, regen / draw) : firepower, draw, regen, turret, missile,
        aim: 100 * stats.assistMultiplier, decoy: stats.decoyChance, shield: stats.shield, hull: stats.hull,
        recharge: stats.shieldRegeneration ?? 0, energy: stats.energyCapacity, cargo: stats.cargo,
        radarRange: stats.radarRange, scanRange: stats.scanRange, lootRange: stats.lootRange,
        salvageRange: stats.salvageRange, salvageRate: stats.salvageRate, acceleration: displaySpeed(stats.acceleration),
        burnUse: stats.burnEnergyMultiplier * 100, lateral: stats.lateralMultiplier * 100,
        speed: displaySpeed(stats.maxSpeed), turn: stats.angularAcceleration,
    };
}
// Rows in reading order: offence, energy, defence, handling.
const TOTAL_ROWS=[['firepower','Firepower','/s'],['sustained','Sustained fire','/s'],['draw','Weapon draw','/s',true],['turret','Turret fire','/s'],['missile','Missile load',''],
 ['aim','Aim cone','%'],['decoy','Decoy chance','%'],['shield','SHIELD',''],['hull','HULL',''],['recharge','Shield recharge','/s'],['energy','Energy capacity',''],['regen','Energy regeneration','/s'],['speed','Speed',''],['turn','Turning','']];

const CAREER_TOTAL_ROWS=[['cargo','Cargo capacity',''],['radarRange','Radar range',' km'],['scanRange','Scan range',' km'],
 ['lootRange','Loot collection range',' km'],['salvageRange','Drone recovery range',' km'],['salvageRate','Salvage impact','×'],
 ['acceleration','Acceleration',' km/s²'],['burnUse','Boost energy use','%',true],['lateral','Drift correction','%']];

// Only the changed socket arrays need a copy. The live fit stays available to
// the purchase and install handlers while the pilot inspects a possible fit.
export function previewOutfitting(player,changes,id){
 const {outfitting,shipId}=player;
 const current=outfitting.loadouts[shipId],fit={...current};
 for(const change of changes){
  for(const key of [change.key,change.otherKey]){
   if(!current[key])continue;
   if(fit[key]===current[key])fit[key]=[...current[key]];
   fit[key][change.index]=key===change.key?id:null;
  }
 }
 return {...outfitting,loadouts:{...outfitting.loadouts,[shipId]:fit}};
}

const esc=value=>String(value??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'})[c]);
export function renderShipAfter(before, after, {heading='Ship after', career=false, format=new Intl.NumberFormat(getLanguage(), {maximumFractionDigits: 1})}={}) {
    const num = value => format.format(Number(value) || 0);
    const fields = career ? [...TOTAL_ROWS, ...CAREER_TOTAL_ROWS] : TOTAL_ROWS;
    const changed = fields.filter(([key]) => Math.abs((after[key] ?? 0) - (before[key] ?? 0)) > .05);
    const rows = career ? changed : changed.slice(0, 5);
    const body = rows.map(([key, label, unit, lowerBetter]) => {
        const old = before[key] ?? 0, value = after[key] ?? 0, delta = value - old;
        const good = lowerBetter ? delta < 0 : delta > 0;
        return `<span class="run-ship-row" data-total="${key}"><span>${esc(t(label))}</span><b><span class="run-ship-was">${num(old)}<i aria-hidden="true">→</i></span>${num(value)}${unit?`<small>${esc(unit)}</small>`:''}</b><em class="${good?'up':'down'}">${delta>0?'+':'−'}${num(Math.abs(delta))}</em></span>`;
    }).join('') || `<span class="run-ship-row is-quiet"><span>${esc(t('No change to ship totals'))}</span></span>`;
    const budget = career || after.draw > 0 ? `<span class="run-ship-budget${after.draw>after.regen?' is-over':''}">${esc(t('Guns draw {draw}/s · reactor {regen}/s',{draw:num(after.draw),regen:num(after.regen)}))}</span>` : '';
    // Warn before a pilot accepts a higher-tier item. The old cap of five
    // rows often hid the reactor loss below the gun or handling changes.
    const loss=!career && after.overTierLoad>before.overTierLoad && before.regen>after.regen
        ? Math.round(100*(before.regen-after.regen)/before.regen) : 0;
    const label=loss?t('Higher tier · reactor −{loss}%',{loss}):t(heading);
    return `<span class="run-ship-after"><small${loss?' class="run-power-loss"':''}>${esc(label)}</small><span class="run-ship-rows">${body}</span>${budget}</span>`;
}
