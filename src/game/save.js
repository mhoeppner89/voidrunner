import {fighterWearSnapshot} from './fighterWear.js';
import {normalizeCaptains} from './captains.js';
import {normalizePatrolNegotiation} from './patrolRecords.js';
import {restorePilotLog} from './pilotLog.js';
import { reportSave } from './saveStatus.js';
import { RECHARTED_GATES } from './sectorLocations.js';
import {locationTargetable, resolveLocationId} from './locationTargets.js';
import {validFleet} from './fleet.js';
import {restoreWarrant,validBattle} from './warrantPlan.js';
import {shipModel} from './shipInstances.js';
import {normalizeWing, emptyWing} from './careerCrew.js';
import {restoreFrontier} from './frontier.js';
import { CAREER_KEY, SETTINGS_KEY, TURRET_TEST_KEY, DRONE_TEST_KEY, REGULARS_TEST_KEY, landingPreviewKey, inventoryBackupKey, droneBackupKey } from './storageKeys.js';
export { SETTINGS_KEY } from './storageKeys.js';
import { defaultControllerBindings, normalizeControllerBindings } from './controllerBindings.js';
import {normalizeExploration} from './explorationData.js';
import {normalizeDistress} from './distressData.js';
import {createMarketEvents, restoreMarketEvents} from './marketEvents.js';
import {restoreSideStories} from './sideStories.js';
import {normalizeRegulars} from './barRegulars.js';
import {normalizeDeeds} from './worldDeeds.js';
import {normalizeCareerLoot} from './careerLoot.js';
import {normalizePaintDesign} from './paintDesign.js';
import {FLEET_PAINTS} from './fleetPaintCatalog.js';
import {normalizeEquipmentInventory,registerInventoryDefinitions,captureEquipmentAmmo,createEquipmentRecord} from './equipmentInventory.js';
import {migrateFactionReputation,migrateFactionTags} from './factions.js';
import { createInitialMarket, normalizeMarketIntel, refreshAllPrices } from './economy.js';
import { DEFAULT_NAV_LOCATION_BY_SYSTEM, DOCK_LOCATION_IDS, LOCATIONS, MISSION_LOCATION_IDS, SHIPS, commodityIds, navLocationIdsForSystem } from './data.js';
import { SYSTEM_IDS, getRoute, hasSystem, routeAvailable } from './galaxy.js';
import { addMemberOffers, pinWarrant, refreshMissionOffers } from './missions.js';
import { postedBoardsJSON, trackNewBoards } from './missionOfferRefresh.js';
import { normalizeRaceRecord } from './racing.js';
import { clamp } from './random.js';
import { getEffectiveShipStats } from './shipStats.js';
import { AMMO_CAPACITY, LEGACY_GUN_AMMO, WEAPON_ORDER, WEAPONS, LAUNCHERS, launcherIdForOutfit, mountedLauncherEntries, normalizeLauncherMagazines } from './weapons.js';
import { BASE_OUTFIT_ITEMS, HULL_HARDPOINTS, legacySharedGunCount, usesSharedWeaponMounts, sharedWeaponEntries, outfitSlotValues, canonicalOutfitId,collapseOutfittingToSingleShip, createOutfittingState, normalizeOutfitting, projectLegacyEquipment, projectLegacyWeaponId } from './outfitting.js';
import { combinedHullIntegrity, normalizeEnergy } from './combatResources.js';
import {retirePaulContracts,LOCAL_CONTRACT_CATALOG} from './localContracts.js';
import {normalizeStory,HOME,WRECKS} from './storyCampaign.js';
import { normalizeQuestStates } from './quests.js';
import { startTutorialCampaign, migrateTutorialCampaign, tutorialGateOpen } from './tutorialCampaign.js';
import { normalizeDroneFleet } from './droneData.js';
import { normalizeActiveSortie, normalizeSortieHistory } from './careerMetrics.js';
const positive=value=>Number.isFinite(value)?Math.max(0,value):0;
function normalizeMemoryArrival(raw){
    return raw && ['hunters','rival'].includes(raw.kind) && hasSystem(raw.system) && Number.isFinite(raw.at)
        ? {kind:raw.kind,system:raw.system,at:positive(raw.at)} : null;
}
export function normalizeRival(raw) {
    if(!raw || typeof raw.callsign!=='string' || !raw.callsign.trim() || !Object.hasOwn(SHIPS,raw.hull)
        || !['ace','veteran'].includes(raw.tier) || !['steady','timid','flamboyant','aggressive'].includes(raw.temperament)
        || !hasSystem(raw.lastSystem) || LOCATIONS[raw.zone]?.systemId!==raw.lastSystem
        || !['killed-player','fled','player-ran'].includes(raw.lastKind)
        || BASE_OUTFIT_ITEMS[raw.gun?.baseId]?.category!=='gun')return null;
    const g=raw.gun,a=raw.active;
    const vector=(v,n)=>Array.isArray(v) && v.length===n && v.every(Number.isFinite) ? [...v] : undefined;
    const active=a && hasSystem(a.system) && Array.isArray(a.position) && a.position.length===3 && a.position.every(Number.isFinite)
        && positive(a.hull)>0 ? {system:a.system,position:[...a.position],hull:a.hull,shield:positive(a.shield),
            velocity:vector(a.velocity,3),rotation:vector(a.rotation,4),escapeAt:Number.isFinite(a.escapeAt)?positive(a.escapeAt):undefined,
            ...fighterWearSnapshot(a),
            gunTier:positive(a.gunTier) ? Math.min(3,Math.floor(a.gunTier)) : undefined,
            playerHullDamage:positive(a.playerHullDamage),wingAlive:a.wingAlive===true,
            wingHull:Object.hasOwn(SHIPS,a.wingHull)?a.wingHull:undefined,wingPaint:typeof a.wingPaint==='string'?a.wingPaint:undefined,
            wing:Array.isArray(a.wing) ? a.wing.filter(w=>typeof w?.hullId==='string' && Object.hasOwn(SHIPS,w.hullId)).slice(0,2)
                .map(w=>({hullId:w.hullId,paint:typeof w.paint==='string'?w.paint:undefined,hull:positive(w.hull),
                    shield:Number.isFinite(w.shield)?positive(w.shield):undefined,...fighterWearSnapshot(w)})) : undefined,
            missionId:typeof a.missionId==='string'?a.missionId:undefined} : null;
    return {voiceId:typeof raw.voiceId==='string' && /^[a-z0-9-]{1,80}$/.test(raw.voiceId)?raw.voiceId:null,
        voiceSeed:typeof raw.voiceSeed==='string'?raw.voiceSeed.slice(0,200):undefined,
        callsign:raw.callsign.slice(0,100),hull:raw.hull,livery:typeof raw.livery==='string'?raw.livery:'original',
        tier:raw.tier,temperament:raw.temperament,portraitIndex:Number.isInteger(raw.portraitIndex)?Math.max(0,Math.min(5,raw.portraitIndex)):undefined,
        lastKind:raw.lastKind,lastSystem:raw.lastSystem,zone:raw.zone,
        ...(Number.isFinite(raw.seenAt)&&raw.seenAt>=0?{seenAt:raw.seenAt}:{}),
        originalWarrant:typeof raw.originalWarrant==='string'?raw.originalWarrant:null,active,drive:raw.drive===true,guns:raw.guns===true,
        // Careers from before this count remember only the last escape.
        losses:Math.min(9,Number.isFinite(raw.losses) ? Math.floor(positive(raw.losses)) : raw.lastKind==='fled' ? 1 : 0),
        meetings:Math.max(1,Math.floor(positive(raw.meetings))),jumps:Math.floor(positive(raw.jumps)),
        lastReturn:raw.lastReturn==null?null:positive(raw.lastReturn),
        gun:{baseId:g.baseId,tier:Math.min(3,Math.max(1,Math.floor(positive(g.tier)))),
            rarity:['common','uncommon','rare','epic','named'].includes(g.rarity)?g.rarity:'common',
            affixes:Array.isArray(g.affixes)?g.affixes.filter(a=>typeof a==='string').slice(0,4):[],
            rolls:Array.isArray(g.rolls)?g.rolls.map(n=>Math.min(1,positive(n))).slice(0,4):[]}};
}
const previewParams = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
export const DRONE_TEST_MODE = previewParams.get('drone-test') === '1';
export const TURRET_TEST_MODE = previewParams.get('turret-test') === '1';
const landingPreviewParam = previewParams.get('dev-landing');
export const LANDING_PREVIEW_ID = DOCK_LOCATION_IDS.includes(landingPreviewParam) && LOCATIONS[landingPreviewParam]?.kind === 'station'
    ? landingPreviewParam
    : undefined;
export const SAVE_KEY = previewParams.get('test') === 'regulars' ? REGULARS_TEST_KEY
    : TURRET_TEST_MODE ? TURRET_TEST_KEY
    : DRONE_TEST_MODE ? DRONE_TEST_KEY
    : LANDING_PREVIEW_ID ? landingPreviewKey(LANDING_PREVIEW_ID)
    : CAREER_KEY;
