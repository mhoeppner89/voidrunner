// node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/multiplayer-host-cost.mjs
// PART=node SITES=tern-basin,outer-fork selects terrain for the simulation cases.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';
import { fieldWorld } from '../../../tests/helpers/field-world.mjs';
import { ARENA_SITE_IDS } from '../../../src/game/arenaSites.js';
import { startWithConfirmedLoadouts, finishMatchDeployment } from '../../../tests/helpers/multiplayer.mjs';
import { createMultiplayerMatch } from '../../../src/game/multiplayer/matchRules.js';
import { MatchWorld, MATCH_STEP } from '../../../src/game/multiplayer/matchWorld.js';
import { SpaceRenderer } from '../../../src/game/render.js';

const output = 'output/mp-host';
const label = process.env.LABEL ?? 'sample';
const seed = 718;
const seconds = Number(process.env.SECONDS_PER_CASE ?? 15);
const summary = values => {
    const sorted = values.slice().sort((a,b) => a-b);
    const round = n => Number(n.toFixed(3));
    return sorted.length ? {n: sorted.length, mean: round(sorted.reduce((a,b) => a+b, 0) / sorted.length),
        p95: round(sorted[Math.ceil(sorted.length * .95)-1]), max: round(sorted.at(-1))} : {n: 0};
};

function nodeCase(siteId, humans, bots) {
    const session = fieldWorld(seed,{arena:true});
    session.stageArenaSite(siteId);
    Object.assign(session.renderer, { updateWorld: SpaceRenderer.prototype.updateWorld, skyTime: 0,
        instanceRoots: new Map([[session.activeInstanceId, {visible:true}]]), asteroids:session.asteroids, graveyard:session.graveyard });
    const match = createMultiplayerMatch({hostId: 'host', seed, settings:{siteId}});
    for (let i=1; i<humans; i++) assert.ok(match.addPlayer('pilot-'+i).ok);
    // Bots use ordinary seats. Assemble the oversized stress roster from two
    // legal lobbies, preserving each pilot's ordinary fittings and actor.
    if (bots && humans === 1) match.fillBotSeats('host');
    if (bots && humans > 1) {
        const extras = createMultiplayerMatch({hostId:'fixture', seed});
        extras.fillBotSeats('fixture');
        for (const pilot of extras.players.values()) if (pilot.bot) match.players.set(pilot.id, pilot);
    }
    for (const pilot of match.players.values()) if (pilot.bot) match.setBotDifficulty('host', pilot.id, 'ace');
    assert.ok(startWithConfirmedLoadouts(match).ok);
    const world = new MatchWorld(match, session, () => {}, () => world.snapshot());
    for (const actor of world.actors()) assert.ok(world.spawn(actor));
    finishMatchDeployment(world);
    const steps = [], perSecond = [];
    for (let second=0; second<seconds; second++) {
        let total = 0;
        for (let i=0; i<60; i++) {
            for (const pilot of match.connectedHumans()) if (i%2 === 0)
                world.receiveInput(pilot.id,{sequence:world.tick, life:pilot.life, fire:true, yaw:.12, throttleSet:.5});
            const start = performance.now();
            world.advance(MATCH_STEP);
            const duration = performance.now()-start;
            steps.push(duration);
            total += duration;
        }
        perSecond.push(total);
    }
    return {siteId, humans, bots, stepMs:summary(steps), cpuMsPerSimSecond:summary(perSecond)};
}

function profileOwners(profile) {
    const lookup = new Map(profile.nodes.map(node=>[node.id,node.callFrame]));
    const owners = new Map();
    profile.samples.forEach((id,i) => {
        const {functionName,url} = lookup.get(id);
        const key = (functionName || '(anonymous)')+' '+(url?.split('/').pop() ?? '');
        owners.set(key,(owners.get(key) ?? 0)+profile.timeDeltas[i]/1000);
    });
    return [...owners].sort((a,b)=>b[1]-a[1]).slice(0,20);
}

