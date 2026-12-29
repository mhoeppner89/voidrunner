import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { fieldWorld } from '../helpers/field-world.mjs';
import { finishMatchDeployment } from '../helpers/multiplayer.mjs';
import { createMultiplayerMatch } from '../../src/game/multiplayer/matchRules.js';
import { MatchWorld } from '../../src/game/multiplayer/matchWorld.js';
import { rivalTemper } from '../../src/game/multiplayer/driftTraffic.js';
import { WORK_RANGE, dist2 } from '../../src/game/multiplayer/driftRules.js';

const range = (a,b) => Math.sqrt(dist2(a,b));

function raid(seed=718) {
    const session = fieldWorld(seed,{arena:true});
    session.renderer.updateWorld = () => {};
    session.stageArenaSite('mourning-carrier');
    const match = createMultiplayerMatch({hostId:'host',seed,settings:{mode:'drift',siteId:'mourning-carrier',friendlyFire:true,driftPractice:true}});
    assert.ok(match.driftReady('host',{shipId:'wayfarer',gear:{guns:null,utility:null},ready:true}).ok);
    assert.ok(match.start('host').ok);
    const world = new MatchWorld(match,session,()=>{},()=>{});
    for (const actor of world.actors()) assert.ok(world.spawn(actor));
    assert.ok(world.drift.stage());
    finishMatchDeployment(world);
    world.step();
    const pilot = id => match.players.get(id);
    return {world, match, drift:world.drift, pilot, actor:id => pilot(id).actor, brain:id => world.drift.traffic.get(id)};
}
const think = ({brain,actor},id,enemy) => {
    const command = {}, out = new Vector3();
    brain(id).sweep(actor(id),command);
    return {command, out, goal:brain(id).goal(actor(id),out,enemy)};
};
const wing = ['bot:wisp','bot:brick','bot:quill'];
// Open water high above the graveyard, inside the raid perimeter.
const above = (r,x,z) => [r.world.center.x+x,r.world.center.y+3000,r.world.center.z+z];

test('a scout calls one sighting to the wing, and nobody follows the thief after it is lost',() => {
    const r = raid(), {world} = r;
    r.actor('bot:wisp').position = above(r,0,0);
    r.actor('bot:quill').position = above(r,1500,0);
    r.actor('bot:brick').position = above(r,1700,0);
    const thief = r.actor('host');
    thief.position = above(r,300,200);
    const kite = r.actor('bot:wisp');
    kite.receiver.tracks.add('host');
    kite.patrolMemoryActive = false;
    think(r,'bot:wisp',thief);
    const seen = [...thief.position];

    // The radio call takes a moment, then brings the pair to the same fix.
    think(r,'bot:quill');
    assert.ok(world.tick>=r.brain('bot:quill').until);
    kite.receiver.tracks.clear();
    kite.patrolMemoryActive = true;
    thief.position = above(r,-900,-900);
    for (let i=0;i<300;i++) {
        world.tick++;
        for (const id of wing) think(r,id,id==='bot:wisp'?thief:undefined);
    }
    for (const id of wing) {
        assert.ok(world.tick<r.brain(id).until,id);
        assert.deepEqual(r.brain(id).track.toArray(),seen,id);
        assert.ok(think(r,id).out.distanceTo(new Vector3(...seen))<450,id);
    }
    // They arrive, fan out over separate water and give the search up.
    const legs = new Set();
    for (const id of wing) r.actor(id).position = [...seen];
    for (let i=0;i<60*60;i++) {
        world.tick++;
        for (const id of wing) {
            const {goal} = think(r,id);
            if (r.brain(id).leg===1) legs.add(goal.toArray().map(Math.round).join());
        }
    }
    assert.ok(legs.size>=3);
    for (const id of wing) assert.ok(world.tick>=r.brain(id).until,id);
});

test('one distant noise draws the nearest patrol to an approximate place',() => {
    const r = raid();
    r.actor('bot:wisp').position = above(r,1500,0);
    r.actor('bot:quill').position = above(r,-1000,0);
    r.actor('bot:brick').position = above(r,-1150,0);
    const at = above(r,0,0);
    r.drift.noise('breach',at,2200,'host');
    assert.equal(r.brain('bot:wisp').until,0);
    const {track,until} = r.brain('bot:quill');
    assert.ok(until>r.world.tick);
    const error = range(track.toArray(),at);
    assert.ok(error>1 && error<300,error);
    // A second disturbance at the same place is worth another ship.
    r.world.tick += 15*60;
    r.drift.noise('breach',at,2200,'host');
    assert.ok(r.brain('bot:wisp').until>r.world.tick);
});

