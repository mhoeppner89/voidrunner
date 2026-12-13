// Slot zero is always the posted pilot. Other slots are numbered in arrival
// order so gate bands share the frontier's existing defeat mask.
import {seededRandom} from './random.js';
import {rollPilot} from './pilots.js';

const patrol = [
    {novice: [], veteran: ['N'], ace: ['V']},
    {novice: ['N'], veteran: ['NN'], ace: ['NV']},
    {novice: ['V'], veteran: ['NV'], ace: ['NV','R']},
];
const bounty = [
    {novice: [], veteran: [], ace: []},
    {novice: [], veteran: ['N'], ace: ['NN']},
    {novice: [], veteran: ['NV'], ace: ['NV','R']},
];

export function warrantPlan(job, seed, tier) {
    const key = seed + ':formation:' + job.id;
    const nest = job.nest || job.kind === 'nest';
    const slots = [], groups = [];
    function add(code, scout = false) {
        const index = slots.length, fitSeed = key + ':' + index;
        const hullId = index ? code === 'R' ? 'demon' : 'scrapper' : job.hullId;
        const {tier: grade, temperament} = index
            ? rollPilot(seededRandom(fitSeed + ':pilot'), 0, 'pirates', {tier:code === 'N' ? 'novice' : 'veteran'})
            : job.pilot;
        slots.push(Object.freeze({hullId, grade, temperament, fitSeed, scout}));
        return index;
    }
    add('M');
    if (nest) {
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
        for (const ranks of scouts[job.pilot.tier]) groups.push(Array.from(ranks, rank => add(rank, true)));
        groups.push(job.escortCount ? [0, add(tier === 1 ? 'N' : 'V')] : [0]);
    }
    const extra = groups.length - 1;
    const premium = [0,1000,2500,5000][tier] * (extra + slots.filter(slot => slot.scout).length);
    return Object.freeze({version:1, tier, slots:Object.freeze(slots), groups:Object.freeze(groups.map(Object.freeze)),
        companions:slots.length - 1, premium, extension:nest ? 0 : 30 * extra});
}

export function warrantRisk({plan, hullId, pilot}) {
    if (hullId === 'lancer' || plan.companions >= 3 || plan.groups.length >= 3) return 3;
    if (pilot.tier === 'ace' || plan.companions >= 2 || plan.groups.length >= 2) return 2;
    return Number(pilot.tier === 'veteran' || hullId === 'demon' || plan.companions === 1);
}
