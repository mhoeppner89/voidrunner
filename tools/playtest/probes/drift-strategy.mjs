// node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/drift-strategy.mjs [--seeds 1-2048] [--label run]
// Counterfactual route audit. No actors, physics ticks, combat model or hangar writes.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { Vector3 } from '../../../vendor/three.module.min.js';
import { hashString } from '../../../src/game/random.js';
import { WEAPONS } from '../../../src/game/weapons.js';
import { Drift } from '../../../src/game/multiplayer/drift.js';
import { createDriftLayout, DRIFT_CENTER, DRIFT_RADIUS } from '../../../src/game/multiplayer/driftLayout.js';
import { courseTo, nearestSite, pathLength } from '../../../src/game/multiplayer/driftCourse.js';
import { CORE_SECONDS, GATE_CHARGE, HOLD, MAJOR_SITES, RAID_MINUTES, RESTART_SECONDS,
    cargoValue, km, replaceable, workSeconds } from '../../../src/game/multiplayer/driftRules.js';

const duration = RAID_MINUTES*60;
const round = x => Math.round(x*100)/100;
const count = (table,key) => table[key]=(table[key]??0)+1;
const byRate = (a,b) => b.rate-a.rate || a.seconds-b.seconds;
const byValue = (a,b) => b.value-a.value || a.seconds-b.seconds;
const zero = {distance:0,open:0};

function stage(seed) {
    const match={seed,round:1,driftSeed:hashString('strategy:'+seed),settings:{mode:'drift'},
        remainingSeconds:duration,players:new Map(),connectedPlayers:()=>[]};
    const world={match,center:new Vector3(...DRIFT_CENTER),limit:DRIFT_RADIUS,tick:0,events:[],session:{}};
    const raid=new Drift(world,createDriftLayout({match}));
    assert(raid.stage());
    return raid;
}

// Use the cockpit plot, including shared junctions and its detour limits.
// A mixed course can contain both open and protected sections. A segment
// common to both lanes gets the benefit of the physical cover either way.
function paths(chart,gates,covered) {
    const shelter=new Set(), graph={};
    const key=(a,b)=>a.map(Math.round).join()+'>'+b.map(Math.round).join();
    for(const route of chart.routes)if(route.covered){
        const {points}=route;
        for(let i=1;i<points.length;i++){
            shelter.add(key(points[i-1],points[i]));
            shelter.add(key(points[i],points[i-1]));
        }
    }
    for(const site of chart.sites){
        const legs=graph[site.id]={[site.id]:zero};
        for(const target of [...chart.sites,...gates]){
            if(target===site)continue;
            const route=courseTo(chart,site.position,target,covered);
            const {points}=route;
            assert('covered' in route,'Uncharted direct fallback '+site.id+' to '+target.id);
            let open=0;
            for(let i=1;i<points.length;i++){
                if(!shelter.has(key(points[i-1],points[i])))open+=km(points[i-1],points[i]);
            }
            legs[target.id]={distance:pathLength(points),open};
        }
    }
    return graph;
}

// A deterministic local sweep in drop / hardware order, returning to the
// chart mark. No valuing a sealed compartment, an empty clamp or a kill drop.
function survey(raid,site) {
    const {loot,objects}=raid.sector;
    const items=[], atSite=o=>o.site===site.id;
    let position=site.position, distance=0, work=0, breaches=0, manifest;
    function visit(o) {
        distance+=km(position,o.position);
        position=o.position;
    }
    for(const o of loot.filter(atSite)){
        if(o.inside && !raid.director.door?.open)continue;
        visit(o);
        items.push(o.item);
    }
    for(const o of objects.filter(atSite)){
        if(o.open || ['sentry','bay','decoy'].includes(o.kind))continue;
        visit(o);
        if(o.kind==='pallet' || o.kind==='vault'){
            work+=o.strength*WEAPONS.beam.cooldown;
            breaches++;
        }else{
            work+=workSeconds(o.kind);
            if(o.kind==='tug'){
                const receiver={};
                raid.salvage.read(o,{id:'audit'},receiver);
                manifest=receiver.story?.site;
            }
        }
        items.push(...o.items);
    }
    visit(site);
    const sentry=objects.some(o=>atSite(o) && o.kind==='sentry' && !o.open &&
        (o.active || o===raid.director.trap?.node));
    const activity=raid.sector.activity;
    const hazard=activity?.site===site.id && ['radiation','storm'].includes(activity.kind);
    return {distance,work,items,breaches,manifest,hazard:sentry||hazard};
}

