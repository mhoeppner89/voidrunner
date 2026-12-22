import {ALLIED_REPUTATION, HOSTILE_REPUTATION} from './factions.js';
export {GUILD_FACTIONS} from './factions.js';
import {LEAGUE_HULLS} from './leagueContent.js';
import { GALAXY_LOCATIONS } from './galaxyContent.js';
import { GENERIC_STATION_PORTS } from './genericStationPorts.js';
import { JUMP_ROUTES, SYSTEMS, systemHops } from './galaxy.js';
import {careerRegion} from './careerDanger.js';
import {relocatedPortIds, SECTOR_LOCATIONS, SECTOR_LEGACY_METADATA, SECTOR_GATE_POSITIONS, SECTOR_DEFAULT_DOCKS, SECTOR_SUN_POSITIONS} from './sectorLocations.js';
import {HELIOS_BERTH_CLASSES, MARCH_LOCATIONS, MARCH_DEFAULT_DOCKS, MARCH_SUN_POSITIONS, RETIRED_HELIOS_PORTS} from './heliosMarch.js';

export {FACTION_NAMES} from './factions.js';
export const GUILD_NAMES = {
    merchant: 'Merchant Guild',
    bounty: 'Bounty Hunters Registry',
    mining: 'Prospectors Guild',
    salvage: 'Salvage Union',
    syndicate: 'Red Talon Syndicate',
};
export const GUILD_RANK_THRESHOLDS = Object.freeze([0, 20, 65, 145]);
export const GUILD_RANK_NAMES = {
    merchant: ['Independent', 'Factor', 'Broker', 'Master Trader'],
    bounty: ['Unlicensed', 'Deputy', 'Hunter', 'Warrant Marshal'],
    mining: ['Roughneck', 'Prospector', 'Surveyor', 'Deep-Core Chief'],
    salvage: ['Picker', 'Rigger', 'Recovery Chief', 'Relic Broker'],
    syndicate: ['Unmarked', 'Fence', 'Fixer', 'Kingpin'],
};
export function guildStanding(player, id) {
    const rep = Math.max(0, Number(player.guildRep?.[id]) || 0);
    const rank = Math.min(GUILD_RANK_THRESHOLDS.length - 1, Math.max(0, Math.trunc(player.guildRank?.[id]) || 0));
    const start = GUILD_RANK_THRESHOLDS[rank], nextThreshold = GUILD_RANK_THRESHOLDS[rank + 1];
    const progress = nextThreshold ? Math.max(0, Math.min(100, 100 * (rep - start) / (nextThreshold - start))) : 100;
    return {rep, rank, nextThreshold, progress};
}
export const COMMODITIES = {
    water: {
        id: 'water',
        name: 'Water',
        description: 'Shielded tanks of potable water. Cheap, bulky, always needed.',
        flavor: 'Clean water is never glamorous. It is always cargo.',
        packaging: 'Shielded tanks',
        image: './art/commodities/simplified/water.webp',
        accent: '#59c9e8',
        basePrice: 18,
        mass: 1,
        legal: true,
        category: 'Staples',
    },
    food: {
        id: 'food',
        name: 'Protein',
        description: 'Long-life nutrient blocks and cultivated protein.',
        flavor: 'Crew days, counted and vacuum-sealed.',
        packaging: 'Vacuum cartons',
        image: './art/commodities/simplified/food.webp',
        accent: '#d99b55',
        basePrice: 38,
        mass: 1,
        legal: true,
        category: 'Staples',
    },
    medicine: {
        id: 'medicine',
        name: 'Medigel',
        description: 'Temperature-controlled trauma and anti-radiation compounds.',
        flavor: 'Cold-chain cargo with no room for a late arrival.',
        packaging: 'Cold-chain case',
        image: './art/commodities/simplified/medicine.webp',
        accent: '#70d8c2',
        basePrice: 290,
        mass: 1,
        legal: true,
        category: 'Medical',
    },
    electronics: {
        id: 'electronics',
        name: 'Electronics',
        description: 'Navigation boards, sensor cores, and industrial logic units.',
        flavor: 'Small crates that keep large machines thinking.',
        packaging: 'Anti-static crates',
        image: './art/commodities/simplified/electronics.webp',
        accent: '#65aef2',
        basePrice: 407,
        mass: 1,
        legal: true,
        category: 'Industrial',
    },
    machinery: {
        id: 'machinery',
        name: 'Machinery',
        description: 'Actuators, pumps, drill heads, and pressure-rated assemblies.',
        flavor: 'Heavy replacements for the parts a frontier wears out.',
        packaging: 'Pressure-rated pallet',
        image: './art/commodities/simplified/machinery.webp',
        accent: '#d78b49',
        basePrice: 80,
        mass: 1,
        legal: true,
        category: 'Industrial',
    },
    ore: {
        id: 'ore',
        name: 'Ore',
        description: 'Dense mixed-metal concentrate recovered from frontier rock.',
        flavor: 'Unrefined mass with a refinery waiting at the other end.',
        packaging: 'Lined ore hopper',
        image: './art/commodities/simplified/ore.webp',
        accent: '#b98a61',
        // At Helix's typical surplus, 32 ore sells for about 6,000 credits.
        basePrice: 315,
        mass: 1,
        legal: true,
        category: 'Raw Materials',
    },
    gold: {
        id: 'gold',
        name: 'Gold',
        description: 'Precious metal veins recovered from frontier rock. A rare, valuable find.',
        flavor: 'Assayed, compact, and loud enough to attract pirates.',
        packaging: 'Security ingots',
        image: './art/commodities/simplified/gold.webp',
        accent: '#e9bd4d',
        basePrice: 1800,
        mass: 1,
        legal: true,
        category: 'Precious',
    },
    scrap: {
        id: 'scrap',
        name: 'Scrap',
        description: 'Sorted hull plate, cable, and machinery fragments.',
        flavor: 'Yesterday\'s wreck, tomorrow\'s pressure door.',
        packaging: 'Banded salvage bale',
        image: './art/commodities/simplified/scrap.webp',
        accent: '#8ca39c',
        basePrice: 43,
        mass: 1,
        legal: true,
        category: 'Raw Materials',
    },
    luxuries: {
        id: 'luxuries',
        name: 'Luxuries',
        description: 'Spices, artisan spirits, and prestige consumer goods.',
        flavor: 'What people buy when survival stops taking the whole wage.',
        packaging: 'Cushioned display case',
        image: './art/commodities/simplified/luxuries.webp',
        accent: '#c58ae8',
        basePrice: 413,
        mass: 1,
        legal: true,
        category: 'Luxury',
    },
    arms: {
        id: 'arms',
        name: 'Weapons',
        description: 'Sealed weapon components. Legal only under licensed manifests.',
        flavor: 'Manifest-controlled hardware with a second price off the books.',
        packaging: 'Sealed weapons crate',
        image: './art/commodities/simplified/arms.webp',
        accent: '#df6659',
        basePrice: 439,
        mass: 1,
        legal: false,
        category: 'Restricted',
    },
};
const helixPeople = [
    {
        id: 'mara-vek',
        name: 'Mara Vek',
        relationship: 'Your aunt · your mother’s sister',
        role: 'Bartender and rumor broker',
        marketTipster: true,
        affiliation: 'Vek family',
        portraitSeed: 12,
        lines: [
            'Good to see you. Looking for a drink, a lead, or a quiet berth?',
        ],
    },
    {
        id: 'rin-vek',
        name: 'Rin Vek',
        relationship: 'Your sister',
        role: 'Pilot of the Valkyrie',
        affiliation: 'Vek family',
        portraitSeed: 18,
        lines: [
            // Greeting line. The prologue supplies Rin's own line while it runs
            // (tutorialDialogue), so this one only speaks once that story is
            // over - and it must not promise an escort that never flies.
            'It is good to see the Wanderer flying again.',
        ],
    },

];
const HELIOS_LOCATIONS = {
    helix: {
        id: 'helix',
        name: 'Helix Freeport',
        shortName: 'HELIX',
        kind: 'station',
        // Helix services the Shattered Crown directly: close enough for the rock
        // crown to hang on the horizon, but well outside the active field.
        position: [18000, -8000, -212000],
        radius: 880,
        dockRadius: 1420,
        faction: 'independents',
        guilds: ['merchant', 'salvage'],
        accent: '#d89a43',
        secondary: '#623b24',
        description: 'A rotating freeport built around a refinery spindle. Busy, loud, and commercially neutral.',
        // Home yards sell the first purchase (owner): tier I here, the
        // Mercury at Rook, every other tier II hull one jump out.
        shipsForSale: ['scrapper', 'speedster'],
        economy: { food: 1.08, water: 1.05, medicine: 1.12, electronics: 0.92, machinery: 0.96, ore: 0.9, scrap: 0.92, luxuries: 1.15, arms: 1.08 },
        marketBias: { electronics: 18, machinery: 12, ore: 20, scrap: 18, food: -10, medicine: -8 },
        people: helixPeople,
    },
    rook: {
        id: 'rook',
        name: 'Rookhaven Bastion',
        shortName: 'ROOK',
        kind: 'station',
        position: [164000, 32000, 152000],
        radius: 960,
        dockRadius: 1540,
        faction: 'concord',
        guilds: ['bounty', 'merchant'],
        accent: '#7fb7ca',
        secondary: '#24444f',
        description: 'A fortified patrol station and warrant exchange guarding the outer traffic lanes.',
        shipsForSale: ['talon'],
        economy: { food: 1.14, water: 1.08, medicine: 1.18, electronics: 1.06, machinery: 1.04, ore: 1.1, scrap: 0.88, luxuries: 1.22, arms: 0.96 },
        marketBias: { medicine: -14, arms: 18, scrap: 22, luxuries: -12 },
        people: [],
    },
    vesper: {
        id: 'vesper',
        name: 'Vesper Colony',
        shortName: 'VESPER',
        kind: 'planet',
        position: [-208000, -24000, -180000],
        radius: 15250,
        // Landing engages 5km above the surface, so the surface texture is
        // never seen at close range.
        dockRadius: 20250,
        faction: 'independents',
        guilds: ['mining'],
        accent: '#d77742',
        secondary: '#4f281f',
        description: 'A dry mining world of open pits, pressure domes, and hard-won industrial settlements.',
        shipsForSale: ['scrapper'],
        economy: { food: 1.36, water: 1.28, medicine: 1.25, electronics: 1.12, machinery: 1.2, ore: 0.58, scrap: 0.78, luxuries: 1.45, arms: 1.1 },
        marketBias: { ore: 45, scrap: 25, food: -24, water: -22, machinery: -18 },
        people: [],
    },
    azure: {
        id: 'azure',
        name: 'Azure Reach',
        shortName: 'AZURE',
        kind: 'planet',
        position: [236000, -36000, -144000],
        radius: 17400,
        // Landing engages 5km above the surface, so the surface texture is
        // never seen at close range.
        dockRadius: 22400,
        faction: 'independents',
        guilds: ['merchant'],
        accent: '#65c5b8',
        secondary: '#173d42',
        description: 'An oceanic agricultural world exporting food, biochemicals, and high-value cultured goods.',
        shipsForSale: ['speedster'],
        economy: { food: 0.55, water: 0.62, medicine: 0.82, electronics: 1.28, machinery: 1.34, ore: 1.22, scrap: 1.12, luxuries: 0.72, arms: 1.35 },
        marketBias: { food: 48, water: 38, medicine: 20, machinery: -25, electronics: -18 },
        people: [],
    },
    shardbelt: {
        id: 'shardbelt',
        name: 'The Shattered Crown',
        shortName: 'CROWN',
        kind: 'field',
        position: [18000, -8000, -196000],
        radius: 2340,
        faction: 'independents',
        accent: '#b6a67a',
        secondary: '#332f29',
        description: 'The fractured remains of a giant asteroid, threaded with mineral galleries, rough tunnels and drifting rubble.',
    },
    'mourning-line': {
        id: 'mourning-line',
        name: 'Mourning Line',
        shortName: 'MOURNING',
        kind: 'graveyard',
        // Cairn Yard remains tucked beside the wreck fleet so the graveyard
        // is visible from its approaches and immediately reachable from dock.
        position: [-149994, 21496, 142758],
        // Twelve full-scale Concord wrecks and their cleared approach lanes
        // form a broad battlefield around this exact navigation centre.
        radius: 5000,
        faction: 'independents',
        accent: '#a2b9b0',
        secondary: '#293738',
        description: 'A battlefield graveyard of shattered hulls, unstable reactors, and salvage claims with flexible ownership.',
        scanRouteId: 'helios-verge--keelward',
    },
};

