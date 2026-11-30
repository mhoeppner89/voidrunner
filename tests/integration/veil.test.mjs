import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../../vendor/three.module.min.js';
import {session} from '../helpers/session.mjs';
import {inGas,center,advanceVeil,avoidVeilArc} from '../../src/game/locations/veil.js';
import {fieldRackProgress} from '../../src/game/picketField.js';

const at=(x,y,z)=>[x+center[0],y+center[1],z+center[2]];
test('Veil radar, visual acquisition and physical fire use distinct horizons',()=>{
    const s=session(),p=s.save.player;p.systemId='sidereal';p.position=at(0,0,800);
    s.tmpRadarPlayer=new Vector3();s.tmpRadarPos=new Vector3();
    assert.ok(inGas(s,p.position));assert.ok(!inGas(s,center));
    const foe=s.spawnShip('pirate',at(0,0,100));
    assert.ok(!s.canSee(p.position,foe.position,false));
    assert.ok(!s.canTargetShip(foe));assert.ok(s.visualVeilTrack(foe));
    assert.ok(s.canSee(foe.position,p.position,false));
    const a=new Vector3(...at(-660,0,320)),b=new Vector3(...at(-300,0,320));
    assert.ok(s.lineBlocked(a,b));
    assert.equal(s.firstObstacleHit(a,b),undefined);
    p.position=a.toArray();foe.position=b.toArray();assert.ok(!s.visualVeilTrack(foe));
});
test('both sides take twice as long to lock in gas, even within a Tacita field',()=>{
    const s=session(),p=s.save.player;p.systemId='sidereal';
    const foe=s.spawnShip('pirate',center.slice());
    const rack={lockTime:2,lockRange:800,acquireCone:90,holdCone:90};
    const progress=(actor,target)=>fieldRackProgress(s,actor,target,{},0,rack,null,500,1,0,1/60,1);
    p.position=center.slice();const base=progress(p,foe);
    p.position=at(0,0,700);foe.position=at(0,0,730);
    const picket=s.spawnCapitalShip('picket',at(0,0,720));picket.hostile=true;
    assert.equal(progress(p,picket),base/2);assert.equal(progress(foe,p),base/2);
    p.position=center.slice();assert.equal(progress(p,foe),base/2,'clear shooter can still be jammed on the target end');
});
test('ion warning precedes a shield-only discharge and steering gives it room',()=>{
    const s=session(),p=s.save.player;p.systemId='sidereal';p.position=at(-565,10,-427.5);
    const ship=s.spawnShip('pirate',p.position.slice());const other=s.spawnShip('pirate',center.slice());
    const hull=ship.hull,events=[];p.shield=ship.shield=12;other.shield=80;
    s.playWorldSound=id=>events.push(id);
    for(let i=0;i<150;i++){
        s.save.world.time=7.8+i/60;advanceVeil(s,1/60);
        if(i===90){
            assert.deepEqual(events,['veil-charge']);assert.equal(ship.shield,12);
            const avoid=avoidVeilArc(s,new Vector3(...p.position),new Vector3(),new Vector3());
            assert.ok(avoid.length()>1);
        }
    }
    assert.deepEqual(events,['veil-charge','veil-discharge']);
    assert.equal(s.veilArcHits,2);assert.equal(p.shield,0);assert.equal(ship.shield,0);assert.equal(hull,ship.hull);
    assert.equal(other.shield,80);
});
