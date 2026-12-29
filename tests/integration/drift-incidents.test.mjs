import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { approach, raid } from '../helpers/drift-world.mjs';
import { BREACHES, CHANGES, DISTRESS, OPENINGS, encounterPlan } from '../../src/game/multiplayer/driftEncounterPlan.js';
import { DISPATCH } from '../../src/game/multiplayer/driftDispatch.js';
import { DRIFT_CARGO, createDriftHangar, driftShop, driftTrade, launchDrift, settleDrift } from '../../src/game/multiplayer/driftHangar.js';
import { gateCommand, workSeconds, STORM_GAIN } from '../../src/game/multiplayer/driftRules.js';
import { DE_CATALOG } from '../../src/game/i18n-de.js';

const v=p=>new Vector3(...p);
const example=raid(1,718,true,{practice:false});
// Select a real room draw rather than editing the running director. The
// scheduler picks its opening, distress call and lock before choosing sites.
function draw(group,id,seats=1){
    const sample=example.drift;
    const match={...example.match};
    for(let driftSeed=0;driftSeed<2000;driftSeed++){
        match.driftSeed=driftSeed;
        if(encounterPlan({...sample,world:{match}})[group]!==id)continue;
        const w=raid(seats,718,true,{practice:false,driftSeed});
        const r=w.drift,d=r.director,p=w.match.players.get('host'),s=r.surveys.get('host');
        assert.equal(d[group],id);
        return {w,r,d,p,s,a:p.actor};
    }
    assert.fail('No draw for '+group+' '+id);
}

function power({w,r,a},o) {
    approach(a,o,84);
    r.activate(a.id,o.id,'power');
    assert.equal(o.working,a.id,o.id);
    w.tick+=workSeconds(o.kind)*60;
    r.salvage.step();
    assert.ok(o.open);
}

function at(w,seconds,actors=[]){
    w.tick+=12-w.tick%12;
    w.match.remainingSeconds=900-seconds;
    w.drift.director.step(actors);
}

function scan(s){
    s.next=0;
    s.scan(s.pilot.actor);
    return structuredClone(s.view());
}

test('a contact stays on a distant chart until that pilot can see it has been searched',()=>{
    const ctx=draw('rescue','deserted',2);
    const {d,r,a,s}=ctx;
    const other=r.surveys.get('g1');
    d.mark(other,d.pod);
    const site=r.chart.sites.find(o=>o.id===d.docket.bonded);
    a.position.splice(0,3,...site.position);
    scan(s);
    const vault=r.sector.objects.find(o=>o.kind==='vault'&&o.site===site.id);
    vault.open=true;
    approach(a,vault,80);
    assert.ok(scan(s).docket.opened);
    assert.equal(d.docket.opened,undefined);
    power(ctx,d.pod);
    assert.ok(s.fixes.find(o=>o.kind==='pod').spent);
    assert.ok(!other.fixes.find(o=>o.kind==='pod').spent);
    approach(other.pilot.actor,d.pod,85);
    assert.ok(scan(other).fixes.find(o=>o.kind==='pod').spent);
    power(ctx,r.salvage.freighter);
    assert.ok(s.answered);
    assert.ok(!other.answered);
});

