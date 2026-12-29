import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from '../../vendor/three.module.min.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {FlightFlares} from '../../src/game/flightFlares.js';
import {EntityStore} from '../../src/game/entityStore.js';
import {GameSession} from '../../src/game/game.js';
import {cargoCapacity,cargoMass} from '../../src/game/economy.js';
import {createNewSave} from '../../src/game/save.js';
import {getEffectiveShipStats} from '../../src/game/shipStats.js';
function fixture(){
 const r=Object.create(SpaceRenderer.prototype),store=new EntityStore();
 Object.assign(r,{projectileMeshes:new Map(),projectileSyncRevision:0,dynamicRoot:new THREE.Group(),tmpPrevPos:new THREE.Vector3(),forward:new THREE.Vector3(),tmpQuaternion:new THREE.Quaternion()});
 return {r,store,shot:(faction='player')=>{const slot=store.alloc();store.setPos(slot,1,2,-30);store.setVel(slot,0,0,-100);return{slot,kind:'pdc',faction};}};
}
test('intact frigate panels combine only for a draw, leaving all six targets and wreck hardware independent',async()=>{
 const {createFrigateSystems,updateFrigateSystems}=await import('../../src/game/frigateComponents.js');
 const {r}=fixture(),systems=createFrigateSystems('f',true),ship={capitalMountHull:[]};
 r.scene=new THREE.Scene();r.scene.add(systems);r.scene.updateMatrixWorld(true);
 assert.equal(updateFrigateSystems(systems,ship),true);
 r.frigateBatches=[systems];
 const visible=()=>{
  const meshes=[];
  systems.traverseVisible(o=>{if(o.isMesh&&o.layers.mask)meshes.push(o);});
  return meshes;
 };
 const triangles=meshes=>meshes.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);
 const parts=visible();
 assert.equal(parts.length,12);
 r.renderer={render(){
  const combined=visible();
  assert.equal(combined.length,3);
  assert.equal(triangles(combined),triangles(parts));
  throw Error('interrupted draw');
 }};
 assert.throws(()=>r.drawFlightScene({}),/interrupted draw/);
 assert.deepEqual(visible(),parts);
 for(const [index,part] of systems.userData.components){
  const direction=new THREE.Vector3(0,1,0).applyQuaternion(part.quaternion);
  const start=part.position.clone().addScaledVector(direction,20);
  const ray=new THREE.Raycaster(start,direction.negate());
  const hits=ray.intersectObject(systems);
  assert.ok(hits.some(hit=>hit.object.parent===part&&part.userData.targetMount===index));
  assert.ok(hits.every(hit=>hit.object.parent!==systems.flightPanels));
  ship.capitalMountHull[index]=0;
  assert.equal(updateFrigateSystems(systems,ship),false);
  assert.equal(part.userData.scars.visible,true);
  ship.capitalMountHull[index]=1;
  assert.equal(updateFrigateSystems(systems,ship),true);
 }
});

