import {warrantPlan,restoreWarrant,validPirateHull,postedEscorts} from './warrantPlan.js';
// Fixed flight seconds. A sector owns either one mobile band or a date for
// the next one. Independent seeds leave the board and encounter streams alone.
import {SYSTEMS, SYSTEM_IDS, directlyConnectedRoutes} from './galaxy.js';
import {liveRegion, careerLootTier, careerCombatHull, careerRegion, careerEquipmentTier, dangerPoints,
    LOCATION_SECURITY, TIER_II_DANGER, TIER_III_DANGER} from './careerDanger.js';
import {rollPilot} from './pilots.js';
import {seededRandom, pick, proceduralCallsign} from './random.js';
import {tutorialGateOpen} from './tutorialCampaign.js';

const HOUR = 3600, DRIFT = 300;
const sectors = {};
for (const id of SYSTEM_IDS) (sectors[SYSTEMS[id].sectorId] ??= []).push(id);
const links = Object.fromEntries(SYSTEM_IDS.map(id => [id, directlyConnectedRoutes(id)
    .filter(route => SYSTEMS[route.toSystemId].sectorId === SYSTEMS[id].sectorId)]));
const nextNest = (seed, sector, at) => at + 1800 + Math.floor(901 * seededRandom(seed + ':nest:' + sector + ':' + at)());
const newFrontier = world => ({
    sectors: Object.fromEntries(Object.keys(sectors).map(id => [id, {due: nextNest(world.seed, id, world.time)}])),
    reductions: {}, calm: {}, offsets: {}, loot: {}, nextAt: world.time,
});

export function localNest(world, systemId) {
    const nest = world.frontier?.sectors[SYSTEMS[systemId]?.sectorId]?.nest;
    return nest?.system === systemId ? nest : undefined;
}

// Tripoint can drift to .45 and fall to .43 on the next kill. Keep the
// previous loot tier within two points of a boundary. A return to authored
// danger always restores the authored tier. Prices and encounters stay live.
function lootTiers(frontier, offsets) {
    const loot = {};
    for (const [id, offset] of Object.entries(offsets)) {
        if (!offset) continue;
        for (const key of lootKeys[id]) {
            const base = careerRegion(id, key);
            const previous = frontier.loot[id]?.[key] ?? careerEquipmentTier(base);
            const points = dangerPoints(id, base, offset);
            const edge = (threshold, upper) => points >= Math.round(threshold * 100) + (previous >= upper ? -2 : 2);
            (loot[id] ??= {})[key] = edge(TIER_III_DANGER, 3) ? 3 : edge(TIER_II_DANGER, 2) ? 2 : 1;
        }
    }
    return loot;
}
const lootKeys = Object.fromEntries(SYSTEM_IDS.map(id => [id, ['system', ...SYSTEMS[id].locationIds.filter(key => LOCATION_SECURITY[key])]]));

// Separate guard pressure from kills so a move removes exactly its own contribution.
function refresh(frontier) {
    const offsets = {};
    let next = Infinity;
    for (const {nest, due} of Object.values(frontier.sectors)) {
        next = Math.min(next, due);
        if (!nest) continue;
        offsets[nest.system] = .10;
        for (const link of links[nest.system]) offsets[link.toSystemId] = .05;
    }
    for (const [id, reduction] of Object.entries(frontier.reductions)) {
        offsets[id] = (Math.round((offsets[id] ?? 0) * 100) - reduction.points) / 100;
        next = Math.min(next, reduction.due);
    }
    for (const [id, until] of Object.entries(frontier.calm)) {
        offsets[id] = -.10;
        next = Math.min(next, until);
    }
    frontier.loot = lootTiers(frontier, offsets);
    frontier.nextAt = next;
    frontier.offsets = offsets;
    // Intern each changed profile here, outside the per-ship steering loop.
    const world = {frontier};
    for (const id of Object.keys(frontier.loot))
        for (const key of lootKeys[id]) liveRegion(world, id, key);
}

function placeNest(save, sector, slot) {
    const {world} = save, {nest, due} = slot;
    const rng = seededRandom(world.seed + ':raiders:' + sector + ':' + due);
    const candidates = nest ? links[nest.system].map(r => r.toSystemId) : sectors[sector];
    // The start system stays a safe harbour for Hestia pilots: bands raid
    // its neighbours but never stage there.
    const available = candidates.filter(id => id !== 'helios-verge' && !(world.frontier.calm[id] > due));
    if (!available.length) {
        slot.due += DRIFT;
        return;
    }
    const system = pick(rng, available);
    const zone = pick(rng, links[system]).fromLocationId;
    slot.nest = { ...nest, system, zone, at: due, heard: {}, kind: 'nest', sector };
    slot.due += HOUR;
    refresh(world.frontier);
    if (!nest) {
        const region = liveRegion(world, system, zone);
        const pilot = rollPilot(rng, region.danger, 'pirates', {tier: rng() < region.danger ? 'ace' : 'veteran'});
        Object.assign(slot.nest, {
            id: 'nest-' + sector + '-' + due, targetName: proceduralCallsign(rng),
            pilot: {tier: pilot.tier, temperament: pilot.temperament},
            hullId: careerCombatHull('pirates', 'bounty', region, rng, pilot.tier),
            escortCount: postedEscorts(careerLootTier(region),true), defeated: 0,
        });
        slot.nest.plan = warrantPlan(slot.nest,world.seed,careerLootTier(region));
    } else {
        const battle = slot.nest.battle;
        if (battle) {
            battle.site = zone;
            delete battle.lastClear;
            delete battle.warning;
        }
        const warrant = save.activeMissions.find(m => m.id === nest.id);
        if (warrant) warrant.targetZone = zone;
    }
    world.localContractOffersDirty = true;
}

