import {chromium,webkit,devices} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';
await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const out='output/voice/browser',base=process.env.VR_BASE_URL??'http://127.0.0.1:4192';
await mkdir(out,{recursive:true});
for(const [name,type,device] of [['desktop',chromium,{viewport:{width:1440,height:900}}],['android',chromium,devices['Pixel 7 landscape']],['iphone',webkit,devices['iPhone 13 landscape']]]){
    if(process.env.VR_PROFILES&&!process.env.VR_PROFILES.split(',').includes(name))continue;
    const browser=await type.launch({headless:true,...(type===chromium?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio','--no-sandbox','--disable-gpu-sandbox','--use-angle=swiftshader']}: {})});
    try{
        const page=await browser.newPage({...device,serviceWorkers:name==='desktop'?'allow':'block'}),errors=[];
        page.setDefaultTimeout(60000);page.on('pageerror',err=>errors.push(err.message));
        await page.addInitScript(()=>{
            localStorage.setItem('voidrunner-lang','de');
            // Keep the actual audio clock and graph running, including on WebKit.
            const connect=AudioNode.prototype.connect;
            const edges=window.voiceTestEdges=new WeakMap();
            AudioNode.prototype.connect=function(node,...args){
                edges.set(this,node);
                if(node!==this.context.destination)return connect.call(this,node,...args);
                const mute=this.context.createGain();mute.gain.value=0;connect.call(mute,node);return connect.call(this,mute);
            };
        });
        await page.goto(base+(name==='desktop'?'/game.html':'/game.html?startup-probe=1'));
        if(name==='desktop'){
            await page.waitForFunction(()=>navigator.serviceWorker.controller);
            await page.reload();
        }
        await page.locator('[data-ui-command="new"]').click();
        await page.locator('[data-ui-command="confirm-new-career"]').click();
        await page.locator('[data-ui-command="close-story"]').click();
        await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared && document.querySelector('#loading-screen').classList.contains('is-hidden'));
        await page.locator('[data-dock-hotspot="bar"]').click();
        await page.locator('[data-person-id="mara-vek"]').click();
        const read=()=>page.evaluate(()=>{
            const r=__VOID_PRIVATEER__.getRuntime(),v=r.voice.current;
            return {file:v?.file,radio:v?.radio,cleanBus:v?.source && window.voiceTestEdges.get(v.source)===r.audio.voiceBus,music:r.audio.speechMusicDuck.gain.value,bed:r.audio.speechBedDuck.gain.value,low:r.audio.radioInput?.frequency.value,text:document.querySelector('.adventure-speech')?.textContent};
        });
        await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().voice.current?.file?.includes('mara.nodes.welcome'));
        if(name==='desktop')await page.waitForFunction(async()=>{
            const cacheName=(await caches.keys()).find(k=>k.startsWith('voidrunner-v'));
            const file=__VOID_PRIVATEER__.getRuntime().voice.current?.file;
            return cacheName && file && Boolean(await (await caches.open(cacheName)).match(new URL(file,document.baseURI)));
        });
        const clean=await read();assert.equal(clean.radio,false);assert.match(clean.text,/Da bist du/);
        await page.screenshot({path:out+'/'+name+'-mara.png'});
        await page.evaluate(async()=>{
            const r=__VOID_PRIVATEER__.getRuntime(),u=r.ui;
            const finish=()=>{for(let i=0;u.adventure&&i<12;i++)u.advanceAdventure(Math.max(0,(u.adventureNode().choices?.length??1)-1));};
            finish();u.talkToPerson('rin-vek');finish();r.trade('buy','food',999);finish();await r.launch();
            r.voice.step('defeat-raider');
        });
        await page.waitForFunction(()=>document.querySelector('#loading-screen').classList.contains('is-hidden') &&
            __VOID_PRIVATEER__.getRuntime().flightPrepared && !__VOID_PRIVATEER__.getRuntime().departureHandoff);
        await page.evaluate(()=>{
            const r=__VOID_PRIVATEER__.getRuntime();cancelAnimationFrame(r.frameId);r.playTutorialBriefing('combat');
            r.ui.advanceAdventure(0);
        });
        await page.waitForFunction(()=>{const r=__VOID_PRIVATEER__.getRuntime();return r.voice.current?.file?.includes('combat.nodes.weapons')&&r.audio.speechMusicDuck.gain.value<.42&&Math.abs(r.audio.speechBedDuck.gain.value-10**(-4/20))<.06;});
        const radio=await read();assert.equal(radio.radio,true);assert.equal(radio.low,300);assert.ok(Math.abs(radio.bed-10**(-4/20))<.06);
        await page.screenshot({path:out+'/'+name+'-rin.png'});
        await page.locator('[data-ui-command="adventure-exit"]').click();
        await page.waitForFunction(()=>{const r=__VOID_PRIVATEER__.getRuntime();return !r.voice.current&&r.audio.speechMusicDuck.gain.value>.99;});
        const station=await page.evaluate(async()=>{
            const r=__VOID_PRIVATEER__.getRuntime(),{LOCATIONS}=await import('/src/game/data.js');
            const manifest=await r.voice.manifest();
            const place=Object.values(LOCATIONS).find(loc=>loc.people?.some(p=>Object.entries(manifest).some(([id,c])=>
                c.speaker===p.id && c.context==='station' && id.endsWith('.lines.0'))));
            if(!place)throw Error('Missing packaged station greeting');
            const person=place.people.find(p=>Object.entries(manifest).some(([id,c])=>c.speaker===p.id&&id.endsWith('.lines.0')));
            r.save.player.dockedAt=place.id;r.save.player.systemId=place.systemId;r.ui.showDock(r.save,place.id);
            return {person:person.id,port:place.id};
        });
        await page.locator('[data-dock-hotspot="bar"]').click();
        await page.locator('[data-person-id="'+station.person+'"]').click();
        await page.waitForFunction(person=>__VOID_PRIVATEER__.getRuntime().voice.current?.file?.includes('/'+person+'/'),station.person);
        const contact=await read();assert.equal(contact.radio,false);assert.equal(contact.cleanBus,true);
        await page.screenshot({path:out+'/'+name+'-contact.png'});
        const stock=await page.evaluate(async()=>{
            const r=__VOID_PRIVATEER__.getRuntime(),{voiceFor}=await import('/src/game/shipVoices.js');
            r.ui.closeAdventure(false);r.skipTutorial();await r.launch();cancelAnimationFrame(r.frameId);
            r.ui.closeAdventure(false);r.ui.clearPilotLine();r.ui.dismissStory();
            r.storyLineUntil=0;r.nextChatterAt=0;r.tutorialRadioUntil=0;
            const rows=Object.entries(await r.voice.manifest());
            const pirate=rows.find(([id,c])=>c.speaker==='pirate-novice-a' && id.startsWith('pirate-novice-a.game.tactical_lines.'));
            const patrol=rows.find(([id,c])=>/^concord-[ab]$/.test(c.speaker)&&id.includes('.patrol_inspection_lines.hail.'));
            if(!pirate || !patrol)throw Error('Missing packaged pirate bark or Concord inspection hail');
            function spawn(row,role,faction){
                const temperament=role==='pirate'?'aggressive':'steady';
                let voiceSeed=0;
                while(voiceSeed<100 && voiceFor({role,faction,tier:'novice',temperament,voiceSeed})!==row[1].speaker)voiceSeed++;
                const position=[...r.save.player.position];position[2]-=150;
                // Fresh hostiles jump in 1,500–2,000 units out; hold the
                // speaker and its wingmate within radio range of the pilot.
                const near=(ship,offset)=>{ship.position.splice(0,3,position[0]+offset,position[1],position[2]);ship.velocity?.fill(0);return ship;};
                const ship=near(r.spawnShip(role,position,undefined,undefined,{tier:'novice',temperament},{voiceSeed,faction}),0);
                if(ship.voiceId!==row[1].speaker)throw Error('Incorrect spawned voice for '+role);
                if(role==='pirate')near(r.spawnShip('escort',position,undefined,undefined,undefined,{faction}),40);
                return {shipId:ship.id,speaker:ship.voiceId,kind:row[0].split('.').at(-2)};
            }
            return {pirate:spawn(pirate,'pirate','pirates'),patrol:spawn(patrol,'patrol','concord')};
        });
        for(const [role,pilot] of Object.entries(stock)){
            const state=await page.evaluate(async({role,pilot})=>{
                const r=__VOID_PRIVATEER__.getRuntime(),ship=r.ships.find(s=>s.id===pilot.shipId);
                r.ui.clearPilotLine();r.nextChatterAt=0;
                if(role==='pirate')r.tacticalBark(ship,pilot.kind);
                else{
                    // Patrols inspect only in quiet space: the pirate scene is over.
                    r.ships=r.ships.filter(other=>!other.hostile);r.save.world.inspectionHoldUntil=0;
                    r.beginPatrolInspection(ship);
                }
                const ticket=r.voice.current;
                if(!ticket)return {error:'Transmission did not start',text:r.ui.commsMessage?.line};
                // Observe a real source on the audio graph before the clip ends.
                const end=performance.now()+900;
                while(!ticket.source && performance.now()<end)await new Promise(ok=>setTimeout(ok,10));
                const high=window.voiceTestEdges.get(r.audio.radioInput);
                const sat=window.voiceTestEdges.get(high);
                return {speaker:ship.voiceId,file:ticket.file,radio:ticket.radio,playing:!!ticket.source,
                    radioChain:!!ticket.source && window.voiceTestEdges.get(ticket.source)===r.audio.radioInput &&
                        high?.type==='lowpass' && high.frequency.value===3400 && window.voiceTestEdges.get(sat)===r.audio.voiceBus,
                    highpass:r.audio.radioInput?.frequency.value,text:r.ui.commsMessage?.line,sender:r.ui.commsMessage?.speakerId};
            },{role,pilot});
            assert.equal(state.playing,true,JSON.stringify(state));
            assert.equal(state.speaker,pilot.speaker);assert.equal(state.sender,pilot.shipId);
            assert.ok(state.file.includes('/'+pilot.speaker+'/'));assert.equal(state.radio,true);assert.equal(state.highpass,300);assert.equal(state.radioChain,true);
            if(role==='patrol')assert.match(state.file,/patrol_inspection_lines\.hail/);
            stock[role]={...pilot,...state};
        }
        assert.deepEqual(errors,[]);await writeFile(out+'/'+name+'.json',JSON.stringify({clean,radio,station:{...station,...contact},stock,errors},null,2));
        console.log(name,'German station, pirate and patrol voices passed');
    } finally {await browser.close();}
}
