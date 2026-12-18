import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {SpaceRenderer} from '../../src/game/render.js';

test('both approaches cross the visible opening and reject the surrounding frame',()=>{
    const gate=LOCATIONS['verge-meridian-point'];
    const normal=new THREE.Vector3(...gate.position).normalize();
    const tangent=new THREE.Vector3().crossVectors(normal,new THREE.Vector3(0,1,0)).normalize();
    for(const side of [-1,1])for(const [radial,expected] of [[0,true],[0.50,true],[0.53,false]]){
        const {session,save}=tutorialFixture('complete');save.player.systemId=gate.systemId;
        session.armedJumpPointId=gate.id;session.setHyperdriveStatus=()=>{};
        const base=new THREE.Vector3(...gate.position).addScaledVector(tangent,gate.radius*radial);
        save.player.prevPosition=base.clone().addScaledVector(normal,side*10).toArray();
        const after=base.clone().addScaledVector(normal,-side*10);
        session.beginGalaxyGateTransition=(point,sign)=>point===gate && sign===-side;
        assert.equal(session.checkArmedGalaxyGateCrossing(after),expected,`side=${side}, radius=${radial}`);
    }
});

test('the wormhole fits the clear aperture and faces its gameplay crossing axis',()=>{
    const renderer=Object.create(SpaceRenderer.prototype);
    renderer.jumpPointVisuals=[];renderer.radialTexture=()=>new THREE.Texture();
    const gate=LOCATIONS['verge-meridian-point'];
    const root=renderer.createJumpPointVisual(gate.id,gate,new THREE.Color(gate.accent),new THREE.Color(gate.secondary),()=>0.5);
    const visual=renderer.jumpPointVisuals[0];
    assert.ok(root.getObjectByName('jump-gate-structure'));
    assert.equal(visual.portal.geometry.type,'SphereGeometry');
    assert.equal(visual.portal.geometry.parameters.radius,.515*gate.radius);
    assert.equal(visual.portal.material.depthWrite,false);
    assert.equal(visual.portal.raycast(),undefined);
    const forward=new THREE.Vector3(0,0,1).applyQuaternion(root.quaternion);
    assert.ok(forward.distanceTo(new THREE.Vector3(...gate.position).normalize())<1e-9);
});

test('the first destination draw runs under full tunnel cover even on a six-step frame',async()=>{
    const {createWormhole,updateWormholes}=await import('../../src/game/wormhole.js');
    const from=LOCATIONS['verge-meridian-point'],to=LOCATIONS[from.destinationLocationId];
    const renderer=Object.create(SpaceRenderer.prototype),draws=[];
    const jump={fromLocationId:from.id,toSystemId:to.systemId,swapAt:2};
    const targets=new Map([from,to].map(gate=>[gate.systemId,{texture:new THREE.CubeTexture()}]));
    Object.assign(renderer,{systemId:from.systemId,gateJump:jump,gateTunnel:createWormhole(),jumpPointVisuals:[],
        gateSkies:{current:id=>targets.has(id),targets},skyTime:9,scene:new THREE.Scene(),
        camera:new THREE.PerspectiveCamera(70,16/9,.1,1e6),locationMeshes:new Map(),locationRoot:new THREE.Group(),
        radialTexture:()=>new THREE.Texture(),renderer:{autoClear:true,clearDepth(){},render:object=>draws.push(object)}});
    renderer.createGenericLocation(from.id);
    renderer.camera.position.fromArray(from.position);
    renderer.camera.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1),renderer.camera.position.clone().normalize());
    const frame=seconds=>{
        renderer.hyperdriveFxProgress=seconds/3.5;
        updateWormholes(renderer,jump);
        renderer.drawFlightScene();
        return renderer.gateTunnel.material.uniforms.state.value.w;
    };
    assert.equal(frame(1.99),1);
    const {front,rear}=renderer.passage;
    assert.equal(front.visual.landmark.parent,renderer.locationMeshes.get(to.id));
    assert.equal(rear.visual.landmark.parent,renderer.locationMeshes.get(from.id));
    renderer.systemId=to.systemId;
    renderer.camera.position.fromArray(to.position);
    renderer.camera.quaternion.copy(front.frame);
    assert.equal(frame(2.09),1);
    assert.deepEqual(draws,[renderer.gateTunnel,front.scene,renderer.scene,front.scene]);
    renderer.camera.rotateY(Math.PI);
    frame(2.1);
    assert.equal(draws.at(-1),rear.scene,'the rear mouth comes into view looking aft');
    renderer.camera.quaternion.copy(front.frame);
    assert.equal(front.visual.frame.visible,true);
    assert.equal(renderer.renderer.autoClear,true);
    assert.ok(frame(2.25)<1);
    frame(2.4-1e-7);
    assert.ok(front.camera.position.distanceTo(renderer.camera.position)<.001);
    assert.ok(front.camera.quaternion.angleTo(renderer.camera.quaternion)<1e-6);
    frame(2.41);
    assert.equal(renderer.gateTunnel.visible,false);
});

