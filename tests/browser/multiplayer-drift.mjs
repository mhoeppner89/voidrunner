// Run against the multiplayer helper with VR_BASE_URL set. Use the actual RTC
// channels and isolated saves. Stage the cargo, a fitted module and the final impact.
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const url = new URL('game.html?multiplayer-test=1',process.env.VR_BASE_URL ?? 'http://127.0.0.1:4233/');
const browser = await chromium.launch({channel:'chrome',args:['--mute-audio','--no-sandbox','--disable-gpu-sandbox',...(process.env.VR_ANGLE?['--use-angle='+process.env.VR_ANGLE]:[])]});
const errors = [];
const action = (p,id)=>p.locator('[data-match-action="'+id+'"]');
const click = (p,id)=>action(p,id).click();
const store = p=>p.evaluate(()=>JSON.parse(localStorage.getItem('voidrunner.drift.hangar.v1')));
const screen = (p,id)=>p.locator('#multiplayer-panel[data-screen="'+id+'"]').waitFor();
async function pilot(name,mobile) {
    const p = await browser.newPage({...(mobile?devices['Pixel 7 landscape']:{viewport:{width:1280,height:750}}),deviceScaleFactor:1,serviceWorkers:'block'});
    p.setDefaultTimeout(45000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(name,e.stack)});
    await p.addInitScript(full=>{
        // Real room and worker, repeatable field. The pair gets a dead
        // gate to repair. The four-seat run measures a normal full charge.
        const post=Worker.prototype.postMessage;
        Worker.prototype.postMessage=function(data,...args){
            if(data?.type==='open' && data.drift)data={...data,seed:718,driftSeed:full?718:121};
            return post.call(this,data,...args);
        };
        localStorage.setItem('voidrunner-lang','en');
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({language:'en',music:0,effects:0}));
        if (window.AudioContext) AudioContext.prototype.resume=async function(){await this.suspend()};
    },process.env.VR_DRIFT_SEATS==='4');
    // Count application payloads for both RTC channels. Keep this instrument
    // out of the game so a normal client pays no monitoring cost.
    await p.addInitScript(()=>{
        const original=RTCPeerConnection.prototype.createDataChannel;
        const channels=[];
        RTCPeerConnection.prototype.createDataChannel=function(...args){
            const ch=original.apply(this,args);
            const stat={channel:ch.label,bytes:0,packets:0,largest:0};
            channels.push(stat);
            ch.addEventListener('message',({data})=>{
                const length=typeof data==='string'?new TextEncoder().encode(data).length:data.byteLength;
                stat.packets++;
                stat.bytes+=length;
                stat.largest=Math.max(stat.largest,length);
            });
            return ch;
        };
        window.raidStats=()=>({time:performance.now(),channels});
    });
    await p.goto(url.href);
    await p.locator('[data-ui-command="multiplayer"]').click();
    await p.locator('[data-match-field=name]').fill(name);
    return p;
}

