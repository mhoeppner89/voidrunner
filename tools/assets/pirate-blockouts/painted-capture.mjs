import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {writeFile,readFile} from 'node:fs/promises';
import {REVIEW_FIGHTER_PAINTS as catalog} from '../review-fighter-paints.mjs';
import assert from 'node:assert/strict';
const out=resolve('output/pirate-fighters-v3');
const requested=process.argv.slice(2),ids=requested.length?requested:Object.keys(catalog);
const url=(process.env.VR_BASE_URL||'http://127.0.0.1:4246')+'/tools/assets/pirate-blockouts/review.html?paint=original&capture&id=';
process.chdir('/Users/mhoeppner/Desktop/Voidrunner');
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--mute-audio']});
try {
 const page=await browser.newPage({viewport:{width:2000,height:750}}),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 await page.goto(url+ids[0]);
 await page.waitForFunction(()=>window.review!=null,null,{timeout:16000});
 const save=async(name,png)=>writeFile(out+'/'+name+'.png',Buffer.from(png,'base64'));
 const image=async name=>save(name,await page.evaluate(()=>document.querySelector('canvas').toDataURL().split(',')[1]));
 for(const id of ids){
  for(const {id:key} of catalog[id].paints){
   const prefix=id+'-painted'+(key==='original'?'':'-'+key);
   for(const view of key==='original'?['hero','side','top','front','rear']:['hero','side']){
    await page.setViewportSize(view==='hero'?{width:2000,height:750}:{width:1400,height:view==='top'?1120:850});
    await page.evaluate(args=>review.show(...args),[id,view,false,key]);
    await image(prefix+'-'+view);
    if(view==='hero'){
     if(id==='reaver')assert.ok(await page.evaluate(()=>review.checkRig()));
     await page.screenshot({path:out+'/'+prefix+'-match.png'});
     if(key==='original')await save('.work/'+id+'-glb-ids',await page.evaluate(id=>review.visibleParts(id),id));
    }
   }
   if(id==='longshot'){
    await page.setViewportSize({width:2000,height:750});
    await page.evaluate(key=>review.show('longshot','hero','frame',key),key);
    await image(prefix+'-truss-hero');
   }
   console.log(id,key);
  }
  if(id==='longshot'){
   for(const detail of ['cockpit','truss'])for(const v of ['hero','front','side','top']){
    if(detail==='truss'&&v==='hero')continue;
    await page.setViewportSize(v==='hero'?{width:2000,height:750}:{width:1100,height:820});
    await page.evaluate(args=>review.show(...args),[id,v,detail]);
    await image(id+'-painted-'+detail+'-'+v);
   }
  }
 }
 if(!requested.length){
  const {png,result}=await page.evaluate(()=>review.lineup());
  await save('lineup',png);await writeFile(out+'/lineup.json',JSON.stringify(result,null,2));
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
