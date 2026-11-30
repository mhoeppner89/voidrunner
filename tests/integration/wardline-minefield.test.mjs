import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {hydrateSave} from '../../src/game/save.js';
import {recoverWreckEntry} from '../../src/game/careerLoot.js';
import {fieldWorld} from '../helpers/field-world.mjs';
import {createMinefield,enterMinefield,burstMine,tickMinefield,sightMine,mineShotReady,mineAvoidance,minefieldArrival} from '../../src/game/locations/minefield.js';
import {LOCATIONS} from '../../src/game/data.js';
import {FIELD,mines,driftStart} from '../../src/game/locations/minefieldLayout.js';
import {PICKET_LOCKER,picketClaim} from '../../src/game/locations/minefieldSalvage.js';
import {generateMissionOffers,acceptMission,completeMissionsAtDock} from '../../src/game/missions.js';

function setup(){
    const s=fieldWorld();
    s.stageArenaSite(FIELD);
    s.save.player.position[1]+=500;
    s.playWorldSound=()=>{};
    return s;
}
function advance(s,seconds){
    for(let i=0;i<Math.round(seconds*60);i++){s.save.world.time+=1/60;tickMinefield(s);}
}
test('Wardline keeps the 1,200-unit fly-in clear before the fouled sweep',()=>{
    const s=setup(),c=s.deploymentPaths[0].start;
    for(const m of s.minefield.mines){
        const dz=m.z-Math.max(c.z,Math.min(m.z,c.z+1200));
        assert.ok(Math.hypot(m.x-c.x,m.y-c.y,dz)>120);
    }
    const mine=s.minefield.mines[0],end=new Vector3(...mine.position);
    assert.equal(s.firstObstacleHitInfo(end.clone().add(new Vector3(0,200,0)),end).obstacle,mine);
    burstMine(s,mine,'shot','player');advance(s,1);
    assert.equal(s.minefield.stats.shot,1);assert.equal(s.minefield.stats.chain,3);
    assert.ok(!s.firstObstacleHitInfo(end.clone().add(new Vector3(0,200,0)),end));
});
test('a pilot can leave the cluster armed by a pursuing ship without taking its blast',()=>{
    const s=setup(),f=s.minefield,m=f.mines[0],p=s.save.player;
    p.position=[m.x-85,m.y,m.z];advance(s,.5);
    assert.ok(m.deadline>s.save.world.time+1);
    p.position[1]+=400;advance(s,.25);
    assert.equal(m.deadline,0);
    const ship={id:'pursuer',variant:'talon',rotation:[0,0,0,1],position:[m.x-60,m.y,m.z],shield:50,hull:20};
    s.ships=[ship];s.damageShip=(target,amount)=>{target.hull-=Math.max(0,amount-target.shield);target.shield=Math.max(0,target.shield-amount);};
    s.damagePlayer=()=>assert.fail('escaped pilot damaged');
    advance(s,3);
    assert.equal(f.stats.npcKills,1);assert.equal(f.stats.playerDamage,0);
    assert.equal(f.stats.npcDamage,70);assert.equal(f.stats.chain,3);
});
test('a loose casing crosses the lamp line and remains collidable at its current position',()=>{
    const s=setup(),m=s.minefield.mines[driftStart],initial=m.x;
    s.obstacleCellSize=32;s.ensureObstacleGrid();
    advance(s,16);
    assert.ok(m.x-initial>45);
    const end=new Vector3(...m.position);
    assert.equal(s.firstObstacleHitInfo(end.clone().add(new Vector3(0,65,0)),end).obstacle,m);
    const old=end.clone();old.x=initial;
    assert.equal(s.firstObstacleHitInfo(old.clone().add(new Vector3(0,65,0)),old),undefined);
});

