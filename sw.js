// The title and first room are deliberately small to install. Other art, models,
// and any future code-split modules enter this cache when the app requests
// them, instead of blocking the first service-worker install on every asset
// in the game.
const CACHE = 'voidrunner-v852-rooms';

// Static title imports and the first room for an offline return. Flight code
// and optional models enter the release cache when a session requests them.
const CORE_ASSETS = [
  './',
  './index.html',
  './favicon.svg',
  './manifest.webmanifest',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/voidrunner-192.png',
  './assets/icons/voidrunner-512.png',
  './assets/icons/voidrunner-maskable-512.png',
  './src/game/displayMode.js',
  './src/game/gameUpdates.js',
  './src/game/fullscreenUi.js',
  './src/game/careerFile.js',
  './src/game/storageKeys.js',
  './src/game/saveStatus.js',
  './src/game/combatFeedback.js',
  './src/game/renderWork.js',
  './src/game/multiplayer/nativeLink.js',
  './src/style.css',
  './src/station-ui.css',
  './src/drift-shop.css',
  './src/main.js',
  './src/game/multiplayer/matchHostWorker.js',
  './src/game/modelDelivery.js',
  './src/game/gamepad.js',
  './src/game/controllerBindings.js',
  './src/game/haptics.js',
  './src/game/controllerUi.js',
  './src/game/retroDisplay.js',
  './src/game/genericStationPorts.js',
  './src/game/interfaceTerms.js',
  './src/game/transitAudio.js',
  './assets/fonts/void-vga.ttf',
  './assets/fonts/void-vga-text.ttf',
  './assets/fonts/barlow-semi-condensed-400.woff2',
  './assets/fonts/barlow-semi-condensed-500.woff2',
  './assets/fonts/barlow-semi-condensed-600.woff2',
  './assets/fonts/barlow-semi-condensed-700.woff2',
  './vendor/three.module.min.js',
  './vendor/three.core.min.js',
  './src/game/adventureDialogues.js',
  './src/game/graveyardLayout.js',
  './src/game/graveyardRacing.js',
  './src/game/raceDynamics.js',
  './src/game/raceHulls.js',
  './src/game/racePilot.js',
  './src/game/flightDynamics.js',
  './src/game/enemyLoadouts.js',
  './src/game/weaponDamage.js',
  './src/game/cockpitDamage.js',
  './src/game/cockpitArtwork.js',
  './src/game/cockpitDamageView.js',
  './src/game/cockpitDamageMarks.js',
  './src/game/cockpitDefinitions.js',
  './src/game/cockpits/vanguard.js',
  './src/game/cockpits/lancer.js',
  './src/game/cockpits/atlas.js',
  './src/game/cockpits/blade.js',
  './src/game/cockpits/astra.js',
  './src/game/cockpits/scrapper.js',
  './src/game/cockpits/speedster.js',
  './src/game/cockpits/demon.js',
  './src/game/cockpits/mule.js',
  './src/game/cockpits/prospector.js',
  './src/game/cockpits/legionary.js',
  './src/game/cockpits/andromeda.js',
  './src/game/cockpits/torsas.js',
  './src/game/fleetPaintCatalog.js',
  './src/game/fleetEquipmentData.js',
  './src/game/paintDesign.js',
  './src/game/shipPaintMaskCatalog.js',
  './src/game/soundBank.js',
  './src/game/soundBankManifest.js',
  './src/game/musicInstruments.js',
  './src/game/soundEvents.js',
  './src/game/audioEngine.js',
  './src/game/audioAmbience.js',
  './src/game/roomAudio.js',
  './src/game/audioMusic.js',
  './src/game/musicKit.js',
  './src/game/musicScore.js',
  './src/game/musicBeacons.js',
  './src/game/musicBackroads.js',
  './src/game/titleMusic.js',
  './src/game/scoreScenes.js',
  './src/game/musicSpace.js',
  './src/game/musicFlight.js',
  './src/game/musicRecorded.js',
  './src/game/musicDocked.js',
  './src/game/frigateMounts.js',
  './src/game/capitalHulls.js',
  './src/game/capitalMarkerCount.js',
  './src/game/corvetteMounts.js',
  './src/game/skidbladnirMounts.js',
  './src/game/cruiserModelData.js',
  './src/game/audio.js',
  './src/game/arenaRun.js',
  './src/game/wingOrders.js',
  './src/game/shipVoices.js',
  './src/game/shipPool.js',
  './src/game/turretLayouts.js',
  './src/game/pdcFireControl.js',
  './src/game/combatResources.js',
  './src/game/data.js',
  './src/game/factions.js',
  './src/game/careerDanger.js',
  './src/game/frontier.js',
  './src/game/combatFitScore.js',
  './src/game/combatFitFeatures.js',
  './src/game/combatFitCoefficients.js',
  './src/game/leagueContent.js',
  './src/game/combatTravel.js',
  './src/game/droneData.js',
  './src/game/droneMining.js',
  './src/game/droneService.js',
  './src/game/economy.js',
  './src/game/marketEvents.js',
  './src/game/galaxy.js',
  './src/game/galaxyContent.js',
  './src/game/heliosMarch.js',
  './src/game/heliosMarchModel.js',
  './src/game/sectorModel.js',
  './src/game/sectorLayouts.js',
  './src/game/sectorLocations.js',
  './src/game/meridianCore.js',
  './src/game/locations/minefieldSalvage.js',
  './src/game/acheronReach.js',
  './src/game/paleSurvey.js',
  './src/game/redwakeExpanse.js',
  './src/game/i18n-de.js',
  './src/game/equipmentNaming.js',
  './src/game/i18n.js',
  './src/game/localContracts.js',
  './src/game/sideStories.js',
  './src/game/missionWorldData.js',
  './src/game/asteroidFieldLayout.js',
  './src/game/asteroidRoutes.js',
  './src/game/combatTargeting.js',
  './src/game/missions.js',
  './src/game/warrantPlan.js',
  './src/game/locationTargets.js',
  './src/game/passageDiscovery.js',
  './src/game/missionOfferRefresh.js',
  './src/game/outfitting.js',
  './src/game/equipmentCatalog.js',
  './src/game/equipmentInventory.js',
  './src/game/equipmentUi.js',
  './src/game/arenaRunView.js',
  './src/game/startupWork.js',
  './src/game/hullCardView.js',
  './src/game/arenaSites.js',
  './src/game/itemIcons.js',
  './src/game/itemSprites.js',
  './src/game/equipmentStatPresentation.js',
  './src/game/careerLoot.js',
  './src/game/explorationData.js',
  './src/game/distressData.js',
  './src/game/fleet.js',
  './src/game/routeRadio.js',
  './src/game/lootVisuals.js',
  './src/game/lootSeparation.js',
  './src/game/pilots.js',
  './src/game/quests.js',
  './src/game/random.js',
  './src/game/racing.js',
  './src/game/save.js',
  './src/game/sensors.js',
  './src/game/worldDeeds.js',
  './src/game/pilotLog.js',
  './src/game/pilotLogView.js',
  './src/game/frontierReports.js',
  './src/game/careerMetrics.js',
  './src/game/careerCrew.js',
  './src/game/shipInstances.js',
  './src/game/playerStrength.js',
  './src/game/shipProfiles.js',
  './src/game/hullTables.js',
  './src/game/shipTopDownProfile.js',
  './src/game/shipStats.js',
  './src/game/shipTrade.js',
  './src/game/storyCampaign.js',
  './src/game/tutorialCampaign.js',
  './src/game/tutorialText.js',
  './src/game/ui.js',
  './src/game/uiIcons.js',
  './src/game/canvasSizeCache.js',
  './src/game/weapons.js',
  './art/sky/pale-rings.webp',
  './art/sky/wild-wild-space.webp',
  './art/locations/simplified/helix-hd-v1.webp',
  './art/locations/simplified/bar-helix-hd-v1.webp',
  './art/locations/simplified/market-helix-hd-v1.webp',
  './art/portraits/simplified/mara-vek-hd-v2.webp',
  './art/portraits/simplified/rin-vek-hd-v1.webp',
  './assets/models/ships/wayfarer.glb',
  './vendor/meshoptimizer-0.24.0/meshopt_decoder.module.js',
];

