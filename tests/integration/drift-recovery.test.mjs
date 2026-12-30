import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { raid, approach } from '../helpers/drift-world.mjs';
import { courseTo, rejoinLeg } from '../../src/game/multiplayer/driftCourse.js';
import { DriftFlight } from '../../src/game/multiplayer/driftFlight.js';
import { DRIFT_CARGO } from '../../src/game/multiplayer/driftHangar.js';
import { gateCommand, replaceable } from '../../src/game/multiplayer/driftRules.js';
import { MatchHost } from '../../src/game/multiplayer/matchHost.js';
import { receiverView, stepReceivers } from '../../src/game/multiplayer/matchSensors.js';
import { stepPilotFlight } from '../../src/game/multiplayer/pilotFlight.js';

const v = arr=>new Vector3(...arr);
function scan(w,pilot,pulse=false){
    const s=w.drift.surveys.get(pilot.id);
    s.next=0;
    s.scan(pilot.actor,pulse);
    return structuredClone(s.view());
}
function tickReceivers(w,actors,input={}){
    w.tick+=6;
    stepReceivers(w,actors,new Map(Object.entries(input)),w.tick/60,.1);
}
function shoot(w,actor,obj,count=1){
    const a=v(obj.position).addScaledVector(v(obj.axis),100), b=v(obj.position);
    for(let i=0;i<count;i++)assert.ok(w.drift.salvage.trace(a,b,null,actor)?.t<1);
}

test('each outbound chart starts along its own clear corridor, even when changing destination at launch',()=>{
    const w=raid(4);
    assert.equal(w.actors().length,8);
    for(const pilot of w.match.connectedHumans()){
        const {chart}=w.fittingFor(pilot.id);
        const {entry}=chart;
        assert.deepEqual(entry.position,w.drift.startFor(pilot.actor).position);
        assert.equal(chart.starts,undefined);
        for(const site of [...chart.sites,...w.match.sector.gates])for(const covered of [false,true]){
            const {points}=courseTo(chart,entry.position,site,covered);
            assert.deepEqual(points[1],entry.aim);
            assert.deepEqual(points.at(-1),site.position);
            for(let i=1;i<points.length;i++){
                assert.ok(!w.session.lineBlocked(v(points[i-1]),v(points[i])),pilot.id+' to '+site.id+' leg '+i);
            }
        }
    }
});

test('a shortcut rejoins a later passage in three dimensions and never skips through steel',()=>{
    const points=[[0,0,0],[0,0,1400],[1400,0,1400],[1400,0,-1600]];
    assert.equal(rejoinLeg(points,1,[0,0,700]),1);
    assert.equal(rejoinLeg(points,1,[700,0,1400]),2);
    assert.equal(rejoinLeg(points,1,[1400,0,700]),3);
    assert.equal(rejoinLeg(points,1,[1400,650,700]),1,'different deck');
    assert.equal(rejoinLeg(points,1,[1400,0,-1800]),3,'opposite side of ring');
    assert.equal(rejoinLeg(points,1,[20,0,1400]),1,'leave a near miss to local guidance');
    assert.equal(rejoinLeg(points,3,[700,0,1400]),3,'never rewind');
    assert.equal(rejoinLeg([...points,[0,0,740]],1,[0,0,700]),1,'stay on the selected lane at a crossing');
    const flight=Object.create(DriftFlight.prototype);
    let blocked=true, probes=0;
    Object.assign(flight,{
        route:{points},leg:1,tick:12,rejoinAt:12,me:{position:[1400,0,-1300]},
        dest:'C',sector:{gates:[{id:'C',axis:[0,0,1],position:points[3]}]},
        session:{lineBlocked(start,end){
            assert.deepEqual(start.toArray(),flight.me.position);
            assert.deepEqual(end.toArray(),points[3]);
            probes++;
            return blocked;
        }}
    });
    flight.refreshRoute();
    assert.equal(flight.leg,1);
    blocked=false;
    flight.tick=23;
    flight.refreshRoute();
    assert.equal(probes,1);
    flight.tick=24;
    flight.refreshRoute();
    assert.equal(probes,2);
    assert.equal(flight.finalLeg,true);
    assert.strictEqual(flight.nextPoint,points[3]);
});

