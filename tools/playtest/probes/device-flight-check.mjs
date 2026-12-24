// Run through device-scenes.mjs with FLIGHT_CHECK=1. Keep the real presentation
// gate and governor. Capture the fixed steps even on callbacks without a draw.
import { access, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { summarizeFrames } from '../../../src/benchmark-metrics.js';

async function configure(mode) {
    const rt=__VOID_PRIVATEER__.getRuntime();
    if(rt.save.settings.powerMode!==mode)rt.setSetting('powerMode',mode);
    if(rt.ui.isModalOpen)document.querySelector('[data-ui-command="resume-flight"]')?.click();
    deviceProbe.wasHidden=document.hidden;
    deviceProbe.widths=[];
    const canvas=rt.renderer.canvas;
    const record=()=>{
        if(deviceProbe.widths.at(-1)?.[1]!==canvas.width)
            deviceProbe.widths.push([performance.now(),canvas.width,canvas.height]);
    };
    record();
    deviceProbe.widthObserver=new MutationObserver(record);
    deviceProbe.widthObserver.observe(canvas,{attributes:true,attributeFilter:['width','height']});
}

async function sample(scene,seconds) {
    const api=__VOID_PRIVATEER__, rt=api.getRuntime(), p=rt.save.player;
    const {fighting}=await import('/src/game/fleet.js');
    const handle=await api.startPerformanceCapture({maxFrames:Math.ceil(seconds*160)});
    const start=performance.now(), shots=rt.projectileCounter, events=[], steps=[], restore=[], costs={};
    const count=()=>{
        let n=rt.arena?.observer?0:1;
        // The isolated fights contain combatants only. Exclude abandoned hulls and drones.
        for(const h of rt.ships)if(fighting(h)&&!h.drone&&!h.escapePod&&!h.race)n++;
        return n;
    };
    const roster=()=>rt.ships.filter(fighting).map(h=>[h.variant,h.faction,h.observerTeam,h.arenaRunEnemy,h.capitalClass]);
    const initial=roster();
    const wave=()=>rt.waveOwner?.battle?.index??null;
    const waveBefore=wave();
    function time(obj,key){
        const original=obj[key], own=Object.hasOwn(obj,key), stat=costs[key]={calls:0,ms:0,max:0};
        obj[key]=function(...args){
            const n=key==='updateSimulation'?count():0;
            // Keep the five-minute workload comparable after the first minute.
            // Refill outside the step timer without touching targeting or weapons.
            if(n&&seconds===300)for(const h of rt.ships)if(fighting(h)){
                h.hull=h.maxHull;h.shield=h.maxShield;
            }
            const t=performance.now();
            const result=original.apply(this,args);
            const ms=performance.now()-t;
            stat.calls++;stat.ms+=ms;stat.max=Math.max(stat.max,ms);
            if(key==='updateSimulation')steps.push([t-start,n,ms]);
            return result;
        };
        restore.push(()=>{if(own)obj[key]=original;else delete obj[key];});
    }
    time(rt,'updateSimulation');time(rt,'syncRender');time(rt.renderer,'render');
    if(deviceProbe.battle){
        for(const key of ['updateShips','resolveShipContacts','updateProjectiles'])time(rt,key);
    }
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    let report;
    try{
        if(scene==='breakup'){
            await wait(1000);
            const t=performance.now();rt.destroyShip(deviceProbe.capital,'environment');
            events.push({at:t-start,event:'destroyShip',ms:performance.now()-t});
        }
        if(scene==='burst')await deviceProbe.burst(start,events);
        await wait(Math.max(0,seconds*1000-(performance.now()-start)));
    }finally{
        for(const undo of restore)undo();
        deviceProbe.widthObserver.disconnect();
        report=handle.stop();
    }
    const frames=report.frames.filter(f=>f.phase==='normal-flight'&&!f.transition);
    const draws=frames.filter(f=>f.renderIntervalMs!=null).map(f=>[f.atMs,f.renderIntervalMs,f.jsMs,f.ships,f.projectiles]);
    if(document.hidden||deviceProbe.wasHidden||deviceProbe.frameError||rt.ui.isModalOpen||!steps.length||
        !draws.length||draws.at(-1)[0]-draws[0][0]<seconds*1000-650||p.dockedAt)
        throw Error('Interrupted flight '+JSON.stringify([deviceProbe.frameError,deviceProbe.lastError,Object.keys(report.phases),steps.length,draws.length]));
    const memory=performance.memory;
    const data={start:report.startedAt,device:report.device,viewport:[innerWidth,innerHeight],mode:rt.save.settings.powerMode,
        seed:rt.save.world.seed,battle:deviceProbe.battle,waves:[waveBefore,wave()],draws,steps,events,costs,initial,final:roster(),shots:rt.projectileCounter-shots,
        widths:deviceProbe.widths.map(([t,w,h])=>[Math.round(t-start),w,h]),
        heap:memory?{used:memory.usedJSHeapSize,total:memory.totalJSHeapSize,limit:memory.jsHeapSizeLimit}:null};
    // Keep multi-minute WebDriver replies below the mobile transport limit.
    if(seconds===300){
        deviceProbe.soakData=JSON.stringify(data);
        return {size:deviceProbe.soakData.length};
    }
    return data;
}

export async function runFlightCheck({device,name,scenes,url,prepare,stageAction,task,seed,runDir,revision,reconnect}){
    const mode=process.env.POWER_MODE??'battery';
    if(!['battery','performance'].includes(mode))throw Error('Use battery or performance');
    const soak=process.env.SOAK==='1';
    if(soak&&(scenes.length!==1||!['arena25','spectator','skirmish3','portraid3'].includes(scenes[0])))
        throw Error('Select one fleet scene for SOAK=1');
    let completed=0;
    for(const scene of scenes){
        const stem=join(runDir,[name,scene,mode].join('-')+(soak?'-soak':''));
        if(await access(stem+'.json').then(()=>true,()=>false))continue;
        // Chrome can keep the entire previous flight in its back/forward cache.
        // Safari can also retain GPU resources across navigations.
        if(completed)device=await reconnect();
        const capture=async()=>{
            console.log(name,scene,mode,'staging',new Date().toISOString());
            const standard=/^(hyperdrive|gatecrossing|gateapproach|gateidle|gateentry)(base)?$/.test(scene)||['open','shardbelt','dogfight','station','thunderhead','veil','breakup'].includes(scene);
            if(standard)await prepare(device,name,scene,url);
            else {
                const {stageBattle}=await import('./device-battles.mjs');
                await stageBattle({device,name,scene,url,task,seed,mode});
            }
            await device.eval(configure,mode);
            if(standard)await task(device,async()=>{
                await new Promise(r=>setTimeout(r,15000));
                if(__VOID_PRIVATEER__.getRuntime().ui.isModalOpen){
                    document.querySelector('[data-ui-command="resume-flight"]')?.click();
                    await new Promise(r=>setTimeout(r,15000));
                }
            });
            if(scene==='dogfight')await device.eval(stageAction,scene,seed,false);
            let data=await task(device,sample,scene,soak?300:10);
            if(soak){
                let json='';
                for(let offset=0;offset<data.size;offset+=64000)
                    json+=await device.eval(i=>deviceProbe.soakData.slice(i,i+64000),offset);
                data=JSON.parse(json);
            }
            if(data.mode!==mode)throw Error('Power mode changed');
            if(scene==='bounty-swarm'&&data.waves[1]<=data.waves[0])throw Error('Missing bounty relief flight');
            if(['skirmish3','portraid3','spectator'].includes(scene)&&!data.steps.some(s=>s[1]===20))
                throw Error('No steps at full fleet strength');
            const timing=summarizeFrames(data.draws.map(d=>d[1]),data.draws.map(d=>d[2]));
            if(['breakup','dogfight'].includes(scene))await device.eval(stageAction,scene,seed,true);
            if(scene==='burst')await device.eval(()=>deviceProbe.burst(performance.now(),[]));
            await writeFile(stem+'.png',await device.shot());
            await writeFile(stem+'.json',JSON.stringify({name,scene,revision,timing,...data}));
            console.log(name,scene,mode,timing.averageFps,timing.p95Ms,timing.framesOver50ms,data.widths,
                'live',Math.max(...data.steps.map(s=>s[1])),'shots',data.shots);
        };
        try{await capture();}
        catch(e){
            if(!/Interrupted flight|Missing game entry|invalid session id|session.+(closed|terminated)|no such window|test page is hidden|Flight startup failed|World seed mismatch|Timed out: stage/i.test(e.message))throw e;
            console.error(name,scene,'retrying',e.message);
            device=await reconnect();
            await capture();
        }
        completed++;
    }
}
