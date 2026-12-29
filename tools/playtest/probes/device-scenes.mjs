// Physical-device baseline, from the repo root, with Node 24, adb and safaridriver.
// LAN_IP=192.168.188.84 ADB=/path/to/adb IOS_UDID=<udid> node tools/playtest/probes/device-scenes.mjs
// DEVICES=pixel,iphone  SCENES=open,shardbelt,dogfight,station,thunderhead,veil,breakup,concourse
// SCENES=hyperdrive,gatecrossing,gateapproach,gateentry,gateidle. Append base for the same pose without lensing.
// FLIGHT_CHECK=1 POWER_MODE=battery (or performance) logs simulation and render costs on both phones.
// Add FULL_PIXEL=1 for actual fullscreen after every Android flight navigation.
// With FLIGHT_CHECK, omit SCENES for seven standard flights plus the following battles:
// SCENES=skirmish3,portraid3,arena25,spectator,kestrel,courier,bounty-swarm,burst
// SOAK=1 SCENES=spectator runs five minutes with NPC damage refilled before each tick.
// Each flight writes <device>-<scene>-<mode>[-soak].{json,png}. Reuse RUN_ID to resume.
// The JSON includes draws [elapsed ms, interval ms, JS ms, NPCs, projectiles],
// steps [elapsed ms, live combatants, sim ms] and widths [elapsed ms, width, height].
// Ring poses: SCENES=azureabove,azureedge,azurecross,paleabove,paleedge,palecross
// CAPACITY=1 CAPACITY_EXTRAS='' POWER_MODE=performance (or auto) times the shipping governor.
// POWER_MODE=pinned freezes full width, 60 Hz and bloom for a release reference.
// MODE_WARMUP_MS can include Auto’s 30 s cooldown and 12 s promotion window on a recheck.
// ADB_SERIAL selects a Pixel. SEED=718. Each scene gets 15 s to settle, then 10 s of timing.
// Uses ports 4198 (HTTP), 45222 (CDP), 45321 (WebDriver). Keep the iPhone in landscape.
// Results checkpoint to output/playtest/devices. RUN_ID lets subset retries share the same report.
// REPORT_ONLY=1 RUN_ID=<existing run> rebuilds the baseline contact sheet and JSON from saved captures.
// CAPACITY=1 RUN_ID=capacity-20261209 uses pinned settings; each configuration checkpoints separately.
// IOS_AUTOLOCK_NEVER=1 skips synthetic keep-awake taps when iOS Auto-Lock is already disabled.
// PRODUCTION_DEADLINE=1 keeps the original timer gate for comparison against the diagnostic clock.
// WAIT_FOR_UNLOCK=1 waits for the owner. KEEP_PIXEL_AWAKE=1 leaves stay-awake on all power sources and a 30 min timeout.
// CAPACITY_EXTRAS=cold,dock,thermal,lighting are run after the matrix. EXTRA runs only the named extras.
// LAUNCH_WINDOW=1 EXTRA=cold EVENTS=launch measures ten visible seconds without WebDriver polling.
// LAUNCH_IMAGE_FIXTURE=1 also compares linear and sRGB bitmap/HTML uploads after that window.
// For release measurements run this script by absolute path with the build's dist/ as cwd.
// Serve tools/playtest/location-review/ at its original URL for Pale Rings, Veil and Thunderhead.
// Lighting uses output/playtest/devices/shardbelt-field-shadows.patch on a second origin (4199).
// Rebuild the capacity report with node tools/playtest/probes/device-capacity-report.mjs <RUN_ID>.
import { execFileSync, spawn } from 'node:child_process';
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { trackLaunchImages } from './device-launch.mjs';
import { chromium } from 'playwright';
import { summarizeFrames } from '../../../src/benchmark-metrics.js';

const env = process.env;
const transitLabels={hyperdrive:'Warp bubble',gatecrossing:'Wormhole crossing',gateapproach:'Armed gate',gateidle:'Idle gate',gateentry:'Entering the sphere'};
for(const [id,title] of Object.entries(transitLabels))transitLabels[id+'base']=title+' · no lens';
const labels = {open:'Open sky', shardbelt:'Shardbelt heart tunnel', dogfight:'Three hostile fighters',
    station:'Helix Station approach', thunderhead:'Thunderhead Deck canyon', veil:'Inside the Veil',
    azureabove:'Azure · above the plane', azureedge:'Azure · edge-on', azurecross:'Azure · crossing',
    paleabove:'Pale Rings · above the plane', paleedge:'Pale Rings · edge-on', palecross:'Pale Rings · crossing',
    lowpass:'Azure low pass', rockface:'Shardbelt rock face', foundry:'Foundry slag', salvage:'Salvage close-up',
    carrier:'Unmoored carrier', parked:'Rook berthed Lancer', breakup:'Brigid frigate break-up', concourse:'Helix Station concourse'};
const flightCheck=env.FLIGHT_CHECK==='1';
const battleLabels={skirmish3:'Tier III skirmish',portraid3:'Cinder port raid',
    arena25:'Arena 25',spectator:'Spectator 10v10',kestrel:'Mourning Line',courier:'Courier',
    'bounty-swarm':'Tier III bounty',burst:'Ejections and loot'};
