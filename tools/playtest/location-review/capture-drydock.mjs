import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {dockPlan} from './drydock-plan.mjs';

const ref=process.env.VR_DOCK_BLOCKOUT_REF;
const directory=resolve('output/drydock',ref?'blockout-flight':'art');
await mkdir(directory,{recursive:true});
const chrome=process.env.VR_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// Chrome can stall while resolving a long worktree launch directory on macOS.
const cwd=process.cwd();process.chdir(tmpdir());
const browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,
    args:['--use-gl=angle','--use-angle=metal','--mute-audio']});
process.chdir(cwd);
try {
    const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
    if(ref){
        const body=execFileSync('git',['show',ref+':src/game/locations/drydock.js'],{encoding:'utf8'});
        await page.route('**/src/game/locations/drydockArt.js',route=>route.fulfill({contentType:'text/javascript',body}));
    }
    const errors=[];
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4173')+'/game.html?startup-probe=1');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__);
    await page.evaluate(async()=>{
        await __VOID_PRIVATEER__.startArena('open','free-flight');
        const s=__VOID_PRIVATEER__.getRuntime();
        cancelAnimationFrame(s.frameId);
        s.clearTransientSpace();
        s.setupArena({site:'twinlift-drydock',environment:'debris-field',scenario:'free-flight',testMode:'review'},false);

        s.updateActiveInstance(true);
        await s.renderer.chartedSurfacesReady;
        const {settleArrival,makeCamera}=await import('/tools/playtest/location-review/drydock.js');
        settleArrival(s);
        const mesh=s.renderer.locationMeshes.get(s.activeInstanceId);
        await mesh?.children.find(c=>c.userData.paintReady)?.userData.paintReady;
        // The second crane reverses at yard time 15. Use its actual alarm pose.
        while(s.drydock.time<15.5)s.updateSimulation(1/60,{});
        s.snapshotInterpolationState();s.syncRender(0,performance.now());
        if(s.renderer.hyperdriveFxRoot.visible)throw Error('Departure rings in normal flight');
        window.reviewDockCamera=await makeCamera(s);
    });
    await page.screenshot({path:resolve(directory,'drop.png')});
    for(const key of ['approach','gallery','ribs','keel','crane','plated','open','sodium','shadow','ribMaze','bridge','bow','engines','port']){
        await page.evaluate(k=>reviewDockCamera(k),key);
        await page.screenshot({path:resolve(directory,key+'.png')});
    }
    for(const top of [true,false]){
        const png=await page.evaluate(dockPlan,top);
        await writeFile(resolve(directory,top?'top.png':'side.png'),Buffer.from(png,'base64'));
    }
    if(errors.length)throw Error(errors.join('\n'));
} finally {
    await browser.close();
}
