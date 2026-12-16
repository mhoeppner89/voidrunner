// Slot zero is always the posted pilot. Other slots are numbered in arrival
// order so gate bands share the frontier's existing defeat mask.
import {LOCATIONS, SHIPS} from './data.js';
import {seededRandom} from './random.js';
import {rollPilot, TEMPERAMENTS} from './pilots.js';
import {FIGHTER_DRAW_VERSION, pirateFighter, careerCombatHull, careerPilotTier, postedRegion} from './careerDanger.js';

const patrol = [
    {novice: [], veteran: ['N'], ace: ['V']},
    {novice: ['N'], veteran: ['NN'], ace: ['NV']},
    {novice: ['V'], veteran: ['NV'], ace: ['N','V']},
];
const bounty = [
    {novice: [], veteran: [], ace: []},
    {novice: [], veteran: ['N'], ace: ['NN']},
    {novice: [], veteran: ['NV'], ace: ['N','V']},
];

// Only the mark's close escorts enter the warrant base price. Nest guards
// all count toward their defeat mask and the guard fee.
export const groupSize = tier => tier === 1 ? 2 : 3;
export const groupCount = tier => tier === 3 ? 3 : 2;
export const postedEscorts = (tier, nest = false) => groupSize(tier) * (nest ? groupCount(tier) : 1) - 1;

const basic = Object.freeze({screen:35, 'mark-first':20, duel:10});
const full = Object.freeze({...basic, pack:15, swarm:15, heavy:15});
export const bountyWeights = tier => tier === 1 ? basic : full;
const weightTotal = tier => Object.values(bountyWeights(tier)).reduce((sum, weight) => sum + weight, 0);

export function bountyTemplate(seed, id, tier) {
    let roll = seededRandom(seed + ':formation:' + id + ':template')() * weightTotal(tier);
    for (const [name, weight] of Object.entries(bountyWeights(tier))) {
        if ((roll -= weight) < 0) return name;
    }
}

// Allocate the requested percentages across eligible postings. Promoting
// novice duelists or demoting ace swarm leaders after a draw biases the board.
export function bountyGrade(tier, template, rank, membersOnly, roll) {
    if (template === 'swarm') return 'veteran';
    const bonus = Math.min(15, rank * 3);
    const novice = membersOnly ? 0 : Math.max(0, [0,40,15,5][tier] - bonus);
    const ace = membersOnly ? 50 : [0,5,20,35][tier] + bonus;
    const total = weightTotal(tier);
    const eligible = total - (bountyWeights(tier).swarm ?? 0);
    if (roll < ace / 100 * total / eligible) return 'ace';
    if (template !== 'duel' && roll >= 1 - novice / 100 * total / (eligible - basic.duel)) return 'novice';
    return 'veteran';
}

// M is the mark. N/V/A fly Balors, D/R are novice/veteran Morrigans.
// Only the mark's own group carries close escorts. Other flights are scouts.
function flights(template, tier, job, key) {
    const wing = SHIPS[job.hullId]?.tier === 1 ? (tier === 1 ? 'D' : 'R') : 'V';
    const variant = seededRandom(key + ':wing')();
    switch (template) {
        case 'duel': return ['M'];
        case 'mark-first':
            if (tier === 1) return ['MN','DV'];
            if (tier === 2) return ['MR','VR','VV'];
            // Before the early warning, tier III sent two triples. Keep
            // already posted groups, their fee and any in-flight slot masks.
            if (job.plan?.groups?.[1]?.length === 3) return ['MR','VRV','RVR'];
            return ['MR','VR','VR','VR'];
        case 'pack': return tier === 2 ? ['MVRV'] : ['MRVR','VRV'];
        case 'swarm': return tier === 2 ? ['NN','NV','ND','NV','MV'] : ['ND','NR','DV','ND','DV','NR','MR'];
        case 'heavy': return tier === 2 ? ['VR','MRR'] : ['VR','RR','MRR'];
        case 'screen': {
            if (tier === 1) return ['NN','N','M' + wing];
            if (tier === 2) return ['VRV','M' + wing + 'V'];
            const lieutenant = job.pilot.tier !== 'ace' && variant < .15;
            return ['VRV','VR','RV','M' + wing + (lieutenant ? 'A' : 'V')];
        }
        case 'patrol':
        case 'nest':
        case 'raid':
            if (tier === 1) return [job.kind === 'raid' ? 'VV' : variant < .5 ? 'VN' : 'NV', 'M' + wing];
            const opening = variant < .5 ? 'NVV' : 'VNV';
            return [opening, ...(tier === 3 ? [variant < .5 ? 'VRV' : 'RVV'] : []), 'M' + wing + 'V'];
    }
}

