// CAPACITY=1 RUN_ID=capacity-20261209 [DEVICES=iphone,pixel] node tools/playtest/probes/device-scenes.mjs
// Each saved configuration can be resumed independently. EXTRA=cold,dock,thermal,lighting selects diagnostics.
import { execFileSync } from 'node:child_process';
import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { summarizeFrames } from '../../../src/benchmark-metrics.js';

async function pin(settings) {
    await __VOID_PRIVATEER__.pinFlightPerformance(settings);
    const rt=__VOID_PRIVATEER__.getRuntime();
    if(settings.stableDeadline&&!Object.hasOwn(rt.renderBudget,'take'))throw Error('Stale diagnostic clock module');
    if(rt.ui.isModalOpen)document.querySelector('[data-ui-command="resume-flight"]')?.click();
    deviceProbe.wasHidden=document.hidden;
}
function validate() {
    if(document.hidden || deviceProbe.wasHidden || innerWidth<=innerHeight || deviceProbe.frameError)
        throw Error('Invalid capture state: '+[document.hidden,deviceProbe.wasHidden,innerWidth,innerHeight,deviceProbe.frameError]);
}
async function windowSample(scene,seconds) {
    const api=__VOID_PRIVATEER__, rt=api.getRuntime(), v=rt.renderer;
    const shotsBefore=rt.projectileCounter;
    const handle=await api.startPerformanceCapture({maxFrames:Math.ceil(seconds*160)});
    const start=performance.now(),events=[];
    let kill;
    if(scene==='breakup')kill=setTimeout(()=>{
        const began=performance.now();
        rt.destroyShip(deviceProbe.capital,'environment');
        events.push({event:'destroyShip',at:began-start,ms:performance.now()-began});
    },1000);
    await new Promise(resolve=>setTimeout(resolve,seconds*1000));
    clearTimeout(kill);
    const frames=handle.stop().frames;
    const rendered=frames.filter(f=>f.rendered && f.phase==='normal-flight' && !f.transition);
    const intervals=rendered.filter(f=>f.renderIntervalMs!=null);
    if(intervals.length<2 || intervals.at(-1).atMs-intervals[0].atMs<seconds*1000-650 ||
        rt.ui.isModalOpen || document.hidden || deviceProbe.wasHidden || deviceProbe.frameError)
        throw Error('Flight interrupted '+JSON.stringify({error:deviceProbe.frameError,modal:rt.ui.isModalOpen,panels:rt.ui.modalPanels?.filter(e=>e&&!e.classList.contains('is-hidden')).map(e=>e.id),fullscreen:rt.ui.fullscreen?.dialog?.open,
            phases:[...new Set(frames.map(f=>f.phase))],first:intervals[0]?.atMs,last:intervals.at(-1)?.atMs}));
    const target=v.bloomSceneTarget??v.pixelSceneTarget;
    const root=v.instanceRoots.get('shardbelt');
    const lights=v.scene.children.filter(c=>c.isLight).map(l=>({type:l.type,rgb:l.color?.getHex(),intensity:l.intensity,pos:l.position.toArray()}));
    let rock;
    root?.traverse(o=>{if(!rock&&o.isMesh&&o.receiveShadow){const m=Array.isArray(o.material)?o.material[0]:o.material;
        rock={type:m.type,color:m.color?.getHex(),map:m.map?.image?.width,normal:m.normalMap?.image?.width,roughness:m.roughness,metalness:m.metalness,cast:o.castShadow,receive:o.receiveShadow};}});
    const rect=v.container.getBoundingClientRect();
    return {start:new Date(performance.timeOrigin+start).toISOString(),duration:seconds,viewport:[rect.width,rect.height],
        dpr:devicePixelRatio,canvas:[v.canvas.width,v.canvas.height],states:[...new Set(rendered.map(f=>f.width+'x'+f.height))],
        rate:rt.renderBudget.rate,quality:v.sceneQuality,bloom:v.bloomEnabled(),blur:v.bloomBlurTargets.map(t=>[t.width,t.height]),samples:target?.samples,
        active:rt.activeInstanceId,shots:rt.projectileCounter-shotsBefore,events,shadow:{enabled:v.renderer.shadowMap.enabled,
        cast:v.sunLight.castShadow,map:v.sunLight.shadow.mapSize.toArray(),allocated:!!v.sunLight.shadow.map,
        type:v.renderer.shadowMap.type,reverse:v.renderer.capabilities.reversedDepthBuffer,log:v.renderer.capabilities.logarithmicDepthBuffer,lights,rock},
        draws:intervals.map(f=>[f.atMs,f.renderIntervalMs,f.jsMs]),callbackIntervals:frames.map(f=>f.intervalMs).filter(Number.isFinite)};
}
// A separate frozen-view throughput check drains each batch with one 1-pixel
// readback. This includes JS, driver and GPU work, and amortizes the drain.
export async function batchRenderCost(fps) {
    const rt=__VOID_PRIVATEER__.getRuntime(),v=rt.renderer,gl=v.renderer.getContext(),pixel=new Uint8Array(4);
    const previousTime=v.skyTime;
    cancelAnimationFrame(rt.frameId);rt.frameId=0;
    const batches=[];
    try{
        for(let i=0;i<7;i++){
            // Keep the 4 Hz field-shadow refresh in the mix, including in paused views.
            const start=performance.now();
            for(let draw=0;draw<16;draw++){v.skyTime+=1/fps;v.render();}
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            if(i)batches.push((performance.now()-start)/16);
            await new Promise(resolve=>requestAnimationFrame(resolve));
        }
    }finally{
        v.skyTime=previousTime;v.asteroidShadowRefreshAt=0;
        rt.lastFrame=performance.now();rt.frameId=requestAnimationFrame(rt.frame);
    }
    const sorted=[...batches].sort((a,b)=>a-b);
    return {framesPerBatch:16,msPerDraw:batches,medianMs:(sorted[2]+sorted[3])/2};
}
export function withinMargin(timing,fps){
    const budget=1000/fps;
    return timing.averageFps>=.98*fps && timing.p95Ms<=budget+2 && timing.jsP95<=.8*budget &&
        timing.missedTargetSlots/(timing.frames+timing.missedTargetSlots)<=.02;
}
export function summarize(data, fps){
    const t=summarizeFrames(data.draws.map(d=>d[1]),data.draws.map(d=>d[2]));
    const work=data.draws.map(d=>d[2]).sort((a,b)=>a-b);
    const missed=(target)=>data.draws.reduce((sum,d)=>sum+Math.max(0,Math.round(d[1]*target/1000)-1),0);
    return {...t,jsP95:work[Math.ceil(.95*work.length)-1],missedTargetSlots:missed(fps),missed60HzRefreshes:missed(60)};
}
export async function runCapacity({device,name,scenes,url,prepare,stageAction,task,seed,runDir,revision,reconnect,comparisonPose,pacingRecheck=false,candidateBloom=false}){
    if(process.env.EXTRA&&!pacingRecheck&&!candidateBloom){
        const { runExtras }=await import('./device-capacity-events.mjs');
        for(const mode of process.env.EXTRA.split(',')){
            const events=mode==='cold'?(process.env.EVENTS?.split(',')??['brigid','fighter','missile','hyperdrive','launch']):[undefined];
            for(const event of events){
                for(let attempt=0;;attempt++){
                    try{
                        await runExtras({device,name,url,prepare,stageAction,task,seed,runDir,revision,comparisonPose,
                            windowSample,pin,reconnect,modes:[mode],eventFilter:event});
                        break;
                    }catch(e){
                        if(e.message==='Capture interrupted')throw e;
                        console.error(name,event??mode,e.message);
                        if(attempt===0&&/Flight interrupted|invalid session|session.+(terminated|closed)|WebDriver (404|500)|no such window|disconnected|hidden|timed out/i.test(e.message)){
                            device=await reconnect();continue;
                        }
                        await writeFile(join(runDir,name+'-'+(event??mode)+'.error.txt'),e.message);break;
                    }
                }
            }
        }
        return;
    }
    const exists=async path=>access(path).then(()=>true,()=>false);
    for(const scene of scenes.filter(s=>s!=='concourse')){
        let ready=false;
        let configurations=name==='iphone'?[
            ...[448,624,704,768,896].map(w=>[60,w,false]),[30,768,false],[30,896,false],[60,768,true],[30,896,true]
        ]:[[60,'normal',undefined]];
        if(candidateBloom){
            const report=JSON.parse(await readFile(join(runDir,'..','capacity.json'),'utf8'));
            const best=report.widths.find(row=>row.scene===scene)?.at60;
            configurations=[896,768,704,624,448].filter(w=>best&&w<=best).map(w=>[60,w,true]);
        }
        for(const [fps,width,bloom] of configurations){
            const path=join(runDir,[name,scene,fps,width,bloom?'bloom':'default'].join('-')+'.json');
            let original;
            if(await exists(path)){
                if(candidateBloom){
                    const d=JSON.parse(await readFile(path,'utf8')),t=d.timing;
                    if(withinMargin(t,60))break;
                    continue;
                }
                if(!pacingRecheck)continue;
                original=JSON.parse(await readFile(path,'utf8'));
                if(original.settings.stableDeadline||fps!==60)continue;
                const callbacks=original.callbackIntervals;
                const callbackFps=callbacks.length*1000/callbacks.reduce((sum,n)=>sum+n,0);
                if(callbackFps-original.timing.averageFps<.75 || original.timing.averageFps>=58.8&&original.timing.p95Ms<=18.7)continue;
            }else if(pacingRecheck)continue;
            let candidatePassed=false;
            for(let attempt=0;;attempt++){
                try{
                    if(!ready){await prepare(device,name,scene,url);ready=true;}
                    const wanted=width==='normal'?await device.eval(()=>Math.ceil(__VOID_PRIVATEER__.getRuntime().renderer.container.getBoundingClientRect().width)):width;
                    const settings={fps,width:wanted,stableDeadline:pacingRecheck||candidateBloom||process.env.PRODUCTION_DEADLINE!=='1',...(candidateBloom?{candidateBloom:true}:{}),...(bloom===undefined?{}:{bloom})};
                    await device.eval(pin,settings);
                    if(scene==='dogfight'||scene==='breakup')await device.eval(stageAction,scene,seed,false);
                    await task(device,async()=>{await new Promise(r=>setTimeout(r,8000));});
                    if(scene==='dogfight')await device.eval(stageAction,scene,seed,false);
                    // stageAction destroys the capital for screenshot use; restage its live counterpart for measurement.
                    if(scene==='breakup')await device.eval(async()=>{
                        const rt=__VOID_PRIVATEER__.getRuntime();
                        const T=await import('three');
                        rt.clearTransientSpace();rt.setupArena(rt.arena,false);
                        const s=rt.spawnCapitalShip('caravan',[0,0,-290]);
                        s.rotation=new T.Quaternion().setFromEuler(new T.Euler(.12,1.05,.08)).toArray();
                        s.poweredDown=true;s.velocity.fill(0);deviceProbe.capital=s;
                        rt.save.player.hull=1e7;rt.snapshotInterpolationState();
                    });
                    const data=await task(device,windowSample,scene,15);
                    await device.eval(validate);
                    if(data.states.length!==1||data.canvas[0]!==wanted||data.rate!==fps||bloom!==undefined&&data.bloom!==bloom)
                        throw Error('Pin mismatch '+JSON.stringify([settings,data.states,data.rate,data.bloom]));
                    if(scene==='breakup'&&!data.events.length||scene==='dogfight'&&data.shots===0)throw Error('Missing combat activity');
                    if(name==='iphone' && (wanted===768&&fps===60 || wanted===896&&fps===30))
                        data.batch=await task(device,batchRenderCost,fps);
                    const timing=summarize(data,fps);
                    candidatePassed=withinMargin(timing,60);
                    if(original){
                        await mkdir(join(runDir,'production-deadline'),{recursive:true});
                        await copyFile(path,join(runDir,'production-deadline',path.split('/').at(-1)));
                    }
                    await writeFile(path,JSON.stringify({name,scene,settings,revision,seed,timing,...data}));
                    console.log(name,scene,wanted,fps,data.bloom,timing.averageFps,timing.p95Ms);
                    execFileSync(process.execPath,['tools/playtest/probes/device-capacity-report.mjs',runDir.split('/').at(-1)],{stdio:'inherit'});
                    break;
                }catch(e){
                    if(e.message==='Capture interrupted')throw e;
                    console.error(name,scene,fps,width,'attempt',attempt+1,e.message);
                    if(attempt>=1){
                        await writeFile(path.replace(/\.json$/,'.error.txt'),e.message);
                        ready=false;
                        break;
                    }
                    if(/invalid session|session.+closed|session.+terminated|no such window|disconnected|WebDriver (404|500)|test page is hidden/i.test(e.message))
                        device=await reconnect();
                    ready=false;
                }
            }
            if(candidateBloom&&candidatePassed)break;
        }
    }
    if(pacingRecheck||candidateBloom)return;
    const { runExtras }=await import('./device-capacity-events.mjs');
    for(const mode of (process.env.CAPACITY_EXTRAS??'cold,dock,thermal,lighting').split(',').filter(Boolean)){
        const events=mode==='cold'?['brigid','fighter','missile','hyperdrive','launch']:[undefined];
        for(const event of events){
            try{
                await runExtras({device,name,url,prepare,stageAction,task,seed,runDir,revision,comparisonPose,windowSample,pin,reconnect,modes:[mode],eventFilter:event});
            }catch(e){
                if(e.message==='Capture interrupted')throw e;
                console.error(name,event??mode,e.message);
                await writeFile(join(runDir,name+'-'+(event??mode)+'.error.txt'),e.message);
            }
        }
        execFileSync(process.execPath,['tools/playtest/probes/device-capacity-report.mjs',runDir.split('/').at(-1)],{stdio:'inherit'});
    }
}