const FULL_DOCK_SERVICES = Object.freeze({
    ordnance: true,
    repair: true,
    market: true,
    bar: true,
    shipyard: true,
    outfitting: true,
    missions: true,
    race: false,
});
const ACTIVITY_SERVICES = Object.freeze({
    ordnance: false,
    repair: false,
    market: false,
    bar: false,
    shipyard: false,
    outfitting: false,
    missions: false,
    race: false,
});
const HELIOS_WITH_SYSTEM = Object.fromEntries(Object.entries(HELIOS_LOCATIONS).map(([id, location]) => [id, {
    ...location,
    systemId: 'helios-verge',
    services: ['station', 'planet'].includes(location.kind) ? FULL_DOCK_SERVICES : ACTIVITY_SERVICES,
}]));

const JUMP_POINT_POSITIONS = Object.freeze({
    ...SECTOR_GATE_POSITIONS,
    'pale-acheron-point': [-230000,-20000,-190000],
    'acheron-pale-point': [240000,10000,200000],
    'verge-meridian-point': [250000, 45000, 210000],
    'meridian-verge-point': [-250000, 18000, 225000],
    'verge-redwake-point': [246291, 26759, 202313],
    'redwake-verge-point': [-70000, -12000, 245000],
    'verge-pale-point': [255000, 50000, 200000],
    'pale-verge-point': [-80000, 10000, 195000],
});
const jumpPointLocations = {};
for (const route of JUMP_ROUTES) {
    const endpoints = [
        [route.fromSystemId, route.toSystemId, route.fromLocationId, route.toLocationId],
        [route.toSystemId, route.fromSystemId, route.toLocationId, route.fromLocationId],
    ];
    for (const [systemId, destinationSystemId, id, destinationLocationId] of endpoints) {
        const destinationSystem = SYSTEMS[destinationSystemId];
        jumpPointLocations[id] = {
            id,
            systemId,
            name: route.kind === 'ungated' ? (route.id === 'siltbank--kestrel-gap' ? `${destinationSystem.name} Evacuation Vector` : `${destinationSystem.name} Passage`) : `${destinationSystem.name} Jump Point`,
            shortName: `TO ${destinationSystem.shortName}`,
            kind: 'jump-point',
            position: JUMP_POINT_POSITIONS[id],
            radius: 460,
            faction: SYSTEMS[systemId].faction ?? (systemId === 'acheron' ? 'alliance' : systemId === 'redwake' ? 'pirates'
                : MARCH_DEFAULT_DOCKS[systemId] && systemId !== 'breakwater' ? 'independents' : 'concord'),
            accent: systemId === 'redwake' ? '#d26759' : '#80bad0',
            secondary: '#202c38',
            description: route.kind === 'ungated' ? route.risk : (route.purpose ?? `A stabilized jump approach linking ${SYSTEMS[systemId].name} with ${destinationSystem.name}.`),
            ...(route.kind === 'ungated' ? {discoveryRouteId:route.id} : {}),
            routeId: route.id,
            destinationSystemId,
            destinationLocationId,
            services: ACTIVITY_SERVICES,
            encounterRate: systemId === 'redwake' || destinationSystemId === 'redwake' ? 0.72 : 0.38,
        };
    }
}

