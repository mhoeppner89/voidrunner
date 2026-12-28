import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SquadRun,squadExtra,readSquadCheckpoint,readSquadCheckpoints,saveSquadCheckpoint} from '../../src/game/multiplayer/squadRun.js';
import {SquadHost} from '../../src/game/multiplayer/squadHost.js';
import {runScore,isPendingWingmanDecision,isPendingHullDecision} from '../../src/game/arenaRun.js';
import {SQUAD_RUN_KEY} from '../../src/game/storageKeys.js';
import {SHIPS} from '../../src/game/data.js';

function squad(count=2){
    const room=new SquadRun({seed:718,name:'Lead'});
    for(let i=1;i<count;i++)assert.ok(room.join('p'+i,'Pilot #'+i,i));
    return room;
}
const command=(room,id,action,value)=>room.command(id,'squad-run',{action,value});
function readyUp(room,p){
    const s=p.save,r=s.arenaRun;
    if(isPendingWingmanDecision(s))assert.ok(command(room,p.id,'wingman',r.wingmanOffers[0].id));
    if(isPendingHullDecision(s))assert.ok(command(room,p.id,'hull',r.hullOffers[0]));
    let picks=0;
    while(!r.rewardChosen&&picks<12){
        if(!r.offers.length){assert.ok(command(room,p.id,'skip'));break;}
        assert.ok(command(room,p.id,'reward',r.offers[0]));
        assert.ok(command(room,p.id,'accept'));
        picks++;
    }
    assert.ok(room.command(p.id,'squad-ready'));
    return picks;
}
function finish(room,forfeited=false){
    const roster=room.launch();
    assert.ok(roster);
    assert.ok(JSON.stringify(room.checkpoint()).length<252000);
    room.finish({wave:room.wave,cleared:true,elapsed:40,forfeited,
        pilots:roster.map(p=>({id:p.id,stats:{kills:3},resources:{hull:1}}))});
}

