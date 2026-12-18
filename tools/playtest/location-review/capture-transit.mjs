// The same camera drives the audition, the area probe and the 10 fps strips.
import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';


const seam=process.env.VR_CAPTURE==='seam';
const dir=process.env.OUT??(seam?'output/vfx-wormhole-seam':'output/vfx-wormhole-same-place');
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

const areaViews=['pass','aft','side'],stripViews=seam?['side','up','oblique']:areaViews;
const labels={pass:'Forward',aft:'Aft',side:'Side',up:'Up',oblique:'Oblique'};
async function strip(page,folder,view,rows,index){
    const path=folder+'/'+view, link=path.slice(dir.length+1);
    await mkdir(path,{recursive:true});
    const trace=areaViews.includes(view)?'[Area trace]('+folder.slice(dir.length+1)+'/area-'+view+'.json)':'[Sky checks]('+folder.slice(dir.length+1)+'/lens.json)';
    index.push('','### '+labels[view],'','[Filmstrip]('+link+'.png) · [Film]('+link+'.mp4) · '+trace,'',
        '| From plane (s) | Frame | Ring | Event |','| ---: | --- | --- | --- |');
    let count=0;
    for(const row of rows){
        if(row.tick%6)continue;
        const t=row.tick/60, file=String(count++).padStart(3,'0')+'.png';
        const event={[-2.8]:'Sphere entry · hyperActive',[-.2]:'Lens starts',0:'Plane · swap · lens peak',.3:'Control · hyperDrop'}[t];
        await page.evaluate(async ([view,t])=>{
            const {passSeconds,approachSeconds}=await import('./transit.js');
            window.reviewMoment(view,(approachSeconds+t)/passSeconds);
        },[view,t]);
        await page.screenshot({path:path+'/'+file});
        index.push('| '+t.toFixed(1)+' | ['+file+']('+link+'/'+file+') | '+row.frame+' | '+(event??'')+' |');
    }
    const args=['-y','-loglevel','error','-framerate','10','-i',path+'/%03d.png'];
    execFileSync('ffmpeg',[...args,'-frames:v','1','-vf','scale=360:-2,tile=6x'+Math.ceil(count/6)+':padding=2',path+'.png']);
    execFileSync('ffmpeg',[...args,'-frames:v',String(count),'-pix_fmt','yuv420p','-crf','16',path+'.mp4']);
}

export async function reviewTransit(capture,gateContinuity){
    gateContinuity??=(await import('../probes/gate-continuity.mjs')).gateContinuity;
    const browser=await launch();
    const index=['# One gate at 10 fps','',
        'Each strip runs from 1.5 s before sphere entry to 1.5 s after control returns. Read left to right, six frames per row.',
        'The review pilot flies at constant speed. From arming, sphere entry is at 3.2 s, the plane and lens peak at 6 s, and control and hyperDrop at 6.3 s. In flight the pilot sets the approach speed.',
        'The area traces sample the real frame at 60 Hz before cockpit paint. The phone preset uses Chrome touch emulation.','',
        '| Viewport | Route | '+stripViews.map(view=>labels[view]).join(' | ')+' |','| --- | --- | --- | --- | --- |'];
    const frames=[];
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
            for(const route of ['verge-redwake-point','redwake-verge-point','verge-meridian-point','meridian-verge-point']){
                await page.selectOption('#route',route,{force:true});
                const folder=dir+'/'+name+'/'+route;
                await mkdir(folder,{recursive:true});
                const traces={};
                for(const view of areaViews)traces[view]=await gateContinuity(page,folder,view);
                if(!capture || (seam&&!route.startsWith('verge-')))continue;
                const label=await page.locator('#route option:checked').innerText();
                frames.push('','## '+name+' · '+label);
                const links=stripViews.map(view=>{
                    const path=name+'/'+route+'/'+view;
                    return '[Strip]('+path+'.png) · [Film]('+path+'.mp4)';
                });
                index.push('| '+name+' '+width+' × '+height+' | '+label+' | '+links.join(' | ')+' |');
                // Every camera follows the same pilot and physical gate.
                for(const view of stripViews)await strip(page,folder,view,traces[view]??traces.side,frames);
            }
            await page.close();
            if(errors.length)throw Error(errors.join('\n'));
        }
        if(capture)await writeFile(dir+'/frames.md',index.concat(frames).join('\n')+'\n');
    }finally{await browser.close();}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await reviewTransit(true);
