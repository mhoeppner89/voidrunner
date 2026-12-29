import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, devices, webkit } from 'playwright';
import { isolateBrowserProfiles } from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url, ['desktop', 'android', 'iphone']);
const profile = process.env.VR_PROFILES;
const engine = profile === 'iphone' ? webkit : chromium;
const device = { desktop: {viewport:{width:1440,height:900}}, android: devices['Pixel 7 landscape'], iphone: devices['iPhone 13 landscape'] }[profile];
const out = 'output/qol-b/' + profile;
await mkdir(out, {recursive:true});
const browser = await engine.launch({headless:true, ...(engine === chromium ? {
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args: ['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle='+(process.env.VR_ANGLE??'swiftshader')],
} : {})});
try {
    const page = await browser.newPage({...device, serviceWorkers:'block', reducedMotion:'reduce'});
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
        localStorage.setItem('voidrunner-lang','en');
        localStorage.setItem('void-privateer-settings-v1', JSON.stringify({music:0,effects:0,language:'en'}));
        const Audio = window.AudioContext ?? window.webkitAudioContext;
        if (Audio) Audio.prototype.resume = async function(){ await this.suspend(); };
    });
    let inset = 0;
    if (profile === 'android') {
        inset = 47;
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setSafeAreaInsetsOverride', {insets:{left:inset,right:inset,top:0,bottom:21}});
    }
    const shot = name => page.screenshot({path:out + '/' + name + '.png'});
    await page.goto((process.env.VR_BASE_URL ?? 'http://127.0.0.1:4202') + '/game.html?startup-probe=1&lang=en');
    await page.waitForFunction(() => window.__VOID_PRIVATEER__?.resume);
    await page.evaluate(async () => { await __VOID_PRIVATEER__.resume(); });
    assert.match(await page.locator('#title-screen #console-notice').innerText(), /No autosave/);
    await page.locator('[data-ui-command="new"]').click();
    await page.locator('[data-ui-command="skip-new-career"]').click();
    await page.waitForFunction(() => window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared && document.querySelector('#loading-screen').classList.contains('is-hidden'));
    await page.locator('.dock-map-button').click();
    assert.match(await page.locator('.dock-map-contracts .contact-list').innerText(), /No active contracts/);
    await page.locator('#map-panel [data-ui-command="close-map"]').click();
    await page.evaluate(async () => {
        const r = __VOID_PRIVATEER__.getRuntime(), save = r.save;
        delete save.story.awaitingSurvey; // This route fixture uses an unrestricted career.
        const make = (id,kind,destination) => ({
            id,kind,destination,origin:'helix',status:'active',title:id,commodity:'food',quantity:1,reward:750,
            guild:'merchants',faction:'independents',guildRep:2,deadline:save.world.time+420,
        });
        save.activeMissions = [make('grain-run','delivery','vesper'),make('relay-parcel','transport','vesper'),make('dovetail-run','delivery','dovetail-cooperative-plant')];
        r.setDestination('dovetail-cooperative-plant');
        r.ui.refreshDock(save);
        r.ui.consoleNotice.hidden = true;
        await document.fonts.ready;
    });
    const map = page.locator('#map-panel');
    const header = page.locator('.dock-header');
    const checkHeader = async inset => {
        const buttons = await header.locator('button').evaluateAll(nodes => nodes.map(n => {
            const b=n.getBoundingClientRect();return {left:b.left,right:b.right,height:b.height};
        }));
        const width = await page.evaluate(() => innerWidth);
        assert.ok(buttons.every(b => b.height === 0 || (b.left >= inset-1 && b.right <= width-inset+1)), 'dock header escapes safe area');
        const key = await header.locator('.dock-map-button').boundingBox();
        assert.ok(key.width >= 36 && key.height >= 36);
    };
    await checkHeader(inset);
    await shot('dock-header');
    if (profile === 'desktop') {
        for (const [width,height] of [[568,320],[844,390]]) {
            await page.setViewportSize({width,height});
            const cdp=await page.context().newCDPSession(page);
            const edge=width === 844 ? 47 : 0;
            await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:edge,right:edge,top:0,bottom:0}});
            await checkHeader(edge);
            await header.locator('.dock-map-button').click();
            const chart=map.locator('.sector-system-map');
            const readable=await chart.locator('.map-node b').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1));
            assert.ok(readable, 'map objective labels fit at '+width);
            if (width === 568) {
                const splitWords = await chart.locator('.map-node b').evaluateAll(labels => labels.flatMap(label => {
                    const words = [...label.textContent.matchAll(/\S+/g)];
                    return words.filter(word => {
                        const range = document.createRange();
                        range.setStart(label.firstChild, word.index);
                        range.setEnd(label.firstChild, word.index + word[0].length);
                        return range.getClientRects().length > 1;
                    }).map(word => word[0]);
                }));
                assert.deepEqual(splitWords, []);
                const coveredNames = await chart.evaluate(el => {
                    const nodes = [...el.querySelectorAll('.map-node')];
                    return nodes.filter(node => {
                        const text = node.querySelector('b').getBoundingClientRect();
                        return nodes.some(other => {
                            if (other === node) return false;
                            const box = other.getBoundingClientRect();
                            return Math.min(text.right,box.right) > Math.max(text.left,box.left) + 1
                                && Math.min(text.bottom,box.bottom) > Math.max(text.top,box.top) + 1;
                        });
                    }).map(n => n.innerText);
                });
                assert.deepEqual(coveredNames, []);
                await shot('docked-map-568');
            }
            await map.locator('[data-ui-command="close-map"]').click();
            await cdp.detach();
        }
        await page.setViewportSize(device.viewport);
    }
    await page.keyboard.press('k');
    await map.locator('.dock-map-contracts').waitFor();
    assert.equal(await map.locator('.map-contract').count(),3);
    const node=map.locator('.map-node[data-map-target-id="vesper"]');
    assert.match(await node.getAttribute('aria-label'), /2 objectives/);
    await shot('docked-map');
    await map.locator('[data-mission-course="dovetail-cooperative-plant"]').click();
    await map.waitFor({state:'hidden'});
    const lane=page.locator('#console-notice');
    assert.match(await lane.innerText(), /Course set/);
    const laneBox=await lane.boundingBox(), headerBox=await header.boundingBox();
    assert.ok(laneBox.y>=headerBox.y+headerBox.height-1);
    await shot('dock-notice');
    await page.evaluate(() => {
        const u=__VOID_PRIVATEER__.getRuntime().ui;
        u.switchToTerminal('bar','missions');
        u.setMissionBoardTab('active');
    });
    // On a phone the list and the briefing share the same space. Open the
    // row as the pilot would, and check that going back keeps the list anchored.
    const contract = page.locator('[data-mission-select="dovetail-run"]');
    await contract.click();
    const back = page.locator('.contract-return');
    if (await back.isVisible()) {
        const scroll = await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.missionScroll);
        await back.click();
        const actual = await page.locator('.mission-browser .sx-scroll').evaluate(el=>el.scrollTop);
        assert.ok(Math.abs(actual-scroll)<=1,'the contract list keeps its scroll position');
        await contract.click();
    }
    await page.locator('[data-ui-command="map"][data-destination="dovetail-cooperative-plant"]').click();
    assert.match(await map.locator('h2').innerText(),/Dovetail/);
    assert.equal(await map.locator('.map-player-marker').count(),0);
    await map.locator('.map-node[data-map-target-id="dovetail-cooperative-plant"]').click();
    const planned=() => page.evaluate(() => __VOID_PRIVATEER__.getRuntime().save.world.plannedDestinationId);
    assert.equal(await planned(),'dovetail-cooperative-plant');
    await page.evaluate(async()=> {
        const r=__VOID_PRIVATEER__.getRuntime();await r.launch();
        r.ui.hideStory(false);
        r.openMap();
    });
    // The departure frame draws the cockpit behind the map and releases the cover.
    await page.waitForFunction(() => !__VOID_PRIVATEER__.getRuntime().departureHandoff);
    await page.evaluate(() => {
        const r = __VOID_PRIVATEER__.getRuntime();
        cancelAnimationFrame(r.frameId);
        if (r.save.player.currentTargetId !== r.save.player.navTargetId) throw Error('Route lost its gate lock');
    });
    assert.equal(await planned(),'dovetail-cooperative-plant');
    assert.equal(await map.locator('.dock-map-contracts').count(),0);
    await shot('system-map');
    await map.locator('[data-map-view="galaxy"]').click();
    assert.match(await map.locator('.map-title').innerText(), /3 jumps/i);
    assert.equal(await map.locator('line.plotted-route').count(),3);
    assert.match(await map.locator('[data-map-galaxy-sector="helios-march"]').getAttribute('aria-label'), /3 objectives/);
    await shot('galaxy-map');
    await map.locator('[data-ui-command="close-map"]').click();
    await page.evaluate(async () => {
        const r = __VOID_PRIVATEER__.getRuntime(), p = r.save.player;
        p.position = [0,32000,32000]; p.velocity.fill(0); p.rotation = [0,0,0,1];
        r.resetPlayerInterpolation(true);
        await r.ui.cockpitArtwork.ready;
        r.ui.showHud();
        r.ui.updateCockpitKit(1/60);
        r.setNav('vesper');
        r.syncRender(1/60,performance.now());
        r.ui.updateHud(r.buildHudModel());
        r.renderer.render();
    });
    assert.equal(await page.locator('#screen-event-ticker .ticker-line').innerText(),'NAV SET');
    assert.ok(await lane.isHidden());
    const ticker=page.locator('#screen-event-ticker .ticker-line');
    assert.ok(await ticker.isVisible());
    await shot('sensor-ticker');
    await page.locator('.cockpit-screen-own').screenshot({path:out+'/sensor-monitor.png'});
    await page.evaluate(()=>{
        const r=__VOID_PRIVATEER__.getRuntime();
        r.ui.showPause();r.saveNow();
    });
    assert.match(await lane.innerText(),/saved locally/);
    await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().resumeFlight());
    assert.ok(await lane.isHidden());
    const recovery=await page.evaluate(async ()=>{
        const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
        p.credits=7000;p.cargo={food:10};p.sealedCargo=[{missionId:'grain-run',units:3,commodity:'food'}];
        const {fillLauncherMagazines}=await import('/src/game/weapons.js');
        p.outfitting.loadouts[p.shipId].launchers[0]='swarm-launcher';
        fillLauncherMagazines(p);
        const before=p.missiles;r.recoverPlayer();return {before,...r.ui.recoveryReceipt};
    });
    assert.equal(recovery.fee,1050);
    assert.equal(recovery.cargoLost,10);
    assert.ok(recovery.before>0);
    assert.equal(recovery.missilesLost,recovery.before);
    assert.equal(recovery.hullPercent,35);
    await page.locator('.recovery-receipt').waitFor();
    await shot('recovery-card');
    await page.locator('[data-ui-command="recovery-services"]').click();
    assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.dockTerminal),'services');
    assert.deepEqual(errors,[]);
    console.log(profile, 'docked entry, header, 3 contracts, dossier, route, launch, recorder, notice and tow passed');
} finally { await browser.close(); }
