import {shipModel} from './shipInstances.js';
import {careerEquipmentTier} from './careerDanger.js';
import {seededRandom} from './random.js';
import {TRACKING_LIMITS,TIER_CURVE,equipmentRecord, equipmentBaseId,registerEquipmentDefinition,resolveEquipmentDefinition} from './equipmentCatalog.js';
import { TURRET_LAYOUTS } from './turretLayouts.js';
import { createDefaultDroneBays, droneBayLayoutFor, normalizeDroneBays, validateDroneBays, DRONE_TYPES } from './droneData.js';
/*
 * Ship outfitting is deliberately kept independent from the dock UI and the
 * flight simulator.  A loadout is just a set of item ids in named hardpoint
 * arrays; the helpers below are the single place that knows whether a fit is
 * legal and what a staged transaction costs.
 *
 * The old save format had one flat `player.equipment` array.  The new format
 * keeps that array as a compatibility projection, while `player.outfitting`
 * owns counted locker stock and a loadout for every owned hull.
 */
import { dealerOpen, dealerPrice, LOCATIONS, SHIPS } from './data.js';

export const OUTFIT_CATEGORIES = Object.freeze(['gun', 'launcher', 'turret', 'power', 'drive', 'defense', 'utility', 'drone']);
// Generic item-id arrays only. The inventory adapter presents physical drone
// units as equipment; keep their canonical fleet records out of these ledgers.
export const LOADOUT_KEYS = Object.freeze(['guns', 'launchers', 'turrets', 'power', 'drive', 'defense', 'utility']);
const RESALE_PERCENT = 70;
export const RESALE_RATE = RESALE_PERCENT / 100;
// Wreck hardware has no dealer warranty. Its salvage bid is distinct from
// the trade-in price of a part the pilot bought. Older drops retain loot IDs.
export const recoveredEquipment = (id, record) => record?.recovered || (id.startsWith('loot-') && !Object.hasOwn(BASE_OUTFIT_ITEMS, id));
export function resaleValue(id, record) {
    const percent = recoveredEquipment(id, record) ? 10 : RESALE_PERCENT;
    // Multiply by the integer percentage first so 70% of 42,000 is exactly 29,400.
    return Math.floor((OUTFIT_ITEMS[id]?.price ?? 0) * percent / 100);
}
export const OUTFITTING_SCHEMA = 6;

const freeze = (value) => Object.freeze(value);
const simplifiedOutfitArt = (path) => {
    const filename = path?.split('/').at(-1);
    return filename
        ? `./art/outfitting/simplified/${filename.replace(/\.(png|webp)$/i, '.webp')}`
        : path;
};
const freezeItem = (item) => {
    const availability = freeze([...(item.availability??[])]);
    const art = simplifiedOutfitArt(item.art);
    return freeze({
        ...item,
        mass: item.mass ?? ({gun:2,launcher:3,turret:2,power:4,drive:3,defense:4,utility:2}[item.category] ?? 1),
        art,
        availability,
        availableAt: availability,
        artPath: art,
        effects: freeze({ ...(item.effects ?? {}) }),
    });
};

