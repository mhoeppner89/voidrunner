import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';
await isolateBrowserProfiles(import.meta.url,['desktop','iphone']);
const base=process.env.VR_BASE_URL??'http://127.0.0.1:4193',out='output/story-investment';await mkdir(out,{recursive:true});
for(const [name,engine,device]of [['desktop',chromium,{viewport:{width:1440,height:900}}],['iphone',webkit,devices['iPhone 13 landscape']]]){
 if(!process.env.VR_PROFILES?.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle=swiftshader']}:{})});const errors=[];
 try{const p=await browser.newPage({...device,serviceWorkers:'block'});p.setDefaultTimeout(180000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0}));const A=window.AudioContext??window.webkitAudioContext;if(A)A.prototype.resume=async function(){await this.suspend();};});
 await p.goto(base+'/game.html?startup-probe=1');await p.waitForFunction(()=>window.__VOID_PRIVATEER__);await p.evaluate(()=>void __VOID_PRIVATEER__.newGame());await p.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared&&document.querySelector('#loading-screen').classList.contains('is-hidden'));
 await p.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();cancelAnimationFrame(r.frameId);r.audio.setVolumes(0,0);r.ui.hideStory();r.ui.closeAdventure(false);r.ui.concourseArrivalPending=false;r.save.quests.find(q=>q.id==='the-spare-key').stepId='earn-standing';r.save.player.credits=10000;r.save.player.dockedAt='helix';r.ui.showDock(r.save,'helix');});
 const press=async selector=>device.isMobile?p.locator(selector).tap():p.locator(selector).click();await press('[data-ui-command="story"]');await p.locator('#story-panel').waitFor({state:'visible'});const text=await p.locator('#story-panel').innerText();assert.match(text,/Verdiene Geld und rüste dein Schiff auf/);assert.doesNotMatch(text,/Schiffsvorbereitung|Bargeld|Fracht zählt|%/);
 const fit=await p.locator('.story-card').evaluate(e=>{const b=e.getBoundingClientRect();return{fits:b.left>=0&&b.right<=innerWidth+1&&b.top>=0&&b.bottom<=innerHeight+1,overflow:e.scrollWidth>e.clientWidth+1};});assert.ok(fit.fits&&!fit.overflow,JSON.stringify(fit));await p.screenshot({path:`${out}/${name}.png`});
 await p.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.save.player.credits=200000;r.ui.renderStory();});
 assert.equal(await p.locator('#story-panel').innerText(),text);
 await press('[data-ui-command="close-story"]');
 await p.evaluate(()=>__VOID_PRIVATEER__.getRuntime().queueTutorialMaraCall());
 await p.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().ui.adventure?.conversationId==='tutorial-mara-cairn');
 assert.deepEqual(errors,[]);await writeFile(`${out}/${name}.json`,JSON.stringify({text,fit,errors},null,2));console.log(name,'Story objective, layout and Mara call passed');
 }finally{await browser.close();}
}
