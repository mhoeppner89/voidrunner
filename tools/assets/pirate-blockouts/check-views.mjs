import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const ids=['jackal','maul','reaver','longshot'];
const out=resolve('output/pirate-fighters-v3');
const served=(process.env.VR_BASE_URL||'http://127.0.0.1:4246')+'/output/pirate-fighters-v3/geometry.html';
process.chdir('/Users/mhoeppner/Desktop/Voidrunner');
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--mute-audio']});
try {
 const p=await browser.newPage({viewport:{width:1680,height:1136}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 if(process.argv.includes('--sheets')){
  for(const id of process.argv.slice(3).length?process.argv.slice(3):ids){
   const src=await Promise.all(['top','side','front','rear'].map(async v=>{
    const b=await readFile(out+'/'+id+'-blockout-'+v+'.png');
    return '<figure><img src="data:image/png;base64,'+b.toString('base64')+'"><figcaption>'+v+'</figcaption></figure>';
   }));
   await p.setContent(`<style>body{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;background:#28353c;margin:0}figure{position:relative;background:#101a22;margin:0;display:grid;place-items:center;height:562px}img{width:100%;height:100%;object-fit:contain;position:absolute}figcaption{top:22px;left:28px;position:absolute;font:600 16px system-ui;color:#b1bec3;text-transform:uppercase;letter-spacing:2px}</style>`+src.join(''));
   await p.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())));
   await p.screenshot({path:out+'/'+id+'-blockout-four-view.png'});
  }
 }else{
  for(const url of [pathToFileURL(out+'/geometry.html').href,served]){
   await p.goto(url);
   await p.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())));
   for(const id of ids){
    const sec=p.locator('#'+id);
    for(const mode of ['overlay','four-view','triptych','silhouette','match']){
     await sec.locator('button[data-view="'+mode+'"]').click();
     const dims=await sec.locator('.hero img').evaluate(async n=>{await n.decode();return [n.naturalWidth,n.naturalHeight]});
     assert.deepEqual(dims,mode==='triptych'?[3000,750]:mode==='silhouette'?[2000,1500]:mode==='match'?[2000,750]:mode==='overlay'?[1000,750]:[1680,1136]);
    }
    await sec.locator('summary').click();
    const {edges}=JSON.parse(await readFile(out+'/'+id+'-edges.json','utf8'));
    assert.equal(await sec.locator('button[data-edge]').count(),Math.max(10,edges.filter(e=>!e.pass).length));
    await sec.locator('tbody button').first().click();
    assert.equal(await sec.locator('svg line').count(),2);
    const faces=sec.locator('[data-face]');
    assert.ok(await faces.count()>=10);
    await faces.last().click();
    assert.equal(await sec.locator('svg polygon').count(),1);
    await sec.locator('svg image').evaluate(async n=>{
     const image=new Image();image.src=n.getAttribute('href');await image.decode();
     if(image.width!==Number(n.getAttribute('width'))*2)throw Error('Incorrect mask scale');
    });
    if(id==='longshot')assert.equal(await sec.locator('.grid img').count(),8);
   }
   await p.setViewportSize({width:390,height:850});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
   await p.setViewportSize({width:1480,height:940});
   if(url===served){
    await p.locator('#longshot .orbit').click();
    await p.waitForFunction(()=>window.review!=null);
    assert.ok(await p.locator('img').evaluate(n=>n.src.endsWith('sniper-t3.png')));
   }
  }
  assert.deepEqual(errors,[]);
  console.log('Verified local and served galleries, mobile, images, measurements and 3D inspection.');
 }
}finally{await browser.close()}
