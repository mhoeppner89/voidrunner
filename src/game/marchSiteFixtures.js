import * as THREE from '../../vendor/three.module.min.js';
import { LOCATIONS } from './data.js';
import {beaconKind, relayAttitude, beaconBoxes} from './beaconLayout.js';

// Positions and dimensions are in flight units relative to the named nav fix.
// One set of box transforms supplies the instanced scenery and the physics.
const sites = {};
const paint = {
    mirror:[0xaecdd0,.85,.19], frame:[0x515b65,.58,.65], enamel:[0xc0ad78,.45,.62],
    amberLamp:[0xf2b96e,.15,.35,0xffa44b], blueLamp:[0x98d8e0,.12,.33,0x59b8d1],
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

const pocket='dovetail:demolition-pocket';
for(let i=0;i<3;i++){
    const x=-105-i*86,y=65+i*28,z=90-i*75;
    for(let j=0;j<4;j++){
        const tilt=[.06+j*.055,-.32+i*.3,.11*i];
        add(pocket,j===3&&i===1?'enamel':'salvage',[x+j*3,y+j*7,z+j*4],[59+i*7,4,45+j*3],tilt);
    }
}
// These are working structures at the local nav fixes. The marker sits in
// clear space while the traffic or scan subject is visible alongside it.
function frame(site, x, y, z, width, height, finish='enamel') {
    for (const side of [-1, 1]) {
        add(site, finish, [x+side*width/2,y,z], [5,height,7]);
    }
    add(site,'frame',[x,y-height/2,z],[width+5,5,8]);
}
function cradle(site, x, y, z, length, parked) {
    for (const end of [-1,1]) frame(site,x,y,z+end*length*.32,44,32);
    add(site,'frame',[x,y-16,z],[9,4,length]);
    if (!parked) return;
    add(site,'salvage',[x,y+4,z],[29,17,length*.7]);
    add(site,'cargo',[x,y+6,z-length*.4],[20,12,length*.17]);
    for(const side of [-1,1])add(site,'oxide',[x+side*11,y+1,z+length*.4],[9,10,length*.19]);
}
function cargoStand(site, x, y, z, count, finish='cargo') {
    add(site,'frame',[x,y-7,z], [count*19+6,4,25]);
    for(let i=0;i<count;i++) {
        const cx=x+(i-(count-1)/2)*19;
        add(site,finish,[cx,y,z],[16,12,22]);
        add(site,'enamel',[cx,y,z+11.2],[7,4,1]);
    }
}

// Recorder recovered at the Dovetail salvage approach.
cradle('dovetail:foundry-recorder',33,-3,-21,58,true);

for (let i=0;i<3;i++) {
    const z=(i-1)*130;
    frame('anvil:hammer-scar',-55+i*44,18+i*5,z,83,56);
}
cradle('anvil:hammer-scar',144,40,160,145,false);
cradle('keelworks:transfer-recorder',55,-8,-25,85,true);
for(const side of [-1,1]) {
    const site='ash-register:ash-index', x=side*120;
    for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        add(site,side===1?'salvage':'cargo',[x+Math.cos(a)*22,33+Math.sin(a)*22,side*50],[4,19,74],[0,0,a]);
    }
    add(site,'frame',[x,5,side*50],[52,7,85]);
}
for(const side of [-1,1]){
    frame('lumen:ferry-crossing',side*142,side*28,side*95,58,27,side<0?'enamel':'cargo');
}
for(let i=0;i<5;i++){
    const site='keelward:breaker-ribs',z=(i-2)*110;
    add(site,'salvage',[-62+i*6,-39,z],[114,6,14],[0,0,.045*i]);
    add(site,'oxide',[-118+i*6,-4,z],[10,72,12],[0,0,.12*i]);
    if(i%2===0)add(site,'salvage',[-6+i*6,-17,z],[8,46,14],[0,0,-.13]);
}
for(let i=0;i<5;i++) {
    const x=92*Math.cos(i*.52),y=18*i,z=(i-2)*115;
    add('unmoored:tug-lamps','frame',[x,y,z],[5,17,5]);
    add('unmoored:tug-lamps','amberLamp',[x,y+9,z],[8,4,8]);
}
function dish(site,x,y,z,angle=0) {
    add(site,'frame',[x,y-7,z],[4,22,5]);
    add(site,'mirror',[x,y+9,z],[26,15,2],[.18,angle,0]);
    add(site,'enamel',[x,y+12,z+5],[3,4,10],[.18,angle,0]);
}
for(let i=0;i<3;i++){
    const x=-130+i*48,y=i*32,z=(i-1)*150,t=[.14*i,.56*i,.42*i];
    add('farwatch:dead-transit-pass','salvage',[x,y,z],[14,16,20],t);
    for(const sign of [-1,1])add('farwatch:dead-transit-pass','mirror',[x+sign*27,y,z],[37,3,26],t);
}
dish('parallax:aster-baseline',60,19,55,-.64);
for(let i=0;i<3;i++)add('parallax:skein-reflector','mirror',[59,32,55+i*14],[52,25,3],[0,-.8,.08*i]);
const vernier='sidereal:vernier-range';
for(let i=0;i<4;i++)add(vernier,'blueLamp',[-65+i*34,12+i*6,(i-1.5)*95],[6,7,6]);
for(let i=0;i<3;i++)dish('longwatch:cusp-receiver',-88+31*i,14,-99+i*97,.13);
dish('triskel:petrel-plumes',86,7,-70,.7);
for(let i=0;i<3;i++) {
    frame('lazaret:vented-arms',-110,23,(i-1)*88,63,78,'mirror');
    add('lazaret:vented-arms','enamel',[-142,50,(i-1)*88],[19,5,9]);
}

