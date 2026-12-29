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
const media = JSON.parse(source.match(/^const MEDIA_REVISIONS = (.*);/m)?.[1] ?? '{}');
const voices = JSON.parse(source.match(/^const VOICE_REVISIONS = (.*);/m)?.[1] ?? '{}');
const [recorded,recast] = Object.keys(voices);
const recording = speaker => 'assets/audio/voice/'+speaker+'/test.mp3';
const lazy = Object.keys(media).find(path=>media[path]===null && path.startsWith('src/game/voiceManifest-'));
const core = JSON.parse(source.match(/^const CORE_REVISIONS = (.*);/m)?.[1] ?? '{}');
const refreshedCore = [];
const [kept, changed] = Object.keys(media).filter(path=>path.startsWith('assets/models/ships/'));
const mediaReads = new Map();
let deployed = initial, offline = false, failInstall = false;
const server = createServer(async (req,res) => {
    const url = new URL(req.url,'http://test');
    const path = url.pathname.replace(/^\/voidrunner\//,'/');
    if (offline) return res.destroy();
    if (recast && (path === '/'+recording(recorded) || path === '/'+recording(recast))) {
        mediaReads.set(path,(mediaReads.get(path) ?? 0)+1);
        res.writeHead(200,{'content-type':'audio/mpeg','cache-control':'no-store'});
        res.end(url.searchParams.get('asset')==='updated' ? next : initial);
        return;
    }
    if (core['.'+path] && deployed===next && url.searchParams.has('release')) refreshedCore.push(path);
    if (path === '/'+kept || path === '/'+changed) {
        mediaReads.set(path,(mediaReads.get(path) ?? 0)+1);
        res.writeHead(200,{'content-type':'application/octet-stream','cache-control':'no-store'});
        res.end(path === '/'+changed ? deployed : initial);
        return;
    }
    if (failInstall && path==='/src/game/gameUpdates.js' && url.searchParams.has('release')) {
        res.writeHead(503);res.end();return;
    }
    try {
        const response = await fetch(base+path);
        res.writeHead(response.status, {'Content-Type':response.headers.get('content-type') ?? 'application/octet-stream'});
        if (path==='/src/main.js' && !url.search) {
            // A fresh page can still get yesterday's unversioned entry from
            // the HTTP cache, even before a worker controls the first visit.
            res.end('window.__staleEntry=true;\n'+await response.text());
        } else if (path==='/sw.js' || path==='/src/game/gameUpdates.js') {
            const fresh = url.searchParams.has('check') || url.searchParams.has('release');
            let body = (await response.text()).replace(initial, fresh ? deployed : initial);
            if (path==='/sw.js' && fresh && deployed===next && changed)
                body = body.replace(JSON.stringify(changed)+':'+JSON.stringify(media[changed]),JSON.stringify(changed)+':"updated"');
            if (path==='/sw.js' && fresh && deployed===next && recast)
                body = body.replace(JSON.stringify(recast)+':'+JSON.stringify(voices[recast]),JSON.stringify(recast)+':"updated"');
            res.end(body);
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
    if (await page.evaluate(()=>document.documentElement.hasAttribute('data-packed-models'))) {
        assert.ok(await page.evaluate(()=>{
            const entry=document.querySelector('script[type="module"][src]')?.src;
            return !window.__staleEntry && !!entry && entry===document.querySelector('link[rel="modulepreload"]')?.href;
        }), 'The packed title must boot the exact preloaded release, even with a stale src/main.js');
    }
    const version = await page.locator('.title-version').textContent();
    const readMedia = file=>page.evaluate(async path=>(await fetch(path)).text(),file);
    const script = lazy && await readMedia(lazy);
    if (lazy) assert.ok(script.length>1000);
    if (recast) {
        assert.equal(await readMedia(recording(recorded)),initial);
        assert.equal(await readMedia(recording(recast)),initial);
    }
    if (changed) {
        assert.equal(await readMedia(kept),initial);
        assert.equal(await readMedia(changed),initial);
    }
    await page.evaluate(()=>localStorage.setItem('update-test','keep'));
    await mkdir('output/update-check',{recursive:true});
    await page.screenshot({path:'output/update-check/'+(apple?'iphone':'android')+'.png'});
    await check.click();
    await label(apple?'neuesten Stand':'Up to date');
    offline=true;
    await check.click();
    await label(apple?'Erneut suchen':'Retry');
    offline=false;
    // Simulate one purged artwork and one stale stylesheet in the otherwise
    // intact previous shell. Only these two stable URLs need another transfer.
    const artwork='/art/locations/simplified/market-helix-hd-v1.webp';
    const stylesheet='/src/station-ui.css';
    if (core['.'+artwork]) await page.evaluate(async ({initial,artwork,stylesheet})=>{
        const cache=await caches.open(initial);
        if (!await cache.delete('.'+artwork)) throw Error('Missing opening art');
        await cache.put('.'+stylesheet,new Response('/* old skin */',{headers:{'content-type':'text/css'}}));
    },{initial,artwork,stylesheet});
    deployed=next;
    failInstall=true;
    await check.click();
    await label(apple?'Erneut suchen':'Retry');
    assert.equal(await restart.isVisible(),false);
    assert.ok(await page.evaluate(id=>caches.has(id),initial));
    assert.equal(await page.evaluate(id=>caches.has(id),next),false,'Failed installs leave no partial cache');
    if (changed) assert.equal(await readMedia(changed),initial,'a failed update leaves media intact');
    if (recast) assert.equal(await readMedia(recording(recast)),initial,'a failed update keeps previously heard dialogue');
    failInstall=false;
    refreshedCore.length=0;
    await check.click();
    await restart.waitFor({timeout:60000});
    assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller.state),'activated');
    assert.equal(await page.evaluate(id=>caches.has(id),initial),false);
    assert.ok(await page.evaluate(async id=>!!await (await caches.open(id)).match(location.href),next));
    if (core['.'+artwork]) assert.deepEqual(refreshedCore.sort(),[artwork,stylesheet].sort(),
        'preserve verified shell assets and repair only the evicted or changed ones');
    if (changed) {
        assert.equal(await readMedia(changed),next,'the modified hull is refreshed');
        assert.equal(mediaReads.get('/'+changed),2);
        assert.equal(await readMedia(kept),initial);
        assert.equal(mediaReads.get('/'+kept),1,'an unchanged hull survives the update without another transfer');
    }
    if (recast) {
        assert.equal(await readMedia(recording(recast)),next,'the updated speaker uses a new CDN address');
        assert.equal(mediaReads.get('/'+recording(recast)),2);
    }
    offline=true;
    await Promise.all([page.waitForNavigation(),restart.click()]);
    await check.waitFor();
    if (recast) {
        assert.equal(await readMedia(recording(recorded)),initial);
        assert.equal(mediaReads.get('/'+recording(recorded)),1);
    }
    if (lazy) assert.ok((await readMedia(lazy)) === script,'unchanged optional modules remain usable offline');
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
