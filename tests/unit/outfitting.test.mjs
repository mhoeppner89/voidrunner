import {WEAPONS} from '../../src/game/weapons.js';
import {SHIPS} from '../../src/game/data.js';
import assert from 'node:assert/strict';
import {
    HULL_HARDPOINTS,
    LEGACY_OUTFIT_ID_MAP,
    LOADOUT_KEYS,
    OUTFITTING_SCHEMA,
    OUTFIT_ITEM_IDS,
    OUTFIT_ITEMS,
    RESALE_RATE,
    collapseOutfittingToSingleShip,
    commitOutfitting,
    createOutfittingState,
    defaultLoadoutFor,
    installedCounts,
    itemAvailable,
    itemFitsMount,
    loadoutFor,
    migrateLegacyOutfitting,
    normalizeOutfitting,
    projectLegacyEquipment,
    projectLegacyWeaponId,
    quoteOutfitting,
    validateLoadout,
} from '../../src/game/outfitting.js';
import { hydrateSave, SAVE_VERSION } from '../../src/game/save.js';
import { equipmentBaseId } from '../../src/game/equipmentCatalog.js';

const all = (value, predicate, message) => assert.ok(value.every(predicate), message);
const clone = (value) => JSON.parse(JSON.stringify(value));
const capablePlayer = (overrides = {}) => ({
    shipId: 'wayfarer',
    ownedShips: ['wayfarer', 'talon', 'vanguard', 'prospector', 'lancer', 'atlas'],
    credits: 100000,
    dockedAt: 'helix',
    guildRank: { bounty: 5, merchant: 5, mining: 5, salvage: 5 },
    equipment: [],
    outfitting: createOutfittingState(['wayfarer', 'talon', 'vanguard', 'prospector', 'lancer', 'atlas']),
    ...overrides,
});

// Reads must match a full save repair and stay safe for fitting previews.
{
    const player = capablePlayer();
    const expected = normalizeOutfitting(clone(player));
    const untouched = clone(player);
    for (const id of player.ownedShips) {
        const fit = loadoutFor(player,id);
        assert.deepEqual(fit,expected.loadouts[id]);
        fit.guns.fill(null);
        fit.fireGroups.assignments.test = 'A';
        for (const bay of fit.droneBays) bay.unitIds.fill('preview');
    }
    assert.deepEqual(player,untouched);
    const fit = player.outfitting.loadouts.wayfarer;
    fit.guns[0] = 'torpedo-launcher';
    fit.fireGroups.activeGroup = 'invalid';
    assert.deepEqual(loadoutFor(player),normalizeOutfitting(clone(player)).loadouts.wayfarer);
    player.outfitting.schema = 3;
    assert.deepEqual(loadoutFor(player),normalizeOutfitting(clone(player)).loadouts.wayfarer);
    player.ownedShips = ['wayfarer'];
    assert.equal(loadoutFor(player,'atlas').guns.some(Boolean),false,'an unowned ship cannot expose a stale outfit');
}

assert.equal(OUTFIT_ITEM_IDS.length, 40, 'registry includes the six tactical upgrades, Snare rack and three capital salvage modules');
assert.equal(new Set(OUTFIT_ITEM_IDS).size, OUTFIT_ITEM_IDS.length, 'registry ids are unique');
assert.deepEqual(OUTFIT_ITEM_IDS, [
    'mining-drone','pdc-drone','repair-drone',
    'tracking-turret','capacitor-bank','sustained-reactor','recovery-shield','beam-emitter',
    'pulse-cannon', 'gauss-cannon', 'pdc', 'ripper', 'ion-blaster', 'mortar',
    'seeker-launcher', 'snare-launcher', 'swarm-launcher', 'shield-seeker-launcher', 'shield-swarm-launcher', 'torpedo-launcher',
    'engine-mk2', 'thrusters-mk2', 'shield-mk2', 'armor-mk2',
    'radar-mk2', 'cargo-pods', 'missile-magazine', 'torpedo-magazine', 'vector-thrusters', 'shield-capacitor',
    'radar-decoy', 'prox-launcher', 'flight-computer', 'fire-control', 'countermeasures', 'loot-collector', 'salvage-mk2',
    'frigate-battery', 'cruiser-battery', 'capital-shield-generator',
]);
all(OUTFIT_ITEM_IDS, (id) => {
    const item = OUTFIT_ITEMS[id];
    if(item.category==='drone')return item.mass===1&&item.price>0&&['mining','pdc','repair'].includes(item.droneType)&&item.description.length>0;
    if (!['gun', 'launcher', 'turret', 'power', 'drive', 'defense', 'utility'].includes(item.category)
        || !Number.isFinite(item.price) || item.price < 0
        || !item.effects
        || typeof item.description !== 'string' || item.description.length === 0
        || !item.art.includes('/art/outfitting/simplified/')
        || !item.art.endsWith('.webp') || item.artPath !== item.art)
        return false;
    if (item.lootOnly)
        return (id === 'snare-launcher' || item.tier >= 3) && Number.isFinite(item.mass) && item.mass > 0;
    return Number.isFinite(item.mass) && item.mass > 0
        && (item.category !== 'gun' || (Number.isFinite(item.energyCost) && item.energyCost > 0))
        && item.power === undefined
        && item.availability.length > 0
        && typeof item.stat === 'string' && item.stat.length > 0;
}, 'every item has fitting, balance, effects, availability, copy, and simplified art metadata');
assert.equal(Object.keys(LEGACY_OUTFIT_ID_MAP).length, 5);