// Temporary concourse assignments until dedicated expansion art is approved.
// IDs survive display-name changes and keep neighbours visually distinct.
const expansionConcourse = {
    'anvil-anvil-assembly-yard': 'anvil-anvil-assembly-yard',
    'aperture-exchange': 'aperture-exchange',
    'argent-argent': 'argent-argent',
    'ash-register-vault': 'ash-register-vault',
    'baseline-depot': 'baseline-depot',
    'beacon-hold': 'beacon-hold',
    'bonded-pier': 'bonded-pier',
    'boreal-boreal': 'boreal-boreal',
    'braidwater-locks': 'braidwater-locks',
    'bulwark-bulwark-garrison': 'bulwark-bulwark-garrison',
    'bulwark-sentinel-anchorage': 'bulwark-sentinel-anchorage',
    'claim-step': 'claim-step',
    'clean-berth': 'clean-berth',
    'common-tank-pier': 'common-tank-pier',
    'coppercut-coppercut-quarry': 'coppercut-coppercut-quarry',
    'crownlight-city': 'crownlight-city',
    'dovetail-cooperative-plant': 'dovetail-cooperative-plant',
    'drifthead-terminal': 'drifthead-terminal',
    'ember-drift-ember-quarry': 'ember-drift-ember-quarry',
    'farwatch-farwatch-observatory': 'farwatch-farwatch-observatory',
    'foundry-exchange': 'foundry-exchange',
    'glass-wash-clinic': 'glass-wash-clinic',
    'handshake-pier': 'handshake-pier',
    'harrow-range-office': 'harrow-range-office',
    'highglass-gallery': 'highglass-gallery',
    'hushstep-torchwell': 'hushstep-torchwell',
    'injector-bank': 'injector-bank',
    'ironlock-ironlock-stockade': 'ironlock-ironlock-stockade',
    'keelworks-keelworks-yard': 'keelworks-keelworks-yard',
    'keelworks-twinlift-drydock': 'keelworks-twinlift-drydock',
    'kestrel-shelter': 'kestrel-shelter',
    'last-light-observatory': 'last-light-observatory',
    'lazaret-lazaret-annex': 'lazaret-lazaret-annex',
    'lumen-lumen-promenade': 'lumen-lumen-promenade',
    'march-breakwater-bastion': 'march-breakwater-bastion',
    'march-cipher-relay': 'march-cipher-relay',
    'march-crosswind-exchange': 'march-crosswind-exchange',
    'march-horizon-terraces': 'march-horizon-terraces',
    'march-lantern-promenade': 'march-lantern-promenade',
    'march-needlepoint-relay': 'march-needlepoint-relay',
    'march-resolute-garrison': 'march-resolute-garrison',
    'millpond-storage': 'millpond-storage',
    'morrow-morrow-gardens': 'morrow-morrow-gardens',
    'morrow-saffron-orchard': 'morrow-saffron-orchard',
    'netloft-workshop': 'netloft-workshop',
    'oath-quay': 'oath-quay',
    'parallax-parallax-observatory': 'parallax-parallax-observatory',
    'reserve-collar': 'reserve-collar',
    'ringflame-coldtrap-gasworks': 'ringflame-coldtrap-gasworks',
    'ringflame-ringflame-works': 'ringflame-ringflame-works',
    'rivet-yard': 'rivet-yard',
    'sable-cut-sable-stockade': 'sable-cut-sable-stockade',
    'saltvault-saltvault-stockade': 'saltvault-saltvault-stockade',
    'sawline-depot': 'sawline-depot',
    'serein-colony': 'serein-colony',
    'shorecall-clinic': 'shorecall-clinic',
    'sidereal-sidereal-laboratory': 'sidereal-sidereal-laboratory',
    'siltbank-colony': 'siltbank-colony',
    'slatefall-slatefall-quarry': 'slatefall-slatefall-quarry',
    'spindle-spindle-exchange': 'spindle-spindle-exchange',
    'stringer-freight-pier': 'stringer-freight-pier',
    'tideglass-cooperative': 'tideglass-cooperative',
    'torchline-torchline-gasworks': 'torchline-torchline-gasworks',
    'towline-exchange': 'towline-exchange',
    'tripoint-tripoint-relay': 'tripoint-tripoint-relay',
    'triskel-triskel-annex': 'triskel-triskel-annex',
    'truce-mooring': 'truce-mooring',
    'turntable-mooring': 'turntable-mooring',
    'unmoored-assembly': 'unmoored-assembly',
    'verdant-verdant-reserve': 'verdant-verdant-reserve',
    'vireo-vireo-quarantine-annex': 'vireo-vireo-quarantine-annex',
    'wardline-wardline-garrison': 'wardline-wardline-garrison',
    'wardstone-wardstone-keep': 'wardstone-wardstone-keep',
    'weir-exchange': 'weir-exchange',
    'whitewater-loadout': 'whitewater-loadout',
};

