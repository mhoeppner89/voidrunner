// Compare a settled career station during a subpixel approach. Pause simulation
// and exclude sky, traffic and HUD so their intended animation cannot count.
import {chromium, devices, webkit} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {once} from 'node:events';

const label = process.env.LABEL ?? 'current';
const out = join('output/station-flicker', label);
await mkdir(out, {recursive:true});
const profile = await mkdtemp(join(tmpdir(), 'vr-station-flicker-'));
let chrome;
let browser;
try {
    let page;
    if (process.env.VR_PROFILES === 'iphone') {
        browser = await webkit.launch();
        page = await browser.newPage(devices['iPhone 13 landscape']);
    } else {
        chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
            '--headless=new','--no-sandbox','--disable-gpu-sandbox','--disable-gpu',
            '--enable-unsafe-swiftshader','--remote-debugging-port=0','--mute-audio',
            '--user-data-dir=' + profile,'about:blank',
        ], {cwd:'/Users/mhoeppner/Desktop/Voidrunner', stdio:['ignore','ignore','pipe']});
        let endpoint;
        for await (const line of chrome.stderr.iterator({destroyOnReturn:false})) {
            endpoint = line.toString().match(/DevTools listening on (ws:\/\/\S+)/)?.[1];
            if (endpoint) break;
        }
        browser = await chromium.connectOverCDP(endpoint);
        page = await browser.contexts()[0].newPage();
        await page.setViewportSize({width:640,height:400});
    }
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', message => {
        if (message.type() === 'error' && /WebGL|shader/i.test(message.text())) errors.push(message.text());
    });
    await page.addInitScript(() => {
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0}));
    });
    if (process.env.NO_CLIP_CONTROL) await page.addInitScript(() => {
        const get = WebGL2RenderingContext.prototype.getExtension;
        WebGL2RenderingContext.prototype.getExtension = function(name) {
            return name === 'EXT_clip_control' ? null : get.call(this,name);
        };
    });
    await page.goto((process.env.VR_BASE_URL ?? 'http://127.0.0.1:4628') + '/game.html?debug-shaders');
    await page.locator('[data-ui-command="new"]').click();
    await page.locator('[data-ui-command="skip-new-career"]').click();
    await page.waitForFunction(() => window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared, null, {timeout:120000});
    const stations = await page.evaluate(async () => {
        const {LOCATIONS} = await import('/src/game/data.js');
        const r = __VOID_PRIVATEER__.getRuntime();
        await __VOID_PRIVATEER__.launch();
        cancelAnimationFrame(r.frameId);
        r.ui.cancelVesperLaunchTransition();
        r.renderer.worldSeed = 4242;
        return Object.values(LOCATIONS).filter(l => l.kind === 'station')
            .sort((a,b) => a.systemId.localeCompare(b.systemId));
    });
    const report = [];
    for (const station of stations) {
        if (process.env.VR_STATIONS && !process.env.VR_STATIONS.split(',').includes(station.id)) continue;
        const captures = await page.evaluate(async ({station, near}) => {
            const T = await import('three');
            const rt = __VOID_PRIVATEER__.getRuntime(), r = rt.renderer, camera = r.camera;
            rt.save.player.systemId = station.systemId;
            if (r.systemId !== station.systemId) r.setSystem(station.systemId);
            await r.ensureStationModels(station.systemId, station.id);
            const root = r.locationMeshes.get(station.id);
            const model = root.getObjectByName('station-' + station.id);
            if (!model) throw Error('Missing streamed model ' + station.id);
            for (const n of r.scene.children) n.visible = n.isLight || n === r.locationRoot || n === camera;
            for (const n of r.locationRoot.children) n.visible = n === root;
            camera.children.forEach(n => n.visible = false);
            // Blackglass station is on a moon. Exclude the terrain from the mask.
            for (const n of root.children) n.visible = n === model;
            r.renderer.setClearColor(0x00ff00,1);
            r.scene.background = null;
            root.updateWorldMatrix(true,true);
            const center = model.getWorldPosition(new T.Vector3());
            const direction = new T.Vector3(.47,.56,1).normalize().applyQuaternion(model.getWorldQuaternion(new T.Quaternion()));
            const box = new T.Box3().setFromObject(model);
            const size = box.getSize(new T.Vector3()).length();
            const ray = new T.Raycaster(center.clone().addScaledVector(direction,size),direction.clone().negate());
            const hit = ray.intersectObject(model,true)[0];
            const surface = hit?.point ?? center;
            const canvas = r.renderer.domElement;
            r.renderer.setPixelRatio(1);
            r.renderer.setSize(480,300,false);
            camera.aspect = 480/300;
            if (near) camera.near = Number(near);
            camera.updateProjectionMatrix();
            const strip = document.createElement('canvas');
            strip.width=480*8; strip.height=300;
            const ctx = strip.getContext('2d',{willReadFrequently:true});
            root.visible = false;
            r.renderPixelScene();
            ctx.drawImage(canvas,0,0);
            const bg = ctx.getImageData(0,0,1,1).data;
            root.visible = true;
            const results = [];
            for (const distance of [300,1000,3000]) {
                for (let frame=0;frame<8;frame++) {
                    camera.position.copy(surface).addScaledVector(direction,distance-frame*.015);
                    camera.lookAt(surface);
                    camera.updateMatrixWorld(true);
                    r.renderPixelScene();
                    ctx.drawImage(canvas,frame*480,0);
                }
                const data = ctx.getImageData(0,0,strip.width,strip.height).data;
                let changed=0, samples=0;
                for (let y=0;y<300;y++) for (let x=0;x<480;x++) for (let i=1;i<8;i++) {
                    const p=(y*strip.width+i*480+x)*4, prev=p-480*4;
                    if ([0,1,2].every(c => data[p+c]===bg[c]) || [0,1,2].every(c => data[prev+c]===bg[c])) continue;
                    samples++;
                    if ([0,1,2].some(c => Math.abs(data[p+c]-data[prev+c])>32)) changed++;
                }
                results.push({distance,changed,samples,strip:strip.toDataURL().split(',')[1]});
            }
            if (r.renderer.getContext().isContextLost()) throw Error('Lost flight WebGL context');
            return results;
        }, {station,near:process.env.NEAR});
        for (const item of captures) {
            assert.ok(item.samples>0, 'Empty station mask for ' + station.id);
            await writeFile(join(out,station.id+'-'+item.distance+'.png'),Buffer.from(item.strip,'base64'));
            delete item.strip;
        }
        report.push({id:station.id,system:station.systemId,name:station.name,captures});
        await writeFile(join(out,'report.json'),JSON.stringify(report,null,2));
        console.log(station.id,captures.map(c=>(100*c.changed/c.samples).toFixed(2)).join(' '));
    }
    assert.deepEqual(errors,[]);
} finally {
    await browser?.close();
    if (chrome && chrome.exitCode===null && chrome.signalCode===null) {const closed=once(chrome,'exit');chrome.kill();await closed;}
    await rm(profile,{recursive:true,force:true});
}