// The ids in this registry are canonical.  `legacyEquipmentId` on entries
// that replaced a historical id lets save migration and old UI callers keep
// working without adding aliases to the 18-item shop roster.
const itemRecords = [
    ...Object.entries({mining:'Mining Drone',pdc:'PDC Drone',repair:'Repair Drone'}).map(([type,name])=>({
        id:`${type}-drone`,name,category:'drone',droneType:type,price:DRONE_TYPES[type].replacementPrice,mass:1,
        description:type==='mining'?'Extracts up to two units per trip.':type==='repair'?'Repairs your ship or friendlies within 200 km.':'Intercepts incoming missiles and defends your ship.',
        effects:{},availability:[],
    })),
    { id:'tracking-turret', name:"Laser Turret", category:'turret', price:10000,
      description:'Instant supporting fire at your selected hostile within 300 km. Reserves energy for forward guns; the hull limits its firing arc.', stat:'300 km · 6.4 damage · 3 energy · 0.7 s interval',
      turretKind:'laser',effects:{turretKind:'laser'},availability:['helix','rook','vesper'],art:'./art/outfitting/pulse-cannon.webp' },
    { id:'capacitor-bank', name:"Energy Storage", category:'power', price:8000,
      description:'Stores more energy for longer firing bursts.',stat:'+50% capacity',
      effects:{capacityMultiplier:1.5},availability:['helix','rook','vesper'],art:'./art/outfitting/engine-mk2.webp' },
    { id:'sustained-reactor', name:"Reactor Upgrade", category:'power', price:6000,
      description:'Supports sustained fire without sacrificing the normal capacitor reserve.',stat:'+30% regeneration · standard capacity',
      effects:{capacityMultiplier:1,outputMultiplier:1.3},availability:['helix','rook','vesper'],art:'./art/outfitting/engine-mk2.webp' },
    { id:'recovery-shield', name:"Shield Generator", category:'defense', price:12000,
      description:'Recovers shields quickly after breaking contact.',stat:'+40% regeneration',
      effects:{rechargeMultiplier:1.4},availability:['helix','rook','vesper'],art:'./art/outfitting/shield-mk2.webp' },
    {
        id: 'beam-emitter', name: "Beam Laser Cannon", category: 'gun',
        price: 8000, energyCost: 3.5, weaponId: 'beam',
        description: "Instant beam pulses make aiming easy. Moderate damage and efficient sustained fire; 350 km range.", stat: '350 km · 10.4 damage · 3.5 energy · 0.4 s interval',
        effects: {weaponId: 'beam'}, availability: ['helix', 'rook', 'vesper'],
        art: './art/outfitting/ion-blaster.webp',
    },
    {
        id: 'pulse-cannon', name: "Pulse Laser", category: 'gun',
        price: 12000, energyCost: 3.2, weaponId: 'pulse', factoryFit: true,
        description: "Normal-speed fire. Shares its lead with pulse, ion and scatterguns. 450 km range.", stat: '450 km · 12 damage · 3.2 energy',
        effects: { weaponId: 'pulse', damageMultiplier: 1 }, availability: ['helix', 'rook', 'vesper', 'azure'],
        art: './art/outfitting/pulse-cannon.webp',
    },
    {
        id: 'gauss-cannon', name: "Gauss Cannon", category: 'gun',
        price: 15000, mass:6, energyCost: 14, weaponId: 'gauss', factoryFit: true,
        description: "Very fast precision shots bypass 15% of shields. Slow firing; 600 km range.", stat: '600 km · 44.8 damage · 15% shield bypass',
        effects: { weaponId: 'gauss', damage: 44.8 }, availability: ['helix', 'rook'],
        art: './art/outfitting/gauss-cannon.webp',
    },
    {
        id: 'pdc', name: "Point-Defence Turret", category: 'turret',
        price: 8000, energyCost: 4, turretKind: 'pdc',
        description: "Missiles first; shared 2.5 s interception recovery with escort drones. Ten-round bursts at selected hostiles; 15% shield damage. 300 km range against ships and missiles.", stat: '300 km · 1.76 damage · 10-round bursts · 15% shield damage',
        effects: { turretKind: 'pdc' }, availability: ['helix', 'rook', 'vesper'],
        legacyEquipmentId: 'pdc-cluster', art: './art/outfitting/pdc.webp',
    },
    {
        id: 'ripper', name: "Scatter Cannon", category: 'gun',
        price: 12000, mass:4, energyCost: 9, weaponId: 'ripper',
        description: "Normal-speed pellet spread deals extra hull damage. Shares the standard lead; 350 km range.", stat: '350 km · 7 pellets · 9 energy',
        effects: { weaponId: 'ripper', pellets: 7, effectiveRange: 350 }, availability: ['helix', 'rook'],
        legacyEquipmentId: 'ripper-scattergun', art: './art/outfitting/ripper.webp',
    },
    {
        id: 'ion-blaster', name: "Ion Cannon", category: 'gun',
        price: 15000, mass:5, energyCost: 9, weaponId: 'ion',
        description: "Normal-speed shots strip shields and briefly halve exposed weapon fire rate and double energy per shot. Shares the standard lead; 400 km range.", stat: '400 km · ×12 vs shields · 9 energy',
        effects: { weaponId: 'ion', shieldDamageMultiplier: 12, jamSeconds: 1 }, availability: ['rook', 'vesper'],
        legacyEquipmentId: 'ion-lance', art: './art/outfitting/ion-blaster.webp',
    },
    {
        id: 'mortar', name: "Sunlance Plasma Cannon", category: 'gun',
        price: 20000, mass:8, energyCost: 18, weaponId: 'mortar',
        description: "Slow plasma rewards accurate direct hits with high damage and energy efficiency. Small blast; 500 km range.", stat: '500 km · 80 direct damage · 18 energy',
        effects: { weaponId: 'mortar', splashRadius: 18 }, availability: ['rook'],
        legacyEquipmentId: 'sunlance-mortar', art: './art/outfitting/mortar.webp',
    },
    {
        id: 'seeker-launcher', name: "Seeking Missiles", category: 'launcher',
        // Factory fit: every hull can launch the existing missile stock on a
        // new career without buying a launcher first.
        price: 8000, weaponId: 'seeker', factoryFit: true,
        description: 'Guided anti-hull seekers deal double damage to exposed hull. One powerful warhead is vulnerable to point defense.', stat: '4 seekers · 120 hull / 60 shield · 800 km lock',
        effects: { weaponId: 'seeker', tracking: 'high', ammoId: 'missiles' }, availability: ['helix', 'rook', 'vesper', 'azure'],
        art: './art/outfitting/seeker-launcher.webp',
    },
    {
        id: 'snare-launcher', name: 'Snare rack', category: 'launcher', lootOnly: true,
        price: 12000, weaponId: 'snare',
        description: 'Pierces shields and halves cruise and afterburner speed for 8 seconds.',
        stat: '2 Snares · 5 hull · 1,600 km lock',
        effects: { weaponId: 'snare', ammoId: 'missiles' },
        art: './art/outfitting/seeker-launcher.webp',
    },
    {
        id: 'swarm-launcher', name: "Swarm Rockets", category: 'launcher',
        price: 12000, weaponId: 'swarm',
        description: 'Four fast anti-hull micro-warheads overwhelm point defense. Best fired at close range.', stat: '4 canisters · 4 × 30 hull / 15 shield · 440 km/s',
        effects: { weaponId: 'swarm', volley: 4, tracking: 'medium', ammoId: 'missiles' }, availability: ['rook', 'azure'],
        art: './art/outfitting/swarm-launcher.webp',
    },
    {
        id: 'shield-seeker-launcher', name: "Anti-Shield Seeking Missiles", category: 'launcher',
        price: 10000, weaponId: 'shield-seeker',
        description: 'Guided ion warheads deal double shield damage. Swap to anti-hull seekers after shields collapse.', stat: '4 missiles · 120 shield / 60 hull · 800 km lock',
        effects: { weaponId: 'shield-seeker', shieldDamageMultiplier: 2, ammoId: 'missiles' }, availability: ['helix', 'rook', 'vesper', 'azure'],
        art: './art/outfitting/seeker-launcher.webp',
    },
    {
        id: 'shield-swarm-launcher', name: "Anti-Shield Swarm Rockets", category: 'launcher',
        price: 14000, weaponId: 'shield-swarm',
        description: 'Four fast ion micro-warheads overwhelm point defense and strip shields. Best fired at close range.', stat: '4 canisters · 4 × 30 shield / 15 hull · 440 km/s',
        effects: { weaponId: 'shield-swarm', shieldDamageMultiplier: 2, volley: 4, ammoId: 'missiles' }, availability: ['rook', 'azure'],
        art: './art/outfitting/swarm-launcher.webp',
    },
    {
        id: 'torpedo-launcher', name: "Torpedo Launcher", category: 'launcher',
        price: 20000, weaponId: 'torpedo',
        description: 'Pierces corvette and capital-ship shields. Locks only onto slow, steady targets such as transports, corvettes and capital ships.', stat: '2 torpedoes · 360 damage each · 600 km lock · 180 km/s',
        effects: { weaponId: 'torpedo', tracking: 'low', splashRadius: 20, ammoId: 'missiles' }, availability: ['rook'],
        art: './art/outfitting/torpedo-launcher.webp',
    },
    {
        id: 'engine-mk2', name: "Speed Booster", category: 'drive',
        price: 15000,
        description: 'Higher speed and acceleration for long passes.', stat: '+20% speed · +10% acceleration',
        effects: { speedMultiplier: 1.2, accelerationMultiplier: 1.1 }, availability: ['helix', 'vesper', 'azure'],
        art: './art/outfitting/engine-mk2.webp',
    },
    {
        id: 'thrusters-mk2', name: "Turning Thrusters", category: 'drive',
        price: 12000,
        description: 'Stronger turning and drift correction.', stat: '+35% turning · +25% drift correction',
        effects: { turnMultiplier: 1.35, lateralMultiplier:1.25 }, availability: ['rook', 'vesper'],
        art: './art/outfitting/thrusters-mk2.webp',
    },
    {
        id: 'shield-mk2', name: "Shield Capacity Booster", category: 'defense',
        price: 14000,
        description: 'Absorbs more damage and recharges at the standard rate.', stat: '+60 shield capacity · standard regeneration',
        effects: { shieldCapacity: 60 }, availability: ['helix', 'rook'],
        art: './art/outfitting/shield-mk2.webp',
    },
    {
        id: 'armor-mk2', name: "Hull Reinforcement", category: 'defense',
        price: 12000,
        description: 'Segmented plates reinforce the pressure hull.', stat: '+60 hull integrity',
        effects: { hullCapacity: 60 }, availability: ['rook', 'vesper'],
        art: './art/outfitting/armor-mk2.webp',
    },
    {
        id: 'radar-mk2', name: "Radar & Scanner", category: 'utility',
        price: 10000,
        description: 'A longer baseline sensor array that finds contacts and survey signatures before they find you.', stat: '+50% radar · +50% scan range',
        effects: { radarMultiplier: 1.5, scanMultiplier: 1.5 }, availability: ['helix', 'azure'],
        art: './art/outfitting/radar-mk2.webp',
    },
    {
        id: 'cargo-pods', name: "Cargo Expansion", category: 'utility',
        price: 5000,
        description: 'Armored external pods that add room for a profitable haul without changing the ship’s core hold.', stat: '+20 cargo mass',
        effects: { cargoCapacity: 20 }, availability: ['helix', 'azure'],
        requiredGuild: 'merchant', requiredRank: 1, art: './art/outfitting/cargo-pods.webp',
    },
    {
        id:'missile-magazine', affixPool:['light','warded','reinforced','overclocked'], name:'Extended Missile Rack', category:'utility', price:6500, mass:3,
        description:'Adds space to each missile rack. One swarm canister takes one space. Buy the extra rounds at the ordnance desk.',
        stat:'Extra rounds per missile rack', effects:{missileSlots:2}, availability:['helix','rook','azure','vesper'],
        art:'./art/outfitting/seeker-launcher.webp',
    },
    {
        id:'torpedo-magazine', affixPool:['light','warded','reinforced','overclocked'], name:'Torpedo Magazine', category:'utility', price:9500, mass:4,
        description:'Extends each torpedo tube. Pay for the additional torpedoes when you rearm.',
        stat:'Extra torpedoes per tube', effects:{torpedoSlots:1}, availability:['rook','azure','vesper'],
        art:'./art/outfitting/torpedo-launcher.webp',
    },
    {
        id:'vector-thrusters', name:'Vector Thrusters', category:'drive', price:12500, mass:3,
        description:'With flight assist on, boost through a hard turn to cut sideways drift. The thrusters draw extra energy while correcting your course.',
        stat:'Tighter turns under boost', effects:{vectorThrust:45}, availability:['helix','rook','azure','vesper'],
        art:'./art/outfitting/engine-mk2.webp',
    },
    {
        id:'shield-capacitor', name:'Emergency Shield Capacitor', category:'utility', price:10500, mass:2,
        description:'Tap to divert weapon energy into damaged shields. Only the energy needed is spent. Shares the active slot with the radar decoy.',
        stat:'Emergency shield boost', effects:{shieldPulse:30}, activeDevice:true, availability:['helix','rook','azure','vesper'],
        art:'./art/outfitting/shield-mk2.webp',
    },
    {
        id:'radar-decoy', affixPool:['light','warded','reinforced','overclocked'], name:'Radar Decoy', category:'utility', price:14000, mass:2,
        description:'Launch a false contact, then break away and hold fire. A close pursuer can see through it. Shares the active slot with the shield capacitor.',
        stat:'False radar contact', effects:{decoySeconds:6}, activeDevice:true, availability:['helix','rook','vesper'],
        art:'./art/outfitting/radar-mk2.webp',
    },
    {
        id:'prox-launcher', affixPool:['light','rapid','overcharged'], name:'Proximity Charges', category:'launcher', weaponId:'prox', price:13500, mass:3,
        description:'Select PROX and drop a charge behind you. It arms after one second. Up to three can be live at once. Stay clear of the blast.',
        stat:'Aft deployment · no lock', effects:{weaponId:'prox',ammoId:'missiles'}, availability:['helix','rook','azure'],
        art:'./art/outfitting/swarm-launcher.webp',
    },
    {
        id: 'flight-computer', name: 'Combat Flight Computer', category: 'utility',
        price: 12000, mass: 2,
        description: 'Helps turn your ship to follow a selected enemy. Enable Target tracking in Flight settings. Steer to take over.',
        stat: 'Wider tracking cone and stronger steering', effects: TRACKING_LIMITS[1],
        availability: ['helix','rook','vesper'], art: './art/outfitting/radar-mk2.webp',
    },
    {
        id: 'fire-control', name: 'Fire Control', category: 'utility',
        price: 10000, mass: 2,
        description: 'Leads shots when the target speeds up or brakes. Works with aim assistance off. Only the strongest unit counts.',
        stat: '+45% aim cone · stronger convergence', effects: { assistMultiplier: 1.45 },
        availability: ['helix','rook','vesper'], art: './art/outfitting/radar-mk2.webp',
    },
    {
        id: 'countermeasures', name: 'Countermeasures', category: 'utility', price: 10000, mass: 2,
        description: 'Automatically deploys flares when a guided missile closes within 800 km. Each incoming missile within 1,200 km can be diverted. Recharges in 30 seconds.',
        stat: '70 / 80 / 90% decoy chance', effects: { decoyChance: 70 },
        affixPool: ['light','warded','reinforced','overclocked'],
        restrictedStock: true, availability: ['rook','league-yard','blackglass','argent-argent','anvil-anvil-assembly-yard','keelworks-keelworks-yard','keelworks-twinlift-drydock'],
        art: './art/outfitting/swarm-launcher.webp',
    },
    {
        id: 'loot-collector', name: 'Tractor Beam', category: 'utility',
        price: 8000, mass: 2,
        description: 'Automatically beams loose cargo and dropped equipment into the hold. Clear line of sight and cargo space required. The strongest fitted collector determines range.',
        stat: '150 / 200 / 250 km collection range', effects: { lootRange: 150 }, availability: ['helix', 'vesper', 'rook'],
        art: './art/outfitting/salvage-mk2.webp',
    },
    {
        id: 'salvage-mk2', name: "Salvage Targeting", category: 'utility',
        price: 15000,
        description: 'Optimizes weapon impact on wreckage and extends recovery range for disabled drones.', stat: '+70% salvage impact · 170 km drone recovery range',
        effects: { salvageRate: 1.7, salvageRange: 170 }, availability: ['rook'],
        requiredGuild: 'salvage', requiredRank: 1, art: './art/outfitting/salvage-mk2.webp',
    },
];