test('the room cycles all eight openings without disclosing the undealt deck, cargo, or another pilot’s lead',()=>{
    const {w,r,p,s,d}=draw('scenario','exchange',2);
    const match=w.match;
    assert.equal(new Set(OPENINGS).size,8);
    assert.deepEqual(new Set(Array.from({length:8},(_,i)=>encounterPlan({...r,world:{match:{...match,round:i+1}}}).scenario)),new Set(OPENINGS));
    const box=r.salvage.blackBoxSite;
    assert.notEqual(d.docket.breached,box);
    assert.notEqual(d.docket.bonded,box);
    assert.equal(r.sector.loot.filter(l=>l.inside).length,1);
    const booth=match.players.get('bot:quill').actor;
    assert.equal(booth.consignment,'prototype');
    assert.ok(!JSON.stringify(w.snapshot()).includes('consignment'));
    assert.equal(scan(s).docket,undefined);
    assert.equal(scan(s).job,undefined);
    const host=match.snapshot('host',r.view('host'));
    assert.deepEqual(host.sector.opening,d.opening);
    assert.equal(host.driftSeed,undefined);
    const frame=JSON.stringify(host);
    for(const field of ['driftSeed','schedule','blackBoxSite','wreckSite','consignment','"bonded"','"breachSite"','"prototype"'])
        assert.ok(!frame.includes(field),field);
    const choice=r.chart.sites.find(o=>o.id===d.docket.bonded);
    p.actor.position.splice(0,3,...choice.position);
    assert.deepEqual(scan(s).docket,d.docket);
    assert.equal(r.view('g1').docket,undefined);
    assert.ok(r.sector.objects.find(o=>o.kind==='vault'&&o.site===choice.id).items.includes('bullion'));
    assert.equal(r.sector.objects.find(o=>o.kind==='vault'&&o.site===d.docket.breached).open,true);
    d.revealDoor(s);
    assert.ok(r.view('host').job);
    assert.equal(r.view('g1').job,undefined);
    const buyer=match.players.get('bot:latch');
    const deal={from:booth.id,to:buyer.id,site:d.focus,position:buyer.actor.position};
    assert.ok(d.handoff(deal));
    assert.equal(d.handoff(deal),false);
    assert.equal(booth.consignment,undefined);
    assert.deepEqual(buyer.sortie.cargo,['prototype']);
    r.destroyed(buyer,buyer.actor);
    assert.equal(r.sector.loot.filter(l=>l.item==='prototype'&&!l.inside).length,1);
});

test('each field event, reply and carrier instruction has real English and German wording',()=>{
    const cards=[...OPENINGS,...BREACHES,...CHANGES,...DISTRESS];
    assert.equal(new Set(cards).size,32);
    for(const id of cards)assert.ok(DISPATCH[id],id);
    for(const [,title,line] of Object.values(DISPATCH)){
        assert.ok(line.length>=15);
        for(const str of [title,line])assert.ok(DE_CATALOG[str],str);
    }
});

for(const code of BREACHES)test('real carrier release · '+code,()=>{
    const ctx=draw('breach',code,2),{d,w,r,a,p,s}=ctx;
    const room=d.room,center=room.point(-24,0,84),prize=d.prize;
    a.position.splice(0,3,...center);
    const sight=()=>w.session.lineBlocked(v(center),v(prize.position));
    assert.equal(sight(),true);
    assert.ok(r.salvage.trace(v(center),v(prize.position),null,a)?.t<1);
    assert.equal(scan(s).job.id,code);
    assert.ok(p.sortie.intel.includes('lock'));
    assert.equal(scan(s).loot.some(l=>l.id===prize.id),false);
    // The crate is close enough for a scoop right through the closed plate.
    a.position.splice(0,3,...room.point(-24,0,4));
    r.collect(a,p.sortie);
    assert.ok(!p.sortie.cargo.includes('prototype'));
    const relay=id=>r.sector.objects.find(o=>o.kind==='relay'&&o.site===id);
    switch(code){
        case 'blast':
            at(w,65);
            assert.equal(r.sector.warning.site,'carrier');
            assert.equal(d.door.moving,undefined);
            at(w,85);
            assert.equal(r.sector.activity.kind,'radiation');
            break;
        case 'twins':
            power(ctx,relay('carrier'));
            assert.ok(!d.door.moving);
            assert.deepEqual(s.job,{id:'second',site:'battleship'});
            power(ctx,relay('battleship'));
            break;
        case 'voice':power(ctx,d.pod);break;
        case 'logbook':power(ctx,r.salvage.tug);break;
        case 'interlock':power(ctx,d.batteries[0].node);break;
        case 'resonance':
            a.position.splice(0,3,...room.point(-24,0,-134));
            r.pulse(a);
            assert.ok(!d.door.moving,'a pulse cannot pass through the rear wall');
            a.position.splice(0,3,...room.point(-24,0,730));
            r.pulse(a);
            assert.ok(!d.door.moving);
            a.position.splice(0,3,...center);
            r.pulse(a);
            break;
        case 'wreckkey':power(ctx,d.wreck);break;
        case 'override':{
            const vault=r.sector.objects.find(o=>o.id==='vault-carrier');
            assert.ok(!vault.open);
            approach(a,vault,85);
            p.sortie.cargo.push('cipher');
            r.activate(a.id,vault.id,'unlock');
            assert.ok(!p.sortie.cargo.includes('cipher'));
            break;
        }
    }
    assert.equal(d.door.moving,true);
    assert.equal(sight(),true);
    assert.equal(s.job.fix,'bay');
    assert.equal(r.view('g1').job.id,'door');
    w.tick=d.door.until-150;
    d.step([]);
    assert.equal(room.progress,.5);
    w.tick+=150;
    d.step([]);
    assert.equal(sight(),false);
    assert.equal(d.door.open,true);
    assert.equal(r.salvage.trace(v(center),v(prize.position),null,a),null);
    a.position.splice(0,3,...center);
    assert.ok(scan(s).loot.some(l=>l.id===prize.id));
    a.position.splice(0,3,...room.point(-24,0,-12));
    r.collect(a,p.sortie);
    assert.ok(p.sortie.cargo.includes('prototype'));
    assert.equal(s.job.id,'cleared');
    assert.equal(s.job.recovered,true);
    assert.equal(r.view('g1').job.id,'door','no distant giveaway');
    const other=r.surveys.get('g1');
    other.pilot.actor.position.splice(0,3,...center);
    assert.deepEqual(scan(other).job,{id:'cleared',site:'carrier'});
    d.openDoor();
    assert.equal(d.prize,undefined);
});