test('Talons let a runner go beyond the wrecks unless the runner shoots back',() => {
    const r = raid(), {world} = r;
    const quill = r.actor('bot:quill'), host = r.actor('host');
    const chase = x => {
        quill.position = above(r,x,0);
        host.position = above(r,x+300,0);
        quill.receiver.tracks.add('host');
        quill.patrolMemoryActive = false;
        world.tick += 60;
        return think(r,'bot:quill',host).goal;
    };
    assert.equal(chase(0),undefined);
    assert.equal(chase(800),undefined);
    quill.combatThreatUntil = world.tick/60+3;
    assert.equal(chase(1000),undefined);
    quill.combatThreatUntil = 0;
    assert.ok(chase(1100),'patrol resumes');
    assert.ok(r.brain('bot:brick').standDown>world.tick,'the pair breaks off together');
});

test('a scavenger breaks off an even fight and never abandons an open exit for one',() => {
    const r = raid(175), {world} = r;
    const id = 'bot:latch', actor = r.actor(id), enemy = r.actor('bot:quill');
    actor.position = above(r,0,0);
    enemy.position = above(r,200,0);
    actor.receiver.tracks.clear();
    actor.receiver.tracks.add(enemy.id);
    actor.patrolMemoryActive = false;
    let fought = 0;
    while (!think(r,id,enemy).goal && fought<60*60) { world.tick++; fought++; }
    assert.ok(fought>60 && fought<60*60,fought);
    assert.ok(r.brain(id).running);

    const gate = r.match.sector.gates.find(g=>!g.closesAt);
    actor.position = new Vector3(...gate.position).addScaledVector(new Vector3(...gate.axis),200).toArray();
    enemy.position = [...actor.position];
    gate.cycle = {until:world.tick+1200,open:true};
    r.drift.surveys.get(id).heard.add(gate.id);
    r.brain(id).leaving = true;
    r.brain(id).breakUntil = world.tick = world.tick+3600;
    gate.cycle.until = world.tick+1200;
    const {goal} = think(r,id,enemy);
    const side = goal.clone().sub(new Vector3(...gate.position)).dot(new Vector3(...gate.axis));
    assert.ok(side<-100,'straight through the aperture');
});

test('a scavenger saves its engine burn for an escape and then asks for full boost',() => {
    const r = raid(), {world} = r;
    const id = 'bot:flint', ship = r.actor(id), brain = r.brain(id);
    // Same clear leg and starting velocity for both decisions.
    ship.position = above(r,0,800);
    ship.rotation = [0,0,0,1];
    ship.velocity = [0,0,-ship.stats.maxSpeed];
    ship.energy = ship.stats.energyCapacity;
    ship.receiver.tracks.clear();
    const refuge = {id:'clear-leg', position:above(r,0,-800)};
    brain.next = refuge;
    brain.site = brain.route = undefined;
    const fly = () => world.bots.get(id).actions(world.botEnvironment,world.tick/60,1/60);
    assert.equal(fly().afterburner,false,'keep a low signature while searching');
    brain.fleeUntil = brain.refugeUntil = world.tick+600;
    brain.refuge = refuge;
    const escape = fly();
    assert.equal(escape.afterburner,true);
    assert.equal(escape.throttleSet,1,'boost must do more than light up the ship on radar');

    // A second pilot crossing the escape lane need not be the target.
    const crossing = r.actor('bot:latch');
    crossing.position = above(r,0,760);
    crossing.velocity = [0,0,0];
    world.bots.get(id).nextScan = world.tick/60+1;
    assert.equal(fly().afterburner,true,'no knowledge of an untracked ship');
    ship.receiver.tracks.add(crossing.id);
    const braking = fly();
    assert.equal(braking.afterburner,false,'leave braking room for a closing hull');
    assert.ok(braking.throttleSet<.65);
    crossing.velocity[0] = 140;
    assert.equal(fly().afterburner,true,'resume the burn when the other pilot will pass clear');
    crossing.velocity = [0,0,50];
    crossing.position = above(r,0,700);
    assert.equal(fly().afterburner,false);
    assert.ok(Math.abs(world.bots.get(id).heading.x)>.8,'break out of a head-on flight path');
});

