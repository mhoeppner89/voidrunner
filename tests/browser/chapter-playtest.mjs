// VR_BASE_URL=http://127.0.0.1:4329 node tests/browser/chapter-playtest.mjs
import assert from 'node:assert/strict';
import {chromium, devices} from 'playwright';
import {fileURLToPath} from 'node:url';

const base = process.env.VR_BASE_URL ?? 'http://127.0.0.1:4214';
const list = base + '/game.html?test=chapter1';
const helix = 'helix', clerk = 'gatehouse-twelve';
const starts = [[0],[1,helix],[2,clerk],[3],[4,clerk],[5],[6],[6],[6],[6],[7,helix],[7,clerk],[7],[8],[9,helix],[10]];
const errors = [];
const browser = await chromium.launch({channel:'chrome',headless:true,
    args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--disable-gpu','--enable-unsafe-swiftshader']});
async function open(device,language='de') {
    const page = await browser.newPage({...device,serviceWorkers:'block'});
    page.setDefaultTimeout(90000);
    page.on('pageerror', e => { errors.push(e.message); console.error(e); });
    page.on('console', msg => {
        if (msg.type()==='error' && /Session startup failed|Frame error/.test(msg.text())) {
            errors.push(msg.text());
            console.error(msg.text());
        }
    });
    await page.addInitScript(language => {
        localStorage.setItem('voidrunner-lang',language);
        localStorage.setItem('void-privateer-settings-v1', JSON.stringify({music:0,effects:0,voices:0}));
    }, language);
    await page.goto(list);
    await page.waitForSelector('main li a');
    assert.equal(await page.locator('main li a').count(), starts.length);
    assert.equal(await page.evaluate(()=>localStorage.getItem('void-privateer-save-v1')),null);
    assert.ok(await page.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth));
    return page;
}
const capture = (page, name) => page.screenshot({scale:'css',path:fileURLToPath(new URL('../../output/chapter1/'+name+'.png',import.meta.url))});
async function ready(page, index, suffix='') {
    await page.waitForFunction(index=>{
        if (!window.__CHAPTER1_TEST_READY__) return false;
        const s = __VOID_PRIVATEER__.getRuntime(), c = s.save.story.ch1;
        if (!s.flightPrepared || s.departureHandoff) return false;
        if (index===5 || index===13) return !!s.storyGroup;
        if (index===6) return !!s.storyPaul;
        if (index===7) return !!s.waveOwner;
        if (index===8) return c.enginesOut;
        if (index===9) return c.paulDead && c.clearedRaid;
        if (index===15) return c.step===11;
        return s.save.player.dockedAt || s.save.world.time>0;
    },index);
    const state = await page.evaluate(()=>{
        const s = __VOID_PRIVATEER__.getRuntime(), {player:p,world,story:{ch1:c}} = s.save;
        return {step:c.step,dock:p.dockedAt,system:p.systemId,target:p.currentTargetId,ship:p.shipId,
            seed:world.seed,briefed:!!c.briefed,tag:!!c.tag,read:c.read,tagRead:c.tagRead,
            encounter:s.storyGroup?.[0]?.storyRole,raid:s.waveOwner?.id,credits:p.credits,
            paul:!!s.storyPaul,damaged:p.hull<s.playerStats().hull,escort:c.enginesOut,
            paused:s.ui.isModalOpen,created:s.save.createdAt};
    });
    const [step,dock] = starts[index];
    console.log(index+1,JSON.stringify(state));
    assert.deepEqual(errors,[]);
    assert.equal(state.step, step===10 ? 11 : step);
    assert.equal(state.dock,dock);
    assert.equal(state.system,[2,3,4,11,12].includes(index)?'meridian':'helios-verge');
    assert.equal(state.briefed,index===11 || index===12);
    assert.equal(state.tag,index===12);
    if (!dock) assert.ok(!state.paused);
    if (index===3 || index===12) assert.equal(state.target,'meridian:old-relay');
    if (index===5) assert.equal(state.encounter,'kestrel');
    if (index===6) assert.ok(state.paul && state.damaged && !state.raid);
    if (index===7 || index===8) assert.ok(state.paul && state.raid==='last-call' && state.escort===(index===8));
    if (index===9) assert.ok(!state.paul && state.target.includes('story-paul'));
    if (index>=6 && index<=9) await capture(page,'chapter-'+index);
    if (index===13) {
        assert.equal(state.encounter,'courier');
        assert.equal(state.target,'last-call-courier');
        await page.waitForSelector('#objective-strip:visible');
        await page.waitForFunction(()=>/Destroy cargo bay|Frachtmodul zerstören/i.test(document.querySelector('#screen-target-readout')?.textContent));
        await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().storyUnderFire());
        await page.waitForFunction(()=>/Jump|Sprung/.test(document.querySelector('#objective-strip span')?.textContent));
        const label=page.locator('#objective-strip b');
        assert.match(await label.textContent(),/^(Cargo bay|Frachtmodul) 100%$/);
        const pod=page.locator('#capital-subtarget-label');
        assert.match(await pod.textContent(),/^(POD|MODUL) 6$/i);
        assert.ok(await pod.evaluate(el=>el.scrollWidth<=el.clientWidth));
        assert.ok(await label.evaluate(el=>el.scrollWidth<=el.clientWidth));
        await capture(page,'courier'+suffix);
        await page.evaluate(()=>{
            const s=__VOID_PRIVATEER__.getRuntime(), h=s.storyGroup[0];
            const {mount,position}=s.getTargetRef();
            s.damageShip(h,h.shield+h.capitalMountHull[mount]+1,'player',position);
        });
        await page.waitForFunction(()=>/Pick up key|Schlüssel bergen/.test(document.querySelector('#objective-strip b')?.textContent));
        assert.ok(await label.evaluate(el=>el.scrollWidth<=el.clientWidth));
        await page.waitForFunction(()=>/^(KEY|SCHLÜSSEL)$/.test(document.querySelector('#screen-target-name')?.textContent));
        assert.ok(await page.locator('#screen-target-name').evaluate(el=>el.scrollWidth<=el.clientWidth));
        await capture(page,'courier-key'+suffix);
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>window.__CHAPTER1_TEST_READY__ && __VOID_PRIVATEER__.getRuntime().flightPrepared);
        const result=await page.evaluate(()=>{
            const s=__VOID_PRIVATEER__.getRuntime(), c=s.save.story.ch1;
            const key=s.pickups.find(p=>p.id===c.scene.keyId);
            const lock=s.getTargetRef();
            s.pickupStore.setPos(key.slot,...s.save.player.position);
            s.updatePickups(1/60);
            return [lock.kind,lock.id===key.id,c.foundKey,c.step,s.save.player.navTargetId];
        });
        assert.deepEqual(result,['pickup',true,true,8,'helix']);
        await page.waitForFunction(()=>/Get away|Entkommen/.test(document.querySelector('#objective-strip b')?.textContent));
        assert.doesNotMatch(await page.locator('#screen-target-readout').textContent(),/GATE LIVE|TOR AKTIV/i);
        await capture(page,'courier-escape'+suffix);
    }
    if (index===15) assert.equal(state.target,undefined);
    return state;
}
async function readTag(page,phone=false) {
    const card=page.locator('#story-panel .story-card');
    await card.waitFor({state:'visible'});
    const time=await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.world.time);
    assert.match(await card.textContent(),phone?/Wartungszettel.*Breakwater.*Pauls Logs/s:/Maintenance tag.*Breakwater.*Paul’s survey log/s);
    assert.ok(await card.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
            el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight;
    }));
    await capture(page,phone?'tag-844x390':'tag-desktop');
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().save.world.time),time);
    if(phone)await card.locator('[data-ui-command="close-story"]').tap();
    else {
        const note=await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.storyMessage);
        await page.keyboard.press('Escape');
        await card.waitFor({state:'hidden'});
        await page.evaluate(note=>{
            const {ui}=__VOID_PRIVATEER__.getRuntime();
            ui.showStory(note);
            ui.controller.back(ui.controller.scope());
        },note);
    }
    await page.waitForFunction(time=>{
        const s=__VOID_PRIVATEER__.getRuntime();
        return !s.ui.isModalOpen && s.save.world.time>time && s.save.story.ch1.step===8 &&
            s.save.world.plannedDestinationId==='helios-verge--breakwater-point';
    },time);
}
async function pause(page, dock=false) {
    if (dock) await page.locator('.dock-options-button').click();
    else await page.locator('[data-ui-command="pause"]:visible').first().click();
    await page.waitForSelector('#pause-panel .chapter-test');
    const buttons = page.locator('.chapter-test button');
    assert.equal(await buttons.count(),4);
    assert.ok(await buttons.evaluateAll(nodes=>nodes.every(node=>{
        const r=node.getBoundingClientRect();
        return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight &&
            node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })));
}
async function go(page, action) {
    await Promise.all([page.waitForEvent('domcontentloaded'),page.locator(`[data-beat-action="${action}"]`).click()]);
}
async function checkChapter() {
    const page = await open({viewport:{width:1100,height:720}},'en');
    assert.equal(await page.locator('select').inputValue(),'loki');
    assert.deepEqual(await page.locator('input[type=checkbox]').evaluateAll(nodes=>nodes.map(el=>el.checked)),[true,false,false,false]);
    await capture(page,'desktop-list');
    const links = await page.locator('main li a').evaluateAll(nodes=>nodes.map(a=>a.href));
    assert.equal(new Set(links).size, starts.length);
    for (const [index,href] of links.entries()) {
        await page.goto(href,{waitUntil:'domcontentloaded'});
        const state = await ready(page,index);
        assert.equal(state.ship,'speedster');
        assert.equal(state.seed,718);
        if (index===12) await readTag(page);
        if (index===3) {
            await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().save.story.ch1.read>=1);
            await page.evaluate(()=>{const s=__VOID_PRIVATEER__.getRuntime();s.save.player.credits=5678;s.persistSave();});
            await page.reload({waitUntil:'domcontentloaded'});
            const resumed=await ready(page,3);
            assert.ok(resumed.read>=1 && resumed.created===state.created && resumed.credits===5678);
            await pause(page);
            await capture(page,'desktop-pause');
            await go(page,'restart');
            const restarted=await ready(page,3);
            assert.ok(restarted.created!==state.created && restarted.credits===state.credits);
            await pause(page);
            await go(page,'next');
            await ready(page,4);
            await pause(page,true);
            await go(page,'previous');
            await ready(page,3);
            await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().damagePlayer(1e6,'impact'));
            await page.waitForSelector('.recovery-actions [data-beat-action="restart"]');
            await go(page,'restart');
            await ready(page,3);
            await Promise.all([page.waitForEvent('domcontentloaded'),page.keyboard.press('End')]);
            await page.waitForSelector('main li a');
        }
    }
    await page.close();
    const phone = await open(devices['Pixel 7 landscape']);
    await phone.locator('select').selectOption('balor');
    await phone.locator('[name=seed]').fill('4242');
    await phone.locator('[name=invulnerable]').check();
    await capture(phone,'phone-list');
    await phone.locator('main li a').nth(6).click();
    const state=await ready(phone,6);
    assert.equal(state.seed,4242);
    assert.equal(state.ship,'scrapper');
    assert.deepEqual(await phone.evaluate(()=>{
        const r=__VOID_PRIVATEER__.getRuntime();
        r.damagePlayer(1e6,'impact');
        return [r.save.player.hull,r.save.player.shield,r.deathTimer];
    }),[1,0,0]);
    await pause(phone);
    await capture(phone,'phone-pause');
    await go(phone,'list');
    await phone.waitForSelector('main li a');
    assert.equal(await phone.locator('select').inputValue(),'balor');
    assert.equal(await phone.locator('[name=seed]').inputValue(),'4242');
    assert.ok(await phone.locator('[name=invulnerable]').isChecked());
    await phone.setViewportSize({width:844,height:390});
    await phone.locator('main li a').nth(12).click();
    await ready(phone,12);
    await readTag(phone,true);
    assert.deepEqual(errors,[]);
}
try {
    if(process.argv.includes('--courier')){
        for(const [device,language] of [[{viewport:{width:1100,height:720}},'en'],[devices['Pixel 7 landscape'],'de']]){
            const page=await open(device,language);
            await page.locator('main li a').nth(13).click();
            await ready(page,13,'-'+language);
            assert.deepEqual(errors,[]);
            await page.close();
        }
    }else await checkChapter();
} finally {
    await browser.close();
}
