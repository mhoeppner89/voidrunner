import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addStationActivity,updateStationActivity} from '../../src/game/stationActivity.js';
import {STATION_TEMPLATES} from '../../src/game/stationTemplates.js';
import {STATION_DOCKS} from '../../src/game/stationDocks.js';
import {freezeStaticTransforms} from '../../src/game/renderWork.js';
import {engineOutput} from '../../src/game/capitalEngineExhaust.js';
import {stationApproach,reserveStationDock,updateStationDock} from '../../src/game/stationTraffic.js';

test('traffic radar keeps rotating on frozen station models and all NPC decks have a guide',()=>{
    for (const id of [...Object.keys(STATION_DOCKS),...Object.keys(STATION_TEMPLATES)]) {
        const station = new THREE.Group();
        const activity = addStationActivity(station,id);
        freezeStaticTransforms(station);
        assert.equal(activity.lanes.length,STATION_DOCKS[id]?.lanes.length ?? STATION_TEMPLATES[id].bays.length-1,id);
        const {rotor} = activity.radar;
        const before = rotor.matrix.clone();
        const mast = rotor.parent.matrix.clone();
        updateStationActivity(activity,2);
        assert.equal(rotor.matrix.equals(before),false,id);
        assert.ok(rotor.parent.matrix.equals(mast),id);
    }
});

test('only the occupied bay scans, then returns its equipment during pushback with main engines off',()=>{
    const activity=addStationActivity(new THREE.Group(),'generic-trade-port');
    const stationDock={id:'march-crosswind-exchange',lane:1,phase:'docked'};
    const ship={stationDock,velocity:[0,0,20]};
    const meshes=new Map([['visitor',{presentationActor:ship}]]);
    for(let i=1;i<=60;i++)updateStationActivity(activity,i/10,meshes,stationDock.id);
    assert.deepEqual(activity.lanes.map(lane=>lane.position),[0,1,0,0,0]);
    const drive={};
    for(const phase of ['launch','outbound','turnout']){
        stationDock.phase=phase;
        assert.equal(engineOutput(drive,ship,.1),0);
    }
    for(let i=61;i<=120;i++)updateStationActivity(activity,i/10,meshes,stationDock.id);
    assert.equal(activity.lanes[1].position,0);
    stationDock.phase='clearing';
    assert.ok(engineOutput(drive,ship,.1)>0);
});

test('traders face each long exterior approach before accelerating toward a far-side berth',()=>{
    const id='march-crosswind-exchange';
    const ship={hull:100,stationTrafficLane:3,position:[...stationApproach(id)],velocity:[0,0,0],rotation:[0,0,0,1]};
    const session={ships:[ship],save:{world:{time:0}},npcHullExtents:()=>[3,2,5]};
    assert.ok(reserveStationDock(session,ship,id));
    let samples=0;
    for(let i=0;i<2000;i++){
        updateStationDock(session,ship,.05);
        if(ship.stationDock.phase!=='inbound')break;
        const velocity=new THREE.Vector3(...ship.velocity);
        if(velocity.length()<25)continue;
        const nose=new THREE.Vector3(0,0,-1).applyQuaternion(new THREE.Quaternion(...ship.rotation));
        assert.ok(nose.dot(velocity.normalize())>.93);
        samples++;
    }
    assert.ok(samples>100);
});
