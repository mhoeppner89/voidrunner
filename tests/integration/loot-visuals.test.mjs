import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from '../../vendor/three.module.min.js';
import {pulseLootHalos,poseLoot,highestLootRarity,createLootVisualResources,createLootVisual,setLootVisualRarity,disposeLootVisualResources} from '../../src/game/lootVisuals.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {announceWreckDrop,combatWreckNode,recoverWreckEntry,makeCareerWreck} from '../../src/game/careerLoot.js';
import {hydrateSave} from '../../src/game/save.js';
import {EntityStore} from '../../src/game/entityStore.js';
import {createEquipmentRecord} from '../../src/game/equipmentInventory.js';
import {tutorialFixture} from '../helpers/tutorial.mjs';
import {EQUIPMENT_RARITIES} from '../../src/game/equipmentCatalog.js';

test('loot appearance uses the best remaining rarity and treats cargo/invalid rarity as common',()=>{
 const item=rarity=>({item:{rarity}});
 assert.equal(highestLootRarity([]),'common');assert.equal(highestLootRarity([{kind:'cargo'},item('unknown')]),'common');
 const entries=['uncommon','rare','epic','common','named'].map(item);assert.equal(highestLootRarity(entries),'named');
 assert.equal(highestLootRarity(['uncommon','epic','rare'].map(item)),'epic');
 for(const rarity of ['common','uncommon','rare','epic','named'])assert.equal(highestLootRarity([item(rarity)]),rarity);
 const res=createLootVisualResources();
 for(const rarity of ['common','uncommon','rare','epic','named']){
  const root=createLootVisual({radius:3,position:[0,0,0],lootRarity:rarity},res);
  assert.equal(root.userData.lootFrame.material.color.getHexString(),EQUIPMENT_RARITIES[rarity].color.slice(1));
  // Uncommon and better crates add one pulsing sphere; the crate itself is unchanged.
  const glow=rarity!=='common';
  assert.equal(root.children.length,glow?2:1);assert.equal(root.children[0].children.length,1);
  if(glow){assert.equal(root.userData.lootHalo.material.uniforms.color.value.getHexString(),EQUIPMENT_RARITIES[rarity].color.slice(1));assert.equal(root.userData.lootHalo.material.depthWrite,false);}
  const prize=createLootVisual({radius:3,position:[0,0,0],lootRarity:rarity,prize:true},res);
  assert.ok(prize.userData.lootHalo.visible);
  assert.equal(prize.userData.lootHalo.material.uniforms.color.value.getHexString(),EQUIPMENT_RARITIES[rarity].color.slice(1));
  setLootVisualRarity(root,res,'common');assert.equal(root.userData.lootHalo?.visible??false,false,'a downgraded crate drops its sphere');
  assert.ok(root.userData.lootFrame.material.depthTest,'world occlusion stays enabled');
 }
 disposeLootVisualResources(res);
});
test('distant glows scale by rarity and keep discovery-limited drops local',()=>{
 const res=createLootVisualResources();
 const crate=(lootRarity,sensorRange)=>createLootVisual({position:[0,0,-1000],lootRarity,sensorRange},res);
 const grades=['uncommon','rare','epic','named'].map(grade=>crate(grade).userData.lootHalo);
 pulseLootHalos(res,2.4,360);
 let previous=0;
 for(const halo of grades){
  const u=halo.material.uniforms;
  assert.ok(u.pulse.value.w>previous);
  previous=u.pulse.value.w;
  assert.equal(u.time.value,2.4);
  assert.equal(u.viewHeight.value,360);
  assert.equal(u.doubleBeat.value,halo===grades.at(-1));
  assert.equal(halo.material.depthTest,true);
  assert.equal(halo.geometry,res.halo);
  const hits=[];
  halo.raycast(null,hits);
  assert.deepEqual(hits,[]);
 }
 const hidden=crate('epic',650).userData.lootHalo;
 assert.equal(hidden.material.uniforms.pulse.value.w,0);
 assert.equal(hidden.material,crate('epic',650).userData.lootHalo.material);
 assert.notEqual(hidden.material,grades[2].material);
 let disposed=0;
 hidden.material.addEventListener('dispose',()=>disposed++);
 disposeLootVisualResources(res);
 assert.equal(disposed,1);
});