itemRecords.push(
 {id:'frigate-battery',name:"Capital Anti-Fighter Cannon",category:'gun',tier:3,lootOnly:true,price:24000,mass:16,energyCost:40,weaponId:'frigate-battery',description:'A heavy anti-fighter cannon recovered from a frigate. Capital range and impact, but 40 energy per shot and heavy machinery demand a substantial power system.',effects:{weaponId:'frigate-battery'},art:'./art/outfitting/pulse-cannon.webp'},
 {id:'cruiser-battery',name:"Capital Rail Cannon",category:'gun',tier:3,lootOnly:true,price:40000,mass:30,energyCost:80,weaponId:'cruiser-battery',description:'A recovered heavy rail barrel. Long range and high impact, with the cruiser’s seven-second reload; each shot consumes a large share of a small ship’s capacitor.',effects:{weaponId:'cruiser-battery'},art:'./art/outfitting/gauss-cannon.webp'},
 {id:'capital-shield-generator',name:"Capital Shield Booster",category:'defense',tier:3,lootOnly:true,price:30000,mass:16,description:'Adds 150 shield capacity and increases regeneration demand. Heavy equipment competes with guns for reactor energy.',effects:{shieldCapacity:150,rechargeMultiplier:1.5},art:'./art/outfitting/shield-mk2.webp'}
);
export const BASE_OUTFIT_ITEMS = freeze(Object.fromEntries(itemRecords.map(freezeItem).map((item) => [item.id, item])));
// Stable references for non-inventory modes. These are tiers of one catalog
// family, not extra shop entries; career items retain their physical item IDs.
for(const tier of [2,3]){
 const definition=resolveEquipmentDefinition(BASE_OUTFIT_ITEMS['pulse-cannon'],{id:`pulse-cannon-t${tier}`,baseId:'pulse-cannon',tier,rarity:'common',affixes:[]});
 delete definition.rarity;definition.factoryFit=false;
 registerEquipmentDefinition(definition.id,definition);
 if(tier===2)registerEquipmentDefinition('pulse-mk2',{...definition,id:'pulse-mk2',legacyOnly:true});
}
export const OUTFIT_ITEMS = new Proxy(BASE_OUTFIT_ITEMS,{get:(target,id)=>equipmentRecord(id)??target[id]});
export const OUTFIT_ITEM_IDS = freeze(itemRecords.map((item) => item.id));

// Historical ids remain accepted at the boundary, never in the shop registry.
export const LEGACY_OUTFIT_ID_MAP = freeze({
    'pulse-mk2': 'pulse-cannon-t2',
    'pdc-cluster': 'pdc',
    'ripper-scattergun': 'ripper',
    'ion-lance': 'ion-blaster',
    'sunlance-mortar': 'mortar',
});

const makeMounts = (shipId, gunCount, launcherCount, utilityCount) => {
    const slots = (category, length) => freeze(Array.from({length}, (_, i) => freeze({id:`${shipId}-${category}-${i}`, category})));
    const guns = slots('gun', gunCount), launchers = slots('launcher', launcherCount), utility = slots('utility', utilityCount);
    const turrets = (TURRET_LAYOUTS[shipId] ?? []).map(({size, ...slot},i) => ({...slot, id:`${shipId}-turret-${i}`, category:'turret'}));
    return freeze({shipId, guns, launchers, turrets, utility, power:[], drive:[], defense:[],
        droneBays:droneBayLayoutFor(shipId), mounts:{gun:guns, launcher:launchers, turret:turrets, utility},
        slotCounts:{gun:gunCount, launcher:launcherCount, turret:turrets.length, utility:utilityCount}});
};

// Mount categories are the fitting limit. Reactor output affects endurance in flight.
export const HULL_HARDPOINTS = freeze({
    wayfarer: makeMounts('wayfarer', 2, 1, 3),
    jackal: makeMounts('jackal', 2, 0, 2),
    maul: makeMounts('maul', 2, 2, 3),
    reaver: makeMounts('reaver', 4, 2, 4),
    longshot: makeMounts('longshot', 3, 0, 3),
    scrapper: makeMounts('scrapper', 4, 1, 2),
    speedster: makeMounts('speedster', 2, 1, 2),
    demon: makeMounts('demon', 4, 1, 2),
    iris: makeMounts('iris', 2, 1, 3),
    talon: makeMounts('talon', 3, 1, 2),
    legionary: makeMounts('legionary', 4, 1, 3),
    andromeda: makeMounts('andromeda', 2, 3, 3),
    torsas: makeMounts('torsas', 3, 1, 4),
    prospector: makeMounts('prospector', 2, 1, 5),
    mule: makeMounts('mule', 2, 1, 4),
    vanguard: makeMounts('vanguard', 3, 3, 4),
    lancer: makeMounts('lancer', 3, 2, 3),
    blade: makeMounts('blade', 4, 2, 4),
    astra: makeMounts('astra', 3, 2, 5),
    atlas: makeMounts('atlas', 2, 2, 6),
});
// Two common, fully populated fits. Drones are serviced separately.
export function fittingBudget(shipId) {
    const {gun, launcher, turret, utility} = HULL_HARDPOINTS[shipId].slotCounts;
    const price = id => BASE_OUTFIT_ITEMS[id].price * TIER_CURVE.price[SHIPS[shipId].tier - 1];
    const budget = (guns, racks, turrets, systems) => gun * price(guns) + launcher * price(racks)
        + turret * price(turrets) + utility * price(systems);
    return {
        low: budget('beam-emitter', 'seeker-launcher', 'pdc', 'capacitor-bank'),
        high: budget('gauss-cannon', 'swarm-launcher', 'tracking-turret', 'shield-mk2'),
    };
}
// Schema 4 used gun sockets first, then launcher sockets in one shared array.
export const legacySharedGunCount = shipId => ({scrapper:4, demon:4, talon:3, prospector:1, atlas:1}[shipId] ?? 2);
export const usesSharedWeaponMounts = (schema, fit) =>
    fit?.mountSchema === 4 || (schema >= 4 && schema <= 5 && fit?.mountSchema !== 5);

// Early import/export tools also wrote slots keyed by mount ID.
export function sharedWeaponEntries(shipId, slots) {
    if (Array.isArray(slots)) return slots.entries();
    const prefix = `${shipId}-weapon-`;
    return Object.entries(slots ?? {}).filter(([key]) => key.startsWith(prefix) && /^\d+$/.test(key.slice(prefix.length)))
        .map(([key,id]) => [Number(key.slice(prefix.length)),id]);
}
export const HARDPOINT_SPECS = HULL_HARDPOINTS;
export const UNIQUE_OUTFIT_IDS = freeze(['radar-mk2', 'salvage-mk2', 'flight-computer',
    'missile-magazine','torpedo-magazine','vector-thrusters','shield-capacitor','radar-decoy']);
// A manual device uses the same trigger on every input device. Its only
// legal replacement is in the socket that already owns that trigger.
export function exclusiveUtilityIndex(fit, item) {
    if (!item || !UNIQUE_OUTFIT_IDS.includes(item.baseId??equipmentBaseId(item.id))) return -1;
    return fit.utility.findIndex(id => id && (item.activeDevice
        ? OUTFIT_ITEMS[id]?.activeDevice : equipmentBaseId(id) === (item.baseId??equipmentBaseId(item.id))));
}
const FACTORY_BASELINE_IDS = freeze(['pulse-cannon', 'gauss-cannon', 'seeker-launcher']);

const canonicalId = (id) => LEGACY_OUTFIT_ID_MAP[id] ?? id;
const itemFor = (itemOrId) => typeof itemOrId === 'string' ? OUTFIT_ITEMS[canonicalId(itemOrId)] : itemOrId?.id ? OUTFIT_ITEMS[canonicalId(itemOrId.id)] ?? itemOrId : undefined;
const clone = (value) => JSON.parse(JSON.stringify(value));
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const ownObject = (value) => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const integerCount = (value) => Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;
const normalizedLegacyEquipment = (value) => Array.isArray(value)
    ? value.filter((id) => typeof id === 'string')
    : [];

// Compatibility saves sometimes contain both a historical id and its newer
// canonical replacement for the same physical module. Count the most copies
// recorded by either spelling instead of summing aliases, while preserving
// genuine duplicate entries written under one spelling.
const canonicalLegacyEquipment = (value) => {
    const known = new Map();
    const unknown = [];
    for (const rawId of normalizedLegacyEquipment(value)) {
        const id = canonicalId(rawId);
        if (!OUTFIT_ITEMS[id]) {
            unknown.push(rawId);
            continue;
        }
        if (!known.has(id))
            known.set(id, new Map());
        const spellings = known.get(id);
        spellings.set(rawId, (spellings.get(rawId) ?? 0) + 1);
    }
    const result = [];
    for (const [id, spellings] of known) {
        const count = Math.max(...spellings.values());
        for (let index = 0; index < count; index += 1)
            result.push(id);
    }
    return [...result, ...unknown];
};

export const canonicalOutfitId = canonicalId;
export const outfitItem = (id) => OUTFIT_ITEMS[canonicalId(id)];

// The obsolete active-weapon ID migrates to a tier-II pulse item.
const outfitIdForWeapon = (weaponId) => weaponId === 'pdc' ? 'pdc' : weaponId === 'pulse-mk2'
    ? 'pulse-cannon-t2'
    : Object.values(OUTFIT_ITEMS).find((item) => item.weaponId === weaponId)?.id;

export const itemFitsMount = (itemOrId, mountOrCategory) => {
    const item = itemFor(itemOrId);
    const mountValue = typeof mountOrCategory === 'object' ? mountOrCategory : { category: mountOrCategory };
    if (!item || !mountValue)
        return false;
    return mountValue.category==='utility' ? ['power','drive','defense','utility'].includes(item.category) : item.category===mountValue.category;
};

