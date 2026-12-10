// Fixed review poses use the real career encounter, damage and Arena order paths.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';
await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone11','se2']);
const profile=process.env.VR_PROFILES,desktop=profile==='desktop',iphone=['se2','iphone11'].includes(profile);
const options=desktop?{viewport:{width:1440,height:900}}:devices[iphone?(profile==='se2'?'iPhone SE (3rd gen) landscape':'iPhone 11 landscape'):'Pixel 7 landscape'];
assert.ok(options,profile);
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=await (iphone?webkit:chromium).launch(iphone?{}:{executablePath:existsSync(chrome)?chrome:undefined,args:['--mute-audio','--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
const out='output/gameplay-depth',errors=[],state={};
await mkdir(out,{recursive:true});
try{
 const page=await browser.newPage({...options,serviceWorkers:'block'});page.setDefaultTimeout(90000);
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('Frame error'))errors.push(m.text());});
 await page.addInitScript(()=>{localStorage.setItem('voidrunner-lang','en');localStorage.setItem('__VOID_PRIVATEER_PROBE_LANG__','en');localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,language:'en',vibration:false}));const A=window.AudioContext??window.webkitAudioContext;if(A)A.prototype.resume=async function(){await this.suspend();};});
 await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4173')+'/game.html?startup-probe=1');
 await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);
 if(desktop){
  await page.evaluate(()=>__VOID_PRIVATEER__.newGame());
  await page.evaluate(async()=>{
   const r=__VOID_PRIVATEER__.getRuntime();r.skipTutorial();r.audio.setVolumes(0,0);await r.launch();cancelAnimationFrame(r.frameId);
   const p=r.save.player;r.ships.length=0;Object.assign(p,{systemId:'meridian',position:[1800,0,1500],velocity:[0,0,0],rotation:[0,0,0,1],throttle:0});
   r.renderer.setSystem(p.systemId);r.activeInstanceId=undefined;r.updateActiveInstance(true);r.resetPlayerInterpolation(true);
   for(const hull of ['talon','blade','vanguard','scrapper'])r.renderer.ensureGlbShipModel(hull);
   await Promise.all(['talon','blade','vanguard','scrapper'].map(h=>r.renderer.glbShipLoading.get(h)));
   r.ui.clearPilotLine();r.tutorialRadioUntil=0;r.ui.showHud();
  });
  state.backup=await page.evaluate(async()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,w=r.save.world;
   const {tickMemory}=await import('/src/game/careerMemory.js'),T=await import('/vendor/three.module.min.js');
   p.reputation.concord=45;const enemy=r.spawnShip('pirate',[1820,0,1060]);r.stageHunterGroup(enemy,[],{forceTrack:true});
   const start=w.time;tickMemory(r);w.time+=20;tickMemory(r);
   const wing=r.ships.filter(s=>s.backup);if(wing.length!==2)throw Error('Missing backup at '+(w.time-start));
   const target=wing[0];
   const dir=new T.Vector3(...target.position).sub(new T.Vector3(...p.position)).normalize();
   p.position=new T.Vector3(...target.position).addScaledVector(dir,-140).toArray();
   new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),dir).toArray(p.rotation);
   r.resetPlayerInterpolation(true);r.selectTarget('ship',target.id,'automatic');
   for(let i=0;i<24;i++){w.time+=1/60;r.renderer.updateWorld(1/60);r.syncRender(1/60,performance.now()+i*20);}
   return {ships:wing.map(s=>s.name),speaker:r.ui.commsMessage?.callsign,line:r.ui.commsMessage?.line};
  });
  assert.equal(state.backup.speaker,state.backup.ships[0]);await page.screenshot({path:out+'/backup.png'});
  state.rival=await page.evaluate(async()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,w=r.save.world,T=await import('/vendor/three.module.min.js');
   const {rememberPilot,spawnRival}=await import('/src/game/careerMemory.js');
   r.ships.length=0;r.ui.clearPilotLine();
   p.position=[1800,0,1500];
   const old=r.spawnShip('pirate',[1800,0,1000],undefined,'Ash Moth',{tier:'ace',temperament:'steady'},{hullId:'scrapper'});
   old.crippled=true;rememberPilot(r,old,'player-ran');old.hull=-1;
   const rival=spawnRival(r,[1800,0,250]);
   const entryDistance=new T.Vector3(...p.position).distanceTo(new T.Vector3(...rival.position));
   // Frame the inbound ship during its call from a closer cockpit position.
   p.position=[1803,2,320];p.rotation=[0,0,0,1];r.resetPlayerInterpolation(true);
   Object.assign(rival,{identifiedByPlayer:true,scanned:true,playerSensorAwareness:1});
   r.selectTarget('ship',rival.id,'automatic');
   for(let i=0;i<42;i++){w.time+=1/60;r.renderer.updateWorld(1/60);r.syncRender(1/60,performance.now()+i*20);}
   return {entryDistance,meetings:w.rival.meetings,speaker:r.ui.commsMessage?.callsign,line:r.ui.commsMessage?.line};
  });
  assert.equal(state.rival.speaker,'Ash Moth');assert.match(state.rival.line,/Meridian/);await page.screenshot({path:out+'/rival.png'});
  state.guns=await page.evaluate(async()=>{
   const r=__VOID_PRIVATEER__.getRuntime(),w=r.save.world,ship=r.ships.find(s=>s.rival && s.hull>0);
   r.ui.clearPilotLine();r.nextChatterAt=0;ship.rotation=[0,Math.sin(1.30),0,Math.cos(1.30)];ship.prevRotation?.set(ship.rotation);
   ship.velocity=[0,0,0];ship.dark=false;ship.shield=0;
   r.save.player.position=[1800,2,275];r.resetPlayerInterpolation(true);
   r.damageShip(ship,ship.maxHull*.20,'player',ship.position,{kind:'pulse'},r.save.player.position,true);
   r.monitorStatus='';r.monitorStatusUntil=0;r.hyperdriveStatusUntil=0;
   for(let i=0;i<50;i++){w.time+=1/60;r.renderer.updateWorld(1/60);r.syncRender(1/60,performance.now()+i*20);}
   const mesh=r.renderer.shipMeshes.get(ship.id);
   return {damaged:ship.gunsDamaged,nose:mesh.userData.damageGun?.toArray(),emitted:mesh.userData.damageAcc?.[14],readout:document.querySelector('#screen-target-readout').textContent};
  });
  assert.ok(state.guns.damaged && state.guns.nose && Number.isFinite(state.guns.emitted),JSON.stringify(state.guns));assert.match(state.guns.readout,/GUNS DAMAGED/);
  await page.screenshot({path:out+'/guns.png'});
 }
 state.ready=await page.evaluate(async()=>{
  const {newArenaRun,writeArenaRun}=await import('/src/game/arenaRun.js'),{wingmanFitFor}=await import('/src/game/shipPool.js');
  const save=newArenaRun(false,175);Object.assign(save.arenaRun,{wave:8,hullChosen:true,rewardChosen:true,openingPicks:2,decisions:{8:true},wingmen:[{id:'wing-1',name:'Dorn Halver',hullId:'talon',fit:wingmanFitFor('talon'),order:'aggressive',alive:true}]});
  const {loadoutFor}=await import('/src/game/outfitting.js');
  const fit=save.player.outfitting.loadouts[save.player.shipId];fit.guns[0]='pulse-cannon';
  if(!loadoutFor(save.player).guns.some(Boolean))throw Error('Missing starter gun');
  writeArenaRun(save);await __VOID_PRIVATEER__.startArenaRun(true);
  const r=__VOID_PRIVATEER__.getRuntime();r.audio.setVolumes(0,0);cancelAnimationFrame(r.frameId);
  r.ui.showArenaRun(r.save);
  const row=document.querySelector('#arena-panel .run-orders-wing'),buttons=[...row.querySelectorAll('button')];
  const labels=buttons.map(b=>b.textContent.trim()),hint=row.querySelector('small')?.textContent;
  for(const button of buttons){
   const b=button.getBoundingClientRect();
   if(b.width<=0 || b.left<0 || b.right>innerWidth+1 || button.scrollWidth>button.clientWidth+1)throw Error('Order button clipped: '+button.textContent);
  }
  await r.startRunWave();if(r.save.arenaRun.phase!=='combat')throw Error('Review wave failed to start');
  while(r.save.arenaRun.countdown>0)r.updateSimulation(1/60,{});
  r.ui.clearPilotLine();r.syncRender(1/60,performance.now());return {labels,hint};
 });
 assert.deepEqual(state.ready.labels,['ATTACK','COVER ME','DRAW FIRE','BREAK OFF']);assert.equal(state.ready.hint,'Attack my mark or the nearest hostile.');
 const chip=page.locator('#hud-wing-tactics [data-wing-index="0"]');
 await chip.click();await chip.click();
 state.draw=await page.evaluate(async()=>{
  const r=__VOID_PRIVATEER__.getRuntime(),p=r.save.player,w=r.save.world,T=await import('/vendor/three.module.min.js');
  const el=document.querySelector('#hud-wing-tactics [data-wing-index="0"]'),text=el.lastElementChild;
  const bounds=text.getBoundingClientRect(),card=el.getBoundingClientRect();
  const wing=r.ships.find(s=>s.arenaRunWingman);
  if(wing.wingOrder!=='drawfire')throw Error('Wrong order '+wing.wingOrder);
  // Two clear, side-on lanes. Each hostile starts locked on the pilot.
  const enemies=r.ships.filter(s=>s.arenaRunEnemy && !s.capitalClass).slice(0,2);
  while(enemies.length<2){const ship=r.spawnShip('pirate',[0,0,0]);ship.arenaRunEnemy=true;enemies.push(ship);}
  r.ships=[wing,...enemies];r.ui.hideArena();p.rotation=[0,0,0,1];p.throttle=0;r.resetPlayerInterpolation(true);
  function pose(ship,x,z){ship.position=[p.position[0]+x,p.position[1],p.position[2]+z];ship.velocity.fill(0);ship.prevPosition?.set(ship.position);}
  pose(wing,37,-110);pose(enemies[0],-26,-130);pose(enemies[1],-38,-175);
  for(const enemy of enemies){enemy.targetId='player';enemy.hostile=true;enemy.playerAwareness=1;enemy.dark=false;}
  for(const enemy of enemies){
   r.applyWingmanOrder(wing,0);wing.targetId=enemy.id;
   const dir=new T.Vector3(...enemy.position).sub(new T.Vector3(...wing.position)).normalize();
   new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,-1),dir).toArray(wing.rotation);
   r.fireNpcGun(wing,dir,{index:0,target:enemy,targetId:enemy.id});
   r.resolveShipTarget(enemy);w.time+=1;wing.combatFit.fireAt.fill(0);
  }
  for(const enemy of enemies)for(let i=0;i<30;i++)r.updateShip(enemy,1/60,new T.Vector3(...p.position));
  for(const ship of r.ships){ship.prevPosition?.set(ship.position);ship.prevRotation?.set(ship.rotation);}
  r.selectTarget('ship',enemies[0].id,'automatic');r.syncRender(1/60,performance.now()+1200);
  return {order:el.dataset.wingOrder,label:text.textContent,fits:bounds.left>=card.left && bounds.right<=card.right,
   viewport:[innerWidth,innerHeight],wing:wing.id,targets:enemies.map(s=>s.targetId),reason:enemies.map(s=>s.npcTargetReason)};
 });
 assert.ok(state.draw.fits);assert.equal(state.draw.label,'DRAW');assert.deepEqual(state.draw.targets,[state.draw.wing,state.draw.wing]);
 await page.screenshot({path:out+'/'+(desktop?'draw-fire':'draw-fire-'+profile)+'.png'});
 state.labels=await page.evaluate(async()=>{
  const {prepareLanguage,setLanguage}=await import('/src/game/i18n.js');
  const r=__VOID_PRIVATEER__.getRuntime(),crew=r.ui.wingTacticsCrew.map(entry=>({...entry}));
  const result={};
  for(const lang of ['en','de']){
   await prepareLanguage(lang);setLanguage(lang);
   result[lang]=[];
   for(const order of ['aggressive','defensive','drawfire','breakoff']){
    r.ui.setWingTactics([{...crew[0],order}],1);
    const el=document.querySelector('#hud-wing-tactics [data-wing-index="0"]'),label=el.lastElementChild;
    const text=label.getBoundingClientRect(),card=el.getBoundingClientRect();
    if(text.width===0 || text.left<card.left-1 || text.right>card.right+1)throw Error(lang+' label exceeds plaque: '+label.textContent);
    result[lang].push(label.textContent);
   }
  }
  setLanguage('en');r.ui.setWingTactics(crew,crew.length);return result;
 });
 assert.deepEqual(state.labels.en,['ATK','CVR','DRAW','OFF']);assert.equal(state.labels.de[2],'ZIEH');
 assert.deepEqual(errors,[]);await writeFile(out+'/'+profile+'.json',JSON.stringify({...state,errors},null,2));console.log(profile,JSON.stringify(state));
 await page.close();
}catch(error){console.error(profile,error);throw error;}finally{await browser.close();}
