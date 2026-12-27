import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldWorld } from '../helpers/field-world.mjs';
import { startWithConfirmedLoadouts } from '../helpers/multiplayer.mjs';
import { createMultiplayerMatch } from '../../src/game/multiplayer/matchRules.js';
import { MatchWorld, DEPLOYMENT_TICKS, MATCH_STEP } from '../../src/game/multiplayer/matchWorld.js';
import { receiverView } from '../../src/game/multiplayer/matchSensors.js';
import { MatchHost } from '../../src/game/multiplayer/matchHost.js';
import { Multiplayer, PROTOCOL } from '../../src/game/multiplayer/multiplayer.js';

function setup(humans=8) {
    const session=fieldWorld(718,{arena:true});
    session.renderer.updateWorld=()=>{};
    session.stageArenaSite('verge-lanes');
    const match=createMultiplayerMatch({hostId:'host',seed:718,settings:{mode:'teams',teamSize:4,siteId:'verge-lanes'}});
    for(let i=1;i<humans;i++) assert.ok(match.addPlayer('p'+i,'Pilot '+i).ok);
    if(humans<8)match.fillBotSeats('host');
    assert.ok(startWithConfirmedLoadouts(match).ok);
    const world=new MatchWorld(match,session,()=>{},()=>{});
    const actors=world.actors();
    for(const a of actors) assert.ok(world.spawn(a));
    world.tick=DEPLOYMENT_TICKS+1;
    const red=actors.filter(a=>a.team===actors[0].team);
    const blue=actors.filter(a=>a.team!==actors[0].team);
    for(const [i,a] of [...red,...blue].entries()) {
        a.position=[world.center.x+100*(i%4),world.center.y,world.center.z-(i<4?0:300)];
        a.rotation=[0,0,0,1];
        for(const b of actors)if(b!==a)a.receiver.tracks.add(b.id);
    }
    return {world,red,blue,match};
}
const view=(world,a)=>receiverView(world,world.snapshot(),a.id);
const answer=c=>({from:c.caller.id,at:c.at});

test('two simultaneous offers choose available pilots by approach and stay inside their team',()=>{
    const {world,red:[a,b,c,d],blue:[rival]}=setup();
    // Two pairs. The first caller is close to the last pilot on the roster.
    d.position[0]=a.position[0]+15;
    world.radio(a.id);
    world.radio(b.id);
    const first=world.squadron.calls.get(a.id),second=world.squadron.calls.get(b.id);
    assert.equal(first.helper.id,d.id);
    assert.equal(second.helper.id,c.id);
    world.radio(rival.id,answer(first));
    world.radio(c.id,answer(first));
    assert.equal(first.accepted,undefined);
    world.radio(c.id,answer(second));
    world.radio(d.id,answer(first));
    assert.deepEqual(world.events.filter(e=>e.call==='cover').map(e=>[e.ownerId,e.targetId]),[[c.id,b.id],[d.id,a.id]]);
    assert.equal(view(world,rival).calls,undefined);
    assert.equal(view(world,a).calls.filter(c=>c.accepted).length,2);
    world.radio(c.id,{...answer(second),cancel:true});
    assert.equal(first.helper,d);
    assert.equal(second.helper,undefined);
    world.tick+=481;
    world.squadron.step();
    assert.equal(world.squadron.calls.size,0);
    world.radio(d.id,answer(first));
    assert.equal(world.squadron.calls.size,0);
});

test('missed offers move on, a handoff frees the assignment, and a respawn cannot inherit it',()=>{
    const {world,match,red:[a,b,c,d]}=setup();
    d.deployUntilTick=world.tick+600;
    world.radio(a.id);
    const call=world.squadron.calls.get(a.id);
    assert.equal(call.helper,b);
    world.tick+=156;
    world.tick+=6-world.tick%6;
    world.squadron.step();
    assert.equal(call.helper,c);
    world.radio(b.id,answer(call));
    assert.ok(!call.accepted);
    world.handoff(c.id,true);
    world.squadron.step();
    assert.equal(call.helper,undefined);
    match.players.get(a.id).actor={...a,life:a.life+1};
    world.squadron.step();
    assert.equal(world.squadron.calls.size,0);
});