test('the first covered frame binds jump depth once and real arrivals keep the same pass',()=>{
 const {r}=fixture(),scene=r.scene=new THREE.Scene(),target={depthTexture:{}};
 const warm=r.warmJumpRipple=new THREE.Mesh(),draws=[];
 r.jumpDepth={value:null};r.ringAttachment={target:{}};
 r.renderer={
  autoClear:true,setRenderTarget(t){assert.equal(t,r.ringAttachment.target);},
  render(object){
   draws.push(object);
   if(object!==scene){
    assert.equal(this.autoClear,false);
    assert.equal(r.jumpDepth.value,target.depthTexture);
   }
  },
 };
 r.drawFlightScene({});assert.equal(warm.visible,true,'no depth available yet');
 r.drawFlightScene(target);r.drawFlightScene(target);
 assert.deepEqual(draws,[scene,scene,warm,scene]);
 const jumps=r.jumpRipples=new THREE.Group();jumps.add(new THREE.Group());
 target.depthTexture={};r.drawFlightScene(target);
 assert.equal(draws.at(-1),jumps);
 assert.equal(r.renderer.autoClear,true);
});
test('only a matching Arena fighter can claim a warmed hull and its picking surfaces once',()=>{
 const r=Object.create(SpaceRenderer.prototype),mesh=new THREE.Group(),panel=new THREE.Mesh();
 mesh.userData.glb=true;mesh.add(panel);
 const actor={id:'warm',variant:'jackal',faction:'pirates',hostile:true,role:'pirate',livery:'original'};
 const ship={...actor,id:'incoming',arenaRunEnemy:true};
 r.contextGeneration=2;
 const batch=r.arenaWarmup={generation:1,hulls:new Map([[mesh,actor]])};
 assert.equal(r.takeArenaFighter(ship,'jackal'),undefined);
 batch.generation=2;batch.pending=true;
 assert.equal(r.takeArenaFighter(ship,'jackal'),undefined);
 batch.pending=false;
 for(const change of [{livery:'red-talons'},{arenaRunEnemy:false},{faction:'independents'},{role:'escort'}])
  assert.equal(r.takeArenaFighter({...ship,...change},'jackal'),undefined);
 assert.equal(r.takeArenaFighter(ship,'jackal'),mesh);
 assert.equal(panel.userData.targetId,ship.id);
 assert.equal(batch.hulls.size,0,'warmup cleanup no longer owns the flying fighter');
 assert.equal(r.takeArenaFighter(ship,'jackal'),undefined);
 let disposed=0;
 panel.material.addEventListener('dispose',()=>disposed++);
 batch.retainedMaterials=new Set();
 r.disposeGlbShip(mesh);
 assert.equal(disposed,0,'a kill cannot evict the only warmed program before reinforcements');
 assert.ok(batch.retainedMaterials.has(panel.material));
 for(const material of batch.retainedMaterials)material.dispose();
 panel.geometry.dispose();
 assert.equal(disposed,1);
});
test('repeated salvos reuse their GPU resources without changing transforms or faction',()=>{
 const {r,store,shot}=fixture(),a=shot();r.syncProjectiles([a],store);
 const mesh=r.projectileMeshes.get(a.slot);let disposed=0;mesh.geometry.addEventListener('dispose',()=>disposed++);mesh.material.addEventListener('dispose',()=>disposed++);
 r.syncProjectiles([],store);assert.equal(mesh.parent,null);
 store.free(a.slot);const b=shot();store.setPos(b.slot,4,5,-60);store.setVel(b.slot,100,0,0);r.syncProjectiles([b],store);
 assert.equal(r.projectileMeshes.get(b.slot),mesh);assert.deepEqual(mesh.position.toArray(),[4,5,-60]);
 assert.ok(new THREE.Vector3(0,0,-1).applyQuaternion(mesh.quaternion).distanceTo(new THREE.Vector3(1,0,0))<1e-12);
 const c={...b,faction:'pirates'};r.syncProjectiles([c],store);const enemy=r.projectileMeshes.get(c.slot);assert.notEqual(enemy,mesh);assert.equal(enemy.material.color.getHex(),0xff8a5b);
 r.syncProjectiles([b],store);assert.equal(r.projectileMeshes.get(b.slot),mesh);assert.equal(disposed,0);
 r.syncProjectiles([],store);r.clearProjectilePools();assert.equal(disposed,0);assert.equal(r.pooledProjectileCount,0);r.laserFx.dispose();assert.equal(disposed,2);r.laserFx.dispose();assert.equal(disposed,2);
});
test('idle visual stock is bounded per type and overall; overflow is released',()=>{
 const {r,store,shot}=fixture();let disposed=0;
 const shots=Array.from({length:20},()=>shot());r.syncProjectiles(shots,store);const cores=new Set([...r.projectileMeshes.values()].map(m=>m.geometry));assert.equal(cores.size,1);cores.forEach(g=>g.addEventListener('dispose',()=>disposed++));
 r.syncProjectiles([],store);assert.equal(r.pooledProjectileCount,12);assert.equal(disposed,0);
 for(let i=0;i<100;i++){const p=shot(`test-${i}`);r.syncProjectiles([p],store);r.syncProjectiles([],store);}
 assert.equal(r.pooledProjectileCount,96);assert.ok([...r.projectilePools.values()].every(p=>p.length<=12));
 r.clearProjectilePools();r.laserFx.dispose();assert.equal(disposed,1);assert.equal(r.projectilePools.size,0);assert.equal(r.pooledProjectileCount,0);
});
test('sharing round cores keeps the same random draws on every projectile creation', () => {
    const {r} = fixture(), originalRandom = Math.random;
    let draws = 0;
    Math.random = () => { draws++; return originalRandom(); };
    try {
        new THREE.Mesh(new THREE.CylinderGeometry(.025, .065, 3.2, 4), new THREE.MeshBasicMaterial());
        const expected = draws;
        for (const faction of ['player', 'pirates', 'player', 'pirates', 'player']) {
            draws = 0;
            r.createProjectileMesh({kind: 'pdc', faction});
            assert.equal(draws, expected);
        }
    } finally { Math.random = originalRandom; }
});
test('a dense salvo batches opaque cores with their interpolated position and faction colour', () => {
    const {r, store, shot} = fixture();
    r.camera = new THREE.PerspectiveCamera();
    r.camera.position.set(1e6, 200, -300);
    const rounds = Array.from({length: 7}, (_, index) => {
        const round = shot(index % 2 ? 'pirates' : 'player');
        store.setPos(round.slot, 1e6 + index, 200, -345);
        store.prevPos.set([1e6 + index, 200, -325], round.slot * 3);
        return {...round, kind: 'ripper', tint: index % 2 ? 0x54a3ff : undefined};
    });
    r.syncProjectiles(rounds, store, .5);
    const batch = r.laserFx.roundBatches.get('ripper');
    assert.equal(batch.count, rounds.length);
    batch.updateMatrixWorld();
    const transform = new THREE.Matrix4(), color = new THREE.Color();
    for (const [index, round] of rounds.entries()) {
        const source = r.projectileMeshes.get(round.slot);
        batch.getMatrixAt(index, transform);
        const position = new THREE.Vector3().setFromMatrixPosition(transform).applyMatrix4(batch.matrixWorld);
        assert.deepEqual(position.toArray(), [1e6 + index, 200, -335]);
        batch.getColorAt(index, color);
        assert.equal(color.getHex(), source.material.color.getHex());
        assert.equal(source.layers.test(r.camera.layers), false);
        assert.equal(source.children[0].layers.test(r.camera.layers), true);
    }
    r.syncProjectiles(rounds.slice(0, 5), store);
    assert.equal(batch.visible, false);
    for (const source of r.projectileMeshes.values()) assert.equal(source.layers.test(r.camera.layers), true);
});
test('pulse salvos keep their heading, tinted streaks and heads as slots return to the pool',()=>{
 const {r,store,shot}=fixture(),scene=new THREE.Scene(),jets=new FlightFlares(),warm=new THREE.Group();
 const camera=r.camera=new THREE.PerspectiveCamera();
 scene.add(r.dynamicRoot,warm);
 const demo=r.createProjectileMesh({kind:'laser',faction:'player'});
 r.laserFx.prepareBoltBatches(warm,demo);
 r.syncProjectiles([],store);
 assert.equal(warm.children.length,2);
 assert.ok(warm.children.every(m=>m.visible && m.count===1 && m.instanceColor));
 const shots=Array.from({length:38},(_,i)=>{
  const p=shot(i%3?'pirates':'player');
  store.setVel(p.slot,64,10,-70);store.setPos(p.slot,i,1,-125);
  return {...p,kind:'laser',tint:i%2?0x53ff90:undefined};
 });
 r.syncProjectiles(shots,store);
 const beams=r.laserFx.roundBatches.get('laser'),streaks=r.laserFx.roundBatches.get('laser-streak');
 const matrix=new THREE.Matrix4(),color=new THREE.Color();
 scene.updateMatrixWorld();
 for(const [part,batch] of [beams,streaks].entries()){
  assert.equal(batch.parent,r.dynamicRoot);assert.equal(batch.count,shots.length);
  for(const [i,p] of shots.entries()){
   const mesh=r.projectileMeshes.get(p.slot).children[part];
   batch.getMatrixAt(i,matrix);matrix.premultiply(batch.matrixWorld);
   assert.ok(matrix.elements.every((x,j)=>Math.abs(x-mesh.matrixWorld.elements[j])<.00001));
   batch.getColorAt(i,color);assert.equal(color.getHex(),mesh.material.color.getHex());
   assert.equal(mesh.layers.test(camera.layers),false);
  }
 }
 jets.begin(scene,new Map(),r.laserBolts);
 scene.onBeforeRender({},scene,camera,null);
 const heads=[...jets.batches.values()];
 assert.equal(heads.reduce((sum,o)=>sum+o.geometry.instanceCount,0),shots.length);
 assert.ok(heads.every(o=>!o.material.fog&&!o.material.toneMapped));
 jets.end(scene);
 r.syncProjectiles([],store);
 assert.ok(!beams.visible&&!streaks.visible);
 assert.ok(warm.children.every(m=>m.visible && m.parent===warm));
 r.syncProjectiles(shots.slice(0,2),store);
 for(const b of r.laserBolts)assert.ok(b.children.every(m=>m.visible&&m.layers.test(camera.layers)));
 jets.dispose();r.laserFx.dispose();
});
test('reuse resets close-camera scale and the heading of stationary ordnance',()=>{
 const {r,store,shot}=fixture(),a=shot();r.syncProjectiles([a],store);const mesh=r.projectileMeshes.get(a.slot);mesh.scale.setScalar(.15);mesh.quaternion.setFromAxisAngle(new THREE.Vector3(1,0,0),1);
 r.syncProjectiles([],store);store.setVel(a.slot,0,0,0);r.syncProjectiles([a],store);assert.deepEqual(mesh.scale.toArray(),[1,1,1]);assert.deepEqual(mesh.quaternion.toArray(),[0,0,0,1]);
});
test('cargo handling uses cached capacity while still reflecting cargo changes and refits',()=>{
 const player=createNewSave(17,{tutorial:false}).player;player.cargo={ore:3};let calls=0,stats=getEffectiveShipStats(player);
 const session={save:{player},playerStats:()=>{calls++;return stats;}};
 const expected=()=>1-.1*Math.min(1,cargoMass(player)/cargoCapacity(player));
 assert.equal(GameSession.prototype.flightLoadScale.call(session),expected());
 player.cargo={ore:30};assert.equal(GameSession.prototype.flightLoadScale.call(session),expected());
 stats={...stats,cargo:10};assert.equal(GameSession.prototype.flightLoadScale.call(session),1-.1*Math.min(1,cargoMass(player)/10));assert.equal(calls,3);
});

