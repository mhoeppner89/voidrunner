import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { LOCATIONS } from '../../src/game/data.js';
import { SpaceRenderer } from '../../src/game/render.js';
import { ChartedSurface } from '../../src/game/marchScenery.js';
import { finishStartupWork } from '../../src/game/startupWork.js';

const gateTo=system=>Object.values(LOCATIONS).find(g=>g.destinationSystemId===system && !g.discoveryRouteId);
const makeRenderer=()=>Object.assign(Object.create(SpaceRenderer.prototype),{
    locationMeshes:new Map(),locationRoot:new Group(),sunDirection:new Vector3(1,0,0),atmosphereShells:[]
});

test('one gate approach prepares the giant for the first frame and reuses a resident map',async()=>{
    const r=makeRenderer(),gate=gateTo('crosswind'),id='crosswind:bale';
    r.prepareDestination(gate.position,gate);
    const ready=r.chartedSurfacesReady;
    r.setArmedJumpPoint(gate.id);
    assert.equal(r.chartedSurfacesReady,ready);
    await ready;
    assert.equal(r.locationMeshes.size,0,'no scenery is added to the departing system');
    const surface=r.gatePortraits.surfaces.get(id);
    assert.ok(surface.map?.isDataTexture);
    r.setArmedJumpPoint(); // crossing clears the armed gate before placing the new system
    r.createGenericLocation(id);
    assert.equal(r.worldSurfaceMaterials.get(id).map,surface.map);
    assert.equal(r.chartedSurfacesReady,ready,'no second bake at the crossing');
    r.gatePortraits=undefined;
    r.prepareDestination(gate.position,gate);
    assert.equal(r.gatePortraits,undefined);
});

test('a change of course drops unused work and an early crossing resumes the same rows',async()=>{
    const r=makeRenderer(),gate=gateTo('redwake'),id='redwake:carmine';
    r.warmGatePortraits('farwatch');
    const dropped=r.gatePortraits;
    assert.equal(dropped.surfaces.size,2);
    r.setArmedJumpPoint(gate.id);
    const selected=r.gatePortraits.surfaces.get(id);
    const first=selected.prepare(()=>false);
    assert.equal(first.next().done,false);
    first.return();
    r.createGenericLocation(id);
    r.gatePortraits=undefined;
    await r.chartedSurfacesReady;
    for(const surface of dropped.surfaces.values())assert.equal(surface.map,undefined);
    const actual=r.worldSurfaceMaterials.get(id).map;
    assert.equal(actual,selected.map);
    const normal=new ChartedSurface(LOCATIONS[id]);
    finishStartupWork(normal.prepare(()=>false));
    assert.deepEqual(actual.image.data,normal.map.image.data);
    assert.equal(selected.work,undefined);
});
