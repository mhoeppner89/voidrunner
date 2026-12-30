import { watchSave, saveFailed } from './game/saveStatus.js';
import { PROBE_LANGUAGE_KEY } from './game/storageKeys.js';
import {primeModelBytes,flightSkyBlob} from './game/modelDelivery.js';
import { normalizeControllerBindings } from './game/controllerBindings.js';
import {arenaSite} from './game/arenaSites.js';
import {RUN_WAVES,choosingArenaStarter,newArenaRun,readArenaRun,writeArenaRun,arenaRecord} from './game/arenaRun.js';
import {cockpitDesignFor} from './game/cockpitDefinitions.js';
import { titleMusic } from './game/titleMusic.js';
import { AudioManager } from './game/audio.js';
import { TURRET_TEST_MODE, DRONE_TEST_MODE, LANDING_PREVIEW_ID, createNewSave, aimAssistMode, defaultSettings, loadGame, loadSettingsPreferences, saveGame, saveSettingsPreferences } from './game/save.js';
import { DOCK_LOCATION_IDS, LOCATIONS, SHIPS } from './game/data.js';
import { getLanguage, prepareLanguage, setLanguage, t } from './game/i18n.js';
import { registerGameWorker } from './game/gameUpdates.js';
import { GameUI } from './game/ui.js';
import { Haptics } from './game/haptics.js';
import { ControllerUI } from './game/controllerUi.js';
import { tutorialCampaignSummary } from './game/tutorialCampaign.js';
import { playerStrengthBreakdown } from './game/playerStrength.js';
import { yieldStartup } from './game/startupWork.js';
const host = document.querySelector('#app');
if (!host)
    throw new Error('Missing #app host element.');
const ui = new GameUI(host);
let session;
let sessionStarting;
let gameSessionModulePromise;
let firstWorkerClaim;
let multiplayer;
let multiplayerLoading;
let retiredCareer = false;
let cachedSave = loadGame(() => { retiredCareer = true; });
const loadGameSession = () => gameSessionModulePromise ??= import('./game/game.js');
let trackedSave;
function trackProgress(save) {
    if (trackedSave) watchSave(trackedSave, null);
    trackedSave = save;
    ui.showSaveFailure(false);
    if (save) watchSave(save, ok => ui.showSaveFailure(!ok, Boolean(save.arenaRun)));
}
const nextPaint = () => new Promise((resolve) => {
    if (document.hidden) { resolve(); return; }
    const timer=setTimeout(resolve,250);
    // A single RAF callback runs before paint; wait for the next one so the
    // browser can actually present the loading veil before expensive setup.
    requestAnimationFrame(() => requestAnimationFrame(() => {clearTimeout(timer);resolve();}));
});
// Title options must work before the first career save exists. Preferences
// override the factory defaults (and an older career mirror), while language
// remains anchored to i18n's dedicated boot key so the static shell agrees.
const titleSettings = {
    ...defaultSettings(),
    ...(cachedSave?.settings ?? {}),
    ...(loadSettingsPreferences() ?? {}),
    language: getLanguage(),
};
const menuMusic = titleMusic(titleSettings, () => !session && !sessionStarting);
const titleSave = () => cachedSave ?? { settings: titleSettings };
const titleHaptics = new Haptics(() => titleSave().settings.vibration, () => undefined);
window.addEventListener('blur', () => titleHaptics.stop());
window.addEventListener('pagehide', () => titleHaptics.stop());
document.addEventListener('visibilitychange', () => { if (document.hidden) titleHaptics.stop(); });
const syncTitleSettings = (settings = {}) => {
    Object.assign(titleSettings, defaultSettings(), settings, { language: getLanguage() });
    saveSettingsPreferences(titleSettings);
};
const showTitleScreen = () => {
    trackProgress(null);
    // Notices belong to the session that emitted them. Do not carry recovery,
    // combat, or dock feedback onto the title screen or into the next sortie.
    ui.clearStatusMessages();
    ui.showTitle(Boolean(cachedSave), titleSave());
    if (retiredCareer) {
        retiredCareer = false;
        ui.showNewCareerConfirmation(t('The frontier has changed. Your old career has ended. Start a new one.'));
    }
};
const devPreviewParams = new URLSearchParams(location.search);
const startupProbe = devPreviewParams.has('startup-probe');
const landingPreviewAtBay = devPreviewParams.get('dev-landing-stage') === 'bay';
const landingPreviewAtBeacon = devPreviewParams.get('dev-landing-stage') === 'beacon';
const landingPreviewAtClearance = devPreviewParams.get('dev-landing-stage') === 'clearance';
const requestedLandingPreviewPad = Number(devPreviewParams.get('dev-landing-pad'));
const landingPreviewPadNumber = Number.isSafeInteger(requestedLandingPreviewPad) && requestedLandingPreviewPad > 0
    ? requestedLandingPreviewPad
    : 1;
