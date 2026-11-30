import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, open } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { SHIPS } from '../../src/game/data.js';
import { shopEquipmentTiers } from '../../src/game/equipmentInventory.js';
import { BASE_OUTFIT_ITEMS, HULL_HARDPOINTS, createOutfittingState } from '../../src/game/outfitting.js';
import { PLAYER_FLYABLE_HULLS } from '../../src/game/shipPool.js';
import { duel, SECONDS, SEEDS, START_RANGE } from './veteran-duel-worker.mjs';

const SCHEMA = 1;
const hulls = PLAYER_FLYABLE_HULLS;
const tierHulls = ['wayfarer', 'speedster', 'demon', 'andromeda', 'blade', 'atlas'];
const systems = ['power', 'drive', 'defense', 'utility'];
const combatDrones = ['pdc-drone', 'repair-drone'];
const stock = Object.values(BASE_OUTFIT_ITEMS).filter(item => !item.lootOnly && (
    ['gun', 'launcher', 'turret', 'power', 'drive', 'defense'].includes(item.category)
    || ['fire-control', 'radar-mk2', ...combatDrones].includes(item.id)
)).map(item => ({
    ...item,
    tiers: combatDrones.includes(item.id) ? [1] : [1, 2, 3].filter(tier => item.availability.some(
        port => shopEquipmentTiers(port).includes(tier))),
}));
const itemAt = (id, tier) => tier === 1 ? id : `eq-duel-${id}-${tier}`;
const hullName = id => SHIPS[id].name;
const fitFields = ['guns', 'launchers', 'utility', 'turrets', 'drones'];
const kits = new Map();
const cases = [];

function kit(hull, label, options) {
    const fields = Object.fromEntries(fitFields.map(key => [key, options[key] ?? []]));
    const id = hull + '|' + fitFields.map(key => fields[key].map(value => value ?? '').join(',')).join('|');
    if (!kits.has(id)) kits.set(id, { id, hull, label, ...fields });
    return kits.get(id);
}
function add(panel, a, b, details = {}) {
    cases.push({ key: `${panel}:${cases.length + 1}`, panel, a: a.id, b: b.id, ...details });
}
function eachPair(values, run) {
    for (let i = 0; i < values.length; i++)
        for (let j = i + 1; j < values.length; j++)
            run(values[i], values[j]);
}
function supports(hull, category) {
    const mounts = HULL_HARDPOINTS[hull];
    return ({ launcher: mounts.launchers, gun: mounts.guns, turret: mounts.turrets, drone: mounts.droneBays })[category]?.length
        ?? mounts.utility.length;
}
function common(hull) {
    return kit(hull, `${hullName(hull)} shared fit`, { guns: ['pulse-cannon', 'pulse-cannon'], launchers: ['seeker-launcher'] });
}
function compareFit(hull, item, tier, alternate = false) {
    const label = `${hullName(hull)} · ${item.name} ${['', 'I', 'II', 'III'][tier] ?? 'empty'}`;
    const mounted = tier ? itemAt(item.id, tier) : undefined;
    const baseline = alternate ? { guns: ['pulse-cannon', 'beam-emitter'], launchers: ['seeker-launcher'] } : common(hull);
    if (item.category === 'gun')
        return kit(hull, label, { guns: ['pulse-cannon', mounted ?? 'pulse-cannon'] });
    if (item.category === 'launcher')
        return kit(hull, label, { guns: baseline.guns, launchers: mounted ? [mounted] : [] });
    if (item.category === 'turret')
        return kit(hull, label, { ...baseline, turrets: mounted ? [mounted] : [] });
    if (item.category === 'drone')
        return kit(hull, label, { ...baseline, drones: mounted ? [item.id === 'pdc-drone' ? 'pdc' : 'repair'] : [] });
    return kit(hull, label, { ...baseline, utility: mounted ? [mounted] : [] });
}

const factory = createOutfittingState(hulls).loadouts;
assert.ok(hulls.every(hull => factory[hull].guns.some(Boolean)), 'Factory duel kits must have a gun');
eachPair(hulls, (a, b) => {
    add('shared-hulls', common(a), common(b));
    add('factory-hulls', kit(a, `${hullName(a)} factory fit`, factory[a]), kit(b, `${hullName(b)} factory fit`, factory[b]));
});
for (const hull of hulls) add('mirror-control', common(hull), common(hull));
for (const item of stock) for (const tier of item.tiers) {
    const order = hulls.filter(hull => supports(hull, item.category) && (tier === 1 || tierHulls.includes(hull)));
    assert.ok(order.length, `Missing compatible hull for ${item.id} tier ${tier}`);
    if (item.id === 'pulse-cannon' && tier === 1) continue; // The Tier I gun control.
    for (const hull of order) add('equipment', compareFit(hull, item, tier), compareFit(hull, item, tier - 1),
        { item: item.id, family: item.category, tier, hull, context: 'pulse' });
}
for (const item of stock.filter(item => systems.includes(item.category))) for (const hull of tierHulls)
    add('equipment', compareFit(hull, item, 1, true), compareFit(hull, item, 0, true),
        { item: item.id, family: item.category, tier: 1, hull, context: 'beam' });

