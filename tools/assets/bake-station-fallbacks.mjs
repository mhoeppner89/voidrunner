// node --import ./tests/helpers/offline-imports.mjs tools/assets/bake-station-fallbacks.mjs
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import * as THREE from 'three';
import {MeshoptSimplifier} from 'meshoptimizer';
import {STATION_ARCHIVE_MAGIC} from '../../src/game/stationArchives.js';
import {stationGeometryKey} from '../../src/game/stationLod.js';
import {closedStationSolids} from './station-closed-solids.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {SYSTEMS} from '../../src/game/galaxy.js';
import {buildGlbScene} from '../../src/game/glbLoader.js';
import {stationModelId,stationModelPath} from '../../src/game/stationTemplates.js';
import {addStationDressing,paintStation,stationFinish} from '../../src/game/stationDressing.js';
import {addStationOccupants} from '../../src/game/stationOccupants.js';
import {loadStationAssemblyShip,stationOccupantScale} from '../../src/game/render.js';
import {stationVisualSurfaceRadius} from '../../src/game/stationTraffic.js';
import {stationYaw} from '../../src/game/stationOrientation.js';
import {createTransferFixtures} from '../../src/game/marchScenery.js';

await MeshoptSimplifier.ready;
const meanColors=new Map();
const scratch=mkdtempSync(join(tmpdir(),'voidrunner-station-bake-'));
process.on('exit',()=>rmSync(scratch,{recursive:true,force:true}));
globalThis.createImageBitmap=async blob=>{
    const bytes=Buffer.from(await blob.arrayBuffer()),key=createHash('sha256').update(bytes).digest('hex');
    if(!meanColors.has(key)){
        // The last albedo mip represents a distant textured panel. Average in linear light.
        const path=join(scratch,key);
        writeFileSync(path,bytes);
        const rgb=JSON.parse(execFileSync('python3',['-c',`import json,sys
from PIL import Image
im=Image.open(sys.argv[1]).convert("RGB")
linear=lambda x: x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
print(json.dumps([sum(n*linear(i/255) for i,n in enumerate(c.histogram()))/(im.width*im.height) for c in im.split()]))`,path]));
        meanColors.set(key,new THREE.Color(...rgb));
    }
    return {width:1,height:1,mean:meanColors.get(key)};
};
const masters=new Map();
async function load(url){
    const path=url.startsWith('file:')?fileURLToPath(url):url;
    let bytes=masters.get(path);
    if(!bytes){const b=await readFile(path);bytes=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);masters.set(path,bytes);}
    return buildGlbScene(bytes,undefined,{omitDetailMaps:true});
}
function collect(root){
    root.updateMatrixWorld(true);
    const groups=[],paints=new Map(),instance=new THREE.Matrix4(),transform=new THREE.Matrix4(),point=new THREE.Vector3(),tint=new THREE.Color();
    root.traverseVisible(mesh=>{
        if(!mesh.isMesh)return;
        const material=mesh.material,geometry=mesh.geometry,positions=geometry.attributes.position;
        for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
            transform.copy(mesh.matrixWorld);
            if(mesh.isInstancedMesh){mesh.getMatrixAt(i,instance);transform.multiply(instance);}
            tint.setRGB(1,1,1);if(mesh.instanceColor)mesh.getColorAt(i,tint);
            const key=material.id+'/'+tint.getHex();
            let g=paints.get(key);
            if(!g){
                const color=material.color.clone().multiply(tint);
                if(material.map?.image?.mean)color.multiply(material.map.image.mean);
                if(material.emissive){const emission=material.emissive.clone().multiplyScalar(material.emissiveIntensity);if(material.emissiveMap?.image?.mean)emission.multiply(material.emissiveMap.image.mean);color.add(emission);}
                g={points:[],indices:[],weld:new Map(),color:color.getHex()};paints.set(key,g);groups.push(g);
            }
            const remap=new Uint32Array(positions.count);
            for(let v=0;v<positions.count;v++){
                point.fromBufferAttribute(positions,v).applyMatrix4(transform);
                const x=Math.round(point.x*64),y=Math.round(point.y*64),z=Math.round(point.z*64),key=x+','+y+','+z;
                let index=g.weld.get(key);if(index===undefined){index=g.points.length/3;g.weld.set(key,index);g.points.push(x,y,z);}
                remap[v]=index;
            }
            const ix=geometry.index;
            for(let n=0;n<(ix?.count??positions.count);n++)g.indices.push(remap[ix?ix.getX(n):n]);
        }
    });
    return groups;
}
const blocks=[],blockIds=new Map();
function writeDelta(output,delta){
    let value=delta>=0?2*delta:-2*delta-1;
    while(value>=128){output.push((value&127)|128);value>>>=7;}
    output.push(value);
}
function bake(groups,error){
    const parts=[];
    for(const g of groups){
        const points=new Float32Array(g.points);
        const [indices]=MeshoptSimplifier.simplify(new Uint32Array(g.indices),points,3,Math.floor(g.indices.length*.035/3)*3,error,['Prune','ErrorAbsolute']);
        if(!indices.length){parts.push(null);continue;}
        const [remap,count]=MeshoptSimplifier.compactMesh(indices);
        if(count>65535)throw Error('Station LOD part exceeds 16-bit indices');
        const positions=new Int32Array(3*count);
        for(let v=0;v<remap.length;v++)if(remap[v]!==0xffffffff)for(let k=0;k<3;k++)positions[3*remap[v]+k]=points[3*v+k];
        const header=Buffer.alloc(8);header.writeUInt32LE(count);header.writeUInt32LE(indices.length,4);
        const bytes=[...header];
        for(let k=0;k<3;k++){
            let last=0;
            for(let v=k;v<positions.length;v+=3){writeDelta(bytes,positions[v]-last);last=positions[v];}
        }
        let last=0;
        for(const i of indices){writeDelta(bytes,i-last);last=i;}
        const packed=Buffer.from(bytes);
        const hash=createHash('sha256').update(packed).digest('hex');
        if(!blockIds.has(hash)){blockIds.set(hash,blocks.length);blocks.push(packed);}
        parts.push(blockIds.get(hash));
    }
    return parts;
}
const layouts={},ports={},solids={};
for(const l of Object.values(LOCATIONS).filter(l=>l.kind==='station')){
    const layout=stationModelId(l),palettes=[];
    for(let selection=0;selection<2;selection++){
        const station=await load(stationModelPath(l));
        if(!solids[layout]){
            const masks=solids[layout]=[];
            station.traverse(mesh=>{
                if(!mesh.isMesh)return;
                const m=mesh.material;
                const mask=m.side===THREE.DoubleSide && !m.transparent && !m.alphaTest && !m.polygonOffset && m.depthWrite
                    ?closedStationSolids(mesh.geometry):null;
                if(!mask?.neighbors.length){masks.push(null);return;}
                const adjacency=[];
                for(const delta of mask.neighbors)writeDelta(adjacency,delta);
                masks.push([stationGeometryKey(mesh.geometry),
                    Buffer.from(mask.labels.buffer),
                    Buffer.from(adjacency)]);
            });
        }
        if(l.stationTemplate)addStationDressing(station,l.faction,selection,selection,l.stationTemplate,l.systemId);
        else if(l.stationLayout)paintStation(station,stationFinish(l.faction,selection,l.stationLayout),l.systemId);
        // Keep the hull common to every port of this layout. Berths and fitted
        // ships can differ even on two stations with the same base GLB.
        const base=collect(station);
        if(!layouts[layout])layouts[layout]=bake(base,layout.includes('shipyard')?4:10);
        const extra=new THREE.Group();
        if(l.assemblyHull){const ship=await loadStationAssemblyShip(station,l,load);extra.add(ship);}
        if(!l.stationTemplate)await addStationOccupants(extra,layout,load,h=>stationOccupantScale(l.id,h));
        if(l.berthClasses?.some(b=>b!=='pad')){
            const rigs=createTransferFixtures(l);rigs.scale.setScalar(100/stationVisualSurfaceRadius(l.id));rigs.rotation.y=-stationYaw(l.id);extra.add(rigs);
        }
        const attachments=collect(extra);
        if(!selection)ports[l.id]={extra:bake(attachments,4),palettes};
        palettes.push([...base,...attachments].map(g=>g.color));
    }
}
const output=new URL('../../assets/station-lod/',import.meta.url);
await mkdir(output,{recursive:true});
const portsBySystem=Map.groupBy(Object.keys(ports),id=>LOCATIONS[id].systemId);
for(const system of Object.keys(SYSTEMS)){
    const directory={system,ports:{},solids:{},blocks:[]};
    const payload=[],local=new Map();
    let length=0;
    function store(bytes){
        if(local.has(bytes))return local.get(bytes);
        if(length%2){payload.push(Buffer.alloc(1));length++;}
        const index=directory.blocks.length;
        directory.blocks.push([length,bytes.length]);
        local.set(bytes,index);
        payload.push(bytes);
        length+=bytes.length;
        return index;
    }
    for(const id of portsBySystem.get(system)??[]){
        const layout=stationModelId(LOCATIONS[id]);
        const {extra,palettes}=ports[id];
        const parts=[...layouts[layout],...extra].map(index=>index===null?null:store(blocks[index]));
        directory.ports[id]={parts,palettes};
        directory.solids[layout]??=solids[layout].map(mask=>mask && [mask[0],store(mask[1]),store(mask[2])]);
    }
    const index=Buffer.from(JSON.stringify(directory));
    const header=Buffer.alloc(8);
    header.writeUInt32LE(STATION_ARCHIVE_MAGIC);header.writeUInt32LE(index.length,4);
    const raw=Buffer.concat([header,index,Buffer.alloc(index.length%2),...payload]);
    await writeFile(new URL(system+'.bin.gz',output),gzipSync(raw,{level:9}));
}
console.log(Object.keys(ports).length+' stations in '+Object.keys(SYSTEMS).length+' system archives');