export const INVENTORY_MIGRATION_BACKUP_KEY = inventoryBackupKey(SAVE_KEY);
export const DRONE_MIGRATION_BACKUP_KEY = droneBackupKey(SAVE_KEY);
export const SAVE_VERSION = 23;
export const STARTING_CREDITS = 3500;
const LEGACY_LOCATION_POSITIONS = {
    helix: [-14400, 1800, 12400],
    rook: [16400, 3200, 15200],
    vesper: [-20800, -2400, -18000],
    azure: [23600, -3600, -14400],
    shardbelt: [1800, -800, -19600],
    'mourning-line': [-18000, -2000, 22000],
};
// Sound starts ON at the designed listening levels: a fresh career hears the
// game (music + effects) immediately, and the AUDIO sliders are the volume /
// mute control — a lone 0 on either slider silences that bus.
// Phones default to the 30 fps battery cadence (user: save battery); Automatic
// and Smoother motion stay available for pilots who want 60. Desktops keep
// Automatic, which follows the display refresh.
const coarsePointer = () => {
    try {
        return typeof globalThis.matchMedia === 'function'
            ? globalThis.matchMedia('(pointer: coarse)').matches
            : Number(globalThis.navigator?.maxTouchPoints) > 0;
    }
    catch {
        return false;
    }
};
const defaultPowerMode = () => coarsePointer() ? 'battery' : 'auto';
// Bump when the power default changes so stored defaults migrate once.
const POWER_DEFAULT_VERSION = 2;
// Older saves stored this switch as a boolean. Only a missing preference
// should pick up the device default.
export const aimAssistMode = value => value === false || value === 'off' ? 'off'
    : value === 'enhanced' ? 'enhanced' : 'standard';

export const defaultSettings = () => ({
    music: 0.34,
    effects: 0.68,
    voices: 1,
    flightAssist: true,
    targetTracking: false,
    aimAssist: coarsePointer() ? 'enhanced' : 'standard',
    // High fidelity is the single shipping presentation. The retired Auto and
    // Low modes traded away too much resolution for inconsistent gains.
    quality: 'high',
    powerMode: defaultPowerMode(),
    powerDefault: POWER_DEFAULT_VERSION,
    fullscreenOnStart: Number(globalThis.navigator?.maxTouchPoints) > 0,
    touchScale: 1,
    controllerBindings: defaultControllerBindings(),
    controllerDeadzone: 0.13,
    controllerSensitivity: 1,
    vibration: true,
    reducedDamageEffects: false,
    easyMode: false,
    steering: 'stick',
    tiltSensitivity: 1.35,
    tiltInvertPitch: false,
    tiltInvertYaw: false,
    tiltNeutral: null,
    // German is the game's default language; English is the secondary.
    // hydrateSave merges missing settings from the defaults, so existing
    // careers migrate to German automatically.
    language: 'de',
});
export const createNewSave = (seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0, options = {}) => {
    const now = Date.now();
    const save = {
        version: SAVE_VERSION,
        createdAt: now,
        updatedAt: now,
        player: {
            systemId: 'helios-verge',
            position: [...LOCATIONS.helix.position],
            rotation: [0, 0, 0, 1],
            velocity: [0, 0, 0],
            angularVelocity: [0, 0, 0],
            throttle: 0,
            credits: STARTING_CREDITS,
            // Identity transponder only. Turning it off hides the callsign, not
            // the hull: drive heat, weapons, damage, and utility emissions still
            // create a physical sensor contact in flight.
            transponder: true,
            shield: SHIPS.wayfarer.shield,
            hull: SHIPS.wayfarer.hull,
            energy: SHIPS.wayfarer.energyCapacity,
            missiles: 0,
            launcherMagazines: {},
            activeLauncherMountId: null,
            // Active primary weapon + per-weapon ammo pools. hydrateSave
            // default-fills both for careers written before the weapon roster
            // shipped, so old saves load straight into the pulse laser.
            weaponId: 'pulse',
            ammo: Object.fromEntries(Object.entries(AMMO_CAPACITY).map(([ammoId, capacity]) => [ammoId, capacity])),
            shipId: 'wayfarer',
            ownedShips: ['wayfarer'],
            retainedFleetVersion: 1,
            fleetSchema: 2,
            storedShips: {},
            cargo: {},
            sealedCargo: [],
            equipment: [],
            // Canonical ship-local hardpoints and counted module locker. The
            // flat equipment array remains a derived compatibility projection.
            outfitting: createOutfittingState(['wayfarer']),
            mode: 'combat',
            navTargetId: 'shardbelt',
            dockedAt: 'helix',
            lastDockedAt: 'helix',
            stationPadIndex: 0,
            reputation: {concord:12,alliance:0,independents:4,pirates:-12},
            guildMembers: {},
            guildRep: {
                merchant: 0,
                bounty: 0,
                mining: 0,
                salvage: 0,
                syndicate: 0,
            },
            guildRank: {
                merchant: 0,
                bounty: 0,
                mining: 0,
                salvage: 0,
                syndicate: 0,
            },
            discovered: ['helix'],
            discoveredSystems: [...SYSTEM_IDS],
            stats: {
                kills: 0,
                trades: 0,
                mined: 0,
                salvaged: 0,
                contracts: 0,
            },
        },
        world: {
            time: 0,
            economyClock: 0,
            encounterClock: 0,
            goldHeatUntil: 0,
            market: options.arenaRun ? {} : createInitialMarket(seed),
            marketEvents: createMarketEvents(seed),
            // Sparse learned-price ledger. Ports are added by recordMarketVisit
            // only when the player has actually visited them.
            marketIntel: {},
            offers: options.arenaRun ? {} : Object.fromEntries(MISSION_LOCATION_IDS.map((locationId) => [locationId, []])),
            plannedSystemId: null,
            plannedDestinationId: null,
            pendingJump: null,
            pilotLog: [],
            discoveredRouteIds: [],
            marchTrafficCalls: [],
            depletedAsteroids: {},
            settledClaims: [],
            depletedWrecks: {},
            completedMissionIds: [],
            failedMissionIds: [],
            bountyKills: [],
            raceRecords: {},
            shardRaceLayoutVersion: 1,
            // Cleared-warrant registry: callsign → { tier, temperament, danger,
            // count, clearedAt }. The bounty board reads this to remember which
            // named pilots the player has taken down (ace kills pay bonus rep).
            registry: {},
            // Lightweight social memory. Each NPC remembers when the pilot was
            // first met and how often individual conversation topics were
            // discussed; authored dialogue stays in the location catalogue.
            npcMemory: {},
            travelRadioHeard: [], nextNeutralRadioAt: 0,
            // Mission results wait here until the next dock screen can present
            // a proper settlement docket. Entries are acknowledged and removed
            // by the player, so this queue stays short in normal play.
            missionSettlements: [],
            // The active sortie stays open through the dock service window so
            // repair, refill, drone and fitting charges appear in its debrief.
            sortie: null,
            sortieHistory: [],
            // Highest completed stage in each authored local contract chain.
            // Active work remains in activeMissions; this only unlocks the
            // next posting when a stage settles.
            localContractProgress: {}, sideStories: {}, regulars: normalizeRegulars(),
            // Pilots who surrendered to the player, callsign → 'captured' (they
            // powered down in place) or 'fled' (they ran after surrendering): a
            // later spawn of the same name recognizes the player — captured
            // pilots defer, escaped ones come back wary (see spawnShip).
            deeds: [], captains: [], captainAnswered:false, rival: null, memoryArrival: null, backupReadyAt: 0,
            surrenderedTo: {},
            scannedNodes: [],
            danger: 0.8,
            seed,
        },        activeMissions: [],
            // Standing order for the wing flying with the player (the campaign's
        // companion, see campaignWing.js). The Arena Run keeps its own order
        // inside its own save, so a gauntlet never rewrites a career's
        // discipline, and hydrateSave default-fills this for older saves.
        wing: emptyWing(),
        wingOrder: 'aggressive',
        // Reserved quest-state records (see quests.js): the main story arc's
        // flags and choices live here, plain JSON, versioned with the save.
        quests: [],
        story: normalizeStory(),
        settings: defaultSettings(),
    };
    // The first career launcher comes from the tutorial pirate's salvage.
    save.player.outfitting.loadouts.wayfarer.launchers.fill(null);
    save.player.outfitting.factory.wayfarer.launchers.fill(false);
    save.player.droneFleet = normalizeDroneFleet(undefined, save.player.outfitting.loadouts, { grantInitial: true, activeShipId: save.player.shipId });
    normalizeEquipmentInventory(save.player);
    normalizeLauncherMagazines(save.player, { fill: true });
    if (options.tutorial === true)
        startTutorialCampaign(save, save.world.time);
    else if (options.freeStart && !options.arenaRun)
        save.story.awaitingSurvey = true;
    if (!options.arenaRun && !options.restoringBoards) {
        refreshMissionOffers(save, true);
        trackNewBoards(save.world.offers);
    }
    return save;
};
const storageAvailable = () => {
    try {
        return typeof window !== 'undefined' && Boolean(window.localStorage);
    }
    catch {
        return false;
    }
};
const normalizeSettings = (candidate) => {
    const defaults = defaultSettings();
    const source = candidate && typeof candidate === 'object' && !Array.isArray(candidate) ? candidate : {};
    const numberInRange = (key, min, max) => {
        const raw = source[key];
        const value = raw === null || raw === '' ? NaN : Number(raw);
        return Number.isFinite(value) ? clamp(value, min, max) : defaults[key];
    };
    const boolean = (key) => typeof source[key] === 'boolean' ? source[key] : defaults[key];
    const neutral = source.tiltNeutral;
    const validNeutral = neutral
        && typeof neutral === 'object'
        && Number.isFinite(Number(neutral.beta))
        && Number.isFinite(Number(neutral.gamma))
        && Number.isFinite(Number(neutral.angle));
    return {
        music: numberInRange('music', 0, 1),
        effects: numberInRange('effects', 0, 1),
        voices: numberInRange('voices', 0, 1),
        flightAssist: boolean('flightAssist'),
        targetTracking: boolean('targetTracking'),
        aimAssist: source.aimAssist === undefined ? defaults.aimAssist : aimAssistMode(source.aimAssist),
        // Migrate every legacy Auto/Low preference to the high-fidelity
        // baseline. Keeping the field preserves save compatibility.
        quality: 'high',
        // Settings written before 0.8.2rv stored Automatic as the phone
        // default. Move those to the new default once; a later choice sticks.
        powerMode: ['auto','battery','performance'].includes(source.powerMode)
            && !(source.powerMode === 'auto' && source.powerDefault !== POWER_DEFAULT_VERSION)
            ? source.powerMode : defaults.powerMode,
        powerDefault: POWER_DEFAULT_VERSION,
        fullscreenOnStart: boolean('fullscreenOnStart'),
        touchScale: numberInRange('touchScale', 0.8, 1.3),
        controllerBindings: normalizeControllerBindings(source.controllerBindings),
        controllerDeadzone: numberInRange('controllerDeadzone', 0.05, 0.35),
        controllerSensitivity: numberInRange('controllerSensitivity', 0.5, 1.8),
        vibration: boolean('vibration'),
        reducedDamageEffects: boolean('reducedDamageEffects'),
        easyMode: boolean('easyMode'),
        // Older careers may still have tilt selected; phone steering now uses
        // the on-screen stick in both new and restored games.
        steering: 'stick',
        tiltSensitivity: numberInRange('tiltSensitivity', 0.4, 1.8),
        tiltInvertPitch: boolean('tiltInvertPitch'),
        tiltInvertYaw: boolean('tiltInvertYaw'),
        tiltNeutral: validNeutral
            ? { beta: Number(neutral.beta), gamma: Number(neutral.gamma), angle: Number(neutral.angle) }
            : null,
        language: source.language === 'en' ? 'en' : 'de',
    };
};
// Settings are global player preferences, not career progress. Keeping a
// small independent record lets title-screen choices survive a reload and the
// first NEW CAREER click, before a career autosave exists at all.
export const loadSettingsPreferences = () => {
    if (!storageAvailable())
        return undefined;
    try {
        const raw = window.localStorage.getItem(SETTINGS_KEY);
        return raw ? normalizeSettings(JSON.parse(raw)) : undefined;
    }
    catch (error) {
        console.warn('Unable to load settings preferences.', error);
        return undefined;
    }
};
export const saveSettingsPreferences = (settings) => {
    if (!storageAvailable())
        return false;
    try {
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)));
        return true;
    }
    catch (error) {
        console.warn('Unable to save settings preferences.', error);
        return false;
    }
};
const finiteTuple = (value, length) => Array.isArray(value)
    && value.length === length
    && value.every((entry) => Number.isFinite(entry));
