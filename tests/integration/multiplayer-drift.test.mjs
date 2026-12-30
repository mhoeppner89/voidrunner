import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { MotionWriter } from '../../src/game/multiplayer/motion.js';
import { t } from '../../src/game/i18n.js';
import { DriftFlight } from '../../src/game/multiplayer/driftFlight.js';
import { raid, approach } from '../helpers/drift-world.mjs';

test('the first frame with flight controls live also accepts one use of Silent Sweep',()=>{
    const world=raid();
    const {actor,sortie}=world.match.players.get('host');
    sortie.tool='array';
    const remaining=()=>world.snapshot().actors.find(a=>a.id==='host').deployTicks;
    actor.deployUntilTick=world.tick+1;
    assert.equal(remaining(),1);
    world.drift.activate('host','array','tool');
    assert.equal(sortie.toolUsed,false);
    world.step();
    assert.equal(remaining(),0);
    world.drift.activate('host','array','tool');
    assert.equal(sortie.toolUsed,true);
    const until=world.tick+20*60;
    assert.equal(actor.arrayUntil,until);
    world.step();
    world.drift.activate('host','array','tool');
    assert.equal(actor.arrayUntil,until,'a duplicate press must not refresh the sweep');
});

test('solo recovery, optional core burn and actual green aperture crossing',()=>{
    const world = raid();
    const {match,drift} = world;
    const [pilot] = match.connectedHumans();
    const {actor,sortie} = pilot;
    const gate = match.sector.gates[0];
    assert.ok(actor.dark);
    const core=drift.drop('core',actor.position);
    assert.ok(core);
    drift.step([actor]);
    assert.deepEqual(sortie.cargo,['core']);
    approach(actor,gate,500);
    drift.activate('host','A','call');
    assert.equal(gate.cycle,undefined);
    approach(actor,gate,50);
    drift.activate('host','A','call');
    drift.activate('host','A','call');
    assert.equal(sortie.cargo.length,1);
    assert.equal(gate.cycle.until,world.tick+1800);
    assert.equal(actor.dark,false);
    drift.activate('host','A','burn');
    assert.equal(sortie.cargo.length,0);
    assert.equal(gate.cycle.until,world.tick+900);
    drift.step([actor]);
    approach(actor,gate,-5);
    drift.step([actor]);
    assert.equal(sortie.outcome,null);
    world.tick+=900;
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
    assert.equal(world.actors().length,8);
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
    drift.activate(third.id,'B','call');
    world.tick+=1800;
    drift.step([host.actor,third.actor]);
    approach(host.actor,gate,-1);
    drift.step([host.actor]);
    assert.equal(host.sortie.outcome,'extracted');
    assert.equal(match.phase,'playing');
    match.tick(901);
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
    assert.ok(drift.exits.lastCall);
    assert.equal(match.sector.gates.filter(g=>!g.closed).length,1);
    assert.ok(!match.sector.gates.some(g=>g.cycle?.open));
    world.recordDeath('host','bot:wisp');
    assert.equal(match.phase,'ended');
});

test('a wounded scavenger collects its own cargo, burns a core at the gate and leaves the room running',()=>{
    const world=raid(1,175);
    const rival=world.match.players.get('bot:latch');
    const door=world.match.sector.gates.find(g=>!g.closesAt);
    approach(rival.actor,door,370);
    rival.actor.velocity.fill(0);
    rival.actor.hull=rival.actor.maxHull*.4;
    for(const item of ['circuits','core'])world.drift.drop(item,rival.actor.position);
    let called,spent,opened;
    for(let i=0;i<60*75 && !rival.sortie.outcome;i++) {
        world.step();
        world.match.tick(1/60);
        if(door.cycle)called??=world.tick;
        if(door.cycle?.burnt)spent??=world.tick;
        if(door.cycle?.open)opened??=world.tick;
    }
    assert.ok(spent>called);
    assert.equal(opened-called,15*60);
    assert.equal(rival.sortie.outcome,'extracted');
    assert.deepEqual(rival.sortie.cargo,['circuits']);
    assert.equal(world.match.phase,'playing');
});

