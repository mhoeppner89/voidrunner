// Bake portraits once from the same lit models as the station showroom.
// Run against the served source tree, e.g. VR_BASE_URL=http://127.0.0.1:4180.
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
// VR_MATCH_PAINT=1 bakes a small contact sheet per playable hull. Only
// participants using that hull and a non-stock scheme request its sheet.
const paint = process.env.VR_MATCH_PAINT === '1';
const out=process.env.VR_OUTPUT_DIR??(paint?'art/dock/paint':'art/dock/hulls');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-angle=metal']});
try {
 const errors=[];
 const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1200,height:840}});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.addInitScript(()=>localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0})));
 await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4180')+'/game.html?startup-probe=1&debug-shaders');
 const ids=await page.evaluate(async paint=>{
  const {SHIPS}=await import('./src/game/data.js');
  const {piratePortrait}=await import('./src/game/paintDesign.js');
  return Object.keys(SHIPS).filter(id=>!paint || !SHIPS[id].npcOnly)
   .flatMap(id=>!paint&&piratePortrait(id)!==id?[id,piratePortrait(id)]:[id]);
 },paint);
 for(const id of process.argv.length>2 ? process.argv.slice(2) : ids){
  const portrait=await page.evaluate(async ([id,paint])=>{
   const {ShipPreview}=await import('./src/game/shipPreview.js'),{SHIPS}=await import('./src/game/data.js');
   const stage=document.createElement('div');
   stage.style.cssText='position:fixed;inset:0 auto auto 0;width:1050px;height:720px';
   document.body.append(stage);
   const pirate=!paint&&id.endsWith('-pirates');
   const variant=SHIPS[pirate?id.slice(0,-8):id].variant;
   const preview=new ShipPreview(stage,variant,{hangar:true,paintPreview:paint});
   const start=performance.now();
   while(!preview.model){
    if(performance.now()-start>12000)throw Error('Missing model '+id);
    await new Promise(resolve=>setTimeout(resolve,30));
   }
   if(pirate){
    const {applyFleetPaint}=await import('./src/game/fleetPaint.js');
    applyFleetPaint(preview.model,variant,{id:'pirate',faction:'pirates',livery:'original'});
   }
   preview.pivot.rotation.set(-.19,-.25,-.13);
   preview.frameInspection();
   if(paint){
    const {patterns,finishes,paintIndex,matchPaint}=await import('./src/game/multiplayer/matchPaint.js');
    const w=144,h=100;
    const sheet=document.createElement('canvas');
    sheet.width=finishes.length*w;sheet.height=patterns.length*h;
    const ctx=sheet.getContext('2d');
    preview.renderer.setSize(w*2,h*2,false);
    preview.pixelTarget.setSize(w*2,h*2);
    const checks=new Set();
    for(let y=0;y<patterns.length;y++)for(let x=0;x<finishes.length;x++){
     await preview.setPaint(matchPaint(paintIndex(x,y)));
     preview.render();
     ctx.drawImage(preview.renderer.domElement,x*w,y*h,w,h);
     const pixels=ctx.getImageData(x*w,y*h,w,h).data;
     let hash=0;
     for(const byte of pixels)hash=(Math.imul(hash,31)+byte)|0;
     if(!hash||checks.has(hash))throw Error('Missing or duplicate finish '+id+' '+x+','+y);
     checks.add(hash);
    }
    preview.dispose();stage.remove();
    return sheet.toDataURL('image/webp',.88).split(',')[1];
   }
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
  },[id,paint]);
  if(errors.length)throw Error(id+' '+errors.join('\n'));
  await writeFile(out+'/'+id+'.webp',Buffer.from(portrait,'base64'));
  console.log(id);
 }
} finally { await browser.close(); }