test('a passive bearing is coarse, a pulse gives clear contacts and warns the rival, cover blocks both',()=>{
    const w=raid(2);
    const [host,guest]=w.match.connectedHumans();
    const [a,b]=[host.actor,guest.actor];
    const c=w.center.clone().add(new Vector3(0,3200,0));
    a.position=c.toArray();
    b.position=c.clone().add(new Vector3(800,0,0)).toArray();
    w.drift.drop('blackbox',c.clone().add(new Vector3(1020,0,0)).toArray());
    const passive=scan(w,host);
    assert.equal(passive.loot.length,0);
    assert.equal(passive.signal.kind,'cargo');
    assert.equal(passive.signal.position,undefined);
    assert.equal(passive.signal.item,undefined);
    tickReceivers(w,[a,b],{host:{radarPulse:true}});
    assert.ok(b.receiver.warning?.direction);
    assert.equal(b.receiver.warning.position,undefined);
    assert.ok(w.drift.view('host').loot.some(l=>l.item==='blackbox'));
    const until=a.receiver.readyAt;
    tickReceivers(w,[a,b],{host:{radarPulse:true}});
    assert.equal(a.receiver.readyAt,until);
    w.session.lineBlocked=()=>true;
    assert.equal(scan(w,host,true).loot.length,0);
    w.tick+=260;
    w.session.lineBlocked=()=>false;
    assert.equal(scan(w,host).loot.length,0);
});

test('an unmarked ring is visible before the receiver identifies it, but never through cover',()=>{
    const w=raid(),h=w.match.connectedHumans()[0],d=w.drift.exits.slots.get('D');
    approach(h.actor,d,920);
    const paused=w.session.lineBlocked;
    w.session.lineBlocked=()=>true;
    assert.ok(!scan(w,h).objects.some(o=>o.id===d.id));
    w.session.lineBlocked=paused;
    const distant=scan(w,h);
    const shell=distant.objects.find(o=>o.id===d.id);
    assert.ok(shell && !shell.contact && !shell.lanes && !shell.cycle);
    assert.ok(!distant.gates.some(g=>g.id===d.id) && !distant.intel.includes(d.id));
    approach(h.actor,d,370);
    const close=scan(w,h);
    assert.ok(!close.objects.some(o=>o.id===d.id));
    assert.equal(close.gates.find(g=>g.id===d.id).lanes.length,3);
});

test('a guest receives their own fitting before the field is staged, never the host’s survey',()=>{
    const packets=[];
    const authority=new MatchHost(p=>packets.push(p));
    authority.receive({type:'open',name:'A',seed:175,drift:true});
    authority.receive({type:'join',id:'g1',name:'B'});
    for(const id of ['host','g1']){
        const guest=id==='g1';
        authority.receive({type:'command',id,action:'drift-ready',args:{
            ready:true,shipId:guest?'scrapper':'wayfarer',gear:{guns:null,utility:null},intel:[guest?'D':'E'],
        }});
    }
    authority.receive({type:'command',id:'host',action:'start'});
    const {state,guestStates:{g1}}=packets.at(-1);
    assert.equal(state.phase,'playing');
    assert.equal(g1.sector,undefined);
    assert.equal(g1.players.find(p=>p.id==='g1').starterShipId,'scrapper');
    assert.deepEqual(g1.players.find(p=>p.id==='g1').sortie.intel,['D']);
    assert.equal(g1.players.find(p=>p.id==='host').sortie.intel,undefined);
    assert.deepEqual(state.players.find(p=>p.id==='host').sortie.intel,['E']);
});

