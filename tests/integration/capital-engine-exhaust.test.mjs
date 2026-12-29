import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as THREE from '../../vendor/three.module.min.js';
import {engineOutput,createCapitalEngineExhaust,updateCapitalEngineExhaust,capitalExhaustLayout} from '../../src/game/capitalEngineExhaust.js';
import {CRUISER_MOUNTS} from '../../src/game/cruiserModelData.js';
import {FRIGATE_MOUNTS,FRIGATE_ENGINE_MOUNTS} from '../../src/game/frigateMounts.js';
import {SpaceRenderer,GLB_SHIP_CONFIG} from '../../src/game/render.js';

test('each cruiser and frigate drive has its own correctly sized exhaust and damage state',()=>{
 for(const [variant,mounts,count] of [['concord-cruiser',CRUISER_MOUNTS,4],['concord-frigate',FRIGATE_MOUNTS,3]]){
  const root=createCapitalEngineExhaust(variant),layout=capitalExhaustLayout(variant),ship={capitalMountHull:mounts.map(m=>m.hull),velocity:[0,0,0],speed:18};assert.equal(root.children.length,count);assert.equal(root.material.polygonOffset,true);
  if(count===3)assert.deepEqual(layout.map(m=>m.index),FRIGATE_ENGINE_MOUNTS);
  for(const [i,m] of layout.entries()){
   assert.ok(m.radius>mounts[m.index].radius*.6&&m.radius<mounts[m.index].radius);assert.deepEqual(root.children[i].position.toArray(),m.position);
   ship.capitalMountHull[m.index]=0;updateCapitalEngineExhaust(root,ship,2);
   assert.equal(root.children[i].visible,false);for(let j=0;j<3;j++)assert.equal(root.material.uniforms.uPanel.value[(3*i+j)*4+1],0);assert.equal(root.children[i].userData.halo.material.opacity,0);
   assert.equal(root.children.filter(o=>o.visible).length,count-1);ship.capitalMountHull[m.index]=m.maxHull;
  }
  updateCapitalEngineExhaust(root,ship,3);assert.ok(root.children.every(o=>o.visible));
 }
});
test('thrust increases the soft plume; docking hides all exhaust without replacing shared geometry',()=>{
 const root=createCapitalEngineExhaust('concord-cruiser'),ship={velocity:[0,0,0],speed:18};updateCapitalEngineExhaust(root,ship,1);const jet=root.children[0].userData.jets[0],idle=jet.scale.y,geometry=root.geometry;
 ship.burning=true;updateCapitalEngineExhaust(root,ship,2);assert.ok(jet.scale.y>idle*2);assert.equal(root.geometry,geometry);assert.ok(root.material.transparent&&root.material.depthWrite===false);
 ship.stationDock={phase:'docked'};updateCapitalEngineExhaust(root,ship,3);assert.ok(!root.visible&&root.children.every(o=>!o.visible));
});
test('game ship clones use the same exhaust as the review and omit the old small flares',()=>{
 const renderer={createDronePorts:()=>new THREE.Group(),radialTexture:()=>new THREE.Texture(),tagTargetable(){}};
 for(const variant of ['concord-cruiser','concord-frigate']){
  const model=new THREE.Group(),ship={id:variant,variant,faction:'concord',role:'patrol'};
  const wrapper=SpaceRenderer.prototype.createGlbShipMesh.call(renderer,ship,model,GLB_SHIP_CONFIG[variant],variant);
  assert.equal(wrapper.userData.engineFlares.length,0);assert.equal(wrapper.userData.capitalExhaust.children.length,capitalExhaustLayout(variant).length);assert.ok(wrapper.children.includes(wrapper.userData.capitalExhaust));
 }
});
test('supported cruiser bases and complete ship including exhaust stay below ten thousand triangles',()=>{
 const report=JSON.parse(readFileSync(new URL('../fixtures/current-fleet/concord-cruiser/model-report.json',import.meta.url)));assert.equal(report.engineBasesFullySupported,true);
 let fx=0;createCapitalEngineExhaust('concord-cruiser').traverse(o=>{if(o.isMesh)fx+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.geometry.instanceCount??1);if(o.isSprite)fx+=2;});
 assert.equal(fx,32);assert.ok(report.allEnginesDestroyedTriangles+fx<10000);
});

test('thrust follows speed changes at different frame rates, with slower heavy drives and immediate cutoff',()=>{
 for(const fps of [30,60,120]){
  const state={},heavy={},ship={velocity:[0,0,20],speed:50};
  const frame=()=>engineOutput(state,ship,1/fps);
  const cruise=frame();
  engineOutput(heavy,{...ship,capitalClass:'frigate'},1/fps);
  for(let f=0;f<fps/2;f++){
   ship.velocity[2]=20+Math.floor(f*60/fps)*.5;
   frame();
   engineOutput(heavy,{...ship,capitalClass:'frigate'},1/fps);
  }
  const accel=state.enginePower;
  assert.ok(accel>heavy.enginePower && heavy.enginePower>cruise);
  ship.burning=true;
  for(let f=0;f<fps/2;f++)frame();
  assert.ok(state.enginePower>accel);
  ship.burning=false;
  for(let f=0;f<fps/2;f++){ship.velocity[2]-=20/fps;frame();}
  assert.ok(state.enginePower<cruise);
  ship.stationDock={phase:'docked'};
  assert.equal(frame(),0);
  delete ship.stationDock;
  ship.engineThrust=0;
  assert.equal(frame(),0);
 }
});

test('one draw carries the original camera-relative poses for every live core and plume',()=>{
 const camera=new THREE.PerspectiveCamera();
 camera.position.set(39001.125,120.8,-3932);camera.rotation.y=.27;camera.updateMatrixWorld();
 for(const variant of ['concord-cruiser','concord-frigate','concord-battleship','concord-carrier','picket','drover','caravan']){
  const root=createCapitalEngineExhaust(variant);
  root.position.set(39004.125,109.8,-3990);root.rotation.set(.2,-.4,.1);
  updateCapitalEngineExhaust(root,{},2,1,1);
  root.updateMatrixWorld(true);
  root.onBeforeRender(null,null,camera);
  let i=0;
  for(const drive of root.children){
   for(const panel of [drive.userData.face,...drive.userData.jets]){
    const view=new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse,panel.matrixWorld);
    assert.deepEqual(root.material.uniforms.uView.value.slice(16*i,16*i+16),new Float32Array(view.elements));
    assert.ok(root.material.uniforms.uPanel.value[4*i+1]>0);
    for(const x of [-.5,.5])for(const y of [-.5,.5]){
     const point=new THREE.Vector3(x,y,0).applyMatrix4(panel.matrix).add(drive.position);
     assert.ok(root.geometry.boundingSphere.containsPoint(point),variant+' plume within culling bounds');
    }
    i++;
   }
  }
  assert.ok(root.geometry.isInstancedBufferGeometry);
  assert.equal(root.geometry.instanceCount,i);
  assert.ok(i<=root.material.uniforms.uView.value.length/16);
 }
});
