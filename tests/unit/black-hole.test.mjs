import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createBlackHole,updateBlackHole} from '../../src/game/blackHole.js';

test('Acheron disk stays in system coordinates and only lenses the visible sky',()=>{
    const mesh=createBlackHole(), camera=new THREE.PerspectiveCamera(60,1,.1,2e6);
    const flight={blackHole:mesh,camera,viewFrustum:new THREE.Frustum(),skyTime:8,
        galacticBandMaterial:{map:{version:1}},blackHoleSky:{version:1}};
    mesh.updateMatrixWorld();
    const transform=mesh.matrixWorld.clone();
    const point=(target)=>{
        camera.lookAt(target);
        camera.updateMatrixWorld();
        flight.viewFrustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
        return updateBlackHole(flight);
    };
    assert.equal(point(mesh.position),true);
    const eye=mesh.material.uniforms.eye.value.clone();
    camera.position.y+=20000;
    assert.equal(point(mesh.position),true);
    assert.ok(eye.distanceTo(mesh.material.uniforms.eye.value)>1);
    assert.ok(mesh.matrixWorld.equals(transform));
    flight.skyTime=12;
    assert.equal(point(camera.position.clone().multiplyScalar(2).sub(mesh.position)),false);
    assert.equal(mesh.material.uniforms.clock.value,8);
    mesh.visible=false;
    assert.equal(point(mesh.position),false);
});
