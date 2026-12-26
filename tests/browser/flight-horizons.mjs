// Look along a real gate-to-station bearing. A hull that covers a fraction
// of one flight pixel must survive small camera motions without shining
// through foreground geometry. Works on the source and packaged runtimes.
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
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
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
        const T=await import('three'),{LOCATIONS}=await import('./src/game/data.js');
        const gl=r.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
        const blocker=new T.Mesh(new T.SphereGeometry(12,12,8),new T.MeshBasicMaterial({color:0x151321}));
        const pixels=()=>{
            r.render();
            const p=new Uint8Array(16*16*4);
            gl.readPixels(Math.floor(w/2)-8,Math.floor(h/2)-8,16,16,gl.RGBA,gl.UNSIGNED_BYTE,p);
            if(gl.getError()!==gl.NO_ERROR)throw new Error('Invalid WebGL draw');
            return p;
        };
        const diff=(a,b)=>a.reduce((d,x,i)=>Math.max(d,Math.abs(b[i]-x)),0);
        const results=[];
        r.scene.add(blocker);
        for(const [gate,id] of [['pale-verge-point','nacre'],['keelworks--bulwark-point','keelworks-twinlift-drydock']]){
            const site=LOCATIONS[id];
            rt.save.player.systemId=site.systemId;
            r.setSystem(site.systemId);
            await r.ensureStationLods(site.systemId);
            const port=r.locationMeshes.get(id),{center,radius}=port.stationLod;
            cam.position.fromArray(LOCATIONS[gate].position);
            cam.lookAt(center);cam.updateMatrixWorld(true);
            const start=cam.quaternion.clone(),focal=h*cam.projectionMatrix.elements[5];
            const delta=(hideHull=true)=>{
                r.stationLights.visible=false;
                port.visible=!hideHull;
                const without=pixels();
                r.stationLights.visible=port.visible=true;
                return diff(without,pixels());
            };
            blocker.visible=false;
            pixels();pixels();
            let minimum=255,blank=0;
            for(let i=0;i<8;i++)for(let j=0;j<8;j++){
                cam.quaternion.copy(start);
                cam.rotateX((i-3.5)/4/focal);cam.rotateY((j-3.5)/4/focal);
                cam.updateMatrixWorld(true);
                const contrast=delta();
                minimum=Math.min(minimum,contrast);
                if(!contrast)blank++;
            }
            blocker.position.copy(cam.position).addScaledVector(cam.getWorldDirection(new T.Vector3()),150);
            blocker.visible=true;
            const blocked=delta();
            blocker.visible=false;
            cam.position.sub(center).setLength(radius*14).add(center);
            cam.lookAt(center);cam.updateMatrixWorld(true);
            // Isolate the lamps from the ongoing transition between hulls.
            const visible=r.stationLights.visible;
            port.visible=false;
            r.stationLights.visible=false;
            const off=pixels();
            r.stationLights.visible=visible;
            const near=diff(off,pixels());
            port.visible=true;
            results.push({id,w,h,minimum,blank,blocked,near});
        }
        blocker.removeFromParent();blocker.geometry.dispose();blocker.material.dispose();
        return results;
    });
    console.log(name,rows);
    for(const row of rows){
        assert.equal(row.blank,0,row.id);
        assert.ok(row.minimum>=16,row.id);
        assert.equal(row.blocked,0,row.id);
        assert.equal(row.near,0,row.id);
    }
    assert.deepEqual(errors,[]);
}finally{await browser.close();}
