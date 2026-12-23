import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {finishHull,HullFlashes} from '../../src/game/flightArt.js';
import {createShipExplosion} from '../../src/game/explosionFx.js';

test('blast reflections track the wreck and camera, fade and release both slots',()=>{
    const scene=new THREE.Scene(), flashes=new HullFlashes();
    const [a,b,c]=[1,2,3].map(x=>createShipExplosion([x,2,-14],1.6,{seed:x,capital:x===2?1:0}));
    for(const burst of [a,b,c]){scene.add(burst.object);flashes.add(burst);}
    const view=new THREE.Matrix4().makeTranslation(-3,4,0);
    flashes.update(view);
    const [first,second]=flashes.uniform.value;
    assert.deepEqual(first.toArray(),[-2,6,-14,1]);
    assert.deepEqual(second.toArray(),[-1,6,-14,1]);
    a.object.position.y+=2;
    a.life-=1;b.life-=1;
    flashes.update(view.identity());
    assert.deepEqual(first.toArray().slice(0,3),[1,4,-14]);
    assert.ok(first.w>0 && first.w<1);
    assert.equal(second.w,1,'capital blast holds its light longer');
    a.life-=.4;
    b.object.removeFromParent();
    flashes.update(view);
    assert.equal(first.w+second.w,0);
    flashes.add(c);
    flashes.update(view);
    assert.deepEqual(first.toArray(),[3,2,-14,1]);
    flashes.clear();
    assert.equal(first.w,0);
    assert.deepEqual(flashes.sources,[null,null]);
    for(const burst of [a,b,c])burst.dispose();
});

test('hull shading keeps custom paint and safe normals and skips glass',()=>{
    const flashes=new HullFlashes(),mat=new THREE.MeshStandardMaterial({normalMap:new THREE.Texture()});
    const glass=new THREE.MeshStandardMaterial({transparent:true}),display=mat.clone();
    const hook=glass.onBeforeCompile;
    mat.onBeforeCompile=shader=>{shader.uniforms.livery={value:42};};
    finishHull(glass,flashes);
    assert.equal(glass.onBeforeCompile,hook);
    finishHull(mat,flashes);
    const key=mat.customProgramCacheKey();
    finishHull(mat,flashes);
    assert.equal(mat.customProgramCacheKey(),key);
    const compile=m=>{
        const s={...THREE.ShaderLib.standard,uniforms:{}};
        m.onBeforeCompile(s);
        return s;
    };
    const flight=compile(mat);
    assert.equal(flight.uniforms.livery.value,42);
    assert.equal(flight.uniforms.hullFlash,flashes.uniform);
    assert.match(flight.fragmentShader,/mappedLength/);
    finishHull(display);
    const dock=compile(display);
    assert.equal(dock.uniforms.hullFlash,undefined);
    assert.match(dock.fragmentShader,/paintBand/);
    assert.notEqual(display.customProgramCacheKey(),key);
    mat.normalMap.dispose();
    for(const m of [mat,display,glass])m.dispose();
});