test('retiring a flash preserves the quad used by other live sprites',()=>{
 const {r}=fixture();const flash=new THREE.Sprite(new THREE.SpriteMaterial()),engine=new THREE.Sprite(new THREE.SpriteMaterial());
 assert.equal(flash.geometry,engine.geometry);let geometryDisposals=0,materialDisposals=0;
 const count=()=>geometryDisposals++;flash.geometry.addEventListener('dispose',count);flash.material.addEventListener('dispose',()=>materialDisposals++);
 r.disposeObject(flash);assert.equal(geometryDisposals,0);assert.equal(materialDisposals,1);
 assert.equal(engine.geometry.attributes.position.count,4);flash.geometry.removeEventListener('dispose',count);engine.material.dispose();
});

test('steady entity maps skip retirement scans and still retire replaced or duplicate identities',()=>{
 const {r,store,shot}=fixture();
 let entriesVisited=0;
 class TrackedMap extends Map {
  *[Symbol.iterator]() {
   for (const entry of super[Symbol.iterator]()) { entriesVisited++; yield entry; }
  }
 }
 Object.assign(r,{shipMeshes:new TrackedMap(),projectileMeshes:new TrackedMap(),pickupMeshes:new TrackedMap(),
  shipSyncRevision:0,pickupSyncRevision:0,glbShipModels:new Map(),glbShipLoading:new Map(),
  createShipMesh:entity=>{const mesh=new THREE.Group();mesh.userData.variant=entity.variant;return mesh;}});
 const ships=Array.from({length:12},(_,i)=>({id:'fighter-'+i,variant:'test-hull',position:[0,0,i],rotation:[0,0,0,1],hull:10,maxHull:10}));
 const shots=Array.from({length:32},()=>shot());
 const pickups=Array.from({length:4},(_,i)=>({id:'ore-'+i,slot:store.alloc(),source:'mining'}));
 const sync=()=>{r.syncShips(ships);r.syncProjectiles(shots,store);r.syncPickups(pickups,store);};
 sync();
 for(let frame=0;frame<120;frame++)sync();
 assert.equal(entriesVisited,0);
 const replaced=[ships[0],shots[0],pickups[0]];
 ships[0]=ships[1];shots[0]=shots[1];pickups[0]=pickups[1];sync();
 assert.equal(r.shipMeshes.has(replaced[0].id),false);
 assert.equal(r.projectileMeshes.has(replaced[1].slot),false);
 assert.equal(r.pickupMeshes.has(replaced[2].slot),false);
 assert.equal(entriesVisited,48,'only the retirement frame walks the maps');
});

