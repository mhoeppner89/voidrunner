// Run against the checkout or a packed runtime with tools/playtest/hestia copied in.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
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
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    page.on('console',m=>{
        if(m.type()==='error')console.error(m.text().slice(0,320));
        if(/Shader Error|Hull paint masks failed/.test(m.text()))errors.push(m.text().slice(0,320));
    });
    page.setDefaultTimeout(60000);
    await page.addInitScript(()=>{
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0,voices:0,vibration:false}));
        const A=window.AudioContext??window.webkitAudioContext;
        if(A)A.prototype.resume=async function(){await this.suspend();};
    });
    const base=process.env.VR_BASE_URL??'http://127.0.0.1:4276';
    const url=new URL('tools/playtest/hestia/index.html?hull=iris',base.replace(/\/?$/,'/'));
    await page.goto(url.href);
    const ready=async()=>{
        await page.locator('output[hidden]').waitFor({state:'attached'});
        return page.frames().find(f=>f.url().includes('game.html'));
    };
    let frame=await ready();
    async function seated(id){
        await frame.waitForFunction(id=>{
            const r=window.__VOID_PRIVATEER__.getRuntime(),deck=r.renderer.interior,art=r.ui.cockpitArtwork;
            return r.save.player.shipId===id&&art.interior?.hull===id&&art.root.dataset.interior==='opus'
                &&!!deck.mask&&art.damage.alpha===deck.mask&&!art.dirty;
        },id);
    }
    await seated('iris');
    await page.locator('#freeze').click();
    const finish=()=>frame.evaluate(()=>{
        const deck=window.__VOID_PRIVATEER__.getRuntime().renderer.interior;
        const attr=deck.current.getObjectByName('hestia-paint').geometry.attributes.color;
        return {sum:attr.array.reduce((n,value)=>n+value,0),version:attr.version};
    });
    const factory=await finish();
    await page.locator('#livery').click();
    await page.locator('[data-palette="Ember"]').click();
    await page.locator('[data-pattern="asymmetric"]').click();
    await frame.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().renderer.interior.paintState.pattern==='asymmetric');
    assert.notEqual((await finish()).sum,factory.sum);
    await page.locator('[data-palette="Factory"]').click();
    await frame.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().renderer.interior.paintState.paint==='original');
    assert.equal((await finish()).sum,factory.sum);
    await page.locator('[data-palette="Glacier"]').click();
    await page.locator('#livery').click();
    assert.equal(new URL(page.url()).searchParams.get('pattern'),'asymmetric');
    // The cockpit remains loaded during the whole circuit. Include a
    // mid-damage switch and exercise the shared Mercury/Iris paint fallback.
    const expected=await page.evaluate(async()=>{
        const {SHIPS}=await import('../../../src/game/data.js');
        return Object.keys(SHIPS).filter(id=>!SHIPS[id].npcOnly);
    });
    const ids=await page.locator('#fleet button').evaluateAll(nodes=>nodes.map(b=>b.dataset.hull));
    assert.deepEqual([...ids].sort(),expected.sort());
    const signatures=new Set();
    for(const id of ids){
        await page.locator('#ship').click();
        await page.locator('[data-hull="'+id+'"]').click();
        await seated(id);
        await frame.waitForFunction(()=>{
            const d=window.__VOID_PRIVATEER__.getRuntime().renderer.interior;
            return d.paintState.shell===d.current&&d.paintState.pattern==='asymmetric'&&d.paintState.a==='#d6e3e7'&&
                (!d.bow||d.bow.material.userData.customPaint&&d.bow.customPaintState.uniforms.some(
                    u=>u.cpSurface.value.image.width>1&&u.cpAtlas.value.image.width>1));
        });
        const state=await frame.evaluate(()=>{
            const r=window.__VOID_PRIVATEER__.getRuntime(),deck=r.renderer.interior,art=r.ui.cockpitArtwork;
            const rect=el=>el.getBoundingClientRect();
            const face=rect(art.switch.firstElementChild),hit=rect(art.switch),lock=rect(art.lamp);
            const drive=rect(document.querySelector('#hyperdrive-card'));
            const glass=['own','radar','target'].map(key=>rect(document.querySelector('.cockpit-screen-'+key)));
            let clear=true,silhouette=0;
            for(let y=0;y<105;y++)for(let x=0;x<371;x++){
                const blocked=deck.mask[y*371+x]>40;
                if(Math.abs(x-185)<15&&Math.abs(y-85)<15&&blocked)clear=false;
                silhouette=Math.imul(silhouette,31)+Number(blocked)|0;
            }
            return {
                layers:deck.shells.size,
                clear,silhouette,bow:!!deck.bow,
                painted:getComputedStyle(art.frame).display!=='none'||getComputedStyle(art.forwardHull).display!=='none'&&!art.forwardHull.hidden,
                reachable:hit.width>=44&&hit.height>=44&&hit.left<=face.left&&hit.right>=face.right&&
                    hit.top<=face.top&&hit.bottom>=face.bottom&&hit.right<drive.left&&lock.left>drive.right,
                glass:glass.every((s,i)=>s.width>60&&s.height>35&&s.bottom<=innerHeight+1&&(!i||s.left>=glass[i-1].right)),
                guns:r.save.player.outfitting.loadouts[r.save.player.shipId].guns.some(Boolean),
            };
        });
        const {silhouette,...checks}=state;
        assert.deepEqual(checks,{layers:1,clear:true,bow:id==='demon'||id==='wayfarer',painted:false,reachable:true,glass:true,guns:true},id);
        signatures.add(silhouette);
        if(id===ids[0])for(let n=0;n<4;n++)await page.locator('#damage').click();
        await frame.waitForFunction(()=>{
            const a=window.__VOID_PRIVATEER__.getRuntime().ui.cockpitArtwork;
            return a.damage.stage===4&&a.damage.sites.length===8;
        });
        assert.ok(await frame.evaluate(()=>{
            const a=window.__VOID_PRIVATEER__.getRuntime().ui.cockpitArtwork;
            const smoke=a.damage.model.smoke;
            return document.querySelectorAll('.cable-ember').length===4&&smoke.count>12&&smoke.mesh.visible&&a.damage.sites.every(site=>
                site.basis?.every(Number.isFinite)&&site.paths.every(p=>p.points.every(Number.isFinite)));
        }),id+' damage projects onto its own glass');
        if(['iris','demon','atlas','blade'].includes(id)){
            await page.locator('[data-id="paint"]').click();
            await frame.waitForFunction(()=>{
                const a=window.__VOID_PRIVATEER__.getRuntime().ui.cockpitArtwork;
                return !a.interior&&!a.dirty&&a.frame.naturalWidth&&getComputedStyle(a.frame).display!=='none'
                    &&!document.querySelector('.cockpit-screen-own').style.transform;
            });
            await page.locator('[data-id="opus"]').click();
            await seated(id);
        }
    }
    assert.equal(signatures.size,ids.length);
    assert.deepEqual(errors,[]);
    const id={desktop:'demon',android:'atlas',iphone:'blade'}[profile];
    console.log(profile,ids.length,'separate silhouettes, glass, damage, fallback and HUD passed. Flying',id);
    await page.locator('#ship').click();
    await page.locator('[data-hull="'+id+'"]').click();
    await seated(id);
    await page.locator('#fly').click();
    frame=await ready();
    await seated(id);
    await frame.waitForFunction(()=>{
        const r=window.__VOID_PRIVATEER__.getRuntime();
        return r.deploymentRemaining<=0&&r.arena.scenario==='1v1'&&r.ships.length&&r.renderer.interior.systems.damage===0
            &&r.renderer.interior.paintState.a==='#d6e3e7';
    });
    await frame.locator('.painted-xpdr').click({delay:360});
    await frame.waitForFunction(()=>!window.__VOID_PRIVATEER__.getRuntime().renderer.interior.systems.xpdr);
    if(profile==='desktop')await page.keyboard.down('Space');
    else {
        const fire=await frame.locator('#touch-fire').boundingBox();
        await page.mouse.move(fire.x+fire.width/2,fire.y+fire.height/2);
        await page.mouse.down();
    }
    await frame.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().renderer.interior.systems.firing);
    if(profile==='desktop')await page.keyboard.up('Space');
    else await page.mouse.up();
    assert.deepEqual(errors,[]);
    console.log(profile,id,'1v1, transponder and firing passed');
}finally{await browser.close();}