const deviceNames = {pixel:'Pixel 8a · Chrome', iphone:'iPhone 11 · Safari'};
function selection(value, choices) {
    const list = value ? [...new Set(value.split(',').map(s => s.trim()))] : Object.keys(choices);
    for (const id of list) if (!choices[id]) throw Error('Unknown selection: '+id);
    return list;
}
const devices = selection(env.DEVICES, deviceNames);
const standardFlights=['open','shardbelt','dogfight','station','thunderhead','veil','breakup'];
const defaults=flightCheck?{...Object.fromEntries(standardFlights.map(id=>[id,labels[id]])),...battleLabels}:labels;
const scenes = env.SCENES?selection(env.SCENES,{...defaults,...transitLabels}):Object.keys(defaults);
const seed = Number(env.SEED ?? 718);
if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('SEED must be a uint32');
const capacity=flightCheck||env.CAPACITY==='1';
const reportOnly=env.REPORT_ONLY==='1';
if(reportOnly&&!env.RUN_ID)throw Error('REPORT_ONLY needs an existing RUN_ID');
const root = 'output/playtest/devices', runId = env.RUN_ID || new Date().toISOString().replaceAll(':','-');
if (!/^[\w.-]+$/.test(runId) || ['.','..'].includes(runId)) throw Error('Invalid RUN_ID');
const runDir = join(root,runId), revision = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const httpPort = Number(env.DEVICE_HTTP_PORT??4198), cdp = 'http://127.0.0.1:45222', wd = 'http://127.0.0.1:45321';
const cleanup = [];
let stopping=false;
for(const [signal,code] of [['SIGINT',130],['SIGTERM',143]])process.once(signal,()=>{
    stopping=true;process.exitCode=code;
});
async function clean(list) {
    for (const action of list.reverse()) try { await action(); } catch (e) { console.error('Cleanup:',e.message); process.exitCode=1; }
    list.length=0;
}
async function waitFor(check, description, ms=90000) {
    const until = Date.now()+ms;
    do { if(stopping)throw Error('Capture interrupted'); const value=await check(); if (value) return value; await sleep(350); } while (Date.now()<until);
    throw Error('Timed out: '+description);
}
async function service(url, command, args) {
    const ready = async () => fetch(url,{signal:AbortSignal.timeout(2000)}).then(r=>r.ok,()=>false);
    if (await ready()) return;
    const child=spawn(command,args,{stdio:'ignore'}); let failure;
    child.on('error',e=>failure=e); child.on('exit',code=>failure=Error(command+' exited '+code));
    cleanup.push(()=>child.kill());
    await waitFor(async()=>{if(failure) throw failure;return ready();},command,10000);
}

// This runs before the normal game entry. All saves and preferences live only in this page.
export function bootstrap() {
    // Flight fixtures use the served build and never install an offline worker.
    document.documentElement.dataset.testBuild = 'device';
    const records=new Map();
    Object.defineProperty(window,'localStorage',{value:{getItem:k=>records.get(k)??null,
        setItem:(k,v)=>records.set(k,String(v)),removeItem:k=>records.delete(k),clear:()=>records.clear()}});
    localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0,language:'en'}));
    window.deviceProbe={};
    const state=deviceProbe;
    const error=console.error;
    console.error=function(message,...args){
        state.lastError=[message,...args].map(String).join(' ');
        if(typeof message==='string' && message.startsWith('Frame error'))state.frameError=String(args[0]);
        return error.call(console,message,...args);
    };
    state.requestLock=async()=>{
        try {
            if (!state.lock || state.lock.released) state.lock=await navigator.wakeLock.request('screen');
            state.lockError=null;
        } catch(e) {state.lockError=String(e);}
        return state.lock?.released===false;
    };
    void state.requestLock();
    document.addEventListener('visibilitychange',()=>{
        if(document.hidden) state.wasHidden=true; else void state.requestLock();
    });
}

