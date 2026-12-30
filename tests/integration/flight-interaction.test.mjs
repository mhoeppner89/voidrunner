import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {flight} from '../helpers/hyperdrive-flight.mjs';
import {FlightInteraction, COMMIT_MS} from '../../src/game/flightInteraction.js';
import {DriftFlight, MatchFlight} from '../../src/game/multiplayer/driftFlight.js';

test('a hold commits once and cannot follow a new target, price or interrupted link',()=>{
    const plate=new FlightInteraction();
    plate.show('A','call',false);
    assert.ok(plate.update(true,false,0,'A','call'));
    plate.show('A','burn',true);
    assert.equal(plate.update(false,true,1,'A','burn'),false);
    for(const [id,verb] of [['B','burn'],['A','rush'],['A',undefined]]){
        plate.update(true,true,10,'A','burn');
        plate.show(id,verb,true);
        plate.show('A','burn',true);
        assert.equal(plate.update(false,true,1000,'A','burn'),false);
    }
    assert.equal(plate.update(true,true,0,'A','burn'),false);
    assert.equal(plate.update(false,true,COMMIT_MS-1,'A','burn'),false);
    assert.ok(plate.progress>0 && plate.progress<1);
    assert.ok(plate.update(false,true,COMMIT_MS,'A','burn'));
    assert.equal(plate.update(false,true,2*COMMIT_MS,'A','burn'),false);
    plate.update(true,true,3000,'A','burn');
    plate.update(false,false,3100,'A','burn');
    assert.equal(plate.update(false,true,4000,'A','burn'),false);
});

test('Career coast keeps the velocity vector, explicit zero brakes, and boost overrides coast',()=>{
    const s=flight(),p=s.save.player;
    const axes={pitch:0,yaw:0,roll:0,throttleDelta:0};
    s.save.settings.flightAssist=true;
    p.throttle=.5;
    p.velocity=[12,0,-40];
    s.handleActions({...axes,coast:true});
    assert.equal(p.throttle,0);
    for(let i=0;i<60;i++)s.updatePlayer(1/60,axes);
    assert.deepEqual(p.velocity,[12,0,-40]);
    s.handleActions({...axes,throttleSet:0});
    s.updatePlayer(1/60,axes);
    assert.ok(p.velocity[0]<12 && p.velocity[2]>-40);
    s.handleActions({...axes,coast:true});
    s.handleActions({...axes,afterburner:true});
    assert.equal(s.coasting,false);
    assert.equal(s.save.settings.flightAssist,true);
});

test('a cut after boost preserves speed and heading through a turn, with only the drive going silent',()=>{
    for(const transponder of [false,true]){
        const s=flight(),p=s.save.player,stats=s.playerStats();
        s.save.settings.flightAssist=true;
        p.throttle=1;p.velocity=[0,0,-stats.maxSpeed];p.transponder=transponder;
        p.hull=stats.hull;p.energy=100;
        const idleRange=s.playerPhysicalSignatureRange();
        const tick=(controls={})=>{
            const actions={pitch:0,yaw:0,roll:0,throttleDelta:0,...controls};
            s.handleActions(actions);
            s.updatePlayer(1/60,actions);
            s.updatePlayerSignature(1/60);
        };
        for(let i=0;i<120;i++)tick({afterburner:true});
        const boosted=[...p.velocity],energy=p.energy;
        assert.ok(-boosted[2]>stats.maxSpeed*1.06);
        assert.equal(s.playerPhysicalSignatureRange(),idleRange*2.5);
        // Flick before letting go of boost, as well as after release.
        tick({coast:true,afterburner:transponder});
        assert.equal(s.playerPhysicalSignatureRange(),idleRange);
        assert.equal(s.afterburning,false);
        for(let i=0;i<300;i++)tick({yaw:.7,afterburner:transponder&&i<5});
        assert.deepEqual(p.velocity,boosted);
        assert.notEqual(p.rotation[1],0);
        assert.equal(p.energy,energy);
        assert.equal(s.playerDriveHeat,0);
        s.addPlayerEmission(420);
        tick();
        assert.ok(s.playerPhysicalSignatureRange()>idleRange);
        tick({throttleSet:.5});
        assert.equal(s.coasting,false);
        assert.notDeepEqual(p.velocity,boosted);
    }
});

test('manual salvage selection survives cover and never transfers to an adjacent gate',()=>{
    const relay={id:'relay-1',kind:'relay',position:[0,0,-88]};
    const gate={id:'A',position:[60,0,0],closesAt:0};
    const drift=Object.assign(Object.create(DriftFlight.prototype),{
        me:{position:[0,0,0]},position:new Vector3(),remaining:200,cargo:[],
        chart:{center:[0,0,0],limit:4800},
        sector:{gates:[gate],objects:[relay],loot:[]},
        session:{lineBlocked:()=>false,renderer:{camera:{getWorldDirection:v=>v.set(0,0,-1)}}}
    });
    const match={controller:{localId:'pilot'},pendingActions:{}};
    drift.select(relay,match);
    assert.equal(drift.available,'power');
    relay.contact=false;
    drift.nearby('pilot');
    assert.equal(drift.available,undefined);
    assert.deepEqual(drift.contacts,[gate]);
    relay.contact=true;
    drift.nearby('pilot');
    assert.equal(drift.available,'power');
    relay.open=true;
    drift.nearby('pilot');
    assert.equal(drift.available,'call');
    const hud={target:{kind:'ship',name:'Fighter'}};
    drift.hud(hud,'02:00');
    assert.equal(hud.target.name,'Fighter');
    assert.ok(hud.wingCall);
});

test('nearest hostile never targets a crew member or switches the plotted course',()=>{
    const ships=[{id:'crew',hull:50,hostile:false,position:[0,0,-10]}];
    const drift={dest:'east',selectedId:'A'};
    const match=Object.assign(Object.create(MatchFlight.prototype),{
        session:{ships,save:{player:{position:[0,0,0]}},playerStats:()=>({radarRange:500})},
        pendingActions:{},signals:{drift}
    });
    match.cycleTarget(true);
    assert.equal(match.pendingActions.targetId,undefined);
    assert.equal(drift.selectedId,'A');
    ships.push({id:'foe',hull:50,hostile:true,position:[0,0,-145]});
    match.cycleTarget(true);
    assert.equal(match.pendingActions.targetId,'foe');
    assert.equal(drift.dest,'east');
});
