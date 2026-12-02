import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch();
try {
    const page=await browser.newPage({serviceWorkers:'block'});
    await page.addInitScript(()=>localStorage.setItem('voidrunner-lang','en'));
    await page.goto(new URL('game.html',process.env.VR_BASE_URL ?? 'http://127.0.0.1:4173/').href);
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);
    assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/i18n-de.js'))),false);
    for(const invalid of [undefined,'unknown']) {
        const result=await page.evaluate(async invalid=>{
            const {prepareLanguage,setLanguage,t}=await import('./src/game/i18n.js');
            await prepareLanguage(invalid);
            setLanguage(invalid);
            return [document.documentElement.lang,t('LAUNCHER RACK 1')];
        },invalid);
        assert.deepEqual(result,['de','WERFER 1']);
    }
} finally {await browser.close();}