// Classify the authored services before adding the two universal counters.
function dockServices({dockRadius, services}) {
    if (!dockRadius || !Object.values(services ?? {}).some(Boolean)) return;
    const portSize = services.shipyard ? 'hub' : services.outfitting || services.bar ? 'port' : 'outpost';
    return {portSize, services: Object.freeze({...services, market: true, outfitting: true})};
}

export const LOCATIONS = Object.freeze(Object.fromEntries(Object.entries({
    ...HELIOS_WITH_SYSTEM, ...GALAXY_LOCATIONS, ...GENERIC_STATION_PORTS, ...MARCH_LOCATIONS, ...jumpPointLocations, ...SECTOR_LOCATIONS,
    'meridian:old-relay': {
        id:'meridian:old-relay',systemId:'meridian',kind:'waypoint',faction:'concord',
        anchorId:'meridian-verge-point',name:'Old relay buoy',shortName:'OLD RELAY',radius:8,
        position:JUMP_POINT_POSITIONS['meridian-verge-point'].map((v,i)=>v+[80,770,-130][i]),
        accent:'#ae8963',secondary:'#364453',description:'Restricted gate approach. Maintenance traffic only.',
    },
}).filter(([id]) => !RETIRED_HELIOS_PORTS.has(id) && !relocatedPortIds.has(id)).map(([id,location])=>[id,{...location,...SECTOR_LEGACY_METADATA[id],
    ...dockServices(location),
    // Cairn Yard comes from GALAXY_LOCATIONS, the other Helios ports from HELIOS_WITH_SYSTEM.
    ...(HELIOS_BERTH_CLASSES[id] ? {berthClasses:HELIOS_BERTH_CLASSES[id]} : {}),
    ...(expansionConcourse[id] ? {
        dockArt: expansionConcourse[id],
        serviceArt: expansionConcourse[id] === id ? id : location.dockArt ?? id,
    } : {}),
    // Cap the difference between arriving at the port and receiving clearance.
    ...(location.kind === 'station' ? {dockRadius:Math.min(location.dockRadius, location.radius + 650)} : {}),
    security:careerRegion(location.systemId,id),
    encounterRate:careerRegion(location.systemId,id).jumpChance,
    guildPresence:Object.freeze(Object.fromEntries((location.guilds??[]).map((guild,i)=>[guild,i===0?1:.45]))),
}])));