const specFor = (shipId) => HULL_HARDPOINTS[shipModel(shipId)];
const emptyFactoryFlags = (shipId) => {
    const spec = specFor(shipId);
    if (!spec)
        return { guns: [], launchers: [], turrets:[], power:[], drive: [], defense: [], utility: [] };
    return {
        guns: spec.guns.map(() => false),
        turrets:spec.turrets.map(()=>false),power:[],
        launchers: spec.launchers.map(() => false),
        drive: spec.drive.map(() => false),
        defense: spec.defense.map(() => false),
        utility: spec.utility.map(() => false),
    };
};
const factoryFlagsForLoadout = (shipId, loadout) => {
    const flags = emptyFactoryFlags(shipId);
    for (const key of LOADOUT_KEYS) {
        const values = loadout?.factory?.[key];
        if (Array.isArray(values))
            flags[key] = flags[key].map((_, index) => values[index] === true && Boolean(OUTFIT_ITEMS[loadout?.[key]?.[index]]?.factoryFit));
        else
            flags[key] = (loadout?.[key] ?? []).map((id) => Boolean(OUTFIT_ITEMS[id]?.factoryFit));
    }
    return flags;
};
// Older canonical saves could omit the explicit factory ledger. In that case
// at most one fitted copy of each baseline item came bundled with a hull;
// duplicate pulse/gauss/seeker modules are paid equipment and must survive a
// fleet collapse or trade-in as sellable locker stock.
const conservativeFactoryFlags = (shipId, loadout, savedFlags) => {
    const spec = specFor(shipId);
    const completeLedger = Boolean(spec) && isRecord(savedFlags) && LOADOUT_KEYS.every((key) => (
        Array.isArray(savedFlags[key])
        && savedFlags[key].length === spec[key].length
        && savedFlags[key].every((value) => typeof value === 'boolean')
    ));
    if (completeLedger)
        return factoryFlagsForLoadout(shipId, { ...loadout, factory: savedFlags });
    const flags = emptyFactoryFlags(shipId);
    const claimed = new Set();
    for (const key of LOADOUT_KEYS) {
        for (const [index, id] of (loadout?.[key] ?? []).entries()) {
            if (!FACTORY_BASELINE_IDS.includes(id) || claimed.has(id))
                continue;
            flags[key][index] = true;
            claimed.add(id);
        }
    }
    return flags;
};
const factoryCounts = (shipId, loadout, flags) => {
    const counts = {};
    for (const key of LOADOUT_KEYS)
        for (const [index, isFactory] of (flags?.[key] ?? []).entries()) {
            const id = loadout?.[key]?.[index];
            if (isFactory && id)
                counts[id] = (counts[id] ?? 0) + 1;
        }
    return counts;
};
const defaultFireGroups = (shipId) => {
    const spec = specFor(shipId);
    const assignments = {};
    for (const [index, slot] of (spec?.guns ?? []).entries())
        assignments[slot.id] = index % 2 === 0 ? 'A' : 'B';
    return { activeGroup: 'A', assignments, firingModes: { A:'together', B:'together' } };
};

const normalizeFireGroups = (shipId, source) => {
    const defaults = defaultFireGroups(shipId);
    const raw = source && typeof source === 'object' ? source : {};
    const assignments = { ...defaults.assignments };
    const supplied = raw.assignments ?? raw.gunGroups ?? raw.guns;
    if (supplied && typeof supplied === 'object') {
        for (const [mountId, group] of Object.entries(supplied))
            if (Object.hasOwn(assignments, mountId) && (group === 'A' || group === 'B'))
                assignments[mountId] = group;
    }
    return { activeGroup: raw.activeGroup === 'ALL' ? 'ALL' : raw.activeGroup === 'B' ? 'B' : 'A', assignments, firingModes: { A:raw.firingModes?.A==='alternating'?'alternating':'together', B:raw.firingModes?.B==='alternating'?'alternating':'together' } };
};

const emptyLoadout = (shipId) => {
    const spec = specFor(shipId);
    if (!spec)
        return { guns: [], launchers: [], turrets:[], power:[], drive: [], defense: [], utility: [], droneBays: [] };
    return {
        guns: spec.guns.map(() => null),
        turrets:spec.turrets.map(()=>null),power:[],
        launchers: spec.launchers.map(() => null),
        drive: spec.drive.map(() => null),
        defense: spec.defense.map(() => null),
        utility: spec.utility.map(() => null),
        droneBays: createDefaultDroneBays(shipId),
        mountSchema:5,fireGroups: defaultFireGroups(shipId),
    };
};

export const outfitSlotValues = (source, key) =>
    source?.[key] ?? source?.[key === 'guns' ? 'gun' : key === 'launchers' ? 'launcher' : key];

const rawSlots = (source, key, mounts) => {
    const value = outfitSlotValues(source, key);
    if (Array.isArray(value))
        return value;
    if (value && typeof value === 'object')
        return mounts.map((slot) => value[slot.id] ?? null);
    return [];
};

/** Return a legal-shaped loadout. Invalid entries are dropped; call
 * validateLoadout first when the caller needs the rejection reason. */
export const normalizeLoadout = (shipId, source = {}) => {
    const spec = specFor(shipId);
    if (!spec)
        return emptyLoadout(shipId);
    // Build the final arrays once. The empty-fit factory would also create a
    // set of drone bays and gun groups that every read immediately discards.
    const slots = key => {
        const mounts = spec[key];
        const values = rawSlots(source, key, mounts);
        return mounts.map((slot, index) => {
            const item = itemFor(values[index]);
            return item && itemFitsMount(item, slot) ? item.id : null;
        });
    };
    return {
        guns:slots('guns'), turrets:slots('turrets'), power:slots('power'),
        launchers:slots('launchers'), drive:slots('drive'), defense:slots('defense'), utility:slots('utility'),
        droneBays:normalizeDroneBays(shipId,source?.droneBays), mountSchema:5,
        fireGroups:normalizeFireGroups(shipId,source?.fireGroups),
    };
};

const standardFit = (shipId, loadout) => {
    shipId=shipModel(shipId);
    const spec = specFor(shipId);
    if (!spec)
        return loadout;
    const baseline = ['wayfarer','torsas'].includes(shipId) ? ['beam-emitter']
        : ['speedster','scrapper','demon','mule'].includes(shipId) ? ['pulse-cannon'] : ['pulse-cannon','gauss-cannon'];
    for (let i = 0; i < spec.guns.length; i++) loadout.guns[i] ??= baseline[i % baseline.length];
    for (let i = 0; i < spec.launchers.length; i++) loadout.launchers[i] ??= 'seeker-launcher';
    if (shipId === 'mule') for (let i = 0; i < spec.turrets.length; i++) loadout.turrets[i] ??= 'pdc';
    let gunOrder = 0;
    for (const [index, mountValue] of spec.guns.entries()) {
        if (!loadout.guns[index])
            continue;
        loadout.fireGroups.assignments[mountValue.id] = gunOrder % 2 === 0 ? 'A' : 'B';
        gunOrder += 1;
    }
    if(shipId==='wayfarer'){loadout.fireGroups.activeGroup='ALL';for(const mount of spec.guns)loadout.fireGroups.assignments[mount.id]='A';}
    return loadout;
};

const normalizeLocker = (locker, factoryOnly = false) => {
    const result = {};
    for (const [rawId, rawCount] of Object.entries(ownObject(locker))) {
        const id = canonicalId(rawId);
        if (!OUTFIT_ITEMS[id] || (factoryOnly && !OUTFIT_ITEMS[id].factoryFit))
            continue;
        const count = integerCount(rawCount);
        if (count > 0)
            result[id] = (result[id] ?? 0) + count;
    }
    return result;
};

const ownedShipIds = (player) => {
    const listed = Array.isArray(player?.ownedShips) ? player.ownedShips : [];
    const result = [...new Set([...listed, player?.shipId].filter((id) => SHIPS[shipModel(id)] && specFor(id)))];
    return result.length ? result : ['wayfarer'];
};

const projectionIds = (state) => {
    const ids = [];
    for (const loadout of Object.values(state.loadouts ?? {})) {
        for (const key of LOADOUT_KEYS)
            for (const id of loadout[key] ?? [])
                if (id && !ids.includes(id))
                    ids.push(id);
    }
    for (const [id, count] of Object.entries(state.locker ?? {}))
        if (count > 0 && !ids.includes(id))
            ids.push(id);
    // Unknown ids from older expansions/save versions live in a sidecar so
    // they cannot be fitted or priced, but compatibility callers must still
    // see them instead of silently losing the original equipment record.
    for (const id of normalizedLegacyEquipment(state.legacyEquipment))
        if (!ids.includes(id))
            ids.push(id);
    return ids;
};

/** Create canonical state for a new career or a list of owned hulls. */
export const createOutfittingState = (ownedShips = ['wayfarer']) => {
    const ids = [...new Set((Array.isArray(ownedShips) ? ownedShips : ['wayfarer']).filter((id) => SHIPS[shipModel(id)] && specFor(id)))];
    if (!ids.length)
        ids.push('wayfarer');
    const loadouts = {};
    const factory = {};
    for (const shipId of ids) {
        loadouts[shipId] = standardFit(shipId, emptyLoadout(shipId));
        factory[shipId] = factoryFlagsForLoadout(shipId, loadouts[shipId]);
    }
    return { schema: OUTFITTING_SCHEMA, locker: {}, factoryLocker: {}, loadouts, factory };
};

const addCount = (target, id, count = 1) => {
    if (!id || count <= 0)
        return target;
    target[id] = (target[id] ?? 0) + count;
    return target;
};
const paidLockerCounts = (state) => {
    const result = normalizeLocker(state?.locker);
    for (const [id, count] of Object.entries(normalizeLocker(state?.factoryLocker, true))) {
        const next = Math.max(0, (result[id] ?? 0) - count);
        if (next > 0)
            result[id] = next;
        else
            delete result[id];
    }
    return result;
};
const addPaidInstalled = (target, shipId, loadout, savedFlags) => {
    const flags = conservativeFactoryFlags(shipId, loadout, savedFlags);
    for (const key of LOADOUT_KEYS)
        for (const [index, id] of (loadout?.[key] ?? []).entries())
            if (id && !flags[key]?.[index])
                addCount(target, id);
    return target;
};

/** Collapse a fleet-era fitting record to one retained hull. Paid equipment
 * from every discarded hull moves to the locker; factory-bound equipment has
 * no resale value and leaves with its hull. */