async function pixel(connectCleanup,url) {
    const adb=(...args)=>execFileSync(env.ADB||'adb',[...(env.ADB_SERIAL?['-s',env.ADB_SERIAL]:[]),...args],
        {encoding:'utf8',timeout:15000}).trim();
    const settings=[...(env.KEEP_PIXEL_AWAKE==='1'?[]:[['global','stay_on_while_plugged_in'],['system','screen_off_timeout']]),
        ['system','user_rotation'],['system','accelerometer_rotation']].map(([ns,key])=>
        ({ns,key,previous:adb('shell','settings','get',ns,key)}));
    connectCleanup.push(async()=>{
        for(const {ns,key,previous} of settings)
            adb('shell','settings',previous==='null'?'delete':'put',ns,key,...(previous==='null'?[]:[previous]));
        await waitFor(()=>settings.every(({ns,key,previous})=>adb('shell','settings','get',ns,key)===previous),
            'restoring Pixel settings',5000);
    });
    // USB debugging can be connected through a hub that reports AC charging.
    adb('shell','svc','power','stayon','true');
    adb('shell','settings','put','system','screen_off_timeout','1800000');
    adb('shell','settings','put','system','accelerometer_rotation','0');
    adb('shell','settings','put','system','user_rotation','1');
    const wake=()=>{
        if(!/mWakefulness=Awake/.test(adb('shell','dumpsys','power'))) adb('shell','input','keyevent','KEYCODE_WAKEUP');
        if (/\bshowing=true/.test(adb('shell','dumpsys','window','policy'))) {
            adb('shell','wm','dismiss-keyguard');
            if (/\bshowing=true/.test(adb('shell','dumpsys','window','policy'))) adb('shell','input','swipe','500','1500','500','300','300');
        }
        if(!/mWakefulness=Awake/.test(adb('shell','dumpsys','power')) || /\bshowing=true/.test(adb('shell','dumpsys','window','policy')))
            throw Error('Unlock the Pixel; the system keyguard is still showing.');
    };
    if(env.WAIT_FOR_UNLOCK==='1'){
        // A locked credential screen must stay available for normal owner input.
        await waitFor(async()=>{
            if(/deviceLocked=1/.test(adb('shell','dumpsys','trust').split('Enabled agents:')[0])){await sleep(2500);return false;}
            wake();return true;
        },'Pixel credential unlock',1800000);
    }else wake();
    for (const [direction,local,remote] of [['forward','tcp:45222','localabstract:chrome_devtools_remote'],['reverse','tcp:'+httpPort,'tcp:'+httpPort],...(capacity&&!flightCheck?[['reverse','tcp:4199','tcp:4199']]:[])]){
        const entries=adb(direction,'--list').split('\n').map(s=>s.trim().split(/\s+/));
        if(entries.some(parts=>parts.at(-2)===local && parts.at(-1)===remote)) continue;
        adb(direction,'--no-rebind',local,remote); connectCleanup.push(()=>adb(direction,'--remove',local));
    }
    adb('shell','am','start','-a','android.intent.action.VIEW','-d',url,'com.android.chrome');
    if(flightCheck){
        const {connectPixelTab}=await import('./device-pixel-tab.mjs');
        return connectPixelTab(cdp,url,connectCleanup,wake,waitFor);
    }
    const browser=await chromium.connectOverCDP(cdp);connectCleanup.push(()=>browser.close());
    const page=await waitFor(()=>browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().startsWith(url)), 'Pixel test tab');
    connectCleanup.push(()=>page.close()); await page.bringToFront();
    const session=await page.context().newCDPSession(page);
    if(capacity){
        await session.send('Network.setCacheDisabled',{cacheDisabled:true});
        await session.send('Network.setBypassServiceWorker',{bypass:true});
    }
    const trace=async file=>{
        if(!file){
            await session.send('Tracing.start',{categories:process.env.TRACE_COLD==='1'?'toplevel,devtools.timeline,v8,blink.user_timing,renderer.scheduler,gpu,cc':'devtools.timeline,v8,blink.user_timing,renderer.scheduler',transferMode:'ReturnAsStream'});
            return;
        }
        const complete=new Promise(resolve=>session.once('Tracing.tracingComplete',resolve));
        await session.send('Tracing.end');
        const {stream}=await complete;
        const chunks=[];
        try{for(;;){
            const r=await session.send('IO.read',{handle:stream});chunks.push(Buffer.from(r.data,r.base64Encoded?'base64':'utf8'));
            if(r.eof)break;
        }}finally{await session.send('IO.close',{handle:stream});}
        await writeFile(file,Buffer.concat(chunks));
    };
    return {wake,trace,go:u=>page.goto(u,{waitUntil:'domcontentloaded'}), eval:(fn,...args)=>page.evaluate('('+fn+')(...'+JSON.stringify(args)+')'),
        shot:async()=>Buffer.from((await session.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64')};
}
async function iphone(connectCleanup) {
    const request=async(path,body,method=body?'POST':'GET')=>{
        const res=await fetch(wd+path,{method,headers:{'Content-Type':'application/json'},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(120000)});
        const {value}=await res.json(); if(!res.ok || value?.error) throw Error(['WebDriver',res.status,value?.error,value?.message].filter(Boolean).join(' '));return value;
    };
    const connected=await request('/session',{capabilities:{alwaysMatch:{
        browserName:'Safari',platformName:'iOS','safari:useSimulator':false,...(env.IOS_UDID?{'safari:deviceUDID':env.IOS_UDID}:{})}}});
    const id=connected.sessionId;
    if(capacity)console.log('Safari session',id,connected.capabilities?.browserVersion,connected.capabilities?.['safari:deviceUDID']);
    const send=(path,body,method)=>request('/session/'+id+path,body,method);
    connectCleanup.push(()=>send('',undefined,'DELETE').catch(e=>{if(!/WebDriver 404/.test(e.message))throw e;}));
    await send('/timeouts',{script:110000,pageLoad:90000});
    const evaluate=async(fn,...args)=>{
        const result=await send('/execute/async',{script:'const done=arguments[arguments.length-1];Promise.resolve().then(()=>('+fn+')(...arguments[0])).then(v=>done({value:v??null}),e=>done({error:String(e.message||e),stack:e.stack}));',args:[args]});
        if(result.error)throw Error(result.error+' '+result.stack);return result.value;
    };
    let lastGesture=0;
    async function keepAwake(){
        if(env.IOS_AUTOLOCK_NEVER==='1'||Date.now()-lastGesture<18000)return;
        await evaluate(()=>{
            if(document.querySelector('#device-activity'))return;
            const key=document.createElement('button');key.id='device-activity';key.ariaLabel='Device measurement activity';
            key.style.cssText='position:fixed;top:14px;left:45%;width:18px;height:18px;opacity:.01;z-index:2147483647';
            for(const type of ['pointerdown','pointerup','touchstart','touchend','click'])key.addEventListener(type,e=>e.stopPropagation());
            document.body.append(key);
        });
        try{
            const element=await send('/element',{using:'css selector',value:'#device-activity'});
            await send('/element/'+Object.values(element)[0]+'/click',{});
            lastGesture=Date.now();
        }finally{await evaluate(()=>document.querySelector('#device-activity')?.remove());}
    }
    return {go:url=>send('/url',{url}),eval:evaluate,keepAwake,
        landscape:async()=>{
            if(await evaluate(()=>innerWidth>innerHeight))return;
            try{await send('/orientation',{orientation:'LANDSCAPE'});}catch(e){console.error('iPhone orientation command:',e.message);}
            if(await evaluate(()=>innerWidth>innerHeight))return;
            const result=await evaluate(async()=>{try{await screen.orientation.lock('landscape');return 'applied';}catch(e){return [String(e),innerWidth,innerHeight,window.orientation,navigator.userAgent];}});
            console.log('iPhone orientation lock:',result);
            await waitFor(()=>evaluate(()=>innerWidth>innerHeight),'landscape viewport',flightCheck?5000:1800000);
        },shot:async()=>Buffer.from(await send('/screenshot'),'base64'),
        async wake(){
            if(await evaluate(()=>deviceProbe.requestLock()))return;
            if(capacity){
                // HTTP iOS Safari has no Screen Wake Lock API. A muted inline
                // video keeps the display active during long WebDriver runs.
                const active=await evaluate(async()=>{
                    let video=document.getElementById('probe-awake-video');
                    if(!video){
                        video=document.createElement('video');video.id='probe-awake-video';
                        video.muted=true;video.playsInline=true;video.loop=true;video.autoplay=true;
                        video.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;pointer-events:none;z-index:2147483647';
                        video.src='/output/playtest/devices/probe-awake.mp4';
                        document.body.append(video);
                    }
                    try{await video.play();return !video.paused;}catch{return false;}
                });
                if(active){await keepAwake();return;}
            }
            // HTTP Safari has no Wake Lock API. Try a trusted click on the title once;
            // subsequent checks use the active WebDriver session and visibility heartbeat.
            if(await evaluate(()=>!navigator.wakeLock && deviceProbe.triedGesture))return;
            await evaluate(()=>{
                deviceProbe.triedGesture=true;
                const button=document.createElement('button');button.id='probe-wake';button.textContent='Keep screen awake';
                button.style.cssText='position:fixed;top:0;left:50%;z-index:2147483647';
                button.onclick=()=>{deviceProbe.gestureLock=deviceProbe.requestLock();button.remove();};document.body.append(button);
            });
            const element=await send('/element',{using:'css selector',value:'#probe-wake'});
            await send('/element/'+Object.values(element)[0]+'/click',{});
            await evaluate(async()=>{await deviceProbe.gestureLock;document.querySelector('#probe-wake')?.remove();});
        }};
}

// Run inside the device. Freeze only for staging and the comparison screenshot.
async function stage(scene,seed) {
    const api=window.__VOID_PRIVATEER__, {seededRandom}=await import('/src/game/random.js');
    const T=await import('three'),{LOCATIONS}=await import('/src/game/data.js');
    const rng=seededRandom(seed);
    Math.random=rng;
    if(scene==='concourse'){
        const {createNewSave,saveGame}=await import('/src/game/save.js');
        saveGame(createNewSave(seed,{tutorial:false}));await api.resume();
    }else{
        // startArena doesn't accept a world seed. Override only its default save-seed expression.
        const realNow=Date.now;
        Date.now=function(){
            if(new Error().stack.includes('/game/save.js')){
                Date.now=realNow;Math.random=()=>{Math.random=rng;return 0;};return seed;
            }return realNow();
        };
        try{await api.startArena('open','free-flight');}finally{Date.now=realNow;}
    }
    const rt=api.getRuntime();
    if(!rt)throw Error('Flight startup failed: '+(deviceProbe.lastError??document.body.innerText.slice(-1200)));
    const p=rt.save.player;
    if(rt.save.world.seed!==seed)throw Error('World seed mismatch: '+rt.save.world.seed);
    rt.audio.setVolumes(0,0,0);
    if(scene==='concourse'){await rt.ui.prepareDockView();return;}
    cancelAnimationFrame(rt.frameId);rt.frameId=0;
    rt.clearTransientSpace();rt.save.world.time=100;rt.entityCounter=0;rt.projectileCounter=0;
    Math.random=seededRandom(seed);
    const site=scene.startsWith('pale')?'pale-rings':{shardbelt:'shardbelt-heart',thunderhead:'thunderhead-deck',veil:'the-veil'}[scene];
    Object.assign(rt.arena,{site,environment:'open',scenario:scene==='dogfight'?'1v3':'free-flight',testMode:'performance'});
    rt.setupArena(rt.arena,false);
    const face=(from,to)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(
        new T.Vector3(...from),new T.Vector3(...to),new T.Vector3(0,1,0))).toArray();
    if(['lowpass','rockface','foundry','salvage','carrier','parked'].includes(scene)){
        const {surfacePose}=await import('/tools/playtest/location-review/device-surfaces.js');
        deviceProbe.surface=await surfacePose(rt,scene);
    }
    if(scene==='open'){
        // Centre the first high-quality sky cloud even on builds that omit that layer.
        const phi=seededRandom(seed+':nebula')()*2*Math.PI;
        p.rotation=face([0,0,0],[.6*Math.cos(phi),.8,.6*Math.sin(phi)]);
    }
    if(scene==='station'){
        const {stationModelOffsetZ,stationVisualSurfaceRadius}=await import('/src/game/stationTraffic.js');
        await rt.renderer.ensureStationModels(p.systemId,'helix');p.position=[...LOCATIONS.helix.position];
        p.position[2]+=stationModelOffsetZ('helix')+stationVisualSurfaceRadius('helix')+300;p.rotation=[0,0,0,1];
    }
    if(scene==='thunderhead'||scene==='veil'){
        const {makeCamera}=await import('/tools/playtest/location-review/'+(scene==='veil'?'veil':'thunderhead')+'.js');
        (await makeCamera(rt))(scene==='veil'?'murk':'canyon');
    }
    if(scene.startsWith('azure')){
        const {radius,position}=LOCATIONS.azure;
        const tilt=rt.renderer.azureRingSurface.quaternion;
        const world=(x,y,z)=>new T.Vector3(x,y,z).multiplyScalar(radius).applyQuaternion(tilt).add(new T.Vector3(...position));
        const [eye,aim]={
            azureabove:[world(3.35,0,1.35),world(.68,0,0)],
            azureedge:[world(3.3,0,.025),world(1.8,0,0)],
            azurecross:[world(1.732,0,0),world(1.725,.06,-.013)],
        }[scene];
        const up=new T.Vector3(0,0,1).applyQuaternion(tilt);
        p.position=eye.toArray();
        p.rotation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,aim,up)).toArray();
        if(scene==='azureedge'){
            // Keep two real hulls available for the frozen front/back depth check.
            const forward=aim.sub(eye).normalize(),right=new T.Vector3().crossVectors(forward,up).normalize();
            for(const [range,offset,height] of [[120,-35,0],[2200,380,-365]]){
                const pos=eye.clone().addScaledVector(forward,range).addScaledVector(right,offset).addScaledVector(up,height);
                const ship=height===0?rt.spawnShip('trader',pos.toArray(),undefined,undefined,undefined,{hullId:'lancer'})
                    :rt.spawnCapitalShip('drover',pos.toArray());
                ship.poweredDown=true;ship.velocity.fill(0);ship.rotation=[...p.rotation];
            }
        }
        deviceProbe.crossNormal=up.toArray();
    }
    if(scene.startsWith('pale')){
        const {makeCamera}=await import('/tools/playtest/location-review/pale-rings.js');
        (await makeCamera(rt))({paleabove:'surface-3km',paleedge:'inside-along',palecross:'fragment-crossing'}[scene]);
        deviceProbe.crossNormal=[0,1,0];
    }
    if(scene==='dogfight'){
        if(rt.ships.length!==3)throw Error('Expected three Arena opponents');
        rt.ships.forEach((s,i)=>{s.position=[(i-1)*65,(i-1)*9,-230-i*20];s.velocity.fill(0);s.rotation=face(s.position,p.position);});
    }
    if(scene==='breakup'){
        const ship=rt.spawnCapitalShip('caravan',[0,0,-290]);
        ship.rotation=new T.Quaternion().setFromEuler(new T.Euler(.12,1.05,.08)).toArray();
        ship.velocity.fill(0);ship.poweredDown=true;deviceProbe.capital=ship;
    }
    for(const ship of rt.ships)rt.renderer.ensureGlbShipModel(ship.variant);
    await Promise.all(rt.renderer.glbShipLoading.values());await rt.renderer.chartedSurfacesReady;
    p.throttle=0;p.velocity.fill(0);p.angularVelocity.fill(0);p.hull=1e7;
    if(/^(hyperdrive|gatecrossing|gateapproach|gateidle|gateentry)(base)?$/.test(scene)){
        const {stageTransit}=await import('/tools/playtest/location-review/transit.js');
        await stageTransit(rt,scene);
    }
    rt.updateActiveInstance(true);rt.resetPlayerInterpolation(true);rt.snapshotInterpolationState();
    rt.syncRender(0,performance.now());deviceProbe.position=[...p.position];deviceProbe.rotation=[...p.rotation];
    const track=deviceProbe.surface?.track??deviceProbe.crossNormal;
    if(scene.endsWith('cross') || scene==='lowpass'){
        // Move along the sampled path and restore its midpoint for paired screenshots.
        const update=rt.updateSimulation;
        let time=0;
        rt.updateSimulation=function(dt,...args){
            update.call(this,dt,...args);
            time+=dt;
            const offset=scene==='lowpass'?350*Math.sin(time*.24):100*Math.sin(time*.7);
            for(let axis=0;axis<3;axis++)p.position[axis]=deviceProbe.position[axis]+offset*track[axis];
        };
    }
    rt.lastFrame=performance.now();rt.frameId=requestAnimationFrame(rt.frame);
}

