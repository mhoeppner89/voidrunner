// node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/drift-expedition.mjs --mode solo --seeds 1-5
// Defaults to 1-100 in each mode, serially. --seats 2|3|4 overrides the Crew/Rivals rotation.
// --trace prints pilot decisions to stderr for a small reproduction. No browser or saved hangar.
import assert from 'node:assert/strict';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { getPriority, setPriority } from 'node:os';
import { parseArgs } from 'node:util';
import { fieldWorld } from '../../../tests/helpers/field-world.mjs';
import { prepareDriftField } from '../../../src/game/multiplayer/driftLayout.js';
import { RAID_MINUTES } from '../../../src/game/multiplayer/driftRules.js';
import { Pilot, clock, risks } from './drift-pilot.mjs';
import { MatchBotEnvironment } from '../../../src/game/multiplayer/matchBots.js';
import { MatchField } from '../../../src/game/multiplayer/matchField.js';
import { matchFieldData } from '../../../src/game/multiplayer/matchFieldData.js';
import { createMultiplayerMatch } from '../../../src/game/multiplayer/matchRules.js';
import { receiverView } from '../../../src/game/multiplayer/matchSensors.js';
import { DEPLOYMENT_TICKS, MATCH_STEP, MatchWorld } from '../../../src/game/multiplayer/matchWorld.js';

const modes = ['solo','crew','rivals'];
const { values } = parseArgs({options:{
    mode:{type:'string',default:'all'}, seeds:{type:'string',default:'1-100'},
    seats:{type:'string'}, trace:{type:'boolean'}, label:{type:'string'}, policy:{type:'string'},
}});
const selected = values.mode.toLowerCase()==='all' ? modes : [...new Set(values.mode.toLowerCase().split(','))];
assert(selected.every(m=>modes.includes(m)), '--mode solo|crew|rivals|all or a comma-separated list');
assert(values.seats===undefined || /^[234]$/.test(values.seats), '--seats 2|3|4');
assert(!values.policy || ['nearby','freight'].includes(values.policy),'--policy nearby|freight');
const seeds = new Set();
for (const part of values.seeds.split(',')) {
    assert(/^\d+(-\d+)?$/.test(part), '--seeds 1-100 or e.g. 4,21-23,718');
    const [first,last=first] = part.split('-').map(Number);
    assert(last>=first && last<=0xffffffff && last-first<10000, 'Invalid seed range');
    for(let i=first;i<=last;i++)seeds.add(i);
}
const label = values.label ?? [selected.join('-'),values.seeds,values.seats,values.policy].filter(Boolean).join('-');
assert(/^[\w,-]{1,160}$/.test(label), 'Choose a short filename with --label');
const dir = process.env.VR_OUTPUT_DIR || 'output/drift-proc', output = dir+'/expedition-'+label+'.json';
const millis = () => Number(process.hrtime.bigint())/1e6;
const round = value => Math.round(value*100)/100;