export const collapseOutfittingToSingleShip = (player = {}, shipId = player?.shipId) => {
    const targetId = SHIPS[shipId] && HULL_HARDPOINTS[shipId] ? shipId : 'wayfarer';
    const source = validCanonicalOutfitting(player.outfitting)
        ? (player.outfitting.schema<OUTFITTING_SCHEMA ? normalizeOutfitting({...player,outfitting:clone(player.outfitting)}) : clone(player.outfitting))
        : migrateLegacyOutfitting(player);
    const targetLoadout = normalizeLoadout(targetId, source.loadouts?.[targetId] ?? {});
    if (!source.loadouts?.[targetId])
        standardFit(targetId, targetLoadout);
    const targetFactory = conservativeFactoryFlags(targetId, targetLoadout, source.factory?.[targetId]);
    const locker = paidLockerCounts(source);
    const owned = new Set(ownedShipIds(player));
    for (const [oldShipId, oldLoadout] of Object.entries(source.loadouts ?? {})) {
        if (oldShipId === targetId || !HULL_HARDPOINTS[oldShipId] || !owned.has(oldShipId))
            continue;
        addPaidInstalled(locker, oldShipId, normalizeLoadout(oldShipId, oldLoadout), source.factory?.[oldShipId]);
    }
    // The fleet-era factory locker was global and cannot say which discarded
    // hull supplied a copy. Retain at most the one baseline entitlement the
    // surviving hull is missing; unattributable extras leave with old hulls.
    const sourceFactoryLocker = normalizeLocker(source.factoryLocker, true);
    const installedFactory = factoryCounts(targetId, targetLoadout, targetFactory);
    const factoryLocker = {};
    for (const id of FACTORY_BASELINE_IDS) {
        const allowance = Math.max(0, (id==='beam-emitter' && targetId==='wayfarer'?2:1) - (installedFactory[id] ?? 0));
        const count = Math.min(allowance, sourceFactoryLocker[id] ?? 0);
        if (count > 0)
            factoryLocker[id] = count;
    }
    const combinedLocker = { ...locker };
    countsAdd(combinedLocker, factoryLocker);
    const result = {
        schema: OUTFITTING_SCHEMA,
        locker: combinedLocker,
        factoryLocker,
        loadouts: { [targetId]: targetLoadout },
        factory: { [targetId]: targetFactory },
    };
    const legacyEquipment = normalizedLegacyEquipment(source.legacyEquipment);
    if (legacyEquipment.length)
        result.legacyEquipment = legacyEquipment;
    return result;
};

/** Prepare a newly commissioned hull. All paid old-hull and locker modules are
 * retained, while every old factory copy leaves with the trade-in. */
export const commissionOutfittingForShip = (player = {}, shipId) => {
    const targetId = SHIPS[shipId] && HULL_HARDPOINTS[shipId] ? shipId : undefined;
    if (!targetId)
        return undefined;
    const source = validCanonicalOutfitting(player.outfitting)
        ? (player.outfitting.schema<OUTFITTING_SCHEMA ? normalizeOutfitting({...player,outfitting:clone(player.outfitting)}) : clone(player.outfitting))
        : migrateLegacyOutfitting(player);
    const locker = paidLockerCounts(source);
    const owned = new Set(ownedShipIds(player));
    for (const [oldShipId, oldLoadout] of Object.entries(source.loadouts ?? {})) {
        if (!HULL_HARDPOINTS[oldShipId] || !owned.has(oldShipId))
            continue;
        addPaidInstalled(locker, oldShipId, normalizeLoadout(oldShipId, oldLoadout), source.factory?.[oldShipId]);
    }
    const result = createOutfittingState([targetId]);
    result.locker = locker;
    const legacyEquipment = normalizedLegacyEquipment(source.legacyEquipment);
    if (legacyEquipment.length)
        result.legacyEquipment = legacyEquipment;
    return result;
};

/**
 * Convert a legacy flat equipment array into per-hull fits.  The current hull
 * gets first claim on old gear; anything that cannot fit goes into the counted
 * locker. Factory pulse/gauss/seeker modules are seeded for every owned hull;
 * they are ordinary counted modules after that.
 */
export const migrateLegacyOutfitting = (player = {}) => {
    const ships = ownedShipIds(player);
    const currentShip = SHIPS[player.shipId] && HULL_HARDPOINTS[player.shipId] ? player.shipId : ships[0];
    const state = createOutfittingState(ships);
    // Give legacy items a clear bay before seeding factory weapons. This
    // preserves an old upgrade whenever an appropriate bay exists.
    state.factoryLocker = {};
    state.factory = {};
    for (const shipId of ships) {
        state.loadouts[shipId] = emptyLoadout(shipId);
        state.factory[shipId] = emptyFactoryFlags(shipId);
    }

    const locker = {};
    const factoryLocker = {};
    const addCount = (target, id, count = 1) => {
        if (!id || count <= 0)
            return;
        target[id] = (target[id] ?? 0) + count;
    };
    const place = (shipId, id) => {
        const spec = specFor(shipId);
        const loadout = state.loadouts[shipId];
        const item = OUTFIT_ITEMS[id];
        for (const key of LOADOUT_KEYS) {
            for (let index = 0; index < spec[key].length; index += 1) {
                if (!loadout[key][index] && itemFitsMount(item, spec[key][index])) {
                    loadout[key][index] = id;
                    return true;
                }
            }
        }
        return false;
    };
    const legacyIds = canonicalLegacyEquipment(player.equipment);
    // Schema-6 careers sometimes stored a purchased weapon only in the
    // active `weaponId` field (the old hydration courtesy added its equipment
    // id later). Bring that ownership into canonical outfitting before the
    // flat compatibility projection is refreshed.
    const weaponItemId = outfitIdForWeapon(player.weaponId);
    if (weaponItemId && !OUTFIT_ITEMS[weaponItemId]?.factoryFit && !legacyIds.some((id) => canonicalId(id) === weaponItemId))
        legacyIds.push(weaponItemId);
    for (const rawId of legacyIds) {
        const id = canonicalId(rawId);
        const item = OUTFIT_ITEMS[id];
        if (!item) {
            // Keep unknown historical ids visible to old callers. They cannot
            // be fitted or priced, so retain them in a migration sidecar.
            if (typeof rawId === 'string')
                state.legacyEquipment = [...(state.legacyEquipment ?? []), rawId];
            continue;
        }
        if (!place(currentShip, id))
            locker[id] = (locker[id] ?? 0) + 1;
    }
    const baselineSeeded = {};
    for (const shipId of ships) {
        standardFit(shipId, state.loadouts[shipId]);
        if (['wayfarer','torsas'].includes(shipId)) addCount(locker,'beam-emitter',2-state.loadouts[shipId].guns.filter(id=>id==='beam-emitter').length);
        baselineSeeded[shipId] = Object.fromEntries(FACTORY_BASELINE_IDS.map((id) => [id, allItemsInLoadout(state.loadouts[shipId]).includes(id)]));
    }
    const currentLoadout = state.loadouts[currentShip];
    // Every owned hull receives one bound copy of each factory baseline. When
    // old gear fills the bays, keep that copy in both ledgers: the ordinary
    // locker makes it usable, while factoryLocker preserves its unsellable
    // origin. The two counts are consumed together when it is fitted later.
    for (const shipId of ships) {
        for (const id of FACTORY_BASELINE_IDS) {
            if (baselineSeeded[shipId]?.[id] || allItemsInLoadout(state.loadouts[shipId]).includes(id))
                continue;
            addCount(locker, id);
            addCount(factoryLocker, id);
        }
        state.factory[shipId] = factoryFlagsForLoadout(shipId, state.loadouts[shipId]);
    }
    // Preserve the old active weapon selection when it is installed. New
    // flight code can read activeGroup without consulting the flat projection.
    const activeWeapon = outfitIdForWeapon(player.weaponId);
    if (activeWeapon) {
        const activeItem = OUTFIT_ITEMS[activeWeapon];
        const activeIndex = (specFor(currentShip)?.guns ?? []).findIndex((slot, index) => currentLoadout.guns[index] === activeItem?.id);
        if (activeIndex >= 0)
            currentLoadout.fireGroups.activeGroup = currentLoadout.fireGroups.assignments[(specFor(currentShip)?.guns ?? [])[activeIndex].id] ?? 'A';
    }
    state.locker = locker;
    state.factoryLocker = factoryLocker;
    return state;
};

const validCanonicalOutfitting = (source) => {
    if (!isRecord(source) || ![1,2,3,4,5,OUTFITTING_SCHEMA].includes(source.schema) || !isRecord(source.locker) || !isRecord(source.loadouts))
        return false;
    if (source.factoryLocker !== undefined && !isRecord(source.factoryLocker))
        return false;
    if (source.factory !== undefined && !isRecord(source.factory))
        return false;
    if (source.legacyEquipment !== undefined && !Array.isArray(source.legacyEquipment))
        return false;
    if (Object.values(source.loadouts).some((loadout) => !isRecord(loadout)))
        return false;
    if (Object.values(source.factory ?? {}).some((flags) => !isRecord(flags)))
        return false;
    return true;
};

function currentMounts(source,raw,spec) {
    return raw?.mountSchema === 5 && source.schema === OUTFITTING_SCHEMA &&
        LOADOUT_KEYS.every(key => Array.isArray(raw[key]) && raw[key].length === spec[key].length &&
            raw[key].every((id,i) => !id || itemFitsMount(id,spec[key][i])));
}

/** Normalize (and return) player.outfitting without trusting malformed save
 * data. The player object is mutated only at its `outfitting` property. */
