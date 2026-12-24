import assert from 'node:assert/strict';
import {mkdir, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {chromium, webkit, devices} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

const profiles = ['desktop', 'android', 'iphone', 'standalone', 'native'];
await isolateBrowserProfiles(import.meta.url, profiles);
const profile = process.env.VR_PROFILES || 'desktop';
const apple = ['iphone', 'standalone', 'native'].includes(profile);
const device = apple ? devices['iPhone 11 landscape'] : profile === 'android' ? devices['Pixel 7 landscape'] : {viewport:{width:1440,height:900}};
const out = resolve('output/fullscreen');
const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4192';
await mkdir(out, {recursive:true});
process.chdir(tmpdir()); // Chromium's subprocess cwd must be outside the nested worktree.
const browser = await (apple ? webkit : chromium).launch(apple ? {} : {
    args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle=swiftshader'],
});
const page = await browser.newPage({...device, serviceWorkers:'block'});
page.setDefaultTimeout(45000);
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.error(profile, e.stack); });
const command = (name, parent = '') => page.locator(`${parent} [data-ui-command="${name}"]`.trim());
const visible = (name, parent) => command(name, parent).isVisible();
const title = '#title-screen';
const dialog = '#display-dialog';
const options = '#pause-panel';
const newTitle = async () => {
    await page.goto(base + '/game.html?startup-probe=1');
    await page.waitForFunction(() => window.__VOID_PRIVATEER__?.newGame);
};
const openOptions = async () => {
    await command('options', title).click();
    await page.locator('#settings-display-tab').click();
};
async function installEvent() {
    await page.evaluate(() => {
        const event = new Event('beforeinstallprompt', {cancelable:true});
        event.prompt = () => { window.installCalls = (window.installCalls || 0) + 1; };
        event.userChoice = Promise.resolve({outcome:'accepted'});
        window.dispatchEvent(event);
    });
}
async function fit(selector, inset = {left:0, right:0, bottom:0}) {
    const rows = await page.locator(selector).evaluateAll(nodes => nodes.filter(e => e.getClientRects().length).map(e => {
        const b = e.getBoundingClientRect();
        return [e.dataset.uiCommand || e.className || e.tagName, b.x, b.y, b.right, b.bottom];
    }));
    assert.ok(rows.length, selector);
    const {width, height} = page.viewportSize();
    for (const [label, x, y, right, bottom] of rows)
        assert.ok(x >= inset.left-1 && y >= -1 && right <= width-inset.right+1 && bottom <= height-inset.bottom+1,
            `${label} outside ${width}×${height} safe area: ${JSON.stringify([x,y,right,bottom])}`);
}
async function checkStripAndSheet(width, height, screenshot = true) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await visible('install-help', title));
    await fit('.title-actions button, .install-strip button, .title-utilities button');
    assert.equal(await page.locator('.install-strip:not(.update-strip)').evaluate(e => {
        const a = e.getBoundingClientRect(), b = document.querySelector('.title-actions').getBoundingClientRect();
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    }), false, 'Strip must have its own layout space');
    if (screenshot) await page.screenshot({path:`${out}/strip-${width}x${height}.png`, scale:'css'});
    await command('install-help', title).click();
    await fit('#display-dialog, #display-dialog li, #display-dialog button');
    assert.ok(await page.locator(dialog).evaluate(d => d.scrollHeight <= d.clientHeight + 1 && d.scrollWidth <= d.clientWidth + 1), 'Sheet fits without scrolling');
    assert.equal(await page.locator('.install-steps li').count(), 3);
    if (screenshot) await page.screenshot({path:`${out}/sheet-${width}x${height}.png`, scale:'css'});
    await command('close-display-dialog', dialog).click();
}

const storedCareer = () => page.evaluate(() => localStorage.getItem('void-privateer-save-v1'));
const choose = async (control, bytes) => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), control.click()]);
    await chooser.setFiles({name:'voidrunner-career.json', mimeType:'application/json', buffer:Buffer.from(bytes)});
};
async function roundTrip(control, data, original, old) {
    await choose(control, 'broken');
    await page.locator('#display-dialog [role=alert]').waitFor();
    assert.equal(await storedCareer(), old);
    await command('close-display-dialog', dialog).click();
    await choose(control, data);
    await command('confirm-import', dialog).waitFor();
    assert.match(await page.locator(dialog).innerText(), /Replace on this device.*Career save/s);
    await command('close-display-dialog', dialog).click();
    assert.equal(await storedCareer(), old);
    await choose(control, data);
    await Promise.all([page.waitForEvent('load'), command('confirm-import', dialog).click()]);
    await page.waitForFunction(() => window.__VOID_PRIVATEER__?.newGame);
    assert.equal(await storedCareer(), original, 'Reload must preserve exact exported JSON');
}

