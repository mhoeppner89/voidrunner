import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const profile=process.env.VR_PROFILES,desktop=profile==='desktop',iphone=profile==='iphone';
const out='output/sell-junk',base=process.env.VR_BASE_URL??'http://127.0.0.1:4287';
await mkdir(out,{recursive:true});
const browser=await (iphone?webkit:chromium).launch({headless:true,...(iphone?{}:{
 executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle=swiftshader']
})});
try{
 const page=await browser.newPage({...(desktop?{viewport:{width:1440,height:900}}:devices[iphone?'iPhone 13 landscape':'Pixel 7 landscape']),serviceWorkers:'block'});
 page.setDefaultTimeout(90000);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
 await page.addInitScript(language=>{
  localStorage.setItem('voidrunner-lang',language);
  localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,language}));
  const audio=window.AudioContext??window.webkitAudioContext;
  if(audio)audio.prototype.resume=async function(){await this.suspend();};
 },desktop?'en':'de');
 const command=name=>page.locator(`[data-ui-command="${name}"]`);
 const activate=target=>desktop?target.click():target.tap();
 const capture=async name=>{
  await page.waitForFunction(()=>!document.querySelector('#dock-screen.is-entering, #dock-screen .is-entering'));
  await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished.catch(()=>{}))));
  await page.screenshot({path:`${out}/${profile}-${name}.png`,scale:'css'});
 };
 await page.goto(`${base}/game.html`);
 await command('new').click();
 await command('skip-new-career').click();
 await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared&&document.querySelector('#loading-screen').classList.contains('is-hidden'),null,{timeout:90000});
 const wallet=await page.evaluate(async()=>{
  const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
  cancelAnimationFrame(r.frameId);
  const {createEquipmentRecord,refreshInventoryProjection}=await import('/src/game/equipmentInventory.js');
  const fit=p.outfitting.loadouts[p.shipId];
  for(const id of fit.guns)p.inventory.items[id].tier=2;
  for(const [index,base] of ['pulse-cannon','gauss-cannon','ion-blaster','ripper','mortar','beam-emitter','pulse-cannon','gauss-cannon'].entries()){
   const item=createEquipmentRecord(base,{id:'loot-test-'+index,...(index%3===1?{rarity:'uncommon',affixes:['efficient']}:{}),
    location:index<2?{kind:'cargo'}:{kind:'station',stationId:p.dockedAt}});
   p.inventory.items[item.id]=item;
  }
  p.cargo.food=2;p.cargo.water=1;
  refreshInventoryProjection(p);
  r.ui.openMarketPoint('equipment');
  r.ui.fittingBay=false;r.ui.inventoryTab='cargo';
  r.ui.refreshDock(r.save);
  return p.credits;
 });
 await page.evaluate(()=>document.fonts.ready);
 const key=command('sell-junk'),confirm=command('confirm-junk'),rows=command('junk-keep');
 assert.match(await key.innerText(),/8/);
 await capture('outfitter');
 await activate(key);
 assert.equal(await rows.count(),8);
 assert.equal(await rows.locator('.item-icon').count(),8);
 assert.ok(await confirm.evaluate(e=>document.activeElement===e));
 await activate(rows.nth(1));
 assert.equal(await rows.nth(1).getAttribute('aria-pressed'),'true');
 assert.match(await confirm.innerText(),/7/);
 assert.equal(await page.locator('#junk-sale .sx-chip b').innerText(),'7');
 await capture('sheet');
 const list=page.locator('#junk-sale .sx-scroll');
 if(!desktop)assert.ok(await list.evaluate(e=>e.scrollHeight>e.clientHeight));
 await list.evaluate(e=>e.scrollTop=e.scrollHeight);
 assert.ok(await confirm.evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
 await page.evaluate(()=>{const c=__VOID_PRIVATEER__.getRuntime().ui.controller;c.back(c.scope());});
 await page.locator('#junk-sale').waitFor({state:'detached'});
 assert.match(await key.innerText(),/7/);
 await activate(page.locator('[data-inventory-id="loot-test-1"]'));
 const keep=page.locator('[data-inventory-action="keep"]');
 assert.equal(await keep.getAttribute('aria-pressed'),'true');
 await activate(keep);
 assert.match(await key.innerText(),/8/);
 await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.openMarketPoint('commodities'));
 assert.ok(await command('sell-cargo').isVisible());
 await capture('market');
 if(!desktop){
  const viewport=page.viewportSize();
  await page.setViewportSize({width:568,height:320});
  await page.evaluate(async()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,{LOCATIONS}=await import('/src/game/data.js');
   p.reputation[LOCATIONS[p.dockedAt].faction]=-30;
   r.ui.refreshDock(r.save);
  });
  assert.ok(await key.isDisabled());
  await capture('closed');
  await page.evaluate(async()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,{LOCATIONS}=await import('/src/game/data.js');
   p.reputation[LOCATIONS[p.dockedAt].faction]=0;
   r.ui.refreshDock(r.save);
  });
  await page.setViewportSize(viewport);
 }
 await activate(key);
 await activate(rows.first());
 await activate(confirm);
 await page.locator('#junk-sale').waitFor({state:'detached'});
 assert.equal(await key.count(),0);
 assert.ok(await page.locator('#console-notice').isVisible());
 const after=await page.evaluate(()=>{
  const p=__VOID_PRIVATEER__.getRuntime().save.player;
  return {credits:p.credits,kept:p.inventory.items['loot-test-0'].keep,locker:Object.keys(p.outfitting.locker).filter(id=>id.startsWith('loot-test-'))};
 });
 assert.equal(after.credits,wallet+17200);
 assert.deepEqual(after.locker,['loot-test-0']);
 assert.equal(after.kept,true);
 if(desktop){
  // With the only remaining part unmarked, sell directly from the outfitter.
  await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.openMarketPoint('equipment'));
  if(await page.locator('.fitting-bay [data-inventory-action="locker"]').isVisible())await page.locator('.fitting-bay [data-inventory-action="locker"]').click();
  await activate(page.locator('[data-inventory-id="loot-test-0"]'));
  await activate(keep);
  await activate(key);
  await activate(confirm);
  await page.locator('#junk-sale').waitFor({state:'detached'});
  assert.equal(await key.count(),0);
  assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.player.credits),wallet+18400);
 }
 assert.deepEqual(errors,[]);
 console.log(profile,'outfitter, sheet, Keep, controller Back and market sale passed');
}finally{await browser.close();}
