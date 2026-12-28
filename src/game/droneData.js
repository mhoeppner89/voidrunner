import {shipModel} from './shipInstances.js';
export const REPAIR_DRONE_RANGE = 200;
// Canonical save/fitting data only. No renderer, world generator or timers.
const freeze = Object.freeze;
const emptyBays = freeze([]);
const bays = (count) => freeze(Array.from({ length: count }, (_, index) => {
    const bayId = `drone-${index + 1}`;
    // Anchor names are stable; physical coordinates belong to hull geometry.
    return freeze({ bayId, launchAnchorId: `${bayId}-launch`, dockAnchorId: `${bayId}-dock` });
}));
export const DRONE_BAY_LAYOUTS = freeze({
    wayfarer: bays(1), prospector: bays(3), torsas:bays(2), astra:bays(2),
    talon: emptyBays, vanguard: emptyBays, lancer: emptyBays, atlas: bays(4), blade: emptyBays,
});
export const droneBayLayoutFor = (shipId) => Object.hasOwn(DRONE_BAY_LAYOUTS, shipModel(shipId))
    ? DRONE_BAY_LAYOUTS[shipModel(shipId)] : emptyBays;
export const DRONE_BAY_CAPACITY = freeze({ mining: 1, pdc: 1, repair: 1 });
export const DRONE_ITEM_IDS=freeze({mining:'mining-drone',pdc:'pdc-drone',repair:'repair-drone'});
export const droneInventoryId=id=>`eq-${id}`;
export const droneUnitAccessible=(player,id)=>{
    const location=player.inventory?.items?.[droneInventoryId(id)]?.location;
    return !location||location.kind==='cargo'||location.kind==='station'&&location.stationId===player.dockedAt
        ||location.kind==='installed'&&location.shipId===player.shipId&&player.droneFleet?.lockerIds?.includes(id);
};
export const DRONE_FLEET_VERSION = 2;
// The retired attack role keeps owned units and bay assignments when loading saves.
export const canonicalDroneType = type => type === 'attack' ? 'pdc' : type;
// Provisional tuning from the approved 0.8.2 addendum, in simulation units.
export const DRONE_TYPES = freeze({
    repair: freeze({ maxHull: 25, collisionRadius: 0.65, cruiseSpeed: 160,
        acceleration: 160, payloadUnits: 0, replacementPrice: 900, repairRate: 3.3, energyPerHull: 2 }),
    mining: freeze({ maxHull: 20, collisionRadius: 0.5, cruiseSpeed: 120,
        acceleration: 120, payloadUnits: 2, cutSecondsPerUnit: 2.4, replacementPrice: 250 }),
    pdc: freeze({ maxHull: 40, collisionRadius: 0.75, cruiseSpeed: 160,
        acceleration: 160, payloadUnits: 0, replacementPrice: 2400,
        escortDistance: 15, escortOrbitSeconds: 12, shotInterval: 0.4,
        projectileSpeed: 500, interceptRange: 300, attackRange: 300 }),
});
export const DRONE_RULES = freeze({ operatingRange: 100, recallSeconds: 15,
    steeringHz: 10, repairPricePerHull: 5 });
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const unitId = (value) => typeof value === 'string' && value.length > 0 ? value : null;
const copy = (value) => JSON.parse(JSON.stringify(value));
export const canMineWithHull = id => ['wayfarer','prospector','torsas','astra','atlas'].includes(shipModel(id));
const validMode = (mode) => Object.hasOwn(DRONE_TYPES, mode);

