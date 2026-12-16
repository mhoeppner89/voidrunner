import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {REVIEW_FIGHTER_PAINTS as catalog} from '../review-fighter-paints.mjs';
const out=resolve('output/pirate-fighters-v3');
const sharp=createRequire(out+'/.tools/package.json')('sharp');
const server=process.env.VR_BASE_URL||'http://127.0.0.1:4246';
const read=async f=>JSON.parse(await readFile(out+'/'+f+'.json'));
const validation=await read('validation'),camera=await read('cameras'),mirror=await read('longshot-mirror');
const palette={
 jackal:['d7cdb1 b12b23','383d44 a81722','baa077 147579'],
 maul:['626d43 e7b733','393d43 aa1822','e3a728 24262b'],
 reaver:['811325 e4dac0','20232c bd1823','52667d e57026'],
 longshot:['91492e 353f4d','3b4047 ba2026','c7a773 54392d'],
};
const notes={
 jackal:'The sweep ends in narrow tips. Both wingtip guns stay removed. Including them in the reference mask gives 0.9614 IoU.',
 maul:'Two stacked exhausts per nacelle. Pod shutters and outer hatches carry matching numbers.',
 reaver:'The 1,324-triangle dorsal turret has a fixed ring, a rotating housing and an elevating twin assembly. The two small shoulder turrets remain generic. Open the 3D view to try traverse and elevation.',
 longshot:'A central X connects two raked spars inside the chamfered frame. Both spars follow the original traces. The brow and four cabin edges exceed the angle tolerance.',
};
const roles={jackal:'Tier I   /   Interceptor',maul:'Tier II   /   Bomber',reaver:'Tier III   /   Fighter',longshot:'Tier III   /   Sniper'};
const ships=[],report=['# Voidrunner · Pirate fighter delivery','',
 'These four NPC artworks are staged for review. The branch does not register them for gameplay. Each hull uses its original game ID and a single GLB. The Reaver dorsal assembly has its own GLB. All five files passed glTF validation without errors or warnings. The two shoulder sockets retain the small generic PDCs.','',
 '## Geometry','',
 'Each frozen-camera ID pass has 2,000 × 1,500 samples. The exported GLBs and the full construction meshes have identical silhouettes in that pass. The face measurements use the optimised triangles with their original solid IDs. All registrations and pod numbers were tested from outside their plates on a 21 × 11 grid. The visibility test includes overlapping hatches and the opposite halves.','',
 '| Hull | Triangles | Edges within 3° and 6 px | Faces within 12% | Largest absolute area error | Silhouette IoU | Changed GLB samples | Grid RMS |',
 '|---|---:|---:|---:|---:|---:|---:|---:|'];
