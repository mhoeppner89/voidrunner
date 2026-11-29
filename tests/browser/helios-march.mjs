import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, devices, webkit } from 'playwright';
import { isolateBrowserProfiles } from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url, ['desktop', 'android', 'iphone']);
const profile = process.env.VR_PROFILES;
const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4201';
const output = 'output/helios-march';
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
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => {
    if (message.type() === 'error') console.error(profile, message.text());
});
page.on('response', response => {
    const { pathname } = new URL(response.url());
    if (response.status() >= 400 && /\.(glb|js|webp)$/.test(pathname)) {
        errors.push(response.status() + ' ' + pathname);
    }
});
const shot = name => page.screenshot({ path: `${output}/${profile}-${name}.png` });
page.setDefaultTimeout(90_000);
const ready = () => page.waitForFunction(() => window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared
    && document.querySelector('#loading-screen').classList.contains('is-hidden'), null, { timeout: 160_000 });
const current = () => page.evaluate(() => __VOID_PRIVATEER__.getRuntime().save.player.systemId);
const galaxy = () => page.locator('#map-panel [data-map-view="galaxy"]').click();
const chooseSystem = async id => {
    const button = page.locator(`#map-galaxy-view [data-map-target-id="${id}"]`);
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
const routeLines = page.locator('#map-galaxy-view line[data-route-id]');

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
    assert.equal(await current(), 'helios-verge');
    assert.equal(await page.evaluate(() => __VOID_PRIVATEER__.launch()), true);
    await page.evaluate(async () => {
        const runtime = __VOID_PRIVATEER__.getRuntime();
        const { LOCATIONS, hyperdriveArrivalRadius } = await import('/src/game/data.js');
        const { MARCH_LOCATIONS } = await import('/src/game/heliosMarch.js');
        const { stationModelOffsetZ, stationSurfaceDistance, stationVisualSurfaceRadius } = await import('/src/game/stationTraffic.js');
        const { stationRotatePoint } = await import('/src/game/stationOrientation.js');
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
            localDocks() {
                return runtime.currentDockLocationIds().filter(id => MARCH_LOCATIONS[id] && player.systemId !== 'helios-verge');
            },
            jump(system, plotted = false) {
                if (!plotted && !runtime.plotSystemRoute(system)) throw Error('Cannot plot ' + system);
                const point = LOCATIONS[player.navTargetId];
                if (point.destinationSystemId !== system) throw Error('Wrong gate ' + point.id + ' for ' + system);
                const normal = runtime.jumpPointNormal(point, new Vector3());
                const back = normal.clone().negate();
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
            localDrive(id) {
                const port = LOCATIONS[id];
                runtime.selectTarget('location', id, 'map');
                const outward = new Vector3(0, 1, 0);
                const center = new Vector3(...port.position);
                const arrival = hyperdriveArrivalRadius(port);
                stage(center.clone().addScaledVector(outward, arrival + 4200), outward.clone().negate());
                runtime.toggleHyperdrive();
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
                let distance = 180;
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
                const host = LOCATIONS[port.surfaceHostId];
                if (host) {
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
                stage(new Vector3(...relay.position).addScaledVector(out, approach ? 20 : 10000), out);
                for (let i = 0; i < 24; i++) step();
                return { scanned: runtime.save.world.scannedNodes.includes(id), routes: [...runtime.save.world.discoveredRouteIds] };
            },
            trade() {
                return { credits: player.credits, quantity: player.cargo.machinery ?? 0 };
            },
        };
    });
    await page.evaluate(() => marchPlaytest.map());
    await galaxy();
    assert.equal(await page.locator('#map-galaxy-view [data-map-target-kind="system"]').count(), 14);
    assert.equal(await routeLines.count(), 17);
    assert.equal(await page.locator('#map-galaxy-view line.route-ungated').count(), 0);
    await shot('chart');

    const itinerary = profile === 'desktop'
        ? ['breakwater', 'crosswind', 'horizon-drift', 'latchkey', 'crosswind', 'thalassa', 'crosswind', 'siltbank', 'dovetail',
            'needlepoint', 'crosswind', 'kestrel-gap', 'needlepoint', 'kestrel-gap']
        : ['crosswind', 'thalassa', 'crosswind', 'siltbank'];
    const results = { jumps: [], docks: [] };
    const trade = async (kind) => {
        await page.evaluate(() => __VOID_PRIVATEER__.getRuntime().ui.openMarketPoint('commodities'));
        await page.locator('.commodity-card[data-commodity-id="machinery"]').click();
        await page.locator(`[data-trade^="${kind}:machinery:"]`).first().click();
        return page.evaluate(() => marchPlaytest.trade());
    };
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
        const ports = await page.evaluate(() => marchPlaytest.localDocks());
        for (const id of ports) {
            if (profile !== 'desktop' && !['netloft-workshop', 'march-crosswind-exchange'].includes(id)) continue;
            console.log(profile, 'dock', id);
            if (id === 'march-crosswind-exchange') results.localDriveArrival = await page.evaluate(id => marchPlaytest.localDrive(id), id);
            const landed = await page.evaluate(id => marchPlaytest.dock(id), id);
            if (id === 'march-crosswind-exchange') await shot('station');
            if (id === 'netloft-workshop' && profile === 'desktop') {
                bought = await trade('buy');
                assert.ok(bought.quantity > beforeTrade.quantity && bought.credits < beforeTrade.credits);
            }
            if (id === 'dovetail-cooperative-plant' && profile === 'desktop') {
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
    if (profile === 'desktop') {
        assert.equal(results.docks.length, 16);
        const scan = (number, approach) => page.evaluate(({ number, approach }) =>
            marchPlaytest.scan('kestrel-gap:distress-relay-' + number, approach), { number, approach });
        assert.deepEqual(await scan(1, false), { scanned: false, routes: [] });
        assert.deepEqual(await scan(1, true), { scanned: true, routes: [] });
        assert.deepEqual(await scan(2, true), { scanned: true, routes: ['siltbank--kestrel-gap'] });
        const savedRoutes = await page.evaluate(async () => (await import('/src/game/save.js')).loadGame().world.discoveredRouteIds);
        assert.deepEqual(savedRoutes, ['siltbank--kestrel-gap']);
        await page.evaluate(() => marchPlaytest.map());
        await galaxy();
        assert.equal(await routeLines.count(), 18);
        assert.equal(await page.locator('#map-galaxy-view line.route-ungated').count(), 1);
        await shot('discovered');
        await chooseSystem('siltbank');
        results.jumps.push(await page.evaluate(() => marchPlaytest.jump('siltbank', true)));
        for (const system of ['crosswind', 'helios-verge']) {
            results.jumps.push(await page.evaluate(system => marchPlaytest.jump(system), system));
        }
        assert.equal(new Set(results.jumps.map(jump => jump.routeId)).size, 14);
    }
    assert.deepEqual(errors, []);
    await writeFile(`${output}/${profile}.json`, JSON.stringify(results, null, 2));
    console.log(profile, results.jumps.length, 'jumps and', results.docks.length, 'docking approaches passed');
} catch (error) {
    await shot('failure').catch(() => {});
    throw error;
} finally {
    await browser.close();
}
