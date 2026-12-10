// Run against the checkout being reviewed. Inject the same camera path even
// when capturing an older checkout which does not yet include this review.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const tag=process.argv[2]??'after';
if(!['before','first-pass','second-pass','after'].includes(tag))throw Error('Choose before, first-pass, second-pass or after');
const output=resolve('output/pale-rings',tag);
await mkdir(output,{recursive:true});
const source=await readFile(new URL('./pale-rings.js',import.meta.url),'utf8');
const chrome=process.env.VR_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
// Chrome's process launch must be outside a nested macOS worktree.
const checkout=process.cwd(),desktop='/Users/mhoeppner/Desktop/Voidrunner';
let browser;
try {
    if(process.platform==='darwin' && existsSync(desktop))process.chdir(desktop);
    browser=await chromium.launch({executablePath:chrome,args:['--disable-gpu','--enable-unsafe-swiftshader',
        '--disable-gpu-sandbox','--no-sandbox','--mute-audio']});
}finally{process.chdir(checkout);}
try {
    const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
    await page.route('**/tools/playtest/location-review/pale-rings.js',route=>
        route.fulfill({contentType:'text/javascript',body:source}));
    await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4173')+'/game.html?startup-probe=1');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__);
    await page.evaluate(async()=>{
        const {newArenaRun,writeArenaRun}=await import('/src/game/arenaRun.js');
        const {createOutfittingState}=await import('/src/game/outfitting.js');
        writeArenaRun(newArenaRun(false,718));
        await __VOID_PRIVATEER__.startArenaRun(true);
        const s=__VOID_PRIVATEER__.getRuntime(),p=s.save.player;
        cancelAnimationFrame(s.frameId);
        Object.assign(s.save.arenaRun,{phase:'prepare',wave:7,rewardChosen:true,hullChosen:true,decisions:{7:true}});
        p.shipId='talon';p.ownedShips=['talon'];p.outfitting=createOutfittingState(p.ownedShips);
        p.outfitting.loadouts.talon.guns.fill('pulse-cannon');s._statsDirty=true;s.ui.setCockpitShip('talon');
        await s.startRunWave();
        if(s.arenaStage?.siteId!=='pale-rings')throw Error('Level eight did not stage at Pale Rings');
        s.tickArenaRun(3);s.ui.showRunCountdown(0,'','');
        await s.ui.cockpitArtwork?.ready;
        await Promise.all(s.renderer.glbShipLoading.values());
        await s.renderer.chartedSurfacesReady;
        s.frameBody(s.lastFrame);cancelAnimationFrame(s.frameId);
        s.snapshotInterpolationState();s.syncRender(0,performance.now());
        const {makeCamera}=await import('/tools/playtest/location-review/pale-rings.js');
        window.reviewCamera=await makeCamera(s);
    });
    const views=['level-8-start','approach-20km','surface-3km','skim-300','inside-along','inside-through','berg-cover','fragment-group','berg-face','fragment-crossing'];
    const selected=process.env.VR_VIEWS?.split(',')??views;
    for(const key of selected){
        if(!views.includes(key))throw Error('Unknown Pale Rings view: '+key);
        if(key!=='level-8-start')await page.evaluate(key=>reviewCamera(key),key);
        await page.screenshot({path:resolve(output,key+'.png')});
    }
}finally{await browser.close();}