test('host, guest, rejoining player and eliminated pilot get separate survey and combat views',()=>{
    const w=raid(2), [h,g]=w.match.connectedHumans();
    const packets=[];
    const authority=new MatchHost(p=>packets.push(structuredClone(p)));
    authority.match=w.match;
    authority.world=w;
    const tug=w.drift.salvage.tug;
    approach(h.actor,tug,82);
    h.sortie.cargo.push('cipher');
    g.actor.position=w.center.clone().add(new Vector3(0,-3600,0)).toArray();
    scan(w,h);scan(w,g);
    authority.publishState();
    const {state,guestStates}=packets.pop();
    const mine=state.sector.objects.find(o=>o.id===tug.id);
    assert.ok(mine.contact);
    assert.equal(mine.items,undefined,'no vault inventory');
    assert.ok(!guestStates.g1.sector.objects.some(o=>o.id===tug.id));
    const roster=guestStates.g1.players.find(p=>p.id==='host');
    assert.deepEqual(roster.sortie,{outcome:null});
    assert.equal(roster.starterGear,undefined,'equipment stays with the pilot');
    assert.equal(guestStates.g1.standings,undefined,'the raid has no score table');
    w.handoff('g1',true);w.handoff('g1',false);
    authority.publishState();
    assert.equal(packets.pop().guestStates.g1.sector.loot.length,0);
    authority.events([{type:'drift',action:'manifest',site:'east',audience:h.id}]);
    assert.deepEqual(packets.map(p=>p.id),[h.id]);
    w.recordDeath(g.id,h.id);
    assert.equal(w.drift.view(g.id),undefined);
    const spectator=receiverView(w,w.snapshot(),g.id);
    assert.deepEqual(spectator.actors,[]);
    assert.deepEqual(spectator.projectiles,[]);
});

test('relay requires continuous power, a second bearing locates the tug and its recorder leads to a physical vault',()=>{
    const w=raid(2), {drift:r}=w;
    const [h,g]=w.match.connectedHumans();
    const {generator,tug,blackBoxSite}=r.salvage;
    const vault=r.sector.objects.find(o=>o.kind==='vault'&&o.site===blackBoxSite);
    const doIt=(o,verb)=>r.activate(h.id,o.id,verb);
    approach(h.actor,generator,92);
    doIt(generator,'power');
    assert.equal(generator.until-w.tick,360);
    approach(h.actor,generator,123);
    r.salvage.step();
    assert.equal(generator.working,undefined);
    approach(h.actor,generator,87);
    doIt(generator,'power');
    approach(g.actor,generator,76);
    r.activate(g.id,generator.id,'power');
    assert.equal(generator.working,h.id);
    // Firing into an unrelated clamp cannot strand the pending power job.
    shoot(w,h.actor,r.sector.objects.find(o=>o.kind==='pallet'),2);
    assert.ok(r.salvage.jobs.has(h.id));
    w.tick=generator.until-1;
    r.salvage.step();
    assert.ok(!generator.open);
    w.tick++;r.salvage.step();
    assert.ok(generator.open);
    const {story}=scan(w,h);
    assert.equal(story.phase,'signal');
    assert.equal(story.position,undefined);
    assert.equal(story.site,undefined);
    approach(g.actor,generator,145);
    assert.equal(scan(w,g).story,undefined,'the open relay still requires a close approach');
    approach(g.actor,generator,76);
    assert.equal(scan(w,g).story.phase,'signal','a second pilot automatically copies the open log');
    const line=v(story.direction).normalize();
    h.actor.position=v(story.origin).addScaledVector(line,550).toArray();
    assert.equal(scan(w,h).story.phase,'signal');
    h.actor.position=v(story.origin).addScaledVector(line.cross(new Vector3(0,1,0)).normalize(),525).toArray();
    const fix=scan(w,h).story;
    assert.equal(fix.phase,'fix');
    assert.ok(v(fix.position).distanceTo(v(tug.position))<158);
    approach(h.actor,tug,100);
    doIt(tug,'power');
    assert.equal(tug.until-w.tick,240);
    w.tick=tug.until;
    r.salvage.step();
    assert.equal(scan(w,h).story.site,vault.site);
    assert.equal(h.sortie.cargo.length,0,'log is not magic cargo');
    const key=r.sector.loot.find(l=>l.item==='cipher'&&l.site===tug.site);
    h.actor.position=[...key.position];
    r.collect(h.actor,h.sortie);
    assert.deepEqual(h.sortie.cargo,['cipher']);
    approach(h.actor,vault,400);doIt(vault,'unlock');
    assert.equal(h.sortie.cargo.length,1);
    approach(h.actor,vault,72);
    doIt(vault,'unlock');doIt(vault,'unlock');
    assert.ok(vault.open);
    assert.equal(h.sortie.cargo.length,0);
    assert.ok(scan(w,h).story.searched);
    assert.equal(r.sector.loot.filter(l=>l.item==='blackbox').length,1);
    const drops=r.sector.loot.filter(l=>l.site===vault.site && v(l.position).distanceTo(v(vault.position))<55);
    assert.equal(drops.length,2);
    assert.ok(v(drops[0].position).distanceTo(v(drops[1].position))>15);
});

