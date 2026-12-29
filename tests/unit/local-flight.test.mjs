import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Quaternion,Vector3,Group,Matrix4} from 'three';
import {LocalFlight} from '../../src/game/localFlight.js';
import {BlastPool,destructionPattern} from '../../src/game/explosionFx.js';
import {createStreakBurst,createArcBurst,createShockRing} from '../../src/game/impactFx.js';
import {HullFlashes} from '../../src/game/flightArt.js';
import {engineOutput} from '../../src/game/capitalEngineExhaust.js';
import {FrameTextureUploads} from '../../src/game/renderWork.js';
import {hangarApertures} from '../../src/game/stationTraffic.js';
import {LOCATIONS} from '../../src/game/data.js';

function flight(){
    const camera=new PerspectiveCamera(),shipMeshes=new Map(),sounds=[],shake=[];
    const rock={shape:'asteroid',x:0,y:0,z:-18,losRadius:75,box:{qx:0,qy:0,qz:0,qw:1},
        meshVerts:new Float32Array([-50,-50,0,50,-50,0,0,50,0]),meshIndices:new Uint16Array([0,1,2])};
    const field={sun:new Vector3(0,0,-1),starlit:true,ports:[LOCATIONS.helix]};
    const session={renderer:{camera,shipMeshes},save:{player:{}},audio:{play:id=>sounds.push(id)},
        kickCamera:value=>shake.push(value),gridObstacleList:[rock]};
    return {camera,session,light:new LocalFlight(field,()=>1),shake,sounds,shipMeshes};
}

test('terrain shadow and flyby use the triangle, ease in and reset during travel',()=>{
    const {camera,session,light,shake,sounds}=flight();
    const update=(drive='none')=>light.update(session,.08,150,drive);
    update();
    assert.ok(light.sunlight>.13 && light.sunlight<1);
    assert.ok(Math.abs(light.clearance-18)<.01);
    const dust=[];
    light.emit({dt:.08,phone:true,random:()=>.5,emitDust:p=>dust.push(p.clone())});
    assert.ok(dust.length && dust.every(p=>p.z>-18 && p.z<-10));
    for(let i=0;i<60;i++)update();
    assert.deepEqual(sounds,['slipstream']);assert.equal(shake.length,1);
    camera.position.set(45,0,0);
    update();
    assert.equal(light.target,1,'outside the triangle, inside its sphere');
    update('active');
    assert.equal(light.sunlight,1);assert.equal(light.wash,0);
    session.renderer.reducedHyperdriveMotion=true;
    camera.position.set(0,0,0);update();
    assert.equal(shake.length,1);
});

test('a fresh light sample drops departing ships and terrain without moving the camera',()=>{
    const {camera,session,light,shipMeshes}=flight();
    const rock=session.gridObstacleList[0], carrier=new Group();
    carrier.presentationActor={capitalClass:'frigate',hull:200,playerSensorAwareness:1};
    shipMeshes.set('escort',carrier);
    session.gridObstacleList.push({...rock,z:-300});
    light.collect(session,camera.position);
    assert.deepEqual(light.carriers,[carrier]);
    assert.deepEqual(light.casters,session.gridObstacleList);
    assert.deepEqual(light.surfaces,[rock]);
    carrier.visible=false;
    session.gridObstacleList.shift();
    light.collect(session,camera.position);
    assert.deepEqual(light.carriers,[]);
    assert.deepEqual(light.casters,session.gridObstacleList);
    assert.deepEqual(light.surfaces,[]);
    session.gridObstacleList.length=0;
    light.collect(session,camera.position);
    assert.equal(light.sample(camera.position),1);
});

test('a dark pilot cannot reveal their position by kicking up dust',()=>{
    const {light,shipMeshes,session}=flight();
    const craft=new Group();
    craft.presentationActor={dark:true,hull:20,playerSensorAwareness:1,velocity:[120,0,0]};
    shipMeshes.set('craft',craft);
    light.update(session,.1,0,'none');assert.equal(light.wake,false);
    craft.presentationActor.dark=false;
    light.update(session,.1,0,'none');assert.equal(light.wake,true);
    const mesh=new Group();mesh.position.z=-22;
    assert.equal(light.atHull(mesh,.1),1);
    mesh.position.z=0;
    for(let i=0;i<20;i++)light.atHull(mesh,.1);
    assert.ok(mesh.userData.localSun<.15);
});