function sortie(mode,seed){
    const start=millis();
    const count=mode==='solo'?1:Number(values.seats) || 2+Math.floor(seed/3)%3;
    const match=createMultiplayerMatch({hostId:'host',seed,settings:{mode:'drift',friendlyFire:mode!=='crew'}});
    for(let i=1;i<count;i++)assert(match.addPlayer('g'+i,'Pilot '+i).ok);
    const humans=match.connectedHumans();
    for(const p of humans)assert(match.driftReady(p.id,{shipId:'wayfarer',gear:{guns:null,utility:null},ready:true}).ok);
    assert(match.start('host').ok);
    const field=fieldWorld(seed,{arena:true});
    prepareDriftField(field,match);
    field.stageArenaSite(match.settings.siteId,false);
    const scripts=new Map();
    function onEvents(events){
        for(const e of events){
            const result=scripts.get(e.type==='drift'?e.audience:e.targetId)?.result;
            if(!result)continue;
            if(e.collision)result.collisions++;
            if(e.cause && e.killed)result.cause=e.cause;
            if(e.type==='drift' && e.action==='dispatch') (result.radio??=[]).push(e.kind);
            if(e.type!=='drift')continue;
            if(e.action==='take'){
                result.pickup??=clock(world.tick);
                result.pickups++;
            }
            if(e.action==='call' || e.action==='rush')result.call??=clock(world.tick);
            if(values.trace)console.error(clock(world.tick),e.audience,e.action,e.gate??e.item??e.site??'');
        }
    }
    function publish(){
        if(world.tick<DEPLOYMENT_TICKS || match.phase!=='playing')return;
        const frame=world.snapshot();
        for(const p of humans){
            if(!p.alive)continue;
            const local=receiverView(world,frame,p.id);
            const me=local.actors.find(a=>a.id===p.id);
            const {packet,command}=scripts.get(p.id).fly(local,me,world.drift.view(p.id),p.sortie.cargo);
            world.receiveInput(p.id,packet);
            if(command)world.drift.activate(p.id,...command);
        }
    }
    const world=new MatchWorld(match,new MatchField(matchFieldData(field)),onEvents,publish);
    for(const actor of world.actors())assert(world.spawn(actor));
    assert(world.drift.stage());
    const terrain=new MatchBotEnvironment(world);
    const traffic=[...world.bots.keys()].map(id=>({id,stopped:0,longestStop:0}));
    for(const [seat,p] of humans.entries()){
        assert(p.actor.dark && p.actor.shipId==='wayfarer' && !world.bots.has(p.id));
        const risk=values.policy?'typical':risks[(seed+2+(mode==='rivals'?seat:0))%risks.length];
        scripts.set(p.id,new Pilot(seat,risk,world.fittingFor(p.id),p.actor.stats,terrain,values.trace,values.policy));
    }

    // Only the incremental terrain roadmap uses wall-time deadlines in the
    // synchronous simulation. Meter its budget checks in fixed work units
    // so a GC pause or competing process cannot change a seeded decision.
    // Always use the real monotonic process clock for the measurements.
    const real=globalThis.performance;
    const begin=millis();
    let checks=0, slow=0, maxMs=0;
    try{
        globalThis.performance={now:()=>++checks/64};
        while(match.phase==='playing'){
            const t=millis();
            world.advance(MATCH_STEP);
            const ms=millis()-t;
            if(ms>MATCH_STEP*1000)slow++;
            maxMs=Math.max(maxMs,ms);
            if(world.tick>DEPLOYMENT_TICKS && world.tick%60===0){
                for(const flight of traffic){
                    const p=match.players.get(flight.id);
                    flight.stopped=p.alive && p.actor && Math.hypot(...p.actor.velocity)<3 ? flight.stopped+1 : 0;
                    if(flight.stopped>flight.longestStop){
                        flight.longestStop=flight.stopped;
                        flight.stopEnd=clock(world.tick);
                    }
                }
            }
            for(const p of humans){
                const script=scripts.get(p.id), r=script.result;
                if(r.outcome || !p.sortie.outcome)continue;
                r.outcome=p.sortie.outcome;
                r.at=clock(world.tick);
                r.exit=p.sortie.exit;
                r.cargo=[...p.sortie.cargo];
                if(r.outcome!=='extracted')r.destination=script.dest;
                if(r.outcome==='destroyed')r.killer=r.cause??p.loss?.killer??'collision';
            }
            assert(world.tick<=DEPLOYMENT_TICKS+RAID_MINUTES*60/MATCH_STEP+1,'Raid clock did not end');
        }
    }finally{
        globalThis.performance=real;
    }
    const pilots=[...scripts.values()].map(s=>s.result);
    assert(pilots.every(p=>p.outcome),'Missing human outcome');
    const director=world.drift.director;
    return {mode,seed,policy:values.policy,opening:director.opening,rescue:director.rescue,breach:director.breach,
        bonded:director.docket.bonded,activated:director.shifts.index,opened:!!director.door.open,pilots,traffic,ticks:world.tick,setupMs:round(begin-start),simMs:round(millis()-begin),
        maxStepMs:round(maxMs),overBudget:slow};
}

function times(values) {
    const seen=values.filter(Number.isFinite).sort((a,b)=>a-b);
    const q=f=>{
        if(!seen.length)return null;
        const index=(seen.length-1)*f, left=Math.floor(index);
        return round(seen[left]+(seen[Math.ceil(index)]-seen[left])*(index-left));
    };
    return {n:seen.length,missing:values.length-seen.length,p10:q(.1),p50:q(.5),p90:q(.9)};
}