for(const code of DISTRESS)test('listening and responding to a distress call · '+code,()=>{
    const ctx=draw('rescue',code,2),{d,w,r,a,p,s}=ctx;
    const f=r.salvage.freighter, receiver=r.surveys.get('g1');
    receiver.pilot.sortie.intel.push('band');
    const due=d.schedule[0].at;
    at(w,due);
    const loop=code==='trap'||code==='deserted';
    assert.equal(s.reports[0].id,loop?'loop':code);
    assert.equal(receiver.reports[0].id,code);
    if(code==='trap'){
        assert.equal(s.fixes,undefined);
        assert.equal(receiver.fixes[0].kind,'sentry');
        assert.equal(d.trap.node.active,undefined);
    }
    if(code==='overload'){
        assert.equal(900-r.sector.warning.startsAt,due+240);
        at(w,due+150);
        assert.ok(!r.sector.activity?.leak);
    }
    if(code==='mayday')a.shield=1;
    if(code==='medic')a.hull=a.maxHull-42;
    power(ctx,f);
    assert.ok(p.sortie.intel.includes('band'));
    const contents=r.sector.loot.filter(l=>v(l.position).distanceTo(v(f.position))<100).map(l=>l.item);
    switch(code){
        case 'mayday':assert.equal(a.shield,a.maxShield);assert.ok(contents.includes('cipher'));break;
        case 'trap':assert.equal(d.trap.node.active,true);assert.equal(s.reports[0].id,'ambush');break;
        case 'deserted':
            assert.equal(contents.length,0);
            assert.equal(s.reports[0].site,d.podSite);
            assert.equal(s.fixes.at(-1).kind,'pod');
            assert.ok(d.pod.items.includes('utility:thrusters-mk2'));
            break;
        case 'ferry':{
            assert.equal(s.reports[0].id,'findPod');
            assert.ok(!d.shifts.delivered);
            const second=receiver.pilot.actor;
            power({...ctx,a:second},d.pod);
            assert.ok(d.shifts.delivered);
            assert.equal(s.reports[0].id,'aboard');
            assert.equal(receiver.reports[0].id,'transferred');
            assert.equal(receiver.reports[0].site,d.pod.site);
            const drops=r.sector.loot.filter(l=>v(l.position).distanceTo(v(d.pod.position))<100);
            assert.deepEqual(drops.map(l=>l.item),['cells','utility:recovery-shield','cipher']);
            assert.equal(new Set(drops.map(l=>l.position.join(','))).size,3);
            r.salvage.release(d.pod,second,'salvage');
            assert.equal(r.sector.loot.filter(l=>v(l.position).distanceTo(v(d.pod.position))<100).length,3);
            break;
        }
        case 'outlaw':assert.ok(contents.includes('cipher'));assert.ok(['D','E'].includes(s.reports[0].site));break;
        case 'medic':
            assert.equal(a.repairUntil,w.tick+360);
            r.step([a]);
            assert.ok(a.hull>a.maxHull-42);
            break;
        case 'overload':assert.ok(!d.shifts.leak && !r.sector.warning?.leak);break;
        case 'courier':assert.ok(d.wreck.items.includes('gun:ripper'));assert.equal(s.fixes.at(-1).kind,'wreckage');break;
    }
    const delivered=s.reports.length;
    d.shifts.distress(due);
    assert.equal(s.reports.length,delivered,'a recovered ship stays off the air');
});

