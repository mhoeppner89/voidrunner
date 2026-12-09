// npm run build, serve dist/ on localhost:8123, then run this file with Node.
// Desktop Chrome uses a fresh profile, a touch viewport, SwiftShader and 4× CPU
// throttling. Mute the output while keeping the real Web Audio graph running.
// VR_BASE_URL, SCREENS (comma-separated), SECONDS and RUN select the capture.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';

const screens = {
    concourse: '.concourse-model-stage.has-model',
    bar: '.bar-scene',
    market: '.market-scene',
    missions: '.mission-board-tabs',
    ship: '.ship-showroom-sheet',
    map: '#map-panel:not(.is-hidden)',
};
// Allow the two animated WebGL views more room for Three's uniform uploads.
const budgets = {concourse: 320_000, bar: 40_000, market: 40_000, missions: 40_000, ship: 140_000, map: 40_000};
const selected = process.env.SCREENS?.split(',') ?? Object.keys(screens);
const seconds = Number(process.env.SECONDS ?? 120);
const run = process.env.RUN ?? 'current';
assert.ok(selected.every(id => Object.hasOwn(screens, id)) && Number.isFinite(seconds) && seconds >= 1 && /^[\w-]+$/.test(run));
const directory = 'output/playtest/docked-idle/' + run;
await mkdir(directory, {recursive:true});

async function enter(page, screen) {
    await page.evaluate(id => {
        const rt = __VOID_PRIVATEER__.getRuntime();
        rt.ui.hideMap();
        if (id === 'ship') rt.ui.openMarketPoint('shipyard');
        else if (id === 'map') {
            rt.ui.switchToTerminal('concourse');
            rt.openMap();
        }
        else rt.ui.switchToTerminal(id === 'missions' ? 'bar' : id, id === 'missions' ? 'missions' : 'people');
    }, screen);
    await page.locator(screens[screen]).first().waitFor({state:'visible'});
    if (screen === 'ship') {
        await page.waitForFunction(() => __VOID_PRIVATEER__.getRuntime().ui.shipPreviews.some(p => p.model && p.visible && p.turntable));
    }
    await delay(5000);
}

async function measure(page, screen) {
    const cdp = await page.context().newCDPSession(page);
    const events = [];
    cdp.on('Tracing.dataCollected', ({value}) => {
        for (const e of value) if (['MajorGC','MinorGC','dock-start','dock-end'].includes(e.name)) events.push(e);
    });
    try {
        // Include short-lived objects so the rate estimates allocations, even
        // when a GC frees almost everything before the end of the window.
        await cdp.send('HeapProfiler.startSampling', {
            samplingInterval: 2048,
            includeObjectsCollectedByMajorGC: true,
            includeObjectsCollectedByMinorGC: true,
        });
        await cdp.send('Tracing.start', {categories:'devtools.timeline,blink.user_timing',transferMode:'ReportEvents'});
        // Marks identify the page's main thread in the process-wide trace.
        const mark = name => {
            performance.mark(name);
            const rt = __VOID_PRIVATEER__.getRuntime();
            if (document.hidden || rt.save.player.dockedAt !== 'helix' || rt.audio.context.state !== 'running')
                throw Error('Fixture lost the visible dock or running audio context');
            return {dock:rt.ui.concourseShip.renderCount, preview:rt.ui.shipPreviews[0]?.renderer.info.render.frame ?? 0};
        };
        const before = await page.evaluate(mark, 'dock-start');
        await delay(seconds * 1000);
        const after = await page.evaluate(mark, 'dock-end');
        const complete = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve));
        await cdp.send('Tracing.end');
        await complete;
        const {profile} = await cdp.send('HeapProfiler.stopSampling');
        const begin = events.find(e => e.name === 'dock-start');
        const end = events.find(e => e.name === 'dock-end');
        assert.ok(begin && end, 'trace buffer lost a window marker');
        const duration = (end.ts - begin.ts) / 1e6;
        const gc = events.filter(e => e.pid === begin.pid && e.tid === begin.tid &&
            e.ts >= begin.ts && e.ts < end.ts && /^(Major|Minor)GC$/.test(e.name) && e.ph === 'X');
        const allocators = [];
        function visit(node, path) {
            const frame = node.callFrame;
            const label = (frame.functionName || '(anonymous)') + ' ' + frame.url.split('/').pop() + ':' + (frame.lineNumber+1) + ':' + (frame.columnNumber+1);
            const stack = [...path, label];
            if (node.selfSize) allocators.push({bytes:node.selfSize, stack});
            for (const child of node.children) visit(child, stack);
        }
        visit(profile.head, []);
        const bytes = allocators.reduce((total,row) => total + row.bytes, 0);
        const row = {
            screen, duration, bytesPerSecond: Math.round(bytes / duration),
            draws: after.dock - before.dock, previewPasses: after.preview - before.preview,
            major: gc.filter(e => e.name === 'MajorGC').length,
            minor: gc.filter(e => e.name === 'MinorGC').length,
        };
        console.log(row);
        allocators.sort((a,b) => b.bytes - a.bytes);
        await writeFile(directory + '/' + screen + '.json', JSON.stringify({row, gc, allocators}, null, 2));
        if (screen === 'concourse') assert.ok(row.draws > duration * 10, 'ship animation stopped or missed most draws');
        else assert.equal(row.draws, 0, 'covered concourse kept drawing');
        if (screen === 'ship') assert.ok(row.previewPasses > duration * 10, 'showroom turntable stopped');
        return row;
    } finally { await cdp.detach(); }
}