export function advanceFrontier(save) {
    const {world} = save;
    if (!world.frontier && !tutorialGateOpen(save)) return;
    const frontier = world.frontier ??= newFrontier(world);
    if (world.time < frontier.nextAt) return;
    for (const [system, reduction] of Object.entries(frontier.reductions)) {
        while (reduction.due <= world.time && reduction.points) {
            reduction.points--;
            reduction.due += DRIFT;
        }
        if (!reduction.points) delete frontier.reductions[system];
    }
    for (const [sector, slot] of Object.entries(frontier.sectors))
        while (slot.due <= world.time) {
            if (slot.nest?.battle && slot.nest.battle.suspendedAt == null) {
                slot.due = world.time + 60;
                break;
            }
            placeNest(save, sector, slot);
        }
    for (const [system, until] of Object.entries(frontier.calm))
        if (until <= world.time) delete frontier.calm[system];
    refresh(frontier);
}

export function pirateKilled(save, tier) {
    advanceFrontier(save);
    const {frontier, time} = save.world, id = save.player.systemId;
    if (!frontier || frontier.calm[id]) return;
    const points = tier === 'ace' ? 3 : tier === 'veteran' ? 2 : 1;
    frontier.reductions[id] = {points: Math.min(10, (frontier.reductions[id]?.points ?? 0) + points), due: time + DRIFT};
    refresh(frontier);
}

// An ejection also removes a guard. Destroying its abandoned hull must
// never count as a second guard or a second warrant payment.
export function defeatGuard(save, ship) {
    const {world, player} = save, nest = localNest(world, player.systemId);
    if (!nest || nest.id !== ship.nestId) return;
    nest.defeated |= 1 << ship.nestIndex;
    const slot = world.frontier.sectors[nest.sector];
    if (nest.defeated !== (2 << nest.escortCount) - 1) {
        slot.due = world.time + HOUR;
        refresh(world.frontier);
        return;
    }
    delete slot.nest;
    slot.due = nextNest(world.seed, nest.sector, world.time);
    delete world.frontier.reductions[nest.system];
    world.frontier.calm[nest.system] = world.time + HOUR;
    world.localContractOffersDirty = true;
    refresh(world.frontier);
    return nest;
}

export function restoreFrontier(save, raw) {
    delete save.world.frontier;
    if (!raw?.sectors || !tutorialGateOpen(save)) return;
    const {world} = save, frontier = newFrontier(world);
    for (const id of SYSTEM_IDS) {
        for (const key of lootKeys[id]) {
            const tier = raw.loot?.[id]?.[key];
            if ([1,2,3].includes(tier)) (frontier.loot[id] ??= {})[key] = tier;
        }
        const cut = raw.reductions?.[id], until = raw.calm?.[id];
        if (Number.isInteger(cut?.points) && cut.points > 0 && Number.isFinite(cut.due))
            frontier.reductions[id] = {points: Math.min(10, cut.points), due: Math.min(cut.due, world.time + DRIFT)};
        if (Number.isFinite(until) && until > world.time) frontier.calm[id] = Math.min(until, world.time + HOUR);
    }
    for (const [sector, systems] of Object.entries(sectors)) {
        const slot = raw.sectors[sector], nest = slot?.nest;
        if (!Number.isFinite(slot?.due) || slot.due < world.time - HOUR || slot.due > world.time + HOUR) continue;
        if (nest && (!systems.includes(nest.system) || !links[nest.system].some(r => r.fromLocationId === nest.zone)
            || (![3,4,5].includes(nest.plan?.version) && ![3,4,5].includes(nest.escortCount)) || !['ace','veteran'].includes(nest.pilot?.tier)
            || !validPirateHull(nest.hullId,nest.plan?.version,nest.plan?.tier) || typeof nest.id !== 'string'
            || typeof nest.targetName !== 'string' || !Number.isFinite(nest.at))) continue;
        if (nest && (!restoreWarrant(nest,world.seed,world.time) || nest.battle && nest.defeated !== nest.battle.resolved)) continue;
        frontier.sectors[sector] = {due: slot.due};
        if (nest) frontier.sectors[sector].nest = {...nest, sector, kind: 'nest', heard: {...nest.heard},
            defeated: nest.defeated & ((2 << nest.escortCount) - 1)};
    }
    world.frontier = frontier;
    advanceFrontier(save);
}
