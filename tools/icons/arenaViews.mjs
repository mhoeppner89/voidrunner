// Bake each arena in the same 3D renderer used in flight. Run against a local
// checkout served with npm run serve 4180. No second renderer runs in the UI.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

// Local to each launch point, in degrees and world units
// [vertical FOV, yaw, pitch, roll, right, up, forward] or a location review
// [module, camera, time fraction] for staged views like a lightning strike.
const views = {
    'verge-lanes': [52, 14, -8, 15, 0, 120, 2410],
    'shattered-array': [66, 0, -5, 2],
    'mourning-carrier': [78, -13, 0, -36],
    'acheron-horizon': [24, 3, 1, -17],
    'redwake-belt': [65, -12, 7, 5],
    'foundry-lanes': [60, 5, -11, -6],
    'shardbelt-heart': [60, -7, -16, 10],
    'pale-rings': ['pale-rings', 'surface-3km'],
    'mourning-center': [74],
    'azure-dawn': [59, 12, -9, -18],
    'tern-basin': [60, -6, 0, 2, 0, 92, 155],
    'crucible': ['crucible', 'drill', .25],
    'keytail-wake': [54, -13, 1, 15, 0, 140, 540],
    'mourning-battleship': [61, 3, 0, 12],
    'shardbelt-chimney': [54, 21, 5, 10],
    'twinlift-drydock': ['drydock', 'exterior'],
    'outer-fork': [52, 0, 8, 4],
    'thunderhead-deck': ['thunderhead', 'strike', 0.751],
    'the-veil': ['veil', 'beacon'],
    'cinder-strait': [55, 0, 5, -8],
    'lockwheel': [87, 8, 1, 24],
    'the-kiln': [60, -5, 0, 12, 0, 250, 810],
    'wardline-minefield': ['minefield', 'drift'],
    'breaker-yard': [63, 1, 3, 21],
    'shardbelt-rim': [60, -16, -7, 17],
};

const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4180';
const out = resolve(process.env.VR_OUTPUT_DIR ?? 'art/dock/arenas');
const chrome = process.env.VR_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
await mkdir(out,{recursive:true});
const browser = await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,
    args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio',...(process.platform==='darwin'?['--use-angle=metal']:['--enable-unsafe-swiftshader'])]});
try {
    const page = await browser.newPage({viewport:{width:960,height:432},serviceWorkers:'block'});
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto(base+'/game.html?startup-probe=1&debug-shaders');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.startArena);
    const sites = await page.evaluate(async()=>{
        const {GameSession}=await import('/src/game/game.js');
        const {RUN_WAVES}=await import('/src/game/arenaRun.js');
        // Skip combat shader warmup in the disposable capture session.
        GameSession.prototype.prepareFlightScene=async function(){this.flightPrepared=true;};
        const api=window.__VOID_PRIVATEER__;
        await api.startArena('open','free-flight');
        const session=api.getRuntime();
        cancelAnimationFrame(session.frameId);
        session.audio.setVolumes(0,0);
        session.renderer.setQualityMode('high');
        session.renderer.setQualityScale(1);
        return RUN_WAVES.map(w=>w.site);
    });
    for (const [index,id] of sites.entries()) {
        if(process.argv.length>2&&!process.argv.slice(2).includes(id))continue;
        const frame=await page.evaluate(async ({id,view})=>{
            const {ARENA_SITES}=await import('/src/game/arenaSites.js');
            const T=await import('/vendor/three.module.min.js');
            const s=window.__VOID_PRIVATEER__.getRuntime(), r=s.renderer;
            s.clearTransientSpace();
            s.setupArena({site:id,environment:ARENA_SITES[id].environment,scenario:'free-flight',testMode:'review'},false);
            s.updateActiveInstance(true);
            const player=s.save.player;
            s.ships.length=0;
            s.snapshotInterpolationState();
            r.setCockpitVisible(false);
            s.syncRender(0,performance.now());
            await Promise.all([r.chartedSurfacesReady,r.thunderhead?.paintReady,...(r.worldTextureLoads??[]),...(r.stationModelLoads?.values()??[])]);
            await new Promise(done=>setTimeout(done,240));
            const origin=new T.Vector3(...player.position);
            const base=new T.Quaternion(...player.rotation);
            if(typeof view[0]==='string'){
                const [module,name,fraction=0]=view;
                r.camera.fov=74;
                r.camera.updateProjectionMatrix();
                const {makeCamera}=await import('/tools/playtest/location-review/'+module+'.js');
                const shoot=await makeCamera(s);
                shoot(name,name,fraction);
            } else {
                const [fov,yaw=0,pitch=0,roll=0,right=0,up=0,forward=0]=view;
                const rad=Math.PI/180;
                new T.Vector3(right,up,-forward).applyQuaternion(base).add(origin).toArray(player.position);
                base.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch*rad,-yaw*rad,roll*rad,'YXZ'))).toArray(player.rotation);
                r.camera.fov=fov;
                r.camera.updateProjectionMatrix();
                s.snapshotInterpolationState();
                s.syncRender(0,performance.now());
            }
            // Copy before WebGL releases the back buffer. Downsample once for
            // antialiasing and keep this a single small image on phones.
            const plate=document.createElement('canvas');
            plate.width=720;
            plate.height=324;
            const ctx=plate.getContext('2d',{alpha:false});
            ctx.imageSmoothingQuality='high';
            ctx.filter='contrast(108%) saturate(112%)';
            ctx.drawImage(r.renderer.domElement,0,0,plate.width,plate.height);
            return plate.toDataURL('image/webp',.85);
        },{id,view:views[id]});
        if(errors.length)throw Error(id+' '+errors.join('\n'));
        await writeFile(resolve(out,id+'.webp'),Buffer.from(frame.split(',')[1],'base64'));
        console.log(index+1,id);
    }
} finally { await browser.close(); }
