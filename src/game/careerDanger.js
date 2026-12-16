// The stock Hestia and Mercury contract ceilings also start the next equipment tier.
export const TIER_II_DANGER = .45;
export const TIER_III_DANGER = .70;
export const careerEquipmentTier = region => region.danger >= TIER_III_DANGER ? 3 : region.danger >= TIER_II_DANGER ? 2 : 1;

const SYSTEM_DANGER = Object.freeze({
    'helios-verge': .18, thalassa: .22, crosswind: .18, needlepoint: .43, breakwater: .12,
    dovetail: .34, siltbank: .28, 'horizon-drift': .21, 'kestrel-gap': .56, latchkey: .30,
    argent:.25, anvil:.20, bulwark:.10, keelworks:.28, spindle:.32, wardline:.28,
    serein:.16, 'ash-register':.41, crownlight:.15,
    verdant:.27, morrow:.32, vireo:.37, lumen:.28, keelward:.55, harrowbank:.46,
    braidwater:.31, watchfire:.57, unmoored:.62,
    boreal:.55, farwatch:.66, parallax:.44, sidereal:.60, longwatch:.73,
    tripoint:.46, triskel:.57, lazaret:.52, wardstone:.38,
    'ember-drift':.82, slatefall:.78, coppercut:.80, torchline:.72, ringflame:.75,
    saltvault:.88, ironlock:.92, 'sable-cut':.94, hushstep:.68,
    meridian: .26, acheron: .48, 'pale-ring': .65, redwake: .88,
});
const LOCATION_DANGER = Object.freeze({
    helix: .08, rook: .05, azure: .12, vesper: .18, shardbelt: .32,
    'mourning-line': .42, cairn: .35,
    'meridian-prime': .08, argent: .16, 'gatehouse-twelve': .10, 'foundry-lanes': .38,
    haven: .24, 'league-yard': .28, cinderfall: .40, 'acheron-belt': .60,
    nacre: .36, boreal: .58, shepherd: .46, 'pale-rings': .76,
    blackglass: .92, cinder: .72, torchwell: .80, 'redwake-belt': .98,
});
export const dangerLabel = danger => danger < .25 ? 'LOW' : danger < .5 ? 'MODERATE' : danger < .75 ? 'HIGH' : 'EXTREME';
const profile = danger => Object.freeze({
    danger, label: dangerLabel(danger),
    piratePressure: .06 + 1.25 * danger ** 1.4,
    encounterMin: 60 - 42 * danger, encounterMax: 88 - 50 * danger,
    jumpChance: .02 + .76 * danger,
    demonChance: .03 + .65 * danger,
});
export const SYSTEM_SECURITY = Object.freeze(Object.fromEntries(Object.entries(SYSTEM_DANGER).map(([id, danger]) => [id, profile(danger)])));
export const LOCATION_SECURITY = Object.freeze(Object.fromEntries(Object.entries(LOCATION_DANGER).map(([id, danger]) => [id, profile(danger)])));
export const careerRegion = (systemId, locationId) => LOCATION_SECURITY[locationId] ?? SYSTEM_SECURITY[systemId] ?? SYSTEM_SECURITY['helios-verge'];
// All authored dangers and shifts are exact hundredths. Intern immutable
// profiles by their resulting value, shared safely across regions and saves.
const profiles = Array.from({length: 99}, (_, i) => profile(i / 100));
export const postedRegion = danger => profiles[Math.round(danger * 100)];
const shiftedProfiles = new Map();
export const careerLootTier = region => region.lootTier ?? careerEquipmentTier(region);
export function dangerPoints(systemId, authored, shift) {
    const cap = systemId === 'helios-verge' ? 30 : 98;
    return Math.max(5, Math.min(cap, Math.round((authored.danger + shift) * 100)));
}
export function liveRegion(world, systemId, locationId) {
    const authored = careerRegion(systemId, locationId);
    if (!world?.frontier) return authored;
    const shift = world.frontier.offsets[systemId] ?? 0;
    const points = dangerPoints(systemId, authored, shift);
    const tiers = world.frontier.loot?.[systemId];
    const held = tiers?.[LOCATION_SECURITY[locationId] ? locationId : 'system'];
    if (!held) return profiles[points];
    const change = points - Math.round(authored.danger * 100);
    const key = held * 10000 + (change + 20) * 100 + points;
    let region = shiftedProfiles.get(key);
    if (!region) {
        region = Object.freeze({...profiles[points], lootTier:held, raidShift:change / 100});
        shiftedProfiles.set(key, region);
    }
    return region;
}
export const encounterDelay = (region, rng) => region.encounterMin + rng() * (region.encounterMax - region.encounterMin);
// Only flight counts follow equipment boundaries. Traffic, rival gear and
// carrier pilots keep their independent regional rolls.
export const careerRaidTier = careerEquipmentTier;
export const trafficTier = region => region.danger < .3 ? 1 : region.danger < .65 ? 2 : 3;
// Preserve shield damage when a neutral fighter joins a fight. A restored
// pilot starts from the same fitted capacity before its saved charge is read.
export function strengthenHostileFighter(ship) {
    if (!ship.combatFit || ship.capitalClass || ship.crewPilot || ship.role === 'miner' || ship.role === 'trader') return;
    const capacity = ship.combatFit.stats.shield * 1.5;
    if (ship.maxShield === capacity) return;
    ship.shield = ship.maxShield ? capacity * (ship.shield / ship.maxShield) : 0;
    ship.maxShield = capacity;
    ship.combatFit.resources.shield = ship.shield;
}

