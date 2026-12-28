import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { fieldWorld } from '../helpers/field-world.mjs';
import { finishMatchDeployment } from '../helpers/multiplayer.mjs';
import { createMultiplayerMatch } from '../../src/game/multiplayer/matchRules.js';
import { MatchWorld } from '../../src/game/multiplayer/matchWorld.js';
import { MotionWriter } from '../../src/game/multiplayer/motion.js';

function raid(count=1, seed=718, rivals=true) {
    const session = fieldWorld(seed, {arena:true});
    session.renderer.updateWorld = () => {};
    session.stageArenaSite('mourning-carrier');
    const match = createMultiplayerMatch({hostId:'host',seed,settings:{mode:'drift',siteId:'mourning-carrier',friendlyFire:rivals}});
    for (let n=1;n<count;n++) assert.ok(match.addPlayer('g'+n,'Pilot '+n).ok);
    for(const pilot of match.connectedHumans()) assert.ok(match.driftReady(pilot.id,{shipId:'wayfarer',gear:{guns:null,utility:null},ready:true}).ok);
    assert.ok(match.start('host').ok);
    const world = new MatchWorld(match,session,()=>{},()=>{});
    for(const actor of world.actors()) assert.ok(world.spawn(actor));
    assert.ok(world.drift.stage());
    finishMatchDeployment(world);
    world.step();
    return world;
}
function approach(actor,gate,distance) {
    new Vector3().fromArray(gate.position).addScaledVector(new Vector3().fromArray(gate.axis),distance).toArray(actor.position);
}

test('solo recovery, optional core burn and actual green aperture crossing',()=>{
    const world = raid();
    const {match,drift} = world;
    const [pilot] = match.connectedHumans();
    const {actor,sortie} = pilot;
    const gate = match.sector.gates[0];
    const core = match.sector.loot.find(l=>l.item==='core');
    assert.ok(core);
    actor.position = [...core.position];
    drift.step([actor]);
    assert.deepEqual(sortie.cargo,['core']);
    approach(actor,gate,500);
    drift.activate('host','A');
    assert.equal(match.sector.active,null);
    approach(actor,gate,50);
    drift.activate('host','A');
    drift.activate('host','A');
    assert.equal(sortie.cargo.length,1);
    drift.activate('host','A',true);
    assert.equal(sortie.cargo.length,0);
    assert.equal(match.sector.active.until,world.tick+600);
    drift.step([actor]);
    approach(actor,gate,-5);
    drift.step([actor]);
    assert.equal(sortie.outcome,null);
    world.tick+=600;
    drift.step([actor]);
    assert.equal(sortie.outcome,null);
    approach(actor,gate,1);
    drift.step([actor]);
    assert.equal(sortie.outcome,'extracted');
    assert.equal(match.phase,'ended');
    assert.ok(match.returnToLobby('host').ok);
    assert.equal(match.players.size,1);
    assert.equal(match.sector,undefined);
});

test('four rival pilots plus guards, shared exit and no mid-raid refits',()=>{
    const world=raid(4,175);
    const {match,drift}=world;
    assert.equal(world.actors().length,6);
    assert.ok(match.canDamage('host','g1'));
    const bytes=JSON.stringify(new MotionWriter().encode(world.snapshot()).motion).length;
    assert.ok(bytes<8192,bytes);
    const [host,guest,third,last]=match.connectedHumans();
    guest.sortie.cargo.push('cipher');
    world.recordDeath(guest.id,host.id);
    assert.equal(guest.sortie.outcome,'destroyed');
    assert.equal(match.respawn(guest.id).ok,false);
    assert.ok(match.sector.loot.some(l=>l.item==='cipher'));
    const gate=match.sector.gates[1];
    for(const p of [host,third])approach(p.actor,gate,10);
    drift.activate(third.id,'B');
    world.tick+=1500;
    drift.step([host.actor,third.actor]);
    approach(host.actor,gate,-1);
    drift.step([host.actor]);
    assert.equal(host.sortie.outcome,'extracted');
    assert.equal(match.phase,'playing');
    match.tick(601);
    assert.equal(last.sortie.outcome,'stranded');
    assert.equal(host.sortie.outcome,'extracted');
});

