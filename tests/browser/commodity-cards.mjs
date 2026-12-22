import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out='output/commodity-cards',base=process.env.VR_BASE_URL??'http://127.0.0.1:4192';await mkdir(out,{recursive:true});const report=[];
for(const [name,engine,device] of [['desktop',chromium,{viewport:{width:1440,height:900}}],['android',chromium,devices['Pixel 7 landscape']],['iphone',webkit,devices['iPhone 13 landscape']]]){
 if(process.env.VR_PROFILES&&!process.env.VR_PROFILES.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle=swiftshader']}:{})});
 try{
  const page=await browser.newPage({...device,serviceWorkers:'allow'});page.setDefaultTimeout(60000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('__VOID_PRIVATEER_PROBE_LANG__','de');localStorage.setItem('voidrunner-lang','de');localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0}));const C=window.AudioContext??window.webkitAudioContext;if(C)C.prototype.resume=async function(){await this.suspend();};});
  await page.goto(`${base}/game.html?revision=0.8.2gi`);await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);await page.waitForFunction(()=>navigator.serviceWorker.controller);await page.reload();await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);await page.locator('[data-ui-command="new"]').click();await page.locator('[data-ui-command="confirm-new-career"]').click();await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared&&document.querySelector('#loading-screen').classList.contains('is-hidden'),null,{timeout:120000});await page.locator('[data-ui-command="close-story"]').click();
  // Helix only buys gold. Carry a unit to exercise the full ten-card layout.
  await page.evaluate(async()=>{const r=__VOID_PRIVATEER__.getRuntime();r.save.player.cargo.gold=1;r.audio.setVolumes(0,0);await Promise.allSettled([...r.renderer.glbShipLoading.values(),...(r.renderer.stationModelLoads?.values()??[])]);cancelAnimationFrame(r.frameId);r.save.quests.find(q=>q.id==='the-spare-key').stepId='buy-supplies';r.ui.showDock(r.save,'helix');r.ui.openMarketPoint('commodities');});
  const layout=async()=>page.locator('.commodity-catalog').evaluate(e=>{const cards=[...e.querySelectorAll('.commodity-card')];return{width:innerWidth,height:innerHeight,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,cards:cards.map(c=>{const b=c.getBoundingClientRect(),i=c.querySelector('.commodity-art').getBoundingClientRect(),p=c.querySelector('.commodity-card-price').getBoundingClientRect();return{text:c.innerText,x:b.x,y:b.y,right:b.right,bottom:b.bottom,overflow:c.scrollWidth>c.clientWidth+1,priceBeside:p.left>=i.right&&p.top<i.bottom&&p.bottom>i.top};})};});
  const check=async label=>{const l=await layout();assert.equal(l.cards.length,10);assert.ok(l.scrollHeight<=l.clientHeight+1&&l.scrollWidth<=l.clientWidth+1,`${name} ${label}: catalog scrolls`);for(const c of l.cards){assert.ok(c.x>=0&&c.y>=0&&c.right<=l.width&&c.bottom<=l.height,`${name} ${label}: card outside screen ${JSON.stringify(c)}`);assert.ok(!c.overflow,`${name}: text clips ${JSON.stringify(c)}`);assert.ok(c.priceBeside,`${name}: price is not beside symbol`);}return l;};
  const expected={food:'Protein',water:'Wasser',medicine:'Medigel',electronics:'Elektronik',machinery:'Maschinen',ore:'Erz',gold:'Gold',scrap:'Schrott',luxuries:'Luxusgüter',arms:'Waffen'};
  for(const [id,label]of Object.entries(expected))assert.equal(await page.locator(`.commodity-card[data-commodity-id="${id}"] .commodity-card-copy b`).textContent(),label);
  assert.equal(await page.locator('.commodity-card[data-commodity-id="arms"] .commodity-card-copy b').evaluate(e=>getComputedStyle(e).color),'rgb(240, 92, 67)');
  const thumbnails = page.locator('.commodity-card .commodity-art img');
  assert.equal(await thumbnails.count(), Object.keys(expected).length);
  await thumbnails.evaluateAll(images => Promise.all(images.map(image => image.decode())));
  const initial=await check('initial');await page.screenshot({path:`${out}/${name}-catalog.png`});
  const old=await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.player.cargo.food??0);
  await page.locator('.commodity-card[data-commodity-id="food"]').click();await page.locator('[data-trade^="buy:food:"]').first().click();assert.ok(await page.evaluate(old=>(__VOID_PRIVATEER__.getRuntime().save.player.cargo.food??0)>old,old));
  const loaded=await check('with cargo');await page.screenshot({path:`${out}/${name}-cargo.png`});await page.locator('.commodity-card[data-commodity-id="arms"]').click();assert.equal(await page.locator('.trade-ticket-hero h3').textContent(),'Waffen');assert.equal(await page.locator('.trade-ticket-hero h3').evaluate(e=>getComputedStyle(e).color),'rgb(240, 92, 67)');await page.screenshot({path:`${out}/${name}-weapons.png`});
  const rin=await page.evaluate(async()=>{const {ADVENTURE_DIALOGUES}=await import('/src/game/adventureDialogues.js');return ADVENTURE_DIALOGUES.rin.nodes.legal.text;});assert.match(rin.de,/rot markierte Waffenfracht.*Schmuggelware/);assert.match(rin.en,/Weapons cargo marked red.*contraband/);
  // The actual ticket price and charted route determine which comparison is best.
  await page.evaluate(() => {
    const r = __VOID_PRIVATEER__.getRuntime();
    r.skipTutorial();
    const world = r.save.world;
    world.market.helix.food.lastPrice = 35;
    world.marketIntel = {helix: {food: {price: 99}}};
    for (const [id, price, seenAt] of [['rook', 33, 50], ['vesper', 58, 10], ['azure', 58, 20],
      ['meridian-prime', 58, 30], ['haven', 55, 40], ['nacre', 61, 30]]) {
      world.marketIntel[id] = {food: {price, seenAt}};
    }
    r.ui.showDock(r.save, 'helix'); r.ui.openMarketPoint('commodities');
  });
  await page.locator('[data-commodity-id="food"]').click();
  const lot = page.locator('.trade-hero-art img');
  await lot.evaluate(img => img.decode());
  assert.ok(await lot.evaluate(img => img.naturalWidth >= 200));
  await page.locator('[data-market-qty="all"]').click();
  const sale = page.locator('[data-trade^="sell:food:"]');
  assert.ok(await sale.isEnabled());
  const quantity = await page.evaluate(() => __VOID_PRIVATEER__.getRuntime().save.player.cargo.food);
  assert.equal(await sale.getAttribute('data-trade'), 'sell:food:' + quantity);
  const rack = page.locator('.commodity-catalog');
  const order = () => rack.locator('[data-commodity-id]').evaluateAll(el => el.map(e=>e.dataset.commodityId));
  const before = await order();
  await page.locator('[data-market-qty="buy"]').click();
  await page.locator('[data-market-qty="max"]').click();
  assert.ok(await page.locator('[data-trade^="buy:food:"]').isEnabled());
  assert.deepEqual(await order(), before);
  assert.ok(await rack.isVisible());
  const best = page.locator('.best-known-route [data-mission-course]');
  assert.equal(await best.getAttribute('data-mission-course'), 'nacre');
  assert.deepEqual(await page.locator('.route-intelligence li [data-mission-course]').evaluateAll(keys => keys.map(k => k.dataset.missionCourse)),
    ['nacre', 'azure', 'vesper', 'meridian-prime']);
  await best.click();
  const plotted = await page.evaluate(() => {
    const {player, world} = __VOID_PRIVATEER__.getRuntime().save;
    return {dock: player.dockedAt, destination: world.plannedDestinationId};
  });
  assert.deepEqual(plotted, {dock:'helix', destination:'nacre'});
  assert.deepEqual(errors,[]);report.push({name,initial,loaded,errors});console.log(name,'commodity cards and purchase passed');
 }finally{await browser.close();}
}
await writeFile(`${out}/report.json`,JSON.stringify(report,null,2));
