import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { fieldWorld } from '../helpers/field-world.mjs';
import { finishMatchDeployment, startWithConfirmedLoadouts } from '../helpers/multiplayer.mjs';
import { createMultiplayerMatch } from '../../src/game/multiplayer/matchRules.js';
import { MATCH_STEP, MatchWorld } from '../../src/game/multiplayer/matchWorld.js';
import { fireMatchBeam, fireMatchRound } from '../../src/game/multiplayer/matchProjectiles.js';
import { WEAPONS, LAUNCHERS } from '../../src/game/weapons.js';
import { MotionReader, MotionWriter } from '../../src/game/multiplayer/motion.js';

function round() {
    const session = fieldWorld(718, {arena:true});
    session.renderer.updateWorld = () => {};
    session.stageArenaSite('verge-lanes');
    const match = createMultiplayerMatch({hostId:'host', seed:718, settings:{mode:'blackbox'}});
    for (const id of ['guest','wing','enemy']) assert.ok(match.addPlayer(id, id).ok);
    assert.ok(startWithConfirmedLoadouts(match).ok);
    const world = new MatchWorld(match, session, () => {}, () => {});
    for (const actor of world.actors()) assert.ok(world.spawn(actor));
    finishMatchDeployment(world);
    world.step();
    return world;
}

test('a committed escort leaves the loose recorder to the next bot', () => {
    const world = round(), ships = world.actors(), [lead,,wing] = ships;
    world.bots.set(lead.id, {});
    world.bots.set(wing.id, {});
    assert.equal(world.box.goal(wing, ships, new Vector3()), undefined);
    lead.markUntil = world.tick * MATCH_STEP + 5;
    assert.deepEqual(world.box.goal(wing, ships, new Vector3()).toArray(), world.box.state.position);
});

test('the first team to fly three recorders through its own gate wins', () => {
    const world = round();
    const {box, match} = world;
    const [pilot] = world.actors();
    const origin = new Vector3().fromArray(box.route.origin);
    const gate = new Vector3().fromArray(box.route[pilot.team]);
    const axis = gate.clone().sub(origin).normalize();
    const muzzle = origin.clone().addScaledVector(axis, -90);
    for (let score = 1; score <= 3; score++) {
        world.tick = Math.max(box.state.unlock, world.tick);
        assert.equal(box.trace(muzzle, origin, {t:.1}).box, undefined, 'cover blocks the shot');
        fireMatchBeam(world.combat, pilot, WEAPONS.beam, 'test', muzzle, axis);
        assert.equal(box.state.sealed, false);
        origin.toArray(pilot.position);
        box.step([pilot]);
        assert.equal(box.state.carrier, pilot.id);
        world.step(); // Idle controls are shared and frozen.
        world.receiveInput(pilot.id, {sequence:score, life:pilot.life, afterburner:true});
        world.step();
        assert.equal(pilot.afterburning, false);
        gate.clone().addScaledVector(axis, -5).toArray(pilot.position);
        box.step([pilot]);
        assert.equal(match.deliveries[pilot.team], score-1);
        gate.clone().addScaledVector(axis, 5).toArray(pilot.position);
        box.step([pilot]);
        assert.equal(match.deliveries[pilot.team], score);
        assert.equal(box.state.carrier, null);
        assert.equal(box.state.sealed, true);
        assert.equal(box.trace(muzzle, origin), undefined, 'reset delay');
    }
    assert.equal(match.phase, 'ended');
    assert.deepEqual(match.result.winnerTeams, [pilot.team]);
    assert.equal(match.snapshot().standings.players[0].deliveries, 3);
});

