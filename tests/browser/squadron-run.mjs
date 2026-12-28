// Real, independent WebRTC seats on a static origin. Match controls go
// through the same buttons as a player. Knockouts, a rendezvous and the
// wave boundary are staged. Rescue still requires four real seconds.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {squadronBrowsers} from '../helpers/squadron-browsers.mjs';

const {out,url,browser,safari,pages,errors,action,choice,field,screen,shot,pilot,join,arm,inspect,close}=await squadronBrowsers();
try{
    const host=await pilot(browser,'Host',1366,800);
    await host.goto(url);
    await host.locator('[data-ui-command="multiplayer"]').click();
    await field(host,'name').fill('Nash');
    await action(host,'squad').click();
    await screen(host,'squad');
    await shot(host,'desktop-squadron');
    await action(host,'squad-host').click();
    await screen(host,'lobby');
    console.log('host ready');
    const guest=await pilot(safari??browser,'Guest',896,414);
    await join(host,guest,'Skye');
    if(process.env.VR_FOUR==='1'){
        await join(host,await pilot(browser,'Pixel',868,391),'River');
        await join(host,await pilot(browser,'Pilot 4',960,450),'Kai');
    }
    await shot(host,'desktop-choose');await shot(guest,'phone-choose');
    await Promise.all(pages.map(arm));
    await host.locator('[data-match-action="squad-start"]:enabled').waitFor();
    await shot(host,'desktop-ready');await shot(guest,'phone-ready');
    await action(host,'squad-start').click();
    console.log('launching');
    if(process.env.VR_TRACE)await host.evaluate(()=>{
        const timer=setInterval(()=>{
            const f=window.__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer,c=f?.controller,a=c?.authority;
            console.log('Authority state',JSON.stringify({tick:f?.matchTick,attached:!!f?.session,worker:!!a?.worker,simulation:a?.simReady,waiting:[...(a?.waiting??[])],started:a?.started,loading:!!c?.loadingFlight,screen:c?.screen,peers:c?.link?.peerIds}));
            if(f?.matchTick>=190)clearInterval(timer);
        },6000);
    });
    await Promise.all(pages.map(p=>p.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer?.matchTick>=190,null,{timeout:120000})));
    const opening=await Promise.all(pages.map(p=>p.evaluate(inspect)));
    console.log('in flight',JSON.stringify(opening));
    if(opening[0].packed)assert.ok(opening[0].worker,'packaged simulation must use its module worker');
    for(const pilot of opening){
        assert.equal(pilot.crew,pages.length);
        assert.ok(pilot.foes>0&&pilot.loadout.length>0);
        assert.ok(pilot.position.every(Number.isFinite));
    }
    assert.equal(new Set(opening.map(x=>x.id)).size,pages.length);
    await guest.bringToFront();
    await guest.keyboard.press('h');
    if(process.env.VR_TOUCH==='1'){
        // Real touch event to the first submitted cockpit frame containing
        // its predicted muzzle flash. Playwright dispatches the touch events.
        await guest.evaluate(()=>{
            const r=__VOID_PRIVATEER__.getRuntime(),f=r.arena.multiplayer;
            const fire=document.getElementById('touch-fire');
            const send=f.sendInput,render=r.syncRender,flash=r.renderer.spawnMuzzleFlash;
            const rows=window.squadTouches=[];
            let tap,inside;
            fire.addEventListener('pointerdown',e=>{
                tap={type:e.pointerType,start:performance.now(),energy:f.me?.energy,weapon:f.me?.weaponId,
                    tick:f.matchTick,cooldown:Math.max(0,f.nextCue-performance.now())};rows.push(tap);
            },{capture:true});
            fire.addEventListener('pointercancel',()=>{if(tap)tap.cancelled=true;});
            f.sendInput=function(a,...rest){
                inside=tap&&a.fire&&tap.sent==null;
                if(inside)tap.sent=performance.now()-tap.start;
                try{return send.call(f,a,...rest);}
                finally{inside=false;}
            };
            r.renderer.spawnMuzzleFlash=function(...args){
                if(inside)tap.flash=performance.now()-tap.start;
                return flash.apply(this,args);
            };
            r.syncRender=function(...args){
                const result=render.apply(this,args);
                if(tap?.flash!=null&&tap.draw==null)tap.draw=performance.now()-tap.start;
                return result;
            };
        });
        for(let i=1;i<=4;i++){
            await guest.waitForFunction(()=>{
                const f=__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
                return f.countdown===0&&!f.firing&&performance.now()>f.nextCue+100&&f.me.energy>10;
            });
            await guest.locator('#touch-fire').tap();
            await guest.waitForFunction(i=>window.squadTouches[i-1]?.draw!=null,i,{timeout:3500}).catch(async error=>{
                const state=await guest.evaluate(()=>{
                    const r=__VOID_PRIVATEER__.getRuntime(),f=r.arena.multiplayer;
                    return {touches:window.squadTouches,guns:f.guns.map(g=>[g.weaponId,g.index]),fire:f.firing,focus:document.hasFocus(),live:f.controller.live,modal:r.ui.isModalOpen};
                });
                console.log('Missing fire cue',JSON.stringify(state));
                throw error;
            });
        }
        const touches=await guest.evaluate(()=>window.squadTouches);
        await writeFile(out+'/touch.json',JSON.stringify(touches,null,2));
        console.log('Touch to muzzle draw, ms',touches.map(e=>e.draw?.toFixed(1)));
        assert.ok(touches.every(e=>e.type==='touch'&&Number.isFinite(e.flash)));
        assert.ok(touches.every(e=>e.draw>=e.flash&&e.flash>=e.sent));
    }
    await guest.keyboard.down('Space');
    await guest.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me?.targetId);
    await guest.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.matchTick>255);
    await guest.keyboard.up('Space');
    await shot(guest,'phone-flight');await shot(host,'desktop-flight');
    const stage=data=>host.evaluate(msg=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.authority.send({type:'test',round:1,...msg}),data);
    await stage({down:opening[1].id});
    await guest.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me?.poweredDown);
    await guest.waitForFunction(()=>document.querySelector('#screen-target-distance')?.textContent.includes('km'));
    await shot(guest,'phone-mayday');
    await guest.evaluate(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.presence(true));
    await host.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.players.some(p=>p.away));
    await guest.evaluate(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.presence(false));
    await guest.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.waitingFrame==null);
    await host.waitForFunction(()=>!__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.players.some(p=>p.away));
    console.log('seat wake passed');
    await stage({alongside:opening[1].id});
    await guest.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me?.rescue>.4);
    await shot(guest,'phone-link');await shot(host,'desktop-link');
    await guest.waitForFunction(()=>!window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me?.poweredDown);
    await host.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me?.revives===1);
    console.log('rescue held and credited');
    if(process.env.VR_RECONNECT==='1'){
        const before=await guest.evaluate(inspect);
        if(process.env.VR_RELOAD==='1'){
            await guest.reload();
            await guest.locator('[data-ui-command="multiplayer"]').click();
        }else await guest.evaluate(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.link.disconnect('host','Lost Wi-Fi'));
        await screen(guest,'reconnect');
        await host.waitForFunction(id=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.players.some(p=>p.id===id&&p.away),before.id);
        await host.locator('[data-ui-command="pause"]').click();
        await screen(host,'score');
        await shot(host,'desktop-rescue-score');
        await shot(guest,'phone-rejoin');
        await host.locator('details[data-match-details="internet"] summary').click();
        await action(host,'make-internet').click();
        const link=await host.locator('[data-match-copy="invite"]').inputValue();
        await field(guest,'invite').fill(link);
        await action(guest,'join-code').click();
        await field(host,'reply').fill(await guest.locator('[data-match-copy="reply"]').inputValue());
        await action(host,'accept-reply').click();
        await host.waitForFunction(id=>{
            const c=__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller;
            return c.seats.get(id)?.peer&&c.seats.get(id).peer!==id&&!c.state.players.find(p=>p.id===id).away;
        },before.id);
        await host.locator('#multiplayer-panel [data-ui-command="multiplayer-back"]').click();
        await guest.waitForFunction(({id,tick})=>{
            const f=__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer;
            return f?.controller.live&&f.controller.screen==='flight'&&f.controller.localId===id
                &&!f.controller.localPilot().away&&f.matchTick>tick+12&&f.controller.waitingFrame==null;
        },before);
        const after=await guest.evaluate(inspect);
        assert.equal(after.id,before.id);
        assert.equal(after.hull,before.hull);
        assert.deepEqual(after.loadout,before.loadout);
        await guest.keyboard.press('h');
        await guest.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.me?.targetId);
        console.log('Restored the live seat and its equipment on a fresh WebRTC connection.');
    }
    if(process.env.VR_BOUNDARY==='1'){
        // A pilot losing the signal before the first checkpoint cannot
        // supply a stored roster. Their live seat must survive the clear.
        const id=(await guest.evaluate(inspect)).id;
        await guest.evaluate(()=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.link.disconnect('host','Lost Wi-Fi'));
        await screen(guest,'reconnect');
        await host.waitForFunction(id=>__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.state.players.some(p=>p.id===id&&p.away),id);
        await stage({clear:true});
        await screen(host,'lobby');
        const details=host.locator('details.squad-invite');
        if(!await details.evaluate(d=>d.open))await details.locator('summary').first().click();
        const internet=host.locator('details[data-match-details="internet"]');
        if(!await internet.evaluate(d=>d.open))await internet.locator('summary').click();
        await action(host,'make-internet').click();
        await field(guest,'invite').fill(await host.locator('[data-match-copy="invite"]').inputValue());
        await action(guest,'join-code').click();
        await field(host,'reply').fill(await guest.locator('[data-match-copy="reply"]').inputValue());
        await action(host,'accept-reply').click();
        await guest.waitForFunction(()=>localStorage.getItem('wild-wild-space-squad-run-v1'));
        if(await details.count()&&await details.evaluate(d=>d.open))await host.locator('[data-squad-close]').click();
        console.log('Rejoined across a wave boundary without a prior checkpoint.');
    }else await stage({clear:true});
    await Promise.all(pages.map(p=>screen(p,'lobby')));
    await shot(host,'desktop-rewards');await shot(guest,'phone-rewards');
    const slots=await Promise.all(pages.map(p=>p.evaluate(()=>{
        const data=JSON.parse(localStorage.getItem('wild-wild-space-squad-run-v1'));
        return {wave:data.wave,mine:data.mine,ship:data.roster.find(a=>a.index===data.mine).save.player.shipId,
            solo:localStorage.getItem('voidrunner-arena-run-v1'),career:localStorage.getItem('void-privateer-save-v1')};
    })));
    for(const [i,s] of slots.entries()){
        assert.equal(s.wave,1);assert.equal(s.mine,i);assert.equal(s.ship,opening[i].hull);assert.equal(s.solo,null);assert.equal(s.career,null);
    }
    assert.equal(new Set(slots.map(s=>s.mine)).size,pages.length);
    let resumed;
    if(process.env.VR_RESUME==='1'){
        // End the entire connection. The former guest now hosts from their
        // own copy and the original host claims the original ship as a guest.
        await Promise.all(pages.map(page=>page.goto('about:blank')));
        await guest.goto(url);
        await guest.locator('[data-ui-command="multiplayer"]').click();
        await field(guest,'name').fill('Skye');
        await action(guest,'squad').click();
        await action(guest,'squad-resume').waitFor();
        await shot(guest,'phone-resume');
        await action(guest,'squad-resume').click();
        await screen(guest,'lobby');
        await join(guest,host,'Nash');
        for(const p of [host,guest]){
            await choice(p,'skip').click();
            await action(p,'squad-ready').click();
            await p.locator('.squad-berth.is-self.is-ready').waitFor();
        }
        await action(guest,'squad-start').click();
        await Promise.all([host,guest].map(p=>p.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer?.matchTick>=190,null,{timeout:120000})));
        resumed=await Promise.all([host,guest].map(p=>p.evaluate(inspect)));
        for(const [index,row] of resumed.entries()){
            assert.equal(row.hull,opening[index].hull);
            assert.deepEqual(row.loadout,opening[index].loadout);
            assert.equal(row.crew,pages.length);
        }
        assert.equal(resumed[1].id,'host');
        if(resumed[1].packed)assert.ok(resumed[1].worker);
        await shot(guest,'phone-resumed-flight');
        await guest.evaluate(ids=>{
            const c=__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller;
            for(const down of ids)c.authority.send({type:'test',round:c.state.round,down});
        },resumed.map(p=>p.id));
        await Promise.all([host,guest].map(p=>screen(p,'ended')));
        await shot(guest,'phone-result');await shot(host,'desktop-result');
        for(const p of [host,guest]){
            const record=await p.evaluate(()=>[localStorage.getItem('wild-wild-space-squad-run-v1'),JSON.parse(localStorage.getItem('voidrunner-arena-record-v1'))]);
            assert.equal(record[0],null);
            assert.equal(record[1].last.squadSize,pages.length);
            assert.equal(record[1].last.cleared,1);
        }
        await action(guest,'rematch').click();
        await Promise.all([host,guest].map(p=>choice(p,'hull').first().waitFor()));
        console.log('Resume as guest, second wave, wipe, records and rematch passed');
    }
    assert.deepEqual(errors,[]);
    await writeFile(out+'/result.json',JSON.stringify({opening,slots,resumed},null,2));
    console.log('Squadron Run seats, WebRTC, flight, handoff and checkpoint passed');
}catch(e){
    for(const [i,p] of pages.entries()){
        console.error(i,await p.evaluate(()=>[document.querySelector('#multiplayer-panel')?.dataset.screen,document.querySelector('#multiplayer-panel')?.textContent?.trim().slice(-300),window.__VOID_PRIVATEER__?.getRuntime()?.arena?.multiplayer?.matchTick]).catch(()=>null));
        await shot(p,'error-'+i).catch(()=>{});
    }
    throw e;
}finally{await close();}
