import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {launchCargo} from '../../src/game/pickupLaunch.js';
import {launchPod,checkpointEjections,restoreEjections} from '../../src/game/careerEjection.js';
import {combatWreckNode} from '../../src/game/careerLoot.js';
import {hydrateSave} from '../../src/game/save.js';
import {containerRadius,wreckContainer} from '../../src/game/lootVisuals.js';
import {pickupRadius} from '../../src/game/lootSeparation.js';

const step=1/60;
function flight(save){
    const s=session();
    s.arena=undefined;
    s.playerStats=()=>({});
    s.npcHullExtents=()=>[5,3,7];
    s.shipSurfaceHit=()=>undefined;
    s.playWorldSound=()=>{};
    if(save){
        const copy=JSON.parse(JSON.stringify(save));
        delete copy.player.prevPosition;
        delete copy.player.prevRotation;
        s.save=hydrateSave(copy);
    }
    s.wreckNodes=Object.values(s.save.world.combatWrecks??{}).map(w=>combatWreckNode(w));
    if(save)restoreEjections(s);
    return s;
}
function state(s){
    const {pos,vel}=s.pickupStore;
    const bodies=[];
    for(const p of s.pickups){
        if(p.launch?.age<0)continue;
        const i=p.slot*3;
        bodies.push([p.id,pickupRadius(p),pos[i],pos[i+1],pos[i+2],vel[i],vel[i+1],vel[i+2]]);
    }
    for(const w of Object.values(s.save.world.combatWrecks??{}))
        bodies.push([w.id,containerRadius[wreckContainer(w)],...w.position,...w.velocity]);
    return bodies;
}
function clear(s){
    const bodies=state(s);
    for(let i=0;i<bodies.length;i++)for(let j=0;j<i;j++){
        const a=bodies[i],b=bodies[j];
        const d2=(a[2]-b[2])**2+(a[3]-b[3])**2+(a[4]-b[4])**2;
        if(d2<(a[1]+b[1])**2)assert.fail(`${a[0]} and ${b[0]} overlap by ${a[1]+b[1]-Math.sqrt(d2)} at ${s.save.world.time}`);
    }
    return bodies;
}
function tick(s){
    s.snapshotInterpolationState(step);
    s.save.world.time+=step;
    s.updatePickups(step);
}
function spill(s){
    const ship={id:'hauler',name:'Hauler',position:[0,100000,-18],rotation:[0,0,0,1],velocity:[0,0,0],hull:1};
    s.ships.push(ship);
    s.save.player.position=[0,100000,0];
    for(let i=0;i<6;i++)s.makeJettisonCrate('wreck-jettison-'+i,[{id:'lot-'+i,kind:'cargo',commodity:'water',quantity:i+3}]);
    s.save.player.position=[0,0,0];
    for(let i=0;i<6;i++){
        launchCargo(s,ship,'water',2,0,ship.position);
        launchCargo(s,ship,'food',1,1,ship.position);
    }
    launchCargo(s,ship,'credits',300);
    launchPod(s,ship);
    return ship;
}

test('mixed spills start clear and stay clear for 30 seconds, with identical seeded runs',()=>{
    function run(){
        const s=flight(),ship=spill(s);
        for(let i=0;i<32;i++)s.spawnPickup('gold',ship.position,'mining');
        assert.equal(clear(s).length,46);
        assert.deepEqual(s.pickupStore.prevPos,s.pickupStore.pos);
        const samples=[];
        for(let i=1;i<=1800;i++){
            tick(s);
            const bodies=clear(s);
            if(i%60===0)samples.push(bodies);
            if(i===12){
                assert.equal(bodies.length,52);
                for(const p of s.pickups)if(p.launch?.age===0){
                    const j=p.slot*3;
                    assert.deepEqual(s.pickupStore.prevPos.slice(j,j+3),s.pickupStore.pos.slice(j,j+3));
                }
            }
        }
        return samples;
    }
    assert.deepEqual(run(),run());
});

test('a moving crate and an ore lump exchange momentum gently across the two stores',()=>{
    const s=flight();
    const p=s.spawnPickup('gold',[0,0,-18],'mining');
    const w=s.makeJettisonCrate('wreck-jettison-1',[{id:'lot',kind:'cargo',commodity:'water',quantity:1}]);
    const r=pickupRadius(p)+containerRadius.CargoM;
    w.position.splice(0,3,r+.02,0,-100);
    w.velocity.splice(0,3,-2,1,0);
    s.pickupStore.setPos(p.slot,0,0,-100);
    s.pickupStore.setVel(p.slot,6,1,0);
    tick(s);clear(s);
    const drag=Math.exp(-1.25*step),v=s.pickupStore.vel;
    assert.ok(Math.abs(v[0]+w.velocity[0]-4*drag)<1e-5);
    assert.ok(Math.abs(w.velocity[0]-v[0]-8*drag*.12)<1e-5);
    assert.ok(Math.abs(v[1]-drag)<1e-5 && Math.abs(w.velocity[1]-drag)<1e-5);
    assert.equal(s.pickupStore.prevPos[0],0);
    assert.equal(s.wreckNodes[0].position,w.position);
    assert.deepEqual([...s.wreckNodes[0].prevPosition],[r+.02,0,-100]);
});

test('a fast crossing cannot swap sides between fixed steps',()=>{
    const s=flight();
    for(const sign of [-1,1]){
        const p=s.spawnPickup('ore',[0,0,-100],'mining');
        s.pickupStore.setPos(p.slot,sign*2,0,-100);
        s.pickupStore.setVel(p.slot,-sign*300,0,0);
    }
    tick(s);clear(s);
    assert.ok(s.pickupStore.pos[0]<s.pickupStore.pos[3]);
});

test('checkpoint preserves a live spill and repairs coincident legacy positions before rendering',()=>{
    const s=flight();spill(s);
    for(let i=0;i<23;i++)tick(s);
    checkpointEjections(s);
    const r=flight(s.save);
    const byId=(a,b)=>a[0].localeCompare(b[0]);
    assert.deepEqual(clear(r).sort(byId),clear(s).sort(byId));
    assert.deepEqual(r.pickupStore.prevPos,r.pickupStore.pos);
    for(let i=0;i<120;i++){tick(r);clear(r);}
    const shared=[0,100000,-18];
    for(const w of Object.values(s.save.world.combatWrecks))w.position=shared;
    for(const p of s.save.world.ejections.cargo)p.position=shared;
    const legacy=flight(s.save);
    assert.equal(clear(legacy).length,20);
    assert.deepEqual(legacy.pickupStore.prevPos,legacy.pickupStore.pos);
});

test('a contact propagates down a tightly packed row without leaving overlaps',()=>{
    const s=flight();
    for(let i=0;i<12;i++){
        const p=s.spawnPickup('gold',[0,0,-100],'mining');
        s.pickupStore.setPos(p.slot,i*3.185,0,-100);
        s.pickupStore.setVel(p.slot,i===0?18:0,0,0);
    }
    clear(s);tick(s);
    for(const [, ,x,y,z] of clear(s)){
        assert.equal(y,0);
        assert.equal(z,-100);
        assert.ok(x>=0 && x<36);
    }
});
