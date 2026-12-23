// Run against the multiplayer helper with VR_BASE_URL set. Use the actual RTC
// channels and isolated saves. Stage the cargo, a fitted module and the final impact.
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const url = new URL('game.html?multiplayer-test=1',process.env.VR_BASE_URL ?? 'http://127.0.0.1:4233/');
const browser = await chromium.launch({channel:'chrome',args:['--mute-audio',...(process.env.VR_ANGLE?['--use-angle='+process.env.VR_ANGLE]:[])]});
const errors = [];
const action = (p,id)=>p.locator('[data-match-action="'+id+'"]');
const click = (p,id)=>action(p,id).click();
const store = p=>p.evaluate(()=>JSON.parse(localStorage.getItem('voidrunner.drift.hangar.v1')));
const screen = (p,id)=>p.locator('#multiplayer-panel[data-screen="'+id+'"]').waitFor();
async function pilot(name,mobile) {
    const p = await browser.newPage({...(mobile?devices['Pixel 7 landscape']:{viewport:{width:1280,height:750}}),deviceScaleFactor:1,serviceWorkers:'block'});
    p.setDefaultTimeout(45000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
        localStorage.setItem('voidrunner-lang','en');
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({language:'en',music:0,effects:0}));
        if (window.AudioContext) AudioContext.prototype.resume=async function(){await this.suspend()};
    });
    await p.goto(url.href);
    await p.locator('[data-ui-command="multiplayer"]').click();
    await p.locator('[data-match-field=name]').fill(name);
    return p;
}

try {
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
    await screen(guest,'lobby');
    await guest.locator('.drift-roster [data-paint-id="14"]').waitFor();
    await click(host,'drift-mode');
    await action(host,'drift-shop').waitFor();
    await click(host,'drift-ready');
    await click(guest,'drift-ready');
    await click(host,'start');
    for (const p of [host,guest]) {
        await p.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.me?.deployTicks===0);
        assert.ok((await store(p)).pending);
    }
    const worker=host.workers().find(w=>w.url().includes('matchHostWorker'));
    await worker.evaluate(()=>{
        const w=matchAuthority.world;
        w.bots.clear();
        const [h,g]=w.match.connectedHumans().map(p=>p.actor);
        if(w.match.canDamage(h.id,g.id))throw Error('Crew fire enabled');
        const gate=w.match.sector.gates[0];
        self.place=(actor,d)=>{actor.position=gate.position.map((p,i)=>p+gate.axis[i]*d);actor.velocity.fill(0);actor.throttle=0};
        h.position=[...w.match.sector.loot.find(l=>l.item==='blackbox').position];
        g.position=[...w.match.sector.loot.find(l=>l.item==='core').position];
        w.drift.step([h,g]);
        place(h,65);
        place(g,210);
    });
    await guest.bringToFront();
    await guest.locator('#hyperdrive-card',{hasText:'POWER A'}).click();
    await host.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.sector.active?.id==='A');
    await worker.evaluate(()=>{const w=matchAuthority.world;w.match.sector.active.until=w.tick+1});
    await guest.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.sector.active.open);
    await worker.evaluate(()=>place(matchAuthority.world.actors()[0],-2));
    await screen(host,'drift-result');
    assert.equal((await store(host)).cargo.blackbox,1);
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
    assert.deepEqual(errors,[]);
    console.log('Drift · guest powered gate, host extracted, guest lost, both returned to lobby');
} catch (e) {
    console.error(errors);
    for(const c of browser.contexts())for(const p of c.pages())console.error((await p.locator('#multiplayer-panel').innerText()).slice(0,470));
    throw e;
} finally {
    await browser.close();
}
