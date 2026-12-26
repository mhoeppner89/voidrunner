import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FlightLighting,fighterLight} from '../../src/game/flightLighting.js';
import {finishHull,lightHullPaint,HullFlashes} from '../../src/game/flightArt.js';
import {LOCATIONS} from '../../src/game/data.js';
import {SYSTEMS} from '../../src/game/galaxy.js';
import {SENSOR_TRACK_THRESHOLD} from '../../src/game/sensors.js';

test('Azure casts a continuous shadow aligned with the actual solar disk, independently for each observer',()=>{
    const field=new FlightLighting('helios-verge'),planet=LOCATIONS.azure;
    const eye=new THREE.Vector3(...planet.position);
    const side=field.sun.clone().cross(new THREE.Vector3(0,1,0)).normalize();
    assert.equal(field.lightAt(eye.addScaledVector(field.sun,26000)),1);
    eye.addScaledVector(field.sun,-82000);
    assert.equal(field.lightAt(eye),0);
    const limb=eye.clone().addScaledVector(side,planet.radius);
    assert.ok(Math.abs(field.lightAt(limb)-.5)<.001);
    let previous=0;
    for(let i=-100;i<=100;i++){
        const day=field.lightAt(limb.clone().addScaledVector(side,field.slope*560*i));
        assert.ok(day>=previous && day-previous<.015);
        previous=day;
    }
    assert.ok(previous>.999);
    assert.equal(field.lightAt(eye),0,'sampling a second ship must not move the first');
    assert.equal(new FlightLighting('acheron').lightAt(eye),1);
});

test('distant moons can only produce an annular eclipse and surface pads never cast shadows',()=>{
    const field=new FlightLighting('crosswind');
    const moon=field.bodies.find(b=>b.bodyKind==='rocky-moon');
    const centre=new THREE.Vector3(...moon.position);
    field.bodies=[moon];
    assert.ok(Math.abs(field.lightAt(centre.addScaledVector(field.sun,-2*moon.radius/field.slope))-.75)<.00001);
    const redwake=new FlightLighting('redwake'),blackglass=LOCATIONS.blackglass;
    assert.equal(redwake.bodies.find(b=>b.id==='blackglass').radius,blackglass.radius*.82);
    assert.equal(redwake.lightAt(new THREE.Vector3(...blackglass.position).addScaledVector(redwake.sun,-10000)),0);
    for(const id of Object.keys(SYSTEMS)){
        const system=new FlightLighting(id);
        assert.ok(Number.isFinite(system.slope));
        for(const site of system.bodies)assert.ok(site.radius>0 && !site.surfaceHostId && site.systemId===id);
    }
});

test('fighter reflections need clear tracking, real banking and permission for motion',()=>{
    const field=new FlightLighting('helios-verge'),mesh=new THREE.Group(),eye=new THREE.Vector3(0,0,280);
    const ship={playerSensorAwareness:SENSOR_TRACK_THRESHOLD};
    field.sun.set(0,0,1);
    const step=(theta,motion=true)=>{
        mesh.rotation.x=theta;
        fighterLight(mesh,ship,eye,field,1/60,motion);
        return mesh.userData;
    };
    assert.equal(step(Math.PI/2).glint,0);
    for(let i=0;i<100;i++)assert.equal(step(Math.PI/2).glint,0);
    step(1.05);step(1.32);
    for(let i=0;i<5;i++)step(1.43);
    assert.ok(mesh.userData.glint>.9);
    assert.equal(step(1.43,false).glint,0);
    for(const key of ['dark','derelict','poweredDown']){
        ship[key]=true;
        assert.equal(step(1.2).readability,0);
        assert.equal(step(1.4).glint,0);
        ship[key]=false;
    }
    ship.playerSensorAwareness-=.001;
    assert.equal(step(1).readability,0);
    ship.playerSensorAwareness=1;
    mesh.userData.cloudCoverage=0;
    assert.equal(step(1.2).readability,0);
    mesh.userData.cloudCoverage=1;
    for(const distance of [25,1000]){
        eye.z=distance;
        assert.equal(step(1.3).readability,0);
    }
});

test('a shadowed ship cannot transmit its illumination to a clone of the same paint',()=>{
    const paint=new THREE.MeshStandardMaterial(),flashes=new HullFlashes();
    finishHull(paint,flashes);
    lightHullPaint(paint,.02,.72,.35);
    const clone=paint.clone();
    clone.onBeforeCompile=paint.onBeforeCompile;
    function compile(material){
        const shader={...THREE.ShaderLib.standard,uniforms:{}};
        material.onBeforeCompile(shader);
        return shader.uniforms.hullLight;
    }
    const a=compile(paint),b=compile(clone);
    assert.deepEqual(a.value.toArray(),[.02,.72,.35]);
    assert.deepEqual(b.value.toArray(),[1,0,0]);
    lightHullPaint(clone,.5,1,0);
    assert.equal(b.value.x,.5);
    assert.equal(a.value.x,.02);
});

test('local reflections respond to nearby ships, stations and decaying blasts without revealing dark traffic',()=>{
    const field=new FlightLighting('helios-verge'),ship=new THREE.Group();
    const view={camera:new THREE.PerspectiveCamera(),shipMeshes:new Map([['a',ship]]),hullFlashes:new HullFlashes()};
    ship.presentationActor={hull:40,role:'trader',playerSensorAwareness:1};
    ship.position.set(13,0,-36);
    field.sampleCockpit(view);
    assert.ok(field.traffic.level>0 && field.traffic.x>0);
    assert.equal(field.bounce.level,0);
    ship.presentationActor.dark=true;
    const p=view.hullFlashes.uniform.value[1];
    p.set(-20,11,-45,1);
    const eye=view.camera.position.fromArray(LOCATIONS.helix.position);eye.z+=900;
    field.sampleCockpit(view);
    assert.ok(field.bounce.level>0 && field.bounce.color===LOCATIONS.helix.accent);
    assert.equal(field.traffic.level,0);
    assert.ok(field.blast.level>0 && field.blast.x<0 && field.blast.y>0);
    p.w=0;
    field.sampleCockpit(view);
    assert.equal(field.blast.level,0);
});