const mapRows=[],detail=[];
const format=n=>n.toLocaleString('en-US');
const file=(label,name)=>'['+label+']('+out+'/'+name+')';
for(const [id,entry] of Object.entries(catalog)){
 const title=id[0].toUpperCase()+id.slice(1);
 const {triangles,issues}=validation[id],coverage=await read(id+'-delivery-coverage'),{edges}=await read(id+'-edges');
 const {faces,silhouette}=coverage;
 const failed=edges.filter(e=>!e.pass);
 assert.equal(issues.numErrors+issues.numWarnings,0);
 assert.ok(triangles<5000&&faces.every(f=>f.passed)&&silhouette.iou>=.93&&silhouette.changedSamples===0);
 const [source,glb]=await Promise.all(['','glb-'].map(k=>sharp(out+'/.work/'+id+'-'+k+'ids.png').ensureAlpha().raw().toBuffer()));
 assert.equal(source.length,2000*1500*4);
 assert.equal(glb.length,source.length);
 let changed=0;
 for(let j=0;j<source.length;j+=4)changed+=!!(source[j]||source[j+1])!==!!(glb[j]||glb[j+1]);
 assert.equal(changed,0,id+' exported outline');
 const stat={id,title,triangles,edges:(edges.length-failed.length)+'/'+edges.length,faces:faces.length+'/'+faces.length,iou:silhouette.iou.toFixed(5),role:roles[id],note:notes[id],changed,paints:[]};
 const max=Math.max(...faces.map(f=>Math.abs(f.errorPercent)));
 report.push('| '+[title,format(triangles),stat.edges,stat.faces,max.toFixed(2)+'%',stat.iou,changed,camera[id].rms.toFixed(3)+' px'].join(' | ')+' |');
 detail.push('','## '+title,'',stat.note,'',file('Sketch and model',id+'-painted-match.png')+' · '+file('Four views',id+'-painted-four-view.png')+' · '+file('Scheme sheet',id+'-schemes.png')+' · '+file('All edge measurements',id+'-edges.json')+' · '+file('Face data',id+'-delivery-coverage.json'),'');
 for(const [i,p] of entry.paints.entries()){
  const parts=id==='reaver'?[validation[id],validation['reaver-dorsal']]:[validation[id]];
  const bytes=parts.reduce((s,m)=>s+(i?m.maps[p.id].reduce((t,a)=>t+a.bytes,0):m.bytes),0);
  const prefix=id+'-painted'+(i?'-'+p.id:'');
  stat.paints.push({...p,prefix,bytes,colors:palette[id][i].split(' ')});
  mapRows.push('| '+[title,p.name,i?'Atlas swap':'Base GLB',format(bytes),(bytes/1024).toFixed(1)].join(' | ')+' |');
  const views=['hero','side','match'];
  if(id==='longshot')views.push('truss-hero');
  detail.push('- '+p.name+' · '+views.map(v=>file(v,prefix+'-'+v+'.png')).join(' · '));
 }
 if(id==='longshot'){
  detail.push('- '+file('Grey truss and sketch at the frozen camera','longshot-grey-truss-match.png'));
  for(const name of ['cockpit','truss'])detail.push('- '+name+' · '+['hero','front','side','top'].map(v=>file(v,id+'-painted-'+name+'-'+v+'.png')).join(' · '));
 }
 function edgeTable(title,rows){
  detail.push('',title,'','| Edge | Angle | Mean offset | Result |','|---|---:|---:|---|');
  for(const e of rows)detail.push('| '+[e.name,e.angleDeg.toFixed(2)+'°',e.meanPx.toFixed(2)+' px',e.pass?'Pass':'Miss'].join(' | ')+' |');
 }
 if(id==='longshot'){
  const frame=edges.filter(e=>/cage|^diagonal brace|^(far )?roof (edge|grille)/i.test(e.name));
  assert.equal(frame.length,8);
  edgeTable('### Truss and roof',frame);
 }
 edgeTable('### Largest edge errors',edges.slice(0,Math.max(10,failed.length)));
 detail.push('','| Visible face | Reference px² | Delivery px² | Change |','|---|---:|---:|---:|');
 for(const f of faces)detail.push('| '+[f.name,f.sketchPx2.toFixed(2),f.visiblePx2.toFixed(2),f.errorPercent.toFixed(2)+'%'].join(' | ')+' |');
 ships.push(stat);
}
report.push('','Longshot’s mitred X sits between the two sketched spars. The front members have a face width of '+mirror.truss.section.toFixed(4)+' units and a depth of '+mirror.truss.depth.toFixed(4)+' along the hull. The maximum mirror error over all rails, braces and returns is '+Math.max(...mirror.truss.pairs.map(p=>p.maximum)).toFixed(6)+' game units. The limit is 0.001. The wing residual is '+mirror.maximumWingError+' and the cabin residual is '+mirror.maximumCapsuleError.toPrecision(3)+' game units. The top and forward glazing have no centre post.','',
 'The camera report describes the centred principal point assumption and the inferred hidden surfaces. The central X adds triangular openings between the two traced spars. At the measured bank, the symmetric brow projects more steeply than the drawing. The edge tables include every miss. The other three hulls are unchanged in the editable source. The delivery meshes omit occluded triangles. The small recessed openings on Reaver and Longshot use painted depth inside the original lip. Longshot’s internal circular hardware has fewer radial segments.','',
 file('Cameras, reconstruction and measured pairs','REPORT.md')+' · '+file('Mirror data','longshot-mirror.json')+' · '+file('Five projected outlines','delivery-profiles.json')+' · '+file('True-scale lineup','lineup.png')+' · '+file('GLB validation','validation.json'),'',
 '## Download sizes','',
 'File sizes are compressed asset bytes before HTTP overhead. Reaver includes both the hull and turret. Night raider adds a matte surface map and red navigation emission. Other alternate schemes need only colour atlases. The viewer reuses geometry, tangents and UVs for every scheme. The catalog entries are staged separately from the live fleet.','',
 '| Hull | Scheme | Payload | Bytes | KiB |','|---|---|---|---:|---:|',...mapRows,...detail,'');