const vesperHoverPreview = devPreviewParams.get('vesper-hover') === '1';
const devAutoStart = devPreviewParams.get('dev-autostart') === '1';
const debrisCollisionTest = devPreviewParams.get('test') === 'debris-collision';
const devPreviewLocationParam = devPreviewParams.get('dev-dock');
const devPreviewLocation = DOCK_LOCATION_IDS.includes(devPreviewLocationParam) ? devPreviewLocationParam : undefined;
const devPreviewShipParam = devPreviewParams.get('dev-ship');
const devPreviewShip = SHIPS[devPreviewShipParam] ? devPreviewShipParam : undefined;
const facingNegativeZ = (x, y, z) => {
    const length = Math.hypot(x, y, z) || 1;
    x /= length;
    y /= length;
    z /= length;
    // Quaternion rotating the ship's local -Z forward axis onto the requested direction.
    let qx = y, qy = -x, qz = 0, qw = 1 - z;
    const qLength = Math.hypot(qx, qy, qz, qw);
    if (qLength < 1e-8)
        return [0, 1, 0, 0];
    qx /= qLength;
    qy /= qLength;
    qz /= qLength;
    qw /= qLength;
    return [qx, qy, qz, qw];
};
const ownedModelURL = shipId => `./assets/models/ships/${Object.hasOwn(SHIPS, shipId) ? shipId : 'wayfarer'}.glb`;
// A blocked AudioContext.resume() can stay pending after leaving a game on
// iOS. Its rejection handler must not capture beginSession's nextSession.
function reportAudioStartError(error) {
    console.warn('Audio startup was interrupted.', error);
}
const beginSession = (mode, arena, tutorial = true, playtest) => {
    if (sessionStarting)
        return sessionStarting;
    menuMusic.stop();
    const previousSession = session;
    ui.showStartupError(false);
    session = undefined;
    previousSession?.dispose();
    if (mode !== 'observer') ui.hideObserverView();
    ui.clearStatusMessages();
    // Resume audio inside the original tap/click task, then paint the loading
    // veil before generating a new career or its mission offers.
    const audioManager = new AudioManager();
    audioManager.setVolumes(titleSettings.music, titleSettings.effects, titleSettings.voices);
    ui.setLoading(true, t(mode === 'arena' ? 'PREPARING FLIGHT' : mode === 'observer' ? 'PREPARING OBSERVER' : 'LOADING CAREER'));
    const paint = nextPaint();
    // On the very first tap let the worker claim early flight imports. WebKit
    // can partition the page and worker HTTP caches. Bound the wait in case
    // registration is blocked and always resume audio in the input gesture.
    const ready = firstWorkerClaim
        ? Promise.all([paint, Promise.race([firstWorkerClaim, new Promise(done => setTimeout(done, 1500))])])
        : paint;
    firstWorkerClaim = undefined;
    // Start the large flight graph only on play intent. Its collision archives
    // can load while the mixer and save prepare, after the veil has painted.
    // The awaited load below owns any errors.
    void ready.then(loadGameSession).catch(() => {});
    void audioManager.enable(ready).catch(reportAudioStartError);
    let nextSession;
    const starting = (async () => {
        // The generated audio buffers consume random numbers. Finish the mix
        // before generating the same seeded career/arena as synchronous boot.
        await Promise.allSettled([ready, audioManager.mixReady]);
        await yieldStartup();
        const save = playtest ? playtest.save : arena?.run ? (arena.resume?readArenaRun():newArenaRun(Boolean(arena.hard&&arenaRecord().unlockedHard),arena.seed))
            : LANDING_PREVIEW_ID && mode !== 'arena' && mode !== 'observer' ? createNewSave(undefined, { tutorial: false })
                : mode === 'new' || mode === 'arena' || mode === 'observer' ? createNewSave(arena?.multiplayer ? arena.seed : DRONE_TEST_MODE ? 4242 : undefined, {
                    tutorial: mode === 'new' && tutorial && !DRONE_TEST_MODE,
                    freeStart: mode === 'new' && !tutorial && !DRONE_TEST_MODE,
                })
                    : loadGame();
        if (!save) {
            audioManager.dispose();
            ui.showTitle(false, titleSave());
            ui.showToast(t('No autosave was found.'), 'warning');
            return Promise.resolve(undefined);
        }
        // Controls, display, and audio are player preferences rather than
        // career-specific progress. Apply the latest global record to new,
        // resumed, and simulator sessions alike.
        Object.assign(save.settings, titleSettings);
        // Keep the language mirrors in sync so the next boot and settings UI agree.
        // The probe/dev key (`__VOID_PRIVATEER_PROBE_LANG__`) is single-shot: it
        // forces the boot language once, then clears itself — a value left behind
        // by a dev session used to override the player's saved choice forever.
        let probeLanguage = null;
        try {
            probeLanguage = window.localStorage.getItem(PROBE_LANGUAGE_KEY);
            if (probeLanguage)
                window.localStorage.removeItem(PROBE_LANGUAGE_KEY);
        }
        catch { /* Storage may be unavailable; use the current language setting. */ }
        const language = probeLanguage ?? save.settings?.language;
        await prepareLanguage(language);
        setLanguage(language);
        if (vesperHoverPreview && mode !== 'arena') {
            // Keep the visual preview reachable from either title-screen button
            // without changing the normal career flow when the flag is absent.
            save.player.dockedAt = 'vesper';
            save.player.lastDockedAt = 'vesper';
            save.player.velocity = [0, 0, 0];
            save.player.throttle = 0;
        }
        if (devPreviewLocation && mode !== 'arena') {
            // Dev-only direct station preview. It is query-gated and never runs
            // in the normal career flow, but uses the same saved-game dock path.
            save.player.dockedAt = devPreviewLocation;
            save.player.lastDockedAt = devPreviewLocation;
            save.player.systemId = LOCATIONS[devPreviewLocation].systemId;
            save.player.position = [...LOCATIONS[devPreviewLocation].position];
            save.player.velocity = [0, 0, 0];
            save.player.throttle = 0;
            if (devPreviewShip)
                save.player.shipId = devPreviewShip;
        }
        if (LANDING_PREVIEW_ID && mode !== 'arena' && mode !== 'observer') {
            const location = LOCATIONS[LANDING_PREVIEW_ID];
            const [{playerBerth}, {stationVisualSurfaceRadius}] = await Promise.all([
                import('./game/playerDocking.js'), import('./game/stationTraffic.js'),
            ]);
            const berth = playerBerth(LANDING_PREVIEW_ID, 6, landingPreviewPadNumber - 1) ?? playerBerth(LANDING_PREVIEW_ID, 6);
            const outwardX = berth.gate[0] - location.position[0];
            const outwardY = berth.gate[1] - location.position[1];
            const outwardZ = berth.gate[2] - location.position[2];
            const outwardLength = Math.hypot(outwardX, outwardY, outwardZ) || 1;
            const startDistance = stationVisualSurfaceRadius(LANDING_PREVIEW_ID)
                + (landingPreviewAtBeacon ? 399 : landingPreviewAtClearance ? 199 : 450);
            const player = save.player;
            player.systemId = location.systemId;
            player.dockedAt = undefined;
            player.lastDockedAt = LANDING_PREVIEW_ID;
            if (landingPreviewAtBay) {
                const toGateX = berth.gate[0] - berth.pad[0];
                const toGateY = berth.gate[1] - berth.pad[1];
                const toGateZ = berth.gate[2] - berth.pad[2];
                const toGateLength = Math.hypot(toGateX, toGateY, toGateZ) || 1;
                const bayStartDistance = berth.captureRadius + 45;
                player.position = [
                    berth.pad[0] + toGateX / toGateLength * bayStartDistance,
                    berth.pad[1] + toGateY / toGateLength * bayStartDistance,
                    berth.pad[2] + toGateZ / toGateLength * bayStartDistance,
                ];
            }
            else {
                player.position = [
                    location.position[0] + outwardX / outwardLength * startDistance,
                    location.position[1] + outwardY / outwardLength * startDistance,
                    location.position[2] + outwardZ / outwardLength * startDistance,
                ];
            }
            player.rotation = facingNegativeZ(
                (landingPreviewAtBay ? berth.pad[0] : berth.gate[0]) - player.position[0],
                (landingPreviewAtBay ? berth.pad[1] : berth.gate[1]) - player.position[1],
                (landingPreviewAtBay ? berth.pad[2] : berth.gate[2]) - player.position[2],
            );
            const approachX = berth.gate[0] - player.position[0];
            const approachY = berth.gate[1] - player.position[1];
            const approachZ = berth.gate[2] - player.position[2];
            const approachLength = Math.hypot(approachX, approachY, approachZ) || 1;
            player.velocity = landingPreviewAtClearance
                ? [approachX / approachLength * 12, approachY / approachLength * 12, approachZ / approachLength * 12]
                : [0, 0, 0];
            player.angularVelocity = [0, 0, 0];
            player.throttle = 0;
            player.navTargetId = LANDING_PREVIEW_ID;
            player.currentTargetId = LANDING_PREVIEW_ID;
        }
        if (mode === 'arena' || mode === 'observer')
            save.arena = arena;
        if (arena?.multiplayer) {
            Object.assign(save.player, arena.starterPlayer);
            save.player.droneFleet = undefined;
            save.settings.easyMode = false;
        } else if (playtest) save.settings.easyMode = false;
        else syncTitleSettings(save.settings);
        // The combat sim uses the same canonical factory hardpoints as a career.
        // Its disposable save still keeps the sortie consequence-free, while an
        // arena run can no longer bypass installed-only weapons through the old
        // flat equipment list.
        trackProgress(!arena || arena.run ? save : null);
        if (!arena && saveGame(save)) cachedSave = save;
        // Asset warm-up is opportunistic. It must not be part of session boot:
        // iOS Safari can leave an explicit image decode pending, and a slow
        // GLB/image request must never keep the loading veil on screen.
        const choosingHull = choosingArenaStarter({arena,save});
        // On slower connections a late module waterfall can trip the cockpit
        // watchdog and fetch the painted set as well. Start only the code here.
        // Loading hands, assembling geometry and the fallback stay with flight.
        const deck = !arena?.observer && cockpitDesignFor(save.player.shipId);
        if (deck) void import('./game/cockpits/hestiaFlight.js')
            .then(module => choosingHull ? undefined : module.loadShellModule(deck, save.player.shipId))
            .catch(() => {});
        void Promise.allSettled([
            !choosingHull && primeModelBytes(ownedModelURL(save.player.shipId)),
            flightSkyBlob(true),
            ui.preloadSessionAssets(save, { priority: 'high', includeLocation: mode !== 'arena' && mode !== 'observer' }),
        ]);
        // Construct the renderer at the actual start. A disposable Arena
        // save may still name the career port or the previous wave's system.
        const firstSite = arena?.run ? arenaSite(RUN_WAVES[save.arenaRun.wave].site)
            : arena?.site ? arenaSite(arena.site) : undefined;
        if (firstSite) save.player.systemId = firstSite.systemId;
        if (save.player.systemId === LOCATIONS.azure.systemId)
            void import('./game/environmentDetail.js').then(module => module.primeHomeSurfaces()).catch(() => {});
        const gameModule = await loadGameSession();
        const {prepareAsteroidTerrain, approachingAsteroidTerrain, SHARDBELT_COLLISION_WARMUP} = await import('./game/asteroidTerrain.js');
        // The observer can switch maps immediately. A regular sortie only
        // needs the belt for its own starting field.
        const needsBelt = firstSite ? firstSite.instanceId === 'shardbelt'
            : arena ? arena.observer || arena.environment === 'asteroid-field'
            : approachingAsteroidTerrain(save.player.systemId, save.player.position);
        if (needsBelt)
            await prepareAsteroidTerrain(8, Boolean(arena) || approachingAsteroidTerrain(save.player.systemId,save.player.position,undefined,SHARDBELT_COLLISION_WARMUP));
        if (save.player.systemId === LOCATIONS.azure.systemId) {
            const {prepareAzureRingImage,preparePlanetSurfaceTextures} = await import('./game/render.js');
            prepareAzureRingImage();
            await preparePlanetSurfaceTextures();
        }
        const { GameSession } = gameModule;
        nextSession = new GameSession(save, ui, () => {
            session = undefined;
            if (arena?.multiplayer) {
                multiplayer?.leave();
                return;
            }
            cachedSave = loadGame();
            // The global preference slot already holds settings changed in
            // the simulator. Returning to the title must not rewrite a career.
            if (cachedSave) Object.assign(cachedSave.settings, titleSettings);
            showTitleScreen();
        }, mode === 'arena' || mode === 'observer' ? arena : null, false, audioManager, true, playtest?.prepare);
        await nextSession.ready;
        session = nextSession;
        playtest?.stage(nextSession);
        if (!arena && save.player.dockedAt) {
            if (!await nextSession.prepareDockedFlightRuntime({ showLoading: false, startup: true }))
                throw new Error('Flight preparation failed.');
            await ui.helixRoom?.warmOpening();
        }
        else if (nextSession.renderer)
            await nextSession.prepareFlightScene();
        // The concourse publishes its model when ready. Its network request
        // must not hold the start button or opening story behind the loading veil.
        if (mode === 'new' && tutorialCampaignSummary(save)?.active) ui.showStory();
        if(save.player.swarmRefund>0){
            const count=save.player.swarmRefund;
            ui.pushEvent(t('Swarm racks re-rated: {count} canisters refunded, {credits} cr',{count,credits:count*240}),'success', undefined, t('RACK REFUND'));
            delete save.player.swarmRefund;
            if(save.arenaRun?.checkpoint)delete save.arenaRun.checkpoint.swarmRefund;
            if(arena?.run)writeArenaRun(save);else saveGame(save);
        }
        return nextSession;
    })().catch((error) => {
        console.error('Session startup failed.', error);
        if (nextSession)
            nextSession.dispose({persist: false});
        else
            audioManager.dispose();
        session = undefined;
        gameSessionModulePromise = undefined;
        showTitleScreen();
        ui.showStartupError(true, /WebGL2? (is unavailable|context)/i.test(error?.message),error?.name==='GraphicsStalledError');
        return undefined;
    }).finally(() => {
        ui.setLoading(false);
        if (sessionStarting === starting)
            sessionStarting = undefined;
    });
    sessionStarting = starting;
    return starting;
};
const stopMultiplayerFlight = expected => {
    if (expected && session !== expected) return;
    if (session?.arena?.multiplayer) {
        session.dispose();
        session = undefined;
    }
    showTitleScreen();
};
const openMultiplayer = (fromInvite = false) => {
    multiplayerLoading ??= import('./game/multiplayer/multiplayer.js').then(({ Multiplayer }) => {
        multiplayer = new Multiplayer(ui, arena => beginSession('arena', arena), stopMultiplayerFlight);
        return multiplayer;
    }).catch(error => {
        multiplayerLoading = undefined;
        console.error('Multiplayer startup failed.', error);
        ui.showToast(t('Could not open Multiplayer.'), 'warning', 6000);
    });
    return multiplayerLoading.then(controller => controller?.open(fromInvite));
};
const withSession = (callback) => session
    ? callback(session)
    : sessionStarting?.then((ready) => ready ? callback(ready) : undefined);
