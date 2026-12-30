import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit,devices} from 'playwright';

export async function driftBrowser({profile='desktop',seed=718,driftSeed=seed,prefix=''}={}) {
    const pixel=profile==='pixel', ios=profile==='ios';
    const german=process.env.VR_DRIFT_LANGUAGE?process.env.VR_DRIFT_LANGUAGE==='de':pixel;
    const url=new URL('game.html?multiplayer-test=1',process.env.VR_BASE_URL??'http://127.0.0.1:4233/');
    const browser=await (ios?webkit:chromium).launch(ios?{headless:true}:{channel:'chrome',args:[
        '--mute-audio','--no-sandbox','--disable-gpu-sandbox',...(process.env.VR_ANGLE?['--use-angle='+process.env.VR_ANGLE]:[])]});
    const page=await browser.newPage({...(ios?devices['iPhone 11 landscape']:pixel?devices['Pixel 7 landscape']:
        {viewport:{width:1366,height:768}}),deviceScaleFactor:1,serviceWorkers:'block'});
    if(process.env.VR_DRIFT_VIEWPORT){
        const [width,height]=process.env.VR_DRIFT_VIEWPORT.split('x').map(Number);
        await page.setViewportSize({width,height});
    }
    const errors=[];
    const out=process.env.VR_OUTPUT_DIR??'output/drift-proc';
    await mkdir(out,{recursive:true});
    page.setDefaultTimeout(20000);
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',message=>{
        if(message.type()==='error' && /shader|webgl|gl_invalid|gl_context/i.test(message.text()))errors.push(message.text());
    });
    page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
    await page.addInitScript(({lang,seed,driftSeed})=>{
        const post=Worker.prototype.postMessage;
        Worker.prototype.postMessage=function(data,...args){
            if(data?.type==='open' && data.drift)data={...data,seed,driftSeed};
            return post.call(this,data,...args);
        };
        localStorage.setItem('voidrunner-lang',lang);
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({language:lang,music:0,effects:0}));
        if (window.AudioContext) AudioContext.prototype.resume=async function(){await this.suspend()};
    },{lang:german?'de':'en',seed,driftSeed});

    const capture=async (name,wait=770)=>{
        if(!process.env.VR_CAPTURE && name!=='error')return;
        if(wait)await page.waitForTimeout(wait);
        await page.screenshot({path:out+'/'+profile+'-'+prefix+name+'.jpg',quality:94});
    };
    const control=(key,id)=>page.locator('[data-match-action="'+key+'"]'+(id?'[data-match-id="'+id+'"]':'')).first();
    const click=(key,id)=>control(key,id).click();
    const chart=page.locator('#raid-chart');
    const panel=key=>click('drift-panel',key);
    const interaction=(hold=false)=>page.locator('#hyperdrive-card').click({delay:hold?900:0});
    const checkInstrument=async()=>{
        const overflow=await page.locator('#hyperdrive-card').evaluate(node=>{
            const b=node.querySelector('b'), frame=node.getBoundingClientRect();
            const r=document.createRange();r.selectNodeContents(b);
            const t=r.getBoundingClientRect();
            const limit=frame.width/2-2;
            if(t.width>limit*2 || t.left<frame.left+1 || t.right>frame.right-1 ||
                t.bottom>frame.bottom+1 || t.top<frame.top-1 || b.offsetHeight>parseFloat(getComputedStyle(b).lineHeight)*1.5)
                return {call:b.textContent,text:t.toJSON(),frame:frame.toJSON()};
        });
        assert.ok(!overflow,'cockpit action fits on a single line '+JSON.stringify(overflow));
        const clipped=await page.evaluate(()=>{
            const issues=[];
            for(const selector of ['#screen-target-name','#screen-target-readout','#screen-event-ticker .ticker-line']){
                const node=document.querySelector(selector);
                const frame=node.closest('.cockpit-screen').getBoundingClientRect();
                const range=document.createRange();
                range.selectNodeContents(node);
                const r=range.getBoundingClientRect();
                if(r.left<frame.left-1 || r.right>frame.right+1 || r.top<frame.top-1 || r.bottom>frame.bottom+1 ||
                    node.scrollWidth>node.clientWidth+1 || node.scrollHeight>node.clientHeight+1)
                    issues.push([selector,node.textContent]);
            }
            return issues;
        });
        assert.deepEqual(clipped,[],'monitor names, instructions and notices fit');
        assert.match(await page.locator('#screen-event-ticker').innerText(),/\d+:\d\d/,'raid clock stays in view');
        assert.equal(await page.locator('.wing-bearing:not(.signal-only) b:visible').count(),0,'no duplicate target caption on the glass');
    };
    const menu=async()=>{await page.keyboard.press('k');await chart.waitFor()};
    const resume=async()=>{await page.locator('#raid-chart [data-ui-command="multiplayer-back"]').click();await chart.waitFor({state:'hidden'})};
    const waitForAction=(verb)=>page.waitForFunction(v=>{
        const d=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift;
        return d.action===v&&d.near&&!d.blocked;
    },verb);
    const waitForClue=phase=>page.waitForFunction(phase=>
        window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift.sector.story?.phase===phase,phase);
    const checkPlot=async()=>{
        const misses=await page.locator('#raid-chart .raid-pin').evaluateAll(pins=>pins.filter(p=>{
            const {x,y,width,height}=p.getBoundingClientRect();
            return document.elementFromPoint(x+width/2,y+height/2)?.closest('.raid-pin')!==p;
        }).map(p=>p.dataset.matchId));
        assert.deepEqual(misses,[],'all markers are tappable at their centre');
    };
    return {browser, page, profile, german, url, errors, capture, control, click, chart, panel, interaction, checkInstrument, menu, resume, waitForAction, waitForClue, checkPlot};
}
