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
    ...Object.fromEntries(Array.from(salvage, ([key, item]) =>
        [key, { name: item.name, price: item.salePrice, rarity: 'uncommon' }])),
});

// Owned counts include the deployed copy. A factory gun never enters inventory.
const factoryGear = () => ({ guns: null, utility: null });
export function createDriftHangar() {
    return { credits: 300, shipId: INSURED, gear: factoryGear(), hulls: [INSURED],
        items: {}, cargo: {}, settled: [], pending: null };
}

export function driftLoadout(h) {
    return { shipId: h.shipId, gear: { ...h.gear } };
}

export function driftShop(h) {
    return {
        hulls: hullIds.map(id => ({
            id, name: SHIPS[id].name, price: hullPrices[id], insured: id === INSURED,
            owned: h.hulls.includes(id), equipped: h.shipId === id,
            affordable: h.hulls.includes(id) || h.credits >= hullPrices[id],
        })),
        equipment: equipment.map(item => {
            const count = h.items[item.id] ?? 0;
            return { ...item, count, owned: count > 0, stock: item.id === stockGun[h.shipId],
                equipped: h.gear[item.slot] === item.id, affordable: count > 0 || h.credits >= item.price };
        }),
        cargo: Object.entries(h.cargo).map(([id, count]) => ({ id, count, ...DRIFT_CARGO[id] })),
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
        if (h.credits < price) return h;
        const gear = { ...h.gear };
        if (gear.guns === stockGun[id]) gear.guns = null;
        return { ...h, shipId: id, gear, credits: h.credits - price, hulls: owned ? h.hulls : [...h.hulls, id] };
    }
    if (type === 'equipment' && id === null && Object.hasOwn(STARTER_GEAR, slot) && h.gear[slot])
        return { ...h, gear: { ...h.gear, [slot]: null } };

    const item = equipment.find(entry => entry.id === id);
    if (type === 'equipment' && item && (slot === undefined || slot === item.slot)) {
        if (id === stockGun[h.shipId] || h.gear[item.slot] === id) return h;
        const price = h.items[id] ? 0 : item.price;
        if (h.credits < price) return h;
        return { ...h, credits: h.credits - price, gear: { ...h.gear, [item.slot]: id },
            items: price ? { ...h.items, [id]: 1 } : h.items };
    }
    if (type === 'sellEquipment' && item && (h.items[id] ?? 0) > Number(h.gear[item.slot] === id)) {
        const items = { ...h.items };
        removeOne(items, id);
        return { ...h, credits: h.credits + item.salePrice, items };
    }
    if (type === 'sell' || type === 'sellAll') {
        const cargo = { ...h.cargo };
        let credits = h.credits;
        for (const [key, count] of Object.entries(cargo)) {
            if (type === 'sell' && key !== id) continue;
            credits += count * DRIFT_CARGO[key].price;
            delete cargo[key];
        }
        if (credits !== h.credits) return { ...h, credits, cargo };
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

export function settleDrift(h, { runId, playerId, extracted, cargo = [] }) {
    if (!h.pending || h.pending.runId !== runId || h.pending.playerId !== playerId
        || typeof extracted !== 'boolean' || !Array.isArray(cargo)) return h;
    const items = { ...h.items };
    const next = { ...h, items, pending: null, settled: [...h.settled, receiptKey(h.pending)] };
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
    }
    return next;
}

export function abandonDrift(h) {
    return h.pending ? settleDrift(h, { ...h.pending, extracted: false }) : h;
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
