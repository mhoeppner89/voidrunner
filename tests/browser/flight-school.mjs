import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';
await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const out=process.env.VR_OUTPUT_DIR??'output/playtest/flight-school';await mkdir(out,{recursive:true});
for(const [name,engine,device]of [['desktop',chromium,{viewport:{width:1440,height:900}}],['android',chromium,devices['Pixel 7 landscape']],['iphone',webkit,devices['iPhone 13 landscape']]]){
 if(!process.env.VR_PROFILES?.split(',').includes(name))continue;
 const press=locator=>name==='desktop'?locator.click():locator.tap();
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle='+(process.env.VR_ANGLE??'swiftshader')]}:{})});
 let page;const errors=[];
 try{
  page=await browser.newPage({...device,serviceWorkers:'block'});page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.stack));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.addInitScript(()=>{localStorage.setItem('wws-touch-guide-v2','1');localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0,language:'de'}));const C=window.AudioContext??window.webkitAudioContext;if(C)C.prototype.resume=async function(){await this.suspend();};});
  await page.goto(`${process.env.VR_BASE_URL??'http://127.0.0.1:4192'}/game.html?startup-probe=1`);await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);await page.evaluate(()=>__VOID_PRIVATEER__.newGame());
  await page.evaluate(async()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),ui=r.ui;
    ui.hideStory(false);
    await ui.prepareDockView();
    r.save.world.missionSettlements=[{id:'landing',title:'Vesper delivery',outcome:'completed',guild:'merchant',reward:1000,total:1000,deposit:0,repDelta:1}];
    ui.showDock(r.save,'helix',{arrival:true});
    // Exercise the inner landing without waiting for the exterior film.
    ui.concourseAtmosphereArrival=false;
  });
  await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().ui.concourseShip?.phase==='landing');
  const landing=page.locator('.concourse-landing-skip');
  const original=await landing.elementHandle();
  await press(page.locator('[data-ui-command="dismiss-mission-settlements"]'));
  assert.equal(await original.evaluate(e=>e.isConnected),true,'dismissing the receipt replaced the landing');
  assert.equal(await page.locator('.mission-settlement').count(),0);
  assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.world.missionSettlements.length),0);
  await page.waitForFunction(()=>!__VOID_PRIVATEER__.getRuntime().ui.concourseArrivalPending);
  await page.evaluate(()=>{const ui=__VOID_PRIVATEER__.getRuntime().ui;ui.switchToTerminal('market');ui.openMarketPoint('equipment');});
  assert.equal(await page.locator('.bay-nav [data-tab="shop"]').count(),0);
  await page.locator('.fitting-bay').waitFor();
  await page.screenshot({path:out+'/'+name+'-bay.png'});
  await press(page.locator('.bay-nav [data-inventory-action="locker"]'));
  await press(page.locator('.inventory-tabs [data-tab="shop"]'));
  assert.equal(await page.locator('.equipment-inventory').getAttribute('data-inventory-view'),'shop');
  assert.deepEqual(await page.locator('.inventory-tabs button').evaluateAll(tabs=>tabs.filter(t=>t.scrollWidth>t.clientWidth+1).map(t=>t.textContent)),[]);
  await page.screenshot({path:out+'/'+name+'-stock.png'});
  await page.evaluate(async()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),q=r.save.quests.find(q=>q.id==='the-spare-key');
    r.ui.switchToTerminal('concourse');
    q.stepId='launch-helix';r.save.player.cargo.food=16;
    if(!await r.launch())throw Error('Launch failed');
  });
  await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().save.quests.find(q=>q.id==='the-spare-key').flags['heard-wing']);
  await page.waitForFunction(()=>document.querySelector('#comms-bar')?.textContent.includes('Schub'));
  await page.screenshot({path:out+'/'+name+'-rin.png'});
  const flight=await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
    p.throttle=1;
    return [p.navTargetId,p.currentTargetId,r.tutorialSummary().stepId];
  });
  assert.deepEqual(flight,['vesper','vesper','flight-checks']);
  await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().tutorialSummary().stepId==='fly-vesper');
  assert.deepEqual(errors,[]);
  console.log(name,'landing, equipment and hands-off Vesper course passed');
 }catch(e){
  if(page){
    console.log(await page.evaluate(()=>{const r=window.__VOID_PRIVATEER__?.getRuntime();return [r?.ui.concourseShip?.phase,r?.tutorialSummary()?.stepId,r?.save.world.time,r?.save.player.throttle,r?.ui.commsMessage?.line,r?.nextChatterAt,r?.ships.filter(h=>h.tutorialCompanion).map(h=>h.storyPersonId)];}).catch(()=>null),errors.slice(0,3));
    await page.screenshot({path:out+'/'+name+'-failed.png'}).catch(()=>{});
  }
  throw e;
 }finally{await browser.close();}
}