test('an early pod rescue changes the outgoing call and the last pilot gets the actual pickup location',()=>{
    const ctx=draw('rescue','ferry',2),{d,w,r,s}=ctx;
    const second=r.surveys.get('g1');
    power(ctx,d.pod);
    assert.equal(s.reports[0].id,'findShip');
    at(w,d.schedule[0].at);
    assert.equal(s.reports[0].id,'findShip');
    assert.equal(second.reports[0].id,'standby');
    assert.ok(!second.fixes,'the crew can ask for power without disclosing the pod');
    power({...ctx,a:second.pilot.actor},r.salvage.freighter);
    assert.equal(s.reports[0].id,'aboard');
    assert.equal(second.reports[0].id,'transferred');
    assert.equal(second.reports[0].site,r.salvage.freighter.site);
    assert.ok(![...s.reports,...second.reports].some(r=>['ferry','standby','findPod','findShip'].includes(r.id)));
});

test('a survivor reached before a recorded call is recognised by the pilot who rescued them',()=>{
    const ctx=draw('rescue','deserted',2),{d,w,r,s}=ctx;
    power(ctx,d.pod);
    at(w,d.schedule[0].at);
    assert.equal(s.reports[0].id,'matchPod');
    assert.equal(r.surveys.get('g1').reports[0].id,'loop');
    power(ctx,r.salvage.freighter);
    assert.ok(!s.reports.some(r=>r.id==='emptyPod'));
});

test('the wrecked expedition left a recording that can lead a searcher to the pod',()=>{
    const ctx=draw('scenario','massacre',2),{d,r,s}=ctx;
    power(ctx,d.wreck);
    assert.ok(s.reports.some(m=>m.id==='launchTrace'&&m.site===d.podSite));
    assert.ok(s.fixes.some(f=>f.id==='fix-'+d.podSite));
    assert.equal(r.surveys.get('g1').reports,undefined);
});

test('deal with a lure early and its transmitter never brings a destroyed sentry back',()=>{
    const ctx=draw('rescue','trap'),{w,r,d,a,s}=ctx;
    const gun=d.trap.node;
    approach(a,gun,95);
    for(let i=0;i<3;i++)r.salvage.trace(v(a.position),v(gun.position),null,a);
    assert.ok(gun.open);
    assert.ok(!s.pilot.sortie.intel.includes('iff'));
    at(w,d.schedule[0].at);
    power(ctx,r.salvage.freighter);
    assert.ok(!gun.active);
    assert.equal(s.reports[0].id,'disarmed');
});

test('a guest can take over an interrupted public repair, and a surge shortens only the next call',()=>{
    const {w,r,d,p,a}=draw('scenario','blockade',2);
    const gate=r.sector.gates.find(g=>g.id===d.gateId),other=w.match.players.get('g1').actor;
    assert.equal(gate.fault,true);
    approach(a,gate,178);
    approach(other,gate,218);
    r.activate('host',gate.id,'call');
    assert.ok(!gate.cycle);
    r.activate('host',gate.id,'restart');
    assert.equal(gate.restart.by,p.id);
    assert.equal(r.view('host').gates.find(g=>g.id===gate.id).restart.mine,true);
    const repair=r.view('g1').gates.find(g=>g.id===gate.id).restart;
    assert.equal(repair.mine,false);
    assert.equal(repair.by,undefined);
    r.activate('g1',gate.id,'restart');
    assert.equal(gate.restart.by,p.id);
    approach(a,gate,310);
    r.exits.step();
    assert.ok(!gate.restart && gate.fault);
    r.activate('g1',gate.id,'restart');
    w.tick+=359;r.exits.step();
    assert.ok(gate.fault);
    w.tick++;r.exits.step();
    assert.ok(!gate.fault && !gate.cycle);
    const g=r.sector.gates.find(g=>!g.closesAt);
    d.shifts.start({kind:'failure',site:g.id},0);
    assert.ok(!g.fault,'the last exit cannot break');
    d.shifts.start({kind:'failure',site:gate.id},0);
    assert.ok(gate.fault);
    assert.equal(gateCommand(gate,gate.closesAt+20,[]),'late');
    assert.equal(gateCommand(gate,gate.closesAt+25,['core']),'restart');
    d.shifts.start({kind:'surge',site:g.id},0);
    assert.ok(g.surge);
    approach(a,g,161);
    r.activate('host',g.id,'call');
    assert.equal(g.cycle.until,w.tick+900);
    assert.ok(!g.surge);
    w.tick=g.cycle.until;r.exits.step();
    assert.ok(g.cycle.open);
    w.tick=g.cycle.until;r.exits.step();
    r.activate('host',g.id,'call');
    assert.equal(g.cycle.until,w.tick+1800);
});