async function hail(p,site){
    await p.bringToFront();
    await p.keyboard.press('k');
    await p.locator('#raid-chart').waitFor();
    if(site)await p.locator('.raid-pin[data-match-id="'+site+'"]').click();
    await p.locator('[data-match-action="drift-panel"][data-match-id="log"]').click();
    await click(p,'drift-hail');
    await p.waitForFunction(()=>!window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me.dark);
    await p.locator('#raid-chart [data-ui-command="multiplayer-back"]').click();
}
const waitLive=p=>p.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.me?.deployTicks===0);
const sample=p=>p.evaluate(()=>window.raidStats());
async function timeFlight(p,scene,ms){
    const sample=await p.evaluate(duration=>new Promise(resolve=>{
        const times=[];
        const flight=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
        const initial=flight.matchTick;
        let start,last;
        function frame(time){
            start??=time;
            if(last!=null)times.push(time-last);
            last=time;
            if(time-start<duration)return requestAnimationFrame(frame);
            times.sort((a,b)=>a-b);
            const q=p=>Math.round(times[Math.floor(times.length*p)]*10)/10;
            resolve({count:times.length,simulated:flight.matchTick-initial,p50:q(.5),p95:q(.95),p99:q(.99),
                over50:times.filter(t=>t>50).length});
        }
        requestAnimationFrame(frame);
    }),ms);
    console.log(scene,JSON.stringify(sample));
    assert.ok(sample.simulated>ms*.04,'guest receives live updates during measurement');
}
async function report(p,start,scene){
    const end=await sample(p);
    const seconds=(end.time-start.time)/1000;
    const bytes=end.channels.reduce((sum,c,i)=>sum+c.bytes-start.channels[i].bytes,0);
    const frames=end.channels.find((c,i)=>c.channel==='flight-4'&&c.packets>start.channels[i].packets);
    assert.ok(frames,'motion packets arrive over RTC');
    console.log(scene,JSON.stringify({seconds:+seconds.toFixed(2),bytes,bytesPerSecond:Math.round(bytes/seconds),
        largest:Math.max(...end.channels.map(c=>c.largest))}));
}
// VR_DRIFT_SEATS=4 exercises every slot on a real WebRTC host, with a
// full gate timer. Only the rendezvous and the four recoveries are staged.
async function fullCrew(){
    const host=await pilot('Mara',false);
    await click(host,'drift');
    await click(host,'drift-host');
    const code=await host.locator('[data-match-room-code]').textContent();
    const crew=[host];
    for(const name of ['Rin','Paul','Jess']){
        const guest=await pilot(name,true);
        await click(guest,'show-join');
        await guest.locator('[data-match-field=invite]').fill(code);
        await click(guest,'join-code');
        await click(host,'approve');
        await screen(guest,'lobby');
        crew.push(guest);
    }
    await click(host,'drift-mode');
    await action(host,'drift-mode').filter({hasText:'Crew'}).waitFor();
    await Promise.all(crew.map(p=>click(p,'drift-ready')));
    await click(host,'start');
    await Promise.all(crew.map(waitLive));
    const starts=await Promise.all(crew.map(page=>page.evaluate(()=>{
        const f=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
        if(!f.me.dark || f.controller.state.players.length!==8)throw Error('wrong crew or loadout');
        return f.fit.chart.entry.position.join(',');
    })));
    assert.equal(new Set(starts).size,4);
    const guests=crew.slice(1);
    const samples=await Promise.all(guests.map(sample));
    await Promise.all(crew.map((p,i)=>timeFlight(p,'eight live ships · seat '+i,8000)));
    await Promise.all(guests.map((p,i)=>report(p,samples[i],'Full crew '+i)));
    const haul=['blackbox','cells','cipher','circuits'];
    const worker=host.workers().find(w=>w.url().includes('matchHostWorker'));
    await worker.evaluate(items=>{
        const w=matchAuthority.world;
        w.bots.clear();
        // Keep each pilot's canister outside every other ship's scoop.
        const {axis,position}=w.match.sector.gates[0];
        const sight=w.normal.fromArray(axis).negate();
        const side=w.position.set(0,1,0).cross(sight).normalize();
        const up=w.otherPosition.crossVectors(sight,side);
        const facing=w.rotation.setFromUnitVectors(sight.clone().set(0,0,-1),sight).toArray();
        for(const [seat,{actor:a}] of w.match.connectedHumans().entries()){
            const offset=[side,up][seat%2].toArray();
            a.position=position.map((v,i)=>v+axis[i]*190+offset[i]*(seat<2?66:-66));
            a.velocity.fill(0);a.angularVelocity.fill(0);a.throttle=0;
            a.rotation=facing.slice();
            w.drift.drop(items[seat],a.position);
        }
    },haul);
    await Promise.all(crew.map((p,i)=>p.waitForFunction(item=>{
        const f=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
        return f.signals.drift.cargo[0]===item && f.signals.drift.action==='call'
            && !f.controller.state.players.some(q=>q.id!==f.me.id && q.sortie?.cargo);
    },haul[i])));
    await crew[3].locator('#hyperdrive-card',{hasText:'CALL A'}).click();
    await Promise.all(crew.map(p=>p.locator('#hyperdrive-card',{hasText:'EXIT A'}).waitFor()));
    await Promise.all(crew.map(p=>p.keyboard.down('r')));
    try{
        await Promise.all(crew.map(p=>screen(p,'ended')));
    }finally{
        await Promise.all(crew.map(p=>p.keyboard.up('r')));
    }
    for(const [i,p] of crew.entries()){
        const h=await store(p);
        assert.equal(h.pending,null);
        assert.equal(h.settled.length,1);
        assert.deepEqual(h.cargo,{[haul[i]]:1});
        assert.equal(await p.locator('.drift-record .escaped').textContent(),'A');
    }
    assert.deepEqual(errors,[]);
    console.log('Drift · four pilots, eight live ships, four private holds, one full charge, four crossings and settlements');
}

