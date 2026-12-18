import * as THREE from 'three';
import {loadGlb} from './glbLoader.js';
import {freightDepot, getTransferApproach, lighterApron, mooringShoes} from './transferBerths.js';
import {stationModelOffsetZ, stationVisualSurfaceRadius} from './stationTraffic.js';
import {stationRotatePoint, stationYaw} from './stationOrientation.js';

const types={utility:'Utility',cargo:'Cargo',tanker:'Tanker',passenger:'Passenger',capital:'Capital'};
const halfSpan={utility:20,cargo:35,tanker:24,passenger:24,capital:47.5,kit:35};
const spineZ={utility:14,cargo:7,tanker:8,passenger:8,capital:10,kit:0};
const rearBeam={utility:-3,cargo:-19,tanker:-9,passenger:-9,capital:-11};
const axis=new THREE.Vector3(1,0,0);
export const transferModelUrl=new URL('../../assets/models/props/transfer-berths.glb',import.meta.url).href;

// Every node is a merged, vertex-occluded mesh. Each station needs its own
// material for the LOD coverage uniform. All nodes share one atlas and buffers.
export function transferPaint(source, accent, time) {
    const material=source.clone();
    material.side=THREE.FrontSide;
    material.fog=false;
    material.userData.borrowedTextures=true;
    material.customProgramCacheKey=()=>'transfer-enamel';
    material.onBeforeCompile=shader=>{
        shader.uniforms.portStripe={value:new THREE.Color(accent??0xe2aa46)};
        shader.uniforms.berthTime=time;
        shader.fragmentShader='uniform vec3 portStripe; uniform float berthTime;\n'+shader.fragmentShader
            .replace('#include <map_fragment>',`#include <map_fragment>
                vec2 tile=floor(vMapUv*8.);
                if (tile.x==4. && tile.y==2.) {
                    vec3 paint=diffuseColor.rgb;
                    diffuseColor.rgb=mix(paint,portStripe*(.57+paint.g*1.6),smoothstep(.02,.20,paint.b-paint.r));
                }`)
            .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
                if (tile.y==4. && tile.x<4.) {
                    float pulse=smoothstep(.72,.99,cos(berthTime*3.65));
                    vec3 lamp=tile.x==0. ? vec3(.22,2.38,2.56) : tile.x==1. ? vec3(1.,.45,.05)*(1.4+4.*pulse)
                        : tile.x==2. ? vec3(2.2,2.17,2.04) : vec3(1.48,.78,.26);
                    totalEmissiveRadiance+=lamp*smoothstep(.05,.4,diffuseColor.g);
                }`);
    };
    return material;
}

export class TransferModels {
    time={value:0};
    constructor(renderer) {
        this.ready=loadGlb(transferModelUrl,undefined,{renderer,transferPriority:'low'}).then(model=>{
            this.source=model;
            const atlas=model.getObjectByName('Depot').children[0].material.map;
            atlas.magFilter=THREE.NearestFilter;
            atlas.anisotropy=4;
            model.traverse(o=>{if(o.isMesh)o.geometry.userData.shared=true;});
            if(this.closed)this.dispose();
            else return model;
        }).catch(error=>console.warn('Transfer models unavailable',error));
    }
    dispose() {
        this.closed=true;
        this.source?.traverse(o=>o.geometry?.dispose());
        const paint=this.source?.getObjectByName('Depot').children[0].material;
        paint?.map.dispose();
        paint?.dispose();
    }
}

function part(source,name,paint) {
    const mesh=source.getObjectByName(name).children[0].clone();
    // The GLB loader freezes all local matrices, including the bare mesh.
    // These parts receive a new local transform during installation.
    mesh.matrixAutoUpdate=true;
    mesh.material=paint;
    mesh.castShadow=false;
    return mesh;
}
function quads(source,paint,root,x,y,z) {
    const mesh=new THREE.InstancedMesh(source.getObjectByName('Quad').children[0].geometry,paint,4);
    mesh.name='Station keeping';
    let index=0;
    for(const a of [-1,1])for(const b of [-1,1]){
        const matrix=new THREE.Matrix4().makeRotationZ(Math.atan2(b,a)-3*Math.PI/4);
        matrix.setPosition(a*x,b*y,z);
        mesh.setMatrixAt(index++,matrix);
    }
    root.add(mesh);
}
export function transferModule(source,type,paint,free=false) {
    const root=new THREE.Group();
    root.name=type+' transfer berth';
    root.add(part(source,types[type]??'FreeSpine',paint));
    if(free){
        const mast=part(source,'Solar',paint),radiators=part(source,'Radiators',paint);
        mast.position.z=rearBeam[type]??0;
        if(type==='cargo')mast.position.y=19;
        if(type==='utility')mast.position.set(0,7.8,-9);
        if(type==='passenger')mast.position.set(0,12.5,-10);
        if(type==='tanker')mast.position.y=14.8;
        radiators.position.z=spineZ[type];
        if(type==='capital')radiators.position.y=-1;
        root.add(mast,radiators);
        quads(source,paint,root,halfSpan[type]+1.05,2.75,spineZ[type]);
    }
    return root;
}

function truss(root,source,paint,from,to) {
    const beam=part(source,'Truss',paint), delta=to.clone().sub(from);
    beam.position.copy(from);
    beam.scale.x=delta.length()/32;
    beam.quaternion.setFromUnitVectors(axis,delta.normalize());
    root.add(beam);
}

// Find an actual mounting point on the station, including thin rings and
// asteroid attachments. A nominal station radius can end in empty space.
function mountingPoint(model,point) {
    const nearest=new THREE.Vector3(),v=new THREE.Vector3();
    const inverse=model.matrixWorld.clone().invert(),local=new THREE.Matrix4();
    let distance=Infinity;
    model.traverse(o=>{
        if(!o.isMesh || o.isInstancedMesh || o.userData.stationOccupant)return;
        local.multiplyMatrices(inverse,o.matrixWorld);
        const p=o.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
            v.fromBufferAttribute(p,i).applyMatrix4(local);
            const d=v.distanceToSquared(point);
            if(d<distance){nearest.copy(v);distance=d;}
        }
    });
    return nearest;
}

export function createTransferFixtures(location,source,time={value:0},station) {
    const group=new THREE.Group();
    group.name='Exterior transfer berths';
    const paint=transferPaint(source.getObjectByName('Depot').children[0].material,location.accent,time);
    const origin=new THREE.Vector3(...location.position);
    if(station){
        origin.add(new THREE.Vector3(...stationRotatePoint(location.id,[0,0,stationModelOffsetZ(location.id)])));
        group.scale.setScalar(100/stationVisualSurfaceRadius(location.id));
        group.rotation.y=-stationYaw(location.id);
        group.updateMatrix();
        station.updateMatrixWorld(true);
    }else{
        const {center,rotation}=freightDepot(location);
        const hub=new THREE.Group();
        hub.name='Orbital freight depot';
        hub.position.fromArray(center).sub(origin);
        hub.quaternion.copy(rotation);
        hub.add(part(source,'Depot',paint));
        quads(source,paint,hub,9.12,7.92,6.2);
        if(location.berthClasses.length>3)
            truss(hub,source,paint,new THREE.Vector3(0,0,7),new THREE.Vector3(0,0,50));
        group.add(hub);
        const deck=part(source,'Apron',paint),apron=lighterApron(location);
        deck.position.copy(apron.position).sub(origin);
        deck.quaternion.copy(apron.rotation);
        group.add(deck);
    }
    for(const type of location.berthClasses){
        if(type==='pad')continue;
        const berth=getTransferApproach(location,type);
        const module=transferModule(source,type,paint);
        module.position.fromArray(berth.fixture).sub(origin);
        module.quaternion.copy(berth.rotation);
        group.add(module);
        if(station){
            const from=module.position.clone().addScaledVector(new THREE.Vector3(...berth.outward),rearBeam[type]);
            const foot=mountingPoint(station,from.clone().applyMatrix4(group.matrix));
            truss(group,source,paint,from,foot.applyMatrix4(group.matrix.clone().invert()));
        }
    }
    group.traverse(object=>{
        if(object.matrixAutoUpdate)object.updateMatrix();
        object.matrixAutoUpdate=false;
    });
    return group;
}

// Mating plates are ship fittings. They leave with the ship, and never close
// an empty berth. The small Odin needs a crossbar to reach both grapples.
export function addMooringShoes(root,variant,type) {
    const shoes=mooringShoes(variant,type);
    if(!shoes.length)return;
    const block=type==='utility'||type==='capital';
    const geometry=block ? new THREE.BoxGeometry() : new THREE.CylinderGeometry(.5,.5,1,16).rotateZ(Math.PI/2);
    const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({roughness:.65,metalness:.43}),
        shoes.length*2+(variant==='astra'?1:0));
    const matrix=new THREE.Matrix4();
    let index=0;
    function fit(x,y,z,length,w,h,color) {
        mesh.setMatrixAt(index,matrix.makeScale(length,w,h).setPosition(x,y,z));
        mesh.setColorAt(index++,new THREE.Color(color));
    }
    for(const {position:[x,y,z],width,depth} of shoes){
        fit(x+depth/2,y,z,depth,width*.85,width*.85,0x383c3c);
        fit(x+.17,y,z,.34,width,width,block?0xce933f:0x848786);
    }
    if(variant==='astra')fit(-5.84,-.1,0,1.9,1.26,25,0x5c686c);
    mesh.name='Mooring hardpoints';
    root.add(mesh);
}
