import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, devices, webkit } from 'playwright';
import { isolateBrowserProfiles } from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url, ['desktop', 'android', 'iphone']);
const profile = process.env.VR_PROFILES;
const sector = process.env.VR_SECTOR ?? 'helios-march';
const exhaustive = profile === 'desktop' || process.env.VR_FULL === '1';
const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4201';
const output = `output/${sector}`;
const device = {
    desktop: { viewport: { width: 1280, height: 800 } },
    android: devices['Pixel 7 landscape'],
    iphone: devices['iPhone 13 landscape'],
}[profile];
assert.ok(device, 'Choose desktop, android or iphone');
await mkdir(output, { recursive: true });
const browser = await (profile === 'iphone' ? webkit : chromium).launch({
    headless: true,
    ...(profile === 'iphone' ? {} : {
        ...(process.platform === 'darwin' ? { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' } : {}),
        args: ['--no-sandbox', '--disable-gpu-sandbox', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader'],
    }),
});
const page = await browser.newPage({ ...device, reducedMotion: 'reduce' });
const press = control => profile === 'desktop' ? control.click() : control.tap();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => {
    if (message.type() === 'error') console.error(profile, message.text());
});
page.on('requestfailed', request => {
    if (request.resourceType() === 'script' && request.failure()?.errorText !== 'net::ERR_ABORTED')
        console.error(profile, request.failure()?.errorText, new URL(request.url()).pathname);
});
page.on('response', response => {
    const { pathname } = new URL(response.url());
    if (response.status() >= 400 && /\.(glb|js|webp)$/.test(pathname)) {
        errors.push(response.status() + ' ' + pathname);
    }
});
const shot = name => page.screenshot({ path: `${output}/${profile}-${name}.png` });
page.setDefaultTimeout(90_000);
const ready = async () => {
    const result = await page.waitForFunction(() => {
        if (window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared && document.querySelector('#loading-screen').classList.contains('is-hidden')) return 'ready';
        const failure = document.querySelector('#title-startup-error');
        return failure && !failure.classList.contains('is-hidden') && 'failed';
    }, null, { timeout: 160_000 });
    assert.equal(await result.jsonValue(), 'ready', 'Career startup returned to the title');
};
const current = () => page.evaluate(() => __VOID_PRIVATEER__.getRuntime().save.player.systemId);
const galaxy = () => press(page.locator('#map-panel [data-map-view="galaxy"]'));
const chooseSystem = async id => {
    const button = page.locator(`#map-galaxy-view .galaxy-map-stage [data-map-target-id="${id}"]`);
    const point = await button.evaluate(element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        const center = [Math.round(x + width / 2), Math.round(y + height / 2)];
        if (!element.contains(document.elementFromPoint(...center))) throw Error('Covered system button: ' + element.textContent);
        return center;
    });
    await page.evaluate(() => {
        window.marchChartEvents = [];
        for (const type of ['pointerdown', 'pointerup', 'click']) {
            document.addEventListener(type, event => {
                window.marchChartEvents.push([type, event.target.closest('button')?.dataset.mapTargetId ?? event.target.tagName]);
            }, { once: true, capture: true });
        }
    });
    if (profile === 'desktop') await page.mouse.click(...point);
    else await page.touchscreen.tap(...point);
    try {
        await page.waitForFunction(() => document.querySelector('#map-panel').classList.contains('is-hidden'), null, { timeout: 4000 });
    } catch (error) {
        throw Error(id + ' did not plot from chart: ' + JSON.stringify(await page.evaluate(() => window.marchChartEvents)), { cause: error });
    }
};
const chart = page.locator('#map-galaxy-view .galaxy-map-stage');
const selectSector = id => press(page.locator(`[data-map-galaxy-sector="${id}"]`));

try {
    await page.addInitScript(() => {
        localStorage.setItem('void-privateer-settings-v1', JSON.stringify({ music: 0, effects: 0 }));
        const Audio = window.AudioContext ?? window.webkitAudioContext;
        if (Audio) Audio.prototype.resume = async function () { await this.suspend(); };
    });
    await page.goto(base + '/game.html');
    await page.locator('[data-ui-command="new"]').click();
    await page.locator('[data-ui-command="skip-new-career"]').click();
    await ready();
    await page.evaluate(() => { delete __VOID_PRIVATEER__.getRuntime().save.story.awaitingSurvey; }); // This route fixture uses an unrestricted career.
    assert.equal(await current(), 'helios-verge');
    assert.equal(await page.evaluate(() => __VOID_PRIVATEER__.launch()), true);
    // Let the first traffic ticks and cockpit draw release the departure cover
    // before the route driver takes control of the simulation clock.
    await page.waitForFunction(() => !__VOID_PRIVATEER__.getRuntime().departureHandoff);
    await page.evaluate(async () => {
        const runtime = __VOID_PRIVATEER__.getRuntime();
        const { GATE_APERTURE } = await import('./src/game/gateGeometry.js');
        const { LOCATIONS, hyperdriveArrivalRadius } = await import('./src/game/data.js');
        const { JUMP_ROUTES, SYSTEMS, getRoute, planRoute } = await import('./src/game/galaxy.js');
        const { stationModelOffsetZ, stationSurfaceDistance, stationVisualSurfaceRadius } = await import('./src/game/stationTraffic.js');
        const { stationRotatePoint } = await import('./src/game/stationOrientation.js');
        const { Vector3, Quaternion } = await import('three');
        cancelAnimationFrame(runtime.frameId);
        const player = runtime.save.player;
        const forward = new Vector3(0, 0, -1);
        function stage(position, direction, speed = 0) {
            player.position = position.toArray();
            player.rotation = new Quaternion().setFromUnitVectors(forward, direction).toArray();
            player.velocity = direction.clone().multiplyScalar(speed).toArray();
            player.angularVelocity = [0, 0, 0];
            player.throttle = 0;
            runtime.resetPlayerInterpolation(true);
            runtime.updateActiveInstance(true);
        }
        function step() {
            runtime.updateSimulation(1 / 60, { pitch: 0, yaw: 0, roll: 0, throttleDelta: 0 });
        }
        function redraw() {
            runtime.syncRender(0, performance.now());
            runtime.ui.updateHud(runtime.buildHudModel());
        }
        redraw();
        window.marchPlaytest = {
            map() { runtime.openMap(); },
            catalogue(sector) {
                const systems = Object.values(SYSTEMS).filter(system => system.sectorId === sector).map(system => system.id);
                const routes = JUMP_ROUTES.filter(route => systems.includes(route.fromSystemId) || systems.includes(route.toSystemId));
                const docks = Object.values(LOCATIONS).filter(port => systems.includes(port.systemId) && port.authoredPortId && port.dockRadius);
                return { systems, routes, docks:docks.map(port => ({
                    id:port.id, systemId:port.systemId, kind:port.kind, authoredPortId:port.authoredPortId,
                })),
                    scans:Object.values(LOCATIONS).filter(fix => routes.some(route => route.id === fix.scanRouteId))
                        .map(fix => ({ id:fix.id, systemId:fix.systemId, routeId:fix.scanRouteId })) };
            },
            plan(system) {
                return planRoute({systemId:player.systemId}, {systemId:system}, {discoveredRouteIds:runtime.save.world.discoveredRouteIds});
            },
            localDocks() {
                return runtime.currentDockLocationIds().filter(id => LOCATIONS[id].authoredPortId && player.systemId !== 'helios-verge');
            },
            jump(system, plotted = false, routeId) {
                if (routeId) {
                    const id = getRoute(routeId).endpoints[player.systemId];
                    runtime.selectTarget('location', id, 'map');
                    if (player.navTargetId !== id) throw Error('Cannot lock ' + id);
                } else if (!plotted && !runtime.plotSystemRoute(system)) throw Error('Cannot plot ' + system);
                const point = LOCATIONS[player.navTargetId];
                if (point.destinationSystemId !== system) throw Error('Wrong gate ' + point.id + ' for ' + system);
                const normal = runtime.jumpPointNormal(point, new Vector3());
                const back = normal.clone().negate();
                if (runtime.save.world.arrivalGateId === point.id) {
                    stage(new Vector3(...point.position).addScaledVector(normal, point.radius * GATE_APERTURE + 2), back, 55);
                    step();
                }
                stage(new Vector3(...point.position).addScaledVector(normal, 3), back, 55);
                const credits = player.credits;
                runtime.toggleHyperdrive();
                if (!runtime.galaxyJump && runtime.armedJumpPointId !== point.id) throw Error('Cannot arm ' + point.id + ': ' + runtime.hyperdriveStatus);
                for (let i = 0; i < 60 && !runtime.galaxyJump; i++) step();
                if (!runtime.galaxyJump) throw Error('No aperture crossing ' + point.id + ': ' + runtime.hyperdriveStatus);
                const transit = { ...runtime.galaxyJump };
                for (let i = 0; i < 400 && runtime.galaxyJump; i++) step();
                if (runtime.galaxyJump || player.systemId !== system || credits !== player.credits || runtime.save.world.pendingJump) {
                    throw Error('Transit did not complete cleanly: ' + point.id);
                }
                return transit;
            },
            localDrive(id, { fromGate = false, blockedBy } = {}) {
                const port = LOCATIONS[id];
                runtime.selectTarget('location', id, 'map');
                const center = new Vector3(...port.position);
                const arrival = hyperdriveArrivalRadius(port);
                if (fromGate) {
                    const gate = runtime.readyJumpPoint();
                    if (!gate) throw Error('The pilot is outside the arrival gate zone');
                    // The gate stays inhibited through the emergence drift inside the aperture sphere.
                    step();
                    if (runtime.armedJumpPointId) throw Error('The inbound gate re-armed on arrival');
                }
                const direction = center.clone().sub(new Vector3(...player.position)).normalize();
                player.rotation = new Quaternion().setFromUnitVectors(forward, direction).toArray();
                player.angularVelocity = [0, 0, 0];
                runtime.resetPlayerInterpolation(true);
                runtime.handleActions({ autopilot: true });
                if (blockedBy) {
                    if (runtime.autopilot || !runtime.hyperdriveStatus.includes(blockedBy))
                        throw Error('Drive did not report ' + blockedBy + ': ' + runtime.hyperdriveStatus);
                    return runtime.hyperdriveStatus;
                }
                if (!runtime.autopilot) throw Error('Cannot spool for ' + id + ': ' + runtime.hyperdriveStatus);
                // Hold incidental radio calls and ambushes for this arrival check.
                runtime.hyperdriveEncounterAt = null;
                runtime.distressPickupAt = null;
                for (let i = 0; i < 1800 && runtime.autopilot; i++) step();
                const distance = center.distanceTo(new Vector3(...player.position));
                if (runtime.autopilot || player.navTargetId !== id || distance > arrival + 350) {
                    throw Error('Drive did not reach ' + id + ': ' + runtime.hyperdriveStatus + ', distance ' + distance);
                }
                return distance;
            },
            async dock(id) {
                const port = LOCATIONS[id];
                runtime.selectTarget('location', id, 'map');
                let center = new Vector3(...port.position);
                let out = new Vector3(...port.position).sub(new Vector3(...(LOCATIONS[port.surfaceHostId]?.position ?? [0, 0, 0]))).normalize();
                let distance = port.surfaceHostId ? 180 : port.radius + (port.dockRadius - port.radius) / 2;
                if (port.kind === 'station') {
                    await runtime.renderer.ensureStationModels(port.systemId, id);
                    const anchor = port.position;
                    center = new Vector3(...stationRotatePoint(id, [anchor[0], anchor[1], anchor[2] + stationModelOffsetZ(id)], anchor));
                    out = new Vector3(...runtime.stationTransitData(id).berth.gate).sub(center).normalize();
                    distance = stationVisualSurfaceRadius(id) + 150;
                }
                stage(center.addScaledVector(out, distance), out.clone().negate());
                runtime.updateStationLandingGuidance();
                if (runtime.dockCandidate() !== id) throw Error('No docking approach for ' + id + ' from ' + player.position);
                for (let i = 0; i < 180 && !player.dockedAt; i++) step();
                if (player.dockedAt !== id) throw Error('Landing failed for ' + id);
                if (port.kind === 'station' && !runtime.renderer.stationColliders.has(id)) throw Error('No collider for ' + id);
                return { id, kind: port.kind };
            },
            async launch(id) {
                if (!await runtime.launch() || player.dockedAt) throw Error('Launch failed from ' + id);
                const port = LOCATIONS[id];
                const host = LOCATIONS[port.surfaceHostId] ?? (port.kind === 'planet' ? port : undefined);
                if (port.surfaceHostId) {
                    const outward = new Vector3(...player.position).sub(new Vector3(...host.position)).normalize();
                    const heading = forward.clone().applyQuaternion(new Quaternion(...player.rotation));
                    if (outward.dot(heading) < 0.97) throw Error('Launch points back towards ' + host.name);
                }
                const clearance = host
                    ? new Vector3(...player.position).distanceTo(new Vector3(...host.position)) - host.radius
                    : stationSurfaceDistance(id, player.position);
                if (!(clearance > 50)) throw Error('Unsafe launch from ' + id + ': ' + clearance);
                redraw();
                return clearance;
            },
            scan(id, approach) {
                const relay = LOCATIONS[id];
                runtime.selectTarget('location', id, 'map');
                const out = new Vector3(0, 1, 0);
                const range = relay.kind === 'graveyard' ? relay.radius : 0;
                stage(new Vector3(...relay.position).addScaledVector(out, approach ? range + 20 : 10000), out);
                for (let i = 0; i < 24; i++) step();
                return { scanned: runtime.save.world.scannedNodes.includes(id), routes: [...runtime.save.world.discoveredRouteIds] };
            },
            trade(commodity = 'machinery') {
                return { credits: player.credits, quantity: player.cargo[commodity] ?? 0 };
            },
            async bookmark(id) {
                const location = LOCATIONS[id];
                await runtime.renderer.chartedSurfacesReady;
                if (location.kind === 'station') await runtime.renderer.ensureStationModels(location.systemId, id);
                const focus = new Vector3(...location.position);
                const offset = new Vector3(-.7, .32, .95).normalize().multiplyScalar(Math.max(900, location.radius * 2.55));
                if (id === 'triskel:petrel-plumes') {
                    const moon = LOCATIONS['triskel:petrel'];
                    const radial = new Vector3(.20, .96, .17).normalize();
                    focus.fromArray(moon.position).addScaledVector(radial,moon.radius*1.09);
                    offset.set(0, -.04, 1).normalize().multiplyScalar(3600);
                }
                stage(focus.clone().add(offset), offset.negate().normalize());
                redraw();
            },
        };
    });
    await page.evaluate(() => marchPlaytest.map());
    const heliosLocations = await page.locator('#map-sector-view .system-map [data-map-target-kind="location"]')
        .evaluateAll(nodes => nodes.map(node => node.dataset.mapTargetId).sort());
    assert.deepEqual(heliosLocations, ['azure', 'cairn', 'helios-verge--breakwater-point',
        'helios-verge--crosswind-point', 'helix', 'mourning-line', 'rook', 'shardbelt', 'verge-meridian-point', 'vesper']);
    await shot('verge');
    await galaxy();
    await selectSector(sector);
    assert.equal(await chart.locator('[data-map-target-kind="system"]').count(), 10);
    assert.equal(await chart.locator('line.route-ungated').count(), 0);
    await shot('chart');

    if (sector === 'helios-march') await playMarch();
    else await playSector();
} catch (error) {
    await shot('failure').catch(() => {});
    throw error;
} finally {
    await browser.close();
}

async function playMarch() {
    const itinerary = exhaustive
        ? ['breakwater', 'crosswind', 'horizon-drift', 'latchkey', 'crosswind', 'thalassa', 'crosswind', 'siltbank', 'dovetail',
            'needlepoint', 'crosswind', 'kestrel-gap', 'needlepoint', 'kestrel-gap']
        : ['crosswind', 'thalassa', 'crosswind', 'siltbank'];
    const results = { jumps: [], docks: [] };
    await chooseSystem(itinerary[0]);
    const beforeTrade = await page.evaluate(() => marchPlaytest.trade());
    let bought;
    const visited = new Set();
    for (const [index, system] of itinerary.entries()) {
        console.log(profile, 'jump', system);
        results.jumps.push(await page.evaluate(({ system, plotted }) => marchPlaytest.jump(system, plotted), { system, plotted: index === 0 }));
        assert.equal(await current(), system);
        if (visited.has(system)) continue;
        visited.add(system);
        if (system === 'crosswind') {
            const viaBreakwater = itinerary[index - 1] === 'breakwater';
            if (viaBreakwater) {
                results.obstructedLeg = await page.evaluate(() => marchPlaytest.localDrive('march-crosswind-exchange', { fromGate: true, blockedBy: 'Bale' }));
                results.detourArrival = await page.evaluate(() => marchPlaytest.localDrive('turntable-mooring', { fromGate: true }));
            }
            results.localDriveArrival = await page.evaluate(fromGate => marchPlaytest.localDrive('march-crosswind-exchange', { fromGate }), !viaBreakwater);
        }
        const ports = await page.evaluate(() => marchPlaytest.localDocks());
        for (const id of ports) {
            if (!exhaustive && !['netloft-workshop', 'march-crosswind-exchange'].includes(id)) continue;
            console.log(profile, 'dock', id);
            const landed = await page.evaluate(id => marchPlaytest.dock(id), id);
            if (id === 'march-crosswind-exchange') await shot('station');
            if (id === 'netloft-workshop' && exhaustive) {
                bought = await trade('buy');
                assert.ok(bought.quantity > beforeTrade.quantity && bought.credits < beforeTrade.credits);
            }
            if (id === 'dovetail-cooperative-plant' && exhaustive) {
                assert.ok(bought, 'The trade route reached Netloft first');
                results.trade = await trade('sell');
                assert.equal(results.trade.quantity, beforeTrade.quantity);
                assert.ok(results.trade.credits > beforeTrade.credits, JSON.stringify({ beforeTrade, bought, sold: results.trade }));
                await shot('trade');
            }
            landed.clearance = await page.evaluate(id => marchPlaytest.launch(id), id);
            results.docks.push(landed);
            if (id === 'netloft-workshop') await shot('surface');
        }
    }
    if (exhaustive) {
        assert.equal(results.docks.length, 16);
        const scan = (number, approach) => page.evaluate(({ number, approach }) =>
            marchPlaytest.scan('kestrel-gap:distress-relay-' + number, approach), { number, approach });
        assert.deepEqual(await scan(1, false), { scanned: false, routes: [] });
        assert.deepEqual(await scan(1, true), { scanned: true, routes: [] });
        assert.deepEqual(await scan(2, true), { scanned: true, routes: ['siltbank--kestrel-gap'] });
        const savedRoutes = await page.evaluate(async () => (await import('./src/game/save.js')).loadGame().world.discoveredRouteIds);
        assert.deepEqual(savedRoutes, ['siltbank--kestrel-gap']);
        await page.evaluate(() => marchPlaytest.map());
        await galaxy();
        assert.equal(await chart.locator('line.route-ungated').count(), 1);
        await shot('discovered');
        await chooseSystem('siltbank');
        results.jumps.push(await page.evaluate(() => marchPlaytest.jump('siltbank', true)));
        for (const system of ['crosswind', 'helios-verge']) {
            results.jumps.push(await page.evaluate(system => marchPlaytest.jump(system), system));
        }
        assert.equal(new Set(results.jumps.map(jump => jump.routeId)).size, 14);
        const scanMourningLine = approach => page.evaluate(
            approach => marchPlaytest.scan('mourning-line', approach), approach);
        assert.equal((await scanMourningLine(false)).scanned, false);
        assert.ok((await scanMourningLine(true)).routes.includes('helios-verge--keelward'));
        results.jumps.push(await page.evaluate(() => marchPlaytest.jump('keelward', false, 'helios-verge--keelward')));
        assert.equal(await current(), 'keelward');
    }
    assert.deepEqual(errors, []);
    await writeFile(`${output}/${profile}.json`, JSON.stringify(results, null, 2));
    console.log(profile, results.jumps.length, 'jumps and', results.docks.length, 'docking approaches passed');
}

async function trade(kind, commodity = 'machinery') {
    await page.evaluate(() => __VOID_PRIVATEER__.getRuntime().ui.openMarketPoint('commodities'));
    await press(page.locator(`.commodity-card[data-commodity-id="${commodity}"]`));
    if(await page.locator('.freight-mode').isVisible())await press(page.locator(`[data-market-qty="${kind}"]`));
    await press(page.locator(`[data-trade^="${kind}:${commodity}:"]`).first());
    return page.evaluate(id => marchPlaytest.trade(id), commodity);
}

async function playSector() {
    const { systems, routes, docks, scans } = await page.evaluate(id => marchPlaytest.catalogue(id), sector);
    assert.equal(systems.length, 10);
    const entry = systems[0];
    const results = { sector, jumps: [], docks: [], discoveries: [] };
    const docked = new Set(), covered = new Set();
    const [supplier, buyer, commodity] = {
        'meridian-core': ['foundry-exchange', 'stringer-freight-pier', 'machinery'],
        'acheron-reach': ['verdant-reserve', 'unmoored-assembly', 'food'],
        'pale-survey': ['whitewater-loadout', 'handshake-pier', 'water'],
        'redwake-expanse': ['coppercut-quarry', 'ember-quarry', 'ore'],
    }[sector];
    const go = async (destination, routeId, plotted = false) => {
        const jump = await page.evaluate(({ destination, plotted, routeId }) => marchPlaytest.jump(destination, plotted, routeId), { destination, plotted, routeId });
        results.jumps.push(jump);
        covered.add(jump.routeId);
    };
    const travel = async (destination, plotted = false) => {
        if (await current() === destination) return;
        const plan = await page.evaluate(system => marchPlaytest.plan(system), destination);
        assert.ok(plan?.ok && plan.systemPath.at(-1) === destination, JSON.stringify(plan));
        for (const [index, system] of plan.systemPath.slice(1).entries()) await go(system, undefined, plotted && index === 0);
    };
    const dock = async (port, action) => {
        console.log(profile, sector, 'dock', port.id);
        const landed = await page.evaluate(id => marchPlaytest.dock(id), port.id);
        if (action) await action();
        landed.clearance = await page.evaluate(id => marchPlaytest.launch(id), port.id);
        if (!docked.has(port.id)) results.docks.push(landed);
        docked.add(port.id);
    };
    await chooseSystem(entry);
    await travel(entry, true);
    const origin = docks.find(port => port.authoredPortId === supplier);
    const destination = docks.find(port => port.authoredPortId === buyer);
    assert.ok(origin && destination, JSON.stringify({supplier,buyer}));
    await travel(origin.systemId);
    const before = await page.evaluate(id => marchPlaytest.trade(id), commodity);
    await dock(origin, async () => { results.bought = await trade('buy',commodity); });
    assert.ok(results.bought.quantity > before.quantity && results.bought.credits < before.credits);
    await travel(destination.systemId);
    await dock(destination, async () => { results.sold = await trade('sell',commodity); await shot('trade'); });
    assert.ok(results.sold.credits > before.credits, JSON.stringify({ before, bought:results.bought, sold:results.sold }));
    assert.equal(results.sold.quantity, before.quantity);
    results.profit = results.sold.credits - before.credits;
    if (exhaustive) {
        for (const systemId of systems) {
            await travel(systemId);
            for (const port of docks.filter(port => port.systemId === systemId && !docked.has(port.id))) await dock(port);
        }
        for (const route of routes.filter(route => route.kind === 'gate' && !covered.has(route.id))) {
            if (covered.has(route.id)) continue;
            const source = await current() === route.toSystemId ? route.toSystemId : route.fromSystemId;
            const target = source === route.fromSystemId ? route.toSystemId : route.fromSystemId;
            await travel(source);
            console.log(profile, sector, 'gate', route.id);
            await go(target, route.id);
        }
        for (const route of routes.filter(route => route.kind === 'ungated')) {
            const fixes = scans.filter(fix => fix.routeId === route.id);
            assert.ok(fixes.length, route.id);
            for (const [index, fix] of fixes.entries()) {
                await travel(fix.systemId);
                const distant = await page.evaluate(id => marchPlaytest.scan(id,false), fix.id);
                assert.equal(distant.scanned, false);
                const close = await page.evaluate(id => marchPlaytest.scan(id,true), fix.id);
                assert.equal(close.scanned, true);
                assert.equal(close.routes.includes(route.id), index === fixes.length - 1);
            }
            await travel(route.fromSystemId);
            await go(route.toSystemId, route.id);
            results.discoveries.push(route.id);
        }
        assert.equal(results.docks.length, docks.length);
        assert.ok(routes.every(route => covered.has(route.id)));
    }
    const sight = {
        'meridian-core': ['serein', 'serein:serein'],
        'acheron-reach': ['unmoored', 'unmoored-assembly'],
        'pale-survey': ['triskel', 'triskel:petrel-plumes'],
        'redwake-expanse': ['coppercut', 'coppercut:work-scale-run-deep-cut'],
    }[sector];
    await travel(sight[0]);
    await page.evaluate(id => marchPlaytest.bookmark(id), sight[1]);
    await shot('landmark');
    await writeFile(`${output}/${profile}.json`, JSON.stringify(results, null, 2));
    assert.deepEqual(errors, []);
    console.log(profile, sector, results.jumps.length, 'jumps and', results.docks.length, 'docking approaches passed');
}