export function careerGroupSize(region, rng) {
    const tier = careerRaidTier(region);
    if (tier === 1) return rng() < .5 ? 1 : 2;
    const roll = rng();
    if (tier === 2) return roll < region.danger * .65 ? 3 : 2;
    // In the upper band a ten-point drop moves ten percentage points
    // from fours to triples and another ten from triples to pairs.
    const adjusted = roll + (region.raidShift ?? 0);
    return adjusted < .25 ? 2 : adjusted < .70 ? 3 : 4;
}
export function careerPilotTier(region, rng) {
    const roll = rng(), danger = region.danger;
    const novice = .86 - .76 * danger, ace = .01 + .34 * danger ** 2;
    return roll < novice ? 'novice' : roll < 1 - ace ? 'veteran' : 'ace';
}
// Only the leader or a posted mark can upgrade. Use one hull draw so the
// rest of the formation, callsign and next board posting keep their seeds.
const ACE_INTERCEPTOR_SHARE = .4;
// Split one roll into the regional band and the hull within it. A heavy
// draw in tier III gives one third of its space to the two raiders.
export const FIGHTER_DRAW_VERSION = 5;
export function pirateFighter(tier, heavy, roll) {
    if (tier === 1 || !heavy) return roll < 2/3 ? 'scrapper' : 'jackal';
    if (tier === 3) {
        if (roll >= 2/3) return roll < 5/6 ? 'reaver' : 'longshot';
        roll *= 1.5;
    }
    return roll < 2/3 ? 'demon' : 'maul';
}
export function independentFighter(tier, roll) {
    // Keep a light screen in the upper bands. Each band reserves a third
    // per new type, with the old militia and hunters in the other slots.
    const band = roll * tier;
    const pick = band % 1;
    if (band < 1) return pick < 2/3 ? 'speedster' : 'jackal';
    if (band < 2) return pick < 1/3 ? 'demon' : pick < 2/3 ? 'legionary' : 'maul';
    return pick < 1/3 ? 'lancer' : pick < 2/3 ? 'reaver' : 'longshot';
}
export function careerCombatHull(faction, role, region, rng, pilotTier, version = FIGHTER_DRAW_VERSION) {
    const roll = rng(), danger = region.danger;
    if (faction === 'pirates') {
        const share = pilotTier === 'ace' && (role === 'pirate' || role === 'bounty') && careerLootTier(region) === 3
            ? ACE_INTERCEPTOR_SHARE : 0;
        if (roll < share) return 'lancer';
        if (version < 5) return roll < share + (1 - share) * region.demonChance ? 'demon' : 'scrapper';
        const tier = careerLootTier(region);
        const ordinary = (roll - share) / (1 - share);
        const heavy = tier > 1 ? region.demonChance : 0;
        return ordinary < heavy ? pirateFighter(tier,true,ordinary / heavy)
            : pirateFighter(tier,false,(ordinary - heavy) / (1 - heavy));
    }
    if (faction === 'independents' && ['bounty','patrol','escort'].includes(role))
        return independentFighter(careerLootTier(region),roll);
    if (role === 'bounty')
        return roll < .65 - .4 * danger ? 'demon' : roll < .9 - .25 * danger ? 'legionary' : 'lancer';
    if (role !== 'patrol') return undefined;
    if (faction === 'concord') return roll < .8 - .5 * danger ? 'talon' : roll < .98 - .18 * danger ? 'blade' : 'vanguard';
    if (faction === 'alliance') return roll < .7 - .6 * danger ? 'speedster' : roll < .9 - .25 * danger ? 'legionary' : roll < .99 - .2 * danger ? 'lancer' : 'andromeda';
    return undefined;
}
export function portPoliceStrength(location, world) {
    if (location.faction === 'pirates') return 0;
    const region = liveRegion(world, location.systemId, location.id);
    return location.faction === 'concord' ? 1 : location.faction === 'alliance' ? .95 : .85 - .55 * region.danger;
}
// A route's most exposed system sets transit risk; arrival jurisdiction can
// reduce it. Existing route multipliers still distinguish the Redwake corridor.
export function routePiratePressure(route, arrivalSystemId, world) {
    if (arrivalSystemId) return liveRegion(world, arrivalSystemId).piratePressure;
    return Math.max(...route.systemIds.map(id => liveRegion(world, id).piratePressure));
}