export function warrantPlan(job, seed, tier, version = FIGHTER_DRAW_VERSION, originalV3 = false) {
    const key = seed + ':formation:' + job.id;
    const nest = job.nest || job.kind === 'nest';
    const slots = [], groups = [];
    function add(code, scout = false) {
        const index = slots.length, fitSeed = key + ':' + index;
        let hullId = job.hullId, pilot = job.pilot;
        if (code === 'E') {
            // Use the ordinary escort distribution at posting, independent of
            // later frontier shifts, arrival time and other traffic spawns.
            const region = postedRegion(job.postedDanger);
            const rng = seededRandom(fitSeed + ':pilot');
            pilot = rollPilot(rng, 0, 'pirates', {tier:careerPilotTier(region,rng)});
            hullId = careerCombatHull('pirates','escort',region,rng,undefined,version);
        } else if (index) {
            const heavy = code === 'R' || code === 'D';
            hullId = version >= 5 ? pirateFighter(tier,heavy,seededRandom(fitSeed + ':hull')())
                : heavy ? 'demon' : 'scrapper';
            pilot = rollPilot(seededRandom(fitSeed + ':pilot'), 0, 'pirates', {tier:code === 'N' || code === 'D' ? 'novice' : code === 'A' ? 'ace' : 'veteran'});
        }
        if ((version >= 4 || version === 3 && !originalV3) && index) pilot.temperament = index % groupSize(tier) === 1 ? 'aggressive' : 'steady';
        const {tier: grade, temperament} = pilot;
        slots.push(Object.freeze({hullId, grade, temperament, fitSeed, scout}));
        return index;
    }
    add('M');
    let template;
    if (version >= 4) {
        template = nest ? 'nest' : job.kind === 'raid' ? 'raid' : job.factionPatrol ? 'patrol'
            : job.template ?? bountyTemplate(seed, job.id, tier);
        for (const ranks of flights(template, tier, job, key)) {
            const scout = !nest && !ranks.includes('M');
            groups.push(Array.from(ranks, code => code === 'M' ? 0 : add(code, scout)));
        }
    } else if (version === 3 && originalV3) {
        // Recreate pre-tuning posts exactly. Damaged slots must keep their
        // original hull, temperament, equipment seed and defeat mask.
        const size = groupSize(tier);
        const guard = () => add(tier === 1 ? 'N' : tier === 2 ? (slots.length % 2 ? 'N' : 'V')
            : (slots.length % 2 ? 'V' : 'R'));
        for (let wave = 0; wave < groupCount(tier) - 1; wave++) {
            const ranks = tier === 1 ? 'NN' : wave ? 'NVV' : 'NNV';
            groups.push(nest ? Array.from({length:size}, guard) : Array.from(ranks, rank => add(rank, true)));
        }
        groups.push([0, ...Array.from({length:size-1}, () => nest ? guard() : add(tier === 1 ? 'E' : 'V'))]);
    } else if (version === 3) {
        // Pin the mark exactly as posted. Its wing supplies the other hull.
        // Scouts retain their fee and loot flags regardless of flight grade.
        const patrol = nest || job.factionPatrol;
        const port = job.kind === 'raid';
        for (let wave = 0; wave < groupCount(tier) - 1; wave++) {
            const ranks = tier === 1 ? (port ? 'VV' : patrol ? 'VN' : 'NN')
                : wave ? 'VAV' : tier === 3 ? 'NVV' : 'NNV';
            groups.push(Array.from(ranks, rank => add(rank, !nest)));
        }
        const heavy = job.hullId === 'scrapper';
        const ranks = tier === 1 ? [heavy ? 'D' : port ? 'A' : 'V']
            : [heavy ? 'R' : 'V', 'A'];
        groups.push([0, ...ranks.map(rank => add(rank))]);
    } else if (nest) {
        const ranks = ['N','V','R'];
        for (let i = 1; i <= job.escortCount; i++) {
            const rank = tier === 1 ? 0 : tier - 2 + (i - 1) % 2;
            const last = i === job.escortCount;
            const guard = add(ranks[Math.min(2, rank + Number(last && job.pilot.tier === 'ace'))]);
            if (last) groups.push([guard, 0]);
            else if (i % 2) groups.push([guard]);
            else groups.at(-1).push(guard);
        }
    } else {
        const quick = !job.membersOnly && !job.fieldEntrance && seededRandom(key + ':quick')() < .25;
        const scouts = job.factionPatrol ? patrol[tier-1] : quick ? bounty[0] : bounty[tier-1];
        // Version one must replay its exact slot seeds and masks on load.
        if (version === 2) {
            const opening = tier === 1 ? 'N' : tier === 3 && !scouts[job.pilot.tier].length ? 'NNV' : 'NN';
            groups.push(Array.from(opening, rank => add(rank, true)));
        }
        for (const ranks of scouts[job.pilot.tier]) {
            const flight = version === 1 ? ranks : ranks + 'N';
            groups.push(Array.from(flight, rank => add(rank, true)));
        }
        groups.push(job.escortCount ? [0, add(tier > 1 ? 'V' : 'E')] : [0]);
    }
    const extra = groups.length - 1;
    // Every added scout and arrival pays a guaranteed fee. Local hideouts and
    // lanes are short trips, so more of them fit into a career and they pay
    // the flat local fee (matched hunter careers, 0.8.2sm).
    const local = !nest && (job.hideout || job.laneFrom)
        && LOCATIONS[job.origin]?.systemId === LOCATIONS[job.targetZone]?.systemId;
    const rate = version === 1 ? (local ? 500 : [0,1000,1500,2500][tier])
        : version === 2 ? (local ? 300 : [0,700,1000,1500][tier])
        : local ? 225 : [0,500,750,1100][tier];
    const premium = rate * (extra + slots.filter(slot => slot.scout).length);
    return Object.freeze({version, tier, ...(template ? {template} : {}), slots:Object.freeze(slots), groups:Object.freeze(groups.map(Object.freeze)),
        companions:slots.length - 1, premium, extension:nest ? 0 : 30 * extra});
}

