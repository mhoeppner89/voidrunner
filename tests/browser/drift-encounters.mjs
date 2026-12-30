// Run from the repository root with VR_BASE_URL set to a served game.
// Each case uses a real worker and client. Only the approaches and long
// waits are staged. Actions, detection, cargo, exit and settlement are live.
import assert from 'node:assert/strict';
import { driftBrowser } from '../helpers/drift-browser.mjs';

const {browser,page,profile,url,errors,capture,control,click,chart,panel,interaction,menu,resume,waitForAction,checkPlot,checkInstrument}=
    await driftBrowser({profile:process.argv[2],seed:718,driftSeed:121,prefix:'ops-'});
const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('voidrunner.drift.hangar.v1')));
const launch=async mode=>{
    await page.goto(url.href);
    await page.locator('[data-ui-command="multiplayer"]').click();
    await click('drift');
    await click(mode);
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.me?.deployTicks===0,null,{timeout:55000});
};
const report=key=>page.waitForFunction(key=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift
    .sector.reports?.some(r=>r.id===key),key);
const learned=key=>page.waitForFunction(key=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift
    .sortie.intel.includes(key),key);
let worker;
try{
    await launch('drift-solo');
    worker=page.workers().find(w=>w.url().includes('matchHostWorker'));
    const draw=await worker.evaluate(()=>{
        const w=self.matchAuthority.world,r=w.drift,d=r.director;
        w.bots.clear();
        const h=w.match.players.get('host').actor;
        self.pose=({kind,distance})=>{
            const o=kind==='bay'?d.door:kind==='gate'?r.sector.gates.find(g=>g.id===d.gateId):
                kind==='freighter'?r.salvage.freighter:kind==='trap'?d.trap.node:d.pod;
            if(kind==='bay'){
                h.position.splice(0,3,...d.room.point(-24,0,distance));
                d.room.rotation.toArray(h.rotation);
            }else{
                const offset=w.normal.fromArray(o.axis).normalize();
                w.position.fromArray(o.position).addScaledVector(offset,distance).toArray(h.position);
                w.rotation.setFromUnitVectors(w.otherPosition.set(0,0,-1),offset.negate()).toArray(h.rotation);
            }
            h.velocity.fill(0);h.angularVelocity.fill(0);h.throttle=0;
            r.surveys.get('host').next=0;
            return [...h.position];
        };
        return [d.opening.id,d.rescue,d.breach,d.gateId];
    });
    console.log(profile,draw);
    assert.deepEqual(draw.slice(0,3),['blockade','trap','resonance']);
    const pose=async(kind,distance)=>{
        const position=await worker.evaluate(o=>self.pose(o),{kind,distance});
        await page.waitForFunction(position=>{
            const f=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
            return Math.hypot(...position.map((v,i)=>v-f.me.position[i]))<5;
        },position);
    };
    await pose('bay',223);
    await learned('lock');
    await capture('sealed');
    await menu();
    assert.match(await control('drift-panel','log').textContent(),/◆/);
    await panel('log');await checkPlot();
    assert.doesNotMatch(await control('drift-panel','log').textContent(),/◆/);
    await capture('log');
    await click('drift-select','bay');
    await capture('approach');
    await click('drift-plot','direct');
    await chart.waitFor({state:'hidden'});
    await page.locator('#radar').click({delay:800});
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift
        .sector.objects.some(o=>o.kind==='bay' && o.moving));
    await capture('opening',2250);
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.sector.loot
        .some(o=>o.item==='prototype'));
    await page.locator('#screen-target-contents b').filter({hasText:'1450 cr'}).waitFor();
    await checkInstrument();
    await capture('open');
    await pose('bay',-8);
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.cargo.includes('prototype'));
    await page.waitForFunction(()=>{
        const d=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift;
        return d.dest==='bay' && d.sector.job?.recovered && !d.nextPoint;
    });
    console.log(profile,'carrier scan, plate and prototype');
    await pose('pod',85);
    await waitForAction('power');
    await capture('pod');
    await interaction();
    await learned('band');
    await worker.evaluate(()=>{
        const w=self.matchAuthority.world, d=w.drift.director;
        if(!d.shifts.index)w.match.remainingSeconds=900-d.schedule[0].at-1;
    });
    await report('trap');
    await menu();await panel('log');
    assert.match(await page.locator('.raid-log .raid-report').first().textContent(),/False distress call|Gefälschter Notruf/i);
    await capture('decoded');await resume();
    await pose('freighter',92);
    await waitForAction('power');
    await interaction();
    await report('ambush');
    await pose('trap',125);
    await page.locator('.drift-warning #screen-target-readout').filter({hasText:/FIRE OR EVADE|FEUERN ODER AUSWEICHEN/}).waitFor();
    assert.match(await page.locator('#screen-event-ticker').textContent(),/SENTRY LOCK|GESCHÜTZ ZIELT/);
    await checkInstrument();
    await capture('sentry',600);
    await pose('trap',94);
    await waitForAction('power');
    await interaction();
    await learned('iff');
    console.log(profile,'pod, decoded distress call, trap and disarm');
    // Show weather around the same solid structure for a direct visual comparison.
    await pose('bay',375);
    for(const kind of ['storm','sweep','radiation']){
        await worker.evaluate(kind=>self.matchAuthority.world.drift.director.shifts.effect(kind,'carrier',60),kind);
        await page.waitForFunction(kind=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift
            .sector.activity?.kind===kind,kind);
        await capture(kind,3050);
    }
    await worker.evaluate(()=>self.matchAuthority.world.drift.director.shifts.clearEffect());
    await pose('gate',212);
    await waitForAction('restart');
    await capture('broken');
    await interaction();
    await waitForAction('restarting');
    await capture('repair');
    await page.locator('#hyperdrive-card b').filter({hasText:/\ds/i}).waitFor();
    await checkInstrument();
    await waitForAction('call');
    await interaction();
    await waitForAction('charging');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me.dark);
    await worker.evaluate(()=>{
        const w=self.matchAuthority.world;
        w.match.sector.gates.find(g=>g.id===w.drift.director.gateId).cycle.until=w.tick+2;
    });
    await waitForAction('cross');
    await page.keyboard.down('r');
    try{await page.waitForFunction(()=>JSON.parse(localStorage.getItem('voidrunner.drift.hangar.v1'))?.cargo?.prototype===1)}
    finally{await page.keyboard.up('r')}
    await page.locator('.drift-record[data-returned="true"]').waitFor();
    await capture('returned');
    const storage=await saved();
    for(const key of ['lock','band','iff'])assert.ok(storage.intel.includes(key));
    assert.equal(storage.pending,null);
    await click('drift-shop');
    await capture('cargo');
    await click('drift-tab','chart');
    await page.locator('[data-group="file"]').scrollIntoViewIfNeeded();
    await capture('files');
    await click('drift-tab','gear');
    await control('drift-trade','array').scrollIntoViewIfNeeded();
    await capture('tool');
    await click('drift-trade','array');
    const equipped=await saved();
    assert.equal(equipped.tool,'array');
    assert.ok(!equipped.cargo.prototype);
    console.log(profile,'gate repaired, cargo returned and Silent Sweep fitted');
    await launch('drift-practice');
    assert.deepEqual(await saved(),equipped);
    assert.ok(await page.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.settings.driftPractice));
    await page.keyboard.press('u');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.sortie.toolUsed);
    await page.keyboard.press('Escape');
    await page.locator('#raid-options').waitFor();
    await click('leave');
    await click('drift-forfeit');
    await chart.waitFor({state:'hidden'});
    assert.deepEqual(await saved(),equipped);
    assert.deepEqual(errors,[]);
    console.log(profile,'practice does not spend the real tool or open a pending raid');
}catch(error){
    await capture('error',0).catch(()=>{});
    console.log(errors,await page.evaluate(()=>{
        const f=window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer,d=f?.signals?.drift;
        return [d?.action,d?.target?.id,d?.sector?.job,d?.sector?.reports,d?.cargo,d?.sortie?.intel,
            document.querySelector('#multiplayer-panel')?.innerText?.slice(0,260)];
    }).catch(()=>null));
    throw error;
}finally{await browser.close()}