test('a closer hit protects a clamp, and seven real hits expose the vault only once',()=>{
    const w=raid(),h=w.match.players.get('host'), r=w.drift;
    const vault=r.sector.objects.find(o=>o.kind==='vault');
    const near={t:.1,actor:{}};
    assert.equal(r.salvage.trace(v(vault.position).addScaledVector(v(vault.axis),100),v(vault.position),near,h.actor),near);
    assert.equal(vault.strength,7);
    shoot(w,h.actor,vault,6);
    assert.equal(vault.strength,1);
    assert.ok(vault.damaged);
    const before=r.sector.loot.length;
    shoot(w,h.actor,vault);
    assert.equal(r.sector.loot.length,before+2);
    assert.ok(!r.salvage.trace(v(vault.position).addScaledVector(v(vault.axis),100),v(vault.position),null,h.actor));
    assert.equal(r.sector.loot.length,before+2);
});

test('field events expire, never distress a recovered freighter, and restore an already read relay',()=>{
    const w=raid(),r=w.drift,s=r.salvage;
    s.schedule=[{kind:'reactor',at:780},{kind:'distress',at:490}];
    s.generator.items=[];
    s.generator.open=true;
    w.match.remainingSeconds=780;s.incident();
    assert.ok(s.generator.active && !s.generator.open);
    assert.ok(s.generator.items.includes('core'));
    w.match.remainingSeconds=630;s.incident();
    assert.ok(s.generator.open && !s.generator.active);
    assert.deepEqual(s.generator.items,[]);
    s.freighter.open=true;
    w.match.remainingSeconds=490;s.incident();
    assert.equal(r.sector.activity.kind,'storm');
    assert.equal(r.radarFactor(r.sector.activity),.36);
    assert.equal(r.radarFactor({position:w.center.clone().add(new Vector3(0,4000,0)).toArray()}),1);
    w.match.remainingSeconds=340;s.incident();
    assert.equal(r.sector.activity,undefined);
    assert.equal(r.radarFactor(s.generator),1);
});

test('tools, one-use charges, private jettison lockout and protected hold slots',()=>{
    const w=raid(2),[h,g]=w.match.connectedHumans(),r=w.drift;
    const {actor:a,sortie:s}=h;
    s.tool='repair';
    r.activate(h.id,'decoy','tool');r.activate(h.id,'repair','tool');
    assert.ok(!s.toolUsed);
    a.hull=a.maxHull*.4;
    r.activate(h.id,'repair','tool');
    const until=a.repairUntil;
    for(let i=0;i<360;i++){w.tick++;r.step([a])}
    assert.ok(Math.abs(a.hull-a.maxHull*.7)<1e-6);
    r.activate(h.id,'repair','tool');
    assert.equal(a.repairUntil,until);
    g.sortie.tool='decoy';
    r.activate(g.id,'decoy','tool');r.activate(g.id,'decoy','tool');
    assert.equal(r.decoys.length,1);
    w.tick+=1200;r.step([a]);
    assert.equal(r.decoys.length,0);
    assert.ok(!r.sector.objects.some(o=>o.kind==='decoy'));
    s.cargo.push('core','cipher','blackbox','cells');
    assert.equal(replaceable(s.cargo,'circuits'),3);
    assert.equal(replaceable(['core','cipher','blackbox','blackbox'],'blackbox'),-1);
    r.activate(h.id,'cipher','drop');
    r.collect(a,s);
    assert.ok(!s.cargo.includes('cipher'));
    g.actor.position=[...a.position];
    r.collect(g.actor,g.sortie);
    assert.deepEqual(g.sortie.cargo,['cipher']);
    assert.ok(s.cargo.every(id=>Object.hasOwn(DRIFT_CARGO,id)));
});