test('crew fire protection and last call for a solo survivor',()=>{
    const world=raid(2,941,false);
    const {match,drift}=world;
    assert.ok(!match.canDamage('host','g1'));
    assert.ok(match.canDamage('bot:wisp','g1'));
    drift.depart('g1');
    match.removePlayer('g1');
    assert.equal(match.phase,'playing');
    match.remainingSeconds=44;
    world.step();
    assert.ok(match.sector.active.final);
    world.recordDeath('host','bot:wisp');
    assert.equal(match.phase,'ended');
});

test('solo rival recovers cargo, buys an early exit with a core and leaves the room running',()=>{
    const world=raid(1,175);
    const rival=world.match.players.get('bot:latch');
    let powered=false, spent=false;
    for(let i=0;i<60*75 && !rival.sortie.outcome;i++) {
        world.step();
        const active=world.match.sector.active;
        powered ||= Boolean(active);
        spent ||= Boolean(active?.burnt);
    }
    assert.ok(powered && spent);
    assert.equal(rival.sortie.outcome,'extracted');
    assert.ok(rival.sortie.cargo.length);
    assert.equal(world.match.phase,'playing');
});

test('hold auto-upgrades, short handoff preserves cargo and a wreck spills it once',()=>{
    const world=raid(2,718);
    const {match,drift}=world;
    const [,guest]=match.connectedHumans();
    const cargo=guest.sortie.cargo;
    cargo.push('cells','core','circuits','cipher');
    const box=match.sector.loot.find(l=>l.item==='blackbox');
    guest.actor.position=[...box.position];
    drift.step([guest.actor]);
    assert.deepEqual(cargo,['core','circuits','cipher','blackbox']);
    assert.ok(match.sector.loot.some(l=>l.item==='cells' && l.position[0]===box.position[0]));
    world.handoff(guest.id,true);
    world.step();
    world.handoff(guest.id,false);
    assert.equal(guest.sortie.cargo,cargo);
    world.recordDeath(guest.id,'host');
    world.recordDeath(guest.id,'host');
    assert.equal(match.sector.loot.filter(l=>l.item==='blackbox').length,1);
    assert.equal(guest.sortie.outcome,'destroyed');
});

test('Drift cockpit withholds power and core burn behind cover until the host sight test clears', async () => {
    const {DriftFlight} = await import('../../src/game/multiplayer/driftFlight.js');
    const sector = {gates:[{id:'A', position:[8,0,0]}], loot:[]};
    let blocked = true, probes = 0;
    const flight = new DriftFlight({lineBlocked(from,to) {
        assert.equal(from.x,8);
        assert.equal(to.x,0);
        probes++;
        return blocked;
    }});
    flight.sector = sector;
    flight.cargo = ['core'];
    const requests = [];
    const controller = {state:{sector},gate:(...args)=>requests.push(args)};
    const press = x => {
        flight.update(controller, 0, {position:[x,0,0]});
        flight.press(controller);
    };
    press(5000);
    assert.equal(probes,0);
    for (const active of [null, {id:'A',until:120}]) {
        sector.active = active;
        blocked = true;
        press(0);
        assert.equal(flight.blocked,true);
        const hud = {};
        flight.hud(hud,'0:01');
        assert.ok(hud.ownMonitorSummary);
        blocked = false;
        press(0);
    }
    assert.deepEqual(requests,[['A',false],['A',true]]);
});

test('Latch drops his fitted recovery shield once, never a factory gun or stale lobby gear', () => {
    const world=raid(), {match}=world, latch=match.players.get('bot:latch');
    const {actor}=latch;
    assert.equal(actor.shipId,'speedster');
    assert.equal(actor.shipId,latch.starterShipId);
    assert.equal(actor.outfitting.loadouts[actor.shipId].utility[0],'recovery-shield');
    const start=match.sector.loot.length;
    latch.starterGear={guns:'ripper',utility:'capacitor-bank'};
    world.recordDeath(actor.id,'host',actor.life,1,'pulse');
    world.recordDeath(actor.id,'host',actor.life,1,'pulse');
    assert.deepEqual(match.sector.loot.slice(start).map(drop=>drop.item),['utility:recovery-shield']);
});
