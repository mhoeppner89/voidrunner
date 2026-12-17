import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const dir=process.env.OUT??'output/vfx-warp-wormhole';
const browser=await chromium.launch({args:['--mute-audio','--no-sandbox','--disable-gpu-sandbox','--enable-unsafe-swiftshader']});
try {
    for(const [name,width,height] of [['desktop',1280,720],['phone',844,390]]){
        const phone=name==='phone';
        const page=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,serviceWorkers:'block'});
        const errors=[];
        page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
        page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,1800));if(/shader|WebGLProgram/i.test(m.text()))errors.push(m.text());}});
        await page.addInitScript(()=>{
            const now=Date.now, random=Math.random;
            Date.now=()=>{
                if(new Error().stack.includes('at createNewSave')){
                    Date.now=now;Math.random=()=>{Math.random=random;return 0;};return 4242;
                }
                return now();
            };
        });
        await page.route('**/game.html?startup-probe=1',route=>route.continue({url:route.request().url()+'&debug-shaders=1'}));
        await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4173')+'/tools/playtest/location-review/index.html?site=transit');
        await page.addStyleTag({content:'iframe{position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:1}'});
        await page.waitForFunction(()=>!document.querySelector('#play').disabled,null,{timeout:120000});
        await mkdir(dir+'/'+name,{recursive:true});
        const moments=await page.locator('#capture option').evaluateAll(options=>options.map(o=>o.value));
        for(const moment of moments){
            await page.evaluate(id=>window.reviewMoment(id),moment);
            await page.screenshot({path:dir+'/'+name+'/'+moment+'.png'});
        }
        await page.close();
        if(errors.length)throw Error(errors.join('\n'));
    }
}finally{await browser.close();}