test('a bot covers the caller against an actual pursuer, loses a dark contact and respects the carrier',()=>{
    const {world,red:[a,b,c,d],blue:[rival,attacker]}=setup(2);
    world.box={state:{carrier:b.id},drop(){}};
    world.radio(a.id);
    const call=world.squadron.calls.get(a.id);
    assert.equal(call.helper,c);
    world.tick+=40;
    world.squadron.step();
    assert.equal(c.coverId,a.id);
    assert.equal(world.events.at(-1).targetId,a.id);
    const bot=world.bots.get(c.id),env=world.botEnvironment;
    env.ships=[a,b,c,d,rival,attacker];
    bot.position.fromArray(c.position);
    attacker.targetId=a.id;
    rival.position[0]=c.position[0];
    bot.acquireTarget(env,world.tick*MATCH_STEP);
    assert.equal(bot.target,attacker);
    attacker.dark=true;
    c.receiver.tracks.delete(attacker.id);
    bot.acquireTarget(env,world.tick*MATCH_STEP);
    assert.equal(bot.target,rival);
    world.recordDeath(a.id,attacker.id,a.life,attacker.life,'beam');
    world.squadron.step();
    assert.equal(c.coverId,null);
});

test('a mark cannot reveal a lost contact or send a wingman after a friendly',()=>{
    const {world,red:[a,b,c],blue:[rival]}=setup();
    a.targetId=rival.id;
    b.receiver.tracks.delete(rival.id);
    world.radio(a.id);
    assert.equal(view(world,b).calls,undefined);
    assert.equal(view(world,c).calls[0].target,rival.id);
    a.receiver.tracks.delete(rival.id);
    world.squadron.step();
    assert.equal(world.squadron.calls.size,0);
    world.tick+=181;
    a.targetId=b.id;
    world.radio(a.id);
    assert.equal(world.events.at(-1).call,'help');
});

test('sleeping guests get no motion, resume with ordered live bolts and ignore old steering',()=>{
    const {world,match,blue:[a]}=setup();
    const packets=[];
    const controller=Object.assign(Object.create(Multiplayer.prototype),{host:true,live:true,state:match.snapshot(),
        flight:{presentEvents(){}},applyWorld(){},link:{send(id,msg,options){if(id===a.id)packets.push({msg,options});return true;}}});
    const host=new MatchHost(m=>{if(m.type==='world')controller.hostMessage(m);});
    Object.assign(host,{match,world,live:true});
    const handoff=(away,wake)=>host.receive({type:'handoff',round:match.round,id:a.id,away,wake,lastSequence:12});
    world.combat.projectiles.push({id:'p-71',position:[1,2,3],velocity:[4,0,0],kind:'bolt',life:2,ownerId:'host'});
    host.publishWorld(false);
    assert.equal(packets[0].msg.type,'bolts');
    packets.length=0;
    handoff(true);
    host.publishWorld(false);
    assert.equal(packets.length,0);
    handoff(false,2);
    host.publishWorld(false);
    assert.deepEqual(packets.map(p=>[p.msg.type,p.msg.wake,p.options.latest]),[['bolts',2,false],['world',2,false]]);
    world.receiveInput(a.id,{life:a.life,sequence:11,fire:true});
    assert.equal(world.inputs.get(a.id).held.fire,false);
    world.receiveInput(a.id,{life:a.life,sequence:13,fire:true});
    assert.equal(world.inputs.get(a.id).held.fire,true);
    controller.receive(a.id,{type:'reception',level:2,round:match.round,v:PROTOCOL});
    assert.equal(controller.pilotWriters.get(a.id).pressure,2);
    for(const [id,w] of controller.pilotWriters)if(id!==a.id)assert.equal(w.pressure,0);
});

test('the host routes marked calls to tracking teammates only, without dropping other events',()=>{
    const {world,match,red:[a,b,c],blue:[rival]}=setup();
    const packets=[];
    const host=new MatchHost(m=>packets.push(m));
    Object.assign(host,{match,world,live:true});
    a.targetId=rival.id;
    b.receiver.tracks.delete(rival.id);
    world.radio(a.id);
    host.events([...world.events,{type:'shot'}]);
    const types=pilot=>packets.find(p=>p.id===pilot.id).events.map(e=>e.type);
    assert.deepEqual(types(a),['radio','shot']);
    assert.deepEqual(types(c),['radio','shot']);
    assert.deepEqual(types(b),['shot']);
    assert.deepEqual(types(rival),['shot']);
});