// Standard plus the webkit-prefixed element (older Safari/Edge), so the
// switch's enter/exit decision matches what the browser actually reports.
const fullscreenElement = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
const enterFullscreen = async (silent = false) => {
    const {native, standalone, iosBrowser, canElementFullscreen} = ui.fullscreen.mode;
    if (native || standalone) return;
    if (iosBrowser) {
        if (!silent) ui.fullscreen.help();
        return;
    }
    if (!canElementFullscreen) return;
    try {
        if (!fullscreenElement()) {
            const root = document.documentElement;
            if (document.fullscreenEnabled !== false && root.requestFullscreen)
                await root.requestFullscreen({navigationUI: 'hide'});
            else await root.webkitRequestFullscreen();
        }
        await screen.orientation?.lock?.('landscape');
    } catch {
        if (!silent && !fullscreenElement())
            ui.showToast(t('Fullscreen or orientation lock was declined by the browser.'), 'info', undefined, t('DISPLAY DENIED'));
    }
};
let triedStartFullscreen = false;
const fullscreenOnStart = () => {
    if (triedStartFullscreen || !titleSettings.fullscreenOnStart) return;
    triedStartFullscreen = true;
    void enterFullscreen(true);
};
const toggleFullscreen = async () => {
    if (fullscreenElement()) {
        try {
            if (document.exitFullscreen) await document.exitFullscreen();
            else await document.webkitExitFullscreen();
        } catch { /* The browser may already have exited. */ }
    } else await enterFullscreen();
};
const assignSetting = (settings, key, value) => {
    if (key === 'music' || key === 'effects' || key === 'voices' || key === 'touchScale' || key === 'tiltSensitivity' || key === 'controllerDeadzone' || key === 'controllerSensitivity') {
        settings[key] = Number(value);
    }
    else if (key === 'controllerBindings') {
        settings.controllerBindings = normalizeControllerBindings(value);
    }
    else if (key === 'steering') {
        settings.steering = 'stick';
    }
    else if (key === 'aimAssist') settings.aimAssist = aimAssistMode(value);
    else if (key === 'tiltInvertPitch' || key === 'tiltInvertYaw' || key === 'flightAssist' || key === 'targetTracking' || key === 'vibration' || key === 'reducedDamageEffects' || key === 'easyMode' || key === 'fullscreenOnStart') {
        settings[key] = Boolean(value);
    }
    else if (key === 'quality' && (value === 'auto' || value === 'low' || value === 'high')) {
        settings.quality = value;
    }
    else if (key === 'powerMode' && ['auto','battery','performance'].includes(value)) {
        settings.powerMode = value;
    }
    else {
        return false;
    }
    return true;
};
const actions = {
    testControllerVibration: () => {
        if (session?.ui.isModalOpen) session.input.setGamepadBlocked(true);
        return (session?.haptics ?? titleHaptics).test();
    },
    cinematicSound: (...args) => session?.audio?.cinematicSound(...args),
    stationTransitData: id => session?.stationTransitData(id),
    flightPresentation: () => ({qualityMode:session?.save.settings.quality??'auto',qualityScale:session?.renderer?.lastQualityScale??1}),
    planetSurface: id => session?.renderer?.worldSurfaceMaterials?.get(LOCATIONS[id]?.surfaceHostId ?? id)?.map,
    startNew: tutorial => beginSession('new', undefined, tutorial !== false),
    resume: () => beginSession('resume'),
    startArenaRun: (resume=false,hard=false) => beginSession('arena',{run:true,resume,hard}),
    arenaRunAction: (...args) => session?.arenaRunAction(...args),
    startRunWave: () => session?.startRunWave(),
    wingOrder: (order, wing) => session?.wingOrderCommand(order, wing),
    startArena: (environment, scenario, difficulty, fit) => beginSession('arena', { environment, scenario, difficulty, fit }),
    multiplayer: () => openMultiplayer(),
    multiplayerBack: () => multiplayer?.back(),
    multiplayerMenu: () => multiplayer?.flightMenu('options'),
    openSignals: () => session?.arena?.multiplayer?.signals?.drift && multiplayer?.flightMenu('log'),
    coast: () => session?.input.touchEdges.add('coast'),
    startObserver: (environment = 'open') => beginSession('observer', { observer: true, editor: true, environment }),
    observerTogglePause: () => session?.toggleObserverPause(),
    observerCycleSpeed: () => session?.cycleObserverSpeed(),
    observerRestart: () => session?.restartObserver(),
    observerSetMap: (environment) => session?.observerSetMap(environment),
    observerSetTeam: (team) => session?.observerSetTeam(team),
    observerSetDifficulty: (difficulty) => session?.observerSetDifficulty(difficulty),
    observerSetAimError: (value) => session?.observerSetAimError(value),
    observerSelectShip: (shipType) => session?.observerSelectShip(shipType),
    observerSelectFit: (fit) => session?.observerSelectFit(fit),
    observerPreset: (preset) => session?.observerPreset(preset),
    observerZoomIn: () => session?.observerZoomIn(),
    observerZoomOut: () => session?.observerZoomOut(),
    observerCenterCamera: () => session?.observerCenterCamera(),
    observerStartBattle: () => session?.observerStartBattle(),
    observerFollow: id => session?.observerFollow(id),
    observerReturnToEditor: () => session?.observerReturnToEditor(),
    observerClearFormation: () => session?.observerClearFormation(),
    observerEditShip: (unitId) => session?.observerEditShip(unitId),
    observerUpdateShip: (unitId) => session?.observerUpdateShip(unitId),
    observerRemoveShip: (unitId) => session?.observerRemoveShip(unitId),
    fullscreenOnStart,
    checkpointCareer: () => session?.persistSave(),
    restartAfterImport: () => {
        // Unload and visibility handlers normally checkpoint the old session.
        // The confirmed file is now authoritative until the next boot.
        if (session) cancelAnimationFrame(session.frameId);
        session = undefined;
        location.reload();
    },
    requestFullscreen: () => void enterFullscreen(),
    toggleFullscreen: () => void toggleFullscreen(),
    launch: () => {
        return withSession((ready) => {
            // Audio resume is best-effort and can remain pending in browsers
            // that decline or defer the gesture. It must never hold up the
            // staged WebGL preparation or keep the player trapped at the dock.
            void ready.enableAudio();
            return ready.launch();
        });
    },
    setNav: (locationId) => session?.setNav(locationId),
    setDestination: (locationId) => session?.setDestination(locationId),
    openMap: destinationId => !(session?.arena?.multiplayer && multiplayer?.flightMenu()) && session?.openMap(destinationId),
    openShipMenu: () => !(session?.arena?.multiplayer && multiplayer?.flightMenu('hold')) && session?.openShipMenu(),
    weaponCycle: () => session?.arena?.multiplayer ? (session.arena.multiplayer.pendingActions.weaponCycle = true) : session?.cycleWeapon(),
    radarPulse: () => session?.input.touchEdges.add('radarPulse'),
    exposure: () => session?.exposureReadout(),
    toggleTransponder: () => session?.toggleTransponder(),
    toggleTurrets: () => session?.toggleTurrets(),
    toggleMiningDrones: () => session?.toggleMiningDrones(),
    abandonDrones: () => session?.abandonDrones(),
    stowDroneBay: bayId => session?.stowDroneBay(bayId),
    tradeDrone: (type, sell) => session?.tradeDrone(type, sell),
    setDroneBayMode: (bayId, mode, expected) => session?.setDroneBayMode(bayId, mode, expected),
    setDronePdcPolicy: (policy) => session?.setDronePdcPolicy(policy),
    droneServiceQuote: (options) => session?.droneServiceQuote(options),
    serviceDrones: (options) => session?.serviceDrones(options),
    miningDrones: () => session?.miningDroneHud(),
    cycleCapitalSubtarget: () => session?.cycleCapitalSubtarget(),
    setWeaponGroup: (mountId,group) => session?.setWeaponGroup(mountId,group),
    setGroupFireMode: (group,mode) => session?.setGroupFireMode(group,mode),
    selectFireGroup: group => session?.selectFireGroup(group),
    setLauncherFireMode: mode => session?.setLauncherFireMode(mode),
    launcherCycle: () => session?.arena?.multiplayer ? (session.arena.multiplayer.pendingActions.launcherCycle = true) : session?.cycleLauncher(),
    selectTarget: (kind, id) => session?.selectTarget(kind, id, 'map'),
    trade: (kind, commodityId, quantity) => session?.trade(kind, commodityId, quantity),
    jettison: (commodityId, quantity) => session?.jettisonCargo(commodityId, quantity),
    payOffMug: () => session?.payOffMug(),
    patrolReply: () => session?.patrolReply(),
    openPatrolInspection: () => session?.openPatrolInspection(),
    continuePatrolInspection: (id, next) => session?.continuePatrolInspection(id, next),
    choosePatrolInspection: (choice) => session?.choosePatrolInspection(choice),
    paySyndicateBerth: () => session?.paySyndicateBerth(),
    chooseRaceHull:id=>session?.chooseRaceHull(id),
    sellAllCargo: (den) => session?.sellAllCargo(den),
    acceptMission: (missionId,choice) => session?.acceptMission(missionId,choice),
    switchMiningOrder: (missionId) => session?.switchMiningOrder(missionId),
    discardMission: (missionId) => session?.discardMission(missionId),
    chooseExploration: choice=>session?.chooseExploration(choice),
    mailJournal: ()=>session?.mailJournal(),
    damageReport: () => session?.damageReport(),
    explorationJournalAction: action=>session?.explorationJournalAction(action),
    chooseDistress: choice=>session?.chooseDistress(choice),
    distressJournalAction: action=>session?.distressJournalAction(action),
    chooseTutorial: (choiceId) => session?.chooseTutorial(choiceId),
    playShiftSignal: () => session?.audio.play('shiftKnocks',1),
    recordingEnd: () => session?.audio.play('radar-jam',.45),
    refuseCopy: () => session?.refuseCopy(),
    finishTutorialBriefing: (id, completed) => session?.finishTutorialBriefing(id, completed),
    talkToNpc: (personId, topicId) => session?.talkToNpc(personId, topicId),
    manageCrew: (...args) => session?.manageCrew(...args),
    acknowledgeMissionSettlements: () => session?.acknowledgeMissionSettlements(),
    repair: () => session?.repair(),
    refill: () => session?.refill(),
    buyEquipment: (equipmentId) => session?.buyEquipment(equipmentId),
    orphanDrones:()=>Object.values(session?.npcDroneUnits??{}).filter(u=>u.orphaned&&u.hull>0&&u.expiresAt===undefined),
    inventoryCommand:(action,args)=>session?.inventoryCommand(action,args),
    applyOutfitting: (shipId, draft, options) => session?.applyOutfitting(shipId, draft, options),
    buyShip: (shipId, keepCurrent) => session?.buyShip(shipId, keepCurrent),
    switchShip: (shipId) => session?.switchShip(shipId),
    joinGuild: (guildId) => session?.joinGuild(guildId),
    setShipPaint: paint => session?.setShipPaint(paint),
    retrySave: () => {
        if (session) session.retrySave();
        else if (trackedSave && !trackedSave.arena) saveGame(trackedSave);
    },
    reloadPage: () => {
        if (saveFailed(trackedSave)) ui.confirmUnsaved(() => location.reload());
        else location.reload();
    },
    saveNow: () => session?.saveNow(),
    resumeFlight: () => session?.resumeFlight(),
    quitToTitle: () => session?.quitToTitle(),
    setSetting: (key, value) => {
        // Language changes always persist, reload, and work even before any
        // save exists: the title-screen flag and the options selector route
        // through here, and the reload guarantees every surface (static HUD
        // included) renders in the new language.
        if (key === 'language') {
            if (session && !session.saveBeforeLeaving()) return;
            const language = value === 'en' ? 'en' : 'de';
            setLanguage(language);
            titleSettings.language = language;
            saveSettingsPreferences(titleSettings);
            const save = session?.save ?? cachedSave ?? loadGame();
            if (save) {
                save.settings.language = language;
                if (!session) {
                    cachedSave = save;
                    saveGame(save);
                }
            }
            location.reload();
            return;
        }
        if (session) {
            session.setSetting(key, value);
            syncTitleSettings(session.save.settings);
            return;
        }
        // No session yet (including a true first run): update the global
        // preference record and mirror it into an existing career if present.
        if (!assignSetting(titleSettings, key, value))
            return;
        if (key === 'vibration' && !value) titleHaptics.stop();
        if (key === 'music') menuMusic.volume();
        saveSettingsPreferences(titleSettings);
        const save = cachedSave ?? loadGame();
        if (save) {
            assignSetting(save.settings, key, value);
            cachedSave = save;
            saveGame(save);
        }
    },

};
ui.mugStandoff = () => session?.standoffBriefing();
ui.setActions(actions);
ui.controller = new ControllerUI(ui, () => session, () => session?.save.settings ?? titleSave().settings);
showTitleScreen();
if (/^#(?:room|invite)=/.test(location.hash)) void openMultiplayer(true);
window.addEventListener('pagehide', () => {
    multiplayer?.rememberFlight();
    multiplayer?.closeLink();
    if (session)
        session.persistSave();
});
const pauseFlightOnFocusLoss = () => {
    session?.pauseInterruptedFlight();
};
// Interface feedback: every menu control answers a press, tabs and sliders
// tick, and a mouse gliding over controls brushes them. Flight controls stay
// silent — in the cockpit the ship itself is the feedback.
const MENU_CONTROLS = 'button, [role="tab"], [data-ui-command], select, summary, input[type="checkbox"], input[type="range"], a[href]';
const menuControl = (event) => {
    if (!session?.audio?.enabled || (!session.save.player.dockedAt && !ui.isModalOpen))
        return null;
    const control = event.target?.closest?.(MENU_CONTROLS);
    return control && !control.disabled && control.getAttribute('aria-disabled') !== 'true' ? control : null;
};
let hoveredControl = null;
document.addEventListener('click', (event) => {
    const control = menuControl(event);
    if (control) session.audio.play(control.matches('[role="tab"]') ? 'uiTab' : 'ui', 0.8);
}, true);
document.addEventListener('pointerover', (event) => {
    const control = event.pointerType === 'mouse' ? menuControl(event) : null;
    if (control && control !== hoveredControl) session.audio.play('uiHover', 0.8);
    hoveredControl = control;
}, true);
document.addEventListener('input', (event) => {
    if (event.target?.matches?.('input[type="range"]') && menuControl(event)) session.audio.play('uiHover', 1);
}, true);
window.addEventListener('blur', pauseFlightOnFocusLoss);
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && session) {
        // GameSession handles the pause and input reset on visibilitychange.
        if (!session.deathTimer && !session.departureHandoff) session.persistSave();
    }
    session?.setPageVisible(document.visibilityState !== 'hidden');
});
const isProductionBuild = import.meta.env?.PROD ?? location.protocol !== 'file:';
// The startup matrix performs several deliberate full navigations in one
// fresh profile. Do not let a background first-install cache race those page
// loads; ordinary development and production URLs still register normally.
if ('serviceWorker' in navigator && !window.VoidrunnerNative && isProductionBuild && !startupProbe && !document.documentElement.dataset.testBuild) {
    let releaseFirstClaim;
    const registerWorker = () => { void registerGameWorker().catch(() => releaseFirstClaim?.()); };
    // A worker replacing an earlier one means a new release finished
    // installing. Offer a restart on the title instead of reloading.
    let controlled = !!navigator.serviceWorker.controller;
    if (!controlled)
        firstWorkerClaim = new Promise(resolve => { releaseFirstClaim = resolve; });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (controlled && !ui.fullscreen?.checkingUpdate) ui.fullscreen?.updateReady();
        const worker = navigator.serviceWorker.controller;
        if (!controlled && worker) {
            releaseFirstClaim?.();
            firstWorkerClaim = undefined;
            // A fast click can start flight while the first worker is still
            // installing. Those requests bypass its fetch handler. Hand off
            // only completed reads from that short window, without blocking play.
            const claimed = performance.now();
            Promise.resolve(sessionStarting).then(() => {
                if (worker !== navigator.serviceWorker.controller) return;
                const urls = performance.getEntriesByType('resource')
                    .filter(entry => entry.startTime <= claimed && entry.name.startsWith(location.origin + '/'))
                    .map(entry => entry.name);
                worker.postMessage({type:'retain-startup', urls});
            }).catch(() => {});
        }
        controlled = !!worker;
    });
    // Module evaluation can resume after the load event when booting a language pack.
    if (document.readyState === 'complete') registerWorker();
    else window.addEventListener('load', registerWorker, {once:true});
}
window.__VOID_PRIVATEER__ = {
    showUpdateReady: () => ui.fullscreen?.updateReady(),
    ...(startupProbe ? {
        startArenaPreview: () => beginSession('arena',{run:true,preview:true,seed:718}),
    } : {}),
    ...(devPreviewParams.get('multiplayer-test') === '1' ? {
        stageMultiplayerDuel: () => multiplayer?.stageTestDuel() ?? false,
    } : {}),
    newGame: () => beginSession('new'),
    resume: () => beginSession('resume'),
    startArenaRun: (resume=false,hard=false) => beginSession('arena',{run:true,resume,hard}),
    arenaRunAction: (...args) => session?.arenaRunAction(...args),
    startRunWave: () => session?.startRunWave(),
    wingOrder: (order, wing) => session?.wingOrderCommand(order, wing),
    startArena: (environment, scenario, difficulty, fit) => beginSession('arena', { environment, scenario, difficulty, fit }),
    startObserver: (environment = 'open') => beginSession('observer', { observer: true, editor: true, environment }),
    observerTogglePause: () => session?.toggleObserverPause(),
    observerCycleSpeed: () => session?.cycleObserverSpeed(),
    observerRestart: () => session?.restartObserver(),
    observerSetMap: (environment) => session?.observerSetMap(environment),
    observerSetTeam: (team) => session?.observerSetTeam(team),
    observerSetDifficulty: (difficulty) => session?.observerSetDifficulty(difficulty),
    observerSetAimError: (value) => session?.observerSetAimError(value),
    observerSelectShip: (shipType) => session?.observerSelectShip(shipType),
    observerSelectFit: (fit) => session?.observerSelectFit(fit),
    observerPreset: (preset) => session?.observerPreset(preset),
    observerZoomIn: () => session?.observerZoomIn(),
    observerZoomOut: () => session?.observerZoomOut(),
    observerCenterCamera: () => session?.observerCenterCamera(),
    observerStartBattle: () => session?.observerStartBattle(),
    observerClearFormation: () => session?.observerClearFormation(),
    observerRemoveShip: (unitId) => session?.observerRemoveShip(unitId),
    getState: () => session?.save ?? cachedSave,
    spawnFrigate: variant => ['caravan','rookery','skidbladnir'].includes(variant) ? session?.spawnTrafficCapital(variant,undefined,true)?.id : undefined,
    spawnCorvette: variant => session?.spawnCorvette(variant)?.id,
    // Playtest: place a device without its equipment, energy or ammunition.
    // tacticalDevice('decoy', 1..3) or tacticalDevice('charge', {damageFlat, splashRadius, life}).
    tacticalDevice: async (kind, setup) => {
        const { deployDecoy, dropProximityCharge } = await import('./game/tacticalDevices.js');
        return kind === 'decoy' ? deployDecoy(session, setup)
            : dropProximityCharge(session, { id: 'prox', damageFlat: 160, splashRadius: 70, life: 25, ...setup });
    },
    getRuntime: () => session,
    pinFlightPerformance: async (settings) => {
        const { pinFlightPerformance } = await import('./game/flightPerformancePin.js');
        return pinFlightPerformance(session, settings);
    },
    startPerformanceCapture: async (options = {}) => {
        const { startFlightCapture } = await import('./game/flightDiagnostics.js');
        return startFlightCapture(session, options);
    },
    miningDrones: () => session?.miningDroneHud(),
    toggleMiningDrones: () => session?.toggleMiningDrones(),
    abandonDrones: () => session?.abandonDrones(),
    debugShips: () => session?.ships,
    pickTarget: (x, y) => session?.renderer?.pickTarget(x, y),
    projectToScreen: (position) => session?.renderer?.projectToScreen(position),
    launch: () => withSession((ready) => ready.launch()),
    restartArena: () => session?.arena && session.restartArena(),
    jumpToSystem: (systemId) => session?.debugJumpToSystem(systemId),
    startDistress: (variant, setup = 0, options = {}) => session?.debugStartDistress(variant, setup, options),
    distressState: () => session?.save?.world?.distress ?? null,
    saveNow: () => session?.saveNow(),
    // Mock story-mission line: pins the comms bar in amber, mutes all chatter
    // until dismissed (tap the CONTINUE bar) or the duration elapses.
    playStoryLine: (name, text) => session?.playStoryLine(name, text),
    tutorialEvent: (type, payload = {}) => session?.handleTutorialEvent(type, payload),
    // Playtest shortcut: skips the 20-minute wait before Mara's chapter 1 call.
    // The call still needs undocked, quiet flight in Helios Verge.
    storyCall: () => {
        const c = session?.save?.story?.ch1;
        if (c && !c.step) c.elapsed = 20 * 60;
        return c?.step ?? null;
    },
};

