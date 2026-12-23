import assert from 'node:assert/strict';
import {mkdir, readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname, resolve, sep} from 'node:path';
import {chromium, devices} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url, ['desktop', 'pixel7']);
const root = resolve('.');
const output = resolve('output/passage-discovery');
await mkdir(output, {recursive:true});
const types = {'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json',
    '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.woff2':'font/woff2'};
const server = createServer(async (req, res) => {
    const path = resolve(root, '.' + new URL(req.url, 'http://local').pathname);
    if (!path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    try {
        const file = await readFile(path);
        res.writeHead(200, {'Content-Type':types[extname(path)] ?? 'application/octet-stream'}).end(file);
    } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
if (process.platform === 'darwin') process.chdir('/Users/mhoeppner/Desktop/Voidrunner');
try {
    for (const [profile, device] of [['desktop', {viewport:{width:1440,height:900}}], ['pixel7', devices['Pixel 7 landscape']]]) {
        if (profile !== process.env.VR_PROFILES) continue;
        const browser = await chromium.launch({channel:'chrome', args:['--no-sandbox','--disable-gpu-sandbox',
            '--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
        try {
            const page = await browser.newPage({...device, serviceWorkers:'block'});
            page.setDefaultTimeout(45000);
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            const capture = async name => {
                await page.evaluate(async () => { await document.fonts.ready; await new Promise(requestAnimationFrame); });
                await page.screenshot({path:output + '/' + profile + '-' + name + '.png'});
                console.log(profile, name);
            };
            await page.addInitScript(() => localStorage.setItem('voidrunner-lang','en'));
            await page.goto(base + '/game.html?startup-probe=1');
            await page.waitForFunction(() => window.__VOID_PRIVATEER__?.newGame);
            await page.evaluate(async () => {
                const {createNewSave, saveGame} = await import('/src/game/save.js');
                const {LOCATIONS} = await import('/src/game/data.js');
                const port = LOCATIONS['kestrel-shelter'];
                const save = createNewSave(830);
                Object.assign(save.player, {systemId:port.systemId, dockedAt:port.id, lastDockedAt:port.id,
                    navTargetId:port.id, position:[...port.position]});
                saveGame(save);
                await __VOID_PRIVATEER__.resume();
            });
            await page.waitForFunction(() => __VOID_PRIVATEER__.getRuntime() && document.querySelector('#loading-screen').classList.contains('is-hidden'));
            await page.evaluate(async () => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                rt.audio.setVolumes(0,0);
                rt.ui.hideStory(false);
                rt.ui.closeAdventure(false);
                rt.ui.showDock(rt.save,'kestrel-shelter');
                rt.ui.dockTab = 'bar';
                rt.ui.dockTerminal = 'bar';
                rt.ui.barPanel = 'people';
                rt.ui.renderDock();
                rt.ui.talkToPerson('ren-cair');
            });
            await page.getByRole('button', {name:'Continue'}).click();
            await page.getByRole('button', {name:'Heard anything out there?'}).click();
            assert.match(await page.locator('#adventure-panel').innerText(), /Ren Cair/i);
            await capture('rumour');
            await page.evaluate(async () => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                rt.ui.closeAdventure(false);
                const {generateMissionOffers} = await import('/src/game/missions.js');
                for (let cycle = 0; cycle < 100; cycle++) {
                    const board = generateMissionOffers('kestrel-shelter', rt.save, 7, cycle);
                    const chart = board.find(m => m.kind === 'chart');
                    if (!chart) continue;
                    rt.save.world.offers['kestrel-shelter'] = board;
                    rt.ui.barPanel = 'missions';
                    rt.ui.missionSelectedId = chart.id;
                    rt.ui.missionMobileDetail = true;
                    rt.ui.renderDock();
                    return;
                }
                throw Error('Missing chart contract');
            });
            await page.getByText('Our recovery tugs', {exact:false}).first().waitFor();
            await capture('contract');
            await page.locator('[data-mission-id^="chart-"]').click();
            await page.evaluate(async () => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                await rt.launch();
                // Let the first flight frames clear the departure cover before
                // stopping simulation to take the deterministic map capture.
                while (rt.departureHandoff) await new Promise(requestAnimationFrame);
                cancelAnimationFrame(rt.frameId);
                rt.ui.hideStory(false);
                rt.ui.closeAdventure(false);
                await rt.ui.cockpitArtwork.ready;
                rt.ui.updateCockpitKit(1/60);
                rt.ui.showMap(rt.buildNavigationMapModel());
            });
            await page.locator('.map-node.signal-unknown').first().waitFor();
            assert.ok(await page.locator('.map-node.signal-unknown.mission-objective').count());
            await capture('map');
            await page.locator('.map-node[data-map-target-id="kestrel-gap:distress-relay-1"]').click();
            await page.evaluate(async () => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                const {LOCATIONS} = await import('/src/game/data.js');
                rt.save.player.position = [...LOCATIONS['kestrel-gap:distress-relay-1'].position];
                rt.save.player.position[0] += LOCATIONS['kestrel-gap:distress-relay-1'].radius + 1500;
                rt.save.world.time += 25;
                rt.updatePassageSignals();
                rt.resetPlayerInterpolation(true);
                rt.ui.updateCockpitKit(1/60);
                rt.syncRender(1/60, performance.now());
                rt.ui.updateHud(rt.buildHudModel());
                if (!rt.radarContacts().some(c => c.id === 'kestrel-gap:distress-relay-1' && c.type === 'signal'))
                    throw Error('Missing signal on radar');
                rt.renderer.render();
            });
            const readout = page.locator('#screen-target-readout');
            assert.equal(await readout.innerText(), 'SCAN WITHIN 500 km');
            await capture('flight');
            await page.evaluate(async () => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                const {LOCATIONS} = await import('/src/game/data.js');
                const site = LOCATIONS[rt.save.player.currentTargetId];
                rt.save.player.position = [...site.position];
                rt.save.player.position[0] += site.radius + rt.playerStats().scanRange;
                rt.ui.updateHud(rt.buildHudModel());
            });
            assert.equal(await readout.innerText(), 'SCANNING…');
            await page.evaluate(() => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                rt.autoScanTarget();
                rt.ui.updateHud(rt.buildHudModel());
            });
            assert.equal(await readout.innerText(), 'FIX 1/2');
            await page.evaluate(async () => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                const {LOCATIONS} = await import('/src/game/data.js');
                const site = LOCATIONS['kestrel-gap:distress-relay-2'];
                rt.selectTarget('location', site.id);
                rt.save.player.position = [...site.position];
                rt.scanCooldown = 0;
                rt.autoScanTarget();
                rt.ui.showMap(rt.buildNavigationMapModel());
            });
            assert.equal(await page.locator('.map-scenery[title="Passage charted"]').count(), 2);
            assert.equal(await page.locator('[data-map-target-id^="kestrel-gap:distress-relay"]').count(), 0);
            assert.equal(await page.locator('.map-node[data-map-target-id="kestrel-gap--siltbank-point"]').count(), 1);
            await page.locator('#map-galaxy-tab').click();
            const passage = page.locator('#map-galaxy-view .new-passage');
            assert.equal(await passage.getAttribute('data-route-id'), 'siltbank--kestrel-gap');
            await capture('new-route');
            await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.hideMap());
            assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.newPassageId),undefined);
            assert.deepEqual(errors, []);
            console.log(profile, 'verified rumour, scan range, first fix and charted passage');
            await page.context().close();
        } finally { await browser.close(); }
    }
} finally { server.closeAllConnections(); server.close(); }
