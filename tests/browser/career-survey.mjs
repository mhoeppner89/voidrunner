import assert from 'node:assert/strict';
import {chromium, webkit, devices} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url, ['android','iphone']);
const phone = process.env.VR_PROFILES === 'iphone';
const language = phone ? 'en' : 'de';
const browser = await (phone ? webkit : chromium).launch(phone ? {} : {
    executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-angle=metal'],
});
try {
    const page = await browser.newPage({...devices[phone ? 'iPhone 13 landscape' : 'Pixel 7 landscape'], serviceWorkers:'block'});
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(lang => {
        localStorage.setItem('void-privateer-settings-v1', JSON.stringify({music:0,effects:0,voices:0,language:lang}));
        const C=window.AudioContext??window.webkitAudioContext;
        if(C) C.prototype.resume=async function(){await this.suspend();};
    }, language);
    const press = action => page.locator('[data-ui-command="'+action+'"]:visible').first().tap();
    const ready = () => page.waitForFunction(()=>window.__VOID_PRIVATEER__?.getRuntime()?.flightPrepared
        && document.querySelector('#loading-screen').classList.contains('is-hidden'));
    await page.goto((process.env.VR_BASE_URL??'http://127.0.0.1:4281')+'/game.html');
    await press('new');
    assert.match(await page.locator('.career-intro').innerText(),/25[., ]000/);
    await press('skip-new-career');
    await ready();
    assert.ok(await page.locator('#story-panel').isHidden());
    await press('story');
    assert.match(await page.locator('.story-card').innerText(),/19[., ]750.*25[., ]000/);
    assert.ok(await page.locator('.story-card').evaluate(el=>el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1));
    await press('close-story');
    await page.evaluate(()=>{
        const r=__VOID_PRIVATEER__.getRuntime();
        r.save.player.credits=8749;
        r.persistSave();
        if (r.tutorialSummary()) throw Error('Survey started below 25,000');
        r.save.player.credits++;
        r.persistSave();
        if (r.tutorialSummary()?.stepId!=='salvage-briefing') throw Error('Missing survey briefing');
        r.save.player.credits=100;
        r.persistSave();
        r.quitToTitle();
    });
    await press('resume');
    await ready();
    await press('story');
    assert.match(await page.locator('.story-card').innerText(),/Rin.*Vesper/i);
    await press('close-story');
    await page.evaluate(()=>{
        const r=__VOID_PRIVATEER__.getRuntime();
        r.save.player.dockedAt='vesper';
        r.ui.showDock(r.save,'vesper');
        r.showTutorialDockBriefing();
    });
    await page.locator('[data-dock-hotspot="bar"]').tap();
    await page.locator('[data-person-id="rin-vek"]').tap();
    const reply=page.locator('#adventure-panel [data-ui-command="adventure-choice"]');
    assert.equal(await reply.count(),1);
    assert.match(await reply.innerText(),/Mara/i);
    await reply.tap();
    assert.deepEqual(await page.evaluate(()=>{
        const r=__VOID_PRIVATEER__.getRuntime();
        r.showTutorialDockBriefing();
        return [r.tutorialSummary()?.stepId,r.save.player.navTargetId,Boolean(r.ui.adventure),r.save.player.credits];
    }),['survey-graveyard','mourning-line',false,100]);
    await page.locator('[data-person-id="rin-vek"]').tap();
    assert.equal(await page.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ui.adventure.nodeId),'farewell');
    await reply.last().tap();
    assert.deepEqual(errors,[]);
    console.log(language,'career choice, net worth, resume and required Vesper briefing passed');
} finally { await browser.close(); }
