// Serve the checkout, or copy tools/playtest/hestia into the packed runtime.
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const profile=process.env.VR_PROFILES;
const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser=profile==='iphone'?await webkit.launch():await chromium.launch({
    ...(existsSync(chrome)?{executablePath:chrome}:{}),
    args:['--disable-gpu-sandbox','--mute-audio','--use-gl=angle','--use-angle='+(process.env.VR_ANGLE??'swiftshader')],
});
try{
    const device=profile==='desktop'?{viewport:{width:1440,height:900}}:
        devices[profile==='iphone'?'iPhone 13 landscape':'Pixel 7 landscape'];
    const page=await browser.newPage({...device,serviceWorkers:'block'});
    const errors=[];
    const paintings=new Set();
    page.on('request',req=>{
        if(req.url().includes('/assets/cockpits/'))paintings.add(req.url());
    });
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,320));});
    page.setDefaultTimeout(60000);
    await page.addInitScript(()=>{
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,vibration:false}));
        const A=window.AudioContext??window.webkitAudioContext;
        if(A)A.prototype.resume=async function(){await this.suspend();};
        // A missing worker also produces a valid image via the synchronous
        // fallback. Check that the actual packaged worker returned both meshes.
        window.gloveResults=0;
        window.Worker=class extends Worker{
            constructor(url,options){
                super(url,options);
                if(options?.name==='Hestia gloves')
                    this.addEventListener('message',e=>{window.gloveResults=e.data.length;});
            }
        };
    });
    const base=process.env.VR_BASE_URL??'http://127.0.0.1:4276';
    await page.goto(new URL('tools/playtest/hestia/index.html',base.replace(/\/?$/,'/')).href);
    const ready=async()=>{
        await page.locator('output[hidden]').waitFor({state:'attached'});
        console.log(profile,'loaded',await page.locator('#fly').textContent());
        return page.frames().find(f=>f.url().includes('game.html'));
    };
    let frame=await ready();
    async function select(id){
        console.log(profile,'checking',id);
        await page.locator('[data-id="'+id+'"]').click();
        await frame.waitForFunction(id=>{
            const r=window.__VOID_PRIVATEER__.getRuntime(),deck=r.renderer.interior,art=r.ui.cockpitArtwork;
            return deck.id===id && !art.dirty && (id==='paint'?!art.interior:art.root.dataset.interior===id&&deck.mask&&deck.bow);
        },id);
        const state=await frame.evaluate(()=>{
            const r=window.__VOID_PRIVATEER__.getRuntime(),deck=r.renderer.interior,art=r.ui.cockpitArtwork;
            const screens=['own','radar','target'].map(name=>document.querySelector('.cockpit-screen-'+name).getBoundingClientRect());
            return {
                layers:[...deck.shells.values()].filter(s=>s.parent===deck.scene).length,
                painted:getComputedStyle(art.frame).display!=='none',
                clear:art.pointVisible(innerWidth/2,innerHeight/2),
                bow:deck.bow.geometry.index.count>0,
                monitors:screens.every((s,i)=>s.width>60&&s.height>35&&s.left>=0&&s.right<=innerWidth&&(!i||s.left>=screens[i-1].right)),
            };
        });
        assert.deepEqual(state,{layers:id==='paint'?0:1,painted:id==='paint',clear:true,bow:true,monitors:true},id);
        const hardware=await frame.evaluate(()=>{
            const art=window.__VOID_PRIVATEER__.getRuntime().ui.cockpitArtwork;
            const face=art.switch.firstElementChild, lamp=art.lamp;
            const xpdr=face.getBoundingClientRect(), lock=lamp.getBoundingClientRect();
            const drive=document.querySelector('#hyperdrive-card').getBoundingClientRect();
            const sight=document.querySelector('.reticle').getBoundingClientRect();
            const hit=art.switch.getBoundingClientRect();
            const seat=art.layout.top+art.layout.height*art.definition.housingTop/art.definition.height;
            return {
                angled:[face,lamp].map(el=>getComputedStyle(el).transform!=='none'),
                separate:xpdr.bottom<seat && lock.bottom<seat && hit.right<drive.left && lock.left>drive.right &&
                    sight.bottom<drive.top,
                reachable:hit.width>=44 && hit.height>=44 && hit.left<=xpdr.left && hit.right>=xpdr.right &&
                    hit.top<=xpdr.top && hit.bottom>=xpdr.bottom,
            };
        });
        assert.deepEqual(hardware.angled,[id==='opus',id==='opus']);
        if(id==='opus')assert.ok(hardware.separate&&hardware.reachable,JSON.stringify(hardware));
    }
    // During the Azure turn the controls move, but the complete transform
    // of every fixed part, from the monitor bank to the bow, must be stable.
    await select('opus');
    assert.equal(await frame.evaluate(()=>window.gloveResults),2);
    const stability=await frame.evaluate(async()=>{
        const deck=window.__VOID_PRIVATEER__.getRuntime().renderer.interior;
        const projection=()=>[deck.bow,...deck.current.children].flatMap(part=>
            deck.eye.projectionMatrix.clone().multiply(deck.eye.matrixWorldInverse).multiply(part.matrixWorld).toArray());
        const initial=projection(),yaw=deck.rigs.stick.rotation.z;
        let moved=false;
        for(let i=0;i<32;i++){
            await new Promise(resolve=>requestAnimationFrame(resolve));
            if(projection().some((x,j)=>x!==initial[j]))return 'drift';
            if(Math.abs(deck.rigs.stick.rotation.z-yaw)>.001)moved=true;
        }
        return moved?'stable':'no steering';
    });
    assert.equal(stability,'stable');
    // A transmission occupies the roof strip, leaving the forward view open.
    await frame.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().ui.showPilotLine('Tower','Cleared for approach.','friendly',4000));
    await frame.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().renderer.interior.systems.radio);
    assert.ok(await frame.evaluate(()=>{
        const msg=document.querySelector('#comms-bar').getBoundingClientRect();
        return msg.top>=0&&msg.top<=3&&msg.bottom<=Math.max(62,innerHeight*.12)&&msg.left>=0&&msg.right<=innerWidth;
    }));
    await frame.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().ui.showPilotLine('Tower','Hold your position. '.repeat(40),'friendly',60000));
    await frame.waitForFunction(()=>Number(document.querySelector('#comms-bar').dataset.page?.split('/')[1])>1);
    assert.ok(await frame.evaluate(()=>{
        const msg=document.querySelector('#comms-bar'),box=msg.getBoundingClientRect(),text=msg.querySelector('.talker-text');
        return box.top<=3&&box.bottom<=Math.max(62,innerHeight*.12)&&text.scrollHeight<=text.clientHeight+1;
    }),'a long message pages inside the same overhead strip');
    await frame.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().ui.clearPilotLine());
    await frame.waitForFunction(()=>!window.__VOID_PRIVATEER__.getRuntime().renderer.interior.systems.radio);
    await page.locator('#freeze').click();
    const clock=()=>frame.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().save.world.time);
    const held=await clock();
    // The preview drives actual hull points while holding the same pose.
    for(const stage of [1,2,3,4,0]){
        await page.locator('#damage').click();
        await frame.waitForFunction(stage=>{
            const r=window.__VOID_PRIVATEER__.getRuntime(),art=r.ui.cockpitArtwork;
            const damage=art.damage;
            return r.renderer.interior.systems.damage===stage&&damage.stage===stage
                &&damage.sites.length===[0,1,3,5,8][stage]&&damage.glass.hidden===(stage===0);
        },stage);
        // One nozzle per open leak, plus the puffs it has shed so far.
        await frame.waitForFunction(leaks=>{
            const {smoke}=window.__VOID_PRIVATEER__.getRuntime().renderer.interior.current.userData.damageModel;
            return leaks?smoke.mesh.visible&&smoke.mesh.geometry.instanceCount-smoke.count===leaks&&smoke.count>=3*leaks
                :!smoke.mesh.visible&&!smoke.count;
        },[0,0,1,2,4][stage]);
        assert.equal(await frame.locator('.cable-ember').count(),[0,0,1,2,4][stage]);
        if(stage===3){
            await frame.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().save.settings.reducedDamageEffects=true);
            await frame.waitForFunction(()=>!window.__VOID_PRIVATEER__.getRuntime().renderer.interior.current.userData.damageModel.smoke.mesh.visible);
            await frame.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().save.settings.reducedDamageEffects=false);
            await frame.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().renderer.interior.current.userData.damageModel.smoke.mesh.visible);
        }
        assert.ok(await frame.evaluate(()=>{
            const a=window.__VOID_PRIVATEER__.getRuntime().ui.cockpitArtwork;
            return a.damage.metal.hidden&&a.damage.sites.every(site=>site.basis?.every(Number.isFinite))&&a.damage.sites.every(site=>site.paths.every(({points})=>{
                for(let i=0;i<points.length;i+=2)
                    if(points[i+1]>92&&(points[i]<78||points[i]>293))return false;
                return true;
            }));
        }),'canopy fractures clear both moving controls');
    }
    for(const id of ['astra','opus'])await select(id);
    assert.deepEqual([...paintings],[],'3D flight does not download the unused cockpit pictures');
    await select('paint');
    const paintedReady=()=>{
        const a=window.__VOID_PRIVATEER__.getRuntime().ui.cockpitArtwork;
        return !a.interior&&a.frame.naturalWidth>0&&a.alpha&&a.handAlpha&&a.baseAlpha&&a.lightReady&&!a.loadError;
    };
    await frame.waitForFunction(paintedReady);
    assert.equal(paintings.size,3,'switching to the painted seat loads the frame, hand and stick base');
    for(const id of ['carbon','astra'])await select(id);
    assert.equal(await clock(),held);
    await page.locator('#fly').click();
    frame=await ready();
    await select('opus');
    await frame.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().deploymentRemaining<=0);
    await frame.locator('.painted-xpdr').click({delay:360});
    await frame.waitForFunction(()=>document.querySelector('.painted-xpdr').getAttribute('aria-pressed')==='false');
    await frame.waitForFunction(()=>!window.__VOID_PRIVATEER__.getRuntime().renderer.interior.systems.xpdr);
    if(profile==='desktop'){
        await page.keyboard.down('Space');
        await frame.waitForFunction(()=>{
            const d=window.__VOID_PRIVATEER__.getRuntime().renderer.interior;
            return d.systems.firing && d.rigs.stick.getObjectByName('Left glove').morphTargetInfluences[0]>.7;
        });
        await page.keyboard.up('Space');
        await frame.waitForFunction(()=>!window.__VOID_PRIVATEER__.getRuntime().renderer.interior.systems.firing);
        await page.keyboard.down('d');
        await frame.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().renderer.interior.rigs.stick.rotation.z<-.1);
        await page.keyboard.up('d');
        const before=await frame.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().renderer.interior.rigs.lever.rotation.x);
        const key=before<0?'f':'r';
        await page.keyboard.down(key);
        await frame.waitForFunction(before=>Math.abs(window.__VOID_PRIVATEER__.getRuntime().renderer.interior.rigs.lever.rotation.x-before)>.05,before);
        await page.keyboard.up(key);
    }else{
        const stick=await frame.locator('[data-touch-stick]').boundingBox();
        const x=stick.x+stick.width*.5,y=stick.y+stick.height*.5;
        await page.mouse.move(x,y);
        await page.mouse.down();
        await page.mouse.move(x+45,y-12,{steps:5});
        await frame.waitForFunction(()=>Math.abs(window.__VOID_PRIVATEER__.getRuntime().renderer.interior.rigs.stick.rotation.z)>.05);
        await page.mouse.up();
    }
    if(profile==='desktop'){
        // A new document has a fresh module map. Simulate an uncached 3D
        // module during an offline resume, with the original art available.
        let missed=false;
        await page.route(/\/hestiaFlight(?:-[\w-]+)?\.js$/,route=>{
            missed=true;
            return route.abort('internetdisconnected');
        });
        await page.goto(new URL('game.html?startup-probe=1',base.replace(/\/?$/,'/')).href);
        await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.startArena);
        await page.evaluate(async()=>{await window.__VOID_PRIVATEER__.startArena('open','free-flight','novice');});
        assert.ok(missed,'interior module was blocked');
        await page.waitForFunction(paintedReady);
    }
    assert.deepEqual(errors,[]);
    console.log(profile,'Hestia interiors, HUD, original fallback and live flight controls passed');
}finally{await browser.close();}