test('Drift host keeps burn velocity and reports idle exposure on the first coast step',()=>{
    const w=raid(),a=w.match.players.get('host').actor;
    const exposure=()=>receiverView(w,{actors:[a],projectiles:[]},a.id).sensor.exposure;
    const command=(sequence,input)=>{
        w.receiveInput(a.id,{life:a.life,sequence,...input});
        w.step();
    };
    a.throttle=1;
    a.velocity=[0,0,-a.stats.afterburnSpeed];
    a.rotation=[0,0,0,1];
    a.dark=true;
    const cold=exposure();
    command(1,{afterburner:true});
    const velocity=[...a.velocity];
    assert.ok(Math.hypot(...velocity)>a.stats.maxSpeed*1.06);
    assert.ok(exposure()>cold);
    command(2,{throttleSet:0,flightAssist:false,yaw:.7});
    assert.deepEqual(a.velocity,velocity);
    assert.equal(exposure(),cold);
    command(3,{flightAssist:false,afterburner:true});
    assert.ok(exposure()>cold);
});

test('gate receiver picks up hot engines, a cut immediately silences the drive and keeps boosted velocity',()=>{
    const w=raid(2),r=w.drift;
    const [h,g]=w.match.connectedHumans();
    const [door]=r.sector.gates;
    const a=h.actor;
    approach(a,door,1150);approach(g.actor,door,1800);
    w.session.lineBlocked=()=>false;
    a.throttle=0;
    a.velocity=[a.stats.afterburnSpeed,0,0];
    a.driveHeat=450;
    for(let i=0;i<55;i++){
        stepPilotFlight(a,a.stats,{flightAssist:false,throttleSet:0,yaw:.4},.1,true);
        tickReceivers(w,[a],{host:{flightAssist:false}});
        assert.equal(a.driveHeat,0);
    }
    assert.deepEqual(a.velocity,[a.stats.afterburnSpeed,0,0]);
    assert.equal(a.driveHeat,0);
    scan(w,h);
    assert.ok(!w.events.some(e=>e.action==='exposed'));
    a.driveHeat=150;
    w.session.lineBlocked=()=>true;scan(w,h);
    assert.ok(!w.events.some(e=>e.action==='exposed'));
    w.session.lineBlocked=()=>false;scan(w,h);scan(w,h);
    assert.equal(w.events.filter(e=>e.action==='exposed').length,1);
    const intel=r.view(g.id).alerts.at(-1);
    assert.equal(intel.gate,'A');
    assert.equal(intel.position,undefined);
    assert.equal(intel.ownerId,undefined);
});

test('independent charge windows, 3 second handshake, last call, private slips and counter-camping sweep',()=>{
    const w=raid(4),r=w.drift,[a,b,c,d]=w.match.connectedHumans();
    const [door,other]=r.sector.gates;
    approach(a.actor,door,184);approach(b.actor,other,180);
    b.actor.dark=false;
    r.activate(a.id,door.id,'call');r.activate(b.id,other.id,'call');
    assert.ok(door.cycle && other.cycle);
    assert.ok(!a.actor.dark && !b.actor.dark);
    w.tick+=173;
    tickReceivers(w,[a.actor,b.actor]);
    assert.ok(!a.actor.dark);
    tickReceivers(w,[a.actor,b.actor]);
    assert.ok(a.actor.dark && !b.actor.dark);
    approach(c.actor,door,750);
    const rx={returns:[],tracks:new Set()};
    w.session.lineBlocked=()=>false;
    r.returns(a.actor,[a.actor,c.actor],rx);
    assert.equal(rx.returns.length,1);
    assert.deepEqual(Object.keys(rx.returns[0]),['position']);
    rx.returns=[];
    w.session.lineBlocked=()=>true;
    r.returns(a.actor,[a.actor,c.actor],rx);
    assert.equal(rx.returns.length,0);
    w.session.lineBlocked=()=>false;
    const slip=r.exits.slots.get('E');
    approach(d.actor,slip,151);
    d.sortie.cargo.push('cipher');
    r.activate(d.id,slip.id,'slip');
    assert.equal(d.sortie.cargo.length,1,'must discover it first');
    assert.ok(scan(w,d).intel.includes('E'));
    r.activate(d.id,slip.id,'slip');
    assert.equal(d.sortie.cargo.length,0);
    assert.equal(slip.cycle.until-w.tick,360);
    assert.ok(d.actor.dark);
    assert.equal(r.view(a.id).gates.length,3);
    r.surveys.get(a.id).remember(slip.id);
    assert.ok(!scan(w,a).gates.find(g=>g.id===slip.id).busy,'a mapped slip is not a remote sensor');
    approach(c.actor,slip,210);
    const otherSlip=scan(w,c).gates.find(g=>g.id==='E');
    assert.ok(otherSlip.busy&&!otherSlip.cycle);
    w.tick=slip.cycle.until;r.step([c.actor,d.actor]);
    approach(d.actor,slip,-20);approach(c.actor,slip,-20);
    r.step([c.actor,d.actor]);
    assert.equal(d.sortie.exit,'E');
    assert.equal(c.sortie.outcome,null);
    w.match.remainingSeconds=239;r.exits.step();
    assert.equal(r.sector.gates.filter(g=>g.closed).length,2);
    assert.equal(w.events.filter(e=>e.action==='final').length,1);
    const last=r.sector.gates.find(g=>!g.closed);
    assert.equal(gateCommand({...last,cycle:null},18,['core']),'rush');
    assert.equal(gateCommand({...last,cycle:null},15,['core']),'late');
    assert.equal(gateCommand({id:'D'},6,['cipher']),'late','do not waste a key when charging would outlast the raid');
    assert.equal(gateCommand({id:'D'},7,['cipher']),'slip');
    assert.equal(gateCommand({id:'E',cycle:{open:false}},9,['core']),'charging','cores cannot accelerate a slip');
});

