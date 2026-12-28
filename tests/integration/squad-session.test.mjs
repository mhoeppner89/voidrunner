import {test} from 'node:test';
import assert from 'node:assert/strict';
import {squad} from '../helpers/squad.mjs';
import {SHIPS} from '../../src/game/data.js';
import {squadOpponents} from '../../src/game/multiplayer/squadForces.js';
import {RUN_WAVES} from '../../src/game/arenaRun.js';
import {battleState,isRunCapital} from '../../src/game/arenaBattle.js';
import {capitalHull} from '../../src/game/capitalHulls.js';
import {scaleSquadBattle} from '../../src/game/multiplayer/squadSession.js';
import {SquadRun,squadExtra} from '../../src/game/multiplayer/squadRun.js';
import {SquadSimulation,squadSnapshot} from '../../src/game/multiplayer/squadSimulation.js';
import {SquadReader} from '../../src/game/multiplayer/squadWire.js';

test('authored encounters stay immutable, and only seats beyond the solo schedule add fighters',()=>{
    for(const hard of [false,true])for(const [index,wave] of RUN_WAVES.entries()){
        const original=battleState(wave,index,hard);
        for(const count of [1,2,3,4]){
            const battle=battleState(wave,index,hard);
            scaleSquadBattle(battle,index,count);
            const n=squadExtra(index,count);
            if(!n)assert.deepEqual(battle,original);
            assert.equal(battle.limit,original.limit+n);
            for(const [i,group] of battle.groups.entries()){
                const base=original.groups[i].enemies;
                assert.deepEqual(group.enemies.slice(0,base.length),base);
                assert.equal(group.enemies.length,base.length+n);
                for(const spec of group.enemies.slice(base.length)){
                    assert.ok(!isRunCapital(spec)&&!spec.primary&&!spec.attackObjective&&spec.tier!=='ace');
                    assert.ok(['fighter','interceptor'].includes(SHIPS[spec.hullId].role));
                    assert.ok(squadOpponents(wave,index,count).some(s=>s.hullId===spec.hullId));
                }
            }
        }
        assert.deepEqual(battleState(wave,index,hard),original);
    }
});

test('a guest shares the exact live component, leaving the host lock alone and respecting the radio gap',()=>{
    const {s,ship,step,at,opponent}=squad();
    const target=opponent(at(0,0,-590),{spec:{hullId:'barge',capital:true}});
    s.clearTarget();
    step({targetId:target.id});
    assert.equal(ship.targetPart,0,'fire control is the first target');
    step({call:'mark',part:5});
    const calls=()=>s.squad.events.filter(e=>e.type==='call');
    assert.equal(calls()[0].target,target.id);
    assert.equal(calls()[0].part,0);
    assert.equal(s.capitalSubtarget,undefined);
    assert.equal(s.save.player.currentTargetId,undefined);
    step({call:'form'});
    assert.equal(calls().length,1,'a second call cannot interrupt');
    target.capitalMountHull[0]=0;
    s.tick+=540;
    s.inputPacket('p1',{sequence:42,call:'mark'});
    assert.equal(calls().length,2);
    assert.equal(calls()[1].part,undefined,'the destroyed dish cannot be marked');
    s.selectTarget('ship',target.id);
    s.cycleCapitalSubtarget(); // Inspecting a dead part remains legal.
    assert.equal(s.capitalSubtarget.index,0);
    s.cycleCapitalSubtarget();
    assert.ok(target.capitalMountHull[s.capitalSubtarget.index]>0);
    s.inputPacket('host',{sequence:3,call:'mark'});
    assert.ok(s.capitalSubtarget);
    assert.equal(calls()[2].part,s.capitalSubtarget.index);
});