test('a live sentry breaks track on silence or obstruction, telegraphs a dodge, then hits a stationary target',()=>{
    const {w,r,d,a,p}=draw('scenario','ghost');
    const b=d.batteries[0],gun=b.node;
    assert.ok(gun.active);
    const step=(seconds=0)=>{
        w.tick+=Math.round(seconds*60);
        b.step([a]);
    };
    approach(a,gun,195);
    Object.assign(a,{dark:true,driveHeat:0,emissionHeat:0,afterburning:false});
    step();
    assert.ok(!b.id);
    a.dark=false;step();
    assert.equal(b.id,a.id);
    assert.equal(b.fireAt,w.tick+132);
    assert.equal(scan(r.surveys.get(a.id)).sentryUntil,b.fireAt);
    a.dark=true;step(.2);
    assert.ok(!b.id);
    assert.equal(scan(r.surveys.get(a.id)).sentryUntil,undefined);
    p.sortie.intel.push('iff');
    a.afterburning=true;step(.2);
    assert.equal(b.fireAt,w.tick+210);
    assert.equal(scan(r.surveys.get(a.id)).sentryUntil,b.fireAt);
    const ray=w.session.lineBlocked;
    w.session.lineBlocked=()=>true;
    step(.2);
    w.session.lineBlocked=ray;
    assert.ok(!b.id);
    a.afterburning=false;a.dark=false;
    step(.2);
    const health=a.shield;
    step(2.8);
    const shift=v(gun.axis).cross(new Vector3(1,0,0)).setLength(40);
    v(a.position).add(shift).toArray(a.position);
    step(.7);
    assert.equal(a.shield,health);
    assert.equal(w.events.findLast(e=>e.type==='beam').targetId,undefined);
    step(3.6);step(3.6);
    assert.ok(a.shield<health);
    assert.equal(w.events.findLast(e=>e.type==='hit').cause,'sentry');
    // Most recent target has not left the field, but disarming and
    // interrupting the work cannot leave an old lock waiting.
    step(3.6);
    assert.ok(b.id);
    approach(a,gun,80);
    r.activate(a.id,gun.id,'power');step(.2);
    assert.ok(!b.id);
    approach(a,gun,180);r.salvage.step();step(.2);
    assert.equal(b.fireAt,w.tick+210);
    assert.equal(r.salvage.jobs.size,0);
});

test('the warning, cover, radiation field and damage use the same physical point',()=>{
    const {w,r,d,a,p}=draw('rescue','overload');
    const shift=d.shifts, f=r.salvage.freighter;
    const elapsed=d.schedule[0].at;
    shift.step(elapsed,[]);
    const marker=r.sector.warning;
    assert.deepEqual(marker.position,f.position);
    approach(a,f,120);
    const shield=a.shield;
    w.tick+=60-w.tick%60;
    shift.step(elapsed+239,[a]);
    assert.equal(a.shield,shield);
    shift.step(elapsed+240,[a]);
    assert.equal(r.sector.activity.kind,'radiation');
    assert.equal(r.sector.warning,undefined);
    assert.equal(a.shield,shield-9);
    assert.deepEqual(w.events.findLast(e=>e.type==='rupture').position,marker.position);
    const cover=w.session.lineBlocked;
    w.session.lineBlocked=()=>true;
    w.tick+=60;shift.step(elapsed+241,[a]);
    assert.equal(a.shield,shield-9);
    assert.equal(scan(r.surveys.get(a.id)).sheltered,true);
    w.session.lineBlocked=cover;
    assert.ok(!scan(r.surveys.get(a.id)).sheltered);
    w.tick+=60;a.shield=0;a.hull=2;
    shift.step(elapsed+242,[a]);
    assert.equal(p.sortie.outcome,'destroyed');
    assert.equal(p.alive,false);
    assert.equal(w.events.filter(e=>e.type==='hit' && e.cause==='radiation').length,2);
});

