import { COMMODITIES, SHIPS } from './data.js';
import { shipModel } from './shipInstances.js';
import { EQUIPMENT_RARITIES } from './equipmentCatalog.js';
import { LOADOUT_KEYS, OUTFIT_ITEMS, normalizeOutfitting } from './outfitting.js';
import {DRONE_TYPES,droneInventoryId} from './droneData.js';

// This is deliberately a readable proxy, not a second combat formula. Hulls
// and modules keep their shop prices; cash contributes only half because it
// represents future buying power rather than strength already in the ship.
export const PLAYER_STRENGTH_WEIGHTS = Object.freeze({
    ship: 1,
    equipment: 1,
    cash: 0.5,
    cargo: 0,
});

const positiveNumber = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, number) : 0;
};

// Mara judges hardware on the original prologue scale. Free fittings and
// salvage contribute only their reference value. On paid upgrades, offset
// the extra cash spent at the same half weight used for the pilot's wallet.
const READINESS_BASE = {
    'tracking-turret': 4200, 'capacitor-bank': 4500, 'sustained-reactor': 6000, 'recovery-shield': 6500,
    'beam-emitter': 2400, 'pulse-cannon': 1200, 'gauss-cannon': 6500, pdc: 3600, ripper: 4000,
    'ion-blaster': 6500, mortar: 10000, 'seeker-launcher': 1800, 'swarm-launcher': 4000,
    'shield-seeker-launcher': 3200, 'shield-swarm-launcher': 4500, 'torpedo-launcher': 9800,
    'engine-mk2': 8400, 'thrusters-mk2': 7200, 'shield-mk2': 8000, 'armor-mk2': 6500,
    'radar-mk2': 5400, 'cargo-pods': 4800, 'flight-computer': 5600, 'fire-control': 5600, countermeasures: 6000,
    'loot-collector': 4000, 'salvage-mk2': 8100,
};
function readinessPrice(item, record) {
    const base = READINESS_BASE[item.baseId ?? item.id];
    if (!base) return item.price;
    const value = Math.round(base * [1, 1.6, 2.4][(item.tier ?? 1) - 1]
        * EQUIPMENT_RARITIES[item.rarity ?? 'common'].value);
    return value + Math.max(0, positiveNumber(record?.purchasePrice) - value) * PLAYER_STRENGTH_WEIGHTS.cash;
}

const normalizedPlayerOutfitting = (player = {}) => normalizeOutfitting({
    ...player,
    // normalizeOutfitting writes the normalized state back to its argument.
    // Keep this calculation observational so rendering cannot mutate a live
    // save while it is only asking for the number.
    outfitting: player?.outfitting && typeof player.outfitting === 'object'
        ? JSON.parse(JSON.stringify(player.outfitting))
        : player?.outfitting,
});

/**
 * Calculate the player's combat-strength proxy from current owned assets.
 * The active hull is valued at its listed price, all owned equipment is valued
 * at full listed price, cash at half value, and cargo is intentionally ignored.
 */
export const playerStrengthBreakdown = (player = {}, price = item => item.price) => {
    const equipmentValue = ids => ids.reduce((total, id) => {
        const item = OUTFIT_ITEMS[id];
        return total + (item ? positiveNumber(price(item, player.inventory?.items?.[id])) : 0);
    }, 0);
    const shipId = SHIPS[player?.shipId] ? player.shipId : 'wayfarer';
    const shipValue = positiveNumber(SHIPS[shipId]?.price);
    const state = normalizedPlayerOutfitting(player);
    const installed = [];
    for (const loadout of Object.values(state.loadouts ?? {}))
        for (const key of LOADOUT_KEYS)
            installed.push(...(loadout?.[key] ?? []).filter(Boolean));
    const stored = [];
    for (const [id, count] of Object.entries(state.locker ?? {})) {
        for (let index = 0; index < Math.max(0, Math.floor(positiveNumber(count))); index += 1)
            stored.push(id);
    }
    const installedDrones=new Set(Object.values(state.loadouts??{}).flatMap(fit=>(fit.droneBays??[]).flatMap(bay=>bay.unitIds).filter(Boolean)));
    let droneInstalled=0,droneStored=0;
    for(const unit of Object.values(player.droneFleet?.unitsById??{}))if(unit.hull>0&&unit.state!=='destroyed'){
        const value=positiveNumber(OUTFIT_ITEMS[droneInventoryId(unit.id)]?.price??DRONE_TYPES[unit.type]?.replacementPrice);
        if(installedDrones.has(unit.id))droneInstalled+=value;else droneStored+=value;
    }
    const installedEquipmentValue = equipmentValue(installed)+droneInstalled;
    const storedEquipmentValue = equipmentValue(stored)+droneStored;
    const equipmentValueTotal = installedEquipmentValue + storedEquipmentValue;
    const cash = positiveNumber(player?.credits);
    const cashValue = cash * PLAYER_STRENGTH_WEIGHTS.cash;
    const cargoValue = 0;
    const total = Math.round(
        shipValue * PLAYER_STRENGTH_WEIGHTS.ship
        + equipmentValueTotal * PLAYER_STRENGTH_WEIGHTS.equipment
        + cashValue
        + cargoValue * PLAYER_STRENGTH_WEIGHTS.cargo,
    );
    return {
        total,
        shipId,
        shipValue,
        installedEquipmentValue,
        storedEquipmentValue,
        equipmentValue: equipmentValueTotal,
        cash,
        cashValue,
        cargoValue,
        weights: PLAYER_STRENGTH_WEIGHTS,
    };
};

export const playerStrengthValue = (player = {}) => playerStrengthBreakdown(player).total;
export const storyReadiness = player => playerStrengthBreakdown(player, readinessPrice).total;

// Use the ownership ledger, not the current port's locker projection. Changing
// berths, fitting a gun or moving it into the hold must not change net worth.
export function careerNetWorth(player) {
    let value = positiveNumber(player.credits);
    for (const id of player.ownedShips) {
        if (!player.storedShips?.[id]?.lost) value += SHIPS[shipModel(id)]?.price ?? 0;
    }
    for (const item of Object.values(player.inventory.items)) {
        if (item.location?.kind === 'installed' && player.storedShips?.[item.location.shipId]?.lost) continue;
        if (item.droneUnitId) {
            const unit = player.droneFleet?.unitsById[item.droneUnitId];
            if (!unit || unit.hull <= 0 || unit.state === 'destroyed') continue;
        }
        value += OUTFIT_ITEMS[item.id]?.price ?? 0;
    }
    // Only unsealed goods belong to the pilot. Use stable prices across ports.
    for (const [id, units] of Object.entries(player.cargo))
        value += (COMMODITIES[id]?.basePrice ?? 0) * positiveNumber(units);
    return Math.floor(value);
}