const expectedCounts = {
    wayfarer:[2,1,1,3], scrapper:[4,1,0,2], speedster:[2,1,0,2], talon:[3,1,0,2],
    vanguard:[3,3,2,4], prospector:[2,1,1,5], lancer:[3,2,1,3], atlas:[2,2,4,6],
};
for (const [shipId, [gun,launcher,turret,utility]] of Object.entries(expectedCounts)) {
    const spec = HULL_HARDPOINTS[shipId], expected = {gun, launcher, turret, utility};
    assert.deepEqual(spec.slotCounts, expected, `${shipId} hardpoint matrix`);
    for (const category of ['gun','launcher'])
        assert.ok(spec.mounts[category].every(slot => slot.category === category && slot.size === undefined));
    assert.equal(spec.drive.length, 0);
    assert.equal(spec.defense.length, 0);
    assert.equal(spec.power.length, 0);
    assert.equal(spec.utility.length, expected.utility);
    assert.ok(spec.utility.every((slot) => slot.category === 'utility' && slot.size === undefined), `${shipId} utility bays are generic and sizeless`);
    const factory = defaultLoadoutFor(shipId);
    const installedGroups = spec.guns
        .map((mount, index) => factory.guns[index] ? factory.fireGroups.assignments[mount.id] : undefined)
        .filter(Boolean);
    if (installedGroups.length > 1 && shipId!=='wayfarer')
        assert.deepEqual(new Set(installedGroups), new Set(['A', 'B']), `${shipId} factory guns start in usable A/B groups`);
}

// Fire-group edits are ordinary zero-cost fitting transactions: they persist
// atomically without moving modules or charging the player.
const regroupedPlayer = capablePlayer({ ownedShips: ['wayfarer'], dockedAt: 'helix' });
const regroupedDraft = clone(regroupedPlayer.outfitting.loadouts.wayfarer);
const regroupedMount = HULL_HARDPOINTS.wayfarer.guns[0];
const regroupedBeforeCredits = regroupedPlayer.credits;
regroupedDraft.fireGroups.assignments[regroupedMount.id] = 'B';
const regroupedQuote = quoteOutfitting(regroupedPlayer, 'wayfarer', regroupedDraft);
assert.equal(regroupedQuote.ok, true, 'valid fire-group edit receives a fitting quote');
assert.equal(regroupedQuote.netCost, 0, 'fire-group edit is free');
assert.equal(commitOutfitting(regroupedPlayer, regroupedQuote).ok, true, 'fire-group edit commits');
assert.equal(regroupedPlayer.outfitting.loadouts.wayfarer.fireGroups.assignments[regroupedMount.id], 'B');
assert.equal(regroupedPlayer.credits, regroupedBeforeCredits, 'fire-group edit does not change credits');

for (const item of [...Object.values(OUTFIT_ITEMS),...Object.values(WEAPONS)])
    for (const field of ['size','sizes','compatibleSizes','sizeCompatibility','mountSize'])
        assert.ok(!Object.hasOwn(item,field), item.id + ' advertises obsolete ' + field);

// Guns and launchers have dedicated bays. Utility gear shares its own generic bays.
const gunBay = HULL_HARDPOINTS.wayfarer.guns[0];
const sharedUtilityBay = HULL_HARDPOINTS.wayfarer.utility[0];
assert.equal(gunBay.size, undefined);
assert.equal(sharedUtilityBay.size, undefined);
assert.equal(itemFitsMount('ripper', gunBay), true);
assert.equal(itemFitsMount('pulse-mk2', gunBay), true);
assert.equal(itemFitsMount('torpedo-launcher', gunBay), false);
assert.equal(itemFitsMount('capital-shield-generator', gunBay), false);
assert.equal(itemFitsMount('sustained-reactor', sharedUtilityBay), true);
assert.equal(itemFitsMount('cargo-pods', sharedUtilityBay), true);
assert.equal(itemFitsMount('pulse-mk2', sharedUtilityBay), false);

const player = capablePlayer({ ownedShips: ['wayfarer'], dockedAt: 'rook' });
for (const port of ['helix', 'rook', 'vesper', 'azure'])
    assert.ok(OUTFIT_ITEM_IDS.some((id) => !itemAvailable(player, id, port)), `${port} has a specialized stock gap`);
const stockedAtVesper = capablePlayer({
    shipId: 'wayfarer', ownedShips: ['wayfarer'], dockedAt: 'vesper',
    outfitting: { ...createOutfittingState(['wayfarer']), locker: { ripper: 1 } },
});
const vesperDraft = clone(stockedAtVesper.outfitting.loadouts.wayfarer);
vesperDraft.guns[0] = 'ripper';
assert.equal(validateLoadout(stockedAtVesper, 'wayfarer', vesperDraft).ok, true, 'owned unavailable stock still fits');
const vesperQuote = quoteOutfitting(stockedAtVesper, 'wayfarer', vesperDraft);
assert.equal(vesperQuote.ok, true);
assert.deepEqual(vesperQuote.purchases, {}, 'local stock restriction only blocks purchases');
const noOutfittingService = capablePlayer({ shipId: 'wayfarer', ownedShips: ['wayfarer'], dockedAt: 'shardbelt' });
assert.equal(quoteOutfitting(noOutfittingService, 'wayfarer', noOutfittingService.outfitting.loadouts.wayfarer).code, 'service-unavailable');
assert.equal(quoteOutfitting(player, 'wayfarer', player.outfitting.loadouts.wayfarer, { locationId: 'helix' }).code, 'location-mismatch', 'a location override cannot shop at another dock');

