import { VoiceChannel } from './voiceChannel.js';
import { voiceFor, voicedIndex } from './shipVoices.js';
import { FieldCollision, segmentSphereHit } from './fieldCollision.js';
import { SIGNAL_RANGE, sitesBySystem, sitesByRoute, passageOpen, unresolvedSignal, signalDetails, signalScanDistance } from './passageDiscovery.js';
import {waitForRenderWork} from './renderWork.js';
import {finishStartupWork, runStartupWork, yieldStartup} from './startupWork.js';
import { normalizeControllerBindings } from './controllerBindings.js';
import { Haptics } from './haptics.js';
import { connectedGamepad } from './gamepad.js';
import {ExplorationMethods} from './exploration.js';
import {DistressMethods} from './distressEvents.js';
import {DISTRESS_ANSWER_RANGE, distressLabel, distressSetup, distressText} from './distressData.js';
import {warmAsteroidTerrain, approachingAsteroidTerrain, SHARDBELT_COLLISION_WARMUP} from './asteroidTerrain.js';
import { SHARDBELT_LAYOUT_VERSION } from './asteroidFieldLayout.js';
import {RACE_HULLS,raceHull,takeRaceHull,returnRaceHull,integrateRaceTurn,integrateRaceVelocity} from './raceHulls.js';
import {createRaceContacts,raceBody,resolveRaceContacts} from './raceContact.js';
import {planRaceTactics} from './raceTactics.js';
import {createRaceDrive,stepRaceDrive,collectRaceStabilizer,sweptBoostHit,raceDistance,raceDraft,RACE_BOOST_SECONDS} from './raceDynamics.js';
import {createRepairDroneState,prepareRepairDrone,applyDroneRepair} from './repairDrones.js';
import {checkpointFrigateEncounter,restoreFrigateEncounter} from './frigateEncounters.js';
import {orphanNpcDrone,equipCareerItems,equipCapitalLoot,makeCareerWreck,combatWreckNode,announceWreckDrop,recoverWreckEntry,lootInReach,lootCollectionEnabled,updateCombatLoot} from './careerLoot.js';
import {equipmentAction,normalizeEquipmentInventory,refreshInventoryProjection,rollEquipmentRecord,inventoryMounts,registerInventoryDefinitions} from './equipmentInventory.js';
import {highestLootRarity} from './lootVisuals.js';
import {equipmentBaseId,forgetEquipmentDefinition} from './equipmentCatalog.js';
import {FLEET_PAINTS} from './fleetPaintCatalog.js';
import {normalizePaintDesign,samePaint} from './paintDesign.js';
import {FLEET_EQUIPMENT,droneDock} from './fleetEquipmentData.js';
import {canonicalFaction,preferredNpcHull,FACTION_NAMES,HOSTILE_REPUTATION,ALLIED_REPUTATION} from './factions.js';
import {CapitalMarkers} from './capitalMarkers.js';
import {OrdnanceMarkers} from './ordnanceMarkers.js';
import {capitalHull,capitalMountPosition,capitalReadout,restoreHeimdallLasers} from './capitalHulls.js';
import {carrierFighterDestroyed,updateCarrierDeparture,updateCarrierRecovery,updateTrafficLaunches} from './arenaBattle.js';
import {FlareSalvo,FLARE_LIFE,COUNTERMEASURE_COOLDOWN,updateCountermeasures} from './countermeasures.js';
import {inGas, radarLimit, advanceVeil, avoidVeilArc, holdVeilFire, veilGunFired, center as veilCenter, veilTraffic} from './locations/veil.js';
import {stepWeather,stormHeading,batteryHeading,checkPreviousDeckTarget,hiddenByCloud,sensorFactor,playerSensorFactor,deckDensity,deckAmbush,radarOffline} from './locations/thunderheadWeather.js';
import {advancePicketRotor,capitalRelation,fieldRackProgress,jammed,jammedRound,lockJammed,leavingScreen} from './picketField.js';
import {TRAFFIC_HULLS,restorePicketMounts,restoreRookeryBays,FRIGATE_TRAFFIC,CORVETTE_TRAFFIC,patrolCapital,convoyVariant,raidCorvette,raidCarrier} from './corvetteMounts.js';
import {CRUISER_GUN,equipCruiser,updateCruiserAttack,updateCruiserBatteries,damageCruiserMount,segmentCruiserMountHit,cruiserSubsystemExplosionScale} from './cruiserCombat.js';
import { prepareLocalPursuit, updateLocalPursuit, driveRecoveryRemaining, PLAYER_RADAR_RANGE, PIRATE_ARRIVAL_MIN } from './combatTravel.js';
import { ARRIVAL_DROP_SECONDS, DEPLOYMENT_SECONDS, DEPLOYMENT_DISTANCE, ARENA_COUNTDOWN_SECONDS, DEPLOYMENT_EASE } from './jumpArrival.js';
import { nearestPlayerBerth, playerBerth, playerBerths, setPlayerBerthResolver, preparePlayerLaunch, stepPlayerDocking } from './playerDocking.js';
import {fittedPlayerBerths,fitSessionPlayerBerths} from './shipLanding.js';
setPlayerBerthResolver(fitSessionPlayerBerths);
import { stationApproach, reserveStationDock, stationTrafficBerthCount, stationVisualSurfaceRadius, stationSurfaceDistance, STATION_LANDING_CLEARANCE_RANGE } from './stationTraffic.js';
import { capitalCollisionVariant, MARCH_HULL_EXTENTS, SHIP_COLLIDER_EXTENTS, SHIP_COLLIDERS, prepareFlightColliders, PLAYER_CONTACT_SCALE, segmentShipColliderHit, shipVsStation, shipVsSphere, shipVsObstacle, shipVsShip } from './shipCollision.js';
import {createMiningContacts,updateMiningContacts} from './miningSurface.js';
import { DRONE_PORTS } from './droneFlight.js';
import {updateNpcDrones,droneUnits,damageNpcDrone} from './npcDrones.js';
import {updatePatrolCapitalAttack,equipCorvette,applyCapitalSubsystemEffects,updateCorvetteWeapons,capitalSubsystemExplosionScale,frigateHullDamageScale,FRIGATE_HULL,equipFrigate,frigateTorpedoLaneClear,updateCapitalBroadsideAttack,updateFrigateBatteries,damageCapitalMount,segmentCapitalMountHit} from './capitalCombat.js';
import {observeIncomingFire, updateCombatIntent, combatThrottle, combatTrackingRate, holdingFiringWindow, BURN_RESERVE} from './combatPiloting.js';
import {planCombatFlight, combatPursuitDirection, friendlyFiringLaneBlocked} from './combatPlanning.js';
import { combatTargetEligible, tracksActivePlayer } from './combatTargeting.js';
import {getPdcDefenseChannel} from './pdcFireControl.js';
import {FLAK} from './bargeLaunchers.js';
// Launch waits at most this long for the local station's collider.
const LAUNCH_STATION_WAIT_MS = 3000;
const FLAK_STILL=Object.freeze([0,0,0]);
import {beforeMemoryJump, scheduleMemoryArrival, tickMemory, rememberPilot, endRival, spawnRival, memoryEncounterOpen, checkpointRival, patrolGreeting} from './careerMemory.js';
import {MISSILE_PADDING,cockpitLockState,updateMissileWarning,guideMissile,beginRackLock,rackLockProgress,torpedoMobilityFactor,wearFighterDrive,relativeIntercept,closestHullPoint} from './weaponFlight.js';
import {crucibleSalvage} from './missionWorldData.js';
import {CRUCIBLE} from './locations/crucibleLayout.js';
import {mineState,tickMine,mineEscape,mineWarrantPosition} from './locations/crucibleFlight.js';
import {fieldClearDistance,fieldCombatSteering} from './fieldCombatNav.js';
import {DEFAULT_NPC_AIM_ERROR,npcTrackedVelocity,npcGunneryProfile,npcTriggerCone,npcTriggerReady,npcShotDirection,recordNpcShot,applyNpcTurnLead} from './npcGunnery.js';
import {ArenaRunMethods} from './arenaRunSession.js';
import {ArenaStagingMethods} from './arenaStaging.js';
import {advanceFieldRoadmap,combatRouteWaypoint,corridorClear} from './fieldRoadmap.js';
import {updateArenaSweep} from './arenaSweep.js';
import {arenaSite} from './arenaSites.js';
import {CampaignWingMethods, campaignWingUnlocked} from './campaignWing.js';
import {writeArenaRun} from './arenaRun.js';
import { updateAutomaticTurrets } from './turrets.js';
import {selectCombatFocus,fireCrossfireOpportunity,npcPlayerAttackWindow} from './combatAwareness.js';
import { aceManeuver, maneuverHeading, maneuverSpeed, maneuverBank } from './aceManeuvers.js';
import { terrainCombatManeuver } from './terrainManeuvers.js';
import { pilotJudgment, judgmentSpeed } from './pilotJudgment.js';
import { integrateFlightTurn, integrateFlightVelocity, steerFlightTurn, registerHitReaction } from './flightDynamics.js';
import { createEnemyLoadout } from './enemyLoadouts.js';
import { weaponDamage, disruptWeapons, disruptionFactor } from './weaponDamage.js';
import {drawWingFire,drawingWing,wingTailThreat,WING_ORDER_GATE} from './wingOrders.js';
import { combatProfile, interceptTime, tacticLegSpeed, advanceCoverSearches, releaseUnavailablePilot, flyFieldTactic, ambushShot } from './combatTactics.js';
import * as THREE from 'three';
import { AudioManager } from './audio.js';
import { FrameBudget, flightFrameRate } from './frameBudget.js';
import { COMMODITIES, CONCORD_CAPITAL_CLASSES, DEFAULT_NAV_LOCATION_BY_SYSTEM, DOCK_LOCATION_IDS, EQUIPMENT, GUILD_RANK_NAMES, LOCATIONS, MARKET_LOCATION_IDS, SHIPS, activityLocationIdsForSystem, displaySpeed, dockLocationIdsForSystem, hyperdriveArrivalRadius, locationInstanceRadius, locationCollisionRadius, navLocationIdsForSystem, sectorEncounterChance, spawnClearance } from './data.js';
import { DRYDOCK, dockLight, dockSensorRange, closeInShadow, dockConceals, dockLockDistance, upperHuntPoint } from './locations/drydockLayout.js';
import { advanceDock, dockSalvage } from './locations/drydock.js';
import { MARCH_HULLS } from './marchTrafficData.js';
import { cancelScheduledSailing, checkpointSailingCargo, settleUnloadedMarchFreight, stageMarchTraffic, stagesMarchTraffic } from './marchTraffic.js';
import { SYSTEMS, routeAvailable, getRoute, hasSystem, jumpPiracyRisk, planRoute } from './galaxy.js';
import {STATION_TRAFFIC_RANGE,STATION_TRAFFIC_TARGET,POLICE_RADIUS,encounterDistances,raidSpawnDistance,traderRaidChance,ambientEncounterCutoffs,DARK_ENCOUNTER_MULT,careerRegion,encounterDelay,careerGroupSize,careerPilotTier,careerCombatHull,portPoliceStrength} from './careerDanger.js';
import { buyCommodity, cargoCapacity, cargoFree, cargoMass, denPrice, recordMarketVisit, refreshAllPrices, sellCommodity, SYNDICATE_DEN_FAVOR, tickEconomy } from './economy.js';
import { InputManager } from './input.js';
import { acceptMission, awardCareerProgress, completeBountyMission, completeChartContracts, completeSiteWork, completeMissionsAtDock, discardMission as discardActiveMission, failExpiredMissions, failMission, joinGuild, missionTargetId, missionTitle, refreshMissionOffers, VALUABLE_CARGO_LABELS, } from './missions.js';
import { RACE_QUEST_ID, createRaceRacers, crossedRaceGate, generateRaceCourse, normalizeRaceRecord, raceCourseUnlocked, racePayout, raceRankLabel, raceRacerTarget, recordRaceResult, stageRaceRacers, updateRaceRacer, advanceRaceRacerGates } from './racing.js';
import { hashString, hashUnsignedDecimal, mulberrySample, clamp, damp, formatCredits, formatNumber, pick, proceduralCallsign, proceduralVesselName, randomBetween, randomInt, seededRandom } from './random.js';
import { EntityStore } from './entityStore.js';
import {spawnCover,advanceCover,bumpCover,queueCapitalSections,advanceCapitalSections,WRECK_IMPACT} from './wreckCover.js';
import { NPC_FIGHTER_SCALE, SpaceRenderer, npcShipScaleForVariant } from './render.js';
import { saveGame } from './save.js';
import { beginSortie, finishSortie, markSortieDocked, recordSortieCredit, recordSortieEncounter, recordSortieUpgrade } from './careerMetrics.js';
import { getQuest, setFlag, setStep, startQuest } from './quests.js';
import { advanceTutorialCampaign, getTutorialQuest, isTutorialActive, skipTutorialCampaign, tutorialCampaignSummary, tutorialLaunchBlock, tutorialContentUnlocked, tutorialPeople, isTutorialGuided, tutorialGateOpen, TUTORIAL_FLIGHT_LESSONS, TUTORIAL_REQUIRED_SUPPLIES, TUTORIAL_MINING_CONTRACT_ID } from './tutorialCampaign.js';
import { TutorialRuntimeMethods, SURVEY_JUMP_MIN_DISTANCE } from './tutorialRuntime.js';
import { TRAVEL_RADIO } from './tutorialRadio.js';
import { playerStrengthValue } from './playerStrength.js';
import { getEffectiveShipStats, dockServiceQuote, repaintCost } from './shipStats.js';
import { WEAPON_DAMAGE_SCALE, weaponAssistCone, weaponRange, weaponShotDamage, ammoCapacity, AMMO_CAPACITY, clearLauncherMagazines, fillLauncherMagazines, launcherMagazineEntries, normalizeLauncherMagazines, syncLauncherMissileTotal, WEAPON_ORDER, WEAPONS, LAUNCHERS, weaponForSlot, weaponForOutfit, launcherForOutfit, weaponIdForOutfit, weaponOwned } from './weapons.js';
import { HULL_HARDPOINTS, OUTFIT_ITEMS, OUTFIT_ITEM_IDS, canonicalOutfitId, collapseOutfittingToSingleShip, commitOutfitting, itemFitsMount, loadoutFor, normalizeOutfitting, outfitItem, projectLegacyEquipment, quoteOutfitting, outfittingUsage } from './outfitting.js';
import { combinedHullIntegrity, normalizeEnergy, SHIELD_ENERGY_PER_POINT, passiveShieldRechargeRate, regenerateCombatResources, registerCombatShieldHit, combatShieldRechargeScale, spendEnergy } from './combatResources.js';
import { commitShipTrade, quoteShipTrade } from './shipTrade.js';
import { TURRET_LAYOUTS } from './turretLayouts.js';
import { SHIP_MOUNT_ANCHORS } from './shipMounts.js';
import { canMineWithHull, createDroneUnit, DRONE_BAY_CAPACITY, DRONE_RULES, DRONE_TYPES, droneBayLayoutFor, normalizeDroneFleet, validateDroneBays,droneUnitAccessible } from './droneData.js';
import { deliverMiningPayload, destroyMiningUnit, finishMiningRecall, miningReservedMass, miningStartEligibility, recallMining, startMining } from './droneMining.js';
import { createMiningDroneSystem } from './droneSystem.js';
import { createPdcDroneController, destroyPdcDrone } from './dronePdc.js';
import { quoteDroneService, commitDroneService } from './droneService.js';
import {PICKET_LOCKER,picketLocker} from './locations/minefieldSalvage.js';
import {enterMinefield, tickMinefield, burstMine, mineAvoidance, minePressure, sightMine, mineShotReady, minefieldArrival, patrolSweep} from './locations/minefield.js';
import {FIELD as WARDLINE_FIELD} from './locations/minefieldLayout.js';
import { asteroidCollisionMesh, asteroidCollisionRadius, generateAsteroidField, buildGraveyardPieces, generateRegionalAsteroidField, generateWreckNodes, graveyardZoneAt, graveyardZoneLabel, GRAVEYARD_MODEL_COLLIDER_MAX_RADIUS, GRAVEYARD_MODEL_WRECKS, REGIONAL_ASTEROID_FIELD_IDS, wreckNodeCollisionRadius } from './worldData.js';
import { steerToward } from './npcNav.js';
import { steerRacePilot } from './raceNavigation.js';
import { PILOT_LINES, pilotMod, rollPilot, TIER_LABELS } from './pilots.js';
import { setLanguage, t } from './i18n.js';
import { MUG_CHANCE, SMUGGLE_CHANCE, createSmuggleTask, createTask, rebasePatrolTask, rollNpcCargo, updateShipAI } from './shipAI.js';
import {leagueTrafficChance,factionsOpposed} from './leagueContent.js';
import { PLAYER_FLYABLE_HULLS, observerRoleFor } from './shipPool.js';
import { paletteForFaction, playerShipVariant, shipVariantForRole } from './voxelModels.js';
import { SENSOR_CLOSE_VISUAL_RANGE, SENSOR_CONTACT_THRESHOLD, SENSOR_HORIZON, SENSOR_IDENTIFY_THRESHOLD, SENSOR_TRACK_THRESHOLD, addEmissionHeat, awarenessState, npcPhysicalSignatureRangeValues, physicalSignatureRangeValues, signatureBand, stepDriveHeat, stepEmissionHeat, stepSensorAwareness } from './sensors.js';
// Location kinds that carry their own music when you fly near them.
const MUSIC_REGION_CONTEXT = Object.freeze({ planet: 'planet', field: 'field', rings: 'field', graveyard: 'graveyard' });
const DEFAULT_GUN_ANCHOR = [0, -.6, -2.8];
// These temporaries belong to the short terrain forecast. They must never alias
// the live ship or a steering vector which the integrator still needs.
const surfaceTangent = new THREE.Vector3();
const forecastPosition = new THREE.Vector3(), forecastVelocity = new THREE.Vector3();
const forecastAngular = new THREE.Vector3(), forecastNose = new THREE.Vector3();
const forecastOrientation = new THREE.Quaternion(), escapeOrientation = new THREE.Quaternion();
const FORWARD = new THREE.Vector3(0, 0, -1);
const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
const tupleDistanceSq = (from, point) => {
    const dx = point[0] - from[0];
    const dy = point[1] - from[1];
    const dz = point[2] - from[2];
    return dx * dx + dy * dy + dz * dz;
};
const npcSpeed = velocity => Math.hypot(velocity[0], velocity[1], velocity[2]);
function rackLaneBlocked(session,ship,start,forward,bearing,distance,targetId) {
    return friendlyFiringLaneBlocked(session,ship,start,forward,distance,targetId) ||
        friendlyFiringLaneBlocked(session,ship,start,bearing,distance,targetId);
}
// Own these vectors per pilot: attack planning reuses the session scratches,
// and resolving another ship must not overwrite a caller's target snapshot.
function npcTargetSnapshot(ship, position, velocity) {
    const target = ship.resolvedTarget ??= { position: new THREE.Vector3(), velocity: new THREE.Vector3() };
    target.position.fromArray(position);
    if (velocity) target.velocity.fromArray(velocity);
    else target.velocity.set(0, 0, 0);
    return target;
}
const npcTargetIsValid = (session, ship, entry, observerCombat, retaliation = false) => {
    if (!entry || entry === ship || !combatTargetEligible(entry))
        return false;
    if (dockConceals(session,entry.position,ship.position)) return false;
    if (entry.arenaFriendlyObjective && !ship.arenaRunEnemy) return false;
    if(session.activeInstanceId==='thunderhead-deck' && (radarOffline(session,ship)||hiddenByCloud(ship.position,entry.position,session.deckWeather)))return false;
    if (observerCombat)
        return Boolean(entry.observerTeam && entry.observerTeam !== ship.observerTeam);
    const probe=ship.factionProbe??={ownerId:ship.id};
    probe.faction=ship.faction;
    const factionOpponent = session.projectileCanHitShip
        ? session.projectileCanHitShip(probe, entry)
        : Boolean(entry.faction && ship.faction && entry.faction !== ship.faction);
    return Boolean(factionOpponent || retaliation && entry.targetId === ship.id);
};
// Keep the AI update callable with lightweight debug/test ship objects that do
// not carry the seeded runtime RNG used by spawned ships.
const FALLBACK_AI_RNG = () => 0.5;
// Situation lines that land at most once per ship (first contact, the player's
// rank, and the valuable-load callouts) — remembered in pilotLineHistory.said.
const PILOT_ONESHOT_KEYS = new Set(['contact', 'rank', 'case', 'cargo']);
const PLAYER_RADIUS = 1.25;
// Shootable torpedo body for the pilot's guns (PDC rounds keep their 1.6 fuse).
const TORPEDO_HIT_RADIUS = 3;
// The player's collision envelope is the GLB hull scaled down by this factor:
// near-misses that look like they clear usually do, while the wide Talon sweep
// still registers. NPCs collide at their full hull (no forgiveness).
// Fallback NPC collision radius for hulls without an explicit entry in
// HULL_FLIGHT_STATS. Debris boxes still resolve against their exact oriented
// surface, but the ship-side envelope is now per-hull so a freighter bumps at
// its corners and an interceptor slips through gaps the barge cannot.
const NPC_SHIP_RADIUS = 1.8;
// A ship below this hull ratio is "badly damaged" and, after clipping a rock,
// re-rolls toward clear open space instead of straight back into the field.
const NPC_BADLY_DAMAGED_HULL_RATIO = 0.6;
// Combat-sim field starts sit inside the cloud, but keep a generous bubble
// around the player so the first frame is a calm staging view rather than an
// immediate collision check. The candidate offsets make this robust to a
// depleted or drifting piece changing the exact centre pocket later.
const ARENA_FIELD_SAFE_CLEARANCE = 320;
const ARENA_FIELD_START_OFFSETS = [
    [0, 0, 0],
    [0, 160, 0],
    [0, -160, 0],
    [180, 0, 0],
    [-180, 0, 0],
    [0, 0, 180],
    [0, 0, -180],
    [120, 120, 120],
    [-120, 120, -120],
    [120, -120, -120],
    [-120, -120, 120],
];
const OBSERVER_MAPS = Object.freeze([
    Object.freeze({ id: 'open', label: 'OPEN SPACE', instanceId: undefined }),
    Object.freeze({ id: 'asteroid-field', label: 'ASTEROID FIELD', instanceId: 'shardbelt' }),
    Object.freeze({ id: 'debris-field', label: 'DEBRIS FIELD', instanceId: 'mourning-line' }),
]);
// Use shipping hull identities and stock fittings, including every capital model.
const OBSERVER_SHIP_TYPES = Object.freeze([
    ...PLAYER_FLYABLE_HULLS.map(id => Object.freeze({ id, label: SHIPS[id].name.toUpperCase(), role: observerRoleFor(id), hullId: id, defaultFit: 'varied' })),
    ...Object.entries(CONCORD_CAPITAL_CLASSES).map(([id, name]) => Object.freeze({ id, label: `${name.toUpperCase()} · ${id.toUpperCase()}`, role: 'patrol', capitalVariant: `concord-${id}` })),
    ...Object.entries(TRAFFIC_HULLS).map(([id,spec])=>Object.freeze({ id, label:id==='siege'||id==='picket'?spec.name:id.toUpperCase(), role:spec.role, capitalVariant:id })),
]);
const OBSERVER_FITS = Object.freeze(['varied', 'balanced', 'assault', 'support', 'beam']);
const OBSERVER_AIM_ERROR_MIN = 1;
const OBSERVER_AIM_ERROR_MAX = 2;
const OBSERVER_DEFAULT_AIM_ERROR = DEFAULT_NPC_AIM_ERROR;
const OBSERVER_MIN_ZOOM = 420;
const OBSERVER_MAX_ZOOM = 5200;
const OBSERVER_MAX_PAN = 4200;
// Mourning arrivals should reveal the battlefield immediately. Stage the ship
// on the approach-facing side of the battleship and walk outward only until a
// 320 km collision-safe point is found. The conservative authored clearance
// sphere bounds the search without forcing the old multi-thousand-kilometre
// perimeter dropout.
const MOURNING_ARRIVAL_WRECK_ID = 'concord-battleship-wreck';
const MOURNING_ARRIVAL_STEP = 80;
const MOURNING_ARRIVAL_STEPS = 24;
// The widest rendered field obstacle (a scaled monolith ≈ 130u × 1.6) exceeds
// the old 140u collision margin, so grid queries must pad by this much to catch
// the surface of the biggest rocks before the ship is inside them.
const MAX_FIELD_OBSTACLE_RADIUS = Math.max(380, Math.ceil(GRAVEYARD_MODEL_COLLIDER_MAX_RADIUS + 4));
// Asteroids render as a distorted sphere scaled per axis. Hard collision AND
// line of sight both test the rock's actual deformed-icosahedron mesh
// (worldData.asteroidCollisionMesh), so a shot is blocked only where rock is
// drawn — the old enclosing box's corners stuck out past the visible rock and
// ate shots in open space. The box survives only as the spawn-clearance
// envelope (derived from this per-axis factor, which sits just under the
// geometry's widest silhouette).
const ENTRY_CLEARANCE = 4;
const ENTRY_SEARCH_RADII = [64, 128, 256, 512, 1024];
const ENTRY_SEARCH_DIRECTIONS = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
    [1, 1, 0],
    [-1, 1, 0],
    [1, -1, 0],
    [-1, -1, 0],
    [1, 0, 1],
    [-1, 0, 1],
    [1, 0, -1],
    [-1, 0, -1],
    [0, 1, 1],
    [0, -1, 1],
    [0, 1, -1],
    [0, -1, -1],
];
const HYPERDRIVE_THREAT_RADIUS = 360;
const HYPERDRIVE_CRUISE_SPEED = 50000;
const DOCK_ASSET_PRELOAD_RADIUS = 80000;
const HYPERDRIVE_DISPLAY_SPEED = 1000;
const HYPERDRIVE_SPOOL_SECONDS = 2;
const HYPERDRIVE_FX_DURATION = 0.9;
const HYPERDRIVE_INTERRUPT_DURATION = 1.1;
const GATE_TRANSITION_SECONDS = 0.52;
// After Rin jumps ahead, Mara's "she never called" transmission waits this
// long so the earn-and-equip stretch is really played before the story calls.
// Give the player a short calm window after an intercept is resolved so a long
// route cannot immediately roll into another hyperdrive ambush.
const HYPERDRIVE_ENCOUNTER_COOLDOWN = 45;
// Salvage ambushes chase the hold's value: below SALVAGE_AMBUSH_FLOOR_WORTH
// claim-jumpers won't bother, and the odds scale linearly up to
// SALVAGE_AMBUSH_MAX_CHANCE at SALVAGE_AMBUSH_MAX_WORTH. The richest holds
// draw a second pirate, whose odds ramp across the escort worth band.
const SALVAGE_AMBUSH_FLOOR_WORTH = 200;
const SALVAGE_AMBUSH_MAX_WORTH = 1700;
const SALVAGE_AMBUSH_MAX_CHANCE = 0.5;
const SALVAGE_AMBUSH_ESCORT_MIN_WORTH = 500;
const SALVAGE_AMBUSH_ESCORT_MAX_WORTH = 1400;
// Claim-jumpers are not parked on the wreck: they only move once the beam has
// been running a while, so an ambush never opens the moment salvage starts.
const SALVAGE_AMBUSH_DELAY = 4;
// Mining jackpot: a fully depleted asteroid occasionally reveals a gold
// pocket (the mining mirror of the salvage equipment drop). Seeded per node,
// so the same rock strikes the same pocket every career.
const GOLD_POCKET_CHANCE = 0.08;
const GOLD_POCKET_MIN = 1;
const GOLD_POCKET_MAX = 3;
const MINING_DRONE_ACTION_LABELS = Object.freeze({
    'can-start': 'DEPLOY MINING DRONES', 'can-recall': 'RECALL MINING DRONES',
    recalling: 'DRONES RECALLING · WAIT FOR RETURN', 'no-bay': 'NO DRONE BAYS ON THIS HULL',
    'no-mining-bay': 'NO BAY SET TO MINING', 'no-stock': 'NO OPERATIONAL MINING DRONES · FIT AT DOCK',
    'no-miners': 'NO MINING DRONES READY', unscanned: 'SCAN ASTEROID FIRST',
    'out-of-range': 'DRONES OUT OF RANGE · WITHIN {range} km OF SURFACE',
    exhausted: 'DEPOSIT EXHAUSTED', 'deposit-reserved': 'ORE ALREADY RESERVED',
    'cargo-full': 'CARGO FULL · INCLUDING INBOUND ORE', 'invalid-target': 'SELECT AN ASTEROID',
    'target-changed': 'SELECT AN ASTEROID', 'target-lost': 'ASTEROID NO LONGER AVAILABLE',
    docking: 'LAUNCH BEFORE DEPLOYING DRONES', 'ship-destroyed': 'SHIP UNAVAILABLE',
    hyperdrive: 'EXIT HYPERDRIVE BEFORE DEPLOYING', 'miners-busy': 'DRONES BUSY · RECALL REQUIRED',
});
// A staked claim occasionally draws a rival prospector who contests the rock
// mid-cut. Seeded per claim node, so the same seam disputes the same way every
// career, and it fires at most once per claim.
const CLAIM_DISPUTE_CHANCE = 0.35;
// A rival doesn't contest the rock on the first ore out: they only move after
// a couple of units have been cut, so disputes land mid-seam, not at the start.
const CLAIM_DISPUTE_AFTER_UNITS = 2;
const CLAIM_DISPUTE_LINES = [
    t('That seam is under my crew\'s claim. Cut it any deeper and you will answer for it.'),
    t('You are on registered ground, spacer. My board holds the papers on this rock.'),
    t('Walk away from that cut and this stays civil.'),
    t('That is my ore you are beaming. Step off or get spaced.'),
    t('You have cut enough of my rock. Take what you have and go.'),
];
// Most pirate encounters open with a standoff ("mugging") instead of gunfire:
// the lead hails and demands a share of the most valuable cargo — or, when the
// hold is empty, a toll priced off the ship and its outfit (never the pilot's
// wallet) — with a short window to comply. Compliance means the group takes its
// cut and breaks off; firing or letting the clock expire commits them to the
// fight. Gold-heat intercepts reuse the same machinery with a syndicate-tipped
// demand for every gram of gold aboard.
const MUG_STANDOFF_SECONDS = 9;
const MUG_CARGO_SHARE = 0.5;
const MUG_TOLL_MIN = 120;
const MUG_TOLL_MAX = 600;
const MUG_TOLL_SHARE = 0.06;
// How big a cut a mugger wants, by temperament: timid pirates settle for a
// light toll, aggressive ones try to take the hold's cream. Steady sits on
// the MUG_CARGO_SHARE baseline.
const MUG_TEMPERAMENT_SHARE = {
    timid: 0.35,
    steady: 0.5,
    aggressive: 0.7,
    flamboyant: 0.55,
};
const MUG_DEMAND_LINES = [
    t('Drop {demand} and keep the hull. {seconds} seconds.'),
    t('Nice hold you have there. Hand over {demand} and we fly on. {seconds} seconds.'),
    t('Toll time, spacer. {demand}, or we pry it out of your wreck. {seconds} seconds.'),
    t('We are not asking twice. {demand}. {seconds} seconds.'),
];
const MUG_EMPTY_LINES = [
    t('Nothing worth the fuel. Clear off, spacer.'),
    t('An empty hold. Not worth the ammo — fly on.'),
    t('You are not worth our time. Go.'),
];
// Claim-jumpers want the wreck, not a kill: they demand the salvage itself.
// They only move once the pilot has been cutting a while, so the lines own the
// timing — the pirates watched the work and are collecting the haul.
const SALVAGE_DEMAND_LINES = [
    t('Nice cutting, spacer. Drop {demand} and clear off. {seconds} seconds.'),
    t('We watched you work that wreck. Hand over {demand}. {seconds} seconds.'),
    t('You pulled the salvage. We will take {demand}. {seconds} seconds.'),
    t('That haul has our name on it. {demand}, now. {seconds} seconds.'),
];
// A show of force can end a standoff before it becomes a fight: a hit on a
// demanding pirate may scare the group off, with timid leads folding easiest
// and aggressive ones fighting to the last.
const MUG_SCARE_OFF = {
    timid: 0.5,
    steady: 0.18,
    aggressive: 0.02,
    flamboyant: 0.12,
};
const MUG_SCARE_LINES = [
    t('Forget it — this one fights. We will find easier prey.'),
    t('Not worth the hull damage. Break off!'),
    t('They shoot back! Disengage, disengage!'),
];
const GOLD_DEMAND_LINES = [
    t('Jettison the gold and we all fly home. {seconds} seconds.'),
    t('We know what you sold. Drop the gold, keep the ship. {seconds} seconds.'),
    t('The syndicate wants its cut. Eject the gold or we take it off the wreck. {seconds} seconds.'),
    t('Nice haul, miner. Leave the gold drifting and nothing gets scuffed. {seconds} seconds.'),
];
// Neutral traffic says one thing when the player slips close (see
// maybeNeutralChatter): patrols keep their official voice, everyone else greets
// by temperament from the PILOT_LINES pools.
const PATROL_GREET_LINES = [
    t('Concord patrol. Mind the cordon, pilot.'),
    t('Traffic control has you on approach. Keep it clean.'),
    t('Quiet night. Keep it that way, spacer.'),
    t('Civilian traffic is logged. Safe docking.'),
];
// Opportunists: spacers who saw the player at work (beaming ore, stripping a
// wreck, or hauling a valuable hold) occasionally decide the haul is worth
// taking — but only where the local patrols are not watching. The odds scale
// with how loud the work is (extracting now + a rich hold), and the lines own
// the "we watched you" timing.
const OPPORTUNITY_CHANCE = 0.22;
const OPPORTUNITY_HOLD_WORTH = 400;
const OPPORTUNITY_RECENT_SECONDS = 6;
const OPPORTUNITY_MAX_POLICE = 0.35;
const OPPORTUNITY_DEMAND_LINES = [
    t('Saw you working that rock. Drop {demand} and fly. {seconds} seconds.'),
    t('You have been busy, spacer. Leave {demand} and we all fly on. {seconds} seconds.'),
    t('Nice little haul you are building. Hand over {demand}. {seconds} seconds.'),
    t('We watched you fill that hold. {demand}, now. {seconds} seconds.'),
];
// A follow-on ambush (the player was seen working within SEEN_WORKING_SECONDS)
// that finds an empty hold breaks off with the "watched you work" voice too.
const OPPORTUNITY_EMPTY_LINES = [
    t('You worked all that for nothing? Not worth the fuel. Go.'),
    t('An empty hold after all that effort. Clear off.'),
    t('All that work and nothing to show. Fly on.'),
];
// Station-approach traders occasionally hail with market banter instead of a
// plain greet. The line keys off the live price at their station, so a
// commodity trading well draws a tip and one in the gutter draws a grumble —
// the traffic reads as working pilots, not scenery.
const MARKET_BANTER_CHANCE = 0.45;
const MARKET_BANTER_GOOD_PRICE = 1.12;
const MARKET_BANTER_BAD_PRICE = 0.9;
const MARKET_BANTER_COMMODITIES = ['medicine', 'electronics', 'machinery', 'luxuries', 'arms', 'ore'];
const MARKET_BANTER_TIP_LINES = [
    t('{commodity} is trading at {price} cr here. Worth a run if you have the hold.'),
    t('They are paying {price} cr for {commodity} right now. Do not tell everyone.'),
    t('Lucky break for you — {commodity} is going for {price} cr at {station}.'),
];
const MARKET_BANTER_GRUMBLE_LINES = [
    t('{price} cr for {commodity}? Highway robbery. I am flying out of here.'),
    t('They want {commodity} but only pay {price} cr. Not worth the fuel.'),
    t('Do not haul {commodity} to {station} — they are paying a pittance, {price} cr.'),
];
const MARKET_BANTER_FLAT_LINES = [
    t('{commodity} sits at {price} cr here. Nothing special, but it moves.'),
    t('Just offloaded {commodity} at {price} cr. Steady money, no fuss.'),
    t('{price} cr for {commodity} at {station}. Fair enough, I suppose.'),
];
// Concord capital traffic is landmark-scale, not part of the random encounter
// table. One frigate may work Rook's Helios lanes; Meridian Prime also fields
// a frigate and its sole battleship guard. No other system can spawn one.
const CAPITAL_TRAFFIC_CHECK_SECONDS = 1;
const CAPITAL_HOMEWORLD_RANGE = 7000;
const CAPITAL_GATEHOUSE_RANGE = 5200;
const CAPITAL_ROOK_RANGE = 3600;
// A patrol's passing greeting invites a reply while the call is up: a small
// Concord reputation courtesy for acknowledging the cordon pilot.
const PATROL_REPLY_SECONDS = 12;
const PATROL_REPLY_REP = 2;
const PATROL_REPLY_LINES = [
    t('Acknowledged, pilot. Concord appreciates the courtesy.'),
    t('Good flying, spacer. Report any trouble on the lanes.'),
    t('Noted. Keep the peace and we stay friendly.'),
];
// Search AI: only a ship that already had the player resolved — and then lost
// the signal — opens a search at the last-known position. A patrol that
// watched a dark contact vanish sweeps it (blue ring); a hostile actually
// targeting the player that lost the resolve sweeps it too (red ring). The
// searcher flies to the anchor, then randomly fans out across the sweep radius
// for a timed window before giving up for a cooldown. Being caught running
// dark dings Concord standing once per catch; re-resolving a searched contact
// closes the search with a hail (patrol) or an engagement (hostile).
const SEARCH_RADIUS = 100;
const SEARCH_SWEEP_SECONDS = 12;
// How long the approach may take before the sweep starts anyway: a last-known
// position that sits inside a rock cluster is unreachable (avoidance orbits
// it), and a search that can never arrive must not circle forever — fan out
// from the nearest reachable point instead.
const SEARCH_APPROACH_TIMEOUT = 20;
const SEARCH_COOLDOWN = 28;
// Patrols now run a readable challenge instead of applying an instant fine.
// The pilot has time to transmit identity and slow down; only a completed scan
// can seize contraband, and refusing is only tied to the pilot when Concord
// actually resolved their identity.
const PATROL_INSPECTION_REPLY_SECONDS = 10;
const PATROL_INSPECTION_SCAN_SECONDS = 4;
const PATROL_INSPECTION_RANGE = 420;
const PATROL_INSPECTION_SPEED = 15;
const PATROL_REFUSAL_REP = -3;
// The approach pass pushes harder than the patrol cruise (0.5x) but stays
// slower than any lit hull at full throttle (0.85 * 36 patrol = 30.6 vs the
// slowest player hull at 34), so a dark pilot who commits to running bleeds
// the distance past the dark-detection line and escapes to the last-known
// sweep.
const PATROL_SEARCH_SPEED_MUL = 0.85;
const PATROL_SEARCH_LINES = {
    firm: [
        t('Contact reacquired. Staying with you.'),
        t('Contact reacquired. Continuing the check.'),
    ],
    // Spoken the moment the patrol loses a contact it had resolved and opens
    // the sweep — the player hears that they were just shaken, not silently
    // flagged and forgotten.
    lost: [
        t('Signal dropped. Sweeping the last-known position.'),
        t('Contact lost. Fan out and keep searching.'),
        t('Lost the signature. Sweeping the sector.'),
    ],
};
const PATROL_INSPECTION_LINES = {
    hail: [
        t('{name} to unidentified vessel: transmit ID, slow below {speed}, and hold for inspection.'),
        t('Concord patrol: bring your transponder online and reduce speed for a cargo scan.'),
        t('Unidentified contact, hold course. Transmit identity and prepare for inspection.'),
    ],
    clear: [
        t('Inspection complete. Manifest is clean — carry on.'),
        t('Cargo scan clear. Thank you for cooperating, pilot.'),
    ],
    refusal: [
        t('Inspection refused. Logging the contact and pursuing.'),
        t('You were ordered to hold. Concord is marking this as a refusal.'),
    ],
};
// A hostile that loses the resolve voices the same beat: it knows the pilot
// slipped away, and it says so before sweeping the last-known spot.
const SEARCH_LOST_HOSTILE_LINES = [
    t("Where'd you go? Rocks will not save you."),
    t('Lost you for a second. I will find you again.'),
    t('Slipped away, did you? Not far enough.'),
];
// A hunter's first hail on a fresh ship victim — the beat before the guns:
// the mark bolts, the pirate closes, then the fight starts (see hailHuntChase).
const PIRATE_CHASE_LINES = {
    timid: [t('Hold course and I will only take the cargo.'), t('Slow down. I want the hold, not the fight.')],
    steady: [t('You are hauling something worth my fuel. Hold course.'), t('Cut your engines. I will inspect the cargo.')],
    aggressive: [t('Run and I will burn your tail off. HOLD COURSE.'), t('Stop or I will shred you, freighter.')],
    flamboyant: [t('A ship like mine deserves a better cargo than yours. Hold still.'), t('Do not make me work for it, freighter.')],
};
// Rescue & distress. A civilian that takes a hit from a hostile NPC raises a
// distress beacon (DISTRESS_WINDOW seconds) that surfaces its position on the
// radar rim and the nav map even beyond the standard sensor horizon, with one
// MAYDAY callout per ship per DISTRESS_CALL_REPEAT. When the player destroys
// or drives off the attacker that was actively hitting that civilian (a hit
// within RESCUE_GRATITUDE_WINDOW), the saved pilot sends thanks and a small
// tip over the comms.
const DISTRESS_WINDOW = 60;
const DISTRESS_CALL_REPEAT = 90;
const RESCUE_GRATITUDE_WINDOW = 60;
const RESCUE_TIP_BASE = 140;
const RESCUE_TIP_RANGE = 240;
const RESCUE_GRATITUDE_LINES = [
    t('You saved my hull back there. Credits are on their way — stay sharp, spacer.'),
    t('That pirate was about to gut my hold. Thank you — really.'),
    t('I owe you one. The tip does not cover it, but it is something.'),
    t('Another few seconds and I was scrap. You fly like you mean it.'),
    t('My cargo is safe because of you. Wired what I could spare.'),
];
// A Concord patrol stops a dark smuggler: hail to stand by, then either the
// smuggler dumps the hold (the evidence hits space and the patrol breaks off)
// or bolts and the patrol gives chase until it gives up and returns to lane.
const PATROL_ARREST_LINES = {
    hail: [
        t('{smuggler}, this is Concord patrol. Cut your engines and hold for inspection.'),
        t('{smuggler}, you are running dark. Stop and stand by for a scan.'),
        t('Dark transponder, {smuggler}. Hold course or I will light you up.'),
        t('Concord patrol to {smuggler}: shut down and prepare for inspection.'),
    ],
    giveup: [
        t('Lost the signal. Back on the lane.'),
        t('No sign of them. Resuming patrol.'),
        t('Slipped away in the dark. Resuming patrol.'),
    ],
};
// What a caught smuggler jettisons when it dumps the hold.
const SMUGGLER_HOLD_POOL = ['arms', 'luxuries', 'electronics', 'medicine'];
// How long a patrol keeps a caught smuggler in chase before giving up and
// returning to its lane, and how far away it can first resolve one.
const PATROL_ARREST_MIN_SECONDS = 14;
const PATROL_ARREST_MAX_SECONDS = 24;
const PATROL_ARREST_RANGE = 500;
// Odds a caught smuggler dumps the hold (the patrol breaks off with the
// evidence) rather than bolting for it.
const SMUGGLER_DUMP_CHANCE = 0.45;
// The player's smuggler bust: a flat fine plus a per-crate levy, and a
// Concord standing hit far heavier than a plain dark catch (PATROL_CATCH_REP).
const SMUGGLE_BUST_FINE = 500;
const SMUGGLE_BUST_PER_UNIT = 60;
const SMUGGLE_BUST_REP = -8;
const PATROL_BUST_LINES = [
    t('Sealed cargo logged. You are flagged, pilot — the cordon will not forget this.'),
    t('Cut engines. The syndicate cargo is seized, and the fine is yours.'),
    t('Running dark with a sealed manifest. Consider this your one warning — logged and fined.'),
];
// How long "seen working" sticks after the player runs the beam: long enough
// for word to travel, so a follow-on hyperdrive ambush can use the opportunist
// lines instead of a plain mug.
const SEEN_WORKING_SECONDS = 120;
const ENCOUNTER_LOCK_RADIUS = 8000;
// Pilots can reach a port before the player's active instance changes.
const flightBodies = new Map();
for (const location of Object.values(LOCATIONS)) {
    if (location.surfaceHostId || !['station','planet'].includes(location.kind)) continue;
    const bodies = flightBodies.get(location.systemId) ?? [];
    const [x,y,z] = location.position;
    bodies.push({id:location.id, planet:location.kind === 'planet', x,y,z,radius:location.radius,
        collisionRadius:location.kind === 'planet' ? location.radius + 2 : location.radius * .72});
    flightBodies.set(location.systemId,bodies);
}
const AUTO_DOCK_SPEED = 15;
const STATION_LANDING_BEACON_RANGE = 400;
const COMBAT_CALM_SECONDS = 40;
const HYPERDRIVE_ALIGNMENT = 0.88;
// Manual flight is deliberately neither an aircraft rail nor full six-axis
// Newtonian simulation. With assistance, manoeuvring thrusters take about a
// second to pull an old velocity vector onto the nose and braking is limited
// by counter-thrust. Without assistance, cutting or lowering the throttle does
// not erase momentum: the pilot must point thrust against the existing vector.
// The radar's inner-disc expansion anchor: almost all combat happens inside
// this range (the guns' effective range sits around 140 km), a thin sliver of
// the 1000 km horizon — so drawRadar gives everything inside it extra space
// while the scan ring (500 km) and beyond stay on the linear scale.
const RADAR_COMBAT_RANGE = 200;

function withinBerthCorridor(position, berth) {
    if (!berth?.pad || !berth?.gate) return false;
    const ax = berth.pad[0], ay = berth.pad[1], az = berth.pad[2];
    const dx = berth.gate[0] - ax, dy = berth.gate[1] - ay, dz = berth.gate[2] - az;
    const lengthSq = dx * dx + dy * dy + dz * dz;
    if (lengthSq < 1e-8) return false;
    const px = position.x - ax, py = position.y - ay, pz = position.z - az;
    const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / lengthSq));
    const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t;
    return ex * ex + ey * ey + ez * ez <= berth.corridorRadius * berth.corridorRadius;
}
// NPCs carry the base sensor fit (no mk2). Identity broadcasts reach this
// horizon; a dark ship is detected only inside its physical-signature range.
const NPC_SENSOR_RANGE = SENSOR_HORIZON;
// The visual lock, Star-Sector style: a target the pilot has locked stays
// tracked to this range no matter how dark it runs, and only breaks when
// debris or an asteroid blocks the line of sight for this long. Both apply to
// the player's locks — a locked dark pirate is still readable to 1000 km; a
// rock hides it for at most 5 seconds before the lock drops to a last-known
// cross.
const VISUAL_LOCK_RANGE = 1000;
// Lost contacts: a signal the dish just stopped resolving lingers as a cross
// at its last known position — solid for the hold window, then fading out
// over the fade window (15 seconds total).
const LOST_CONTACT_HOLD_SECONDS = 5;
const LOST_CONTACT_FADE_SECONDS = 10;
const LOST_CONTACT_LIFETIME = LOST_CONTACT_HOLD_SECONDS + LOST_CONTACT_FADE_SECONDS;
// How long a ship that just had the pilot resolved keeps the resolve when the
// pilot slips behind a rock while still inside sensor range — breaking visual
// contact is a tracked maneuver (hold the line for a couple of seconds), not
// a one-frame flicker, Star-Sector style. Only occlusion earns the grace; a
// signature that simply vanishes (range) opens the search immediately.
const OCCLUSION_TRACK_SECONDS = 2.5;
// The threat-awareness multipliers: a hostile identity broadcast can be
// resolved beyond the ordinary radar horizon, giving the pilot actionable
// early warning. Dark contacts receive no multiplier and must build a track
// inside their own physical-signature range.
const TARGET_REACQUIRE_INTERVAL = 1; // Simulation seconds between automatic selection cues.
const THREAT_NEAREST_MULT = 2.4;
// The syndicate berth: a participating port admits an unlicensed dark ship for
// a flat handling fee plus a cut of the hold. Concord ports deny clearance;
// frontier ports remain open.
const SYNDICATE_FEE_FLAT = 150;
const SYNDICATE_FEE_RATE = 0.12;
// The extraction beam creates a large physical signature without revealing
// identity. Pirates on the fringes can converge on that signal while it runs.
const BEAM_AMBUSH_CHANCE = 0.3;
const BEAM_AMBUSH_MIN = 9;
const BEAM_AMBUSH_MAX = 15;
// Nav-map contact radii: ships track the full sensor horizon (radarRange, read
// in buildNavigationMapModel) so the map and radar show the same volume;
// resources and wrecks key to the shorter scan ranges instead.
const MAP_RESOURCE_CONTACT_RANGE = 300;
const MAP_RESOURCE_CONTACT_LIMIT = 48;
// Pickups (ejected cargo, combat drops) surface on the nav map like the radar
// shows them — any crate inside the sensor horizon — capped so a busy furball
// doesn't flood the contact list.
const MAP_PICKUP_CONTACT_LIMIT = 24;
// Staked claims surface on the nav map at an extended "from orbit" range so the
// pilot can find their rock without scanning half the field first.
const MAP_CLAIM_CONTACT_RANGE = 1000;
const MAP_WRECK_CONTACT_RANGE = 600;
const MAP_WRECK_CONTACT_LIMIT = 48;
const TARGET_TAP_DRIFT = 14;
const TARGET_CYCLE_WINDOW_MS = 2000;
// Fixed-timestep simulation: the sim advances in exact 1/60s steps regardless of
// render rate, so combat feel is frame-rate independent and headless probes are
// deterministic. Leftover frame time is carried in simAccumulator and the render
// interpolates between the previous and current sim states by that fraction.
const SIM_STEP = 1 / 60;
const MAX_SIM_STEPS = 6;
// Strafing-run dogfight pacing (WW2 fighter / Privateer jousting): close in, fire,
// blow past, then extend before turning back. No point-blank hugging, no endless circles.
const ATTACK_PASS_RANGE = 55;
// Beyond this range a timid pilot only calls for help when a hit actually
// bites hull — long-range potshots that just graze shields aren't worth a
// MAYDAY. Sits just past the player's max bolt range (~277), so the rule only
// bites when the fight is genuinely long.
const DISTRESS_CLOSE_RANGE = 300;
// How close the player must get before a pilot mutters a proximity line — an
// edge-triggered reaction to being noticed, separate from the timed chatter.
const PROXIMITY_RANGE = 350;
// Neutral/friendly traffic only speaks when the player is genuinely beside
// them — a passing line, not long-distance chatter.
const NEUTRAL_CHAT_RANGE = 50;
// One voice at a time: the minimum gap between pilot lines, so a furball of
// hostiles can't drown the comms bar — each line is fully visible before the
// next lands. Story lines bypass the gate (they mute everything else).
const CHATTER_GAP = 9;
// Not every line is worth the channel (user: too much chatter and repetition).
// Essential lines (orders, inspections, surrender, convoys, mugs) only need
// CHATTER_GAP. Tactical calls wait `gap` seconds after the previous line of any
// kind, optional chatter (banter, taunts, greetings, cries) longer, and neither
// repeats a line heard within `repeat` seconds. Tactical events also keep their
// own TACTICAL_EVENT_GAP, so one fight does not call "cover" every pass.
const CHATTER_TIERS = { essential: { gap: 0, repeat: 0 }, tactical: { gap: 15, repeat: 120 }, ambient: { gap: 30, repeat: 300 } };
const TACTICAL_EVENT_GAP = 30;
const TACTICAL_LINES = {
    cover: ["Shields failing. Taking cover!", "Too hot! Ducking behind cover.", "Cover me. Shields won't hold."],
    flank: ["Going around. Keep them busy!", "Draw their fire. I'll take the flank.", "Stay on them. Coming in wide."],
    spring: ["Now! Hit them!", "There's our mark. Jump them!", "Right on cue. Guns hot!"],
    guns: ["Port gun keeps cutting out.", "Guns are skipping.", "Half my bursts are blanks."],
    drive: ["Drive's hit. No boost!", "Lost my burner!", "Drive's limping. Still here."],
    kill: ["Splash one!", "Scratch that one.", "Got one. Moving on."],
    tail: ["Break! Bandit on your six!", "Check six. You've got company.", "Tail! Get off that line!"],
};
// How often the first scan of a recognized pilot offers a favor (a valuable
// wreck tip or a market contact) instead of just a deferential scan.
const PILOT_FAVOR_CHANCE = 0.35;
// How much more likely a wary pilot (one who escaped after surrendering) is
// to give up on any hull hit than their temperament would normally allow.
const WARY_FLEE_MULTIPLIER = 1.5;
// Marker shown in the target monitor for a ship whose pilot remembers the
// player from a previous surrender (spared or escaped).
const SPARED_MARK = '✦';
const SCAN_COMMODITY_LABELS = {
    electronics: 'ELECTRONICS',
    machinery: 'MACHINERY',
    medicine: 'MEDIGEL',
    scrap: 'SCRAP',
    arms: 'ARMAMENTS',
    water: 'WATER',
    food: 'PROTEIN',
    luxuries: 'LUXURIES',
};
// Which surrender action a beaten pilot picks, weighted by temperament: run,
// jettison cargo or pay and run, or power down (optionally after dumping the
// hold). Timid pilots give up everything; aggressive pilots mostly run and
// almost never power down.
// Boarding a surrendered ship needs no button: hold within scan range of a
// powered-down prize for BOARDING_SECONDS and the prize crew takes it. Taking a
// pilot alive pays more than a kill and keeps the whole hold and every fitting.
export const BOARDING_SECONDS = 2;
export const CAPTURE_BOUNTY_MULTIPLIER = 1.2;
const SURRENDER_WEIGHTS = {
    timid: { flee: 1, eject: 3, pay: 3, down: 2, downEject: 4, downPay: 4 },
    steady: { flee: 3, eject: 2, pay: 2, down: 2, downEject: 1, downPay: 1 },
    aggressive: { flee: 6, eject: 2, pay: 1, down: 1, downEject: 0, downPay: 0 },
    flamboyant: { flee: 2, eject: 4, pay: 3, down: 1, downEject: 2, downPay: 1 },
};
// What a surrendering pilot jettisons, by role: the hold matches what the
// ship would actually be hauling — trade goods from a freighter, ore from a
// miner, looted tech (and the occasional smuggled arms, already a wreck-
// salvage type) from pirates and bounty targets.
const SURRENDER_EJECT_POOLS = {
    trader: ['water', 'food', 'medicine', 'electronics', 'machinery', 'luxuries'],
    miner: ['ore', 'machinery', 'scrap'],
    patrol: ['food', 'water', 'medicine'],
    pirate: ['electronics', 'machinery', 'scrap', 'luxuries'],
    bounty: ['electronics', 'machinery', 'luxuries', 'arms'],
    escort: ['electronics', 'machinery', 'scrap', 'luxuries'],
};
// Miners occasionally strike gold in the field, so a surrendered or destroyed
// miner rarely carries a nugget alongside its ore and scrap.
const MINER_GOLD_DROP_CHANCE = 0.12;
// Hull-appropriate flight tuning: the voxel model decides how a ship flies,
// not just what it looks like. Light interceptors turn on a dime; freighters
// wallow through their turns.
const HULL_FLIGHT_STATS = {
    blade: {speed:SHIPS.blade.maxSpeed,afterburnSpeed:SHIPS.blade.afterburnSpeed,turnRate:SHIPS.blade.angularAcceleration,collisionRadius:2,hullHalfExtents:[6.94,1.77,6.96]},
    speedster: {speed:SHIPS.speedster.maxSpeed,afterburnSpeed:SHIPS.speedster.afterburnSpeed,turnRate:SHIPS.speedster.angularAcceleration,collisionRadius:2,hullHalfExtents:[2.073164,1.394883,5.50065]},
    legionary: {speed:SHIPS.legionary.maxSpeed,afterburnSpeed:SHIPS.legionary.afterburnSpeed,turnRate:SHIPS.legionary.angularAcceleration,collisionRadius:2,hullHalfExtents:[5.000168,2.039808,6.181082]},
    andromeda: {speed:SHIPS.andromeda.maxSpeed,afterburnSpeed:SHIPS.andromeda.afterburnSpeed,turnRate:SHIPS.andromeda.angularAcceleration,collisionRadius:2,hullHalfExtents:[7.18873,3.135462,7.958322]},
    torsas: {speed:SHIPS.torsas.maxSpeed,afterburnSpeed:SHIPS.torsas.afterburnSpeed,turnRate:SHIPS.torsas.angularAcceleration,collisionRadius:2,hullHalfExtents:[2.896551,3.424226,7.999852]},
    astra: {speed:SHIPS.astra.maxSpeed,afterburnSpeed:SHIPS.astra.afterburnSpeed,turnRate:SHIPS.astra.angularAcceleration,collisionRadius:2,hullHalfExtents:[4.385996,2.929649,6.399973]},
    // hullHalfExtents: the GLB hull's half-size in the ship frame —
    // [starboard X, up Y, forward Z] — measured from the baked models
    // (GLB_SHIP_CONFIG yaw + scale). The player's hard collision is an
    // oriented ellipsoid of these, so the ship bumps at its visible hull.
    kestrel: { speed: 40, afterburnSpeed: 60, turnRate: 1.5, collisionRadius: 1.3, hullHalfExtents:[1.4091,2.4217,6.0939] }, // escort — light interceptor
    demon: {speed:SHIPS.demon.maxSpeed,afterburnSpeed:SHIPS.demon.afterburnSpeed,turnRate:SHIPS.demon.angularAcceleration,collisionRadius:1.8,hullHalfExtents:[5.927050044780437, 1.273088291120429, 5.5]},
    mule: {speed:SHIPS.mule.maxSpeed,afterburnSpeed:SHIPS.mule.afterburnSpeed,turnRate:SHIPS.mule.angularAcceleration,collisionRadius:2.6,hullHalfExtents:[3.5684466405436117, 2.1483087032193384, 10.4]},
    scrapper: {speed:SHIPS.scrapper.maxSpeed,afterburnSpeed:SHIPS.scrapper.afterburnSpeed,turnRate:SHIPS.scrapper.angularAcceleration,collisionRadius:1.5,hullHalfExtents:[6.5715,1.74525,5.629]},
    talon: { speed: 38, afterburnSpeed: 57, turnRate: 1.35, collisionRadius: 1.5, hullHalfExtents:[5.5822,1.38077,5.18105] }, // pirate — baseline fighter
    lancer: { speed: 43, afterburnSpeed: 64, turnRate: 1.25, collisionRadius: 2.0, hullHalfExtents:[6.789783316969873,2.0484659062027935,6.559161051750184] }, // bounty — gunship: fast, slower to turn
    warden: { speed: 36, afterburnSpeed: 0, turnRate: 1.1, collisionRadius: 1.9, hullHalfExtents:[4.779000014066696, 3.17419992685318, 5.941299819946289] }, // patrol — medium
    prospector: { speed: 24, afterburnSpeed: 0, turnRate: 0.9, collisionRadius: 2.2, hullHalfExtents:[3.595488,2.99199,6.979727] }, // miner — agile industrial
    'atlas-freighter': { speed: 27, afterburnSpeed: 0, turnRate: 0.55, collisionRadius: 2.9, hullHalfExtents:[3.958028,3.920304,12.33277] }, // trader — ponderous
    caravan: { speed: 20, afterburnSpeed: 0, turnRate: .15, collisionRadius: 26, hullHalfExtents: [8.6,7,26] },
    rookery: { speed: 20, afterburnSpeed: 0, turnRate: .15, collisionRadius: 28, hullHalfExtents: [10,7,28] },
    skidbladnir: { speed: 22, afterburnSpeed: 0, turnRate: .16, collisionRadius: 30, hullHalfExtents: [11,8,30] },
    drover: { speed: 25, afterburnSpeed: 0, turnRate: .25, collisionRadius: 14, hullHalfExtents: [5.5,4.3,14] },
    ironjaw: { speed: 30, afterburnSpeed: 0, turnRate: .25, collisionRadius: 15, hullHalfExtents: [6.1,4.3,15.1] },
    siege: { speed:22, afterburnSpeed:0, turnRate:Math.PI/18, collisionRadius:16, hullHalfExtents:[4.3,5.4,16] },
    picket: { speed:28, afterburnSpeed:0, turnRate:.25, collisionRadius:12, hullHalfExtents:[4.99,5.97,12] },
    barge: { speed: 25, afterburnSpeed: 0, turnRate: .25, collisionRadius: 14, hullHalfExtents: [5.5,4.6,14] },
    'concord-frigate': { speed: 18, afterburnSpeed: 0, turnRate: 0.12, collisionRadius: 56.5, hullHalfExtents: [18.73, 22.46, 56.45] },
    'concord-cruiser': { speed: 9, afterburnSpeed: 0, turnRate: 0.12, collisionRadius: 282.05, hullHalfExtents: [96.31, 155.54, 282.05] },
    'concord-carrier': { speed: 4.5, afterburnSpeed: 0, turnRate: 0.06, collisionRadius: 451.28, hullHalfExtents: [209.06460441489827,119.7327401720047,452.17793918001655] },
    'concord-battleship': { speed: 5, afterburnSpeed: 0, turnRate: 0.055, collisionRadius: 565, hullHalfExtents:[301.712986,226.7828,564.915404] },
};
// Frigate mount sockets use their original calibration; its slightly larger
// broadphase bounds stay conservative. Narrowphase uses the measured profile.
for(const [variant,extent] of Object.entries(SHIP_COLLIDER_EXTENTS))if(HULL_FLIGHT_STATS[variant]&&variant!=='concord-frigate')HULL_FLIGHT_STATS[variant].hullHalfExtents=extent;
const PLAYER_HULL_EXTENTS=Object.fromEntries(Object.entries(HULL_FLIGHT_STATS).map(([variant,stats])=>[variant,Object.freeze(stats.hullHalfExtents.map(n=>n*PLAYER_CONTACT_SCALE))]));
const CAPITAL_CLASS_BY_VARIANT = Object.freeze({
    drover:'corvette', ironjaw:'corvette', barge:'corvette', siege:'corvette', picket:'corvette', caravan:'frigate', rookery:'frigate', skidbladnir:'frigate',
    'concord-frigate': 'frigate',
    'concord-cruiser': 'cruiser',
    'concord-carrier': 'carrier',
    'concord-battleship': 'battleship',
});
// Seconds an Arena level keeps running after a big ship dies, so the pilot
// sees the explosion and the hull drifting apart (user request).
export const CAPITAL_BLAST_HOLD = Object.freeze({corvette: 6, large: 8});
const CAPITAL_SHIP_STATS = Object.freeze({
    corvette: Object.freeze({explosionScale:1.5}),
    frigate: Object.freeze({
        maxShield: 1400, maxHull: FRIGATE_HULL, shieldRegen: 8, gunDamage: 12, fireInterval: 0.62,
        fireRange: 840, muzzleOffset: 108, projectileLife: 4, projectileVisualScale: 2,
        passRange: 360, resetRange: 1200, patrolRadiusMin: 520, patrolRadiusMax: 1040,
        patrolVertical: 180, fireCooldown: 0.35, witnessRange: 1300, explosionScale: 3.5,
        approachOutward: 560, approachTangent: 1040, approachUp: 240,
    }),
    cruiser: Object.freeze({
        maxShield: 5800, maxHull: 10500, shieldRegen: 15, gunDamage: 18, fireInterval: 0.82,
        fireRange: 1900, muzzleOffset: 535, projectileLife: 7, projectileVisualScale: 3,
        passRange: 1100, resetRange: 2600, patrolRadiusMin: 850, patrolRadiusMax: 1500,
        patrolVertical: 260, fireCooldown: 0.55, witnessRange: 2200, explosionScale: 6,
        approachOutward: 1100, approachTangent: 1450, approachUp: 340,
    }),
    carrier: Object.freeze({
        maxShield: 9800, maxHull: 20000, shieldRegen: 22, gunDamage: 20, fireInterval: 0.95,
        fireRange: 2450, muzzleOffset: 860, projectileLife: 9, projectileVisualScale: 3.5,
        passRange: 1700, resetRange: 3400, patrolRadiusMin: 1000, patrolRadiusMax: 1900,
        patrolVertical: 340, fireCooldown: 0.7, witnessRange: 2600, explosionScale: 7.2,
        approachOutward: 1550, approachTangent: 2550, approachUp: 520,
    }),
    battleship: Object.freeze({
        maxShield: 12000, maxHull: 24000, shieldRegen: 24, gunDamage: 24, fireInterval: 1.05,
        fireRange: 2700, muzzleOffset: 1090, projectileLife: 10, projectileVisualScale: 4,
        passRange: 2100, resetRange: 3800, patrolRadiusMin: 900, patrolRadiusMax: 1700,
        patrolVertical: 320, fireCooldown: 0.8, witnessRange: 2800, explosionScale: 8,
        approachOutward: 1700, approachTangent: 1700, approachUp: 500,
    }),
});
// Precompute physical profiles at the same per-variant scale used by rendering
// so collision and avoidance remain exact and allocation-free in the hot path.
// Player collision stays at authored scale; combat fighters use the reduced
// 1.6x presentation while civilian traffic and capital hulls remain at 2x.
for (const [variant, extent] of Object.entries(MARCH_HULL_EXTENTS)) {
    HULL_FLIGHT_STATS[variant] = {
        collisionRadius: Math.max(extent[0],extent[1]), hullHalfExtents:extent,
    };
}
const NPC_HULL_FLIGHT_STATS = Object.freeze(Object.fromEntries(Object.entries(HULL_FLIGHT_STATS).map(([variant, stats]) => [variant, Object.freeze({
    ...stats,
    collisionRadius: stats.collisionRadius * npcShipScaleForVariant(variant),
    hullHalfExtents: Object.freeze(stats.hullHalfExtents.map((extent) => extent * npcShipScaleForVariant(variant))),
})])));
const npcFlightVariant = (ship) => NPC_HULL_FLIGHT_STATS[ship?.variant] ? ship.variant : shipVariantForRole(ship?.role);
const npcCollisionRadius = (ship) => NPC_HULL_FLIGHT_STATS[npcFlightVariant(ship)]?.collisionRadius ?? NPC_SHIP_RADIUS * NPC_FIGHTER_SCALE;
const ATTACK_RESET_RANGE = 260;
const ATTACK_SEPARATION = 44;
const ATTACK_FIRE_RANGE = 140;
// Lateral aim offset so a strafing pass is a near-miss beside the target
// (WW2-style deflection joust) rather than a ram through its center.
const ATTACK_PASS_STANDOFF = 30;
const ATTACK_PASS_STANDOFF_FLOOR = 20;
// Ship-to-ship avoidance: when another ship (usually the player) is closing on a
// line that will cross within a few units, the pilot throws in a decisive evasive
// turn rather than riding the line into a collision. The separation threshold sits
// below the intended near-miss pass standoff so normal jousts are unaffected.
const SHIP_AVOID_SEPARATION = 20;
const SHIP_AVOID_HORIZON = 4.0;
const SHIP_AVOID_RANGE = 240;
const SHIP_AVOID_STEER = 1.8;
const SHIP_AVOID_BUFFER = 12;
const SHIP_AVOID_MAX_HORIZON = 8;
const SHIP_AVOID_MAX_RANGE = 960;
// NPCs need enough time and room to steer clear of each other's visible hulls.
// Physical contact is handled separately by the fitted hull colliders.
const NPC_SHIP_AVOID_BUFFER = 24;
const NPC_SHIP_AVOID_HORIZON = 6.5;
const NPC_SHIP_AVOID_RANGE = 320;
const NPC_SHIP_AVOID_STEER = 2.4;
const FRIGATE_NPC_IMPACT_DAMAGE_SCALE = 0.2;
// Fraction of drift a hull without engines (or a captured prize) sheds per second.
const DEAD_DRIFT_DECAY = 0.5;
const npcShipCollisionDamage = (impact, victim, attacker) => {
    if (impact <= 4)
        return 0;
    // A fighter hitting a capital hull should be a glancing nuisance, not a
    // free second weapon battery. The fighter still pays the full collision
    // cost; only the much larger frigate's received impact is plated down.
    const scale = victim.capitalClass === 'frigate' && !attacker.capitalClass
        ? FRIGATE_NPC_IMPACT_DAMAGE_SCALE
        : 1;
    return Math.min((impact - 3) * 1.35 * scale, Math.max(10, victim.maxHull * 0.25));
};
// Cover-seeking: a damaged ship with drained shields ducks behind a big rock
// or wreck to let shields regenerate before breaking out for another joust.
const COVER_MIN_RADIUS = 42;
const COVER_CENTER = [0], COVER_SHOULDERS = [0, .5, -.5, 1, -1];
const COVER_SEEK_RANGE = 720;
const COVER_ARRIVE_DIST = 48;
const COVER_RECHARGE_SHIELD = 0.8;
const COVER_HOLD_MAX = 9;
const vec = (value, out = new THREE.Vector3()) => out.set(value[0], value[1], value[2]);
const tuple = (value) => [value.x, value.y, value.z];
const quat = (value, out = new THREE.Quaternion()) => out.set(value[0], value[1], value[2], value[3]);
const quatTuple = (value) => [value.x, value.y, value.z, value.w];
// In-place variants: entities keep their transform arrays for the whole
// lifetime now, so writes mutate instead of replacing (zero allocation).
const tupleInto = (dst, value) => {
    dst[0] = value.x;
    dst[1] = value.y;
    dst[2] = value.z;
    return dst;
};
const quatTupleInto = (dst, value) => {
    dst[0] = value.x;
    dst[1] = value.y;
    dst[2] = value.z;
    dst[3] = value.w;
    return dst;
};
// Fitted hull surfaces share the renderer's calibration. Capital components
// retain their independently aimed mount envelopes.
const shotHullRadii = Object.create(null);
const sweepBounds = {minX:0,maxX:0,minY:0,maxY:0,minZ:0,maxZ:0};
function setSweepBounds(bounds,start,end) {
    bounds.minX=Math.min(start.x,end.x); bounds.maxX=Math.max(start.x,end.x);
    bounds.minY=Math.min(start.y,end.y); bounds.maxY=Math.max(start.y,end.y);
    bounds.minZ=Math.min(start.z,end.z); bounds.maxZ=Math.max(start.z,end.z);
    return bounds;
}
function sweepReachesShip(bounds,ship,variant,padding) {
    // Frigate mounts project beyond the fitted hull and require an exact test.
    if(ship.capitalClass==='frigate')return true;
    const r=(shotHullRadii[variant]??=SHIP_COLLIDERS[variant].radius*npcShipScaleForVariant(variant))+padding;
    const pos=ship.position;
    return !(pos[0]+r<bounds.minX || pos[0]-r>bounds.maxX || pos[1]+r<bounds.minY ||
        pos[1]-r>bounds.maxY || pos[2]+r<bounds.minZ || pos[2]-r>bounds.maxZ);
}
const segmentShipHullHit = (start,end,ship,padding=0) => {
    const variant=npcFlightVariant(ship);
    if(!sweepReachesShip(setSweepBounds(sweepBounds,start,end),ship,variant,padding))return undefined;
    return preciseShipHullHit(start,end,ship,variant,padding);
};
const preciseShipHullHit = (start,end,ship,variant,padding) => {
    const hull=segmentShipColliderHit(start,end,ship.position,ship.rotation,ship.collisionVariant??variant,npcShipScaleForVariant(variant),padding,undefined,ship.rotorAngle);
    const mount=ship.capitalClass==='cruiser'?segmentCruiserMountHit(start,end,ship,padding):segmentCapitalMountHit(start,end,ship,padding);
    return mount===undefined?hull:hull===undefined?mount:Math.min(hull,mount);
};
export class GameSession extends FieldCollision {
    ui;
    onQuit;
    save;
    renderer;
    input;
    audio;
    asteroids;
    graveyard;
    wreckNodes;
    ships = [];
    projectiles = [];
    pdcAssignments = new Map();
    pickups = [];
    // Per-ship chat memory: the last pool key and line index used, so chatter
    // rotates through the pools instead of repeating the same line back to
    // back, and the one-shot first-contact line only lands once per ship.
    pilotLineHistory = new Map();
    // Story-mission seam: while a story line is up (storyLineUntil in the
    // future), every chatter emitter returns before rolling, so no combat
    // lines, mutters, taunts, or distress calls land and the seeded roll
    // streams stay untouched — chatter resumes where it left off.
    storyLineUntil;
    // Global one-voice gate: the world time at which the next pilot line may
    // land (see chatterOpen/sayPilotLine).
    nextChatterAt;
    // Flat component stores: projectile/pickup transforms live in Float32Array
    // channels keyed by slot; the renderer reads the same channels (no sync
    // arrays, no per-step tuple() allocations, no shared scratch objects).
    projStore = new EntityStore(256);
    pickupStore = new EntityStore(64);
    // Cached effective ship stats: getEffectiveShipStats allocates a ~15-key
    // object on every call, and it's called 10+ times per frame. Invalidate
    // via _statsDirty when equipment or shipId changes (only at dock).
    _cachedStats;
    _statsDirty = true;
    extractionCarry = new Map();
    tmpA = new THREE.Vector3();
    tmpB = new THREE.Vector3();
    tmpC = new THREE.Vector3();
    tmpQ = new THREE.Quaternion();
    tmpQ2 = new THREE.Quaternion();
    // Player orientation must not share the collision quaternion scratch:
    // resolvePlayerCollisions loads each debris box rotation into tmpQ.
    tmpPlayerOrientation = new THREE.Quaternion();
    tmpEuler = new THREE.Euler();
    // Scratch vectors/matrices reused across the per-ship AI so the flight loop
    // allocates almost nothing on the hot path (GC pauses were janking combat).
    tmpD = new THREE.Vector3();
    tmpE = new THREE.Vector3();
    tmpF = new THREE.Vector3();
    tmpG = new THREE.Vector3();
    tmpH = new THREE.Vector3();
    tmpI = new THREE.Vector3();
    tmpJ = new THREE.Vector3();
    tmpK = new THREE.Vector3();
    tmpL = new THREE.Vector3();
    tmpM4 = new THREE.Matrix4();
    tmpAvoidance = new THREE.Vector3();
    tmpShipAvoid = new THREE.Vector3();
    // NPC navigation controller output/goal scratch (npcNav.js). Lazily
    // created in Object.create-based headless harnesses via the callers.
    tmpNavDesired = new THREE.Vector3();
    tmpNavGoal = new THREE.Vector3();
    // Race steering and slipstream scratches. Keep these separate from the
    // player/collision vectors: updateRace runs after updatePlayer, while the
    // draft controller runs immediately before it.
    tmpRaceGoal = {
        x: NaN,
        y: NaN,
        z: NaN,
        0: NaN,
        1: NaN,
        2: NaN,
        set(x, y, z) {
            this.x = x;
            this.y = y;
            this.z = z;
            this[0] = x;
            this[1] = y;
            this[2] = z;
            return this;
        },
        copy(value) {
            return this.set(value?.x ?? value?.[0] ?? 0, value?.y ?? value?.[1] ?? 0, value?.z ?? value?.[2] ?? 0);
        },
    };
    tmpRaceGoalVector = new THREE.Vector3();
    tmpRaceSteer = new THREE.Vector3();
    tmpRaceForward = new THREE.Vector3();
    tmpRaceGathering = {
        id: '',
        position: [0, 0, 0],
        direction: [0, 0, 1],
        radius: 1,
        arrivalRadius: 2,
    };
    // Dedicated scratch for the collision normal: the player position vector in
    // updatePlayer aliases this.tmpA, so writing the normal into tmpA used to
    // overwrite the ship's position with a unit vector (teleport to open space).
    tmpCollide = new THREE.Vector3();
    // Entry-clearance scratches. These are separate from the live flight and
    // collision vectors because hyperdrive arrival can run inside updatePlayer.
    tmpEntryAnchor = new THREE.Vector3();
    tmpEntryCandidate = new THREE.Vector3();
    tmpEntryDirection = new THREE.Vector3();
    tmpEntryPreferredDirection = new THREE.Vector3();
    tmpEntryNormal = new THREE.Vector3();
    tmpEntryLocal = new THREE.Vector3();
    tmpEntryLocalDirection = new THREE.Vector3();
    tmpAudioLocal = new THREE.Vector3();
    tmpAudioOrientation = new THREE.Quaternion();
    tmpEntryQuaternion = new THREE.Quaternion();
    tmpEntryInverseQuaternion = new THREE.Quaternion();
    // Projectile/pickup step scratches (store reads/writes). Owned by
    // updateProjectiles/updatePickups so they never alias live sim state.
    tmpP0 = new THREE.Vector3();
    tmpP1 = new THREE.Vector3();
    tmpP2 = new THREE.Vector3();
    tmpP3 = new THREE.Vector3();
    tmpP4 = new THREE.Vector3();
    tmpP5 = new THREE.Vector3();
    // Over-penetration sweep anchor: holds the mid-flight restart position
    // while a piercing slug re-sweeps the rest of its step (updateProjectiles).
    flareSalvo = new FlareSalvo();
    tmpP6 = new THREE.Vector3();
    // Radar/HUD scratch: buildHudModel runs after sim steps, so these never
    // alias live flight/collision vectors.
    tmpRadarPlayer = new THREE.Vector3();
    tmpRadarInv = new THREE.Quaternion();
    tmpRadarRel = new THREE.Vector3();
    tmpRadarPos = new THREE.Vector3();
    // updateShips chatter scratch: canSee/lineBlocked never touch these.
    tmpShipPlayer = new THREE.Vector3();
    tmpShipPos = new THREE.Vector3();
    // Rin's tutorial formation uses its own vectors. The ordinary AI reuses
    // tmpA..tmpL heavily, so keeping these separate prevents a companion
    // update from aliasing the player's live transform or collision state.
    tmpTutorialForward = new THREE.Vector3();
    tmpTutorialRight = new THREE.Vector3();
    tmpTutorialUp = new THREE.Vector3();
    tmpTutorialGoal = new THREE.Vector3();
    frameId = 0;
    lastFrame = performance.now();
    simAccumulator = 0;
    active = true;
    initialTrafficSpawned = false;
    activeRaceRestored = false;
    launchPreparing = false;
    flightPrepared = false;
    flightPreparationPromise;
    predictedDockLocationId;
    stationLandingGuideId;
    stationLandingBerth;
    stationLandingBerths;
    stationLandingBeaconId;
    stationLandingClearanceId;
    stationLandingClearanceGranted;
    stationLandingNoticeId;
    stationLandingNoticeGranted;
    departureClearance;
    nextAssetWarmupAt = 0;
    autopilot = false;
    galaxyJump = null;
    armedJumpPointId = null;
    armedJumpPointSide = 0;
    afterburning = false;
    utilityActive = false;
    // Physical emissions are independent of the identity transponder. Drive
    // heat follows recent thrust demand; weapons/damage add short-lived spikes.
    // Both are transient flight state and intentionally stay out of saves.
    playerDriveHeat = 0;
    playerEmissionHeat = 0;
    localSecurityAlertUntil = 0;
    localSecurityAlertSystemId = undefined;
    utilityReadout = '';
    monitorStatus = '';
    monitorStatusUntil = 0;
    ownMonitorStatus = '';
    ownMonitorStatusUntil = 0;
    // Transient identity-card line: hyperdrive vector/arrival/break messages
    // land on the drive card's status line instead of the toast stack.
    hyperdriveStatus = '';
    hyperdriveStatusUntil = 0;
    utilitySoundCooldown = 0;
    gunCooldown = 0;
    activeGroupEmpty = false;
    playerShieldDelay = 0;
    collisionMessageCooldown = 0;
    hintCooldown = 0;
    scanCooldown = 0;
    encounterCounter = 0;
    stationTrafficCounter = 0;
    stationTrafficVisits = new Map();
    nextCapitalTrafficCheckAt = 0;
    capitalSpawnedHomes = new Set();
    // The last moment the player ran the mining/salvage beam, so opportunist
    // encounters can tell whether the pilot has been visibly at work recently.
    lastExtractionAt = undefined;
    // A patrol greeted the player and is waiting for a reply (see
    // maybeNeutralChatter / patrolReply).
    patrolReplyWindow = undefined;
    // When the extraction beam may next draw pirates in the field (see
    // updateDynamicEncounters). Zero while the beam is off; a standoff keeps
    // pushing it forward so the beam can't double-ambush a pilot mid-deal.
    beamAmbushNextAt = 0;
    // How long the player's work stays "fresh word" so a follow-on hyperdrive
    // ambush can use the opportunist lines.
    seenWorkingUntil = 0;
    jumpCounter = 0;
    interceptCounter = 0;
    hyperdriveEncounterAt = null;
    // Moment on this leg when the drive's emergency band picks up a distress
    // call (see updateDistress/beginDistressPickup). Null = nothing scheduled.
    distressPickupAt = null;
    hyperdriveEncounterCooldownUntil = 0;
    hyperdriveInterceptIds = new Set();
    hyperdriveFx = 'none';
    hyperdriveSpoolStartedAt = 0;
    hyperdriveFxUntil = 0;
    tmpGateNormal = new THREE.Vector3();
    tmpGateRelative = new THREE.Vector3();
    // Throttle the ship was holding when the current jump started; restored on
    // every hyperdrive exit so a jump never silently changes the cruise speed.
    hyperdriveReturnThrottle = 0.35;
    lastCombatAt = -Infinity;
    entityCounter = 0;
    projectileCounter = 0;
    pickupCounter = 0;
    nextEncounterAt = 0;
    lastAutosaveAt = 0;
    lastMissionCheck = 0;
    lastHudUpdate = 0;
    deathTimer = 0;
    salvageAmbushTriggered = new Set();
    claimDisputesTriggered = new Set();
    npcCollisionCooldown = 0;
    targetClipUntil = 0;
    fpsSampleAt;
    obstacleGrid = null;
    obstacleSegmentGrid = null;
    obstacleGridInstance = undefined;
    obstacleGridBuiltAt = -Infinity;
    obstacleCellSize = 256;
    obstacleQueryStamp = 0;
    fpsFrames = 0;
    qualityScale = 1;
    activeInstanceId;
    targetPointer;
    arena = null;
    observerFocus = new THREE.Vector3();
    observerMapOrigin = new THREE.Vector3();
    observerCameraPan = new THREE.Vector3();
    observerPlacementWorld = new THREE.Vector3();
    observerPlacementLocal = new THREE.Vector3();
    observerPanFromWorld = new THREE.Vector3();
    observerPanToWorld = new THREE.Vector3();
    tmpObserverDirection = new THREE.Vector3();
    observerZoom = 1100;
    observerCameraAutoFrame = true;
    observerSpeed = 1;
    observerPaused = false;
    observerEditor = false;
    observerStarted = false;
    observerMap = 'open';
    observerDifficulty = 'veteran';
    observerTeam = 'blue';
    observerPendingShip = undefined;
    observerPendingFit = 'varied';
    observerAimError = OBSERVER_DEFAULT_AIM_ERROR;
    observerSelectedShipId = undefined;
    observerDraft = [];
    observerUnitCounter = 0;
    observerPointer;
    observerPointerPlacementAt = 0;
    observerPointerSuppressClickUntil = 0;
    observerResult;
    observerStartTime = 0;
    activeRace = null;
    // Race slipstream assist is computed before updatePlayer and consumed by
    // that controller without changing the player's ship-class statistics.
    raceDraftStrength = 0;
    raceDraftBurnMultiplier = 1;
    // Emergent interactions (mid-flight mugs, smuggler flags) only run in the
    // live game — headless combat probes build sessions via Object.create and
    // never set this, so their pirates always fight straight (see shipAI.js).
    emergentMugs = true;
    constructor(save, ui, onQuit, arena, tiltPermission, audioManager, staged = false) {
        super();
        const work = this.buildSession(save, ui, onQuit, arena, tiltPermission, audioManager);
        if (staged) this.ready = runStartupWork(work);
        else finishStartupWork(work);
    }
    *buildSession(save, ui, onQuit, arena = null, tiltPermission = undefined, audioManager = undefined) {
        this.arena = arena;
        this.ui = ui;
        this.onQuit = onQuit;
        this.save = save;
        this.audio = audioManager ?? new AudioManager();
        this.voice = this.ui.voice = new VoiceChannel(this.audio);
        this.voice.shipSpeaker=(id,name,encounter)=>{
            if(id)return this.ships.find(ship=>ship.id===id)?.voiceId;
            if(encounter)return this.ships.find(ship=>ship.distressEventId===encounter &&
                (ship.name===name || ship.name.endsWith(' · '+name)))?.voiceId;
        };
        if (!hasSystem(this.save.player.systemId))
            this.save.player.systemId = LOCATIONS[this.save.player.dockedAt]?.systemId ?? 'helios-verge';
        // GameSession is also constructed directly by lightweight probes and
        // by older callers that bypass save hydration. Normalize once at the
        // runtime boundary so every flight path can treat hardpoints as the
        // source of truth instead of branching on the old equipment array.
        normalizeOutfitting(this.save.player);
        const activeShipId = SHIPS[this.save.player.shipId] ? this.save.player.shipId : 'wayfarer';
        this.save.player.shipId = activeShipId;
        if(this.arena || this.save.player.retainedFleetVersion!==1){
            this.save.player.outfitting = collapseOutfittingToSingleShip(this.save.player, activeShipId);
            this.save.player.ownedShips = [activeShipId];
        }
        delete this.save.player.shipStates;
        normalizeOutfitting(this.save.player);
        // Direct debug/probe sessions can bypass hydrateSave. Convert their
        // old aggregate count once at the runtime boundary; canonical careers
        // retain matching per-rack magazines unchanged.
        normalizeLauncherMagazines(this.save.player, { legacyMissiles: this.save.player.missiles });
        this.save.player.equipment = projectLegacyEquipment(this.save.player, this.save.player.outfitting);
        this.save.player.droneFleet = normalizeDroneFleet(this.save.player.droneFleet,
            this.save.player.outfitting.loadouts, { grantInitial: !arena?.multiplayer, activeShipId: this.save.player.shipId });
        this.initializeMiningDrones();
        this.initializePdcDrones();
        this.recallPdcDrones('session-restored');
        this.recallMiningDrones('session-restored');
        if (this.save.player.dockedAt) {
            this.abandonMiningDrones('docked-on-load');
            this.recallPdcDrones('docked-on-load');
        }
        normalizeEquipmentInventory(this.save.player,{disabled:Boolean(this.arena)});
        const initialStats = getEffectiveShipStats(this.save.player);
        if (Number.isFinite(Number(this.save.player.armor)))
            this.save.player.hull = clamp(combinedHullIntegrity(this.save.player.hull, this.save.player.armor), 0, initialStats.hull);
        delete this.save.player.armor;
        this.save.player.energy = normalizeEnergy(this.save.player.energy, initialStats.energyCapacity);
        this.ensureRuntimeFireGroups();
        // Refresh the compatibility weapon projection immediately. This keeps
        // a genuinely empty canonical loadout from inheriting a stale/pulse
        // weaponId before the first HUD tick or trigger edge.
        this.syncWeaponProjection();
        this.ui.attachSave(save);
        this.asteroids = generateAsteroidField(save.world.seed, save.world.depletedAsteroids, save.world.scannedNodes);
        this.regionalFields = new Map(REGIONAL_ASTEROID_FIELD_IDS.map((id) => [id, generateRegionalAsteroidField(save.world.seed, id)]));
        yield;
        this.graveyard = yield* buildGraveyardPieces(save.world.seed);
        yield;
        this.initializeExploration();
        this.initializeDistress();
        this.wreckNodes = generateWreckNodes(save.world.seed, save.world.depletedWrecks, save.world.scannedNodes);
        this.wreckNodes.push(crucibleSalvage(save.world.depletedWrecks,save.world.scannedNodes));
        for(const node of this.wreckNodes){const point=save.world.salvageImpactFaces?.[node.id];if(Array.isArray(point)&&point.length===3&&point.every(Number.isFinite)&&Math.hypot(...point)<3)node.salvageImpactLocal=point;}
        if(!save.arena)for(const wreck of Object.values(save.world.combatWrecks??{}))if(wreck.contents?.length||wreck.derelict)this.wreckNodes.push(combatWreckNode(wreck));
        this.input = new InputManager(ui.root);
        this.haptics = new Haptics(() => this.save.settings.vibration, () => this.input.usingGamepad ? connectedGamepad(this.input.gamepadIndex) : undefined);
        this.input.haptics = this.haptics;
        this.input.configureTilt(save.settings);
        this.input.configureGamepad(save.settings);
        this.input.setGamepadBlocked(true);
        // Normalize even direct/debug sessions that bypass save hydration.
        save.settings.steering = 'stick';
        this.input.disableTilt();
        this.ui.setTouchSteering('stick');
        this.audio.setVolumes(save.settings.music, save.settings.effects, save.settings.voices);
        this.audio.setStationMode(Boolean(save.player.dockedAt));
        this.ui.setTouchScale(save.settings.touchScale);
        this.nextEncounterAt = save.world.time + encounterDelay(this.careerRegionAt(), seededRandom(`${save.world.seed}:next-encounter:${Math.floor(save.world.time)}`));
        // Docked sessions are constructed before their flight runtime. The
        // career-start gate prepares that runtime once all current station art
        // is decoded, so Launch itself never needs a second loading screen.
        const needsFlightRuntime = Boolean(arena || !save.player.dockedAt || save.world.pendingJump);
        if (!save.player.dockedAt) {
            this.flightDialogueAfter = save.world.time + 3;
            this.tutorialAmbientAfter = save.world.time + 12;
        }
        if (needsFlightRuntime)
            yield* this.buildFlightRuntime();
        yield;
        if (!arena && save.world.pendingJump)
            this.finishGalaxyJump(save.world.pendingJump, false, false);
        if (arena) {
            if (arena.observer)
                this.setupObserver(arena);
            else if(arena.run)
                this.setupRun();
            else
                this.setupArena(arena);
        }
        else if (needsFlightRuntime)
            this.ensureInitialTraffic();
        if (this.renderer)
            this.updateActiveInstance(true);
        // Old in-flight saves may resume where a new large section now lies.
        // Move only embedded pilots to a nearby safe point, once per layout.
        if (!arena && save.world.shardbeltLayoutVersion !== SHARDBELT_LAYOUT_VERSION) {
            if (!save.player.dockedAt && this.activeInstanceId === 'shardbelt') {
                const position = new THREE.Vector3(...save.player.position);
                this.ensurePlayerEntryClearance(position, 'shardbelt');
                tupleInto(save.player.position, position);
                this.resetPlayerInterpolation(true);
            }
            save.world.shardbeltLayoutVersion = SHARDBELT_LAYOUT_VERSION;
        }
        if (!arena)
            this.restoreTutorialRuntime();
        this.restoreViewState();
        if (this.renderer && !arena)
            this.ensureActiveRaceRestored();
        if (!save.player.dockedAt)
            this.updateAssetWarmup(true);
        if (typeof document !== 'undefined') document.addEventListener?.('visibilitychange', this.onPageVisibilityChange);
        this.frameId = requestAnimationFrame(this.frame);
    }
    initializeFlightRuntime(staged = false) {
        const work = this.buildFlightRuntime();
        return staged ? runStartupWork(work) : finishStartupWork(work);
    }
    *buildFlightRuntime() {
        if (this.renderer)
            return this.renderer;
        const initialVariant = playerShipVariant(this.save.player.shipId);
        const pirateVariant = shipVariantForRole('pirate');
        const renderer = new SpaceRenderer(this.ui.viewport, this.save.world.seed, this.asteroids, this.graveyard, this.wreckNodes, this.save.settings.quality, this.save.player.systemId, this.regionalFields, [initialVariant, pirateVariant], true);
        renderer.firstCombatVariant = pirateVariant;
        yield* renderer.scenePreparation;
        delete renderer.scenePreparation;
        this.renderer = renderer;
        this.renderer.setSystem?.(this.save.player.systemId);
        if (this.qualityScale !== 1)
            this.renderer.setQualityScale(this.qualityScale);
        this.renderer.canvas.addEventListener('pointerdown', this.onSpacePointerDown, { passive: true });
        this.renderer.canvas.addEventListener('pointermove', this.onSpacePointerMove, { passive: true });
        this.renderer.canvas.addEventListener('pointerup', this.onSpacePointerUp);
        this.renderer.canvas.addEventListener('pointercancel', this.onSpacePointerCancel);
        this.renderer.canvas.addEventListener('click', this.onObserverCanvasClick);
        this.renderer.canvas.addEventListener('wheel', this.onObserverWheel, { passive: false });
        this.renderer.canvas.addEventListener('contextmenu', this.onObserverContextMenu);
        return this.renderer;
    }
    ensureInitialTraffic() {
        if (this.initialTrafficSpawned || this.arena)
            return;
        this.initialTrafficSpawned = true;
        this.spawnInitialTraffic();
    }
    ensureActiveRaceRestored() {
        if (this.activeRaceRestored || this.arena)
            return;
        this.activeRaceRestored = true;
        this.restoreActiveRace();
    }
    async prepareFlightScene() {
        if (!this.renderer)
            return;
        const departures=this.departureTrafficHulls?.(LOCATIONS[this.save.player.dockedAt])??[];
        this.renderer.preloadGlbShips?.(departures.map(npcFlightVariant),{encounter:true});
        await prepareFlightColliders([...departures.map(npcFlightVariant),playerShipVariant(this.save.player.shipId), preferredNpcHull('pirates','pirate'), ...this.ships.map(npcFlightVariant)]);
        if (this.renderer.firstCombatVariant) {
            const variant=this.renderer.firstCombatVariant, preparation={};
            queueCapitalSections(preparation,{},variant,npcShipScaleForVariant(variant));
            function* prepareBreakup(){
                while(preparation.sectionJobs?.length){advanceCapitalSections(preparation);yield;}
            }
            await runStartupWork(prepareBreakup());
        }
        // Populate the visible scene before compiling so the warm-up includes
        // the actual traffic variants and the current local environment.
        // Hull streaming measures distance from the camera, including before
        // the first frame at a distant berth.
        this.renderer.updateCamera(this.save.player.position, this.save.player.prevPosition, this.save.player.rotation, this.save.player.prevRotation, this.save.player.angularVelocity, 0, false, 0, 0);
        this.renderer.targetId = this.ships.find(ship => ship.id === this.save.player.currentTargetId)?.id;
        this.renderer.combatHullPriority = Boolean(this.arena || this.audio?.currentContext === 'combat');
        this.renderer.hullCameraSpeed = Math.hypot(...(this.save.player.velocity ?? []));
        const dock=this.save.player.dockedAt;
        if (dock && LOCATIONS[dock]?.kind==='station') this.renderer.ensureStationModels?.(this.save.player.systemId,dock);
        this.renderer.departureHulls=departures;
        this.renderer.syncShips(this.ships);
        this.renderer.syncProjectiles(this.projectiles, this.projStore);
        this.renderer.syncPickups(this.pickups, this.pickupStore);
        // On a timeout or a backgrounded tab the first visible frame performs
        // the fallback. A forced draw here would block the same loading veil.
        if (!globalThis.document?.hidden) {
            const ready = await this.renderer.prepareActiveScene?.({docked:Boolean(dock),departureStation:dock});
            if (ready !== false && !globalThis.document?.hidden) {
                const stationCollider=this.renderer.stationColliders?.get(dock);
                if(stationCollider) fittedPlayerBerths(dock,playerShipVariant(this.save.player.shipId),stationCollider);
                this.renderer.markVisibleShipsPresented?.();
                this.renderer.render();
            }
        }
        this.flightPrepared = true;
    }
    currentNavLocationIds() {
        const ids = navLocationIdsForSystem(this.save.player.systemId);
        if (!ids.some(id => LOCATIONS[id]?.discoveryRouteId)) return ids;
        return ids.filter(id => this.locationCharted(LOCATIONS[id]));
    }
    locationCharted(location) {
        return !location?.discoveryRouteId || this.save.world.discoveredRouteIds?.includes(location.discoveryRouteId);
    }
    currentDockLocationIds() {
        return dockLocationIdsForSystem(this.save.player.systemId);
    }
    currentActivityLocationIds() {
        return activityLocationIdsForSystem(this.save.player.systemId);
    }
    dockHasService(service) {
        const dock = this.save.player.dockedAt;
        return Boolean(dock && LOCATIONS[dock]?.services?.[service]);
    }
    initializeCommissionedShipState(stats) {
        const player = this.save.player;
        player.shield = stats.shield;
        player.hull = stats.hull;
        player.energy = stats.energyCapacity;
        fillLauncherMagazines(player);
        player.ammo = Object.fromEntries(Object.entries(AMMO_CAPACITY).map(([ammoId, capacity]) => [ammoId, capacity]));
    }
    configureArenaImpulseFit(fit = 'pulse') {
        const player = this.save.player;
        const spec = HULL_HARDPOINTS[player.shipId];
        const loadout = player.outfitting?.loadouts?.[player.shipId];
        if (!spec || !loadout)
            return 0;
        // The simulator is a disposable weapons-free sandbox. Give its
        // Wayfarer two forward guns plus a role-specific automatic turret;
        // career fittings and the career locker are never touched.
        const fits={pulse:['pulse-cannon','pulse-cannon'],balanced:['beam-emitter','pulse-cannon'],assault:['ripper','ripper'],support:['pulse-cannon','pulse-cannon'],beam:['beam-emitter','beam-emitter']};
        const selected=fits[fit] ?? fits.balanced;
        loadout.guns = spec.guns.map((mount,index)=>itemFitsMount(OUTFIT_ITEMS[selected[index]],mount)?selected[index]:null);
        loadout.turrets=spec.turrets.map(()=>fit==='assault'||fit==='beam'?'tracking-turret':'pdc');
        loadout.drive=[fit==='assault'?'engine-mk2':fit==='support'?'thrusters-mk2':null];
        loadout.power=[fit==='support'?'capacitor-bank':fit==='beam'?'sustained-reactor':null];
        loadout.defense=[fit==='support'?'shield-mk2':fit==='assault'?'recovery-shield':null];
        loadout.fireGroups = { activeGroup: 'ALL', assignments: {} };
        for (const [index, mount] of spec.guns.entries()) {
            if (loadout.guns[index])
                loadout.fireGroups.assignments[mount.id] = fit==='balanced' && index===1 ? 'B':'A';
        }
        player.equipment = projectLegacyEquipment(player, player.outfitting);
        this.ensureRuntimeFireGroups();
        this.syncWeaponProjection();
        return loadout.guns.filter((itemId) => itemId === 'pulse-cannon').length;
    }
    resetArenaWeaponState() {
        const player = this.save.player;
        player.energy = this.playerStats().energyCapacity;
        player.ammo ??= {};
        for (const [ammoId, capacity] of Object.entries(AMMO_CAPACITY))
            player.ammo[ammoId] = capacity;
        fillLauncherMagazines(player);
        this.gunCooldown = 0;
        this.mountFireAt = {};
        this.groupFireAt=undefined;this.groupFireHull=undefined;
        this.launcherReadyAt = {};
        this.pdcHeat = 0;
        this.pdcVentUntil = 0;
        this.pdcVentAnnounced = false;
        this.pdcInterceptAt = 0;
        this.activeGroupEmpty = false;
        this.ownMonitorStatus = '';
        this.ownMonitorStatusUntil = 0;
    }
    persistSave() {
        if (this.arena?.multiplayer) return true;
        // Keep the last safe checkpoint until the short guided transfer finishes.
        if (this.playerDocking) return true;
        if(this.arena?.run)return this.save.arenaRun.phase==='combat'?true:writeArenaRun(this.save);
        if (!this.arena){
            for (const ship of this.ships ?? []) this.checkpointCorvette(ship);
            checkpointFrigateEncounter(this);
            if(this.save.world.rival)for(const ship of this.ships??[])if(ship.rival)checkpointRival(this,ship);
        }
        return saveGame(this.save);
    }
    tutorialSummary() {
        return tutorialCampaignSummary(this.save);
    }
    tutorialMaySelectTarget() {
        const id=this.save.player.currentTargetId;
        return !this.lostTargetId && !(id && this.ships.some(ship=>ship.id===id && ship.hull>0 && ship.hostile && !ship.surrendered));
    }
    setTutorialDestination(destinationId) {
        const destination = LOCATIONS[destinationId];
        if (!destination)
            return false;
        if (destination.systemId === this.save.player.systemId) {
            this.save.world.plannedSystemId = null;
            this.save.world.plannedDestinationId = null;
            this.changeNavTarget(destinationId);
            if (!this.save.player.dockedAt && this.renderer && this.tutorialMaySelectTarget())
                this.applyTarget({ kind: 'location', id: destinationId, position: destination.position, name: destination.name });
            return true;
        }
        const route = planRoute({systemId:this.save.player.systemId}, destinationId, {discoveredRouteIds:this.save.world.discoveredRouteIds});
        if (!route?.ok || !route.nextJumpPointId)
            return false;
        this.save.world.plannedSystemId = destination.systemId;
        this.save.world.plannedDestinationId = destinationId;
        this.changeNavTarget(route.nextJumpPointId);
        if (!this.save.player.dockedAt && this.renderer && this.tutorialMaySelectTarget()) {
            const jumpPoint = LOCATIONS[route.nextJumpPointId];
            this.applyTarget({ kind: 'location', id: jumpPoint.id, position: jumpPoint.position, name: jumpPoint.name });
        }
        return true;
    }
    tutorialFormationGoal(out = this.tmpTutorialGoal, spacing = 1) {
        const player = this.save.player;
        const orientation = this.tmpQ2.set(player.rotation[0], player.rotation[1], player.rotation[2], player.rotation[3]);
        const forward = this.tmpTutorialForward.copy(FORWARD).applyQuaternion(orientation).normalize();
        const right = this.tmpTutorialRight.copy(RIGHT).applyQuaternion(orientation).normalize();
        const up = this.tmpTutorialUp.copy(UP).applyQuaternion(orientation).normalize();
        return out.set(player.position[0], player.position[1], player.position[2])
            .addScaledVector(right, 48 * spacing)
            .addScaledVector(forward, -30 * spacing)
            .addScaledVector(up, 8);
    }





    // Formation-keeping for the companion: a teleport when she is left far
    // behind (the player crossed a gate or cut away), a velocity blend once she
    // is already on station, and the ordinary travel AI in between.
    flyTutorialWingTo(ship, goal, dt) {
        const dx = goal.x - ship.position[0];
        const dy = goal.y - ship.position[1];
        const dz = goal.z - ship.position[2];
        const distanceSq = dx * dx + dy * dy + dz * dz;
        if (this.autopilot || distanceSq > 450 * 450) {
            tupleInto(ship.position, goal);
            ship.velocity[0] = this.save.player.velocity[0];
            ship.velocity[1] = this.save.player.velocity[1];
            ship.velocity[2] = this.save.player.velocity[2];
            quatTupleInto(ship.rotation, this.tmpQ2.set(
                this.save.player.rotation[0],
                this.save.player.rotation[1],
                this.save.player.rotation[2],
                this.save.player.rotation[3],
            ));
            return;
        }
        if (distanceSq < 30 * 30) {
            const blend = 1 - Math.exp(-3.5 * dt);
            ship.velocity[0] += (this.save.player.velocity[0] - ship.velocity[0]) * blend;
            ship.velocity[1] += (this.save.player.velocity[1] - ship.velocity[1]) * blend;
            ship.velocity[2] += (this.save.player.velocity[2] - ship.velocity[2]) * blend;
            ship.position[0] += ship.velocity[0] * dt;
            ship.position[1] += ship.velocity[1] * dt;
            ship.position[2] += ship.velocity[2] * dt;
            return;
        }
        // Collision and search cleanup can clear a companion's travel leg.
        // Restore it before writing, reusing one buffer even after repeated
        // contacts with carrier geometry.
        const destination=ship.destination??=(ship.tutorialFormationDestination??=[0,0,0]);
        destination[0] = goal.x;
        destination[1] = goal.y;
        destination[2] = goal.z;
        this.updateTravelAI(ship, dt);
    }
    removeTutorialActors() {
        const removedIds = new Set(this.ships.filter((ship) => ship.tutorialCompanion || ship.tutorialEnemy).map((ship) => ship.id));
        if (!removedIds.size)
            return;
        this.ships = this.ships.filter((ship) => !removedIds.has(ship.id));
        // Rin may be the one departing: her wing card must go with her.
        this.publishCampaignWing?.();
        if (removedIds.has(this.save.player.currentTargetId))
            this.clearTarget();
        this.renderer?.syncShips(this.ships);
    }




    updateTutorialFlightChecks(dt, actions) {
        const quest = getTutorialQuest(this.save),player=this.save.player;
        if (!isTutorialActive(this.save) || player.dockedAt || this.autopilot
            || quest.stepId!=='flight-checks'&&quest.stepId!=='fly-vesper') return;
        if(quest.stepId==='flight-checks'){
            let complete=true;
            for(const lesson of TUTORIAL_FLIGHT_LESSONS)if(!quest.flags['learned-'+lesson.id]){complete=false;break;}
            if(complete){this.handleTutorialEvent('flight-lesson',{id:'ship-monitor'});return;}
            if (!quest.flags['learned-thrust'] && player.throttle>=.3 && Math.hypot(...player.velocity)>8)
                this.handleTutorialEvent('flight-lesson',{id:'thrust'});
            if (!quest.flags['learned-steering'] && Math.max(Math.abs(actions.pitch??0),Math.abs(actions.yaw??0),Math.abs(actions.roll??0))>.15)
                this.handleTutorialEvent('flight-lesson',{id:'steering'});
        }
        if(quest.flags['learned-boost'])return;
        const aboveLanding=Math.hypot(player.position[0]-LOCATIONS.vesper.position[0],player.position[1]-LOCATIONS.vesper.position[1],player.position[2]-LOCATIONS.vesper.position[2])-LOCATIONS.vesper.radius>5000;
        const burning=this.tutorialVesperApproach()&&aboveLanding&&this.afterburning
            &&Math.hypot(...player.velocity)>=this.playerStats().maxSpeed*.9;
        this.tutorialBoostTime=burning?(this.tutorialBoostTime??0)+dt:0;
        if(this.tutorialBoostTime>=2)this.handleTutorialEvent('flight-lesson',{id:'boost'});
    }
    playTutorialBriefing(id) {
        const quest = getTutorialQuest(this.save);
        if (!quest || quest.flags?.['briefingRead-' + id] || this.pendingTutorialBriefings?.has(id)) return;
        this.pendingTutorialBriefings ??= new Set();
        this.pendingTutorialBriefings.add(id);
        this.playStoryLine(id.startsWith('paul-')?'Paul':id.startsWith('mara-')?'Mara Vek':'Rin Vek', t(id.startsWith('paul-')?'Paul is calling.':id.startsWith('mara-')?'Mara is calling.':'Rin has something to discuss.'), 'ally', 15000, 'tutorial-' + id);
    }
    finishTutorialBriefing(conversationId, completed) {
        if (conversationId === 'tutorial-handoff') {
            this.tutorialMaraCallOffered = false;
            this.nextTutorialMaraCallAt = this.save.world.time + 12;
            const quest = getTutorialQuest(this.save);
            if (completed && quest) setFlag(this.save, quest.id, 'maraCallMade', true);
            this.persistSave();
            return;
        }
        const id = conversationId?.replace(/^tutorial-/, '');
        if(completed)this.handleTutorialEvent('conversation-completed',{id});
        if (!this.pendingTutorialBriefings?.delete(id)) return;
        const quest = getTutorialQuest(this.save);
        if (completed && quest) {
            setFlag(this.save, quest.id, 'briefingRead-' + id, true);
            this.persistSave();
        }
        this.nextChatterAt = Math.max(this.nextChatterAt ?? 0, this.save.world.time + 4);
        this.tutorialAmbientAfter = this.save.world.time + 12;
    }


    handleTutorialEvent(type, payload = {}) {
        const quest = getTutorialQuest(this.save);
        if(type==='ship-defeated' && payload.tutorialEncounter && quest) quest.flags[`defeated-${payload.tutorialEncounter}-${payload.tutorialIndex}`]=true;
        const result = advanceTutorialCampaign(this.save, { type, ...payload });
        if (!result.changed)
            return { ...result, summary: this.tutorialSummary() };
        // Progress within a step must not repeat its arrival effects (cargo
        // replacement, briefings, rewards or target changes).
        if (result.fromStepId !== result.stepId)
            this.applyTutorialTransition(result);
        else if (result.stepId === 'flight-checks') {
            this.lastTutorialHint = undefined;
            this.nextChatterAt = this.save.world.time + 0.5;
        }
        if (this.save.player.dockedAt)
            this.ui.refreshDock(this.save);
        this.persistSave();
        return { ...result, summary: this.tutorialSummary() };
    }
    skipTutorial() {
        const result = skipTutorialCampaign(this.save, this.save.world.time);
        if (!result.changed)
            return result;
        this.save.world.localContractOffersDirty = true;
        refreshMissionOffers(this.save);
        this.removeTutorialActors();
        this.renderer?.setMissionMarker?.();
        this.ui.setTutorialHint?.();
        this.save.player.sealedCargo=this.save.player.sealedCargo.filter(c=>c.missionId!=='tutorial-black-box');
        this.pendingStoryConversations = [];
        this.pendingTutorialBriefings?.clear();
        for (const pickup of this.pickups ?? []) if (pickup.tutorialCargo) pickup.life = 0;
        this.save.world.plannedSystemId = null;
        this.save.world.plannedDestinationId = null;
        this.save.player.navTargetId = DEFAULT_NAV_LOCATION_BY_SYSTEM[this.save.player.systemId] ?? this.currentNavLocationIds()[0];
        this.ui.showToast(t('Tutorial skipped. Free flight, local stories and ordinary contracts are unlocked.'), 'info', 6200, t('TRAINING SKIPPED'));
        this.ui.refreshDock(this.save);
        this.persistSave();
        return { ...result, summary: this.tutorialSummary() };
    }
    chooseTutorial(choiceId) {
        if (this.save.player.dockedAt !== 'cairn')
            return { changed: false };
        return this.handleTutorialEvent('choice', { choiceId });
    }
    setupObserver(config = {}, announce = true) {
        // Focus-loss pause is correct for normal flight, but its modal can
        // outlive the player-facing screen that opened it. Clear any stale
        // player modal before showing the observer so LIVE really means the
        // observer is running and its controls are reachable immediately.
        this.ui.hideArena?.();
        this.ui.hidePause?.();
        this.ui.hideMap?.();
        this.ui.hideShipMenu?.();
        this.ui.hideChatLog?.();
        const preserveDraft = Boolean(config.preserveDraft);
        const draft = preserveDraft
            ? this.observerDraft.filter(entry => this.observerShipType(entry.shipType)).map((entry) => ({ ...entry, position: [...entry.position] }))
            : [];
        this.clearTransientSpace();
        this.combatTeams?.clear();
        this.nextCombatTeamCleanup = 0;
        this.observerSpeed = 1;
        this.observerCameraAutoFrame = true;
        this.observerMap = OBSERVER_MAPS.some((entry) => entry.id === config.environment) ? config.environment : 'open';
        this.observerDifficulty = config.difficulty ?? this.observerDifficulty ?? 'veteran';
        this.observerEditor = config.editor !== false && config.started !== true;
        this.observerStarted = !this.observerEditor;
        this.observerPaused = this.observerEditor;
        this.observerTeam = 'blue';
        this.observerPendingShip = undefined;
        this.observerPendingFit = 'varied';
        this.observerSelectedShipId = undefined;
        this.observerDraft = draft;
        if (!preserveDraft)
            this.observerUnitCounter = 0;
        this.observerResult = undefined;
        const player = this.save.player;
        const stats = getEffectiveShipStats(player);
        player.dockedAt = undefined;
        player.velocity = [0, 0, 0];
        player.angularVelocity = [0, 0, 0];
        player.rotation = [0, 0, 0, 1];
        player.throttle = 0;
        player.shield = stats.shield;
        player.hull = stats.hull;
        player.energy = stats.energyCapacity;
        player.currentTargetId = undefined;
        player.navTargetId = 'helix';
        this.audio.setStationMode(false);
        this.resetPlayerInterpolation(true);
        this.configureObserverEnvironment(this.observerMap);
        this.observerStartTime = this.save.world.time;
        for (const entry of this.observerDraft)
            this.spawnObserverDraftUnit(entry);
        if (this.observerStarted)
            this.activateObserverBattle();
        this.renderer.setCockpitVisible(false);
        this.ui.hideHud();
        this.arena.environment = this.observerMap;
        this.arena.editor = this.observerEditor;
        this.arena.started = this.observerStarted;
        this.ui.showObserverView({ ...config, environment: this.observerMap, editor: this.observerEditor, catalog: this.observerCatalog() });
        // showObserverView rebuilds the panel markup. Apply the live model
        // immediately as well as on the next render frame so a Fleet return,
        // restart, or fresh editor open cannot briefly expose stale combat
        // controls from the previous mode.
        this.ui.updateObserverView(this.observerViewModel());
        if (announce && this.observerStarted)
            this.ui.pushEvent?.(t('NPC OBSERVER READY · {map}', { map: this.observerMap.toUpperCase() }), 'info', 4200, t('OBSERVER READY'));
    }
    observerMapEntry(environment = this.observerMap) {
        return OBSERVER_MAPS.find((entry) => entry.id === environment) ?? OBSERVER_MAPS[0];
    }
    observerShipType(shipType) {
        return OBSERVER_SHIP_TYPES.find((entry) => entry.id === shipType);
    }
    configureObserverEnvironment(environment = 'open') {
        const map = this.observerMapEntry(environment);
        this.observerMap = map.id;
        this.observerCameraPan.set(0, 0, 0);
        this.observerZoom = 1250;
        this.observerPointer = undefined;
        this.observerPointerSuppressClickUntil = 0;
        if (map.instanceId) {
            this.observerMapOrigin.copy(vec(LOCATIONS[map.instanceId].position));
            this.setFieldArenaPosition(this.observerMapOrigin, map.instanceId);
        }
        else {
            this.observerMapOrigin.set(0, 0, 0);
        }
        this.activeInstanceId = map.instanceId;
        this.renderer.setActiveInstance(map.instanceId);
        this.save.player.position = tuple(this.observerMapOrigin);
        this.save.player.navTargetId = map.instanceId ?? 'helix';
        this.observerFocus.copy(this.observerMapOrigin);
        for (const entry of this.observerDraft) {
            const ship = this.ships.find((candidate) => candidate.observerUnitId === entry.id);
            if (!ship)
                continue;
            this.observerWorldPosition(entry, this.observerPlacementWorld);
            tupleInto(ship.position, this.observerPlacementWorld);
            tupleInto(ship.velocity, [0, 0, 0]);
            ship.prevPosition = new Float64Array(ship.position);
            ship.task = { kind: 'hunt', anchor: [...ship.position], destination: undefined };
        }
    }
    observerWorldPosition(entry, out = this.observerPlacementWorld) {
        return out.set(
            this.observerMapOrigin.x + Number(entry.position?.[0] ?? 0),
            this.observerMapOrigin.y + Number(entry.position?.[1] ?? 0),
            this.observerMapOrigin.z + Number(entry.position?.[2] ?? 0),
        );
    }
    applyObserverShipState(ship, entry) {
        const team = entry.team === 'red' ? 'red' : 'blue';
        const type = this.observerShipType(entry.shipType);
        ship.observerUnitId = entry.id;
        ship.observerShipType = type.id;
        ship.observerTeam = team;
        ship.observerFit = entry.fit ?? 'varied';
        ship.observerLabel = type.label;
        ship.hostile = team === 'red';
        ship.authorizedTarget = team === 'red';
        ship.faction = team === 'red' ? 'pirates' : 'concord';
        ship.dark = false;
        ship.mugCapable = false;
        ship.noSurrender = true;
        ship.holdFire = false;
        ship.pursuitHoldFire = false;
        ship.destination = undefined;
        ship.targetId = undefined;
        ship.velocity[0] = 0;
        ship.velocity[1] = 0;
        ship.velocity[2] = 0;
        const direction = team === 'blue' ? this.tmpObserverDirection?.set(1, 0, 0) : this.tmpObserverDirection?.set(-1, 0, 0);
        if (direction) {
            ship.rotation = quatTuple(new THREE.Quaternion().setFromUnitVectors(FORWARD, direction));
            ship.prevRotation = new Float64Array(ship.rotation);
        }
        ship.prevPosition = new Float64Array(ship.position);
        ship.task = { kind: 'hunt', anchor: [...ship.position], destination: undefined };
        this.applyObserverAimError(ship);
    }
    applyObserverAimError(ship) {
        // Capital frigates have a separately tuned battery/PDC model. The
        // observer slider is for ordinary NPC opponents only.
        ship.observerAimErrorFactor = ship.capitalClass === 'frigate' ? 1 : this.observerAimError;
    }
    spawnObserverDraftUnit(entry) {
        const type = this.observerShipType(entry.shipType);
        if (!type) return;
        const world = this.observerWorldPosition(entry, this.observerPlacementWorld);
        // Pin every airframe independently of its faction or authored role.
        const ship = type.capitalVariant
            ? this.spawnCapitalShip(type.capitalVariant, world.toArray(), undefined, undefined, {tier:entry.tier ?? this.observerDifficulty})
            : this.spawnShip(type.role, world.toArray(), undefined, undefined, { tier: entry.tier ?? this.observerDifficulty }, type.hullId ? { hullId: type.hullId } : {});
        if (!type.capitalVariant) {
            const fit = entry.fit === 'varied' ? type.defaultFit : entry.fit;
            ship.combatFit = createEnemyLoadout(ship, this.ships.length, fit);
            ship.maxShield = ship.shield = ship.combatFit.stats.shield;
            ship.maxHull = ship.hull = ship.combatFit.stats.hull;
            ship.combatFit.resources.shield = ship.maxShield;
            ship.energy = ship.combatFit.stats.energyCapacity;
        }
        this.applyObserverShipState(ship, entry);
        this.relabelObserverShips();
        return ship;
    }
    relabelObserverShips() {
        const counts = { blue: 0, red: 0 };
        for (const ship of this.ships) {
            if (!ship.observerTeam)
                continue;
            counts[ship.observerTeam] += 1;
            ship.observerLabel = `${ship.observerTeam === 'blue' ? 'BLUE' : 'RED'} ${counts[ship.observerTeam]}`;
        }
    }
    observerSetMap(environment) {
        if (!this.arena?.observer || !this.observerEditor)
            return;
        this.configureObserverEnvironment(environment);
        this.arena.environment = this.observerMap;
        this.ui.updateObserverView(this.observerViewModel());
    }
    observerZoomBy(factor) {
        if (!this.arena?.observer || !Number.isFinite(factor) || factor <= 0)
            return;
        this.observerZoom = clamp(this.observerZoom * factor, OBSERVER_MIN_ZOOM, OBSERVER_MAX_ZOOM);
        this.observerCameraAutoFrame = false;
        this.ui.updateObserverView(this.observerViewModel());
    }
    observerZoomIn() {
        this.observerZoomBy(0.8);
    }
    observerZoomOut() {
        this.observerZoomBy(1.25);
    }
    observerCenterCamera() {
        if (!this.arena?.observer)
            return;
        this.observerCameraPan.set(0, 0, 0);
        this.observerZoom = 1250;
        this.observerCameraAutoFrame = false;
        this.ui.updateObserverView(this.observerViewModel());
    }
    observerSetTeam(team) {
        if (!this.observerEditor || !['blue', 'red'].includes(team))
            return;
        this.observerTeam = team;
        this.ui.updateObserverView(this.observerViewModel());
    }
    observerSetDifficulty(difficulty) {
        if (!this.observerEditor || !['novice', 'veteran', 'ace'].includes(difficulty))
            return;
        this.observerDifficulty = difficulty;
        this.arena.difficulty = difficulty;
        this.ui.updateObserverView(this.observerViewModel());
    }
    observerSetAimError(value) {
        if (!this.arena?.observer || !Number.isFinite(value))
            return;
        this.observerAimError = clamp(value, OBSERVER_AIM_ERROR_MIN, OBSERVER_AIM_ERROR_MAX);
        for (const ship of this.ships) {
            if (ship.observerUnitId)
                this.applyObserverAimError(ship);
        }
        this.ui.updateObserverView(this.observerViewModel());
    }
    observerSelectFit(fit) {
        if (!this.observerEditor || !OBSERVER_FITS.includes(fit))
            return;
        this.observerPendingFit = fit;
        this.ui.updateObserverView(this.observerViewModel());
    }
    observerSelectShip(shipType) {
        if (!this.observerEditor || !OBSERVER_SHIP_TYPES.some((entry) => entry.id === shipType))
            return;
        this.observerPendingShip = shipType;
        this.ui.updateObserverView(this.observerViewModel());
    }
    observerPreset(preset) {
        if (!this.observerEditor) return false;
        const counts = { '1v1': [1, 1], '2v1': [2, 1], '3v3': [3, 3] }[preset];
        if (!counts) return false;
        const shipType = this.observerPendingShip ?? 'wayfarer';
        const type = this.observerShipType(shipType);
        if (!type) return false;
        const fit = type.capitalVariant ? 'varied' : this.observerPendingFit;
        this.observerClearFormation();
        this.observerPendingShip = shipType;
        // Capital formations need clearance for their physical hulls.
        const spacing = type.capitalVariant ? 1000 : 180;
        const distance = type.capitalVariant ? 1500 : 650;
        counts.forEach((count, side) => {
            for (let i = 0; i < count; i++) {
                const entry = { id: `observer-unit-${++this.observerUnitCounter}`, shipType,
                    team: side ? 'red' : 'blue', tier: this.observerDifficulty, fit,
                    position: [side ? distance : -distance, 0, (i - (count - 1) / 2) * spacing] };
                this.observerDraft.push(entry);
                this.spawnObserverDraftUnit(entry);
            }
        });
        this.observerCameraPan.set(0, 0, 0);
        this.observerZoom = type.capitalVariant ? 3800 : 1600;
        this.observerCameraAutoFrame = false;
        this.ui.updateObserverView(this.observerViewModel());
        return true;
    }
    observerDraftPositionAt(clientX, clientY, out = this.observerPlacementLocal) {
        const world = this.renderer.observerWorldPointFromScreen(clientX, clientY, this.observerMapOrigin.y, this.observerPlacementWorld);
        if (!world)
            return undefined;
        // The observer camera looks straight down world +Y. Screen X/Y map to
        // the horizontal world X/Z plane; world Y is a fixed level for every
        // staged unit so placement never invents a depth/height coordinate.
        return out.set(
            clamp(world.x - this.observerMapOrigin.x, -1100, 1100),
            0,
            clamp(world.z - this.observerMapOrigin.z, -850, 850),
        );
    }
    observerPlacePendingAt(clientX, clientY) {
        if (!this.observerEditor || !this.observerShipType(this.observerPendingShip))
            return false;
        const local = this.observerDraftPositionAt(clientX, clientY);
        if (!local)
            return false;
        const entry = {
            id: `observer-unit-${++this.observerUnitCounter}`,
            shipType: this.observerPendingShip,
            team: this.observerTeam,
            tier: this.observerDifficulty,
            fit: this.observerShipType(this.observerPendingShip).capitalVariant ? 'varied' : this.observerPendingFit,
            position: [local.x, local.y, local.z],
        };
        this.observerDraft.push(entry);
        this.spawnObserverDraftUnit(entry);
        this.observerSelectedShipId = entry.id;
        this.observerPointerPlacementAt = performance.now();
        this.ui.updateObserverView(this.observerViewModel());
        return true;
    }
    observerMoveShipAt(unitId, clientX, clientY) {
        if (!this.observerEditor)
            return false;
        const entry = this.observerDraft.find((candidate) => candidate.id === unitId);
        const ship = this.ships.find((candidate) => candidate.observerUnitId === unitId);
        const local = this.observerDraftPositionAt(clientX, clientY);
        if (!entry || !ship || !local)
            return false;
        entry.position = [local.x, local.y, local.z];
        this.observerWorldPosition(entry, this.observerPlacementWorld);
        tupleInto(ship.position, this.observerPlacementWorld);
        tupleInto(ship.velocity, [0, 0, 0]);
        ship.prevPosition = new Float64Array(ship.position);
        ship.task = { kind: 'hunt', anchor: [...ship.position], destination: undefined };
        this.observerSelectedShipId = unitId;
        return true;
    }
    observerRemoveShip(unitId) {
        if (!this.observerEditor)
            return;
        this.observerDraft = this.observerDraft.filter((entry) => entry.id !== unitId);
        this.ships = this.ships.filter((ship) => ship.observerUnitId !== unitId);
        this.observerSelectedShipId = undefined;
        this.relabelObserverShips();
        this.renderer.syncShips(this.ships);
        this.ui.updateObserverView(this.observerViewModel());
    }
    observerClearFormation() {
        if (!this.observerEditor)
            return;
        this.observerDraft = [];
        this.ships.length = 0;
        this.observerSelectedShipId = undefined;
        this.observerPendingShip = undefined;
        this.renderer.syncShips(this.ships);
        this.ui.updateObserverView(this.observerViewModel());
    }
    activateObserverBattle() {
        const blue = this.ships.filter((ship) => ship.observerTeam === 'blue' && ship.hull > 0);
        const red = this.ships.filter((ship) => ship.observerTeam === 'red' && ship.hull > 0);
        if (!blue.length || !red.length)
            return false;
        // The editor can remain open while the browser regains focus after a
        // focus-loss pause. Starting the battle must close that stale modal
        // before the observer enters its LIVE state.
        this.ui.hidePause?.();
        this.ui.hideMap?.();
        this.ui.hideShipMenu?.();
        this.ui.hideChatLog?.();
        const faceToward = (ship, target) => {
            const direction = this.tmpObserverDirection.set(target.position[0] - ship.position[0], target.position[1] - ship.position[1], target.position[2] - ship.position[2]).normalize();
            ship.rotation = quatTuple(new THREE.Quaternion().setFromUnitVectors(FORWARD, direction));
            ship.prevPosition = new Float64Array(ship.position);
            ship.prevRotation = new Float64Array(ship.rotation);
            ship.velocity[0] = 0;
            ship.velocity[1] = 0;
            ship.velocity[2] = 0;
            ship.task = { kind: 'hunt', anchor: [...ship.position], destination: undefined };
        };
        blue.forEach((ship, index) => {
            ship.targetId = red[index % red.length].id;
            faceToward(ship, red[index % red.length]);
        });
        red.forEach((ship, index) => {
            ship.targetId = blue[index % blue.length].id;
            faceToward(ship, blue[index % blue.length]);
        });
        this.observerEditor = false;
        this.observerStarted = true;
        this.observerCameraAutoFrame = true;
        this.observerPaused = false;
        this.observerResult = undefined;
        this.observerStartTime = this.save.world.time;
        this.simAccumulator = 0;
        this.arena.editor = false;
        this.arena.started = true;
        for (const ship of this.ships) ship.jumpArrivalAt = this.save.world.time;
        this.ui.updateObserverView(this.observerViewModel());
        return true;
    }
    observerStartBattle() {
        if (!this.arena?.observer || !this.observerEditor)
            return false;
        return this.activateObserverBattle();
    }
    observerReturnToEditor() {
        if (!this.arena?.observer || this.observerEditor)
            return false;
        // Keep the authored formation, but rebuild the observer's transient
        // ships so destroyed units return at full strength and can be moved,
        // removed or refit before the next manual start.
        this.setupObserver({
            ...this.arena,
            observer: true,
            editor: true,
            started: false,
            preserveDraft: true,
            aimError: this.observerAimError,
        }, false);
        return true;
    }
    updateObserverFocus() {
        if (this.observerEditor) {
            this.observerFocus.set(
                this.observerMapOrigin.x + this.observerCameraPan.x,
                this.observerMapOrigin.y,
                this.observerMapOrigin.z + this.observerCameraPan.z,
            );
            return this.observerFocus;
        }
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const ship of this.ships) {
            if (ship.hull <= 0)
                continue;
            minX = Math.min(minX, ship.position[0]);
            maxX = Math.max(maxX, ship.position[0]);
            minY = Math.min(minY, ship.position[1]);
            maxY = Math.max(maxY, ship.position[1]);
            minZ = Math.min(minZ, ship.position[2]);
            maxZ = Math.max(maxZ, ship.position[2]);
        }
        if (minX !== Infinity) {
            this.observerFocus.set((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
            if (this.observerCameraAutoFrame) {
                const hullMargin = this.ships.reduce((radius, ship) => Math.max(radius, ship.hull > 0 ? ship.collisionRadius ?? 0 : 0), 0);
                const span = Math.max(maxX - minX, maxZ - minZ) + hullMargin * 2 + 360;
                this.observerZoom = clamp(span * 0.95, 900, OBSERVER_MAX_ZOOM);
                this.observerCameraAutoFrame = false;
            }
        }
        else {
            this.observerFocus.copy(this.observerMapOrigin);
            if (this.observerCameraAutoFrame) {
                this.observerZoom = 1250;
                this.observerCameraAutoFrame = false;
            }
        }
        return this.observerFocus;
    }
    // One catalog backs both the staging palette and the live view model, so
    // the editor can place exactly what the observer can spawn.
    observerCatalog() {
        return OBSERVER_SHIP_TYPES.map(({ id, label, defaultFit, capitalVariant }) => ({ id, label, defaultFit, capital: Boolean(capitalVariant) }));
    }
    observerViewModel() {
        const elapsed = this.observerStarted ? Math.max(0, this.save.world.time - this.observerStartTime) : 0;
        const counts = this.ships.reduce((result, ship) => {
            if (ship.observerTeam)
                result[ship.observerTeam] = (result[ship.observerTeam] ?? 0) + (ship.hull > 0 ? 1 : 0);
            return result;
        }, { blue: 0, red: 0 });
        return {
            environment: this.observerMap,
            environmentLabel: this.observerMapEntry().label,
            difficulty: this.observerDifficulty,
            editor: this.observerEditor,
            started: this.observerStarted,
            team: this.observerTeam,
            pendingShip: this.observerPendingShip,
            pendingFit: this.observerPendingFit,
            aimError: this.observerAimError,
            selectedShipId: this.observerSelectedShipId,
            maps: OBSERVER_MAPS.map(({ id, label }) => ({ id, label })),
            catalog: this.observerCatalog(),
            counts,
            elapsed,
            paused: this.observerPaused,
            speed: this.observerSpeed,
            zoom: this.observerZoom,
            pan: { x: this.observerCameraPan.x, z: this.observerCameraPan.z },
            result: this.observerResult,
            ships: this.ships.map((ship) => ({
                id: ship.id,
                draftId: ship.observerUnitId,
                label: ship.observerLabel ?? ship.name,
                team: ship.observerTeam ?? (ship.hostile ? 'red' : 'blue'),
                role: ship.role,
                shipType: ship.observerShipType,
                fit: ship.observerFit ?? 'varied',
                hullId: ship.observerShipType ?? (TRAFFIC_HULLS[ship.variant] ? ship.variant : ship.capitalClass ?? ship.combatFit?.hullId),
                tier: ship.pilot?.tier,
                capital: Boolean(ship.capitalClass),
                shield: Math.max(0, ship.shield),
                maxShield: ship.maxShield,
                hull: Math.max(0, ship.hull),
                maxHull: ship.maxHull,
                projection: this.renderer.projectTargetToScreen('ship', ship.id, ship.position),
            })),
        };
    }
    updateObserverBattleState() {
        // Observer rounds end only when one side has no surviving ship. The
        // clock is informational; there is deliberately no time-limit draw.
        if (!this.observerStarted || this.observerEditor || this.observerResult)
            return;
        let blueAlive = false, redAlive = false;
        for (const ship of this.ships) {
            if (ship.hull <= 0)
                continue;
            if (ship.observerTeam === 'red')
                redAlive = true;
            else if (ship.observerTeam === 'blue')
                blueAlive = true;
        }
        if (blueAlive && redAlive)
            return;
        this.observerResult = blueAlive ? 'BLUE WINS' : redAlive ? 'RED WINS' : 'DRAW';
        this.observerPaused = true;
        this.simAccumulator = 0;
    }
    toggleObserverPause() {
        if (!this.arena?.observer || !this.observerStarted || this.observerResult)
            return;
        this.observerPaused = !this.observerPaused;
        this.simAccumulator = 0;
        this.ui.updateObserverView(this.observerViewModel());
    }
    cycleObserverSpeed() {
        if (!this.arena?.observer || !this.observerStarted || this.observerResult)
            return;
        const speeds = [0.5, 1, 2, 4, 8];
        const index = speeds.indexOf(this.observerSpeed);
        this.observerSpeed = speeds[(index + 1) % speeds.length];
        this.ui.updateObserverView(this.observerViewModel());
    }
    restartObserver() {
        if (!this.arena?.observer)
            return;
        if (this.observerEditor) {
            this.observerClearFormation();
            return;
        }
        this.arena.editor = false;
        this.arena.started = true;
        this.arena.preserveDraft = true;
        this.setupObserver(this.arena, false);
    }
    setupArena(config, announce = true) {
        this.clearCombatDebris();
        this.deploymentPaths = undefined;
        this.deploymentRemaining = config.run || config.multiplayer || config.testMode ? 0 : DEPLOYMENT_SECONDS;
        this.deploymentDropUntil = undefined;
        this.lostTargetId = undefined;
        // Every arena attempt is a clean sortie: restore all weapon pools and
        // clear session-only heat/cooldowns before spawning the player or
        // hostiles. Career snapshots are untouched because arena saves are
        // disposable.
        if(!config.run&&!config.multiplayer){this.configureArenaImpulseFit(config.fit ?? 'balanced');
        this.resetArenaWeaponState();}
        // An Arena site stages itself (system, start, entry points); the plain
        // environments keep the original three simulator layouts.
        const site = config.site ? arenaSite(config.site) : undefined;
        const environment = site?.environment ?? config.environment ?? 'open';
        const scenario = config.scenario ?? '1v1';
        const debrisCollisionTest = config.testMode === 'debris-collision';
        const freeFlight = scenario === 'free-flight';
        const centers = {
            open: new THREE.Vector3(0, 0, 0),
            'asteroid-field': vec(LOCATIONS.shardbelt.position),
            'debris-field': vec(LOCATIONS['mourning-line'].position),
        };
        const instanceId = site ? site.instanceId : environment === 'asteroid-field' ? 'shardbelt' : environment === 'debris-field' ? 'mourning-line' : undefined;
        const center = centers[environment]?.clone() ?? centers.open.clone();
        if (!site && this.save.player.systemId !== 'helios-verge') {
            this.save.player.systemId = 'helios-verge';
            this.renderer?.setSystem?.('helios-verge');
        }
        // Field combat sims begin in a protected pocket inside the cloud so
        // the player sees the relict scene immediately. Mourning hyperdrive
        // arrivals use their own approach-facing battleship pocket; the
        // asteroid field retains its edge entry below.
        let stagedForward;
        if (site) {
            this.arenaStage = undefined;
        }
        else if (instanceId) {
            if (debrisCollisionTest)
                stagedForward = this.setDebrisCollisionTestPosition(center);
            else if (environment === 'debris-field')
                this.setFieldArenaPosition(center, instanceId);
            else
                this.setFieldEntryPosition(center, instanceId, FORWARD);
        }
        const player = this.save.player;
        const stats = getEffectiveShipStats(player);
        player.dockedAt = undefined;
        // The arena undocks the player (a fresh save starts docked), so the
        // engine must come back on — otherwise the silo's stationMode leaves
        // the arena flight silent until the first restart.
        this.audio.setStationMode(false);
        if (site) {
            this.stageArenaSite(config.site, !config.preparing && !config.multiplayer && !config.testMode);
            center.fromArray(player.position);
        }
        else {
        player.position = tuple(center);
        // The interior debris arena faces the normal -Z scene direction. The
        // edge-start asteroid arena still turns inward from its boundary.
        if (stagedForward) {
            player.rotation = quatTuple(this.tmpQ.setFromUnitVectors(FORWARD, vec(stagedForward, this.tmpD)));
        }
        else if (instanceId && environment !== 'debris-field') {
            const inward = this.tmpEntryDirection.copy(FORWARD).multiplyScalar(-1);
            player.rotation = quatTuple(this.tmpQ.setFromUnitVectors(FORWARD, inward));
        }
        else {
            player.rotation = [0, 0, 0, 1];
        }
        }
        if (!site && this.deploymentRemaining > 0) {
            this.arenaStage = undefined;
            const pose = { position: center, forward: FORWARD.clone().applyQuaternion(quat(player.rotation)), entries: [] };
            this.stagePilotApproach(pose, this.deploymentSweep(arenaSite(), instanceId));
            center.toArray(player.position);
            this.tmpQ.setFromUnitVectors(FORWARD, pose.forward).toArray(player.rotation);
        }
        player.velocity = [0, 0, 0];
        player.angularVelocity = [0, 0, 0];
        if(!config.run)player.throttle = debrisCollisionTest ? 0 : 0.35;
        if(!config.run){player.shield = stats.shield;
        player.hull = stats.hull;
        player.energy = stats.energyCapacity;
        fillLauncherMagazines(player);}
        if (!site) player.navTargetId = environment === 'asteroid-field' ? 'shardbelt' : environment === 'debris-field' ? 'mourning-line' : 'helix';
        this.resetPlayerInterpolation(true);
        if (!freeFlight) {
            const hostileCount = scenario === '1v2' ? 2 : scenario === '1v3' || scenario === '2v3' ? 3 : 1;
            const withWingman = scenario === '2v3';
            // The difficulty selector pins the hostile pilot tier (temperament still
            // rolls per faction); ROOKIE / VETERAN / ACE map straight onto the pilot
            // tiers, so the arena is a clean skill ladder.
            const hostilePilot = { tier: config.difficulty ?? 'veteran' };
            let wingman;
            if (withWingman) {
                // 2v3 is two concurrent dogfights: a wingman pockets one hostile off
                // to the side while two hostiles press the player. The pair spawns
                // facing each other so they open with a head-on joust instead of a
                // slow conga-line tail chase.
                const wingDir = new THREE.Vector3(0, 0.15, -1).normalize();
                const wingmanPos = center.clone().addScaledVector(wingDir, -170);
                const attackerPos = center.clone().addScaledVector(wingDir, 1100);
                wingman = this.spawnShip('patrol', tuple(wingmanPos), undefined, undefined, undefined, {voiceGroup:'stock-wing'});
                wingman.practiceWingman = true;
                const wingAttacker = this.spawnShip('escort', tuple(attackerPos), undefined, undefined, hostilePilot,{faction:'pirates'});
                wingAttacker.targetId = wingman.id;
                const faceToward = (ship, toward) => {
                    const dir = toward.clone().sub(vec(ship.position)).normalize();
                    ship.rotation = quatTuple(new THREE.Quaternion().setFromUnitVectors(FORWARD, dir));
                };
                faceToward(wingman, attackerPos);
                if (this.deploymentRemaining > 0) {
                    this.stageWingApproach(wingman, this.deploymentSweep(site ?? arenaSite(), instanceId));
                    wingmanPos.fromArray(wingman.position);
                }
                faceToward(wingAttacker, wingmanPos);
            }
            if (withWingman) {
                // Two hostiles press the player from opposite flanks.
                const flanks = [new THREE.Vector3(1, 0, 0.25), new THREE.Vector3(-0.9, 0, -0.3)];
                flanks.forEach((dir, index) => {
                    const hostile = this.spawnShip(index === 0 ? 'pirate' : 'bounty', tuple(center.clone().addScaledVector(dir.normalize(), 1100 + index * 40)), undefined, undefined, hostilePilot,{faction:'pirates',hullId:index===1?'lancer':'demon'});
                    hostile.targetId = 'player';
                });
            }
            else {
                for (let index = 0; index < hostileCount; index += 1) {
                    const angle = (index / Math.max(1, hostileCount)) * Math.PI * 2 + 0.6;
                    const offset = new THREE.Vector3(Math.cos(angle), index % 2 ? 0.5 : -0.35, Math.sin(angle)).normalize().multiplyScalar(1100 + index * 40);
                    const hostile = this.spawnShip(index === 0 ? 'pirate' : index === 2 ? 'bounty' : 'escort', tuple(center.clone().add(offset)), undefined, undefined, hostilePilot,{faction:'pirates',hullId:index===2?'lancer':index===1?'demon':'scrapper'});
                    hostile.targetId = 'player';
                }
            }
        }
        if (announce && !config.multiplayer) {
            if (debrisCollisionTest) {
                this.ui.pushEvent(t('TEST FLIGHT · DEBRIS FIELD · NO HOSTILES'), 'info', 6200, t('TEST FLIGHT'));
                this.ui.pushEvent(t('Reload to return to the carrier bay.'), 'info', 6200, t('TEST FLIGHT'));
            }
            else {
                const envLabel = t(environment === 'asteroid-field' ? 'ASTEROID FIELD' : environment === 'debris-field' ? 'DEBRIS FIELD' : 'OPEN SPACE');
                const difficultyLabel = t(TIER_LABELS[config.difficulty ?? 'veteran'] ?? 'Veteran').toUpperCase();
                this.ui.pushEvent(t('COMBAT SIMULATOR · {scenario} · {env} · {difficulty} PILOTS', { scenario: scenario.toUpperCase(), env: envLabel, difficulty: difficultyLabel }), 'info', 5200, t('SIMULATOR READY'));
            }
        }
    }
    setDebrisCollisionTestPosition(position) {
        const field = LOCATIONS['mourning-line'];
        const wreck = GRAVEYARD_MODEL_WRECKS.find((entry) => entry.id === 'concord-carrier-wreck');
        if (!field || !wreck?.interior) {
            this.setFieldArenaPosition(position, 'mourning-line');
            return tuple(FORWARD);
        }
        // This runs only when creating/resetting the disposable test sortie, so
        // clarity wins over routing the staging math through the hot-path
        // scratch vectors used by collision. Start just outside the carrier's
        // negative-X opening and look down the bay's exact authored centreline.
        const wreckRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...wreck.rotation, 'XYZ'));
        const bayCenter = new THREE.Vector3(...wreck.interior.center)
            .multiplyScalar(wreck.scale)
            .applyQuaternion(wreckRotation)
            .add(new THREE.Vector3(
                field.position[0] + wreck.local[0],
                field.position[1] + wreck.local[1],
                field.position[2] + wreck.local[2],
            ));
        const bayAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(wreckRotation).normalize();
        position.copy(bayCenter).addScaledVector(bayAxis, -(wreck.interior.halfLength * wreck.scale + 180));
        this.ensurePlayerEntryClearance(position, 'mourning-line', bayAxis);
        return tuple(bayCenter.sub(position).normalize());
    }
    restartArena() {
        this.recallPdcDrones('arena-reset');
        if (this.hasDeployedPdcDrones()) return;
        this.abandonMiningDrones('arena-reset');
        this.renderer?.clearDrones?.();
        if(this.arena?.run){this.showRunPreparation();return;}
        if (this.arena?.observer) {
            this.restartObserver();
            return;
        }
        this.ships = [];
        this.projectiles = [];
        if (this.pendingFlakBursts) this.pendingFlakBursts.length = 0;
        this.pdcAssignments.clear();
        this.pdcDefenseChannels?.clear();
        this.pickups = [];
        this.autopilot = false;
        this.armedJumpPointId = null;
        this.armedJumpPointSide = 0;
        this.renderer.setArmedJumpPoint?.();
        this.afterburning = false;
        this.hyperdriveFx = 'none';
        this.hyperdriveEncounterAt = null;
        this.distressPickupAt = null;
        this.hyperdriveEncounterCooldownUntil = 0;
        this.hyperdriveInterceptIds.clear();
        this.deathTimer = 0;
        this.renderer.setCockpitVisible(true);
        this.audio.setStationMode(false);
        this.ui.hideDock();
        this.ui.showHud();
        this.setupArena(this.arena, false);
        this.ui.pushEvent(t('Ship destroyed — arena reset.'), 'warning', 3600, t('ARENA RESET'));
    }
    onObserverPointerDown(event) {
        // Touch pointers report `button` inconsistently across browsers
        // (some use -1/undefined for the contact). Secondary mouse buttons
        // pan the map; only the primary button can stage or move a unit.
        if (!this.observerEditor || this.save.player.dockedAt || (event.pointerType === 'mouse' && ![0, 1, 2].includes(event.button)))
            return;
        const picked = event.button === 0 ? this.renderer.pickTarget(event.clientX, event.clientY) : undefined;
        const ship = picked?.kind === 'ship' ? this.ships.find((entry) => entry.id === picked.id) : undefined;
        const panGesture = event.button === 1 || event.button === 2 || event.shiftKey || (!ship && !this.observerPendingShip);
        this.observerPointer = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            draftId: ship?.observerUnitId,
            mode: panGesture ? 'pan' : ship ? 'move' : 'place',
            lastX: event.clientX,
            lastY: event.clientY,
        };
        if (ship?.observerUnitId)
            this.observerSelectedShipId = ship.observerUnitId;
        this.renderer.canvas.setPointerCapture?.(event.pointerId);
    }
    onObserverPointerMove(event) {
        const pointer = this.observerPointer;
        if (!pointer || pointer.id !== event.pointerId)
            return;
        if (pointer.mode === 'place' && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > TARGET_TAP_DRIFT) {
            pointer.mode = 'pan';
            this.beginObserverPan(pointer);
        }
        if (pointer.mode === 'move' && pointer.draftId)
            this.observerMoveShipAt(pointer.draftId, event.clientX, event.clientY);
        else if (pointer.mode === 'pan')
            this.observerPanAt(pointer, event.clientX, event.clientY);
    }
    beginObserverPan(pointer) {
        pointer.lastX = pointer.x;
        pointer.lastY = pointer.y;
    }
    observerPanAt(pointer, clientX, clientY) {
        const from = this.renderer.observerWorldPointFromScreen(pointer.lastX, pointer.lastY, this.observerMapOrigin.y, this.observerPanFromWorld);
        const to = this.renderer.observerWorldPointFromScreen(clientX, clientY, this.observerMapOrigin.y, this.observerPanToWorld);
        if (from && to) {
            this.observerCameraPan.x = clamp(this.observerCameraPan.x + from.x - to.x, -OBSERVER_MAX_PAN, OBSERVER_MAX_PAN);
            this.observerCameraPan.z = clamp(this.observerCameraPan.z + from.z - to.z, -OBSERVER_MAX_PAN, OBSERVER_MAX_PAN);
            this.ui.updateObserverView(this.observerViewModel());
        }
        pointer.lastX = clientX;
        pointer.lastY = clientY;
    }
    onObserverPointerUp(event) {
        const pointer = this.observerPointer;
        this.observerPointer = undefined;
        if (!pointer || pointer.id !== event.pointerId)
            return;
        this.renderer.canvas.releasePointerCapture?.(event.pointerId);
        const moved = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > TARGET_TAP_DRIFT;
        if (pointer.mode === 'place' && !moved)
            this.observerPlacePendingAt(event.clientX, event.clientY);
        else if (pointer.mode === 'pan' || moved)
            this.observerPointerSuppressClickUntil = performance.now() + 350;
        else if (pointer.mode === 'move')
            this.ui.updateObserverView(this.observerViewModel());
    }
    onObserverCanvasClick = (event) => {
        if (!this.observerEditor || !this.observerPendingShip || performance.now() - this.observerPointerPlacementAt < 350 || performance.now() < this.observerPointerSuppressClickUntil)
            return;
        // The click fallback covers browsers that deliver a compatibility
        // click but lose the pointerup during canvas capture. Never place a
        // new ship on top of an existing hull when that happens.
        const picked = this.renderer.pickTarget(event.clientX, event.clientY);
        if (picked?.kind === 'ship')
            return;
        this.observerPlacePendingAt(event.clientX, event.clientY);
    };
    onObserverWheel = (event) => {
        if (!this.arena?.observer || !this.observerEditor)
            return;
        event.preventDefault();
        this.observerZoomBy(event.deltaY > 0 ? 1.12 : 0.88);
    };
    onObserverContextMenu = (event) => {
        if (this.arena?.observer && this.observerEditor)
            event.preventDefault();
    };
    onSpacePointerDown = (event) => {
        if (this.arena?.observer) {
            this.onObserverPointerDown(event);
            return;
        }
        if (event.button !== 0 || this.save.player.dockedAt || this.ui.isModalOpen)
            return;
        this.targetPointer = { id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now() };
    };
    onSpacePointerMove = (event) => {
        if (this.arena?.observer)
            this.onObserverPointerMove(event);
    };
    onSpacePointerUp = (event) => {
        if (this.arena?.observer) {
            this.onObserverPointerUp(event);
            return;
        }
        const start = this.targetPointer;
        this.targetPointer = undefined;
        if (!start || start.id !== event.pointerId || this.save.player.dockedAt || this.ui.isModalOpen)
            return;
        const drift = Math.hypot(event.clientX - start.x, event.clientY - start.y);
        if (drift > TARGET_TAP_DRIFT || performance.now() - start.at > 650)
            return;
        const picked = this.renderer.pickTarget(event.clientX, event.clientY);
        if (picked)
            this.selectPickedTarget(picked);
    };
    onSpacePointerCancel = () => {
        this.targetPointer = undefined;
        this.observerPointer = undefined;
    };
    selectPickedTarget(target) {
        if (this.arena?.multiplayer) {
            if (target.kind === 'ship') this.arena.multiplayer.selectTarget(target.id);
            return;
        }
        this.selectTarget(target.kind, target.id, 'visual');
        if(Number.isInteger(target.mount)&&capitalHull(this.ships.find(s=>s.id===target.id)??{})?.mounts[target.mount]?.targetable)this.capitalSubtarget={id:target.id,index:target.mount};
    }
    updateActiveInstance(force = false) {
        const player = this.save.player.position;
        let next;
        let nearestDistance = Number.POSITIVE_INFINITY;
        for (const id of this.currentNavLocationIds()) {
            if (LOCATIONS[id].kind === 'waypoint' && LOCATIONS[id].anchorId) continue;
            const distance = Math.sqrt(tupleDistanceSq(player, LOCATIONS[id].position));
            if (distance <= locationInstanceRadius(id) && distance < nearestDistance) {
                next = id;
                nearestDistance = distance;
            }
        }
        if (!force && next === this.activeInstanceId)
            return;
        if(!this.arena&&next!==this.activeInstanceId)this.clearCombatDebris(true);
        if(next===CRUCIBLE)this.crucible ??= mineState(LOCATIONS[next].position);
        if(next===WARDLINE_FIELD || this.minefield)enterMinefield(this,next);
        if(this.deckWeather&&next!=='thunderhead-deck'){
            this.renderer.thunderhead?.setWeather(null,0);
            this.deckWeather=undefined;
        }
        this.activeInstanceId = next;
        this.renderer.setActiveInstance(next);
        if (next === DRYDOCK && !this.arena && !this.save.arenaRun && !this.save.world.drydockPalletsIssued) {
            const wrecks = this.save.world.combatWrecks ??= {};
            for (const pallet of dockSalvage(LOCATIONS[DRYDOCK].position)) {
                if (wrecks[pallet.id]) continue;
                wrecks[pallet.id] = pallet;
                const node = combatWreckNode(pallet);
                this.wreckNodes.push(node);
                this.renderer.addCombatLootNode?.(node);
            }
            this.save.world.drydockPalletsIssued = true;
        }
        const current = this.getTargetRef(false);
        const tutorialTarget = this.tutorialFieldTarget();
        if (current?.kind === 'asteroid' && next !== 'shardbelt' && current.id !== tutorialTarget?.id)
            this.clearTarget();
        if (current?.kind === 'wreck' && !current.combatLoot && next !== (current.instanceId ?? 'mourning-line') && current.id !== tutorialTarget?.id)
            this.clearTarget();
        const lesson = this.tutorialSummary()?.stepId;
        if (!this.arena && ((next === 'shardbelt' && lesson === 'mine-shardbelt')
            || (next === 'mourning-line' && lesson === 'salvage-black-box')))
            this.ensureTutorialFieldTarget();
        if (!this.arena && next === 'shardbelt' && this.tutorialSummary()?.stepId === 'defeat-raider')
            this.ensureTutorialEnemy();
    }
    warmApproachAssets(locationId) {
        const next = DOCK_LOCATION_IDS.includes(locationId) ? locationId : undefined;
        if (next === this.predictedDockLocationId)
            return;
        this.predictedDockLocationId = next;
        if (next)
            void this.ui.predictLocationAssets?.(next, this.save.player.shipId);
        else
            this.ui.clearWarmImageSlot?.('location-next');
    }
    updateAssetWarmup(force = false) {
        // Arena sorties never dock. Predicting the nearest career station here
        // can queue its market/outfitting image bundle during the fight, adding
        // unrelated fetch and decode work to the arena.
        if (this.arena)
            return;
        if (this.save.player.dockedAt)
            return;
        if (!force && this.save.world.time < this.nextAssetWarmupAt)
            return;
        this.nextAssetWarmupAt = this.save.world.time + 0.8;
        warmAsteroidTerrain(this.save.player.systemId, this.save.player.position, this.autopilot ? this.hyperdriveDestination()?.position : undefined);
        const planned = this.save.world.plannedDestinationId;
        const nav = this.save.player.navTargetId;
        let candidate = DOCK_LOCATION_IDS.includes(planned)
            ? planned
            : DOCK_LOCATION_IDS.includes(nav)
                ? nav
                : undefined;
        if (!candidate) {
            const pp = this.save.player.position;
            let nearestSq = DOCK_ASSET_PRELOAD_RADIUS * DOCK_ASSET_PRELOAD_RADIUS;
            for (const id of this.currentDockLocationIds()) {
                const lp = LOCATIONS[id].position;
                const dx = pp[0] - lp[0];
                const dy = pp[1] - lp[1];
                const dz = pp[2] - lp[2];
                const distanceSq = dx * dx + dy * dy + dz * dz;
                if (distanceSq < nearestSq) {
                    nearestSq = distanceSq;
                    candidate = id;
                }
            }
        }
        this.warmApproachAssets(candidate);
    }
    restoreViewState() {
        if (this.save.player.dockedAt) {
            this.renderer?.setCockpitVisible(false);
            completeMissionsAtDock(this.save, this.save.player.dockedAt);
            this.settleDistressSurvivors();
            markSortieDocked(this.save, this.save.player.dockedAt);
            refreshMissionOffers(this.save);
            recordMarketVisit(this.save.world, this.save.player.dockedAt);
            this.ui.showDock(this.save, this.save.player.dockedAt);
            this.persistSave();
        }
        else if (this.arena?.observer) {
            this.renderer?.setCockpitVisible(false);
            this.ui.hideDock();
            this.ui.hideTitle();
            this.ui.hideHud();
            this.ui.showObserverView({ ...this.arena, catalog: this.observerCatalog() });
            this.ui.updateObserverView(this.observerViewModel());
        }
        else {
            this.renderer.setCockpitVisible(true);
            this.ui.hideDock();
            this.ui.hideTitle();
            this.ui.showHud();
        }
    }
    async enableAudio() {
        await this.audio.enable();
    }
    debugSnapshot() {
        return {
            systemId: this.save.player.systemId,
            galaxyJump: this.galaxyJump ? { ...this.galaxyJump } : null,
            plannedSystemId: this.save.world.plannedSystemId,
            autopilot: this.autopilot,
            afterburning: this.afterburning,
            ships: this.ships.map((ship) => ({ ...ship, position: [...ship.position], velocity: [...ship.velocity], rotation: [...ship.rotation] })),
            projectiles: this.projectiles.map((projectile) => ({ ...projectile, position: [...this.projStore.pos.subarray(projectile.slot * 3, projectile.slot * 3 + 3)], velocity: [...this.projStore.vel.subarray(projectile.slot * 3, projectile.slot * 3 + 3)] })),
            pickups: this.pickups.map((pickup) => ({ ...pickup, position: [...this.pickupStore.pos.subarray(pickup.slot * 3, pickup.slot * 3 + 3)], velocity: [...this.pickupStore.vel.subarray(pickup.slot * 3, pickup.slot * 3 + 3)] })),
            activeInstance: this.activeInstanceId,
        };
    }
    dispose() {
        if (!this.active)
            return;
        if(this.departureHandoff?.loading)this.ui.setLoading(false);
        this.active = false;
        this.clearCombatDebris();
        this.recallMiningDrones('teardown');
        this.recallPdcDrones('teardown');
        this.renderer?.clearDrones?.();
        this.pdcAssignments.clear();
        this.pdcDefenseChannels?.clear();
        cancelAnimationFrame(this.frameId);
        if (typeof document !== 'undefined') document.removeEventListener?.('visibilitychange', this.onPageVisibilityChange);
        this.persistSave();
        this.renderer?.canvas.removeEventListener('pointerdown', this.onSpacePointerDown);
        this.renderer?.canvas.removeEventListener('pointermove', this.onSpacePointerMove);
        this.renderer?.canvas.removeEventListener('pointerup', this.onSpacePointerUp);
        this.renderer?.canvas.removeEventListener('pointercancel', this.onSpacePointerCancel);
        this.renderer?.canvas.removeEventListener('click', this.onObserverCanvasClick);
        this.renderer?.canvas.removeEventListener('wheel', this.onObserverWheel);
        this.renderer?.canvas.removeEventListener('contextmenu', this.onObserverContextMenu);
        this.input.dispose();
        this.renderer?.dispose();
        this.voice?.dispose();
        if(this.ui.voice===this.voice)this.ui.voice=undefined;
        this.audio.dispose();
    }
    // The rAF entry point. A throw anywhere in the frame body must never kill
    // the loop — a single bad value (e.g. a non-finite AudioParam) used to
    // propagate out, stop the next requestAnimationFrame from being scheduled,
    // and silently freeze the game mid-flight. Catch, log once (throttled), and
    // keep scheduling so the sim always continues.
    frame = (now) => {
        if (!this.active)
            return;
        try {
            this.frameBody(now);
        }
        catch (error) {
            if (!this.frameErrorAt || now - this.frameErrorAt > 1000) {
                this.frameErrorAt = now;
                console.error('Frame error (sim continues):', error);
            }
        }
        finally {
            this.frameId = requestAnimationFrame(this.frame);
        }
    };
    frameBody = (now) => this.updateFrame(now);
    resetQualitySample() {
        this.slowQualityWindows = this.fastQualityWindows = 0;
        this.fpsSampleAt = undefined;
        this.fpsFrames = 0;
    }
    onPageVisibilityChange = () => {
        if (globalThis.document?.hidden) {
            this.haptics?.stop();
            this.audio?.setMissileBreakTone?.(false);
        }
        this.lastFrame = performance.now();
        this.simAccumulator = 0;
        this.renderBudget?.reset();
        this.resetQualitySample();
    };
    updateFrame(now) {
        if (typeof document !== 'undefined' && document.hidden) {
            this.lastFrame = now;
            this.simAccumulator = 0;
            this.renderBudget?.reset();
            this.resetQualitySample();
            return;
        }
        // Session construction schedules the loop before the flight renderer
        // finishes warming up. Keep the world still and let that preparation
        // own the GPU until the loading screen can reveal a ready frame.
        if (this.renderer && this.flightPrepared === false) {
            this.lastFrame = now;
            this.simAccumulator = 0;
            this.renderBudget?.reset();
            this.resetQualitySample();
            this.input?.getActions?.(); // discard one-shot presses made while loading
            return;
        }
        if (this.arena?.multiplayer) {
            this.arena.multiplayer.frame(this, now);
            return;
        }
        // Auto cadence samples only live flight. A stopped spectator battle
        // (editor, paused or decided) is cheap and must not earn 60 fps for
        // the fight that follows it.
        const observerIdle = Boolean(this.arena?.observer)
            && (!this.observerStarted || this.observerPaused || Boolean(this.observerResult));
        const autoCadence = this.save.settings.powerMode === 'auto' && !this.save.player.dockedAt && !observerIdle;
        const workStart = autoCadence ? performance.now() : 0;
        let dt = (now - this.lastFrame) / 1000;
        this.lastFrame = now;
        if (dt < 0 || !Number.isFinite(dt))
            dt = 0;
        if (dt > 0.25)
            dt = 0.25;
        const observerActive = Boolean(this.arena?.observer);
        const observerScale = observerActive ? (this.observerPaused ? 0 : this.observerSpeed) : 1;
        this.simAccumulator += dt * observerScale;
        if (this.departureHandoff) this.simAccumulator = Math.min(this.simAccumulator,SIM_STEP);
        // Hard cap so a stall/tab-switch can't queue an unbounded catch-up burst.
        const maxCatchUp = observerActive ? MAX_SIM_STEPS * 6 : MAX_SIM_STEPS;
        if (this.simAccumulator > SIM_STEP * maxCatchUp)
            this.simAccumulator = SIM_STEP * maxCatchUp;
        // End a story line's mute when the player dismissed the bar or the
        // duration elapsed; runs before the sim so chatter can resume the
        // same frame the story clears.
        this.refreshStoryLine();
        this.updateTutorialRadio();
        this.input.setGamepadBlocked(Boolean(this.save.player.dockedAt || this.arena?.observer || this.ui.isModalOpen || this.ui.controller?.blocksFlight));
        const flying = !this.save.player.dockedAt;
        const actions = this.input.getActions(!flying);
        if (flying && !this.ui.isModalOpen) this.ui.updateCockpitKit?.(dt, actions);
        if (flying) {
            if (this.ui.isModalOpen) {
                // Pause/map freeze the sim: drop the accumulated time entirely.
                this.simAccumulator = 0;
                if (actions.pause) {
                    this.ui.hidePause();
                    this.ui.hideMap();
                    this.ui.hideShipMenu();
                    this.ui.hideChatLog?.();
                }
            }
            else if (actions.pause || actions.controllerDisconnected) {
                this.simAccumulator = 0;
                this.ui.showPause();
                if (actions.controllerDisconnected) this.ui.showToast(t('Controller disconnected. Reconnect it or use keyboard/touch controls.'), 'warning', 6000, t('CONTROLLER LOST'));
            }
            else if (actions.shipMenu) {
                this.simAccumulator = 0;
                this.openShipMenu();
            }
            else if (actions.map) {
                this.simAccumulator = 0;
                this.openMap();
            }
            else if (observerActive) {
                if (actions.pause)
                    this.toggleObserverPause();
                let steps = 0;
                while (this.observerStarted && !this.observerPaused && this.simAccumulator >= SIM_STEP && steps < maxCatchUp) {
                    this.updateSimulation(SIM_STEP, { throttleDelta: 0, pitch: 0, yaw: 0, roll: 0 });
                    this.simAccumulator -= SIM_STEP;
                    steps += 1;
                }
                if (this.observerPaused)
                    this.simAccumulator = 0;
            }
            else {
                // Edge actions (target cycle, hyperdrive toggle, missile, capture…) run
                // exactly once per frame — never per sim step: a multi-step frame
                // would otherwise double-toggle the hyperdrive or double-cycle
                // targets, and a zero-step frame (120Hz displays) would drop the
                // press entirely. getActions() consumes each edge once.
                if (this.deathTimer <= 0)
                    this.handleActions(actions);
                let steps = 0;
                while (this.simAccumulator >= SIM_STEP && steps < MAX_SIM_STEPS) {
                    this.updateSimulation(SIM_STEP, actions);
                    if (this.ui.isModalOpen) { this.simAccumulator = 0; break; }
                    this.simAccumulator -= SIM_STEP;
                    steps += 1;
                }
            }
        }
        else {
            if (actions.map && !this.ui.isModalOpen && !this.ui.controller?.blocksFlight) this.openMap();
            if (actions.pause && this.ui.isModalOpen) this.ui.hideMap();
            // The docked world remains paused, but a restored physical return
            // can finish in fixed steps without changing drone health or ammo.
            this.pdcDockAccumulator = Math.min((this.pdcDockAccumulator ?? 0) + dt, SIM_STEP * MAX_SIM_STEPS);
            while (this.pdcDockAccumulator >= SIM_STEP && this.hasDeployedPdcDrones()) {
                this.updatePdcDrones(SIM_STEP);
                this.pdcDockAccumulator -= SIM_STEP;
                if (!this.hasDeployedPdcDrones()) this.persistSave();
            }
            if (!this.hasDeployedPdcDrones()) this.pdcDockAccumulator = 0;
            this.simAccumulator = 0;
        }
        const stats = this.playerStats();
        // Audio params must stay finite: a NaN throttle or hull ratio would
        // throw inside the Web Audio graph and (before the frame guard) freeze
        // the whole sim. Clamp to safe numbers before touching the graph.
        const hullRatio = stats.hull > 0 ? this.save.player.hull / stats.hull : 1;
        const damage = Number.isFinite(hullRatio) ? 1 - hullRatio : 0;
        // Docked ships have no engines running: the last in-flight throttle
        // must not keep the engine wash alive on landing screens. (`flying`
        // is already declared above — same frame-gating value.)
        const throttle = flying && Number.isFinite(this.save.player.throttle) ? this.save.player.throttle : 0;
        let nearbyEnemies = 0;
        let hostileContact = false;
        if (!this.save.player.dockedAt && this.ships) {
            const px = this.save.player.position[0];
            const py = this.save.player.position[1];
            const pz = this.save.player.position[2];
            const velocity = this.save.player.velocity, passes = (this.flybyDistance ??= new WeakMap()), passedAt = (this.flybyAt ??= new WeakMap()), opening = (this.flybyOpening ??= new WeakSet());
            for (const ship of this.ships) {
                const dx = px - ship.position[0];
                const dy = py - ship.position[1];
                const dz = pz - ship.position[2];
                const distanceSq = dx * dx + dy * dy + dz * dz;
                if (ship.hostile && ship.hull > 0 && distanceSq < 2500 * 2500) hostileContact = true;
                if ((ship.hostile || ship.role === 'pirate' || ship.role === 'bounty') && ship.targetId === 'player' && distanceSq < 625 * 625)
                    nearbyEnemies += 1;
                // Fly-by: a ship that was closing and is now opening, close and fast.
                if (distanceSq < 190 * 190 && ship.hull > 0 && !ship.capitalClass) {
                    const previous = passes.get(ship);
                    passes.set(ship, distanceSq);
                    if (previous !== undefined && distanceSq > previous && !opening.has(ship)) {
                        const closing = Math.hypot(ship.velocity[0] - velocity[0], ship.velocity[1] - velocity[1], ship.velocity[2] - velocity[2]);
                        if (closing > 45 && this.save.world.time - (passedAt.get(ship) ?? -10) > 2.5) {
                            passedAt.set(ship, this.save.world.time);
                            this.playWorldSound('flyby', clamp(closing / 160, 0.45, 1.1), ship.position[0], ship.position[1], ship.position[2]);
                        }
                    }
                    if (previous !== undefined && distanceSq > previous) opening.add(ship); else opening.delete(ship);
                }
                else if (passes.has(ship)) { passes.delete(ship); opening.delete(ship); }
            }
        }
        // Ambient music context by nearest region: planets, the belts and
        // rings, and the graveyard each get their own score; stations, jump
        // points and everything else are open space. The nearest region also
        // weights which piece plays. Combat music overrides it inside the
        // audio manager while hostiles are close.
        let musicContext = 'open', musicRegion;
        if (!this.save.player.dockedAt) {
            const px = this.save.player.position[0];
            const py = this.save.player.position[1];
            const pz = this.save.player.position[2];
            let bestSq = Infinity;
            for (const id of this.currentNavLocationIds()) {
                const location = LOCATIONS[id], context = MUSIC_REGION_CONTEXT[location.kind];
                if (!context)
                    continue;
                const near = location.kind === 'planet' ? location.radius * 3 : location.radius * 2.2;
                const dx = px - location.position[0];
                const dy = py - location.position[1];
                const dz = pz - location.position[2];
                const distSq = dx * dx + dy * dy + dz * dz;
                if (distSq < near * near && distSq < bestSq) {
                    bestSq = distSq;
                    musicContext = context;
                    musicRegion = id;
                }
            }
        }
        if (flying) musicContext=this.tutorialMusicContext()??musicContext;
        // Flight state for the mixer (one reused object: speed, manoeuvre load,
        // shields, drive state, nearest inbound missile, what we are docked at).
        const flight = (this.audioFlight ??= { speed: 0, turn: 0, yaw: 0, shield: 1, hyper: false, missileThreat: 0, dockKind: undefined, dockId: undefined, systemId: undefined, regionId: undefined });
        const spin = this.save.player.angularVelocity, velocity = this.save.player.velocity;
        flight.speed = flying ? clamp(Math.hypot(velocity[0], velocity[1], velocity[2]) / Math.max(1, stats.maxSpeed), 0, 1.4) || 0 : 0;
        flight.turn = flying && spin ? clamp(Math.hypot(spin[0], spin[1], spin[2]) / 1.4, 0, 1) || 0 : 0;
        flight.yaw = spin ? clamp(spin[1] / 1.2, -1, 1) || 0 : 0;
        flight.shield = stats.shield > 0 ? clamp(this.save.player.shield / stats.shield, 0, 1) || 0 : 1;
        flight.hyper = this.deploymentActive() || this.hyperdriveFx === 'active' || this.hyperdriveFx === 'gate';
        flight.dockRoom = this.save.player.dockedAt ? this.ui?.dockTerminal : undefined;
        flight.dockKind = LOCATIONS[this.save.player.dockedAt]?.kind;
        flight.dockId = this.save.player.dockedAt || undefined;
        flight.systemId = this.save.player.systemId;
        flight.regionId = musicRegion;
        updateMissileWarning(flight, flying ? this.projectiles : null, this.projStore, this.save.player, flying ? this.audio?.outputLatency?.() ?? 0 : 0);
        // A destroyed ship hears no warning: the explosion owns the moment.
        if (this.save.player.hull <= 0 || this.deathTimer > 0) { flight.missileThreat = 0; flight.missileBreak = false; }
        if (flight.missileBreak && !this.arena?.observer) this.ui.flashBreakCue?.();
        flight.lockState = flying && this.save.player.hull > 0 && !(this.deathTimer > 0)
            ? cockpitLockState(this.ships, this.save.world.time, flight.trackingMissile) : 'off';
        const missileThreat=flight.missileThreat;
        // Opening the pause menu, map or ship console in flight steps out of the cockpit.
        const modalOpen = flying && Boolean(this.ui.isModalOpen);
        this.ui.cockpitArtwork?.setHardware(flight.lockState, this.save.player.transponder !== false,
            flying && !observerActive, !modalOpen && this.save.player.hull > 0);
        if (modalOpen !== Boolean(this.audioModalOpen)) {
            this.audioModalOpen = modalOpen;
            this.audio.play?.(modalOpen ? 'uiOpen' : 'uiClose', 0.8);
            this.audio.setPaused?.(modalOpen);
        }
        this.audio.update(dt, throttle, flying && this.afterburning, damage, nearbyEnemies, musicContext, this.activeRace?.state==='running'&&this.afterburning?Math.min(1,Math.hypot(...this.save.player.velocity)/Math.max(1,this.playerStats().afterburnSpeed)):0, flight);
        if (!flying || this.ui.isModalOpen || this.ui.planetTransitOverlay?.dataset.awaitingFlight === 'true') this.resetQualitySample();
        // A renderer prepared behind the initial career gate must stay idle at
        // the dock. It exists solely to make Launch instant, not to burn GPU
        // time underneath opaque station screens.
        // Docking and launch start a fresh cadence history independent of the
        // departure film, which reduced motion skips.
        if (this.renderer) this.renderer.combatHullPriority = Boolean(this.arena || nearbyEnemies || hostileContact || missileThreat || this.audio.currentContext === 'combat');
        this.renderer?.updateWreckCache?.(now, flying && !this.save.player.dockedAt && !this.launchPreparing &&
            !this.ui.isModalOpen && !this.arena && this.hyperdriveFx === 'none' && !this.deathTimer &&
            this.ui.planetTransitOverlay?.dataset.awaitingFlight !== 'true' && !nearbyEnemies && !hostileContact && !missileThreat && this.audio.currentContext !== 'combat');
        if (flying !== this.cadenceFlying) {
            this.cadenceFlying = flying;
            this.flightStartFrame = this.renderFrameCount ?? 0;
            this.renderBudget?.restart();
        }
        if(!flying || this.ui.isModalOpen){
            this.hitTickUntil=0;
            this.ui.updateSight?.(undefined,undefined);
        }
        if (this.departureHandoff) {
            if (!flying || this.ui.isModalOpen || this.save.world.time+1e-8 >= this.departureHandoff.until)
                void this.finishDepartureHandoff(flying);
            return;
        }
        if (this.renderer && flying) {
            this.renderBudget ??= new FrameBudget();
            const revision = this.renderer.renderRevision ?? 0;
            if(this.ui.planetTransitOverlay?.dataset.awaitingFlight==='true'){
                // A story/pause card may already be open on departure. Draw
                // its cockpit backdrop once before releasing the film cover.
                this.syncRender(0,now);
                this.renderBudget.reset();
            } else if (this.ui.isModalOpen) {
                // Keep the already rendered flight view behind maps and story
                // panels. Only a resize/context restore needs a fresh image.
                this.renderBudget.reset();
                if (this.lastRenderRevision !== revision) this.syncRender(0, now);
            } else {
                const touch = this.renderer.touchDevice;
                const renderDt = this.renderBudget.take(now, this.renderBudget.target(this.save.settings.powerMode, touch));
                if (renderDt !== null) this.syncRender(renderDt, now);
                if (autoCadence) this.renderBudget.observe(now, performance.now() - workStart, renderDt !== null, touch);
                else if (observerIdle) this.renderBudget.suspendSampling();
            }
            this.lastRenderRevision = revision;
        }
    }
    async finishDepartureHandoff(flying) {
        const {loading}=this.departureHandoff;
        this.flightPrepared=false;
        try {
            if (flying && this.ui.isModalOpen) {
                // A paused departure already has its story or map over the cockpit.
                // Draw that backdrop and release the film without advancing a tick.
                this.syncRender(0,performance.now());
            } else if (flying) {
                // Initial radar layout and outline painting can each take a frame
                // on a cold browser. Keep them out of the first scene submission.
                await yieldStartup();
                if(!this.active || globalThis.document?.hidden)return;
                this.ui.updateHud(this.buildHudModel());
                await yieldStartup();
                if(!this.active || globalThis.document?.hidden)return;
                this.lastHudUpdate=performance.now();
                this.syncRender(0,this.lastHudUpdate,true);
                await waitForRenderWork(this.renderer.renderer,{shouldCancel:()=>!this.active || globalThis.document?.hidden});
            }
        } catch(error) {
            console.warn('Departure view preparation was interrupted.',error);
        } finally {
            this.departureHandoff=undefined;
            this.departurePresented=true;
            this.flightPrepared=true;
            this.lastFrame=performance.now();
            this.simAccumulator=0;
            if (this.active && loading) this.ui.setLoading(false);
            if (this.active && this.ui.planetTransitOverlay?.dataset.awaitingFlight==='true') this.ui.completeDepartureTransit();
        }
    }
    // Copy current entity transforms into prev* slots so the renderer can
    // interpolate. Zero-allocation: the slots are preallocated per entity.
    snapshotInterpolationState(dt=0) {
        const player = this.save.player;
        player.prevPosition = player.prevPosition ?? new Float64Array(3);
        player.prevRotation = player.prevRotation ?? new Float64Array(4);
        player.prevPosition.set(player.position);
        player.prevRotation.set(player.rotation);
        for (const ship of this.ships) {
            ship.prevPosition = ship.prevPosition ?? new Float64Array(3);
            ship.prevRotation = ship.prevRotation ?? new Float64Array(4);
            ship.prevPosition.set(ship.position);
            ship.prevRotation.set(ship.rotation);
            if(ship.variant==='picket')advancePicketRotor(ship,this.save.world.time+dt,dt,this.save.world.seed);
        }
        for (const projectile of this.projectiles)
            this.projStore.snapshot(projectile.slot);
        for (const pickup of this.pickups)
            this.pickupStore.snapshot(pickup.slot);
    }
    resetPlayerInterpolation(resetClock = false) {
        const player = this.save.player;
        player.prevPosition = player.prevPosition ?? new Float64Array(3);
        player.prevRotation = player.prevRotation ?? new Float64Array(4);
        player.prevPosition.set(player.position);
        player.prevRotation.set(player.rotation);
        if (resetClock) {
            this.simAccumulator = 0;
            this.lastFrame = performance.now();
        }
    }
    signalSitesHeard;
    signalCheckAt = 0;
    signalCueAt = 0;
    updatePassageSignals() {
        const {player, world} = this.save;
        if (this.arena) return;
        if (this.signalSystem !== player.systemId || player.dockedAt) {
            this.signalSitesHeard?.clear();
            this.signalSystem = player.systemId;
            this.signalCheckAt = 0;
        }
        if (player.dockedAt || world.time < this.signalCheckAt || world.time < this.signalCueAt) return;
        this.signalCheckAt = world.time + 0.25;
        const sites = sitesBySystem.get(player.systemId);
        if (!sites || this.autopilot || this.galaxyJump || this.hyperdriveFx !== 'none' || isTutorialGuided(this.save)) return;
        let nearest, distance = SIGNAL_RANGE;
        const position = player.position;
        this.signalSitesHeard ??= new Set();
        for (const site of sites) {
            if (this.signalSitesHeard.has(site.id) || !unresolvedSignal(this.save, site)) continue;
            const range = Math.sqrt(tupleDistanceSq(position, site.position));
            if (range <= distance) { nearest = site; distance = range; }
        }
        if (!nearest) return;
        const radar = this.playerStats().radarRange;
        for (const ship of this.ships) {
            if (ship.hostile && ship.hull > 0 && !ship.surrendered && !ship.jumpPursuit
                && tupleDistanceSq(position, ship.position) <= radar * radar) return;
        }
        this.signalCueAt = world.time + 20;
        this.signalSitesHeard.add(nearest.id);
        const line = t('UNIDENTIFIED SIGNAL · {distance} km', {distance:Math.round(distance)});
        this.ui.pushSensor(line, 'info', undefined, t('SIGNAL DETECTED'));
        this.setMonitorStatus(line, 5500, 'signal');
        this.audio.play('signal-ping');
    }
    updateSimulation(dt, actions) {
        if (this.sectionJobs?.length) advanceCapitalSections(this);
        // The combat roadmap builds in slices, also during an Arena countdown.
        if (this.fieldRoadmap && !this.fieldRoadmap.ready) {
            // Staging finishes on a fixed tick. During combat a slower device
            // can yield before completing its sixteen batches.
            const staging=this.arena?.run && this.save.arenaRun.countdown>0;
            advanceFieldRoadmap(this, staging ? Infinity : 4, staging ? 10 : 16);
        }
        if(this.arena?.run&&this.save.arenaRun.phase!=='combat')return;
        if (this.arena?.run && this.save.arenaRun.countdown > 0) {
            this.tickArenaRun(dt);
            if (this.save.arenaRun.countdown === 0) this.finishDeployment();
            return;
        }
        if (this.deploymentRemaining > 0) {
            const previous = this.deploymentRemaining;
            this.deploymentRemaining = Math.max(0, previous - dt);
            if (this.deploymentRemaining < 1e-8) {
                this.deploymentRemaining = 0;
            }
            this.advanceDeployment(previous, this.deploymentRemaining);
            if (!this.deploymentRemaining) this.finishDeployment();
            return;
        }
        // Headless drivers (probes, tests) may pass sparse action objects:
        // default the numeric axes in place so a missing field can't NaN the
        // throttle and freeze the ship. The frame path always supplies all of
        // these; in-place defaulting allocates nothing. (Ported from the
        // parallel 0.7.7a branch, agent B.)
        if (actions.throttleDelta === undefined)
            actions.throttleDelta = 0;
        if (actions.pitch === undefined)
            actions.pitch = 0;
        if (actions.yaw === undefined)
            actions.yaw = 0;
        if (actions.roll === undefined)
            actions.roll = 0;
        this.snapshotInterpolationState(dt);
        this.renderer.updateWorld(dt);
        if(this.activeInstanceId===CRUCIBLE)tickMine(this,dt,npcFlightVariant,npcShipScaleForVariant);
        if (this.activeInstanceId === DRYDOCK && this.drydock) advanceDock(this,dt);
        advanceCover(this,dt,MAX_FIELD_OBSTACLE_RADIUS);
        this.save.world.time += dt;
        if(this.save.player.systemId==='sidereal')advanceVeil(this,dt);
        if(this.activeInstanceId==='thunderhead-deck')stepWeather(this,dt);
        this.updatePassageSignals();
        this.updateHyperdriveDroneRecovery(dt);
        if (tickEconomy(this.save.world, dt) && !this.arena && !isTutorialGuided(this.save))
            settleUnloadedMarchFreight(this);
        refreshMissionOffers(this.save);
        this.gunCooldown -= dt;
        this.playerShieldDelay -= dt;
        this.collisionMessageCooldown -= dt;
        this.npcCollisionCooldown -= dt;
        this.hintCooldown -= dt;
        this.scanCooldown -= dt;
        this.utilitySoundCooldown -= dt;
        if (this.arena?.observer) {
            if (!this.observerStarted)
                return;
            this.updateShips(dt);
            this.resolveShipContacts();
            updateNpcDrones(this,dt);
            this.updateProjectiles(dt);
            this.updatePickups(dt);
            this.cleanupEntities();
            this.updateObserverBattleState();
            return;
        }
        if (this.galaxyJump) {
            this.clearStationLandingGuidance();
            this.departureClearance = undefined;
            this.updatePdcDrones(dt);
            if (this.save.world.time >= this.galaxyJump.completeAt)
                this.finishGalaxyJump(this.galaxyJump);
            return;
        }
        if (this.deathTimer > 0) {
            this.clearStationLandingGuidance();
            this.departureClearance = undefined;
            this.playerDocking = undefined;
            this.deathTimer -= dt;
            this.updateDeathDrift(dt);
            this.updatePdcDrones(dt);
            if (this.deathTimer <= 0)
                this.recoverPlayer();
            return;
        }
        // Drafting is a race-only assist and must be sampled from the previous
        // racer positions before the player's movement for this step. It feeds
        // updatePlayer's acceleration/speed/burn-energy terms without changing the
        // ship-class stats returned by playerStats().
        this.updateRaceSlipstreamState(dt);
        if (this.pendingDroneDeparture) {
            this.save.player.throttle = 0;
            actions = { ...actions, throttleSet: 0, throttleDelta: 0, afterburner: false };
        }
        updateLocalPursuit(this);
        if (this.playerDocking) {
            stepPlayerDocking(this,dt);
            this.updateShips(dt);
            this.updatePdcDrones(dt);
            this.updateProjectiles(dt);
            this.cleanupEntities();
            return;
        }
        // Refresh the nearest station berth before movement/collision. The
        // beacon-range approach corridor must be active on the same step that
        // the ship reaches the station hull, not one step after the collision.
        this.updateStationLandingGuidance();
        this.updatePlayer(dt, actions);
        this.updatePlayerRackLocks(dt);
        this.updateTutorialSurveyProgress();
        this.updateTutorialFlightChecks(dt, actions);
        this.updatePlayerSignature(dt);
        this.autoScanTarget();
        this.maintainTargetLock();
        this.autoDockCheck();
        this.updateActiveInstance();
        this.updateAssetWarmup();
        if(this.activeInstanceId===WARDLINE_FIELD)tickMinefield(this);
        this.updateBountySpawns();
        if(!this.arena && this.save.world.time >= (this.memoryCheckAt??0))tickMemory(this);
        if (this.save.activeMissions.some(m => m.kind === 'patrol')) {
            for (const message of completeSiteWork(this.save,'patrol')) this.ui.showToast(message,'success', undefined, t('PATROL COMPLETE'));
        }
        this.updateExploration();
        this.updateDistress();
        // The debris escort needs 60 Hz for the trail and the corridor tube;
        // the 2 Hz distress tick still owns the event lifecycle.
        this.updateDistressEscort(dt);
        this.updateDynamicEncounters();
        this.updateRace(dt);
        this.updateShips(dt);
        // Ship-to-ship contacts resolve last, once every hull has settled its
        // position for the frame against the environment.
        this.resolveShipContacts();
        this.updatePlayerWeapons(dt, actions);
        this.updatePdcDrones(dt);
        updateNpcDrones(this,dt);
        this.updateProjectiles(dt);
        this.updatePickups(dt);
        this.updateBoarding(dt);
        this.updateMiningDrones(dt);
        this.updateDroneDeparture();
        this.updateDiscovery();
        this.updateRegeneration(dt);
        this.cleanupEntities();
        if(this.arena?.run)this.tickArenaRun(dt);
        if(this.arena&&!this.arena.observer)updateArenaSweep(this,dt);
        if (this.save.world.time - this.lastMissionCheck > 0.8) {
            this.lastMissionCheck = this.save.world.time;
            failExpiredMissions(this.save).forEach((message) => this.ui.pushEvent(message, 'danger', 4800, t('CONTRACT EXPIRED')));
        }
        if (this.save.world.time - this.lastAutosaveAt > 12) {
            this.lastAutosaveAt = this.save.world.time;
            this.persistSave();
        }
    }
    handleActions(actions) {
        if (this.playerDocking || this.deploymentActive() || (this.arena?.run && this.save.arenaRun?.countdown > 0)) return;
        if(this.save.player.raceReturn){actions.missile=actions.utility=actions.miningDrones=actions.autopilot=actions.jettison=actions.weaponSelect=actions.weaponCycle=actions.launcherCycle=false;}
        // Absolute slider input is an edge: apply even on a zero-step frame.
        if (actions.throttleSet !== undefined) {
            this.save.player.throttle = clamp(actions.throttleSet, 0, 1);
            actions.throttleSet = undefined;
        }
        // InputManager consumes keyboard/touch/gamepad edges, including key
        // repeat. The latch also protects sparse drivers passing a held true.
        const missileEdge = Boolean(actions.missile) && !this.miningMissileHeld;
        this.miningMissileHeld = Boolean(actions.missile);
        if (actions.transponder)
            this.toggleTransponder();
        if (actions.navNext) {
            const navIds = this.currentNavLocationIds();
            const index = navIds.indexOf(this.save.player.navTargetId);
            this.setNav(navIds[(index + 1) % navIds.length]);
        }
        if (actions.targetNearestHostile)
            this.targetNearestHostile();
        else if (actions.targetNext)
            this.cycleTarget();
        if(actions.capitalSubtarget)this.cycleCapitalSubtarget();
        if (actions.scan)
            this.scanTarget();
        if (actions.jettison)
            this.jettisonCargo(this.activeMugCargoCommodity() ?? 'gold');
        if (actions.autopilot)
            this.toggleHyperdrive(actions);
        if (actions.weaponSelect)
            this.switchWeapon(actions.weaponSelect);
        if (actions.weaponCycle)
            this.cycleWeapon();
        if (actions.launcherCycle)
            this.cycleLauncher();
        // Wing orders: one control for both scenes. The run routes it to its
        // hired veterans, the campaign to the companion on the player's wing.
        if (actions.wingOrder)
            this.wingOrderCommand();
        if (actions.miningDrones) this.toggleMiningDrones();
        if (actions.missile) {
            const target = this.getTargetRef(false);
            const asteroid = target?.kind === 'asteroid'
                || this.asteroids?.some(node => node.id === this.save.player.currentTargetId);
            const ship = target?.kind === 'ship' ? this.ships.find((entry) => entry.id === target.id) : undefined;
            if (target?.kind !== 'ship' && (asteroid || this.save.player.mode === 'mining')) {
                if (missileEdge) this.toggleMiningDrones();
            }
            // No warhead on a prize: a locked, boardable surrender is taken by
            // flying close (guns can still finish it on purpose).
            else if (this.boardable(ship)) {
                if (missileEdge) this.setMonitorStatus(t('PRIZE · CLOSE IN TO BOARD'));
            }
            else if (!((this.save.player.mode === 'mining' && target?.kind === 'asteroid') || (this.save.player.mode === 'salvage' && target?.kind === 'wreck')))
                this.fireMissile();
        }
    }
    // Sample a narrow slipstream behind a visible race rival. The sample uses
    // the rival positions from the previous simulation state (this method runs
    // before updatePlayer), then exposes only scalar strength to the flight
    // controller. No allocations occur while a draft is being maintained.
    updateRaceSlipstreamState(dt) {
        const race = this.activeRace;
        const previousStrength = this.raceDraftStrength ?? 0;
        this.raceDraftStrength = 0;
        this.raceDraftBurnMultiplier = 1;
        if (!race || race.state !== 'running') {
            const draft = race?.draft;
            if (draft?.active) {
                draft.active = false;
                draft.strength = 0;
                draft.sourceId = undefined;
                draft.savePercent = 0;
                draft.lastStrength = 0;
            }
            return;
        }
        const draft = race.draft ?? race.slipstream ?? (race.draft = {
            active: false,
            sourceId: undefined,
            sourceName: undefined,
            strength: 0,
            savePercent: 0,
            lastStrength: 0,
            audioCooldownUntil: 0,
        });
        race.draft = draft;
        race.slipstream = draft;
        const player = this.save.player;
        const source=race.draftSource??={};
        const strength=raceDraft(player,race.racers??[],source);
        const sourceId=source.sourceId,sourceName=source.sourceName;
        const active = strength >= 0.08;
        const wasActive = Boolean(draft.active);
        const sourceChanged = active && sourceId !== draft.sourceId;
        draft.active = active;
        draft.sourceId = active ? sourceId : undefined;
        draft.sourceName = active ? sourceName : undefined;
        draft.strength = active ? strength : 0;
        // A perfect wake saves 38% (inside the requested 35–40% band); a weak
        // edge wake scales up smoothly instead of granting the full benefit.
        // The multiplier is consumed only by the afterburner's energy draw.
        draft.savePercent = active ? Math.round(38 * strength) : 0;
        this.raceDraftStrength = active ? strength : 0;
        this.raceDraftBurnMultiplier = active ? 1 - 0.38 * strength : 1;
        const now = this.save.world.time;
        if (active && (!wasActive || sourceChanged || strength - (draft.lastStrength ?? previousStrength) >= 0.28)) {
            if (now >= (draft.audioCooldownUntil ?? 0)) {
                this.audio.play('slipstream', clamp(strength, 0.35, 1));
                draft.audioCooldownUntil = now + 1.2;
            }
            if (!wasActive || sourceChanged) {
                this.haptics?.pulse(35, 0.06, 0.2, 0, 18);
            }
        }
        else if (!active && wasActive) {
            this.haptics?.pulse(45, 0.03, 0.16, 0, [10, 12, 10]);
        }
        draft.lastStrength = active ? strength : 0;
    }
    // Return the authored gathering point. The fallback keeps old saved races
    // readable while the fixed course definitions are upgraded; it never
    // mutates a generated gate or course.
    raceGathering(course) {
        if (course?.gathering?.position)
            return course.gathering;
        const fallback = this.tmpRaceGathering;
        const gate = course?.gates?.[0];
        const zone = LOCATIONS[course?.zone];
        if (!gate?.position)
            return fallback;
        fallback.id = `${course.id}-start`;
        fallback.position[0] = gate.position[0];
        fallback.position[1] = gate.position[1];
        fallback.position[2] = gate.position[2];
        const center = zone?.position ?? [0, 0, 0];
        const dx = gate.position[0] - center[0];
        const dy = gate.position[1] - center[1];
        const dz = gate.position[2] - center[2];
        const length = Math.hypot(dx, dy, dz) || 1;
        fallback.direction[0] = dx / length;
        fallback.direction[1] = dy / length;
        fallback.direction[2] = dz / length;
        fallback.radius = gate.radius ?? course.gateRadius ?? 1;
        fallback.arrivalRadius = fallback.radius * 2.2;
        return fallback;
    }
    raceGatheringPosition(course, out = this.tmpRaceGoalVector) {
        const position = this.raceGathering(course).position;
        if (position?.isVector3)
            return out.copy(position);
        return out.set(position?.[0] ?? 0, position?.[1] ?? 0, position?.[2] ?? 0);
    }
    raceGatheringDirection(course, out = this.tmpRaceSteer) {
        const gathering = this.raceGathering(course);
        const direction = gathering.direction;
        if (direction?.isVector3)
            return out.copy(direction).normalize();
        out.set(direction?.[0] ?? 0, direction?.[1] ?? 0, direction?.[2] ?? 1);
        if (out.lengthSq() < 1e-6)
            out.set(0, 0, 1);
        return out.normalize();
    }
    createRaceState(course, racers, deadline, hullId=this.save.player.raceHullChoice) {
        const draft = {
            active: false,
            sourceId: undefined,
            sourceName: undefined,
            strength: 0,
            savePercent: 0,
            lastStrength: 0,
            audioCooldownUntil: 0,
        };
        return {
            state: 'travel',
            course,
            // Keep this exact array in both places: renderer/radar consume
            // this.ships while lifecycle/ranking consume activeRace.racers.
            racers,
            startedAt: 0,
            playerStartTime: undefined,
            playerRank: 4,
            lastCountdown: 99,
            deadline,
            hullId:raceHull(hullId).id,
            drive:createRaceDrive(),
            boostCollected:new Set(),
            playerSplits: [],
            centerBoostRewarded: new Set(),
            shortcut: undefined,
            draft,
            slipstream: draft,
            finishResult: undefined,
            cleanupAt: 0,
        };
    }
    raceGridSlot(gathering, out = this.tmpRaceGoalVector) {
        const slot = gathering?.playerSlot;
        let value = slot;
        if (Number.isInteger(slot))
            value = gathering.grid?.[slot] ?? gathering.slots?.[slot];
        else if (slot && !Array.isArray(slot) && !slot.isVector3 && slot.position)
            value = slot.position;
        if (!value && gathering?.grid) {
            value = gathering.grid.player ?? gathering.grid[0];
        }
        if (value?.position)
            value = value.position;
        if (value?.isVector3)
            return out.copy(value);
        if (Array.isArray(value) && value.length >= 3) {
            out.set(value[0], value[1], value[2]);
            return out;
        }
        return undefined;
    }
    raceShortcutForIndex(race, index) {
        const shortcuts = race?.course?.shortcuts;
        if (!Array.isArray(shortcuts))
            return undefined;
        for (const shortcut of shortcuts) {
            const entryIndex = shortcut?.entryIndex ?? shortcut?.entryGateIndex ?? shortcut?.atGateIndex;
            if (entryIndex === index && Array.isArray(shortcut.gates) && shortcut.gates.length)
                return shortcut;
        }
        return undefined;
    }
    raceActiveShortcut(race) {
        const active = race?.shortcut;
        if (active?.data?.gates?.length)
            return active;
        return undefined;
    }
    // Renderer-facing shortcut descriptors are only produced at the active
    // branch. Travel never calls this, so the full course remains hidden until
    // the player reaches the gathering and the race starts.
    raceShortcutRenderData(race) {
        const currentIndex = this.save.player.raceGateIndex ?? 0;
        const active = this.raceActiveShortcut(race);
        const shortcut = active?.data ?? this.raceShortcutForIndex(race, currentIndex);
        if (!shortcut)
            return [];
        const exitIndex = shortcut.exitIndex ?? shortcut.exitGateIndex ?? currentIndex + 1;
        return shortcut.gates.map((gate, index) => ({
            ...gate,
            id: gate.id ?? `${race.course.id}-shortcut-${shortcut.entryIndex ?? currentIndex}-${index}`,
            position: gate.position,
            radius: gate.radius ?? shortcut.radius ?? Math.max(4, race.course.gateRadius * 0.42),
            direction: gate.direction,
            atGateIndex: currentIndex,
            exitGateIndex: exitIndex,
            shortcutIndex: index,
            shortcutId: shortcut.id,
        }));
    }
    syncRaceCourse(race) {
        if(race?.state!=='running')this.renderer.syncRaceBoosts?.([]);
        if (!race?.course || race.state === 'finished' || race.state === 'failed') {
            this.renderer.clearRaceGates();
            this.renderer.clearRaceStart?.();
            return;
        }
        if (race.state === 'travel') {
            this.renderer.clearRaceGates();
            this.renderer.syncRaceStart?.(this.raceGathering(race.course), 'travel');
            return;
        }
        this.renderer.clearRaceStart?.();
        const center = race.course.gateCenter?.position ?? LOCATIONS[race.course.zone]?.position ?? [0, 0, 0];
        const shortcut = this.raceActiveShortcut(race);
        const player=this.save.player;
        const nextGate=shortcut?.committed?shortcut.data.gates[shortcut.index]:race.course.gates[player.raceGateIndex??0];
        if(nextGate&&player.currentTargetId?.startsWith(race.course.id))player.currentTargetId=nextGate.id;
        if (shortcut?.committed) {
            // Once committed, the next rings are the remaining branch gates
            // followed by the rejoining course. Never draw a second full line.
            const gates = shortcut.data.gates.slice(shortcut.index).concat(race.course.gates.slice(shortcut.exitIndex));
            this.renderer.syncRaceGates(gates, 0, center);
        }
        else this.renderer.syncRaceGates(race.course.gates, this.save.player.raceGateIndex ?? 0, center);
    }
    raceVectorFromTarget(value, out = this.tmpRaceGoalVector) {
        const x = Number.isFinite(value?.x) ? value.x : value?.[0];
        const y = Number.isFinite(value?.y) ? value.y : value?.[1];
        const z = Number.isFinite(value?.z) ? value.z : value?.[2];
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))
            return out.set(x, y, z);
        return undefined;
    }
    raceCrossedGate(previous, current, gate) {
        if (typeof crossedRaceGate === 'function')
            return crossedRaceGate(previous, current, gate);
        // Legacy fallback for a course without the directional helper. New
        // courses always use crossedRaceGate so a near miss cannot count.
        const dx = current[0] - gate.position[0];
        const dy = current[1] - gate.position[1];
        const dz = current[2] - gate.position[2];
        return Math.hypot(dx, dy, dz) <= (gate.radius ?? 0);
    }
    raceGateClosestDistanceSq(previous, current, gate) {
        const ax = previous[0];
        const ay = previous[1];
        const az = previous[2];
        const dx = current[0] - ax;
        const dy = current[1] - ay;
        const dz = current[2] - az;
        const ox = gate.position[0] - ax;
        const oy = gate.position[1] - ay;
        const oz = gate.position[2] - az;
        const lengthSq = dx * dx + dy * dy + dz * dz;
        const along = lengthSq > 1e-8 ? clamp((ox * dx + oy * dy + oz * dz) / lengthSq, 0, 1) : 1;
        const cx = ax + dx * along - gate.position[0];
        const cy = ay + dy * along - gate.position[1];
        const cz = az + dz * along - gate.position[2];
        return cx * cx + cy * cy + cz * cz;
    }
    raceAwardGate(gate, previous, current, centeredOnly = false) {
        const race = this.activeRace;
        if (!race || !gate)
            return false;
        const radius = gate.radius ?? race.course.gateRadius ?? 1;
        const centerRadius = gate.centerRadius ?? race.course.centerGateRadius ?? radius * 0.34;
        const centered = this.raceGateClosestDistanceSq(previous, current, gate) <= centerRadius * centerRadius;
        if (centeredOnly && !centered)
            return false;
        race.centerBoostRewarded ??= new Set();
        if (centered && !race.centerBoostRewarded.has(gate.id)) {
            // A centred gate refunds that many seconds of afterburner energy.
            const stats = this.playerStats();
            const reward = gate.centerBoostReward ?? race.course.centerBoostReward ?? 2.5;
            this.save.player.energy = Math.min(stats.energyCapacity, (this.save.player.energy ?? 0) + reward * stats.burnEnergy);
            race.centerBoostRewarded.add(gate.id);
        }
        return centered;
    }
    raceAdvanceMainGate(race, previous, current, now) {
        const player = this.save.player;
        const currentIndex = player.raceGateIndex ?? 0;
        const mainGate = race.course.gates[currentIndex];
        if (!mainGate)
            return false;
        // The first tight branch gate is checked before the main checkpoint.
        // If the main gate is crossed first, the safe route wins and the branch
        // is no longer available for this segment.
        const candidate = this.raceShortcutForIndex(race, currentIndex);
        if (candidate && !race.shortcut) {
            const tightGate = candidate.gates[0];
            if (this.raceCrossedGate(previous, current, tightGate)) {
                this.raceAwardGate(tightGate, previous, current);
                race.shortcut = {
                    data: candidate,
                    id: candidate.id,
                    index: 1,
                    committed: true,
                    entryIndex: candidate.entryIndex ?? currentIndex,
                    exitIndex: candidate.exitIndex ?? candidate.exitGateIndex ?? currentIndex + 1,
                };
                if (candidate.gates.length <= 1)
                    this.raceCompleteShortcut(race, now);
                else
                    this.syncRaceCourse(race);
                return true;
            }
        }
        if (!this.raceCrossedGate(previous, current, mainGate))
            return false;
        const centered = this.raceAwardGate(mainGate, previous, current);
        player.raceGateIndex = currentIndex + 1;
        race.playerSplits ??= [];
        race.playerSplits[currentIndex] = Math.max(0, now - (race.playerStartTime ?? now));
        race.playerSplitDelta = this.raceSplitDelta(race, currentIndex);
        race.splitAt = now;
        this.renderer.pulseRaceGate?.(currentIndex, { centered, finish: mainGate.kind === 'finish' || player.raceGateIndex >= race.course.gates.length });
        if (player.raceGateIndex >= race.course.gates.length) {
            player.raceFinishTime = now;
            this.finishRace();
            return true;
        }
        this.syncRaceCourse(race);
        return true;
    }
    raceCompleteShortcut(race, now) {
        const shortcut = race.shortcut;
        if (!shortcut)
            return;
        const exitIndex = Number.isFinite(shortcut.exitIndex) ? shortcut.exitIndex : (this.save.player.raceGateIndex ?? 0) + 1;
        // The branch's final ring rejoins at the authored exit index. This is
        // the same next-gate semantics used by rival progression.
        this.save.player.raceGateIndex = Math.max(this.save.player.raceGateIndex ?? 0, exitIndex);
        race.shortcut = undefined;
        race.playerSplits ??= [];
        if (this.save.player.raceGateIndex > 0)
            race.playerSplits[this.save.player.raceGateIndex - 1] = Math.max(0, now - (race.playerStartTime ?? now));
        race.playerSplitDelta = this.raceSplitDelta(race, this.save.player.raceGateIndex - 1);
        race.splitAt = now;
        if (this.save.player.raceGateIndex >= race.course.gates.length) {
            this.save.player.raceFinishTime = now;
            this.finishRace();
            return;
        }
        this.syncRaceCourse(race);
    }
    raceAdvanceShortcut(race, previous, current, now) {
        const shortcut = race.shortcut;
        if (!shortcut?.committed)
            return false;
        const gate = shortcut.data.gates[shortcut.index];
        if (!gate)
            return false;
        if (!this.raceCrossedGate(previous, current, gate))
            return false;
        const centered = this.raceAwardGate(gate, previous, current);
        shortcut.index += 1;
        this.renderer.pulseRaceGate?.(this.save.player.raceGateIndex ?? 0, { centered });
        if (shortcut.index >= shortcut.data.gates.length)
            this.raceCompleteShortcut(race, now);
        else
            this.syncRaceCourse(race);
        return true;
    }
    // Race lifecycle: 'travel' (fly to the gathering) → 'countdown' (grid
    // hold) → 'running' (directional gate crossings + live rank) → terminal.
    // Racers use their own close-racing contact solver; normal combat and
    // traffic separation do not overwrite their racing impulses.
    updateRace(dt) {
        const race = this.activeRace;
        if (!race)
            return;
        const player = this.save.player;
        const now = this.save.world.time;
        if (race.state === 'finished') {
            if (now >= (race.cleanupAt ?? Infinity))
                this.endRaceField();
            return;
        }
        if (race.state === 'failed')
            return;
        if (race.state === 'travel') {
            if (now > race.deadline) {
                this.failRace(t('RACE ENTRY EXPIRED · ENTRY FORFEIT'));
                return;
            }
            if (this.activeInstanceId !== race.course.zone)
                return;
            const gathering = this.raceGathering(race.course);
            const position = this.raceGatheringPosition(race.course);
            const arrivalRadius = gathering.arrivalRadius ?? Math.max(1, gathering.radius ?? race.course.gateRadius ?? 1) * 2.2;
            const dx = player.position[0] - position.x;
            const dy = player.position[1] - position.y;
            const dz = player.position[2] - position.z;
            if (dx * dx + dy * dy + dz * dz > arrivalRadius * arrivalRadius)
                return;
            this.startRaceAt(race.course);
            return;
        }
        // Leaving the zone mid-race kills the entry — the fee is the house's.
        if (this.activeInstanceId !== race.course.zone) {
            this.failRace(t('RACE ABANDONED · ENTRY FORFEIT'));
            return;
        }
        if (now < race.startedAt) {
            player.velocity[0] = 0;
            player.velocity[1] = 0;
            player.velocity[2] = 0;
            const remaining = Math.ceil(race.startedAt - now);
            if (remaining !== race.lastCountdown && remaining <= 3) {
                race.lastCountdown = remaining;
                this.audio.play('countdown', 0.8);
            }
            return;
        }
        if (race.state === 'countdown') {
            race.state = 'running';
            race.playerStartTime = now;
            player.prevPosition?.set?.(player.position);
            this.syncRaceCourse(race);
            this.audio.play('raceGo', 1);
        }
        const previous = player.prevPosition ?? player.position;
        // Rivals keep authored race fits and shared boost resources. No
        // catch-up multiplier or player-class scaling changes their pace.
        for (const racer of race.racers ?? []) {
            if (!racer || racer.hull <= 0 || racer.raceFinished)
                continue;
            const resources=racer.raceResources;
            if(resources){
                racer.shieldDelay=Math.max(0,(racer.shieldDelay??0)-dt);
                racer.energy=Math.min(resources.energyCapacity,(racer.energy??resources.energyCapacity)+resources.reactorOutput*dt);
                if(racer.shieldDelay===0){const restored=Math.min(racer.maxShield-racer.shield,resources.shieldRegen*dt,racer.energy/SHIELD_ENERGY_PER_POINT);racer.shield+=restored;racer.energy-=restored*SHIELD_ENERGY_PER_POINT;}
            }
            planRaceTactics(racer,race.course,race.racers,player,dt,now);
            this.tmpRaceGoal.x = NaN;
            this.tmpRaceGoal.y = NaN;
            this.tmpRaceGoal.z = NaN;
            this.tmpRaceGoal[0] = NaN;
            this.tmpRaceGoal[1] = NaN;
            this.tmpRaceGoal[2] = NaN;
            const returned = typeof raceRacerTarget === 'function' ? raceRacerTarget(racer, race.course, this.tmpRaceGoal) : undefined;
            const goal = this.raceVectorFromTarget(returned ?? this.tmpRaceGoal);
            const fallback = goal ?? this.raceVectorFromTarget(race.course.gates[racer.raceGateIndex ?? 0]?.position);
            if (!fallback)
                continue;
            const brake = steerRacePilot(this, racer, fallback, dt, this.tmpRaceSteer);
            updateRaceRacer(racer, race.course, dt, now, { direction: this.tmpRaceSteer, brake, peers:race.racers, player, deferGates:true });
        }
        this.resolveRaceShipContacts(race,dt);
        for(const racer of race.racers)if(racer.hull>0&&!racer.raceFinished)this.resolveNpcCollisions(racer);
        if(player.hull<=0){this.failRace(t('SHIP LOST · RACE ENDED'));return;}
        for(const racer of race.racers)advanceRaceRacerGates(racer,race.course,racer.racePreviousPosition??racer.position,racer.position,now);
        if(this.raceActiveShortcut(race))this.raceAdvanceShortcut(race,previous,player.position,now);
        else this.raceAdvanceMainGate(race,previous,player.position,now);
        if(race.state!=='running')return;
        race.boostCollected??=new Set();
        for(const pickup of race.course.boostPickups??[]){
            if(!race.boostCollected.has(pickup.index)&&sweptBoostHit(previous,player.position,pickup.position)){
                race.boostCollected.add(pickup.index);collectRaceStabilizer(race.drive??=createRaceDrive());
            }
        }
        this.renderer.syncRaceBoosts?.(race.course.boostPickups,race.boostCollected,player.raceGateIndex??0,race.course);
        race.playerRank = this.racePlayerRank();
    }
    resolveRaceShipContacts(race,dt) {
        const player=this.save.player,now=this.save.world.time;
        if(!race.contacts){
            const bodies=[raceBody(player,playerShipVariant(player.shipId),this.playerHullScale(),true)];
            for(const racer of race.racers)bodies.push(raceBody(racer,npcFlightVariant(racer),npcShipScaleForVariant(npcFlightVariant(racer))));
            race.contacts=createRaceContacts(bodies);
            race.contacts.onImpact=(a,b,damage,closing,point)=>{
                if(damage>0){
                    if(a.player)this.damagePlayer(damage,b.ship.name,false,{},undefined,undefined,b.ship.id);
                    else this.damageShip(a.ship,damage,'environment');
                    if(b.player)this.damagePlayer(damage,a.ship.name,false,{},undefined,undefined,a.ship.id);
                    else this.damageShip(b.ship,damage,'environment');
                }
                this.renderer.spawnImpact?.(point,0xffc36a,closing>30);
                if(a.player||b.player){
                    this.audio.play('impact',clamp(closing/35,.3,1));
                    if(player.angularVelocity)player.angularVelocity[2]+=clamp((a.player?1:-1)*closing*.006,-.24,.24);
                }
            };
        }
        race.contacts.playerDrive=race.drive;
        if(resolveRaceContacts(race.contacts,dt,now,race.contacts.onImpact)){
            // A shoulder push must not embed a hull in nearby wreck plating.
            for(const body of race.contacts.bodies)if(body.ship.raceTouchedAt===now&&body.ship.hull>0){
                if(body.player){
                    this.raceContactPosition??=new THREE.Vector3();this.raceContactVelocity??=new THREE.Vector3();
                    this.raceContactPosition.fromArray(player.position);this.raceContactVelocity.fromArray(player.velocity);
                    this.resolvePlayerCollisions(this.raceContactPosition,this.raceContactVelocity);
                    tupleInto(player.position,this.raceContactPosition);tupleInto(player.velocity,this.raceContactVelocity);
                }else this.resolveNpcCollisions(body.ship);
            }
        }
    }
    raceProgressForShip(ship, race) {
        if (ship.raceFinished)
            return race.course.racingLine ? race.course.routeLength+1 : race.course.gates.length + 2;
        if(race.course.racingLine)return raceDistance(ship,race.course);
        let progress = ship.raceGateIndex ?? 0;
        const shortcut = ship === this.save.player ? race.shortcut : ship.raceShortcut;
        if (shortcut?.committed) {
            const count = shortcut.data?.gates?.length ?? 1;
            progress += (shortcut.index ?? 0) / Math.max(1, count + 1);
        }
        const gate = race.course.gates[ship.raceGateIndex ?? 0];
        if (gate) {
            const dx = ship.position[0] - gate.position[0];
            const dy = ship.position[1] - gate.position[1];
            const dz = ship.position[2] - gate.position[2];
            progress += 1e-4 / Math.max(1, Math.hypot(dx, dy, dz));
        }
        return progress;
    }
    // Live rank read: finished pilots that beat the player's finish time, or
    // unfinished pilots further along the authored route than the player.
    racePlayerRank() {
        const race = this.activeRace;
        if (!race)
            return 4;
        const player = this.save.player;
        const playerProgress = this.raceProgressForShip(player, race);
        let aheadCount = 0;
        for (const racer of race.racers ?? [])
            if (this.raceProgressForShip(racer, race) > playerProgress)
                aheadCount += 1;
        return aheadCount + 1;
    }
    finishRace() {
        const race = this.activeRace;
        if (!race || race.state === 'finished')
            return;
        // Anyone already across the line beat the player; everyone else is behind.
        const rank = this.racePlayerRank();
        const payout = racePayout(race.course, rank);
        this.save.player.credits += payout;
        recordSortieCredit(this.save, payout, 'races');
        const finishTime = this.save.world.time - (race.playerStartTime ?? this.save.world.time);
        const previous = normalizeRaceRecord(this.save.world.raceRecords[race.course.id]);
        const result = recordRaceResult(previous, {
            rank,
            time: finishTime,
            splits: race.playerSplits ?? [],
            at: this.save.world.time,
        }) ?? { ...previous, rank, time: finishTime, at: this.save.world.time };
        const quest = getQuest(this.save, RACE_QUEST_ID);
        if (quest) {
            quest.stepId = 'complete';
            quest.flags ??= {};
            quest.flags.finishTime = finishTime;
            quest.flags.rank = rank;
            quest.flags.splits = race.playerSplits ?? [];
            quest.completedAt = this.save.world.time;
        }
        race.state = 'finished';
        this.renderer.syncRaceBoosts?.([]);
        race.finishResult = {
            rank,
            rankLabel: raceRankLabel(rank),
            time: finishTime,
            payout,
            splits: race.playerSplits ?? [],
            splitDelta: race.playerSplitDelta,
            personalBest: !Number.isFinite(previous?.bestTime) || finishTime < previous.bestTime,
        };
        // Leave the finish gate, frozen field, and cockpit result visible long
        // enough to read before the racers jump out and the course clears.
        race.cleanupAt = this.save.world.time + 5;
        this.save.world.raceRecords[race.course.id] = { ...result, active: false, failed: false };
        this.save.world.raceOffersDirty = true;
        this.renderer.pulseRaceGate?.(Math.max(0, race.course.gates.length - 1), { centered: true, finish: true });
        this.ui.pushEvent(t('{course} FINISHED · {rank} · {amount}', { course: race.course.title.toUpperCase(), rank: raceRankLabel(rank), amount: `${payout >= 0 ? '+' : ''}${formatCredits(payout)}` }), payout >= 0 ? 'success' : 'danger', 8000, t('RACE FINISHED'));
        this.audio.play(payout >= 0 ? 'reward' : 'warning', 1);
        this.persistSave();
    }
    failRace(message) {
        const race = this.activeRace;
        if (!race || race.state === 'finished' || race.state === 'failed')
            return;
        race.state = 'failed';
        this.endRaceField();
        // The board clears the live entry and the quest record closes, so a
        // reload can't resurrect a forfeit ticket (see restoreActiveRace).
        const record = this.save.world.raceRecords[race.course.id];
        if (record?.active) {
            this.save.world.raceRecords[race.course.id] = recordRaceResult(record, { failed: true, at: this.save.world.time });
            this.save.world.raceOffersDirty = true;
        }
        const quest = getQuest(this.save, RACE_QUEST_ID);
        if (quest && quest.completedAt === undefined && quest.stepId !== 'complete')
            quest.completedAt = this.save.world.time;
        this.ui.pushEvent(message, 'danger', 6000, t('RACE FORFEITED'));
        this.audio.play('warning', 1.0);
        this.persistSave();
    }
    // Despawn racers with warp streaks and drop the gate markers.
    endRaceField() {
        const race = this.activeRace;
        if(returnRaceHull(this.save.player)){
            this._raceStats=undefined;this._statsDirty=true;this.deathTimer=0;
            this.ui.setCockpitShip?.(this.save.player.shipId);this.resetPlayerInterpolation(true);
        }
        const gatheringId = race?.course ? this.raceGathering(race.course).id : undefined;
        this.renderer.clearRaceGates();
        this.renderer.clearRaceStart?.();
        this.renderer.syncRaceBoosts?.([]);
        if (race?.racers?.length) {
            for (const racer of race.racers) {
                this.renderer.spawnHyperdriveStreak?.(racer.position, racer.velocity, paletteForFaction(racer.faction, false).engine, racer.id);
            }
        }
        this.ships = this.ships.filter((ship) => !ship.race);
        this.activeRace = null;
        // A gate lock must not outlive the entry (raceGateTarget now resolves
        // to undefined, but clear explicitly so the monitor drops immediately).
        if (this.save.player.currentTargetId && (this.save.player.currentTargetId.includes('-gate-') || this.save.player.currentTargetId.includes('-shortcut-') || this.save.player.currentTargetId === gatheringId || this.save.player.currentTargetId === `${race?.course?.id}-start`))
            this.clearTarget();
        delete this.save.player.raceGateIndex;
        delete this.save.player.raceFinishTime;
        delete this.save.player.raceContactUntil;delete this.save.player.raceTouchedAt;delete this.save.player.raceRecoverUntil;delete this.save.player.raceEscapeSign;
        this.raceDraftStrength = 0;
        this.raceDraftBurnMultiplier = 1;
    }
    // A paid-but-unraced entry survives a reload: rebuild the travel leg from
    // the persisted quest flags. Mid-race reloads downgrade to travel — grid,
    // racers and gate markers rebuild when the pilot re-reaches Gate 1.
    restoreActiveRace() {
        const quest = getQuest(this.save, RACE_QUEST_ID);
        const flags = quest?.flags ?? {};
        if (!quest || quest.completedAt !== undefined || !flags.paid || quest.stepId !== 'travel')
            return;
        const course = generateRaceCourse(flags.courseId, this.save.world.seed);
        if (!course)
            return;
        const hullId=raceHull(flags.hullId??this.save.player.raceHullChoice).id;
        const racers = createRaceRacers(course, this.save.world.seed, this.save.world.time, hullId);
        const staged = stageRaceRacers(racers, course);
        const liveRacers = Array.isArray(staged) && staged.length === 3 ? staged : racers;
        this.ships = this.ships.filter((ship) => !ship.race);
        this.ships.push(...liveRacers);
        this.activeRace = this.createRaceState(course, liveRacers, flags.deadline ?? (this.save.world.time + course.deadlineSeconds),hullId);
        delete this.save.player.raceGateIndex;
        delete this.save.player.raceFinishTime;
        if (this.save.player.currentTargetId && (this.save.player.currentTargetId.includes?.('-gate-') || this.save.player.currentTargetId.includes?.('-shortcut-')))
            this.clearTarget();
        // Restore exactly the travel presentation: one gathering marker, no
        // course gates. The racers are already ordinary visible/radar ships at
        // their authored grid positions.
        this.renderer.clearRaceGates();
        this.renderer.syncRaceStart?.(this.raceGathering(course), 'travel');
        this.save.player.currentTargetId = this.raceGathering(course).id;
        // Keep the board consistent: an open ticket always reads as live so
        // the offer stays hidden until this entry resolves. Preserve any
        // earlier results on the same course (best rank/time history).
        const existingRecord = this.save.world.raceRecords[course.id];
        if (!existingRecord?.active) {
            this.save.world.raceRecords[course.id] = { ...normalizeRaceRecord(existingRecord), active: true };
            this.save.world.raceOffersDirty = true;
        }
    }
    // Cockpit weapon readout: mounted gun name plus its ammo pool (or heat
    // state for the energy/heat weapons) for the own-ship monitor line.
    weaponHud() {
        // Reconcile a staged/loaded group before inspecting it. This makes a
        // selected empty A/B group follow its non-empty counterpart, while an
        // actually empty loadout remains an explicit no-weapon state.
        this.syncWeaponProjection();
        const loadout = this.save.player.outfitting?.loadouts?.[this.save.player.shipId];
        const spec = HULL_HARDPOINTS[this.save.player.shipId];
        let groupCount = 0;
        if (loadout && spec) {
            const active = this.activeFireGroup();
            let mounted = false;
            for (const [index, mount] of spec.guns.entries()) {
                if (active !== 'ALL' && (loadout.fireGroups?.assignments?.[mount.id] ?? 'A') !== active)
                    continue;
                if (weaponIdForOutfit(loadout.guns?.[index])) {
                    mounted = true;
                    groupCount += 1;
                }
            }
            if (!mounted)
                return undefined;
        }
        const weapon = this.currentWeapon();
        if (!weapon)
            return undefined;
        const ammoId = weapon.ammoId;
        const stock = ammoId ? Math.max(0, Math.floor(this.save.player.ammo?.[ammoId] ?? 0)) : null;
        return {
            // The outfitter keeps the full product name. The small cockpit
            // monitor uses the short instrument label so group + gun + ammo
            // remain identifiable without 7px type or opaque truncation.
            name: t(weapon.hudNameKey ?? weapon.nameKey),
            fullName: t(weapon.nameKey),
            slot: weapon.slot,
            venting: false,
            recharging: this.save.player.energy < weapon.energyCost,
            heatPercent: undefined,
            ammo: stock === null ? undefined : { current: stock, capacity: ammoCapacity(ammoId) },
            group: this.activeFireGroup(),
            // A/B groups can deliberately mix guns. The first mounted weapon
            // remains the compact readout identity, while this count lets the
            // cockpit/pause renderer disclose that a volley has more mounts.
            mountCount: loadout && spec ? groupCount : 1,
        };
    }
    // Resolve only the contacts that are currently part of the race phase. In
    // travel that is one gathering marker; course and shortcut contacts become
    // targetable only after the grid is reached.
    raceGateById(id) {
        const race = this.activeRace;
        const course = race?.course;
        if (!race || !course)
            return undefined;
        const gathering = this.raceGathering(course);
        const gatheringId = gathering.id ?? `${course.id}-start`;
        if (race.state === 'travel') {
            if (id === course.id || id === gatheringId || id === `${course.id}-start`)
                return { course, gate: gathering, index: 0, gathering: true };
            return undefined;
        }
        const gate = course.gates.find((entry) => entry.id === id);
        if (gate)
            return { course, gate, index: gate.index };
        const shortcut = this.raceActiveShortcut(race)?.data ?? this.raceShortcutForIndex(race, this.save.player.raceGateIndex ?? 0);
        if (shortcut?.gates) {
            const shortcutIndex = shortcut.gates.findIndex((entry) => entry.id === id);
            if (shortcutIndex >= 0)
                return { course, gate: shortcut.gates[shortcutIndex], index: this.save.player.raceGateIndex ?? shortcut.entryIndex ?? 0, shortcut, shortcutIndex };
        }
        return undefined;
    }
    // Course geometry is authored and deterministic. Older builds nudged gates
    // around live rocks here, which changed the meaningful line from run to run;
    // fixed courses now stay untouched and the route-aware racer steering handles
    // obstacle avoidance instead.
    hardenRaceCourse(course) {
        return course;
    }
    raceGateTarget(id) {
        const found = this.raceGateById(id);
        if (!found)
            return undefined;
        if (found.gathering) {
            return {
                kind: 'gate',
                id,
                position: found.gate.position,
                name: t('RACE START · {course}', { course: found.course.title }),
                gathering: true,
            };
        }
        const shortcut = found.shortcut;
        return {
            kind: 'gate',
            id,
            position: found.gate.position,
            name: shortcut
                ? t('SHORTCUT {n}/{total}', { n: found.shortcutIndex + 1, total: shortcut.gates.length })
                : t('GATE {n}/{total}', { n: found.index + 1, total: found.course.gates.length }),
            shortcut: Boolean(shortcut),
        };
    }
    raceSplitDelta(race, index) {
        if (!race || !Number.isFinite(index) || index < 0)
            return undefined;
        const record = normalizeRaceRecord(this.save.world.raceRecords[race.course.id]);
        const bestSplits = record?.bestSplits ?? record?.splits;
        const current = race.playerSplits?.[index];
        const best = bestSplits?.[index];
        if (!Number.isFinite(current) || !Number.isFinite(best))
            return undefined;
        return current - best;
    }
    // Cockpit race telemetry for the own-ship monitor strip. One small object
    // per HUD tick (~24 Hz) — cheap next to the rest of buildHudModel.
    raceHud() {
        const race = this.activeRace;
        if (!race || race.state === 'failed')
            return undefined;
        const player = this.save.player;
        const course = race.course;
        const record = normalizeRaceRecord(this.save.world.raceRecords[course.id]);
        const personalBest = Number.isFinite(record?.bestTime)
            ? record.bestTime
            : Number.isFinite(record?.time) && !record?.active ? record.time : undefined;
        if (race.state === 'finished') {
            return {
                phase: 'finished',
                title: course.title,
                rank: race.finishResult?.rank,
                rankLabel: race.finishResult?.rankLabel,
                time: race.finishResult?.time,
                payout: race.finishResult?.payout,
                personalBest: Boolean(race.finishResult?.personalBest),
                personalBestTime: personalBest,
                pbTime: personalBest,
                pbRank: record?.bestRank,
                splitDelta: race.finishResult?.splitDelta,
            };
        }
        if (race.state === 'travel') {
            const gathering = this.raceGatheringPosition(course);
            return {
                phase: 'travel',
                title: course.title,
                distance: Math.round(Math.hypot(gathering.x - player.position[0], gathering.y - player.position[1], gathering.z - player.position[2])),
                gathering: true,
            };
        }
        if (race.state === 'countdown') {
            return {
                phase: 'countdown',
                title: course.title,
                seconds: Math.max(1, Math.ceil(race.startedAt - this.save.world.time)),
                personalBest,
                pbTime: personalBest,
                pbRank: record?.bestRank,
                draft: 0,
            };
        }
        let rival,lead=-Infinity;
        for(const other of race.racers){const progress=raceDistance(other,course);if(progress>lead){lead=progress;rival=other;}}
        const playerDistance=raceDistance(player,course),gap=rival?(lead-playerDistance)/Math.max(30,Math.hypot(...rival.velocity),Math.hypot(...player.velocity)):0;
        race.sectorGap??=gap;
        const sector=Math.floor((player.raceGateIndex??0)/Math.max(1,Math.floor(course.gates.length/4)));
        if(sector!==(race.sectorIndex??0)){
            race.sectorDelta=Number.isFinite(race.sectorGap)?gap-race.sectorGap:undefined;
            race.sectorGap=gap;race.sectorIndex=sector;race.sectorAt=this.save.world.time;
        }
        const shortcut = this.raceActiveShortcut(race);
        const availableShortcut = shortcut?.data ?? this.raceShortcutForIndex(race, player.raceGateIndex ?? 0);
        return {
            phase: 'running',
            gap,sectorDelta:race.sectorDelta,
            racingHull:Boolean(player.raceReturn),
            boost:player.raceReturn?(this.afterburning?1:0):course.racingLine?(race.drive?race.drive.charge/RACE_BOOST_SECONDS:1):undefined,
            boostLocked:race.drive?.locked,stabilizerTime:race.drive?.stabilizerTime??0,
            title: course.title,
            gate: Math.min(player.raceGateIndex + 1, course.gates.length),
            gateCount: course.gates.length,
            rankLabel: raceRankLabel(this.racePlayerRank()),
            time: Math.max(0, this.save.world.time - (race.playerStartTime ?? this.save.world.time)),
            personalBest,
            pbTime: personalBest,
            pbRank: record?.bestRank,
            splitDelta: race.playerSplitDelta,
            splitAge: Number.isFinite(race.splitAt) ? Math.max(0, this.save.world.time - race.splitAt) : undefined,
            draft: race.draft?.active ? race.draft.strength : 0,
            draftSavePercent: race.draft?.active ? race.draft.savePercent : 0,
            draftSourceName: race.draft?.active ? race.draft.sourceName : undefined,
            shortcut: availableShortcut
                ? { active: Boolean(shortcut?.committed), available: !shortcut?.committed, entryIndex: availableShortcut.entryIndex, exitIndex: availableShortcut.exitIndex ?? availableShortcut.exitGateIndex, gate: (shortcut?.index ?? 0) + 1, gateCount: availableShortcut.gates.length }
                : undefined,
        };
    }
    updatePlayer(dt, actions) {
        this.raceBraking=Boolean(this.save.player.raceReturn&&actions.fire);
        if(this.save.player.raceReturn&&this.activeRace?.state==='countdown'){
            this.save.player.velocity.fill(0);this.save.player.angularVelocity.fill(0);this.save.player.throttle=0;this.afterburning=false;return;
        }
        this.updateHyperdriveFx();
        const stats = this.playerStats();
        // A laden hold dulls the controls: turn rate and acceleration fall with cargo mass.
        const loadScale = this.flightLoadScale();
        // Slipstream uses the same wake test as the rivals. It never
        // changes the selected hull's published stats; the transient strength
        // is computed by updateRaceSlipstreamState immediately before this
        // controller runs.
        const draftStrength = this.activeRace?.state === 'running'
            ? clamp(this.raceDraftStrength ?? 0, 0, 1)
            : 0;
        // playerStats() is cached for the flight. Never write load penalties
        // back into it: that compounded at 60 Hz until steering disappeared.
        let acceleration = stats.acceleration * loadScale * (1 + draftStrength * 0.18);
        const angularAcceleration = stats.angularAcceleration * loadScale;
        const position = vec(this.save.player.position, this.tmpA);
        const velocity = vec(this.save.player.velocity, this.tmpB);
        const orientation = quat(this.save.player.rotation, this.tmpPlayerOrientation);
        const angularVelocity = vec(this.save.player.angularVelocity, this.tmpC);
        if (actions.throttleSet !== undefined)
            this.save.player.throttle = actions.throttleSet;
        this.save.player.throttle = clamp(this.save.player.throttle + actions.throttleDelta * dt, 0, 1);
        let manualAuthority = Math.max(Math.abs(actions.pitch), Math.abs(actions.yaw), Math.abs(actions.roll));
        const entrySteering = this.hyperdriveEntrySteering;
        if (this.autopilot && entrySteering) {
            // Engagement supersedes a steering gesture already used to align.
            // Let that gesture ease back to neutral; a fresh axis, reversal or
            // renewed push still interrupts immediately, including during charge.
            if (manualAuthority <= 0.15) this.hyperdriveEntrySteering = undefined;
            else {
                const pitch = clamp(actions.pitch, Math.min(0,entrySteering.pitch), Math.max(0,entrySteering.pitch));
                const yaw = clamp(actions.yaw, Math.min(0,entrySteering.yaw), Math.max(0,entrySteering.yaw));
                const roll = clamp(actions.roll, Math.min(0,entrySteering.roll), Math.max(0,entrySteering.roll));
                manualAuthority = Math.max(Math.abs(actions.pitch-pitch), Math.abs(actions.yaw-yaw), Math.abs(actions.roll-roll));
                entrySteering.pitch=pitch;entrySteering.yaw=yaw;entrySteering.roll=roll;
            }
        }
        if (this.autopilot && manualAuthority > 0.35) {
            this.hyperdriveEntrySteering=undefined;
            this.hyperdriveWaypoint=undefined;this.tutorialSurveyTrack=undefined;
            this.autopilot = false;
            this.hyperdriveEncounterAt = null;
            this.distressPickupAt = null;
            this.approachGrid = undefined;
            this.hyperdriveFx = 'drop';
            this.hyperdriveFxUntil = this.save.world.time + HYPERDRIVE_FX_DURATION;
            // A manual break must shed the cruise vector as fast as every other
            // exit (arrival drop, hyperdrive toggle, intercept): snap to combat
            // speed, then re-sync the local velocity captured before the break
            // so the stale cruise vector can't overwrite the snap below.
            this.snapToCombatSpeed();
            velocity.copy(vec(this.save.player.velocity));
            this.save.player.throttle = clamp(this.hyperdriveReturnThrottle, 0, 1);
            this.setHyperdriveStatus(t('DISENGAGED · MANUAL INPUT'), undefined, t('DISENGAGED'));
            this.audio.play('hyperDrop');
        }
        // Afterburner: the burn is live whenever the button is held (never in
        // autopilot), at ANY throttle and ANY speed — turn authority doubles
        // and the burn visuals (FOV, cockpit zoom, engine audio) play the
        // whole time. It draws energy (stats.burnEnergy per second). With an
        // empty capacitor the burn keeps its turn boost, so a missile break
        // always works, but loses the extra speed. The speed ceiling also
        // waits for >= 90% of max speed, so below that the burn holds the
        // current speed instead of adding to it.
        this.afterburning = !this.autopilot && actions.afterburner;
        const burnPowered = this.afterburning && this.save.player.energy > 0;
        const raceDrive=this.activeRace?.state==='running'&&this.activeRace.course.racingLine ? (this.activeRace.drive??=createRaceDrive()) : undefined;
        if(this.save.player.raceReturn){this.save.player.throttle=actions.afterburner&&!actions.fire&&this.save.world.time>=(this.save.player.raceContactUntil??0)?1:0;this.afterburning=this.save.player.throttle>0;if(raceDrive){raceDrive.stabilizerTime=Math.max(0,raceDrive.stabilizerTime-dt);raceDrive.burning=this.afterburning;}}
        else if(raceDrive)this.afterburning=stepRaceDrive(raceDrive,this.afterburning&&this.save.world.time>=(this.save.player.raceContactUntil??0),dt,draftStrength);
        if (this.autopilot) {
            if (this.hyperdriveEncounterAt !== null && this.save.world.time >= this.hyperdriveEncounterAt) {
                this.hyperdriveEncounterAt = null;
                // The ambush ends the leg: a call that was still due is gone.
                this.distressPickupAt = null;
                this.spawnHyperdriveIntercept();
                this.autopilot=false;this.hyperdriveFx='interrupt';
                this.hyperdriveFxUntil=this.save.world.time+HYPERDRIVE_INTERRUPT_DURATION;
                this.snapToCombatSpeed();velocity.copy(vec(this.save.player.velocity));
                this.save.player.throttle=clamp(this.hyperdriveReturnThrottle,0,1);
                this.setHyperdriveStatus(t('HYPERDRIVE BREAK · INTERCEPT'),4200, t('INTERCEPTED'));
                this.audio.play('hyperDrop');
            }
            if (this.autopilot) {
                this.steerAutopilot(position, orientation, angularVelocity, dt);
                if(this.hyperdriveFx === 'active') prepareLocalPursuit(this);
            }
        }
        else {
            if(this.save.player.raceReturn) integrateRaceTurn(orientation,angularVelocity,actions.pitch,-actions.yaw,-actions.roll,raceHull(this.save.player.shipId),actions.fire?1:0,dt,this.save.settings.flightAssist);
            else integrateFlightTurn(orientation, angularVelocity, actions.pitch, -actions.yaw, -actions.roll,
                angularAcceleration, stats.angularDamping, this.save.settings.flightAssist, this.afterburning, dt);
        }
        const forward = this.tmpD.copy(FORWARD).applyQuaternion(orientation).normalize();
        let speedCeiling = stats.maxSpeed;
        let targetSpeed = this.save.player.throttle * speedCeiling;
        // Speed gate: below 90% of max speed the burn holds the current cruise
        // ceiling (turn move); past it the ceiling rises to afterburnSpeed and
        // the damped acceleration below ramps the boost in smoothly.
        if (this.afterburning && (raceDrive || burnPowered && velocity.length() >= 0.9 * stats.maxSpeed)) {
            speedCeiling = stats.afterburnSpeed;
            if(raceDrive)acceleration*=1.65;
            targetSpeed = this.save.player.throttle * speedCeiling;
        }
        // Apply the wake after selecting the normal/afterburn ceiling so the
        // player gets a readable slingshot in either mode. The overrun is
        // transient and cannot modify the hull's published ship stats.
        if (draftStrength > 0) {
            targetSpeed = targetSpeed * (1 + draftStrength * 0.14);
            speedCeiling = speedCeiling * (1 + draftStrength * 0.14);
        }
        if (this.autopilot) {
            // Charge-up hold: the ship stays put (steering only) while the drive spools,
            // then snaps to full cruise the moment the charge completes. This is the fix
            // for the drive accelerating during the load-up instead of after it.
            targetSpeed = this.hyperdriveFx === 'spooling' ? 0 : HYPERDRIVE_CRUISE_SPEED;
            this.save.player.throttle = 1;
        }
        if (this.autopilot) velocity.copy(forward).multiplyScalar(targetSpeed);
        else if(this.save.player.raceReturn) integrateRaceVelocity(velocity,forward,raceHull(this.save.player.shipId),this.save.player.throttle,actions.fire?1:0,this.afterburning,dt,draftStrength,raceDrive?.stabilizerTime>0,this.save.settings.flightAssist);
        else integrateFlightVelocity(velocity, forward, targetSpeed, speedCeiling, acceleration,
            this.save.settings.flightAssist, this.afterburning, this.save.player.throttle, dt, stats.lateralMultiplier??1);
        // The burn draws energy; normal flight and the hyperdrive cruise never
        // do. A race drive meters its own charge, so it costs no energy.
        if (this.afterburning&&!this.save.player.raceReturn&&!raceDrive)
            this.save.player.energy = Math.max(0, this.save.player.energy - dt * (stats.burnEnergy ?? 0) * (this.raceDraftBurnMultiplier ?? 1));
        let hyperdriveDropped = false;
        let hyperdriveArrived = false;
        if (this.autopilot && this.hyperdriveFx !== 'spooling') {
            // Predictive drop: settle exactly on the arrival sphere this frame instead of
            // overshooting it by up to a full frame step at 50000 u/s cruise.
            const nav = this.hyperdriveDestination();
            const arrivalRadius = hyperdriveArrivalRadius(nav);
            const navPos = this.tmpD.set(nav.position[0], nav.position[1], nav.position[2]);
            const approach = position.distanceTo(navPos);
            if (approach - arrivalRadius <= velocity.length() * dt) {
                const outward = nav.kind === 'jump-point'
                    ? this.tmpE.copy(navPos).normalize()
                    : this.tmpE.copy(position).sub(navPos).normalize();
                if (outward.lengthSq() < 0.0001)
                    outward.set(0, 0, 1);
                if (nav.kind === 'field' || nav.kind === 'graveyard' || nav.kind === 'rings')
                    this.setFieldEntryPosition(position, nav.id, outward);
                else {
                    position.copy(navPos).addScaledVector(outward, arrivalRadius + (nav.kind === 'jump-point' ? 0 : 8));
                    if (nav.kind === 'jump-point')
                        orientation.setFromUnitVectors(FORWARD, this.tmpF.copy(outward).negate());
                    // Arrival is a spawn event too. Check the destination
                    // instance, not just the source instance currently used by
                    // the obstacle grid.
                    this.ensurePlayerEntryClearance(position, nav.kind==='waypoint'?(nav.destinationId ?? nav.anchorId ?? nav.id):nav.id, outward);
                }
                const lessonTarget = nav.id === 'mourning-line' ? this.tutorialFieldTarget() : undefined;
                if (lessonTarget?.kind === 'wreck')
                    orientation.setFromUnitVectors(FORWARD, this.tmpF.fromArray(lessonTarget.position).sub(position).normalize());
                velocity.set(0, 0, 0);
                hyperdriveDropped = true;
            }
        }
        position.addScaledVector(velocity, dt);
        this.resolvePlayerCollisions(position, velocity);
        const pp = this.save.player.position;
        if (Number.isFinite(position.x) && Number.isFinite(position.y) && Number.isFinite(position.z)) {
            pp[0] = position.x; pp[1] = position.y; pp[2] = position.z;
            const pv = this.save.player.velocity;
            pv[0] = velocity.x; pv[1] = velocity.y; pv[2] = velocity.z;
        }
        else {
            // Belt-and-braces for the guard above: hold last known good state
            // instead of ever committing non-finite transforms to the save.
            position.set(pp[0], pp[1], pp[2]);
            velocity.set(0, 0, 0);
        }
        quatTupleInto(this.save.player.rotation, orientation);
        const pa = this.save.player.angularVelocity;
        pa[0] = angularVelocity.x; pa[1] = angularVelocity.y; pa[2] = angularVelocity.z;
        const nav = this.hyperdriveDestination();
        const np = nav.position;
        const navDistance = Math.hypot(position.x - np[0], position.y - np[1], position.z - np[2]);
        const arrivalRadius = hyperdriveArrivalRadius(nav);
        if (this.autopilot && (hyperdriveDropped || navDistance <= arrivalRadius + 10)) {
            hyperdriveArrived = true;
            if (!hyperdriveDropped) {
                const outward = this.tmpD.copy(position).sub(this.tmpE.set(nav.position[0], nav.position[1], nav.position[2])).normalize();
                if (nav.kind === 'field' || nav.kind === 'graveyard' || nav.kind === 'rings')
                    this.setFieldEntryPosition(position, nav.id, outward);
                else
                    this.ensurePlayerEntryClearance(position, nav.kind==='waypoint'?(nav.destinationId ?? nav.anchorId ?? nav.id):nav.id, outward);
                this.save.player.position = tuple(position);
            }
            this.autopilot = false;
            this.hyperdriveEncounterAt = null;
            this.approachGrid = undefined;
            this.hyperdriveFx = 'drop';
            this.hyperdriveFxUntil = this.save.world.time + HYPERDRIVE_FX_DURATION;
            this.playerDriveHeat = 430;
            this.playerEmissionHeat = Math.max(this.playerEmissionHeat, 260);
            this.save.player.throttle = clamp(this.hyperdriveReturnThrottle, 0, 1);
            this.save.player.velocity = tuple(FORWARD.clone().applyQuaternion(orientation).multiplyScalar(10));
            this.resetPlayerInterpolation();
            this.hyperdriveWaypoint=undefined;this.tutorialSurveyTrack=undefined;
            this.setHyperdriveStatus(t('ARRIVAL · {name}', { name: unresolvedSignal(this.save, nav) ? t('Unidentified signal') : nav.name }), 3400, t('ARRIVED'));
            this.audio.play('hyperDrop');
        }
        let armedThisStep = false;
        if (!this.autopilot && !this.armedJumpPointId) {
            const jumpPoint = this.readyJumpPoint(position);
            // An ungated fix needs an intentional drive command. Automatically
            // activating here would send an arriving pilot straight back.
            if (jumpPoint && !jumpPoint.discoveryRouteId) {
                armedThisStep = this.startGalaxyJump(jumpPoint);
                // A manual pilot can enter and cross the aperture in one fixed
                // step, so preserve the side from the start of the step. A
                // local-hyperdrive arrival is different: it must stop at the
                // 1 km approach point and never count as a gate crossing.
                const previous = this.save.player.prevPosition;
                if (armedThisStep && previous && !hyperdriveArrived) {
                    const normal = this.jumpPointNormal(jumpPoint);
                    this.armedJumpPointSide = (previous[0] - jumpPoint.position[0]) * normal.x
                        + (previous[1] - jumpPoint.position[1]) * normal.y
                        + (previous[2] - jumpPoint.position[2]) * normal.z;
                }
            }
        }
        if (this.armedJumpPointId && !(armedThisStep && hyperdriveArrived))
            this.checkArmedGalaxyGateCrossing(position);
    }
    steerAutopilot(position, orientation, angularVelocity, dt) {
        const nav = this.hyperdriveDestination();
        const desired = this.tmpD.set(nav.position[0], nav.position[1], nav.position[2]).sub(position).normalize();
        // Local survey hops follow the clear line checked at engagement.
        // Low-speed avoidance would bend that line into adjacent wreckage.
        if(nav.kind!=='waypoint'){
            const avoidance = this.getAvoidanceVector(position, desired, 65);
            desired.add(avoidance.multiplyScalar(0.85)).normalize();
        }
        // Point the ship at the vector without rolling: keep the up axis as close to
        // world-up as possible, and take the full spool to settle rather than snapping.
        const right = this.tmpE.crossVectors(desired, UP);
        if (right.lengthSq() < 1e-6)
            right.set(1, 0, 0);
        right.normalize();
        const up = this.tmpF.crossVectors(right, desired).normalize();
        this.tmpQ2.setFromRotationMatrix(this.tmpM4.makeBasis(right, up, this.tmpG.copy(desired).negate()));
        if(nav.kind==='waypoint'&&this.hyperdriveFx==='active')orientation.copy(this.tmpQ2);
        else orientation.slerp(this.tmpQ2, 1 - Math.exp(-1.15 * dt));
        angularVelocity.multiplyScalar(Math.exp(-4.8 * dt));
    }
    resolvePlayerCollisions(position, velocity) {
        // The player's collision envelope follows the outfitted hull: an
        // oriented ellipsoid with the GLB hull's half-extents in the ship
        // frame, with a small player contact tolerance so near-misses that
        // look like they clear usually do (the wide Talon sweep still counts).
        // Every contact test lives in hullCollision.js — the same module the
        // NPCs use — so the player and the ships share one geometry.
        const hullExtents = this.playerHullExtents();
        const collisionVariant=playerShipVariant(this.save.player.shipId);
        if (!(this.collisionShipQuat instanceof THREE.Quaternion))
            this.collisionShipQuat = new THREE.Quaternion();
        if (!(this.collisionShipQuatInv instanceof THREE.Quaternion))
            this.collisionShipQuatInv = new THREE.Quaternion();
        const shipQuat = quat(this.save.player.rotation, this.collisionShipQuat);
        const shipQuatInv = this.collisionShipQuatInv.copy(shipQuat).invert();
        const contact = this.tmpCollisionContact ?? (this.tmpCollisionContact = { x: 0, y: 0, z: 0, push: 0 });
        const resolveContact = (label) => {
            // Degenerate contacts (a spawn buried deep in a rock, zero-length
            // normals) used to poison position/velocity with NaN and take the
            // whole sim down with it. Skip instead of solve.
            if (!Number.isFinite(contact.x) || !Number.isFinite(contact.y) || !Number.isFinite(contact.z) || !Number.isFinite(contact.push))
                return;
            position.x += contact.x * contact.push;
            position.y += contact.y * contact.push;
            position.z += contact.z * contact.push;
            const impactSpeed = Math.max(0, -(velocity.x * contact.x + velocity.y * contact.y + velocity.z * contact.z)) + velocity.length() * 0.16;
            if(this.save.player.raceReturn){
                const inward=Math.max(0,-velocity.dot(this.tmpCollide.set(contact.x,contact.y,contact.z)));
                velocity.addScaledVector(this.tmpCollide,inward*1.5);
            }else velocity.reflect(this.tmpCollide.set(contact.x, contact.y, contact.z)).multiplyScalar(0.32);
            if (impactSpeed > 4) {
                this.damagePlayer(this.save.player.raceReturn?Math.min(this.playerStats().hull*.25,(impactSpeed-3)*1.35):(impactSpeed - 3) * 1.65, label);
                if (this.collisionMessageCooldown <= 0) {
                    this.collisionMessageCooldown = 1.4;
                    this.ui.pushEvent(t('Collision: {label}', { label: t(label) }), 'danger', undefined, t('Collision'));
                }
            }
            this.autopilot = false;
        };
        this.resolveCoverContacts(this.save.player,position,velocity,shipQuat,collisionVariant,this.playerHullScale(),hullExtents,contact);
        const dock = this.activeDockObstacle();
        if (dock) {
            const departure = this.departureClearance?.id === dock.id ? this.departureClearance : undefined;
            if (departure) {
                const hullReach = Math.max(hullExtents[0], hullExtents[1], hullExtents[2]);
                if (stationSurfaceDistance(dock.id,position) > hullReach + 12)
                    this.departureClearance = undefined;
            }
            const denied = this.save.player.transponder === false && this.darkDockPolicy(dock.id) === 'deny';
            // Candidate beacons appear 400 km out. Their selected approach
            // lane also opens the station collision envelope so a pilot can
            // enter the real hangar without striking the station's bounds.
            const landing = this.stationLandingBeaconId === dock.id && !denied
                ? this.stationLandingBerth
                : undefined;
            const clearanceLane = departure ?? landing;
            let inClearLane = Boolean(clearanceLane && withinBerthCorridor(position,clearanceLane));
            // Clearance belongs to the station, not just the nearest pad.
            // Changing between marked approaches must not close a live lane.
            if (landing && !inClearLane) for (const berth of this.stationLandingBerths ?? []) {
                if (withinBerthCorridor(position,berth)) { inClearLane=true;break; }
            }
            if (dock.stationCollider || !inClearLane) {
                if (dock.stationCollider) {
                    // Real concave surfaces leave hangars/platform approaches
                    // clear. Several contacts handle wall/floor corners.
                    for (let pass=0;pass<3;pass++) {
                        if (!shipVsStation(position,shipQuat,collisionVariant,this.playerHullScale(),dock.stationCollider,contact)) break;
                        resolveContact(LOCATIONS[dock.id].name);
                    }
                } else if (shipVsSphere(position,shipQuat,collisionVariant,this.playerHullScale(),dock.x,dock.y,dock.z,dock.collisionRadius,contact)) {
                    resolveContact(LOCATIONS[dock.id].name);
                }
            }
            // Blackglass's host moon remains solid; it is not part of the
            // station GLB, and landing clearance must never open the moon.
            if (dock.stationCollider && dock.id === 'blackglass'
                && shipVsSphere(position,shipQuat,collisionVariant,this.playerHullScale(),dock.x,dock.y,dock.z,LOCATIONS.blackglass.radius*.82,contact))
                resolveContact(LOCATIONS.blackglass.name);
        }
        else {
            const margin = MAX_FIELD_OBSTACLE_RADIUS + Math.max(...hullExtents);
            const label = this.activeInstanceId === 'shardbelt' ? 'asteroid' : 'wreckage';
            this.forEachHullObstacle(position, margin, SHIP_COLLIDERS[collisionVariant].contactRadius * this.playerHullScale(), obstacle => {
                if(obstacle.cover)return;
                const hit=shipVsObstacle(position,shipQuat,collisionVariant,this.playerHullScale(),obstacle,contact);
                if(hit && obstacle.shape==='mine'){burstMine(this,obstacle,'collision');return;}
                if (hit) resolveContact(label);
            });
        }
    }

    turretHullExtents(actor,id) {return id==='player' ? (HULL_FLIGHT_STATS[playerShipVariant(actor.shipId)]?.hullHalfExtents ?? [1.4,2.4,6.1]) : this.npcHullExtents(actor);}
    updateTurrets(actor,id,dt) { return updateAutomaticTurrets(this,actor,id,dt); }
    toggleTurrets() {this.save.player.turretsHeld=!this.save.player.turretsHeld;this.persistSave();this.ui.showShipMenu();}
    updatePlayerWeapons(dt, actions) {
        this.utilityActive = false;
        this.utilityReadout = '';
        if(this.save.player.raceReturn)return;
        if (!Number.isFinite(Number(this.save.player.energy)))
            this.save.player.energy = this.playerStats().energyCapacity;
        // Keep the persisted group and the compatibility projection aligned
        // before the PDC heat/interception pass and before a trigger edge. A
        // refit can leave the selected group empty, in which case the other
        // non-empty group is the only legal firing source.
        this.syncWeaponProjection();
        if (actions.fire && this.gunCooldown <= 0)
            this.firePlayerGuns();
        this.updateTurrets(this.save.player, 'player', dt);
        if (this.save.player.mode === 'combat') {
            this.renderer.setUtilityBeam(false, 'combat', this.save.player.position);
            return;
        }
        this.updateUtilityTool();
    }
    ensureRuntimeFireGroups() {
        const player = this.save.player;
        const loadout = player.outfitting?.loadouts?.[player.shipId];
        const spec = HULL_HARDPOINTS[player.shipId];
        if (!loadout || !spec)
            return;
        loadout.fireGroups ??= { activeGroup: 'A', assignments: {} };
        loadout.fireGroups.assignments ??= {};
        let hasA = false;
        let hasB = false;
        for (const [index, mount] of spec.guns.entries()) {
            if (!weaponIdForOutfit(loadout.guns?.[index]))
                continue;
            if (loadout.fireGroups.assignments[mount.id] === 'B')
                hasB = true;
            else
                hasA = true;
        }
        const active = loadout.fireGroups.activeGroup === 'ALL' ? 'ALL' : loadout.fireGroups.activeGroup === 'B' ? 'B' : 'A';
        // Never rewrite a deliberate all-A/all-B fitting. Only redirect an
        // active group when that group is actually empty, so an untouched
        // legacy/default loadout still fires while user assignments persist.
        if (active === 'B' && !hasB && hasA)
            loadout.fireGroups.activeGroup = 'A';
        else if (active === 'A' && !hasA && hasB)
            loadout.fireGroups.activeGroup = 'B';
    }
    persistWeaponConfiguration() {
        const player=this.save.player,run=this.save.arenaRun;
        const checkpointFit=run?.checkpoint?.outfitting?.loadouts?.[player.shipId];
        if(this.arena?.run&&run?.phase==='combat'&&checkpointFit){
            const groups=player.outfitting.loadouts[player.shipId].fireGroups;
            checkpointFit.fireGroups={activeGroup:groups.activeGroup,assignments:{...groups.assignments},firingModes:{...groups.firingModes}};
            run.checkpoint.launcherFireMode=player.launcherFireMode;
            // Keep the safe wave-start hull/resources; only control preferences
            // follow the player across a retry or a resumed run.
            return writeArenaRun(this.save);
        }
        return this.persistSave();
    }
    setWeaponGroup(mountId,group) {
        const player=this.save.player,fit=player.outfitting?.loadouts?.[player.shipId],spec=HULL_HARDPOINTS[player.shipId];
        const index=spec?.guns.findIndex(m=>m.id===mountId)??-1;
        if(!fit||index<0||!weaponForOutfit(fit.guns[index])||!['A','B'].includes(group))return false;
        fit.fireGroups.assignments[mountId]=group;
        this.ensureRuntimeFireGroups();this.syncWeaponProjection();this.persistWeaponConfiguration();return true;
    }
    setGroupFireMode(group,mode) {
        const fit=this.save.player.outfitting?.loadouts?.[this.save.player.shipId];
        if(!fit||!['A','B'].includes(group)||!['alternating','together'].includes(mode))return false;
        fit.fireGroups.firingModes??={A:'together',B:'together'};
        fit.fireGroups.firingModes[group]=mode;this.persistWeaponConfiguration();return true;
    }
    selectFireGroup(group) {
        if(!['A','B','ALL'].includes(group))return false;
        this.switchWeapon(group);
        const selected=this.activeFireGroup()===group;
        if(selected)this.persistWeaponConfiguration();return selected;
    }
    activeFireGroup() {
        const group = this.save.player.outfitting?.loadouts?.[this.save.player.shipId]?.fireGroups?.activeGroup;
        return group === 'ALL' ? 'ALL' : group === 'B' ? 'B' : 'A';
    }
    syncWeaponProjection() {
        const player = this.save.player;
        const loadout = player.outfitting?.loadouts?.[player.shipId];
        const spec = HULL_HARDPOINTS[player.shipId];
        if (loadout && spec) {
            let active = this.activeFireGroup();
            let activeWeapon;
            for (const [index, mount] of spec.guns.entries()) {
                if (active !== 'ALL' && (loadout.fireGroups?.assignments?.[mount.id] ?? 'A') !== active)
                    continue;
                const weaponId = weaponIdForOutfit(loadout.guns?.[index]);
                if (weaponId && WEAPONS[weaponId]) {
                    activeWeapon = weaponId;
                    break;
                }
            }
            if (!activeWeapon) {
                const other = active === 'A' ? 'B' : 'A';
                for (const [index, mount] of spec.guns.entries()) {
                    if ((loadout.fireGroups?.assignments?.[mount.id] ?? 'A') !== other)
                        continue;
                    const weaponId = weaponIdForOutfit(loadout.guns?.[index]);
                    if (weaponId && WEAPONS[weaponId]) {
                        // A fitting can empty the selected group. Follow the
                        // remaining group automatically; only A+B empty keeps
                        // the explicit no-gun state.
                        loadout.fireGroups.activeGroup = other;
                        active = other;
                        activeWeapon = weaponId;
                        break;
                    }
                }
            }
            if (activeWeapon) {
                player.weaponId = activeWeapon;
                this.activeGroupEmpty = false;
                return activeWeapon;
            }
            // No mounted gun is a real state (for example while a pilot is
            // rebuilding a hull). Leave the compatibility projection empty so
            // paused/HUD views cannot advertise a phantom pulse laser.
            player.weaponId = undefined;
            this.activeGroupEmpty = true;
            return undefined;
        }
        this.activeGroupEmpty = false;
        return player.weaponId;
    }
    currentWeapon() {
        const projected = this.syncWeaponProjection();
        if (!projected && this.activeGroupEmpty)
            return undefined;
        return WEAPONS[projected] ?? WEAPONS.pulse;
    }
    // Weapon switches are EDGE actions: handleActions runs once per frame from
    // frame(), so a multi-step frame cannot double-fire and a zero-step frame
    // (120 Hz display) cannot drop the tap. In the hardpoint model a switch
    // selects the fire group containing the requested mounted gun.
    switchWeapon(selection) {
        const player = this.save.player;
        const previousGroup = this.activeFireGroup();
        const loadout = player.outfitting?.loadouts?.[player.shipId];
        const spec = HULL_HARDPOINTS[player.shipId];
        if (selection === 'A' || selection === 'B' || selection === 'ALL') {
            if (!loadout || !spec)
                return;
            let found = false;
            for (const [index, mount] of spec.guns.entries()) {
                if (selection !== 'ALL' && (loadout.fireGroups?.assignments?.[mount.id] ?? 'A') !== selection)
                    continue;
                if (weaponIdForOutfit(loadout.guns?.[index])) {
                    found = true;
                    break;
                }
            }
            if (!found) {
                this.setOwnMonitorStatus(t('FIRE GROUP EMPTY'), 1600, t('GROUP EMPTY'));
                return;
            }
            loadout.fireGroups ??= { activeGroup: 'A', assignments: {} };
            loadout.fireGroups.activeGroup = selection;
            const weaponId = this.syncWeaponProjection();
            const weapon = WEAPONS[weaponId];
            this.gunCooldown = Math.max(this.gunCooldown, 0.12);
            if (weapon)
                this.setOwnMonitorStatus(t('WEAPON · {name}', { name: t(weapon.nameKey) }), 1600, t('GUN SELECTED'));
            this.audio.play('weaponSwitch', 0.8);
            if (selection !== previousGroup) this.handleTutorialEvent('weapon-switched',{group:selection});
            return;
        }
        const weapon = typeof selection === 'number' ? weaponForSlot(selection) : WEAPONS[selection];
        if (!weapon)
            return;
        if (loadout && spec) {
            let selectedGroup;
            for (const [index, mount] of spec.guns.entries()) {
                if (weaponIdForOutfit(loadout.guns?.[index]) === weapon.id) {
                    selectedGroup = loadout.fireGroups?.assignments?.[mount.id] === 'B' ? 'B' : 'A';
                    break;
                }
            }
            if (!selectedGroup) {
                this.setOwnMonitorStatus(t('{weapon} NOT INSTALLED', { weapon: t(weapon.nameKey) }), 2000, t('NO WEAPON'));
                this.audio.play('deny', 0.7);
                return;
            }
            loadout.fireGroups ??= { activeGroup: 'A', assignments: {} };
            loadout.fireGroups.activeGroup = selectedGroup;
            this.syncWeaponProjection();
        }
        else if (!weaponOwned(player, weapon.id)) {
            this.setOwnMonitorStatus(t('{weapon} NOT INSTALLED', { weapon: t(weapon.nameKey) }), 2000, t('NO WEAPON'));
            this.audio.play('deny', 0.7);
            return;
        }
        player.weaponId = weapon.id;
        this.gunCooldown = Math.max(this.gunCooldown, 0.12);
        this.setOwnMonitorStatus(t('WEAPON · {name}', { name: t(weapon.nameKey) }), 1600, t('GUN SELECTED'));
        this.ui.pushEvent(`${t('WEAPON · {name}', { name: t(weapon.nameKey) })} — ${t(weapon.envelopeKey, { range: Math.round(weaponRange(weapon)) })}`, 'info', 4200, t('GUN SELECTED'));
        this.audio.play('weaponSwitch', 0.8);
        if (this.activeFireGroup() !== previousGroup) this.handleTutorialEvent('weapon-switched',{group:this.activeFireGroup()});
    }
    // Tap the weapon readout (or press X / gamepad cycle). Prefer the two
    // authored fire groups; the old weapon roster remains a fallback for
    // imported lightweight harnesses without outfitting state.
    cycleWeapon() {
        const loadout = this.save.player.outfitting?.loadouts?.[this.save.player.shipId];
        const spec = HULL_HARDPOINTS[this.save.player.shipId];
        if (loadout && spec) {
            const populated=['A','B'].filter(group=>spec.guns.some((mount,index)=>(loadout.fireGroups?.assignments?.[mount.id]??'A')===group && weaponIdForOutfit(loadout.guns?.[index])));
            if(!populated.length)return;
            populated.push('ALL');
            this.switchWeapon(populated[(populated.indexOf(this.activeFireGroup())+1)%populated.length]);
            return;
        }
        const index = WEAPON_ORDER.indexOf(this.save.player.weaponId);
        this.switchWeapon(WEAPON_ORDER[(index + 1) % WEAPON_ORDER.length]);
    }
    cycleLauncher() {
        const player = this.save.player;
        const entries = normalizeLauncherMagazines(player, { legacyMissiles: player.missiles });
        if (!entries.length) {
            this.setOwnMonitorStatus(t('NO MISSILE RACK INSTALLED'), undefined, t('NO LAUNCHER'));
            return;
        }
        const currentIndex = Math.max(0, entries.findIndex((entry) => entry.selected));
        const next = entries[(currentIndex + 1) % entries.length];
        player.activeLauncherMountId = next.mount.id;
        const message = t('LAUNCHER · {name} · {rounds}/{capacity}', {
            name: `${t(next.launcher.nameKey)} · ${t('MOUNT {number}', { number: next.index + 1 })}`,
            rounds: next.rounds,
            capacity: next.capacity,
        });
        this.setOwnMonitorStatus(message, 2200, t('RACK SELECTED'));
        this.ui.pushEvent(message, next.rounds > 0 ? 'info' : 'warning', 3600, t('RACK SELECTED'));
        this.audio.play('weaponSwitch', 0.8);
    }
    // 2D cone spread with a gaussian-clumped center: the old single-axis tilt
    // fanned pellets vertically only (the roll around the direction axis was
    // a no-op — a vector rotated about itself is itself). The offset now
    // spreads evenly around the compass with density falling toward the cone
    // edge, seeded for headless reproducibility. Allocation-free: `out` and
    // `right`/`up` are caller-owned scratches.
    mountedScatterRandom(counter,mountId) {
        if(this.scatterSeed!==this.save.world.seed || !this.scatterRandom){
            this.scatterSeed=this.save.world.seed;
            this.scatterPrefix=hashString(`${this.scatterSeed}:wpn:`);
            this.scatterRandom=()=>mulberrySample(this.scatterState+=0x6d2b79f5);
        }
        let hash=hashUnsignedDecimal(Math.floor(this.save.world.time*1000),this.scatterPrefix);
        hash=hashUnsignedDecimal(counter,hashString(':',hash));
        this.scatterState=hashString(mountId,hashString(':',hash));
        return this.scatterRandom;
    }
    spreadDirection(direction, right, up, spread, rng, out) {
        const angle = rng() * Math.PI * 2;
        const radius = ((rng() + rng() + rng()) / 1.5 - 1) * spread;
        return out.copy(direction)
            .addScaledVector(right, Math.cos(angle) * radius)
            .addScaledVector(up, Math.sin(angle) * radius)
            .normalize();
    }
    firePlayerGuns() {
        return this.fireMountedPlayerGuns();
    }
    weaponAimDirection(position, velocity, weapon, target, baseDirection, out, muzzle = position, lockedShip) {
        out.copy(baseDirection);
        const assist = this.playerStats().assistMultiplier ?? 1;
        if ((!this.save.settings.aimAssist && assist <= 1) || target?.kind !== 'ship')
            return out;
        const ship = lockedShip ?? this.ships.find((entry) => entry.id === target.id);
        if (!ship)
            return out;
        const aimPoint=Number.isInteger(target.mount)?target.position:ship.position;
        const r = this.tmpP3.set(aimPoint[0] - position.x, aimPoint[1] - position.y, aimPoint[2] - position.z);
        const distance = r.length();
        // Instant beams aim at the current hull position, without projectile lead.
        if (weapon.kind === 'beam') {
            if (ship.hull > 0 && distance <= weapon.range && distance > 0 && out.angleTo(r) < weaponAssistCone(weapon)*assist)
                out.set(aimPoint[0]-muzzle.x,aimPoint[1]-muzzle.y,aimPoint[2]-muzzle.z).normalize();
            return out;
        }
        const predicted=this.tmpP0;
        const time=relativeIntercept(position,aimPoint,velocity,ship.velocity,weapon.speed,predicted);
        if(!Number.isFinite(time)||time>weapon.life)return out;
        const length=predicted.length();predicted.normalize();
        if(out.angleTo(predicted)<weaponAssistCone(weapon)*assist)out.lerp(predicted,Math.min(.9,.34*assist)).normalize();
        // Converge all muzzles on the same assisted line, avoiding parallax.
        out.multiplyScalar(length).add(position).sub(muzzle).normalize();
        return out;
    }
    fireBeam(ownerId, weapon, start, direction, beamId, intendedId) {
        const end=start.clone().addScaledVector(direction,weapon.range);
        const obstacleHit=this.firstObstacleHitInfo(start,end,ownerId);
        let nearest=obstacleHit?.t ?? 1;
        let victim,droneVictim;
        const owner=this.ships.find(x=>x.id===ownerId);
        if(owner || ownerId==='player')veilGunFired(this,(owner??this.save.player).position,weapon.kind);
        const lance=weapon.id==='lance';
        if(ownerId!=='player') {
            const player=this.save.player;
            const hit=segmentShipColliderHit(start,end,player.position,player.rotation,playerShipVariant(player.shipId));
            if(hit!==undefined && hit<nearest){nearest=hit;victim='player';}
        }
        for(const ship of this.ships) {
            if(ship.id===ownerId || ship.hull<=0 || ship.race)continue;
            if(!lance && owner && !this.projectileCanHitShip({ownerId,faction:owner.faction,targetId:owner.targetId},ship))continue;
            const hit=segmentShipHullHit(start,end,ship,0);
            if(hit!==undefined && hit<nearest){nearest=hit;victim=ship;}
        }
        const units=droneUnits(this);
        for(const id in units){
            const unit=units[id];
            if(!DRONE_TYPES[unit.type]||unit.hull<=0||!unit.position||unit.state==='stowed'||unit.state==='destroyed'||(!lance&&(unit.ownerId===ownerId||!unit.ownerId&&ownerId==='player')))continue;
            if(!lance&&owner&&unit.ownerId){const carrier=this.ships.find(x=>x.id===unit.ownerId);if(!carrier||!this.projectileCanHitShip({ownerId,faction:owner.faction,targetId:owner.targetId},carrier))continue;}
            const hit=segmentSphereHit(start,end,vec(unit.position),DRONE_TYPES[unit.type].collisionRadius);
            if(hit!==undefined&&hit<nearest){nearest=hit;victim=undefined;droneVictim=unit;}
        }
        if(lance&&owner){
            const firstActor=droneVictim
                ? (droneVictim.ownerId ? this.ships.find(ship=>ship.id===droneVictim.ownerId) : this.save.player)
                : victim==='player' ? this.save.player : victim;
            if(capitalRelation(this,owner,firstActor)>0)return false;
        }
        end.lerpVectors(start,end,nearest);
        const color=weapon.tint??(weapon.kind==='pdc'?(ownerId==='player'?0xdce9ff:0xff8a5b):(ownerId==='player'?0x7cffff:0xff7050));
        const hullHit = tuple(end);
        const impactActor = victim === 'player' ? this.save.player : victim ?? (!droneVictim && obstacleHit?.obstacle.cover ? obstacleHit.obstacle : undefined);
        if (impactActor && this.renderer.weaponImpact) {
            const impact = this.renderer.weaponImpact(impactActor, victim === 'player' ? this.playerHullExtents() : victim ? this.npcHullExtents(victim) : impactActor.half, end, start, weapon, color);
            if (impact?.isVector3) end.copy(impact);
        } else if (victim || droneVictim || nearest < 1) this.renderer.spawnImpact(hullHit, color, false);
        if(!victim&&!droneVictim&&obstacleHit?.obstacle.shape==='mine')burstMine(this,obstacleHit.obstacle,'shot',ownerId,intendedId);
        if(ownerId==='player'&&!victim&&!droneVictim&&(obstacleHit?.obstacle?.shape==='wreck-node-mesh'||obstacleHit?.obstacle?.id===PICKET_LOCKER))
            this.hitSalvageWreck(obstacleHit.obstacle.id,weapon.damageFlat,hullHit,direction);
        if(droneVictim){if(droneVictim.ownerId)damageNpcDrone(this,droneVictim,weapon.damageFlat);else this.damagePdcDrone(droneVictim.id,weapon.damageFlat,'beam fire');}
        else if(victim==='player')this.damagePlayer(weapon.damageFlat,weapon.kind==='pdc'?'weapons fire':'beam fire',false,weapon,hullHit,start,ownerId);
        else if(victim)this.damageShip(victim,weapon.damageFlat,ownerId,hullHit,weapon,start);
        if(weapon.siphon>0&&victim)this.siphonWeaponEnergy(ownerId,(weapon.energyCost??0)*weapon.siphon);
        if(weapon.kind==='pdc')this.renderer.showPdcTracer?.(start,end,color);
        else if(lance)this.renderer.showCombatBeam?.(ownerId+':rail',start,end,color,undefined,.3,8,this.save.player);
        else this.renderer.showCombatBeam?.(`${ownerId}:${beamId}`,start,end,color,ownerId==='player'?this.save.player:undefined);
    }
    // Siphoning affixes and Quiet Sun return part of a landed shot's energy.
    siphonWeaponEnergy(ownerId,amount) {
        if(!(amount>0))return;
        if(ownerId==='player'){const p=this.save.player;p.energy=Math.min(this.playerStats().energyCapacity,(Number(p.energy)||0)+amount);return;}
        const ship=this.ships.find(s=>s.id===ownerId),cap=ship?.combatFit?.stats?.energyCapacity;
        if(ship&&Number.isFinite(ship.energy)&&cap)ship.energy=Math.min(cap,ship.energy+amount);
    }
    pulsePlayerGun(weapon) {
        const heavy = weapon.kind === 'gauss' || weapon.kind === 'mortar';
        this.haptics?.pulse(heavy ? 65 : 35, heavy ? .22 : .04, weapon.kind === 'beam' ? .1 : .22);
    }
    spawnPlayerGunProjectile(weapon,direction,x,y,z,velocity,targetId,mountId) {
        return this.spawnGunProjectile('player',weapon,new THREE.Vector3(x,y,z),direction,velocity,targetId,mountId);
    }
    spawnGunProjectile(ownerId,weapon,start,direction,velocity,targetId,mountId) {
        if(weapon.kind==='beam'){this.fireBeam(ownerId,weapon,start,direction,mountId);return;}
        if(weapon.kind==='gauss')this.renderer.spawnRailPlume?.(start,direction,velocity);
        const slot=this.projStore.alloc();this.projStore.setPosV(slot,start);this.projStore.snapshot(slot);
        const shotVel=this.tmpP0.copy(direction).multiplyScalar(weapon.speed).add(this.tmpP3.fromArray(velocity));
        this.projStore.setVelV(slot,shotVel);
        const owner=ownerId==='player'?undefined:this.ships.find(s=>s.id===ownerId);
        if(owner || ownerId==='player')veilGunFired(this,(owner??this.save.player).position,weapon.kind);
        // Legendary crit cadence counts each owner's shots of that weapon.
        let damage=weaponShotDamage(weapon),crit=false;
        if(weapon.critEvery>0){const counts=this.critShotCounts??={},key=mountId??ownerId;counts[key]=(counts[key]??0)+1;if(counts[key]%weapon.critEvery===0){damage*=weapon.critMultiplier??2;crit=true;}}
        // hitWeapon carries the rolled definition (shield/hull multipliers,
        // traits) to the hit; siphonEnergy is this shot's share of the refund.
        const projectile={id:`p-${++this.projectileCounter}`,kind:weapon.kind,ownerId,slot,
            damage,crit,life:weapon.life,targetId,faction:ownerId==='player'?'player':owner?.faction,hitWeapon:weapon,tint:weapon.tint,
            siphonEnergy:weapon.siphon>0?(weapon.energyCost??0)*weapon.siphon/(weapon.pellets??1):0,
            weaponId:weapon.id,visualScale:weapon.visualScale,mountId,pierce:weapon.pierce??0,splashRadius:weapon.splashRadius,splashMin:weapon.splashMin,splashDamage:weapon.splashDamage};
        this.projectiles.push(projectile);return projectile;
    }
    mountedGunAnchor(player, index, orientation, position, out) {
        const anchors=SHIP_MOUNT_ANCHORS[player.shipId];
        const local=anchors?.guns?.[index] ?? DEFAULT_GUN_ANCHOR;
        return out.fromArray(local).applyQuaternion(orientation).add(position);
    }
    readyMountedGun(fit, mount, index, group, firedA, firedB) {
        const assigned=fit.fireGroups?.assignments?.[mount.id] ?? 'A';
        if(group!=='ALL' && assigned!==group)return;
        const now=this.save.world.time;
        if(now<(this.mountFireAt?.[mount.id]??0))return;
        if(fit.fireGroups?.firingModes?.[assigned]==='alternating' &&
            ((assigned==='A'?firedA:firedB) || this.save.player.energy<=0 ||
             this.groupFireHull===this.save.player.shipId && now<(this.groupFireAt?.[assigned]??0)))return;
        const weapon=weaponForOutfit(fit.guns?.[index]);
        if(weapon && (!weapon.ammoId || this.save.player.ammo?.[weapon.ammoId]>0))return weapon;
    }
    fireMountedPlayerGuns() {
        const disruption = disruptionFactor(this.save.player, this.save.world.time);
        const stats = this.playerStats();
        const player = this.save.player;
        if (!Number.isFinite(Number(player.energy)))
            player.energy = stats.energyCapacity;
        const loadout = player.outfitting?.loadouts?.[player.shipId];
        const spec = HULL_HARDPOINTS[player.shipId];
        this.syncWeaponProjection();
        const activeGroup = this.activeFireGroup();
        const position = vec(player.position, this.tmpP1);
        const orientation = quat(player.rotation, this.tmpPlayerOrientation);
        const baseDirection = this.tmpP2.copy(FORWARD).applyQuaternion(orientation).normalize();
        const right = this.tmpP5.copy(RIGHT).applyQuaternion(orientation).normalize();
        const velocity = player.velocity;
        const target = this.getTargetRef();
        const targetId = target?.kind === 'ship' || target?.kind === 'drone' ? target.id : undefined;
        player.ammo ??= {};
        if (!loadout || !spec) {
            // Compatibility path for hand-built combat probes. Career saves
            // always normalize before flight and use mounted hardpoints below.
            const weapon = this.currentWeapon();
            if (!weapon) {
                this.setOwnMonitorStatus(t('NO WEAPON INSTALLED'), 1600, t('NO WEAPON'));
                this.gunCooldown = 0.3;
                return;
            }
            if (!weaponOwned(player, weapon.id)) {
                this.setOwnMonitorStatus(t('{weapon} NOT INSTALLED', { weapon: t(weapon.nameKey) }), 2000, t('NO WEAPON'));
                this.gunCooldown = 0.3;
                return;
            }
            if (weapon.ammoId && (player.ammo[weapon.ammoId] ?? 0) <= 0) {
                this.setOwnMonitorStatus(t('{weapon} EMPTY — SWAP', { weapon: t(weapon.nameKey) }), 1600, t('GUN EMPTY'));
                this.gunCooldown = 0.3;
                return;
            }
            if (!spendEnergy(player, (weapon.energyCost ?? 0) * disruption)) {
                this.setOwnMonitorStatus(t('CAPACITOR LOW'), 1200, t('LOW ENERGY'));
                this.gunCooldown = 0.12;
                return;
            }
            const anchor = SHIP_MOUNT_ANCHORS[player.shipId]?.guns?.[0] ?? [0, -0.6, -2.8];
            const muzzle = (this.tmpPlayerGunMuzzle ??= new THREE.Vector3()).set(...anchor).applyQuaternion(orientation).add(position);
            const direction = this.weaponAimDirection(position, velocity, weapon, target, baseDirection, this.tmpP6, muzzle);
            this.renderer.spawnMuzzleFlash(muzzle.x, muzzle.y, muzzle.z, weapon.tint ?? (weapon.kind === 'gauss' ? 0xbfe9ff : 0xffc35a));
            this.spawnPlayerGunProjectile(weapon, direction, muzzle.x, muzzle.y, muzzle.z, velocity, targetId, `${player.shipId}-gun-0`);
            if (weapon.ammoId)
                player.ammo[weapon.ammoId] -= 1;
            this.lastPlayerGunMark=player.currentTargetId;this.lastPlayerGunAt=this.save.world.time;
            this.lastPlayerGunRange=weapon.range;
            this.gunCooldown = weapon.cooldown * disruption;
            this.addPlayerEmission(weapon.kind === 'mortar' ? 190 : 95);
            this.pulsePlayerGun(weapon);
            this.audio.play(weapon.audioKey, weapon.kind === 'gauss' ? 0.85 : 0.72);
            return;
        }
        this.mountFireAt ??= {};
        const alternatingA=loadout.fireGroups?.firingModes?.A==='alternating',alternatingB=loadout.fireGroups?.firingModes?.B==='alternating';
        let rateA=0,rateB=0,firedA=false,firedB=false;
        if(alternatingA||alternatingB){
            if(this.groupFireHull!==player.shipId){this.groupFireHull=player.shipId;this.groupFireAt={A:0,B:0};}
            for(let i=0;i<spec.guns.length;i++){
                const w=weaponForOutfit(loadout.guns[i]);if(!w||w.ammoId&&(player.ammo[w.ammoId]??0)<=0)continue;
                const rate=1/Math.max(1/60,w.cooldown*disruption);
                if(loadout.fireGroups.assignments[spec.guns[i].id]==='B')rateB+=rate;else rateA+=rate;
            }
        }
        const firedGuns = this.firedGunSounds ??= [];
        firedGuns.length = 0;
        let firedCount = 0;
        let firstWeapon;
        for (let offset=0;offset<spec.guns.length;offset++) {
            const index=((this.gunFairStart??0)+offset)%spec.guns.length, mount=spec.guns[index];
            const weapon=this.readyMountedGun(loadout,mount,index,activeGroup,firedA,firedB);
            if(!weapon)continue;
            const group=loadout.fireGroups?.assignments?.[mount.id]==='B'?'B':'A';
            const alternating=group==='A'?alternatingA:alternatingB;
            const groupKey=group, ammoId=weapon.ammoId;
            if (!spendEnergy(player, (weapon.energyCost ?? 0) * disruption)) {this.gunFairNext=index;break;}
            const anchorWorld=this.mountedGunAnchor(player,index,orientation,position,this.tmpPlayerGunMuzzle??=new THREE.Vector3());
            const direction = this.weaponAimDirection(position, velocity, weapon, target, baseDirection, this.tmpP6, anchorWorld);
            const anchorX = anchorWorld.x;
            const anchorY = anchorWorld.y;
            const anchorZ = anchorWorld.z;
            if (weapon.kind === 'pdc') {
                const rng=this.mountedScatterRandom(this.projectileCounter,mount.id);
                const up = this.tmpP3.copy(UP).applyQuaternion(orientation);
                const bolt = this.spreadDirection(direction, right, up, weapon.spreadRad ?? 0, rng, this.tmpP0);
                const muzzleX = anchorX + bolt.x * 0.35;
                const muzzleY = anchorY + bolt.y * 0.35;
                const muzzleZ = anchorZ + bolt.z * 0.35;
                this.renderer.spawnMuzzleFlash(muzzleX, muzzleY, muzzleZ, weapon.tint ?? 0xcfe4ff);
                this.spawnPlayerGunProjectile(weapon, bolt, muzzleX, muzzleY, muzzleZ, velocity, targetId, mount.id);
            }
            else if (weapon.kind === 'ripper') {
                const rng=this.mountedScatterRandom(this.projectileCounter,mount.id);
                const up = this.tmpP4.copy(UP).applyQuaternion(orientation);
                const pelletCount = weapon.pellets ?? 7;
                for (let pellet = 0; pellet < pelletCount; pellet += 1) {
                    const pelletDirection = this.spreadDirection(direction, right, up, weapon.spreadRad ?? 0, rng, this.tmpP0);
                    const muzzleX = anchorX + pelletDirection.x * 0.35;
                    const muzzleY = anchorY + pelletDirection.y * 0.35;
                    const muzzleZ = anchorZ + pelletDirection.z * 0.35;
                    if (pellet === 0)
                        this.renderer.spawnMuzzleFlash(muzzleX, muzzleY, muzzleZ, weapon.tint ?? 0xffc9a0);
                    this.spawnGunProjectile('player', weapon, anchorWorld.set(muzzleX, muzzleY, muzzleZ), pelletDirection, velocity, targetId, mount.id);
                }
            }
            else {
                const color = weapon.tint ?? (weapon.kind === 'gauss' ? 0xbfe9ff : weapon.kind === 'ion' ? 0x9be8f2 : weapon.kind === 'mortar' ? 0xffb066 : 0xffc35a);
                if(weapon.kind!=='beam')this.renderer.spawnMuzzleFlash(anchorX, anchorY, anchorZ, color);
                this.spawnPlayerGunProjectile(weapon, direction, anchorX, anchorY, anchorZ, velocity, targetId, mount.id);
            }
            if (ammoId)
                player.ammo[ammoId] = Math.max(0, (player.ammo[ammoId] ?? 0) - 1);
            this.mountFireAt[mount.id] = this.save.world.time + weapon.cooldown * disruption;
            if(alternating){
                if(group==='A')firedA=true;else firedB=true;
                // One barrel per group at a time; combined fitted cadence sets
                // the spacing, while each mount retains its own cooldown.
                const interval=1/Math.max(1/60,group==='A'?rateA:rateB);
                this.groupFireAt[groupKey]=this.save.world.time+interval;
            }
            this.gunFairNext=(index+1)%spec.guns.length;
            firedGuns[index] = weapon;
            firedCount++;
            firstWeapon ??= weapon;
        }
        this.gunFairStart=this.gunFairNext??0;
        if (!firedCount) {
            const weapon = this.currentWeapon();
            if (weapon?.ammoId && (player.ammo[weapon.ammoId] ?? 0) <= 0)
                this.setOwnMonitorStatus(t('{weapon} EMPTY — SWAP', { weapon: t(weapon.nameKey) }), 1600, t('GUN EMPTY'));
            else if ((player.energy ?? 0) < (weapon?.energyCost ?? 0))
                this.setOwnMonitorStatus(t('CAPACITOR LOW'), 1200, t('LOW ENERGY'));
            return;
        }
        this.lastPlayerGunMark=player.currentTargetId;this.lastPlayerGunAt=this.save.world.time;
        this.lastPlayerGunRange=firstWeapon.range;
        this.gunCooldown = 0;
        this.addPlayerEmission(firstWeapon?.kind === 'mortar' ? 190 : firstWeapon?.kind === 'pdc' ? 70 : 105);
        this.pulsePlayerGun(firstWeapon);
        const anchors = SHIP_MOUNT_ANCHORS[player.shipId]?.guns;
        const trim = firedCount > 1 ? 0.794 : 1; // -2 dB per voice in a chord.
        for (let i = 0; i < firedGuns.length; i++) {
            const weapon = firedGuns[i];
            if (!weapon) continue;
            const level = weapon.kind === 'gauss' ? 0.85 : weapon.kind === 'mortar' ? 0.95 : 0.72;
            const pan = firedCount > 1 ? 0.3 * Math.sign(anchors?.[i]?.[0] ?? 0) : 0;
            this.audio.play(weapon.audioKey, level * trim, pan, 0, false, spec.guns[i].id);
        }
    }
    // Transient target-monitor status: missile and target-cycle errors land on
    // the TARGET monitor's readout line instead of the toast stack.
    // A 'reward' tone (kills, captures) reads gold instead of the alert red.
    setMonitorStatus(message, duration = 2800, tone = 'alert') {
        // Duration is in milliseconds; save.world.time runs in seconds.
        this.monitorStatus = message;
        this.monitorStatusTone = tone;
        this.monitorStatusUntil = this.save.world.time + duration / 1000;
    }
    // Keep full notices in the ship log; the cockpit uses compact labels.
    setOwnMonitorStatus(message, duration = 2400, summary = message) {
        this.ownMonitorSummary = summary;

        if(message===t('CAPACITOR LOW')) {
            // Holding an empty trigger keeps the monitor readable without
            // filling the log or turning the refusal cue into an alarm.
            const now=this.save.world.time;
            if(now >= (this.capacitorFeedbackAt ?? -Infinity) + 2) {
                (this.audio?.playCockpit ?? this.audio?.play)?.call(this.audio,'capacitorEmpty',.65);
                this.capacitorFeedbackAt=now;
            }
            this.ownMonitorStatus=message;this.ownMonitorStatusUntil=this.save.world.time+duration/1000;return;
        }
        // Repeated held-trigger failures must not flood the event history.
        if (message !== this.ownMonitorStatus || this.save.world.time >= (this.ownMonitorStatusUntil ?? 0)) {
            const explanations = {
                [t('CAPACITOR LOW')]: t('Not enough energy to fire. Let the capacitor recharge.'),
                [t('CARGO FULL')]: t('Your cargo hold is full. Sell or jettison cargo to make room.'),
                [t('FIRE GROUP EMPTY')]: t('This fire group has no weapons. Switch groups or fit weapons at a station.'),
                [t('PDC VENTING')]: t('Point defence is cooling down. It will fire again when ready.'),
            };
            this.ui.pushEvent(explanations[message] ?? message, String(message).startsWith('+') ? 'success' : 'warning', duration, summary);
        }
        // Duration is in milliseconds; save.world.time runs in seconds.
        this.ownMonitorStatus = message;
        this.ownMonitorStatusUntil = this.save.world.time + duration / 1000;
    }
    warnPlayerLock(message,first){
        const summary = message.length <= 16 ? message : t('BREAK LOCK');
        if(first)this.setOwnMonitorStatus(message,500,summary);
        else{
            this.ownMonitorStatus=message;
            this.ownMonitorSummary=summary;
            this.ownMonitorStatusUntil=this.save.world.time+.5;
        }
    }
    // Drive notices stay in the flight log; the control label stays fixed.
    setHyperdriveStatus(message, duration = 3000, summary = message) {
        if (message !== this.hyperdriveStatus || this.save.world.time >= (this.hyperdriveStatusUntil ?? 0))
            this.ui.pushEvent(message, 'info', duration, summary);
        this.hyperdriveStatus = message;
        this.hyperdriveStatusUntil = this.save.world.time + duration / 1000;
    }
    updatePlayerRackLocks(dt) {
        const p=this.save.player, id=p.currentTargetId;
        let target;
        if(id)for(const ship of this.ships)if(ship.id===id && ship.hull>0 && !ship.claimed && !ship.captured){target=ship;break;}
        if(!target&&id)target=this.targetableRepairDrone(id);
        const locks=this.rackLocks??=new Map(),previous=this.rackProgress??0;
        this.rackProgress=0;
        if(!target || target.jumpPursuit || p.dockedAt || p.hull<=0 || this.hyperdriveFx==='spooling' || this.hyperdriveFx==='active' || this.hyperdriveFx==='gate'){locks.clear();return;}
        const mounts=HULL_HARDPOINTS[p.shipId]?.launchers,items=p.outfitting?.loadouts?.[p.shipId]?.launchers;
        if(!items || !mounts){locks.clear();return;}
        if(this.lineBlocked(this.tmpP1.fromArray(p.position),this.tmpP0.fromArray(target.position),target.id)){locks.clear();return;}
        const direction=this.tmpP0.fromArray(target.position).sub(this.tmpP1.fromArray(p.position));
        const distance=direction.length();
        direction.normalize();
        const alignment=this.tmpP1.copy(FORWARD).applyQuaternion(this.tmpQ2.fromArray(p.rotation)).dot(direction);
        const aspect=this.tmpP1.copy(FORWARD).applyQuaternion(this.tmpQ2.fromArray(target.rotation)).dot(direction);
        let together=Infinity;
        for(let index=0;index<mounts.length;index++){
            const key=mounts[index].id,item=items[index],selected=key===p.activeLauncherMountId;
            if(!item || !(p.launcherMagazines?.[key]?.rounds>0) || (!selected && p.launcherFireMode==='single')){locks.delete(key);continue;}
            let lock=locks.get(key);
            if(!lock || lock.item!==item || lock.target!==target){
                const launcher=launcherForOutfit(item);
                if(!launcher)continue;
                lock={item,target,launcher,progress:0};
                locks.set(key,lock);
            }
            const before=lock.progress;
            const mobility=torpedoMobilityFactor(lock.launcher,p.velocity,target.velocity,direction,distance);
            const lockDistance=dockLockDistance(this,target.position,distance);
            lock.tooFast=mobility===0&&lockDistance<=lock.launcher.lockRange;
            lock.progress=fieldRackProgress(this,p,target,lock,before,lock.launcher,null,lockDistance,alignment,aspect,dt,mobility);
            if(p.launcherFireMode==='together'){
                if(lockDistance<=lock.launcher.lockRange && !(this.launcherReadyAt?.[`${p.shipId}:${key}`]>this.save.world.time))
                    together=Math.min(together,lock.progress);
            }else if(selected)this.rackProgress=lock.progress;
        }
        if(Number.isFinite(together))this.rackProgress=together;
        if(previous<1 && this.rackProgress===1)this.audio?.playCockpit?.('rackReady');
        else if(Math.ceil(previous*3)<Math.ceil(this.rackProgress*3))this.audio?.playCockpit?.(['rackSearch','rackSearch2','rackSearch3'][Math.min(2,Math.ceil(this.rackProgress*3)-1)]);
    }
    rackMotionBlocksLaunch(magazines,targetId) {
        const p=this.save.player,mode=p.launcherFireMode;
        const selected=Math.max(0,magazines.findIndex(entry=>entry.selected));
        let firstBlocked;
        for(let i=0;i<magazines.length;i++){
            if(mode==='single'&&i>0)break;
            const entry=magazines[(selected+i)%magazines.length],key=entry.mount.id;
            const lock=this.rackLocks?.get(key);
            if(!entry.rounds||!lock||lock.target.id!==targetId||
                this.launcherReadyAt?.[`${p.shipId}:${key}`]>this.save.world.time||
                dockLockDistance(this,lock.target.position,Math.sqrt(tupleDistanceSq(p.position,lock.target.position)))>entry.launcher.lockRange)continue;
            if(mode==='together'){
                if(lock.tooFast)return true;
            }else{
                // Alternating fire skips blocked racks if another rack is ready.
                if(!lock.tooFast&&lock.progress===1)return false;
                firstBlocked??=lock.tooFast;
            }
        }
        return firstBlocked??false;
    }
    fireMissile() {
        return this.fireMountedMissiles();
    }
    fireMountedMissiles() {
        const player = this.save.player;
        const target = this.getTargetRef();
        const ship = target?.kind === 'drone' ? this.npcDroneUnits[target.id]
            : target?.kind === 'ship' ? this.ships.find((entry) => entry.id === target.id && entry.hull > 0) : undefined;
        // A restored or automatically acquired ship lock can predate the mode
        // change. Honour the actual lock instead of blocking its launcher.
        if (ship) player.mode = 'combat';
        if (player.mode !== 'combat') {
            this.setMonitorStatus(t('MISSILES: COMBAT MODE ONLY'));
            return;
        }
        const magazines = normalizeLauncherMagazines(player, { legacyMissiles: player.missiles });
        if (!magazines.length) {
            this.setMonitorStatus(t('NO MISSILE RACK INSTALLED'));
            return;
        }
        if (!ship) {
            this.setMonitorStatus(t('NO SHIP TARGET LOCKED'));
            return;
        }
        const selectedIndex = Math.max(0, magazines.findIndex(entry => entry.selected));
        const mode = player.launcherFireMode;
        const now = this.save.world.time;
        this.launcherReadyAt ??= {};
        const distance = dockLockDistance(this,ship.position,Math.sqrt(tupleDistanceSq(ship.position,player.position)));
        const ordered = magazines.slice(selectedIndex).concat(magazines.slice(0,selectedIndex));
        const candidates = mode === 'single' ? [ordered[0]] : ordered;
        const ready = candidates.filter(entry => entry.rounds > 0 && distance <= entry.launcher.lockRange
            && !(this.launcherReadyAt[`${player.shipId}:${entry.mount.id}`] > now));
        this.updatePlayerRackLocks(0);
        const locked=ready.filter(entry=>{const lock=this.rackLocks.get(entry.mount.id);return lock?.progress===1&&!lock.tooFast;});
        if(ready.length && (!locked.length || mode==='together' && locked.length!==ready.length)){
            if(!this.rackMotionBlocksLaunch(magazines,ship.id))this.setMonitorStatus(t('LOCKING'),1000);
            this.audio?.playCockpit?.('rackDenied');
            return;
        }
        const firing = mode === 'together' ? locked : locked.slice(0,1);
        if (!firing.length) {
            const loaded = candidates.filter(entry => entry.rounds > 0);
            this.setMonitorStatus(t(!loaded.length ? 'LAUNCHERS EMPTY' : loaded.every(entry=>distance>entry.launcher.lockRange) ? 'MISSILE TARGET OUT OF RANGE' : 'LAUNCHERS RELOADING'));
            return;
        }
        const salvo=this.projectileCounter+1;
        let actualFired=0;
        for (const selected of firing) {
            if(!spendEnergy(player,(selected.launcher.energyCost??0)*disruptionFactor(player,now)))continue;
            actualFired++;
            const position = vec(player.position, this.tmpP1);
            const orientation = quat(player.rotation, this.tmpPlayerOrientation);
            const baseDirection = this.tmpP2.copy(FORWARD).applyQuaternion(orientation).normalize();
            const right = this.tmpP5.copy(RIGHT).applyQuaternion(orientation).normalize();
            const velocity = player.velocity;
            const { index, mount, launcher } = selected;
            const localAnchor = SHIP_MOUNT_ANCHORS[player.shipId]?.launchers?.[index] ?? [0, -0.6, -1.8];
            const anchorWorld = this.tmpP0.set(localAnchor[0], localAnchor[1], localAnchor[2]).applyQuaternion(orientation).add(position);
            const anchorX = anchorWorld.x;
            const anchorY = anchorWorld.y;
            const anchorZ = anchorWorld.z;
            const volley = Math.max(1, launcher.volley ?? 1);
            for (let micro = 0; micro < volley; micro += 1) {
                let direction = this.tmpP6.copy(baseDirection);
                if (launcher.spreadRad) {
                    const up = this.tmpP3.copy(UP).applyQuaternion(orientation);
                    const angle = (micro + .5) * 2 * Math.PI / volley;
                    direction = this.tmpP0.copy(baseDirection).addScaledVector(right, Math.cos(angle)*launcher.spreadRad)
                        .addScaledVector(up, Math.sin(angle)*launcher.spreadRad).normalize();
                }
                const slot = this.projStore.alloc();
                const lane = volley > 1 ? Math.cos((micro+.5)*2*Math.PI/volley)*.65 : 0;
                const vertical = volley > 1 ? Math.sin((micro+.5)*2*Math.PI/volley)*.4 : 0;
                const up = this.tmpP3.copy(UP).applyQuaternion(orientation);
                const muzzleX = anchorX + direction.x * .45 + right.x * lane + up.x * vertical;
                const muzzleY = anchorY + direction.y * .45 + right.y * lane + up.y * vertical;
                const muzzleZ = anchorZ + direction.z * .45 + right.z * lane + up.z * vertical;
                this.projStore.setPos(slot, muzzleX, muzzleY, muzzleZ);
                this.projStore.snapshot(slot);
                const missileVelocity = this.tmpP4.copy(direction).multiplyScalar(launcher.speed).add(this.tmpP3.set(velocity[0], velocity[1], velocity[2]));
                this.projStore.setVel(slot, missileVelocity.x, missileVelocity.y, missileVelocity.z);
                this.projectiles.push({
                    id: `p-${++this.projectileCounter}`,
                    kind: 'missile',
                    ownerId: 'player',
                    slot,
                    damage: launcher.damage,
                    life: launcher.life,
                    targetId: ship.id,
                    faction: 'player',
                    weaponId: launcher.id,
                    launcherId: launcher.id,
                    hitWeapon: launcher,
                    ordnanceId: launcher.ordnanceId,
                    shield: launcher.projectileShield,
                    targetMount: this.capitalSubtarget?.id===ship.id?this.capitalSubtarget.index:undefined,
                    mountId: mount.id,
                    homingSpeed: launcher.homingSpeed,
                    homingTurn: launcher.homingTurn,
                    acceleration: launcher.acceleration,
                    salvo,volleyIndex: micro,
                    splashRadius: launcher.splashRadius,
                    splashMin: launcher.splashMin,
                });
            }
            // One canister per fired rack, even for a four-warhead swarm.
            player.launcherMagazines[mount.id].rounds = Math.max(0, selected.rounds - 1);
            syncLauncherMissileTotal(player);
            this.launcherReadyAt[`${player.shipId}:${mount.id}`] = now + launcher.cooldown * disruptionFactor(player, now);
            this.addPlayerEmission(launcher.id === 'torpedo' ? 320 : 250);
            this.renderer.spawnMuzzleFlash(anchorX, anchorY, anchorZ, launcher.id === 'torpedo' ? 0xffa65e : 0xff7a42);
        }
        if(!actualFired){this.setOwnMonitorStatus(t('CAPACITOR LOW'), undefined, t('LOW ENERGY'));return;}
        if (mode === 'alternating') {
            const firedIndex = magazines.findIndex(entry=>entry.mount.id===firing[0].mount.id);
            player.activeLauncherMountId = magazines[(firedIndex+1)%magazines.length].mount.id;
        }
        this.audio.play('missile');
        this.haptics?.pulse(100, .3, .45, 1);
    }
    setLauncherFireMode(mode) {
        if (!['alternating','together','single'].includes(mode)) return false;
        this.save.player.launcherFireMode = mode;
        this.persistWeaponConfiguration();
        this.ui.showShipMenu();
        return true;
    }
    initializePdcDrones() {
        if (this.pdcDroneController || !this.save?.player?.droneFleet) return;
        this.pdcDroneController = createPdcDroneController();
        this.repairDroneState = createRepairDroneState();
        this.pdcAssignments ??= new Map();
        this.pdcDroneShipId = this.save.player.shipId;
        this.pdcDroneEvents = [];
        this.pdcThreatPool = [];
        this.pdcLiveThreats = new Map();
        this.pdcAnchorRecords = new Map();
        this.pdcVector = new THREE.Vector3();
        this.pdcOmega = new THREE.Vector3();
        this.pdcOrbitVelocity = new THREE.Vector3();
        this.pdcRotation = new THREE.Quaternion();
        this.pdcStart = new THREE.Vector3();
        this.pdcDirection = new THREE.Vector3();
        this.pdcEnd = new THREE.Vector3();
        // Drone tuning supplies speed; collision, damage and rendering remain PDC.
        this.pdcDroneWeapon = { ...WEAPONS.pdc, damageFlat: WEAPONS.pdc.damageFlat * 2, speed: DRONE_TYPES.pdc.projectileSpeed };
        this.pdcDroneContext = { ownerId: 'player', unitIds: [], threats: [], opponents: [],
            bayAnchors: Object.create(null), escortAnchors: Object.create(null),
            assignments: this.pdcAssignments,
            repairHull: (unit, dt) => {
                applyDroneRepair(this,this.save.player,unit,dt,this.repairDroneState);
                if (unit.repairing && this.save.world.time >= (this.repairSoundAt ?? 0)) {
                    this.repairSoundAt = this.save.world.time + .34;
                    this.audio?.play?.('repair', .5);
                }
            },
            canFire: (unit, threat, start, direction, flightTime) => {
                if (flightTime > this.pdcDroneWeapon.life) return false;
                this.pdcStart.fromArray(start);
                this.pdcEnd.fromArray(direction).multiplyScalar(DRONE_TYPES[unit.type].projectileSpeed)
                    .add(this.pdcVector.fromArray(unit.velocity)).multiplyScalar(flightTime).add(this.pdcStart);
                return !this.lineBlocked?.(this.pdcStart, this.pdcEnd, 'player')
                    && !this.pdcDroneShotBlocked(this.pdcStart, this.pdcEnd, threat.id);
            },
            // Callers may resolve collision damage here through damagePdcDrone.
            onUnitStep: (unit, dt, context) => this.onPdcDroneStep?.(unit, dt, context),
        };
    }
    pdcDroneShotBlocked(start, end, targetId) {
        const dx = end.x-start.x, dy = end.y-start.y, dz = end.z-start.z;
        const length2 = dx*dx+dy*dy+dz*dz;
        if (!length2) return true;
        const blocked = (p, radius) => {
            const x=p[0]-start.x, y=p[1]-start.y, z=p[2]-start.z;
            const t=(x*dx+y*dy+z*dz)/length2;
            return t>0 && t<1 && (x-t*dx)**2+(y-t*dy)**2+(z-t*dz)**2 < radius*radius;
        };
        if (blocked(this.save.player.position, this.playerCollisionRadius())) return true;
        for (const ship of this.ships ?? []) {
            if (ship.id !== targetId && ship.hull > 0 && blocked(ship.position, Math.max(...this.npcHullExtents(ship)))) return true;
        }
        return false;
    }
    hasDeployedPdcDrones() {
        const units = this.save?.player?.droneFleet?.unitsById;
        for (const id in units) {
            const unit = units[id];
            if (unit.type !== 'mining' && unit.hull > 0 && unit.state !== 'stowed' && unit.state !== 'destroyed') return true;
        }
        return false;
    }
    dronesSafelyStowed() {
        const units = this.save?.player?.droneFleet?.unitsById;
        for (const id in units) {
            const unit = units[id];
            if (unit.state !== 'stowed' || unit.job || unit.payload) return false;
        }
        return true;
    }
    recallAllDrones(reason) {
        this.recallMiningDrones(reason);
        this.recallPdcDrones(reason);
    }
    requestDroneDeparture(kind, locationId = null) {
        this.recallAllDrones('hyperdrive');
        if(!this.dronesSafelyStowed())this.hyperdriveDroneRecoveryUntil??=this.save.world.time+HYPERDRIVE_SPOOL_SECONDS*.8;
        return true;
    }
    updateHyperdriveDroneRecovery(dt,force=false) {
        if(this.hyperdriveDroneRecoveryUntil===undefined&&!force)return;
        const p=this.save.player,fleet=p.droneFleet;if(!fleet?.unitsById){this.hyperdriveDroneRecoveryUntil=undefined;return;}
        const remaining=Math.max(0,(this.hyperdriveDroneRecoveryUntil??this.save.world.time)-this.save.world.time);
        const fraction=force||remaining<=dt?1:Math.min(1,dt/remaining);
        const mining=this.prepareMiningDroneContext(0),support=this.preparePdcDroneContext(0);
        for(const id in fleet.unitsById){const unit=fleet.unitsById[id];if(unit.hull<=0||unit.state==='destroyed'||unit.state==='stowed'&&!unit.payload)continue;
            const dock=(unit.type==='mining'?mining:support)?.bayAnchors?.[id]?.dock;
            const target=dock?.position??p.position;
            unit.position??=[...p.position];unit.velocity??=[0,0,0];
            for(let axis=0;axis<3;axis++){const delta=(target[axis]-unit.position[axis])*fraction;unit.position[axis]+=delta;unit.velocity[axis]=fraction===1?p.velocity[axis]:delta/Math.max(dt,SIM_STEP);}
            unit.state='returning';unit.thrust=1;
            if(fraction<1)continue;
            unit.job=null;
            if(unit.type==='mining'&&unit.payload&&mining){unit.state='docking';const event=deliverMiningPayload(fleet,id,mining);if(event.ok){mining.cargoMass+=event.units*event.unitMass;this.processMiningDroneEvent(event);}}
            unit.state='stowed';unit.phaseTime=0;unit.recallTime=0;unit.portStage=null;unit.recallRequested=false;unit.thrust=0;unit.repairAttached=false;unit.repairing=false;unit.repairReturnStage=null;
        }
        if(fraction===1){this.hyperdriveDroneRecoveryUntil=undefined;finishMiningRecall(fleet);}
    }
    cancelDroneDeparture() {
        const pending = this.pendingDroneDeparture;
        this.pendingDroneDeparture = null;
        this.pdcRecallReason = null;
        if (pending) this.save.player.throttle = pending.throttle;
        this.setHyperdriveStatus(t('DEPARTURE CANCELLED'), 2500, t('DRIVE CANCELLED'));
    }
    updateDroneDeparture() {
        const pending = this.pendingDroneDeparture;
        if (!pending) return;
        if (this.save.player.dockedAt || this.deathTimer > 0
            || this.save.player.navTargetId !== pending.navTargetId
            || pending.waypointId&&this.save.player.currentTargetId!==pending.waypointId) {
            this.cancelDroneDeparture();
            return;
        }
        if (!this.dronesSafelyStowed()) return;
        this.pendingDroneDeparture = null;
        this.save.player.throttle = pending.throttle;
        if (pending.kind === 'arm-gate') this.startGalaxyJump(LOCATIONS[pending.locationId]);
        else if (pending.kind === 'cross-gate') {
            // Resume approach; the physical gate crossing remains authoritative.
            this.startGalaxyJump(LOCATIONS[pending.locationId]);
        } else this.toggleHyperdrive();
    }
    abandonDrones() {
        this.abandonMiningDrones('abandoned');
        this.abandonPdcDrones('abandoned');
        this.persistSave?.();
        return { ok: true };
    }
    recallPdcDrones(reason = 'stopped') {
        const units = this.save?.player?.droneFleet?.unitsById;
        if (!units) return;
        if (this.hasDeployedPdcDrones()) this.pdcRecallReason = reason;
        for (const id in units) {
            const unit = units[id];
            if (unit.type === 'mining' || unit.state === 'stowed' || unit.state === 'returning' || unit.state === 'destroyed') continue;
            unit.state = 'returning';
            unit.phaseTime = 0;
            unit.recallTime = 0;
            this.processPdcDroneEvent({ ok: true, type: 'recall', code: 'recall', unitId: id,
                state: 'returning', threatId: null, ammoSpent: 0, stage: 'begin', reason });
        }
    }
    damagePdcDrone(unitId, amount, reason = 'damage') {
        const fleet = this.save?.player?.droneFleet;
        const unit = fleet?.unitsById?.[unitId];
        if (!unit || unit.state === 'stowed' || unit.state === 'destroyed'
            || !Number.isFinite(amount) || amount <= 0) return null;
        unit.hull = Math.max(0, unit.hull - amount);
        if (unit.hull > 0) return null;
        if (unit.type === 'mining') { this.loseMiningDrone(unitId, reason); return {ok:true,type:'destroyed',unitId}; }
        const event = destroyPdcDrone(fleet, unitId, reason);
        this.processPdcDroneEvent(event);
        return event;
    }
    abandonPdcDrones(reason = 'ship-unavailable') {
        // Compatibility for transition callers: only resolved damage destroys
        // PDC inventory. A transition or elapsed return time is not damage.
        this.recallPdcDrones(reason);
    }
    processPdcDroneEvent(event) {
        if (!event?.ok) return;
        const fleet = this.save.player.droneFleet;
        if (event.type === 'fire') {
            const missile = event.targetKind === 'ship' ? null : this.pdcLiveThreats.get(event.threatId);
            const ship = event.targetKind === 'ship' ? this.ships.find(s => s.id === event.threatId && s.hostile && s.hull > 0 && !s.race) : null;
            let round;
            if (missile?.life > 0 || ship) {
                round = this.spawnGunProjectile('player', this.pdcDroneWeapon,
                    this.pdcStart.fromArray(event.start), this.pdcDirection.fromArray(event.direction),
                    event.inheritedVelocity, ship?.id, event.unitId);
            }
            if (round) {
                if (missile) round.targetMissile = missile;
                const assignment = this.pdcAssignments.get(event.threatId);
                if (assignment?.defenderId === event.unitId) assignment.round = round;
            }
            else {
                // A rejected spawn must not strand a reservation.
                if (this.pdcAssignments.get(event.threatId)?.defenderId === event.unitId)
                    this.pdcAssignments.delete(event.threatId);
            }
        } else if (event.type === 'destroyed') {
            if (!fleet.unitsById[event.unitId]) return;
            for (const loadout of Object.values(this.save.player.outfitting?.loadouts ?? {})) {
                for (const bay of loadout.droneBays ?? []) {
                    for (let slot = 0; slot < bay.unitIds.length; slot++)
                        if (bay.unitIds[slot] === event.unitId) bay.unitIds[slot] = null;
                }
            }
            if (fleet.lockerIds) fleet.lockerIds = fleet.lockerIds.filter(id => id !== event.unitId);
            delete fleet.unitsById[event.unitId];
            delete this.pdcDroneContext?.bayAnchors[event.unitId];
            delete this.pdcDroneContext?.escortAnchors[event.unitId];
            this.ui?.pushEvent?.(t('Drone lost.'), 'warning', 4000, t('DRONE LOST'));

        }
        // Durable module records, including copied fire vectors, are safe for UI/debug consumers.
        this.onPdcDroneEvent?.(event);
    }
    preparePdcDroneContext(dt = 0) {
        this.initializePdcDrones();
        const context = this.pdcDroneContext;
        if (!context || !this.save?.player?.droneFleet?.unitsById) return null;
        const player = this.save.player, fleet = player.droneFleet;
        if (this.pdcDroneShipId !== player.shipId) {
            this.recallPdcDrones('ship-changed');
            this.renderer?.clearDrones?.();
            this.pdcDroneShipId = player.shipId;
        }
        const layout = droneBayLayoutFor(player.shipId);
        const bays = player.outfitting?.loadouts?.[player.shipId]?.droneBays;
        const mounts = DRONE_PORTS[player.shipId];
        context.unitIds.length = 0;
        for (const anchors of this.pdcAnchorRecords.values()) anchors.escortIndex = -1;
        const point = () => ({ position: [0, 0, 0], velocity: [0, 0, 0] });
        for (let index = 0; index < layout.length; index++) {
            const bay = bays?.[index], mount = mounts?.[index];
            if (!mount || bay?.bayId !== layout[index].bayId) continue;
            const key = `${player.shipId}:${bay.bayId}`;
            let anchors = this.pdcAnchorRecords.get(key);
            if (!anchors) {
                anchors = { mount, launch: point(), dock: point(), escort: point(), dockPose:droneDock(player.shipId,bay.mode,index) };
                this.pdcAnchorRecords.set(key, anchors);
            }
            if (bay.mode === 'mining') continue;
            anchors.dockPose=droneDock(player.shipId,bay.mode,index);
            anchors.mount=anchors.dockPose?.position??mount;
            anchors.bayIndex=index;
            for (let slot = 0; slot < DRONE_BAY_CAPACITY[bay.mode]; slot++) {
                const id = bay.unitIds?.[slot], unit = fleet.unitsById[id];
                if (!unit || unit.type === 'mining' || unit.state === 'destroyed' || context.unitIds.includes(id)) continue;
                anchors.escortIndex = context.unitIds.length;
                context.unitIds.push(id);
                context.bayAnchors[id] = anchors;
                context.escortAnchors[id] = anchors.escort;
            }
        }
        // Restore return anchors for unequipped/locker units without relocating them.
        // Old mount geometry stays attached to the owner until the return completes.
        for (const id in fleet.unitsById) {
            const unit = fleet.unitsById[id];
            if (unit.type === 'mining' || unit.state === 'stowed' || context.bayAnchors[id]) continue;
            let anchors = this.pdcAnchorRecords.get('return');
            if (!anchors) {
                if (!mounts?.[0]) continue;
                anchors = { mount: mounts[0], launch: point(), dock: point(), escort: point() };
                this.pdcAnchorRecords.set('return', anchors);
            }
            context.bayAnchors[id] = anchors;
        }
        const q = this.pdcRotation.fromArray(player.rotation);
        const angular = player.angularVelocity;
        const omega = this.pdcOmega.set(angular?.[0] ?? 0, angular?.[1] ?? 0, angular?.[2] ?? 0).applyQuaternion(q);
        const turret = TURRET_LAYOUTS[player.shipId]?.[0];
        const hull = HULL_FLIGHT_STATS[playerShipVariant(player.shipId)]?.hullHalfExtents;
        // Keep a lone escort on the side where its bay opens, so it never
        // crosses the invisible player hull immediately after deployment.
        const escortZ = (turret?.position[2] ?? 0) * (hull?.[2] ?? 6);
        const count = context.unitIds.length;
        const orbitRate = 2 * Math.PI / DRONE_TYPES.pdc.escortOrbitSeconds;
        for (const anchors of this.pdcAnchorRecords.values()) {
            for (let end = 0; end < 3; end++) {
                const anchor = end === 0 ? anchors.launch : end === 1 ? anchors.dock : anchors.escort;
                const offset = this.pdcVector.fromArray(anchors.mount);
                if(end===1&&anchors.dockPose){anchor.rotation??=[0,0,0,1];(this.droneDockQuaternion??=new THREE.Quaternion()).fromArray(anchors.dockPose.rotation).premultiply(q).toArray(anchor.rotation);}
                const baySide = anchors.mount[1] > 0 ? 1 : -1;
                offset.y += end === 0 ? baySide * 3.5 : end === 1 ? 0 : baySide * DRONE_TYPES.pdc.escortDistance;
                const orbitVelocity = this.pdcOrbitVelocity.set(0, 0, 0);
                if (end === 2 && anchors.escortIndex >= 0) {
                    const escortY = baySide * ((hull?.[1] ?? 3) + DRONE_TYPES.pdc.escortDistance);
                    offset.set(0, escortY, escortZ);
                    if (count > 1) {
                        // Local XY is perpendicular to the ship's fore/aft Z axis.
                        // Encircle the hull: above, starboard, below, port.
                        const phase = this.save.world.time * orbitRate + anchors.escortIndex * 2 * Math.PI / count;
                        const radius = Math.max(hull?.[0] ?? 3, hull?.[1] ?? 3) + DRONE_TYPES.pdc.escortDistance;
                        const x = Math.cos(phase) * radius, y = Math.sin(phase) * radius;
                        offset.set(x, y, 0);
                        orbitVelocity.set(-y * orbitRate, x * orbitRate, 0).applyQuaternion(q);
                    }
                }
                offset.applyQuaternion(q);
                const v = anchor.velocity;
                v[0] = player.velocity[0] + orbitVelocity.x + omega.y * offset.z - omega.z * offset.y;
                v[1] = player.velocity[1] + orbitVelocity.y + omega.z * offset.x - omega.x * offset.z;
                v[2] = player.velocity[2] + orbitVelocity.z + omega.x * offset.y - omega.y * offset.x;
                anchor.position[0] = player.position[0] + offset.x - v[0] * dt;
                anchor.position[1] = player.position[1] + offset.y - v[1] * dt;
                anchor.position[2] = player.position[2] + offset.z - v[2] * dt;
            }
        }
        context.shipPosition = player.position;
        context.shipVelocity = player.velocity;
        context.ownerRadius = this.playerCollisionRadius();
        context.now = this.save.world.time;
        context.inFlight = !player.dockedAt && player.hull > 0 && !this.deathTimer
            && !this.autopilot && !this.galaxyJump && !this.armedJumpPointId && !this.pdcRecallReason;
        context.assignments = this.pdcAssignments;
        context.defenseChannel = getPdcDefenseChannel(this, 'player');
        context.opponents.length = 0;
        if (!player.turretsHeld && !player.holdFire && !player.pursuitHoldFire) {
            for (const ship of this.ships ?? []) if (ship.hostile && combatTargetEligible(ship)) context.opponents.push(ship);
        }
        for (const id of context.unitIds) {
            const unit = fleet.unitsById[id], anchor = context.escortAnchors[id];
            unit.repairing = false;
            if (unit.type === 'repair') {
                unit.repairBayIndex=context.bayAnchors[id].bayIndex??0;
                prepareRepairDrone(this,player,unit,anchor,dt,this.repairDroneState,context.inFlight&&!unit.recallRequested);
            }
        }
        context.threats.length = 0;
        this.pdcLiveThreats.clear();
        for (const missile of this.projectiles ?? []) {
            if ((missile.kind !== 'missile' && missile.kind !== 'torpedo') || !(missile.life > 0)) continue;
            this.pdcLiveThreats.set(missile.id, missile);
            if (missile.ownerId === 'player') continue;
            const target = missile.targetId === 'player' ? player : fleet.unitsById[missile.targetId];
            if (!target?.position || !target.velocity || !(target.hull > 0)
                || (target !== player && (target.state === 'stowed' || target.state === 'destroyed'))) continue;
            // Explicit hostile targeting counts even if the firing ship has since died.
            const index = context.threats.length;
            const threat = this.pdcThreatPool[index] ??= { position: [0, 0, 0], velocity: [0, 0, 0] };
            const slot = missile.slot * 3;
            for (let axis = 0; axis < 3; axis++) {
                threat.position[axis] = this.projStore.pos[slot + axis];
                threat.velocity[axis] = this.projStore.vel[slot + axis];
            }
            threat.id = missile.id;
            threat.kind = missile.launcherId === 'torpedo' || missile.weaponId === 'torpedo' ? 'torpedo' : missile.kind;
            threat.hostile = true;
            threat.ownerId = missile.ownerId; threat.targetId = missile.targetId; threat.life = missile.life;
            const dx = target.position[0] - threat.position[0], dy = target.position[1] - threat.position[1], dz = target.position[2] - threat.position[2];
            const distance = Math.hypot(dx, dy, dz);
            const vx = threat.velocity[0] - target.velocity[0], vy = threat.velocity[1] - target.velocity[1], vz = threat.velocity[2] - target.velocity[2];
            const closing = distance > 0 ? (dx * vx + dy * vy + dz * vz) / distance : 0;
            const speed = Math.hypot(vx, vy, vz);
            const radius = target === player ? context.ownerRadius : DRONE_TYPES[target.type].collisionRadius;
            // Guidance can turn a crossing missile toward its target: estimate that
            // approach using relative speed when the current radial speed is small.
            threat.timeToImpact = Math.max(0, distance - radius) / Math.max(closing, speed * 0.5, 0.001);
            context.threats.push(threat);
        }
        for (const [id, assignment] of this.pdcAssignments) {
            if (!(assignment?.until > context.now) || !this.pdcLiveThreats.has(id)
                || (assignment.round && !(assignment.round.life > 0))) this.pdcAssignments.delete(id);
        }
        return context;
    }
    updatePdcDrones(dt = SIM_STEP) {
        if(this.hyperdriveDroneRecoveryUntil!==undefined)return [];
        if (!this.save?.player?.droneFleet?.unitsById) return;
        if (dt === 0) return [];
        if (!Number.isFinite(dt) || Math.abs(dt - SIM_STEP) > 1e-10)
            throw new RangeError('PDC drones require one fixed 1/60-second step.');
        const context = this.preparePdcDroneContext(dt);
        if (!context) return [];
        const events = this.pdcDroneEvents;
        events.length = 0;
        this.pdcDroneController.update(this.save.player.droneFleet, dt, context, events);
        for (const event of events) this.processPdcDroneEvent(event);
        this.finishDroneBayChanges();
        if (!this.hasDeployedPdcDrones() && (this.pdcRecallReason !== 'hyperdrive'
            && this.pdcRecallReason !== 'system-jump' || this.autopilot || this.armedJumpPointId))
            this.pdcRecallReason = null;
        return events;
    }
    pdcDroneHud(fleetBays = this.droneFleetSummary().bays) {
        const bays = fleetBays.filter(bay => bay.mode === 'pdc');
        const units = bays.flatMap(bay => bay.units);
        return { policy: this.dronePdcPolicy(), recallReason: this.pdcRecallReason ?? null, bays, units,
            operational: units.filter(unit => unit.hull > 0).length,
            deployed: units.filter(unit => unit.state === 'escorting').length,
            returning: units.filter(unit => unit.state === 'returning').length };
    }
    initializeMiningDrones() {
        if (this.miningDroneSystem || !this.save?.player?.droneFleet) return;
        this.miningDroneSystem = createMiningDroneSystem();
        this.miningDroneShipId = this.save.player.shipId;
        this.miningDroneEvents = [];
        this.miningDroneVector = new THREE.Vector3();
        this.miningDroneOmega = new THREE.Vector3();
        this.miningDroneRotation = new THREE.Quaternion();
        const point = () => ({ position: [0, 0, 0], velocity: [0, 0, 0] });
        this.miningDroneContext = { unitIds: [], bayAnchors: Object.create(null),
            workPoint: point(), workPoints: Object.create(null), node: null, targetNodeKey: null,
            getWorkPoint: (unit, context) => context.workPoints[unit.id] ?? context.workPoint };
        this.miningDroneSlots = Array.from({ length: 4 }, (_, i) => ({ portId:i, launch: point(), dock: point(), work: point() }));
        this.miningDroneBays = Array.from({ length: 4 }, (_,i) => ({ portId:i, launch: point(), dock: point() }));
    }
    recallMiningDrones(reason = 'stopped') {
        const fleet = this.save?.player?.droneFleet;
        if (!fleet?.controller || !fleet.unitsById) return { ok: false, code: 'unavailable' };
        const result = recallMining(fleet, reason);
        // A recovered drone may hold its packet in the bay until cargo space
        // is available. Recalling again must not destroy that unit or packet.
        // No airborne units: settle immediately so docking is never blocked by
        // a start/stop edge that occurred before the first launch step.
        finishMiningRecall(fleet);
        return result;
    }
    loseMiningDrone(unitId, reason) {
        const player = this.save?.player;
        if (!player?.droneFleet) return;
        const event = destroyMiningUnit(player.droneFleet, unitId, reason);
        if (event.ok) this.processMiningDroneEvent(event);
        return event;
    }
    abandonMiningDrones(reason) {
        const fleet = this.save?.player?.droneFleet;
        if (!fleet?.controller || !fleet.unitsById) return;
        this.recallMiningDrones(reason);
        for (const id in fleet.unitsById) {
            const unit = fleet.unitsById[id];
            if (unit.type === 'mining' && unit.state !== 'destroyed' && !(unit.state==='stowed'&&['system-jump','docked-on-load','docked'].includes(reason))
                && (unit.state !== 'stowed' || unit.job || unit.payload)) this.loseMiningDrone(id, reason);
        }
        finishMiningRecall(fleet);
    }
    // Refresh the tiny dedicated bay list directly. Generic utility sockets
    // never authorize mining, and PDC mode is reserved for its own controller.
    prepareMiningDroneContext(dt = 0) {
        this.initializeMiningDrones();
        const context = this.miningDroneContext;
        if (!context || !this.save?.player?.droneFleet?.controller) return null;
        const player = this.save.player;
        const fleet = player.droneFleet;
        if (this.miningDroneShipId !== player.shipId) {
            this.abandonMiningDrones('ship-changed');
            this.renderer?.clearDrones?.();
            this.miningDroneShipId = player.shipId;
            context.bayAnchors = Object.create(null);
        }
        const layout = droneBayLayoutFor(player.shipId);
        const bays = player.outfitting?.loadouts?.[player.shipId]?.droneBays;
        const mounts = DRONE_PORTS[player.shipId];
        const q = this.miningDroneRotation.fromArray(player.rotation);
        const angular = player.angularVelocity;
        const omega = this.miningDroneOmega.set(angular?.[0] ?? 0, angular?.[1] ?? 0, angular?.[2] ?? 0).applyQuaternion(q);
        let count = 0;
        let fitChanged = false;
        context.miningBays = 0;
        for (let index = 0; index < layout.length; index++) {
            const bay = bays?.[index];
            const anchors = this.miningDroneBays[index];
            const mount = mounts?.[index];
            if (!mount) continue;
            // Separate external launch and dock contacts, using the hull's
            // authored utility mount. Angular and linear velocity follow the bay.
            for (let end = 0; end < 2; end++) {
                const point = end === 0 ? anchors.launch : anchors.dock;
                const offset = this.miningDroneVector.fromArray(mount);
                offset.y += end === 0 ? -3.5 : 0;
                offset.applyQuaternion(q);
                const velocity = point.velocity;
                velocity[0] = player.velocity[0] + omega.y * offset.z - omega.z * offset.y;
                velocity[1] = player.velocity[1] + omega.z * offset.x - omega.x * offset.z;
                velocity[2] = player.velocity[2] + omega.x * offset.y - omega.y * offset.x;
                point.position[0] = player.position[0] + offset.x - velocity[0] * dt;
                point.position[1] = player.position[1] + offset.y - velocity[1] * dt;
                point.position[2] = player.position[2] + offset.z - velocity[2] * dt;
            }
            if (!canMineWithHull(player.shipId) || bay?.bayId !== layout[index].bayId || bay.mode !== 'mining') continue;
            context.miningBays++;
            for (let slot = 0; slot < DRONE_BAY_CAPACITY.mining; slot++) {
                const id = bay.unitIds?.[slot];
                const unit = id && Object.hasOwn(fleet.unitsById, id) ? fleet.unitsById[id] : null;
                if (!unit || unit.type !== 'mining' || !(unit.hull > 0) || unit.state === 'destroyed') continue;
                let duplicate = false;
                for (let prior = 0; prior < count; prior++) if (context.unitIds[prior] === id) duplicate = true;
                if (duplicate) continue;
                if (context.unitIds[count] !== id) fitChanged = true;
                const station = this.miningDroneSlots[index * DRONE_BAY_CAPACITY.mining + slot];
                if (context.bayAnchors[id] && context.bayAnchors[id] !== station) fitChanged = true;
                // One lane per physical bay, shared with the other drone roles.
                for (let endIndex = 0; endIndex < 2; endIndex++) {
                    const end = endIndex === 0 ? 'launch' : 'dock';
                    const source = anchors[end], dest = station[end];
                    for (let axis = 0; axis < 3; axis++) {
                        dest.velocity[axis] = source.velocity[axis];
                        dest.position[axis] = source.position[axis];
                    }
                }
                const dock=droneDock(player.shipId,'mining',index,slot);
                if(dock)for(const end of ['launch','dock']) {
                    const dest=station[end],offset=this.miningDroneVector.fromArray(dock.position);
                    if(end==='launch')offset.addScaledVector((this.miningDroneNormal??=new THREE.Vector3()).fromArray(dock.normal),3.5);
                    dest.rotation??=[0,0,0,1];(this.droneDockQuaternion??=new THREE.Quaternion()).fromArray(dock.rotation).premultiply(q).toArray(dest.rotation);
                    offset.applyQuaternion(q);
                    dest.velocity[0]=player.velocity[0]+omega.y*offset.z-omega.z*offset.y;
                    dest.velocity[1]=player.velocity[1]+omega.z*offset.x-omega.x*offset.z;
                    dest.velocity[2]=player.velocity[2]+omega.x*offset.y-omega.y*offset.x;
                    for(let axis=0;axis<3;axis++)dest.position[axis]=player.position[axis]+offset.getComponent(axis)-dest.velocity[axis]*dt;
                }
                context.unitIds[count++] = id;
                context.bayAnchors[id] = station;
                context.workPoints[id] = station.work;
            }
        }
        if (context.unitIds.length !== count) fitChanged = true;
        context.unitIds.length = count;
        // An older save may have a second airborne miner in the same bay.
        // It is now spare stock, but its carried ore still needs a real return
        // anchor. Never authorize a new mining job for this unequipped unit.
        for(const id in fleet.unitsById){const unit=fleet.unitsById[id];
            if(unit.type==='mining'&&unit.state!=='stowed'&&unit.state!=='destroyed'&&!context.unitIds.includes(id)&&!context.bayAnchors[id])context.bayAnchors[id]=this.miningDroneBays[0];
        }
        if (fitChanged && count === 0 && fleet.controller.phase === 'running') this.recallMiningDrones('fit-changed');
        // Keep the original node through recall/delivery; selecting another
        // rock can never transfer an outstanding job to it.
        if (!context.node && fleet.controller.targetNodeKey) {
            const prefix = `${this.save.world.seed}:${player.systemId}:asteroid:`;
            if (fleet.controller.targetNodeKey.startsWith(prefix)) {
                context.node = this.asteroids?.find(node => node.id === fleet.controller.targetNodeKey.slice(prefix.length)) ?? null;
                context.targetNodeKey = fleet.controller.targetNodeKey;
                context.systemId = player.systemId;
            }
        }
        if (fleet.controller.phase === 'idle') {
            const node = context.selectionId === player.currentTargetId && context.asteroids === this.asteroids
                ? context.node : this.asteroids?.find(entry => entry.id === player.currentTargetId) ?? null;
            context.selectionId = player.currentTargetId;
            context.asteroids = this.asteroids;
            if (context.node !== node || context.systemId !== player.systemId) {
                context.node = node;
                context.systemId = player.systemId;
                context.targetNodeKey = node ? `${this.save.world.seed}:${player.systemId}:asteroid:${node.id}` : null;
            }
        }
        const node = context.node;
        context.deposit = node;
        context.scanned = node?.scanned === true;
        context.commodityId = 'ore';
        context.unitMass = COMMODITIES.ore.mass;
        context.cargo = player.cargo;
        context.cargoMass = cargoMass(player);
        context.cargoCapacity = this.playerStats().cargo;
        context.shipPosition = player.position;
        context.shipVelocity = player.velocity;
        context.distance = Infinity;
        context.validity = player.dockedAt ? 'docking' : this.deathTimer > 0 ? 'ship-destroyed'
            : this.autopilot || this.galaxyJump ? 'hyperdrive'
            : context.systemId !== player.systemId ? 'system-changed'
            : node && !this.asteroids?.includes(node) ? 'target-lost' : true;
        if (node) {
            const dx = player.position[0] - node.position[0];
            const dy = player.position[1] - node.position[1];
            const dz = player.position[2] - node.position[2];
            const distance = Math.hypot(dx, dy, dz);
            const radius = asteroidCollisionRadius(node);
            // Identical to surfaceDistance without a temporary target/vector.
            context.distance = Math.max(0, distance - radius);
            if (this.miningContacts?.node !== node || this.miningContacts.count !== count) {
                this.miningContacts = createMiningContacts(node, player.position, count);
                for (const id of context.unitIds) context.workPoints[id].contactReady = false;
            }
            updateMiningContacts(this.miningContacts, context.workPoints, context.unitIds, dt);
            const firstContact = context.workPoints[context.unitIds[0]];
            if (firstContact) for (let axis=0;axis<3;axis++) {
                context.workPoint.position[axis]=firstContact.position[axis];
                context.workPoint.velocity[axis]=firstContact.velocity[axis];
            }

        }
        return context;
    }
    miningDroneActionState() {
        const player = this.save?.player;
        const fleet = player?.droneFleet;
        const phase = fleet?.controller?.phase ?? 'idle';
        let result;
        if (phase === 'recalling') result = { ok: false, code: 'recalling' };
        else if (phase === 'running') result = { ok: true, code: 'can-recall' };
        else if (!canMineWithHull(player?.shipId)) result = { ok: false, code: 'no-bay' };
        else if (!fleet?.controller || !fleet.unitsById || !this.miningDroneSystem) result = { ok: false, code: 'no-stock' };
        else {
            const context = this.prepareMiningDroneContext();
            result = !context.miningBays ? { ok: false, code: 'no-mining-bay' }
                : !context.unitIds.length ? { ok: false, code: 'no-stock' }
                : context.validity !== true ? { ok: false, code: context.validity }
                : miningStartEligibility(fleet, context);
        }
        return { ...result, phase, label: t(MINING_DRONE_ACTION_LABELS[result.code] ?? 'MINING DRONES UNAVAILABLE', { range: DRONE_RULES.operatingRange }),
            range: DRONE_RULES.operatingRange, targetNodeKey: fleet?.controller?.targetNodeKey ?? null };
    }
    toggleMiningDrones() {
        const action = this.miningDroneActionState();
        let result = action;
        if (action.code === 'can-recall') result = this.recallMiningDrones('stopped');
        else if (action.ok) {
            const player = this.save.player;
            for (const bay of player.outfitting.loadouts[player.shipId].droneBays) {
                if (bay.mode !== 'mining' || bay.pendingMode) continue;
                for (const id of bay.unitIds) if (player.droneFleet.unitsById[id]) player.droneFleet.unitsById[id].recallRequested = false;
            }
            result = startMining(player.droneFleet, this.prepareMiningDroneContext());
        }
        const label = result.code === 'started' ? t('MINING DRONES DEPLOYING')
            : result.code === 'recalling' ? t('DRONES RECALLING · WAIT FOR RETURN') : action.label;
        this.utilityReadout = label;
        this.setMonitorStatus?.(label);
        this.ui?.showToast?.(label, result.ok ? 'info' : 'warning', 3200, result.ok ? t(result.code === 'recalling' ? 'DRONES RETURNING' : 'DRONES DEPLOYING') : t('DRONES BLOCKED'));
        return result;
    }
    updateMiningDrones(dt) {
        if(this.hyperdriveDroneRecoveryUntil!==undefined)return;
        if (!this.miningDroneSystem || !this.save?.player?.droneFleet?.controller) return; // Old direct simulation harnesses.
        const player = this.save.player;
        if (player.dockedAt || this.deathTimer > 0 || this.galaxyJump) {
            this.abandonMiningDrones(player.dockedAt ? 'docked' : 'ship-unavailable');
            return;
        }
        const context = this.prepareMiningDroneContext(dt);
        const fleet = player.droneFleet;
        // A full imported hold can retain a packet safely inside its bay.
        // Retry the normal cargo transaction once room becomes available.
        for(const id in fleet.unitsById){const unit=fleet.unitsById[id];if(unit.type==='mining'&&unit.state==='stowed'&&unit.payload){unit.state='docking';const event=deliverMiningPayload(fleet,id,context);unit.state='stowed';if(event.ok){context.cargoMass+=event.units*event.unitMass;this.processMiningDroneEvent(event);}}}
        const reservedMass = miningReservedMass(fleet);
        if (fleet.controller.phase === 'running' && (!context.unitIds.length
            || (reservedMass === 0 && context.cargoMass + context.unitMass > context.cargoCapacity)))
            this.recallMiningDrones(context.unitIds.length ? 'cargo-full' : 'no-stock');
        const events = this.miningDroneEvents;
        events.length = 0;
        this.miningDroneSystem.update(player.droneFleet, dt, context, events);
        for (const event of events) this.processMiningDroneEvent(event);
        for (const id in player.droneFleet.unitsById) {
            const unit = player.droneFleet.unitsById[id];
            if (unit.type === 'mining' && unit.state === 'mining') {
                if (this.save.world.time >= (this.miningSoundAt ?? 0)) {
                    this.miningSoundAt = this.save.world.time + .25;
                    this.audio?.play?.('mining', .32);
                }
                this.utilityActive = true;
                this.lastExtractionAt = this.save.world.time;
                this.seenWorkingUntil = this.save.world.time + SEEN_WORKING_SECONDS;
                this.playerEmissionHeat = Math.max(this.playerEmissionHeat ?? 0, 180);
            }
        }
        finishMiningRecall(player.droneFleet);
        if (player.droneFleet.controller.phase === 'recalling') this.utilityReadout = t('DRONES RECALLING · WAIT FOR RETURN');
        else if (player.droneFleet.controller.phase === 'running' && player.currentTargetId === context.node?.id) this.utilityReadout = t('MINING');
    }
    processMiningDroneEvent(event) {
        if (!event?.ok) return;
        const player = this.save.player;
        const fleet = player.droneFleet;
        if (event.code === 'cut-completed') {
            const node = this.miningDroneContext?.node;
            if (!node || event.targetNodeKey !== this.miningDroneContext.targetNodeKey) return;
            // The transaction has already removed ore from this live deposit.
            this.save.world.depletedAsteroids[node.id] = node.remaining;
            this.recordExtractionProgress('mining', event.units);
            this.recordClaimMining(node.id, event.units);
            this.lastExtractionAt = this.save.world.time;
            this.seenWorkingUntil = this.save.world.time + SEEN_WORKING_SECONDS;
            this.playerEmissionHeat = Math.max(this.playerEmissionHeat ?? 0, 180);
            if (event.remaining === 0) {
                this.strikeGoldPocket(node);
                this.obstacleGridBuiltAt = -Infinity;
                if (player.currentTargetId === node.id) {
                    this.setMonitorStatus(t('DEPOSIT EXHAUSTED · ORE INBOUND'));
                    this.clearTarget();
                }
            }
        } else if (event.code === 'payload-delivered') {
            // Delivery owns the cargo mutation. Only notify collection here.
            this.ui.queueSpacePickup?.({kind:'cargo',commodity:event.commodityId,quantity:event.units});
            const nodeId = event.targetNodeKey.slice(event.targetNodeKey.lastIndexOf(':') + 1);
            this.handleTutorialEvent('extracted', { nodeId, commodityId: event.commodityId,
                amount: event.units, source: 'mining', instanceId: 'shardbelt' });
        } else if (event.code === 'miner-destroyed') {
            for (const loadout of Object.values(player.outfitting?.loadouts ?? {})) {
                for (const bay of loadout.droneBays ?? []) {
                    for (let i = 0; i < bay.unitIds.length; i++) if (bay.unitIds[i] === event.unitId) bay.unitIds[i] = null;
                }
            }
            if (fleet.lockerIds) fleet.lockerIds = fleet.lockerIds.filter(id => id !== event.unitId);
            // Loss has already released the job/payload. Service expects an empty
            // slot, not a destroyed unit retained as unowned stock.
            delete fleet.unitsById[event.unitId];
            this.ui?.pushEvent?.(t('Mining drone lost · {ore} ore lost · {reason}',
                { ore: event.lostUnits, reason: event.reason }), 'warning', 5000, t('DRONE LOST'));
        } else if (event.code === 'recalling') {
            this.ui?.pushSensor?.(t('Mining drones recalling: {reason}', { reason: event.reason }), 'warning', 3200, t('DRONES RETURNING'));
        }
    }
    droneFleetSummary() {
        const player = this.save?.player;
        const fleet = player?.droneFleet;
        const layout = droneBayLayoutFor(player?.shipId);
        const fit = player?.outfitting?.loadouts?.[player?.shipId]?.droneBays;
        const bays = layout.map(({ bayId }, index) => {
            const bay = fit?.[index];
            const mode = Object.hasOwn(DRONE_TYPES, bay?.mode) ? bay.mode : 'mining';
            const units = (bay?.bayId === bayId ? bay.unitIds ?? [] : []).slice(0, DRONE_BAY_CAPACITY[mode])
                .map(id => fleet?.unitsById?.[id]).filter(unit => unit && unit.type === mode)
                .map(unit => ({ id: unit.id, type: unit.type, state: unit.state, hull: unit.hull,
                    maxHull: DRONE_TYPES[unit.type].maxHull,
                    position: unit.position?.slice() ?? null, velocity: unit.velocity?.slice() ?? null,
                    rotation: unit.rotation?.slice() ?? null,
                    cutProgress: unit.job ? unit.job.cutTime / unit.job.cutSeconds : 0,
                    payload: unit.payload ? { ...unit.payload } : null }));
            return { bayId, mode, pendingMode: bay?.pendingMode, units, operational: units.filter(unit => unit.hull > 0 && unit.state !== 'destroyed').length };
        });
        let running = 0, recalling = 0, inboundCargo = 0;
        for (const unit of Object.values(fleet?.unitsById ?? {})) {
            if (unit.type !== 'mining' || unit.state === 'destroyed') continue;
            if (['launching', 'outbound', 'mining'].includes(unit.state)) running++;
            if (['returning', 'docking'].includes(unit.state)) recalling++;
            inboundCargo += unit.payload?.units ?? 0;
        }
        return { phase: fleet?.controller?.phase ?? 'idle', running, recalling,
            operational: bays.filter(bay => bay.mode === 'mining').reduce((sum, bay) => sum + bay.operational, 0),
            target: fleet?.controller?.targetNodeKey ?? null, targetId: this.miningDroneContext?.node?.id ?? null,
            stopReason: fleet?.controller?.stopReason ?? null, inboundCargo,
            reservedMass: fleet ? miningReservedMass(fleet) : 0, pdcPolicy: this.dronePdcPolicy(), bays };
    }
    miningDroneHud() {
        const action = this.miningDroneActionState();
        const drones = this.droneFleetSummary();
        return { ...drones, pdc: this.pdcDroneHud(drones.bays), action, readout: this.utilityReadout || action.label,
            remaining: this.miningDroneContext?.node?.remaining ?? null,
            distance: Number.isFinite(this.miningDroneContext?.distance) ? this.miningDroneContext.distance : null,
            workPoint: this.miningDroneContext?.node ? this.miningDroneContext.workPoint?.position?.slice() ?? null : null };
    }
    dronePdcPolicy(policy) {
        const fleet = this.save?.player?.droneFleet;
        if (policy !== undefined && (!fleet || !droneBayLayoutFor(this.save.player.shipId).length
            || (policy !== 'defend' && policy !== 'stow'))) return false;
        if (policy === 'defend' && (this.pdcRecallReason === 'hyperdrive' || this.pdcRecallReason === 'system-jump'))
            this.pdcRecallReason = null;
        if (fleet && (policy === 'defend' || policy === 'stow') && fleet.pdcPolicy !== policy) {
            fleet.pdcPolicy = policy;
            if (policy === 'defend') for (const unit of Object.values(fleet.unitsById)) if (unit.type === 'pdc') unit.recallRequested = false;
            this.persistSave?.();
        }
        return fleet?.pdcPolicy === 'stow' ? 'stow' : 'defend';
    }
    setDronePdcPolicy(policy) {
        return this.dronePdcPolicy(policy);
    }
    updateUtilityTool() {
        if (this.save.player.mode === 'mining') {
            this.renderer.setUtilityBeam(false, 'mining', this.save.player.position);
            if (!this.miningDroneSystem || (this.save.player.droneFleet?.controller?.phase ?? 'idle') === 'idle')
                this.utilityReadout = this.miningDroneActionState().label;
            return;
        }
        // Salvage is released by weapon impacts, not a beaming tool.
        this.renderer.setUtilityBeam(false, this.save.player.mode, this.save.player.position);
    }
    // Mining is owned exclusively by the drone transaction system.
    extractAsteroid() { return false; }
    hitSalvageWreck(nodeId, damage, hit, direction) {
        const locker=nodeId===PICKET_LOCKER && this.activeInstanceId===WARDLINE_FIELD && !this.arena;
        const node=locker?(this.minefield.locker??=picketLocker(this.save.world)):this.wreckNodes.find(entry=>entry.id===nodeId && !entry.combatLoot);
        if(!node || node.remaining<=0 || !locker && this.activeInstanceId!==(node.instanceId ?? 'mourning-line') || !(damage>0))return;
        if(locker)node.scanned=this.save.world.scannedNodes.includes(nodeId);
        if(!node.scanned){
            if(this.save.player.currentTargetId===node.id)this.setMonitorStatus(t('Scan this wreck first.'));
            return;
        }
        node.salvageScorched=true;
        if(!node.salvageImpactLocal){
            const local=new THREE.Vector3(...hit).sub(new THREE.Vector3(...node.position)).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...node.rotation)).invert()).divideScalar(node.radius*1.6);
            node.salvageImpactLocal=local.toArray();
            (this.save.world.salvageImpactFaces??={})[node.id]=node.salvageImpactLocal;
        }
        if(this.save.world.time >= (node.salvageDustAfter ?? 0)){
            this.renderer.spawnSalvageImpact?.(hit,node.position);
            node.salvageDustAfter=this.save.world.time+.25;
        }
        const quest=getTutorialQuest(this.save);
        const recorder=quest?.stepId==='salvage-black-box' && quest.flags.blackBoxTargetId===node.id && !quest.flags.blackBoxDropId;
        let accumulated=(this.extractionCarry.get(node.id)??0)+damage*(this.playerStats().salvageRate??1);
        const threshold=30;
        if(accumulated<threshold){this.extractionCarry.set(node.id,accumulated);return;}
        this.lastExtractionAt=this.save.world.time;
        this.seenWorkingUntil=this.save.world.time+SEEN_WORKING_SECONDS;
        const shotLength=Math.hypot(direction.x,direction.y,direction.z)||1;
        const lateral=this.tmpSalvageLateral??=new THREE.Vector3();
        lateral.set(-direction.z,0,direction.x);
        if(lateral.lengthSq()<1e-6)lateral.set(1,0,0);
        lateral.normalize();
        let released=0,lastDrop;
        while(accumulated>=threshold && node.remaining>0 && released<4){
            accumulated-=threshold;released++;
            const claim=this.activeSalvageClaim(node.id);
            if(claim)claim.salvagePickupAccounting=true;
            const rng=seededRandom(`${this.save.world.seed}:salvage-drop:${node.id}:${node.remaining}`);
            const commodity=recorder||claim||rng()>=.25?node.salvage:'scrap';
            const serial=this.save.world.lootShipCounter=(this.save.world.lootShipCounter??0)+1;
            const id=`wreck-salvage-${serial}`,entry={id:`${id}-cargo`,kind:'cargo',commodity,quantity:1,sourceNodeId:node.id,...(claim?{sourceClaimId:claim.id}:{}),...(recorder&&released===1?{tutorialRecorder:true}:{})};
            const offset=3.5+released*1.6;
            const spread=(rng()-.5)*2;
            const position=[hit[0]-direction.x/shotLength*offset+lateral.x*spread,hit[1]-direction.y/shotLength*offset+lateral.y*spread,hit[2]-direction.z/shotLength*offset+lateral.z*spread];
            const drop={id,name:`${node.name} — ${t('Loot')}`,position,velocity:[-direction.x/shotLength*7+lateral.x*spread,-direction.y/shotLength*7+lateral.y*spread,-direction.z/shotLength*7+lateral.z*spread],driftActive:true,salvageDrift:true,radius:3,systemId:this.save.player.systemId,instanceId:this.activeInstanceId,contents:[entry],scanned:true};
            lastDrop=drop;
            this.save.world.combatWrecks??={};this.save.world.combatWrecks[id]=drop;
            const live=combatWreckNode(drop);this.wreckNodes.push(live);this.renderer.addCombatLootNode?.(live);
            node.remaining=Math.max(0,node.remaining-1);this.save.world.depletedWrecks[node.id]=node.remaining;
            if(entry.tutorialRecorder){quest.flags.blackBoxDropId=id;if(this.tutorialMaySelectTarget())this.applyTarget({kind:'wreck',id,position,name:t('BLACK BOX SIGNAL')});break;}
        }
        this.extractionCarry.set(node.id,Math.min(accumulated,threshold-.001));
        if(released){
            if(!node.salvageDamaged){node.salvageDamaged=true;this.obstacleGridBuiltAt=-Infinity;}
            this.renderer.spawnSalvageRelease?.(hit,direction,released);
            this.audio.play('salvage',.6);
            this.setOwnMonitorStatus(t('CARGO RELEASED'),1600,t('CARGO FREE'));
        }
        this.triggerSalvageAmbush(node);
        if(node.remaining<=0){
            if(node.salvage==='electronics'||node.salvage==='arms')this.recoverWreckEquipment(node,lastDrop);
            if(this.save.player.currentTargetId===node.id)this.setMonitorStatus(t('WRECK STRIPPED'));
            this.obstacleGridBuiltAt=-Infinity;
        }
        this.persistSave();
    }
    strikeGoldPocket(node) {
        const rng = seededRandom(`${this.save.world.seed}:gold-pocket:${node.id}`);
        if (rng() >= GOLD_POCKET_CHANCE)
            return;
        const amount = randomInt(rng, GOLD_POCKET_MIN, GOLD_POCKET_MAX);
        const space = Math.max(0, Math.floor(cargoFree(this.save.player) / COMMODITIES.gold.mass));
        const grant = Math.min(amount, space);
        if (amount > grant) this.spawnPickup('gold', this.save.player.position, 'mining', amount - grant);
        if (grant <= 0) {
            this.ui.pushEvent(t('GOLD FOUND · Free cargo space to collect it'), 'success', 5600, t('GOLD POCKET'));
            return;
        }
        this.save.player.cargo.gold = (this.save.player.cargo.gold ?? 0) + grant;
        this.ui.queueSpacePickup?.({kind:'cargo',commodity:'gold',quantity:grant});
        this.ui.pushEvent(t('Gold pocket struck: +{amount} GOLD.', { amount: grant }), 'success', 5600, t('GOLD POCKET'));
        this.audio.play('reward', 1);
    }
    recordExtractionProgress(source, amount) {
        if (source === 'mining') {
            this.save.player.stats.mined += amount;
            const rankMessage = awardCareerProgress(this.save, 'mining', 1, 'independents');
            if (rankMessage)
                this.ui.pushEvent(rankMessage, 'success', 5000, t('RANK ADVANCED'));
        }
        else {
            this.save.player.stats.salvaged += amount;
            const rankMessage = awardCareerProgress(this.save, 'salvage', 1, 'independents');
            if (rankMessage)
                this.ui.pushEvent(rankMessage, 'success', 5000, t('RANK ADVANCED'));
        }
    }
    activeMiningClaim(nodeId) {
        return this.save.activeMissions.find((mission) => mission.kind === 'mining' && mission.claimNodeId === nodeId);
    }
    activeMiningClaims() {
        return this.save.activeMissions.filter((mission) => mission.kind === 'mining' && mission.claimNodeId);
    }
    activeSalvageClaim(nodeId) {
        return this.save.activeMissions.find((mission) => mission.kind === 'salvage' && mission.targetNodeId === nodeId);
    }
    activeSalvageClaims() {
        return this.save.activeMissions.filter((mission) => mission.kind === 'salvage' && mission.targetNodeId);
    }
    claimNodePosition(nodeId) {
        const live = this.asteroids.find((node) => node.id === nodeId);
        if (live)
            return live.position;
        const mission = this.activeMiningClaim(nodeId);
        if (mission?.claimPosition)
            return mission.claimPosition;
        // Legacy claim without a stored position: derive it from the seeded field.
        const node = generateAsteroidField(this.save.world.seed, this.save.world.depletedAsteroids, this.save.world.scannedNodes).find((entry) => entry.id === nodeId);
        return node?.position;
    }
    recordClaimMining(nodeId, amount) {
        // Ore cut from a staked rock advances that contract's manifest. This is
        // the only way a claim completes — bought ore never moves the needle.
        let fulfilled;
        for (const mission of this.save.activeMissions) {
            if (mission.kind !== 'mining' || mission.claimNodeId !== nodeId)
                continue;
            const before = mission.mined ?? 0;
            mission.mined = Math.min(mission.quantity, before + amount);
            if (before < mission.quantity && mission.mined >= mission.quantity)
                fulfilled = mission;
        }
        if (fulfilled)
            this.ui.pushEvent(t('Claim met: {claim} is dry. Return the ore to {station}.', { claim: fulfilled.claimName ?? fulfilled.claimNodeId, station: LOCATIONS[fulfilled.destination].name }), 'success', 6200, t('CLAIM COMPLETE'));
        if (this.activeMiningClaim(nodeId))
            this.triggerClaimDispute(nodeId);
    }
    recordClaimSalvage(nodeId, amount, claimId) {
        let fulfilled;
        for (const mission of this.save.activeMissions) {
            if (mission.kind !== 'salvage' || mission.targetNodeId !== nodeId || claimId && mission.id !== claimId)
                continue;
            const before = mission.salvaged ?? 0;
            mission.salvaged = Math.min(mission.quantity, before + amount);
            if (before < mission.quantity && mission.salvaged >= mission.quantity)
                fulfilled = mission;
        }
        if (fulfilled) {
            this.ui.pushEvent(t('Recovery complete: {wreck}. Return the components to {station}.', {
                wreck: fulfilled.targetName ?? fulfilled.targetNodeId,
                station: LOCATIONS[fulfilled.destination].name,
            }), 'success', 6200, t('SALVAGE COMPLETE'));
        }
    }
    triggerClaimDispute(nodeId) {
        const node = this.asteroids.find((entry) => entry.id === nodeId);
        if (node?.combatLoot || isTutorialGuided(this.save) || this.arena || this.activeRace
            || !this.careerFrigateEncounterOpen()) return;
        // A staked rock occasionally draws a rival prospector who contests the
        // seam mid-cut. Seeded per node and gated to fire once per claim, so the
        // same rock disputes the same way every career.
        if (this.claimDisputesTriggered.has(nodeId))
            return;
        const mission = this.activeMiningClaim(nodeId);
        // The rival doesn't contest the rock the moment the first ore comes off
        // the seam: they only move once the pilot has actually cut into it.
        if (!mission || (mission.mined ?? 0) < CLAIM_DISPUTE_AFTER_UNITS)
            return;
        const rng = seededRandom(`${this.save.world.seed}:claim-dispute:${nodeId}`);
        if (rng() > CLAIM_DISPUTE_CHANCE * this.careerRegionAt().piratePressure * this.combatEncounterScale())
            return;
        this.claimDisputesTriggered.add(nodeId);
        const spawnPosition = node ? this.claimDisputePosition(node, rng) : this.encounterPosition(rng, 150);
        const rival = this.spawnShip('miner', spawnPosition,undefined,undefined,undefined,{voiceGroup:'stock-claimant'});
        rival.hostile = true;
        rival.authorizedTarget = true;
        rival.bountyValue = 0;
        this.stageHunterGroup(rival, [], { forceTrack: true });
        this.sayPilotLine(rival, CLAIM_DISPUTE_LINES[Math.floor(rng() * CLAIM_DISPUTE_LINES.length)]);
        this.ui.pushEvent(t('Claim dispute: a rival prospector contests {claim}.', { claim: mission?.claimName ?? t('your staked rock') }), 'warning', 5600, t('CLAIM DISPUTED'));
        this.audio.play('threat');
        this.threatAcquireTarget();
    }
    claimDisputePosition(node, rng) {
        // Spawn the rival just outside the rock's collision envelope so they
        // arrive beside the seam instead of materializing inside it.
        const direction = new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.4, rng() - 0.5).normalize();
        return tuple(this.visibleSpawnPosition(vec(node.position).addScaledVector(direction, asteroidCollisionRadius(node) + 90)));
    }
    recoverWreckEquipment(node, drop) {
        const rng = seededRandom(`${this.save.world.seed}:wreck-equipment:${node.id}`);
        // Tech wrecks can surface an intact module, but the roll stays low so
        // the event is genuinely rare (only ~half of wrecks are tech).
        if (rng() > 0.08)
            return;
        const candidates = OUTFIT_ITEM_IDS.filter((id) => !['pulse-cannon', 'gauss-cannon', 'seeker-launcher'].includes(id));
        if (!candidates.length || !drop || this.arena)
            return;
        const equipmentId = pick(rng, candidates);
        const item=rollEquipmentRecord(equipmentId,rng,1);
        if(!item)return;
        drop.contents.push({id:item.id,kind:'equipment',item:{...item,location:{kind:'wreck'}}});
        const live=this.wreckNodes.find(entry=>entry.id===drop.id);
        if(live){live.remaining+=1;live.lootRarity=highestLootRarity(drop.contents);}
    }
    triggerSalvageAmbush(node) {
        if (isTutorialGuided(this.save) || this.arena || this.activeRace
            || !this.careerFrigateEncounterOpen())
            return;
        if (this.salvageAmbushTriggered.has(node.id))
            return;
        // The ambush waits for the pilot to commit: the first beaming frame
        // arms a short delay, and the roll only happens once the beam has been
        // running that long (while the wreck still has recoveries). So the
        // pirates arrive mid-salvage, having watched the work, not on the
        // first spark of the beam.
        if (node.ambushEligibleAt === undefined) {
            node.ambushEligibleAt = this.save.world.time + SALVAGE_AMBUSH_DELAY;
            return;
        }
        if (this.save.world.time < node.ambushEligibleAt)
            return;
        const rng = seededRandom(`${this.save.world.seed}:salvage-ambush:${node.id}`);
        const region = this.careerRegionAt();
        // Claim-jumpers chase value, not wrecks: the hold's remaining worth
        // (commodity price × recoveries left) sets the odds. Cheap scrap draws
        // no one; the richest arms wreck tops out at 50%.
        const worth = COMMODITIES[node.salvage].basePrice * node.remaining;
        const span = SALVAGE_AMBUSH_MAX_WORTH - SALVAGE_AMBUSH_FLOOR_WORTH;
        const ambushChance = clamp(((worth - SALVAGE_AMBUSH_FLOOR_WORTH) / span) * SALVAGE_AMBUSH_MAX_CHANCE, 0, SALVAGE_AMBUSH_MAX_CHANCE)
            * region.piratePressure * this.combatEncounterScale() * (1 - this.policePresence(vec(this.save.player.position)));
        if (rng() > ambushChance)
            return;
        this.salvageAmbushTriggered.add(node.id);
        const player = vec(this.save.player.position);
        const lead = this.spawnCareerRaider('pirate', tuple(this.visibleSpawnPosition(player.clone().add(new THREE.Vector3(90, 20, -75)))), region, rng);
        const escorts = [];
        // The richest holds rate a two-ship team: the second pirate's odds
        // ramp across the escort worth band instead of cutting in at a hard
        // threshold.
        const escortSpan = SALVAGE_AMBUSH_ESCORT_MAX_WORTH - SALVAGE_AMBUSH_ESCORT_MIN_WORTH;
        const escortChance = clamp((worth - SALVAGE_AMBUSH_ESCORT_MIN_WORTH) / escortSpan, 0, 1);
        const teamSize = careerGroupSize(region, rng);
        for (let i=1;i<teamSize;i++) if (rng() < escortChance) {
            const escort = this.spawnCareerRaider('escort', tuple(this.visibleSpawnPosition(player.clone().add(new THREE.Vector3(-75-i*18, -15, -95-i*24)))), region, rng);
            escorts.push(escort);
        }
        this.stageHunterGroup(lead, escorts, { forceTrack: true });
        // Claim-jumpers want the salvage, not a fight: if the pilot has already
        // pulled cargo from the wreck they open with a demand for it; otherwise
        // there is nothing to shake down and they attack immediately.
        const demand = this.salvageMugDemand(node, lead);
        if (demand) {
            this.beginMug(lead, escorts, demand, {
                lines: SALVAGE_DEMAND_LINES,
                sensor: t('Claim-jumpers inbound — they are hailing you.'),
                event: t('Standoff: drop the salvage or fight.'),
            });
        }
        else {
            this.ui.pushEvent(t('Salvage claim challenged: hostile drives inbound.'), 'danger', 5200, t('CLAIM DISPUTED'));
        }
        this.threatAcquireTarget();
        this.audio.play('threat');
    }
    spawnPickup(commodity, origin, source, amount = 1) {
        const rng = seededRandom(`${this.save.world.seed}:pickup:${++this.pickupCounter}:${this.save.world.time}`);
        const offset = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize().multiplyScalar(2.2 + rng() * 2.5);
        const slot = this.pickupStore.alloc();
        const originPos = this.tmpP0.copy(vec(origin)).add(offset);
        this.pickupStore.setPos(slot, originPos.x, originPos.y, originPos.z);
        const speed = source === 'mining' ? 2 : 5;
        this.pickupStore.setVel(slot, offset.x*speed/offset.length(), offset.y*speed/offset.length(), offset.z*speed/offset.length());
        this.pickupStore.snapshot(slot);
        const pickup = {
            id: `pickup-${this.pickupCounter}`,
            commodity,
            slot,
            amount,
            source,
            life: 140,
        };
        this.pickups.push(pickup);
        return pickup;
    }
    updatePickups(dt) {
        const player = vec(this.save.player.position, this.tmpP1);
        const range = this.playerStats().lootRange ?? 0;
        const enabled = lootCollectionEnabled(this);
        const decay = Math.exp(-1.25 * dt), travel = (1 - decay) / 1.25;
        for (const pickup of this.pickups) {
            pickup.life -= dt;
            const position = this.pickupStore.getPos(pickup.slot, this.tmpP0);
            const velocity = this.pickupStore.getVel(pickup.slot, this.tmpP4);
            position.addScaledVector(velocity, travel);
            velocity.multiplyScalar(decay);
            if (velocity.lengthSq() < .0009) velocity.set(0, 0, 0);
            this.pickupStore.setPosV(pickup.slot, position);
            this.pickupStore.setVelV(pickup.slot, velocity);
            const canCollect = this.save.world.time >= (pickup.collectAfter ?? 0);
            if (enabled && canCollect && pickup.life > 0 && this.save.world.time >= (pickup.retryCollectionAt??0)) {
                const point = this.tmpP2.set(position.x,position.y,position.z);
                // Reuse a fixed tuple for range checks; never share a scratch
                // vector with the live player position or entity-store writes.
                const target = this.lootPickupPoint ??= [0,0,0];
                target[0]=point.x;target[1]=point.y;target[2]=point.z;
                if(lootInReach(this,target,range,true)) {
                    const amount=pickup.amount;
                    this.collectPickup(pickup);
                    if(pickup.life>0)pickup.retryCollectionAt=this.save.world.time+.5;
                    if((pickup.life<=0||pickup.amount<amount) && range>0)
                        this.renderer.showCombatBeam?.('loot-collector-cargo',player,point,0x74d5c4,this.save.player);
                }
            }
        }
        updateCombatLoot(this,dt);
    }

    collectPickup(pickup) {
        if (pickup.life <= 0)
            return;
        if (pickup.distressSurvivor) {
            // A survivor pod is mission cargo: it reserves one unit of hold
            // space now and is paid out by the normal docking flow.
            if (cargoFree(this.save.player) < 1) {
                this.setOwnMonitorStatus(t('CARGO FULL'));
                return;
            }
            this.save.player.sealedCargo ??= [];
            this.save.player.sealedCargo.push({
                missionId: `distress-survivor-${pickup.id}`,
                label: distressText(['Überlebende', 'Survivors']),
                units: 1, mass: 1,
            });
            const active=this.save.world.distress?.active;
            if(active&&active.id===pickup.distressEventId){
                active.survivors.rescued=Math.min(active.survivors.total,active.survivors.rescued+1);
                active.progress.lastProgressAt=this.save.world.time;
                this.setDistressMonitor(active);
            }
            pickup.life = 0;
            this.setOwnMonitorStatus('+1 ' + distressText(['ÜBERLEBENDER', 'SURVIVOR']));
            this.audio.play('pickup', 0.7);
            this.persistSave();
            return;
        }
        if (pickup.commodity === 'credits') {
            // A surrendered pilot's transfer: credits, straight to the wallet —
            // no cargo space involved.
            this.save.player.credits += pickup.amount;
            recordSortieCredit(this.save, pickup.amount, 'pickups');
            pickup.life = 0;
            this.setOwnMonitorStatus(`+${formatCredits(pickup.amount)}`);
            return;
        }
        const amount=Math.min(pickup.amount,Math.floor((cargoFree(this.save.player)+.001)/COMMODITIES[pickup.commodity].mass));
        if (amount < 1) {
            // The HOLD cell on the own-ship monitor flashes CARGO FULL (it's
            // already red while full), so the pickup hint needs no toast.
            this.setOwnMonitorStatus(t('CARGO FULL'));
            return;
        }
        this.save.player.cargo[pickup.commodity] = (this.save.player.cargo[pickup.commodity] ?? 0) + amount;
        this.ui.queueSpacePickup?.({kind:'cargo',commodity:pickup.commodity,quantity:amount});
        pickup.amount -= amount;
        if(pickup.amount<=0)pickup.life = 0;
        this.handleTutorialEvent('cargo-collected',{tutorialCargo:Boolean(pickup.tutorialCargo)});
        this.audio.play('pickup', 0.7);
        if (pickup.source === 'mining') {
            this.save.player.stats.mined += amount;
            const rankMessage = awardCareerProgress(this.save, 'mining', 1, 'independents');
            if (rankMessage)
                this.ui.pushEvent(rankMessage, 'success', 5000, t('RANK ADVANCED'));
        }
        else {
            this.save.player.stats.salvaged += amount;
            const rankMessage = awardCareerProgress(this.save, 'salvage', 1, 'independents');
            if (rankMessage)
                this.ui.pushEvent(rankMessage, 'success', 5000, t('RANK ADVANCED'));
        }
        const receipt = t('+{commodity}', { commodity: t(COMMODITIES[pickup.commodity].name.toUpperCase()) });
        this.setOwnMonitorStatus(receipt, 2200, receipt.length <= 16 ? receipt : t('CARGO COLLECTED'));
    }
    // The cockpit has no manual SCAN control anymore: a selected ship, asteroid,
    // or wreck is resolved automatically the moment the ship closes to scan
    // range. Out-of-range status is rendered on the target monitor.
    autoScanTarget() {
        if (this.scanCooldown > 0)
            return;
        const target = this.getTargetRef();
        if(target?.id===PICKET_LOCKER && !this.arena && !this.save.world.scannedNodes.includes(target.id)
            && tupleDistanceSq(this.save.player.position,LOCATIONS[target.id].position)<=this.playerStats().scanRange**2){
            this.save.world.scannedNodes.push(target.id);this.setMonitorStatus(t('RECORDER LOCKER IDENTIFIED'));
            this.persistSave();return;
        }
        if (target?.kind === 'location' && this.save.activeMissions?.some(m => m.kind === 'survey' && m.destination === target.id)) {
            const site = LOCATIONS[target.id];
            if (vec(this.save.player.position).distanceTo(vec(site.position)) <= site.radius + this.playerStats().scanRange) this.scanTarget();
            return;
        }
        if (target?.kind === 'location' && LOCATIONS[target.id]?.scanRouteId) {
            if (!this.save.world.scannedNodes.includes(target.id)) this.scanTarget();
            return;
        }
        if (!target || (target.kind !== 'ship' && target.kind !== 'asteroid' && target.kind !== 'wreck'))
            return;
        const entity = target.kind === 'ship'
            ? this.ships.find((entry) => entry.id === target.id)
            : (target.kind === 'asteroid' ? this.asteroids : this.wreckNodes).find((entry) => entry.id === target.id);
        if (!entity || entity.scanned)
            return;
        // A dark contact can only be resolved inside the dark-detection line,
        // so the auto-scan never reads a ship the sensors can't see.
        if (target.kind === 'ship' && !this.playerSeesShip(entity))
            return;
        const stats = this.playerStats();
        if (this.surfaceDistance(vec(this.save.player.position), target) <= stats.scanRange)
            this.scanTarget();
    }
    scanTarget() {
        if (this.scanCooldown > 0)
            return;
        const target = this.getTargetRef();
        if (!target) {
            this.setMonitorStatus(t('NO SCAN TARGET'));
            return;
        }
        if (target.kind === 'location') {
            const site = LOCATIONS[target.id];
            if (site && this.save.activeMissions?.some(m => m.kind === 'survey' && m.destination === target.id)
                && vec(this.save.player.position).distanceTo(vec(site.position)) <= site.radius + this.playerStats().scanRange) {
                for (const message of completeSiteWork(this.save,'survey',target.id)) this.ui.showToast(message,'success', undefined, t('SURVEY COMPLETE'));
                this.persistSave();
            }
            const routeId = site?.scanRouteId;
            if (routeId && !this.arena && !this.save.world.scannedNodes.includes(target.id)) {
                const route = getRoute(routeId);
                if (!route || !passageOpen(this.save, routeId)) return;
                if (signalScanDistance(site, this.save.player.position) > this.playerStats().scanRange) return;
                this.save.world.scannedNodes.push(target.id);
                const relays = sitesByRoute.get(routeId).map(site => site.id);
                const known = this.save.world.discoveredRouteIds ??= [];
                if (!known.includes(routeId) && relays.length && relays.every(id => this.save.world.scannedNodes.includes(id))) {
                    known.push(routeId);
                    for (const message of completeChartContracts(this.save, routeId)) this.ui.showToast(message, 'success', undefined, t('PASSAGE CHARTED'));
                    const other = route.fromSystemId === this.save.player.systemId ? route.toSystemId : route.fromSystemId;
                    this.ui.pushSensor(t('PASSAGE CHARTED · {system}', {system:SYSTEMS[other].name.toUpperCase()}), 'success', 6500, t('PASSAGE CHARTED'));
                } else this.ui.pushSensor(t('FIX RECORDED · {done}/{total}', {done:relays.filter(id => this.save.world.scannedNodes.includes(id)).length,total:relays.length}), 'info', 5000, t('FIX RECORDED'));
                this.persistSave();
            }
            // Distance for a locked POI now lives on the target monitor heading;
            // the old NAV-database pop-up card is gone.
            this.scanCooldown = 0.35;
            this.audio.play('scan');
            return;
        }
        if (target.kind === 'pickup' || target.kind === 'drone')
            return;
        const stats = this.playerStats();
        const distance = this.surfaceDistance(vec(this.save.player.position), target);
        if (target.kind === 'asteroid' || target.kind === 'wreck') {
            // Locked contacts scan automatically in range; the out-of-range
            // status lives on the target monitor, not a toast for resources.
            if (distance > stats.scanRange)
                return;
        }
        else if (distance > stats.scanRange) {
            this.setMonitorStatus(t('OUT OF RANGE · {current}/{max} km', { current: Math.round(distance), max: stats.scanRange }));
            return;
        }
        else if (target.kind === 'ship') {
            const locked = this.ships.find((entry) => entry.id === target.id);
            // A dark contact can only be resolved inside the dark-detection
            // line; a rock between pilot and target blocks the scan entirely.
            if (!locked || !this.playerSeesShip(locked)) {
                this.setMonitorStatus(t('CONTACT LOST · SIGNAL BLOCKED'));
                return;
            }
        }
        if (target.kind === 'asteroid') {
            const node = this.asteroids.find((entry) => entry.id === target.id);
            node.scanned = true;
            if(node.combatLoot && this.save.world.combatWrecks?.[node.id])this.save.world.combatWrecks[node.id].scanned=true;
            if (!this.save.world.scannedNodes.includes(node.id))
                this.save.world.scannedNodes.push(node.id);
        }
        else if (target.kind === 'wreck') {
            const node = this.wreckNodes.find((entry) => entry.id === target.id);
            node.scanned = true;
            if(this.monitorStatus===t('Scan this wreck first.')){this.monitorStatus='';this.monitorStatusUntil=0;}
            if(node.combatLoot && this.save.world.combatWrecks?.[node.id])this.save.world.combatWrecks[node.id].scanned=true;
            if (!this.save.world.scannedNodes.includes(node.id))
                this.save.world.scannedNodes.push(node.id);
        }
        else {
            const ship = this.ships.find((entry) => entry.id === target.id);
            // The scan result lands on the target monitor's readout line rather
            // than a toast: ordinary contacts flip from UNRESOLVED CONTACT to
            // the pilot profile once ship.scanned is set. Surrendered pilots
            // keep the claim decision separate instead.
            ship.scanned = true;
            ship.identifiedByPlayer = true;
            if (!ship.surrendered && this.deferentialPilot(ship)) {
                // First scan of a spared pilot may pay a favor (wreck tip or
                // market contact); re-scans never re-roll. The ✦ marker already
                // in the readout signals they remember the player.
                if (!ship.favorGiven)
                    this.givePilotFavor(ship);
                ship.favorGiven = true;
            }
        }
        this.handleTutorialEvent('scanned', { kind: target.kind, id: target.id });
        this.scanCooldown = 0.55;
        this.audio.play('scan');
        this.renderer.setTarget(target.kind === 'ship' ? target.id : undefined, target.kind === 'asteroid' ? target.id : undefined, target.kind === 'wreck' ? target.id : undefined);
    }
    // A prize can be boarded: it surrendered, powered down (a pilot still
    // running must be disabled first), is worth a claim and is still in one piece.
    hasCaptureClaim(ship) {
        return Boolean(!this.arena && ship?.surrendered && !ship.claimed && !ship.captured && ship.hull > 0
            && (ship.bountyValue > 0 || ship.missionId || ship.cargoHolds&&ship.engineThrust===0));
    }
    boardable(ship) {
        return this.hasCaptureClaim(ship) && !ship.fleeing;
    }
    // Boarding without a button, like docking: staying within scan range of a
    // prize for BOARDING_SECONDS captures it. The locked target boards first,
    // otherwise the nearest prize in range; flying off pauses the progress.
    updateBoarding(dt) {
        const player = this.save.player;
        // Leaving range (or boarding ending any other way) clears the strip once.
        const stopBoarding = () => { if (this.boardingShipId) this.ui.setObjectiveStrip?.(null); this.boardingShipId = undefined; };
        if (this.arena || player.dockedAt || player.raceReturn || !(player.hull > 0) || !this.ships?.length) { stopBoarding(); return; }
        const range = this.playerStats().scanRange, position = vec(player.position, this.tmpP0);
        let prize, nearest = Infinity;
        for (const ship of this.ships) {
            if (!this.boardable(ship)) continue;
            const distance = this.surfaceDistance(position, { kind: 'ship', id: ship.id, position: ship.position });
            if (distance > range) continue;
            const rank = ship.id === player.currentTargetId ? -1 : distance;
            if (rank < nearest) { nearest = rank; prize = ship; }
        }
        if (!prize) { stopBoarding(); return; }
        if (this.boardingShipId !== prize.id) {
            this.boardingShipId = prize.id;
            this.audio?.play?.('ui', 0.5);
            this.ui.showObjectiveBanner?.({ kicker: t('Boarding'), title: prize.name, line: t('Hold within scan range until the boarding party is aboard.') });
        }
        prize.boardingProgress = Math.min(1, (prize.boardingProgress ?? 0) + dt / BOARDING_SECONDS);
        const percent = Math.round(prize.boardingProgress * 100);
        this.setMonitorStatus(t('BOARDING {percent}%', { percent }), 400);
        this.ui.setObjectiveStrip?.({ name: prize.name, status: t('Boarding {percent}%', { percent }), progress: prize.boardingProgress, tone: 'friendly' });
        if (prize.boardingProgress >= 1) {
            stopBoarding();
            this.ui.showObjectiveBanner?.({ kicker: t('Prize captured'), title: prize.name, line: t('The crew is in custody.'), tone: 'success', ms: 4000 });
            this.claimSurrendered(prize);
        }
    }
    cycleTarget() {
        const candidates = this.targetCandidates();
        if (!candidates.length) {
            this.clearTarget();
            this.setMonitorStatus(t('NO TARGETS IN SENSOR RANGE'));
            return;
        }
        // This is an input gesture, so its idle window uses real elapsed time,
        // independent of simulation speed, pause or frame rate. Keep a stable
        // order through rapid taps; the next burst ranks current distances anew.
        const now = performance.now(), previous = this.targetCycle;
        const live = new Map();
        for (const entry of candidates) {
            const key = `${entry.kind}:${entry.id}`;
            if (!live.has(key)) live.set(key, entry); // highest-priority occurrence wins
        }
        const surrendered = this.ships.some(entry => entry.id === this.save.player.currentTargetId && entry.surrendered);
        const restart = !previous || previous.targetId !== this.save.player.currentTargetId
            || now - previous.selectedAt >= TARGET_CYCLE_WINDOW_MS || now < previous.selectedAt || surrendered;
        let keys = restart ? [...live.keys()] : previous.keys;
        let index = restart ? 0 : (previous.index + 1) % keys.length;
        let next;
        for (let checked = 0; checked < keys.length; checked++, index = (index + 1) % keys.length) {
            next = live.get(keys[index]);
            if (next) break; // destroyed, hidden or otherwise unavailable contacts are skipped
        }
        if (!next) {
            keys = [...live.keys()]; index = 0; next = live.get(keys[0]);
        }
        const cycle = { keys, index, selectedAt: now, targetId: next.id };
        // Mode follows the selected target so the touch pads and radar filters match.
        if (next.kind === 'ship' || next.kind === 'drone')
            this.save.player.mode = 'combat';
        else if (next.kind === 'asteroid')
            this.save.player.mode = 'mining';
        else if (next.kind === 'wreck')
            this.save.player.mode = 'salvage';
        // Selecting a POI as a target also sets it as the hyperdrive nav point.
        if (next.kind === 'location') {
            if (next.remoteDestinationId) {
                const destination = LOCATIONS[next.remoteDestinationId];
                if (destination && this.plotSystemRoute(destination.systemId, destination.id)) {
                    this.targetCycle = cycle;
                    return;
                }
            }
            this.changeNavTarget(next.id);
            this.updateAssetWarmup(true);
        }
        if (next.destinationId) {
            this.changeNavTarget(next.destinationId);
            this.updateAssetWarmup(true);
        }
        // Keeping the nearest lock must not clear its readout or restart the
        // short obstruction grace just because the pilot checked it again.
        if (next.id !== this.save.player.currentTargetId) this.applyTarget(next);
        this.targetCycle = cycle;
        this.handleTutorialEvent('flight-lesson',{id:'target-monitor'});
    }
    targetNearestHostile() {
        // Nearest-hostile selection uses the same track as cycling and reacquisition.
        const nearest = this.ships
            .filter((entry) => entry.hostile && entry.hull > 0 && this.canTargetShip(entry))
            .sort((a, b) => vec(a.position).distanceToSquared(vec(this.save.player.position)) - vec(b.position).distanceToSquared(vec(this.save.player.position)))[0];
        if (!nearest) {
            this.setMonitorStatus(t('NO HOSTILE IN SENSOR RANGE'));
            return;
        }
        this.save.player.mode = 'combat';
        this.applyTarget({ kind: 'ship', id: nearest.id, position: nearest.position, name: nearest.name });
    }
    // When a fresh hostile spawns in while the pilot already has a lock, restart
    // target selection at the top of the hierarchy: the closest hostile takes
    // the reticle (tier 1 beats mission goals and other contacts). No-op with
    // no current lock or no hostile in sensor range.
    threatAcquireTarget() {
        if (!this.save.player.currentTargetId)
            return;
        const player = vec(this.save.player.position);
        const nearest = this.ships
            .filter((entry) => entry.hostile && entry.hull > 0 && this.canTargetShip(entry))
            .sort((a, b) => player.distanceToSquared(vec(a.position)) - player.distanceToSquared(vec(b.position)))[0];
        if (!nearest || nearest.id === this.save.player.currentTargetId)
            return;
        this.save.player.mode = 'combat';
        this.applyTarget({ kind: 'ship', id: nearest.id, position: nearest.position, name: nearest.name });
    }
    // Pickup labels: a commodity name for cargo crates, CREDITS for a
    // surrendered pilot's transfer.
    pickupLabel(pickup) {
        if (pickup.distressSurvivor) return distressText(['RETTUNGSKAPSEL', 'SURVIVOR POD']);
        return pickup.commodity === 'credits' ? t('CREDITS') : t(COMMODITIES[pickup.commodity].name);
    }
    pickupDetail(pickup) {
        if (pickup.distressSurvivor) return '1 POD';
        return pickup.commodity === 'credits' ? formatCredits(pickup.amount) : `${pickup.amount} ${t('UNITS')}`;
    }
    targetableRepairDrone(id) {
        const unit = this.npcDroneUnits?.[id];
        if (unit?.targetable && unit.hull > 0 && unit.position && unit.state !== 'stowed' &&
            tupleDistanceSq(unit.position, this.save.player.position) <= this.playerStats().radarRange ** 2) return unit;
    }
    droneContact(unit) {
        return {kind:'drone', id:unit.id, position:unit.position, name:t('Repair Drone')};
    }
    targetCandidates() {
        const player = vec(this.save.player.position);
        const stats = this.playerStats();
        const byDistance = (a, b) => player.distanceToSquared(vec(a.position)) - player.distanceToSquared(vec(b.position));
        // Ships resolve through the staged sensor gate: live identities gain
        // threat-aware early warning, while dark ships need a stable signature
        // track. A current lock remains in the cycle during its short cover
        // grace so it is not silently replaced mid-fight.
        const shipSeen = (entry) => this.canTargetShip(entry);
        // Tier 1 — opponents: hostile ships the pilot can resolve, closest first.
        const opponents = this.ships
            .filter((entry) => entry.hostile && entry.hull > 0 && shipSeen(entry))
            .sort(byDistance)
            .map((entry) => ({ kind: 'ship', id: entry.id, position: entry.position, name: entry.name }));
        // Tier 2 — mission goals: the thing each active contract points at (the
        // warrant target ship, or the destination POI to fly to).
        const goals = [];
        const tutorialTarget = this.tutorialFieldTarget();
        if (tutorialTarget) goals.push(tutorialTarget);
        for (const mission of this.save.activeMissions) {
            if (mission.kind === 'bounty') {
                const target = this.ships.find((entry) => entry.missionId === mission.id && !entry.claimed && !entry.captured && entry.hull > 0);
                // Warrant ships are still ships: they follow the visibility
                // gate. Only POIs stay selectable at any distance.
                if (target && shipSeen(target))
                    goals.push({ kind: 'ship', id: target.id, position: target.position, name: target.name });
                // Before the warrant ship is spawned, the goal is the POI to
                // fly to — so target cycling still points you somewhere.
                else if (mission.targetZone && Object.prototype.hasOwnProperty.call(LOCATIONS, mission.targetZone)) {
                    const location = LOCATIONS[mission.targetZone];
                    goals.push({ kind: 'location', id: mission.targetZone, position: location.position, name: location.name });
                }
            }
            else if (mission.kind === 'mining') {
                // A claim contract points at the rock until it's dry, then at the
                // return dock. Before the pilot reaches the Shattered Crown the goal is
                // the field itself, so target cycling still gives a fly-to point.
                const doneMining = (mission.mined ?? 0) >= mission.quantity;
                if (doneMining || !mission.claimNodeId) {
                    const destination = LOCATIONS[mission.destination];
                    goals.push({ kind: 'location', id: mission.destination, position: destination.position, name: destination.name });
                }
                else if (this.activeInstanceId === 'shardbelt') {
                    const claim = this.asteroids.find((node) => node.id === mission.claimNodeId && node.remaining > 0);
                    if (claim)
                        goals.push({ kind: 'asteroid', id: claim.id, position: claim.position, name: `Claim: ${mission.claimName ?? claim.id}`, scanned: claim.scanned });
                }
                else {
                    goals.push({ kind: 'location', id: 'shardbelt', position: LOCATIONS.shardbelt.position, name: LOCATIONS.shardbelt.name });
                }
            }
            else if (mission.kind === 'salvage') {
                const doneSalvaging = (mission.salvaged ?? 0) >= mission.quantity;
                if (doneSalvaging || !mission.targetNodeId) {
                    const destination = LOCATIONS[mission.destination];
                    goals.push({ kind: 'location', id: mission.destination, position: destination.position, name: destination.name });
                }
                else if(mission.targetNodeId===PICKET_LOCKER){
                    const site=LOCATIONS[PICKET_LOCKER];
                    goals.push({kind:'location',id:site.id,position:site.position,name:site.name});
                }
                else if (this.activeInstanceId === (mission.targetZone ?? 'mourning-line')) {
                    const wreck = this.wreckNodes.find((node) => node.id === mission.targetNodeId && node.remaining > 0);
                    if (wreck)
                        goals.push({ kind: 'wreck', id: wreck.id, position: wreck.position, name: t('Recovery: {wreck}', { wreck: mission.targetName ?? wreck.name }), scanned: wreck.scanned });
                }
                else {
                    const field = LOCATIONS[mission.targetZone] ?? LOCATIONS['mourning-line'];
                    goals.push({ kind: 'location', id: field.id, position: field.position, name: field.name });
                }
            }
            else if (mission.destination && Object.prototype.hasOwnProperty.call(LOCATIONS, mission.destination)) {
                const location = LOCATIONS[mission.destination];
                goals.push({ kind: 'location', id: mission.destination, position: location.position, name: location.name });
            }
        }
        for (let index = 0; index < goals.length; index += 1) {
            const goal = goals[index];
            if (goal.kind === 'location' && LOCATIONS[goal.id]?.systemId !== this.save.player.systemId)
                goals[index] = this.localNavigationTarget(goal.id) ?? goal;
        }
        // Tier 3 — everything else: traffic, deposits, wrecks, and POIs.
        // Scanned deposits/wrecks cycle before unscanned ones (a scan already
        // invested makes them the priority), then nearest first.
        const others = [];
        for (const id in this.npcDroneUnits) {
            const unit = this.targetableRepairDrone(id);
            if (!unit || this.lineBlocked(player, vec(unit.position), unit.ownerId)) continue;
            const owner = this.ships.find(entry => entry.id === unit.ownerId);
            (owner?.hostile ? opponents : others).push(this.droneContact(unit));
        }
        for (const entry of this.ships)
            if (!entry.hostile && !entry.claimed && !entry.captured && entry.hull > 0 && shipSeen(entry))
                others.push({ kind: 'ship', id: entry.id, position: entry.position, name: entry.name });
        if (this.activeInstanceId === 'shardbelt') {
            for (const node of this.asteroids)
                if (node.remaining > 0 && player.distanceTo(vec(node.position)) - asteroidCollisionRadius(node) < stats.radarRange)
                    others.push({ kind: 'asteroid', id: node.id, position: node.position, name: t(node.tunnelPart ? 'Rock Crown Deposit' : 'Asteroid Deposit'), scanned: node.scanned });
        }
        {
            for (const node of this.wreckNodes)
                if ((node.combatLoot ? node.systemId === this.save.player.systemId : this.activeInstanceId === (node.instanceId ?? 'mourning-line')) && node.remaining > 0 && player.distanceTo(vec(node.position)) - node.radius < stats.radarRange)
                    others.push({ kind: 'wreck', id: node.id, position: node.position, name: node.name, scanned: node.scanned });
        }
        for (const pickup of this.pickups) {
            if (pickup.life <= 0)
                continue;
            const position = tuple(this.pickupStore.getPos(pickup.slot, this.tmpP1));
            if (player.distanceTo(vec(position)) < stats.radarRange)
                others.push({ kind: 'pickup', id: pickup.id, position, name: this.pickupLabel(pickup) });
        }
        for (const id of this.currentNavLocationIds()) {
            if (goals.some((goal) => goal.id === id))
                continue;
            const location = LOCATIONS[id];
            others.push({ kind: 'location', id, position: location.position, name: location.name });
        }
        others.sort((a, b) => Number(Boolean(b.scanned)) - Number(Boolean(a.scanned)) || byDistance(a, b));
        return [...opponents, ...goals, ...others];
    }
    localNavigationTarget(destinationId) {
        const destination = LOCATIONS[destinationId];
        if (!destination)
            return undefined;
        if (destination.systemId === this.save.player.systemId)
            return { kind: 'location', id: destination.id, position: destination.position, name: destination.name };
        const plan = planRoute({systemId:this.save.player.systemId}, destinationId, {discoveredRouteIds:this.save.world.discoveredRouteIds});
        const jumpPoint = LOCATIONS[plan?.nextJumpPointId];
        if (!plan?.ok || !jumpPoint)
            return undefined;
        return {
            kind: 'location',
            id: jumpPoint.id,
            position: jumpPoint.position,
            name: `${destination.name} via ${jumpPoint.name}`,
            remoteDestinationId: destination.id,
        };
    }
    plotSystemRoute(systemId, destinationId = null) {
        if (!hasSystem(systemId))
            return false;
        const plan = planRoute({systemId:this.save.player.systemId}, destinationId ?? {systemId}, {discoveredRouteIds:this.save.world.discoveredRouteIds});
        if (!plan?.ok)
            return false;
        this.save.world.plannedSystemId = systemId;
        this.save.world.plannedDestinationId = destinationId;
        if (plan.hopCount === 0) {
            const localId = destinationId ?? DEFAULT_NAV_LOCATION_BY_SYSTEM[systemId];
            if (localId && LOCATIONS[localId]?.systemId === this.save.player.systemId)
                this.setNav(localId);
            else {
                this.save.world.plannedSystemId = null;
                this.save.world.plannedDestinationId = null;
            }
            this.ui.pushSensor(t('Already in {system}.', { system: SYSTEMS[systemId].name }), 'info', undefined, t('LOCAL SYSTEM'));
            return true;
        }
        const jumpPoint = LOCATIONS[plan.nextJumpPointId];
        if (!jumpPoint)
            return false;
        this.setNav(jumpPoint.id, { preservePlan: true });
        // setNav sees the local jump point. Re-run after the route is fully
        // formed so the final dock, not the gate, is decoded during travel.
        this.updateAssetWarmup(true);
        this.applyTarget({ kind: 'location', id: jumpPoint.id, position: jumpPoint.position, name: jumpPoint.name });
        this.ui.pushSensor(t('Route plotted: {system} · {hops} jump(s) · no travel cost.', {
            system: SYSTEMS[systemId].name,
            hops: plan.hopCount,
        }), 'success', 5200, t('ROUTE SET'));
        return true;
    }
    selectTarget(kind, id, source) {
        if (source === 'automatic' && this.lostTargetId) return;
        if (source === 'tutorial' && !this.tutorialMaySelectTarget()) return;
        let target;
        const tutorialTarget = this.tutorialFieldTarget();
        if (tutorialTarget?.kind === kind && tutorialTarget.id === id) {
            this.changeNavTarget(tutorialTarget.destinationId);
            if (kind === 'asteroid' || kind === 'wreck') this.save.player.mode = kind === 'asteroid' ? 'mining' : 'salvage';
            if (source === 'map') {
                this.updateAssetWarmup(true);
            }
            this.applyTarget(tutorialTarget);
            return true;
        }
        if (kind === 'waypoint') {
            if (this.distressSelect(id)) { if (source === 'map') this.updateAssetWarmup(true); return; }
        }
        if (kind === 'system') {
            const selected = this.plotSystemRoute(id);
            if (selected && source === 'map') this.handleTutorialEvent('map-selected',{kind,id});
            return selected;
        }
        if (kind === 'location') {
            if (!Object.prototype.hasOwnProperty.call(LOCATIONS, id))
                return;
            const locationId = id;
            const location = LOCATIONS[locationId];
            if (!this.locationCharted(location)) return;
            if (location.systemId !== this.save.player.systemId) {
                this.plotSystemRoute(location.systemId, locationId);
                return;
            }
            this.save.world.plannedSystemId = null;
            this.save.world.plannedDestinationId = null;
            this.changeNavTarget(locationId);
            this.updateAssetWarmup(true);
            target = { kind, id: locationId, position: location.position, name: location.name };
        }
        else if (kind === 'ship') {
            const ship = this.ships.find((entry) => entry.id === id && !entry.claimed && !entry.captured && entry.hull > 0);
            if (ship && (this.canTargetShip(ship) || source==='visual' && inGas(this,this.save.player.position) && this.visualVeilTrack(ship))) {
                this.save.player.mode = 'combat';
                target = { kind, id, position: ship.position, name: ship.name };
            }
            else if (ship) {
                this.setMonitorStatus(t('CONTACT TOO WEAK TO LOCK'));
                return;
            }
        }
        else if (kind === 'drone') {
            const unit = this.targetableRepairDrone(id);
            if (unit) {target = this.droneContact(unit); this.save.player.mode = 'combat';}
        }
        else if (kind === 'pickup') {
            const pickup = this.pickups.find((entry) => entry.id === id && entry.life > 0);
            if (pickup) {
                // A crate doesn't force a tool mode: ejected cargo can be
                // scooped in any mode.
                target = { kind, id, position: tuple(this.pickupStore.getPos(pickup.slot, this.tmpP0)), name: this.pickupLabel(pickup) };
            }
        }
        else if (kind === 'asteroid') {
            const node = this.asteroids.find((entry) => entry.id === id && entry.remaining > 0);
            if (node && this.activeInstanceId === 'shardbelt') {
                this.save.player.mode = 'mining';
                target = { kind, id, position: node.position, name: t(node.tunnelPart ? 'Rock Crown Deposit' : 'Asteroid Deposit') };
            }
            else {
                // Out of sensor range or not in the field yet: the claim lives in
                // the Shattered Crown, so lock a jump vector to the field. Once there,
                // the claim marker re-resolves to the actual rock.
                const claim = this.activeMiningClaim(id);
                if (claim) {
                    this.changeNavTarget('shardbelt');
                    this.ui.pushSensor(t('NAV set: The Shattered Crown — {claim} vector locked.', { claim: claim.claimName ?? t('claim') }), 'info', undefined, t('NAV SET'));
                    target = { kind: 'location', id: 'shardbelt', position: LOCATIONS.shardbelt.position, name: LOCATIONS.shardbelt.name };
                }
            }
        }
        else if (kind === 'gate' || kind === 'raceGate') {
            // Race checkpoint: a mission anchor, lockable at any distance while
            // an entry is live (see raceGateById). No tool-mode change.
            const gateTarget = this.raceGateTarget(id);
            if (gateTarget)
                target = gateTarget;
        }
        else {
            const node = this.wreckNodes.find((entry) => entry.id === id && (entry.remaining > 0 || !entry.combatLoot));
            if (node && (node.combatLoot ? node.systemId === this.save.player.systemId : this.activeInstanceId === (node.instanceId ?? 'mourning-line'))) {
                this.save.player.mode = 'salvage';
                target = { kind, id, position: node.position, name: node.name };
            }
        }
        if (!target) {
            this.setMonitorStatus(t('TARGET NO LONGER AVAILABLE'));
            return;
        }
        this.applyTarget(target);
        if (source === 'map') this.handleTutorialEvent('map-selected',{kind,id});
        // Locked contacts resolve automatically on the next sim step via
        // autoScanTarget, so selection needs no manual scan gate here.
    }
    applyTarget(target) {
        this.capitalSubtarget = undefined;
        this.lostTargetId = undefined;
        // Map/world selection or an automatic lock starts a new cycle gesture.
        this.targetCycle = undefined;
        if(this.autopilot&&this.hyperdriveWaypoint&&target.id!==this.hyperdriveWaypoint.id)this.disengageHyperdrive();
        this.save.player.currentTargetId = target.id;
        if (target.kind === 'ship') {
            const ship = this.ships.find((entry) => entry.id === target.id);
            if (ship) {
                this.save.player.mode = 'combat';
                ship.playerLockOccludedUntil = undefined;
            }
        }
        // A fresh lock supersedes the previous target's transient readout
        // (DEPOSIT EXHAUSTED / WRECK STRIPPED) instead of letting it linger
        // over the new target for its full display window.
        this.monitorStatus = '';
        this.monitorStatusUntil = 0;
        // A fresh lock also clears a lingering clip-flash from the previous hull.
        this.targetClipUntil = 0;
        this.renderer.setTarget(target.kind === 'ship' ? target.id : undefined, target.kind === 'asteroid' ? target.id : undefined, target.kind === 'wreck' ? target.id : undefined, target.kind === 'location' ? target.id : undefined, target.kind === 'pickup' ? target.id : undefined);
        // No selection pop-up: the target monitor already shows the lock, and
        // the distance readout lives in its heading (below the label row).
        this.audio.play('targetCycle');
    }
    clearTarget() {
        this.lostTargetId = undefined;
        this.rackLocks?.clear();
        this.rackProgress = 0;
        this.targetCycle = undefined;
        if(this.autopilot&&this.hyperdriveWaypoint)this.disengageHyperdrive();
        this.save.player.currentTargetId = undefined;
        this.renderer.setTarget();
    }
    // A firing lock tolerates a brief obstruction, then breaks to the existing
    // last-known contact. Cover therefore matters in a fight without making a
    // one-frame pebble flicker the target on and off.
    maintainTargetLock() {
        const id = this.save.player.currentTargetId;
        if (!id) {
            if (!this.lostTargetId) return;
            const ship = this.ships.find(entry => entry.id === this.lostTargetId);
            if (!ship || ship.hull <= 0 || ship.captured || ship.claimed || ship.surrendered || ship.poweredDown
                || (this.lostTargetWasHostile && !ship.hostile) || ship.stationDock?.phase === 'docked') {
                this.lostTargetId = undefined;
            } else if (this.save.world.time >= (this.targetReacquireAfter ?? 0) && this.canTargetShip(ship)) {
                this.targetReacquireAfter = this.save.world.time + TARGET_REACQUIRE_INTERVAL;
                this.applyTarget({kind:'ship', id:ship.id, position:ship.position, name:ship.name});
            }
            return;
        }
        this.lostTargetId = undefined;
        // Known mission coordinates survive beyond the sensor horizon, as race
        // gathering markers do. Scanning and extraction still require range.
        if (id === this.tutorialFieldTarget()?.id || id === this.explorationWaypoint()?.id || id === this.distressWaypoint()?.id) return;
        const stats = this.playerStats();
        const player = vec(this.save.player.position);
        const ship = this.ships.find((entry) => entry.id === id && entry.hull > 0);
        if (ship) {
            const shipPosition = vec(ship.position, this.tmpRadarPos);
            const distance = player.distanceTo(shipPosition);
            if (ship.jumpPursuit || distance > this.lockTrackedRange(ship)) {
                if(this.deckWeather && ship.deckHidden)this.deckWeather.selectedLocksLost++;
                this.dropTargetLock(ship);
                return;
            }
            if (this.lineBlocked(player, shipPosition, ship.id)) {
                if (ship.playerLockOccludedUntil === undefined)
                    ship.playerLockOccludedUntil = this.save.world.time + OCCLUSION_TRACK_SECONDS;
                if (this.save.world.time >= ship.playerLockOccludedUntil)
                    this.dropTargetLock(ship);
            }
            else {
                ship.playerLockOccludedUntil = undefined;
            }
            return;
        }
        // Anchored targets (deposits, wrecks, pickups) hold only while they're
        // inside the sensor horizon: flying away drops the lock so the marker
        // doesn't linger on the map. Depletion already clears via getTargetRef.
        const asteroid = this.asteroids.find((entry) => entry.id === id && entry.remaining > 0);
        if (asteroid && this.activeInstanceId === 'shardbelt' && player.distanceTo(vec(asteroid.position)) > stats.radarRange) {
            this.clearTarget();
            return;
        }
        const wreck = this.wreckNodes.find((entry) => entry.id === id && (entry.remaining > 0 || !entry.combatLoot));
        if (wreck && (wreck.combatLoot || this.activeInstanceId === (wreck.instanceId ?? 'mourning-line')) && player.distanceTo(vec(wreck.position)) > stats.radarRange) {
            this.clearTarget();
            return;
        }
        const pickup = this.pickups.find((entry) => entry.id === id && entry.life > 0);
        if (pickup && player.distanceTo(this.pickupStore.getPos(pickup.slot, this.tmpP0)) > stats.radarRange)
            this.clearTarget();
        // Race gates are mission anchors: the lock holds at any distance while
        // the entry is live (endRaceField invalidates it via raceGateTarget).
        if (this.raceGateById(id))
            return;
    }
    dropTargetLock(ship) {
        this.clearTarget();
        this.lostTargetId = ship.id;
        this.lostTargetWasHostile = ship.hostile;
        this.setMonitorStatus(t('CONTACT LOST · LOCK BROKEN'));
    }
    cycleCapitalSubtarget() {
        const ship=this.ships.find(s=>s.id===this.save.player.currentTargetId&&s.capitalMountHull&&s.hull>0);
        if(!ship)return;
        // A ship lock is enough to cycle its known subsystems. Visibility and
        // line of sight govern whether a shot can hit them, not whether the
        // pilot can inspect/select them on the target monitor.
        const mounts=capitalHull(ship).mounts;
        const current=this.capitalSubtarget?.id===ship.id?this.capitalSubtarget.index:-1;
        let index=current+1;
        while(index<mounts.length&&!mounts[index].targetable)index++;
        if(index===mounts.length)index=-1;
        this.capitalSubtarget=index>=0?{id:ship.id,index}:undefined;
    }
    getTargetRef(clearInvalid = true) {
        const id = this.save.player.currentTargetId;
        if (!id)
            return undefined;
        const tutorialTarget = this.tutorialFieldTarget();
        if (tutorialTarget?.id === id) return tutorialTarget;
        const distressTarget = this.distressWaypoint();
        if (distressTarget?.id === id) return distressTarget;
        if (Object.prototype.hasOwnProperty.call(LOCATIONS, id) && LOCATIONS[id].systemId === this.save.player.systemId) {
            const locationId = id;
            const location = LOCATIONS[locationId];
            return { kind: 'location', id: locationId, position: location.position, name: location.name };
        }
        const ship = this.ships.find((entry) => entry.id === id && !entry.claimed && !entry.captured && entry.hull > 0);
        if (ship) {
            const mount=this.capitalSubtarget?.id===id?this.capitalSubtarget.index:undefined;
            if(Number.isInteger(mount)&&capitalHull(ship)?.mounts[mount]?.targetable){
                this.capitalTargetPoint??=new THREE.Vector3();this.capitalTargetTuple??=[];
                return {kind:'ship',id,position:capitalMountPosition(ship,mount,this.capitalTargetPoint).toArray(this.capitalTargetTuple),name:ship.name,mount};
            }
            return { kind: 'ship', id, position: ship.position, name: ship.name };
        }
        const unit = this.targetableRepairDrone(id);
        if (unit) return this.droneContact(unit);
        const pickup = this.pickups.find((entry) => entry.id === id && entry.life > 0);
        if (pickup)
            return { kind: 'pickup', id, position: tuple(this.pickupStore.getPos(pickup.slot, this.tmpP0)), name: this.pickupLabel(pickup) };
        const asteroid = this.asteroids.find((entry) => entry.id === id && entry.remaining > 0);
        if (asteroid && (!clearInvalid || this.activeInstanceId === 'shardbelt')) {
            return { kind: 'asteroid', id, position: asteroid.position, name: asteroid.tunnelPart ? 'Rock Crown Deposit' : 'Asteroid Deposit' };
        }
        const wreck = this.wreckNodes.find((entry) => entry.id === id && (entry.remaining > 0 || !entry.combatLoot));
        if (wreck && (wreck.combatLoot ? wreck.systemId === this.save.player.systemId : !clearInvalid || this.activeInstanceId === (wreck.instanceId ?? 'mourning-line')))
            return { kind: 'wreck', id, position: wreck.position, name: wreck.name, instanceId:wreck.instanceId, combatLoot:Boolean(wreck.combatLoot) };
        const gate = this.raceGateTarget(id);
        if (gate)
            return gate;
        if (clearInvalid)
            this.clearTarget();
        return undefined;
    }
    readyJumpPoint(position = this.save.player.position, destinationId) {
        const px = Number(position?.x ?? position?.[0]);
        const py = Number(position?.y ?? position?.[1]);
        const pz = Number(position?.z ?? position?.[2]);
        if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz))
            return undefined;
        let nearest;
        let nearestDistanceSq = Number.POSITIVE_INFINITY;
        for (const id of this.currentNavLocationIds()) {
            if (destinationId && id !== destinationId)
                continue;
            const jumpPoint = LOCATIONS[id];
            if (jumpPoint?.kind !== 'jump-point')
                continue;
            const dx = px - jumpPoint.position[0];
            const dy = py - jumpPoint.position[1];
            const dz = pz - jumpPoint.position[2];
            const distanceSq = dx * dx + dy * dy + dz * dz;
            const activationRadius = hyperdriveArrivalRadius(jumpPoint) + 0.5;
            if (distanceSq <= activationRadius * activationRadius && distanceSq < nearestDistanceSq) {
                nearest = jumpPoint;
                nearestDistanceSq = distanceSq;
            }
        }
        return nearest;
    }
    jumpPointNormal(jumpPoint, out = this.tmpGateNormal) {
        out.set(jumpPoint.position[0], jumpPoint.position[1], jumpPoint.position[2]);
        if (out.lengthSq() < 0.0001)
            out.set(0, 0, 1);
        return out.normalize();
    }
    disarmGalaxyJump(message) {
        if (!this.armedJumpPointId)
            return false;
        this.armedJumpPointId = null;
        this.armedJumpPointSide = 0;
        this.renderer.setArmedJumpPoint?.();
        if (message)
            this.setHyperdriveStatus(t(message), 2600, t('GATE DISARMED'));
        return true;
    }
    startGalaxyJump(jumpPoint) {
        if(!tutorialGateOpen(this.save)){this.setHyperdriveStatus(t('JUMP GATE CLOSED · REPAIRS IN PROGRESS'),5000, t('GATE CLOSED'));return false;}
        const route = getRoute(jumpPoint.routeId);
        if (!route || !routeAvailable(route,this.save.world.discoveredRouteIds) || !jumpPoint.destinationSystemId || !LOCATIONS[jumpPoint.destinationLocationId])
            return false;
        if (route.kind === 'ungated') {
            if (this.activeRace || driveRecoveryRemaining(this) > 0) return false;
            return this.beginGalaxyGateTransition(jumpPoint);
        }
        if (!this.requestDroneDeparture('arm-gate', jumpPoint.id)) return false;
        const playerPosition = vec(this.save.player.position, this.tmpGateRelative);
        const normal = this.jumpPointNormal(jumpPoint);
        this.armedJumpPointId = jumpPoint.id;
        this.armedJumpPointSide = playerPosition.sub(vec(jumpPoint.position)).dot(normal);
        this.renderer.setArmedJumpPoint?.(jumpPoint.id);
        this.setHyperdriveStatus(t('GATE LIVE · FLY THROUGH THE APERTURE'), 360000, t('GATE READY'));
        this.audio.play('hyperSpool');
        return true;
    }
    beginGalaxyGateTransition(jumpPoint) {
        if(!tutorialGateOpen(this.save)){this.setHyperdriveStatus(t('JUMP GATE CLOSED · REPAIRS IN PROGRESS'),5000, t('GATE CLOSED'));return false;}
        const route = getRoute(jumpPoint.routeId);
        if (!route || !routeAvailable(route,this.save.world.discoveredRouteIds) || !jumpPoint.destinationSystemId || !LOCATIONS[jumpPoint.destinationLocationId])
            return false;
        if (!this.requestDroneDeparture('cross-gate', jumpPoint.id)) return false;
        this.lostTargetId = undefined;
        const jump = {
            routeId: route.id,
            fromSystemId: this.save.player.systemId,
            toSystemId: jumpPoint.destinationSystemId,
            fromLocationId: jumpPoint.id,
            toLocationId: jumpPoint.destinationLocationId,
            startedAt: this.save.world.time,
            completeAt: this.save.world.time + GATE_TRANSITION_SECONDS,
            returnThrottle: this.save.player.throttle,
        };
        this.armedJumpPointId = null;
        this.armedJumpPointSide = 0;
        this.renderer.setArmedJumpPoint?.();
        this.recallMiningDrones('system-jump');
        this.renderer.prefetchStationSystem?.(jump.toSystemId);
        warmAsteroidTerrain(jump.toSystemId, LOCATIONS[jump.toLocationId]?.position);
        this.galaxyJump = jump;
        this.save.world.pendingJump = { ...jump };
        this.save.world.plannedSystemId ??= jump.toSystemId;
        this.hyperdriveReturnThrottle = this.save.player.throttle;
        this.autopilot = true;
        this.hyperdriveFx = 'gate';
        this.hyperdriveSpoolStartedAt = this.save.world.time;
        this.hyperdriveFxUntil = jump.completeAt;
        this.hyperdriveEncounterAt = null;
        this.save.player.velocity = [0, 0, 0];
        this.save.player.angularVelocity = [0, 0, 0];
        this.setHyperdriveStatus(t(route.kind === 'ungated' ? 'UNCHARTED PASSAGE · {system}' : 'GATE TRANSIT · {system} · NO COST', { system: SYSTEMS[jump.toSystemId].name }), 1800, t('JUMP IN PROGRESS'));
        this.audio.play('hyperActive');
        this.persistSave();
        return true;
    }
    checkArmedGalaxyGateCrossing(position) {
        const jumpPoint = LOCATIONS[this.armedJumpPointId];
        if (!jumpPoint || jumpPoint.kind !== 'jump-point' || jumpPoint.systemId !== this.save.player.systemId) {
            this.disarmGalaxyJump();
            return false;
        }
        const normal = this.jumpPointNormal(jumpPoint);
        const relative = this.tmpGateRelative.copy(position).sub(vec(jumpPoint.position));
        const axial = relative.dot(normal);
        const distanceSq = relative.lengthSq();
        const activationRadius = hyperdriveArrivalRadius(jumpPoint);
        if (distanceSq > (activationRadius + 220) * (activationRadius + 220)) {
            this.disarmGalaxyJump('GATE DISARMED · RETURN WITHIN 1 KM');
            return false;
        }
        // Test the complete movement segment, not a dead zone around the gate
        // plane. The old ±1.5 threshold lost ordinary slow crossings: one
        // fixed step could move from +0.08 to -0.07, update the remembered
        // side, and then never satisfy either threshold.
        const previous = this.save.player.prevPosition ?? this.save.player.position;
        const previousX = Number(previous[0]);
        const previousY = Number(previous[1]);
        const previousZ = Number(previous[2]);
        const previousAxial = (previousX - jumpPoint.position[0]) * normal.x
            + (previousY - jumpPoint.position[1]) * normal.y
            + (previousZ - jumpPoint.position[2]) * normal.z;
        const crossedPlane = (previousAxial > 0 && axial <= 0)
            || (previousAxial < 0 && axial >= 0);
        this.armedJumpPointSide = axial;
        if (!crossedPlane)
            return false;
        // Evaluate the aperture at the exact point where the movement segment
        // intersects the plane. This remains correct for both a slow crawl and
        // a high-speed pass that ends well beyond the gate in one step.
        const denominator = previousAxial - axial;
        if (Math.abs(denominator) < 1e-9)
            return false;
        const fraction = clamp(previousAxial / denominator, 0, 1);
        const intersectionX = previousX + (position.x - previousX) * fraction - jumpPoint.position[0];
        const intersectionY = previousY + (position.y - previousY) * fraction - jumpPoint.position[1];
        const intersectionZ = previousZ + (position.z - previousZ) * fraction - jumpPoint.position[2];
        const radialSq = intersectionX * intersectionX + intersectionY * intersectionY + intersectionZ * intersectionZ;
        // Match the visible portal disc and the inner edge of the energized
        // ring: anything that looks like open aperture is traversable.
        const apertureRadius = jumpPoint.radius * 0.515;
        if (radialSq > apertureRadius * apertureRadius) {
            this.setHyperdriveStatus(t('MISSED APERTURE · TURN AND PASS THROUGH THE GATE'), 3200, t('GATE MISSED'));
            this.audio.play('deny');
            return false;
        }
        if (driveRecoveryRemaining(this) > 0) {
            this.setHyperdriveStatus(t('DRIVE RECOVERY · {seconds}s', {seconds:Math.ceil(driveRecoveryRemaining(this))}), 2000, t('DRIVE RECOVERY'));
            this.audio.play('deny');
            return false;
        }
        if (this.activeRace) {
            this.setHyperdriveStatus(t('Finish or abandon the active race before jumping systems.'), 3800, t('RACE ACTIVE'));
            this.audio.play('deny');
            return false;
        }
        return this.beginGalaxyGateTransition(jumpPoint);
    }
    clearCombatDebris(localBoundary = false) {
        if(this.coverSections?.length){
            this.coverSections.length=0;
            this.obstacleGridBuiltAt=-Infinity;
        }
        this.capitalBlastUntil=0;
        if(localBoundary)this.renderer?.retireLocalWrecks?.();
        else this.renderer?.clearEffects?.();
    }
    clearTransientSpace() {
        this.veilSheets=undefined;this.veilSampleAt=0;
        this.clearCombatDebris();
        if (this.pendingFlakBursts) this.pendingFlakBursts.length = 0;
        this.frigateTrafficReady=false;
        if(!this.arena)this.save.world.frigateEncounter=null;
        this.lostTargetId = undefined;
        this.rackLocks?.clear();
        this.rackProgress=0;
        this.shakeStrength=0;
        this.hitTickUntil=0;
        this.nextHitTick=0;
        this.playerDocking = undefined;
        this.localPursuitPrepared=false;
        this.renderer?.clearDrones?.();
        this.pdcAssignments?.clear();
        this.pdcDefenseChannels?.clear();
        this.recallPdcDrones('space-cleared');
        this.pdcLiveThreats?.clear();
        for (const projectile of this.projectiles)
            if (this.projStore.isLive(projectile.slot))
                this.projStore.free(projectile.slot);
        for (const pickup of this.pickups)
            if (this.pickupStore.isLive(pickup.slot))
                this.pickupStore.free(pickup.slot);
        this.projectiles.length = 0;
        this.pickups.length = 0;
        for (const ship of this.ships) this.checkpointCorvette(ship);
        this.ships.length = 0;
        this.capitalSpawnedHomes.clear();
        this.nextCapitalTrafficCheckAt = 0;
        this.marchTraffic = undefined;
        // A system jump can replace one traffic population with another of the
        // same size. Reconcile the empty boundary now so the renderer's steady-
        // count fast path cannot retain meshes from the system we just left.
        this.renderer.syncShips(this.ships);
        this.renderer.syncProjectiles(this.projectiles, this.projStore);
        this.renderer.syncPickups(this.pickups, this.pickupStore);
        this.hyperdriveInterceptIds.clear();
        this.renderer.setTarget();
    }
    spawnJumpPointPirates(route) {
        if (isTutorialGuided(this.save) || this.arena || this.activeRace || this.hyperdriveCooldownRemaining() > 0
            || !this.careerFrigateEncounterOpen()) return false;
        const region = this.careerRegionAt();
        const visibility = DARK_ENCOUNTER_MULT + (1 - DARK_ENCOUNTER_MULT) * clamp(this.playerExposureRange() / NPC_SENSOR_RANGE, 0, 1);
        const risk = jumpPiracyRisk(route.id, this.holdWorth(), {arrivalSystemId:this.save.player.systemId}) * this.combatEncounterScale() * visibility;
        const rng = seededRandom(`${this.save.world.seed}:galaxy-intercept:${route.id}:${++this.interceptCounter}:${Math.floor(this.save.world.time)}`);
        if (rng() >= risk)
            return false;
        const player = vec(this.save.player.position);
        const count = careerGroupSize(region, rng);
        const escorts = [];
        let lead;
        for (let index = 0; index < count && lead?.variant !== 'rookery'; index += 1) {
            const offset = new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.45, rng() - 0.5)
                .normalize()
                .multiplyScalar(PIRATE_ARRIVAL_MIN + index * 120 + rng() * 180);
            const pirate = this.spawnCareerRaider(index === 0 ? 'pirate' : 'escort', tuple(player.clone().add(offset)), region, rng, true);
            if (index === 0)
                lead = pirate;
            else
                escorts.push(pirate);
        }
        this.addRaidCorvette(lead,escorts,region,rng);
        this.stageHunterGroup(lead, escorts, { forceTrack: true });
        if (lead && this.holdWorth() > 0)
            this.openMug(lead, escorts, {
                sensor: t('Raiders are waiting at the jump point — they scanned your cargo.'),
                event: t('Jump-point interception: your hold drew attention.'),
            });
        else
            this.ui.pushSensor(t('Raiders detected around the jump point.'), 'danger', 5200, t('RAIDERS AT GATE'));
        this.audio.play('threat');
        return true;
    }
    finishGalaxyJump(jump, announce = true, spawnTraffic = true, rollPiracy = true) {
        const route = getRoute(jump?.routeId);
        const arrival = LOCATIONS[jump?.toLocationId];
        if (!route || !routeAvailable(route,this.save.world.discoveredRouteIds) || !arrival || !hasSystem(jump?.toSystemId)) {
            this.galaxyJump = null;
            this.save.world.pendingJump = null;
            this.autopilot = false;
            this.hyperdriveFx = 'none';
            this.disarmGalaxyJump();
            return false;
        }
        this.recallAllDrones('system-jump');
        // Also recover imported pending jumps before changing coordinates.
        this.updateHyperdriveDroneRecovery(0,true);
        const tutorialArrival = isTutorialGuided(this.save);
        const birthJump=beforeMemoryJump(this);
        if(this.save.world.rival)this.save.world.rival.active=null;
        this.clearTransientSpace();
        const player = this.save.player;
        this.abandonMiningDrones('system-jump');
        player.systemId = jump.toSystemId;
        player.dockedAt = undefined;
        const outward = vec(arrival.position).normalize();
        if (outward.lengthSq() < 0.01)
            outward.set(0, 0, 1);
        const exitDirection = outward.clone().negate();
        const arrivalDistance = Math.max(180, arrival.radius * 0.82);
        const position = vec(arrival.position).addScaledVector(exitDirection, arrivalDistance);
        player.position = tuple(position);
        player.velocity = tuple(exitDirection.clone().multiplyScalar(28));
        player.angularVelocity = [0, 0, 0];
        player.throttle = clamp(jump.returnThrottle ?? this.hyperdriveReturnThrottle, 0, 1);

        const plannedSystemId = this.save.world.plannedSystemId;
        const plannedDestinationId = this.save.world.plannedDestinationId;
        const onward = plannedSystemId && plannedSystemId !== player.systemId
            ? planRoute({systemId:player.systemId}, plannedDestinationId ?? {systemId:plannedSystemId}, {discoveredRouteIds:this.save.world.discoveredRouteIds})
            : null;
        const localDestination = plannedDestinationId && LOCATIONS[plannedDestinationId]?.systemId === player.systemId
            ? plannedDestinationId
            : null;
        player.navTargetId = onward?.nextJumpPointId
            ?? localDestination
            ?? DEFAULT_NAV_LOCATION_BY_SYSTEM[player.systemId]
            ?? this.currentNavLocationIds()[0];
        player.currentTargetId = player.navTargetId;
        player.rotation = quatTuple(new THREE.Quaternion().setFromUnitVectors(FORWARD, exitDirection));
        if (!onward) {
            this.save.world.plannedSystemId = null;
            this.save.world.plannedDestinationId = null;
        }
        this.save.world.pendingJump = null;
        this.galaxyJump = null;
        this.armedJumpPointId = null;
        this.armedJumpPointSide = 0;
        this.autopilot = false;
        this.hyperdriveFx = 'none';
        this.hyperdriveFxUntil = 0;
        // A gate exit leaves a bright wake even if the identity transmitter is
        // dark. The wake cools through the normal emission model after arrival.
        this.playerDriveHeat = 430;
        this.playerEmissionHeat = Math.max(this.playerEmissionHeat, 300);
        this.activeInstanceId = undefined;
        this.renderer.setSystem?.(player.systemId);
        this.renderer.setArmedJumpPoint?.();
        this.renderer.setTarget(undefined, undefined, undefined, player.navTargetId);
        this.updateActiveInstance(true);
        this.updateAssetWarmup(true);
        this.resetPlayerInterpolation(true);
        this.nextEncounterAt = this.save.world.time + encounterDelay(this.careerRegionAt(), seededRandom(`${this.save.world.seed}:arrival-grace:${this.save.world.time}`));
        if (spawnTraffic)
            this.spawnInitialTraffic();
        const intercepted = rollPiracy && !tutorialArrival ? this.spawnJumpPointPirates(route) : false;
        if(!this.arena)scheduleMemoryArrival(this,birthJump);
        if (announce) {
            this.setHyperdriveStatus(t('JUMP COMPLETE · {system}', { system: SYSTEMS[player.systemId].name }), 4400, t('JUMP COMPLETE'));
            this.ui.pushEvent(t('Arrived in {system}. Inter-system travel cost: 0.', { system: SYSTEMS[player.systemId].name }), intercepted ? 'warning' : 'success', 5200, t('JUMP COMPLETE'));
            this.audio.play('hyperDrop');
        }
        this.handleTutorialEvent('system-arrived', { systemId: player.systemId, locationId: arrival.id, at: this.save.world.time });
        this.persistSave();
        return true;
    }
    debugJumpToSystem(systemId) {
        const plan = planRoute({systemId:this.save.player.systemId}, {systemId}, {discoveredRouteIds:this.save.world.discoveredRouteIds});
        const point = LOCATIONS[plan?.nextJumpPointId];
        if (!plan?.ok || !point)
            return false;
        this.save.world.plannedSystemId = systemId;
        return this.finishGalaxyJump({
            routeId: point.routeId,
            fromSystemId: this.save.player.systemId,
            toSystemId: point.destinationSystemId,
            fromLocationId: point.id,
            toLocationId: point.destinationLocationId,
            startedAt: this.save.world.time,
            completeAt: this.save.world.time,
        }, false, true, false);
    }
    changeNavTarget(locationId) {
        if (this.save.player.navTargetId === locationId) return;
        if (this.pendingDroneDeparture) this.cancelDroneDeparture();
        if (this.autopilot) this.disengageHyperdrive();
        this.save.player.navTargetId = locationId;
    }
    disengageHyperdrive() {
        this.hyperdriveEntrySteering=undefined;
        this.hyperdriveWaypoint=undefined;this.tutorialSurveyTrack=undefined;
        // Any reason to leave the leg also cancels a call that was still due
        // on it; the pickup itself calls this, then keeps its own record.
        this.distressPickupAt = null;
        const cancelledGalaxyJump = Boolean(this.galaxyJump);
        if (cancelledGalaxyJump) {
            this.galaxyJump = null;
            this.save.world.pendingJump = null;
        }
        this.autopilot = false;
        this.hyperdriveEncounterAt = null;
        this.approachGrid = undefined;
        this.hyperdriveFx = 'drop';
        this.hyperdriveFxUntil = this.save.world.time + HYPERDRIVE_FX_DURATION;
        this.snapToCombatSpeed();
        this.save.player.throttle = clamp(this.hyperdriveReturnThrottle, 0, 1);
        this.setHyperdriveStatus(t('DISENGAGED'), undefined, t('DISENGAGED'));
        this.audio.play('hyperDrop');
        if (cancelledGalaxyJump)
            this.persistSave();
    }
    hyperdriveDestination(){
        // Entering the graveyard must not retarget an existing location jump.
        if(this.autopilot)return this.hyperdriveWaypoint??LOCATIONS[this.save.player.navTargetId];
        return this.distressWaypoint()??this.explorationWaypoint()??this.tutorialLocalWaypoint()??LOCATIONS[this.save.player.navTargetId];
    }
    toggleHyperdrive(actions = {}) {
        if(this.save.player.raceReturn)return;
        if(this.arena?.run || this.arena?.multiplayer || this.playerDocking)return;
        if (this.pendingDroneDeparture) { this.cancelDroneDeparture(); return; }
        if (this.autopilot) {
            this.disengageHyperdrive();
            return;
        }
        const nav = this.hyperdriveDestination();
        if (this.armedJumpPointId === nav.id) {
            // Gates are physical fly-through links, not another drive toggle.
            // Keep the proximity lock live if the player taps the monitor or
            // presses J out of habit; crossing the aperture is the action.
            this.setHyperdriveStatus(t('GATE LIVE · FLY THROUGH THE APERTURE'), 3200, t('GATE READY'));
            return;
        }
        const lesson = this.tutorialSummary();
        if (lesson?.active && (lesson.stepId === 'plot-vesper' || lesson.stepId === 'flight-checks')) {
            this.setHyperdriveStatus(t(lesson.objective),5000, t('TRAINING LOCK'));
            return;
        }
        const jumpPoint = nav.kind === 'jump-point' && this.readyJumpPoint(undefined, nav.id);
        if (jumpPoint) {
            if (!this.requestDroneDeparture('hyperdrive')) return;
            this.startGalaxyJump(jumpPoint);
            return;
        }
        const block = this.hyperdriveBlockReason(nav);
        if (block) {
            this.setHyperdriveStatus(block.message, block.duration ?? 3000, t('DRIVE BLOCKED'));
            if (block.kind !== 'info')
                this.audio.play('deny');
            return;
        }
        const player = vec(this.save.player.position);
        if (!this.requestDroneDeparture('hyperdrive')) return;
        // A nearby return gate must give way to an explicitly selected leg.
        this.disarmGalaxyJump();
        this.hyperdriveReturnThrottle = this.save.player.throttle;
        this.lostTargetId = undefined;
        const pitch=actions.pitch??0,yaw=actions.yaw??0,roll=actions.roll??0;
        this.hyperdriveEntrySteering=Math.max(Math.abs(pitch),Math.abs(yaw),Math.abs(roll))>0.35?{pitch,yaw,roll}:undefined;
        this.hyperdriveWaypoint=nav.kind==='waypoint'?nav:undefined;
        warmAsteroidTerrain(this.save.player.systemId, this.save.player.position, nav.position);
        this.renderer?.prepareDestination?.(nav.position, nav.destinationSystemId ? nav : undefined);
        this.recallMiningDrones('hyperdrive');
        this.autopilot = true;
        if (approachingAsteroidTerrain(this.save.player.systemId, this.save.player.position, nav.position, SHARDBELT_COLLISION_WARMUP))
            void this.prepareShardbeltGrid();
        this.hyperdriveFx = 'spooling';
        this.hyperdriveSpoolStartedAt = this.save.world.time;
        if(nav.kind!=='waypoint'){
        // Each local hyperdrive leg rolls from the destination's danger. Jump-point
        // approaches add cargo-sensitive pirate pressure from the connected route.
        // An encounter already in progress nearby keeps the leg clean.
        const hostileInSector = this.ships.some((ship) => ship.hostile && ship.hull > 0 && player.distanceTo(vec(ship.position)) < ENCOUNTER_LOCK_RADIUS);
        const rng = seededRandom(`${this.save.world.seed}:jump:${++this.jumpCounter}:${Math.floor(this.save.world.time)}`);
        // The calm window after a resolved intercept suppresses new ambushes
        // without touching the drive: jump away freely, just no immediate re-hit.
        // Intercept risk follows the actual exposure envelope. A quiet dark
        // hull gets the minimum tail; a hot drive or live identity approaches
        // the full chance smoothly.
        const broadcastMultiplier = DARK_ENCOUNTER_MULT
            + (1 - DARK_ENCOUNTER_MULT) * clamp(this.playerExposureRange() / NPC_SENSOR_RANGE, 0, 1);
        const sectorRisk = sectorEncounterChance(nav.id) * this.combatEncounterScale() * broadcastMultiplier;
        const cargoRisk = nav.kind === 'jump-point'
            ? jumpPiracyRisk(nav.routeId, this.holdWorth(), { atJumpPoint: false, arrivalSystemId:this.save.player.systemId }) * broadcastMultiplier * this.combatEncounterScale()
            : 0;
        const encounterRisk = 1 - (1 - clamp(sectorRisk, 0, 1)) * (1 - clamp(cargoRisk, 0, 1));
        if (!isTutorialGuided(this.save) && !hostileInSector && this.hyperdriveCooldownRemaining() <= 0 && rng() < encounterRisk) {
            const travelSeconds = HYPERDRIVE_SPOOL_SECONDS + player.distanceTo(vec(nav.position)) / HYPERDRIVE_CRUISE_SPEED;
            this.hyperdriveEncounterRegionId = nav.id;
            this.hyperdriveEncounterAt = this.save.world.time + travelSeconds * randomBetween(rng, 0.4, 0.75);
        }
        // A distress call arrives on the leg itself: the drive listens on the
        // emergency band. One call per leg, never together with an ambush (the
        // ambush breaks the leg anyway), and never while a call is already live.
        if (!this.hyperdriveEncounterAt && this.distressPickupDue()) {
            const travelSeconds = HYPERDRIVE_SPOOL_SECONDS + player.distanceTo(vec(nav.position)) / HYPERDRIVE_CRUISE_SPEED;
            this.distressPickupAt = this.save.world.time + travelSeconds * randomBetween(rng, 0.3, 0.65);
        }
        }
        this.setHyperdriveStatus(t('VECTOR SET · {name}', { name: unresolvedSignal(this.save, nav) ? t('Unidentified signal') : nav.name }), 3200, t('VECTOR SET'));
        this.audio.play('hyperSpool');
    }
    // Why a jump cannot start right now (null = clear). Shared by the toggle
    // (toast hints on press) and the HUD model (identity-card ready glow), so
    // the button light and the press feedback can never drift apart.
    // Encounter cooldown suppresses new ambushes; pursued local jumps separately
    // need a short drive recovery before another escape leg.
    hyperdriveBlockReason(nav = this.hyperdriveDestination()) {
        const player = vec(this.save.player.position);
        const recovery=driveRecoveryRemaining(this);
        if (recovery>0) return {message:t('DRIVE RECOVERY · {seconds}s',{seconds:Math.ceil(recovery)}),kind:'info'};
        const arrivalRadius = hyperdriveArrivalRadius(nav);
        if (nav.kind==='waypoint'&&player.distanceTo(vec(nav.position))<=SURVEY_JUMP_MIN_DISTANCE)return {message:t(nav.distress?'Close the last stretch on normal engines.':'Approach the wreck on normal engines.'),kind:'info'};
        if (nav.kind === 'jump-point' && player.distanceTo(vec(nav.position)) <= arrivalRadius + 0.5)
            return null;
        if (player.distanceTo(vec(nav.position)) < arrivalRadius + 12)
            return { message: t('Already inside the selected nav drop zone.'), kind: 'info' };
        const toNav = vec(nav.position).sub(player);
        const forward = FORWARD.clone().applyQuaternion(quat(this.save.player.rotation)).normalize();
        if (forward.dot(toNav.clone().normalize()) < HYPERDRIVE_ALIGNMENT)
            return { message: t('Hyperdrive requires a clear vector: align your ship with the nav point.'), kind: 'warning', duration: 3800 };
        // We stop at the arrival shell, not at the station/planet core or
        // field center. Obstacles beyond that shell cannot obstruct this leg.
        const pathEnd = toNav.multiplyScalar(Math.max(0, 1 - arrivalRadius / toNav.length())).add(player);
        // The local obstacle grid only knows the active instance. A long leg
        // can cross a different planet before that planet's collision loads.
        const center = new THREE.Vector3();
        for (const id of navLocationIdsForSystem(this.save.player.systemId)) {
            const body = LOCATIONS[id];
            if (body.kind !== 'planet' || !(body.bodyKind || body.dockRadius)) continue;
            center.fromArray(body.position);
            const radius = this.locationCollisionRadius(body);
            if (player.distanceToSquared(center) > radius * radius &&
                segmentSphereHit(player, pathEnd, center, radius) !== undefined)
                return { message: t('Hyperdrive path obstructed by {name}.', { name: body.name }), kind: 'danger' };
        }
        if (this.lineBlocked(player, pathEnd))
            return { message: t('Hyperdrive path obstructed.'), kind: 'danger' };
        return null;
    }
    updateHyperdriveFx() {
        const now = this.save.world.time;
        if (this.hyperdriveFx === 'spooling') {
            if (!this.autopilot) this.hyperdriveFx = 'none';
            else if (now - this.hyperdriveSpoolStartedAt >= HYPERDRIVE_SPOOL_SECONDS) {
                this.updateHyperdriveDroneRecovery(0,true);
                this.hyperdriveFx = 'active';
                this.audio.play('hyperActive');
            }
        } else if ((this.hyperdriveFx === 'drop' || this.hyperdriveFx === 'interrupt') && now >= this.hyperdriveFxUntil) {
            this.hyperdriveFx = 'none';
        } else if (this.hyperdriveFx === 'active' && !this.autopilot) {
            this.hyperdriveFx = 'none';
        }
    }
    deploymentSweep(site = arenaSite(this.arenaStage?.siteId), instanceId = site.instanceId) {
        return { site, obstacles: this.activeFieldObstacles(instanceId), local: new THREE.Vector3(),
            ray: new THREE.Vector3(), q: new THREE.Quaternion(), rayTests: 0 };
    }
    deploymentPath(actor, sweep, endPose = vec(actor.position), heading = FORWARD.clone().applyQuaternion(quat(actor.rotation))) {
        const radius = actor === this.save.player ? this.playerCollisionRadius() : npcCollisionRadius(actor);
        const start = endPose.clone();
        const reverse = heading.clone().negate();
        const margin = 8;
        const limit = DEPLOYMENT_DISTANCE + margin + radius;
        let clear = fieldClearDistance(sweep, start, reverse, radius + margin, limit);
        const end = start.clone().addScaledVector(reverse, limit);
        for (const ship of this.ships) {
            if (!ship.capitalClass || ship.hull <= 0) continue;
            const hit = segmentShipHullHit(start, end, ship, radius + margin);
            if (hit !== undefined) clear = Math.min(clear, hit * limit);
        }
        // Use the staging clearance as well as the swept ray. In a curved
        // bore the centreline can miss the rock while the hull grazes it.
        for (let span = 0; sweep.obstacles.length && span < clear + margin; span += margin) {
            const sampled = Math.min(span, clear);
            end.copy(start).addScaledVector(reverse, sampled);
            if (!this.siteSpotClear(sweep.site, end, sweep.obstacles, radius + margin)) {
                clear = sampled;
                break;
            }
        }
        const distance = clear - margin - radius;
        const length = distance >= 100 ? Math.min(DEPLOYMENT_DISTANCE, distance) : 0;
        return { actor, start, radius, length, offset: reverse.multiplyScalar(length) };
    }
    ensureDeploymentPaths() {
        if (this.deploymentPaths?.[0].actor === this.save.player) return;
        // A restored countdown can start between fixed steps.
        const sweep = this.deploymentSweep();
        this.deploymentPaths = [this.deploymentPath(this.save.player, sweep)];
        for (const ship of this.ships) {
            if (ship.arenaRunWingman || ship.practiceWingman)
                this.deploymentPaths.push(this.deploymentPath(ship, sweep));
        }
    }
    // Put every arriving ship at the far end of its approach before the first
    // frame draws, so the arrival never shows the staged pose and then jumps.
    placeDeploymentStart() {
        this.ensureDeploymentPaths();
        for (const { actor, start, offset } of this.deploymentPaths) {
            this.tmpA.copy(start).add(offset).toArray(actor.position);
            actor.prevPosition ??= new Float64Array(3);
            actor.prevRotation ??= new Float64Array(4);
            actor.prevPosition.set(actor.position);
            actor.prevRotation.set(actor.rotation);
        }
    }
    advanceDeployment(previous, remaining, duration = DEPLOYMENT_SECONDS) {
        if (remaining > duration + 1e-8) return;
        if (this.deploymentPaths?.[0].actor !== this.save.player) {
            if (remaining === 0) return;
            this.ensureDeploymentPaths();
        }
        const before = Math.min(1, previous / duration) ** DEPLOYMENT_EASE;
        const after = Math.min(1, remaining / duration) ** DEPLOYMENT_EASE;
        for (const { actor, start, offset } of this.deploymentPaths) {
            actor.prevPosition ??= new Float64Array(3);
            actor.prevRotation ??= new Float64Array(4);
            actor.prevRotation.set(actor.rotation);
            this.tmpA.copy(start).addScaledVector(offset, before).toArray(actor.prevPosition);
            this.tmpA.copy(start).addScaledVector(offset, after).toArray(actor.position);
        }
        if (remaining === 0) this.deploymentPaths = undefined;
    }
    deploymentActive() {
        const run = this.arena?.run && this.save.arenaRun;
        return this.deploymentRemaining > 0 || this.arena?.multiplayer?.me?.deployTicks > 0
            || (run?.phase === 'combat' && run.countdown > 0);
    }
    finishDeployment() {
        this.deploymentDropUntil = this.save.world.time + ARRIVAL_DROP_SECONDS;
        this.audio.play('hyperDrop');
        if (this.arena && !this.arena.run && !this.arena.multiplayer && this.arena.scenario !== 'free-flight')
            this.ui.pushEvent(t('Hostiles inbound. Weapons free.'), 'danger', 3600, t('HOSTILES INBOUND'));
    }
    hyperdriveFxState() {
        // Rendering/HUD inspection must never advance the flight state.
        const now = this.save.world.time;
        if (this.deploymentActive()) return { fx: 'active', progress: 1 };
        if (this.deploymentDropUntil > now)
            return { fx: 'drop', progress: clamp((this.deploymentDropUntil - now) / ARRIVAL_DROP_SECONDS, 0, 1) };
        if (this.hyperdriveFx === 'gate')
            return { fx: 'gate', progress: clamp(1 - (this.hyperdriveFxUntil - now) / GATE_TRANSITION_SECONDS, 0, 1) };
        if (this.hyperdriveFx === 'spooling' && this.autopilot)
            return { fx: 'spooling', progress: clamp((now - this.hyperdriveSpoolStartedAt) / HYPERDRIVE_SPOOL_SECONDS, 0, 1) };
        if (this.hyperdriveFx === 'drop' || this.hyperdriveFx === 'interrupt') {
            const duration = this.hyperdriveFx === 'interrupt' ? HYPERDRIVE_INTERRUPT_DURATION : HYPERDRIVE_FX_DURATION;
            return now >= this.hyperdriveFxUntil ? { fx: 'none', progress: 0 }
                : { fx: this.hyperdriveFx, progress: clamp((this.hyperdriveFxUntil - now) / duration, 0, 1) };
        }
        return this.hyperdriveFx === 'active' && this.autopilot
            ? { fx: 'active', progress: 1 } : { fx: 'none', progress: 0 };
    }
    spawnHyperdriveIntercept() {
        if (isTutorialGuided(this.save)) { this.hyperdriveEncounterAt = null; return false; }
        const player = vec(this.save.player.position);
        if (this.arena || this.activeRace || !this.careerFrigateEncounterOpen() || this.hyperdriveCooldownRemaining() > 0) return false;
        const rng = seededRandom(`${this.save.world.seed}:intercept:${++this.interceptCounter}`);
        const region = careerRegion(this.save.player.systemId, this.hyperdriveEncounterRegionId);
        const count = careerGroupSize(region, rng);
        const escorts = [];
        let lead;
        for (let index = 0; index < count && lead?.variant !== 'rookery'; index += 1) {
            // The lead spawns inside the dark-detection line so a dark pilot can
            // always see — and target — who is hailing them; escorts may ride
            // the dark band and emerge as the fight develops.
            const spawnRange = PIRATE_ARRIVAL_MIN + index * 120 + rng() * 180;
            const offset = new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.5, rng() - 0.5).normalize().multiplyScalar(spawnRange);
            const pirate = this.spawnCareerRaider(index === 0 ? 'pirate' : 'escort', tuple(player.clone().add(offset)), region, rng, true);
            this.hyperdriveInterceptIds.add(pirate.id);
            if (index === 0)
                lead = pirate;
            else
                escorts.push(pirate);
        }
        const gunboat=this.addRaidCorvette(lead,escorts,region,rng);
        if(gunboat)this.hyperdriveInterceptIds.add(gunboat.id);
        this.stageHunterGroup(lead, escorts, { forceTrack: true });
        // A jump ambush opens with the same standoff as ambient pirate traffic:
        // the crew wants cargo (or a hull-and-outfit toll), not necessarily a
        // wreck. The killer minority still jumps straight to weapons-free.
        // If the player was recently seen working (mining/salvaging), the
        // ambush carries the opportunist voice — they followed the work.
        if (lead && rng() < MUG_CHANCE)
            this.openMug(lead, escorts, this.save.world.time < this.seenWorkingUntil
                ? {
                    lines: OPPORTUNITY_DEMAND_LINES,
                    emptyLines: OPPORTUNITY_EMPTY_LINES,
                    sensor: t('Pirates closing — they were watching you work.'),
                    emptySensor: t('Pirates break off: your hold is empty.'),
                }
                : undefined);
        else
            this.ui.pushSensor(t('Pirate intercept. Weapons free.'), 'danger', 4800, t('PIRATES INBOUND'));
        this.threatAcquireTarget();
        this.audio.play('threat');
    }
    resolveHyperdriveIntercept(ship) {
        if (!this.hyperdriveInterceptIds.delete(ship.id) || this.hyperdriveInterceptIds.size > 0)
            return;
        this.hyperdriveEncounterCooldownUntil = this.save.world.time + HYPERDRIVE_ENCOUNTER_COOLDOWN;
    }
    hyperdriveCooldownRemaining() {
        return Math.max(0, this.hyperdriveEncounterCooldownUntil - this.save.world.time);
    }
    snapToCombatSpeed() {
        const velocity = vec(this.save.player.velocity);
        const cap = this.playerStats().maxSpeed * 1.05;
        if (velocity.length() > cap)
            this.save.player.velocity = tuple(velocity.normalize().multiplyScalar(cap));
    }
    updateShips(dt) {
        if (this.coverSearchQueue?.length) advanceCoverSearches(this);
        const playerPosition = vec(this.save.player.position, this.tmpShipPlayer);
        for (const ship of this.ships) {
            if (ship.hull <= 0) { releaseUnavailablePilot(this, ship); continue; }
            try {
                this.updateShip(ship, dt, playerPosition);
            } catch (error) {
                console.error('Removing ship after flight update failed', ship.id, error);
                ship.hull = -1;
            }
        }
    }
    updateShip(ship, dt, playerPosition) {
        if (ship.hull <= 0 || ship.jumpPursuit || ship.race || ship.tutorialCompanion || ship.tutorialPatrol)
            releaseUnavailablePilot(this, ship);
        if (ship.hull <= 0 || ship.jumpPursuit)
            return;
        // Race pilots are kinematic props of an active race: updateRaceRacer
        // drives them gate-to-gate, so the AI/collision/chatter stack must
        // not touch them (a trade AI would fly them off to a port mid-race).
        if (ship.race)
            return;
        // Plasma burn chews the hull for a few seconds after a mortar hit:
        // ticked damage so the death/bounty pipeline sees normal hits.
        if (ship.burn !== undefined) {
            if (this.save.world.time < ship.burn.until) {
                ship.burn.tick -= dt;
                if (ship.burn.tick <= 0) {
                    ship.burn.tick = 0.5;
                    this.damageShip(ship, ship.burn.dps * 0.5, ship.burn.attackerId, undefined, undefined, undefined, true);
                }
            }
            else
                delete ship.burn;
        }
        ship.lifetime += dt;
        if (ship.hull <= 0) return;
        if (ship.carrierLaunch&&updateCarrierDeparture(this,ship,dt)) {
            if(ship.hull<0)return;
            this.resolveNpcCollisions(ship);
            if(ship.combatBumpAt===this.save.world.time)ship.carrierLaunch=undefined;
            return;
        }
        // ?? 0 guard: a spawn path that forgets these fields (probe seeds,
        // future spawners) must not NaN-poison the timers — a NaN
        // fireCooldown silently produced a pirate that NEVER fired.
        ship.fireCooldown = (ship.fireCooldown ?? 0) - dt;
        ship.missileCooldown = (ship.missileCooldown ?? 0) - dt;
        ship.shieldDelay = (ship.shieldDelay ?? 0) - dt;
        if (!ship.poweredDown && ship.combatFit && !ship.capitalClass && (ship.campaignCombat || !ship.tutorialCompanion && !ship.tutorialEnemy))
            regenerateCombatResources(ship, ship.combatFit.resources, dt, ship.shieldDelay);
        else {
            const shieldRateScale = combatShieldRechargeScale(ship, dt);
            if (!ship.poweredDown && ship.shieldDelay <= 0)
                ship.shield = Math.min(ship.maxShield, ship.shield + dt * (TRAFFIC_HULLS[ship.variant] ? ship.shieldRegen : passiveShieldRechargeRate(ship.shieldRegen ?? 3.8, ship.capitalClass)) * shieldRateScale);
        }
        // The standoff clock runs down: once it expires the hunters open
        // fire (or they already did if the pilot shot first). A hired
        // wingman's held weapons are a standing order rather than a stale
        // mug flag, so this housekeeping must leave them alone.
        if (ship.holdFire && !ship.arenaExit && !ship.tutorialCompanion && !ship.tutorialPatrol && !ship.arenaRunWingman && this.save.world.time >= (ship.demandUntil ?? 0))
            this.endMugStandoff(ship);
        // The per-ship AI hierarchy — task (what the ship wants) → interaction
        // (tasks colliding) → behavior (how it moves this frame). See shipAI.js:
        // the old flat if/else dispatch (patrol-engage → search → attack →
        // travel) now lives there as updateShipAI, with the task layer feeding
        // travel waypoints and the interaction layer running emergent mugs.
        if((ship.variant==='ironjaw'||ship.variant==='barge')&&ship.convoyLeader?.hull>0&&!ship.targetId)ship.targetId=ship.convoyLeader.targetId;
        if(ship.launchOwner&&ship.convoyLeader?.hull>0&&ship.convoyLeader.carrierBattle?.combatUntil>this.save.world.time&&!ship.surrendered&&!ship.captured){
            ship.targetId??=ship.convoyLeader.targetId;
            if(ship.targetId==='player'&&ship.convoyLeader.hostile)ship.hostile=true;
        }
        const screenTarget=ship.convoyLeader?.variant==='picket'&&ship.targetId
            ?ship.targetId==='player'?this.save.player:this.ships.find(actor=>actor.id===ship.targetId):undefined;
        const regroup=screenTarget&&leavingScreen(ship,screenTarget.position);
        if(ship.arenaExit){
            ship.destination=ship.arenaExit;
            this.updateTravelAI(ship,dt);
            this.resolveNpcCollisions(ship);
            return;
        }
        if(ship.arenaJumpPoint){
            // The transport follows the surveyed jump lane; a single
            // surviving drive still gets it there at reduced speed.
            this.tmpD.fromArray(ship.arenaJumpPoint).sub(this.tmpE.fromArray(ship.position));
            const distance=this.tmpD.length(),speed=ship.arenaCruise*(ship.engineThrust??1);
            this.tmpD.normalize().multiplyScalar(speed).toArray(ship.velocity);
            if(speed>0)this.tmpE.addScaledVector(this.tmpD,Math.min(dt,distance/speed)).toArray(ship.position);
            this.updateSensorAwareness(ship,dt);
        }
        else if(ship.engineThrust===0){
            this.updateSensorAwareness(ship,dt);
            if(!ship.surrendered&&!ship.captured)this.resolveShipTarget(ship);
            this.updateTravelAI(ship,dt);
        }
        else if(ship.convoyEscape&&!ship.surrendered&&!ship.captured){
            this.updateSensorAwareness(ship,dt);
            ship.destination=ship.convoyEscape;
            if(this.tmpD.fromArray(ship.position).distanceToSquared(this.tmpE.fromArray(ship.destination))<=60*60){
                if(LOCATIONS[ship.convoyPort].kind==='jump-point'){
                    this.renderer.spawnHyperdriveStreak?.(ship.position,ship.velocity,paletteForFaction(ship.faction,ship.hostile).engine, ship.id);
                    ship.hull=-1;
                    if (this.save.world.capitalTraffic?.[ship.capitalSpawnKey]) this.checkpointCorvette(ship);
                    return;
                }
                ship.task.kind='trade';ship.task.port=ship.convoyPort;ship.task.phase='leg';
                ship.targetId=ship.convoyEscape=undefined;ship.stationDockCompleted=ship.convoyPort;
            }else this.updateTravelAI(ship,dt);
            if(ship.convoyDistress&&this.chatterOpen()&&this.sayPilotLine(ship,t(ship.variant==='caravan'?'Brigid taking heavy fire. Escorts, cover our turn!':'Convoy under attack. All escorts engage!')))ship.convoyDistress=false;
        }else if(updateCarrierRecovery(this,ship,dt)){
            this.updateSensorAwareness(ship,dt);
        }else if(ship.convoyLeader&&(!ship.targetId||regroup)&&ship.convoyLeader.hull>0&&!ship.surrendered&&!ship.captured
            &&(regroup||!(ship.combatThreatUntil>this.save.world.time))){
            this.updateSensorAwareness(ship,dt);
            const leader=ship.convoyLeader,slot=ship.formationSlot;
            if (leader.schedule?.isPad && (leader.stationDock || leader.stationQueue)) {
                const berth = leader.schedule.berth;
                this.tmpD.fromArray(berth.gate).addScaledVector(this.tmpE.fromArray(berth.outward), 300 + Math.abs(slot)*100).toArray(ship.formationPoint);
                ship.destination=ship.formationPoint;
                this.updateTravelAI(ship,dt);
                this.resolveNpcCollisions(ship);
                return;
            }
            this.tmpD.set(slot*(ship.formationSpacing??45),10,ship.formationTrail??55).applyQuaternion(this.tmpQ.fromArray(leader.rotation)).add(this.tmpE.fromArray(leader.position)).toArray(ship.formationPoint);
            ship.destination=ship.formationPoint;this.updateTravelAI(ship,dt);
        }else if (ship.tutorialCompanion)
            this.updateTutorialCompanion(ship, dt);
        else if(ship.tutorialPatrol) this.updateTutorialPatrol(ship,dt);
        else if (!ship.arenaObjectiveAttacker || !this.flyRunBombingPass(ship,dt))
            updateShipAI(this, ship, dt);
        if(TRAFFIC_HULLS[ship.variant]?.launch && !ship.arenaRunEnemy && !ship.poweredDown && !ship.captured && !ship.surrendered)
            updateTrafficLaunches(this,ship,TRAFFIC_HULLS[ship.variant].launch);
        if(TRAFFIC_HULLS[ship.variant]&&ship.capitalBatteriesAt!==this.save.world.time){
            let enemy;
            if (ship.targetId === 'player') {
                if (tracksActivePlayer(this, ship)) enemy = this.save.player;
            } else if (ship.targetId) {
                for (const actor of this.ships) if (actor.id === ship.targetId && combatTargetEligible(actor)) { enemy = actor; break; }
            }
            updateCorvetteWeapons(this,ship,dt,enemy?this.tmpD.fromArray(enemy.position):undefined,enemy?.velocity);
        }
        if(ship.capitalClass==='cruiser' && ship.cruiserBatteriesAt!==this.save.world.time)updateCruiserBatteries(this,ship,dt);
        if(ship.variant==='concord-frigate' && ship.capitalBatteriesAt!==this.save.world.time)updateFrigateBatteries(this,ship,dt);
        this.resolveNpcCollisions(ship);
        const position = vec(ship.position, this.tmpShipPos);
        // Priority order for the one-voice slot: the one-shot recognition
        // line lands first (a wary re-encounter shouldn't lose it to generic
        // combat chatter), then the proximity mutter, then the timed lines.
        if ((ship.arenaRunWingman || ship.tutorialCompanion) && ship.hull > 0 && this.save.world.time >= (ship.tailCheckAt ?? 0)) {
            ship.tailCheckAt = this.save.world.time + .5;
            if(ship.pendingWingReply && this.sayPilotLine(ship,ship.pendingWingReply))ship.pendingWingReply=null;
            const tail = wingTailThreat(this, ship, position, playerPosition, this.tmpI, this.tmpJ);
            ship.coverTailId = tail;
            if (tail !== ship.warnedTailId) {
                ship.warnedTailId = tail && this.tacticalBark(ship, 'tail') ? tail : undefined;
            }
        }
        if (!this.arena?.observer && !ship.tutorialCompanion) {
            this.maybeRecognitionLine(ship, position, playerPosition);
            this.maybeProximityLine(ship, position, playerPosition);
            this.maybePilotLine(ship, position, playerPosition);
            // Neutral/friendly passing lines sit at the bottom of the priority
            // stack: a greeting never steals the floor from a fight.
            this.maybeNeutralChatter(ship, position, playerPosition);
        }
        if (!this.arena && position.distanceTo(playerPosition) > this.playerStats().radarRange * 1.3 && ship.lifetime > 40 && !(ship.pursuitLeaseUntil > this.save.world.time) && !ship.stationDock
            && !ship.captured && !(ship.launchOwner&&ship.convoyLeader?.hull>0) && (!ship.capitalClass||TRAFFIC_HULLS[ship.variant]) && !ship.tutorialCompanion && !ship.tutorialEnemy && !ship.arenaRunEnemy && !ship.arenaRunWingman
            && (!ship.missionId || ship.fleeing || ship.rival || ship.playerHullDamage>=ship.maxHull*.5 && rememberPilot(this,ship,'fled'))) {
            // An NPC hyperdrive hop: trade, smuggle, and flee pilots jump to
            // another port — mark the departure with a warp streak instead of
            // a silent cull (renderer.spawnHyperdriveStreak).
            const hopping = ship.task?.kind === 'trade' || ship.task?.kind === 'smuggle' || ship.task?.kind === 'flee';
            if (!ship.rivalDeparted && (ship.rival || ship.playerHullDamage>=ship.maxHull*.5))rememberPilot(this,ship,'fled');
            if (hopping || ship.rival) {
                const palette = paletteForFaction(ship.faction, ship.hostile);
                this.renderer.spawnHyperdriveStreak?.(ship.position, ship.velocity, palette.engine, ship.id);
            }
            ship.hull = -1;
            if (this.save.world.capitalTraffic?.[ship.capitalSpawnKey]) this.checkpointCorvette(ship);
        }
    }
    // The comms surfaces color each line by the speaker's relation to the
    // player: story friends light blue, reputation friends blue, enemies red
    // and neutrals white. A neutral patrol fighting pirates is not by itself
    // evidence of friendship with the player.
    // Any torpedo the player did not fire, unless an ally launched it.
    torpedoThreatensPlayerSide(torpedo) {
        if(torpedo.ownerId==='player')return false;
        const owner=this.ships.find(ship=>ship.id===torpedo.ownerId);
        if(!owner)return true;
        const relation=this.shipRelation(owner);
        return relation!=='ally'&&relation!=='story-friend';
    }
    shipRelation(ship) {
        if(ship.tutorialCompanion||ship.storyPersonId)return 'story-friend';
        if(ship.hostile)return 'hostile';
        if(ship.arenaFriendlyObjective)return 'ally';
        const reputation=this.save.player.reputation?.[ship.faction]??0;
        return reputation<=HOSTILE_REPUTATION?'hostile':ship.arenaRunWingman||reputation>=ALLIED_REPUTATION||this.deferentialPilot(ship)?'ally':'neutral';
    }
    commsSpeakerShip(message=this.ui.commsMessage) {
        if(!message)return;
        const identity=message.portraitIdentity??message.callsign;
        const person=({'Rin Vek':'rin',Paul:'paul','Mara Vek':'mara'})[identity];
        return this.ships.find(ship=>ship.hull>0&&(message.speakerId?ship.id===message.speakerId
            :person?ship.storyPersonId===person
            :ship.name===identity||ship.name?.startsWith(identity+' · ')||ship.name?.endsWith(' · '+identity)));
    }
    commsSpeakerHud() {
        const ship=this.commsSpeakerShip();if(!ship)return;
        const screen=this.renderer.projectTargetToScreen('ship',ship.id,ship.position);
        if(!screen.visible||screen.behind||this.targetEdge(screen))return;
        return {id:ship.id,x:screen.x,y:screen.y,targeted:this.save.player.currentTargetId===ship.id};
    }
    // A pilot who recognizes the player and was captured (not escaped) defers:
    // non-hostile, never re-engages, offers favors. Escaped pilots come back
    // wary instead — hostile and jumpy — so most gates key on this predicate.
    deferentialPilot(ship) {
        return ship.recognizesPlayer && !ship.waryOfPlayer;
    }
    // One voice at a time: a pilot line may only land when no story mute is
    // up and the previous line has had its full read time (CHATTER_GAP).
    // Every chatter emitter gates on this, so a 3v1 streams one readable
    // line at a time instead of a wall of overlapping callsigns.
    chatterOpen() {
        return !this.missionCommsActive() && this.save.world.time >= (this.nextChatterAt ?? 0);
    }
    // Whether a line of this tier may speak now: optional lines wait longer
    // after the last line and never repeat a line heard recently.
    chatterAllowed(text, tier = 'essential') {
        const rule = CHATTER_TIERS[tier] ?? CHATTER_TIERS.essential, now = this.save.world.time;
        if (rule.gap && now < (this.lastChatterAt ?? -Infinity) + rule.gap) return false;
        return !rule.repeat || now >= (this.recentChatter?.get(text) ?? -Infinity) + rule.repeat;
    }
    noteChatter(text, now = this.save.world.time) {
        this.nextChatterAt = now + CHATTER_GAP;
        this.lastChatterAt = now;
        const heard = this.recentChatter ??= new Map();
        heard.delete(text); heard.set(text, now);
        // Oldest first: drop what no tier remembers any more.
        for (const [old, at] of heard) { if (now - at <= CHATTER_TIERS.ambient.repeat && heard.size <= 200) break; heard.delete(old); }
    }
    missionCommsActive() {
        const message = this.ui?.commsMessage;
        return this.storyLineActive() || message?.reserved || message?.story || message?.pinned;
    }
    runRadio(line,title,detail='') {
        this.ui.showRangeCue?.(title,detail);
        this.ui.logCommsLine?.(t('Range control'),line,'ally');
        this.ui.pushEvent(line,'warning',5000, title);
        this.voice?.play('stock-range',line,{radio:true,story:false});
        this.audio?.play?.('rangeTick');
    }
    tacticalBark(ship, event) {
        const player = this.save.player;
        if (!ship?.pilot || player.dockedAt || this.arena?.observer || !this.chatterOpen()
            || this.ui?.isModalOpen
            || this.save.world.time < (this.tutorialRadioUntil ?? 0)
            || tupleDistanceSq(ship.position, player.position) > 1500 ** 2) return;
        const lines = TACTICAL_LINES[event];
        if (this.save.world.time < (this.tacticalEventAt?.[event] ?? -Infinity) + TACTICAL_EVENT_GAP) return;
        const sequence = this.tacticalLineSequence ?? 0;
        let index = ((ship.portraitIndex ?? 0) + sequence) % lines.length;
        if (lines[index] === this.lastTacticalLine) index = (index + 1) % lines.length;
        index=voicedIndex(this.voice,ship,lines,index);
        if (!this.sayPilotLine(ship, lines[index], { tier: 'tactical' })) return false;
        this.lastTacticalLine = lines[index];
        this.tacticalLineSequence = sequence + 1;
        (this.tacticalEventAt ??= {})[event] = this.save.world.time;
        return true;
    }
    // The single path every pilot line lands through: stamps the global gap,
    // then shows the line with the speaker's relation color and chirp.
    sayPilotLine(ship, line, { tier = 'essential' } = {}) {
        if (this.missionCommsActive()) return false;
        if (!this.chatterAllowed(t(line), tier)) return false;
        this.noteChatter(t(line));
        // Localize here — the single path every spoken line lands through.
        // Lines already localized at their pool definition pass through
        // unchanged (the catalog key is English; a German string simply has
        // no entry and renders as itself).
        this.ui.showPilotLine?.(ship.name, t(line), this.shipRelation(ship), 6000, false, ship.faction, ship.portraitIndex,ship.name,ship.id,true);
        this.audio?.playComms?.(ship.pilot.temperament);
        return true;
    }
    // A line from a whole group (a scared-off mug): the comms bar shows every
    // callsign at once so the player sees who folded.
    sayGroupLine(ships, line) {
        if (this.missionCommsActive()) return;
        this.noteChatter(t(line));
        this.ui.showGroupLine?.(ships.map((ship) => ship.name), t(line), this.shipRelation(ships[0]), 6000, ships[0]?.faction, ships[0]?.portraitIndex,ships[0]?.id);
        this.audio?.playComms?.(ships[0].pilot.temperament);
    }
    encounterPortraitForSpeaker(name, conversationId, encounterContext) {
        const speaker = String(name ?? '').trim();
        const active = encounterContext?.variant && Number.isFinite(encounterContext?.seed)
            ? encounterContext
            : this.save.world.distress?.active;
        if (active && (encounterContext || conversationId === active.id || speaker === active.caller)) {
            const setup = distressSetup(active.variant, active.setup);
            const liveShip = this.ships?.find(ship => ship.distressEventId === active.id
                && (ship.name === speaker || ship.name.endsWith(` · ${speaker}`)));
            const snapshot = active.actors?.find(actor => actor.name === speaker);
            const actor = snapshot ?? setup?.actors?.find(entry => entry.name === speaker)
                ?? (speaker === active.caller ? setup?.actors?.find(entry => entry.role !== 'pirate') ?? setup?.actors?.[0] : undefined);
            const faction = liveShip?.faction ?? actor?.faction ?? 'independents';
            const identity = liveShip?.name ?? actor?.name ?? speaker;
            const missionId = `distress-${active.id}`;
            const portraitIndex = liveShip?.portraitIndex ?? Math.floor(seededRandom(
                `${this.save.world.seed}:encounter-portrait:${faction}:${missionId}:${identity}`,
            )() * 6);
            return {faction, portraitIndex};
        }
        const salvageShip = this.ships?.find(ship => ship.explorationActor === 'sera');
        if (salvageShip && (speaker === 'Sera' || conversationId === 'exploration-salvagers'))
            return {faction: salvageShip.faction, portraitIndex: salvageShip.portraitIndex};
        if (speaker === 'Sera' || conversationId === 'exploration-salvagers') {
            const faction = this.save.world.exploration?.finale === 'fighting' ? 'pirates' : 'independents';
            const portraitIndex = Math.floor(seededRandom(
                `${this.save.world.seed}:encounter-portrait:${faction}:exploration-salvagers:Driftglass · Sera`,
            )() * 6);
            return {faction, portraitIndex};
        }
        return undefined;
    }
    playerLosing() {
        const stats = this.playerStats();
        return stats.hull > 0 && this.save.player.hull / stats.hull < 0.35;
    }
    // Whether the player's bounty rank is high enough to earn a name-drop, and
    // the actual title for the line.
    rankAware() {
        return (this.save.player.guildRank?.bounty ?? 0) >= 2;
    }
    rankTitle() {
        return GUILD_RANK_NAMES.bounty[this.save.player.guildRank?.bounty ?? 0];
    }
    // Valuable sealed load worth a callout: 'case' for the diplomatic case,
    // 'cargo' for other labeled contract goods, undefined for an empty or
    // mundane hold.
    cargoFlavor() {
        const labels = (this.save.player.sealedCargo ?? []).map((entry) => entry.label);
        if (labels.includes('sealed diplomatic case'))
            return 'case';
        return labels.some((label) => VALUABLE_CARGO_LABELS.includes(label)) ? 'cargo' : undefined;
    }
    // Pick a line from a pool with the ship's seeded RNG, stepping around the
    // previously used line so chatter rotates instead of repeating, and
    // remembering which one-shot situation lines have been said.
    pickPilotLine(ship, key, lines) {
        let index = Math.floor(ship.aiRng() * lines.length);
        const last = this.pilotLineHistory.get(ship.id);
        if (lines.length > 1 && last?.key === key && last.index === index)
            index = (index + 1) % lines.length;
        const said = new Set(last?.said ?? []);
        if (PILOT_ONESHOT_KEYS.has(key))
            said.add(key);
        index=voicedIndex(this.voice,ship,lines,index,key==='rank'?{rank:t(this.rankTitle())}:undefined);
        this.pilotLineHistory.set(ship.id, { key, index, said });
        return lines[index];
    }
    storyLineActive() {
        return this.save.world.time < (this.storyLineUntil ?? 0);
    }
    // Story-mission entry point: pin a story transmission on the comms bar
    // and mute all chatter until the player dismisses it (or the duration
    // elapses). The mock story content proves the seam end-to-end; real
    // story missions call this with their own lines.
    playStoryLine(name, text, relation = 'neutral', duration = 12000, conversationId, portraitOverride, voiceSpeaker) {
        const portrait = portraitOverride ?? this.encounterPortraitForSpeaker(name, conversationId);
        const speaker=this.commsSpeakerShip({callsign:name});
        if(speaker)relation=this.shipRelation(speaker);
        else if(portrait?.faction)relation=this.shipRelation({faction:portrait.faction});
        const urgent = conversationId === 'urgent' || duration <= 7000;
        const inSpace = !this.save.player.dockedAt;
        if (!urgent && conversationId !== 'tutorial-combat' && conversationId !== 'tutorial-surrender' && conversationId !== 'tutorial-loot-surrender-killed' && conversationId !== 'tutorial-paul-hide' && conversationId !== 'tutorial-paul-clear' && inSpace
            && (this.save.world.time < (this.flightDialogueAfter ?? 0)
                || this.hostilesVisibleNear(vec(this.save.player.position), HYPERDRIVE_THREAT_RADIUS))) {
            this.pendingStoryConversations ??= [];
            this.pendingStoryConversations.push({name,text,relation,duration,conversationId:conversationId ?? 'story',portrait,voiceSpeaker,
                tutorialStepId: conversationId?.startsWith('tutorial-') ? getTutorialQuest(this.save)?.stepId : undefined});
            return;
        }
        this.tutorialRadioUntil = 0;
        this.storyLineUntil = urgent ? this.save.world.time + duration / 1000 : Infinity;
        if(!urgent&&conversationId?.startsWith('tutorial-')){
            const quest=getTutorialQuest(this.save),key='briefingShown-'+conversationId.slice(9);
            if(quest&&!quest.flags[key]){quest.flags[key]=true;this.persistSave();}
        }
        this.ui.showStoryLine?.(name,text,relation,urgent ? undefined : conversationId ?? 'story',portrait?.faction,portrait?.portraitIndex,speaker?.voiceId ?? voiceSpeaker);
    }
    // Called every frame: lift the story mute when the player dismissed the
    // bar or the duration elapsed, and unpin the bar.
    refreshStoryLine() {
        this.showTutorialDockBriefing();
        if (this.ui.storyDismissed && this.tutorialMaraCallOffered && this.ui.adventure?.conversationId !== 'tutorial-handoff' && !this.pendingStoryConversations?.some(entry=>entry.conversationId==='tutorial-handoff')) {
            this.tutorialMaraCallOffered = false;
            this.nextTutorialMaraCallAt = this.save.world.time + 12;
        }
        if (this.ui.storyDismissed || (this.storyLineUntil !== undefined && this.save.world.time >= this.storyLineUntil && !(this.ui.commsMessage?.voice && this.voice?.current===this.ui.commsMessage.voice) && performance.now()>=(this.ui.commsMessage?.voiceHoldUntil??0))) {
            this.storyLineUntil = undefined;
            this.ui.dismissStory?.();
            this.ui.storyDismissed = false;
        }
        while (this.pendingStoryConversations?.length) {
            const next = this.pendingStoryConversations[0];
            // The terminal debrief may arrive while hostiles are near and open
            // at the next port instead of being discarded on dock.
            const stale = next.conversationId !== 'tutorial-handoff' && next.tutorialStepId && next.tutorialStepId !== getTutorialQuest(this.save)?.stepId;
            if ((this.save.player.dockedAt && next.conversationId !== 'tutorial-handoff') || stale) {
                this.pendingStoryConversations.shift();
                this.finishTutorialBriefing(next.conversationId, false);
                continue;
            }
            if (this.ui.isModalOpen || this.storyLineActive() || this.save.world.time < (this.flightDialogueAfter ?? 0)
                || this.hostilesVisibleNear(vec(this.save.player.position), HYPERDRIVE_THREAT_RADIUS)) break;
            this.pendingStoryConversations.shift();
            this.playStoryLine(next.name,next.text,next.relation,next.duration,next.conversationId,next.portrait,next.voiceSpeaker);
            break;
        }
    }

    updateTutorialRadio() {
        if(this.save.world.time < (this.nextTutorialRadioCheck ?? 0)) return;
        this.nextTutorialRadioCheck=this.save.world.time+1;
        this.updateTutorialCampaignRuntime();
        if(tutorialContentUnlocked(this.save)&&!this.save.player.dockedAt&&!this.ui.isModalOpen&&!this.storyLineActive()&&this.save.world.time>=(this.flightDialogueAfter??0)) this.updateTravelRadio();
    }
    updateTravelRadio() {
        const now = this.save.world.time, player = this.save.player;
        if (now < (this.travelRadioUntil ?? 0)
            && this.hostilesVisibleNear(vec(player.position), HYPERDRIVE_THREAT_RADIUS)) {
            this.ui.clearPilotLine?.();
            this.travelRadioUntil = 0;
            this.nextChatterAt = now;
            this.nextTravelRadioAt = now + 24;
            return;
        }
        if (this.arena || !this.chatterOpen() || this.utilityActive
            || now < (this.tutorialAmbientAfter ?? 0) || now < (this.nextTravelRadioAt ?? 0)) return;
        const destination = LOCATIONS[player.navTargetId];
        if (!destination || (!this.autopilot && (Math.hypot(...player.velocity) < 8
            || Math.hypot(...player.position.map((v,i) => v - destination.position[i])) < hyperdriveArrivalRadius(destination) + 80))) return;
        if (this.hostilesVisibleNear(vec(player.position), HYPERDRIVE_THREAT_RADIUS)) return;
        const heard = this.save.world.travelRadioHeard ??= [];
        const line = TRAVEL_RADIO.find(entry => entry.system === player.systemId && !heard.includes(entry.id));
        if (!line) return;
        const text = t(line.text);
        const duration = Math.min(16000, Math.max(9000, text.length * 55));
        this.travelRadioUntil = now + duration / 1000;
        this.ui.showPilotLine?.(t(line.speaker), text, 'neutral', duration, true, undefined,undefined,line.speaker,undefined,false,
            line.speaker.includes('traffic control')?'stock-traffic-control':'stock-local-radio');
        this.audio?.playComms?.('steady');
        heard.push(line.id);
        this.noteChatter(text, now);
        this.nextChatterAt = now + duration / 1000 + 12;
        this.nextTravelRadioAt = now + duration / 1000 + 24;
        this.persistSave();
    }
    // Combat comms: temperament-driven chatter while engaged with the player.
    // Timid pilots cry for help when hurt or fleeing, aggressive pilots
    // threaten, flamboyant pilots showboat; steady pilots stay silent
    // professionals. Lines roll on a per-ship seeded timer, so the chatter is
    // deterministic like every other pilot roll.
    maybePilotLine(ship, position, playerPosition) {
        if (!this.chatterOpen())
            return;
        const pilot = ship.pilot;
        const pool = pilot ? PILOT_LINES[pilot.temperament] : undefined;
        if (!pool || !ship.hostile || playerPosition.distanceTo(position) > 550)
            return;
        // Combat chatter still needs eyes on the target: a hostile can't taunt a
        // dark pilot it can't resolve (or a ship hiding behind a rock).
        if (!this.shipTracksPlayer(ship))
            return;
        const engaged = ship.targetId === 'player' || ship.fleeing;
        if (!engaged)
            return;
        const hullRatio = ship.maxHull > 0 ? ship.hull / ship.maxHull : 1;
        const said = this.pilotLineHistory.get(ship.id)?.said ?? new Set();
        const cargo = this.cargoFlavor();
        // Situation-aware pick: the pool follows the fight state, evaluated so
        // the most urgent read wins. Timid pilots only speak when things go
        // wrong (hurt, fleeing, or a nervous first line); the others talk
        // through the whole fight — first contact once, then one-shot lines
        // naming the player's bounty rank (when high) or valuable sealed
        // cargo, then threats/taunts, gloating when the player is falling
        // apart, desperate when their own hull is low.
        let key;
        if (pilot.temperament === 'timid') {
            if (ship.fleeing || hullRatio < 0.45)
                key = 'distress';
            else if (hullRatio < 0.7)
                key = 'pressed';
            else if (!said.has('contact') && pool.contact?.length)
                key = 'contact';
            else if (!said.has('rank') && this.rankAware() && pool.rank?.length)
                key = 'rank';
            else if (!said.has(cargo) && cargo && pool[cargo]?.length)
                key = cargo;
        }
        else if (hullRatio < 0.2 && pool.pressed?.length)
            key = 'pressed';
        else if (this.playerLosing() && pool.gloat?.length)
            key = 'gloat';
        else if (!said.has('contact') && pool.contact?.length)
            key = 'contact';
        else if (!said.has('rank') && this.rankAware() && pool.rank?.length)
            key = 'rank';
        else if (!said.has(cargo) && cargo && pool[cargo]?.length)
            key = cargo;
        else if (pool.threat?.length)
            key = 'threat';
        else if (pool.taunt?.length)
            key = 'taunt';
        const lines = key ? pool[key] : undefined;
        if (!lines?.length || this.save.world.time < (ship.nextLineAt ?? 0))
            return;
        ship.nextLineAt = this.save.world.time + 12 + ship.aiRng() * 12;
        const line = this.pickPilotLine(ship, key, lines);
        // Chatter goes to the top-center comms bar, not the toast stack —
        // several hostiles talking should never bury real alerts.
        this.sayPilotLine(ship, key === 'rank' ? t(line).replace('{rank}', t(this.rankTitle())) : t(line), { tier: 'ambient' });
    }
    // Proximity mutter: a pilot says one thing when the player closes inside
    // PROXIMITY_RANGE — a reaction to being noticed, on top of the timed
    // combat chatter. Edge-triggered (fires when the player crosses into
    // range, not every frame) with a long cooldown, and rolled on its own
    // seeded stream so it never perturbs the combat rolls. Allies don't
    // mutter at you; steady pilots stay silent as always.
    maybeProximityLine(ship, position, playerPosition) {
        if (this.arena || ship.arenaRunWingman || this.storyLineActive())
            return;
        // A surrendered pilot pleads once more when the player closes in — a
        // single follow-up to the surrender line, then silence. No proximity
        // mutter: a beaten ship has nothing to say but "please". Fires as
        // soon as the player is within range (no edge tracking), so the plea
        // lands even if the player was already beside the ship when it gave up.
        if (ship.captured)
            return;
        if (ship.surrendered) {
            if (!ship.saidSurrenderPlead && playerPosition.distanceTo(position) <= PROXIMITY_RANGE && this.shipTracksPlayer(ship) && this.chatterOpen()) {
                ship.saidSurrenderPlead = true;
                const pool = ship.pilot ? PILOT_LINES[ship.pilot.temperament]?.plead : undefined;
                if (pool?.length) {
                    const line = pool[voicedIndex(this.voice,ship,pool,Math.floor(ship.proxRng()*pool.length))];
                    this.sayPilotLine(ship, line);
                }
            }
            return;
        }
        if (!this.chatterOpen())
            return;
        // The edge is only tracked after a short spawn grace, so a ship that
        // spawns inside range still gets its mutter a beat later instead of
        // the flag eating the approach edge before it may speak. The pilot must
        // also be able to see the player: no mutter for a dark or occluded ship.
        const tracking = this.save.world.time >= ship.spawnTime + 2;
        const within = tracking && this.shipTracksPlayer(ship) && playerPosition.distanceTo(position) <= PROXIMITY_RANGE;
        if(ship.role==='patrol' && (ship.faction==='concord' || ship.faction==='alliance')){
            if(within && !ship.nearPlayer)patrolGreeting(this,ship);
            ship.nearPlayer=within;return;
        }
        const pool = ship.pilot ? PILOT_LINES[ship.pilot.temperament] : undefined;
        // Hostile ships mutter their wary proximity lines; neutral and friendly
        // traffic say a passing line instead (see maybeNeutralChatter).
        if (within && !ship.nearPlayer && !this.deferentialPilot(ship) && pool?.proximity?.length && this.shipRelation(ship) === 'hostile'
            && this.save.world.time >= (ship.nextProximityAt ?? 0)) {
            ship.nextProximityAt = this.save.world.time + 25 + ship.proxRng() * 20;
            const line = pool.proximity[voicedIndex(this.voice,ship,pool.proximity,Math.floor(ship.proxRng()*pool.proximity.length))];
            this.sayPilotLine(ship, line, { tier: 'ambient' });
        }
        ship.nearPlayer = within;
    }
    // Neutral/friendly traffic: when the player slips close (<NEUTRAL_CHAT_RANGE)
    // a passing spacer says one line — patrols keep their official voice,
    // everyone else greets by temperament. Station-approach traders/miners
    // instead lead with market banter (a tip or grumble keyed to live prices)
    // about half the time, so the lanes sound like working pilots. A patrol
    // greet opens a short reply window (see patrolReply) that pays a tiny
    // Concord courtesy. Edge-triggered with a long cooldown and rolled on the
    // prox stream so it never perturbs the combat rolls.
    maybeNeutralChatter(ship, position, playerPosition) {
        if (this.arena || ship.arenaRunWingman || this.storyLineActive() || !this.chatterOpen())
            return;
        if(ship.role==='patrol' && (ship.faction==='concord' || ship.faction==='alliance'))return;
        if (ship.hostile || ship.surrendered || ship.captured || ship.standingDown || this.deferentialPilot(ship) || ship.search || ship.inspection)
            return;
        const tracking = this.save.world.time >= ship.spawnTime + 2;
        // The greet only lands if the ship can actually see the pilot — a dark
        // or occluded player gets no hail until they're eyeball-close.
        const within = tracking && this.shipTracksPlayer(ship) && playerPosition.distanceTo(position) <= NEUTRAL_CHAT_RANGE;
        if (within && !ship.nearNeutral && this.save.world.time >= (ship.nextNeutralChatAt ?? 0)) {
            ship.nextNeutralChatAt = this.save.world.time + 40 + ship.proxRng() * 30;
            const banter = ship.role !== 'patrol' && ship.stationTraffic && ship.proxRng() < MARKET_BANTER_CHANCE
                ? this.marketBanterLine(ship)
                : undefined;
            if (banter)
                this.sayPilotLine(ship, banter, { tier: 'ambient' });
            else if (ship.role === 'patrol') {
                const pool = PATROL_GREET_LINES;
                const line = pool[voicedIndex(this.voice,ship,pool,Math.floor(ship.proxRng()*pool.length))];
                // The cordon pilot's greeting invites a courtesy reply while it
                // is still fresh (see patrolReply / ui REPLY chip).
                if (this.sayPilotLine(ship, line, { tier: 'ambient' }))
                    this.patrolReplyWindow = { shipId: ship.id, until: this.save.world.time + PATROL_REPLY_SECONDS };
            }
            else {
                const pool = ship.pilot ? PILOT_LINES[ship.pilot.temperament]?.greet : undefined;
                if (pool?.length)
                    this.sayPilotLine(ship, pool[voicedIndex(this.voice,ship,pool,Math.floor(ship.proxRng()*pool.length))], { tier: 'ambient' });
            }
        }
        ship.nearNeutral = within;
    }
    // Market banter for a station-approach trader/miner: pick a commodity at
    // their station, compare its live price to base, and say a tip, a grumble,
    // or a flat observation accordingly. Returns undefined when no station
    // market is available, so the caller falls back to a plain greet.
    marketBanterLine(ship) {
        const service = ship.schedule;
        if (service?.manifest?.length && service.phase !== 'transfer' && !(service.terminal && service.phase === 'depart' && !service.returnTo)) {
            const item = service.manifest[0], destination = LOCATIONS[service.destinationId];
            const cargo = item.manifest ?? COMMODITIES[item.commodityId]?.name;
            if (cargo && destination) return t('We have {cargo} for {port}.', {cargo:t(cargo), port:destination.name});
        }
        const locationId = ship.stationTraffic;
        const market = this.save.world.market?.[locationId];
        const location = LOCATIONS[locationId];
        if (!market || !location)
            return undefined;
        const commodityId = MARKET_BANTER_COMMODITIES[Math.floor(ship.proxRng() * MARKET_BANTER_COMMODITIES.length)];
        const item = market[commodityId];
        if (!item)
            return undefined;
        const price = item.lastPrice;
        const base = COMMODITIES[commodityId].basePrice;
        const ratio = price / base;
        const pool = ratio >= MARKET_BANTER_GOOD_PRICE ? MARKET_BANTER_TIP_LINES
            : ratio <= MARKET_BANTER_BAD_PRICE ? MARKET_BANTER_GRUMBLE_LINES
            : MARKET_BANTER_FLAT_LINES;
        return pool[voicedIndex(this.voice,ship,pool,Math.floor(ship.proxRng()*pool.length))]
            .replace(/\{commodity\}/g, COMMODITIES[commodityId].name)
            .replace(/\{price\}/g, String(price))
            .replace(/\{station\}/g, location.shortName ?? location.name);
    }
    // The patrol greeting's reply window: live while a patrol is still waiting
    // for the courtesy. Expires on its own clock and is dropped when the ship
    // leaves the field.
    patrolReplyActive() {
        if (!this.patrolReplyWindow || this.save.world.time >= this.patrolReplyWindow.until)
            return undefined;
        const patrol = this.ships.find((ship) => ship.id === this.patrolReplyWindow.shipId && ship.hull > 0);
        if (!patrol)
            return undefined;
        return { seconds: Math.ceil(this.patrolReplyWindow.until - this.save.world.time), shipId: patrol.id };
    }
    // The player answers the cordon pilot: a brief official acknowledgment and
    // a small Concord reputation courtesy (see PATROL_REPLY_REP). One reply
    // per greeting — the window closes as soon as it is used.
    patrolReply() {
        if (!this.patrolReplyActive())
            return false;
        const patrol = this.ships.find((ship) => ship.id === this.patrolReplyWindow.shipId && ship.hull > 0);
        this.patrolReplyWindow = undefined;
        if (!patrol)
            return false;
        const line = PATROL_REPLY_LINES[voicedIndex(this.voice,patrol,PATROL_REPLY_LINES,Math.floor(patrol.proxRng()*PATROL_REPLY_LINES.length))];
        this.sayPilotLine(patrol, line);
        this.save.player.reputation.concord = clamp(this.save.player.reputation.concord + PATROL_REPLY_REP, -100, 100);
        this.ui.pushEvent(t('Acknowledged by {name}. Concord courtesy +{rep}.', { name: patrol.name, rep: PATROL_REPLY_REP }), 'success', 4200, t('CONCORD +{rep}', {rep:PATROL_REPLY_REP}));
        this.audio.play('confirm', 0.8);
        return true;
    }
    // A pilot the player has beaten before recognizes them on a later
    // encounter: one line when the player gets close, then silence. A captured
    // pilot defers (deference pool, never re-engages); one who escaped comes
    // back wary (wary pool, hostile and fighty). Fires once per ship, rolled
    // on the seeded aiRng like the rest of the chatter.
    maybeRecognitionLine(ship, position, playerPosition) {
        if (this.arena || ship.arenaRunWingman || !this.chatterOpen() || ship.saidRecognition || !ship.recognizesPlayer)
            return;
        if (playerPosition.distanceTo(position) > PROXIMITY_RANGE)
            return;
        // Recognition needs eyes too: a dark pilot is just another blip until
        // the ship can resolve them.
        if (!ship.playerIdentified || !this.shipTracksPlayer(ship))
            return;
        ship.saidRecognition = true;
        const pool = ship.pilot ? PILOT_LINES[ship.pilot.temperament]?.[this.deferentialPilot(ship) ? 'deference' : 'wary'] : undefined;
        if (!pool?.length)
            return;
        const line = pool[voicedIndex(this.voice,ship,pool,Math.floor(ship.aiRng()*pool.length))];
        this.sayPilotLine(ship, line, { tier: 'tactical' });
    }
    // A pilot the player spared occasionally pays the debt when scanned: a tip
    // about a valuable wreck (flagged on the scanner, if any remain) or a
    // market contact (supply/demand nudged so the station actually honors the
    // tip). One roll per ship, on its own seeded stream — deterministic and
    // never touching the combat rolls.
    givePilotFavor(ship) {
        const rng = seededRandom(`${this.save.world.seed}:favor:${ship.id}`);
        if (rng() >= PILOT_FAVOR_CHANCE)
            return false;
        // Half the time the favor is a wreck tip; with no wrecks left it falls
        // back to a market contact so the favor always lands.
        const wreckTip = rng() < 0.5 && this.giveWreckTip();
        return wreckTip || this.giveMarketTip(rng);
    }
    // Flag the best unscanned wreck on the scanner: the player learns exactly
    // which wreck off Mourning Line is worth the trip (the map reads the
    // scanned flag live, and the 3D marker pops on the next target sync).
    giveWreckTip() {
        const unseen = this.wreckNodes.filter((node) => node.remaining > 0 && !node.scanned && (!node.combatLoot||node.systemId===this.save.player.systemId));
        if (!unseen.length)
            return false;
        // Flag the highest-value wreck left: the tip should point at the trip
        // that's actually worth making.
        const worth = (node) => COMMODITIES[node.salvage].basePrice * node.remaining;
        const node = unseen.reduce((best, candidate) => (worth(candidate) > worth(best) ? candidate : best));
        node.scanned = true;
        if(node.combatLoot)this.save.world.combatWrecks[node.id].scanned=true;
        if (!this.save.world.scannedNodes.includes(node.id))
            this.save.world.scannedNodes.push(node.id);
        const tipCommodity = SCAN_COMMODITY_LABELS[node.salvage] ?? COMMODITIES[node.salvage].name.toUpperCase();
        this.ui.pushSensor(t('Tip: {name} carries {commodity}. Flagged on scanner.', { name: node.name, commodity: t(tipCommodity) }), 'success', 6500, t('MINERAL TIP'));
        return true;
    }
    // A trade contact: nudge one station's supply/demand so the tip is real
    // (they pay more for something, or have something below market). The price
    // drifts back toward the location's baseline over the next few cycles.
    giveMarketTip(rng) {
        const favorites = ['medicine', 'electronics', 'machinery', 'luxuries', 'arms'];
        const locationId = MARKET_LOCATION_IDS[Math.floor(rng() * MARKET_LOCATION_IDS.length)];
        const commodityId = favorites[Math.floor(rng() * favorites.length)];
        const sellTip = rng() < 0.5;
        const item = this.save.world.market[locationId][commodityId];
        if (sellTip)
            item.demand += 15;
        else
            item.supply += 15;
        refreshAllPrices(this.save.world.market, this.save.world.seed, this.save.world.economyClock);
        const tipCommodity = SCAN_COMMODITY_LABELS[commodityId] ?? COMMODITIES[commodityId].name.toUpperCase();
        this.ui.pushSensor(sellTip
            ? t('Tip: {station} pays top credit for {commodity}.', { station: LOCATIONS[locationId].shortName, commodity: t(tipCommodity) })
            : t('Tip: {station} sells {commodity} below market.', { station: LOCATIONS[locationId].shortName, commodity: t(tipCommodity) }), 'success', 6500, t('TRADE TIP'));
        return true;
    }
    // Taunt on a landed hit: ace-tier and flamboyant pilots like to talk while
    // they're winning, so a successful shot at the player feels personal. The
    // chance and cooldown roll on the ship's seeded aiRng (deterministic like
    // every other pilot roll) and the chirp announces the transmission. A
    // temperament with its own taunts (flamboyant) uses those; silent
    // temperaments borrow the ace pool when the tier earns the right to brag.
    maybeHitTaunt(attackerId) {
        if (!this.chatterOpen() || attackerId === 'player' || this.deathTimer > 0)
            return;
        const ship = this.ships.find((entry) => entry.id === attackerId && entry.hull > 0);
        const pilot = ship?.pilot;
        if (!pilot || (pilot.tier !== 'ace' && !pilot.flamboyance && pilot.temperament !== 'aggressive'))
            return;
        if (this.save.world.time < (ship.nextHitTauntAt ?? 0))
            return;
        // Who talks and how often: aces and flamboyants brag on nearly a third
        // of their volleys; aggressive pilots threaten with a smaller chance so
        // their lines land as exclamation points, not static.
        const chance = pilot.tier === 'ace' || pilot.flamboyance ? 0.35 : pilot.temperament === 'aggressive' ? 0.18 : 0;
        if (chance === 0 || ship.aiRng() >= chance)
            return;
        ship.nextHitTauntAt = this.save.world.time + 6 + ship.aiRng() * 8;
        // Talk is backed by action: an aggressive pilot who lands a hit presses
        // the next pass — tighter standoff and a shorter extend while the press
        // window lasts (see updateAttackAI), so the threat is followed by a
        // real closing run, not just words.
        if (pilot.temperament === 'aggressive')
            ship.pressingUntil = this.save.world.time + 5;
        // The line follows the moment: when the player is falling apart a
        // landed hit earns a gloat; otherwise temperament flavor first
        // (flamboyant taunts, aggressive threats), with silent temperaments
        // borrowing the ace pool when the tier earns the right to brag.
        const ownPool = PILOT_LINES[pilot.temperament];
        const gloatPool = this.playerLosing() ? (ownPool?.gloat ?? PILOT_LINES.ace.gloat) : undefined;
        const lines = gloatPool?.length ? gloatPool
            : ownPool?.taunt ?? ((pilot.tier === 'ace' || pilot.temperament === 'aggressive') ? (ownPool?.threat ?? PILOT_LINES.ace.taunt) : undefined);
        if (!lines?.length)
            return;
        const line = this.pickPilotLine(ship, 'hittaunt', lines);
        // Chatter goes to the comms bar like the timer lines — a landed shot is
        // just a sharper moment to speak up.
        this.sayPilotLine(ship, line, { tier: 'ambient' });
    }
    npcSignatureRange(ship) {
        if (ship.arrivalSignatureUntil > this.save.world.time) return this.playerStats().radarRange;
        return npcPhysicalSignatureRangeValues(
            npcFlightVariant(ship),
            Math.hypot(ship.velocity[0], ship.velocity[1], ship.velocity[2]),
            ship.speed,
            ship.emissionHeat ?? 0,
            Boolean(ship.burning || ship.burn),
            this.playerStats().radarRange,
        );
    }
    // Advance both sides of the sensor picture before AI chooses a target.
    // The NPC's awareness of the player and the player's awareness of the NPC
    // are deliberately independent: either side can have only a vague contact.
    updateSensorAwareness(ship, dt) {
        ship.emissionHeat = stepEmissionHeat(ship.emissionHeat ?? 0, dt);
        if (this.arena?.observer) {
            ship.playerTrackOccluded = false;
            ship.playerAwareness = 1;
            ship.playerSensorAwareness = 1;
            ship.playerIdentified = true;
            ship.identifiedByPlayer = true;
            return;
        }
        const player = this.tmpA.set(this.save.player.position[0], this.save.player.position[1], this.save.player.position[2]);
        const position = this.tmpB.set(ship.position[0], ship.position[1], ship.position[2]);
        const distance = position.distanceTo(player);
        const playerLight = dockLight(this,player), shipLight = dockLight(this,position);
        const storm=this.activeInstanceId==='thunderhead-deck';
        const attenuation=storm?playerSensorFactor(this,ship):1;
        const hidden=storm && ship.deckHidden;
        const clearExposureRange = Math.min(this.playerExposureRange(playerLight),inGas(this,ship.position)?radarLimit:Infinity);
        const playerExposureRange=clearExposureRange*attenuation;
        const sensorRange = dockSensorRange(shipLight, ship.dark
            ? this.npcSignatureRange(ship)
            : this.playerStats().radarRange * (ship.hostile ? THREAT_NEAREST_MULT : 1.45));
        const playerSensorRange = (inGas(this,player) ? Math.min(radarLimit,sensorRange) : sensorRange)*attenuation;
        // A ship outside both sensor envelopes is decaying by range alone. Do
        // not cast a potentially long obstacle ray that cannot change either
        // result; dense fields may carry many ambient ships.
        const sensorRelevant = distance <= Math.max(playerExposureRange, playerSensorRange, SENSOR_CLOSE_VISUAL_RANGE);
        const occluded = hidden || sensorRelevant && this.lineBlocked(position, player);
        if(storm && this.deckWeather && ship.hostile){
            if((hidden || distance>playerExposureRange && distance<=clearExposureRange) && ship.deckTracksPilot)this.deckWeather.npcConcealments++;
            ship.deckTracksPilot=!occluded && !radarOffline(this,ship) && distance<=playerExposureRange
                && ship.playerAwareness>=SENSOR_TRACK_THRESHOLD;
            const clearPilotRange=ship.dark?VISUAL_LOCK_RANGE:Math.max(this.playerStats().radarRange*1.45,VISUAL_LOCK_RANGE);
            if((hidden || distance>clearPilotRange*attenuation && distance<=clearPilotRange) && ship.deckPilotTracking)this.deckWeather.playerConcealments++;
            ship.deckPilotTracking=!occluded && !radarOffline(this,this.save.player)
                && distance<=this.lockTrackedRange(ship) && this.playerTracksShip(ship);
        }
        ship.playerTrackOccluded = storm && (radarOffline(this,ship)||distance>playerExposureRange) || inGas(this,ship.position) && distance>radarLimit || occluded || playerLight<0 && distance>closeInShadow;
        const shipHidden = occluded || shipLight<0 && distance>closeInShadow;

        ship.playerAwareness = stepSensorAwareness(
            ship.playerAwareness ?? 0,
            distance,
            playerExposureRange,
            ship.playerTrackOccluded,
            playerLight>0 || this.playerIdentityBroadcasting(),
            dt,
        );
        if (this.playerIdentityBroadcasting() && ship.playerAwareness >= SENSOR_CONTACT_THRESHOLD)
            ship.playerIdentified = true;
        if (ship.playerAwareness >= SENSOR_TRACK_THRESHOLD && !ship.playerTrackOccluded) {
            const last = ship.lastResolvedPlayer ?? (ship.lastResolvedPlayer = [0, 0, 0]);
            last[0] = player.x;
            last[1] = player.y;
            last[2] = player.z;
        }

        ship.playerSensorAwareness = stepSensorAwareness(
            ship.playerSensorAwareness ?? 0,
            distance,
            playerSensorRange,
            shipHidden,
            shipLight>0 || !ship.dark,
            dt,
        );
        if ((!ship.dark && ship.playerSensorAwareness >= SENSOR_CONTACT_THRESHOLD)
            || ship.scanned
            || ship.playerSensorAwareness >= SENSOR_IDENTIFY_THRESHOLD)
            ship.identifiedByPlayer = true;
        if (ship.playerSensorAwareness >= SENSOR_CONTACT_THRESHOLD && (!storm || !occluded && distance<=this.lockTrackedRange(ship)) && !(shipLight<0 && shipHidden)) {
            const last = ship.lastSeenPosition ?? (ship.lastSeenPosition = [0, 0, 0]);
            last[0] = ship.position[0];
            last[1] = ship.position[1];
            last[2] = ship.position[2];
            ship.lastSeenAt = this.save.world.time;
        }
    }
    // Search AI. Only a ship that already had the player resolved and then lost
    // the signal opens a search: a patrol that watched a dark contact vanish
    // (the blue sweep ring) or a hostile actually targeting the player that
    // lost the resolve (the red sweep ring). The searcher flies to the
    // last-known waypoint, then randomly fans out across the 100-km sweep
    // radius for a timed window before giving up for a cooldown. A dark player
    // shakes the search by outrunning it (speed bleed — the approach is slower
    // than a lit hull's cruise), by breaking line of sight (occlusion — the
    // sweep ends at the last-known position), or by dropping the
    // beam/transponder at range (the vanished-signal trigger). Re-resolving
    // the player closes the search on the spot: a patrol hails a firm contact,
    // a hostile re-engages. Returns true while the ship is mid-search — its
    // movement is the travel AI on the sweep point, not a live chase.
    updateSearchAI(ship, dt) {
        if(ship.faction==='alliance' && !ship.hostile)return false;
        if (this.arena?.observer)
            return false;
        const isPatrol = ship.role === 'patrol' && !ship.hostile;
        const huntingPlayer = (ship.hostile || ship.role === 'pirate' || ship.role === 'bounty' || ship.role === 'escort') && ship.targetId === 'player';
        if (!isPatrol && !huntingPlayer)
            return false;
        // Allocation-free: awareness was advanced immediately before this
        // dispatch. Search consumes the staged track and its stored last-known
        // tuple; it never asks for the player's live position after contact is
        // lost.
        const player = this.tmpA.set(this.save.player.position[0], this.save.player.position[1], this.save.player.position[2]);
        const position = this.tmpB.set(ship.position[0], ship.position[1], ship.position[2]);
        const identityLive = this.playerIdentityBroadcasting();
        const dark = !identityLive;
        const resolvedNow = this.shipTracksPlayer(ship);
        const wasResolved = Boolean(ship.resolvedPlayerLast);
        if (isPatrol) {
            const distance = position.distanceTo(player);
            const localAlert = this.localSecurityAlertActive();
            const routineCheck = ship.routineInspectionDue && !ship.routineInspectionDone && distance <= PATROL_INSPECTION_RANGE;
            // Cargo itself is not knowable before the scan. Patrols challenge
            // ships because they are dark, match a local alert, or were picked
            // for a seeded routine inspection — never because the code has
            // secretly looked inside the player's hold.
            if (!ship.inspection && !ship.search && resolvedNow && (dark || localAlert || routineCheck) && this.save.world.time >= (ship.catchCooldownUntil ?? 0))
                this.beginPatrolInspection(ship);
            // Reacquiring a challenged vessel closes the sweep and resumes the
            // same inspection; switching the transponder on never erases it.
            if (ship.inspection && resolvedNow && ship.search)
                this.endSearch(ship, 'found');
            if (ship.inspection && this.updatePatrolInspection(ship, dt, resolvedNow)) {
                ship.resolvedPlayerLast = resolvedNow;
                return true;
            }
            // A challenged contact that vanishes is pursued at the last-known
            // position. Unchallenged clean traffic is left alone.
            if (!ship.search && wasResolved && !resolvedNow && ship.inspection && this.save.world.time >= (ship.searchCooldownUntil ?? 0)) {
                this.beginSearch(ship, ship.lastResolvedPlayer ?? player, 'patrol');
                this.announceSearchStart(ship, 'patrol');
            }
        }
        else if (!ship.search && wasResolved && !resolvedNow && this.save.world.time >= (ship.searchCooldownUntil ?? 0)) {
            // A hostile actually targeting the player that lost the resolve
            // sweeps the last-known spot instead of flying at the live chase.
            this.beginSearch(ship, ship.lastResolvedPlayer ?? player, 'hostile');
            this.announceSearchStart(ship, 'hostile');
        }
        if(huntingPlayer && !resolvedNow && inGas(this,ship.position)
            && this.save.world.time >= (ship.searchCooldownUntil??0)){
            const heard=this.veilNoiseAt!==undefined && this.veilNoiseAt!==ship.veilHeardAt
                && this.save.world.time-this.veilNoiseAt<.25 && position.distanceToSquared(player)<850**2;
            if(heard && this.save.world.time-(ship.veilHeardAt??-Infinity)>3){
                ship.veilHeardAt=this.veilNoiseAt;
                this.tmpC.set(Math.round(player.x/100)*100,Math.round(player.y/100)*100,Math.round(player.z/100)*100);
                this.beginSearch(ship,this.tmpC,'hostile');
            }else if(!ship.search)this.beginSearch(ship,veilCenter,'hostile');
        }
        ship.resolvedPlayerLast = resolvedNow;
        if (!ship.search)
            return false;
        const search = ship.search;
        // Found again: the search is over — a patrol hails a firm contact, a
        // hostile re-engages (the attack AI takes over this same frame).
        if (resolvedNow) {
            this.endSearch(ship, 'found');
            return false;
        }
        const anchor = this.tmpC.set(search.anchor[0], search.anchor[1], search.anchor[2]);
        if (search.phase === 'approach') {
            // Last-known-position waypoint: fly to the anchor, then sweep. If
            // the anchor is unreachable (tucked inside rocks the avoidance
            // orbits), the approach deadline hands off to the sweep anyway.
            ship.destination = search.anchor;
            ship.searchHold = true;
            // The approach completes on arrival, on the deadline, or when the
            // lane is genuinely blocked: after a few seconds of visibly trying,
            // a searcher that has a rock between it and the spot stops grinding
            // the rock (wasted time and a crash risk) and the sweep fans out
            // from the near side instead. "Blocked" means the lane has a rock
            // in it AND the searcher has stopped making progress toward the
            // anchor — a stall, not a proximity test — so a rock sitting 100+
            // units out can't keep the hull grinding outside the old 120 gate.
            // Stalled = no meaningful progress toward the anchor for 3 seconds.
            // The improvement timestamp only refreshes when the ship actually
            // beats its best distance by >1 unit, so a slow-but-closing weave
            // around a rock never misreads as stuck — only a hull grinding the
            // rock's face (or an orbit that stopped shrinking) hands off.
            const approachDist = position.distanceTo(anchor);
            if (approachDist < (search.approachNearest ?? Infinity) - 1) {
                search.approachNearest = approachDist;
                search.approachImprovedAt = this.save.world.time;
            }
            const stalled = this.save.world.time - (search.approachImprovedAt ?? search.startedAt) >= 3;
            // Two independent blocked-lane gates, either of which hands off to
            // the sweep: the stall detector catches a rock 100+ units out that
            // the hull grinds against (no progress for 3 s), and the proximity
            // gate catches a rock sitting near the anchor that the approach
            // orbits instead of closing (the orbit shrinks too slowly to read
            // as a stall, so the 20 s deadline would otherwise burn).
            const blockedNear = this.save.world.time - search.startedAt >= 3 && this.lineBlocked(position, anchor)
                && (stalled || position.distanceTo(anchor) < 120);
            if (position.distanceTo(anchor) < 26 || this.save.world.time >= (search.approachDeadline ?? Infinity) || blockedNear) {
                search.phase = 'sweep';
                search.sweepUntil = this.save.world.time + SEARCH_SWEEP_SECONDS;
                search.fanUntil = 0;
                search.fanPoint = undefined;
            }
        }
        else {
            // Random fan-out: pick a new waypoint inside the sweep radius on
            // arrival (or every few seconds) so the sweep reads as a widening
            // hunt rather than an orbit. All rolls use the ship's seeded rng so
            // headless probes stay deterministic.
            if (!search.fanPoint || this.save.world.time >= (search.fanUntil ?? 0) || position.distanceTo(this.tmpD.set(search.fanPoint[0], search.fanPoint[1], search.fanPoint[2])) < 26) {
                const rng = typeof ship.proxRng === 'function' ? ship.proxRng : ship.aiRng;
                // Fan points must be clear of field obstacles: a sweep that
                // aims a fast hull at a point inside a rock is a suicide run,
                // and not dying outranks the fan-out. Re-roll against the
                // seeded stream, so probes stay exact.
                const obstacles = this.activeFieldObstacles();
                const shipRadius = npcCollisionRadius(ship);
                let fan = undefined;
                if (upperHuntPoint(this,ship,position,anchor,this.tmpP2)
                    && this.entryPositionClear(this.tmpP2,obstacles,shipRadius+16)) fan=tuple(this.tmpP2);
                for (let attempt = 0; !fan && attempt < 5; attempt += 1) {
                    const angle = rng() * Math.PI * 2;
                    const radial = SEARCH_RADIUS * (0.2 + rng() * 0.8);
                    this.tmpP2.set(
                        anchor.x + Math.cos(angle) * radial,
                        anchor.y + (rng() - 0.5) * SEARCH_RADIUS * 0.5,
                        anchor.z + Math.sin(angle) * radial,
                    );
                    if(attempt===0 && inGas(this,ship.position) && position.distanceToSquared(this.tmpD.fromArray(veilCenter))<1200**2)
                        this.tmpP2.lerp(this.tmpD,.75);
                    if (!obstacles.length || this.entryPositionClear(this.tmpP2, obstacles, shipRadius + 16)) {
                        fan = tuple(this.tmpP2);
                        break;
                    }
                }
                if (!fan) {
                    // Every roll landed inside the cluster: climb to a clear
                    // altitude above (or below) the anchor instead of aiming a
                    // fast hull into a rock. The belt's rocks are thin in y, so
                    // the vertical escape is almost always free.
                    this.tmpP2.set(anchor.x, anchor.y + SEARCH_RADIUS * 0.5, anchor.z);
                    if (obstacles.length && !this.entryPositionClear(this.tmpP2, obstacles, shipRadius + 16))
                        this.tmpP2.set(anchor.x, anchor.y - SEARCH_RADIUS * 0.5, anchor.z);
                    fan = tuple(this.tmpP2);
                }
                search.fanPoint = fan;
                search.fanUntil = this.save.world.time + 3 + rng() * 2;
            }
            ship.destination = search.fanPoint;
            ship.searchHold = true;
            if (this.save.world.time >= search.sweepUntil)
                this.endSearch(ship, 'giveup');
        }
        return true;
    }
    playerInspectionPatrol() {
        return this.ships.find((entry) => entry.hull > 0 && entry.role === 'patrol' && entry.inspection);
    }
    beginPatrolInspection(ship) {
        if (isTutorialGuided(this.save)) return false;
        if (ship.inspection)
            return false;
        const active = this.playerInspectionPatrol();
        if (active && active.id !== ship.id)
            return false;
        ship.inspection = {
            phase: 'hail',
            startedAt: this.save.world.time,
            replyUntil: this.save.world.time + PATROL_INSPECTION_REPLY_SECONDS,
            pursuitUntil: 0,
            scanProgress: 0,
            refusalLogged: false,
            holdPoint: [...ship.position],
        };
        ship.routineInspectionDone = true;
        ship.searchHold = true;
        const speed = displaySpeed(PATROL_INSPECTION_SPEED);
        const pool=PATROL_INSPECTION_LINES.hail;
        const line=pool[voicedIndex(this.voice,ship,pool,Math.floor(ship.proxRng()*pool.length),{name:ship.name,speed})];
        this.sayPilotLine(ship, t(line, { name: ship.name, speed }));
        this.ui.pushSensor(t('PATROL HAIL · TRANSMIT ID · SLOW BELOW {speed}', { speed }), 'warning', 5200, t('PATROL HAIL'));
        this.audio.play('alert');
        return true;
    }
    clearPatrolInspection(ship, cooldown = SEARCH_COOLDOWN) {
        ship.inspection = undefined;
        ship.searchHold = false;
        ship.destination = undefined;
        ship.catchCooldownUntil = this.save.world.time + cooldown;
    }
    updatePatrolInspection(ship, dt, resolvedNow) {
        const inspection = ship.inspection;
        if (!inspection)
            return false;
        if (ship.hostile || ship.hull <= 0) {
            this.clearPatrolInspection(ship);
            return false;
        }
        if (!resolvedNow) {
            inspection.phase = 'pursuit';
            inspection.scanProgress = Math.max(0, inspection.scanProgress - dt * 0.8);
            return false;
        }

        const dx = ship.position[0] - this.save.player.position[0];
        const dy = ship.position[1] - this.save.player.position[1];
        const dz = ship.position[2] - this.save.player.position[2];
        const distance = Math.hypot(dx, dy, dz);
        const speed = Math.hypot(this.save.player.velocity[0], this.save.player.velocity[1], this.save.player.velocity[2]);
        const compliant = this.playerIdentityBroadcasting()
            && speed <= PATROL_INSPECTION_SPEED
            && this.save.player.throttle <= 0.25
            && distance <= PATROL_INSPECTION_RANGE;

        // Hold a safe inspection standoff. The point updates in place so the
        // hot path does not allocate a destination tuple every fixed step.
        const hold = inspection.holdPoint;
        const standOff = inspection.phase === 'scan' ? 150 : 105;
        if (distance > standOff + 30) {
            const inv = distance > 0.001 ? 1 / distance : 0;
            hold[0] = this.save.player.position[0] + dx * inv * standOff;
            hold[1] = this.save.player.position[1] + dy * inv * standOff;
            hold[2] = this.save.player.position[2] + dz * inv * standOff;
        }
        else {
            hold[0] = ship.position[0];
            hold[1] = ship.position[1];
            hold[2] = ship.position[2];
        }
        ship.destination = hold;
        ship.searchHold = true;

        if (compliant) {
            inspection.phase = 'scan';
            inspection.scanProgress = Math.min(PATROL_INSPECTION_SCAN_SECONDS, inspection.scanProgress + dt);
            if (inspection.scanProgress >= PATROL_INSPECTION_SCAN_SECONDS) {
                if (this.holdingSmuggleCargo()) {
                    this.clearPatrolInspection(ship, 45);
                    this.bustSmuggler(ship);
                }
                else {
                    const lines = PATROL_INSPECTION_LINES.clear;
                    this.sayPilotLine(ship, lines[Math.floor(ship.proxRng() * lines.length)]);
                    this.ui.pushSensor(t('INSPECTION COMPLETE · MANIFEST CLEAR'), 'success', 4200, t('MANIFEST CLEAR'));
                    this.clearPatrolInspection(ship);
                    this.audio.play('confirm');
                }
                return false;
            }
            return true;
        }

        inspection.scanProgress = Math.max(0, inspection.scanProgress - dt * 0.65);
        if (inspection.phase === 'scan')
            inspection.phase = inspection.refusalLogged ? 'pursuit' : 'hail';
        if (!inspection.refusalLogged && this.save.world.time >= inspection.replyUntil) {
            inspection.refusalLogged = true;
            inspection.phase = 'pursuit';
            inspection.pursuitUntil = this.save.world.time + 20;
            const identified = Boolean(ship.playerIdentified);
            if (identified) {
                this.save.player.reputation.concord = clamp(this.save.player.reputation.concord + PATROL_REFUSAL_REP, -100, 100);
                this.ui.pushEvent(t('Inspection refused. Concord standing {rep}.', { rep: PATROL_REFUSAL_REP }), 'danger', 4400, t('CONCORD {rep}', {rep:PATROL_REFUSAL_REP}));
            }
            else {
                this.raiseLocalSecurityAlert(90);
                this.ui.pushEvent(t('Unidentified vessel escaped inspection. Local patrols are alert.'), 'warning', 4400, t('PATROL ALERT'));
            }
            const lines = PATROL_INSPECTION_LINES.refusal;
            this.sayPilotLine(ship, lines[Math.floor(ship.proxRng() * lines.length)]);
        }
        if (inspection.refusalLogged && this.save.world.time >= inspection.pursuitUntil) {
            this.clearPatrolInspection(ship);
            return false;
        }
        return true;
    }
    // Compatibility entry point used by older probes: a dark catch now starts
    // a challenge and never changes reputation or cargo immediately.
    catchDarkPatrol(ship) {
        return this.beginPatrolInspection(ship);
    }
    // Whether the hold currently carries any syndicate-sealed cargo.
    holdingSmuggleCargo() {
        return (this.save.player.sealedCargo ?? []).some((cargo) => cargo.smuggled);
    }
    bustSmuggler(patrol) {
        this.smugglerBustCooldownUntil = this.save.world.time + 45;
        const seized = this.save.player.sealedCargo.filter((cargo) => cargo.smuggled);
        this.save.player.sealedCargo = this.save.player.sealedCargo.filter((cargo) => !cargo.smuggled);
        // Every active dark-goods contract tied to the seized crates fails.
        const failed = [];
        for (const mission of [...this.save.activeMissions]) {
            if (mission.kind !== 'smuggle')
                continue;
            if (failMission(this.save, mission))
                failed.push(missionTitle(mission));
        }
        const units = seized.reduce((sum, cargo) => sum + cargo.units, 0);
        const fine = SMUGGLE_BUST_FINE + units * SMUGGLE_BUST_PER_UNIT;
        const paid = Math.min(fine, this.save.player.credits ?? 0);
        this.save.player.credits = (this.save.player.credits ?? 0) - paid;
        recordSortieCredit(this.save, -paid, 'fees');
        this.save.player.reputation.concord = clamp(this.save.player.reputation.concord + SMUGGLE_BUST_REP, -100, 100);
        const line = PATROL_BUST_LINES[Math.floor(patrol.proxRng() * PATROL_BUST_LINES.length)];
        this.sayPilotLine(patrol, line);
        this.ui.pushEvent(t('Busted by {patrol}: {units} units of syndicate cargo seized, {fine} fine, Concord standing {rep}.{note}', { patrol: patrol.name, units, fine: formatCredits(paid), rep: SMUGGLE_BUST_REP, note: failed.length ? t(' Contract failed: {name}.', { name: failed[0] }) : '' }), 'danger', 6200, t('CARGO SEIZED'));
        this.audio.play('warning');
    }
    // Comms the moment a ship that had the pilot resolved loses the signal and
    // opens a sweep: the player is told, in the searching ship's voice, that it
    // lost them. The patrol marks the search on the radar. The line pick is a
    // pure function of the search start time so it never perturbs a ship's roll
    // streams (headless probes stay bit-exact); the sensor note is
    // unconditional, the spoken line obeys the chatter gap like every other.
    announceSearchStart(ship, kind) {
        const started = ship.search?.startedAt ?? this.save.world.time;
        if (kind === 'patrol') {
            const pool = PATROL_SEARCH_LINES.lost;
            if (pool?.length && this.chatterOpen())
                this.sayPilotLine(ship, pool[Math.floor(started * 7) % pool.length], { tier: 'tactical' });
        }
        else {
            const pool = SEARCH_LOST_HOSTILE_LINES;
            if (pool?.length && this.chatterOpen())
                this.sayPilotLine(ship, pool[Math.floor(started * 7) % pool.length], { tier: 'tactical' });
        }
    }
    // Open a search at the last-known position. The anchor arrives as a tuple
    // (the recorded last-resolved position) or a Vector3 — normalize before
    // converting, since tuple() reads .x/.y/.z.
    beginSearch(ship, anchor, kind) {
        const anchorPoint = anchor instanceof THREE.Vector3 ? anchor : vec(anchor);
        ship.search = {
            phase: 'approach',
            kind,
            anchor: tuple(anchorPoint),
            startedAt: this.save.world.time,
            approachDeadline: this.save.world.time + SEARCH_APPROACH_TIMEOUT,
            // Closest the approach has reached so far, and when that best was
            // last beaten — a stall (no progress for 3 s) with a rock in the
            // lane hands off to the sweep.
            approachNearest: Infinity,
            approachImprovedAt: undefined,
            sweepUntil: 0,
            fanUntil: 0,
            fanPoint: undefined,
        };
        ship.searchHold = true;
        ship.destination = tuple(anchorPoint);
    }
    // Close a search. Every outcome sets the give-up cooldown so a fresh
    // trigger cannot re-open on the same spot immediately.
    endSearch(ship, outcome) {
        const kind = ship.search?.kind;
        // A battery that recovered contact on range-control intel has a new
        // firing position. Returning to the old one would cross the curtain again.
        if (outcome === 'found' && ship.search?.urgent && ship.batteryStation) {
            for (let i=0;i<3;i++) ship.batteryStation[i]=ship.position[i];
            ship.batteryReturning=false;
        }
        ship.search = undefined;
        ship.searchHold = false;
        ship.destination = undefined;
        ship.resolvedPlayerLast = false;
        ship.searchCooldownUntil = this.save.world.time + SEARCH_COOLDOWN;
        if (kind === 'patrol') {
            if (outcome === 'found')
                this.sayPilotLine(ship, PATROL_SEARCH_LINES.firm[voicedIndex(this.voice,ship,PATROL_SEARCH_LINES.firm,Math.floor(ship.proxRng()*PATROL_SEARCH_LINES.firm.length))]);
            if (outcome === 'giveup' && ship.inspection)
                this.clearPatrolInspection(ship);
        }
        // A hostile 'found' ends quietly — the re-engaged fight speaks for itself.
    }
    // Drop a search without the cooldown: used when a patrol acquires a fight
    // target and combat takes over.
    clearSearch(ship) {
        ship.search = undefined;
        ship.searchHold = false;
        ship.destination = undefined;
        ship.resolvedPlayerLast = false;
    }
    // A hunter's first hail on a fresh ship victim (see the pursuit hook in
    // shipAI.updateShipAI) — temperament-flavored, one voice at a time.
    hailHuntChase(ship) {
        if (!this.chatterOpen())
            return;
        const lines = PIRATE_CHASE_LINES[ship.pilot?.temperament] ?? PIRATE_CHASE_LINES.steady;
        if (lines?.length)
            this.sayPilotLine(ship, lines[Math.floor(ship.aiRng() * lines.length)], { tier: 'tactical' });
    }
    // A readable label for a ship's current task, for the target monitor's
    // readout once the ship is scanned (see buildHudModel). Trade and smuggle
    // legs name the ports so the hierarchy reads in-game.
    shipRoleLabel(ship) {
        if (ship.schedule?.hullId) return MARCH_HULLS[ship.schedule.hullId].name;
        return t(ship.guild==='bounty'&&ship.faction==='independents'?'BOUNTY HUNTER':ship.capitalClass ? ship.capitalClass.toUpperCase() : ship.role.toUpperCase());
    }
    shipTaskLabel(ship) {
        const task = ship.task;
        if (!task)
            return t('IN TRANSIT');
        const short = (id) => (id && LOCATIONS[id] ? LOCATIONS[id].shortName : undefined);
        switch (task.kind) {
            case 'scheduled': return ship.schedule.patrol ? ship.schedule.airspace : ship.name;
            case 'trade': {
                const from = short(task.origin);
                const to = short(task.port);
                return from && to ? t('TRADING — {from} → {to}', { from, to }) : to ? t('TRADING — {to}', { to }) : t('IN TRANSIT');
            }
            case 'smuggle': {
                const to = short(task.port);
                return to ? t('SMUGGLING — {to}', { to }) : t('SMUGGLING');
            }
            case 'patrol':
                return t('ON PATROL LANE');
            case 'mine':
                return t('WORKING THE SHATTERED CROWN');
            case 'salvage':
                return t('STRIPPING A WRECK');
            case 'hunt':
                return ship.hostile ? t('HUNTING') : t('IN TRANSIT');
            case 'flee':
                return t('FLEEING');
            default:
                return t('IN TRANSIT');
        }
    }
    // One clear word for what the locked ship is DOING right now — the
    // target monitor's heading badge. Deliberately coarser than shipTaskLabel:
    // the label names a living (trade legs, patrol lanes), while this names
    // the manoeuvre the pilot is watching through the canopy, and it must fit
    // the corner slot at phone width in both languages. Priority order is
    // story first (surrender, distress), then combat, then the working legs.
    shipActionWord(ship) {
        if (ship.captured)
            return 'ADRIFT';
        if (ship.surrendered)
            return 'YIELDING';
        if (ship.poweredDown)
            return 'OFFLINE';
        if (this.save.world.time < (ship.distressUntil ?? 0))
            return 'DISTRESS';
        if (ship.mug && ship.holdFire)
            return 'DEMAND';
        if (ship.standingDown)
            return 'BREAKING';
        if (ship.fleeing || ship.task?.kind === 'flee')
            return 'FLEE';
        if (ship.evasiveUntil > this.save.world.time)
            return 'EVADE';
        if (ship.arrest)
            return 'ARREST';
        if (ship.targetId === 'player'
            || (ship.targetId && combatTargetEligible(this.ships.find((entry) => entry.id === ship.targetId) ?? {})))
            return 'ATTACKING';
        if (ship.capitalAttack === 'CHARGING' || ship.capitalAttack === 'SALVO')
            return ship.capitalAttack === 'CHARGING' ? 'CHARGING' : 'SALVO';
        if (ship.hostile)
            return 'HUNT';
        switch (ship.task?.kind) {
            case 'scheduled':
                return ship.schedule.patrol ? 'PATROL' : ship.schedule.phase === 'transfer' ? 'TRANSFER' : 'IN TRANSIT';
            case 'mine':
                return 'MINING';
            case 'salvage':
                return 'SALVAGE';
            case 'smuggle':
                return 'SMUGGLE';
            case 'trade':
                return 'TRADING';
            case 'patrol':
                return 'PATROL';
            default:
                return 'TRANSIT';
        }
    }
    // Interaction: patrols arrest dark smugglers. A patrol that resolves a
    // dark smuggler hails them to stop; the smuggler either dumps the hold
    // (drifting pickups) or bolts, and the patrol gives chase until the
    // window closes, then returns to its lane. Pure comms/ambient — the
    // player's standing is untouched. Returns true while a chase is active so
    // the dispatch sends the patrol after the smuggler instead of its lane.
    updatePatrolArrest(ship) {
        if (isTutorialGuided(this.save)) return false;
        if (!this.emergentMugs || this.arena || ship.role !== 'patrol' || ship.hostile || ship.targetId)
            return false;
        const time = this.save.world.time;
        if (ship.arrest) {
            const smuggler = this.ships.find((entry) => entry.id === ship.arrest.smugglerId && entry.hull > 0);
            if (!smuggler || time >= ship.arrest.until) {
                this.endPatrolArrest(ship, smuggler);
                return false;
            }
            // Give chase: aim at a lead point ahead of the fleeing smuggler.
            const position = vec(ship.position);
            const lead = vec(smuggler.position).addScaledVector(vec(smuggler.velocity), 2.5);
            ship.destination = tuple(lead);
            return true;
        }
        if (time < (ship.arrestCooldownUntil ?? 0))
            return false;
        const position = vec(ship.position);
        const smuggler = this.ships.find((entry) => entry.hull > 0 && entry !== ship && entry.smuggling && entry.dark
            && !entry.surrendered && !entry.captured && !entry.poweredDown
            && time >= (entry.arrestCooldownUntil ?? 0)
            && vec(entry.position).distanceTo(position) < PATROL_ARREST_RANGE
            && this.canSee(position, entry.position, true, vec(entry.velocity).length(), entry.speed));
        if (!smuggler)
            return false;
        this.beginPatrolArrest(ship, smuggler);
        return true;
    }
    beginPatrolArrest(ship, smuggler) {
        const time = this.save.world.time;
        const rng = seededRandom(`${this.save.world.seed}:arrest:${ship.id}:${smuggler.id}:${Math.floor(time)}`);
        ship.arrest = { smugglerId: smuggler.id, until: time + randomBetween(rng, PATROL_ARREST_MIN_SECONDS, PATROL_ARREST_MAX_SECONDS) };
        ship.arrestCooldownUntil = time + 45 + rng() * 30;
        smuggler.arrestCooldownUntil = time + 60 + rng() * 40;
        smuggler.arrestedBy = ship.id;
        const line = PATROL_ARREST_LINES.hail[Math.floor(rng() * PATROL_ARREST_LINES.hail.length)].replace(/\{smuggler\}/g, smuggler.name);
        this.sayPilotLine(ship, line);
        if (rng() < SMUGGLER_DUMP_CHANCE) {
            // Dump the hold: the evidence hits space and the patrol breaks off
            // — the smuggler is burned, so it becomes ordinary traffic.
            smuggler.smuggling = false;
            if (smuggler.task?.kind === 'smuggle')
                smuggler.task.kind = 'trade';
            const commodity = SMUGGLER_HOLD_POOL[Math.floor(rng() * SMUGGLER_HOLD_POOL.length)];
            this.spawnPickup(commodity, smuggler.position, 'combat', 1 + Math.floor(rng() * 2));
            this.endPatrolArrest(ship, smuggler, true);
        }
        else {
            // Run: the smuggler bolts and the patrol gives chase.
            smuggler.task = { kind: 'flee', prior: smuggler.task, awayFrom: [...smuggler.position] };
        }
    }
    endPatrolArrest(ship, smuggler, quiet = false) {
        ship.arrest = undefined;
        if (smuggler) {
            smuggler.arrestedBy = undefined;
            if (smuggler.task?.kind === 'flee')
                smuggler.task = smuggler.task.prior ?? { kind: 'trade', phase: 'leg', origin: undefined, port: undefined, dwellUntil: 0, dwellPoint: undefined };
        }
        if (quiet)
            return;
        const rng = seededRandom(`${this.save.world.seed}:arrest-end:${ship.id}:${Math.floor(this.save.world.time)}`);
        this.sayPilotLine(ship, PATROL_ARREST_LINES.giveup[Math.floor(rng() * PATROL_ARREST_LINES.giveup.length)]);
    }
    // Active search sweeps for the radar: one ring per searching ship, drawn
    // at the last-known-position anchor at the sweep radius — blue for a
    // Concord patrol, red for a hostile — so a hunt near the pilot is visible
    // on the disc, not just a sensor-log note. A search whose anchor sits far
    // past the horizon still reads: the ring clamps to the disc rim in the
    // anchor's direction (like the distress beacon), carrying a distance
    // readout, so a sweep hundreds of km behind the pilot is never silently
    // culled.
    searchRings() {
        const rings = [];
        const player = vec(this.save.player.position);
        const inverse = quat(this.save.player.rotation).invert();
        const range = this.playerStats().radarRange;
        for (const ship of this.ships) {
            if (ship.hull <= 0 || !ship.search)
                continue;
            const relative = vec(ship.search.anchor).sub(player).applyQuaternion(inverse);
            const distance = Math.hypot(relative.x, relative.z);
            const scale = Math.max(range, distance);
            // Same normalization as radarContacts: far anchors compress toward
            // the disc edge, and the ring radius scales with that same scale.
            const beyond = distance > range * 1.45;
            rings.push({
                x: clamp(relative.x / scale, -1, 1) * (beyond ? 0.9 : 1),
                y: clamp(relative.z / scale, -1, 1) * (beyond ? 0.9 : 1),
                fraction: Math.max(SEARCH_RADIUS / scale, beyond ? 0.05 : 0),
                color: ship.search.kind === 'hostile' ? 'red' : 'blue',
                beyond,
                distance: Math.round(distance),
            });
        }
        return rings;
    }
    resolveShipTarget(ship) {
        if(this.deckWeather)checkPreviousDeckTarget(this,ship);
        const authored=this.explorationCombatTarget(ship);
        if(authored!==undefined)return authored;
        const now = this.save.world.time;
        const observerCombat = Boolean(this.arena?.observer && ship.observerTeam);
        const hunter = ship.hostile || ship.faction==='pirates';
        const playerAvailable = !observerCombat && this.save.player.hull > 0 && !this.save.player.dockedAt;

        ship.npcTargetReason = undefined;
        // A hired wingman's lock is decided by its standing order, which is
        // range-gated against the pilot (see arenaRunSession: applyWingmanOrder).
        // Project that stored decision here. With a target the AI flies attack
        // manoeuvres whatever the weapon state, so an empty lock is what keeps a
        // station-keeping or breaking-off wingman on its travel leg instead of
        // in the fight.
        if(ship.arenaObjectiveAttacker&&this.runBattle?.target?.hull>0){
            const transport=this.runBattle.target;
            ship.targetId=transport.id;ship.npcTargetReason='objective';
            return npcTargetSnapshot(ship,transport.position,transport.velocity);
        }
        if(ship.backup){
            const enemy=ship.backupTarget;
            ship.targetId=enemy && combatTargetEligible(enemy) && enemy.hostile ? enemy.id : undefined;
            if(ship.targetId)return npcTargetSnapshot(ship,enemy.position,enemy.velocity);
            return;
        }
        if (ship.arenaRunWingman) {
            const wingTarget = ship.wingmanTargetId
                ? this.ships.find((entry) => entry.id === ship.wingmanTargetId && entry.hull > 0 && !entry.arenaFriendlyObjective)
                : undefined;
            ship.targetId = wingTarget?.id;
            if (!wingTarget || dockConceals(this,wingTarget.position,ship.position)
                || inGas(this,ship.position) && !this.canSee(ship.position,wingTarget.position,wingTarget.dark,npcSpeed(wingTarget.velocity),wingTarget.speed)
                || this.activeInstanceId==='thunderhead-deck' && (radarOffline(this,ship)||hiddenByCloud(ship.position,wingTarget.position,this.deckWeather)))
                return undefined;
            ship.npcTargetReason = 'wingman';
            this.deckWeather?.trackedOpponents.set(ship,wingTarget);
            return npcTargetSnapshot(ship, wingTarget.position, wingTarget.velocity);
        }
        if (ship.surrendered || ship.standingDown || this.deferentialPilot(ship)) {
            ship.targetId = undefined;
            return undefined;
        }

        // Shared target priority for observer and live combat: answer fire,
        // preserve a live lock, then acquire the nearest valid opponent. The
        // observer never falls back to the hidden player actor at map origin.
        let selectedId;
        let selectedReason;
        const recentThreatId = ship.combatThreatId && now < (ship.combatThreatUntil ?? -Infinity) ? ship.combatThreatId : undefined;
        const bait = ship.drawnBy && drawingWing(this,ship);
        if(bait && npcTargetIsValid(this,ship,bait,observerCombat,true)){selectedId=bait.id;selectedReason='drawfire';}
        else if (recentThreatId === 'player') {
            if (playerAvailable && hunter && this.shipTracksPlayer(ship)) {
                selectedId = 'player';
                selectedReason = 'threat';
            }
        }
        else if (recentThreatId) {
            for (const entry of this.ships) {
                if (entry.id !== recentThreatId || !npcTargetIsValid(this, ship, entry, observerCombat, true))
                    continue;
                selectedId = entry.id;
                selectedReason = 'threat';
                break;
            }
        }

        // A ship actively targeting us outranks a previous lock. This covers
        // observer replacement targets and normal NPC self-defence even when
        // the incoming projectile has not registered a hit yet.
        if (!selectedId) {
            let attacker;
            let bestDistSq = Infinity;
            let currentAttacker;
            let currentDistSq = Infinity;
            for (const entry of this.ships) {
                if (entry.targetId !== ship.id || !npcTargetIsValid(this, ship, entry, observerCombat, true))
                    continue;
                const distance = tupleDistanceSq(ship.position, entry.position);
                if (entry.id === ship.targetId) {
                    currentAttacker = entry;
                    currentDistSq = distance;
                }
                if (distance < bestDistSq) {
                    bestDistSq = distance;
                    attacker = entry;
                }
            }
            // A tiny range change must not restart the turn, motion estimate
            // and trigger settling every frame. A substantially closer enemy
            // still wins, and fresh incoming fire already takes priority above.
            if (currentAttacker && currentDistSq <= bestDistSq * 1.5625)
                attacker = currentAttacker;
            if (attacker) {
                selectedId = attacker.id;
                selectedReason = 'attacker';
            }
        }

        // Keep the current lock when it is still legal. Civilian marks retain
        // the old hail/chase behavior; combat targets do not become mugging
        // victims just because they are non-hostile to the player.
        if (!selectedId && ship.targetId === 'player' && playerAvailable) {
            selectedId = 'player';
            selectedReason = 'current';
        }
        if (!selectedId && ship.targetId && ship.targetId !== 'player') {
            for (const entry of this.ships) {
                if (entry.id !== ship.targetId || !npcTargetIsValid(this, ship, entry, observerCombat))
                    continue;
                if (!observerCombat && ship.role === 'patrol' && !ship.hostile
                    && !this.canSee(ship.position, entry.position, entry.dark, npcSpeed(entry.velocity), entry.speed)
                    && !(entry.targetId === 'player' && this.shipTracksPlayer(ship)))
                    continue;
                selectedId = entry.id;
                selectedReason = !observerCombat && hunter && !entry.hostile
                    && (entry.role === 'trader' || entry.role === 'miner') ? 'mark' : 'current';
                break;
            }
        }

        // Observer ships and normal combatants acquire the nearest opposing
        // ship. Ambient civilians stay passive unless explicitly attacked.
        const canAcquireNearest = observerCombat || hunter || ship.role==='bounty' || ship.role === 'patrol' && !ship.hostile;
        if (!selectedId && canAcquireNearest) {
            let nearest;
            let bestDistSq = Infinity;
            if (!observerCombat && hunter && playerAvailable && this.shipTracksPlayer(ship)) {
                nearest = 'player';
                bestDistSq = tupleDistanceSq(ship.position, this.save.player.position);
            }
            for (const entry of this.ships) {
                if (!npcTargetIsValid(this, ship, entry, observerCombat))
                    continue;
                if (!observerCombat && ship.role === 'patrol' && !ship.hostile
                    && !this.canSee(ship.position, entry.position, entry.dark, npcSpeed(entry.velocity), entry.speed)
                    && !(entry.targetId === 'player' && this.shipTracksPlayer(ship)))
                    continue;
                const distance = tupleDistanceSq(ship.position, entry.position);
                if (distance < bestDistSq) {
                    bestDistSq = distance;
                    nearest = entry;
                }
            }
            if (nearest) {
                selectedId = typeof nearest === 'string' ? nearest : nearest.id;
                selectedReason = nearest === 'player' ? 'nearest' : !observerCombat && hunter && !nearest.hostile
                    && (nearest.role === 'trader' || nearest.role === 'miner') ? 'mark' : 'nearest';
            }
        }

        if (!observerCombat && ship.role === 'patrol' && !ship.hostile && selectedId && selectedId !== 'player') {
            const selected = this.ships.find((entry) => entry.id === selectedId && entry.hull > 0);
            if (selected?.hostile) {
                ship.patrolMemory ??= { position: [0, 0, 0], id: null, seenAt: 0 };
                ship.patrolMemory.id = selected.id;
                ship.patrolMemory.seenAt = now;
                for (let i = 0; i < 3; i++)
                    ship.patrolMemory.position[i] = selected.position[i];
                ship.patrolMemoryActive = false;
            }
        }

        if (!selectedId && !observerCombat && ship.role === 'patrol' && !ship.hostile) {
            const memory = ship.patrolMemory;
            const previous = memory && this.ships.find((entry) => entry.id === memory.id);
            if (memory && previous?.hostile && combatTargetEligible(previous) && now - memory.seenAt < 4) {
                ship.targetId = memory.id;
                ship.npcTargetReason = 'memory';
                ship.patrolMemoryActive = true;
                return npcTargetSnapshot(ship, memory.position);
            }
            ship.patrolMemoryActive = false;
            ship.patrolMemory = undefined;
        }

        // If no NPC opponent is available, preserve the normal game's fixed-
        // intelligence player hunt. This is deliberately after ship acquisition
        // so a visible attack or nearer NPC wins first.
        if (!selectedId && !observerCombat && hunter && playerAvailable) {
            selectedId = 'player';
            selectedReason = 'player';
        }
        if (!selectedId) {
            ship.targetId = undefined;
            return undefined;
        }
        ship.targetId = selectedId;
        ship.npcTargetReason = selectedReason;
        if (selectedReason === 'threat' || selectedReason === 'attacker' || selectedReason === 'nearest') {
            ship.pursuitHoldFire = false;
            ship.pursuitUntil = 0;
        }
        if(selectedReason!=='drawfire')selectCombatFocus(this,ship);
        if (!ship.targetId)
            return undefined;
        if (ship.targetId === 'player') {
            // Intent is not a sensor lock. Until the hunter resolves the
            // player, its hunt task stays on the fixed spawn/intelligence
            // anchor and never receives the live player vector.
            if (!this.shipTracksPlayer(ship))
                return undefined;
            return npcTargetSnapshot(ship, this.save.player.position, this.save.player.velocity);
        }
        const target = this.ships.find((entry) => entry.id === ship.targetId && entry.hull > 0);
        if (!target || this.activeInstanceId==='thunderhead-deck' && (radarOffline(this,ship)||hiddenByCloud(ship.position,target.position,this.deckWeather))) {
            ship.targetId = undefined;
            return undefined;
        }
        if(inGas(this,ship.position) && !this.canSee(ship.position,target.position,target.dark,npcSpeed(target.velocity),target.speed))return undefined;
        this.deckWeather?.trackedOpponents.set(ship,target);
        return npcTargetSnapshot(ship, target.position, target.velocity);
    }
    npcFlightStats(ship) {
        if (!ship.combatFit || (ship.tutorialEnemy || ship.tutorialCompanion) && !ship.campaignCombat || ship.capitalClass || ship.race) return;
        const stats=ship.combatFit.stats;
        ship.speed=stats.maxSpeed;ship.afterburnSpeed=stats.afterburnSpeed;
        // A ship without a charge yet (fixtures, restored actors) starts full.
        if(!Number.isFinite(ship.energy))ship.energy=stats.energyCapacity;
        return stats;
    }
    // The centre ray misses a wing or tail swinging into a nearby surface.
    // Sample the moving, rotating hull over the next second with the same
    // assisted-flight equations that apply this command to the real ship.
    forecastNpcContact(ship, nav, position, velocity, orientation, desired, targetSpeed, assisted, burning, stats) {
        const p = forecastPosition.copy(position), v = forecastVelocity.copy(velocity);
        const q = forecastOrientation.copy(orientation), angular = forecastAngular.copy(ship.flightAngularVelocity);
        const variant = npcFlightVariant(ship), scale = npcShipScaleForVariant(variant);
        const radius = SHIP_COLLIDERS[variant].contactRadius * scale;
        const precision = ship.pilot?.tier === 'ace' ? 3.6 : 1;
        for (let step = 1; step <= 10; step++) {
            steerFlightTurn(q, angular, desired, stats, assisted, burning, .1, undefined, precision);
            forecastNose.copy(FORWARD).applyQuaternion(q);
            const ceiling = burning && v.lengthSq() >= (stats.maxSpeed * .9) ** 2 ? stats.afterburnSpeed : stats.maxSpeed;
            integrateFlightVelocity(v, forecastNose, Math.min(targetSpeed, ceiling), ceiling, stats.acceleration,
                assisted, burning, targetSpeed > 0 ? 1 : 0, .1, stats.lateralMultiplier ?? 1);
            p.addScaledVector(v, .1);
            if (step % 2) continue;
            const reach = radius + p.distanceTo(position);
            for (let i = 0; i < nav.obstacles.length; i++) {
                if (nav.obstacleDistances[i] > reach) continue;
                if (shipVsObstacle(p, q, variant, scale, nav.obstacles[i], nav.departureContact)) return true;
            }
        }
        return false;
    }
    npcSurfaceEscape(ship, nav, position, velocity, orientation, desired, speed, assisted, burning, stats) {
        const now = this.save.world.time;
        if (now < nav.escapeUntil) return nav.escapeBearing;
        // Searchers can turn along a hidden face. A fighter hit during a
        // recovery turn can also carry sideways momentum through its brake.
        if (!nav.active || now < nav.nextHullCheck || !nav.obstacles.length) return;
        nav.nextHullCheck = now + .2;
        if (ship.search) {
            // A translating hull already checks its momentum corridor. Its
            // tail can overtake that corridor on a slow, rotating search turn.
            const variant = npcFlightVariant(ship);
            const radius = SHIP_COLLIDERS[variant].contactRadius * npcShipScaleForVariant(variant);
            const tipSpeedSquared = ship.flightAngularVelocity.lengthSq() * radius * radius;
            if (!nav.recovering && velocity.lengthSq() > tipSpeedSquared) return;
        } else if (!(nav.recovering && ship.shieldDelay > 0)) return;
        if (!this.forecastNpcContact(ship, nav, position, velocity, orientation, desired, speed, assisted, burning, stats)) return;
        const {x, y, z} = nav.departureContact;
        const bearing = nav.escapeBearing.set(x, y, z);
        // Keep tracking the target if cutting thrust alone clears the hull.
        nav.brakeOnly = speed > 0 && !this.forecastNpcContact(ship, nav, position, velocity, orientation,
            desired, 0, true, false, stats);
        if (nav.brakeOnly) {
            nav.escapeUntil = now + .2;
            return bearing;
        }
        surfaceTangent.copy(FORWARD).applyQuaternion(desired);
        surfaceTangent.addScaledVector(bearing, -surfaceTangent.dot(bearing));
        // Try the shallower departure first, keeping the intended along-face
        // motion whenever the swept hull clears. Use the normal as a last exit.
        if (surfaceTangent.lengthSq() > .01) {
            surfaceTangent.normalize();
            for (let slope = .5; slope <= 2; slope *= 2) {
                bearing.set(x, y, z).multiplyScalar(slope).add(surfaceTangent).normalize();
                escapeOrientation.setFromUnitVectors(FORWARD, bearing);
                const thrust = stats.maxSpeed * Math.max(0, forecastNose.copy(FORWARD).applyQuaternion(orientation).dot(bearing));
                if (!this.forecastNpcContact(ship, nav, position, velocity, orientation, escapeOrientation, thrust, true, false, stats)) break;
                bearing.set(x, y, z);
            }
        }
        nav.escapeUntil = now + 1;
        return bearing;
    }
    integrateNpcFlight(ship, position, velocity, orientation, desiredOrientation, targetSpeed, burnWanted, assisted, dt, trackTarget=false) {
        const stats=this.npcFlightStats(ship);
        const angular=ship.flightAngularVelocity ??= new THREE.Vector3();
        // An NPC burn draws energy like the pilot's; empty, it keeps the turn boost only.
        ship.burning=Boolean(!ship.crippled && burnWanted);
        const nav = ship.fieldNav;
        const escape = nav && this.npcSurfaceEscape(ship, nav, position, velocity, orientation, desiredOrientation,
            targetSpeed, assisted, ship.burning, stats);
        if (escape) {
            targetSpeed = 0;
            if (!nav.brakeOnly) {
                desiredOrientation = escapeOrientation.setFromUnitVectors(FORWARD, escape);
                const alignment = forecastNose.copy(FORWARD).applyQuaternion(orientation).dot(escape);
                targetSpeed = stats.maxSpeed * Math.max(0, alignment);
                trackTarget = false;
            }
            ship.burning = false;
            assisted = true;
        }
        const ceiling=ship.burning && (ship.energy??0)>0 && velocity.length()>=stats.maxSpeed*0.9 ? stats.afterburnSpeed : stats.maxSpeed;
        const tracking=trackTarget?combatTrackingRate(ship,orientation,desiredOrientation,dt):undefined;
        if(!trackTarget&&ship.flightTracking){ship.flightTracking.previous.copy(desiredOrientation);ship.flightTracking.world.set(0,0,0);}
        steerFlightTurn(orientation,angular,desiredOrientation,stats,assisted,ship.burning,dt,tracking,ship.pilot?.tier==='ace'?3.6:1);
        const forward=(this.tmpNpcFlightForward ??= new THREE.Vector3()).copy(FORWARD).applyQuaternion(orientation).normalize();
        integrateFlightVelocity(velocity,forward,Math.min(targetSpeed,ceiling),ceiling,stats.acceleration,assisted,ship.burning,targetSpeed>0?1:0,dt,stats.lateralMultiplier??1);
        if(ship.burning&&Number.isFinite(ship.energy))ship.energy=Math.max(0,ship.energy-dt*(stats.burnEnergy??0));
        position.addScaledVector(velocity,dt);
    }
    updateAttackAI(ship, targetPosition, targetVelocity, dt) {
        if (ship.fieldTactic?.kind && flyFieldTactic(this, ship, dt)) return;
        if (ship.cargoHolds) {
            updateCorvetteWeapons(this,ship,dt,targetPosition,targetVelocity);
            return this.updateTravelAI(ship,dt);
        }
        if(ship.capitalClass==='cruiser')return updateCruiserAttack(this,ship,targetPosition,targetVelocity,dt);
        if(ship.variant==='siege'||ship.variant==='picket')return updatePatrolCapitalAttack(this,ship,targetPosition,targetVelocity,dt);
        if(ship.capitalClass==='frigate'||ship.variant==='ironjaw'||ship.variant==='barge')return updateCapitalBroadsideAttack(this,ship,targetPosition,targetVelocity,dt);
        const flightStats=this.npcFlightStats(ship);
        if(flightStats)observeIncomingFire(this,ship);
        if(flightStats&&!ship.capitalClass)this.updateTurrets(ship,ship.id,dt);
        let selectedMount;
        if (ship.combatFit && (ship.campaignCombat || !ship.tutorialEnemy && !ship.tutorialCompanion) && !ship.capitalClass) {
            const distance = targetPosition.distanceTo(this.tmpA.fromArray(ship.position));
            const fit=ship.combatFit;
            // Give the defining weapon an opportunity to recharge; cheaper
            // repeaters must not consume every regenerated point first.
            const equippedIndex=fit.attackOrder?.find?.(i=>WEAPONS[fit.weapons?.[i]])??fit.weapons?.findIndex?.(id=>WEAPONS[id])??-1;
            const index=fit.attackOrder?.find?.(i=>{
                const weapon=weaponForOutfit(fit.guns?.[fit.gunIndices?.[i]??i]);
                return Boolean(weapon) && this.save.world.time >= fit.fireAt?.[i] && distance < weaponRange(weapon);
            }) ?? equippedIndex;
            ship.combatWeaponIndex=index;
            selectedMount=weaponForOutfit(fit.guns?.[fit.gunIndices?.[index]??index]);
            if(selectedMount){
                ship.projectileSpeed=selectedMount.speed;
                ship.projectileLife=selectedMount.life;
                ship.fireRange=weaponRange(selectedMount);
            }else{
                ship.projectileSpeed=undefined;
                ship.projectileLife=undefined;
                ship.fireRange=0;
            }
            this.updateNpcOrdnance(ship,targetPosition,dt);
        }
        const aiRng = typeof ship.aiRng === 'function' ? ship.aiRng : FALLBACK_AI_RNG;
        const position = this.tmpA.set(ship.position[0], ship.position[1], ship.position[2]);
        const velocity = this.tmpB.set(ship.velocity[0], ship.velocity[1], ship.velocity[2]);
        const orientation = this.tmpQ.set(ship.rotation[0], ship.rotation[1], ship.rotation[2], ship.rotation[3]);
        const toTarget = this.tmpD.subVectors(targetPosition, position);
        const distance = toTarget.length();
        const direct = this.tmpE;
        if (distance > 0.001)
            direct.copy(toTarget).multiplyScalar(1 / distance);
        else
            direct.copy(FORWARD).applyQuaternion(orientation).normalize();
        // Deflection shooting: aim where the target will be when the bolt arrives.
        // Aim quality scales the lead factor: aces read the target's vector and
        // land on the future position, novices undershoot it (their bolts fall
        // behind a crossing target even before the jitter in fireNpcGun).
        const aim = ship.pilot?.aim ?? 0.72;
        const tactics = combatProfile(ship);
        const projectileSpeed = ship.projectileSpeed ?? tactics?.projectileSpeed ?? 150;
        // Solve in the shooter's moving frame using this weapon's speed.
        // Less skilled pilots underlead moving targets.
        const leadFactor = ship.tutorialEnemy||ship.tutorialCompanion||ship.capitalClass?0.6+aim*.4:npcGunneryProfile(ship).lead;
        const r = this.tmpI.copy(targetPosition).sub(position);
        const w = this.tmpJ.set(0, 0, 0);
        if (targetVelocity){
            if(flightStats)npcTrackedVelocity(ship,targetVelocity,w);else w.copy(targetVelocity);
        }
        w.sub(velocity);
        let intercept = interceptTime(r.x, r.y, r.z, w.x, w.y, w.z, projectileSpeed);
        const canIntercept = Number.isFinite(intercept);
        // No geometric solution (target outruns the bolt): fall back to the
        // closing speed along the sightline so the pilot still aims plausibly.
        if (!isFinite(intercept)) {
            const closing = projectileSpeed + velocity.dot(direct) - (targetVelocity ? targetVelocity.dot(direct) : 0);
            intercept = Math.max(0.2, distance / Math.max(60, closing));
        }
        const leadTime = projectileSpeed>10000 ? 0 : Math.max(0, intercept * leadFactor);
        // Aim where the bolt actually goes, compensating for the ship's
        // own velocity, so the lead direction must compensate for the shooter's
        // motion — normalize(r + w·t) — not just point at the future position.
        // Pointing at the raw future spot lets lateral velocity drift every bolt
        // wide by v·t, which the intercept time alone cannot correct (the
        // direction is what carries the shooter's drift). Only target-motion
        // prediction is imperfect; propulsion compensation is exact.
        const predicted = (this.tmpNpcIntercept ??= new THREE.Vector3()).copy(r).addScaledVector(w, leadTime);
        // The pilot knows their own velocity. Skill limits prediction of the
        // opponent, not compensation for propulsion inherited by the round.
        if(flightStats && projectileSpeed<=10000)predicted.addScaledVector(velocity,leadTime-intercept);
        if(flightStats)applyNpcTurnLead(ship,predicted,leadTime,this.save.world.time);
        // Terrain LOS queries reuse tmpF/G; keep the firing solution independent.
        const lead = (this.tmpNpcGunLead ??= new THREE.Vector3()).copy(predicted).normalize();
        // Ordinary pilots hunt until pressure or clearance calls for a break.
        // Authored tutorial/capital actors retain their legacy pass geometry.
        const passRange = tactics ? pilotMod(ship, tactics.pass, 'passRangeMul') : ship.passRange ?? ATTACK_PASS_RANGE;
        const resetRange = tactics ? pilotMod(ship, tactics.reset, 'resetRangeMul') : ship.resetRange ?? ATTACK_RESET_RANGE;
        // Aggressive pilots back their threats with action: while the press
        // window from a landed-hit threat lasts, the next pass commits deeper
        // (tighter standoff, 0.65x pass range) and the extend is abbreviated
        // (0.7x reset range), so it still turns back sooner than other pilots
        // without collapsing into the old short orbit around the player.
        const pressing = ship.pilot?.temperament === 'aggressive' && this.save.world.time < (ship.pressingUntil ?? 0);
        const effectivePassRange = pressing ? passRange * 0.65 : passRange;
        const effectiveResetRange = pressing ? resetRange * 0.7 : resetRange;
        const closing=velocity.dot(direct)-(targetVelocity?.dot(direct)??0);
        if (flightStats) {
            planCombatFlight(this,ship,targetPosition,targetVelocity,lead,distance,closing);
            updateCombatIntent(ship,this.save.world.time,distance,closing);
        }
        else {
            if (!ship.attackPhase)
                ship.attackPhase = 'approach';
            if (ship.attackPhase === 'approach' && distance < effectivePassRange)
                ship.attackPhase = 'extend';
            else if (ship.attackPhase === 'extend' && distance > effectiveResetRange)
                ship.attackPhase = 'approach';
            if (distance < ATTACK_SEPARATION)
                ship.attackPhase = 'extend';
            // Skilled pilots stop a fruitless extension instead of offering a long
            // straight tail chase. The separation guard still prevents ramming.
            if (ship.attackPhase === 'extend') {
                ship.extendSince ??= this.save.world.time;
                if (tactics && distance > Math.max(effectivePassRange * 1.4, (ship.fireRange ?? tactics.range) * 1.15) && this.save.world.time - ship.extendSince > tactics.extend * (1.35 - aim * 0.5))
                    ship.attackPhase = 'approach';
            }
            if (ship.attackPhase !== 'extend') ship.extendSince = undefined;
        }
        // A lateral basis for near-miss passes and evasive jinks.
        const lateral = this.tmpH.crossVectors(toTarget, UP);
        if (lateral.lengthSq() < 1e-4)
            lateral.set(1, 0, 0);
        lateral.normalize();
        const hullRatio = ship.maxHull > 0 ? ship.hull / ship.maxHull : 1;
        const shieldFraction = ship.maxShield > 0 ? ship.shield / ship.maxShield : 1;
        // Reflex gates reaction: after taking fire the pilot waits out their
        // latency window (novices flinch late, aces react almost instantly),
        // then stays evasive for a reflex-scaled duration.
        const committedShot=flightStats&&holdingFiringWindow(ship,this.save.world.time);
        const evasive = !committedShot && this.save.world.time >= (ship.evasiveLatencyUntil ?? 0) && this.save.world.time < (ship.evasiveUntil ?? 0);
        // damageThresholdMul: timid flinches at higher hull damage, aggressive
        // shrugs it off (this also raises/lowers the cover duck point).
        const damaged = hullRatio < pilotMod(ship, 0.45, 'damageThresholdMul');
        // Post-damage evasion comes in bursts: ~1.5-2.5s of hard jinking and
        // spiraling, then a few seconds flying straight to re-engage. A pilot
        // that dodges forever never shoots back, and a crippled ship becomes
        // unfinishable — fights stall with everyone at partial hull. Under
        // active fire (evasive) the pilot stays in the burst the whole time;
        // the cycle only paces the damaged-state dodges.
        const damagedCycle = damaged && !evasive && !ship.fleeing && !ship.covering;
        if (damagedCycle && this.save.world.time >= (ship.evadeCycleUntil ?? 0)) {
            const resting = ship.evadePhase === 'rest';
            ship.evadePhase = resting ? 'burst' : 'rest';
            ship.evadeCycleUntil = this.save.world.time + (resting ? randomBetween(aiRng, 1.2, 2) : randomBetween(aiRng, 4, 6));
        }
        const evading = evasive || (damagedCycle && ship.evadePhase === 'burst');
        const currentSpeed = velocity.length();
        // Cover & recharge: a damaged ship with drained shields ducks behind a big
        // rock or wreck to let shields regenerate, then breaks out for another run.
        const wantsCover = !flightStats && !ship.fleeing && (damaged || (tactics && aim >= 0.7 && (ship.covering || shieldFraction < 0.35))) && shieldFraction < pilotMod(ship, COVER_RECHARGE_SHIELD, 'coverShieldMul') && distance > 80;
        if (wantsCover && !ship.covering && this.save.world.time >= (ship.nextCoverSearchAt ?? 0)) {
            ship.nextCoverSearchAt = this.save.world.time + 1.5;
            const cover = this.findCoverPoint(position, targetPosition);
            if (cover) {
                ship.covering = true;
                ship.coverPoint = [cover.x, cover.y, cover.z];
                ship.coverHoldSince = 0;
            }
        }
        else if (ship.covering && (!wantsCover || (ship.coverHoldSince && this.save.world.time - ship.coverHoldSince > pilotMod(ship, COVER_HOLD_MAX, 'coverHoldMul'))))
            ship.covering = false, ship.coverPoint = undefined, ship.coverHoldSince = 0;
        // While hurt or under fire, commit to brief lateral jinks that spoil the
        // player's lead without collapsing into a wild spiral. Flamboyant pilots
        // also jink while healthy (showboating). The strength is capped so a
        // dodge bends the heading without steering the ship sideways harder
        // than it flies forward. All rolls use the ship's seeded aiRng so
        // headless probes are deterministic.
        let jink = 0;
        const showboating = !committedShot && !evasive && !damaged && (ship.pilot?.flamboyance ?? 0) > 0 && !ship.fleeing && !ship.covering;
        if ((evading || showboating) && !ship.fleeing && !ship.covering && !ship.combatPlan?.recovery?.active) {
            if (this.save.world.time > (ship.jinkUntil ?? 0)) {
                const reflex = ship.pilot?.reflex ?? 0.78;
                const evasion = ship.pilot?.evasion ?? 0.82;
                const jinkMul = pilotMod(ship, 1, 'jinkMul');
                ship.jinkDuration = (0.55 + aiRng() * 0.55) * (0.65 + reflex * 0.7) * jinkMul;
                ship.jinkUntil = this.save.world.time + ship.jinkDuration;
                ship.jinkSign = aiRng() < 0.5 ? 1 : -1;
                ship.jinkStrength = Math.min(0.6, (0.3 + aiRng() * 0.35) * (0.6 + evasion * 0.7) * jinkMul);
            }
            const jinkRemaining = Math.max(0, (ship.jinkUntil ?? 0) - this.save.world.time);
            const jinkDuration = ship.jinkDuration ?? 0.55;
            jink = (ship.jinkSign ?? 1) * (ship.jinkStrength ?? 0.45) * clamp(jinkRemaining / jinkDuration, 0, 1);
        }
        // Spiral evasion: under fire, the pilot sometimes commits to a corkscrew
        // (rotating perpendicular bias + matching roll) so the dodge works in
        // three dimensions. Gate rolls ~45% every few seconds while threatened
        // and then rests on a cooldown, so it reads as a natural combat reflex
        // rather than a permanent spin. The bias rotates slowly enough that the
        // nose can track it, and the roll is folded into the slerp target below
        // so the maneuver is one coordinated barrel roll, not a wobble.
        let spiraling = false;
        // Corkscrew gate: base 0.45, pushed by temperament (flamboyant showboats
        // at ~0.83, timid prefers cover at ~0.29). Reflex scales the cooldowns so
        // slow pilots commit less often; evasion scales duration. Healthy
        // flamboyant pilots roll a reduced showboating gate. Gated on the same
        // burst as jinks, so the corkscrew never outlasts the dodge window.
        if ((evading || showboating) && !ship.fleeing && !ship.covering && !ship.combatPlan?.recovery?.active) {
            if (!(ship.spiralT > 0) && this.save.world.time >= (ship.spiralCooldownUntil ?? 0)) {
                const gate = pilotMod(ship, 0.45, 'spiralMul') * (showboating ? 0.45 : 1);
                const reflex = ship.pilot?.reflex ?? 0.78;
                const evasion = ship.pilot?.evasion ?? 0.82;
                if (aiRng() < gate) {
                    ship.spiralT = (0.9 + aiRng() * 0.9) * (0.7 + evasion * 0.5) * (ship.pilot?.flamboyance ? 1.4 : 1);
                    ship.spiralSign = aiRng() < 0.5 ? 1 : -1;
                    ship.spiralPhase = 0;
                    ship.spiralCooldownUntil = this.save.world.time + (5 + aiRng() * 5) * (1.6 - reflex * 0.7);
                }
                else {
                    ship.spiralCooldownUntil = this.save.world.time + (2 + aiRng() * 3) * (1.6 - reflex * 0.7);
                }
            }
            if (ship.spiralT > 0) {
                ship.spiralT = Math.max(0, ship.spiralT - dt);
                spiraling = true;
            }
        }
        const desired = this.tmpI;
        if (ship.covering && ship.coverPoint) {
            const cover = this.tmpJ.set(ship.coverPoint[0], ship.coverPoint[1], ship.coverPoint[2]);
            const toCover = this.tmpK.subVectors(cover, position);
            const time = this.save.world.time;
            // Cover + peek: while holding cover the pilot periodically steers to
            // the cover edge until LOS opens, fires a burst, then ducks back —
            // a damaged ship behind a rock is a threat, not a parked target.
            // Timid pilots hide longer between peeks (coverHoldMul).
            if (ship.coverPeekPhase === undefined)
                ship.coverPeekPhase = 0;
            if (ship.coverPeekPhase === 1) {
                const peekLateral = this.tmpL.crossVectors(toTarget, UP);
                if (peekLateral.lengthSq() < 1e-4)
                    peekLateral.set(1, 0, 0);
                else
                    peekLateral.normalize();
                desired.copy(peekLateral);
                if (time >= (ship.coverPeekUntil ?? 0)) {
                    ship.coverPeekPhase = 0;
                    ship.coverPeekUntil = time + 2 + 2 * pilotMod(ship, 1, 'coverHoldMul');
                }
            }
            else if (toCover.lengthSq() > COVER_ARRIVE_DIST * COVER_ARRIVE_DIST) {
                desired.copy(toCover).normalize();
            }
            else {
                if (!ship.coverHoldSince)
                    ship.coverHoldSince = time;
                // Ducking: hold behind the rock facing away from the threat so
                // the nav controller keeps the ship tucked in at low speed.
                desired.copy(direct).negate();
                if (time >= (ship.coverPeekUntil ?? 0)) {
                    ship.coverPeekPhase = 1;
                    ship.coverPeekUntil = time + 1.2;
                }
            }
        }
        else if (ship.fleeing) {
            // Crippled and running: turn away from the target and burn for open
            // space, weaving lightly so a tail shot has to work for it.
            desired.copy(direct).negate();
            desired.addScaledVector(lateral, (ship.jinkSign ?? 1) * 0.3).normalize();
        }
        else if (ship.combatPlan?.recovery?.active) {
            desired.copy(ship.combatPlan.recovery.direction);
        }
        else if (ship.combatPlan?.crossfire?.active) {
            desired.copy(ship.combatPlan.crossfire.direction);
        }
        else if (flightStats && (ship.combatIntent==='evade'||ship.combatIntent==='reposition')) {
            // Commit across the attacker's line instead of simply continuing
            // straight toward it. Once safe, hunting resumes without a long run.
            const plan=ship.combatPlan;
            if(ship.combatIntent==='reposition'&&this.save.world.time<(plan.passUntil??0))desired.copy(plan.passDirection);
            else if(ship.combatIntent==='reposition'&&this.save.world.time<plan.reapproachUntil)desired.copy(plan.reapproach);
            else if(plan.escape.lengthSq()>.5)desired.copy(plan.escape);
            else desired.copy(velocity).normalize().addScaledVector(direct,-.85).addScaledVector(lateral,.95).normalize();
        }
        else if (ship.attackPhase === 'extend' || (ship.combatFit && ship.energy < 3 && !ship.combatPlan?.movingEngagement)) {
            // Keep flying the current heading (away from the target after the pass)
            // with a gentle pull-away so separation keeps growing.
            if (velocity.lengthSq() > 0.5)
                desired.copy(velocity).normalize();
            else
                desired.copy(direct).negate();
            desired.addScaledVector(direct, -0.22).normalize();
        }
        else {
            // Aim at a point beside the target so the pass is a near-miss rather
            // than a ram. The bias direction is chosen once per approach line so
            // the ship commits to one side and doesn't jitter.
            // Commit to a fixed side. Opposing jousters build their lateral
            // vector from opposite `toTarget` directions, so a constant sign
            // guarantees they always pass on opposite sides instead of grazing.
            if (ship.passBiasSign === undefined)
                ship.passBiasSign = 1;
            const standoff = tactics ? (distance>effectivePassRange*1.5?0:Math.min(tactics.standoff, distance * 0.3)) : Math.max(ATTACK_PASS_STANDOFF_FLOOR, Math.min(ATTACK_PASS_STANDOFF, distance * 0.5));
            // `predicted` is the lead vector relative to the ship (target offset +
            // target-relative velocity lead), so the near-miss aim direction is
            // already a direction from the ship — subtracting the ship's world
            // position here aimed the ship at a point far from the arena (in a
            // field arena that point is the system origin, so hostiles broke off
            // toward (0,0,0) and read as fleeing on spawn).
            if(flightStats)combatPursuitDirection(ship,targetPosition,lead,distance,desired).multiplyScalar(distance);
            else desired.copy(predicted);
            if (this.activeInstanceId===DRYDOCK && !committedShot && distance>ship.fireRange
                && ship.combatPlan?.visible && upperHuntPoint(this,ship,position,targetPosition,this.tmpL))
                desired.subVectors(this.tmpL,position);
            if(!committedShot&&!ship.combatPlan?.aimingRun)desired.addScaledVector(lateral, ship.passBiasSign * standoff);
            // Separate attack planes in a group. At firing distance the offset
            // fades, so wingmen establish crossfire without spoiling their aim.
            if (!flightStats && tactics && distance > Math.max(tactics.range, ship.fireRange ?? tactics.range) * 0.9) {
                const spread = Math.min(65, Math.max(0, distance - Math.max(tactics.range, ship.fireRange ?? tactics.range) * 0.9) * 0.35);
                desired.addScaledVector(lateral, Math.cos(ship.passPhase ?? 0) * spread);
                desired.y += Math.sin(ship.passPhase ?? 0) * spread;
            }
            desired.normalize();
        }
        const offensiveHeading=!ship.fleeing&&!ship.covering&&!ship.combatPlan?.recovery?.active;
        const defensiveShot=offensiveHeading&&flightStats&&ship.pilot?.tier==='ace'&&ship.combatPlan?.aimingRun&&distance>80&&ship.combatIntent==='evade';
        if(defensiveShot||offensiveHeading&&ship.combatPlan?.finishing){desired.copy(lead);jink*=.06;spiraling=false;}
        if(committedShot&&ship.combatIntent==='hunt'&&!ship.combatPlan?.crossfire?.active)desired.copy(lead);
        if(!ship.combatPlan?.crossfire?.active)desired.addScaledVector(lateral, jink);
        if(ship.combatPlan?.crossfire?.active)spiraling=false;
        if (spiraling) {
            ship.spiralPhase = (ship.spiralPhase ?? 0) + dt * 3.2;
            const s = Math.sin(ship.spiralPhase) * 0.55;
            const c = Math.cos(ship.spiralPhase) * 0.45;
            const upV = this.tmpL.crossVectors(lateral, direct);
            if (upV.lengthSq() < 1e-6)
                upV.set(0, 1, 0);
            else
                upV.normalize();
            desired.addScaledVector(lateral, s * (ship.spiralSign ?? 1)).addScaledVector(upV, c * (ship.spiralSign ?? 1));
        }
        if(offensiveHeading&&flightStats&&ship.pilot?.tier==='ace'&&ship.combatPlan?.crossfire?.outnumbered&&ship.combatPlan.aimingRun&&distance>90){
            const phase=this.save.world.time*2.6+(ship.passPhase??0);
            desired.copy(lead).addScaledVector(UP,Math.sin(phase)*.055).addScaledVector(lateral,Math.cos(phase)*.025).normalize();
        }
        // Terrain-aware steering (npcNav.js): the sampled controller keeps the
        // combat intent (jinks, spirals, cover, extend, flee) but picks a clear
        // line through the field. Approach lines route around blocking rocks
        // (pounce waypoints); evasion and extend keep pure steering so dodges
        // stay snappy.
        const navOut = this.tmpNavDesired ?? (this.tmpNavDesired = new THREE.Vector3());
        const missileBreak=ship.missileBreakUntil>this.save.world.time && !ship.fleeing && !ship.combatPlan?.recovery?.active;
        if(missileBreak){desired.copy(ship.missileBreak);spiraling=false;}
        let navGoal = targetPosition;
        if (missileBreak || ship.fleeing || ship.combatPlan?.recovery?.active || ship.combatPlan?.crossfire?.active)
            navGoal = (this.tmpNavGoal ?? (this.tmpNavGoal = new THREE.Vector3())).set(position.x + desired.x * 400, position.y + desired.y * 400, position.z + desired.z * 400);
        else if (ship.covering && ship.coverPoint)
            navGoal = (this.tmpNavGoal ?? (this.tmpNavGoal = new THREE.Vector3())).set(ship.coverPoint[0], ship.coverPoint[1], ship.coverPoint[2]);
        // Terrain between pilot and target: fly the roadmap route to a firing
        // position instead of grinding along the surface (fieldRoadmap.js).
        const routed = flightStats && navGoal === targetPosition && !ship.combatPlan?.finishing
            ? combatRouteWaypoint(this, ship, position, targetPosition, clamp((ship.fireRange || tactics?.range || 400) * 0.9, 250, 700), this.tmpRouteWaypoint ??= new THREE.Vector3())
            : undefined;
        if (routed) {
            navGoal = routed;
            desired.copy(routed).sub(position).normalize();
            spiraling = false;
        }
        // Tactical terrain choices use the previous broadphase. They suggest a
        // local route; normal hull clearance, braking and ship avoidance follow.
        const judgment=flightStats?pilotJudgment(ship,this.save.world.time,desired,distance,closing):undefined;
        const terrainMove=flightStats&&!routed?terrainCombatManeuver(this,ship,targetPosition,lead,navOut):undefined;
        if(terrainMove){
            desired.copy(navOut);navGoal=terrainMove.waypoint;spiraling=false;
            if(terrainMove.started===this.save.world.time){ship.fieldNav.until=0;ship.fieldNav.nextPlan=0;}
        }
        const mineMove=this.activeInstanceId===CRUCIBLE && !missileBreak && !routed
            && mineEscape(this.crucible,ship,this.tmpMineEscape ??= new THREE.Vector3(),targetPosition,targetVelocity,ship.arenaRunEnemy);
        if(mineMove){navGoal=mineMove;desired.copy(mineMove).sub(position).normalize();spiraling=false;}
        if(this.activeInstanceId===WARDLINE_FIELD && !routed && !terrainMove && !missileBreak && offensiveHeading)
            minePressure(this,ship,position,desired);
        const weatherTurn=this.activeInstanceId==='thunderhead-deck' && stormHeading(this,ship,position,desired);
        if(weatherTurn)navGoal=(this.tmpStormGoal??=new THREE.Vector3()).copy(position).addScaledVector(desired,400);
        const fieldNav = flightStats ? fieldCombatSteering(this,ship,navGoal,desired,dt,navOut) : undefined;
        const navBrake = fieldNav ? 1-clamp(fieldNav.speedLimit/ship.speed,0,1) : steerToward(this, ship, navGoal, {
            goalDir: desired,
            speed: currentSpeed,
            horizon: flightStats ? Math.max(1.4,currentSpeed/(flightStats.acceleration*1.25)+0.6) : 1.4,
            brakeScale: flightStats ? 1 : 0.42,
            synthesize: ship.covering || (!evading && !ship.fleeing && ship.attackPhase === 'approach'),
        }, navOut);
        desired.copy(navOut);
        const shipAvoidance = this.getShipAvoidance(position, velocity, ship);
        if(this.activeInstanceId===WARDLINE_FIELD)mineAvoidance(this.minefield,ship,desired);
        if (shipAvoidance)
            desired.add(shipAvoidance);
        desired.normalize();
        // On the clear leg of a bypass a fighter can coast and point its
        // guns across the pass. Unassisted flight with zero thrust holds
        // the velocity that the full momentum corridor just cleared.
        const coastShot=!mineMove && !weatherTurn && fieldNav?.clearCoast && offensiveHeading && !missileBreak && !terrainMove && !routed
            && !judgment && !shipAvoidance && ship.combatPlan.visible && !ship.combatPlan.overshoot
            && distance<ship.fireRange && distance>ship.combatPlan.preferredRange*.55
            && fieldNav.nose.dot(lead)>.85 && Math.abs(velocity.dot(direct))<currentSpeed*.85;
        if(coastShot){desired.copy(lead);spiraling=false;}
        let aceMove;
        if (!mineMove && !weatherTurn && !missileBreak && !judgment && !terrainMove && !routed && flightStats && (ship.pilot?.tier==='ace'||ship.pilot?.tier==='veteran'||ship.pilot?.tier==='novice')) {
            const nose=(this.tmpAceNose ??= new THREE.Vector3()).copy(FORWARD).applyQuaternion(orientation);
            const travel=(this.tmpAceTravel ??= new THREE.Vector3()).copy(velocity).normalize();
            const ahead=(this.tmpAceAhead ??= new THREE.Vector3()).copy(position).addScaledVector(velocity,Math.max(1.8,currentSpeed/flightStats.acceleration+1.6));
            if(this.save.world.time >= (ship.aceClearanceAt ?? 0)) {
                ship.aceClearanceAt=this.save.world.time+0.2;
                ship.acePathClear=!this.lineBlocked(position,ahead,ship.id);
            }
            const safe=navBrake<0.15 && !shipAvoidance && ship.acePathClear && (!fieldNav || fieldNav.safeForManeuver);
            const maneuverRange=tactics?.range ?? ship.fireRange ?? ATTACK_FIRE_RANGE;
            aceMove=aceManeuver(ship,this.save.world.time,distance,nose.dot(direct),travel.dot(direct),maneuverRange,safe,Boolean(fieldNav?.obstacles.length),nose.dot(lead),nose.dot(travel),closing);
            if (aceMove) {
                // Check the requested exit as well as the current momentum
                // corridor. Only active maneuvers need this bounded 5 Hz ray.
                const candidate=(this.tmpManeuverHeading ??= new THREE.Vector3());
                maneuverHeading(aceMove,this.save.world.time,lead,distance,maneuverRange,candidate);
                if(this.save.world.time >= (ship.aceManeuverClearanceAt ?? 0)) {
                    ship.aceManeuverClearanceAt=this.save.world.time+.2;
                    ahead.copy(position).addScaledVector(candidate,Math.max(100,currentSpeed*1.25));
                    ship.aceManeuverPathClear=!this.lineBlocked(position,ahead,ship.id);
                }
                if(ship.aceManeuverPathClear){desired.copy(candidate);spiraling=false;}
                else {aceManeuver(ship,this.save.world.time,distance,0,0,maneuverRange,false);aceMove=undefined;}
            }
        }
        // An ambusher has already braked in shadow. Track the real intercept
        // from that spot for its opening shot, unless a dodge takes priority.
        const ambushAim = ship.fieldTactic?.firingUntil && ship.combatPlan.visible && !missileBreak && !shipAvoidance;
        const flankAim = this.save.world.time < (ship.flankShotUntil ?? 0) && ship.targetId === ship.flankShotTarget
            && ship.combatPlan.visible && !missileBreak && !shipAvoidance && !routed && fieldNav.safeForManeuver;
        if (ambushAim || flankAim) { desired.copy(lead); spiraling = false; }
        const mineTarget=this.activeInstanceId===WARDLINE_FIELD && !missileBreak && !routed
            && !ship.fleeing && !ship.holdFire && !ship.pursuitHoldFire && !ship.combatPlan?.recovery?.active
            && fieldNav && !fieldNav.brakeOnly && sightMine(this,ship,position);
        if(mineTarget && !fieldNav.active && !shipAvoidance){desired.copy(this.minefield.aim);spiraling=false;}
        // Smooth, no-roll turn toward the pursuit vector (this kills the old spin).
        const right = this.tmpJ.crossVectors(desired, UP);
        if (right.lengthSq() < 1e-6)
            right.set(1, 0, 0);
        right.normalize();
        const up = this.tmpK.crossVectors(right, desired).normalize();
        // A gentle bank into the horizontal turn: bake it into the target orientation
        // rather than adding an incremental roll each frame (which would accumulate).
        const bankReference=flightStats?ship.combatPlan.nose:direct;
        const headingChange = clamp(bankReference.angleTo(desired), 0, 1.2);
        this.tmpL.crossVectors(desired, bankReference);
        const turnSign = Math.sign(this.tmpL.y) || 1;
        const bankAngle = turnSign * headingChange * 0.45 + (fieldNav?.active?fieldNav.bank:terrainMove?.bank??0) + maneuverBank(aceMove,this.save.world.time);
        const cosB = Math.cos(bankAngle);
        const sinB = Math.sin(bankAngle);
        this.tmpL.crossVectors(desired, right);
        const rightBanked = right.multiplyScalar(cosB).addScaledVector(this.tmpL, sinB);
        this.tmpL.crossVectors(desired, up);
        const upBanked = up.multiplyScalar(cosB).addScaledVector(this.tmpL, sinB);
        // Coordinated corkscrew roll: while spiraling, the target attitude rolls
        // around the flight axis at the same rate (and in the same sense) the nose
        // bias circles, so the dodge reads as a smooth barrel roll instead of a
        // wobble. The roll lives inside the slerp target, so the turn slerp below
        // carries it rather than fighting a per-frame post-roll. Guns stay forward.
        if (spiraling) {
            const rollAngle = (ship.spiralPhase ?? 0) * (ship.spiralSign ?? 1);
            const cosR = Math.cos(rollAngle);
            const sinR = Math.sin(rollAngle);
            // Stage the rotated right in tmpF (predicted is dead past the aim
            // point): the banked right/up must both be read pre-rotation.
            this.tmpF.copy(rightBanked).multiplyScalar(cosR).addScaledVector(upBanked, sinR);
            upBanked.multiplyScalar(cosR).addScaledVector(rightBanked, -sinR);
            this.tmpD.copy(desired).negate();
            this.tmpQ2.setFromRotationMatrix(this.tmpM4.makeBasis(this.tmpF, upBanked, this.tmpD));
        }
        else {
            this.tmpD.copy(desired).negate();
            this.tmpQ2.setFromRotationMatrix(this.tmpM4.makeBasis(rightBanked, upBanked, this.tmpD));
        }
        if (!flightStats) {
            orientation.slerp(this.tmpQ2, 1 - Math.exp(-ship.turnRate * dt));
            orientation.normalize();
        }
        // Select throttle before applying thrust. Normal ships retain their
        // entry momentum; authored tutorial and capital actors keep legacy motion.
        const forward = this.tmpC.copy(FORWARD).applyQuaternion(orientation).normalize();
        const corner = clamp(0.8 + 0.2 * Math.exp(-headingChange * 1.5), 0.66, 1);
        const fleeing = Boolean(ship.fleeing);
        const holdingCover = Boolean(ship.covering) && ship.coverPoint && this.tmpD.set(ship.coverPoint[0], ship.coverPoint[1], ship.coverPoint[2]).distanceTo(position) <= COVER_ARRIVE_DIST;
        // Afterburn: hostile fighters punch the throttle when the target sits on
        // their tail — a chase, an extension, or a rout — so they can outrun a
        // non-burning player and force a real pursuit instead of a free kill.
        const targetBehind = direct.dot(forward) < -0.25;
        // Aggressive pilots (afterburnMul > 1.2) burn afterburn in pursuit too,
        // not just when running or being chased.
        const burnInPursuit = (ship.pilot?.afterburnMul ?? 1) > 1.2 && ship.attackPhase === 'approach';
        ship.burning = Boolean(ship.afterburnSpeed) && !holdingCover && !ship.covering && (fleeing || targetBehind || burnInPursuit || aceMove?.kind==='boost-reversal' || aceMove?.kind==='immelmann');
        if(fieldNav){ship.burning=ship.burning&&fieldNav.canBoost;}
        const cruise = ship.burning ? ship.afterburnSpeed : ship.speed;
        // Brake only when a collision is truly imminent (rock dead ahead and close);
        // steering avoidance handles the rest so ships keep their combat speed.
        const brake = fieldNav?0:navBrake;
        let desiredSpeed = cruise * (holdingCover ? 0.12 : ship.attackPhase === 'extend' || fleeing ? 1.02 : corner) * (evasive ? 1.08 : 1) * (fleeing ? 1.06 : 1) * (1 - brake);
        // Gunships hold a firing position while their heavy cannon bears;
        // closing inside their minimum range forces a slow turn and an escape.
        if (tactics?.role === 'gunship' && ship.attackPhase === 'approach' && !ship.covering && !fleeing && distance < tactics.range * 0.85)
            desiredSpeed *= 0.7;
        // Keep speed through evasive moves and extensions. A deliberate firing
        // approach below can brake further while recovering its aim.
        if (!holdingCover && (!flightStats || navBrake<0.15))
            desiredSpeed = Math.max(desiredSpeed, ship.speed * (tactics?.role === 'gunship' ? 0.5 : 0.65));
        const now=this.save.world.time;
        const fit=ship.combatFit;
        const forwardWeapon=WEAPONS[fit?.weapons?.[ship.combatWeaponIndex]]??WEAPONS[fit?.weapons?.[fit?.attackOrder?.[0]]];
        const fireRange=pilotMod(ship,ship.fireRange??tactics?.range??ATTACK_FIRE_RANGE,'fireRangeMul');
        const projectileLife=ship.projectileLife??tactics?.life??1.55;
        const shotAvailable=!fleeing && (!ship.fieldTactic?.kind || ship.fieldTactic.firingUntil) && !ship.combatPlan?.recovery?.active && !ship.recoveryTargetHidden
            && !ship.holdFire && !ship.pursuitHoldFire && ship.fireCooldown<=0 && distance<fireRange
            && canIntercept && (ship.projectileSpeed>10000 || intercept<projectileLife)
            && (!ship.combatPlan?.movingEngagement || now>=(ship.energyRecoverUntil??0));
        let gunSpeed, firingPass;
        const shotEnd=this.tmpNpcShotEnd??=new THREE.Vector3();
        if (flightStats) {
            firingPass=(selectedMount?.id==='gauss'||selectedMount?.id==='mortar') && shotAvailable && ship.combatPlan?.aimingRun && ship.combatPlan.attackWindowOpen
                && ship.gunDecisionTarget===ship.targetId && !ship.patrolMemoryActive
                && now>=fit.fireAt[ship.combatWeaponIndex] && now>=(ship.gunBurstPauseUntil??0)
                && now-(ship.gunAlignedSince??Infinity)>=npcGunneryProfile(ship).settle
                && ship.energy>=selectedMount.energyCost*disruptionFactor(ship,now)
                && forward.dot(lead)>Math.cos(npcTriggerCone(ship,forwardWeapon,now))
                && !this.lineBlocked(position,shotEnd.copy(position).addScaledVector(lead,distance),ship.id)
                && !friendlyFiringLaneBlocked(this,ship,position,lead,distance);
            desiredSpeed=combatThrottle(ship,this.save.world.time,distance,closing,targetVelocity?.dot(direct)??0,forward.dot(direct),tactics?.range??235,fieldNav.canBoost,headingChange,firingPass);
            gunSpeed=desiredSpeed;
            if((aceMove?.kind==='boost-reversal'||aceMove?.kind==='immelmann')&&fieldNav.canBoost){ship.burning=true;desiredSpeed=ship.afterburnSpeed;}
            const maneuverThrottle=maneuverSpeed(aceMove,this.save.world.time,desiredSpeed,ship.speed);
            if(maneuverThrottle<desiredSpeed)ship.burning=false;
            desiredSpeed=maneuverThrottle;
            desiredSpeed=judgmentSpeed(judgment,this.save.world.time,desiredSpeed,ship.speed);
            if(judgment?.kind==='late-brake'||judgment?.kind==='hesitate')ship.burning=false;
            if(missileBreak && fieldNav.canBoost){ship.burning=true;desiredSpeed=ship.afterburnSpeed;}
            if(terrainMove){desiredSpeed=Math.min(desiredSpeed,ship.speed*terrainMove.speedFactor);ship.burning=ship.burning&&terrainMove.canBoost;}
        }
        if (flightStats) {
            const beforeTerrain=desiredSpeed;
            desiredSpeed=Math.min(desiredSpeed,fieldNav.speedLimit);
            const moveAge=aceMove?(this.save.world.time-aceMove.started)/(aceMove.durationScale??1):0;
            // After rounding cover, keep the clear crossing velocity briefly
            // while the nose tracks a slower target across the firing lane.
            const trackingPass=fieldNav.openCoast && now-(fieldNav.lastBypass??-Infinity)<2
                && !aceMove && !missileBreak && !judgment && !terrainMove && !shipAvoidance && !routed
                && ship.combatIntent==='hunt' && ship.combatPlan.aimingRun && !ship.combatPlan.overshoot
                && forward.dot(lead)>.85 && ship.combatPlan.targetVelocity.lengthSq()<ship.speed*ship.speed*.09
                && distance>ship.combatPlan.clearance+currentSpeed*.6 && Math.abs(velocity.dot(direct))<currentSpeed*.8;
            const drifting=trackingPass||coastShot||!missileBreak&&!judgment&&!terrainMove&&(committedShot&&ship.combatPlan?.aimingRun&&!ship.combatPlan.overshoot&&distance>ship.combatPlan.preferredRange*.55&&Math.abs(velocity.dot(direct))<currentSpeed*.85&&fieldNav.safeForManeuver&&!shipAvoidance||aceMove?.kind==='drift-pass'||aceMove?.kind==='boost-reversal'&&moveAge>=.65&&moveAge<2.4);
            const poweredDrift=!coastShot&&!missileBreak&&!judgment&&!terrainMove&&offensiveHeading&&ship.pilot?.tier==='ace'&&ship.combatPlan?.crossfire?.outnumbered&&distance<600&&distance>60&&!ship.combatPlan?.finishing&&currentSpeed>ship.speed*.5&&fieldNav.safeForManeuver&&!shipAvoidance;
            this.onNpcThrottle?.(ship,gunSpeed,beforeTerrain,firingPass,drifting||poweredDrift,routed,aceMove,judgment,terrainMove);
            if (mineMove) this.integrateNpcFlight(ship,position,velocity,orientation,this.tmpQ2,Math.min(fieldNav.speedLimit,ship.mineHold?8:ship.speed*.85),false,true,dt);
            else if (ambushAim) this.integrateNpcFlight(ship,position,velocity,orientation,this.tmpQ2,0,false,true,dt,true);
            else if (flankAim) this.integrateNpcFlight(ship,position,velocity,orientation,this.tmpQ2,0,false,false,dt,true);
            else this.integrateNpcFlight(ship,position,velocity,orientation,this.tmpQ2,poweredDrift?(velocity.dot(direct)<-currentSpeed*.25&&distance<350?0:desiredSpeed):drifting?0:desiredSpeed,ship.burning && (poweredDrift||!drifting),!drifting&&!poweredDrift,dt,coastShot||!fieldNav.active&&(drifting||poweredDrift||!fieldNav.roundField&&ship.combatIntent==='hunt'));
            forward.copy(FORWARD).applyQuaternion(orientation).normalize();
        } else {
            const nextSpeed = damp(currentSpeed, desiredSpeed, evasive || fleeing || ship.burning ? 1.6 : 1.25, dt);
            velocity.copy(forward).multiplyScalar(nextSpeed);
            position.addScaledVector(velocity, dt);
        }
        tupleInto(ship.position, position);
        tupleInto(ship.velocity, velocity);
        quatTupleInto(ship.rotation, orientation);
        const facing = forward.dot(lead);
        // Only short pulse/scatter opportunities widen the trigger window;
        // physical barrel direction and narrow aim assistance remain separate.
        const triggerReady=npcTriggerReady(ship,forwardWeapon,facing,this.save.world.time);
        const fireGate = Math.cos(npcTriggerCone(ship,forwardWeapon,this.save.world.time));
        // The pursuit hold-fire window (see the hunt-chase hook in shipAI) keeps
        // a hunter from shooting during the short chase before the guns come up.
        // predicted is a relative vector and may have been reused during a
        // spiral. LOS must end on the actual world-space firing ray.
        shotEnd.copy(position).addScaledVector(lead, distance);
        if(mineTarget && mineShotReady(this) && ship.fireCooldown<=0 && forward.dot(this.minefield.aim)>Math.cos(npcTriggerCone(ship,fit.weaponDefinitions[ship.mineMount],now))){
            if(now>=fit.fireAt[ship.mineMount]){
                const attempt=ship.mineShot??={};
                attempt.target=mineTarget;attempt.targetId=mineTarget.id;attempt.index=ship.mineMount;
                this.fireNpcGun(ship,this.minefield.aim,attempt);
            }
            return;
        }
        if (shotAvailable && facing > fireGate && triggerReady && (ship.patrolMemoryActive ? this.save.world.time-ship.patrolMemory.seenAt<0.8 && forwardWeapon?.kind!=='beam' : !this.lineBlocked(position, shotEnd, ship.id)) && (!flightStats||!friendlyFiringLaneBlocked(this,ship,position,lead,distance))) {
            this.fireNpcGun(ship, lead);
        }
        if(flightStats&&!ship.fieldTactic?.kind)fireCrossfireOpportunity(this,ship);
    }
    // Neutral distress crews park while the player works. Reusing the travel
    // AI with destination=own position made damaged ships chase a zero-length
    // vector and orbit themselves; this bleeds momentum and holds the pose.
    holdDistressStation(ship, dt) {
        const position = this.tmpA.set(ship.position[0], ship.position[1], ship.position[2]);
        const velocity = this.tmpB.set(ship.velocity[0], ship.velocity[1], ship.velocity[2]);
        velocity.multiplyScalar(Math.max(0, 1 - dt * 1.2));
        position.addScaledVector(velocity, dt);
        tupleInto(ship.position, position);
        tupleInto(ship.velocity, velocity);
    }
    updateTravelAI(ship, dt, waypoint, tacticSpeed) {
        if (ship.hull <= 0 || (ship.task?.kind === 'scheduled' && ship.schedule.phase === 'transfer')) return;
        const flightStats=this.npcFlightStats(ship);
        if(flightStats&&!ship.capitalClass)this.updateTurrets(ship,ship.id,dt);
        ship.burning = false;
        const position = this.tmpA.set(ship.position[0], ship.position[1], ship.position[2]);
        const velocity = this.tmpB.set(ship.velocity[0], ship.velocity[1], ship.velocity[2]);
        if (ship.captured || ship.engineThrust===0) {
            // A captured hull is inert but remains in the scene. It keeps
            // drifting instead of disappearing or snapping onto a civilian
            // route, but manoeuvring thrusters bleed the drift off: a hull
            // without engines used to coast out of the fight for good.
            velocity.multiplyScalar(Math.exp(-DEAD_DRIFT_DECAY * dt));
            position.addScaledVector(velocity, dt);
            tupleInto(ship.position, position);
            tupleInto(ship.velocity, velocity);
            return;
        }
        if (ship.poweredDown) {
            // Surrendered and dark: bleed off velocity and drift. The ship no
            // longer navigates, attacks, or evades.
            velocity.multiplyScalar(Math.max(0, 1 - dt * 0.6));
            position.addScaledVector(velocity, dt);
            tupleInto(ship.position, position);
            tupleInto(ship.velocity, velocity);
            return;
        }
        if (ship.stationQueue && (['trade','smuggle'].includes(ship.task?.kind) || ship.schedule?.phase === 'approach')) {
            velocity.multiplyScalar(Math.exp(-3 * dt));
            position.addScaledVector(velocity,dt);
            tupleInto(ship.position,position);tupleInto(ship.velocity,velocity);
            return;
        }
        delete ship.stationQueue;
        const orientation = this.tmpQ.set(ship.rotation[0], ship.rotation[1], ship.rotation[2], ship.rotation[3]);
        const leg = waypoint ?? ship.destination;
        let destination = leg ? this.tmpD.fromArray(leg) : undefined;
        const inFormation = ship.formationPoint && leg === ship.formationPoint;
        if (!waypoint && !inFormation && (!destination || position.distanceTo(destination) < 30)) {
            if (ship.seekClearSpace) {
                // A badly damaged ship limps toward open space before choosing
                // its next route instead of re-rolling straight into clutter.
                const clear = this.findClearSpace(ship);
                destination = this.tmpD.set(clear[0], clear[1], clear[2]);
                ship.seekClearSpace = false;
            }
            else if (ship.searchHold && ship.search) {
                // A ship holding a search keeps sweeping its point —
                // updateSearchAI refreshes the destination every frame, so do
                // not re-roll onto a route mid-sweep.
                destination = this.tmpD.set(ship.destination[0], ship.destination[1], ship.destination[2]);
            }
            else {
                // The task layer owns waypoints: tickTask (shipAI.js) refreshes
                // ship.destination whenever the ship needs one. A ship without
                // a task simply holds position — it never re-rolls on its own.
                destination = ship.destination
                    ? this.tmpD.set(ship.destination[0], ship.destination[1], ship.destination[2])
                    : this.tmpD.copy(position);
            }
            ship.destination = tuple(destination);
        }
        // Combat, lost-contact searches and transit share the same bounded
        // navigation so an occlusion cannot hand a fast pursuit back to a
        // near-stationary controller. Authored actors retain their route planner.
        // A search flying to the last-known spot routes round terrain the same
        // way a blocked pursuit does (fieldRoadmap.js).
        if (!waypoint && flightStats && ship.search?.phase === 'approach') {
            const routed = combatRouteWaypoint(this, ship, position, destination, 150, this.tmpRouteWaypoint ??= new THREE.Vector3());
            if (routed) destination = routed;
        }
        const navOut = this.tmpNavDesired ?? (this.tmpNavDesired = new THREE.Vector3());
        if(this.activeInstanceId===CRUCIBLE)
            destination=mineEscape(this.crucible,ship,this.tmpMineEscape ??= new THREE.Vector3(),destination,undefined,ship.arenaRunEnemy) ?? destination;
        const goalDirection=(this.tmpTravelGoalDirection ??= new THREE.Vector3()).copy(destination).sub(position).normalize();
        // A lost-contact sweep has no authored route. Its changing search
        // bearing needs the same turn prediction as a moving combat target.
        const escaping=this.activeInstanceId==='thunderhead-deck' && (stormHeading(this,ship,position,goalDirection,true)
            || !waypoint && !ship.search?.urgent && batteryHeading(ship,position,goalDirection));
        if(escaping)destination=(this.tmpStormGoal??=new THREE.Vector3()).copy(position).addScaledVector(goalDirection,400);
        const sweeping = escaping || !waypoint && ship.search?.phase === 'sweep';
        const fieldNav=flightStats?fieldCombatSteering(this,ship,destination,goalDirection,dt,navOut,sweeping):undefined;
        const brake = fieldNav?0:steerToward(this, ship, destination, {
            speed: velocity.length(),
            horizon: 2.0,
            brakeScale: flightStats ? 1 : 0.5,
            // Long-range legs plan through the coarse field grid (npcNav.js);
            // combat callers keep routing off because their goals move.
            route: true,
        }, navOut);
        const directLeg = waypoint && ship.fieldTactic?.direct;
        const desired = this.tmpI.copy(!escaping && (directLeg || waypoint && tacticSpeed === 0) ? goalDirection : navOut);
        const shipAvoidance = this.getShipAvoidance(position, velocity, ship);
        if(this.activeInstanceId===WARDLINE_FIELD)mineAvoidance(this.minefield,ship,desired);
        if (shipAvoidance)
            desired.add(shipAvoidance);
        desired.normalize();
        this.tmpQ2.setFromUnitVectors(FORWARD, desired);
        if (!flightStats) {
            if(TRAFFIC_HULLS[ship.variant])orientation.rotateTowards(this.tmpQ2,ship.turnRate*dt);
            else orientation.slerp(this.tmpQ2, 1 - Math.exp(-ship.turnRate * 0.62 * dt));
            orientation.normalize();
        }
        // Fly where the nose points (matching combat AI), so a course change is
        // a real banked turn rather than a sideways slide onto the new heading.
        const forward = this.tmpC.copy(FORWARD).applyQuaternion(orientation).normalize();
        // A fleeing ship (or a patrol chasing an arrested smuggler) runs at
        // its full cruise capability: the flight is a chase, not a commute,
        // and half-throttle getaways feel broken. Everyone else cruises.
        const inChase = ship.convoyEscape || ship.task?.kind === 'flee' || (ship.role === 'patrol' && Boolean(ship.arrest)) || (ship.hostile && Boolean(ship.search));
        let travelSpeed = inChase ? ship.speed : ship.speed * (ship.role === 'trader' ? 0.72 : 0.5);
        // An escorted transport runs near its cruise speed: the pilot sets the
        // line, and a half-throttle mule would make the storm clock unwinnable.
        if (ship.distressEscort) travelSpeed = ship.speed * 0.9;
        if (ship.task?.kind === 'scheduled' && ship.schedule.phase === 'approach') {
            const range = position.distanceTo(destination);
            travelSpeed = Math.min(travelSpeed, Math.max(7, range * .22));
            // A loaded freighter can spend several seconds turning after it
            // yields to traffic. Reduce its forward run until it faces the berth.
            if (!ship.schedule.isPad && range < 650)
                travelSpeed *= clamp((forward.dot(goalDirection) + .15) / .95, .2, 1);
        }
        if (ship.variant==='caravan'&&!ship.convoyEscape) {
            for(const escort of this.ships)if(escort.convoyLeader===ship&&escort.hull>0&&position.distanceToSquared(this.tmpD.fromArray(escort.position))>200*200){
                travelSpeed*=.5;break;
            }
        }
        if (inFormation) {
            const v = ship.convoyLeader.velocity;
            const closing = Math.max(0, position.distanceTo(destination) - 4) * .5;
            travelSpeed = Math.min(ship.speed, Math.hypot(v[0], v[1], v[2]) + closing);
        }
        // A search approach is an investigation, not a cruise: the patrol
        // pushes harder than its patrol speed — but still slower than any lit
        // hull at full throttle, so a running dark pilot bleeds the contact.
        if (ship.search?.phase === 'approach' && !ship.hostile)
            travelSpeed = ship.speed * PATROL_SEARCH_SPEED_MUL;
        travelSpeed *= 1 - brake;
        // A search seeded by fresh intel (Arena range control, a teammate's
        // callout: arenaSweep.js) burns long, clear, nose-on legs while the
        // capacitor stays above the closing burn's reserve (BURN_RESERVE).
        const urgentBurn = Boolean(!waypoint && flightStats && ship.search?.urgent && ship.search.phase === 'approach' && !brake
            && position.distanceTo(destination) > 650 && forward.dot(goalDirection) > .8
            && fieldNav.canBoost && (ship.energy ?? 0) > flightStats.energyCapacity * BURN_RESERVE);
        if (urgentBurn) travelSpeed = ship.afterburnSpeed;
        if (escaping) travelSpeed=ship.speed;
        else if (waypoint) travelSpeed = tacticLegSpeed(tacticSpeed, forward.dot(goalDirection),
            flightStats.acceleration, position.distanceTo(destination));
        if (flightStats) {
            const waitingForDrill=this.activeInstanceId===CRUCIBLE && ship.mineHold;
            const requested=waitingForDrill?Math.min(travelSpeed,8):travelSpeed;
            this.integrateNpcFlight(ship,position,velocity,orientation,this.tmpQ2,Math.min(requested,fieldNav.speedLimit),urgentBurn && !waitingForDrill,true,dt);
        }
        else {
            velocity.lerp(forward.multiplyScalar(travelSpeed), 1 - Math.exp(-0.55 * dt));
            position.addScaledVector(velocity, dt);
        }
        tupleInto(ship.position, position);
        tupleInto(ship.velocity, velocity);
        quatTupleInto(ship.rotation, orientation);
    }
    // A crawling hull moves less than a hull thickness between these samples.
    // Use its oriented collision mesh inside the conservative steering margin.
    npcDepartureClear(ship, position, nav) {
        const variant=npcFlightVariant(ship), scale=npcShipScaleForVariant(variant);
        const orientation=nav.q.fromArray(ship.rotation);
        const contact=nav.departureContact;
        for(const obstacle of nav.obstacles){
            if(shipVsObstacle(position,orientation,variant,scale,obstacle,contact))return false;
        }
        return true;
    }
    resolveNpcCollisions(ship) {
        // NPC hard-collision pass: the same hullCollision.js module the player
        // uses, with the NPC's FULL hull (no forgiveness) — an NPC only bumps
        // when its visible model touches. Rocks use the exact mesh, debris
        // panels their flat faces, wreck nodes a support-expanded sphere.
        if (ship.poweredDown)
            return;
        const hullExtents = this.npcHullExtents(ship);
        const collisionVariant=ship.collisionVariant??npcFlightVariant(ship),collisionScale=npcShipScaleForVariant(collisionVariant);
        const position = this.tmpA.set(ship.position[0], ship.position[1], ship.position[2]);
        const velocity = this.tmpB.set(ship.velocity[0], ship.velocity[1], ship.velocity[2]);
        const speed = velocity.length();
        let impactDamage = 0;
        let clipped = false;
        const shipQuat = this.tmpQ.set(ship.rotation[0], ship.rotation[1], ship.rotation[2], ship.rotation[3]);
        const shipQuatInv = this.tmpQ2.copy(shipQuat).invert();
        const contact = this.tmpNpcContact ?? (this.tmpNpcContact = { x: 0, y: 0, z: 0, push: 0 });
        const resolveContact = () => {
            clipped = true;
            if(ship.fieldNav){
                ship.fieldNav.contactNormal?.set(contact.x,contact.y,contact.z);
                if(ship.fieldNav.noExit)ship.fieldNav.nextPlan=0;
            }
            position.x += contact.x * contact.push;
            position.y += contact.y * contact.push;
            position.z += contact.z * contact.push;
            // Cancel the inward velocity and add a little outward rebound, so the
            // ship cannot tunnel into or grind along the obstacle's surface.
            const inward = -(velocity.x * contact.x + velocity.y * contact.y + velocity.z * contact.z);
            if (inward > 0)
                velocity.addScaledVector(this.tmpCollide.set(contact.x, contact.y, contact.z), inward * 1.5);
            const impactSpeed = inward + speed * 0.16;
            if (impactSpeed > 4) {
                const raw = (impactSpeed - 3) * 1.35;
                // A rock can bruise a hull, never one-shot it: cap each impact at
                // a quarter of the ship's max hull so a searcher that clips a
                // monolith walks away to seek open space instead of dying.
                const cap = Math.max(10, ship.maxHull * 0.25);
                impactDamage = Math.max(impactDamage, Math.min(raw, cap));
            }
        };
        // Station traffic must respect the same visible surfaces as players.
        // Do not exempt scripted docking: a bad path must not tunnel through
        // a wall. The corrected berth paths themselves provide clearance.
        if (!this.arena) this.renderer?.stationColliders?.forEach((collider,id) => {
            const location=LOCATIONS[id];
            if (location?.systemId !== this.save.player.systemId) return;
            for (let pass=0;pass<3;pass++) {
                if (!shipVsStation(position,shipQuat,collisionVariant,collisionScale,collider,contact)) break;
                resolveContact();
            }
            if (id === 'blackglass' && shipVsSphere(position,shipQuat,collisionVariant,collisionScale,
                location.position[0],location.position[1],location.position[2],location.radius*.82,contact)) resolveContact();
        });
        if (!this.arena) for (const body of flightBodies.get(this.save.player.systemId) ?? []) {
            if (!body.planet) continue;
            const range = body.collisionRadius + SHIP_COLLIDERS[collisionVariant].radius * collisionScale;
            if ((position.x-body.x)**2 + (position.y-body.y)**2 + (position.z-body.z)**2 > range*range) continue;
            if (shipVsSphere(position,shipQuat,collisionVariant,collisionScale,body.x,body.y,body.z,body.collisionRadius,contact)) resolveContact();
        }
        const margin = MAX_FIELD_OBSTACLE_RADIUS + Math.max(hullExtents[0], hullExtents[1], hullExtents[2]);
        this.resolveCoverContacts(ship,position,velocity,shipQuat,collisionVariant,collisionScale,hullExtents,contact);
        this.forEachHullObstacle(position, margin, SHIP_COLLIDERS[collisionVariant].contactRadius * collisionScale, obstacle => {
            if(obstacle.cover)return;
            for(let pass=0;pass<(ship.raceHull?3:1);pass++){
                if(!shipVsObstacle(position,shipQuat,collisionVariant,collisionScale,obstacle,contact))break;
                if(obstacle.shape==='mine'){burstMine(this,obstacle,'collision');break;}
                resolveContact();
            }
        });
        tupleInto(ship.position, position);
        tupleInto(ship.velocity, velocity);
        if (clipped) ship.combatBumpAt = this.save.world.time;
        if (impactDamage > 0)
            this.damageShip(ship, impactDamage, 'environment', tuple(position));
        if (clipped && impactDamage > 0.5) {
            if (!ship.schedule) ship.destination = undefined;
            // A badly damaged ship flees toward open space instead of re-rolling
            // straight back into the clutter it just bounced off.
            ship.seekClearSpace = ship.maxHull > 0 && ship.hull / ship.maxHull < NPC_BADLY_DAMAGED_HULL_RATIO;
            if (this.save.player.currentTargetId === ship.id)
                this.targetClipUntil = this.save.world.time + 1.4;
        }
    }
    // Ship-to-ship hard collision: once every ship (player included) has
    // settled its position for the frame, resolve every touching pair exactly
    // once — player × NPC and NPC × NPC. The push splits by hull volume (the
    // light ship gets thrown, the heavy one barely moves), both velocities
    // recoil, and a hard ram deals the same environment-style damage both
    // sides would take clipping a rock.
    resolveCoverContacts(actor,position,velocity,rotation,variant,scale,extents,contact){
        if(!this.coverSections?.length)return;
        for(const body of this.coverSections){
            if(!shipVsObstacle(position,rotation,variant,scale,body,contact))continue;
            if(actor===this.save.player&&this.autopilot){
                // Cover drifted into the leg after the route check: drop out at
                // combat speed before the bounce, never at cruise velocity.
                this.autopilot=false;this.hyperdriveFx='interrupt';this.hyperdriveFxUntil=this.save.world.time+HYPERDRIVE_INTERRUPT_DURATION;
                this.snapToCombatSpeed();velocity.fromArray(this.save.player.velocity);
                this.save.player.throttle=clamp(this.hyperdriveReturnThrottle,0,1);
                this.setHyperdriveStatus(t('Hyperdrive path obstructed.'),4200, t('PATH BLOCKED'));this.audio.play('hyperDrop');
            }
            const damage=bumpCover(body,actor,position,velocity,extents,contact,this.save.world.time);
            if(!damage)continue;
            if(actor===this.save.player)this.damagePlayer(damage,'wreckage',true,WRECK_IMPACT);
            else this.damageShip(actor,damage,'environment',undefined,WRECK_IMPACT);
            if(actor.hull<=0)break;
        }
    }
    resolveShipContacts() {
        const player = this.save.player;
        const playerPos = this.tmpP3.set(player.position[0], player.position[1], player.position[2]);
        const playerQuat = quat(player.rotation, this.collisionShipQuat);
        const playerExtents = this.playerHullExtents();
        const contact = this.tmpShipContact ?? (this.tmpShipContact = { x: 0, y: 0, z: 0, push: 0 });
        const playerVolume = playerExtents[0] * playerExtents[1] * playerExtents[2];
        // One side of a contact: apply the push, recoil the velocity, and
        // report the impact speed for damage. The impact uses the RELATIVE
        // closing velocity along the normal (a stationary freighter struck by
        // a fast fighter still takes the ram), and `sign` flips the normal for
        // the far side so each ship's recoil points away from the other.
        const apply = (posArr, velArr, otherVel, vol, otherVol, sign, weighted = false, heavy = false) => {
            // Degenerate contacts (deep spawn overlaps, zero normals) used to
            // write NaN straight into live tuples and kill the sim.
            if (!Number.isFinite(contact.x) || !Number.isFinite(contact.y) || !Number.isFinite(contact.z) || !Number.isFinite(contact.push))
                return 0;
            const share = otherVol / (vol + otherVol);
            const nx = contact.x * sign;
            const ny = contact.y * sign;
            const nz = contact.z * sign;
            posArr[0] += nx * contact.push * share;
            posArr[1] += ny * contact.push * share;
            posArr[2] += nz * contact.push * share;
            const vx = velArr[0];
            const vy = velArr[1];
            const vz = velArr[2];
            // Closing speed along this side's normal (self minus other).
            const rvx = vx - otherVel[0];
            const rvy = vy - otherVel[1];
            const rvz = vz - otherVel[2];
            const inward = -(rvx * nx + rvy * ny + rvz * nz);
            if (inward > 0) {
                // NPC impacts exchange momentum according to hull size, with
                // a small bounce. The player's established response is unchanged.
                // A ship the player rams keeps the old bounce against a hull of
                // its own size but a heavier one takes only its share: a fighter
                // used to fling a corvette at 1.5x its closing speed.
                const recoil = inward * (weighted ? 1.2 * share : heavy ? 1.5 * Math.min(1, 2 * share) : 1.5);
                velArr[0] += nx * recoil;
                velArr[1] += ny * recoil;
                velArr[2] += nz * recoil;
            }
            return inward + Math.hypot(rvx, rvy, rvz) * 0.16;
        };
        const ships = this.ships;
        for (let i = 0; i < ships.length; i += 1) {
            const ship = ships[i];
            if (ship.hull <= 0 || ship.poweredDown || ship.jumpPursuit)
                continue;
            // Active race pairs already resolved swept hull contacts in updateRace.
            // Do not apply combat damage or soft traffic bubbles a second time.
            if (ship.race)
                continue;
            const shipExtents = this.npcHullExtents(ship);
            const shipRadius = SHIP_COLLIDERS[npcFlightVariant(ship)].radius*npcShipScaleForVariant(npcFlightVariant(ship));
            const shipVolume = shipExtents[0] * shipExtents[1] * shipExtents[2];
            // Player vs ship. Refresh after the previous pair displaced it.
            playerPos.fromArray(player.position);
            const shipPos = this.tmpP0.set(ship.position[0], ship.position[1], ship.position[2]);
            const shipQuat = this.tmpQ.set(ship.rotation[0], ship.rotation[1], ship.rotation[2], ship.rotation[3]);
            if (shipVsShip(playerPos,playerQuat,playerShipVariant(player.shipId),PLAYER_CONTACT_SCALE,shipPos,shipQuat,ship.collisionVariant??npcFlightVariant(ship),npcShipScaleForVariant(npcFlightVariant(ship)),contact)) {
                if(ship.carrierLaunch)ship.carrierLaunch=undefined;
                // Snapshot both velocities before any recoil is applied, so each
                // side's impact reads the true pre-contact closing speed.
                const pv = player.velocity;
                const sv = ship.velocity;
                const playerVel0 = [pv[0], pv[1], pv[2]];
                const shipVel0 = [sv[0], sv[1], sv[2]];
                const playerImpact = apply(player.position, player.velocity, shipVel0, playerVolume, shipVolume, 1);
                const shipImpact = apply(ship.position, ship.velocity, playerVel0, shipVolume, playerVolume, -1, false, true);
                if (playerImpact > 4) {
                    this.damagePlayer((playerImpact - 3) * 1.65, ship.name);
                    if (this.collisionMessageCooldown <= 0) {
                        this.collisionMessageCooldown = 1.4;
                        this.ui.pushEvent(t('Collision: {label}', { label: ship.name }), 'danger', 5600, t('Collision'));
                    }
                }
                this.autopilot = false;
                const raw = (shipImpact - 3) * 1.35;
                const cap = Math.max(10, ship.maxHull * 0.25);
                const dmg = shipImpact > 4 ? Math.min(raw, cap) : 0;
                if (dmg > 0)
                    this.damageShip(ship, dmg, 'player', tuple(playerPos));
                if (dmg > 0.5) {
                    if (!ship.schedule) ship.destination = undefined;
                    if (this.npcCollisionCooldown <= 0) {
                        this.npcCollisionCooldown = 2.5;
                        this.ui.pushEvent(t('{name} clipped you.', { name: ship.name }), 'warning', 3600, t('Collision'));
                    }
                }
            }
            // Ship vs later ships (each pair exactly once).
            shipPos.set(ship.position[0], ship.position[1], ship.position[2]);
            for (let j = i + 1; j < ships.length; j += 1) {
                const other = ships[j];
                if (other.hull <= 0 || other.poweredDown || other.race || other.jumpPursuit)
                    continue;
                const otherExtents = this.npcHullExtents(other);
                const otherRadius = SHIP_COLLIDERS[npcFlightVariant(other)].radius*npcShipScaleForVariant(npcFlightVariant(other));
                const otherVolume = otherExtents[0] * otherExtents[1] * otherExtents[2];
                const dx = ship.position[0] - other.position[0];
                const dy = ship.position[1] - other.position[1];
                const dz = ship.position[2] - other.position[2];
                const distanceSq = dx * dx + dy * dy + dz * dz;
                const hardReach = shipRadius + otherRadius;
                const hardCandidate = distanceSq < hardReach * hardReach;
                let collided = false;
                if (hardCandidate) {
                    shipPos.fromArray(ship.position);
                    const otherPos = this.tmpP1.set(other.position[0], other.position[1], other.position[2]);
                    const otherQuat = this.tmpQ2.set(other.rotation[0], other.rotation[1], other.rotation[2], other.rotation[3]);
                    collided = shipVsShip(shipPos,shipQuat,ship.collisionVariant??npcFlightVariant(ship),npcShipScaleForVariant(npcFlightVariant(ship)),otherPos,otherQuat,other.collisionVariant??npcFlightVariant(other),npcShipScaleForVariant(npcFlightVariant(other)),contact);
                }
                if (collided) {
                    if(ship.carrierLaunch)ship.carrierLaunch=undefined;
                    if(other.carrierLaunch)other.carrierLaunch=undefined;
                    const otherPos = this.tmpP1;
                    const sv = ship.velocity;
                    const ov = other.velocity;
                    const shipVel0 = [sv[0], sv[1], sv[2]];
                    const otherVel0 = [ov[0], ov[1], ov[2]];
                    const shipImpact = apply(ship.position, ship.velocity, otherVel0, shipVolume, otherVolume, 1, true);
                    const otherImpact = apply(other.position, other.velocity, shipVel0, otherVolume, shipVolume, -1, true);
                    const shipDmg = npcShipCollisionDamage(shipImpact, ship, other);
                    const otherDmg = npcShipCollisionDamage(otherImpact, other, ship);
                    if (shipDmg > 0)
                        this.damageShip(ship, shipDmg, other.id, tuple(otherPos));
                    if (otherDmg > 0)
                        this.damageShip(other, otherDmg, ship.id, tuple(shipPos));
                }
            }
        }
    }

    findClearSpace(ship) {
        // Search a fan of nearby points for the first pocket clear of field
        // obstacles, so a badly damaged ship can limp out of the clutter before
        // committing to its next route. Deterministic per ship/lifetime window.
        const obstacles = this.activeFieldObstacles();
        const origin = vec(ship.position, this.tmpP2);
        const shipRadius = npcCollisionRadius(ship);
        const clearance = shipRadius + 24;
        const rng = seededRandom(`${this.save.world.seed}:clearpath:${ship.id}:${Math.floor(ship.lifetime / 20)}`);
        const base = rng() * Math.PI * 2;
        if (!obstacles.length)
            return tuple(this.tmpP3.set(origin.x + Math.cos(base) * 320, origin.y + 160, origin.z + Math.sin(base) * 320));
        for (let ring = 0; ring < 4; ring += 1) {
            const distance = 160 + ring * 110;
            const rise = (ring % 2 === 0 ? 1 : -1) * (24 + ring * 40);
            for (let k = 0; k < 8; k += 1) {
                const angle = base + (k / 8) * Math.PI * 2;
                this.tmpP3.set(origin.x + Math.cos(angle) * distance, origin.y + rise, origin.z + Math.sin(angle) * distance);
                if (this.entryPositionClear(this.tmpP3, obstacles, clearance))
                    return tuple(this.tmpP3);
            }
        }
        // No pocket in range: climb above the field clutter.
        return tuple(this.tmpP3.set(origin.x, origin.y + 260, origin.z));
    }
    preferredTorpedoTarget(ship,primary,primaryPoint,launcher,start,forward,minRange) {
        // The rack may take a separate shot. Navigation and guns keep their assigned mark.
        const point=this.torpedoAimPoint??=new THREE.Vector3(),bearing=this.torpedoBearing??=new THREE.Vector3();
        const player=this.save.player,fit=ship.combatFit;
        const includePlayer=!this.arena?.observer&&!ship.observerTeam&&!player.dockedAt&&
            ship.hostile&&(primary===player||this.shipTracksPlayer(ship));
        let best,bestPriority=0,bestDistance=Infinity;
        for(let index=includePlayer?-1:0;index<this.ships.length;index++){
            const isPlayer=index<0,candidate=isPlayer?player:this.ships[index],current=candidate===primary;
            const hullRole=SHIPS[candidate.shipId??candidate.hullId]?.role;
            const transport=hullRole==='transport'||hullRole==='industrial'||candidate.role==='trader'||candidate.role==='miner';
            const priority=candidate.capitalClass?2:transport?1:0;
            if(!priority||candidate.jumpPursuit||!combatTargetEligible(candidate))continue;
            if(!current&&!isPlayer){
                if(candidate===ship||candidate.instanceId!==ship.instanceId)continue;
                if(ship.arenaRunWingman||ship.tutorialCompanion){
                    if(ship.wingOrder!=='aggressive'||!candidate.hostile||
                        tupleDistanceSq(player.position,candidate.position)>WING_ORDER_GATE.aggressive.acquire**2)continue;
                }else if(ship.arenaRunEnemy){
                    if(!candidate.arenaRunWingman&&!candidate.arenaFriendlyObjective)continue;
                }else if(!npcTargetIsValid(this,ship,candidate,!!ship.observerTeam,true))continue;
            }
            if(current)point.copy(primaryPoint);else point.fromArray(candidate.position);
            bearing.subVectors(point,start);
            const distance=bearing.length();
            const lockDistance=dockLockDistance(this,candidate.position,distance);
            if(distance<minRange||lockDistance>launcher.lockRange)continue;
            bearing.multiplyScalar(1/distance);
            const targetId=isPlayer?'player':candidate.id;
            const previous=fit.lockRack==='torpedo'&&fit.lockTarget===targetId?fit.lock:0;
            if(!rackLockProgress(previous,launcher,null,lockDistance,forward.dot(bearing),0,1))continue;
            const mobile=torpedoMobilityFactor(launcher,ship.velocity,candidate.velocity,bearing,distance)===0;
            if(mobile&&!previous)continue;
            // Keep the existing target while motion drains its lock; switching racks would erase it.
            const decaying=mobile&&previous>0;
            const score=current||previous>0?0:distance;
            if(!decaying&&(priority<bestPriority||priority===bestPriority&&score>=bestDistance))continue;
            if(current||isPlayer){
                if(this.lineBlocked(start,point,ship.id))continue;
            }else if(!this.canSee(start,point,candidate.dark,npcSpeed(candidate.velocity),candidate.speed))continue;
            if(ship.variant==='concord-frigate'){
                if(!frigateTorpedoLaneClear(this,ship,point,targetId))continue;
            }else if(rackLaneBlocked(this,ship,start,forward,bearing,distance,targetId))continue;
            if(decaying)return candidate;
            best=candidate;bestPriority=priority;bestDistance=score;
        }
        return best;
    }
    updateNpcOrdnance(ship,targetPosition,dt) {
        const fit=ship.combatFit,time=this.save.world.time;
        if(time<(fit.launchAt??0)||ship.holdFire||ship.pursuitHoldFire||ship.fleeing||
            ship.patrolMemoryActive||ship.combatPlan?.recovery?.active||ship.recoveryTargetHidden){
            fit.lock=0;fit.warned=false;return;
        }
        const first=fit.racks?.find(r=>r.missiles>0);
        if(fit.racks&&!first){fit.activeRack=undefined;fit.launcher=undefined;fit.missiles=0;}
        if(!first&&(!fit.launcher||fit.missiles<=0)){fit.lock=0;fit.warned=false;return;}
        const aim=ship.ordnanceAim??={
            start:new THREE.Vector3(),direction:new THREE.Vector3(),forward:new THREE.Vector3(),rotation:new THREE.Quaternion(),
            muzzle:new THREE.Vector3(),shot:new THREE.Vector3(),right:new THREE.Vector3(),up:new THREE.Vector3(),scratch:new THREE.Vector3(),
            targetPoint:new THREE.Vector3(),
        };
        const start=aim.start.fromArray(ship.position),forward=aim.forward.copy(FORWARD).applyQuaternion(aim.rotation.fromArray(ship.rotation));
        let targetId=ship.targetId,victim=targetId==='player'?this.save.player:this.ships.find(s=>s.id===targetId);
        const tube=fit.racks?.find(r=>r.launcher==='torpedo'&&r.missiles>0);
        const torpedo=tube?(launcherForOutfit(tube.itemId)??LAUNCHERS.torpedo):!fit.racks&&fit.launcher==='torpedo'?LAUNCHERS.torpedo:null;
        const preferred=torpedo&&this.preferredTorpedoTarget(ship,victim,targetPosition,torpedo,start,forward,80);
        if(preferred){
            targetId=preferred===this.save.player?'player':preferred.id;
            if(preferred!==victim)targetPosition=aim.targetPoint.fromArray(preferred.position);
            victim=preferred;
        }
        if(fit.racks){
            const rack=preferred?tube:fit.racks.find(r=>r.missiles>0&&r.launcher==='swarm')??
                fit.racks.find(r=>r.missiles>0&&r.launcher!=='torpedo')??first;
            fit.activeRack=rack;fit.launcher=rack.launcher;fit.missiles=rack.missiles;
        }
        const gap=ship.pilot?.tier==='novice'?10:6;
        beginRackLock(fit,targetId,fit.launcher,time,dt);
        const dir=aim.direction.copy(targetPosition).sub(start),distance=dir.length();dir.normalize();
        const launcher=launcherForOutfit(fit.activeRack?.itemId)??LAUNCHERS[fit.launcher];
        if(launcher.id==='torpedo'&&!preferred&&rackLaneBlocked(this,ship,start,forward,dir,distance,targetId)){
            fit.lock=0;fit.warned=false;return;
        }
        const alignment=forward.dot(dir);
        const aspect=victim?.rotation?aim.scratch.copy(FORWARD).applyQuaternion(aim.rotation.fromArray(victim.rotation)).dot(dir):0;
        const mobility=torpedoMobilityFactor(launcher,ship.velocity,victim?.velocity,dir,distance);
        fit.lock=fieldRackProgress(this,ship,victim,fit,Math.min(1,fit.lock??0),launcher,ship.pilot?.tier,dockLockDistance(this,victim?.position,distance),alignment,aspect,dt,mobility);
        if(distance<80 || !fit.lock || this.lineBlocked(start,targetPosition,ship.id)){fit.lock=0;fit.warned=false;return;}
        if(targetId==='player'){
            this.warnPlayerLock(t('MISSILE LOCK — BREAK AWAY'),!fit.warned);
            if(!fit.warned){
                fit.warned=true;fit.warnedAt=time;
                return;
            }
        }
        if(fit.lock<1||mobility===0)return;
        if(!npcPlayerAttackWindow(this,ship,targetId))return;
        // Seekers and swarms hold their lock while a wingmate crosses the nose.
        if(launcher.id!=='torpedo'&&rackLaneBlocked(this,ship,start,forward,dir,distance,targetId))return;
        if(!spendEnergy(ship,(launcher.energyCost??0)*disruptionFactor(ship,time)))return;
        const count=launcher.volley??1,salvo=this.projectileCounter+1;
        aim.rotation.fromArray(ship.rotation);
        const anchor=SHIP_MOUNT_ANCHORS[fit.hullId]?.launchers?.[fit.activeRack?.index];
        const muzzle=anchor
            ? aim.muzzle.fromArray(anchor).multiplyScalar(npcShipScaleForVariant(npcFlightVariant(ship))).applyQuaternion(aim.rotation).add(start)
            : aim.muzzle.copy(start).addScaledVector(forward,this.npcHullExtents(ship)[2]);
        const right=aim.right.copy(RIGHT).applyQuaternion(aim.rotation);
        const up=aim.up.copy(UP).applyQuaternion(aim.rotation);
        for(let i=0;i<count;i++){
            const slot=this.projStore.alloc(),shot=aim.shot.copy(forward);
            if(launcher.spreadRad){
                const angle=(i+.5)*2*Math.PI/count;
                shot.addScaledVector(right,Math.cos(angle)*launcher.spreadRad).addScaledVector(up,Math.sin(angle)*launcher.spreadRad).normalize();
            }
            this.projStore.setPosV(slot,muzzle);
            this.projStore.snapshot(slot);
            shot.multiplyScalar(launcher.speed).add(aim.scratch.fromArray(ship.velocity));
            this.projStore.setVelV(slot,shot);
            this.projectiles.push({id:`p-${++this.projectileCounter}`,kind:'missile',ownerId:ship.id,slot,salvo,damage:launcher.damage,life:launcher.life,
                targetId,faction:ship.faction,launcherId:launcher.id,hitWeapon:launcher,homingSpeed:launcher.homingSpeed,homingTurn:launcher.homingTurn,
                shield:launcher.projectileShield,acceleration:launcher.acceleration,splashRadius:launcher.splashRadius,splashMin:launcher.splashMin});
        }
        this.playWorldSound('missile',.8,start.x,start.y,start.z);
        if(targetId==='player')this.audio?.playCockpit?.('missileLaunch',.9);
        const baseCooldown=LAUNCHERS[fit.launcher].cooldown;
        const cadence=launcher.cooldown/baseCooldown;
        fit.missiles--;if(fit.activeRack)fit.activeRack.missiles=fit.missiles;
        fit.lock=0;fit.warned=false;
        fit.launchAt=time+Math.max(gap,baseCooldown)*cadence*disruptionFactor(ship,time);
    }
    fireNpcGun(ship, direction, opportunity) {
        if(this.activeInstanceId==='thunderhead-deck'){
            const id=opportunity?.targetId??ship.targetId;
            const target=opportunity?.target??(id==='player'?this.save.player:this.ships.find(s=>s.id===id));
            if(!target||radarOffline(this,ship)||hiddenByCloud(ship.position,target.position,this.deckWeather))return;
        }
        if(!npcPlayerAttackWindow(this,ship,opportunity?.targetId??ship.targetId))return;
        const disruption=disruptionFactor(ship,this.save.world.time);
        if (ship.combatFit && (ship.campaignCombat || !ship.tutorialEnemy && !ship.tutorialCompanion) && !ship.capitalClass) {
            const fit=ship.combatFit, index=opportunity?.index??ship.combatWeaponIndex;
            const weapon=weaponForOutfit(fit.guns?.[fit.gunIndices?.[index]??index]);
            if (!weapon || this.save.world.time < fit.fireAt[index] || this.save.world.time<(ship.gunBurstPauseUntil??0)) return;
            if(holdVeilFire(this,ship,weapon.kind))return;
            const anchor=SHIP_MOUNT_ANCHORS[fit.hullId]?.guns[fit.gunIndices?.[index]??index]??[0,0,-2.5];
            const start=new THREE.Vector3().fromArray(anchor).multiplyScalar(npcShipScaleForVariant(npcFlightVariant(ship))).applyQuaternion(new THREE.Quaternion().fromArray(ship.rotation)).add(vec(ship.position));
            const target=opportunity?.target??(ship.patrolMemoryActive?undefined:ship.targetId==='player'?this.save.player:this.ships.find(s=>s.id===ship.targetId&&s.hull>0));
            const aiming=weapon.kind==='beam'&&target?new THREE.Vector3().fromArray(target.position).sub(start).normalize():direction;
            const dir=new THREE.Vector3();
            const distance=target?Math.hypot(target.position[0]-start.x,target.position[1]-start.y,target.position[2]-start.z):weapon.range;
            const targetRadius=!target?0:target===this.save.player?Math.max(...this.playerHullExtents()):this.ships.includes(target)?Math.max(...this.npcHullExtents(target)):0;
            if(!npcShotDirection(ship,weapon,aiming,dir,this.save.world.time,distance,targetRadius)||friendlyFiringLaneBlocked(this,ship,start,dir,distance)||!spendEnergy(ship,weapon.energyCost*disruption))return;
            // Converge separated mounts on the pilot's chosen aim point.
            // Keeping parallel rays made wide hulls shoot around narrow targets.
            if(weapon.kind!=='beam')dir.multiplyScalar(distance).add(vec(ship.position)).sub(start).normalize();
            fit.fireAt[index]=this.save.world.time+weapon.cooldown*disruption*(ship.gunsDamaged ? 2 : 1);
            if(ship.gunsDamaged)this.playWorldSound('deck-crackle',.25,start.x,start.y,start.z);
            if(ship.wingOrder==='drawfire')drawWingFire(this,ship,target);
            recordNpcShot(ship,this.save.world.time);
            if(opportunity?.target?.shape==='mine')this.minefield.stats.deliberateShots++;
            if (weapon.kind==='beam') this.fireBeam(ship.id,weapon,start,dir,`${ship.id}-${index}`,opportunity?.targetId);
            else {
                const count=weapon.pellets ?? 1;
                for(let pellet=0;pellet<count;pellet++) {
                    const shot=dir.clone();
                    if(weapon.spreadRad){
                        const rotation=new THREE.Quaternion().fromArray(ship.rotation);
                        const right=new THREE.Vector3(1,0,0).applyQuaternion(rotation),up=new THREE.Vector3(0,1,0).applyQuaternion(rotation);
                        this.spreadDirection(dir,right,up,weapon.spreadRad,ship.aiRng,shot);
                    }
                    this.spawnGunProjectile(ship.id,weapon,start,shot,ship.velocity,opportunity?.targetId??ship.targetId,`${ship.id}-${index}`);
                }
                this.renderer.spawnMuzzleFlash(start.x,start.y,start.z,weapon.tint??0xff6540);
            }
            this.playWorldSound(weapon.audioKey ?? 'laser', 0.55, start.x, start.y, start.z);
            if (ship.fieldTactic?.firingUntil) ambushShot(this, ship, opportunity?.targetId ?? ship.targetId);
            ship.fireCooldown=0;
            return;
        }
        // Aim quality: the AI's nose already aims at the deflection point, so the
        // only thing keeping novices honest is angular jitter on the shot
        // direction — aces shoot where they aim. Jitter is seeded per ship.
        const aim = ship.pilot?.aim ?? 0.72;
        const tactics = combatProfile(ship);
        const kind=tactics?.role==='gunship'?'gauss':'laser';
        if(holdVeilFire(this,ship,kind))return;
        const aimDir=new THREE.Vector3();
        if(!npcShotDirection(ship,undefined,direction,aimDir,this.save.world.time))return;
        const hull = this.npcHullExtents(ship);
        const muzzleOffset = ship.muzzleOffset ?? Math.max(2.4 * npcShipScaleForVariant(npcFlightVariant(ship)), hull[2] * 0.9);
        const position = vec(ship.position).addScaledVector(new THREE.Vector3(0,0,-1).applyQuaternion(new THREE.Quaternion().fromArray(ship.rotation)), muzzleOffset);
        const slot = this.projStore.alloc();
        this.projStore.setPos(slot, position.x, position.y, position.z);
        const shotVel = this.tmpP0.copy(aimDir).multiplyScalar(ship.projectileSpeed ?? tactics?.projectileSpeed ?? 150).add(vec(ship.velocity));
        this.projStore.setVel(slot, shotVel.x, shotVel.y, shotVel.z);
        // Muzzle flash on every NPC shot: in a furball you should see WHERE
        // fire comes from, not just bolts in flight (faction-matched color).
        this.renderer.spawnMuzzleFlash(position.x, position.y, position.z, ship.faction === 'pirates' ? 0xff4b39 : 0x75cfff);
        this.projectiles.push({
            id: `p-${++this.projectileCounter}`,
            kind,
            ownerId: ship.id,
            slot,
            damage: (tactics?.damage ?? ship.gunDamage)*WEAPON_DAMAGE_SCALE,
            life: ship.projectileLife ?? tactics?.life ?? 1.55,
            targetId: ship.targetId,
            faction: ship.faction,
            visualScale: ship.projectileVisualScale,
        });
        veilGunFired(this,ship.position,kind);
        this.playWorldSound(this.projectiles[this.projectiles.length - 1].kind, ship.capitalClass ? 0.8 : 0.55, position.x, position.y, position.z);
        ship.emissionHeat = addEmissionHeat(ship.emissionHeat ?? 0, ship.capitalClass ? 180 : 90);
        // Fire rate scales with aim: aces keep the trigger down, novices wait.
        ship.fireCooldown = (ship.fireInterval ?? tactics?.interval ?? (ship.role === 'bounty' ? 0.28 : ship.role === 'pirate' ? 0.38 : 0.46)) * (1 + (1 - aim) * 0.7) * disruption;
    }
    tmpBlastStart = new THREE.Vector3();
    tmpBlastEnd = new THREE.Vector3();
    // Plays a world-positioned sound: converts the source into ship space so
    // the mixer can pan it, place it in front or behind, and delay it by range.
    playWorldSound(effect, intensity, x, y, z) {
        const player = this.save.player.position;
        const local = (this.tmpSoundLocal ??= new THREE.Vector3()).set(x - player[0], y - player[1], z - player[2]);
        const distance = local.length();
        local.applyQuaternion((this.tmpSoundOrientation ??= new THREE.Quaternion()).fromArray(this.save.player.rotation).invert());
        this.audio?.playAtDirection?.(effect, intensity, distance, local.x, local.z);
    }
    flakEnemy(shot,ship) {
        if(shot.arenaSide!==undefined && Boolean(ship.arenaRunEnemy)===shot.arenaSide)return false;
        return this.projectileCanHitShip(shot,ship);
    }
    flakBurstDamage(shot,point,actor,extents,isPlayer) {
        const nearest=this.tmpBlastEnd.fromArray(actor.position);
        if(nearest.distanceTo(point)>FLAK.radius+Math.max(...extents))return;
        const distance=closestHullPoint(point,actor,extents,nearest).distanceTo(point);
        if(distance>FLAK.radius+1e-6)return;
        const amount=FLAK.damage-(FLAK.damage-FLAK.minimum)*distance/FLAK.radius;
        if(isPlayer)this.damagePlayer(amount,'blast damage',true,FLAK,undefined,undefined,shot.ownerId);
        else this.damageShip(actor,amount,shot.ownerId,undefined,FLAK,undefined,true);
    }
    burstFlak(shot,point) {
        shot.life=0;
        this.renderer.spawnFlakBurst?.(point);
        this.playWorldSound?.('flak-burst',1,point.x,point.y,point.z);
        const player=this.save.player,distance=this.tmpBlastEnd.fromArray(player.position).distanceTo(point);
        if(distance<60 && !this.arena?.observer){
            this.kickCamera(.22*(1-distance/60));
            this.audio?.playCockpit?.('flak-shrapnel',1-distance/120);
        }
        if(shot.threatensPilot && !this.arena?.observer)
            this.flakBurstDamage(shot,point,player,this.turretHullExtents(player,'player'),true);
        for(const ship of this.ships){
            if(ship.hull<=0||ship.race||ship.id===shot.ownerId||!this.flakEnemy(shot,ship))continue;
            this.flakBurstDamage(shot,point,ship,this.npcHullExtents(ship),false);
        }
    }
    // One pirate fire-control update: re-lead on the target's current course,
    // scattered again, turning at most FLAK.correctTurn; the fuze is retimed.
    correctFlak(shot,start,velocity) {
        shot.corrected=true;
        const target=shot.targetId==='player'?this.save.player:this.ships.find(ship=>ship.id===shot.targetId&&ship.hull>0);
        if(!target?.position)return;
        const aim=this.tmpFlakAim??=new THREE.Vector3(),from=this.tmpFlakFrom??=new THREE.Vector3(),side=this.tmpFlakSide??=new THREE.Vector3(),up=this.tmpFlakUp??=new THREE.Vector3();
        const time=relativeIntercept(start,target.position,FLAK_STILL,target.velocity,FLAK.speed,aim);
        if(!Number.isFinite(time)||aim.lengthSq()<1e-9)return;
        aim.normalize();
        up.set(0,Math.abs(aim.y)<.9?1:0,Math.abs(aim.y)<.9?0:1);side.crossVectors(aim,up).normalize();up.crossVectors(side,aim);
        const angle=Math.random()*2*Math.PI,radius=Math.sqrt(Math.random())*Math.tan(FLAK.spread);
        aim.addScaledVector(side,radius*Math.cos(angle)).addScaledVector(up,radius*Math.sin(angle)).normalize();
        from.copy(velocity).normalize();
        const turn=from.angleTo(aim);
        if(turn>FLAK.correctTurn){side.crossVectors(from,aim).normalize();aim.copy(from).applyAxisAngle(side,FLAK.correctTurn);}
        velocity.copy(aim).multiplyScalar(FLAK.speed);this.projStore.setVelV(shot.slot,velocity);
        const elapsed=shot.flightTime-shot.life;
        shot.life=Math.max(.01,time+(shot.fuseJitter??0));shot.flightTime=elapsed+shot.life;
    }
    advanceFlak(shot,start,velocity,dt) {
        if(!shot.corrected&&shot.correctAt!==undefined&&shot.flightTime-shot.life>=shot.correctAt)this.correctFlak(shot,start,velocity);
        const end=this.tmpP2.copy(start).addScaledVector(velocity,dt);
        // Bounded lateral drift around the original bearing; no target input.
        const phase=shot.wobblePhase+2*(shot.flightTime-shot.life);
        const drift=1.5*(Math.sin(phase)-Math.sin(phase-2*dt));
        end.x+=drift*shot.wobbleX;end.y+=drift*shot.wobbleY;end.z+=drift*shot.wobbleZ;
        let hit=this.firstObstacleHitInfo(start,end,shot.ownerId,false,true)?.t??Infinity;
        const player=this.save.player;
        if(!this.arena?.observer){
            if(shot.threatensPilot)hit=Math.min(hit,this.flakProximity(start,end,player));
            hit=Math.min(hit,segmentShipColliderHit(start,end,player.position,player.rotation,playerShipVariant(player.shipId),1,0)??Infinity);
        }
        for(const ship of this.ships){
            if(ship.id===shot.ownerId||ship.hull<=0||ship.jumpPursuit)continue;
            if(this.flakEnemy(shot,ship))hit=Math.min(hit,this.flakProximity(start,end,ship));
            hit=Math.min(hit,segmentShipHullHit(start,end,ship,0)??Infinity);
        }
        if(hit<=1)end.lerp(start,1-hit);
        this.projStore.setPosV(shot.slot,end);
        if(hit<=1||shot.life<=0)this.queueFlakBurst(shot,end);
    }
    queueFlakBurst(shot, point) {
        const volley = shot.flakVolley;
        if (!volley) { this.burstFlak(shot, point); return; }
        const now = this.save.world.time;
        const at = Math.max(now, volley.nextBurstAt ?? now);
        volley.nextBurstAt = at + FLAK.burstInterval;
        if (at <= now + 1e-8) this.burstFlak(shot, point);
        else {
            // Remove the rocket and its marker at impact. The blast stays at
            // the contact point while the rest of the salvo makes room for it.
            shot.life = 0;
            (this.pendingFlakBursts ??= []).push({ shot, position: point.toArray(), at });
        }
    }
    updateFlakBursts() {
        const queue = this.pendingFlakBursts;
        if (!queue?.length) return;
        const point = this.tmpFlakBurstPoint ??= new THREE.Vector3();
        const now = this.save.world.time;
        let remaining = 0;
        for (const burst of queue) {
            if (burst.at <= now + 1e-8) this.burstFlak(burst.shot, point.fromArray(burst.position));
            else queue[remaining++] = burst;
        }
        queue.length = remaining;
    }
    flakProximity(start,end,actor) {
        const center=this.tmpP4.fromArray(actor.position);
        if(center.distanceToSquared(start)<=FLAK.proximity**2)return 0;
        return segmentSphereHit(start,end,center,FLAK.proximity)??Infinity;
    }
    updateProjectiles(dt) {
        updateCountermeasures(this,dt);
        this.updateFlakBursts();
        const units = droneUnits(this);
        const player = this.save.player;
        const playerPos = vec(this.save.player.position, this.tmpP3);
        for(const p of this.projectiles)if((p.kind==='missile'||p.kind==='torpedo')&&p.life>0){const i=p.slot*3;p.stepX=this.projStore.pos[i];p.stepY=this.projStore.pos[i+1];p.stepZ=this.projStore.pos[i+2];}
        // Torpedoes are slow and big enough to shoot down with the pilot's guns.
        const torpedoes=this.shootableTorpedoes??=[];torpedoes.length=0;
        for(const p of this.projectiles)if(p.launcherId==='torpedo'&&p.life>0&&this.torpedoThreatensPlayerSide(p))torpedoes.push(p);
        for (const projectile of this.projectiles) {
            if (projectile.life <= 0)
                continue;
            const stepDt=Math.min(dt,projectile.life);
            projectile.life -= stepDt;
            const start = this.projStore.getPos(projectile.slot, this.tmpP0);
            const velocity = this.projStore.getVel(projectile.slot, this.tmpP1);
            if(projectile.launcherId==='flak'){
                this.advanceFlak(projectile,start,velocity,stepDt);
                continue;
            }
            const isMissile = projectile.kind === 'missile' || projectile.kind === 'torpedo';
            if(isMissile&&!projectile.lostTrack&&jammedRound(this,projectile,start))projectile.lostTrack=true;
            if(projectile.flareIndex!==undefined && !projectile.lostTrack){
                const salvo=this.flareSalvo;
                if(salvo.age>=FLARE_LIFE)projectile.lostTrack=true;
                else {
                    const offset=this.tmpP4.copy(salvo.points[projectile.flareIndex]).sub(start);
                    offset.addScaledVector(salvo.drift,offset.length()/Math.max(1,velocity.length()));
                    projectile.lostTrack=!guideMissile(velocity,offset,projectile,stepDt);
                    this.projStore.setVelV(projectile.slot,velocity);
                }
            }
            if (isMissile && projectile.targetId && !projectile.lostTrack) {
                let targetPosition,targetVelocity,targetRotation;
                if (projectile.targetId === 'player') {
                    targetPosition = this.tmpP4.copy(playerPos);
                    targetRotation=player.rotation;
                    targetVelocity=player.velocity;
                }
                else {
                    const targetShip = this.ships.find((entry) => entry.id === projectile.targetId && entry.hull > 0);
                    if (targetShip){
                        targetRotation=targetShip.capitalClass?undefined:targetShip.rotation;
                        targetVelocity=targetShip.velocity;
                        targetPosition = Number.isInteger(projectile.targetMount)&&targetShip.capitalMountHull?.[projectile.targetMount]>0
                            ?capitalMountPosition(targetShip,projectile.targetMount,this.tmpP4):vec(targetShip.position,this.tmpP4);
                    }
                    else {
                        const drone = units[projectile.targetId];
                        if (drone?.hull > 0 && drone.position && drone.state !== 'stowed' && drone.state !== 'destroyed'){
                            targetPosition = this.tmpP4.fromArray(drone.position);
                            targetVelocity=drone.velocity;
                        }
                    }
                }
                if(this.activeInstanceId==='thunderhead-deck' && targetPosition && deckDensity(targetPosition,this.deckWeather)>.48){
                    projectile.lostTrack=true;
                    if(this.deckWeather)this.deckWeather.guidanceBreaks++;
                }else if (!targetPosition)projectile.lostTrack=true;
                else {
                    projectile.lostTrack=!guideMissile(velocity,targetPosition.sub(start),projectile,stepDt,targetVelocity&&this.tmpP5.fromArray(targetVelocity),targetRotation);
                    this.projStore.setVelV(projectile.slot, velocity);
                }
            }
            // Sweep the step in up to two passes: a slug with pierce budget
            // (magrail) resolves its first ship hit, then re-sweeps the rest of
            // the step from the impact point and can strike one more target.
            // Projectiles without pierce run pass 0 only — identical to the
            // historical single sweep.
            let sweepFrom = this.tmpP6.copy(start);
            let remaining = stepDt;
            let pierceLeft = projectile.pierce ?? 0;
            for (let pass = 0; pass < 2; pass += 1) {
                if (pass === 1 && pierceLeft <= 0)
                    break;
                const end = this.tmpP2.copy(sweepFrom).addScaledVector(velocity, remaining);
                let bestT = 2;
                let hitKind;
                let hitShip;
                let hitDrone;
                let hitObstacle;
                const obstacleResult = this.firstObstacleHitInfo(sweepFrom, end, projectile.ownerId, false, true);
                if (obstacleResult !== undefined && obstacleResult.t < bestT) {
                    bestT = obstacleResult.t;
                    hitKind = 'obstacle';
                    hitObstacle = obstacleResult.obstacle;
                }
                if (projectile.ownerId !== 'player') {
                    const playerT = segmentShipColliderHit(sweepFrom, end, player.position, player.rotation, playerShipVariant(player.shipId), 1, isMissile ? MISSILE_PADDING : 0.12);
                    if (playerT !== undefined && playerT < bestT) {
                        bestT = playerT;
                        hitKind = 'player';
                    }
                }
                {
                    for (const id in units) {
                        const unit = units[id];
                        if(unit.ownerId===projectile.ownerId||!unit.ownerId&&projectile.ownerId==='player')continue;
                        if (!DRONE_TYPES[unit.type] || !(unit.hull > 0) || !unit.position
                            || unit.state === 'stowed' || unit.state === 'destroyed') continue;
                        if(unit.ownerId&&projectile.ownerId!=='player'){const owner=this.ships.find(s=>s.id===unit.ownerId);if(!owner||!this.projectileCanHitShip(projectile,owner))continue;}
                        const hit = segmentSphereHit(sweepFrom, end, this.tmpP4.fromArray(unit.position),
                            DRONE_TYPES.pdc.collisionRadius + (isMissile ? MISSILE_PADDING : 0.12));
                        if (hit !== undefined && hit < bestT) {
                            bestT = hit; hitKind = 'drone'; hitDrone = unit;
                        }
                    }
                }
                const padding=isMissile ? MISSILE_PADDING : 0.12;
                const bounds=setSweepBounds(this.projectileSweepBounds??={},sweepFrom,end);
                for (const ship of this.ships) {
                    if (ship.id === projectile.ownerId || ship.hull <= 0 || ship.jumpPursuit)
                        continue;
                    if (ship.id === projectile.lastHitId)
                        continue;
                    const variant=npcFlightVariant(ship);
                    if (!sweepReachesShip(bounds,ship,variant,padding)) continue;
                    if (projectile.ownerId !== 'player' && !this.projectileCanHitShip(projectile, ship))
                        continue;
                    const hit = preciseShipHullHit(sweepFrom, end, ship, variant, padding);
                    if (hit !== undefined && hit < bestT) {
                        bestT = hit;
                        hitKind = 'ship';
                        hitShip = ship;
                    }
                }
                let hitMissile;
                const missileHit=(m,radius)=>{
                    const i=m.slot*3;
                    const relativeStart=this.tmpBlastStart.set(sweepFrom.x-m.stepX,sweepFrom.y-m.stepY,sweepFrom.z-m.stepZ);
                    const relativeEnd=this.tmpBlastEnd.set(end.x-this.projStore.pos[i],end.y-this.projStore.pos[i+1],end.z-this.projStore.pos[i+2]);
                    const hit=segmentSphereHit(relativeStart,relativeEnd,this.tmpP4.set(0,0,0),radius);
                    if(hit!==undefined&&hit<bestT){bestT=hit;hitKind='missile';hitMissile=m;}
                };
                if(projectile.targetMissile?.life>0)missileHit(projectile.targetMissile,1.6);
                if(projectile.ownerId==='player'&&!isMissile)for(const torpedo of torpedoes)if(torpedo.life>0)missileHit(torpedo,TORPEDO_HIT_RADIUS);
                if(hitKind==='missile'){
                    const missile=hitMissile,at=tuple(this.tmpP4.copy(sweepFrom).lerp(end,bestT));
                    if((missile.shield??0)>0)missile.shield=Math.max(0,missile.shield-projectile.damage);
                    else missile.life=0;
                    projectile.life=0;
                    this.renderer.spawnImpact(at,0xdce9ff,false);
                    if(missile.life<=0&&missile.launcherId==='torpedo'){
                        this.renderer.spawnExplosion(at,false,.5);
                        this.playWorldSound('explosion',.6,at[0],at[1],at[2]);
                        if(projectile.ownerId==='player')this.ui.pushEvent?.(t('Torpedo destroyed'),'success',1600, t('TORPEDO DOWN'));
                    }
                    break;
                }
                if (hitKind) {
                    const hitPosition = this.tmpP4.copy(sweepFrom).lerp(end, bestT);
                    const playerPosition = vec(this.save.player.position, this.tmpP5);
                    const playerOrientation = quat(this.save.player.rotation, this.tmpAudioOrientation);
                    const localHit = this.tmpAudioLocal.copy(hitPosition).sub(playerPosition).applyQuaternion(playerOrientation.invert());
                    const impactWeapon = projectile.hitWeapon ?? WEAPONS[projectile.weaponId] ?? (projectile.weaponId===CRUISER_GUN.id ? CRUISER_GUN : LAUNCHERS[projectile.launcherId]);
                    const impactActor = hitKind === 'player' ? this.save.player : hitKind === 'ship' ? hitShip : hitObstacle?.cover ? hitObstacle : null;
                    if (impactActor && this.renderer.weaponImpact)
                        this.renderer.weaponImpact(impactActor, hitKind === 'player' ? this.playerHullExtents() : hitShip ? this.npcHullExtents(hitShip) : hitObstacle.half, hitPosition, sweepFrom, impactWeapon, projectile.crit ? 0xfff0b0 : projectile.tint ?? (projectile.kind === 'missile' ? 0xff7a42 : projectile.kind === 'gauss' ? 0xbfe9ff : projectile.kind === 'ion' ? 0x8fe4f0 : projectile.kind === 'mortar' ? 0xffa04d : 0xffcb62), projectile.kind === 'missile' || projectile.kind === 'mortar' || projectile.crit);
                    else this.renderer.spawnImpact(tuple(hitPosition), projectile.kind === 'missile' ? 0xff7a42 : projectile.kind === 'gauss' ? 0xbfe9ff : projectile.kind === 'ion' ? 0x8fe4f0 : projectile.kind === 'mortar' ? 0xffa04d : 0xffcb62, projectile.kind === 'missile' || projectile.kind === 'mortar');
                    if (hitKind === 'player') {
                        this.damagePlayer(projectile.damage, projectile.kind === 'missile' ? 'missile strike' : 'weapons fire', true, impactWeapon, tuple(hitPosition), sweepFrom, projectile.ownerId);
                        if(projectile.siphonEnergy>0)this.siphonWeaponEnergy(projectile.ownerId,projectile.siphonEnergy);
                        // A landed shot is a moment worth talking about: ace and
                        // flamboyant pilots get a seeded chance to rub it in.
                        this.maybeHitTaunt(projectile.ownerId);
                    }
                    else if (hitKind === 'ship' && hitShip)
                    {
                        this.damageShip(hitShip, projectile.damage, projectile.ownerId, tuple(hitPosition), impactWeapon, sweepFrom, true);
                        if(projectile.siphonEnergy>0)this.siphonWeaponEnergy(projectile.ownerId,projectile.siphonEnergy);
                    }
                    else if (hitKind === 'drone' && hitDrone)
                        hitDrone.ownerId?damageNpcDrone(this,hitDrone,projectile.damage):this.damagePdcDrone(hitDrone.id, projectile.damage, isMissile ? 'missile strike' : 'weapons fire');
                    if(projectile.kind==='mortar' || (projectile.kind==='missile'&&projectile.splashRadius>0)){
                        const radius=projectile.splashRadius??18,amount=projectile.splashDamage??projectile.damage,minimum=projectile.splashMin??0;
                        const blastOrigin=this.tmpBlastStart.copy(hitPosition).addScaledVector(velocity,-0.2/Math.max(1,velocity.length()));
                        const splash=(actor,extents,isPlayer)=>{
                            const nearest=closestHullPoint(hitPosition,actor,extents,this.tmpBlastEnd),distance=nearest.distanceTo(hitPosition);
                            if(distance>=radius||this.lineBlocked(blastOrigin,nearest))return;
                            const damage=minimum+(amount-minimum)*(1-distance/radius);
                            if(isPlayer)this.damagePlayer(damage,'blast damage',true,impactWeapon,undefined,undefined,projectile.ownerId);else this.damageShip(actor,damage,projectile.ownerId,undefined,impactWeapon,undefined,true);
                        };
                        if(hitKind!=='player')splash(this.save.player,this.turretHullExtents(this.save.player,'player'),true);
                        for(const other of this.ships)if(other.hull>0&&!other.race&&other!==hitShip)splash(other,this.npcHullExtents(other),false);
                        for(const id in units){
                            const unit=units[id];if(!DRONE_TYPES[unit.type]||unit===hitDrone||unit.hull<=0||!unit.position||unit.state==='stowed'||unit.state==='destroyed')continue;
                            const point=this.tmpBlastEnd.fromArray(unit.position),distance=Math.max(0,point.distanceTo(hitPosition)-DRONE_TYPES[unit.type].collisionRadius);
                            if(distance>=radius||this.lineBlocked(blastOrigin,point))continue;
                            const damage=minimum+(amount-minimum)*(1-distance/radius);
                            if(unit.ownerId)damageNpcDrone(this,unit,damage);else this.damagePdcDrone(unit.id,damage,'blast damage');
                        }
                    }
                    if (projectile.kind === 'mortar') {
                        this.renderer.spawnExplosion(tuple(hitPosition),false,1.15);
                        if(hitKind==='obstacle'&&hitObstacle?.shape==='asteroid')this.renderer.spawnRockImpact(tuple(hitPosition),[hitObstacle.x,hitObstacle.y,hitObstacle.z]);
                    }
                    else if (projectile.kind === 'missile') {
                        this.renderer.spawnExplosion(tuple(hitPosition), projectile.faction === 'pirates', 0.65);
                        this.audio.playAtDirection('explosion', 0.8, playerPosition.distanceTo(hitPosition), localHit.x, localHit.z);
                    }
                    else if (hitKind === 'obstacle' && hitObstacle?.shape === 'asteroid') {
                        // Belt rock: the impact spark PLUS a matte chip/dust
                        // burst knocked off the surface, and a dry gravel
                        // crunch instead of the hull-impact crack.
                        this.renderer.spawnRockImpact(tuple(hitPosition), [hitObstacle.x, hitObstacle.y, hitObstacle.z]);
                        this.audio.playAtDirection('rock', projectile.kind === 'gauss' ? 0.6 : projectile.kind === 'ripper' || projectile.kind === 'pdc' ? 0.3 : 0.45, playerPosition.distanceTo(hitPosition), localHit.x, localHit.z);
                    }
                    else
                        this.audio.playAtDirection('impact', projectile.kind === 'gauss' ? 0.6 : projectile.kind === 'ripper' || projectile.kind === 'pdc' ? 0.3 : 0.45, playerPosition.distanceTo(hitPosition), localHit.x, localHit.z);
                    if(hitKind==='obstacle' && hitObstacle?.shape==='mine')burstMine(this,hitObstacle,'shot',projectile.ownerId,projectile.targetId);
                    if(projectile.ownerId==='player' && hitKind==='obstacle' && (hitObstacle?.shape==='wreck-node-mesh'||hitObstacle?.id===PICKET_LOCKER))
                        this.hitSalvageWreck(hitObstacle.id,projectile.damage,tuple(hitPosition),{x:velocity.x,y:velocity.y,z:velocity.z});
                    // Over-penetration: punch through the ship and keep the
                    // remaining step. Rocks, the player, and a spent pierce
                    // budget all end the slug here instead.
                    if (hitKind === 'ship' && hitShip && pierceLeft > 0) {
                        pierceLeft -= 1;
                        projectile.pierce = pierceLeft;
                        projectile.lastHitId = hitShip.id;
                        remaining *= 1 - bestT;
                        sweepFrom.copy(hitPosition);
                        continue;
                    }
                    projectile.life = 0;
                }
                else {
                    this.projStore.setPosV(projectile.slot, end);
                    // Hostile fire that passes the canopy and is now receding: one whizz per round.
                    if (!projectile.whizzed && projectile.ownerId !== 'player' && !isMissile) {
                        const dx = end.x - playerPos.x, dy = end.y - playerPos.y, dz = end.z - playerPos.z;
                        if (dx * dx + dy * dy + dz * dz < 26 * 26 && dx * velocity.x + dy * velocity.y + dz * velocity.z > 0) {
                            projectile.whizzed = true;
                            this.playWorldSound('whizz', 0.8, end.x, end.y, end.z);
                        }
                    }
                }
                break;
            }
        }
    }
    projectileCanHitShip(projectile, ship) {
        if(ship.jumpPursuit)return false;
        if(ship.arenaFriendlyObjective && projectile.ownerId!=='player'){
            const owner=this.ships.find(actor=>actor.id===projectile.ownerId);
            if(owner && !owner.arenaRunEnemy)return false;
        }
        if (projectile.targetId === ship.id)
            return true;
        return factionsOpposed(projectile.faction, ship.faction);
    }
    crimeIdentified(victim, position = victim.position) {
        if (victim.playerIdentified)
            return true;
        if (this.playerIdentityBroadcasting()) {
            const observer = vec(victim.position, this.tmpRadarPlayer);
            const player = vec(this.save.player.position, this.tmpRadarPos);
            if (observer.distanceTo(player) <= NPC_SENSOR_RANGE && !this.lineBlocked(observer, player))
                return true;
        }
        for (const patrol of this.ships) {
            if (patrol.hull <= 0 || patrol.role !== 'patrol' || !patrol.playerIdentified)
                continue;
            const witnessRange = CAPITAL_SHIP_STATS[patrol.capitalClass]?.witnessRange ?? 320;
            const dx = patrol.position[0] - position[0];
            const dy = patrol.position[1] - position[1];
            const dz = patrol.position[2] - position[2];
            if (dx * dx + dy * dy + dz * dz > witnessRange * witnessRange)
                continue;
            if (!this.lineBlocked(vec(patrol.position, this.tmpRadarPlayer), vec(position, this.tmpRadarPos)))
                return true;
        }
        return false;
    }
    damageShip(ship, amount, attackerId, position, weapon = {}, origin, combatWeapon = false) {
        if (ship.tutorialSurrenderProtectedUntil > this.save.world.time) return;
        this.onExplorationActorHit(ship,attackerId,amount);
        this.onDistressActorHit(ship,attackerId,amount);
        // A captured hull is still a hull: it takes damage like any other
        // ship. It stays inert — no AI, no retaliation, no comms (the pilot is
        // already in cuffs, so the reaction block below is skipped for it) —
        // and the surrender and unauthorized-attack gates are already guarded
        // on !ship.surrendered / !ship.hostile, so it cannot re-engage or
        // double its bounty — only die, and drop scrap on the way out.
        const shieldBeforeHit = ship.shield;
        const applied = weaponDamage(ship.shield, amount, weapon, ship);
        if (amount > 0 && attackerId !== 'environment' && (combatWeapon || weapon.kind)) registerCombatShieldHit(ship);
        ship.shield -= applied.shield;
        // Confirm only the player's locked target; background battles should
        // not fill the instruments with unseen damage reports.
        if (attackerId==='player' && ship.id===this.save.player.currentTargetId && ship.hull>applied.hull && shieldBeforeHit>0 && ship.shield<=0 && this.save.world.time >= (this.targetShieldFeedbackAt ?? -Infinity)+1.5) {
            this.targetShieldFeedbackAt=this.save.world.time;
            this.setMonitorStatus(t('TARGET SHIELDS DOWN'),1800);
            (this.audio?.playCockpit ?? this.audio?.play)?.call(this.audio,'targetShieldBreak',.7);
        }
        if (applied.shield > 0 && ship.shield > 0)
            this.renderer.flashShield?.(ship, this.npcHullExtents(ship), .25, false, position, origin);

        const remaining = applied.hull*(ship.capitalClass==='frigate'&&!TRAFFIC_HULLS[ship.variant]?frigateHullDamageScale(weapon):1);
        if ((combatWeapon || weapon.kind) && position && origin && ship.hull>0) {
            if (shieldBeforeHit <= 0) {
                const failure = wearFighterDrive(ship, remaining, position, origin);
                if (failure) this.tacticalBark(ship, failure);
            }
            if(attackerId==='player' && applied.shield+remaining>0 && this.save.world.time >= (this.nextHitTick??-Infinity)){
                this.hitTick=remaining>0?'hull':'shield';
                this.hitTickUntil=this.save.world.time+.12;
                this.nextHitTick=this.save.world.time+.24;
                this.audio?.playCockpit?.(remaining>0?'confirmHull':'confirmShield');
            }
        }
        ship.hull -= remaining;
        // Run score: what the pilot's own guns took off an opponent, without
        // overkill, measured against the pilot's own ship strength.
        if(this.arena?.run && attackerId==='player' && ship.arenaRunEnemy && this.save.arenaRun){
            const dealt=applied.shield+Math.min(remaining,Math.max(0,ship.hull+remaining)),stats=this.playerStats(),run=this.save.arenaRun;
            run.dealt=(run.dealt??0)+dealt;
            run.dealtWorth=(run.dealtWorth??0)+dealt/Math.max(1,stats.shield+stats.hull);
        }
        if(!this.arena && attackerId==='player' && remaining>0 && ship.faction==='pirates')
            ship.playerHullDamage=(ship.playerHullDamage??0)+remaining;
        const tutorialQuest = ship.tutorialEncounter === 'mining' ? getTutorialQuest(this.save) : undefined;
        const firstSurrender = tutorialQuest && ['raider-standoff','defeat-raider'].includes(tutorialQuest.stepId)
            && !tutorialQuest.flags.firstRaiderSurrendered && !ship.surrendered && ship.maxHull > 0
            && remaining > 0 && ship.hull <= ship.maxHull * .4;
        if (firstSurrender) {
            // Stop the threshold-crossing shot at 40%, even for a lethal hit.
            // Brief grace prevents other shots in the same volley from killing
            // the pirate before the player can hear and act on the lesson.
            ship.hull = ship.maxHull * .4;
            ship.tutorialSurrenderProtectedUntil = this.save.world.time + 1.5;
            tutorialQuest.flags.firstRaiderSurrendered = true;
            tutorialQuest.flags.firstRaiderSurrenderPosition = [...ship.position];
            this.surrenderShip(ship, {action:'down'});
            this.playTutorialBriefing('surrender');
            this.persistSave();
        }
        const disabledMount=(ship.capitalClass==='cruiser'?damageCruiserMount:damageCapitalMount)(ship,position,applied.hull);
        if(disabledMount>=0&&ship.capitalMountHull[disabledMount]===0){
            this.renderer.spawnExplosion?.(position,true,(ship.capitalClass==='cruiser'?cruiserSubsystemExplosionScale(disabledMount):capitalSubsystemExplosionScale(disabledMount,capitalHull(ship))));
            if(TRAFFIC_HULLS[ship.variant])this.corvetteSubsystemDestroyed(ship,disabledMount);
            if(attackerId==='player')this.ui.pushEvent(`${t(capitalHull(ship).mounts[disabledMount].labelKey)} · ${t('OFFLINE')}`,'info',3500, t('SUBSYSTEM OFF'));
        }
        if (amount > 0) disruptWeapons(ship, weapon, this.save.world.time, shieldBeforeHit);
        // Range Control owns the escort's allegiance. Damage still wears its
        // systems and hull, but never starts a career crime or convoy response.
        if (ship.arenaFriendlyObjective) {
            if(weapon!==WRECK_IMPACT)ship.shieldDelay = 4.5;
            if (ship.hull <= 0) this.destroyShip(ship,attackerId,position);
            else if (this.ships.some(source=>source.id===attackerId && source.arenaRunEnemy))
                ship.targetId = attackerId;
            return;
        }
        // A terrain scrape can damage the fighter while its pilot is already
        // steering out. Only an attacker can interrupt its firing pass or
        // replace the last hostile in the pilot's threat memory.
        if (attackerId !== 'environment') {
            if (ship.hull>0 && !ship.tutorialCompanion && !ship.surrendered && !ship.captured && !ship.poweredDown)
                registerHitReaction(ship, this.save.world.time, applied.shield + remaining);
            if (applied.shield + remaining > 0 && attackerId) {
                ship.combatThreatId = attackerId;
                ship.combatThreatUntil = this.save.world.time + 2;
            }
        }
        const convoyUnderFire = attackerId && attackerId !== 'environment' && ship.hull > 0 && !ship.surrendered && !ship.captured;
        const evasiveConvoy = ship.cargoHolds && (ship.variant !== 'caravan' || !this.arena && ship.shield < ship.maxShield*.5);
        if(evasiveConvoy && convoyUnderFire){
            ship.targetId=attackerId;
            if(!ship.convoyEscape){
                let nearest=Infinity;
                const attacker=ship.variant==='caravan'?(attackerId==='player'?this.save.player:this.ships.find(actor=>actor.id===attackerId)):undefined;
                const away=attacker?this.tmpF.fromArray(ship.position).sub(this.tmpG.fromArray(attacker.position)).normalize():undefined;
                for(const port of Object.values(LOCATIONS)){
                    if(port.systemId!==this.save.player.systemId||!['station','jump-point'].includes(port.kind))continue;
                    const route=this.tmpD.fromArray(port.position).sub(this.tmpE.fromArray(ship.position));
                    const d=route.length()+(away&&route.dot(away)<0?1e6:0);
                    if(d<nearest){nearest=d;ship.convoyPort=port.id;ship.convoyEscape=stationApproach(port.id)??port.position;}
                }
                ship.convoyDistress=true;
            }
        }
        if ((evasiveConvoy || ship.schedule) && convoyUnderFire) {
            for(const escort of this.ships)if(escort.convoyLeader===ship&&!escort.surrendered&&!escort.captured){
                escort.targetId=attackerId;escort.hostile=attackerId==='player';escort.standingDown=false;
                escort.combatThreatId=attackerId;escort.combatThreatUntil=this.save.world.time+9;
            }
        }
        const hullDamaged = remaining > 0;
        if(weapon!==WRECK_IMPACT)ship.shieldDelay = ship.capitalClass === 'frigate' ? 0 : 4.5;
        if(amount>0&&weapon.range)ship.observedWeaponRange=Math.max(ship.observedWeaponRange??0,weapon.range);
        // Rin is a story companion, not a disposable traffic roll. Damage is
        // real enough to drain shields and force the player to protect them,
        // but cannot kill the only actor who carries the tutorial forward or
        // turn an accidental burst into a broken campaign state.
        if (ship.tutorialCompanion) {
            ship.hull = Math.max(1, ship.hull);
            ship.hostile = false;
            ship.targetId = undefined;
            if (attackerId === 'player' && this.save.world.time >= (ship.tutorialFireWarningAt ?? 0)) {
                ship.tutorialFireWarningAt = this.save.world.time + 8;
                this.playStoryLine(ship.storyPersonId==='paul'?'Paul':'Rin Vek', t('Watch your line. I am on your wing, remember?'), 'story-friend', 7000);
            }
            // One point of hull is the limit of what the story ship can take.
            // She does not fight on as a wreck: the hull hit that would have
            // killed her powers her down instead (dark, unarmed, and no longer
            // targetable), and she stays out until the pilot has beaten the last
            // opponent of the fight. Her hull stays at that one point for the
            // rest of the mission, so from the next fight on only her shields
            // can be spent — and a shield-only hit is just that, not a reason to
            // shut down again.
            if (hullDamaged && ship.hull <= 1)
                this.powerDownEssentialCompanion(ship);
            const quest=getTutorialQuest(this.save);
            if(quest&&ship.storyPersonId)quest.flags['actor-'+ship.storyPersonId]=[ship.hull,ship.shield,Number(Boolean(ship.poweredDown))];
            return;
        }
        // Arena wingmen are crew, not fodder: the hit that would destroy one
        // powers it down for the rest of the level instead. It returns next
        // level, partly repaired by the same rule as the pilot (recoverRun).
        if (ship.arenaRunWingman) {
            ship.hull = Math.max(1, ship.hull);
            ship.hostile = false;
            if (hullDamaged && ship.hull <= 1) this.powerDownRunWingman?.(ship);
            return;
        }
        if (attackerId === 'player') {
            ship.playerAwareness = 1;
            const last = ship.lastResolvedPlayer ?? (ship.lastResolvedPlayer = [0, 0, 0]);
            last[0] = this.save.player.position[0];
            last[1] = this.save.player.position[1];
            last[2] = this.save.player.position[2];
            if (this.playerIdentityBroadcasting())
                ship.playerIdentified = true;
        }
        // An NPC attack on a civilian raises a distress beacon: the ship pings
        // its position on the radar rim and the nav map even beyond the normal
        // sensor horizon, and the player gets one MAYDAY callout with the
        // distance. (Player hits and environment damage don't beacon — the
        // pilot already knows exactly where those come from.) The victim also
        // remembers who is shooting it, so a successful rescue can be
        // acknowledged later (see tryRescueGratitude).
        if (attackerId !== 'player' && attackerId !== 'environment' && (ship.role === 'trader' || ship.role === 'miner') && ship.hull > 0) {
            const attacker = this.ships.find((entry) => entry.id === attackerId && entry.hull > 0);
            if (attacker && (attacker.hostile || attacker.role === 'pirate' || attacker.role === 'bounty' || attacker.role === 'escort')) {
                ship.attackerId = attacker.id;
                ship.lastAttackerHitAt = this.save.world.time;
                ship.distressUntil = this.save.world.time + DISTRESS_WINDOW;
                if (this.save.world.time >= (ship.nextDistressCallAt ?? 0)) {
                    ship.nextDistressCallAt = this.save.world.time + DISTRESS_CALL_REPEAT;
                    const distance = Math.round(vec(ship.position).distanceTo(vec(this.save.player.position)));
                    this.ui.pushSensor(t('DISTRESS CALL — {name} at {distance} km.', { name: ship.name, distance }), 'danger', 5200, t('DISTRESS CALL'));
                    this.audio.play('alert');
                    const distressPool = PILOT_LINES.timid.distress;
                    if (distressPool?.length && this.chatterOpen())
                        this.sayPilotLine(ship, distressPool[Math.floor(ship.aiRng() * distressPool.length)], { tier: 'ambient' });
                }
            }
        }
        // A pilot who surrendered by running gives up for good when hit again:
        // the drive cuts and the ship can be boarded.
        if (attackerId === 'player' && ship.hull > 0 && ship.surrendered && ship.fleeing && !ship.captured) {
            ship.fleeing = false;
            ship.poweredDown = true;
            ship.destination = undefined;
            ship.burning = false;
            this.audio?.play?.('ui', 0.6);
            if (this.chatterOpen()) this.sayPilotLine(ship, t('All right, all right! Drive is cold, I am not running.'));
            const surrenderedTo = this.save.world.surrenderedTo ?? (this.save.world.surrenderedTo = {});
            surrenderedTo[ship.recognitionName ?? ship.name] = 'captured';
        }
        if (attackerId === 'player' && ship.hull > 0 && !ship.poweredDown && !ship.captured) {
            // A staged mug has not opened its demand yet. Shooting any member
            // is an unambiguous refusal: cancel the pending hail for the whole
            // group and let every escort return fire immediately.
            this.cancelPendingMug(ship);
            // A hostile mid-attack on another ship turns to defend itself: the
            // player engaging it draws its fire away from the victim. This is
            // self-defense — no unauthorized-attack penalty — and it frees the
            // mark to resume its course.
            const hostileFighter = ship.hostile || ship.faction === 'pirates';
            if (hostileFighter && ship.targetId && ship.targetId !== 'player') {
                ship.hostile = true;
                ship.targetId = 'player';
                ship.playerAwareness = 1;
                if (this.playerIdentityBroadcasting())
                    ship.playerIdentified = true;
                ship.pursuitHoldFire = false;
                ship.pursuitUntil = 0;
            }
            // Firing on a demanding pirate ends the standoff one way or
            // another: a scared group breaks off, the rest commit to the fight.
            const brokeOff = ship.mug ? this.tryScareOffMug(ship) : false;
            if (!brokeOff) {
                this.endMugStandoff(ship);
                // Hull damage opens the surrender gate: instead of just running,
                // the pilot picks a surrender action (run, dump cargo or pay and
                // run, or power down). The gate is open from the first hull hit —
                // every hull hit rolls a personality-driven chance that climbs as
                // the hull degrades, so a timid pilot may give up at the first
                // scratch while an aggressive one fights on. fleeMul drives both
                // the starting odds and how fast they rise; a wary pilot who
                // escaped before gives up even sooner.
                const hullRatio = ship.maxHull > 0 ? ship.hull / ship.maxHull : 1;
                const stubborn = pilotMod(ship, 1, 'fleeMul');
                const chance = (ship.crippled ? .6 : 0) + (ship.gunsDamaged ? .3 : 0) + (0.04 + (1 - hullRatio) * 0.32) * stubborn * (ship.waryOfPlayer ? WARY_FLEE_MULTIPLIER : 1);
                if (hullDamaged && !this.arena && !ship.noSurrender && !ship.fleeing && !ship.surrendered && ship.aiRng() < chance) {
                    this.surrenderShip(ship,ship.crippled ? {action:'down'} : undefined);
                    // The attacker gave up: the mark it was shooting at was just
                    // saved — thank the pilot if the victim actually took hits.
                    this.tryRescueGratitude(ship);
                }
                // Timid pilots call for help when the player lands a hit: a seeded
                // chance with its own cooldown, routed through the comms bar like
                // the rest of the chatter. At close range any hit is worth
                // crying about; out past DISTRESS_CLOSE_RANGE a hit has to actually
                // bite hull (the ship closed in, shields are down, the fight is
                // real) before it earns a MAYDAY — long-range potshots that only
                // graze shields stay quiet.
                const dx = ship.position[0] - this.save.player.position[0];
                const dy = ship.position[1] - this.save.player.position[1];
                const dz = ship.position[2] - this.save.player.position[2];
                const closeRange = dx * dx + dy * dy + dz * dz <= DISTRESS_CLOSE_RANGE * DISTRESS_CLOSE_RANGE;
                if (this.chatterOpen() && ship.pilot?.temperament === 'timid' && (hullDamaged || closeRange) && this.save.world.time >= (ship.nextDistressAt ?? 0) && ship.aiRng() < 0.3) {
                    const distressPool = PILOT_LINES.timid.distress;
                    if (distressPool?.length) {
                        ship.nextDistressAt = this.save.world.time + 6 + ship.aiRng() * 8;
                        const line = distressPool[Math.floor(ship.aiRng() * distressPool.length)];
                        this.sayPilotLine(ship, line, { tier: 'ambient' });
                    }
                }
            }
        }
        // Accidental fire doesn't end a career: player hits on a non-hostile
        // ship accumulate (playerDamageTaken), and only crossing a real damage
        // threshold counts as a deliberate unauthorized attack — one stray
        // bolt earns a throttled warning, sustained fire escalates to the
        // hostile tag, rep loss, and a patrol alert. A surrendered ship never
        // re-enters the fight (finishing it still pays the bounty via the
        // faction check in destroyShip), and a recognizing pilot defending
        // itself is self-defense, so neither is penalized here.
        // A ship that just stood down after a mug (complied or scared off) is
        // not a fresh civilian target: the hit that resolved the standoff is
        // self-defense, not an unauthorized attack — the tally was reset on
        // stand-down. But the break-off buys no immunity: keep firing and the
        // standing-down ship re-engages exactly like any other non-hostile
        // (warning first, then hostile once the damage threshold is crossed).
        if (attackerId === 'player' && !ship.hostile && !ship.surrendered && !ship.captured && !ship.recognizesPlayer) {
            ship.playerDamageTaken = (ship.playerDamageTaken ?? 0) + Math.max(0, amount);
            const threshold = Math.max(25, (ship.maxShield + ship.maxHull) * 0.15);
            if (ship.playerDamageTaken < threshold) {
                if (this.save.world.time >= (ship.fireWarningAt ?? 0)) {
                    ship.fireWarningAt = this.save.world.time + 6;
                    this.ui.pushEvent(t('Watch your fire — {vessel} hit!', { vessel: t(ship.role === 'patrol' ? 'patrol vessel' : 'civilian vessel') }), 'warning', 3600, t('WATCH YOUR FIRE'));
                }
            }
            else {
                const identified = this.crimeIdentified(ship, ship.position);
                ship.hostile = true;
                ship.targetId = 'player';
                ship.playerAwareness = 1;
                ship.playerCrimeIdentified = identified;
                ship.crimeVictim = true;
                if (identified) {
                    this.save.player.reputation[ship.faction] = clamp(this.save.player.reputation[ship.faction] - (ship.role === 'patrol' ? 16 : 9), -100, 100);
                    this.ui.pushEvent(t('Unauthorized attack identified: {faction} reputation damaged.', { faction: t(FACTION_LABEL(ship.faction)) }), 'danger', 4500, t('STANDING LOST'));
                }
                else {
                    this.raiseLocalSecurityAlert(120);
                    this.ui.pushEvent(t('Unidentified attack reported. No identity trace; local patrols alerted.'), 'warning', 4600, t('PATROL ALERT'));
                }
                this.alertPatrols(ship.position);
            }
        }
        if (ship.hull <= 0)
            this.destroyShip(ship, attackerId, position);
        else if (ship.capitalSpawnKey)
            this.checkpointCorvette(ship);
    }
    // A beaten pilot gives up rather than fighting on. Every outcome ends the
    // fight: the ship stops counting as hostile (hyperdrive/landing unlock)
    // and turns orange on the HUD, with a fitting line per action. The action
    // follows the temperament weights, and cargo/credit dumps spawn pickups.
    surrenderShip(ship, options = {}) {
        if(this.arena || ship.rival)return;
        if (this.lostTargetId === ship.id) this.lostTargetId = undefined;
        cancelScheduledSailing(this,ship);
        ship.surrendered = true;
        ship.hostile = false;
        ship.fleeing = false;
        ship.targetId = undefined;
        this.resolveHyperdriveIntercept(ship);
        const weights = SURRENDER_WEIGHTS[ship.pilot?.temperament] ?? SURRENDER_WEIGHTS.steady;
        const entries = Object.entries(weights);
        const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
        let roll = ship.aiRng() * total;
        let action = options.action ?? entries[0][0];
        if (!options.action) {
            for (const [candidate, weight] of entries) {
                roll -= weight;
                if (roll < 0) {
                    action = candidate;
                    break;
                }
            }
        }
        if (action === 'eject' || action === 'downEject')
            this.ejectCargo(ship);
        if (action === 'pay' || action === 'downPay')
            this.transferCredits(ship);
        if (action.startsWith('down'))
            ship.poweredDown = true;
        else
            ship.fleeing = true;
        // The pilot remembers the encounter: record the callsign and whether
        // they were captured in place (powered down) or got away (fled), so a
        // later spawn of the same name defers or comes back wary (see spawnShip
        // recognition).
        const surrenderedTo = this.save.world.surrenderedTo ?? (this.save.world.surrenderedTo = {});
        surrenderedTo[ship.recognitionName ?? ship.name] = action.startsWith('down') ? 'captured' : 'fled';
        if(ship.fleeing && ship.playerHullDamage>=ship.maxHull*.5 && rememberPilot(this,ship,'fled'))return;
        const pool = PILOT_LINES[ship.pilot?.temperament]?.surrender?.[action];
        if (pool?.length && this.chatterOpen()) {
            const line = pool[voicedIndex(this.voice,ship,pool,Math.floor(ship.aiRng()*pool.length))];
            this.sayPilotLine(ship, line);
        }
    }
    // Jettison the hold: a couple of salvage-grade pickups as the pilot runs.
    // A freighter with a real hold (ship.cargo — see rollNpcCargo) dumps what
    // it was actually carrying; the role pool remains the fallback for ships
    // without one, so the loot always reads like the ship's work.
    ejectCargo(ship) {
        if(this.arena||ship.captured)return;
        const rng = seededRandom(`${this.save.world.seed}:surrender-eject:${ship.id}`);
        const cargo = ship.cargo;
        if (cargo && Object.keys(cargo).some((id) => cargo[id] > 0)) {
            const entries = Object.entries(cargo).filter(([, qty]) => qty > 0);
            const drops = Math.min(entries.length, 1 + Math.floor(rng() * Math.min(2, entries.length)));
            for (let index = 0; index < drops; index += 1) {
                const [commodity, qty] = entries[Math.floor(rng() * entries.length)];
                const take=Math.min(ship.cargo[commodity]??0,Math.max(1,Math.round(qty/2)));if(take){this.spawnPickup(commodity,ship.position,'combat',take);ship.cargo[commodity]-=take;}
            }
            if (ship.role === 'miner' && rng() < MINER_GOLD_DROP_CHANCE)
                this.spawnPickup('gold', ship.position, 'combat');
            return;
        }
        const pool = SURRENDER_EJECT_POOLS[ship.role] ?? ['electronics', 'scrap'];
        const drops = 1 + Math.floor(rng() * 2);
        for (let index = 0; index < drops; index += 1)
            this.spawnPickup(pool[Math.floor(rng() * pool.length)], ship.position, 'combat');
        if (ship.role === 'miner' && rng() < MINER_GOLD_DROP_CHANCE)
            this.spawnPickup('gold', ship.position, 'combat');
    }
    // Hand over the wallet: a credit pickup worth a slice of the bounty value.
    transferCredits(ship) {
        const amount = ship.bountyValue > 0 ? Math.round(ship.bountyValue * 0.6) : 60;
        this.spawnPickup('credits', ship.position, 'combat', amount);
    }
    // The live standoff, or undefined when no pirate is holding fire on the
    // player: the demand plus the seconds left on the window.
    activeMug() {
        const mugger = this.ships.find((ship) => ship.mug && ship.holdFire);
        if (!mugger)
            return undefined;
        return {
            demand: mugger.mug.demand,
            secondsLeft: Math.max(0, Math.ceil((mugger.demandUntil ?? 0) - this.save.world.time)),
        };
    }
    // The demand an active standoff is making, or undefined when no pirate is
    // holding fire on the player. The ship menu and keyboard use this to show
    // the compliance affordance (jettison this cargo, or pay the toll).
    activeMugDemand() {
        return this.activeMug()?.demand;
    }
    // How the demand reads to the pilot: "2 × ELECTRONICS" or "1.200 cr". The
    // compact scan token stays, but it goes through the catalog so the German
    // build reads "2 × ELEKTRONIK".
    mugDemandLabel(demand) {
        if (!demand)
            return '';
        return demand.kind === 'cargo'
            ? `${demand.quantity} × ${t(SCAN_COMMODITY_LABELS[demand.commodity] ?? COMMODITIES[demand.commodity].name.toUpperCase())}`
            : formatCredits(demand.amount);
    }
    // The standoff as the own-ship menu presents it: the demand, who is making
    // it, how many guns are on the pilot, and the seconds left. The menu calls
    // this once when it opens, so the group scan stays off the per-frame HUD
    // path (activeMug is read every frame for the monitor strip).
    standoffBriefing() {
        const mugger = this.ships.find((ship) => ship.mug && ship.holdFire);
        if (!mugger)
            return undefined;
        return {
            demand: mugger.mug.demand,
            label: this.mugDemandLabel(mugger.mug.demand),
            secondsLeft: Math.max(0, Math.ceil((mugger.demandUntil ?? 0) - this.save.world.time)),
            leadName: mugger.name,
            groupSize: this.ships.filter((ship) => ship.mug === mugger.mug).length,
        };
    }
    activeMugCargoCommodity() {
        const demand = this.activeMugDemand();
        return demand?.kind === 'cargo' ? demand.commodity : undefined;
    }
    // The cut a mugger wants, by temperament: aggressive pilots demand the
    // hold's cream, timid ones settle for a light toll.
    mugShare(temperament) {
        return MUG_TEMPERAMENT_SHARE[temperament] ?? MUG_CARGO_SHARE;
    }
    // What a mugger demands: the most valuable line in the hold (a temperament
    // share of it), or — with an empty hold — a toll priced off the hull and its
    // outfit rather than the pilot's wallet. A well-appointed ship draws a toll
    // even when the pilot is flying broke. Undefined when there is nothing worth
    // taking — the pirates break off instead of fighting a bare, empty ship.
    mugDemand(share = MUG_CARGO_SHARE) {
        const cargo = this.save.player.cargo ?? {};
        let best;
        for (const [id, qty] of Object.entries(cargo)) {
            if (qty <= 0)
                continue;
            const value = (COMMODITIES[id]?.basePrice ?? 0) * qty;
            if (!best || value > best.value)
                best = { commodity: id, qty, value };
        }
        if (best) {
            const quantity = Math.max(1, Math.ceil(best.qty * share));
            return { kind: 'cargo', commodity: best.commodity, quantity };
        }
        // No cargo: price the ship and its installed modules. Player credits
        // are deliberately ignored — the mugger wants what the hull is worth,
        // not what happens to be in the pilot's account.
        const assets = this.shipAssetValue();
        if (assets > 0)
            return { kind: 'credits', amount: clamp(Math.round(assets * MUG_TOLL_SHARE), MUG_TOLL_MIN, MUG_TOLL_MAX) };
        return undefined;
    }
    // The market value of the hull plus every module bolted to it — the only
    // wealth a mugger can actually see from outside.
    shipAssetValue() {
        const ship = SHIPS[this.save.player.shipId];
        let value = ship?.price ?? 0;
        const loadout = this.save.player.outfitting?.loadouts?.[this.save.player.shipId];
        if (loadout) {
            for (const key of ['guns', 'launchers', 'drive', 'defense', 'utility'])
                for (const id of loadout[key] ?? [])
                    value += OUTFIT_ITEMS[canonicalOutfitId(id)]?.price ?? 0;
        }
        else {
            for (const id of (this.save.player.equipment ?? []))
                value += EQUIPMENT[id]?.price ?? 0;
        }
        return value;
    }
    // Claim-jumpers demand the salvage the pilot has already pulled from the
    // wreck — never what is still aboard. Nothing extracted yet means there is
    // nothing to shake down, so the ambush falls back to a plain attack.
    salvageMugDemand(node, lead) {
        const share = this.mugShare(lead.pilot?.temperament);
        const held = this.save.player.cargo[node.salvage] ?? 0;
        if (held <= 0)
            return undefined;
        return { kind: 'cargo', commodity: node.salvage, quantity: Math.max(1, Math.ceil(held * share)) };
    }
    // Stage hunters on a fixed intelligence point. They know where a report or
    // drive flare was seen, not the player's continuously updated position.
    // Scripted close ambushes can opt into a firm initial track; ordinary
    // ambient hunters must build one through the sensor model.
    addRaidCorvette(lead,escorts,region,rng){
        if(!lead||lead.variant==='rookery'||this.arena||!raidCorvette(region,rng))return;
        const position=this.tmpD.set(80,15,65).applyQuaternion(this.tmpQ.fromArray(lead.rotation)).add(this.tmpE.fromArray(lead.position));
        // One raid corvette in three is the missile barge (CORVETTE_TRAFFIC.bargeShare).
        const variant=rng()>=1-CORVETTE_TRAFFIC.bargeShare?'barge':'ironjaw';
        const clearance=SHIP_COLLIDERS[variant].contactRadius*npcShipScaleForVariant(variant);
        const point=this.visibleSpawnPosition(position,{clearance,required:true});
        if(!point)return;
        const corvette=this.spawnCorvette(variant,point.toArray(),true);
        if (!corvette) return;
        corvette.convoyLeader=lead;corvette.formationSlot=1;corvette.formationPoint=[0,0,0];escorts.push(corvette);
        return corvette;
    }
    stageHunterGroup(lead, escorts = [], { forceTrack = false, demand, mugOptions } = {}) {
        if (!lead)
            return;
        const intel = [...this.save.player.position];
        const group = [lead, ...escorts].filter(Boolean);
        for (const ship of group) {
            // The encounter already chose its opening for this entire group.
            // Only a staged demand below may hail when the player is in range.
            ship.mugCapable = false;
            ship.targetId = 'player';
            ship.playerIntelPosition = intel;
            if (ship.task?.kind === 'hunt') {
                ship.task.anchor = intel;
                ship.destination = intel;
            }
            if (forceTrack) {
                ship.playerAwareness = 1;
                ship.playerSensorAwareness = Math.max(ship.playerSensorAwareness ?? 0, SENSOR_TRACK_THRESHOLD);
                ship.lastResolvedPlayer = [...intel];
                if (this.playerIdentityBroadcasting())
                    ship.playerIdentified = true;
            }
        }
        if (demand !== undefined || mugOptions !== undefined) {
            lead.pendingMug = { escortIds: escorts.map((entry) => entry.id), demand, options: mugOptions ?? {} };
            lead.pendingMugLeaderId = lead.id;
            for (const escort of escorts)
                escort.pendingMugLeaderId = lead.id;
            for (const ship of group) {
                ship.holdFire = true;
                ship.demandUntil = Infinity;
            }
        }
    }
    activatePendingMug(lead) {
        const pending = lead.pendingMug;
        if (!pending)
            return false;
        const escorts = pending.escortIds
            .map((id) => this.ships.find((entry) => entry.id === id && entry.hull > 0))
            .filter(Boolean);
        for (const ship of [lead, ...escorts]) {
            ship.pendingMug = undefined;
            ship.pendingMugLeaderId = undefined;
            ship.holdFire = false;
            ship.demandUntil = 0;
        }
        if (pending.demand)
            this.beginMug(lead, escorts, pending.demand, pending.options);
        else
            this.openMug(lead, escorts, pending.options);
        return true;
    }
    cancelPendingMug(member) {
        const leaderId = member.pendingMug ? member.id : member.pendingMugLeaderId;
        if (!leaderId)
            return false;
        const leader = this.ships.find((entry) => entry.id === leaderId);
        const escortIds = leader?.pendingMug?.escortIds ?? [];
        let cleared = false;
        for (const ship of this.ships) {
            if (ship.id !== leaderId && ship.pendingMugLeaderId !== leaderId && !escortIds.includes(ship.id))
                continue;
            ship.pendingMug = undefined;
            ship.pendingMugLeaderId = undefined;
            ship.holdFire = false;
            ship.demandUntil = 0;
            cleared = true;
        }
        return cleared;
    }
    // Open a standoff: the lead hails a demand and the whole group holds fire
    // for the window. `demand` may be forced (gold-heat) or built from the hold.
    beginMug(lead, escorts, demand, options = {}) {
        const seconds = options.seconds ?? MUG_STANDOFF_SECONDS;
        const lines = options.lines ?? MUG_DEMAND_LINES;
        const rng = seededRandom(`${this.save.world.seed}:mug:${lead.id}:${Math.floor(this.save.world.time)}`);
        const mug = { demand };
        for (const ship of [lead, ...escorts]) {
            ship.mug = mug;
            ship.holdFire = true;
            ship.demandUntil = this.save.world.time + seconds;
        }
        const label = demand.kind === 'cargo'
            ? `${demand.quantity} ${t(COMMODITIES[demand.commodity].name)}`
            : formatCredits(demand.amount);
        const line = lines[Math.floor(rng() * lines.length)]
            .replace(/\{demand\}/g, label)
            .replace(/\{seconds\}/g, String(seconds));
        this.sayPilotLine(lead, line);
        if (options.sensor)
            this.ui.pushSensor(options.sensor, 'danger', 5200, t('PIRATE HAIL'));
        if (options.event)
            this.ui.pushEvent(options.event, 'warning', 6000, t('PIRATE DEMAND'));
    }
    // Ambient intercepts default to mugging: demand whatever the hold will
    // bear, or break off when the pilot is flying empty and broke. `options`
    // lets a caller restyle the standoff (e.g. the "seen working" opportunist
    // voice) without duplicating the machinery.
    openMug(lead, escorts, options = {}) {
        const demand = this.mugDemand(this.mugShare(lead.pilot?.temperament));
        if (!demand) {
            for (const ship of [lead, ...escorts]) {
                ship.standingDown = true;
                ship.hostile = false;
                ship.targetId = undefined;
                this.resolveHyperdriveIntercept(ship);
            }
            const rng = seededRandom(`${this.save.world.seed}:mug-empty:${lead.id}:${Math.floor(this.save.world.time)}`);
            const emptyLines = options.emptyLines ?? MUG_EMPTY_LINES;
            this.sayPilotLine(lead, emptyLines[Math.floor(rng() * emptyLines.length)]);
            this.ui.pushSensor(options.emptySensor ?? t('Pirates closing — then breaking off: nothing worth the risk.'), 'info', 4800, t('PIRATES LEAVING'));
            return;
        }
        this.beginMug(lead, escorts, demand, {
            lines: options.lines,
            sensor: options.sensor ?? t('Pirates inbound — they are hailing you.'),
            event: t('Standoff: comply before they fire.'),
        });
    }
    // Compliance: the group takes its cut and leaves the field.
    standDownMug(mugShip) {
        const mug = mugShip.mug;
        for (const ship of this.ships) {
            if (!ship.mug || ship.mug !== mug)
                continue;
            ship.mug = undefined;
            ship.holdFire = false;
            ship.standingDown = true;
            ship.hostile = false;
            ship.targetId = undefined;
            ship.playerDamageTaken = 0;
            // A peaceful stand-down resolves a hyperdrive intercept too, so the
            // post-intercept calm window still triggers after a paid-off mug.
            this.resolveHyperdriveIntercept(ship);
        }
    }
    // A show of force: when the player lands a hit on a demanding pirate, the
    // group may lose its nerve and break off instead of committing to the
    // fight. Timid leads scare easily; aggressive ones rarely flinch.
    tryScareOffMug(ship) {
        const mug = ship.mug;
        if (!mug)
            return false;
        const group = this.ships.filter((entry) => entry.mug === mug);
        const lead = group[0] ?? ship;
        const chance = MUG_SCARE_OFF[lead.pilot?.temperament] ?? 0.15;
        if (ship.aiRng() >= chance)
            return false;
        this.standDownMug(lead);
        const line = MUG_SCARE_LINES[Math.floor(ship.aiRng() * MUG_SCARE_LINES.length)];
        // The whole crew folds together, so the comms bar names every ship
        // that is breaking off — not just the lead.
        this.sayGroupLine(group, line);
        return true;
    }
    // The window closed (or the pilot shot first): the whole group commits.
    endMugStandoff(ship) {
        const mug = ship.mug;
        if (!mug) {
            ship.holdFire = false;
            return;
        }
        for (const entry of this.ships) {
            if (entry.mug === mug) {
                entry.mug = undefined;
                entry.holdFire = false;
            }
        }
    }
    // Pay off a credit toll during a standoff: cheaper than a hull repair.
    payOffMug() {
        const mugger = this.ships.find((ship) => ship.mug && ship.holdFire && ship.mug.demand?.kind === 'credits');
        if (!mugger)
            return false;
        const amount = mugger.mug.demand.amount;
        if ((this.save.player.credits ?? 0) < amount)
            return false;
        this.save.player.credits -= amount;
        recordSortieCredit(this.save, -amount, 'fees');
        this.standDownMug(mugger);
        this.ui.pushEvent(t('Toll paid ({credits}). Pirates break off.', { credits: formatCredits(amount) }), 'info', 5200, t('Toll paid'));
        this.audio.play('purchase', 0.8);
        return true;
    }
    // The same persistent container is used for equipment and loose cargo.
    makeJettisonCrate(id, contents) {
        const player=this.save.player, rotation=new THREE.Quaternion().fromArray(player.rotation);
        const position=new THREE.Vector3(0,0,-18).applyQuaternion(rotation).add(new THREE.Vector3(...player.position)).toArray();
        const velocity=new THREE.Vector3(0,0,-4).applyQuaternion(rotation).toArray();
        const crate={id,name:t('EJECTED CARGO'),collectAfter:this.save.world.time+8,ownerMustLeave:true,position,velocity,driftActive:true,radius:3,systemId:player.systemId,instanceId:this.activeInstanceId,scanned:true,contents};
        this.save.world.combatWrecks??={};this.save.world.combatWrecks[id]=crate;
        const node=combatWreckNode(crate);this.wreckNodes.push(node);this.renderer.addCombatLootNode?.(node);
        return crate;
    }
    jettisonCargo(commodityId = 'gold', quantity) {
        if (this.arena || this.save.player.dockedAt || !Object.hasOwn(COMMODITIES,commodityId)) return false;
        const tutorial = this.tutorialSummary();
        if (commodityId === 'food' && tutorial?.active && ['meet-family','buy-supplies','launch-helix','plot-vesper','flight-checks','fly-vesper','sell-supplies'].includes(tutorial.stepId)) {
            this.ui.showToast(t('Keep the delivery cargo aboard until you sell it at Vesper.'), 'info', 4200, t('KEEP CARGO'));
            return false;
        }
        const owned = this.save.player.cargo[commodityId] ?? 0;
        if (owned <= 0)
            return false;
        const mugger = this.ships.find((ship) => ship.mug && ship.holdFire && ship.mug.demand?.kind === 'cargo' && ship.mug.demand.commodity === commodityId);
        const take = quantity === undefined ? Math.min(Math.floor(owned),mugger?.mug.demand.quantity??Infinity) : Number(quantity);
        if (!Number.isSafeInteger(take) || take<1 || take>owned || take>100000) return false;
        const serial=this.save.world.lootShipCounter=(this.save.world.lootShipCounter??0)+1;
        const id=`wreck-jettison-${serial}`;
        this.makeJettisonCrate(id,[{id:`${id}-cargo`,kind:'cargo',commodity:commodityId,quantity:take}]);
        this.save.player.cargo[commodityId] = owned-take;
        if(mugger){
            mugger.mug.demand.quantity=Math.max(0,mugger.mug.demand.quantity-take);
            if(mugger.mug.demand.quantity===0){this.standDownMug(mugger);this.ui.pushEvent(t('Cargo jettisoned — pirates break off.'),'info',5200, t('PIRATES LEAVING'));}
        }
        this.ui.pushEvent(t('{commodity} jettisoned ({units} units).', { commodity: t(COMMODITIES[commodityId].name), units: take }), 'info', 5200, t('CARGO JETTISONED'));
        this.audio.play('ui', 0.6);
        this.persistSave();
        return true;
    }
    // A surrendered pilot is captured, not exploded: claiming the ship pays the
    // defense bounty, completes any active warrant into the registry, and counts
    // the capture — the surrender already ended the fight, so no explosion and
    // no civilian-loss penalty. The hull stays alive and drifts as a quiet scene
    // object after the transfer.
    // Bounties and mission targets are claimable in career flight.
    claimSurrendered(ship) {
        if (!this.hasCaptureClaim(ship))
            return false;
        this.audio?.play?.('kill', .8);
        const lootWreck=this.addCareerWreck(ship,true);
        ship.cargo={};
        if (this.lostTargetId === ship.id) this.lostTargetId = undefined;
        ship.claimed = true;
        ship.captured = true;
        this.checkpointCorvette(ship);
        ship.hostile = false;
        ship.fleeing = false;
        ship.poweredDown = false;
        ship.targetId = undefined;
        ship.burning = false;
        ship.destination = undefined;
        // A powered-down surrender may have nearly zero momentum. Give the
        // recovered hull a small, forward drift so it visibly remains in space.
        if (Math.hypot(ship.velocity[0], ship.velocity[1], ship.velocity[2]) < 0.75) {
            const drift = FORWARD.clone().applyQuaternion(quat(ship.rotation)).multiplyScalar(2.4);
            ship.velocity = tuple(drift);
        }
        this.save.player.stats.kills += 1;
        if (ship.bountyValue > 0) {
            const payment = Math.round(ship.bountyValue * CAPTURE_BOUNTY_MULTIPLIER);
            this.save.player.credits += payment;
            recordSortieCredit(this.save, payment, 'bounties');
            this.save.player.reputation.concord = clamp(this.save.player.reputation.concord + 1, -100, 100);
            this.ui.pushEvent(t('Pilot captured alive. You collected a bounty of {credits} (+20%).', { credits: formatCredits(payment) }), 'success', 4200, t('BOUNTY PAID'));
        }
        if (ship.missionId) {
            const result = completeBountyMission(this.save, ship.missionId);
            if (result.ok)
                this.ui.pushEvent(result.message, 'success', 6500, t('WARRANT CLEARED'));
        }
        const surrenderedTo = this.save.world.surrenderedTo ?? (this.save.world.surrenderedTo = {});
        surrenderedTo[ship.recognitionName ?? ship.name] = 'captured';
        if (this.save.player.currentTargetId === ship.id)
            this.clearTarget();
        this.setMonitorStatus(t('CAPTURED'),2200,'reward');
        if (ship.tutorialEncounter === 'mining')
            this.handleTutorialEvent('ship-defeated', {shipId:ship.id,tutorialEnemy:true,tutorialEncounter:'mining',tutorialIndex:ship.tutorialIndex,attackerId:'player',wreckId:lootWreck?.id});
        return true;
    }
    // A civilian the player just saved thanks the pilot: a comms line and a
    // small credit tip. Fires when the player destroys (or drives off) a
    // hostile that was actively hitting that civilian — the victim has to
    // have taken a hit from that attacker within the gratitude window, so a
    // kill on a pirate that merely brushed past a trader stays silent.
    tryRescueGratitude(attacker) {
        const victim = this.ships.find((entry) => entry.attackerId === attacker.id && entry.hull > 0 && this.save.world.time - (entry.lastAttackerHitAt ?? -Infinity) < RESCUE_GRATITUDE_WINDOW);
        if (!victim)
            return;
        victim.attackerId = undefined;
        victim.lastAttackerHitAt = undefined;
        if (RESCUE_GRATITUDE_LINES.length && this.chatterOpen())
            this.sayPilotLine(victim, RESCUE_GRATITUDE_LINES[Math.floor(victim.aiRng() * RESCUE_GRATITUDE_LINES.length)], { tier: 'tactical' });
        const tip = Math.round(RESCUE_TIP_BASE + victim.aiRng() * RESCUE_TIP_RANGE);
        this.save.player.credits = (this.save.player.credits ?? 0) + tip;
        recordSortieCredit(this.save, tip, 'rescues');
        this.ui.pushEvent(t('{name} sends their thanks — {credits} tip wired.', { name: victim.name, credits: formatCredits(tip) }), 'success', 4200, t('Rescue rewarded'));
        this.audio.play('purchase');
    }
    // `position` defaults to the dying ship's own coordinates: mortar splash and
    // burn ticks call damageShip without a hit position, so a killing blow used
    // to hand `undefined` to spawnPickup's vec() — a TypeError inside the frame
    // guard that silently ate the combat drop and aborted the sim step.
    destroyShip(ship, attackerId, position = ship.position) {
        if (ship.tutorialEncounter === 'mining' && ship.surrendered && !ship.captured && attackerId === 'player') {
            const quest=getTutorialQuest(this.save);
            if (quest && ['raider-standoff','defeat-raider'].includes(quest.stepId)) quest.flags.firstRaiderKilledAfterSurrender=true;
        }
        this.cancelPendingMug(ship);
        cancelScheduledSailing(this,ship);
        ship.hull = 0;
        if(!this.arena && ship.rival)endRival(this,ship,attackerId);
        if(ship.launchOwner)carrierFighterDestroyed(this,ship);
        if(ship.variant==='caravan'&&ship.droneFleet){
            for(const unit of Object.values(ship.droneFleet.unitsById))
                if(unit.hull>0&&unit.state!=='stowed'&&unit.position)orphanNpcDrone(this,ship,unit);
        }
        this.checkpointCorvette(ship);
        this.onExplorationActorDefeated(ship);
        this.onDistressActorDefeated(ship);
        if (attackerId && attackerId !== 'player' && attackerId !== 'environment') {
            const killer = this.ships.find(other => other.id === attackerId && other.hull > 0);
            if (killer) this.tacticalBark(killer, 'kill');
        }
        this.resolveHyperdriveIntercept(ship);
        const explosionScale = (CAPITAL_SHIP_STATS[ship.capitalClass]?.explosionScale ?? (ship.role === 'trader' ? 1.5 : 1)) * npcShipScaleForVariant(npcFlightVariant(ship));
        // Big ships burn slower (user: capital deaths read too sudden). Arena
        // holds the field until the blast has played out (capitalBlastUntil).
        const blastPace = ship.capitalClass ? (ship.capitalClass === 'corvette' ? .5 : ship.capitalClass === 'frigate' ? .75 : 1) : 0;
        if (ship.capitalClass) this.capitalBlastUntil = Math.max(this.capitalBlastUntil ?? 0, this.save.world.time + (ship.capitalClass === 'corvette' ? CAPITAL_BLAST_HOLD.corvette : CAPITAL_BLAST_HOLD.large));
        const explosion = this.renderer.spawnExplosion(ship.position, ship.hostile, explosionScale, ship.velocity, {capital: blastPace});
        const variant=npcFlightVariant(ship);
        const sections=spawnCover(this,ship,variant,npcShipScaleForVariant(variant));
        const wreckAnchor = this.renderer.spawnShipWreck?.(ship,variant,explosionScale,sections);
        if (explosion && wreckAnchor)
            explosion.followObject = wreckAnchor;
        const blastDirection = (this.audioDirection ??= new THREE.Vector3()).fromArray(ship.position);
        blastDirection.x -= this.save.player.position[0];blastDirection.y -= this.save.player.position[1];blastDirection.z -= this.save.player.position[2];
        const blastDistance = blastDirection.length();
        this.kickCamera(Math.max(0,1-blastDistance/(240*explosionScale))*.8);
        blastDirection.applyQuaternion((this.audioDirectionQ ??= new THREE.Quaternion()).fromArray(this.save.player.rotation).invert());
        this.audio.playAtDirection(ship.capitalClass ? 'capitalExplosion' : 'explosion', 1.1, blastDistance, blastDirection.x, blastDirection.z);
        if (ship.hostile && attackerId === 'player') {
            // Just fought off a threat: calm the lanes for a while.
            this.lastCombatAt = this.save.world.time;
            // The mark that hostile was hitting is safe now — acknowledge the save.
            this.tryRescueGratitude(ship);
        }
        if (attackerId === 'player') {
            if (!ship.captured) {
                this.save.player.stats.kills += 1;
                this.audio?.play?.('kill',.8);
                this.setMonitorStatus(t('TARGET DESTROYED'),2200,'reward');
            }
            // The capture already paid the bounty (see claimSurrendered); a
            // hull destroyed after the fact is scrap, not a second paycheck.
            if (!ship.captured && (ship.authorizedTarget || (ship.faction === 'pirates' && !ship.crimeVictim))) {
                const payment = ship.bountyValue;
                if(payment>0)this.setMonitorStatus(t('KILL · {credits}',{credits:formatCredits(payment)}),2200,'reward');
                this.save.player.credits += payment;
                recordSortieCredit(this.save, payment, 'bounties');
                this.save.player.reputation.concord = clamp(this.save.player.reputation.concord + 1, -100, 100);
                if (payment > 0)
                    this.ui.pushEvent(t('Hostile destroyed. You collected a bounty of {credits}.', { credits: formatCredits(payment) }), 'success', 4200, t('BOUNTY PAID'));
            }
            else if (!ship.captured && !ship.arenaFriendlyObjective) {
                const identified = ship.playerCrimeIdentified || this.crimeIdentified(ship, position);
                if (identified) {
                    this.save.player.reputation[ship.faction] = clamp(this.save.player.reputation[ship.faction] - 18, -100, 100);
                    this.ui.pushEvent(t('Civilian loss identified. {faction} standing severely reduced.', { faction: t(FACTION_LABEL(ship.faction)) }), 'danger', 5200, t('CIVILIAN LOST'));
                }
                else {
                    this.raiseLocalSecurityAlert(150);
                    this.ui.pushEvent(t('Unidentified vessel destroyed. Local security alert raised; no identity trace.'), 'warning', 5200, t('SECURITY ALERT'));
                }
            }
            if (ship.missionId && !ship.captured) {
                const result = completeBountyMission(this.save, ship.missionId);
                if (result.ok)
                    this.ui.pushEvent(result.message, 'success', 6500, t('WARRANT CLEARED'));
            }
        }
        // A captured hull already paid out on claim — destroying the wreck is
        // scrap, not a second windfall, so no drop rolls fire for it.
        const lootWreck=!ship.captured?this.addCareerWreck(ship):undefined;
        this.handleTutorialEvent('ship-defeated', {
            shipId: ship.id,
            tutorialEnemy: ship.tutorialEnemy === true,
            tutorialEncounter: ship.tutorialEncounter, tutorialIndex: ship.tutorialIndex,
            attackerId, wreckId: lootWreck?.id,
        });
        if (this.lostTargetId === ship.id) this.lostTargetId = undefined;
        if (this.save.player.currentTargetId === ship.id)
            this.save.player.currentTargetId = undefined;
    }
    kickCamera(strength) {
        if (!(strength>0) || this.save.settings.reducedDamageEffects) return;
        const now=this.save.world.time, old=Math.max(0,1-(now-(this.shakeAt??-1))/.24);
        this.shakeStrength=Math.min(1,Math.max(strength,(this.shakeStrength??0)*old*old));
        this.shakeAt=now;
    }
    damagePlayer(amount, source, feedback = true, weapon = {}, position, origin, attackerId) {
        if (this.deathTimer > 0 || amount <= 0)
            return;
        const shieldBeforeHit = this.save.player.shield;
        const combatWeapon = source==='weapons fire'||source==='beam fire'||source==='missile strike'||source==='blast damage';
        const incomingAmount = amount * (this.save.settings.easyMode ? .5 : 1);
        const applied = weaponDamage(this.save.player.shield, incomingAmount, weapon);
        this.kickCamera((applied.shield+applied.hull-6)/34);
        if (combatWeapon) registerCombatShieldHit(this.save.player);
        this.save.player.shield -= applied.shield;
        if (applied.shield > 0 && this.save.player.shield > 0)
            this.renderer.flashShield?.(this.save.player, this.playerHullExtents(), .25, true, position, origin);

        const remaining = applied.hull;
        if (disruptWeapons(this.save.player, weapon, this.save.world.time, shieldBeforeHit))
            this.setOwnMonitorStatus(t('WEAPONS DISRUPTED'), 1000, t('GUNS DISRUPTED'));
        if (remaining > 0) {
            this.save.player.hull -= remaining;
            this.cockpitHullHit(remaining, position, origin);
            // Fragile-cargo bonuses care about actual structural damage, not a
            // shield hit. Record the failure on the active contract itself so
            // an intermediate repair cannot erase what happened in transit.
            for (const mission of this.save.player.raceReturn?[]:this.save.activeMissions) {
                if (mission.complication?.kind === 'fragile')
                    mission.complication.intact = false;
            }
        }
        this.addPlayerEmission(Math.min(180, 22 + amount * 3.2));
        if(weapon!==WRECK_IMPACT)this.playerShieldDelay = 5.2;
        // Hits remain dangerous during spool-up, but do not cancel the escape drive.
        if (!this.autopilot && this.activeRace?.state!=='running') this.snapToCombatSpeed();
        // Continuous beams still get throttled controller feedback; their phone pulses stay suppressed.
        if (applied.shield + applied.hull > 0) {
            const collapsed=shieldBeforeHit>0 && this.save.player.shield<=0;
            const announceCollapse=collapsed && this.save.world.time >= (this.shieldBreakFeedbackAt ?? -Infinity)+2;
            if(announceCollapse) {
                this.shieldBreakFeedbackAt=this.save.world.time;
                this.setOwnMonitorStatus(t('SHIELDS DOWN'),2000);
            }
            (this.audio?.playCockpit ?? this.audio?.play)?.call(this.audio, announceCollapse ? 'shieldBreak' : remaining > 0 ? 'hit' : 'shield', clamp(amount / 18, .85, 1.4));
            // Overflow damage still has its structural impact beneath the
            // collapse cue; breaking a shield never disguises a hull strike.
            if(announceCollapse && remaining>0)
                (this.audio?.playCockpit ?? this.audio?.play)?.call(this.audio,'hit',clamp(remaining/18,.85,1.4));
        }
        if (applied.shield + applied.hull > 0 && ((!feedback) || amount > 1.5)) {
            this.haptics?.pulse(feedback ? Math.min(160, 45 + amount * 2) : 40, remaining > 0 ? .65 : .3, .5, feedback ? 2 : 1, feedback ? Math.min(90, 18 + amount * 2) : 0);
        }
        if(this.arena?.run)this.save.arenaRun.damage+=applied.shield+applied.hull;
        if (this.save.player.hull <= 0) {
            if (attackerId){
                const killer=this.ships.find(ship=>ship.id===attackerId && ship.hull>0);
                if(!this.arena)rememberPilot(this,killer,'killed-player');
                this.tacticalBark(killer,'kill');
            }
            this.abandonMiningDrones('ship-destroyed');
            this.recallPdcDrones('ship-destroyed');
            this.save.player.hull = 0;
            this.deathTimer = 2.1;
            this.renderer.spawnExplosion(this.save.player.position, false, 1.55);
            this.ui.pushEvent(t('SHIP LOST: {source}. Emergency beacon transmitting.', { source }), 'danger', 6500, t('SHIP LOST'));
            this.audio.play('explosion', 1.6);
            this.audio?.stinger?.('death');
        }
    }
    // The struck side of the canopy cracks and its frame sparks. The source
    // (attacker or impact point) is turned into ship-local axes.
    cockpitHullHit(amount, position, origin) {
        const player = this.save.player, from = origin ?? position;
        const local = this.tmpCockpitHit ??= new THREE.Vector3(), turn = this.tmpCockpitTurn ??= new THREE.Quaternion();
        if (from) local.set((from.x ?? from[0]) - player.position[0], (from.y ?? from[1]) - player.position[1], (from.z ?? from[2]) - player.position[2])
            .applyQuaternion(turn.fromArray(player.rotation).invert());
        else local.set(0, 0, 0);
        this.ui.cockpitHullHit?.(local.x, local.y, local.z, amount / Math.max(1, this.playerStats().hull));
    }
    updateRegeneration(dt) {
        const stats = this.playerStats();
        regenerateCombatResources(this.save.player, stats, dt, this.playerShieldDelay);
    }
    updateDeathDrift(dt) {
        const velocity = vec(this.save.player.velocity).multiplyScalar(Math.exp(-0.6 * dt));
        const position = vec(this.save.player.position).addScaledVector(velocity, dt);
        this.save.player.velocity = tuple(velocity);
        this.save.player.position = tuple(position);
        this.save.player.angularVelocity = [0.3, -0.22, 0.38];
    }
    recoverPlayer() {
        this.recallPdcDrones('ship-destroyed');
        if (this.hasDeployedPdcDrones()) {
            this.deathTimer = SIM_STEP;
            return;
        }
        if(this.arena?.run){this.loseArenaRun();return;}
        if (this.arena) {
            this.restartArena();
            return;
        }
        // A tow ends the current distress encounter, including its map
        // contact, so it cannot occupy the single event slot indefinitely.
        if (this.save.world.distress?.active)
            this.abandonDistress(this.save.world.distress.active, 'lost');
        if (isTutorialGuided(this.save)) {
            const dock = this.save.player.lastDockedAt;
            const location = LOCATIONS[dock] ?? LOCATIONS.helix;
            const stats = this.playerStats();
            this.clearTransientSpace();
            this.initialTrafficSpawned = false;
            this.deathTimer = 0;
            this.save.player.position = [...location.position];
            this.save.player.velocity = [0, 0, 0];
            this.save.player.angularVelocity = [0, 0, 0];
            this.save.player.rotation = [0, 0, 0, 1];
            this.save.player.throttle = 0;
            this.save.player.shield = stats.shield;
            this.save.player.hull = stats.hull;
            this.save.player.energy = stats.energyCapacity;
            fillLauncherMagazines(this.save.player);
            this.save.player.currentTargetId = undefined;
            this.lostTargetId = undefined;
            this.save.player.dockedAt = location.id;
            this.save.player.systemId = location.systemId;
            this.renderer.setSystem?.(location.systemId);
            this.renderer.setCockpitVisible(false);
            this.audio.setStationMode(true);
            this.ui.hideHud();
            recordMarketVisit(this.save.world, location.id);
            refreshMissionOffers(this.save);
            this.restoreTutorialRuntime();
            this.ui.showDock(this.save, location.id);
            this.ui.showToast(t('Rin pulled the Wanderer home. The tutorial objective is ready to retry.'), 'warning', 6500);
            finishSortie(this.save, location.id, 'tutorial-recovery');
            this.persistSave();
            return;
        }
        const cargoBeforeTow = cargoMass(this.save.player);
        const missilesLost = launcherMagazineEntries(this.save.player).reduce((sum, rack) => sum + rack.rounds, 0);
        const loss = Math.min(this.save.player.credits, Math.max(500, Math.floor(this.save.player.credits * 0.15)));
        this.save.player.credits -= loss;
        recordSortieCredit(this.save, -loss, 'losses');
        for (const id of Object.keys(this.save.player.cargo)) {
            this.save.player.cargo[id] = Math.floor((this.save.player.cargo[id] ?? 0) * 0.35);
        }
        for (const mission of [...this.save.activeMissions])
            failMission(this.save, mission);
        this.save.player.sealedCargo = [];
        const dock = this.save.player.lastDockedAt;
        const location = LOCATIONS[dock];
        const stats = this.playerStats();
        this.save.player.position = [...location.position];
        this.save.player.velocity = [0, 0, 0];
        this.save.player.angularVelocity = [0, 0, 0];
        this.save.player.rotation = [0, 0, 0, 1];
        this.save.player.throttle = 0;
        this.save.player.shield = 0;
        this.save.player.hull = stats.hull * 0.35;
        this.save.player.energy = stats.energyCapacity * 0.35;
        clearLauncherMagazines(this.save.player);
        this.clearCombatDebris();
        this.save.player.dockedAt = dock;
        this.lostTargetId = undefined;
        this.save.player.systemId = location.systemId;
        this.renderer.setSystem?.(location.systemId);
        this.renderer.setCockpitVisible(false);
        this.audio.setStationMode(true);
        this.ui.hideHud();
        recordMarketVisit(this.save.world, dock);
        refreshMissionOffers(this.save);
        this.ui.showDock(this.save, dock, { recovery: {
            fee: loss,
            cargoLost: cargoBeforeTow - cargoMass(this.save.player),
            missilesLost,
            hullPercent: Math.round(100 * this.save.player.hull / stats.hull),
        } });
        // The recovery card states the fee: record the line in the journal
        // without repeating it in the notice lane over the card.
        this.ui.pushEvent(t('Emergency tow complete. Recovery fee: {credits}.', { credits: formatCredits(loss) }), 'danger', 6500, t('TOWED'), { notice: false });
        finishSortie(this.save, dock, 'loss');
        this.persistSave();
    }
    updateBountySpawns() {
        if (isTutorialGuided(this.save)||this.activeFrigateEncounterNearby()) return;
        const player = vec(this.save.player.position);
        for (const mission of this.save.activeMissions) {
            if (mission.kind !== 'bounty' || !mission.targetZone || !mission.targetName)
                continue;
            if (this.ships.some((entry) => entry.missionId === mission.id && entry.hull > 0))
                continue;
            const zone = LOCATIONS[mission.targetZone];
            if (!zone || zone.systemId !== this.save.player.systemId)
                continue;
            // Trigger on the dock approach, not the body radius: for planets the
            // radius ring sits INSIDE the auto-dock zone, so a pilot flying in to
            // dock never crossed it and the warrant target never spawned.
            const approachRadius = zone.dockRadius ?? zone.radius;
            const rival=this.save.world.rival;
            const namedWarrant=mission.rival || rival?.originalWarrant===mission.id;
            const outsideZone=namedWarrant && zone.kind==='station'
                ? stationSurfaceDistance(zone.id,player)>STATION_LANDING_BEACON_RANGE
                : player.distanceTo(vec(zone.position))>approachRadius+190;
            if (outsideZone)
                continue;
            if(namedWarrant){
                if(!rival || rival.active || this.ships.some(s=>s.rival && s.hull>0)
                    || mission.escapedVisit || this.missionCommsActive() || !memoryEncounterOpen(this))continue;
                spawnRival(this,this.encounterPosition(seededRandom(mission.id+':'+rival.meetings),1200),mission);
                recordSortieEncounter(this.save,'mission',mission.id);
                continue;
            }
            if(this.ships.some(s=>s.memoryHunter && s.hull>0 || s.rival && s.hostile && s.hull>0))continue;
            let spawnPosition;
            if(zone.id===CRUCIBLE){
                if(this.activeInstanceId!==CRUCIBLE || this.crucible.nextWarrantCheck>this.save.world.time)continue;
                spawnPosition=mineWarrantPosition(this,player,this.tmpMineWarrant ??= new THREE.Vector3());
                if(!spawnPosition){
                    this.crucible.nextWarrantCheck=this.save.world.time+.5;
                    continue;
                }
            }else{
                const rng = seededRandom(`${this.save.world.seed}:bounty:${mission.id}:${Math.floor(this.save.world.time / 60)}`);
                const offset = new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.45, rng() - 0.5).normalize().multiplyScalar(randomBetween(rng, 700, 950));
                spawnPosition=this.visibleSpawnPosition(player.clone().add(offset));
                if(zone.id===WARDLINE_FIELD)spawnPosition.fromArray(zone.position).add(new THREE.Vector3(-420,55,695));
                else if(zone.id==='thunderhead-deck'){
                    const shoulder=new THREE.Vector3(...deckAmbush(rng,0));
                    spawnPosition.copy(this.visibleSpawnPosition(shoulder));
                }else this.clearSpawnPosition(spawnPosition, zone);
            }
            // Warrants pin a pilot profile at offer time, so a named ace keeps
            // the same skill and temperament across every spawn of that warrant
            // (and across reloads): the player learns the name, not the roll.
            // Legacy saves without a pinned profile fall back to a name-seeded
            // roll so the callsign is still stable.
            const pinnedPilot = mission.pilot ?? (mission.targetName ? rollPilot(seededRandom(`${mission.targetName}:pilot`), this.spawnThreat(spawnPosition, mission.id), 'pirates') : undefined);
            const target = this.spawnShip('bounty', tuple(spawnPosition), mission.id, mission.targetName, pinnedPilot,{faction:'pirates',hullId:mission.hullId ?? careerCombatHull('pirates','bounty',zone.security,seededRandom(`${mission.targetName ?? mission.id}:hull`))});
            recordSortieEncounter(this.save, 'mission', `bounty:${mission.id}`);
            const escorts = [];
            if (this.save.player.guildRank.bounty >= 1 || mission.reward > 6500) {
                const escort = this.spawnShip('escort', tuple(vec(target.position).add(new THREE.Vector3(12, 7, -14))));
                escorts.push(escort);
            }
            this.stageHunterGroup(target, escorts, { forceTrack: true });
            target.playerIdentified = true;
            for (const escort of escorts)
                escort.playerIdentified = true;
            this.threatAcquireTarget();
            this.ui.pushEvent(t('Warrant target detected: {name}', { name: mission.targetName }), 'danger', 5600, t('Target detected'));
            this.audio.play('threat');
        }
    }
    missionEncounterPressure() {
        const activeInstance = this.activeInstanceId;
        const missions = this.save.activeMissions ?? [];
        if (activeInstance === 'shardbelt' && missions.some((mission) => mission.kind === 'mining' && mission.claimNodeId))
            return { kind: 'mining-claim', level: 1.25, message: t('Claim traffic detected — the warrant board is not the only one watching this seam.') };
        if (missions.some((mission) => mission.kind === 'salvage' && mission.targetNodeId && activeInstance===(mission.targetZone ?? 'mourning-line')))
            return { kind: 'salvage-claim', level: 1.25, message: t('Recovery traffic detected — unstable wreckage is drawing scavengers.') };
        const sealed = missions.find((mission) => mission.kind === 'smuggle' || mission.kind === 'delivery' || mission.kind === 'transport');
        if (sealed && this.save.player.sealedCargo?.length) {
            const dark = sealed.kind === 'smuggle' && this.save.player.transponder === false;
            return { kind: dark ? 'sealed-route-dark' : 'sealed-route', level: dark ? 0.72 : 1.05, message: dark ? t('Sealed cargo stays quiet, but the route is not empty.') : t('Manifest traffic detected — your sealed cargo is attracting attention.') };
        }
        return null;
    }
    updateDynamicEncounters() {
        // The combat simulator drives its own roster; ambient traffic stays out.
        if (this.arena)
            return;
        // A live race owns the zone: no pirate ambushes stack onto the parcours
        // (house rule — the run stays a test of flying, not of guns).
        if (this.activeRace)
            return;
        if(this.save.world.exploration?.finale==='fighting'&&this.ships.some(ship=>ship.explorationGroup==='salvagers'&&ship.hull>0))return;
        // A distress event owns its pocket of space: no ambient ambush while a
        // rescue is being worked or while the player is close to its signal.
        const distress=this.save.world.distress?.active;
        if(distress){
            const p=this.save.player.position,d=distress.position;
            if(distress.phase==='involved'||Math.hypot(p[0]-d[0],p[1]-d[1],p[2]-d[2])<=8000)return;
        }
        // A standoff pauses the beam clock: no second ambush while the player
        // is mid-deal. This runs before the nextEncounterAt gate and the
        // hostile lock (both return early during a mug) so the timer keeps
        // moving forward during the standoff — the moment the deal resolves,
        // the field doesn't instantly re-roll; the beam restarts from a short
        // grace instead.
        if (this.utilityActive && this.activeMug())
            this.beamAmbushNextAt = this.save.world.time + 4;
        // Keep the approach lanes populated: station traffic tops up before the
        // encounter timer (or the near-dock skip) decides anything.
        if (this.activeFrigateEncounterNearby()) return;
        const scheduled = !isTutorialGuided(this.save) && stagesMarchTraffic(this.save.player.systemId);
        if (scheduled) stageMarchTraffic(this);
        else {
            this.updateCapitalTraffic();
            this.updateStationTraffic(stagesMarchTraffic(this.save.player.systemId));
        }
        if(this.activeFrigateEncounterNearby())return;
        if (this.ships.some(ship => ship.hull > 0 && ship.jumpPursuit)) return;
        // The family prologue owns its one controlled hostile and its pacing.
        // Ambient pirates would stack on top of that lesson and can make the
        // deterministic early route impossible on a first attempt.
        if (isTutorialGuided(this.save))
            return;
        if (this.save.world.time < this.nextEncounterAt || this.ships.filter((entry) => entry.hull > 0).length > 16)
            return;
        // Jumps roll their own encounters; the ambient timer only applies to manual flight.
        if (this.autopilot)
            return;
        const player = vec(this.save.player.position);
        // Never stack a second pirate encounter on an active one (safe sectors require
        // this; it keeps every fight small everywhere).
        if (this.ships.some((ship) => ship.hostile && ship.hull > 0 && player.distanceTo(vec(ship.position)) < ENCOUNTER_LOCK_RADIUS)) {
            this.nextEncounterAt = this.save.world.time + 30;
            return;
        }
        if (this.currentDockLocationIds().some((id) => player.distanceTo(vec(LOCATIONS[id].position)) < (LOCATIONS[id].dockRadius ?? 50) + 40)) {
            this.nextEncounterAt = this.save.world.time + 18;
            return;
        }
        const zone = this.getWorldZone(player);
        const locationId = this.careerLocationAt(player);
        const region = this.careerRegionAt(player);
        const rng = seededRandom(`${this.save.world.seed}:encounter:${++this.encounterCounter}:${Math.floor(this.save.world.time)}`);
        const roll = rng();
        // Recently fought off an encounter? Let the lanes cool down before the next event.
        if (roll >= this.combatEncounterScale()) {
            this.nextEncounterAt = this.save.world.time + encounterDelay(region, rng);
            return;
        }
        // Policing gradient: near a station or planet the local patrols own the
        // lanes and the pirate window shrinks toward nothing; far from
        // civilization the zone defaults stand.
        const police = this.policePresence(player);
        const exposureFraction = clamp(this.playerExposureRange() / NPC_SENSOR_RANGE, 0, 1);
        const exposed = this.utilityActive || exposureFraction >= 0.55;
        if(inGas(this,player) && rng()<.45 && veilTraffic(this,rng)){
            this.nextEncounterAt=this.save.world.time+encounterDelay(region,rng);
            return;
        }
        const missionPressure = this.missionEncounterPressure();
        if (missionPressure && this.save.world.time >= (this.missionThreatNextAt ?? 0)
            && rng() < 0.22 * region.piratePressure * missionPressure.level * (exposed ? 1.25 : 0.7) && police < 0.72) {
            this.missionThreatNextAt = this.save.world.time + randomBetween(rng, 78, 118);
            const lead = this.spawnCareerRaider('pirate', this.encounterPosition(rng, 800), region, rng,true);
            const escorts = Array.from({length:lead.variant==='rookery'?0:careerGroupSize(region, rng)-1}, (_, i) => this.spawnCareerRaider('escort', this.encounterPosition(rng, 950+i*120), region, rng, true));
            this.addRaidCorvette(lead,escorts,region,rng);
            this.stageHunterGroup(lead, escorts, { forceTrack: true });
            recordSortieEncounter(this.save, 'mission', missionPressure.kind);
            this.ui.pushSensor(missionPressure.message, 'danger', 5200, t('TRAFFIC DETECTED'));
            this.audio.play('threat');
            this.nextEncounterAt = this.save.world.time + encounterDelay(region, rng);
            return;
        }
        // The extraction beam broadcasts a working signature: while it actually
        // runs in the asteroid field, pirates on the fringes converge on the
        // work. A throttled seeded roll keeps a dark miner lit by their own
        // beam without stacking a second ambush on an active one. The timer
        // resets when the beam stops so the next session rolls fresh.
        if (!this.utilityActive)
            this.beamAmbushNextAt = 0;
        // A standoff pauses the beam clock: no second ambush while the player
        // is mid-deal, and the moment the deal resolves the field doesn't
        // instantly re-roll — the timer restarts from a short grace so the
        // standoff's own resolution never triggers a fresh window.
        if (this.utilityActive && this.activeMug())
            this.beamAmbushNextAt = this.save.world.time + 4;
        if (this.utilityActive && zone === 'asteroid-field' && police < OPPORTUNITY_MAX_POLICE && !this.activeMug() && this.save.world.time >= (this.beamAmbushNextAt ?? 0)) {
            this.beamAmbushNextAt = this.save.world.time + randomBetween(rng, BEAM_AMBUSH_MIN, BEAM_AMBUSH_MAX);
            if (rng() < BEAM_AMBUSH_CHANCE * region.piratePressure) {
                recordSortieEncounter(this.save, 'beam', 'extraction-beam');
                const count = careerGroupSize(region, rng);
                const escorts = [];
                let lead;
                for (let i = 0; i < count && lead?.variant !== 'rookery'; i += 1) {
                    const pirate = this.spawnCareerRaider(i === 0 ? 'pirate' : 'escort', this.encounterPosition(rng, 780 + i * 110), region, rng, true);
                    if (i === 0)
                        lead = pirate;
                    else
                        escorts.push(pirate);
                }
                this.addRaidCorvette(lead,escorts,region,rng);
            this.stageHunterGroup(lead, escorts, { forceTrack: true });
                const demand = lead ? this.mugDemand(this.mugShare(lead.pilot?.temperament)) : undefined;
                if (lead && demand) {
                    this.beginMug(lead, escorts, demand, {
                        lines: OPPORTUNITY_DEMAND_LINES,
                        sensor: t('Pirates closing — your beam is broadcasting your position.'),
                        event: t('Standoff: the beam drew a crowd.'),
                    });
                }
                else {
                    for (const ship of [lead, ...escorts])
                        if (ship) {
                            ship.standingDown = true;
                            ship.hostile = false;
                            ship.targetId = undefined;
                        }
                    if (lead)
                        this.sayPilotLine(lead, t('Nothing worth the wait. Fly on, spacer.'));
                    this.ui.pushSensor(t('Pirates closing — then breaking off: the beam lit the field but the hold is empty.'), 'info', 4800, t('PIRATES LEAVING'));
                }
                this.threatAcquireTarget();
                this.audio.play('alert');
                this.nextEncounterAt = this.save.world.time + encounterDelay(region, rng);
                return;
            }
        }
        // Opportunists: a spacer who saw the player at work (beaming ore,
        // stripping a wreck, or hauling a rich hold) occasionally decides the
        // haul is worth taking — but only where the patrols are not watching.
        const recentlyWorking = this.save.world.time - (this.lastExtractionAt ?? Number.NEGATIVE_INFINITY) < OPPORTUNITY_RECENT_SECONDS;
        const haulWorth = this.holdWorth();
        const opportunity = (recentlyWorking ? 1 : 0) + (haulWorth >= OPPORTUNITY_HOLD_WORTH ? 1 : 0);
        if (exposed && opportunity > 0 && police < OPPORTUNITY_MAX_POLICE && rng() < OPPORTUNITY_CHANCE * region.piratePressure * (opportunity / 2) * (1 - police)) {
            recordSortieEncounter(this.save, 'opportunity', 'haul-exposure');
            const count = careerGroupSize(region, rng);
            const escorts = [];
            let lead;
            for (let i = 0; i < count && lead?.variant !== 'rookery'; i += 1) {
                const pirate = this.spawnCareerRaider(i === 0 ? 'pirate' : 'escort', this.encounterPosition(rng, 780 + i * 110), region, rng, true);
                if (i === 0)
                    lead = pirate;
                else
                    escorts.push(pirate);
            }
            this.addRaidCorvette(lead,escorts,region,rng);
            this.stageHunterGroup(lead, escorts, { forceTrack: true });
            const demand = lead ? this.mugDemand(this.mugShare(lead.pilot?.temperament)) : undefined;
            if (lead && demand) {
                this.beginMug(lead, escorts, demand, {
                    lines: OPPORTUNITY_DEMAND_LINES,
                    sensor: t('Pirates closing — they saw your haul and are hailing you.'),
                    event: t('Standoff: an opportunist wants your haul.'),
                });
            }
            else {
                // They watched the work but there is nothing worth taking: break off.
                for (const ship of [lead, ...escorts])
                    if (ship) {
                        ship.standingDown = true;
                        ship.hostile = false;
                        ship.targetId = undefined;
                    }
                if (lead)
                    this.sayPilotLine(lead, t('Nothing worth the wait. Fly on, spacer.'));
                this.ui.pushSensor(t('Pirates closing — then breaking off: nothing worth the risk.'), 'info', 4800, t('PIRATES LEAVING'));
            }
            this.threatAcquireTarget();
            this.audio.play('alert');
            this.nextEncounterAt = this.save.world.time + encounterDelay(region, rng);
            return;
        }
        const bucket = rng();
        // Selling gold is loud: while the sale is fresh (world.goldHeatUntil),
        // the syndicate has the miner's scent and pirates converge on the
        // Shattered Crown lanes — the intercept window roughly doubles and the miner,
        // trader, and patrol windows shrink to make room.
        const goldHeat = zone === 'asteroid-field' && this.save.world.goldHeatUntil > this.save.world.time;
        const {minerCutoff,traderCutoff,patrolCutoffAdjusted,pirateCutoff} =
            ambientEncounterCutoffs(zone,goldHeat,region,police,exposureFraction);
        if (scheduled && (bucket < minerCutoff || this.activeInstanceId!==WARDLINE_FIELD && bucket >= traderCutoff && bucket < patrolCutoffAdjusted)) {
            // Public work and security calls already use their authored hulls,
            // jurisdiction and caps. Hostile encounters keep their own timer.
            this.nextEncounterAt = this.save.world.time + encounterDelay(region,rng);
            return;
        }
        if (bucket < minerCutoff) {
            recordSortieEncounter(this.save, 'ambient', 'miner');
            const miner = this.spawnShip('miner', this.encounterPosition(rng, encounterDistances.miner));
            const zone = LOCATIONS[this.currentActivityLocationIds()[0] ?? 'shardbelt'];
            miner.destination = tuple(vec(zone.position).add(new THREE.Vector3(randomBetween(rng, -70, 70), randomBetween(rng, -35, 35), randomBetween(rng, -70, 70))));
        }
        else if (bucket < traderCutoff) {
            let trader = scheduled
                ? this.ships.find(ship => ship.schedule && ship.role === 'trader' && !ship.hostile && !ship.captured && ship.hull > 0
                    && tupleDistanceSq(ship.position,this.save.player.position) < 1400 ** 2)
                : this.spawnShip('trader', this.encounterPosition(rng, encounterDistances.trader), undefined, undefined, undefined, this.leagueTrafficOptions('trader',locationId,rng));
            if (!this.activeFrigateEncounterNearby() && rng() < traderRaidChance(region, police)) {
                trader ??= this.spawnShip('trader',this.encounterPosition(rng, encounterDistances.trader),undefined,undefined,undefined,{faction:'independents'});
                recordSortieEncounter(this.save, 'distress', 'trader-lane');
                const pirate = this.spawnCareerRaider('pirate', this.encounterPosition(rng, encounterDistances.traderAttacker), region, rng);
                pirate.targetId = trader.id;
                this.ui.pushSensor(t('Distress traffic: pirates attacking a civilian vessel.'), 'danger', 5200, t('DISTRESS CALL'));
                this.audio.play('alert');
            }
            else if (!scheduled) {
                recordSortieEncounter(this.save, 'ambient', 'trader');
            }
        }
        else if (bucket < patrolCutoffAdjusted) {
            recordSortieEncounter(this.save, 'patrol', 'security-lane');
            const patrol=this.spawnShip('patrol', this.encounterPosition(rng, encounterDistances.patrol), undefined, undefined, undefined, this.leagueTrafficOptions('patrol',locationId,rng));
            if(this.activeInstanceId===WARDLINE_FIELD && patrol.task?.kind==='patrol'){
                patrol.task.points=patrolSweep();
                patrol.task.pointIndex=1;patrol.destination=patrol.task.points[1];
            }
        }
        else if (bucket < pirateCutoff) {
            recordSortieEncounter(this.save, 'ambient', `pirate-group:${zone}`);
            const count = careerGroupSize(region, rng);
            const escorts = [];
            let lead;
            for (let i = 0; i < count && lead?.variant !== 'rookery'; i += 1) {
                const pirate = this.spawnCareerRaider(i === 0 ? 'pirate' : 'escort', this.activeInstanceId==='thunderhead-deck'?deckAmbush(rng,i):this.encounterPosition(rng, raidSpawnDistance(i, rng())), region, rng, true);
                if (i === 0)
                    lead = pirate;
                else
                    escorts.push(pirate);
            }
            this.addRaidCorvette(lead,escorts,region,rng);
            if (goldHeat && lead) {
                this.stageHunterGroup(lead, escorts, {
                    demand: { kind: 'cargo', commodity: 'gold', quantity: Math.max(1, this.save.player.cargo.gold ?? 0) },
                    mugOptions: {
                        lines: GOLD_DEMAND_LINES,
                        sensor: t('Gold-hunters have acquired you — they are hailing.'),
                        event: t('Standoff: jettison gold from the hold before they fire.'),
                    },
                });
            }
            else if (lead && rng() < MUG_CHANCE) {
                this.stageHunterGroup(lead, escorts, { mugOptions: {} });
            }
            else {
                this.stageHunterGroup(lead, escorts);
            }
        }
        else {
            // Quiet lane: a dark ship nobody noticed, or simply an empty stretch.
            this.nextEncounterAt = this.save.world.time + encounterDelay(region, rng);
            return;
        }
        this.threatAcquireTarget();
        this.nextEncounterAt = this.save.world.time + encounterDelay(region, rng);
    }
    // Only lawful port security protects approach lanes. Pirate bases have no
    // police shelter; independent stations have a smaller protection envelope.
    policePresence(position) {
        let presence = 0;
        for (const id of this.currentDockLocationIds()) {
            const location = LOCATIONS[id];
            const distance = position.distanceTo(vec(location.position)) - (location.dockRadius ?? location.radius ?? 0);
            presence = Math.max(presence, portPoliceStrength(location) * clamp(1 - distance / POLICE_RADIUS, 0, 1));
        }
        return presence;
    }
    // Read the actual geography, never the player's selected distant vector.
    careerLocationAt(position = this.save.player.position) {
        const p = Array.isArray(position) ? vec(position) : position;
        let closest, nearest = Infinity;
        for (const id of this.currentNavLocationIds()) {
            const location = LOCATIONS[id];
            const surface = p.distanceTo(vec(location.position)) - (location.dockRadius ?? location.radius ?? 0);
            const influence = ['field','rings','graveyard'].includes(location.kind) ? 330 : location.kind === 'jump-point' ? 500 : POLICE_RADIUS;
            if (surface < influence && surface < nearest) { closest = id; nearest = surface; }
        }
        return closest;
    }
    careerRegionAt(position = this.save.player.position) {
        return careerRegion(this.save.player.systemId, this.careerLocationAt(position));
    }
    // The market value of everything in the hold: loose cargo plus sealed
    // contract goods. The number opportunist pirates "smell" before deciding
    // the player is worth the fuel.
    holdWorth() {
        const cargo = this.save.player.cargo ?? {};
        let value = 0;
        for (const [id, qty] of Object.entries(cargo))
            if (qty > 0)
                value += (COMMODITIES[id]?.basePrice ?? 0) * qty;
        // Sealed contract goods store a label, not a commodity id — value them
        // at a flat "valuable sealed load" rate so a timed transport of a few
        // units reads as worth an opportunist's fuel.
        for (const item of this.save.player.sealedCargo ?? [])
            value += item.units * 90;
        return value;
    }
    capitalApproachPosition(location, capitalClass, flankSign = 1) {
        const center = vec(location.position);
        const player = vec(this.save.player.position);
        const outward = player.clone().sub(center);
        if (outward.lengthSq() < 0.01)
            outward.set(0, 0, 1);
        else
            outward.normalize();
        const tangent = new THREE.Vector3().crossVectors(UP, outward);
        if (tangent.lengthSq() < 0.01)
            tangent.copy(RIGHT);
        else
            tangent.normalize();
        const profile = CAPITAL_SHIP_STATS[capitalClass] ?? CAPITAL_SHIP_STATS.frigate;
        return tuple(player.clone()
            .addScaledVector(outward, profile.approachOutward)
            .addScaledVector(tangent, flankSign * profile.approachTangent)
            .addScaledVector(UP, profile.approachUp));
    }
    // Capital ships are authored landmarks with strict jurisdiction. The
    // The homeworld cordon fields the battleship, carrier, and an escort. The
    // cruiser guards Gatehouse Twelve while frigates also patrol Rookhaven.
    updateCapitalTraffic(force = false) {
        if (this.arena || (!force && this.save.world.time < this.nextCapitalTrafficCheckAt) || this.activeFrigateEncounterNearby())
            return;
        this.nextCapitalTrafficCheckAt = this.save.world.time + CAPITAL_TRAFFIC_CHECK_SECONDS;
        const player = vec(this.save.player.position);
        const ensure = (variant, capitalClass, homeId, name, flankSign) => {
            const key = `${this.save.player.systemId}:${homeId}:${capitalClass}`;
            if (this.capitalSpawnedHomes.has(key) || this.ships.some((ship) => ship.hull > 0 && ship.capitalHome === homeId && ship.capitalClass === capitalClass))
                return;
            this.capitalSpawnedHomes.add(key);
            const location = LOCATIONS[homeId];
            if (capitalClass === 'frigate')
                recordSortieEncounter(this.save, 'frigate', `${variant}:${homeId}`);
            this.spawnCapitalShip(variant, this.capitalApproachPosition(location, capitalClass, flankSign), homeId, name);
        };
        if (this.save.player.systemId === 'meridian') {
            const home = LOCATIONS['meridian-prime'];
            const clearance = home.dockRadius ?? home.radius;
            if (player.distanceTo(vec(home.position)) <= clearance + CAPITAL_HOMEWORLD_RANGE) {
                ensure('concord-battleship', 'battleship', home.id, 'CNS Iron Covenant', 1);
                ensure('concord-carrier', 'carrier', home.id, 'CNS Quiet Promise', -1);
                ensure('concord-frigate', 'frigate', home.id, 'CPV Morning Watch', -1);
            }
            const gatehouse = LOCATIONS['gatehouse-twelve'];
            const gatehouseClearance = gatehouse.dockRadius ?? gatehouse.radius;
            if (player.distanceTo(vec(gatehouse.position)) <= gatehouseClearance + CAPITAL_GATEHOUSE_RANGE)
                ensure('concord-cruiser', 'cruiser', gatehouse.id, 'CNS Still Horizon', 1);
        }
        else if (this.save.player.systemId === 'helios-verge') {
            const home = LOCATIONS.rook;
            const clearance = home.dockRadius ?? home.radius;
            if (player.distanceTo(vec(home.position)) <= clearance + CAPITAL_ROOK_RANGE)
                ensure('concord-frigate', 'frigate', home.id, 'CPV Last Beacon', 1);
        }
    }
    // Approach-lane traffic: when the player is near a dock or planet, top up a
    // small rotating cast of civilian ships working the lane (mostly traders,
    // patrols at the fort, miners at the mining world). The travel AI already
    // re-routes them by role once they arrive, so the lanes stay in motion
    // without any per-ship scripting. Ships are tagged so each station keeps
    // its own budget, and they despawn naturally when the player leaves.
    updateStationTraffic(legacyOnly = false) {
        if(this.activeFrigateEncounterNearby())return;
        this.stationTrafficVisits ??= new Map();
        this.stationTrafficCounter ??= 0;
        const player = vec(this.save.player.position);
        for (const id of this.currentDockLocationIds()) {
            const location = LOCATIONS[id];
            if (legacyOnly && location.authoredPortId) continue;
            const clearance = location.dockRadius ?? location.radius ?? 0;
            // "Near" means within STATION_TRAFFIC_RANGE of the dock's approach
            // sphere (not the planet centre), so the lanes fill around planets
            // too, not just the small stations.
            const distance = player.distanceTo(vec(location.position));
            if (distance - clearance > STATION_TRAFFIC_RANGE) {
                if (location.stationTemplate) this.stationTrafficVisits.delete(id);
                continue;
            }
            if (this.trafficStageRetryAt?.get(id) > this.save.world.time) continue;
            const originalCount = this.ships.length;
            try {
                const frigateStaged = this.stageLocalPortTraffic(location, distance, clearance);
                this.trafficStageRetryAt?.delete(id);
                if (frigateStaged) return;
            } catch (error) {
                this.ships.splice(originalCount);
                this.trafficStageRetryAt ??= new Map();
                if (!this.trafficStageRetryAt.has(id)) console.error('Unable to stage port traffic', id, error);
                this.trafficStageRetryAt.set(id, this.save.world.time + 20);
            }
        }
    }
    portTrafficDraw(location,clearance,counter) {
        const {id}=location;
        const rng = seededRandom(`${this.save.world.seed}:station-traffic:${id}:${counter}`);
        const role = location.guilds?.includes('bounty') && rng() < .25 ? 'bounty'
            : rng() < .18 + portPoliceStrength(location) * .32 + (location.faction === 'pirates' ? .25 : 0) ? 'patrol'
            : location.guilds?.includes('mining') && rng() < .5 ? 'miner' : 'trader';
        const direction = new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.5, rng() - 0.5).normalize();
        const position=tuple(vec(location.position).clone().addScaledVector(direction, clearance + randomBetween(rng, 60, 260)));
        return {rng,role,position,options:this.leagueTrafficOptions(role,id,rng)};
    }
    departureTrafficHulls(location) {
        if (!location || location.stationTemplate || this.activeRace || this.activeFrigateEncounterNearby() ||
            (!isTutorialGuided(this.save) && stagesMarchTraffic(this.save.player.systemId))) return [];
        const existing=this.ships.filter(s=>s.hull>0 && s.stationTraffic===location.id).length;
        const arrivals=[];
        for (let i=0; i<STATION_TRAFFIC_TARGET-existing; i++) {
            // Each lane slot has an independent seed. Preview only the hull
            // from that draw; counters, pilots and spawns stay on their fixed tick.
            const {role,options}=this.portTrafficDraw(location,location.dockRadius??location.radius,(this.stationTrafficCounter??0)+i+1);
            if (options.convoy || options.patrolCapital) break;
            const faction=options.faction;
            const hull=options.hullId??preferredNpcHull(faction,role,this.entityCounter+i,options.guild);
            const hostile=faction==='pirates'||(faction==='alliance'||role==='patrol'&&faction==='concord')&&
                (this.save.player.reputation[faction]??0)<=HOSTILE_REPUTATION;
            arrivals.push({variant:SHIPS[hull]?.variant??hull,role,faction,hostile});
        }
        return arrivals;
    }
    stageLocalPortTraffic(location, distance, clearance) {
        const {id} = location;
        if (location.stationTemplate) {
            this.updateTemplateTraffic(location, distance);
            return;
        }
        const existing = this.ships.filter((ship) => ship.hull > 0 && ship.stationTraffic === id).length;
        if (existing >= STATION_TRAFFIC_TARGET)
            return;
        const {rng,role,position,options}=this.portTrafficDraw(location,clearance,++this.stationTrafficCounter);
        const ship=this.spawnShip(role,position,undefined,undefined,undefined,options);
        ship.stationTraffic = id;
        // A patrol posted here beats a lane around its own port, not Rook —
        // that is where the smugglers actually are (see updatePatrolArrest).
        if (role === 'patrol')
            rebasePatrolTask(ship, this, id);
        // A trader away from the bastion sometimes runs dark with a
        // restricted hold: a smuggle task keeps them off Rook's lanes and a
        // patrol that resolves them flags them (see shipAI.js).
        else if (role === 'trader' && !ship.capitalClass && id !== 'rook' && rng() < SMUGGLE_CHANCE) {
            ship.smuggling = true;
            ship.dark = true;
            ship.task = createSmuggleTask(ship, this, id);
        }
        else if (role === 'trader') {
            // Tag the home port so the trade task picks a market-aware next
            // leg (see shipAI.js nextTradeLeg) instead of the player's dock.
            ship.task.origin = id;
        }
        // Point the lane ship at the station itself so it visibly works the
        // approach; the task layer re-routes it once it arrives.
        ship.destination = stationApproach(id) ?? tuple(vec(location.position).add(new THREE.Vector3(randomBetween(rng, -50, 50), randomBetween(rng, -25, 25), randomBetween(rng, -50, 50))));
        if (ship.task?.kind === 'trade' || ship.task?.kind === 'smuggle') ship.task.port = id;
        // New local traffic begins at an unoccupied berth, then visibly launches.
        // Avoid creating a ship under the player's nose; later arrivals use the lane.
        if (existing === 0 && distance > location.radius * 1.8)
            reserveStationDock(this,ship,id,true);
        return Boolean(ship.frigateEncounterId);
    }
    updateTemplateTraffic(location, distance) {
        const {id, faction, dockRadius, radius, trafficHulls} = location;
        const previous = this.stationTrafficVisits.get(id);
        const now = this.save.world.time;
        if (previous?.next > now) return;
        if (this.renderer && !this.renderer.stationColliders?.has(id)) {
            if (!(previous?.modelRetryAt > now) && !this.renderer.stationModelLoads?.has(id)) {
                this.stationTrafficVisits.set(id, {modelRetryAt: now + 15});
                void this.renderer.ensureStationModels?.(location.systemId, id);
            }
            return;
        }
        const bays = stationTrafficBerthCount(id);
        const traffic = this.ships.filter(ship => ship.hull > 0 && !ship.hostile && !ship.captured && !ship.poweredDown && ship.stationTraffic === id
            && (ship.stationDock || tupleDistanceSq(ship.position, location.position) < (dockRadius + 800) ** 2));
        if (traffic.length >= Math.min(STATION_TRAFFIC_TARGET, bays + 1)) {
            this.stationTrafficVisits.set(id, {next: now + 5});
            return;
        }
        const rng = seededRandom(`${this.save.world.seed}:station-traffic:${id}:${++this.stationTrafficCounter}`);
        const gate = stationApproach(id);
        const origin = new THREE.Vector3().fromArray(location.position);
        const arrival = new THREE.Vector3().fromArray(gate);
        const outward = arrival.clone().sub(origin).normalize();
        const side = new THREE.Vector3().crossVectors(outward, UP);
        arrival.addScaledVector(outward, randomBetween(rng, 470, 680))
            .addScaledVector(side, randomBetween(rng, -240, 240));
        if (arrival.distanceToSquared(vec(this.save.player.position)) < 500 ** 2) arrival.addScaledVector(outward, 550);
        const homeFaction = faction === 'pirates' || faction === 'alliance' && (this.save.player.reputation.alliance ?? 0) <= HOSTILE_REPUTATION
            ? 'independents' : faction;
        const seedCount = !previous && !traffic.length && distance > radius * 1.65
            ? (bays >= 3 ? 1 + Number(rng() < .65) : 1) : 0;
        for (let i = 0; i < Math.max(1, seedCount); i++) {
            const ship = this.spawnShip('trader', arrival.toArray(), undefined, undefined, undefined, {
                faction: homeFaction, hullId: trafficHulls[Math.floor(rng() * trafficHulls.length)],
                guild: faction === 'pirates' ? 'mining' : undefined,
            });
            ship.stationTraffic = id;
            ship.stationTrafficLane = Math.floor(rng() * bays);
            ship.task.origin = id;
            ship.task.port = id;
            ship.destination = gate;
            if (i >= seedCount || !reserveStationDock(this, ship, id, true)) {
                const inbound = new THREE.Vector3().fromArray(gate).sub(arrival).normalize();
                ship.rotation = quatTuple(new THREE.Quaternion().setFromUnitVectors(FORWARD, inbound));
                ship.velocity = tuple(inbound.multiplyScalar(12));
            }
        }
        this.stationTrafficVisits.set(id, {next: now + randomBetween(rng, 16, 29)});
    }
    // Mission hostiles start where the pilot can see them. Keep the chosen
    // point when it is clear of rock and wreckage and in line of sight from
    // the player; otherwise search around the player at the same distance,
    // nearest bearing first, then a little closer. Falls back to the original
    // point. maxAngle keeps formations near their anchor. Mutates and returns
    // `position` (a Vector3). Spawn time only.
    visibleSpawnPosition(position, {clearance = 22, maxAngle = 180, required = false} = {}) {
        const obstacles = this.activeFieldObstacles?.();
        if (!obstacles?.length || !Number.isFinite(position?.x)) return position;
        const eye = new THREE.Vector3().fromArray(this.save.player.position);
        const visible = (point) => this.entryPositionClear(point, obstacles, clearance) && !this.lineBlocked(eye, point);
        if (visible(position)) return position;
        const offset = position.clone().sub(eye), distance = offset.length();
        if (!(distance > 1)) return required ? undefined : position;
        const direction = offset.divideScalar(distance), side = new THREE.Vector3().crossVectors(direction, UP);
        if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
        side.normalize();
        const yaw = new THREE.Quaternion(), pitch = new THREE.Quaternion(), candidate = new THREE.Vector3();
        for (const scale of [1, 0.8, 0.6])
            for (const degrees of [15, -15, 30, -30, 45, -45, 60, -60, 90, -90, 135, -135, 180])
                for (const lift of [0, 15, -15]) {
                    if (Math.abs(degrees) > maxAngle) continue;
                    yaw.setFromAxisAngle(UP, degrees * Math.PI / 180);
                    pitch.setFromAxisAngle(side, lift * Math.PI / 180);
                    candidate.copy(direction).applyQuaternion(pitch).applyQuaternion(yaw).multiplyScalar(distance * scale).add(eye);
                    if (visible(candidate)) return position.copy(candidate);
                }
        return required ? undefined : position;
    }
    encounterPosition(rng, distance) {
        const player = vec(this.save.player.position);
        const orientation = quat(this.save.player.rotation);
        const forward = FORWARD.clone().applyQuaternion(orientation);
        const right = RIGHT.clone().applyQuaternion(orientation);
        const offset = forward.multiplyScalar(-distance * randomBetween(rng, 0.3, 1)).addScaledVector(right, randomBetween(rng, -distance, distance));
        offset.y += randomBetween(rng, -35, 35);
        if (offset.length() < distance)
            offset.normalize().multiplyScalar(distance);
        if(this.activeInstanceId===WARDLINE_FIELD)return minefieldArrival(player.clone().add(offset),player,distance,rng);
        const position = this.visibleSpawnPosition(player.clone().add(offset));
        // Keep spawns clear of the huge planetary bodies and their landing zones.
        for (const id of this.currentDockLocationIds())
            this.clearSpawnPosition(position, LOCATIONS[id]);
        return tuple(position);
    }
    clearSpawnPosition(position, location) {
        const clearance = spawnClearance(location);
        const center = vec(location.position);
        const offset = position.clone().sub(center);
        const distance = offset.length();
        if (distance >= clearance)
            return position;
        if (distance < 0.001)
            offset.set(1, 0, 0);
        offset.normalize().multiplyScalar(clearance);
        return position.copy(center).add(offset);
    }
    activeFrigateEncounterNearby() {
        const player=this.save.player.position;
        for(const ship of this.ships){
            if(ship.hull>0&&!ship.surrendered&&!ship.captured&&(ship.frigateEncounterId||TRAFFIC_HULLS[ship.variant]?.capitalClass==='frigate')&&
                tupleDistanceSq(ship.position,player)<ENCOUNTER_LOCK_RADIUS**2)return true;
        }
        return false;
    }
    careerFrigateEncounterOpen() {
        if (this.activeRace || this.save.world.distress?.active || this.activeMug?.() || this.activeFrigateEncounterNearby()) return false;
        const player = this.save.player.position;
        return !this.ships.some(ship => ship.hull > 0 && !ship.captured && !ship.surrendered &&
            (ship.hostile || TRAFFIC_HULLS[ship.variant]) &&
            tupleDistanceSq(ship.position, player) < ENCOUNTER_LOCK_RADIUS ** 2);
    }
    leagueTrafficOptions(role,locationId,rng) {
        const location=LOCATIONS[locationId],systemId=this.save.player.systemId;
        const owner=location?.faction ?? (systemId==='acheron'?'alliance':systemId==='redwake'?'pirates':systemId==='pale-ring'?'independents':'concord');
        const region=careerRegion(systemId,locationId);
        if(role==='bounty')return{faction:'independents',guild:'bounty',hullId:careerCombatHull('independents',role,region,rng)};
        const league=!this.arena&&['patrol','trader'].includes(role)&&rng()<leagueTrafficChance(systemId,locationId);
        if(role==='patrol'&&!this.arena&&!isTutorialGuided(this.save)){
            const faction=league?'alliance':owner,variant=patrolCapital(faction,region,rng);
            if(variant&&this.careerFrigateEncounterOpen())return {faction,patrolCapital:variant};
        }
        if(league)return{faction:'alliance',hullId:careerCombatHull('alliance',role,region,rng)};
        if(role==='patrol')return{faction:owner,guild:owner==='independents'?'bounty':undefined,hullId:careerCombatHull(owner,role,region,rng)};
        const guild=role==='miner'?'mining':(location?.guilds??[]).find(g=>['merchant','mining','salvage'].includes(g))??'merchant';
        return{faction:'independents',guild,convoy:role==='trader'&&!this.arena&&!isTutorialGuided(this.save)&&convoyVariant(owner,region,rng,this.careerFrigateEncounterOpen())};
    }
    spawnInitialTraffic() {
        if(restoreFrigateEncounter(this,ENCOUNTER_LOCK_RADIUS))return;
        const {systemId,dockedAt,lastDockedAt,position} = this.save.player;
        const lastPort = LOCATIONS[dockedAt ?? lastDockedAt];
        // A branch retained in its old system keeps its seeded local convoy.
        const atLegacyPort = lastPort?.systemId === systemId && !lastPort.authoredPortId
            && tupleDistanceSq(position,lastPort.position) <= ((lastPort.dockRadius ?? lastPort.radius) + STATION_TRAFFIC_RANGE) ** 2;
        if (!this.arena && !isTutorialGuided(this.save) && stagesMarchTraffic(systemId) && !atLegacyPort) {
            stageMarchTraffic(this);
            return;
        }
        const rng = seededRandom(`${this.save.world.seed}:initial-traffic:${systemId}:${Math.floor(this.save.world.time / 60)}`);
        const docks = this.currentDockLocationIds();
        const activities = this.currentActivityLocationIds();
        const dockId = lastPort?.systemId === systemId ? lastPort.id : docks[0];
        const around = (location) => {
            const direction = new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.5, rng() - 0.5).normalize();
            return tuple(vec(location.position).clone().addScaledVector(direction, spawnClearance(location) + randomBetween(rng, 60, 260)));
        };
        if (dockId) {
            const trader = this.spawnShip('trader', around(LOCATIONS[dockId]), undefined, undefined, undefined, this.leagueTrafficOptions('trader',dockId,rng));
            trader.destination = LOCATIONS[docks.find((id) => id !== dockId) ?? dockId].position;
            if(trader.frigateEncounterId)return;
            const patrolHome = docks.reduce((best,id) => portPoliceStrength(LOCATIONS[id]) > portPoliceStrength(LOCATIONS[best]) ? id : best, dockId);
            const patrol = this.spawnShip('patrol', around(LOCATIONS[patrolHome]), undefined, undefined, undefined, this.leagueTrafficOptions('patrol',patrolHome,rng));
            patrol.destination = LOCATIONS[dockId].position;
            rebasePatrolTask(patrol, this, patrolHome);
        }
        if (activities.length) {
            const zone = LOCATIONS[activities[0]];
            const miner = this.spawnShip('miner', around(zone));
            miner.destination = zone.position;
        }
    }
    // Keep a spawned group tied to the region that rolled it, even if an
    // arrival offset puts its ships just outside that region's boundary.
    spawnCareerRaider(role, position, region, rng, raid=false) {
        if(raid&&role==='pirate'&&!this.arena&&raidCarrier(this.save.player.systemId,region,rng)&&this.careerFrigateEncounterOpen()){
            const point=this.visibleSpawnPosition(this.tmpD.fromArray(position),{clearance:SHIP_COLLIDERS.rookery.contactRadius*2,required:true});
            const carrier=point&&this.spawnTrafficCapital('rookery',point.toArray(),true,{tier:careerPilotTier(region,rng)});
            if(carrier)return carrier;
        }
        return this.spawnShip(role, position, undefined, undefined, {tier:careerPilotTier(region,rng)},
            {faction:'pirates',hullId:careerCombatHull('pirates',role,region,rng)});
    }
    spawnThreat(position, missionId) {
        if (missionId) {
            const mission = this.save.activeMissions.find((entry) => entry.id === missionId);
            if (mission?.kind === 'bounty') {
                const danger = mission.danger ?? 1.5;
                return clamp(0.35 + danger * 0.3, 0.2, 1);
            }
        }
        return this.careerRegionAt(position).danger;
    }
    spawnShip(role, position, missionId, nameOverride, pilotOverride, fleetOptions = {}) {
        if(role==='patrol'&&fleetOptions.patrolCapital){
            const leader=this.spawnTrafficCapital(fleetOptions.patrolCapital,position,true);
            if(leader){
                if(!leader.convoyFormed&&!TRAFFIC_HULLS[leader.variant].launch){
                    leader.convoyFormed=true;
                    for(const slot of [-1,1]){
                        const point=this.tmpD.set(slot*55,0,-85).applyQuaternion(this.tmpQ.fromArray(leader.rotation)).add(this.tmpE.fromArray(position));
                        const escort=this.spawnShip('patrol',point.toArray(),undefined,undefined,undefined,{faction:leader.faction});
                        Object.assign(escort,{frigateEncounterId:leader.id,convoyLeader:leader,formationSlot:slot,formationTrail:-85,formationPoint:[0,0,0]});
                    }
                }
                return leader;
            }
        }
        if(role==='trader'&&fleetOptions.convoy){
            const caravan=fleetOptions.convoy==='caravan';
            const trader=this.spawnTrafficCapital(caravan?'caravan':'drover',position,true);
            if (!trader) return this.spawnShip(role,position,missionId,nameOverride,pilotOverride,{...fleetOptions,convoy:false});
            if(trader.convoyFormed)return trader;
            trader.convoyFormed=true;
            const count=(caravan?2:1)+(trader.aiRng()<.5?0:1);
            for(let i=0;i<count;i++){
                const slot=[-1,1,-2][i],offset=this.tmpD.set(slot*45,10,55).applyQuaternion(this.tmpQ.fromArray(trader.rotation)).add(this.tmpE.fromArray(position));
                const escort=this.spawnShip('escort',offset.toArray(),undefined,undefined,undefined,{faction:'independents'});
                escort.frigateEncounterId=trader.frigateEncounterId;escort.convoyLeader=trader;escort.formationSlot=slot;escort.formationPoint=[0,0,0];escort.targetId=undefined;
            }
            if(caravan&&trader.aiRng()<FRIGATE_TRAFFIC.towChance){
                const point=this.tmpD.set(0,-10,150).applyQuaternion(this.tmpQ.fromArray(trader.rotation)).add(this.tmpE.fromArray(position));
                const tow=this.spawnCorvette('drover',point.toArray(),true);
                if(tow)Object.assign(tow,{frigateEncounterId:trader.frigateEncounterId,convoyLeader:trader,formationSlot:0,formationTrail:150,formationPoint:[0,0,0]});
            }
            return trader;
        }
        const index = ++this.entityCounter;
        const spawnSeed = `${this.save.world.seed}:ship:${index}:${Math.floor(this.save.world.time)}`;
        const rng = seededRandom(spawnSeed);
        const faction = canonicalFaction(fleetOptions.faction ?? (role==='pirate'||role==='escort'?'pirates':role==='patrol'?'concord':'independents'));
        const hostile = faction === 'pirates' || (faction === 'alliance' || role==='patrol' && faction==='concord') && (this.save.player.reputation[faction] ?? 0) <= HOSTILE_REPUTATION;
        // Every ship rolls a pilot at spawn (seeded, deterministic). The profile
        // is transient per-ship state — no save-schema change.
        const region = this.careerRegionAt(position);
        const regionalPilot = !this.arena && !missionId && !pilotOverride ? {tier:careerPilotTier(region,rng)} : pilotOverride;
        const pilot = rollPilot(rng, this.spawnThreat(position, missionId), faction, regionalPilot);
        // Per-ship RNG for in-flight rolls (jinks, spirals, flee checks, shot
        // jitter): seeded like everything else so headless probes are exact.
        const aiRng = seededRandom(`${this.save.world.seed}:ai:${index}:${Math.floor(this.save.world.time)}`);
        // A separate seeded stream for the proximity mutter, so the ambient
        // line never perturbs the combat roll stream (headless probes stay
        // exact on the calibrated scenarios).
        const proxRng = seededRandom(`${this.save.world.seed}:prox:${index}:${Math.floor(this.save.world.time)}`);
        const maxShield = role === 'bounty' ? 105 : role === 'trader' ? 82 : role === 'patrol' ? 75 : role === 'miner' ? 50 : 58;
        const structuralArmor = role === 'bounty' ? 105 : role === 'trader' ? 110 : role === 'patrol' ? 72 : role === 'miner' ? 76 : 62;
        const pressureHull = role === 'bounty' ? 120 : role === 'trader' ? 145 : role === 'patrol' ? 90 : role === 'miner' ? 95 : 75;
        const maxHull = structuralArmor + pressureHull;
        const direction = new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.4, rng() - 0.5).normalize();
        const rotation = new THREE.Quaternion().setFromUnitVectors(FORWARD, direction);
        // Preserve the original draw for pilot/flight determinism and existing
        // surrender records; a separate stream names ordinary vessels.
        const legacyName = nameOverride ?? (hostile ? proceduralCallsign(rng) : `${role === 'trader' ? 'MV' : role === 'patrol' ? 'CPV' : role === 'miner' ? 'Prospector' : role === 'bounty' ? 'BH' : 'Escort'} ${randomInt(rng, 12, 997)}`);
        let shipName = legacyName;
        if (nameOverride == null && (!hostile || faction === 'alliance')) {
            const nameRng = seededRandom(`${this.save.world.seed}:vessel:${faction}:${role}:${index}:${Math.floor(this.save.world.time)}`);
            for (let attempt = 0; attempt < 12; attempt++) {
                const candidate = proceduralVesselName(nameRng, faction, role);
                if (!this.ships.some(ship => ship.name === candidate)) {shipName = candidate; break;}
            }
            // A very busy sector can exhaust its name pool; keep every contact
            // distinguishable without changing any existing ship's identity.
            if (shipName === legacyName) shipName = `${proceduralVesselName(nameRng, faction, role)} ${index}`;
        }
        // A pilot who surrendered to the player before remembers: when the same
        // callsign spawns again (outside an active warrant), it defers instead
        // of re-engaging — non-hostile, no combat target, and a one-shot line
        // when the player gets close (see maybeRecognitionLine). The memory
        // lives in the save (world.surrenderedTo) so it survives instance
        // resets and reloads.
        const prior = (this.save.world.surrenderedTo ?? {})[legacyName];
        const recognizesPlayer = hostile && !missionId && prior !== undefined;
        // A pilot who fled after surrendering came back wary, not deferential:
        // hostile again, but they cut and run earlier than usual (see damageShip).
        const waryOfPlayer = recognizesPlayer && prior === 'fled';
        const isHostile = hostile && !(recognizesPlayer && !waryOfPlayer);
        const guild = fleetOptions.guild ?? (faction==='independents'?(role==='bounty'?'bounty':role==='miner'?'mining':role==='trader'?'merchant':undefined):undefined);
        const hullId = fleetOptions.hullId ?? (!this.arena && !isTutorialGuided(this.save) && faction==='pirates' ? careerCombatHull(faction,role,region,rng) : undefined)
            ?? preferredNpcHull(faction,role,index-1,guild);
        const hullFlight = HULL_FLIGHT_STATS[hullId ?? shipVariantForRole(role)] ?? HULL_FLIGHT_STATS.talon;
        const ship = {
            id: `ship-${index}`,
            hullId, variant: SHIPS[hullId]?.variant ?? hullId, livery: fleetOptions.livery,
            name: shipName,
            recognitionName: legacyName,
            // An independent seeded draw keeps the portrait random per pilot
            // without changing the ship, pilot or combat RNG streams.
            portraitIndex: Math.floor(seededRandom(`${this.save.world.seed}:encounter-portrait:${faction}:${missionId ?? 'ambient'}:${legacyName}`)() * 6),
            role,
            faction, guild,
            position: [...position],
            velocity: tuple(direction.multiplyScalar(randomBetween(rng, 4, 12))),
            rotation: quatTuple(rotation),
            shield: maxShield,
            maxShield,
            hull: maxHull,
            maxHull,
            speed: hullFlight.speed,
            afterburnSpeed: hullFlight.afterburnSpeed,
            turnRate: hullFlight.turnRate,
            gunDamage: role === 'bounty' ? 10 : role === 'pirate' ? 7.5 : role === 'escort' ? 6.5 : role === 'patrol' ? 7 : 4,
            hostile: isHostile,
            // Reputation/bounty legality is the spawn's original status, not
            // the mutable hostile flag a civilian gains when defending itself.
            authorizedTarget: isHostile,
            // Transponder state: pirates and their escorts run dark (invisible
            // beyond the dark-detection line) — that's why they can surprise the
            // pilot from behind a rock. Warrants stay lit: a burned callsign can't
            // hide, which is exactly how the authorities found them. Civilians
            // and patrols squawk normally. The combat simulator keeps everyone
            // lit: the arena is about fighting, not sneaking.
            dark: !this.arena && faction==='pirates' && !missionId,
            bountyValue: faction==='pirates' ? (role==='bounty'?900:randomInt(rng,170,420)) : 0,
            // Hunters (pirates and their escorts) can roll an emergent mug when
            // they close on the player mid-lane (see shipAI.js). Patrols and
            // bounty hunters never shake anyone down.
            mugCapable: isHostile && faction==='pirates' && (role==='pirate'||role==='escort'),
            smuggling: false,
            fireCooldown: randomBetween(rng, 0.2, 0.8),
            missileCooldown: randomBetween(rng, 1, 3),
            shieldDelay: 0,
            evasiveUntil: 0,
            fleeing: false,
            jinkUntil: 0,
            jinkSign: 1,
            jinkStrength: 0.45,
            covering: false,
            coverPoint: undefined,
            coverHoldSince: 0,
            spawnTime: this.save.world.time,
            jumpArrivalAt: this.restoringFrigateEncounter ? undefined : this.save.world.time,
            lifetime: 0,
            arrivalSignatureUntil: !this.arena && (role === 'pirate' || role === 'escort' || role === 'bounty') ? this.save.world.time+12 : 0,
            missionId,
            attackPhase: 'approach',
            // Pass/reset range come from the pilot's temperament (timid keeps
            // distance, aggressive presses in) on top of the per-ship variance.
            passRange: (48 + rng() * 20) * pilot.passRangeMul,
            resetRange: (260 + rng() * 60) * pilot.resetRangeMul,
            passPhase: rng() * Math.PI * 2,
            pilot,
            aiRng,
            proxRng,
            recognizesPlayer,
            waryOfPlayer,
            scanned: false,
            surrendered: false,
            claimed: false,
            captured: false,
            poweredDown: false,
            saidRecognition: false,
            // Whether the pilot has already rolled (and possibly given) the
            // first-scan favor — one roll per ship, so re-scanning can't farm it.
            favorGiven: false,
            // Player-inflicted damage on a non-hostile ship, for the
            // accidental-fire escalation in damageShip.
            playerDamageTaken: 0,
            // Comms cadence: the first line lands a few seconds into a fight,
            // then every ~12-24s while engaged. The initial delay comes off the
            // spawn rng so it never perturbs the in-flight aiRng roll stream.
            nextLineAt: this.save.world.time + 2 + rng() * 5,
            // Search AI transient state: the active search (see updateSearchAI),
            // the give-up cooldown that gates fresh triggers, the catch cooldown
            // that spaces re-dings, whether the ship had the player resolved
            // last frame (the vanished-signal trigger), and the travel-AI hold
            // flag that keeps a searching ship on its sweep point instead of
            // re-rolling a route.
            search: undefined,
            searchCooldownUntil: 0,
            catchCooldownUntil: 0,
            resolvedPlayerLast: Boolean(this.arena && !this.arena.observer),
            lastResolvedPlayer: this.arena && !this.arena.observer ? [...this.save.player.position] : undefined,
            searchHold: false,
            // Sensor awareness is staged and directional: this ship may know
            // about the player before the player resolves it, or vice versa.
            playerAwareness: this.arena ? 1 : 0,
            playerSensorAwareness: this.arena ? 1 : 0,
            playerIdentified: Boolean(this.arena),
            identifiedByPlayer: Boolean(this.arena),
            emissionHeat: 0,
            playerLockOccludedUntil: undefined,
            inspection: undefined,
            // A stable per-ship roll gives clean, identified traffic a small
            // chance of a routine check. It is independent of actual cargo,
            // so patrols never gain supernatural contraband knowledge.
            routineInspectionDue: faction === 'concord' && role === 'patrol'
                && seededRandom(`${this.save.world.seed}:routine-inspection:${index}`)() < 0.22,
            routineInspectionDone: false,
        };
        const parked = fleetOptions.parkedFighter;
        ship.combatFit = parked?.combatFit ?? createEnemyLoadout(ship, index);
        // Live hulls and controlled duels use the same durability. Tutorials
        // and capital spawners explicitly replace these values afterwards.
        if (parked?.combatFit) {
            ship.equipmentRecords=parked.equipmentRecords;
            ship.lootKey=parked.lootKey;
            for(const {item} of ship.equipmentRecords??[])registerInventoryDefinitions({items:{[item.id]:item}});
        } else if(!this.restoringFrigateEncounter)equipCareerItems(this,ship,{tutorialMiningPirate:fleetOptions.tutorialEncounter==='mining'});
        ship.maxShield=ship.shield=ship.combatFit.stats.shield;
        ship.maxHull=ship.hull=ship.combatFit.stats.hull;
        ship.combatFit.resources.shield=ship.maxShield;
        ship.energy = ship.combatFit.stats.energyCapacity;
        // Task layer: what this ship wants (trade, patrol, mine, salvage, hunt).
        // The dead aiState field this replaces was never read — the hierarchy
        // in shipAI.js drives the dispatch now. Tasks are transient per-ship
        // state (ships are never persisted) and every roll rides the ship's own
        // route stream, so headless probes stay deterministic.
        ship.task = createTask(ship, this);
        // A civilian freighter flies with a real hold: it ejects on death and
        // softens the destination market when its trade task delivers (see
        // shipAI.rollNpcCargo / economy.deliverCargo).
        if (role === 'trader' || role === 'miner')
            ship.cargo = rollNpcCargo(ship, this);
        ship.voiceSeed=fleetOptions.voiceSeed ?? spawnSeed;
        ship.voiceGroup=fleetOptions.voiceGroup;
        ship.voiceId=fleetOptions.voiceId ?? voiceFor(ship);
        if(ship.voiceId)this.voice?.pilot(ship.voiceId);
        this.ships.push(ship);
        return ship;
    }
    // Traffic generation replays an entry at the same system and authored spawn
    // coordinates after a reload. Only damaged or claimed hulls need a record.
    checkpointCorvette(ship) {
        if (ship.schedule) checkpointSailingCargo(this,ship);
        const key = ship.capitalSpawnKey;
        if (!key || this.arena || (ship.schedule && ship.hull === -1)) return;
        const world = this.save.world;
        if (ship.captured || ship.hull <= 0) {
            (world.capitalTraffic ??= {})[key] = {retired:true,sailingDeparture:ship.sailingDeparture};
            return;
        }
        const mounts = capitalHull(ship).mounts;
        if (!world.capitalTraffic?.[key] && ship.hull >= ship.maxHull && ship.shield >= ship.maxShield
            && !ship.lostDroneBays && !mounts.some(m => ship.capitalMountHull[m.index] < m.hull)) return;
        const ledger = world.capitalTraffic ??= {};
        const record = ledger[key] ??= {};
        if (ship.sailingDeparture !== undefined) record.sailingDeparture = ship.sailingDeparture;
        record.mounts = ship.capitalMountHull;
        if(ship.variant==='picket')record.picketLayout=2;
        record.lostDroneBays = ship.lostDroneBays;
        record.missingPods = ship.missingPods ?? 0;
        if(ship.ecmStoppedAt!==undefined)record.ecmStoppedAt=ship.ecmStoppedAt;
        record.hull = ship.hull;
        record.shield = ship.shield;
        record.cargo = ship.cargo;
        record.surrendered = ship.surrendered;
        record.poweredDown = ship.poweredDown;
        record.fleeing = ship.fleeing;
    }
    spawnCorvette(variant,position,traffic=false,pilotOverride){
        return this.spawnTrafficCapital(variant,position,traffic,pilotOverride);
    }
    spawnTrafficCapital(variant,position,traffic=false,pilotOverride){
        const spec=TRAFFIC_HULLS[variant];if(!spec)return;
        const origin=position??this.tmpD.set(0,0,-800).applyQuaternion(this.tmpQ.fromArray(this.save.player.rotation)).add(this.tmpE.fromArray(this.save.player.position)).toArray();
        const sailing = typeof traffic === 'object' ? traffic : undefined;
        const key = !traffic || this.arena ? undefined : sailing?.key ?? [this.save.player.systemId,variant,...origin].join(':');
        const checkpointGroup=key&&!sailing&&(spec.capitalClass==='frigate'||spec.role==='patrol');
        if(checkpointGroup){
            if(!this.frigateTrafficReady&&this.save.world.frigateEncounter?.members.some(member=>member.state.capitalSpawnKey===key))
                restoreFrigateEncounter(this);
            const existing=this.ships.find(actor=>actor.capitalSpawnKey===key&&actor.hull>0);
            if(existing)return existing;
        }
        let saved = key && this.save.world.capitalTraffic?.[key];
        if (sailing && saved && saved.sailingDeparture !== sailing.departure) {
            delete this.save.world.capitalTraffic[key];
            saved = undefined;
        }
        if (saved?.retired) return;
        const ship=this.spawnShip(spec.role,origin,undefined,spec.name,pilotOverride,{faction:spec.faction,voiceGroup:spec.role==='trader'?'stock-convoy':undefined});
        ship.variant=variant;ship.capitalClass=spec.capitalClass??'corvette';ship.cargoHolds=spec.cargoHolds;ship.velocity.fill(0);ship.dark=false;ship.smuggling=false;
        equipCorvette(ship);
        if(!this.restoringFrigateEncounter)equipCapitalLoot(this,ship);
        if(checkpointGroup){ship.frigateEncounterId=ship.id;this.frigateTrafficReady=true;}
        ship.capitalSpawnKey = key;
        if (sailing) ship.sailingDeparture = sailing.departure;
        if (saved) {
            ship.capitalMountHull = [...saved.mounts];
            restoreHeimdallLasers(ship);
            ship.missingPods = saved.missingPods;
            restoreRookeryBays(ship);
            if(variant==='picket'){
                ship.capitalMountHull=restorePicketMounts(ship.capitalMountHull,saved.picketLayout);
                ship.ecmStoppedAt=saved.ecmStoppedAt;
            }
            ship.repairDronesHeld=capitalHull(ship).mounts.some(m=>m.kind==='hangar'&&!ship.capitalMountHull[m.index]);
            ship.lostDroneBays=saved.lostDroneBays;
            if (ship.missingPods) ship.collisionVariant = capitalCollisionVariant(ship.variant,ship.missingPods);
            ship.hull = saved.hull;
            ship.shield = saved.shield;
            ship.cargo = {...saved.cargo};
            applyCapitalSubsystemEffects(ship);
            if (saved.surrendered) {
                ship.surrendered = true;
                ship.hostile = false;
                ship.targetId = undefined;
                ship.poweredDown = saved.poweredDown;
                ship.fleeing = saved.fleeing;
            }
        }
        this.prepareCapitalSections(ship);
        // The hull model streams from syncShips once it is within range or
        // targeted (render.js GLB_FETCH_*); Arena preloads its level's hulls.
        return ship;
    }
    prepareCapitalSections(ship){
        queueCapitalSections(this,ship,ship.variant,npcShipScaleForVariant(ship.variant));
    }
    corvetteSubsystemDestroyed(ship,index){
        const m=capitalHull(ship).mounts[index];
        if(m.kind==='engine'&&ship.cargoHolds&&ship.engineThrust===0&&ship.hull>0&&!this.arena&&!ship.surrendered)
            this.surrenderShip(ship,{action:'down'});
        if(m.kind==='hangar')ship.repairDronesHeld=true;
        if(m.kind!=='pod'&&!m.partBit)return;
        const bit=m.partBit??1<<Number(m.node.slice(4));
        if(ship.missingPods&bit)return;
        ship.missingPods=(ship.missingPods??0)|bit;
        ship.collisionVariant=capitalCollisionVariant(ship.variant,ship.missingPods);
        this.prepareCapitalSections(ship);
        if(m.kind==='emitter'){
            ship.ecmStoppedAt=this.save.world.time;
            this.playWorldSound?.('ecm-collapse',1,...ship.position);
            return;
        }
        this.renderer.detachCargoPod?.(ship,m);
        if(this.arena||!ship.cargoHolds)return;
        // Assign any indivisible units to the earliest intact holds. The same
        // pod carries the same share regardless of the order in which others detach.
        let remaining=1,rank=0;
        for(const part of capitalHull(ship).mounts){
            if(part.kind!==m.kind||ship.capitalMountHull[part.index]<=0)continue;
            remaining++;
            if(part.index<index)rank++;
        }
        const origin=capitalMountPosition(ship,index,this.tmpD).toArray();
        for(const [commodity,qty] of Object.entries(ship.cargo??{})){
            if(!COMMODITIES[commodity]||qty<=0)continue;
            const amount=Math.floor(qty/remaining)+(rank<qty%remaining?1:0);
            if(amount){ship.cargo[commodity]-=amount;this.spawnPickup(commodity,origin,'combat',amount);}
        }
    }
    spawnCapitalShip(variant, position, homeId, name, pilotOverride) {
        if(TRAFFIC_HULLS[variant])return this.spawnTrafficCapital(variant,position,false,pilotOverride);
        const capitalClass = CAPITAL_CLASS_BY_VARIANT[variant];
        const profile = CAPITAL_SHIP_STATS[capitalClass];
        if (!profile)
            throw new Error(`Unknown Concord capital variant: ${variant}`);
        const ship = this.spawnShip('patrol', position, undefined, name, pilotOverride??{ tier: 'ace', temperament: 'steady' });
        const flight = HULL_FLIGHT_STATS[variant];
        ship.variant = variant;
        ship.capitalClass = capitalClass;
        ship.capitalHome = homeId;
        ship.speed = flight.speed;
        ship.afterburnSpeed = 0;
        ship.turnRate = flight.turnRate;
        ship.velocity[0] = 0;
        ship.velocity[1] = 0;
        ship.velocity[2] = 0;
        ship.maxShield = profile.maxShield;
        ship.shield = ship.maxShield;
        ship.maxHull = profile.maxHull;
        ship.hull = ship.maxHull;
        ship.shieldRegen = profile.shieldRegen;
        ship.gunDamage = profile.gunDamage;
        ship.fireInterval = profile.fireInterval;
        ship.fireRange = profile.fireRange;
        ship.muzzleOffset = profile.muzzleOffset;
        ship.projectileLife = profile.projectileLife;
        ship.projectileVisualScale = profile.projectileVisualScale;
        ship.passRange = profile.passRange;
        ship.resetRange = profile.resetRange;
        ship.patrolAnchor = [...position];
        ship.patrolRadiusMin = profile.patrolRadiusMin;
        ship.patrolRadiusMax = profile.patrolRadiusMax;
        ship.patrolVertical = profile.patrolVertical;
        ship.noSurrender = true;
        ship.dark = false;
        ship.bountyValue = 0;
        ship.mugCapable = false;
        ship.fireCooldown = profile.fireCooldown;
        rebasePatrolTask(ship, this, homeId);
        if(capitalClass==='frigate')equipFrigate(ship);
        if(capitalClass==='cruiser')equipCruiser(ship);
        equipCapitalLoot(this,ship);
        this.prepareCapitalSections(ship);
        // The model streams from syncShips within 6 km or when targeted; the
        // correctly scaled voxel silhouette covers the load window.
        return ship;
    }
    alertPatrols(position) {
        for (const patrol of this.ships.filter((entry) => entry.role === 'patrol' && entry.hull > 0)) {
            // A patrol only turns hostile if it actually saw the incident: close
            // enough and with a clear line of sight to the ship that was hit.
            const witnessRange = CAPITAL_SHIP_STATS[patrol.capitalClass]?.witnessRange ?? 320;
            if (vec(patrol.position).distanceTo(vec(position)) < witnessRange && this.canSee(patrol.position, position, false)) {
                patrol.hostile = true;
                patrol.targetId = 'player';
                patrol.playerAwareness = 1;
                patrol.lastResolvedPlayer = [...this.save.player.position];
                if (this.playerIdentityBroadcasting())
                    patrol.playerIdentified = true;
                this.clearPatrolInspection(patrol, 0);
            }
        }
    }
    updateDiscovery() {
        if (this.arena)
            return;
        const player = this.save.player;
        for (const id of this.currentNavLocationIds()) {
            const location = LOCATIONS[id];
            const discoveryRadius = location.radius + (location.kind === 'planet' ? 160 : 120);
            if (Math.sqrt(tupleDistanceSq(player.position, location.position)) <= discoveryRadius && !player.discovered.includes(id)) {
                player.discovered.push(id);
                if (unresolvedSignal(this.save, location)) continue;
                this.ui.pushSensor(t('NAV DISCOVERY: {name}', { name: location.name }), 'success', 4600, t('NEW LOCATION'));
                this.audio.play('discovery');
            }
        }
    }
    cleanupEntities() {
        for (let index = this.projectiles.length - 1; index >= 0; index -= 1) {
            if (this.projectiles[index].life <= 0) {
                const projectile = this.projectiles[index];
                this.pdcAssignments?.delete(projectile.id);
                const target = projectile.targetMissile;
                if (target) {
                    const assignment = this.pdcAssignments?.get(target.id);
                    // An older round must not release a newer defender's shot.
                    if (assignment?.round === projectile) this.pdcAssignments.delete(target.id);
                }
                this.projStore.free(projectile.slot);
                this.projectiles.splice(index, 1);
            }
        }
        if (this.pdcAssignments) for (const [id, assignment] of this.pdcAssignments) {
            if (!(assignment?.until > this.save.world.time)
                || (assignment.round && !(assignment.round.life > 0))) this.pdcAssignments.delete(id);
        }
        for (let index = this.pickups.length - 1; index >= 0; index -= 1) {
            if (this.pickups[index].life <= 0) {
                this.pickupStore.free(this.pickups[index].slot);
                this.pickups.splice(index, 1);
            }
        }
        for (let index = this.ships.length - 1; index >= 0; index -= 1) {
            if (this.ships[index].hull < 0 || (this.ships[index].hull === 0 && this.ships[index].lifetime > 1.3)) {
                if(!this.ships[index].lootResolved)for(const {item} of this.ships[index].equipmentRecords??[])forgetEquipmentDefinition(item.id);
                this.pdcDefenseChannels?.delete(this.ships[index].id);
                this.ships.splice(index, 1);
            }
        }
    }
    getWorldZone(position = this.save.player.position) {
        // Accept both tuple arrays (ship spawns pass encounterPosition tuples)
        // and THREE.Vector3 (player paths) so spawnThreat never crashes on a
        // bare array when a jump/encounter spawns inside a field.
        const p = Array.isArray(position) ? vec(position) : position;
        const active = LOCATIONS[this.careerLocationAt(p)];
        if ((active?.kind === 'field' || active?.kind === 'rings') && p.distanceTo(vec(active.position)) < active.radius)
            return 'asteroid-field';
        if (active?.kind === 'graveyard' && p.distanceTo(vec(active.position)) < active.radius)
            return 'graveyard';
        const dockLocation = this.currentDockLocationIds().find((id) => id === this.activeInstanceId);
        if (dockLocation && p.distanceTo(vec(LOCATIONS[dockLocation].position)) < (LOCATIONS[dockLocation].dockRadius ?? 60) + 50)
            return 'near-location';
        return 'open';
    }
    hostilesNear(position, radius) {
        return this.ships.some((ship) => ship.hostile && ship.hull > 0 && position.distanceTo(vec(ship.position)) < radius);
    }
    // Hostiles the player can actually resolve near a position: lit ships at the
    // sensor horizon, dark ones only inside the dark-detection line. The
    // hyperdrive block and the autopilot break both ride this, so an unseen
    // dark pirate can't pin a dark pilot in place — they only stop you when
    // you can see them.
    hostilesVisibleNear(position, radius) {
        return this.ships.some((ship) => ship.hostile && ship.hull > 0 && position.distanceTo(vec(ship.position)) < radius && this.playerSeesShip(ship));
    }
    // Identity and emissions are deliberately separate. A beam, hot drive, or
    // gun burst can reveal where a dark ship is without telling the observer
    // who owns it.
    playerIdentityBroadcasting() {
        return this.save.player.transponder !== false;
    }
    // Kept as a compatibility seam for older probes/callers. "Broadcasting"
    // now means identity broadcast only; physical detection uses the signature
    // methods below.
    playerBroadcasting() {
        return this.playerIdentityBroadcasting();
    }
    updatePlayerSignature(dt) {
        this.playerDriveHeat = stepDriveHeat(this.playerDriveHeat, this.save.player.throttle, this.afterburning || this.autopilot, dt);
        this.playerEmissionHeat = stepEmissionHeat(this.playerEmissionHeat, dt);
    }
    addPlayerEmission(amount) {
        if(inGas(this,this.save.player.position))this.veilNoiseAt=this.save.world.time;
        this.playerEmissionHeat = addEmissionHeat(this.playerEmissionHeat, amount);
    }
    playerPhysicalSignatureRange() {
        const stats = this.playerStats();
        const hullDamage = stats.hull > 0 ? 1 - clamp(this.save.player.hull / stats.hull, 0, 1) : 0;
        const active = LOCATIONS[this.activeInstanceId];
        const player = this.save.player.position;
        let environmentMask = 1;
        if (active?.kind === 'field' || active?.kind === 'rings' || active?.kind === 'graveyard') {
            const dx = player[0] - active.position[0];
            const dy = player[1] - active.position[1];
            const dz = player[2] - active.position[2];
            if (dx * dx + dy * dy + dz * dz < active.radius * active.radius)
                environmentMask = 0.84;
        }
        return physicalSignatureRangeValues(
            playerShipVariant(this.save.player.shipId),
            this.playerDriveHeat,
            this.playerEmissionHeat,
            this.utilityActive,
            this.autopilot || Boolean(this.galaxyJump),
            hullDamage,
            environmentMask,
            NPC_SENSOR_RANGE,
        );
    }
    playerExposureRange(light = dockLight(this,this.save.player.position)) {
        return dockSensorRange(light,this.playerIdentityBroadcasting() ? NPC_SENSOR_RANGE : this.playerPhysicalSignatureRange());
    }
    raiseLocalSecurityAlert(seconds) {
        const systemId = this.save.player.systemId;
        if (this.localSecurityAlertSystemId !== systemId) {
            this.localSecurityAlertSystemId = systemId;
            this.localSecurityAlertUntil = 0;
        }
        this.localSecurityAlertUntil = Math.max(this.localSecurityAlertUntil, this.save.world.time + Math.max(0, seconds));
    }
    localSecurityAlertActive() {
        return this.localSecurityAlertSystemId === this.save.player.systemId
            && this.save.world.time < this.localSecurityAlertUntil;
    }
    stealthHudStatus() {
        const patrol = this.playerInspectionPatrol();
        if (patrol?.inspection) {
            const inspection = patrol.inspection;
            if (inspection.phase === 'scan') {
                const percent = Math.round(clamp(inspection.scanProgress / PATROL_INSPECTION_SCAN_SECONDS, 0, 1) * 100);
                return { label: t('INSPECTION · {percent}%', { percent }), tone: 'warning' };
            }
            if (inspection.phase === 'pursuit')
                return { label: t('PURSUIT · EVADE'), tone: 'danger' };
            return { label: t('PATROL · ID + SLOW'), tone: 'warning' };
        }
        let awareness = 0;
        let identified = false;
        for (const ship of this.ships) {
            if (ship.hull <= 0)
                continue;
            if ((ship.playerAwareness ?? 0) > awareness) {
                awareness = ship.playerAwareness ?? 0;
                identified = Boolean(ship.playerIdentified);
            }
        }
        const state = awarenessState(awareness);
        if (state === 'identified' || state === 'tracked')
            return { label: identified ? t('TRACKED · KNOWN') : t('TRACKED · UNKNOWN'), tone: 'danger' };
        if (state === 'contact')
            return { label: t('WEAK SIGNAL'), tone: 'warning' };
        if (this.localSecurityAlertActive())
            return { label: t('LOCAL ALERT'), tone: 'warning' };
        return { label: t('NO ACTIVE TRACKS'), tone: 'clear' };
    }
    playerVisibilityFraction() {
        const stats = this.playerStats();
        return clamp(this.playerExposureRange() / stats.radarRange, 0.05, 1);
    }
    // Generic dark NPC fallback for legacy NPC-to-NPC sight checks.
    darkVisibilityRange(speed, maxSpeed) {
        return npcPhysicalSignatureRangeValues('talon', speed, maxSpeed, 0, false, NPC_SENSOR_RANGE);
    }
    // Can an observer's sensors resolve a target? A broadcasting target is
    // visible at the observer's standard sensor range (NPC_SENSOR_RANGE for
    // NPCs); a dark one only inside its speed-scaled dark band (the target's
    // speed and max speed decide how far its dark signature carries). Rocks and
    // wreckage block the line of sight either way. Positions may arrive as
    // tuples or THREE.Vector3 (patrol targeting passes ship tuples, chatter
    // passes scratch vectors), so both are normalized here.
    canSee(observerPosition, targetPosition, targetDark, targetSpeed = 0, targetMaxSpeed = 1) {
        if(this.activeInstanceId==='thunderhead-deck' && (radarOffline(this,observerPosition)||hiddenByCloud(observerPosition,targetPosition,this.deckWeather)))return false;
        // Radar scratch: safe in the sim path because HUD runs after.
        const observer = Array.isArray(observerPosition) ? vec(observerPosition, this.tmpRadarPlayer) : observerPosition;
        const target = Array.isArray(targetPosition) ? vec(targetPosition, this.tmpRadarPos) : targetPosition;
        const distance = observer.distanceTo(target);
        const range = dockSensorRange(dockLight(this,target),targetDark ? this.darkVisibilityRange(targetSpeed, targetMaxSpeed) : NPC_SENSOR_RANGE) * (this.activeInstanceId==='thunderhead-deck'?sensorFactor(observer,target,this.deckWeather):1);
        if (distance > range || inGas(this,observer) && distance>radarLimit)
            return false;
        return !this.lineBlocked(observer, target);
    }
    // Compatibility values for older debug probes. Player detection itself is
    // awareness/signature based and never derives heat from coasting speed.
    playerSensorArgs() {
        const v = this.save.player.velocity;
        return [Math.hypot(v[0], v[1], v[2]), this.playerStats().maxSpeed];
    }
    // How far a locked ship stays tracked: its own sensor ceiling (the radar
    // disc's 1.45x horizon for lit ships) or the visual-lock range for dark
    // ones. A lock never outlives what the dish can actually draw, and the
    // visual-lock floor (1000 km) is what keeps a dark target readable past
    // its speed band. Shared by the radar, the nav map, the target monitor
    // and the per-frame lock keeper so every view agrees on where a lock dies.
    lockTrackedRange(ship) {
        if(this.activeInstanceId==='thunderhead-deck'){
            if(radarOffline(this,this.save.player))return 0;
            const factor=playerSensorFactor(this,ship);
            return ship.deckHidden?300:(ship.dark?VISUAL_LOCK_RANGE:Math.max(this.playerStats().radarRange*1.45,VISUAL_LOCK_RANGE))*factor;
        }
        if(inGas(this,this.save.player.position))return VISUAL_LOCK_RANGE;
        const normal=ship.dark ? VISUAL_LOCK_RANGE : Math.max(this.playerStats().radarRange * 1.45, VISUAL_LOCK_RANGE);
        return dockSensorRange(dockLight(this,ship.position),normal);
    }
    shipTracksPlayer(ship) {
        return Boolean(this.arena?.observer || !ship.playerTrackOccluded && (ship.playerAwareness ?? 0) >= SENSOR_TRACK_THRESHOLD);
    }
    shipContactsPlayer(ship) {
        return Boolean(this.arena || (ship.playerAwareness ?? 0) >= SENSOR_CONTACT_THRESHOLD);
    }
    playerTracksShip(ship) {
        return Boolean(this.arena || ship.id === this.save.player.currentTargetId || (ship.playerSensorAwareness ?? 0) >= SENSOR_TRACK_THRESHOLD);
    }
    // A pilot can cycle or reacquire a ship throughout the same horizon that holds a lock.
    visualVeilTrack(ship) {
        const a=this.tmpRadarPlayer.fromArray(this.save.player.position), b=this.tmpRadarPos.fromArray(ship.position);
        return !ship.jumpPursuit && a.distanceToSquared(b)<=VISUAL_LOCK_RANGE**2 && !this.lineBlocked(a,b,ship.id);
    }
    canTargetShip(ship) {
        if(inGas(this,this.save.player.position) && tupleDistanceSq(ship.position,this.save.player.position)>radarLimit**2)return false;
        return this.playerSeesShip(ship, this.lockTrackedRange(ship));
    }
    playerSeesShip(ship, range) {
        if(ship.jumpPursuit)return false;
        const player = vec(this.save.player.position, this.tmpRadarPlayer);
        const locked = ship.id === this.save.player.currentTargetId;
        const shipPos = this.tmpRadarPos.set(ship.position[0], ship.position[1], ship.position[2]);
        const distance = player.distanceTo(shipPos);
        if (locked) range = this.lockTrackedRange(ship);
        else range = dockSensorRange(dockLight(this,shipPos),range ?? Math.min(this.playerStats().radarRange, this.lockTrackedRange(ship)));
        if (distance > range)
            return false;
        if (locked)
            return this.save.world.time < (ship.playerLockOccludedUntil ?? Infinity);
        return this.playerTracksShip(ship) && !this.lineBlocked(player, shipPos, ship.id);
    }
    clearStationLandingGuidance() {
        if (this.stationLandingBeaconId || this.stationLandingClearanceId || this.stationLandingGuideId)
            this.renderer?.setLandingGuide?.(null);
        this.stationLandingGuideId = undefined;
        this.stationLandingBerth = undefined;
        this.stationLandingBerths = undefined;
        this.stationLandingCollider = undefined;
        this.stationLandingHull = undefined;
        this.stationLandingBeaconId = undefined;
        this.stationLandingClearanceId = undefined;
        this.stationLandingClearanceGranted = undefined;
        this.stationLandingNoticeId = undefined;
        this.stationLandingNoticeGranted = undefined;
    }
    stationTransitData(id) {
        const extents=this.playerHullExtents(),height=extents[1];
        const berths=fittedPlayerBerths(id,playerShipVariant(this.save.player.shipId),this.renderer?.stationColliders?.get(id));
        const berth=berths.find(b=>b.padIndex===(this.save.player.stationPadIndex??0))??berths[0]??playerBerth(id,height);
        const traffic = LOCATIONS[id]?.stationTemplate && this.ships?.filter(ship =>
            ship.hull > 0 && ship.stationDock?.id === id && ship.stationDock.phase === 'docked').map(ship => ({
            variant: ship.variant, faction: ship.faction, position: [...ship.position], rotation: [...ship.rotation],
        }));
        return {berth,height,extents,worldSeed:this.save.world.seed,traffic};
    }
    updateStationLandingGuidance() {
        const player=this.save.player,id=player.currentTargetId,location=LOCATIONS[id];
        if(this.arena||player.dockedAt||this.deathTimer>0||this.playerDocking||!location||location.kind!=='station'||location.systemId!==player.systemId||stationSurfaceDistance(id,player.position)>STATION_LANDING_BEACON_RANGE){this.clearStationLandingGuidance();return;}
        this.stationLandingBeaconId=id;
        const close=stationSurfaceDistance(id,player.position)<=STATION_LANDING_CLEARANCE_RANGE;
        this.stationLandingClearanceId=close?id:undefined;
        this.stationLandingClearanceGranted=close&&!(player.transponder===false&&this.darkDockPolicy(id)==='deny');
        // The film handles the final route. Do not display manual pad/runway
        // guidance over the cockpit or require a particular berth approach.
        this.stationLandingGuideId=undefined;
        this.renderer.setLandingGuide?.(null);
    }
    // Returns cached effective ship stats. Equipment and shipId only change
    // at dock, so the cache is valid for the entire flight. Replaces ~10
    // getEffectiveShipStats() calls per frame that each allocated a new
    // 15-key object. Call _invalidateStats() on equipment/ship changes.
    playerStats() {
        if (this.save.player.raceReturn) return this._raceStats ??= {...getEffectiveShipStats(this.save.player),...raceHull(this.save.player.shipId)};
        if (this._statsDirty || !this._cachedStats) {
            this._cachedStats = getEffectiveShipStats(this.save.player);
            this._statsDirty = false;
        }
        return this._cachedStats;
    }
    flightLoadScale(knownCargoMass) {
        if(this.save.player.raceReturn)return 1;
        const player = this.save.player;
        const capacity = this.playerStats().cargo;
        if (capacity <= 0)
            return 1;
        return 1 - 0.10 * clamp((knownCargoMass ?? cargoMass(player)) / capacity, 0, 1);
    }
    combatCalmFactor() {
        // Ramp from 0 right after a fight back to 1 over COMBAT_CALM_SECONDS.
        return clamp((this.save.world.time - this.lastCombatAt) / COMBAT_CALM_SECONDS, 0, 1);
    }
    combatEncounterScale() {
        if (isTutorialGuided(this.save)) return 0;
        return 0.3 + 0.7 * this.combatCalmFactor();
    }
    autoDockCheck() {
        if(this.save.player.raceReturn)return;
        if(this.arena)return;
        if (this.save.player.dockedAt || this.deathTimer > 0 || this.playerDocking)
            return;
        const candidate = this.dockCandidate();
        if (!candidate)
            return;
        // Entering a landing zone is not consent to land. The pilot must have
        // this exact location locked; a permanent nav vector or another active
        // target never counts as landing clearance.
        if (this.save.player.currentTargetId !== candidate)
            return;
        const station = LOCATIONS[candidate]?.kind === 'station';
        if (station && (this.stationLandingClearanceId !== candidate
            || !this.stationLandingClearanceGranted))
            return;
        // A dark ship lands like anyone else — the syndicate collects its fee
        // as a starting card on the concourse (pay or launch back out), so the
        // approach itself is never blocked.
        const velocity = this.save.player.velocity;
        const speed = Math.hypot(velocity[0], velocity[1], velocity[2]);
        if (speed > AUTO_DOCK_SPEED)
            return;

        if (this.save.player.transponder === false && this.darkDockPolicy(candidate) === 'deny') {
            if (!station) this.setMonitorStatus(t('DOCKING DENIED · TRANSPONDER REQUIRED'), 1200);
            return;
        }
        this.dockAt(candidate);
    }
    darkDockPolicy(locationId) {
        const faction = LOCATIONS[locationId]?.faction;
        if (faction === 'concord')
            return 'open';
        if (faction === 'independents' || faction === 'pirates')
            return 'syndicate';
        return 'open';
    }
    // An unlicensed arrival: the station lets the dark ship land, then the
    // concourse opens on a payment card — the pilot either pays the berth fee
    // or launches back into space. The pending fee is recorded at landing (see
    // dockAt) and collected by paySyndicateBerth, so the approach is never
    // blocked and the fee can't be dodged by docking.
    beginDarkArrival(locationId) {
        this.save.world.syndicatePending = {
            locationId,
            fee: this.syndicateFee(),
            at: this.save.world.time,
        };
    }
    // The concourse card's PAY button: collect the pending berth fee (flat fee
    // plus the cargo cut), bank it into the dock's underworld ledger, and stamp
    // the visit receipt. Refuses when the pilot can't cover the fee — the only
    // way out then is launching back into space.
    paySyndicateBerth() {
        const pending = this.save.world.syndicatePending;
        if (!pending || pending.locationId !== this.save.player.dockedAt)
            return false;
        const fee = pending.fee;
        if (this.save.player.credits < fee) {
            this.ui.showToast(t('The syndicate wants {credits} — not enough credits.', { credits: formatCredits(fee) }), 'warning', 4600);
            this.audio.play('deny');
            return false;
        }
        this.save.player.credits -= fee;
        recordSortieCredit(this.save, -fee, 'fees');
        const underworld = this.save.world.underworld ?? (this.save.world.underworld = {});
        underworld[pending.locationId] = (underworld[pending.locationId] ?? 0) + fee;
        // The berth's receipt: the dock screen shows this saved message for the
        // whole visit (see renderDockNotice) so the pilot knows what the berth
        // cost, and the ledger itself remembers every cr paid at this dock.
        this.save.world.syndicateArrival = { locationId: pending.locationId, fee, at: this.save.world.time };
        delete this.save.world.syndicatePending;
        this.ui.pushEvent(t('Syndicate berth paid: {credits}.', { credits: formatCredits(fee) }), 'warning', 4200);
        this.audio.play('purchase');
        this.persistSave();
        // Re-render the dock so the payment card leaves and the receipt notice
        // takes its place.
        this.ui.showDock?.(this.save, pending.locationId);
        return true;
    }
    // The syndicate berth's price for an unlicensed arrival: a flat handling
    // fee plus a cut of everything in the hold (loose cargo and sealed goods).
    syndicateFee() {
        return SYNDICATE_FEE_FLAT + Math.round(this.holdWorth() * SYNDICATE_FEE_RATE);
    }
    // The local syndicate's ledger at this dock has crossed the favor line: the
    // fixer opens the smuggler's den to the pilot who paid for it. Paid fees
    // are the favor — no separate counter, the ledger remembers.
    denUnlockedAt(locationId) {
        return (this.save.world.underworld?.[locationId] ?? 0) >= SYNDICATE_DEN_FAVOR;
    }
    addNearbyFlightBodies(position, range, active, obstacles) {
        if (this.arena) return;
        for (const body of flightBodies.get(this.save.player.systemId) ?? []) {
            if (body.id === active?.id) continue;
            if ((position.x-body.x)**2 + (position.y-body.y)**2 + (position.z-body.z)**2 <= (range+body.radius)**2)
                obstacles.push(body);
        }
    }
    activeDockObstacle() {
        // Every visibility ray checks the active dock. Fields and open space
        // have no dock radius, so they need no copy or search of the port list.
        const active = LOCATIONS[this.activeInstanceId];
        if (!active?.dockRadius && !(active?.bodyKind && active.kind === 'planet')) return;
        const location = LOCATIONS[active.surfaceHostId] ?? active;
        const dockLocation = location.id;
        return {
            id: dockLocation,
            x: location.position[0],
            y: location.position[1],
            z: location.position[2],
            radius: location.radius,
            losRadius: location.kind === 'planet' ? location.radius + 2 : location.radius * 0.73,
            collisionRadius: this.locationCollisionRadius(location),
            stationCollider: this.renderer?.stationColliders?.get(dockLocation),
        };
    }
    // The player's collision envelope follows the outfitted hull: the same
    // per-hull collisionRadius the NPCs use, so an Atlas bumps at its full
    // 2.9 reach while a Wayfarer slips through the same gaps at 1.3.
    playerCollisionRadius() {
        if(this.save.player.raceReturn)return NPC_HULL_FLIGHT_STATS[playerShipVariant(this.save.player.shipId)].collisionRadius;
        return HULL_FLIGHT_STATS[playerShipVariant(this.save.player.shipId)]?.collisionRadius ?? PLAYER_RADIUS;
    }
    // Conservative query/landing bounds, measured from the current baked GLB.
    // Narrowphase uses the fitted solid cells, never this enclosing envelope.
    playerHullScale(){return this.save.player.raceReturn?npcShipScaleForVariant(playerShipVariant(this.save.player.shipId)):PLAYER_CONTACT_SCALE;}
    playerHullExtents() {
        if(this.save.player.raceReturn)return NPC_HULL_FLIGHT_STATS[playerShipVariant(this.save.player.shipId)].hullHalfExtents;
        // The player's collision envelope is the GLB hull scaled by the
        // small contact tolerance. Weapon hits use the full fitted surface.
        // NPCs use npcHullExtents (full
        // hull) instead.
        return PLAYER_HULL_EXTENTS[playerShipVariant(this.save.player.shipId)] ?? PLAYER_HULL_EXTENTS.kestrel;
    }
    npcHullExtents(ship) {
        return NPC_HULL_FLIGHT_STATS[npcFlightVariant(ship)]?.hullHalfExtents ?? NPC_HULL_FLIGHT_STATS.kestrel.hullHalfExtents;
    }

    // Entry/spawn clearance must cover the hull's longest reach, not the old
    // sphere radius, or a spawn could drop the Atlas's nose into a rock.
    playerSpawnClearance() {
        const hull = this.playerHullExtents();
        return SHIP_COLLIDERS[playerShipVariant(this.save.player.shipId)].radius*this.playerHullScale() + ENTRY_CLEARANCE;
    }
    pushEntryPosition(position, obstacle, preferredDirection) {
        if (!(this.tmpEntryQuaternion instanceof THREE.Quaternion))
            this.tmpEntryQuaternion = new THREE.Quaternion();
        if (!(this.tmpEntryInverseQuaternion instanceof THREE.Quaternion))
            this.tmpEntryInverseQuaternion = new THREE.Quaternion();
        this.tmpEntryLocal ??= new THREE.Vector3();
        this.tmpEntryLocalDirection ??= new THREE.Vector3();
        const clearance = this.playerSpawnClearance();
        if (obstacle.box) {
            const box = obstacle.box;
            this.tmpEntryQuaternion.set(box.qx, box.qy, box.qz, box.qw);
            this.tmpEntryInverseQuaternion.copy(this.tmpEntryQuaternion).invert();
            this.tmpEntryLocal.set(position.x - obstacle.x, position.y - obstacle.y, position.z - obstacle.z).applyQuaternion(this.tmpEntryInverseQuaternion);
            const hx = box.hx + clearance;
            const hy = box.hy + clearance;
            const hz = box.hz + clearance;
            if (Math.abs(this.tmpEntryLocal.x) > hx || Math.abs(this.tmpEntryLocal.y) > hy || Math.abs(this.tmpEntryLocal.z) > hz)
                return false;
            const penetrationX = hx - Math.abs(this.tmpEntryLocal.x);
            const penetrationY = hy - Math.abs(this.tmpEntryLocal.y);
            const penetrationZ = hz - Math.abs(this.tmpEntryLocal.z);
            this.tmpEntryLocalDirection.copy(preferredDirection).applyQuaternion(this.tmpEntryInverseQuaternion);
            if (penetrationX <= penetrationY && penetrationX <= penetrationZ)
                this.tmpEntryLocal.x = (Math.abs(this.tmpEntryLocal.x) > 0.001 ? Math.sign(this.tmpEntryLocal.x) : (this.tmpEntryLocalDirection.x < 0 ? -1 : 1)) * (hx + 0.08);
            else if (penetrationY <= penetrationZ)
                this.tmpEntryLocal.y = (Math.abs(this.tmpEntryLocal.y) > 0.001 ? Math.sign(this.tmpEntryLocal.y) : (this.tmpEntryLocalDirection.y < 0 ? -1 : 1)) * (hy + 0.08);
            else
                this.tmpEntryLocal.z = (Math.abs(this.tmpEntryLocal.z) > 0.001 ? Math.sign(this.tmpEntryLocal.z) : (this.tmpEntryLocalDirection.z < 0 ? -1 : 1)) * (hz + 0.08);
            this.tmpEntryLocal.applyQuaternion(this.tmpEntryQuaternion);
            position.set(obstacle.x, obstacle.y, obstacle.z).add(this.tmpEntryLocal);
            return true;
        }
        const dx = position.x - obstacle.x;
        const dy = position.y - obstacle.y;
        const dz = position.z - obstacle.z;
        const minimum = obstacle.collisionRadius + clearance;
        const distanceSq = dx * dx + dy * dy + dz * dz;
        if (distanceSq >= minimum * minimum)
            return false;
        if (distanceSq > 1e-8)
            this.tmpEntryNormal.set(dx, dy, dz).multiplyScalar(1 / Math.sqrt(distanceSq));
        else
            this.tmpEntryNormal.copy(preferredDirection);
        if (this.tmpEntryNormal.lengthSq() < 1e-8)
            this.tmpEntryNormal.set(0, 0, -1);
        position.set(obstacle.x, obstacle.y, obstacle.z).addScaledVector(this.tmpEntryNormal, minimum + 0.08);
        return true;
    }
    setFieldEntryPosition(position, instanceId, preferredDirection = FORWARD) {
        const location = LOCATIONS[instanceId];
        if (!location)
            return false;
        if (instanceId === 'mourning-line') {
            return this.setMourningEntryPosition(position, preferredDirection);
        }
        const direction = this.tmpEntryPreferredDirection.copy(preferredDirection ?? FORWARD);
        if (direction.lengthSq() < 1e-8)
            direction.copy(FORWARD);
        direction.normalize();
        const obstacles = this.activeFieldObstacles(instanceId);
        let entryRadius = hyperdriveArrivalRadius(location);
        // The configured radius is the normal cloud edge. Extend it only for
        // objects that actually cross this arrival ray; using the furthest
        // object anywhere in the field left every other approach floating far
        // outside the visible debris instead of dropping at its edge.
        const clearance = this.playerSpawnClearance();
        for (const obstacle of obstacles) {
            const dx = obstacle.x - location.position[0];
            const dy = obstacle.y - location.position[1];
            const dz = obstacle.z - location.position[2];
            const along = dx * direction.x + dy * direction.y + dz * direction.z;
            const distanceSq = dx * dx + dy * dy + dz * dz;
            const perpendicularSq = Math.max(0, distanceSq - along * along);
            const obstacleReach = obstacle.radius + clearance + 0.08;
            if (perpendicularSq > obstacleReach * obstacleReach)
                continue;
            entryRadius = Math.max(entryRadius, along + Math.sqrt(Math.max(0, obstacleReach * obstacleReach - perpendicularSq)));
        }
        position.set(location.position[0], location.position[1], location.position[2]).addScaledVector(direction, entryRadius);
        // Keep the exact oriented-box/sphere check as the final authority in
        // case a field generator ever produces geometry outside its bounds.
        this.ensurePlayerEntryClearance(position, instanceId, direction);
        return true;
    }
    setMourningEntryPosition(position, preferredDirection = FORWARD) {
        if (this.setTutorialSalvageEntryPosition(position, preferredDirection))
            return true;
        const location = LOCATIONS['mourning-line'];
        const landmark = GRAVEYARD_MODEL_WRECKS.find((wreck) => wreck.id === MOURNING_ARRIVAL_WRECK_ID);
        if (!location || !landmark)
            return this.setFieldArenaPosition(position, 'mourning-line');
        const outward = this.tmpEntryPreferredDirection.copy(preferredDirection ?? FORWARD);
        if (outward.lengthSq() < 1e-8)
            outward.copy(FORWARD);
        outward.normalize();
        const obstacles = this.activeFieldObstacles('mourning-line');
        this.tmpEntryAnchor.set(
            location.position[0] + landmark.local[0],
            location.position[1] + landmark.local[1],
            location.position[2] + landmark.local[2],
        );
        // Start just inside the conservative model envelope. Exact oriented
        // section boxes remain the authority, so short-side approaches can sit
        // closer while long-side approaches move outward only as far as needed.
        const firstDistance = landmark.clearanceRadius * 0.85;
        for (let step = 0; step <= MOURNING_ARRIVAL_STEPS; step += 1) {
            this.tmpEntryCandidate.copy(this.tmpEntryAnchor).addScaledVector(outward, firstDistance + step * MOURNING_ARRIVAL_STEP);
            if (this.entryPositionClear(this.tmpEntryCandidate, obstacles, ARENA_FIELD_SAFE_CLEARANCE)) {
                position.copy(this.tmpEntryCandidate);
                return true;
            }
        }
        // A future debris layout may block the complete approach ray. Keep the
        // central protected pocket as a deterministic last resort.
        return this.setFieldArenaPosition(position, 'mourning-line');
    }
    setTutorialSalvageEntryPosition(position, preferredDirection) {
        if (!isTutorialActive(this.save) || getTutorialQuest(this.save)?.stepId !== 'salvage-black-box')
            return false;
        const selected = this.ensureTutorialFieldTarget();
        const obstacles = this.activeFieldObstacles('mourning-line');
        // Preserve a saved target when reachable. Older saves can point inside
        // a hull; use a nearby loose carrier fragment if that approach is blocked.
        const candidates = [selected, ...this.wreckNodes.filter(node => !node.combatLoot && node !== selected && node.remaining > 0 && !node.insideWreckId)]
            .filter(Boolean);
        const directions = [preferredDirection?.toArray?.() ?? [0,0,1], ...ENTRY_SEARCH_DIRECTIONS];
        const point = new THREE.Vector3(), direction = new THREE.Vector3();
        const clearance = this.playerSpawnClearance() + 12;
        for (const node of candidates) {
            for (const distance of [220, 300]) {
                for (const raw of directions) {
                    direction.fromArray(raw).normalize();
                    if (direction.lengthSq() < 0.5) continue;
                    let clear = true;
                    // Check the entire final approach, ending inside the stock
                    // beam's 100u reach, with a margin for the moving debris.
                    for (let along = 60; along <= distance; along += 10) {
                        point.fromArray(node.position).addScaledVector(direction, along);
                        if (!this.entryPositionClear(point, obstacles, clearance)) { clear = false; break; }
                    }
                    if (!clear) continue;
                    position.fromArray(node.position).addScaledVector(direction, distance);
                    setFlag(this.save, getTutorialQuest(this.save).id, 'blackBoxTargetId', node.id);
                    this.selectTarget('wreck', node.id, 'tutorial');
                    return true;
                }
            }
        }
        return false;
    }
    setFieldArenaPosition(position, instanceId, clearance = ARENA_FIELD_SAFE_CLEARANCE) {
        const location = LOCATIONS[instanceId];
        if (!location)
            return false;
        const obstacles = this.activeFieldObstacles(instanceId);
        this.tmpEntryAnchor.set(location.position[0], location.position[1], location.position[2]);
        for (const [x, y, z] of ARENA_FIELD_START_OFFSETS) {
            this.tmpEntryCandidate.set(this.tmpEntryAnchor.x + x, this.tmpEntryAnchor.y + y, this.tmpEntryAnchor.z + z);
            if (this.entryPositionClear(this.tmpEntryCandidate, obstacles, clearance)) {
                position.copy(this.tmpEntryCandidate);
                return true;
            }
        }
        // If a future seed closes every interior candidate, preserve the
        // centre-first intent while still guaranteeing a collision-free start.
        position.copy(this.tmpEntryAnchor);
        this.ensurePlayerEntryClearance(position, instanceId, FORWARD);
        return false;
    }
    ensurePlayerEntryClearance(position, instanceId, preferredDirection = FORWARD) {
        if (!instanceId)
            return false;
        const obstacles = this.activeFieldObstacles(instanceId);
        if (obstacles.length === 0)
            return false;
        this.tmpEntryAnchor.copy(position);
        this.tmpEntryPreferredDirection.copy(preferredDirection ?? FORWARD);
        if (this.tmpEntryPreferredDirection.lengthSq() < 1e-8)
            this.tmpEntryPreferredDirection.copy(FORWARD);
        this.tmpEntryPreferredDirection.normalize();
        let moved = false;
        // Resolve several times because pushing away from one large piece can
        // put the player into a neighbouring piece in a dense field.
        for (let pass = 0; pass < 8; pass += 1) {
            let passMoved = false;
            for (const obstacle of obstacles) {
                if (this.pushEntryPosition(position, obstacle, this.tmpEntryPreferredDirection)) {
                    passMoved = true;
                    moved = true;
                }
            }
            if (!passMoved || this.entryPositionClear(position, obstacles))
                break;
        }
        if (this.entryPositionClear(position, obstacles))
            return moved;
        // If local resolution is trapped between overlapping pieces, search a
        // deterministic ring around the original entry point before resorting
        // to the field boundary. This keeps normal arrivals close to the nav
        // drop sphere while still guaranteeing a clean control hand-off.
        for (const radius of ENTRY_SEARCH_RADII) {
            this.tmpEntryCandidate.copy(this.tmpEntryAnchor).addScaledVector(this.tmpEntryPreferredDirection, radius);
            if (this.entryPositionClear(this.tmpEntryCandidate, obstacles)) {
                position.copy(this.tmpEntryCandidate);
                return true;
            }
            for (const rawDirection of ENTRY_SEARCH_DIRECTIONS) {
                this.tmpEntryCandidate.set(this.tmpEntryAnchor.x, this.tmpEntryAnchor.y, this.tmpEntryAnchor.z);
                this.tmpEntryDirection.set(rawDirection[0], rawDirection[1], rawDirection[2]).normalize();
                this.tmpEntryCandidate.addScaledVector(this.tmpEntryDirection, radius);
                if (this.entryPositionClear(this.tmpEntryCandidate, obstacles)) {
                    position.copy(this.tmpEntryCandidate);
                    return true;
                }
            }
        }
        // The generated field geometry is finite, so a point beyond the furthest
        // obstacle's bounding sphere is a mathematical guarantee, even after
        // long-running drift has moved pieces away from their seed positions.
        const location = LOCATIONS[instanceId];
        if (location) {
            const center = location.position;
            const clearance = this.playerSpawnClearance();
            let safeRadius = location.radius + clearance;
            for (const obstacle of obstacles) {
                const dx = obstacle.x - center[0];
                const dy = obstacle.y - center[1];
                const dz = obstacle.z - center[2];
                safeRadius = Math.max(safeRadius, Math.hypot(dx, dy, dz) + obstacle.radius + clearance + 0.08);
            }
            this.tmpEntryCandidate.set(center[0], center[1], center[2]).addScaledVector(this.tmpEntryPreferredDirection, safeRadius);
            position.copy(this.tmpEntryCandidate);
            return true;
        }
        return moved;
    }
    locationCollisionRadius(location) {
        return locationCollisionRadius(location);
    }
    // Distance reads for large bodies are measured to the collidable surface,
    // not the center: scanning, mining, salvage, and landing all care how far
    // the hull is from the rock/body, not from an abstract center point.
    targetSurfaceRadius(target) {
        if (!target)
            return 0;
        if (target.kind === 'asteroid') {
            const node = this.asteroids.find((entry) => entry.id === target.id);
            return node ? asteroidCollisionRadius(node) : 0;
        }
        if (target.kind === 'wreck') {
            const node = this.wreckNodes.find((entry) => entry.id === target.id);
            return node?.combatLoot ? 0 : node ? wreckNodeCollisionRadius(node) : 0;
        }
        if (target.kind === 'location') {
            const location = LOCATIONS[target.id];
            return location
                ? location.kind === 'station' ? stationVisualSurfaceRadius(target.id) : this.locationCollisionRadius(location)
                : 0;
        }
        return 0;
    }
    surfaceDistance(position, target) {
        if (!target)
            return 0;
        if (target.kind === 'location' && LOCATIONS[target.id]?.kind === 'station')
            return stationSurfaceDistance(target.id,position);
        const tp = target.position;
        return Math.max(0, Math.hypot(position.x - tp[0], position.y - tp[1], position.z - tp[2]) - this.targetSurfaceRadius(target));
    }
    launchRailObstacles() {
        this.ensureObstacleGrid();
        return this.gridObstacleList;
    }
    getShipAvoidance(position, velocity, self) {
        // Predict where the two paths pass, then open that gap using normal
        // steering. No position correction or velocity kick before hull contact.
        const selfExtents = this.npcHullExtents(self);
        const selfRadius = Math.max(selfExtents[0], selfExtents[1], selfExtents[2]);
        const speedSq = velocity.lengthSq();
        const player = this.save.player;
        const includePlayer = !this.arena?.observer && !player.dockedAt && player.hull > 0;
        let bestUrgency = 0;
        for (let i = includePlayer ? -1 : 0; i < this.ships.length; i++) {
            const npc = i >= 0;
            const other = npc ? this.ships[i] : player;
            if (other === self || other.hull <= 0) continue;
            const rx = other.position[0] - position.x;
            const ry = other.position[1] - position.y;
            const rz = other.position[2] - position.z;
            const distSq = rx * rx + ry * ry + rz * rz;
            if (distSq >= SHIP_AVOID_MAX_RANGE ** 2 || distSq < 0.0001) continue;
            const vx = other.velocity[0] - velocity.x;
            const vy = other.velocity[1] - velocity.y;
            const vz = other.velocity[2] - velocity.z;
            const closing = -(rx * vx + ry * vy + rz * vz);
            if (closing <= 0) continue;
            const extents = npc ? this.npcHullExtents(other) : this.playerHullExtents();
            const radius = Math.max(extents[0], extents[1], extents[2]);
            const separation = Math.max(SHIP_AVOID_SEPARATION, selfRadius + radius + (npc ? NPC_SHIP_AVOID_BUFFER : SHIP_AVOID_BUFFER));
            const range = Math.min(SHIP_AVOID_MAX_RANGE, Math.max(npc ? NPC_SHIP_AVOID_RANGE : SHIP_AVOID_RANGE, separation * 3));
            if (distSq >= range * range) continue;
            const relativeSpeedSq = vx * vx + vy * vy + vz * vz;
            const t = closing / relativeSpeedSq;
            const horizon = Math.min(SHIP_AVOID_MAX_HORIZON, Math.max(npc ? NPC_SHIP_AVOID_HORIZON : SHIP_AVOID_HORIZON, separation * 4 / Math.max(12, Math.sqrt(relativeSpeedSq))));
            if (t >= horizon) continue;
            let ex = -(rx + vx * t), ey = -(ry + vy * t), ez = -(rz + vz * t);
            const missSq = ex * ex + ey * ey + ez * ez;
            if (missSq >= separation * separation) continue;
            const miss = Math.sqrt(missSq);
            const urgency = (1 - miss / separation) * (1 - t / horizon);
            if (urgency <= bestUrgency) continue;

            // Opening the predicted gap steers *with* an existing safe pass,
            // even when the other ship is currently on the opposite side.
            // On a direct collision there is no useful miss vector. Crossing
            // pilots peel to opposite sides of their common flight plane.
            let length = miss;
            if (miss < Math.min(3, separation * .1)) {
                ex = velocity.y * vz - velocity.z * vy;
                ey = velocity.z * vx - velocity.x * vz;
                ez = velocity.x * vy - velocity.y * vx;
                const normalSq = ex * ex + ey * ey + ez * ez;
                const otherSpeedSq = other.velocity[0] ** 2 + other.velocity[1] ** 2 + other.velocity[2] ** 2;
                if (normalSq <= .04 * speedSq * otherSpeedSq) {
                    // Collinear traffic shares an antisymmetric passing rule,
                    // including vertical approaches and same-lane overtakes.
                    if (vy * vy > .9 * relativeSpeedSq) { ex = -vy; ey = vx; ez = 0; }
                    else { ex = vz; ey = 0; ez = -vx; }
                }
                length = Math.hypot(ex, ey, ez);
            }
            bestUrgency = urgency;
            this.tmpShipAvoid.set(ex, ey, ez).multiplyScalar(urgency * (npc ? NPC_SHIP_AVOID_STEER : SHIP_AVOID_STEER) / length);
        }
        if(bestUrgency>0)return this.tmpShipAvoid;
        if(this.save.player.systemId==='sidereal')return avoidVeilArc(this,self,position,velocity,this.tmpShipAvoid);
    }
    getAvoidanceVector(position, desired, range, speed = 0) {
        let ax = 0;
        let ay = 0;
        let az = 0;
        const px = position.x;
        const py = position.y;
        const pz = position.z;
        const ddx = desired.x;
        const ddy = desired.y;
        const ddz = desired.z;
        // Fast ships look further ahead so they have room to turn before a rock.
        const lookahead = speed * 1.05;
        const accumulate = (obstacle) => {
            const ox = px - obstacle.x;
            const oy = py - obstacle.y;
            const oz = pz - obstacle.z;
            const distSq = ox * ox + oy * oy + oz * oz;
            const clearance = obstacle.radius + range + lookahead;
            if (distSq >= clearance * clearance || distSq < 0.0001)
                return;
            const dist = Math.sqrt(distSq);
            const inv = 1 / dist;
            const ahead = (obstacle.x - px) * inv * ddx + (obstacle.y - py) * inv * ddy + (obstacle.z - pz) * inv * ddz;
            if (ahead < -0.1)
                return;
            const weight = (clearance - dist) / clearance * inv;
            ax += ox * weight;
            ay += oy * weight;
            az += oz * weight;
            // Dead ahead: brake-and-push alone leaves a fast hull sitting in
            // front of the rock grinding against it. Add a consistent-side
            // tangent sweep so the ship banks a smooth orbit around the rock
            // instead of bouncing off its face (the lateral push the radial
            // term can't provide when the nose is pointed at the center).
            if (ahead > 0.45) {
                const tl = Math.hypot(ox, oz) || 1;
                const tx = -oz / tl;
                const tz = ox / tl;
                ax += tx * weight * 1.7;
                az += tz * weight * 1.7;
            }
        };
        const dock = this.activeDockObstacle();
        if (dock)
            accumulate(dock);
        else {
            let obstacleReach = MAX_FIELD_OBSTACLE_RADIUS;
            if (this.activeInstanceId === 'shardbelt' && this.forEachObstacleInBox === GameSession.prototype.forEachObstacleInBox) {
                this.ensureObstacleGrid();
                obstacleReach = Math.min(obstacleReach, this.fieldGridDrift?.maxReach ?? obstacleReach);
            }
            const margin = range + lookahead + obstacleReach;
            this.forEachObstacleInBox(px - margin, py - margin, pz - margin, px + margin, py + margin, pz + margin, accumulate);
        }
        return this.tmpAvoidance.set(ax, ay, az);
    }
    findCoverPoint(position, threatPosition, requireCorridor = false, approach, maxDistance = Infinity) {
        const obstacles = this.activeFieldObstacles();
        let bestDistance = COVER_SEEK_RANGE;
        let best;
        const candidate = this.coverCandidate ??= new THREE.Vector3();
        const away = this.coverAway ??= new THREE.Vector3();
        const side = this.coverSide ??= new THREE.Vector3();
        for (const obstacle of obstacles) {
            const radius = obstacle.radius;
            if (!obstacle.cover && radius < COVER_MIN_RADIUS) continue;
            away.set(obstacle.x, obstacle.y, obstacle.z).sub(threatPosition);
            if (away.lengthSq() < 1) continue;
            away.normalize();
            side.crossVectors(away, UP);
            if (side.lengthSq() < .01) side.set(1, 0, 0);
            side.normalize();
            const depth = radius * 1.35 + 30;
            for (const offset of (requireCorridor ? COVER_SHOULDERS : COVER_CENTER)) {
                candidate.set(obstacle.x, obstacle.y, obstacle.z).addScaledVector(away, depth).addScaledVector(side, offset * radius);
                const distance = position.distanceTo(candidate);
                if (distance > maxDistance || distance >= bestDistance || !this.lineBlocked(threatPosition, candidate)
                    || requireCorridor && !corridorClear(this, position, candidate)
                    || approach && this.lineBlocked(candidate, approach)) continue;
                best = (this.coverResult ??= new THREE.Vector3()).copy(candidate);
                bestDistance = distance;
            }
        }
        return best;
    }
    dockCandidate() {
        if (this.arena)
            return undefined;
        const locationId = this.currentDockLocationIds().find((id) => id === this.activeInstanceId);
        if (!locationId)
            return undefined;
        const pp = this.save.player.position;
        const lp = LOCATIONS[locationId].position;
        const dx = pp[0] - lp[0];
        const dy = pp[1] - lp[1];
        const dz = pp[2] - lp[2];
        const distance = Math.hypot(dx, dy, dz);
        return distance <= (stationApproach(locationId) ? Math.max(LOCATIONS[locationId].dockRadius ?? 55, hyperdriveArrivalRadius(LOCATIONS[locationId])+20) : LOCATIONS[locationId].dockRadius ?? 55) ? locationId : undefined;
    }
    dockAt(locationId, landed = false) {
        this.rackLocks?.clear();
        this.rackProgress=0;
        if (this.playerDocking) return;
        if (!landed) this.dockingUnderThreat=this.hostilesNear(vec(this.save.player.position),1200)||this.ships.some(s=>s.jumpPursuit&&s.hull>0);
        this.recallAllDrones('docking');
        // Auto-docking retries on later live steps while the fleet flies home.
        // Its bounded recall clock handles drones that cannot reach the bay.
        if (this.save.player.droneFleet?.controller?.phase === 'recalling' || this.hasDeployedPdcDrones()) return;
        if(LOCATIONS[locationId].kind==='station'){const berth=this.stationTransitData(locationId).berth;if(berth)this.save.player.stationPadIndex=berth.padIndex??0;}
        this.renderer?.clearDrones?.();
        this.autopilot = false;
        this.afterburning = false;
        this.signalSitesHeard?.clear();
        this.save.player.systemId = LOCATIONS[locationId].systemId;
        this.clearCombatDebris();
        this.save.player.dockedAt = locationId;
        this.lostTargetId = undefined;
        this.save.player.lastDockedAt = locationId;
        this.save.player.velocity = [0, 0, 0];
        this.save.player.angularVelocity = [0, 0, 0];
        this.save.player.throttle = 0;
        // Dock services shut the drive down and sink residual heat. A ship that
        // spent time at a station must not relaunch with a frozen-in signature
        // from the approach or its last gun burst.
        this.playerDriveHeat = 0;
        this.playerEmissionHeat = 0;
        this.predictedDockLocationId = undefined;
        const stats = this.playerStats();
        if (!this.dockingUnderThreat) this.save.player.shield = stats.shield;
        this.dockingUnderThreat=false;
        this.handleTutorialEvent('docked', { locationId, foodCargo: this.save.player.cargo.food ?? 0 });
        // An unlicensed (transponder-off) arrival owes the syndicate berth: the
        // concourse opens on a payment card (pay or launch back out).
        if (this.save.player.transponder === false && this.darkDockPolicy(locationId) === 'syndicate')
            this.beginDarkArrival(locationId);
        completeMissionsAtDock(this.save, locationId);
        this.settleDistressSurvivors();
        markSortieDocked(this.save, locationId);
        refreshMissionOffers(this.save);
        this.renderer.setCockpitVisible(false);
        this.renderer.setUtilityBeam(false, this.save.player.mode, this.save.player.position);
        this.audio.setStationMode(true);
        this.ui.hideHud();
        recordMarketVisit(this.save.world, locationId);
        this.ui.showDock(this.save, locationId, {arrival:true});
        if(this.ui.afterDockArrival)this.ui.afterDockArrival(()=>{if(this.save.player.dockedAt===locationId)this.showTutorialDockBriefing();});
        else this.showTutorialDockBriefing();
        this.persistSave();
    }
    async prepareDockedFlightRuntime({ showLoading = true } = {}) {
        if (this.flightPrepared)
            return true;
        if (this.flightPreparationPromise)
            return this.flightPreparationPromise;
        if (showLoading)
            this.ui.setLoading?.(true, t('PREPARING FLIGHT'));
        const preparation = (async () => {
            try {
                // Give the existing career-start veil one paint before WebGL
                // allocates and compiles. The station appears only after this
                // completes, so later Launch presses are immediate.
                await new Promise((resolve) => requestAnimationFrame(() => resolve()));
                if (!this.active)
                    return false;
                await this.initializeFlightRuntime(true);
                this.ensureInitialTraffic();
                this.updateActiveInstance(true);
                this.restoreTutorialRuntime();
                this.ensureActiveRaceRestored();
                this.renderer.setCockpitVisible(true);
                await this.prepareFlightScene();
                if (this.save.player.dockedAt)
                    this.renderer.setCockpitVisible(false);
                return true;
            }
            catch (error) {
                console.error('Flight preparation failed.', error);
                this.ui.showToast(t('Flight systems could not be loaded. Reload and try again.'), 'danger', 5200);
                return false;
            }
            finally {
                if (showLoading)
                    this.ui.setLoading?.(false);
            }
        })();
        this.flightPreparationPromise = preparation;
        try {
            return await preparation;
        }
        finally {
            if (this.flightPreparationPromise === preparation)
                this.flightPreparationPromise = undefined;
        }
    }
    async launch() {
        const locationId = this.save.player.dockedAt;
        if (!locationId || this.launchPreparing)
            return false;
        const tutorialBlock = tutorialLaunchBlock(this.save);
        if (tutorialBlock) { this.ui.showLaunchBlocked(t(tutorialBlock)); return false; }
        this.launchPreparing = true;
        try {
            if (!this.flightPrepared && !await this.prepareDockedFlightRuntime({ showLoading: false })) {
                return false;
            }
            const location = LOCATIONS[locationId];
            // The launch berth needs only this station's collider. Start the
            // system's other stations streaming, but never hold the launch on
            // them (slow-4G baseline: waiting for every station and its parked
            // hulls blew the startup timeout).
            // Without a collider yet, the authored berth (fittedPlayerBerths' own
            // fallback) launches the ship and the collider attaches when it lands.
            if (stationApproach(locationId)) {
                this.renderer.ensureStationModels(location.systemId, locationId);
                const local = this.renderer.stationModelLoads?.get(locationId);
                if (local) await Promise.race([local, new Promise(resolve => setTimeout(resolve, LAUNCH_STATION_WAIT_MS))]);
            }
            // The prior sortie remains open while the pilot reviews the debrief and
            // pays for service. Close it only after those dock-side transactions,
            // then start a fresh ledger for the departure now being prepared.
            finishSortie(this.save, locationId, 'launch');
            beginSortie(this.save, locationId);
            const launchBerth = preparePlayerLaunch(this, locationId);
            if (launchBerth) {
                launchBerth.id = locationId;
                this.departureClearance = undefined;
            }
            else {
                this.departureClearance = undefined;
                const center = vec(location.position);
                const launchDistance = (location.dockRadius ?? location.radius * 1.7) + 8;
                const host = LOCATIONS[location.surfaceHostId];
                // Surface ports use an atmospheric entry above the globe.
                // Leave radially so the live cockpit points out of that globe.
                const obstacleRadius = location.kind === 'planet' ? location.radius + 60 : location.radius * 0.73;
                const others = host ? [] : this.currentNavLocationIds().filter((id) => id !== locationId);
                let direction = host ? center.clone().sub(vec(host.position)).normalize() : center.clone().normalize();
                if (direction.lengthSq() < 0.1)
                    direction.set(0, 0, 1);
                let bestCount = -1;
                for (const id of others) {
                    const candidate = vec(LOCATIONS[id].position).sub(center).normalize();
                    const point = center.clone().addScaledVector(candidate, launchDistance);
                    let reachable = 0;
                    for (const targetId of others) {
                        if (segmentSphereHit(point, vec(LOCATIONS[targetId].position), center, obstacleRadius) === undefined)
                            reachable += 1;
                    }
                    if (reachable > bestCount) {
                        bestCount = reachable;
                        direction = candidate;
                    }
                }
                const orientation = new THREE.Quaternion().setFromUnitVectors(FORWARD, direction);
                const position = center.clone().addScaledVector(direction, launchDistance);
                this.save.player.position = tuple(position);
                this.save.player.rotation = quatTuple(orientation);
                this.save.player.velocity = tuple(direction.clone().multiplyScalar(6));
                this.save.player.angularVelocity = [0, 0, 0];
                this.save.player.throttle = 0.18;
            }
            this.save.player.dockedAt = undefined;
            this.clearStationLandingGuidance();
            this.lostTargetId = undefined;
            this.flightDialogueAfter = this.save.world.time + 3;
            this.tutorialAmbientAfter = this.save.world.time + 12;
            // The syndicate receipt and any unpaid pending berth fee cover only the
            // visit they belong to — launching clears both.
            delete this.save.world.syndicateArrival;
            delete this.save.world.syndicatePending;
            // The body you just left is no longer the target: clear the selection so the
            // target monitor doesn't offer to hyperdrive back to the station you're
            // already standing next to. If the nav point was that location, reset it to
            // the default vector instead of keeping a dead "already inside drop zone".
            if (this.save.player.currentTargetId === locationId)
                this.clearTarget();
            if (this.save.player.navTargetId === locationId)
                this.save.player.navTargetId = DEFAULT_NAV_LOCATION_BY_SYSTEM[this.save.player.systemId] ?? this.currentNavLocationIds()[0];
            this.resetPlayerInterpolation(true);
            this.renderer.setCockpitVisible(true);
            this.audio.setStationMode(false);
            if (!this.departurePresented && this.renderer.renderer) {
                // Three seeded lane slots can enter on the first three real simulation
                // ticks. Keep the existing departure cover until their first draw.
                const film=this.ui.planetTransitOverlay?.dataset.awaitingFlight==='true';
                this.departureHandoff={until:this.save.world.time+STATION_TRAFFIC_TARGET*SIM_STEP, loading:!film};
                if(!film)this.ui.setLoading(true,t('PREPARING FLIGHT'));
            }
            this.ui.hideDock({awaitFlight:true});
            this.ui.showHud();
            this.ui.pushEvent(t('Cleared for departure from {name}.', { name: location.name }), 'success', 5600, t('LAUNCH CLEARED'));
            this.updateActiveInstance(true);
            this.updateAssetWarmup(true);
            this.ensureInitialTraffic();
            this.handleTutorialEvent('launched', { fromLocationId: locationId, foodCargo: this.save.player.cargo.food ?? 0 });
            this.restoreTutorialRuntime();
            this.persistSave();
            this.lastFrame=performance.now();
            this.simAccumulator=0;
            return true;
        } finally {
            this.launchPreparing = false;
        }
    }

    setNav(locationId, options = {}) {
        if (!LOCATIONS[locationId] || !this.locationCharted(LOCATIONS[locationId]) || LOCATIONS[locationId].systemId !== this.save.player.systemId)
            return false;
        if (!options.preservePlan) {
            this.save.world.plannedSystemId = null;
            this.save.world.plannedDestinationId = null;
        }
        this.changeNavTarget(locationId);
        this.updateAssetWarmup(true);
        this.ui.pushSensor(t('NAV set: {name}.', { name: signalDetails(this.save, LOCATIONS[locationId])?.name ?? LOCATIONS[locationId].name }), 'info', undefined, t('NAV SET'));
        this.audio.play('uiTab');
        return true;
    }
    // quiet: part of a batch (sellAllCargo) — no event, sound, redraw or save.
    trade(kind, commodityId, quantity, { quiet = false } = {}) {
        const dock = this.save.player.dockedAt;
        if (!dock)
            return;
        if (!this.dockHasService('market')) {
            this.ui.showToast(t('No commodity market is available at this dock.'), 'warning');
            return;
        }
        const tutorial = this.tutorialSummary();
        if (tutorial?.active && ['meet-family','buy-supplies','launch-helix','plot-vesper','flight-checks','fly-vesper'].includes(tutorial.stepId)
            && (kind === 'sell' || kind === 'den-sell') && commodityId === 'food'
            && (this.save.player.cargo.food ?? 0) - quantity < (getTutorialQuest(this.save)?.flags.deliveryRequired??TUTORIAL_REQUIRED_SUPPLIES)) {
            const message = t('Keep the delivery cargo aboard until you sell it at Vesper.');
            if (!quiet) {
                this.ui.showToast(message, 'warning', 4200);
                this.audio.play('deny', 0.8);
            }
            return { ok: false, message };
        }
        const den = kind === 'den-buy' || kind === 'den-sell';
        let price;
        if (den) {
            // The den only moves restricted goods: legal cargo gets a refusal
            // instead of a price. Its quote rides the station's live market
            // price (denPrice applies the untraceable premium on top).
            price = denPrice(dock, commodityId, this.save.world.market[dock][commodityId], this.save.world.seed, this.save.world.economyClock);
            if (price === undefined) {
                this.ui.showToast(t('The den does not trade legal goods.'), 'warning');
                this.audio.play('deny', 0.8);
                return;
            }
        }
        const result = kind === 'buy' || kind === 'den-buy'
            ? buyCommodity(this.save, dock, commodityId, quantity, price)
            : sellCommodity(this.save, dock, commodityId, quantity, price);
        if (result.ok) {
            recordMarketVisit(this.save.world, dock);
            this.handleTutorialEvent('traded', {
                locationId: dock,
                kind: result.kind,
                commodityId: result.commodityId,
                quantity: result.quantity,
                cargoAfter: this.save.player.cargo[result.commodityId] ?? 0,
            });
            this.ensureTutorialDelivery();
        }
        if (quiet)
            return result;
        const goldHeatNote = result.ok && commodityId === 'gold' ? t(' The board marks the sale — expect company on the Shattered Crown lanes.') : '';
        const denNote = result.ok && den ? t(' The den pays untraceable — no manifest entry.') : '';
        const holdNote = result.ok ? t(' Hold: {used}/{capacity} mass.', { used: result.postCargoMass.toFixed(1), capacity: cargoCapacity(this.save.player) }) : '';
        if(result.ok){
            this.ui.pushEvent(result.message + ` ${formatCredits(result.total)}.${holdNote}${denNote}`, 'success');
            if(goldHeatNote)this.ui.showToast(goldHeatNote.trim(),'warning');
        }else this.ui.showToast(result.message,'warning');
        this.audio.play(result.ok ? 'purchase' : 'deny', 0.8);
        this.ui.refreshDock(this.save);
        this.showTutorialDockBriefing();
        this.persistSave();
        return result;
    }
    // One click empties the hold at this counter: legal goods on the
    // market, restricted goods in the den. Mission cargo is sealed and never
    // listed here; the tutorial's delivery supplies stay aboard.
    sellAllCargo(den = false) {
        const dock = this.save.player.dockedAt;
        if (!dock || !this.dockHasService('market'))
            return { ok: false };
        const kind = den ? 'den-sell' : 'sell';
        const sold = [];
        let total = 0, gold = false;
        for (const [commodityId, held] of Object.entries(this.save.player.cargo ?? {})) {
            if (!(held > 0) || !COMMODITIES[commodityId] || COMMODITIES[commodityId].legal === den)
                continue;
            const result = this.trade(kind, commodityId, held, { quiet: true });
            if (!result?.ok)
                continue;
            sold.push(`${result.quantity}× ${t(COMMODITIES[commodityId].name)}`);
            total += result.total;
            gold ||= commodityId === 'gold';
        }
        if (!sold.length) {
            this.ui.showToast(t('Nothing in the hold sells here.'), 'warning');
            this.audio.play('deny', 0.8);
            return { ok: false };
        }
        this.ui.pushEvent(t('Sold {goods} for {credits}.', { goods: sold.join(', '), credits: formatCredits(total) }), 'success');
        if (gold)
            this.ui.showToast(t(' The board marks the sale — expect company on the Shattered Crown lanes.').trim(), 'warning');
        this.audio.play('purchase', 0.8);
        this.ui.refreshDock(this.save);
        this.showTutorialDockBriefing();
        this.persistSave();
        return { ok: true, total };
    }
    acceptMission(missionId) {
        if (!tutorialContentUnlocked(this.save) && !(missionId === TUTORIAL_MINING_CONTRACT_ID && getTutorialQuest(this.save)?.stepId === 'mining-contract' && getTutorialQuest(this.save)?.flags.miningExplained)) {
            const message=t('Talk to Rin and accept the marked mining contract first.');
            this.ui.showToast(message,'info',4500); return {ok:false,message};
        }
        const dock = this.save.player.dockedAt;
        if (!dock)
            return { ok: false, message: t('Dock before accepting a contract.') };
        if (missionId?.startsWith?.('race-'))
            return this.acceptRace(missionId.slice(5));
        const result = acceptMission(this.save, dock, missionId);
        if (result.ok) {
            this.setMissionNavigation(result.mission);
            this.handleTutorialEvent('mission-accepted',{missionId});
        }
        if (!result.ok) this.ui.showToast(result.message, 'warning', 3200);
        this.audio.play(result.ok ? 'confirm' : 'deny', 0.9);
        this.ui.refreshDock(this.save);
        this.persistSave();
        return result;
    }
    discardMission(missionId) {
        if(missionId===TUTORIAL_MINING_CONTRACT_ID && isTutorialGuided(this.save)){const message=t('Finish this training contract with Rin first.');this.ui.showToast(message,'info');return {ok:false,message};}
        if (!this.save.player.dockedAt) {
            const message = t('Dock before discarding a contract.');
            this.ui.showToast(message, 'warning');
            return { ok: false, message };
        }
        const result = discardActiveMission(this.save, missionId);
        this.ui.showToast(result.message, result.ok ? 'warning' : 'danger', result.ok ? 4300 : 3200);
        this.audio.play('deny', 0.8);
        this.ui.refreshDock(this.save);
        this.persistSave();
        return result;
    }
    setMissionNavigation(mission) {
        return mission && this.setDestination(missionTargetId(this.save, mission));
    }
    setDestination(targetId) {
        const target = LOCATIONS[targetId];
        if (!target)
            return false;
        if (target.systemId === this.save.player.systemId)
            return this.setNav(targetId);
        return this.plotSystemRoute(target.systemId, targetId);
    }
    chooseRaceHull(id){
        if(!RACE_HULLS[id]||this.save.player.raceReturn)return false;
        this.save.player.raceHullChoice=id;this.persistSave();return true;
    }
    acceptRace(courseId) {
        if (!tutorialContentUnlocked(this.save)) {
            const message=t('Finish the guided lessons before entering a race.');
            this.ui.showToast(message,'info',4500); return {ok:false,message};
        }
        if (this.activeRace && this.activeRace.state !== 'finished' && this.activeRace.state !== 'failed') {
            const message = t('You already have a race entry on the books.');
            this.ui.showToast(message, 'warning');
            return { ok: false, message };
        }
        if (this.activeRace)
            this.endRaceField();
        const course = generateRaceCourse(courseId, this.save.world.seed);
        if (!course) {
            const message = t('That race course is not available.');
            this.ui.showToast(message, 'warning');
            return { ok: false, message };
        }
        const expectedOrigin = typeof course.origin === 'string'
            ? course.origin
            : course.origin?.id ?? (course.zone === 'shardbelt' ? 'helix' : course.zone === 'mourning-line' ? 'rook' : undefined);
        if (expectedOrigin && this.save.player.dockedAt !== expectedOrigin) {
            const message = t('Race entries are accepted only at {origin}.', { origin: LOCATIONS[expectedOrigin]?.name ?? expectedOrigin.toUpperCase() });
            this.ui.showToast(message, 'warning');
            return { ok: false, message };
        }
        if (typeof raceCourseUnlocked === 'function' && !raceCourseUnlocked(courseId, this.save.world.raceRecords ?? {})) {
            const message = t('That course is still locked. Finish the earlier circuit first.');
            this.ui.showToast(message, 'warning');
            return { ok: false, message };
        }
        if (this.save.player.credits < course.entryFee) {
            const message = t('Not enough credits for the race entry.');
            this.ui.showToast(message, 'warning');
            return { ok: false, message };
        }
        const now = this.save.world.time;
        this.save.player.credits -= course.entryFee;
        recordSortieCredit(this.save, -course.entryFee, 'fees');
        // Races are repeatable. Reset the prior quest run's transient flags so
        // a completion/forfeit cannot leak its course or deadline into a new
        // ticket, while the separate race record keeps the personal best.
        const quest = startQuest(this.save, RACE_QUEST_ID, now);
        quest.stepId = 'travel';
        quest.flags = {};
        quest.choices = {};
        quest.startedAt = now;
        quest.completedAt = undefined;
        setStep(this.save, RACE_QUEST_ID, 'travel');
        setFlag(this.save, RACE_QUEST_ID, 'courseId', courseId);
        setFlag(this.save, RACE_QUEST_ID, 'paid', true);
        setFlag(this.save, RACE_QUEST_ID, 'hullId', raceHull(this.save.player.raceHullChoice).id);
        setFlag(this.save, RACE_QUEST_ID, 'deadline', now + course.deadlineSeconds);
        this.save.world.raceRecords ??= {};
        const prior = normalizeRaceRecord(this.save.world.raceRecords[course.id]);
        this.save.world.raceRecords[course.id] = { ...prior, active: true };
        delete this.save.world.raceRecords[course.id].failed;
        this.save.world.raceOffersDirty = true;
        const racers = createRaceRacers(course, this.save.world.seed, now, this.save.player.raceHullChoice);
        const staged = typeof stageRaceRacers === 'function' ? stageRaceRacers(racers, course) : racers;
        const liveRacers = Array.isArray(staged) && staged.length === 3 ? staged : racers;
        this.ships = this.ships.filter((ship) => !ship.race);
        this.ships.push(...liveRacers);
        this.activeRace = this.createRaceState(course, liveRacers, now + course.deadlineSeconds);
        // The approach shows exactly one gathering marker. Course gates stay
        // hidden until the player arrives, while all three racers are already
        // present in the same ships array used by rendering and radar.
        this.renderer.clearRaceGates();
        this.renderer.syncRaceStart?.(this.raceGathering(course), 'travel');
        this.save.player.currentTargetId = this.raceGathering(course).id;
        const message = t('{course} entry paid. Fly to the {zone} gathering marker.', { course: course.title, zone: LOCATIONS[course.zone].name.toUpperCase() });
        this.ui.showToast(message, 'success', 6200);
        if (LOCATIONS[course.zone])
            this.save.player.navTargetId = course.zone;
        this.ui.refreshDock(this.save);
        this.persistSave();
        return {
            ok: true,
            message,
            mission: this.save.world.offers?.[this.save.player.dockedAt]?.find((offer) => offer.id === `race-${courseId}`)
                ?? { id: `race-${courseId}`, kind: 'race', origin: expectedOrigin, destination: course.zone },
        };
    }
    // Grid start: reuse the three racers staged at acceptance, place the player
    // in the authored gathering slot, then reveal the fixed course.
    startRaceAt(course) {
        const race = this.activeRace;
        if (!race || race.course !== course)
            return;
        this.recallPdcDrones('race-start');
        if (this.hasDeployedPdcDrones()) return;
        const racers = Array.isArray(race.racers) ? race.racers : [];
        if (racers.length !== 3)
            return;
        const staged = typeof stageRaceRacers === 'function' ? stageRaceRacers(racers, course) : racers;
        const liveRacers = Array.isArray(staged) && staged.length === 3 ? staged : racers;
        race.racers = liveRacers;
        // Keep ambient traffic out of the course, but retain the exact racer
        // objects created during acceptance (no replacement grid ships).
        this.ships = this.ships.filter((ship) => liveRacers.includes(ship));
        for (const racer of liveRacers)
            if (!this.ships.includes(racer))
                this.ships.push(racer);
        const player = this.save.player;
        {takeRaceHull(player,race.hullId??player.raceHullChoice);this._raceStats=undefined;this.ui.setCockpitShip?.(player.shipId);}
        const gate0 = course.gates[0];
        const gathering = this.raceGathering(course);
        const gatePos = vec(gate0.position, this.tmpRaceGoalVector);
        let start = this.raceGridSlot(gathering, this.tmpEntryAnchor);
        const outward = this.raceGatheringDirection(course, this.tmpEntryDirection);
        if (!start) {
            // Legacy authored courses have no explicit grid array. Keep the
            // player in the gathering formation beside the staged racers rather
            // than falling back to the first course gate far away.
            start = this.tmpEntryAnchor.copy(this.raceGatheringPosition(course)).addScaledVector(outward, -30);
            const side = this.tmpEntryLocal.crossVectors(outward, UP);
            if (side.lengthSq() < 1e-8)
                side.set(1, 0, 0);
            start.addScaledVector(side.normalize(), 24);
        }
        this.ensurePlayerEntryClearance(start, course.zone, outward);
        player.dockedAt = undefined;
        player.position[0] = start.x;
        player.position[1] = start.y;
        player.position[2] = start.z;
        player.velocity[0] = 0;
        player.velocity[1] = 0;
        player.velocity[2] = 0;
        player.angularVelocity[0] = 0;
        player.angularVelocity[1] = 0;
        player.angularVelocity[2] = 0;
        player.throttle = 0;
        const towardGate = this.tmpEntryLocalDirection.copy(gatePos).sub(start);
        if (towardGate.lengthSq() < 1e-8)
            towardGate.copy(outward);
        towardGate.normalize();
        quatTupleInto(player.rotation, this.tmpQ.setFromUnitVectors(FORWARD, towardGate));
        player.currentTargetId = gate0.id;
        this.activeRace.contacts=undefined;
        player.raceContactUntil=0;player.raceTouchedAt=undefined;
        this.activeRace.drive=createRaceDrive();
        this.activeRace.boostCollected=new Set();
        this.activeRace.sectorDelta=undefined;
        this.activeRace.sectorGap=undefined;
        this.activeRace.sectorIndex=0;
        player.raceGateIndex = 0;
        this.resetPlayerInterpolation(true);
        this.projectiles = [];
        if (this.pendingFlakBursts) this.pendingFlakBursts.length = 0;
        this.pickups = [];
        this.pdcAssignments.clear();
        this.pdcDefenseChannels?.clear();
        Object.assign(this.activeRace, {
            state: 'countdown',
            startedAt: this.save.world.time + 4,
            playerStartTime: undefined,
            playerRank: 4,
            lastCountdown: 99,
            playerSplits: [],
            shortcut: undefined,
        });
        this.autopilot = false;
        this.afterburning = false;
        this.renderer.setCockpitVisible(true);
        this.renderer.clearRaceStart?.();
        this.syncRaceCourse(this.activeRace);
        this.audio.setStationMode(false);
        this.ui.hideDock();
        this.ui.showHud();
        this.ui.pushEvent(t('{course} · FOUR SHIPS · PASS ALL {count} GATES', { course: course.title.toUpperCase(), count: course.gates.length }), 'info', 6200, t('RACE GRID'));
    }
    repair() {
        if (!this.dockHasService('repair')) {
            this.ui.showToast(t('Repair service is not available at this dock.'), 'warning');
            return;
        }
        const quote = dockServiceQuote(this.save.player, 'repair');
        if (!quote.ok || !this.dronesSafelyStowed()) return;
        const cost = quote.total;
        if (cost <= 0)
            return;
        if (this.save.player.credits < cost) {
            this.ui.showToast(t('Insufficient credits for full repair.'), 'warning');
            return;
        }
        const stats = this.playerStats();
        const serviced = commitDroneService(this.save.player, { authorized: true, expected: quote.drones });
        if (!serviced.ok) return;
        this.save.player.credits -= quote.shipCost;
        recordSortieCredit(this.save, -cost, 'repair');
        this.save.player.hull = stats.hull;
        this.ui.pushEvent(t('Repair complete. {credits} charged.', { credits: formatCredits(cost) }), 'success');
        this.audio.play('purchase');
        this.ui.refreshDock(this.save);
        this.persistSave();
    }
    // Restock launcher magazines and ammo-fed guns at the ordnance desk.
    refill() {
        if (!this.dockHasService('ordnance')) {
            this.ui.showToast(t('No ordnance desk at this dock.'), 'warning');
            return;
        }
        const quote = dockServiceQuote(this.save.player, 'refill');
        if (!quote.ok) return;
        const cost = quote.total;
        if (cost <= 0)
            return;
        if (this.save.player.credits < cost) {
            this.ui.showToast(t('Insufficient credits for full refill.'), 'warning');
            return;
        }
        this.save.player.credits -= quote.shipCost;
        recordSortieCredit(this.save, -cost, 'refill');
        fillLauncherMagazines(this.save.player);
        // Weapon ammo pools top up with the ordnance (pricing in shipStats.refillCost).
        // Only ammo-fed guns installed on this hull get refilled; locker stock
        // is not a reason to charge the pilot at the service desk.
        if (!this.save.player.ammo)
            this.save.player.ammo = {};
        const loadout = this.save.player.outfitting?.loadouts?.[this.save.player.shipId];
        const spec = HULL_HARDPOINTS[this.save.player.shipId];
        if (loadout && spec) {
            for (const id of loadout.guns ?? []) {
                const weaponId = weaponIdForOutfit(id);
                const ammoId = weaponId ? WEAPONS[weaponId]?.ammoId : undefined;
                if (ammoId)
                    this.save.player.ammo[ammoId] = AMMO_CAPACITY[ammoId];
            }
        }
        this.ui.pushEvent(t('Ordnance loaded. {credits} charged.', { credits: formatCredits(cost) }), 'success');
        this.audio.play('purchase');
        this.ui.refreshDock(this.save);
        this.persistSave();
    }
    droneServiceQuote(options = {}) {
        if (!this.save.player.dockedAt) return { ok: false, code: 'not-docked' };
        if (!droneBayLayoutFor(this.save.player.shipId).length) return { ok: false, code: 'no-bay' };
        if (!this.save.player.droneFleet?.controller) return { ok: false, code: 'invalid-fleet' };
        if (!this.dockHasService('repair') && !this.dockHasService('ordnance'))
            return { ok: false, code: 'service-unavailable' };
        const quote = quoteDroneService(this.save.player, options);
        if (!quote.ok) return quote;
        const costs = { repair: 0, replacement: 0 };
        for (const line of quote.lines) costs[line.kind] += line.cost;
        const stockFits = quote.lines.filter(line => line.kind === 'replacement' && line.source === 'purchase').length <= cargoFree(this.save.player);
        const available = stockFits && (!costs.repair && !costs.replacement || this.dockHasService('repair'));
        return { ...quote, costs, repairCost: costs.repair, replacementCost: costs.replacement,
            dockId: this.save.player.dockedAt,
            canCommit: available && this.dronesSafelyStowed(),
            unavailableReason: !stockFits ? 'cargo-full' : !available ? 'service-unavailable' : !this.dronesSafelyStowed() ? 'drones-deployed' : null };
    }
    serviceDrones(options = {}) {
        if (!options || typeof options !== 'object') return { ok: false, code: 'invalid-options' };
        const expected = options.expected ?? options.quote ?? options.fingerprint;
        const quote = this.droneServiceQuote({ fillSlots: options.fillSlots === undefined ? expected?.fillSlots : options.fillSlots });
        if (!quote.ok) return quote;
        if (!quote.canCommit) return { ok: false, code: quote.unavailableReason, quote };
        if (expected?.dockId && expected.dockId !== this.save.player.dockedAt)
            return { ok: false, code: 'stale-quote', quote };
        // The module reprices synchronously and checks the supplied fingerprint
        // before debiting credits or replacing any live fleet/loadout record.
        const result = commitDroneService(this.save.player, { authorized: true, expected,
            fillSlots: quote.fillSlots });
        if (!result.ok) return result;
        this._statsDirty = true;
        recordSortieCredit(this.save, -Object.values(quote.costs).reduce((sum, value) => sum + value, 0), 'drones');
        this.droneServiceState = this.droneServiceQuote();
        this.ui?.refreshDock?.(this.save);
        this.persistSave();
        return { ...result, costs: quote.costs };
    }
    droneBayModeQuote(bayId, mode) {
        const player = this.save.player;
        if (!Object.hasOwn(DRONE_TYPES, mode) || mode === 'mining' && !canMineWithHull(player.shipId)) return { ok: false, code: 'invalid-mode' };
        if (!droneBayLayoutFor(player.shipId).some(bay => bay.bayId === bayId))
            return { ok: false, code: 'invalid-bay' };
        if (!player.droneFleet?.controller) return { ok: false, code: 'invalid-fleet' };
        // Validate ownership before staging. Normalizing here would mutate the
        // live loadout even if configuration is rejected later.
        const before = quoteDroneService(player, { fillSlots: [] });
        if (!before.ok) return before;
        const fit = player.outfitting.loadouts[player.shipId];
        if (!Array.isArray(fit.droneBays)) return { ok: false, code: 'invalid-drone-bays' };
        const fleet = { ...player.droneFleet, lockerIds: [...player.droneFleet.lockerIds] };
        const bays = fit.droneBays.map(bay => ({ ...bay, unitIds: [...bay.unitIds] }));
        const bay = bays.find(bay => bay.bayId === bayId);
        if (!bay) return { ok: false, code: 'invalid-bay' };
        if (bay.unitIds.some(id => fleet.unitsById[id] && fleet.unitsById[id].state !== 'stowed')) return {ok:false,code:'drones-deployed'};
        {
            for (const id of bay.unitIds) if (id !== null) fleet.lockerIds.push(id);
            bay.mode = mode;
            bay.unitIds = Array.from({ length: DRONE_BAY_CAPACITY[mode] }, () => {
                const index = fleet.lockerIds.findIndex(id => droneUnitAccessible(player,id)&&fleet.unitsById[id].type === mode);
                return index < 0 ? null : fleet.lockerIds.splice(index, 1)[0];
            });
        }
        if (validateDroneBays(player.shipId, bays, fleet).length) return { ok: false, code: 'invalid-drone-bays' };
        const staged = { ...player, droneFleet: fleet, outfitting: { ...player.outfitting,
            loadouts: { ...player.outfitting.loadouts, [player.shipId]: { ...fit, droneBays: bays } } } };
        const after = quoteDroneService(staged, { fillSlots: [] });
        if (!after.ok) return after;
        return { ok: true, bayId, mode, total: 0, bays, lockerIds: fleet.lockerIds,
            fingerprint: JSON.stringify([player.dockedAt, before.fingerprint, bayId, mode, after.fingerprint]) };
    }
    setDroneBayMode(bayId, mode, expected) {
        const playerNow = this.save.player;
        const bayNow = playerNow.outfitting?.loadouts?.[playerNow.shipId]?.droneBays?.find(b => b.bayId === bayId);
        if (!bayNow || !Object.hasOwn(DRONE_TYPES, mode) || mode === 'mining' && !canMineWithHull(playerNow.shipId)) return {ok:false,code:'invalid-mode'};
        if (mode === bayNow.mode && bayNow.unitIds.some(id => playerNow.droneFleet.unitsById[id]?.state && playerNow.droneFleet.unitsById[id].state !== 'stowed')) {
            delete bayNow.pendingMode;
            if (mode === 'pdc') playerNow.droneFleet.pdcPolicy = 'defend';
            for (const id of bayNow.unitIds) if (playerNow.droneFleet.unitsById[id]) playerNow.droneFleet.unitsById[id].recallRequested = false;
            this.persistSave();
            return {ok:true,code:'mode-unchanged',bayId,mode};
        }
        if (bayNow.unitIds.some(id => playerNow.droneFleet.unitsById[id]?.state && playerNow.droneFleet.unitsById[id].state !== 'stowed')) {
            bayNow.pendingMode = mode;
            for (const id of bayNow.unitIds) if (playerNow.droneFleet.unitsById[id]) playerNow.droneFleet.unitsById[id].recallRequested = true;
            if (bayNow.mode === 'mining' && !playerNow.outfitting.loadouts[playerNow.shipId].droneBays.some(b => b !== bayNow && b.mode === 'mining' && !b.pendingMode)) this.recallMiningDrones('role-change');
            this.persistSave();
            return {ok:true,code:'recalling'};
        }
        const quote = this.droneBayModeQuote(bayId, mode);
        if (!quote.ok) return quote;
        if (expected !== undefined && (!expected?.ok || expected.fingerprint !== quote.fingerprint))
            return { ok: false, code: 'stale-quote' };
        const player = this.save.player, fit = player.outfitting.loadouts[player.shipId];

        for (const bay of quote.bays) if (bay.bayId === bayId) {
            delete bay.pendingMode;
            for (const id of bay.unitIds) if (player.droneFleet.unitsById[id]) player.droneFleet.unitsById[id].recallRequested = false;
        }
        player.droneFleet = { ...player.droneFleet, lockerIds: quote.lockerIds };
        player.outfitting.loadouts[player.shipId] = { ...fit, droneBays: quote.bays };
        if (mode === 'pdc') player.droneFleet.pdcPolicy = 'defend';
        this.handleTutorialEvent('drone-configured',{mode,locationId:player.dockedAt,loaded:quote.bays.some(b=>b.bayId===bayId&&b.unitIds.some(Boolean))});
        this._statsDirty = true;
        this.droneServiceState = this.droneServiceQuote();
        if (player.dockedAt) this.ui?.refreshDock?.(this.save);
        this.persistSave();
        return { ok: true, code: 'mode-changed', bayId, mode };
    }
    stowDroneBay(bayId) {
        const player = this.save.player;
        const bay = player.outfitting?.loadouts?.[player.shipId]?.droneBays?.find(b=>b.bayId===bayId);
        if (!bay) return {ok:false,code:'invalid-bay'};
        delete bay.pendingMode;
        for (const id of bay.unitIds) if (player.droneFleet.unitsById[id]) player.droneFleet.unitsById[id].recallRequested = true;
        if (bay.mode === 'mining' && Object.values(player.droneFleet.unitsById).every(unit => unit.type !== 'mining' || unit.state === 'stowed' || unit.recallRequested)) this.recallMiningDrones('bay-stowed');
        this.persistSave();
        return {ok:true};
    }
    finishDroneBayChanges() {
        const player = this.save.player;
        for (const bay of player.outfitting?.loadouts?.[player.shipId]?.droneBays ?? []) {
            if(bay.pendingInventoryDrone&&!bay.unitIds.some(id=>player.droneFleet.unitsById[id]?.state&&player.droneFleet.unitsById[id].state!=='stowed')){
                const pending=bay.pendingInventoryDrone;delete bay.pendingInventoryDrone;
                this.inventoryCommand(pending.action,pending);continue;
            }
            if (!bay.pendingMode || bay.unitIds.some(id => player.droneFleet.unitsById[id]?.state && player.droneFleet.unitsById[id].state !== 'stowed')) continue;
            this.setDroneBayMode(bay.bayId, bay.pendingMode);
        }
    }
    tradeDrone(type, sell = false) {
        const player = this.save.player, fleet = player.droneFleet, definition = DRONE_TYPES[type];
        if (!definition || !fleet || !player.dockedAt || !this.dockHasService('outfitting')) return {ok:false,code:'service-unavailable'};
        const validation = quoteDroneService(player, {fillSlots:[]});
        if (!validation.ok) return validation;
        let credit;
        if (sell) {
            const id = fleet.lockerIds.find(id => fleet.unitsById[id]?.type === type && fleet.unitsById[id].state === 'stowed' && droneUnitAccessible(player,id));
            if (!id) return {ok:false,code:'no-stock'};
            credit = Math.floor(definition.replacementPrice * .5 * fleet.unitsById[id].hull/definition.maxHull);
            fleet.lockerIds.splice(fleet.lockerIds.indexOf(id),1);
            delete fleet.unitsById[id];
        } else {
            if (cargoFree(player) < 1) return {ok:false,code:'cargo-full'};
            if (player.credits < definition.replacementPrice) return {ok:false,code:'insufficient-credits'};
            if (!Number.isSafeInteger(validation.nextUnitId) || validation.nextUnitId >= Number.MAX_SAFE_INTEGER) return {ok:false,code:'unit-id-exhausted'};
            const id = `drone-unit-${validation.nextUnitId}`;
            fleet.nextUnitId = validation.nextUnitId+1;
            fleet.unitsById[id] = createDroneUnit(id,type); fleet.lockerIds.push(id);
            credit = -definition.replacementPrice;
        }
        player.credits += credit;
        recordSortieCredit(this.save,credit,'drones');
        this._statsDirty = true;
        this.persistSave();
        return {ok:true};
    }
    addCareerWreck(ship,captured=false) {
        const wreck=makeCareerWreck(this,ship,{captured});if(!wreck)return;
        const node=combatWreckNode(wreck);this.wreckNodes.push(node);
        if(!captured)announceWreckDrop(this,wreck,node);
        this.renderer.addCombatLootNode?.(node);this.obstacleGridBuiltAt=-Infinity;
        this.persistSave();return wreck;
    }
    inventoryCommand(action,args={}) {
        if(this.arena)return {ok:false,code:'Career inventory only.'};
        if(['install','remove'].includes(action)&&this.save.player.inventory?.items?.[args.id]?.droneUnitId){
            const player=this.save.player,record=player.inventory.items[args.id],unit=player.droneFleet?.unitsById[record.droneUnitId];
            const slot=inventoryMounts(player.shipId).find(s=>s.key==='droneBays'&&s.mount.id===(args.mountId??record.location?.mountId));
            if(slot&&unit&&(droneUnitAccessible(player,unit.id)||action==='remove'&&record.location?.kind==='installed')){
                const bay=player.outfitting.loadouts[player.shipId].droneBays[slot.index];
                if(bay.unitIds.some(id=>player.droneFleet.unitsById[id]?.state&&player.droneFleet.unitsById[id].state!=='stowed')){
                    bay.pendingInventoryDrone={action,id:args.id,mountId:slot.mount.id};delete bay.pendingMode;
                    for(const id of bay.unitIds)if(player.droneFleet.unitsById[id])player.droneFleet.unitsById[id].recallRequested=true;
                    if(bay.mode==='mining')this.recallMiningDrones('role-change');
                    this.persistSave();return {ok:true,id:args.id,code:'Drones are returning automatically.'};
                }
            }
        }
        if(action==='jettison'){
            if(this.save.player.dockedAt)return {ok:false,code:'Only cargo can be jettisoned.'};
            const item=this.save.player.inventory?.items?.[args.id];if(item?.location?.kind!=='cargo')return {ok:false,code:'Only cargo can be jettisoned.'};
            let contents=[{id:item.id,kind:'equipment',item:{...item,location:{kind:'wreck'}}}];
            if(item.droneUnitId){const fleet=this.save.player.droneFleet,unit=fleet.unitsById[item.droneUnitId];if(!unit||unit.state!=='stowed')return {ok:false,code:'Drones are returning automatically.'};contents=[{id:item.id,kind:'drone',type:unit.type,hull:unit.hull,ammo:unit.ammo}];delete fleet.unitsById[unit.id];fleet.lockerIds=fleet.lockerIds.filter(id=>id!==unit.id);}
            this.makeJettisonCrate(`wreck-${item.id}`,contents);delete this.save.player.inventory.items[item.id];refreshInventoryProjection(this.save.player);this._statsDirty=true;this.persistSave();return {ok:true,code:'Equipment jettisoned.'};
        }
        if(action==='recover-drone'){
            const unit=this.npcDroneUnits?.[args.id],player=this.save.player;
            if(!unit?.orphaned||unit.expiresAt!==undefined||unit.hull<=0||this.save.world.orphanDrones?.[unit.id]?.systemId!==player.systemId||Math.hypot(...unit.position.map((v,i)=>v-player.position[i]))>this.playerStats().salvageRange)return {ok:false,code:'Drone is outside salvage range.'};
            if(cargoFree(player)<1)return {ok:false,code:'Cargo hold is full.'};
            const record=createDroneUnit(unit.id,unit.type);record.hull=unit.hull;record.ammo=unit.ammo;player.droneFleet.unitsById[record.id]=record;player.droneFleet.lockerIds.push(record.id);
            for(const actor of this.ships)if(actor.droneFleet?.unitsById[unit.id])delete actor.droneFleet.unitsById[unit.id];delete this.npcDroneUnits[unit.id];delete this.save.world.orphanDrones[unit.id];refreshInventoryProjection(player);this.persistSave();return {ok:true,code:'Drone recovered into cargo.'};
        }
        if(action==='group')return this.setWeaponGroup(args.mountId,args.group)?{ok:true,code:'Fire group updated.'}:{ok:false,code:'Invalid fire group.'};
        if(action==='select-loot'){this.selectedLootEntry=args.id;return {ok:true,code:'Salvage selection updated.'};}
        const result=action==='recover'?recoverWreckEntry(this,args.wreckId,args.id):equipmentAction(this.save.player,action,{...args,world:{seed:this.save.world.seed,time:this.save.world.time}});
        if(result.ok){if(this.save.player.inventory?.items?.[args.id]?.droneUnitId){const fit=this.save.player.outfitting.loadouts[this.save.player.shipId];for(const bay of fit.droneBays)this.handleTutorialEvent('drone-configured',{mode:bay.mode,locationId:this.save.player.dockedAt,loaded:bay.unitIds.some(Boolean)});}this._statsDirty=true;this.save.player.turretRuntime=[];const stats=this.playerStats();this.save.player.energy=Math.min(this.save.player.energy,stats.energyCapacity);this.save.player.shield=Math.min(this.save.player.shield,stats.shield);this.save.player.hull=Math.min(this.save.player.hull,stats.hull);this.handleTutorialEvent('outfitted',{locationId:this.save.player.dockedAt,reactorInstalled:this.save.player.outfitting.loadouts[this.save.player.shipId].utility.some(id=>equipmentBaseId(id)==='sustained-reactor')});if(result.credit)recordSortieCredit(this.save,result.credit,'outfitting');this.syncWeaponProjection();this.persistSave();}
        return result;
    }
    previewOutfitting(shipId, draft, options = {}) {
        return quoteOutfitting(this.save.player, shipId, draft, {
            ...options,
            locationId: options.locationId ?? this.save.player.dockedAt,
            cargoMass: options.cargoMass ?? cargoMass(this.save.player),
        });
    }
    applyOutfitting(shipId, draftOrQuote, options = {}) {
        if (!this.save.player.dockedAt) {
            this.ui.showToast?.(t('DOCK TO REFIT'), 'warning');
            return { ok: false, code: 'not-docked' };
        }
        if (!this.dockHasService('outfitting')) {
            this.ui.showToast?.(t('Outfitting is not available at this dock.'), 'warning');
            return { ok: false, code: 'service-unavailable' };
        }
        if (!this.dronesSafelyStowed()) return { ok: false, code: 'drones-deployed' };
        // Accept applyOutfitting(quote) as well as the UI's
        // applyOutfitting(shipId, draft, options) shape.
        let targetShipId = shipId;
        let staged = draftOrQuote;
        if (typeof shipId !== 'string') {
            staged = shipId;
            targetShipId = staged?.shipId ?? this.save.player.shipId;
        }
        const beforeStats = targetShipId === this.save.player.shipId ? this.playerStats() : undefined;
        const quote = staged?.quote?.afterState ? staged.quote : staged?.afterState ? staged : this.previewOutfitting(targetShipId, staged, options);
        if (!quote?.ok) {
            const code = quote?.code ?? 'invalid-quote';
            const message = code === 'insufficient-credits'
                ? t('Insufficient credits.')
                : code === 'cargo-over-capacity'
                    ? t('Current cargo would exceed the new capacity.')
                    : code === 'stale-quote'
                        ? t('The fitting changed; review and apply again.')
                        : t('Fitting could not be applied.');
            this.ui.showToast?.(message, 'warning');
            return { ok: false, code, quote };
        }
        const tutorial = this.tutorialSummary();
        if (tutorial?.active && tutorial.stepId === 'fit-upgrade'
            && !quote.afterLoadout.utility.some(id=>equipmentBaseId(id)==='sustained-reactor') && !Object.entries(quote.lockerAfter??{}).some(([id,n])=>n>0&&equipmentBaseId(id)==='sustained-reactor')) {
            this.ui.showToast(t('Install the gifted reactor before selling it.'),'info');
            return {ok:false,code:'tutorial-reactor-reserved'};
        }
        const result = commitOutfitting(this.save.player, quote, {
            locationId: this.save.player.dockedAt,
            cargoMass: cargoMass(this.save.player),
        });
        if (!result.ok) {
            this.ui.showToast?.(result.code === 'stale-quote' ? t('The fitting changed; review and apply again.') : t('Fitting could not be applied.'), 'warning');
            return { ...result, quote };
        }
        this.save.player.droneFleet = normalizeDroneFleet(this.save.player.droneFleet,
            this.save.player.outfitting.loadouts, { activeShipId: this.save.player.shipId });
        if(!this.arena)normalizeEquipmentInventory(this.save.player);
        this._statsDirty = true;
        // Matching racks keep their magazine. A newly fitted ordnance type is
        // deliberately empty until the separate refill service loads it.
        normalizeLauncherMagazines(this.save.player);
        const afterStats = targetShipId === this.save.player.shipId ? this.playerStats() : undefined;
        if (Number(quote.netCost) > 0)
            recordSortieCredit(this.save, -Number(quote.netCost), 'outfitting');
        else if (Number(quote.netCost) < 0)
            recordSortieCredit(this.save, -Number(quote.netCost), 'other');
        const outfitSlots = ['guns', 'launchers', 'power', 'drive', 'defense', 'utility'];
        const beforeIds = outfitSlots.flatMap((key) => quote.beforeLoadout?.[key] ?? []).filter(Boolean);
        const afterIds = outfitSlots.flatMap((key) => quote.afterLoadout?.[key] ?? []).filter(Boolean);
        const beforeCounts = beforeIds.reduce((counts, id) => {
            counts[id] = (counts[id] ?? 0) + 1;
            return counts;
        }, {});
        for (const id of afterIds) {
            beforeCounts[id] = (beforeCounts[id] ?? 0) - 1;
            if (beforeCounts[id] < 0 && !OUTFIT_ITEMS[id]?.factoryFit)
                recordSortieUpgrade(this.save, id);
        }
        if (beforeStats && afterStats) {
            // A refit changes the ceiling, not the live condition. Preserve
            // damage while fitting a larger grid; only clamp values that no
            // longer fit after an upgrade is removed. Repair/refill remains a
            // separate paid service at the berth.
            this.save.player.shield = clamp(this.save.player.shield, 0, afterStats.shield);
            this.save.player.hull = clamp(this.save.player.hull, 0, afterStats.hull);
            this.save.player.energy = clamp(this.save.player.energy, 0, afterStats.energyCapacity);
            this.syncWeaponProjection();
        }
        this.save.player.turretRuntime=[];
        this.ui.showToast?.(t('Outfitting applied.'), 'success');
        this.ui.refreshDock?.(this.save);
        this.audio.play('equip');
        this.persistSave();
        if(!this.save.player.weaponGroupHelpSeen && quote.afterLoadout.guns.some((id,index)=>id && id!==quote.beforeLoadout.guns[index])) {
            this.save.player.weaponGroupHelpSeen=true;
            this.ui.outfitGroupHelp=true;
            this.persistSave();
        }
        this.handleTutorialEvent('outfitted',{locationId:this.save.player.dockedAt,reactorInstalled:quote.afterLoadout.utility.some(id=>equipmentBaseId(id)==='sustained-reactor')});
        return { ok: true, code: 'committed', quote, result, credits: this.save.player.credits };
    }
    buyEquipment(equipmentId) {
        if (!this.save.player.dockedAt) {
            this.ui.showToast?.(t('DOCK TO REFIT'), 'warning');
            return { ok: false, code: 'not-docked' };
        }
        if (!this.dockHasService('outfitting')) {
            this.ui.showToast?.(t('Outfitting is not available at this dock.'), 'warning');
            return { ok: false, code: 'service-unavailable' };
        }
        const item = outfitItem(equipmentId);
        if (!item) {
            this.ui.showToast?.(t('Unknown module.'), 'warning');
            return { ok: false, code: 'unknown-item' };
        }
        const shipId = this.save.player.shipId;
        normalizeOutfitting(this.save.player);
        const loadout = loadoutFor(this.save.player, shipId);
        const spec = HULL_HARDPOINTS[shipId];
        const key = item.category === 'gun' ? 'guns' : item.category === 'launcher' ? 'launchers' : item.category;
        const mounts = spec?.[key] ?? [];
        const index = mounts.findIndex((mount, mountIndex) => !loadout[key]?.[mountIndex] && itemFitsMount(item, mount));
        if (index < 0) {
            this.ui.showToast?.(t('No compatible empty hardpoint.'), 'warning');
            return { ok: false, code: 'no-compatible-mount' };
        }
        loadout[key][index] = item.id;
        return this.applyOutfitting(shipId, loadout, { locationId: this.save.player.dockedAt });
    }
    buyShip(shipId, keepCurrent = false) {
        const dock = this.save.player.dockedAt;
        if (!this.dockHasService('shipyard')) {
            this.ui.showToast(t('No shipyard is available at this dock.'), 'warning');
            return { ok: false, code: 'service-unavailable' };
        }
        if (!dock || (!(LOCATIONS[dock].shipsForSale ?? []).includes(shipId) && !this.save.player.storedShips?.[shipId])) {
            this.ui.showToast(t('That hull is not for sale at this location.'), 'warning');
            return { ok: false, code: 'not-for-sale' };
        }
        if (!this.dronesSafelyStowed()) return { ok: false, code: 'drones-deployed' };
        if (this.save.player.shipId === shipId)
            return { ok: false, code: 'already-owned' };
        const carriedMass = cargoMass(this.save.player);
        const quote = quoteShipTrade(this.save.player, shipId, { cargoMass: carriedMass, keepCurrent });
        if (!quote.ok) {
            const message = quote.code === 'reputation-required' ? `Alliance standing ${quote.requiredReputation} required.` : quote.code === 'insufficient-credits'
                ? t('Insufficient credits after trade-in.')
                : quote.code === 'cargo-over-capacity'
                    ? t('Current cargo exceeds the new hull capacity.')
                    : t('Ship trade could not be completed.');
            this.ui.showToast(message, 'warning');
            return quote;
        }
        const result = commitShipTrade(this.save.player, quote, { cargoMass: carriedMass });
        if (!result.ok) {
            this.ui.showToast(t('Ship trade changed; review it again.'), 'warning');
            return result;
        }
        recordSortieCredit(this.save, this.save.player.credits - quote.creditsBefore, 'ship');
        this.abandonMiningDrones('ship-changed');
        this.recallPdcDrones('ship-changed');
        this.renderer?.clearDrones?.();
        this.save.player.droneFleet = normalizeDroneFleet(this.save.player.droneFleet,
            this.save.player.outfitting.loadouts, { activeShipId: this.save.player.shipId });
        this._statsDirty = true;
        this.ui.setCockpitShip(shipId);
        // The next session preloads the active hull, including baked liveries.
        // Start those same dependencies now so a bought ship can resume offline.
        this.renderer?.preloadGlbShips?.([playerShipVariant(shipId)]);
        if (!quote.switching) this.initializeCommissionedShipState(this.playerStats());
        else normalizeLauncherMagazines(this.save.player);
        this.syncWeaponProjection();
        // The new hull, wallet and stored-ship list show the completed trade.
        this.audio.play('reward', 1);
        this.ui.refreshDock(this.save);
        this.persistSave();
        return { ok: true, code: 'traded', shipId, quote: result.quote };
    }
    switchShip(shipId) {
        return this.buyShip(shipId, true);
    }
    joinGuild(guildId) {
        const result = joinGuild(this.save, guildId, this.save.player.dockedAt);
        if(result.ok)this.ui.pushEvent(result.message,'success');
        else this.ui.showToast(result.message,'warning');
        this.audio.play(result.ok ? 'reward' : 'deny', 0.9);
        this.ui.refreshDock(this.save);
        this.persistSave();
        return result;
    }
    talkToNpc(personId, topicId = 'greeting') {
        const dock = this.save.player.dockedAt;
        const person = [...(LOCATIONS[dock]?.people ?? []),...tutorialPeople(this.save,dock)].find((entry) => entry.id === personId);
        if (!person)
            return { ok: false };
        const topic = typeof topicId === 'string' && /^[a-z-]{1,32}$/.test(topicId) ? topicId : 'greeting';
        if (!this.save.world.npcMemory || typeof this.save.world.npcMemory !== 'object')
            this.save.world.npcMemory = {};
        const memory = this.save.world.npcMemory[personId] ?? { met: false, metAt: this.save.world.time, lastTalkedAt: this.save.world.time, talks: 0, topics: {} };
        if (!memory.met) {
            memory.met = true;
            memory.metAt = this.save.world.time;
        }
        memory.lastTalkedAt = this.save.world.time;
        memory.talks = Math.max(0, Number(memory.talks) || 0) + 1;
        memory.topics = memory.topics && typeof memory.topics === 'object' ? memory.topics : {};
        memory.topics[topic] = Math.max(0, Number(memory.topics[topic]) || 0) + 1;
        memory.lastTopic = topic;
        this.save.world.npcMemory[personId] = memory;
        this.handleTutorialEvent('talked', { personId, topicId: topic, locationId: dock });
        this.persistSave();
        return { ok: true, memory };
    }
    acknowledgeMissionSettlements() {
        if (!Array.isArray(this.save.world.missionSettlements) || this.save.world.missionSettlements.length === 0)
            return false;
        this.save.world.missionSettlements = [];
        this.ui.refreshDock(this.save);
        this.persistSave();
        return true;
    }
    openMap(destinationId) {
        this.ui.showMap(this.buildNavigationMapModel(), destinationId);
    }
    toggleTransponder() {
        if (this.save.player.dockedAt)
            return;
        const dark = this.save.player.transponder !== false;
        this.save.player.transponder = !dark;
        this.ui.pushSensor(dark
            ? t('Identity offline. Cut thrust and avoid weapons or beams to cool your signature.')
            : t('Identity online. Sensors can resolve your ship at full range.'), dark ? 'warning' : 'success', 4200, t(dark ? 'IDENTITY OFF' : 'IDENTITY ON'));
        this.audio.play('weaponSwitch', .65);
        this.persistSave();
    }
    saveNow() {
        const ok = this.persistSave();
        this.ui.showToast(ok ? t('Career state saved locally.') : t('Save failed in this browser context.'), ok ? 'success' : 'danger', undefined, t(ok ? 'CAREER SAVED' : 'SAVE FAILED'));
    }
    resumeFlight() {
        this.ui.hidePause();
        this.ui.hideMap();
        this.ui.hideShipMenu();
        this.ui.hideChatLog?.();
    }
    setPageVisible(visible) {
        this.lastFrame = performance.now();
        this.simAccumulator = 0;
        this.renderBudget?.reset();
        const context = this.audio?.context;
        if (context && context.state !== 'closed')
            void (visible ? context.resume() : context.suspend()).catch(() => {});
    }
    openShipMenu() {
        if(this.save.player.raceReturn)return;
        if (this.save.player.dockedAt)
            return;
        this.handleTutorialEvent('flight-lesson',{id:'ship-monitor'});
        this.ui.showShipMenu();
    }
    quitToTitle() {
        this.persistSave();
        this.dispose();
        this.onQuit();
    }
    setShipPaint(paint) {
        const player = this.save.player;
        if (!player.dockedAt || !this.dockHasService('repair') || this.save.arena) return false;
        const custom=normalizePaintDesign(paint,player.shipId);
        if (!custom&&!FLEET_PAINTS[player.shipId]?.paints.some(p => p.id === paint)) return false;
        paint=custom??paint;
        if (samePaint(player.shipPaints?.[player.shipId],paint)) return false;
        const cost = repaintCost(player);
        if (player.credits < cost) return false;
        if (!player.shipPaints || typeof player.shipPaints !== 'object' || Array.isArray(player.shipPaints)) player.shipPaints = {};
        player.credits -= cost;
        player.shipPaints[player.shipId] = paint;
        recordSortieCredit(this.save, -cost, 'paint');
        this.persistSave();
        this.ui.refreshDock(this.save);
        return true;
    }
    setSetting(key, value) {
        if (key === 'music' || key === 'effects' || key === 'voices' || key === 'touchScale') {
            this.save.settings[key] = Number(value);
        }
        else if (key === 'controllerBindings') {
            this.save.settings.controllerBindings = normalizeControllerBindings(value);
            this.input.configureGamepad(this.save.settings);
        }
        else if (key === 'controllerDeadzone' || key === 'controllerSensitivity') {
            this.save.settings[key] = Number(value);
            this.input.configureGamepad(this.save.settings);
        }
        else if (key === 'tiltSensitivity') {
            this.save.settings.tiltSensitivity = Number(value);
            this.input.configureTilt({ tiltSensitivity: this.save.settings.tiltSensitivity });
        }
        else if (key === 'steering') {
            this.save.settings.steering = 'stick';
            this.input.disableTilt();
            this.ui.setTouchSteering('stick');
        }
        else if (key === 'tiltInvertPitch' || key === 'tiltInvertYaw') {
            this.save.settings[key] = Boolean(value);
            this.input.configureTilt({ [key]: this.save.settings[key] });
        }
        else if (key === 'flightAssist' || key === 'aimAssist' || key === 'vibration' || key === 'reducedDamageEffects' || key === 'easyMode' || key === 'fullscreenOnStart') {
            this.save.settings[key] = Boolean(value);
            if (key === 'vibration') {
                this.input.configureGamepad(this.save.settings);
                if (!value) this.haptics?.stop();
            }
        }
        else if (key === 'quality' && (value === 'auto' || value === 'low' || value === 'high')) {
            this.save.settings.quality = value;
            this.resetQualitySample();
            this.renderer?.setQualityMode(value);
            this.qualityScale = value === 'low' && !(this.renderer?.touchDevice || this.renderer?.isIOS) ? 0.72 : 1;
            this.renderer?.setQualityScale(this.qualityScale);
        }
        else if (key === 'powerMode' && ['auto','battery','performance'].includes(value)) {
            this.save.settings.powerMode = value;
            this.renderBudget?.clear();
            this.resetQualitySample();
        }
        else if (key === 'language' && (value === 'de' || value === 'en')) {
            this.save.settings.language = value;
            setLanguage(value);
        }
        this.audio.setVolumes(this.save.settings.music, this.save.settings.effects, this.save.settings.voices);
        this.ui.setTouchScale(this.save.settings.touchScale);
        this.persistSave();
        // A language change reloads the page so the static HUD/title shell is
        // rebuilt in the new language; the save (position included) is already
        // persisted above, so the pilot resumes where they were.
        if (key === 'language' && typeof location !== 'undefined')
            location.reload();
    }
    sampleFlightQuality(now) {
        const phone = this.renderer.touchDevice || this.renderer.isIOS;
        if (!(this.save.settings.quality === 'auto' || phone) || this.save.player.dockedAt || this.ui.isModalOpen || this.ui.planetTransitOverlay?.dataset.awaitingFlight === 'true') {
            this.resetQualitySample();
            return;
        }
        if (!Number.isFinite(now)) return;
        const targetFps = this.renderBudget?.target(this.save.settings.powerMode, this.renderer.touchDevice)
            ?? flightFrameRate(this.save.settings.powerMode, this.renderer.touchDevice);
        if (targetFps !== this.qualitySampleTarget) {
            this.qualitySampleTarget = targetFps;
            this.resetQualitySample();
        }
        if (!Number.isFinite(this.fpsSampleAt) || now < this.fpsSampleAt) {
            this.fpsSampleAt = now;
            this.fpsFrames = 0;
            return;
        }
        this.fpsFrames += 1;
        const elapsed = (now - this.fpsSampleAt) / 1000;
        if (elapsed < 1.2) return;
        // Render animation dt is intentionally capped after a stall; using it
        // here hid the true frame rate and delayed recovery in dense scenes.
        const fps = this.fpsFrames / elapsed;
        const scale = this.qualityScale ?? this.renderer.lastQualityScale ?? 1;
        if (phone) {
            this.slowQualityWindows = fps < targetFps * .9 ? (this.slowQualityWindows ?? 0) + 1 : 0;
            this.fastQualityWindows = fps > targetFps * .97 ? (this.fastQualityWindows ?? 0) + 1 : 0;
            if (this.slowQualityWindows >= 2) {
                this.qualityScale = Math.max(.7, scale - .1);
                this.slowQualityWindows = 0;
            } else if (this.fastQualityWindows >= 5) {
                this.qualityScale = Math.min(1, Math.round((scale + .1) * 10) / 10);
                this.fastQualityWindows = 0;
            }
        } else if (fps < targetFps * 0.75)
            this.qualityScale = Math.max(0.5, scale - 0.15);
        else if (fps > targetFps * 0.93)
            this.qualityScale = Math.min(1, scale + 0.04);
        this.renderer.setQualityScale?.(this.qualityScale ?? scale);
        this.fpsSampleAt = now;
        this.fpsFrames = 0;
    }
    leadRotation = new THREE.Quaternion();
    leadPoint = new THREE.Vector3();
    leadForward = new THREE.Vector3();
    leadTuple = new Float64Array(3);
    leadScreen = {};
    leadTargetScreen = {};
    // The lead diamond stays on screen behind cockpit struts: the HUD then
    // draws it over the frame (behindFrame) instead of dropping it.
    visibleLeadPoint(screen) {
        return screen.visible && screen.x >= 0 && screen.x < this.renderer.viewportWidth &&
            screen.y >= 0 && screen.y < this.renderer.viewportHeight;
    }
    combatSightBlocked() {
        const p=this.save.player;
        return p.hull<=0 || this.deathTimer>0 || p.dockedAt || this.ui.isModalOpen ||
            this.deploymentActive() || this.autopilot || (this.hyperdriveFx && this.hyperdriveFx!=='none');
    }
    volleyHitsTarget(ship, aimTarget, speed, fit, spec, group) {
        if(this.gunCooldown>0)return false;
        const p=this.save.player, now=this.save.world.time;
        const position=this.tmpP1.fromArray(p.position), orientation=this.tmpPlayerOrientation.fromArray(p.rotation);
        const nose=this.tmpP2.copy(FORWARD).applyQuaternion(orientation);
        let energy=p.energy??this.playerStats().energyCapacity, firedA=false, firedB=false, counter=this.projectileCounter;
        for(let offset=0;offset<spec.guns.length;offset++){
            const i=((this.gunFairStart??0)+offset)%spec.guns.length, mount=spec.guns[i];
            const gun=this.readyMountedGun(fit,mount,i,group,firedA,firedB);
            if(!gun)continue;
            energy-=(gun.energyCost??0)*disruptionFactor(p,now);
            if(energy < -1e-9)break;
            if(fit.fireGroups?.assignments?.[mount.id]==='B')firedB=true;else firedA=true;
            const pellets=gun.pellets??1, firstShot=counter;
            if(gun.kind!=='beam')counter+=pellets;
            if(gun.kind==='beam'||gun.speed!==speed)continue;
            const muzzle=this.mountedGunAnchor(p,i,orientation,position,this.tmpP5);
            const aim=this.weaponAimDirection(position,p.velocity,gun,aimTarget,nose,this.tmpP6,muzzle,ship);
            const scatter=gun.kind==='ripper'||gun.kind==='pdc';
            const rng=scatter?this.mountedScatterRandom(firstShot,mount.id):null;
            // In the target's translating frame, the hull is stationary and
            // the shot inherits the firing ship's velocity minus the target's.
            for(let pellet=0;pellet<pellets;pellet++){
                const dir=scatter?this.spreadDirection(aim,this.tmpD.copy(RIGHT).applyQuaternion(orientation),
                    this.tmpE.copy(UP).applyQuaternion(orientation),gun.spreadRad??0,rng,this.tmpP0):aim;
                const start=this.tmpF.copy(muzzle);
                if(scatter)start.addScaledVector(dir,.35);
                const end=this.tmpG.copy(dir).multiplyScalar(gun.speed).add(this.tmpH.fromArray(p.velocity))
                    .sub(this.tmpH.fromArray(ship.velocity)).multiplyScalar(gun.life).add(start);
                if(segmentShipHullHit(start,end,ship,.12)!==undefined)return true;
            }
        }
        return false;
    }
    // The slowest projectile gun in the active fire group: the lead the pilot must fly.
    aimGun() {
        const p = this.save.player;
        const fit = p.outfitting?.loadouts?.[p.shipId];
        const mounts = HULL_HARDPOINTS[p.shipId]?.guns;
        if (!fit || !mounts) return;
        const group = this.activeFireGroup();
        let gun;
        for (let i = 0; i < mounts.length; i++) {
            if (group !== 'ALL' && (fit.fireGroups?.assignments?.[mounts[i].id] ?? 'A') !== group) continue;
            const weapon = weaponForOutfit(fit.guns[i]);
            if (weapon && weapon.kind !== 'beam' && (!gun || weapon.speed < gun.speed ||
                weapon.speed===gun.speed && weapon.life>gun.life)) gun = weapon;
        }
        return gun;
    }
    leadSolution() {
        const p = this.save.player;
        const mesh = this.renderer.shipMeshes?.get(p.currentTargetId);
        if (!mesh?.visible || this.combatSightBlocked() || p.mode !== 'combat') return;
        let ship;
        for (let i = 0; i < this.ships.length; i++) {
            if (this.ships[i].id === p.currentTargetId) {
                ship = this.ships[i];
                break;
            }
        }
        if (!ship || ship.hull <= 0 || ship.surrendered || ship.captured) return;
        const fit = p.outfitting?.loadouts?.[p.shipId];
        const group = this.activeFireGroup();
        const gun = this.aimGun();
        if (!gun) return;
        const origin = this.renderer.camera.position;
        const point = this.leadPoint.copy(mesh.position);
        const aimTarget=this.leadAimTarget??={kind:'ship'};
        aimTarget.id=ship.id;aimTarget.mount=undefined;
        if (this.capitalSubtarget?.id === ship.id && Number.isInteger(this.capitalSubtarget.index)) {
            capitalMountPosition(ship, this.capitalSubtarget.index, point);
            aimTarget.mount=this.capitalSubtarget.index;
            aimTarget.position=point.toArray(this.leadMountTuple??=new Float64Array(3));
            point.sub(this.leadForward.fromArray(ship.position))
                .applyQuaternion(this.leadRotation.fromArray(ship.rotation).invert())
                .applyQuaternion(mesh.quaternion).add(mesh.position);
        }
        const range = weaponRange(gun), distance = point.distanceTo(origin);
        if (distance > 1.5 * range || !this.visibleLeadPoint(this.renderer.projectToScreen(point, this.leadTargetScreen))) return;
        const time = relativeIntercept(origin, point.toArray(this.leadTuple), p.velocity, ship.velocity, gun.speed, point);
        if (!Number.isFinite(time)) return;
        const screen = this.renderer.projectToScreen(point.add(origin), this.leadScreen);
        if (!this.visibleLeadPoint(screen)) return;
        screen.inRange = time <= gun.life;
        screen.solution = screen.inRange && this.volleyHitsTarget(ship,aimTarget,gun.speed,fit,HULL_HARDPOINTS[p.shipId],group);
        screen.close = Math.hypot(screen.x - this.leadTargetScreen.x, screen.y - this.leadTargetScreen.y) < 8;
        screen.relation = this.shipRelation(ship);
        screen.behindFrame = !this.ui.cockpitPointVisible(screen.x, screen.y);
        return screen;
    }
    syncRender(dt, now, retainDepartureFilm=false) {
        if(this.renderer.veil){this.renderer.veilTime=this.save.world.time;this.renderer.veilSheets=this.veilSheets;}
        if(this.renderer.coverVisuals?.size)this.renderer.syncCover(clamp(this.simAccumulator/SIM_STEP,0,1),dt);
        if (this.arena?.observer) {
            const focus = this.updateObserverFocus();
            this.renderer.setCockpitVisible(false);
            this.renderer.updateObserverCamera(focus, this.observerZoom, dt);
            const alpha = clamp(this.simAccumulator / SIM_STEP, 0, 1);
            this.renderer.syncShips(this.ships, alpha, this.observerStarted ? this.save.world.time : undefined, dt, this.deckWeather);
            this.renderer.syncProjectiles(this.projectiles, this.projStore, alpha);
            this.renderer.syncPickups(this.pickups, this.pickupStore, alpha);
            this.renderDroneFleet??={unitsById:{}};this.renderDroneFleet.unitsById=droneUnits(this);
            this.renderer.syncDrones?.(this.renderDroneFleet, undefined, alpha, undefined, dt);
            this.renderer.render();
            this.ui.updateObserverView(this.observerViewModel());
            this.renderFrameCount = (this.renderFrameCount ?? 0) + 1;
            this.sampleFlightQuality(now);
            return;
        }
        const stats = this.playerStats();
        const vv = this.save.player.velocity;
        const speed = Math.hypot(vv[0], vv[1], vv[2]);
        const fxState = this.hyperdriveFxState();
        // Interpolation fraction: where the next sim step sits between the last
        // completed step (prev*) and the current state. Zero when docked/paused.
        const alpha = clamp(this.simAccumulator / SIM_STEP, 0, 1);
        this.renderer.hullCameraSpeed = speed;
        this.renderer.raceSpeedIntensity=this.activeRace?.state==='running'?clamp((speed/Math.max(1,stats.maxSpeed)-.8)/.9,0,1):0;
        this.renderer.updateCamera(this.save.player.position, this.save.player.prevPosition, this.save.player.rotation, this.save.player.prevRotation, this.save.player.angularVelocity, clamp(speed / Math.max(1, stats.afterburnSpeed), 0, 2), this.afterburning || (this.autopilot && speed > stats.afterburnSpeed), dt, alpha);
        this.renderer.setHyperdriveFx(fxState.fx, fxState.progress, dt);
        if(!this.save.settings.reducedDamageEffects && this.shakeStrength>0){
            const age=this.save.world.time-this.shakeAt, fade=Math.max(0,1-age/.24);
            if(fade>0 && age>=0){
                const amp=.014*this.shakeStrength*fade*fade;
                this.renderer.camera?.rotateX(Math.sin(age*76+.7)*amp);
                this.renderer.camera?.rotateY(Math.sin(age*57)*amp*.6);
            }else this.shakeStrength=0;
        }
        this.renderer.setLandingGuide?.(null);
        this.renderer.setDamageWarning(1 - this.save.player.hull / stats.hull, this.save.settings.reducedDamageEffects);
        // The sun swells only while an escort is racing its storm clock. The
        // last 90 s are visible from the cockpit, not just a monitor number.
        const storm = this.save.world.distress?.active;
        const stormLeft = storm?.variant === 'debris' && storm.progress?.method === 'escape'
            ? Number(storm.progress.burstAt) - Number(this.save.world.time)
            : Infinity;
        this.renderer.setSolarFront?.(Number.isFinite(stormLeft) ? clamp((90 - stormLeft) / 90, 0, 1) : 0);
        const arrivalTime = this.deploymentActive() || (this.arena?.run && this.save.arenaRun?.countdown > 0)
            ? undefined : this.save.world.time;
        // Let the first two flight draws finish before distant traffic shares the link.
        const allowDistantPrefetch = dt > 0 && !this.launchPreparing && this.renderFrameCount - this.flightStartFrame >= 2;
        this.renderer.syncShips(this.ships, alpha, arrivalTime, dt, this.deckWeather, allowDistantPrefetch);
        this.renderer.syncDistressBeacons?.(this.distressBeaconView());
        this.renderer.syncDistressPocket?.(this.distressPocketView(),dt);
        this.renderer.syncProjectiles(this.projectiles, this.projStore, alpha);
        this.renderer.syncPickups(this.pickups, this.pickupStore, alpha);
        this.renderDroneFleet??={unitsById:{}};this.renderDroneFleet.unitsById=droneUnits(this);
        this.renderer.syncDrones?.(this.renderDroneFleet, this.miningDroneContext, alpha, this.save.player, dt);
        this.renderer.render();
        this.renderFrameCount = (this.renderFrameCount ?? 0) + 1;
        if(this.combatSightBlocked())this.hitTickUntil=0;
        this.ui.updateSight?.(this.leadSolution(),this.save.world.time < this.hitTickUntil ? this.hitTick : undefined);
        if (!this.save.player.dockedAt && now - this.lastHudUpdate > 42) {
            this.lastHudUpdate = now;
            const model = this.buildHudModel();
            this.arena?.multiplayer?.decorateHud(model);
            this.ui.updateHud(model);
        }
        if(this.ui.updateCapitalMarkers&&this.renderer.camera){
            let ship;
            if(!this.save.player.dockedAt&&this.save.player.currentTargetId){
                for(const actor of this.ships)if(actor.id===this.save.player.currentTargetId&&actor.hull>0&&actor.capitalMountHull&&!actor.captured){ship=actor;break;}
            }
            if(ship||this.capitalMarkers?.ship){
                const markers=this.capitalMarkers??=new CapitalMarkers();
                const dt=Math.min(.1,(now-(this.capitalMarkerTime??now))/1000);this.capitalMarkerTime=now;
                const count=markers.update(ship,this.renderer.camera.position,dt,this.capitalSubtarget?.id===ship?.id?this.capitalSubtarget?.index:undefined,this.renderer.shipMeshes?.get(ship?.id));
                for(let i=0;i<count;i++){
                    const e=markers.entries[i];if(!e.opacity)continue;
                    this.renderer.projectToScreen(e.point,e.screen);
                    if(!this.markerPointVisible(e.screen))e.opacity=0;
                }
                this.ui.updateCapitalMarkers(markers.entries,count,ship);
            }
        }
        if(this.ui.updateOrdnanceMarkers&&this.renderer.camera){
            const markers=this.ordnanceMarkers??=new OrdnanceMarkers();
            const flying=!this.save.player.dockedAt&&this.save.player.hull>0&&!this.arena?.observer;
            const count=flying?markers.update(this,this.aimGunFn??=()=>this.aimGun()):0;
            if(count||this.ordnanceMarkerCount)this.ui.updateOrdnanceMarkers(markers.entries,count);
            this.ordnanceMarkerCount=count;
        }
        const shakeActive=!this.save.settings.reducedDamageEffects && this.shakeStrength>0;
        if(shakeActive || this.bracketWasShaking){
            const target=this.getTargetRef(false);
            const projection=target && this.renderer.projectTargetToScreen?.(target.kind,target.id,target.position,target.mount);
            this.ui.updateShakenBracket?.(projection,projection && this.targetEdge(projection,true),shakeActive);
        }
        this.bracketWasShaking=shakeActive;
        if(!retainDepartureFilm && !this.save.player.dockedAt && this.ui.planetTransitOverlay?.dataset.awaitingFlight==='true'){
            this.ui.completeDepartureTransit();
            if(this.departureHandoff){
                this.departureHandoff=undefined;
                this.departurePresented=true;
            }
        }
        this.sampleFlightQuality(now);
    }
    // throughFrame: the locked target's bracket stays where the target is and
    // draws over the cockpit frame; only leaving the viewport turns it into
    // the edge arrow. Other markers (comms, race vector) still yield to struts.
    markerPointVisible(p,throughFrame=false){
        return p.visible&&!p.behind&&p.x>=0&&p.x<this.renderer.viewportWidth&&p.y>=0&&p.y<this.renderer.viewportHeight
            &&(throughFrame||(this.ui?.cockpitPointVisible?.(p.x,p.y,this.save.player.shipId)??true));
    }
    targetEdge(projection, throughFrame = false, out) {
        const width = this.renderer.viewportWidth;
        const height = this.renderer.viewportHeight;
        if(this.markerPointVisible(projection,throughFrame))return undefined;
        const cx = width / 2;
        const cy = height / 2;
        let vx = projection.x - cx;
        let vy = projection.y - cy;
        if (projection.behind) {
            vx = -vx;
            vy = -vy;
        }
        // The off-screen arrow is 84px across (see .target-edge-pointer); the
        // clamp keeps its center 69px from the edge so the whole pointer —
        // chevron, halo, and distance label — stays on screen.
        const margin = 69;
        const halfW = Math.max(1, width / 2 - margin);
        const halfH = Math.max(1, height / 2 - margin);
        let t = Number.POSITIVE_INFINITY;
        if (vx > 0.0001)
            t = Math.min(t, halfW / vx);
        else if (vx < -0.0001)
            t = Math.min(t, -halfW / vx);
        if (vy > 0.0001)
            t = Math.min(t, halfH / vy);
        else if (vy < -0.0001)
            t = Math.min(t, -halfH / vy);
        if (!Number.isFinite(t))
            t = 1;
        const angle = Math.atan2(vy, vx);
        const edge=out??{};
        edge.x=cx+vx*t;edge.y=cy+vy*t;edge.angleDeg=(angle*180)/Math.PI+90;
        return edge;
    }
    buildHudModel() {
        const stats = this.playerStats();
        const player = vec(this.save.player.position, this.tmpShipPlayer);
        const vv = this.save.player.velocity;
        const speed = Math.hypot(vv[0], vv[1], vv[2]);
        const nav = LOCATIONS[this.save.player.navTargetId];
        const target = this.getTargetRef();
        const launcherMagazines = launcherMagazineEntries(this.save.player);
        const selectedLauncher = launcherMagazines.find((entry) => entry.selected);
        const tooFast=(target?.kind==='ship'||target?.kind==='drone')&&this.rackMotionBlocksLaunch(launcherMagazines,target.id);
        const drones = this.miningDroneHud();
        let hudTarget;
        if (target) {
            // Project the exact rendered transform. Moving contacts are drawn
            // between sim steps; using their newer raw state made the bracket
            // lead and wiggle around the visible target while steering.
            const projection = this.renderer.projectTargetToScreen(target.kind, target.id, target.position, target.mount);
            const edge = this.targetEdge(projection, true);
            const distance = this.surfaceDistance(player, target);
            const onScreen = projection.visible && !projection.behind&&!edge;
            const screen = { screenX: projection.x, screenY: projection.y, onScreen, edge,
                behindFrame: onScreen && !this.ui.cockpitPointVisible(projection.x, projection.y) };
            if (target.kind === 'ship') {
                const ship = this.ships.find((entry) => entry.id === target.id);
                const targetForward = this.tmpRadarPos.copy(FORWARD).applyQuaternion(quat(ship.rotation, this.tmpRadarInv));
                const playerInv = quat(this.save.player.rotation, this.tmpRadarInv).invert();
                const targetLocal = targetForward.applyQuaternion(playerInv);
                const heading = Math.atan2(targetLocal.x, -targetLocal.z);
                const claimable = this.hasCaptureClaim(ship);
                const captureAvailable = claimable && this.boardable(ship) && distance <= stats.scanRange;
                const surrenderReadout = ship.captured
                    ? t('CAPTURED · HULL DRIFTING')
                    : claimable
                        ? ship.fleeing
                            ? t('SURRENDERED · RUNNING · HIT TO DISABLE')
                            : captureAvailable
                                ? t('BOARDING {percent}%', { percent: Math.round((ship.boardingProgress ?? 0) * 100) })
                                : t('SURRENDERED · CLOSE IN TO BOARD')
                        : t('SURRENDERED · NO CLAIM');
                const identified = Boolean(ship.identifiedByPlayer || ship.scanned);
                hudTarget = {
                    kind: 'ship',
                    name: identified ? ship.name : t('UNRESOLVED CONTACT'),
                    capitalClass: ship.capitalClass,
                    capitalSubtarget: !!ship.capitalMountHull,
                    capitalAttack: ship.capitalAttack,
                    capitalTorpedoWarning: ship.capitalTorpedoWarning,
                    capitalSelectedLabel: capitalHull(ship)?.mounts[target.mount]?.labelKey,
                    capitalSelectedMax: capitalHull(ship)?.mounts[target.mount]?.hull,
                    capitalCompact: capitalHull(ship)?.mounts[target.mount]?.compact,
                    capitalAttackRemaining: ship.capitalAttackRemaining,
                    capitalDisarmed: ship.capitalDisarmed,
                    capitalMount: target.mount,
                    capitalShielded: ship.shield>0,
                    capitalSelected: Number.isInteger(target.mount)?ship.capitalMountHull[target.mount]:undefined,
                    hostile: ship.hostile,
                    relation: this.shipRelation(ship),
                    surrendered: ship.surrendered,
                    captured: ship.captured,
                    captureClaimable: Boolean(claimable),
                    captureAvailable,
                    boardable: this.boardable(ship),
                    variant: ship.variant ?? shipVariantForRole(ship.role),
                    heading,
                    subtitle: identified
                        ? `${this.shipRoleLabel(ship)} · ${ship.surrendered ? t('SURRENDERED') : ship.hostile ? t('HOSTILE') : t(FACTION_LABEL(ship.faction))}${this.save.world.time < (ship.distressUntil ?? 0) ? ` · ${t('DISTRESS')}` : ''}`
                        : `${t('UNKNOWN VESSEL')} · ${t('NO ID')}`,
                    // The monitor's readout line carries the pilot profile so a
                    // locked target's habits are visible at a glance — job and
                    // skill tier, prefixed with the recognition marker when the
                    // pilot remembers the player (spared or escaped). Temperament
                    // stays off the HUD: it reads through behavior and comms.
                    trafficCapital: Boolean(TRAFFIC_HULLS[ship.variant]),
                    readout: lockJammed(this,this.save.player,ship)?t('JAMMED'):ship.captured || ship.surrendered ? surrenderReadout
                        : ship.capitalMountHull && identified ? capitalReadout(ship)
                        : ship.gunsDamaged && (!ship.crippled || Math.floor(this.save.world.time / 2) % 2) ? t('GUNS DAMAGED') : ship.crippled ? t('DRIVE DAMAGED') : !identified
                            ? distance > stats.scanRange
                                ? t('TRACK STABLE · CLOSE TO IDENTIFY')
                                : t('IDENTIFYING…')
                        : ship.scanned
                            // One clear word for what the ship is DOING right
                            // now (shipActionWord), plus the pilot tier — the
                            // old full task line (TRADING — HELIX → VESPER)
                            // never fit the monitor's readout slot.
                            ? `${t(this.shipActionWord(ship))}${ship.pilot ? ` · ${ship.recognizesPlayer ? `${SPARED_MARK} ` : ''}${t(TIER_LABELS[ship.pilot.tier] ?? ship.pilot.tier)}` : ''}`
                            : distance > stats.scanRange
                                ? t('OUT OF RANGE · {current}/{max} km', { current: Math.round(distance), max: stats.scanRange })
                                : t('SCANNING…'),
                    distance,
                    clipFlash: this.save.world.time < this.targetClipUntil,
                    shield: ship.shield,
                    maxShield: ship.maxShield,
                    hull: ship.hull,
                    maxHull: ship.maxHull,
                    ...screen,
                };
            }
            else if (target.kind === 'drone') {
                const unit = this.npcDroneUnits[target.id], owner = this.ships.find(ship => ship.id === unit.ownerId);
                hudTarget = {kind:'drone', name:target.name, subtitle:owner?.name, hostile:owner?.hostile,
                    relation:owner && this.shipRelation(owner), hull:unit.hull, maxHull:DRONE_TYPES.repair.maxHull,
                    readout:lockJammed(this,this.save.player,unit)?t('JAMMED'):owner?.name, distance, ...screen};
            }
            else if (target.kind === 'asteroid') {
                const node = this.asteroids.find((entry) => entry.id === target.id);
                const claim = this.activeMiningClaim(node.id);
                const scanStatus = node.scanned
                    ? claim
                        ? t('CLAIM · {current}/{total} MINED', { current: claim.mined ?? 0, total: claim.quantity })
                        : t('ORE · {amount} LEFT', { amount: Math.ceil(node.remaining) })
                    : distance > stats.scanRange
                        ? t('OUT OF RANGE · {current}/{max} km', { current: Math.round(distance), max: stats.scanRange })
                        : t('SCANNING…');
                hudTarget = { kind: 'asteroid', name: target.name, subtitle: node.scanned ? (claim ? t('MINING CLAIM') : t('ORE')) : t('MINERAL SIGNATURE'), distance, scanned: node.scanned, readout: this.utilityReadout || scanStatus, ...screen };
            }
            else if (target.kind === 'wreck') {
                const node = this.wreckNodes.find((entry) => entry.id === target.id);
                const claim = this.activeSalvageClaim(node.id);
                const commodity = node.combatLoot?'WRECK CONTENTS':SCAN_COMMODITY_LABELS[node.salvage] ?? COMMODITIES[node.salvage].name.toUpperCase();
                // A claimed wreck mirrors mining's manifest counter; ordinary
                // scanned wrecks keep the commodity + recoveries-left readout.
                const scanStatus = node.scanned
                    ? node.remaining <= 0 ? t('WRECK STRIPPED') : claim
                        ? t('RECOVERED {current}/{total}', { current: claim.salvaged ?? 0, total: claim.quantity })
                        : t('SHOOT TO RELEASE CARGO')
                    : distance > stats.scanRange
                        ? t('OUT OF RANGE · {current}/{max} km', { current: Math.round(distance), max: stats.scanRange })
                        : t('SCANNING…');
                const quest = getTutorialQuest(this.save);
                const recorder = quest?.stepId === 'salvage-black-box' && quest.flags.blackBoxTargetId === node.id && !quest.flags.blackBoxDropId;
                const contents = !node.combatLoot && node.scanned && node.remaining>0 ? {
                    material: recorder ? t('FLIGHT RECORDER') : t(commodity),
                    detail: recorder ? '' : claim || node.salvage === 'scrap' ? t('{amount} PIECES LEFT', {amount: Math.ceil(node.remaining)}) : t('{amount} PIECES · SCRAP POSSIBLE', {amount: Math.ceil(node.remaining)}),
                } : undefined;
                hudTarget = { kind: 'wreck', combatLoot:Boolean(node.combatLoot), name: node.name, subtitle: node.combatLoot ? t('Loot') : node.scanned ? (claim ? t('SALVAGE CLAIM') : t(commodity)) : t('UNRESOLVED WRECK'), distance, scanned: node.scanned, contents, readout: node.combatLoot ? (node.locked?(distance>2000?t('ACTIVATE HYPERDRIVE'):t('SALVAGE CLAIM')):cargoFree(this.save.player)<1?t('CARGO FULL'):stats.lootRange>0?t('AUTO COLLECTION · {range} km',{range:stats.lootRange}):t('FLY OVER TO COLLECT')) : scanStatus, ...screen };
            }
            else if (target.kind === 'pickup') {
                const pickup = this.pickups.find((entry) => entry.id === target.id);
                const amount = pickup?.amount ?? 1;
                hudTarget = {
                    kind: 'pickup',
                    name: target.name,
                    subtitle: t('EJECTED CARGO'),
                    distance,
                    readout: stats.lootRange>0?t('AUTO COLLECTION · {range} km',{range:stats.lootRange}):t('FLY OVER TO COLLECT'),
                    ...screen,
                };
            }
            else if (target.kind === 'waypoint') {
                if(target.distress){
                    // A waypoint is the signal until contact resolves; during an
                    // escort run the useful hint is the corridor, not "approach".
                    const event=this.save.world.distress?.active;
                    const escorting=event?.variant==='debris'&&event.progress?.method==='escape';
                    const readout=escorting
                        ? (event.progress.joinedAt?distressText(['BOJEN FOLGEN','FOLLOW THE BEACONS']):distressText(['LÄNGSSEITS GEHEN','COME ALONGSIDE']))
                        : event?.phase==='signal'
                            ? (distance>DISTRESS_ANSWER_RANGE?distressText(['NÄHER HERAN','CLOSE TO ANSWER']):distressText(['SIGNAL IN REICHWEITE','SIGNAL WITHIN RANGE']))
                            : distressText(['ANFLIEGEN FÜR KONTAKT','APPROACH TO MAKE CONTACT']);
                    hudTarget={kind:'waypoint',name:target.name,subtitle:distressText(escorting?['GELEITSCHUTZ','ESCORT']:['NOTRUF','DISTRESS SIGNAL']),distance,objectKind:'waypoint',distress:true,readout,...screen};
                }
                else hudTarget={kind:'waypoint',name:target.name,subtitle:t('SURVEY WAYPOINT'),distance,objectKind:'waypoint',readout:t(this.tutorialSummary()?.stepId==='hide-patrol'?(distance<100?'HOLD POSITION':'ENTER HANGAR'):distance>SURVEY_JUMP_MIN_DISTANCE?'ACTIVATE HYPERDRIVE':'WITHIN 100 KM'),...screen};
            }
            else if (target.kind === 'gate') {
                const found = this.raceGateById(target.id);
                if (found) {
                    const nextIndex = this.save.player.raceGateIndex ?? 0;
                    const passed = found.index < nextIndex;
                    hudTarget = {
                        kind: 'gate',
                        name: found.gathering
                            ? t('RACE START · {course}', { course: t(found.course.title) })
                            : t('GATE {n}/{total}', { n: found.index + 1, total: found.course.gates.length }),
                        subtitle: found.gathering
                            ? `${t(found.course.title.toUpperCase())} · ${t('START LINE')}`
                            : `${t(found.course.title.toUpperCase())} · ${t('RACE CHECKPOINT')}`,
                        distance,
                        objectKind: 'gate',
                        readout: found.gathering
                            ? t('GATHERING POINT · LINE UP TO START')
                            : passed
                            ? t('GATE CLEARED')
                            : found.index === nextIndex
                                ? t('NEXT CHECKPOINT · FLY THROUGH')
                                : t('UPCOMING CHECKPOINT'),
                        ...screen,
                    };
                }
            }
            else {
                const location = LOCATIONS[target.id];
                const signal = signalDetails(this.save, location);
                const range = signal ? signalScanDistance(location, this.save.player.position) : distance;
                hudTarget = {
                    kind: 'location',
                    name: signal?.name ?? location.name,
                    readout: signal?.state === 'unknown'
                        ? (range <= stats.scanRange ? t('SCANNING…') : t('SCAN WITHIN {scanRange} km', {scanRange:formatNumber(stats.scanRange)}))
                        : signal?.progress?.toUpperCase(),
                    signalMark: signal?.mark,
                    description: signal?.detail,
                    contents: signal?.progress ? {material:'', detail:signal.detail} : undefined,
                    subtitle: location.discoveryRouteId && this.readyJumpPoint()?.id === location.id
                        ? t('ACTIVATE HYPERDRIVE') : `${t(location.kind.toUpperCase())} · ${t('NAV POINT')}`,
                    objectKind: location.kind,
                    distance: range,
                    scanned: this.save.player.discovered.includes(location.id),
                    ...screen,
                };
                // POIs carry no readout card — the target monitor shows name and distance.
            }
        }
        const dock = this.arena ? undefined : this.dockCandidate();
        const dockTargeted = Boolean(dock && this.save.player.currentTargetId === dock);
        // The target monitor teaches the order explicitly: first lock the
        // location, then slow down. Short phrases stay intact on phone glass.
        let dockPrompt;
        if (dock && !this.save.player.currentTargetId) {
            dockPrompt = LOCATIONS[dock].kind === 'planet'
                ? t('LOCK {location} · LAND', { location: LOCATIONS[dock].shortName })
                : t('LOCK {location} · DOCK', { location: LOCATIONS[dock].shortName });
        }
        else if (dockTargeted && LOCATIONS[dock].kind === 'planet'
            && this.save.player.transponder === false && this.darkDockPolicy(dock) === 'deny') {
            dockPrompt = t('TRANSMIT ID TO DOCK');
        }
        else if (dockTargeted && LOCATIONS[dock].kind === 'planet' && speed > AUTO_DOCK_SPEED) {
            dockPrompt = t('SLOW BELOW {speed}', { speed: displaySpeed(AUTO_DOCK_SPEED) });
        }
        else if (dockTargeted && LOCATIONS[dock].kind === 'station'
            && this.stationLandingClearanceId === dock
            && !this.stationLandingClearanceGranted) {
            dockPrompt = t('TRANSMIT ID TO DOCK');
        }
        else if (dockTargeted && LOCATIONS[dock].kind === 'station'
            && this.stationLandingClearanceId === dock
            && this.stationLandingClearanceGranted
            && speed > AUTO_DOCK_SPEED) {
            dockPrompt = t('SLOW BELOW {speed}', { speed: displaySpeed(AUTO_DOCK_SPEED) });
        }
        let raceVector;
        if(this.save.player.raceReturn&&speed>5){
            const point=this.tmpRaceFlightVector??=new THREE.Vector3();
            point.fromArray(this.save.player.velocity).multiplyScalar(500/speed).add(this.renderer.camera.position);
            const projection=this.renderer.projectToScreen(point),edge=this.targetEdge(projection);
            raceVector=edge?{x:edge.x,y:edge.y,angle:edge.angleDeg,edge:true}:{x:projection.x,y:projection.y,angle:0,edge:false};
        }
        const mug = this.activeMug();
        const standoff = mug ? {
            kind: mug.demand.kind,
            label: this.mugDemandLabel(mug.demand),
            seconds: mug.secondsLeft,
        } : undefined;
        const showMonitorStatus = this.save.world.time < this.monitorStatusUntil
            && !(hudTarget?.signalMark && this.monitorStatusTone === 'signal');
        const cargo = cargoMass(this.save.player);
        const signatureRange = dockSensorRange(dockLight(this,this.save.player.position),this.playerPhysicalSignatureRange());
        const driveDestination = !this.autopilot && this.hyperdriveFx === 'none' ? this.hyperdriveDestination() : undefined;
        return {
            cmStatus: stats.decoyChance ? (this.save.player.countermeasureCooldown>COUNTERMEASURE_COOLDOWN-1 ? 'flares' : Math.ceil(this.save.player.countermeasureCooldown||0)) : undefined,
            speed: this.autopilot ? speed / (HYPERDRIVE_CRUISE_SPEED / HYPERDRIVE_DISPLAY_SPEED) : displaySpeed(speed),
            maxSpeed: this.autopilot ? HYPERDRIVE_DISPLAY_SPEED : this.save.player.raceReturn?displaySpeed(stats.afterburnSpeed):displaySpeed(this.afterburning && speed >= 0.9 * stats.maxSpeed ? stats.afterburnSpeed : stats.maxSpeed),
            throttle: this.save.player.throttle,
            afterburner: this.afterburning,
            raceVector,
            raceControl:this.save.player.raceReturn?(this.raceBraking?'BRAKE':this.afterburning?'THRUST':'COAST'):undefined,
            shield: this.save.player.shield,
            maxShield: stats.shield,
            hull: this.save.player.hull,
            maxHull: stats.hull,
            energy: this.save.player.energy,
            maxEnergy: stats.energyCapacity,
            missiles: this.save.player.missiles,
            maxMissiles: stats.missileCapacity,
            launcher: selectedLauncher ? {
                mountId: selectedLauncher.mount.id,
                index: selectedLauncher.index,
                count: launcherMagazines.length,
                id: selectedLauncher.launcherId,
                name: t(selectedLauncher.launcher.nameKey),
                ordnanceId: selectedLauncher.ordnanceId,
                ordnanceName: t(selectedLauncher.launcher.ordnanceNameKey),
                shortCode: selectedLauncher.launcher.shortCode,
                displayCode: `${selectedLauncher.launcher.shortCode}${launcherMagazines.length > 1 ? ` ${selectedLauncher.index + 1}` : ''}`,
                current: selectedLauncher.rounds,
                capacity: selectedLauncher.capacity,
            } : undefined,
            cargo,
            cargoCapacity: stats.cargo,
            credits: this.save.player.credits,
            mode: this.save.player.mode,
            shipName: this.save.player.raceReturn?raceHull(this.save.player.shipId).name:SHIPS[this.save.player.shipId].name,
            shipId: this.save.player.shipId,
            playerVariant: playerShipVariant(this.save.player.shipId),
            navName: unresolvedSignal(this.save, nav) ? t('Unidentified signal') : nav.shortName,
            navDistance: player.distanceTo(this.tmpRadarPos.set(nav.position[0], nav.position[1], nav.position[2])),
            autopilot: this.autopilot,
            hyperdrive: this.hyperdriveFxState(),
            hyperdriveStatus: driveRecoveryRemaining(this)>0 ? t('DRIVE RECOVERY · {seconds}s',{seconds:Math.ceil(driveRecoveryRemaining(this))}) : this.save.world.time < this.hyperdriveStatusUntil ? this.hyperdriveStatus : undefined,
            // Pursuit recovery uses the existing drive status; encounter grace remains separate.
            // Never advertise READY through a drop/interrupt flash. An
            // intercepting crew can transition into a non-hostile toll hail
            // immediately after breaking the drive; threat state alone would
            // otherwise produce READY and INTERRUPTED on the same card.
            gateArmed: Boolean(this.armedJumpPointId),
            hyperdriveReady: Boolean(driveDestination && this.armedJumpPointId !== driveDestination.id && !this.hyperdriveBlockReason(driveDestination)),
            loadPercent: Math.round((cargo / Math.max(1, stats.cargo)) * 100),
            // Handling reflects the cargo-load penalty on turn/acceleration.
            handlingPercent: Math.round(this.flightLoadScale(cargo) * 100),
            zone: this.zoneLabel(this.getWorldZone(player)),
            target: hudTarget,
            speaker: this.commsSpeakerHud(),
            dockPrompt,
            rackProgress: this.rackProgress??0,
            monitorStatus: tooFast ? t('TOO FAST') : showMonitorStatus ? this.monitorStatus : undefined,
            monitorTone: !tooFast && showMonitorStatus ? this.monitorStatusTone : undefined,
            ownMonitorSummary: this.ownMonitorSummary,
            ownMonitorStatus: this.save.world.time < this.ownMonitorStatusUntil ? this.ownMonitorStatus : undefined,
            standoff,
            patrolReply: this.patrolReplyActive(),
            race: this.raceHud(),
            weapon: this.weaponHud(),
            drones,
            miningDrones: drones,
            // Radar ring calibration as fractions of the outer (radarRange) ring:
            // [exposure, scan range, full horizon]. The inner ring shows how far
            // NPC sensors can currently resolve the player: their full horizon
            // with identity live, or the changing physical signature while dark.
            // mk2 grows the player's outer and scan rings, not NPC sensor reach.
            radarRings: [inGas(this,this.save.player.position) ? radarLimit/stats.radarRange : this.playerVisibilityFraction(), stats.scanRange / stats.radarRange, 1],
            // Combat-range anchor for the radar's non-linear radial scale, as
            // a fraction of the horizon (200 km on a 1000 km radar): the inner
            // disc is expanded up to this fraction (see drawRadar).
            radarWarp: RADAR_COMBAT_RANGE / stats.radarRange,
            // Identity and physical signature are shown separately: using a
            // beam or hot drive while dark raises SIG without changing ID.
            transponder: this.save.player.transponder !== false,
            broadcasting: this.playerIdentityBroadcasting(),
            signatureRange,
            signatureBand: signatureBand(signatureRange, NPC_SENSOR_RANGE),
            contacts: this.radarContacts(),
            // Active search sweeps (see searchRings): colored rings at
            // last-known-position anchors so a hunt near the pilot shows on the
            // radar disc — blue for a Concord patrol, red for a hostile.
            searchRings: this.searchRings(),
        };
    }
    buildNavigationMapModel() {
        const activeRace = this.activeRace;
        const chart = {
            raceContract: activeRace && !['finished','failed'].includes(activeRace.state) ? {
                kind: 'race', status: 'active', destination: activeRace.course.zone, deadline: activeRace.deadline,
            } : undefined,
            systemId: this.save.player.systemId,
            systems: Object.values(SYSTEMS).map((system) => ({
                id: system.id,
                name: system.name,
                shortName: system.shortName,
                visible: true,
            })),
            navLocationIds: this.currentNavLocationIds(),
            plannedSystemId: this.save.world.plannedSystemId,
            plannedDestinationId: this.save.world.plannedDestinationId,
            playerPosition: [...this.save.player.position],
            navTargetId: this.save.player.navTargetId,
            currentTargetId: this.save.player.currentTargetId,
            tutorial: this.tutorialSummary(),
        };
        if (this.save.player.dockedAt) return { ...chart, contacts: [], autopilotAvailable: true };
        const contacts = [];
        const storm=this.activeInstanceId==='thunderhead-deck';
        const tutorialTarget = this.tutorialFieldTarget();
        const player = vec(this.save.player.position);
        const inverse = quat(this.save.player.rotation).invert();
        const stats = this.playerStats();
        const upgradedRadar = stats.radarRange > PLAYER_RADAR_RANGE;
        // Ship contacts ride the full sensor horizon so the map shows exactly
        // what the radar does; resources/wrecks stay on their scan-keyed ranges.
        const shipRange = stats.radarRange;
        const resourceRange = upgradedRadar ? MAP_RESOURCE_CONTACT_RANGE * 1.4 : MAP_RESOURCE_CONTACT_RANGE;
        const wreckRange = upgradedRadar ? MAP_WRECK_CONTACT_RANGE * 1.35 : MAP_WRECK_CONTACT_RANGE;
        const buildContact = (kind, id, name, subtitle, position, range, hostile = false, scanned = false, force = false) => {
            const relative = vec(position).sub(player);
            const distance = relative.length();
            if (!force && distance > range)
                return undefined;
            relative.applyQuaternion(inverse);
            return {
                kind,
                id,
                name,
                subtitle,
                distance,
                x: clamp(relative.x / range, -1, 1),
                y: clamp(relative.z / range, -1, 1),
                // Elevation angle — vertical offset over the true 3D distance —
                // the same distance-aware normalization the radar uses, so the
                // chart's out-of-plane cue shrinks as a marker recedes and
                // grows as it closes instead of scaling off the fixed range.
                altitude: relative.y / Math.max(distance, 1),
                hostile,
                scanned,
                selected: id === this.save.player.currentTargetId,
            };
        };
        // Selected lock first, then scanned deposits/wrecks above unscanned,
        // then nearest first.
        const prioritize = (a, b) => Number(b.selected) - Number(a.selected) || Number(Boolean(b.scanned)) - Number(Boolean(a.scanned)) || a.distance - b.distance;
        for (const ship of this.ships) {
            if (ship.hull <= 0 || ship.jumpPursuit)
                continue;
            if(storm&&player.distanceTo(this.tmpRadarPos.fromArray(ship.position))>this.lockTrackedRange(ship))continue;
            // Mirror the radar's staged contact: a faint return can be plotted
            // before it is stable enough to lock or identify.
            const shipPos = vec(ship.position);
            const distance = player.distanceTo(shipPos);
            if(inGas(this,player) && distance>radarLimit)continue;
            const occluded = dockConceals(this,shipPos,player) || this.lineBlocked(player, shipPos);
            const awareness = ship.playerSensorAwareness ?? 0;
            const seen = !occluded && awareness >= SENSOR_CONTACT_THRESHOLD;
            const selected = ship.id === this.save.player.currentTargetId;
            const tracked = selected && distance <= this.lockTrackedRange(ship)
                && this.save.world.time < (ship.playerLockOccludedUntil ?? Infinity);
            const ghost = !seen && !tracked && distance <= shipRange * 2.2 && this.save.world.time < (ship.lastSeenAt ?? 0) + LOST_CONTACT_LIFETIME;
            // A distress beacon surfaces the source even beyond the normal
            // horizon: the nav map shows it at its true position (clamped to
            // the frame) so the pilot can see where the attack is happening.
            const distressActive = this.save.world.time < (ship.distressUntil ?? 0);
            if (!seen && !tracked && !ghost) {
                if (distressActive) {
                    const beacon = buildContact('ship', ship.id, ship.name, `${this.shipRoleLabel(ship)} · ${t('DISTRESS CALL')}`, ship.position, shipRange, ship.hostile, false, true);
                    if (beacon) {
                        beacon.distress = true;
                        beacon.race = Boolean(ship.race);
                        beacon.racer = Boolean(ship.race);
                        contacts.push(beacon);
                    }
                }
                continue;
            }
            const identified = Boolean(ship.identifiedByPlayer);
            const faint = !tracked && awareness < SENSOR_TRACK_THRESHOLD;
            const name = identified ? ship.name : t('UNRESOLVED CONTACT');
            const subtitle = faint
                ? t('FAINT SENSOR RETURN')
                : `${identified ? this.shipRoleLabel(ship) : t('UNKNOWN VESSEL')} · ${identified ? (ship.hostile ? t('HOSTILE') : t(FACTION_LABEL(ship.faction))) : t('NO ID')}${ghost ? ` · ${t('CONTACT LOST')}` : ''}${distressActive ? ` · ${t('DISTRESS CALL')}` : ''}`;
            const contact = buildContact('ship', ship.id, name, subtitle, ghost ? (ship.lastSeenPosition ?? ship.position) : ship.position, dockSensorRange(dockLight(this,ship.position),shipRange), ship.hostile, false, ghost);
            if (contact) {
                contact.ghost = ghost;
                contact.faint = faint;
                contact.race = Boolean(ship.race);
                contact.racer = Boolean(ship.race);
                if (ship.race)
                    contact.racerId = ship.id;
                if (distressActive)
                    contact.distress = true;
                if (ghost) {
                    const age = this.save.world.time - (ship.lastSeenAt ?? this.save.world.time);
                    let lostAlpha = 0.9;
                    if (age >= LOST_CONTACT_HOLD_SECONDS)
                        lostAlpha = 0.9 * Math.max(0, 1 - (age - LOST_CONTACT_HOLD_SECONDS) / LOST_CONTACT_FADE_SECONDS);
                    contact.lostAlpha = lostAlpha;
                }
                contacts.push(contact);
            }
        }
        if (this.activeInstanceId === 'shardbelt') {
            const claimNodes = new Set(this.activeMiningClaims().map((mission) => mission.claimNodeId));
            const resources = this.asteroids
                .filter((node) => node.remaining > 0 && !claimNodes.has(node.id) && node.id !== tutorialTarget?.id)
                .map((node) => buildContact('asteroid', node.id, node.tunnelPart ? 'Rock Crown Deposit' : 'Asteroid Deposit', node.scanned ? 'ORE' : 'UNSCANNED MINERAL', node.position, resourceRange, false, node.scanned))
                .filter((contact) => Boolean(contact))
                .sort(prioritize)
                .slice(0, upgradedRadar ? MAP_RESOURCE_CONTACT_LIMIT + 16 : MAP_RESOURCE_CONTACT_LIMIT);
            contacts.push(...resources);
        }
        {
            const claimNodes = new Set(this.activeSalvageClaims().map((mission) => mission.targetNodeId));
            const wrecks = this.wreckNodes
                .filter((node) => node.remaining > 0 && !claimNodes.has(node.id) && node.id !== tutorialTarget?.id)
                .filter(node=>node.combatLoot?node.systemId===this.save.player.systemId&&(!node.sensorRange||node.id===this.save.player.currentTargetId||player.distanceTo(vec(node.position))<node.sensorRange):this.activeInstanceId===(node.instanceId ?? 'mourning-line'))
                .map((node) => buildContact('wreck', node.id, node.name, node.scanned ? (SCAN_COMMODITY_LABELS[node.salvage] ?? COMMODITIES[node.salvage].name.toUpperCase()) : 'UNSCANNED WRECK', node.position, wreckRange, false, node.scanned))
                .filter((contact) => Boolean(contact))
                .sort(prioritize)
                .slice(0, MAP_WRECK_CONTACT_LIMIT);
            contacts.push(...wrecks);
        }
        // Ejected cargo and combat drops surface like the radar shows them:
        // any crate inside the sensor horizon, capped so a busy furball
        // doesn't flood the contact list.
        const pickups = this.pickups
            .filter((pickup) => pickup.life > 0 && pickup.id !== tutorialTarget?.id)
            .map((pickup) => buildContact('pickup', pickup.id, this.pickupLabel(pickup), this.pickupDetail(pickup), tuple(this.pickupStore.getPos(pickup.slot, this.tmpP0)), stats.radarRange))
            .filter((contact) => Boolean(contact))
            .sort(prioritize)
            .slice(0, MAP_PICKUP_CONTACT_LIMIT);
        contacts.push(...pickups);
        // A logged distress signal is a real navigation contact even before
        // the player closes to sensor range, so the map can select it.
        const distress = this.save.world.distress?.active;
        if (distress) {
            // The map names a call "distress signal" until the pilot is on scene:
            // a contact labelled "Falscher Notruf" would give the trap away.
            const distressContact = buildContact('waypoint', distress.id, distressText(distressLabel(distress)), `${distress.caller} · ${distressText(['NOTRUF','DISTRESS SIGNAL'])}`, distress.position, MAP_CLAIM_CONTACT_RANGE, false, false, true);
            if (distressContact) {
                distressContact.distress = true;
                distressContact.signal = distress.phase === 'signal';
                contacts.push(distressContact);
            }
        }
        // Staked claims always surface — even far beyond sensor range — so the
        // pilot can see where the rock is and lock a hyperdrive jump to it.
        for (const mission of this.activeMiningClaims()) {
            const position = this.claimNodePosition(mission.claimNodeId);
            if (!position)
                continue;
            const liveScanned = this.activeInstanceId === 'shardbelt' ? Boolean(this.asteroids.find((node) => node.id === mission.claimNodeId)?.scanned) : false;
            const contact = buildContact('asteroid', mission.claimNodeId, `Claim: ${mission.claimName ?? mission.claimNodeId}`, `MINING CLAIM · ${mission.mined ?? 0}/${mission.quantity} MINED`, position, MAP_CLAIM_CONTACT_RANGE, false, liveScanned, true);
            if (contact) {
                contact.claim = true;
                contacts.push(contact);
            }
        }
        for (const mission of this.activeSalvageClaims()) {
            if ((mission.salvaged ?? 0) >= mission.quantity)
                continue;
            const live = this.wreckNodes.find((node) => node.id === mission.targetNodeId);
            const position = live?.position ?? mission.targetPosition;
            if (!position)
                continue;
            const contact = buildContact(
                'wreck',
                mission.targetNodeId,
                t('Recovery: {wreck}', { wreck: mission.targetName ?? mission.targetNodeId }),
                t('SALVAGE CLAIM · {current}/{total} RECOVERED', { current: mission.salvaged ?? 0, total: mission.quantity }),
                position,
                MAP_CLAIM_CONTACT_RANGE,
                false,
                Boolean(live?.scanned),
                true,
            );
            if (contact) {
                contact.claim = true;
                contact.salvageClaim = true;
                contacts.push(contact);
            }
        }
        if (tutorialTarget) {
            const contact = buildContact(tutorialTarget.kind,tutorialTarget.id,tutorialTarget.name,
                t('MISSION BEACON · {location}', {location:LOCATIONS[tutorialTarget.destinationId].name}),
                tutorialTarget.position,stats.radarRange,false,false,true);
            contact.claim = true;
            contact.tutorial = true;
            contacts.push(contact);
        }
        // Race contacts are intentionally phase-scoped. During travel the
        // chart exposes one gathering marker; once the grid starts it exposes
        // the authored course plus only the shortcut branch at the current
        // entry, never a hidden full route during the approach.
        const race = this.activeRace;
        if (race && race.state !== 'finished' && race.state !== 'failed') {
            if (race.state === 'travel') {
                const gathering = this.raceGathering(race.course);
                const id = gathering.id ?? `${race.course.id}-start`;
                const contact = buildContact('gate', id, t('RACE GATHERING'), `${t(race.course.title.toUpperCase())} · ${t('START LINE')}`, gathering.position, stats.radarRange, false, true, true);
                if (contact) {
                    contact.gate = true;
                    contact.raceGathering = true;
                    contacts.push(contact);
                }
            }
            else {
                const nextIndex = this.save.player.raceGateIndex ?? 0;
                race.course.gates.forEach((gate, index) => {
                    if (index < nextIndex || index >= nextIndex + 5) return;
                    const contact = buildContact('gate', gate.id, t('GATE {n}/{total}', { n: index + 1, total: race.course.gates.length }), `${t(race.course.title.toUpperCase())} · ${index < nextIndex ? t('CLEARED') : index === nextIndex ? t('NEXT CHECKPOINT') : t('RACE COURSE')}`, gate.position, stats.radarRange, false, true, true);
                    if (contact) {
                        contact.gate = true;
                        contact.raceGate = true;
                        contact.raceGateState = index < nextIndex ? 'passed' : index === nextIndex ? 'next' : 'future';
                        contacts.push(contact);
                    }
                });
                for (const shortcut of this.raceShortcutRenderData(race)) {
                    const contact = buildContact('gate', shortcut.id, t('SHORTCUT'), `${t(race.course.title.toUpperCase())} · ${t('TIGHT LINE')}`, shortcut.position, stats.radarRange, false, true, true);
                    if (contact) {
                        contact.gate = true;
                        contact.raceGate = true;
                        contact.raceShortcut = true;
                        contacts.push(contact);
                    }
                }
            }
        }
        contacts.sort((a, b) => Number(b.hostile) - Number(a.hostile) || Number(Boolean(b.tutorial)) - Number(Boolean(a.tutorial)) || prioritize(a, b));
        // Active search sweeps on the chart: one dashed ring per searching ship
        // at its last-known-position anchor, always visible (clamped to the
        // frame) so the pilot can see where a patrol or hostile is hunting even
        // when the search is far beyond the sensor horizon.
        const searchRings = [];
        for (const ship of this.ships) {
            if (ship.hull <= 0 || !ship.search)
                continue;
            const relative = vec(ship.search.anchor).sub(player).applyQuaternion(inverse);
            const distance = relative.length();
            searchRings.push({
                x: clamp(relative.x / shipRange, -1, 1),
                y: clamp(relative.z / shipRange, -1, 1),
                fraction: Math.max(SEARCH_RADIUS / Math.max(distance, shipRange), 0.06),
                color: ship.search.kind === 'hostile' ? 'red' : 'blue',
            });
        }
        const nearestThreat = contacts.find((contact) => contact.hostile && contact.distance <= HYPERDRIVE_THREAT_RADIUS);
        return {
            ...chart,
            contacts,
            searchRings,
            autopilotAvailable: !nearestThreat,
            threatLabel: nearestThreat
                ? t('{name} at {units} units', { name: nearestThreat.name, units: Math.round(nearestThreat.distance) })
                : undefined,
        };
    }
    radarContacts() {
        const contacts = [];
        const storm=this.activeInstanceId==='thunderhead-deck';
        if(storm&&radarOffline(this,this.save.player))return contacts;
        const tutorialTarget = this.tutorialFieldTarget();
        const player = vec(this.save.player.position, this.tmpRadarPlayer);
        const inverse = quat(this.save.player.rotation, this.tmpRadarInv).invert();
        // The radar normalizes to the full sensor horizon (radarRange), so the
        // outer ring is exactly the radarRange ring and the inner rings can be
        // calibrated against it (see radarRings in buildHudModel).
        const range = this.playerStats().radarRange;
        const gas=inGas(this,player);
        const add = (position, type, selected, surfaceOffset = 0, ghost = false, lostAlpha = 0, race = false, faint = false, offset = 0) => {
            const relative = this.tmpRadarRel.fromArray(position, offset).sub(player).applyQuaternion(inverse);
            const distance = Math.hypot(relative.x, relative.z) - surfaceOffset;
            const navigation=type==='signal'||(type==='location'||type==='wreck')&&selected;
            if(gas && !navigation && relative.length()-surfaceOffset>radarLimit)return;
            if (!ghost && distance > (type==='hostile'||type==='friendly'||type==='neutral' ? dockSensorRange(dockLight(this,position),range*1.45) : range*1.45) && !navigation)
                return;
            // Lost contacts are last-known traces: only draw them within a
            // generous window around the horizon so a ship that fled far doesn't
            // leave a permanent phantom on the disc.
            if (ghost && distance > range * 2.2)
                return;
            const scale = Math.max(range, Math.hypot(relative.x,relative.z));
            // Altitude is the contact's elevation angle — vertical offset over
            // the true 3D distance — so the out-of-plane tick shrinks as the
            // target recedes and grows as it closes: a target 100 km up at 800
            // km reads as a shallow climb, while the same offset next to you
            // reads as a steep one. It is bounded (sin of the angle) and the
            // drawer clamps it anyway.
            const contact={ x: clamp(relative.x / scale, -1, 1), y: clamp(relative.z / scale, -1, 1), type, selected, altitude: relative.y / Math.max(relative.length(), 1), ghost, lostAlpha, race, racer: race, faint };
            contacts.push(contact);return contact;
        };
        // A logged distress signal is a navigation contact before anyone is in
        // sensor range; it sits on the rim until the source is close enough to
        // resolve, exactly like a ship's distress beacon.
        if(this.activeInstanceId===WARDLINE_FIELD && this.minefield)
            for(const m of this.minefield.mines)if(!m.spent && player.distanceToSquared(m)<460**2)add(m.position,m.deadline?'armed-mine':'mine',false);
        const distressSignal = this.save.world.distress?.active;
        if (distressSignal) {
            const relative = this.tmpRadarRel.set(distressSignal.position[0], distressSignal.position[1], distressSignal.position[2]).sub(player).applyQuaternion(inverse);
            const horiz = Math.hypot(relative.x, relative.z);
            contacts.push({
                x: (relative.x / Math.max(horiz, 1)) * Math.min(.97, horiz / Math.max(range, 1)),
                y: (relative.z / Math.max(horiz, 1)) * Math.min(.97, horiz / Math.max(range, 1)),
                type: 'distress', selected: this.save.player.currentTargetId === distressSignal.id,
                altitude: relative.y / Math.max(relative.length(), 1), ghost: false, distress: true,
                distance: Math.round(horiz),
            });
        }
        for (const ship of this.ships) {
            if (ship.hull <= 0)
                continue;
            if(gas && player.distanceToSquared(this.tmpRadarPos.fromArray(ship.position))>radarLimit**2)continue;
            if(storm && player.distanceTo(this.tmpRadarPos.fromArray(ship.position))>this.lockTrackedRange(ship))continue;
            // A staged dark return first appears as a hollow, pulsing contact;
            // sustained exposure resolves it into the normal solid blip.
            const selected = ship.id === this.save.player.currentTargetId;
            const awareness = ship.playerSensorAwareness ?? 0;
            const tracked = selected && this.save.world.time < (ship.playerLockOccludedUntil ?? Infinity)
                && player.distanceTo(this.tmpRadarPos.fromArray(ship.position)) <= this.lockTrackedRange(ship);
            // An unresolved return cannot be seen, and a tracked lock survives
            // occlusion. Only a resolved, untracked contact needs a terrain ray.
            const seen = awareness >= SENSOR_CONTACT_THRESHOLD && !tracked
                && !dockConceals(this,this.tmpRadarPos.fromArray(ship.position),player)
                && !this.lineBlocked(player, this.tmpRadarPos.fromArray(ship.position));
            const type = ship.hostile ? 'hostile' : ship.role === 'patrol' ? 'friendly' : 'neutral';
            if (seen || tracked) {
                const last = ship.lastSeenPosition ?? (ship.lastSeenPosition = [0, 0, 0]);
                last[0] = ship.position[0];
                last[1] = ship.position[1];
                last[2] = ship.position[2];
                ship.lastSeenAt = this.save.world.time;
                add(ship.position, type, selected, 0, false, 0, Boolean(ship.race), !tracked && awareness < SENSOR_TRACK_THRESHOLD);
            }
            else if (this.save.world.time < (ship.lastSeenAt ?? 0) + LOST_CONTACT_LIFETIME) {
                // Lost contact: the cross rides the last known position and
                // carries a fade alpha so the radar can hold then fade it.
                const age = this.save.world.time - (ship.lastSeenAt ?? this.save.world.time);
                let lostAlpha = 0.9;
                if (age >= LOST_CONTACT_HOLD_SECONDS)
                    lostAlpha = 0.9 * Math.max(0, 1 - (age - LOST_CONTACT_HOLD_SECONDS) / LOST_CONTACT_FADE_SECONDS);
                add(ship.lastSeenPosition ?? ship.position, type, selected, 0, true, lostAlpha, Boolean(ship.race));
            }
            else if (this.save.world.time < (ship.distressUntil ?? 0)) {
                // A distress beacon surfaces the ship's position even beyond
                // the radar horizon: a pulsing diamond at the disc rim in the
                // source's direction, with a distance readout (see drawRadar).
                const relative = this.tmpRadarRel.set(ship.position[0], ship.position[1], ship.position[2]).sub(player).applyQuaternion(inverse);
                const horiz = Math.hypot(relative.x, relative.z);
                if (horiz > range * 1.45) {
                    contacts.push({
                        x: (relative.x / horiz) * 0.97,
                        y: (relative.z / horiz) * 0.97,
                        type: 'distress',
                        selected: false,
                        altitude: relative.y / Math.max(relative.length(), 1),
                        ghost: false,
                        distress: true,
                        distance: Math.round(horiz),
                    });
                }
            }
        }
        for (const id of this.currentNavLocationIds()){
            const site = LOCATIONS[id];
            const signal = unresolvedSignal(this.save, site)
                && player.distanceToSquared(this.tmpRadarPos.fromArray(site.position)) <= SIGNAL_RANGE * SIGNAL_RANGE;
            const contact=add(site.position, signal ? 'signal' : 'location', id === this.save.player.currentTargetId, site.radius);
            if(contact)contact.id=id;
        }
        if (this.save.player.mode === 'mining') {
            for (const node of this.asteroids)
                if (node.remaining > 0 && node.id !== tutorialTarget?.id && (node.scanned || node.id === this.save.player.currentTargetId))
                    add(node.position, 'resource', node.id === this.save.player.currentTargetId);
        }
        for (const node of this.wreckNodes) {
            if (!(node.combatLoot ? node.systemId === this.save.player.systemId : this.save.player.mode === 'salvage' && this.activeInstanceId === (node.instanceId ?? 'mourning-line'))
                || (node.remaining <= 0 && node.id !== this.save.player.currentTargetId) || node.id === tutorialTarget?.id
                || (node.sensorRange&&node.id!==this.save.player.currentTargetId&&Math.hypot(node.position[0]-this.save.player.position[0],node.position[1]-this.save.player.position[1],node.position[2]-this.save.player.position[2])>node.sensorRange)
                || !(node.combatLoot || node.scanned || node.id === this.save.player.currentTargetId)) continue;
            const contact=add(node.position,'wreck',node.id===this.save.player.currentTargetId);
            if(contact&&node.combatLoot){
                contact.lootRarity=node.lootRarity??'common';
                if(node.lootPulseUntil>this.save.world.time)contact.lootPulse=(node.lootPulseUntil-this.save.world.time)%1;
            }
        }
        for (const pickup of this.pickups)
            if (pickup.life > 0 && pickup.id !== tutorialTarget?.id)
                add(this.pickupStore.pos.subarray(pickup.slot * 3, pickup.slot * 3 + 3), 'pickup', pickup.id === this.save.player.currentTargetId);
        if (tutorialTarget) {
            const relative = this.tmpRadarRel.fromArray(tutorialTarget.position).sub(player).applyQuaternion(inverse);
            const distance = relative.length();
            contacts.push({x:relative.x / Math.max(range,distance),y:relative.z / Math.max(range,distance),
                type:'objective',selected:tutorialTarget.id === this.save.player.currentTargetId,
                altitude:relative.y / Math.max(distance,1),
                waypoint:{distance:Math.round(distance),beyond:distance > range,state:'next'}});
        }
        // Race checkpoints on the disc are phase-scoped just like the nav map:
        // travel has one gathering contact; countdown/running expose the fixed
        // course and any currently available shortcut rings.
        const race = this.activeRace;
        if (race && race.state !== 'finished' && race.state !== 'failed') {
            if (race.state === 'travel') {
                const gathering = this.raceGathering(race.course);
                const relative = this.tmpRadarRel.set(gathering.position[0], gathering.position[1], gathering.position[2]).sub(player).applyQuaternion(inverse);
                const distance = Math.hypot(relative.x, relative.z);
                contacts.push({
                    x: clamp(relative.x / Math.max(range, distance), -1, 1),
                    y: clamp(relative.z / Math.max(range, distance), -1, 1),
                    type: 'racegate',
                    selected: gathering.id === this.save.player.currentTargetId,
                    altitude: relative.y / Math.max(relative.length(), 1),
                    ghost: false,
                    race: true,
                    raceGathering: true,
                    raceGate: {
                        state: 'next',
                        distance: Math.round(distance),
                        beyond: distance > range,
                    },
                });
            }
            else {
                // The disc shows only the next gate (green) and the one after
                // it (yellow), matching the in-world ring colors — a full line
                // of rings turns the radar into noise at race speed. The whole
                // next five rings appear in the world and on the nav map.
                const nextIndex = this.save.player.raceGateIndex ?? 0;
                for (let index = nextIndex; index <= nextIndex + 1; index += 1) {
                    const gate = race.course.gates[index];
                    if (!gate)
                        continue;
                    const relative = this.tmpRadarRel.set(gate.position[0], gate.position[1], gate.position[2]).sub(player).applyQuaternion(inverse);
                    const distance = Math.hypot(relative.x, relative.z);
                    contacts.push({
                        x: clamp(relative.x / Math.max(range, distance), -1, 1),
                        y: clamp(relative.z / Math.max(range, distance), -1, 1),
                        type: 'racegate',
                        selected: gate.id === this.save.player.currentTargetId,
                        altitude: relative.y / Math.max(relative.length(), 1),
                        ghost: false,
                        race: true,
                        raceGate: {
                            state: index === nextIndex ? 'next' : 'upcoming',
                            distance: Math.round(distance),
                            beyond: distance > range,
                        },
                    });
                }
                for (const shortcut of this.raceShortcutRenderData(race)) {
                    const relative = this.tmpRadarRel.set(shortcut.position[0], shortcut.position[1], shortcut.position[2]).sub(player).applyQuaternion(inverse);
                    const distance = Math.hypot(relative.x, relative.z);
                    contacts.push({
                        x: clamp(relative.x / Math.max(range, distance), -1, 1),
                        y: clamp(relative.z / Math.max(range, distance), -1, 1),
                        type: 'racegate',
                        selected: shortcut.id === this.save.player.currentTargetId,
                        altitude: relative.y / Math.max(relative.length(), 1),
                        ghost: false,
                        race: true,
                        raceShortcut: true,
                        raceGate: {
                            state: 'shortcut',
                            distance: Math.round(distance),
                            beyond: distance > range,
                        },
                    });
                }
            }
        }
        // Paint incoming rounds last so the firing ship cannot cover the blip.
        for (const shot of this.projectiles) {
            if (shot.targetId === 'player' && shot.life > 0 && !shot.lostTrack && (shot.kind === 'missile' || shot.kind === 'torpedo'))
                add(this.projStore.pos, 'missile', false, 0, false, 0, false, false, shot.slot * 3);
        }
        if(jammed(this,this.save.player,this.save.player.position)){
            const phase=Math.floor(this.save.world.time*8);
            if(!this.radarJammed)this.audio?.playCockpit?.('radar-jam');
            this.radarJammed=true;
            for(let i=contacts.length-1;i>=0;i--){
                const c=contacts[i];
                if(c.type!=='hostile'&&c.type!=='friendly'&&c.type!=='neutral')continue;
                if((phase+i*3)%8===0){contacts.splice(i,1);continue;}
                c.x+=.014*Math.sin(phase*4+i);c.y+=.014*Math.cos(phase+i*3);
            }
        }else this.radarJammed=false;
        return contacts;
    }
    zoneLabel(zone) {
        if (this.activeInstanceId === DRYDOCK) return t('TWINLIFT / CONSTRUCTION BERTH');
        if (zone === 'asteroid-field')
            return t('SHATTERED CROWN / COLLISION HAZARD');
        if (zone === 'graveyard')
            return t('MOURNING LINE / {zone}', { zone: graveyardZoneLabel(graveyardZoneAt(this.save.player.position)) });
        if (zone === 'near-location')
            return t('CONTROLLED APPROACH');
        return t('OPEN SPACE');
    }
}
const FACTION_LABEL = faction => FACTION_NAMES[faction] ?? faction;

Object.assign(GameSession.prototype,ArenaRunMethods,ArenaStagingMethods);
Object.assign(GameSession.prototype,CampaignWingMethods);
Object.assign(GameSession.prototype,TutorialRuntimeMethods);

Object.assign(GameSession.prototype,ExplorationMethods,DistressMethods);
