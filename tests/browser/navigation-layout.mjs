import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const out='output/navigation-layout',base=process.env.VR_BASE_URL??'http://127.0.0.1:4192';await mkdir(out,{recursive:true});const report=JSON.parse(await readFile(`${out}/report.json`,'utf8').catch(()=>'[]'));
for(const [name,engine,device] of [['desktop',chromium,{viewport:{width:1440,height:900}}],['android',chromium,devices['Pixel 7 landscape']],['iphone',webkit,devices['iPhone 13 landscape']]]){
 if(process.env.VR_PROFILE&&name!==process.env.VR_PROFILE)continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle=swiftshader']}:{})});
 try{
  const page=await browser.newPage({...device,serviceWorkers:'allow'});page.setDefaultTimeout(60000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0}));const C=window.AudioContext??window.webkitAudioContext;if(C)C.prototype.resume=async function(){await this.suspend();};});
  await page.goto(`${base}/game.html?revision=0.8.2gm`);await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);await page.waitForFunction(()=>navigator.serviceWorker.controller);await page.reload();await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);await page.evaluate(()=>__VOID_PRIVATEER__.newGame());await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared&&document.querySelector('#loading-screen').classList.contains('is-hidden'));
  await page.evaluate(async()=>{const r=__VOID_PRIVATEER__.getRuntime();r.audio.setVolumes(0,0);r.ui.hideStory(false);r.save.quests.find(q=>q.id==='the-spare-key').stepId='flight-checks';await r.launch();r.ui.concourseShip?.skipAtmosphere();r.ui.concourseShip?.skipLanding();});
  // Let the first flight frame dismiss the dock's loading overlay before freezing.
  await page.waitForFunction(()=>document.querySelector('#loading-screen').classList.contains('is-hidden')&&!__VOID_PRIVATEER__.getRuntime().save.player.dockedAt);
  await page.evaluate(()=>cancelAnimationFrame(__VOID_PRIVATEER__.getRuntime().frameId));
  await page.evaluate(count=>{window.__mapContactCount=count;},Number(process.env.VR_CONTACT_COUNT??32));
  const sizes=name==='desktop'?[['wide',{width:1440,height:900}],['reported',{width:843,height:380}]]:[[name,null]],screens=[];
  for(const [size,viewport]of sizes){if(process.env.VR_SIZE&&size!==process.env.VR_SIZE)continue;if(viewport)await page.setViewportSize(viewport);
   for(const systemId of ['helios-verge','meridian','redwake','pale-ring','acheron'].filter(id=>!process.env.VR_SYSTEM||id===process.env.VR_SYSTEM)){
    await page.evaluate(async systemId=>{const r=__VOID_PRIVATEER__.getRuntime(),{LOCATIONS}=await import('/src/game/data.js');const p=r.save.player;p.systemId=systemId;p.position.splice(0,3,0,0,0);const ids=Object.keys(LOCATIONS).filter(id=>LOCATIONS[id].systemId===systemId);p.navTargetId=systemId==='helios-verge'?'vesper':ids[0];p.currentTargetId=p.navTargetId;r.save.quests.find(q=>q.id==='the-spare-key').stepId=systemId==='helios-verge'?'flight-checks':'earn-standing';const model=r.buildNavigationMapModel();model.navLocationIds=ids;model.contacts=Array.from({length:Number(window.__mapContactCount??32)},(_,i)=>({id:`layout-contact-${i}`,kind:'ship',name:i===0?'Rin Vek · Second Light':i===1?'MV 532':i===2?'MV 377':'Long contact name · Independent freighter '+i,subtitle:'Trader · Independents',distance:57+i*41,x:(i%5)/5-.5,y:(i%7)/7-.5}));r.ui.showMap(model);},systemId);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
    const layout=await page.locator('#map-panel').evaluate(e=>{
     const bounds=n=>{const b=n.getBoundingClientRect();return{x:b.x,y:b.y,right:b.right,bottom:b.bottom,width:b.width,height:b.height};};const card=e.querySelector('.map-card'),section=e.querySelector('.local-map-section'),list=e.querySelector('.contact-list'),chart=e.querySelector('.sector-system-map');list.scrollTop=list.scrollHeight;
     return{width:innerWidth,height:innerHeight,card:bounds(card),outerOverflow:card.scrollHeight>card.clientHeight+2,section:bounds(section),list:bounds(list),scrollHeight:list.scrollHeight,clientHeight:list.clientHeight,last:bounds(list.lastElementChild),chart:bounds(chart),nodes:[...chart.querySelectorAll('.map-node')].map(n=>({id:n.dataset.mapTargetId,...bounds(n),textOverflow:n.querySelector('b').scrollWidth>n.querySelector('b').clientWidth+1})),rowOverflow:[...list.children].some(n=>n.scrollWidth>n.clientWidth+1)};
    });
    await page.locator('.contact-list').evaluate(e=>{e.scrollTop=0;});
    await page.screenshot({path:`${out}/${name}-${size}-${systemId}.png`});
    assert.ok(layout.card.x>=0&&layout.card.y>=0&&layout.card.right<=layout.width+1&&layout.card.bottom<=layout.height+1,`${name}/${size}/${systemId}: map outside screen`);assert.ok(!layout.outerOverflow,`${name}/${size}: map card clips/scrolls outside its layout`);assert.ok(Math.abs(layout.section.bottom-layout.list.bottom)<3,`${name}/${size}: unused space below contact list`);assert.ok(layout.scrollHeight>=layout.clientHeight&&layout.clientHeight>60);assert.ok(layout.last.bottom<=layout.list.bottom+1&&layout.last.y>=layout.list.y,`${name}: final contact cannot be reached`);assert.ok(!layout.rowOverflow,`${name}: contact text escapes row`);
    for(const n of layout.nodes){assert.ok(!n.textOverflow,`${name}/${size}/${systemId}: destination text overflows ${n.id}`);assert.ok(n.x>=layout.chart.x-1&&n.y>=layout.chart.y-1&&n.right<=layout.chart.right+1&&n.bottom<=layout.chart.bottom+1,`${name}/${size}/${systemId}: node outside chart ${n.id}`);}
    for(const [index,a] of layout.nodes.entries())for(const b of layout.nodes.slice(index+1)){
     const overlap=Math.min(a.right,b.right)>Math.max(a.x,b.x)&&Math.min(a.bottom,b.bottom)>Math.max(a.y,b.y);
     assert.ok(!overlap,`${name}/${size}/${systemId}: ${a.id} overlaps ${b.id}`);
    }
    screens.push({size,systemId,layout});
    await page.locator('[data-map-view="galaxy"]').click();assert.equal(await page.locator('#map-sector-view').isVisible(),false);assert.ok(await page.locator('#map-galaxy-view').isVisible());const galaxy=await page.locator('.galaxy-map-stage').boundingBox();assert.ok(galaxy.y+galaxy.height<=layout.height+1);await page.screenshot({path:`${out}/${name}-${size}-${systemId}-galaxy.png`});await page.locator('[data-map-view="sector"]').click();assert.ok(await page.locator('#map-sector-view').isVisible());
   }
  }
  await page.evaluate(async()=>{const r=__VOID_PRIVATEER__.getRuntime();r.save.player.systemId='helios-verge';r.save.player.navTargetId='shardbelt';r.ui.showMap(r.buildNavigationMapModel());});await page.locator('.map-node[data-map-target-id="vesper"]').click();assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.player.navTargetId),'vesper');assert.ok(await page.locator('#map-panel').isHidden());assert.deepEqual(errors,[]);const previous=report.find(p=>p.name===name);if(previous){previous.screens=previous.screens.filter(s=>!screens.some(n=>n.size===s.size&&n.systemId===s.systemId)).concat(screens);previous.errors=errors;}else report.push({name,screens,errors});console.log(name,'requested systems, scrolling, sector/galaxy and destination selection passed');
 }finally{await browser.close();}
}
await writeFile(`${out}/report.json`,JSON.stringify(report,null,2));