const empty = {
    guns: [null, null], launchers: [null], turrets: [null],
    power: [], drive: [], defense: [], utility: [null, null, null], mountSchema: 5,
};
const duplicateDraft = {
    guns: [null, null], launchers: [null],
    turrets: ['pdc', 'pdc', null, null],
    power: [], drive: [], defense: [],
    utility: ['cargo-pods', 'cargo-pods', null, null, null, null],
    mountSchema: 5,
};
const atlasPlayer = capablePlayer({ shipId: 'atlas', ownedShips: ['atlas'], outfitting: createOutfittingState(['atlas']) });
assert.equal(validateLoadout(atlasPlayer, 'atlas', duplicateDraft).ok, true, 'duplicate guns and cargo pods are legal');
const uniqueDraft = {
    guns: [null, null], launchers: [null], turrets: [null, null, null, null],
    power: [], drive: [], defense: [], utility: ['radar-mk2', 'radar-mk2', null, null, null, null], mountSchema: 5,
};
assert.equal(validateLoadout(atlasPlayer, 'atlas', uniqueDraft).code, 'duplicate-unique-module');

const energyHungry = {
    ...empty,
    guns: ['ripper', 'ripper'],
    launchers: ['seeker-launcher'],
    utility: ['engine-mk2', 'shield-mk2', 'salvage-mk2'],
};
assert.equal(validateLoadout(player, 'wayfarer', energyHungry).ok, true, 'high-drain weapons are legal fits and constrained by the flight capacitor');
// The mounts are the fitting limit. This fit fills every bay a Wayfarer has,
// including the heaviest modules in them, and must be legal: nothing is refused
// for weighing too much.
const fullBays = {
    ...empty,
    guns: ['ripper', 'ripper'],
    launchers: ['seeker-launcher'],
    utility: ['engine-mk2', 'armor-mk2', 'capacitor-bank'],
    turrets: ['tracking-turret'],
};
const fullBayCheck = validateLoadout(player, 'wayfarer', fullBays);
assert.equal(fullBayCheck.ok, true, 'a full bay of heavy modules is legal');
assert.equal(fullBayCheck.errors.some((error) => error.code === 'mass-over-budget'), false);
assert.equal(fullBayCheck.usage.mass, undefined, 'fitted mass is no longer tracked');
assert.equal(fullBayCheck.usage.massLimit, undefined);
const cargoInvalid = validateLoadout(player, { shipId: 'wayfarer' }, empty);
assert.equal(cargoInvalid.code, 'unknown-ship');
assert.equal(validateLoadout(player, 'wayfarer', empty, { cargoMass: 33 }).code, 'cargo-over-capacity');
assert.equal(validateLoadout(player, 'wayfarer', { ...empty, utility: ['cargo-pods', null] }, { cargoMass: 49 }).ok, true);
assert.equal(validateLoadout(player, 'wayfarer', { ...empty, utility: ['cargo-pods', null] }, { cargoMass: 53 }).code, 'cargo-over-capacity');

// Quotes are pure: they do not spend credits or mutate the player, and the
// same input produces the same deterministic transaction object.
const before = clone(player);
const fit = {
    ...empty,
    guns: ['ripper', 'ripper'],
    launchers: ['seeker-launcher'],
};
const quoteA = quoteOutfitting(player, 'wayfarer', fit);
const quoteB = quoteOutfitting(player, 'wayfarer', fit);
assert.equal(quoteA.ok, true);
assert.deepEqual(quoteA, quoteB, 'quote is deterministic');
assert.deepEqual(player, before, 'quote does not mutate player state');
assert.deepEqual(quoteA.purchases, { ripper: 2 }, 'two unowned duplicate guns are staged as two purchases');
assert.equal(quoteA.netCost, OUTFIT_ITEMS.ripper.price * 2);
assert.equal(quoteA.creditsAfter, player.credits - quoteA.netCost);
const committed = commitOutfitting(player, quoteA);
assert.equal(committed.ok, true);
assert.equal(player.credits, before.credits - quoteA.netCost);
assert.deepEqual(installedCounts(player, 'wayfarer').ripper, 2);
assert.equal(player.outfitting.locker.ripper, undefined, 'installed copies are not left in locker');
assert.ok(player.equipment.includes('ripper'), 'canonical compatibility projection includes installed item');
assert.ok(player.equipment.includes('beam-emitter'), 'projection includes factory gauss copy');

