import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const phase = process.argv[2] ?? 'after';
if (!['before','after'].includes(phase)) throw Error('Use before or after');
const dir = 'output/black-hole/'+phase;
await mkdir(dir,{recursive:true});
const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-angle=swiftshader']});
try {
    for (const career of [true,false]) {
        const ctx = await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'});
        // Replay the old renderer from Git while using the identical camera
        // script and sky seed. Without a revision, capture the served build.
        if(phase==='before' && process.env.VR_BASELINE_REVISION){
            for(const name of ['render','blackHole','flightDepth','spaceLighting']){
                const path='src/game/'+name+'.js';
                const body=execFileSync('git',['show',process.env.VR_BASELINE_REVISION+':'+path],{maxBuffer:4000000});
                await ctx.route('**/'+path,route=>route.fulfill({contentType:'text/javascript',body}));
            }
        }
        const page = await ctx.newPage();
        const errors=[];
        page.on('pageerror', e => { errors.push(e.message);console.error(e); });
        page.on('console', m => {if(m.type()==='error'){ const message=m.text();console.error(message.slice(0,1800));if(/shader|WebGLProgram/i.test(message))errors.push(message); }});
        await page.addInitScript(()=>{localStorage.setItem('__VOID_PRIVATEER_PROBE_LANG__','en');let seed=4242;
            const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
            const now=Date.now;
            Math.random=random;
            Date.now=()=>{
                if(new Error().stack.includes('at createNewSave')){
                    Date.now=now;
                    Math.random=()=>{Math.random=random;return 0;};
                    return 4242;
                }
                return now();
            };
        });
        await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4173')+'/game.html?startup-probe=1');
        await page.waitForFunction(()=>window.__VOID_PRIVATEER__);
        if(career){
            await page.locator('[data-ui-command="new"]').click();
            await page.locator('[data-ui-command="skip-new-career"]').click();
        } else await page.evaluate(()=>__VOID_PRIVATEER__.startArena('open','free-flight'));
        await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared,null,{timeout:120000});
        await page.evaluate(async()=>{
            window.review=await import('./tools/playtest/location-review/acheron.js');
            await review.prepare(__VOID_PRIVATEER__.getRuntime());
        });
        for (const id of career?['far','face','inclined','edge','pass']:['arena']) {
            const shot=async(track=false)=>{
                await page.evaluate(([id,track])=>review.draw(__VOID_PRIVATEER__.getRuntime(),id,0,track),[id,track]);
                await page.screenshot({path:dir+'/'+id+(track?'-tracked':'')+'.png'});
            };
            await shot();
            if(phase==='before'&&career)await shot(true);
        }
        await ctx.close();
        if(errors.length)throw Error(errors.join('\n'));
    }
} finally { await browser.close(); }
