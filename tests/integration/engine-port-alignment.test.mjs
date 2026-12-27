import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../../vendor/three.module.min.js';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {FLEET_EQUIPMENT} from '../../src/game/fleetEquipmentData.js';
import {SHIP_MOUNT_ANCHORS} from '../../src/game/shipMounts.js';
import {SHIPS} from '../../src/game/data.js';
import {BASE_OUTFIT_ITEMS,HULL_HARDPOINTS} from '../../src/game/outfitting.js';
import {LAUNCHERS,WEAPONS,weaponAssistCone} from '../../src/game/weapons.js';
import {SpaceRenderer,GLB_SHIP_CONFIG,npcShipScaleForVariant} from '../../src/game/render.js';

globalThis.createImageBitmap ??= async blob => {
 const b=Buffer.from(await blob.arrayBuffer());
 return {width:b.readUInt32BE(16),height:b.readUInt32BE(20),close(){}};
};

const hulls=[
 ['andromeda','andromeda'],['astra','astra'],['atlas','atlas-freighter'],['blade','blade'],['lancer','lancer'],
 ['legionary','legionary'],['prospector','prospector'],['speedster','speedster'],['talon','talon'],
 ['torsas','torsas'],['vanguard','warden'],['wayfarer','kestrel'],
];
const load=async path=>{
 const bytes=await readFile(path);
 return buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
};
const near=(a,b,tolerance=1e-7)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=tolerance,`${a} differs from ${b}`));
const mouthsFor=async id=>JSON.parse(await readFile(`tests/fixtures/current-fleet/engine-openings/${id}.json`,'utf8'));
const vector=p=>new T.Vector3(...p);
const clearRay=(root,origin,direction,far)=>new T.Raycaster(origin,direction,1e-6,far).intersectObject(root,true);

test('every measured runtime engine flare clears its actual nozzle mouth',async()=>{
 for(const[id,variant]of hulls){
  const entry=FLEET_EQUIPMENT[id],config=GLB_SHIP_CONFIG[variant],report=await mouthsFor(id);
  assert.equal(entry.variant,variant,`${id}: installed fleet variant`);
  assert.equal(config.enginePorts.length,report.mouths.length,`${id}: one flare per physical engine`);
  const model=await load(`assets/models/ships/${id}.glb`);
  model.traverse(o=>{if(o.isMesh)for(const material of Array.isArray(o.material)?o.material:[o.material])material.side=T.DoubleSide;});
  model.updateMatrixWorld(true);
  const ports=entry.config.enginePorts,unused=new Set(report.mouths.map((_,i)=>i));
  const matched=[];
  for(const port of ports){
   let chosen=-1,best=Infinity;
   for(const i of unused){
    const mouth=report.mouths[i],d=port.reduce((s,v,k)=>s+(v-mouth.center[k])**2,0);
    if(d<best){best=d;chosen=i;}
   }
   assert.notEqual(chosen,-1,`${id}: every flare maps to a different measured nozzle`);
   unused.delete(chosen);matched.push(chosen);
  }
  assert.equal(unused.size,0,`${id}: no measured engine is missing a flare`);
  for(let i=0;i<ports.length;i++){
   const port=ports[i],mouth=report.mouths[matched[i]],out=mouth.outward;
   const delta=port.map((v,k)=>v-mouth.center[k]);
   const distance=delta.reduce((s,v,k)=>s+v*out[k],0);
   const radial=Math.sqrt(delta.reduce((s,v,k)=>s+(v-distance*out[k])**2,0));
   const blocked=Math.max(0,...mouth.samples.map(sample=>sample.outwardFirstHit??0));
   const expectedOffset=Math.max(.012,blocked+.01);
   assert.ok(distance>=expectedOffset-1e-7,`${id}/${mouth.name}: flare clears the nozzle lip and any hull farther aft`);
   assert.ok(radial<1e-7,`${id}/${mouth.name}: flare is centered on the nozzle`);
   assert.equal(clearRay(model,vector(port),vector(out),10).length,0,`${id}/${mouth.name}: outward glow ray clears the hull`);
   assert.ok(clearRay(model,vector(port),vector(out).negate(),.15).length,`${id}/${mouth.name}: flare remains attached to nozzle geometry`);
  }

  const renderer=Object.create(SpaceRenderer.prototype);
  renderer.scene=new T.Scene();renderer.radialTexture=()=>new T.Texture();
  renderer.createDronePorts=()=>new T.Group();renderer.tagTargetable=()=>{};
  renderer.ensureGlbShipModel=()=>{};
  renderer.prepareGlbShip(model,config,variant);
  const actor={id:`engine-port-${id}`,variant,role:'patrol',faction:'independents',livery:'original'};
  const body=renderer.createGlbShipMesh(actor,model,config,variant);
  body.updateMatrixWorld(true);
  assert.equal(body.userData.engineFlares.length,ports.length,`${id}: renderer creates every measured flare`);
  for(let i=0;i<ports.length;i++){
   const flare=body.userData.engineFlares[i];
   near(flare.position.toArray(),ports[i]);
   assert.ok(flare.material.map&&flare.material.opacity>0,`${id}: flare uses a visible additive material`);
  }
 }
});

