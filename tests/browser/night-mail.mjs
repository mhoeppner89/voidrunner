import { chromium, webkit, devices } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const profile=process.argv[2]??'desktop', ios=profile==='ios', mobile=ios || profile==='pixel';
const out=process.env.VR_OUTPUT_DIR??'output/ab-career';
await mkdir(out,{recursive:true});
const browser=await (ios?webkit:chromium).launch(ios?{headless:true}:{channel:'chrome',args:[
    '--mute-audio','--no-sandbox','--disable-gpu-sandbox',...(process.env.VR_ANGLE?['--use-angle='+process.env.VR_ANGLE]:[])]});
const page=await browser.newPage({...(ios?devices['iPhone 11 landscape']:mobile?devices['Pixel 7 landscape']:{viewport:{width:1440,height:850}}),deviceScaleFactor:1,serviceWorkers:'block'});
const errors=[];
const capture=async (name,delay=800)=>{
    if (delay) await page.waitForTimeout(delay);
    if(process.env.VR_CAPTURE || name==='error')await page.screenshot({path:out+'/'+profile+'-'+name+'.jpg',quality:94});
};
if (mobile) await page.setViewportSize({width:667,height:375});
page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,800))});
page.on('console',m=>{if(m.type()==='error'||/shader error|invalid_operation|Could not load discovery/i.test(m.text()))console.error(m.text().slice(0,480))});
page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
page.setDefaultTimeout(20000);
const plate=page.locator('#hyperdrive-card');
async function state(){
    return page.evaluate(()=>{
        const r=window.__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
        const card=document.querySelector('#hyperdrive-card'),text=card.querySelector('b');
        const readout=document.querySelector('#screen-target-readout');
        return {id:p.currentTargetId,modal:r.ui.isModalOpen,card:text.innerText,off:card.disabled,
            overflow:text.scrollWidth-card.clientWidth,info:readout?.innerText,
            clipping:Math.max(readout.scrollHeight-readout.clientHeight,readout.scrollWidth-readout.clientWidth,
                ...['#screen-target-name','#screen-target-distance'].map(sel=>{const el=document.querySelector(sel);return el.scrollWidth-el.clientWidth})),mail:r.save.world.nightMail};
    });
}
const stage=id=>page.evaluate(id=>window.frontierReview.stage(id),id);
const hold=async()=>{
    if(mobile) await plate.click({delay:950});
    else {await page.keyboard.down('j');await page.waitForTimeout(875);await page.keyboard.up('j');}
};
try{
    await page.addInitScript(()=>{
        localStorage.setItem('void-privateer-save-v1','do-not-touch');
        window.careerMarker=Storage.prototype.getItem.bind(localStorage,'void-privateer-save-v1');
        const A=window.AudioContext??window.webkitAudioContext;if(A)A.prototype.resume=async function(){await this.suspend()};
    });
    const url=new URL('tools/playtest/frontier-review/?scene=courier&lang='+(mobile?'de':'en'),process.env.VR_BASE_URL??'http://127.0.0.1:4281/');
    await page.goto(url.href);
    await page.waitForFunction(()=>window.frontierReview?.ready || window.reviewError,null,{timeout:75000});
    const error=await page.evaluate(()=>window.reviewError);
    if(error)throw Error(error);
    for(const id of ['courier','pallet','approach','lab','carrier','archive']){
        if(id!=='courier')await stage(id);
        await capture(id,1200);
        const snapshot=await state();
        console.log(id,JSON.stringify(snapshot));
        assert.equal(snapshot.modal,false);assert.ok(snapshot.overflow<=1,'Plate text clipped');
        assert.ok(snapshot.clipping<=1,'Monitor text clipped');
        if (id==='carrier') assert.match(snapshot.info,/78/);
        if (id==='lab'||id==='pallet'){
            assert.equal(snapshot.off,false);
            if(mobile)await plate.tap();else await page.keyboard.press('j');
            await page.waitForTimeout(340);
            assert.equal((await state()).mail[id==='lab'?'key':'clamps'],id==='lab'?false:0);
            await hold();
            await capture(id+'-open',1250);
            assert.equal((await state()).mail[id==='lab'?'key':'clamps'],id==='lab'?true:4);
        }
        if (id==='archive'){
            if(mobile)await plate.tap();else await page.keyboard.press('j');
            await capture('archive-open',1800);
            assert.equal((await state()).mail.archive,true);
            await page.evaluate(()=>{const r=window.__VOID_PRIVATEER__.getRuntime();r.ui.shipMenuTab='journal';r.ui.showShipMenu()});
            const handover=page.locator('[data-exploration-action="mail-cairn"]');
            await handover.scrollIntoViewIfNeeded();await capture('decision',200);
            if(mobile)await handover.tap();else await handover.click();
            assert.equal((await state()).mail.destination,'cairn');
            assert.equal((await state()).id,'cairn');
            assert.equal(await page.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().hyperdriveDestination()?.id),'cairn');
            const before=await page.evaluate(()=>{
                const r=window.__VOID_PRIVATEER__.getRuntime(),amount=r.save.player.credits;
                r.dockAt('cairn',true);
                return amount;
            });
            await page.waitForFunction(()=>document.querySelector('#console-notice:not([hidden])')?.textContent.match(/6[.,]800/),null,{timeout:35000});
            await capture('receipt',300);
            assert.deepEqual(await page.evaluate(()=>{
                const r=window.__VOID_PRIVATEER__.getRuntime();
                return [r.save.player.credits,r.save.world.nightMail.filed,r.mailJournal()[0].open];
            }),[before+6800,'cairn',true]);
            // Check the next edition at the dock. Advancing a timestamp here
            // avoids waiting three minutes at a frozen port clock.
            await page.evaluate(()=>{
                const r=window.__VOID_PRIVATEER__.getRuntime();
                r.save.world.time+=181;
                r.ui.renderDock();
            });
            await page.locator('[data-ui-command="port-wire"]').click({timeout:8000});
            const wire=page.locator('#port-wire[open]');
            await wire.waitFor({state:'visible',timeout:4500});
            assert.match(await wire.locator('.wire-mail').innerText(),/Papa|Dad/i);
            assert.doesNotMatch((await wire.locator('.wire-news').allInnerTexts()).join(' '),/Papa|Dad/i);
            assert.ok(await wire.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'mail too wide for phone');
            await capture('reply',350);
        }
    }
    assert.equal(await page.evaluate(()=>window.careerMarker()),'do-not-touch');
    assert.deepEqual(errors,[]);
    console.log(profile,'discovery run passed');
} catch(e) {await capture('error',0);throw e;}
finally {await page.close();await browser.close();}
