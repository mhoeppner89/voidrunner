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
// Compare opaque hull pixels against identical frozen renders with and without
// the volume. These readbacks happen after the timing window and screenshot.
async function ringOcclusion() {
    const T=await import('three');
    const rt=__VOID_PRIVATEER__.getRuntime(),v=rt.renderer,gl=v.renderer.getContext();
    const volume=v.ringVolume.mesh;
    const original=volume.onBeforeRender;
    // Move the existing fighter and corvette close enough to cover multiple
    // opaque pixels. Face down across a dense band with one hull on each side.
    const surface=v.azureRingSurface,source=surface.material.uniforms;
    const savedEye=v.camera.position.clone(),savedRotation=v.camera.quaternion.clone();
    const normal=new T.Vector3(0,0,1).applyQuaternion(surface.quaternion);
    const forward=new T.Vector3(0,1,-.5).applyQuaternion(surface.quaternion).normalize();
    const right=new T.Vector3().crossVectors(forward,normal).normalize();
    v.camera.position.set(1.732,0,.007).multiplyScalar(source.uPlanetRadius.value)
        .applyQuaternion(surface.quaternion).add(source.uPlanetCenter.value);
    v.camera.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(v.camera.position,
        v.camera.position.clone().add(forward),normal));
    v.camera.updateMatrixWorld(true);
    const patches=rt.ships.map(ship=>{
        const mesh=v.shipMeshes.get(ship.id),range=ship.capitalClass?600:60;
        const pos=mesh.position.clone(),rotation=mesh.quaternion.clone(),visible=mesh.visible;
        mesh.position.copy(v.camera.position).addScaledVector(forward,range)
            .addScaledVector(right,(ship.capitalClass ? .20 : -.20)*range);
        mesh.quaternion.copy(v.camera.quaternion);mesh.rotateY(1.08);mesh.updateMatrixWorld(true);
        const ndc=mesh.position.clone().project(v.camera);
        const size=48,x=Math.round((ndc.x+1)*v.canvas.width*.5)-size/2;
        const y=Math.round((ndc.y+1)*v.canvas.height*.5)-size/2;
        return {mesh,size,x,y,range,pos,rotation,visible};
    }).sort((a,b)=>a.range-b.range);
    const sky=new T.DataTexture(new Uint8Array(4).fill(v.renderer.capabilities.reversedDepthBuffer?0:255),1,1);
    sky.needsUpdate=true;
    function read(ring,ships,ignoreDepth=false) {
        volume.onBeforeRender=()=>{
            if(!ring)volume.material.uniforms.weight.value=0;
            if(ignoreDepth)volume.material.uniforms.sceneDepth.value=sky;
        };
        for(const patch of patches)patch.mesh.visible=ships;
        v.render();
        return patches.map(({size,x,y})=>{
            const bytes=new Uint8Array(size*size*4);
            gl.readPixels(x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
            return bytes;
        });
    }
    try {
        const clear=read(false,true),empty=read(false,false),normal=read(true,true);
        const unclipped=read(true,true,true);
        return patches.map(({range},n)=>{
            const ringChange=[],depthChange=[];
            for(let i=0;i<clear[n].length;i+=4){
                const delta=(a,b)=>Math.max(...[0,1,2].map(c=>Math.abs(a[n][i+c]-b[n][i+c])));
                const bare=delta(clear,empty);
                if(bare<24)continue;
                ringChange.push(delta(clear,normal));depthChange.push(delta(normal,unclipped));
            }
            const median=values=>values.length?values.sort((a,b)=>a-b)[Math.floor(values.length/2)]:null;
            return {range,hullPixels:ringChange.length,medianRingChange:median(ringChange),medianChangeIgnoringShipDepth:median(depthChange)};
        });
    } finally {
        volume.onBeforeRender=original;sky.dispose();
        for(const {mesh,pos,rotation,visible} of patches){
            mesh.position.copy(pos);mesh.quaternion.copy(rotation);mesh.visible=visible;
            mesh.updateMatrixWorld(true);
        }
        v.camera.position.copy(savedEye);v.camera.quaternion.copy(savedRotation);v.render();
    }
}