// Take snapshots at event boundaries once per empty raid. This isolates the
// clock from pilot choices. Changes caused by another player, or caused by
// this pilot at an earlier stop, are outside the model.
function timeline(raid,schedule) {
    const {world,sector,chart}=raid;
    const frames=[];
    const times=new Set([0,...schedule.map(e=>e.at)]);
    let activity,reactor,door;
    // The host schedules on whole seconds. Run only its empty event clock,
    // including delayed flares and door movement, never the flight loop.
    for(let at=0;at<duration;at++){
        world.tick=at*60;
        world.match.remainingSeconds=duration-at;
        raid.exits.step();
        raid.director.step([]);
        if(!times.has(at) && activity===sector.activity && reactor===sector.reactor && door===raid.director.door?.open)continue;
        activity=sector.activity;
        reactor=sector.reactor;
        door=raid.director.door?.open;
        const sweeps=Object.fromEntries(chart.sites.map(s=>[s.id,survey(raid,s)]));
        const gates=sector.gates.map(({id,closesAt,fault,surge})=>({id,closesAt,fault,surge}));
        frames.push({at,sweeps,gates});
    }
    return seconds=>frames.findLast(f=>f.at<=seconds);
}

function collect(cargo,items) {
    const hold=[...cargo];
    for(const item of items){
        if(hold.length<HOLD)hold.push(item);
        else {
            const i=replaceable(hold,item);
            if(i>=0)hold[i]=item;
        }
    }
    return hold;
}

function stop(start,id,leg,sweep,speed) {
    return {id,cargo:collect(start.cargo,sweep.items),open:start.open+leg.open,
        seconds:start.seconds+(leg.distance+sweep.distance)/speed+sweep.work,
        hazards:start.hazards+Number(sweep.hazard),breaches:start.breaches+sweep.breaches,manifest:sweep.manifest};
}

// Stop just before the plane to call. The full lane includes the final
// crossing. Sacrifice a core only to salvage an otherwise missed exit.
function charge(gate) {
    return GATE_CHARGE+(gate.fault?RESTART_SECONDS:0)-(gate.surge?CORE_SECONDS:0);
}
function exit(start,leg,gate,speed) {
    let seconds=start.seconds+leg.distance/speed+charge(gate);
    const deadline=duration-gate.closesAt;
    let cargo=start.cargo;
    const burn=!gate.surge && seconds>=deadline && cargo.includes('core') && seconds-CORE_SECONDS<deadline;
    if(burn){
        cargo=[...cargo];
        cargo.splice(cargo.indexOf('core'),1);
        seconds-=CORE_SECONDS;
    }
    const feasible=seconds<deadline;
    const value=feasible?cargoValue(cargo):0;
    return {gate:gate.id,seconds,value,rate:value*60/seconds,feasible,burn,
        open:start.open+leg.open,hazards:start.hazards,breaches:start.breaches,slack:deadline-seconds};
}

function bestExit(rows,avoid) {
    const onTime=rows.filter(r=>r.feasible);
    const safe=onTime.filter(r=>r.gate!==avoid);
    return (safe.length?safe:onTime.length?onTime:rows).sort(byValue)[0];
}

// Only the opening transmission and the *finished first sweep* are known.
// Never rank a destination using its hidden stock, work time or event draw.
function nextStop(graph,gates,atPocket,opening,speed,docket) {
    if(cargoValue(atPocket.cargo)>=1500)return;
    if(atPocket.manifest)return atPocket.manifest;
    if(['rush','massacre','aftershock'].includes(opening.id))return opening.site;
    if(docket && (!['ghost','silent'].includes(opening.id)||opening.site!==docket.bonded))return docket.bonded;
    const choices=[];
    for(const id of MAJOR_SITES){
        if(id===docket?.breached || ['ghost','silent'].includes(opening.id) && id===opening.site)continue;
        for(const gate of gates) {
            if(opening?.id==='blockade' && gate.id===opening.site)continue;
            const distance=graph[atPocket.id][id].distance+graph[id][gate.id].distance;
            const time=distance/speed+charge(gate);
            if(atPocket.seconds+time+30<duration-gate.closesAt)choices.push({id,time});
        }
    }
    return choices.sort((a,b)=>a.time-b.time)[0]?.id;
}