test('a destroyed carrier drops the box, with one assist and a wing save', () => {
    const world = round();
    const {match, box} = world;
    const [killer, victim, wing] = world.actors();
    wing.hull = 1;
    box.release(victim);
    victim.position = [...box.route.origin];
    box.step([victim]);
    world.noteHit({ownerId:wing.id, targetId:victim.id, ownerLife:wing.life});
    world.noteHit({ownerId:victim.id, targetId:wing.id, ownerLife:victim.life});
    world.recordDeath(victim.id, killer.id, victim.life, killer.life, 'pulse');
    assert.equal(match.players.get(wing.id).assists, 1);
    assert.equal(match.players.get(killer.id).saves, 1);
    assert.equal(match.players.get(victim.id).loss.payout, 1000);
    assert.equal(box.state.carrier, null);
    assert.equal(box.state.sealed, false);
    assert.deepEqual(box.state.position, victim.position);
    world.recordDeath(killer.id);
    assert.equal(match.players.get(killer.id).credits, 0, 'unforced crashes earn nothing');
});

test('autopilot releases controls to the same pilot and expires after 60 seconds', () => {
    const world = round();
    const pilot = world.match.players.get('guest'), actor = pilot.actor;
    world.handoff('guest', true);
    world.step();
    assert.equal(world.bots.has('guest'), true);
    world.handoff('guest', false);
    assert.equal(pilot.actor, actor);
    assert.equal(world.bots.has('guest'), false);
    world.receiveInput('guest', {life:1, sequence:6, fire:true});
    world.receiveInput('guest', {life:1, sequence:7, fire:false});
    world.step();
    assert.ok(world.events.some(e => e.ownerId === 'guest' && ['shot','beam'].includes(e.type)));
    world.handoff('guest', true);
    world.tick += 3600;
    world.step();
    assert.equal(pilot.connected, false);
    assert.equal(world.bots.has('guest'), false);
});

test('the match host resolves a fresh turn and keeps a broken seeker in physical flight', () => {
    const world = round();
    const [owner, target] = world.actors();
    target.stats = {...target.stats, decoyChance:0};
    const muzzle = new Vector3().fromArray(target.position);
    muzzle.z -= 260;
    const shot = fireMatchRound(world.combat, owner, LAUNCHERS.seeker, 'rack', muzzle,
        new Vector3(0,0,1), target);
    world.step();
    assert.equal(shot.lostTrack,false);
    for(let i=0;i<30;i++){
        world.receiveInput(target.id,{life:target.life,sequence:i+1,yaw:1,throttle:1});
        world.step();
    }
    assert.equal(shot.lostTrack,true);
    assert.ok(shot.life>0);
    const heading=shot.velocity.slice(),position=shot.position.slice();
    world.step();
    assert.deepEqual(shot.velocity,heading);
    assert.notDeepEqual(shot.position,position);
});

test('countermeasures divert an incoming seeker and respect the dispenser cooldown', () => {
    const world = round();
    const [owner, target] = world.actors();
    target.stats = {...target.stats, decoyChance:100};
    const muzzle = new Vector3().fromArray(target.position).addScalar(100);
    const fire = () => fireMatchRound(world.combat, owner, LAUNCHERS.seeker, 'rack', muzzle,
        new Vector3(-1,-1,-1).normalize(), target);
    const first = fire();
    world.step();
    assert.equal(first.targetId, undefined);
    const second = fire();
    world.step();
    assert.equal(second.targetId, target.id);
    assert.equal(world.events.filter(e => e.type === 'flare').length, 1);
});

test('guest bolts bridge dropped packets and disappear on the next authoritative removal', () => {
    const writer = new MotionWriter(), reader = new MotionReader();
    const shot = {id:'p-1', life:3, position:[0,0,0], velocity:[60,0,0]};
    const sample = (tick, shots) => writer.encode({tick, actors:[], projectiles:shots});
    const first = sample(1, [shot]);
    reader.receive(first.fresh);
    assert.equal(sample(4,[shot]).fresh.length, 0);
    const next = reader.decode(sample(7,[shot]).motion);
    assert.deepEqual(next.projectiles[0].position, [6,0,0]);
    assert.equal(next.projectiles[0].life, 3-6*MATCH_STEP);
    assert.deepEqual(reader.decode(sample(10,[]).motion).projectiles, []);
    assert.equal(reader.bolts.size, 0);
});