async function browserCase(stress = false) {
    const chrome = process.env.VR_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4173/';
    const browser = await chromium.launch({executablePath:existsSync(chrome) ? chrome : undefined,
        args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio', ...(process.env.GPU === 'metal'
            ? ['--use-gl=angle','--use-angle=metal'] : ['--disable-gpu','--enable-unsafe-swiftshader'])]});
    try {
        const page = await browser.newPage({viewport:{width:812,height:375}, hasTouch:true, deviceScaleFactor:1, serviceWorkers:'block'});
        page.on('pageerror', err => console.error(err));
        await page.addInitScript(() => {
            localStorage.setItem('voidrunner-lang','en');
            localStorage.setItem('void-privateer-settings-v1',JSON.stringify({language:'en', music:0, effects:0, powerMode:'battery'}));
        });
        await page.goto(new URL('game.html?multiplayer-test=1',base.endsWith('/') ? base : base+'/').href);
        await page.locator('[data-ui-command="multiplayer"]').waitFor({state:'visible'});
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
        await page.evaluate(async () => {
            window.hostScene = await import('/tools/playtest/probes/multiplayer-host-scene.mjs');
            await hostScene.launchHostScene();
        });
        if (stress) {
            // Keep the staged geometry but stop the cockpit. Each target runs
            // the same fresh seven-actor authority with identical control input.
            await page.evaluate(async () => {
                const session = __VOID_PRIVATEER__.getRuntime();
                const {matchFieldData} = await import(new URL('src/game/multiplayer/matchFieldData.js',location.href));
                const field = matchFieldData(session);
                field.position = session.arena.multiplayer.center;
                window.stressField = structuredClone(field);
                session.arena.multiplayer.controller.leave();
            });
            async function measure(dedicated) {
                const raw = await page.evaluate(async ({dedicated,seconds}) => {
                    const path = '/tools/playtest/probes/multiplayer-host-stress.mjs';
                    const data = {field:structuredClone(stressField), root:location.href, seconds};
                    if (!dedicated) return (await import(path)).stressRound(data);
                    const worker = new Worker(path,{type:'module'});
                    try {
                        return await new Promise((resolve,reject) => {
                            worker.onmessage = ({data}) => data.error ? reject(Error(data.error)) : resolve(data);
                            worker.onerror = event => reject(Error(event.message));
                            worker.postMessage(data);
                        });
                    } finally { worker.terminate(); }
                },{dedicated,seconds});
                return {tickHz:raw.steps.length*1000/raw.wallMs, stepMs:summary(raw.steps), wallMs:raw.wallMs};
            }
            const result = {dedicated:await measure(true), throttledPage:await measure(false)};
            if (result.throttledPage.tickHz < 59.5) {
                await cdp.send('Profiler.enable');
                await cdp.send('Profiler.start');
                result.profiledRun = await measure(false);
                result.profile = profileOwners((await cdp.send('Profiler.stop')).profile);
            }
            return result;
        }
        const worker = page.workers().find(worker => worker.url().includes('matchHostWorker'));
        const renderer = await page.evaluate(() => {
            const gl = __VOID_PRIVATEER__.getRuntime().renderer.renderer.getContext();
            const extension = gl.getExtension('WEBGL_debug_renderer_info');
            return extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        });
        if (Number(process.env.START_TICK) > 0) await page.waitForFunction(tick =>
            __VOID_PRIVATEER__.getRuntime().arena.multiplayer.matchTick >= tick, Number(process.env.START_TICK));
        const authority = worker ?? page;
        await authority.evaluate(async () => {
            const module = new URL(globalThis.matchAuthority ? './matchWorld.js' : 'src/game/multiplayer/matchWorld.js',location.href);
            const {MatchWorld} = await import(module.href);
            const proto = MatchWorld.prototype, receive = proto.receiveInput, step = proto.step, snapshot = proto.snapshot;
            globalThis.hostTiming = {steps:[], inputs:[], delivery:[]};
            proto.receiveInput = function(id, input) {
                if (id === 'host' && input.probeSent !== undefined) {
                    this.probeSent = input.probeSent;
                    hostTiming.delivery.push(performance.timeOrigin + performance.now() - input.probeSent);
                }
                return receive.call(this, id, input);
            };
            proto.step = function() {
                const start = performance.now();
                if (this.probeSent !== undefined) {
                    hostTiming.inputs.push(performance.timeOrigin + start - this.probeSent);
                    (this.probeInputs ??= []).push(this.probeSent);
                    this.probeSent = undefined;
                }
                step.call(this);
                hostTiming.steps.push(performance.now()-start);
            };
            // Solo probe metadata, installed at runtime in the measured realm.
            // Tag the next snapshot containing the inputs already stepped.
            proto.snapshot = function() {
                const state = snapshot.call(this);
                state.probe = {sent:performance.timeOrigin+performance.now(), inputs:this.probeInputs ?? []};
                this.probeInputs = [];
                return state;
            };
        });
        await page.evaluate(() => {
            const controller = __VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller;
            const send = controller.sendInput;
            controller.sendInput = function(input, reliable) {
                input.probeSent = performance.timeOrigin + performance.now();
                send.call(this,input,reliable);
            };
        });
        if (process.env.PROFILE_PAGE) {
            await cdp.send('Profiler.enable');
            await cdp.send('Profiler.start');
        }
        const raw = await page.evaluate(([seconds,endTick]) => hostScene.sampleHostFrames(seconds,endTick), [seconds,Number(process.env.END_TICK) || 0]);
        if (process.env.PROFILE_PAGE) {
            const {profile} = await cdp.send('Profiler.stop');
            raw.pageProfile = profileOwners(profile);
        }
        assert.equal(raw.screen,'flight');
        assert.ok(raw.ticks > 0 && raw.renders.length > 10);
        const timing = await authority.evaluate(() => hostTiming);
        return {...raw, seed, chrome:browser.version(), pageCpuRate:4, renderer, authority:worker ? 'worker' : 'page', inputToStepMs:summary(timing.inputs),
            deliveryMs:summary(timing.delivery), liveStepMs:summary(timing.steps), fps:1000/summary(raw.renders).mean, tickHz:raw.ticks/raw.wallMs*1000,
            snapshotToViewMs:summary(raw.snapshotToView), inputToViewMs:summary(raw.inputToView), inputToDrawMs:summary(raw.inputToDraw),
            renderWorkMs:summary(raw.renderWork), snapshotWorkMs:summary(raw.snapshotWork), rafMs:summary(raw.frames), renderMs:summary(raw.renders), longTaskMs:summary(raw.longTasks)};
    } finally { await browser.close(); }
}