async function measure(scene) {
    const api=__VOID_PRIVATEER__,rt=api.getRuntime(),dock=scene==='concourse'?rt.ui.concourseShip:null;
    const renderer=dock||rt.renderer,canvas=renderer.canvas, dockFrames=[],events=[];
    const handle=await api.startPerformanceCapture({maxFrames:3000});
    const start=performance.now(), original=dock?.render;
    deviceProbe.wasHidden=document.hidden;
    const beforeShots=rt.projectileCounter, shooters=new Set(),origFire=rt.fireNpcGun;
    if(scene==='dogfight')rt.fireNpcGun=function(ship,...args){
        const previous=this.projectileCounter,energy=ship.energy,result=origFire.call(this,ship,...args);
        if(energy>ship.energy || previous!==this.projectileCounter)shooters.add(ship.id);
        return result;
    };
    if(dock)dock.render=function(...args){
        const t=performance.now(),n=this.renderCount;
        const result=original.apply(this,args);
        if(this.renderCount!==n)dockFrames.push({atMs:t-start,jsMs:performance.now()-t});
        return result;
    };
    try{
        if(scene==='breakup'){
            await new Promise(r=>setTimeout(r,1000));const s=deviceProbe.capital;
            events.push({atMs:performance.now()-start,event:'destroyShip'});
            rt.destroyShip(s,'environment');
            if(!rt.renderer.effects.some(e=>e.combatWreck) && !rt.coverSections.length)throw Error('No breakup sections');
        }
        await new Promise(r=>setTimeout(r,Math.max(0,10000-(performance.now()-start))));
    }finally{if(dock)delete dock.render;if(scene==='dogfight')delete rt.fireNpcGun;}
    const report=handle.stop(),phase=dock?'docked':'normal-flight';
    if(deviceProbe.wasHidden || document.hidden || innerWidth<=innerHeight)throw Error('Capture interrupted by visibility or orientation');
    const count=Math.max(...report.frames.map(f=>f.projectiles),0);
    if(scene==='dogfight' && shooters.size<2)throw Error('Only '+shooters.size+' opponents fired during capture');
    const intervals=dock?dockFrames.slice(1).map((f,i)=>({...f,interval:dockFrames[i+1].atMs-dockFrames[i].atMs})):
        report.frames.filter(f=>f.phase===phase && !f.transition && f.renderIntervalMs!=null).map(f=>({...f,interval:f.renderIntervalMs}));
    if(intervals.length<2 || intervals.at(-1).atMs-intervals[0].atMs<8500)throw Error('Incomplete '+phase+' timing span: '+JSON.stringify({
        intervals:intervals.length,first:intervals[0]?.atMs,last:intervals.at(-1)?.atMs,phases:report.phases,
        frameError:deviceProbe.frameError,at:rt.frameErrorAt,world:rt.save.world.time,position:rt.save.player.position}));
    const last=report.frames.at(-1),mem=performance.memory,rect=canvas.getBoundingClientRect();
    return {device:report.device,startedAt:report.startedAt,phase,events,intervals:intervals.map(f=>f.interval),
        js:phase==='docked'?dockFrames.map(f=>f.jsMs):report.frames.filter(f=>f.phase===phase).map(f=>f.jsMs),
        longFrames:intervals.filter(f=>f.interval>50).map(f=>({atMs:f.atMs,ms:f.interval,jsMs:f.jsMs,ships:f.ships,projectiles:f.projectiles})),
        phases:report.phases,viewport:[innerWidth,innerHeight],canvas:[canvas.width,canvas.height],canvasCss:[rect.width,rect.height],
        dpr:devicePixelRatio,sceneQuality:dock?null:last.sceneQuality,qualityScale:dock?null:last.qualityScale,
        dockPixelScale:dock?Number(canvas.dataset.pixelScale):null,flightRenderer:{sceneQuality:last.sceneQuality,qualityScale:last.qualityScale},
        powerMode:last.powerMode,worldSeed:rt.save.world.seed,activeInstance:last.activeInstanceId,shots:rt.projectileCounter-beforeShots,maxProjectiles:count,shooters:[...shooters],
        heap:mem?{used:mem.usedJSHeapSize,total:mem.totalJSHeapSize,limit:mem.jsHeapSizeLimit}:null,
        wakeLock:{held:deviceProbe.lock?.released===false,error:deviceProbe.lockError,secureContext:isSecureContext},
        renderStates:dock?[canvas.width+'/'+canvas.height+'/concourse/'+canvas.dataset.pixelScale]:[...new Set(report.frames.map(f=>[f.width,f.height,f.sceneQuality,f.qualityScale].join('/')))]};
}

