import * as THREE from 'three';
import { LOCATIONS } from './data.js';

// Positions and dimensions are in flight units relative to the named nav fix.
// One set of box transforms supplies the instanced scenery and the physics.
const sites = {};
const paint = {
    mirror:[0xaecdd0,.85,.19], frame:[0x515b65,.58,.65], enamel:[0xc0ad78,.45,.62],
    cargo:[0x526f76,.35,.76], oxide:[0x995d46,.45,.70], salvage:[0x878c89,.55,.76],
};
function add(site, material, position, size, tilt=[0,0,0]) {
    (sites[site]??=[]).push({material,position,size,tilt});
}

const coldShelf='thalassa:cold-shelf';
for(let i=0;i<3;i++){
    const x=(i-1)*190, y=70+22*i, z=190-i*140;
    const tilt=new THREE.Euler(-.27,i*.26-.25,-.09);
    const q=new THREE.Quaternion().setFromEuler(tilt);
    const panel=(material,offset,size)=>{
        const p=new THREE.Vector3(...offset).applyQuaternion(q);
        add(coldShelf,material,[x+p.x,y+p.y,z+p.z],size,tilt.toArray().slice(0,3));
    };
    panel('frame',[0,0,-2],[64,34,3.5]);
    for(let row=0;row<2;row++)for(let column=0;column<4;column++)
        panel('mirror',[(column-1.5)*15.5,(row-.5)*16,1],[14.7,15,2]);
    panel('enamel',[0,-25,-1],[8,16,8]);
}

const turntable='crosswind:turntable';
for(let lane=0;lane<3;lane++){
    const a=lane*Math.PI*2/3, x=Math.cos(a)*245,z=Math.sin(a)*245;
    const yaw=Math.PI/2-a,axis=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0));
    const module=(material,offset,size)=>{
        const v=new THREE.Vector3(...offset).applyQuaternion(axis);
        add(turntable,material,[x+v.x,v.y-34,z+v.z],size,[0,yaw,0]);
    };
    module('frame',[0,0,0],[65,5,142]);
    for(let j=0;j<4;j++)for(const side of [-1,1]){
        if(j===lane&&side===1)continue;
        const m=(j+lane)%3===0?'oxide':'cargo';
        module(m,[side*15,11,(j-1.5)*31],[26,17,28]);
        module('enamel',[side*15,14,(j-1.5)*31+14.2],[12,4,1]);
    }
}

const pocket='dovetail:demolition-pocket';
for(let i=0;i<3;i++){
    const x=-105-i*86,y=65+i*28,z=90-i*75;
    for(let j=0;j<4;j++){
        const tilt=[.06+j*.055,-.32+i*.3,.11*i];
        add(pocket,j===3&&i===1?'enamel':'salvage',[x+j*3,y+j*7,z+j*4],[59+i*7,4,45+j*3],tilt);
    }
}
const obstacles = {};
for (const [id, parts] of Object.entries(sites)) {
    const location=LOCATIONS[id];
    if (!location) continue;
    const solids=obstacles[location.systemId]??=[];
    parts.forEach(({position,size,tilt}, index)=>{
        const [x,y,z]=position.map((n,i)=>n+location.position[i]);
        const [hx,hy,hz]=size.map(n=>n/2), radius=Math.hypot(hx,hy,hz);
        const [qx,qy,qz,qw]=new THREE.Quaternion().setFromEuler(new THREE.Euler(...tilt)).toArray();
        solids.push({id:id+'-fixture-'+index,x,y,z,radius,losRadius:radius,collisionRadius:radius,maxReach:radius,shape:'box',box:{hx,hy,hz,qx,qy,qz,qw}});
    });
}
const empty=[];
export function marchSiteObstacles(systemId) {
    // Query stamps belong to the session's spatial grid, not the catalogue.
    return obstacles[systemId]?.map(obstacle=>({...obstacle}))??empty;
}

export function siteFixtureMesh(id) {
    const parts=sites[id];
    if(!parts)return undefined;
    const root=new THREE.Group(),cube=new THREE.BoxGeometry(),matrix=new THREE.Matrix4();
    const position=new THREE.Vector3(),orientation=new THREE.Quaternion(),size=new THREE.Vector3();
    for(const name of new Set(parts.map(part=>part.material))){
        const items=parts.filter(part=>part.material===name);
        const [color,metalness,roughness]=paint[name];
        const material=new THREE.MeshStandardMaterial({color,metalness,roughness,fog:false});
        const batch=new THREE.InstancedMesh(cube,material,items.length);
        items.forEach((part,index)=>{
            position.fromArray(part.position);orientation.setFromEuler(new THREE.Euler(...part.tilt));size.fromArray(part.size);
            batch.setMatrixAt(index,matrix.compose(position,orientation,size));
        });
        batch.name=name;batch.computeBoundingSphere();root.add(batch);
    }
    return root;
}