test('capital recovery radius does not produce a ship-sized loot crate',()=>{
 const res=createLootVisualResources(),node={radius:35,position:[0,0,0],lootRarity:'rare'},root=createLootVisual(node,res);
 assert.deepEqual(root.userData.lootFrame.scale.toArray(),[3,3,3]);assert.equal(root.userData.container,'CargoS');assert.equal(node.radius,35);
 disposeLootVisualResources(res);
});
test('single recovered salvage items use the small shared container and rarity edges',()=>{
 const contents=[{id:'part',kind:'cargo',commodity:'scrap',quantity:1,sourceNodeId:'wreck-piece'}];
 const node=combatWreckNode({id:'wreck-salvage-1',name:'Part',contents,position:[0,0,0],radius:3,systemId:'helios-verge'});
 node.lootRarity='uncommon';const res=createLootVisualResources(),a=createLootVisual(node,res),b=createLootVisual(node,res);
 assert.equal(a.children[0].geometry,res.boxes.CargoS);assert.equal(a.children[0].geometry,b.children[0].geometry);
 assert.equal(a.userData.lootFrame.material.color.getHexString(),EQUIPMENT_RARITIES.uncommon.color.slice(1));disposeLootVisualResources(res);
});
test('collecting the best item changes the actual wreck marker before it disappears when empty',()=>{
 const {session,save}=tutorialFixture('land-mining');save.player.dockedAt=undefined;
 const rare=createEquipmentRecord('pulse-cannon',{rarity:'rare'}),green=createEquipmentRecord('pulse-cannon',{rarity:'uncommon'});
 const w={id:'wreck-visual-test',name:'Loot',contents:[rare,green].map(item=>({id:item.id,kind:'equipment',item})),position:[...save.player.position],velocity:[0,0,0],radius:3,systemId:save.player.systemId,scanned:true};
 save.world.combatWrecks={[w.id]:w};const node=combatWreckNode(w);session.wreckNodes.push(node);assert.equal(node.lootRarity,'rare');
 assert.ok(recoverWreckEntry(session,w.id,rare.id).ok);assert.equal(node.lootRarity,'uncommon');assert.ok(recoverWreckEntry(session,w.id,green.id).ok);assert.equal(session.wreckNodes.includes(node),false);
});
test('loot rendering shares resources, updates colour, obeys system/range visibility and stays targetable',()=>{
 const r=Object.create(SpaceRenderer.prototype);r.scene=new THREE.Scene();r.systemId='helios-verge';r.viewportHeight=800;r.camera=new THREE.PerspectiveCamera(60,1,.1,50000);
 const nodes=['common','uncommon','rare'].map((lootRarity,i)=>({id:`loot-${i}`,position:[i*20,0,-500],radius:3,remaining:1,systemId:r.systemId,lootRarity}));
 nodes.forEach(n=>r.addCombatLootNode(n));const meshes=[...r.combatLootMeshes.values()];
 assert.equal(meshes[0].children[0].geometry,meshes[1].children[0].geometry);
 assert.equal(meshes[0].children[0].material,meshes[1].children[0].material);
 const ids=meshes.map(m=>m.userData.lootFrame.material.id);for(let i=0;i<50;i++)r.updateCombatLootNodes();assert.deepEqual(meshes.map(m=>m.userData.lootFrame.material.id),ids);
 nodes[1].lootRarity='rare';r.updateCombatLootNodes();assert.equal(meshes[1].userData.lootFrame.material,meshes[2].userData.lootFrame.material);
 const pose=meshes[2].quaternion.clone();r.skyTime=3;r.updateCombatLootNodes();assert.ok(meshes[2].quaternion.angleTo(pose)>1e-3,'settled loot keeps tumbling');
 // Each drop has its own seeded attitude, so a spill never moves in lockstep.
 assert.ok(meshes[0].quaternion.angleTo(meshes[2].quaternion)>.05,'two drops do not share one attitude');
 nodes[0].systemId='meridian';nodes[2].position[2]=-3000;r.updateCombatLootNodes();assert.equal(meshes[0].visible,false);
 r.removeCombatLootNode(nodes[1].id);assert.equal(r.combatLootMeshes.size,2);assert.equal(meshes[1].parent,null);
 const ray=new THREE.Raycaster(new THREE.Vector3(40,0,0),new THREE.Vector3(0,0,-1));r.scene.updateMatrixWorld(true);assert.ok(ray.intersectObject(meshes[2],true).some(hit=>hit.object.userData.targetId===nodes[2].id));
 const resources=r.combatLootResources;const counts=[];for(const q of resources.qualities.values()){let count=0;q.frame.addEventListener('dispose',()=>count++);counts.push(()=>count);}
 disposeLootVisualResources(resources);assert.ok(counts.every(f=>f()===1));
});
test('combat loot keeps its rarity on radar even outside salvage mode',()=>{
 const {session,save}=tutorialFixture('land-mining');save.player.dockedAt=undefined;save.player.mode='combat';session.ships=[];session.pickups=[];
 const node={id:'radar-loot',combatLoot:true,lootRarity:'uncommon',position:[...save.player.position],remaining:1,scanned:false,systemId:save.player.systemId};session.wreckNodes=[node];
 assert.equal(session.radarContacts().find(c=>c.type==='wreck')?.lootRarity,'uncommon');node.systemId='meridian';assert.equal(session.radarContacts().some(c=>c.type==='wreck'),false);
});
test('new loot drifts briefly, persists its motion and settles; legacy loot stays put',()=>{
 const {session,save,quest}=tutorialFixture('defeat-raider');save.player.dockedAt=undefined;
 // Only the second Balor carries recoverable equipment.
 quest.flags['defeated-mining-0']=true;
 const ship=session.ensureTutorialEnemy();assert.equal(ship.tutorialIndex,1);ship.velocity.splice(0,3,120,-30,80);ship.position.splice(0,3,0,100000,0);
 const wreck=makeCareerWreck(session,ship);assert.ok(wreck);assert.ok(Math.hypot(...wreck.velocity)>0);assert.deepEqual(wreck.position,ship.position);
 const restored=hydrateSave(JSON.parse(JSON.stringify(save))).world.combatWrecks[wreck.id];assert.equal(restored.driftActive,true);assert.deepEqual(restored.velocity,wreck.velocity);
 const old=JSON.parse(JSON.stringify(save));delete old.world.combatWrecks[wreck.id].driftActive;old.world.combatWrecks[wreck.id].velocity=[120,-30,80];assert.deepEqual(hydrateSave(old).world.combatWrecks[wreck.id].velocity,[0,0,0]);
 const node=combatWreckNode(wreck);session.wreckNodes.push(node);session.pickups=[];
 const before=[...node.position];for(let i=0;i<30;i++)session.updatePickups(1/60);
 const mid=hydrateSave(JSON.parse(JSON.stringify(save))).world.combatWrecks[wreck.id];assert.deepEqual(mid.position,wreck.position);assert.deepEqual(mid.velocity,wreck.velocity);assert.equal(mid.driftActive,true);
 for(let i=0;i<570;i++)session.updatePickups(1/60);
 assert.notDeepEqual(node.position,before);assert.deepEqual(wreck.position,node.position);assert.deepEqual(wreck.velocity,[0,0,0]);assert.equal(wreck.driftActive,false);
 assert.ok(Math.hypot(...node.position.map((v,i)=>v-before[i]))<7);
});
test('loose cargo drifts briefly and settles even with salvage controls held',()=>{
 const {session,save}=tutorialFixture('land-mining');session.pickupStore=new EntityStore(8);session.pickups=[];session.pickupCounter=0;save.player.dockedAt=undefined;save.player.position.splice(0,3,0,0,0);save.player.prevPosition=new Float64Array(save.player.position);
 const pickup=session.spawnPickup('ore',[100,0,0],'combat'),read=()=>Array.from(session.pickupStore.pos.subarray(pickup.slot*3,pickup.slot*3+3));
 const before=read();save.player.mode='salvage';session.utilityActive=true;
 for(let i=0;i<600;i++)session.updatePickups(1/60);
 assert.notDeepEqual(read(),before);assert.ok(pickup.life>0);
 assert.deepEqual(Array.from(session.pickupStore.vel.subarray(pickup.slot*3,pickup.slot*3+3)),[0,0,0]);
 const settled=read();for(let i=0;i<60;i++)session.updatePickups(1/60);assert.deepEqual(read(),settled);
});

