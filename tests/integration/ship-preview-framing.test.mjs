import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../vendor/three.module.min.js';
import {ShipPreview,previewCameraDistance} from '../../src/game/shipPreview.js';
import {FLEET_EQUIPMENT} from '../../src/game/fleetEquipmentData.js';

// The headless camera fixture skips the renderer constructor. Supply its
// default showroom options so framing can distinguish the fitting bay.
function showroomPreview(){
 return Object.assign(Object.create(ShipPreview.prototype),{options:{}});
}

test('fitting pins follow the turret pivots and drone sockets as the hull turns',()=>{
 const preview=showroomPreview(),pin={dataset:{},style:{}};
 preview.container={querySelector:()=>pin};
 preview.camera=new THREE.PerspectiveCamera(38,1.8,.05,1000);
 preview.camera.position.set(6,9,38);preview.camera.lookAt(0,0,0);preview.camera.updateMatrixWorld();
 preview.model=new THREE.Group();preview.model.position.set(.4,-.23,-.52);
 preview.pivot=new THREE.Group();preview.pivot.add(preview.model);
 for(const id of ['blade','torsas','astra','andromeda']){
  preview.variant=id;
  const hull=FLEET_EQUIPMENT[id];
  for(const [group,points] of [['turrets',hull.turrets.map(t=>t.position)],['droneBays',(hull.docks.pdc??[]).map(d=>d.point)]]){
   pin.dataset.group=group;
   for(const [index,point] of points.entries())for(const yaw of [-1,.6]){
    pin.dataset.index=String(index);
    preview.pivot.rotation.set(.3,yaw,0);preview.pivot.updateMatrixWorld(true);
    preview.projectMount();
    const p=preview.model.localToWorld(new THREE.Vector3(...point)).project(preview.camera);
    assert.equal(pin.hidden,false);
    assert.ok(Math.abs(parseFloat(pin.style.left)-(1+p.x)*50)<1e-6);
    assert.ok(Math.abs(parseFloat(pin.style.top)-(1-p.y)*50)<1e-6);
   }
   pin.dataset.index=String(points.length);
   preview.projectMount();
   assert.equal(pin.hidden,true);
  }
 }
});

test('the rotating showroom hull fits the smaller view angle at phone and desktop sizes',()=>{
 for(const radius of [.5,14,120])for(const aspect of [.3,.75,1,2.5,6]){
  const distance=previewCameraDistance(radius,38,aspect);
  const angularRadius=Math.asin(radius/distance);
  const vertical=THREE.MathUtils.degToRad(19),horizontal=Math.atan(Math.tan(vertical)*aspect);
  assert.ok(angularRadius<Math.min(vertical,horizontal),'hull sphere clears all four frame edges');
 }
});

test('resizing a showroom reframes the hull without recentering its rotated model',()=>{
 const preview=showroomPreview();
 preview.camera=new THREE.PerspectiveCamera(38,1,.05,1000);
 preview.container={clientWidth:600,clientHeight:300};preview.modelRadius=20;
 preview.renderer={setSize(){},domElement:{style:{},dataset:{}}};preview.pixelTarget={setSize(){}};preview.model={position:new THREE.Vector3(3,4,5)};
 const oldWindow=globalThis.window;globalThis.window={innerWidth:1440,innerHeight:900};
 try{
 preview.resize();const wide=preview.camera.position.length();
 preview.container.clientWidth=150;preview.resize();
 assert.ok(preview.camera.position.length()>wide*1.8);
 assert.ok(Math.abs(preview.camera.position.length()-previewCameraDistance(20,38,.5))<1e-9);
 assert.equal(preview.camera.aspect,.5);
 assert.deepEqual(preview.model.position.toArray(),[3,4,5]);
 }finally{globalThis.window=oldWindow;}
});

test('paint and shipyard use the same fixed framing through a complete turn',()=>{
 for(const dims of [[20,2,4],[4,3,20],[9,8,10]])for(const aspect of [1,3,5]){
  const p=showroomPreview();p.paintPreview=true;p.camera=new THREE.PerspectiveCamera(38,aspect,.05,1000);p.container={clientWidth:300,clientHeight:300/aspect};p.pivot=new THREE.Group();p.model=new THREE.Mesh(new THREE.BoxGeometry(...dims));p.pivot.add(p.model);p.modelRadius=Math.hypot(...dims)/2;p.updateCameraFraming();p.camera.updateMatrixWorld();const camera=p.camera.position.clone();
  for(let yaw=0;yaw<Math.PI*2;yaw+=Math.PI/8)for(const pitch of [-1.5,0,1.5]){
   p.pivot.rotation.set(pitch,yaw,0);p.pivot.updateMatrixWorld(true);
   const point=new THREE.Vector3();for(let c=0;c<8;c++){point.set((c&1?1:-1)*dims[0]/2,(c&2?1:-1)*dims[1]/2,(c&4?1:-1)*dims[2]/2).applyMatrix4(p.model.matrixWorld).project(p.camera);assert.ok(Math.abs(point.x)<1&&Math.abs(point.y)<1,`${dims}/${aspect}: rotating hull clips`);}
  }
  p.paintPreview=false;p.updateCameraFraming();assert.deepEqual(p.camera.position.toArray(),camera.toArray());p.model.geometry.dispose();p.model.material.dispose();
 }
});
test('inspection framing uses the hull surface instead of empty bounding-box corners',()=>{
 const p=showroomPreview();p.paintPreview=true;p.container={clientWidth:800,clientHeight:500};p.camera=new THREE.PerspectiveCamera(38,1.6,.05,1000);p.pivot=new THREE.Group();p.pivot.rotation.set(.3,.7,0);const rotation=p.pivot.quaternion.clone();
 p.model=new THREE.Mesh(new THREE.OctahedronGeometry(4),new THREE.MeshBasicMaterial());p.pivot.add(p.model);p.frameModel();
 assert.ok(Math.abs(p.modelRadius-4)<1e-6);assert.ok(p.pivot.quaternion.angleTo(rotation)<1e-6);assert.ok(p.paintFitPositions.length>0);
 p.model.geometry.dispose();p.model.material.dispose();
});
