// Run against the source tree. The review entry keeps all storage in this page.
import {chromium,webkit,devices} from 'playwright';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const profile=process.env.VR_PROFILES, mobile=profile!=='desktop', ios=profile==='iphone';
const lang=ios?'de':'en';
const device=ios?devices['iPhone 11 landscape']:mobile?devices['Pixel 7 landscape']:{viewport:{width:1280,height:720}};
const out='output/expeditions/'+profile;
await mkdir(out,{recursive:true});
const base=new URL(process.env.VR_BASE_URL??'http://127.0.0.1:4281/');
const errors=[];
const browser=await (ios?webkit:chromium).launch({headless:true,...(ios?{}:{
    ...(process.platform==='darwin'?{channel:'chrome'}:{}),
    args:['--mute-audio','--enable-unsafe-swiftshader',...(process.env.VR_ANGLE?['--use-angle='+process.env.VR_ANGLE]:[])]
})});
const page=await browser.newPage({...device,serviceWorkers:'block',deviceScaleFactor:1});
page.setDefaultTimeout(45000);
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(/GL_INVALID|INVALID_OPERATION|WebGL:.*error|shader error/i.test(m.text())) errors.push(m.text());});
const shot=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:94});
const engage=()=>mobile?page.locator('#hyperdrive-card').tap():page.keyboard.press('j');
const plate=page.locator('#hyperdrive-card b');
const entry=async scene=>{
    const url=new URL('tools/playtest/expedition-review/',base);
    url.searchParams.set('scene',scene);
    url.searchParams.set('lang',lang);
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.expeditionReady||window.expeditionError);
    assert.equal(await page.evaluate(()=>window.expeditionError),undefined);
};
try {
    await entry('arrival');
    await engage();
    await page.waitForFunction(()=>{
        const r=window.__VOID_PRIVATEER__.getRuntime();
        return r.save.world.fieldVoyage?.field==='mourning-line' && !r.autopilot && r.hyperdriveFx==='none';
    });
    const drop=await page.evaluate(async()=>{
        const r=window.__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
        const {nearbyBuoy}=await import('../../../src/game/fieldBuoys.js');
        return {lane:nearbyBuoy(r)?.id,actual:r.activeInstanceId,readout:r.buildHudModel().target?.readout,ship:p.shipId};
    });
    assert.equal(drop.lane,'field-exit-north');
    assert.equal(drop.actual,'mourning-line');
    assert.match(drop.readout,/BUOY|BOJE/);
    await shot('inbound');
    // Simulate the pilot turning to face the return course. The two presses,
    // flight, charge, real-time clock and return drop all use normal controls.
    await page.evaluate(async()=>{
        const r=window.__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
        const {Vector3,Quaternion}=await import('three');
        r.selectTarget('location','helix');
        const line=new Vector3(...r.getTargetRef().position).sub(new Vector3(...p.position)).normalize();
        new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),line).toArray(p.rotation);
        r.resetPlayerInterpolation(true);
        r.hyperdriveEncounterCooldownUntil=r.nextEncounterAt=r.save.world.time+60;
    });
    await page.waitForFunction(()=>/CHARGE BUOY|BOJE LADEN/.test(document.querySelector('#hyperdrive-card b').textContent));
    await engage();
    await page.waitForFunction(()=>/CHARGING|LÄDT/.test(document.querySelector('#hyperdrive-card b').textContent));
    const clock=await page.evaluate(()=>{
        const r=window.__VOID_PRIVATEER__.getRuntime();
        return {...r.save.world.fieldVoyage.charge,now:r.save.world.time};
    });
    assert.equal(clock.until-clock.readyAt,20);
    assert.ok(clock.readyAt-clock.now>6 && clock.readyAt-clock.now<=8.001);
    await page.waitForFunction(()=>{const w=window.__VOID_PRIVATEER__.getRuntime().save.world;return w.time>w.fieldVoyage.charge.readyAt-4;});
    await shot('charging');
    await engage();
    assert.equal(await page.evaluate(()=>window.__VOID_PRIVATEER__.getRuntime().save.world.fieldVoyage.charge.readyAt),clock.readyAt);
    await page.waitForFunction(()=>/^(JUMP|SPRUNG) \d/.test(document.querySelector('#hyperdrive-card b').textContent));
    await shot('ready');
    const label=await plate.textContent();
    await engage();
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().autopilot);
    await page.waitForFunction(()=>{const r=window.__VOID_PRIVATEER__.getRuntime();return !r.autopilot && r.hyperdriveFx==='none';});
    const result=await page.evaluate(async()=>{
        const r=window.__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
        const {LOCATIONS}=await import('../../../src/game/data.js');
        return {distance:Math.hypot(...p.position.map((x,i)=>x-LOCATIONS.helix.position[i])),
            target:p.navTargetId,field:r.save.world.fieldVoyage?.field,alive:p.hull>0,errors:r.renderer.renderer.getContext().getError()};
    });
    assert.equal(result.errors,0);
    assert.equal(result.target,'helix');
    assert.ok(result.distance<2000 && result.alive && !result.field,JSON.stringify(result));
    await shot('returned');
    console.log(profile,drop,label,result);
    // A quick tap changes only the lock. Releasing it must not start a
    // charge, pull the component, or fire a second interaction on the wreck.
    await entry('marta');
    const waitForPlate=pattern=>page.waitForFunction(text=>new RegExp(text).test(
        document.querySelector('#hyperdrive-card b').textContent),pattern);
    await waitForPlate('CARGO LOCKER|FRACHTFACH');
    await shot('marta');
    await engage();
    await waitForPlate('REGULATOR|REGLER');
    await engage();
    await waitForPlate('CARGO LOCKER|FRACHTFACH');
    await page.evaluate(()=>{
        const r=window.__VOID_PRIVATEER__.getRuntime(),p=r.save.player;
        const {position}=r.save.world.fieldIncidents.active;
        for(let i=0;i<3;i++) p.position[i]=(p.position[i]+position[i])*.5;
        r.resetPlayerInterpolation(true);
    });
    await waitForPlate('HOLD|HALTEN');
    await engage();
    await page.waitForTimeout(760);
    assert.ok(await page.evaluate(()=>{
        const r=window.__VOID_PRIVATEER__.getRuntime(),world=r.save.world;
        return !r.autopilot && !world.fieldVoyage?.charge && !world.fieldIncidents.recoveredMarta &&
            r.save.player.currentTargetId===world.fieldIncidents.active.id;
    }));
    if(mobile) {
        const rect=await plate.boundingBox();
        await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
        await page.mouse.down();
    } else await page.keyboard.down('j');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().save.world.fieldIncidents.recoveredMarta,null,{timeout:5000});
    if(mobile) await page.mouse.up();
    else await page.keyboard.up('j');
    assert.deepEqual(errors,[]);
    console.log(profile,'Marta lock, switch back, release early, then recover the regulator');
} catch (error) {
    await shot('failure').catch(()=>{});
    console.error(await plate.textContent({timeout:1500}).catch(()=>''),errors);
    throw error;
} finally {
    // Some macOS Chrome builds close the process without resolving the
    // transport shutdown. Do not let that swallow an assertion failure.
    let timer;
    try {
        await Promise.race([browser.close(),new Promise(resolve=>{timer=setTimeout(resolve,5000);})]);
    } finally {clearTimeout(timer);}
}
process.exit(0);
