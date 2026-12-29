import assert from 'node:assert/strict';
import test from 'node:test';
import { approach, raid } from '../helpers/drift-world.mjs';
import { MatchHost } from '../../src/game/multiplayer/matchHost.js';
import { receiverView } from '../../src/game/multiplayer/matchSensors.js';

function setup(live=true) {
    const world=raid(2,718,true,{practice:false,driftSeed:121});
    const {match,drift}=world;
    const packets=[];
    const authority=new MatchHost(p=>packets.push(structuredClone(p)));
    Object.assign(authority,{world,match,live,ready:new Set(['host'])});
    const [host,guest]=match.connectedHumans();
    return {world,match,drift,host,guest,packets,authority};
}

test('a guest crossing the last ring while away receives a private receipt, including after reconnect',()=>{
    const {world,match,drift,host,guest,packets,authority}=setup();
    const id=guest.id, round=match.round;
    host.sortie.cargo.push('cipher');
    guest.sortie.cargo.push('blackbox');
    const g=match.sector.gates.find(g=>!g.closesAt);
    g.cycle={open:true,until:world.tick+600};
    authority.receive({type:'handoff',id,away:true,round});
    for(const pilot of [host,guest]){
        approach(pilot.actor,g,31);drift.exits.fly(pilot.actor,pilot);
        approach(pilot.actor,g,-5);drift.exits.fly(pilot.actor,pilot);
        assert.equal(pilot.sortie.outcome,'extracted');
    }
    assert.equal(match.phase,'ended');
    const check=packet=>{
        assert.ok(Object.hasOwn(packet.shops,id),'private packet must reach the transport');
        const result=packet.guestStates[id];
        assert.equal(result.phase,'ended');
        assert.deepEqual(result.players.find(p=>p.id===id).sortie.cargo,['blackbox']);
        assert.deepEqual(result.players.find(p=>p.id===host.id).sortie,{outcome:'extracted'});
        assert.deepEqual(packet.state.players.find(p=>p.id===id).sortie,{outcome:'extracted'});
    };
    authority.publishState();
    check(packets.pop());
    authority.receive({type:'handoff',id,away:false,round});
    check(packets.pop());
    assert.equal(guest.away,false);
    assert.equal(authority.live,false);
});

test('a pre-launch disconnect never leaves a wreck or gear on the field',()=>{
    const {match,guest,authority}=setup(false);
    const before=structuredClone(match.sector.loot);
    authority.receive({type:'disconnect',id:guest.id});
    assert.equal(guest.connected,false);
    assert.equal(guest.sortie.outcome,null);
    assert.deepEqual(match.sector.loot,before);
    assert.equal(authority.live,true,'the remaining pilot can launch');
});

test('selecting an unseen pilot for an unguided shot cannot reveal the shooter to them',()=>{
    const {world,drift,host,guest}=setup();
    const id=guest.id;
    const position=guest.actor.position.slice();
    position[0]+=1650;
    guest.actor.receiver.tracks.clear();
    const shot={type:'shot',ownerId:host.id,targetId:id,position,kind:'projectile'};
    const missile={...shot,kind:'missile'};
    assert.equal(drift.heard(shot,id),false);
    assert.equal(drift.heard(shot,host.id),true);
    assert.equal(drift.heard({...shot,type:'hit'},id),true);
    assert.equal(drift.heard(missile,id),true);
    const near={...shot,position:[...guest.actor.position]};
    const frame={...world.snapshot(),projectiles:[shot,missile,near]};
    assert.deepEqual(receiverView(world,frame,id).projectiles,[missile,near]);
    guest.actor.receiver.tracks.add(host.id);
    assert.deepEqual(receiverView(world,frame,id).projectiles,[shot,missile,near]);
});

test('a short radar pulse does not shorten a running Silent Sweep',()=>{
    const {world,drift,guest}=setup();
    const survey=drift.surveys.get(guest.id);
    guest.sortie.tool='array';
    drift.useTool(guest,'array');
    const until=world.tick+1200;
    world.tick+=60;
    survey.scan(guest.actor,true);
    assert.equal(survey.echoUntil,until);
    assert.equal(survey.view().arrayUntil,until);
    world.tick=until-30;
    survey.scan(guest.actor,true);
    assert.equal(survey.echoUntil,world.tick+240,'a later pulse may extend coverage');
});

test('a patch kit adds all six seconds after a medic starts repairs',()=>{
    const {world,drift,guest}=setup();
    guest.actor.hull=10;
    guest.sortie.tool='repair';
    guest.actor.repairUntil=world.tick+359;
    drift.useTool(guest,'repair');
    drift.useTool(guest,'repair');
    assert.equal(guest.actor.repairUntil,world.tick+719);
    assert.equal(guest.sortie.toolUsed,true);
});
