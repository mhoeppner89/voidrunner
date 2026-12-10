// VR_BASE_URL serves the candidate. Replay the baseline runtime modules from
// Git. Each browser context owns a fresh WebGL cache and uses the same camera.
import {chromium,webkit,devices} from 'playwright';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {execFileSync,spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';

const profile=process.argv[2]??'desktop', apple=profile==='iphone';
const phase=process.argv[3]??'after', baseline=process.env.BASELINE??'f2e5f7ed';
const out=resolve(process.env.OUT??'output/surface-parity');
await mkdir(out,{recursive:true});
if (!['desktop','iphone'].includes(profile) || !['before','after'].includes(phase)) throw Error('Use desktop|iphone before|after');
const engine=apple?webkit:chromium, tag=randomUUID();
const browser=await engine.launch({env:{...process.env,__XPC_SURFACE_PROBE_TAG:tag},
    ...(apple?{}:{args:['--mute-audio','--enable-unsafe-swiftshader']})});
const base=process.env.VR_BASE_URL??'http://127.0.0.1:4173';
const logfile=out+'/'+profile+'-'+phase+'.json';
const selected=process.env.SCENES?.split(',');
const rows=(selected || process.env.RESUME) ? JSON.parse(await readFile(logfile,'utf8')) : {};
const names=['azure-orbit','azure-low','blackglass-orbit','blackglass-low','foundry','salvage','carrier','lancer'];
try {
    for(const name of names){
        if((selected && !selected.includes(name)) || (process.env.RESUME && rows[name]))continue;
        const context=await browser.newContext({...(apple ? devices['iPhone SE landscape'] : {}),viewport:{width:667,height:375},
            deviceScaleFactor:1,serviceWorkers:'block'});
        const html='<meta name="viewport" content="width=device-width,initial-scale=1"><style>*{margin:0}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/vendor/three.module.min.js"}}</script>';
        await context.route('**/surface-review.html',r=>r.fulfill({contentType:'text/html',body:html}));
        if(phase==='before')for(const path of ['src/game/render.js','src/game/glbLoader.js']){
            const body=execFileSync('git',['show',baseline+':'+path],{maxBuffer:4000000});
            await context.route('**/'+path,route=>route.fulfill({contentType:'text/javascript',body}));
        }
        const page=await context.newPage(),errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('console',m=>{if(m.type()==='error'||/unavailable/.test(m.text()))errors.push(m.text());});
        await page.goto(base+'/surface-review.html');
        let limiter;
        if(apple){
            // WebKit exposes no DevTools CPU throttle. Limit only the WebContent
            // process launched by this run, identified by its private XPC tag.
            const candidates=execFileSync('ps',['-axo','pid,comm'],{encoding:'utf8'}).split('\n')
                .filter(s=>s.includes('/com.apple.WebKit.WebContent.xpc/')).map(s=>s.trim().split(/\s+/)[0]);
            const pids=candidates.filter(pid=>{try{return execFileSync('ps',['eww','-p',pid,'-o','command='],{encoding:'utf8'}).includes('SURFACE_PROBE_TAG='+tag);}catch{return false;}});
            if(pids.length!==1)throw Error('Cannot identify the isolated WebKit content process: '+pids.length);
            limiter=spawn('python3',['-c',`import os,signal,sys,time
pid=int(sys.argv[1])
signal.signal(signal.SIGTERM,lambda *_:sys.exit(0))
try:
 while True:
  os.kill(pid,signal.SIGSTOP);time.sleep(.012)
  os.kill(pid,signal.SIGCONT);time.sleep(.004)
finally: os.kill(pid,signal.SIGCONT)`,pids[0]],{stdio:'ignore'});
        } else await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate',{rate:4});
        try {
            rows[name]=await page.evaluate(async name=>(await import('/tools/playtest/probes/surface-parity-scene.js')).capture(name),name);
            if(rows[name].ios!==apple)throw Error('Unexpected material profile');
            await page.locator('canvas').screenshot({path:out+'/'+[name,profile,phase].join('-')+'.png'});
            if(errors.length)throw Error(errors.join('\n'));
        } finally {
            if(limiter)await new Promise(r=>{limiter.once('exit',r);limiter.kill();});
            await context.close();
        }
        console.log(profile,phase,name,rows[name].resident,rows[name].uploads.length);
        await writeFile(logfile,JSON.stringify(rows,null,2));
    }
} finally {await browser.close();}
