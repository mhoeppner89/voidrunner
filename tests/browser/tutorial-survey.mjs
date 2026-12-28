import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';
await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const out='output/tutorial-survey';await mkdir(out,{recursive:true});
for(const [name,engine,device]of [['desktop',chromium,{viewport:{width:1440,height:900}}],['android',chromium,devices['Pixel 7 landscape']],['iphone',webkit,devices['iPhone 13 landscape']]]){
 if(!process.env.VR_PROFILES?.split(',').includes(name))continue;
 const press=locator=>name==='desktop'?locator.click():locator.tap();
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle=swiftshader']}:{})});
 let page;const errors=[],report=[];
 try{
  page=await browser.newPage({...device,serviceWorkers:'block'});page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.stack));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.addInitScript(()=>{localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,language:'de'}));const C=window.AudioContext??window.webkitAudioContext;if(C)C.prototype.resume=async function(){await this.suspend();};});
  await page.goto(`${process.env.VR_BASE_URL??'http://127.0.0.1:4192'}/game.html`);await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);await page.evaluate(()=>__VOID_PRIVATEER__.newGame());
  await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared&&document.querySelector('#loading-screen').classList.contains('is-hidden'));
  await page.evaluate(async()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,q=r.save.quests.find(q=>q.id==='the-spare-key');r.audio.setVolumes(0,0);cancelAnimationFrame(r.frameId);r.ui.hideStory();q.stepId='survey-graveyard';q.flags.surveyIndex=0;p.dockedAt='vesper';r.ui.showDock(r.save,'vesper');await r.launch();
   // Finish the launch handoff before taking over the frame clock for scripted jumps.
   r.frameId=requestAnimationFrame(r.frame);
   const deadline=performance.now()+90000;
   while(!r.departurePresented||!r.renderBudget){
    if(performance.now()>deadline)throw Error('Survey launch did not finish');
    await new Promise(requestAnimationFrame);
   }
   cancelAnimationFrame(r.frameId);
   window.surveyT=await import('/vendor/three.module.min.js');window.surveyData=await import('/src/game/data.js');window.survey={
    tick(seconds){const axes={pitch:0,yaw:0,roll:0,throttleDelta:0};for(let i=0;i<Math.ceil(seconds*60)&&!r.ui.isModalOpen;i++){r.updateSimulation(1/60,axes);}this.frame();},
    frame(){r.lastFrame=performance.now()-20;r.frame(performance.now());cancelAnimationFrame(r.frameId);r.syncRender(0,performance.now());r.ui.updateHud(r.buildHudModel());r.renderer.render();},
    aim(position,target){p.position.splice(0,3,...position);p.velocity.fill(0);p.angularVelocity.fill(0);p.throttle=0;const dir=new surveyT.Vector3(...target).sub(new surveyT.Vector3(...position)).normalize();p.rotation.splice(0,4,...new surveyT.Quaternion().setFromUnitVectors(new surveyT.Vector3(0,0,-1),dir).toArray());r.resetPlayerInterpolation(true);r.updateActiveInstance(true);},
   };
   r.ships=[];const m=r.ensureTutorialFieldTarget();survey.aim(m.position.map((v,i)=>v+(i===2?500:0)),m.position);await r.renderer.ensureGraveyardModels();survey.frame();
  });
  await page.screenshot({path:`${out}/${name}-survey-marker.png`});
  const probe=await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime(),b=r.buildHudModel();return{hardware:!!r.renderer.surveyMarkers?.mesh?.visible,bracket:!!document.querySelector('#target-bracket.chart-fix:not(.is-hidden)'),readout:b.target.readout,step:r.tutorialSummary().stepId};});
  assert.ok(probe.bracket&&!probe.hardware);assert.doesNotMatch(probe.readout,/SLOW|LANGSAM/);report.push(probe);
  const visit=async expected=>{
   const result=await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,m=r.tutorialFieldTarget();r.tutorialSurveyTrack=undefined;const direction=new surveyT.Vector3(...p.position).sub(new surveyT.Vector3(...m.position)).normalize(),near=new surveyT.Vector3(...m.position).addScaledVector(direction,79);survey.aim(near.toArray(),m.position);p.velocity.splice(0,3,...direction.multiplyScalar(-180).toArray());survey.tick(.1);return{step:r.tutorialSummary().stepId,index:r.save.quests.find(q=>q.id==='the-spare-key').flags.surveyIndex,error:r.frameErrorAt??null};});assert.equal(result.step,expected);assert.equal(result.error,null);return result;
  };
  const toggle=async()=>{
   if(name==='desktop'){await page.keyboard.press('b');await page.evaluate(()=>survey.frame());}
   else{await page.locator('.cockpit-screen-own .screen-bars').tap();await press(page.locator('[data-ship-section="flight"]'));await press(page.locator('[data-ui-command="transponder-toggle"]'));await press(page.locator('[data-ui-command="close-ship"]'));await page.evaluate(()=>survey.frame());}
  };
  const engage=async()=>{if(name==='desktop')await page.keyboard.press('j');else await page.locator('#hyperdrive-card').tap();};
  const expectWarning=async()=>{
   await engage();
   const warning=await page.evaluate(()=>{survey.frame();const r=__VOID_PRIVATEER__.getRuntime();return [!!r.autopilot,r.ui.commsMessage?.callsign];});
   assert.deepEqual(warning,[false,'Paul']);
  };
  await visit('survey-graveyard');
  for(const index of [1,2,3,4]){
   const setup=await page.evaluate(()=>{
    const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,m=r.ensureTutorialFieldTarget(),end=new surveyT.Vector3(...m.position),base=new surveyT.Vector3(...p.position),obstacles=r.activeFieldObstacles();let chosen;
    // Keep real collision/LOS checks: move a short distance out from behind a
    // wreck if its hull blocks the next leg rather than jumping through it.
    for(const radius of [0,200,400]){for(let j=0;j<48;j++){
     const y=1-2*(j+.5)/48,a=j*2.39996,from=new surveyT.Vector3(Math.sqrt(1-y*y)*Math.cos(a),y,Math.sqrt(1-y*y)*Math.sin(a)).multiplyScalar(radius).add(base),drop=from.clone().sub(end).normalize().multiplyScalar(508).add(end);
     p.rotation.splice(0,4,...new surveyT.Quaternion().setFromUnitVectors(new surveyT.Vector3(0,0,-1),end.clone().sub(from).normalize()).toArray());if(r.tutorialHidingPositionClear(from,obstacles)&&r.tutorialHidingPositionClear(drop,obstacles)&&!r.lineBlocked(from,drop)){chosen=from;break;}
    }if(chosen)break;}
    if(!chosen)throw Error('No clear departure vector');survey.aim(chosen.toArray(),m.position);survey.frame();return{index:r.save.quests.find(q=>q.id==='the-spare-key').flags.surveyIndex,distance:chosen.distanceTo(end),block:r.hyperdriveBlockReason(),nav:p.navTargetId};
   });assert.equal(setup.index,index);assert.ok(setup.distance>2000);assert.equal(setup.block,null);
   if(index===3){
    await expectWarning();
    await page.screenshot({path:`${out}/${name}-paul-go-dark.png`});
    await toggle();assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.player.transponder),false);
   }
   await engage();
   const jump=await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();survey.frame();if(!r.autopilot)throw Error(`Jump refused: ${r.hyperdriveStatus}`);const marker=r.tutorialFieldTarget();
    // Stop at the actual drop so combat has not advanced before the assertion.
    if(marker.id==='tutorial-survey-2'){
     for(let i=0;i<600&&r.autopilot;i++)r.updateSimulation(1/60,{pitch:0,yaw:0,roll:0,throttleDelta:0});
     if(r.tutorialSummary().stepId!=='rescue-paul'||r.ships.filter(h=>h.tutorialEncounter==='rescue'&&h.jumpArrivalAt===r.save.world.time).length!==3)
      throw Error('Expected the first rescue flight on the cruiser drop');
     survey.frame();
    }else survey.tick(8);
    return{distance:Math.hypot(...r.save.player.position.map((v,i)=>v-marker.position[i])),autopilot:r.autopilot,nav:r.save.player.navTargetId,index:r.save.quests.find(q=>q.id==='the-spare-key').flags.surveyIndex,error:r.frameErrorAt??null,status:r.hyperdriveStatus,death:r.deathTimer,events:r.ui.recentEvents.slice(-3).map(e=>e.message)};});
   assert.equal(jump.autopilot,false);assert.ok(jump.distance>=490&&jump.distance<550,JSON.stringify(jump));assert.equal(jump.index,index===2?3:index);assert.equal(jump.nav,'mourning-line');assert.equal(jump.error,null);report.push({setup,jump});console.log(name,'jump',index,jump.distance);
   if(index!==2)await visit(['','paul-sos',null,'survey-carrier','carrier-wait'][index]);
   if(index===1){
    const sos=await page.evaluate(()=>{
     const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,paul=r.ships.find(h=>h.storyPersonId==='paul');
     const fix=r.tutorialLocalWaypoint();
     survey.paul=paul;
     survey.paulPosition=[...paul.position];
     return {range:Math.hypot(...p.position.map((v,i)=>v-paul.position[i])),atFix:Math.hypot(...fix.position.map((v,i)=>v-paul.position[i])),
      wing:r.campaignWingActive(),target:p.currentTargetId,caller:r.ui.commsMessage?.callsign,raiders:r.ships.filter(h=>h.tutorialEncounter==='rescue').length};
    });
    report.push(sos);
    assert.ok(sos.range>2000&&sos.atFix<100&&!sos.wing&&!sos.raiders,JSON.stringify(sos));
    assert.equal(sos.target,'tutorial-survey-2');assert.equal(sos.caller,'Paul');
    await page.screenshot({path:`${out}/${name}-paul-sos.png`});
   }
   if(index===2){
    await page.evaluate(()=>{
     const r=__VOID_PRIVATEER__.getRuntime();
     const paul=r.ships.find(h=>h.storyPersonId==='paul');
     if(paul!==survey.paul||paul.awaitingRescue||Math.hypot(...paul.position.map((v,i)=>v-survey.paulPosition[i]))>30)
      throw Error('Paul must remain beside the cruiser through the drive and join in place');
     // Formation searches can take several half-second retries in wreckage.
     // Wait for each full flight, including the opening three ships.
     for(let wave=0;wave<3;wave++){
      const deadline=r.save.world.time+35;
      let flight;
      do{
       r.ensureTutorialEnemy();
       flight=r.ships.filter(s=>s.tutorialEncounter==='rescue'&&s.hull>0);
       if(flight.length)break;
       r.save.world.time+=.5;
      }while(r.save.world.time<=deadline);
      if(flight.length!==3)throw Error(`Rescue flight ${wave+1} has ${flight.length} ships`);
      for(const enemy of flight)r.damageShip(enemy,100000,'player',enemy.position);
     }
     // The scripted kills finish before the normal post-combat drive recovery.
     const world=r.save.world;
     world.time=Math.max(world.time,world.combatDriveReadyAt??0);
     r.updateTutorialCampaignRuntime();survey.frame();
    });
    const rescueChoice=page.locator('#adventure-panel [data-ui-command="adventure-choice"]').last();
    assert.ok(await rescueChoice.isVisible(),'Paul should call after the last flight');
    if(name==='desktop'){
     await page.keyboard.press('Escape');
     assert.ok(!await rescueChoice.isVisible());
     await page.evaluate(()=>{__VOID_PRIVATEER__.getRuntime().refreshStoryLine();survey.tick(4.5);});
     assert.ok(await rescueChoice.isVisible(),'An interrupted call should resume');
    }
    while(await rescueChoice.isVisible())await press(rescueChoice);
    await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.refreshStoryLine();if(r.tutorialSummary().stepId!=='survey-carrier')throw Error('Paul rescue did not resume survey');if(r.save.player.currentTargetId!=='tutorial-survey-3')throw Error('Missing fourth survey fix');survey.frame();});
   }
  }
  await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.save.player.velocity.fill(0);r.save.player.throttle=0;survey.tick(12);});
  assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().tutorialSummary().stepId),'hide-patrol');
  const lesson=async (label,pages=2)=>{
   let count=0;
   while(await page.locator('#adventure-panel [data-ui-command="adventure-choice"]').last().isVisible()){
    const fits=await page.locator('#adventure-panel').evaluate(e=>{const b=e.getBoundingClientRect(),buttons=[...e.querySelectorAll('.adventure-choices button')].map(x=>x.getBoundingClientRect());return e.scrollWidth<=e.clientWidth+1&&buttons.every(x=>x.left>=0&&x.right<=innerWidth+1&&x.bottom<=innerHeight+1)&&b.top>=0;});assert.ok(fits,`${name}: ${label} clips`);
    await page.screenshot({path:`${out}/${name}-${label}-${count}.png`});await press(page.locator('#adventure-panel [data-ui-command="adventure-choice"]').last());assert.ok(++count<=4);
   }
   assert.equal(count,pages,`${label}: expected ${pages} pages`);await page.evaluate(()=>{__VOID_PRIVATEER__.getRuntime().refreshStoryLine();survey.frame();});
  };
  await lesson('paul-hide');
  const hiding=await page.evaluate(()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,goal=r.ensureTutorialHidePosition(),q=r.save.quests.find(q=>q.id==='the-spare-key');
   if(!goal)throw Error('No cover position');
   // Keep the approach heading through the hangar. Do not aim at the fleet.
   const fix=q.flags['survey-position-4'];
   // Stop just short of the fix, where a physical survey probe would fill the view.
   const stop=new surveyT.Vector3(...fix).sub(new surveyT.Vector3(...goal)).setLength(9).add(new surveyT.Vector3(...goal));
   survey.aim(stop.toArray(),goal);r.playerEmissionHeat=0;r.utilityActive=false;survey.tick(1.1);
   if(r.renderer.missionMarker||!r.buildHudModel().target?.chartFix)throw Error('The hangar needs a HUD-only marker');
   return{hidden:q.flags.hiddenSince!==undefined,clear:r.tutorialHidingPositionClear(new surveyT.Vector3(...goal)),context:r.tutorialMusicContext(),audio:r.audio.currentContext};
  });
  assert.ok(hiding.hidden&&hiding.clear,JSON.stringify(hiding));assert.equal(hiding.context,'stealth');assert.equal(hiding.audio,'stealth');report.push(hiding);await page.screenshot({path:`${out}/${name}-hidden.png`});
  const crossing=await page.evaluate(async()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),v=r.renderer;
   survey.tick(8);
   await Promise.all([...v.glbShipLoading.values()]);
   // The fixed-step clock skipped eight seconds of presentation. Let the
   // model swaps and arrival fades finish before checking the actual view.
   for(let i=0;i<13;i++)r.syncRender(.1,performance.now());
   survey.frame();
   const fleet=r.tutorialFleet.ships,eye=new surveyT.Vector3(...r.save.player.position);
   const capitals=fleet.filter(s=>s.capitalClass).map(s=>{
    const mesh=v.shipMeshes.get(s.id),point=new surveyT.Vector3(...s.position);
    return{variant:s.variant,distance:eye.distanceTo(point),rendered:!!mesh?.visible&&!!mesh.userData.glb&&mesh.userData.entryCoverage===1&&v.projectToScreen(mesh.position).visible,clear:!r.lineBlocked(eye,point)};
   });
   return{count:fleet.length,guards:r.tutorialFleet.guards.length,capitals};
  });
  report.push(crossing);await page.screenshot({path:`${out}/${name}-fleet.png`});
  assert.equal(crossing.count,8);assert.equal(crossing.guards,0);
  assert.deepEqual(crossing.capitals.map(c=>c.variant).sort(),['barge','ironjaw','rookery']);
  assert.ok(crossing.capitals.filter(c=>c.distance>500&&c.rendered&&c.clear).length>=2,JSON.stringify(crossing));
  await page.evaluate(()=>survey.tick(12.5));assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().tutorialSummary().stepId),'return-helix');await lesson('paul-clear');
  await page.evaluate(()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),helix=surveyData.LOCATIONS.helix;
   // Start on a clear inbound course, outside the Helix arrival shell.
   survey.aim(helix.position.map((v,i)=>v+(i===2?6500:0)),helix.position);
   r.selectTarget('location','helix');survey.frame();
   if(r.hyperdriveBlockReason())throw Error(r.hyperdriveBlockReason().message);
  });
  await expectWarning();
  await page.screenshot({path:`${out}/${name}-paul-helix-warning.png`});
  await engage();
  await page.evaluate(()=>{
   const r=__VOID_PRIVATEER__.getRuntime();survey.frame();
   if(!r.autopilot||r.save.player.transponder!==false)throw Error('Expected dark return jump');
   survey.tick(10);
   if(r.ui.adventure?.conversationId!=='tutorial-helix-patrol')throw Error('No patrol on dark return');
  });
  await lesson('helix-patrol',4);
  assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.player.transponder),true);
  const ending=await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime(),q=r.save.quests.find(q=>q.id==='the-spare-key');return{step:q.stepId,chatter:[q.flags.hideRemark,q.flags.hideMemory,q.flags.hideDebt],context:r.tutorialMusicContext()??null,error:r.frameErrorAt??null};});assert.ok(ending.chatter.filter(Boolean).length>=2,'Paul should talk while the fleet passes, remaining lines stop once it clears');assert.equal(ending.error,null);assert.equal(ending.context,null);report.push(ending);assert.deepEqual(errors,[]);
  await writeFile(`${out}/${name}-report.json`,JSON.stringify(report,null,2));console.log(name,'survey jumps, fast visits, rescue, carrier stealth and transponder controls passed');
 }catch(e){if(page)await page.screenshot({path:`${out}/${name}-failure.png`});await writeFile(`${out}/${name}-failure.json`,JSON.stringify({error:String(e),errors,report},null,2));throw e;}finally{await browser.close();}
}
