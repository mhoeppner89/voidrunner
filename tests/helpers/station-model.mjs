import {STATION_DOCKS} from '../../src/game/stationDocks.js';
import {careerPortId} from '../../src/game/sectorLocations.js';
// The authored geometry is keyed by model, while flight uses the serviced port.
export const stationDockFixtures = Object.fromEntries(Object.entries(STATION_DOCKS).map(([model, spec]) => [careerPortId(model), spec]));
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {stationModelOffsetZ,stationVisualSurfaceRadius} from '../../src/game/stationTraffic.js';
import {stationYaw,stationRotatePoint} from '../../src/game/stationOrientation.js';
import {LOCATIONS} from '../../src/game/data.js';
import {stationModelPath} from '../../src/game/stationTemplates.js';

// Read the shipping vertices and node transforms without a browser decoder.
export function modelGeometry(assetPath) {
    const b=fs.readFileSync(new URL(`../../${assetPath}`,import.meta.url));
    const jsonLength=b.readUInt32LE(12), gltf=JSON.parse(b.toString('utf8',20,20+jsonLength));
    const binary=20+jsonLength+8;
    function attribute(index,size) {
        const a=gltf.accessors[index],view=gltf.bufferViews[a.bufferView];
        const bytes=({5126:4,5125:4,5123:2,5121:1})[a.componentType];
        const values=a.componentType===5126?new Float32Array(a.count*size):new Uint32Array(a.count*size);
        for(let i=0;i<a.count;i++) for(let j=0;j<size;j++) {
            const offset=binary+(view.byteOffset??0)+(a.byteOffset??0)+i*(view.byteStride??size*bytes)+j*bytes;
            values[i*size+j]=a.componentType===5126?b.readFloatLE(offset):bytes===4?b.readUInt32LE(offset):bytes===2?b.readUInt16LE(offset):b.readUInt8(offset);
        }
        return new THREE.BufferAttribute(values,size);
    }
    const nodes=gltf.nodes.map(node=>{
        const group=new THREE.Group();
        group.name=node.name??'';
        if(/^socket_(cargo|turret)_/.test(group.name))group.userData.stationProp=node.extras;
        if(/^socket_dock_\d+$/.test(group.name))group.userData.dockSocket=node.extras;
        if(node.matrix){group.matrix.fromArray(node.matrix);group.matrixAutoUpdate=false;}
        else {if(node.translation)group.position.fromArray(node.translation);if(node.rotation)group.quaternion.fromArray(node.rotation);if(node.scale)group.scale.fromArray(node.scale);}
        if(node.mesh!==undefined) for(const p of gltf.meshes[node.mesh].primitives) {
            assert.equal(p.mode??4,4);
            const geo=new THREE.BufferGeometry();geo.setAttribute('position',attribute(p.attributes.POSITION,3));if(p.indices!==undefined)geo.setIndex(attribute(p.indices,1));
            const material=new THREE.MeshBasicMaterial();
            material.name=gltf.materials?.[p.material]?.name??'';
            group.add(new THREE.Mesh(geo,material));
        }
        return group;
    });
    gltf.nodes.forEach((n,i)=>{for(const c of n.children??[])nodes[i].add(nodes[c]);});
    const root=new THREE.Group();for(const i of gltf.scenes[gltf.scene??0].nodes)root.add(nodes[i]);
    return root;
}

// 'authored' keeps the station heading used to write the Blender checks.
export function stationModel(id, {authored = false} = {}) {
    const root=modelGeometry(stationModelPath(LOCATIONS[id]));
    root.scale.setScalar(stationVisualSurfaceRadius(id)/100);
    if(authored){root.position.set(0,0,stationModelOffsetZ(id));return root;}
    root.position.fromArray(stationRotatePoint(id,[0,0,stationModelOffsetZ(id)]));root.rotation.y=stationYaw(id);
    return root;
}
