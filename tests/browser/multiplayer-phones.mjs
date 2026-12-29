// Serve the runtime on a static origin, e.g. under /voidrunner/. No lobby
// backend or STUN server is needed for local, independent browser contexts.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';

const base=process.env.VR_BASE_URL??'http://127.0.0.1:4173/';
const out=process.env.VR_OUTPUT_DIR??'output/playtest/multiplayer-phone';
const physical=process.env.VR_PIXEL==='1';
const mode=process.env.POWER_MODE;
if(mode)assert.ok(['auto','battery','performance'].includes(mode));
let pixel;
const impaired=process.env.VR_JITTER!=='0';
await mkdir(out,{recursive:true});
const chrome=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle='+(process.env.VR_ANGLE??'metal')]});
const safari=await webkit.launch();
const errors=[];
const action=(p,id)=>p.locator('[data-match-action="'+id+'"]');
const field=(p,id)=>p.locator('[data-match-field="'+id+'"]');
const screen=(p,id)=>p.locator('#multiplayer-panel[data-screen="'+id+'"]:not(.is-hidden)').waitFor();
async function pilot(name,browser,width,height){
    if(name==='Android' && physical){
        pixel=await (await import('../helpers/pixel-match.mjs')).connectPixel(base);
        console.log('Physical guest',pixel.model);
    }
    const p=name==='Android' && pixel ? pixel.page : await browser.newPage({viewport:{width,height},isMobile:name!=='desktop',hasTouch:name!=='desktop'});
    p.setDefaultTimeout(60000);
    p.on('pageerror',e=>errors.push(name+' '+e.message));
    p.on('console',m=>{if(m.text().startsWith('Frame error'))errors.push(name+' '+m.text());});
    await p.addInitScript(({impaired,physical,mode})=>{
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({language:'en',music:0,effects:0,voices:0,powerDefault:2,powerMode:mode}));
        const audio=window.AudioContext??window.webkitAudioContext;
        if(audio)audio.prototype.resume=async function(){await this.suspend();};
        if(!physical)window.RTCPeerConnection=class extends RTCPeerConnection {
            constructor(options){super({...options,iceServers:[]});}
        };
        // Apply deterministic Wi-Fi jitter only to disposable data. Lobby,
        // purchases, damage and trigger edges still use real ordered WebRTC.
        const proto=RTCDataChannel.prototype,send=proto.send;
        const counts=new WeakMap();
        window.probe={bytes:0,samples:0,dropped:0,held:0,ordered:0,largest:0};
        proto.send=function(data){
            if(typeof data==='string' && data.startsWith('{')){
                const msg=JSON.parse(data);
                if(msg.type==='input')probe[this.ordered?'ordered':'held']++;
                if(msg.type==='world'){
                    probe.bytes+=data.length;probe.samples++;
                    probe.largest=Math.max(probe.largest,data.length);
                }
            }
            if(!impaired||this.ordered)return send.call(this,data);
            const n=(counts.get(this)??0)+1;counts.set(this,n);
            if(n%19===0){probe.dropped++;return;}
            const delay=n%13===0?68:[3,17,5,23,9][n%5];
            setTimeout(()=>{if(this.readyState==='open')send.call(this,data);},delay);
        };
    },{impaired,physical,mode:mode??(physical?undefined:'battery')});
    return p;
}
// A desktop emulation can drag with the mouse. Android Chrome needs a real
// touch sequence to exercise pointer capture and the exact screen coordinates.
async function press(p,x,y){
    if(p===pixel?.page)return pixel.touch('touchStart',x,y);
    await p.mouse.move(x,y);
    await p.mouse.down();
}
const release=p=>p===pixel?.page?pixel.touch('touchEnd'):p.mouse.up();
async function tap(p,x,y){
    if(p!==pixel?.page)return p.touchscreen.tap(x,y);
    await press(p,x,y);
    await release(p);
}
async function fit(p){
    await screen(p,'loadout');
    await action(p,'loadout-equipment').click();
    await action(p,'confirm-loadout').click();
    await screen(p,'lobby');
}
const pages=[];
try{
    const host=await pilot('desktop',chrome,1280,720);
    pages.push(host);
    const url=new URL('game.html',base.endsWith('/')?base:base+'/').href;
    await host.goto(url);
    await host.locator('[data-ui-command="multiplayer"]').click();
    await field(host,'name').fill('Desktop');
    await action(host,'host').click();
    await screen(host,'lobby');
    for(const [name,b,w,h] of [['WebKit',safari,896,364],['Android',chrome,868,247]]){
        const p=await pilot(name,b,w,h);pages.push(p);
        const details=host.locator('details[data-match-details="internet"]');
        if(!await details.evaluate(d=>d.open))await details.locator('summary').click();
        await action(host,'make-internet').click();
        const link=await host.locator('[data-match-copy="invite"]').inputValue();
        assert.ok(link.startsWith(url+'#invite=VR1.'));
        await p.goto(link);await screen(p,'join');
        await field(p,'name').fill(name);
        await action(p,'join-code').click();
        await field(host,'reply').fill(await p.locator('[data-match-copy="reply"]').inputValue());
        await action(host,'accept-reply').click();
        await screen(p,'lobby');
        await host.getByText(name,{exact:true}).waitFor();
        console.log(name,'joined');
    }
    for(const [i,p] of pages.entries()){
        await Promise.all(pages.map(page=>page.locator('.match-meter',{hasText:i+'/3 ready'}).waitFor()));
        if(i===0){
            // A guest changes readiness while the host presses Choose loadout.
            const button=action(host,'open-loadout');
            await button.hover();
            await host.mouse.down();
            try{
                await action(pages[1],'toggle-ready').click();
                await host.locator('.match-meter',{hasText:'1/3 ready'}).waitFor();
            }finally{await host.mouse.up();}
            await screen(host,'loadout');
            await action(pages[1],'toggle-ready').click();
            await pages[1].locator('.match-meter',{hasText:'0/3 ready'}).waitFor();
        }else await action(p,'open-loadout').click();
        await fit(p);
    }
    await host.locator('.match-meter',{hasText:'3/3 ready'}).waitFor();
    await action(host,'start').click();
    await Promise.all(pages.map(p=>p.waitForFunction(()=>{
        const f=window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer;
        return f?.me?.deployTicks===0 && f.controller.state.players.length===3 && f.session.ships.length===2;
    },null,{timeout:150000})));
    assert.ok(host.workers().some(w=>w.url().includes('matchHostWorker.js')));
    console.log('Three cockpits live');
    await Promise.all(pages.map(p=>p.evaluate(()=>{
        const rt=__VOID_PRIVATEER__.getRuntime(), f=rt.arena.multiplayer;
        const draw=rt.syncRender;
        probe.frames=[];
        const initial=new Map(rt.ships.map(s=>[s.id,[...s.rotation]]));
        probe.turned={};
        const origin=rt.save.player.position.slice();
        probe.distance=0;
        rt.syncRender=function(dt,now,...rest){
            const tick=f.clock?.cursor??(f.matchTick-f.snapshotInterval*60+rt.simAccumulator*60);
            for(const s of rt.ships){
                const q=initial.get(s.id);
                if(q && !probe.turned[s.id] && Math.abs(q.reduce((sum,v,i)=>sum+v*s.rotation[i],0))<.995)
                    probe.turned[s.id]=true;
            }
            const pos=rt.save.player.position;
            probe.distance=Math.max(probe.distance,Math.hypot(pos[0]-origin[0],pos[1]-origin[1],pos[2]-origin[2]));
            probe.frames.push([now,tick,f.matchTick,f.me?.ack]);
            return draw.call(this,dt,now,...rest);
        };
    })));
    for(const p of pages.slice(1)){
        const rail=p.locator('[data-touch-throttle]');
        const throttle=await rail.boundingBox();
        assert.ok(await rail.evaluate(el=>{
            const b=el.getBoundingClientRect();
            return [3,b.height/2,b.height-3].every(y=>el.contains(document.elementFromPoint(b.x+b.width/2,b.y+y)));
        }),'Throttle is reachable from idle to full thrust with the address bar visible');
        const dragThrust=async(fraction,dy)=>{
            const x=throttle.x+throttle.width/2,y=throttle.y+fraction*throttle.height;
            await press(p,x,y);
            if(p===pixel?.page)await pixel.touch('touchMove',x,y+dy);
            else await p.mouse.move(x,y+dy);
            await release(p);
        };
        await dragThrust(.9,-throttle.height);
        await p.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me?.throttle>.9,null,{timeout:5000});
        await dragThrust(.1,Math.min(110,throttle.height*.8)*.65);
        const {x,y,width,height}=await p.locator('[data-touch-stick]').boundingBox();
        await press(p,x+width/2,y+height/2);
        if(p===pixel?.page)await pixel.touch('touchMove',x+.74*width,y+.41*height);
        else await p.mouse.move(x+.74*width,y+.41*height);
    }
    await host.waitForTimeout(5000);
    for(const p of pages.slice(1))await release(p);
    if(process.env.VR_FIRE!=='0'){
        await Promise.all(pages.slice(1).map(async p=>{
            const {x,y,width,height}=await p.locator('#touch-fire').boundingBox();
            await press(p,x+width/2,y+height/2);
            try{await p.waitForTimeout(1750);}finally{await release(p);}
        }));
        await host.waitForTimeout(3750);
    }else await host.waitForTimeout(5500);
    const results=[];
    for(const [i,p] of pages.entries()){
        const name=['desktop','webkit','android'][i];
        const data=await p.evaluate(()=>{
            const f=__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
            return {...probe,viewport:[innerWidth,innerHeight],mode:f.session.save.settings.powerMode,
                angle:f.me.rotation,live:f.controller.live,focus:document.hasFocus()};
        });
        const {frames,...report}=data;
        const gaps=frames.slice(1).map(([time],j)=>time-frames[j][0]);
        const steps=frames.slice(1).map(([,tick],j)=>tick-frames[j][1]);
        const sorted=gaps.slice().sort((a,b)=>a-b);
        const stats={...report,frames:frames.length,fps:1000*gaps.length/(frames.at(-1)[0]-frames[0][0]),ack:frames.at(-1)?.[3],p95:sorted[Math.floor(sorted.length*.95)],worst:Math.max(...gaps),
            reversals:steps.filter(v=>v<-.00001).length,freezes:steps.filter(v=>v===0).length,
            uneven:steps.filter((v,j)=>Math.abs(v-gaps[j]*.06)>.5).length};
        console.log(name,JSON.stringify(stats));
        results.push(stats);
        await writeFile(out+'/'+name+'.json',JSON.stringify(data));
        await p.screenshot({path:out+'/'+name+'.jpg',scale:'css'});
    }
    assert.deepEqual(errors,[]);
    for(const [i,s] of results.entries()){
        assert.ok(s.live && s.frames>50);
        assert.equal(s.reversals,0);
        assert.ok(s.uneven<s.frames*.25,'Motion clock should follow render time');
        if(!i)assert.equal(Object.keys(s.turned).length,2,'Host sees both guests turn');
        if(i>0){
            assert.ok(s.distance>25,'Throttle tap moves the rendered camera');
            assert.ok(s.ack>50,'Host acknowledges guest input');
            if(process.env.VR_FIRE!=='0')assert.ok(s.ordered>=3,'Throttle and trigger edges use reliable packets');
            assert.ok(s.held>50 && (!impaired || s.dropped>0),'Phone steering uses disposable samples');
        }
    }
} catch(e){
    for(const [i,p] of pages.entries()){
        console.error(i,await p.evaluate(()=>[document.querySelector('#multiplayer-panel')?.dataset.screen,
            document.querySelector('#multiplayer-panel [role=status]')?.textContent,
            window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.matchTick]).catch(()=>null));
        await p.screenshot({path:out+'/failed-'+i+'.png',timeout:3000}).catch(()=>{});
    }
    console.error(errors);throw e;
}finally{await Promise.all([pixel?.close(),chrome.close(),safari.close()]);}