test('an explosion scatters cargo within reach, with no stack of lights at the blast centre',()=>{
    const w=raid(2);
    const [pilot]=w.match.connectedHumans();
    const h=pilot.actor,start=w.drift.sector.loot.length;
    pilot.sortie.cargo.push('cipher','cells','circuits','blackbox');
    w.recordDeath(h.id,'g1');
    const drops=w.drift.sector.loot.slice(start);
    assert.deepEqual(drops.map(l=>l.item),pilot.sortie.cargo);
    assert.equal(new Set(drops.map(l=>l.position.join(','))).size,4);
    for(const crate of drops){
        const p=new Vector3().fromArray(crate.position),center=new Vector3().fromArray(h.position);
        assert.ok(center.distanceTo(p)<50);
        assert.ok(!w.session.lineBlocked(center,p));
    }
});

test('gate jaws and slip runners block hulls and ordnance while the live opening stays clear',()=>{
    const w=raid();
    for(const rim of w.drift.exits.rims){
        const metal=rim.parts.at(-1);
        const axis=new Vector3(0,0,1).applyQuaternion(metal.rotation);
        for(const center of [rim.position,metal.center]){
            const from=center.clone().addScaledVector(axis,70),to=center.clone().addScaledVector(axis,-70);
            const first=rim.trace(from,to,Infinity);
            assert.equal(first<1,center===metal.center);
            assert.equal(rim.trace(from,to,.01),.01);
            const p=center.clone(),vel=axis.clone().multiplyScalar(-40);
            rim.contact(p,vel,5,new Vector3());
            assert.equal(p.distanceTo(center)>.1,center===metal.center);
        }
    }
});

test('Rivals can hail without gaining immunity. Crew can share only a public rendezvous.',()=>{
    for(const rivals of [true,false]){
        const w=raid(2,175,rivals),r=w.drift,[h,g]=w.match.connectedHumans();
        approach(h.actor,r.sector.gates[0],200);
        approach(g.actor,r.sector.gates[0],700);
        r.activate(h.id,'D','hail');
        assert.equal(h.actor.dark,true);
        r.activate(h.id,rivals?'':'east','hail');
        assert.equal(h.actor.dark,false);
        const offer=r.view(g.id).hail;
        assert.equal(offer.name,h.name);
        assert.equal(offer.site,rivals?undefined:'east');
        assert.equal(w.match.canDamage(h.id,g.id),rivals);
        const expiry=offer.until;
        w.tick+=60;r.activate(h.id,rivals?'':'west','hail');
        assert.equal(r.view(g.id).hail.until,expiry);
    }
});
