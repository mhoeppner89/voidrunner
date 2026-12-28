import {settlePatrolPromise} from './patrolRecords.js';
import {independentFlight, logFlight, noteSupply} from './pilotLog.js';
import {warrantPlan, bountyGrade, bountyTemplate, closeEscorts} from './warrantPlan.js';
import {shareAward} from './careerCrew.js';
import { passages, passageOpen, sitesByRoute } from './passageDiscovery.js';
import {planRoute,systemHops,SYSTEMS} from './galaxy.js';
import { droneBayLayoutFor } from './droneData.js';
import { combatFitScore } from './combatFitScore.js';
import { defaultLoadoutFor, loadoutFor } from './outfitting.js';
import {localNest} from './frontier.js';
import {liveRegion, careerCombatHull, careerLootTier, TIER_II_DANGER, TIER_III_DANGER} from './careerDanger.js';
import {PICKET_LOCKER,picketLocker,picketClaim} from './locations/minefieldSalvage.js';
import { createMissionOfferRefresher } from './missionOfferRefresh.js';
import { ALLIED_REPUTATION, earnStanding, FACTION_NAMES } from './factions.js';
import { supplySponsor, COMMODITIES, DOCK_LOCATION_IDS, GUILD_NAMES, GUILD_RANK_NAMES, GUILD_RANK_THRESHOLDS, HYPERDRIVE_CRUISE_SPEED, HYPERDRIVE_SPOOL_SECONDS, ROUTE_DISTANCE_SCALE, LOCATIONS, SHIPS, MISSION_LOCATION_IDS, commodityIds, routeDistanceBetween } from './data.js';
import { crucibleSalvage, generateWreckNodes, miningClaimCandidates, miningClaimName } from './missionWorldData.js';
import { cargoFree, SYNDICATE_DEN_FAVOR } from './economy.js';
import { clamp, formatNumber, pick, proceduralCallsign, randomBetween, randomInt, seededRandom } from './random.js';
import { rollPilot, TIER_LABELS, TEMPERAMENT_LABELS } from './pilots.js';
import { getLanguage, t } from './i18n.js';
import { RACE_COURSES, raceBriefingLine, raceOffersForLocation, raceCourseUnlocked, normalizeRaceRecord } from './racing.js';
import {evidenceTerms,signStoryJob,evidenceJobs,sideHint,storyFlightPlan} from './sideStories.js';
import { BAR_MESSAGES, LOCAL_CONTRACT_CHAIN_IDS, findNextLocalContractStage, localContractToMissionOffer } from './localContracts.js';
import { isTutorialActive, tutorialContentUnlocked, tutorialGateOpen } from './tutorialCampaign.js';
import { recordSortieCredit, recordSortieMission } from './careerMetrics.js';
// Boards use the charted public routes. Cache their fixed geography across cycles.
const contractRoutes = new Map();
function contractRoute(from, to) {
    const key = from + '/' + to;
    let route = contractRoutes.get(key);
    if (!route) {
        const {systemPath: path, routes} = planRoute({systemId:from}, {systemId:to});
        route = { routes, jumps: routes.length, path };
        contractRoutes.set(key, route);
    }
    return route;
}
const regionAt = (world, id) => liveRegion(world, LOCATIONS[id].systemId, id);
export function contractRegionDanger(originId, destinationId, world) {
    const origin = LOCATIONS[originId], destination = LOCATIONS[destinationId];
    if (!origin || !destination) return 0;
    return contractRegion(originId, destinationId, world).danger;
}
function contractRegion(from, to, world) {
    const origin = regionAt(world, from), destination = regionAt(world, to);
    let region = origin.danger >= destination.danger ? origin : destination;
    for (const id of contractRoute(LOCATIONS[from].systemId, LOCATIONS[to].systemId).path) {
        const system = liveRegion(world, id);
        if (system.danger > region.danger) region = system;
    }
    return region;
}

// The five original field boards can add a separate warrant. Expanding
// the list of hiding places must not add another slot to every board.
const WARRANT_FIELDS = new Set(['shardbelt', 'mourning-line', 'foundry-lanes', 'redwake-belt', 'acheron-belt']);

// Only charted cover. Ordinary work, survey and traffic markers are not hideouts.
const HIDEOUT_MARKERS = new Set([
    'needlepoint:blind-vault', 'siltbank:black-mare', 'dovetail:demolition-pocket',
    'anvil:hammer-scar', 'keelward:breaker-ribs', 'thalassa:cold-shelf',
    'breakwater:bastion-break', 'latchkey:keytail-intercept', 'sidereal:the-veil',
    'triskel:petrel-plumes',
]);
const BERTH = 'keelworks:battleship-berth';
const hideouts = new Map(), lanes = new Map();
function systemHideouts(system) {
    if (!hideouts.has(system.id)) hideouts.set(system.id,system.locationIds.filter(id => id !== BERTH
        && (['field','graveyard','rings'].includes(LOCATIONS[id].kind) || HIDEOUT_MARKERS.has(id))));
    return hideouts.get(system.id);
}

// The port is only an endpoint. Some systems have just one gate and a
// planet across its approach, so also consider runs to uninhabited planets.
function outboundLanes(port) {
    if (lanes.has(port)) return lanes.get(port);
    const start = LOCATIONS[port], ids = SYSTEMS[start.systemId].locationIds;
    const gates = ids.filter(id => LOCATIONS[id].kind === 'jump-point' && !LOCATIONS[id].discoveryRouteId);
    function clear(id) {
        const d = LOCATIONS[id].position.map((x,i) => x-start.position[i]);
        const lengthSq = d[0]**2+d[1]**2+d[2]**2;
        return lengthSq > 50000**2 && ids.every(other => {
            const body = LOCATIONS[other];
            if (other === port || other === id || body.kind !== 'planet') return true;
            const v = body.position.map((x,i) => x-start.position[i]);
            const u = clamp((v[0]*d[0]+v[1]*d[1]+v[2]*d[2])/lengthSq,0,1);
            // A surface launch first clears its own atmosphere.
            if (u === 0 && other === start.surfaceHostId) return true;
            return Math.hypot(v[0]-u*d[0],v[1]-u*d[1],v[2]-u*d[2]) > body.radius+2000;
        });
    }
    const ends = gates.filter(clear);
    if (!ends.length) for (const id of ids)
        if (LOCATIONS[id].kind === 'planet' && !LOCATIONS[id].dockRadius && clear(id)) ends.push(id);
    lanes.set(port,ends.length ? ends : gates);
    return lanes.get(port);
}

function combatSite(origin, port, roll, index) {
    const system = SYSTEMS[LOCATIONS[port].systemId], sites = systemHideouts(system);
    // Systems without cover always supply lanes, bringing the board-wide
    // hideout share down from the eligible-system roll.
    if (sites.length && roll < .95) {
        const targetZone = sites[Math.floor(index*sites.length)];
        return {targetZone, hideout:true, fieldEntrance:LOCATIONS[targetZone].kind !== 'waypoint'};
    }
    const laneFrom = system.id === LOCATIONS[origin].systemId ? origin : port;
    const ends = outboundLanes(laneFrom);
    return {laneFrom, targetZone:ends[Math.floor(index*ends.length)]};
}

// A lane belongs to both endpoints. A sweep and a warrant can otherwise
// share the same interception, even when posted at opposite ends.
function combatSiteKey(job) {
    if (job.kind !== 'patrol' && job.kind !== 'bounty') return;
    const site = job.targetZone ?? job.destination;
    return job.laneFrom ? [job.laneFrom, site].sort().join('/') : site;
}
function conflicts(job, other) {
    const site = combatSiteKey(job);
    return site && (site === combatSiteKey(other)
        || job.targetName && other.kind === 'bounty' && job.targetName === other.targetName);
}
function distinctBoard(offers, save) {
    // Preserve authored and persistent marks. Never change an existing quote.
    const taken = [...save.activeMissions];
    const priority = job => job.authored || job.nest || job.rival ? 0 : job.kind === 'bounty' ? 1 : 2;
    const keep = new Set();
    for (const job of offers.filter(combatSiteKey).sort((a,b) => priority(a)-priority(b))) {
        if (taken.some(other => conflicts(job, other))) continue;
        taken.push(job);
        keep.add(job);
    }
    return offers.filter(m => !combatSiteKey(m) || keep.has(m));
}

// Try unused cover in the same system before giving up a reserved slot.
// Select before pricing so the quoted bonus and briefing match the site.
function freeSite(site, origin, port, offers, save) {
    const used = key => offers.some(m => combatSiteKey(m) === key)
        || save.activeMissions.some(m => combatSiteKey(m) === key);
    if (!used(combatSiteKey({...site,kind:'bounty'}))) return site;
    const system = SYSTEMS[LOCATIONS[port].systemId];
    const targetZone = systemHideouts(system).find(id => !used(id));
    if (targetZone) return {targetZone, hideout:true, fieldEntrance:LOCATIONS[targetZone].kind !== 'waypoint'};
    if (tutorialGateOpen(save)) {
        const laneFrom = system.id === LOCATIONS[origin].systemId ? origin : port;
        const end = outboundLanes(laneFrom).find(id => !used(combatSiteKey({kind:'bounty',laneFrom,targetZone:id})));
        if (end) return {laneFrom,targetZone:end};
    }
    return site;
}