// Small, stable browser-game hooks for the shared Playwright development
// loop. Keep this deliberately narrower than getRuntime(): it describes only
// the live, player-relevant scene and never serializes the renderer's circular
// object graph.
window.render_game_to_text = () => {
    const runtime = session;
    if (multiplayer?.screen) {
        const player = runtime?.arena?.multiplayer ? runtime.save.player : null;
        return JSON.stringify({
            mode: 'multiplayer', screen: multiplayer.screen, phase: multiplayer.state?.phase,
            coordinates: 'world [x,y,z]; +y is up; ship forward is local -z',
            remainingSeconds: multiplayer.remainingSeconds,
            settings: multiplayer.state?.settings, pilot: multiplayer.localPilot(),
            player: player && {
                shipId: player.shipId, position: player.position, velocity: player.velocity,
                hull: player.hull, shield: player.shield, energy: player.energy,
                missiles: player.missiles, targetId: player.currentTargetId,
            },
            contacts: runtime?.ships.map(({ id, name, shipId, position, hull, shield, hostile }) =>
                ({ id, name, shipId, position, hull, shield, hostile })),
            standings: multiplayer.state?.standings,
        });
    }
    const save = runtime?.save ?? cachedSave;
    if (!save)
        return JSON.stringify({ mode: 'title', coordinates: 'world [x,y,z]; +y is up; ship forward is local -z' });
    const race = runtime?.activeRace;
    const physicalSignatureRange = runtime?.playerPhysicalSignatureRange?.();
    const strength = playerStrengthBreakdown(save.player);
    return JSON.stringify({
        mode: runtime?.arena?.observer ? 'observer' : save.player.dockedAt ? 'docked' : race?.state ? `race-${race.state}` : 'flight',
        testMode: runtime?.arena?.testMode ?? null,
        observer: runtime?.arena?.observer ? {
            environment: runtime.observerMap ?? runtime.arena.environment ?? 'open',
            editor: Boolean(runtime.observerEditor),
            started: Boolean(runtime.observerStarted),
            difficulty: runtime.observerDifficulty ?? runtime.arena.difficulty ?? 'veteran',
            aimError: runtime.observerAimError ?? 1.5,
            timeLimit: null,
            elapsed: Math.max(0, (save.world.time ?? 0) - (runtime.observerStartTime ?? 0)),
            paused: Boolean(runtime.observerPaused),
            speed: runtime.observerSpeed ?? 1,
            result: runtime.observerResult ?? null,
            alive: runtime.ships.reduce((teams, ship) => {
                const team = ship.observerTeam ?? 'unknown';
                teams[team] = (teams[team] ?? 0) + (ship.hull > 0 ? 1 : 0);
                return teams;
            }, {}),
        } : null,
        coordinates: 'world [x,y,z]; +y is up; ship forward is local -z',
        player: {
            credits: save.player.credits,
            combatValue: strength.total,
            combatValueBreakdown: {
                ship: strength.shipValue,
                equipment: strength.equipmentValue,
                cash: strength.cashValue,
                cargo: strength.cargoValue,
            },
            systemId: save.player.systemId,
            position: save.player.position.map((value) => Math.round(value * 10) / 10),
            velocity: save.player.velocity.map((value) => Math.round(value * 10) / 10),
            throttle: Math.round(save.player.throttle * 100),
            flightAssist: Boolean(save.settings.flightAssist),
            easyMode: Boolean(save.settings.easyMode),
            missiles: save.player.missiles,
            maxMissiles: runtime?.playerStats?.().missileCapacity ?? null,
            activeLauncherMountId: save.player.activeLauncherMountId ?? null,
            launcherMagazines: Object.entries(save.player.launcherMagazines ?? {}).map(([mountId, magazine]) => ({
                mountId,
                launcherId: magazine.launcherId,
                ordnanceId: magazine.ordnanceId,
                rounds: magazine.rounds,
                selected: mountId === save.player.activeLauncherMountId,
            })),
            dockedAt: save.player.dockedAt ?? null,
            targetId: save.player.currentTargetId ?? null,
            navTargetId: save.player.navTargetId,
        },
        galaxy: {
            plannedSystemId: save.world.plannedSystemId ?? null,
            plannedDestinationId: save.world.plannedDestinationId ?? null,
            pendingJump: save.world.pendingJump ?? null,
        },
        tutorial: tutorialCampaignSummary(save) ?? null,
        drones: runtime?.miningDroneHud?.() ?? null,
        stealth: runtime ? {
            identityBroadcasting: runtime.playerIdentityBroadcasting(),
            physicalSignatureRange: Math.round(physicalSignatureRange),
            exposureRange: Math.round(runtime.playerExposureRange()),
            signatureBand: physicalSignatureRange < 280 ? 'low'
                : physicalSignatureRange < 620 ? 'medium' : 'high',
            status: runtime.stealthHudStatus?.().label ?? null,
            maxObserverAwareness: Math.round((runtime.ships.reduce((best, ship) => Math.max(best, ship.playerAwareness ?? 0), 0)) * 100) / 100,
            inspection: runtime.playerInspectionPatrol?.()?.inspection ? {
                patrolId: runtime.playerInspectionPatrol().id,
                phase: runtime.playerInspectionPatrol().inspection.phase,
                scanProgress: Math.round((runtime.playerInspectionPatrol().inspection.scanProgress ?? 0) * 100) / 100,
            } : null,
        } : null,
        market: save.player.dockedAt ? {
            locationId: save.player.dockedAt,
            terminal: runtime?.ui?.dockTerminal ?? null,
            point: runtime?.ui?.marketPoint || null,
            selectedCommodityId: runtime?.ui?.marketCommodityId ?? null,
            quantity: runtime?.ui?.marketQuantity ?? 1,
            credits: save.player.credits,
            loadedCargo: Object.entries(save.player.cargo ?? {})
                .filter(([, quantity]) => Number(quantity) > 0)
                .map(([commodityId, quantity]) => ({ commodityId, quantity: Math.floor(Number(quantity)) })),
            sealedCargoUnits: (save.player.sealedCargo ?? []).reduce((sum, entry) => sum + Math.max(0, Number(entry?.units) || 0), 0),
        } : null,
        bar: save.player.dockedAt ? {
            panel: runtime?.ui?.barPanel ?? null,
            personId: runtime?.ui?.barPersonId ?? null,
            dialogueTopic: runtime?.ui?.dialogueTopic ?? null,
            missionTab: runtime?.ui?.missionBoardTab ?? null,
            selectedMissionId: runtime?.ui?.missionSelectedId ?? null,
            discardConfirmationId: runtime?.ui?.missionDiscardId ?? null,
            mobileDetail: Boolean(runtime?.ui?.missionMobileDetail),
            localGuildIds: LOCATIONS[save.player.dockedAt]?.guilds ?? [],
            npcMemory: runtime?.ui?.barPersonId ? save.world.npcMemory?.[runtime.ui.barPersonId] ?? null : null,
            pendingSettlements: save.world.missionSettlements?.length ?? 0,
            availableMissionIds: runtime?.ui?.missionBoardSource?.('available').map((mission) => mission.id) ?? [],
            activeMissionIds: runtime?.ui?.missionBoardSource?.('active').map((mission) => mission.id) ?? [],
            localContractProgress: save.world.localContractProgress ?? {},
        } : null,
        shipyard: save.player.dockedAt && runtime?.ui?.marketPoint === 'shipyard' ? {
            selectedShipId: runtime.ui.shipDetailId ?? null,
            currentShipId: save.player.shipId,
            shipsForSale: (LOCATIONS[save.player.dockedAt]?.shipsForSale ?? []).map((shipId) => ({
                shipId,
                name: SHIPS[shipId]?.name ?? shipId,
                selected: shipId === runtime.ui.shipDetailId,
            })),
        } : null,
        race: race ? {
            courseId: race.course.id,
            state: race.state,
            gate: save.player.raceGateIndex ?? 0,
            gateCount: race.course.gates.length,
            rank: race.playerRank,
            draft: Math.round((race.slipstream?.strength ?? 0) * 100) / 100,
            shortcutId: race.shortcut?.id ?? null,
            visibleCourseGates: runtime.renderer?.raceGateMeshes?.filter((mesh) => mesh.visible).length ?? 0,
            visibleShortcutGates: runtime.renderer?.raceShortcutMeshes?.filter((mesh) => mesh.visible).length ?? 0,
            racers: race.racers.map((racer) => ({
                id: racer.id,
                variant: racer.variant,
                gate: racer.raceGateIndex,
                finished: Boolean(racer.raceFinished),
                position: racer.position.map((value) => Math.round(value * 10) / 10),
            })),
        } : null,
    });
};