// A paid module can be uninstalled and sold in one Apply. Factory-bound
// starter gear may move to the locker, but it never becomes a credit source.
const removeAndSell = quoteOutfitting(player, 'wayfarer', createOutfittingState(['wayfarer']).loadouts.wayfarer, { sales: { ripper: 2 } });
assert.equal(removeAndSell.ok, true, 'remove + sell is one valid staged transaction');
assert.equal(removeAndSell.sellable.ripper, 2);
assert.equal(removeAndSell.resale, Math.round(OUTFIT_ITEMS.ripper.price * 2 * RESALE_RATE));
assert.equal(quoteOutfitting(player, 'wayfarer', fit, { sales: { 'beam-emitter': 1 } }).ok, true, 'ordinary starting beams can be sold while a sustained weapon stays fitted');

// Removing an installed module returns it to the locker; selling that locker
// copy yields exactly 70% of its price and remains atomic.
const remove = quoteOutfitting(player, 'wayfarer', createOutfittingState(['wayfarer']).loadouts.wayfarer);
assert.equal(remove.ok, true);
assert.equal(remove.lockerAfter.ripper, 2);
assert.equal(remove.resale, 0);
const removed = commitOutfitting(player, remove);
assert.equal(removed.ok, true);
assert.equal(quoteOutfitting(player, 'wayfarer', player.outfitting.loadouts.wayfarer, { sales: { 'beam-emitter': 1 } }).code, 'not-enough-stock-to-sell', 'installed modules cannot be sold without uninstalling');
const sale = quoteOutfitting(player, 'wayfarer', player.outfitting.loadouts.wayfarer, { sales: { ripper: 2 } });
assert.equal(sale.ok, true);
assert.equal(sale.resale, Math.round(OUTFIT_ITEMS.ripper.price * 2 * RESALE_RATE));
assert.equal(sale.netCost, -sale.resale);
assert.equal(commitOutfitting(player, sale).ok, true);
assert.equal(player.outfitting.locker.ripper, undefined);

const poor = capablePlayer({ credits: 1, dockedAt: 'rook', ownedShips: ['wayfarer'], outfitting: createOutfittingState(['wayfarer']) });
assert.equal(quoteOutfitting(poor, 'wayfarer', fit).code, 'insufficient-credits');
const stalePlayer = capablePlayer({ dockedAt: 'rook', ownedShips: ['wayfarer'] });
const staleQuote = quoteOutfitting(stalePlayer, 'wayfarer', fit);
stalePlayer.credits -= 1;
assert.equal(commitOutfitting(stalePlayer, staleQuote).code, 'stale-quote');

// A schema-6 career keeps every known legacy module either fitted on the
// current hull or counted in the locker, seeds factory modules on every owned
// hull, and retains standard gauss access.
const legacyPlayer = {
    shipId: 'wayfarer',
    ownedShips: ['wayfarer', 'talon'],
    equipment: ['shield-mk2', 'pulse-mk2', 'cargo-pods', 'engine-mk2', 'pdc-cluster', 'pdc-cluster'],
    weaponId: 'gauss',
};
const migrated = migrateLegacyOutfitting(legacyPlayer);
assert.equal(migrated.loadouts.wayfarer.guns.filter((id) => id === 'beam-emitter').length, 1);
assert.ok(migrated.loadouts.wayfarer.guns.includes('pulse-cannon-t2'), 'a legacy weapon stays fitted alongside the factory beams');
assert.equal(migrated.loadouts.talon.guns.includes('gauss-cannon'), true);
assert.equal((migrated.locker.pdc ?? 0) + migrated.loadouts.wayfarer.turrets.filter((id) => id === 'pdc').length, 2);
assert.ok(migrated.loadouts.wayfarer.utility.includes('engine-mk2'));
assert.ok(migrated.loadouts.wayfarer.utility.includes('shield-mk2'));
assert.ok(migrated.loadouts.wayfarer.utility.includes('cargo-pods'));
const normalizedMigrated = normalizeOutfitting({ ...legacyPlayer, outfitting: migrated });
assert.deepEqual(normalizedMigrated.loadouts.talon.fireGroups.activeGroup, 'A');
const projection = projectLegacyEquipment({ ...legacyPlayer, outfitting: migrated }, migrated);
assert.ok(projection.includes('pulse-cannon-t2'));
assert.ok(projection.includes('beam-emitter'));
assert.ok(projection.includes('pdc'));
assert.ok(projection.includes('pdc-cluster'));

const aliasCollision = migrateLegacyOutfitting({
    shipId: 'wayfarer', ownedShips: ['wayfarer'], equipment: ['pdc', 'pdc-cluster'], weaponId: 'pulse',
});
assert.equal(
    (aliasCollision.locker.pdc ?? 0) + aliasCollision.loadouts.wayfarer.turrets.filter((id) => id === 'pdc').length,
    1,
    'canonical and historical spellings of one module are not double-counted',
);

const weaponOnlyMigration = migrateLegacyOutfitting({
    shipId: 'wayfarer', ownedShips: ['wayfarer'], equipment: [], weaponId: 'pdc',
});
assert.equal(
    weaponOnlyMigration.loadouts.wayfarer.turrets.includes('pdc') || (weaponOnlyMigration.locker.pdc ?? 0) > 0,
    true,
    'legacy active paid weapon is retained even when equipment array omitted it',
);

