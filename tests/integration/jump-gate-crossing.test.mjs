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
        session.beginGalaxyGateTransition=point=>point===gate;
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
        renderer:{render:object=>draws.push(object)}});
    const frame=seconds=>{
        renderer.hyperdriveFxProgress=seconds/3.5;
        updateWormholes(renderer,jump);
        renderer.drawFlightScene();
        return renderer.gateTunnel.material.uniforms.state.value.w;
    };
    assert.equal(frame(1.99),1);
    renderer.systemId=to.systemId;
    assert.equal(frame(2.09),1);
    assert.deepEqual(draws,[renderer.gateTunnel,renderer.scene]);
    assert.ok(frame(2.25)<1);
    frame(2.41);
    assert.equal(renderer.gateTunnel.visible,false);
});
