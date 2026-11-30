import {chromium,devices} from 'playwright';
import {execFileSync} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=process.cwd(), baseline=process.argv.includes('--blockout');
const folder=resolve(root,'output/crucible',baseline?'blockout':'art');await mkdir(folder,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-angle=swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error' && /shader|WebGLProgram/i.test(m.text()))errors.push(m.text());});
 if(baseline)for(const name of ['crucibleView','crucibleRock','crucibleLayout']){
   const file='src/game/locations/'+name+'.js';
   const body=execFileSync('git',['show','d7923425:'+file],{encoding:'utf8'});
   await p.route('**/'+file,r=>r.fulfill({contentType:'text/javascript',body}));
 }
 p.on('console',m=>{if(m.text().startsWith('capture:'))console.log(m.text());});
 await p.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4589')+'/game.html?startup-probe=1');
 await p.waitForFunction(()=>window.__VOID_PRIVATEER__);
 await p.evaluate(async()=>{
   console.log('capture: preparing review');
   const {GameSession}=await import('/src/game/game.js');
   GameSession.prototype.prepareFlightScene=async()=>{};
   await __VOID_PRIVATEER__.startArena('open','free-flight');
   const r=__VOID_PRIVATEER__.getRuntime();cancelAnimationFrame(r.frameId);
   r.clearTransientSpace();r.setupArena({site:'crucible',environment:'asteroid-field',scenario:'free-flight',testMode:'review'},false);
   r.updateActiveInstance(true);
   const {makeCamera}=await import('/tools/playtest/location-review/crucible.js');
   window.camera=await makeCamera(r);await r.renderer.chartedSurfacesReady;
   console.log('capture: '+r.activeInstanceId);
 });
 for(const key of (process.env.VIEWS?.split(',')??['approach','mouth','cavern','flank','sweep','lower-bypass','head','impact','crusher','gallery','vent','pad'])){
   await p.evaluate(k=>k==='lower-bypass'?camera('gallery-0','gallery-exit',.55,4):camera(k),key);
   console.log('capture: '+key);await p.screenshot({timeout:120000,path:resolve(folder,key+'.png')});
 }
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}