function evaluate({graph,opening,pocket,entry,at,docket},speed) {
    const {gates,sweeps}=at(0);
    const start={id:pocket,seconds:entry/speed,cargo:[],open:0,hazards:0,breaches:0};
    function visit(state,id) {
        const leg=graph[state.id][id];
        return stop(state,id,leg,at(state.seconds+leg.distance/speed).sweeps[id],speed);
    }
    const first=visit(start,pocket);
    const next=nextStop(graph,at(first.seconds).gates,first,opening,speed,docket);
    const avoid=opening.id==='blockade'?opening.site:undefined;
    const mapOnly=nextStop(graph,at(first.seconds).gates,{id:pocket,seconds:first.seconds,cargo:[]},{},speed);
    const plans={}, all=[];
    function finish(state,route) {
        // Commit using current public information. Score that commitment
        // with the actual fault/charge state when the ship gets there.
        const forecast=at(state.seconds).gates.map(g=>exit(state,graph[state.id][g.id],g,speed));
        const rows=gates.map((g,i)=>{
            const leg=graph[state.id][g.id];
            const actual=at(state.seconds+leg.distance/speed).gates[i];
            return {...exit(state,leg,actual,speed),route};
        });
        for(const r of rows)plans[route+'/'+r.gate]=r;
        all.push(...rows);
        const chosen=avoid=>plans[route+'/'+bestExit(forecast,avoid).gate];
        const best=plans[route+'/auto']=chosen();
        if(route===pocket || route.startsWith(pocket+'+')){
            const relative='entry'+route.slice(pocket.length);
            if(route===pocket || MAJOR_SITES.includes(state.id)){
                plans[relative+'/auto']=best;
                for(const r of rows)plans[relative+'/'+r.gate]=r;
            }
            if(route===(next?pocket+'+'+next:pocket))plans.public=chosen(avoid);
        }
    }
    for(const id of Object.keys(sweeps)){
        const state=visit(start,id);
        finish(state,id);
        for(const other of Object.keys(sweeps))if(other!==id)finish(visit(state,other),id+'+'+other);
    }
    const side=pocket.endsWith('east')?'east':'west';
    for(const suffix of ['auto',...gates.map(g=>g.id)]){
        plans['side/'+suffix]=plans[side+'/'+suffix];
        plans['entry+side/'+suffix]=plans[pocket+'+'+side+'/'+suffix];
    }
    plans.mapOnly=plans[(mapOnly?pocket+'+'+mapOnly:pocket)+'/auto'];
    assert(plans.public && plans.mapOnly);
    plans.bestValue=all.reduce((a,b)=>byValue(a,b)<=0?a:b);
    plans.bestRate=all.reduce((a,b)=>byRate(a,b)<=0?a:b);
    assert(plans.bestRate.rate>0 && Number.isFinite(plans.bestRate.rate));
    return plans;
}

// Compare like-for-like starts too. A new best route just because the assigned
// corner changed says little about a memorized policy for a particular spawn.
function changes() {
    const previous=new Map(), routes={}, gates={};
    let comparisons=0,routeChanges=0,gateChanges=0;
    return {
        add(pocket,row) {
            const prior=previous.get(pocket);
            if(prior){
                comparisons++;
                routeChanges+=Number(prior.route!==row.route);
                gateChanges+=Number(prior.gate!==row.gate);
            }
            previous.set(pocket,row);
            count(routes,row.route);
            count(gates,row.gate);
        },
        report:()=>({routes,gates,sameEntry:{comparisons,routeChanges,gateChanges}}),
    };
}