const hestia = 'wayfarer';
const guns = stock.filter(item => item.category === 'gun');
eachPair(guns, (a, b) => add('hestia-guns',
    kit(hestia, a.name, { guns: [a.id] }), kit(hestia, b.name, { guns: [b.id] }), { itemA: a.id, itemB: b.id }));
for (const category of ['launcher', 'turret', 'drive', 'power', 'defense', 'drone']) {
    for (const hull of [hestia, 'atlas']) {
        eachPair(stock.filter(item => item.category === category), (a, b) =>
            add('gear-head-to-head', compareFit(hull, a, 1), compareFit(hull, b, 1), { family: category, hull, itemA: a.id, itemB: b.id }));
    }
}
assert.ok(cases.every(row => row.panel === 'mirror-control' || row.a !== row.b), 'comparison must change at least one fitted item');

if (process.argv.includes('--smoke')) {
    const pair = cases.find(row => row.panel === 'hestia-guns' && [row.itemA, row.itemB].sort().join() === 'beam-emitter,ripper');
    const a = kits.get(pair.a), b = kits.get(pair.b);
    const first = SEEDS.flatMap(seed => [duel(a, b, seed, false), duel(a, b, seed, true)]);
    assert.deepEqual(first, SEEDS.flatMap(seed => [duel(a, b, seed, false), duel(a, b, seed, true)]));
    assert.ok(first.some(row => row.winner !== 'draw'));
    console.log('Reproducible 10-duel Hestia check', { a: a.label, b: b.label, first });
    process.exit(0);
}

const directory = process.env.VR_DUEL_OUT ?? 'output/duel-balance';
const plan = { schema: SCHEMA, seconds: SECONDS, startRange: START_RANGE, seeds: SEEDS, tierHulls,
    stock: stock.map(({id, name, category, tiers}) => ({id, name, category, tiers})), kits: [...kits.values()], cases };
await mkdir(directory, { recursive: true });
const file = join(directory, 'plan.json');
const rawPlan = JSON.stringify(plan, null, 2);
const oldPlan = await readFile(file, 'utf8').catch(error => { if (error.code !== 'ENOENT') throw error; });
if (oldPlan) assert.equal(oldPlan, rawPlan, 'The existing data directory belongs to a different experiment');
else await writeFile(file, rawPlan);
const logPath = join(directory, 'results.ndjson');
const previous = await readFile(logPath, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return '';
});
const done = new Set(previous.trim().split('\n').filter(Boolean).map(line => JSON.parse(line).key));
const todo = cases.filter(row => !done.has(row.key));
const log = await open(logPath, 'a');
const jobs = Math.min(todo.length, Math.max(1, Number(process.env.VR_DUEL_WORKERS) || Math.min(8, availableParallelism())));
const start = performance.now();
let next = 0, finished = 0, draws = 0, failed;
console.log(`${cases.length} scenarios × 10, ${done.size} scenarios already recorded, ${jobs} workers`);
async function worker() {
    const thread = new Worker(new URL('./veteran-duel-worker.mjs', import.meta.url));
    try {
        while (!failed && next < todo.length) {
            const row = todo[next++];
            const result = await new Promise((resolve, reject) => {
                thread.once('message', resolve);
                thread.once('error', reject);
                thread.postMessage({ key: row.key, a: kits.get(row.a), b: kits.get(row.b), seconds: SECONDS });
            });
            thread.removeAllListeners('error');
            if (result.error) throw new Error(result.error);
            assert.equal(result.key, row.key);
            assert.equal(result.results.length, 10);
            await log.appendFile(JSON.stringify({ key: row.key, results: result.results }) + '\n');
            finished++;
            draws += result.results.filter(duel => duel.winner === 'draw').length;
            if (finished % 20 === 0 || finished === todo.length) {
                const elapsed = (performance.now() - start) / 1000;
                console.log(`${done.size + finished}/${cases.length} scenarios · ${draws}/${finished * 10} draws in this batch · ${elapsed.toFixed(0)}s`);
            }
        }
    } catch (error) {
        failed = error;
        throw error;
    } finally {
        await thread.terminate();
    }
}
const settled = await Promise.allSettled(Array.from({ length: jobs }, worker));
await log.close();
for (const status of settled) if (status.status === 'rejected') throw status.reason;
assert.equal(done.size + finished, cases.length);
console.log(`Complete. Raw data in ${directory}`);
