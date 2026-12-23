import {chromium, webkit, devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';
await isolateBrowserProfiles(import.meta.url,['android','desktop','iphone']);
const profile=process.env.VR_PROFILES, apple=profile==='iphone', desktop=profile==='desktop';
const browser=await (apple?webkit:chromium).launch(apple?{}:{channel:'chrome',args:['--mute-audio','--use-angle='+(process.env.VR_ANGLE??'swiftshader')]});
const out='output/pass-b';
await mkdir(out,{recursive:true});
try {
 const p=await browser.newPage({...(desktop?{viewport:{width:1366,height:768}}:devices[apple?'iPhone 13 landscape':'Pixel 7 landscape']),locale:desktop?'en-US':'de-DE',deviceScaleFactor:1,serviceWorkers:'block'});
 p.setDefaultTimeout(45000);
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await p.addInitScript(()=>{localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0}));const A=window.AudioContext??window.webkitAudioContext;if(A) A.prototype.resume=async function(){await this.suspend()};});
 const click=selector=>p.locator(selector+':visible').first()[desktop?'click':'tap']();
 const cmd=id=>click('[data-ui-command="'+id+'"]');
 const shot=async label=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:out+'/'+profile+'-'+label+'.jpg',quality:94});console.log(profile,label)};
 const live=()=>p.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared && document.querySelector('#loading-screen').classList.contains('is-hidden'));
 await p.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4233')+'/game.html');
 await cmd('arena');await cmd('observer-start');await live();
 await click('[data-observer-preset="3v3"]');await cmd('observer-start-battle');
 await cmd('observer-toggle-pause');
 await cmd('observer-follow');
 await p.waitForFunction(()=>!!__VOID_PRIVATEER__.getRuntime().observerFollowId);
 await cmd('observer-toggle-pause');
 await p.waitForTimeout(850);
 await cmd('observer-toggle-pause');
 await p.waitForTimeout(250);
 assert.ok(await p.evaluate(()=>{
  const r=__VOID_PRIVATEER__.getRuntime(),s=r.ships.find(a=>a.id===r.observerFollowId);
  return s && Math.hypot(s.position[0]-r.renderer.camera.position.x,s.position[2]-r.renderer.camera.position.z)<6;
 }));
 await shot('follow');
 await cmd('observer-center');
 assert.ok(await p.evaluate(()=>!__VOID_PRIVATEER__.getRuntime().observerFollowId));
 await p.evaluate(()=>{
  const r=__VOID_PRIVATEER__.getRuntime(), blue=r.ships.find(a=>a.observerTeam==='blue');
  for(const ship of r.ships.filter(a=>a.observerTeam==='red'))r.damageShip(ship,1e6,blue.id);
  r.updateObserverBattleState();r.syncRender(0,performance.now());
 });
 await p.locator('#observer-report').waitFor();
 assert.equal(await p.locator('#observer-report [data-team=blue] td').last().textContent(),'3');
 await shot('result');await cmd('observer-restart');
 await p.locator('#observer-report').waitFor({state:'hidden'});
 await cmd('observer-exit');
 await cmd('arena');await cmd('new-arena-run');await live();
 const pick=id=>click('[data-run-action="'+id+'"]');
 await pick('hull');await pick('reward');await shot('draw');await pick('accept');await pick('reward');await pick('accept');
 await p.locator('#run-countdown em').waitFor();await live();await shot('opening');
 await p.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().save.arenaRun.countdown<=0);
 await p.evaluate(()=>{
  const r=__VOID_PRIVATEER__.getRuntime();
  const target=r.ships.find(s=>s.hostile);
  r.damagePlayer(1e5,'beam fire',true,{id:'beam',kind:'beam',hudNameKey:'BEAM'},undefined,undefined,target?.id);
 });
 await p.locator('.run-result .impact-report').waitFor();
 await shot('loss');
 await p.evaluate(async()=>{
  const r=__VOID_PRIVATEER__.getRuntime(),run=r.save.arenaRun;
  const {RUN_WAVES}=await import('/src/game/arenaRun.js');
  const wave=RUN_WAVES.findIndex(w=>w.objective?.kind==='stop')+1;
  Object.assign(run,{phase:'prepare',wave,cleared:wave,hullChosen:true,rewardChosen:true,rewardForfeited:true,decisions:{[wave]:true}});
  r.save.player.hull=r.playerStats().hull;
  r.ui.showArenaRun(r.save);
 });
 await p.locator('.run-forfeit').waitFor();await shot('forfeit');
 assert.deepEqual(errors,[]);
} finally {await browser.close()}