// Selling gold marks the player (see economy.js GOLD_HEAT_SECONDS). While the
// heat is fresh, the Shattered Crown's ambient encounter windows shift so pirate
// intercepts roughly double — but from a low base, because mining is meant to
// be mostly safe: base windows are miner 0.42, trader 0.68, patrol 0.90
// (pirate 10%), and gold heat moves them to miner 0.36, trader 0.58, patrol
// 0.80 (pirate 20%).
const GOLD_HEAT_MINER_CUTOFF = 0.36;
const GOLD_HEAT_TRADER_CUTOFF = 0.58;
const GOLD_HEAT_PATROL_CUTOFF = 0.80;
const ASTEROID_PATROL_CUTOFF = 0.90;
// A quiet dark pilot is far harder to ambush: encounter and intercept odds
// retain this small floor, then rise continuously with physical exposure.
export const DARK_ENCOUNTER_MULT = 0.35;
export function ambientEncounterCutoffs(zone,goldHeat,region,police,exposureFraction) {
    const minerCutoff = zone === 'asteroid-field' ? (goldHeat ? GOLD_HEAT_MINER_CUTOFF : 0.42) : zone === 'graveyard' ? 0.28 : 0.22;
    const traderCutoff = zone === 'graveyard' ? 0.72 : zone === 'asteroid-field' ? (goldHeat ? GOLD_HEAT_TRADER_CUTOFF : 0.68) : 0.5;
    const patrolCutoff = zone === 'asteroid-field' ? (goldHeat ? GOLD_HEAT_PATROL_CUTOFF : ASTEROID_PATROL_CUTOFF) : 0.78;
    // Near civilization the patrol window widens, shrinking the pirate tail;
    // a dark pilot shrinks it further (nobody sees them to ambush). The gap
    // between the pirate cutoff and 1 becomes a quiet lane: nothing spawns.
    // Regional pressure reserves a larger security/quiet window in safe lanes.
    const pirateTail = Math.min(1 - traderCutoff, Math.max(0, (1 - patrolCutoff) * region.piratePressure * (1 - police * .9)));
    const patrolCutoffAdjusted = 1 - pirateTail;
    const pirateVisibility = DARK_ENCOUNTER_MULT + (1 - DARK_ENCOUNTER_MULT) * exposureFraction;
    const pirateCutoff = patrolCutoffAdjusted + pirateTail * pirateVisibility;
    return {minerCutoff,traderCutoff,patrolCutoffAdjusted,pirateCutoff};
}

// Station approach traffic keeps docks and planets feeling inhabited: a small
// rotating cast of traders, patrols, and miners working the approach lane.
export const STATION_TRAFFIC_RANGE = 1500;
export const STATION_TRAFFIC_TARGET = 3;
// How far "civilization" reaches: within POLICE_RADIUS of a dock the patrols
// own the lanes and the pirate window shrinks toward nothing.
export const POLICE_RADIUS = 1400;

export const traderRaidChance = (region, police) => .55 * region.piratePressure * (1 - police);

// Encounter distances relative to the pilot, before line-of-sight and terrain corrections.
export const encounterDistances = Object.freeze({miner:180, trader:225, patrol:650, traderAttacker:850});
export const raidSpawnDistance = (index, roll) => 1500 + index * 100 + roll * 100;
