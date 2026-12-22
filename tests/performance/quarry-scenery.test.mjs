import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LOCATIONS, sunPositionForSystem } from '../../src/game/data.js';
import { createQuarryScenery } from '../../src/game/locations/quarryScenery.js';
import { SpaceRenderer } from '../../src/game/render.js';
import { generateRegionalAsteroidField, getAsteroidBaseMeshes } from '../../src/game/worldData.js';

test('gate and ready-room preparation reuse the same quarry bake even on an early crossing', async () => {
    const renderer=Object.assign(Object.create(SpaceRenderer.prototype),{locationMeshes:new Map(),regionalFields:new Map()});
    for (const id of ['kestrel-gap:outer-fork','ember-drift:kiln']) {
        const location=LOCATIONS[id], system=location.systemId;
        const gate=Object.values(LOCATIONS).find(g=>g.destinationSystemId===system);
        const sun=sunPositionForSystem(system), nodes=generateRegionalAsteroidField(4242,id);
        const before=structuredClone(nodes);
        renderer.regionalFields.set(id,nodes);
        renderer.prepareDestination(gate.position,gate);
        const ready=renderer.warmQuarrySystem(system);
        assert.ok(ready instanceof Promise);
        renderer.setArmedJumpPoint(gate.id);
        assert.equal(renderer.warmQuarrySystem(system),ready,'one job for the same approach');
        await ready;
        const staged=createQuarryScenery(location,nodes,sun);
        const partial=renderer.warmQuarrySystem(system);
        const immediate=createQuarryScenery(location,nodes,sun);
        await partial;
        assert.deepEqual(nodes,before);
        assert.equal(staged.details.length,2);
        assert.ok(staged.details[0].isInstancedMesh);
        assert.ok(staged.details[1].isPoints);
        assert.equal(staged.material.quarryAir.format,THREE.RGFormat);
        assert.ok(staged.material.quarryAir.image.data.byteLength<=110000);
        for(const key of ['quarryTile','quarryAir','quarrySunMap']) {
            const map=staged.material[key];
            assert.notEqual(map,immediate.material[key]);
            assert.deepEqual(map.image.data,immediate.material[key].image.data);
        }
        renderer.locationMeshes.set(id,new THREE.Group());
        assert.equal(renderer.warmQuarrySystem(system),undefined,'resident sites need no preparation');
    }
});

test('retiring a regional belt releases its instances without invalidating shared Shardbelt geometry', () => {
    const renderer=Object.create(SpaceRenderer.prototype);
    const geometry=getAsteroidBaseMeshes()[0].geometry;
    const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial(),1);
    let disposed=0,instances=0;
    const track=()=>disposed++;
    geometry.addEventListener('dispose',track);
    mesh.addEventListener('dispose',()=>instances++);
    renderer.disposeObject(mesh);
    geometry.removeEventListener('dispose',track);
    assert.equal(instances,1);
    assert.equal(disposed,0);
});