test('fleet engine batches use interpolated ports, retain overflow and restore scene ownership',()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),ship=new THREE.Group(),jets=new FlightFlares();
 const map=new THREE.Texture();map.userData.shared=true;
 const material=new THREE.SpriteMaterial({map,opacity:.35,rotation:.5});
 const ports=ship.userData.engineFlares=[];
 for(let i=0;i<133;i++){
  const port=new THREE.Sprite(material);
  port.position.set(i,1,0);port.scale.set(2,4,1);port.center.x=.25;
  ports.push(port);ship.add(port);
 }
 ports[0].visible=false;
 scene.add(ship);ship.position.set(1,2,-30);camera.position.y=2;
 let visits=0;
 const prior=scene.onBeforeRender=function(){assert.equal(this,scene);visits++;};
 const collect=()=>{
  jets.begin(scene,new Map([['ship',ship]]));
  scene.updateMatrixWorld();camera.updateMatrixWorld();
  scene.onBeforeRender({},scene,camera,null);
 };
 collect();
 const batch=jets.batches.get(map);
 assert.equal(batch.geometry.instanceCount,128);
 assert.equal(ports.filter(port=>port.visible).length,4,'overflow renders as the original sprites');
 const data=batch.geometry.attributes.nozzlePosition.data;
 assert.deepEqual([...data.array.slice(0,7)],[2,1,-30,2,4,.5,.25]);
 assert.equal(data.array[10],Math.fround(.35));
 jets.end(scene);
 assert.equal(scene.onBeforeRender,prior);assert.equal(batch.parent,null);assert.equal(ports[0].visible,false);
 assert.equal(ports.filter(port=>port.visible).length,132);
 ship.visible=false;collect();assert.equal(batch.geometry.instanceCount,0);jets.end(scene);
 ship.visible=true;ship.position.x+=2;collect();
 assert.equal(jets.batches.get(map),batch);assert.equal(data.array[0],4);
 jets.end(scene);assert.equal(visits,3);
 let released=0;batch.geometry.addEventListener('dispose',()=>released++);
 jets.dispose();assert.equal(released,1);
 material.dispose();map.dispose();
});
