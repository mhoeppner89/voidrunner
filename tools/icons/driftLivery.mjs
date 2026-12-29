// Bake the Drift's exclusive livery on its three hulls, with the same light,
// angle and cell size as the match paint sheets in sortieHulls.mjs.
// Run against the served source tree, e.g. VR_BASE_URL=http://127.0.0.1:4180.
import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-angle=metal']});
try {
 const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1200,height:840}});
 await page.addInitScript(()=>localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0})));
 await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4180')+'/game.html?startup-probe=1&debug-shaders');
 for(const id of ['wayfarer','scrapper','speedster']){
  const portrait=await page.evaluate(async id=>{
   const {ShipPreview}=await import('./src/game/shipPreview.js'),{SHIPS}=await import('./src/game/data.js');
   const {DRIFT_PAINT}=await import('./src/game/multiplayer/driftHangar.js');
   const stage=document.createElement('div');
   stage.style.cssText='position:fixed;inset:0 auto auto 0;width:1050px;height:720px';
   document.body.append(stage);
   const preview=new ShipPreview(stage,SHIPS[id].variant,{hangar:true,paintPreview:true});
   const start=performance.now();
   while(!preview.model){
    if(performance.now()-start>12000)throw Error('Missing model '+id);
    await new Promise(resolve=>setTimeout(resolve,30));
   }
   preview.pivot.rotation.set(-.19,-.25,-.13);
   preview.frameInspection();
   const c=document.createElement('canvas');
   c.width=288;c.height=200;
   preview.renderer.setSize(576,400,false);
   preview.pixelTarget.setSize(576,400);
   await preview.setPaint(DRIFT_PAINT.design);
   preview.render();
   c.getContext('2d').drawImage(preview.renderer.domElement,0,0,288,200);
   const pixels=c.getContext('2d').getImageData(0,0,288,200).data;
   preview.dispose();stage.remove();
   if(!pixels.some((value,i)=>i%4===3&&value>16))throw Error('Empty portrait '+id);
   return c.toDataURL('image/webp',.88).split(',')[1];
  },id);
  await writeFile(`art/dock/paint/${id}-recorder.webp`,Buffer.from(portrait,'base64'));
  console.log(id);
 }
} finally { await browser.close(); }
