import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Vector3} from 'three';
import {LOCATIONS} from '../../src/game/data.js';
import {beaconKind, relayAttitude} from '../../src/game/beaconLayout.js';
import {flashStrength} from '../../src/game/beacons.js';
import {marchSiteObstacles, siteFixtureMesh} from '../../src/game/marchSiteFixtures.js';
import {combatWreckNode} from '../../src/game/careerLoot.js';

test('one beacon atlas and one draw per fixed body or dish stay within the mobile budgets', async () => {
    const glb = await readFile(new URL('../../assets/models/props/beacons.glb',import.meta.url));
    const scene = JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
    assert.equal(scene.images.length,1);
    const triangles = name => {
        const mesh = scene.meshes.find(m => m.name === name);
        assert.equal(mesh.primitives.length,1);
        return scene.accessors[mesh.primitives[0].indices].count/3;
    };
    for (const [body,dish] of [['Nav'],['Relay','Dish'],['OldRelay','OldDish'],['Pod'],['Recorder']]) {
        const count = triangles(body) + (dish ? triangles(dish) : 0);
        assert.ok(count > 0 && count <= (body === 'Recorder' ? 600 : 1500),body);
    }
});

test('the relay yoke points at the closest physical gate, skipping the nearer unmarked passage', () => {
    const site = LOCATIONS['sidereal:timing-buoy-one'];
    const direction = new Vector3(0,1,0).applyAxisAngle(new Vector3(1,0,0),.32).applyQuaternion(relayAttitude(site));
    const nearest = new Vector3(...LOCATIONS['sidereal--wardstone-point'].position).sub(new Vector3(...site.position)).normalize();
    assert.ok(direction.dot(nearest) > .99999);
    assert.equal(relayAttitude({...site,systemId:'empty'}),undefined);
});

test('the solid targets move to the lock, while navigation marks and the chapter buoy stay clear', () => {
    for (const [id,kind,solid] of [
        ['meridian:old-relay','OldRelay',false],['crosswind:turntable','Nav',false],
        ['kestrel-gap:distress-relay-1','Pod',false], ['harrowbank:instrument-pod','Pod',true],
        ['sidereal:timing-buoy-one','Relay',true],['triskel:sample-buoy','Relay',true],
    ]) {
        const site = LOCATIONS[id];
        assert.equal(beaconKind(id),kind);
        const obstacles = marchSiteObstacles(site.systemId);
        assert.equal(obstacles.some(o => o.x===site.position[0] && o.y===site.position[1] && o.z===site.position[2]),solid,id);
    }
});

test('lamp rhythms distinguish navigation, working and failed relays, and rescue hardware', () => {
    const flashes = (kind,seconds) => {
        const starts = [];
        for (let i=0;i<seconds*100;i++)
            if (!flashStrength(kind,i/100) && flashStrength(kind,(i+1)/100)) starts.push(i);
        return starts;
    };
    assert.deepEqual(flashes('Nav',3),[0,150]);
    assert.deepEqual(flashes('Pod',4),[0,21,200,221]);
    assert.deepEqual(flashes('Relay',3.6),[0,75]);
    assert.equal(flashes('OldRelay',7.7).length,4);
    assert.ok(flashStrength('OldRelay',.05)<flashStrength('Relay',.05));
});

test('only the recorder call changes the appearance of a derelict drop', () => {
    const record = {id:'wreck-distress-7',distressEventId:'7',contents:[{kind:'cargo',commodity:'medicine',quantity:1}]};
    assert.equal(combatWreckNode(record,{id:'7',variant:'recorder'}).flightRecorder,true);
    assert.equal(combatWreckNode(record,{id:'7',variant:'wreck'}).flightRecorder,false);
    assert.equal(combatWreckNode(record,{id:'8',variant:'recorder'}).flightRecorder,false);
});

test('empty navigation fixes keep their chart records without scenery boxes or collision surfaces', () => {
    const scenery = [
        'acheron:inner-accretion-disk','acheron:work-crownfall-workface','argent:ingot-turn',
        'boreal:whitewater-ascent','braidwater:transfer-plane','bulwark:aurora-line',
        'crosswind:turntable','crownlight:pale-steps','harrowbank:dead-straight',
        'horizon-drift:far-transfer','ironlock:truce-gap','keelworks:tenon-reserve',
        'meridian:inspection-lane','morrow:dusk-gardens','pale-ring:outer-transect',
        'redwake:loading-ledge','ringflame:coldtrap-seam','serein:white-eye',
        'slatefall:work-grey-chute-workface','spindle:bonded-neck','tripoint:receiving-arms',
        'verdant:mirror-arc','vireo:shoal-transfer','wardline:civil-handoff',
        'wardstone:last-baseline','watchfire:stoneblind',
    ];
    const boxes = id => marchSiteObstacles(LOCATIONS[id].systemId).filter(o=>o.id.startsWith(id+'-fixture-'));
    for (const id of scenery) {
        assert.equal(LOCATIONS[id].kind,'waypoint',id);
        assert.equal(siteFixtureMesh(id),undefined,id);
        assert.equal(boxes(id).length,0,id);
    }
    // A survey and a warrant can promote these quiet sites. Their authored
    // fixtures must keep the same meshes and matching collision boxes.
    for (const [id,count] of [['lumen:ferry-crossing',6],['thalassa:cold-shelf',30],['anvil:hammer-scar',16]]) {
        const mesh=siteFixtureMesh(id);
        assert.equal(mesh.children.reduce((sum,m)=>sum+m.count,0),count,id);
        assert.equal(boxes(id).length,count,id);
    }
});