const hydrated = hydrateSave({
    version: 6,
    player: {
        shipId: 'wayfarer', ownedShips: ['wayfarer', 'talon'], dockedAt: 'helix', position: [0, 0, 0],
        credits: 50000, equipment: ['pdc-cluster', 'engine-mk2'], weaponId: 'gauss',
    },
    world: { seed: 42 },
});
assert.equal(hydrated.version, SAVE_VERSION);
assert.equal(hydrated.player.outfitting.schema, OUTFITTING_SCHEMA);
assert.ok(
    [...hydrated.player.outfitting.loadouts.wayfarer.guns, ...hydrated.player.outfitting.loadouts.wayfarer.launchers]
        .filter(Boolean).map(equipmentBaseId).includes('beam-emitter'),
    'the active hull keeps a factory beam after legacy gear migration',
);
assert.deepEqual(hydrated.player.ownedShips, ['wayfarer'], 'fleet-era careers retain only their active hull');
assert.equal(hydrated.player.outfitting.loadouts.talon, undefined, 'discarded hull loadout is removed');
assert.equal(hydrated.player.credits, 50000 + SHIPS.talon.price * .5, 'discarded Talon is compensated at half base value');
assert.ok(hydrated.player.equipment.includes('pdc-cluster'), 'legacy PDC spelling remains in the compatibility projection');
assert.ok(hydrated.player.equipment.includes('engine-mk2'), 'legacy utility gear remains in the compatibility projection');

// Legacy active weapon ids keep Pulse Mk II distinct from the base pulse
// implementation. A mounted Mk II must project back to its old id, including
// when callers explicitly request group A/B rather than the saved active group.
const activeMk2 = migrateLegacyOutfitting({
    shipId: 'wayfarer', ownedShips: ['wayfarer'], equipment: [], weaponId: 'pulse-mk2',
});
assert.ok(activeMk2.loadouts.wayfarer.guns.includes('pulse-cannon-t2'), 'active-only pulse-mk2 survives migration as a fitted weapon');
const mountedMk2 = capablePlayer({shipId:'talon',ownedShips:['talon'],
    outfitting: createOutfittingState(['talon']),
});
mountedMk2.outfitting.loadouts.talon.guns[2] = 'pulse-mk2';
mountedMk2.outfitting.loadouts.talon.fireGroups.activeGroup = 'B';
for (const mount of HULL_HARDPOINTS.talon.guns)
    mountedMk2.outfitting.loadouts.talon.fireGroups.assignments[mount.id] = 'A';
mountedMk2.outfitting.loadouts.talon.fireGroups.assignments['talon-gun-2'] = 'B';
assert.equal(projectLegacyWeaponId(mountedMk2, 'talon'), 'pulse');
assert.equal(projectLegacyWeaponId(mountedMk2, 'talon', 'B'), 'pulse');

// A full legacy gun rack cannot evict factory baseline ownership. Unmounted
// copies are mirrored in the ordinary locker and the factory-only ledger, so
// they remain usable but can never be sold for credits; paid gear stays counted.
const fullLegacy = migrateLegacyOutfitting({
    shipId: 'wayfarer', ownedShips: ['wayfarer'],
    equipment: ['pdc-cluster', 'pdc-cluster', 'pulse-mk2', 'seeker-launcher'],
    weaponId: 'pulse-mk2',
});
assert.ok(fullLegacy.loadouts.wayfarer.guns.includes('beam-emitter'), 'current hull receives the compatible baseline');
assert.equal(fullLegacy.locker.pdc,1,'extra legacy PDC remains usable');
assert.equal(fullLegacy.factoryLocker.pdc??0,0,'paid PDC remains sellable');
assert.ok(fullLegacy.loadouts.wayfarer.guns.includes('pulse-cannon-t2'), 'the active paid pulse-mk2 remains fitted');
assert.equal(fullLegacy.factoryLocker['gauss-cannon'] ?? 0, 1, 'legacy gauss remains bound in storage');

// Unknown sidecar ids are intentionally opaque to fitting, but remain visible
// to the old flat-equipment boundary after normalization/projection.
const unknownSidecar = createOutfittingState(['wayfarer']);
unknownSidecar.legacyEquipment = ['future-module-x'];
const sidecarPlayer = capablePlayer({ outfitting: unknownSidecar });
assert.ok(projectLegacyEquipment(sidecarPlayer, unknownSidecar).includes('future-module-x'));
const migratedUnknown = migrateLegacyOutfitting({
    shipId: 'wayfarer', ownedShips: ['wayfarer'], equipment: ['future-module-x'],
});
assert.ok(projectLegacyEquipment({ ...sidecarPlayer, outfitting: migratedUnknown }, migratedUnknown).includes('future-module-x'));

// Only a schema-1 canonical object with object-shaped lockers/loadouts is
// trusted. Malformed canonical data falls back to the legacy equipment path.
for (const malformed of [
    { schema: 1, locker: [], loadouts: {} },
    { schema: 1, locker: {}, loadouts: [] },
    { schema: 1, locker: {}, loadouts: { wayfarer: [] } },
    { schema: 99, locker: {}, loadouts: {} },
]) {
    const malformedPlayer = capablePlayer({ equipment: ['pdc-cluster'], outfitting: malformed });
    const normalized = normalizeOutfitting(malformedPlayer);
    assert.ok(normalized.loadouts.wayfarer.turrets.includes('pdc'), `malformed canonical data migrates (${JSON.stringify(malformed)})`);
}