// Local coordinates are reused in each system. Only the active system is
// rendered and simulated, while these anchors keep each navigation chart
// visually distinct.
export const SYSTEM_SUN_POSITIONS = Object.freeze({
    ...MARCH_SUN_POSITIONS, ...SECTOR_SUN_POSITIONS,
    acheron: [150000,160000,-850000],
    'helios-verge': [-360000, 144000, 800000],
    meridian: [620000, 110000, 690000],
    redwake: [-680000, -60000, 590000],
    'pale-ring': [130000, 260000, 830000],
});
export const SUN_POSITION = SYSTEM_SUN_POSITIONS['helios-verge'];
export const sunPositionForSystem = (systemId) => SYSTEM_SUN_POSITIONS[systemId] ?? SUN_POSITION;
export const DEFAULT_DOCK_LOCATION_BY_SYSTEM = Object.freeze({
    ...MARCH_DEFAULT_DOCKS, ...SECTOR_DEFAULT_DOCKS,
    acheron: 'haven',
    'helios-verge': 'helix',
    meridian: 'meridian-prime',
    redwake: 'cinder',
    'pale-ring': 'nacre',
});
// A new career still starts with the mining belt selected at Helix.
export const DEFAULT_NAV_LOCATION_BY_SYSTEM = Object.freeze({...DEFAULT_DOCK_LOCATION_BY_SYSTEM, 'helios-verge':'shardbelt'});
// A dealer answers to the port, even when it sells another faction's hull.
const portStanding = (player, port) => player.reputation?.[LOCATIONS[port]?.faction] ?? 0;
export const dealerOpen = (player, port = player.dockedAt) => portStanding(player, port) > HOSTILE_REPUTATION;
export function dealerPrice(player, listPrice, port = player.dockedAt) {
    const standing = portStanding(player, port);
    return Math.round(listPrice * (standing >= 60 ? 90 : standing >= ALLIED_REPUTATION ? 95 : 100) / 100);
}
// Concord registers civilian supply runs throughout the Helios March.
export function supplySponsor(port) {
    const site = LOCATIONS[port];
    if (site?.faction === 'concord' || site?.faction === 'alliance') return site.faction;
    if (site?.faction === 'independents' && SYSTEMS[site.systemId]?.sectorId === 'helios-march') return 'concord';
}
export const dockArtId = id => LOCATIONS[id]?.dockArt ?? id;

export const DOCK_LOCATION_IDS = Object.freeze(Object.keys(LOCATIONS).filter(id => LOCATIONS[id].portSize));
export const MARKET_LOCATION_IDS = Object.freeze(DOCK_LOCATION_IDS.filter((id) => LOCATIONS[id].services?.market));
export const MISSION_LOCATION_IDS = Object.freeze(DOCK_LOCATION_IDS.filter((id) =>
    LOCATIONS[id].services?.missions || LOCATIONS[id].services?.race));
export const NAV_LOCATION_IDS = Object.freeze(Object.keys(LOCATIONS));
// Preserve catalogue order and return an independent list to each caller.
function locationsBySystem(ids) {
    const groups = new Map();
    for (const id of ids) {
        const system = LOCATIONS[id].systemId;
        if (!groups.has(system)) groups.set(system, []);
        groups.get(system).push(id);
    }
    return system => groups.get(system)?.slice() ?? [];
}
export const locationIdsForSystem = locationsBySystem(NAV_LOCATION_IDS);
export const navLocationIdsForSystem = locationIdsForSystem;
export const dockLocationIdsForSystem = locationsBySystem(DOCK_LOCATION_IDS);
export const marketLocationIdsForSystem = locationsBySystem(MARKET_LOCATION_IDS);
export const activityLocationIdsForSystem = locationsBySystem(NAV_LOCATION_IDS.filter(id =>
    ['field', 'graveyard', 'rings'].includes(LOCATIONS[id].kind)));