async function pair(){
    const host=await pilot('Mara',false);
    await click(host,'drift');
    await click(host,'paint-open');
    await host.locator('[data-choice=color3]').click();
    await host.locator('[data-choice=layout2]').click();
    await click(host,'paint-apply');
    await host.locator('.drift-scene [data-paint-id="14"]').waitFor();
    await click(host,'drift-host');
    const code=await host.locator('[data-match-room-code]').textContent();
    const guest=await pilot('Paul',true);
    await guest.evaluate(()=>localStorage.setItem('voidrunner.drift.hangar.v1',JSON.stringify({
        credits:300,shipId:'wayfarer',items:{'capacitor-bank':1},gear:{utility:'capacitor-bank'}
    })));
    await click(guest,'show-join');
    await guest.locator('[data-match-field=invite]').fill(code);
    await click(guest,'join-code');
    await click(host,'approve');
    await screen(guest,'lobby');
    await guest.locator('.drift-roster [data-paint-id="14"]').waitFor();
    await click(host,'drift-mode');
    await action(host,'drift-shop').waitFor();
    await click(host,'drift-ready');
    await click(guest,'drift-ready');
    await click(host,'start');
    for (const p of [host,guest]) {
        await waitLive(p);
        assert.ok((await store(p)).pending);
        const info=await p.evaluate(()=>{
            const f=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
            const state=f.controller.state;
            return [f.me.dark,state.sector.loot.length,state.sector.gates.length,state.settings.durationMinutes,
                state.players.filter(x=>x.id!==f.me.id && x.sortie?.cargo).length,f.fit.chart.sites.length];
        });
        assert.deepEqual(info,[true,0,3,15,0,8]);
    }
    if(process.env.VR_DRIFT_TIMING){
        await guest.bringToFront();
        const quietStart=await sample(guest);
        await guest.keyboard.down('r');
        try{await timeFlight(guest,'launch to first wreck',12000)}
        finally{await guest.keyboard.up('r')}
        await report(guest,quietStart,'Crew approach');
    }
    const crewStart=await sample(guest);
    await hail(host,'east');
    await guest.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.sector.hail?.site==='east');
    const worker=host.workers().find(w=>w.url().includes('matchHostWorker'));
    await worker.evaluate(()=>{
        const w=matchAuthority.world;
        w.bots.clear();
        const [h,g]=w.match.connectedHumans().map(p=>p.actor);
        if(w.match.canDamage(h.id,g.id))throw Error('Crew fire enabled');
        const gate=w.match.sector.gates[0];
        self.place=(actor,d)=>{actor.position=gate.position.map((p,i)=>p+gate.axis[i]*d);actor.velocity.fill(0);actor.throttle=0};
        w.drift.drop('blackbox',h.position);
        w.drift.drop('core',g.position);
        w.drift.step([h,g]);
        place(h,65);
        place(g,210);
    });
    await guest.bringToFront();
    await guest.locator('#hyperdrive-card',{hasText:'RESTART A'}).click();
    await host.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.gate?.restart?.mine===false);
    await guest.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.gate?.restart?.mine===true);
    await guest.locator('#hyperdrive-card',{hasText:'CALL A'}).click();
    await host.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.sector.gates[0].cycle?.open===false);
    const readHold=p=>p.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.localPilot().sortie.cargo);
    assert.deepEqual(await readHold(host),['blackbox']);
    assert.deepEqual(await readHold(guest),['core']);
    await guest.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.sector.gates[0].cycle?.open===false);
    if(process.env.VR_DRIFT_TIMING)await timeFlight(guest,'two pilots at charging gate',9000);
    await worker.evaluate(()=>{const w=matchAuthority.world;w.match.sector.gates[0].cycle.until=w.tick+1});
    await guest.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.sector.gates[0].cycle?.open);
    await guest.locator('#hyperdrive-card',{hasText:'EXIT A'}).waitFor();
    await worker.evaluate(()=>place(matchAuthority.world.actors()[0],-2));
    await screen(host,'drift-result');
    assert.equal((await store(host)).cargo.blackbox,1);
    await report(guest,crewStart,'Crew downlink');
    assert.ok((await store(guest)).pending);
    await worker.evaluate(()=>{
        const w=matchAuthority.world, step=w.step.bind(w);
        w.step=()=>{
            step();
            w.collisionDamage(w.match.connectedHumans()[1].actor,10000,undefined,w.session.save.world.time);
            w.step=step;
        };
    });
    await Promise.all([screen(host,'ended'),screen(guest,'ended')]);
    assert.equal((await store(guest)).pending,null);
    assert.equal((await store(host)).cargo.blackbox,1);
    assert.match(await host.locator('.drift-manifest').innerText(),/Salvage value/);
    await host.locator('.drift-record[data-returned="true"] .escaped').waitFor();
    await guest.locator('.drift-record[data-returned="false"] .record-end').waitFor();
    const losses=await guest.locator('.drift-manifest').innerText();
    assert.match(losses,/Insured hull returned/);
    assert.match(losses,/Reactor Core/);
    assert.match(losses,/Gear lost/);
    assert.match(losses,/Collision/);
    assert.deepEqual((await store(guest)).items,{});
    await mkdir('output/multiplayer',{recursive:true});
    for (const [page,label] of [[host,'returned'],[guest,'lost']])
        await page.screenshot({path:'output/multiplayer/drift-'+label+'.jpg',quality:94});
    await click(host,'rematch');
    await Promise.all([screen(host,'lobby'),screen(guest,'lobby')]);
    console.log('Drift · crew rendezvous, guest powered gate, host extracted, guest lost, both returned to lobby');
    await host.bringToFront();
    await click(host,'drift-mode');
    await action(host,'drift-mode').filter({hasText:'Rivals'}).waitFor();
    await click(host,'drift-ready');
    await click(guest,'drift-ready');
    await click(host,'start');
    await Promise.all([waitLive(guest),waitLive(host)]);
    const rivalsStart=await sample(guest);
    const rivals=host.workers().find(w=>w.url().includes('matchHostWorker'));
    await rivals.evaluate(()=>{
        const w=matchAuthority.world;
        w.bots.clear();
        const [h,g]=w.match.connectedHumans().map(p=>p.actor);
        if(!w.match.canDamage(h.id,g.id))throw Error('Rivals fire disabled');
        if(!h.dark || !g.dark)throw Error('XPDR carried over from last raid');
        const gate=w.match.sector.gates[1];
        self.lineUp=()=>{
            for(const [a,d] of [[h,350],[g,520]]){
                a.position=gate.position.map((p,i)=>p+gate.axis[i]*d);
                a.velocity.fill(0);a.angularVelocity.fill(0);a.throttle=0;
                w.rotation.setFromUnitVectors(w.position.set(0,0,-1),w.normal.fromArray(gate.axis).negate()).toArray(a.rotation);
            }
            h.shield=0;h.hull=2;
        };
        w.drift.drop('cipher',h.position);
        w.drift.surveys.get(h.id).remember('D');
        w.drift.surveys.get(g.id).remember('E');
        w.drift.step([h,g]);
        lineUp();
    });
    for(const [p,slot,other] of [[guest,'E','D'],[host,'D','E']]){
        await p.waitForFunction(key=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.sector.gates.some(g=>g.id===key),slot);
        const info=await p.evaluate(key=>{
            const f=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
            const state=f.controller.state;
            return [state.sector.gates.some(g=>g.id===key),state.players.some(x=>x.id!==f.me.id && !!(x.sortie?.cargo||x.sortie?.intel))];
        },other);
        assert.deepEqual(info,[false,false],'private exits and cargo stay on the correct client');
    }
    await hail(guest);
    await host.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.sector.hail?.name==='Paul');
    if(process.env.VR_DRIFT_TIMING)await timeFlight(guest,'Rivals at gate',8000);
    if(process.env.VR_CAPTURE){
        await mkdir('output/drift-review',{recursive:true});
        await guest.screenshot({path:'output/drift-review/rivals-gate.jpg',quality:94});
    }
    await rivals.evaluate(()=>self.lineUp());
    await guest.keyboard.down('Space');
    try{await screen(host,'drift-result')}finally{await guest.keyboard.up('Space')}
    await host.locator('.drift-record[data-returned="false"]').waitFor();
    assert.ok((await store(host)).intel.includes('D'));
    assert.equal((await store(host)).cargo.blackbox,1);
    assert.ok(!(await store(host)).cargo.cipher);
    await report(guest,rivalsStart,'Rivals downlink');
    await rivals.evaluate(()=>{
        const w=matchAuthority.world, step=w.step.bind(w);
        const g=w.match.connectedHumans()[1].actor;
        const gate=w.drift.exits.slots.get('E');
        g.position=gate.position.map((p,i)=>p+gate.axis[i]*140);
        g.velocity.fill(0);g.throttle=0;
        w.drift.drop('cipher',g.position);
        w.step=()=>{
            step();
            if(gate.cycle)gate.cycle.until=Math.min(gate.cycle.until,w.tick+5);
            if(gate.cycle?.open){
                g.position=gate.position.map((p,i)=>p-gate.axis[i]*4);
                w.step=step;
            }
        };
    });
    await guest.locator('#hyperdrive-card',{hasText:'HOLD · KEY'}).click({delay:900});
    await Promise.all([screen(host,'ended'),screen(guest,'ended')]);
    assert.match(await guest.locator('.drift-manifest').innerText(),/Salvage value/);
    assert.equal(await guest.locator('.drift-record .escaped').textContent(),'E');
    const safe=await store(guest);
    assert.equal(safe.pending,null);
    assert.ok(safe.intel.includes('E')&&!safe.intel.includes('D'));
    assert.deepEqual(errors,[]);
    console.log('Drift · private surveys, truce request, betrayal by real guest fire, intel retained, emergency exit');
}
try{
    if(process.env.VR_DRIFT_SEATS==='4')await fullCrew();
    else await pair();
} catch (e) {
    console.error(errors);
    for(const c of browser.contexts())for(const p of c.pages())console.error((await p.locator('#multiplayer-panel').innerText()).slice(0,470));
    throw e;
} finally {
    await browser.close();
}
