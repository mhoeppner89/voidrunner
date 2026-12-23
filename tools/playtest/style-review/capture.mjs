import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';

const out=process.env.VR_OUTPUT_DIR??'output/flight-art';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--no-sandbox','--disable-gpu-sandbox','--mute-audio','--use-angle='+(process.env.VR_ANGLE??'metal')]});
const url=new URL('game.html?multiplayer-test=1&debug-shaders',process.env.VR_BASE_URL??'http://127.0.0.1:4233/');
const errors=[];
// Pipe straight to the encoder. No intermediate frame directory.
async function record(page,name,states){
    const movie=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','24',
        '-i','pipe:0','-an','-vcodec','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p',
        '-movflags','+faststart',out+'/'+name+'.mp4'],{stdio:['pipe','ignore','inherit']});
    const closed=once(movie,'close');
    try{
        const n=name==='combat'?48:72;
        for(let i=0;i<n;i++){
            if(i){
                const state=await page.evaluate(dt=>window.styleReview(dt),name==='azure'?1:1/24);
                if(i===9||i===n-1)states.push(state);
            }
            const frame=await page.screenshot({type:'jpeg',quality:98,animations:'disabled'});
            if(!movie.stdin.write(frame))await once(movie.stdin,'drain');
        }
    }finally{
        movie.stdin.end();
        assert.equal((await closed)[0],0);
    }
}
async function capture(scene){
    const p=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1,serviceWorkers:'block'});
    p.setDefaultTimeout(75000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
    p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-1900))}});
    await p.addInitScript(()=>{
        localStorage.setItem('voidrunner-lang','en');
        localStorage.setItem('void-privateer-settings-v1',JSON.stringify({language:'en',music:0,effects:0,vibration:false}));
        AudioContext.prototype.resume=async function(){await this.suspend()};
    });
    try {
        await p.goto(url.href);
        await p.waitForFunction(()=>!!window.__VOID_PRIVATEER__);
        if(scene==='gate'){
            await p.locator('[data-ui-command="multiplayer"]').click();
            await p.locator('[data-match-action="drift"]').click();
            await p.evaluate(async()=>{
                const {HostLink}=await import('/src/game/multiplayer/hostLink.js');
                const send=HostLink.prototype.send;
                HostLink.prototype.send=function(data){
                    if (data.type==='open') data.seed=175;
                    return send.call(this,data);
                };
            });
            await p.locator('[data-match-action="drift-solo"]').click();
            await p.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime()?.arena?.multiplayer?.me?.deployTicks===0);
            const w=p.workers().find(worker=>worker.url().includes('matchHostWorker'));
            await w.evaluate(async()=>{
                const {Vector3,Quaternion}=await import('/vendor/three.module.min.js');
                const w=matchAuthority.world,h=w.actors()[0],g=w.match.sector.gates[0];
                w.bots.clear();
                h.position=g.position.map((p,i)=>p+g.axis[i]*248);
                h.velocity.fill(0);h.throttle=0;
                new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),new Vector3().fromArray(g.axis).negate()).toArray(h.rotation);
                const pose=new Quaternion().fromArray(h.rotation);
                pose.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-.135)).toArray(h.rotation);
                w.drift.activate(h.id,g.id);
                h.position=g.position.map((p,i)=>p+g.axis[i]*360);
            });
            await p.waitForFunction(()=>window.__VOID_PRIVATEER__.getRuntime().arena.multiplayer.signals.drift?.sector.active?.id==='A');
            await p.waitForTimeout(740);
        }
        const start=await p.evaluate(async scene=>(await import('/tools/playtest/style-review/stage.js')).stage(scene),scene);
        console.log(scene,start.draws,start.flash);
        assert.deepEqual(start.size,[960,540]);
        assert.ok(start.draws>0);
        const name=scene.replaceAll(':','-');
        const states=[start];
        await p.screenshot({path:out+'/'+name+'.jpg',quality:98,animations:'disabled'});
        if(process.env.MOTION==='1'&&['azure','combat','gate'].includes(scene))await record(p,name,states);
        else if(scene==='combat')for(const dt of [.36,.5])states.push(await p.evaluate(dt=>window.styleReview(dt),dt));
        for(const state of states)for(const k of ['position','quaternion','size'])assert.deepEqual(state[k],start[k]);
        if(scene==='combat'){
            assert.equal(start.flash,1);
            assert.ok(states[1].flash>0&&states[1].flash<1);
            assert.equal(states[2].flash,0);
            assert.ok(start.meshes.every(([,visible])=>visible));
        }
        await writeFile(out+'/'+name+'.json',JSON.stringify(states,null,2));
    }finally{await p.close()}
}
try{
    for(const scene of (process.env.SCENES??'azure,combat,gate,crownlight:crownlight,vesper,crosswind:bale').split(','))await capture(scene);
    assert.deepEqual(errors,[]);
}finally{await browser.close()}
