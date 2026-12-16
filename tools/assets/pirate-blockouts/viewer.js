// Both the grey review and the painted GLBs share this camera and projection.
import * as THREE from 'three';
import {studio} from './lighting.js';
import {createTurretModel} from '/src/game/turretModels.js';
import {TURRET_MODEL_DATA} from '/src/game/turretModelData.js';
const $=s=>document.querySelector(s);
const canvas=$('canvas'),stage=$('#stage');
const ren=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x101a22);
scene.add(new THREE.HemisphereLight(0xffffff,0xdddddd,.72));
const key=new THREE.DirectionalLight(0xffffff,2.7),rim=new THREE.DirectionalLight(0xffffff,1.35);
key.position.set(5,8,-3);rim.position.set(-5,3,7);scene.add(key,rim);
const root='/output/pirate-fighters-v3/';
const presets=await (await fetch(root+'cameras.json')).json();
const params=new URLSearchParams(location.search);
const art=params.has('paint')?await import('./painted.js'):null;
if(art)art.light(scene,ren);
const vector=([x,y,z])=>new THREE.Vector3(-x,z,y);
const cache=new Map();
const lens=new THREE.PerspectiveCamera(20,4/3,.1,500);
const ortho=new THREE.OrthographicCamera(-1,1,1,-1,.1,500);
const focus=new THREE.Vector3(),sph=new THREE.Spherical();
let cam=lens;
const renderStudio=studio(ren,scene);
function draw(){if(art)ren.render(scene,cam);else renderStudio(cam)}
function geometry(part,offset){
 const g=new THREE.BufferGeometry().setFromPoints(part.v.map(p=>vector(p).sub(offset)));
 g.setIndex(part.faces.flat());const flat=g.toNonIndexed();flat.computeVertexNormals();return flat;
}
// Register the unpainted type only inside this review. The factory supplies the
// same base/yaw/pitch hierarchy as Bellona without changing any live loadout.
function registerDorsal(data,seat){
 const pivot=vector(seat.position).addScaledVector(vector(seat.pivot).sub(vector(seat.p)),data.scale);
 TURRET_MODEL_DATA['reaver-dorsal']=data.parts.filter(p=>p.group!=='hull').map(p=>{
  const g=geometry(p,pivot);
  return {part:p.group,positions:g.attributes.position.array,normals:g.attributes.normal.array,color:[p.tone,p.tone,p.tone]};
 });
 return pivot;
}
async function load(id,detail=''){
 const key=id+detail;
 if(cache.has(key))return cache.get(key);
 const data=await (await fetch(root+'.work/'+id+(params.has('delivery')?'-delivery.json':'-mesh.json'))).json();
 if(art){
  const entry=await art.painted(id,data,detail);
  scene.add(entry.group);cache.set(key,entry);return entry;
 }
 const group=new THREE.Group();
 scene.add(group);
 for(const p of data.parts.filter(p=>p.group==='hull'&&p.faces.length)){
  const g=geometry(p,new THREE.Vector3());
  const mat=new THREE.MeshStandardMaterial({roughness:.8,metalness:.08,color:new THREE.Color(p.tone,p.tone,p.tone)});
  const mesh=new THREE.Mesh(g,mat);mesh.name=p.name;mesh.userData.partIndex=data.parts.indexOf(p);group.add(mesh);
 }
 for(const s of data.sockets.filter(s=>s.model)){
  const seat=new THREE.Group();seat.name=s.name;seat.position.copy(vector(s.position));group.add(seat);
  const own=s.model==='reaver-dorsal';
  const pivot=own?registerDorsal(data,s):null;
  const turret=createTurretModel(s.model,s.size);
  const k=s.width*data.scale/.96;
  turret.scale.setScalar(own?1:k);
  if(own)turret.position.copy(pivot).sub(seat.position);
  else turret.position.y=.59*k-.012;
  turret.traverse(o=>{
   if(!o.isMesh)return;
   o.material=o.material.clone();o.material.metalness=.08;o.material.roughness=.8;
   if(!own){const g=o.material.color.g>.1?.37:.16;o.material.color.setRGB(g,g,g)}
  });
  seat.add(turret);
 }
 const entry={group,data};
 cache.set(id,entry);return entry;
}
// Pixel rectangle on the 1000 × 750 reference. Render these same rays
// at five times the sample density, with the surrounding hull in place.
const hubCrop=[480,160,245,215];
let active;
async function show(id,view,cabin=false,paint='original'){
 const hub=cabin==='frame';
 active=await load(id,art&&cabin&&!hub?cabin:'');
 const {data,group}=active;
 if(art)await active.paint(paint);
 for(const entry of cache.values())entry.group.visible=entry.group===group;
 group.rotation.set(0,0,0);
 if(view==='hero'&&data.basis){
  const axes=data.basis[0].map((_,i)=>vector(data.basis.map(row=>row[i])));
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(axes[0].negate(),axes[2],axes[1]));
 }
 for(const o of group.children)o.visible=!!art||!cabin||hub||data.capsule.includes(o.userData.partIndex);
 const ref=$('img'),c=presets[id];
 ref.hidden=view!=='hero';
 if(!ref.hidden){ref.src=root+'.work/'+c.crop;await ref.decode()}
 const w=stage.clientWidth,h=stage.clientHeight,aspect=w/h;
 ren.setSize(w,h,false);
 cam=view==='hero'?lens:ortho;cam.zoom=1;
 if(cam===lens){
  cam.clearViewOffset();
  const [right,down,forward]=c.worldToCamera.map(vector);
  cam.position.copy(vector(data.eye));cam.up.copy(down.negate());
  cam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,cam.up,forward.negate()));
  focus.copy(vector(data.origin));
  cam.aspect=aspect;
  cam.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.max(375,500/aspect)/c.focal));
  if(hub){
   const [x,y,w,h]=hubCrop.map(n=>5*n);
   cam.setViewOffset(5000,3750,x,y,w,h);ren.setSize(w,h,false);
  }
  else if(cabin){cam.setViewOffset(3000,2250,741,210,990,780);ren.setSize(990,780,false)}
 }else{
  const dirs={top:[0,1,0],side:[-1,0,0],front:[0,0,-1],rear:[0,0,1]};
  cam.up.set(0,view==='top'?0:1,view==='top'?-1:0);
  cam.position.set(...dirs[view]).multiplyScalar(70);cam.lookAt(0,0,0);cam.updateMatrixWorld(true);
  const bb=new THREE.Box3(),v=new THREE.Vector3();group.updateMatrixWorld(true);
  group.traverseVisible(o=>{if(o.isMesh){
   const p=o.geometry.attributes.position;
   for(let j=0;j<p.count;j++)bb.expandByPoint(v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse));
  }});
  const mid=bb.getCenter(new THREE.Vector3()),d=bb.getSize(new THREE.Vector3());
  focus.set(mid.x,mid.y,0).applyQuaternion(cam.quaternion);cam.position.add(focus);
  const size=Math.max(d.x/aspect,d.y)/1.78;
  Object.assign(cam,{left:-size*aspect,right:size*aspect,top:size,bottom:-size});
 }
 sph.setFromVector3(cam.position.clone().sub(focus));
 cam.updateProjectionMatrix();cam.updateMatrixWorld(true);draw();
}
function orbit(){cam.position.setFromSpherical(sph).add(focus);cam.lookAt(focus);draw()}
let drag;canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(!drag)return;sph.theta-=(e.clientX-drag[0])*.008;sph.phi=THREE.MathUtils.clamp(sph.phi-(e.clientY-drag[1])*.008,.005,3.136);drag=[e.clientX,e.clientY];orbit()};
canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
canvas.onwheel=e=>{e.preventDefault();cam.zoom=THREE.MathUtils.clamp(cam.zoom*Math.exp(-e.deltaY*.001),.5,4);cam.updateProjectionMatrix();orbit()};
// A depth-tested normal pass shows only visible edges. The render and the crop
// share the camera, crop centre, magnification and 1000 x 750 pixel frame.
function overlay(){
 const W=1000,H=750;
 const out=document.createElement('canvas');out.width=W;out.height=H;
 const ctx=out.getContext('2d');ctx.drawImage($('img'),0,0,W,H);
 const pass=new THREE.WebGLRenderTarget(W*2,H*2,{samples:0});
 const bg=scene.background;scene.background=new THREE.Color(0);
 scene.overrideMaterial=new THREE.MeshNormalMaterial({flatShading:true});
 ren.setRenderTarget(pass);ren.render(scene,cam);
 const pixels=new Uint8Array(W*H*16);ren.readRenderTargetPixels(pass,0,0,W*2,H*2,pixels);
 scene.overrideMaterial.dispose();scene.overrideMaterial=null;scene.background=bg;
 ren.setRenderTarget(null);pass.dispose();
 const edges=document.createElement('canvas');edges.width=W*2;edges.height=H*2;
 const e=edges.getContext('2d'),im=e.createImageData(W*2,H*2);
 for(let y=1;y<H*2-1;y++)for(let x=1;x<W*2-1;x++){
  const i=4*(y*W*2+x),j=4*((2*H-y-1)*W*2+x);
  let mag=0;
  for(const a of [-4,4,-8*W,8*W])mag=Math.max(mag,Math.hypot(pixels[j]-pixels[j+a],pixels[j+1]-pixels[j+a+1],pixels[j+2]-pixels[j+a+2]));
  const outer=pixels[j]+pixels[j+1]+pixels[j+2]===0;
  im.data[i]=outer?249:46;im.data[i+1]=outer?187:248;im.data[i+2]=outer?85:249;
  im.data[i+3]=mag<19?0:Math.min(232,mag*2.7);
 }
 e.putImageData(im,0,0);ctx.drawImage(edges,0,0,W,H);
 draw();return out.toDataURL('image/png').split(',')[1];
}
// Verify the physical triangle endpoints through the live camera as a
// separate check on scale, axes, handedness, framing and the frozen lens.
async function checkProjection(id){
 const report=await (await fetch(root+id+'-edges.json')).json();
 const {group,data}=cache.get(id);
 let max=0;
 for(const {source:[i,a,b],projected} of report.edges){
  const part=data.parts[i];
  if(!part.faces.some(f=>f.includes(a)&&f.includes(b)))throw Error('Missing mesh edge in '+part.name);
  for(const [j,v] of [a,b].entries()){
   const p=vector(part.v[v]).applyMatrix4(group.matrixWorld).project(cam);
   max=Math.max(max,Math.hypot((1+p.x)*500-projected[j][0],(1-p.y)*375-projected[j][1]));
  }
 }
 return max;
}
function checkTurret(){
 const seat=cache.get('reaver').group.getObjectByName('mount_dorsal');
 const t=seat.children[0],{yaw,pitch}=t.userData;
 const meshes=[t,yaw,pitch].map(p=>p.children.find(c=>c.isMesh));
 function pose(){
  t.updateWorldMatrix(true,true);
  return meshes.map(m=>new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position,0).applyMatrix4(m.matrixWorld));
 }
 const a=pose();yaw.rotation.y=.48;const b=pose();pitch.rotation.x=.24;const c=pose();
 yaw.rotation.y=pitch.rotation.x=0;draw();
 return a[0].equals(b[0])&&a[1].distanceTo(b[1])>.001&&b[1].equals(c[1])&&b[2].distanceTo(c[2])>.001;
}
// Read the actual visible solid at each half-pixel sample. Zero is sky.
// The reserved high ID includes the separately articulated turret meshes.
function visibleParts(id){
 const w=2000,h=1500,pass=new THREE.WebGLRenderTarget(w,h);
 const bg=scene.background,old=new Map();
 scene.background=new THREE.Color(0);
 cache.get(id).group.traverseVisible(o=>{
  if(!o.isMesh)return;
  old.set(o,o.material);
  const k=(o.userData.partIndex??65534)+1;
  o.material=new THREE.MeshBasicMaterial({color:new THREE.Color((k&255)/255,(k>>8)/255,0),toneMapped:false});
 });
 ren.setRenderTarget(pass);ren.render(scene,cam);
 const pixels=new Uint8Array(w*h*4);ren.readRenderTargetPixels(pass,0,0,w,h,pixels);
 ren.setRenderTarget(null);pass.dispose();scene.background=bg;
 for(const [o,mat] of old){o.material.dispose();o.material=mat}
 const out=document.createElement('canvas');out.width=w;out.height=h;
 const ctx=out.getContext('2d'),im=ctx.createImageData(w,h);
 for(let y=0;y<h;y++)im.data.set(pixels.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);
 ctx.putImageData(im,0,0);
 draw();return out.toDataURL().split(',')[1];
}
function triptych(){
 const out=document.createElement('canvas');out.width=3000;out.height=750;
 const ctx=out.getContext('2d');
 for(const x of [0,2000])ctx.drawImage($('img'),x,0);
 ctx.drawImage(canvas,1000,0);ctx.globalAlpha=.5;ctx.drawImage(canvas,2000,0);
 return out.toDataURL().split(',')[1];
}
const id=params.get('id')||'jackal',paint=params.get('paint')||'original';
await show(id,'hero',false,paint);
if(art&&!params.has('capture'))art.choose(id,paint,async key=>{await active.paint(key);draw()},active.rig,draw);
window.review={show,overlay,hubCrop,checkTurret,checkProjection,visibleParts,triptych,
 checkRig:()=>art.checkRig(active.rig),
 lineup:()=>{for(const entry of cache.values())entry.group.visible=false;return art.lineup(scene,ren,load)}
};