// Empty positions stay empty: configuration normalization never creates stock.
export const normalizeDroneBays = (shipId, source) => {
    const values = Array.isArray(source) ? source : [];
    const seen = new Set();
    return droneBayLayoutFor(shipId).map(({ bayId }, index) => {
        const raw = values[index];
        const rawMode = canonicalDroneType(raw?.mode), pending = canonicalDroneType(raw?.pendingMode);
        const mode = validMode(rawMode) && (rawMode !== 'mining' || canMineWithHull(shipId)) ? rawMode : canMineWithHull(shipId) ? 'mining' : 'pdc';
        const unitIds = Array.from({ length: DRONE_BAY_CAPACITY[mode] }, (_, position) => {
            const id = Array.isArray(raw?.unitIds) ? unitId(raw.unitIds[position]) : null;
            if (!id || seen.has(id) || raw?.bayId !== bayId || rawMode !== mode) return null;
            seen.add(id);
            return id;
        });
        const change=raw?.pendingInventoryDrone;
        const pendingInventoryDrone=change&&['install','remove'].includes(change.action)&&unitId(change.id)&&change.mountId===`${shipId}-${bayId}`
            ?{action:change.action,id:change.id,mountId:change.mountId}:undefined;
        return { bayId, mode, unitIds, ...(validMode(pending) && (pending !== 'mining' || canMineWithHull(shipId)) ? {pendingMode: pending} : {}),...(pendingInventoryDrone?{pendingInventoryDrone}:{}) };
    });
};
export const createDefaultDroneBays = (shipId) => normalizeDroneBays(shipId);

export const validateDroneBays = (shipId, source, fleet) => {
    const errors = [];
    const layout = droneBayLayoutFor(shipId);
    // Omission remains legal for pre-schema-3 callers.
    if (source === undefined) return errors;
    if (!Array.isArray(source) || source.length !== layout.length)
        return [{ code: 'invalid-drone-bay-count', slot: 'droneBays', expected: layout.length }];
    const seen = new Set();
    for (const [index, bay] of source.entries()) {
        if (!isRecord(bay) || bay.bayId !== layout[index].bayId || !validMode(bay.mode)
            || bay.mode === 'mining' && !canMineWithHull(shipId)
            || !Array.isArray(bay.unitIds) || bay.unitIds.length !== DRONE_BAY_CAPACITY[bay.mode]) {
            errors.push({ code: 'invalid-drone-bay', slot: 'droneBays', index });
            continue;
        }
        for (const id of bay.unitIds) {
            if (id === null) continue;
            const unit = unitId(id) && Object.hasOwn(fleet?.unitsById ?? {}, id) ? fleet.unitsById[id] : null;
            if (!unit || unit.id !== id || unit.type !== bay.mode
                || !Number.isFinite(unit.hull) || unit.hull <= 0 || seen.has(id))
                errors.push({ code: 'invalid-drone-unit', slot: 'droneBays', index, unitId: id });
            seen.add(id);
        }
    }
    return errors;
};

export const createDroneUnit = (id, type = 'mining') => {
    if (!unitId(id) || !Object.hasOwn(DRONE_TYPES, type)) throw new TypeError('Invalid drone identity or type.');
    const definition = DRONE_TYPES[type];
    return { id, type, hull: definition.maxHull,
        state: 'stowed', position: null, velocity: null, rotation: null,
        phaseTime: 0, recallTime: 0, fireCooldown: 0, job: null, payload: null };
};
export const createDroneFleet = () => ({
    version: DRONE_FLEET_VERSION, nextUnitId: 1, nextPacketId: 1,
    unitsById: {}, lockerIds: [],
    controller: { phase: 'idle', cycleId: 0, targetNodeKey: null, stopReason: null },
    pdcPolicy: 'defend', migrationGrants: { initialComplement: false },
});
const counter = (value) => Number.isSafeInteger(value) && value > 0 ? value : 1;

/** Reconcile ownership against normalized loadouts, retaining orphaned units
 * in the locker. Mutates only loadouts[*].droneBays; returns a detached fleet.
 * grantInitial is for new careers / legacy hydration ONLY, never fitting or
 * trading. Even an empty existing fleet is authoritative (loss is permanent).
 * Runtime records are copied intact; loading does not advance work or heal. */