// Deterministic stepping for browser QA. Normal play continues to use the
// fixed-step rAF accumulator; this hook simply advances that same simulation
// in exact 60 Hz slices and renders the resulting state once.
window.advanceTime = (milliseconds) => {
    if (!session || session.save.player.dockedAt)
        return;
    if (session.arena?.multiplayer) {
        if (devPreviewParams.get('multiplayer-test') === '1' && multiplayer.live)
            multiplayer.authority?.send({type:'test-advance', seconds:Number(milliseconds) / 1000});
        return;
    }
    const steps = Math.max(1, Math.min(600, Math.round(Number(milliseconds) / (1000 / 60))));
    const actions = { throttleDelta: 0, pitch: 0, yaw: 0, roll: 0 };
    session.simAccumulator = 0;
    for (let index = 0; index < steps; index += 1)
        session.updateSimulation(1 / 60, actions);
    session.simAccumulator = 0;
    session.syncRender(0, performance.now());
};

// Query-gated development boot used by the shared browser-game smoke client.
// It never alters a normal load and avoids timing a click against the title
// screen while the first 3D session is still being constructed.
if (TURRET_TEST_MODE) {
    document.title = 'Voidrunner — Turret Test';
    beginSession('arena', {environment:'open',scenario:'1v1',difficulty:'rookie'}).then(runtime => {
        if(!runtime)return;
        const type=new URLSearchParams(location.search).get('turret')==='laser'?'tracking-turret':'pdc';
        const player=runtime.save.player;
        player.outfitting.loadouts[player.shipId].turrets[0]=type;
        player.throttle=0;
        const enemy=runtime.ships.find(ship=>ship.hostile);
        if(enemy)runtime.selectTarget('ship',enemy.id);
        runtime.ui.showToast('TURRET TEST · Selected hostiles trigger supporting fire. Reload to restart.', 'info', 7000, t('TURRET TEST'));
        window.__TURRET_TEST_READY__=true;
    });
}
else if (DRONE_TEST_MODE) {
    document.title = 'Voidrunner — Drone Mining Test';
    beginSession('new').then(async (runtime) => {
        if (!runtime) return;
        const { asteroidCollisionRadius } = await import('./game/worldData.js');
        await runtime.launch();
        const node = runtime.asteroids.find(node => node.remaining >= 4 && !node.moving && !node.tunnelPart);
        if (!node) return;
        const player = runtime.save.player;
        player.position = [node.position[0], node.position[1], node.position[2] + asteroidCollisionRadius(node) + 55];
        player.rotation = [0, 0, 0, 1];
        player.velocity = [0, 0, 0]; player.angularVelocity = [0, 0, 0]; player.throttle = 0;
        player.cargo = {}; player.credits = 500000;
        player.navTargetId = 'shardbelt';
        runtime.updateActiveInstance();
        node.scanned = true;
        runtime.selectTarget('asteroid', node.id);
        runtime.ui.showToast(t('MINING TEST · Tap MINE or press M. Hyperdrive recalls your drones. Reload to reset.'), 'info', 7000, t('MINING TEST'));
        runtime.persistSave();
        window.__DRONE_TEST_READY__ = true;
    });
}
else if (devPreviewParams.get('test') === 'combat') {
    const { combatPlaytest } = await import('./game/combatPlaytest.js');
    const playtest = combatPlaytest(devPreviewParams);
    if (playtest) {
        const runtime = await beginSession('combat', undefined, false, playtest);
        if (runtime) window.__COMBAT_TEST_READY__ = true;
    }
}
else if (devPreviewParams.get('test') === 'regulars') {
    const {regularsPlaytest} = await import('./game/regularsPlaytest.js');
    const playtest = regularsPlaytest(devPreviewParams);
    if (playtest && await beginSession('regulars', undefined, false, playtest)) window.__REGULARS_TEST_READY__ = true;
}
else if (devPreviewParams.get('test') === 'chapter1') {
    const {chapterPlaytest} = await import('./game/chapterPlaytest.js');
    const playtest = chapterPlaytest(devPreviewParams, cachedSave);
    if (playtest) {
        const runtime = await beginSession('chapter1', undefined, false, playtest);
        if (runtime) {
            await playtest.start(runtime);
            window.__CHAPTER1_TEST_READY__ = true;
        }
    }
}
else if (debrisCollisionTest) {
    document.title = 'Voidrunner — Debris Collision Test';
    beginSession('arena', {
        environment: 'debris-field',
        scenario: 'free-flight',
        difficulty: 'rookie',
        testMode: 'debris-collision',
    });
}
else if (LANDING_PREVIEW_ID) {
    document.title = `Voidrunner — ${LOCATIONS[LANDING_PREVIEW_ID].name} Landing Preview`;
    beginSession('new').then((runtime) => {
        if (!runtime)
            return;
        window.__STATION_LANDING_PREVIEW_READY__ = true;
    });
}
else if (devPreviewParams.get('mode') === 'observer')
    beginSession('observer', { observer: true, editor: true, environment: 'open' });
else if (devAutoStart)
    beginSession('new');