export const normalizeOutfitting = (player = {}) => {
    const source = validCanonicalOutfitting(player.outfitting)
        ? player.outfitting
        : migrateLegacyOutfitting(player);
    const ships = ownedShipIds(player);
    const state = { schema: OUTFITTING_SCHEMA, locker: normalizeLocker(source.locker), factoryLocker: normalizeLocker(source.factoryLocker, true), loadouts: {}, factory: {} };
    for (const shipId of ships) {
        const raw = source.loadouts[shipId];
        const flags = source.factory?.[shipId];
        const spec = specFor(shipId);
        if (currentMounts(source,raw,spec)) {
            const fit = normalizeLoadout(shipId, raw);
            state.loadouts[shipId] = fit;
            state.factory[shipId] = conservativeFactoryFlags(shipId, fit, flags);
            continue;
        }
        const legacy = usesSharedWeaponMounts(source.schema, raw);
        const gunBoundary = legacySharedGunCount(shipId);
        const assignments = {...raw?.fireGroups?.assignments};
        const slots = {};
        const migratedFlags = {};
        for (const key of LOADOUT_KEYS) {
            slots[key] = spec[key].map(() => null);
            migratedFlags[key] = [];
        }
        if (legacy) {
            for (let i = 0; i < Math.min(gunBoundary,spec.guns.length); i++)
                assignments[spec.guns[i].id] = assignments[`${shipId}-weapon-${i}`];
        }
        const sourceKeys = source.schema < 4 ? ['guns','launchers','turrets','utility','power','drive','defense'] : LOADOUT_KEYS;
        for (const key of sourceKeys) {
            const entries = legacy && (key === 'guns' || key === 'launchers')
                ? sharedWeaponEntries(shipId,outfitSlotValues(raw,key))
                : rawSlots(raw,key,spec[key]).entries();
            for (const [i, rawId] of entries) {
                const id = canonicalId(rawId);
                if (!OUTFIT_ITEMS[id]) continue;
                let dest = key, index = i;
                if (legacy && key === 'launchers') index -= gunBoundary;
                if (legacy && key === 'guns' && i >= gunBoundary) index = -1;
                if (source.schema < 4 && ['power','drive','defense','utility'].includes(key)) {
                    dest = 'utility';
                    index = slots.utility.indexOf(null);
                }
                const sourceFlags = outfitSlotValues(flags,key);
                const flag = sourceFlags?.[i] ?? (legacy ? sourceFlags?.[`${shipId}-weapon-${i}`] : undefined);
                if (itemFitsMount(id, spec[dest][index])) {
                    slots[dest][index] = id;
                    migratedFlags[dest][index] = flag;
                } else {
                    state.locker[id] = (state.locker[id] ?? 0) + 1;
                    if (flag && OUTFIT_ITEMS[id].factoryFit) state.factoryLocker[id] = (state.factoryLocker[id] ?? 0) + 1;
                }
            }
        }
        const fit = normalizeLoadout(shipId, {...raw, ...slots, fireGroups:{...raw?.fireGroups, assignments}});
        if (!raw) standardFit(shipId, fit);
        state.loadouts[shipId] = fit;
        const ledger = conservativeFactoryFlags(shipId, fit, undefined);
        for (const key of LOADOUT_KEYS) for (const [i, flag] of migratedFlags[key].entries())
            if (typeof flag === 'boolean') ledger[key][i] = flag && Boolean(OUTFIT_ITEMS[fit[key][i]]?.factoryFit);
        state.factory[shipId] = ledger;
    }
    // A semantically damaged canonical record can still pass the shape check
    // while silently dropping a module that remains in the old compatibility
    // projection. Recover one copy of any such known item into paid locker
    // stock; modern commits keep the projection exact, so this does not revive
    // legitimately sold equipment.
    const represented = new Set(Object.keys(state.locker));
    for(const id of Object.keys(state.locker))represented.add(equipmentBaseId(id));
    for (const loadout of Object.values(state.loadouts))
        for (const id of allItemsInLoadout(loadout)) {
            represented.add(id);represented.add(equipmentBaseId(id));
        }
    for (const rawId of Array.isArray(player.equipment) ? player.equipment : []) {
        const id = canonicalId(rawId);
        if (!OUTFIT_ITEMS[id] || represented.has(id))
            continue;
        state.locker[id] = (state.locker[id] ?? 0) + 1;
        represented.add(id);represented.add(equipmentBaseId(id));
    }
    const activeWeaponItemId = outfitIdForWeapon(player.weaponId);
    if (activeWeaponItemId
        && OUTFIT_ITEMS[activeWeaponItemId]
        && !OUTFIT_ITEMS[activeWeaponItemId].factoryFit
        && !represented.has(activeWeaponItemId)) {
        state.locker[activeWeaponItemId] = (state.locker[activeWeaponItemId] ?? 0) + 1;
        represented.add(activeWeaponItemId);
    }
    const legacyEquipment = normalizedLegacyEquipment(source.legacyEquipment);
    if (legacyEquipment.length)
        state.legacyEquipment = legacyEquipment;
    player.outfitting = state;
    return state;
};

export const loadoutFor = (player, shipId = player?.shipId) => {
    // A read of a current, owned ship needs only its own mounts. Rebuilding
    // every owned hull and the inventory ledger for each Arena offer or
    // equipment preview is expensive on phones. Keep the migration path for
    // damaged and older saves. Both paths give the caller a private copy.
    const source=player?.outfitting, raw=source?.loadouts?.[shipId], spec=specFor(shipId);
    if (spec && SHIPS[shipModel(shipId)] && (shipId===player?.shipId ||
        (Array.isArray(player?.ownedShips) && player.ownedShips.includes(shipId))) &&
        validCanonicalOutfitting(source) && currentMounts(source,raw,spec))
        return normalizeLoadout(shipId,raw);
    const state = normalizeOutfitting({ ...player, outfitting: player?.outfitting ? clone(player.outfitting) : undefined });
    return state.loadouts[shipId] ? clone(state.loadouts[shipId]) : normalizeLoadout(shipId, {});
};

export const installedItemIds = (player, shipId = player?.shipId) => {
    return allItemsInLoadout(loadoutFor(player, shipId));
};

export const installedCounts = (player, shipId = player?.shipId) => {
    const counts = {};
    for (const id of installedItemIds(player, shipId))
        counts[id] = (counts[id] ?? 0) + 1;
    return counts;
};

function allItemsInLoadout(loadout) {
    const items = [];
    for (const key of LOADOUT_KEYS) {
        const slots = loadout?.[key];
        if (slots) for (const id of slots) if (id) items.push(id);
    }
    return items;
}
const itemCount = (ids) => ids.reduce((counts, id) => {
    counts[id] = (counts[id] ?? 0) + 1;
    return counts;
}, {});

const legacyIdFor = Object.freeze(Object.fromEntries(
    Object.values(OUTFIT_ITEMS).filter((item) => item.legacyEquipmentId).map((item) => [item.id, item.legacyEquipmentId]),
));

/** Return the flat compatibility ids for code that has not migrated yet.
 * Canonical ids remain visible alongside historical aliases so no caller
 * has to infer ownership from implicit starter-weapon rules. */
export const projectLegacyEquipment = (player, state = player?.outfitting) => {
    const source = state ?? normalizeOutfitting({ ...player });
    const ids = [];
    for (const id of projectionIds(source)) {
        // Keep canonical ids for the new game layer, plus the historical alias
        // where one exists so old weapon/equipment lookups remain valid during
        // the transition.
        if (!ids.includes(id))
            ids.push(id);
        const baseId=equipmentBaseId(id);if(!ids.includes(baseId))ids.push(baseId);
        const legacyId = legacyIdFor[baseId];
        if (legacyId && !ids.includes(legacyId))
            ids.push(legacyId);
    }
    return ids;
};

/** Resolve a legacy weaponId from the active fire group. The flight layer can
 * still use this while it transitions to reading all assigned gun mounts. */
export const projectLegacyWeaponId = (player, shipId = player?.shipId, group) => {
    const loadout = loadoutFor(player, shipId);
    const active = group === 'A' || group === 'B' || group === 'ALL'
        ? group
        : loadout.fireGroups?.activeGroup === 'ALL' ? 'ALL' : loadout.fireGroups?.activeGroup === 'B' ? 'B' : 'A';
    const spec = specFor(shipId);
    for (const [index, mountValue] of (spec?.guns ?? []).entries()) {
        if (active!=='ALL' && loadout.fireGroups?.assignments?.[mountValue.id] !== active)
            continue;
        const itemId = canonicalId(loadout.guns[index]);
        const item = outfitItem(itemId);
        const weaponId = item?.weaponId ?? item?.effects?.weaponId;
        if (weaponId)
            return weaponId;
    }
    return 'pulse';
};

export const defaultLoadoutFor = (shipId) => {
    const state = createOutfittingState([shipId]);
    return clone(state.loadouts[shipId] ?? emptyLoadout(shipId));
};
export const createDefaultLoadout = defaultLoadoutFor;

export const outfittingUsage = (player, shipId = player?.shipId, draft) => {
    const loadout = draft ? normalizeLoadout(shipId, draft) : loadoutFor(player, shipId);
    return usageForLoadout(shipId, loadout, allItemsInLoadout(loadout));
};

function usageForLoadout(shipId, loadout, ids) {
    const spec = specFor(shipId);
    const cargoBonus = ids.reduce((sum, id) => sum + (OUTFIT_ITEMS[id]?.effects?.cargoCapacity ?? 0), 0);
    const energyPerVolley = { A: 0, B: 0 };
    for (const [index, mountValue] of (spec?.guns ?? []).entries()) {
        const item = OUTFIT_ITEMS[loadout.guns?.[index]];
        if (!item)
            continue;
        const group = loadout.fireGroups?.assignments?.[mountValue.id] === 'B' ? 'B' : 'A';
        energyPerVolley[group] += Number(item.energyCost ?? 0);
    }
    return {
        energyPerVolley,
        cargoBonus,
        cargoCapacity: (SHIPS[shipModel(shipId)]?.cargo ?? 0) + cargoBonus,
        loadout,
    };
}

const guildRank = (player, guild) => Number(player?.guildRank?.[guild] ?? player?.guildRep?.[guild] ?? 0);
// Ordinary availability names the original dealers with bespoke ranges.
// A restricted item, unlike those ranges, has a galaxy-wide allowlist.
const localDealers = new Set(itemRecords.flatMap(item => item.restrictedStock ? [] : item.availability ?? []));
export const itemAvailable = (player, itemOrId, locationId = player?.dockedAt) => {
    const item = itemFor(itemOrId);
    if (!item)
        return false;
    if (item.lootOnly) return false;
    const location = LOCATIONS[locationId];
    const localRange = (!location?.services?.outfitting || localDealers.has(locationId)) && location?.faction !== 'alliance';
    if (item.availability?.length && locationId && (item.restrictedStock || localRange) && !item.availability.includes(locationId))
        return false;
    if (item.requiredGuild && guildRank(player, item.requiredGuild) < (item.requiredRank ?? 0))
        return false;
    return true;
};

const dealerFloor = {rook:3, argent:3, 'league-yard':3, haven:3, cinderfall:3, helix:2, azure:2, vesper:2, blackglass:2};
export function shopEquipmentTiers(stationId) {
    const location = LOCATIONS[stationId];
    if (!location?.services?.outfitting) return [];
    const tier = Math.max(dealerFloor[stationId] ?? 1, careerEquipmentTier(location.security));
    if (tier === 3) return location.portSize === 'outpost' ? [1, 3] : [1, 2, 3];
    return tier === 2 ? [1, 2] : [1];
}

