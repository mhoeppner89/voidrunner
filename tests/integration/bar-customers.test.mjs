import test from 'node:test';
import assert from 'node:assert/strict';
import {barRoster,regulars} from '../../src/game/barCustomers.js';
import {regularKey} from '../../src/game/barRegulars.js';

for(const port of ['helix','azure','vesper','rook','cairn']){
    test(port+' keeps its regulars during a visit and varies the group across landings',()=>{
        const counts=new Set(),names=new Map();
        const people=port==='helix'?['mara-vek','rin-vek','crew']:['crew','stock-traffic'];
        for(let visit=0;visit<80;visit++){
            const seats=barRoster(port,people,visit);
            const guests=Object.values(seats);
            counts.add(guests.length);
            assert.equal(new Set(guests.map(g=>g.id)).size,guests.length);
            assert.deepEqual(seats,barRoster(port,people.slice().reverse(),visit));
            assert.deepEqual(seats,barRoster(port,people.concat(guests.map(g=>g.id)),visit));
            assert.equal(!!seats.opponent,!!(seats.bettor||seats.dealer));
            assert.equal(!!seats.storyteller,!!seats.sheller);
            if(seats.third)assert.ok(seats.dealer);
            if(seats.listener)assert.ok(seats.sheller);
            if(port==='azure')assert.ok(!seats.counter);
            if(port==='rook'||port==='cairn')assert.ok(guests.length+people.length<=4);
            for(const {id,slot,...person} of guests){
                assert.ok(person.name&&seats[slot].id===id);
                if(names.has(id))assert.deepEqual(person,names.get(id));
                names.set(id,person);
            }
        }
        assert.equal(counts.size,3);
        assert.ok(names.size>5);
    });
}

test('counter and rail contacts take precedence, including on crowded shifts',()=>{
    for(const port of ['helix','azure','vesper']){
        const seats=barRoster(port,['stock-traffic','lane-patron'],4,2);
        assert.ok(!seats.counter&&!seats.rail);
    }
});

test('every regular has a distinct look and can appear on a shift',()=>{
    const looks=new Set(),ids=new Set(),seen=new Set();
    for(const {id,rig,style,outfit} of regulars){
        ids.add(id);
        looks.add([style??rig,outfit??rig].join('/'));
    }
    assert.equal(ids.size,regulars.length);
    assert.equal(looks.size,regulars.length);
    for(const port of ['helix','azure','vesper','rook','cairn']){
        for(let visit=0;visit<80;visit++){
            for(const guest of Object.values(barRoster(port,[],visit)))seen.add(guest.id);
        }
    }
    // The six with their own rounds come only when the port expects them.
    for(const {id} of regulars)if(regularKey(id)){
        assert.ok(!seen.has(id));
        seen.add(Object.values(barRoster('cairn',[id],0)).find(guest=>guest.id===id)?.id);
    }
    assert.deepEqual(seen,ids);
});
