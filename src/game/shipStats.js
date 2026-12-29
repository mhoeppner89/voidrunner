import {shipModel} from './shipInstances.js';
import {equipmentBaseId, TRACKING_LIMITS} from './equipmentCatalog.js';
import { PLAYER_RADAR_RANGE } from './combatTravel.js';
import { EQUIPMENT, SHIPS } from './data.js';
import { quoteDroneService } from './droneService.js';
import { HULL_HARDPOINTS, OUTFIT_ITEMS, installedItemIds, loadoutFor } from './outfitting.js';
import { AMMO_CAPACITY, AMMO_UNIT_COST, WEAPON_ORDER, WEAPONS, launcherMagazineEntries, missileCapacityForPlayer, weaponIdForOutfit } from './weapons.js';
// Strongest bonus first, then half effectiveness for each additional module.
// Benefits and drawbacks stack separately, so slot order cannot change a fit.
// The total contribution stays below twice the strongest individual effect.
// Seconds of afterburner a full capacitor feeds when nothing else draws on it.
export const BURN_SECONDS = 15;
export const stackedBonus = values => values.filter(v=>v>0).sort((a,b)=>b-a).reduce((sum,v,i)=>sum+v*2**-i,0);
export const stackedMultiplier = values => Math.max(.2,1+stackedBonus(values.map(v=>v-1))-stackedBonus(values.map(v=>1-v)));
export function higherTierLoadFraction(itemTier,hullTier){
    const gap=Math.max(0,(itemTier??1)-(hullTier??1));
    return .125*gap*(gap+1);
}
// Most fits have zero or one modifier per stat. Only duplicate modules
// need the full diminishing-returns sort, including separate penalties.
function fittedBonus(effects, key, additive = false) {
    let first, values;
    for (const effect of effects) {
        const value = effect[key];
        if (value == null) continue;
        if (first === undefined) first = value;
        else (values ??= [first]).push(value);
    }
    if (values) return additive ? stackedBonus(values) : stackedMultiplier(values);
    if (additive) return first > 0 ? first : 0;
    // Use the same signed delta and rounding as stackedMultiplier.
    return first === undefined ? 1 : Math.max(.2, 1 + (first - 1));
}
function strongest(previous, value) {
    return Number.isFinite(value) ? Math.max(previous ?? -Infinity, value) : previous;
}
export const getEffectiveShipStats = (player) => {
    const base = SHIPS[shipModel(player.shipId)];
    if (!base)
        return { ...(SHIPS.wayfarer ?? {}), missileCapacity: 0 };
    // A hydrated career always has an outfitting state. The fallback to the
    // legacy flat list is intentionally kept for imported saves and focused
    // unit probes that construct a minimal player object by hand.
    const hasOutfitting = Boolean(player?.outfitting?.loadouts?.[player.shipId] && HULL_HARDPOINTS[shipModel(player.shipId)]);
    const installed = hasOutfitting ? installedItemIds(player, player.shipId) : (player?.equipment ?? []);
    // A card can show the same fit in several projections. Read each
    // installed item's data once, including legacy names and affixed gear.
    let radar = false, salvage = false, vector = false, pods = false;
    let radarMultiplier, scanMultiplier, salvageRate, salvageRange, vectorThrust;
    let cargoCapacity = 0, equipmentMass = 0, overTierLevels = 0, overTierPenalty = 0;
    let computer, activeDevice, tracker, decoyChance = 0, lootRange = 0;
    const effects = [];
    for (const id of installed) {
        const item = OUTFIT_ITEMS[id], e = item?.effects;
        equipmentMass += item?.mass ?? 0;
        cargoCapacity += e?.cargoCapacity ?? 0;
        if (item?.activeDevice && !activeDevice) activeDevice = item;
        if (e) {
            effects.push(e);
            if ((e.assistMultiplier ?? 1) > (computer?.effects.assistMultiplier ?? 1)) computer = item;
            if (e.trackingCone && !tracker) tracker = e;
            decoyChance = Math.max(decoyChance, e.decoyChance ?? 0);
            lootRange = Math.max(lootRange, e.lootRange ?? 0);
        }
        switch (equipmentBaseId(id)) {
            case 'radar-mk2':
                radar = true;
                radarMultiplier = strongest(radarMultiplier, e?.radarMultiplier);
                scanMultiplier = strongest(scanMultiplier, e?.scanMultiplier);
                break;
            case 'salvage-mk2':
                salvage = true;
                salvageRate = strongest(salvageRate, e?.salvageRate);
                salvageRange = strongest(salvageRange, e?.salvageRange);
                break;
            case 'vector-thrusters':
                vector = true;
                vectorThrust = strongest(vectorThrust, e?.vectorThrust);
                break;
            case 'cargo-pods': pods = true; break;
        }
        // One tier too high costs 25% of base output, two cost 75%.
        overTierLevels += Math.max(0, (item?.tier ?? 1) - (base.tier ?? 1));
        overTierPenalty += higherTierLoadFraction(item?.tier, base.tier);
    }
    tracker ??= TRACKING_LIMITS[0];
    const cargoBonus = hasOutfitting ? cargoCapacity : pods ? 18 : 0;
    const missileCapacity = missileCapacityForPlayer(player);
    const product = key => fittedBonus(effects, key);
    const capacity = key => fittedBonus(effects, key, true);
    const speed = product('speedMultiplier'), burn = product('burnEnergyMultiplier'), recharge = product('rechargeMultiplier');
    const grossOutput = base.reactorOutput * product('outputMultiplier');
    const reactorOutput=Math.max(base.reactorOutput*.1, grossOutput-base.reactorOutput*overTierPenalty);
    const overTierLoad=grossOutput-reactorOutput;
    return {
        ...base,
        maxSpeed: base.maxSpeed * speed,
        afterburnSpeed: base.afterburnSpeed * speed,
        acceleration: base.acceleration * product('accelerationMultiplier'),
        angularAcceleration: base.angularAcceleration * product('turnMultiplier'),
        shield: (base.shield + capacity('shieldCapacity'))*product('shieldMultiplier'),
        hull: base.hull + capacity('hullCapacity'),
        reactorOutput,
        overTierLoad, overTierLevels,
        energyCapacity: base.energyCapacity * product('capacityMultiplier'),
        // The afterburner draws energy: the hull's base reactor output plus
        // 1/BURN_SECONDS of its base capacity, so on its own a full capacitor
        // feeds about 15 s of burn. Reactor and capacitor upgrades lengthen it.
        burnEnergy:(base.reactorOutput+base.energyCapacity/BURN_SECONDS)*burn,
        burnEnergyMultiplier: burn,
        lateralMultiplier: (base.lateralMultiplier ?? 1) * product('lateralMultiplier'),
        shieldRechargeMultiplier: recharge,
        shieldRegeneration:(base.shieldRegen??5)*recharge,
        cargo: base.cargo + cargoBonus,
        // Pulse Mk II's multiplier lives on its projectile definition. Keeping
        // the hull's base gunDamage untouched prevents an installed gun from
        // silently buffing every other active mount.
        gunDamage: base.gunDamage,
        equipmentMass,
        vectorThrust: vector ? vectorThrust ?? OUTFIT_ITEMS['vector-thrusters']?.effects?.vectorThrust ?? 0 : 0,
        shieldPulse:activeDevice?.effects.shieldPulse??0,
        decoySeconds:activeDevice?.effects.decoySeconds??0,
        missileCapacity,
        // Radar (sensor) range decides what appears as a selectable target. A
        // locked ship, asteroid, or wreck resolves automatically within the
        // active scan range.
        radarRange: radar ? PLAYER_RADAR_RANGE * (radarMultiplier ?? OUTFIT_ITEMS['radar-mk2']?.effects?.radarMultiplier ?? 1.5) : PLAYER_RADAR_RANGE,
        scanRange: radar ? 500 * (scanMultiplier ?? OUTFIT_ITEMS['radar-mk2']?.effects?.scanMultiplier ?? 1.5) : 500,
        miningRange: 100,
        salvageRate: salvage ? salvageRate ?? OUTFIT_ITEMS['salvage-mk2']?.effects?.salvageRate ?? 1.7 : 1,
        salvageRange: salvage ? salvageRange ?? OUTFIT_ITEMS['salvage-mk2']?.effects?.salvageRange ?? 170 : 100,
        assistMultiplier: computer?.effects.assistMultiplier ?? 1,
        trackingCone: tracker.trackingCone,
        trackingAuthority: tracker.trackingAuthority,
        fireControlTier: computer ? (computer.tier ?? 1) : 0,
        decoyChance,
        lootRange,
    };
};
export const repairCost = (player) => {
    const stats = getEffectiveShipStats(player);
    const missingHull = Math.max(0, stats.hull - player.hull);
    return Math.ceil(missingHull * 14);
};
// Separate from refillCost until the caller also commits drone service. Infinity
// makes malformed fleets unaffordable; use quoteDroneService for the error/lines.
export const droneServiceCost = (player, options) => {
    const quote = quoteDroneService(player, options);
    return quote.ok ? quote.total : Infinity;
};
export const refillCost = (player) => {
    const stats = getEffectiveShipStats(player);
    const missiles = launcherMagazineEntries(player).reduce((total, entry) => (
        total + Math.max(0, entry.capacity - entry.rounds) * (entry.launcher.unitCost ?? 240)
    ), 0);
    // Weapon ammo restocks through the same REFILL service as ordnance, priced
    // per unit from the weapon registry. Only ammo-fed guns currently mounted
    // on this hull need a refill; a gun in the locker should not charge the
    // pilot for a magazine they cannot fire.
    let ammo = 0;
    const pools = player.ammo ?? {};
    const ammoIds = new Set();
    if (player?.outfitting?.loadouts?.[player.shipId]) {
        const loadout = loadoutFor(player, player.shipId);
        for (const id of loadout.guns ?? []) {
            const weaponId = weaponIdForOutfit(id);
            const ammoId = weaponId ? WEAPONS[weaponId]?.ammoId : undefined;
            if (ammoId)
                ammoIds.add(ammoId);
        }
    }
    else {
        for (const id of WEAPON_ORDER) {
            const ammoId = WEAPONS[id].ammoId;
            if (ammoId && (player?.equipment ?? []).some((entry) => entry === (WEAPONS[id].equipmentId ?? id)))
                ammoIds.add(ammoId);
        }
    }
    for (const ammoId of ammoIds) {
        const capacity = AMMO_CAPACITY[ammoId] ?? 0;
        ammo += Math.max(0, capacity - (pools[ammoId] ?? 0)) * (AMMO_UNIT_COST[ammoId] ?? 0);
    }
    return Math.ceil(missiles + ammo);
};
export const equipmentUnlocked = (player, equipmentId) => {
    const equipment = OUTFIT_ITEMS[equipmentId] ?? EQUIPMENT[equipmentId];
    if (!equipment)
        return false;
    if (!equipment.requiredGuild)
        return true;
    return Number(player.guildRank?.[equipment.requiredGuild] ?? player.guildRep?.[equipment.requiredGuild] ?? 0) >= (equipment.requiredRank ?? 0);
};

// Dock maintenance never purchases or assigns drones. Carried spares are serviced
// too; units fitted to stored ships are not part of this visit.
export const dockServiceQuote = (player, kind) => {
    const drones = kind === 'repair' ? quoteDroneService(player, { fillSlots: [], includeLocker: true }) : null;
    const shipCost = kind === 'repair' ? repairCost(player) : refillCost(player);
    const ok = !drones || drones.ok;
    return { ok, shipCost, drones, total: ok ? shipCost + (drones?.total ?? 0) : Infinity };
};
export const repaintCost = player => Math.max(250, Math.round((SHIPS[shipModel(player.shipId)]?.price ?? 0) * .01 / 50) * 50);
