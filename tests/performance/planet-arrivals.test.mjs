import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {PlanetTransit} from '../../src/game/planetTransit.js';
import {DESCENT_PORTS} from '../../src/game/descentWorlds.js';
import {APPROACH} from '../../src/game/descentApproach.js';
import {LANDMARK_PORTS} from '../../src/game/descentLandmarks.js';
import {movedPoint} from '../../src/game/descentPort.js';

const hull=(w,h,l)=>{const pivot=new THREE.Group();pivot.add(new THREE.Mesh(new THREE.BoxGeometry(w,h,l).translate(0,h/2,0),new THREE.MeshBasicMaterial()));return pivot;};
const environment=new THREE.Texture(),pivot=hull(3.4,1.4,4.2),shot=new PlanetTransit(pivot,environment,'vesper','entry');
// Triangles that stand still, and every moving craft or rotor as its own list.
function solids(port){
 const {position,motion}=port.mesh.geometry.attributes,index=port.mesh.geometry.index,still=[],groups=new Map(),point=new THREE.Vector3();
 for(let k=0;k<index.count;k+=3){
  const ids=[0,1,2].map(n=>index.getX(k+n)),i=ids[0],way=[motion.getX(i),motion.getY(i),motion.getZ(i),motion.getW(i)];
  if(way.some(Boolean)){const key=way.join();if(!groups.has(key))groups.set(key,{way,ids:new Set(),faces:[]});const g=groups.get(key);g.faces.push(ids);for(const n of ids)g.ids.add(n);}
  else still.push(ids.map(n=>new THREE.Vector3().fromBufferAttribute(position,n)));
 }
 return {still,movers:[...groups.values()].map(g=>({...g,ids:[...g.ids]})),at:(i,seconds)=>movedPoint(position,motion,port.shared.uAxle.value,i,seconds,point)};
}
// Course coordinates, as the landmark tables are written: ahead, right, up.
const where=p=>{const c=shot.port.course,h=shot.hand;return [-Math.sin(c)*p.x-Math.cos(c)*p.z,h*(Math.cos(c)*p.x-Math.sin(c)*p.z),p.y].map(Math.round).join();};
const course=p=>{const c=shot.port.course,h=shot.hand,x=p.x;return p.set(-Math.sin(c)*x-Math.cos(c)*p.z,p.y,h*(Math.cos(c)*x-Math.sin(c)*p.z));},label=p=>[p.x,p.z,p.y].map(Math.round).join();
const box=face=>new THREE.Box3().setFromPoints(face);