const finiteRotation = (value) => finiteTuple(value, 4)
    && value.reduce((sum, entry) => sum + entry * entry, 0) > 1e-12;
// The v23 chart changed orbital berths, gate positions and Carmine. Keep
// mid-flight coordinates unless the new scenery would enclose the pilot.
// Leave space for the whole fighter and stop residual motion into the hull.
function clearRechartedSite(player) {
    if(player.systemId==='helios-verge')return;
    if(player.dockedAt){
        player.position=[...LOCATIONS[player.dockedAt].position];
        return;
    }
    for(const id of navLocationIdsForSystem(player.systemId)){
        const site=LOCATIONS[id];
        const turnedStation = site.kind === 'station' && !['haven', 'cinderfall', 'blackglass', 'truce-mooring'].includes(id);
        if (!turnedStation && id !== 'redwake:carmine' && id !== 'verge-redwake-point' && !RECHARTED_GATES[id]) continue;
        const offset=player.position.map((x,i)=>x-site.position[i]);
        const distance=Math.hypot(...offset);
        const limit=site.radius+60;
        if(distance>=limit)continue;
        // A radial push near a low station must not put the ship under its host.
        const host=LOCATIONS[site.placement?.anchorId];
        const away=host?.kind==='planet'?site.position.map((x,i)=>x-host.position[i]):offset;
        const normal=Math.hypot(...away)||1;
        if(!distance&&away===offset)away[1]=1;
        player.position=site.position.map((x,i)=>x+away[i]*(limit+40)/normal);
        player.velocity=[0,0,0];player.throttle=0;
    }
}
const migrateLegacyPosition = (save, sourceVersion) => {
    if (sourceVersion >= 4)
        return;
    const current = save.player.position;
    const ids = Object.keys(LEGACY_LOCATION_POSITIONS);
    const anchor = ids
        .map((id) => {
        const position = LEGACY_LOCATION_POSITIONS[id];
        const dx = current[0] - position[0];
        const dy = current[1] - position[1];
        const dz = current[2] - position[2];
        return { id, distance: Math.hypot(dx, dy, dz), offset: [dx, dy, dz] };
    })
        .sort((a, b) => a.distance - b.distance)[0];
    const dockedAnchor = LOCATIONS[save.player.dockedAt] ? save.player.dockedAt : undefined;
    const fallbackAnchor = LOCATIONS[save.player.lastDockedAt] ? save.player.lastDockedAt : 'helix';
    const selected = dockedAnchor
        ? { id: dockedAnchor, distance: 0, offset: [0, 0, 0] }
        : anchor && anchor.distance < 1150
            ? anchor
            : { id: fallbackAnchor, distance: 0, offset: [0, 0, (LOCATIONS[fallbackAnchor].dockRadius ?? 80) + 35] };
    const destination = LOCATIONS[selected.id].position;
    save.player.position = [
        destination[0] + selected.offset[0],
        destination[1] + selected.offset[1],
        destination[2] + selected.offset[2],
    ];
    if (save.player.dockedAt) {
        save.player.velocity = [0, 0, 0];
        save.player.angularVelocity = [0, 0, 0];
    }
};
// Retain the original stored JSON before the first drone migration overwrite.
// If storage is full, the surrounding save/load boundary keeps the old slot.
// Keep one known-current value. A different slot value (including a
// replacement by another tab) still gets the full legacy backup check.
let lastWrittenCareer;
const backupBeforeDroneMigration = (raw, parsed = raw ? JSON.parse(raw) : null) => {
    if (parsed && Number(parsed.version ?? 1) < 15
        && !window.localStorage.getItem(DRONE_MIGRATION_BACKUP_KEY))
        window.localStorage.setItem(DRONE_MIGRATION_BACKUP_KEY, raw);
};
export const saveGame = save => !save?.arena && reportSave(save, writeCareer(save));
// Hundreds of unopened postings dominate the cost of a flight checkpoint.
// Keep the same single JSON document and synchronous storage write. Only
// splice complete JSON values encoded by the platform, never game text.
function careerJSON(save) {
    const offers = postedBoardsJSON(save.world?.offers);
    if (!offers) return JSON.stringify(save);
    const head = JSON.stringify({...save, world:undefined});
    const world = JSON.stringify({...save.world, offers:undefined});
    return head.slice(0,-1) + ',"world":' + world.slice(0,-1)
        + (world === '{}' ? '' : ',') + '"offers":' + offers + '}}';
}
const writeCareer = (save) => {
    // The combat simulator uses an in-memory arena save and must never touch
    // the career autosave slot.
    if (!storageAvailable())
        return false;
    try {
        if(!save.player.raceReturn)captureEquipmentAmmo(save.player);
        save.updatedAt = Date.now();
        // Never persist a corrupted state: if the player's position or velocity
        // has gone non-finite (a crash glitch), keep the last good autosave
        // instead of overwriting the career with garbage.
        const state = save.player;
        if (!finiteTuple(state.position, 3)
            || !finiteTuple(state.velocity, 3)
            || !finiteTuple(state.angularVelocity, 3)
            || !finiteRotation(state.rotation)) {
            console.warn('Refusing to persist non-finite player state.');
            return false;
        }
        // Interpolation scratch slots (prevPosition/prevRotation) are transient
        // sim state, not career data — keep them out of the persisted save.
        const persist = { ...save, player: { ...save.player } };
        if(save.player.raceReturn){Object.assign(persist.player,save.player.raceReturn);delete persist.player.raceReturn;}
        delete persist.player.prevPosition;
        delete persist.player.prevRotation;
        delete persist.player.shipStates;
        delete persist.player.turretRuntime;
        const previous = window.localStorage.getItem(SAVE_KEY);
        if (previous !== lastWrittenCareer) backupBeforeDroneMigration(previous);
        const raw = careerJSON(persist);
        window.localStorage.setItem(SAVE_KEY, raw);
        lastWrittenCareer = persist.version >= 15 ? raw : undefined;
        return true;
    }
    catch (error) {
        console.warn('Unable to persist save.', error);
        return false;
    }
};
// Existing saves carry a market snapshot from the version they were written
// under. When a new commodity ships (e.g. gold), that snapshot lacks its entry
// and the market UI/economy tick would crash on `undefined`. Merge the saved
// prices with any freshly added commodity so old careers keep working.
const mergeMarket = (candidateMarket, fallbackMarket) => {
    const merged = {};
    for (const locationId of Object.keys(fallbackMarket)) {
        merged[locationId] = {};
        for (const commodityId of Object.keys(fallbackMarket[locationId])) {
            merged[locationId][commodityId] = candidateMarket?.[locationId]?.[commodityId] ?? fallbackMarket[locationId][commodityId];
        }
    }
    return merged;
};
const normalizeRaceRecords = (records,shardVersion) => Object.fromEntries(
    Object.entries(records && typeof records === 'object' ? records : {})
        .map(([courseId,record])=>{
            const normalized=normalizeRaceRecord(record);
            // Keep earned ranks/unlocks, but old zigzag-course times cannot
            // be compared against the rebuilt natural-tunnel circuits.
            if((shardVersion??0)<1&&courseId.startsWith('shard-')){
                for(const key of ['time','bestTime','lastTime','bestSplits','lastSplits'])delete normalized[key];
                normalized.active=false;
            }
            return [courseId,normalized];
        }),
);
// Version 8 stored armor and hull separately. These maxima let a damaged save
// with one missing legacy field migrate conservatively instead of receiving a
// free full repair or losing durability.
const LEGACY_DURABILITY = Object.freeze({
    wayfarer: { armor: 85, hull: 100 },
    vanguard: { armor: 135, hull: 160 },
    talon: { armor: 58, hull: 80 },
    prospector: { armor: 120, hull: 150 },
    lancer: { armor: 115, hull: 145 },
    atlas: { armor: 165, hull: 190 },
});
const validFleetIds = (player = {}) => {
    const listed = Array.isArray(player.ownedShips) ? player.ownedShips : [];
    return [...new Set([player.shipId, ...listed].filter((id) => Object.hasOwn(SHIPS,shipModel(id)) && !SHIPS[shipModel(id)].npcOnly))];
};
const safeCargoNumber = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0
        ? Math.min(parsed, Number.MAX_SAFE_INTEGER)
        : 0;
};
const normalizeCargo = (candidate) => {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate))
        return {};
    return Object.fromEntries(commodityIds
        .map((commodityId) => [commodityId, safeCargoNumber(candidate[commodityId])])
        .filter(([, units]) => units > 0));
};
const normalizeSealedCargo = (candidate) => {
    if (!Array.isArray(candidate))
        return [];
    const result = [];
    for (const item of candidate) {
        if (!item || typeof item !== 'object' || Array.isArray(item))
            continue;
        const missionId = typeof item.missionId === 'string' ? item.missionId.trim() : '';
        const units = safeCargoNumber(item.units);
        const mass = 1;
        if (!missionId || units <= 0 || mass <= 0)
            continue;
        const label = typeof item.label === 'string' && item.label.trim()
            ? item.label.trim()
            : 'Sealed cargo';
        result.push({
            missionId,
            label,
            units,
            mass,
            ...(typeof item.commodity === 'string' && commodityIds.includes(item.commodity) ? { commodity: item.commodity } : {}),
            ...(item.smuggled ? { smuggled: true } : {}),
        });
    }
    return result;
};
const normalizeNpcMemory = (candidate) => {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate))
        return {};
    const result = {};
    for (const [personId, memory] of Object.entries(candidate)) {
        if (!personId || !memory || typeof memory !== 'object' || Array.isArray(memory))
            continue;
        const topics = memory.topics && typeof memory.topics === 'object' && !Array.isArray(memory.topics)
            ? Object.fromEntries(Object.entries(memory.topics)
                .filter(([topicId, count]) => topicId && Number.isFinite(Number(count)) && Number(count) > 0)
                .map(([topicId, count]) => [topicId, Math.min(9999, Math.floor(Number(count)))]))
            : {};
        const hasMetAt = memory.metAt !== null && memory.metAt !== undefined && Number.isFinite(Number(memory.metAt));
        const hasLastTalkedAt = memory.lastTalkedAt !== null && memory.lastTalkedAt !== undefined && Number.isFinite(Number(memory.lastTalkedAt));
        result[personId] = {
            met: memory.met === true || hasMetAt,
            metAt: hasMetAt ? Math.max(0, Number(memory.metAt)) : 0,
            lastTalkedAt: hasLastTalkedAt ? Math.max(0, Number(memory.lastTalkedAt)) : 0,
            talks: Number.isFinite(Number(memory.talks)) ? Math.min(9999, Math.max(0, Math.floor(Number(memory.talks)))) : 0,
            topics,
            ...(typeof memory.lastTopic === 'string' && memory.lastTopic ? { lastTopic: memory.lastTopic } : {}),
        };
    }
    return result;
};
const normalizeMissionSettlements = (candidate) => {
    if (!Array.isArray(candidate))
        return [];
    return candidate.slice(-12).flatMap((entry) => {
        if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || typeof entry.title !== 'string')
            return [];
        const number = (key) => Number.isFinite(Number(entry[key])) ? Number(entry[key]) : 0;
        return [{
            id: entry.id,
            title: entry.title,
            ...(typeof entry.kind === 'string' && entry.kind ? { kind: entry.kind } : {}),
            ...(typeof entry.targetName === 'string' && entry.targetName ? { targetName: entry.targetName } : {}),
            ...(Number.isFinite(Number(entry.quantity)) ? { quantity: Number(entry.quantity) } : {}),
            ...(typeof entry.commodity === 'string' && entry.commodity ? { commodity: entry.commodity } : {}),
            ...(entry.sample === true ? {sample: true} : {}),
            ...(typeof entry.claimName === 'string' && entry.claimName ? { claimName: entry.claimName } : {}),
            ...(typeof entry.courseId === 'string' && entry.courseId ? { courseId: entry.courseId } : {}),
            ...(typeof entry.titleKey === 'string' && entry.titleKey ? { titleKey: entry.titleKey } : {}),
            ...(entry.titleParams && typeof entry.titleParams === 'object' && !Array.isArray(entry.titleParams) ? { titleParams: entry.titleParams } : {}),
            ...(entry.authored === true ? { authored: true } : {}),
            ...(typeof entry.chainId === 'string' && entry.chainId ? { chainId: entry.chainId } : {}),
            ...(typeof entry.chainLabel === 'string' && entry.chainLabel ? { chainLabel: entry.chainLabel } : {}),
            ...(typeof entry.stageLabel === 'string' && entry.stageLabel ? { stageLabel: entry.stageLabel } : {}),
            ...(Number.isFinite(Number(entry.stageIndex)) ? { stageIndex: Math.max(1, Math.floor(Number(entry.stageIndex))) } : {}),
            outcome: entry.outcome === 'failed' ? 'failed' : 'completed',
            ...(entry.outcome === 'failed' && entry.reason === 'discarded' ? { reason: 'discarded' } : {}),
            guild: typeof entry.guild === 'string' ? entry.guild : 'merchant',
            faction: typeof entry.faction === 'string' ? entry.faction : 'independents',
            reward: number('reward'),
            bond: number('bond'),
            bonus: number('bonus'),
            total: number('total'),
            repDelta: number('repDelta'),
            factionDelta: number('factionDelta'),
            at: Math.max(0, number('at')),
            ...(entry.authored && number('storyPremium')>0 && number('storyPremium')<=number('reward')
                ? {storyPremium:number('storyPremium')} : {}),
            ...(entry.crewPay>0 && Number.isFinite(entry.crewPay) ? {crewPay:entry.crewPay} : {}),
            ...(entry.bonusMissed>0 && Number.isFinite(entry.bonusMissed) && ['early','fragile','intercept'].includes(entry.bonusKind)
                ? {bonusMissed:entry.bonusMissed, bonusKind:entry.bonusKind} : {}),
            ...(entry.rankedUp === true ? { rankedUp: true } : {}),
            ...(typeof entry.rankName === 'string' && entry.rankName ? { rankName: entry.rankName } : {}),
            ...(typeof entry.issuer === 'string' && entry.issuer ? { issuer: entry.issuer } : {}),
        }];
    });
};
const normalizeLocalContractProgress = (candidate) => {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate))
        return {};
    return Object.fromEntries(Object.entries(candidate)
        .filter(([chainId, stageIndex]) => chainId && Number.isFinite(Number(stageIndex)))
        .map(([chainId, stageIndex]) => [chainId, Math.min(99, Math.max(0, Math.floor(Number(stageIndex))))]));
};
// A fitted magazine is authoritative. Inventory and Arena records can mirror
// it, including an older count captured before the last sortie.
function refundSwarmCanisters(save,legacyPool){
    const p=save.player,items=p.inventory?.items??{},rewards=save.arenaRun?.rewardRecords??{};
    const swarm=id=>id==='swarm'||id==='shield-swarm';
    const seen=new Set();
    let excess=0;
    const retain=(rounds,capacity)=>{
        const count=Number.isFinite(Number(rounds))?Math.max(0,Math.floor(Number(rounds))):0;
        excess+=Math.max(0,count-capacity);
        return Math.min(count,capacity);
    };
    for(const shipId of p.ownedShips){
        const state=shipId===p.shipId?p:p.storedShips?.[shipId]?.resources;
        if(!state)continue;
        const mounts=mountedLauncherEntries(p,shipId);
        if(!mounts.some(e=>swarm(e.launcherId)))continue;
        // Before typed magazines the old pool filled racks in mount order.
        if(shipId===p.shipId && Number.isFinite(legacyPool)
            && !mounts.some(e=>state.launcherMagazines?.[e.mount.id]?.launcherId===e.launcherId)){
            state.launcherMagazines={};
            let remaining=Math.max(0,Math.floor(legacyPool));
            for(const e of mounts){
                const rounds=Math.min(remaining,swarm(e.launcherId)?12:e.launcher.capacity);
                state.launcherMagazines[e.mount.id]={launcherId:e.launcherId,rounds};
                remaining-=rounds;
            }
        }
        for(const e of mounts){
            if(!swarm(e.launcherId))continue;
            const mags=state.launcherMagazines??={};
            const mag=mags[e.mount.id],item=items[e.itemId]??rewards[e.itemId];
            if(mag?.launcherId!==e.launcherId && item?.rounds==null)continue;
            const rounds=retain(mag?.launcherId===e.launcherId?mag.rounds:item.rounds,e.launcher.capacity);
            mags[e.mount.id]={launcherId:e.launcherId,ordnanceId:e.launcher.ordnanceId,rounds};
            for(const copy of [items[e.itemId],rewards[e.itemId]])if(copy)copy.rounds=rounds;
            seen.add(e.itemId);
        }
        if(state.launcherMagazines && Object.keys(state.launcherMagazines).length)
            state.missiles=Object.values(state.launcherMagazines).reduce((n,m)=>n+(Number(m?.rounds)||0),0);
    }
    for(const record of [...Object.values(items),...Object.values(rewards)]){
        if(!record || record.rounds==null || !['swarm-launcher','shield-swarm-launcher'].includes(record.baseId) || seen.has(record.id))continue;
        const rounds=retain(record.rounds,LAUNCHERS.swarm.capacity);
        for(const copy of [items[record.id],rewards[record.id]])if(copy)copy.rounds=rounds;
        seen.add(record.id);
    }
    if(excess){
        p.credits+=excess*240;
        p.swarmRefund=(p.swarmRefund??0)+excess;
    }
}
// Shared weapon mounts used a hull-specific offset for launcher magazines.
function migrateSharedMagazines(player, run) {
    for (const [shipId, fit] of Object.entries(player.outfitting?.loadouts ?? {})) {
        if (!usesSharedWeaponMounts(player.outfitting.schema,fit)) continue;
        const spec = HULL_HARDPOINTS[shipId];
        const state = player.shipId === shipId ? player : player.storedShips?.[shipId]?.resources;
        if (!spec || !state) continue;
        const mags = state.launcherMagazines ?? {}, next = {};
        const boundary = legacySharedGunCount(shipId);
        const rackSlots = outfitSlotValues(fit,'launchers');
        for (const [i, id] of sharedWeaponEntries(shipId,rackSlots)) {
            const launcherId = launcherIdForOutfit(id);
            if (!launcherId) continue;
            const index = i - boundary, oldId = `${shipId}-weapon-${i}`;
            const mount = spec.launchers[index], typedId = `${shipId}-launcher-${index}`;
            const savedItem = player.inventory?.items?.[id] ?? run?.rewardRecords?.[id];
            const mag = mags[oldId] ?? mags[typedId] ?? (Number.isFinite(savedItem?.rounds)
                ? {launcherId,rounds:savedItem.rounds} : undefined);
            if (!mag || mag.launcherId !== launcherId) continue;
            if (mount) {
                next[mount.id] = mag;
                if (player.inventory?.items?.[id]) player.inventory.items[id].rounds = mag.rounds;
                if (state.activeLauncherMountId === oldId) state.activeLauncherMountId = mount.id;
            } else if (run) {
                const pool = run.storedRounds ??= {};
                (pool[id] ??= []).push(mag.rounds);
            } else {
                const inventory = player.inventory ??= {version:1,items:{}};
                inventory.items ??= {};
                let item = inventory.items[id];
                if (!item) {
                    const flags = outfitSlotValues(player.outfitting.factory?.[shipId], 'launchers');
                    item = createEquipmentRecord(id,{factory:(flags?.[i] ?? flags?.[oldId]) === true});
                    inventory.items[item.id] = item;
                    rackSlots[Array.isArray(rackSlots) ? i : oldId] = item.id;
                }
                item.rounds = mag.rounds;
                item.location = {kind:'station', stationId:player.storedShips?.[shipId]?.locationId ?? player.dockedAt ?? player.lastDockedAt ?? 'helix'};
            }
        }
        state.launcherMagazines = next;
        state.missiles = Object.values(next).reduce((total,mag) => total + mag.rounds,0);
    }
}
export const hydrateSave = (candidate, {arenaRun = false} = {}) => {
    candidate = candidate && typeof candidate === 'object' && !Array.isArray(candidate) ? candidate : {};
    // Older Arena checkpoints included every career board and market. Drop
    // them before cloning. The actual draft is stored in arenaRun.offers.
    if (arenaRun) candidate = {...candidate, world: {...candidate.world, market: {}, offers: {}}};
    // Imported saves can still belong to a live caller.
    return hydrateOwnedSave(JSON.parse(JSON.stringify(candidate)), arenaRun);
};
function hydrateOwnedSave(candidate, arenaRun = false) {
    const parsedVersion = Number(candidate.version ?? 1);
    const sourceVersion = Number.isFinite(parsedVersion) ? parsedVersion : 1;
    migrateFactionTags(candidate);
    // Preserve progress in careers saved before the tutorial map-step rename.
    for (const quest of Array.isArray(candidate.quests) ? candidate.quests : [])
        if (quest?.id === 'the-spare-key' && quest.stepId === 'plot-meridian') quest.stepId = 'galaxy-map';
    let retiredMiningCredit = 0;
    if (sourceVersion < 16 && candidate.player) {
        const player = candidate.player;
        const fit = player.outfitting;
        let count = 0;
        if (fit?.loadouts) {
            count += Math.max(0, Math.floor(Number(fit.locker?.['mining-mk2']) || 0));
            for (const loadout of Object.values(fit.loadouts)) {
                for (const slots of Object.values(loadout ?? {})) {
                    if (!slots || typeof slots !== 'object') continue;
                    for (const i of Object.keys(slots)) {
                        if (slots[i] === 'mining-mk2') { count++; slots[i] = null; }
                    }
                }
            }
            if (fit.locker) delete fit.locker['mining-mk2'];
            if (fit.factoryLocker) delete fit.factoryLocker['mining-mk2'];
        } else count = (Array.isArray(player.equipment) ? player.equipment : []).filter(id => id === 'mining-mk2').length;
        retiredMiningCredit = count * 7600;
        player.equipment = (Array.isArray(player.equipment) ? player.equipment : []).filter(id => id !== 'mining-mk2');
        // Existing stacks remain intact even if their new unit count exceeds
        // capacity. Selling/jettisoning clears the excess; loading more is blocked.
        for (const unit of Object.values(player.droneFleet?.unitsById ?? {})) {
            if (unit.job) unit.job.unitMass = 1;
            if (unit.payload) unit.payload.unitMass = 1;
        }
    }
    // A complete save already carries every port's current quote. Generating
    // a second galaxy of postings just to overwrite it delays every resume.
    const restoringBoards = MISSION_LOCATION_IDS.every(id => Array.isArray(candidate.world?.offers?.[id]));
    const fallback = createNewSave(candidate.world?.seed, {arenaRun, restoringBoards});
    const save = {
        ...fallback,
        ...candidate,
        settings: (() => {
            // The power-default version must come from the stored settings, or an
            // old phone save would look already migrated.
            const merged = normalizeSettings({ ...fallback.settings, powerDefault: undefined, ...(candidate.settings ?? {}) });
            // Sound-default-on migration: a save that still carries the legacy
            // silent defaults (0 / 0) opens at the designed listening levels, so
            // the change applies to old careers once. Current saves preserve a
            // deliberate full mute across reloads.
            if (sourceVersion < 9 && merged.music === 0 && merged.effects === 0) {
                merged.music = 0.34;
                merged.effects = 0.68;
            }
            return merged;
        })(),
        player: {
            ...fallback.player,
            ...(candidate.player ?? {}),
            stationPadIndex: Number.isSafeInteger(candidate.player?.stationPadIndex)
                && candidate.player.stationPadIndex >= 0
                ? candidate.player.stationPadIndex
                : 0,
            cargo: normalizeCargo(candidate.player?.cargo),
            reputation: migrateFactionReputation(candidate.player?.reputation,fallback.player.reputation),
            guildMembers: { ...candidate.player?.guildMembers },
            guildRep: { ...fallback.player.guildRep, ...(candidate.player?.guildRep ?? {}) },
            guildRank: { ...fallback.player.guildRank, ...(candidate.player?.guildRank ?? {}) },
            stats: { ...fallback.player.stats, ...(candidate.player?.stats ?? {}) },
            // Weapon ammo pools merge per-key like cargo so a save written
            // before a weapon shipped still receives the new pool's default.
            ammo: { ...fallback.player.ammo, ...(candidate.player?.ammo ?? {}) },
            // Schema 10 gives every fitted rack a typed magazine. Do not let
            // the fallback Wayfarer magazine mask an older shared missile pool.
            launcherMagazines: candidate.player?.launcherMagazines ?? undefined,
            activeLauncherMountId: typeof candidate.player?.activeLauncherMountId === 'string'
                ? candidate.player.activeLauncherMountId
                : null,
            // The schema-6 field was always an array. Treat hand-edited or
            // corrupted values as empty instead of letting later compatibility
            // projections call .includes/.push on a string or object.
            equipment: Array.isArray(candidate.player?.equipment)
                ? [...candidate.player.equipment]
                : fallback.player.equipment,
            // Keep legacy saves on the migration path instead of inheriting
            // the fallback's seeded wayfarer state.
            inventory: candidate.player?.inventory ? JSON.parse(JSON.stringify(candidate.player.inventory)) : undefined,
            outfitting: candidate.player?.outfitting ? JSON.parse(JSON.stringify(candidate.player.outfitting)) : undefined,
            ownedShips: candidate.player?.ownedShips ?? fallback.player.ownedShips,
            shipPaints:Object.fromEntries(Object.entries(candidate.player?.shipPaints&&typeof candidate.player.shipPaints==='object'&&!Array.isArray(candidate.player.shipPaints)?candidate.player.shipPaints:{}).flatMap(([hull,paint])=>{
                const custom=normalizePaintDesign(paint,hull);
                return custom?[[hull,custom]]:FLEET_PAINTS[hull]?.paints.some(p=>p.id===paint)?[[hull,paint]]:[];
            })),
            sealedCargo: normalizeSealedCargo(candidate.player?.sealedCargo),
            discovered: candidate.player?.discovered ?? fallback.player.discovered,
            discoveredSystems: [...SYSTEM_IDS],
        },
        world: {
            ...fallback.world,
            ...(candidate.world ?? {}),
            market: mergeMarket(candidate.world?.market, fallback.world.market),
            marketIntel: normalizeMarketIntel(candidate.world?.marketIntel),
            discoveredRouteIds: [...new Set((Array.isArray(candidate.world?.discoveredRouteIds) ? candidate.world.discoveredRouteIds : [])
                .filter(id => typeof id === 'string' && getRoute(id)?.kind === 'ungated'))],
            marchTrafficCalls: [...new Set((Array.isArray(candidate.world?.marchTrafficCalls) ? candidate.world.marchTrafficCalls : [])
                .filter(id => typeof id === 'string' && id.length > 0 && id.length <= 160))].slice(-4096),
            offers: { ...fallback.world.offers, ...(candidate.world?.offers ?? {}) },
            depletedAsteroids: candidate.world?.depletedAsteroids ?? {},
            settledClaims: Array.isArray(candidate.world?.settledClaims) ? candidate.world.settledClaims.filter(id => typeof id === 'string') : [],
            depletedWrecks: candidate.world?.depletedWrecks ?? {},
            completedMissionIds: candidate.world?.completedMissionIds ?? [],
            failedMissionIds: candidate.world?.failedMissionIds ?? [],
            bountyKills: candidate.world?.bountyKills ?? [],
            registry: candidate.world?.registry ?? {},
            npcMemory: normalizeNpcMemory(candidate.world?.npcMemory),
            nextNeutralRadioAt: positive(candidate.world?.nextNeutralRadioAt),
            travelRadioHeard: [...new Set((Array.isArray(candidate.world?.travelRadioHeard) ? candidate.world.travelRadioHeard : [])
                .filter(id => typeof id === 'string' && /^[a-z0-9-]{1,64}$/.test(id)))].slice(-64),
            dialogueHistory: (Array.isArray(candidate.world?.dialogueHistory) ? candidate.world.dialogueHistory : [])
                .filter(entry => entry && typeof entry.speaker === 'string' && typeof entry.text === 'string')
                .slice(-160).map(entry => ({speaker:entry.speaker.slice(0,120),text:entry.text.slice(0,4000)})),
            missionSettlements: normalizeMissionSettlements(candidate.world?.missionSettlements),
            sortie: normalizeActiveSortie(candidate.world?.sortie),
            sortieHistory: normalizeSortieHistory(candidate.world?.sortieHistory),
            localContractProgress: normalizeLocalContractProgress(candidate.world?.localContractProgress),
            regulars: normalizeRegulars(candidate.world?.regulars, positive(candidate.world?.time)),
            sideStories:restoreSideStories(candidate.world?.sideStories,candidate.world?.time,candidate.player?.systemId),
            // Upgrade legacy rank/time entries into the persistent PB/split
            // shape and deliberately discard any old replay/ghost payloads.
            raceRecords: normalizeRaceRecords(candidate.world?.raceRecords,candidate.world?.shardRaceLayoutVersion),
            shardRaceLayoutVersion: 1,
            // Legacy saves stored surrendered callsigns as a plain array (no
            // capture/fled distinction); default those to 'captured' so existing
            // recognition behavior is preserved.
            pilotLog: restorePilotLog(candidate.world?.pilotLog, positive(candidate.world?.time)),
            deeds: normalizeDeeds(candidate.world?.deeds, positive(candidate.world?.time)),
            rival: normalizeRival(candidate.world?.rival),
            backupReadyAt: positive(candidate.world?.backupReadyAt),
            memoryArrival: normalizeMemoryArrival(candidate.world?.memoryArrival),
            surrenderedTo: Array.isArray(candidate.world?.surrenderedTo) ? Object.fromEntries(candidate.world.surrenderedTo.map((name) => [name, 'captured'])) : candidate.world?.surrenderedTo ?? {},
            scannedNodes: candidate.world?.scannedNodes ?? [],
        },
        activeMissions: candidate.activeMissions ?? [],
        quests: normalizeQuestStates(candidate.quests),
        story: normalizeStory(candidate.story,candidate.world),
    };
    // Optional fields are omitted by JSON.stringify. Preserve an undocked flight
    // state instead of inheriting the fallback save's starting dock.
    if (candidate.player && !Object.prototype.hasOwnProperty.call(candidate.player, 'dockedAt'))
        save.player.dockedAt = undefined;
    if (candidate.player && !Object.prototype.hasOwnProperty.call(candidate.player, 'currentTargetId'))
        save.player.currentTargetId = undefined;
    if (save.player.dockedAt && !LOCATIONS[save.player.dockedAt])
        save.player.dockedAt = undefined;
    if (!LOCATIONS[save.player.lastDockedAt])
        save.player.lastDockedAt = save.player.dockedAt ?? 'helix';
    const dockedSystemId = LOCATIONS[save.player.dockedAt]?.systemId;
    const anchoredSystemId = dockedSystemId ?? LOCATIONS[save.player.lastDockedAt]?.systemId;
    // A dock is an authoritative physical anchor. A valid but contradictory
    // system id can otherwise load Helix's UI while navigation and encounters
    // are running Redwake's world.
    save.player.systemId = dockedSystemId
        ?? (hasSystem(save.player.systemId) ? save.player.systemId : (anchoredSystemId ?? 'helios-verge'));
    const localNavIds = navLocationIdsForSystem(save.player.systemId).filter(id => {
        const routeId = LOCATIONS[id]?.discoveryRouteId;
        return !routeId || save.world.discoveredRouteIds.includes(routeId);
    });
    if (!localNavIds.includes(save.player.navTargetId))
        save.player.navTargetId = DEFAULT_NAV_LOCATION_BY_SYSTEM[save.player.systemId] ?? localNavIds[0] ?? 'shardbelt';
    // The old interception sent the pilot straight to Helix. Retarget that
    // leg once on upgrade, keeping unrelated destinations and route plans.
    if(candidate.story?.ch1?.version!==3 && save.story.ch1.step===6 && save.player.systemId===HOME
        && save.player.navTargetId==='helix' && !save.world.plannedSystemId){
        save.player.navTargetId=WRECKS;
        if(save.player.currentTargetId==='helix')save.player.currentTargetId=WRECKS;
    }
    // The flight pickup gets a fresh entity ID on load. Preserve a deliberate unlock.
    for(const job of save.activeMissions){
        if(job?.trail && typeof job.trail==='object')job.trail.locked=!!job.trail.pickupId && save.player.currentTargetId===job.trail.pickupId;
    }
    const savedTarget = LOCATIONS[save.player.currentTargetId];
    if (save.player.currentTargetId && (savedTarget?.systemId !== save.player.systemId
        || (savedTarget.discoveryRouteId && !save.world.discoveredRouteIds.includes(savedTarget.discoveryRouteId))))
        save.player.currentTargetId = undefined;
    if (save.world.pendingJump) {
        const pending = save.world.pendingJump;
        const route = getRoute(pending.routeId);
        const validArrival = hasSystem(pending.toSystemId)
            && LOCATIONS[pending.toLocationId]?.systemId === pending.toSystemId;
        const validDeparture = hasSystem(pending.fromSystemId)
            && LOCATIONS[pending.fromLocationId]?.systemId === pending.fromSystemId;
        const exactForward = route
            && pending.fromSystemId === route.fromSystemId
            && pending.toSystemId === route.toSystemId
            && pending.fromLocationId === route.fromLocationId
            && pending.toLocationId === route.toLocationId;
        const exactReverse = route
            && pending.fromSystemId === route.toSystemId
            && pending.toSystemId === route.fromSystemId
            && pending.fromLocationId === route.toLocationId
            && pending.toLocationId === route.fromLocationId;
        if (!route || !routeAvailable(route, save.world.discoveredRouteIds) || !validArrival || !validDeparture || (!exactForward && !exactReverse))
            save.world.pendingJump = null;
    }
    if (!hasSystem(save.world.plannedSystemId)) {
        save.world.plannedSystemId = null;
        save.world.plannedDestinationId = null;
    }
    else if (save.world.plannedDestinationId
        && LOCATIONS[save.world.plannedDestinationId]?.systemId !== save.world.plannedSystemId) {
        save.world.plannedDestinationId = null;
    }
    // A save written by a crashed session may hold a non-finite position
    // (JSON round-trips NaN as null). Snap it back to the last dock so the
    // pilot always recovers instead of spawning into corrupted coordinates.
    const savedPosition = save.player.position;
    if (!finiteTuple(savedPosition, 3)) {
        const anchorId = save.player.dockedAt ?? save.player.lastDockedAt ?? 'helix';
        const anchor = LOCATIONS[anchorId] ?? LOCATIONS.helix;
        save.player.position = [...anchor.position];
        save.player.throttle = 0;
    }
    if (!finiteTuple(save.player.velocity, 3))
        save.player.velocity = [0, 0, 0];
    if (!finiteTuple(save.player.angularVelocity, 3))
        save.player.angularVelocity = [0, 0, 0];
    if (!finiteRotation(save.player.rotation))
        save.player.rotation = [0, 0, 0, 1];
    else {
        const rotationLength = Math.hypot(...save.player.rotation);
        save.player.rotation = save.player.rotation.map((entry) => entry / rotationLength);
    }
    migrateLegacyPosition(save, sourceVersion);
    if(sourceVersion<23)clearRechartedSite(save.player);
    const activeShipId = SHIPS[save.player.shipId] && !SHIPS[save.player.shipId].npcOnly ? save.player.shipId : 'wayfarer';
    const legacyFleet = validFleetIds({
        shipId: activeShipId,
        ownedShips: Array.isArray(candidate.player?.ownedShips)
            ? candidate.player.ownedShips
            : save.player.ownedShips,
    });
    // Fleet-era careers keep the active ship. Every other hull is bought back
    // once at the same 50% base-value rule used by the new ship dealer.
    const retainsFleet = candidate.player?.retainedFleetVersion === 1;
    const fleetCredit = retainsFleet ? 0 : legacyFleet
        .filter((shipId) => shipId !== activeShipId)
        .reduce((total, shipId) => total + Math.round(SHIPS[shipId].price * 0.5), 0);
    const savedCredits = Number(save.player.credits);
    save.player.credits = (Number.isFinite(savedCredits) ? Math.max(0, savedCredits) : 0) + fleetCredit + retiredMiningCredit;
    // Outfitting is the source of truth from schema 7 onward. A schema-6
    // career is converted from its flat equipment array. Keep that original
    // flat list on the first load so older callers still see the exact ids
    // they wrote; commitOutfitting refreshes it from canonical state. A save
    // that already carries canonical state gets a fresh projection now.
    registerInventoryDefinitions({items:save.arenaRun?.rewardRecords});
    registerInventoryDefinitions(save.player.inventory);
    const hadCanonicalOutfitting = Boolean(candidate.player?.outfitting);
    save.player.shipId = activeShipId;
    save.player.retainedFleetVersion = 1;
    save.player.fleetSchema=2;
    save.player.ownedShips = retainsFleet ? legacyFleet : [activeShipId];
    save.player.storedShips = {};
    if (retainsFleet) {
        for (const id of legacyFleet) {
            const record=candidate.player?.storedShips?.[id];
            if(id!==activeShipId && record && LOCATIONS[record.locationId]) save.player.storedShips[id]=JSON.parse(JSON.stringify(record));
        }
        save.player.ownedShips=[activeShipId,...Object.keys(save.player.storedShips)];
    }
    const checkpoint = save.arenaRun?.checkpoint;
    if (checkpoint?.outfitting && Array.isArray(checkpoint.ownedShips)) {
        const checkpointRun = {rewardRecords:save.arenaRun.rewardRecords,storedRounds:structuredClone(save.arenaRun.checkpointStoredRounds ?? save.arenaRun.storedRounds ?? {})};
        migrateSharedMagazines(checkpoint, checkpointRun);
        save.arenaRun.checkpointStoredRounds = checkpointRun.storedRounds;
        normalizeOutfitting(checkpoint);
    }
    migrateSharedMagazines(save.player,save.arenaRun);
    if (!retainsFleet) save.player.outfitting = collapseOutfittingToSingleShip({...save.player,ownedShips:legacyFleet},activeShipId);
    delete save.player.shipStates;
    save.player.outfitting = normalizeOutfitting(save.player);
    // Read the candidate, never the fallback's freshly granted Wayfarer fleet.
    // Existing empty fleets represent losses, and schema-15 saves with missing
    // data do not receive another grant. Other career/world fields are intact.
    save.player.droneFleet = normalizeDroneFleet(candidate.player?.droneFleet,
        save.player.outfitting.loadouts, { grantInitial: sourceVersion < 15, activeShipId: save.player.shipId, storedShips:save.player.storedShips });
    if (hadCanonicalOutfitting) {
        save.player.equipment = projectLegacyEquipment(save.player, save.player.outfitting);
        save.player.weaponId = projectLegacyWeaponId(save.player, save.player.shipId, save.player.outfitting.loadouts?.[save.player.shipId]?.fireGroups?.activeGroup);
    }
    delete save.player.turretRuntime;
    if(save.arenaRun){
     save.arenaRun.offers=[...new Set((save.arenaRun.offers??[]).map(canonicalOutfitId))];
     if(save.arenaRun.selectedReward)save.arenaRun.selectedReward=canonicalOutfitId(save.arenaRun.selectedReward);
    }
    if(checkpoint?.outfitting && Array.isArray(checkpoint.ownedShips)){
        // Retry restores its own player and balance. Credit that timeline once.
        const rewardRecords=JSON.parse(JSON.stringify(save.arenaRun.rewardRecords??{}));
        refundSwarmCanisters({player:checkpoint,arenaRun:{rewardRecords}});
        normalizeLauncherMagazines(checkpoint);
    }
    refundSwarmCanisters(save,sourceVersion<10?candidate.player?.missiles:undefined);
    normalizeEquipmentInventory(save.player,{disabled:Boolean(save.arena)});
    normalizeCareerLoot(save.world,save.player);
    normalizeExploration(save.world);
    normalizeDistress(save.world);
    save.version = SAVE_VERSION;
    const stats = getEffectiveShipStats(save.player);
    if (sourceVersion < 9) {
        const legacy = LEGACY_DURABILITY[activeShipId] ?? LEGACY_DURABILITY.wayfarer;
        const legacyNumber = (value, fallbackValue) => value !== null && value !== '' && Number.isFinite(Number(value))
            ? Number(value)
            : fallbackValue;
        save.player.hull = combinedHullIntegrity(
            legacyNumber(candidate.player?.hull, legacy.hull),
            legacyNumber(candidate.player?.armor, legacy.armor),
        );
        save.player.energy = stats.energyCapacity;
    }
    const currentResource = (value, fallbackValue) => value !== null && value !== '' && Number.isFinite(Number(value))
        ? Number(value)
        : fallbackValue;
    // Fuel was removed (0.8.2px): the afterburner draws energy instead.
    delete save.player.fuel;
    save.player.shield = clamp(currentResource(save.player.shield, stats.shield), 0, stats.shield);
    save.player.hull = clamp(currentResource(save.player.hull, stats.hull), 1, stats.hull);
    save.player.energy = normalizeEnergy(save.player.energy, stats.energyCapacity);
    delete save.player.armor;
    // Schema 9 and older had one hull-wide count. Preserve every remaining
    // round by distributing it across fitted racks in mount order; current
    // saves instead trust their typed per-rack records.
    normalizeLauncherMagazines(save.player, {
        legacyMissiles: sourceVersion < 10
            ? currentResource(candidate.player?.missiles, stats.missileCapacity)
            : undefined,
    });
    // Weapon state hygiene: an unknown weaponId (registry change, corrupted
    // save) falls back to the pulse laser, and every ammo pool clamps to its
    // capacity so imported/hand-edited saves cannot carry negative or
    // overfilled stock.
    if (!WEAPONS[save.player.weaponId])
        save.player.weaponId = 'pulse';
    // Legacy weapon-only ownership is folded into canonical outfitting during
    // normalizeOutfitting. Never append it here: the flat equipment array is a
    // compatibility projection and would be discarded at the runtime boundary.
    for (const id of WEAPON_ORDER) {
        const ammoId = WEAPONS[id].ammoId;
        if (ammoId)
            save.player.ammo[ammoId] = clamp(save.player.ammo[ammoId] ?? 0, 0, AMMO_CAPACITY[ammoId]);
    }
    // Before membership had its own flag, every positive standing was
    // displayed as membership. Preserve that entitlement on the first load.
    const legacyGuilds = !candidate.player?.guildMembers;
    if (legacyGuilds) {
        for (const [guild, rep] of Object.entries(save.player.guildRep))
            if (rep > 0) save.player.guildMembers[guild] = true;
    }
    const raids = candidate.world?.portRaids;
    if (Number.isFinite(raids?.due) && raids.due >= 0) {
        const last = {};
        for (const id of DOCK_LOCATION_IDS)
            if (Number.isFinite(raids.last?.[id]) && raids.last[id] <= save.world.time) last[id] = raids.last[id];
        save.world.portRaids = {due:raids.due,last};
        const raid=raids.active;
        if(!save.player.dockedAt && raid?.kind==='raid' && raid.battle?.site===raid.targetZone
            && Array.isArray(raid.battle.origin) && LOCATIONS[raid.targetZone]?.systemId===save.player.systemId){
            const legacy=!raid.force && Array.isArray(raid.plan?.groups) && Array.isArray(raid.plan.slots)
                && validBattle(raid,save.world.time);
            if(legacy || validFleet(raid.force,raid.id,true))save.world.portRaids.active=raid;
        }
    } else delete save.world.portRaids;
    if (candidate.world?.patrolNegotiation) {
        const ledger=save.world.patrolNegotiation=normalizePatrolNegotiation(candidate.world.patrolNegotiation,save.world.time);
        if(save.player.dockedAt || ledger.active?.systemId!==save.player.systemId)ledger.active=null;
        if(save.player.dockedAt || ledger.response?.[0]?.systemId!==save.player.systemId) delete ledger.response;
    }
    save.world.captains=normalizeCaptains(candidate.world?.captains,save.world.time,save.player);
    save.world.captainAnswered=!save.player.dockedAt && (candidate.world?.captainAnswered===true || save.world.captains.some(c=>c.state==='flying'));
    save.wing=normalizeWing(save,candidate.wing);
    const restoreJob = mission => {
        if (!mission) return false;
        pinWarrant(mission, save.player);
        if (mission.plan && !LOCATIONS[mission.targetZone]) return false;
        if (mission.laneFrom && (!LOCATIONS[mission.laneFrom]?.dockRadius
            || LOCATIONS[mission.laneFrom].systemId !== LOCATIONS[mission.targetZone ?? mission.destination]?.systemId)) return false;
        return restoreWarrant(mission,save.world.seed,save.world.time);
    };
    save.activeMissions = save.activeMissions.filter(restoreJob);
    const promises=save.world.patrolNegotiation?.promises;
    if(promises)for(const [faction,p] of Object.entries(promises)){
        if(p.stage!=='signed')continue;
        p.jobs=p.jobs.filter(id=>save.activeMissions.some(job=>job.id===id && job.kind==='smuggle'));
        if(!p.jobs.length)delete promises[faction];
    }
    // Keep signed routes, deposits, cargo mass and deadlines on older careers.
    for(const job of save.activeMissions){
        if(!job.authored)continue;
        const stage=LOCAL_CONTRACT_CATALOG.find(entry=>entry.id===job.id);
        if(!stage || job.chainLabel===stage.chainLabel || job.storyPath)continue;
        const {chainLabel,stageLabel,title,briefing,cargo}=stage;
        Object.assign(job,{chainLabel,stageLabel,title,briefing});
        if(cargo && job.kind==='transport'){
            job.cargo=job.cargoLabel=cargo;
            const load=save.player.sealedCargo.find(item=>item.missionId===job.id);
            if(load)load.label=cargo;
        }
    }
    for (const [id,board] of Object.entries(save.world.offers))
        if (Array.isArray(board)) save.world.offers[id] = board.filter(m => restoreJob(m) && !(m.kind === 'bounty'
            && !m.authored && !m.rival && LOCATIONS[m.targetZone]?.dockRadius));
    migrateTutorialCampaign(save);
    restoreFrontier(save, candidate.world?.frontier);
    // Re-derive market prices from the current base prices on load, so a
    // balance pass (e.g. ore/salvage revaluation) lands immediately instead of
    // waiting for the next 45s economy tick.
    if (!arenaRun) {
        restoreMarketEvents(save.world, candidate.world?.marketEvents);
        refreshAllPrices(save.world.market, save.world.seed, save.world.economyClock, save.world);
    }
    // Authored local contracts were added after procedural boards already
    // existed in many careers. Reconcile their single story slot on every
    // load so an upgraded save sees the next stage immediately instead of
    // waiting for the board's timed refresh.
    if(save.story.ch1.paulDead)retirePaulContracts(save);
    if (!arenaRun) {
        save.world.localContractOffersDirty = true;
        refreshMissionOffers(save);
        if (legacyGuilds && Object.keys(save.player.guildMembers).length) addMemberOffers(save);
    }
    if ((candidate.version ?? 0) < 13) {
        let refund = 0;
        for (const [id, [cap, cost]] of Object.entries(LEGACY_GUN_AMMO)) {
            const count = Number(candidate.player?.ammo?.[id]);
            if (Number.isFinite(count)) refund += Math.floor(clamp(count, 0, cap)) * cost;
        }
        save.player.credits += refund;
    }
    save.player.ammo = {};
    migrateTutorialCampaign(save);
    // Validate after restoring contracts, tutorial steps and story progress.
    const {player, world} = save;
    // Docked positions used to be anywhere in a buoy's capture sphere.
    // In flight the position is the actual ship. Keep it and rebind the
    // course by ID, just as timetables rebuild their berths from port IDs.
    const dock = LOCATIONS[player.dockedAt];
    if (dock?.surfaceHostId) player.position = [...dock.position];
    world.plannedDestinationId = resolveLocationId(world.plannedDestinationId, save);
    player.navTargetId = resolveLocationId(player.navTargetId, save);
    player.currentTargetId = resolveLocationId(player.currentTargetId, save);
    if (!locationTargetable(LOCATIONS[player.navTargetId], save))
        player.navTargetId = DEFAULT_NAV_LOCATION_BY_SYSTEM[player.systemId] ?? 'shardbelt';
    if (player.currentTargetId && !locationTargetable(LOCATIONS[player.currentTargetId], save))
        player.currentTargetId = player.navTargetId;
    if (world.plannedDestinationId && !locationTargetable(LOCATIONS[world.plannedDestinationId], save))
        world.plannedDestinationId = null;
    if (!arenaRun) trackNewBoards(world.offers);
    return save;
}
export const loadGame = (onRetiredCareer) => {
    if (!storageAvailable())
        return undefined;
    try {
        const raw = window.localStorage.getItem(SAVE_KEY);
        if (!raw)
            return undefined;
        const parsed = JSON.parse(raw);
        if (Number(parsed.version ?? 1) <= 21) {
            if (parsed.settings) saveSettingsPreferences({...parsed.settings, ...loadSettingsPreferences()});
            // The retired career cannot be played. Remove it so the notice and
            // the new-career prompt appear once, not on every start.
            window.localStorage.removeItem(SAVE_KEY);
            onRetiredCareer?.();
            return undefined;
        }
        // JSON.parse just allocated the complete document for this call.
        // Do not stringify and parse the whole galaxy again on every resume.
        return hydrateOwnedSave(parsed);
    }
    catch (error) {
        console.warn('Unable to load save.', error);
        return undefined;
    }
};
export const hasSavedGame = () => {
    try {
        return storageAvailable() && Number(JSON.parse(window.localStorage.getItem(SAVE_KEY))?.version ?? 1) > 21;
    }
    catch {
        return false;
    }
};
export const deleteSave = () => {
    if (!storageAvailable())
        return;
    try {
        window.localStorage.removeItem(SAVE_KEY);
    }
    catch (error) {
        console.warn('Unable to delete save.', error);
    }
};
