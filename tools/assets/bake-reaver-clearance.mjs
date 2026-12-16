// Bake the same 5-degree visibility grid used by the other fighter turrets.
import {readFile,writeFile} from 'node:fs/promises';
import {Vector3,Raycaster,DoubleSide} from 'three';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {FLEET_EQUIPMENT} from '../../src/game/fleetEquipmentData.js';

globalThis.createImageBitmap=async()=>({width:1,height:1});
const bytes=await readFile('assets/models/ships/reaver.glb');
const hull=await buildGlbScene(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
hull.rotation.y=Math.PI;
hull.updateMatrixWorld(true);
hull.traverse(node=>{if(node.isMesh)node.material.side=DoubleSide;});
const spec=FLEET_EQUIPMENT.reaver;
const grids=spec.turrets.map(mount=>{
    const ray=new Raycaster(new Vector3(...mount.position)), grid=[];
    for(let el=-90;el<=90;el+=5)for(let az=-180;az<=180;az+=5){
        const a=az*Math.PI/180,e=el*Math.PI/180;
        ray.ray.direction.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
        const hit=ray.intersectObject(hull,true)[0];
        grid.push(hit?Number((hit.distance/spec.extents[2]).toFixed(6)):9999);
    }
    return grid;
});
const file='src/game/fleetTurretClearance.js';
const source=(await readFile(file,'utf8')).split('\nFLEET_TURRET_CLEARANCE.reaver =')[0].trimEnd();
await writeFile(file,source+'\nFLEET_TURRET_CLEARANCE.reaver = '+JSON.stringify(grids)+';\n');