test('a wreck announces its best surviving item once and ordinary loot stays silent',()=>{
 const {session,events,save}=tutorialFixture(),sounds=[];
 session.audio.play=id=>sounds.push(id);
 for(const [rarity,summary] of [['common',null],['uncommon',null],['rare','RARE DROP'],['epic','EPIC DROP'],['named','LEGENDARY DROP']]){
  const item=createEquipmentRecord('pulse-cannon',{rarity});
  const contents=[{item:createEquipmentRecord('pulse-cannon')},{item}];
  const node=combatWreckNode({contents}),before=events.length;
  announceWreckDrop(session,{contents},node);
  if(!summary){assert.equal(events.length,before);assert.equal(node.lootPulseUntil,undefined);continue;}
  assert.equal(events.length,before+1);assert.match(events.at(-1)[0],/Pulse Laser/);
  assert.equal(events.at(-1)[3],summary);assert.equal(node.lootPulseUntil,save.world.time+3);
 }
 assert.deepEqual(sounds,['lootDrop','lootDrop','lootDrop']);
});

test('settling boxes flicker on independently without dimming a live sphere of the same grade',()=>{
 const res=createLootVisualResources(),node={radius:3,position:[0,0,0],lootRarity:'rare'};
 const flying=createLootVisual(node,res),steady=createLootVisual(node,res);
 for(const [age,lit] of [[0,false],[.4,false],[1.84,true],[1.89,false],[2.5,true]]){
  poseLoot(flying,age,{age},true);
  assert.equal(flying.userData.lootHalo.visible,lit);
  assert.equal(flying.userData.lootFrame.visible,lit);
  assert.equal(steady.userData.lootHalo.visible,true);
  assert.equal(steady.userData.lootHalo.scale.x,steady.userData.lootHalo.userData.radius);
 }
 disposeLootVisualResources(res);
});
