import { SHIPS } from '../data.js';
import { combatFitScore } from '../combatFitScore.js';
import { equipmentBaseId, registerEquipmentDefinition, resolveEquipmentDefinition } from '../equipmentCatalog.js';
import {
    BASE_OUTFIT_ITEMS, createOutfittingState, HULL_HARDPOINTS, itemFitsMount,
    LOADOUT_KEYS, UNIQUE_OUTFIT_IDS, validateLoadout,
} from '../outfitting.js';

export const MULTIPLAYER_DEATH_CREDITS = 1000;
const HULL_BASE_PRICES = [0, 900, 2000, 4000];
const HULL_TIER_REFERENCE_SCORES = [0, 1250, 1800, 2250];
// Match credits and kill rewards have their own scale. These are the
// existing rounded match prices, independent of the career dealer.
const MATCH_PRICES = {
    'tracking-turret': [500, 800, 1300],
    'capacitor-bank': [600, 900, 1400],
    'sustained-reactor': [800, 1200, 1800],
    'recovery-shield': [800, 1300, 2000],
    'beam-emitter': [300, 500, 700],
    'pulse-cannon': [200, 200, 400],
    'gauss-cannon': [800, 1300, 2000],
    'pdc': [500, 700, 1100],
    'ripper': [500, 800, 1200],
    'ion-blaster': [800, 1300, 2000],
    'mortar': [1300, 2000, 3000],
    'seeker-launcher': [200, 400, 500],
    'swarm-launcher': [500, 800, 1200],
    'shield-seeker-launcher': [400, 600, 1000],
    'shield-swarm-launcher': [600, 900, 1400],
    'torpedo-launcher': [1200, 2000, 2900],
    'engine-mk2': [1100, 1700, 2500],
    'thrusters-mk2': [900, 1400, 2200],
    'shield-mk2': [1000, 1600, 2400],
    'armor-mk2': [800, 1300, 2000],
    'radar-mk2': [700, 1100, 1600],
    'flight-computer': [800, 1300, 1900],
    'fire-control': [700, 1100, 1700],
    'countermeasures': [800, 1200, 1800],
    'missile-magazine': [600, 900, 1400],
    'torpedo-magazine': [700, 1100, 1600],
    'vector-thrusters': [800, 1300, 1900],
};
const STARTER_COMBAT_SCORE = 1200;
const KILL_POINTS_SCALE = 2500;

const hulls = Object.values(SHIPS).filter(ship => !ship.npcOnly && Object.hasOwn(HULL_HARDPOINTS, ship.id));
const hullById = new Map(hulls.map(ship => [ship.id, ship]));
const shopItems = new Map();
const itemsByTier = [[], [], [], []];
for (const base of Object.values(BASE_OUTFIT_ITEMS)) {
    // Cargo, salvage and physical drone services have no role in a dogfight.
    if (base.lootOnly || base.category === 'drone' || base.requiredGuild || base.id === 'loot-collector' ||
        base.activeDevice || base.id==='prox-launcher') continue;
    for (const tier of [1, 2, 3]) {
        const id = tier === 1 ? base.id : `pvp-${base.id}-t${tier}`;
        const item = tier === 1 ? base : resolveEquipmentDefinition(base, {
            id, baseId: base.id, tier, rarity: 'common', affixes: [],
        });
        if (tier > 1) registerEquipmentDefinition(id, Object.freeze(item));
        const offer = Object.freeze({
            id, baseId: base.id, name: base.name, tier, category: base.category,
            price: MATCH_PRICES[base.id][tier - 1],
        });
        shopItems.set(id, offer);
        itemsByTier[tier].push(offer);
    }
}

export function stockMultiplayerFit(shipId) {
    const ship = hullById.get(shipId);
    const outfit = createOutfittingState([shipId]);
    if (ship.tier === 1) return outfit;

    const loadout = outfit.loadouts[shipId];
    for (const slot of LOADOUT_KEYS) {
        for (const [index, id] of loadout[slot].entries()) {
            const tieredId = `pvp-${id}-t${ship.tier}`;
            if (id && shopItems.has(tieredId)) loadout[slot][index] = tieredId;
        }
    }
    return outfit;
}

export const STARTER_GEAR = Object.freeze({
    guns: Object.freeze(['beam-emitter', 'pulse-cannon', 'ripper']),
    utility: Object.freeze(['capacitor-bank', 'recovery-shield', 'thrusters-mk2']),
});

export function starterMultiplayerFit(shipId, gear) {
    const outfit = stockMultiplayerFit(shipId);
    const loadout = outfit.loadouts[shipId];
    for (const [slot, choices] of Object.entries(STARTER_GEAR)) {
        const id = gear?.[slot];
        if (choices.includes(id) && itemFitsMount(id, HULL_HARDPOINTS[shipId][slot][0]))
            loadout[slot][0] = id;
    }
    return outfit;
}

function killPointsForScore(score) {
    return Math.min(135, Math.round(30 + 70 * 10 ** ((STARTER_COMBAT_SCORE - score) / KILL_POINTS_SCALE)));
}

// The host locks these points at launch, including delayed projectile credit.
export function multiplayerKillPoints(shipId, outfit, replacement = null) {
    return killPointsForScore(combatFitScore(shipId, outfit.loadouts[shipId], replacement, true));
}

