import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const phase=process.argv[2]??'after',base=process.env.VR_BASE_URL??'http://127.0.0.1:4173/';
if(!['before','after','art','blockout-2'].includes(phase))throw Error('Unknown capture phase');
const directory=resolve('output/veil',phase);
await mkdir(directory,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.VR_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--headless=new','--disable-gpu','--enable-unsafe-swiftshader','--no-sandbox','--mute-audio']});
try {
    const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'}),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    await page.goto(new URL('/game.html?startup-probe=1',base).href);
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.startArena,null,{timeout:180000});
    await page.evaluate(async()=>{
        const {GameSession}=await import('/src/game/game.js');
        GameSession.prototype.prepareFlightScene=async()=>{};
        await __VOID_PRIVATEER__.startArena('open','free-flight');
        const s=__VOID_PRIVATEER__.getRuntime();cancelAnimationFrame(s.frameId);
        s.clearTransientSpace();s.setupArena({site:'the-veil',scenario:'free-flight',testMode:'review'},false);
        await s.renderer.chartedSurfacesReady;await s.ui.cockpitArtwork?.ready;
        const {makeCamera}=await import('/tools/playtest/location-review/veil.js');
        window.drawVeil=await makeCamera(s);
    });
    for(const [key,t] of Object.entries({approach:0,murk:0,lane:.85,arc:.88,eye:0,edge:.85,charge:.96,strike:.87,beacon:.47,crossing:.57,warning:.78,along:.64})){
        // Preserve the five already reviewed prototype images.
        if(phase==='blockout-2' && !['edge','charge','strike','beacon'].includes(key))continue;
        await page.evaluate(async([key,t])=>{
            const r=__VOID_PRIVATEER__.getRuntime().renderer;
            const path=key==='crossing'?['lane','farLane']:key==='along'?['arc','farSheet']:key==='warning'?['strike','strike']:[key,key];
            window.drawVeil(...path,t);await r.veil?.userData.ready;
            await Promise.all(r.glbShipLoading.values());window.drawVeil(...path,t);
        },[key,t]);
        await page.screenshot({path:directory+'/'+key+'.png',timeout:180000});
    }
    if(errors.length)throw Error(errors.join('\n'));
} finally {await browser.close();}
