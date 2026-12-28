// Run against the local helper by default or against a separate wrangler dev
// origin with VR_BASE_URL and VR_ROOMS_ORIGIN (no public STUN traffic).
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {chromium,webkit,devices} from 'playwright';
import {createMultiplayerServer} from '../../tools/multiplayer/serve.mjs';

const remote=process.env.VR_ROOMS_ORIGIN;
// Opt in to a real room via the deployed service. The page itself and all
// game assets come from dist so this also works before publishing to Pages.
const pages=process.env.VR_TEST_PUBLISHED_ROOMS==='1';
const pagesUrl='https://mhoeppner89.github.io/voidrunner/';
const squad=process.env.VR_SQUAD==='1';
const reload=squad&&process.env.VR_SQUAD_RELOAD==='1'&&!pages&&!remote;
const out=squad?'output/rooms-squad':'output/rooms';
await mkdir(out,{recursive:true});
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=await chromium.launch({executablePath:existsSync(chrome)?chrome:undefined,
    args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio']});
const safari=await webkit.launch();
const errors=[];
let server;
try {
    let base=pages ? pagesUrl : process.env.VR_BASE_URL;
    if (!base) {
        server=await createMultiplayerServer();
        await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
        base='http://127.0.0.1:'+server.address().port+'/';
    }
    const url=new URL(reload?'game.html?multiplayer-test=1':'game.html',base).href;
    const action=(page,id)=>page.locator(`[data-match-action="${id}"]`);
    const pilotName=page=>page.locator('[data-match-field=name]');
    const back=page=>page.locator('#multiplayer-panel [data-ui-command=multiplayer-back]').click();
    const lobby=page=>page.locator('#multiplayer-panel[data-screen=lobby]').waitFor();
    async function pilot(engine,profile,lang,name) {
        const page=await engine.newPage({...profile,serviceWorkers:'block'});
        page.setDefaultTimeout(25000);
        page.on('pageerror',e=>{errors.push(e.message); console.error(name,e.message);});
        if (process.env.VR_DEBUG) {
            page.on('response', r=>{if(r.url().includes('/multiplayer') && r.request().method()==='POST') console.log(name,r.request().postDataJSON().action,r.status());});
            page.on('console',m=>{if(m.type()==='error')console.log(name,m.text().slice(0,200));});
            page.on('requestfailed',r=>console.log(name,r.url().slice(0,100),r.failure()?.errorText));
        }
        await page.addInitScript(lang=>{
            localStorage.setItem('voidrunner-lang',lang);
            localStorage.setItem('void-privateer-settings-v1',JSON.stringify({language:lang,music:0,effects:0,vibration:false}));
            const Audio=window.AudioContext??window.webkitAudioContext;
            if (Audio) Audio.prototype.resume=async function(){await this.suspend();};
            window.ice=[];
            window.RTCPeerConnection=class extends RTCPeerConnection {
                constructor(config) {
                    window.ice.push(config.iceServers);
                    super({...config,iceServers:[]});
                }
            };
        },lang);
        if (pages) await page.route(pagesUrl+'**',route=>{
            const url=new URL(route.request().url());
            const file=resolve('dist',decodeURIComponent(url.pathname.slice('/voidrunner/'.length)));
            if (!file.startsWith(resolve('dist')+sep) || !existsSync(file)) return route.abort();
            return route.fulfill({path:file});
        });
        else if (remote) await page.addInitScript(origin=>{
            const observer=new MutationObserver(()=>{
                if (!document.head) return;
                observer.disconnect();
                const meta=document.createElement('meta');
                meta.name='wws-rooms';
                meta.content=origin+'/multiplayer';
                document.head.prepend(meta);
            });
            observer.observe(document,{subtree:true,childList:true});
        },remote);
        await page.goto(url);
        await page.locator('[data-ui-command="multiplayer"]').click();
        await pilotName(page).fill(name);
        return page;
    }
    const host=await pilot(browser,{viewport:{width:1080,height:620}},'en','Helix <I>');
    const phone=await pilot(safari,devices['iPhone 13 landscape'],'de','Rin');
    const pixel=await pilot(browser,devices['Pixel 7 landscape'],'en','Paul');
    if(squad)await action(host,'squad').click();
    await action(host,squad?'squad-host':'host').click();
    const code=await host.locator('[data-match-room-code]').textContent();
    await action(phone,'join-nearby').waitFor();
    assert.equal(await pilotName(phone).inputValue(),'Rin');
    assert.match(await action(phone,'join-nearby').innerText(),/Helix <I>/);
    await phone.screenshot({path:out+'/nearby.jpg',scale:'css'});
    await action(phone,'join-nearby').click();
    await action(host,'approve').waitFor();
    await host.screenshot({path:out+'/request.jpg',scale:'css'});
    await back(phone);
    await action(host,'approve').waitFor({state:'detached'});
    await action(phone,'join-nearby').click();
    await action(host,'decline').click();
    await phone.locator('.match-message').filter({hasText:'abgelehnt'}).waitFor();
    for (const page of [phone,host]) assert.deepEqual(await page.evaluate(()=>window.ice),[]);
    await action(phone,'join-nearby').click();
    await action(host,'approve').click();
    await lobby(phone);
    await action(pixel,'join-nearby').filter({hasText:squad?'2 open':'6 open'}).waitFor();
    await action(pixel,'show-join').click();
    await pixel.locator('[data-match-field=invite]').fill(code);
    await action(pixel,'join-code').click();
    await action(host,'approve').click();
    await lobby(pixel);
    await phone.locator(squad?'.squad-line':'.match-table').filter({hasText:'Paul'}).waitFor();
    if(squad){
        for(const [p,name] of [[host,'host'],[phone,'webkit'],[pixel,'chromium']]){
            await p.locator('.squad-berth:not(.is-open)').nth(2).waitFor();
            await p.screenshot({path:out+'/'+name+'.png',scale:'css'});
        }
    }
    for (const page of [phone,pixel,host]) {
        const servers=await page.evaluate(()=>window.ice);
        assert.equal(servers.length,page===host?2:1);
        for (const ice of servers) assert.deepEqual(ice,pages||remote?[{urls:'stun:stun.l.google.com:19302'}]:[]);
    }
    if(reload){
        // Exercise the real discovery and four-digit room service. A reloaded
        // tab gets a fresh renderer, connection and transport ID, but keeps
        // its seat. Rejoin once in combat and once across the first clear.
        const pilots=[host,phone,pixel];
        await Promise.all(pilots.map(async(p,i)=>{
            const pick=id=>p.locator('#multiplayer-panel [data-run-action="'+id+'"]');
            await pick('hull').nth(i).click();
            for(let j=0;j<2;j++){
                const k=await p.locator('.squad-prep').getAttribute('data-key');
                await pick('reward').first().click();
                await pick('accept').click();
                await p.waitForFunction(old=>document.querySelector('.squad-prep')?.dataset.key!==old,k);
            }
            await action(p,'squad-ready').click();
        }));
        await action(host,'squad-start').click();
        const flying=p=>p.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer?.matchTick>190,null,{timeout:90000});
        await Promise.all(pilots.map(flying));
        const identity=p=>p.evaluate(()=>{
            const f=window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer;
            return [f.controller.localId,f.session.save.player.shipId,f.controller.localPilot().name];
        });
        const before=await identity(phone);
        await phone.reload();
        await phone.locator('[data-ui-command="multiplayer"]').click();
        await flying(phone);
        assert.deepEqual(await identity(phone),before);
        const [id,hull,name]=await identity(pixel);
        await pixel.reload();
        await host.waitForFunction(id=>window.__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer?.controller?.state?.players.some(p=>p.id===id&&p.away),id);
        await host.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.controller.authority.send({type:'test',round:1,clear:true}));
        await lobby(host);
        await pixel.locator('[data-ui-command="multiplayer"]').click();
        await lobby(pixel);
        await pixel.waitForFunction(()=>localStorage.getItem('wild-wild-space-squad-run-v1'));
        const restored=await pixel.evaluate(()=>{
            const cp=JSON.parse(localStorage.getItem('wild-wild-space-squad-run-v1'));
            const pilot=cp.roster.find(p=>p.index===cp.mine);
            return [pilot.save.player.shipId,pilot.name];
        });
        assert.deepEqual(restored,[hull,name]);
        console.log('Nearby reload in flight and room-code reload across first clear passed.');
    }
    await back(host);
    await phone.locator('#multiplayer-panel[data-screen=disconnected]').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Mac host, WebKit discovery, cancellation, decline, approval, Chromium code join, three-pilot roster and leave passed.');
} finally {
    await Promise.all([browser.close(),safari.close()]);
    server?.close();
}