// Quotes carry a normalized request and a full stale-context snapshot. Commit
// always re-prices/re-validates that request, never mutable derived fields.
const contextDraft = clone(createOutfittingState(['wayfarer']).loadouts.wayfarer);
contextDraft.turrets[0] = 'pdc';
const contextPlayer = () => capablePlayer({
    dockedAt: 'rook', cargo: { ore: 2 }, sealedCargo: ['sealed'], cargoMass: 2,
    guildRep: { bounty: 2, merchant: 2, mining: 2, salvage: 2 }, legacyEquipment: [],
});
const contextQuote = quoteOutfitting(contextPlayer(), 'wayfarer', contextDraft, { locationId: 'rook', cargoMass: 2 });
assert.equal(contextQuote.ok, true);
assert.deepEqual(contextQuote.request.loadout, contextQuote.loadout, 'quote stores normalized request');
assert.equal(contextQuote.context.locationId, 'rook');
assert.equal(contextQuote.context.cargoMass, 2);
const tamperedDerivedPlayer = contextPlayer();
const tamperedDerived = quoteOutfitting(tamperedDerivedPlayer, 'wayfarer', contextDraft, { locationId: 'rook', cargoMass: 2 });
tamperedDerived.netCost = -999999;
tamperedDerived.afterState.loadouts.wayfarer.guns[0] = null;
assert.equal(commitOutfitting(tamperedDerivedPlayer, tamperedDerived).ok, true, 'commit ignores mutable derived quote fields');
assert.equal(tamperedDerivedPlayer.credits, 100000 - OUTFIT_ITEMS.pdc.price);
assert.equal(tamperedDerivedPlayer.outfitting.loadouts.wayfarer.turrets[0], 'pdc');

const assertContextStale = (mutate, label) => {
    const stale = contextPlayer();
    const quote = quoteOutfitting(stale, 'wayfarer', contextDraft, { locationId: 'rook', cargoMass: 2 });
    mutate(stale);
    assert.equal(commitOutfitting(stale, quote).code, 'stale-quote', label);
};
assertContextStale((p) => { p.credits -= 1; }, 'credits are stale');
assertContextStale((p) => { p.outfitting.locker.pdc = 1; }, 'outfitting is stale');
assertContextStale((p) => { p.shipId = 'talon'; }, 'current ship is stale');
assertContextStale((p) => { p.ownedShips = ['wayfarer', 'talon']; }, 'owned ships are stale');
assertContextStale((p) => { p.guildRank.bounty += 1; }, 'guild rank is stale');
assertContextStale((p) => { p.guildRep.bounty += 1; }, 'guild rep is stale');
assertContextStale((p) => { p.cargo.ore += 1; }, 'raw cargo is stale');
assertContextStale((p) => { p.sealedCargo.push('another'); }, 'sealed cargo is stale');
assertContextStale((p) => { p.cargoMass += 1; }, 'cargo mass is stale');
assertContextStale((p) => { p.equipment.push('future-module-x'); }, 'legacy equipment is stale');
const movedDock = contextPlayer();
const movedDockQuote = quoteOutfitting(movedDock, 'wayfarer', contextDraft, { locationId: 'rook', cargoMass: 2 });
movedDock.dockedAt = 'helix';
assert.equal(commitOutfitting(movedDock, movedDockQuote).code, 'stale-quote');
const undocked = contextPlayer();
const undockedQuote = quoteOutfitting(undocked, 'wayfarer', contextDraft, { locationId: 'rook', cargoMass: 2 });
delete undocked.dockedAt;
assert.equal(commitOutfitting(undocked, undockedQuote).code, 'not-docked');

// Corrupted schema-6 equipment values are normalized at hydration instead of
// reaching array-only compatibility code. An active weapon stored separately
// still migrates into canonical stock.
const malformedEquipmentSave = hydrateSave({
    version: 6,
    player: {
        shipId: 'wayfarer', ownedShips: ['wayfarer'], dockedAt: 'rook', position: [0, 0, 0],
        equipment: { broken: true }, weaponId: 'pulse-mk2',
    },
    world: { seed: 77 },
});
assert.ok(Array.isArray(malformedEquipmentSave.player.equipment));
const malformedEquipmentIds = [
    ...LOADOUT_KEYS.flatMap((key) => malformedEquipmentSave.player.outfitting.loadouts.wayfarer[key]),
    ...Object.keys(malformedEquipmentSave.player.outfitting.locker),
].filter(Boolean).map(id=>OUTFIT_ITEMS[id]);
assert.ok(malformedEquipmentIds.some(item=>item?.baseId==='pulse-cannon'&&item.tier===2), 'malformed flat equipment cannot erase an independently saved active weapon');