test('scavengers open clamps with real shots and pick crates up by flying to them',() => {
    const r = raid(941), {world,match,drift} = r;
    const rivals = ['bot:latch','bot:flint'];
    const shots = new Set(), takes = [], breached = [];
    let crates = [], poses = new Map();
    for (let i=0;i<60*130;i++) {
        crates = match.sector.loot.map(l=>({...l}));
        for (const id of rivals) if (r.actor(id)) poses.set(id,[...r.actor(id).position]);
        const closed = match.sector.objects.filter(o=>!o.open);
        world.step();
        match.tick(1/60);
        for (const id of rivals) {
            const a = r.actor(id);
            if (a) assert.ok(range(a.position,poses.get(id))<4,'no teleport');
            if (r.brain(id).clamp) assert.ok(drift.surveys.get(id).known.has(r.brain(id).clamp.id),'only hardware it has found');
        }
        for (const e of world.events) {
            if (e.type==='shot' || e.type==='beam') shots.add(e.ownerId);
            if (e.type==='drift' && e.action==='breach') breached.push(e.audience);
            if (e.type==='drift' && e.action==='take' && rivals.includes(e.audience)) {
                const gone = crates.filter(l=>l.item===e.item && !match.sector.loot.some(m=>m.id===l.id));
                takes.push(e.audience);
                // Loot released on this same tick has no earlier position.
                if (gone.length) assert.ok(gone.some(l=>range(l.position,poses.get(e.audience))<54),e.item);
            }
        }
        for (const o of closed) if (o.open && o.kind!=='pallet' && o.kind!=='vault')
            assert.ok(rivals.some(id=>poses.has(id) && range(poses.get(id),o.position)<=WORK_RANGE+4),o.id);
        world.events.length = 0;
    }
    assert.ok(breached.length && breached.every(id=>shots.has(id)));
    assert.ok(takes.length>=4);
});

test('a loaded scavenger calls, waits for and crosses a gate, or spends a key on a known slip',() => {
    for (const exit of ['gate','slip']) {
        const r = raid(941), {world,match,drift} = r;
        const id = 'bot:latch', pilot = r.pilot(id), actor = r.actor(id);
        for (const talon of [...wing,'bot:flint','host']) r.actor(talon).position = above(r,(wing.indexOf(talon)+2)*300,-2500);
        const door = exit==='slip' ? drift.exits.slots.get('D') : match.sector.gates.find(g=>!g.closesAt);
        pilot.sortie.cargo.push(exit==='slip'?'cipher':'circuits','cells');
        if (exit==='slip') pilot.sortie.intel.push('D');
        actor.position = new Vector3(...door.position).addScaledVector(new Vector3(...door.axis),420).toArray();
        actor.velocity = [0,0,0];
        r.brain(id).leaving = true;
        let called = 0, opened = 0;
        for (let i=0;i<60*75 && !pilot.sortie.outcome;i++) {
            // Keep the patrol and the other pilots out of this approach.
            for (const other of [...wing,'bot:flint','host']) r.actor(other).position = above(r,([...wing,'bot:flint','host'].indexOf(other)-2)*700,-2500);
            world.step();
            match.tick(1/60);
            if (door.cycle && !called) called = world.tick;
            if (door.cycle?.open && !opened) opened = world.tick;
            if (!opened) assert.equal(pilot.sortie.outcome,null);
        }
        assert.equal(pilot.sortie.outcome,'extracted',exit);
        assert.equal(pilot.sortie.exit,door.id);
        assert.ok(opened-called>=(exit==='slip'?6:15)*60,'the full charge');
        assert.equal(pilot.sortie.cargo.includes('cipher'),false);
    }
});

test('each raid sends two different kinds of scavenger',() => {
    const seen = new Map();
    for (let seed=0;seed<60;seed++) {
        const pair = [0,1].map(slot=>rivalTemper({seed,round:1},slot).id);
        assert.notEqual(pair[0],pair[1]);
        for (const id of pair) seen.set(id,(seen.get(id)??0)+1);
    }
    assert.equal(seen.size,3);
    assert.ok([...seen.values()].every(n=>n>20),[...seen]);
});

// Roadmaps build against the wall clock, so exact departures vary between
// machines. The spread across several complete sorties is the stable part.
test('some scavengers leave early, others stay and take the bigger risk',() => {
    const departures = [], fates = [];
    for (const seed of [718,2,4,6]) {
        const r = raid(seed), {world,match} = r;
        const rivals = ['bot:latch','bot:flint'].map(r.pilot);
        while (match.phase==='playing' && rivals.some(p=>!p.sortie.outcome)) {
            // A long-range sweep can find the idle human and end the raid
            // early, marking every surviving bot stranded. Keep the observer
            // alive so only the exit clock can strand a scavenger.
            r.actor('host').hull=r.actor('host').maxHull;
            world.step();
            match.tick(1/60);
            for (const e of world.events) if (e.type==='drift' && e.action==='out') departures.push(900-match.remainingSeconds);
            world.events.length = 0;
        }
        fates.push(...rivals.map(p=>p.sortie.outcome));
    }
    // A wedged hull must work itself free. Seed 6 used to leave one in a bay.
    assert.ok(!fates.includes('stranded'),`${fates}`);
    assert.ok(departures.length>=3,`${fates}`);
    assert.ok(Math.min(...departures)>120 && Math.min(...departures)<300,`${departures}`);
    assert.ok(Math.max(...departures)>300,`${departures}`);
});