test('every port has its own approach and landmarks, and both hands are flown',()=>{
 assert.deepEqual([...LANDMARK_PORTS].sort(),[...DESCENT_PORTS].sort());assert.deepEqual(Object.keys(APPROACH).sort(),[...DESCENT_PORTS].sort());
 assert.deepEqual(new Set(Object.values(APPROACH).map(p=>p.side)),new Set([1,-1]));
 const looks=new Set();for(const id of DESCENT_PORTS){shot.configure(pivot,environment,id,'entry');shot.update(.8);looks.add(shot.camera.position.toArray().map(n=>n.toFixed(1)).join());}
 assert.equal(looks.size,DESCENT_PORTS.length,'no two finals share a camera');
});
test('mirrored ports face outward and stay inside the mobile geometry budget',()=>{
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3();
 for(const id of DESCENT_PORTS){
  shot.configure(pivot,environment,id,'entry');const g=shot.port.mesh.geometry,{position,normal}=g.attributes;let wrong=0;
  for(let k=0;k<g.index.count;k+=3){
   const [i,j,l]=[0,1,2].map(m=>g.index.getX(k+m));a.fromBufferAttribute(position,i);b.fromBufferAttribute(position,j).sub(a);c.fromBufferAttribute(position,l).sub(a);b.cross(c);
   if(b.lengthSq()>1e-8&&b.dot(n.fromBufferAttribute(normal,i))<0)wrong++;
  }
  assert.equal(wrong,0,`${id} winding`);
  assert.ok(g.index.count/3<=12000,`${id} ${g.index.count/3} triangles`);assert.ok(position.count<=24000,`${id} ${position.count} vertices`);
  assert.ok(shot.port.lamps.geometry.instanceCount<=200);assert.ok((shot.port.plumes.mesh?.geometry.instanceCount??0)<=160);
  assert.ok(shot.port.group.children.length<=3,'solids, lamps and at most one plume draw');
  assert.equal(shot.world.air==='vacuum'&&Boolean(shot.port.plumes.mesh),false,`${id} steam needs air`);
 }
});
test('the pilot, the camera and the view stay clear of landmarks and traffic',()=>{
 const faults=[],near=new THREE.Vector3(),at=new THREE.Vector3(),eye=new THREE.Vector3(),triangle=new THREE.Triangle(),ray=new THREE.Ray(),hit=new THREE.Vector3();
 const face=[0,1,2].map(()=>new THREE.Vector3()),ships=[pivot,hull(4.4,2.1,4.7)];
 for(const id of DESCENT_PORTS)for(const direction of ['entry','exit'])for(const ship of ships){
  shot.configure(ship,environment,id,direction);shot.resize(1.78);const parts=solids(shot.port),faces=parts.still.filter(f=>!f.every(p=>Math.hypot(p.x,p.z)<7)).map(f=>({f,b:box(f)}));
  for(let step=0;step<=76;step++){
   const t=step/76,seconds=t*shot.duration/1000;shot.update(t);const f=shot.flight;at.set(f.x,f.altitude,f.z);eye.copy(shot.camera.position).add(at);
   if(at.y>110)continue;
   const reach=new THREE.Box3().setFromPoints([at,eye]).expandByScalar(6);ray.origin.copy(eye);ray.direction.copy(at).sub(eye);const long=ray.direction.length();ray.direction.divideScalar(long);
   for(const {f:tri,b} of faces){
    if(!b.intersectsBox(reach))continue;triangle.set(...tri);
    for(const p of [at,eye])if(triangle.closestPointToPoint(p,near).distanceTo(p)<5)faults.push(`${id} ${direction} solid ${where(near)} ${t.toFixed(2)}`);
    if(ray.intersectTriangle(...tri,false,hit)&&hit.distanceTo(eye)<long)faults.push(`${id} ${direction} view ${where(hit)} ${t.toFixed(2)}`);
   }
   for(const m of parts.movers){
    // The bounds of a long train or a crane say little. Go down to its faces.
    const bounds=new THREE.Box3();for(const i of m.ids)bounds.expandByPoint(parts.at(i,seconds));
    if(!bounds.intersectsBox(reach))continue;
    for(const f of m.faces){
     f.forEach((i,n)=>face[n].copy(parts.at(i,seconds)));triangle.set(...face);
     for(const p of [at,eye])if(triangle.closestPointToPoint(p,near).distanceTo(p)<5)faults.push(`${id} ${direction} traffic ${where(near)} ${t.toFixed(2)}`);
     if(ray.intersectTriangle(...face,false,hit)&&hit.distanceTo(eye)<long)faults.push(`${id} ${direction} traffic view ${where(hit)} ${t.toFixed(2)}`);
    }
   }
  }
 }
 assert.deepEqual([...new Set(faults)],[]);
});
test('craft fly nose first, never restart and never pass through the port, the ground or each other',()=>{
 const faults=[],axis=new THREE.Vector3(),p=new THREE.Vector3(),triangle=new THREE.Triangle(),near=new THREE.Vector3();
 for(const id of DESCENT_PORTS){
  shot.configure(pivot,environment,id,'entry');const parts=solids(shot.port),faces=parts.still.map(f=>(f.forEach(course),{f,b:box(f)})),craft=parts.movers.filter(m=>!m.way[3]);
  assert.ok(craft.length>=3,`${id} is a working port`);
  const c=shot.port.course,h=shot.hand,ground={fx:-Math.sin(c),fz:-Math.cos(c),rx:h*Math.cos(c),rz:-h*Math.sin(c)};
  const large=b=>b.max.x-b.min.x>25||b.max.z-b.min.z>25;
  for(let seconds=0;seconds<=7.6;seconds+=.38){
   const boxes=craft.map(m=>{const b=new THREE.Box3();for(const i of m.ids)b.expandByPoint(course(parts.at(i,seconds)));return b;});
   boxes.forEach((b,i)=>{
    const name=`${id} craft ${i} way ${craft[i].way.map(n=>n.toFixed(0))} at ${label(b.getCenter(p))} ${seconds.toFixed(1)}s`;
    const {fx,fz,rx,rz}=ground,floor=shot.scenery.height(fx*p.x+rx*p.z,fz*p.x+rz*p.z);if(b.max.y<floor+.8)faults.push(`${name} underground`);
    for(let j=i+1;j<boxes.length;j++)if(craft[i].way.join()!==craft[j].way.join()&&!large(b)&&!large(boxes[j])&&b.intersectsBox(boxes[j]))faults.push(`${name} meets ${j}`);
    // Travelling wheels touch what they roll on. Anything above that is a hit.
    const body=b.clone();body.min.y+=.9;if(body.max.y<=body.min.y)return;
    if(large(b))return;
    for(const {f,b:fb} of faces)if(fb.intersectsBox(body)&&body.intersectsTriangle(triangle.set(...f))){triangle.closestPointToPoint(p,near);faults.push(`${name} hits ${label(near)}`);break;}
   });
  }
  // Engine lamps trail their hull: the nose leads along the way it moves.
  const lamps=shot.port.lamps.geometry.attributes;
  for(const m of craft){
   axis.set(m.way[0],0,m.way[2]);if(axis.length()<5.6)continue;axis.normalize();const b=new THREE.Box3();for(const i of m.ids)b.expandByPoint(parts.at(i,0));const mid=b.getCenter(new THREE.Vector3());
   for(let i=0;i<lamps.at.count;i++){
    if(['X','Y','Z'].some((k,n)=>Math.abs(lamps.way[`get${k}`](i)-m.way[n])>1e-4))continue;p.fromBufferAttribute(lamps.at,i);if(!b.clone().expandByScalar(1).containsPoint(p))continue;
    if(lamps.tone.getZ(i)>lamps.tone.getX(i)*1.5&&lamps.tone.getW(i)>=.23&&p.sub(mid).dot(axis)>0)faults.push(`${id} engine ahead of the nose`);
   }
  }
 }
 assert.deepEqual([...new Set(faults)],[]);
});