test('a capacitor opportunity coexists with a storm, expires, and never duplicates an already delivered recorder',()=>{
    const ctx=draw('scenario','blackout'),{w,r,d,a,s}=ctx;
    const generator=r.salvage.generator;
    power(ctx,generator);
    assert.ok(generator.open);
    const old=s.story;
    d.shifts.start({kind:'reactor',site:generator.site,duration:190},0);
    assert.equal(r.sector.activity.kind,'storm');
    assert.ok(!generator.open&&generator.active);
    assert.deepEqual(generator.items,['core','utility:recovery-shield']);
    assert.equal(r.view('host').reactor.site,generator.site);
    a.position.splice(0,3,...r.sector.activity.position);
    assert.equal(r.radarFactor(a),STORM_GAIN);
    w.match.remainingSeconds-=191;
    d.shifts.step(191,[]);
    assert.ok(!r.sector.reactor);
    assert.ok(generator.open&&!generator.active);
    assert.deepEqual(generator.items,[]);
    assert.equal(s.story,old);
});

test('powering the generator releases the advertised hardware, with no second claim',()=>{
    const ctx=draw('scenario','silent'),{w,r,d}=ctx;
    const obj=r.salvage.generator;
    d.shifts.start({kind:'reactor',site:obj.site,duration:190},0);
    const before=r.sector.loot.length;
    power(ctx,obj);
    assert.ok(!r.sector.reactor);
    assert.equal(r.sector.loot.length,before+2);
    assert.deepEqual(r.sector.loot.slice(-2).map(o=>o.item),['core','utility:recovery-shield']);
    w.match.remainingSeconds=600;
    d.shifts.step(300,[]);
    assert.ok(obj.open);
    assert.ok(!obj.before);
});

test('sweep returns are coarse and respect cover, slip intelligence grants no free crossing, battery activation uses the real mount',()=>{
    const {w,r,d,a,p}=draw('scenario','rush',2), other=w.match.players.get('g1').actor;
    const site=d.focus;
    const gun=d.batteries[0].node;
    assert.ok(!gun.active);
    d.shifts.start({kind:'battery',site:gun.site},0);
    assert.ok(gun.active);
    d.shifts.start({kind:'sweep',site,duration:80},0);
    const origin=r.sector.activity.position;
    a.position.splice(0,3,...origin);
    other.position.splice(0,3,...origin);other.position[0]+=31;
    const rx={tracks:new Map(),returns:[]};
    r.returns(a,[a,other],rx);
    assert.equal(rx.returns.length,1);
    assert.equal(rx.returns[0].id,undefined);
    assert.notDeepEqual(rx.returns[0].position,other.position);
    const visible=w.session.lineBlocked;
    w.session.lineBlocked=()=>true;
    rx.returns.length=0;
    r.returns(a,[a,other],rx);
    assert.deepEqual(rx.returns,[]);
    w.session.lineBlocked=visible;
    d.shifts.start({kind:'backdoor',site:'E'},0);
    assert.ok(p.sortie.intel.includes('E'));
    assert.ok(r.view('g1').gates.find(g=>g.id==='E'));
    const exit=r.exits.slots.get('E');
    approach(a,exit,150);
    r.activate('host','E','slip');
    assert.ok(!exit.cycle);
});