// Preserve canonical cache keys for offline reads. On an upgrade, fetch the
// new code under release-specific URLs so a stale CDN entry cannot refill it.
const releaseURL = path => {
  const url = new URL(path, self.location.href);
  url.searchParams.set('release', CACHE);
  return url.href;
};
const cacheCoreAssets = async () => {
  const previous = self.registration?.active;
  const requested = new URL(self.location.href).searchParams.get('release');
  // A later automatic update may reuse the installed script URL.
  const manual = requested && previous?.scriptURL !== self.location.href;
  if (manual && requested !== CACHE) throw new Error('Deployment changed during update');
  const upgrading = previous || manual;
  const fresh = upgrading && !(await caches.keys()).includes(CACHE);
  const cache = await caches.open(CACHE);
  // Leave connections available for title controls and the pilot's next action.
  for (let i = 0; i < CORE_ASSETS.length; i += 4) {
    const batch = await Promise.allSettled(CORE_ASSETS.slice(i, i + 4).map(async asset => {
      const code = /\.(?:js|css)$/.test(asset);
      const url = upgrading && code ? releaseURL(asset) : asset;
      const response = await fetch(url, {cache: 'no-cache', priority: 'low'});
      if (!response.ok || ((code || isArtAsset({url: new URL(asset, self.location.href).href})) && isHtmlResponse(response)))
        throw new Error('Missing offline asset: ' + asset);
      await cache.put(asset, response);
    }));
    const failed = batch.find(result => result.status === 'rejected');
    if (failed && upgrading) {
      // Wait for all writes before removing an incomplete new cache. Leave
      // any previously installed copy alone even if this was a retry.
      if (fresh) await caches.delete(CACHE);
      throw failed.reason;
    }
  }
};

