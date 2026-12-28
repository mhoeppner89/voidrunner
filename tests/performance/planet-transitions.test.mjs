import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LOCATIONS} from '../../src/game/data.js';
import {PlanetTransit,planetTransitPalette,PLANET_TRANSIT_DURATION} from '../../src/game/planetTransit.js';
import {DESCENT_PORTS,descentWorld} from '../../src/game/descentWorlds.js';
import {transitMix} from '../../src/game/transitAudio.js';

const hull=(w=3.4,h=1.4,l=4.2)=>{const pivot=new THREE.Group();pivot.add(new THREE.Mesh(new THREE.BoxGeometry(w,h,l).translate(0,h/2,0),new THREE.MeshBasicMaterial()));return pivot;};
const environment=new THREE.Texture(),pivot=hull(),shot=new PlanetTransit(pivot,environment,'vesper','entry');
const film=(id,direction,steps,visit)=>{shot.configure(pivot,environment,id,direction);shot.resize(1.78);for(let i=0;i<=steps;i++)visit(shot.update(i/steps),shot.flight,i/steps);};
const axes=()=>({forward:new THREE.Vector3(0,0,-1).applyQuaternion(shot.quaternion),belly:new THREE.Vector3(0,-1,0).applyQuaternion(shot.quaternion)});