export const closeEscorts = plan => plan.slots.filter(slot => !slot.scout).length - 1;

export function warrantRisk({plan, hullId, pilot}) {
    // The board rates the region and mark without revealing the roster.
    if (plan.version >= 3) return hullId === 'lancer' ? 3 : Math.max(plan.tier, pilot.tier === 'ace' ? 2 : 1);
    if (hullId === 'lancer' || plan.companions >= 3 || plan.groups.length >= 3) return 3;
    if (pilot.tier === 'ace' || plan.companions >= 2 || plan.groups.length >= 2) return 2;
    return Number(pilot.tier === 'veteran' || hullId === 'demon' || plan.companions === 1);
}

const vector = (a, size = 3) => Array.isArray(a) && a.length === size && a.every(Number.isFinite);
const timer = n => Number.isFinite(n) && n >= 0;
export function validSurvivor(ship, slot) {
    return vector(ship.position) && vector(ship.velocity) && vector(ship.rotation, 4)
        && ship.lootKey === 'loot-' + slot.fitSeed && timer(ship.bountyValue)
        && (!ship.surrendered || ship.fleeing === true || ship.poweredDown === true)
        && timer(ship.hull) && ship.hull > 0 && timer(ship.energy) && timer(ship.shield)
        && Array.isArray(ship.rounds) && ship.rounds.length <= 4 && ship.rounds.every(timer)
        && Array.isArray(ship.fireAt) && ship.fireAt.length <= 8 && ship.fireAt.every(timer)
        && Array.isArray(ship.items) && ship.items.length > 0 && ship.items.length <= 20 && ship.items.every(entry =>
            entry?.item && entry.item.id === ship.lootKey+'-'+entry.key+'-'+entry.index
            && typeof entry.item.baseId === 'string' && Array.isArray(entry.item.affixes)
            && entry.item.affixes.length <= 8 && (!entry.item.rolls || Array.isArray(entry.item.rolls) && entry.item.rolls.every(Number.isFinite)));
}

