import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { fieldWorld } from '../helpers/field-world.mjs';
import { finishMatchDeployment } from '../helpers/multiplayer.mjs';
import { createMultiplayerMatch } from '../../src/game/multiplayer/matchRules.js';
import { MatchWorld } from '../../src/game/multiplayer/matchWorld.js';
import { DriftTraffic } from '../../src/game/multiplayer/driftTraffic.js';
import { SCENARIOS, irradiated } from '../../src/game/multiplayer/driftAi.js';
import { dist2 } from '../../src/game/multiplayer/driftRules.js';

const range = (a,b) => Math.sqrt(dist2(a,b));
const wing = ['bot:wisp','bot:brick','bot:quill','bot:comet'];

// The practice field with orders added, so a new battlefield layout does not
// change what these tests measure.
function raid(scenario,{seed=718,seats=1,focus='carrier',other='east',gateId}={}) {
    const session = fieldWorld(seed,{arena:true});
    session.renderer.updateWorld = () => {};
    session.stageArenaSite('mourning-carrier');
    const match = createMultiplayerMatch({hostId:'host',seed,settings:{mode:'drift',siteId:'mourning-carrier',friendlyFire:true,driftPractice:true}});
    for (let i=1;i<seats;i++) assert.ok(match.addPlayer('g'+i,'Pilot '+i).ok);
    for (const p of match.connectedHumans()) assert.ok(match.driftReady(p.id,{shipId:'wayfarer',gear:{guns:null,utility:null},ready:true}).ok);
    assert.ok(match.start('host').ok);
    const world = new MatchWorld(match,session,()=>{},()=>{});
    for (const actor of world.actors()) assert.ok(world.spawn(actor));
    assert.ok(world.drift.stage());
    const {drift} = world, calls = [];
    if (scenario) {
        drift.salvage.schedule.length = 0;
        drift.director = {scenario,focus,other,batteries:[],wakes:{read(){}},inspected(){},gateId:gateId??drift.sector.gates.find(g=>!g.closesAt).id,
            handoff(deal){calls.push(['handoff',deal.from,deal.to,deal.site]);return true;},
            betray(site){calls.push(['betray',site]);},
            sensorFactor:()=>1, report(){}, observeBay(){}, step(){}, pulse(){}, released(){}, collected(){}};
        for (const id of drift.traffic.keys()) drift.traffic.set(id,new DriftTraffic(drift,match.players.get(id).actor,drift.seats.get(id)));
    }
    finishMatchDeployment(world);
    world.step();
    const heard = [], noise = drift.noise.bind(drift);
    drift.noise = (kind,position,reach,source,gate) => { heard.push({kind,source,position:[...position],tick:world.tick}); noise(kind,position,reach,source,gate); };
    const pilot = id => match.players.get(id);
    const r = {world, match, drift, calls, heard, pilot, actor:id=>pilot(id)?.actor, brain:id=>drift.traffic.get(id)};
    // Human ships stay out of the way unless a test places them.
    r.run = (seconds,each=()=>{}) => {
        for (let i=0;i<seconds*60 && match.phase==='playing';i++) {
            for (const [n,p] of match.connectedHumans().entries()) if (p.actor && !p.placed) {
                p.actor.position = [world.center.x+n*400,world.center.y+4500,world.center.z];
                p.actor.velocity = [0,0,0];
            }
            world.step();
            match.tick(1/60);
            if (each(world.events)===false) return false;
            world.events.length = 0;
        }
        return true;
    };
    return r;
}
const place = (r,id) => r.drift.sector.gates.find(g=>g.id===id) ?? r.drift.chart.sites.find(s=>s.id===id);
const above = (r,x,z) => [r.world.center.x+x,r.world.center.y+3000,r.world.center.z+z];

test('practice raids keep the ordinary patrols and scavengers',() => {
    const r = raid(null);
    for (const brain of r.drift.traffic.values()) assert.equal(brain.duty??brain.brief,undefined);
});

for (const seats of [1,4]) test(`every story gives the wing separate work with ${seats} pilot${seats>1?'s':''}`,() => {
    for (const scenario of SCENARIOS) {
        const r = raid(scenario,{seats});
        const start = new Map(wing.map(id=>[id,[...r.actor(id).position]])), last = new Map(start);
        r.run(20,()=>{
            for (const id of r.drift.traffic.keys()) {
                const actor = r.actor(id);
                if (!actor) continue;
                if (last.has(id)) assert.ok(range(actor.position,last.get(id))<4,'no teleport');
                last.set(id,[...actor.position]);
            }
        });
        const kinds = wing.map(id=>r.brain(id).duty.stage.kind);
        assert.ok(kinds.filter(k=>k!=='wing').length>=2,`${scenario} ${kinds}`);
        for (const id of wing) assert.ok(range(last.get(id),start.get(id))>150,`${scenario} ${id}`);
        assert.equal(r.world.actors().length,seats===1?7:8);
    }
});

