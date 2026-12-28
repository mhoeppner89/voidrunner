import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {mkdir} from 'node:fs/promises';


// Independent rooms on the local server with real, private RTC connections.
export async function squadronBrowsers(){
    const base=(process.env.VR_BASE_URL??'http://127.0.0.1:4298/').replace(/\/?$/,'/');
    const url=new URL('game.html?multiplayer-test=1',base).href;
    const out=process.env.VR_OUTPUT_DIR??'output/squad-d/browser';
    await mkdir(out,{recursive:true});
    const angle=process.env.VR_ANGLE??(process.platform==='darwin'?'metal':'swiftshader');
    const browser=await chromium.launch({
        channel:process.env.VR_CHROME??(process.platform==='darwin'?'chrome':undefined),
        args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle='+angle,
            '--disable-background-timer-throttling','--disable-renderer-backgrounding'],
    });
    const safari=process.env.VR_WEBKIT==='1'?await webkit.launch():null;
    const pages=[],errors=[];
    const action=(p,key)=>p.locator('[data-match-action="'+key+'"]');
    const choice=(p,key)=>p.locator('#multiplayer-panel [data-run-action="'+key+'"]');
    const field=(p,key)=>p.locator('[data-match-field="'+key+'"]');
    const screen=(p,key)=>p.locator('#multiplayer-panel[data-screen="'+key+'"]:not(.is-hidden)').waitFor();
    const shot=(p,key)=>p.screenshot({path:out+'/'+key+'.png',timeout:12000});
    async function pilot(engine,name,width,height){
        const touch=pages.length>0;
        const p=await engine.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
        pages.push(p);
        p.setDefaultTimeout(25000);
        p.on('pageerror',e=>{errors.push(name+' '+e.stack);console.error(name,e.stack);});
        p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource')){
            const msg=name+' '+m.text().slice(0,600);
            console.error(msg);errors.push(msg);
        }});
        p.on('crash',()=>errors.push(name+' crashed'));
        p.on('response',r=>{if(r.status()>=400)console.error(name,'HTTP',r.status(),r.url());});
        if(process.env.VR_TRACE){
            p.on('worker',w=>console.log(name,'worker',w.url()));
            p.on('console',m=>{if(m.text().startsWith('Authority'))console.log(name,m.text());});
        }
        // Keep room discovery and STUN off the public network in this local test.
        await p.route('**/game.html*',async route=>{
            const response=await route.fetch();
            await route.fulfill({response,body:(await response.text()).replace(/<meta name="wws-rooms"[^>]*>/,'')});
            await response.dispose();
        });
        await p.route('https://*.workers.dev/**',route=>route.abort());
        await p.addInitScript(de=>{
            if(!/^https?:$/.test(location.protocol))return;
            localStorage.setItem('void-privateer-settings-v1',JSON.stringify({language:de?'de':'en',music:0,effects:0,voices:0,powerMode:'auto'}));
            const audio=window.AudioContext??window.webkitAudioContext;
            if(audio)audio.prototype.resume=async function(){await this.suspend();};
            window.Worker=class extends Worker {
                constructor(url,options){
                    super(url,options);
                    if(options?.name!=='Squadron Run')return;
                    this.addEventListener('error',e=>console.error('Squad worker',e.message,e.filename,e.lineno));
                    this.addEventListener('message',e=>{
                        if(e.data.type!=='squad-world')console.log('Authority message',e.data.type,e.data.detail??'');
                    });
                }
            };
            window.RTCPeerConnection=class extends RTCPeerConnection {
                constructor(options){super({...options,iceServers:[]});}
            };
        },touch);
        return p;
    }
    async function join(host,p,name){
        const details=host.locator('details.squad-invite');
        if(!await details.evaluate(d=>d.open))await details.locator('summary').first().click();
        const internet=host.locator('details[data-match-details="internet"]');
        if(!await internet.evaluate(d=>d.open))await internet.locator('summary').click();
        await action(host,'make-internet').click();
        const link=await host.locator('[data-match-copy="invite"]').inputValue();
        assert.ok(link.includes('#invite=VR1.'));
        await p.goto(link);await screen(p,'join');
        await field(p,'name').fill(name);
        await action(p,'join-code').click();
        await field(host,'reply').fill(await p.locator('[data-match-copy="reply"]').inputValue());
        await action(host,'accept-reply').click();
        await screen(p,'lobby');
        await host.locator('.squad-berth b[title="'+name+'"]').waitFor({state:'attached'});
        if(await details.count()&&await details.evaluate(d=>d.open))await host.locator('[data-squad-close]').click();
        console.log(name,'joined');
    }
    async function arm(p,index){
        const hull=choice(p,'hull').nth(index%3);
        await hull.click();
        for(let n=0;n<2;n++){
            const card=choice(p,'reward').first();
            const key=await p.locator('.squad-prep').getAttribute('data-key');
            await card.click();
            await choice(p,'accept').click();
            await p.waitForFunction(old=>document.querySelector('.squad-prep')?.dataset.key!==old,key);
        }
        await choice(p,'fitting').click();
        await choice(p,'mount').first().waitFor();
        if(index===1)await shot(p,'phone-fitting');
        await choice(p,'fitting').click();
        await choice(p,'mount').first().waitFor({state:'hidden'});
        await action(p,'squad-ready').click();
        await p.locator('.squad-berth.is-self.is-ready').waitFor();
        console.log('pilot',index+1,'ready');
    }
    const inspect=()=>{const r=window.__VOID_PRIVATEER__.getRuntime(),f=r?.arena?.multiplayer;return {
        tick:f?.matchTick,screen:f?.controller.screen,hull:r?.save.player.shipId,id:f?.me?.id,
        loadout:f?.guns?.map(g=>g.weaponId),foes:r?.ships.filter(s=>s.hostile).length,
        enemies:r?.ships.filter(s=>s.hostile).map(s=>s.id),
        crew:f?.controller.state.players.length,down:f?.me?.poweredDown,
        worker:!!f?.controller.authority?.worker,packed:document.documentElement.hasAttribute('data-packed-models'),
        shots:r?.projectiles.length,energy:r?.save.player.energy,
        position:r?.save.player.position?.slice(),target:r?.save.player.currentTargetId
    };};

    async function close(){
        await Promise.allSettled(pages.map(page=>page.context().close()));
        await Promise.all([browser.close(),safari?.close()]);
    }
    return {out,url,browser,safari,pages,errors,action,choice,field,screen,shot,pilot,join,arm,inspect,close};
}