export const normalizeDroneFleet = (candidate, loadouts = {}, { grantInitial = false, activeShipId, storedShips } = {}) => {
    const source = isRecord(candidate) ? candidate : null;
    const shouldGrant = candidate == null && grantInitial;
    const fleet = source ? { ...createDroneFleet(), ...copy(source) } : createDroneFleet();
    fleet.version = DRONE_FLEET_VERSION;
    fleet.nextUnitId = counter(fleet.nextUnitId);
    fleet.nextPacketId = counter(fleet.nextPacketId);
    for (const unit of Object.values(isRecord(fleet.unitsById) ? fleet.unitsById : {})) {
        if (!isRecord(unit) || canonicalDroneType(unit.type) === unit.type) continue;
        unit.type = 'pdc';
        unit.hull = Math.min(DRONE_TYPES.pdc.maxHull, unit.hull);
        for (const key of Object.keys(unit)) if (key.startsWith('repair')) delete unit[key];
    }
    fleet.unitsById = Object.fromEntries(Object.entries(isRecord(fleet.unitsById) ? fleet.unitsById : {})
        .filter(([id, unit]) => unitId(id) && isRecord(unit) && unit.id === id
            && Object.hasOwn(DRONE_TYPES, unit.type) && Number.isFinite(unit.hull) && unit.hull > 0));
    fleet.controller = { ...createDroneFleet().controller, ...(isRecord(fleet.controller) ? fleet.controller : {}) };
    fleet.pdcPolicy = 'defend';
    fleet.migrationGrants = { ...(isRecord(fleet.migrationGrants) ? fleet.migrationGrants : {}), initialComplement: true };
    // Counters never reuse surviving identities, including payload packets.
    const advance = (id, prefix, key) => {
        if (typeof id !== 'string' || !id.startsWith(prefix)) return;
        const suffix = Number(id.slice(prefix.length));
        if (Number.isSafeInteger(suffix) && suffix >= 0 && suffix < Number.MAX_SAFE_INTEGER)
            fleet[key] = Math.max(fleet[key], suffix + 1);
    };
    for (const unit of Object.values(fleet.unitsById)) {
        advance(unit.id, 'drone-unit-', 'nextUnitId');
        advance(unit.payload?.packetId, 'drone-packet-', 'nextPacketId');
    }
    const assigned = new Set();
    for (const [shipId, loadout] of Object.entries(loadouts)) {
        loadout.droneBays = normalizeDroneBays(shipId, loadout.droneBays);
        for (const bay of loadout.droneBays) {
            // Drones travel as cargo; an inactive hull cannot hide owned stock.
            if (activeShipId && shipId !== activeShipId && !storedShips?.[shipId]?.fittedDrones) { bay.unitIds.fill(null); delete bay.pendingMode; continue; }
            if (shouldGrant && (!activeShipId || activeShipId===shipId)) {
                bay.mode = canMineWithHull(shipId) ? 'mining' : 'pdc';
                bay.unitIds = Array(DRONE_BAY_CAPACITY[bay.mode]).fill(null);
            }
            bay.unitIds = bay.unitIds.map((id) => {
                if (shouldGrant && (!activeShipId || activeShipId===shipId)) {
                    id = `drone-unit-${fleet.nextUnitId++}`;
                    fleet.unitsById[id] = createDroneUnit(id, bay.mode);
                }
                const unit = id && Object.hasOwn(fleet.unitsById, id) ? fleet.unitsById[id] : null;
                if (!unit || unit.type !== bay.mode || assigned.has(id)) return null;
                assigned.add(id);
                return id;
            });
        }
    }
    const locker = Array.isArray(fleet.lockerIds) ? fleet.lockerIds : [];
    fleet.lockerIds = [...new Set([...locker, ...Object.keys(fleet.unitsById)])]
        .filter((id) => unitId(id) && Object.hasOwn(fleet.unitsById, id) && !assigned.has(id));
    return fleet;
};