await writeFile(out+'/DELIVERY.md',report.join('\n'));
await writeFile(out+'/delivery.json',JSON.stringify(ships,null,2));
const source=await readFile(new URL('./paint-gallery.html',import.meta.url),'utf8');
await writeFile(out+'/index.html',source.replace('@@ships@@',JSON.stringify(ships)));
process.chdir('/Users/mhoeppner/Desktop/Voidrunner');
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--enable-unsafe-swiftshader','--mute-audio']});
try {
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const base=pathToFileURL(out+'/').href;
 await page.goto(base+'index.html');
 async function sheet(filename,w,h,body){
  await page.setViewportSize({width:w,height:h});
  await page.setContent('<style>*{box-sizing:border-box}body{display:flex;margin:0;background:#34454c;gap:3px;color:#edebdf;font:500 27px system-ui}article,figure{flex:1;background:#132029;min-width:0;margin:0;position:relative}img{display:block;width:100%;object-fit:contain}header{padding:24px 32px;background:#0d191f}small{display:block;font:600 16px monospace;text-transform:uppercase;letter-spacing:2px;color:#f4b77d;margin-bottom:8px}main{display:grid;grid-template-columns:1fr 1fr;width:100%;gap:3px}figure img{height:100%;position:absolute}figcaption{position:absolute;top:17px;left:25px;text-transform:uppercase;letter-spacing:2px;font:600 17px monospace;color:#d4dfe2}</style>'+body);
  await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())));
  await page.screenshot({path:out+'/'+filename+'.png'});
 }
 for(const s of ships){
  await sheet(s.id+'-schemes',3006,1474,s.paints.map((p,i)=>'<article><header><small>'+s.title+' &nbsp; / &nbsp; 0'+(i+1)+'</small>'+p.name+'</header><img src="'+base+p.prefix+'-hero.png"><img src="'+base+p.prefix+'-side.png"></article>').join(''));
  await sheet(s.id+'-painted-four-view',2003,1303,'<main>'+['top','side','front','rear'].map(v=>'<figure style="height:650px"><img src="'+base+s.id+'-painted-'+v+'.png"><figcaption>'+v+'</figcaption></figure>').join('')+'</main>');
 }
 for(const url of [base+'index.html',server+'/output/pirate-fighters-v3/']){
  await page.goto(url);
  await page.setViewportSize({width:1390,height:840});
  await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())));
  for(const s of ships)for(const p of s.paints){
   const section=page.locator('#'+s.id);
   await section.locator('[data-paint="'+p.id+'"]').click();
   await section.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
   assert.ok((await section.locator('.hero img').getAttribute('src')).endsWith(p.prefix+'-match.png'));
   assert.ok((await section.locator('.views img').first().getAttribute('src')).endsWith(p.prefix+'-side.png'));
  }
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
 }
 await page.goto(server+'/tools/assets/pirate-blockouts/review.html?id=reaver&paint=original');
 await page.waitForFunction(()=>window.review!=null);
 await page.selectOption('select','night-raider');
 await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('reaver-dorsal-night-raider.webp')));
 await page.waitForFunction(()=>!document.querySelector('select').disabled);
 assert.ok(await page.evaluate(()=>review.checkRig()));
 const frame=()=>page.evaluate(()=>document.querySelector('canvas').toDataURL());
 const rest=await frame();
 await page.locator('#yaw').press('End');
 const turned=await frame();
 await page.locator('#pitch').press('End');
 const elevated=await frame();
 assert.ok(rest!==turned&&turned!==elevated);
 assert.deepEqual(errors,[]);
 console.log('Verified GLB masks, 12 scheme pairs, local and served galleries, mobile width and articulated turret.');
}finally{await browser.close()}
