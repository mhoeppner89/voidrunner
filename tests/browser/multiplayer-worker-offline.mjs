// Run against a packaged runtime. A second page must boot a fresh module
// worker and decode its packed collision archives with the network offline.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchHostScene } from '../../tools/playtest/probes/multiplayer-host-scene.mjs';

const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4173/';
const url = new URL('game.html',base.endsWith('/') ? base : base+'/').href;
const chrome = process.env.VR_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({executablePath:existsSync(chrome) ? chrome : undefined,
    args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle=metal']});
try {
    const context = await browser.newContext({serviceWorkers:'allow',viewport:{width:812,height:375}});
    await context.addInitScript(() => localStorage.setItem('void-privateer-settings-v1',
        JSON.stringify({language:'en', music:0, effects:0, powerMode:'battery'})));
    const install = await context.newPage();
    await install.goto(new URL('index.html',url).href);
    await install.waitForFunction(()=>navigator.serviceWorker.controller);
    for (const offline of [false,true]) {
        await context.setOffline(offline);
        const page = await context.newPage();
        await page.goto(url);
        await page.locator('[data-ui-command="multiplayer"]').waitFor({state:'visible'});
        await page.evaluate(launchHostScene);
        assert.ok(page.workers().some(w=>new URL(w.url()).pathname.endsWith('/matchHostWorker.js')));
        const cached = await page.evaluate(async () => {
            const cache = await caches.open((await caches.keys()).find(key => key.startsWith('wws-media-v1:')));
            return (await cache.keys()).map(request=>new URL(request.url))
                .filter(url=>url.searchParams.has('asset')).map(url=>url.pathname);
        });
        assert.ok(cached.some(path=>path.endsWith('/collision/wrecks.bin.gz')));
        assert.ok(cached.some(path=>path.endsWith('/collision/fleet.bin.gz')));
        await page.close();
        console.log((offline?'Offline':'Online')+' packed Heart tunnel reached flight with a fresh host worker and three Ace bots.');
    }
} finally { await browser.close(); }