await mkdir(output,{recursive:true});
if (!process.env.PART || process.env.PART === 'node') {
    const rows = [];
    const sites = (process.env.SITES ?? 'verge-lanes,shardbelt-heart').split(',').map(id => id.trim());
    for (const id of sites) assert.ok(ARENA_SITE_IDS.includes(id), 'Unknown Arena site ' + id);
    for (const site of sites) for (const [humans,bots] of [[2,0],[4,0],[1,3],[2,3],[4,3]])
        rows.push(nodeCase(site,humans,bots));
    await writeFile(output+'/'+label+'-node.json',JSON.stringify(rows,null,2));
    console.table(rows.map(({siteId,humans,bots,stepMs,cpuMsPerSimSecond:s})=>({siteId,humans,bots,...stepMs,secondMean:s.mean,secondP95:s.p95,secondMax:s.max})));
}
if (process.env.PART !== 'node') {
    // Playwright gives each run a fresh temporary profile. Chrome's spawned
    // process must not inherit a nested worktree as its working directory.
    const cwd = process.cwd();
    process.chdir(tmpdir());
    try {
        for (const part of process.env.PART ? [process.env.PART] : ['browser','stress']) {
            const result = await browserCase(part === 'stress');
            await writeFile(cwd+'/'+output+'/'+label+'-'+part+'.json',JSON.stringify(result,null,2));
            const {frames,renders,longTasks,renderWork,snapshotWork,snapshotToView,inputToView,inputToDraw,...report} = result;
            console.log(report);
        }
    } finally { process.chdir(cwd); }
}
