// Stage a real exit and cross it without letting the game loop fill in a
// missed frame. Check opaque depth on entry and on a resolution change.
import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright';
import {isolateBrowserProfiles} from '../helpers/browser-profiles.mjs';

await isolateBrowserProfiles(import.meta.url,['desktop','android','iphone']);
const name=process.env.VR_PROFILES,apple=name==='iphone';
const device=apple?devices['iPhone 11 landscape']:name==='android'?devices['Pixel 7 landscape']:{viewport:{width:1280,height:720}};
const browser=await (apple?webkit:chromium).launch(apple?{}:{
    ...(process.platform==='darwin'?{channel:'chrome'}:{}),
    args:['--mute-audio',process.platform==='darwin'?'--use-angle=metal':'--enable-unsafe-swiftshader']
});
const errors=[];
try{
    const page=await browser.newPage({...device,serviceWorkers:'block'});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|glBlitFramebuffer/.test(m.text()))errors.push(m.text());});
    await page.addInitScript(()=>{
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({music:0,effects:0}));
        const Audio=window.AudioContext??window.webkitAudioContext;
        if(Audio)Audio.prototype.resume=async function(){await this.suspend();};
    });
    const base=process.env.VR_BASE_URL??'http://127.0.0.1:4192';
    await page.goto(base+'/game.html?startup-probe=1&debug-shaders');
    await page.waitForFunction(()=>window.__VOID_PRIVATEER__?.newGame);
    await page.evaluate(()=>{__VOID_PRIVATEER__.newGame();});
    await page.waitForFunction(()=>__VOID_PRIVATEER__.getRuntime()?.flightPrepared,null,{timeout:120000});
    const rows=await page.evaluate(async()=>{
        const rt=__VOID_PRIVATEER__.getRuntime(),r=rt.renderer,cam=r.camera;
        cancelAnimationFrame(rt.frameId);
        const {LOCATIONS}=await import('./src/game/data.js');
        const pass=r.volumetrics,gl=r.renderer.getContext(),results=[];
        const wait=async(predicate,label)=>{
            const stop=performance.now()+30000;
            while(!predicate()){
                if(performance.now()>stop)throw new Error('Timed out preparing '+label);
                await new Promise(requestAnimationFrame);
            }
        };
        function draw(label,point,toward){
            cam.position.fromArray(point);
            cam.lookAt(...toward);
            cam.updateMatrixWorld(true);
            const start=performance.now();
            r.render();
            const ms=Math.round(performance.now()-start);
            const error=gl.getError();
            if(error)throw new Error(label+' GL error '+error);
            return ms;
        }
        // The intermediate silhouettes should already have been built while
        // closing on Meridian, but cannot draw or block the departure side.
        const gate=LOCATIONS['verge-meridian-point'];
        const port='aperture-exchange';
        r.prepareGateArrival(gate);
        await wait(()=>r.locationMeshes.get(port)?.stationLod?.horizon,port);
        const skyline=r.locationMeshes.get(port);
        if(skyline.visible || r.stationColliders.has(port))throw new Error('Remote station leaked into flight');
        rt.save.player.systemId=gate.destinationSystemId;
        r.setSystem(gate.destinationSystemId);
        if(!skyline.visible || skyline!==r.locationMeshes.get(port))throw new Error('Rebuilt skyline during gate crossing');
        for(const [exit,port,site] of [
            ['torchline--triskel-point','torchline-torchline-gasworks','thunderhead-deck'],
            ['sidereal--longwatch-point','sidereal-sidereal-laboratory','sidereal:the-veil'],
        ]){
            const destination=LOCATIONS[exit],gate=LOCATIONS[destination.destinationLocationId];
            const position=LOCATIONS[site].position,storm=site==='thunderhead-deck';
            const volume=()=>storm?r.thunderhead?.volume:r.veil?.userData.volume;
            const change=id=>{rt.save.player.systemId=id;r.setSystem(id);};
            change(gate.systemId);
            draw('departure',gate.position,[0,0,0]);
            r.prepareGateArrival(gate);
            await wait(()=>r.arrivalStation?.id===port && r.arrivalStation.collider &&
                r.arrivalStation.root.stationLod.farReady && volume() && (!storm || volume().ready),port);
            if(r.stationColliders.has(port))throw new Error('Collider leaked into departure system');
            const preview=r.arrivalStation;
            change(destination.systemId);
            if(r.locationMeshes.get(port)!==preview.root || r.stationColliders.get(port)!==preview.collider)
                throw new Error('Arrival rebuilt the staged station');
            const entryMs=draw('exit',destination.position,position);
            const eye=position.map((n,i)=>n+(i===0?300:0));
            if(!storm){
                if(volume().ready)throw new Error('Distant gate unnecessarily prepared the Veil');
                r.prepareDestination(position);
                await wait(()=>volume().ready,site);
            }
            const nearMs=draw(site,eye,position);
            if(!pass.composite.uniforms.uEnabled.value)throw new Error('No visible volume at '+site);
            const depth=pass.depthCopy;
            // High intentionally keeps the full phone grid. Verify that
            // protection before exercising a real depth resize in Auto.
            if(storm && r.touchDevice){
                r.setQualityMode('high');
                const width=r.renderer.domElement.width;
                r.setQualityScale(.65);
                if(r.renderer.domElement.width!==width)throw new Error('High lost its native phone grid');
                r.setQualityMode('auto');
            }
            r.setQualityScale(storm ? .65 : 1);
            draw('resized '+site,eye,position);
            if(depth===pass.depthCopy || !pass.composite.uniforms.uEnabled.value)
                throw new Error('Missing resized depth for '+site);
            results.push({site,entryMs,nearMs});
        }
        return results;
    });
    console.log(name,rows);
    assert.deepEqual(errors,[]);
}finally{await browser.close();}