export const dealerPeriod = world => Math.floor(Math.max(0, Number(world?.time) || 0) / 1800);
export function shopEquipmentStock(player, stationId, world) {
    const location = LOCATIONS[stationId];
    if (!location?.services?.outfitting || !dealerOpen(player, stationId)) return [];
    const stock = Object.values(BASE_OUTFIT_ITEMS).filter(base => itemAvailable(player, base, stationId));
    if (location.portSize !== 'outpost') return stock;

    // Shuffle once, reserve compatible parts, then fill from the same draw.
    // An outfitter previewing a parked ship still orders for the active hull.
    const rng = seededRandom(`${world?.seed ?? 0}:equipment:${stationId}:${dealerPeriod(world)}`);
    for (let i = stock.length - 1; i > 0; --i) {
        const j = Math.floor(rng() * (i + 1));
        [stock[i], stock[j]] = [stock[j], stock[i]];
    }
    const spec = specFor(player.shipId);
    const selected = new Set();
    for (const [category, key] of [['gun','guns'], ['launcher','launchers'], ['defense','utility'], ['power','utility'], ['drive','utility']]) {
        const part = stock.find(base => base.category === category && spec?.[key].some(mount => itemFitsMount(base, mount)));
        if (part) selected.add(part);
    }
    for (const part of stock) {
        if (selected.size === 8) break;
        selected.add(part);
    }
    return [...selected];
}

export function shopItemTiers(base, stationId) {
    return shopEquipmentTiers(stationId).filter(tier => tier >= (base.tier ?? 1) && (base.category !== 'drone' || tier === 1));
}

const addError = (errors, code, detail = {}) => errors.push({ code, ...detail });

/** Validate a proposed assignment before pricing it. `options.cargoMass` (or
 * `options.currentCargoMass`) is the mass already in the hold. */
export const validateLoadout = (player = {}, shipId = player.shipId, draft = {}, options = {}) => {
    const errors = [];
    const spec = specFor(shipId);
    if (!SHIPS[shipId] || !spec) {
        addError(errors, 'unknown-ship', { shipId });
        return { ok: false, code: errors[0].code, errors, shipId };
    }
    if (Array.isArray(player.ownedShips) && player.ownedShips.length && !player.ownedShips.includes(shipId))
        addError(errors, 'ship-not-owned', { shipId });
    const raw = draft ?? {};
    const normalized = normalizeLoadout(shipId, raw);
    errors.push(...validateDroneBays(shipId, raw.droneBays, player.droneFleet));
    for (const key of LOADOUT_KEYS) {
        const mounts = spec[key];
        const values = rawSlots(raw, key, mounts);
        if (values.length > mounts.length)
            addError(errors, 'too-many-items', { slot: key });
        for (let index = 0; index < Math.min(values.length, mounts.length); index += 1) {
            const rawId = values[index];
            if (rawId == null || rawId === '')
                continue;
            const id = canonicalId(rawId);
            const item = itemFor(rawId);
            if (!item) {
                addError(errors, 'unknown-item', { itemId: rawId, slot: key, index });
                continue;
            }
            if (!itemFitsMount(item, mounts[index]))
                addError(errors, 'incompatible-mount', { itemId: id, slot: key, index, mount: mounts[index] });
            else if (normalized[key][index] !== id)
                addError(errors, 'invalid-item', { itemId: id, slot: key, index });
        }
    }
    // Every eligible Arena reward is validated before the draw. The draft
    // above is already a private, normalized fit, including its drone bays.
    const installed = allItemsInLoadout(normalized);
    const usage = usageForLoadout(shipId, normalized, installed);
    const cargoMassValue = options.cargoMass ?? options.currentCargoMass ?? options.holdMass ?? player.cargoMass;
    if (Number.isFinite(Number(cargoMassValue)) && Number(cargoMassValue) > usage.cargoCapacity)
        addError(errors, 'cargo-over-capacity', { cargoMass: Number(cargoMassValue), capacity: usage.cargoCapacity });
    const counts = itemCount(installed.map(equipmentBaseId));
    if (normalized.utility.filter(id=>OUTFIT_ITEMS[id]?.activeDevice).length>1)
        addError(errors,'active-device-limit');
    for (const id of UNIQUE_OUTFIT_IDS)
        if ((counts[id] ?? 0) > 1)
            addError(errors, 'duplicate-unique-module', { itemId: id, count: counts[id] });
    return {
        ok: errors.length === 0,
        code: errors[0]?.code ?? 'ok',
        errors,
        shipId,
        loadout: normalized,
        usage,
    };
};

const countsAdd = (target, source, sign = 1) => {
    for (const [id, value] of Object.entries(source ?? {})) {
        const next = (target[id] ?? 0) + value * sign;
        if (next > 0)
            target[id] = next;
        else
            delete target[id];
    }
    return target;
};
const countsClone = (source) => ({ ...source });
const positiveDifference = (left, right) => {
    const result = {};
    for (const id of new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})])) {
        const count = Math.max(0, (left?.[id] ?? 0) - (right?.[id] ?? 0));
        if (count > 0)
            result[id] = count;
    }
    return result;
};
const normalizeCountMap = (source) => {
    const result = {};
    for (const [rawId, rawCount] of Object.entries(ownObject(source))) {
        const id = canonicalId(rawId);
        if (!OUTFIT_ITEMS[id])
            continue;
        const count = integerCount(rawCount);
        if (count > 0)
            result[id] = (result[id] ?? 0) + count;
    }
    return result;
};
const ownValue = (source, keys) => {
    for (const key of keys) {
        if (source && Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined)
            return source[key];
    }
    return undefined;
};
const normalizedNumber = (value) => value === null || value === undefined || value === ''
    ? null
    : Number.isFinite(Number(value)) ? Number(value) : null;
const contextCargoMass = (player, options = {}, fallback = undefined) => normalizedNumber(
    ownValue(options, ['cargoMass', 'currentCargoMass', 'holdMass'])
        ?? player?.cargoMass
        ?? fallback,
);
const contextLocation = (player, options = {}, fallback = undefined) => {
    const supplied = ownValue(options, ['locationId']);
    return supplied !== undefined ? supplied : player?.dockedAt ?? fallback ?? null;
};
const contextSnapshot = (player, shipId, options = {}, fallbackCargoMass) => ({
    credits: Number(player?.credits ?? 0),
    shipId,
    currentShipId: player?.shipId ?? null,
    dockedAt: player?.dockedAt ?? null,
    locationId: contextLocation(player, options),
    ownedShips: clone(player?.ownedShips ?? null),
    guildRank: clone(player?.guildRank ?? null),
    guildRep: clone(player?.guildRep ?? null),
    reputation: clone(player?.reputation ?? null),
    cargo: clone(player?.cargo ?? null),
    sealedCargo: clone(player?.sealedCargo ?? null),
    // Keep both the raw save value and the effective value used for cargo
    // validation. The raw field catches hand-edited/derived-state changes;
    // the effective field covers callers that supply a calculated hold mass.
    rawCargoMass: clone(player?.cargoMass ?? null),
    cargoMass: contextCargoMass(player, options, fallbackCargoMass),
    legacyEquipment: clone(player?.equipment ?? null),
    outfitting: clone(player?.outfitting ?? null),
});
const fingerprint = (player, shipId, options = {}, fallbackCargoMass) => JSON.stringify(contextSnapshot(player, shipId, options, fallbackCargoMass));
const priceTotal = (player, counts) => Object.entries(counts).reduce((sum, [id, count]) => sum + dealerPrice(player, OUTFIT_ITEMS[id]?.price ?? 0) * count, 0);

const normalizedRequest = (shipId, loadout, purchases = {}, sales = {}) => ({
    shipId,
    loadout: clone(normalizeLoadout(shipId, loadout)),
    purchases: normalizeCountMap(purchases),
    sales: normalizeCountMap(sales),
});

const requestFromQuote = (quote) => {
    const raw = quote?.request;
    const shipId = raw?.shipId ?? quote?.shipId;
    if (typeof shipId !== 'string' || !isRecord(raw))
        return undefined;
    if (!isRecord(raw.loadout) || !isRecord(raw.purchases) || !isRecord(raw.sales))
        return undefined;
    return normalizedRequest(shipId, raw.loadout, raw.purchases, raw.sales);
};

/**
 * Price a complete staged fit. Missing non-standard copies are automatically
 * purchased, which lets the dock use one deterministic path for “buy and
 * install” and for rearranging existing stock. `options.purchases`/`buy` can
 * stage extra locker copies; `options.sales`/`sell` sells locker copies at 70%.
 */