// A complete factory ledger is required before saved flags are trusted. An
// empty/malformed ledger must not turn a paid duplicate starter gun into
// unsellable factory stock.
const duplicatePulseState = createOutfittingState(['wayfarer']);
duplicatePulseState.loadouts.wayfarer.guns = ['pulse-cannon', 'pulse-cannon', 'gauss-cannon'];
duplicatePulseState.factory.wayfarer = {};
const duplicatePulsePlayer = capablePlayer({
    ownedShips: ['wayfarer'],
    dockedAt: 'rook',
    outfitting: duplicatePulseState,
});
normalizeOutfitting(duplicatePulsePlayer);
const sellPaidPulseDraft = clone(duplicatePulsePlayer.outfitting.loadouts.wayfarer);
sellPaidPulseDraft.guns[1] = null;
const sellPaidPulse = quoteOutfitting(duplicatePulsePlayer, 'wayfarer', sellPaidPulseDraft, { sales: { 'pulse-cannon': 1 } });
assert.equal(sellPaidPulse.ok, true, 'a second legacy pulse copy remains paid and sellable');
assert.equal(sellPaidPulse.sellable['pulse-cannon'], 1);

const shortFactoryLedgerState = createOutfittingState(['wayfarer']);
shortFactoryLedgerState.loadouts.wayfarer.guns = ['pulse-cannon', 'pulse-cannon', 'gauss-cannon'];
shortFactoryLedgerState.factory.wayfarer.guns = [true];
const shortFactoryLedgerPlayer = capablePlayer({
    ownedShips: ['wayfarer'], dockedAt: 'rook', outfitting: shortFactoryLedgerState,
});
normalizeOutfitting(shortFactoryLedgerPlayer);
const shortLedgerDraft = clone(shortFactoryLedgerPlayer.outfitting.loadouts.wayfarer);
shortLedgerDraft.guns[1] = null;
assert.equal(
    quoteOutfitting(shortFactoryLedgerPlayer, 'wayfarer', shortLedgerDraft, { sales: { 'pulse-cannon': 1 } }).ok,
    true,
    'short factory flag arrays are not trusted as a complete ownership ledger',
);

// The old factory locker was shared across a fleet and could not attribute
// copies to hulls. Once the fleet collapses, untraceable excess factory gear
// must not become free stock on the retained ship.
const fleetFactoryState = createOutfittingState(['wayfarer', 'talon']);
fleetFactoryState.locker['pulse-cannon'] = 5;
fleetFactoryState.factoryLocker['pulse-cannon'] = 5;
const collapsedFactory = collapseOutfittingToSingleShip({
    shipId: 'wayfarer',
    ownedShips: ['wayfarer', 'talon'],
    equipment: [],
    outfitting: fleetFactoryState,
}, 'wayfarer');
assert.equal(collapsedFactory.factoryLocker['pulse-cannon'] ?? 0, 1, 'one legacy factory pulse remains available alongside the new beam fit');
assert.equal(collapsedFactory.locker['pulse-cannon'] ?? 0, 1, 'extra fleet factory copies beyond one are discarded');

const staleHullState = createOutfittingState(['wayfarer', 'talon']);
staleHullState.loadouts.talon.guns[0] = 'ripper';
staleHullState.factory.talon.guns[0] = false;
const staleHullCollapse = collapseOutfittingToSingleShip({
    shipId: 'wayfarer', ownedShips: ['wayfarer'], equipment: [], outfitting: staleHullState,
}, 'wayfarer');
assert.equal(staleHullCollapse.locker.ripper, undefined, 'an unowned stale hull cannot grant paid modules during fleet collapse');

// Shape-valid canonical data may still contain a damaged empty fit. Preserve
// a known module from the legacy compatibility projection as paid locker stock.
const damagedCanonicalPlayer = capablePlayer({
    ownedShips: ['wayfarer'],
    equipment: ['pdc-cluster'],
    outfitting: {
        schema: 1,
        locker: {},
        factoryLocker: {},
        loadouts: { wayfarer: { guns: [null, null, null], launchers: [null], drive: [null], defense: [null], utility: [null, null] } },
        factory: { wayfarer: { guns: [false, false, false], launchers: [false], drive: [false], defense: [false], utility: [false, false] } },
    },
});
normalizeOutfitting(damagedCanonicalPlayer);
assert.equal(damagedCanonicalPlayer.outfitting.locker.pdc, 1, 'legacy projection repairs semantically damaged canonical equipment');
const activeWeaponDamagedCanonical = capablePlayer({
    ownedShips: ['wayfarer'],
    equipment: [],
    weaponId: 'pdc',
    outfitting: clone(damagedCanonicalPlayer.outfitting),
});
delete activeWeaponDamagedCanonical.outfitting.locker.pdc;
normalizeOutfitting(activeWeaponDamagedCanonical);
assert.equal(activeWeaponDamagedCanonical.outfitting.locker.pdc, 1, 'active paid weapon repairs an otherwise empty canonical projection');

const directActiveSale = capablePlayer({
    shipId: 'wayfarer', ownedShips: ['wayfarer'], dockedAt: 'rook', weaponId: 'pdc',
    outfitting: createOutfittingState(['wayfarer']),
});
directActiveSale.outfitting.loadouts.wayfarer.turrets[0] = 'pdc';
directActiveSale.outfitting.factory.wayfarer.turrets[0] = false;
directActiveSale.outfitting.loadouts.wayfarer.fireGroups.activeGroup = 'B';
directActiveSale.equipment = projectLegacyEquipment(directActiveSale, directActiveSale.outfitting);
const directActiveSaleDraft = clone(directActiveSale.outfitting.loadouts.wayfarer);
directActiveSaleDraft.turrets[0] = null;
const directActiveSaleQuote = quoteOutfitting(directActiveSale, 'wayfarer', directActiveSaleDraft, { sales: { pdc: 1 } });
assert.equal(commitOutfitting(directActiveSale, directActiveSaleQuote).ok, true);
assert.notEqual(directActiveSale.weaponId, 'pdc', 'direct commit refreshes the active weapon projection');
normalizeOutfitting(directActiveSale);
assert.equal(directActiveSale.outfitting.locker.pdc, undefined, 'a sold active weapon cannot be resurrected by normalization');

