import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {writeFile,copyFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const out=resolve('output/pirate-fighters-v3');
const delivery=process.env.DELIVERY==='1';
const refs=process.env.PIRATE_REFS||'/Users/mhoeppner/Desktop/Voidrunner/authoring/references/pirate-fighters';
const cameras=await readFile(out+'/cameras.json');
const digest=createHash('sha256').update(cameras).digest('hex');
const ids=process.argv.length>2?process.argv.slice(2):Object.keys(JSON.parse(cameras));
for(const id of ids){
 const {crop}=JSON.parse(cameras)[id];await copyFile(refs+'/'+crop,out+'/.work/'+crop);
 assert.equal(JSON.parse(await readFile(out+'/.work/'+id+'-mesh.json')).hash,digest);
}
process.chdir('/Users/mhoeppner/Desktop/Voidrunner');
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--mute-audio']});
try {
 const page=await browser.newPage({viewport:{width:2000,height:750}}),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 await page.goto((process.env.VR_BASE_URL||'http://127.0.0.1:4246')+'/tools/assets/pirate-blockouts/review.html?id='+ids[0]+(delivery?'&delivery':''));
 await page.waitForFunction(()=>window.review!=null,null,{timeout:16000});
 for(const id of ids){
  for(const view of ['hero','side','top','front','rear']){
   await page.setViewportSize(view==='hero'?{width:2000,height:750}:{width:1400,height:view==='top'?1120:850});
   await page.evaluate(([i,v])=>review.show(i,v),[id,view]);
   if(view==='hero'){
    const error=await page.evaluate(i=>review.checkProjection(i),id);
    assert.ok(error<.001,'Camera mismatch '+error);console.log(id,'projection cross-check',error,'px');
    if(id==='reaver')assert.equal(await page.evaluate(()=>review.checkTurret()),true);
    await writeFile(out+'/.work/'+id+(delivery?'-delivery-ids.png':'-ids.png'),Buffer.from(await page.evaluate(i=>review.visibleParts(i),id),'base64'));
    if(delivery)break;
    await writeFile(out+'/.work/'+id+'-model.png',Buffer.from(await page.evaluate(()=>document.querySelector('canvas').toDataURL().split(',')[1]),'base64'));
    await writeFile(out+'/'+id+'-blockout-triptych.png',Buffer.from(await page.evaluate(()=>review.triptych()),'base64'));
    await writeFile(out+'/'+id+'-blockout-overlay.png',Buffer.from(await page.evaluate(()=>review.overlay()),'base64'));
   }
   if(view==='hero')await page.screenshot({path:out+'/'+id+'-blockout-match.png'});
   else await writeFile(out+'/'+id+'-blockout-'+view+'.png',Buffer.from(await page.evaluate(()=>document.querySelector('canvas').toDataURL().split(',')[1]),'base64'));
  }
  if(!delivery&&id==='longshot'){
   await page.setViewportSize({width:2000,height:750});
   const comparison=await page.evaluate(async()=>{
    await review.show('longshot','hero','frame');
    const model=document.querySelector('canvas'),out=document.createElement('canvas');
    out.width=model.width*2;out.height=model.height;
    const ctx=out.getContext('2d');
    ctx.drawImage(document.querySelector('img'),...review.hubCrop,0,0,model.width,model.height);
    ctx.drawImage(model,model.width,0);
    return out.toDataURL().split(',')[1];
   });
   await writeFile(out+'/longshot-grey-truss-match.png',Buffer.from(comparison,'base64'));
   for(const v of ['hero','front','side','top']){
    await page.setViewportSize(v==='hero'?{width:2000,height:750}:{width:1100,height:820});
    await page.evaluate(v=>review.show('longshot',v,true),v);
    const image=await page.evaluate(()=>document.querySelector('canvas').toDataURL().split(',')[1]);
    await writeFile(out+'/longshot-cockpit-'+v+'.png',Buffer.from(image,'base64'));
   }
  }
  console.log('Captured',id);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
