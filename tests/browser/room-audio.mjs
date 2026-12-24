import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';
await isolateBrowserProfiles(import.meta.url);
const phone=process.env.VR_PROFILES==='iphone', base=process.env.VR_BASE_URL??'http://127.0.0.1:4192';
const browser=await (phone?webkit:chromium).launch({headless:true,...(phone?{}:{args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-angle='+(process.env.VR_ANGLE??'swiftshader')]})});
try {
 const page=await browser.newPage({...(phone?devices['iPhone 13 landscape']:{viewport:{width:1180,height:700}}),serviceWorkers:'block'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(75000);
 await page.addInitScript(()=>{
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(node,...args){
   if(node!==this.context.destination)return connect.call(this,node,...args);
   const silent=this.context.createGain();silent.gain.value=0;
   connect.call(silent,node);return connect.call(this,silent,...args);
  };
  window.started=[];
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.loop&&this.loopStart===.25)started.push(this.loopEnd-this.loopStart);
   return start.apply(this,args);
  };
 });
 await page.goto(base+'/tools/playtest/sound-review/rooms.html');
 await page.locator('#play').click();
 await page.locator('#details button:enabled').first().waitFor();
 await page.locator('#talk').click();
 assert.equal(await page.locator('#details button:enabled').count(),0);
 await page.locator('#talk').click();
 await page.locator('#details button:enabled').first().click();
 await page.locator('[data-id=blackglass]').click();
 await page.waitForFunction(()=>started.includes(40));
 await page.locator('[data-id=azure]').click();
 await page.locator('[data-id=concourse]').click();
 await page.waitForFunction(()=>started.includes(43));
 assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
 await page.locator('#play').click();
 assert.deepEqual(errors,[]);
 console.log(phone?'WebKit':'Chromium','review passed');
 if(!phone){
  await page.goto(base+'/game.html?startup-probe=1');
  await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);
  await page.locator('[data-ui-command="new"]').click();
  await page.locator('[data-ui-command="skip-new-career"]').click();
  await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.audio.ambience?.rooms.current?.loop);
  await page.evaluate(()=>{
   window.r=__VOID_PRIVATEER__.getRuntime();
   window.rooms=r.audio.ambience.rooms;
   window.events=[];
   const cue=rooms.cue.bind(rooms);
   rooms.cue=(name,...args)=>{if(rooms.current.clips.has(name)) events.push(name);return cue(name,...args);};
  });
  const check=async bed=>{
   await page.waitForFunction(id=>rooms.current?.profile.bed===id&&rooms.current.loop,bed);
   const result=await page.evaluate(async()=>{
    const s=rooms.current;await s.ready;
    return {duration:s.loop.buffer.duration,rate:s.loop.buffer.sampleRate,loaded:s.clips.size,expected:new Set([...s.profile.local,...s.profile.distant,...s.profile.sync??[]]).size};
   });
   assert.equal(result.rate,24000);assert.equal(result.loaded,result.expected);
   console.log(bed,result);
  };
  await check('concourse');
  await page.waitForFunction(()=>events.includes('tug'),null,{timeout:20000});
  await page.waitForFunction(()=>events.includes('jet')&&events.includes('crate'),null,{timeout:26000});
  console.log('Concourse cues',await page.evaluate(()=>events));
  await page.evaluate(()=>{events.length=0;r.ui.switchToTerminal('bar');});
  await check('bar');
  await page.waitForFunction(()=>events.includes('chips')&&events.includes('cards'),null,{timeout:18000});
  await page.waitForFunction(()=>r.ui.helixRoom?.elapsed>13,null,{timeout:22000});
  console.log('Helix cues',await page.evaluate(()=>events));
  if(await page.evaluate(()=>!!r.ui.helixRoom.room.rin))assert.ok(await page.evaluate(()=>events.includes('glass')));
  await page.evaluate(()=>r.ui.switchToTerminal('bar','guilds'));await check('guild');
  await page.evaluate(()=>{events.length=0;r.ui.switchToTerminal('market');});await check('market');
  await page.waitForFunction(()=>events.includes('crate'),null,{timeout:21000});
  console.log('Market cues',await page.evaluate(()=>events));
  await page.evaluate(()=>r.ui.openMarketPoint('equipment'));await check('equipment');
  await page.evaluate(()=>r.ui.openMarketPoint('shipyard'));await check('shipyard');
  await page.evaluate(()=>r.ui.switchToTerminal('services'));await check('repair');
  await page.evaluate(()=>r.audio.setVolumes(.34,0));
  await page.waitForFunction(()=>!rooms.current);
  await page.evaluate(()=>r.audio.setVolumes(.34,.68));await check('repair');
  await page.evaluate(()=>r.launch());
  await page.waitForFunction(()=>!r.audio.stationMode&&!rooms.current);
  assert.deepEqual(errors,[]);
 }
}finally{await browser.close();}
