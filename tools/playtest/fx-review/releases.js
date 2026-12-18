// Small fixed-step flight fixture. Use the real store, launch paths, pickup
// renderer and smoke batch, with collection disabled by the distant pilot.
import * as THREE from 'three';
import {loadPreviewGlb} from '../../../src/game/shipPreview.js';
import {GameSession} from '../../../src/game/game.js';
import {EntityStore} from '../../../src/game/entityStore.js';
import {SpaceRenderer,npcShipScaleForVariant} from '../../../src/game/render.js';
import {ShipDamageFx} from '../../../src/game/shipDamageFx.js';
import {launchPod} from '../../../src/game/careerEjection.js';
import {launchCargo} from '../../../src/game/pickupLaunch.js';
import {throwWreck} from '../../../src/game/careerLoot.js';
import {placeWreck} from '../../../src/game/lootSeparation.js';
import {createLootVisualResources,createLootVisual,poseLoot} from '../../../src/game/lootVisuals.js';
import {CargoProps,CargoInstances} from '../../../src/game/cargoProps.js';
import {createHullDebris} from '../../../src/game/explosionFx.js';

export async function releaseReview({scene,camera,fx,hull,effects,explode,focus,mode}) {
    const loot=mode==='loot', variant=loot?'atlas-freighter':'scrapper';
    const fighter=loot && await loadPreviewGlb('scrapper');
    if(fighter){
        fighter.scale.multiplyScalar(npcShipScaleForVariant('scrapper'));
        fighter.position.set(-21,0,0);
        fighter.rotation.y+=.75;
        scene.add(fighter);
    }
    const ship={id:'review',variant,position:loot?[23,7,-9]:[0,0,0],velocity:[0,0,0],hull:1,
        rotation:new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),loot?-.64:0).toArray()};
    hull.position.fromArray(ship.position);
    hull.quaternion.fromArray(ship.rotation);
    hull.scale.setScalar(npcShipScaleForVariant(variant));
    hull.updateMatrixWorld(true);
    const smoke=new ShipDamageFx(scene);
    const renderer=Object.assign(Object.create(SpaceRenderer.prototype),{
        scene,camera,laserFx:fx,shipDamageFx:smoke,dynamicRoot:new THREE.Group(),pickupMeshes:new Map(),
        pickupSyncRevision:0,tmpPrevPos:new THREE.Vector3(),combatLootResources:createLootVisualResources(),
    });
    scene.add(renderer.dynamicRoot);
    if (loot) {
        renderer.cargoProps=new CargoProps();
        await renderer.cargoProps.ready;
        renderer.pickupInstances=new CargoInstances(renderer.dynamicRoot,renderer.cargoProps);
        renderer.dropInstances=new CargoInstances(scene,renderer.cargoProps);
    }
    const session=Object.assign(Object.create(GameSession.prototype),{
        renderer,ships:[ship],pickups:[],pickupStore:new EntityStore(),pickupCounter:0,
        save:{world:{seed:7,time:0},player:{position:[0,0,10000],hull:0}},playerStats:()=>({}),
        playWorldSound(){},tmpP0:new THREE.Vector3(),tmpP1:new THREE.Vector3(),tmpP4:new THREE.Vector3(),
    });
    const boxes=[];
    let active=false,accumulator=0;
    function start() {
        for(const box of boxes)scene.remove(box.mesh);
        boxes.length=0;
        session.save.world.combatWrecks={};
        smoke.clear();
        renderer.pickupFx?.clear();
        for(const p of session.pickups)session.pickupStore.free(p.slot);
        session.pickups.length=0;
        renderer.syncPickups([],session.pickupStore);
        session.save.world.time=accumulator=0;
        session.pickupCounter=0;
        active=true;
        if(!loot)launchPod(session,ship);
        else {
            const center=fighter.position.toArray();
            explode(center,1.6);
            const debris=createHullDebris(center,1,[0,0,0]);
            scene.add(debris.object);
            effects.push(debris);
            for(const [velocity,lootRarity] of [[[-1,-.38,.22],'rare'],[[.55,-.84,.5],'common']]){
                const box={id:lootRarity,position:[...center],velocity,driftActive:true,radius:3,contents:[{}],lootRarity};
                throwWreck(box,{},[10.5,2.8,9]);
                placeWreck(session,box);
                session.save.world.combatWrecks[box.id]=box;
                box.mesh=createLootVisual(box,renderer.combatLootResources);
                scene.add(box.mesh);
                boxes.push(box);
            }
            for(let i=0;i<3;i++)launchCargo(session,ship,'water',2,i);
        }
        tick(0);
    }
    function tick(dt){
        if(!active)return;
        accumulator+=dt;
        while(accumulator+1e-8>=1/60){
            accumulator-=1/60;
            session.save.world.time+=1/60;
            session.updatePickups(1/60);
        }
        const t=renderer.skyTime=session.save.world.time;
        renderer.dropInstances?.begin();
        for(const box of boxes){
            box.mesh.position.fromArray(box.position);
            poseLoot(box.mesh,t,box.blast,true);
            renderer.dropInstances.submit(box.mesh,box.mesh.userData.container,box.mesh.userData.ink);
        }
        renderer.dropInstances?.end();
        if(loot)fighter.visible=t<.09;
        else focus.y=1.5+session.pickupStore.pos[1]*.48;
        smoke.begin(dt,camera);
        renderer.pickupFx.update(dt,smoke);
        smoke.end();
        renderer.syncPickups(session.pickups,session.pickupStore);
    }
    return {start,tick};
}