test('host and guest take lethal damage as a knockout and AI redirects to the last pilot',()=>{
    for(const id of ['host','p1']){
        const {s,ship,opponent,at}=squad();
        const foe=opponent(at(0,0,-410),{targetId:s.shipId(id)});
        const seat=s.squad.byId.get(id);
        const hit=()=>id==='host'?s.damagePlayer(100000,'hull impact'):s.damageShip(ship,100000,foe.id);
        hit();hit();
        assert.equal(seat.ship.hull,1);
        assert.equal(seat.ship.poweredDown,true);
        assert.equal(seat.save.arenaRun.knockouts,1);
        assert.equal(foe.targetId,s.shipId(id==='host'?'p1':'host'));
        assert.equal(s.deathTimer,0);
        const target=squadSnapshot(s).actors.find(a=>a.id===id);
        assert.ok(target.dark&&target.knockedOut&&target.recoverable);
        s.knockOut(id==='host'?'p1':'host');s.updateRescues();
        assert.equal(s.result.cleared,false);
        assert.deepEqual(s.result.pilots.map(p=>p.stats.knockouts),[1,1]);
    }
});
test('a rescue needs four uninterrupted seconds, hull damage resets the link and only one rescue is allowed',()=>{
    const {s,guest,at,place}=squad();
    const [host]=s.squad.seats;
    place(host.ship,at(148,0,0));
    const tick=n=>{while(n--){s.tick++;s.updateRescues();}};
    s.knockOut(guest.id);
    host.ship.velocity[0]=80;tick(300);
    assert.equal(guest.rescue,0);
    host.ship.velocity.fill(0);tick(239);
    assert.equal(guest.rescue,239);
    host.ship.shield=0;
    s.damagePlayer(5,'hull impact');
    s.updateRescues();
    assert.equal(guest.rescue,0);
    tick(239);assert.ok(guest.ship.poweredDown);
    tick(1);
    assert.equal(guest.ship.hull,Math.ceil(guest.stats.hull*.3));assert.equal(guest.ship.shield,0);
    assert.equal(host.save.arenaRun.revives,1);
    assert.equal(guest.ship.poweredDown,false);
    s.knockOut(guest.id);tick(241);
    assert.ok(guest.ship.poweredDown&&!guest.recoverable);
    assert.equal(guest.save.arenaRun.knockouts,2);
});
test('a close escort pass keeps the original rescue link and only a broken link changes pilots',()=>{
    const {s,guest,at,place}=squad({guests:[{},{}]});
    const [host,,wing]=s.squad.seats;
    const tick=n=>{while(n--){s.tick++;s.updateRescues();}};
    place(host.ship,at(148,0,0));
    s.knockOut(guest.id);
    tick(135);assert.equal(guest.rescuer,host);
    place(wing.ship,at(40,0,0));
    tick(104);
    assert.equal(guest.rescuer,host);
    assert.equal(guest.rescue,239);
    host.ship.velocity[0]=80;
    tick(1);
    assert.equal(guest.rescuer,wing);
    assert.equal(guest.rescue,1);
    host.ship.velocity[0]=0;
    place(host.ship,at(24,0,0));
    tick(239);
    assert.equal(wing.save.arenaRun.revives,1);
    assert.equal(host.save.arenaRun.revives,0);
    assert.equal(guest.ship.poweredDown,false);
});
test('Hard forbids revival and disconnected wing AI cannot prevent a wipe',()=>{
    const {s,guest,at,place}=squad();
    s.save.arenaRun.hard=true;
    place(s.save.player,at(100,0,0));
    s.knockOut('host');
    for(let i=0;i<241;i++){s.tick++;s.updateRescues();}
    assert.ok(s.save.player.poweredDown&&!s.result);
    s.presence(guest.id,true,false); // explicit departure, no reconnect pending
    s.updateRescues();
    assert.equal(s.result.cleared,false);
});
test('a live wingmate can reconnect after a knockout, but cannot delay a wipe indefinitely',()=>{
    for(const hard of [false,true])for(const knockedFirst of [true,false]){
        const {s,guest}=squad();
        s.save.arenaRun.hard=hard;
        if(knockedFirst)s.knockOut('host');
        s.presence(guest.id,true);
        if(!knockedFirst)s.knockOut('host');
        s.updateRescues();
        assert.equal(s.squad.waiting,60);
        s.tick+=3599;s.updateRescues();
        assert.equal(s.squad.waiting,1);
        assert.ok(!s.result);
        s.presence(guest.id,false);s.updateRescues();
        assert.equal(s.squad.waiting,0);
        assert.ok(!s.result);
        s.presence(guest.id,true);
        s.tick+=100;s.presence(guest.id,true); // repeated notification cannot extend the window
        s.tick+=3500;s.updateRescues();
        assert.equal(s.result.cleared,false);
    }
});
test('a real wipe still ends the wave if the disconnected pilot also goes down',()=>{
    const {s,guest}=squad();
    s.presence(guest.id,true);
    s.knockOut('host');s.knockOut(guest.id);s.updateRescues();
    assert.equal(s.result.cleared,false);
});
test('capital armour increases current and maximum mount health only on this hull',()=>{
    const {s,opponent,at}=squad({guests:[{},{},{}]});
    const spec={capital:true,hullId:'barge'};
    const ship=opponent(at(0,0,-800),{spec});
    const base=capitalHull({variant:'barge'});
    assert.equal(ship.squadArmour,2.5);
    for(const m of capitalHull(ship).mounts){
        assert.equal(m.hull,base.mounts[m.index].hull*2.5);
        assert.equal(ship.capitalMountHull[m.index],m.hull);
    }
    assert.equal(capitalHull({variant:'barge'}),base);
});
test('real wave boundary survives fresh and resumed binary streams without touch or graphics globals',async()=>{
    const run=new SquadRun({seed:718,name:'Oak'});
    run.join('p1','Shale',2);
    for(const p of run.pilots)run.defaultLoadout(p);
    let frame;
    const sim=new SquadSimulation(data=>{if(data.type==='failure')assert.fail(data.detail);if(data.type==='squad-world')frame=structuredClone(data);});
    await sim.receive({type:'open',seed:run.seed,roster:run.launch()});
    const s=sim.session;
    const read=()=>{
        sim.snapshot();
        const sample=frame.views[0],rx=new SquadReader();
        assert.ok(rx.receive(sample.reliable));
        const result=rx.decode(sample.motion);
        assert.equal(result.viewerId,'p1');
        assert.equal(result.actors.length,frame.snapshot.actors.length);
        return result;
    };
    assert.equal(read().actors.length,2);
    for(let i=0;i<200;i++)s.step();
    assert.equal(s.runBattle.group,1);
    sim.process({type:'presence',id:'p1',away:true});
    s.step();sim.snapshot();assert.equal(frame.views.length,0);
    sim.process({type:'presence',id:'p1',away:false,wake:3});
    assert.ok(read().actors.some(a=>a.arenaRunEnemy));
    assert.equal(frame.views[0].wake,3);
    const enemies=s.ships.filter(a=>a.arenaRunEnemy);
    s.runBattle.group=s.runBattle.groups.length;
    for(const e of enemies)s.damageShip(e,100000,s.shipId('p1'));
    for(let i=0;i<180&&!s.result;i++)s.step();
    assert.equal(s.result?.cleared,true);
    run.finish(s.result);
    assert.equal(run.wave,1);
    assert.ok(run.pilot('p1').save.arenaRun.dealt>0);
    assert.equal(run.pilot('p1').save.arenaRun.kills,enemies.length);
    assert.ok(run.lead.arenaRun.elapsed>2);
    sim.close();
});
