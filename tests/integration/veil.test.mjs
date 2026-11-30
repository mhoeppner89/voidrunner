import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Euler,Quaternion} from '../../vendor/three.module.min.js';
import {session} from '../helpers/session.mjs';
import {inGas,center,dustBlocks,advanceVeil,avoidVeilArc,holdVeilFire,veilGunFired,veilCoverAvailable,veilCoverDirection} from '../../src/game/locations/veil.js';
import {updateShipAI} from '../../src/game/shipAI.js';
import {registerCombatShieldHit} from '../../src/game/combatResources.js';
import {corridorClear} from '../../src/game/fieldRoadmap.js';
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
function fixture() {
    const s=session(),p=s.save.player;
    p.systemId='sidereal';p.position=at(35,20,815);p.shield=80;
    const events=[];
    s.playWorldSound=id=>events.push([id,s.save.world.time]);
    s.save.world.time=0;advanceVeil(s,0);
    const step=(count=1)=>{for(let i=0;i<count;i++){s.save.world.time+=1/60;advanceVeil(s,1/60);}};
    return {s,p,events,step};
}
test('occupants and energy shots charge only their own sheet',()=>{
    const {s,p,step}=fixture(), local=s.veilSheets[0],far=s.veilSheets[1];
    const start=local.charge, distant=far.charge;step(15);
    assert.ok(local.charge-start>(far.charge-distant)*4);
    const before=local.charge;
    for(const kind of ['gauss','mortar','pdc','ripper','missile'])veilGunFired(s,p.position,kind);
    veilGunFired(s,at(35,20,1100),'ion');
    assert.equal(local.charge,before);
    for(const kind of ['ion','beam','laser'])veilGunFired(s,p.position,kind);
    assert.ok(local.charge>before+.3);
    const veteran={position:p.position,pilot:{tier:'veteran'}};
    assert.equal(local.warningUntil,0);assert.ok(holdVeilFire(s,veteran,'laser'));
    assert.equal(holdVeilFire(s,veteran,'gauss'),false);
});
test('a warning gives two seconds to leave and the nearest remaining ship takes one shield hit',()=>{
    const {s,p,events,step}=fixture(), ship=s.spawnShip('pirate',at(35,20,933));
    const hull=ship.hull;ship.shield=12;
    s.veilSheets[0].charge=1;step();
    assert.deepEqual(events.map(e=>e[0]),['veil-charge']);
    for(const tier of ['veteran','ace','novice']){
        ship.position=p.position.slice();ship.pilot={tier};
        assert.equal(holdVeilFire(s,ship,'ion'),tier!=='novice');
        assert.equal(holdVeilFire(s,ship,'gauss'),false);
        assert.equal(Boolean(avoidVeilArc(s,ship,new Vector3(...ship.position),new Vector3(),new Vector3())),tier!=='novice');
    }
    ship.position=at(35,20,933);p.position=at(35,20,977);
    step(119);assert.equal(ship.shield,12);
    step();assert.deepEqual(events.map(e=>e[0]),['veil-charge','veil-discharge']);
    assert.ok(Math.abs(events[1][1]-events[0][1]-2)<1e-8);
    assert.equal(s.veilArcHits,1);assert.equal(p.shield,80);assert.equal(ship.shield,0);assert.equal(hull,ship.hull);
    assert.deepEqual(s.veilSheets[0].hit,[35,20,933]);
    ship.position=center.slice();p.position=at(35,20,815);
    step(301);s.veilSheets[0].charge=1;step(121);assert.equal(p.shield,48);
});
test('the eye and three radial crossings stay clear of all three firing rim sheets',()=>{
    const {s,p,step}=fixture();
    for(const angle of [60,180,300])for(const r of [300,317,380,445,490]){
        p.position=at(r*Math.sin(angle*Math.PI/180),0,r*Math.cos(angle*Math.PI/180));
        for(const state of s.veilSheets.slice(2))state.warningUntil=s.save.world.time+.001;
        step();assert.equal(p.shield,80,`bearing ${angle} at ${r}`);
    }
});
test('a dust-lane cover heading leads into traversable shadow',()=>{
    const {s}=fixture(),ship=s.spawnShip('pirate',at(-300,10,395));
    ship.pilot={tier:'veteran'};
    assert.ok(veilCoverAvailable(s,ship));ship.pilot.tier='novice';assert.ok(!veilCoverAvailable(s,ship));
    const start=new Vector3(...ship.position),observer=new Vector3(...at(250,20,395));
    const end=veilCoverDirection(start,0,new Vector3()).multiplyScalar(180).add(start);
    assert.ok(s.lineBlocked(observer,end));assert.ok(corridorClear(s,start,end));
});

test('a wounded veteran flies into dust cover during a live fight',()=>{
    const {s,p}=fixture();p.position=at(-30,10,395);
    s.tmpCollide=new Vector3();s.tmpEuler=new Euler();s.announceSearchStart=()=>{};
    const ship=s.spawnShip('pirate',at(-325,10,395),undefined,undefined,
        {tier:'veteran',temperament:'steady'},{hullId:'talon'});
    Object.assign(ship,{targetId:'player',hostile:true,playerAwareness:1,velocity:[-25,0,0],shield:0,shieldDelay:4.5});
    ship.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),new Vector3(-1,0,0)).toArray();
    ship.combatFit.turrets=[];ship.combatFit.missiles=0;s.npcFlightStats(ship);registerCombatShieldHit(ship);
    let hiddenTicks=0;
    const eye=new Vector3(...p.position),position=new Vector3();
    for(let i=0;i<480;i++){
        s.save.world.time=i/60;ship.shieldDelay-=1/60;ship.fireCooldown-=1/60;
        updateShipAI(s,ship,1/60);
        if(ship.fieldTactic?.kind==='cover' && dustBlocks(position.fromArray(ship.position),eye))hiddenTicks++;
    }
    assert.ok(hiddenTicks>=60,'spent at least a second concealed from the attacker on a cover break');
});
