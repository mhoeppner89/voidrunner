// Bake portraits once from the same lit models as the station showroom.
// Run against the served source tree, e.g. VR_BASE_URL=http://127.0.0.1:4180.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const out=process.env.VR_OUTPUT_DIR??'art/dock/hulls';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-angle=metal']});
try {
 const errors=[];
 const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1200,height:840}});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.addInitScript(()=>localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0})));
 await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4180')+'/game.html?startup-probe=1&debug-shaders');
 const ids=await page.evaluate(async()=>{
  const {SHIPS}=await import('./src/game/data.js');
  return Object.keys(SHIPS);
 });
 for(const id of process.argv.length>2 ? process.argv.slice(2) : ids){
  const portrait=await page.evaluate(async id=>{
   const {ShipPreview}=await import('./src/game/shipPreview.js'),{SHIPS}=await import('./src/game/data.js');
   const stage=document.createElement('div');
   stage.style.cssText='position:fixed;inset:0 auto auto 0;width:1050px;height:720px';
   document.body.append(stage);
   const preview=new ShipPreview(stage,SHIPS[id].variant,{hangar:true});
   const start=performance.now();
   while(!preview.model){
    if(performance.now()-start>12000)throw Error('Missing model '+id);
    await new Promise(resolve=>setTimeout(resolve,30));
   }
   preview.pivot.rotation.set(-.19,-.25,-.13);
   preview.frameInspection();
   preview.renderer.setSize(840,576,false);
   preview.pixelTarget.setSize(840,576);
   preview.render();
   const c=document.createElement('canvas');
   c.width=420;c.height=288;
   const ctx=c.getContext('2d');
   ctx.drawImage(preview.renderer.domElement,0,0,c.width,c.height);
   const pixels=ctx.getImageData(0,0,c.width,c.height).data;
   let l=c.width,r=0,t=c.height,b=0;
   for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(pixels[(y*c.width+x)*4+3]>16){
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
   }
   preview.dispose();stage.remove();
   if(r<=l||b<=t)throw Error('Empty portrait '+id);
   const trimmed=document.createElement('canvas');trimmed.width=r-l+1;trimmed.height=b-t+1;
   trimmed.getContext('2d').drawImage(c,-l,-t);
   return trimmed.toDataURL('image/webp',.88).split(',')[1];
  },id);
  if(errors.length)throw Error(id+' '+errors.join('\n'));
  await writeFile(out+'/'+id+'.webp',Buffer.from(portrait,'base64'));
  console.log(id);
 }
} finally { await browser.close(); }