const stockOffers = new Map(hulls.map(({ id, tier }) => {
    const { loadouts } = stockMultiplayerFit(id);
    const score = combatFitScore(id, loadouts[id], null, true);
    // Price the stock combat fit within its tier's budget. All Tier I
    // alternatives fit within the first death's payout.
    const price = HULL_BASE_PRICES[tier] + Math.round((score - HULL_TIER_REFERENCE_SCORES[tier]) * 0.6 / 100) * 100;
    return [id, { price, points: killPointsForScore(score) }];
}));
export const multiplayerScorePreview = pointsPerKill => ({ pointsPerKill, scoreMultiplier: pointsPerKill / 100 });

function equipmentOffer(pilot, item) {
    const spares = pilot.spareEquipment.get(item.id) ?? 0;
    return { spares, retailPrice: item.price, price: spares ? 0 : item.price };
}

export function multiplayerShopFor(pilot) {
    const { shipId, outfitting, credits, ownedFits } = pilot;
    const hull = hullById.get(shipId);
    const loadout = outfitting.loadouts[shipId];
    const hardpoints = HULL_HARDPOINTS[shipId];
    const equipment = [];
    for (const item of itemsByTier[hull.tier]) {
        const slots = [];
        for (const slot of LOADOUT_KEYS) {
            const uniqueInstalled = UNIQUE_OUTFIT_IDS.includes(item.baseId)
                && loadout[slot].some(id => equipmentBaseId(id) === item.baseId);
            if (uniqueInstalled) continue;
            for (const [index, mount] of hardpoints[slot].entries()) {
                const itemId = loadout[slot][index];
                if (itemId === item.id || !itemFitsMount(item, mount)) continue;
                const points = multiplayerKillPoints(shipId, outfitting, { slot, index, id: item.id });
                slots.push({ slot, index, id: mount.id, itemId, ...multiplayerScorePreview(points) });
            }
        }
        if (slots.length) {
            const offer = equipmentOffer(pilot, item);
            equipment.push({ ...item, ...offer, affordable: credits >= offer.price, slots });
        }
    }
    return {
        hulls: hulls.map(ship => {
            const ownedFit = ownedFits.get(ship.id);
            const stock = stockOffers.get(ship.id);
            const price = ownedFit ? 0 : stock.price;
            const points = ownedFit ? multiplayerKillPoints(ship.id, ownedFit) : stock.points;
            return {
                id: ship.id, name: ship.name, tier: ship.tier, price, owned: Boolean(ownedFit),
                equipped: ship.id === shipId, affordable: credits >= price, ...multiplayerScorePreview(points),
            };
        }),
        equipment,
    };
}

export function purchaseMultiplayerHull(pilot, shipId) {
    const ship = hullById.get(shipId);
    if (!ship) return { ok: false, code: 'unknown-ship' };
    if (pilot.shipId === shipId) return { ok: false, code: 'already-equipped' };
    const ownedFit = pilot.ownedFits.get(shipId);
    const price = ownedFit ? 0 : stockOffers.get(shipId).price;
    if (pilot.credits < price) return { ok: false, code: 'insufficient-credits' };

    const outfit = ownedFit ?? stockMultiplayerFit(shipId);
    pilot.ownedFits.set(shipId, outfit);
    pilot.outfitting = outfit;
    pilot.shipId = shipId;
    pilot.credits -= price;
    return { ok: true, code: 'ok', shipId, price, credits: pilot.credits,
        ...multiplayerScorePreview(multiplayerKillPoints(shipId, outfit)) };
}

export function purchaseMultiplayerEquipment(pilot, itemId, slot, index) {
    const { shipId, outfitting, spareEquipment, paidMounts } = pilot;
    const item = shopItems.get(itemId);
    if (!item) return { ok: false, code: 'unknown-item' };
    if (item.tier !== hullById.get(shipId).tier) return { ok: false, code: 'wrong-tier' };
    const mount = LOADOUT_KEYS.includes(slot) && Number.isInteger(index) && HULL_HARDPOINTS[shipId][slot][index];
    if (!mount || !itemFitsMount(item, mount)) return { ok: false, code: 'incompatible-mount' };
    const loadout = outfitting.loadouts[shipId];
    const displaced = loadout[slot][index];
    if (displaced === itemId) return { ok: false, code: 'already-equipped' };
    const { price, spares } = equipmentOffer(pilot, item);
    if (pilot.credits < price) return { ok: false, code: 'insufficient-credits' };

    const replacement = [...loadout[slot]];
    replacement[index] = itemId;
    const checked = validateLoadout({ shipId }, shipId, { ...loadout, [slot]: replacement });
    if (!checked.ok) return { ok: false, code: checked.code };

    if (spares === 1) spareEquipment.delete(itemId);
    else if (spares > 1) spareEquipment.set(itemId, spares - 1);
    // Outfitting flags cover only career factory-fit types. Track paid mounts
    // here so every PvP stock part, including beam guns, stays hull-bound.
    if (displaced && paidMounts.has(mount.id))
        spareEquipment.set(displaced, (spareEquipment.get(displaced) ?? 0) + 1);
    paidMounts.add(mount.id);
    loadout[slot][index] = itemId;
    outfitting.factory[shipId][slot][index] = false;
    pilot.credits -= price;
    return { ok: true, code: 'ok', itemId, slot, index, price, credits: pilot.credits,
        ...multiplayerScorePreview(multiplayerKillPoints(shipId, outfitting)) };
}