try {
    await page.addInitScript(profile => {
        const prop = (object, key, value) => Object.defineProperty(object, key, {configurable:true, value});
        if (!localStorage.getItem('voidrunner-lang')) localStorage.setItem('voidrunner-lang','en');
        if (!localStorage.getItem('void-privateer-settings-v1')) localStorage.setItem('void-privateer-settings-v1','{"music":0,"effects":0}');
        const A = window.AudioContext ?? window.webkitAudioContext;
        if (A) A.prototype.resume = async function () { await this.suspend(); };
        if (profile === 'standalone') {
            prop(navigator, 'standalone', true);
            prop(navigator, 'platform', 'iPhone');
            prop(navigator, 'canShare', ({files}) => files.length === 1);
            prop(navigator, 'share', async ({files}) => { window.sharedCareer = files[0]; });
        }
        if (profile === 'native') {
            prop(navigator, 'canShare', () => false);
            window.VoidrunnerNative = {postMessage() {}, saveCareerFile(text) { window.nativeExport = JSON.parse(text); }};
        }
        window.fullRequests = 0;
        window.landscapeLocks = 0;
        prop(Element.prototype, 'requestFullscreen', async () => {
            window.fullRequests++;
            if (window.declineFullscreen) throw Error('declined');
            prop(document, 'fullscreenElement', document.documentElement);
            document.dispatchEvent(new Event('fullscreenchange'));
        });
        prop(document, 'exitFullscreen', async () => {
            prop(document, 'fullscreenElement', null);
            document.dispatchEvent(new Event('fullscreenchange'));
        });
        if (screen.orientation) prop(screen.orientation, 'lock', async orientation => {
            if (orientation === 'landscape') window.landscapeLocks++;
        });
    }, profile);
    // WebKit's desktop runner has no physical notch. Substitute the measured
    // landscape insets in the actual stylesheets, including the cockpit layout.
    if (profile === 'standalone') {
        await page.route('**/*.css', async route => {
            const response = await route.fetch();
            const css = (await response.text()).replace(/env\(safe-area-inset-(left|right|bottom|top)(?:,\s*0px)?\)/g,
                (_, side) => `var(--fixture-${side}, 0px)`);
            await route.fulfill({response,body:css});
        });
        await page.setViewportSize({width:667,height:375});
    }
    await newTitle();
    assert.equal(await page.locator('html').evaluate(root => root.classList.contains('iphone-standalone')), profile === 'standalone');
    assert.equal(await visible('install-help', title), profile === 'iphone');
    assert.equal(await visible('load-career', title), profile === 'standalone');
    assert.equal(await visible('toggle-fullscreen', title), !['standalone','native'].includes(profile));
    await openOptions();
    assert.ok(await visible('export-career', options));
    assert.ok(await visible('load-career', options));
    const auto = page.locator('[data-setting="fullscreenOnStart"]');
    assert.equal(await auto.isVisible(), !apple);
    if (!apple) assert.equal(await auto.isChecked(), profile === 'android');
    if (profile === 'native') {
        await command('export-career', options).click();
        assert.equal(await page.evaluate(() => window.nativeExport.entries['voidrunner-lang']), 'en');
    }
    await command('close-options', options).click();
    assert.equal(await page.evaluate(() => window.fullRequests), 0);

    if (profile === 'iphone') {
        for (const [w,h] of [[568,320],[667,375],[896,414],[1440,900]]) await checkStripAndSheet(w,h,w !== 568);
        await page.setViewportSize({width:667,height:375});
        await page.getByRole('button', {name:'PLAY FULL SCREEN', exact:true}).click();
        await command('export-career', dialog).waitFor();
        await page.evaluate(() => {
            Object.defineProperty(navigator,'canShare',{value:({files}) => files.length === 1});
            Object.defineProperty(navigator,'share',{value:async ({files}) => { window.sharedFile = files[0].name; }});
        });
        await command('export-career', dialog).click();
        assert.equal(await page.evaluate(() => window.sharedFile), 'voidrunner-career.json');
        await command('close-display-dialog', dialog).click();
        await command('dismiss-install', title).click();
        await newTitle();
        assert.equal(await visible('install-help', title), false);
        const days = await page.evaluate(() => (Number(localStorage.getItem('voidrunner-install-reminder'))-Date.now()) / 86400000);
        assert.ok(days > 13.99 && days <= 14);
        await page.evaluate(() => localStorage.setItem('voidrunner-install-reminder', String(Date.now()-1)));
        await newTitle();
        assert.ok(await visible('install-help', title));
        // A finished release install replaces the reminder with a restart key.
        await page.evaluate(() => window.__VOID_PRIVATEER__.showUpdateReady());
        assert.equal(await page.locator('.install-strip:not(.update-strip)').isVisible(), false, 'Update replaces the install reminder');
        for (const [w,h] of [[568,320],[667,375]]) {
            await page.setViewportSize({width:w,height:h});
            await fit('.title-actions button, .update-strip button, .title-utilities button');
            assert.equal(await page.locator('.update-strip').evaluate(e => {
                const a = e.getBoundingClientRect(), b = document.querySelector('.title-actions').getBoundingClientRect();
                return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
            }), false, 'Update strip must have its own layout space');
        }
        assert.ok(await page.locator('.update-strip [data-ui-command="reload-page"]').isVisible());
        await page.screenshot({path:`${out}/update-667x375.png`, scale:'css'});
    }
    if (['android','native','standalone'].includes(profile)) {
        await installEvent();
        assert.equal(await visible('install-app', title), profile === 'android');
        if (profile === 'android') {
            await command('install-help', title).click();
            await command('install-app', dialog).click();
            assert.equal(await page.evaluate(() => window.installCalls), 1);
            assert.equal(await visible('install-app', title), false);
        }
    }
    if (profile === 'standalone') {
        const token = 'a'.repeat(32);
        for (const [value, expected] of [[base + '/#room=' + token, token], ['48 21', '4821'], ['VR1.sample', 'VR1.sample']]) {
            await command('multiplayer', title).click();
            await page.locator('[data-match-action="show-join"]').click();
            await page.getByLabel('Room code').fill(value);
            await page.evaluate(async () => {
                const {PeerLink} = await import('./src/game/multiplayer/peerLink.js');
                PeerLink.prototype.joinRoom = async room => { window.joined = room; };
                PeerLink.prototype.acceptInvite = async invite => { window.joined = invite; return 'reply'; };
            });
            await page.locator('[data-match-action="join-code"]').click();
            assert.equal(await page.evaluate(() => window.joined), expected);
            await newTitle();
        }
    }
    if (profile === 'desktop') {
        await command('toggle-fullscreen', title).click();
        assert.equal(await page.evaluate(() => Boolean(document.fullscreenElement)), true);
        await command('toggle-fullscreen', title).click();
        assert.equal(await page.evaluate(() => Boolean(document.fullscreenElement)), false);
    }

    await command('new', title).click();
    assert.equal(await page.evaluate(() => window.fullRequests), profile === 'android' ? 1 : profile === 'desktop' ? 1 : 0);
    if (profile === 'android') {
        assert.equal(await page.evaluate(() => window.landscapeLocks), 1);
        await command('cancel-new-career').click();
        await command('arena', title).click();
        assert.equal(await page.evaluate(() => window.fullRequests), 1, 'Second play action does not re-enter fullscreen');
        await newTitle();
        await openOptions();
        await auto.uncheck();
        await newTitle();
        await command('multiplayer', title).click();
        assert.equal(await page.evaluate(() => window.fullRequests), 0, 'Opt-out survives reload');
        await newTitle();
        await openOptions();
        await auto.check();
        await command('close-options', options).click();
        await page.evaluate(() => { window.declineFullscreen = true; });
        await command('multiplayer', title).click();
        await page.locator('#multiplayer-panel').waitFor();
        assert.equal(await page.evaluate(() => window.fullRequests), 1);
        assert.doesNotMatch(await page.locator('#game-shell').innerText(), /DISPLAY DENIED|declined by the browser/);
    }

    if (profile === 'desktop' || profile === 'standalone') {
        const original = await page.evaluate(async () => {
            const {SAVE_KEY, createNewSave, saveGame} = await import('./src/game/save.js');
            saveGame(createNewSave(817, {tutorial:false}));
            return localStorage.getItem(SAVE_KEY);
        });
        await newTitle();
        assert.equal(await visible('load-career', title), false);
        await openOptions();
        let data;
        if (apple) {
            await command('export-career', options).click();
            assert.equal(await page.evaluate(() => window.sharedCareer.name), 'voidrunner-career.json');
            data = await page.evaluate(() => window.sharedCareer.text());
        } else {
            const [download] = await Promise.all([page.waitForEvent('download'), command('export-career', options).click()]);
            assert.equal(download.suggestedFilename(), 'voidrunner-career.json');
            data = await readFile(await download.path(), 'utf8');
        }
        assert.equal(JSON.parse(data).entries['void-privateer-save-v1'], original);
        if (profile === 'desktop') {
            const old = await page.evaluate(() => {
                const key = 'void-privateer-save-v1', old = JSON.parse(localStorage.getItem(key));
                old.player.credits = 123456;
                localStorage.setItem(key,JSON.stringify(old));
                return localStorage.getItem(key);
            });
            await roundTrip(command('load-career', options), data, original, old);
        } else {
            await page.evaluate(() => localStorage.removeItem('void-privateer-save-v1'));
            await newTitle();
            await choose(command('load-career', title), data);
            await command('confirm-import', dialog).waitFor();
            assert.match(await page.locator(dialog).innerText(), /Add to this device.*Career save/s);
            await Promise.all([page.waitForEvent('load'), command('confirm-import', dialog).click()]);
            await page.waitForFunction(() => window.__VOID_PRIVATEER__?.newGame);
            assert.equal(await storedCareer(), original);
            await command('resume', title).click();
            await page.waitForFunction(() => window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared, null, {timeout:120000});
            await page.evaluate(() => __VOID_PRIVATEER__.getRuntime().launch());
            await page.waitForFunction(() => __VOID_PRIVATEER__.getRuntime()?.ui.cockpitArtwork.layout);
            for (const [width,height,side,bottom] of [[667,375,0,0],[896,414,48,21],[812,375,44,21]]) {
                await page.setViewportSize({width,height});
                await page.evaluate(({side,bottom}) => {
                    for (const [name,n] of Object.entries({left:side,right:side,bottom}))
                        document.documentElement.style.setProperty('--fixture-'+name,n+'px');
                    __VOID_PRIVATEER__.getRuntime().ui.cockpitArtwork.invalidate();
                }, {side,bottom});
                // Allow the renderer's resize callback to update the canvas.
                await page.waitForFunction(() => {
                    const shell = document.querySelector('#game-shell');
                    return shell.contains(document.elementFromPoint(innerWidth / 2, innerHeight - 1))
                        && ['#game-shell', '#viewport', '#space-canvas'].every(selector =>
                            document.querySelector(selector).getBoundingClientRect().bottom >= innerHeight);
                }, null, {timeout: 5000});
                if (width === 896) await page.screenshot({path:`${out}/flight-896x414.png`, scale:'css'});
                await fit('.pause-button, .touch-boost-right, .touch-fire, .touch-missile, [data-touch-throttle]', {left:side,right:side,bottom});
                // The painted stick stays on its socket; its central steering area
                // remains clear of the cutout on either side.
                const stick = await page.locator('[data-touch-stick]').boundingBox();
                assert.ok(stick.x + stick.width / 2 >= side + 22);
                assert.equal(await visible('toggle-fullscreen', '#hud'), false);
                await command('pause', '#hud').click();
                await page.locator('#settings-display-tab').click();
                await fit('#pause-panel .pause-card, #pause-panel .career-file-keys button', {left:side,right:side,bottom});
                await command('resume-flight', options).click();
            }
            await command('pause', '#hud').click();
            await page.locator('#settings-display-tab').click();
            const old = await storedCareer();
            await roundTrip(command('load-career', options), data, original, old);
        }
    }
    assert.deepEqual(errors, []);
    console.log(`${profile}: fullscreen, install and career checks passed`);
} finally {
    await browser.close();
}