self.addEventListener('install', (event) => {
  event.waitUntil(cacheCoreAssets().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith('voidrunner-') && key !== CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Optional art and model URLs are cached on demand. Keep a cached response
// authoritative for this release: the cache name changes on deploy, and a
// background revalidation here would duplicate the GLB/image warmup requests
// issued by the title shell.
const IMMUTABLE_ART = /\.(?:png|jpe?g|webp|gif|svg|avif|ico|woff2?|ttf|otf|mp3|ogg|wasm|ktx2|bin\.gz|glb(?:\.gz)?)$/i;
const isSameOrigin = (request) => new URL(request.url).origin === self.location.origin;
const isArtAsset = (request) => IMMUTABLE_ART.test(new URL(request.url).pathname);
// Some static hosts return their HTML entry page with status 200 for missing
// assets. Such a response cannot be decoded as art and must not become an
// authoritative cache hit for the rest of the release.
const isHtmlResponse = (response) => /\b(?:text\/html|application\/xhtml\+xml)\b/i.test(response.headers.get('content-type') ?? '');

// Under quota pressure discard the oldest optional art first. Keep opening
// assets, code, visited cockpits and ship textures available for offline resume.
const corePaths = new Set(CORE_ASSETS.map(path => new URL(path, self.location.href).pathname));
let lastStorageCheck = 0;
async function trimOptionalArt(cache) {
  const now = Date.now();
  if (now - lastStorageCheck < 60000 || !self.navigator?.storage?.estimate) return;
  lastStorageCheck = now;
  const {usage, quota} = await self.navigator.storage.estimate();
  if (!quota || usage < quota * 0.85) return;
  const optional = (await cache.keys()).filter(request => {
    const path = new URL(request.url).pathname;
    return !corePaths.has(path) && /\/(?:models\/wrecks|art\/(?:locations|portraits))\//.test(path);
  });
  for (const old of optional.slice(0, Math.ceil(optional.length / 3))) await cache.delete(old);
}

const largeHulls = new Set(['lancer','torsas'].map(id =>
  new URL('./assets/models/ships/' + id + '.glb.gz', self.location.href).href));
// A server can ignore Range and send a complete asset with Vary: Range.
// Share that full response with ordinary and ranged requests during offline play.
const assetCacheKey = request => largeHulls.has(request.url) || request.headers?.get('range') ? request.url : request;

// Return the response immediately while exposing the cache-write promise
// separately. Fetch handlers register that promise with waitUntil(), so the
// worker cannot be terminated between serving a response and persisting it.
const cacheResponse = (request, response) => {
  if (!response || !response.ok || response.status === 206 || (isArtAsset(request) && isHtmlResponse(response)))
    return { response, persistence: Promise.resolve() };
  try {
    const copy = response.clone();
    const persistence = caches.open(CACHE)
      .then(async cache => {
        if (isArtAsset(request)) await trimOptionalArt(cache).catch(() => {});
        await cache.put(assetCacheKey(request), copy);
      })
      .catch(() => undefined);
    return { response, persistence };
  }
  catch {
    // Storage quota, private-mode, and clone failures must not break the
    // network response.
    return { response, persistence: Promise.resolve() };
  }
};

// One network request produces both promises. Callers use `response` for the
// fetch result and register `persistence` with the active FetchEvent.
let foregroundTransfers = 0;
let wreckTransfer;
const fetchAndCache = (request) => {
  foregroundTransfers++;
  wreckTransfer?.abort();
  let persistence = Promise.resolve();
  const code = /\/(?:src|vendor)\/.*\.(?:js|css)$/.test(new URL(request.url).pathname);
  const response = fetch(code ? releaseURL(request.url) : request, { cache: 'no-cache' })
    .then((networkResponse) => {
      const cached = cacheResponse(request, networkResponse);
      persistence = cached.persistence;
      return cached.response;
    })
    .catch(() => undefined);
  const lifetime = response.then(() => persistence, () => persistence).finally(() => { foregroundTransfers--; });
  return { response, lifetime };
};

const offlineFallback = async (request) => {
  try {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached)
      return cached;
    // The game is not an SPA with arbitrary URL routes. Serving index.html
    // at /output/... made report links open an old game with relative asset
    // URLs under /output/... instead of the actual report.
    const scope = new URL('./', self.location.href);
    const path = new URL(request.url).pathname;
    const gameEntry = [scope.pathname, `${scope.pathname}index.html`, `${scope.pathname}game.html`].includes(path);
    if (request.mode === 'navigate' && gameEntry) {
      const shell = (await cache.match('./index.html')) ?? (await cache.match('./'));
      if (shell) return shell;
    }
  }
  catch { /* Storage failure must still produce an honest offline page. */ }
  if (request.mode === 'navigate') {
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page unavailable offline</title><style>body{margin:10vh auto;padding:24px;max-width:540px;background:#081322;color:#e9f0f3;font:18px/1.5 system-ui}button{padding:12px 20px;font:inherit;cursor:pointer}</style><h1>Page unavailable offline</h1><p>This page has not been saved for offline use. Reconnect or restart the local preview server, then reload.</p><button onclick="location.reload()">Reload</button></html>`, {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  return Response.error();
};

const cacheFirst = (request) => {
  let persistence = Promise.resolve();
  const response = (async () => {
    try {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(assetCacheKey(request));
      if (cached && cached.ok && !isHtmlResponse(cached))
        return cached;
    }
    catch {
      // If storage is unavailable, still try the network once.
    }
    const network = fetchAndCache(request);
    persistence = network.lifetime;
    return (await network.response) ?? Response.error();
  })();
  // The variable is updated before the response awaits the network, so this
  // lifetime promise includes the cache write on a cache miss and resolves
  // immediately on a cache hit.
  const lifetime = response.then(() => persistence, () => persistence);
  return { response, lifetime };
};

let saveDataRequested = false;
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !isSameOrigin(request))
    return;

  // A manual probe must never be served from, or added to, offline storage.
  if (request.cache === 'no-store' && new URL(request.url).pathname === self.location.pathname) return;
  saveDataRequested = request.headers?.get('Save-Data') === 'on';
  // The worker and module cache are release-versioned together.
  const pathname = new URL(request.url).pathname;
  if (isArtAsset(request) || /\/(?:src|vendor)\/.*\.(?:js|css)$/.test(pathname)) {
    const cache = cacheFirst(request);
    event.waitUntil(cache.lifetime);
    event.respondWith(cache.response);
    return;
  }

  // Navigations discover updates and retain a readable offline fallback.
  const network = fetchAndCache(request);
  event.waitUntil(network.lifetime);
  event.respondWith(network.response.then(response => response ?? offlineFallback(request)));
});

// The flight loop grants one transfer at a time and withdraws it on combat or
// docking. Cache the response body directly, without inflating or decoding it.
self.addEventListener('message', event => {
  const {type, file} = event.data ?? {};
  const port = event.ports[0];
  if (type !== 'cache-wreck' || !port || !/^assets\/models\/wrecks\/[\w-]+\.glb(?:\.gz)?$/.test(file)) return;
  const connection = self.navigator?.connection;
  if (foregroundTransfers || wreckTransfer || saveDataRequested || connection?.saveData ||
      ['slow-2g', '2g'].includes(connection?.effectiveType)) { port.postMessage(false); port.close(); return; }
  const controller = new AbortController();
  wreckTransfer = controller;
  port.onmessage = () => controller.abort();
  event.waitUntil((async () => {
    let saved = false;
    try {
      const cache = await caches.open(CACHE);
      if (!await cache.match(file)) {
        const response = await fetch(file, {priority:'low', signal:controller.signal});
        if (!response.ok || isHtmlResponse(response)) return;
        await trimOptionalArt(cache).catch(() => {});
        await cache.put(file, response);
      }
      saved = true;
    } catch { /* Offline, interrupted or out of quota: retry on a later idle flight. */ }
    finally { wreckTransfer = undefined; port.postMessage(saved); port.close(); }
  })());
});