export const quoteOutfitting = (player = {}, shipId = player.shipId, draft, options = {}) => {
    if(player.storedShips?.[shipId]?.lost || player.storedShips?.[shipId]?.wingId)
        return {ok:false,code:'ship-reserved',errors:[{code:'ship-reserved'}],shipId};
    const safeOptions = isRecord(options) ? options : {};
    const actualDock = player?.dockedAt ?? null;
    if (!actualDock)
        return { ok: false, code: 'not-docked', errors: [{ code: 'not-docked' }], shipId };
    if (!LOCATIONS[actualDock]?.services?.outfitting || !dealerOpen(player))
        return { ok: false, code: 'service-unavailable', errors: [{ code: 'service-unavailable', locationId: actualDock }], shipId };
    const locationId = contextLocation(player, safeOptions);
    if (locationId !== actualDock)
        return { ok: false, code: 'location-mismatch', errors: [{ code: 'location-mismatch', locationId, dockedAt: actualDock }], shipId };
    const workingPlayer = { ...player, outfitting: player?.outfitting ? clone(player.outfitting) : undefined };
    const state = normalizeOutfitting(workingPlayer);
    const current = state.loadouts[shipId] ?? normalizeLoadout(shipId, {});
    // Older dock callers stage only generic sockets. Preserve drone ownership
    // when that field is omitted. Dedicated service/refit commits come later.
    const supplied = draft ? { ...draft, droneBays: draft.droneBays ?? current.droneBays } : current;
    const requested = normalizeLoadout(shipId, supplied);
    const explicitPurchases = normalizeCountMap(safeOptions.purchases ?? safeOptions.buy);
    const explicitSales = normalizeCountMap(safeOptions.sales ?? safeOptions.sell);
    if(Object.entries(explicitSales).some(([id,n])=>n>0&&equipmentBaseId(id)==='beam-emitter')&&!requested.guns.some(id=>itemFor(id)?.category==='gun'&&!itemFor(id)?.effects?.ammoId))return {ok:false,code:'last-ammo-free-weapon',errors:[{code:'last-ammo-free-weapon'}],shipId};
    // Price the staged fit before anything can refuse it. Every refusal below
    // reports this number, because the dock labels its install control from it:
    // while it was missing, a 5.400 cr purchase behind a quote that failed for
    // credits, mass or cargo was offered as a free install from an empty locker.
    const lockerBefore = normalizeLocker(state.locker);
    const currentCounts = itemCount(allItemsInLoadout(current));
    const desiredCounts = itemCount(allItemsInLoadout(requested));
    const available = countsAdd(countsClone(lockerBefore), currentCounts);
    const requiredPurchases = {};
    for (const [id, count] of Object.entries(desiredCounts)) {
        const missing = Math.max(0, count - (available[id] ?? 0));
        if (missing > 0)
            requiredPurchases[id] = missing;
    }
    const purchases = countsClone(requiredPurchases);
    countsAdd(purchases, explicitPurchases);
    const spent = priceTotal(player, purchases);
    const cargoMass = contextCargoMass(player, safeOptions);
    const validationOptions = { ...safeOptions, locationId, cargoMass };
    const validation = validateLoadout(workingPlayer, shipId, supplied, validationOptions);
    if (!validation.ok)
        return { ok: false, code: validation.code, errors: validation.errors, validation, shipId, spent };
    if (JSON.stringify(requested.droneBays) !== JSON.stringify(current.droneBays))
        return { ok: false, code: 'drone-refit-unavailable', errors: [{ code: 'drone-refit-unavailable' }], shipId, spent };
    const request = normalizedRequest(shipId, requested, explicitPurchases, explicitSales);
    const stock = Object.keys(purchases).length ? shopEquipmentStock(player, locationId, safeOptions.world) : [];
    for (const [id, count] of Object.entries(purchases)) {
        const base = BASE_OUTFIT_ITEMS[equipmentBaseId(id)];
        const item = itemFor(id);
        if (!stock.includes(base) || (item.rarity ?? 'common') !== 'common' || !shopItemTiers(base, locationId).includes(item.tier ?? 1))
            return { ok: false, code: 'item-unavailable', errors: [{ code: 'item-unavailable', itemId: id, count }], shipId, spent };
    }
    // Required purchases are consumed by the desired fit. Only copies already
    // in the locker, returned by uninstalling the old fit, or explicitly
    // bought as extras may be sold in this same transaction. This keeps an
    // installed module from being sold out from under its own loadout.
    const returnedToLocker = positiveDifference(currentCounts, desiredCounts);
    const lockerAfterFit = {};
    const allLockerIds = new Set([...Object.keys(lockerBefore), ...Object.keys(currentCounts), ...Object.keys(desiredCounts), ...Object.keys(purchases)]);
    for (const id of allLockerIds) {
        const count = (lockerBefore[id] ?? 0) + (currentCounts[id] ?? 0) + (purchases[id] ?? 0) - (desiredCounts[id] ?? 0);
        if (count > 0)
            lockerAfterFit[id] = count;
    }
    const currentFactoryFlags = state.factory?.[shipId] ?? emptyFactoryFlags(shipId);
    const currentFactoryCounts = factoryCounts(shipId, current, currentFactoryFlags);
    const factoryPool = countsClone(state.factoryLocker ?? {});
    countsAdd(factoryPool, currentFactoryCounts);
    const nextFactoryFlags = emptyFactoryFlags(shipId);
    // Factory copies are consumed before paid/locker copies. A factory copy
    // moved to a different mount remains bound and cannot be sold for credits.
    for (const key of LOADOUT_KEYS) {
        for (const [index, id] of (requested[key] ?? []).entries()) {
            if (!id || (factoryPool[id] ?? 0) <= 0)
                continue;
            nextFactoryFlags[key][index] = true;
            factoryPool[id] -= 1;
        }
    }
    const lockerFactoryAfter = normalizeLocker(factoryPool, true);
    const lockerAvailableForSale = {};
    for (const id of new Set([...Object.keys(lockerAfterFit), ...Object.keys(lockerFactoryAfter)])) {
        const count = Math.max(0, (lockerAfterFit[id] ?? 0) - (lockerFactoryAfter[id] ?? 0));
        if (count > 0)
            lockerAvailableForSale[id] = count;
    }
    const sales = explicitSales;
    for (const [id, count] of Object.entries(sales)) {
        if ((lockerAvailableForSale[id] ?? 0) < count)
            return { ok: false, code: 'not-enough-stock-to-sell', errors: [{ code: 'not-enough-stock-to-sell', itemId: id, count, available: lockerAvailableForSale[id] ?? 0 }], shipId, spent };
    }
    countsAdd(lockerAfterFit, sales, -1);
    const resale = Object.entries(sales).reduce((sum, [id, count]) => sum + count * resaleValue(id, player.inventory?.items[id]), 0);
    const netCost = spent - resale;
    const creditsBefore = Number(player.credits);
    if (!Number.isFinite(creditsBefore) || creditsBefore < 0)
        return { ok: false, code: 'invalid-credits', errors: [{ code: 'invalid-credits', credits: player.credits }], shipId, spent, resale, netCost };
    if (creditsBefore < netCost)
        return { ok: false, code: 'insufficient-credits', errors: [{ code: 'insufficient-credits', credits: creditsBefore, cost: netCost }], shipId, spent, resale, netCost };
    const nextState = clone(state);
    nextState.locker = lockerAfterFit;
    nextState.loadouts[shipId] = requested;
    nextState.factoryLocker = lockerFactoryAfter;
    nextState.factory = nextState.factory ?? {};
    nextState.factory[shipId] = nextFactoryFlags;
    const beforeFingerprint = fingerprint(player, shipId, { cargoMass });
    const afterCredits = creditsBefore - netCost;
    const context = contextSnapshot(player, shipId, { locationId, cargoMass });
    return {
        ok: true,
        code: 'ok',
        shipId,
        loadout: requested,
        afterLoadout: requested,
        beforeLoadout: current,
        usage: validation.usage,
        validation,
        lockerBefore,
        lockerAfter: lockerAfterFit,
        sellable: lockerAvailableForSale,
        purchases,
        sales,
        spent,
        resale,
        netCost,
        cost: netCost,
        creditsBefore,
        creditsAfter: afterCredits,
        returnedToLocker,
        request,
        context,
        contextFingerprint: beforeFingerprint,
        locationId,
        cargoMass,
        beforeFingerprint,
        afterState: nextState,
    };
};

/** Apply a previously accepted quote as one atomic operation. A stale quote
 * cannot overwrite another fitting change made since it was staged. */
export const commitOutfitting = (player, quote, currentOptions = {}) => {
    if (!quote?.ok)
        return { ok: false, code: quote?.code ?? 'invalid-quote' };
    const request = requestFromQuote(quote);
    if (!request)
        return { ok: false, code: 'invalid-quote' };
    const safeOptions = isRecord(currentOptions) ? currentOptions : {};
    const quotedLocation = quote.context?.locationId ?? quote.locationId ?? null;
    // Never infer a current dock from the quote or from a caller-supplied
    // location. An undocked player must fail, and a context override that does
    // not match the actual dock must not authorize a purchase.
    const actualDock = player?.dockedAt ?? null;
    const currentLocation = contextLocation(player, safeOptions);
    if (!actualDock)
        return { ok: false, code: 'not-docked' };
    if (!LOCATIONS[actualDock]?.services?.outfitting || !dealerOpen(player))
        return { ok: false, code: 'service-unavailable' };
    if (!currentLocation || currentLocation !== actualDock || quotedLocation !== currentLocation)
        return { ok: false, code: 'stale-quote' };
    const quotedCargoMass = quote.context?.cargoMass ?? quote.cargoMass;
    const currentCargoMass = contextCargoMass(player, safeOptions, quotedCargoMass);
    const expectedFingerprint = quote.beforeFingerprint ?? quote.contextFingerprint ?? quote.context?.fingerprint;
    if (!expectedFingerprint || fingerprint(player, request.shipId, { cargoMass: currentCargoMass }) !== expectedFingerprint)
        return { ok: false, code: 'stale-quote' };
    // Re-price and re-validate from the normalized request and the current
    // context. Mutable presentation fields on a quote (netCost, afterState,
    // validation, etc.) are never trusted as write input.
    const freshQuote = quoteOutfitting(player, request.shipId, request.loadout, {
        world: safeOptions.world,
        purchases: request.purchases,
        sales: request.sales,
        locationId: currentLocation,
        cargoMass: currentCargoMass,
    });
    if (!freshQuote.ok)
        return { ok: false, code: freshQuote.code, errors: freshQuote.errors, quote: freshQuote };
    if (freshQuote.beforeFingerprint !== expectedFingerprint)
        return { ok: false, code: 'stale-quote' };
    const nextOutfitting = clone(freshQuote.afterState);
    const nextCredits = Number(player.credits ?? 0) - Number(freshQuote.netCost ?? 0);
    // Build every derived value before mutating the player. This keeps a
    // failed projection or validation from leaving a half-applied transaction.
    const nextEquipment = projectLegacyEquipment(player, nextOutfitting);
    const nextWeaponId = projectLegacyWeaponId({
        ...player,
        outfitting: nextOutfitting,
        equipment: nextEquipment,
        weaponId: undefined,
    }, request.shipId, nextOutfitting.loadouts?.[request.shipId]?.fireGroups?.activeGroup);
    player.outfitting = nextOutfitting;
    player.credits = nextCredits;
    player.equipment = nextEquipment;
    player.weaponId = nextWeaponId;
    return { ok: true, code: 'committed', credits: player.credits, outfitting: player.outfitting, quote: freshQuote };
};

export const sellOutfitting = (player, shipId = player?.shipId, sales = {}, options = {}) => {
    const draft = loadoutFor(player, shipId);
    return quoteOutfitting(player, shipId, draft, { ...options, sales });
};