export function comparisonPose(scene) {
    const rt=__VOID_PRIVATEER__.getRuntime(),p=rt.save.player;
    let cam=rt.renderer.camera;
    if(scene==='concourse'){
        const dock=rt.ui.concourseShip;dock.stop();dock.resetPose();dock.render();cam=dock.renderCamera;
    }else{
        cancelAnimationFrame(rt.frameId);rt.frameId=0;
        p.position=[...deviceProbe.position];p.rotation=[...deviceProbe.rotation];p.velocity.fill(0);p.angularVelocity.fill(0);
        if(scene==='salvage'){
            const {subject,subjectRotation}=deviceProbe.surface;
            const entry=rt.renderer.wreckRenderEntries.find(e=>e.node.id===subject);
            entry.rotation.splice(0,3,...subjectRotation);
            // A positive visual tick republishes the instanced matrix.
            rt.renderer.updateWreckNodeInstances(Number.EPSILON);
        }
        if(scene.startsWith('azure')||scene.startsWith('pale')){
            rt.renderer.skyTime=100;rt.save.world.time=100;
        }
        rt.shakeStrength=0;rt.resetPlayerInterpolation(true);rt.snapshotInterpolationState();rt.syncRender(0,performance.now());
    }
    const dock=rt.ui.concourseShip;
    const dockView=scene==='concourse'?{ship:p.shipId,paint:p.shipPaints?.[p.shipId]??'original',
        phase:dock.phase,sceneClass:document.querySelector('.station-scene')?.className,
        pointers:[...document.querySelectorAll('.scene-pointers .scene-pointer')].map(e=>{
            const b=e.getBoundingClientRect();return {text:e.querySelector('b')?.textContent,
                left:b.left,top:b.top,width:b.width,height:b.height,display:getComputedStyle(e).display};
        })}:undefined;
    return {position:cam.position.toArray(),quaternion:cam.quaternion.toArray(),fov:cam.fov??null,dockView};
}

