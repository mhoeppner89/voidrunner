import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from '../../vendor/three.module.min.js';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {SpaceRenderer,GLB_SHIP_CONFIG,npcShipScaleForVariant} from '../../src/game/render.js';
import {GameSession} from '../../src/game/game.js';
import {SHIP_MOUNT_ANCHORS} from '../../src/game/shipMounts.js';
import {applyFleetPaint} from '../../src/game/fleetPaint.js';
import {TURRET_LAYOUTS} from '../../src/game/turretLayouts.js';
import {FLEET_TURRET_CLEARANCE} from '../../src/game/fleetTurretClearance.js';
import {SHIP_COLLISION_DATA} from '../../src/game/shipCollisionData.js';
import {GLB_TOP_DOWN_PROFILES} from '../../src/game/shipProfiles.js';
import {clearTurretArc} from '../../src/game/turrets.js';
globalThis.createImageBitmap=async blob=>{const b=Buffer.from(await blob.arrayBuffer());return{width:b.readUInt32BE(16),height:b.readUInt32BE(20),close(){}};};
const load=async p=>{const b=await readFile(p);return buildGlbScene(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const hull=await load('assets/models/ships/lancer.glb'),cfg=GLB_SHIP_CONFIG.lancer,N=npcShipScaleForVariant('lancer');
hull.rotation.y=cfg.yaw;hull.scale.setScalar(cfg.scale*cfg.baseScale);hull.updateMatrixWorld(true);
const box=new T.Box3().setFromObject(hull),extent=[0,1,2].map(i=>Math.max(Math.abs(box.min.getComponent(i)),Math.abs(box.max.getComponent(i))));
hull.traverse(o=>{if(o.isMesh)o.material.side=T.DoubleSide;});
const ray=(p,d,far=100)=>new T.Raycaster(new T.Vector3(...p),new T.Vector3(...d),1e-5,far).intersectObject(hull,true);
const near=(a,b,tolerance=1e-7)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<tolerance,`${a} differs from ${b}`));
test('Artemis ships as one painted hull and a separate translucent canopy',async()=>{
 const b=await readFile('assets/models/ships/lancer.glb');
 assert.equal(createHash('sha256').update(b).digest('hex'),SHIP_COLLISION_DATA.lancer.sha256);
 let triangles=0;
 const materials=[];
 hull.traverse(o=>{
  if(!o.isMesh)return;
  triangles+=o.geometry.index.count/3;
  assert.ok(o.geometry.attributes.uv);
  materials.push(o.material);
 });
 assert.equal(materials.length,2);
 assert.ok(triangles<8000);
 const glass=materials.find(m=>m.name==='VR_Canopy_Artemis');
 assert.ok(glass.transparent&&glass.opacity>0&&glass.opacity<1);
 const armor=materials.find(m=>m!==glass);
 assert.ok(armor.emissiveMap);
 for(const m of materials)assert.deepEqual([m.map.image.width,m.map.image.height],[768,768]);
});
test('captured Artemis paint preserves the equipment rows and clear glazing',async()=>{
 const model=await load('assets/models/ships/lancer.glb');
 assert.equal(applyFleetPaint(model,'lancer',{faction:'pirates',livery:'pirates'}),'pirates');
 const armor=model.getObjectByProperty('isMesh',true).material;
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>'};
 armor.onBeforeCompile(shader);
 assert.equal(shader.uniforms.vrArtemisAtlas.value,true);
 model.traverse(o=>{if(o.isMesh&&o.material.transparent)assert.ok(!o.material.userData.livery);});
});
test('player and NPC bounds, cannon origins and four drive mouths agree with the installed hull',()=>{
 near(extent,SHIP_COLLISION_DATA.lancer.extent);
 near(GameSession.prototype.npcHullExtents.call({}, {variant:'lancer'}),extent.map(v=>v*N));
 const {guns,drive,launchers}=SHIP_MOUNT_ANCHORS.lancer;
 assert.deepEqual([guns.length,launchers.length,drive.length],[3,2,4]);
 assert.equal(cfg.enginePorts.length,drive.length);
 for(const p of guns){
  assert.equal(ray(p,[0,0,-1]).length,0);
  assert.ok(ray(p,[0,0,1],.1).length);
 }
 for(const [i,p] of drive.entries()){
  assert.equal(ray(p,[0,0,1]).length,0);
  assert.ok(ray(p,[0,0,-1],.5).length);
  // Flare offsets are in the GLB frame before yaw and uniform scale.
  const flare=new T.Vector3(...cfg.enginePorts[i]).applyMatrix4(hull.matrixWorld);
  near(flare.toArray(),[p[0],p[1],p[2]+.012*cfg.scale*cfg.baseScale],1e-5);
 }
});
test('actual game turret retains the approved pose, is supported across its full ring and clears its forward muzzles',()=>{
 const r=Object.create(SpaceRenderer.prototype);r.scene=new T.Scene();r.shipMeshes=new Map();
 const actor={id:'lancer-test',variant:'lancer',combatFit:{hullId:'lancer'},position:[0,0,0],rotation:[0,0,0,1],lifetime:1};
 const m=TURRET_LAYOUTS.lancer[0],pivot=m.position.map((v,i)=>v*extent[i]),scale=extent[2]/m.hullHalfLength*1.3;
 assert.equal(m.reviewed,true);assert.ok(pivot.every(Number.isFinite));assert.ok(scale>0);
 r.showTurret(actor.id+'-0',new T.Vector3(...pivot),new T.Vector3(0,0,-1),'M','laser',new T.Quaternion(),m.side,m.pedestal??0,scale/1.3,1,actor);
 const turret=r.turretMeshes.get(actor.id+'-0');turret.updateMatrixWorld(true);assert.equal(turret.scale.x,scale);
 assert.equal(turret.userData.footprintScale,m.footprintScale);assert.ok(turret.children.some(o=>o.userData.turretSeatConnector));
 const normal=new T.Vector3(...m.normal),frame=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal),radius=.48*(m.footprintScale??1),offsets=[[0,0],...Array.from({length:64},(_,i)=>[Math.cos(i*Math.PI/32)*radius,Math.sin(i*Math.PI/32)*radius])];
 for(const[x,z]of offsets){const p=new T.Vector3(x*scale,0,z*scale).applyQuaternion(frame).add(new T.Vector3(...pivot)),hit=ray(p.toArray(),normal.clone().negate().toArray(),2*scale)[0];assert.ok(hit,'Unsupported turret foot edge');
  const gap=hit.distance/scale-.59;
  if(gap>0){const seatRadius=.42+(.48-.42)*Math.min(1,gap/(m.pedestal||1));assert.ok(gap<=(m.pedestal??0)+.01,'Seat connector spans the actual wing-root gap');assert.ok(radius<=seatRadius+.015,'Tapered connector reaches the supported foot perimeter');}
  else assert.ok(gap>=-.12,'Turret foot is not buried into the lower wing root');}
 let muzzleSamples=0;for(const mesh of turret.userData.pitch.children){const p=mesh.geometry.attributes.position;let minZ=Infinity;for(let i=0;i<p.count;i++)minZ=Math.min(minZ,p.getZ(i));if(minZ>-.5)continue;for(let i=0;i<p.count;i++)if(Math.abs(p.getZ(i)-minZ)<1e-5){const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);assert.equal(ray(v.toArray(),[0,0,-1]).length,0);muzzleSamples++;}}
 assert.equal(muzzleSamples,44);
});
test('rebaked cockpit silhouette and turret obstruction data follow the new geometry',()=>{
 assert.ok(GLB_TOP_DOWN_PROFILES.lancer.cells.length>500);assert.equal(FLEET_TURRET_CLEARANCE.lancer[0].length,73*37);
 const m=TURRET_LAYOUTS.lancer[0],pivot=m.position.map((v,i)=>v*extent[i]),state={clearance:FLEET_TURRET_CLEARANCE.lancer[0],local:new T.Vector3(),scratch:new T.Vector3(),inverse:new T.Quaternion()};
 assert.equal(clearTurretArc({position:[0,0,0]},m,extent,new T.Vector3(pivot[0],pivot[1],pivot[2]-80),state),true);
 assert.equal(clearTurretArc({position:[0,0,0]},m,extent,new T.Vector3(pivot[0],0,pivot[2]),state),false);
});
test('game factory preserves the Concord paint, separate glass and four aligned engine flares',async()=>{
 const r=Object.create(SpaceRenderer.prototype);r.scene=new T.Scene();r.radialTexture=()=>new T.Texture();r.createDronePorts=()=>new T.Group();r.tagTargetable=()=>{};
 const actor={id:'lancer-test',variant:'lancer',role:'bounty',faction:'concord'};const model=await load('assets/models/ships/lancer.glb');r.prepareGlbShip(model,cfg,'lancer');const body=r.createGlbShipMesh(actor,model,cfg,'lancer');
 assert.equal(body.userData.glb,true);assert.equal(body.userData.baseScale,1.02);assert.equal(body.userData.engineFlares.length,4);
 for(const[i,f]of body.userData.engineFlares.entries())near(f.position.toArray(),cfg.enginePorts[i]);
 let glass=0,armor=0;
 body.traverse(o=>{
  if(!o.isMesh)return;
  if(o.material.name.startsWith('VR_Canopy_')){glass++;assert.ok(o.material.transparent);}
  else if(o.material.map){
   armor++;
   assert.equal(o.material.map.image.width,768);
   assert.ok(o.material.emissiveMap);
   assert.ok(!o.material.userData.livery);
  }
 });
 assert.equal(glass,1);
 assert.equal(armor,1);
});
