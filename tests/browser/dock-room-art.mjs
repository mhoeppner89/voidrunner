import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {chromium, devices} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';
import {LOCATIONS} from '../../src/game/data.js';

await isolateBrowserProfiles(import.meta.url, ['desktop', 'pixel7-landscape']);

const ports = {
    'wardstone-wardstone-keep': ['wardstone', 'mission', {concourse: 16, mission: 15, market: 16}],
    'whitewater-loadout': ['whitewater', 'bar', {concourse: 16, bar: 15, market: 16}],
    'lumen-lumen-promenade': ['lumen', 'bar', {concourse: 15, bar: 15, market: 16}],
    'braidwater-locks': ['braidwater', 'mission', {concourse: 15, mission: 16, market: 16}],
    'common-tank-pier': ['common-tank', 'mission', {concourse: 16, mission: 15, market: 16}],
    'beacon-hold': ['beacon', 'mission', {concourse: 15, mission: 15, market: 16}],
    'clean-berth': ['clean-berth', 'mission', {concourse: 15, mission: 15, market: 16}],
    'harrow-range-office': ['harrow-range', 'bar', {concourse: 16, bar: 15, market: 15}],
    'injector-bank': ['injector', 'mission', {concourse: 16, mission: 16, market: 16}],
    'lazaret-lazaret-annex': ['lazaret', 'mission', {concourse: 16, mission: 15, market: 16}],
    'reserve-collar': ['reserve-collar', 'mission', {concourse: 15, mission: 15, market: 16}],
    'triskel-triskel-annex': ['triskel', 'bar', {concourse: 15, bar: 15, market: 16}],
    'ember-drift-ember-quarry': ['ember', 'mission', {concourse: 16, mission: 15, market: 16}],
    'ringflame-coldtrap-gasworks': ['coldtrap', 'mission', {concourse: 15, mission: 15, market: 16}],
    'ringflame-ringflame-works': ['ringflame', 'mission', {concourse: 16, mission: 15, market: 15}],
    'sable-cut-sable-stockade': ['sable', 'mission', {concourse: 15, mission: 15, market: 16}],
    'farwatch-farwatch-observatory': ['farwatch', 'mission', {concourse: 16, mission: 16, market: 16}],
    'hushstep-torchwell': ['torchwell-hushstep', 'bar', {concourse: 16, bar: 15, market: 15}],
    'morrow-morrow-gardens': ['morrow-gardens', 'mission', {concourse: 16, mission: 16, market: 16}],
    'morrow-saffron-orchard': ['saffron', 'mission', {concourse: 16, mission: 16, market: 15}],
    'parallax-parallax-observatory': ['parallax', 'mission', {concourse: 15, mission: 15, market: 16}],
    'unmoored-assembly': ['unmoored', 'bar', {concourse: 15, bar: 15, market: 16}],
    'ironlock-ironlock-stockade': ['ironlock', 'mission', {concourse: 15, mission: 15, market: 16}],
    'saltvault-saltvault-stockade': ['saltvault', 'mission', {concourse: 16, mission: 15, market: 16}],
    'truce-mooring': ['truce', 'bar', {concourse: 16, bar: 15, market: 16}],
    'last-light-observatory': ['last-light', 'bar', {concourse: 15, bar: 15, market: 15}],
    'millpond-storage': ['millpond', 'mission', {concourse: 16, mission: 16, market: 16}],
    'verdant-verdant-reserve': ['verdant', 'bar', {concourse: 16, bar: 15, market: 16}],
    'claim-step': ['claim-step', 'mission', {concourse: 16, mission: 16, market: 16}],
    'slatefall-slatefall-quarry': ['slatefall', 'mission', {concourse: 16, mission: 15, market: 16}],
    'oath-quay': ['oath', 'mission', {concourse: 3, market: 3, mission: 3}],
    'stringer-freight-pier': ['stringer', 'mission', {concourse: 3, market: 3, mission: 3}],
    'handshake-pier': ['handshake', 'mission', {concourse: 3, market: 3, mission: 3}],
    'tripoint-tripoint-relay': ['tripoint', 'mission', {concourse: 3, market: 3, mission: 3}],
    'baseline-depot': ['baseline', 'mission', {concourse: 3, market: 3, mission: 3}],
    'boreal-boreal': ['boreal-fracture', 'bar', {bar: 3, concourse: 3, market: 3}],
    'dovetail-cooperative-plant': ['dovetail', 'mission', {concourse: 3, market: 3, mission: 3}],
    'rivet-yard': ['rivet', 'bar', {bar: 3, concourse: 3, market: 3}],
    'sawline-depot': ['sawline', 'mission', {concourse: 3, market: 3, mission: 3}],
    'shorecall-clinic': ['shorecall', 'mission', {concourse: 3, market: 3, mission: 3}],
    'towline-exchange': ['towline', 'mission', {concourse: 3, market: 3, mission: 3}],
    'vireo-vireo-quarantine-annex': ['vireo', 'mission', {concourse: 3, market: 3, mission: 3}],
    'netloft-workshop': ['netloft', 'mission'],
    'siltbank-colony': ['siltbank', 'mission'],
    'tideglass-cooperative': ['tideglass', 'mission'],
    'weir-exchange': ['weir', 'mission'],
    'bonded-pier': ['bonded', 'mission'],
    'kestrel-shelter': ['kestrel', 'bar', {bar: 4}],
    'march-cipher-relay': ['cipher', 'mission'],
    'spindle-spindle-exchange': ['spindle', 'mission'],
    'march-needlepoint-relay': ['needlepoint', 'mission'],
    'keelworks-keelworks-yard': ['keelworks', 'bar', {bar: 4, market: 3}],
    'aperture-exchange': ['aperture', 'mission', {concourse: 3, mission: 3, market: 3}],
    'march-crosswind-exchange': ['crosswind', 'bar', {bar: 3}],
    'march-lantern-promenade': ['lantern', 'bar', {bar: 4}],
    'turntable-mooring': ['turntable', 'mission'],
    'march-breakwater-bastion': ['breakwater', 'mission'],
    'march-resolute-garrison': ['resolute', 'mission', {mission: 3}],
    'argent-argent': ['argent-shipworks', 'bar'],
    'foundry-exchange': ['foundry', 'mission', {mission: 3}],
    'bulwark-bulwark-garrison': ['bulwark-garrison', 'mission'],
    'bulwark-sentinel-anchorage': ['sentinel', 'mission', {mission: 3}],
    'drifthead-terminal': ['drifthead', 'mission'],
    'highglass-gallery': ['highglass', 'bar', {bar: 3}],
    'march-horizon-terraces': ['horizon', 'bar'],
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
    args: ['--no-sandbox', '--disable-gpu-sandbox', '--mute-audio', '--use-gl=angle',
        '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
    await mkdir(out, {recursive: true});
    const page = await browser.newPage({...device, reducedMotion: 'reduce', serviceWorkers: 'block'});
    page.setDefaultTimeout(90_000);
    const errors = [], failedRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => failedRequests.push([request.url(), request.failure()?.errorText]));
    await page.addInitScript(() => {
        localStorage.setItem('void-privateer-settings-v1', JSON.stringify({music: 0, effects: 0, fullscreenOnStart: false}));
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
        const [slug, socialRoom, revisions = {}] = ports[id];
        const {services, systemId} = LOCATIONS[id];
        await page.evaluate(({id, systemId}) => {
            const session = window.__VOID_PRIVATEER__.getRuntime();
            session.save.player.dockedAt = id;
            session.save.player.systemId = systemId;
            session.ui.showDock(session.save, id);
        }, {id, systemId});
        assert.equal(Boolean(services.bar), socialRoom === 'bar', id);
        for (const [terminal, room] of [['concourse', 'concourse'], ['bar', socialRoom], ['market', 'market']]) {
            if (terminal !== 'concourse')
                await page.locator('.concourse-pointer-' + terminal).click();
            const revision = revisions[room] ?? 2;
            const file = `${room}-${slug}-hd-clean-v${revision}.webp`;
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
            if (terminal === 'market') {
                await page.locator('.station-scene [data-market-point="commodities"]').waitFor();
                for (const [service, point] of [['outfitting', 'equipment'], ['shipyard', 'shipyard']]) {
                    const count = await page.locator(`.station-scene [data-market-point="${point}"]`).count();
                    assert.equal(count, Number(Boolean(services[service])), `${id}/${point}`);
                }
            }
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