test('a field note survives death, a prototype needs extraction, fitting it spends one, and Silent Sweep emits nothing',()=>{
    const ticket={runId:'new1',playerId:'host'};
    const fresh=createDriftHangar();
    assert.equal(driftTrade(fresh,{type:'tool',id:'array'}),fresh);
    const notes=['lock','iff','band'];
    const lost=settleDrift(launchDrift(fresh,ticket),{...ticket,extracted:false,intel:notes,cargo:['prototype','bullion']});
    assert.deepEqual(lost.cargo,{});
    assert.deepEqual(lost.intel.slice().sort(),notes.sort());
    const loaded=settleDrift(launchDrift(fresh,ticket),{...ticket,extracted:true,intel:notes,cargo:['prototype','bullion']});
    const salvaged=driftTrade(loaded,{type:'sellSpares'});
    assert.equal(salvaged.credits,fresh.credits+DRIFT_CARGO.bullion.price);
    assert.equal(salvaged.cargo.prototype,1);
    const prepared=driftTrade(salvaged,{type:'tool',id:'array'});
    assert.equal(prepared.tool,'array');
    assert.equal(prepared.tools.array,1);
    assert.ok(!prepared.cargo.prototype);
    assert.ok(driftShop(prepared).tools.find(o=>o.id==='array').equipped);
    const {w,r,a,p}=draw('scenario','rush');
    p.sortie.tool='array';
    const heat=a.emissionHeat;
    r.activate('host','array','tool');
    assert.equal(a.emissionHeat,heat);
    assert.equal(r.radarFactor(a),1.6);
    assert.equal(a.arrayUntil,w.tick+1200);
    assert.equal(r.view('host').arrayUntil,a.arrayUntil);
    w.tick+=1201;
    r.activate('host','array','tool');
    assert.equal(r.radarFactor(a),1);
    const later={...ticket,runId:'new2'};
    const used=settleDrift(launchDrift(prepared,later),{...later,extracted:true,toolUsed:true});
    assert.ok(!used.tool&&!used.tools.array);
});

test('only a clear pulse identifies a recorded distress call for an untrained receiver',()=>{
    for(const code of ['deserted','trap']){
        const {d,w,r,a,s}=draw('rescue',code,2);
        at(w,d.schedule[0].at);
        const f=r.salvage.freighter,other=r.surveys.get('g1');
        approach(a,f,244);
        const ray=w.session.lineBlocked;
        w.session.lineBlocked=()=>true;
        r.pulse(a);
        assert.equal(s.reports[0].id,'loop');
        w.session.lineBlocked=ray;
        r.pulse(a);
        assert.equal(s.reports[0].id,code);
        assert.equal(other.reports[0].id,'loop','another pilot must make their own sweep');
        assert.ok(!s.reports.some(e=>e.id==='loop'));
        assert.equal(f.open,undefined);
        assert.equal(d.trap?.node.active,undefined);
        assert.ok(!s.pilot.sortie.intel.includes('band'),'a sweep alone earns no permanent file');
    }
});

test('a late pilot can read a recent departure, never a live position, silent departure, or private exit',()=>{
    const {w,d,r,a,s}=draw('scenario','rush',2);
    const origin=d.sites.get('west').position, toward=d.sites.get('east').position;
    const bearing=v(toward).sub(v(origin)).normalize();
    const reader=r.surveys.get('g1');
    const pickup=()=>{
        a.position.splice(0,3,...origin);
        d.collected({site:'west',position:origin,item:'cells'},a);
        v(origin).addScaledVector(bearing,390).toArray(a.position);
        d.wakes.step();
    };
    Object.assign(a,{driveHeat:0,afterburning:false,dark:true});
    pickup();
    assert.equal(d.wakes.marks.size,0);
    a.afterburning=true;
    pickup();
    assert.equal(d.wakes.marks.size,1);
    assert.equal(scan(s).wake,undefined);
    reader.pilot.actor.position.splice(0,3,...toward);
    assert.equal(scan(reader).wake,undefined);
    reader.pilot.actor.position.splice(0,3,...origin);
    const mark=scan(reader).wake;
    assert.deepEqual(mark,{site:'west',toward:'east',tick:w.tick});
    v(origin).addScaledVector(bearing,-415).toArray(a.position);
    w.tick+=60;d.wakes.step();
    assert.deepEqual(scan(reader).wake,mark);
    w.tick+=180*60;d.wakes.step();
    assert.equal(scan(reader).wake,undefined);
    assert.equal(d.wakes.marks.size,0);
});
