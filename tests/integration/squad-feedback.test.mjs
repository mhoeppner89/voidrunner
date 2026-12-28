import test from 'node:test';
import assert from 'node:assert/strict';
import { squadHit, squadReport, expandSquadFeedback } from '../../src/game/multiplayer/squadFeedback.js';

test('compact feedback preserves merged hit flags and ordering on both host and ordered JSON delivery',()=>{
    const a=[123.123456789,2,3],b=[1,2,-300],ship={id:'foe',hull:50,shield:0,position:b};
    const squad={events:[],nextReport:60,byShip:new Map([['player',{id:'host'}]])};
    const session={squad,tick:3,save:{player:{}}};
    squadHit(session,ship,60,8,'player',{id:'pulse'},a);
    ship.hull=0;
    squadHit(session,ship,50,0,'player',undefined,b);
    const hit=squad.events[0];
    assert.equal(hit.hull,60);assert.equal(hit.shield,8);
    assert.ok(hit.collapsed&&hit.collision&&hit.killed);
    const mark={type:'call',id:'p1',target:'foe'};
    squad.events.push(mark,{type:'impact',point:a,tint:0},
        {type:'beam',key:'host:gun',a,b,tint:123,life:.09,width:2},
        {type:'blast',point:a,large:false,scale:.9,velocity:b,options:{capital:0,rotation:[0,1,0,0]}});
    const original=structuredClone(squad.events);
    squadReport(session,false);
    assert.ok(JSON.stringify(squad.events).length<JSON.stringify(original).length);
    assert.equal(squad.events[1],mark);
    for(const events of [JSON.parse(JSON.stringify(squad.events)),structuredClone(squad.events)]){
        expandSquadFeedback(events);
        assert.deepEqual(events,original);
    }
});

test('invalid tuples are discarded independently, preserving surrounding events',()=>{
    const mark={type:'call',id:'p1'};
    const events=[[],['beam','',null,null],['hit',1],null,mark,['impact',[1,2,NaN],1],['blast',[]],{type:'notice'}];
    expandSquadFeedback(events);
    assert.deepEqual(events,[mark,{type:'notice'}]);
});

test('ordered hits identify the seat across a rehost, preserve NPC IDs and reject unknown seats',()=>{
    const seats=[{id:'host'},{id:'3bd5c3a9d1c04886ab7be6d956ea742c'}];
    const events=['ship-123','ship-02','ironjaw'].map(targetId=>({type:'hit',ownerId:seats[1].id,targetId,
        position:[0,1.25,2],hull:2,shield:5,weaponId:'laser'}));
    const expected=structuredClone(events);
    squadReport({squad:{events,seats,nextReport:8},tick:3},false);
    assert.equal(events[0][1],1);
    assert.equal(events[0][2],-123);
    events.push(['hit',8,'ship-1','laser',[1,2,3],0,1,0]);
    expandSquadFeedback(events,seats);
    assert.deepEqual(events,expected);
});