for (const badCredits of ['bad', NaN, -1]) {
    const corrupt = capablePlayer({ credits: badCredits, ownedShips: ['wayfarer'], dockedAt: 'rook', outfitting: createOutfittingState(['wayfarer']) });
    assert.equal(quoteOutfitting(corrupt, 'wayfarer', corrupt.outfitting.loadouts.wayfarer).code, 'invalid-credits');
}

// Current-schema saves are also normalized defensively: a malformed v9 fleet
// is bought back once, while legacy null durability and nonnumeric versions
// follow the conservative migration path.
const malformedV9Fleet = hydrateSave({
    version: SAVE_VERSION,
    player: {
        shipId: 'wayfarer', ownedShips: ['wayfarer', 'talon'], dockedAt: 'helix', position: [0, 0, 0],
        hull: 185, shield: 90, energy: 72, credits: 50000, outfitting: createOutfittingState(['wayfarer', 'talon']),
    },
    world: { seed: 90 },
});
assert.deepEqual(malformedV9Fleet.player.ownedShips, ['wayfarer']);
assert.equal(malformedV9Fleet.player.credits, 50000 + SHIPS.talon.price * .5, 'malformed v9 fleet receives the same half-value buyback');

const nullDurability = hydrateSave({
    version: 8,
    player: { shipId: 'wayfarer', ownedShips: ['wayfarer'], dockedAt: 'helix', position: [0, 0, 0], hull: null, armor: null },
    world: { seed: 91 },
});
assert.equal(nullDurability.player.hull, 185, 'null legacy durability falls back to the full combined hull');

const badVersion = hydrateSave({
    version: 'bad',
    player: { shipId: 'wayfarer', ownedShips: ['wayfarer', 'talon'], dockedAt: 'helix', position: [0, 0, 0], hull: 100, armor: 85, credits: 50000 },
    world: { seed: 92 },
});
assert.equal(badVersion.player.hull, 185);
assert.equal(badVersion.player.credits, 50000 + SHIPS.talon.price * .5);
assert.deepEqual(badVersion.player.ownedShips, ['wayfarer']);

const freshFromNull = hydrateSave(null);
assert.equal(freshFromNull.version, SAVE_VERSION);
assert.deepEqual(freshFromNull.player.ownedShips, ['wayfarer']);

const malformedResources = hydrateSave({
    version: SAVE_VERSION,
    player: {
        shipId: 'wayfarer', ownedShips: ['wayfarer'], dockedAt: 'helix', position: [0, 0, 0],
        fuel: 'broken', shield: null, hull: 'broken', energy: 'broken', missiles: 'broken',
        outfitting: createOutfittingState(['wayfarer']),
    },
    world: { seed: 93 },
});
assert.equal(Object.hasOwn(malformedResources.player, 'fuel'), false, 'fuel is gone');
for (const key of ['shield', 'hull', 'energy', 'missiles'])
    assert.equal(Number.isFinite(malformedResources.player[key]), true, `${key} is repaired to a finite current resource`);
assert.equal(malformedResources.player.hull, 200);
assert.equal(malformedResources.player.energy, 60);

const malformedTransforms = hydrateSave({
    version: SAVE_VERSION,
    player: {
        shipId: 'wayfarer', ownedShips: ['wayfarer'], dockedAt: 'bogus', lastDockedAt: 'bogus',
        position: [0], velocity: [0], angularVelocity: [0, 0, 0, 0], rotation: null,
        credits: 'Infinity', outfitting: createOutfittingState(['wayfarer']),
    },
    world: { seed: 94 },
});
assert.equal(malformedTransforms.player.position.length, 3);
assert.equal(malformedTransforms.player.velocity.length, 3);
assert.equal(malformedTransforms.player.angularVelocity.length, 3);
assert.deepEqual(malformedTransforms.player.rotation, [0, 0, 0, 1]);
assert.equal(malformedTransforms.player.credits, 0);
assert.equal(malformedTransforms.player.dockedAt, undefined);
assert.equal(malformedTransforms.player.lastDockedAt, 'helix');

const invalidLegacyDock = hydrateSave({
    version: 3,
    player: {
        shipId: 'wayfarer', ownedShips: ['wayfarer'], dockedAt: 'bogus', lastDockedAt: 'bogus',
        position: [5000, 5000, 5000], velocity: [0, 0, 0], angularVelocity: [0, 0, 0], rotation: [0, 0, 0, 1],
    },
    world: { seed: 95 },
});
assert.equal(invalidLegacyDock.player.position.length, 3, 'an invalid pre-v4 dock falls back safely during position migration');

console.log('all outfitting assertions passed');
