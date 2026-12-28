// Run against the checkout. The review launcher creates a temporary career
// and stops halfway through a real cargo scan. Both watches see the same ship.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['android','iphone']);
const apple=process.env.VR_PROFILES==='iphone';
const lang=apple?'en':'de';
const base=process.env.VR_BASE_URL??'http://127.0.0.1:4192';
const browser=await (apple?webkit:chromium).launch({headless:true});
const errors=[];

async function answer(page,key) {
    const index=await page.evaluate(key=>{
        const r=window.__VOID_PRIVATEER__.getRuntime();
        const choices=r.ui.adventureNode().choices;
        return choices.findIndex(c=>c.patrolChoice===key || c.next===key);
    },key);
    assert.ok(index>=0,key);
    await page.locator('#adventure-panel [data-choice-id="'+index+'"]').tap();
}

try {
    for(const [scene,expected] of [['customs-a','bribe-rejected'],['customs-b','bribe-accepted']]){
        const page=await browser.newPage({isMobile:true,hasTouch:true,serviceWorkers:'block',
            viewport:apple?{width:812,height:375}:{width:640,height:320}});
        page.on('pageerror',err=>errors.push(err.message));
        await page.addInitScript(()=>{
            const Audio=window.AudioContext??window.webkitAudioContext;
            if(Audio)Audio.prototype.resume=async function(){await this.suspend();};
        });
        await page.goto(base+'/tools/playtest/living-universe/?lang='+lang+'&scene='+scene);
        await page.waitForFunction(()=>document.documentElement.dataset.ready,null,{timeout:60000});
        const start=await page.evaluate(()=>{
            const r=window.__VOID_PRIVATEER__.getRuntime();
            cancelAnimationFrame(r.frameId);
            const {scanProgress,scanDuration}=r.playerInspectionPatrol().inspection;
            return {fraction:scanProgress/scanDuration,shield:r.save.player.shield};
        });
        assert.equal(start.fraction,.5);
        // Close the radio and use the exact control named in the mission
        // briefing. The inspection must stay in progress, with the same roll.
        await page.locator('#adventure-panel [data-ui-command="adventure-exit"]').tap();
        await page.evaluate(()=>{
            const r=window.__VOID_PRIVATEER__.getRuntime();
            r.ui.updateHud(r.buildHudModel());
        });
        const hail=page.locator('#patrol-reply-chip');
        assert.ok((await hail.innerText()).includes(lang==='de'?'FUNK':'HAIL'));
        await hail.tap();
        await answer(page,'declare');
        await answer(page,'bribe');
        const result=await page.evaluate(()=>{
            const r=window.__VOID_PRIVATEER__.getRuntime();
            const ships=r.ships.filter(h=>h.role==='patrol');
            const before=ships.map(h=>h.combatFit.fireAt.slice());
            const input={throttleDelta:0,pitch:0,yaw:0,roll:0,fire:false};
            for(let step=0;step<360;step++)r.updateSimulation(1/60,input);
            // Each armed mount advances its firing clock after spending
            // energy. This catches a red bracket with a pilot still on hold.
            return {
                ships:ships.map((h,i)=>({hostile:h.hostile,scanning:!!h.inspection,
                    fired:h.combatFit.fireAt.some((time,j)=>time>before[i][j])})),
                history:r.save.world.patrolNegotiation.history.map(e=>e.action),
                shield:r.save.player.shield,cargo:r.save.player.sealedCargo.length,credits:r.save.player.credits
            };
        });
        const fight=expected==='bribe-rejected';
        assert.deepEqual(result.history,[expected]);
        assert.equal(result.cargo,1);
        assert.equal(result.credits,fight?4200:3580);
        assert.equal(result.ships.length,2);
        for(const h of result.ships)assert.deepEqual(h,{hostile:fight,scanning:false,fired:fight});
        assert.equal(result.shield<start.shield,fight);
        await page.close();
        console.log(lang,expected,'both patrol ships verified');
    }
    assert.deepEqual(errors,[]);
} finally {await browser.close();}
