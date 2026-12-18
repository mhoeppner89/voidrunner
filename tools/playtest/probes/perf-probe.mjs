import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = '/Users/mhoeppner/Desktop/Voidrunner';
const BASE_URL = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4173/';
const PORT = Number(process.env.VR_CDP_PORT ?? 9339);
// VR_PHONE pins the touch viewport and render scale. The GPU readback then
// measures a completed frame. NO_CLIP_CONTROL exercises the shipping fallback.
const PHONE = Boolean(process.env.VR_PHONE);
const READBACK = process.env.VR_PERF_READBACK === '1';
// A fresh profile avoids service-worker reloads contaminating measurements.
const PROFILE = process.env.VR_CHROME_PROFILE ?? await mkdtemp(join(tmpdir(), 'vr-perf-'));
const SCENES = (process.env.VR_PERF_SCENES ?? 'open,asteroid-field,debris-field').split(',');
const MODES = (process.env.VR_PERF_MODES ?? 'high,auto,low').split(',');
const CPU_PROFILE = process.env.VR_CPU_PROFILE === '1';
const RENDER_BREAKDOWN = process.env.VR_RENDER_BREAKDOWN === '1';
const NATIVE_GPU = process.env.VR_GPU === 'metal';
const CPU_RATE = Math.max(1, Number(process.env.VR_CPU_RATE) || 1);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let httpd;
if (!process.env.VR_BASE_URL) {
    try {
        await fetch(BASE_URL, { signal: AbortSignal.timeout(900) });
    }
    catch {
        httpd = spawn('python3', ['-m', 'http.server', '4173'], { stdio: 'ignore', cwd: ROOT });
    }
}

const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless=new', '--mute-audio',
    ...(NATIVE_GPU ? ['--use-gl=angle', '--use-angle=metal'] : ['--disable-gpu', '--enable-unsafe-swiftshader']),
    '--no-sandbox',
    '--disable-gpu-sandbox',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1280,720',
    'about:blank',
], { stdio: 'ignore', cwd: ROOT });

let ws;
let messageId = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++messageId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
    const response = await send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
    });
    if (response.exceptionDetails)
        throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text ?? 'runtime evaluation failed');
    return response.result?.value;
};
const waitFor = async (expression, timeoutMs = 20000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (await evaluate(expression).catch(() => false))
            return true;
        await sleep(120);
    }
    throw new Error(`Timed out waiting for ${expression}`);
};

const measureFps = (seconds = 2.5) => evaluate(`(() => new Promise((resolve) => {
    const startedAt = performance.now();
    let frames = 0;
    const intervals = [];
    let worst = 0;
    let previous = startedAt;
    const loop = (now) => {
        if (frames) intervals.push(now - previous);
        worst = Math.max(worst, now - previous);
        previous = now;
        frames += 1;
        if (now - startedAt < ${seconds * 1000}) requestAnimationFrame(loop);
        else {
            intervals.sort((a, b) => a - b);
            resolve({ fps: frames / ((now - startedAt) / 1000), worst,
                median: intervals[Math.floor(intervals.length * .5)], p90: intervals[Math.floor(intervals.length * .9)] });
        }
    };
    requestAnimationFrame(loop);
}))()`);

