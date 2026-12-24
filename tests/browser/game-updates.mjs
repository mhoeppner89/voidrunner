// Serve both releases at one Pages-style path. Ordinary code URLs deliberately
// stay on the old build, just as they can behind an intermediary cache.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit,devices} from 'playwright';
import {existsSync} from 'node:fs';

const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4192';
const source = await (await fetch(base+'/sw.js')).text();
const initial = source.match(/^const CACHE = '([^']+)';/m)[1];
const next = initial+'-hotfix';
let deployed = initial, offline = false, failInstall = false;
const server = createServer(async (req,res) => {
    const url = new URL(req.url,'http://test');
    const path = url.pathname.replace(/^\/voidrunner\//,'/');
    if (offline) return res.destroy();
    if (failInstall && path==='/src/game/gameUpdates.js' && url.searchParams.has('release')) {
        res.writeHead(503);res.end();return;
    }
    try {
        const response = await fetch(base+path);
        res.writeHead(response.status, {'Content-Type':response.headers.get('content-type') ?? 'application/octet-stream'});
        if (path==='/sw.js' || path==='/src/game/gameUpdates.js') {
            const fresh = url.searchParams.has('check') || url.searchParams.has('release');
            res.end((await response.text()).replace(initial, fresh ? deployed : initial));
        } else res.end(Buffer.from(await response.arrayBuffer()));
    } catch { res.destroy(); }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin = 'http://127.0.0.1:'+server.address().port+'/voidrunner/';
const apple = process.env.VR_PROFILES==='iphone';
const browser = await (apple ? webkit : chromium).launch(apple ? {} : {
    ...(existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') ? {channel:'chrome'} : {}),
    args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio']
});
try {
    const page = await browser.newPage({...devices[apple?'iPhone 13 landscape':'Pixel 7 landscape'],
        serviceWorkers:'allow',locale:apple?'de-DE':'en-US',deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0}));
        const C=window.AudioContext??window.webkitAudioContext;
        if(C) C.prototype.resume=async function(){await this.suspend();};
    });
    const check = page.locator('.title-check'), restart = page.locator('.update-strip button');
    const label = text => page.locator('.title-check span').filter({hasText:text}).waitFor();
    await page.goto(origin);
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated');
    const version = await page.locator('.title-version').textContent();
    await page.evaluate(()=>localStorage.setItem('update-test','keep'));
    await mkdir('output/update-check',{recursive:true});
    await page.screenshot({path:'output/update-check/'+(apple?'iphone':'android')+'.png'});
    await check.click();
    await label(apple?'neuesten Stand':'Up to date');
    offline=true;
    await check.click();
    await label(apple?'Erneut suchen':'Retry');
    offline=false;
    deployed=next;
    failInstall=true;
    await check.click();
    await label(apple?'Erneut suchen':'Retry');
    assert.equal(await restart.isVisible(),false);
    assert.ok(await page.evaluate(id=>caches.has(id),initial));
    assert.equal(await page.evaluate(id=>caches.has(id),next),false,'Failed installs leave no partial cache');
    failInstall=false;
    await check.click();
    await restart.waitFor({timeout:60000});
    assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller.state),'activated');
    assert.equal(await page.evaluate(id=>caches.has(id),initial),false);
    assert.ok(await page.evaluate(async id=>!!await (await caches.open(id)).match(location.href),next));
    offline=true;
    await Promise.all([page.waitForNavigation(),restart.click()]);
    await check.waitFor();
    assert.equal(await page.locator('.title-version').textContent(),version);
    assert.equal(await page.evaluate(()=>localStorage.getItem('update-test')),'keep');
    offline=false;
    await check.click();
    await label(apple?'neuesten Stand':'Up to date');
    assert.equal(await restart.isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('Passed current, offline, failed install, same-version upgrade and cached restart',version);
} finally {
    server.closeAllConnections();server.close();
    await browser.close();
}
