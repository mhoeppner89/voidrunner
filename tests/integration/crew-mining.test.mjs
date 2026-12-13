import test from 'node:test';
import assert from 'node:assert/strict';
import {career,hire} from '../helpers/crew.mjs';
import {asteroidCollisionRadius} from '../../src/game/worldData.js';
import {createDroneUnit} from '../../src/game/droneData.js';
import {normalizeEquipmentInventory} from '../../src/game/equipmentInventory.js';
import {hydrateSave} from '../../src/game/save.js';
import {cargoFree} from '../../src/game/economy.js';

async function miners(){
    const s=career(),p=s.save.player;
    const id='drone-unit-40',unit=createDroneUnit(id,'mining');
    p.droneFleet.unitsById[id]=unit;p.droneFleet.lockerIds.push(id);
    normalizeEquipmentInventory(p);
    hire(s.save);
    const result=s.inventoryCommand('install',{fitShip:'wayfarer',id:'eq-'+id,mountId:'wayfarer-drone-1'});
    assert.ok(result.ok,result.code);
    const runtime=career(hydrateSave(JSON.parse(JSON.stringify(s.save))));
    await runtime.launch();
    const wing=runtime.ships.find(a=>a.crewPilot),player=runtime.save.player;
    runtime.ships=[wing];runtime.activeInstanceId='shardbelt';
    const node=runtime.asteroids.find(n=>n.remaining>=4);
    player.currentTargetId=node.id;
    player.position=[...node.position];player.position[2]+=asteroidCollisionRadius(node)+40;player.velocity=[0,0,0];
    wing.position=[...player.position];wing.position[0]+=28;wing.velocity=[0,0,0];
    runtime.triggerClaimDispute=()=>{};
    runtime.save.activeMissions.push({id:'seam',kind:'mining',claimNodeId:node.id,quantity:4,destination:'helix'});
    const tick=n=>{for(let i=0;i<n;i++){runtime.save.world.time+=1/60;runtime.updateMiningDrones(1/60);}};
    return {runtime,wing,player,node,tick,unit:player.droneFleet.unitsById[id]};
}
test('real partner drone fills only the last free unit and advances the same claim',async()=>{
    const {runtime,player,node,tick}=await miners();
    assert.equal(runtime.toggleMiningDrones().ok,false);
    node.scanned=true;
    player.cargo.ore=Math.floor(cargoFree(player))-1;
    const before=node.remaining,ore=player.cargo.ore;
    const result=runtime.toggleMiningDrones();
    assert.ok(result.ok,result.code);
    tick(1500);
    assert.equal(player.cargo.ore,ore+1);
    assert.equal(node.remaining,before-1);
    assert.equal(runtime.save.world.depletedAsteroids[node.id],before-1);
    assert.equal(runtime.save.activeMissions[0].mined,1);
    assert.equal(cargoFree(player),0);
});
test('a threat aborts the partner cut and releases reservations',async()=>{
    const {runtime,player,node,tick,unit}=await miners();
    node.scanned=true;
    const before=node.remaining;
    assert.ok(runtime.toggleMiningDrones().ok);
    tick(60);
    assert.ok(unit.job);
    runtime.ships.push({id:'danger',hostile:true,hull:10,position:player.position});
    tick(900);
    assert.ok(!unit.job);
    assert.equal(unit.state,'stowed');
    assert.equal(node.remaining,before);
});