function panel(speed,covered) {
    const policies={}, byOpening={}, variation=Object.fromEntries(['bestRate','bestValue','public','entry/auto','carrier/auto'].map(k=>[k,changes()]));
    let n=0;
    return {
        add(input) {
            const plans=evaluate(input,speed);
            n++;
            const group=byOpening[input.opening.id]??={n:0};
            group.n++;
            for(const name of ['entry/auto','entry+side/auto','carrier/auto','mapOnly','public','bestRate']){
                group[name]=(group[name]??0)+plans[name].rate;
            }
            for(const [name,r] of Object.entries(plans)){
                const p=policies[name]??={value:0,rate:0,seconds:0,open:0,hazards:0,breaches:0,late:0,burns:0,blockade:0,
                    bestRate:0,bestValue:0,within10pctRate:0,beatsPublicRate:0,tiesPublicRate:0};
                for(const key of ['value','rate','seconds','open','breaches','hazards'])p[key]+=r[key];
                p.late+=Number(!r.feasible);
                p.burns+=Number(r.burn);
                p.blockade+=Number(input.opening?.id==='blockade' && r.gate===input.opening.site);
                p.bestValue+=Number(r.value===plans.bestValue.value);
                p.bestRate+=Number(r.rate===plans.bestRate.rate);
                p.within10pctRate+=Number(r.rate>=.9*plans.bestRate.rate);
                p.beatsPublicRate+=Number(r.rate>plans.public.rate);
                p.tiesPublicRate+=Number(r.rate===plans.public.rate);
                variation[name]?.add(input.pocket,r);
            }
            return plans;
        },
        report(){
            const fixed=Object.keys(policies).filter(k=>k.includes('/') && !k.endsWith('/auto'));
            const highest=(list,key)=>list.reduce((a,b)=>policies[a][key]>=policies[b][key]?a:b);
            const auto=Object.keys(policies).filter(k=>k.endsWith('/auto'));
            const top={fixedRate:highest(fixed,'rate'),fixedValue:highest(fixed,'value'),fixedNearBest:highest(fixed,'within10pctRate'),
                autoRate:highest(auto,'rate'),autoValue:highest(auto,'value')};
            for(const p of Object.values(policies)){
                for(const key of ['value','rate','seconds','open','breaches','hazards'])p[key]=round(p[key]/n);
            }
            for(const group of Object.values(byOpening)){
                for(const name in group)if(name!=='n')group[name]=round(group[name]/group.n);
            }
            return {speed,covered,n,top,byOpening,variation:Object.fromEntries(Object.entries(variation).map(([k,v])=>[k,v.report()])),policies};
        },
    };
}

// Separate schedule counterfactual. No future schedule information goes into
// pilot decisions. Wait at the entry pocket, with that pocket's actual sweep, and
// ask how much of a scheduled window remains on reaching its public landmark.
function timing(schedule,input,events,speed) {
    const {graph,pocket,entry,at}=input;
    const {sweeps}=at(entry/speed);
    const initial=stop({seconds:entry/speed,cargo:[],open:0,hazards:0,breaches:0},pocket,zero,sweeps[pocket],speed);
    const choose=state=>bestExit(at(state.seconds).gates.map(g=>exit(state,graph[state.id][g.id],g,speed)));
    const immediate=choose(initial);
    for(const e of schedule) {
        const stats=events[e.kind]??={scheduled:0,siteWindows:0,arrive:0,arriveAndExit:0,
            gateChangeByDelay:0,gateChangeByDetour:0,otherOrigins:0,otherInTime:0,sites:{}};
        stats.scheduled++;
        count(stats.sites,e.site??'unknown');
        const state={...initial,seconds:Math.max(initial.seconds,e.at)};
        const waited=choose(state);
        if(waited.feasible && waited.gate!==immediate.gate)stats.gateChangeByDelay++;
        if(!sweeps[e.site])continue;
        const arrival=state.seconds+graph[pocket][e.site].distance/speed;
        if(!e.duration){
            // Distress broadcasts have no expiry. Skip the ship that was
            // already worked at the entry pocket in this counterfactual.
            if(e.site===pocket)continue;
            stats.responseSeconds=round((stats.responseSeconds??0)+arrival-e.at);
        }else{
            // The radiation warning precedes ignition by 20 seconds.
            const window=e.duration+(e.kind==='radiation'?20:0);
            for(const origin of Object.keys(sweeps))if(origin!==e.site){
                stats.otherOrigins++;
                if(graph[origin][e.site].distance/speed<window)stats.otherInTime++;
            }
            if(arrival>=e.at+window){
                stats.siteWindows++;
                continue;
            }
        }
        stats.siteWindows++;
        stats.arrive++;
        const after=choose({...state,id:e.site,seconds:arrival});
        if(after.feasible){
            stats.arriveAndExit++;
            if(waited.gate!==after.gate)stats.gateChangeByDetour++;
        }
    }
}

