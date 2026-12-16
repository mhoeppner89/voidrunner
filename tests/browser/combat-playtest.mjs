// VR_BASE_URL=http://127.0.0.1:4197 node tests/browser/combat-playtest.mjs
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4214';
const starts = {skirmish2:'talon',skirmish3:'lancer',portraid2:'talon',portraid3:'lancer',bounty1:'wayfarer','bounty-duel':'lancer','bounty-pack2':'talon',hyper1:'wayfarer',nest3:'lancer',raid2:'talon',belt:'wayfarer',
    crucible:'lancer',skidbladnir:'lancer',siege:'talon',rescue:'wayfarer',courier:'talon'};
const browser = await chromium.launch({channel:'chrome',headless:true,
    args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--disable-gpu','--enable-unsafe-swiftshader']});
try {
    const page = await browser.newPage({serviceWorkers:'block',viewport:{width:1100,height:720}});
    const errors = [];
    page.setDefaultTimeout(90000);
    page.on('requestfailed', req => { if(req.resourceType()==='script') console.error(req.url(),req.failure()); });
    page.on('pageerror', e => { errors.push(e.message); console.error(e); });
    page.on('console', msg => {
        if (msg.type()==='error' && /Session startup failed|Frame error/.test(msg.text())) {
            errors.push(msg.text());
            console.error(msg.text());
        }
    });
    await page.addInitScript(() => {
        localStorage.setItem('void-privateer-settings-v1', JSON.stringify({easyMode:true,music:0,effects:0,voices:0}));
    });
    await page.goto(base + '/game.html?test=combat&seed=1501');
    await page.waitForSelector('main li a');
    const links = await page.locator('main li a').evaluateAll(nodes =>
        nodes.map(a => [a.textContent,a.href,a.parentNode.textContent]));
    assert.equal(new Set(links.map(([id])=>id)).size,100);
    assert.equal(links.length,100);
    for (const [id,href,label] of links) {
        assert.equal(href, base + '/game.html?test=combat&scene=' + id + '&seed=1501');
        assert.doesNotMatch(label,/undefined/);
    }
    assert.equal(await page.evaluate(()=>localStorage.getItem('void-privateer-save-v1')),null);
    for (const [id,model] of Object.entries(starts)) {
        const url = new URL(links.find(([name])=>name===id)[1]);
        if (id!=='raid2') url.searchParams.delete('seed');
        console.log('Starting', id);
        await page.goto(url.href,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>window.__COMBAT_TEST_READY__ &&
            window.__VOID_PRIVATEER__.getRuntime().save.world.time > 100.15);
        const info = await page.evaluate(()=>{
            const r=window.__VOID_PRIVATEER__.getRuntime(),{player,world,settings}=r.save;
            return {model:player.shipId,seed:world.seed,easy:settings.easyMode,
                flying:!!(r.flightPrepared && !player.dockedAt && !r.arena && !r.ui.isModalOpen),
                hostile:r.ships.filter(h=>h.hostile).map(h=>h.variant??h.hullId),
                jobs:r.save.activeMissions.map(m=>m.id)};
        });
        console.log(id,JSON.stringify(info));
        assert.deepEqual(errors,[]);
        assert.equal(info.model,model);
        assert.equal(info.seed,id==='raid2'?1501:718);
        assert.equal(info.easy,false);
        assert.ok(info.flying,id);
        assert.ok(info.hostile.length || info.jobs.includes(id),id);
    }
} finally {
    await browser.close();
}
