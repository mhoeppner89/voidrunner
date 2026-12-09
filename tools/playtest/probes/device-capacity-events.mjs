// Additional on-device diagnostics for device-scenes.mjs. Every cold event starts in a new document.
import { readFile,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkModelImage, observeLaunch, restoreDockContext } from './device-launch.mjs';
import { summarize, batchRenderCost } from './device-capacity.mjs';

export async function observeEvent(event,hullSettleMs=0) {
    const api=__VOID_PRIVATEER__, rt=api.getRuntime(), v=rt.renderer;
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const dock=rt.ui.concourseShip;
    const marks=[],draws=[],browsers=[],timers=[],glCalls=[],restore=[],observers=[];
    let tracking=true, prior, raf, captureOffset=0, actionComplete=false;
    const start=performance.now(), now=()=>performance.now()-start;
    performance.mark('voidrunner-event-window-'+event);
    const mark=(label,at,ms=0,detail)=>marks.push({label,at,ms,detail});
    let departureVisible=false;
    const tick=t=>{
        browsers.push({t,at:now()});
        if(event==='launch' && !departureVisible && !rt.save.player.dockedAt && rt.renderFrameCount &&
            document.querySelector('#loading-screen')?.classList.contains('is-hidden') &&
            rt.ui.planetTransitOverlay?.dataset.awaitingFlight!=='true'){
            departureVisible=true;
            mark('departure visible',now());
        }
        if(tracking)raf=requestAnimationFrame(tick);
    };
    const watch=(object,key,label,threshold=3)=>{
        if(typeof object?.[key]!=='function')return;
        const orig=object[key],own=Object.getOwnPropertyDescriptor(object,key);
        object[key]=function(...args){
            const at=now();
            let result;
            try{return result=orig.apply(this,args);}
            finally{
                const ms=now()-at;
                if(ms>=threshold)mark(label,at,ms);
                if(['GL.linkProgram','GL.compileShader','GL.texImage2D','GL.texSubImage2D'].includes(label))
                    glCalls.push([label,at,ms]);
                if(key==='render'&&object===dock&&prior!==this.renderCount){draws.push({at,ms});prior=this.renderCount;}
                if(key==='damageShip'&&event==='missile'&&args[0]===ship&&args[2]==='player'){
                    actionComplete=true;
                    mark('missile damage applied',at,ms,{weapon:args[4]?.id,target:ship.variant});
                }
            }
        };
        restore.push(()=>{if(own)Object.defineProperty(object,key,own);else delete object[key];});
    };
    let ship=deviceProbe.capital;
    if(event==='fighter'||event==='missile'){
        const p=rt.save.player;
        p.rotation=[0,0,0,1];p.velocity.fill(0);
        ship=rt.spawnShip('pirate',[p.position[0],p.position[1],p.position[2]-130]);
        ship.poweredDown=true;ship.rotation=[0,0,0,1];ship.velocity.fill(0);
        await v.ensureGlbShipModel(ship.variant);
        p.currentTargetId=ship.id;p.mode='combat';
        rt.resetPlayerInterpolation(true);rt.snapshotInterpolationState();
        if(event==='missile'){
            const { fillLauncherMagazines }=await import('/src/game/weapons.js');
            p.outfitting.loadouts[p.shipId].launchers[0]='seeker-launcher';
            fillLauncherMagazines(p);
        }
        rt.updatePlayerRackLocks(10);
    }
    if(hullSettleMs)await wait(hullSettleMs);
    const heartbeat=setInterval(()=>timers.push(now()),16);
    const handle=await api.startPerformanceCapture({profile:true,maxFrames:8000});
    try{
        for(const [object,names] of [[rt,['destroyShip','fireMountedMissiles','toggleHyperdrive','launch','cleanupEntities','updateProjectiles','updateFrame','damageShip','updateActiveInstance','updateHyperdriveFx']],
            [v,['spawnExplosion','spawnShipWreck','weaponImpact','syncShips','render','prepareDestination','updateWreckCache','updateWreckNodeInstances','ensureStationModels']],
            [dock,['render','resize']],[v?.renderer?.getContext(),['compileShader','linkProgram','getProgramParameter','getShaderParameter','getUniformLocation','getActiveUniform','getActiveAttrib','checkFramebufferStatus','texImage2D','texSubImage2D','generateMipmap','bufferData','drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','finish']]]){
            for(const key of names)watch(object,key,(object===dock?'dock.':object===rt?'game.':object===v?'world.':'GL.')+key,
                ['destroyShip','fireMountedMissiles','toggleHyperdrive','spawnExplosion','spawnShipWreck','weaponImpact','launch'].includes(key)?0:4);
        }
        for(const type of ['long-animation-frame','longtask']){
            if(!globalThis.PerformanceObserver?.supportedEntryTypes?.includes(type))continue;
            const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())mark(type,e.startTime-start,e.duration,
                e.scripts?.map(s=>({function:s.sourceFunctionName,source:s.sourceURL,duration:s.duration,invoker:s.invoker})));});
            observer.observe({type});observers.push(observer);
        }
        raf=requestAnimationFrame(tick);
        await wait(600);
        const at=now();
        if(event==='brigid'||event==='fighter'){
            rt.destroyShip(ship,'environment');actionComplete=ship.hull<=0;
        }else if(event==='missile'){
            const p=rt.save.player;
            p.rotation=[0,0,0,1];p.currentTargetId=ship.id;ship.position=[p.position[0],p.position[1],p.position[2]-130];
            ship.rotation=[0,0,0,1];ship.velocity.fill(0);rt.updatePlayerRackLocks(10);
            const before=rt.projectileCounter;
            rt.fireMissile();if(rt.projectileCounter===before)throw Error('Missile launch refused '+JSON.stringify([rt.ownMonitorStatus,rt.rackProgress,p.activeLauncherMountId,p.launcherMagazines,p.energy]));
        }else if(event==='hyperdrive'){
            rt.save.player.navTargetId='shardbelt';rt.save.player.currentTargetId='shardbelt';
            const { LOCATIONS }=await import('/src/game/data.js');
            const p=rt.save.player;
            p.position=[...LOCATIONS.shardbelt.position];p.position[2]+=30000;
            p.rotation=[0,0,0,1];p.velocity.fill(0);rt.resetPlayerInterpolation(true);
            rt.toggleHyperdrive();if(!rt.autopilot)throw Error('Hyperdrive refused '+JSON.stringify(rt.hyperdriveBlockReason()));
        }else if(event==='launch'){
            void rt.launch().then(result=>{actionComplete=result!==false&&!rt.save.player.dockedAt;});
        }else actionComplete=true;
        mark(event,at,now()-at);
        await wait(event==='dock'?30000:event==='hyperdrive'?16000:event==='launch'?12000:5000);
        if(event==='hyperdrive')actionComplete=!rt.autopilot;
        if(!actionComplete||document.hidden||deviceProbe.wasHidden||deviceProbe.frameError)
            throw Error('Incomplete event '+event+' '+JSON.stringify([actionComplete,rt.hyperdriveFx,deviceProbe.frameError]));
    }finally{
        tracking=false;cancelAnimationFrame(raf);clearInterval(heartbeat);
        for(const observer of observers)observer.disconnect();
        for(const fn of restore.reverse())fn();
        const report=handle.stop();
        captureOffset=Date.parse(report.startedAt)-(performance.timeOrigin+start);
        for(const f of report.frames)f.atMs+=captureOffset;
        deviceProbe.eventFrames=report.frames;
    }
    const frames=deviceProbe.eventFrames, gaps=[];
    function add(kind,lo,hi,interval,details){
        if(interval<=50)return;
        gaps.push({kind,from:lo,to:hi,interval,...details,events:marks.filter(m=>m.at<=hi+1&&m.at+m.ms>=lo-1)});
    }
    for(let i=1;i<browsers.length;i++){
        const a=browsers[i-1].t-start,b=browsers[i].t-start;
        add('animation-callback',a,b,b-a,{previousArrival:browsers[i-1].at,nextArrival:browsers[i].at});
    }
    let last;
    for(const f of frames){
        // Keep transition boundaries in raw evidence. Render intervals use actual submit callbacks.
        if(!f.rendered)continue;
        if(last)add('flight-submission',last.atMs,f.atMs,f.atMs-last.atMs,{previousJs:last.jsMs,nextJs:f.jsMs,phase:f.phase,previousStages:last.stages,nextStages:f.stages});
        last=f;
    }
    for(let i=1;i<draws.length;i++)add('concourse-submission',draws[i-1].at,draws[i].at,draws[i].at-draws[i-1].at,{previousJs:draws[i-1].ms,nextJs:draws[i].ms});
    return {event,hullSettleMs,captureOffset,performanceStart:start,marks,gaps,frames,draws,browsers,timers,glCalls};
}
async function setShadow(mode) {
    const rt=__VOID_PRIVATEER__.getRuntime(),v=rt.renderer;
    const enabled=mode!=='off';
    if(mode==='corrected'&&Math.abs(v.sunLight.position.distanceTo(v.sunLight.target.position)-6500)>1)
        throw Error('Patched shadow camera is outside its expected range');
    v.renderer.shadowMap.enabled=enabled;
    v.sunLight.castShadow=enabled;
    v.sunLight.shadow.needsUpdate=v.renderer.shadowMap.needsUpdate=true;
    rt.lastFrame=performance.now();
    if(!rt.frameId)rt.frameId=requestAnimationFrame(rt.frame);
}
export async function runExtras({device,name,url,prepare,stageAction,task,seed,runDir,revision,comparisonPose,windowSample,pin,reconnect,modes=process.env.EXTRA.split(','),eventFilter}){
    const save=(id,data)=>writeFile(join(runDir,name+'-'+id+'.json'),JSON.stringify({name,id,seed,revision,...data}));
    for(const event of [...(modes.includes('cold')?['brigid','fighter','missile','hyperdrive','launch']:[]),
        ...(modes.includes('dock')&&name==='pixel'?['dock']:[])]){
        if(eventFilter&&event!==eventFilter)continue;
        if(process.env.EVENTS&&!process.env.EVENTS.split(',').includes(event))continue;
        const scene={brigid:'breakup',fighter:'open',missile:'open',hyperdrive:'open',launch:'concourse',dock:'concourse'}[event];
        await prepare(device,name,scene,url);
        if(event!=='dock'&&event!=='launch'&&!(event==='brigid'&&process.env.BASELINE_BRIGID==='1')){
            await device.eval(pin,{width:name==='iphone'?768:await device.eval(()=>Math.ceil(__VOID_PRIVATEER__.getRuntime().renderer.viewportWidth)),fps:60,stableDeadline:false});
        }
        const trace=device.trace&&(event==='dock'||process.env.TRACE_COLD==='1');
        if(event==='launch'&&process.env.LAUNCH_CONTEXT_RESTORE==='1')await device.eval(restoreDockContext);
        if(trace)await device.trace();
        let data;
        try{data=event==='launch'&&process.env.LAUNCH_WINDOW==='1' ? await device.eval(observeLaunch,process.env.LAUNCH_DETAIL==='1') : await task(device,observeEvent,event,event==='brigid'&&process.env.BASELINE_BRIGID==='1'?15000:['fighter','missile'].includes(event)?Number(process.env.HULL_SETTLE_MS??0):0);}
        finally{if(trace)await device.trace(join(runDir,'pixel-'+(event==='dock'?'concourse':event)+'-trace.json'));}
        if(event==='dock')await save('event-dock-without-polling',await device.eval(observeEvent,event));
        await save('event-'+event+(process.env.COLD_CONTROL==='1'&&event!=='launch'?'-settled':''),data);
        if(event==='launch'&&process.env.LAUNCH_IMAGE_FIXTURE==='1'){
            await writeFile(join(runDir,name+'-cockpit.png'),await device.shot());
            const fixture=await device.eval(checkModelImage);
            await save('image-fixture',fixture);
            if(!fixture.pass)throw Error('GLB bitmap pixels differ from the HTML image fixture');
        }
        console.log(name,event,data.gaps.length,'intervals over 50 ms');
    }
    if(modes.includes('lighting')){
        // A separate fixture origin can serve the proposed patch without touching the runtime checkout.
        const patchUrl=new URL(url);
        patchUrl.port='4199';
        const patchReady=await fetch(patchUrl.origin+'/src/game/asteroidMaterials.js',{signal:AbortSignal.timeout(2000)})
            .then(r=>r.text()).then(s=>s.includes('shadowCoord.z >= 0.0 && shadowCoord.z <= 1.0')).catch(()=>false);
        if(!patchReady)throw Error('Shadow fixture is missing the receiver fix on port 4199');
        for(const width of name==='iphone'?[448,624,704,768,896]:[Math.ceil(await device.eval(()=>__VOID_PRIVATEER__.getRuntime().renderer.viewportWidth))]){
            let stockPrepared=false;
            for(const shadow of ['stock','off','corrected']){
                if(process.env.RESUME_SHADOWS==='1'){
                    const saved=await readFile(join(runDir,name+'-shadow-'+width+'-'+shadow+'.json'),'utf8').then(JSON.parse,()=>null);
                    if(saved&&(shadow!=='corrected'||saved.completePatch))continue;
                }
                if(shadow!=='off'||!stockPrepared)await prepare(device,name,'shardbelt',shadow==='corrected'?patchUrl.href:url);
                stockPrepared=shadow==='stock';
                await device.eval(pin,{width,fps:60,bloom:false,stableDeadline:true});await device.eval(setShadow,shadow);
                await task(device,async()=>{await new Promise(r=>setTimeout(r,8000));});
                const data=await task(device,windowSample,'shardbelt',15);
                data.batch=await task(device,batchRenderCost,60);
                await device.eval(comparisonPose,'shardbelt');
                const map=await device.eval(()=>{
                    const v=__VOID_PRIVATEER__.getRuntime().renderer,t=v.sunLight.shadow.map;
                    const pixels=new Uint8Array(t.width*t.height*4);v.renderer.readRenderTargetPixels(t,0,0,t.width,t.height,pixels);
                    const clear=v.renderer.capabilities.reversedDepthBuffer?0:255;
                    let populated=0;
                    for(let i=0;i<pixels.length;i+=4)if(pixels[i]!==clear||pixels[i+1]!==clear||pixels[i+2]!==clear||pixels[i+3]!==clear)populated++;
                    return {total:t.width*t.height,populated,light:v.sunLight.position.toArray(),target:v.sunLight.target.position.toArray()};
                });
                await save('shadow-'+width+'-'+shadow,{...data,map,completePatch:shadow==='corrected',timing:summarize(data,60)});
                if(width===768||name==='pixel')await writeFile(join(runDir,name+'-shadow-'+shadow+'.png'),await device.shot());

            }
        }
    }
    if(modes.includes('veil-repeat')&&name==='iphone'){
        await prepare(device,name,'veil',url);
        for(const [width,bloom] of [[704,true],[768,true],[768,false],[896,false],[704,false]]){
            const id='veil-control-'+width+'-'+(bloom?'bloom':'default');
            if(process.env.RESUME_VEIL==='1'&&await readFile(join(runDir,name+'-'+id+'.json'),'utf8').then(()=>true,()=>false))continue;
            await device.eval(pin,{width,fps:60,bloom,stableDeadline:true});
            await task(device,async()=>{await new Promise(r=>setTimeout(r,8000));});
            const data=await task(device,windowSample,'veil',15);
            data.batch=await task(device,batchRenderCost,60);
            const pose=await device.eval(()=>{
                const v=__VOID_PRIVATEER__.getRuntime().renderer;
                return {system:v.systemId,visible:v.veil?.visible&&v.veil?.parent?.visible,camera:v.camera.position.toArray()};
            });
            if(!pose.visible||data.canvas[0]!==width||data.bloom!==bloom)throw Error('Incorrect Veil control');
            await save(id,{...data,pose,timing:summarize(data,60)});
        }
    }
    if(modes.includes('thermal')&&name==='iphone'){
        const { runCapacity }=await import('./device-capacity.mjs');
        const sweep={device,name,scenes:['open','shardbelt','dogfight','station','thunderhead','veil','breakup'],
            url,prepare,stageAction,task,seed,runDir,revision,comparisonPose,reconnect:reconnect??(async()=>device)};
        await runCapacity({...sweep,pacingRecheck:true});
        const report=JSON.parse(await readFile(join(runDir,'..','capacity.json'),'utf8'));
        const width=report.widths.find(row=>row.scene==='dogfight')?.at60??448;
        await prepare(device,name,'dogfight',url);
        await device.eval(pin,{width,fps:60,bloom:false,stableDeadline:true});
        await task(device,async()=>{await new Promise(r=>setTimeout(r,8000));});
        const windows=[];
        for(let i=0;i<12;i++){
            // Restart the same fight for each window so load stays comparable after opponents die or fly away.
            await device.eval(stageAction,'dogfight',seed,false);
            const data=await task(device,windowSample,'dogfight',15);
            if(!data.shots||data.canvas[0]!==width||data.rate!==60)throw Error('Invalid thermal encounter');
            windows.push({...data,timing:summarize(data,60)});
            await save('thermal',{width,windows});
        }
        await runCapacity({...sweep,candidateBloom:true});
    }
}
