import { SHIPS } from '../data.js';
import { BASE_OUTFIT_ITEMS } from '../outfitting.js';
import { STARTER_GEAR, stockMultiplayerFit } from './matchShop.js';
import { MULTIPLAYER_STARTER_IDS } from './pilotFitting.js';

const STORAGE_KEY = 'voidrunner.drift.hangar.v1';
const INSURED = 'wayfarer';
const hullPrices = { wayfarer: 0, scrapper: 900, speedster: 1000 };
const hullIds = MULTIPLAYER_STARTER_IDS.filter(id => Object.hasOwn(hullPrices, id));
const stockGun = Object.fromEntries(hullIds.map(id => [id, stockMultiplayerFit(id).loadouts[id].guns[0]]));
const prices = {
    'beam-emitter': 300, 'pulse-cannon': 200, ripper: 500,
    'capacitor-bank': 600, 'recovery-shield': 800, 'thrusters-mk2': 900,
};
// Recovered components needed on top of the credits. The factory guns and the
// first alternatives stay credit-only, so a lost fit never locks a pilot out.
const recipes = {
    scrapper: { circuits: 2, core: 1 }, speedster: { circuits: 2, cipher: 1 },
    ripper: { cells: 1, circuits: 1 }, 'capacitor-bank': { cells: 2 },
    'recovery-shield': { cells: 1, core: 1 }, 'thrusters-mk2': { circuits: 2 },
};
const equipment = Object.entries(STARTER_GEAR).flatMap(([slot, ids]) => ids.map(id => ({
    id, slot, name: BASE_OUTFIT_ITEMS[id].name, price: prices[id], salePrice: Math.floor(prices[id] / 2),
})));
const salvage = new Map(equipment.map(item => [`${item.slot === 'guns' ? 'gun' : 'utility'}:${item.id}`, item]));

export function driftGearDrops(actor) {
    const fit = actor.outfitting.loadouts[actor.shipId];
    const items = [];
    for (const [key, {id, slot}] of salvage) {
        if (fit[slot][0] === id && id !== stockGun[actor.shipId]) items.push(key);
    }
    return items;
}

export const DRIFT_CARGO = Object.freeze({
    cells: { name: 'Power Cells', price: 120, rarity: 'common' },
    circuits: { name: 'Avionics', price: 240, rarity: 'common' },
    core: { name: 'Reactor Core', price: 450, rarity: 'uncommon' },
    cipher: { name: 'Cipher Key', price: 700, rarity: 'rare' },
    blackbox: { name: 'Black Box', price: 1000, rarity: 'rare' },
    bullion: { name: 'Platinum Ingots', price: 1050, rarity: 'rare' },
    prototype: { name: 'Prototype Array', price: 1450, rarity: 'epic' },
    ...Object.fromEntries(Array.from(salvage, ([key, item]) =>
        [key, { name: item.name, price: item.salePrice, rarity: 'uncommon' }])),
});

// One dedicated slot. A tool is spent when used and lost with the ship.
export const DRIFT_TOOLS = Object.freeze({
    decoy: { name: 'Decoy', price: 150 },
    repair: { name: 'Field Repair', price: 200 },
    array: { name: 'Silent Sweep', part: 'prototype' },
});

// Places a pilot has charted. They survive the ship.
export const DRIFT_INTEL = Object.freeze({
    carrier: { name: 'Carrier', group: 'wreck' },
    battleship: { name: 'Battleship', group: 'wreck' },
    east: { name: 'East wreck', group: 'wreck' },
    west: { name: 'West wreck', group: 'wreck' },
    northwest: { name: 'Northwest frigates', group: 'pocket' },
    northeast: { name: 'Northeast frigates', group: 'pocket' },
    southwest: { name: 'Southwest frigates', group: 'pocket' },
    southeast: { name: 'Southeast frigates', group: 'pocket' },
    D: { name: 'Emergency exit D', group: 'exit' },
    E: { name: 'Emergency exit E', group: 'exit' },
    band: { name: 'Rescue frequencies', group: 'file' },
    lock: { name: 'Carrier schematics', group: 'file' },
    iff: { name: 'Sentry codes', group: 'file' },
});