// Old offers have no versioned plan. Never manufacture a fresh roster for a
// damaged checkpoint. Invalid jobs are removed without awarding a completion.
export function validPirateHull(id,version,tier) {
    if (['scrapper','demon','lancer'].includes(id)) return true;
    if (version < 5 || version == null) return false;
    return ['jackal','maul'].includes(id) || ['reaver','longshot'].includes(id) && tier === 3;
}

export function restoreWarrant(job, seed, now) {
    if (!job.plan) return !job.battle;
    const {tier, version} = job.plan;
    const nest = job.nest || job.kind === 'nest';
    if (![1,2,3,4,5].includes(version) || ![1,2,3].includes(tier) || typeof job.id !== 'string'
        || !['bounty','nest'].includes(job.kind) || !Object.hasOwn(TEMPERAMENTS, job.pilot?.temperament)
        || !validPirateHull(job.hullId,version,tier)
        || !['novice','veteran','ace'].includes(job.pilot?.tier)
        || !Number.isInteger(job.escortCount) || job.escortCount < 0
        || version <= 2 && job.escortCount > (nest ? 5 : 1)
        || version === 3 && job.escortCount !== postedEscorts(tier, nest)) return false;
    if (tier === 1 && job.escortCount && !job.nest && job.kind !== 'nest'
        && (!Number.isFinite(job.postedDanger) || !postedRegion(job.postedDanger))) return false;
    if (version >= 4 && job.template != null && !Object.hasOwn(bountyWeights(tier), job.template)) return false;
    let plan = warrantPlan(job, seed, tier, version);
    if (version >= 4 && (plan.template !== job.plan.template || job.escortCount !== closeEscorts(plan))) return false;
    if (JSON.stringify(plan.groups) !== JSON.stringify(job.plan.groups)) return false;
    const posted = JSON.stringify(job.plan.slots);
    if (version === 3 && JSON.stringify(plan.slots) !== posted) plan = warrantPlan(job, seed, tier, version, true);
    if (JSON.stringify(plan.slots) !== posted) return false;
    job.plan = plan;
    return validBattle(job,now);
}

export function validBattle(job,now) {
    const {plan}=job, {version}=plan;
    const b = job.battle;
    if (!b) return job.kind !== 'nest' || job.defeated === 0;
    if (job.nest || b.id !== job.id || b.site !== (job.zone ?? job.targetZone) || !vector(b.origin)
        || !Number.isInteger(b.index) || b.index < 1 || b.index > plan.groups.length
        || b.lastClear && !vector(b.lastClear) || typeof b.participated !== 'boolean'
        || !timer(b.arrivedAt) || b.arrivedAt > now
        || b.suspendedAt != null && (!timer(b.suspendedAt) || b.suspendedAt > now)
        || b.soloSince != null && (!timer(b.soloSince) || b.soloSince > now)
        || b.outsideAt != null && !timer(b.outsideAt) || !Array.isArray(b.survivors)
        || b.survivors.length !== plan.slots.length) return false;
    const arrived = plan.groups.slice(0,b.index).flat().reduce((mask,i) => mask | 1 << i, 0);
    if (![b.resolved,b.paid,b.loot].every(mask => Number.isInteger(mask) && (mask & arrived) === mask)
        || (b.paid & ~b.resolved) || (b.loot & ~b.resolved)) return false;
    if (b.resolved === (1 << plan.slots.length)-1 || b.survivors.filter(ship => ship && !ship.surrendered).length > (version === 1 ? 3 : 4)) return false;
    for (const [i, ship] of b.survivors.entries()) {
        const bit = 1 << i;
        if (!ship) {
            if ((arrived & bit) && !(b.resolved & bit)) return false;
            continue;
        }
        if (!(arrived & bit) || (b.loot & bit) || !validSurvivor(ship,plan.slots[i])) return false;
        const finalSurrender = i !== 0 || job.factionPatrol || job.kind === 'nest';
        if (Boolean(b.resolved & bit) !== Boolean(finalSurrender && ship.surrendered)) return false;
    }
    const w = b.warning;
    return !w || b.index < plan.groups.length && timer(w.at) && w.at <= now+5.001 && vector(w.point)
        && (w.covered === undefined || typeof w.covered === 'boolean')
        && Array.isArray(w.points) && w.points.length === plan.groups[b.index].length && w.points.every(p => vector(p));
}
