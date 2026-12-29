import { chromium, webkit, devices } from 'playwright';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['iphone','career','arena','unsupported','stalled']);
const out = 'output/pass-a', base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4233';
await mkdir(out, {recursive:true});
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
async function verify(name) {
    const phone = name === 'iphone' || name === 'stalled';
    const browser = phone ? await webkit.launch() : await chromium.launch({
        executablePath:existsSync(chrome) ? chrome : undefined,
        args:['--mute-audio','--no-sandbox','--disable-gpu-sandbox','--use-gl=angle','--use-angle='+(process.env.VR_ANGLE ?? 'swiftshader')],
    });
    try {
        const page = await browser.newPage({...devices[phone ? 'iPhone 13' : 'Pixel 7 landscape'],
            locale:'en-US',deviceScaleFactor:1,serviceWorkers:'block'});
        page.setDefaultTimeout(45000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.addInitScript(() => {
            const Audio = window.AudioContext ?? window.webkitAudioContext;
            if (Audio) Audio.prototype.resume = async function(){ await this.suspend(); };
            localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0}));
            const set = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key, value) {
                if (window.refuse === key) throw new DOMException('Test quota', 'QuotaExceededError');
                return set.call(this,key,value);
            };
        });
        const cmd = id => page.locator('[data-ui-command="'+id+'"]:visible').first().tap();
        const snap = tag => page.screenshot({path:out+'/'+name+'-'+tag+'.jpg',quality:94});
        const ready = () => page.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared &&
            document.querySelector('#loading-screen').classList.contains('is-hidden'));
        await page.goto(base+'/');
        await page.locator('#title-screen [data-ui-command=new]').waitFor();
        assert.equal(await page.locator('html').getAttribute('lang'),'en');
        if (name==='stalled') {
            await page.setViewportSize({width:896,height:414});
            // Reproduce a live WebKit context that accepts commands but
            // neither completes its fences nor fills its framebuffer.
            await page.evaluate(()=>{
                const gl=WebGL2RenderingContext.prototype;
                gl.clientWaitSync=function(){return this.TIMEOUT_EXPIRED;};
                gl.readPixels=function(x,y,w,h,format,type,data){data.fill(0);};
            });
            await cmd('new');await cmd('skip-new-career');
            await page.locator('#title-startup-error').waitFor();
            assert.match(await page.locator('#title-startup-error').innerText(),/Graphics stopped responding/);
            assert.ok(await page.locator('#title-startup-error button').isHidden());
            assert.ok(await page.locator('#title-screen [data-ui-command=resume]').isVisible());
            await snap('stalled');
            await page.reload();
            await cmd('resume');
            await ready();
            await page.locator('.concourse-screen.helix-live canvas.helix-stage').waitFor();
            assert.ok(await page.locator('#title-startup-error').isHidden());
        } else if (phone) {
            assert.ok(await page.locator('.rotation-help').isVisible());
            assert.ok(await page.locator('#rotate-notice [data-ui-command=fullscreen]').isHidden());
            await snap('portrait');
            await cmd('rotate-language');
            await page.waitForFunction(()=>document.documentElement.lang==='de'&&document.querySelector('.rotate-language')?.textContent==='English');
            await page.setViewportSize({width:844,height:390});
            await cmd('new');
            await snap('career');
            await cmd('confirm-new-career');
            await ready();
            await page.locator('#story-panel').waitFor();
            await snap('story');
            await page.reload();
            await page.locator('#title-screen [data-ui-command=resume]').waitFor();
            assert.equal(await page.locator('html').getAttribute('lang'),'de');
            await snap('resume');
        } else if (name==='unsupported') {
            await page.evaluate(()=>{
                const get = HTMLCanvasElement.prototype.getContext;
                HTMLCanvasElement.prototype.getContext = function(type,...args) {
                    return type==='webgl2' ? null : get.call(this,type,...args);
                };
            });
            await cmd('arena');await cmd('new-arena-run');
            await page.locator('#title-startup-error').waitFor();
            assert.match(await page.locator('#title-startup-error').textContent(), /WebGL 2/);
            assert.ok(await page.locator('#title-screen [data-ui-command=resume]').isHidden());
            await snap('title');
        } else if (name==='career') {
            await page.evaluate(()=>window.refuse='void-privateer-save-v1');
            await cmd('new');await cmd('skip-new-career');await ready();
            await page.locator('#save-alert').waitFor();
            await snap('failed');
            await page.evaluate(()=>window.refuse=null);
            await cmd('retry-save');
            await page.locator('#save-alert').waitFor({state:'hidden'});
            assert.ok(await page.evaluate(()=>localStorage.getItem('void-privateer-save-v1')));
            await cmd('launch-dock');
            await page.waitForFunction(()=>!__VOID_PRIVATEER__.getRuntime().save.player.dockedAt);
            await page.locator('.flight-guide').waitFor();
            await page.waitForFunction(()=>!__VOID_PRIVATEER__.getRuntime().departureHandoff);
            await snap('flight');
            await cmd('pause');
            await page.evaluate(()=>window.refuse='void-privateer-save-v1');
            await cmd('quit-title');await page.locator('#unsaved-dialog').waitFor();
            await snap('unsaved');await cmd('stay');
            await page.locator('#pause-panel').waitFor();
            await page.evaluate(()=>window.refuse=null);
            await cmd('retry-save');await cmd('quit-title');
            await page.locator('#title-screen [data-ui-command=resume]').waitFor();
            await snap('resume');
            const saved = await page.evaluate(()=>localStorage.getItem('void-privateer-save-v1'));
            await cmd('resume');
            await ready();
            await cmd('pause');
            await page.evaluate(()=>{
                const runtime = __VOID_PRIVATEER__.getRuntime();
                window.refuse='void-privateer-save-v1';
                runtime.save.player.credits += 5000;
            });
            const checkpoint = await page.evaluate(()=>localStorage.getItem('void-privateer-save-v1'));
            assert.equal(JSON.parse(checkpoint).player.credits, JSON.parse(saved).player.credits);
            await cmd('quit-title');await page.locator('#unsaved-dialog').waitFor();
            // The browser has room again. Discard must still skip every teardown write.
            await page.evaluate(()=>window.refuse=null);
            await cmd('discard-progress');
            await page.locator('#title-screen').waitFor();
            assert.ok(await page.evaluate(raw=>localStorage.getItem('void-privateer-save-v1')===raw,checkpoint),
                'Discard must leave the last good career untouched');
        } else {
            await cmd('arena');await cmd('new-arena-run');
            const pick = action => page.locator('[data-run-action="'+action+'"]:visible').first().tap();
            await pick('hull');await pick('reward');await pick('accept');await pick('reward');await pick('accept');
            await page.locator('.flight-guide').waitFor();await snap('flight');
            await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().save.arenaRun.countdown<=0);
            await page.evaluate(()=>{
                const r=__VOID_PRIVATEER__.getRuntime();
                window.contextExtension=r.renderer.renderer.getContext().getExtension('WEBGL_lose_context');
                contextExtension.loseContext();
            });
            await page.locator('#graphics-recovery').waitFor();
            const time = () => page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.world.time);
            const stopped = await time();
            await snap('interrupted');await page.waitForTimeout(500);
            assert.equal(await time(),stopped);
            await page.evaluate(()=>contextExtension.restoreContext());
            await page.locator('#graphics-recovery').waitFor({state:'hidden'});
            await page.locator('#pause-panel').waitFor();
            assert.equal(await page.locator('#pause-panel [data-ui-command=save]').count(),0);
            await snap('pause');await cmd('resume-flight');
            await page.waitForFunction(t=>__VOID_PRIVATEER__.getRuntime().save.world.time>t,stopped);
            await cmd('pause');await cmd('quit-title');
            await page.locator('#title-screen').waitFor();
            assert.ok(await page.locator('#title-screen [data-ui-command=resume]').isHidden());
            await cmd('arena');await cmd('resume-arena-run');
            await page.locator('#arena-panel [data-ui-command=run-launch]').waitFor();
            await ready();
            assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.arenaRun.wave),0);
        }
        assert.deepEqual(errors,[]);
        console.log(name,'passed');
    } finally { await browser.close(); }
}

await verify(process.env.VR_PROFILES);