test('every landable port descends and climbs without a jump, a dip or a hard cut',()=>{
 for(const direction of ['entry','exit'])for(const id of DESCENT_PORTS){
  const steps=PLANET_TRANSIT_DURATION[direction]/1000*30,view=new THREE.Vector3(),turned=new THREE.Quaternion();let last,first;
  assert.ok(PLANET_TRANSIT_DURATION[direction]>=5000&&PLANET_TRANSIT_DURATION[direction]<=8000);
  film(id,direction,steps,(pose,flight,t)=>{
   assert.ok(Object.values(pose).every(Number.isFinite),id);assert.ok(pose.fade>=0&&pose.fade<=1&&pose.scale===1);
   first??=pose.altitude;
   if(last!==undefined){
    assert.ok(direction==='entry'?pose.altitude<=last:pose.altitude>=last,`${id} ${direction} altitude ${t}`);
    assert.ok(shot.camera.position.distanceTo(view)<.75,`${id} ${direction} camera step ${t}`);
    assert.ok(shot.quaternion.angleTo(turned)<.15,`${id} ${direction} hull turn ${t}: ${shot.quaternion.angleTo(turned)}`);
   }
   last=pose.altitude;view.copy(shot.camera.position);turned.copy(shot.quaternion);
  });
  assert.ok(Math.abs(last-first)>250,'the film spans orbit and pad');
  for(const end of [0,1])assert.equal(shot.update(end).fade,0);
 }
});
test('hulls brake on their belly in air, on their drive without it, and climb nose first',()=>{
 for(const id of DESCENT_PORTS){
  const {air}=descentWorld(id);let burning=0,glowing=0;
  film(id,'entry',90,(pose,flight)=>{
   const {forward,belly}=axes(),along=forward.dot(shot.velocity);
   if(flight.heat>.4){glowing++;assert.ok(belly.dot(shot.velocity)>.3,`${id} belly into the stream`);assert.ok(along>.6,`${id} nose leads the wake`);}
   if(air==='vacuum'&&flight.thrust>1){burning++;assert.ok(along<-.98,`${id} burns against its motion`);}
   assert.ok(air!=='vacuum'||flight.heat===0&&flight.vapour===0,'no shock layer and no vapour without air');
  });
  assert.equal(glowing>0,air!=='vacuum');assert.equal(burning>0,air==='vacuum');
  film(id,'exit',90,(pose,flight,t)=>{
   const {forward}=axes();assert.equal(flight.heat,0);
   if(t>.2)assert.ok(forward.dot(shot.velocity)>.96,`${id} flies along its nose`);
   assert.ok(forward.y>-.01,`${id} never noses down`);
   assert.ok(shot.camera.position.dot(forward)>0,'departures are filmed from ahead, with the ground behind the engines');
  });
 }
});
test('hull, camera and sight line stay clear of the ground and of every port',()=>{
 const triangle=new THREE.Triangle(),near=new THREE.Vector3(),at=new THREE.Vector3(),eye=new THREE.Vector3(),ray=new THREE.Raycaster();
 for(const direction of ['entry','exit'])for(const id of DESCENT_PORTS){
  let faces;
  film(id,direction,36,(pose,flight,t)=>{
   const {scenery,camera}=shot,position=shot.port.mesh.geometry.attributes.position,index=shot.port.mesh.geometry.index;
   if(!faces){faces=[];for(let k=0;k<index.count;k+=3){const face=[0,1,2].map(n=>new THREE.Vector3().fromBufferAttribute(position,index.getX(k+n)));if(!face.every(p=>Math.hypot(p.x,p.z)<7))faces.push(face);}shot.port.mesh.updateMatrixWorld();shot.port.material.side=THREE.DoubleSide;}
   at.set(flight.x,flight.altitude,flight.z);eye.copy(camera.position).add(at);
   assert.ok(at.y-scenery.height(at.x,at.z)>4,`${id} ${direction} hull over ground ${t}`);
   for(let k=0;k<=8;k++){near.lerpVectors(at,eye,k/8);assert.ok(near.y>scenery.height(near.x,near.z)+1,`${id} ${direction} view over ground ${t}`);}
   if(at.y>95)return;
   for(const face of faces){triangle.set(...face);for(const [point,gap] of [[at,5],[eye,5]])assert.ok(triangle.closestPointToPoint(point,near).distanceTo(point)>gap,`${id} ${direction} port clearance ${t}`);}
   ray.set(eye,near.copy(at).sub(eye).normalize());ray.far=eye.distanceTo(at)-2;assert.equal(ray.intersectObject(shot.port.mesh).length,0,`${id} ${direction} clear view ${t}`);
  });
  shot.port.material.side=THREE.FrontSide;
 }
});
test('each port keeps its own ground, buildings and weather',()=>{
 const seeds=new Set(),planets=Object.values(LOCATIONS).filter(l=>l.kind==='planet');
 for(const p of planets){const style=planetTransitPalette(p.id);seeds.add(style.seed);assert.ok(style.sky&&style.land&&style.haze&&style.cloud);}
 assert.equal(seeds.size,planets.length);assert.equal(planetTransitPalette('vesper').water,0);assert.equal(planetTransitPalette('azure').water,1);
 const worlds=DESCENT_PORTS.map(id=>descentWorld(id));
 for(const key of ['recipe','style'])assert.equal(new Set(worlds.map(w=>w[key])).size,worlds.length,key);
 for(const id of DESCENT_PORTS){
  assert.ok(LOCATIONS[id],id);shot.configure(pivot,environment,id,'entry');const world=shot.world,airless=world.air==='vacuum';
  assert.equal(airless,!world.cloud);assert.equal('DECK' in shot.scenery.ground.defines,!airless);
  assert.equal(transitMix('entry',shot.soundKind,.5).air===0,airless,'wind needs air');
 }
 // Leaving again keeps the landscape and the buildings the pilot arrived over.
 const {land}=shot.scenery,{mesh}=shot.port;shot.configure(pivot,environment,DESCENT_PORTS.at(-1),'exit');
 assert.equal(shot.scenery.land,land);assert.equal(shot.port.mesh,mesh);
});
test('the camera backs off for large hulls and narrow screens',()=>{
 const corner=new THREE.Vector3();
 for(const size of [[.9,1.5,4],[4,1.2,3.9],[1.9,2,5.9],[4.4,2.1,4.7]])for(const direction of ['entry','exit']){
  const ship=hull(...size);shot.configure(ship,environment,'azure',direction);shot.resize(1.6);
  for(let i=0;i<=30;i++){shot.update(i/30);const {min,max}=shot.effects.box;for(let k=0;k<8;k++){corner.set(k&1?max.x:min.x,k&2?max.y:min.y,k&4?max.z:min.z).applyQuaternion(shot.quaternion).add(shot.origin3).project(shot.camera);assert.ok(Math.abs(corner.x)<.97&&Math.abs(corner.y)<.92,`${size} ${direction} ${i/30}`);}}
 }
 shot.resize(.46);assert.ok(shot.camera.zoom<1);shot.resize(2.16);assert.equal(shot.camera.zoom,1);
});
test('the same port keeps one light map for both directions and retires it when the site changes',()=>{
 const ship=hull(),film=new PlanetTransit(ship,environment,'azure','entry');
 const map=film.uniforms.uPortShadow.value;
 let retired=0;
 map.addEventListener('dispose',()=>retired++);
 assert.equal(map.format,THREE.RedFormat);
 assert.ok(map.image.data.length<=160*1024);
 assert.ok(map.image.data.some(x=>x>0)&&map.image.data.some(x=>!x));
 assert.equal(film.port.group.children.length,2);
 film.configure(ship,environment,'azure','exit');
 assert.equal(film.uniforms.uPortShadow.value,map);
 assert.equal(retired,0);
 film.configure(ship,environment,'vesper','entry');
 assert.notEqual(film.uniforms.uPortShadow.value,map);
 assert.equal(retired,1);
 film.dispose();
});
test('the shot borrows hull, reflections and chart, and releases only what it built',()=>{
 const original=new THREE.Scene(),ship=hull(),reflections=new THREE.Texture(),chart=new THREE.Texture({width:4,height:2}),borrowed=[],owned=new Set();original.add(ship);
 for(const part of [ship.children[0].geometry,ship.children[0].material,reflections,chart])part.addEventListener('dispose',()=>borrowed.push(part));
 const own=new PlanetTransit(ship,reflections,'azure','entry',chart),parts=[];
 assert.equal(ship.parent,own.scene);assert.equal(own.scene.environment,reflections);assert.equal(own.uniforms.uHasSurface.value,1);
 own.scene.traverse(o=>{if(!o.isMesh||ship.getObjectById(o.id)||own.effects.shells.getObjectById(o.id))return;parts.push(o.geometry,o.material);});
 parts.push(own.uniforms.uLand.value,own.uniforms.uNoise.value,own.uniforms.uPortShadow.value,own.effects.shell);for(const part of parts)part.addEventListener('dispose',()=>owned.add(part));
 original.add(ship);own.release();assert.equal(own.uniforms.uSurface.value,null);assert.equal(own.effects.shells.children.length,0,'no reference to the hull is left behind');assert.equal(owned.size,0,'the next film reuses its scenery');
 own.dispose();for(const part of new Set(parts))assert.ok(owned.has(part),part.name||part.type);assert.deepEqual(borrowed,[]);
});
