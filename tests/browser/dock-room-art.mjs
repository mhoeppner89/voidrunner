import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium, devices} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url, ['desktop', 'pixel7-landscape']);

const ports = {
    'aperture-exchange': ['aperture', 'mission'],
    'march-crosswind-exchange': ['crosswind', 'bar'],
    'march-lantern-promenade': ['lantern', 'bar'],
    'turntable-mooring': ['turntable', 'mission'],
    'march-breakwater-bastion': ['breakwater', 'mission'],
};
const selectedPorts = (process.env.VR_LOCATIONS ?? Object.keys(ports).join(',')).split(',');
const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4192';
const out = process.env.VR_OUTPUT_DIR ?? 'output/station-art-review/captures';
const profile = process.env.VR_PROFILES ?? 'desktop';
assert.ok(['desktop', 'pixel7-landscape'].includes(profile), profile);
const device = profile === 'desktop'
    ? {viewport: {width: 1440, height: 900}}
    : devices['Pixel 7 landscape'];
const browser = await chromium.launch({
    args: ['--no-sandbox', '--disable-gpu-sandbox', '--mute-audio', '--use-angle=swiftshader'],
});
try {
    await mkdir(out, {recursive: true});
    const page = await browser.newPage({...device, reducedMotion: 'reduce', serviceWorkers: 'block'});
    page.setDefaultTimeout(90_000);
    const errors = [], failedRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => failedRequests.push([request.url(), request.failure()?.errorText]));
    await page.addInitScript(() => {
        localStorage.setItem('void-privateer-settings-v1', JSON.stringify({music: 0, effects: 0}));
        localStorage.setItem('voidrunner-lang', 'en');
    });
    try {
        await page.goto(base + '/game.html', {waitUntil: 'domcontentloaded'});
        await page.locator('[data-ui-command="new"]').click();
        await page.locator('[data-ui-command="skip-new-career"]').click();
        await page.waitForFunction(() => window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared &&
            document.querySelector('#loading-screen').classList.contains('is-hidden'));
    } catch (error) {
        console.error(profile, 'game startup failed', {errors, failedRequests}, error);
        throw error;
    }

    const report = [];
    for (const id of selectedPorts) {
        assert.ok(ports[id], id);
        const [slug, socialRoom] = ports[id];
        await page.evaluate(async id => {
            const {LOCATIONS} = await import('/src/game/data.js');
            const session = window.__VOID_PRIVATEER__.getRuntime();
            session.save.player.dockedAt = id;
            session.save.player.systemId = LOCATIONS[id].systemId;
            session.ui.showDock(session.save, id);
        }, id);
        for (const [terminal, room] of [['concourse', 'concourse'], ['bar', socialRoom], ['market', 'market']]) {
            if (terminal !== 'concourse')
                await page.locator('.concourse-pointer-' + terminal).click();
            const file = `${room}-${slug}-hd-clean-v${room === 'bar' ? 3 : 2}.webp`;
            const image = page.locator(`#dock-screen .dock-backdrop img[src$="${file}"]`);
            const plate = await image.evaluate(async element => {
                await element.decode();
                return {width: element.naturalWidth, height: element.naturalHeight, source: element.getAttribute('src')};
            });
            assert.deepEqual([plate.width, plate.height], [1280, 720], `${profile}/${id}/${room}`);
            if (terminal === 'concourse') {
                await page.waitForFunction(({id, file}) => {
                    const ui = window.__VOID_PRIVATEER__.getRuntime().ui;
                    const view = ui.concourseShip;
                    return view?.location === id && !ui.concourseArrivalPending &&
                        !view.dockPreparing && !view.waitingArrival && view.canvas.style.visibility !== 'hidden' &&
                        view.host?.classList.contains('has-model') && view.backdropKey?.endsWith(file);
                }, {id, file});
                await page.evaluate(() => new Promise(resolve =>
                    requestAnimationFrame(() => requestAnimationFrame(resolve))));
            }
            if (terminal === 'bar')
                await page.locator('.bar-scene [data-bar-panel="missions"]').waitFor();
            if (terminal === 'market')
                await page.locator('.station-scene [data-market-point="commodities"]').waitFor();
            const pointers = await page.locator('#dock-screen .station-scene .scene-pointers .scene-pointer').evaluateAll(elements =>
                elements.map(element => {
                    const {x, y, width, height} = element.getBoundingClientRect();
                    const target = document.elementFromPoint(x + width / 2, y + height / 2);
                    return {name: element.getAttribute('aria-label'), reachable: element.contains(target)};
                }));
            assert.ok(pointers.every(pointer => pointer.reachable), JSON.stringify({profile, id, room, pointers}));
            const screenshot = `${profile}-${slug}-${room}.png`;
            await page.screenshot({path: `${out}/${screenshot}`, animations: 'disabled'});
            report.push({id, room, screenshot, plate, pointers});
            console.log(screenshot);
            if (terminal === 'bar')
                await page.evaluate(() => window.__VOID_PRIVATEER__.getRuntime().ui.switchToTerminal('concourse'));
        }
    }
    assert.deepEqual(errors, []);
    await writeFile(`${out}/${profile}.json`, JSON.stringify(report, null, 2) + '\n');
    console.log(`${profile} captured and verified ${report.length} dock rooms`);
} finally {
    await browser.close();
}