const measureRenderPath = (scene,readback = PHONE) => evaluate(`(() => {
    const rt = window.__VOID_PRIVATEER__.getRuntime();
    if (rt.frameId) cancelAnimationFrame(rt.frameId);
    rt.frameId = 0;
    rt.simAccumulator = 0;
    if (${scene === 'pale-rings'} && (rt.activeInstanceId!=='pale-rings'
        || Math.hypot(rt.save.player.position[0]-120680,rt.save.player.position[1]-14,rt.save.player.position[2]-92500)>2))
        throw Error('Ring benchmark moved off its inside view: '+rt.save.player.position);
    const webgl = rt.renderer.renderer;
    const gl = webgl.getContext();
    const previousAutoReset = webgl.info.autoReset;
    webgl.info.autoReset = false;
    const samples = [];
    const pixel = ${readback} ? new Uint8Array(4) : null;
    let calls = 0;
    let triangles = 0;
    for (let index = 0; index < 24; index += 1) {
        webgl.info.reset();
        const startedAt = performance.now();
        rt.syncRender(0, startedAt);
        if (pixel) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        else gl.finish();
        samples.push(performance.now() - startedAt);
        calls = webgl.info.render.calls;
        triangles = webgl.info.render.triangles;
    }
    webgl.info.autoReset = previousAutoReset;
    samples.sort((a, b) => a - b);
    rt.lastFrame = performance.now();
    rt.frameId = requestAnimationFrame(rt.frame);
    const canvas = webgl.domElement;
    const rendererInfo = gl.getExtension('WEBGL_debug_renderer_info');
    return {
        ships: rt.ships.length, projectiles: rt.projectiles.length, appleTouch: rt.renderer.isIOS,
        depthMode: webgl.capabilities.reversedDepthBuffer ? 'reversed' : webgl.capabilities.logarithmicDepthBuffer ? 'logarithmic' : 'standard',
        gpu: rendererInfo && gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL),
        meanMs: samples.reduce((sum, value) => sum + value, 0) / samples.length,
        medianMs: samples[Math.floor(samples.length / 2)],
        p90Ms: samples[Math.floor(samples.length * 0.9)],
        calls,
        triangles,
        textures: webgl.info.memory.textures,
        geometries: webgl.info.memory.geometries,
        resolution: canvas.dataset.renderResolution,
        bloom: rt.renderer.bloomEnabled(),
        scale: rt.renderer.lastQualityScale,
    };
})()`);