for(const count of [2,3,4])test(count+' pilots can independently prepare, recover and complete all 25 levels',()=>{
    const r=squad(count);
    for(let wave=0;wave<25;wave++){
        assert.equal(r.wave,wave);
        assert.equal(r.phase,'lobby');
        assert.equal(r.canStart,false);
        for(const p of r.pilots) {
            assert.equal(p.save.arenaRun.wave,wave);
            assert.equal(p.save.arenaRun.levels,wave);
            const n=readyUp(r,p);
            const expected=wave===0||wave===8||(wave===24&&count>=3)?2:1;
            assert.equal(n,expected,'draw count before wave '+(wave+1));
            assert.equal(SHIPS[p.save.player.shipId].tier,wave>=16?3:wave>=4?2:1);
        }
        assert.equal(r.lead.arenaRun.wingmen.length,wave===24&&count===2?1:0);
        assert.equal(r.canStart,true);
        finish(r);
    }
    assert.equal(r.phase,'ended');assert.equal(r.state(25).won,true);
    assert.equal(r.lead.arenaRun.elapsed,1000);
    assert.equal(r.state(25).players[1].score,25000);
});
test('ready deadline requires real crew, preserves equipment and cannot launch an unarmed pilot',()=>{
    const room=squad(1);
    readyUp(room,room.pilots[0]);
    assert.equal(room.canStart,false);assert.equal(room.deadline,undefined);
    assert.equal(room.launch(),undefined);
    room.join('late','Late');
    room.updateDeadline(10);
    assert.equal(room.timeout(60009),false);
    assert.ok(room.timeout(60010));
    assert.ok(room.launch()[1].save.player.weaponId);
    assert.equal(room.join('late2','Later'),false);
});
test('checkpoints belong to the receiving pilot, retain both fits and support changing host',()=>{
    const room=squad(2);
    for(const pilot of room.pilots)readyUp(room,pilot);
    finish(room,true);
    for(const pilot of room.pilots)assert.equal(pilot.save.arenaRun.rewardChosen,true);
    const data=new Map([['career',1],['solo',2]]);
    const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
    assert.ok(saveSquadCheckpoint(room.checkpoint(),'p1',storage));
    const cp=readSquadCheckpoint(storage);
    const restored=new SquadRun({checkpoint:cp});
    assert.equal(restored.lead.player.shipId,room.pilots[1].save.player.shipId);
    assert.equal(restored.pilots[1].away,true);
    assert.ok(restored.join('new-peer','Lead',0,{seed:718,index:0}));
    assert.equal(restored.pilot('new-peer').index,0);
    assert.equal(restored.pilot('new-peer').save.player.shipId,room.lead.player.shipId);
    assert.equal(restored.pilots.length,2);
    assert.ok(saveSquadCheckpoint(null,'host',storage));
    assert.deepEqual([...data.keys()],['career','solo']);
    data.set(SQUAD_RUN_KEY,'{');
    assert.equal(readSquadCheckpoint(storage),undefined);
});
test('a late pilot gets current-tier stock and catch-up picks, with no free transfer of another build',()=>{
    const room=squad(2);
    for(let i=0;i<17;i++){for(const pilot of room.pilots)readyUp(room,pilot);finish(room);}
    room.disconnect('p1');
    assert.ok(room.join('guest','Fresh',3));
    const guest=room.pilot('guest');
    assert.equal(guest.index,2);
    assert.equal(SHIPS[guest.save.player.shipId].tier,3);
    assert.equal(guest.save.arenaRun.extraPicks,5);
    assert.equal(guest.save.arenaRun.elapsed,room.lead.arenaRun.elapsed);
    assert.equal(readyUp(room,guest),6);
});
test('a late pilot uses a free slot while a returning pilot keeps the saved ship and record',()=>{
    const room=squad();
    for(const pilot of room.pilots)readyUp(room,pilot);
    finish(room);
    const original=room.pilot('p1');
    const host=new SquadHost(message=>events.push(message)),events=[];
    host.run=room;
    host.send({type:'disconnect',id:'p1'});
    host.send({type:'join',id:'new',name:'Kite'});
    assert.equal(room.pilots.length,3);
    assert.ok(room.pilot('p1').away);
    assert.equal(room.pilot('new').save.arenaRun.kills,0);
    const checkpoint=events.at(-1);
    assert.equal(checkpoint.type,'squad-checkpoint');
    assert.equal(checkpoint.checkpoint.roster.length,3);
    assert.ok(checkpoint.checkpoint.roster.some(p=>p.id==='new'));
    // A disconnected guest from wave 1 does not have a saved claim yet.
    host.send({type:'join',id:'new-link',returningId:'p1',name:'Pilot #1'});
    assert.equal(room.pilot('new-link'),original);
    assert.equal(original.away,false);
    assert.equal(original.save.arenaRun.kills,3);
    assert.equal(room.pilots.length,3);
    host.close();
});
test('a full lobby can still admit a replacement without handing over the absent pilot’s build',()=>{
    const room=squad(4);
    for(const pilot of room.pilots)readyUp(room,pilot);
    finish(room);
    room.disconnect('p2');
    assert.equal(room.join('new','Replacement'),true);
    assert.equal(room.pilots.length,4);
    assert.equal(room.pilot('p2'),undefined);
    assert.equal(room.pilot('new').save.arenaRun.kills,0);
});
test('bad seat commands cannot change a different fit or invent rewards',()=>{
    const room=squad(4);
    assert.equal(room.join('p4','extra'),false);
    assert.equal(command(room,'p1','hull','blade'),false);
    assert.equal(command(room,'p1','reward','fake-item'),false);
    assert.equal(command(room,'p1','wingman','wingman-8-0'),false);
    assert.equal(room.command('p2','squad-ready'),false);
    assert.equal(squadExtra(24,2),0);
    assert.equal(squadExtra(9,3),1);
    assert.equal(runScore({cleared:2,elapsed:0,dealtWorth:1,missiles:1,knockouts:1}),1230);
});

test('a different crew cannot wipe an existing checkpoint and only the selected run is shared',()=>{
    const room=squad(2);
    for(const pilot of room.pilots)readyUp(room,pilot);
    finish(room,true);
    const data=new Map();
    const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
    const save=seed=>saveSquadCheckpoint({...room.checkpoint(),seed},'p1',storage);
    const drop=seed=>saveSquadCheckpoint(null,'p1',storage,seed);
    const seeds=()=>readSquadCheckpoints(storage).map(s=>s.seed);
    assert.ok(save(41));assert.ok(drop(42));assert.deepEqual(seeds(),[41]);
    save(42);save(43);save(42);
    assert.deepEqual(seeds(),[42,43,41]);
    const old=readSquadCheckpoint(storage,41);
    assert.equal(old.seed,41);assert.equal(old.mine,1);
    assert.ok(!('earlier' in old));
    assert.ok(!('earlier' in new SquadRun({checkpoint:old}).checkpoint()));
    drop(42);assert.deepEqual(seeds(),[43,41]);
    save(44);save(45);
    assert.deepEqual(seeds(),[45,44,43]);
    drop(44);assert.deepEqual(seeds(),[45,43]);
    drop(43);drop(45);assert.ok(!data.has(SQUAD_RUN_KEY));
});