test('a blockade holds one gate, ignores far noises and breaks when a ship is lost',() => {
    const r = raid('blockade',{seats:4});
    const gate = place(r,r.drift.director.gateId);
    const pair = ['bot:quill','bot:brick'];
    r.run(200,()=>!pair.every(id=>r.brain(id).duty.arrived!==undefined));
    for (const id of pair) assert.ok(range(r.actor(id).position,gate.position)<900,id);
    const elsewhere = r.drift.sector.gates.find(g=>g!==gate);
    r.drift.noise('call',elsewhere.position,9000,'host',elsewhere.id);
    r.drift.noise('breach',place(r,'carrier').position,9000,'host');
    for (const id of pair) assert.ok(r.world.tick>=r.brain(id).until,'stays at its post');
    assert.ok(r.world.tick<r.brain('bot:wisp').until || r.world.tick<r.brain('bot:comet').until,'the scouts go and leave their beat');
    // A close noise still pulls the picket off the ring.
    r.drift.noise('decoy',new Vector3(...gate.position).addScaledVector(new Vector3(...gate.axis),700).toArray(),2400,'host');
    assert.ok(pair.some(id=>r.world.tick<r.brain(id).until));
    r.pilot('bot:brick').alive = false;
    r.pilot('bot:brick').actor = null;
    // Quill finishes looking into the noise first.
    const holding = () => r.brain('bot:quill').duty.stage?.place==='gate';
    r.run(60,holding);
    assert.ok(!holding());
});

test('silent hunters wait behind steel and let a visitor come close',() => {
    const r = raid('silent',{seats:4});
    const id = 'bot:quill', brain = r.brain(id);
    r.run(200,()=>{
        if (brain.duty.stage?.kind==='lurk') assert.ok(!brain.command?.radarPulse);
        return brain.duty.arrived===undefined;
    });
    r.run(12);
    const actor = r.actor(id), {duty} = brain;
    assert.equal(duty.stage.kind,'lurk');
    assert.ok(actor.dark && Math.hypot(...actor.velocity)<6,'engines down');
    assert.ok(!r.world.session.lineBlocked(new Vector3(...actor.position),new Vector3(...duty.base)),'sees the way in');
    const visitor = distance => {
        const at = new Vector3(...actor.position).add(new Vector3(distance,0,0)).toArray();
        actor.patrolMemoryActive = false;
        actor.receiver.tracks.add('host');
        const command = {};
        brain.sweep(actor,command);
        return brain.goal(actor,new Vector3(),{...r.actor('host'),position:at,velocity:[0,0,0]});
    };
    assert.ok(visitor(850),'holds fire');
    assert.ok(visitor(620),'still holds fire');
    assert.equal(visitor(420),undefined,'attacks');
    r.world.tick += 60*60;
    actor.combatThreatUntil = r.world.tick/60+3;
    assert.equal(visitor(850),undefined,'answers a shot at any range');
});

test('the wing cuts ordinary cargo open with real shots and leaves vaults alone',() => {
    const r = raid('rush',{seats:4,focus:'east',other:'west'});
    const vaults = r.drift.sector.objects.filter(o=>o.kind!=='pallet');
    const strength = vaults.map(o=>o.strength);
    r.run(150,()=>!r.drift.sector.objects.some(o=>o.kind==='pallet' && o.open));
    const open = r.drift.sector.objects.filter(o=>o.kind==='pallet' && o.open);
    assert.equal(open.length,1);
    assert.ok(r.heard.some(n=>n.kind==='shot' && wing.includes(n.source)));
    assert.ok(r.heard.some(n=>n.kind==='breach' && wing.includes(n.source)),'other pilots can hear the job');
    assert.ok(r.drift.sector.loot.some(l=>range(l.position,open[0].position)<120),'the cargo stays there');
    assert.deepEqual(vaults.map(o=>o.strength),strength);
});

test('both sides of an exchange hold fire until the goods change hands, once',() => {
    for (const [seats,buyer] of [[2,'bot:latch'],[4,'bot:wisp']]) {
        const r = raid('exchange',{seats});
        const {meeting} = r.brain('bot:quill').duty.board;
        meeting.betrayal = false;
        const party = ['bot:quill',buyer];
        r.brain('bot:quill').investigate(place(r,'battleship').position,40,4);
        assert.ok(r.world.tick>=r.brain('bot:quill').until,'a distant sighting is somebody else’s job');
        r.run(265,events=>{
            for (const e of events) if ((e.type==='shot'||e.type==='beam') && r.calls.length===0) assert.ok(!party.includes(e.ownerId),e.ownerId);
            return r.calls.length===0;
        });
        assert.deepEqual(r.calls,[['handoff','bot:quill',buyer,'carrier']]);
        assert.ok(range(r.actor('bot:quill').position,r.actor(buyer).position)<320);
        assert.equal(r.heard.filter(n=>n.kind==='hail').length,1);
        r.run(5);
        assert.equal(r.calls.length,1);
        if (buyer==='bot:latch') assert.ok(r.brain(buyer).leaving,'the buyer carries it to an exit');
    }
});

