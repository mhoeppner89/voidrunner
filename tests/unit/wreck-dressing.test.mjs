import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {prepareGraveyardModel,arrangeGraveyardModel,createGraveyardPlating,finishGraveyardMachinery} from '../../src/game/graveyardArt.js';
import {GRAVEYARD_MODEL_WRECKS} from '../../src/game/graveyardLayout.js';
import {WRECK_LAMPS,createWreckDressing,wreckLampUniform,wreckDressingPlacements,wreckTime} from '../../src/game/wreckDressing.js';
import {WRECK_DRESSING_SITES} from '../../src/game/wreckDressingSites.js';

test('ruptures sit on the drawn hull and their lamps match the wash in the hull shader',async t=>{
 const previous=globalThis.createImageBitmap;globalThis.createImageBitmap=async()=>({width:1,height:1});
 t.after(()=>{if(previous)globalThis.createImageBitmap=previous;else delete globalThis.createImageBitmap;});
 const plating=createGraveyardPlating(),placements=wreckDressingPlacements(),seen=new Set();
 for(const config of GRAVEYARD_MODEL_WRECKS){
  const sites=WRECK_DRESSING_SITES[config.file];
  if(!sites||seen.has(config.file))continue;seen.add(config.file);
  const bytes=await readFile(new URL('../../'+config.file,import.meta.url));
  const source=prepareGraveyardModel(await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),plating,config.file);
  let painted;source.traverse(mesh=>{if(mesh.material?.userData.graveyardBatch)painted??=mesh.material;});
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>\n#include <emissivemap_fragment>'};
  painted.onBeforeCompile(shader);
  assert.equal(shader.uniforms.wreckTime,wreckTime);assert.match(shader.fragmentShader,/WRECK_AMBER\*wash/);
  assert.equal(shader.uniforms.gyLamps.value.length,WRECK_LAMPS);
  assert.equal(shader.uniforms.gyLamps.value.filter(l=>l.w>0).length,sites.length,config.id+' lamps');
  const wreck=arrangeGraveyardModel(source,config);wreck.position.fromArray(config.local);wreck.updateMatrixWorld(true);
  const own=placements.filter(p=>p.wreck===config.id),point=new THREE.Vector3(),normal=new THREE.Vector3(),scale=new THREE.Vector3();
  assert.equal(own.length,sites.length);
  for(const [i,{matrix}] of own.entries()){
   point.setFromMatrixPosition(matrix);normal.setFromMatrixColumn(matrix,1).normalize();const radius=scale.setFromMatrixScale(matrix).x;
   const ray=new THREE.Raycaster(point.clone().addScaledVector(normal,radius),normal.clone().negate(),0,radius*2);
   const hit=ray.intersectObject(wreck.getObjectByName(sites[i].section),true).find(h=>h.object.visible);
   assert.ok(hit&&Math.abs(hit.distance-radius)<radius*.05,`${config.id} site ${i} touches its section`);
  }
 }
 assert.ok(seen.size>=5);
});

test('hulls without sites and collision stand-ins stay dark',()=>{
 const lamps=wreckLampUniform(undefined,new THREE.Vector3(),1);
 assert.equal(lamps.length,WRECK_LAMPS);assert.ok(lamps.every(l=>l.w===0));
});

test('the whole field adds two draws and never catches a ray',()=>{
 const group=createWreckDressing([1000,2000,3000]),[ruptures,vents]=group.children;
 assert.equal(group.children.length,2);assert.ok(ruptures.isInstancedMesh);
 assert.ok(ruptures.count<=32&&ruptures.count*ruptures.geometry.attributes.position.count/3<6000);
 assert.ok(vents.geometry.instanceCount<=200);
 assert.deepEqual(new THREE.Raycaster(new THREE.Vector3(0,2000,3000),new THREE.Vector3(1,0,0)).intersectObject(group,true),[]);
 let lights=0;group.traverse(o=>{if(o.isLight)lights++;});assert.equal(lights,0);
});

test('stretched machinery shares one program and follows the late plating sheet',()=>{
 const sheet={value:null},a=finishGraveyardMachinery(new THREE.MeshStandardMaterial(),sheet,true),b=finishGraveyardMachinery(new THREE.MeshStandardMaterial(),sheet,false);
 assert.equal(a.customProgramCacheKey(),b.customProgramCacheKey());
 const compile=m=>{const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>'};m.onBeforeCompile(s);return s;};
 const x=compile(a),y=compile(b);
 assert.equal(x.vertexShader+x.fragmentShader,y.vertexShader+y.fragmentShader);
 assert.equal(x.uniforms.gyPlating,sheet);assert.equal(x.uniforms.gmBox.value,1);assert.equal(y.uniforms.gmBox.value,0);
});
