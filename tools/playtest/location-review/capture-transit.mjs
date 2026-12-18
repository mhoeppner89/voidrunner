// The same camera drives the audition, the area probe and the 10 fps strips.
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';


const dir=process.env.OUT??'output/vfx-warp-wormhole-2';
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
async function launch(){
    const cwd=process.cwd();
    try{
        if(existsSync('/Users/mhoeppner/Desktop/Voidrunner'))process.chdir('/Users/mhoeppner/Desktop/Voidrunner');
        return await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,args:[
            '--mute-audio','--no-sandbox','--disable-gpu-sandbox','--enable-unsafe-swiftshader',
            '--use-gl=angle','--use-angle='+(process.env.VR_GPU??'swiftshader')]});
    }finally{process.chdir(cwd);}
}

async function strip(page,folder,view,rows,index){
    const path=folder+'/'+view;
    await mkdir(path,{recursive:true});
    index.push('','### '+(view==='pass'?'Forward':'Aft'),'','| Time (s) | Frame | Origin | Destination | Event |','| ---: | --- | --- | --- | --- |');
    let previous='';
    for(const row of rows){
        if(row.tick%6)continue;
        const t=row.tick/60, file=String((row.tick+264)/6).padStart(3,'0')+'.png';
        await page.evaluate(async ([view,t])=>{
            const {passSeconds,approachSeconds}=await import('./transit.js');
            window.reviewMoment(view,(approachSeconds+t)/passSeconds);
        },[view,t]);
        await page.screenshot({path:path+'/'+file});
        const origin=!row.origin?'hidden':row.tunnel?'rear mouth':'real';
        const exit=!row.exit?'hidden':row.tunnel?'front mouth':'real';
        const state=origin+'/'+exit,events=[];
        if(state!==previous)events.push('**'+(previous?'owner change':'initial')+'**');
        previous=state;
        if(t===0)events.push('entry plane, mouth cameras take over');
        if(t===2)events.push('system swap');
        if(t===2.4)events.push('end of tunnel, exit camera takes over');
        if(t===3.5)events.push('control and hyperDrop');
        index.push('| '+t.toFixed(1)+' | ['+file+']('+path.slice(dir.length+1)+'/'+file+') | '+origin+' | '+exit+' | '+events.join(', ')+' |');
    }
}

export async function reviewTransit(capture,gateContinuity){
    gateContinuity??=(await import('../probes/gate-continuity.mjs')).gateContinuity;
    const browser=await launch();
    const index=['# Gate passage at 10 fps','',
        'Times are relative to the aperture plane. The strip starts 1.5 s before the sphere surface and ends 1 s after handover.',
        'Each gate uses its own assembly and lighting in the mouth. Hidden means no solid pixels in the flight viewport before cockpit paint.',
        'Area traces sample the live depth and lens passes at 60 Hz. The phone preset uses touch emulation in Chrome.'];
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
            if(capture){
                const moments=await page.locator('#capture option').evaluateAll(options=>options.map(o=>o.value));
                for(const moment of moments){
                    await page.evaluate(id=>window.reviewMoment(id),moment);
                    await page.screenshot({path:dir+'/'+name+'/'+moment+'.png'});
                }
            }
            // The ring finishes differ on these two ends of the route.
            for(const route of ['verge-redwake-point','redwake-verge-point']){
                await page.selectOption('#route',route,{force:true});
                const folder=dir+'/'+name+'/'+route;
                await mkdir(folder,{recursive:true});
                index.push('','## '+name+' · '+await page.locator('#route option:checked').innerText());
                for(const view of ['pass','aft']){
                    const rows=await gateContinuity(page,folder,view);
                    if(capture)await strip(page,folder,view,rows,index);
                }
            }
            await page.close();
            if(errors.length)throw Error(errors.join('\n'));
        }
        if(capture)await writeFile(dir+'/frames.md',index.join('\n')+'\n');
    }finally{await browser.close();}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await reviewTransit(true);
