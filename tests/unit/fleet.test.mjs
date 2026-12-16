import test from 'node:test';
import assert from 'node:assert/strict';
import {fleetRoom,fleetReady,FLEET_LIVE_CAP} from '../../src/game/fleet.js';
import {fleetPlan} from '../../src/game/careerFleet.js';
import {careerRegion} from '../../src/game/careerDanger.js';
import {LOCATIONS} from '../../src/game/data.js';

test('fleet capacity includes crew, capitals, launched fighters and the physical pilot only',()=>{
    const s={ships:[],save:{player:{hull:1}}};
    for(const flags of [{crewPilot:true},{hostile:true},{capitalClass:'corvette'},{capitalClass:'frigate'},
        {launchOwner:'carrier'},{arenaRunWingman:true},{fleetId:'call'}])s.ships.push({hull:1,...flags});
    for(const flags of [{derelict:true},{surrendered:true},{poweredDown:true},{drone:true},{escapePod:true}])
        s.ships.push({hull:1,hostile:true,...flags});
    assert.equal(FLEET_LIVE_CAP,20);
    assert.ok(fleetRoom(s,12));
    assert.ok(!fleetRoom(s,13));
    s.arena={observer:true};
    assert.ok(fleetRoom(s,13));
});

test('each side tracks half its own last strength and its own 45 second deadline',()=>{
    const a={arrivedAt:10,strength:5},b={arrivedAt:20,strength:8};
    assert.ok(!fleetReady(a,3,54.9));
    assert.ok(fleetReady(a,2,11));
    assert.ok(fleetReady(a,5,55));
    assert.ok(!fleetReady(b,5,55));
    assert.ok(fleetReady(b,4,55));
    assert.ok(fleetReady(b,8,60,5));
});

test('pinned fleets draw regional pilots, raiders, patrols and second-wave capitals',()=>{
    const variants=new Set(),hulls=new Set(),defenders=new Set();
    for(let i=0;i<100;i++)for(const tier of [2,3]){
        const region=careerRegion(tier===3?'redwake':'kestrel-gap');
        const f=fleetPlan('clash',i,region);
        const fighters=side=>side.groups.map(g=>g.filter(h=>!h.capital).length);
        assert.deepEqual(fighters(f.attackers),tier===3?[10,4,5]:[7,4,4]);
        assert.deepEqual(fighters(f.defenders),tier===3?[4,4,4]:[3,3,3]);
        for(const group of f.attackers.groups){
            assert.ok(!group.slice(1).some(h=>h.grade==='ace'));
            for(const h of group)hulls.add(h.hullId);
        }
        const capital=f.attackers.groups[1].find(h=>h.capital)?.capital;
        if(tier===3)assert.ok(capital);
        variants.add(capital);
        const port=LOCATIONS[tier===3?'cinder':'shepherd'];
        const raid=fleetPlan('station',i,region,port,{});
        assert.deepEqual(fighters(raid.attackers),tier===3?[6,4,5]:[8,6,6]);
        assert.equal(raid.defenders.faction,port.faction);
        assert.equal(raid.defenders.groups[0].length,tier===3?2:3);
        assert.ok(raid.attackers.groups[1].some(h=>h.capital));
        for(const spec of raid.defenders.groups.flat())if(tier===3)defenders.add(spec.hullId);
    }
    assert.deepEqual(variants,new Set([undefined,'rookery','barge','ironjaw']));
    for(const id of ['lancer','maul','longshot','reaver','jackal'])assert.ok(hulls.has(id),id);
    assert.ok(defenders.has('longshot'));
});