export const EQUIPMENT = {
    'engine-mk2': {
        id: 'engine-mk2',
        name: 'Overburn Engine Core',
        category: 'engine',
        price: 8400,
        description: 'Higher sustained thrust and a cooler afterburn cycle.',
        stat: '+18% speed and acceleration',
    },
    'thrusters-mk2': {
        id: 'thrusters-mk2',
        name: 'Vector Thruster Rack',
        category: 'maneuver',
        price: 7200,
        description: 'Reinforced attitude jets with faster spool and recovery.',
        stat: '+22% turn authority',
    },
    'shield-mk2': {
        id: 'shield-mk2',
        name: 'Dual-Layer Shield Grid',
        category: 'shield',
        price: 9600,
        description: 'A larger shield reserve with improved recharge control.',
        stat: '+45 shield capacity',
    },
    'armor-mk2': {
        id: 'armor-mk2',
        name: 'Ablative Hull Weave',
        category: 'hull',
        price: 6500,
        description: 'Segmented sacrificial plating around the pressure hull.',
        stat: '+40 hull integrity',
    },
    'pulse-mk2': {
        id: 'pulse-mk2',
        name: 'Pulse Laser II',
        category: 'weapon',
        price: 10200,
        description: 'Tighter pulse timing and higher-energy emitter chambers.',
        stat: 'Tier II pulse laser',
        requiredGuild: 'bounty',
        requiredRank: 1,
    },
    'pdc-cluster': {
        id: 'pdc-cluster',
        name: 'Point-Defense Cluster',
        category: 'weapon',
        price: 4400,
        description: 'Prioritises incoming missiles. Fires ten-round bursts at your selected hostile within 90 units; weak against shields, effective against exposed hull.',
        stat: 'Missile priority · 90u range · 10-round bursts',
    },
    'ripper-scattergun': {
        id: 'ripper-scattergun',
        name: 'Ripper Scattergun',
        category: 'weapon',
        price: 3600,
        description: 'Seven-pellet shell cloud for turning fights. Devastating inside their turn circle, useless beyond it.',
        stat: '7 pellets · wins inside ~55u',
    },
    'ion-lance': {
        id: 'ion-lance',
        name: 'Ion Lance',
        category: 'weapon',
        price: 5600,
        description: 'Shield-cracking discharge that jams target guns on every hit. The opener that makes kinetics land harder.',
        stat: '×4 vs shields · 1.8s gun jam',
    },
    'sunlance-mortar': {
        id: 'sunlance-mortar',
        name: 'Sunlance Plasma Mortar',
        category: 'weapon',
        price: 7200,
        description: 'Lobbed plasma orbs with splash falloff and clinging burn. Siege ordnance for camps, freighters, and patience.',
        stat: 'Splash r=26 · 6/s burn ×4s',
    },
    'radar-mk2': {
        id: 'radar-mk2',
        name: 'Long-Baseline Radar',
        category: 'radar',
        price: 5400,
        description: 'Improves target acquisition, scan range, and threat classification.',
        stat: '+50% target range · +50% scan range',
    },
    'cargo-pods': {
        id: 'cargo-pods',
        name: 'External Cargo Pods',
        category: 'cargo',
        price: 4800,
        description: 'Armored modular pods mounted along the lower keel.',
        stat: '+18 cargo mass',
        requiredGuild: 'merchant',
        requiredRank: 1,
    },
    'salvage-mk2': {
        id: 'salvage-mk2',
        name: 'Salvage Targeting',
        category: 'salvage',
        price: 8100,
        description: 'Optimizes weapon impact on wreckage and extends recovery range for disabled drones.',
        stat: '+70% salvage impact · 170 km drone recovery range',
        requiredGuild: 'salvage',
        requiredRank: 1,
    },
};
// Player hulls share tier/role metadata across the shipyard and simulation.
// Tier reads as a career step and as a combat band: the durability curves are
// balanced so a tier-3 combat hull beats a tier-2 and a tier-2 beats a tier-1,
// while a tier-3 hauler fights at the tier-2 combat level (see
// .freebuff/balance/main-loadouts.mjs, which grades exactly that ladder).
// Names describe the model, while saved IDs and the names of individual ships
// remain stable (the family's Hestia is called Wanderer).
// Shipyard prices reflect shared-loadout, factory-fit and upgraded stock duels.
// Career prices also value cargo, drone bays and capital-strike capability.
export const CONCORD_CAPITAL_CLASSES = Object.freeze({
    frigate: 'Janus', cruiser: 'Minerva', battleship: 'Mars', carrier: 'Juno',
});
export const SHIPS = {
    wayfarer: {
        id: 'wayfarer',
        progressesTo: ["scrapper", "speedster", "talon", "prospector", "mule"],
        role: "allrounder",
        // The family starter: shown below tier I in the yard and never sold.
        // Systems that scale by hull tier still treat it as tier I.
        tier: 1,
        starter: true,
        name: 'Hestia',
        className: 'MPR-7 Utility Cutter',
        variant: 'kestrel',
        personality: 'Balanced all-rounder',
        price: 0,
        description: 'A modest multipurpose ship with enough hardpoints and utility gear to attempt every frontier career.',
        maxSpeed: 50,
        afterburnSpeed: 75,
        acceleration: 20,
        angularAcceleration: 1.7,
        angularDamping: 2.8,
        shield: 200,
        hull: 200,
        reactorOutput: 10,
        energyCapacity: 60,
        cargo: 30,
        gunDamage: 10,
        shieldRegen: 5,
    },
    vanguard: {
        requiredFaction: 'concord', requiredReputation: ALLIED_REPUTATION,
        id: 'vanguard',
        role: "bomber",
        tier: 3,
        name: 'Bellona',
        className: 'VX-22 Frontier Heavy',
        variant: 'warden',
        personality: "Armored heavy bomber",
        price: 950000,
        description: "Three heavy launcher racks and defensive turrets support sustained attack runs. Strong armor, slow pursuit and a large turning circle.",
        maxSpeed: 60,
        afterburnSpeed: 95,
        acceleration: 30,
        angularAcceleration: 2.7,
        angularDamping: 3.1,
        shield: 420,
        hull: 475,
        reactorOutput: 30,
        energyCapacity: 120,
        cargo: 40,
        gunDamage: 15,
        shieldRegen: 7,
    },
    scrapper: {
        id: 'scrapper', name: 'Balor', className: 'Four-gun Pirate Fighter', variant: 'scrapper',
        role: 'fighter', tier: 1, price: 35000, progressesTo: ['legionary'],
        personality: 'Split-wing pirate raider',
        description: 'A patched charcoal-and-red fighter with four wingtip cannons and twin engine booms.',
        maxSpeed: 60, afterburnSpeed: 95, acceleration: 30,
        angularAcceleration: 3.5, angularDamping: 3.1, lateralMultiplier: 1.1,
        shield: 180, hull: 180, reactorOutput: 15, energyCapacity: 60, cargo: 10, gunDamage: 10,
        shieldRegen: 5,
    },
    demon: {
        id:'demon', name:'Morrigan', className:'Twin-hull Interceptor', variant:'demon',
        role:'interceptor', tier:2, price:200000, progressesTo:['lancer'],
        personality:'Fast close-range interceptor',
        description:'A compact twin-hull interceptor with four forward guns, seeker missiles and powerful paired engines.',
        maxSpeed:75, afterburnSpeed:125, acceleration:45, angularAcceleration:4.2, angularDamping:3.1, lateralMultiplier:1.2,
        shield:260, hull:220, reactorOutput:20, energyCapacity:80, cargo:15, gunDamage:12,
        shieldRegen: 6,
    },
    mule: {
        requiredFaction: 'concord', requiredReputation: 0,
        id:'mule', name:'Argo', className:'Armored Medium Freighter', variant:'mule',
        role:'transport', tier:2, price:220000, progressesTo:['atlas'],
        personality:'Protected convoy freighter',
        description:'An armored transport with a substantial hold, three drives and two defensive PDC positions. Less cargo and industry capacity than Atlas.',
        maxSpeed:40, afterburnSpeed:60, acceleration:15, angularAcceleration:1.1, angularDamping:2.6,
        shield:250, hull:350, reactorOutput:20, energyCapacity:90, cargo:130, gunDamage:8,
        shieldRegen: 6,
    },
    iris: {
        id:'iris', variant:'iris', name:'Iris', className:'TX-4S Ring Scout',
        requiredFaction:'concord', requiredReputation:0,
        role:'interceptor', tier:2, price:210000, progressesTo:['lancer'],
        personality:'Long-range scout',
        description:'Built around the Mercury cockpit, the Iris trades a nose gun and armour for twin drives and a courier hold. Fast on a straight run, wide in a turn.',
        maxSpeed:85, afterburnSpeed:140, acceleration:50, angularAcceleration:3.6, angularDamping:3.1,
        lateralMultiplier:1.1, shield:220, hull:165, reactorOutput:20, energyCapacity:90,
        cargo:30, gunDamage:12, shieldRegen:6,
    },
    talon: {
        requiredFaction: 'concord', requiredReputation: 0,
        id: 'talon',
        progressesTo: ["lancer"],
        role: "interceptor",
        tier: 2,
        name: 'Mercury',
        className: 'TX-4 Courier Interceptor',
        variant: 'talon',
        personality: 'Fast, fragile striker',
        price: 220000,
        description: 'A light, twitchy interceptor built to outrun and out-turn anything it cannot outgun.',
        maxSpeed: 80,
        afterburnSpeed: 130,
        acceleration: 48,
        angularAcceleration: 4.4,
        angularDamping: 3.2,
        lateralMultiplier: 1.2,
        shield: 250,
        hull: 200,
        reactorOutput: 20,
        energyCapacity: 80,
        cargo: 15,
        gunDamage: 12,
        shieldRegen: 6,
    },
    prospector: {
        id: 'prospector',
        progressesTo: ["atlas"],
        role: "industrial",
        tier: 2,
        name: 'Gaia',
        className: 'BP-2 Rock Hauler',
        variant: 'prospector',
        personality: 'Slow, cavernous miner',
        price: 180000,
        description: 'A reinforced ore barge with a deep hold and the patience to sit on a deposit until it is dry.',
        maxSpeed: 40,
        afterburnSpeed: 60,
        acceleration: 15,
        angularAcceleration: 1.2,
        angularDamping: 2.2,
        shield: 200,
        hull: 300,
        reactorOutput: 15,
        energyCapacity: 80,
        cargo: 100,
        gunDamage: 8,
        shieldRegen: 5,
    },
    lancer: {
        requiredFaction: 'concord', requiredReputation: ALLIED_REPUTATION,
        id: 'lancer',
        role: "interceptor",
        tier: 3,
        name: 'Artemis',
        className: 'LN-9 Pursuit Hunter',
        variant: 'lancer',
        personality: "Elite pursuit interceptor",
        price: 1050000,
        description: 'A warrant runner armed and shielded for long chases that end in a shooting match.',
        maxSpeed: 85,
        afterburnSpeed: 140,
        acceleration: 50,
        angularAcceleration: 4.3,
        lateralMultiplier: 1.1,
        angularDamping: 3.0,
        shield: 370,
        hull: 315,
        reactorOutput: 30,
        energyCapacity: 100,
        cargo: 30,
        gunDamage: 19,
        shieldRegen: 7,
    },
    atlas: {
        id: 'atlas',
        role: "industrial",
        tier: 3,
        name: 'Atlas Hauler',
        className: 'AT-5 Bulk Freighter',
        variant: 'atlas-freighter',
        personality: "Heavy industrial freighter",
        price: 1100000,
        description: "Four drone bays, four defensive turrets and a vast hold support mining and bulk freight. Slow acceleration makes route planning and escorts valuable.",
        maxSpeed: 35,
        afterburnSpeed: 55,
        acceleration: 15,
        angularAcceleration: 0.9,
        angularDamping: 1.9,
        shield: 370,
        hull: 525,
        reactorOutput: 25,
        energyCapacity: 120,
        cargo: 180,
        gunDamage: 9,
        shieldRegen: 7,
    },
    blade: {
        requiredFaction: 'concord', requiredReputation: ALLIED_REPUTATION,
        "id": "blade",
        "name": "Victoria",
        "className": "BL-3 Heavy Fighter",
        "variant": "blade",
        "personality": "Elite heavy fighter",
        "description": "Heavy forward guns and three defensive turret positions. Strong sustained pressure, limited cargo and less agility than an interceptor.",
        "tier": 3,
        "role": "fighter",
        "price": 1100000,
        "maxSpeed": 60,
        "afterburnSpeed": 95,
        "acceleration": 30,
        "angularAcceleration": 3.0,
        "angularDamping": 3.0,
        "shield": 420,
        "hull": 420,
        "reactorOutput": 35,
        "energyCapacity": 140,
        "cargo": 20,
        "gunDamage": 12,
        shieldRegen: 8,
},
    jackal: {
        id:'jackal', variant:'jackal', name:'Badb', className:'Scavenger Interceptor',
        npcOnly:true, role:'interceptor', tier:1, price:0,
        maxSpeed:65, afterburnSpeed:105, acceleration:45, angularAcceleration:4, angularDamping:3, lateralMultiplier:1.1,
        shield:160, hull:140, reactorOutput:15, energyCapacity:60, cargo:10, gunDamage:10, shieldRegen:5,
    },
    maul: {
        id:'maul', variant:'maul', name:'Cethlenn', className:'Pod Bomber',
        npcOnly:true, role:'bomber', tier:2, price:0,
        maxSpeed:50, afterburnSpeed:85, acceleration:25, angularAcceleration:2.5, angularDamping:3, lateralMultiplier:1,
        shield:260, hull:320, reactorOutput:20, energyCapacity:90, cargo:25, gunDamage:12, shieldRegen:6,
    },
    reaver: {
        id:'reaver', variant:'reaver', name:'Tethra', className:'Turret Raider',
        npcOnly:true, role:'fighter', tier:3, price:0,
        maxSpeed:60, afterburnSpeed:95, acceleration:30, angularAcceleration:2.9, angularDamping:3, lateralMultiplier:1,
        shield:360, hull:380, reactorOutput:30, energyCapacity:120, cargo:20, gunDamage:12, shieldRegen:7,
    },
    longshot: {
        id:'longshot', variant:'longshot', name:'Lugh', className:'Spinal-Gun Hunter',
        npcOnly:true, role:'fighter', tier:3, price:0,
        maxSpeed:65, afterburnSpeed:100, acceleration:35, angularAcceleration:3, angularDamping:3, lateralMultiplier:1,
        shield:320, hull:290, reactorOutput:30, energyCapacity:120, cargo:20, gunDamage:12, shieldRegen:7,
    },
    ...LEAGUE_HULLS,
};
export const LOCATION_ORDER = Object.freeze([
    'haven','league-yard','cinderfall','acheron-belt',
    'helix', 'rook', 'azure', 'shardbelt', 'vesper', 'mourning-line', 'cairn',
    'meridian-prime', 'argent', 'gatehouse-twelve', 'foundry-lanes',
    'blackglass', 'cinder', 'torchwell', 'redwake-belt',
    'nacre', 'boreal', 'shepherd', 'pale-rings',
    ...Object.keys(GENERIC_STATION_PORTS), ...Object.keys(MARCH_LOCATIONS), ...Object.keys(SECTOR_LOCATIONS),
].filter(id => Object.hasOwn(LOCATIONS, id)));
export const SYSTEM_MAP_EXTENT = 256000;
export const HYPERDRIVE_CRUISE_SPEED = 50000;
export const HYPERDRIVE_SPOOL_SECONDS = 2;
export const ROUTE_DISTANCE_SCALE = 480;
export const displaySpeed = (unitsPerSecond) => unitsPerSecond * 2;
// NPC spawns stay well outside the cloud (their ships drift while the player
// engages); the player's own hyperdrive arrival uses FIELD_ARRIVAL_MARGIN.
const FIELD_ENTRY_MARGIN = 250;
// The player drops right at an ordinary field's rock shell instead of 250
// units outside it. Mourning Line uses this as its predictive drop trigger,
// then resolves the final position into an approach-facing, collision-safe
// capital-wreck pocket; see GameSession.setFieldEntryPosition.
const FIELD_ARRIVAL_MARGIN = -60;
// A system jump is a close-range interaction with the physical gate. The gate
// arms within 1,000 units. The drive lines up a shorter final run without
// crossing the aperture. Ungated passages keep their original approach.
export const JUMP_POINT_ACTIVATION_RADIUS = 1000;
export const hyperdriveArrivalRadius = (location) => {
    if(location.kind==='waypoint')return 500;
    if (location.kind === 'field' || location.kind === 'graveyard' || location.kind === 'rings')
        return location.radius + FIELD_ARRIVAL_MARGIN;
    if (location.kind === 'jump-point')
        return location.discoveryRouteId ? JUMP_POINT_ACTIVATION_RADIUS : 500;
    // Station arrivals should begin outside the landing beacon ring. That
    // leaves a visible, flyable approach after the local hyperdrive drops out.
    if (location.kind === 'station') return Math.max(location.radius * 1.05, location.radius + 450);
    // Measure the final glide from landing clearance, which varies by planet.
    // Uninhabited planets have no landing zone.
    if (location.kind === 'planet')
        return location.dockRadius ? location.dockRadius + 900 : location.radius + 7000;
    return location.radius + 2000;
};
// A pad has a single drop point. Use it for both the obstruction test and
// the actual flight, including approaches from behind the planet's limb.
for (const site of Object.values(LOCATIONS)) {
    if (site.surfaceNormal) site.surfaceArrival = site.position.map((n,i) =>
        n + site.surfaceNormal[i] * (hyperdriveArrivalRadius(site) + 8));
}
export const spawnClearance = (location) => {
    // Ships must spawn well clear of the body and its landing zone.
    if (location.kind === 'field' || location.kind === 'graveyard' || location.kind === 'rings')
        return location.radius + FIELD_ENTRY_MARGIN;
    return (location.dockRadius ?? location.radius) + 120;
};
// Compatibility catalogue; the central region policy also covers all new POIs.
export const SECTOR_ENCOUNTER_RATE = Object.freeze(Object.fromEntries(Object.entries(LOCATIONS).map(([id,location])=>[id,location.encounterRate])));
export const sectorEncounterChance = (id) => LOCATIONS[id]?.encounterRate ?? SECTOR_ENCOUNTER_RATE[id] ?? 0.3;
export const locationInstanceRadius = (id) => {
    const location = LOCATIONS[id];
    if (location.kind === 'field' || location.kind === 'graveyard' || location.kind === 'rings')
        return location.radius + 330;
    if (location.kind === 'planet')
        return (location.dockRadius ?? location.radius) + 330;
    return (location.dockRadius ?? location.radius) + 240;
};
export const routeDistanceBetween = (a, b) => {
    const fromSystemId = LOCATIONS[a]?.systemId;
    const toSystemId = LOCATIONS[b]?.systemId;
    if (!fromSystemId || !toSystemId)
        return 0;
    if (fromSystemId !== toSystemId)
        return (systemHops(fromSystemId, toSystemId) ?? 3) * 950;
    const pa = LOCATIONS[a].position;
    const pb = LOCATIONS[b].position;
    const dx = pa[0] - pb[0];
    const dy = pa[1] - pb[1];
    const dz = pa[2] - pb[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz) / ROUTE_DISTANCE_SCALE;
};
export const commodityIds = Object.keys(COMMODITIES);
export const equipmentIds = Object.keys(EQUIPMENT);
export const locationByDockId = (id) => LOCATIONS[id];

// The host supplies the globe. A pad is a point on it, never a second planet.
export const locationCollisionRadius = location => location.surfaceHostId ? 0
    : location.kind === 'planet' ? location.radius + 2 : location.radius * 0.72;