test('hold auto-upgrades, short handoff preserves cargo and a wreck spills it once',()=>{
    const world=raid(2,718);
    const {match,drift}=world;
    const [,guest]=match.connectedHumans();
    const cargo=guest.sortie.cargo;
    cargo.push('cells','core','circuits','cipher');
    const box=drift.drop('blackbox',guest.actor.position);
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

test('Drift cockpit keeps the raid clock, the correct physical action and a live exit window',()=>{
    const gate={id:'A',position:[0,0,-400],axis:[0,0,1],closesAt:240,cycle:{open:true,until:1500}};
    const flight=Object.assign(Object.create(DriftFlight.prototype),{
        me:{position:[0,0,0],dark:true},chart:{center:[0,0,0],limit:4800},
        session:{ui:{root:{dataset:{}}}},sector:{gates:[gate]},dest:'A',nextPoint:gate.position,
        finalLeg:true,nextName:'A',remaining:247.4,tick:0,cargo:['core'],
    });
    const hud=(model={})=>{flight.hud(model,'4:08');return model};
    const exit=hud({ownMonitorStatus:'notice'});
    assert.equal(exit.disabledCall,t('EXIT {gate} {s}s',{gate:'A',s:8}));
    assert.equal(exit.target.readout,t('Fly through the ring').toUpperCase());
    assert.match(exit.ownMonitorSummary,/4:08.*notice/);
    assert.equal(flight.session.ui.root.dataset.driftPlate,'exit');
    Object.assign(flight,{target:gate,gate,near:true,action:'burn',remaining:300});
    gate.cycle.open=false;
    const burn=hud();
    assert.equal(burn.wingCall,t('HOLD · CORE'));
    assert.equal(burn.target.contents.material,t('GATE {gate} {s}s',{gate:'A',s:25}));
    flight.sector.sentryUntil=60;
    const hostile={kind:'ship',name:'Pilot'};
    const tracking=hud({target:hostile});
    assert.equal(tracking.target,hostile);
    assert.ok(tracking.ownMonitorSummary.includes(t('SENTRY · BREAK AWAY')));
    assert.ok(tracking.ownMonitorSummary.includes('4:08'));
    Object.assign(flight,{target:{id:'sentry',kind:'sentry',position:[0,0,-125]},gate:undefined,near:false,action:'power'});
    const underFire=hud();
    assert.equal(underFire.target.readout,t('Fire or evade').toUpperCase());
    assert.ok(underFire.ownMonitorSummary.includes(t('SENTRY LOCK')));
    flight.near=true;
    const disarm=hud();
    assert.equal(disarm.wingCall,t('DISARM'));
    assert.equal(disarm.target.readout,t('Disarm or fire').toUpperCase());
    assert.ok(disarm.ownMonitorSummary.includes(t('SENTRY LOCK')));
    flight.near=false;
    flight.tick=61;
    assert.equal(hud().target.readout,t('Shoot or approach dark').toUpperCase());
    Object.assign(flight,{target:{id:'pod',item:'cells',position:[0,0,-75]},near:true,action:'take'});
    const loot=hud();
    assert.equal(loot.wingCall,undefined);
    assert.equal(loot.disabledCall,t('CARGO')+' 1/4');
    assert.equal(loot.target.readout,t('Fly within 50 km').toUpperCase());
    assert.equal(loot.target.contents.material,'120 cr');
    flight.me.targetId='rival';
    flight.near=false;
    assert.equal(flight.display({}),0,'a distant pickup and course stay off the gunsight during a lock');
});

test('Drift cockpit withholds power and core burn behind cover until the host sight test clears', async () => {
    const sector = {gates:[{id:'A', position:[8,0,0],axis:[1,0,0],closesAt:0}], loot:[],objects:[]};
    let blocked = true, probes = 0;
    const flight = Object.create(DriftFlight.prototype);
    const {FlightInteraction}=await import('../../src/game/flightInteraction.js');
    flight.control=new FlightInteraction();
    flight.session={setOwnMonitorStatus(){},renderer:{camera:{getWorldDirection:v=>v}},lineBlocked(from,to) {
        assert.equal(from.x,8);
        assert.equal(to.x,0);
        probes++;
        return blocked;
    }};
    flight.position=new Vector3();
    flight.remaining=80;
    flight.chart={center:[0,0,0],limit:4800};
    flight.sector = sector;
    flight.cargo = ['core'];
    const requests = [];
    const controller = {state:{sector},flightMenu(){},gate:(...args)=>requests.push(args)};
    const press = x => {
        flight.me={position:[x,0,0]};
        flight.position.set(x,0,0);
        flight.tick=0;
        flight.nearby('host');
        flight.hud({},'0:01');
        const before=requests.length;
        flight.interact(controller,{autopilot:true,autopilotHeld:true},0);
        if(flight.action==='burn')assert.equal(requests.length,before);
        flight.interact(controller,{autopilotHeld:true},700);
        flight.interact(controller,{},701);
    };
    press(5000);
    assert.equal(probes,0);
    for (const active of [null, {id:'A',until:120}]) {
        sector.gates[0].cycle = active;
        blocked = true;
        press(0);
        assert.equal(flight.blocked,true);
        const hud = {};
        flight.hud(hud,'0:01');
        assert.ok(hud.ownMonitorSummary);
        blocked = false;
        press(0);
    }
    assert.deepEqual(requests,[['A','call'],['A','burn']]);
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