function stats(pilots){
    const count=fn=>pilots.filter(fn).length;
    const out=pilots.filter(p=>p.outcome==='extracted');
    return {pilots:pilots.length,discovery:times(pilots.map(p=>p.discovery)),under45:count(p=>p.discovery!==null && p.discovery<45),
        pickup:times(pilots.map(p=>p.pickup)),hostile:times(pilots.map(p=>p.hostile)),
        hostile90to240:count(p=>p.hostile>=90 && p.hostile<=240),calls:count(p=>p.call!==null),
        green:count(p=>p.green!==null),extracted:out.length,exitPercent:round(100*out.length/pilots.length),
        exitTime:times(out.map(p=>p.at)),destroyed:count(p=>p.outcome==='destroyed'),stranded:count(p=>p.outcome==='stranded'),
        lost:count(p=>p.outcome==='lost')};
}

function summarize(runs){
    const summary={};
    for(const mode of selected){
        const raids=runs.filter(r=>r.mode===mode);
        if(!raids.length)continue;
        const pilots=raids.flatMap(r=>r.pilots);
        const sum=key=>raids.reduce((n,r)=>n+r[key],0);
        const byRisk={};
        for(const risk of risks){
            const group=pilots.filter(p=>p.risk===risk);
            if(group.length)byRisk[risk]=stats(group);
        }
        summary[mode]={raids:raids.length,...stats(pilots),byRisk,
            anyOut:raids.filter(r=>r.pilots.some(p=>p.outcome==='extracted')).length,
            allOut:raids.filter(r=>r.pilots.every(p=>p.outcome==='extracted')).length,
            performance:{setupMs:round(sum('setupMs')),simMs:round(sum('simMs')),ticks:sum('ticks'),
                msPerStep:round(sum('simMs')/sum('ticks')),overBudget:sum('overBudget'),
                maxStepMs:Math.max(...raids.map(r=>r.maxStepMs))}};
    }
    return summary;
}

setPriority(Math.max(10,getPriority()));
await mkdir(dir,{recursive:true});
const runs=[];
const notes=[
    'Seconds from end of deployment. One row per stock Hestia. Discovery is the first loose cargo or confirmed salvage contact, excluding bearings and distant silhouettes.',
    'Hostile is the first non-wing track on a pilot’s filtered radar. Unclassified returns are excluded. Null means never seen before the sortie ended. Percentiles use observed times only.',
    'Calls are accepted requests. Green is a pilot starting a crossing run on an open gate. Only a host-confirmed extraction counts. Cargo on a loss is forfeited.',
    'All human seats are scripted. They use public courses, normal controls, local terrain steering, visible salvage and defensive fire. Crew share a risk profile and favor nearby team objectives. Rivals rotate profiles independently.',
    'Cautious pilots head out after a pocket. Typical pilots try another wreck. Aggressive pilots seek two larger wrecks and breach caches. Hull damage and the remaining clock can prompt an earlier departure.',
    'Traffic records consecutive one-second samples below speed 3 for each live NPC. This includes deliberately waiting for a gate to charge.',
    'Serial 60 Hz headless host, including scripted controls, collision, active bots and damage. Roadmap clock uses 64 deadline checks per ms for repeatability. Real process timings exclude rendering, network and file writes.',
];
if(values.policy)notes.push('Matched two-stop policy: '+values.policy+
    '. Same starter, first wreck, two-item budget at the second, defensive fire and exit logic. Nearby chooses by chart distance. Freight reads the recovered docket and avoids a live radiation field.');
const lastSeed=[...seeds].at(-1);
for(const mode of selected)for(const seed of seeds){
    const raid=sortie(mode,seed);
    runs.push(raid);
    const last=runs.length===selected.length*seeds.size;
    if(last || runs.length===1 || runs.length%5===0 || seed===lastSeed){
        const summary=summarize(runs);
        await writeFile(output+'.tmp',JSON.stringify({notes,summary,runs})+'\n');
        await rename(output+'.tmp',output);
        console.error(runs.length+'/'+selected.length*seeds.size,mode,seed,'->',output);
        if(last)for(const [name,{byRisk,...totals}] of Object.entries(summary))console.log(name,JSON.stringify(totals));
    }
}