test('a veteran tracks a fouled lane before firing, and the gunner only gets credit for hitting the selected mine',()=>{
    const s=setup(),f=s.minefield,m=f.mines[0];
    const gun={kind:'beam',range:450,energyCost:3};
    const pilot={id:'guard',pilot:{tier:'novice'},targetId:'player',energy:20,
        position:[m.x-150,m.y,m.z],combatFit:{weaponDefinitions:[gun],fireAt:[0]}};
    const nose=new Vector3(0,0,-1),gunner=new Vector3(m.x-270,m.y,m.z);
    const p=s.save.player;
    p.position=[m.x-150,m.y,m.z];advance(s,.15);
    assert.equal(sightMine(s,pilot,gunner),undefined);
    f.threats.set(pilot,m);mineAvoidance(f,pilot,nose);assert.equal(nose.x,0);
    pilot.pilot.tier='veteran';mineAvoidance(f,pilot,nose);assert.ok(nose.x<0);
    assert.equal(sightMine(s,pilot,gunner),m);
    assert.equal(mineShotReady(s),false);
    p.position[0]+=50;advance(s,.15);
    assert.ok(mineShotReady(s));
    assert.equal(sightMine(s,pilot,gunner),m);
    p.position[1]+=400;
    burstMine(s,m,'shot',pilot.id,'another-casing');
    assert.equal(f.stats.deliberateHits,0);
    const neighbor=f.mines[1];burstMine(s,neighbor,'shot',pilot.id,neighbor.id);
    assert.equal(f.stats.events[0].mine,neighbor.index);
    assert.equal(f.stats.deliberateHits,1);
});

test('a career raider approaching the end of the Picket Nine spur arrives at encounter range',()=>{
    const c=new Vector3(...LOCATIONS[FIELD].position);
    const pilot=c.clone().add(new Vector3(1220,140,-430));
    const requested=pilot.clone().add(new Vector3(850,0,0));
    const arrival=new Vector3(...minefieldArrival(requested,pilot,850,()=>.5));
    assert.ok(arrival.distanceTo(pilot)>=850);
    assert.ok(arrival.x<pilot.x,'the raider arrives from inside the surveyed field');
});

test('depletion survives a career reload, and recovery counts only time outside the field',()=>{
    const s=setup();s.arena=null;s.minefield=createMinefield(s);
    burstMine(s,s.minefield.mines[0],'shot');
    s.save.world.time+=86400;s.save=hydrateSave(JSON.parse(JSON.stringify(s.save)));s.minefield=createMinefield(s);
    assert.equal(s.minefield.mines[0].spent,true);
    enterMinefield(s,undefined);s.save.world.time+=100;enterMinefield(s,FIELD);
    assert.equal(s.minefield.mines[0].spent,true);
    enterMinefield(s,undefined);s.save.world.time+=86400;enterMinefield(s,FIELD);
    assert.equal(s.minefield.mines.filter(m=>!m.spent).length,mines.length);
});
test('Oath Quay posts a salvage claim tied to the bridge locker and collected cargo',()=>{
    const s=setup(),save=s.save;save.player.dockedAt='oath-quay';
    const list=generateMissionOffers('oath-quay',save),claim=list.find(m=>m.targetNodeId===PICKET_LOCKER);
    assert.ok(claim);
    save.world.offers['oath-quay']=list;
    assert.ok(acceptMission(save,'oath-quay',claim.id).ok);
    save.player.cargo.electronics=claim.quantity;
    assert.deepEqual(completeMissionsAtDock(save,'oath-quay'),[]);
    s.arena=null;save.player.dockedAt=undefined;
    const locker=s.minefield.obstacles.find(o=>o.id===PICKET_LOCKER);
    const start=new Vector3(locker.x,locker.y+80,locker.z);
    const beam={kind:'beam',range:130,damageFlat:70};
    s.renderer.spawnImpact=()=>{};s.ui.showToast=()=>{};s.persistSave=()=>{};
    s.setOwnMonitorStatus=()=>{};s.setMonitorStatus=()=>{};s.triggerSalvageAmbush=()=>{};
    s.extractionCarry=new Map();s.scanCooldown=0;
    s.getTargetRef=()=>({kind:'location',id:PICKET_LOCKER});
    start.toArray(save.player.position);
    s.fireBeam('player',beam,start,new Vector3(0,-1,0),'locker');
    assert.equal(Object.keys(save.world.combatWrecks??{}).length,0);
    s.autoScanTarget();
    assert.ok(save.world.scannedNodes.includes(PICKET_LOCKER));
    s.fireBeam('player',beam,start,new Vector3(0,-1,0),'locker');
    const drops=Object.values(save.world.combatWrecks);
    assert.ok(drops.length>=claim.quantity);
    for(const drop of drops){
        save.player.position=[...drop.position];
        assert.ok(recoverWreckEntry(s,drop.id,drop.contents[0].id).ok);
    }
    assert.equal(save.activeMissions.find(m=>m.id===claim.id).salvaged,claim.quantity);
    save.player.dockedAt='oath-quay';
    assert.equal(completeMissionsAtDock(save,'oath-quay').length,1);
    save.world.depletedWrecks[PICKET_LOCKER]=0;
    assert.equal(picketClaim(save,'oath-quay',1),undefined);
});