test('both mouth cameras match their own gate on every charted route, entering either face',async()=>{
    const {createWormhole,updateWormholes}=await import('../../src/game/wormhole.js');
    const {gateExitDistance}=await import('../../src/game/jumpArrival.js');
    const camera=new THREE.PerspectiveCamera(70,844/390,.08,2e6),nose=new THREE.Vector3(0,0,-1);
    const targets=new Map();
    const flight=Object.assign(Object.create(SpaceRenderer.prototype),{
        gateTunnel:createWormhole(),gateSkies:{current:id=>targets.has(id),targets},skyTime:8,
        camera,jumpPointVisuals:[],locationMeshes:new Map(),locationRoot:new THREE.Group(),scene:new THREE.Scene(),
        radialTexture:()=>new THREE.Texture(),
    });
    for(const gate of Object.values(LOCATIONS)){
        if(gate.kind!=='jump-point'||gate.discoveryRouteId)continue;
        const exit=LOCATIONS[gate.destinationLocationId];
        assert.equal(exit.destinationLocationId,gate.id);
        for(const point of [gate,exit]){
            if(!targets.has(point.systemId))targets.set(point.systemId,{texture:new THREE.CubeTexture()});
        }
        for(const entrySign of [-1,1]){
            flight.systemId=gate.systemId;
            camera.position.fromArray(gate.position);
            camera.quaternion.setFromUnitVectors(nose,camera.position.clone().normalize().multiplyScalar(entrySign));
            camera.rotateZ(.37);camera.rotateY(.24);camera.translateX(90);
            const jump={swapAt:2,fromLocationId:gate.id,entrySign,entryRotation:camera.quaternion.toArray()};
            const frame=t=>{flight.hyperdriveFxProgress=t/3.5;updateWormholes(flight,jump,exit.id);};
            frame(0);
            const {front,rear}=flight.passage;
            assert.equal(rear.visual.id,gate.id);assert.equal(front.visual.id,exit.id);
            assert.ok(rear.camera.position.distanceTo(camera.position)<1e-5);
            assert.ok(rear.camera.quaternion.angleTo(camera.quaternion)<1e-6);
            frame(2-1e-8);
            const before=front.camera.position.clone(),orientation=front.camera.quaternion.clone();
            flight.systemId=exit.systemId;
            camera.position.fromArray(exit.position);
            camera.quaternion.setFromUnitVectors(nose,camera.position.clone().normalize().negate());
            frame(2);
            assert.ok(before.distanceTo(front.camera.position)<.001);
            assert.ok(orientation.angleTo(front.camera.quaternion)<1e-6);
            camera.translateZ(-gateExitDistance(2.4));
            frame(2.4-1e-8);
            assert.ok(front.camera.position.distanceTo(camera.position)<.001);
            assert.ok(front.camera.quaternion.angleTo(camera.quaternion)<1e-6);
            assert.ok(front.camera.projectionMatrix.equals(camera.projectionMatrix));
            frame(2.41);
            assert.equal(front.visual.portal.material.uniforms.destination.value,targets.get(gate.systemId).texture);
            assert.equal(front.visual.portal.visible,true);
        }
    }
});