// Earned by flying out Black Boxes. No dealer carries it and selling a box
// does not undo the count.
export const DRIFT_PAINT = Object.freeze({
    id: 'recorder', name: 'Flight Recorder', boxes: 3,
    design: Object.freeze({ pattern: 'panels', colors: Object.freeze(['#b8400a', '#14181f', '#efe6d2']) }),
});

// Owned counts include the deployed copy. A factory gun never enters inventory.
const factoryGear = () => ({ guns: null, utility: null });
export function createDriftHangar() {
    return { credits: 300, shipId: INSURED, gear: factoryGear(), hulls: [INSURED],
        items: {}, cargo: {}, tools: {}, tool: null, intel: [], boxes: 0, paint: null,
        settled: [], pending: null };
}

export function driftLoadout(h) {
    return { shipId: h.shipId, gear: { ...h.gear }, tool: h.tool, intel: [...h.intel], paint: h.paint };
}

const partsFor = (h, id) => Object.entries(recipes[id] ?? {}).map(([part, need]) =>
    ({ id: part, name: DRIFT_CARGO[part].name, need, have: h.cargo[part] ?? 0 }));
const canBuild = (h, id, price) => h.credits >= price && partsFor(h, id).every(part => part.have >= part.need);
function spendParts(cargo, id) {
    const left = { ...cargo };
    for (const [part, need] of Object.entries(recipes[id] ?? {}))
        if (!(left[part] -= need)) delete left[part];
    return left;
}

// Clearing out the hold keeps enough of each component for the most demanding
// build the pilot does not own yet.
const missingBuilds = h => [
    ...hullIds.filter(id => !h.hulls.includes(id)).map(id => ({ id, name: SHIPS[id].name })),
    ...equipment.filter(item => !h.items[item.id]),
].filter(({ id }) => recipes[id]);
function cargoRows(h) {
    const builds = missingBuilds(h);
    return Object.entries(h.cargo).map(([id, count]) => {
        const uses = builds.filter(build => recipes[build.id][id]);
        const kept = Math.min(count, Math.max(id==='prototype' && !h.tools.array?1:0, ...uses.map(build => recipes[build.id][id])));
        if(id==='prototype')uses.push(DRIFT_TOOLS.array);
        return { id, count, ...DRIFT_CARGO[id], kept, spare: count - kept, uses: uses.map(build => build.name) };
    });
}

export function driftShop(h) {
    return {
        hulls: hullIds.map(id => ({
            id, name: SHIPS[id].name, price: hullPrices[id], insured: id === INSURED,
            owned: h.hulls.includes(id), equipped: h.shipId === id,
            parts: partsFor(h, id),
            affordable: h.hulls.includes(id) || canBuild(h, id, hullPrices[id]),
        })),
        equipment: equipment.map(item => {
            const count = h.items[item.id] ?? 0;
            return { ...item, count, owned: count > 0, stock: item.id === stockGun[h.shipId],
                equipped: h.gear[item.slot] === item.id, parts: partsFor(h, item.id),
                affordable: count > 0 || canBuild(h, item.id, item.price) };
        }),
        tools: Object.entries(DRIFT_TOOLS).map(([id, { name, price, part }]) => {
            const count = h.tools[id] ?? 0;
            return { id, name, price, part, count, owned: count > 0, equipped: h.tool === id,
                affordable: count > 0 || (part ? h.cargo[part]>0 : h.credits >= price) };
        }),
        cargo: cargoRows(h),
        paint: { ...DRIFT_PAINT, have: Math.min(h.boxes, DRIFT_PAINT.boxes),
            unlocked: h.boxes >= DRIFT_PAINT.boxes, equipped: h.paint === DRIFT_PAINT.id },
        intel: Object.entries(DRIFT_INTEL).map(([id, place]) => ({ id, ...place, known: h.intel.includes(id) })),
    };
}