// A small physical move across each handoff should only change the ring
// gradually. Sample the finished canvas while the camera and sky are frozen.
function ringCrossingContinuity() {
    const v=__VOID_PRIVATEER__.getRuntime().renderer,gl=v.renderer.getContext(),eye=v.camera.position;
    const origin=eye.clone(),normal=eye.clone().fromArray(deviceProbe.crossNormal);
    const radius=v.azureRingSurface.material.uniforms.uPlanetRadius.value;
    const samples=[];
    function read(height) {
        eye.copy(origin).addScaledVector(normal,height);v.render();
        const width=64,heightPx=32,bytes=new Uint8Array(width*heightPx*4);
        gl.readPixels(Math.floor((v.canvas.width-width)/2),Math.floor((v.canvas.height-heightPx)/2),
            width,heightPx,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        return bytes;
    }
    try {
        for(const z of [-.42,-.06,-.004,0,.004,.06,.42]){
            const a=read(z*radius-.1),b=read(z*radius+.1);
            let sum=0,max=0;
            for(let i=0;i<a.length;i++)if(i%4!==3){
                const delta=Math.abs(a[i]-b[i]);sum+=delta;max=Math.max(max,delta);
            }
            samples.push({heightRadii:z,meanRgbDelta:sum/(a.length*.75),maxRgbDelta:max});
        }
        return samples;
    }finally{eye.copy(origin);v.render();}
}

export async function runCapacity({device,name,scenes,url,prepare,stageAction,task,seed,runDir,revision,reconnect,comparisonPose,pacingRecheck=false,candidateBloom=false}){
    // POWER_MODE exercises the shipping governors. "pinned" is the matched
    // 60 Hz/full-width baseline used when comparing two revisions visually.
    const mode=process.env.POWER_MODE;
    if(mode){
        if(!['auto','performance','pinned'].includes(mode))throw Error('Unknown POWER_MODE '+mode);
        let completedScene=false;
        for(const scene of scenes.filter(s=>s!=='concourse')){
            const stem=join(runDir,name+'-'+scene+'-'+mode);
            if(await access(stem+'.json').then(()=>true,()=>false))continue;
            // Safari can retain the previous document's flight resources on navigation.
            // Close its tab before loading another seeded world for an independent sample.
            if(name==='iphone' && completedScene)device=await reconnect();
            console.log(name,scene,mode,'staging');
            const capture=async()=>{
                await prepare(device,name,scene,url);
                const width=await device.eval(()=>Math.ceil(__VOID_PRIVATEER__.getRuntime().renderer.container.getBoundingClientRect().width));
                if(mode==='pinned')await device.eval(pin,{fps:60,width,bloom:true,stableDeadline:false});
                else await device.eval(mode=>{
                    const rt=__VOID_PRIVATEER__.getRuntime();
                    rt.setSetting('powerMode',mode);
                    if(rt.ui.isModalOpen)document.querySelector('[data-ui-command="resume-flight"]')?.click();
                },mode);
                const warmupMs=Number(process.env.MODE_WARMUP_MS ?? (mode==='auto'||scene==='dogfight'?18000:8000));
                if(!Number.isFinite(warmupMs)||warmupMs<0||warmupMs>90000)throw Error('Invalid MODE_WARMUP_MS');
                await task(device,async ms=>{await new Promise(r=>setTimeout(r,ms));},warmupMs);
                if(scene==='dogfight')await device.eval(stageAction,scene,seed,false);
                const data=await task(device,windowSample,scene,8);
                const timing=summarize(data,60);
                const ring=/^(azure|pale)/.test(scene);
                const surface=await device.eval(()=>deviceProbe.surface??null);
                const pose=ring||surface?await device.eval(comparisonPose,scene):null;
                if(ring||surface)await writeFile(stem+'.png',await device.shot());
                if(scene==='foundry'){
                    await device.eval(async()=>{
                        const {lightRockForInspection}=await import('/tools/playtest/location-review/device-surfaces.js');
                        lightRockForInspection(__VOID_PRIVATEER__.getRuntime().renderer,deviceProbe.surface.faceNormal);
                    });
                    await writeFile(stem+'-raking.png',await device.shot());
                }
                if(scene==='azureedge' && mode!=='pinned')data.hullOcclusion=await device.eval(ringOcclusion);
                if(scene==='azurecross' && mode==='auto')data.crossingContinuity=await device.eval(ringCrossingContinuity);
                await writeFile(stem+'.json',JSON.stringify({name,scene,mode,revision,seed,width,warmupMs,pose,surface,timing,...data}));
                console.log(name,scene,mode,timing.averageFps,timing.p95Ms,timing.worstMs,data.states);
            };
            try { await capture(); } catch(error) {
                if(!/Timed out: stage|Flight (startup failed|interrupted)|World seed mismatch|session.+(closed|terminated)|no such window|test page is hidden/i.test(error.message))throw error;
                console.error(name,scene,'retrying interrupted capture:',error.message);
                device=await reconnect();
                await capture();
            }
            completedScene=true;
        }
        return;
    }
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
