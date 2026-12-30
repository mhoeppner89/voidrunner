// VR_BASE_URL=http://127.0.0.1:4367/ VR_ANGLE=metal node tests/browser/drift-expedition.mjs [desktop|pixel|ios]
// VR_DRIFT_VIEWPORT=667x375 VR_DRIFT_LANGUAGE=de exercises a short phone cockpit.
// A real browser and host worker. Set up approaches in the worker instead of
// flying several thousand km between checks. All actions go through the UI.
import assert from 'node:assert/strict';
import { driftBrowser } from '../helpers/drift-browser.mjs';

const {browser, page, profile, german, url, errors, capture, control, click, chart, panel, interaction, checkInstrument, menu, resume, waitForAction, waitForClue, checkPlot} =
    await driftBrowser({profile:process.argv[2],seed:Number(process.env.VR_DRIFT_SEED??718)});
try{
    await page.goto(url.href);
    await page.locator('[data-ui-command="multiplayer"]').click();
    await click('drift');
    if(process.env.VR_CAPTURE)await capture('brief',700);
    await capture('entry');
    await click('drift-shop');
    await click('drift-tab','ships');
    await capture('hangar');
    await click('drift-tab','gear');
    await click('drift-trade','decoy');
    const storage=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('voidrunner.drift.hangar.v1')));
    assert.equal((await storage()).tool,'decoy');
    await capture('equipment');
    await page.locator('#multiplayer-panel [data-ui-command="multiplayer-back"]').click();
    await click('drift-solo');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.me?.deployTicks===0,null,{timeout:55000});
    const start=await page.evaluate(()=>{
        const f=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
        return [f.me.dark,f.signals.drift.cargo.length,f.fit.chart.sites.length,f.signals.drift.sector.gates.length];
    });
    assert.deepEqual(start,[true,0,8,3]);
    await capture('flight');
    await page.locator('#hyperdrive-card b').filter({hasText:/0\/4/}).waitFor();
    await checkInstrument();
    await page.keyboard.down('r');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me.throttle>.4);
    await page.keyboard.up('r');
    assert.ok(await page.locator('#hyperdrive-card').isDisabled());
    await page.keyboard.press('j');
    assert.equal(await chart.isVisible(),false,'idle plate leaves the cockpit clear');
    await page.locator('#radar').click();
    await chart.waitFor();
    await checkPlot();
    await capture('chart');
    await click('drift-select','carrier');
    await capture('carrier');
    await panel('log');
    await capture('log');
    await resume();
    if(profile==='desktop')await page.keyboard.press('i');
    else {
        const {x,y,width,height}=await page.locator('[data-touch-throttle]').boundingBox();
        const from=x+width/2, mid=y+height/2;
        await page.mouse.move(from,mid);
        await page.mouse.down();
        await page.mouse.move(from+(profile==='pixel'?32:-32),mid);
        await page.mouse.up();
    }
    await page.waitForFunction(()=>{
        const f=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
        return f.signals.drift.coasting && f.me.dark && f.me.throttle===0 && Math.hypot(...f.me.velocity)>1;
    });
    await capture('coast');
    await page.locator('.cockpit-screen-own').click();
    await page.locator('#raid-chart [data-match-id="hold"][aria-pressed=true]').waitFor();
    await resume();
    await page.locator('#comms-bar').click();
    await page.locator('#raid-chart [data-match-id="log"][aria-pressed=true]').waitFor();
    await resume();
    await page.locator('.pause-button').click();
    await page.locator('#raid-options').waitFor();
    await capture('options');
    await page.locator('#raid-options [data-ui-command="multiplayer-back"]').click();
    if(profile==='desktop')await page.keyboard.press('u');
    else await page.locator('#touch-device').tap();
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.sortie.toolUsed);
    console.log(profile,'hangar, dark launch, chart, signals, coasting and decoy');
    const worker=page.workers().find(w=>w.url().includes('matchHostWorker'));
    assert.ok(worker,'host worker');
    await worker.evaluate(()=>{
        const w=self.matchAuthority.world;
        w.bots.clear();
        // Keep this scenario independent of Talon patrol timing.
        const h=w.match.players.get('host').actor;
        self.approach=({kind,distance,site})=>{
            const {drift:r}=w;
            const obj=kind==='tug'?r.salvage.tug:kind==='vault'?r.sector.objects.find(o=>o.kind==='vault'&&o.site===r.salvage.blackBoxSite):
                kind==='freighter'?r.salvage.freighter:kind==='gate'?r.sector.gates[0]:kind==='slip'?r.exits.slots.get(site??'D'):
                r.sector.objects.find(o=>o.kind===kind && (!site||o.site===site));
            const offset=w.normal.fromArray(obj.axis).normalize();
            w.position.fromArray(obj.position).addScaledVector(offset,distance).toArray(h.position);
            w.rotation.setFromUnitVectors(w.otherPosition.set(0,0,-1),offset.negate()).toArray(h.rotation);
            h.velocity.fill(0);h.angularVelocity.fill(0);h.throttle=0;
            r.surveys.get('host').next=0;
            return obj.id;
        };
    });
    const approach=async(kind,distance,site)=>{
        const id=await worker.evaluate(options=>self.approach(options),{kind,distance,site});
        await page.waitForFunction(({id,distance})=>{
            const d=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift;
            const o=d.sector.objects.concat(d.sector.gates).find(o=>o.id===id);
            return o && Math.abs(Math.hypot(...o.position.map((v,i)=>v-d.me.position[i]))-Math.abs(distance))<4;
        },{id,distance});
    };
    await approach('pallet',76,'northwest');
    await waitForAction('shoot');
    await capture('clamps');
    await page.locator('#screen-target-readout').filter({hasText:/Shoot the clamps|Klammern zerschiessen/i}).waitFor();
    await checkInstrument();
    const center=await page.locator('#game-shell').boundingBox();
    const tap=[center.x+center.width/2,center.y+center.height/2];
    if(profile==='desktop')await page.mouse.click(...tap);
    else await page.touchscreen.tap(...tap);
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.selectedId==='pallet-northwest');
    await page.keyboard.down('Space');
    try{await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.sector.objects
        .some(o=>o.id==='pallet-northwest' && o.open));}
    finally{await page.keyboard.up('Space')}
    await approach('relay',91,'carrier');
    await waitForAction('power');
    await capture('relay');
    await menu();
    await click('drift-select','battleship');
    await control('drift-plot','covered').waitFor();
    await capture('crossing');
    await click('drift-plot','covered');
    await chart.waitFor({state:'hidden'});
    await interaction();
    await waitForAction('working');
    await capture('transfer');
    await page.locator('#hyperdrive-card:disabled b').filter({hasText:/\ds/i}).waitFor();
    await checkInstrument();
    await waitForClue('signal');
    await menu();await panel('log');await capture('signal');await resume();
    await approach('tug',103);
    await waitForClue('fix');
    await waitForAction('power');
    await capture('tug');
    await interaction();
    await waitForClue('resolved');
    await approach('tug',68);
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.cargo.includes('cipher'));
    await menu();await panel('log');await capture('manifest');await resume();
    await approach('vault',84);
    await waitForAction('unlock');
    await capture('vault');
    await checkInstrument();
    await interaction();
    await waitForAction('unlock');
    await interaction(true);
    await approach('vault',52);
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.cargo.includes('blackbox'));
    await menu();await panel('hold');await capture('hold');
    await click('drift-drop','blackbox');
    assert.match(await control('drift-drop','blackbox').textContent(),/Confirm drop|Abwurf bestätigen/);
    await resume();
    console.log(profile,'breach, covered course, relay, tug, key and black box');
    await approach('freighter',245);
    await capture('freighter');
    await page.locator('#screen-target-name').filter({hasText:/freighter|Frachter/i}).waitFor();
    await checkInstrument();
    await approach('slip',178,'E');
    await approach('slip',178,'D');
    await capture('slip');
    await menu();
    await control('drift-select','D').waitFor();
    await control('drift-select','E').waitFor();
    await checkPlot();
    await click('drift-select','southeast');
    await checkPlot();
    await click('drift-select','C');
    await checkPlot();
    await capture('gate-plot');
    await resume();
    await approach('gate',233);
    await waitForAction('call');
    await capture('gate');
    await interaction();
    await page.waitForFunction(()=>{
        const f=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
        return !f.me.dark && f.signals.drift.gate?.cycle?.open===false;
    });
    if(await page.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.cargo.includes('core'))){
        await waitForAction('burn');
        await checkInstrument();
        await interaction(true);
    }
    await waitForAction('charging');
    await capture('arming');
    await checkInstrument();
    await menu();
    await click('drift-select','A');
    await chart.getByText(german?/kann jeder hindurchfliegen/:/Anyone can cross when the ring turns green/).waitFor();
    await capture('gate-live');
    await resume();
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me.dark);
    await worker.evaluate(()=>{const w=self.matchAuthority.world;w.match.sector.gates[0].cycle.until=w.tick+2});
    await waitForAction('cross');
    await capture('green');
    await page.locator('[data-drift-plate="exit"] #hyperdrive-card:disabled').waitFor();
    await checkInstrument();
    await page.keyboard.down('r');
    try{
        await page.waitForFunction(()=>JSON.parse(localStorage.getItem('voidrunner.drift.hangar.v1'))?.cargo?.blackbox===1);
    }finally{await page.keyboard.up('r')}
    await page.locator('.drift-record[data-returned="true"]').waitFor();
    await capture('result',1050);
    const saved=await storage();
    assert.equal(saved.tool,null);
    assert.ok(!saved.tools.decoy);
    assert.ok(saved.intel.includes('E')&&saved.intel.includes('D'));
    assert.equal(saved.pending,null);
    assert.deepEqual(errors,[]);
    console.log(profile,'green crossing, saved cargo, no browser errors');
}catch(err){
    await capture('error',0).catch(()=>{});
    console.log(errors,await page.evaluate(()=>{
        const f=window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer, d=f?.signals?.drift;
        return [f?.controller.screen,d?.action,d?.target?.id,d?.sector?.story,d?.cargo,document.querySelector('#multiplayer-panel')?.innerText?.slice(0,200)];
    }).catch(()=>null));
    throw err;
}finally{await browser.close()}
