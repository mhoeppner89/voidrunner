import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out='output/story-menus',base=process.env.VR_BASE_URL??'http://127.0.0.1:4192';await mkdir(out,{recursive:true});const report=[];
for(const [name,engine,device]of [['desktop',chromium,{viewport:{width:1440,height:900}}],['android',chromium,devices['Pixel 7 landscape']],['iphone',webkit,devices['iPhone 13 landscape']]]){
 if(process.env.VR_PROFILES&&!process.env.VR_PROFILES.split(',').includes(name))continue;
 const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle',process.env.VR_GPU==='metal'?'--use-angle=metal':'--use-angle=swiftshader']}:{})});
 try{
  const page=await browser.newPage({...device,serviceWorkers:'allow'});page.setDefaultTimeout(60000);const errors=[],dialogues=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.addInitScript(()=>{localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0}));const A=window.AudioContext??window.webkitAudioContext;if(A)A.prototype.resume=async function(){await this.suspend();};});
  await page.goto(`${base}/game.html?revision=0.8.2go`);await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);await page.waitForFunction(()=>navigator.serviceWorker.controller);await page.reload();await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);
  await page.locator('[data-ui-command="new"]').click();await page.locator('[data-ui-command="confirm-new-career"]').click();await page.locator('[data-ui-command="close-story"]').click();await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared&&document.querySelector('#loading-screen').classList.contains('is-hidden'));
  await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.audio.setVolumes(0,0);cancelAnimationFrame(r.frameId);});page.setDefaultTimeout(20000);
  const finish=async(label,pattern,optionalTopic)=>{
   await page.locator('#adventure-panel').waitFor({state:'visible'});let text='',count=0;
   while(await page.locator('#adventure-panel').isVisible()){
    const info=await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime(),n=r.ui.adventureNode();return{id:r.ui.adventure.nodeId,final:!!n.choices?.some(c=>c.complete)};});
    text+='\n'+await page.locator('.adventure-speech').innerText();
    const layout=await page.locator('.adventure-speech').evaluate(e=>{const s=e.getBoundingClientRect(),buttons=[...document.querySelectorAll('.adventure-choices button')].map(b=>b.getBoundingClientRect());return{overflow:e.scrollWidth>e.clientWidth+1,speechBottom:s.bottom,buttonTop:Math.min(...buttons.map(b=>b.top)),allOnScreen:buttons.every(b=>b.x>=0&&b.right<=innerWidth+1&&b.y>=0&&b.bottom<=innerHeight+1)};});
    assert.ok(!layout.overflow&&layout.speechBottom<=layout.buttonTop+1&&layout.allOnScreen,`${name} ${label}/${info.id}: dialogue overlaps/clips`);
    if(count===0||info.final){await page.waitForFunction(()=>{const i=document.querySelector('.adventure-portrait img');return i?.complete&&i.naturalWidth>0;});await page.screenshot({path:`${out}/${name}-${label}-${info.id}.png`});}
    const choices=page.locator('#adventure-panel [data-ui-command="adventure-choice"]');
    if(optionalTopic===info.id){await choices.first().click();optionalTopic=undefined;}else await choices.last().click();
    if(++count>12)throw Error('Conversation did not finish');
   }
   await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().refreshStoryLine());assert.match(text,pattern);dialogues.push({label,nodes:count,text});
  };
  const concourse=async()=>{for(let i=0;i<3&&await page.locator('.dock-header .dock-back-button').count();i++)await page.locator('.dock-header .dock-back-button').click();};
  const bar=async()=>{await concourse();await page.locator('[data-dock-hotspot="bar"]').click();};
  const stock=async tab=>{
   await page.locator('[data-inventory-action="locker"]').click();
   await page.locator(`[data-inventory-action="tab"][data-tab="${tab}"]`).click();
  };
  const checkBulkTrade=async(kind)=>{
   const button=page.locator(`[data-trade="${kind}:food:999"]`);
   assert.ok(await button.isEnabled());
   assert.match(await button.locator('span').innerText(),/· [1-9]\d*/);
   const quote=button.locator('small'),compact=await page.evaluate(()=>matchMedia('(max-height:520px) and (orientation:landscape) and (max-width:820px)').matches);
   assert.match(await quote.textContent(),/\d/);
   assert.equal(await quote.isVisible(),!compact);
  };
  await bar();assert.deepEqual(await page.locator('[data-person-id]').evaluateAll(es=>es.map(e=>e.dataset.personId)),['mara-vek','rin-vek']);await page.locator('[data-person-id="mara-vek"]').click();await finish('mara',/Protein.*Vesper/s);await page.locator('[data-person-id="rin-vek"]').click();await finish('rin-buying',/MARKTPLATZ.*Handel.*MAXIMAL KAUFEN/s);
  await concourse();await page.locator('[data-dock-hotspot="market"]').click();await page.locator('[data-market-point="commodities"]').click();await page.locator('[data-commodity-id="food"]').click();
  await checkBulkTrade('buy');await page.screenshot({path:`${out}/${name}-normal-buy.png`});
  await page.locator('[data-trade="buy:food:1"]').click();assert.ok(await page.locator('#adventure-panel').isHidden());await page.locator('[data-trade="buy:food:999"]').click();await finish('cargo-ready',/Schiff.*Dockhalle/s);
  const purchased=await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.player.cargo.food);assert.ok(purchased>=16);
  // Travel/combat are covered by tutorial-campaign.mjs; use the real landing handler at the corresponding story stages here.
  await page.evaluate(async()=>{const r=__VOID_PRIVATEER__.getRuntime(),{LOCATIONS}=await import('/src/game/data.js');r.save.quests.find(q=>q.id==='the-spare-key').stepId='fly-vesper';r.save.player.dockedAt=undefined;r.ui.hideDock();r.save.player.position.splice(0,3,...LOCATIONS.vesper.position);r.dockAt('vesper',true);});
  await finish('vesper-arrival',/Handel.*ALLES VERKAUFEN/s);await page.locator('[data-dock-hotspot="market"]').click();await page.locator('[data-market-point="commodities"]').click();await page.locator('[data-commodity-id="food"]').click();await checkBulkTrade('sell');await page.screenshot({path:`${out}/${name}-normal-sell.png`});await page.locator('[data-trade="sell:food:999"]').click();await finish('reactor-gift',/LAGER.*EINBAUEN/s);
  await page.locator('.dock-directory-key').click();await page.locator('[data-dock-jump="market:equipment"]').click();await stock('storage');const gift=await page.evaluate(()=>Object.values(__VOID_PRIVATEER__.getRuntime().save.player.inventory.items).find(i=>i.baseId==='sustained-reactor'&&i.location.kind==='station').id);await page.locator(`[data-inventory-id="${gift}"]`).click();await page.locator('[data-inventory-action="install"]').click();await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().refreshStoryLine());await finish('reactor-ready',/Der Reaktor läuft.*Bar.*Auftrag/s);
  await bar();await page.locator('[data-person-id="rin-vek"]').click();await finish('mining-lesson',/AUFTRAGSTAFEL.*Abbauauftrag.*Annehmen.*automatisch zurück/s);
  await page.locator('[data-bar-panel="missions"]').click();await page.locator('[data-mission-select="tutorial-vesper-mining"]').click();await page.screenshot({path:`${out}/${name}-normal-contract.png`});await page.locator('[data-mission-id="tutorial-vesper-mining"]').click();assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().tutorialSummary().stepId),'mine-shardbelt');
  await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime(),q=r.save.quests.find(q=>q.id==='the-spare-key'),m=r.save.activeMissions.find(m=>m.id==='tutorial-vesper-mining');r.recordClaimMining(m.claimNodeId,6);r.save.player.cargo[m.commodity]=6;q.stepId='land-mining';r.dockAt('vesper',true);r.refreshStoryLine();});assert.ok(await page.locator('.mission-settlement').isVisible());assert.ok(await page.locator('#adventure-panel').isHidden());await page.locator('[data-ui-command="dismiss-mission-settlements"]').click();await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().refreshStoryLine());await finish('mining-return',/bezahlt.*Bar/s);
  await bar();await page.locator('[data-person-id="rin-vek"]').click();await finish('salvage-pdc-lesson',/PDC.*automatisch.*Drohnenbucht/s);
  await concourse();await page.locator('[data-dock-hotspot="market"]').click();await page.locator('[data-market-point="equipment"]').click();assert.equal(await page.locator('.inventory-identity [data-inventory-action=close-detail]').count(),0,'Equipment reopened the old reactor detail');await stock('cargo');await page.screenshot({path:`${out}/${name}-normal-drone-switch.png`});const pdc=await page.evaluate(()=>Object.values(__VOID_PRIVATEER__.getRuntime().save.player.inventory.items).find(i=>i.baseId==='pdc-drone'&&i.location.kind==='cargo').id);await page.locator(`[data-inventory-id="${pdc}"]`).click();await page.locator('.inventory-mount-picker summary').click();await page.locator('[data-inventory-action="fit-mount"][data-mount-id="wayfarer-drone-1"]').click();await page.locator('[data-inventory-action="install"]').click();await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().tutorialSummary().stepId==='survey-graveyard');await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().refreshStoryLine());await finish('survey-ready',/100 km.*2000 km.*allein/s);
  await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.ui.hideDock();r.save.player.dockedAt=undefined;r.playTutorialBriefing('paul-rescue');});await finish('paul-repair-lesson',/Reparaturdrohnen.*200 km.*Ich flieg mit.*Transponder.*XPDR.*ohne Kennung/s,'repairs');
  await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.playTutorialBriefing('paul-hide');});await finish('paul-stealth-lesson',/Fregatte.*zwei Korvetten.*Hangar.*Schub ganz raus.*Nicht feuern.*schirmt uns ab/s);
  await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.save.quests.find(q=>q.id==='the-spare-key').stepId='mara-debrief';r.save.player.dockedAt='helix';r.ui.showDock(r.save,'helix');});await bar();await page.locator('[data-person-id="mara-vek"]').click();await finish('mara-open-world',/Sprungtor.*defekt/s);
  await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.save.player.credits=100000;r.queueTutorialMaraCall();});await finish('mara-cairn-call',/RENNBÜRO.*Cairn Yard/s);
  await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.dockAt('cairn',true);});
  await page.addLocatorHandler(page.locator('.planet-transit-skip:visible, .concourse-landing-skip:visible').first(), skip => skip.click());
  await bar();await page.locator('[data-person-id="rin-vek"]').click();await finish('rin-black-box',/BLACKBOX-SIGNAL.*Scan.*beschieße.*Rekorder/s);
  await page.locator('[data-person-id="paul"]').click();await page.locator('#adventure-panel [data-ui-command="adventure-choice"]').first().click();assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.quests.find(q=>q.id==='the-spare-key').flags.paulInvited),true);
  await page.evaluate(()=>{const r=__VOID_PRIVATEER__.getRuntime();r.save.quests.find(q=>q.id==='the-spare-key').stepId='decode-black-box';r.save.player.dockedAt='helix';r.ui.showDock(r.save,'helix');});await bar();await page.locator('[data-person-id="mara-vek"]').click();await finish('mara-decoding',/Entschlüsselung.*Sprungtor ist wieder offen/s);assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().tutorialSummary().stepId),'complete');
  const desks=[];
  for(const id of ['rook','vesper','cairn']){
   await page.evaluate(id=>{const r=__VOID_PRIVATEER__.getRuntime();r.save.player.dockedAt=id;r.ui.showDock(r.save,id);r.ui.switchToTerminal('bar');},id);
   const expected=await page.evaluate(async id=>{
    const {castAt,regularId}=await import('/src/game/barRegulars.js');
    const r=__VOID_PRIVATEER__.getRuntime();
    const services=r.ui.barPeople(id).filter(p=>p.id==='crew'||p.id==='stock-traffic').map(p=>p.id);
    return [...services,...castAt(r.save,id,services).map(regularId)];
   },id);
   assert.deepEqual(await page.locator('[data-person-id]').evaluateAll(es=>es.map(e=>e.dataset.personId)),expected,`${id}: unexpected bar contact`);
   await page.waitForFunction(()=>{const i=document.querySelector('#dock-screen .dock-backdrop img');return i?.complete&&i.naturalWidth>0;});await page.screenshot({path:`${out}/${name}-${id}-story-only-bar.png`});
   await page.locator('[data-bar-panel="missions"]').click();assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.barPanel),'missions');assert.ok(await page.locator('.mission-terminal').isVisible());
   if(id==='cairn')assert.ok(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.world.offers.cairn.some(m=>m.kind==='race')),'race entries remain available');
   await page.locator('[data-ui-command="bar-scene"]').click();
   if(id==='rook'){
    await page.locator('[data-bar-panel="guilds"]').click();assert.equal(await page.locator('.guild-card-head img').count(),0,'Removed representatives must not reappear on guild cards');
    const join=page.locator('[data-guild-id]:not(:disabled)').first(),guild=await join.getAttribute('data-guild-id');await join.click();assert.ok(await page.evaluate(guild=>__VOID_PRIVATEER__.getRuntime().save.player.guildRep[guild]>0,guild),'guild registration still works');await page.screenshot({path:`${out}/${name}-rook-guild-desk.png`});
   }
   desks.push(id);
  }
  assert.deepEqual(errors,[]);report.push({name,purchased,normalContract:true,normalDroneSwitch:true,paulInvited:true,storyOnlyBars:true,desks,dialogues,errors});await writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(name,'authored story conversations, story-only bars, contract/race boards and guild registration passed');
 }catch(error){console.error(error);throw error;}finally{await browser.close();}
}