for(let i=0;i<2;i++)frame('ember-drift:kiln-mouth',-120+i*70,8,105-i*200,58,49,'oxide');
cradle('ember-drift:kiln-mouth',160,-18,-125,70,true);
const scaleRun='coppercut:work-scale-run-deep-cut';
for(const side of [-1,1]){
    const x=side*184,z=side*240,y=side*38;
    frame(scaleRun,x,y,z,98,52,'oxide');
    add(scaleRun,'salvage',[x,y-24,z],[105,6,80]);
    cargoStand(scaleRun,x+side*84,y-18,z,2,'oxide');
    for(let i=0;i<3;i++)add(scaleRun,'oxide',[side*(355+i*60),-160+i*170,z],[22,8,260],[.08,side*.09,-.04]);
}
for(let i=0;i<2;i++){
    const x=-120-i*55,z=140-i*240;
    frame('torchline:work-high-draw-collection-loop',x,21,z,62,47,'oxide');
    add('torchline:work-high-draw-collection-loop','salvage',[x,4,z],[12,11,75]);
}
for(let i=0;i<3;i++){
    const x=-95-i*46,z=(i-1)*75;
    frame('saltvault:transfer-hollow',x,25,z,47,44,'oxide');
    cargoStand('saltvault:transfer-hollow',x,11,z,2);
}
cradle('ironlock:distress-pod',29,11,27,30,false);
for(const side of [-1,1])dish('sable-cut:the-fork',side*153,side*41,side*108,side*.73);
cradle('hushstep:work-deadwater-service-drift',-106,23,-79,115,true);
dish('hushstep:passive-marker',19,4,-23,.39);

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
// These sites already had solid mission hardware alongside the old post.
// The lock now sits on the hardware. Cradles and traffic retain their own
// colliders. Plain navigation marks and the chapter relay stay intangible.
for (const id of ['sidereal:timing-buoy-one','sidereal:timing-buoy-two','sidereal:failed-clock',
    'triskel:sample-buoy','harrowbank:instrument-pod','ironlock:distress-pod','dovetail:foundry-recorder']) {
    const site = LOCATIONS[id], kind = beaconKind(id);
    const attitude = (kind === 'Relay' && relayAttitude(site)) || new THREE.Quaternion();
    const solids = obstacles[site.systemId] ??= [];
    for (const [index,[cx,cy,cz,w,h,d,pitch=0]] of beaconBoxes(kind).entries()) {
        const q = attitude.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),pitch));
        const center = new THREE.Vector3(cx,cy,cz).applyQuaternion(attitude).add(new THREE.Vector3(...site.position));
        const radius = Math.hypot(w,h,d)/2;
        solids.push({id:id+'-hardware-'+index, x:center.x,y:center.y,z:center.z,
            radius,losRadius:radius,collisionRadius:radius,maxReach:radius,shape:'box',
            box:{hx:w/2,hy:h/2,hz:d/2,qx:q.x,qy:q.y,qz:q.z,qw:q.w}});
    }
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
        const [color,metalness,roughness,emissive=0]=paint[name];
        const material=new THREE.MeshStandardMaterial({color,metalness,roughness,emissive,fog:false});
        const batch=new THREE.InstancedMesh(cube,material,items.length);
        items.forEach((part,index)=>{
            position.fromArray(part.position);orientation.setFromEuler(new THREE.Euler(...part.tilt));size.fromArray(part.size);
            batch.setMatrixAt(index,matrix.compose(position,orientation,size));
        });
        batch.name=name;batch.computeBoundingSphere();root.add(batch);
    }
    return root;
}