test('shots end an exchange, and a betrayal is reported once',() => {
    for (const treason of [true,false]) {
        const r = raid('exchange',{seats:2});
        const {meeting} = r.brain('bot:quill').duty.board;
        meeting.betrayal = false;
        r.run(265,()=>meeting.state!=='talk');
        assert.equal(meeting.state,'talk');
        const latch = r.actor('bot:latch');
        latch.combatThreatId = treason?'bot:quill':'host';
        latch.combatThreatUntil = r.world.tick/60+2;
        r.run(.1);
        assert.equal(meeting.state,'broken');
        assert.deepEqual(r.calls,treason?[['betray','carrier']]:[]);
        assert.equal(r.brain('bot:quill').pact('bot:latch'),!treason,'a stranger cannot start a war between them');
        r.run(16);
        assert.equal(r.brain('bot:quill').pact('bot:latch'),false);
        assert.ok(!r.calls.some(c=>c[0]==='handoff'));
    }
    const r = raid('exchange',{seats:2});
    r.brain('bot:quill').duty.board.meeting.betrayal = true;
    r.run(275,()=>r.calls.length<2);
    assert.deepEqual(r.calls.map(c=>c[0]),['handoff','betray']);
});

test('ships plan around radiation and get out of it',() => {
    const r = raid('aftershock',{seats:2});
    const site = place(r,'carrier');
    r.run(70);
    r.drift.sector.activity = {kind:'radiation',site:site.id,position:site.position,endsAt:0,radius:900};
    for (const id of r.drift.traffic.keys()) if (r.actor(id)) {
        const actor = r.actor(id);
        actor.combatThreatUntil = 0;
        actor.receiver.tracks.clear();
        // Start two of them inside.
        if (id==='bot:latch' || id==='bot:quill') actor.position = new Vector3(...site.position).add(new Vector3(0,560,id==='bot:quill'?-90:90)).toArray();
    }
    r.run(45);
    for (let i=0;i<20;i++) {
        r.run(1);
        for (const id of ['bot:quill','bot:latch','bot:wisp']) {
            const actor = r.actor(id);
            if (!actor || r.world.tick/60<(actor.combatThreatUntil??0) || actor.targetId) continue;
            assert.ok(!irradiated(r.drift,actor.position,-60),`${id} ${range(actor.position,site.position)}`);
        }
    }
});

test('scavengers judge a distant noise by temper and only avoid patrols they have seen',() => {
    const r = raid('ghost');
    const id = 'bot:latch', brain = r.brain(id), actor = r.actor(id);
    actor.position = above(r,0,0);
    const at = above(r,900,0);
    const hear = (temper,kind) => {
        brain.temper = {...brain.temper,id:temper};
        brain.brief.tip = undefined;
        brain.avoidUntil = 0;
        r.world.tick += 15*60;
        brain.overhear(kind,at);
        return brain.brief.tip ? 'look' : brain.avoidUntil>r.world.tick ? 'avoid' : 'ignore';
    };
    assert.equal(hear('greedy','shot'),'look');
    assert.ok(range(brain.brief.tip.position,at)>1 && range(brain.brief.tip.position,at)<260,'only a rough fix');
    assert.ok(brain.brief.tip.at-r.world.tick>=20*60,'lets the shooting stop first');
    assert.equal(hear('steady','shot'),'avoid');
    assert.equal(hear('steady','distress'),'look');
    assert.equal(hear('cautious','breach'),'avoid');
    assert.equal(hear('cautious','hail'),'ignore');

    const gate = r.drift.sector.gates[0];
    r.actor('bot:quill').position = new Vector3(...gate.position).addScaledVector(new Vector3(...gate.axis),300).toArray();
    actor.receiver.tracks.clear();
    actor.receiver.returns.length = 0;
    brain.brief.watch(actor);
    assert.equal(brain.brief.gateCost(gate),0,'nobody told it');
    actor.receiver.tracks.add('bot:quill');
    brain.brief.watch(actor);
    assert.ok(brain.brief.gateCost(gate)>0);
});

test('a scavenger restarts a dead gate before calling it',() => {
    const r = raid('ghost');
    const id = 'bot:latch', gate = r.drift.sector.gates.find(g=>!g.closesAt), brain = r.brain(id);
    gate.fault = true;
    const verbs = [];
    r.drift.activate = (who,target,verb) => { if (who===id) verbs.push([target,verb]); };
    r.actor(id).position = new Vector3(...gate.position).addScaledVector(new Vector3(...gate.axis),180).toArray();
    r.actor(id).velocity = [0,0,0];
    r.pilot(id).sortie.cargo.push('circuits');
    r.actor(id).receiver.tracks.clear();
    brain.leaving = true;
    r.run(1);
    assert.deepEqual(verbs[0],[gate.id,'restart']);
});

test('a wing down to two ships gives up its posts and flies together',() => {
    const r = raid('silent',{seats:4});
    r.run(20);
    for (const id of ['bot:quill','bot:comet']) { r.pilot(id).alive = false; r.pilot(id).actor = null; }
    r.run(2);
    assert.equal(r.brain('bot:brick').duty.stage.kind,'beat');
    assert.equal(r.brain('bot:wisp').lead(r.actor('bot:wisp'))?.id,'bot:brick');
});
