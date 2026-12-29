import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out='output/combat-feedback';await mkdir(out,{recursive:true});const report=[];
for(const [name,engine,device] of [['desktop',chromium,{viewport:{width:1440,height:900}}],['android',chromium,devices['Pixel 7 landscape']],['iphone',webkit,devices['iPhone 13 landscape']]]) {
 if(process.env.VR_PROFILES&&!process.env.VR_PROFILES.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle=swiftshader']}:{})});
 try {
  const page=await browser.newPage({...device,serviceWorkers:'block'}),errors=[];page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0}));const A=window.AudioContext??window.webkitAudioContext;if(A)A.prototype.resume=async function(){await this.suspend();};});
  await page.goto(`${process.env.VR_BASE_URL??'http://127.0.0.1:4192'}/game.html?startup-probe=1`);await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.startArena).catch(async e=>{await writeFile(`${out}/${name}-failure.json`,JSON.stringify({errors,message:String(e)},null,2));throw e;});
  await page.evaluate(()=>__VOID_PRIVATEER__.startArena('open','2v3','veteran'));
  const collapse=await page.evaluate(()=>{
   const r=__VOID_PRIVATEER__.getRuntime();r.audio.setVolumes(0,0);cancelAnimationFrame(r.frameId);const calls=[];r.audio.playCockpit=(effect)=>calls.push(effect);
   r.deathTimer=0;r.shieldBreakFeedbackAt=undefined;r.save.settings.easyMode=false;r.save.player.shield=5;r.save.player.hull=r.playerStats().hull;r.damagePlayer(8,'test',false);
   const target=r.ships.find(s=>s.hostile);target.shield=5;target.hull=100;target.poweredDown=true;r.save.player.currentTargetId=target.id;r.damageShip(target,6,'player');
   r.syncRender(0,performance.now());r.ui.updateHud(r.buildHudModel());r.renderer.render();
   const ticker=document.querySelector('#screen-event-ticker .ticker-line'),bounds=ticker.getBoundingClientRect();
   return{calls,status:r.ownMonitorStatus,title:ticker.title,label:ticker.textContent,target:r.monitorStatus,fits:ticker.scrollWidth<=ticker.clientWidth+1&&bounds.left>=0&&bounds.right<=innerWidth+1};
  });
  assert.deepEqual(collapse.calls,['shieldBreak','hit','targetShieldBreak']);assert.equal(collapse.title,collapse.status);assert.equal(collapse.label,collapse.status);assert.ok(collapse.target);assert.ok(collapse.fits,`${name}: collapse notice overflow`);
  await page.screenshot({path:`${out}/${name}-collapse.png`});
  const empty=await page.evaluate(()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),calls=[];r.audio.playCockpit=effect=>calls.push(effect);r.save.player.energy=0;
   for(let i=0;i<60;i++){r.save.world.time+=1/60;r.gunCooldown=0;r.fireMountedPlayerGuns();}
   r.ui.updateHud(r.buildHudModel());const ticker=document.querySelector('#screen-event-ticker .ticker-line');return{calls,status:r.ownMonitorStatus,title:ticker.title,fits:ticker.scrollWidth<=ticker.clientWidth+1};
  });
  assert.deepEqual(empty.calls,['capacitorEmpty']);assert.equal(empty.title,empty.status);assert.ok(empty.fits);assert.deepEqual(errors,[]);
  const loss=await page.evaluate(async()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),v=r.renderer,p=r.save.player;
   // This test skips the whole deployment in one synchronous loop. Give
   // the starter exterior its normal chance to finish loading first.
   await v.glbShipLoading.get('kestrel');
   while(r.deploymentRemaining>0)r.updateSimulation(1/60,{});
   let blasts=0;
   r.audio.play=cue=>{if(cue==='explosion')blasts++;};
   const advance=steps=>{
    for(let i=0;i<steps;i++)r.updateSimulation(1/60,{});
    r.syncRender(steps/60,performance.now());
   };
   const hidden=()=>getComputedStyle(document.querySelector('#hud')).display==='none';
   p.shield=0;
   r.damagePlayer(10000,'weapons fire',true);
   const timer=r.deathTimer;
   advance(2);
   const cockpit=!hidden();
   advance(12);
   const shot=v.pilotLoss,hull=shot?.hull;
   if(!shot)throw Error('Missing exterior: '+JSON.stringify({timer,hull:p.shipId,models:[...v.glbShipModels.keys()],lost:v.contextLost,reduced:r.save.settings.reducedDamageEffects,motion:v.motionPreference?.matches}));
   const exterior=hidden() && hull?.parent===v.scene && v.camera.position.distanceTo(hull.position)>shot.radius;
   advance(27);
   const pieces=shot?.anchor?.userData.wreckSections?.length;
   const fractured=hidden() && !hull?.parent && pieces>1;
   advance(30);
   advance(56);
   const clock=r.save.world.time;
   const before=shot.remnant.group.position.clone();
   // Almost six seconds after the breakup. Debris moves, deadlines do not.
   for(let i=0;i<9;i++)advance(29);
   const lingering=hidden() && shot.remnant.group.position.distanceTo(before)>0
    && shot.remnant.group.getWorldPosition(before).distanceTo(shot.centre)<.001
    && r.save.world.time===clock && r.deathTimer>0;
   advance(11);
   const recovered=!hidden() && !v.pilotLoss && !r.deathTimer && r.save.player.hull>0;
   return {timer,cockpit,exterior,fractured,lingering,blasts,recovered};
  });
  assert.deepEqual(loss,{timer:6.62,cockpit:true,exterior:true,fractured:true,lingering:true,blasts:1,recovered:true});
  assert.deepEqual(errors,[]);
  report.push({name,collapse,empty,loss,errors});console.log(name,'combat feedback stays on cockpit monitors; muted');
 } finally {await browser.close();}
}
await writeFile(`${out}/report.json`,JSON.stringify(report,null,2));