function nearEndpoint(player, id) {
    const from = LOCATIONS[id];
    if (!from || player.systemId !== from.systemId) return false;
    const p = player.position, q = from.position;
    return player.dockedAt === from.id || (p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2 <= ((from.dockRadius ?? from.radius)+3000)**2;
}

export function fliesLane(player, job, destination) {
    if (!job.laneFrom) return false;
    const end = job.targetZone ?? job.destination;
    return destination === end && nearEndpoint(player,job.laneFrom)
        || destination === job.laneFrom && nearEndpoint(player,end);
}
const ABOVE_CEILING_WEIGHT = .1;
const CONTRACT_REACH = {system: .6, sector: .3, galaxy: .1};
const DANGER_ANCHORS = [['wayfarer', TIER_II_DANGER], ['talon', TIER_III_DANGER], ['lancer', 1]].map(([id, ceiling]) => {
    const fit = defaultLoadoutFor(id);
    if (id === 'wayfarer') fit.launchers.fill(null); // Career starter earns its first launcher.
    return { score: combatFitScore(id, fit, null, true), ceiling };
});

export function contractDangerCeiling(player) {
    const hull = player.shipId ?? 'wayfarer';
    const fit = player.outfitting?.loadouts?.[hull] ?? loadoutFor(player, hull);
    const score = combatFitScore(hull, fit, null, true);
    for (let i = 1; i < DANGER_ANCHORS.length; i++) {
        const low = DANGER_ANCHORS[i - 1], high = DANGER_ANCHORS[i];
        if (score <= high.score) {
            const fraction = clamp((score - low.score) / (high.score - low.score), 0, 1);
            return low.ceiling + fraction * (high.ceiling - low.ceiling);
        }
    }
    return 1;
}
const GUILD_NAMES_FALLBACK = (guild) => guild === 'merchant' ? 'Merchant Guild' : guild === 'bounty' ? 'Bounty Registry' : guild === 'mining' ? 'Prospectors Guild' : guild === 'syndicate' ? 'Red Talon Syndicate' : 'Salvage Union';
const merchantIssuers = ['Kestrel Freight', 'Orison Combine', 'Free Haulers Desk', 'Sable Route Logistics', 'Guild Dispatch'];
const bountyIssuers = ['Concord Warrant Desk', 'Frontier Security Office', 'Bounty Hunters Registry', 'Civil Claims Bureau'];
const miningIssuers = ['Frontier Miners Cooperative', 'Prospectors Guild', 'Coreward Refinery Trust', 'Vesper Smelting Desk'];
const syndicateIssuers = ['The Fixer', 'Den Concierge', 'Syndicate Broker'];
const salvageIssuers = ['Salvage Union Dispatch', 'Mourning Line Claims Office', 'Cairn Recovery Desk', 'Independent Recovery Board'];
// Dark-goods runs only move what the manifest cannot show.
const SMUGGLE_COMMODITIES = ['arms', 'luxuries', 'electronics', 'medicine'];
// Special labeled cargo only comes from transport contracts; the game's AI
// reads this list to call out valuable sealed load (see game.js cargoFlavor).
export const VALUABLE_CARGO_LABELS = ['sealed diplomatic case', 'reactor-control package', 'medical coldbox', 'priority machine tooling', 'survey archive'];
const jumpAllowance = (from, to) => 90 * systemHops(LOCATIONS[from].systemId, LOCATIONS[to].systemId);
// Bonus bounty-guild reputation for taking down a named ace warrant: the
// registry pays extra for the hardest names on the board.
const ACE_WARRANT_REP = 10;
// While the tutorial gate is closed, boards post only work inside the
// starting system. Filtering after generation emptied them once the galaxy
// grew to five sectors (about one destination in twenty was local).
// A system with no other port keeps galaxy-wide picks; the pilot cannot reach
// its board before the gate opens, and missionAvailableThroughGate hides them.
const reachableFrom = (save, origin) => {
    if (tutorialGateOpen(save)) return () => true;
    const systemId = LOCATIONS[origin]?.systemId;
    if (!DOCK_LOCATION_IDS.some((id) => id !== origin && LOCATIONS[id]?.systemId === systemId)) return () => true;
    return (id) => LOCATIONS[id]?.systemId === systemId;
};
// Group eligible ports once per board, then roll reach before comparing dangers.
function boardDestinationPicker(locationId, save, localSites, rng, ceiling) {
    const system = SYSTEMS[LOCATIONS[locationId].systemId];
    const reachable = reachableFrom(save, locationId);
    const pools = { system: [], sector: [], galaxy: [] };
    for (const id of DOCK_LOCATION_IDS) {
        if (id === locationId || !reachable(id)) continue;
        const target = SYSTEMS[LOCATIONS[id].systemId];
        const tier = target === system ? 'system' : target.sectorId === system.sectorId ? 'sector' : 'galaxy';
        pools[tier].push(id);
    }
    function choose(ids, kind) {
        let total = 0;
        const ends = ids.map(id => {
            const zone = LOCATIONS[id];
            const jumps = contractRoute(system.id, zone.systemId).jumps;
            const danger = kind === 'bounty' ? regionAt(save.world, id).danger : contractRegionDanger(locationId, id, save.world);
            total += (danger > ceiling ? ABOVE_CEILING_WEIGHT : 1) / Math.max(1, jumps * jumps);
            return total;
        });
        const draw = rng() * total;
        return ids[ends.findIndex(end => draw < end)];
    }
    return (kind, reserved) => {
        if (pools.sector.length === 0 && pools.galaxy.length === 0)
            return choose(pools.system.filter(id => kind !== 'smuggle' || id !== 'rook'), kind);
        const roll = reserved ? 0 : rng() * (CONTRACT_REACH.system + CONTRACT_REACH.sector + CONTRACT_REACH.galaxy);
        const reach = reserved ?? (roll < CONTRACT_REACH.system ? 'system'
            : roll < CONTRACT_REACH.system + CONTRACT_REACH.sector ? 'sector' : 'galaxy');
        if (reserved === 'system' && !pools.system.length)
            return localSites.length ? choose(localSites, kind) : locationId;
        const tiers = reach === 'system' ? ['system', 'sector', 'galaxy']
            : reach === 'sector' ? ['sector', 'galaxy'] : ['galaxy'];
        for (const tier of tiers) {
            const ids = kind === 'smuggle' ? pools[tier].filter(id => id !== 'rook') : pools[tier];
            if (ids.length) return choose(ids, kind);
        }
        throw new Error('No reachable mission destination from ' + locationId);
    };
}
// A regional mining desk charters the ship for one round trip. Mining
// and recovery share this slot so they cannot both collect the travel fee.
function fieldCharterDesk(save, port) {
    const {guilds} = LOCATIONS[port] ?? {};
    if (!guilds?.includes('mining')) return false;
    const tier = careerLootTier(regionAt(save.world, port));
    return tier > 1 && tutorialGateOpen(save)
        && droneBayLayoutFor(save.player.shipId).length >= 2 && SHIPS[save.player.shipId]?.tier >= tier;
}
function fieldCharterAvailable(save, port) {
    return fieldCharterDesk(save, port) && !save.activeMissions.some(m => m.fieldCharter);
}
// Check every location required by an offer, including bounty and race targets.
// Existing posted offers stay intact so they reappear when the gate opens.
export const missionAvailableThroughGate = (save, mission, locationId = mission?.origin) => {
    if (mission?.status === 'offered' && combatSiteKey(mission) && save.activeMissions.some(m => conflicts(mission,m))) return false;
    if (mission?.factionPatrol && mission.status === 'offered' && !patrolAvailable(save, mission.origin)) return false;
    if (mission?.fieldCharter && mission.status === 'offered' && !fieldCharterAvailable(save, mission.origin)) return false;
    if (mission?.kind === 'chart' && (!passageOpen(save, mission.routeId)
        || save.world.discoveredRouteIds?.includes(mission.routeId)
        || save.activeMissions.some(other => other.kind === 'chart' && other.routeId === mission.routeId))) return false;
    if (tutorialGateOpen(save)) return true;
    const systemId = LOCATIONS[locationId]?.systemId;
    if (!systemId) return false;
    return [mission?.origin, mission?.destination, mission?.targetZone]
        .every(id => !id || LOCATIONS[id]?.systemId === systemId);
};
const chooseCommodity = (rng) => {
    // Gold stays a mined jackpot — it never shows up as generic delivery cargo.
    return pick(rng, commodityIds.filter((id) => id !== 'arms' && id !== 'gold'));
};
// Price the exposed part of the trip, not the random difficulty shown by
// the issuer. The first jump also pays for leaving the local job circuit.
export const dangerPay = danger => danger < .25 ? 1 : danger < .5 ? 1.1 : danger < .75 ? 1.3 : 1.6;
// The board pays four fifths of the normal rate and one fifth at current
// risk. Repricing the whole load on a single crossing at .75 costs almost
// a fifth of the trip fee and pushes experienced traders below par.
function routePay(from, to, world, region = contractRegion(from, to, world)) {
    const current = dangerPay(region.danger);
    if (!world?.frontier) return current;
    return (current + 4 * dangerPay(contractRegionDanger(from, to))) / 5;
}
// Large cargo and dedicated intercepts compete for the same departure.
// Keep the extra interceptor fee conditional on flying without freight.
const REGIONAL_TERMS = {
    1: {extraUnits: 0, unitRate: 100, warrant: 1, intercept: 10500},
    2: {extraUnits: 1, unitRate: 900, warrant: 1.25, intercept: 15000},
    3: {extraUnits: 3, unitRate: 1000, smuggleRate: 1300, warrant: 1.5, intercept: 45000},
};
// Bulk lots and dedicated flights use the equipment tier of the most
// exposed stretch. The danger premium still follows the live reading.
const regionalTerms = region => REGIONAL_TERMS[careerLootTier(region)];
// In a two-port system the local destination has no competition. Apply
// the same weight to getting a bulk lot there. Otherwise the pilot gets
// a small parcel on the same route. Its size alone determines the rate.
function postedLot(id, region, ceiling, quantity) {
    const {extraUnits} = regionalTerms(region);
    if (extraUnits && region.danger > ceiling && seededRandom(id + ':bulk')() >= ABOVE_CEILING_WEIGHT)
        return Math.min(quantity, 1 + extraUnits);
    return quantity;
}
const gatePay = jumps => jumps ? 3000 + 2000 * (jumps - 1) : 0;
const routeHops = (from, to) => contractRoute(LOCATIONS[from].systemId, LOCATIONS[to].systemId).jumps;
export function journeySeconds(from, to) {
    // Fly the published course gate by gate. Allow two seconds to align
    // per drive leg, 15 to cross an aperture, then the measured approach.
    const {routes} = contractRoute(LOCATIONS[from].systemId, LOCATIONS[to].systemId);
    const leg = (a, b) => {
        const [x,y,z] = LOCATIONS[a].position, target = LOCATIONS[b].position;
        return 2 + HYPERDRIVE_SPOOL_SECONDS
            + Math.hypot(x-target[0], y-target[1], z-target[2]) / HYPERDRIVE_CRUISE_SPEED;
    };
    let seconds = LOCATIONS[to].kind === 'planet' ? 30 : 7;
    for (const route of routes) {
        seconds += leg(from, route.fromLocationId) + 15;
        from = route.toLocationId;
    }
    return 5 * Math.round((seconds + leg(from, to)) / 5);
}
// The trip fee is the same. The buyer pays an extra 50 per unit for the whole seam.
const SAMPLE_UNITS = 6;
const miningReward = (world, seam, rank, sample = false) => {
    // The assay office pays a rush fee on a first cut, always below the full bid.
    const cut = sample ? Math.min(2000 + SAMPLE_UNITS * 300, seam * 350 - 350) : seam * 350;
    return Math.round((7000 + cut + rank * 300) * dangerPay(regionAt(world, 'shardbelt').danger));
};
// Both quotes are pinned on posting. Switching terms keeps the same stake,
// cut history and mission identity, even after promotions and board refreshes.
export function changeClaimTerms(mission) {
    if (mission?.kind !== 'mining' || mission.tutorial || !mission.alternative) return false;
    const {quantity, reward, guildRep} = mission;
    mission.quantity = mission.alternative.quantity;
    mission.reward = mission.alternative.reward;
    mission.guildRep = mission.alternative.guildRep;
    mission.alternative = {quantity, reward, guildRep};
    mission.sample = !mission.sample;
    mission.title = missionTitle(mission);
    mission.briefing = missionBriefing(mission);
    return true;
}
// The route sets the cargo rate. Big consignments need actual hold space.
// Only full tier III lots carry a higher unit rate for smuggling.
const contractReward = (from, to, quantity, rank, world, kind, region = contractRegion(from, to, world)) => {
    const terms = regionalTerms(region);
    const bulkRate = kind === 'smuggle' ? terms.smuggleRate ?? terms.unitRate : terms.unitRate;
    const unitRate = quantity >= 2 + terms.extraUnits ? bulkRate : REGIONAL_TERMS[1].unitRate;
    const approach = LOCATIONS[to].kind === 'planet' ? 1000 : 0;
    return (3000 + approach + quantity * unitRate + rank * 300 + gatePay(routeHops(from, to))) * routePay(from, to, world, region);
};
// Use the same cargo rates for public listings and their story equivalents.
const cargoRate = kind => kind === 'transport' ? 1.15 : kind === 'smuggle' ? 1.3 : 1;
export function smuggleOffer(save, {id, locationId, destination, commodity, quantity, rng, issuer, rank = save.player.guildRank.syndicate ?? 0}) {
    const distance = routeDistanceBetween(locationId, destination);
    const reward = Math.round(contractReward(locationId, destination, quantity, rank, save.world, 'smuggle') * cargoRate('smuggle'));
    return {
        id,
        kind: 'smuggle',
        title: t('Dark run: {quantity} {commodity}', { quantity, commodity: t(COMMODITIES[commodity].name) }),
        issuer: issuer ?? pick(rng, syndicateIssuers),
        origin: locationId,
        destination,
        commodity,
        quantity,
        reward,
        deposit: Math.round(reward * 0.06),
        deadline: save.world.time + randomInt(rng, 240, 460) + jumpAllowance(locationId, destination),
        status: 'offered',
        guild: 'syndicate',
        guildRep: 8 + Math.floor(distance / 160) + Math.floor(quantity / 2),
        faction: 'pirates',
        briefing: missionBriefing({kind:'smuggle',quantity,commodity,destination}),
    };
}

export function warrantReward(from, zone, tier, hull, escorts, rank, world) {
    const skill = tier === 'ace' ? 2250 : tier === 'veteran' ? 1100 : 0;
    const hullPay = ((SHIPS[hull]?.tier ?? 1) - 1) * 1900;
    const combat = 1500 + skill + hullPay + escorts * 2250 + rank * 225;
    const {warrant} = regionalTerms(regionAt(world, zone));
    return Math.round((combat * warrant + gatePay(routeHops(from, zone))) * routePay(from, zone, world));
}
const salvageReward = (world, quantity, zone, rank) => Math.round((12500 + quantity * 650 + rank * 300)
    * careerLootTier(regionAt(world, zone)) * dangerPay(regionAt(world, zone).danger));
function fieldCharterReward(world, port, field, localReward) {
    const tier = careerLootTier(regionAt(world, port));
    // The empty outbound trip earns ordinary gate fees. The regional
    // buyer pays its own rate for the field work and the loaded return.
    const gates = gatePay(routeHops(port, field));
    const fieldFee = localReward / dangerPay(regionAt(world, field).danger);
    return Math.round((gates + (fieldFee + gates) * tier) * routePay(port, field, world));
}
const fragileBonus = fee => Math.max(300, Math.round(fee * .18));
const earlyBonus = seconds => seconds * 35;
const optionalComplication = (missionId, kind, reward, from, to) => {
    const roll = seededRandom(`${missionId}:complication`)();
    if (kind === 'delivery' && roll < 0.34) {
        return {
            kind: 'fragile',
            bonus: fragileBonus(reward),
            intact: true,
        };
    }
    if (kind === 'transport' && roll < 0.38) {
        const seconds = journeySeconds(from, to);
        return {
            kind: 'early',
            bonus: earlyBonus(seconds),
            bonusSeconds: seconds + 30,
        };
    }
    return undefined;
};
const raceCourseForMission = (mission) => {
    const courseId = mission.courseId ?? (mission.id?.startsWith?.('race-') ? mission.id.slice(5) : undefined);
    return courseId ? RACE_COURSES[courseId] : undefined;
};
// Offers are saved between visits. Rebuild their player-facing copy from
// stable mission fields so changing language never leaves old German text on
// an English board (or vice versa). Authored contracts may supply canonical
// English keys directly; old saves still fall back to their stored strings.
export function missionTargetId(save, mission) {
    if (mission.laneFrom && !nearEndpoint(save.player,mission.laneFrom) && (!mission.battle || mission.battle.suspendedAt != null)) return mission.laneFrom;
    if (mission.kind === 'chart')
        return sitesByRoute.get(mission.routeId)?.find(site => !save.world.scannedNodes.includes(site.id))?.id ?? mission.destination;
    if (mission.kind === 'mining' && mission.claimNodeId && (mission.mined ?? 0) < mission.quantity)
        return 'shardbelt';
    if (mission.kind === 'salvage' && (mission.salvaged ?? 0) < mission.quantity)
        return mission.targetZone ?? 'mourning-line';
    if (mission.kind === 'bounty')
        return mission.targetZone;
    return mission.destination;
}

export function warrantFormation({pilot, hullId}) {
    return [pilot && t(TIER_LABELS[pilot.tier]), SHIPS[hullId]?.name].filter(Boolean).join(' · ');
}

function laneBrief(job) {
    const params = {name:job.targetName, from:LOCATIONS[job.laneFrom].name, to:LOCATIONS[job.targetZone ?? job.destination].name};
    return job.kind === 'patrol' ? t('Start at {from} and engage hyperdrive for {to}. Your ship files the patrol report automatically at the halfway point.', params)
        : job.factionPatrol ? t('Take the hyperdrive lane from {from} to {to}. Stop {name} and the other raiders.', params)
        : t('Use hyperdrive to fly from {from} to {to}. Intercept {name} halfway along the route and take down the wanted ship.', params);
}

function formationBrief(job) {
    if (job.laneFrom) return laneBrief(job);
    const params = {name:job.targetName, site:LOCATIONS[job.targetZone].name};
    return job.nest ? t('Drive off the raiders at {site}, including their leader, {name}.', params)
        : job.factionPatrol ? t('Sweep {site}. Stop {name} and any other raiders.', params)
        : t('Track down {name} near {site}. Check the call sign and take down the wanted ship.', params);
}

export function guildWork(guild) {
    switch (guild) {
        case 'merchant': return t('Priority freight');
        case 'bounty': return t('Registry warrant');
        case 'mining': return t('Guild claim');
        case 'salvage': return t('Union salvage rights');
        case 'syndicate': return t('Syndicate run');
    }
}

// Older boards and active warrants used the live rank on every approach.
// Freeze the old decision before applying any story premium.
export function pinWarrant(mission, player) {
    if (mission?.kind !== 'bounty' || mission.nest || mission.plan || mission.escortCount === 0 || mission.escortCount === 1) return;
    mission.escortCount = Number(mission.rival || player.guildRank.bounty >= 1 || mission.reward > 6500);
    if (!mission.authored) mission.briefing = missionBriefing(mission);
}

export const missionTitle = (mission) => {
    if (!mission)
        return '';
    if (mission.nest) return t('Clear the pirate nest at {gate}', {gate: LOCATIONS[mission.targetZone].name});
    if (mission.titleKey)
        return t(mission.titleKey, mission.titleParams);
    if (mission.authored)
        return t(mission.title ?? 'Local contract');
    if (mission.kind === 'race')
        return t('Race: {course}', { course: raceCourseForMission(mission)?.title ?? mission.title });
    if (mission.kind === 'bounty')
        return t('Warrant: {name}', { name: mission.targetName ?? mission.title });
    if (mission.kind === 'smuggle')
        return t('Dark run: {quantity} {commodity}', { quantity: mission.quantity, commodity: t(COMMODITIES[mission.commodity]?.name ?? mission.commodity ?? '') });
    if (mission.kind === 'mining' && mission.sample)
        return t('{claim} · {quantity} ore', { claim: t(mission.claimName), quantity: mission.quantity });
    if (mission.kind === 'mining')
        return t('Mine the {claim} claim', { claim: t(mission.claimName ?? mission.title) });
    if (mission.kind === 'salvage' && mission.targetZone==='coppercut:crucible') return t(mission.briefing);
    if (mission.kind === 'salvage')
        return t('Recover {quantity} {commodity}', { quantity: mission.quantity, commodity: t(COMMODITIES[mission.commodity]?.name ?? mission.commodity ?? '') });
    if (mission.kind === 'delivery')
        return t('Deliver {quantity} {commodity}', { quantity: mission.quantity, commodity: t(COMMODITIES[mission.commodity]?.name ?? mission.commodity ?? '') });
    if (mission.kind === 'transport')
        return t('Express transport to {station}', { station: LOCATIONS[mission.destination]?.shortName ?? mission.destination ?? mission.title });
    return t(mission.title ?? 'Local contract');
};
export function filterShipmentBriefing(clean) {
    return clean ? 'Six crates of new breathing filters from Kit Sayer. Deliver them to the harbour on Azure Reach.'
        : 'Smuggle Kit Sayer’s six crates of breathing filters to the harbour on Azure Reach. Keep clear of patrols along the way.';
}

export const missionBriefing = (mission) => {
    if (!mission)
        return '';
    if(mission.authored && mission.storyPath) {
        const plan = storyFlightPlan(mission);
        if (plan) return plan;
    }
    if(Object.hasOwn(evidenceJobs,mission.id))return t(mission.briefing)+' '+t('If the marked case breaks free, stop firing. Fly close to pick it up before you dock or jump away.');
    if (mission.authored && sideHint(mission))return t(mission.briefing)+' '+sideHint(mission);
    if (mission.plan) return formationBrief(mission);
    if (mission.laneFrom) return laneBrief(mission);
    if (mission.nest) return t('The Red Talons are staging raids near {gate}. Drive off the whole band, including their leader, {name}.',
        {gate: LOCATIONS[mission.targetZone].name, name: mission.targetName});
    // Medicine is the customs category. Show the real cargo even in older saves.
    if (mission.id === 'kit-filters') return t(filterShipmentBriefing(mission.kind === 'transport'));
    if (mission.briefingKey)
        return t(mission.briefingKey, mission.briefingParams);
    if (mission.authored)
        return t(mission.briefing ?? 'Review the route and contract terms before accepting.');
    if (mission.kind === 'race') {
        const raceCourse = raceCourseForMission(mission);
        if (!raceCourse)
            return t(mission.briefing ?? 'Race the marked course and beat the rival pilots.');
        const ranks = raceCourse.payouts.map((amount, index) => t('{rank}: {amount}{loss}', {
            rank: index + 1,
            amount: formatNumber(Math.abs(amount)),
            loss: amount < 0 ? t(' (pay-in)') : '',
        })).join(', ');
        return `${raceBriefingLine(raceCourse)} ${t('Entry is {fee} cr. Payouts by rank: {ranks}.', { fee: formatNumber(raceCourse.entryFee), ranks })} ${t(raceCourse.targetText)} · ${t(raceCourse.recommendedShipText)}`;
    }
    if (mission.kind === 'bounty') {
        const pilotProfile = mission.pilot
            ? t(' Pilot profile: {tier} {temperament}{note}.', {
                tier: t(TIER_LABELS[mission.pilot.tier]),
                temperament: t(TEMPERAMENT_LABELS[mission.pilot.temperament]),
                note: mission.pilot.tier === 'ace' ? t(' — expect relentless pursuit.') : '',
            })
            : '';
        return t('Find {name} near {station}. Check the call sign before opening fire and take down the wanted ship.{profile}', {
            name: mission.targetName,
            station: LOCATIONS[mission.targetZone]?.name ?? mission.targetZone,
            profile: pilotProfile,
        });
    }
    if (mission.kind === 'smuggle')
        return t('Smuggle {quantity} t of {commodity} to {station}. We’ll load the cargo when you accept. Switch off your transponder and keep clear of patrols. They can still spot you up close. If stopped, select HAIL before the scan finishes.', { quantity: mission.quantity, commodity: t(COMMODITIES[mission.commodity]?.name ?? mission.commodity), station: LOCATIONS[mission.destination]?.name ?? mission.destination });
    if (mission.kind === 'mining' && mission.sample)
        return t('Cut {quantity} units of ore from {claim} for the assay office at {station}. Keep the rest.', {
            quantity: mission.quantity, claim: t(mission.claimName), station: LOCATIONS[mission.origin].name,
        });
    if (mission.kind === 'mining')
        return t('Mine {quantity} t of ore from {claim} in the Shattered Crown. Bring it back to {station}. Only ore you mine there counts. There’s no time limit.', { station: LOCATIONS[mission.origin]?.name ?? mission.origin, claim: t(mission.claimName), quantity: mission.quantity });
    if(mission.targetNodeId===PICKET_LOCKER)return t(mission.briefing);
    if (mission.kind === 'salvage')
        return t('Recover {quantity} t of {commodity} from {wreck} in the Mourning Line. Collect what you cut loose and return it to {station}. Only salvage from this wreck counts.', { quantity: mission.quantity, commodity: t(COMMODITIES[mission.commodity]?.name ?? mission.commodity), wreck: mission.targetName, station: LOCATIONS[mission.origin]?.name ?? mission.origin });
    if (mission.kind === 'delivery')
        return t('Deliver {quantity} t of {commodity} to {station}. The sealed cargo is loaded when you take the job and handed over when you dock.', { quantity: mission.quantity, commodity: t(COMMODITIES[mission.commodity]?.name ?? mission.commodity), station: LOCATIONS[mission.destination]?.name ?? mission.destination });
    if (mission.kind === 'transport' && mission.cargoLabel)
        return t('Take the express shipment of {cargo} ({mass} t) to {station}. Dock there before the deadline.', { cargo: t(mission.cargoLabel), station: LOCATIONS[mission.destination]?.name ?? mission.destination, mass: Number(mission.quantity).toFixed(1) });
    return t(mission.briefing ?? 'Review the route and contract terms before accepting.');
};
// Wreck deposits can hold a fractional final unit, but the cutter awards one
// whole cargo unit whenever it consumes that remainder. Mission progress must
// therefore count extraction cycles, not raw remaining mass.
const salvageUnitsRemaining = (remaining) => Math.ceil(Math.max(0, Number(remaining) || 0));
// Wreck placement is seeded. Boards share its immutable geometry while
// reading the current amount from the save on every offer and settlement.
let wreckSeed, wreckLanguage, wreckSites;
function boardWrecks(world) {
    if (world.seed !== wreckSeed || getLanguage() !== wreckLanguage || !wreckSites) {
        wreckSites = generateWreckNodes(world.seed, {});
        wreckSites.push(crucibleSalvage({}));
        wreckSeed = world.seed;
        wreckLanguage = getLanguage();
    }
    return wreckSites;
}
const remainingWreckCargo = (world, node) => Math.max(0,world.depletedWrecks[node.id] ?? node.remaining);
function wreckNodeForSave(save, id) {
    if(id===PICKET_LOCKER)return picketLocker(save.world);
    const node = boardWrecks(save.world).find(node => node.id === id);
    return node && {...node, remaining:remainingWreckCargo(save.world,node)};
}
export function barMessagesAt(save, port) {
    if (save.story?.awaitingSurvey || isTutorialActive(save)) return [];
    return [...BAR_MESSAGES.values()].filter(job => job.origin === port && !(job.personId==='paul' && save.story?.ch1.paulDead)
        && findNextLocalContractStage(job.chainId, save.world.localContractProgress) === job
        && !save.activeMissions.some(m => m.chainId === job.chainId));
}

export function hearBarMessage(save, port, id) {
    const job = barMessagesAt(save, port).find(entry => entry.id === id);
    if (!job) return;
    if (job.personal && !Object.hasOwn(save.world.localContractProgress, job.chainId)) {
        // Zero records the introduction without crediting a completed leg.
        save.world.localContractProgress[job.chainId] = 0;
        save.world.localContractOffersDirty = true;
        refreshMissionOffers(save);
    }
    return job;
}

// Quote the charted outbound trip once. Local lanes break at their midpoint.
// Remote jobs still pay the full regional bonus in addition to the gate fee.
const FULL_INTERCEPT_KM = 12000;
const interceptRelief = region => careerLootTier(region) === 3 ? Math.max(0, -2 * (region.raidShift ?? 0)) : 0;
function interceptBonus({origin, targetZone, laneFrom, hideout}, region) {
    const {intercept} = regionalTerms(region);
    if ((!hideout && !laneFrom) || LOCATIONS[origin].systemId !== LOCATIONS[targetZone].systemId) return intercept;
    const distance = routeDistanceBetween(origin, targetZone) * ROUTE_DISTANCE_SCALE * (laneFrom ? .5 : 1);
    return Math.round(intercept * (.5 + .5 * Math.min(1, distance / FULL_INTERCEPT_KM)));
}

// A story occupies a contract slot even when its cargo is just one keepsake.
// Compare it with a normal local lot, including the optional fee a careful
// pilot could earn. No extra cargo, restrictions or bond are imposed.
function storyCargoRate(save, job, to) {
    const {origin, kind, quantity} = job;
    const region = contractRegion(origin, to, save.world);
    const minimum = Math.max(kind === 'transport' ? 2 : 3, 2 + regionalTerms(region).extraUnits);
    const rank = save.player.guildRank[kind === 'smuggle' ? 'syndicate' : 'merchant'];
    const fee = contractReward(origin, to, Math.max(quantity, minimum), rank, save.world, kind, region) * cargoRate(kind);
    const bonus = kind === 'transport' ? earlyBonus(journeySeconds(origin, to)) :
        kind === 'delivery' ? fragileBonus(fee) : 0;
    return Math.round(fee) + bonus;
}

// The offer and encounter share these name-seeded rolls. Looking up the
// price must never consume the flight RNG or change the escort count.
export const warrantPilot = (name, threat) => rollPilot(seededRandom(`${name}:pilot`), threat, 'pirates');
export const warrantHull = (name, region) =>
    careerCombatHull('pirates', 'bounty', region, seededRandom(`${name}:hull`), undefined, 4);

function storyWarrantRate(save, job) {
    const region = regionAt(save.world, job.targetZone);
    const pilot = warrantPilot(job.targetName, clamp(.35 + (job.danger ?? 1.5) * .3, .2, 1));
    const hull = warrantHull(job.targetName ?? job.id, region);
    const fee = warrantReward(job.origin, job.targetZone, pilot.tier, hull, job.escortCount, save.player.guildRank.bounty, save.world);
    // The full combat fee already includes the part reserved for intercepts.
    const intercept = interceptBonus(job, region);
    return fee + intercept + Math.round(intercept * interceptRelief(region));
}

function priceStoryOffer(save, stage, job) {
    const finale = !findNextLocalContractStage(stage.chainId, {[stage.chainId]:stage.stageIndex});
    const percent = finale ? 75 : stage.stageIndex === 1 ? 30 : 50;
    let standard = job.kind === 'bounty' ? storyWarrantRate(save,job) : storyCargoRate(save,job,job.destination);
    // Either port can honour the recovered beacon. Keep the two choices
    // equally paid and quote the better route before the player signs.
    if (job.id === 'mourning-ledger-3' && job.kind === 'transport')
        standard = Math.max(standard, storyCargoRate(save,job,'vesper'));
    const original = BAR_MESSAGES.has(stage.id) ? Math.round(stage.reward * routePay(stage.origin,stage.destination,save.world)) : stage.reward;
    const reward = Math.max(original, standard + Math.ceil(standard * percent / 100));
    return {...job, reward, storyPremium:reward-standard};
}

function finishWarrant(posted, save) {
    const {origin: locationId, warrantDestination} = posted;
    const region = regionAt(save.world, warrantDestination);
    const tier = careerLootTier(region);
    posted.plan = warrantPlan(posted, save.world.seed, tier);
    posted.escortCount = closeEscorts(posted.plan);
    posted.reward = warrantReward(locationId, warrantDestination, posted.pilot.tier, posted.hullId,
        posted.escortCount, save.player.guildRank.bounty, save.world);
    if (posted.membersOnly) posted.reward = Math.round(posted.reward * 1.25);
    posted.complication = {kind: 'intercept', bonus: interceptBonus(posted, region), intact: true};
    // Frontier registries reserve 60% of the combat fee for a dedicated
    // flight. Smaller raids leave fewer flight bounties, so on the hardest
    // routes more of the fee moves to dedicated hunters and the intercept
    // bonus rises as the raids thin. Gate fees stay fixed.
    if (tier > 1) {
        const relief = interceptRelief(region);
        const travel = gatePay(routeHops(locationId, warrantDestination)) * routePay(locationId, warrantDestination, save.world);
        const reservedFee = Math.round((posted.reward - travel * (posted.membersOnly ? 1.25 : 1)) * (.6 + relief));
        posted.complication.bonus += Math.round(posted.complication.bonus * relief);
        posted.reward -= reservedFee;
        posted.complication.bonus += reservedFee;
    }
    posted.reward += posted.plan.premium;
    posted.deadline += posted.plan.extension;
    posted.deposit = Math.round(posted.reward * .05);
    posted.briefing = missionBriefing(posted);
}

function patrolAvailable(save, port) {
    const {faction, services} = LOCATIONS[port];
    return services?.missions && (faction === 'concord' || faction === 'alliance')
        && save.player.reputation?.[faction] >= ALLIED_REPUTATION && tutorialContentUnlocked(save);
}

// A faction patrol is a local combat warrant. Keep its stream and
// slot separate so crossing Friendly never rerolls the public board.
function syncPatrol(offers, port, save, cycle) {
    if (!patrolAvailable(save, port)) return;
    const id = `${port}-${cycle}-patrol`;
    if (offers.some(m => m.id === id) || save.activeMissions.some(m => m.id === id)
        || save.world.completedMissionIds.includes(id) || save.world.failedMissionIds.includes(id)) return;
    const {systemId, faction} = LOCATIONS[port];
    const sites = SYSTEMS[systemId].locationIds;
    const ports = sites.filter(site => site !== port && DOCK_LOCATION_IDS.includes(site));
    const lanes = ports.length ? ports : sites.filter(site => LOCATIONS[site].kind === 'waypoint');
    const rng = seededRandom(`${save.world.seed}:${id}`);
    const warrantDestination = lanes.length ? pick(rng,lanes) : port;
    const security = regionAt(save.world, warrantDestination);
    const siteRng = seededRandom(id + ':site');
    const site = freeSite(combatSite(port, warrantDestination, tutorialGateOpen(save) ? siteRng() : 0, siteRng()),
        port, warrantDestination, offers, save);
    const {name} = LOCATIONS[site.targetZone];
    const rank = save.player.guildRank.bounty;
    const danger = clamp(save.world.danger, .2, 3.5) * .35 + security.danger * 1.6 + randomBetween(rng, .35, 1.4) + rank * .25;
    const targetName = proceduralCallsign(rng);
    const pilot = rollPilot(rng, clamp(.35 + danger * .3, .2, 1), 'pirates');
    const hullId = careerCombatHull('pirates', 'bounty', security, rng, pilot.tier);
    const patrol = {
        id, kind: 'bounty', factionPatrol: true, status: 'offered', origin: port, faction, issuer: FACTION_NAMES[faction],
        ...site, warrantDestination, targetName, danger, postedDanger:security.danger, pilot, hullId,
        titleKey: 'Patrol {site}', titleParams: {site: name},
        briefingKey: 'Patrol the lane to {site}. Stop {name} from raiding the freighters.',
        briefingParams: {site: name, name: targetName},
        deadline: save.world.time + randomInt(rng, 300, 620),
        guild: 'bounty', guildRep: 12,
    };
    patrol.title = missionTitle(patrol);
    finishWarrant(patrol, save);
    offers.push(patrol);
}

const boardCycle = (save, port) => Math.floor(save.world.time / 150 + MISSION_LOCATION_IDS.indexOf(port) / MISSION_LOCATION_IDS.length);
const withAuthoredLocalOffer = (offers, locationId, save, cycle = boardCycle(save, locationId), count = 7) => {
    const ordinaryOffers = offers.filter((offer) => !offer.authored && !offer.rival && !offer.nest
        && (!offer.factionPatrol || (patrolAvailable(save, locationId) && offer.id === `${locationId}-${cycle}-patrol`)));
    if (count > 0) syncPatrol(ordinaryOffers, locationId, save, cycle);
    const port = LOCATIONS[locationId], nest = localNest(save.world, port.systemId);
    if (nest && port.services?.missions && !save.activeMissions.some(m => m.id === nest.id)) {
        const {id, zone, pilot, hullId, targetName, escortCount} = nest;
        const warrant = {id, kind:'bounty', nest:true, origin:locationId, targetZone:zone, pilot, hullId, targetName, escortCount,
            status:'offered', issuer:bountyIssuers[1], guild:'bounty', guildRep:12,
            faction:port.faction === 'pirates' ? 'concord' : port.faction,
            danger:2 + regionAt(save.world, zone).danger, deadline:null, deposit:0,
            reward:warrantReward(locationId, zone, pilot.tier, hullId, escortCount, save.player.guildRank.bounty, save.world)};
        if (nest.plan) {
            warrant.plan = nest.plan;
            warrant.reward += nest.plan.premium;
        }
        warrant.title = missionTitle(warrant);
        warrant.briefing = missionBriefing(warrant);
        ordinaryOffers.push(warrant);
    }
    const rival=save.world.rival;
    if(rival?.meetings>=2 && SYSTEMS[LOCATIONS[locationId].systemId].sectorId===SYSTEMS[rival.lastSystem]?.sectorId
        && !save.activeMissions.some(m=>m.rival || m.id===rival.originalWarrant)){
        const zone=rival.zone, targetName=rival.callsign;
        ordinaryOffers.push({id:'rival-'+locationId+'-'+targetName,kind:'bounty',rival:true,escortCount:1,status:'offered',origin:locationId,
            title:t('Warrant: {name}',{name:targetName}),issuer:bountyIssuers[0],targetZone:zone,targetName,
            hullId:rival.hull,pilot:{tier:rival.tier,temperament:rival.temperament},danger:liveRegion(save.world, rival.lastSystem).danger,
            reward:warrantReward(locationId,zone,rival.tier,rival.hull,1,save.player.guildRank.bounty,save.world)+500*rival.meetings,deposit:0,deadline:null,guild:'bounty',guildRep:8,faction:LOCATIONS[locationId].faction,
            briefing:t('{name} was sighted near {station}.',{name:targetName,station:LOCATIONS[zone].name})});
    }
    if (!tutorialContentUnlocked(save))
        return distinctBoard(ordinaryOffers,save);
    const activeIds = new Set(save.activeMissions.map((mission) => mission.id));
    const localOffers = LOCAL_CONTRACT_CHAIN_IDS.flatMap((chainId) => {
        const stage = findNextLocalContractStage(chainId, save.world.localContractProgress);
        if (!stage || (stage.personId==='paul' && save.story?.ch1.paulDead) || stage.origin !== locationId || activeIds.has(stage.id)
            || (stage.personal && !Object.hasOwn(save.world.localContractProgress, chainId))
            || (BAR_MESSAGES.has(stage.id) && (save.story?.awaitingSurvey || isTutorialActive(save))))
            return [];
        const existing = offers.find((offer) => offer.authored && offer.id === stage.id);
        const offer = existing?.chainLabel===stage.chainLabel ? existing : localContractToMissionOffer(stage, save.world.time);
        pinWarrant(offer, save.player);
        const job = evidenceTerms(save,offer);
        // Freeze prices between board rotations. Requote old unsigned offers
        // and any job whose cargo changed when the evidence was recovered.
        return [offer.storyPremium > 0 && offer.kind === job.kind ? job : priceStoryOffer(save,stage,job)];
    });
    return distinctBoard([...localOffers, ...ordinaryOffers],save);
};
function memberContract(offer) {
    return { ...offer, membersOnly: true, issuer: GUILD_NAMES[offer.guild],
        reward: Math.round(offer.reward * 1.25), deposit: Math.round(offer.deposit * 1.25) };
}

export const generateMissionOffers = (locationId, save, count = 7, cycle = boardCycle(save, locationId)) => {
    const publicRng = seededRandom(`${save.world.seed}:missions:${cycle}:${locationId}`);
    const offers = [];
    // Races are repeatable events: the board always posts all three fixed
    // courses at the field's home dock. Later tiers remain visible so the
    // player can see the progression, but only a podium on the prerequisite
    // course unlocks acceptance. An active legacy entry is never hidden by the
    // unlock check, which keeps an in-flight ticket recoverable after reload.
    const raceRecords = save.world.raceRecords ?? {};
    for (const raceCourseId of raceOffersForLocation(locationId)) {
        const raceCourse = RACE_COURSES[raceCourseId];
        if (!raceCourse)
            continue;
        const record = normalizeRaceRecord(raceRecords[raceCourse.id]);
        const unlocked = raceCourseUnlocked(raceCourse.id, raceRecords);
        const active = record.active === true;
        const prerequisite = raceCourse.unlock ? RACE_COURSES[raceCourse.unlock.courseId] : undefined;
        const unlockLabel = !unlocked && !active && prerequisite
            ? t('Podium in {course} to unlock.', { course: prerequisite.title })
            : undefined;
        offers.push({
            id: `race-${raceCourse.id}`,
            kind: 'race',
            title: t('Race: {course}', { course: raceCourse.title }),
            issuer: raceCourse.issuer,
            origin: locationId,
            destination: raceCourse.zone,
            reward: Math.max(...raceCourse.payouts),
            deposit: raceCourse.entryFee,
            deadline: save.world.time + raceCourse.deadlineSeconds,
            status: active ? 'active' : 'offered',
            active,
            locked: !unlocked && !active,
            tier: raceCourse.tier,
            unlock: raceCourse.unlock ? { ...raceCourse.unlock } : null,
            target: raceCourse.target,
            targetText: raceCourse.targetText,
            targetTimeSeconds: raceCourse.targetTimeSeconds,
            recommendedShip: raceCourse.recommendedShip,
            recommendedShipText: raceCourse.recommendedShipText,
            centerBoostReward: raceCourse.centerBoostReward,
            record,
            bestTime: record.bestTime,
            bestRank: record.bestRank,
            personalBestTime: record.bestTime,
            personalBestRank: record.bestRank,
            personalBestSplits: record.bestSplits ? [...record.bestSplits] : undefined,
            pbTime: record.bestTime,
            pbRank: record.bestRank,
            attempts: record.attempts,
            unlockLabel,
            guild: 'merchant',
            guildRep: 4 + raceCourse.tier,
            faction: 'independents',
            // Entry fee + payout ladder go through t() so the German board
            // stops appending an English sentence with EN ordinals; the rank
            // list itself is language-neutral ("1: 4200").
            briefing: `${raceBriefingLine(raceCourse)} ${t('Entry is {fee} cr. Payouts by rank: {ranks}.', {
                fee: formatNumber(raceCourse.entryFee),
                ranks: raceCourse.payouts
                    .map((amount, index) => t('{rank}: {amount}{loss}', {
                        rank: index + 1,
                        amount: formatNumber(Math.abs(amount)),
                        loss: amount < 0 ? t(' (pay-in)') : '',
                    }))
                    .join(', '),
            })} ${t(raceCourse.targetText)} · ${t(raceCourse.recommendedShipText)}`,
        });
    }
    if (!LOCATIONS[locationId].services?.missions)
        return withAuthoredLocalOffer(offers, locationId, save, cycle, count);
    const dangerBase = clamp(save.world.danger, 0.2, 3.5) * .35;
    const claimedNodeIds = new Set(save.activeMissions.map(m => m.claimNodeId).filter(Boolean));
    const postedSalvageNodeIds = new Set();
    const activeSalvageNodeIds = new Set(save.activeMissions
        .filter((mission) => mission.kind === 'salvage' && mission.targetNodeId)
        .map((mission) => mission.targetNodeId));
    const system = SYSTEMS[LOCATIONS[locationId].systemId];
    const localSites = system.locationIds.filter(id => ['waypoint','field','graveyard'].includes(LOCATIONS[id]?.kind));
    const singlePort = !system.locationIds.some(id => id !== locationId && DOCK_LOCATION_IDS.includes(id));
    const chartRng = seededRandom(`${save.world.seed}:chart:${cycle}:${locationId}`);
    if (chartRng() < 1 / 3 && (tutorialGateOpen(save) || system.id === save.player.systemId)) {
        const candidates = passages.filter(route => (route.fromSystemId === system.id || route.toSystemId === system.id)
            && missionAvailableThroughGate(save, {kind:'chart', routeId:route.id, origin:locationId,
                destination:sitesByRoute.get(route.id)[0].id}));
        if (candidates.length) {
            const route = pick(chartRng, candidates);
            const destination = sitesByRoute.get(route.id)[0].id;
            const danger = contractRegionDanger(locationId, destination, save.world);
            const params = {site:route.discovery.pointOfInterest, system:SYSTEMS[route.discovery.systemId].name};
            const titleKey = 'Chart the passage near {site}';
            const briefingKey = 'Our recovery tugs need a second way home. Follow the signals near {site} in {system} and bring us a confirmed jump bearing.';
            offers.push({id:`chart-${locationId}-${cycle}-${route.id}`, kind:'chart', routeId:route.id, origin:locationId,
                destination, titleKey, titleParams:params, title:t(titleKey,params), briefingKey, briefingParams:params,
                briefing:t(briefingKey,params), danger:dangerBase + danger * 1.6, postedDanger:danger, issuer:'Salvage Union Dispatch',
                reward:Math.round(2.5 * (600 + 400 * danger)), deposit:50, deadline:null, status:'offered',
                guild:'salvage', guildRep:4, faction:LOCATIONS[locationId].faction});
        }
    }
    const ceiling = contractDangerCeiling(save.player);
    const publicDestination = boardDestinationPicker(locationId, save, localSites, publicRng, ceiling);
    const denOpen = (save.world.underworld?.[locationId] ?? 0) >= SYNDICATE_DEN_FAVOR;
    const desks = LOCATIONS[locationId].guilds ?? [];
    const members = save.player.guildMembers ?? {};
    const charter = count > 0 && fieldCharterDesk(save, locationId);
    const extra = [];
    if (count > 0) {
        if (members.merchant && desks.includes('merchant')) extra.push('merchant');
        if (members.bounty && desks.includes('bounty')) extra.push('bounty');
        if (charter || (members.mining && system.id === 'helios-verge')) extra.push('mining');
        if (members.syndicate && (denOpen || desks.includes('syndicate'))) extra.push('syndicate');
    }
    // Keep the extra registry slot on its independent stream.
    const fieldRng = seededRandom(`${save.world.seed}:field:${cycle}:${locationId}`);
    let fieldPort, field;
    if (count > 0 && !isTutorialActive(save) && fieldRng() < .25) {
        fieldPort = boardDestinationPicker(locationId, save, localSites, fieldRng, ceiling)('bounty');
        const sites = SYSTEMS[LOCATIONS[fieldPort].systemId].locationIds.filter(id => WARRANT_FIELDS.has(id));
        if (sites.length) field = pick(fieldRng, sites);
    }
    // A private posting gets its own random stream. Joining cannot reroll
    // public work, the other desks or a claim that is already aboard.
    for (let index = field ? -1 : 0; index < count + extra.length; index += 1) {
        const guild = index < count ? undefined : extra[index - count];
        const fieldSlot = index === -1;
        const rng = fieldSlot ? fieldRng : guild ? seededRandom(`${save.world.seed}:guild:${cycle}:${locationId}:${guild}`) : publicRng;
        const destinationFor = guild ? boardDestinationPicker(locationId, save, localSites, rng, ceiling) : publicDestination;
        const isBounty = fieldSlot || (guild ? guild === 'bounty' : index >= Math.ceil(count * 0.62));
        const id = `${locationId}-${cycle}-${fieldSlot ? 'field' : guild ?? index}-${Math.floor(rng() * 99999)}`;
        const post = offer => offers.push(guild ? memberContract(offer) : offer);
        if (isBounty) {
            const rank = save.player.guildRank.bounty;
            const reserved = index === count - 2 ? 'system' : index === count - 1 ? 'sector' : undefined;
            // Keep the original board draw for the contract. Only the rendezvous
            // uses the independent site stream, after the destination is known.
            const warrantDestination = fieldSlot ? fieldPort : reserved === 'system' && system.id === 'keelworks' && rng() < .5
                ? BERTH : destinationFor('bounty', reserved);
            const siteRng = seededRandom(id + ':site');
            const site = fieldSlot ? {targetZone:field, hideout:true, fieldEntrance:true}
                : warrantDestination === BERTH ? {targetZone:BERTH}
                : freeSite(combatSite(locationId, warrantDestination, tutorialGateOpen(save) ? siteRng() : 0, siteRng()),
                    locationId, warrantDestination, offers, save);
            const region = regionAt(save.world, warrantDestination);
            const postedDanger = region.danger;
            const danger = dangerBase + postedDanger * 1.6 + randomBetween(rng, 0.35, 1.4) + rank * 0.25;
            let targetName = proceduralCallsign(rng);
            const names = seededRandom(id + ':alternate');
            for (let attempt=0;attempt<20;attempt++) {
                if (!offers.some(m => m.targetName === targetName) && !save.activeMissions.some(m => m.targetName === targetName)) break;
                targetName = proceduralCallsign(names);
            }
            const tier = careerLootTier(region);
            const template = bountyTemplate(save.world.seed, id, tier);
            const grade = bountyGrade(tier, template, rank, guild, rng());
            const pilot = rollPilot(rng, 0, 'pirates', {tier:grade});
            const issuer = pick(rng, bountyIssuers);
            const hullId = careerCombatHull('pirates','bounty',region,rng,pilot.tier);
            const warrant = {
                id,
                kind: 'bounty',
                title: t('Warrant: {name}', { name: targetName }),
                issuer: guild ? GUILD_NAMES[guild] : issuer,
                origin: locationId,
                ...site,
                warrantDestination,
                targetName,
                danger, postedDanger,
                pilot, hullId,
                ...(guild ? {membersOnly:true} : {}),
                deadline: save.world.time + randomInt(rng, 300, 620) + jumpAllowance(locationId, warrantDestination),
                status: 'offered',
                guild: 'bounty',
                guildRep: 7 + Math.floor(danger * 3),
                faction: locationId === 'rook' ? 'concord' : LOCATIONS[locationId].faction,
            };
            finishWarrant(warrant, save);
            offers.push(warrant);
            continue;
        }
        // Keep room for the public warrant and a possible faction patrol.
        // With too few approaches the sweep slot falls through to freight.
        const reserve = ['concord','alliance'].includes(LOCATIONS[locationId].faction) ? 2 : 1;
        const sweep = index === 0 && singlePort && systemHideouts(system).length + outboundLanes(locationId).length > reserve;
        if (!guild && singlePort && localSites.length && (sweep || index === 1)) {
            const kind = index === 0 ? 'patrol' : 'survey';
            const selection = rng();
            const patrol = kind === 'patrol' ? combatSite(locationId,locationId,seededRandom(id + ':site')(),selection) : null;
            const destination = patrol ? patrol.targetZone : localSites[Math.floor(selection*localSites.length)];
            const titleKey = kind === 'patrol' ? 'Patrol {site}' : 'Survey {site}';
            const briefingKey = kind === 'patrol' ? 'Fly within 600 units of {site} to report on the patrol lane.' : 'Scan {site} within sensor range.';
            const params = {site:LOCATIONS[destination].name};
            offers.push({id,kind,origin:locationId,destination,laneFrom:patrol?.laneFrom,titleKey,titleParams:params,title:t(titleKey,params),
                briefingKey,briefingParams:params,briefing:patrol?.laneFrom ? laneBrief({...patrol,kind}) : t(briefingKey,params),issuer:pick(rng,bountyIssuers),
                reward:randomInt(rng,600,1000),deposit:50,guild:kind === 'patrol' ? 'bounty' : 'merchant',
                guildRep:4,faction:LOCATIONS[locationId].faction,status:'offered',deadline:save.world.time + 450});
            continue;
        }
        // Ore-hungry stations (they import ore at a premium, so buying it
        // locally is the expensive route) post mining contracts: the board
        // stakes a specific Shattered Crown claim, the pilot cuts it out, and the ore
        // is delivered back. No clock — and only rock actually cut from the
        // claim counts, so bought ore can't pad the manifest.
        // The smuggler's den opens once the berth ledger crosses the favor
        // line: paid dark-arrival fees buy access to restricted-cargo runs.
        // One or two appear on the board whenever the den is open.
        if (guild === 'syndicate' || (!guild && denOpen && (index === 2 || index === 4))) {
            const commodity = pick(rng, SMUGGLE_COMMODITIES);
            const destination = destinationFor('smuggle');
            const quantity = postedLot(id, contractRegion(locationId, destination, save.world), ceiling, randomInt(rng, 3, 8));
            rng(); // Preserve the old difficulty draw and the rest of the board.
            post(smuggleOffer(save, {id, locationId, destination, commodity, quantity, rng}));
            continue;
        }
        if (guild === 'mining' || (!guild && system.id === 'helios-verge' && (LOCATIONS[locationId].economy?.ore ?? 1) > 1 && index < 2)) {
            const candidates = miningClaimCandidates(save.world.seed, save.world.depletedAsteroids, save.world.scannedNodes, save.world.settledClaims)
                .filter((node) => !claimedNodeIds.has(node.id));
            const claim = pick(rng, candidates);
            if (claim) {
                claimedNodeIds.add(claim.id);
                const quantity = Math.round(claim.remaining);
                const claimName = miningClaimName(claim.id);
                const full = {
                    id,
                    kind: 'mining',
                    title: t('Mine the {claim} claim', { claim: t(claimName) }),
                    issuer: pick(rng, miningIssuers),
                    origin: locationId,
                    destination: locationId,
                    commodity: 'ore',
                    quantity,
                    claimNodeId: claim.id,
                    claimName,
                    claimPosition: [...claim.position],
                    mined: 0,
                    reward: miningReward(save.world, quantity, save.player.guildRank.mining),
                    deposit: 0,
                    // null = no deadline. Never Infinity: JSON.stringify turns
                    // Infinity into null on autosave, which used to read as
                    // "already expired" and fail the contract on the next load.
                    deadline: null,
                    status: 'offered',
                    guild: 'mining',
                    guildRep: 6 + Math.floor(quantity / 3) + (save.player.guildRank.mining >= 1 ? 1 : 0),
                    faction: 'independents',
                    briefing: t('Mine {quantity} t of ore from {claim} in the Shattered Crown. Bring it back to {station}. Only ore you mine there counts. There’s no time limit.', { station: LOCATIONS[locationId].name, claim: t(claimName), quantity }),
                };
                if (charter) {
                    full.fieldCharter = true;
                    full.targetZone = 'shardbelt';
                    full.reward = fieldCharterReward(save.world, locationId, 'shardbelt', full.reward);
                    offers.push(full);
                    continue;
                }
                post(full);
                if (quantity > SAMPLE_UNITS && !Object.hasOwn(save.world.depletedAsteroids, claim.id)) {
                    const posted = offers.at(-1);
                    const pay = miningReward(save.world, quantity, save.player.guildRank.mining, true);
                    posted.alternative = {quantity: SAMPLE_UNITS, reward: guild ? Math.round(pay * 1.25) : pay, guildRep: 5};
                    const sample = {...posted, id: id + '-sample'};
                    changeClaimTerms(sample);
                    offers.push(sample);
                }
                continue;
            }
            if (guild) continue;
            // No stakable claim left: fall through to a merchant contract.
        }
        // Merchant contracts always hand the cargo over at acceptance (sealed
        // goods) — the old "procure on the open market" run just re-bought
        // market cargo for a delivery fee, so it is gone. Getting cargo from a
        // specific rock is what the mining claims are for.
        const kind = guild ? 'transport' : pick(rng, ['delivery', 'transport']);
        const destination = destinationFor(kind);
        const distance = routeDistanceBetween(locationId, destination);
        const rank = save.player.guildRank.merchant;
        const routeRegion = contractRegion(locationId, destination, save.world);
        const danger = dangerBase + routeRegion.danger * 1.6 + randomBetween(rng, 0.05, 0.8);
        const lot = kind === 'transport' ? randomInt(rng, 2, 5) : randomInt(rng, 3, Math.min(10, 6 + rank * 2));
        const quantity = postedLot(id, routeRegion, ceiling, lot + regionalTerms(routeRegion).extraUnits);
        const commodity = kind === 'transport' ? undefined : chooseCommodity(rng);
        const reward = contractReward(locationId, destination, quantity, rank, save.world, kind, routeRegion) * cargoRate(kind);
        const deposit = kind === 'delivery' ? Math.round(reward * 0.08) : Math.round(reward * 0.12);
        const title = kind === 'delivery'
            ? t('Deliver {quantity} {commodity}', { quantity, commodity: t(COMMODITIES[commodity].name) })
            : t('Express transport to {station}', { station: LOCATIONS[destination].shortName });
        const cargoLabel = pick(rng, VALUABLE_CARGO_LABELS);
        const deadline = save.world.time + (kind === 'transport'
            ? Math.max(150, Math.round((150 + distance * 0.4 + randomBetween(rng, 75, 190)) * 0.6))
            : Math.round(150 + distance * 0.4 + randomBetween(rng, 75, 190)));
        const complication = optionalComplication(id, kind, reward, locationId, destination);
        post({
            id,
            kind,
            title,
            issuer: pick(rng, merchantIssuers),
            origin: locationId,
            destination,
            commodity,
            cargoLabel,
            quantity,
            reward: Math.round(reward),
            danger, postedDanger:routeRegion.danger,
            deposit,
            // Express runs pay a premium (1.15x reward, +3 guild rep) but the
            // client is buying urgency: the clock is only ~60% of a delivery's,
            // so accepting one means committing to the destination. The floor
            // keeps a freshly posted express from reading as already expired
            // before the board cycles.
            deadline,
            status: 'offered',
            guild: 'merchant',
            guildRep: 5 + Math.floor(distance / 170) + (kind === 'transport' ? 3 : 0),
            faction: LOCATIONS[destination].faction,
            briefing: kind === 'delivery'
                ? t('Deliver {quantity} t of {commodity} to {station}. The sealed cargo is loaded when you take the job and handed over when you dock.', { quantity, commodity: t(COMMODITIES[commodity].name), station: LOCATIONS[destination].name })
                : t('Take the express shipment of {cargo} ({mass} t) to {station}. Dock there before the deadline.', { cargo: t(cargoLabel), station: LOCATIONS[destination].name, mass: quantity.toFixed(1) }),
            ...(complication ? { complication } : {}),
        });
    }
    if(locationId==='oath-quay' || locationId==='wardline-wardline-garrison'){
        const claim=picketClaim(save,locationId,cycle);
        if (claim) {
            claim.reward = salvageReward(save.world, claim.quantity, claim.targetZone, save.player.guildRank.salvage);
            claim.deposit = Math.round(claim.reward * .07);
            offers.push(claim);
        }
    }
    // Keep the existing ordinary board intact and add one concrete Salvage
    // Union recovery slot on Helios boards. The target is a real Mourning Line
    // deposit, not an abstract cargo request: only drops released and picked up
    // under that claim count, so purchased cargo cannot fulfill it.
    const salvageZone = system.id==='coppercut' ? 'coppercut:crucible' : 'mourning-line';
    const remoteRecovery = charter && system.id !== 'coppercut';
    const recoverySlots = members.salvage && system.id === 'helios-verge' ? 2 : 1;
    for (let slot = 0; count > 0 && (remoteRecovery || system.id === LOCATIONS[salvageZone].systemId) && slot < recoverySlots; slot++) {
        const rng = publicRng;
        const candidates = boardWrecks(save.world)
            .filter(node=>(node.instanceId ?? 'mourning-line')===salvageZone)
            .filter((node) => remainingWreckCargo(save.world,node) > 0 && !postedSalvageNodeIds.has(node.id) && !activeSalvageNodeIds.has(node.id));
        const target = pick(rng, candidates);
        if (target) {
            postedSalvageNodeIds.add(target.id);
            const rank = save.player.guildRank.salvage ?? 0;
            const postedDanger = regionAt(save.world, salvageZone).danger;
            const danger = dangerBase + postedDanger * 1.6 + randomBetween(rng, 0.2, 0.9);
            const quantity = randomInt(rng, 1, Math.min(salvageUnitsRemaining(remainingWreckCargo(save.world,target)), 2 + rank));
            const localReward = salvageReward(save.world, quantity, salvageZone, rank);
            const reward = remoteRecovery ? fieldCharterReward(save.world, locationId, salvageZone, localReward) : localReward;
            const recovery = {
                id: `${locationId}-${cycle}-salvage-${Math.floor(rng() * 99999)}`,
                kind: 'salvage',
                title: t('Recover {quantity} {commodity}', { quantity, commodity: t(COMMODITIES[target.salvage].name) }),
                issuer: system.id==='coppercut'?'Coppercut Quarry Dispatch':pick(rng, salvageIssuers),
                origin: locationId,
                destination: locationId,
                targetZone: salvageZone,
                targetNodeId: target.id,
                targetName: target.name,
                targetPosition: [...target.position],
                targetRemaining: remainingWreckCargo(save.world,target),
                salvaged: 0,
                commodity: target.salvage,
                quantity,
                reward,
                deposit: Math.round(reward * 0.07),
                danger, postedDanger,
                ...(remoteRecovery ? {fieldCharter: true} : {}),
                deadline: save.world.time + randomInt(rng, 360, 700)
                    + (remoteRecovery ? 2 * jumpAllowance(locationId, salvageZone) : 0),
                status: 'offered',
                guild: 'salvage',
                guildRep: 7 + Math.floor(quantity / 2) + rank,
                faction: 'independents',
                briefing: salvageZone!=='mourning-line' ? 'Scan the crusher drive spindle in The Crucible. Shoot it to free the machinery, collect your contracted load and return to Coppercut Quarry.' : t('Scan and shoot {wreck} in the Mourning Line, collect {quantity} units of {commodity}, then bring them to {station}. Only cargo recovered from this wreck counts; market cargo cannot clear the claim.', { quantity, commodity: t(COMMODITIES[target.salvage].name), wreck: target.name, station: LOCATIONS[locationId].name }),
            };
            offers.push(slot ? memberContract(recovery) : recovery);
        }
    }
    return withAuthoredLocalOffer(offers, locationId, save, cycle, count);
};
const refreshBoards = createMissionOfferRefresher({
    locationIds: MISSION_LOCATION_IDS,
    generateOffers: (id, save, cycle) => generateMissionOffers(id, save, 7, cycle),
    syncAuthored: withAuthoredLocalOffer,
    syncRaces: (existing, locationId, save) => [
        ...generateMissionOffers(locationId, save).filter(offer => offer.kind === 'race'),
        ...existing.filter(offer => offer.kind !== 'race'),
    ],
});
// Reconcile only the extra postings when standing changes mid-cycle.
const patrolAccess = new WeakMap();
export function refreshMissionOffers(save, force = false) {
    const {concord, alliance} = save.player.reputation ?? {};
    const access = Number(concord >= ALLIED_REPUTATION) + 2 * Number(alliance >= ALLIED_REPUTATION);
    if (patrolAccess.get(save.world) !== access) {
        save.world.localContractOffersDirty = true;
        patrolAccess.set(save.world, access);
    }
    refreshBoards(save, force);
}
export const acceptMission = (save, locationId, missionId, choice) => {
    const offered = save.world.offers[locationId]?.find((mission) => mission.id === missionId);
    return activateMission(save, offered?.authored?signStoryJob(save,offered,choice):offered, locationId);
};

// Flight handoffs use the board's capacity, bond and sealed-cargo transaction.
// Only a posting originating on a board needs to be removed from one.
export function activateMission(save, offered, locationId = offered?.origin) {
    if (!offered || (offered.chainId==='paul-tag' && save.story?.ch1.paulDead) || offered.status !== 'offered' || save.activeMissions.some(m => m.id === offered.id || conflicts(offered,m))
        || ((offered.kind === 'chart' || offered.factionPatrol) && !missionAvailableThroughGate(save, offered, locationId)))
        return { ok: false, message: t('Contract is no longer available.') };
    if (offered.nest && (localNest(save.world, LOCATIONS[locationId].systemId)?.id !== offered.id
        || save.activeMissions.some(m => m.id === offered.id)))
        return {ok:false, message:t('Contract is no longer available.')};
    if (offered.membersOnly && !save.player.guildMembers[offered.guild])
        return { ok: false, message: t('This contract is reserved for guild members.') };
    if (offered.fieldCharter && !fieldCharterAvailable(save, offered.origin))
        return {ok: false, message: t('Contract is no longer available.')};
    if (!missionAvailableThroughGate(save, offered, locationId))
        return { ok: false, message: t('JUMP GATE CLOSED · REPAIRS IN PROGRESS') };
    if(offered.rival && (!save.world.rival || offered.targetName!==save.world.rival.callsign || offered.targetZone!==save.world.rival.zone
        || save.activeMissions.some(m=>m.rival || m.id===save.world.rival.originalWarrant)))
        return {ok:false,message:t('Contract is no longer available.')};
    if (save.activeMissions.length >= 6)
        return { ok: false, message: t('Mission computer has reached its active-contract limit.') };
    if (save.player.credits < offered.deposit)
        return { ok: false, message: t('A {credits} credit bond is required.', { credits: offered.deposit }) };
    if (offered.authored && Number.isFinite(Number(offered.deadlineSeconds)))
        offered.deadline = save.world.time + Math.max(1, Number(offered.deadlineSeconds));
    if (offered.kind === 'mining' && offered.claimNodeId && !offered.tutorial) {
        const remaining = save.world.depletedAsteroids[offered.claimNodeId];
        if (remaining < offered.quantity || (offered.sample && remaining != null)
            || save.world.settledClaims?.includes(offered.claimNodeId)
            || save.activeMissions.some(m => m.claimNodeId === offered.claimNodeId))
            return { ok: false, message: t('Contract is no longer available.') };
    }
    if (offered.kind === 'salvage') {
        const target = wreckNodeForSave(save, offered.targetNodeId);
        const quantity = Number(offered.quantity);
        const alreadyClaimed = save.activeMissions.some((mission) => mission.kind === 'salvage' && mission.targetNodeId === offered.targetNodeId);
        if (alreadyClaimed || !target || target.salvage !== offered.commodity || !Number.isFinite(quantity) || quantity <= 0 || salvageUnitsRemaining(target.remaining) < quantity) {
            return { ok: false, message: t('That salvage claim is no longer available.') };
        }
        // The board can remain open while the pilot is away. Capture the live
        // deposit at acceptance so progress is measured only after the bond is
        // posted, even if a stale board entry has a different snapshot.
        offered.targetRemaining = target.remaining;
        offered.salvagePickupAccounting = true;
    }
    if (offered.kind === 'delivery' || offered.kind === 'transport' || offered.kind === 'smuggle') {
        const units = offered.quantity ?? 0;
        const massPerUnit = 1;
        const requiredMass = units * massPerUnit;
        if (cargoFree(save.player) + 0.001 < requiredMass) {
            return { ok: false, message: t('Free {mass} cargo mass before accepting this contract.', { mass: requiredMass.toFixed(1) }) };
        }
        const smuggled = offered.kind === 'smuggle';
        save.player.sealedCargo.push({
            missionId: offered.id,
            // Keep the canonical English key in the save. Cargo screens apply
            // the active locale when they render, so a language switch cannot
            // strand a German label inside an English career (or vice versa).
            label: offered.kind === 'delivery' || smuggled
                ? COMMODITIES[offered.commodity].name
                : (offered.cargoLabel ?? 'Priority sealed package'),
            ...(offered.commodity ? { commodity: offered.commodity } : {}),
            units,
            mass: massPerUnit,
            ...(smuggled ? { smuggled: true } : {}),
        });
    }
    save.player.credits -= offered.deposit;
    recordSortieCredit(save, -offered.deposit, 'bonds');
    recordSortieMission(save, 'accepted', offered.kind);
    if (offered.complication?.kind === 'early' && offered.complication.bonusSeconds)
        offered.complication.bonusDeadline = save.world.time + offered.complication.bonusSeconds;
    if (offered.complication?.kind === 'fragile')
        offered.complication = { ...offered.complication, intact: true };
    if(offered.rival || offered.nest)save.world.localContractOffersDirty=true;
    pinWarrant(offered, save.player);
    offered.status = 'active';
    offered.acceptedAt = save.world.time;
    save.activeMissions.push({ ...offered });
    if (combatSiteKey(offered)) {
        for (const [port, board] of Object.entries(save.world.offers))
            save.world.offers[port] = board.filter(m => !conflicts(offered,m));
    } else if (offered.claimNodeId && !offered.tutorial) {
        for (const [port, board] of Object.entries(save.world.offers)) {
            if (board.some(m => m.claimNodeId === offered.claimNodeId))
                save.world.offers[port] = board.filter(m => m.claimNodeId !== offered.claimNodeId);
        }
    } else if (save.world.offers[locationId]) save.world.offers[locationId] = save.world.offers[locationId].filter(m => m.id !== offered.id);
    return { ok: true, message: t('Accepted: {title}', { title: missionTitle(offered) }), mission: offered };
};
const consumeProcurementCargo = (player, commodity, quantity) => {
    const owned = player.cargo[commodity] ?? 0;
    if (owned < quantity)
        return false;
    player.cargo[commodity] = owned - quantity;
    return true;
};
const updateGuildRank = (player, guild) => {
    const oldRank = player.guildRank[guild];
    let nextRank = oldRank;
    GUILD_RANK_THRESHOLDS.forEach((threshold, index) => {
        if (player.guildRep[guild] >= threshold)
            nextRank = index;
    });
    player.guildRank[guild] = Math.min(nextRank, GUILD_RANK_NAMES[guild].length - 1);
    return { rankedUp: player.guildRank[guild] > oldRank, name: GUILD_RANK_NAMES[guild][player.guildRank[guild]] };
};
const queueMissionSettlement = (save, settlement) => {
    if (!Array.isArray(save.world.missionSettlements))
        save.world.missionSettlements = [];
    save.world.missionSettlements.push(settlement);
    if (save.world.missionSettlements.length > 12)
        save.world.missionSettlements.splice(0, save.world.missionSettlements.length - 12);
};
// The Registry charters a dedicated interceptor. Salvage collected in
// flight is fine. A commercial departure forfeits only the optional bonus.
export function checkWarrantCargo(save) {
    if (!save.player.sealedCargo.length && !commodityIds.some(id => save.player.cargo[id] > 0)) return;
    for (const mission of save.activeMissions)
        if (mission.complication?.kind === 'intercept') mission.complication.intact = false;
}
const missionCompletionBonus = (save, mission) => {
    const complication = mission.complication;
    if (!complication || !Number.isFinite(Number(complication.bonus)))
        return 0;
    if (complication.kind === 'fragile' || complication.kind === 'intercept')
        return complication.intact === false ? 0 : Math.max(0, Math.round(Number(complication.bonus)));
    if (complication.kind === 'early')
        return save.world.time <= Number(complication.bonusDeadline) ? Math.max(0, Math.round(Number(complication.bonus))) : 0;
    return 0;
};
const awardMission = (save, mission, extraGuildRep = 0) => {
    mission.status = 'completed';
    if(mission.storyPath)(save.world.sideStories??={})[mission.id]=mission.storyPath;
    if (mission.sample) (save.world.settledClaims ??= []).push(mission.claimNodeId);
    const bonus = missionCompletionBonus(save, mission);
    const beforeRep = save.player.guildRep[mission.guild] ?? 0;
    const beforeFaction = save.player.reputation[mission.faction] ?? 0;
    const factionDelta = Math.max(1, Math.floor(mission.guildRep / 3));
    const total = mission.reward + mission.deposit + bonus;
    if (mission.authored && mission.chainId && Number.isFinite(Number(mission.stageIndex))) {
        save.world.localContractProgress ??= {};
        save.world.localContractProgress[mission.chainId] = Math.max(
            Number(save.world.localContractProgress[mission.chainId]) || 0,
            Math.floor(Number(mission.stageIndex)),
        );
        save.world.localContractOffersDirty = true;
    }
    save.player.credits += total;
    recordSortieCredit(save, total, 'missions');
    const beforeShares = save.player.credits;
    shareAward(save,mission.reward+bonus,mission);
    const crewPay = beforeShares - save.player.credits;
    recordSortieMission(save, 'completed', mission.kind);
    save.player.guildRep[mission.guild] = beforeRep + mission.guildRep + extraGuildRep;
    earnStanding(save.player, mission.faction, factionDelta);
    if (!mission.tutorial && mission.faction === 'independents' && (mission.kind === 'mining' || mission.kind === 'salvage')) {
        const sponsor = supplySponsor(mission.destination);
        if (sponsor) earnStanding(save.player, sponsor, mission.sample ? 1 : 2);
    }
    save.player.stats.contracts += 1;
    save.world.completedMissionIds.push(mission.id);
    settlePatrolPromise(save, mission, 'delivered');
    save.activeMissions = save.activeMissions.filter((entry) => entry.id !== mission.id);
    const rank = updateGuildRank(save.player, mission.guild);
    const independent = !mission.tutorial && independentFlight(save);
    if (independent && mission.commodity && ['delivery','procurement','mining'].includes(mission.kind))
        noteSupply(save,mission.destination,mission.commodity);
    if (independent && rank.rankedUp)
        logFlight(save,'promotion',{id:mission.guild,rank:save.player.guildRank[mission.guild]});
    queueMissionSettlement(save, {
        id: mission.id,
        title: mission.title,
        kind: mission.kind,
        targetName: mission.targetName,
        quantity: mission.quantity,
        commodity: mission.commodity,
        claimName: mission.claimName,
        ...(mission.sample ? {sample: true} : {}),
        courseId: mission.courseId,
        titleKey: mission.titleKey,
        titleParams: mission.titleParams,
        authored: mission.authored === true,
        chainId: mission.chainId,
        chainLabel: mission.chainLabel,
        stageLabel: mission.stageLabel,
        stageIndex: mission.stageIndex,
        issuer: mission.issuer,
        outcome: 'completed',
        guild: mission.guild,
        faction: mission.faction,
        reward: mission.reward,
        bond: mission.deposit,
        bonus,
        total,
        repDelta: save.player.guildRep[mission.guild] - beforeRep,
        factionDelta: save.player.reputation[mission.faction] - beforeFaction,
        at: save.world.time,
        ...(mission.storyPremium > 0 ? {storyPremium:mission.storyPremium} : {}),
        ...(independent && crewPay>0 ? {crewPay} : {}),
        ...(independent && !bonus && mission.complication?.bonus>0 && ['early','fragile','intercept'].includes(mission.complication.kind)
            ? {bonusMissed:mission.complication.bonus,bonusKind:mission.complication.kind} : {}),
        rankedUp: rank.rankedUp,
        rankName: rank.rankedUp ? rank.name : undefined,
    });
    return t('{title} complete. {credits} credits transferred.{bonus}{note}', {
        title: missionTitle(mission),
        credits: independent ? total-crewPay : total,
        bonus: bonus > 0 ? t(' Optional bonus: {credits}.', { credits: bonus }) : '',
        note: rank.rankedUp ? t(' Rank advanced: {rank}.', { rank: t(rank.name) }) : '',
    });
};
export function completeChartContracts(save, routeId) {
    return save.activeMissions.filter(m => m.kind === 'chart' && m.routeId === routeId)
        .map(m => awardMission(save, m));
}
export function completeSiteWork(save, kind, scannedId) {
    const messages = [];
    for (const mission of save.activeMissions) {
        if (mission.kind !== kind || (mission.laneFrom && !mission.swept) || (kind === 'survey' && mission.destination !== scannedId)) continue;
        const site = LOCATIONS[mission.destination];
        if (site?.systemId !== save.player.systemId) continue;
        const distance = Math.hypot(...site.position.map((n,i) => n - save.player.position[i]));
        if (kind === 'patrol' && !mission.swept && distance > site.radius + 600) continue;
        messages.push(awardMission(save, mission));
        break;
    }
    return messages;
}
export const completeMissionsAtDock = (save, locationId, onlyId) => {
    const messages = [];
    const candidates = onlyId ? save.activeMissions.filter(m => m.id === onlyId) : [...save.activeMissions];
    for (const mission of candidates) {
        // The job sets an initial course. Either port can honour the original beacon.
        const claim=mission.id==='mourning-ledger-3' && mission.kind==='transport'
            && (mission.storyPath==='union'||mission.storyPath==='bidder')
            && (locationId==='cairn'||locationId==='vesper');
        if (!claim && mission.destination !== locationId)
            continue;
        if (mission.kind === 'delivery' || mission.kind === 'transport') {
            const cargoIndex = save.player.sealedCargo.findIndex((cargo) => cargo.missionId === mission.id);
            if (cargoIndex < 0)
                continue;
            if(claim){
                mission.destination=locationId;
                mission.storyPath=locationId==='vesper'?'bidder':'union';
                mission.title=locationId==='vesper'?'The yard’s offer':'The claim on the Nell';
            }
            save.player.sealedCargo.splice(cargoIndex, 1);
            messages.push(awardMission(save, mission));
        }
        else if (mission.kind === 'salvage' && mission.targetNodeId && mission.commodity && mission.quantity) {
            // New claims count collected drops; legacy active claims retain
            // their old depletion-based accounting until the next shot.
            const target = wreckNodeForSave(save, mission.targetNodeId);
            if (!target || target.salvage !== mission.commodity)
                continue;
            const baseline = Number(mission.targetRemaining);
            const remaining = Number(target.remaining);
            if (!Number.isFinite(baseline) || !Number.isFinite(remaining))
                continue;
            const recovered = mission.salvagePickupAccounting ? Math.max(0,Number(mission.salvaged)||0)
                : Math.max(0, salvageUnitsRemaining(baseline) - salvageUnitsRemaining(remaining));
            mission.salvaged = Math.min(mission.quantity, recovered);
            if (recovered + 0.001 < mission.quantity)
                continue;
            if (consumeProcurementCargo(save.player, mission.commodity, mission.quantity))
                messages.push(awardMission(save, mission));
        }
        else if (mission.kind === 'mining' && mission.commodity && mission.quantity) {
            // Claim contracts only clear on rock the pilot actually cut: bought
            // ore can pad a hold but never satisfies the manifest. Legacy mining
            // contracts (no claim) keep the old any-ore rule.
            const minedEnough = mission.claimNodeId ? (mission.mined ?? 0) >= mission.quantity : true;
            if (minedEnough && consumeProcurementCargo(save.player, mission.commodity, mission.quantity))
                messages.push(awardMission(save, mission));
        }
        else if (mission.kind === 'smuggle') {
            // The dark run clears on arrival: the crate is handed to the den.
            const cargoIndex = save.player.sealedCargo.findIndex((cargo) => cargo.missionId === mission.id);
            if (cargoIndex < 0)
                continue;
            save.player.sealedCargo.splice(cargoIndex, 1);
            messages.push(awardMission(save, mission));
        }
        else if (mission.kind === 'procurement' && mission.commodity && mission.quantity) {
            // Legacy contracts from before market-procure runs were removed:
            // old saves can still finish what they started.
            if (consumeProcurementCargo(save.player, mission.commodity, mission.quantity))
                messages.push(awardMission(save, mission));
        }
    }
    return messages;
};
export const completeBountyMission = (save, missionId) => {
    const mission = save.activeMissions.find((entry) => entry.id === missionId && entry.kind === 'bounty');
    if (!mission)
        return { ok: false, message: t('No matching active warrant.') };
    const callsign = mission.targetName ?? mission.id;
    save.world.bountyKills.push(callsign);
    // Registry: remember every cleared callsign with the pinned profile, so the
    // bounty board shows which named pilots the player has taken down. Legacy
    // warrants (no pinned pilot) still register under the callsign.
    const entry = save.world.registry[callsign] ?? {
        tier: mission.pilot?.tier,
        temperament: mission.pilot?.temperament,
        danger: mission.danger,
        count: 0,
    };
    if (mission.pilot?.tier)
        entry.tier = mission.pilot.tier;
    if (mission.pilot?.temperament)
        entry.temperament = mission.pilot.temperament;
    entry.danger = mission.danger ?? entry.danger;
    entry.count = (entry.count ?? 0) + 1;
    entry.clearedAt = save.world.time;
    save.world.registry[callsign] = entry;
    const aceKill = mission.pilot?.tier === 'ace';
    // Bonus rep lands before the award's rank check, so a rank-up earned from
    // an ace kill is reported in the same completion toast.
    const message = awardMission(save, mission, 2 + (aceKill ? ACE_WARRANT_REP : 0));
    save.player.reputation['pirates'] = clamp(save.player.reputation['pirates'] - 4, -100, 100);
    return {
        ok: true,
        message: aceKill ? `${message} ${t('Ace warrant confirmed.')}` : message,
        mission,
    };
};
export const failMission = (save, mission, options = {}) => {
    const active = save.activeMissions.some((entry) => entry.id === mission?.id);
    if (!mission || !active)
        return undefined;
    const beforeRep = save.player.guildRep[mission.guild] ?? 0;
    const beforeFaction = save.player.reputation[mission.faction] ?? 0;
    mission.status = 'failed';
    settlePatrolPromise(save, mission, options.reason);
    if (!save.world.failedMissionIds.includes(mission.id))
        save.world.failedMissionIds.push(mission.id);
    save.activeMissions = save.activeMissions.filter((entry) => entry.id !== mission.id);
    save.player.sealedCargo = save.player.sealedCargo.filter((cargo) => cargo.missionId !== mission.id);
    save.player.guildRep[mission.guild] = Math.max(0, beforeRep - Math.max(2, Math.floor(mission.guildRep / 2)));
    save.player.reputation[mission.faction] = clamp(beforeFaction - 3, -100, 100);
    recordSortieMission(save, 'failed', mission.kind);
    if (mission.authored)
        save.world.localContractOffersDirty = true;
    queueMissionSettlement(save, {
        id: mission.id,
        title: mission.title,
        kind: mission.kind,
        targetName: mission.targetName,
        quantity: mission.quantity,
        commodity: mission.commodity,
        claimName: mission.claimName,
        ...(mission.sample ? {sample: true} : {}),
        courseId: mission.courseId,
        titleKey: mission.titleKey,
        titleParams: mission.titleParams,
        authored: mission.authored === true,
        chainId: mission.chainId,
        chainLabel: mission.chainLabel,
        stageLabel: mission.stageLabel,
        stageIndex: mission.stageIndex,
        issuer: mission.issuer,
        outcome: 'failed',
        ...(options.reason === 'discarded' ? { reason: 'discarded' } : {}),
        guild: mission.guild,
        faction: mission.faction,
        reward: 0,
        bond: -Math.max(0, Number(mission.deposit) || 0),
        bonus: 0,
        total: 0,
        repDelta: save.player.guildRep[mission.guild] - beforeRep,
        factionDelta: save.player.reputation[mission.faction] - beforeFaction,
        at: save.world.time,
    });
    return t('Contract failed: {title}', { title: missionTitle(mission) });
};
export const discardMission = (save, missionId) => {
    const mission = save.activeMissions.find((entry) => entry.id === missionId);
    if (!mission)
        return { ok: false, message: t('That active contract could not be found.') };
    if (mission.authored || mission.chainId)
        return { ok: false, message: t('Story contracts cannot be discarded.') };
    if (mission.kind === 'race')
        return { ok: false, message: t('Race entries cannot be discarded here.') };
    if (!failMission(save, mission, { reason: 'discarded' }))
        return { ok: false, message: t('That active contract could not be found.') };
    return {
        ok: true,
        message: t('Contract discarded: {title}. The bond is lost and standing falls.', { title: missionTitle(mission) }),
        mission,
    };
};
export const failExpiredMissions = (save) => {
    const messages = [];
    for (const mission of [...save.activeMissions]) {
        // A null deadline is a no-deadline contract (mining claims): it never
        // expires. Legacy saves may also carry null from an Infinity round-trip.
        if (mission.deadline == null || save.world.time <= mission.deadline)
            continue;
        const message = failMission(save, mission);
        if (message)
            messages.push(message);
    }
    return messages;
};
// Append only newly accessible postings. Regenerating a board wholesale
// would resurrect completed jobs and replace offers a pilot just read.
export function addMemberOffers(save, guild) {
    for (const id of MISSION_LOCATION_IDS) {
        const port = LOCATIONS[id];
        if (!port.services?.missions) continue;
        if (guild === 'mining' || guild === 'salvage') {
            if (port.systemId !== 'helios-verge') continue;
        } else if (guild && !port.guilds?.includes(guild)
            && !(guild === 'syndicate' && save.world.underworld?.[id] >= SYNDICATE_DEN_FAVOR)) continue;
        const board = save.world.offers[id];
        const offers = generateMissionOffers(id, save);
        for (const offer of offers) {
            if (!offer.membersOnly || (guild && offer.guild !== guild)) continue;
            if (board.some(m => m.id === offer.id
                || (offer.claimNodeId && m.claimNodeId === offer.claimNodeId && (!m.membersOnly || !!m.sample === !!offer.sample))
                || (offer.targetNodeId && m.targetNodeId === offer.targetNodeId))) continue;
            board.push(offer);
        }
    }
}
export const guildJoinCost = (guild) => (guild === 'merchant' ? 500 : guild === 'bounty' ? 900 : 650);
export const joinGuild = (save, guild, locationId) => {
    if (!Object.prototype.hasOwnProperty.call(GUILD_RANK_NAMES, guild))
        return { ok: false, message: t('Unknown guild.') };
    if (locationId && !(LOCATIONS[locationId]?.guilds ?? []).includes(guild))
        return { ok: false, message: t('That guild has no representative at this dock.') };
    if (save.player.guildMembers[guild])
        return { ok: false, message: t('Guild membership already active.') };
    const cost = guildJoinCost(guild);
    if (save.player.credits < cost)
        return { ok: false, message: t('Membership requires {credits} credits.', { credits: cost }) };
    save.player.credits -= cost;
    recordSortieCredit(save, -cost, 'fees');
    save.player.guildMembers[guild] = true;
    save.player.guildRep[guild] += 1;
    if (updateGuildRank(save.player, guild).rankedUp)
        logFlight(save,'promotion',{id:guild,rank:save.player.guildRank[guild]});
    addMemberOffers(save, guild);
    return { ok: true, message: t('Joined {guild}. Entry fee paid.', { guild: t(GUILD_NAMES_FALLBACK(guild)) }) };
};
export const awardCareerProgress = (save, guild, amount, faction) => {
    save.player.guildRep[guild] += amount;
    save.player.reputation[faction] = clamp(save.player.reputation[faction] + Math.max(1, Math.floor(amount / 4)), -100, 100);
    const rank = updateGuildRank(save.player, guild);
    if (rank.rankedUp) logFlight(save,'promotion',{id:guild,rank:save.player.guildRank[guild]});
    return rank.rankedUp ? t('{guild} rank advanced: {rank}.', { guild: t(GUILD_NAMES_FALLBACK(guild)), rank: t(rank.name) }) : undefined;
};