const {values}=parseArgs({options:{seeds:{type:'string',default:'1-2048'},label:{type:'string'}}});
assert(/^\d+(-\d+)?$/.test(values.seeds),'--seeds 718 or --seeds 1-2048');
const [first,last=first]=values.seeds.split('-').map(Number);
assert(first<=last && last<=0xffffffff);
const label=values.label??values.seeds;
assert(/^[\w-]{1,80}$/.test(label));
const panels=[panel(40,false),panel(40,true),panel(30,false)];
const layouts=new Set(), scenarios={}, entries={}, events={}, samples=[];
for(let seed=first;seed<=last;seed++){
    try {
        const raid=stage(seed), {chart,sector,layout}=raid;
        const start=layout.starts[0], pocket=nearestSite(chart,start.aim).id;
        assert(!MAJOR_SITES.includes(pocket));
        const schedule=structuredClone(raid.director.schedule);
        const at=timeline(raid,schedule), {gates,sweeps}=at(0);
        const input={pocket,entry:km(start.position,start.aim),at,opening:raid.director.opening,docket:raid.director.docket,graph:paths(chart,sector.gates,false)};
        const fast=panels[0].add(input);
        panels[1].add({...input,graph:paths(chart,sector.gates,true)});
        panels[2].add(input);
        timing(schedule,input,events,40);
        layouts.add(JSON.stringify(chart.sites.map(s=>s.position)));
        count(entries,pocket);
        const scenario=raid.director.scenario;
        count(scenarios,scenario);
        if(samples.length<5 || scenarios[scenario]===1)samples.push({seed,driftSeed:raid.world.match.driftSeed,
            pocket,scenario,gates,sweeps,public:fast.public,bestRate:fast.bestRate,bestValue:fast.bestValue});
    } catch (error) {
        throw new Error('Drift strategy seed '+seed,{cause:error});
    }
}
for(const stats of Object.values(events)){
    if(stats.responseSeconds)stats.responseSeconds=round(stats.responseSeconds/stats.siteWindows);
}
const report={first,last,uniqueSiteLayouts:layouts.size,scenarios,entries,
    method:[
        'Empty host, round 1, seat 0, private driftSeed = hashString("strategy:"+seed). No simulation, survival or win estimates.',
        'One or two distinct full site sweeps. Entry is the assigned pocket. A lane through another site does not collect it.',
        'Host stock at site arrival, sampled on the empty director clock at event boundaries (1 Hz). No feedback from previous stops. Straight local hops via loose drops then hardware and back, one beam interval per clamp hit or host work time. Includes automatically opened bays. Excludes player-triggered unlocks, multi-site bonuses, sentry and combat drops.',
        'Public cockpit courses only, fastest or covered. Shared covered segments count as sheltered on both. No direct shortcuts. Fixed effective speed. No turn, search, collision or combat time.',
        'Public gates only. Commit with current public data, then apply surge or restart at gate arrival. Spend one core only to rescue a missed deadline. Late plans earn zero. No other callers.',
        'Public sweeps entry, leaves at 1500 credits or follows a tug manifest, then favors rush, massacre or aftershock reports followed by the recovered freight docket. Otherwise minimizes travel via a major with 30s work allowance, avoiding reported ghost or silent sites. Avoids a reported blockade if feasible. mapOnly always seeks a major using the chart and gate timing, ignoring discoveries and radio.',
        'side means the east or west cruiser on the entry side. A/B/C are fixed. auto chooses highest retained cargo then earliest exit from observed stock. bestRate and bestValue are hindsight across all fixed itineraries, with faster ties first.',
        'Per-policy means: value in credits, rate in credits/min, seconds including late attempts, open in unprotected chart units excluding entry and local work, clamp breaches and site arrivals with an active sentry, trap, storm or radiation per attempt. byOpening reports mean credits/min. Other fields count seeds, ties included for maxima.',
        'Variation counts consecutive seeds per entry pocket. Scheduled events are separate hypothetical trips at speed 40 from the entry after waiting for the event. Site arrival only, no event loot, work or encounter odds. Gate changes compare waiting vs immediate, then detour vs waiting. otherInTime checks immediate travel from every other site against the nominal duration including flare warning. Distress uses mean response seconds to other pockets without expiry. Some effects persist after their broadcast. These are timing checks, not expiry or availability guarantees.',
    ],events,panels:panels.map(p=>p.report()),samples};
const dir='output/drift-proc', file=dir+'/strategies-'+label+'.json';
await mkdir(dir,{recursive:true});
await writeFile(file,JSON.stringify(report,null,2)+'\n');
console.log({file,first,last,uniqueSiteLayouts:layouts.size,scenarios});
for(const {speed,covered,top,policies} of report.panels){
    console.log({speed,covered,top});
    console.table(Object.fromEntries(['entry/A','entry/B','entry/C','carrier/auto','entry+side/auto',top.fixedRate,top.autoRate,
        'mapOnly','public','bestRate','bestValue'].map(k=>[k,policies[k]])));
}
