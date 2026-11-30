import assert from 'node:assert/strict';
import {mkdir, readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname, resolve, sep} from 'node:path';
import {chromium, devices} from 'playwright';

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
            await page.evaluate(() => __VOID_PRIVATEER__.newGame());
            await page.waitForFunction(() => __VOID_PRIVATEER__.getRuntime() && document.querySelector('#loading-screen').classList.contains('is-hidden'));
            await page.evaluate(async () => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                const {skipTutorialCampaign} = await import('/src/game/tutorialCampaign.js');
                skipTutorialCampaign(rt.save);
                rt.audio.setVolumes(0,0);
                rt.ui.hideStory(false);
                rt.ui.closeAdventure(false);
                rt.ui.showDock(rt.save,'helix');
                rt.ui.dockTab = 'bar';
                rt.ui.dockTerminal = 'bar';
                rt.ui.barPanel = 'people';
                rt.ui.renderDock();
                rt.ui.talkToPerson('mara-vek');
            });
            await page.getByRole('button', {name:'I have a few questions.'}).click();
            await page.getByRole('button', {name:'Heard anything out there?'}).click();
            await capture('rumour');
            await page.evaluate(async () => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                rt.ui.closeAdventure(false);
                const {generateMissionOffers} = await import('/src/game/missions.js');
                for (let cycle = 0; cycle < 100; cycle++) {
                    const board = generateMissionOffers('helix', rt.save, 7, cycle);
                    const chart = board.find(m => m.kind === 'chart');
                    if (!chart) continue;
                    rt.save.world.offers.helix = board;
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
                cancelAnimationFrame(rt.frameId);
                rt.ui.hideStory(false);
                rt.ui.closeAdventure(false);
                await rt.ui.cockpitArtwork.ready;
                rt.ui.updateCockpitKit(1/60);
                rt.ui.showMap(rt.buildNavigationMapModel());
            });
            await page.locator('.map-node.signal-unknown').waitFor();
            assert.ok(await page.locator('.map-node.signal-unknown.mission-objective').count());
            await capture('map');
            await page.locator('.map-node.signal-unknown').click();
            await page.evaluate(async () => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                const {LOCATIONS} = await import('/src/game/data.js');
                rt.save.player.position = [...LOCATIONS['mourning-line'].position];
                rt.save.player.position[0] += 1500;
                rt.save.world.time += 25;
                rt.updatePassageSignals();
                rt.resetPlayerInterpolation(true);
                rt.ui.updateCockpitKit(1/60);
                rt.syncRender(1/60, performance.now());
                rt.ui.updateHud(rt.buildHudModel());
                if (!rt.radarContacts().some(c => c.id === 'mourning-line' && c.type === 'signal'))
                    throw Error('Missing signal on radar');
                rt.renderer.render();
            });
            assert.match(await page.locator('#screen-target-readout').innerText(), /UNIDENTIFIED SIGNAL · 1500 km/);
            await capture('flight');
            await page.evaluate(() => {
                const rt = __VOID_PRIVATEER__.getRuntime();
                rt.scanTarget();
                rt.ui.updateHud(rt.buildHudModel());
                rt.ui.showMap(rt.buildNavigationMapModel());
            });
            assert.ok(await page.locator('.map-node.signal-charted').count());
            assert.ok(await page.locator('.contact-row.signal-charted').getByText('Passage charted').count());
            assert.deepEqual(errors, []);
        } finally { await browser.close(); }
    }
} finally { server.closeAllConnections(); server.close(); }
