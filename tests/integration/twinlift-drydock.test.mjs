import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../../vendor/three.module.min.js';
import { fieldWorld } from '../helpers/field-world.mjs';
import { DRYDOCK } from '../../src/game/locations/drydockLayout.js';
import { advanceDock } from '../../src/game/locations/drydock.js';
import { advanceFieldRoadmap, planCombatRoute, corridorClear } from '../../src/game/fieldRoadmap.js';
import { LOCATIONS } from '../../src/game/data.js';

test('Twinlift lattice openings and moving plates use physical firing lines', () => {
    const s = fieldWorld();
    s.stageArenaSite('twinlift-drydock');
    const center = new Vector3(...LOCATIONS[DRYDOCK].position);
    const at = (x,y,z) => new Vector3(x,y,z).add(center);
    assert.ok(s.firstObstacleHitInfo(at(380,-12,0),at(250,-12,0)), 'catwalk stops the round');
    assert.ok(!s.firstObstacleHitInfo(at(380,85,0),at(250,85,0)), 'adjacent bay passes it');
    const plate = s.drydock.moving[0].at(-1);
    const a = new Vector3(plate.x-100,plate.y,plate.z), b = a.clone();
    b.x += 200;
    assert.equal(s.firstObstacleHitInfo(a,b)?.obstacle,plate);
    for (let i=0;i<32*60;i++) {
        advanceDock(s,1/60);
        s.save.world.time += 1/60;
    }
    assert.ok(!s.firstObstacleHitInfo(a,b), 'plate clears its old crossing');
    a.z=b.z=plate.z;
    assert.equal(s.firstObstacleHitInfo(a,b)?.obstacle,plate, 'new crossing is solid');

    while (!s.fieldRoadmap.ready) advanceFieldRoadmap(s,20);
    const start=at(-510,25,-280), target=at(0,25,215);
    const route=planCombatRoute(s,{id:'patrol'},start,target,110);
    assert.ok(route?.length);
    let previous=start;
    for(const point of route){
        const next=new Vector3(...point);
        assert.ok(corridorClear(s,previous,next));
        previous=next;
    }
    assert.ok(previous.distanceTo(target)<=110);
});

test('the construction berth issues each career salvage pallet once', () => {
    const s=fieldWorld();
    s.arena=undefined;
    s.save.player.systemId='keelworks';
    s.save.player.position=[...LOCATIONS[DRYDOCK].position];
    s.updateActiveInstance(true);
    assert.equal(s.activeInstanceId,DRYDOCK);
    const pallets=s.wreckNodes.filter(n=>n.instanceId===DRYDOCK);
    assert.equal(pallets.length,2);
    delete s.save.world.combatWrecks[pallets[0].id];
    s.wreckNodes.splice(s.wreckNodes.indexOf(pallets[0]),1);
    s.updateActiveInstance(true);
    assert.equal(s.wreckNodes.filter(n=>n.instanceId===DRYDOCK).length,1);
});
