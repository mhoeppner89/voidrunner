// Follow one room across 25 changes of kit, live worker and landscape.
// Only the end of each fight is staged. This is a transition and resource
// check, not a balance result. VR_WEBKIT=1 adds a mobile WebKit guest.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {squadronBrowsers} from '../../../tests/helpers/squadron-browsers.mjs';

const {out,url,browser,safari,pages,errors,action,choice,field,screen,shot,pilot,join,arm,inspect,close}=await squadronBrowsers();
const results=[];
const trace=()=>writeFile(out+'/chain.json',JSON.stringify({results,errors},null,2));
async function fit(p,index){
    const mount=choice(p,'hull');
    if(await mount.count())await mount.nth(index%3).click();
    let picks=0;
    for(;;){
        await p.locator('#multiplayer-panel :is([data-match-action="squad-ready"],[data-run-action="reward"])').first().waitFor();
        if(await action(p,'squad-ready').count())break;
        const key=await p.locator('.squad-prep').getAttribute('data-key');
        await choice(p,'reward').first().click();
        await choice(p,'accept').click();
        await p.waitForFunction(old=>document.querySelector('.squad-prep')?.dataset.key!==old,key);
        assert.ok(++picks<=10);
    }
    await action(p,'squad-ready').click();
    await p.locator('.squad-berth.is-self.is-ready').waitFor();
    return picks;
}
try{
    const host=await pilot(browser,'Host',1366,800);
    await host.goto(url);
    await host.locator('[data-ui-command="multiplayer"]').click();
    await field(host,'name').fill('Nash');
    await action(host,'squad').click();
    await action(host,'squad-host').click();
    await screen(host,'lobby');
    await join(host,await pilot(safari??browser,'Guest',896,414),'Skye');
    for(let level=1;level<=25;level++){
        if(level===9)await join(host,await pilot(browser,'Late',868,391),'River');
        if(await choice(host,'wingman').count())await choice(host,'wingman').first().click();
        const picks=await Promise.all(pages.map(level===1?async(p,i)=>{await arm(p,i);return 2;}:fit));
        if(level===9)assert.ok(picks[2]>picks[1],'the late arrival should get catch-up draws');
        await host.locator('[data-match-action="squad-start"]:enabled').waitFor();
        const start=Date.now();
        await action(host,'squad-start').click();
        await Promise.all(pages.map(p=>p.waitForFunction(n=>{
            const f=window.__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer;
            return f?.controller.state.wave===n-1&&f.matchTick>215&&f.countdown===0;
        },level,{timeout:120000})));
        const elapsedMs=Date.now()-start;
        const observations=await Promise.all(pages.map(async p=>{
            const seat=await p.evaluate(inspect);
            const view=await p.evaluate(()=>{
                const r=__VOID_PRIVATEER__.getRuntime(),f=r.arena.multiplayer;
                const gl=r.renderer.renderer,info=gl.info;
                return {round:f.controller.state.round,site:f.wave.site,programs:info.programs.length,...info.memory,
                    dom:document.querySelectorAll('*').length,lost:gl.getContext().isContextLost()};
            });
            assert.equal(seat.crew,pages.length);
            assert.equal(view.round,level);
            assert.ok(!view.lost&&seat.loadout.length&&seat.position.every(Number.isFinite));
            return {name:seat.id,ship:seat.hull,tick:seat.tick,worker:seat.worker,...view,
                workers:p.workers().length};
        }));
        if(await host.evaluate(()=>document.documentElement.hasAttribute('data-packed-models')))assert.ok(observations[0].worker);
        assert.equal(new Set(observations.map(p=>p.site)).size,1);
        assert.deepEqual(errors,[]);
        results.push({level,picks,elapsedMs,observations});
        console.log('Level',level,observations[0].site,elapsedMs,'ms',observations.map(s=>[s.ship,s.workers,s.programs,s.textures]));
        if([4,9,13,16,19,25].includes(level)){
            await shot(host,'desktop-'+level);
            await shot(pages[1],'phone-'+level);
        }
        await host.evaluate(()=>{
            const c=__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller;
            c.authority.send({type:'test',round:c.state.round,clear:true});
        });
        await Promise.all(pages.map(p=>screen(p,level===25?'ended':'lobby')));
        const saved=await Promise.all(pages.map(p=>p.evaluate(()=>{
            const entry=localStorage.getItem('wild-wild-space-squad-run-v1'),cp=JSON.parse(entry);
            return {level:cp?.wave,mine:cp?.mine,bytes:entry?.length,
                cleared:JSON.parse(localStorage.getItem('voidrunner-arena-record-v1'))?.last?.cleared};
        })));
        if(level===25){
            for(const s of saved)assert.ok(s.level==null&&s.cleared===level);
            await shot(host,'finished');
        }else{
            for(const s of saved)assert.equal(s.level,level);
            assert.equal(new Set(saved.map(s=>s.mine)).size,pages.length);
            results.at(-1).checkpointBytes=Math.max(...saved.map(s=>s.bytes));
        }
        await trace();
    }
    assert.deepEqual(errors,[]);
    console.log('All 25 real preparations, launches, staged clearances and results in one room passed.');
}catch(error){
    for(const [i,p] of pages.entries())await shot(p,'failure-'+i).catch(()=>{});
    throw error;
}finally{await trace();await close();}