export async function stageAction(scene,seed,forScreenshot){
    const rt=__VOID_PRIVATEER__.getRuntime(),{seededRandom}=await import('/src/game/random.js');
    cancelAnimationFrame(rt.frameId);rt.frameId=0;rt.clearTransientSpace();rt.save.world.time=100;
    rt.entityCounter=0;rt.projectileCounter=0;Math.random=seededRandom(seed);
    rt.setupArena(rt.arena,false);
    const p=rt.save.player;p.throttle=0;p.velocity.fill(0);p.angularVelocity.fill(0);p.hull=1e7;
    if(scene==='breakup'){
        const s=rt.spawnCapitalShip('caravan',[0,0,-290]),T=await import('three');
        s.rotation=new T.Quaternion().setFromEuler(new T.Euler(.12,1.05,.08)).toArray();
        s.velocity.fill(0);s.poweredDown=true;rt.snapshotInterpolationState();rt.syncRender(0,performance.now());
        rt.destroyShip(s,'environment');
    }else{
        const T=await import('three');
        rt.ships.forEach((s,i)=>{s.position=[(i-1)*65,(i-1)*9,-230-i*20];s.velocity.fill(0);
            s.rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),new T.Vector3(...s.position).negate().normalize()).toArray();});
    }
    if(!forScreenshot){
        rt.snapshotInterpolationState();rt.syncRender(0,performance.now());
        rt.lastFrame=performance.now();rt.frameId=requestAnimationFrame(rt.frame);return;
    }
    const steps=scene==='breakup'?168:90;
    for(let i=0;i<steps;i++){
        rt.updateSimulation(1/60,{});
        if(i%2===1){rt.renderer.updateWorldVisuals();rt.syncRender(1/30,performance.now());}
    }
}

