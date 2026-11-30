import {chromium,webkit,devices} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';
await isolateBrowserProfiles(import.meta.url);
const base=process.env.VR_BASE_URL??'http://127.0.0.1:4192',out='output/station-transitions';await mkdir(out,{recursive:true});
for(const[name,engine,device]of [['desktop',chromium,{viewport:{width:1440,height:900}}],['iphone',webkit,devices['iPhone 13 landscape']]]){
 if(process.env.VR_PROFILES&&!process.env.VR_PROFILES.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle=swiftshader']}:{})});
 try{
  const page=await browser.newPage({...device,serviceWorkers:'allow'});page.setDefaultTimeout(120000);const errors=[],shots=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text());}});
  // SwiftShader can take longer to draw the detailed close-up on a cold run.
  const phase=async value=>{try{await page.waitForFunction(value=>__VOID_PRIVATEER__.getRuntime().ui.concourseShip.phase===value,value,{timeout:name==='desktop'?60000:20000});}catch(error){const state=await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime(),u=r.ui,v=u.concourseShip;return{phase:v.phase,elapsed:v.elapsed,draws:v.renderCount,preparing:!!v.dockPreparing||!!v.transitPreparing,paused:v.paused,raf:v.raf,contextLost:v.contextLost,host:v.host?.className,connected:v.host?.isConnected,reduced:v.reducedMotion,transition:u.vesperLaunchTransition,arrival:u.concourseArrivalPending,docked:r.save.player.dockedAt,hull:r.save.player.shipId};});throw Error(`${error.message} ${JSON.stringify(state)}`);}};
  await page.addInitScript(()=>{localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0}));const C=window.AudioContext??window.webkitAudioContext;if(C)C.prototype.resume=async function(){await this.suspend();};});
  await page.goto(`${base}/game.html?revision=0.8.2jm&debug-shaders`);await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);await page.waitForFunction(()=>navigator.serviceWorker.controller);await page.reload();await page.locator('[data-ui-command="new"]').click();await page.locator('[data-ui-command="skip-new-career"]').click();
  const ready=async()=>{await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared);await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.prepareDockView());await page.waitForFunction(()=>{const r=__VOID_PRIVATEER__.getRuntime();return !r.ui.concourseArrivalPending&&r.ui.concourseShip?.model&&r.ui.concourseShip.host?.classList.contains('has-model')&&document.querySelector('#loading-screen').classList.contains('is-hidden');});};await ready();
  const ids=await page.evaluate(async()=>{
   const {STATION_DOCKS}=await import('/src/game/stationDocks.js');
   const {careerPortId}=await import('/src/game/sectorLocations.js');
   return Object.keys(STATION_DOCKS).map(id=>careerPortId(id));
  });
  const cases=(process.env.VR_RECOVERY_ONLY?[]:ids).filter(id=>!process.env.VR_STATIONS||process.env.VR_STATIONS.split(',').includes(id)).flatMap(id=>(process.env.VR_HULLS?.split(',')??['wayfarer']).map(hull=>[id,hull]));if(!process.env.VR_STATIONS&&!process.env.VR_RECOVERY_ONLY)cases.push(['helix','atlas'],['nacre','talon']);
  for(const[id,hull]of cases){
   console.log(name,id,hull);
   await page.evaluate(async({id,hull})=>{const r=__VOID_PRIVATEER__.getRuntime(),THREE=await import('three'),{LOCATIONS}=await import('/src/game/data.js'),{createOutfittingState}=await import('/src/game/outfitting.js'),{stationModelOffsetZ,stationVisualSurfaceRadius}=await import('/src/game/stationTraffic.js');r.save.player.shipId=hull;r.save.player.outfitting=createOutfittingState([hull]);r.save.player.systemId=LOCATIONS[id].systemId;r.renderer.setSystem(r.save.player.systemId);await r.renderer.ensureStationModels(r.save.player.systemId,id);r.activeInstanceId=id;r.save.player.dockedAt=undefined;r.save.player.currentTargetId=id;r.save.player.navTargetId=id;r.save.player.transponder=true;const {stationRotatePoint}=await import('/src/game/stationOrientation.js'),anchor=LOCATIONS[id].position;const center=new THREE.Vector3(...stationRotatePoint(id,[anchor[0],anchor[1],anchor[2]+stationModelOffsetZ(id)],anchor));const approach=new THREE.Vector3(...r.stationTransitData(id).berth.gate).sub(center).normalize().multiplyScalar(stationVisualSurfaceRadius(id)+150).add(center);r.save.player.position=approach.toArray();r.save.player.velocity=[0,0,0];r.save.player.throttle=0;r.ui.hideDock();r.ui.showHud();r.updateStationLandingGuidance();r.autoDockCheck();},{id,hull});
   // Docking may recall an automatically deployed defence drone first.
   await page.waitForFunction(id=>__VOID_PRIVATEER__.getRuntime().save.player.dockedAt===id,id);
   await page.waitForFunction(id=>{const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip;return v?.transit?.model?.name===`cinematic-station-${id}`&&v.phase==='entry';},id);
   assert.ok(await page.evaluate(()=>{const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip;v.render();return v.quad.material===v.transitFinish&&v.transitFinish.uniforms.tDepth.value===v.target.depthTexture;}),'exterior uses the flight finish and scene depth');
   assert.ok(await page.locator('.scene-pointers').evaluate(e=>e.inert));
   const scenery=await page.evaluate(async id=>{
    const r=__VOID_PRIVATEER__.getRuntime(),shot=r.ui.concourseShip.transit,{STATION_OCCUPANTS}=await import('/src/game/stationOccupants.js');
    const {stationYaw}=await import('/src/game/stationOrientation.js');if(Math.abs(shot.model.rotation.y-stationYaw(id))>1e-10)throw Error(id+' cinematic yaw mismatch');const flightModel=r.renderer.locationMeshes.get(id).getObjectByName('station-'+id);if(Math.abs(flightModel.rotation.y-stationYaw(id))>1e-10)throw Error(id+' flight yaw mismatch');
    const cinematic=shot.model.getObjectByName('station-docked-ships'),live=r.renderer.locationMeshes.get(id).getObjectByName('station-docked-ships');
    const {stationModelId}=await import('/src/game/stationTemplates.js'),{LOCATIONS}=await import('/src/game/data.js');
    const ships=STATION_OCCUPANTS[stationModelId(LOCATIONS[id])].ships.map(item=>{
     const a=cinematic?.getObjectByName(`berthed-${item.id??item.hull}`),b=live?.getObjectByName(`berthed-${item.id??item.hull}`);
     return {hull:item.hull,present:!!a&&!!b,sameScale:!!a&&!!b&&Math.abs(a.scale.x-b.scale.x)<1e-10};
    });
    return{ships};
   },id);
   assert.ok(scenery.ships.every(s=>s.present&&s.sameScale),`${id}: cinematic and flight parked hulls agree ${JSON.stringify(scenery)}`);

   for(const t of [.15,.5,.85]){
    const state=await page.evaluate(t=>{const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip;v.stop();const shot=v.transit,p=shot.update(t);v.applyPose(p);v.finish.uniforms.uFade.value=p.fade;v.render();v.bounds.setFromObject(v.pivot);let extent=0;for(let i=0;i<8;i++){v.point.set(i&1?v.bounds.max.x:v.bounds.min.x,i&2?v.bounds.max.y:v.bounds.min.y,i&4?v.bounds.max.z:v.bounds.min.z).project(shot.camera);extent=Math.max(extent,Math.abs(v.point.x),Math.abs(v.point.y));}return{station:shot.id,model:shot.model.name,extent,canvas:[v.target.width,v.target.height],scale:p.scale};},t);assert.ok(state.extent<.95,`hull is framed ${id} ${JSON.stringify(state)}`);shots.push({id,hull,phase:'entry',t,...state});await page.screenshot({path:`${out}/${name}-${id}-${hull}-entry-${t}.png`});
   }
   await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.concourseShip.resume());await ready();assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.player.dockedAt),id);assert.equal(await page.locator('.planet-transit').count(),0);
   await page.locator('.concourse-hover-ship').click({force:true});await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().ui.concourseShip?.phase==='exit');
   for(const t of [.15,.5,.85]){
    const state=await page.evaluate(t=>{const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip;v.stop();const p=v.transit.update(t);v.applyPose(p);v.finish.uniforms.uFade.value=p.fade;v.render();v.bounds.setFromObject(v.pivot);let extent=0;for(let i=0;i<8;i++){v.point.set(i&1?v.bounds.max.x:v.bounds.min.x,i&2?v.bounds.max.y:v.bounds.min.y,i&4?v.bounds.max.z:v.bounds.min.z).project(v.transit.camera);extent=Math.max(extent,Math.abs(v.point.x),Math.abs(v.point.y));}return{extent,scale:p.scale};},t);
    assert.ok(state.extent<.95,`${id}/${hull}: departure hull is framed ${JSON.stringify(state)}`);shots.push({id,hull,phase:'exit',t,...state});
    await page.screenshot({path:`${out}/${name}-${id}-${hull}-exit-${t}.png`});
   }
   await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.concourseShip.resume());await page.waitForFunction(()=>!__VOID_PRIVATEER__.getRuntime().save.player.dockedAt);
   const launch=await page.evaluate(async id=>{const r=__VOID_PRIVATEER__.getRuntime(),THREE=await import('three'),{stationSurfaceDistance}=await import('/src/game/stationTraffic.js'),p=r.save.player,berth=r.stationTransitData(id).berth,d=new THREE.Vector3(...berth.gate).sub(new THREE.Vector3(...berth.pad)).normalize(),f=new THREE.Vector3(0,0,-1).applyQuaternion(new THREE.Quaternion().fromArray(p.rotation));return{surface:stationSurfaceDistance(id,p.position),facing:f.dot(d),throttle:p.throttle,cinematic:!!r.ui.concourseShip.transit,paused:r.ui.concourseShip.paused};},id);assert.ok(launch.surface>50&&launch.facing>.99&&!launch.cinematic&&launch.paused,JSON.stringify(launch));
  }
  // A refused launch returns the existing concourse; skipping a film advances
  // only that shot and never bypasses the genuine docking/launch transaction.
  if(process.env.VR_RECOVERY_HULL)await page.evaluate(async hull=>{const r=__VOID_PRIVATEER__.getRuntime(),{createOutfittingState}=await import('/src/game/outfitting.js');r.save.player.shipId=hull;r.save.player.outfitting=createOutfittingState([hull]);},process.env.VR_RECOVERY_HULL);
  await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.save.player.dockedAt='helix';r.save.player.currentTargetId=undefined;r.ui.showDock(r.save,'helix');});await ready();
  console.log(name,'recovery start');await page.evaluate(()=>{const u=__VOID_PRIVATEER__.getRuntime().ui;window.realLaunch=u.actions.launch;u.actions.launch=async()=>false;u.startVesperLaunchTransition();});await phase('exit');await page.locator('.planet-transit-skip').click();await page.waitForFunction(()=>!__VOID_PRIVATEER__.getRuntime().ui.vesperLaunchTransition);assert.ok(await page.locator('.concourse-hover-ship').isEnabled());
  // Loading can finish after a menu change; it must never steal the hull or
  // reattach a cancelled canvas. Reproduce that ordering deterministically.
  const pending=await page.evaluate(async()=>{const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip,prepare=v.prepareStation,host=v.host;let release;v.prepareStation=async id=>{await new Promise(resolve=>release=resolve);return prepare.call(v,id);};try{const flight=v.playStation(host,'entry','helix',undefined,__VOID_PRIVATEER__.getRuntime().stationTransitData('helix'));v.pause();release();const result=await flight;v.resume();return{result,active:!!v.transit,home:v.pivot.parent===v.scene};}finally{v.prepareStation=prepare;}});assert.deepEqual(pending,{result:false,active:false,home:true});
  await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.startVesperLaunchTransition());await phase('exit');
  const hidden=await page.evaluate(()=>{const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip;Object.defineProperty(document,'hidden',{value:true,configurable:true});v.onVisibility();return{elapsed:v.elapsed,draws:v.renderCount};});await page.waitForTimeout(150);assert.deepEqual(await page.evaluate(()=>{const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip;return{elapsed:v.elapsed,draws:v.renderCount};}),hidden);
  await page.evaluate(()=>{delete document.hidden;__VOID_PRIVATEER__.getRuntime().ui.concourseShip.onVisibility();__VOID_PRIVATEER__.getRuntime().ui.cancelVesperLaunchTransition();});assert.equal(await page.locator('.planet-transit').count(),0);assert.ok(await page.locator('.concourse-hover-ship').isEnabled());
  if(name==='desktop'){
   await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.startVesperLaunchTransition());await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().ui.concourseShip.phase==='exit');
   await page.evaluate(()=>{window.stationLostContext=__VOID_PRIVATEER__.getRuntime().ui.concourseShip.renderer.getContext().getExtension('WEBGL_lose_context');stationLostContext.loseContext();});await page.waitForFunction(()=>!__VOID_PRIVATEER__.getRuntime().ui.vesperLaunchTransition);assert.equal(await page.locator('.planet-transit').count(),0);assert.ok(await page.locator('.concourse-hover-ship').isEnabled());await page.waitForTimeout(200);await page.evaluate(()=>stationLostContext.restoreContext());await page.waitForFunction(()=>{const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip;return !v.contextLost&&v.host.classList.contains('has-model');});
  }
  // Skip also works while shader preparation is waiting on the driver.
  const warmSkip=await page.evaluate(async()=>{
   const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip,renderer=v.renderer,compile=renderer.compile,patched=new Map();
   renderer.compile=function(...args){const result=compile.apply(this,args);for(const p of this.info.programs){if(!patched.has(p))patched.set(p,p.isReady);p.isReady=()=>false;}return result;};
   try{const flight=v.playStation(v.host,'entry','helix',undefined,__VOID_PRIVATEER__.getRuntime().stationTransitData('helix'));while(!v.transitPreparing)await new Promise(r=>setTimeout(r,10));v.skipAtmosphere();return{result:await flight,active:!!v.transit,home:v.pivot.parent===v.scene};}
   finally{renderer.compile=compile;for(const[p,ready]of patched)p.isReady=ready;v.resume();}
  });assert.deepEqual(warmSkip,{result:true,active:false,home:true});
  // A queued GPU upload can outlive compilation; skipping that wait must be
  // equally safe and must not block the page with a synchronous gl.finish().
  const gpuSkip=await page.evaluate(async()=>{
   const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip,gl=v.renderer.getContext(),fence=gl.fenceSync,wait=gl.clientWaitSync;let started=false;
   gl.fenceSync=function(...args){started=true;return fence.apply(this,args);};gl.clientWaitSync=()=>gl.TIMEOUT_EXPIRED;
   try{const flight=v.playStation(v.host,'entry','helix',undefined,__VOID_PRIVATEER__.getRuntime().stationTransitData('helix'));while(!started)await new Promise(r=>setTimeout(r,10));v.skipAtmosphere();return{result:await flight,active:!!v.transit,home:v.pivot.parent===v.scene};}
   finally{gl.fenceSync=fence;gl.clientWaitSync=wait;v.resume();}
  });assert.deepEqual(gpuSkip,{result:true,active:false,home:true});
  const resources=await page.evaluate(async()=>{const v=__VOID_PRIVATEER__.getRuntime().ui.concourseShip,host=v.host,mem=[];for(let i=0;i<3;i++){const done=v.playStation(host,'entry','helix',undefined,__VOID_PRIVATEER__.getRuntime().stationTransitData('helix'));await new Promise(resolve=>setTimeout(resolve,20));while(v.transitPreparing)await new Promise(resolve=>setTimeout(resolve,10));v.stop();if(v.transit){v.applyPose(v.transit.update(.5));v.render();mem.push({...v.renderer.info.memory});v.skipAtmosphere();}await done;}v.resume();return mem;});assert.equal(resources.length,3);assert.deepEqual(resources[1],resources[2]);
  await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.ui.actions.launch=realLaunch;r.ui.showDock(r.save,'helix',{arrival:true});});await ready();assert.equal(await page.locator('.planet-transit').count(),0);
  await page.evaluate(()=>{window.launchClicks=0;document.querySelector('.concourse-hover-ship').addEventListener('click',()=>launchClicks++);});await page.locator('.concourse-hover-ship').click({force:true});
  try{await page.waitForFunction(()=>!__VOID_PRIVATEER__.getRuntime().save.player.dockedAt,{},{timeout:15000});}catch(error){
   const state=await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime(),u=r.ui,b=document.querySelector('.concourse-hover-ship'),p=b?.getBoundingClientRect();return{clicks:launchClicks,docked:r.save.player.dockedAt,hull:r.save.player.shipId,preparing:r.launchPreparing,transition:u.vesperLaunchTransition,arrival:u.concourseArrivalPending,phase:u.concourseShip.phase,reduced:u.concourseShip.reducedMotion,terminal:u.dockTerminal,button:b?{disabled:b.disabled,box:p.toJSON(),top:document.elementFromPoint(p.x+p.width/2,p.y+p.height/2)?.outerHTML.slice(0,500)}:null,story:document.querySelector('#story-panel')?.textContent?.slice(0,300)};});await page.screenshot({path:`${out}/${name}-launch-failure.png`});throw Error(`${error.message}: ${JSON.stringify(state)}`);
  }
  assert.deepEqual(errors,[]);await writeFile(`${out}/${name}-${process.env.VR_RECOVERY_ONLY?'recovery-':process.env.VR_STATIONS?'selected-':''}report.json`,JSON.stringify({name,shots,resources,errors},null,2));console.log(name,'station films, outer approach, launch clearance, skip/refusal, reduced motion and reuse passed');
 }finally{await browser.close();}
}