test('all forward weapons clear their hull and refitted tubes sit on their muzzles',async()=>{
 const measured=new Set(['blade','torsas','astra','andromeda','legionary','scrapper','speedster','lancer','wayfarer','prospector']);
 for(const [id,ship] of Object.entries(SHIPS)){
  const {guns,launchers}=SHIP_MOUNT_ANCHORS[id];
  assert.equal(guns.length,HULL_HARDPOINTS[id].guns.length,id+' fixed guns');
  assert.equal(launchers.length,HULL_HARDPOINTS[id].launchers.length,id+' missile tubes');
  const axes=[...guns,...launchers].map(([x,y])=>x+','+y);
  assert.equal(new Set(axes).size,axes.length,id+' unique firing positions');
  const config=GLB_SHIP_CONFIG[ship.variant],model=await load(`assets/models/ships/${config.file}`);
  model.rotation.y=config.yaw;
  model.scale.setScalar(config.scale*(config.baseScale??1));
  model.traverse(o=>{if(o.isMesh)for(const m of [o.material].flat())m.side=T.DoubleSide;});
  model.updateMatrixWorld(true);
  for(const kind of ['guns','launchers'])for(const pos of SHIP_MOUNT_ANCHORS[id][kind]){
   const label=`${id} ${kind} at ${pos}`;
   assert.equal(clearRay(model,vector(pos),vector([0,0,-1]),Infinity).length,0,`${label} fires into the hull`);
   if(measured.has(id))assert.ok(clearRay(model,vector(pos),vector([0,0,1]),.15).length,`${label} is detached`);
   if(kind==='launchers'){
    // Both player and NPC swarms fan out from the same physical aperture.
    const {spreadRad,volley}=LAUNCHERS.swarm;
    for(let i=0;i<volley;i++){
     const a=(i+.5)*2*Math.PI/volley,x=Math.cos(a),y=Math.sin(a);
     const direction=new T.Vector3(x*spreadRad,y*spreadRad,-1).normalize();
     assert.equal(clearRay(model,vector(pos),direction,Infinity).length,0,`${label} blocks swarm ${i}`);
    }
   }
   // Victoria fires over the forward crescent. Aim from each physical
   // muzzle at the rim of the assisted beam cone, including convergence.
   if(id==='blade'&&kind==='guns'){
    const cone=weaponAssistCone(WEAPONS.beam)*BASE_OUTFIT_ITEMS['fire-control'].effects.assistMultiplier;
    for(const range of [75,WEAPONS.beam.range])for(let i=0;i<48;i++){
     const phi=i*Math.PI/24,r=range*Math.sin(cone);
     const target=new T.Vector3(r*Math.cos(phi),r*Math.sin(phi),-range*Math.cos(cone));
     const direction=target.sub(vector(pos)).normalize();
     assert.equal(clearRay(model,vector(pos),direction,range).length,0,`${label} obstructed at ${range} km, sample ${i}`);
    }
   }
  }
 }
});