test('hangar light crosses the sill and skips open pads and approach lanes',()=>{
    const {light}=flight(),spot={level:0};
    const door=hangarApertures('helix')[0];
    light.shieldWash(door.center.clone().addScaledVector(door.axis,100),spot);
    assert.equal(spot.level,0);
    light.shieldWash(door.center,spot);
    assert.equal(spot.level,12);assert.equal(spot.color,'#4cdfff');
    assert.equal(hangarApertures('haven').length,0);
});

test('aft and reactor hits follow the ship through a turn, with capital priority',()=>{
    const ship={rotation:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI/2).toArray(),position:[4,0,8]};
    const extent=[5,3,10];
    assert.equal(destructionPattern(ship,[18,0,8],extent,2),'breakup');
    assert.equal(destructionPattern(ship,[4,0,9],extent,2),'breach');
    assert.equal(destructionPattern(ship,[4,0,16],extent,2),'fireball');
    assert.equal(destructionPattern(ship,ship.position,extent,2),'fireball');
    ship.capitalClass='frigate';assert.equal(destructionPattern(ship,[18,0,8],extent,2),'chain');
});

test('recycled blasts reset momentum, hardware, delays and travelling reflections',()=>{
    const pool=new BlastPool(),scene=new Group(),lights=new HullFlashes();
    const options={variant:'chain',capital:.75,length:64,velocity:[3,0,0]};
    const a=pool.acquire([0,0,0],7,options),b=pool.acquire([0,0,0],7,options);
    assert.notEqual(a.object,b.object);
    const cloud=a.object.children[0].geometry.boundingSphere;
    const firstRadius=cloud.radius;
    assert.ok(firstRadius>=64*.76/7+15);
    scene.add(a.object);lights.add(a);a.update(.45);a.life-=.45;
    lights.update(new Matrix4());assert.ok(lights.uniform.value[0].z<-40);
    a.update(8);a.followObject=scene;a.presented=true;a.dispose();
    const next=pool.acquire([1,0,0],7,{...options,length:32,velocity:[6,0,0]});
    assert.equal(next,a);assert.equal(next.followObject,undefined);assert.equal(next.presented,false);
    assert.equal(next.life,next.maxLife);assert.ok(next.object.children.every(o=>o.visible));
    next.update(.5);assert.equal(next.object.position.x,4);
    assert.ok(Math.abs(next.centres[1][2]*7+32*.76)<.01);
    assert.ok(cloud.radius>=32*.76/7+15 && cloud.radius<firstRadius,'recompute bounds for the new keel');
    next.dispose();b.dispose();pool.dispose();assert.equal(pool.idle.length,0);
});

test('shader-driven effects stay visible at the edge until their farthest spark leaves the view',()=>{
    const spark=createStreakBurst({speedMax:120,drag:2.2,lifeMax:.42,width:.15,random:()=>.9999});
    const arc=createArcBurst({radius:5}),ring=createShockRing({radius:8});
    const pool=new BlastPool(),flak=pool.acquire([0,0,0],2,{variant:'flak'});
    for(const [mesh,extent] of [
        [spark.object,120*(1-Math.exp(-.42*2.2))/2.2+1.4*.15],
        [ring.object,8*Math.SQRT2],[arc.object,5*(1+Math.SQRT2*.32+.035)],
        [flak.object.children[0],56*(.28+.07*3.8+.45*Math.SQRT2)/2],
    ]){
        assert.ok(mesh.frustumCulled);
        assert.ok(mesh.geometry.boundingSphere.radius>=extent);
    }
    spark.dispose();arc.dispose();ring.dispose();flak.dispose();pool.dispose();
});

test('a turn under power raises exhaust without requiring a change of speed',()=>{
    const state={},ship={velocity:[0,0,-125],speed:125};
    const straight=engineOutput(state,ship,.06);
    ship.velocity=[25,0,-Math.sqrt(125**2-25**2)];
    assert.ok(engineOutput(state,ship,.06)>straight);
    ship.poweredDown=true;assert.equal(engineOutput(state,ship,.06),0);
});

test('sustained slow frames spread uploads out while allowing forward progress',async()=>{
    const callbacks=[],queue=new FrameTextureUploads(cb=>{callbacks.push(cb);return callbacks.length;});
    for(let i=0;i<120;i++)queue.observe(.05);
    assert.ok(queue.sliceMs<1);
    let completed=0,frames=0;
    const pending=Array.from({length:3},()=>queue.enqueue(()=>completed++,()=>false));
    while(callbacks.length && frames<20){callbacks.shift()();frames++;}
    assert.equal(completed,3);assert.ok(frames>3&&frames<=9);
    await Promise.all(pending);
    for(let i=0;i<300;i++)queue.observe(1/30);
    assert.ok(queue.sliceMs>2.4);
});
