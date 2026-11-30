import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const directory=resolve('output/drydock/blockout');
await mkdir(directory,{recursive:true});
const chrome=process.env.VR_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,
    args:['--disable-gpu','--enable-unsafe-swiftshader','--mute-audio']});
try {
    const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4173')+'/game.html?startup-probe=1');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__);
    await page.evaluate(async()=>{
        await __VOID_PRIVATEER__.startArena('open','free-flight');
        const s=__VOID_PRIVATEER__.getRuntime();
        cancelAnimationFrame(s.frameId);
        s.clearTransientSpace();
        s.setupArena({site:'twinlift-drydock',environment:'debris-field',scenario:'free-flight',testMode:'review'},false);
        s.finishDeployment();
        s.updateActiveInstance(true);
        await s.renderer.chartedSurfacesReady;
        s.snapshotInterpolationState();
        s.syncRender(0,performance.now());
        window.reviewDockCamera=await (await import('/tools/playtest/location-review/drydock.js')).makeCamera(s);
    });
    await page.screenshot({path:resolve(directory,'drop.png')});
    for(const key of ['approach','gallery','ribs','keel','crane']){
        await page.evaluate(k=>reviewDockCamera(k),key);
        await page.screenshot({path:resolve(directory,key+'.png')});
    }
    if(errors.length)throw Error(errors.join('\n'));
} finally {
    await browser.close();
}
