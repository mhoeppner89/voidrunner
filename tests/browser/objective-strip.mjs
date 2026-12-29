// Exercise the shared Arena, squad and story strip with the live cockpit layout.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit,devices} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const profile=process.env.VR_PROFILES;
const engine=profile==='iphone'?webkit:chromium;
const device=profile==='iphone'?devices['iPhone 11 landscape']:profile==='android'?devices['Pixel 7 landscape']:{viewport:{width:1440,height:840}};
const browser=await engine.launch(engine===webkit?{}:{channel:'chrome',args:['--mute-audio',...(process.env.VR_ANGLE?['--use-angle='+process.env.VR_ANGLE]:[])]});
const out=process.env.VR_OUTPUT_DIR??'output/objective-strip';
try {
    const errors=[];
    const page=await browser.newPage({...device,serviceWorkers:'block',deviceScaleFactor:1});
    page.on('pageerror',err=>errors.push(err.message));
    await page.addInitScript(()=>{
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0}));
        localStorage.setItem('wws-touch-guide-v2','1');
        const audio=window.AudioContext??window.webkitAudioContext;
        if(audio)audio.prototype.resume=async function(){await this.suspend()};
    });
    await page.goto(new URL('game.html?startup-probe=1',process.env.VR_BASE_URL??'http://127.0.0.1:4192/').href);
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.startArena);
    await page.evaluate(()=>__VOID_PRIVATEER__.startArena('open','1v1','rookie'));
    await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared && document.querySelector('.hud-corner-buttons').offsetWidth>0,null,{timeout:75000});
    await page.evaluate(async()=>{
        const r=__VOID_PRIVATEER__.getRuntime();
        cancelAnimationFrame(r.frameId);
        r.ui.clearPilotLine();
        r.ui.setObjectiveStrip({name:'Red Njord Barrage',tone:'hostile',status:'Destroy',shield:.48,hull:.85});
        await document.fonts.ready;
    });
    async function check(name) {
        const metrics=await page.evaluate(async()=>{
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            const box=s=>document.querySelector(s).getBoundingClientRect();
            const strip=box('#objective-strip'),corner=box('.hud-corner-buttons'),radio=box('#comms-bar'),wing=box('#hud-wing-tactics');
            const line=document.querySelector('.talker-text');
            return {top:strip.top,height:strip.height,leftGap:strip.left-corner.right,gap:radio.left-strip.right,
                rightGap:(wing.width?wing.left:innerWidth)-radio.right,
                clipped:line && line.scrollHeight>line.clientHeight+1,
                bars:[...document.querySelectorAll('.objective-strip-bars i')].filter(el=>el.offsetHeight).length};
        });
        console.log(profile,name,metrics);
        if(process.env.VR_CAPTURE){
            await mkdir(out,{recursive:true});
            await page.screenshot({path:out+'/'+profile+'-'+name+'.png'});
        }
        assert.ok(metrics.top>=0 && metrics.top<=10 && metrics.height>0 && metrics.height<=52);
        assert.ok(metrics.leftGap>=4 && metrics.gap>=4 && metrics.rightGap>=0);
        assert.ok(!metrics.clipped);
        assert.equal(metrics.bars,name==='boss'?2:1);
    }
    await check('boss');
    await page.evaluate(()=>{
        const u=__VOID_PRIVATEER__.getRuntime().ui;
        u.setObjectiveStrip(null);
        u.showPilotLine('Paul','Stay close to the wreck. Cut your transponder and keep the engines quiet until they pass.','ally',30000);
        u.setObjectiveStrip({name:'Cargo bay 82%',status:'Jump 32s',progress:.82});
    });
    await check('mission');
    if(profile==='android'){
        await page.setViewportSize({width:640,height:300});
        await page.evaluate(()=>{
            const ui=__VOID_PRIVATEER__.getRuntime().ui;
            ui.root.style.setProperty('--safe-right','38px');
            ui.root.querySelector('#hud-wing-tactics').innerHTML='<button class="hud-wing-btn">Paul</button>';
            // The simulation frame is frozen. Apply its pending layout here.
            ui.cockpitArtwork.relayout();
            ui.setObjectiveStrip({name:'Frachtraum 82%',status:'Sprung 32s',progress:.82});
            ui.scheduleCommsFit();
        });
        await page.waitForFunction(()=>parseFloat(document.querySelector('#game-shell').style.getPropertyValue('--radio-inset'))>60);
        await check('narrow');
    }
    await page.evaluate(()=>{
        const u=__VOID_PRIVATEER__.getRuntime().ui;
        u.setObjectiveStrip(null);
        u.clearPilotLine();
    });
    assert.ok(await page.locator('#objective-strip').isHidden());
    assert.deepEqual(errors,[]);
}finally{await browser.close()}
