import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createHullSilhouette} from '../../src/game/shipHorizon.js';
import {SHIP_COLLIDERS} from '../../src/game/shipCollision.js';
import {GLB_SHIP_CONFIG} from '../../src/game/shipModels.js';
import {FIGHTER_PAINTS} from '../../src/game/fleetPaintCatalog.js';
import {paletteForFaction} from '../../src/game/voxelModels.js';
import {SpaceRenderer,npcShipScaleForVariant} from '../../src/game/render.js';

test('unpainted fighters already have their flight shape, picking tags, scale and exact nozzle positions',()=>{
    const r=Object.assign(Object.create(SpaceRenderer.prototype),{radialTexture:()=>new THREE.Texture()});
    const rotation=new THREE.Vector3(0,1,0);
    for(const variant of [...Object.keys(FIGHTER_PAINTS),'lancer','atlas-freighter','concord-cruiser']){
        const config=GLB_SHIP_CONFIG[variant],collider=SHIP_COLLIDERS[variant];
        const indices=collider.meshIndices.slice(),positions=collider.meshVerts.slice();
        const root=r.createShipMesh({variant,id:'pilot',role:'pirate',faction:'pirates'});
        const shell=root.getObjectByName('approach-'+variant);
        assert.ok(shell?.isMesh && shell.visible);
        assert.equal(shell.userData.targetId,'pilot');
        assert.equal(shell.geometry.attributes.position.array,collider.meshVerts);
        assert.equal(shell.geometry.index.array,collider.meshIndices);
        assert.equal(root.scale.x,(config.baseScale??(variant==='atlas-freighter'?.92:1))*npcShipScaleForVariant(variant));
        root.userData.engineFlares.forEach((f,i)=>{
            const nozzle=new THREE.Vector3(...config.enginePorts[i]).applyAxisAngle(rotation,config.yaw).multiplyScalar(config.scale);
            assert.ok(nozzle.distanceTo(f.position)<.001,variant);
        });
        r.disposeObject(root);
        assert.deepEqual(collider.meshVerts,positions);
        assert.deepEqual(collider.meshIndices,indices);
    }
});

test('two pilots borrowing a profile can have separate paint and independent lifetimes',()=>{
    const model=faction=>createHullSilhouette('jackal',GLB_SHIP_CONFIG.jackal,paletteForFaction(faction,faction==='pirates'));
    const a=model('pirates'),b=model('concord');
    const g=a.group.children[0].geometry,h=b.group.children[0].geometry;
    assert.notEqual(a.hullMaterial,b.hullMaterial);
    assert.notDeepEqual(g.attributes.color.array,h.attributes.color.array);
    assert.equal(g.attributes.position.array,h.attributes.position.array);
    let disposed=false;
    h.addEventListener('dispose',()=>disposed=true);
    g.dispose();
    assert.equal(disposed,false);
});