try {
    let target;
    for (let attempt = 0; attempt < 60 && !target; attempt += 1) {
        await sleep(500);
        try {
            const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
            target = targets.find((entry) => entry.type === 'page');
        }
        catch { /* Chrome is still starting. */ }
    }
    if (!target)
        throw new Error('Headless Chrome did not expose a page target.');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        ws.onopen = resolve;
        ws.onerror = reject;
    });
    ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (!message.id || !pending.has(message.id))
            return;
        const entry = pending.get(message.id);
        pending.delete(message.id);
        if (message.error)
            entry.reject(new Error(message.error.message));
        else
            entry.resolve(message.result);
    };
    await send('Page.enable');
    await send('Runtime.enable');
    if (PHONE) {
        const ios=process.env.VR_PHONE==='844x390';
        await send('Emulation.setUserAgentOverride', ios?{
            userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',platform:'iPhone',
        }:{
            userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Mobile Safari/537.36',platform:'Linux armv8l',
        });
        await send('Emulation.setDeviceMetricsOverride', ios?{width:844,height:390,deviceScaleFactor:3,mobile:true}:
            {width:915,height:412,deviceScaleFactor:2.625,mobile:true});
        await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    }
    if (process.env.NO_CLIP_CONTROL) {
        await send('Page.addScriptToEvaluateOnNewDocument', {source: `const getExtension = WebGL2RenderingContext.prototype.getExtension;
            WebGL2RenderingContext.prototype.getExtension = function(name) {
                return name === 'EXT_clip_control' ? null : getExtension.call(this,name);
            };`});
    }
    if (CPU_RATE > 1) await send('Emulation.setCPUThrottlingRate', {rate: CPU_RATE});
    if (process.env.VR_SEED) {
        const seed = Number(process.env.VR_SEED) >>> 0;
        await send('Page.addScriptToEvaluateOnNewDocument', {source: `(() => { ${PHONE ? 'Date.now = () => 1760000000000;' : ''} let state = ${seed}; Math.random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296); })()`});
    }
    if (CPU_PROFILE) {
        await send('Profiler.enable');
        await send('Profiler.setSamplingInterval', { interval: 100 });
    }
    await send('Page.navigate', { url: `${BASE_URL}?perf=${Date.now()}` });
    await waitFor('Boolean(window.__VOID_PRIVATEER__)');

    for (const scene of SCENES) {
        const transit=['hyperdrive','gatecrossing','gateentry','gateapproach','gateidle'].includes(scene);
        const fleet=scene==='concord-frigate'||scene==='traffic-frigates';
        const horizon = scene === 'acheron-horizon';
        const storm=scene==='thunderhead-deck';
        const rings = scene === 'pale-rings'||storm;
        const lane=scene==='wardline-minefield'||scene==='foundry-lanes';
        const veil = scene === 'the-veil';
        const drydock = scene === 'twinlift-drydock';
        const environment=transit || fleet || horizon || rings || drydock || veil || lane ? 'open' : scene;
        if (scene === 'station-approach') {
            await evaluate(`document.querySelector('[data-ui-command="new"]').click();
                document.querySelector('[data-ui-command="skip-new-career"]').click(); true`);
            await waitFor('__VOID_PRIVATEER__.getRuntime()?.flightPrepared',120000);
            await evaluate(`(async () => {
                const rt=__VOID_PRIVATEER__.getRuntime(), id='helix', {LOCATIONS}=await import('/src/game/data.js');
                const {stationModelOffsetZ,stationVisualSurfaceRadius}=await import('/src/game/stationTraffic.js');
                await __VOID_PRIVATEER__.launch();
                rt.ui.cancelVesperLaunchTransition();
                const p=rt.save.player, port=LOCATIONS[id];
                p.systemId=port.systemId;
                rt.renderer.setSystem(p.systemId);
                await rt.renderer.ensureStationModels(p.systemId,id);
                p.position=[...port.position];
                p.position[2]+=stationModelOffsetZ(id)+stationVisualSurfaceRadius(id)+300;
                p.rotation=[0,0,0,1];p.velocity.fill(0);p.throttle=0;
                rt.snapshotInterpolationState();rt.updateActiveInstance(true);rt.syncRender(0,performance.now());
                const model=rt.renderer.locationMeshes.get(id)?.getObjectByName('station-'+id);
                if (!model || !rt.renderer.projectToScreen(model.getWorldPosition(model.position.clone())).visible)
                    throw Error('Station missing from approach view');
            })()`);
        } else if(lane) {
            await evaluate(`(async()=>{
                if(!__VOID_PRIVATEER__.getRuntime()?.flightPrepared)
                    await __VOID_PRIVATEER__.startArena('open','free-flight');
                return true;
            })()`);
        } else {
            if (transit || rings || veil) await evaluate(`(() => {
                const now=Date.now, random=Math.random;
                Date.now=()=>{
                    if(new Error().stack.includes('at createNewSave')){
                        Date.now=now;
                        Math.random=()=>{Math.random=random;return 0;};
                        return ${Number(process.env.VR_SEED ?? 718) >>> 0};
                    }
                    return now();
                };
            })()`);
            await evaluate(`window.__VOID_PRIVATEER__.startArena(${JSON.stringify(environment)}, ${JSON.stringify(transit||rings||drydock||veil?'free-flight':'1v3')}); true`);
            await waitFor(`(() => { const rt = window.__VOID_PRIVATEER__.getRuntime(); return rt?.arena?.environment === ${JSON.stringify(environment)} && rt.flightPrepared && document.querySelector('#loading-screen')?.classList.contains('is-hidden'); })()`, 120000);
        }
        await evaluate(`(() => {
            const save = window.__VOID_PRIVATEER__.getState();
            save.player.armor = 1e9;
            save.player.hull = 1e9;
            save.player.shield = 1e9;
            return true;
        })()`);
        if(transit)await evaluate(`(async()=>{
            const rt=__VOID_PRIVATEER__.getRuntime();
            cancelAnimationFrame(rt.frameId);rt.clearTransientSpace();
            rt.setupArena({environment:'open',scenario:'free-flight',testMode:'performance'},false);
            const {stageTransit}=await import('/tools/playtest/location-review/transit.js');
            window.toggleTransit=await stageTransit(rt,${JSON.stringify(scene)});
            rt.lastFrame=performance.now();rt.frameId=requestAnimationFrame(rt.frame);
            return true;
        })()`);
        if(lane)await evaluate(`(async()=>{
            const s=__VOID_PRIVATEER__.getRuntime();s.clearTransientSpace();
            s.setupArena({site:${JSON.stringify(scene)},scenario:'free-flight',testMode:'performance'},false);
            s.save.player.throttle=0;s.save.player.velocity.fill(0);
            await s.renderer.chartedSurfacesReady;
            if(s.activeInstanceId!==${JSON.stringify(scene)})throw Error('Incorrect benchmark site');
        })()`);
        if(horizon)await evaluate(`(() => {
            const rt=__VOID_PRIVATEER__.getRuntime();
            rt.clearTransientSpace();
            rt.setupArena({...rt.arena, site:'acheron-horizon',scenario:'free-flight',testMode:'performance'},false);
            rt.save.player.throttle=0;
            rt.snapshotInterpolationState();
        })()`);
        if (drydock) await evaluate(`(async () => {
            const rt = __VOID_PRIVATEER__.getRuntime();
            rt.clearTransientSpace();
            rt.setupArena({site:'twinlift-drydock',scenario:'free-flight',testMode:'performance'},false);
            const {makeCamera} = await import('/tools/playtest/location-review/drydock.js');
            (await makeCamera(rt))('gallery');
            rt.save.player.throttle=0;
            await rt.renderer.chartedSurfacesReady;
        })()`);
        if (rings) await evaluate(`(async () => {
            const rt = __VOID_PRIVATEER__.getRuntime();
            if(rt.save.world.seed!==${Number(process.env.VR_SEED ?? 718) >>> 0})throw Error('Incorrect ring seed');
            rt.clearTransientSpace();
            rt.setupArena({site:${JSON.stringify(scene)},scenario:'free-flight',testMode:'performance'},false);
            const {makeCamera} = await import('/tools/playtest/location-review/${storm?'thunderhead':'pale-rings'}.js');
            (await makeCamera(rt))(${JSON.stringify(storm?'canyon':'inside-along')});
            rt.save.player.throttle = 0;
            await rt.renderer.chartedSurfacesReady;
        })()`);
        if (veil) await evaluate(`(async () => {
            const rt=__VOID_PRIVATEER__.getRuntime();rt.clearTransientSpace();
            rt.setupArena({site:'the-veil',scenario:'free-flight',testMode:'performance'},false);
            const {makeCamera}=await import('/tools/playtest/location-review/veil.js');
            (await makeCamera(rt))('murk');rt.save.player.throttle=0;
            await rt.renderer.chartedSurfacesReady;
        })()`);
        if(fleet)await evaluate(`(async()=>{
            const rt=__VOID_PRIVATEER__.getRuntime(),p=rt.save.player,T=await import('three');
            // The deployment rail moves the camera by up to 1,200 units.
            // Build the measuring pose after the pilot has finished that rail.
            const arrivalDeadline=performance.now()+30000;
            while(rt.deploymentActive() && performance.now()<arrivalDeadline)await new Promise(requestAnimationFrame);
            if(rt.deploymentActive())throw Error('Benchmark deployment did not finish');
            rt.ships.length=0;p.velocity.fill(0);p.angularVelocity.fill(0);p.throttle=0;p.rotation=[0,0,0,1];
            const origin=new T.Vector3(...p.position),pose=(x,y,z)=>origin.clone().add(new T.Vector3(x,y,z)).toArray();
            const ids=${JSON.stringify(scene)}==='concord-frigate'?['concord-frigate']:['caravan','rookery'];
            for(const [i,id] of ids.entries()){
                const ship=rt.spawnCapitalShip(id,pose(ids.length===1?0:i?95:-95,10,-800));
                ship.rotation=new T.Quaternion().setFromEuler(new T.Euler(.3,.9,0)).toArray();
                ship.faction='independents';ship.hostile=false;ship.targetId=undefined;
                ship.velocity.fill(0);ship.poweredDown=true;
            }
            if(ids.length>1)for(const [i,id] of ['wayfarer','mule','scrapper','scrapper'].entries()){
                const ship=rt.spawnShip('escort',pose(-145+i*90,45,-750),undefined,undefined,{tier:'veteran'},{faction:'independents',hullId:id});
                ship.velocity.fill(0);ship.poweredDown=true;
            }
            for(const ship of rt.ships)rt.renderer.ensureGlbShipModel(ship.variant);
            await Promise.all(rt.renderer.glbShipLoading.values());rt.snapshotInterpolationState();rt.syncRender(0,performance.now());
            // Captures compare the same fully arrived hulls on both builds.
            const deadline=performance.now()+15000;
            const settled=s=>{
                const mesh=rt.renderer.shipMeshes.get(s.id);
                return mesh?.visible && mesh.userData.glb && (mesh.userData.coverage??1)>=1;
            };
            while(!rt.ships.every(settled)
                && performance.now()<deadline)await new Promise(requestAnimationFrame);
            for(const ship of rt.ships){
                const mesh=rt.renderer.shipMeshes.get(ship.id);
                if(!mesh?.userData.glb||!mesh.visible||(mesh.userData.coverage??1)<1||Math.abs(mesh.position.clone().project(rt.renderer.camera).x)>1)
                    throw Error('Benchmark hull missing from view: '+JSON.stringify({variant:ship.variant,glb:mesh?.userData.glb,visible:mesh?.visible,coverage:mesh?.userData.coverage,ndcX:mesh?.position.clone().project(rt.renderer.camera).x}));
            }
        })()`);
        await sleep(1800);
        for (const mode of MODES) {
            await evaluate(`(() => {
                const rt = window.__VOID_PRIVATEER__.getRuntime();
                delete rt.renderer.bloomEnabled;
                const requested = ${JSON.stringify(mode)};
                const baseMode = requested.startsWith('high-') ? 'high' : requested;
                rt.setSetting('quality', baseMode);
                if (${PHONE || rings || drydock || veil}) {
                    rt.sampleFlightQuality = () => {};
                    rt.renderer.setQualityScale(${transit?1:.72});
                }
                if (requested === 'high-no-bloom') {
                    rt.renderer.bloomEnabled = () => false;
                }
                else if (requested === 'high-quarter-bloom') {
                    const canvas = rt.renderer.renderer.domElement;
                    const width = Math.max(2, Math.floor(canvas.width / 4));
                    const height = Math.max(2, Math.floor(canvas.height / 4));
                    for (const target of rt.renderer.bloomBlurTargets)
                        target.setSize(width, height);
                    rt.renderer.bloomBlurMaterial.uniforms.uResolution.value.set(width * 2, height * 2);
                }
                return true;
            })()`);
            await sleep(mode === 'auto' ? 3200 : 900);
            if (process.env.VR_PERF_SETTLE_MS) await sleep(Number(process.env.VR_PERF_SETTLE_MS));
            const fps = await measureFps(Number(process.env.VR_PERF_SECONDS) || 2.5);
            if (PHONE && !transit && !horizon && !rings && !drydock && !veil && !lane && scene !== 'station-approach') await evaluate(`(async () => {
                const rt=__VOID_PRIVATEER__.getRuntime();
                cancelAnimationFrame(rt.frameId);
                rt.clearTransientSpace();
                rt.save.world.time=100;rt.entityCounter=0;rt.projectileCounter=0;
                rt.save.world.seed=${Number(process.env.VR_SEED) >>> 0};
                let state=${Number(process.env.VR_SEED) >>> 0};
                const random=Math.random;
                Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
                rt.setupArena({...rt.arena,testMode:'performance'},false);
                rt.save.player.throttle=0;
                if (${JSON.stringify(scene)}==='open') {
                    // A reproducible firing pass in the pilot's view.
                    for (const [i,ship] of rt.ships.entries()) {
                        ship.position=[(i-1)*40,8,-260-i*20];ship.velocity.fill(0);
                    }
                    for(let step=0;step<120;step++) rt.updateSimulation(1/60,{});
                }
                Math.random=random;
                for(const ship of rt.ships)rt.renderer.ensureGlbShipModel(ship.variant);
                await Promise.all(rt.renderer.glbShipLoading.values());
                rt.snapshotInterpolationState();rt.syncRender(0,performance.now());
            })()`);
            if(transit){
                const result=await evaluate(`(() => {
                    const rt=__VOID_PRIVATEER__.getRuntime(), r=rt.renderer, gl=r.renderer.getContext();
                    cancelAnimationFrame(rt.frameId);
                    const pixel=new Uint8Array(4),on=[],off=[];
                    const median=list=>list.sort((a,b)=>a-b)[list.length>>1];
                    for(const enabled of [false,true,true,false,true,false,false,true]){
                        window.toggleTransit(enabled);
                        for(let i=0;i<14;i++){
                            const start=performance.now();
                            rt.syncRender(0,start);
                            if(enabled && ${scene==='hyperdrive'} && r.warpStreaks.material.uniforms.flow.value.y!==1)
                                throw Error('Expected sustained travel at benchmark pose');
                            if(enabled && ${scene==='gatecrossing'} && (!r.gateJump?.entrySign || !r.arrivalGateId || r.hyperdriveFxProgress>1e-6))
                                throw Error('Expected the arrival gate on the crossing step');
                            if(enabled && ${scene==='gateentry'||scene==='gateapproach'} && (!r.armedJumpPointId || (r.jumpPointVisuals.find(v=>v.portal.visible)?.portal.material.uniforms.eye.value.lengthSq()<1)!==${scene==='gateentry'}))
                                throw Error('Incorrect side of the armed sphere at benchmark pose');
                            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
                            if(i>=2)(enabled?on:off).push(performance.now()-start);
                        }
                    }
                    rt.lastFrame=performance.now();rt.frameId=requestAnimationFrame(rt.frame);
                    return {width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,
                        offMs:median(off),onMs:median(on),change:100*(median(on)/median(off)-1)};
                })()`);
                console.log(JSON.stringify({scene,mode,...result}));
                continue;
            }
            const render = await measureRenderPath(scene, READBACK || PHONE || horizon || rings || drydock || veil || lane);
            console.log(JSON.stringify({ scene, mode, fps: Number(fps.fps.toFixed(1)), frameMedianMs: Number(fps.median.toFixed(1)), frameP90Ms: Number(fps.p90.toFixed(1)), worstMs: Number(fps.worst.toFixed(1)), ...render }));
            if (horizon && process.env.VR_PREVIOUS_BLACK_HOLE) {
                // Both materials draw into the same warmed flight frame. Reverse
                // the order in each pair to distribute host GPU load evenly.
                const blocks = await evaluate(`(async () => {
                    const rt=__VOID_PRIVATEER__.getRuntime(), flight=rt.renderer;
                    cancelAnimationFrame(rt.frameId);
                    const {createBlackHole}=await import(${JSON.stringify(process.env.VR_PREVIOUS_BLACK_HOLE)});
                    const {sunPositionForSystem}=await import('/src/game/data.js');
                    const legacy=createBlackHole();
                    legacy.position.fromArray(sunPositionForSystem('acheron'));
                    flight.skyRoot.add(legacy);
                    const gl=flight.renderer.getContext(), pixel=new Uint8Array(4), result=[];
                    try {
                        for(const phase of ['before','after','after','before','after','before','before','after']){
                            legacy.visible=phase==='before';
                            flight.blackHole.visible=!legacy.visible;
                            const times=[];
                            for(let i=0;i<18;i++){
                                const start=performance.now();
                                rt.syncRender(0,start);
                                gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
                                if(i>=2)times.push(performance.now()-start);
                            }
                            times.sort((a,b)=>a-b);
                            result.push({phase,medianMs:(times[7]+times[8])/2});
                        }
                    } finally {
                        flight.skyRoot.remove(legacy);
                        flight.disposeObject(legacy);
                        flight.blackHole.visible=true;
                        rt.lastFrame=performance.now();
                        rt.frameId=requestAnimationFrame(rt.frame);
                    }
                    return result;
                })()`);
                console.log(JSON.stringify({scene,mode,blocks}));
            }
            if (RENDER_BREAKDOWN && mode === MODES[0]) {
                const breakdown = await evaluate(`(() => {
                    const rt = window.__VOID_PRIVATEER__.getRuntime();
                    if (rt.frameId) cancelAnimationFrame(rt.frameId);
                    rt.frameId = 0;
                    const webgl = rt.renderer.renderer;
                    const gl = webgl.getContext();
                    const previousAutoReset = webgl.info.autoReset;
                    webgl.info.autoReset = false;
                    const measure = () => {
                        webgl.info.reset();
                        const startedAt = performance.now();
                        rt.renderer.render();
                        gl.finish();
                        return {
                            ms: performance.now() - startedAt,
                            calls: webgl.info.render.calls,
                            triangles: webgl.info.render.triangles,
                        };
                    };
                    const result = { all: measure() };
                    const groups = {
                        sky: rt.renderer.skyRoot,
                        locations: rt.renderer.locationRoot,
                        shipsAndEffects: rt.renderer.dynamicRoot,
                        activeField: rt.renderer.instanceRoots.get(rt.renderer.activeInstanceId),
                    };
                    for (const [name, group] of Object.entries(groups)) {
                        if (!group || !group.visible) continue;
                        group.visible = false;
                        result['without' + name[0].toUpperCase() + name.slice(1)] = measure();
                        group.visible = true;
                    }
                    webgl.info.autoReset = previousAutoReset;
                    rt.lastFrame = performance.now();
                    rt.frameId = requestAnimationFrame(rt.frame);
                    return result;
                })()`);
                console.log(JSON.stringify({ scene, renderBreakdown: breakdown }));
            }
            if (CPU_PROFILE && mode === MODES[0]) {
                await send('Profiler.start');
                await sleep(4000);
                const { profile } = await send('Profiler.stop');
                const nodes = new Map(profile.nodes.map((node) => [node.id, node.callFrame]));
                const totals = new Map();
                for (let index = 0; index < profile.samples.length; index += 1) {
                    const frame = nodes.get(profile.samples[index]);
                    const name = frame?.functionName || '(anonymous)';
                    const url = frame?.url ? frame.url.split('/').at(-1) : '';
                    const key = `${name} (${url}:${(frame?.lineNumber ?? -1) + 1})`;
                    totals.set(key, (totals.get(key) ?? 0) + (profile.timeDeltas[index] ?? 0));
                }
                const top = [...totals.entries()]
                    .filter(([name]) => !name.startsWith('(idle)'))
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 18)
                    .map(([name, micros]) => ({ name, ms: Number((micros / 1000).toFixed(1)) }));
                console.log(JSON.stringify({ scene, cpuProfile: top }));
            }
        }
    }
}
catch (error) {
    console.error('ERR:', error.stack ?? error.message);
    process.exitCode = 1;
}
finally {
    try { await send('Browser.close'); }
    catch { /* Chrome may already be gone. */ }
    ws?.close();
    chrome.kill();
    httpd?.kill();
    if (!process.env.VR_CHROME_PROFILE) await rm(PROFILE,{recursive:true,force:true,maxRetries:4});
}
