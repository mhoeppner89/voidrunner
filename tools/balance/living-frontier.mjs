// Three flight hours on the public gate network. Every three minutes the
// pilot takes one link, with a 65% chance of one pirate kill before leaving.
// Sample all systems once per second, including those outside the pilot's sector.
import {advanceFrontier, pirateKilled} from '../../src/game/frontier.js';
import {liveRegion, careerEquipmentTier, careerLootTier} from '../../src/game/careerDanger.js';
import {SYSTEM_IDS, SYSTEMS, directlyConnectedSystems} from '../../src/game/galaxy.js';
import {seededRandom, pick} from '../../src/game/random.js';

const seed = 4242, rng = seededRandom(seed);
const world = {time:0, seed}, player = {systemId:'helios-verge'}, save = {world, player, activeMissions:[]};
const sectors = {}, tracks = {raw:{}, loot:{}};
let kills = 0;
function track(kind, id, tier) {
    const history = tracks[kind][id] ??= {tier, last:-Infinity, flips:0};
    if (history.tier === tier) return;
    if (world.time - history.last <= 300) history.flips++;
    history.last = world.time;
    history.tier = tier;
}
for (; world.time < 10800; world.time++) {
    advanceFrontier(save);
    if (world.time && world.time % 180 === 0)
        player.systemId = pick(rng, directlyConnectedSystems(player.systemId));
    if (world.time % 180 === 120 && rng() < .65) {
        pirateKilled(save, pick(rng, ['novice','veteran','ace']));
        kills++;
    }
    for (const id of SYSTEM_IDS) {
        const sample = sectors[SYSTEMS[id].sectorId] ??= {min:1, max:0, total:0, count:0};
        const region = liveRegion(world, id);
        sample.min = Math.min(sample.min, region.danger);
        sample.max = Math.max(sample.max, region.danger);
        sample.total += region.danger;
        sample.count++;
        track('raw', id, careerEquipmentTier(region));
        track('loot', id, careerLootTier(region));
    }
}
console.table(Object.fromEntries(Object.entries(sectors).map(([id, s]) =>
    [id, {min:s.min, mean:+(s.total / s.count).toFixed(4), max:s.max}])));
console.log({seed, kills});
for (const [kind, history] of Object.entries(tracks))
    console.log(kind, 'tier reversals within 300 s', Object.entries(history).filter(([, h]) => h.flips));