function removeOne(counts, id) {
    if (--counts[id] === 0) delete counts[id];
}

export function driftTrade(h, { type, id, slot }) {
    if (h.pending) return h;
    if (type === 'hull') {
        if (!hullIds.includes(id) || h.shipId === id) return h;
        const owned = h.hulls.includes(id);
        const price = owned ? 0 : hullPrices[id];
        if (!owned && !canBuild(h, id, price)) return h;
        const gear = { ...h.gear };
        if (gear.guns === stockGun[id]) gear.guns = null;
        return { ...h, shipId: id, gear, credits: h.credits - price, hulls: owned ? h.hulls : [...h.hulls, id],
            cargo: owned ? h.cargo : spendParts(h.cargo, id) };
    }
    if (type === 'tool') {
        if (id === null) return h.tool ? { ...h, tool: null } : h;
        if (!Object.hasOwn(DRIFT_TOOLS, id) || h.tool === id) return h;
        if (h.tools[id]) return { ...h, tool: id };
        const { price,part } = DRIFT_TOOLS[id];
        if(part){
            if(!h.cargo[part])return h;
            const cargo={...h.cargo};
            removeOne(cargo,part);
            return {...h, tool:id, tools:{...h.tools,[id]:1}, cargo};
        }
        if (h.credits < price) return h;
        return { ...h, credits: h.credits - price, tool: id, tools: { ...h.tools, [id]: 1 } };
    }
    if (type === 'paint') {
        if (id !== null && (id !== DRIFT_PAINT.id || h.boxes < DRIFT_PAINT.boxes) || h.paint === id) return h;
        return { ...h, paint: id };
    }
    if (type === 'equipment' && id === null && Object.hasOwn(STARTER_GEAR, slot) && h.gear[slot])
        return { ...h, gear: { ...h.gear, [slot]: null } };

    const item = equipment.find(entry => entry.id === id);
    if (type === 'equipment' && item && (slot === undefined || slot === item.slot)) {
        if (id === stockGun[h.shipId] || h.gear[item.slot] === id) return h;
        const gear = { ...h.gear, [item.slot]: id };
        if (h.items[id]) return { ...h, gear };
        if (!canBuild(h, id, item.price)) return h;
        return { ...h, credits: h.credits - item.price, gear,
            items: { ...h.items, [id]: 1 }, cargo: spendParts(h.cargo, id) };
    }
    if (type === 'sellEquipment' && item && (h.items[id] ?? 0) > Number(h.gear[item.slot] === id)) {
        const items = { ...h.items };
        removeOne(items, id);
        return { ...h, credits: h.credits + item.salePrice, items };
    }
    if (type === 'sell' && Object.hasOwn(h.cargo, id)) {
        const cargo = { ...h.cargo };
        removeOne(cargo, id);
        return { ...h, credits: h.credits + DRIFT_CARGO[id].price, cargo };
    }
    if (type === 'sellSpares') {
        const rows = cargoRows(h);
        const earned = rows.reduce((sum, row) => sum + row.spare * row.price, 0);
        if (earned) return { ...h, credits: h.credits + earned,
            cargo: Object.fromEntries(rows.filter(row => row.kept).map(row => [row.id, row.kept])) };
    }
    return h;
}

const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 256;
const receiptKey = ({ runId, playerId }) => JSON.stringify([runId, playerId]);

// Call only on live deployment. While pending the loadout is frozen, so a replay
// or stale result can never pay again or destroy a subsequent ship.
export function launchDrift(h, { runId, playerId }) {
    const pending = { runId, playerId };
    if (h.pending || !validId(runId) || !validId(playerId) || h.settled.includes(receiptKey(pending))) return h;
    return { ...h, pending };
}

