import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {CargoInstances, mineralVein, oreModel, SALVAGE_MODELS} from '../../src/game/cargoProps.js';
import {combatWreckNode} from '../../src/game/careerLoot.js';
import {pickupContainer,createLootVisualResources,createLootVisual,poseLoot,setLootVisualRarity} from '../../src/game/lootVisuals.js';
import {salvageShape,generateWreckNodes, wreckNodeCollisionMesh} from '../../src/game/worldData.js';
import {SpaceRenderer} from '../../src/game/render.js';
import {COMMODITIES, LOCATIONS} from '../../src/game/data.js';

test('cargo, mineral and salvage meshes share an atlas and fit the phone budgets',async()=>{
    const glb=await readFile(new URL('../../assets/models/props/cargo-salvage.glb',import.meta.url));
    const data=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
    assert.equal(data.images.length,1);
    assert.equal(data.materials.length,1);
    const sizes={CargoS:[3,3,3],CargoM:[6,3,3],CargoL:[12,4,4]};
    const limits={CargoS:300,CargoM:400,CargoL:500,Ore1:200,Ore2:200,Ore3:200,Plate:1200,Nacelle:1200,Rack:1200};
    assert.deepEqual(data.meshes.map(m=>m.name).sort(),Object.keys(limits).sort());
    for (const mesh of data.meshes) {
        assert.equal(mesh.primitives.length,1);
        const [{indices,attributes}]=mesh.primitives;
        assert.ok(data.accessors[indices].count/3<=limits[mesh.name],mesh.name);
        for (const channel of ['NORMAL','COLOR_0','TEXCOORD_0']) assert.ok(data.accessors[attributes[channel]]);
        const {min,max}=data.accessors[attributes.POSITION];
        const span=max.map((v,i)=>v-min[i]);
        if (sizes[mesh.name]) assert.deepEqual(span,sizes[mesh.name]);
        if (mesh.name.startsWith('Ore')) assert.ok(Math.max(...span)>=2 && Math.max(...span)<=3);
    }
});

test('manifest sizes distinguish ordinary cargo, salvage, detached stacks and single mission items',()=>{
    const cargo=quantity=>({kind:'cargo',commodity:'ore',quantity});
    const manifest=(contents,id='wreck-drop')=>combatWreckNode({id,contents,position:[0,0,0]});
    assert.equal(manifest([cargo(1)]).container,'CargoS');
    assert.equal(manifest([cargo(3)]).container,'CargoM');
    assert.equal(manifest([cargo(8)]).container,'CargoL');
    assert.equal(manifest([cargo(1)],'wreck-jettison-6').container,'CargoM');
    assert.equal(manifest([{kind:'cargo',commodity:'haven-scrip',quantity:3}]).container,'CargoS');
    assert.equal(pickupContainer({source:'jettison',commodity:'credits',amount:2500}),'CargoS');
    assert.equal(pickupContainer({source:'combat',commodity:'ellida-key',amount:1}),'CargoS');
    assert.equal(pickupContainer({source:'combat',commodity:'ore',amount:1}),'CargoL');
    assert.equal(pickupContainer({source:'jettison',commodity:'water',amount:4}),'CargoM');
    assert.equal(pickupContainer({source:'jettison',commodity:'water',amount:8}),'CargoL');
});

test('all salvage and ore variants are stable by id and independent of simulation draws',()=>{
    const nodes=generateWreckNodes(718,{});
    const models=new Set(),ores=new Set(),colors=new Set();
    for(const node of nodes) {
        const shape=salvageShape(node);
        assert.equal(shape,salvageShape({id:node.id}));
        models.add(SALVAGE_MODELS[shape]);
        assert.ok(wreckNodeCollisionMesh(node).radius<=node.radius*1.6);
        ores.add(oreModel(node.id));
    }
    assert.equal(models.size,3);
    assert.equal(ores.size,3);
    for(const id of Object.keys(COMMODITIES)) colors.add(mineralVein(id).getHex());
    assert.equal(colors.size,3);
    assert.notEqual(mineralVein('gold'),mineralVein('ore'));
    assert.notEqual(mineralVein('water'),mineralVein('ore'));
});

test('one growing container batch retains poses, painted bands, trade tints and delayed lights',()=>{
    const resources=createLootVisualResources(),parent=new THREE.Group();
    const props={geometry:new Map(Object.entries(resources.boxes)),paint:resources.hull,
        matrix:new THREE.Matrix4(),pickOnly:new THREE.MeshBasicMaterial({visible:false})};
    const pool=new CargoInstances(parent,props);
    const node={position:[0,0,0],lootRarity:'rare',container:'CargoM'};
    const root=createLootVisual(node,resources),trade=createLootVisual({...node,commodity:'water'},resources);
    const submit=target=>pool.submit(target,target.userData.container,target.userData.ink);
    pool.begin();
    for(let i=0;i<36;i++) {
        root.position.x=i;
        poseLoot(root,i,{age:i},true);
        submit(root);
    }
    submit(trade);
    pool.end();
    assert.equal(parent.children.length,1);
    const [batch]=parent.children;
    assert.equal(batch.count,37);
    assert.equal(batch.instanceMatrix.array[32*16+12],32);
    assert.ok(batch.instanceColor.getZ(0)>1 && batch.instanceColor.getZ(2)<=1);
    assert.ok(batch.instanceColor.getX(36)<0);
    setLootVisualRarity(root,resources,'common');
    pool.begin();submit(root);pool.end();
    assert.equal(batch.count,1);
    assert.deepEqual(batch.instanceColor.array.slice(0,3),new Float32Array(3));
    pool.begin();pool.end();
    assert.equal(batch.visible,false);
});

test('distant crates keep their signal without the cargo atlas until approach or drive staging',()=>{
    const r=Object.create(SpaceRenderer.prototype);
    let loads=0;
    Object.assign(r,{scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),systemId:'helios-verge',
        renderer:{},stopDockForecast(){},warmGatePortraits(){},discardArrivalStation(){},discardGateScenery(){},
        ensureStationModels(){},ensureCargoProps(){loads++;this.cargoProps={};}});
    const node={id:'distant',position:[15000,0,0],systemId:r.systemId,radius:3,remaining:1,lootRarity:'rare'};
    r.addCombatLootNode(node);r.updateCombatLootNodes();
    assert.equal(loads,0);
    assert.ok(r.combatLootMeshes.get(node.id).visible);
    r.prepareDestination(node.position);
    assert.equal(loads,1);
    r.cargoProps=undefined;node.remaining=0;
    r.prepareDestination(node.position);assert.equal(loads,1,'empty crate');
    node.remaining=1;r.camera.position.x=10000;r.updateCombatLootNodes();r.updateCombatLootNodes();
    assert.equal(loads,2,'a manual approach loads once');
    r.cargoProps=undefined;node.remaining=0;
    r.prepareDestination(LOCATIONS.shardbelt.position);
    assert.equal(loads,3,'the mining field prepares ore without waiting for a pickup');
});