export async function task(device,fn,...args){
    if(capacity)await device.keepAwake?.();
    // Poll a short command during loading and capture so the Safari automation session stays active.
    await device.eval((source,params)=>{
        deviceProbe.job={done:false};
        Promise.resolve().then(()=>Function('return ('+source+')')()(...params)).then(
            result=>{deviceProbe.job={done:true,result:result??null};},
            e=>{deviceProbe.job={done:true,error:String(e.message||e)+' '+e.stack};});
    },String(fn),args);
    await waitFor(async()=>{
        if(flightCheck)await device.keepAwake?.();
        const status=await device.eval(()=>({done:deviceProbe.job.done,error:deviceProbe.job.error,
            portrait:innerHeight>=innerWidth,hidden:document.hidden}));
        if(status.portrait)throw Error('Portrait viewport: rotate the phone to landscape.');
        if(status.hidden)throw Error('Test page is hidden');
        if(status.error)throw Error(status.error);
        return status.done;
    },fn.name,flightCheck?360000:110000);
    return device.eval(()=>deviceProbe.job.result);
}
// Safari can report a healthy WebGL context yet return black for every
// draw, even outside the game. Fail before timing instead of counting those
// frames. Run only on test pages, before loading flight or the station.
export function checkDeviceGraphics() {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=2;
    const gl=canvas.getContext('webgl2',{depth:false,antialias:false});
    if(!gl)throw Error('WebGL2 unavailable on the device');
    try{
        const pixel=new Uint8Array(4);
        gl.clearColor(1,.5,.25,1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        if(gl.isContextLost() || pixel[0]!==255 || Math.abs(pixel[1]-128)>1 ||
            Math.abs(pixel[2]-64)>1 || pixel[3]!==255)
            throw Error('Invalid WebGL clear before measurement ('+pixel.join(',')+'). Check the display and browser.');
    }finally{gl.getExtension('WEBGL_lose_context')?.loseContext();}
}

export async function prepare(device,name,scene,url){
    if(name==='pixel')device.wake();
    await device.go(url+'?scene='+scene);
    await waitFor(()=>device.eval(()=>!!window.__VOID_PRIVATEER__),'game entry');
    if(capacity&&name==='iphone')await device.landscape?.();
    if(!await device.eval(()=>innerWidth>innerHeight))throw Error('Portrait viewport: rotate '+name+' to landscape.');
    if(name==='iphone')await device.wake();
    await task(device,stage,scene,seed);
    await waitFor(()=>device.eval(scene=>{
        const rt=__VOID_PRIVATEER__.getRuntime();
        if(innerWidth<=innerHeight)throw Error('Portrait viewport: rotate the phone to landscape.');
        if(document.hidden)throw Error('Test page is hidden');
        return rt?.flightPrepared && document.querySelector('#loading-screen')?.classList.contains('is-hidden') &&
            (scene!=='concourse'||(rt.ui.concourseShip?.model && (rt.ui.helixRoom?.roomKey==='concourse'||rt.ui.concourseShip.renderCount>0) &&
              !rt.ui.concourseArrivalPending && rt.ui.concourseShip.phase==='idle'));
    },scene),'scene ready');
}
async function capture(device,name,scene,url){
    await prepare(device,name,scene,url);
    const until=Date.now()+15000;
    await waitFor(async()=>{if(!await device.eval(()=>!document.hidden && innerWidth>innerHeight))throw Error('Lost visible landscape page');return Date.now()>=until;},'warmup',20000);
    await device.wake();
    if(scene==='dogfight')await device.eval(stageAction,scene,seed,false);
    if(scene!=='concourse')await device.eval(()=>{
        const rt=__VOID_PRIVATEER__.getRuntime();
        if(rt.ui.isModalOpen)document.querySelector('[data-ui-command="resume-flight"]')?.click();
        if(rt.ui.isModalOpen)throw Error('A modal still covers the staged flight.');
    });
    const data=await task(device,measure,scene);
    if(scene==='dogfight'||scene==='breakup')await task(device,stageAction,scene,seed,true);
    const pose=await device.eval(comparisonPose,scene);
    const image=name+'-'+scene+'.png';
    await writeFile(join(runDir,image),await device.shot());
    const timing=summarizeFrames(data.intervals,data.js);
    timing.framesOver33ms=data.intervals.filter(ms=>ms>33).length;
    const row={name,scene,runId,revision,seed,image,pose,timing,...data};
    await writeFile(join(runDir,name+'-'+scene+'.json'),JSON.stringify(row));
    console.log(name,scene,timing.averageFps+' fps, p95 '+timing.p95Ms+' ms, worst '+timing.worstMs+' ms');
}

async function publish(){
    for(const id of scenes)if(transitLabels[id])labels[id]=transitLabels[id];
    const rows=[];
    for(const file of await readdir(runDir)){
        if(!/^(pixel|iphone)-[a-z]+\.json$/.test(file))continue;
        const row=JSON.parse(await readFile(join(runDir,file),'utf8'));
        if(row.seed!==seed||row.revision!==revision)throw Error('RUN_ID contains an incompatible capture');
        const {js,intervals,...summary}=row;
        rows.push({...summary,image:runId+'/'+row.image,report:runId+'/'+file});
    }
    const poseErrors=[];
    for(const scene of Object.keys(labels)){
        const pair=rows.filter(r=>r.scene===scene);
        if(pair.length!==2)continue;
        const [a,b]=pair.map(r=>r.pose);
        if(Math.hypot(...a.position.map((v,i)=>v-b.position[i]))>1e-4 ||
            Math.abs((a.fov??0)-(b.fov??0))>1e-4 ||
            1-Math.abs(a.quaternion.reduce((v,q,i)=>v+q*b.quaternion[i],0))>1e-6)poseErrors.push(scene);
    }
    const expected=Object.keys(labels).length*2;
    await writeFile(join(root,'baseline.json'),JSON.stringify({runId,seed,revision,complete:rows.length===expected&&!poseErrors.length,
        poseErrors,notes:'10 s live render submissions. Concourse counts its own renderer. Threshold counts are strict >33/50/100 ms. Flight JS is per animation callback; concourse JS is per draw.',rows},null,2));
    const cell=(name,scene)=>{
        const r=rows.find(row=>row.scene===scene && row.name===name);if(!r)return '<td>Awaiting capture</td>';
        const t=r.timing;
        return '<td><a href="'+r.image+'"><img style="aspect-ratio:'+r.viewport.join('/')+';object-fit:cover;object-position:'+
            (name==='iphone'?'bottom':'top')+'" src="'+r.image+'" alt="'+deviceNames[name]+' '+labels[scene]+'"></a>'+
            '<meter min="0" max="60" value="'+t.averageFps+'" aria-label="Rendered frames per second"></meter> <strong>'+t.averageFps+' fps</strong> · median '+t.medianMs+' · p95 '+t.p95Ms+' · p99 '+t.p99Ms+' · worst '+t.worstMs+' ms<br>'+
            '&gt;33 / 50 / 100 ms: '+[t.framesOver33ms,t.framesOver50ms,t.framesOver100ms].join(' / ')+' · JS '+t.averageJsWorkMs+' ms<br>'+
            r.canvas.join('×')+' px · '+r.viewport.join('×')+' CSS · DPR '+r.dpr+' · '+(r.sceneQuality??'concourse renderer')+' · '+r.powerMode+
            ' · <a href="'+r.report+'">JSON</a></td>';
    };
    await writeFile(join(root,'baseline.html'),'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Voidrunner device baseline</title>'+
        '<style>body{font:16px/1.5 system-ui;background:#10151d;color:#eef3fb;margin:2vw}table{border-collapse:collapse;width:100%;table-layout:fixed}td,th{padding:.5rem;text-align:left;vertical-align:top}img{width:100%;display:block;margin-bottom:.5rem}th{background:#263345}a{color:#8ed6ff}h2{font-size:1.15rem}</style>'+
        '<h1>Voidrunner device baseline</h1><p>Seed '+seed+' · '+revision.slice(0,8)+' · '+rows.length+' of '+expected+' captures. Each timing window is 10 seconds. Long-frame counts use strict thresholds. The concourse measures its animated ship renderer.</p>'+
        Object.entries(labels).map(([scene,title])=>'<h2 id="'+scene+'">'+title+(poseErrors.includes(scene)?' · camera mismatch':'')+'</h2><table><tr><th>Pixel 8a · Chrome</th><th>iPhone 11 · Safari</th></tr><tr>'+cell('pixel',scene)+cell('iphone',scene)+'</tr></table>').join(''));
    if(poseErrors.length)throw Error('Screenshot camera poses differ: '+poseErrors.join(', '));
}

async function runDevice(name,url){
    let release=[];
    const connect=async()=>{
        if(name==='pixel')return pixel(release,url);
        if(env.WAIT_FOR_UNLOCK!=='1'){
            try { return await iphone(release); }
            catch(error) {
                if(!/session not created.*(timed out while connecting|Remote Automation is turned off)/i.test(error.message))throw error;
                await sleep(2000);
                return iphone(release);
            }
        }
        let previousError;
        return waitFor(async()=>{
            try{const connected=await iphone(release);console.log('iPhone WebDriver connected');return connected;}
            catch(e){if(!/device is locked|Remote Automation is turned off|timed out while connecting|Safari instance|could not establish|could not connect to device/i.test(e.message))throw e;
                if(previousError!==e.message){console.log('Waiting for Safari:',e.message);previousError=e.message;}
                await sleep(2500);return false;}
        },'iPhone unlock',1800000);
    };
    try{
        let device=await connect();
        if(capacity){
            const { runCapacity }=await import('./device-capacity.mjs');
            const reconnect=async()=>{
                await clean(release);release=[];device=await connect();return live;
            };
            const live={
                eval:(...args)=>device.eval(...args),shot:()=>device.shot(),wake:()=>device.wake(),
                ...(device.keepAwake?{keepAwake:()=>device.keepAwake()}:{}),
                ...(device.trace?{trace:(...args)=>device.trace(...args)}:{}),
                ...(device.landscape?{landscape:()=>device.landscape()}:{}),
                go:async next=>{
                    try{await device.go(next);}
                    catch(e){
                        if(!/invalid session|session.+(terminated|closed)|WebDriver (404|500)|no such window|disconnected/i.test(e.message))throw e;
                        await reconnect();await device.go(next);
                    }
                    if(flightCheck)await device.eval(checkDeviceGraphics);
                },
            };
            const runPanel=flightCheck&&env.VISIT==='1'?(await import('./device-visit.mjs')).runVisit:
                flightCheck?(await import('./device-flight-check.mjs')).runFlightCheck:runCapacity;
            await runPanel({device:live,name,scenes,url,prepare,stageAction,task,seed,runDir,revision,comparisonPose,reconnect});
            return;
        }
        for(const scene of scenes){
            console.log(name,'staging',scene);
            try{await capture(device,name,scene,url);}
            catch(e){
                if(stopping || /portrait|rotate.+landscape|keyguard/i.test(e.message))throw e;
                if(/hidden|visibility|invalid session|session.*(terminated|closed)|disconnected|lost visible|WebDriver (404|500)|no such window/i.test(e.message)){
                    console.error(name,'restoring session for',scene);await clean(release);release=[];
                    device=await connect();await capture(device,name,scene,url);continue;
                }
                process.exitCode=1;console.error(name,scene,e.message);
                await writeFile(join(runDir,'failed-'+name+'-'+scene+'.txt'),e.message);
                const evidence=await device.shot().catch(()=>null);
                if(evidence)await writeFile(join(runDir,'failed-'+name+'-'+scene+'.png'),evidence);
            }
        }
    }finally{await clean(release);}
}
async function run(){
    if(reportOnly){await publish();return;}
    await mkdir(runDir,{recursive:true});
    if(capacity&&devices.includes('iphone')){
        const video=join(root,'probe-awake.mp4');
        try{await readFile(video);}catch{
            execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=black:s=16x16:r=1:d=30',
                '-an','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',video]);
        }
    }
    const lan=env.LAN_IP || execFileSync('ipconfig',['getifaddr','en0'],{encoding:'utf8'}).trim();
    let entry=await readFile('index.html','utf8');
    if(capacity){
        const version=Date.now();
        entry=entry.replace('src="./src/main.js"','src="./src/main.js?device-capacity='+version+'"')
            .replace('"imports": {','"imports": { "./src/game/flightPerformancePin.js": "./src/game/flightPerformancePin.js?capture='+version+'",');
    }
    const imageProbe=env.LAUNCH_WINDOW==='1'?'('+trackLaunchImages+')();':'';
    // Keep Safari's trusted activity tap away from the top-centre radio log.
    // WebKit can deliver a delayed tap after removing the temporary button.
    if(flightCheck)entry=entry.replace('</head>','<style>#device-activity{left:23%!important;top:42%!important;touch-action:none}</style></head>');
    const fixture=entry.replace('<head>','<head><base href="/"><script>('+bootstrap+')();'+imageProbe+'</script>');
    await writeFile(join(runDir,'entry.html'),fixture);
    const path='/'+runDir+'/entry.html';
    const serverArgs=capacity?['-c',
        'import http.server,sys; http.server.ThreadingHTTPServer.request_queue_size=128; http.server.test(HandlerClass=http.server.SimpleHTTPRequestHandler,ServerClass=http.server.ThreadingHTTPServer,port=int(sys.argv[1]),bind="0.0.0.0",protocol="HTTP/1.1")',String(httpPort)]:
        ['-m','http.server',String(httpPort),'--bind','0.0.0.0'];
    if(capacity&&!flightCheck&&(env.EXTRA??env.CAPACITY_EXTRAS??'cold,dock,thermal,lighting').split(',').includes('lighting')){
        await service('http://127.0.0.1:4199/src/game/asteroidMaterials.js','python3',
            ['tools/playtest/probes/device-shadow-fixture.py',join(root,'shardbelt-field-shadows.patch'),'4199']);
    }
    await service('http://'+lan+':'+httpPort+path,'python3',serverArgs);
    if(devices.includes('iphone'))await service(wd+'/status','safaridriver',['-p','45321']);
    const results=await Promise.allSettled(devices.map(n=>runDevice(n,'http://'+(n==='pixel'?'127.0.0.1':lan)+':'+httpPort+path)));
    for(const [i,result] of results.entries())if(result.status==='rejected'){console.error(devices[i],result.reason);process.exitCode=1;}
    if(!capacity)await publish();
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try{await run();}finally{await clean(cleanup);}
}
