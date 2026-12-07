import {chromium,webkit,devices} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';
await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const out='output/voice/browser',base=process.env.VR_BASE_URL??'http://127.0.0.1:4192';
await mkdir(out,{recursive:true});
for(const [name,type,device] of [['desktop',chromium,{viewport:{width:1440,height:900}}],['android',chromium,devices['Pixel 7 landscape']],['iphone',webkit,devices['iPhone 13 landscape']]]){
    if(process.env.VR_PROFILES&&!process.env.VR_PROFILES.split(',').includes(name))continue;
    const browser=await type.launch({headless:true,...(type===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio','--no-sandbox','--disable-gpu-sandbox','--use-angle=swiftshader']}: {})});
    try{
        const page=await browser.newPage({...device,serviceWorkers:name==='desktop'?'allow':'block'}),errors=[];
        page.setDefaultTimeout(60000);page.on('pageerror',err=>errors.push(err.message));
        await page.addInitScript(()=>{
            localStorage.setItem('voidrunner-lang','de');
            // Keep the actual audio clock and graph running, including on WebKit.
            const connect=AudioNode.prototype.connect;
            AudioNode.prototype.connect=function(node,...args){
                if(node!==this.context.destination)return connect.call(this,node,...args);
                const mute=this.context.createGain();mute.gain.value=0;connect.call(mute,node);return connect.call(this,mute);
            };
        });
        await page.goto(base+(name==='desktop'?'/game.html':'/game.html?startup-probe=1'));
        if(name==='desktop'){
            await page.waitForFunction(()=>navigator.serviceWorker.controller);
            await page.reload();
        }
        await page.locator('[data-ui-command="new"]').click();
        await page.locator('[data-ui-command="confirm-new-career"]').click();
        await page.locator('[data-ui-command="close-story"]').click();
        await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared && document.querySelector('#loading-screen').classList.contains('is-hidden'));
        await page.locator('[data-dock-hotspot="bar"]').click();
        await page.locator('[data-person-id="mara-vek"]').click();
        const read=()=>page.evaluate(()=>{
            const r=__VOID_PRIVATEER__.getRuntime(),v=r.voice.current;
            return {file:v?.file,radio:v?.radio,music:r.audio.speechMusicDuck.gain.value,bed:r.audio.speechBedDuck.gain.value,low:r.audio.radioInput?.frequency.value,text:document.querySelector('.adventure-speech')?.textContent};
        });
        await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().voice.current?.file?.includes('mara.nodes.welcome'));
        if(name==='desktop')await page.waitForFunction(async()=>{
            const cacheName=(await caches.keys()).find(k=>k.startsWith('voidrunner-v'));
            const file=__VOID_PRIVATEER__.getRuntime().voice.current?.file;
            return cacheName && file && Boolean(await (await caches.open(cacheName)).match(new URL(file,document.baseURI)));
        });
        const clean=await read();assert.equal(clean.radio,false);assert.match(clean.text,/Da bist du/);
        await page.screenshot({path:out+'/'+name+'-mara.png'});
        await page.evaluate(async()=>{
            const r=__VOID_PRIVATEER__.getRuntime(),u=r.ui;
            const finish=()=>{for(let i=0;u.adventure&&i<12;i++)u.advanceAdventure(Math.max(0,(u.adventureNode().choices?.length??1)-1));};
            finish();u.talkToPerson('rin-vek');finish();r.trade('buy','food',999);finish();await r.launch();
            cancelAnimationFrame(r.frameId);
            r.voice.step('defeat-raider');
        });
        await page.evaluate(()=>{
            const r=__VOID_PRIVATEER__.getRuntime();r.playTutorialBriefing('combat');
            r.ui.advanceAdventure(0);
        });
        await page.waitForFunction(()=>{const r=__VOID_PRIVATEER__.getRuntime();return r.voice.current?.file?.includes('combat.nodes.weapons')&&r.audio.speechMusicDuck.gain.value<.42;});
        const radio=await read();assert.equal(radio.radio,true);assert.equal(radio.low,300);assert.ok(Math.abs(radio.bed-10**(-4/20))<.06);
        await page.screenshot({path:out+'/'+name+'-rin.png'});
        await page.locator('[data-ui-command="adventure-exit"]').click();
        await page.waitForFunction(()=>{const r=__VOID_PRIVATEER__.getRuntime();return !r.voice.current&&r.audio.speechMusicDuck.gain.value>.99;});
        assert.deepEqual(errors,[]);await writeFile(out+'/'+name+'.json',JSON.stringify({clean,radio,errors},null,2));console.log(name,'German station and radio voices passed');
    } finally {await browser.close();}
}
