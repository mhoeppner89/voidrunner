import {PilotLoss} from './pilotLoss.js';
import {SHIP_COLLIDER_EXTENTS} from './shipCollision.js';
import {observeView, releaseViewObserver} from './canvasSizeCache.js';
import {FlightFlares,exhaustSprite,flareBatch} from './flightFlares.js';
import { advanceAsteroids, advancePaleRocks, advanceDebris } from './fieldMotion.js';
import {batchStaticShipPrimitives} from './shipGeometry.js';
import {finishStartupWork, runStartupWork, yieldStartup} from './startupWork.js';
import { GLB_SHIP_CONFIG } from './shipModels.js';
export { GLB_SHIP_CONFIG };
import { shieldBypassFor } from './weaponDamage.js';
import {systemStarProfile,companionSunPosition,SPACE_EXPOSURE,applySpaceLighting,createSpaceEnvironment} from './spaceLighting.js';
import {HullFlashes,lightHullPaint} from './flightArt.js';
import {canopySeat, vacateCanopy} from './canopyInterior.js';
import {LocalFlight} from './localFlight.js';
import {FlightMotes,closePass} from './flightProximity.js';
import {FlightLighting,fighterLight} from './flightLighting.js';
import {LocalOptics} from './localOptics.js';
import {finishFlightHull as finishHull,carryScars,exposeSocket} from './battleScars.js';
import {createFlightRenderer, disposeFlightRenderer, createFlightEffectMaterial, cockpitDepthMaterial} from './flightDepth.js';
import {createPixelResolveMaterial,createPixelSceneTarget,pixelTargetSamples,bindPixelResolve,FINITE_COLOUR_GLSL} from './pixelResolve.js';
import {blurCanvas} from './canvasBlur.js';
import {pixelRenderSize} from './retroDisplay.js';
import {prepareRockSurface,rockSurfaceMaps} from './asteroidSurface.js';
import {FieldHorizon} from './fieldHorizon.js';
import {StationLights} from './stationHorizon.js';
import {createHullSilhouette,hullLightRadius} from './shipHorizon.js';
import {createAsteroidTerrain, activateAsteroidTerrain, SHARDBELT_VISIBILITY_RANGE, approachingAsteroidTerrain, SHARDBELT_COLLISION_WARMUP} from './asteroidTerrain.js';
import {createRockMaterial,createAsteroidFragmentMaterials, ASTEROID_FINISH_PALETTES,configureAsteroidShadows} from './asteroidMaterials.js';
import {PickupFx,createEscapePod,posePod} from './pickupFx.js';
import {PASSIVE_MARKER, syncSurveyMarkers} from './surveyMarkers.js';
import {POD_BURN} from './pickupLaunch.js';
import {CargoProps,CargoInstances,cargoWarmup,SALVAGE_MODELS,mineralVein,oreModel} from './cargoProps.js';
import {poseLoot,pickupContainer,createLootVisualResources,createLootVisual,setLootVisualRarity,disposeLootVisualResources,pulseLootHalos,tumbleObject} from './lootVisuals.js';
import {FLEET_EQUIPMENT,equipmentHullId,droneDock} from './fleetEquipmentData.js';
import {applyCustomShipPaint,hasCustomPaintSurface,warmCustomPaint} from './customShipPaint.js';
import {editablePaint,pilotPaintDesign} from './paintDesign.js';
import {applyAuthoredAlliancePalette} from './shipLivery.js';
import {applyFleetPaint,lampFloor,paintFighterAtlas} from './fleetPaint.js';
import {applyIndependentPaint} from './independentPaints.js';
import {applyWayfarerLivery,WAYFARER_INDEPENDENT_LIVERIES} from './wayfarerLiveries.js';
import {FIGHTER_PAINTS,resolveFleetPaint,fleetPaintPath,fighterPaintMaps} from './fleetPaintCatalog.js';
import {TURRET_LAYOUTS} from './turretLayouts.js';
import {capitalExhaustResources,createCapitalEngineExhaust,updateCapitalEngineExhaust,engineOutput} from './capitalEngineExhaust.js';
import {createBattleshipArmament} from './battleshipModels.js';
import {bindCarrierArmament} from './carrierModels.js';
import {CRUISER_MOUNTS} from './cruiserModelData.js';
import {createCruiserTurret,createCruiserPdc,createCruiserEngineDamage,updateCruiserEngineDamage} from './cruiserModels.js';
import { BlastPool,createShipExplosion,createHullDebris } from './explosionFx.js';
import {derelictSurfaceObstacles,createDerelictVents,createDriveLeak} from './derelictFx.js';
import {EMBER_SECONDS,derelictLamp,derelictSeed} from './derelictHull.js';
import {ShipDamageFx,driveStutter,driveBlowout,createShipDamageWarmup} from './shipDamageFx.js';
import {fractureBounds} from './wreckCover.js';
import {ShipWreckFactory,prepareFighterWreckSurfaces,wreckHullMaterial,wreckInteriorMaterial,wreckStructureMaterial} from './shipWreckFx.js';
import { FrameTextureUploads, SHADER_WARMUP_TIMEOUT_MS, isAppleTouchDevice, skipHiddenWorldMatrices, markAttributeSpan, configureShaderDiagnostics, prepareSceneTextures, drawWarmupBuffers, finishSubmittedPrograms, compileScenePrograms, prepareLinkedPrograms, prepareRenderScene, freezeStaticTransforms, waitForRenderWork } from './renderWork.js';
import { DRONE_PORTS } from './droneFlight.js';
import {cockpitDamageStage} from './cockpitDamage.js';
import {cockpitDesignFor} from './cockpitDefinitions.js';
import {createGraveyardPlating,prepareGraveyardModel,arrangeGraveyardModel,batchGraveyardModelAsync,clipWreckSections,createCollisionWreck,installWreckDrawRanges,finishGraveyardMachinery} from './graveyardArt.js';
import {createWreckDressing,wreckTime} from './wreckDressing.js';
import {picketDishTilt} from './picketField.js';
import {createTurretModel,paintFrigateTurret,TurretBatches} from './turretModels.js';
import {createFrigateSystems,updateFrigateSystems,showFrigatePanels,setFrigateComponentDamage,frigateEngineFraction} from './frigateComponents.js';
import {capitalHull} from './capitalHulls.js';
import {createDetachedPod} from './shipWreckFx.js';
import {createFlareFx} from './flareFx.js';
import {FLARE_LIFE} from './countermeasures.js';
import {TacticalDeviceFx} from './tacticalDeviceFx.js';
import * as THREE from 'three';
import {getPaleBergMeshes, preparePaleBergMeshes} from './paleIceGeometry.js';
import {approachCoverage, cloudTransmission, setCoverage} from './hullPresentation.js';
import {createVeil} from './locations/veilScenery.js';
import {createMinefieldArt} from './locations/minefieldArt.js';
import {createThunderhead} from './locations/thunderheadScenery.js';
import { createQuarryScenery, isQuarry, warmQuarryScenery } from './locations/quarryScenery.js';
import {VolumetricPass} from './volumetricPass.js';
import {createOrbitalRing,paleBergMaterial} from './paleRingScenery.js';
import { createRingVolume, ringColorAttachment } from './ringVolume.js';
import { createRingParticles } from './ringParticles.js';
import {createBlackHole,updateBlackHole,bindBlackHoleShadow,createLensLayer} from './blackHole.js';
import {gateOrientation} from './gateGeometry.js';
import {createWarpLens,updateWarp,createWarpStreaks,updateWarpStreaks,jumpRipple} from './warpFx.js';
import {createWormhole,GateSkies,updateWormholes,alignGateFrames} from './wormhole.js';
import {SkyGeometries,StarSurfaceMaterial,companionGlint,createNebulaGeometry,createNebulaMaterial,dressSkyLayer,glintTexture,prepareNebulaPaints,starGlint,systemSky} from './systemSky.js';
import {createJumpGateStructure,createGateProfile,distantGate} from './jumpGate.js';
import { SYSTEMS } from './galaxy.js';
import {CRUCIBLE} from './locations/crucibleLayout.js';
import {createCrucible} from './locations/crucibleView.js';
import { DRYDOCK } from './locations/drydockLayout.js';
import { createDockMesh } from './locations/drydock.js';
import {CourseGates,paintCourseGate,syncTimingGates} from './courseGates.js';
import {BeaconModels} from './beacons.js';
import {fieldLanes} from './fieldLanes.js';
import {FringeView, fieldFringe, KEELWORKS_ICE_TINT} from './fieldFringe.js';
import {FieldBuoyLights} from './fieldBuoyLights.js';
import {beaconKind} from './beaconLayout.js';
import { siteFixtureMesh } from './marchSiteFixtures.js';
import { createChartedBody,ChartedSurface,createCometTail } from './marchScenery.js';
import { hasPortrait } from './planetPortraits.js';
import { createArenaScenery } from './locations/arenaScenery.js';
import { TransferModels, createTransferFixtures, addMooringShoes } from './transferModels.js';
import { LOCATIONS, SUN_POSITION, JUMP_POINT_ACTIVATION_RADIUS, sunPositionForSystem } from './data.js';
import { createVoxelShipModel, paletteForFaction, shipVariantForRole } from './voxelModels.js';
import { clamp, seededRandom } from './random.js';
import { graveyardCollidersFor, GRAVEYARD_MODEL_WRECKS, getAsteroidBaseMeshes, getGraveyardGeometry, getWreckNodeGeometry, getDamagedWreckNodeGeometry, salvageImpactFace, salvageShape, recorderMount, wreckNodeVisualScale } from './worldData.js';
import {fieldModelURL,modelNetworkBusy,limitModelPrefetch,flightSkyBlob,primeModelBytes,WRECK_DEPENDENCIES} from './modelDelivery.js';
import {MOURNING_LANDMARK} from './graveyardLayout.js';
import { decodeModelImage,loadGlb,loadModelAtlas,readModelAtlas,modelLoaderBusy } from './glbLoader.js';
import { paintShipMaterial, shipPaintFrames } from './shipLivery.js';
import { addStationAssemblyShip, addStationOccupants, STATION_OCCUPANTS } from './stationOccupants.js';
import { paintStation, stationFinish, addStationDressing, stationFinishIndex, finishStation, addStationPanes, balanceShipPaint, shipPaintBalance } from './stationDressing.js';
import {updateAzureStorm,updateStormFlash} from './planetWeather.js';
import {lightWorld, lightRogueWorld, prepareCloudDeck, preparedGround, WorldSurface, StationSurfaceDetail, castRingShadow, cloudDriftAt} from './environmentDetail.js';
import { stationModelId, stationModelPath } from './stationTemplates.js';
import {loadStationSystem} from './stationArchives.js';
import {createStationView,attachStationLod,prepareStationGeometry,placeStation,installStationDrawRanges,prepareStationSides,coverStationDetail,updateStationLod} from './stationLod.js';
import {addPortLaunch, updatePortLaunch} from './portLaunch.js';
import { addStationActivity, updateStationActivity } from './stationActivity.js';
import { playerBerth } from './playerDocking.js';
import { buildStationColliderAsync } from './stationCollision.js';
import { stationModelOffsetZ, stationVisualSurfaceRadius } from './stationTraffic.js';
import {stationYaw,stationRotatePoint} from './stationOrientation.js';
import { LaserFx, stepTransientEffect } from './laserFx.js';
import { releaseOrdnanceBindings } from './ordnanceModels.js';
import { DEPLOYMENT_EASE, takeShipJumpArrival } from './jumpArrival.js';
const tupleToVector = (tuple, out = new THREE.Vector3()) => out.set(tuple[0], tuple[1], tuple[2]);
const NEG_Z = new THREE.Vector3(0, 0, -1);
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const FORWARD_AXIS = new THREE.Vector3(0, 0, 1);
const GALACTIC_BELT_LATITUDE_FRACTION = 0.28;
const GALACTIC_BELT_TEXTURE_ASPECT = 2 / GALACTIC_BELT_LATITUDE_FRACTION;
const tmpGateAxis = new THREE.Vector3();
const tmpRacePosition = new THREE.Vector3();
const tmpRaceCenter = new THREE.Vector3();
const tmpRacePrevious = new THREE.Vector3();
const cssHex = (value) => `#${value.toString(16).padStart(6, '0')}`;
// Cockpit sprite scale: idle is held slightly zoomed-in so the frame still
// fills the view when it relaxes to COCKPIT_ZOOM_BURN under afterburner.
const COCKPIT_ZOOM_IDLE = 1.018;
// Keep the asteroid field's established horizon, but let every kind of wreck
// remain visible for 40,000 km. The Mourning root stays awake slightly beyond
// that range so an offset wreck is not hidden by the field-centre cull before
// its own exact 40,000 km check runs.
const FIELD_CULL_RANGE_SQ = SHARDBELT_VISIBILITY_RANGE ** 2;
export const WRECK_RENDER_DISTANCE = 40000;
const WRECK_RENDER_DISTANCE_SQ = WRECK_RENDER_DISTANCE * WRECK_RENDER_DISTANCE;
const MOURNING_ROOT_VISIBILITY_RANGE = WRECK_RENDER_DISTANCE + 6000;
// A drive or an arena requests its destination directly. Manual flight
// starts loading well outside the last part of the docking approach.
const WRECK_PREFETCH_RANGE_SQ = (MOURNING_ROOT_VISIBILITY_RANGE + 12000) ** 2;
const STATION_PREFETCH_RANGE_SQ = 12000 ** 2;
const wreckRevealClock = () => performance.now() / 1000;
const MOURNING_ROOT_VISIBILITY_RANGE_SQ = MOURNING_ROOT_VISIBILITY_RANGE * MOURNING_ROOT_VISIBILITY_RANGE;
const planetSurfaceCanvases=new Map(), preparedPlanetTextures=new Map();
let preparingPlanetTextures;
const planetTextureKey=(seed,base,accent,size,water)=>`${seed}:${base}:${accent}:${size}:${Boolean(water)}`;
export { isAppleTouchDevice };
// Three keeps one vertex array per geometry and program. Instanced batches that
// share a geometry overwrite each other's instance bindings in it, so every draw
// specifies all attributes again. A view gives a permanent batch its own vertex
// array over the same attribute buffers. Its lifetime follows the shared source.
export function instanceGeometryView(source) {
    const view = new THREE.BufferGeometry();
    view.name = source.name;
    view.index = source.index;
    Object.assign(view.attributes, source.attributes);
    view.groups = source.groups;
    view.userData = source.userData;
    if (!source.boundingSphere) source.computeBoundingSphere();
    view.boundingSphere = source.boundingSphere;
    view.boundingBox = source.boundingBox;
    const release = () => view.dispose();
    source.addEventListener('dispose', release);
    view.addEventListener('dispose', () => source.removeEventListener('dispose', release));
    return view;
}
export function renderBaseWidth({ qualityMode, isIOS = false, touchDevice = false, viewportWidth = 0 }) {
    if (touchDevice || isIOS) return viewportWidth;
    if (qualityMode === 'low') return 640;
    if (qualityMode === 'high') return 1280;
    return viewportWidth < 900 ? 720 : 960;
}
// High keeps a 1:1 CSS pixel grid. A second downscale costs too much
// cockpit detail, even on a phone that is struggling to meet its frame budget.
export const phoneQualityFloor = mode => mode === 'high' ? 1 : .9;
export function flightRenderSize(width, height, qualityMode, scale, phone) {
    const baseWidth = renderBaseWidth({qualityMode, touchDevice:phone, viewportWidth:width});
    const desiredWidth = Math.max(288, Math.min(width, baseWidth) * (phone ? Math.max(scale, phoneQualityFloor(qualityMode)) : scale));
    return pixelRenderSize(width, height, desiredWidth, phone, Infinity);
}
export const sceneQualityForDevice = ({ qualityMode, isIOS = false }) =>
    isIOS && qualityMode === 'high' ? 'low' : qualityMode;
// Bloom is deliberately low-frequency. Keeping the main scene at the full
// high-fidelity resolution while extracting and blurring glow at quarter
// resolution cuts most of the post-process fill cost without softening hulls,
// cockpit edges, text, or the galactic sky.
const BLOOM_DOWNSAMPLE = 4;
const SYSTEM_RENDER_STYLE = Object.freeze({
    ...Object.fromEntries(Object.values(SYSTEMS).filter(system=>system.stellar).map(system=>{
        const primary=systemStarProfile(system.id);
        return [system.id, {
            clear: systemSky(system.id).clear, fog: primary.fill[0], density: .000065,
        }];
    })),
    acheron:{clear:0x070d17,fog:0x202538,density:.00006},
    'helios-verge': { clear: 0x0a1735, fog: 0x2a1e44, density: 0.000115 },
    meridian: { clear: 0x0d2032, fog: 0x284358, density: 0.000105 },
    redwake: { clear: 0x1f0d18, fog: 0x4b2029, density: 0.00013 },
    'pale-ring': { clear: 0x0d1825, fog: 0x273b49, density: 0.000095 },
});
// Half the previous pull-back (was 0.97): the frame relaxes to 0.994 under
// burn, and the grime follows at half that rate via the 0.5 factor below.
const COCKPIT_ZOOM_BURN = 0.994;
const factionColor = (faction) => {
    switch (faction) {
        case 'concord':
            return 0x6eb4d0;
        case 'alliance': return 0xc9a348;
        case 'independents': return 0x9bafb5;
        case 'pirates':
            return 0xcf4d3c;
    }
};
// In-flight hull scaling stays separate from the source GLB calibration so
// shipyard previews retain their framing. Combat fighters are 80% of the first
// enlarged pass (1.6x legacy); civilian traffic, Concord frigates/capitals, and
// their separately-authored wrecks keep the full 2x scale.
export const NPC_FIGHTER_SCALE = 1.6;
export const NPC_CAPITAL_SCALE = 2;
const NPC_FIGHTER_VARIANTS = new Set(['speedster','legionary','andromeda','astra',
    'kestrel',
    'talon', 'iris',
    'scrapper', 'demon',
    'lancer',
    'warden',
]);
// Ordnance has a shared physical casing and plume across factions. Laser
// bolt materials, by contrast, are painted at creation and retain their tint.
const projectilePoolKey=p=>p.kind==='missile'?'missile|'+p.launcherId:
    `${p.kind}|${p.faction??''}|${p.launcherId??''}|${p.tint??''}`;
export const npcShipScaleForVariant = (variant) => GLB_SHIP_CONFIG[variant]?.flightScale ?? (NPC_FIGHTER_VARIANTS.has(variant) ? NPC_FIGHTER_SCALE : NPC_CAPITAL_SCALE);
// One scale contract for parked hulls in flight, the station workshop and films.
export function stationOccupantScale(id,hull) {
    if(hull.startsWith('concord-'))return undefined;
    const variant=({wayfarer:'kestrel',vanguard:'warden',atlas:'atlas-freighter'})[hull]??hull;
    const config=GLB_SHIP_CONFIG[variant],spec=STATION_OCCUPANTS[stationModelId(LOCATIONS[id])];
    if(!config||!spec)return undefined;
    const world=LOCATIONS[id].radius*(id==='blackglass'?.2:.95)/spec.radius;
    return config.scale*npcShipScaleForVariant(variant)*(config.baseScale??1)/world;
}

export function loadStationAssemblyShip(model, location, load) {
    const variant = location.assemblyHull;
    const config = GLB_SHIP_CONFIG[variant];
    const scale = config.scale * npcShipScaleForVariant(variant) * (config.baseScale ?? 1)
        / (stationVisualSurfaceRadius(location.id) / 100);
    return addStationAssemblyShip(model, config.path, config.yaw, scale, load);
}

// Decorative meshes may outlive their scene through a cached material.
// Share an empty hit test so they never hold the creating view in a closure.
function ignoreRaycast() {}

// Same plane test as Frustum.intersectsSphere, directly on the simulation
// coordinates. Avoid writing three doubles to a temporary sphere per rock.
function asteroidInView(planes, position, radius) {
    const x = position[0], y = position[1], z = position[2];
    for (let i = 0; i < 6; i++) {
        const { normal, constant } = planes[i];
        if (normal.x*x + normal.y*y + normal.z*z + constant < -radius) return false;
    }
    return true;
}

// Keep the asynchronous load callbacks out of the per-ship update. Only a
// new arrival needs to retain its entity, variant and temporary mesh.
function attachShip(view, entity, variant, painting) {
    let mesh;
    const ready = !painting && view.glbShipModels.get(variant);
    if (ready && (entity.race || !ready.prepareCombatWreck)) {
        mesh = view.takeArenaFighter(entity, variant) ??
            view.createGlbShipMesh(entity, ready, GLB_SHIP_CONFIG[variant], variant);
    }
    else {
        const index=view.departurePlaceholders?.findIndex(p=>!entity.race && p.entity.variant===variant &&
            p.entity.role===entity.role && p.entity.faction===entity.faction && p.entity.hostile===entity.hostile)??-1;
        if (index>=0) {
            mesh=view.departurePlaceholders.splice(index,1)[0].mesh;
            view.tagTargetable(mesh,'ship',entity.id);
        } else mesh=view.createShipMesh(entity);
        const loading = !painting && view.glbShipLoading.get(variant);
        if (loading) {
            const voxelMesh = mesh;
            loading.then((loaded) => {
                if (loaded && view.shipMeshes.get(entity.id) === voxelMesh)
                    view.swapShipMesh(entity, voxelMesh, loaded, variant);
            });
        }
    }
    view.dynamicRoot.add(mesh);
    view.shipMeshes.set(entity.id, mesh);
    if(painting){
        const pending=mesh.userData;
        pending.pendingPaint=true;
        painting.then(()=>{delete pending.pendingPaint;});
    }
    return mesh;
}

// Race entities carry their own hull variant so the starting grid can show
// the actual ships that are about to race. Ordinary traffic still only has a
// role, so retain the role mapping as the fallback for every other ship.
const shipVariantForEntity = (entity) => entity?.variant ?? shipVariantForRole(entity?.role);
const paletteForEntity = (entity) => {
    const palette = paletteForFaction(entity?.faction, entity?.hostile);
    return entity?.race && entity?.raceLivery ? { ...palette, ...entity.raceLivery } : palette;
};
const vectorInto = (value, out) => {
    if (value?.isVector3)
        return out.copy(value);
    out.set(Number.isFinite(value?.[0]) ? value[0] : 0, Number.isFinite(value?.[1]) ? value[1] : 0, Number.isFinite(value?.[2]) ? value[2] : 0);
    return out;
};
const unitDirectionInto = (value, out) => {
    vectorInto(value, out);
    if (out.lengthSq() < 1e-6)
        out.set(0, 0, 1);
    return out.normalize();
};
// Per-variant engine glow tuning, applied on top of the shared defaults. The
// talon's twin ports sit close together, so its two additive flares overlap
// into one bright blob that reads hotter than any other ship.
const ENGINE_GLOW_TUNING = {
    talon: { flareScale: 0.8, flareOpacity: 0.7 },
};
// The near-field engine glow (the small additive sprite at each engine — NOT
// the exhaust plume) is deliberately faint: a running-light read at a
// distance, not a beacon. Hostile and burning states barely raise it.
const ENGINE_FLARE_OPACITY = 0.13;
const ENGINE_FLARE_OPACITY_ATLAS = 0.17;
const ENGINE_FLARE_SIZE = 0.9;
const ENGINE_FLARE_SIZE_ATLAS = 1.6;
const ENGINE_FLARE_HOSTILE_BOOST = 1.12;
function engineFlare(map, opacity) {
    const material = new THREE.SpriteMaterial({
        map, opacity, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false,
    });
    material.onBeforeCompile = exhaustSprite;
    return new THREE.Sprite(material);
}
// Stretch the existing port sprites aft. A stern view keeps round nozzles.
function stretchExhaust(mesh,camera,drive){
    const q=mesh.quaternion, m=camera.matrixWorldInverse.elements;
    const x=2*(q.x*q.z+q.w*q.y), y=2*(q.y*q.z-q.w*q.x), z=1-2*(q.x*q.x+q.y*q.y);
    const dx=m[0]*x+m[4]*y+m[8]*z, dy=m[1]*x+m[5]*y+m[9]*z;
    mesh.userData.jetAngle=Math.atan2(dy,dx);
    mesh.userData.jetLength=Math.sqrt(dx*dx+dy*dy)*drive*drive*3.2;
    mesh.userData.jetFacing=m[2]*x+m[6]*y+m[10]*z;
}
// Calculate the common engine response once per hull and apply individual
// drive damage only to its own ports.
function syncEngineFlares(mesh, entity, camera, coverage, drive, exhaustTime) {
    const data = mesh.userData, flares = data.engineFlares;
    if (!flares?.length) return;
    const clarity = data.readability ?? 0;
    stretchExhaust(mesh,camera,drive);
    const aft=THREE.MathUtils.smoothstep(data.jetFacing,-.24,.78);
    const wash=data.closeWash??0;
    const portLight=1+clarity*(aft*.65-.23)+wash*(.38+.28*aft);
    data.jetLength*=1+.34*clarity+.58*(data.turnThrust??0)+.72*wash;
    const variant = data.variant;
    const glow = ENGINE_GLOW_TUNING[variant];
    const boost=entity.race?1.65:entity.hostile&&entity.targetId?ENGINE_FLARE_HOSTILE_BOOST:1;
    const intensity=drive===0?0:.32+drive*2.95;
    const hot=drive*drive;
    const baseOpacity = (flares[0]?.userData.baseOpacity ?? (variant === 'atlas-freighter' ? ENGINE_FLARE_OPACITY_ATLAS : ENGINE_FLARE_OPACITY)) * (glow?.flareOpacity ?? 1);
    const baseSize = (flares[0]?.userData.baseSize ?? (variant === 'atlas-freighter' ? ENGINE_FLARE_SIZE_ATLAS : ENGINE_FLARE_SIZE)) * (glow?.flareScale ?? 1);
    for (let flareIndex=0;flareIndex<flares.length;flareIndex++) {
        const flare=flares[flareIndex];
        const engine=entity.capitalClass==='cruiser'?capitalHull(entity).engines[flareIndex]:undefined;
        const output=entity.capitalClass==='frigate'?frigateEngineFraction(entity,flareIndex):engine?(entity.capitalMountHull?.[engine.index]??engine.hull)/engine.hull:1;
        // A hit on one bank shouldn't extinguish the intact exhausts. The
        // centre nozzle (or a legacy hit without a side) still stutters.
        const healthyBank = entity.driveSide && flare.position.x * entity.driveSide < -.05;
        const response = healthyBank ? 1 : entity.crippled ? .24+.22*Math.sin(exhaustTime*31+flareIndex)
            : data.driveWearLevel > 0 ? driveStutter(data.driveWearLevel, exhaustTime, flareIndex) : 1;
        flare.material.opacity = entity.stationDock?.phase === "docked" ? 0 : baseOpacity * boost * intensity * output * response;
        flare.material.opacity *= coverage*portLight;
        flare.material.visible = flare.material.opacity !== 0;
        const size=baseSize*(.76+.54*drive)*(1+.24*clarity*aft+.15*wash);
        flare.material.color.setRGB(.62+1.65*hot,.77+.69*drive,1+.35*hot);
        flare.material.rotation=data.jetAngle;
        flare.center.x=.5/(1+data.jetLength);
        flare.scale.set(size*(1+data.jetLength),size,1);
    }
}

// Distance from the camera at which an NPC's hull model starts downloading.
const STATION_ASSET_IDS = Object.values(LOCATIONS).filter(location => location.kind === 'station').map(location => location.id);
const STATION_SYSTEMS = new Set(STATION_ASSET_IDS.map(id => LOCATIONS[id].systemId));
// Pick by apparent size at the point of arrival. A tiny station half a
// system away needs just the local archive, even on an ultrawide display.
export function approachStation(system,position){
    let best,angle=.022;
    for(const id of SYSTEMS[system]?.locations??[]){
        const site=LOCATIONS[id];
        if(site?.kind!=='station')continue;
        const p=site.position;
        const size=stationVisualSurfaceRadius(id)/Math.max(1,Math.hypot(position[0]-p[0],position[1]-p[1],position[2]-p[2]));
        if(size>angle){angle=size;best=id;}
    }
    return best;
}
function nearGraveyard(system,position){
    if(system!=='helios-verge'||!position)return false;
    const c=LOCATIONS['mourning-line'].position;
    return Math.hypot(position[0]-c[0],position[1]-c[1],position[2]-c[2])<=MOURNING_ROOT_VISIBILITY_RANGE;
}
// A distant crate keeps its signal and inexpensive proxy. Stream the full
// cargo atlas before its body fills a pixel, including a fast arrival.
const CARGO_PREFETCH_SQ = 8000 ** 2;
function prepareCargoAt(view, system, position) {
    if (view.cargoProps || !view.ensureCargoProps) return;
    if (approachingAsteroidTerrain(system, position, undefined, SHARDBELT_COLLISION_WARMUP))
        return view.ensureCargoProps();
    if (!view.combatLootMeshes) return;
    for (const mesh of view.combatLootMeshes.values()) {
        const node = mesh.userData.lootNode;
        if (node.flightRecorder || node.systemId !== system || node.remaining <= 0) continue;
        const x = node.position[0] - position[0], y = node.position[1] - position[1], z = node.position[2] - position[2];
        if (x*x + y*y + z*z < CARGO_PREFETCH_SQ) return view.ensureCargoProps();
    }
}
const GLB_FETCH_FIGHTER = 2500, GLB_FETCH_CAPITAL = 6000;
const LARGE_HULL_PREFETCH_RANGE = 4000;
// Model coordinates already include the flight yaw and scale. Find the
// outermost real surface on each side once, even on asymmetric hulls.
const matchLightMounts = new WeakMap();
function teamLightPositions(model) {
    if (matchLightMounts.has(model)) return matchLightMounts.get(model);
    const point = new THREE.Vector3(), left = new THREE.Vector3(), right = new THREE.Vector3();
    model.updateMatrixWorld(true);
    model.traverse(node => {
        if (!node.isMesh) return;
        const vertices = node.geometry.attributes.position;
        for (let i = 0; i < vertices.count; ++i) {
            point.fromBufferAttribute(vertices, i).applyMatrix4(node.matrixWorld);
            if (point.x < left.x) left.copy(point);
            if (point.x > right.x) right.copy(point);
        }
    });
    const mounts = [left, right];
    matchLightMounts.set(model, mounts);
    return mounts;
}

export class SpaceRenderer {
    container;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(74, 1, 0.08, 2000000);
    renderer;
    shell;
    shellStyleValues = new Map();
    dynamicRoot = new THREE.Group();
    skyRoot = new THREE.Group();
    starMaterials = [];
    nebulaMaterials = [];
    galacticBandMaterial;
    skyLayers = [];
    skyGeometries;
    locationRoot = new THREE.Group();
    instanceRoots = new Map();
    locationMeshes = new Map();
    // Planet atmosphere shells (halo + haze) that share a camera-distance
    // near-fade uniform, updated every frame in render().
    atmosphereShells = [];
    shipMeshes = new Map();
    projectileMeshes = new Map();
    pickupMeshes = new Map();
    // Raw fleet IDs are stable across launch/return and save hydration. An
    // object table avoids temporary live-ID sets/arrays in the render loop.
    droneVisuals = Object.create(null);
    droneSyncRevision = 0;
    droneBeamDirection = new THREE.Vector3();
    droneBeamUp = new THREE.Vector3(0, 1, 0);
    dronePrevPosition = new THREE.Vector3();
    dronePrevRotation = new THREE.Quaternion();
    // Shared laser-FX (gauntlet overhaul): owns bolt/muzzle/impact assets in
    // src/game/laserFx.js. Lazily created on first bolt; everything it caches
    // is flagged userData.shared so disposeObject skips it, and it releases
    // the whole cache in dispose().
    laserFx = null;
    raceGateRoot = null;
    raceGateMeshes = [];
    raceShortcutMeshes = [];
    raceStartRoot = null;
    raceActiveGate;
    // Nav-projected escort beacons and the local debris pocket around a
    // stranded transport. Both are event scenery: cosmetic, pooled, never
    // collidable. The corridor tube, not the visuals, is the hazard.
    distressBeaconRoot = null;
    distressBeaconMeshes = [];
    distressPocketRoot = null;
    distressPocketKey = undefined;
    distressPocketPanels = [];
    shipSyncRevision = 0;
    // GLB ship hulls: per-variant cached model (or null when the load failed),
    // plus the in-flight promises so concurrent spawns share one fetch.
    glbShipModels = new Map();
    disposed = false;
    graveyardModelLoading = null;
    graveyardRetryAt = 0;
    graveyardModelMeshes = [];
    glbShipLoading = new Map();
    projectileSyncRevision = 0;
    pickupSyncRevision = 0;
    graveyardBatches = [];
    viewFrustum = new THREE.Frustum();
    viewProjection = new THREE.Matrix4();
    viewSphere = new THREE.Sphere();
    wreckBatches = [];
    wreckRenderEntries = [];
    wreckNodeMeshes = new Map();
    effects = [];
    hullFlashes = new HullFlashes();
    blasts = new BlastPool();
    cockpit = new THREE.Group();
    cockpitWarning;
    hyperdriveFxState = 'none';
    hyperdriveFxProgress = 0;
    hyperdriveFxPhase = 0;
    reducedHyperdriveMotion = false;
    utilityBeam;
    utilityBeamMaterial;
    tmpMatrix = new THREE.Matrix4();
    tmpPosition = new THREE.Vector3();
    tmpQuaternion = new THREE.Quaternion();
    // Fixed-timestep interpolation scratch: previous-state transforms are lerped
    // toward the current state by the per-frame alpha fraction.
    tmpPrevPos = new THREE.Vector3();
    tmpPrevQuat = new THREE.Quaternion();
    tmpCurQuat = new THREE.Quaternion();
    tmpScale = new THREE.Vector3();
    tmpEuler = new THREE.Euler();
    observerPlacementPlane = new THREE.Plane();
    pixelTextures = new Set();
    screenTextures = [];
    forward = new THREE.Vector3();
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
    asteroidMeshes = [];
    asteroids;
    regionalFields = new Map();
    regionalAsteroidMeshes = [];
    graveyard;
    wreckNodes;
    viewportWidth = 1;
    viewportHeight = 1;
    lastQualityScale = 1;
    // Hysteresis for the auto tier's bloom gate: once the governor drops the
    // scale low enough to cut bloom, it stays off until the device clearly
    // recovers — otherwise a machine hovering around the threshold would pop
    // the glow on and off every second.
    bloomOff = false;
    isIOS = false;
    sceneQuality = 'high';
    qualityMode;
    contextLost = false;
    bloomSceneTarget;
    bloomBlurTargets = [];
    bloomQuad;
    bloomCamera;
    bloomBrightMaterial;
    bloomBlurMaterial;
    bloomCompositeMaterial;
    fovTarget = 74;
    skyTime = 0;
    starShimmer;
    targetId;
    selectedAsteroidId;
    selectedWreckId;
    selectedLocationId;
    activeInstanceId;
    systemId = 'helios-verge';
    sunVisuals = [];
    starCoronas = [];
    starTextureCache = new Map();
    jumpPointVisuals = [];
    armedJumpPointId;
    starBody;
    hemisphereLight;
    fillLight;
    sunLight;
    rimLight;
    constructor(container, seed, asteroids, graveyard, wreckNodes, quality, systemId, regionalFields, initialShipVariants, staged = false) {
        const work = this.buildScene(container, seed, asteroids, graveyard, wreckNodes, quality, systemId, regionalFields, initialShipVariants);
        if (staged) {
            this.scenePreparation = work;
            // Decode during scene construction. Submit traffic shaders only
            // once the flight warmup can service them, or on first visible use.
            this.trafficLinkGate = new Promise(resolve => {
                this.startTrafficLinks = () => {
                    this.trafficLinkGate = this.startTrafficLinks = undefined;
                    resolve();
                };
            });
        }
        else finishStartupWork(work);
    }
    *buildScene(container, seed, asteroids, graveyard, wreckNodes, quality, systemId = 'helios-verge', regionalFields = new Map(), initialShipVariants = []) {
        this.container = container;
        this.worldSeed = seed;
        this.prefetchStationSystem(systemId);
        this.asteroids = asteroids;
        this.regionalFields = regionalFields;
        this.qualityMode = quality;
        this.isIOS = isAppleTouchDevice();
        this.sceneQuality = sceneQualityForDevice({ qualityMode: quality, isIOS: this.isIOS });
        this.touchDevice = typeof matchMedia === 'function' ? matchMedia('(pointer: coarse)').matches : 'ontouchstart' in window;
        if (this.touchDevice || this.isIOS) this.textureUploads = new FrameTextureUploads();
        this.shell = this.container.closest('#game-shell');
        this.graveyard = graveyard;
        this.wreckNodes = wreckNodes;
        // The 3D cockpit draws over the resolved flight scene with its own
        // depth range. The painted option can skip the output depth buffer.
        this.cockpitDesign=cockpitDesignFor();
        this.renderer = createFlightRenderer(this.touchDevice && !this.isIOS ? 'low-power' : 'high-performance', {depth:!!this.cockpitDesign});
        if (this.renderer.capabilities.reversedDepthBuffer) {
            this.camera._reversedDepth = true; // Set before the first CPU frustum query.
            this.camera.updateProjectionMatrix();
        }
        configureShaderDiagnostics(this.renderer);
        // Both draw wrappers close over the flight camera. Shared geometry
        // can retain a renderer's disposal listeners after a session ends.
        this.baseDraw = this.renderer.renderBufferDirect;
        installWreckDrawRanges(this.renderer, this.camera);
        installStationDrawRanges(this.renderer,this.camera);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.NeutralToneMapping;
        this.renderer.toneMappingExposure = SPACE_EXPOSURE;
        this.renderer.setPixelRatio(1);
        this.renderer.shadowMap.enabled = false;
        this.renderer.setClearColor(0x0d1a3c, 1);
        this.container.appendChild(this.renderer.domElement);
        this.renderer.domElement.id = 'space-canvas';
        this.renderer.domElement.setAttribute('aria-label', 'Three-dimensional spaceflight view');
        // Keep the far wake readable while letting the closer wreck layers
        // separate from one another through a gentle distance falloff.
        this.scene.fog = new THREE.FogExp2(0x2a1e44, 0.000115);
        this.scene.add(this.skyRoot);
        this.scene.add(this.dynamicRoot);
        this.scene.add(this.locationRoot);
        // Clouds and nebulae are marched between the opaque scene and effects.
        this.localOptics = new LocalOptics({phone:this.touchDevice || this.isIOS});
        this.volumetrics = new VolumetricPass(this.renderer, {scale: .5});
        this.scene.add(this.volumetrics.sentinel);
        // Identity scene/container transforms otherwise force every static
        // station and wreck descendant to multiply matrices on every pass.
        this.scene.matrixAutoUpdate = false;
        this.locationRoot.matrixAutoUpdate = false;
        this.dynamicRoot.matrixAutoUpdate = false;
        this.locationRoot.name = 'persistent-locations';
        // Charted locations use locationRoot. Only field dust, Shardbelt rock
        // and salvage batches need a separate scene branch for their instance.
        const fields = new Set(['shardbelt', 'mourning-line']);
        for (const id of regionalFields.keys()) if (fieldLanes(id).length) fields.add(id);
        for (const node of wreckNodes)
            if (!node.combatLoot && node.instanceId) fields.add(node.instanceId);
        for (const id of Object.keys(LOCATIONS)) {
            if (!fields.has(id)) {
                // Three uses Math.random for a Group's UUID. Preserve seeded
                // scenery and flight draws when omitting an empty branch.
                THREE.MathUtils.generateUUID();
                continue;
            }
            const root = new THREE.Group();
            root.name = `poi-instance-${id}`;
            root.visible = false;
            root.matrixAutoUpdate = false;
            skipHiddenWorldMatrices(root);
            this.instanceRoots.set(id, root);
            this.scene.add(root);
        }
        this.scene.add(this.camera);
        this.createLighting();
        this.createEnvironmentMap(systemId);
        this.createGalacticBand();
        this.createFlightSky(seed);
        yield;
        if (this.nebulaMaterials.length) yield* prepareNebulaPaints(this.renderer);
        yield* prepareRockSurface();
        // The Verge includes two custom worlds and a ring. Do not construct
        // their hidden meshes or request their freight depots on remote starts.
        if (systemId === 'helios-verge') yield* this.createLocations();
        this.createLandingGuide();
        skipHiddenWorldMatrices(this.landingGuideRoot);
        this.freezeLocationRoots();
        yield;
        this.createAsteroids();
        yield;
        this.createGraveyard();
        this.fieldHorizon=new FieldHorizon(this.asteroidTerrain,this.asteroidMeshes,this.graveyardWrecks);
        this.stationLights=new StationLights(STATION_ASSET_IDS.length);
        this.scene.add(this.fieldHorizon.root,this.stationLights);
        this.createWreckNodes();
        yield;
        this.createHyperdriveFx();
        yield;
        this.createCockpit();
        skipHiddenWorldMatrices(this.cockpit);
        this.setSystem(systemId);
        this.setActiveInstance(undefined);
        this.utilityBeamMaterial = new THREE.MeshBasicMaterial({
            color: 0x83e7d4,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        this.utilityBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 1, 8, 1, true), this.utilityBeamMaterial);
        this.utilityBeam.visible = false;
        this.scene.add(this.utilityBeam);
        this.cockpitWarning = this.cockpit.getObjectByName('warning-light');
        this.cockpitZoom = COCKPIT_ZOOM_IDLE;
        window.addEventListener('resize', this.resize);
        // Fullscreen iframe/container changes need not resize the window.
        // Keep marker projection dimensions aligned with the actual canvas.
        this.containerResizeObserver = observeView(() => {
            const rect = this.container.getBoundingClientRect();
            if (rect.width !== this.viewportWidth || rect.height !== this.viewportHeight) this.resize();
        });
        this.containerResizeObserver.observe(this.container);
        this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
        this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
        this.applyResize();
        if (this.bloomEnabled() || this.ringVolumeEnabled)
            this.createBloomPipeline();
        // Warm only the player's current hull. Traffic variants load when an
        // actual ship enters the scene, avoiding six multi-megabyte requests
        // on every career start.
        this.preloadGlbShips(initialShipVariants);
    }
    setShellStyle(name, value) {
        // Fixed pixel readouts must not bank/resample during steering. The
        // painted cockpit owns their stable transform; avoid cascading these
        // inherited variables through the entire HUD every flying frame.
        if (this.shell?.dataset.cockpitPaint && (name === '--cockpit-shift-x' || name === '--cockpit-shift-y' || name === '--cockpit-roll' || name === '--cockpit-zoom')) return;
        if (!this.shell || this.shellStyleValues.get(name) === value)
            return;
        this.shellStyleValues.set(name, value);
        this.shell.style.setProperty(name, value);
    }
    createLighting() {
        // Lighting now mimics Rebel Galaxy Outlaw's two-tone dusk: a warm sodium-
        // orange sun whose key light pushes hulls toward gold, paired with a cool
        // cyan counter-rim that catches the shadow side. Fill is held at half the
        // sun's strength so the unlit side never collapses to black.
        this.hemisphereLight = new THREE.HemisphereLight(0xffd2a8, 0x32284c, 2.4);
        this.scene.add(this.hemisphereLight);
        this.fillLight = new THREE.AmbientLight(0x7a6caa, 1.0);
        this.scene.add(this.fillLight);
        // Sun is positioned *forward* (slightly above horizon, in -y so the
        // player tends to look at it) so chase-camera frames include the
        // sun-lit silhouette against the warm sky.
        const sunDir = new THREE.Vector3(-0.45, 0.18, 1.0).normalize();
        this.sunLight = new THREE.DirectionalLight(0xffa566, 5.0);
        this.sunLight.position.copy(sunDir).multiplyScalar(1);
        this.scene.add(this.sunLight);
        configureAsteroidShadows(this.renderer,this.sunLight,LOCATIONS.shardbelt.position,this.touchDevice?512:1024);
        // On phones keep the same sun in every flight program. Switching its
        // shadow flag doubles the link work even for ships that never receive
        // a shadow. Only Shardbelt rocks receive it. Both update flags stay
        // off outside that field, so no shadow pass is rendered in open space.
        this.stableSun = this.isIOS || this.touchDevice;
        this.renderer.shadowMap.enabled = this.sunLight.castShadow = this.stableSun;
        this.renderer.shadowMap.needsUpdate = this.sunLight.shadow.needsUpdate = false;
        this.rimLight = new THREE.DirectionalLight(0x66b9ff, 1.4);
        this.rimLight.position.set(0.58, -0.24, -0.78).normalize();
        this.scene.add(this.rimLight);
        // The sun sits on the star shell, far outside the playable system. The
        // body is a slightly oversized golden disc with two coronae stacked
        // around it (tight inner halo + broad out-of-system bloom) plus a thin
        // anamorphic streak so it reads as a *star* and not just a sphere.
        const sunPos = new THREE.Vector3(...SUN_POSITION);
        const sun = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new StarSurfaceMaterial({ color: 0xffe1a0, fog: false }));
        sun.position.copy(sunPos);
        this.skyRoot.add(sun);
        this.sunVisuals.push(sun);
        this.starBody = sun;
        const innerCorona = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.starTexture('#fff5cf', '#ffaf3d'),
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
        }));
        innerCorona.position.copy(sunPos);
        innerCorona.scale.setScalar(48000);
        this.skyRoot.add(innerCorona);
        this.sunVisuals.push(innerCorona);
        this.starCoronas.push(innerCorona);
        const outerCorona = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.starTexture('#ffd57a', '#ff6b2a'),
            transparent: true,
            opacity: 0.32,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
        }));
        outerCorona.position.copy(sunPos);
        outerCorona.scale.setScalar(110000);
        this.skyRoot.add(outerCorona);
        this.sunVisuals.push(outerCorona);
        this.starCoronas.push(outerCorona);
        const farHalo = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.starTexture('#ffe9a8', '#e07a3a'),
            transparent: true,
            opacity: 0.14,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
        }));
        farHalo.position.copy(sunPos);
        farHalo.scale.setScalar(220000);
        this.skyRoot.add(farHalo);
        this.sunVisuals.push(farHalo);
        this.starCoronas.push(farHalo);
        // The inbound solar front is the same star, swollen and reddened. It
        // stays invisible until an escort's storm clock enters its last 90 s.
        const solarFront = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.starTexture('#fff0c8', '#ff3d12'),
            transparent: true,
            visible: false,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
        }));
        solarFront.position.copy(sunPos);
        solarFront.scale.setScalar(150000);
        this.skyRoot.add(solarFront);
        this.sunVisuals.push(solarFront);
        this.solarFront = solarFront;
        // Persist the sun direction in render-space so other systems (rim shader,
        // engine flare bias, sub-light point glows) can use it without re-reading
        // the directional light.
        this.sunDirection = sunDir.clone();
        this.applySystemStarProfile('helios-verge');
    }
    starTexture(inner, outer, limb = 0, fall = .2) {
        const key = `${inner}:${outer}:${limb}:${fall}`;
        if (!this.starTextureCache.has(key))
            this.starTextureCache.set(key, glintTexture(inner, outer, limb, fall));
        return this.starTextureCache.get(key);
    }
    applySystemStarProfile(systemId) {
        const profile = systemStarProfile(systemId);
        if (this.starBody) {
            this.starBody.scale.setScalar(profile.radius);
            this.starBody.material.color.setHex(profile.core);
        }
        starGlint(profile).forEach(({inner, outer, size, opacity, limb, fall}, index) => {
            const sprite = this.starCoronas[index];
            if (!sprite)
                return;
            sprite.material.map = this.starTexture(inner, outer, limb, fall);
            sprite.userData.clearOpacity=sprite.material.opacity=opacity;
            sprite.scale.setScalar(size);
        });
        applySpaceLighting({hemi:this.hemisphereLight,fill:this.fillLight,key:this.sunLight,rim:this.rimLight},systemId);
        this.sunDirection?.copy(this.sunLight.position);
        // A DirectionalLight points from position to target. Only Helios
        // needs the offset target used by the field shadow camera.
        const target = this.sunLight.target;
        if (systemId === 'helios-verge') {
            target.position.fromArray(LOCATIONS.shardbelt.position);
            // The profile supplies a direction. Keep the orthographic field shadow
            // camera 6,500 units from its target, inside its 100–12,000 clip range.
            this.sunLight.position.multiplyScalar(6500).add(this.sunLight.target.position);
        } else {
            target.position.set(0, 0, 0);
        }
        target.updateMatrixWorld();
    }
    createEnvironmentMap(systemId = this.systemId) {
        this.scene.environment = createSpaceEnvironment(systemId, this.scene.environment);
    }
    radialTexture(inner, outer) {
        const cache = this.radialTextureCache ??= new Map();
        const key = `${inner}|${outer}`;
        if (cache.has(key)) return cache.get(key);
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const context = canvas.getContext('2d');
        const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
        gradient.addColorStop(0, inner);
        gradient.addColorStop(0.22, inner);
        gradient.addColorStop(1, `${outer}00`);
        context.fillStyle = gradient;
        context.fillRect(0, 0, 256, 256);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        if (cache.size < 64) {
            texture.userData.shared = true;
            cache.set(key, texture);
        }
        return texture;
    }
    weaponCloudTexture(kind = 'smoke') {
        const cache=this.radialTextureCache??=new Map(),key=`weapon-cloud:${kind}`;
        if(cache.has(key))return cache.get(key);
        const size=128,data=new Uint8Array(size*size*4);
        const hash=(x,y)=>{let n=Math.imul(x,374761393)^Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
        const noise=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y);let a=x-ix,b=y-iy;a=a*a*(3-2*a);b=b*b*(3-2*b);return (hash(ix,iy)*(1-a)+hash(ix+1,iy)*a)*(1-b)+(hash(ix,iy+1)*(1-a)+hash(ix+1,iy+1)*a)*b;};
        for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
            const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1,r=Math.hypot(u,v);
            const turbulence=.18+.55*noise(u*3+7,v*3+4)+.3*noise(u*7+13,v*7+9)+.15*noise(u*15+21,v*15+16);
            const edge=Math.max(0,1-r),i=(y*size+x)*4;
            let alpha=edge*edge*Math.max(.05,turbulence);
            if(kind==='ion')alpha=Math.exp(-Math.pow((r-.57-Math.sin(Math.atan2(v,u)*7)*.045)/.075,2))*.65+edge**5*.5;
            if(kind==='plasma')alpha=edge**1.5*Math.max(.08,turbulence);
            data[i]=255;data[i+1]=255;data[i+2]=255;data[i+3]=Math.round(Math.min(1,alpha)*255);
        }
        const texture=new THREE.DataTexture(data,size,size);texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearFilter;
        texture.needsUpdate=true;texture.userData.shared=true;cache.set(key,texture);return texture;
    }
    createGalacticBand() {
        // The artwork carries real per-pixel alpha: its luminous clouds and
        // dust remain, while the former opaque black sky is absent. Normal
        // blending now moves directly from galaxy into the system clear color
        // without a dark trough or an additive grey wash. The outer 16 rows
        // taper to zero with smoothstep; authoring/sky retains the original.
        const texture = new THREE.Texture();
        this.galacticBandReady = flightSkyBlob().then(blob=>{
            if (this.disposed) return;
            // A GPU restart can invalidate a transferred iOS bitmap without
            // changing its dimensions. Keep only the compressed recovery copy.
            if (this.isIOS) this.galacticBandBlob = blob;
            return decodeModelImage(blob,true);
        }).then(image=>{
            if (this.disposed) { image?.close?.(); return; }
            texture.image=image;
            texture.needsUpdate=true;
            const cancel=()=>this.disposed || this.contextLost;
            if (this.textureUploads && !cancel())
                return this.textureUploads.enqueue(()=>this.renderer.initTexture(texture),cancel);
        }).catch(error=>console.warn('Galactic band unavailable.',error));
        texture.name = 'milky-way-wide-alpha-v3';
        texture.colorSpace = THREE.SRGBColorSpace;
        // The full source width wraps once around the complete horizon. The
        // band becomes narrower through the belt geometry below, never by
        // cropping longitude or squeezing the source pixels.
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.repeat.set(1, 1);
        texture.offset.set(0, 0);
        texture.magFilter = THREE.LinearFilter;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
        this.galacticBandMaterial = new THREE.MeshBasicMaterial({
            map: texture,
            vertexColors: true,
            opacity: 0.72,
            transparent: true,
            depthWrite: false,
            // Transparent objects draw after opaque geometry in Three.js. The
            // old disabled depth test therefore painted this sphere over ships
            // and wrecks despite its negative renderOrder. Keep the far sphere
            // depth-tested so every nearer world surface wins.
            depthTest: true,
            side: THREE.BackSide,
            blending: THREE.NormalBlending,
            fog: false,
            toneMapped: false,
        });
        // Map the complete artwork onto a thin spherical belt. The mesh spans
        // 360° by 50.4°, so the texture is authored at the matching 50:7
        // aspect ratio. Equal angular distances therefore consume equal pixel
        // distances at the belt centre instead of stretching the sky sideways.
        const beltLatitude = Math.PI * GALACTIC_BELT_LATITUDE_FRACTION;
        const beltStart = (Math.PI - beltLatitude) * 0.5;
        const band = new THREE.Mesh(new THREE.SphereGeometry(940000, 96, 16, 0, Math.PI * 2, beltStart, beltLatitude), this.galacticBandMaterial);
        band.userData.sky = {kind:'band', index:0};
        band.name = 'galactic-orientation-band';
        band.renderOrder = -100;
        band.userData.fullLongitude = true;
        band.userData.latitudeScale = GALACTIC_BELT_LATITUDE_FRACTION;
        band.userData.textureAspect = GALACTIC_BELT_TEXTURE_ASPECT;
        band.userData.transparentArtwork = true;
        band.userData.backgroundDepthTest = true;
        band.frustumCulled = false;
        this.skyRoot.add(band);
        this.skyLayers.push(band);
    }
    createFlightSky(seed) {
        // Sky density follows the pilot's setting on every device. Local
        // geometry keeps its separate, device-specific detail budget.
        // systemSky.js arranges and colours these layers for each system.
        this.skyGeometries = new SkyGeometries(seed);
        this.skyGeometries.belt = this.skyLayers[0]?.geometry;
        this.createStarfield(this.qualityMode);
        this.createNebulae(this.qualityMode);
        this.createFieldDust(seed, this.qualityMode);
    }
    createStarfield(quality) {
        // Most stars are tiny, muted points on the far shell. The old 3,400
        // bright pixels competed with every ship and POI in the scene. A much
        // sparser, slightly nearer layer supplies depth landmarks.
        this.skyGeometries.counts = quality === 'high' ? [1450, 70] : quality === 'low' ? [700, 34] : [1050, 50];
        const {stars} = this.skyGeometries.get(this.systemId);
        for (const index of [0, 1]) {
            const material = new THREE.PointsMaterial({
                sizeAttenuation: false,
                vertexColors: true,
                fog: false,
                transparent: true,
                blending: index ? THREE.AdditiveBlending : THREE.NormalBlending,
                depthWrite: false,
                // Sky points remain behind every nearer ship, wreck, and POI.
                depthTest: true,
            });
            const points = new THREE.Points(stars[index], material);
            points.renderOrder = -10;
            points.frustumCulled = false;
            points.userData.sky = {kind:'stars', index};
            this.skyRoot.add(points);
            this.skyLayers.push(points);
            this.starMaterials.push(material);
        }
        this.starShimmer = this.starMaterials[1];
    }
    createNebulae(quality) {
        if (quality === 'low')
            return;
        // Nebulae hang on the same far shell as the stars, so they read as a fixed
        // sky that barely moves as you fly. Fixed planes roll with the view, where
        // screen-aligned sprites would counter-rotate when the ship banks.
        const plane = createNebulaGeometry();
        for (let index = 0; index < (quality === 'high' ? 5 : 4); index += 1) {
            const cloud = new THREE.Mesh(plane, createNebulaMaterial());
            cloud.renderOrder = -20;
            cloud.userData.sky = {kind:'nebula', index};
            this.skyRoot.add(cloud);
            this.skyLayers.push(cloud);
            this.nebulaMaterials.push(cloud.material);
        }
    }
    configurePixelTexture(texture, repeatX = 1, repeatY = 1) {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeatX, repeatY);
        texture.generateMipmaps = true;
        texture.anisotropy=Math.min(4,this.renderer?.capabilities?.getMaxAnisotropy?.()??1);
        texture.needsUpdate = true;
        this.pixelTextures.add(texture);
        return texture;
    }
    createPixelPanelTexture(seed, base, accent, kind = 'metal', size = 64, water = false) {
        if(kind==='planet'){
            const key=planetTextureKey(seed,base,accent,size,water),prepared=preparedPlanetTextures.get(key);
            if(prepared){preparedPlanetTextures.delete(key);return this.configurePixelTexture(prepared);}
            const canvas=planetSurfaceCanvases.get(key);
            if(canvas)return this.configurePixelTexture(new THREE.CanvasTexture(canvas));
        }
        const work=this.buildPixelPanelTexture(seed,base,accent,kind,size,water);let result;
        do result=work.next();while(!result.done);
        return result.value;
    }
    *buildPixelPanelTexture(seed, base, accent, kind = 'metal', size = 64, water = false) {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        const rng = seededRandom(`pixel-texture:${seed}:${kind}`);
        const baseColor = new THREE.Color(base);
        const accentColor = new THREE.Color(accent);
        context.fillStyle = cssHex(base);
        context.fillRect(0, 0, size, size);
        const block = kind === 'planet' ? 2 : 8;
        if(kind==='planet'){
            // The planet paths below overwrite every pixel. Advance the same
            // seeded sequence without drawing a quarter-million hidden tiles.
            const cells=Math.ceil(size/block)**2;
            for(let i=0;i<cells;i++){rng();rng();rng();if((i&8191)===8191)yield;}
        } else {
            for (let y = 0; y < size; y += block) {
                for (let x = 0; x < size; x += block) {
                    const noise = (rng() - 0.5) * 0.18;
                    const shade = baseColor.clone().offsetHSL((rng() - 0.5) * 0.018, (rng() - 0.5) * 0.08, noise);
                    if (kind === 'rust' && rng() > 0.72)
                        shade.lerp(new THREE.Color(0x6f3522), 0.55 + rng() * 0.3);
                    context.fillStyle = `#${shade.getHexString()}`;
                    context.fillRect(x, y, block, block);
                }
            }
        }
        if (kind === 'hull' || kind === 'metal' || kind === 'rust') {
            context.strokeStyle = `rgba(${Math.round(accentColor.r * 255)}, ${Math.round(accentColor.g * 255)}, ${Math.round(accentColor.b * 255)}, .38)`;
            context.lineWidth = 1;
            for (let x = 0; x < size; x += 16)
                context.strokeRect(x + 0.5, 0.5, 15, size - 1);
            for (let y = 0; y < size; y += 16)
                context.strokeRect(0.5, y + 0.5, size - 1, 15);
            context.fillStyle = 'rgba(3, 5, 5, .6)';
            for (let i = 0; i < size / 8; i += 1) {
                const x = Math.floor(rng() * (size - 6));
                const y = Math.floor(rng() * (size - 2));
                context.fillRect(x, y, 4 + Math.floor(rng() * 8), 1);
            }
            if (kind === 'hull') {
                context.fillStyle = `rgba(${Math.round(accentColor.r * 255)}, ${Math.round(accentColor.g * 255)}, ${Math.round(accentColor.b * 255)}, .62)`;
                for (let i = 0; i < 6; i += 1) {
                    const x = 4 + Math.floor(rng() * (size - 12));
                    const y = 4 + Math.floor(rng() * (size - 12));
                    context.fillRect(x, y, 6, 2);
                }
            }
        }
        else if (kind === 'planet') {
            // Jupiter-style horizontal banding driven by sample-rows plus
            // latitude-driven brightness curves, so each band reads as its own
            // weather system even when the planet rotates.
            const accentC = new THREE.Color(accent);
            const baseC = baseColor;
            const phaseOffset = rng() * Math.PI * 2;
            // Pull palette geography from the seed so every planet gets a
            // unique mix of warm/cool regions instead of a flat single-hue disc.
            // Seeded value-noise fbm (wrapped in longitude so the sphere has no
            // seam) drives the water world: depth-graded oceans, archipelago
            // chains with pale shallows, noisy polar caps. The old path hue-
            // shifted ocean blue +0.11 for land — straight into violet — which
            // is where the magenta blotches came from.
            const makeLattice = (gridSize) => {
                const lattice = new Float32Array((gridSize + 1) * (gridSize + 1));
                for (let y = 0; y <= gridSize; y += 1)
                    for (let x = 0; x < gridSize; x += 1)
                        lattice[y * (gridSize + 1) + x] = rng();
                // Duplicate column 0 into the wrap column: seamless longitude.
                for (let y = 0; y <= gridSize; y += 1)
                    lattice[y * (gridSize + 1) + gridSize] = lattice[y * (gridSize + 1)];
                return (u, v) => {
                    const gx = (((u % 1) + 1) % 1) * gridSize;
                    const gy = Math.min(gridSize - 1e-6, Math.max(0, v * gridSize));
                    const x0 = Math.floor(gx);
                    const y0 = Math.floor(gy);
                    const tx = gx - x0;
                    const ty = gy - y0;
                    const sx = tx * tx * (3 - 2 * tx);
                    const sy = ty * ty * (3 - 2 * ty);
                    const x1 = (x0 + 1) % gridSize;
                    const row = gridSize + 1;
                    const i00 = y0 * row + x0;
                    const i10 = y0 * row + x1;
                    const i01 = (y0 + 1) * row + x0;
                    const i11 = (y0 + 1) * row + x1;
                    return (lattice[i00] * (1 - sx) + lattice[i10] * sx) * (1 - sy)
                        + (lattice[i01] * (1 - sx) + lattice[i11] * sx) * sy;
                };
            };
            if (water) {
                // Abyss stays clearly above black: near-black single-pixel
                // noise dips read as dirt speckle from orbit (and the bump map
                // amplifies them), not as ocean depth.
                const abyss = new THREE.Color(0x0e3a60);
                const ocean = new THREE.Color(0x1a5f97);
                const shelf = new THREE.Color(0x2f86b4);
                const sand = new THREE.Color(0xd0bd8a);
                const scrub = new THREE.Color(0x527e4c);
                const highland = new THREE.Color(0x8d9c72);
                const shade = new THREE.Color();
                const noiseA = makeLattice(6);
                const noiseB = makeLattice(14);
                const noiseC = makeLattice(34);
                const noiseD = makeLattice(64);
                // Land/ocean is decided by the LOW-frequency octaves only:
                // letting the 64-lattice octave into the threshold scatters
                // single-texel islands that render as dirt speckle from orbit.
                // The fine octave still shades land interiors and shallows.
                const fbmLow = (u, v) => noiseA(u, v) * 0.62 + noiseB(u, v) * 0.38;
                const fbm = (u, v) => fbmLow(u, v) + (noiseC(u, v) - 0.5) * 0.24 + (noiseD(u, v) - 0.5) * 0.12;
                const image = context.getImageData(0, 0, size, size);
                const pixels = image.data;
                const landThreshold = 0.6;
                for (let y = 0; y < size; y += 1) {
                    const v = y / size;
                    const lat = v * 2 - 1;
                    for (let x = 0; x < size; x += 1) {
                        const nLow = fbmLow(x / size, v);
                        const n = nLow + (noiseC(x / size, v) - 0.5) * 0.2 + (noiseD(x / size, v) - 0.5) * 0.1;
                        const idx = (y * size + x) * 4;
                        let r;
                        let g;
                        let b;
                        if (nLow > landThreshold) {
                            // Archipelago: sand rim → scrub → highland, with a
                            // second noise channel breaking the flat tone into
                            // vegetated/rocky patchwork.
                            const t = Math.min(1, (n - nLow) * 2.2 + (nLow - landThreshold) * 4.5);
                            const patch = noiseC((x + 137) / size, (v + 59) / size);
                            const c = shade.copy(sand)
                                .lerp(scrub, Math.min(1, t * 3.2 + patch * 0.5))
                                .lerp(highland, Math.max(0, t - 0.5) * 1.6 * (0.5 + patch));
                            r = c.r;
                            g = c.g;
                            b = c.b;
                        }
                        else {
                            // Depth-graded ocean: pale shelf at the coast, deep
                            // basins beyond — the sea reads as water, not paint.
                            const d = landThreshold - nLow;
                            const c = shade.copy(shelf).lerp(ocean, Math.min(1, d * 5)).lerp(abyss, Math.min(1, d * 1.5));
                            r = c.r;
                            g = c.g;
                            b = c.b;
                        }
                        // Noisy polar caps — low-frequency edge, no speckle.
                        const capEdge = 0.8 + (nLow - 0.5) * 0.14;
                        const capT = Math.min(1, Math.max(0, (Math.abs(lat) - capEdge) * 8));
                        if (capT > 0) {
                            r += (0.93 - r) * capT;
                            g += (0.96 - g) * capT;
                            b += (0.99 - b) * capT;
                        }
                        pixels[idx] = r * 255;
                        pixels[idx + 1] = g * 255;
                        pixels[idx + 2] = b * 255;
                        pixels[idx + 3] = 255;
                    }
                    if((y&3)===3)yield;
                }
                context.putImageData(image, 0, 0);
                // Sparse bright storm speckles — small, soft, white; mid-lat.
                for (let i = 0; i < 30; i += 1) {
                    const sy = (0.2 + rng() * 0.6) * size;
                    const sx = rng() * size;
                    const r = 1.5 + rng() * 2.6;
                    const gradient = context.createRadialGradient(sx, sy, 0, sx, sy, r);
                    gradient.addColorStop(0, 'rgba(255,255,255,0.42)');
                    gradient.addColorStop(1, 'rgba(255,255,255,0)');
                    context.fillStyle = gradient;
                    context.fillRect(sx - r, sy - r, r * 2, r * 2);
                }
            }
            else {
            const hueShift = (rng() - 0.5) * 0.04 + (baseColor.r > baseColor.b ? 0.02 : -0.02);
            // Dry worlds: dense continents on a banded desert base.
            const continentCount = water ? 5 + Math.floor(rng() * 4) : 8 + Math.floor(rng() * 6);
            const continents = [];
            for (let i = 0; i < continentCount; i += 1) {
                const continent={
                    cx: rng() * size,
                    cy: 0.14 + rng() * 0.78 * size,
                    rx: water ? 24 + rng() * 46 : 38 + rng() * 78,
                    ry: water ? 12 + rng() * 22 : 18 + rng() * 38,
                    rot: rng() * Math.PI * 2,
                    warmth: 0.32 + rng() * 0.34,
                };
                continent.cosR=Math.cos(continent.rot);continent.sinR=Math.sin(continent.rot);
                continent.rx2=continent.rx*continent.rx;continent.ry2=continent.ry*continent.ry;
                continent.verticalReach=Math.hypot(continent.rx*continent.sinR,continent.ry*continent.cosR)+1e-7;
                continents.push(continent);
            }
            const landShade=new THREE.Color();
            for (let y = 0; y < size; y += 1) {
                const lat = (y / size) * 2 - 1;
                const band = Math.sin(lat * 10 + phaseOffset) * 0.5 + 0.5;
                const swirl = Math.sin(lat * 28 + phaseOffset * 1.7 + y * 0.13) * 0.5 + 0.5;
                const noise = (rng() - 0.5) * 0.22;
                const row = baseC.clone().lerp(accentC, 0.18 + band * 0.55 + noise);
                row.offsetHSL(hueShift * (swirl - 0.5), 0, (swirl - 0.5) * 0.06);
                if (Math.abs(lat) < 0.18)
                    row.offsetHSL(0, -0.05, -0.06);
                context.fillStyle = cssHex(row.getHex());
                context.fillRect(0, y, size, 1);
                // Landmass / ocean basin: for each row, only paint the columns
                // that fall inside at least one continent's rotated ellipse. The
                // continent "drift" is a sin-driven horizontal offset so the
                // continent has curvy coastlines.
                // Build a per-row mask once per row, then paint only those columns.
                // Islands push greener and brighter than the deep ocean so
                // they read as land, not depth shading.
                const continentHue = water ? 0.11 : (baseColor.b > baseColor.r ? 0.10 : 0.04);
                // A rotated ellipse cannot intersect this row beyond its
                // vertical extent, regardless of its horizontal drift.
                const rowContinents=continents.filter(c=>Math.abs(y-c.cy)<=c.verticalReach);
                if(!rowContinents.length){if((y&3)===3)yield;continue;}
                let lastColor = '';
                let runStart = -1;
                const flush = (endX) => {
                    if (runStart < 0 || endX <= runStart)
                        return;
                    context.fillRect(runStart, y, endX - runStart, 1);
                    runStart = -1;
                };
                for (let x = 0; x < size; x += 1) {
                    let bestD = Infinity;
                    for (const c of rowContinents) {
                        const cosR = c.cosR;
                        const sinR = c.sinR;
                        const u = (Math.sin(((y * 1.7 + c.cy * 0.4) + (x * 0.04)) / size * Math.PI * 2) + 1) * size * 0.5;
                        const ox = (((u + c.cx) % size) + size) % size - c.cx;
                        const dx_ = y - c.cy;
                        const lx = (x - ox) * cosR - dx_ * sinR;
                        const ly = (x - ox) * sinR + dx_ * cosR;
                        const d = (lx * lx) / c.rx2 + (ly * ly) / c.ry2;
                        if (d < bestD)
                            bestD = d;
                    }
                    if (bestD <= 1) {
                        const warmth = 1 - Math.min(1, bestD);
                        landShade.copy(baseC).offsetHSL(hueShift + continentHue + band * 0.02, water ? 0.16 : 0.10, (water ? 0.26 : 0.22) + warmth * 0.18);
                        const color = cssHex(landShade.getHex());
                        if (color !== lastColor) {
                            flush(x);
                            context.fillStyle = color;
                            lastColor = color;
                            runStart = x;
                        }
                    }
                    else {
                        flush(x);
                        lastColor = '';
                    }
                }
                flush(size);
                if((y&3)===3)yield;
            }
            // Storm-eye spots (Galilean-style) at varying latitudes; water
            // worlds carry more and bigger cyclones.
            const stormCount = water ? 4 + Math.floor(rng() * 3) : 3 + Math.floor(rng() * 3);
            for (let i = 0; i < stormCount; i += 1) {
                const sy = Math.floor((0.15 + rng() * 0.7) * size);
                const sx = Math.floor(rng() * size);
                const r = water ? 8 + Math.floor(rng() * 12) : 5 + Math.floor(rng() * 8);
                const rotate = rng() * Math.PI * 2;
                // Vortex: hotter core, dark outer ring, hot wisps trailing.
                for (let dy = -r; dy <= r; dy += 1) {
                    for (let dx = -r; dx <= r; dx += 1) {
                        const d2 = dx * dx + dy * dy;
                        if (d2 > r * r)
                            continue;
                        const px = ((sx + dx) % size + size) % size;
                        const py = sy + dy;
                        if (py < 0 || py >= size)
                            continue;
                        const t = Math.sqrt(d2) / r;
                        let alpha = 0;
                        let rC = accentC.r, gC = accentC.g, bC = accentC.b;
                        if (t < 0.32) {
                            // Hot eye: dusty amber, never white-pink — white
                            // cores over a blue ocean read as magenta scars.
                            alpha = 0.62 * (1 - t / 0.32);
                            rC = 0.93; gC = 0.72; bC = 0.48;
                        }
                        else if (t < 0.62) {
                            // Mid eye wall
                            alpha = 0.42;
                        }
                        else if (t < 0.95) {
                            // Trailing wisps (rotated)
                            const wa = Math.atan2(dy, dx) - rotate;
                            if (Math.abs(((wa + Math.PI) % (Math.PI * 0.42)) - Math.PI * 0.21) < 0.18) {
                                alpha = 0.34 * (1 - (t - 0.62) / 0.33);
                            }
                        }
                        if (alpha > 0.05) {
                            context.fillStyle = `rgba(${Math.round(rC * 255)},${Math.round(gC * 255)},${Math.round(bC * 255)},${alpha})`;
                            context.fillRect(px, py, 1, 1);
                        }
                    }
                }
            }
            }
            // Twin polar caps: dim white caps ringed by cooler bands. Water
            // worlds bake their own noisy caps per-pixel above.
            if (!water) {
            for (const poleY of [0, size]) {
                const grad = context.createLinearGradient(0, poleY === 0 ? 0 : size - 28, 0, poleY === 0 ? 28 : size);
                grad.addColorStop(0, 'rgba(232, 240, 246, 0.86)');
                grad.addColorStop(0.55, 'rgba(186, 210, 230, 0.42)');
                grad.addColorStop(1, 'rgba(120, 156, 188, 0)');
                context.fillStyle = grad;
                context.fillRect(0, poleY === 0 ? 0 : size - 28, size, 28);
            }
            }
            // Sparse cloud plumes: long thin warm streaks across the bandline.
            const plumes = water ? 10 + Math.floor(rng() * 7) : 6 + Math.floor(rng() * 6);
            for (let i = 0; i < plumes; i += 1) {
                const py = Math.floor((0.12 + rng() * 0.76) * size);
                const start = Math.floor(rng() * size);
                const width = 22 + Math.floor(rng() * 40);
                const alpha = 0.18 + rng() * 0.18;
                for (let d = 0; d < width; d += 1) {
                    const px = ((start + d) % size + size) % size;
                    const pxRow = py + Math.round(Math.sin(d * 0.32) * 2);
                    if (pxRow < 0 || pxRow >= size)
                        continue;
                    context.fillStyle = `rgba(214, 230, 240, ${alpha * (1 - d / width)})`;
                    context.fillRect(px, pxRow, 1, 2);
                }
            }
        }
        return this.configurePixelTexture(new THREE.CanvasTexture(canvas));
    }
    createInstrumentTexture(seed, accent = 0x62d4bc) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 64;
        const context = canvas.getContext('2d');
        const rng = seededRandom(`instrument:${seed}`);
        context.fillStyle = '#020807';
        context.fillRect(0, 0, 128, 64);
        context.strokeStyle = 'rgba(73, 122, 108, .55)';
        context.lineWidth = 1;
        for (let x = 0; x <= 128; x += 8) {
            context.beginPath();
            context.moveTo(x + 0.5, 0);
            context.lineTo(x + 0.5, 64);
            context.stroke();
        }
        for (let y = 0; y <= 64; y += 8) {
            context.beginPath();
            context.moveTo(0, y + 0.5);
            context.lineTo(128, y + 0.5);
            context.stroke();
        }
        const color = new THREE.Color(accent);
        context.fillStyle = `rgba(${Math.round(color.r * 255)},${Math.round(color.g * 255)},${Math.round(color.b * 255)},.9)`;
        for (let i = 0; i < 24; i += 1) {
            const x = 6 + Math.floor(rng() * 116);
            const y = 6 + Math.floor(rng() * 52);
            context.fillRect(x, y, 2 + Math.floor(rng() * 8), rng() > 0.72 ? 2 : 1);
        }
        context.strokeStyle = `rgba(${Math.round(color.r * 255)},${Math.round(color.g * 255)},${Math.round(color.b * 255)},.9)`;
        context.beginPath();
        context.moveTo(6, 50);
        for (let x = 8; x < 124; x += 4)
            context.lineTo(x, 42 - Math.floor(rng() * 18));
        context.stroke();
        const texture = this.configurePixelTexture(new THREE.CanvasTexture(canvas));
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        this.screenTextures.push(texture);
        return texture;
    }
    createGrimeTexture(seed) {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 160;
        const context = canvas.getContext('2d');
        const rng = seededRandom(`grime:${seed}`);
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = 'rgba(205, 184, 137, .12)';
        for (let i = 0; i < 85; i += 1) {
            const x = Math.floor(rng() * canvas.width);
            const y = Math.floor(rng() * canvas.height);
            const size = rng() > 0.9 ? 2 : 1;
            context.fillRect(x, y, size, size);
        }
        context.strokeStyle = 'rgba(192, 166, 118, .13)';
        context.lineWidth = 1;
        for (let i = 0; i < 10; i += 1) {
            const x = rng() * canvas.width;
            const y = rng() * canvas.height;
            context.beginPath();
            context.moveTo(x, y);
            context.lineTo(x + (rng() - 0.5) * 48, y + (rng() - 0.5) * 16);
            context.stroke();
        }
        const texture = this.configurePixelTexture(new THREE.CanvasTexture(canvas));
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        return texture;
    }
    createFieldDust(seed, quality) {
        const createCloud = (id, color, suffix) => {
            const rng = seededRandom(`${seed}:field-dust:${suffix}`);
            const count = quality === 'low' ? 360 : quality === 'high' ? 920 : 680;
            const location = LOCATIONS[id];
            const positions = new Float32Array(count * 3);
            for (let index = 0; index < count; index += 1) {
                const theta = rng() * Math.PI * 2;
                const phi = Math.acos(2 * rng() - 1);
                const radius = Math.cbrt(rng()) * location.radius * 1.06;
                positions[index * 3] = location.position[0] + Math.sin(phi) * Math.cos(theta) * radius;
                positions[index * 3 + 1] = location.position[1] + Math.cos(phi) * radius * 0.62;
                positions[index * 3 + 2] = location.position[2] + Math.sin(phi) * Math.sin(theta) * radius;
            }
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            const material = new THREE.PointsMaterial({
                color,
                size: quality === 'high' ? 1.3 : 1.05,
                transparent: true,
                opacity: id === 'shardbelt' ? 0.36 : 0.29,
                sizeAttenuation: true,
                depthWrite: false,
            });
            this.instanceRoots.get(id)?.add(new THREE.Points(geometry, material));
        };
        createCloud('shardbelt', 0x83b8d2, 'ore-dust');
        createCloud('mourning-line', 0x789c96, 'debris-dust');
    }
    tagTargetable(object, kind, id) {
        object.userData.targetKind = kind;
        object.userData.targetId = id;
        object.traverse((child) => {
            child.userData.targetKind = kind;
            child.userData.targetId = id;
        });
    }
    freezeLocationRoots() {
        for (const root of this.locationMeshes.values()) {
            if (!root.matrixAutoUpdate) continue;
            root.updateMatrix();
            root.matrixAutoUpdate=false;
            skipHiddenWorldMatrices(root);
        }
    }
    createLocation(id) {
        if(id==='vesper')this.createPlanet(id, 0xa85f36, 0x281611, 0xd78a54, false);
        else if(id==='azure')this.createPlanet(id, 0x1e5d8f, 0x081e33, 0x79c8ea, true);
        else this.createGenericLocation(id);
    }
    *createLocations() {
        for(const id of ['vesper','azure','helix','rook']){
            if(!this.locationMeshes.has(id))this.createLocation(id);
            yield;
        }
        for (const id of Object.keys(LOCATIONS)) {
            if (this.locationMeshes.has(id) || id === 'shardbelt' || id === 'mourning-line' ||
                (LOCATIONS[id].systemId !== 'helios-verge' && SYSTEMS[LOCATIONS[id].systemId]?.stellar))
                continue;
            yield;
            this.createGenericLocation(id);
        }
        this.homeLocationsComplete=true;
    }
    beaconModel(kind, location, owner) {
        this.beacons ??= new BeaconModels(this.renderer);
        return this.beacons.create(kind, location, owner);
    }
    createGenericLocation(id) {
        const location = LOCATIONS[id];
        if (!location)
            return;
        const staged=this.arrivalStation?.id===id?this.arrivalStation:undefined;
        const group=staged?.root??new THREE.Group();
        if(staged){
            this.arrivalStation=undefined;
            if(staged.collider){
                this.stationColliders.set(id,staged.collider);
                this.stationDockObstacles.set(id,staged.obstacles);
            }
        }
        group.name = `generic-location-${id}`;
        group.position.set(...location.position);
        const accent = new THREE.Color(location.accent ?? '#80bad0');
        const secondary = new THREE.Color(location.secondary ?? '#243444');
        const rng = seededRandom(`generic-location:${id}`);
        if(id===CRUCIBLE){
            this.crucibleView=createCrucible(group,this.touchDevice || this.sceneQuality==='low');
            this.createRegionalAsteroidField(group, id, location, accent, secondary);
        }
        else if (id === DRYDOCK) {
            const dock = createDockMesh(this.touchDevice);
            group.add(dock);
            group.userData.poseDock = dock.userData.poseDock;
            group.userData.paintReady = dock.userData.paintReady;
        }
        else if (location.kind === 'waypoint') {
            if(id==='sidereal:the-veil'){
                this.veil=createVeil(this.touchDevice);
                group.add(this.veil.userData.beacon,this.veil.userData.lamp,this.veil);
            }else{
                const beacon=this.beaconModel(beaconKind(id), location, group);
                group.add(beacon);
                // Deadwater's passive marker shows the survey probe instead,
                // once its batch is ready. The beacon stays as the fallback.
                if (id === PASSIVE_MARKER) group.surveyProxy = beacon;
            }
            const fixtures=siteFixtureMesh(id);
            if (fixtures) group.add(fixtures);
        }
        else if (location.bodyKind && location.kind === 'planet' && !location.surfaceHostId) {
            const body = createChartedBody(location);
            group.add(body);
            if(SYSTEMS[location.systemId]?.stellar?.topology!=='starless' && location.systemId!=='acheron')
                lightWorld(body.material,id,sunPositionForSystem(location.systemId),this);
            else lightRogueWorld(body.material,this);
            this.worldSurfaceMaterials ??= new Map();
            this.worldSurfaceMaterials.set(id, body.material);
            const weatherLoad=prepareCloudDeck(this,id);
            const surface=this.gatePortraits?.surfaces.get(id) ?? new ChartedSurface(location);
            // A finished portrait is present on the very first frame. Otherwise
            // resume it in the same queue as the other planets and moons.
            if(!surface.attach(body)) {
                this.chartedSurfacesReady=(this.chartedSurfacesReady??Promise.resolve()).then(async ()=>{
                    const stale = () => this.disposed || this.locationMeshes.get(id) !== group;
                    await runStartupWork(surface.prepare(stale), 3);
                    if(weatherLoad)await weatherLoad;
                    if(!stale() && surface.attach(body))this.renderRevision=(this.renderRevision??0)+1;
                });
            }
            if (['ocean','gas-giant','ice-giant','temperate','rogue-giant'].includes(location.bodyKind)) {
                const radius=location.radius*1.018;
                const haze=this.createAtmosphereMaterial(accent,radius,.31,.03,1,location.position,location.radius);
                haze.uniforms.uSunDirection.value.fromArray(sunPositionForSystem(location.systemId)).normalize();
                const shell=new THREE.Mesh(new THREE.SphereGeometry(radius,48,28),haze);
                shell.raycast=ignoreRaycast;group.add(shell);
            }
            if (location.bodyKind === 'comet') group.add(createCometTail(location, sunPositionForSystem(location.systemId)));
            const rings = Object.values(LOCATIONS).find(l => l.ringOuterRadius && l.parentId === id);
            if(rings){
                group.orbitalRing=createOrbitalRing(location,rings,sunPositionForSystem(location.systemId),this.touchDevice);
                group.add(group.orbitalRing);
                body.material.ringShadow=group.orbitalRing.shadowProfile;
            }
        }
        else if (location.kind === 'planet' && !location.surfaceHostId) {
            const planet = new THREE.Mesh(
                new THREE.SphereGeometry(location.radius, 64, 40),
                new THREE.MeshStandardMaterial({
                    color: accent,
                    emissive: secondary,
                    emissiveIntensity: 0.2,
                    roughness: 0.82,
                    metalness: id === 'boreal' ? 0.08 : 0.02,
                    fog: false,
                }),
            );
            group.add(planet);
            this.applyWorldSurface(planet.material, id);
            const halo = new THREE.Mesh(
                new THREE.SphereGeometry(location.radius * 1.025, 48, 28),
                this.createAtmosphereMaterial(accent, location.radius * 1.025, id === 'boreal' ? 0.035 : 0.25, 0, 1, location.position, location.radius),
            );
            halo.material.uniforms.uSunDirection.value.fromArray(sunPositionForSystem(location.systemId)).normalize();
            halo.raycast = ignoreRaycast;
            group.add(halo);
        }
        else if (location.kind === 'jump-point') {
            if (!location.discoveryRouteId) group.add(this.createJumpPointVisual(id, location, accent, secondary, rng));
        }
        else if(id==='wardline-minefield')this.minefieldArt=createMinefieldArt(group,this.touchDevice);
        else if (location.kind === 'field' || location.kind === 'rings') {
            this.createRegionalAsteroidField(group, id, location, accent, secondary);
        }
        else if (location.id === 'blackglass' && location.radius > 2500) {
            const moon = new THREE.Mesh(
                new THREE.SphereGeometry(location.radius * 0.82, 64, 40),
                new THREE.MeshStandardMaterial({ color: 0x181b23, roughness: 0.96, metalness: 0.04 }),
            );
            moon.name = 'blackglass-moon';
            this.applyWorldSurface(moon.material, 'blackglass');
            group.add(moon);
        }
        if (location.kind==='station' && !group.stationLod) createStationView(group,location,this.worldSeed);
        if (location.kind==='planet' && location.berthClasses) this.registerFreightDepot(group,location);
        this.tagTargetable(group, 'location', id);
        this.locationRoot.add(group);
        this.locationMeshes.set(id, group);
    }
    registerFreightDepot(group,location) {
        // Career traffic needs the physical berths. In a simulator the
        // player may be hundreds of thousands of km from either planet.
        if (!this.arenaFlight) return this.attachFreightDepot(group,location);
        (this.pendingDepots ??= new Set()).add(location.id);
    }
    approachFreightDepots() {
        const eye = this.camera.position;
        for (const id of this.pendingDepots) {
            const location = LOCATIONS[id];
            if (location.systemId !== this.systemId) continue;
            const p = location.position;
            // Prepare well beyond the first visible lights, even from the
            // far side of the largest planetary ring.
            const range = location.radius * 3 + 30000;
            if ((eye.x-p[0])**2 + (eye.y-p[1])**2 + (eye.z-p[2])**2 > range*range) continue;
            this.pendingDepots.delete(id);
            void this.attachFreightDepot(this.locationMeshes.get(id),location);
        }
    }
    stationBuildOptions(location,shouldCancel) {
        // A scheduler.yield() continuation can run immediately, even several
        // dozen times before Chrome paints. Use real frame slots for scenery
        // beyond a gate. Active-system ports keep their usual priority.
        if (this.textureUploads && this.systemId !== location.systemId) return {
            shouldCancel, budgetMs:1.5,
            yieldTask:()=>this.textureUploads.nextFrame(shouldCancel),
        };
        return {shouldCancel};
    }
    async attachFreightDepot(group,location) {
        const {id}=location;
        const models=this.transferModels??=new TransferModels(this.renderer);
        const source=await models.ready;
        const stale=()=>this.disposed || this.locationMeshes.get(id)!==group;
        if(!source || stale())return;
        const depot=createTransferFixtures(location,source,models.time);
        // Build detached in port-relative space. The surface body's own sphere
        // still protects the ground even while a depot is the nearest obstacle.
        const collider=await buildStationColliderAsync(depot,location.position,this.stationBuildOptions(location,stale));
        if(!collider || stale()){this.disposeObject(depot);return;}
        (this.depotColliders??=new Map()).set(id,collider);
        this.tagTargetable(depot,'location',id);
        group.add(depot);
        this.renderRevision=(this.renderRevision??0)+1;
    }
    // Build at most one close port for the selected exit. Keep it detached
    // until the physical crossing so neither picking nor collision can see
    // a port from the wrong system. An unused preview owns no scene roots.
    discardArrivalStation() {
        this.gateStationId=undefined;
        const staged=this.arrivalStation;
        if(!staged)return;
        this.arrivalStation=undefined;
        this.stationModelLoads?.delete(staged.id);
        staged.root.stationLod.surfaceDetail?.dispose();
        this.disposeObject(staged.root);
    }
    prepareGateArrival(gate,plannedId) {
        const exit=LOCATIONS[gate?.destinationLocationId];
        if(!exit || this.disposed)return;
        this.stopDockForecast();
        const system=exit.systemId;
        this.warmGatePortraits(system);
        if(!this.renderer)return;
        prepareCargoAt(this,system,exit.position);
        if(this.stationPrefetchId!==system || this.prefetchedStationArchive?.system!==system)
            this.prefetchStationSystem(system,'high');
        const id=approachStation(system,exit.position) ?? (!limitModelPrefetch() &&
            LOCATIONS[plannedId]?.systemId===system && LOCATIONS[plannedId].kind==='station' ? plannedId : undefined);
        if(this.arrivalStation?.id!==id)this.discardArrivalStation();
        // A return trip can reuse a hidden station root even when it still
        // has only its horizon mesh. Its hull needs the same head start.
        this.gateStationId=id;
        if(id){
            if(!this.locationMeshes.has(id) && !this.arrivalStation){
                const root=new THREE.Group(),site=LOCATIONS[id];
                root.position.fromArray(site.position);
                createStationView(root,site,this.worldSeed);
                this.arrivalStation={id,root};
                if(this.prefetchedStationArchive?.system===system)this.prepareStagedStation(this.prefetchedStationArchive);
            }
            void this.ensureStationModels(system,id);
        }
        // The Keelward return gate opens inside the Mourning Line. Build the
        // real close wrecks on the way in, with the same priority as local drive.
        if(nearGraveyard(system,exit.position) && this.instanceRoots.get('mourning-line'))
            void this.ensureGraveyardModels(exit.position);
        this.prepareGateScenery(system,exit.position);
    }
    retainNeighbour(system) {
        if(system==='helios-verge' || !SYSTEMS[system]?.stellar)return;
        const recent=this.recentSystems??=new Set();
        recent.delete(system);
        recent.add(system);
        if(recent.size>2){
            const oldest=[...recent].find(id=>id!==this.systemId && id!==system);
            recent.delete(oldest);
            this.retireSystemLocations(oldest);
        }
    }
    discardGateScenery() {
        const batch=this.gateScenery;
        if(!batch)return;
        this.gateScenery=undefined;
        if(batch.system!==this.systemId){
            for(const [id,surface] of this.authoredSurfaces??[])
                if(LOCATIONS[id].systemId===batch.system)surface.release();
            batch.environment?.dispose();
        }else if(batch.environment){
            this.scene.environment?.dispose();
            this.scene.environment=batch.environment;
        }
    }
    warmArrivalVolume(system,position,stale,lighting=this.scene) {
        const provider=system==='torchline'?this.thunderhead?.volume:
            system==='sidereal'?this.veil?.userData.volume:undefined;
        if(!provider || provider.ready || provider.bake || !position || !this.volumetrics)return;
        const p=provider.origin;
        // Include the offset from a gate or the end of a drive, but skip a
        // visit to the far side of the system that never shows the volume.
        const radius=(system==='torchline'?32000:35000)+JUMP_POINT_ACTIVATION_RADIUS;
        if((position[0]-p.x)**2+(position[1]-p.y)**2+(position[2]-p.z)**2>radius*radius)return;
        this.volumetrics.warmProvider(provider,this.flightWarmupTarget(),stale,lighting).catch(error=>{
            if(!stale())console.warn('Cloud preparation interrupted',error);
        });
    }
    prepareGateScenery(system,position) {
        if(!this.renderer?.compile || !this.scene || !SYSTEMS[system] || system===this.systemId ||
            this.gateScenery?.system===system)return;
        this.discardGateScenery();
        // The storm and the relay each have one local lamp. Match the
        // destination's light count even when the flash is at zero.
        const lights=new THREE.Scene();
        this.scene.traverseVisible(node=>{if(node.isLight && !node.isPointLight)lights.children.push(node);});
        if(system==='torchline' || system==='sidereal')
            lights.add(new THREE.PointLight(0,0));
        lights.fog=this.scene.fog;
        lights.environment=this.scene.environment;
        const batch=this.gateScenery={system,position,lights};
        if(system==='sidereal')this.updateSiderealNebula(true);
        const stale=()=>this.disposed || this.contextLost || this.gateScenery!==batch;
        // A selected gate gets one hidden neighbour. Keep its roots out of
        // the sky captures and its station out of the active collider map.
        // On an early crossing setSystem can finish any missing roots at once.
        this.buildGateScenery(batch,stale).catch(error=>{
            if(!stale())console.warn('Gate scenery preparation interrupted',error);
        });
    }
    async buildGateScenery(batch,stale) {
        const {system}=batch;
        // On phones, building a gate, uploading a planet map and compiling
        // the next sky can otherwise all land on the same visible frame.
        // Share the existing upload slots, including their pressure backoff.
        const nextFrame=this.textureUploads ? ()=>this.textureUploads.nextFrame(stale) : undefined;
        const step=nextFrame??yieldStartup;
        await step();
        if(stale())return;
        this.retainNeighbour(system);
        if(system==='pale-ring')await runStartupWork(preparePaleBergMeshes(),1.5);
        if(stale())return;
        // Borrow the roots without reparenting them. A batch lets WebKit
        // link these programs together instead of waiting for a separate
        // driver round trip for each rock, beacon and gate.
        const scenery=new THREE.Group(),worlds=new THREE.Group(),pending=[];
        for(const id of SYSTEMS[system].locations){
            const location=LOCATIONS[id];
            // A close port keeps its detached hull and collider. Other ports
            // only need their tiny skyline here. Decode it off the swap tick.
            if(id===this.gateStationId || id==='shardbelt' || id==='mourning-line')continue;
            if(stale())return;
            let root=this.locationMeshes.get(id);
            if(!root){
                this.createLocation(id);
                root=this.locationMeshes.get(id);
                if(!root)continue;
                root.visible=false;
                root.updateMatrix();
                root.matrixAutoUpdate=false;
                skipHiddenWorldMatrices(root);
            }
            const material=this.worldSurfaceMaterials?.get(id);
            if(material && !location.bodyKind)pending.push(this.applyWorldSurface(material,id));
            if(root.stationLod){
                const state=root.stationLod, archive=this.prefetchedStationArchive;
                if(archive?.system===system && archive.ports[id])
                    attachStationLod(state,archive,location,this.worldSeed);
                scenery.children.push(state.horizon);
                if(state.farReady)scenery.children.push(state.far);
            }else if(root.children.length)(material?worlds:scenery).children.push(root);
            await step();
        }
        if(stale())return;
        // Compile against the next reflection map without changing a single
        // light, shadow setting or environment of the live flight.
        const {lights}=batch;
        lights.environment=batch.environment=createSpaceEnvironment(system);
        this.warmArrivalVolume(system,batch.position,stale,lights);
        const port=this.arrivalStation?.root??this.locationMeshes.get(this.gateStationId);
        if(port?.stationLod)scenery.children.unshift(port);
        const warm=async root=>{
            if(stale() || !root.children.length)return;
            const linked=await prepareRenderScene(this.renderer,root,this.camera,this.flightWarmupTarget(),{
                lightingScene:lights,shouldCancel:stale,uploads:this.textureUploads,nextFrame,timeoutMs:SHADER_WARMUP_TIMEOUT_MS,
            });
            if(!linked || stale())return;
            const meshes=[];
            root.traverse(node=>{if(node.isMesh && node.geometry.attributes.position && node.material.visible!==false)meshes.push(node);});
            await this.uploadPreparedMeshes(meshes,{lights:lights.children,fog:lights.fog,environment:lights.environment,
                enabled:false,type:this.renderer.shadowMap.type,cast:false},stale);
        };
        // Planets can be painting their maps while the gates and rocks link.
        const maps=Promise.all([...pending,this.chartedSurfacesReady]).then(()=>{
            if(system==='sidereal' && this.siderealNebula?.material.uniforms.paint.value.image)
                worlds.children.push(this.siderealNebula);
            return warm(worlds);
        });
        await Promise.all([warm(scenery),maps]);
    }
    prefetchStationSystem(id, priority = 'auto') {
        if (!STATION_SYSTEMS.has(id)) return;
        this.stationPrefetchId = id;
        return loadStationSystem(id, priority).then(data => {
            if (this.disposed || this.stationPrefetchId !== id) return;
            for (const port of Object.keys(data.ports)) prepareStationGeometry(data, port, this.worldSeed);
            this.prefetchedStationArchive = data;
            this.prepareStagedStation(data);
        }).catch(() => {}); // Entry retries a failed speculative read.
    }
    prepareStagedStation(data) {
        const staged=this.arrivalStation;
        if(!staged || !data.ports[staged.id] || staged.root.stationLod.farReady)return;
        // The archive also contains face masks. Decode them after building
        // collision, while there is still flight time before the jump.
        const state=staged.root.stationLod, location=LOCATIONS[staged.id];
        attachStationLod(state,data,location,this.worldSeed);
        if(state.full)prepareStationSides(state.full,stationModelId(location),data);
    }
    attachStationSystem(data) {
        for (const id of Object.keys(data.ports)) {
            const state = this.locationMeshes.get(id)?.stationLod;
            if (!state || state.farReady) continue;
            attachStationLod(state, data, LOCATIONS[id], this.worldSeed);
            if (state.full) prepareStationSides(state.full,stationModelId(LOCATIONS[id]),data);
        }
        this.renderRevision = (this.renderRevision ?? 0) + 1;
    }
    ensureStationLods(systemId) {
        if (!STATION_SYSTEMS.has(systemId) || systemId !== this.systemId) return;
        if (this.stationLodSystem === systemId &&
            (this.stationLodLoad || performance.now() < this.stationLodRetryAt)) return this.stationLodLoad;
        this.stationLodSystem = systemId;
        this.stationLodRetryAt = 0;
        // A prepared gate arrival can draw in this very frame. Waiting for
        // another microtask here would briefly fade in a mesh already in RAM.
        if (this.prefetchedStationArchive?.system === systemId) {
            this.attachStationSystem(this.prefetchedStationArchive);
            return this.stationLodLoad = Promise.resolve();
        }
        const request = loadStationSystem(systemId).then(data => {
            if (!this.disposed && this.stationLodLoad === request) this.attachStationSystem(data);
        }).catch(error => {
            if (this.disposed || this.stationLodLoad !== request) return;
            console.warn('Station silhouettes unavailable in ' + systemId, error);
            this.stationLodLoad = undefined;
            this.stationLodRetryAt = performance.now() + 15000;
        });
        this.stationLodLoad = request;
        return request;
    }
    ensureStationModels(systemId = this.systemId, stationId) {
        this.ensureStationLods(systemId);
        this.stationModelLoads ??= new Map();
        this.stationColliders ??= new Map();
        this.stationDockObstacles ??= new Map();
        for (const id of STATION_ASSET_IDS) {
            if ((stationId && stationId !== id) || LOCATIONS[id].systemId !== systemId) continue;
            if (this.stationModelLoads.has(id) || this.stationRetryAt?.get(id) > performance.now()) continue;
            const staged=this.arrivalStation?.id===id?this.arrivalStation:undefined;
            const root = staged?.root??this.locationMeshes.get(id);
            if (!root) continue;
            const stale = () => this.disposed || (this.locationMeshes.get(id)!==root && this.arrivalStation?.root!==root);
            const committed = () => staged || this.gateStationId === id || this.driveStationId === id;
            const loadStationAsset = (url, stationBerth = false) => loadGlb(url, undefined, {omitDetailMaps:this.isIOS,renderer:this.renderer,stationBerth,
                exactPositions:true,transferPriority:committed()?'high':'auto'});
            const location = LOCATIONS[id];
            const hull = loadStationAsset(stationModelPath(location));
            const port = stationModelId(location);
            const loadBerths = () => addStationOccupants(null, port, url => {
                if (stale()) throw Error('Station approach cancelled');
                return loadStationAsset(url, true);
            }, variant => stationOccupantScale(id, variant)).catch(error => {
                if (!stale()) console.warn(`Station ${id} dock occupants unavailable.`, error);
            });
            // Overlap one stream of parked ships with the primary hull only on
            // committed routes. Sequential berth reads keep the link bounded.
            const hasBerths = !location.stationTemplate && STATION_OCCUPANTS[port];
            const earlyBerths = hasBerths && committed() ? loadBerths() : null;
            let attached = false;
            const pending = hull.then(async model => {
                if (stale()) { this.disposeObject(model); return; }
                if (location.stationTemplate) {
                    const finish = stationFinishIndex(id, this.worldSeed);
                    addStationDressing(model, location.faction, finish, finish, location.stationTemplate, systemId);
                }
                if (!location.stationTemplate && location.stationLayout) {
                    paintStation(model, stationFinish(location.faction, stationFinishIndex(id, this.worldSeed), location.stationLayout), systemId);
                }
                if (location.assemblyHull) {
                    try { await loadStationAssemblyShip(model, location, loadStationAsset); }
                    catch (error) { console.warn(`Station ${id} assembly ship unavailable.`, error); }
                    if (stale()) { this.disposeObject(model); return; }
                }
                // Use the exact rendered transform for physical surfaces.
                // Include the fixed assembly ship and exclude traffic and lights.
                placeStation(model,id);
                if (location.berthClasses?.some(type=>type!=='pad')) {
                    const models=this.transferModels??=new TransferModels(this.renderer);
                    const source=await models.ready;
                    if(stale()){this.disposeObject(model);return;}
                    if(source)model.add(createTransferFixtures(location,source,models.time,model));
                }
                const collider = await buildStationColliderAsync(model, location.position, this.stationBuildOptions(location,stale));
                if (!collider) { this.disposeObject(model); return; }
                const archive = root.stationLod?.archive;
                if (archive) prepareStationSides(model,stationModelId(location),archive);
                if (hasBerths) {
                    const berths = await (earlyBerths ?? loadBerths());
                    if (berths) { model.add(berths); attached = true; }
                }
                if (stale()) { this.disposeObject(model); return; }
                finishStation(model, systemId);
                addStationPanes(model);
                // Traffic shares bays with authored parked ships. Save their
                // actual bounds so incoming hulls stop in front of them.
                const dockObstacles=[];
                // Parked clearance uses authored coordinates, independent of yaw.
                model.rotation.y=0;model.position.set(0,0,stationModelOffsetZ(id));
                model.updateMatrixWorld(true);
                model.traverse(node => {
                    if (!node.userData.stationOccupant) return;
                    const box=new THREE.Box3().setFromObject(node);
                    const origin=LOCATIONS[id].position;
                    dockObstacles.push({min:box.min.toArray().map((v,i)=>v+origin[i]),max:box.max.toArray().map((v,i)=>v+origin[i])});
                });
                model.rotation.y=stationYaw(id);
                model.position.fromArray(stationRotatePoint(id,[0,0,stationModelOffsetZ(id)]));
                const activity=addStationActivity(model, stationModelId(location));
                activity.launch=addPortLaunch(model,stationModelId(location),model.scale.x);
                freezeStaticTransforms(model,new Set(activity.lifts.map(entry=>entry.lift)));
                model.name = `station-${id}`;
                model.userData.stationAsset = id;
                const stationMaterials=new Set();
                model.traverse(node => {
                    if (!node.material) return;
                    const materials = Array.isArray(node.material) ? node.material : [node.material];
                    for (const material of materials) {
                        if (stationMaterials.has(material)) continue;
                        stationMaterials.add(material);
                        if(root.stationLod)coverStationDetail(material,root.stationLod);
                        material.fog = false;
                        material.envMapIntensity = 0.3;
                        if (material.map) {
                            material.map.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
                            material.map.needsUpdate = true;
                        }
                    }
                });
                let detail;
                if (this.isIOS || hasBerths) {
                    const surfaces = new StationSurfaceDetail();
                    if (surfaces.collect(model, root.position)) detail = surfaces;
                }
                // Stream decoded textures/programs before replacing the
                // fallback. The pilot never pays their first-use cost in the
                // frame that reveals the new station.
                this.flightWarmupTarget();
                const lights=this.gateScenery?.system===systemId?this.gateScenery.lights:undefined;
                const linked=await prepareRenderScene(this.renderer, model, this.camera, this.stationWarmupTarget, {
                    retryLink:true,
                    lightingScene: lights??this.scene,
                    timeoutMs: SHADER_WARMUP_TIMEOUT_MS, shouldCancel: () => stale() || this.contextLost,
                    fieldShadowLight: !this.stableSun && location.systemId === 'helios-verge' ? this.sunLight : undefined,
                    uploads: this.textureUploads,
                    holdUploads: () => !committed() && this.departurePort !== id && this.activeInstanceId !== id &&
                        this.selectedLocationId !== id && performance.now() < this.departureQuietUntil,
                });
                if (stale()) { detail?.dispose(); this.disposeObject(model); return; }
                if (!linked) {
                    detail?.dispose();
                    this.disposeObject(model);
                    this.stationModelLoads.delete(id);
                    (this.stationRetryAt??=new Map()).set(id,performance.now()+1000);
                    return;
                }
                // Compiling the shaders leaves vertex transfers and VAOs for
                // the first draw. Warm the real buffers while the LOD is up.
                if(this.renderer.render && !this.contextLost){
                    const parts=[];
                    model.traverse(o=>{
                        if(o.isMesh && o.geometry?.attributes.position && o.material?.visible!==false)parts.push(o);
                    });
                    const stop=()=>stale() || this.contextLost;
                    await this.uploadPreparedMeshes(parts,lights?{lights:lights.children,fog:lights.fog,
                        environment:lights.environment,enabled:false,type:this.renderer.shadowMap.type,cast:false}:undefined,stop);
                    if(stale()){detail?.dispose();this.disposeObject(model);return;}
                }
                const lod=root.stationLod;
                if(lod){
                    if (!archive && lod.archive)
                        prepareStationSides(model,stationModelId(location),lod.archive);
                    lod.full=model;
                    lod.surfaceDetail=detail;
                    if(lod.lastDraw!==undefined)lod.lastDraw=performance.now()/1000;
                    model.raycast=()=>model.visible?undefined:false;
                    skipHiddenWorldMatrices(model);
                }
                root.add(model);
                if(staged && this.arrivalStation===staged){
                    staged.collider=collider;
                    staged.obstacles=dockObstacles;
                }else{
                    this.stationColliders.set(id,collider);
                    this.stationDockObstacles.set(id,dockObstacles);
                }
                this.tagTargetable(root, 'location', id);
                this.renderRevision = (this.renderRevision ?? 0) + 1;
            }).catch(error => {
                if (stale()) return;
                console.warn(`Station ${id} model unavailable; retaining fallback.`, error);
                (this.stationRetryAt ??= new Map()).set(id, performance.now() + 15000);
                this.stationModelLoads.delete(id);
            }).finally(() => {
                if (earlyBerths && !attached) earlyBerths.then(group => { if (group) this.disposeObject(group); });
            });
            this.stationModelLoads.set(id, pending);
        }
        return stationId ? this.stationModelLoads.get(stationId) ?? Promise.resolve() : Promise.all(this.stationModelLoads.values());
    }
    createJumpPointVisual(id, location, accent, secondary, rng) {
        const landmark = new THREE.Group();
        landmark.name = `jump-point-landmark-${id}`;
        landmark.quaternion.copy(gateOrientation(location));
        landmark.userData.activationRadius = 1000;
        const radius = location.radius;
        const energizedMaterial = new THREE.MeshBasicMaterial({
            color: accent,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
        });
        const frame = new THREE.Group();
        const distant = distantGate(radius, accent, this.gateProfile ??= createGateProfile());
        landmark.add(frame,distant);
        frame.add(freezeStaticTransforms(createJumpGateStructure(radius, accent)));
        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.535, radius * 0.018, 8, 72), energizedMaterial);
        frame.add(innerRing);

        const portal = createWormhole(location);
        landmark.add(portal);

        // Six moving charge blocks give the aperture a clear sense of direction
        // without filling its traversable centre with another solid object.
        const chargeGeometry = new THREE.BoxGeometry(radius * 0.09, radius * 0.035, radius * 0.045);
        const spinner = new THREE.InstancedMesh(chargeGeometry, energizedMaterial, 6);
        const charge = new THREE.Object3D();
        for (let index = 0; index < spinner.count; index += 1) {
            const angle = index / spinner.count * Math.PI * 2;
            charge.position.set(Math.cos(angle) * radius * 0.54, Math.sin(angle) * radius * 0.54, radius * 0.035);
            charge.rotation.z = angle + Math.PI / 2;
            charge.updateMatrix();
            spinner.setMatrixAt(index, charge.matrix);
        }
        frame.add(spinner);
        const beaconTexture = this.radialTexture('#ffffff', cssHex(accent.getHex()));
        const beacons = [];
        for (let index = 0; index < 4; index += 1) {
            const angle = index / 4 * Math.PI * 2 + Math.PI / 4;
            const beacon = new THREE.Sprite(new THREE.SpriteMaterial({
                map: beaconTexture,
                color: accent,
                transparent: true,
                opacity: 0.7,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                fog: false,
            }));
            beacon.position.set(Math.cos(angle) * radius * 0.91, Math.sin(angle) * radius * 0.91, radius * 0.04);
            beacon.scale.setScalar(radius * 0.18);
            frame.add(beacon);
            beacons.push(beacon);
        }
        this.jumpPointVisuals.push({ id, landmark, frame, distant, spinner, innerRing, portal, beacons, phase: rng() * Math.PI * 2 });
        return landmark;
    }
    createRegionalAsteroidField(group, id, location, accent, secondary) {
        const nodes = this.regionalFields.get(id) ?? [];
        if (!nodes.length)
            return;
        const style = {
            [CRUCIBLE]: { color: 0x685149, ore: 0xfe7a28, metalness: .23, dust: 0xd89562 },
            'keelworks:outer-ice-belt': { color: KEELWORKS_ICE_TINT, ore: 0x75dafa, metalness: .025, dust: 0x82d0ff },
            'kestrel-gap:kestrel-belt': { color: 0x90725e, ore: 0xc36a31, metalness: .08, dust: 0xd5a878 },
            'foundry-lanes': { color: 0x33394d, ore: 0xff9023, metalness: 0.2, dust: 0xb88a57 },
            'redwake-belt': { color: 0x502f3c, ore: 0xe65a20, metalness: 0.05, dust: 0x8a3c36 },
            'thunderhead-deck': {},
            'pale-rings': {},
        }[id] ?? (location.bodyKind && {
            color: id.includes('outer-ice-') ? 0x93a7b2 : secondary.clone().lerp(accent, .24).getHex(),
            metalness: location.bodyKind==='debris-disk' ? .28 : .06, dust: accent.getHex(),
        });
        if (!style)
            return;
        const quarry = createQuarryScenery(location, nodes, sunPositionForSystem(location.systemId));
        let material;
        if(id==='thunderhead-deck'){
            this.thunderhead=createThunderhead(group,this.touchDevice,sunPositionForSystem(location.systemId));
            // Keep the indexed core meshes available for picking. Cloud stamps
            // supply their visible envelope from every approach.
            material=new THREE.MeshBasicMaterial({visible:false});
        } else if(id==='pale-rings') {
            material=paleBergMaterial(sunPositionForSystem(location.systemId),LOCATIONS[location.parentId].position);
        } else if (quarry) {
            material = quarry.material;
        } else {
            material = createRockMaterial({metalness: style.metalness, fog: false, ore: style.ore});
        }
        const bases = id==='pale-rings' ? getPaleBergMeshes() : getAsteroidBaseMeshes();
        const geometries = bases.map(entry=>entry.geometry);
        const byShape = new Map();
        nodes.forEach((node) => {
            const shape = (node.shape ?? 0) + (node.moving ? geometries.length : 0);
            const entries = byShape.get(shape) ?? [];
            entries.push(node);
            byShape.set(shape, entries);
        });
        const tint = new THREE.Color();
        byShape.forEach((entries, shape) => {
            const mesh = new THREE.InstancedMesh(geometries[shape % geometries.length], material, entries.length);
            mesh.name = `${id}-terrain-${shape}`;
            if (entries.some(node => node.resource)) mesh.userData.deposits = entries;
            entries.forEach((node, index) => {
                this.tmpPosition.set(
                    node.position[0] - location.position[0],
                    node.position[1] - location.position[1],
                    node.position[2] - location.position[2],
                );
                this.tmpEuler.set(...node.rotation);
                this.tmpQuaternion.setFromEuler(this.tmpEuler);
                this.tmpScale.set(node.radius * node.scale[0], node.radius * node.scale[1], node.radius * node.scale[2]);
                mesh.setMatrixAt(index, this.tmpMatrix.compose(this.tmpPosition, this.tmpQuaternion, this.tmpScale));
                if(style.color !== undefined && !quarry) {
                    tint.setHex(style.color).offsetHSL((index % 5 - 2) * 0.006, 0, (index % 7 - 3) * 0.018 + (node.landmark ? 0.045 : 0));
                    if (node.resource) tint.setHex(node.richGold ? 0xffc460 : 0xe7d2a7);
                    mesh.setColorAt(index, tint);
                }
            });
            mesh.instanceMatrix.needsUpdate = true;
            if (entries[0].moving) {
                this.paleDrifters={mesh,entries,location};
                mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            }
            mesh.computeBoundingSphere();
            if (entries[0].moving) mesh.boundingSphere.radius+=240;
            if (mesh.instanceColor)
                mesh.instanceColor.needsUpdate = true;
            group.add(mesh);
            this.regionalAsteroidMeshes.push({ id, mesh, entries });
        });

        if (quarry) {
            group.add(...quarry.details);
            return;
        }
        // Fine dust makes each field read as one environment at long range;
        // the solid deformed rocks remain the only collidable geometry.
        if (location.ringOuterRadius || id==='thunderhead-deck') return; // Local dust is drawn by the environment.
        const dustCount = 130;
        const dustPositions = new Float32Array(dustCount * 3);
        const rng = seededRandom(`regional-dust:${id}`);
        for (let index = 0; index < dustCount; index += 1) {
            const angle = rng() * Math.PI * 2;
            const radial = location.radius * (0.18 + Math.sqrt(rng()) * 0.8);
            dustPositions[index * 3] = Math.cos(angle) * radial;
            dustPositions[index * 3 + 1] = (rng() - 0.5) * location.radius * 0.36;
            dustPositions[index * 3 + 2] = Math.sin(angle) * radial;
        }
        const dustGeometry = new THREE.BufferGeometry();
        dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
        const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
            color: style.dust,
            size: 6,
            transparent: true,
            opacity: id === 'redwake-belt' ? 0.24 : 0.3,
            depthWrite: false,
            fog: false,
        }));
        dust.name = `${id}-dust`;
        group.add(dust);
    }
    // A BackSide atmosphere shell with a near-field dome fade. When the camera
    // is inside the shell, the shell surface right around it glows (the sky
    // dome); that dome would cut off abruptly the instant the camera crossed
    // the boundary. Fragments close to the camera are faded out as the camera
    // approaches the boundary, so entering and leaving the atmosphere read as
    // a gradient; the far-side limb glow (the atmosphere seen around the
    // planet from a distance) is untouched.
    createAtmosphereMaterial(atmosphere, shellRadius, intensity, scatterBoost, sunMod, center, bodyRadius) {
        const material = createFlightEffectMaterial({
            uniforms: {
                uColor: { value: new THREE.Color(atmosphere) },
                uSunDirection: { value: this.sunDirection.clone().normalize() },
                uShellRadius: { value: shellRadius },
                uInvLimbDepth: { value: 1 / (1 - (bodyRadius/shellRadius)**2) },
                uCamDist: { value: 0 },
                uIntensity: { value: intensity },
                uScatterBoost: { value: scatterBoost },
                uSunMod: { value: sunMod },
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                varying vec3 vLocalNormal;
                void main() {
                    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                    vWorldPosition = worldPosition.xyz;
                    vLocalNormal = normalize(normal);
                    gl_Position = projectionMatrix * viewMatrix * worldPosition;
                }`,
            fragmentShader: `
                uniform vec3 uColor;
                uniform vec3 uSunDirection;
                uniform float uShellRadius;
                uniform float uInvLimbDepth;
                uniform float uCamDist;
                uniform float uIntensity;
                uniform float uScatterBoost;
                uniform float uSunMod;
                varying vec3 vWorldPosition;
                varying vec3 vLocalNormal;
                void main() {
                    vec3 view = normalize(cameraPosition - vWorldPosition);
                    float facing = clamp(dot(vLocalNormal, view), -1.0, 1.0);
                    float limb = pow(clamp(1.0 - abs(facing), 0.0, 1.0), 2.7);
                    float scatter = exp(-max(0.0, abs(facing) * 2.6) * 2.8);
                    float altitude = dot(normalize(vLocalNormal), uSunDirection);
                    float sunFacing = smoothstep(-.32, .76, altitude);
                    float dawn = (1. - smoothstep(.0, .32, abs(altitude))) * uSunMod;
                    float sunFactor = mix(1.0, mix(0.12, 1.0, sunFacing), uSunMod);
                    // On a back-facing shell, the tangent ray grazes the
                    // outside of the atmosphere. Brightness peaks inward.
                    float thickness = min(1., facing * facing * uInvLimbDepth);
                    float alpha = (limb * 0.82 + scatter * uScatterBoost) * sunFactor * uIntensity;
                    alpha *= thickness * thickness * 2.45;
                    vec3 color = mix(uColor, uColor * (0.34 + sunFacing * 0.9) + vec3(0.035, 0.055, 0.085) * scatter, uSunMod);
                    color += vec3(.90,.32,.085) * dawn;
                    alpha *= 1. + dawn * .9;
                    float shell = uCamDist / uShellRadius;
                    float fade = 1.0 - smoothstep(0.84, 0.995, shell);
                    float camFrag = length(cameraPosition - vWorldPosition) / uShellRadius;
                    float domeMask = mix(fade, 1.0, smoothstep(0.30, 0.55, camFrag));
                    gl_FragColor = vec4(color * alpha * 2.1 * domeMask, alpha * domeMask);
                }`,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            toneMapped: false,
        });
        this.atmosphereShells.push({ material, center: new THREE.Vector3(...center), shellRadius });
        return material;
    }
    applyWorldSurface(material, id) {
        this.worldSurfaceMaterials ??= new Map();
        this.worldSurfaceMaterials.set(id, material);
        this.authoredSurfaces ??= new Map();
        let surface = this.authoredSurfaces.get(id);
        if (!surface) {
            lightWorld(material,id,sunPositionForSystem(LOCATIONS[id].systemId),this);
            surface = new WorldSurface(material, id, this);
            this.authoredSurfaces.set(id, surface);
        }
        const system=LOCATIONS[id].systemId;
        if ((system!==this.systemId && system!==this.gateScenery?.system) || surface.pending) return surface.pending;
        const pending = surface.activate();
        (this.worldTextureLoads ??= []).push(pending);
        pending.finally(() => {
            const index = this.worldTextureLoads.indexOf(pending);
            if (index >= 0) this.worldTextureLoads.splice(index, 1);
        });
        return pending;
    }
    createPlanet(id, color, dark, atmosphere, ringed) {
        const location = LOCATIONS[id];
        const group = new THREE.Group();
        group.position.set(...location.position);
        group.name = `planet-${id}`;
        // A planet that is tens of radii away occupies only a few dozen pixels,
        // yet the old path still submitted the same 75k-triangle surface and
        // atmosphere used during landing. Three geometric LODs preserve the
        // exact close-up mesh while shedding invisible vertex work at travel
        // distances. Materials and textures stay identical across all levels.
        const sphereLod = (name, radiiAndSegments, material) => {
            const lod = new THREE.LOD();
            lod.name = name;
            for (const [distance, radius, widthSegments, heightSegments] of radiiAndSegments) {
                const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, widthSegments, heightSegments), material);
                mesh.name = `${name}-${widthSegments}x${heightSegments}`;
                lod.addLevel(mesh, distance, 0.12);
            }
            return lod;
        };
        const lodDistances = [0, location.radius * 6, location.radius * 20];
        const ground = preparedGround(id);
        const surfaceTexture = ground?.map ?? this.createPixelPanelTexture(`${id}-surface`, color, atmosphere, 'planet', 1024, id === 'azure');
        if (!ground) {
            surfaceTexture.repeat.set(1, 1);
            surfaceTexture.magFilter = THREE.LinearFilter;
            surfaceTexture.minFilter = THREE.LinearMipmapLinearFilter;
            surfaceTexture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        }
        // Bump from a DOWNSAMPLED, blurred copy of the surface: the full-res
        // height field's screen-space derivatives explode at orbital distance
        // (bump mapping has no mip-aware falloff) and per-texel spikes alias
        // into black speckle on the lit disc. Blur keeps continent-scale
        // relief while killing the spikes.
        let bumpMap = ground?.bumpMap ?? surfaceTexture;
        if (!ground && id === 'azure') {
            const bumpCanvas = document.createElement('canvas');
            bumpCanvas.width = 128;
            bumpCanvas.height = 128;
            const bumpContext = bumpCanvas.getContext('2d');
            bumpContext.drawImage(surfaceTexture.image, 0, 0, 128, 128);
            blurCanvas(bumpContext, 4);
            bumpMap = new THREE.CanvasTexture(bumpCanvas);
            bumpMap.wrapS = THREE.RepeatWrapping;
            bumpMap.wrapT = THREE.RepeatWrapping;
        }
        const surfaceMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: surfaceTexture,
            // Water reads smoother and slightly specular; land-heavy worlds
            // stay rough and dusty.
            roughness: ground ? 239 / 255 : id === 'azure' ? 0.5 : 0.94,
            metalness: ground ? 0 : id === 'azure' ? 0.14 : 0.02,
            emissive: ground ? 0 : dark,
            emissiveIntensity: ground ? 0 : id === 'azure' ? 0.12 : 0.32,
            bumpMap,
            bumpScale: ground ? 1 : id === 'azure' ? 2.2 : 18,
            flatShading: false,
            fog: false,
        });
        const surface = sphereLod('surface', [
            [lodDistances[0], location.radius, 192, 128],
            [lodDistances[1], location.radius, 96, 64],
            [lodDistances[2], location.radius, 48, 32],
        ], surfaceMaterial);
        group.add(surface);
        this.applyWorldSurface(surfaceMaterial, id);
        // Cloud decks scrapped (0.7.7b): Azure's two layers rendered at 0.11/0.13
        // opacity — invisible at play distances — and the dry worlds' 0.40 deck
        // washed the disc for two extra transparent sphere passes + per-frame
        // rotation updates on weak phones. The atmosphere halo/haze shells below
        // carry the limb depth cue instead.
        // A high, thin haze layer separates the opaque weather deck from the
        // atmosphere shell. It gives the planet an extra depth cue when the
        // camera is close to the limb without adding another raycast target.
        // The halo and haze share one shell shader (with the near-field dome
        // fade) so neither can pop off when the camera crosses its boundary.
        // Halo intensity 1.0 painted a hard soap-bubble edge around the whole
        // disc; 0.62 with a near-zero scatter boost keeps the limb glow and the
        // near-field dome fade but lets the lit surface read through it.
        // Atmosphere shells hug the surface: the limb glow and haze band read
        // as a thin atmosphere (a few percent of the radius), not a separate
        // bubble floating kilometres off the disc.
        const haloMaterial = this.createAtmosphereMaterial(atmosphere, location.radius * 1.06, 0.45, 0.05, 1.0, location.position, location.radius);
        const hazeMaterial = this.createAtmosphereMaterial(atmosphere, location.radius * 1.02, id === 'azure' ? 0.047 : 0.076, 0.0, 0.0, location.position, location.radius);
        const haze = sphereLod('haze', [
            [lodDistances[0], location.radius * 1.02, 112, 68],
            [lodDistances[1], location.radius * 1.02, 64, 40],
            [lodDistances[2], location.radius * 1.02, 32, 20],
        ], hazeMaterial);
        group.add(haze);
        const halo = sphereLod('halo', [
            [lodDistances[0], location.radius * 1.06, 96, 56],
            [lodDistances[1], location.radius * 1.06, 56, 32],
            [lodDistances[2], location.radius * 1.06, 28, 16],
        ], haloMaterial);
        group.add(halo);
        if (ringed) {
            // Gauntlet ring overhaul: one shader-driven ring instead of three
            // flat unlit discs. The sibling-built region texture (C/B/Cassini/
            // Encke bands) is sampled RADIALLY — RingGeometry's planar UVs used
            // to smear it into straight stripes — and the shader adds a soft
            // planet shadow across the anti-sun side plus sun-side brightening.
            const ring = new THREE.Mesh(new THREE.RingGeometry(location.radius * 1.3, location.radius * 2.74, 256, 1));
            ring.rotation.x = Math.PI / 2.6;
            ring.rotation.z = 0.38;
            // The shader needs the ring plane's TRUE normal. RingGeometry lies
            // in XY (normal +Z); deriving it from the mesh's own quaternion
            // keeps shader and geometry in lockstep — deriving it from the
            // Euler applied to (0,1,0) put the plane ~60° off, which made the
            // radial fade eat whole arcs of the ring.
            ring.material = this.createRingMaterial(location, new THREE.Vector3(0, 0, 1).applyQuaternion(ring.quaternion));
            group.add(ring);
            castRingShadow(surfaceMaterial, ring);
            this.azureRingSurface = ring;
            this.ringVolume = createRingVolume(ring, location.radius);
            this.ringVolumeEnabled = true;
            this.ringParticles = createRingParticles(ring.material.uniforms.uRingMap.value);
            // Render-only: the ring must not swallow taps from behind the planet.
            ring.raycast = ignoreRaycast;
        }
        // Atmospheric shells are huge transparent spheres that surround the launch
        // point (the halo/outer-halo BackSide spheres even enclose the camera right
        // after departure). If they stay raycastable they win every tap, so the
        // player could never select another target after leaving a planet. Only the
        // solid surface may be picked; the shells are render-only.
        halo.traverse((object) => { object.raycast = ignoreRaycast; });
        haze.traverse((object) => { object.raycast = ignoreRaycast; });
        if(location.berthClasses)this.registerFreightDepot(group,location);
        this.tagTargetable(surface, 'location', id);
        this.locationRoot.add(group);
        this.locationMeshes.set(id, group);
    }
    createRingMaterial(location, ringNormal) {
        // One draw call, no lights: radial band profile from the region texture,
        // a soft planet shadow across the anti-sun side of the plane, and
        // sun-facing brightening. All per-fragment math, zero textures updated.
        // `ringNormal` is the mesh's true plane normal (from its quaternion).
        return createFlightEffectMaterial({
            uniforms: {
                uRingMap: { value: this.createRingTexture() },
                uSunDirection: { value: this.sunDirection.clone().normalize() },
                uPlanetCenter: { value: new THREE.Vector3(...location.position) },
                uPlanetRadius: { value: location.radius },
                uInnerRadius: { value: location.radius * 1.3 },
                uOuterRadius: { value: location.radius * 2.74 },
                uRingNormal: { value: ringNormal },
                uPlaneWeight: { value: 1 },
                uTint: { value: new THREE.Color(0xcfe2ee) },
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                void main() {
                    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                    vWorldPosition = worldPosition.xyz;
                    gl_Position = projectionMatrix * viewMatrix * worldPosition;
                }`,
            fragmentShader: `
                uniform sampler2D uRingMap;
                uniform vec3 uSunDirection;
                uniform vec3 uPlanetCenter;
                uniform vec3 uRingNormal;
                uniform float uPlanetRadius;
                uniform float uPlaneWeight;
                uniform float uInnerRadius;
                uniform float uOuterRadius;
                uniform vec3 uTint;
                varying vec3 vWorldPosition;
                void main() {
                    vec3 toFrag = vWorldPosition - uPlanetCenter;
                    vec3 radial = toFrag - uRingNormal * dot(toFrag, uRingNormal);
                    float r = length(radial);
                    float t = clamp((r - uInnerRadius) / (uOuterRadius - uInnerRadius), 0.0, 1.0);
                    vec4 band = texture2D(uRingMap, vec2(t, 0.5));
                    float alpha = band.a;
                    alpha *= smoothstep(0.0, 0.035, t) * (1.0 - smoothstep(0.955, 1.0, t));
                    if (alpha < 0.004)
                        discard;
                    // Analytic planet occlusion: the depth buffer cannot separate
                    // the ring plane from the surface at orbital range (near
                    // 0.08 / far 2e6 leaves kilometre-scale precision out there,
                    // so the far half of the ring passed the depth test and drew
                    // straight across the disc). Ray-test the camera→fragment
                    // segment against the planet sphere instead — exact at any
                    // distance, with a soft fade at the grazing limb so the cut
                    // doesn't alias. cameraPosition is a built-in uniform.
                    // Impact-parameter form via the CROSS product: the ray
                    // LINE's distance from the center is |oc × d| computed
                    // directly, so its precision at |camera-center| ~ 1e5 keeps
                    // ~7 digits where the naive b²−c discriminant (or even
                    // |oc|² − (oc·d)²) cancels catastrophically for grazing
                    // rays. oc points from the planet TO the camera, so for a
                    // ray aimed at the planet camAlong = oc·d is NEGATIVE and
                    // tHit = −camAlong − sqrt(r² − impact²) is the near-surface
                    // hit distance along the ray.
                    vec3 rayDir = vWorldPosition - cameraPosition;
                    float rayLen = length(rayDir);
                    rayDir /= rayLen;
                    vec3 oc = cameraPosition - uPlanetCenter;
                    float camAlong = dot(oc, rayDir);
                    vec3 impactVec = cross(oc, rayDir);
                    float impact2 = dot(impactVec, impactVec);
                    float r2 = uPlanetRadius * uPlanetRadius;
                    if (impact2 < r2) {
                        float tHit = -camAlong - sqrt(r2 - impact2);
                        if (tHit > 0.0 && tHit < rayLen) {
                            // The surface stands between the camera and this
                            // fragment: fade the alpha out across a
                            // view-distance-scaled band so the limb crossing
                            // stays smooth. (1 − smoothstep: fragments beyond
                            // the hit, rayLen − tHit > 0, must be HIDDEN.)
                            float fade = max(uPlanetRadius * 0.02, rayLen * 0.0015);
                            alpha *= 1.0 - smoothstep(-fade, fade, rayLen - tHit);
                            if (alpha < 0.004)
                                discard;
                        }
                    }
                    // Planet shadow: on the anti-sun side of the center, inside
                    // the shadow cylinder, the rings drop to 18% light.
                    vec3 sunDir = normalize(uSunDirection);
                    float along = dot(toFrag, sunDir);
                    float perp = length(toFrag - sunDir * along);
                    float shadow = mix(0.18, 1.0, smoothstep(uPlanetRadius * 0.92, uPlanetRadius * 1.14, perp));
                    shadow = mix(shadow, 1.0, smoothstep(-uPlanetRadius * 0.4, uPlanetRadius * 1.6, along));
                    float face = abs(dot(uRingNormal, sunDir));
                    float bright = 0.62 + 0.38 * face;
                    vec3 color = uTint * (0.72 + 0.5 * band.r) * bright * shadow;
                    gl_FragColor = vec4(color, 1.0-pow(1.0-alpha*0.66,uPlaneWeight));
                }`,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            // At travel distances the foreground ring and planet can round to
            // the same depth, leaving jagged holes in the ring. The shader
            // above already hides the rear ring analytically; bias the depth
            // test by a few units so rounding cannot reject the front ring.
            // Keep depth testing enabled so nearby ships still occlude it.
            polygonOffset: true,
            polygonOffsetFactor: 0,
            polygonOffsetUnits: -4,
            fog: false,
            toneMapped: false,
        });
    }
    createRingTexture() {
        const texture = new THREE.CanvasTexture(prepareAzureRingImage());
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.magFilter = THREE.LinearFilter;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.generateMipmaps = true;
        return texture;
    }
    createAsteroids() {
        this.asteroidTerrain = createAsteroidTerrain(true);
        this.instanceRoots.get('shardbelt')?.add(this.asteroidTerrain);
        // Several distinct distorted base rocks so the belt reads as varied terrain
        // rather than one rescaled boulder repeated hundreds of times.
        // The deformed-icosahedron base meshes are shared with the sim's hard
        // collision (worldData.getAsteroidBaseMeshes) so a bump lands exactly on
        // the rendered surface.
        const geometries = getAsteroidBaseMeshes().map((mesh) => mesh.geometry);
        const materialByKind = createAsteroidFragmentMaterials();
        for (const material of Object.values(materialByKind)) {
            this.pixelTextures.add(material.map);
        }
        const kindPalettes = ASTEROID_FINISH_PALETTES;
        const kindFor = (id) => {
            if (id.startsWith('rock-crown-')) return 'dark';
            if (id.startsWith('asteroid-monolith-')) return 'dark';
            // Hash the id so each drift and static cluster gets a stable kind
            // but the belt still reads as a mix of iron and ice.
            let hash = 2166136261;
            for (let i = 0; i < id.length; i += 1) {
                hash ^= id.charCodeAt(i);
                hash = (hash * 16777619) >>> 0;
            }
            return (hash & 0xff) < 160 ? 'iron' : 'ice';
        };
        const groups = new Map();
        this.asteroids.forEach((node, index) => {
            const shape = node.shape ?? 0;
            const kind = node.finish ?? kindFor(node.id);
            const key = `${shape}:${kind}`;
            const list = groups.get(key) ?? [];
            list.push({ node, index, kind });
            groups.set(key, list);
        });
        this.asteroidMeshes = [];
        groups.forEach((entries, key) => {
            // Keep dynamic matrix writes contiguous without adding draw calls.
            entries.sort((a, b) => Number(Boolean(a.node.moving)) - Number(Boolean(b.node.moving)));
            const [shapeStr, kind] = key.split(':');
            const shape = Number(shapeStr);
            const material = materialByKind[kind];
            const mesh = new THREE.InstancedMesh(instanceGeometryView(geometries[shape % geometries.length]), material, entries.length);
            mesh.matrixAutoUpdate = false; // Instance transforms carry the motion.
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            mesh.frustumCulled = false;
            mesh.name = `shardbelt-asteroids-${kind}`;
            mesh.castShadow=true;mesh.receiveShadow=true;
            mesh.userData.targetKind = 'asteroid';
            mesh.userData.asteroidKind = kind;
            mesh.userData.nodeIndices = entries.map((entry) => entry.index);
            this.instanceRoots.get('shardbelt')?.add(mesh);
            mesh.geometry.computeBoundingSphere();
            const bounds = mesh.geometry.boundingSphere;
            this.asteroidMeshes.push({ mesh, entries, kind, renderedEntries: [],
                originRadius: bounds.radius + bounds.center.length() });
        });
        // Stash the palette cache for updateAsteroidInstances so the per-instance
        // tint logic stays in one place.
        this._asteroidPalettes = kindPalettes;
        this.updateAsteroidInstances();
        return this.asteroidMeshes[0]?.mesh;
    }
    updateAsteroidInstances(frustum, includeCasters = false) {
        const color = this._asteroidColor ?? (this._asteroidColor = new THREE.Color());
        const palettes = this._asteroidPalettes;
        for (const batch of this.asteroidMeshes) {
            const { mesh, entries, kind } = batch;
            const palette = palettes[kind] ?? palettes.iron;
            let count = 0, tail = entries.length;
            let matrixStart = Infinity, matrixEnd = 0;
            // A seam keeps its ochre face when culling moves it between
            // slots. A scan or a selection never causes a colour upload.
            let colorStart=Infinity, colorEnd=0;
            if (batch.renderTint !== palette.base) {
                color.setHex(palette.base);
                for (let i = 0; i < entries.length; i++) mesh.setColorAt(i, color);
                markAttributeSpan(mesh.instanceColor, 0, entries.length * 3);
                batch.renderTint = palette.base;
            }
            for (let i=0;i<entries.length;i++) {
                const entry=entries[i],node=entry.node;
                let visible=true;
                if (frustum) {
                    const radius = entry.cullRadius ??= batch.originRadius * node.radius * Math.max(
                        Math.abs(node.scale[0]), Math.abs(node.scale[1]), Math.abs(node.scale[2])) + 1;
                    visible = asteroidInView(frustum.planes, node.position, radius);
                    if (!visible && !includeCasters) continue;
                }
                // Keep the eye's instances at the front even on shadow frames.
                // The sun sees the whole batch. Its extra casters no longer
                // displace every visible slot twice per shadow refresh.
                const slot=visible?count++:--tail;
                const reassigned = batch.renderedEntries[slot] !== entry;
                if (reassigned || node.moving) {
                    this.tmpEuler.fromArray(node.rotation);
                    this.tmpPosition.fromArray(node.position);
                    this.tmpQuaternion.setFromEuler(this.tmpEuler);
                    this.tmpScale.set(node.radius * node.scale[0], node.radius * node.scale[1], node.radius * node.scale[2]);
                    this.tmpMatrix.compose(this.tmpPosition, this.tmpQuaternion, this.tmpScale);
                    mesh.setMatrixAt(slot, this.tmpMatrix);
                    matrixStart = Math.min(matrixStart, slot * 16);
                    matrixEnd = Math.max(matrixEnd, (slot + 1) * 16);
                }
                if (reassigned && (!!node.richGold !== !!batch.renderedEntries[slot]?.node.richGold)) {
                    mesh.setColorAt(slot, color.setHex(node.richGold ? 0xffb543 : palette.base));
                    colorStart=Math.min(colorStart,slot*3);
                    colorEnd=Math.max(colorEnd,slot*3+3);
                }
                batch.renderedEntries[slot] = entry;
                mesh.userData.nodeIndices[slot] = entry.index;
            }
            markAttributeSpan(mesh.instanceColor,colorStart,colorEnd);
            mesh.userData.asteroidViewCount = includeCasters ? count : undefined;
            if (includeCasters) count = entries.length;
            if (matrixEnd > matrixStart || mesh.count !== count)
                mesh.boundingSphere = null; // raycasting must use current instances
            mesh.count = count;
            mesh.visible = count > 0;
            markAttributeSpan(mesh.instanceMatrix, matrixStart, matrixEnd);
        }
    }
    createGraveyard() {
        const metalMap = this.createPixelPanelTexture('graveyard-metal', 0x4a565a, 0x93b2ad, 'metal');
        metalMap.repeat.set(3.5, 2.2);
        const rustMap = this.createPixelPanelTexture('graveyard-rust', 0x414b53, 0x9caeb4, 'metal');
        rustMap.repeat.set(4.2, 2.6);
        // Route frames are painted structural salvage, not emissive markers.
        // A shared map keeps the extra visual vocabulary cheap on mobile.
        const routeMap = this.createPixelPanelTexture('graveyard-route-paint', 0x625b50, 0xd1b06b, 'route');
        routeMap.repeat.set(5.2, 1.5);
        const distantMap = this.createPixelPanelTexture('graveyard-distant-metal', 0x333c4a, 0x697681, 'metal');
        distantMap.repeat.set(2.8, 1.8);
        const grouped = new Map();
        for (const piece of this.graveyard) {
            if (piece.render === false)
                continue;
            const finish = piece.finish ?? (piece.kind === 'panel' || piece.id.includes('carrier') ? 'rust' : 'metal');
            const key = `${piece.kind}:${finish}`;
            const list = grouped.get(key) ?? [];
            list.push(piece);
            grouped.set(key, list);
        }
        const root = this.instanceRoots.get('mourning-line');
        this.graveyardSheet = {value:null};
        grouped.forEach((pieces, key) => {
            // Sort the batch copy, never the simulation world array.
            pieces.sort((a, b) => Number(Boolean(a.moving)) - Number(Boolean(b.moving)));
            const [kindRaw, finish] = key.split(':');
            const kind = kindRaw;
            const finishStyle = (() => {
                switch (finish) {
                    case 'machinery':
                        return {roughness:.86,metalness:.34};
                    case 'structure':
                        return {roughness:.88,metalness:.32};
                    case 'rust':
                        return { color: 0xb7b9b4, map: rustMap, roughness: 0.92, metalness: 0.48 };
                    case 'route-gold':
                        return { color: 0xf0bd68, map: routeMap, roughness: 0.82, metalness: 0.5 };
                    case 'route-ice':
                        return { color: 0xaed6d8, map: routeMap, roughness: 0.8, metalness: 0.58 };
                    case 'route-copper':
                        return { color: 0xe19a66, map: routeMap, roughness: 0.84, metalness: 0.46 };
                    case 'route-teal':
                        return { color: 0x86c6bb, map: routeMap, roughness: 0.8, metalness: 0.54 };
                    case 'route-ash':
                        return { color: 0xb6afb1, map: routeMap, roughness: 0.9, metalness: 0.42 };
                    case 'distant':
                        return { color: 0x727785, map: distantMap, roughness: 0.96, metalness: 0.3 };
                    default:
                        return { color: 0xaeb6ba, map: metalMap, roughness: 0.76, metalness: 0.74 };
                }
            })();
            const material = new THREE.MeshStandardMaterial({
                ...finishStyle,
                flatShading: true,
                // Every graveyard piece can be viewed from behind while the
                // player flies through the cloud. This matters for thin slabs,
                // open-ended engines, and the other low-poly wreck shapes: a
                // reverse face must keep its texture instead of disappearing.
                side: THREE.DoubleSide,
            });
            if (finish === 'machinery' || finish === 'structure')
                finishGraveyardMachinery(material, this.graveyardSheet, kind === 'machinery');
            const mesh = new THREE.InstancedMesh(instanceGeometryView(getGraveyardGeometry(kind)), material, pieces.length);
            mesh.matrixAutoUpdate = false; // Instance transforms carry the motion.
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            mesh.frustumCulled = false;
            mesh.name = `graveyard-${key}`;
            root?.add(mesh);
            mesh.geometry.computeBoundingSphere();
            // A sphere about the instance origin remains conservative under
            // any rotation, even for geometry whose own bounds are off-center.
            const bounds = mesh.geometry.boundingSphere;
            this.graveyardBatches.push({ mesh, pieces, renderedPieces: [],
                originRadius: bounds.radius + bounds.center.length() });
        });
        this.updateGraveyardInstances();
    }
    warmQuarrySystem(systemId) {
        const id = SYSTEMS[systemId]?.locations.find(isQuarry);
        if (!id || this.locationMeshes.has(id)) return;
        const nodes = this.regionalFields.get(id);
        if (nodes?.length) return warmQuarryScenery(LOCATIONS[id], nodes, sunPositionForSystem(systemId));
    }
    warmGatePortraits(systemId) {
        if(this.gatePortraits?.systemId===systemId)return;
        this.gatePortraits=undefined;
        if(!this.locationMeshes || !SYSTEMS[systemId])return;
        // Only the selected destination, at most two 512² maps. Retargeting
        // cancels on the next batch of rows. Resident planets need no work.
        const surfaces=new Map();
        for(const id of SYSTEMS[systemId].locations){
            if(!this.locationMeshes.has(id) && hasPortrait(LOCATIONS[id]))
                surfaces.set(id,new ChartedSurface(LOCATIONS[id]));
        }
        if(!surfaces.size)return;
        const batch=this.gatePortraits={systemId,surfaces};
        const stale=()=>this.disposed || this.gatePortraits!==batch;
        this.chartedSurfacesReady=(this.chartedSurfacesReady??Promise.resolve()).then(async ()=>{
            for(const surface of surfaces.values()) {
                if(stale())return;
                await runStartupWork(surface.prepare(stale),1.5);
            }
        });
    }
    primeChartCourse(nav) {
        // The player explicitly plotted a route. Use the time spent turning
        // to fetch one main hull. Automatic locks and target cycling skip it.
        if (!nav || this.disposed || modelLoaderBusy()) return;
        const arrival = LOCATIONS[nav.destinationLocationId] ?? nav;
        const id = approachStation(arrival.systemId,arrival.position);
        if (arrival.kind !== 'station' && !(id && nav.destinationLocationId) && nearGraveyard(arrival.systemId,arrival.position) &&
            !this.graveyardModelLoading && MOURNING_LANDMARK) {
            return primeModelBytes(fieldModelURL(MOURNING_LANDMARK.file),true);
        }
        if (id && !this.stationModelLoads?.has(id))
            return primeModelBytes(stationModelPath(LOCATIONS[id]),true);
    }
    prepareDestination(position, gate, plannedId, facing) {
        this.stopDockForecast();
        this.queuedStationGate = gate;
        this.warmGatePortraits(gate?.destinationSystemId);
        if (gate?.destinationSystemId === 'helios-verge' && !this.locationMeshes.has('azure')) {
            prepareAzureRingImage();
            void preparePlanetSurfaceTextures();
        }
        if (gate) void this.warmQuarrySystem(gate.destinationSystemId);
        if (gate && this.gateSkies) this.gateSkies.queue(gate);
        if(!position || !this.renderer)return;
        if(this.systemId==='torchline' || this.systemId==='sidereal'){
            const system=this.systemId;
            this.warmArrivalVolume(system,position,()=>this.disposed || this.contextLost || this.systemId!==system);
        }
        if(gate && !globalThis.navigator?.connection?.saveData)this.prepareGateArrival(gate,plannedId);
        else {
            this.discardArrivalStation();
            this.discardGateScenery();
        }
        prepareCargoAt(this,this.systemId,position);
        this.driveStationId=approachStation(this.systemId,position);
        if(this.driveStationId)void this.ensureStationModels(this.systemId,this.driveStationId);
        if(nearGraveyard(this.systemId,position))return this.ensureGraveyardModels(position,facing);
    }
    orderedWreckFiles(position,facing) {
        const origin = LOCATIONS['mourning-line'].position;
        const eye = new THREE.Vector3().fromArray(position);
        const camera = this.camera.clone();
        camera.position.copy(eye);
        if (facing) camera.quaternion.copy(facing);
        camera.updateMatrixWorld();
        const frustum = new THREE.Frustum().setFromProjectionMatrix(
            new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,this.camera.reversedDepth);
        const scores = new Map();
        for (const wreck of this.graveyardWrecks ?? GRAVEYARD_MODEL_WRECKS) {
            const point = new THREE.Vector3(...wreck.local).add(new THREE.Vector3(...origin));
            const visible = frustum.intersectsSphere(new THREE.Sphere(point, wreck.clearanceRadius));
            // Rank by angular size, allowing for the first turn after a
            // drop. A distant fighter cannot outrank the battleship astern.
            const score = point.distanceTo(eye) / wreck.clearanceRadius * (visible ? 1 : 4);
            scores.set(wreck.file,Math.min(scores.get(wreck.file) ?? Infinity,score));
        }
        return [...scores.keys()].sort((a,b) => scores.get(a)-scores.get(b));
    }
    // The field streams on approach, or during preparation for a visible
    // field. Multiple casualties share each decoded source.
    ensureGraveyardModels(position,facing) {
        this.ensureCargoProps();
        if (this.graveyardModelLoading) return this.graveyardModelLoading;
        if (this.graveyardRetryAt && (globalThis.navigator?.onLine === false || performance.now() < this.graveyardRetryAt)) return;
        const root = this.instanceRoots.get('mourning-line');
        const center = LOCATIONS['mourning-line'].position;
        const wrecks = this.graveyardWrecks ?? GRAVEYARD_MODEL_WRECKS;
        if (!this.graveyardPlating) {
            this.graveyardPlating = createGraveyardPlating();
            this.pixelTextures.add(this.graveyardPlating);
            this.graveyardSheet.value = this.graveyardPlating;
            this.graveyardDressing = freezeStaticTransforms(createWreckDressing(center,wrecks));
            root.add(this.graveyardDressing);
            const colliders = graveyardCollidersFor(wrecks);
            for (const config of wrecks) {
                const wreck = createCollisionWreck(config, center, colliders, this.graveyardPlating);
                // The first stand-in replaces nothing. It must already stand
                // in the field when an Arena fly-in or a jump arrives there.
                wreck.userData.revealAt=-Infinity;
                this.fieldHorizon?.bind(wreck,true);
                root.add(freezeStaticTransforms(wreck));
                this.graveyardModelMeshes.push(wreck);
            }
            this.updateGraveyardModelVisibility();
        }
        const pending = wrecks.filter((_,i) => this.graveyardModelMeshes[i].userData.collisionWreck);
        // On an instant arrival the camera can still be at the last dock.
        const cameraAtField = this.camera.position.distanceTo(new THREE.Vector3(...center)) <= MOURNING_ROOT_VISIBILITY_RANGE;
        const arrival = position ?? (cameraAtField ? this.camera.position.toArray() : center);
        const files = this.orderedWreckFiles(arrival,facing).filter(file => pending.some(w => w.file === file));
        const images = new Map();
        // The Keelward passage sits among these wrecks. Approaching it can
        // start both ports, both sets of berths and two large wrecks at
        // once. Give the exit port first use of the link. The local hulls
        // already have their collision models, even on an offline approach.
        const fromHome = this.systemId === 'helios-verge' && !this.arenaFlight;
        const exit = !this.arenaFlight && this.activeInstanceId !== 'mourning-line' && this.gateStationId;
        const priority = exit && this.stationModelLoads?.get(exit);
        const inbound = !fromHome && LOCATIONS[exit]?.systemId === 'helios-verge';
        const worker = async () => {
            if (priority) await priority;
            while (files.length && !this.disposed) {
                if (this.systemId !== 'helios-verge' && (fromHome || (inbound && this.gateStationId !== exit))) return;
                const file = files.shift();
                try {
                    await this.publishWreckSource(root, center, file, pending.filter(w => w.file === file), images);
                } catch (error) { console.warn(`Graveyard wreck ${file} failed to load.`, error); }
            }
        };
        this.graveyardStreaming = true;
        this.graveyardModelLoading = Promise.all([worker(), worker()]).then(() => this.graveyardModelMeshes).finally(() => {
            this.graveyardStreaming = false;
            if (!this.disposed && this.graveyardModelMeshes.some(w => w.userData.collisionWreck)) {
                // Leaving the system pauses the queue. A pilot who turns
                // back can resume it immediately, without a network backoff.
                this.graveyardRetryAt = files.length ? 0 : performance.now() + 10000;
                this.graveyardModelLoading = null;
            }
        });
        return this.graveyardModelLoading;
    }
    async publishWreckSource(root, center, file, configs, images) {
        const source = await loadGlb(file, images, {packed:fieldModelURL(file) !== file});
        if (this.disposed) { this.disposeObject(source); return; }
        prepareGraveyardModel(source,this.graveyardPlating,file);
        const stage = new THREE.Group(), batches = new Map();
        for (const config of configs) {
            const variant = config.variant ?? 0;
            let wreck = batches.get(variant);
            if (wreck) {
                wreck = wreck.clone(true);
                wreck.name = config.id;
                wreck.rotation.set(...config.rotation);
                wreck.scale.setScalar(config.scale);
            } else {
                wreck = await batchGraveyardModelAsync(arrangeGraveyardModel(source,config),{shouldCancel:()=>this.disposed});
                if (!wreck) { this.disposeObject(stage); return; }
                batches.set(variant,wreck);
            }
            wreck.position.set(...center).add(new THREE.Vector3(...config.local));
            wreck.updateMatrix();
            stage.add(freezeStaticTransforms(wreck));
        }
        // Bind after cloning. Sister hulls own different screen shares.
        for(const wreck of stage.children)this.fieldHorizon?.bind(wreck,false);
        this.flightWarmupTarget();
        try {
            const linked=await prepareRenderScene(this.renderer,stage,this.camera,this.stationWarmupTarget,{
                retryLink:true,
                lightingScene:this.scene, timeoutMs:SHADER_WARMUP_TIMEOUT_MS, shouldCancel:()=>this.disposed || this.contextLost,
            });
            // The collision wreck stays visible. The field loader retries while
            // any collision wreck remains after this batch.
            if(!linked){this.disposeObject(stage);return;}
        } catch (error) {
            this.disposeObject(stage);
            throw error;
        }
        if (this.disposed || this.contextLost) { this.disposeObject(stage); return; }
        for (const wreck of [...stage.children]) {
            const index = this.graveyardModelMeshes.findIndex(w => w.name === wreck.name);
            const fallback = this.graveyardModelMeshes[index];
            root.add(wreck);
            clipWreckSections(wreck,this.camera);
            this.graveyardModelMeshes[index] = wreck;
            if(root.visible && fallback.visible){
                // Crossfade on the presentation clock. The world clock stops
                // during an Arena countdown while the camera flies in.
                const duration=.65;
                wreck.userData.revealAt=wreckRevealClock();
                this.effects.push({object:fallback,life:duration,maxLife:duration,
                    dispose:()=>{wreck.userData.revealAt=-Infinity;fallback.removeFromParent();this.disposeObject(fallback);}});
            } else {
                wreck.userData.revealAt=-Infinity;
                fallback.removeFromParent();this.disposeObject(fallback);
            }
        }
        this.updateGraveyardModelVisibility();
    }
    // A conservative camera-space box encloses these fighter hulls and their
    // interpolation offset, including a hull that straddles the near plane.
    hullWithinView(point, margin) {
        const cam = this.camera;
        if (!cam?.matrixWorldInverse) return true;
        cam.updateMatrixWorld();
        const view = this.tmpPosition.copy(point).applyMatrix4(cam.matrixWorldInverse);
        const radius = 64, depth = -view.z;
        if (depth < -radius) return false;
        const halfHeight = (Math.max(0,depth) + radius) / cam.projectionMatrix.elements[5];
        return Math.abs(view.x) <= halfHeight * cam.aspect * margin + radius &&
            Math.abs(view.y) <= halfHeight * margin + radius;
    }
    beginDeparture(port) {
        this.dockAtlasChange = undefined;
        this.departurePort = port;
        // Let the touch cadence governor sample its initial twelve seconds
        // before optional transfers can occupy the driver queue.
        this.departureQuietUntil = performance.now() + 12000;
    }
    // The flight's own downloads are done: optional traffic (music) may start.
    networkQuiet(now = performance.now()) {
        return this.disposed || !(now < this.departureQuietUntil) && !modelLoaderBusy() && !modelNetworkBusy() && !this.graveyardStreaming;
    }
    updateWreckCache(now, calm) {
        if (this.stationLodRetryAt && now >= this.stationLodRetryAt && globalThis.navigator?.onLine)
            this.ensureStationLods(this.systemId);
        const center = LOCATIONS['mourning-line'].position;
        const eye = this.camera.position;
        const nearWrecks = this.systemId === 'helios-verge' && !this.wreckCacheDone &&
            (eye.x-center[0])**2 + (eye.y-center[1])**2 + (eye.z-center[2])**2 <= WRECK_PREFETCH_RANGE_SQ;
        if (!nearWrecks && this.wreckCachePort && !this.wreckCacheCancelling) {
            this.wreckCacheCancelling = true;
            this.wreckCachePort.postMessage('cancel');
        }
        if (!this.queuedStationGate && !nearWrecks && this.backgroundStationsReady === this.systemId) return;
        const connection = globalThis.navigator?.connection;
        const idle = calm && !(now < this.departureQuietUntil) && !this.disposed && !modelLoaderBusy() && !modelNetworkBusy() && !this.graveyardStreaming &&
            navigator.onLine && navigator.serviceWorker?.controller && !connection?.saveData &&
            !['slow-2g','2g'].includes(connection?.effectiveType);
        if (!idle) {
            this.wreckCacheAfter = now + 5000;
            if (this.wreckCachePort && !this.wreckCacheCancelling) {
                this.wreckCacheCancelling = true;
                this.wreckCachePort.postMessage('cancel');
            }
            return;
        }
        this.wreckCacheAfter ??= now + 5000;
        if (now < this.wreckCacheAfter || this.wreckCachePort) return;
        if (this.backgroundStationLoad) return;
        if (this.queuedStationGate) {
            const gate = this.queuedStationGate;
            this.queuedStationGate = undefined;
            // A pilot can break off the approach before the link goes quiet.
            const distance = this.camera.position.distanceTo(this.tmpPosition.fromArray(gate.position));
            if (gate.id === this.armedJumpPointId || distance <= JUMP_POINT_ACTIVATION_RADIUS + 1) {
                this.prefetchStationSystem(gate.destinationSystemId, 'low');
                this.wreckCacheAfter = now + 5000;
                return;
            }
        }
        if (this.backgroundStationsReady !== this.systemId && this.stationColliders?.size) {
            let nearest, distance = Infinity, localReady = false;
            for (const id of STATION_ASSET_IDS) {
                const location = LOCATIONS[id];
                if (location.systemId !== this.systemId) continue;
                if (this.stationColliders.has(id)) { localReady = true; continue; }
                if (this.stationModelLoads?.has(id)) return;
                const [x,y,z] = location.position, camera = this.camera.position;
                const squared = (x-camera.x)**2 + (y-camera.y)**2 + (z-camera.z)**2;
                if (squared < distance) { nearest = id; distance = squared; }
            }
            if (localReady && nearest && distance <= STATION_PREFETCH_RANGE_SQ) {
                this.backgroundStationLoad = this.ensureStationModels(this.systemId, nearest).finally(() => {
                    this.backgroundStationLoad = undefined;
                    this.wreckCacheAfter = performance.now() + (this.stationColliders.has(nearest) ? 5000 : 30000);
                });
                return;
            }
            if (localReady && !nearest) this.backgroundStationsReady = this.systemId;
            else this.wreckCacheAfter = now + 5000;
        }
        if (!nearWrecks || this.graveyardModelLoading) return;
        this.wreckCacheQueue ??= [...WRECK_DEPENDENCIES, ...new Set(GRAVEYARD_MODEL_WRECKS.map(w => fieldModelURL(w.file)))];
        const channel = new MessageChannel();
        this.wreckCacheCancelling = false;
        this.wreckCachePort = channel.port1;
        channel.port1.onmessage = ({data}) => {
            channel.port1.close();
            this.wreckCachePort = null;
            if (data) this.wreckCacheQueue.shift();
            this.wreckCacheDone = !this.wreckCacheQueue.length;
            this.wreckCacheAfter = performance.now() + (data ? 700 : 10000);
        };
        navigator.serviceWorker.controller.postMessage({type:'cache-wreck',file:this.wreckCacheQueue[0]},[channel.port2]);
    }
    updateGraveyardModelVisibility() {
        const root = this.instanceRoots.get('mourning-line');
        const rootVisible = Boolean(root?.visible && this.systemId === 'helios-verge');
        const cam = this.camera.position;
        wreckTime.value = this.skyTime % 7200;
        const now=wreckRevealClock(),focal=(this.bloomSceneTarget?.height??this.pixelSceneTarget?.height??this.viewportHeight)*this.camera.projectionMatrix.elements[5];
        for (const wreck of this.graveyardModelMeshes) {
            const dx = wreck.position.x - cam.x;
            const dy = wreck.position.y - cam.y;
            const dz = wreck.position.z - cam.z;
            const distanceSq=dx*dx+dy*dy+dz*dz;
            const close=rootVisible?1-THREE.MathUtils.smoothstep(distanceSq,34000**2,WRECK_RENDER_DISTANCE_SQ):0;
            const reveal=Math.min(1,(now-(wreck.userData.revealAt??-Infinity))/.65);
            this.fieldHorizon.approachWreck(wreck,distanceSq,focal,close,reveal);
        }
    }
    invalidateGraveyardInstances() {
        for (const batch of this.graveyardBatches) batch.renderedPieces.length=0;
    }
    updateGraveyardInstances(frustum) {
        const cam = this.camera.position;
        for (const batch of this.graveyardBatches) {
            let count = 0;
            let matrixStart = Infinity, matrixEnd = 0;
            for (const piece of batch.pieces) {
                const dx = piece.position[0] - cam.x;
                const dy = piece.position[1] - cam.y;
                const dz = piece.position[2] - cam.z;
                const distanceSq=dx*dx+dy*dy+dz*dz;
                if (distanceSq > WRECK_RENDER_DISTANCE_SQ) continue;
                this.viewSphere.center.fromArray(piece.position);
                this.viewSphere.radius = batch.originRadius * Math.max(
                    Math.abs(piece.scale[0]), Math.abs(piece.scale[1]), Math.abs(piece.scale[2])) + 1;
                if (frustum && !frustum.intersectsSphere(this.viewSphere))
                    continue;
                const rangeScale=distanceSq<=34000**2 ? 1 : 1-THREE.MathUtils.smoothstep(distanceSq,34000**2,WRECK_RENDER_DISTANCE_SQ);
                // Compact surviving instances, instead of drawing hidden ones
                // at tiny scale. Keep unchanged static matrices on the GPU.
                if (batch.renderedPieces[count] !== piece || piece.moving || (batch.rangeScales?.[count] ?? 1)!==rangeScale) {
                    this.tmpPosition.copy(this.viewSphere.center);
                    this.tmpEuler.fromArray(piece.rotation);
                    this.tmpQuaternion.setFromEuler(this.tmpEuler);
                    if(rangeScale!==1 || batch.rangeScales){
                        batch.rangeScales??=new Float64Array(batch.pieces.length).fill(1);
                        batch.rangeScales[count]=rangeScale;
                    }
                    this.tmpScale.fromArray(piece.scale).multiplyScalar(rangeScale);
                    this.tmpMatrix.compose(this.tmpPosition, this.tmpQuaternion, this.tmpScale);
                    batch.mesh.setMatrixAt(count, this.tmpMatrix);
                    matrixStart = Math.min(matrixStart, count * 16);
                    matrixEnd = (count + 1) * 16;
                    batch.renderedPieces[count] = piece;
                }
                count++;
            }
            batch.mesh.count = count;
            batch.mesh.visible = count > 0;
            markAttributeSpan(batch.mesh.instanceMatrix, matrixStart, matrixEnd);
        }
    }
    createWreckNodes() {
        this.tmpWreckColor ??= new THREE.Color();
        const groups = new Map();
        this.wreckNodes.forEach((node,nodeIndex) => {
            if (node.combatLoot) { this.addCombatLootNode(node); return; }
            const shape = salvageShape(node), instanceId = node.instanceId ?? 'mourning-line';
            const key = shape + ':' + instanceId;
            const entries = groups.get(key) ?? [];
            entries.push({node,nodeIndex,shape,rotation:node.rotation,scale:wreckNodeVisualScale(node)});
            groups.set(key,entries);
        });
        const scrap = new THREE.MeshStandardMaterial({color:0x887567,metalness:.4,roughness:.82});
        const plateShape=new THREE.Shape();
        plateShape.moveTo(-.26,-.16);plateShape.lineTo(.08,-.24);plateShape.lineTo(.27,-.06);
        plateShape.lineTo(.17,.20);plateShape.lineTo(-.12,.23);plateShape.lineTo(-.28,.04);plateShape.closePath();
        const loosePlate=new THREE.ExtrudeGeometry(plateShape,{depth:.055,bevelEnabled:false});
        groups.forEach((entries, key) => {
            const shape = entries[0].shape;
            const instanceId=entries[0].node.instanceId ?? 'mourning-line';
            const root=this.instanceRoots.get(instanceId);
            const variants = [];
            for (const entry of entries) {
                entry.variants = variants;
                this.wreckRenderEntries.push(entry);
            }
          for(const face of [-1,0,1,2,3,4,5]){
            const damaged=face>=0;
            const proxy = damaged ? getDamagedWreckNodeGeometry(shape,face) : getWreckNodeGeometry(shape);
            const mesh = new THREE.InstancedMesh(proxy,scrap,entries.length);
            mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(entries.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
            mesh.matrixAutoUpdate = false; // Instance transforms carry the motion.
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            mesh.frustumCulled = false;
            mesh.name = `wreck-nodes-${key}`;
            mesh.userData.targetKind = 'wreck';
            mesh.userData.nodeIndices = [];
            root?.add(mesh);
            let plate;
            if(damaged){
                plate=new THREE.InstancedMesh(loosePlate,scrap,entries.length);
                plate.matrixAutoUpdate = false;
                plate.instanceMatrix.setUsage(THREE.DynamicDrawUsage);plate.frustumCulled=false;
                plate.name='opened-wreck-loose-plate';root?.add(plate);
            }
            const batch = { mesh, entries: [], damaged, face, plate, instanceId, kind:SALVAGE_MODELS[shape] };
            variants.push(batch); // intact, then the six possible impact faces
            this.wreckBatches.push(batch);
            if(!damaged)entries.forEach((entry) => this.wreckNodeMeshes.set(entry.node.id, mesh));
          }
        });
        this.updateWreckNodeInstances();
    }
    ensureCargoProps() {
        if (this.cargoProps || !this.renderer) return;
        this.cargoProps = new CargoProps(this.renderer);
        this.dropInstances = new CargoInstances(this.scene,this.cargoProps);
        this.pickupInstances = new CargoInstances(this.dynamicRoot,this.cargoProps);
        this.cargoProps.ready.then(() => {
            if (this.disposed) return;
            for (const batch of this.wreckBatches) {
                if (!batch.damaged || batch.mesh.count) this.cargoProps.fitWreck(batch);
            }
        });
    }
    addCombatLootNode(node) {
        this.combatLootMeshes??=new Map();if(this.combatLootMeshes.has(node.id))return;
        let mesh;
        if (node.flightRecorder) {
            mesh = this.beaconModel('Recorder');
            mesh.userData.lootNode = node;
        } else {
            this.combatLootResources??=createLootVisualResources();
            mesh=createLootVisual(node,this.combatLootResources);
        }
        this.tagTargetable(mesh,'wreck',node.id);this.scene.add(mesh);this.combatLootMeshes.set(node.id,mesh);
    }
    updateExplorationDerelict(mesh,node,visible){
        if(!node.derelict)return;
        const data=mesh.userData;
        if(data.derelictEffect){
            const object=data.derelictEffect.object;
            object.visible=visible;
            if(visible)setCoverage(object,Math.min(1,(this.skyTime-data.derelictRevealAt)/1.1)*
                (1-THREE.MathUtils.smoothstep(object.position.distanceToSquared(this.camera.position),34000**2,WRECK_RENDER_DISTANCE_SQ)));
            return;
        }
        if(!visible)return;
        const variant=node.derelict,model=this.glbShipModels.get(variant);
        if(!model){this.ensureGlbShipModel(variant);return;}
        if(!data.derelictSource){
            const actor={id:node.id,variant,role:'trader',faction:'independents',position:node.position,velocity:[0,0,0]};
            const source=this.createGlbShipMesh(actor,model,GLB_SHIP_CONFIG[variant],variant);
            source.position.fromArray(node.position);source.position.z-=65;
            source.rotation.set(.18,.6,-.28);source.updateWorldMatrix(true,true);
            data.derelictSource=source;data.derelictActor=actor;
            // createGlbShipMesh schedules fracture work in idle slices.
            return;
        }
        if(this.wreckFactory.jobs.size)return;
        const effect=this.wreckFactory.create(data.derelictSource,data.derelictActor);
        if(!effect)return;
        effect.update(5);setCoverage(effect.object,0);data.derelictRevealAt=this.skyTime;this.scene.add(effect.object);data.derelictEffect=effect;
        this.derelictCollisionObstacles??=new Map();
        this.derelictCollisionObstacles.set(node.id,{systemId:node.systemId,obstacles:derelictSurfaceObstacles(effect.object,node.id)});
        this.staticObstacleRevision=(this.staticObstacleRevision??0)+1;
        data.derelictVents=createDerelictVents(effect.object,effect.sections);
        this.disposeObject(data.derelictSource);delete data.derelictSource;
    }
    removeCombatLootNode(id) {
        const mesh=this.combatLootMeshes?.get(id);if(mesh){mesh.userData.derelictVents?.dispose();const effect=mesh.userData.derelictEffect;if(effect){
            if(effect.object.visible){
                let age=0;const start=effect.object.userData.coverage??1;
                this.effects.push({object:effect.object,life:1.1,maxLife:1.1,update:dt=>{
                    age+=dt;setCoverage(effect.object,start*Math.max(0,1-age/1.1));
                },dispose:()=>effect.dispose()});
            } else {this.scene.remove(effect.object);effect.dispose();}
        }if(mesh.userData.derelictSource)this.disposeObject(mesh.userData.derelictSource);this.scene.remove(mesh);this.combatLootMeshes.delete(id);}
        if(this.derelictCollisionObstacles?.delete(id))this.staticObstacleRevision=(this.staticObstacleRevision??0)+1;
    }
    updateCombatLootNodes() {
        this.dropInstances?.begin();
        for(const mesh of this.combatLootMeshes?.values()??[]){const node=mesh.userData.lootNode;
            const dx=node.position[0]-this.camera.position.x,dy=node.position[1]-this.camera.position.y,dz=node.position[2]-this.camera.position.z;
            const distanceSq=dx*dx+dy*dy+dz*dz;
            const inView=node.systemId===this.systemId && distanceSq<WRECK_RENDER_DISTANCE_SQ;
            mesh.visible=node.remaining>0 && inView;
            this.updateExplorationDerelict(mesh,node,inView);
            if(mesh.visible){
                mesh.position.fromArray(node.position);
                if(this.pickupAlpha>0 && node.prevPosition)
                    mesh.position.lerpVectors(this.tmpPrevPos.fromArray(node.prevPosition),mesh.position,this.pickupAlpha);
                if (node.flightRecorder) continue;
                if (!this.cargoProps && distanceSq < CARGO_PREFETCH_SQ) this.ensureCargoProps();
                if(mesh.userData.lootRarity!==(node.lootRarity??'common'))setLootVisualRarity(mesh,this.combatLootResources,node.lootRarity);
                if(!node.derelict)poseLoot(mesh,this.skyTime??0,node.blast,true);
                this.dropInstances?.submit(mesh,mesh.userData.container,mesh.userData.ink);
            }
        }
        this.dropInstances?.end();
    }
    setRecorderNode(node) {
        if (this.recorderNode === node) return;
        this.recorderNode = node;
        if (node) {
            if (!this.recorderMesh) {
                this.recorderMesh = this.beaconModel('Recorder');
                this.instanceRoots.get('mourning-line').add(this.recorderMesh);
            }
            this.tagTargetable(this.recorderMesh,'wreck',node.id);
        }
        this.updateWreckNodeInstances();
    }
    updateWreckNodeInstances(dt = 0, frustum) {
        const cam = this.camera.position;
        for (const batch of this.wreckBatches) {
            batch.nextCount = 0;
            batch.matrixStart = batch.colorStart = Infinity;
            batch.matrixEnd = batch.colorEnd = 0;
        }
        if (this.recorderMesh) this.recorderMesh.visible = false;
        for (const entry of this.wreckRenderEntries) {
            const node = entry.node;
            const dx = node.position[0] - cam.x, dy = node.position[1] - cam.y, dz = node.position[2] - cam.z;
            if (dx * dx + dy * dy + dz * dz > WRECK_RENDER_DISTANCE_SQ && node.id !== this.selectedWreckId) continue;
            const mounted = node === this.recorderNode;
            if (mounted) this.recorderMesh.visible = true;
            const damaged = Boolean(node.salvageDamaged || node.remaining <= 0);
            const batch = entry.variants[damaged ? 1 + salvageImpactFace(node) : 0];
            if (this.cargoProps?.paint && batch.mesh.material !== this.cargoProps.paint)
                this.cargoProps.fitWreck(batch);
            // Tumble on the original clock even when the cargo is off camera.
            // Test a rotation-independent sphere around the placement origin.
            // Include loose plating and always retain recorder/selection poses.
            if (dt > 0) {
                entry.rotation[0] += dt * .22;
                entry.rotation[1] -= dt * .17;
            }
            if(frustum && !mounted && node.id!==this.selectedWreckId){
                const geometry=batch.mesh.geometry;
                if(batch.boundsGeometry!==geometry){
                    if(!geometry.boundingSphere)geometry.computeBoundingSphere();
                    batch.boundsGeometry=geometry;
                    batch.cullRadius=geometry.boundingSphere.radius+geometry.boundingSphere.center.length();
                }
                this.viewSphere.center.fromArray(node.position);
                this.viewSphere.radius=1+Math.max(entry.scale*batch.cullRadius,damaged?node.radius*4.8+2:0);
                if(!frustum.intersectsSphere(this.viewSphere))continue;
            }
            const index = batch.nextCount++;
            const reassigned = batch.entries[index] !== entry;
            if (reassigned) {
                batch.entries[index] = entry;
                batch.mesh.userData.nodeIndices[index] = entry.nodeIndex;
            }
            const scorched = Boolean(node.salvageScorched || damaged);
            const colorChanged = reassigned || entry.scorched !== scorched;
            if (colorChanged) {
                const shade = scorched ? .73 : 1;
                batch.mesh.setColorAt(index, this.tmpWreckColor.setRGB(shade, shade * .98, shade * .95));
                entry.scorched = scorched;
                batch.colorStart = Math.min(batch.colorStart, index * 3);
                batch.colorEnd = (index + 1) * 3;
            }
            const scale = entry.scale*(1-THREE.MathUtils.smoothstep(dx*dx+dy*dy+dz*dz,34000**2,WRECK_RENDER_DISTANCE_SQ));
            if(!dt && !colorChanged && !mounted && entry.lastScale===scale)continue;
            entry.lastScale=scale;
            this.tmpPosition.fromArray(node.position);
            this.tmpEuler.set(...entry.rotation);
            this.tmpQuaternion.setFromEuler(this.tmpEuler);
            this.tmpScale.setScalar(scale);
            this.tmpMatrix.compose(this.tmpPosition, this.tmpQuaternion, this.tmpScale);
            batch.mesh.setMatrixAt(index, this.tmpMatrix);
            if (mounted) {
                this.recorderMesh.quaternion.copy(this.tmpQuaternion);
                this.recorderMesh.position.set(0,0,recorderMount(node)).applyQuaternion(this.tmpQuaternion).add(this.tmpPosition);
            }
            if (batch.plate) {
                const platePosition = this.tmpWreckPlatePosition ??= new THREE.Vector3();
                const plateRotation = this.tmpWreckPlateRotation ??= new THREE.Quaternion();
                const plateTilt = this.tmpWreckPlateTilt ??= new THREE.Quaternion().setFromEuler(new THREE.Euler(.28, -.22, .36));
                // Saves store impact points in the original placement envelope.
                const envelope = node.radius*1.6;
                const local = node.salvageImpactLocal;
                if (local) {
                    const normal = this.tmpWreckPlateNormal ??= new THREE.Vector3();
                    normal.fromArray(local).normalize();
                    platePosition.fromArray(local).multiplyScalar(envelope).addScaledVector(normal, .2).applyQuaternion(this.tmpQuaternion).add(this.tmpPosition);
                    plateRotation.setFromUnitVectors(this.tmpWreckPlateAxis ??= new THREE.Vector3(0, 0, 1), normal).premultiply(this.tmpQuaternion).multiply(plateTilt);
                } else {
                    platePosition.set(.5, .22, .18).multiplyScalar(envelope).applyQuaternion(this.tmpQuaternion).add(this.tmpPosition);
                    plateRotation.copy(this.tmpQuaternion).multiply(plateTilt);
                }
                this.tmpMatrix.compose(platePosition, plateRotation, this.tmpScale.setScalar(3*scale));
                batch.plate.setMatrixAt(index, this.tmpMatrix);
            }
            batch.matrixStart = Math.min(batch.matrixStart, index * 16);
            batch.matrixEnd = (index + 1) * 16;
        }
        for (const batch of this.wreckBatches) {
            const { mesh, plate, nextCount, matrixStart, matrixEnd, colorStart, colorEnd } = batch;
            if (matrixEnd > matrixStart || mesh.count !== nextCount) mesh.boundingSphere = null;
            mesh.count = batch.entries.length = mesh.userData.nodeIndices.length = nextCount;
            mesh.visible = nextCount > 0;
            markAttributeSpan(mesh.instanceMatrix, matrixStart, matrixEnd);
            markAttributeSpan(mesh.instanceColor, colorStart, colorEnd);
            if (plate) {
                plate.count = nextCount;
                plate.visible = mesh.visible;
                markAttributeSpan(plate.instanceMatrix, matrixStart, matrixEnd);
            }
        }
    }
    createHyperdriveFx() {
        this.motionPreference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
        this.reducedHyperdriveMotion = Boolean(this.motionPreference?.matches);
        this.warpLens = createWarpLens();
        this.warpStreaks = createWarpStreaks(this.touchDevice);
        this.flightMotes=new FlightMotes(this.touchDevice || this.isIOS);
        this.scene.add(this.warpStreaks,this.flightMotes);
        this.gateSkies = new GateSkies(this, SYSTEM_RENDER_STYLE);
    }
    hyperdriveFxSnapshot() {
        return {
            state: this.hyperdriveFxState,
            progress: this.hyperdriveFxProgress,
            distortion: this.warpLens?.uniforms.warp.value.x ?? 0,
            crossing: Boolean(this.gateJump?.entrySign),
        };
    }
    // Fresh Arena runs have no selected ship. Gloves and controls are common
    // to the fleet, but a hull's shell and foredeck only belong to its pilot.
    prepareInteriorRig(design, shipId) {
        return this.interiorReady??=import('./cockpits/hestiaFlight.js').then(async ({HestiaFlight,prepareControls,loadShellModule})=>{
            // Selection joins the same import and owns the painted fallback.
            if(shipId)void loadShellModule(design,shipId).catch(()=>{});
            const deck=new HestiaFlight(this,await prepareControls(this.touchDevice||this.isIOS));
            if(this.disposed){deck.dispose();return;}
            return this.interior=deck;
        }).catch(error=>{
            // A failed speculative import in the picker must allow a retry
            // when the pilot actually selects a ship.
            this.interiorReady=undefined;
            throw error;
        });
    }
    prepareInterior(art,paint) {
        const shipId=art.shipId;
        // A painted bow can enter view before the first ship model in the
        // world. Start its two small masks alongside the rest of the seat.
        if(this.cockpitDesign==='opus'&&(shipId==='wayfarer'||shipId==='demon')&&pilotPaintDesign(paint,shipId))
            void warmCustomPaint(shipId).catch(()=>{}); // The hull material handles a missing mask.
        if(this.interiorHull===shipId)return this.interiorLoading;
        this.interiorHull=shipId;
        // The two comparison designs were only built for the starter ship.
        // Fall back to the approved painting if the optional module fails.
        const design=cockpitDesignFor(shipId,this.cockpitDesign)??'paint';
        if(design==='paint'&&!this.interior)return;
        // Start the two visible foredecks alongside the gloves. Don't stall
        // flight on a missing traffic asset when the player is offline.
        if(design!=='paint'&&(shipId==='wayfarer'||shipId==='demon'))
            this.ensureGlbShipModel(shipId==='wayfarer'?'kestrel':'demon');
        const loading=this.prepareInteriorRig(design,shipId).then(async deck=>{
            if(!deck||this.disposed||shipId!==this.interiorHull)return;
            await deck.select(design,shipId);
            const shell=deck.current, generation=this.contextGeneration;
            if(!shell||this.disposed||shipId!==this.interiorHull||this.contextLost)return;
            const stopped=()=>this.disposed||this.contextLost||generation!==this.contextGeneration||
                deck.current!==shell||shipId!==this.interiorHull;
            // The one-time canopy mask renders to a texture, the cockpit to
            // the screen. Link both material variants before the first draw.
            try{
                if(!deck.maskPending)compileScenePrograms(this.renderer,deck.scene,deck.eye,this.flightWarmupTarget(),deck.scene);
                await prepareRenderScene(this.renderer,deck.scene,deck.eye,null,{
                    timeoutMs:1000, shouldCancel:stopped,
                });
            }catch(error){console.warn('Flight deck warmup skipped',error);}
        }).catch(error=>{
            if(this.disposed||this.interiorHull!==shipId||art.shipId!==shipId)return;
            console.warn('Flight deck unavailable',error);
            // An offline miss must still give the pilot a complete cockpit.
            return art.ensurePainting();
        });
        // A stalled module request may never reject. Bound the covered wait,
        // including fallback image decodes. Keep the original job alive so a
        // late model can still attach through the normal draw path.
        let timer;
        const deadline=new Promise(resolve=>{
            timer=setTimeout(()=>{
                resolve();
                if(this.disposed||this.interiorHull!==shipId||art.shipId!==shipId)return;
                if(this.interior?.hull!==shipId||!this.interior.current)void art.ensurePainting();
            },SHADER_WARMUP_TIMEOUT_MS);
        });
        return this.interiorLoading=Promise.race([loading,deadline]).finally(()=>clearTimeout(timer));
    }
    createCockpit() {
        // The grime plane shares the exterior camera. The cockpit review
        // draws a second, short-range camera after the HDR resolve.
        const grimeMaterial = new THREE.MeshBasicMaterial({
            map: this.createGrimeTexture('wayfarer-canopy'),
            transparent: true,
            opacity: 0.06,
            depthTest: false,
            depthWrite: false,
            blending: THREE.NormalBlending,
        });
        const grime = new THREE.Mesh(new THREE.PlaneGeometry(3.72, 2.38), grimeMaterial);
        grime.position.set(0, 0.08, -1.98);
        grime.renderOrder = 1005;
        grime.frustumCulled = false;
        grime.name = 'cockpit-grime';
        this.cockpit.add(grime);
        this.cockpit.traverse((object) => {
            object.frustumCulled = false;
            if (object instanceof THREE.Mesh) {
                const materials = Array.isArray(object.material) ? object.material : [object.material];
                materials.forEach((material) => {
                    material.depthTest = false;
                    material.depthWrite = false;
                });
            }
        });
        this.camera.add(this.cockpit);
        this.cockpit.visible = false;
    }
    createPrismGeometry(points, thickness) {
        const vertices = [];
        const half = thickness * 0.5;
        for (const [x, z] of points)
            vertices.push(x, half, z);
        for (const [x, z] of points)
            vertices.push(x, -half, z);
        const indices = [];
        const count = points.length;
        for (let i = 1; i < count - 1; i += 1)
            indices.push(0, i, i + 1);
        for (let i = 1; i < count - 1; i += 1)
            indices.push(count, count + i + 1, count + i);
        for (let i = 0; i < count; i += 1) {
            const next = (i + 1) % count;
            indices.push(i, count + i, count + next, i, count + next, next);
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        return geometry;
    }
    createShipMesh(entity) {
        const variant = shipVariantForEntity(entity);
        const config = GLB_SHIP_CONFIG[variant];
        const palette = paletteForEntity(entity);
        const silhouette=createHullSilhouette(variant,config,palette);
        // The procedural model still covers civilian hulls whose contact
        // geometry travels separately and has yet to reach the simulation.
        const model=silhouette??createVoxelShipModel(config?.placeholderVariant??variant,palette);
        finishHull(model.hullMaterial,this.hullFlashes);
        const group = model.group;
        const placeholderScale = silhouette?1:config?.placeholderScale??1;
        const baseScale = (config?.baseScale ?? (variant === 'atlas-freighter' ? 0.92 : entity.role === 'miner' ? 1.04 : entity.role === 'bounty' ? 1.02 : 1)) * placeholderScale * npcShipScaleForVariant(variant);
        const engineColor = palette.engine;
        const engineFlareTexture = this.radialTexture(cssHex(engineColor), cssHex(engineColor));
        const flares = [];
        // Per-port near-field flare (small bright sprite at the engine).
        for (const port of model.enginePorts) {
            const flare = engineFlare(engineFlareTexture, variant === 'atlas-freighter' ? ENGINE_FLARE_OPACITY_ATLAS : ENGINE_FLARE_OPACITY);
            flare.position.copy(port);
            if(!silhouette)flare.position.z+=.18;
            const flareSize = (config?.flareSize ?? (variant === 'atlas-freighter' ? ENGINE_FLARE_SIZE_ATLAS : ENGINE_FLARE_SIZE)) / placeholderScale;
            flare.scale.setScalar(flareSize);
            flare.userData.baseSize = flareSize;
            flare.userData.baseOpacity = config?.flareOpacity ?? (variant === 'atlas-freighter' ? ENGINE_FLARE_OPACITY_ATLAS : ENGINE_FLARE_OPACITY);
            flares.push(flare);
            group.add(flare);
        }
        this.tagTargetable(group, 'ship', entity.id);
        group.scale.setScalar(baseScale);
        group.userData.baseScale = baseScale;
        group.userData.hullMaterial = model.hullMaterial;
        group.userData.rimMaterial = model.rimMaterial;
        group.userData.variant = variant;
        group.userData.lightRadius=hullLightRadius(variant,npcShipScaleForVariant(variant));
        group.userData.engineFlares = flares;
        group.userData.engineColor = engineColor;
        // Cache the emissive hull materials once so the per-frame sync does not
        // walk the whole ship graph looking for them.
        const emissiveMaterials = [];
        group.traverse((object) => {
            if (object.material instanceof THREE.MeshStandardMaterial)
                emissiveMaterials.push(object.material);
        });
        group.userData.emissiveMaterials = emissiveMaterials;
        return group;
    }
    // --- GLB hulls ----------------------------------------------------------
    // Start the per-variant fetches; ships spawn with the voxel placeholder
    // until a variant's model resolves (see swapShipMesh).
    preloadGlbShips(variants = [], {encounter = false, departure = false} = {}) {
        const requested = new Set(variants);
        if (departure) {
            this.dockAtlasChange = undefined;
            this.forecastVariants = requested;
            this.departureQuietUntil = 0;
        }
        for (const variant of requested) {
            const config = GLB_SHIP_CONFIG[variant];
            // Large speculative transfers share bandwidth with the station,
            // drones and cockpit until the dock has finished opening.
            if (departure && config?.largeAtlas) continue;
            if (config && (encounter || config.preload !== false))
                this.ensureGlbShipModel(variant);
        }
    }
    async prepareWarrantModels(variants, graveyard, pilots=[]) {
        if (this.disposed || this.contextLost || globalThis.document?.hidden) return;
        this.ensureCargoProps();
        // A booked combat hull takes priority over a speculative atlas.
        for (const variant of variants) this.forecastVariants?.delete(variant);
        this.preloadGlbShips(variants,{encounter:true});
        const work = Array.from(variants, async variant => {
            // Publication waits for both coverage programs, buffers and cuts.
            // A model first seen as a racer still needs its combat surfaces.
            const model = this.glbShipModels.get(variant) ?? await this.glbShipLoading.get(variant);
            await model?.prepareCombatWreck?.();
        });
        for(const pilot of pilots)work.push(this.requestFighterPaint(pilot.variant,pilot));
        if (graveyard) {
            const generation = this.contextGeneration;
            if (!this.warrantGraveyard || this.warrantGraveyard.generation !== generation || !this.graveyardModelLoading) {
                const batch = this.warrantGraveyard = {generation};
                batch.ready = this.prepareWarrantGraveyard(generation).then(ready => {
                    if (!ready && this.warrantGraveyard === batch) this.warrantGraveyard = undefined;
                }, error => {
                    if (this.warrantGraveyard === batch) this.warrantGraveyard = undefined;
                    throw error;
                });
            }
            work.push(this.warrantGraveyard.ready);
        }
        await Promise.all(work);
    }
    async prepareWarrantGraveyard(generation) {
        const stopped = () => this.disposed || this.contextLost || this.contextGeneration !== generation || globalThis.document?.hidden;
        // Streaming into a visible field causes a second set of links as
        // wrecks fade in. Finish the real batches before the pilot gets there.
        await this.ensureGraveyardModels(LOCATIONS['mourning-line'].position);
        if (stopped()) return;
        const meshes = [];
        this.instanceRoots.get('mourning-line').traverse(node => { if (node.material) meshes.push(node); });
        const lighting = {enabled:false,cast:false,type:this.renderer.shadowMap.type,
            fog:this.scene.fog,environment:this.scene.environment};
        return await this.prepareArenaBatch(meshes,this.graveyardModelMeshes,lighting,this.flightWarmupTarget(),stopped,true)
            && waitForRenderWork(this.renderer,{shouldCancel:stopped});
    }
    forecastQuietUntil() {
        // A transfer can already be in progress when the player opens a room.
        // Recheck before decoding and before each queued GPU upload as well.
        return Math.max(this.departureQuietUntil??0,(this.dockAtlasChange?.()??-Infinity)+1800);
    }
    stopDockForecast() {
        // A confirmed trip supersedes the *departure port's* traffic list.
        // Keep in-flight reads reusable by actual ships. Do not start the
        // next speculative 4K atlas in the middle of an approach.
        clearTimeout(this.dockAtlasTimer);
        this.dockAtlasTimer = undefined;
    }
    async prepareGateTraffic(id, variants, prepareContact) {
        // One hull at a time. If the pilot turns back, or the link slows,
        // leave any remaining escorts to the normal visible-traffic queue.
        const stale=()=>this.disposed || this.armedJumpPointId !== id || limitModelPrefetch();
        for (const variant of new Set(variants)) {
            if (this.textureUploads) await this.textureUploads.nextFrame(stale);
            if (stale()) return;
            prepareContact?.(variant);
            if (this.glbShipModels.has(variant)) continue;
            (this.forecastVariants ??= new Set()).add(variant);
            this.ensureGlbShipModel(variant, true);
            await this.glbShipLoading.get(variant);
        }
    }
    preloadDockedAtlases(lastChange) {
        clearTimeout(this.dockAtlasTimer);
        const forecast=this.forecastVariants;
        const pending=Array.from(forecast??[]).filter(id=>GLB_SHIP_CONFIG[id]?.largeAtlas);
        if(!pending.length)return;
        this.dockAtlasChange=lastChange;
        // A 4K hull can cost several frames even when its images decode on a
        // worker. Don't unpack two together or start one over a room change.
        const load=()=>{
            if(this.disposed || forecast!==this.forecastVariants || limitModelPrefetch())return;
            const remaining=this.forecastQuietUntil()-performance.now();
            if(remaining>0){
                this.dockAtlasTimer=setTimeout(load,remaining);
                return;
            }
            const variant=pending.shift();
            if(forecast.has(variant))this.ensureGlbShipModel(variant,true);
            if(pending.length){
                const next=()=>{
                    if(!this.disposed && this.dockAtlasTimer!==undefined && forecast===this.forecastVariants)
                        this.dockAtlasTimer=setTimeout(load,250);
                };
                Promise.resolve(this.glbShipLoading.get(variant)).then(next,next);
            }
        };
        // A brief dock visit should spend its bandwidth on the first flight.
        // Keep the forecast for the next quiet interval if the pilot launches.
        this.dockAtlasTimer=setTimeout(load,4000);
    }
    forecastHeld(variant) {
        return !this.disposed && !this.combatHullPriority && this.forecastVariants?.has(variant) &&
            (this.hyperdriveFxState === 'spooling' || this.hyperdriveFxState === 'active' ||
             this.hyperdriveFxState === 'gate' || performance.now() < this.forecastQuietUntil());
    }
    async waitForForecast(variant) {
        // Promotion keeps the network request and wakes the same decoded
        // model. Brief sleeps also let a new dock take over an older hold.
        while (this.forecastHeld(variant)) await new Promise(resolve=>setTimeout(resolve,80));
    }
    ensureGlbShipModel(variant, background = false) {
        if (this.glbShipModels.has(variant) || this.glbShipLoading.has(variant)) return;
        // A previously failed fetch parked no cache entry; hold the retry back
        // briefly (and back off per attempt) so an outage cannot turn the
        // per-frame sync into a request storm.
        const retryAt = this.glbRetryAt?.get(variant) ?? 0;
        if (performance.now() < retryAt)
            return;
        const config = GLB_SHIP_CONFIG[variant];
        if (!config)
            return;
        if(this.disposed||this.contextLost||globalThis.document?.hidden)return;
        if(this.preparingArenaRun&&config.turretPaintVariant)this.ensureGlbShipModel(config.turretPaintVariant);
        const retained=this.unlinkedShipModels?.get(variant);
        this.unlinkedShipModels?.delete(variant);
        const load=retained?Promise.resolve(retained):this.loadTrafficAsset(variant,config,background);
        const promise=load.then(async asset=>{
            if(!asset)return null;
            const {model,alternates}=asset;
            let retainedOrPublished=false;
            try{
                if(this.disposed)return null;
                const scale=config.baseScale??1;
                const bounds=fractureBounds(variant,npcShipScaleForVariant(variant)/scale);
                // A forecast can finish decoding both paints just as the pilot
                // moves between rooms. Give them one idle slice at a time.
                // A live encounter promotes the same work without restarting it.
                const speculative=background ? ()=>!this.combatHullPriority && this.forecastVariants?.has(variant) : null;
                const prepareCuts=async()=>{
                    const prepare=hull=>prepareFighterWreckSurfaces(hull,variant,bounds,scale,()=>this.disposed,speculative);
                    const hulls=[model,...alternates.values()];
                    if(!speculative?.())return Promise.all(hulls.map(prepare));
                    for(const hull of hulls)await prepare(hull);
                };
                const clients=[...(this.shipMeshes?.values()??[])].filter(mesh=>mesh.userData.variant===variant);
                const raceOnly=clients.length>0&&clients.every(mesh=>mesh.presentationActor?.race);
                if(raceOnly){
                    // Timed racers never die. A later combat pilot shares this
                    // download and starts the cut buffers on first demand.
                    let pending;
                    model.prepareCombatWreck=()=>pending??=prepareCuts().catch(error=>
                        console.warn(`Wreck preparation interrupted for ${variant}.`,error)
                    ).finally(()=>{delete model.prepareCombatWreck;});
                }
                if(!raceOnly){
                    delete model.prepareCombatWreck;
                    asset.cutsReady??=prepareCuts();
                }
                const generation=this.contextGeneration;
                // The covered wave owns these uploads while it is preparing.
                // A download that finishes after the cover (including a retry)
                // takes the normal traffic path before replacing its stand-in.
                const covered=this.preparingArenaRun && (!this.arenaWarmup || this.arenaWarmup.pending);
                const preparation=Promise.all([covered ? true : this.prepareNewTrafficModel(variant,model,[...alternates.values()]),asset.cutsReady]);
                (this.pendingTrafficWarmups??=new Set()).add(preparation);
                let linked;
                try{[linked]=await preparation;}
                finally{this.pendingTrafficWarmups.delete(preparation);}
                if(this.disposed)return null;
                if(!linked||this.contextLost||this.contextGeneration!==generation){
                    (this.unlinkedShipModels??=new Map()).set(variant,asset);
                    retainedOrPublished=true;
                    this.glbShipLoading.delete(variant);
                    (this.glbRetryAt??=new Map()).set(variant,performance.now()+1000);
                    return null;
                }
                this.glbShipPaintModels??=new Map();
                for(const [paint,hull] of alternates)this.glbShipPaintModels.set(variant+':'+paint,hull);
                this.glbShipModels.set(variant,model);
                retainedOrPublished=true;
                this.glbRetryCount?.delete(variant);
                return model;
            }finally{
                if(!retainedOrPublished)this.disposeTrafficAsset(asset);
            }
        })
            .catch((error) => {
                // A transient failure (offline flurries, captive portals, server
                // hiccups) must not weld the placeholder shut for the session:
                // drop the cache entry so the next sync retries the fetch after
                // the back-off delay.
                console.warn(`GLB hull ${variant} (${config.path ?? config.file}) failed to load; using voxels.`, error);
                this.glbShipModels.delete(variant);
                this.glbShipLoading.delete(variant);
                const attempts = (this.glbRetryCount?.get(variant) ?? 0) + 1;
                (this.glbRetryCount ??= new Map()).set(variant, attempts);
                (this.glbRetryAt ??= new Map()).set(variant, performance.now() + Math.min(2000 * 2 ** (attempts - 1), 30000));
                return null;
            });
        this.glbShipLoading.set(variant, promise);
    }
    async loadTrafficAsset(variant, config, background = false) {
        const transferPriority = background ? 'low' : (config.largeAtlas ? 'high' : 'auto');
        const model = await loadGlb(config.path ?? 'assets/models/ships/' + config.file, undefined, {
            renderer: this.renderer, transferPriority,
            beforeBuild:config.largeAtlas ? ()=>this.waitForForecast(variant) : undefined,
        });
        const asset={model,alternates:new Map()};
        let transferred=false;
        try{
            if(this.disposed)return null;
            if(config.broadsidePath&&!this.broadsideModel){
                this.broadsideLoading??=loadGlb(config.broadsidePath).then(gun=>{
                    if(this.disposed)this.disposeObject(gun);
                    else this.broadsideModel=gun;
                }).finally(()=>{this.broadsideLoading=undefined;});
                await this.broadsideLoading;
            }
            if(config.armamentPaintPath&&!this.disposed){
                const paint=await loadGlb(config.armamentPaintPath);
                paint.visible=false;
                paint.traverse(o=>{if(o.isMesh)o.raycast=ignoreRaycast;});
                model.add(paint);
            }
            if(FIGHTER_PAINTS[variant] && config.dorsal){
                const rig=await loadGlb('assets/models/turrets/'+config.dorsal+'.glb',undefined,{renderer:this.renderer});
                model.getObjectByName('mount_dorsal').add(rig);
            }
            if(variant==='scrapper'){
                for(const paint of ['concord','alliance','independents']){
                    if(this.disposed)return null;
                    const alternate=await loadGlb(fleetPaintPath(variant,paint));
                    asset.alternates.set(paint,alternate);
                    if(this.disposed)return null;
                    this.prepareGlbShip(alternate,config,variant);
                }
            }
            if(this.disposed)return null;
            this.prepareGlbShip(model,config,variant);
            transferred=true;
            return asset;
        }finally{
            if(!transferred)this.disposeTrafficAsset(asset);
        }
    }
    disposeTrafficAsset(asset){
        this.disposeObject(asset.model);
        for(const hull of asset.alternates.values())this.disposeObject(hull);
    }
    // A paint job belongs to a specific arrival. Share one in-flight job across
    // its escorts and the forecast, without blocking ships in the factory paint.
    requestFighterPaint(variant,actor) {
        if(!FIGHTER_PAINTS[variant] || this.disposed || this.contextLost)return;
        const paint=resolveFleetPaint(variant,actor);
        if(paint==='original')return;
        const key=variant+':'+paint;
        if(this.glbShipPaintModels?.has(key) || performance.now()<(this.paintRetryAt?.get(key)??0))return;
        const jobs=this.paintJobs??=new Map();
        if(jobs.has(key))return jobs.get(key);
        const base=this.glbShipModels.get(variant)??this.glbShipLoading.get(variant);
        if(!base)return;
        // Start the selected maps alongside the GLB and its shader preparation.
        // The hull's material supplies sampler settings once it is ready.
        const {dorsal}=GLB_SHIP_CONFIG[variant];
        const paths=Object.values(fighterPaintMaps(variant,paint));
        if(dorsal)paths.push(...Object.values(fighterPaintMaps(dorsal,paint)));
        const sources=new Map();
        const maps=paths.map(async path=>sources.set(path,await readModelAtlas(path)));
        const task=Promise.all([base,...maps]).then(async ([model])=>{
            if(!model || this.disposed)return;
            const alternate=await this.prepareFighterPaint(variant,model,paint,sources);
            if(!alternate)return;
            (this.glbShipPaintModels??=new Map()).set(key,alternate);
            this.paintRetryAt?.delete(key);
        }).catch(error=>{
            // A missing cosmetic must leave the fully detailed original usable.
            (this.paintRetryAt??=new Map()).set(key,performance.now()+10000);
            console.warn('Could not prepare '+key,error);
        }).finally(()=>jobs.delete(key));
        jobs.set(key,task);
        return task;
    }
    async prepareFighterPaint(variant,model,paint,sources) {
        const config=GLB_SHIP_CONFIG[variant],generation=this.contextGeneration;
        const alternate=model.clone(true);
        const mount=config.dorsal && alternate.getObjectByName('mount_dorsal');
        const gun=mount && mount.children.at(-1);
        // The dorsal rig uses a separate UV layout. Detach it while painting
        // the hull so its material never inherits the hull's atlas.
        if(gun)mount.remove(gun);
        const owned=new Set();
        const load=async (path,template)=>{
            const texture=await loadModelAtlas(path,template,sources.get(path));
            owned.add(texture);
            return texture;
        };
        const stopped=()=>this.disposed||this.contextLost||generation!==this.contextGeneration;
        try {
            await Promise.all([paintFighterAtlas(alternate,variant,paint,load),
                gun && paintFighterAtlas(gun,config.dorsal,paint,load)]);
            if(gun)mount.add(gun);
            if(stopped())return;
            alternate.userData.livery=paint;
            const scale=config.baseScale??1;
            const bounds=fractureBounds(variant,npcShipScaleForVariant(variant)/scale);
            const covered=this.preparingArenaRun && (!this.arenaWarmup||this.arenaWarmup.pending);
            const [linked]=await Promise.all([covered||this.prepareNewTrafficModel(variant,alternate),
                prepareFighterWreckSurfaces(alternate,variant,bounds,scale,stopped)]);
            if(stopped())return;
            if(!linked)throw Error('Fighter paint warmup interrupted');
            owned.clear();
            return alternate;
        } finally {
            // Geometry, normals and the unmodified maps belong to the base.
            for(const texture of owned)texture.dispose();
        }
    }
    // Bake the per-variant yaw + scale into the shared model so every clone
    // inherits the same flight orientation and world size.
    prepareGlbShip(model, config, variant) {
        model.userData.paintHullRoot=true;
        model.rotation.y = config.yaw;
        model.scale.setScalar(config.scale * npcShipScaleForVariant(variant));
        if(variant==='picket'||variant==='caravan'){
            // Stacks detach and nacelles darken independently. Join plating
            // within one mounted component so each keeps its damage state.
            const kind=variant==='picket'?'engine':'stack';
            const components=capitalHull({variant}).mounts.filter(m=>m.kind===kind);
            batchStaticShipPrimitives(model,new Set(components.map(m=>model.getObjectByName(m.node))));
        }
        if(variant==='mule'){
            // Each gun has 14 separately authored pieces. Only the base,
            // azimuth and elevation frames need independent draw calls.
            const joints=new Set();
            for(const {embedded} of FLEET_EQUIPMENT.mule.turrets){
                for(const part of ['Root','Yaw','Pitch']){
                    joints.add(model.getObjectByName(embedded.replace('.Root','.'+part)));
                }
            }
            batchStaticShipPrimitives(model,joints);
        }
        return model;
    }
    // A GLB ship with per-ship material tints (faction livery), engine flares
    // and the same userData the voxel path feeds the
    // per-frame sync. The model clone (carrying the baked yaw + scale) hangs
    // inside a wrapper the sync transforms freely: syncShips overwrites the
    // mesh's quaternion and scale every frame, which would wipe the yaw and
    // world size if they lived on the same object. Geometry and textures stay
    // shared with the cached model.
    // The warmup already cloned a complete fighter for each wave paint.
    // Hand a matching one to its first arrival, including ownership of
    // its materials. Later arrivals use the normal constructor.
    takeArenaFighter(entity, variant) {
        const batch = this.arenaWarmup;
        if (!entity.arenaRunEnemy || !entity.hostile || entity.capitalClass || !batch?.hulls ||
            batch.pending || batch.interrupted || batch.generation !== this.contextGeneration) return;
        const paint = resolveFleetPaint(variant, entity);
        for (const [mesh, actor] of batch.hulls) {
            if (!mesh.userData.glb || !actor.hostile || actor.variant !== variant ||
                actor.role !== entity.role || actor.faction !== entity.faction ||
                resolveFleetPaint(variant, actor) !== paint) continue;
            batch.hulls.delete(mesh);
            (batch.claimed ??= new WeakSet()).add(mesh);
            this.tagTargetable(mesh, 'ship', entity.id);
            return mesh;
        }
    }
    createGlbShipMesh(entity, model, config, variantOverride) {
        if (config.turretPaintVariant) this.ensureGlbShipModel(config.turretPaintVariant);
        const wrapper = new THREE.Group();
        const variant = variantOverride ?? shipVariantForEntity(entity);
        const paint=resolveFleetPaint(variant,entity);
        const key=variant==='scrapper' && paint.startsWith('independent-')?'independents':paint;
        wrapper.wreckModel = this.glbShipPaintModels?.get(variant+':'+key) ?? model;
        const group = wrapper.wreckModel.clone(true);
        wrapper.add(group);
        const ports = wrapper.userData.dronePorts = this.createDronePorts(equipmentHullId(variant));
        ports.scale.setScalar(npcShipScaleForVariant(variant)/(config.baseScale??1)); wrapper.add(ports);
        const palette = paletteForEntity(entity);
        const tint = new THREE.Color(palette.hull);
        const emissiveMaterials = [];
        const tintedMaterials = new Map();

        group.traverse((child) => {
            if (child.material instanceof THREE.MeshStandardMaterial) {
                const source = child.material;

                const paintKey = source.uuid;
                const cached = tintedMaterials.get(paintKey);
                if (cached) { child.material = cached; return; }
                const material = source.clone();
                // Race paint replaces the emission colour with its own wash.
                if (!entity.race) material.userData.minimumEmissiveIntensity = lampFloor(source);
                tintedMaterials.set(paintKey, material);
                const isCanopy = material.name.startsWith('VR_Canopy_');
                // Lift the passing fleet's painted panels against the dark
                // wreck field. Only touch this hull's own material at creation.
                if(entity.surveyFlyby && !isCanopy && material.map)material.color.multiplyScalar(1.65);
                if((variant==='concord-battleship'&&isCanopy)||(variant==='concord-carrier'&&source.name.startsWith('Carrier habitation glazing'))){
                    // Small window stand-offs need a depth bias with the flight
                    // camera's very wide near/far range, especially at distance.
                    material.polygonOffset=true;material.polygonOffsetFactor=-1;material.polygonOffsetUnits=-4;
                }
                const factionPaint = false; // The complete hull is painted once below, after material ownership is established.
                if (!factionPaint && entity.faction !== 'independents' && entity.livery !== "original" && !config.preserveColor && !isCanopy)
                    material.color.copy(tint).lerp(new THREE.Color(0xffffff), 0.45);
                if (entity.race && !isCanopy) {
                    // A low self-lit wash keeps the custom race paint readable
                    // while the ships idle at the gathering point and under
                    // the Shattered Crown's uneven lighting.
                    material.emissive.copy(tint);
                    material.emissiveIntensity = 0.24;
                }
                child.material = material;
                if(variant==='concord-battleship'&&source.name==='Battleship armament atlas')wrapper.userData.battleshipArmorMaterial=material;
                if (entity.race && (config.engineColor || FIGHTER_PAINTS[variant]) && material.emissiveMap)
                    material.userData.minimumEmissiveIntensity = source.emissiveIntensity;
                if(variant==='concord-cruiser'&&!wrapper.userData.cruiserArmorMaterial)wrapper.userData.cruiserArmorMaterial=material;
                if(variant==='concord-frigate'&&!wrapper.userData.frigateArmorMaterial)wrapper.userData.frigateArmorMaterial=material;
                emissiveMaterials.push(material);
            }
        });
        if(!entity.race&&!config.authoredPaint)applyFleetPaint(group,variant,entity);
        wrapper.userData.livery=config.authoredPaint?paint:group.userData.livery;
        emissiveMaterials.length=0;group.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m&&!emissiveMaterials.includes(m)){finishHull(m,this.hullFlashes);emissiveMaterials.push(m);}});
        balanceShipPaint(wrapper,emissiveMaterials,this.systemId);
        const baseScale = config.baseScale ?? (variant === 'atlas-freighter' ? 0.92 : entity.role === 'miner' ? 1.04 : entity.role === 'bounty' ? 1.02 : 1);
        const engineColor = config.engineColor ?? palette.engine;
        const engineFlareTexture = this.radialTexture(cssHex(engineColor), cssHex(engineColor));
        const flares = [];
        for (const port of (variant==='concord-cruiser'||variant==='concord-frigate'||variant==='concord-battleship'||variant==='concord-carrier'?[]:config.enginePorts)) {
            const flareOpacity = config.flareOpacity ?? (variant === 'atlas-freighter' ? ENGINE_FLARE_OPACITY_ATLAS : ENGINE_FLARE_OPACITY);
            const flareWorldSize = config.flareSize ?? (variant === 'atlas-freighter' ? ENGINE_FLARE_SIZE_ATLAS : ENGINE_FLARE_SIZE);
            const flare = engineFlare(engineFlareTexture, flareOpacity);
            flare.position.set(port[0], port[1], port[2]);
            flare.scale.setScalar(flareWorldSize / config.scale);
            flare.userData.baseSize = flareWorldSize / config.scale;
            flare.userData.baseOpacity = flareOpacity;
            flares.push(flare);
            group.add(flare);
        }
        if(variant==='concord-battleship'){
            wrapper.userData.battleshipArmament=createBattleshipArmament(wrapper.userData.battleshipArmorMaterial);
            wrapper.add(wrapper.userData.battleshipArmament);
        }
        if(config.collisionSource){
            wrapper.userData.corvetteParts=capitalHull({variant}).mounts.map(m=>['engine','generator','pod','booster','stack','bay','hangar','mast','rack','dish','capacitor','rangefinder','emitter'].includes(m.kind)?group.getObjectByName(m.node):null);
        }
        if(variant==='concord-carrier')wrapper.userData.carrierArmament=bindCarrierArmament(group);
        if(config.dorsal){
            const seat=group.getObjectByName('mount_dorsal');
            const yaw=seat.getObjectByName('yaw'),pitch=seat.getObjectByName('pitch');
            yaw.matrixAutoUpdate=pitch.matrixAutoUpdate=true;
            Object.assign(seat.userData,{yaw,pitch,positiveZ:true,inverse:new THREE.Quaternion(),local:new THREE.Vector3()});
            wrapper.userData.embeddedTurrets=[seat];
        }
        if(variant==='mule')wrapper.userData.embeddedTurrets=FLEET_EQUIPMENT.mule.turrets.map(({embedded})=>{
            const gun=group.getObjectByName(embedded);
            const yaw=gun.getObjectByName(embedded.replace('.Root','.Yaw'));
            const pitch=yaw.getObjectByName(embedded.replace('.Root','.Pitch'));
            // The GLB loader freezes imported joints. Re-enable just these
            // two on the live clone so showTurret's rotations reach the mesh.
            yaw.matrixAutoUpdate=pitch.matrixAutoUpdate=true;
            Object.assign(gun.userData,{yaw,pitch,inverse:new THREE.Quaternion(),local:new THREE.Vector3()});
            return gun;
        });
        if(entity.schedule?.berth?.facing)addMooringShoes(wrapper,variant,entity.schedule.berth.type);
        this.tagTargetable(wrapper, 'ship', entity.id);
        wrapper.userData.baseScale = baseScale;
        wrapper.userData.variant = variant;
        wrapper.userData.lightRadius=hullLightRadius(variant,npcShipScaleForVariant(variant));
        wrapper.userData.fractureBounds=fractureBounds(variant,npcShipScaleForVariant(variant)/baseScale);
        wrapper.userData.engineFlares = flares;
        wrapper.userData.engineColor = engineColor;
        if (entity.matchPilot && (entity.team === 'red' || entity.team === 'blue')) {
            const color = entity.team === 'red' ? '#ff3922' : '#239aff';
            const lamp = new THREE.SpriteMaterial({
                map:this.radialTexture(color, color), blending:THREE.AdditiveBlending, depthWrite:false,
            });
            for (const mount of teamLightPositions(model)) {
                const light = new THREE.Sprite(lamp);
                light.name = 'team-running-light';
                light.position.copy(mount).multiplyScalar(1.015);
                light.scale.setScalar(.85 * npcShipScaleForVariant(variant));
                wrapper.add(light);
            }
        }
        wrapper.userData.emissiveMaterials = emissiveMaterials;
        if(variant==='siege'){
            wrapper.userData.lanceCoils=Array.from({length:6},(_,i)=>emissiveMaterials.find(m=>m.name==='lance_coil_'+i));
        }
        if(variant==='picket'||variant==='siege'){
            wrapper.userData.systemGlow=emissiveMaterials.find(m=>m.name===(variant==='picket'?'emitter_glow':'lance_glow'));
            wrapper.userData.driveGlow=emissiveMaterials.find(m=>m.name===(variant==='picket'?'engine_glow':'exhaust_glow'));
        }
        if(variant==='picket'){
            wrapper.userData.embeddedTurrets=capitalHull(entity).mounts.map(m=>{
                if(m.kind!=='pdc'&&m.kind!=='laser')return null;
                const seat=group.getObjectByName(m.node);
                seat.userData.yaw=seat.getObjectByName(m.node+'_yaw');
                seat.userData.pitch=seat.getObjectByName(m.node+'_pitch');
                seat.userData.yaw.matrixAutoUpdate=seat.userData.pitch.matrixAutoUpdate=true;
                seat.userData.inverse=new THREE.Quaternion();
                seat.userData.local=new THREE.Vector3();
                return seat;
            });
            wrapper.userData.rotor=group.getObjectByName('emitter_rotor');
            wrapper.userData.shell=this.createPicketShell();
            wrapper.add(wrapper.userData.shell);
        }
        wrapper.userData.glb = true;
        if(config.collisionSource||variant==='concord-cruiser'||variant==='concord-frigate'||variant==='concord-battleship'||variant==='concord-carrier'){
            wrapper.userData.capitalExhaust=createCapitalEngineExhaust(variant,this.exhaustResources??=capitalExhaustResources());
            wrapper.add(wrapper.userData.capitalExhaust);
        }
        // The flyby uses presentation hulls until the convoy engages.
        // Leave the large geometry cuts out of the peaceful pass.
        if (!entity.race && !entity.surveyFlyby) (this.wreckFactory??=new ShipWreckFactory()).schedule(wrapper);
        return wrapper;
    }
    markVisibleShipsPresented() {
        // The first flight draw has no elapsed simulation time. Its visible
        // hulls still need the same replacement fade as every subsequent draw.
        for (const mesh of this.shipMeshes.values()) {
            if (mesh.visible) mesh.userData.presented = true;
        }
    }
    priorityTrafficHull(entity) {
        return this.combatHullPriority || entity.hostile || entity.missionId || entity.frigateEncounterId ||
            entity.distressEventId || entity.campaignCombat || entity.tutorialEnemy || entity.tutorialEncounter ||
            entity.explorationGroup || entity.race ||
            entity.faction === 'pirates' || entity.role === 'bounty' || entity.arenaRunEnemy ||
            entity.arenaRunWingman || (this.targetId != null && entity.id === this.targetId);
    }
    // Replace a voxel placeholder with the real hull once its GLB resolves.
    swapShipMesh(entity, voxelMesh, model, variant) {
        if(!entity.race&&model.prepareCombatWreck){model.prepareCombatWreck();return;}
        const resolvedVariant = variant ?? shipVariantForEntity(entity);
        if (GLB_SHIP_CONFIG[resolvedVariant]?.largeAtlas && voxelMesh.userData.presented && voxelMesh.visible && !this.priorityTrafficHull(entity)) {
            // A pilot following a trader can keep it in sight indefinitely.
            // Start the handover while it is still small, allowing for the
            // distance the camera will cover during the 0.4 s crossfade.
            const reach=1000+(this.hullCameraSpeed??0)*.4;
            if (voxelMesh.position.distanceToSquared(this.camera.position)>reach*reach &&
                (this.hullWithinView(voxelMesh.position, 1.3) ||
                 this.hullWithinView(this.tmpPosition.fromArray(entity.position), 1.3))) return;
        }
        const glbMesh = this.createGlbShipMesh(entity, model, GLB_SHIP_CONFIG[resolvedVariant], resolvedVariant);
        glbMesh.position.copy(voxelMesh.position);
        glbMesh.quaternion.copy(voxelMesh.quaternion);
        glbMesh.visible = voxelMesh.visible;
        const old = voxelMesh.userData, data = glbMesh.userData;
        data.jumpReveal = old.jumpReveal;
        data.awaitingGate = old.awaitingGate;
        data.presented = old.presented;
        data.cloudCoverage = old.cloudCoverage;
        data.entryCoverage = old.entryCoverage;
        data.enteredField = old.enteredField;
        glbMesh.presentationActor = entity;
        carryScars(voxelMesh, glbMesh);
        this.dynamicRoot.remove(voxelMesh);
        if (old.presented && voxelMesh.visible && this.scene) {
            data.swapCoverage = 0;
            setCoverage(glbMesh, 0, true);
            this.retireHull(voxelMesh, 'model', glbMesh);
        } else this.disposeObject(voxelMesh);
        this.dynamicRoot.add(glbMesh);
        this.shipMeshes.set(entity.id, glbMesh);
    }
    // GLB ship clones share geometry and textures with the cached model, so
    // release per-ship materials and any uncached flare maps. Shared assets remain
    // alive until renderer shutdown.
    disposeGlbShip(mesh) {
        if (this.deferShaderDisposal(() => this.disposeGlbShip(mesh))) return;
        if(mesh.userData.scorches){
            for(let i=this.effects.length-1;i>=0;i--){
                const effect=this.effects[i];
                if(effect.object.parent===mesh){effect.dispose();this.effects.splice(i,1);}
            }
        }
        const shoes=mesh.getObjectByName('Mooring hardpoints');
        if(shoes){shoes.dispose();shoes.geometry.dispose();}
        mesh.userData.shell?.geometry.dispose();
        mesh.userData.driveLeak?.dispose();
        const ports = mesh.userData.dronePorts ?? mesh.getObjectByName('drone-docking-ports');
        if (ports) { mesh.remove(ports); this.disposeObject(ports); }
        const flareTextures = new Set((mesh.userData.engineFlares ?? []).map(flare => flare.material.map));
        for (const texture of flareTextures)
            if (!texture?.userData?.shared) texture?.dispose();
        const ownedMaterials = new Set();
        mesh.traverse((child) => {
            if (!(child instanceof THREE.Mesh || child instanceof THREE.Sprite))
                return;
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.forEach((material) => { if (material) ownedMaterials.add(material); });
        });
        // A warmed fighter can be the last owner of both the fading and
        // opaque programs. Keep those linked through the reinforcement jump.
        const batch = this.arenaWarmup;
        const retained = batch?.claimed?.has(mesh) && batch.retainedMaterials;
        for (const material of ownedMaterials) if (!material.userData?.shared) {
            if (retained) retained.add(material);
            else material.dispose();
        }
    }
    createPicketShell(){
        const material=createFlightEffectMaterial({
            uniforms:{time:{value:0},strength:{value:1}},
            vertexShader:`varying float edge; varying vec3 local;
                void main(){vec4 p=modelViewMatrix*vec4(position,1.);local=normal;
                    edge=1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));
                    gl_Position=projectionMatrix*p;}`,
            fragmentShader:`uniform float time,strength; varying float edge; varying vec3 local;
                void main(){
                    float shimmer=sin(local.y*22.+time*.65+sin(local.x*8.+local.z*6.));
                    float rim=pow(clamp(edge,0.,1.),5.);
                    float alpha=rim*(gl_FrontFacing?.16:.012)*(.8+.2*shimmer)*strength;
                    gl_FragColor=vec4(.50,.28,.88,alpha);}`,
            side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
        });
        const shell=new THREE.Mesh(new THREE.SphereGeometry(400,32,20),material);
        shell.position.fromArray(capitalHull({variant:'picket'}).mounts[0].localPosition);shell.name='ecm-field';shell.raycast=ignoreRaycast;
        return shell;
    }
    // The moment a worn drive gives out: flash, sparks and chips out of the
    // nozzle, then the persistent leak takes over.
    driveBlowout(mesh, entity) {
        const nozzle = this.shipDamageFx?.nozzle(mesh);
        if (!nozzle) return;
        this.laserFx ??= new LaserFx(this.scene, this.effects);
        const position = this.shipDamageFx.toWorld(mesh, nozzle, new THREE.Vector3());
        const back = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
        driveBlowout(this.laserFx, position.toArray(), back.toArray(), entity.velocity ? [...entity.velocity] : undefined);
    }
    syncCapitalParts(mesh,entity){
        if(mesh.userData.corvetteParts&&entity.capitalMountHull){
            const parts=mesh.userData.corvetteParts,mounts=capitalHull(entity).mounts;
            for(let i=0;i<parts.length;i++)if(parts[i]){
                const health=entity.capitalMountHull[i];
                if(mounts[i].kind==='pod'||mounts[i].kind==='stack'||mounts[i].kind==='rack'){
                    if(health===0 && parts[i].visible)exposeSocket(mesh,mounts[i]);
                    parts[i].visible=health>0;
                }
                else if(!health)setFrigateComponentDamage(parts[i],0,mounts[i].hull);
            }
        }
    }
    // At a system swap the old sky is already gone. Don't create per-ship
    // jump ripples and fading copies that would be discarded on the same tick.
    clearSystemShips() {
        for (const mesh of this.shipMeshes.values()) {
            mesh.removeFromParent();
            if (mesh.userData.glb) this.disposeGlbShip(mesh);
            else this.disposeObject(mesh);
        }
        this.shipMeshes.clear();
        if (this.frigateBatches) this.frigateBatches.length = 0;
    }
    // A departing hull leaves the target map immediately. The effect owns
    // its geometry until its last visible frame, including on scene teardown.
    retireHull(mesh, reason, replacement) {
        const ship = mesh.presentationActor;
        const dispose = () => mesh.userData.glb ? this.disposeGlbShip(mesh) : this.disposeObject(mesh);
        mesh.removeFromParent();
        if (!this.scene || !mesh.visible || !mesh.userData.presented) { dispose(); return; }
        const run = ship?.escortRun ?? ship?.escapeRun ?? ship?.schedule?.run;
        const crossing = reason === 'exit' && run?.aligned && run.along >= 0;
        const jump = reason === 'exit' && !ship?.surveyFlyby && !ship?.tutorialPatrol && !ship?.fieldApproach && !ship?.carrierLaunch && (!ship?.launchOwner || mesh.userData.departureColor) && !ship?.stationDock && this.inJumpView(mesh, ship);
        const duration = reason === 'model' ? .4 : reason === 'destroy' ? .18 : jump ? .55 : 1.1;
        const initial = mesh.userData.coverage ?? 1;
        if (jump) this.spawnShipArrival(mesh, ship, true);
        // Keep a scheduled hull moving through the surface for the last
        // fraction of a second after the sim has retired its centre.
        const drift = crossing ? new THREE.Vector3().fromArray(ship.velocity) : null;
        let age = 0;
        this.scene.add(mesh);
        this.effects.push({object:mesh, hullId:ship?.id, life:duration, maxLife:duration, dispose, update:dt => {
            age += dt;
            const t = Math.min(1, age / duration);
            if (drift) mesh.position.addScaledVector(drift, dt);
            if (replacement) {
                mesh.position.copy(replacement.position);
                mesh.quaternion.copy(replacement.quaternion);
            }
            setCoverage(mesh, initial * (1 - t), true);
        }});
    }
    queueTrafficHull(entity, variant, allowDistantPrefetch) {
        const config = GLB_SHIP_CONFIG[variant];
        if (!config || this.glbShipModels.has(variant)) return;
        if (this.glbShipLoading.has(variant)) {
            // Promote the existing job as soon as a pilot selects or fights
            // this hull. It keeps its original fetch and coverage transition.
            if (this.forecastVariants?.has(variant) && this.priorityTrafficHull(entity))
                this.forecastVariants.delete(variant);
            return;
        }
        if (!this.priorityTrafficHull(entity)) {
            if (config.largeAtlas && this.forecastHeld(variant)) return;
            const camera = this.camera?.position, p = entity.position;
            const distanceSq = camera && p ? (p[0]-camera.x)**2 + (p[1]-camera.y)**2 + (p[2]-camera.z)**2 : 0;
            const reach = entity.capitalClass ? GLB_FETCH_CAPITAL : GLB_FETCH_FIGHTER;
            if (config.largeAtlas) {
                const speed = (this.hullCameraSpeed ?? 0) + (entity.velocity ? Math.hypot(...entity.velocity) : 0);
                const approach = 1000 + speed * 2;
                if (distanceSq > approach**2 &&
                    (distanceSq > reach**2 || !this.hullWithinView(this.tmpPosition.fromArray(p), 2))) {
                    if (allowDistantPrefetch && distanceSq <= LARGE_HULL_PREFETCH_RANGE**2 && !limitModelPrefetch())
                        this.ensureGlbShipModel(variant, true);
                    return;
                }
            } else if (distanceSq >= reach**2) return;
        }
        this.ensureGlbShipModel(variant);
    }
    syncShips(entities, alpha = 0, arrivalTime, dt = 0, weather, allowDistantPrefetch = false, flyby) {
        this.textureUploads?.observe(dt);
        if (this.frigateBatches) this.frigateBatches.length = 0;
        if(this.wreckFactory)this.wreckFactory.budget=this.textureUploads;
        const revision = ++this.shipSyncRevision,exhaustTime=performance.now()*.001;
        let liveCount = 0;
        // Damage smoke advances only on presented frames, so a pause freezes it.
        const damageFx = dt > 0 && this.scene ? (this.shipDamageFx ??= new ShipDamageFx(this.scene, {phone:this.touchDevice || this.isIOS})) : undefined;
        damageFx?.begin(dt, this.camera, this.sunDirection);
        if(damageFx)this.flightLighting?.local?.emit(damageFx);
        const syncShip = (entity) => {
            if (entity.hull <= 0 || entity.jumpPursuit) return;
            let mesh = this.shipMeshes.get(entity.id);
            if (mesh?.userData.syncRevision !== revision) liveCount++;
            const variant = shipVariantForEntity(entity);
            this.queueTrafficHull(entity, variant, allowDistantPrefetch);
            // A race grid can supply an explicit hull variant even though the
            // entity role remains `trader`. Reconcile a changed variant just
            // like a newly spawned entity so a recycled id cannot keep the old
            // hull shape.
            if (mesh && mesh.userData.variant !== variant) {
                this.retireHull(mesh, 'exit');
                this.shipMeshes.delete(entity.id);
                mesh = undefined;
            }
            // A ship that spawned while its hull's fetch was failing still
            // carries the voxel placeholder; once the retried load lands, put
            // the real hull on it instead of waiting for a respawn.
            const painting=!mesh?.userData.glb && FIGHTER_PAINTS[variant] &&
                (mesh?.userData.pendingPaint || this.requestFighterPaint(variant,entity));
            if (mesh && !painting && !mesh.userData.glb && this.glbShipModels.get(variant)) {
                this.swapShipMesh(entity, mesh, this.glbShipModels.get(variant), variant);
                mesh = this.shipMeshes.get(entity.id);
            }
            if (!mesh) mesh = attachShip(this, entity, variant, painting);
            if (mesh.userData.dronePorts === undefined)
                mesh.userData.dronePorts = mesh.getObjectByName('drone-docking-ports') ?? null;
            this.syncDronePorts(mesh.userData.dronePorts, entity.droneFleet, entity, dt);
            mesh.userData.syncRevision = revision;
            mesh.position.fromArray(entity.position);
            if (entity.prevPosition && alpha >= 0) {
                this.tmpPrevPos.set(entity.prevPosition[0], entity.prevPosition[1], entity.prevPosition[2]);
                mesh.position.lerpVectors(this.tmpPrevPos, mesh.position, alpha);
            }
            mesh.quaternion.fromArray(entity.rotation);
            if (entity.prevRotation && alpha >= 0) {
                this.tmpPrevQuat.fromArray(entity.prevRotation);
                this.tmpCurQuat.copy(mesh.quaternion);
                mesh.quaternion.copy(this.tmpPrevQuat).slerp(this.tmpCurQuat, alpha);
            }
            if(entity.capitalClass==='cruiser'&&entity.capitalMountHull&&mesh.userData.glb){
                if(!mesh.userData.cruiserSystems){mesh.userData.cruiserSystems=createCruiserEngineDamage();mesh.add(mesh.userData.cruiserSystems);}
                updateCruiserEngineDamage(mesh.userData.cruiserSystems,entity);
            }
            let intactFittings;
            if(entity.variant==='concord-frigate'&&entity.capitalMountHull&&mesh.userData.glb){
                if(!mesh.userData.frigateSystems){mesh.userData.frigateSystems=createFrigateSystems(entity.id,true);mesh.add(mesh.userData.frigateSystems);}
                if(updateFrigateSystems(mesh.userData.frigateSystems,entity))intactFittings=mesh.userData.frigateSystems;
            }
            this.syncCapitalParts(mesh,entity);

            const damage = 1 - entity.hull / entity.maxHull;
            const baseScale = Number(mesh.userData.baseScale ?? 1);
            // Rigid hulls keep a fixed scale. Engine effects carry the animation.
            mesh.scale.setScalar(entity.matchPilot ? baseScale / npcShipScaleForVariant(variant) : baseScale);
            const data = mesh.userData;
            // The pursuit reuses the visible mesh and id. Warm breakup
            // exactly once when that same hull becomes a combatant.
            if(entity.tutorialPatrol && mesh.presentationActor?.surveyFlyby && data.glb)
                (this.wreckFactory??=new ShipWreckFactory()).schedule(mesh);
            mesh.presentationActor = entity;
            const first = !data.presented && (dt > 0 || arrivalTime !== undefined);
            if (first) data.presented = true;
            const cue = arrivalTime !== undefined && takeShipJumpArrival(entity, arrivalTime);
            const schedule = entity.schedule ?? entity.convoyLeader?.schedule;
            const flight = schedule?.gate && !schedule.patrol;
            // Staged departures begin behind the aperture. Reveal each hull
            // at its own crossing, including escorts trailing the leader.
            if (first && flight && !schedule.incoming) data.awaitingGate = true;
            if (data.awaitingGate && flight) {
                const {outward,position} = schedule.berth;
                const side = (mesh.position.x-position[0])*outward[0] +
                    (mesh.position.y-position[1])*outward[1] + (mesh.position.z-position[2])*outward[2];
                if (side >= 0) {
                    if (!first) data.jumpReveal = this.spawnShipArrival(mesh,entity);
                    data.awaitingGate = false;
                }
            } else data.awaitingGate = false;
            const physical = entity.fieldApproach || entity.surveyFlyby || entity.tutorialPatrol || entity.lighter || entity.carrierLaunch || entity.launchOwner || entity.stationDock || entity.race;
            if (!flight && (cue || (first && arrivalTime !== undefined && !physical)))
                data.jumpReveal = this.spawnShipArrival(mesh, entity, false, cue && entity.careerJump);
            if (first) data.entryCoverage = 0;
            data.entryCoverage = approachCoverage(data.entryCoverage ?? 1, data.awaitingGate ? 0 : 1, dt / (data.jumpReveal ? .38 : 1.1));
            if (data.swapCoverage !== undefined)
                data.swapCoverage = approachCoverage(data.swapCoverage, 1, dt / .4);
            const weatherHere = this.activeInstanceId === 'thunderhead-deck' || this.systemId === 'sidereal' && this.veil?.visible;
            if (weatherHere || data.cloudCoverage < 1) {
                data.weatherSampleIn = (data.weatherSampleIn ?? 0) - dt;
                if (data.weatherSampleIn <= 0 || data.weatherSite !== this.activeInstanceId || !weatherHere) {
                    data.weatherTarget = weatherHere ? cloudTransmission(this,entity,mesh.position) : 1;
                    data.weatherSampleIn = .1;
                    data.weatherSite = this.activeInstanceId;
                }
                data.cloudCoverage = first ? data.weatherTarget :
                    approachCoverage(data.cloudCoverage ?? 1,data.weatherTarget,dt / .3);
            }
            if (data.jumpReveal) {
                data.jumpReveal.object.position.copy(mesh.position);
                data.jumpReveal.object.quaternion.copy(mesh.quaternion);
                data.jumpReveal.transmission = data.cloudCoverage ?? 1;
                data.jumpReveal.object.visible = data.jumpReveal.transmission > 0;
                mesh.translateZ(data.jumpReveal.offset);
                if (data.jumpReveal.done) data.jumpReveal = undefined;
            }
            // The volume pass covers hulls in gas per pixel. The CPU estimate
            // only fades what draws over the gas: jump ripples and plumes.
            // Inbound fighters and the passing column fly out of the haze
            // under power. Radar may see them before individual hulls resolve.
            let hullCoverage = data.entryCoverage * (data.swapCoverage ?? 1);
            if(entity.surveyFlyby || entity.fieldApproach){
                const range=this.camera.position.distanceTo(mesh.position);
                if(range<=1100)data.enteredField=true;
                // Large hulls emerge sooner in haze, still reaching full coverage
                // at the same distance. Preserve the departure fade on every hull.
                const limit=data.enteredField?2700:entity.capitalClass?1850:1500;
                const span=data.enteredField?400:limit-1100;
                hullCoverage*=Math.min(1,Math.max(0,(limit-range)/span));
            }
            const coverage = hullCoverage * (data.cloudCoverage ?? 1);
            mesh.visible = hullCoverage > .01;
            setCoverage(mesh, hullCoverage, true);
            // Passing alongside the 226-unit hull, cull the far fittings
            // separately and keep the original close-up panel transforms.
            if (intactFittings && hullCoverage === 1 && this.camera.position.distanceToSquared(mesh.position) > 160 ** 2)
                (this.frigateBatches ??= []).push(intactFittings);
            const drive=engineOutput(data,entity,dt);
            const field=this.flightLighting;
            const day=(field?.lightAt(mesh.position)??1)*(field?.local?.atHull(mesh,dt)??1);
            const fighter=NPC_FIGHTER_VARIANTS.has(variant) || variant==='blade' || Boolean(FIGHTER_PAINTS[variant]);
            if(fighter && this.flightLighting)
                fighterLight(mesh,entity,this.camera.position,this.flightLighting,dt,!this.reducedHyperdriveMotion && !this.reducedDamageEffects);
            closePass(mesh,entity,this.camera?.position,dt,!this.reducedHyperdriveMotion && !this.reducedDamageEffects &&
                !data.jumpReveal && this.hyperdriveFxState==='none' && field?.local?.active);
            const clarity=(data.readability??0)+.42*data.passLight;
            if(data.capitalExhaust)updateCapitalEngineExhaust(data.capitalExhaust,entity,exhaustTime,coverage,
                drive+.42*data.closeWash*(1-drive));
            if(damageFx&&damageFx.syncShip(mesh,entity,coverage)&&mesh.visible)this.driveBlowout(mesh,entity);
            const emissiveIntensity = entity.race ? 0.24 + damage * 0.12 : entity.hostile ? 0.18 + damage * 0.28 : damage * 0.12;
            const emissiveMaterials = mesh.userData.emissiveMaterials;
            if (emissiveMaterials) {
                if (data.glb) balanceShipPaint(mesh, emissiveMaterials, this.systemId);
                // A shut-down hull has no power for its lamps. On an abandoned
                // one the reserve cell still catches now and then.
                const power = entity.derelict ? derelictLamp(entity.derelictAge, data.derelictSeed ??= derelictSeed(entity.id))
                    : entity.poweredDown ? 0 : 1;
                if (entity.derelict && !data.vacated) {
                    for (const material of emissiveMaterials) vacateCanopy(material);
                    data.vacated = true;
                }
                for (let i=0; i<emissiveMaterials.length; i++) {
                    const material=emissiveMaterials[i];
                    lightHullPaint(material,day,clarity,data.glint??0);
                    material.emissiveIntensity = Math.max(power * (material.userData.minimumEmissiveIntensity ?? 0), entity.capitalClass==='cruiser'&&material.emissiveMap?Math.max(.7,emissiveIntensity):emissiveIntensity);
                }
            }
            const rotor=mesh.userData.rotor;
            if(rotor&&entity.rotorAngle!==undefined){
                rotor.rotation.y=entity.capitalMountHull[0]>0?
                    entity.prevRotorAngle+(entity.rotorAngle-entity.prevRotorAngle)*alpha:entity.rotorAngle;
                rotor.rotation.order='YXZ';
                rotor.rotation.x=picketDishTilt(entity);
                rotor.updateMatrix();
            }
            const coils=mesh.userData.lanceCoils;
            if(coils){
                const lit=entity.capitalMountHull?.[0]>0 ? entity.lanceCoils??0 : 0;
                for(let i=0;i<coils.length;i++)coils[i].emissiveIntensity=i<lit?(lit===6?8:3):0;
            }
            if(mesh.userData.systemGlow){
                mesh.userData.systemGlow.emissiveIntensity=variant==='siege'?(entity.lanceGlow??0)*5:
                    entity.capitalMountHull?.[0]>0?.65:0;
            }
            if(mesh.userData.driveGlow)mesh.userData.driveGlow.emissiveIntensity=(entity.engineThrust??1)*(.35+drive*1.3);
            const shell=mesh.userData.shell;
            if(shell){
                if(entity.capitalMountHull?.[0]>0)shell.userData.collapse=undefined;
                else if(shell.userData.collapse===undefined)shell.userData.collapse=shell.userData.wasOnline?exhaustTime:exhaustTime-1;
                const fraction=shell.userData.collapse===undefined?1:Math.max(0,1-(exhaustTime-shell.userData.collapse));
                shell.visible=fraction>0;shell.scale.setScalar(fraction);
                shell.material.uniforms.time.value=exhaustTime;shell.material.uniforms.strength.value=fraction*coverage;
                shell.userData.wasOnline=entity.capitalMountHull?.[0]>0;
            }
            const rimMaterial = mesh.userData.rimMaterial;
            if (rimMaterial?.uniforms) {
                rimMaterial.uniforms.uIntensity.value = (entity.hostile ? 0.7 + damage * 0.2 : 0.62) * coverage;
            }
            if(entity.crippled){
                const leak=mesh.userData.driveLeak??=createDriveLeak(mesh);
                leak.object.material.uniforms.time.value=exhaustTime%300;
                // Nobody feeds the fire on an empty hull. It starves in place.
                if(entity.derelict){
                    const left=Math.max(0,1-(entity.derelictAge??0)/EMBER_SECONDS);
                    leak.object.visible=left>0;
                    leak.object.material.uniforms.power.value=left;
                }
            }
            syncEngineFlares(mesh, entity, this.camera, coverage, drive, exhaustTime);
        };
        entities.forEach(syncShip);
        flyby?.forEach(syncShip);
        const loss = this.pilotLoss;
        if (damageFx && loss?.outside && loss.hull) damageFx.syncShip(loss.hull,loss.ship,1);
        if(damageFx && this.pickupFx)this.pickupFx.update(dt,damageFx);
        syncSurveyMarkers(this,damageFx);
        damageFx?.end();
        // Every current ID is in the map now. An equal-count replacement
        // leaves an extra old entry until this sweep removes it.
        if (this.shipMeshes.size > liveCount) {
            for (const [key, mesh] of this.shipMeshes) {
                if (mesh.userData.syncRevision === revision) continue;
                this.retireHull(mesh, mesh.userData.destroyed ? 'destroy' : 'exit');
                this.shipMeshes.delete(key);
            }
        }
        this.syncTurretAttachments(alpha);
    }
    syncTurretAttachments(alpha = 1) {
        for(const mesh of this.turretMeshes?.values()??[]){
            const a=mesh.userData.attachment;if(!a)continue;
            const hull=this.shipMeshes.get(a.ownerId);
            if(!hull||!hull.visible){mesh.visible=false;continue;}
            a.presented=true;
            mesh.position.copy(a.position).applyQuaternion(hull.quaternion).add(hull.position);
            mesh.quaternion.copy(hull.quaternion);
            if(a.surfaceRotation)mesh.quaternion.multiply(a.surfaceRotation);
            else if(a.axis===0)mesh.rotateZ(-a.side*Math.PI/2);else if(a.side<0)mesh.rotateX(Math.PI);
            const direction=a.renderDirection.copy(a.previousDirection).lerp(a.direction,Math.max(0,Math.min(1,alpha))).normalize().applyQuaternion(hull.quaternion);
            const local=mesh.userData.local.copy(direction).applyQuaternion(mesh.userData.inverse.copy(mesh.quaternion).invert());
            mesh.userData.yaw.rotation.y=Math.atan2(-local.x,-local.z);
            mesh.userData.pitch.rotation.x=Math.atan2(local.y,Math.hypot(local.x,local.z));
            mesh.visible=true;
            setCoverage(mesh,hull.userData.coverage ?? 1,true);
        }
        for(const [id,glow] of this.capitalCharges??[]){
            const hull=this.shipMeshes.get(glow.userData.ownerId);
            if(!hull?.visible){this.removeCapitalCharge(id,glow);continue;}
            const a=glow.userData.attachment;
            if(a)glow.position.copy(a.position).applyQuaternion(hull.quaternion).add(hull.position);
        }
    }
    createDronePorts(hullId) {
        const group=new THREE.Group();group.name='drone-docking-ports';group.userData.hullId=hullId;
        group.userData.dockVisuals=new Map();return group;
    }
    syncDronePorts(ports, fleet, actor, dt = 1/60) {
        if(!ports)return;
        const hull=FLEET_EQUIPMENT[ports.userData.hullId];if(!hull)return;
        const ids=actor?.npcDrones?.context.unitIds;
        if(ids&&ports.userData.unitCount!==ids.length){ports.userData.unitCount=ids.length;ports.userData.npcBays=ids.map(id=>({mode:fleet?.unitsById?.[id]?.type,unitIds:[id]}));}
        const bays=ids?ports.userData.npcBays:actor?.outfitting?.loadouts?.[actor.shipId]?.droneBays;
        const revision=ports.userData.revision=(ports.userData.revision??0)+1;
        for(let bay=0;bay<(bays?.length??0);bay++)for(let slot=0;slot<(bays[bay].unitIds?.length??0);slot++) {
            const id=bays[bay].unitIds[slot],unit=fleet?.unitsById?.[id];if(!unit||unit.hull<=0)continue;
            let visual=ports.userData.dockVisuals.get(id);
            if(unit.state!=='stowed'){
                if(visual){
                    visual.revision=revision;
                    const coverage=approachCoverage(visual.root.userData.coverage??1,0,dt/.4);
                    setCoverage(visual.root,coverage);visual.root.visible=coverage>0;visual.pad.visible=false;
                }
                continue;
            }
            const dock=droneDock(ports.userData.hullId,unit.type,bay,slot);if(!dock)continue;
            if(!visual){
                visual=this.createDroneVisual(unit);ports.add(visual.root);ports.userData.dockVisuals.set(id,visual);
                visual.root.position.fromArray(dock.position);
                visual.root.quaternion.copy(droneDockRotation(dock.normal));
                visual.engine.visible=false;visual.beam.visible=false;visual.lamp.visible=false;
                const pad=new THREE.Mesh(new THREE.BoxGeometry(.64,.045,.92),new THREE.MeshStandardMaterial({color:0x273743,metalness:.65,roughness:.6}));
                pad.position.fromArray(dock.point);pad.quaternion.copy(visual.root.quaternion);pad.raycast=ignoreRaycast;
                ports.add(pad);visual.pad=pad;
            }
            if(!visual.revision)setCoverage(visual.root,0);
            visual.revision=revision;
            const coverage=approachCoverage(visual.root.userData.coverage??1,1,dt/.4);
            setCoverage(visual.root,coverage);visual.root.visible=coverage>0;visual.pad.visible=true;
        }
        for(const[id,v]of ports.userData.dockVisuals)if(v.revision!==revision) {
            const coverage=approachCoverage(v.root.userData.coverage??1,0,dt/.4);
            if(v.root.visible && coverage>0){setCoverage(v.root,coverage);continue;}
            ports.remove(v.root,v.pad);this.disposeObject(v.root);this.disposeObject(v.pad);ports.userData.dockVisuals.delete(id);
        }
    }
    createDroneVisual(unit) {
        const pdc = unit.type === 'pdc';
        const color = unit.type === 'repair' ? 0x68ffb0 : pdc ? 0x69e4f2 : 0xffd05c;
        const root = new THREE.Group();
        root.name = `drone:${unit.id}`;
        // Distinct outlines stay legible without labels: miners have two
        // forward cutting arms; PDCs have broad vanes and twin gun barrels.
        const part = (x, y, z, sx, sy, sz, accent = false) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz),
                new THREE.MeshStandardMaterial({ color: accent ? color : 0x586477,
                    emissive: color, emissiveIntensity: accent ? 0.55 : 0.08, roughness: 0.55, metalness: 0.65 }));
            mesh.position.set(x, y, z);
            root.add(mesh);
            return mesh;
        };
        part(0, 0, 0, pdc ? 1.25 : 0.9, 0.6, 1.25);
        part(0, 0.34, -0.12, 0.45, 0.18, 0.65, true);
        for (let side = -1; side <= 1; side += 2) {
            part(side * (pdc ? 0.9 : 0.65), 0, pdc ? 0.15 : -0.6,
                pdc ? 0.85 : 0.2, 0.18, pdc ? 0.8 : 1.55, true);
            if (pdc) part(side * 0.32, 0.16, -0.95, 0.13, 0.13, 1.4);
        }
        const engine = new THREE.Group();
        const flareTexture = this.radialTexture('#c2f5ff', '#55bde8');
        for (const side of [-1, 1]) {
            const flare = new THREE.Sprite(new THREE.SpriteMaterial({map: flareTexture,
                transparent: true, opacity: .65, blending: THREE.AdditiveBlending, depthWrite: false}));
            flare.position.set(side * (pdc ? .55 : .43) * 1.15, -.06 * 1.15, .74 * 1.15);
            flare.scale.setScalar(.65);
            engine.add(flare);
        }
        root.add(engine);
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.18),
            new THREE.MeshBasicMaterial({ color }));
        lamp.position.set(0, 0, -0.85);
        root.add(lamp);
        root.traverse(object => { object.raycast = ignoreRaycast; });
        const beam = new THREE.Group(); // Retained as an inert handle for drone reconciliation.
        beam.name = `drone-beam:${unit.id}`;
        beam.raycast = ignoreRaycast;
        beam.visible = false;
        this.dynamicRoot.add(root, beam);
        this.droneModels ??= new Map();
        const kind = pdc ? 'combat' : 'mining';
        if (!this.droneModels.has(kind)) this.droneModels.set(kind,
            loadGlb(`assets/models/drones/${kind}-drone.glb`).then(model => {
                if (this.disposed) { this.disposeObject(model); return null; }
                return model;
            }).catch(error => { console.warn('Drone model unavailable', error); return null; }));
        const ready=this.droneModels.get(kind).then(template => {
            if (!template || this.disposed || !root.parent) return;
            const proxy = new THREE.Group();
            for (const child of [...root.children]) if (child !== engine && child !== lamp && child !== root.userData.miningDebris && child !== root.userData.repairSparks) {
                proxy.add(child);
            }
            const model = template.clone(true);
            model.traverse(o => { if(o.isMesh) {o.geometry=o.geometry.clone();o.material=o.material.clone();o.raycast=ignoreRaycast;} });
            if (unit.type === 'repair') {
                model.traverse(o => { if (!o.isMesh) return;
                    if (o.material.color) o.material.color.lerp(new THREE.Color(color), .25);
                });
            }
            model.scale.setScalar(1.15); root.add(model); lamp.visible=false;
            if(root.visible && proxy.children.length && this.effects){
                root.add(proxy);
                const clock=new THREE.Group(),life=.4;
                let age=0;
                setCoverage(model,0);
                this.effects.push({object:clock,life,maxLife:life,update:dt=>{
                    age+=dt;const fraction=Math.min(1,age/life),coverage=root.userData.coverage??1;
                    setCoverage(proxy,(1-fraction)*coverage);setCoverage(model,fraction*coverage);
                },dispose:()=>{proxy.removeFromParent();this.disposeObject(proxy);}});
            } else this.disposeObject(proxy);
            root.fadeMaterials=undefined;
            root.userData.newDroneModel=true;
        });
        return { root, beam, engine, lamp, type: unit.type, revision: 0, glow: .2, ready };
    }
    // Call with save.player.droneFleet and the live miningDroneContext (not
    // miningDroneHud(), which copies arrays). workPoint is a Point or tuple.
    // Missing/stowed/destroyed units retire on this same reconciliation pass.
    syncDrones(fleet, miningContext, alpha = 1, player, dt = 1/60) {
        const units = fleet?.unitsById;
        const revision = ++this.droneSyncRevision;
        const now = performance.now() * 0.009;
        if (units) for (const id in units) {
            const unit = units[id];
            if (!unit || !unit.position || unit.hull <= 0 || unit.state === 'destroyed'
                || !['mining','pdc','repair'].includes(unit.type)) continue;
            let visual = this.droneVisuals[id];
            if (visual && visual.type !== unit.type) {
                this.removeDroneVisual(id,true);
                visual = undefined;
            }
            // A delivery briefly stows both miners. Disposing their materials
            // here released the last shader references, forcing a driver link
            // on every next trip. Keep one hidden visual per installed unit.
            if(unit.state==='stowed'){
                const own=!unit.ownerId||unit.ownerId==='player',bays=player?.outfitting?.loadouts?.[player.shipId]?.droneBays;
                if(own&&bays&&!bays.some(bay=>bay.unitIds.includes(id)))continue;
                if(visual){
                    visual.revision=revision;
                    const coverage=approachCoverage(visual.root.userData.coverage ?? 1,0,dt/.55);
                    setCoverage(visual.root,coverage);
                    visual.root.visible=coverage>0;visual.beam.visible=false;
                }
                continue;
            }
            if (!visual) {
                visual = this.droneVisuals[id] = this.createDroneVisual(unit);
                setCoverage(visual.root,0);
                if (unit.targetable) this.tagTargetable(visual.root, 'drone', id);
            }
            visual.revision = revision;
            const root = visual.root;
            root.position.fromArray(unit.position);
            if (unit.prevPosition && alpha < 1) {
                this.dronePrevPosition.fromArray(unit.prevPosition);
                root.position.lerpVectors(this.dronePrevPosition, root.position, alpha);
            }
            if (unit.rotation) root.quaternion.fromArray(unit.rotation);
            else root.quaternion.identity();
            if (unit.prevRotation && alpha < 1) {
                this.dronePrevRotation.fromArray(unit.prevRotation);
                root.quaternion.slerp(this.dronePrevRotation, 1 - alpha);
            }
            const working = unit.type === 'mining' && unit.state === 'mining';
            // The exterior hull is omitted in cockpit view. Hide our own close
            // bay traffic inside that otherwise invisible hull/camera envelope.
            // External review cameras and NPC drones must remain visible.
            const ownDrone = !unit.ownerId || unit.ownerId === 'player';
            const target = player && this.cockpit?.visible && ownDrone
                ? THREE.MathUtils.smoothstep(root.position.distanceTo(this.camera.position),4,8) : 1;
            const coverage = approachCoverage(root.userData.coverage ?? 1,target,dt/.55);
            root.visible = coverage > 0;
            this.updateMiningDebris(root, working, now / 9);
            this.updateRepairSparks(root, unit.repairing === true, now / 9);

            visual.engine.visible = !working && !unit.repairAttached;
            visual.glow += ((working ? .1 : .18 + .82 * (unit.thrust ?? 0)) - visual.glow) * .15;
            for (const flare of visual.engine.children) {
                flare.material.opacity = (.18 + .62 * visual.glow) * coverage;
                flare.scale.setScalar(.35 + .55 * visual.glow);
            }
            setCoverage(root,coverage);
            visual.lamp.scale.setScalar(working ? 1.2 + Math.sin(now) * 0.2 : unit.payload ? 1.4 : 0.8);
            // Surface contact replaces the former stand-off mining beam.
            visual.beam.visible = false;

        }
        for (const id in this.droneVisuals)
            if (this.droneVisuals[id].revision !== revision) {
                const root=this.droneVisuals[id].root;
                const coverage=approachCoverage(root.userData.coverage ?? 1,0,dt/.35);
                if (coverage > 0 && root.visible) setCoverage(root,coverage);
                else this.removeDroneVisual(id);
            }
    }
    updateMiningDebris(root, working, time) {
        let dust = root.userData.miningDebris;
        if (!working) {
            root.userData.miningDebrisStarted = undefined;
            if (dust) dust.visible = false;
            return;
        }
        root.userData.miningDebrisStarted ??= time;
        const elapsed = Math.max(0, time - root.userData.miningDebrisStarted - 0.3);
        const buildup = Math.min(1, elapsed / 0.6);
        if (buildup <= 0) {
            if (dust) dust.visible = false;
            return;
        }
        if (!dust) {
            // One small draw call per active miner, no particles or materials
            // allocated during updates. Local +Y points away from the rock.
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3).setUsage(THREE.DynamicDrawUsage));
            dust = new THREE.Points(geometry, new THREE.PointsMaterial({
                color: 0xb6a487, size: 0.22, transparent: true, opacity: 0.6,
                depthWrite: false, sizeAttenuation: true,
            }));
            dust.frustumCulled = false;
            dust.raycast = ignoreRaycast;
            root.userData.miningDebris = dust;
            root.add(dust);
        }
        dust.visible = true;
        dust.material.opacity = 0.6 * buildup;
        dust.geometry.setDrawRange(0, Math.ceil(24 * buildup));
        const attribute = dust.geometry.attributes.position;
        for (let i=0;i<24;i++) {
            const age=((elapsed * .8 + i / 24) % 1) * buildup;
            const angle=i * 2.399963229728653;
            const radius=.45 + age * (1.4 + (i % 4) * .22);
            attribute.setXYZ(i, Math.cos(angle)*radius, -.65 + age*(.65+(i%5)*.23), Math.sin(angle)*radius);
        }
        attribute.needsUpdate = true;
    }
    updateRepairSparks(root, working, time) {
        let sparks = root.userData.repairSparks;
        if (!working) { if (sparks) sparks.visible=false; return; }
        if (!sparks) {
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24*2*3),3).setUsage(THREE.DynamicDrawUsage));
            geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(24*2*3),3).setUsage(THREE.DynamicDrawUsage));
            sparks = new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,
                blending:THREE.AdditiveBlending,depthWrite:false,opacity:.95}));
            sparks.frustumCulled=false; sparks.raycast=ignoreRaycast;
            root.userData.repairSparks=sparks; root.add(sparks);
        }
        sparks.visible=true;
        const positions=sparks.geometry.attributes.position,colors=sparks.geometry.attributes.color;
        // Short ballistic streaks from the belly contact, outward along the hull.
        for(let i=0;i<24;i++) {
            const age=(time*2.8+i*.61803398875)%1,angle=i*2.39996323;
            const speed=.8+(i%5)*.23,brightness=(1-age)*(1-age);
            for(let end=0;end<2;end++) {
                const a=Math.max(0,age-end*.055),radius=.55+a*speed;
                positions.setXYZ(i*2+end,Math.cos(angle)*radius,-.63+a*.3+a*a*.25,Math.sin(angle)*radius);
                colors.setXYZ(i*2+end,brightness,brightness*(.5+.4*(1-age)),brightness*.16);
            }
        }
        positions.needsUpdate=true;colors.needsUpdate=true;
    }
    removeDroneVisual(id, changingModel = false) {
        const visual = this.droneVisuals[id];
        if (!visual) return;
        this.dynamicRoot.remove(visual.root, visual.beam);
        if(changingModel && visual.root.visible && this.scene){
            const root=visual.root,start=root.userData.coverage??1;
            this.scene.add(root);
            let age=0;
            this.effects.push({object:root,life:.4,maxLife:.4,update:dt=>{
                age+=dt;setCoverage(root,start*Math.max(0,1-age/.4));
            },dispose:()=>this.disposeObject(root)});
        } else this.disposeObject(visual.root);
        this.disposeObject(visual.beam);
        delete this.droneVisuals[id];
    }
    clearDrones() {
        for (const id in this.droneVisuals) this.removeDroneVisual(id);
    }
    retireProjectileMesh(mesh) {
        mesh.layers.enable(0);
        this.dynamicRoot.remove(mesh);
        // Keep a bounded stock of inactive visuals. Their GPU buffers/materials
        // survive between salvos instead of being destroyed for every round.
        const key = mesh.userData.projectilePoolKey;
        const pools = this.projectilePools ??= new Map();
        const pool = pools.get(key) ?? [];
        if (pool.length < 12 && (this.pooledProjectileCount ?? 0) < 96) {
            if (!pools.has(key)) pools.set(key, pool);
            pool.push(mesh);
            this.pooledProjectileCount = (this.pooledProjectileCount ?? 0) + 1;
        } else this.disposeObject(mesh);
    }
    clearProjectilePools() {
        for (const pool of this.projectilePools?.values() ?? [])
            for (const mesh of pool) this.disposeObject(mesh);
        this.projectilePools?.clear();
        this.pooledProjectileCount = 0;
    }
    takeProjectileMesh(projectile) {
        const key=projectilePoolKey(projectile);
        const mesh = this.projectilePools?.get(key)?.pop();
        if (mesh) {
            this.pooledProjectileCount--;
            mesh.scale.setScalar(1);
            mesh.quaternion.identity();
        }
        return mesh;
    }
    createProjectileMesh(projectile, instanced = false) {
        // Projectile visuals live in laserFx.js, shared with the FX review.
        this.laserFx ??= new LaserFx(this.scene, this.effects);
        this.laserFx.batchRounds = true;
        return this.laserFx.projectileFor(projectile, instanced);
    }
    updateRoundBatches(kind, sources, part = -1) {
        // Keep each head sprite in the sorted transparent pass. Ordinary
        // rounds are meshes, laser bolts have two shared meshes in a group.
        const batch = this.laserFx?.roundBatches?.get(kind);
        if (!batch) return;
        if (sources.length < 6) {
            batch.visible = false;
            for (const mesh of sources) (part < 0 ? mesh : mesh.children[part]).layers.enable(0);
            return;
        }
        if (sources.length > batch.instanceMatrix.count) {
            batch.dispose();
            const capacity = 2 ** Math.ceil(Math.log2(sources.length));
            batch.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 16), 16);
            batch.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
            batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            batch.instanceColor.setUsage(THREE.DynamicDrawUsage);
        }
        if (batch.parent !== this.dynamicRoot) this.dynamicRoot.add(batch);
        // Keep translations camera-relative before converting to float32.
        batch.position.copy(this.camera?.position ?? sources[0].position);
        const offset = this.tmpRoundPosition ??= new THREE.Vector3();
        const transform = this.tmpRoundMatrix ??= new THREE.Matrix4();
        let count = 0;
        for (const mesh of sources) {
            // A slot can be superseded during this same sync.
            if (mesh.parent !== this.dynamicRoot) continue;
            offset.copy(mesh.position).sub(batch.position);
            transform.compose(offset, mesh.quaternion, mesh.scale);
            if(batch.userData.boltRotation)transform.multiply(batch.userData.boltRotation);
            batch.setMatrixAt(count, transform);
            const source=part < 0 ? mesh : mesh.children[part];
            batch.setColorAt(count, source.material.color);
            source.layers.disable(0);
            count++;
        }
        batch.count = count;
        batch.visible = count > 0;
        if (count) {
            batch.computeBoundingSphere();
            markAttributeSpan(batch.instanceMatrix, 0, count * 16);
            markAttributeSpan(batch.instanceColor, 0, count * 3);
        }
    }
    syncProjectiles(projectiles, store, alpha = 0) {
        const revision = ++this.projectileSyncRevision;
        let liveCount = 0;
        const ripperCores = this.ripperCores ??= [];
        const pdcCores = this.pdcCores ??= [];
        const bolts = this.laserBolts ??= [];
        ripperCores.length = pdcCores.length = bolts.length = 0;
        const pos = store.pos;
        const vel = store.vel;
        const prevPos = store.prevPos;
        projectiles.forEach((projectile) => {
            let mesh = this.projectileMeshes.get(projectile.slot);
            if (mesh?.userData.syncRevision !== revision) liveCount++;
            if (mesh && (mesh.userData.projectileKind !== projectile.kind || mesh.userData.projectileFaction !== projectile.faction || mesh.userData.projectileLauncher !== projectile.launcherId || mesh.userData.projectileTint !== projectile.tint)) {
                this.retireProjectileMesh(mesh);
                this.projectileMeshes.delete(projectile.slot);
                mesh = undefined;
            }
            if (!mesh) {
                mesh = this.takeProjectileMesh(projectile) ?? this.createProjectileMesh(projectile);
                this.dynamicRoot.add(mesh);
                mesh.userData.projectileKind = projectile.kind;
                mesh.userData.projectileFaction = projectile.faction;
                mesh.userData.projectileLauncher = projectile.launcherId;
                mesh.userData.projectileTint = projectile.tint;
                mesh.userData.projectilePoolKey=projectilePoolKey(projectile);
                this.projectileMeshes.set(projectile.slot, mesh);
            }
            const i = projectile.slot * 3;
            if (mesh.userData.syncRevision !== revision) {
                if (projectile.kind === 'ripper') ripperCores.push(mesh);
                else if (projectile.kind === 'pdc') pdcCores.push(mesh);
                else if (projectile.kind === 'laser') bolts.push(mesh);
            }
            mesh.userData.syncRevision = revision;
            mesh.position.set(pos[i], pos[i + 1], pos[i + 2]);
            if (alpha > 0) {
                this.tmpPrevPos.set(prevPos[i], prevPos[i + 1], prevPos[i + 2]);
                mesh.position.lerpVectors(this.tmpPrevPos, mesh.position, alpha);
            }
            if (vel[i] || vel[i + 1] || vel[i + 2]) {
                this.forward.set(vel[i], vel[i + 1], vel[i + 2]).normalize();
                this.tmpQuaternion.setFromUnitVectors(NEG_Z, this.forward);
                mesh.quaternion.copy(this.tmpQuaternion);
            }
            if ((projectile.kind === 'laser' || projectile.kind === 'gauss') && this.laserFx) {
                // Close tracers shrink so a bolt crossing the camera doesn't
                // paint a screen-filling wash (allocation-free, see laserFx.js).
                // The magrail's long tracer is the worst close-pass offender —
                // it gets the same treatment.
                this.laserFx.attenuate(mesh, this.camera.position);
                if (projectile.visualScale)
                    mesh.scale.multiplyScalar(projectile.visualScale);
            }
            if (projectile.kind === 'missile' && this.laserFx) {
                // Same treatment for missiles: the plume must not wash the
                // frame when one crosses the camera's own space.
                const exhaust = mesh.getObjectByName('ordnance-exhaust');
                if (exhaust) this.laserFx.attenuate(mesh, this.camera.position, exhaust.scale, false);
            }
            if(projectile.kind==='ion' || projectile.kind==='mortar') {
                const halo=mesh.children[0];
                if(halo)halo.material.rotation=this.skyTime*(projectile.kind==='ion'?2.8:.45)+projectile.slot;
            }
            if (projectile.kind === 'missile') {
                // Exhaust flicker: the engine plume strobes while the motor
                // burns. No smoke trail — there is no atmosphere out here to
                // suspend one (user report); the hot plume is the whole trail.
                if(projectile.launcherId==='flak')
                    mesh.getObjectByName('flak-trail').material.uniforms.age.value=projectile.flightTime-projectile.life;
                const plume = mesh.getObjectByName('plume');
                if (plume)
                    plume.material.opacity = 0.35 + Math.sin(this.skyTime * 47 + projectile.slot * 3.3) * 0.08;
            }
        });
        this.updateRoundBatches('ripper', ripperCores);
        this.updateRoundBatches('pdc', pdcCores);
        this.updateRoundBatches('laser', bolts, 0);
        this.updateRoundBatches('laser-streak', bolts, 1);
        if (this.projectileMeshes.size === liveCount) return;
        for (const [key, mesh] of this.projectileMeshes) {
            if (mesh.userData.syncRevision !== revision) {
                this.retireProjectileMesh(mesh);
                this.projectileMeshes.delete(key);
            }
        }
    }
    preparePickupFx() {
        this.laserFx ??= new LaserFx(this.scene,this.effects);
        return this.pickupFx ??= new PickupFx(this.scene,this.laserFx,this.touchDevice||this.isIOS);
    }
    jettisonCanopy(point,ship,width) {
        this.preparePickupFx().eject(point,ship,width);
    }
    ventCargo(point,velocity) {
        this.preparePickupFx().vent(point,velocity);
    }
    // Retire the lock immediately. Let projections fade and keep physical
    // relays in view until the pilot has flown past them.
    leaveSideBeacon(pickup) {
        const mesh=this.pickupMeshes.get(pickup.slot);
        if(!mesh || mesh.userData.targetId!==pickup.id)return;
        this.clearSideBeacon();
        this.pickupMeshes.delete(pickup.slot);
        delete mesh.userData.targetId;
        if(pickup.lead==='lap'){
            paintCourseGate(mesh.children[1],0x53e6c8,0);
            mesh.userData.fadeUntil=this.skyTime+.35;
        }
        this.recentSideBeacon=mesh;
    }
    clearSideBeacon() {
        if(!this.recentSideBeacon)return;
        this.recentSideBeacon.removeFromParent();
        this.disposeObject(this.recentSideBeacon);
        this.recentSideBeacon=undefined;
    }
    syncPickups(pickups, store, alpha = 0) {
        const recent=this.recentSideBeacon;
        if(recent && (recent.userData.fadeUntil<=this.skyTime || recent.position.distanceToSquared(this.camera.position)>1500**2))
            this.clearSideBeacon();
        this.pickupAlpha=alpha;
        let smoke;
        this.pickupInstances?.begin();
        const revision = ++this.pickupSyncRevision;
        let liveCount = 0;
        const pos = store.pos;
        const prevPos = store.prevPos;
        pickups.forEach((pickup) => {
            if(pickup.launch?.age<0)return;
            let mesh = this.pickupMeshes.get(pickup.slot);
            if (mesh?.userData.syncRevision !== revision) liveCount++;
            if (mesh && (mesh.userData.pickupSource !== pickup.source ||
                mesh.userData.targetId !== pickup.id && (mesh.userData.lootBody || pickup.lead))) {
                this.dynamicRoot.remove(mesh);
                this.disposeObject(mesh);
                this.pickupMeshes.delete(pickup.slot);
                mesh = undefined;
            }
            if (!mesh) {
                let group;
                if (pickup.source==='escapePod'||pickup.lead==='rescue') {
                    group=this.readyPod ?? createEscapePod(this.laserFx ??= new LaserFx(this.scene,this.effects));
                    this.readyPod=undefined;
                } else if(pickup.lead==='lap'){
                    // Both projections stay in world space. Only the active one
                    // owns the pickup lock, including after a retry or reload.
                    group=new THREE.Group();
                    group.name='timing-gates';
                    group.add(this.courseGate('timing-first'),this.courseGate('timing-second'));
                    group.scale.setScalar(pickup.timingRadius);
                    const [from,to]=pickup.job.trail.points;
                    tmpGateAxis.fromArray(to).sub(this.tmpPrevPos.fromArray(from));
                    group.userData.spacing=tmpGateAxis.length()/pickup.timingRadius;
                    group.quaternion.setFromUnitVectors(FORWARD_AXIS,tmpGateAxis.normalize());
                } else if(pickup.lead){
                    const relay=pickup.lead==='echo';
                    const {system,points}=pickup.job.trail;
                    group=new THREE.Group();
                    group.add(this.beaconModel(relay?'Relay':'Nav',{systemId:system,position:points[0]},group));
                    group.scale.setScalar(relay ? .45 : .22);
                } else if(pickup.source==='mining'){
                    this.ensureCargoProps();
                    group=new THREE.Group();
                    const resources=this.combatLootResources??=createLootVisualResources();
                    group.add(new THREE.Mesh(resources.rock,resources.stone));
                }else{
                    this.combatLootResources??=createLootVisualResources();
                    this.ensureCargoProps();
                    const marked=pickup.source==='jettison'||!!pickup.caseKind;
                    const container=pickupContainer(pickup);
                    const commodity=marked || pickup.source==='combat' && container==='CargoL' ? pickup.commodity : undefined;
                    group=createLootVisual({container,commodity,prize:marked,position:[0,0,0],lootRarity:'common'},this.combatLootResources);
                }
                mesh = group;
                // The group carries its target identity so a raycast hit walks
                // up to it (see pickTarget).
                group.userData.targetKind = 'pickup';
                group.userData.pickupSource = pickup.source;
                this.dynamicRoot.add(mesh);
                this.pickupMeshes.set(pickup.slot, mesh);
            }
            if (pickup.source==='mining' && mesh.userData.targetId!==pickup.id) {
                mesh.userData.container=oreModel(pickup.id);
                mesh.userData.ink=mineralVein(pickup.commodity);
            }
            mesh.userData.targetId = pickup.id;
            const i = pickup.slot * 3;
            mesh.userData.syncRevision = revision;
            mesh.position.set(pos[i], pos[i + 1], pos[i + 2]);
            if (alpha > 0) {
                this.tmpPrevPos.set(prevPos[i], prevPos[i + 1], prevPos[i + 2]);
                mesh.position.lerpVectors(this.tmpPrevPos, mesh.position, alpha);
            }
            if(pickup.lead && pickup.lead!=='rescue'){
                if(pickup.lead==='lap' && mesh.userData.activeIndex!==pickup.job.trail.index){
                    syncTimingGates(mesh,pickup.job.trail.index);
                }
                return;
            }
            const time=this.skyTime??0;
            if(mesh.userData.beacon){
                // Append exhaust to the existing damage batch without advancing
                // its clock again. The interpolated nozzle is available here.
                if(!smoke && this.shipDamageFx && pickup.launch?.age<POD_BURN){
                    smoke=this.shipDamageFx;
                    smoke.begin(0,this.camera,this.sunDirection);
                }
                posePod(mesh,pickup,time,this.camera,smoke);
            } else {
                if(mesh.userData.lootBody){
                    mesh.userData.lootNode.container=pickupContainer(pickup);
                    poseLoot(mesh,time,pickup.launch);
                }
                else tumbleObject(mesh,pickup.id,time);
                this.pickupInstances?.submit(mesh,mesh.userData.container,mesh.userData.ink);
            }
        });
        this.pickupInstances?.end();
        smoke?.end();
        if (this.pickupMeshes.size === liveCount) return;
        for (const [key, mesh] of this.pickupMeshes) {
            if (mesh.userData.syncRevision !== revision) {
                this.dynamicRoot.remove(mesh);
                this.disposeObject(mesh);
                this.pickupMeshes.delete(key);
            }
        }
    }
    // Race presentation is deliberately render-only. None of these groups is
    // added to the dynamic entity store or tagged as a gameplay target, and
    // every child has a no-op raycast so a gate can never become a collision or
    // tap-selection surface by accident.
    ensureRaceGateRoot() {
        if (!this.raceGateRoot) {
            this.raceGateRoot = new THREE.Group();
            this.raceGateRoot.name = 'race-course-visuals';
            this.raceGateRoot.raycast = ignoreRaycast;
            this.scene.add(this.raceGateRoot);
        }
        return this.raceGateRoot;
    }
    syncRaceBoosts(pickups=[],collected,gateIndex=0,course) {
        this.raceBoostMeshes??=[];
        while(this.raceBoostMeshes.length<pickups.length){
            const group=new THREE.Group();group.name='optional-race-boost';
            const material=new THREE.MeshBasicMaterial({color:0x6af3ff,toneMapped:false});
            const core=new THREE.Mesh(new THREE.OctahedronGeometry(3),material);group.add(core);
            // Nested gimbal rings make this pickup read as a stabilizer module,
            // not a speed arrow or afterburner charge.
            const ringMaterial=new THREE.MeshBasicMaterial({color:0x91d8ed,toneMapped:false});
            const outer=new THREE.Mesh(new THREE.TorusGeometry(8,.3,4,18),ringMaterial);group.add(outer);
            for(const axis of [0,1]){
                const gimbal=new THREE.Mesh(new THREE.TorusGeometry(5.4,.24,4,16),material);
                if(axis===0)gimbal.rotation.x=Math.PI/2;else gimbal.rotation.y=Math.PI/2;
                group.add(gimbal);
            }
            group.raycast=ignoreRaycast;this.scene.add(group);this.raceBoostMeshes.push(group);
        }
        const low=gateIndex>0?(course?.gates[gateIndex-1]?.pathDistance??0)-160:0;
        const high=course?.gates[Math.min(course.gates.length-1,gateIndex+4)]?.pathDistance??Infinity;
        for(let i=0;i<this.raceBoostMeshes.length;i++){
            const mesh=this.raceBoostMeshes[i],p=pickups[i];
            mesh.visible=Boolean(p&&!collected?.has(p.index)&&p.pathDistance>=low&&p.pathDistance<=high);
            if(mesh.visible){mesh.position.fromArray(p.position);mesh.quaternion.setFromUnitVectors(FORWARD_AXIS,(this.tmpRaceBoostDirection??=new THREE.Vector3()).fromArray(p.direction));}
        }
    }
    updateRaceSpeedLines(dt) {
        const intensity=this.reducedHyperdriveMotion?0:(this.raceSpeedIntensity??0);
        if(intensity>0&&!this.raceSpeedLines){
            const positions=new Float32Array(32*6),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
            const material=new THREE.LineBasicMaterial({color:0x91d8ed,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
            const lines=new THREE.LineSegments(geometry,material);lines.frustumCulled=false;this.camera.add(lines);this.raceSpeedLines=lines;
        }
        const lines=this.raceSpeedLines;if(!lines)return;lines.visible=intensity>.03;if(!lines.visible)return;
        const a=lines.geometry.attributes.position.array,aspect=this.camera.aspect,half=Math.tan(this.camera.fov*Math.PI/360);
        for(let i=0;i<32;i++){
            const angle=i*2.39996323,phase=(i*.618034+this.skyTime*(.3+intensity*.6))%1,z=5+phase*22;
            // Keep every streak outside the central aiming area.
            const x=Math.cos(angle)*.88*half*aspect,y=Math.sin(angle)*.88*half;
            const length=.4+intensity*2;
            a[i*6]=x*z;a[i*6+1]=y*z;a[i*6+2]=-z;
            a[i*6+3]=x*(z+length);a[i*6+4]=y*(z+length);a[i*6+5]=-z-length;
        }
        lines.geometry.attributes.position.needsUpdate=true;lines.material.opacity=intensity*.16;
        lines.material.color.setHex(0x91d8ed);
    }
    courseGate(name) {
        this.courseGates ??= new CourseGates(this.skyTime);
        return this.courseGates.create(name);
    }
    syncRaceStart(gathering, phase = 'travel') {
        if (!gathering?.position)return this.clearRaceStart();
        if (!this.raceStartRoot) {
            this.raceStartRoot=this.courseGate('race-gathering-marker');
            this.scene.add(this.raceStartRoot);
        }
        // Leave the waiting racers visible even at large gathering zones.
        const root=this.raceStartRoot;
        const radius=Number.isFinite(gathering.radius)?gathering.radius:1;
        vectorInto(gathering.position,root.position);
        root.quaternion.setFromUnitVectors(FORWARD_AXIS,unitDirectionInto(gathering.direction,tmpGateAxis));
        root.scale.setScalar(clamp(radius,.1,30));
        paintCourseGate(root,phase==='travel'?0x5be4d0:0xffd26b,1);
        root.visible=true;
    }
    clearRaceStart() {
        if (this.raceStartRoot)
            this.raceStartRoot.visible = false;
    }
    // Race gates: one ring per checkpoint, pooled and reused across races.
    // Static geometry — syncRaceGates only places/tints them; updateWorld
    // pulses the active ring so the next checkpoint reads at race speed.
    // `options.shortcuts` is intentionally separate from ordinary gates so a
    // branch can be shown only at the segment where it is actually usable.
    syncRaceGates(gates = [], activeIndex = 0, center = [0, 0, 0], options = {}) {
        if (!Array.isArray(gates) || gates.length === 0) {
            this.clearRaceGates();
            return;
        }
        const root = this.ensureRaceGateRoot();
        const currentIndex = Number.isFinite(activeIndex) ? Math.max(0,Math.floor(activeIndex)) : 0;
        while (this.raceGateMeshes.length < gates.length) {
            const group = this.courseGate('race-gate');
            root.add(group);
            this.raceGateMeshes.push(group);
        }
        vectorInto(center, tmpRaceCenter);
        gates.forEach((gate, index) => {
            const group = this.raceGateMeshes[index];
            if (!gate?.position) {
                group.visible = false;
                return;
            }
            // Only the next five gates belong in the flight view. Passed
            // rings and a distant finish must not compete with the next turn.
            const visible = index >= currentIndex && index < currentIndex + 5;
            if(!visible){
                group.visible=false;
                return;
            }
            vectorInto(gate.position, group.position);
            // Honor an authored gate direction. Older courses did not carry
            // one, so retain the predecessor/center fallback.
            if (gate.direction !== undefined && gate.direction !== null) {
                unitDirectionInto(gate.direction, tmpGateAxis);
            }
            else {
                vectorInto(index > 0 ? gates[index - 1]?.position : tmpRaceCenter, tmpRacePrevious);
                tmpGateAxis.subVectors(group.position, tmpRacePrevious);
                if (tmpGateAxis.lengthSq() < 1e-6)
                    tmpGateAxis.set(0, 0, 1);
                else
                    tmpGateAxis.normalize();
            }
            group.quaternion.setFromUnitVectors(FORWARD_AXIS, tmpGateAxis);
            const radius = Math.max(0.1, Number.isFinite(gate.radius) ? gate.radius : 1);
            group.scale.setScalar(radius);
            group.userData.baseRadius = radius;
            group.userData.finish = gate.kind === 'finish';
            group.userData.pulseUntil = 0;
            group.userData.pulseDuration = 0;
            // Preserve the cockpit's green, yellow, grey course sequence.
            const offset=index-currentIndex;
            this.courseGates.setPreview(group,offset>0);
            const color=offset===0?0x3dff6e:offset===1?0xffd24a:0x9aa6b0;
            paintCourseGate(group,color,offset===0 ? 1 : offset===1 ? .78 : .29,group.userData.finish);
            group.visible=true;
        });
        for (let index = gates.length; index < this.raceGateMeshes.length; index += 1)
            this.raceGateMeshes[index].visible = false;

        const shortcuts = Array.isArray(options?.shortcuts) ? options.shortcuts : [];
        while (this.raceShortcutMeshes.length < shortcuts.length) {
            const group = this.courseGate('race-shortcut-gate');
            root.add(group);
            this.raceShortcutMeshes.push(group);
        }
        for (const group of this.raceShortcutMeshes)
            group.visible = false;
        shortcuts.forEach((shortcut, index) => {
            const group = this.raceShortcutMeshes[index];
            if (!shortcut || shortcut.atGateIndex !== currentIndex || !shortcut.position)
                return;
            group.visible = true;
            vectorInto(shortcut.position, group.position);
            if (shortcut.direction !== undefined && shortcut.direction !== null) {
                unitDirectionInto(shortcut.direction, tmpGateAxis);
            }
            else {
                const exitGate = gates[shortcut.exitGateIndex];
                vectorInto(exitGate?.position ?? gates[currentIndex]?.position, tmpRacePrevious);
                tmpGateAxis.subVectors(group.position, tmpRacePrevious);
                if (tmpGateAxis.lengthSq() < 1e-6)
                    tmpGateAxis.set(0, 0, 1);
                else
                    tmpGateAxis.normalize();
            }
            group.quaternion.setFromUnitVectors(FORWARD_AXIS, tmpGateAxis);
            const radius = Math.max(0.1, Number.isFinite(shortcut.radius) ? shortcut.radius : 1);
            group.scale.setScalar(radius);
            group.userData.id = shortcut.id;
            group.userData.atGateIndex = shortcut.atGateIndex;
            group.userData.exitGateIndex = shortcut.exitGateIndex;
            paintCourseGate(group,0xc894ff,.88);
        });
        this.raceActiveGate = currentIndex;
        root.visible = true;
    }
    clearRaceGates() {
        this.raceActiveGate = undefined;
        for (const group of this.raceGateMeshes ?? [])
            group.visible = false;
        for (const group of this.raceShortcutMeshes ?? [])
            group.visible = false;
        if (this.raceGateRoot)
            this.raceGateRoot.visible = false;
    }
    setSolarFront(intensity = 0) {
        if (!this.solarFront)
            return;
        const value = clamp(Number(intensity) || 0, 0, 1);
        this.solarFront.material.opacity = value * 0.34;
        this.solarFront.material.visible = value > 0;
        this.solarFront.scale.setScalar(150000 + value * 80000);
    }
    // Amber projections guide the transport after its navigation fails.
    syncDistressBeacons(view) {
        if (!view || !Array.isArray(view.points) || view.points.length < 2) {
            this.clearDistressBeacons();
            return;
        }
        if (!this.distressBeaconRoot) {
            const root = new THREE.Group();
            root.name = 'distress-beacons';
            root.raycast = ignoreRaycast;
            this.scene.add(root);
            this.distressBeaconRoot = root;
        }
        const root = this.distressBeaconRoot;
        const points = view.points;
        while (this.distressBeaconMeshes.length < points.length) {
            const group = this.courseGate('distress-beacon');
            root.add(group);
            this.distressBeaconMeshes.push(group);
        }
        const activeIndex = Math.max(0, Math.min(points.length - 1, Number(view.activeIndex) || 0));
        const range = Number(view.range) || 4000;
        const player = view.player;
        const axis = this.tmpDistressBeaconAxis ?? (this.tmpDistressBeaconAxis = new THREE.Vector3());
        for (let index = 0; index < this.distressBeaconMeshes.length; index++) {
            const group = this.distressBeaconMeshes[index];
            const point = points[index];
            // The next three markers are the readable corridor. A failed nav
            // drops the far ones first, so the last stretch is flown by eye.
            if (!point || index < activeIndex || index > activeIndex + 2) {
                group.visible = false;
                continue;
            }
            if (player && Math.hypot(point[0] - player[0], point[1] - player[1], point[2] - player[2]) > range) {
                group.visible = false;
                continue;
            }
            group.position.set(point[0], point[1], point[2]);
            const previous = points[Math.max(0, index - 1)];
            const next = points[Math.min(points.length - 1, index + 1)];
            axis.set(next[0] - previous[0], next[1] - previous[1], next[2] - previous[2]);
            if (axis.lengthSq() < 1e-6)
                axis.set(0, 0, 1);
            else
                axis.normalize();
            group.quaternion.setFromUnitVectors(FORWARD_AXIS, axis);
            const active = index === activeIndex;
            group.scale.setScalar(active?34:26);
            paintCourseGate(group,active?0xffb347:0x8fb0bd,active?1:.4);
            group.visible=true;
        }
        for (let index = points.length; index < this.distressBeaconMeshes.length; index += 1)
            this.distressBeaconMeshes[index].visible = false;
        root.visible = true;
    }
    clearDistressBeacons() {
        for (const group of this.distressBeaconMeshes ?? [])
            group.visible = false;
        if (this.distressBeaconRoot)
            this.distressBeaconRoot.visible = false;
    }
    // One local pocket of torn plating around the stranded transport. It sells
    // "the field is turning between us and open space" anywhere a signal can
    // spawn, instead of depending on the graveyard layout. Cosmetic only.
    syncDistressPocket(view, dt = 1/60) {
        const previous=this.distressPocketRoot;
        if(previous && (!view || this.distressPocketKey!==view.key)){
            const coverage=approachCoverage(previous.userData.coverage??1,0,dt);
            setCoverage(previous,coverage);
            previous.visible=coverage>0;
            if(coverage>0)return;
        }
        if(!view)return;
        if (!this.distressPocketRoot) {
            const root = new THREE.Group();
            root.name = 'distress-pocket';
            root.raycast = ignoreRaycast;
            this.scene.add(root);
            this.distressPocketRoot = root;
            this.distressPocketGeometry = new THREE.BoxGeometry(1, 1, 1);
            this.distressPocketMaterial = new THREE.MeshStandardMaterial({ color: 0x67747d, metalness: 0.45, roughness: 0.85 });
            this.distressPocketGirderMaterial = new THREE.MeshStandardMaterial({ color: 0x4d5a63, metalness: 0.55, roughness: 0.7 });
        }
        const root = this.distressPocketRoot;
        if (this.distressPocketKey !== view.key) {
            this.distressPocketKey = view.key;
            for (const panel of this.distressPocketPanels)
                root.remove(panel);
            this.distressPocketPanels = [];
            const hash = n => {
                const value = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
                return value - Math.floor(value);
            };
            for (let index = 0; index < 30; index++) {
                let angle = hash(index * 4 + 1) * Math.PI * 2;
                const delta = Math.abs(Math.atan2(Math.sin(angle - view.exitYaw), Math.cos(angle - view.exitYaw)));
                // Leave the seeded exit heading open: the route must not read
                // as a tunnel through a wall of plating.
                if (delta < .58) angle += 1.15;
                const radial = 170 + hash(index * 4 + 2) * 390;
                const long = 4 + hash(index * 4 + 3) * 15;
                const thin = .35 + hash(index * 4 + 4) * 1.2;
                const girder = index % 5 === 0;
                const panel = new THREE.Mesh(this.distressPocketGeometry, girder ? this.distressPocketGirderMaterial : this.distressPocketMaterial);
                panel.position.set(Math.cos(angle) * radial, (hash(index * 4 + 5) - .5) * 260, Math.sin(angle) * radial);
                panel.scale.set(girder ? thin : long, girder ? thin : thin, girder ? long : 1.6 + hash(index * 4 + 6) * 3.5);
                panel.rotation.set(hash(index * 7 + 1) * Math.PI, hash(index * 7 + 2) * Math.PI, hash(index * 7 + 3) * Math.PI);
                panel.userData.spin = [(hash(index * 7 + 4) - .5) * .08, (hash(index * 7 + 5) - .5) * .08, (hash(index * 7 + 6) - .5) * .08];
                panel.userData.baseRotation = [panel.rotation.x, panel.rotation.y, panel.rotation.z];
                panel.raycast = ignoreRaycast;
                root.add(panel);
                this.distressPocketPanels.push(panel);
            }
        }
        if(root.userData.coverage===undefined)setCoverage(root,0);
        const coverage=approachCoverage(root.userData.coverage,1,dt);
        setCoverage(root,coverage);
        root.position.set(view.center[0], view.center[1], view.center[2]);
        root.visible = coverage>0;
        const time = this.skyTime ?? 0;
        for (const panel of this.distressPocketPanels) {
            const spin = panel.userData.spin, base = panel.userData.baseRotation;
            panel.rotation.set(base[0] + time * spin[0], base[1] + time * spin[1], base[2] + time * spin[2]);
        }
    }
    // A one-shot pulse stored on the pooled gate itself. It is cleared by the
    // normal world update, so callers never own an effect object or cleanup
    // callback. `finish` only strengthens the pulse; finish styling still
    // comes exclusively from gate.kind === 'finish'.
    pulseRaceGate(index, { centered = false, finish = false } = {}) {
        const group = this.raceGateMeshes[index];
        if (!group)
            return false;
        const duration = finish ? 1.1 : 0.68;
        group.userData.pulseUntil = this.skyTime + duration;
        group.userData.pulseDuration = duration;
        group.userData.pulseCentered = !!centered;
        group.userData.pulseFinish = !!finish;
        return true;
    }
    setMissionMarker(marker) {
        // The charting course marks empty coordinates beside existing wrecks.
        this.missionMarker = marker?.kind === 'waypoint' && !marker.chartFix ? marker : undefined;
    }
    setTarget(targetId, asteroidId, wreckId, locationId, pickupId) {
        this.targetId = targetId;
        this.selectedAsteroidId = asteroidId;
        this.selectedWreckId = wreckId;
        // The default lock after a jump may be on the far side of the
        // system. A remote lock needs the silhouette, not the docking atlas.
        const port=LOCATIONS[locationId];
        if (port?.kind==='station' && this.selectedLocationId!==locationId &&
            (!this.camera || this.camera.position.distanceToSquared(this.tmpPosition.fromArray(port.position))<=STATION_PREFETCH_RANGE_SQ))
            void this.ensureStationModels(this.systemId, locationId);
        this.selectedLocationId = locationId;
        this.selectedPickupId = pickupId;
        if (this.activeInstanceId === 'mourning-line' || this.activeInstanceId===CRUCIBLE)
            this.updateWreckNodeInstances();
    }
    setArmedJumpPoint(id,plannedId) {
        this.armedJumpPointId = id;
        this.gateEnteredAt = undefined;
        this.queuedStationGate = LOCATIONS[id];
        if (id) {
            this.prepareGateArrival(LOCATIONS[id],plannedId);
            void this.warmQuarrySystem(LOCATIONS[id]?.destinationSystemId);
        }
        if (id && this.gateSkies) this.gateSkies.prepare(LOCATIONS[id]);
    }
    createLandingGuide() {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36 * 3), 3));
        this.landingGuideDots = new THREE.Points(geometry, new THREE.PointsMaterial({
            color: 0xffd277,
            size: 8,
            sizeAttenuation: false,
            transparent: true,
            opacity: 0.94,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            fog: false,
        }));
        this.landingGuideDots.frustumCulled = false;
        this.landingGuideDots.raycast = ignoreRaycast;
        this.landingGuideDots.renderOrder = 1000;
        this.landingGuideDots.name = 'Station landing route dots';

        this.landingPadRingMaterial = new THREE.MeshBasicMaterial({
            color: 0xffd277,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            toneMapped: false,
            side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.055, 6, 40), this.landingPadRingMaterial);
        ring.rotation.x = -Math.PI / 2;
        ring.name = 'Player landing pad ring';
        ring.raycast = ignoreRaycast;
        this.landingPadRing = ring;

        this.landingCandidateRoot = new THREE.Group();
        this.landingCandidateRoot.name = 'Station landing pad candidates';
        this.landingCandidateRoot.visible = false;
        this.landingCandidateRoot.raycast = ignoreRaycast;
        this.landingCandidateRingGeometry = new THREE.TorusGeometry(1, 0.12, 4, 24);
        this.landingCandidateRingMaterial = new THREE.MeshBasicMaterial({
            color: 0xd6a96c,
            transparent: true,
            opacity: 0.32,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            side: THREE.DoubleSide,
        });
        this.landingCandidateId = undefined;
        this.landingCandidateMarkers = [];

        this.landingPadBeaconMaterial = new THREE.MeshBasicMaterial({
            color: 0xffd277,
            transparent: true,
            opacity: 0.82,
            depthWrite: false,
            toneMapped: false,
        });
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.25, 10, 8), this.landingPadBeaconMaterial);
        beacon.position.y = 12;
        beacon.name = 'Player landing pad beacon';
        beacon.raycast = ignoreRaycast;

        const labelCanvas = document.createElement('canvas');
        labelCanvas.width = 256;
        labelCanvas.height = 96;
        const labelContext = labelCanvas.getContext('2d');
        this.landingPadLabelCanvas = labelCanvas;
        this.landingPadLabelContext = labelContext;
        this.landingPadLabelText = 'PAD 01';
        labelContext.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
        labelContext.shadowColor = '#ffd277';
        labelContext.shadowBlur = 14;
        labelContext.strokeStyle = 'rgba(255, 210, 119, .92)';
        labelContext.lineWidth = 5;
        labelContext.strokeRect(8, 8, 240, 80);
        labelContext.fillStyle = '#fff4d5';
        labelContext.font = 'bold 52px monospace';
        labelContext.textAlign = 'center';
        labelContext.textBaseline = 'middle';
        labelContext.fillText('PAD 01', 128, 50);
        const labelTexture = new THREE.CanvasTexture(labelCanvas);
        labelTexture.colorSpace = THREE.SRGBColorSpace;
        labelTexture.userData.shared = false;
        this.landingPadLabelMaterial = new THREE.MeshBasicMaterial({
            map: labelTexture,
            transparent: true,
            opacity: 0.96,
            depthWrite: false,
            toneMapped: false,
            side: THREE.DoubleSide,
            forceSinglePass: true,
            blending: THREE.AdditiveBlending,
        });
        const padLabel = new THREE.Mesh(new THREE.PlaneGeometry(28, 10.5), this.landingPadLabelMaterial);
        padLabel.rotation.x = -Math.PI / 2;
        padLabel.position.y = 0.4;
        padLabel.name = 'Lit PAD 01 landing mark';
        padLabel.raycast = ignoreRaycast;
        const padSignTexture = new THREE.CanvasTexture(labelCanvas);
        padSignTexture.colorSpace = THREE.SRGBColorSpace;
        this.landingPadLabelTextures = [labelTexture, padSignTexture];
        this.landingPadSignMaterial = new THREE.SpriteMaterial({
            map: padSignTexture,
            color: 0xffd277,
            transparent: true,
            opacity: 0.96,
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
            blending: THREE.AdditiveBlending,
        });
        const padSign = new THREE.Sprite(this.landingPadSignMaterial);
        padSign.scale.set(22, 8.25, 1);
        padSign.position.y = 28;
        padSign.name = 'PAD 01 approach beacon sign';
        padSign.raycast = ignoreRaycast;

        this.landingPadMarker = new THREE.Group();
        this.landingPadMarker.name = 'Player landing pad marker';
        this.landingPadMarker.add(ring, beacon, padLabel, padSign);

        this.landingGateRingMaterial = new THREE.MeshBasicMaterial({
            color: 0x52d7d0,
            transparent: true,
            opacity: 0.82,
            depthWrite: false,
            toneMapped: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
        });
        const gateRing = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.34, 6, 28), this.landingGateRingMaterial);
        gateRing.name = 'Player approach gate ring';
        gateRing.raycast = ignoreRaycast;
        this.landingGateRing = gateRing;
        this.landingGateBeaconMaterial = new THREE.MeshBasicMaterial({
            color: 0x79fff0,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
            toneMapped: false,
            blending: THREE.AdditiveBlending,
        });
        const gateBeacon = new THREE.Group();
        gateBeacon.name = 'Player approach gate beacon';
        const gatePost = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.7, 14, 8), this.landingGateBeaconMaterial);
        gatePost.position.y = 7;
        gatePost.name = 'Approach gate beacon mast';
        gatePost.raycast = ignoreRaycast;
        const gateLamp = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 6), this.landingGateBeaconMaterial);
        gateLamp.position.y = 15;
        gateLamp.name = 'Approach gate beacon lamp';
        gateLamp.raycast = ignoreRaycast;
        gateBeacon.add(gateRing, gatePost, gateLamp);
        const gateFlare = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.radialTexture('#eaffff', '#4fcfc4'),
            color: 0x9cfff2,
            transparent: true,
            opacity: 0.44,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            blending: THREE.AdditiveBlending,
        }));
        gateFlare.position.y = 15;
        gateFlare.scale.setScalar(9);
        gateFlare.name = 'Long-range approach beacon glow';
        gateFlare.raycast = ignoreRaycast;
        gateBeacon.add(gateFlare);
        this.landingGateFlare = gateFlare;
        this.landingGateMarker = gateBeacon;

        this.landingGuideRoot = new THREE.Group();
        this.landingGuideRoot.name = 'Player station landing guidance';
        this.landingGuideRoot.visible = false;
        this.landingGuideRoot.frustumCulled = false;
        this.landingGuideRoot.raycast = ignoreRaycast;
        this.landingGuideRoot.add(this.landingGuideDots, this.landingCandidateRoot, this.landingPadMarker, this.landingGateMarker);
        this.scene.add(this.landingGuideRoot);
        this.landingGuideCenter = new THREE.Vector3();
        this.landingGuideStart = new THREE.Vector3();
        this.landingGuideEnd = new THREE.Vector3();
        this.landingGuideExit = new THREE.Vector3();
        this.landingGuideStartDirection = new THREE.Vector3();
        this.landingGuideEndDirection = new THREE.Vector3();
        this.landingGuideDirection = new THREE.Vector3();
        this.landingGateForward = new THREE.Vector3(0, 0, 1);
        this.landingGuideArc = new THREE.Quaternion();
        this.landingGuideSlerp = new THREE.Quaternion();
        this.landingGuideIdentity = new THREE.Quaternion();
        this.landingGuidePad = null;
        this.landingGuideId = undefined;
        this.landingGuideHeight = undefined;
        this.landingGuidePadIndex = undefined;
    }
    setLandingGuide(id, playerPosition, height = 2, stopped = false, mode = 'landing', selectedBerth = null, allBerths = null) {
        if (!id || !playerPosition || !LOCATIONS[id]) {
            this.landingGuideRoot.visible = false;
            this.landingGuideDots.visible = false;
            this.landingCandidateRoot.visible = false;
            this.landingPadMarker.visible = false;
            this.landingGateMarker.visible = false;
            this.landingGuideId = undefined;
            this.landingGuidePad = null;
            this.landingGuideMode = undefined;
            this.landingGuidePadIndex = undefined;
            return;
        }
        const selected = selectedBerth ?? playerBerth(id, height);
        if (!selected) {
            this.landingGuideRoot.visible = false;
            this.landingGuideDots.visible = false;
            this.landingCandidateRoot.visible = false;
            this.landingPadMarker.visible = false;
            this.landingGateMarker.visible = false;
            this.landingGuideId = undefined;
            this.landingGuidePad = null;
            this.landingGuideMode = undefined;
            this.landingGuidePadIndex = undefined;
            return;
        }
        const padIndex = selected.padIndex ?? 0;
        const candidates = allBerths?.length ? allBerths : [selected];
        if (this.landingCandidateId !== id || this.landingCandidateMarkers.length !== candidates.length) {
            for (const marker of this.landingCandidateMarkers) {
                marker.label.material.map?.dispose();
                marker.label.material.dispose();
            }
            this.landingCandidateRoot.clear();
            this.landingCandidateMarkers = candidates.map((candidate) => {
                const group = new THREE.Group();
                const label = candidate.label ?? `PAD ${String((candidate.padIndex ?? 0) + 1).padStart(2, '0')}`;
                group.name = `${label} candidate marker`;
                group.position.fromArray(candidate.surface ?? candidate.pad);
                const ring = new THREE.Mesh(this.landingCandidateRingGeometry, this.landingCandidateRingMaterial);
                ring.rotation.x = -Math.PI / 2;
                ring.scale.setScalar(Math.max(10, candidate.captureRadius * 0.75));
                ring.raycast = ignoreRaycast;
                const labelCanvas = document.createElement('canvas');
                labelCanvas.width = 256;
                labelCanvas.height = 80;
                const ctx = labelCanvas.getContext('2d');
                ctx.strokeStyle = 'rgba(214, 169, 108, .82)';
                ctx.lineWidth = 5;
                ctx.strokeRect(5, 5, 246, 70);
                ctx.fillStyle = '#f4dfbd';
                ctx.font = 'bold 42px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(label, 128, 40);
                const texture = new THREE.CanvasTexture(labelCanvas);
                texture.colorSpace = THREE.SRGBColorSpace;
                const labelSprite = new THREE.Sprite(new THREE.SpriteMaterial({
                    map: texture,
                    color: 0xd6a96c,
                    transparent: true,
                    opacity: 0.52,
                    depthTest: false,
                    depthWrite: false,
                    toneMapped: false,
                    blending: THREE.AdditiveBlending,
                }));
                labelSprite.scale.set(Math.max(18, candidate.captureRadius * 1.75), Math.max(6, candidate.captureRadius * 0.58), 1);
                labelSprite.position.y = Math.max(12, height * 2.1);
                labelSprite.raycast = ignoreRaycast;
                group.add(ring, labelSprite);
                this.landingCandidateRoot.add(group);
                return { padIndex: candidate.padIndex ?? 0, group, label: labelSprite };
            });
            this.landingCandidateId = id;
        }
        const activeCandidate = mode !== 'beacon' ? padIndex : -1;
        for (const marker of this.landingCandidateMarkers) {
            marker.group.visible = marker.padIndex !== activeCandidate;
            marker.label.material.opacity = mode === 'beacon' ? 0.5 : 0.28;
        }
        this.landingCandidateRoot.visible = mode !== 'departure' && this.landingCandidateMarkers.length > 0;
        if (id !== this.landingGuideId || height !== this.landingGuideHeight || mode !== this.landingGuideMode || padIndex !== this.landingGuidePadIndex) {
            this.landingGuideId = id;
            this.landingGuideHeight = height;
            this.landingGuideMode = mode;
            this.landingGuidePadIndex = padIndex;
            this.landingGuidePad = selected;
            this.landingGuideCenter.fromArray(LOCATIONS[id].position);
            this.landingPadMarker.position.fromArray(selected.surface ?? selected.pad);
            this.landingGateMarker.position.fromArray(selected.gate);
            this.landingGuideDirection.set(
                selected.pad[0] - selected.gate[0],
                selected.pad[1] - selected.gate[1],
                selected.pad[2] - selected.gate[2],
            ).normalize();
            this.landingGateRing.quaternion.setFromUnitVectors(this.landingGateForward, this.landingGuideDirection);
            this.landingPadRing.scale.setScalar(Math.max(8, selected.captureRadius * 0.62));
            const label = selected.label ?? `PAD ${String(padIndex + 1).padStart(2, '0')}`;
            if (label !== this.landingPadLabelText) {
                const { landingPadLabelCanvas: canvas, landingPadLabelContext: context } = this;
                context.clearRect(0, 0, canvas.width, canvas.height);
                context.shadowColor = '#ffd277';
                context.shadowBlur = 14;
                context.strokeStyle = 'rgba(255, 210, 119, .92)';
                context.lineWidth = 5;
                context.strokeRect(8, 8, 240, 80);
                context.fillStyle = '#fff4d5';
                context.font = 'bold 52px monospace';
                context.textAlign = 'center';
                context.textBaseline = 'middle';
                context.fillText(label, 128, 50);
                for (const texture of this.landingPadLabelTextures)
                    texture.needsUpdate = true;
                this.landingPadLabelText = label;
                this.landingPadMarker.children[2].name = `Lit ${label} landing mark`;
                this.landingPadMarker.children[3].name = `${label} approach beacon sign`;
            }
        }

        const berth = this.landingGuidePad;
        const location = LOCATIONS[id];
        this.landingGuideDots.visible = mode !== 'beacon';
        this.landingPadMarker.visible = mode !== 'beacon';
        this.landingGateMarker.visible = mode !== 'beacon';
        const positionAttribute = this.landingGuideDots.geometry.getAttribute('position');
        const routePositions = positionAttribute.array;
        // A full cycle takes about 22 seconds. Dots move toward the bay, then
        // wrap back near the ship to form a slow, continuous stream.
        const flow = (this.skyTime * 0.045) % 1;
        this.landingGuideEnd.set(
            berth.gate[0] - this.landingGuideCenter.x,
            berth.gate[1] - this.landingGuideCenter.y,
            berth.gate[2] - this.landingGuideCenter.z,
        );
        if (mode === 'beacon') {
            // At long range, light the selected berth and its approach gate.
            // The moving dotted route begins only inside the 200 km clearance range.
        } else if (mode === 'departure') {
            // Keep a visible lane ahead of the pilot from the pad, through the
            // same gate used for landing, and out beyond the station hull.
            this.landingGuideDirection.set(
                berth.gate[0] - berth.pad[0],
                berth.gate[1] - berth.pad[1],
                berth.gate[2] - berth.pad[2],
            ).normalize();
            const exitDistance = Math.max(80, Math.hypot(
                berth.gate[0] - berth.pad[0],
                berth.gate[1] - berth.pad[1],
                berth.gate[2] - berth.pad[2],
            ) * 0.45);
            const exit = this.landingGuideExit.copy(this.landingGuideEnd)
                .addScaledVector(this.landingGuideDirection, exitDistance)
                .add(this.landingGuideCenter);
            for (let i = 0; i < 36; i++) {
                const t = (i / 36 + flow) % 1;
                const offset = i * 3;
                routePositions[offset] = playerPosition[0] + (exit.x - playerPosition[0]) * t;
                routePositions[offset + 1] = playerPosition[1] + (exit.y - playerPosition[1]) * t;
                routePositions[offset + 2] = playerPosition[2] + (exit.z - playerPosition[2]) * t;
            }
        } else {
            this.landingGuideStart.set(
                playerPosition[0] - this.landingGuideCenter.x,
                playerPosition[1] - this.landingGuideCenter.y,
                playerPosition[2] - this.landingGuideCenter.z,
            );
            const startRadius = this.landingGuideStart.length();
            const gateRadius = this.landingGuideEnd.length();
            if (startRadius < 1e-4) this.landingGuideStart.copy(this.landingGuideEnd);
            this.landingGuideStartDirection.copy(this.landingGuideStart).normalize();
            this.landingGuideEndDirection.copy(this.landingGuideEnd).normalize();
            this.landingGuideArc.setFromUnitVectors(this.landingGuideStartDirection, this.landingGuideEndDirection);
            const safeRadius = stationVisualSurfaceRadius(id) + Math.max(14, height * 3);
            const routeStartRadius = Math.max(startRadius, safeRadius);
            const routeEndRadius = Math.max(gateRadius, safeRadius);

            for (let i = 0; i < 36; i++) {
                const progress = ((i / 36 + flow) % 1) * 36;
                const offset = i * 3;
                if (progress < 26) {
                    const t = progress / 26;
                    this.landingGuideSlerp.copy(this.landingGuideIdentity).slerp(this.landingGuideArc, t);
                    this.landingGuideDirection.copy(this.landingGuideStartDirection).applyQuaternion(this.landingGuideSlerp).normalize();
                    const radius = routeStartRadius + (routeEndRadius - routeStartRadius) * t;
                    routePositions[offset] = this.landingGuideCenter.x + this.landingGuideDirection.x * radius;
                    routePositions[offset + 1] = this.landingGuideCenter.y + this.landingGuideDirection.y * radius;
                    routePositions[offset + 2] = this.landingGuideCenter.z + this.landingGuideDirection.z * radius;
                } else {
                    const t = (progress - 26) / 10;
                    routePositions[offset] = berth.gate[0] + (berth.pad[0] - berth.gate[0]) * t;
                    routePositions[offset + 1] = berth.gate[1] + (berth.pad[1] - berth.gate[1]) * t;
                    routePositions[offset + 2] = berth.gate[2] + (berth.pad[2] - berth.gate[2]) * t;
                }
            }
        }
        positionAttribute.needsUpdate = mode !== 'beacon';

        const distanceToPad = Math.hypot(
            playerPosition[0] - berth.pad[0],
            playerPosition[1] - berth.pad[1],
            playerPosition[2] - berth.pad[2],
        );
        const longRangeBeaconScale = 1 + Math.min(0.75, distanceToPad / 800);
        this.landingPadMarker.children[3].scale.set(22 * longRangeBeaconScale, 8.25 * longRangeBeaconScale, 1);
        this.landingGateFlare.scale.setScalar(9 * longRangeBeaconScale);
        const atPad = distanceToPad <= berth.captureRadius;
        const color = mode === 'departure' ? 0x52d7d0
            : atPad ? (stopped ? 0x78efb2 : 0xffb85c) : 0x64f6ae;
        this.landingGuideDots.material.color.setHex(color);
        this.landingPadRingMaterial.color.setHex(color);
        this.landingPadBeaconMaterial.color.setHex(color);
        this.landingPadLabelMaterial.color.setHex(color);
        this.landingPadSignMaterial.color.setHex(color);
        this.landingGateRingMaterial.color.setHex(mode === 'departure' ? 0x52d7d0 : 0x64f6ae);
        this.landingGateBeaconMaterial.color.setHex(mode === 'departure' ? 0x52d7d0 : 0x64f6ae);
        const pulse = 0.84 + 0.16 * Math.sin(this.skyTime * 4.2);
        this.landingPadRingMaterial.opacity = 0.78 + pulse * 0.2;
        this.landingPadBeaconMaterial.opacity = 0.62 + pulse * 0.3;
        this.landingPadSignMaterial.opacity = 0.84 + pulse * 0.14;
        this.landingGateRingMaterial.opacity = 0.7 + pulse * 0.18;
        this.landingGateBeaconMaterial.opacity = 0.72 + pulse * 0.24;
        this.landingGuideRoot.visible = true;
    }
    setSystem(systemId) {
        if(this.systemId && this.systemId!==systemId){
            for (const lod of this.activeStationLods ?? []) lod.surfaceDetail?.retire();
            for (const [id, surface] of this.authoredSurfaces ?? [])
                if (LOCATIONS[id].systemId === this.systemId) surface.release();
            this.clearEffects();
            this.stationLodLoad=undefined;
            this.stationLodRetryAt=0;
        }
        this.systemId = SYSTEM_RENDER_STYLE[systemId] ? systemId : 'helios-verge';
        const style = SYSTEM_RENDER_STYLE[this.systemId];

        // Keep the active charted system and its most recent neighbour warm.
        // A long tour must not keep every station, planet and asteroid batch.
        if (this.systemId==='helios-verge' && !this.homeLocationsComplete) {
            finishStartupWork(this.createLocations());
            this.freezeLocationRoots();
        } else if (SYSTEMS[this.systemId]?.stellar && this.systemId!=='helios-verge') {
            this.retainNeighbour(this.systemId);
            for (const id of SYSTEMS[this.systemId].locations) {
                if (this.locationMeshes.has(id)) continue;
                this.createGenericLocation(id);
                const root=this.locationMeshes.get(id);
                if (root) {root.updateMatrix();root.matrixAutoUpdate=false;skipHiddenWorldMatrices(root);}
            }
        }
        this.showFieldFringes();
        this.discardArrivalStation();
        this.discardGateScenery();
        this.driveStationId=undefined;
        // The new bodies now own the selected maps, including unfinished ones.
        this.gatePortraits=undefined;
        for (const [id, material] of this.worldSurfaceMaterials ?? []) if (!LOCATIONS[id].bodyKind) this.applyWorldSurface(material, id);
        this.renderer.setClearColor(style.clear, 1);
        if (this.scene.fog) {
            this.scene.fog.color.setHex(style.fog);
            this.scene.fog.density = style.density;
        }
        if (this.skyGeometries) this.skyGeometries.active = this.systemId;
        for (const layer of this.skyLayers) dressSkyLayer(layer, this.systemId, this.skyGeometries);
        this.applySystemStarProfile(this.systemId);
        this.flightLighting=new FlightLighting(this.systemId);
        this.flightLighting.local=new LocalFlight(this.flightLighting,npcShipScaleForVariant);
        this.camera.rockFlashes=this.hullFlashes.uniform;
        this.createEnvironmentMap(this.systemId);
        const blackHoleSystem=this.systemId==='acheron';
        if(!this.blackHole){this.blackHole=createBlackHole(sunPositionForSystem('acheron'),this.touchDevice);this.scene.add(this.blackHole);}
        this.blackHole.visible=blackHoleSystem;
        const starless = SYSTEMS[this.systemId]?.stellar?.topology === 'starless';
        for(const visual of this.sunVisuals)visual.visible=!blackHoleSystem && !starless;
        const sunPosition = sunPositionForSystem(this.systemId);
        for (const visual of this.sunVisuals)
            visual.position.set(...sunPosition);
        this.updateCompanionStars();
        this.updateDistantLandmark();
        this.updateSiderealNebula();
        this.activeStationLods??=[];
        this.activeStationLods.length=0;
        this.orbitalRing=undefined;
        for (const [id, mesh] of this.locationMeshes){
            mesh.visible=LOCATIONS[id]?.systemId===this.systemId;
            if(mesh.visible && mesh.orbitalRing)this.orbitalRing=mesh.orbitalRing;
            if(mesh.visible && mesh.stationLod){
                mesh.stationLod.lastDraw=undefined;
                this.activeStationLods.push(mesh.stationLod);
            }
        }
        this.stationLights?.setPorts(this.activeStationLods);
        this.queuedStationGate = undefined;
        this.ensureStationLods(this.systemId);
        if (this.selectedLocationId && LOCATIONS[this.selectedLocationId]?.systemId !== this.systemId)
            this.selectedLocationId = undefined;
        this.setActiveInstance(undefined);
    }
    // Loose rock and wreckage outside each career field. A view stays resident
    // after its first visit, and borrows the finishes of the field itself.
    showFieldFringes() {
        if (this.arenaFlight !== false || !this.regionalFields) return;
        const fringes = this.fieldFringes ??= new Map();
        for (const fringe of fringes.values()) fringe.root.visible = false;
        for (const id of SYSTEMS[this.systemId]?.locations ?? []) {
            if (!fieldLanes(id).length || !fieldFringe(id).length) continue;
            let fringe = fringes.get(id);
            if (!fringe) {
                fringe = new FringeView(id, {geometry: instanceGeometryView, phone: this.touchDevice});
                fringe.root.visible = false;
                skipHiddenWorldMatrices(fringe.root);
                fringes.set(id, fringe);
                this.scene.add(fringe.root);
            }
            const core = id === 'mourning-line' ? this.graveyardBatches.map(batch => batch.mesh)
                : id === 'shardbelt' ? this.asteroidMeshes.map(batch => batch.mesh)
                : this.regionalAsteroidMeshes.filter(visual => visual.id === id).map(visual => visual.mesh);
            fringe.dress(finish => (core.find(mesh => mesh.name.endsWith(finish)) ?? core[0])?.material);
        }
    }
    retireSystemLocations(systemId) {
        if (this.arenaScenery?.systemId === systemId) this.setArenaLandscape();
        if(systemId==='coppercut')this.crucibleView=undefined;
        if(systemId==='sidereal'){
            this.veil?.userData.volume?.dispose();
            this.veil=undefined;
        }
        if(systemId==='wardline')this.minefieldArt=undefined;
        if(systemId==='torchline')this.thunderhead=undefined;
        if(systemId==='pale-ring')this.paleDrifters=undefined;
        const retired = new Set();
        for (const [id, root] of this.locationMeshes) {
            if (LOCATIONS[id].systemId !== systemId) continue;
            retired.add(id);
            this.locationMeshes.delete(id);
            this.worldSurfaceMaterials?.delete(id);
            this.authoredSurfaces?.get(id)?.release();
            this.authoredSurfaces?.delete(id);
            if(this.atmosphereShells?.length){
                const removed=new Set();
                root.traverse(node=>{if(node.material?.uniforms?.uCamDist)removed.add(node.material);});
                if(removed.size)this.atmosphereShells=this.atmosphereShells.filter(shell=>!removed.has(shell.material));
            }
            root.stationLod?.surfaceDetail?.dispose();
            this.stationModelLoads?.delete(id);
            this.stationColliders?.delete(id);
            this.depotColliders?.delete(id);
            this.pendingDepots?.delete(id);
            this.stationDockObstacles?.delete(id);
            root.removeFromParent();
            this.disposeObject(root);
        }
        this.jumpPointVisuals = this.jumpPointVisuals.filter(visual => !retired.has(visual.id));
        this.regionalAsteroidMeshes = this.regionalAsteroidMeshes.filter(visual => !retired.has(visual.id));
    }
    updateCompanionStars() {
        this.companionStars ??= [];
        for (let index = 1; index <= 2; index++) {
            const position = companionSunPosition(this.systemId, index);
            let group = this.companionStars[index];
            if (!position) {
                if (group) group.visible = false;
                continue;
            }
            if (!group) {
                const disc = this.starBody.clone(), halo = this.starCoronas[0].clone();
                disc.material = disc.material.clone();
                halo.material = halo.material.clone();
                disc.position.set(0, 0, 0);
                halo.position.set(0, 0, 0);
                group = this.companionStars[index] = new THREE.Group();
                group.name = 'Companion star ' + index;
                group.add(disc, halo);
                this.skyRoot.add(group);
            }
            const profile = systemStarProfile(this.systemId, index), [disc, halo] = group.children;
            const scale = index === 2 ? .25 : SYSTEMS[this.systemId].stellar.topology === 'wide' ? .35 : .9;
            const {inner, outer, size, opacity, limb, fall} = companionGlint(profile);
            disc.scale.setScalar(profile.radius * scale);
            disc.material.color.setHex(profile.core);
            halo.scale.setScalar(size * scale);
            halo.material.map = this.starTexture(inner, outer, limb, fall);
            halo.material.opacity = opacity;
            group.position.fromArray(position);
            group.visible = true;
        }
    }
    // Sidereal lies on the edge of a great painted nebula. It hangs on the sky
    // behind the Veil and moves with the stars: no ship can ever reach it. The
    // Veil itself is local, ray-marched gas (locations/veilVolume.js).
    updateSiderealNebula(preload = false) {
        const here = this.systemId === 'sidereal';
        if (!here && !preload) { if (this.siderealNebula) this.siderealNebula.visible = false; return; }
        if (!this.siderealNebula) {
            const span = 2.5, rise = 1.25;
            const geometry = new THREE.SphereGeometry(650000, 48, 24, Math.PI / 2 - span / 2, span, Math.PI / 2 - rise / 2, rise);
            const texture = new THREE.TextureLoader().load(new URL('../../assets/textures/locations/veil-gas.webp', import.meta.url).href);
            texture.colorSpace = THREE.SRGBColorSpace;
            const material = new THREE.ShaderMaterial({
                uniforms: {paint: {value: texture}},
                transparent: true, depthWrite: false, fog: false, side: THREE.BackSide,
                vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
                fragmentShader: `uniform sampler2D paint;varying vec2 vUv;
                void main(){
                    vec3 c=texture2D(paint,vec2(1.-vUv.x,vUv.y)).rgb;
                    vec2 e=min(vUv,1.-vUv);
                    float edge=smoothstep(0.,.24,e.x)*smoothstep(0.,.3,e.y);
                    float light=dot(c,vec3(.3,.55,.15));
                    gl_FragColor=vec4(c*.85,edge*smoothstep(.03,.32,light)*.72);
                    #include <colorspace_fragment>
                }`,
            });
            this.siderealNebula = new THREE.Mesh(geometry, material);
            this.siderealNebula.name = 'Sidereal nebula';
            this.siderealNebula.renderOrder = -19;
            this.siderealNebula.frustumCulled = false;
            this.siderealNebula.raycast = ignoreRaycast;
            const veil = new THREE.Vector3(...LOCATIONS['sidereal:the-veil'].position).sub(new THREE.Vector3(...sunPositionForSystem('sidereal')));
            veil.y = 0; veil.normalize(); veil.y = .12; veil.normalize();
            this.siderealNebula.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), veil);
            this.skyRoot.add(this.siderealNebula);
        }
        this.siderealNebula.visible = here;
    }
    updateDistantLandmark() {
        const landmark = SYSTEMS[this.systemId]?.background?.[0];
        if (!landmark) {
            if (this.distantLandmark) this.distantLandmark.visible = false;
            return;
        }
        if (!this.distantLandmark) {
            this.distantLandmark = new THREE.Sprite(new THREE.SpriteMaterial({
                blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
            }));
            this.skyRoot.add(this.distantLandmark);
        }
        this.configureDistantLandmark(this.distantLandmark,landmark);
    }
    configureDistantLandmark(sprite, landmark) {
        const pulsar = landmark.id.endsWith('reference-pulsar');
        sprite.name = landmark.name;
        sprite.visible = true;
        sprite.userData.pulsar = pulsar;
        sprite.position.fromArray(landmark.position).normalize().multiplyScalar(740000);
        sprite.material.map = pulsar ? this.starTexture('#f4fdff', '#809ac7') : this.starTexture('#f4a072', '#79425c', 0, .5);
        sprite.material.opacity = pulsar ? .85 : .32;
        sprite.material.rotation = pulsar ? 0 : -.45;
        if (pulsar) sprite.scale.set(18000, 5100, 1);
        else sprite.scale.set(365000, 98000, 1);
    }
    setArenaLandscape(layout) {
        const previous=this.arenaScenery;
        if (previous) {
            previous.root.removeFromParent();
            this.disposeObject(previous.root);
            for (const mesh of previous.hidden) mesh.visible=true;
            this.arenaScenery=undefined;
        }
        if (!layout) return;
        const field=this.locationMeshes.get(layout.anchorId ?? layout.id);
        if (!field) return;
        const root=createArenaScenery(layout);
        if (!root) return;
        const hidden=[];
        // The breaker's plates occupy the career field's loose-rock slots.
        // Keep the dust and the rest of the system, including the parent world.
        if (layout.replacesField) for (const {id,mesh} of this.regionalAsteroidMeshes) {
            if (id===layout.id && mesh.visible) { hidden.push(mesh); mesh.visible=false; }
        }
        root.position.copy(layout.origin).sub(field.position);
        root.quaternion.copy(layout.rotation);
        root.traverse(object=>{if(object.isMesh)object.raycast=ignoreRaycast;});
        field.add(freezeStaticTransforms(root));
        this.arenaScenery={root,hidden,systemId:this.systemId};
    }
    updateFieldBuoys(site, charge, now) {
        this.instanceRoots.get(site)?.exitBeacons?.update(charge, now);
    }
    setActiveInstance(id) {
        if (LOCATIONS[id]?.kind === 'station') void this.ensureStationModels(this.systemId, id);
        const previous = this.activeInstanceId;
        this.activeInstanceId = LOCATIONS[id]?.systemId === this.systemId ? id : undefined;
        const fieldRoot = this.instanceRoots.get(this.activeInstanceId);
        if (previous !== this.activeInstanceId) this.updateFieldBuoys(previous, undefined, 0);
        if (!this.arenaFlight && fieldRoot && !fieldRoot.exitBeacons && fieldLanes(id).length) {
            const masts = [];
            for (const route of fieldLanes(id)) for (const mark of route.marks) {
                const mast = this.beaconModel('Nav', LOCATIONS[id], fieldRoot);
                mast.position.fromArray(mark.position);
                mast.quaternion.copy(mark.quaternion);
                fieldRoot.add(mast);
                masts.push(mast);
            }
            fieldRoot.exitBeacons = new FieldBuoyLights(fieldLanes(id), masts, this.beacons);
            fieldRoot.add(fieldRoot.exitBeacons);
        }
        this.instanceRoots.forEach((root, rootId) => {
            root.visible = rootId === this.activeInstanceId && LOCATIONS[rootId]?.systemId === this.systemId;
        });
        const inField = this.activeInstanceId === 'shardbelt';
        const shadow = this.renderer?.shadowMap;
        const enabled = inField || Boolean(this.stableSun);
        if (shadow && this.sunLight && (previous !== this.activeInstanceId || shadow.enabled !== enabled)) {
            shadow.enabled = this.sunLight.castShadow = enabled;
            shadow.needsUpdate = this.sunLight.shadow.needsUpdate = inField;
            if (inField) this.asteroidShadowRefreshAt = 0;
        }
        this.updateDistantInstanceVisibility();
        if (id === 'mourning-line' || id===CRUCIBLE) {
            this.ensureCargoProps();
            this.updateWreckNodeInstances();
        }
    }
    updateDistantInstanceVisibility() {
        if(this.fieldHorizon)this.fieldHorizon.root.visible=this.systemId==='helios-verge';
        if (this.pendingDepots?.size) this.approachFreightDepots();
        for (const id of ['shardbelt', 'mourning-line']) {
            const root = this.instanceRoots.get(id);
            if (!root)
                continue;
            if (this.systemId !== 'helios-verge') {
                root.visible = false;
                continue;
            }
            if (this.activeInstanceId === id) {
                if (id === 'shardbelt'){
                    this.fieldHorizon?.approachCrown(0);
                    activateAsteroidTerrain(this.asteroidTerrain);
                }
                root.visible = true;
                if (id === 'mourning-line') void this.ensureGraveyardModels();
                continue;
            }
            const center = LOCATIONS[id].position;
            const dx = this.camera.position.x - center[0];
            const dy = this.camera.position.y - center[1];
            const dz = this.camera.position.z - center[2];
            const visibilityRangeSq = id === 'mourning-line'
                ? MOURNING_ROOT_VISIBILITY_RANGE_SQ
                : FIELD_CULL_RANGE_SQ;
            const distanceSq=dx*dx+dy*dy+dz*dz;
            const visible=distanceSq<=visibilityRangeSq;
            if(id==='shardbelt'){
                this.fieldHorizon?.approachCrown(distanceSq);
                if(visible)activateAsteroidTerrain(this.asteroidTerrain);
            }
            root.visible = visible;
            if (id === 'mourning-line' && root.visible) {
                void this.ensureGraveyardModels();
            }
        }
        this.updateGraveyardModelVisibility();
    }
    get canvas() {
        return this.renderer.domElement;
    }
    pickTarget(clientX, clientY) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0)
            return undefined;
        this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        this.raycaster.params.Points.threshold = 5;
        const targets = [...this.shipMeshes.values()].filter(mesh=>!mesh.presentationActor?.surveyFlyby);
        targets.push(...[...(this.turretMeshes?.values()??[])].filter(m=>m.visible));
        // Ignore scenery before raycasting so a surface port can still be picked.
        for (const [id, locationMesh] of this.locationMeshes) {
            if (locationMesh.visible && this.canPickLocation?.(id) !== false)
                targets.push(locationMesh);
        }
        if (this.activeInstanceId === 'shardbelt') {
            for (const { mesh } of this.asteroidMeshes)
                targets.push(mesh);
        }
        if (this.activeInstanceId === 'mourning-line' || this.activeInstanceId===CRUCIBLE) {
            if (this.recorderMesh?.visible && this.activeInstanceId === 'mourning-line') targets.push(this.recorderMesh);
            for (const { mesh, instanceId } of this.wreckBatches) if (mesh.visible && instanceId === this.activeInstanceId) targets.push(mesh);
        }
        targets.push(...[...(this.combatLootMeshes?.values()??[])].filter(m=>m.visible));
        targets.push(...this.pickupMeshes.values());
        for (const id in this.droneVisuals) {
            const root = this.droneVisuals[id].root;
            if (root.visible && root.userData.targetKind === 'drone') targets.push(root);
        }
        const hits = this.raycaster.intersectObjects(targets, true);
        for (const hit of hits) {
            const deposit = hit.object.userData.deposits?.[hit.instanceId];
            if (deposit?.fieldId === this.activeInstanceId && deposit?.remaining > 0)
                return { kind: 'asteroid', id: deposit.id };
            const asteroidBatch = this.asteroidMeshes.find(({ mesh }) => mesh === hit.object);
            if (asteroidBatch && hit.instanceId !== undefined) {
                const node = this.asteroids[asteroidBatch.mesh.userData.nodeIndices[hit.instanceId]];
                if (node?.remaining && node.remaining > 0)
                    return { kind: 'asteroid', id: node.id };
            }
            const wreckBatch = this.wreckBatches.find(({ mesh }) => mesh === hit.object);
            if (wreckBatch && hit.instanceId !== undefined) {
                const node = this.wreckNodes[wreckBatch.mesh.userData.nodeIndices[hit.instanceId]];
                if (node) return { kind: 'wreck', id: node.id };
            }
            let object = hit.object;
            while (object) {
                const kind = object.userData.targetKind;
                const id = object.userData.targetId;
                if (kind && id)
                    return { kind, id, mount: object.userData.targetMount };
                object = object.parent;
            }
        }
        return undefined;
    }
    setCockpitVisible(visible) {
        if (this.cockpit) this.cockpit.visible = !!visible;
    }
    setDamageWarning(level, reduced = false) {
        this.reducedDamageEffects=reduced;
        const normalized = clamp(level, 0, 1);
        this.setShellStyle('--damage-warning', normalized.toFixed(3));
        if(this.shell){
            const stage=String(cockpitDamageStage(1-normalized));
            if(this.shell.dataset.damageStage!==stage)this.shell.dataset.damageStage=stage;
            const mode=String(reduced||this.reducedHyperdriveMotion);
            if(this.shell.dataset.reducedDamage!==mode)this.shell.dataset.reducedDamage=mode;
            const impact=normalized>(this.previousDamage??normalized)+.001;
            if(impact)this.damageImpactUntil=performance.now()+360;
            const pulse=String(performance.now()<(this.damageImpactUntil??0));
            if(this.shell.dataset.damageImpact!==pulse)this.shell.dataset.damageImpact=pulse;
        }
        this.previousDamage=normalized;
        const material = this.cockpitWarning?.material;
        if (material instanceof THREE.MeshBasicMaterial) {
            material.opacity = 0;
            material.transparent = true;
        }
    }
    observerWorldPointFromScreen(clientX, clientY, planeY = 0, out = this.tmpPosition) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0)
            return undefined;
        // The observer camera is top-down: screen X/Y becomes world X/Z,
        // while the placement height is supplied as a fixed horizontal plane.
        this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        this.observerPlacementPlane.normal.set(0, 1, 0);
        this.observerPlacementPlane.constant = -planeY;
        return this.raycaster.ray.intersectPlane(this.observerPlacementPlane, out) ?? undefined;
    }
    setHyperdriveFx(fx, progress, dt = 0, jump, arrivalGateId) {
        const state = fx || 'none';
        if (state !== this.hyperdriveFxState) this.hyperdriveFxPhase = 0;
        if (Number.isFinite(dt)) this.hyperdriveFxPhase += dt;
        this.hyperdriveFxState = state;
        this.hyperdriveFxProgress = Number.isFinite(progress) ? clamp(progress, 0, 1) : 0;
        if (this.shell && this.shell.dataset.hyperdriveFx !== state)
            this.shell.dataset.hyperdriveFx = state;
        if (!this.warpLens) return;
        updateWarp(this.warpLens, jump?.entrySign ? 'none' : state, this.hyperdriveFxProgress,
            this.hyperdriveFxPhase, this.camera.aspect, this.reducedHyperdriveMotion);
        updateWarpStreaks(this.warpStreaks,this.camera,state,this.hyperdriveFxProgress,
            this.hyperdriveFxPhase,Number.isFinite(dt)?dt:0,this.reducedHyperdriveMotion);
        if (jump?.entrySign && this.gateJump !== jump) alignGateFrames(this.jumpPointVisuals,jump);
        this.gateJump = jump;
        this.arrivalGateId = arrivalGateId;
    }
    updateObserverCamera(center, zoom, dt = 0) {
        const local=this.flightLighting?.local;
        if(local){local.active=false;local.sunlight=1;local.clock=0;}
        const x = center?.isVector3 ? center.x : Number(center?.[0] ?? 0);
        const y = center?.isVector3 ? center.y : Number(center?.[1] ?? 0);
        const z = center?.isVector3 ? center.z : Number(center?.[2] ?? 0);
        this.ringParticleDt = dt;
        this.camera.position.set(x, y + Math.max(1, Number(zoom) || 1), z);
        this.camera.up.set(0, 0, -1);
        this.camera.lookAt(x, y, z);
        this.fovTarget = 52;
        const previousFov = this.camera.fov;
        this.camera.fov += (this.fovTarget - this.camera.fov) * (1 - Math.exp(-7 * dt));
        if (Math.abs(this.camera.fov - previousFov) > 0.001)
            this.camera.updateProjectionMatrix();
        this.setCockpitVisible(false);
        this.updateDistantInstanceVisibility();
        this.skyRoot.position.copy(this.camera.position);
    }
    updateCamera(position, prevPosition, rotation, prevRotation, angularVelocity, speedRatio, afterburner, dt, alpha = 0, drive) {
        this.ringParticleDt = dt;
        // Presentation only: a bounded, smoothed response to speed change.
        // It never modifies the camera's flight orientation or ship physics.
        if(this.flightCueSpeed===undefined || dt<=0 || dt>.25){this.flightCueSpeed=speedRatio;this.flightCueAccel=0;}
        else {
            const accel=clamp((speedRatio-this.flightCueSpeed)/dt,-1,1);
            this.flightCueSpeed=speedRatio;
            this.flightCueAccel+=(accel-(this.flightCueAccel??0))*(1-Math.exp(-4*dt));
        }
        this.camera.position.fromArray(position);
        if (prevPosition && (alpha > 0 || dt > 0)) {
            this.tmpPrevPos.set(prevPosition[0], prevPosition[1], prevPosition[2]);
            this.camera.position.lerpVectors(this.tmpPrevPos, this.camera.position, alpha);
        }
        this.camera.quaternion.fromArray(rotation);
        if (prevRotation && (alpha > 0 || dt > 0)) {
            this.tmpPrevQuat.fromArray(prevRotation);
            this.tmpCurQuat.copy(this.camera.quaternion);
            this.camera.quaternion.copy(this.tmpPrevQuat).slerp(this.tmpCurQuat, alpha);
        }
        this.updateDistantInstanceVisibility();
        this.skyRoot.position.copy(this.camera.position);
        // Tighter FOV swing so the cockpit frame doesn't punch in.
        this.fovTarget = (afterburner ? 80 : 70 + speedRatio * 2.0) + (this.reducedHyperdriveMotion?0:(this.raceSpeedIntensity??0)*3+clamp(this.flightCueAccel,-1,1)*.65);
        if (drive === 'active' || drive === 'gate') this.fovTarget = drive === 'active' && !this.reducedHyperdriveMotion ? 74 : 70;
        this.updateRaceSpeedLines(dt);
        const previousFov = this.camera.fov;
        this.camera.fov += (this.fovTarget - this.camera.fov) * (1 - Math.exp(-5 * dt));
        if (Math.abs(this.camera.fov - previousFov) > 0.001)
            this.camera.updateProjectionMatrix();
        // The cockpit sprite pulls back a touch under afterburner. Drives
        // --cockpit-zoom, consumed as a scale by the frame/vignette overlays.
        const cockpitZoomTarget = afterburner ? COCKPIT_ZOOM_BURN : COCKPIT_ZOOM_IDLE;
        this.cockpitZoom += (cockpitZoomTarget - this.cockpitZoom) * (1 - Math.exp(-8 * dt));
        this.setShellStyle('--cockpit-zoom', this.cockpitZoom.toFixed(4));
        // The grime plane is a camera-space overlay, so widening the FOV
        // recedes it exactly as far as the starfield — the dirt reads as part
        // of the sky instead of sitting on the glass. Counter three quarters
        // of that FOV swing so the grime recedes only ~25% as far as the
        // stars: it hugs the canopy while the sky pulls back. Scale x/y only —
        // a uniform scale about the camera origin cancels out and does nothing.
        //   - cruise FOV 70°: grime scale = 1.000
        //   - mid FOV    74°: grime scale = 1.057
        //   - afterburn  80°: grime scale = 1.149  (quarter the starfield recede)
        if (this.cockpit) {
            const baseHalfFovTan = Math.tan(70 * 0.5 * Math.PI / 180);
            const currentHalfFovTan = Math.tan(this.camera.fov * 0.5 * Math.PI / 180);
            const fovCompScale = currentHalfFovTan / baseHalfFovTan;
            const grimeScale = 0.25 + 0.75 * fovCompScale;
            this.cockpit.scale.set(grimeScale, grimeScale, 1);
        }
        const shiftX = clamp(-angularVelocity[1] * 2.4, -7, 7);
        const shiftY = clamp(angularVelocity[0] * 1.8 - speedRatio * 1.4 + (this.reducedHyperdriveMotion?0:this.flightCueAccel*.8), -5, 4);
        const roll = clamp(-angularVelocity[2] * 0.30, -1.2, 1.2);
        this.setShellStyle('--cockpit-shift-x', `${shiftX.toFixed(2)}px`);
        this.setShellStyle('--cockpit-shift-y', `${shiftY.toFixed(2)}px`);
        this.setShellStyle('--cockpit-roll', `${roll.toFixed(2)}deg`);
    }
    setUtilityBeam(active, mode, start, end) {
        if (!active || !end) {
            this.utilityBeam.visible = false;
            this.utilityBeamMaterial.opacity = 0;
            return;
        }
        const a = tupleToVector(start, this.tmpPosition);
        const b = tupleToVector(end, this.forward);
        const distance = a.distanceTo(b);
        this.utilityBeam.position.copy(a).lerp(b, 0.5);
        this.utilityBeam.scale.set(mode === 'mining' ? 0.62 : 1.05, distance, mode === 'mining' ? 0.62 : 1.05);
        this.utilityBeam.quaternion.setFromUnitVectors(UP_AXIS, this.tmpScale.copy(b).sub(a).normalize());
        this.utilityBeamMaterial.color.setHex(mode === 'mining' ? 0xe2b45e : 0x74d5c4);
        this.utilityBeamMaterial.opacity = 0.54 + Math.sin(performance.now() * 0.03) * 0.18;
        this.utilityBeam.visible = true;
    }
    showFlareSalvo(salvo) {
        // Several pilots of a squadron can have flares in the air at once.
        const salvos=this.flareSalvos??=[];
        let view=salvos.find(v=>v.salvo===salvo)??salvos.find(v=>!v.salvo);
        if(!view)salvos.push(view={mesh:salvos.length?createFlareFx():this.flareMesh??=createFlareFx()});
        const {mesh}=view,u=mesh.material.uniforms;
        mesh.position.copy(salvo.origin);
        u.drift.value.copy(salvo.drift);
        for(let i=0;i<6;i++){
            u.starts.value[i].copy(salvo.starts[i]);
            u.dirs.value[i].copy(salvo.directions[i]);
        }
        u.age.value=0;
        view.salvo=salvo;
        this.scene.add(mesh);
    }
    clearFlares() {
        for(const view of this.flareSalvos??[]){view.mesh.removeFromParent();view.salvo=undefined;}
    }
    // `others` holds the devices of the other pilots in a Squadron Run.
    syncTacticalDevices(state,alpha=0,others) {
        this.tacticalFx=this.syncDeviceFx(this.tacticalFx,state,alpha);
        if(!others&&!this.squadFx)return;
        const views=this.squadFx??=[];
        for(let i=Math.max(views.length,others?.length??0)-1;i>=0;i--)views[i]=this.syncDeviceFx(views[i],others?.[i],alpha);
    }
    syncDeviceFx(fx,state,alpha) {
        if(!state?.live){
            if(fx?.root.parent===this.scene)fx.root.removeFromParent();
            return fx;
        }
        fx??=new TacticalDeviceFx();
        if(fx.root.parent!==this.scene)this.scene.add(fx.root);
        fx.sync(state,alpha);
        return fx;
    }
    prepareFlakBursts() {
        if(this.flakBursts)return;
        this.flakBursts=Array.from({length:12},(_,i)=>{
            const burst=createShipExplosion([0,0,0],2,{variant:'flak',seed:i+1});
            burst.age=0;
            return burst;
        });
        this.flakBurstIndex=0;
    }
    spawnFlakBurst(point) {
        this.prepareFlakBursts();
        const burst=this.flakBursts[this.flakBurstIndex];
        this.flakBurstIndex=(this.flakBurstIndex+1)%this.flakBursts.length;
        burst.update(-burst.age);
        burst.age=0;
        burst.object.position.copy(point);
        this.scene.add(burst.object);
    }
    spawnExplosion(position, hostile = true, scale = 1, velocity, options = {}) {
        const effect = options.variant ? this.blasts.acquire(position,scale,{...options,velocity}) :
            createShipExplosion(position,scale,{velocity,capital:options.capital});
        // Intercepted ordnance must not occupy the slots for ship losses.
        if(scale>=1.3 && !this.reducedDamageEffects)this.hullFlashes.add(effect);
        this.scene.add(effect.object);
        this.effects.push(effect);
        return effect;
    }

    detachCargoPod(ship,mount) {
        const pod=this.shipMeshes.get(ship.id)?.userData.corvetteParts?.[mount.index];
        if(!pod?.visible)return;
        const effect=createDetachedPod(pod,ship,mount.normal[0]);
        pod.visible=false;this.scene.add(effect.object);this.effects.push(effect);
    }
    beginPilotLoss(session, ship, online = false) {
        const {variant} = ship;
        const model = this.glbShipModels.get(variant);
        const half = SHIP_COLLIDER_EXTENTS[variant];
        if (!this.camera || !model || !half || !ship.rotation || !ship.velocity || this.contextLost ||
            session.save.settings.reducedDamageEffects || this.motionPreference?.matches) return false;
        this.endPilotLoss();
        const hull = this.createGlbShipMesh(ship,model,GLB_SHIP_CONFIG[variant],variant);
        hull.scale.setScalar(hull.userData.baseScale / npcShipScaleForVariant(variant));
        this.pilotLoss = new PilotLoss(ship,hull,half,online,this.skyTime);
        return true;
    }
    endPilotLoss() {
        this.pilotLoss?.dispose(this);
        this.pilotLoss = undefined;
    }
    spawnPilotWreck(ship, explosionScale) {
        // A world snapshot can remove the victim before the reliable death
        // event arrives. The local pilot also has no exterior mesh in flight.
        let source = this.shipMeshes.get(ship.id);
        if (source?.userData.variant !== ship.variant) source = null;
        let temporary;
        const model = this.glbShipModels.get(ship.variant);
        if (!source?.userData.glb && model) {
            temporary = this.createGlbShipMesh(ship, model, GLB_SHIP_CONFIG[ship.variant], ship.variant);
            temporary.scale.setScalar(temporary.userData.baseScale / npcShipScaleForVariant(ship.variant));
            source = temporary;
        }
        try {
            const anchor = this.spawnShipWreck(ship, ship.variant, explosionScale, [], source ?? null);
            // The live mesh may still be interpolating an earlier snapshot.
            anchor.position.fromArray(ship.position);
            if (anchor.userData.wreckSections && ship.rotation) anchor.quaternion.fromArray(ship.rotation);
            return anchor;
        } finally {
            if (temporary) this.disposeGlbShip(temporary);
        }
    }
    spawnShipWreck(ship, variant, explosionScale, sections=[], source=this.shipMeshes?.get(ship.id), debris) {
        if (source) source.userData.destroyed = true;
        const fragments=createHullDebris(ship.position,Math.max(.5,explosionScale*.65),ship.velocity,ship.capitalClass?1:0,this.shardTemplate,debris);
        this.scene.add(fragments.object);this.effects.push(fragments);
        // Retire older cosmetic wrecks before debris-heavy battles accumulate
        // draw calls. Stationary salvage nodes remain entirely separate.
        const limit=this.qualityMode==='low'||this.touchDevice||this.isIOS||this.viewportWidth<1000?3:6;
        const wrecks=this.effects.filter(effect=>effect.combatWreck&&effect.life>0);
        const oldest = wrecks.find(wreck => wreck.life > 1);
        if(wrecks.length>=limit && oldest) oldest.life=1;
        let effect;
        if(source?.userData.glb){
            this.syncCapitalParts(source,ship);
            this.wreckFactory??=new ShipWreckFactory();
            const hardware=[...(this.turretMeshes?.values()??[])].filter(mesh=>mesh.visible&&mesh.userData.attachment?.ownerId===ship.id);
            effect=this.wreckFactory.create(source,ship,hardware,this.wreckLayouts??{},{debris});
            if(effect){this.scene.add(effect.object);this.effects.push(effect);}
        }
        for(const body of sections){
            const visual=effect?.releaseSection(body.key,body.origin,source.userData.baseScale,body);
            // A death can beat the model download. The actual collision surface
            // gives that section a visible hull even on a cold or offline start.
            let mesh=visual?.mesh;
            if(!mesh){
                const g=new THREE.BufferGeometry();
                g.setAttribute('position',new THREE.BufferAttribute(body.meshVerts,3));
                g.setIndex(new THREE.BufferAttribute(body.meshIndices,1));g.computeVertexNormals();
                mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x626977,roughness:.88,side:THREE.DoubleSide}));
            }
            mesh.name=body.id;mesh.position.copy(body.position);mesh.quaternion.copy(body.rotation);
            this.scene.add(mesh);
            (this.coverVisuals??=new Map()).set(body,{mesh,fade:1,cool:visual?.cool,dispose:visual?.dispose??(()=>this.disposeObject(mesh))});
        }
        return effect?.object??fragments.object;
    }
    syncCover(alpha,dt){
        for(const [body,view] of this.coverVisuals){
            const mesh=view.mesh;
            view.cool?.(body.age);
            mesh.position.lerpVectors(body.prevPosition,body.position,alpha);
            mesh.quaternion.slerpQuaternions(body.prevRotation,body.rotation,alpha);
            if(body.retired){
                view.fade=Math.max(0,view.fade-dt);
                mesh.scale.setScalar(view.fade);
                if(!view.fade){mesh.removeFromParent();view.dispose();this.coverVisuals.delete(body);}
            }
        }
    }

    shieldImpactPoint(actor, extents, impact, origin, out = this.shieldImpactWorld ??= new THREE.Vector3()) {
        const local = this.shieldImpactLocal ??= new THREE.Vector3();
        const ray = this.shieldImpactRay ??= new THREE.Vector3();
        const inverse = this.shieldImpactInverse ??= new THREE.Quaternion();
        const center = this.shieldImpactCenter ??= new THREE.Vector3();
        center.fromArray(actor.position);
        inverse.fromArray(actor.rotation).invert();
        if (impact?.isVector3) local.copy(impact); else local.fromArray(impact ?? actor.position);
        local.sub(center).applyQuaternion(inverse);
        const sx=extents[0]*1.8, sy=extents[1]*1.8, sz=extents[2]*1.8;
        if (origin) {
            if (origin.isVector3) ray.copy(origin); else ray.fromArray(origin);
            ray.sub(center).applyQuaternion(inverse);
            ray.set((local.x-ray.x)/sx,(local.y-ray.y)/sy,(local.z-ray.z)/sz);
        }
        local.set(local.x/sx,local.y/sy,local.z/sz);
        const aa=origin ? ray.lengthSq() : 0;
        const bb=local.dot(ray), cc=local.lengthSq()-1;
        const discriminant=bb*bb-aa*cc;
        if (aa>1e-12 && discriminant>=0) local.addScaledVector(ray,(-bb-Math.sqrt(discriminant))/aa);
        else if (local.lengthSq()>1e-12) local.normalize();
        else local.set(0,0,1);
        return out.set(local.x*sx,local.y*sy,local.z*sz).applyQuaternion(inverse.invert()).add(center);
    }
    weaponImpact(actor, extents, impact, origin, weapon, color, heavy = false) {
        const shielded=actor?.shield>0 && shieldBypassFor(weapon ?? {}, actor)<1;
        const point=shielded ? this.shieldImpactPoint(actor,extents,impact,origin) : impact;
        const position=point?.isVector3 ? point.toArray() : point;
        // Surface normal from the hull/shield ellipsoid and the shot direction
        // let the hit spray, skitter or punch through like the weapon would.
        const centre=this.impactCentre ??= new THREE.Vector3();
        const inverse=this.impactInverse ??= new THREE.Quaternion();
        if(actor.cover){centre.copy(actor.position);inverse.copy(actor.rotation).invert();}
        else {centre.fromArray(actor.position);inverse.fromArray(actor.rotation).invert();}
        const local=(this.impactLocal ??= new THREE.Vector3()).fromArray(position).sub(centre).applyQuaternion(inverse);
        local.set(local.x/Math.max(.1,extents[0]**2),local.y/Math.max(.1,extents[1]**2),local.z/Math.max(.1,extents[2]**2));
        if(local.lengthSq()<1e-12)local.set(0,0,1);
        const normal=local.applyQuaternion(inverse.invert()).normalize().toArray();
        const from=(this.impactFrom ??= new THREE.Vector3());
        if(origin?.isVector3)from.copy(origin);else if(origin)from.fromArray(origin);else from.copy(centre).addScaledVector(local,4);
        const direction=from.sub(this.impactLocal.fromArray(position)).negate().normalize().toArray();
        this.laserFx ??= new LaserFx(this.scene, this.effects);
        const kind=weapon?.kind ?? (heavy ? 'missile' : 'laser');
        // Scorches ride on a rendered NPC hull; the player's hull is the camera.
        const attach=shielded||actor?.id===undefined ? undefined : this.shipMeshes?.get(actor.id);
        this.laserFx.weaponImpact({position,normal,direction,kind,color,heavy,shielded,attach,noScorch:!attach,tint:weapon?.tint});
        return point;
    }
    flashShield(actor, extents, remaining, player = false, impact, origin) {
        this.shieldFields ??= new Map();
        const id = player ? 'player' : actor.id;
        let field = this.shieldFields.get(id);
        if (!field) {
            // Bounded reusable shells: one draw per active shield, shared geometry,
            // no particles, lights, textures or postprocessing pass.
            if (this.shieldFields.size >= 64) {
                for (const [oldId, candidate] of this.shieldFields) {
                    if (!candidate.visible) { this.shieldFields.delete(oldId); field = candidate; break; }
                }
                if (!field) return;
            } else {
                this.shieldFieldGeometry ??= new THREE.SphereGeometry(1, 20, 12);
                this.shieldFieldGeometry.userData.shared = true;
                field = new THREE.Mesh(this.shieldFieldGeometry, createFlightEffectMaterial({
                    uniforms: {fade: {value: 1}, interior: {value: 0},
                        hits: {value: Array.from({length:4},()=>new THREE.Vector3(0,0,1))},
                        ages: {value: [1,1,1,1]}},
                    vertexShader: `varying vec3 surface;
                        void main(){surface=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
                    fragmentShader: `uniform float fade; uniform float interior; uniform vec3 hits[4]; uniform float ages[4]; varying vec3 surface;
                        void main(){vec3 direction=normalize(surface);float glow=0.;float core=0.;
                        for(int i=0;i<4;i++){float age=ages[i];
                        // Unused/expired contacts must not run four expensive
                        // ripple calculations across every shield fragment.
                        if(age>=.25)continue;
                        float life=max(0.,1.-age/.25);
                        float angle=acos(clamp(dot(direction,hits[i]),-1.,1.));
                        float radius=.10+age*3.5;
                        float band=(angle-radius)/(.035+age*.12);
                        float ring=exp(-band*band);
                        float spot=exp(-angle*angle/(.018+age*.28));
                        glow+=(spot*.40+ring*.60)*life;core+=exp(-angle*angle/.009)*life;}
                        float a=min(.8,glow)*fade; a*=mix(1.,.16,interior);
                        gl_FragColor=vec4(mix(vec3(.10,.58,1.),vec3(.75,.96,1.),min(1.,core)),a);}`,
                    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
                    blending: THREE.AdditiveBlending,
                }));
                field.raycast = ignoreRaycast;
                this.scene.add(field);
            }
            this.shieldFields.set(id, field);
        }
        field.userData.actor = actor;
        field.userData.player = player;
        field.userData.remaining = remaining;
        field.userData.duration = .25; // Visual hit flash only; damage has no timing window.
        // An ellipsoid enclosing the box corners follows the ship's orientation.
        field.scale.set(extents[0] * 1.8, extents[1] * 1.8, extents[2] * 1.8);
        const slot = field.visible ? (field.userData.hitCursor ?? 0) % 4 : 0;
        if (!field.visible) field.material.uniforms.ages.value.fill(1);
        field.userData.hitCursor = slot + 1;
        const point = this.shieldImpactPoint(actor, extents, impact, origin);
        const hit = field.material.uniforms.hits.value[slot];
        hit.copy(point).sub(this.shieldImpactCenter).applyQuaternion(this.shieldImpactInverse.fromArray(actor.rotation).invert());
        hit.set(hit.x / field.scale.x, hit.y / field.scale.y, hit.z / field.scale.z).normalize();
        field.material.uniforms.ages.value[slot] = 0;
        field.material.uniforms.interior.value = player ? 1 : 0;
        field.visible = true;
        this.updateShieldField(field, 0);
    }
    updateShieldField(field, dt) {
        const data = field.userData;
        data.remaining -= dt;
        const ages=field.material.uniforms.ages.value;
        for(let i=0;i<4;i++) ages[i]+=dt;
        const actor = data.actor;
        if (data.remaining <= 0 || actor.hull <= 0 || actor.shield <= 0) {
            field.visible = false;
            return;
        }
        const hull = data.player ? null : this.shipMeshes.get(actor.id);
        if (hull) { field.position.copy(hull.position); field.quaternion.copy(hull.quaternion); }
        else { field.position.fromArray(actor.position); field.quaternion.fromArray(actor.rotation); }
        field.material.uniforms.fade.value = Math.min(1, data.remaining / data.duration);
    }
    spawnImpact(position, color = 0xffc36a, heavy = false) {
        // Gauntlet overhaul: layered hit (flash + spark burst + embers) lives in
        // laserFx.js; heavy hits (missiles) add a slower ember afterglow.
        this.laserFx ??= new LaserFx(this.scene, this.effects);
        this.laserFx.impact(position, color, heavy);
    }
    // Rock hit: matte chip + dust burst on top of the impact spark (see
    // laserFx.js rockImpact). `rockCenter` biases the debris outward from the
    // surface so chips fly off the belt instead of through it.
    spawnRockImpact(position, rockCenter) {
        this.laserFx ??= new LaserFx(this.scene, this.effects);
        this.laserFx.rockImpact(position, rockCenter);
    }
    spawnSalvageRelease(position, direction, released) {
        this.laserFx ??= new LaserFx(this.scene, this.effects);
        this.laserFx.salvageRelease(position,direction,released);
    }
    spawnSalvageImpact(position, center) {
        this.laserFx ??= new LaserFx(this.scene, this.effects);
        this.laserFx.salvageImpact(position,center);
    }
    showDisabledCapitalMount(id,position,rotation,actor,index) {
        const m=capitalHull(actor).mounts[index],direction=(this.tmpDisabledDirection??=new THREE.Vector3()).fromArray(m.normal).applyQuaternion(rotation);
        this.showTurret(id,position,direction,m.size,m.kind==='battery'?'laser':m.kind,rotation,m.side,0,m.visualScale??112.9/m.hullHalfLength,m.axis,actor,index);
        // Keep the wrecked armored pedestal and yaw housing attached; damage
        // hides barrels and chars its own materials without affecting other guns.
    }
    removeCapitalCharge(id,glow) {
        glow.removeFromParent();
        glow.material.dispose();
        this.capitalCharges.delete(id);
        if(!this.capitalCharges.size){
            this.capitalChargeGeometry.dispose();
            this.capitalChargeGeometry=undefined;
        }
    }
    showCapitalCharge(id,position,amount,actor,color=0xffb34d,attach=true) {
        this.capitalCharges??=new Map();
        let glow=this.capitalCharges.get(id);
        if(!glow){
            this.capitalChargeGeometry??=new THREE.SphereGeometry(1,8,6);
            glow=new THREE.Mesh(this.capitalChargeGeometry,new THREE.MeshBasicMaterial({color:0xffb34d,transparent:true,depthWrite:false}));
            glow.userData.ownerId=actor?.id;
            this.capitalCharges.set(id,glow);this.scene.add(glow);
        }
        if(actor&&attach){
            const a=glow.userData.attachment??={ownerId:actor.id,position:new THREE.Vector3(),origin:new THREE.Vector3(),q:new THREE.Quaternion()};
            a.position.copy(position).sub(a.origin.fromArray(actor.position)).applyQuaternion(a.q.fromArray(actor.rotation).invert());
        }
        glow.material.color.setHex(color);glow.position.copy(position);glow.scale.setScalar(1.2+amount);glow.material.opacity=.25+amount*.45;glow.userData.life=.12;glow.visible=true;
    }
    createMountedTurret(kind,size,pedestal,footprintScale,capitalClass) {
        if(kind!=='broadside'){
            if(kind==='capital')return createCruiserTurret();
            if(capitalClass==='cruiser'&&kind==='pdc')return createCruiserPdc();
            return createTurretModel(kind,size,pedestal,footprintScale);
        }
        if(!this.broadsideModel)return;
        const mesh=this.broadsideModel.clone(true);
        mesh.name='broadside-S';mesh.userData.pedestal=0;
        mesh.userData.local=new THREE.Vector3();mesh.userData.inverse=new THREE.Quaternion();
        mesh.userData.yaw=mesh.getObjectByName('yaw');mesh.userData.pitch=mesh.getObjectByName('pitch');
        mesh.userData.yaw.matrixAutoUpdate=mesh.userData.pitch.matrixAutoUpdate=true;
        mesh.traverse(o=>{if(o.isMesh){o.geometry.userData.shared=true;o.material=o.material.clone();o.material.userData.borrowedTextures=true;
            o.material.color.multiply(shipPaintBalance(this.systemId));}});
        return mesh;
    }
    paintTurretFromTemplate(mesh,variant) {
        const paintVariant = GLB_SHIP_CONFIG[variant]?.turretPaintVariant;
        const paintModel = paintVariant && this.glbShipModels.get(paintVariant);
        if (paintModel) {
            if (!paintModel.userData.turretArmorMaterial)
                paintModel.traverse(o => { if (!paintModel.userData.turretArmorMaterial && o.material?.map) paintModel.userData.turretArmorMaterial = o.material; });
            paintFrigateTurret(mesh, paintModel.userData.turretArmorMaterial, shipPaintBalance(this.systemId));
        }
    }
    paintHullTurret(mesh,hull,hullId,actor) {
        if(mesh.userData.fleetPainted)return;
        let armor;
        hull?.traverse(o=>{if(!armor&&o.isMesh&&o.material?.map&&!/glass|canopy|window/i.test(o.material.name))armor=o.material;});
        paintFrigateTurret(mesh,armor);
        applyFleetPaint(mesh,hullId,actor);
        const coats=new Set();
        mesh.traverse(o=>{if(o.material?.userData.paintTint?.isColor)coats.add(o.material);});
        balanceShipPaint(mesh,coats,this.systemId);
        mesh.userData.fleetPainted=true;
    }
    showTurret(id,position,direction,size,kind='laser',rotation,side=1,pedestal=0,hullScale=1,axis=1,actor,mountIndex) {
        // The cockpit camera is at the ship origin and its exterior hull is
        // omitted. Drawing own-ship turrets would expose them through the canopy.
        if(id.startsWith('player-'))return;
        mountIndex??=Number(id.slice(id.lastIndexOf('-')+1));
        const reviewedMount=TURRET_LAYOUTS[actor?.combatFit?.hullId]?.[mountIndex];
        const footprintScale=reviewedMount?.footprintScale??1;
        const embedded=this.shipMeshes?.get(actor?.id)?.userData.embeddedTurrets?.[mountIndex];
        if(FIGHTER_PAINTS[actor?.variant] && !this.shipMeshes.get(actor.id)?.userData.glb)return;
        if(embedded){
            if(actor.variant==='picket')setFrigateComponentDamage(embedded,actor.capitalMountHull[mountIndex],capitalHull(actor).mounts[mountIndex].hull);
            const local=embedded.userData.local.copy(direction).applyQuaternion(embedded.getWorldQuaternion(embedded.userData.inverse).invert());
            const sign=embedded.userData.positiveZ?1:-1;
            embedded.userData.yaw.rotation.y=Math.atan2(sign*local.x,sign*local.z);
            embedded.userData.pitch.rotation.x=-sign*Math.atan2(local.y,Math.hypot(local.x,local.z));return;
        }
        this.turretMeshes??=new Map();
        let mesh=this.turretMeshes.get(id);
        if(mesh && (mesh.name!==`${kind}-${size}` || mesh.userData.pedestal!==pedestal || (mesh.userData.footprintScale??1)!==footprintScale)) {
            this.scene.remove(mesh);this.disposeObject(mesh);this.turretMeshes.delete(id);mesh=null;
        }
        if(!mesh) {
            mesh=this.createMountedTurret(kind,size,pedestal,footprintScale,actor?.capitalClass);
            if(!mesh)return;
            this.scene.add(mesh);this.turretMeshes.set(id,mesh);
        }
        if(actor){
            const a=mesh.userData.attachment??={ownerId:actor.id,position:new THREE.Vector3(),direction:new THREE.Vector3(),previousDirection:new THREE.Vector3(),renderDirection:new THREE.Vector3(),q:new THREE.Quaternion(),origin:new THREE.Vector3()};
            a.q.copy(rotation).invert();a.position.copy(position).sub(a.origin.fromArray(actor.position)).applyQuaternion(a.q);
            if(a.stamp!==actor.lifetime){a.previousDirection.copy(a.direction);a.stamp=actor.lifetime;}
            a.direction.copy(direction).applyQuaternion(a.q);if(a.previousDirection.lengthSq()<.1)a.previousDirection.copy(a.direction);
            a.axis=axis;a.side=side;
        }
        this.paintTurretFromTemplate(mesh,this.shipMeshes?.get(actor?.id)?.userData.variant);
        if(reviewedMount?.reviewed&&reviewedMount.normal) {
            mesh.userData.surfaceRotation??=droneDockRotation(reviewedMount.normal,reviewedMount.restDirection);
            if(mesh.userData.attachment)mesh.userData.attachment.surfaceRotation=mesh.userData.surfaceRotation;
            this.paintHullTurret(mesh,this.shipMeshes?.get(actor.id),actor.combatFit.hullId,actor);
        }
        if(actor?.capitalMountHull){
            mesh.userData.targetKind='ship';mesh.userData.targetId=actor.id;
            mesh.userData.targetMount=mountIndex;
            const i=mesh.userData.targetMount,m=capitalHull(actor).mounts[i];
            if(m.normal&&!mesh.userData.surfaceRotation)mesh.userData.surfaceRotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3().fromArray(m.normal));
            if(mesh.userData.attachment)mesh.userData.attachment.surfaceRotation=mesh.userData.surfaceRotation;
            paintFrigateTurret(mesh,this.shipMeshes.get(actor.id)?.userData[actor.capitalClass==='cruiser'?'cruiserArmorMaterial':'frigateArmorMaterial']);
            setFrigateComponentDamage(mesh,actor.capitalMountHull[i],m.hull);
        }
        mesh.scale.setScalar((size==='M'?1.3:1)*hullScale);
        mesh.userData.expiresAt=(this.skyTime??0)+.25;
        // After the first presentation, syncTurretAttachments owns the world
        // pose. Keep each tick's aim above, but don't rotate the entire gun
        // twice or move it ahead of its hull between draws. Picking and wreck
        // attachment both read the most recently presented hull and guns.
        if(actor && mesh.userData.attachment.presented)return;
        mesh.position.copy(position);
        if(rotation)mesh.quaternion.copy(rotation);else mesh.quaternion.identity();
        if(mesh.userData.surfaceRotation)mesh.quaternion.multiply(mesh.userData.surfaceRotation);
        else if(axis===0)mesh.rotateZ(-side*Math.PI/2);
        else if(side<0)mesh.rotateX(Math.PI);
        const local=mesh.userData.local.copy(direction).applyQuaternion(mesh.userData.inverse.copy(mesh.quaternion).invert());
        mesh.userData.yaw.rotation.y=Math.atan2(-local.x,-local.z);
        mesh.userData.pitch.rotation.x=Math.atan2(local.y,Math.hypot(local.x,local.z));
        mesh.visible=true;
    }
    createCombatBeam() {
        const beam=new THREE.Mesh(new THREE.CylinderGeometry(.035,.08,1,4),new THREE.MeshBasicMaterial({
            transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending,
        }));
        beam.name='combat-beam';
        return beam;
    }
    setCombatBeamPilot(beam,lancePilot) {
        const data=beam.userData;
        // Only the lance crosses the cockpit at this width. Its cylinder spans
        // the full shot, so evaluate the fade at each fragment, not its endpoints.
        if(Boolean(lancePilot)!==Boolean(data.lancePilot)){
            const material=beam.material;
            if(lancePilot){
                data.pilotCentre??={value:new THREE.Vector3()};
                material.onBeforeCompile=shader=>{
                    shader.uniforms.pilotCentre=data.pilotCentre;
                    shader.vertexShader='varying vec3 lancePoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
                        '#include <project_vertex>\nlancePoint=(modelMatrix*vec4(transformed,1.)).xyz;');
                    shader.fragmentShader='varying vec3 lancePoint; uniform vec3 pilotCentre;\n'+shader.fragmentShader.replace('#include <color_fragment>',
                        '#include <color_fragment>\ndiffuseColor.a*=smoothstep(15.,60.,distance(lancePoint,cameraPosition))*smoothstep(10.,30.,distance(lancePoint,pilotCentre));');
                };
            }else material.onBeforeCompile=THREE.Material.prototype.onBeforeCompile;
            material.needsUpdate=true;
        }
        data.lancePilot=lancePilot;
    }
    showCombatBeam(id,start,end,color,player,life=.09,width=1,lancePilot) {
        this.combatBeams ??= new Map();
        let beam=this.combatBeams.get(id);
        if(!beam) {
            if(this.combatBeams.size>=24) {
                const expired=[...this.combatBeams].find(([,b])=>!b.visible);
                if(!expired)return;
                this.combatBeams.delete(expired[0]);beam=expired[1];
            } else {
                beam=this.createCombatBeam();
                this.scene.add(beam);
            }
            this.combatBeams.set(id,beam);
        }
        const data=beam.userData;
        this.setCombatBeamPilot(beam,lancePilot);
        data.start ??= new THREE.Vector3();
        data.end ??= new THREE.Vector3();
        data.localStart ??= new THREE.Vector3();
        data.direction ??= new THREE.Vector3();
        data.inverse ??= new THREE.Quaternion();
        data.start.copy(start);data.end.copy(end);data.playerAttached=Boolean(player);
        if(player) {
            data.inverse.fromArray(player.rotation).invert();
            data.localStart.copy(start).sub(data.direction.fromArray(player.position)).applyQuaternion(data.inverse);
        }
        const light=beam.material.color.setHex(color).multiplyScalar(1.62);
        light.r+=.21;light.g+=.20;light.b+=.14;
        beam.material.opacity=0.9;
        beam.visible=true;beam.scale.x=beam.scale.z=width;data.fade=life>.1?life:.035;data.life=life;data.fresh=true;
        this.positionCombatBeam(beam);
    }
    positionCombatBeam(beam) {
        const data=beam.userData;
        // Match the interpolated cockpit pose, not the last simulation tick.
        // The far end stays at the actual raycast hit: this is cosmetic only.
        if(data.lancePilot)data.pilotCentre.value.fromArray(data.lancePilot.position);
        if(data.playerAttached) data.start.copy(data.localStart).applyQuaternion(this.camera.quaternion).add(this.camera.position);
        beam.position.copy(data.start).lerp(data.end,0.5);
        beam.scale.y=data.start.distanceTo(data.end);
        beam.quaternion.setFromUnitVectors(UP_AXIS,data.direction.subVectors(data.end,data.start).normalize());
    }
    showPdcTracer(start,end,color) {
        // Short moving streaks distinguish PDC rounds from tracking-laser beams.
        // Damage is resolved by the shared ray cast; these are cosmetic only.
        this.pdcTracers??=[];
        let tracer=this.pdcTracers.find(mesh=>!mesh.visible);
        if(!tracer){
            if(this.pdcTracers.length>=64)return;
            tracer=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.055,1,4),new THREE.MeshBasicMaterial({color,depthWrite:false}));
            tracer.userData.start=new THREE.Vector3();tracer.userData.end=new THREE.Vector3();
            tracer.userData.direction=new THREE.Vector3();
            this.scene.add(tracer);this.pdcTracers.push(tracer);
        }
        const data=tracer.userData;
        data.start.copy(start);data.end.copy(end);data.distance=start.distanceTo(end);
        data.duration=Math.max(0.06,data.distance/750);data.life=data.duration;data.fresh=true;
        data.direction.subVectors(end,start).normalize();
        tracer.material.color.setHex(color);tracer.visible=true;
        tracer.scale.y=Math.min(8,data.distance);
        tracer.position.copy(start).addScaledVector(data.direction,tracer.scale.y/2);
        tracer.quaternion.setFromUnitVectors(UP_AXIS,data.direction);
    }
    updatePdcTracers(dt) {
        for(const tracer of this.pdcTracers??[]){
            if(!tracer.visible)continue;
            const data=tracer.userData;if(data.fresh){data.fresh=false;continue;}data.life-=dt;
            tracer.visible=data.life>0;
            const progress=Math.min(1,1-data.life/data.duration);
            tracer.position.copy(data.start).addScaledVector(data.direction,tracer.scale.y/2+(data.distance-tracer.scale.y)*progress);
        }
    }
    createRailPlume() {
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(18*3),3).setUsage(THREE.DynamicDrawUsage));
        const cloud=new THREE.Points(geometry,new THREE.PointsMaterial({
            map:this.weaponCloudTexture('smoke'), color:0xbac9cf,
            size:1.1,transparent:true,opacity:.28,depthWrite:false,
            sizeAttenuation:true,
        }));
        cloud.name='rail-plume';
        cloud.userData.velocity=new THREE.Vector3();
        cloud.frustumCulled=false;cloud.raycast=ignoreRaycast;
        cloud.visible=false;
        this.scene.add(cloud);
        (this.railPlumes??=[]).push(cloud);
        return cloud;
    }
    spawnRailPlume(start, direction, velocity) {
        const cloud=this.railPlumes?.find(p=>!p.visible) ??
            ((this.railPlumes?.length??0)<8?this.createRailPlume():undefined);
        if(!cloud)return;
        cloud.position.copy(start);cloud.quaternion.setFromUnitVectors(FORWARD_AXIS,direction);
        cloud.userData.velocity.fromArray(velocity);cloud.userData.age=0;cloud.userData.fresh=true;
        cloud.visible=true;this.shapeRailPlume(cloud);
    }
    shapeRailPlume(cloud) {
        const age=cloud.userData.age,points=cloud.geometry.attributes.position;
        // A compact discharge cloud followed by sparse expanding puffs along
        // the shot. No new objects, textures or buffers during animation.
        for(let i=0;i<18;i++) {
            const angle=i*2.3999632297,spread=(.12+age*1.65)*(1+(i%3)*.27);
            points.setXYZ(i,Math.cos(angle)*spread,Math.sin(angle)*spread,1.6+i*.65+(i%3)*.23+age*(3+i*.12));
        }
        points.needsUpdate=true;
        cloud.material.size=1.1+age*3.2;
        cloud.material.opacity=.28*Math.pow(Math.max(0,1-age/.65),1.5);
    }
    updateRailPlumes(dt) {
        for(const cloud of this.railPlumes??[]) {
            if(!cloud.visible)continue;
            if(cloud.userData.fresh)cloud.userData.fresh=false;
            else cloud.userData.age+=dt;
            cloud.visible=cloud.userData.age<.65;
            if(!cloud.visible)continue;
            cloud.position.addScaledVector(cloud.userData.velocity,dt);
            this.shapeRailPlume(cloud);
        }
    }
    spawnMuzzleFlash(x, y, z, color = 0xffc35a) {
        // Brief additive flash at a gun port on fire (see laserFx.js). Distant
        // guns flash larger, so incoming fire announces itself; the player's
        // own ports sit next to the camera and keep the small pop.
        this.laserFx ??= new LaserFx(this.scene, this.effects);
        const c = this.camera.position, distance = Math.hypot(x - c.x, y - c.y, z - c.z);
        this.laserFx.muzzleFlash(x, y, z, color, clamp(distance / 70, 1, 4.5));
    }
    // Keep the simulation hook used by traffic and combat. Retirement owns
    // the hull fade. A distant or already culled hull gets the ripple alone.
    spawnHyperdriveStreak(position, velocity, color = 0x9fd8ff, id) {
        const mesh = this.shipMeshes.get(id);
        if (mesh?.userData.presented && mesh.visible && this.inJumpView(mesh, mesh.presentationActor)) {
            mesh.userData.departureColor = color;
            return;
        }
        const proxy = new THREE.Object3D();
        proxy.position.fromArray(position);
        proxy.userData.departureColor = color;
        this.spawnShipArrival(proxy,{id,detached:true},true);
    }
    inJumpView(mesh, ship) {
        const distance = this.camera.position.distanceTo(mesh.position);
        if (distance > (ship?.capitalClass ? 9000 : 3000)) return false;
        this.camera.updateMatrixWorld();
        const view = this.tmpPosition.copy(mesh.position).applyMatrix4(this.camera.matrixWorldInverse);
        if (view.z >= 0) return;
        view.applyMatrix4(this.camera.projectionMatrix);
        return Math.abs(view.x) <= 1.25 && Math.abs(view.y) <= 1.25;
    }
    spawnShipArrival(mesh, ship, departure = false, hostileEntry = false) {
        // A pilot can turn toward the warning during the flash. Start the
        // same world-space effect even just outside the current camera view.
        if (!this.inJumpView(mesh, ship) && !(hostileEntry && this.camera.position.distanceToSquared(mesh.position) <= 2100**2)) return;

        const object = new THREE.Group();
        object.name = departure ? 'ship-jump-departure' : 'ship-jump-arrival';
        object.userData.hullId = ship.id;
        object.position.copy(mesh.position);
        object.quaternion.copy(mesh.quaternion);
        this.jumpDepth ??= {value:null};
        const ripple = jumpRipple(departure ? mesh.userData.departureColor ?? 0x79c9ff : 0x9adaff, this.jumpDepth);
        const u = ripple.material.uniforms;
        u.sky.value = this.gateSkies?.targets.get(this.systemId)?.texture ?? null;
        u.hasSky.value = Boolean(u.sky.value);
        object.add(ripple);
        (this.jumpRipples ??= new THREE.Group()).add(object);

        const size = ship.capitalClass ? 3.2 : hostileEntry
            ? THREE.MathUtils.clamp(this.camera.position.distanceTo(mesh.position) / 850, 1, 2.4) : 1;
        const motion = this.reducedHyperdriveMotion ? .2 : 1;
        // A scheduled ship flies its own gate approach. A detached flash
        // also stays at the last known position, with no assumed heading.
        const fixed = ship.detached || ship.escortRun || ship.escapeRun ||
            (ship.schedule ?? ship.convoyLeader?.schedule)?.gate;
        const life = .65;
        const reveal = { object, done: false, offset: 0, transmission: mesh.userData.cloudCoverage ?? 1 };
        let age = 0;
        const direction = departure ? new THREE.Vector3(0,0,1).applyQuaternion(mesh.quaternion) : null;
        const update = (dt) => {
            age += dt;
            const phase = Math.min(1, age / .52);
            const inbound = departure ? phase : 1 - phase;
            reveal.done = age >= life;
            const fade = Math.max(0, 1 - Math.max(0, age - .14) / (life - .14));
            const offset = fixed ? 0 : (departure ? -100 : 125) * size * inbound ** DEPLOYMENT_EASE * motion;
            reveal.offset = offset;
            if(departure)mesh.position.copy(object.position).addScaledVector(direction,offset);
            ripple.position.z = offset;
            ripple.scale.setScalar(size * (motion < 1 ? 35 : 60));
            const pulse = departure ? Math.max(0,1-Math.abs(age-.45)/.2) : Math.max(0,1-age/.12);
            u.phase.value = departure ? 1-phase : phase;
            u.gain.value = reveal.transmission * fade * (.55 + pulse*1.6) * (motion < 1 ? .45 : 1);
        };
        update(0);
        this.effects.push({ object, life, maxLife: life, update, dispose: () => {
            reveal.done = true;
            reveal.offset = 0;
            object.removeFromParent();
            ripple.geometry.dispose();
            ripple.material.dispose();
        } });
        return reveal;
    }
    retireLocalWrecks() {
        // The pilot crossed a field boundary in continuous flight. Collision
        // leaves immediately, but the camera can still face the previous field.
        for (const effect of this.effects) if (effect.combatWreck) effect.life=Math.min(effect.life,1);
        if (!this.coverVisuals) return;
        for (const view of this.coverVisuals.values()) {
            const start=view.mesh.scale.x;
            let age=0;
            this.effects.push({object:view.mesh,life:1,maxLife:1,update:dt=>{
                age+=dt;view.mesh.scale.setScalar(start*Math.max(0,1-age));
            },dispose:view.dispose});
        }
        this.coverVisuals.clear();
    }
    clearEffects() {
        this.endPilotLoss();
        this.hullFlashes?.clear();
        this.clearSideBeacon();
        this.clearFlares();
        this.shipDamageFx?.clear();
        this.pickupFx?.clear();
        if(this.flakBursts)for(const burst of this.flakBursts)burst.object.removeFromParent();
        if(this.coverVisuals){
            for(const view of this.coverVisuals.values()){view.mesh.removeFromParent();view.dispose();}
            this.coverVisuals.clear();
        }
        for(const beam of this.combatBeams?.values()??[]){beam.visible=false;beam.userData.life=0;}
        for(const [id,glow] of this.capitalCharges??[])this.removeCapitalCharge(id,glow);
        for(const plume of this.railPlumes??[])plume.visible=false;
        if(this.turretMeshes){
            for(const mesh of this.turretMeshes.values()){mesh.removeFromParent();this.disposeObject(mesh);}
            this.turretMeshes.clear();
        }
        for(const tracer of this.pdcTracers??[])tracer.visible=false;
        for(const field of this.shieldFields?.values()??[])field.visible=false;
        this.effects??=[];
        for(const effect of this.effects){
            effect.object.removeFromParent();
            if(effect.dispose)effect.dispose();else this.disposeObject(effect.object);
        }
        // LaserFx holds this same list. Replacing it strands future muzzle
        // flashes and impacts outside the renderer's expiry/update pass.
        this.effects.length=0;
    }
    updateEffects(dt) {
        if(this.flareSalvos)for(const view of this.flareSalvos){
            if(!view.salvo)continue;
            const {age}=view.salvo;
            view.mesh.material.uniforms.age.value=age;
            if(age>=FLARE_LIFE){view.mesh.removeFromParent();view.salvo=undefined;}
        }
        if(this.flakBursts)for(const burst of this.flakBursts){
            if(!burst.object.parent)continue;
            if(burst.age+dt>=burst.maxLife)burst.object.removeFromParent();
            else {burst.age+=dt;burst.update(dt);}
        }
        let retiredHulls;
        for (let index = this.effects.length - 1; index >= 0; index -= 1) {
            const effect = this.effects[index];
            // Effects spawned during catch-up steps must reach the screen once.
            if (!effect.presented) { effect.presented = true; continue; }
            effect.life -= dt;
            const ratio = clamp(effect.life / effect.maxLife, 0, 1);
            if (effect.followObject?.parent)
                effect.followObject.getWorldPosition(effect.object.position);
            stepTransientEffect(effect, dt, ratio);
            if (dt > 0 && effect.combatWreck && effect.life < 1) effect.object.scale.multiplyScalar(1 - Math.min(1, dt / Math.max(dt, effect.life + dt)));
            if (effect.life <= 0) {
                this.scene.remove(effect.object);
                this.effects.splice(index, 1);
                // Disposing a hit hull also removes its scorch effects from
                // this list. Finish the reverse walk before releasing it.
                if(effect.hullId && effect.dispose)(retiredHulls??=[]).push(effect);
                else if(effect.dispose)effect.dispose();else this.disposeObject(effect.object);
            }
        }
        if(retiredHulls)for(const effect of retiredHulls)effect.dispose();
    }
    updateWorld(step, steps=1, visualsOnly=false) {
        const dt=step*steps;
        // Collision geometry advances at the fixed simulation rate, regardless
        // of the presentation budget. Cosmetic updates are batched per render.
        this.skyTime += dt;
        if (this.distantLandmark?.visible && this.distantLandmark.userData.pulsar) {
            this.distantLandmark.material.opacity = .52 + .42 * Math.max(0, Math.sin(this.skyTime * 5.4)) ** 6;
        }
        this.pendingWorldVisualDt = (this.pendingWorldVisualDt ?? 0) + dt;
        if (visualsOnly) return;
        const shardbeltVisible = Boolean(this.instanceRoots.get('shardbelt')?.visible);
        if (shardbeltVisible) {
            this.driftingAsteroids ??= this.asteroids.filter(node => node.moving);
            advanceAsteroids(this.driftingAsteroids,step,steps);
        }
        if(this.activeInstanceId==='pale-rings' && this.paleDrifters) {
            advancePaleRocks(this.paleDrifters.entries, dt);
        }
        for(const mesh of this.raceBoostMeshes??[])if(mesh.visible){mesh.children[0].rotation.y+=dt;mesh.children[1].rotation.z-=dt*.6;}
        const mourningVisible = Boolean(this.instanceRoots.get('mourning-line')?.visible);
        if (mourningVisible) {
            this.driftingDebris ??= this.graveyard.filter(piece => piece.moving);
            advanceDebris(this.driftingDebris, dt);
        }
    }
    updateWorldVisuals() {
        const dt = this.pendingWorldVisualDt ?? 0;
        this.pendingWorldVisualDt = 0;
        if (dt <= 0) return;
        this.beacons?.update(this.skyTime,dt);
        if(this.transferModels)this.transferModels.time.value=this.skyTime;
        if (this.cargoProps) this.cargoProps.time.value=this.skyTime;
        if(this.activeInstanceId==='pale-rings' && this.paleDrifters) {
            const {entries,mesh,location}=this.paleDrifters;
            for(let i=0;i<entries.length;i++) {
                const rock=entries[i];
                this.tmpPosition.fromArray(rock.position).sub(this.tmpScale.fromArray(location.position));
                this.tmpQuaternion.setFromEuler(this.tmpEuler.set(...rock.rotation));
                this.tmpScale.fromArray(rock.scale).multiplyScalar(rock.radius);
                mesh.setMatrixAt(i,this.tmpMatrix.compose(this.tmpPosition,this.tmpQuaternion,this.tmpScale));
            }
            mesh.instanceMatrix.needsUpdate=true;
        }
        for(const mesh of this.combatLootMeshes?.values()??[])if(mesh.userData.derelictEffect?.object.visible)mesh.userData.derelictVents?.update(dt);
        this.updatePdcTracers(dt);
        this.updateRailPlumes(dt);
        for(const beam of this.combatBeams?.values() ?? []) {
            const data=beam.userData;
            if(data.fresh) data.fresh=false;
            else data.life-=dt;
            beam.visible=data.life>0;
            if(beam.visible) {
                beam.material.opacity=0.9*Math.min(1,Math.max(0,data.life)/data.fade);
                this.positionCombatBeam(beam);
            }
        }
        for(const glow of this.capitalCharges?.values()??[]){glow.userData.life-=dt;glow.visible=glow.userData.life>0;}
        for(const [id,mesh] of this.turretMeshes??[]) {
            // Simulation can refresh this mount on the last catch-up step.
            // Time accumulated before that refresh must not immediately retire
            // it at the next draw and rebuild it again on every slow frame.
            if(this.skyTime>=mesh.userData.expiresAt){this.scene.remove(mesh);this.disposeObject(mesh);this.turretMeshes.delete(id);}
        }
        if (this.starShimmer) {
            const baseOpacity = this.starShimmer.userData.baseOpacity ?? 0.3;
            this.starShimmer.opacity = baseOpacity + Math.sin(this.skyTime * 2.4) * 0.055;
        }
        for (const visual of this.jumpPointVisuals) {
            if (LOCATIONS[visual.id]?.systemId !== this.systemId) continue;
            const armed = visual.id === this.armedJumpPointId;
            const radius = LOCATIONS[visual.id]?.radius ?? 460;
            visual.spinner.rotation.z += dt * (armed ? 1.75 : 0.24);
            if (visual.distant.visible) continue;
            visual.beacons.forEach((beacon, index) => {
                const beaconPulse = 0.5 + Math.sin(this.skyTime * 3.2 + visual.phase + index * Math.PI / 2) * 0.5;
                beacon.material.opacity = 0.42 + beaconPulse * 0.42;
                beacon.scale.setScalar(radius * (0.14 + beaconPulse * 0.07));
            });
        }
        // A station's activity lives on its loaded hull. Skip all other
        // locations and the temporary map entries a full chart walk creates.
        for (let i = 0; i < (this.activeStationLods?.length ?? 0); i++) {
            const lod = this.activeStationLods[i], model = lod.full;
            const activity = model?.userData.stationActivity;
            if (!activity || !model.parent?.visible) continue;
            if (this.camera.position.distanceToSquared(model.parent.position) > (LOCATIONS[lod.id].radius * 8) ** 2) continue;
            updateStationActivity(activity, this.skyTime, this.shipMeshes, lod.id);
            updatePortLaunch(activity.launch,this.skyTime);
        }
        const mourningVisible = Boolean(this.instanceRoots.get('mourning-line')?.visible);
        // Pulse the projection without moving the scoring line.
        if(this.courseGates)this.courseGates.clock.value=this.skyTime;
        if(this.raceGateRoot?.visible){
            const first=this.raceActiveGate;
            for(let i=first;i<first+5 && i<this.raceGateMeshes.length;i++){
                if(!this.raceGateMeshes[i].visible)continue;
                const data=this.raceGateMeshes[i].userData;
                const remaining=data.pulseUntil-this.skyTime;
                const pulse=remaining>0 ? Math.sin(Math.PI*remaining/data.pulseDuration) : 0;
                const strength=data.pulseFinish?1.3:data.pulseCentered?1:.7;
                data.uniforms.power.value=data.basePower+strength*pulse;
            }
        }
        const vesper = this.locationMeshes.get('vesper');
        if (vesper?.visible) {
            this.vesperSurface ??= vesper.getObjectByName('surface');
            if (this.vesperSurface)
                this.vesperSurface.rotation.y += dt * 0.012;
        }
        const azure = this.locationMeshes.get('azure');
        if (azure?.visible) {
            this.azureSurface ??= azure.getObjectByName('surface');
            if (this.azureSurface)
                this.azureSurface.rotation.y += dt * 0.009;
        }
        if (mourningVisible || this.activeInstanceId===CRUCIBLE)
            this.wreckDelta=(this.wreckDelta??0)+dt;
        for (const field of this.shieldFields?.values() ?? [])
            if (field.visible) this.updateShieldField(field, dt);
        this.updateEffects(dt);
    }
    createBloomPipeline() {
        // Lightweight HDR bloom: render the scene to a float target, threshold the
        // bright parts, blur them at quarter resolution, and add them back. This is the
        // glow that makes neon rims, engine flares and specular highlights read as
        // "lit" rather than flat — the core of the Rebel Galaxy Outlaw look.
        const vertexShader = `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = vec4(position.xy, 0.0, 1.0);
            }`;
        this.bloomBrightMaterial = new THREE.ShaderMaterial({
            uniforms: {
                tDiffuse: { value: null },
                uThreshold: { value: 0.78 },
                uKnee: { value: 0.28 },
            },
            vertexShader,
            fragmentShader: `
                uniform sampler2D tDiffuse;
                uniform float uThreshold;
                uniform float uKnee;
                varying vec2 vUv;
                ${FINITE_COLOUR_GLSL}
                void main() {
                    vec3 color = finiteColour(texture2D(tDiffuse, vUv).rgb);
                    float brightness = max(max(color.r, color.g), color.b);
                    float soft = brightness - uThreshold + uKnee;
                    soft = clamp(soft, 0.0, 2.0 * uKnee);
                    soft = soft * soft / (4.0 * uKnee + 1e-4);
                    float contribution = max(soft, brightness - uThreshold) / max(brightness, 1e-4);
                    gl_FragColor = vec4(color * contribution, 1.0);
                }`,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
        });
        this.bloomBlurMaterial = new THREE.ShaderMaterial({
            uniforms: {
                tDiffuse: { value: null },
                uDirection: { value: new THREE.Vector2(1, 0) },
                uResolution: { value: new THREE.Vector2(1, 1) },
            },
            vertexShader,
            fragmentShader: `
                uniform sampler2D tDiffuse;
                uniform vec2 uDirection;
                uniform vec2 uResolution;
                varying vec2 vUv;
                void main() {
                    vec2 texel = uDirection / uResolution;
                    vec4 sum = texture2D(tDiffuse, vUv) * 0.227027;
                    sum += texture2D(tDiffuse, vUv + texel * 1.384615) * 0.316216;
                    sum += texture2D(tDiffuse, vUv - texel * 1.384615) * 0.316216;
                    sum += texture2D(tDiffuse, vUv + texel * 3.230769) * 0.070270;
                    sum += texture2D(tDiffuse, vUv - texel * 3.230769) * 0.070270;
                    gl_FragColor = sum;
                }`,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
        });
        this.bloomCompositeMaterial = createPixelResolveMaterial({shadowBloom:true,warpLens:this.warpLens});
        this.bloomCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.bloomQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bloomCompositeMaterial);
        this.bloomQuad.frustumCulled = false;
        this.resizeBloomTargets();
    }
    resizeBloomTargets() {
        const sceneWidth = Math.max(2, this.renderer.domElement.width);
        const sceneHeight = Math.max(2, this.renderer.domElement.height);
        const width = Math.max(2, Math.floor(sceneWidth / BLOOM_DOWNSAMPLE));
        const height = Math.max(2, Math.floor(sceneHeight / BLOOM_DOWNSAMPLE));
        const makeTarget = () => new THREE.WebGLRenderTarget(width, height, {
            type: THREE.HalfFloatType,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            depthBuffer: false,
            stencilBuffer: false,
            colorSpace: THREE.LinearSRGBColorSpace,
        });
        // Once bloom or ring compositing starts, even unlit frames use this
        // pipeline. Transfer the identical HDR and depth buffers instead of
        // keeping a second multisampled scene resident through every resize.
        const target = this.bloomSceneTarget ?? this.pixelSceneTarget;
        this.pixelSceneTarget = undefined;
        if (target && target.width === sceneWidth && target.height === sceneHeight) {
            this.bloomSceneTarget = target;
        } else {
            target?.dispose();
            this.bloomSceneTarget = createPixelSceneTarget(sceneWidth,sceneHeight,pixelTargetSamples(this.renderer),this.renderer.capabilities?.reversedDepthBuffer);
        }
        this.ringAttachment?.dispose();
        this.ringAttachment = null;
        for (const target of this.bloomBlurTargets)
            target.dispose();
        this.bloomBlurTargets = [makeTarget(), makeTarget()];
        // The shader sees the old half-resolution texel spacing, retaining the
        // established glow radius even though the storage target is smaller.
        this.bloomBlurMaterial.uniforms.uResolution.value.set(width * 2, height * 2);
    }
    ensurePixelPipeline(){
        const width=this.renderer.domElement.width,height=this.renderer.domElement.height;
        if(!this.pixelResolveMaterial){
            this.pixelResolveMaterial=createPixelResolveMaterial({warpLens:this.warpLens});
            this.pixelCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
            this.pixelQuad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.pixelResolveMaterial);
            this.pixelQuad.frustumCulled=false;
        }
        if(!this.pixelSceneTarget||this.pixelSceneTarget.width!==width||this.pixelSceneTarget.height!==height){
            this.ringAttachment?.dispose();
            this.ringAttachment=null;
            this.pixelSceneTarget?.dispose();
            this.pixelSceneTarget=createPixelSceneTarget(width,height,pixelTargetSamples(this.renderer),this.renderer.capabilities?.reversedDepthBuffer);
        }
    }
    drawFlightScene(target) {
        // Skip sky overdraw only inside the fully opaque join. Keep nearby hulls,
        // frame geometry and ordnance on their usual depth-tested path.
        const hideSky=this.gateCoversSky && this.skyRoot.visible;
        if(hideSky)this.skyRoot.visible=false;
        const bolts = this.laserBolts?.length>=6 ? this.laserBolts : undefined;
        const batchFlares = (this.shipMeshes?.size>=4 || bolts) && this.dynamicRoot?.visible;
        const flares = batchFlares ? (this.flightFlares ??= new FlightFlares()) : undefined;
        flares?.begin(this.scene,this.shipMeshes,bolts);
        const blocker=this.cockpitBlocker;
        if(blocker)blocker.visible=!!this.coverFlight && !(this.warpLens?.uniforms.warp.value.x>0);
        const fittings = this.frigateBatches;
        try {
            for(let i=0;i<(fittings?.length??0);i++)showFrigatePanels(fittings[i],true);
            if (this.turretMeshes?.size) {
                this.turretBatches ??= new TurretBatches();
                this.turretBatches.draw(this.renderer, this.scene, this.camera, this.turretMeshes, this.viewFrustum);
            } else this.renderer.render(this.scene, this.camera);
        } finally {
            for(let i=0;i<(fittings?.length??0);i++)showFrigatePanels(fittings[i],false);
            flares?.end(this.scene);
            if(blocker)blocker.visible=false;
            if(hideSky)this.skyRoot.visible=true;
        }
        const jumps = this.jumpRipples?.children.length ? this.jumpRipples :
            this.warmJumpRipple?.visible ? this.warmJumpRipple : null;
        if (jumps && target?.depthTexture) {
            // Reuse the ring pass's colour-only view. This reads resolved depth
            // without a scene copy, a second depth pass or a framebuffer loop.
            this.jumpDepth.value = target.depthTexture;
            this.ringAttachment ??= ringColorAttachment(this.renderer, target);
            this.renderer.setRenderTarget(this.ringAttachment.target);
            const autoClear = this.renderer.autoClear;
            this.renderer.autoClear = false;
            try {
                this.renderer.render(jumps, this.camera);
                if (this.warmJumpRipple) this.warmJumpRipple.visible=false;
            }
            finally { this.renderer.autoClear = autoClear; }
        }
    }
    renderPixelScene(){
        this.ensurePixelPipeline();
        this.renderer.setRenderTarget(this.pixelSceneTarget);
        this.volumetrics?.prepare(this.pixelSceneTarget);
        this.drawFlightScene(this.pixelSceneTarget);
        bindPixelResolve(this.pixelResolveMaterial,this.pixelSceneTarget.texture,this.pixelSceneTarget,this.camera,this.renderer.toneMappingExposure);
        this.resolveFlight(this.pixelQuad,this.pixelCamera);
    }
    resolveFlight(quad,camera) {
        const plane = quad.geometry;
        if (this.warpLens?.uniforms.warp.value.x > 0) quad.geometry = this.warpLens.grid;
        this.renderer.setRenderTarget(null);
        const optics = this.localOptics?.attach(quad);
        try { this.renderer.render(quad,camera); }
        finally { quad.geometry = plane; optics?.removeFromParent(); }
    }
    bloomEnabled() {
        if (this.qualityMode === 'high')
            return true;
        if (this.qualityMode === 'low')
            return false;
        const scale = this.lastQualityScale ?? 1;
        if (this.bloomOff)
            return scale >= 0.82 ? (this.bloomOff = false, true) : false;
        if (scale <= 0.72) {
            this.bloomOff = true;
            return false;
        }
        return true;
    }
    flightWarmupTarget() {
        // Metal creates render pipelines for a specific attachment format and
        // sample count. Use the same target factory as both flight paths.
        return this.stationWarmupTarget ??= createPixelSceneTarget(1, 1,
            pixelTargetSamples(this.renderer), this.renderer.capabilities?.reversedDepthBuffer);
    }
    prepareCombatWarmup() {
        if (this.combatWarmupRoot) return this.combatWarmupRoot;
        const root = this.combatWarmupRoot = this.earlyTrafficRoot??new THREE.Group();
        this.earlyTrafficRoot=undefined;
        // Visible to compileAsync, outside every gameplay camera's frustum.
        // Retain the small representatives so their programs stay resident.
        root.position.set(1e9, 1e9, 1e9);
        // A hull arriving after the countdown can be the first object with
        // a stretched exhaust sprite. Link and draw its actual shader up front.
        const color = cssHex(paletteForFaction('independents').engine);
        const flare = engineFlare(this.radialTexture(color,color), ENGINE_FLARE_OPACITY);
        flare.userData.borrowedWarmupTextures = true;
        root.add(flare);
        const batch=flareBatch(flare.material.map);
        batch.frustumCulled=true; // Only the representative belongs to the offscreen warmup root.
        batch.geometry.instanceCount=1;
        batch.geometry.attributes.nozzleShape.data.array[6]=.5;
        root.add(batch);
        createDriveLeak(root);
        root.add(new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial(),1));
        const pickupFx=this.preparePickupFx();
        this.combatLootResources??=createLootVisualResources();
        root.add(createLootVisual({radius:1,position:[0,0,0],lootRarity:'rare'},this.combatLootResources));
        root.add(cargoWarmup());
        this.readyPod=createEscapePod(this.laserFx);
        this.shipDamageFx ??= new ShipDamageFx(this.scene,{phone:this.touchDevice||this.isIOS});
        root.add(this.readyPod,createShipDamageWarmup(this.shipDamageFx),createCapitalEngineExhaust('caravan',this.exhaustResources??=capitalExhaustResources()));
        for (const plate of pickupFx.plates) {
            const {plate:glass,rim,flash}=plate.userData;
            for (const mesh of [new THREE.Mesh(glass.geometry,glass.material),
                new THREE.Mesh(rim.geometry,rim.material),new THREE.Sprite(flash.material)]) {
                mesh.userData.borrowedCanopy=true;
                root.add(mesh);
            }
        }
        this.wreckBufferMesh=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial({fog:false}));
        root.add(this.wreckBufferMesh);
        for (const entity of this.departureHulls??[]) {
            const mesh=this.createShipMesh(entity);
            (this.departurePlaceholders??=[]).push({entity,mesh});
            root.add(mesh);
        }
        this.departureHulls=undefined;
        const mouth=createWormhole(LOCATIONS['verge-meridian-point']);
        mouth.visible=true;
        root.add(mouth);
        const farGate=distantGate(460,new THREE.Color(0x87dfea),this.gateProfile ??= createGateProfile());
        farGate.visible=true;
        root.add(farGate);
        const streaks=createWarpStreaks(this.touchDevice);
        streaks.visible=true;
        root.add(streaks);
        // Jump flashes render in a separate pass without the world's lights.
        // Link that exact variant and bind the resolved depth once under cover.
        // Zero area and zero gain keep the warmup from changing any pixels.
        this.jumpDepth ??= {value:null};
        const ripple = this.warmJumpRipple = jumpRipple(0x9adaff,this.jumpDepth);
        ripple.frustumCulled=false;
        ripple.scale.setScalar(0);
        compileScenePrograms(this.renderer,ripple,this.camera,this.flightWarmupTarget(),ripple);
        // The lens captures point-source brightness in vertex alpha. Compile
        // that PointsMaterial variant before the first Acheron sky capture.
        const stars=this.skyRoot?.children.find(child=>child.isPoints);
        if(stars)root.add(createLensLayer(stars,1));
        // An empty encounter still needs the ordinary and fading voxel programs.
        this.prepareTrafficWarmup(root,[]);
        for (const kind of ['laser', 'gauss', 'pdc', 'ripper', 'ion', 'mortar', 'missile']) {
            const launchers = kind === 'missile' ? ['seeker', 'swarm', 'torpedo','flak'] : [undefined];
            for (const launcherId of launchers) {
                const mesh=this.createProjectileMesh({kind, faction:'player', launcherId}, kind === 'pdc');
                root.add(mesh);
                if(kind==='laser'){
                    this.laserFx.prepareBoltBatches(root,mesh);
                    const heads=flareBatch(mesh.children[2].material.map,false);
                    heads.frustumCulled=true;
                    heads.geometry.instanceCount=1;
                    root.add(heads);
                }
                if (kind==='missile') {
                    mesh.userData.projectilePoolKey='missile|'+launcherId;
                    (this.warmMissiles??=[]).push(mesh);
                }
            }
        }
        this.laserFx ??= new LaserFx(this.scene, this.effects);
        const first = this.effects.length;
        this.laserFx.muzzleFlash(0,0,0);
        this.laserFx.impact([0,0,0],0xffc36a,true);
        // Streak, ring and arc programs (impactFx.js) compile here, not on
        // the first hit of a fight.
        this.laserFx.weaponImpact({position:[0,0,0],normal:[0,0,1],kind:'ion',noScorch:true});
        this.laserFx.weaponImpact({position:[0,0,0],normal:[0,0,1],kind:'gauss',shielded:true});
        this.laserFx.rockImpact([0,0,1],[0,0,0]);
        for (const effect of this.effects.splice(first)) root.add(effect.object);
        this.flareMesh??=createFlareFx();
        root.add(this.flareMesh);
        this.tacticalFx??=new TacticalDeviceFx();
        root.add(this.tacticalFx.root);
        if(this.cockpitDesign)root.add(new THREE.Mesh(new THREE.PlaneGeometry(1,1),cockpitDepthMaterial()));
        this.warmBlasts=['breach','breakup','fireball','chain'].map(variant=>{
            const capital=variant==='chain'?.5:0;
            const burst=this.blasts.acquire([0,0,0],capital?1.5*npcShipScaleForVariant('ironjaw'):NPC_FIGHTER_SCALE,{variant,capital});
            root.add(burst.object);
            return burst;
        });
        this.prepareFlakBursts();
        const actor = {id:'combat-warmup',position:[0,0,0],rotation:[0,0,0,1],hull:1,shield:1};
        this.flashShield(actor,[1,1,1],.25,false,[0,0,1],[0,0,10]);
        root.add(this.shieldFields.get(actor.id));
        this.shieldFields.delete(actor.id);
        const droneReady=[];
        for(const type of ['mining','pdc','repair']){
            const visual=this.createDroneVisual({id:`warm-${type}`,type});
            root.add(visual.root,visual.beam);droneReady.push(visual.ready);
            this.updateMiningDebris(visual.root,true,0);this.updateMiningDebris(visual.root,true,1);
            this.updateRepairSparks(visual.root,true,1);
        }
        this.droneWarmupReady=Promise.all(droneReady);
        // Shadow depth programs are separate from colour programs. Keep the
        // ordinary and instanced variants resident before entering Shattered Crown.
        const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.BackSide});
        const depthGeometry=new THREE.BoxGeometry(1,1,1);
        root.add(new THREE.Mesh(depthGeometry,depth));
        const depthInstances=new THREE.InstancedMesh(depthGeometry,depth,1);
        depthInstances.setColorAt(0,new THREE.Color(0xffffff));root.add(depthInstances);
        // prepareActiveScene uploads these together with the world textures
        // while their shader programs are linking.
        return root;
    }
    prepareTrafficWarmup(root, models = this.glbShipModels ?? []) {
        // NPC arrivals still use these shaders while a new hull loads.
        if (!root.userData.voxelWarmup) {
            const voxel = createVoxelShipModel('kestrel', paletteForFaction('independents')).group;
            root.add(voxel);
            const fading = createVoxelShipModel('kestrel', paletteForFaction('independents')).group;
            setCoverage(fading, .5, true);
            root.add(fading);
            for(const opacity of [1,.5]){
                const proxy=createHullSilhouette('kestrel',GLB_SHIP_CONFIG.kestrel,paletteForFaction('independents'));
                finishHull(proxy.hullMaterial,this.hullFlashes);
                setCoverage(proxy.group,opacity,true);
                root.add(proxy.group);
            }
            root.userData.voxelWarmup = true;
        }
        if(!root.userData.wreckWarmup){
            // These debris, cut-face and detached hardware programs are independent of livery.
            const tex=(this.wreckFactory??=new ShipWreckFactory()).interiorMap();
            const shards=createHullDebris([0,0,0],1,undefined,0,this.shardTemplate).object;
            if (!this.shardTemplate) {
                const {geometry, material}=shards.children[0];
                geometry.userData.shared=material.userData.shared=true;
                this.shardTemplate={geometry, material};
            }
            const hardware=new THREE.MeshStandardMaterial();
            const broken=new THREE.Mesh(new THREE.BoxGeometry(),wreckHullMaterial(hardware));
            const position=broken.geometry.attributes.position;
            broken.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(position.count*3).fill(1),3));
            broken.geometry.setAttribute('wreckSourcePosition',position);
            broken.geometry.setAttribute('wreckSourceNormal',broken.geometry.attributes.normal);
            const interior=new THREE.Mesh(new THREE.BoxGeometry(),wreckInteriorMaterial(tex));
            // Before the carrier's paint arrives its guns use bare metal.
            // A gun that follows a fading hull needs the blended variant
            // too, even if all other hulls already have their final paint.
            const fitting = new THREE.Mesh(new THREE.BoxGeometry(),hardware);
            const entering = new THREE.Mesh(fitting.geometry,hardware.clone());
            setCoverage(entering,.5,true);
            // Docked drones can finish replacing their proxy before takeoff.
            // Keep its hashed fade resident for the next gate arrival.
            const droneProxy = new THREE.Mesh(fitting.geometry,hardware.clone());
            setCoverage(droneProxy,.5);
            root.add(broken,fitting,entering,droneProxy,shards,interior,
                new THREE.Mesh(new THREE.BoxGeometry(),wreckStructureMaterial()));
            // Civilian yards use RGB plating without vertex tangents.
            // Warm its two flight programs on the existing box and texture,
            // without fetching a merchant hull to do it.
            if (this.touchDevice && !this.arenaFlight) {
                for (const opacity of [1,.5]) {
                    const paint=new THREE.MeshStandardMaterial({vertexColors:true,map:tex,normalMap:tex,
                        metalnessMap:tex,roughnessMap:tex,emissiveMap:tex});
                    finishHull(paint,this.hullFlashes);
                    const sample=new THREE.Mesh(broken.geometry,paint);
                    sample.userData.borrowedWarmupGeometry=sample.userData.borrowedWarmupTextures=true;
                    setCoverage(sample,opacity,true);
                    root.add(sample);
                }
            }
            root.userData.wreckWarmup=true;
        }
        const signatures = root.userData.paintWarmupSignatures ??= new Set();
        const geometries = root.userData.trafficWarmupGeometries ??= new Set();
        if(this.broadsideModel && root.userData.warmedBroadside !== this.broadsideModel){
            models = [...models, ['ironjaw', this.broadsideModel]];
            root.userData.warmedBroadside = this.broadsideModel;
        }
        for (const [variant, model] of models) model?.traverse(object => {
            if (!object.isMesh) return;
            for (const source of Array.isArray(object.material) ? object.material : [object.material]) {
                if (!source?.isMeshStandardMaterial) continue;
                // Shader representatives alone do not upload the real hull.
                // These borrow the cache's geometry, so initial and later NPCs
                // cannot introduce its first bufferData call in a visible draw.
                if (!geometries.has(object.geometry) || model.userData.livery && FIGHTER_PAINTS[variant]) {
                    const mesh = new THREE.Mesh(object.geometry, source.clone());
                    finishHull(mesh.material,this.hullFlashes);
                    mesh.name = 'traffic-geometry-warmup';
                    mesh.layers.mask = object.layers.mask;
                    mesh.userData.borrowedWarmupTextures = true;
                    mesh.userData.borrowedWarmupGeometry = true;
                    root.add(mesh); geometries.add(object.geometry);
                }
                // Flight paint and its fades always use the source buffers.
                // A derivative-only hull arriving later gets its own entry.
                const tangents = Boolean(object.geometry.attributes.tangent);
                const signature = [source.type, source.side, source.flatShading, source.transparent, source.vertexColors,
                    source.fog, source.blending, source.alphaHash, source.normalMapType, source.customProgramCacheKey(),
                    Boolean(canopySeat(source)),
                    object.geometry.attributes.color?.itemSize, tangents, Boolean(source.clearcoat), Boolean(source.alphaTest),
                    ...Object.keys(source).filter(key => source[key]?.isTexture).sort().map(key=>key+'@'+source[key].channel)].join('|');
                const makeMesh = (material, commonPaint = true, geometry = object.geometry) => {
                    const mesh = new THREE.Mesh(geometry, material);
                    mesh.userData.borrowedWarmupGeometry = geometry === object.geometry;
                    mesh.userData.borrowedWarmupTextures = true;
                    if (commonPaint && source.side === THREE.FrontSide && source.map && source.normalMap &&
                        source.metalnessMap && source.roughnessMap && source.emissiveMap && !source.transparent)
                        mesh.userData.departureFreighterPaint = true;
                    return mesh;
                };
                const warmWreck = paint => {
                    // An immediate wreck borrows the exterior's attributes.
                    // Finished cuts always have RGB shading and no tangents.
                    // Do not compile every permutation of the two layouts.
                    const addLayout = (size, tangent) => {
                        const key='wreck|'+signature+'|'+paint.customProgramCacheKey()+'|'+size+'|'+tangent;
                        if(signatures.has(key))return;
                        const g=new THREE.BoxGeometry();
                        if(tangent)g.computeTangents();
                        const mesh=makeMesh(wreckHullMaterial(paint),false,g);
                        mesh.userData.wreckPaintWarmup=true;
                        g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*size).fill(1),size));
                        g.setAttribute('wreckSourcePosition',g.attributes.position);
                        g.setAttribute('wreckSourceNormal',g.attributes.normal);
                        root.add(mesh);signatures.add(key);
                    };
                    addLayout(3,false);
                    if(tangents || object.geometry.attributes.color?.itemSize===4)
                        addLayout(object.geometry.attributes.color?.itemSize??3,tangents);
                };
                const warmFade = (sourcePaint, commonPaint = true) => {
                    warmWreck(sourcePaint);
                    if (sourcePaint.transparent) return;
                    const material = sourcePaint.clone();
                    material.onBeforeCompile = sourcePaint.onBeforeCompile;
                    material.customProgramCacheKey = sourcePaint.customProgramCacheKey;
                    material.transparent = true;
                    root.add(makeMesh(material, commonPaint));
                };
                if (!signatures.has('base|' + signature)) {
                    const mesh = makeMesh(source.clone());mesh.name = 'traffic-material-warmup';
                    finishHull(mesh.material,this.hullFlashes);
                    root.add(mesh);signatures.add('base|' + signature);
                    warmFade(mesh.material);
                }
                if((variant==='drover'||variant==='caravan'||variant==='barge') && !signatures.has('detached-pod|'+signature)){
                    const mesh=makeMesh(source.clone());
                    mesh.material.transparent=true;
                    finishHull(mesh.material,this.hullFlashes);
                    root.add(mesh);
                    signatures.add('detached-pod|'+signature);
                }
                if (!source.map || FIGHTER_PAINTS[variant] || GLB_SHIP_CONFIG[variant]?.authoredPaint) continue;
                const special=(id,apply)=>{
                    const key=id+'|'+signature;
                    if(signatures.has(key))return;
                    const group=new THREE.Group(),mesh=makeMesh(source,false);
                    group.add(mesh);apply(group);
                    if(mesh.material===source)return;
                    finishHull(mesh.material,this.hullFlashes);
                    root.add(group);warmFade(mesh.material,false);signatures.add(key);
                };
                if(variant==='scrapper')special('authored-alliance',applyAuthoredAlliancePalette);
                if(hasCustomPaintSurface(variant,source))
                    special('custom-paint',group=>applyCustomShipPaint(group,variant,editablePaint('original',variant),{loadMasks:false}));
                if (variant === 'kestrel' || variant === 'wayfarer') for (const paint of WAYFARER_INDEPENDENT_LIVERIES) {
                    const key = 'wayfarer|' + paint + '|' + signature;
                    if (signatures.has(key)) continue;
                    const group = new THREE.Group(), mesh = makeMesh(source, false); group.add(mesh);
                    applyWayfarerLivery(group, paint);
                    if (mesh.material === source) continue;
                    finishHull(mesh.material,this.hullFlashes);
                    mesh.name = 'traffic-wayfarer-warmup'; root.add(group); warmFade(mesh.material, false); signatures.add(key);
                }
                if (!signatures.has('paint|' + signature)) {
                    let painted = false;
                    for (const paint of ['independent-surveyor', 'independent-hauler', 'independent-courier']) {
                        const group = new THREE.Group(), mesh = makeMesh(source);group.add(mesh);
                        applyIndependentPaint(group, paint, variant);
                        if (mesh.material === source) continue;
                        finishHull(mesh.material,this.hullFlashes);
                        mesh.name = 'traffic-paint-warmup';root.add(group);warmFade(mesh.material);painted = true;
                    }
                    if (painted) signatures.add('paint|' + signature);
                }
                for (const faction of ['concord', 'alliance', 'pirates', 'neutral']) {
                    const material = source.clone();
                    if (!paintShipMaterial(material, faction, undefined, variant)) { material.dispose();continue; }
                    finishHull(material,this.hullFlashes);
                    // Each livery keeps its own uniform values even when it shares a program.
                    const detailed = variant === 'concord-frigate' && faction === 'pirates';
                    const key = faction + '|' + detailed + '|' + signature;
                    if (signatures.has(key)) { material.dispose();continue; }
                    const mesh = makeMesh(material);mesh.name = 'traffic-faction-warmup';root.add(mesh);warmFade(material);signatures.add(key);
                }
            }
        });
    }
    compileDepartureFreighterPaint(target, incoming) {
        if (!this.prepareFreighterPaint || !this.combatWarmupRoot) return [];
        const meshes = [], originals = new Map();
        const collect = mesh => {
            if (!mesh.userData.departureFreighterPaint) return;
            meshes.push(mesh);
            const paint = mesh.material;
            originals.set(paint, [paint.side, paint.emissiveMap]);
        };
        this.combatWarmupRoot.traverse(collect);
        incoming?.traverse(collect);
        if (!meshes.length) return [];
        this.prepareFreighterPaint = false;
        // Incoming freighters use this same plated hull layout on both faces.
        // Mule carries an emissive atlas, Atlas does not. Reuse the retained
        // paint/coverage representatives without requesting either full GLB.
        const batch = {traverse: visit => meshes.forEach(visit), traverseVisible() {}};
        const programs = new Set();
        try {
            for (const [paint] of originals) paint.side = THREE.DoubleSide;
            for (const emissive of [true, false]) {
                if (!emissive) for (const [paint] of originals) paint.emissiveMap = null;
                for (const program of compileScenePrograms(this.renderer, batch, this.camera, target, this.scene))
                    programs.add(program);
            }
        } finally {
            for (const [paint, [side, emissive]] of originals) {
                paint.side = side;
                paint.emissiveMap = emissive;
                paint.needsUpdate = true;
            }
        }
        return [...programs];
    }
    async prepareNewTrafficModel(variant, model, alternates=[]) {
        if(this.trafficLinkGate)await this.trafficLinkGate;
        if(this.disposed||this.contextLost||globalThis.document?.hidden)return false;
        if(!this.renderer)return true; // Offline model inspection has no GL context.
        const root=this.combatWarmupRoot??(this.earlyTrafficRoot??=new THREE.Group());
        // A stage can depend on keys linked by its predecessor. It never
        // depends on another stage's provisional keys.
        const previous=root.trafficTask;
        const run=async()=>{
            if(previous)await previous.catch(()=>{});
            return this.linkTrafficModel(root,variant,model,alternates);
        };
        const task=run();root.trafficTask=task;
        try{return await task;}
        finally{if(root.trafficTask===task)delete root.trafficTask;}
    }
    async linkTrafficModel(root,variant,model,alternates){
        const generation=this.contextGeneration;
        const shouldCancel=()=>this.disposed||this.contextLost||this.contextGeneration!==generation||
            (this.combatWarmupRoot??this.earlyTrafficRoot)!==root||Boolean(globalThis.document?.hidden);
        if(shouldCancel())return false;
        const stage=new THREE.Group(), committed=root.linkedTraffic??{};
        stage.userData={...committed,paintWarmupSignatures:new Set(committed.paintWarmupSignatures),
            trafficWarmupGeometries:new Set(committed.trafficWarmupGeometries)};
        (this.detachedTrafficStages??=new Set()).add(stage);
        let freighter=false;
        try{
            this.prepareTrafficWarmup(stage,[[variant,model],...alternates.map(hull=>[variant,hull])]);
            if(!stage.children.length)return true;
            this.flightWarmupTarget();
            const holdAtlas = () => this.forecastHeld(variant);
            if(holdAtlas())await this.waitForForecast(variant);
            if(shouldCancel())return false;
            const shadow=this.renderer.shadowMap,lighting={enabled:shadow.enabled,type:shadow.type,
                cast:this.sunLight?.castShadow,fog:this.scene.fog,environment:this.scene.environment};
            const programs=new Set(),drawables=[];
            stage.traverse(node=>{if(node.material)drawables.push(node);});
            const batch=new THREE.Group();
            batch.traverse=visit=>batch.children.forEach(visit);
            batch.traverseVisible=batch.traverse;
            let deadline=performance.now()+6;
            for(let start=0;start<drawables.length;start+=16){
                if(performance.now()>=deadline){
                    await yieldStartup();
                    if(shouldCancel())return false;
                    deadline=performance.now()+6;
                }
                batch.children=drawables.slice(start,start+16);
                const enabled=shadow.enabled,type=shadow.type,cast=this.sunLight?.castShadow;
                try{
                    for (const shadowed of this.stableSun ? [true] : [false, true]) {
                        shadow.enabled=shadowed;
                        if(shadowed)shadow.type=THREE.PCFSoftShadowMap;
                        if(this.sunLight)this.sunLight.castShadow=shadowed;
                        for(const program of compileScenePrograms(this.renderer,batch,this.camera,this.stationWarmupTarget,this.scene))
                            programs.add(program);
                    }
                }finally{
                    shadow.enabled=enabled;shadow.type=type;
                    if(this.sunLight)this.sunLight.castShadow=cast;
                }
            }
            freighter=this.prepareFreighterPaint;
            for(const program of this.compileDepartureFreighterPaint(this.stationWarmupTarget,stage))programs.add(program);
            // Upload the atlases while the driver links. Neither queue reads
            // the other until the first hidden draw.
            const timeoutMs=Math.max(SHADER_WARMUP_TIMEOUT_MS,(this.dockLinkDeadline??0)-performance.now());
            const linked=prepareLinkedPrograms(this.renderer,[...programs],{shouldCancel,timeoutMs});
            const textures=prepareSceneTextures(this.renderer,stage,shouldCancel,this.textureUploads,holdAtlas);
            if(!(await Promise.all([linked,textures])).every(Boolean)||shouldCancel())return false;
            await this.prepareTrafficBuffers(stage,lighting,shouldCancel);
            if(!await waitForRenderWork(this.renderer,{shouldCancel})||shouldCancel())return false;
            stage.trafficBuffersReady=true;
            stage.trafficBufferShadows=lighting.enabled;
            root.linkedTraffic=stage.userData;
            stage.userData={};
            if(root.parent!==this.scene){this.detachedTrafficStages.delete(stage);root.add(stage);}
            return true;
        }finally{
            if(!stage.trafficBuffersReady&&this.detachedTrafficStages.delete(stage)){
                if(freighter&&!this.prepareFreighterPaint)this.prepareFreighterPaint=true;
                this.disposeWarmupStage(stage);
            }
        }
    }
    disposeWarmupStage(stage){
        const borrowed=[];
        stage.traverse(object=>{if(object.userData.borrowedWarmupTextures)borrowed.push(object);});
        for(const mesh of borrowed){
            mesh.removeFromParent();
            if(mesh.isInstancedMesh)mesh.dispose();
            if(!mesh.userData.borrowedWarmupGeometry)mesh.geometry.dispose();
            mesh.material.dispose();
        }
        this.disposeObject(stage);
    }
    disposeCombatWarmup() {
        this.warmJumpRipple?.geometry.dispose();
        this.warmJumpRipple?.material.dispose();
        this.warmJumpRipple=undefined;
        const root=this.combatWarmupRoot??this.earlyTrafficRoot;
        if(!root)return;
        root.removeFromParent();
        for(const stage of this.detachedTrafficStages??[])root.add(stage);
        this.detachedTrafficStages?.clear();
        for (const child of [...root.children]) if (child.userData.borrowedCanopy) child.removeFromParent();
        this.disposeWarmupStage(root);
        this.shardTemplate?.geometry.dispose();
        this.shardTemplate?.material.dispose();
        this.shardTemplate=this.readyPod=undefined;
        this.combatWarmupRoot=null;this.earlyTrafficRoot=undefined;
    }
    async prepareTrafficBuffers(stage, lighting, shouldCancel=()=>this.disposed||this.contextLost) {
        if (!this.renderer.render || this.disposed || this.contextLost) return;
        const hulls=[],submitted=new Set();
        stage.traverse(mesh=>{
            // Linking the wreck shader does not create Metal's draw pipeline.
            // Submit one triangle per cut-paint layout before publishing a
            // streamed hull. Its actual fracture buffers still upload at idle.
            const cut=mesh.userData.wreckPaintWarmup;
            if(!mesh.userData.borrowedWarmupGeometry&&!cut)return;
            const paint=mesh.material,programs=this.renderer.properties?.get(paint)?.programs;
            if(programs?.size){
                // Several independent liveries differ only in uniform values.
                // Submit each actual buffer with each linked pipeline once.
                const layout=cut?'cut'+mesh.geometry.attributes.color.itemSize+Boolean(mesh.geometry.attributes.tangent):mesh.geometry.id;
                const key=[layout,...[...programs.values()].map(p=>p.id),paint.side,paint.blending,
                    paint.transparent,paint.depthTest,paint.depthWrite,paint.polygonOffset].join('/');
                if(submitted.has(key))return;
                submitted.add(key);
            }
            hulls.push(mesh);
        });
        await this.uploadPreparedMeshes(hulls,lighting,shouldCancel);
    }
    async uploadPreparedMeshes(hulls,lighting,shouldCancel) {
        // Only these geometries need an upload. Rendering the entire world here
        // can demand a still-linking program belonging to a different arrival.
        const lights = lighting?.lights ?? [];
        if (!lighting?.lights) this.scene.traverseVisible(object => { if (object.isLight) lights.push(object); });
        for (let start = 0; start < hulls.length;) {
            if (start) await yieldStartup();
            if (shouldCancel()) return;
            const pressure=this.textureUploads?.pressure??0;
            const count=pressure>.6?4:pressure>.24?8:16;
            const meshes = hulls.slice(start, start + count);
            start+=count;
            this.uploadTrafficBufferSlice(meshes, lights, lighting);
        }
    }
    uploadTrafficBufferSlice(meshes, lights, lighting, drawShadows=false) {
        const {scene, renderer} = this;
        const previous = renderer.getRenderTarget(), children = scene.children;
        const background = scene.background, fog = scene.fog, environment = scene.environment;
        const shadow = renderer.shadowMap, enabled = shadow.enabled, type = shadow.type;
        const cast = this.sunLight?.castShadow, autoShadow = shadow.autoUpdate, updateShadow = shadow.needsUpdate;
        const culling = meshes.map(mesh => [mesh.frustumCulled,mesh.visible,mesh.children]);
        const leaves=[];
        const sunUpdate=this.sunLight?.shadow?.needsUpdate;
        try {
            // A batch already lists its individual drawables. Submit each once,
            // even when a model places other meshes under a painted hull.
            scene.children = [...lights, ...meshes];
            scene.background = null;
            if (lighting) {
                scene.fog = lighting.fog;
                scene.environment = lighting.environment;
                shadow.enabled = this.stableSun || lighting.enabled;
                shadow.type = lighting.type;
                if (this.sunLight) this.sunLight.castShadow = this.stableSun || lighting.cast;
            }
            // The one-triangle depth warmup replaces the field map. Avoid
            // allocating or invalidating one when outside the field.
            if (this.stableSun && this.activeInstanceId !== 'shardbelt') drawShadows = false;
            shadow.autoUpdate = false;
            shadow.needsUpdate = drawShadows && shadow.enabled;
            if(shadow.needsUpdate && this.sunLight?.shadow)this.sunLight.shadow.needsUpdate=true;
            for (const mesh of meshes) {mesh.frustumCulled = false;mesh.visible=true;mesh.children=leaves;}
            renderer.setRenderTarget(this.stationWarmupTarget);
            drawWarmupBuffers(renderer, scene, this.camera,{shadows:drawShadows});
        } finally {
            renderer.setRenderTarget(previous);
            scene.children = children;
            scene.background = background;
            scene.fog = fog;
            scene.environment = environment;
            shadow.autoUpdate = autoShadow;
            shadow.needsUpdate = updateShadow || (drawShadows && enabled);
            if(this.sunLight?.shadow)this.sunLight.shadow.needsUpdate=sunUpdate || (drawShadows && enabled);
            shadow.enabled = enabled;
            shadow.type = type;
            if (this.sunLight) this.sunLight.castShadow = cast;
            meshes.forEach((mesh, i) => { [mesh.frustumCulled,mesh.visible,mesh.children] = culling[i]; });
        }
    }
    async compileFlightMaterials(sceneTarget, shouldCancel = () => this.disposed || this.contextLost) {
        const renderer = this.renderer, stages = [];
        const prepare = (object, camera, target, lightingScene = object) => {
            const previous = renderer.getRenderTarget();
            try {
                renderer.setRenderTarget(target);
                // Submit all links before the first KHR completion query.
                if (renderer.compile) renderer.compile(object, camera, lightingScene);
                else stages.push(renderer.compileAsync(object, camera, lightingScene));
            } finally {
                renderer.setRenderTarget(previous);
            }
        };
        // Three compiles each renderable independently. Pass the original
        // objects (instancing and skinning affect shaders) and the actual
        // lighting scene. Restrict traversal to this slice without reparenting.
        const drawables = [], standardMeshes = new Map();
        this.scene.traverse(object => {
            if (!object.material) return;
            // Three's ordinary mesh programs vary with tangent and RGBA colour
            // attributes. Keep all other renderable layouts as separate inputs.
            const geometry = object.geometry;
            if (object.type === 'Mesh' && !object.isInstancedMesh && !object.isBatchedMesh &&
                !Array.isArray(object.material) && geometry &&
                !Object.keys(geometry.morphAttributes).length) {
                const flag = 1 << (Number(Boolean(geometry.attributes.tangent)) +
                    (geometry.attributes.color?.itemSize === 4 ? 2 : 0));
                const previous = standardMeshes.get(object.material) ?? 0;
                if (previous & flag) return;
                standardMeshes.set(object.material, previous | flag);
            }
            drawables.push(object);
        });
        const batch = new THREE.Group();
        batch.traverse = visitor => batch.children.forEach(visitor);
        batch.traverseVisible = batch.traverse;
        // A live drone's lamp fades out as its plated hull fades in. The
        // representatives reach the compiler halfway through that handoff.
        // Prepare the opposite coverage on these same materials as well.
        const drones = [], dronePaints = new Set();
        for (const root of this.combatWarmupRoot?.children ?? []) {
            if (!root.name.startsWith('drone:warm-')) continue;
            root.traverse(object => {
                if (!object.isMesh) return;
                const paints = Array.isArray(object.material) ? object.material : [object.material];
                if (paints.every(paint => paint.transparent)) return;
                drones.push(object);
                for (const paint of paints) if (!paint.transparent) dronePaints.add(paint);
            });
        }
        const regions = [...(this.instanceRoots?.values() ?? [])];
        // WebGLRenderer.compile traverses the lighting scene solely to gather
        // visible lights. Hundreds of material slices use the same lights,
        // fog and environment. Refresh the list after every asynchronous yield.
        const lighting = Object.create(this.scene);
        let lights;
        lighting.traverseVisible = visit => lights.forEach(visit);
        let deadline = performance.now() + 8;
        try {
            for (const shadowed of this.stableSun ? [true] : [false, true]) {
                for (let start = 0; start < Math.max(1, drawables.length); start += 32) {
                    if (performance.now() >= deadline) {
                        await (globalThis.scheduler?.yield?.() ?? yieldStartup());
                        lights = undefined;
                        deadline = performance.now() + 8;
                    }
                    if (shouldCancel()) return false;
                    const visibility = regions.map(root => root.visible);
                    const shadows = renderer.shadowMap?.enabled, type = renderer.shadowMap?.type;
                    const castShadow = this.sunLight?.castShadow;
                    try {
                        for (const root of regions) root.visible = true;
                        if (!lights) {
                            lights = [];
                            this.scene.traverseVisible(object => { if (object.isLight) lights.push(object); });
                        }
                        if (renderer.shadowMap) {
                            renderer.shadowMap.enabled = shadowed;
                            if (shadowed) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
                        }
                        if (this.sunLight) this.sunLight.castShadow = shadowed;
                        batch.children = drawables.slice(start, start + 32);
                        prepare(batch, this.camera, sceneTarget, lighting);
                        if (start === 0 && drones.length) {
                            batch.children = drones;
                            for (const paint of dronePaints) paint.alphaHash = !paint.alphaHash;
                            try { prepare(batch, this.camera, sceneTarget, lighting); }
                            finally { for (const paint of dronePaints) paint.alphaHash = !paint.alphaHash; }
                        }
                    } finally {
                        regions.forEach((root, i) => { root.visible = visibility[i]; });
                        if (renderer.shadowMap) {
                            renderer.shadowMap.enabled = shadows;
                            renderer.shadowMap.type = type;
                        }
                        if (this.sunLight) this.sunLight.castShadow = castShadow;
                    }
                }
            }
            // The haze and local light repeat whichever resolve is in use.
            const prepareResolve = (quad, camera) => {
                const optics = this.localOptics?.attach(quad, false);
                try { prepare(quad, camera, null); }
                finally { optics?.removeFromParent(); }
            };
            // These passes are outside the main scene. Auto quality can
            // enable bloom later, so a scene-only warmup misses them.
            if (this.bloomQuad) {
                const material = this.bloomQuad.material;
                try {
                    for (const [next, target] of [
                        [this.bloomBrightMaterial, this.bloomBlurTargets[0]],
                        [this.bloomBlurMaterial, this.bloomBlurTargets[1]],
                        [this.bloomCompositeMaterial, null],
                    ]) {
                        this.bloomQuad.material = next;
                        if (next === this.bloomCompositeMaterial) prepareResolve(this.bloomQuad, this.bloomCamera);
                        else prepare(this.bloomQuad, this.bloomCamera, target);
                    }
                }
                finally { this.bloomQuad.material = material; }
            }
            if(this.pixelQuad)prepareResolve(this.pixelQuad,this.pixelCamera);
            if (this.ringVolumeEnabled) {
                if (this.ringVolume?.mesh) prepare(this.ringVolume.mesh, this.bloomCamera, this.bloomSceneTarget);
                if (this.ringParticles?.mesh) prepare(this.ringParticles.mesh, this.camera, this.bloomSceneTarget);
            }
        } finally {
            await Promise.all(stages);
        }
        if (shouldCancel()) return false;
        this.compileDepartureFreighterPaint(sceneTarget);
        return prepareLinkedPrograms(renderer, [...(renderer.info?.programs ?? [])], {shouldCancel});
    }
    async uploadIdleWreckBuffers(template) {
        const factory=this.wreckFactory, mesh=this.wreckBufferMesh, original=mesh.geometry;
        const stopped=()=>this.disposed||this.contextLost||globalThis.document?.hidden||factory.disposed;
        // A completed layout can contain many large vertex buffers. Submit one
        // per task and fence each upload so the driver queue cannot accumulate.
        for (const section of template.sections) for (const {geometry} of section.parts) {
            await yieldStartup();
            if(this.textureUploads?.pressure>.38)await new Promise(resolve=>requestAnimationFrame(resolve));
            if (stopped() || !factory.geometries.has(geometry)) return;
            try {
                mesh.geometry=geometry;
                this.uploadTrafficBufferSlice([mesh],this.wreckBufferLights,this.wreckBufferLighting);
            } finally { mesh.geometry=original; }
            if (!await waitForRenderWork(this.renderer,{shouldCancel:stopped})) return;
        }
    }
    async prepareFirstFighter(shouldCancel) {
        const variant=this.firstCombatVariant, model=this.glbShipModels.get(variant);
        if (!model || shouldCancel()) return;
        const actor={id:'warm-fighter',role:'pirate',faction:'pirates',variant,position:[0,0,0],velocity:[0,0,0]};
        const hull=this.createGlbShipMesh(actor,model,GLB_SHIP_CONFIG[variant],variant);
        const stage=new THREE.Group();
        let wreck;
        try {
            // Use the real livery partition and cut buffers. The factory keeps
            // the completed template; the first kill borrows these GPU buffers.
            wreck=this.wreckFactory.create(hull,actor,[],this.wreckLayouts??{});
            stage.add(hull);
            if (wreck) stage.add(wreck.object);
            const linked=await prepareRenderScene(this.renderer,stage,this.camera,this.stationWarmupTarget,{
                lightingScene:this.scene,timeoutMs:SHADER_WARMUP_TIMEOUT_MS,shouldCancel});
            if (!linked || shouldCancel()) return;
            const meshes=[];
            stage.traverseVisible(mesh=>{if(mesh.material) meshes.push(mesh);});
            await this.uploadPreparedMeshes(meshes,undefined,shouldCancel);
            if (!shouldCancel()) await waitForRenderWork(this.renderer,{shouldCancel});
        } finally {
            wreck?.dispose();
            this.disposeGlbShip(hull);
        }
    }
    prepareArenaWave(actors,site,retry=false,initial=false) {
        if(this.disposed||this.contextLost||globalThis.document?.hidden)return Promise.resolve(false);
        const key=[site,this.systemId,this.activeInstanceId,this.contextGeneration,...actors.map(a=>a.id+':'+a.turretKinds.join(','))].join('/');
        const launchDeadline=retry?performance.now()+SHADER_WARMUP_TIMEOUT_MS:undefined;
        if(this.arenaWarmup?.key===key && !(retry&&this.arenaWarmup.interrupted)){
            if(retry)this.arenaWarmup.launchDeadline=launchDeadline;
            return this.arenaWarmup.ready;
        }
        const batch=this.arenaWarmup={key,initial,pending:true,launchDeadline};
        batch.ready=this.drawArenaWave(actors,batch).catch(error=>{
            console.warn('Arena shader preparation interrupted.',error);
            return false;
        }).then(ready=>{batch.pending=false;batch.interrupted=!ready;return ready;});
        return batch.ready;
    }
    poolPreparedMissiles() {
        for(const burst of this.warmBlasts??[])burst.dispose();
        this.warmBlasts=undefined;
        for(const mesh of this.warmMissiles??[]){
            mesh.removeFromParent();
            this.retireProjectileMesh(mesh);
        }
        if(this.warmMissiles)void this.stockSalvo().catch(error=>{
            if(!this.disposed)console.warn('Ordnance warmup interrupted',error);
        });
        this.warmMissiles=undefined;
    }
    async stockSalvo(){
        // Compile one of each in the loading pass. Spread additional launch
        // meshes across idle slices, ready for a full swarm or a Barrage.
        const generation=this.contextGeneration;
        for(const [launcherId,count] of [['swarm',4],['flak',6],['seeker',2]]){
            const key='missile|'+launcherId;
            for(let i=1;i<count;i++){
                await yieldStartup();
                if(this.disposed || this.contextLost || generation!==this.contextGeneration)return;
                if((this.projectilePools?.get(key)?.length??0)>=count || this.pooledProjectileCount>=96)break;
                const mesh=this.createProjectileMesh({kind:'missile',launcherId});
                mesh.userData.projectilePoolKey=key;
                this.retireProjectileMesh(mesh);
            }
        }
    }
    finishArenaFrame() {
        return waitForRenderWork(this.renderer,{timeoutMs:350,shouldCancel:()=>this.disposed||this.contextLost||globalThis.document?.hidden});
    }
    async prepareArenaBatch(meshes,moving,lightState,target,stopped,canDraw,soft=false) {
        if(stopped()||!meshes.length)return !stopped();
        const lighting=[];
        this.scene.traverseVisible(node=>{if(node.isLight)lighting.push(node);});
        const batch={traverse:visit=>meshes.forEach(visit),traverseVisible(){}};
        const coverage=moving.length?[.5,1]:[1], programs=new Set();
        const withCoverage=(fraction,submit)=>{
            const previous=moving.map(root=>[root,root.userData.coverage??1,root.userData.softCoverage]);
            try{
                for(const root of moving)setCoverage(root,fraction,soft);
                return submit();
            }finally{
                for(const [root,value,soft] of previous)setCoverage(root,value,soft);
            }
        };
        const shadow=this.renderer.shadowMap,enabled=shadow.enabled,cast=this.sunLight.castShadow;
        try{
            if(lightState)shadow.enabled=this.sunLight.castShadow=this.stableSun || lightState.enabled;
            for(const fraction of coverage){
                const submitted=withCoverage(fraction,()=>compileScenePrograms(this.renderer,batch,this.camera,target,this.scene));
                for(const program of submitted)programs.add(program);
            }
        }finally{
            shadow.enabled=enabled;this.sunLight.castShadow=cast;
        }
        const linked=prepareLinkedPrograms(this.renderer,[...programs],{shouldCancel:stopped});
        const uploaded=prepareSceneTextures(this.renderer,batch,stopped);
        if(!(await Promise.all([linked,uploaded,canDraw])).every(Boolean)||stopped())return false;
        for(const fraction of coverage)
            withCoverage(fraction,()=>this.uploadTrafficBufferSlice(meshes,lighting,lightState,true));
        return !stopped();
    }
    async drawArenaWave(actors,batchState) {
        const generation=this.contextGeneration, deadline=performance.now()+SHADER_WARMUP_TIMEOUT_MS;
        let finished=false;
        const stale=()=>finished||this.arenaWarmup!==batchState||this.disposed||this.contextLost||this.contextGeneration!==generation||globalThis.document?.hidden;
        const stopped=()=>stale()||performance.now()>=deadline;
        const target=this.flightWarmupTarget(), fx=this.prepareCombatWarmup();
        let timer;
        const timeout=new Promise(resolve=>{timer=setTimeout(resolve,SHADER_WARMUP_TIMEOUT_MS);});
        const wait=task=>Promise.race([task,timeout]);
        this.releaseArenaWarmup?.();
        const hulls=new Map(),wrecks=[],turrets=[],gunBatches=[];
        this.turretBatches??=new TurretBatches();
        batchState.generation=generation;
        batchState.hulls=hulls;
        batchState.retainedMaterials=new Set();
        this.releaseArenaWarmup=()=>{
            for(const wreck of wrecks)wreck.dispose();
            for(const turret of turrets)this.disposeObject(turret);
            for(const batch of gunBatches)batch.dispose();
            for(const hull of hulls.keys())if(hull.userData.glb)this.disposeGlbShip(hull);else this.disposeObject(hull);
            hulls.clear();
            for(const material of batchState.retainedMaterials)material.dispose();
            batchState.retainedMaterials=undefined;
            this.releaseArenaWarmup=undefined;
        };
        const collect=(roots,meshes)=>{
            for(const root of roots)root.traverse(node=>{if(node.material)meshes.push(node);});
        };
        // Submit the world and effects immediately. A decoded hull can then
        // submit its own small batch while the other assets are still loading.
        // A first Metal draw can block JS even after its program has linked.
        // Let decoded hulls submit their links before that draw monopolizes
        // the thread. Slow network requests never hold the site past 500 ms.
        let remaining=actors.length,allowDraw,drawTimer;
        const canDraw=remaining?new Promise(resolve=>{
            allowDraw=()=>resolve(true);
            drawTimer=setTimeout(allowDraw,500);
        }):true;
        const prepare=(meshes,moving=[],lightState)=>this.prepareArenaBatch(meshes,moving,lightState,target,stopped,canDraw);
        try {
            const sceneMeshes=[],droneRoots=[],effects=[];
            this.scene.traverseVisible(node=>{if(node.material)sceneMeshes.push(node);});
            const needsStandIn=actors.some(actor=>!this.glbShipModels.has(actor.variant));
            for(const root of fx.children){
                if(root.trafficBuffersReady || (!needsStandIn && root.getObjectByName('voxel-hull')))continue;
                if(root.name.startsWith('drone:warm-'))droneRoots.push(root);
                else effects.push(root);
            }
            // The storm flash and lightning are hidden until the first storm
            // pulse. Their materials are already attached to the local sky.
            const local=this.locationMeshes.get(this.activeInstanceId);
            if(local)collect([local],sceneMeshes);
            const beam=this.createCombatBeam();
            turrets.push(beam);effects.push(beam);
            if(actors.some(actor=>actor.variant==='siege')){
                const lance=this.createCombatBeam();
                this.setCombatBeamPilot(lance,{position:[0,0,0]});
                turrets.push(lance);effects.push(lance);
            }
            effects.push(this.railPlumes?.[0]??this.createRailPlume());
            for(const pool of this.projectilePools?.values()??[])if(pool.length)effects.push(pool[0]);
            if(actors.some(actor=>actor.variant==='barge'))effects.push(this.flakBursts[0].object);
            collect(effects,sceneMeshes);
            const alternate=batchState.initial&&!this.stableSun?{enabled:!this.renderer.shadowMap.enabled,cast:!this.sunLight.castShadow,
                type:this.renderer.shadowMap.type,fog:this.scene.fog,environment:this.scene.environment}:undefined;
            const prepareShared=(meshes,moving=[])=>alternate
                ?Promise.all([prepare(meshes,moving),prepare(meshes,moving,alternate)]).then(results=>results.every(Boolean))
                :prepare(meshes,moving);
            const layouts=this.wreckLayouts?Promise.resolve():import('./wreckLayouts.js').then(module=>{this.wreckLayouts=module.wreckLayouts;});
            const work=[prepareShared([...new Set(sceneMeshes)]),Promise.resolve(this.droneWarmupReady).then(()=>{
                const meshes=[];collect(droneRoots,meshes);
                return prepareShared(meshes,droneRoots);
            })];
            // The portrait arrives after the first scene traversal. Warm its
            // textured variant under the existing bounded preparation cover.
            if (this.chartedSurfacesReady) {
                const planets=sceneMeshes.filter(o=>o.isMesh && o.material?.isMeshStandardMaterial &&
                    !o.material.map && o.parent && LOCATIONS[o.parent.userData.targetId]?.kind==='planet');
                if (planets.length) work.push(this.chartedSurfacesReady.then(()=>{
                    if(stopped())return false;
                    const painted=planets.filter(o=>o.material.map);
                    return painted.length ? prepare(painted) : true;
                }));
            }
            for(const actor of actors)work.push((async()=>{
                // Load the pilot's coating alongside the model. Otherwise the
                // first frame can show the factory hull in its pirate colours.
                const paint=actor.matchPilot&&actor.livery&&pilotPaintDesign(actor.livery,actor.hullId);
                const masks=paint?warmCustomPaint(actor.hullId).catch(()=>{}):undefined;
                await Promise.all([this.glbShipLoading.get(actor.variant),layouts,masks,
                    this.requestFighterPaint(actor.variant,actor)]);
                if(stopped())return false;
                const model=this.glbShipModels.get(actor.variant);
                const hull=model?this.createGlbShipMesh(actor,model,GLB_SHIP_CONFIG[actor.variant],actor.variant):this.createShipMesh(actor);
                hulls.set(hull,actor);
                const paintVariant=GLB_SHIP_CONFIG[actor.variant]?.turretPaintVariant;
                if(paintVariant)await this.glbShipLoading.get(paintVariant);
                if(stopped())return false;
                const hardware=[],templateTurrets=[];
                const capital=capitalHull(actor);
                const systems=actor.variant==='concord-frigate'?createFrigateSystems(actor.id,true):
                    actor.variant==='concord-cruiser'?createCruiserEngineDamage():undefined;
                if(systems)turrets.push(systems);
                const mounts=capital?.weapons??TURRET_LAYOUTS[actor.hullId]??[];
                for(const mount of mounts){
                    if(mount.embedded||hull.userData.embeddedTurrets?.[mount.index])continue;
                    const cruiser=actor.variant==='concord-cruiser';
                    const kinds=capital?[mount.kind==='battery'?(cruiser?'capital':'laser'):mount.kind]:actor.turretKinds;
                    const size=capital?(mount.kind==='battery'?'M':'S'):mount.size;
                    for(const kind of kinds){
                        const turret=this.createMountedTurret(kind,size,mount.pedestal,mount.footprintScale,cruiser?'cruiser':undefined);
                        if(!turret)continue;
                        this.paintTurretFromTemplate(turret,actor.variant);
                        if(mount.reviewed&&mount.normal){
                            this.paintHullTurret(turret,hull,actor.hullId,actor);
                            if(paintVariant){
                                // A Vanguard switches to its shared frigate atlas
                                // on the next turret update after its initial fit.
                                const fitted=this.createMountedTurret(kind,size,mount.pedestal,mount.footprintScale);
                                this.paintTurretFromTemplate(fitted,actor.variant);
                                turrets.push(fitted);templateTurrets.push(fitted);
                            }
                        }
                        if(capital)paintFrigateTurret(turret,hull.userData[cruiser?'cruiserArmorMaterial':'frigateArmorMaterial']);
                        turrets.push(turret);hardware.push(turret);
                    }
                }
                const moving=[hull,...hardware,...templateTurrets],meshes=[];
                if(systems)moving.push(systems);
                collect(moving,meshes);
                const instanced=this.turretBatches.representatives([...hardware,...templateTurrets]);
                gunBatches.push(...instanced);meshes.push(...instanced);
                let cutBuffers;
                if(model){
                    const wreck=this.wreckFactory.create(hull,actor,hardware,this.wreckLayouts??{},{awaitGeometry:true});
                    if(wreck){
                        wrecks.push(wreck);
                        if(wreck.geometryReady){
                            // Larger hulls initially expose preview geometry.
                            // The completed cuts have different vertex layouts
                            // and select their painted materials on publication.
                            cutBuffers=wait(wreck.geometryReady).then(ready=>{
                                if(!ready||stopped())return false;
                                const cuts=[];
                                collect([wreck.object],cuts);
                                return prepare(cuts);
                            });
                        }else collect([wreck.object],meshes);
                    }
                }
                const prepared=this.prepareArenaBatch(meshes,moving,undefined,target,stopped,canDraw,true);
                if(--remaining===0)allowDraw();
                return cutBuffers?Promise.all([prepared,cutBuffers]).then(done=>done.every(Boolean)):prepared;
            })());
            if(this.activeInstanceId==='mourning-line'){
                // The old collision hull remains on screen while the streamed
                // wreck fades in. Its flat-shaded plating has its own program.
                const proxies=this.graveyardModelMeshes.filter(wreck=>wreck.userData.collisionWreck);
                const proxyMeshes=[];
                collect(proxies,proxyMeshes);
                work.push(prepare(proxyMeshes,proxies));
                work.push(Promise.resolve(this.graveyardModelLoading).then(()=>{
                    if(stopped())return false;
                    const meshes=[],wrecks=this.graveyardModelMeshes;
                    collect(wrecks,meshes);
                    return prepare(meshes,wrecks);
                }));
            }
            const results=await wait(Promise.all(work));
            if(!results?.every(Boolean)||stopped())return false;
            // The room may have spent most of its budget before the pilot
            // clicked Launch. Let already-submitted draws finish under that
            // cover, still bounded by the original launch-time limit.
            const timeoutMs=Math.max(0,(batchState.launchDeadline??deadline)-performance.now());
            const ready=await waitForRenderWork(this.renderer,{timeoutMs,shouldCancel:stale});
            if(ready){
                this.poolPreparedMissiles();
                this.turretBatches.admit(gunBatches);
            }
            return Boolean(ready);
        }finally{
            finished=true;
            clearTimeout(timer);clearTimeout(drawTimer);
            allowDraw?.();
        }
    }
    async prepareActiveScene({timeoutMs = SHADER_WARMUP_TIMEOUT_MS, assetTimeoutMs = 350, docked = false, departureStation} = {}) {
        if (this.disposed || this.contextLost || globalThis.document?.hidden) {
            this.startTrafficLinks?.();
            return false;
        }
        // On phones, atlas uploads compete with the world's first draw even
        // with parallel shader links. Submit its buffers before the traffic.
        if (!docked || (!this.touchDevice && this.renderer.extensions?.has?.('KHR_parallel_shader_compile'))) {
            // These first links run alongside the entire world. Keep their GPU
            // work through the existing dock recovery window instead of throwing
            // away and resubmitting a decoded hull when the first pass expires.
            if(docked && this.trafficLinkGate)this.dockLinkDeadline=performance.now()+timeoutMs+2*SHADER_WARMUP_TIMEOUT_MS;
            this.startTrafficLinks?.();
        }
        // A title visit never needs the flight fracture headers. Start this
        // small request alongside the encounter assets behind the loading veil.
        this.prepareFreighterPaint = docked && !this.renderer.extensions?.has?.('KHR_parallel_shader_compile');
        const layouts=import('./wreckLayouts.js').then(module=>{this.wreckLayouts=module.wreckLayouts;},()=>{});
        let timeoutId;
        let combatWarmup, interrupted = false, finishWait;
        const stop = () => { interrupted = true; finishWait(false); };
        const interrupt = new Promise(resolve => { finishWait = resolve; });
        const onVisibility = () => { if (globalThis.document?.hidden) stop(); };
        const deadline = performance.now() + timeoutMs;
        const shouldCancel = () => interrupted || this.disposed || this.contextLost ||
            globalThis.document?.hidden || performance.now() >= deadline;
        const wait = task => Promise.race([task, interrupt]);
        const timer = setTimeout(stop, timeoutMs);
        globalThis.document?.addEventListener?.('visibilitychange', onVisibility);
        try {
            // updateCamera starts the wreck load when the field can be seen
            // (including from Cairn). Wait for that work behind the cover.
            const nearby = this.graveyardModelLoading;
            // Stations and parked hulls can finish loading after the primitive
            // scene. Include them before compiling, not on the first flyby.
            const encounterAssets = wait(Promise.race([
                Promise.allSettled([layouts,nearby,this.transferModels?.ready,this.cargoProps?.ready,this.galacticBandReady, this.stationLodLoad, ...(this.stationModelLoads?.values() ?? []), ...(this.glbShipLoading?.values() ?? [])]),
                new Promise(resolve => { timeoutId = setTimeout(resolve, assetTimeoutMs); }),
            ]));
            // Build flight effects and request the drone models while nearby
            // ships and stations are loading. Each incoming hull prepares its
            // own shaders and buffers before it joins the hidden draw.
            if (this.renderer.extensions?.has?.('KHR_parallel_shader_compile'))
                combatWarmup = this.prepareCombatWarmup();
            await encounterAssets;
            clearTimeout(timeoutId); timeoutId = undefined;
            if (shouldCancel()) return false;
            combatWarmup ??= this.prepareCombatWarmup();
            // Tiny drone models must join the material warmup, rather than
            // replacing their placeholder for the first time during mining.
            await wait(this.droneWarmupReady);
            if (shouldCancel()) return false;
            clearTimeout(timeoutId);timeoutId=undefined;
            this.scene.add(combatWarmup);
            // The world always renders to a linear scene target. Only the final
            // fullscreen resolve needs a canvas (sRGB/tone-mapped) variant.
            let sceneTarget;
            if (this.bloomSceneTarget || this.bloomEnabled() || this.ringVolumeEnabled) {
                if (!this.bloomSceneTarget) this.createBloomPipeline();
                sceneTarget = this.bloomSceneTarget;
            } else {
                this.ensurePixelPipeline();
                sceneTarget = this.pixelSceneTarget;
            }
            const compile = this.compileFlightMaterials(sceneTarget, shouldCancel);
            // Keep resources alive through cancellation and driver readiness.
            this.pendingShaderCompiles ??= new Set();
            this.pendingShaderCompiles.add(compile);
            const settled = () => this.pendingShaderCompiles.delete(compile);
            compile.then(settled, settled);
            // Upload textures while the driver links. Neither operation draws
            // the scene, and both restore the target before yielding.
            const textures = this.renderer.initTexture ? prepareSceneTextures(this.renderer, this.scene, shouldCancel) : true;
            const prepared = await wait(Promise.all([compile, textures]));
            if (shouldCancel() || !prepared || prepared.includes(false)) return false;
            await wait(yieldStartup());
            if (shouldCancel()) return false;
            if (!await wait(finishSubmittedPrograms(this.renderer, shouldCancel, timeoutMs))) return false;
            // Local refraction is also used by ships jumping far from a gate.
            this.gateSkies?.capture(this.systemId);
            this.prepareSceneBuffers();
            // The fence is already in the driver queue. Start preparing the
            // waiting hulls while it drains, within the same loading deadline.
            const sceneBuffersReady = waitForRenderWork(this.renderer,{timeoutMs,shouldCancel});
            this.startTrafficLinks?.();
            if (!await wait(sceneBuffersReady)) return false;
            if(this.wreckBufferMesh){
                this.wreckBufferLighting={enabled:false,type:this.renderer.shadowMap.type,cast:false,
                    fog:this.scene.fog,environment:this.scene.environment};
                this.wreckBufferLights=[];
                this.scene.traverseVisible(node=>{if(node.isLight)this.wreckBufferLights.push(node);});
                this.wreckFactory.onIdleTemplate=template=>{
                    this.wreckBufferUpload=(this.wreckBufferUpload??Promise.resolve())
                        .then(()=>this.uploadIdleWreckBuffers(template))
                        .catch(error=>console.warn('Wreck buffer upload interrupted.',error));
                };
            }
            this.poolPreparedMissiles();

            // A hull may have started linking while the world was preparing.
            // Finish submitted GPU work behind the veil. Network-only loads
            // keep their normal streaming behaviour.
            while (this.pendingTrafficWarmups?.size && !shouldCancel())
                await wait(Promise.allSettled([...this.pendingTrafficWarmups]));
            if (this.firstCombatVariant && !shouldCancel()) {
                await wait(this.glbShipLoading.get(this.firstCombatVariant));
                if (!shouldCancel()) await wait(this.prepareFirstFighter(shouldCancel));
            }
            if (departureStation && !shouldCancel()) await wait(this.stationModelLoads?.get(departureStation));
            return !shouldCancel();
        }
        catch (error) {
            // Shader compilation can be interrupted by a context reset. The
            // normal first render remains a safe fallback and must still run.
            console.warn('Flight-scene shader warm-up was interrupted.', error);
            return false;
        }
        finally {
            this.startTrafficLinks?.();
            interrupted = true;
            clearTimeout(timer);
            globalThis.document?.removeEventListener?.('visibilitychange', onVisibility);
            this.prepareFreighterPaint = false;
            if (combatWarmup) {
                this.scene.remove(combatWarmup);
                for (const stage of this.detachedTrafficStages ?? []) {
                    if (!stage.trafficBuffersReady) continue;
                    this.detachedTrafficStages.delete(stage);
                    combatWarmup.add(stage);
                }
            }
            if (timeoutId !== undefined)
                clearTimeout(timeoutId);
        }
    }
    prepareSceneBuffers() {
        if (!this.renderer.render || this.disposed || this.contextLost) return;
        const renderer = this.renderer, previous = renderer.getRenderTarget();
        const regions = [...(this.instanceRoots?.values() ?? [])].map(root => [root, root.visible]);
        if(this.flightMotes)regions.push([this.flightMotes,this.flightMotes.visible]);
        const wrecks = (this.graveyardModelMeshes ?? []).map(root => [root, root.visible]);
        const culled = [];
        const uploaded=[];
        for(const stage of this.combatWarmupRoot?.children??[]){
            if(stage.trafficBuffersReady && stage.trafficBufferShadows===false)
                stage.traverseVisible(mesh=>{if(mesh.userData.borrowedWarmupGeometry||mesh.userData.wreckPaintWarmup)uploaded.push(mesh);});
        }
        const shadows = renderer.shadowMap.enabled, castShadow = this.sunLight?.castShadow;
        const update = renderer.shadowMap.needsUpdate;
        this.flightWarmupTarget();
        try {
            for(const mesh of uploaded)mesh.visible=false;
            for (const [root] of regions) root.visible = true;
            for (const [root] of wrecks) root.visible = true;
            this.scene.traverse(object => {
                if (object.isMesh || object.isPoints || object.isSprite || object.isLine) {
                    culled.push([object, object.frustumCulled]); object.frustumCulled = false;
                }
            });
            renderer.shadowMap.needsUpdate = false;
            renderer.shadowMap.enabled = Boolean(this.stableSun);
            if (this.sunLight) this.sunLight.castShadow = Boolean(this.stableSun);
            renderer.setRenderTarget(this.stationWarmupTarget);
            drawWarmupBuffers(renderer, this.scene, this.camera);

        } finally {
            renderer.setRenderTarget(previous);
            renderer.shadowMap.enabled = shadows;
            renderer.shadowMap.needsUpdate = update;
            if (this.sunLight) this.sunLight.castShadow = castShadow;
            for (const [object, value] of culled) object.frustumCulled = value;
            for(const mesh of uploaded)mesh.visible=true;
            for (const [root, value] of regions) root.visible = value;
            for (const [root, value] of wrecks) root.visible = value;
        }
    }
    render(flightSession) {
        this.startTrafficLinks?.();
        this.updateCombatLootNodes();
        if (this.contextLost)
            return;
        if (this.resizePending) this.applyResize();
        this.updateWorldVisuals();
        if (flightSession && this.pilotLoss) this.pilotLoss.draw(this,flightSession);
        this.coverFlight=flightSession && !this.pilotLoss?.outside && this.interior?.canCover?.(flightSession);
        this.flightLighting?.updateView(this);
        if(this.combatLootResources)pulseLootHalos(this.combatLootResources,this.skyTime??0,this.viewportHeight);
        if(this.gateSkies) updateWormholes(this,this.gateJump,this.arrivalGateId);
        // Keep the atmosphere shells' camera-distance uniform fresh so the
        // near-field dome fade tracks the pilot's altitude.
        const cam = this.camera.position;
        if(this.veil?.parent.visible)this.veil.userData.update(cam,this.veilTime??0,this.scene.fog,SYSTEM_RENDER_STYLE.sidereal,this.veilSheets);
        if(this.minefieldArt)this.minefieldArt.clock.value=this.skyTime;
        if(this.systemId==='torchline')this.thunderhead?.updateView(cam);
        this.volumetrics?.setProvider(this.systemId==='torchline'&&this.thunderhead?.volumeVisible?this.thunderhead.volume
            :this.systemId==='sidereal'&&this.veil?.parent?.visible&&this.veil.visible?this.veil.userData.volume:null);
        for (const shell of this.atmosphereShells) {
            shell.material.uniforms.uCamDist.value = Math.hypot(cam.x - shell.center.x, cam.y - shell.center.y, cam.z - shell.center.z);
        }
        if (this.cloudDrift) this.cloudDrift.value = cloudDriftAt(this.skyTime);
        if (this.azureStormFrame && this.locationMeshes.has('azure'))
            updateAzureStorm(this.azureStormFrame.value,this.cloudDrift.value);
        if (this.stormFlash) updateStormFlash(this.stormFlash.value,this.skyTime,this.motionPreference?.matches);
        this.camera.updateWorldMatrix(true, false);
        this.hullFlashes.update(this.camera.matrixWorldInverse);
        this.localOptics?.update(this);
        this.flightMotes?.update(this,flightSession);
        const view=this.camera.matrixWorldInverse.elements,focalHeight=this.viewportHeight*this.camera.projectionMatrix.elements[5];
        if(this.stationLights)this.stationLights.material.uniforms.drawHeight.value=
            this.bloomSceneTarget?.height??this.pixelSceneTarget?.height??this.viewportHeight;
        const elapsed=performance.now()/1000;
        if (elapsed >= (this.nextSurfaceCheck ?? 0)) {
            this.nextSurfaceCheck = elapsed + .2;
            if (this.isIOS) for (const [id, surface] of this.authoredSurfaces ?? []) {
                if (LOCATIONS[id].systemId!==this.systemId || !surface.maps.has('orbit')) continue;
                const location = LOCATIONS[id];
                const distance = cam.distanceTo(this.tmpPosition.fromArray(location.position));
                surface.approach(location.radius * focalHeight / Math.max(1, distance - location.radius));
            }
            for (const lod of this.activeStationLods ?? []) lod.surfaceDetail?.update(cam, focalHeight, this);
        }
        for(let i=0;i<(this.activeStationLods?.length??0);i++){
            const lod=this.activeStationLods[i],c=lod.center;
            if(!lod.full && !this.arenaFlight && cam.distanceToSquared(c)<=STATION_PREFETCH_RANGE_SQ &&
                !this.stationModelLoads?.has(lod.id) && !(this.stationRetryAt?.get(lod.id)>elapsed*1000))
                void this.ensureStationModels(this.systemId,lod.id);
            updateStationLod(lod,c.x*view[2]+c.y*view[6]+c.z*view[10]+view[14],focalHeight,elapsed,this.hyperdriveFxState==='active');
        }
        this.viewProjection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
        this.viewFrustum.setFromProjectionMatrix(this.viewProjection,this.camera.coordinateSystem,this.camera.reversedDepth);
        if(this.instanceRoots.get('mourning-line')?.visible || this.activeInstanceId===CRUCIBLE)
            this.updateWreckNodeInstances(this.wreckDelta??0,this.viewFrustum);
        this.wreckDelta=0;
        if(this.fieldHorizon?.root.visible)this.fieldHorizon.field.draw(this.viewFrustum);
        if (this.fieldFringes) for (const [id, fringe] of this.fieldFringes)
            if (LOCATIONS[id].systemId === this.systemId) fringe.update(cam, this.viewFrustum, focalHeight / 2);
        if(this.orbitalRing?.parent.visible) {
            this.orbitalRing.userData.update(cam,this.skyTime,this.qualityMode,this.lastQualityScale,this.viewFrustum);
        }
        if (this.instanceRoots.get('mourning-line')?.visible || this.instanceRoots.get('shardbelt')?.visible) {
            if (this.instanceRoots.get('mourning-line')?.visible)
                this.updateGraveyardInstances(this.viewFrustum);
            if (this.instanceRoots.get('shardbelt')?.visible) {
                const inField = this.activeInstanceId === 'shardbelt';
                // The distant rocks are visible before entry and after exit.
                // Never sample a missing or stale map in that view. Three
                // reads receiveShadow as a uniform, without a new program.
                if (this.stableSun && this.asteroidTerrain && this.asteroidTerrain.children[0]?.receiveShadow !== inField) {
                    for (const rock of this.asteroidTerrain.children) rock.receiveShadow = inField;
                    for (const batch of this.asteroidMeshes) batch.mesh.receiveShadow = inField;
                }
                // Include off-camera casters in each new shadow map. Between
                // refreshes, only rocks intersecting the view reach the GPU.
                const shadow = this.renderer.shadowMap;
                if (inField && shadow.enabled && this.skyTime >= (this.asteroidShadowRefreshAt ?? 0)) {
                    shadow.needsUpdate = this.sunLight.shadow.needsUpdate = true;
                    this.asteroidShadowRefreshAt = this.skyTime + .25;
                }
                const refresh = shadow.enabled && (shadow.needsUpdate || shadow.autoUpdate);
                this.updateAsteroidInstances(this.viewFrustum, refresh);
            }
        }
        let lensVisible = false;
        if (this.blackHole?.visible) {
            this.sunLight.position.copy(this.blackHole.position).sub(cam).normalize();
            this.sunDirection.copy(this.sunLight.position);
            lensVisible = updateBlackHole(this);
        }
        const ringInView = this.ringVolumeEnabled && this.locationMeshes.get('azure')?.visible
            && this.viewFrustum.intersectsSphere(this.ringVolume.bounds);
        const ringWeight = ringInView ? this.ringVolume.nearWeight(cam) : 0;
        if (this.azureRingSurface) {
            this.azureRingSurface.visible = ringWeight < 1;
            this.azureRingSurface.material.uniforms.uPlaneWeight.value = 1 - ringWeight;
        }
        const bloomOn = this.bloomEnabled() && !this.gateCoversSky;
        // An existing bloom pipeline can resolve the same HDR scene with
        // strength zero. Keep using its colour and depth buffers on Low.
        if (!bloomOn && !ringWeight && !this.bloomSceneTarget) {
            this.renderPixelScene();
            this.ringParticleDt = 0;
            return;
        }
        if (!this.bloomSceneTarget)
            this.createBloomPipeline();
        // Pass 1: the full scene into a float buffer.
        this.renderer.setRenderTarget(this.bloomSceneTarget);
        this.volumetrics?.prepare(this.bloomSceneTarget);
        this.drawFlightScene(this.bloomSceneTarget);
        const sceneTexture = this.bloomSceneTarget.texture;
        if (ringWeight > 0) {
            this.ringVolume.update(this.camera, this.bloomSceneTarget, ringWeight);
            const particlesVisible = this.ringParticles.update(this.camera, this.ringVolume.localCamera,
                this.ringParticleDt ?? 0, this.hyperdriveFxState !== 'active', this.bloomSceneTarget);
            const volumeVisible = this.ringVolume.intersectsFrustum(this.viewFrustum);
            if (volumeVisible || particlesVisible) {
                this.ringAttachment ??= ringColorAttachment(this.renderer, this.bloomSceneTarget);
                this.renderer.setRenderTarget(this.ringAttachment.target);
                const autoClear = this.renderer.autoClear;
                this.renderer.autoClear = false;
                try {
                    if (volumeVisible) this.renderer.render(this.ringVolume.mesh, this.bloomCamera);
                    if (particlesVisible) this.renderer.render(this.ringParticles.mesh, this.camera);
                } finally { this.renderer.autoClear = autoClear; }
            }
        } else if (this.ringParticles) {
            this.ringParticles.update(this.camera, cam, 0, false, this.bloomSceneTarget);
        }
        this.ringParticleDt = 0;
        if (bloomOn) {
            // Pass 2: bright-only downsample into the first blur target.
            this.bloomBrightMaterial.uniforms.tDiffuse.value = sceneTexture;
            this.bloomQuad.material = this.bloomBrightMaterial;
            this.renderer.setRenderTarget(this.bloomBlurTargets[0]);
            this.renderer.render(this.bloomQuad, this.bloomCamera);
            // Pass 3: separable Gaussian blur (horizontal then vertical).
            this.bloomBlurMaterial.uniforms.uDirection.value.set(1, 0);
            this.bloomBlurMaterial.uniforms.tDiffuse.value = this.bloomBlurTargets[0].texture;
            this.bloomQuad.material = this.bloomBlurMaterial;
            this.renderer.setRenderTarget(this.bloomBlurTargets[1]);
            this.renderer.render(this.bloomQuad, this.bloomCamera);
            this.bloomBlurMaterial.uniforms.uDirection.value.set(0, 1);
            this.bloomBlurMaterial.uniforms.tDiffuse.value = this.bloomBlurTargets[1].texture;
            this.renderer.setRenderTarget(this.bloomBlurTargets[0]);
            this.renderer.render(this.bloomQuad, this.bloomCamera);
        }
        // Pass 4: composite scene + bloom to the screen. With bloom off the
        // strength is zeroed, so the pass is a plain tone-mapped copy.
        bindPixelResolve(this.bloomCompositeMaterial,sceneTexture,this.bloomSceneTarget,this.camera,this.renderer.toneMappingExposure);
        bindBlackHoleShadow(this.bloomCompositeMaterial.uniforms,this.camera,lensVisible && this.blackHole);
        this.bloomCompositeMaterial.uniforms.tBloom.value = this.bloomBlurTargets[0].texture;
        this.bloomCompositeMaterial.uniforms.uStrength.value = bloomOn ? .36 : 0;
        this.bloomQuad.material = this.bloomCompositeMaterial;
        this.resolveFlight(this.bloomQuad, this.bloomCamera);
    }
    projectToScreen(position, out = {}, navigation = false) {
        // Runtime entities store transforms as tuples, while rendered meshes
        // expose THREE.Vector3 positions. Accept both: treating a Vector3 like
        // an array returns undefined coordinates and makes every live ship
        // marker disappear (NaN transforms), most visibly on pirates.
        const vector = position?.isVector3
            ? this.tmpPosition.copy(position)
            : tupleToVector(position, this.tmpPosition);
        vector.applyMatrix4(this.camera.matrixWorldInverse);
        const distance = -vector.z;
        // At the eye plane perspective division is undefined. A finite
        // bearing lets the HUD place the edge arrow on the correct side.
        if (distance === 0) vector.z = Number.EPSILON;
        vector.applyMatrix4(this.camera.projectionMatrix);
        out.x = (vector.x * .5 + .5) * this.viewportWidth;
        out.y = (.5 - vector.y * .5) * this.viewportHeight;
        out.visible = distance >= this.camera.near && (navigation || distance <= this.camera.far) && Math.abs(vector.x) <= 1.2 && Math.abs(vector.y) <= 1.2;
        out.behind = distance <= 0;
        return out;
    }
    projectTargetToScreen(kind, id, fallbackPosition, mount) {
        let renderedPosition;
        if (kind === 'ship' && Number.isInteger(mount)) {
            const component=this.shipMeshes.get(id)?.userData.frigateSystems?.userData.components.get(mount);
            renderedPosition=this.turretMeshes?.get(`${id}-main-${mount}`)?.position
                ?? this.turretMeshes?.get(`${id}-${mount}`)?.position ?? component?.getWorldPosition(this.tmpPosition);
        } else if (kind === 'ship') {
            renderedPosition = this.shipMeshes.get(id)?.position;
        } else if (kind === 'drone') {
            renderedPosition = this.droneVisuals[id]?.root.position;
        }
        else if (kind === 'pickup') {
            for (const mesh of this.pickupMeshes.values()) {
                if (mesh.userData.targetId === id) {
                    renderedPosition = mesh.position;
                    break;
                }
            }
        }
        // The camera far plane clips geometry, not a navigation bearing.
        return this.projectToScreen(renderedPosition ?? fallbackPosition, {}, true);
    }
    getCameraForward(out = new THREE.Vector3()) {
        return out.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    }
    // The in-game Quality dropdown changes the render tier too (640/720/1280
    // base), not just the scale — otherwise Low/High mid-session do nothing
    // beyond the governor's scale tweak.
    setQualityMode(mode) {
        this.qualityMode = mode;
        this.resize();
    }
    setQualityScale(scale) {
        const next = clamp(scale, this.touchDevice || this.isIOS ? phoneQualityFloor(this.qualityMode) : .55, 1.35);
        if (next === this.lastQualityScale || (next !== 1 && Math.abs(next - this.lastQualityScale) < 0.05))
            return;
        this.lastQualityScale = next;
        this.resize();
    }
    resize = () => {
        // The quality governor runs after the flight draw. Changing canvas
        // dimensions there clears the frame before WebKit can present it.
        this.resizePending = true;
        this.renderRevision = (this.renderRevision ?? 0) + 1;
    };
    applyResize() {
        this.resizePending = false;
        const rect = this.container.getBoundingClientRect();
        this.viewportWidth = Math.max(1, rect.width);
        this.viewportHeight = Math.max(1, rect.height);
        const aspect = this.viewportWidth / this.viewportHeight;
        const phone = this.touchDevice || this.isIOS;
        const {width:renderWidth,height:renderHeight,scale:pixelScale}=flightRenderSize(
            this.viewportWidth,this.viewportHeight,this.qualityMode,this.lastQualityScale,phone);
        const outputChanged=this.renderer.domElement.width!==renderWidth||this.renderer.domElement.height!==renderHeight;
        if(outputChanged)this.renderer.setSize(renderWidth,renderHeight,false);
        this.renderer.domElement.style.width = `${phone ? this.viewportWidth : renderWidth*pixelScale}px`;
        this.renderer.domElement.style.height = `${phone ? this.viewportHeight : renderHeight*pixelScale}px`;
        this.renderer.domElement.style.maxWidth='none';
        this.renderer.domElement.dataset.pixelScale=String(pixelScale);
        this.renderer.domElement.dataset.renderResolution = `${renderWidth}x${renderHeight}`;
        this.camera.aspect = aspect;
        this.camera.updateProjectionMatrix();
        if (outputChanged&&this.bloomSceneTarget)
            this.resizeBloomTargets();
        if(outputChanged&&this.pixelSceneTarget)this.ensurePixelPipeline();
    }
    // On an iPhone a wedged graphics process can keep reporting a valid
    // context AND successful shader links, but never execute any draws.
    // Only read a pixel after both the startup and queue deadlines expire.
    // Do not sample game content or disturb the canvas the player can see.
    async checkDockGraphics(stillDocked) {
        const renderer=this.renderer, gl=renderer.getContext();
        const generation=this.contextGeneration;
        const skip=()=>this.disposed || globalThis.document?.hidden || !stillDocked() ||
            generation!==this.contextGeneration || this.contextLost || gl.isContextLost();
        if(skip() || await waitForRenderWork(renderer,{timeoutMs:300,shouldCancel:skip}) || skip())return;
        if(!gl.getParameter(gl.COLOR_WRITEMASK)?.every(Boolean))return;
        const old=renderer.getRenderTarget();
        const target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
        const pixel=Uint8Array.of(1,1,1,1);
        try{
            renderer.setRenderTarget(target);
            if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return;
            gl.clearBufferfv(gl.COLOR,0,new Float32Array([1,0,1,1]));
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        }finally{
            renderer.setRenderTarget(old);
            target.dispose();
        }
        if(!pixel[0]&&!pixel[2]&&!skip()&&gl.getError()===gl.NO_ERROR){
            const error=new Error('The WebGL queue stalled during dock startup.');
            error.name='GraphicsStalledError';
            throw error;
        }
    }
    async finishDockStartup(port, interrupted, stillDocked) {
        const warmStation=interrupted && !this.contextGeneration && LOCATIONS[port]?.kind==='station' &&
            !this.touchDevice && this.renderer?.extensions?.has?.('KHR_parallel_shader_compile');
        const deadline = performance.now() + (warmStation?3:2) * SHADER_WARMUP_TIMEOUT_MS;
        const docked = () => !this.disposed && stillDocked() && !globalThis.document?.hidden;
        const active = () => docked() && performance.now() < deadline;
        // The GL flag changes before WebKit delivers the DOM loss event.
        const lost = () => this.contextLost || this.renderer?.getContext?.().isContextLost();
        while (lost() && active()) await new Promise(resolve => setTimeout(resolve, 50));
        if (lost() || !active()) return false;
        const generation = this.contextGeneration;
        const valid = () => active() && !this.contextLost && this.contextGeneration === generation;
        // Interrupted loads keep their decoded model. Finish those same jobs
        // and warm their paint before the pilot can leave the initial dock.
        this.startTrafficLinks?.();
        let timer;
        const timedOut = new Promise(resolve => { timer = setTimeout(resolve, Math.max(0,deadline-performance.now())); });
        let dockView, dockViewReady=false;
        if(warmStation && !generation){
            // Present the actual station as soon as its model arrives. Otherwise
            // its first GPU draw can get queued behind every traffic model and
            // still be outstanding when the pilot presses Launch.
            dockView=Promise.resolve(this.stationModelLoads?.get(port)).then(async()=>{
                if(valid() && this.stationColliders?.has(port))
                    dockViewReady=await this.prepareRestoredDockView(valid);
            });
        }
        const departureReady=()=>dockViewReady && docked() && !lost() && this.contextGeneration===generation &&
            !this.unlinkedShipModels?.size && [...this.glbShipLoading.keys()].every(id=>this.glbShipModels.has(id));
        const settle = () => Promise.race([Promise.allSettled([...this.glbShipLoading.values(), this.stationModelLoads?.get(port),dockView]), timedOut]);
        try {
            await settle();
            if (!valid()) return departureReady();
            if (LOCATIONS[port]?.kind === 'station' && !this.stationColliders?.has(port)) {
                this.stationRetryAt?.delete(port);
                this.ensureStationModels(this.systemId, port);
            }
            for (const variant of this.unlinkedShipModels?.keys() ?? []) {
                this.glbRetryAt?.delete(variant);
                this.ensureGlbShipModel(variant);
            }
            await settle();
            if (!valid()) return departureReady();
            if (!interrupted) return await waitForRenderWork(this.renderer, {shouldCancel:() => !valid()}) && valid();
            if (departureReady()) return true;
            // The first sortie also needs the hashed drone paint, field rock
            // and fullscreen variants that a single dock camera cannot see.
            const ready=await this.prepareActiveScene({docked:true, departureStation:port,
                timeoutMs:Math.max(1,deadline-performance.now())});
            return (ready && valid()) || departureReady();
        } finally { clearTimeout(timer); }
    }
    async prepareRestoredDockView(stillDocked) {
        const generation=this.contextGeneration;
        const stop=()=>this.disposed || this.contextLost || this.contextGeneration!==generation ||
            !stillDocked() || globalThis.document?.hidden;
        if (stop()) return false;
        // A restored context has lost even the sky and fullscreen resolve.
        // Submit the real dock camera first, before optional traffic uploads.
        // Keep links for the other visible bearings in this same context.
        this.render();
        const target = this.bloomSceneTarget ?? this.pixelSceneTarget;
        const visible = {
            traverse: visit => {
                this.scene.traverseVisible(visit);
                // The dock camera sees only one phase of a ship's arrival.
                // Its retained representatives include blended and opaque paint.
                if (this.combatWarmupRoot && !this.combatWarmupRoot.parent)
                    this.combatWarmupRoot.traverse(visit);
            },
            traverseVisible() {}, // compile() gathers lights from this.scene
        };
        const programs = compileScenePrograms(this.renderer, visible, this.camera, target, this.scene);
        return await prepareLinkedPrograms(this.renderer, programs, {shouldCancel:stop}) && !stop()
            && await waitForRenderWork(this.renderer, {shouldCancel:stop}) && !stop();
    }
    onContextLost = (event) => {
        event.preventDefault();
        this.contextLost = true;
        if(this.warmJumpRipple)this.warmJumpRipple.visible=true;
        this.ringAttachment?.dispose();
        this.ringAttachment = null;
        this.contextGeneration=(this.contextGeneration??0)+1;
        const root=this.combatWarmupRoot??this.earlyTrafficRoot;
        if(root)delete root.linkedTraffic;
    };
    onContextRestored = () => {
        this.contextLost = false;
        // Three recreates the background with a black clear colour.
        this.renderer.setClearColor((SYSTEM_RENDER_STYLE[this.systemId] ?? SYSTEM_RENDER_STYLE['helios-verge']).clear, 1);
        if (this.galacticBandBlob) {
            const generation = this.contextGeneration, map = this.galacticBandMaterial.map;
            this.galacticBandReady = decodeModelImage(this.galacticBandBlob, true).then(image => {
                if (this.disposed || generation !== this.contextGeneration) { image.close?.(); return; }
                map.image?.close?.();
                map.image = image;
                map.needsUpdate = true;
                if (this.blackHoleSky) this.blackHoleSky.version = undefined;
            }).catch(error => console.warn('Galactic band recovery failed.', error));
        }
        if(this.blackHoleSky)this.blackHoleSky.version=undefined;
        this.resize();
        this.restoreDockView?.();
    };
    // Model loading can replace provisional meshes during warmup as well as
    // during shutdown. Keep those materials valid for the readiness poll.
    deferShaderDisposal(dispose) {
        if (!this.pendingShaderCompiles?.size) return false;
        Promise.allSettled([...this.pendingShaderCompiles]).then(dispose);
        return true;
    }
    disposeObject(object) {
        if (this.deferShaderDisposal(() => this.disposeObject(object))) return;
        object.traverse((child) => {
            if (!(child instanceof THREE.Mesh || child instanceof THREE.Points || child instanceof THREE.Sprite || child instanceof THREE.Line))
                return;
            const mesh = child;
            if (mesh.isInstancedMesh) mesh.dispose();
            // Assets flagged userData.shared (laserFx caches) are reused across
            // many live objects — a single bolt's death must not dispose them.
            // Three.Sprite uses one global quad geometry, also used by live
            // engine glows. Retiring a muzzle flash must not invalidate it.
            if (mesh.isSprite) this.spriteGeometry = mesh.geometry;
            if (!mesh.isSprite && mesh.geometry && !mesh.geometry.userData?.shared)
                mesh.geometry.dispose();
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            materials.forEach((material) => {
                if (!material || material.userData?.shared)
                    return;
                // A private damage material can still borrow the hull atlas.
                // Its owner releases those maps; retiring this attachment must
                // not evict textures still used by the visible hull/neighbours.
                if (!material.userData?.borrowedTextures) {
                    for (const value of Object.values(material)) {
                        if (value instanceof THREE.Texture && !value.userData?.shared)
                            value.dispose();
                    }
                }
                material.dispose();
            });
        });
    }
    dispose() {
        this.wreckCachePort?.postMessage('cancel');
        if (this.disposed) return;
        this.interior?.dispose();
        this.restoreDockView = this.canPickLocation = this.dockAtlasChange = undefined;
        this.disposed = true;
        window.removeEventListener('resize', this.resize);
        releaseViewObserver(this.containerResizeObserver);
        this.containerResizeObserver = undefined;
        this.blasts?.dispose();
        this.textureUploads?.clear();
        this.startTrafficLinks?.();
        // Hide and detach immediately, but do not invalidate materials that
        // compileAsync is still polling during a quick session replacement.
        this.renderer.domElement.remove();
        if (this.pendingShaderCompiles?.size) {
            Promise.allSettled([...this.pendingShaderCompiles]).then(() => this.disposeResources());
        } else {
            this.disposeResources();
        }
    }
    disposeResources() {
        if (this.baseDraw) this.renderer.renderBufferDirect = this.baseDraw;
        this.discardGateScenery();
        this.discardArrivalStation();
        this.veil?.userData.volume?.dispose();
        this.volumetrics?.dispose();
        this.localOptics?.dispose();
        this.gatePortraits=undefined;
        this.clearEffects();
        this.beacons?.dispose();
        this.courseGates?.dispose();
        this.transferModels?.dispose();
        this.transferModels = undefined;
        this.depotColliders?.clear();
        this.cargoProps?.dispose();
        if(this.pickupFx){
            this.pickupFx.root.removeFromParent();
            this.disposeObject(this.pickupFx.root);
            this.pickupFx=undefined;
        }
        this.shipDamageFx?.dispose();this.shipDamageFx=undefined;
        this.exhaustResources?.dispose();this.exhaustResources=undefined;
        this.clearFlares();
        for(const mesh of new Set([this.flareMesh,...(this.flareSalvos??[]).map(v=>v.mesh)]))if(mesh)this.disposeObject(mesh);
        this.flareMesh=this.flareSalvos=undefined;
        for(const fx of [this.tacticalFx,...this.squadFx??[]])fx?.dispose();
        this.tacticalFx=this.squadFx=undefined;
        if(this.flakBursts)for(const burst of this.flakBursts)burst.dispose();
        this.flightFlares?.dispose();
        this.turretBatches?.dispose();
        if(this.broadsideModel)this.disposeObject(this.broadsideModel);
        for(const mesh of this.combatLootMeshes?.values()??[]){mesh.userData.derelictVents?.dispose();const effect=mesh.userData.derelictEffect;if(effect){this.scene.remove(effect.object);effect.dispose();}if(mesh.userData.derelictSource)this.disposeObject(mesh.userData.derelictSource);}
        this.derelictCollisionObstacles?.clear();
        this.wreckFactory?.dispose();this.wreckFactory=undefined;
        this.clearDrones();
        this.combatLootMeshes?.clear();disposeLootVisualResources(this.combatLootResources);this.combatLootResources=undefined;
        this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
        clearTimeout(this.dockAtlasTimer);
        this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
        // Separate GLB clones from their cached owners before disposing the
        // scene, so shared hull resources are released by the cache alone.
        this.clearSystemShips();
        this.clearProjectilePools();
        for (const batch of this.laserFx?.roundBatches?.values() ?? []) batch.removeFromParent();
        this.releaseArenaWarmup?.();
        this.disposeCombatWarmup();
        for (const surface of this.authoredSurfaces?.values() ?? []) surface.release();
        for (const root of this.locationMeshes?.values() ?? []) root.stationLod?.surfaceDetail?.dispose();
        this.disposeObject(this.scene);
        this.gateProfile?.dispose();
        // Regional rock batches borrow these buffers. The full flight owns
        // their GPU lifetime, including before a new session takes over.
        if (this.asteroidTerrain) {
            for (const {geometry} of getAsteroidBaseMeshes()) geometry.dispose();
            for (const map of Object.values(rockSurfaceMaps())) map.dispose();
        }
        this.settlements?.dispose();
        this.miningLights?.dispose();
        this.cloudGrain?.dispose();
        this.cloudDeck?.value?.dispose();
        this.scene.environment?.dispose();
        this.sunLight?.shadow?.dispose();
        for (const model of this.glbShipModels.values()) {
            if (model)
                this.disposeObject(model);
        }
        this.glbShipModels.clear();
        for(const hull of this.glbShipPaintModels?.values()??[])this.disposeObject(hull);
        this.glbShipPaintModels?.clear();
        for(const asset of this.unlinkedShipModels?.values()??[])this.disposeTrafficAsset(asset);
        this.unlinkedShipModels?.clear();
        this.glbShipLoading.clear();
        this.stationColliders?.clear();
        this.stationDockObstacles?.clear();
        this.gateSkies?.dispose();
        this.skyGeometries?.dispose();
        this.warpLens?.grid.dispose();
        this.stationWarmupTarget?.dispose();
        if(this.blackHoleSky){
            for(const layer of this.blackHoleSky.scene.children){
                layer.material.dispose();
                if(layer.isPoints)layer.geometry.dispose();
            }
            this.blackHoleSky.target.dispose();
        }
        this.blackHole?.material.uniforms.paint.value.dispose();
        this.pixelSceneTarget?.dispose();this.pixelResolveMaterial?.dispose();this.pixelQuad?.geometry.dispose();
        this.bloomSceneTarget?.dispose();
        this.ringAttachment?.dispose();
        this.ringParticles?.dispose();
        this.ringVolume?.mesh.geometry.dispose();
        this.ringVolume?.mesh.material.dispose();
        for (const target of this.bloomBlurTargets)
            target.dispose();
        this.bloomBrightMaterial?.dispose();
        this.bloomBlurMaterial?.dispose();
        this.bloomCompositeMaterial?.dispose();
        this.bloomQuad?.geometry.dispose();
        for(const beam of this.combatBeams?.values() ?? []) {this.scene.remove(beam);beam.geometry.dispose();beam.material.dispose();}
        this.combatBeams?.clear();
        for(const tracer of this.pdcTracers??[]) {this.scene.remove(tracer);tracer.geometry.dispose();tracer.material.dispose();}
        this.pdcTracers=[];
        for(const mesh of this.turretMeshes?.values()??[]) {this.scene.remove(mesh);}
        this.turretMeshes?.clear();
        for (const field of this.shieldFields?.values() ?? []) { this.scene.remove(field); field.material.dispose(); }
        this.shieldFields?.clear();
        this.shieldFieldGeometry?.dispose();
        this.laserFx?.dispose();
        releaseOrdnanceBindings();
        this.laserFx = null;
        this.pixelTextures.forEach((texture) => texture.dispose());
        this.pixelTextures.clear();
        for (const texture of this.radialTextureCache?.values() ?? []) texture.dispose();
        this.radialTextureCache?.clear();
        for (const texture of this.starTextureCache?.values() ?? []) texture.dispose();
        this.starTextureCache?.clear();
        this.screenTextures.length = 0;
        for (const pending of this.droneModels?.values() ?? []) pending.then(model => { if(model)this.disposeObject(model); });
        // Release Three's shared sprite quad once at session shutdown, after
        // all our sprites are gone; this also removes its WebGL listeners.
        this.spriteGeometry?.dispose();
        this.spriteGeometry = null;
        // Texture.dispose frees the WebGL allocation, not the decoded sky.
        // This bitmap belongs to this view only, unlike shared hull maps.
        this.galacticBandMaterial?.map?.image?.close?.();
        this.galacticBandMaterial = this.galacticBandBlob = undefined;
        // A draw or asset callback can still retain an individual group.
        // Detach its siblings, in particular stations and live ship actors.
        this.locationMeshes?.clear();
        this.instanceRoots?.clear();
        if (this.activeStationLods) this.activeStationLods.length = 0;
        this.locationRoot?.clear();
        this.dynamicRoot?.clear();
        this.skyRoot?.clear();
        this.scene.clear();
        disposeFlightRenderer(this.renderer);
    }
}

let azureRingImage;
export function prepareAzureRingImage() {
    if (azureRingImage) return azureRingImage;
    // Overhauled Azure ring plate: real ring systems read as MACRO regions
    // (dim C, bright B, the Cassini division, A with its Encke gap) each
    // filled with dozens of fine stochastic bands — one gradient of noise
    // reads as static, not as ice. 1024x32 so mipmaps stay crisp.
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 32;
    const context = canvas.getContext('2d');
    const rng = seededRandom('azure-ring-bands');
    // Macro regions: [start, end, base luminance, fine-band density].
    const regions = [
        { start: 0.0, end: 0.09, lum: 0.30, density: 0.5 },   // C ring: dim rubble
        { start: 0.10, end: 0.44, lum: 0.92, density: 1.0 },  // B ring: brightest
        { start: 0.44, end: 0.485, lum: 0.04, density: 0.2 }, // Cassini division
        { start: 0.49, end: 0.80, lum: 0.68, density: 0.85 }, // A ring
        { start: 0.795, end: 0.815, lum: 0.06, density: 0.2 },// Encke gap
        { start: 0.82, end: 0.97, lum: 0.5, density: 0.6 },   // outer A
        { start: 0.975, end: 1.0, lum: 0.22, density: 0.4 },  // fringe
    ];
    const gradient = context.createLinearGradient(0, 0, 1024, 0);
    for (const region of regions) {
        const bands = Math.round(14 + region.density * 46);
        let cursor = region.start;
        while (cursor < region.end) {
            const width = Math.min(region.end - cursor, 0.0022 + rng() * 0.010 * (0.4 + region.density));
            const end = cursor + width;
            const wobble = (rng() - 0.5) * 0.34;
            const alpha = Math.max(0, Math.min(1, (region.lum + wobble) * (0.55 + rng() * 0.45)));
            gradient.addColorStop(Math.min(1, cursor), `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
            gradient.addColorStop(Math.min(1, end), `rgba(255, 255, 255, ${(alpha * 0.78).toFixed(3)})`);
            cursor = end + rng() * 0.0035;
        }
    }
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1024, 32);
    // Same mip-bleed guard as the cloud decks: keep RGB white under the
    // alpha so the distant ring dims instead of speckling black.
    const image = context.getImageData(0, 0, 1024, 32);
    const pixels = image.data;
    for (let i = 0; i < pixels.length; i += 4) {
        pixels[i] = 255;
        pixels[i + 1] = 255;
        pixels[i + 2] = 255;
    }
    context.putImageData(image, 0, 0);
    azureRingImage = canvas;
    return canvas;
}

// Generate the two fixed planet surfaces in short loading-time slices. The
// two source canvases survive session changes. Each renderer owns its GPU textures.
export async function preparePlanetSurfaceTextures() {
    const specs=[['vesper-surface',0xa85f36,0xd78a54,false],['azure-surface',0x1e5d8f,0x79c8ea,true]];
    if(specs.every(([seed,base,accent,water])=>preparedPlanetTextures.has(planetTextureKey(seed,base,accent,1024,water))))return;
    if(preparingPlanetTextures)return preparingPlanetTextures;
    const task=(async()=>{
        const owner=Object.create(SpaceRenderer.prototype);owner.pixelTextures=new Set();
        for(const [seed,base,accent,water] of specs){
            const id=water?'azure':'vesper';
            if(preparedGround(id))continue;
            const key=planetTextureKey(seed,base,accent,1024,water);
            if(preparedPlanetTextures.has(key))continue;
            const cached=planetSurfaceCanvases.get(key);
            if(cached){preparedPlanetTextures.set(key,new THREE.CanvasTexture(cached));continue;}
            const work=owner.buildPixelPanelTexture(seed,base,accent,'planet',1024,water);let deadline=performance.now()+8;
            for(;;){
                const result=work.next();
                if(result.done){
                    planetSurfaceCanvases.set(key,result.value.image);
                    preparedPlanetTextures.set(key,result.value);
                    break;
                }
                // Use a normal task boundary so the browser can paint the
                // loading screen between slices, even on Chromium.
                if(performance.now()>=deadline){
                    await yieldStartup();
                    if(preparedGround(id))break;
                    deadline=performance.now()+8;
                }
            }
        }
    })();
    preparingPlanetTextures=task;
    try{return await task;}finally{if(preparingPlanetTextures===task)preparingPlanetTextures=undefined;}
}

function droneDockRotation(normal,forward=[0,0,-1]) {
 const n=new THREE.Vector3(...normal).normalize(),f=new THREE.Vector3(...forward);
 const z=f.clone().negate().addScaledVector(n,f.dot(n));if(z.lengthSq()<.01)z.set(0,0,1).addScaledVector(n,-n.z);if(z.lengthSq()<.01)z.set(1,0,0);
 z.normalize();const x=n.clone().cross(z).normalize();z.crossVectors(x,n);
 return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,n,z));
}
