// Slot zero is always the posted pilot. Other slots are numbered in arrival
// order so gate bands share the frontier's existing defeat mask.
import {LOCATIONS} from './data.js';
import {seededRandom} from './random.js';
import {rollPilot, TEMPERAMENTS} from './pilots.js';
import {careerCombatHull, careerPilotTier, postedRegion} from './careerDanger.js';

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

export function warrantPlan(job, seed, tier, version = 3, originalV3 = false) {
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
            hullId = careerCombatHull('pirates','escort',region,rng);
        } else if (index) {
            hullId = code === 'R' || code === 'M1' ? 'demon' : 'scrapper';
            pilot = rollPilot(seededRandom(fitSeed + ':pilot'), 0, 'pirates', {tier:code === 'N' || code === 'M1' ? 'novice' : code === 'A' ? 'ace' : 'veteran'});
        }
        if (version === 3 && !originalV3 && index) pilot.temperament = index % groupSize(tier) === 1 ? 'aggressive' : 'steady';
        const {tier: grade, temperament} = pilot;
        slots.push(Object.freeze({hullId, grade, temperament, fitSeed, scout}));
        return index;
    }
    add('M');
    if (version === 3 && originalV3) {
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
        const ranks = tier === 1 ? [heavy ? 'M1' : port ? 'A' : 'V']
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
    return Object.freeze({version, tier, slots:Object.freeze(slots), groups:Object.freeze(groups.map(Object.freeze)),
        companions:slots.length - 1, premium, extension:nest ? 0 : 30 * extra});
}

export function warrantRisk({plan, hullId, pilot}) {
    // With full groups even a tier I job has three companions. Keep the
    // board's danger labels useful without revealing the roster.
    if (plan.version === 3) return hullId === 'lancer' ? 3 : Math.max(plan.tier, pilot.tier === 'ace' ? 2 : 1);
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
export function restoreWarrant(job, seed, now) {
    if (!job.plan) return !job.battle;
    const {tier, version} = job.plan;
    const nest = job.nest || job.kind === 'nest';
    if (![1,2,3].includes(version) || ![1,2,3].includes(tier) || typeof job.id !== 'string'
        || !['bounty','nest'].includes(job.kind) || !Object.hasOwn(TEMPERAMENTS, job.pilot?.temperament)
        || !['scrapper','demon','lancer'].includes(job.hullId)
        || !['novice','veteran','ace'].includes(job.pilot?.tier)
        || !Number.isInteger(job.escortCount) || job.escortCount < 0 || (version === 3 ? job.escortCount !== postedEscorts(tier, nest) : job.escortCount > (nest ? 5 : 1))) return false;
    if (tier === 1 && job.escortCount && !job.nest && job.kind !== 'nest'
        && (!Number.isFinite(job.postedDanger) || !postedRegion(job.postedDanger))) return false;
    let plan = warrantPlan(job, seed, tier, version);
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