test('turrets and drone sockets sit flush, with room for both loaded bays',async()=>{
 const drones=[];
 for(const name of ['combat','mining']){
  const drone=await load(`assets/models/drones/${name}-drone.glb`);
  drone.scale.setScalar(1.15);
  drones.push(drone);
 }
 for(const id of ['blade','torsas','astra','andromeda']){
  const {config,turrets,docks}=FLEET_EQUIPMENT[id];
  const model=await load(`assets/models/ships/${config.file}`);
  model.rotation.y=config.yaw;
  model.scale.setScalar(config.scale*(config.baseScale??1));
  model.traverse(o=>{if(o.isMesh)for(const m of [o.material].flat())m.side=T.DoubleSide;});
  model.updateMatrixWorld(true);
  const seats=turrets.map(t=>({point:vector(t.position).addScaledVector(vector(t.normal),-.59*t.scale).toArray(),normal:t.normal}));
  const bays=docks.pdc??[];
  for(const {point,normal} of [...seats,...bays]){
   const n=vector(normal),across=vector(n.x?[0,1,0]:[1,0,0]),along=n.clone().cross(across);
   // Sample the centre and four points around each mounting plate.
   for(const axis of [new T.Vector3(),across,along,across.clone().negate(),along.clone().negate()]){
    const origin=vector(point).addScaledVector(axis,.27).addScaledVector(n,.5);
    const hit=clearRay(model,origin,n.clone().negate(),1)[0];
    assert.ok(hit&&Math.abs(hit.distance-.5)<1e-4,`${id} unsupported mount at ${point}`);
   }
  }
  if(!bays.length)continue;
  // Both bays can carry the wider combat drone. Check every loadout,
  // including travel straight out from the ventral sockets.
  const envelopes=bays.map(dock=>drones.map(drone=>{
   drone.position.fromArray(dock.position);drone.quaternion.fromArray(dock.rotation);
   drone.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(drone,true);
   // Each pair of skids must rest on its own surface. The two drones
   // share an origin but have different leg lengths and track widths.
   const feet=[new T.Box3(),new T.Box3()],point=new T.Vector3();
   drone.traverse(part=>{
    if(!part.isMesh)return;
    const positions=part.geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
     point.fromBufferAttribute(positions,i).applyMatrix4(part.matrixWorld);
     if(box.max.y-point.y<1e-5)feet[Number(point.x>dock.position[0])].expandByPoint(point);
    }
   });
   for(const foot of feet){
    assert.ok(!foot.isEmpty());
    const origin=foot.getCenter(point);origin.y-=.1;
    const hit=clearRay(model,origin,vector([0,1,0]),.2)[0];
    assert.ok(hit&&Math.abs(hit.distance-.1)<1e-4,`${id} drone foot off socket at ${origin.toArray()}`);
   }
   box.min.y=-Infinity;
   return box;
  }));
  for(const a of envelopes[0])for(const b of envelopes[1])assert.ok(!a.intersectsBox(b),id+' overlapping drone launch paths');
 }
});

test('Atlas glow follows the six active engines and leaves the three shallow couplings unlit',async()=>{
 const report=await mouthsFor('atlas');
 assert.equal(report.mouths.length,6);
 assert.equal(FLEET_EQUIPMENT.atlas.config.enginePorts.length,6);
 const native=JSON.parse(await readFile('tests/fixtures/current-fleet/atlas/native-qa.json','utf8'));
 const couplings=native.volumes.map(row=>row.name).filter(name=>name.includes('central pressure coupling')&&name.endsWith('rooted engine casing'));
 assert.deepEqual(couplings.map(name=>name.match(/coupling (\d+)/)?.[1]),['0','1','2']);
});
