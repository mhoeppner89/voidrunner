// Stage only the ready room. Fly and select real ships, exercise the controls,
// then stage the wave boundary after checking the live worker and both HUDs.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {squadronBrowsers} from '../helpers/squadron-browsers.mjs';
import '../helpers/offline-imports.mjs';

const {SquadRun}=await import('../../src/game/multiplayer/squadRun.js');
const {isPendingHullDecision,isPendingWingmanDecision,RUN_WAVES}=await import('../../src/game/arenaRun.js');
const {SQUAD_RUN_KEY}=await import('../../src/game/storageKeys.js');
const level=Number(process.env.VR_SQUAD_LEVEL??25);
assert.ok(RUN_WAVES[level-1]&&level>1);
const crew=process.env.VR_FOUR==='1'?4:2;
function readyRoom(){
    const room=new SquadRun({seed:718,name:'Nash'});
    for(let i=1;i<crew;i++)room.join('p'+i,['Nash','Skye','River','Kai'][i],i);
    for(let wave=0;wave<level-1;wave++){
        for(const [i,p] of room.pilots.entries()){
            const r=p.save.arenaRun;
            const choose=(action,value)=>assert.ok(room.command(p.id,'squad-run',{action,value}),action);
            if(isPendingWingmanDecision(p.save))choose('wingman',r.wingmanOffers[0].id);
            if(isPendingHullDecision(p.save))choose('hull',r.hullOffers[i%r.hullOffers.length]);
            while(!r.rewardChosen){
                if(!r.offers.length){choose('skip');break;}
                choose('reward',r.offers[0]);
                choose('accept');
            }
            assert.ok(room.command(p.id,'squad-ready'));
        }
        const roster=room.launch();
        room.finish({wave,cleared:true,elapsed:45,forfeited:false,pilots:roster.map(p=>({id:p.id,resources:{},stats:{}}))});
    }
    return room.checkpoint();
}
const checkpoint=readyRoom();
const {out,url,browser,safari,pages,errors,action,choice,field,screen,shot,pilot,join,inspect,close}=await squadronBrowsers();
const names=['Nash','Skye','River','Kai'];
async function makePilot(i){
    const p=await pilot(i===1&&safari?safari:browser,names[i],i===0?1440:i===1?896:868,i===0?850:i===1?414:391);
    await p.addInitScript(({key,save})=>{
        if(/^https?:$/.test(location.protocol))localStorage.setItem(key,JSON.stringify(save));
    },{key:SQUAD_RUN_KEY,save:{...checkpoint,mine:i}});
    return p;
}
async function fit(p){
    if(await choice(p,'hull').count())await choice(p,'hull').first().click();
    await choice(p,'skip').waitFor();
    await choice(p,'skip').click();
    await action(p,'squad-ready').click();
    await p.locator('.squad-berth.is-self.is-ready').waitFor();
}
try{
    const host=await makePilot(0);
    await host.goto(url);
    await host.locator('[data-ui-command="multiplayer"]').click();
    await field(host,'name').fill(names[0]);
    await action(host,'squad').click();
    await action(host,'squad-resume').click();
    await screen(host,'lobby');
    for(let i=1;i<crew;i++)await join(host,await makePilot(i),names[i]);
    const guest=pages[1];
    if(await choice(host,'wingman').count()){
        await shot(host,'desktop-wing');
        await choice(host,'wingman').first().click();
    }
    await Promise.all(pages.map(fit));
    await host.locator('[data-match-action="squad-start"]:enabled').waitFor();
    await shot(host,'desktop-ready');
    await action(host,'squad-start').click();
    await Promise.all(pages.map(page=>page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer?.matchTick>=205,null,{timeout:120000})));
    const opening=await Promise.all(pages.map(p=>p.evaluate(inspect)));
    console.log('Level',level,'in flight',opening.map(p=>[p.id,p.hull,p.foes,p.tick]));
    if(opening[0].packed)assert.ok(opening[0].worker);
    for(const [i,row] of opening.entries()){
        assert.equal(row.crew,crew);
        assert.equal(row.hull,checkpoint.roster[i].save.player.shipId);
        assert.ok(row.loadout.length&&row.position.every(Number.isFinite));
    }
    const actors=await guest.evaluate(()=>__VOID_PRIVATEER__.getRuntime().ships.map(s=>({id:s.id,variant:s.variant,capital:s.capitalClass,hostile:s.hostile})));
    console.log('Actors',actors.map(s=>s.variant+(s.capital?'*':'')).join(', '));
    const capital=actors.find(a=>a.hostile&&a.capital);
    if([19,25].includes(level))assert.ok(capital);
    if(level===25){
        await guest.locator('#objective-strip b').waitFor();
        assert.match(await guest.locator('#objective-strip b').textContent(),/Arena-Fregatte/i);
        assert.match(await host.locator('#objective-strip b').textContent(),/Arena frigate/i);
    }
    const target=capital??actors.find(a=>a.hostile);
    assert.ok(target);
    await guest.bringToFront();
    await guest.evaluate(id=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.selectTarget(id),target.id);
    await guest.waitForFunction(id=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me?.targetId===id,target.id);
    let part;
    if(capital){
        const index=await guest.evaluate(()=>__VOID_PRIVATEER__.getRuntime().capitalSubtarget?.index??-1);
        await guest.keyboard.press('v');
        await guest.waitForFunction(previous=>{
            const f=__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
            return f.me?.targetPart!==previous&&f.me?.targetPart>=0;
        },index);
        part=await guest.evaluate(()=>__VOID_PRIVATEER__.getRuntime().capitalSubtarget);
        assert.equal(part.id,capital.id);
        console.log('Selected subsystem',part.index,'from the guest cockpit');
    }
    if(process.env.VR_HOLD_MARK==='1'){
        const screen=guest.locator('.cockpit-screen-target');
        const box=await screen.boundingBox();
        await guest.mouse.move(box.x+box.width*.22,box.y+box.height*.32);
        await guest.mouse.down();
        await guest.waitForTimeout(540);
        await guest.mouse.up();
        assert.equal(await guest.evaluate(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me.targetId),target.id);
    }else await guest.keyboard.press('j');
    await host.waitForFunction(id=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.mark?.target===id,target.id);
    if(part){
        const order=await host.evaluate(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.mark);
        assert.equal(order.part,part.index);
        await guest.waitForFunction(()=>document.querySelector('#target-bracket').classList.contains('squad-focus'));
        await host.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.mark?.partLabel?.length>0);
        console.log('Confirmed focus',await host.evaluate(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.mark?.partLabel));
    }
    await shot(guest,'phone-lock');
    await shot(host,'desktop-mark');
    await guest.keyboard.down('Space');
    await guest.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.matchTick>425);
    await guest.keyboard.up('Space');
    await shot(guest,'phone-flight');
    await shot(host,'desktop-flight');
    const late=await Promise.all(pages.map(p=>p.evaluate(inspect)));
    assert.ok(late.every(row=>row.position.every(Number.isFinite)));
    if([12,16,18,19,23].includes(level)){
        const fields=await Promise.all(pages.map(page=>page.evaluate(level=>{
            const s=window.__VOID_PRIVATEER__.getRuntime(),r=s.renderer,t=s.save.world.time;
            const elapsed=s.arena.multiplayer.environment.elapsed;
            const close=v=>Math.abs(v-t)<.1;
            const active=level===12?!!r.crucibleView&&close(s.crucible?.time)
                :level===16?!!s.drydock?.moving[1]?.length&&close(s.drydock.time)
                :level===18?!!r.thunderhead&&!!s.deckWeather?.cells.length&&close(s.deckWeather.elapsed)
                :level===19?!!r.veil?.visible&&!!r.veilSheets?.length&&close(r.veilTime)
                :!!r.minefieldArt&&!!s.minefield?.mines.length;
            return {site:s.activeInstanceId,t,elapsed,active};
        },level)));
        console.log('Field clocks',fields);
        assert.ok(fields.every(f=>f.active&&f.t===f.elapsed&&f.t>3.5));
    }
    await host.evaluate(()=>{
        const c=__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller;
        c.authority.send({type:'test',round:c.state.round,clear:true});
    });
    await Promise.all(pages.map(p=>screen(p,level===25?'ended':'lobby')));
    await shot(guest,'phone-finish');
    if(level===25){
        for(const p of pages){
            const result=await p.evaluate(key=>[localStorage.getItem(key),JSON.parse(localStorage.getItem('voidrunner-arena-record-v1'))],SQUAD_RUN_KEY);
            assert.equal(result[0],null);
            assert.equal(result[1].last.cleared,25);
            assert.equal(result[1].last.squadSize,crew);
        }
    }
    assert.deepEqual(errors,[]);
    await writeFile(out+'/encounter.json',JSON.stringify({level,opening,actors,late},null,2));
    console.log('Squadron encounter and the staged wave boundary passed.');
}catch(e){
    for(const [i,p] of pages.entries()){
        console.error(i,await p.evaluate(()=>[document.querySelector('#multiplayer-panel')?.dataset.screen,document.querySelector('#multiplayer-panel')?.textContent?.trim().slice(-190),window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.matchTick]).catch(()=>null));
        await shot(p,'error-'+i).catch(()=>{});
    }
    throw e;
}finally{await close();}