const browser = await chromium.launch({channel:'chrome', args:['--mute-audio','--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
    const page = await browser.newPage({viewport:{width:853,height:393},hasTouch:true, isMobile:true});
    page.setDefaultTimeout(120000);
    page.on('console', m => { if (m.type() === 'error') console.error(m.text()); });
    page.on('pageerror', e => console.error(e));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    await page.goto(process.env.VR_BASE_URL ?? 'http://127.0.0.1:8123/game.html');
    await page.waitForFunction(() => !!window.__VOID_PRIVATEER__);
    await page.evaluate(async () => {
        const {createNewSave,saveGame} = await import('/src/game/save.js');
        const {seededRandom} = await import('/src/game/random.js');
        Math.random = seededRandom(4242);
        saveGame(createNewSave(4242,{tutorial:false}));
        await __VOID_PRIVATEER__.resume();
        const rt = __VOID_PRIVATEER__.getRuntime();
        if (!rt) throw Error(document.querySelector('#title-startup-error')?.textContent || 'Session failed to start');
        await rt.ui.prepareDockView();
        await rt.audio.enable();
    });
    await page.waitForFunction(() => {
        const rt = __VOID_PRIVATEER__.getRuntime();
        return rt?.flightPrepared && rt.save.player.dockedAt === 'helix' && !document.hidden &&
            document.querySelector('#loading-screen.is-hidden') && !rt.ui.concourseArrivalPending &&
            [...rt.renderer.glbShipLoading.keys()].every(id => rt.renderer.glbShipModels.has(id)) && !rt.renderer.pendingTrafficWarmups?.size && !rt.renderer.wreckFactory?.jobs.size &&
            rt.ui.concourseShip?.phase === 'idle' && rt.audio.context?.state === 'running';
    }, undefined, {timeout:300000,polling:500}).catch(async error => {
        const state = await page.evaluate(() => {
            const rt = __VOID_PRIVATEER__.getRuntime();
            return {dock:rt?.save.player.dockedAt, flight:rt?.flightPrepared, audio:rt?.audio.context?.state,
                phase:rt?.ui.concourseShip?.phase, pending:rt?.ui.concourseArrivalPending, jobs:rt?.renderer.wreckFactory?.jobs.size,
                hulls:[...(rt?.renderer.glbShipLoading.keys() ?? [])], loading:document.querySelector('#loading-screen').className};
        });
        throw Error('Idle fixture unavailable: '+JSON.stringify(state), {cause:error});
    });
    console.log('Chrome',browser.version(),'ready');
    for (const screen of selected) {
        await enter(page, screen);
        const row = await measure(page, screen);
        const limit = budgets[screen];
        assert.ok(row.bytesPerSecond <= limit, screen + ' allocated ' + row.bytesPerSecond + ' B/s (budget ' + limit + ')');
        if (screen === 'map') {
            const before = await page.evaluate(() => {
                const ui = __VOID_PRIVATEER__.getRuntime().ui;
                ui.hideMap();
                return ui.concourseShip.renderCount;
            });
            await page.waitForFunction(n => __VOID_PRIVATEER__.getRuntime().ui.concourseShip.renderCount > n, before);
        }
    }
} finally { await browser.close(); }
