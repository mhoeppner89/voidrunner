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
  await page.addInitScript(()=>{localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0,language:'de'}));const C=window.AudioContext??window.webkitAudioContext;if(C)C.prototype.resume=async function(){await this.suspend();};});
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
  await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().save.quests.find(q=>q.id==='the-spare-key').flags['heard-throttle']);
  await page.waitForFunction(()=>document.querySelector('#comms-bar')?.textContent.includes('Vollgas'));

  const flight=await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
    cancelAnimationFrame(r.frameId);
    window.lessonTick=seconds=>{
      for(let i=0;i<seconds*4;i++){r.save.world.time+=.25;r.updateTutorialCampaignRuntime();}
      r.ui.updateHud(r.buildHudModel());
      return [r.flightCue?.level??0,r.ui.flightPrompt??'',r.ui.root.dataset.lesson??''];
    };
    return [p.navTargetId,p.currentTargetId,r.tutorialSummary().stepId,!!r.flightCue,!!r.ui.touchGuidePending];
  });
  assert.deepEqual(flight,['vesper','vesper','fly-vesper',true,false]);
  const fits=()=>page.locator('#screen-target-readout').evaluate(e=>e.scrollHeight<=e.clientHeight+1 && e.scrollWidth<=e.clientWidth+1 && e.textContent.trim().length>0);
  const panel=async(id,label)=>{
    const el=page.locator('.cockpit-screen-'+id+' .lesson-legend');
    assert.match(await el.innerText(),label);
    assert.ok(await el.evaluate(e=>e.offsetHeight<e.parentElement.clientHeight*.25 && e.scrollWidth<=e.clientWidth+1));
  };
  const initial=await page.evaluate(()=>lessonTick(0));
  assert.equal(initial[2],'thrust');assert.match(initial[1],/VOLLER SCHUB/);assert.ok(await fits());
  await panel('own',/TEMPO/);
  const rin=await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,ship=r.ships.find(h=>h.tutorialCompanion);
    const v=r.tmpA.fromArray(ship.position).sub(r.tmpB.fromArray(p.position)).applyQuaternion(r.tmpQ.fromArray(p.rotation).invert());
    window.flyLesson=(seconds,fire=false)=>{
      for(let i=0;i<seconds*60;i++){
        r.updateTutorialRadio();r.updateSimulation(1/60,{pitch:0,yaw:0,roll:0,throttleDelta:0,fire});
      }
      r.syncRender(1/60,performance.now());r.ui.updateHud(r.buildHudModel());
      return [r.flightCue?.key,r.ui.flightPrompt,r.ui.commsMessage?.line];
    };
    window.faceLesson=pos=>{
      const dir=r.tmpA.fromArray(pos).sub(r.tmpB.fromArray(p.position)).normalize();
      r.tmpQ.setFromUnitVectors(r.tmpB.set(0,0,-1),dir).toArray(p.rotation);
      r.resetPlayerInterpolation(true);
    };
    return [ship.id,v.z];
  });
  assert.ok(rin[1]<-80,'Rin starts ahead');
  await page.waitForTimeout(300);
  await page.screenshot({path:out+'/'+name+'-rin.png'});
  const target=await page.evaluate(()=>{__VOID_PRIVATEER__.getRuntime().save.player.throttle=1;return flyLesson(3);});
  assert.equal(target[0],'targeting');assert.match(target[2],/Kontakte/);
  await panel('target',/ZIEL WECHSELN/);
  await page.screenshot({path:out+'/'+name+'-target.png'});
  const targetScreen=page.locator('.cockpit-screen-target');
  const readTarget=()=>page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),input=r.input.getActions();
    r.handleActions(input);lessonTick(.25);
    return [r.save.player.currentTargetId,input.targetNext,input.targetNearestHostile];
  });
  const clickTarget=async delay=>{
    if(name!=='desktop'&&!delay)return targetScreen.tap();
    await targetScreen.click({delay});
  };
  await clickTarget(0);
  assert.deepEqual(await readTarget(),[rin[0],true,false]);
  const steer=await page.evaluate(()=>flyLesson(1));
  assert.equal(steer[0],'steer');assert.match(steer[2],/Fadenkreuz/);
  await panel('radar',/VORAUS/);
  await page.screenshot({path:out+'/'+name+'-steer.png'});
  const launch=await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime();faceLesson(r.ships.find(h=>h.tutorialCompanion).position);
    return flyLesson(.65);
  });
  assert.equal(launch[0],'pod');assert.match(launch[2],/leere Kapsel/);
  await page.screenshot({path:out+'/'+name+'-pod.png'});
  const priority=await page.evaluate(()=>flyLesson(3));
  assert.equal(priority[0],'priority');assert.match(priority[2],/feindlich/);
  await panel('target',/HALTEN.*NÄCHSTER GEGNER/);
  await page.screenshot({path:out+'/'+name+'-hold.png'});
  const pod=await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().flightCase.id);
  await clickTarget(480);
  assert.deepEqual(await readTarget(),[pod,false,true]);
  const fire=await page.evaluate(()=>flyLesson(1));
  assert.equal(fire[0],'shoot');assert.match(fire[2],/feuer/i);
  assert.ok(await fits(),'clipped fire prompt');
  await page.waitForTimeout(150); // Let the lock bracket settle after the simulated second.
  assert.equal(await page.locator('#target-bracket i').first().evaluate(e=>getComputedStyle(e).borderTopColor),'rgb(255, 107, 94)');
  await page.screenshot({path:out+'/'+name+'-shoot.png'});
  const hit=await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime();faceLesson(r.pickupStore.getPos(r.flightCase.slot,r.tmpC).toArray());
    flyLesson(.35,true);
    return r.save.quests.find(q=>q.id==='the-spare-key').flags.rinChallenge;
  });
  assert.equal(hit,'hit');
  const chart=await page.evaluate(()=>flyLesson(4));
  assert.equal(chart[0],'chart');assert.match(chart[2],/Systemkarte/);
  await panel('radar',/SYSTEMKARTE/);
  await page.screenshot({path:out+'/'+name+'-chart.png'});
  await press(page.locator('#radar'));
  const vesper=page.locator('.map-node[data-map-target-id="vesper"]');
  await vesper.waitFor({state:'visible'});
  assert.ok(await vesper.evaluate(e=>e.classList.contains('lesson-destination')));
  await page.screenshot({path:out+'/'+name+'-map.png'});
  await press(vesper);
  assert.ok(await page.locator('#map-panel').isHidden());
  assert.deepEqual(await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
    return [p.navTargetId,p.currentTargetId,r.save.quests.find(q=>q.id==='the-spare-key').flags['used-chart']];
  }),['vesper','vesper',true]);
  const direction=await page.evaluate(()=>flyLesson(1));
  assert.ok(['align','nose'].includes(direction[0]),JSON.stringify(direction));
  assert.match(direction[2],/Vesper|Kolonie/);
  await page.screenshot({path:out+'/'+name+'-align.png'});
  const moving=await page.evaluate(async()=>{
    const {LOCATIONS}=await import('/src/game/data.js');
    faceLesson(LOCATIONS.vesper.position);
    flyLesson(1);
    return lessonTick(0);
  });
  const ready=moving;
  assert.equal(ready[2],'drive');
  assert.match(ready[1],name==='desktop'?/^J /:/ANTIPPEN/);
  assert.ok(await fits(),'clipped drive prompt');
  await page.screenshot({path:out+'/'+name+'-drive.png'});
  const approach=await page.evaluate(async()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
    const {LOCATIONS}=await import('/src/game/data.js'),v=LOCATIONS.vesper;
    r.ui.clearPilotLine();r.resetPlayerInterpolation(true);
    r.toggleHyperdrive();
    if(!r.autopilot)throw Error('Jump rejected '+r.hyperdriveStatus);
    const rin=r.ships.find(h=>h.tutorialCompanion);
    const tick=()=>{r.updateTutorialRadio();r.updateSimulation(1/60,{});};
    for(let i=0;i<1800&&r.autopilot;i++)tick();
    if(r.autopilot||!r.tutorialVesperApproach())throw Error('Missed Vesper');
    for(let i=0;i<180;i++)tick();
    r.syncRender(1/60,performance.now());r.ui.updateHud(r.buildHudModel());
    return {gap:Math.hypot(...rin.position.map((x,i)=>x-p.position[i])),range:Math.hypot(...p.position.map((x,i)=>x-v.position[i]))-v.dockRadius};
  });
  assert.ok(approach.gap<150 && approach.range>0 && approach.range<950,JSON.stringify(approach));
  await page.screenshot({path:out+'/'+name+'-arrival.png'});
  const boost=await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
    p.throttle=1;
    r.tmpA.set(0,0,-r.playerStats().maxSpeed).applyQuaternion(r.tmpQ.fromArray(p.rotation)).toArray(p.velocity);
    return lessonTick(1);
  });
  assert.equal(boost[2],'boost');assert.match(boost[1],/NACHBRENNER/);
  assert.ok(await fits(),'clipped boost instruction');
  await page.screenshot({path:out+'/'+name+'-boost.png'});
  const stopped=await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
    r.ui.clearPilotLine();p.velocity.fill(0);p.throttle=0;
    lessonTick(15);r.ui.clearPilotLine();return lessonTick(9);
  });
  assert.equal(stopped[2],'thrust');assert.match(stopped[1],/SCHUB/);
  assert.ok(await fits(),'clipped throttle instruction');
  await page.waitForTimeout(500);
  await page.screenshot({path:out+'/'+name+'-thrust.png'});
  const drift=await page.evaluate(async()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
    const {LOCATIONS}=await import('/src/game/data.js'),v=LOCATIONS.vesper;
    p.position.splice(0,3,...v.position);p.position[2]+=v.dockRadius-5;
    p.velocity[2]=-40;r.coasting=true;
    return lessonTick(10);
  });
  assert.match(drift[1],name==='desktop'?/^I /:/UNTEN/);
  assert.ok(await fits(),'clipped braking instruction');
  const lost=await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime();r.save.player.currentTargetId=undefined;
    return lessonTick(10);
  });
  assert.equal(lost[2],'radar');
  assert.match(lost[1],/VESPER/);
  assert.ok(await fits(),'clipped navigation instruction');
  if(name!=='desktop')assert.equal(await page.locator('#game-shell').evaluate(e=>e.style.getPropertyValue('--lesson-angle')),'90deg');
  assert.deepEqual(errors,[]);
  console.log(name,'Rin, pod launch, hold, live shot, map, jump, boost and braking passed');
 }catch(e){
  if(page){
    console.log(await page.evaluate(()=>{const r=window.__VOID_PRIVATEER__?.getRuntime();return [r?.ui.concourseShip?.phase,r?.tutorialSummary()?.stepId,r?.save.world.time,r?.save.player.throttle,r?.ui.commsMessage?.line,r?.nextChatterAt,r?.ships.filter(h=>h.tutorialCompanion).map(h=>h.storyPersonId)];}).catch(()=>null),errors.slice(0,3));
    await page.screenshot({path:out+'/'+name+'-failed.png'}).catch(()=>{});
  }
  throw e;
 }finally{await browser.close();}
}