const readIntel = (...lists) => Object.keys(DRIFT_INTEL).filter(id => lists.some(list => Array.isArray(list) && list.includes(id)));

export function settleDrift(h, { runId, playerId, extracted, cargo = [], toolUsed = false, intel = [] }) {
    if (!h.pending || h.pending.runId !== runId || h.pending.playerId !== playerId
        || typeof extracted !== 'boolean' || !Array.isArray(cargo)) return h;
    const items = { ...h.items };
    const next = { ...h, items, intel: readIntel(h.intel, intel), pending: null,
        settled: [...h.settled, receiptKey(h.pending)] };
    if (h.tool && (toolUsed === true || !extracted)) {
        next.tools = { ...h.tools };
        removeOne(next.tools, h.tool);
        next.tool = null;
    }
    if (!extracted) {
        for (const id of Object.values(h.gear)) if (id) removeOne(items, id);
        next.hulls = h.hulls.filter(id => id !== h.shipId || id === INSURED);
        next.shipId = INSURED;
        next.gear = factoryGear();
        return next;
    }
    next.cargo = { ...h.cargo };
    for (const id of cargo) {
        if (typeof id !== 'string' || !Object.hasOwn(DRIFT_CARGO, id)) continue;
        const item = salvage.get(id);
        const stock = item ? items : next.cargo;
        const key = item ? item.id : id;
        stock[key] = (stock[key] ?? 0) + 1;
        if (id === 'blackbox') next.boxes++;
    }
    return next;
}

// Intel is optional here. A reload has only the last saved chart.
export function abandonDrift(h, { intel } = {}) {
    return h.pending ? settleDrift(h, { ...h.pending, extracted: false, intel }) : h;
}

function readCounts(data, ids) {
    const result = {};
    for (const id of ids) {
        const count = data?.[id];
        if (Number.isSafeInteger(count) && count > 0) result[id] = count;
    }
    return result;
}

export function loadDriftHangar(storage) {
    const h = createDriftHangar();
    let data;
    try {
        data = JSON.parse((storage ?? globalThis.localStorage).getItem(STORAGE_KEY));
    } catch { return h; }
    if (!data || !Number.isSafeInteger(data.credits) || data.credits < 0) return h;
    h.credits = data.credits;
    h.hulls = hullIds.filter(id => id === INSURED || (Array.isArray(data.hulls) && data.hulls.includes(id)));
    if (h.hulls.includes(data.shipId)) h.shipId = data.shipId;
    h.items = readCounts(data.items, equipment.map(item => item.id));
    h.cargo = readCounts(data.cargo, Object.keys(DRIFT_CARGO).filter(id => !salvage.has(id)));
    h.tools = readCounts(data.tools, Object.keys(DRIFT_TOOLS));
    if (typeof data.tool === 'string' && Object.hasOwn(h.tools, data.tool)) h.tool = data.tool;
    h.intel = readIntel(data.intel);
    // Saves from before the livery count the boxes still in the hangar.
    h.boxes = Number.isSafeInteger(data.boxes) && data.boxes >= 0 ? data.boxes : h.cargo.blackbox ?? 0;
    if (data.paint === DRIFT_PAINT.id && h.boxes >= DRIFT_PAINT.boxes) h.paint = DRIFT_PAINT.id;
    for (const { id, slot } of equipment) {
        if (data.gear?.[slot] === id && h.items[id] && id !== stockGun[h.shipId]) h.gear[slot] = id;
    }
    if (Array.isArray(data.settled)) h.settled = data.settled.filter(key => typeof key === 'string');
    return data.pending ? launchDrift(h, data.pending) : h;
}

export function saveDriftHangar(storage, h) {
    try {
        (storage ?? globalThis.localStorage).setItem(STORAGE_KEY, JSON.stringify(h));
        return true;
    } catch { return false; }
}
