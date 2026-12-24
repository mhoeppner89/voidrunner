import * as THREE from 'three';
import {transitNoise,transitSkyGLSL} from './transitSky.js';
import {TransitDeck} from './transitDeck.js';
import {loadGlb} from './glbLoader.js';
import {disposeObject} from './shipPreview.js';
import {LOCATIONS} from './data.js';
import {playerBerth} from './playerDocking.js';
import {stationDockSpec,stationModelOffsetZ,stationVisualSurfaceRadius} from './stationTraffic.js';
import {addStationOccupants} from './stationOccupants.js';
import {paintStation, stationFinish, addStationDressing,stationFinishIndex,finishStation} from './stationDressing.js';
import {createTransferFixtures, transferModelUrl} from './transferModels.js';
import {stationModelId,stationModelPath} from './stationTemplates.js';
import {loadStationSystem} from './stationArchives.js';
import {installStationDrawRanges,prepareStationSides} from './stationLod.js';
import {freezeStaticTransforms} from './renderWork.js';
import {applySpaceLighting} from './spaceLighting.js';
import {stationYaw,stationRotatePoint} from './stationOrientation.js';
import {GLB_SHIP_CONFIG,npcShipScaleForVariant,loadStationAssemblyShip} from './render.js';
import {applyShipLivery} from './shipLivery.js';

export const STATION_TRANSIT_DURATION={entry:4200,exit:3600};
const ease=t=>t*t*(3-2*t),forward=new THREE.Vector3(0,0,-1);
// Real authored berth coordinates and the same normalized GLB transform as
// flight. The film owns only one station at a time and reuses the dock renderer.
export class StationTransit {
 constructor(patchMaterial,occupantScale,renderer){
  this.loadModel=(url,exactPositions=false)=>loadGlb(url,undefined,{renderer,exactPositions});
  this.patchMaterial=patchMaterial;this.occupantScale=occupantScale;this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(38,1,.04,350);
  if(renderer?.renderBufferDirect)this.releaseStationRanges=installStationDrawRanges(renderer,this.camera);
  this.scene.matrixAutoUpdate=false;
  this.point=new THREE.Vector3();this.look=new THREE.Vector3();this.out=new THREE.Vector3();this.right=new THREE.Vector3();this.pad=new THREE.Vector3();this.gate=new THREE.Vector3();this.rotation=new THREE.Quaternion();this.euler=new THREE.Euler();
  this.hemi=new THREE.HemisphereLight(0x809cbd,0x182636,1.5);this.key=new THREE.DirectionalLight(0xffebcf,2.6);this.key.position.set(-18,30,24);this.rim=new THREE.DirectionalLight(0x79baf5,1.8);this.rim.position.set(20,6,-20);this.scene.add(this.hemi,this.key,this.rim);
  this.fill=new THREE.AmbientLight();this.scene.add(this.fill);
  this.engineLight=new THREE.PointLight(0x70ceff,.32,2,2);this.scene.add(this.engineLight);
  this.geometry=new THREE.PlaneGeometry(2,2);
  this.background=new THREE.ShaderMaterial({
   uniforms:{uNoise:{value:transitNoise()},uAspect:{value:1},uPan:{value:new THREE.Vector2()}},
   depthTest:false,depthWrite:false,toneMapped:false,
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',
   fragmentShader:`varying vec2 vUv;
    uniform float uAspect;
    uniform vec2 uPan;
    ${transitSkyGLSL}
    void main(){gl_FragColor=vec4(transitSky((vUv-.5)*vec2(uAspect,1.)+uPan),1.);}`});
  const sky=new THREE.Mesh(this.geometry,this.background);sky.frustumCulled=false;sky.renderOrder=-100;this.scene.add(sky);
  this.moon=new THREE.Mesh(new THREE.SphereGeometry(73.8,40,24),new THREE.MeshStandardMaterial({color:0x343947,roughness:1,metalness:0}));this.moon.position.set(0,0,-75.15);this.moon.visible=false;this.scene.add(this.moon);
 }
 async prepareTraffic(id, roster = [], cancelled = () => false){
  this.clearTraffic();
  if(!roster.length)return;
  const location=LOCATIONS[id],scale=18/stationVisualSurfaceRadius(id);
  const group=new THREE.Group();group.name='berthed career traffic';
  const results=await Promise.allSettled(roster.map(async actor=>{
   const config=GLB_SHIP_CONFIG[actor.variant];
   if(!config?.file)return;
   const ship=await this.loadModel(`assets/models/ships/${config.file}`);
   if(cancelled()||this.disposed){disposeObject(ship);return;}
   applyShipLivery(ship,actor.faction,actor.variant);
   ship.rotation.y=config.yaw;
   ship.scale.setScalar(config.scale*npcShipScaleForVariant(actor.variant)*(config.baseScale??1));
   const pivot=new THREE.Group();pivot.add(ship);group.add(pivot);
   pivot.position.fromArray(actor.position).sub(new THREE.Vector3().fromArray(location.position)).multiplyScalar(scale);
   pivot.quaternion.fromArray(actor.rotation);pivot.scale.setScalar(scale);
   ship.traverse(node=>{if(node.isMesh)this.patchMaterial?.(node.material);});
  }));
  if(cancelled()||this.disposed){disposeObject(group);return;}
  if(results.some(result=>result.status==='rejected'))console.warn('Some parked traffic could not be drawn for the station transit.');
  this.traffic=group;this.scene.add(group);
 }
 clearTraffic(){
  if(!this.traffic)return;
  this.traffic.removeFromParent();disposeObject(this.traffic);this.traffic=undefined;
 }
 prepare(id,worldSeed){
  const location=LOCATIONS[id];
  const finish=location?.stationTemplate || location?.stationLayout ? stationFinishIndex(id,worldSeed) : 0;
  if(this.id===id&&this.finish===finish)return this.ready;
  this.id=id;this.finish=finish;const generation=this.generation=(this.generation??0)+1;
  // The film can open independently of the flight renderer. Whichever asset
  // arrives last installs the masks; an unavailable archive leaves the
  // original GLB faces drawable, including on an offline first visit.
  let archive,unmasked;
  const applyMasks=()=>{
   if(!unmasked || !archive || this.disposed || generation!==this.generation)return;
   prepareStationSides(unmasked,stationModelId(location),archive);
   unmasked=undefined;
  };
  void loadStationSystem(location.systemId).then(data=>{archive=data;applyMasks();})
   .catch(error=>console.warn('Station film face masks unavailable for '+id,error));
  this.ready=this.loadModel(stationModelPath(location),true).then(async model=>{
   if(this.disposed||generation!==this.generation){disposeObject(model);return false;}
   try{
    // Apply the yard finish only to the architecture, before adding traffic.
    this.deck??=new TransitDeck(this.pad,this.out,this.right);
    model.traverse(o=>{
     if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])this.deck.apply(m);
    });
    unmasked=model;
    applyMasks();
    if(location?.stationTemplate){
     addStationDressing(model,location.faction,finish,finish,location.stationTemplate,location.systemId);
     if(location.assemblyHull)await loadStationAssemblyShip(model,location,this.loadModel).catch(error=>console.warn(`Station ${id} assembly ship unavailable.`,error));
    }else {
     if(location?.stationLayout)paintStation(model,stationFinish(location.faction,finish,location.stationLayout),location.systemId);
     await addStationOccupants(model,stationModelId(location),this.loadModel,hull=>this.occupantScale?.(id,hull));
    }
    finishStation(model,location?.systemId);
   }
   catch(error){disposeObject(model);throw error;}
   if(this.disposed||generation!==this.generation){disposeObject(model);return false;}
   if(this.model){this.scene.remove(this.model);disposeObject(this.model);}
   if(location.berthClasses?.some(type=>type!=='pad')){
    const source=await this.loadModel(transferModelUrl).catch(()=>undefined);
    if(this.disposed||generation!==this.generation){if(source)disposeObject(source);disposeObject(model);return false;}
    if(source)model.add(createTransferFixtures(location,source,this.berthTime??={value:0},model));
   }
   this.model=model;model.scale.setScalar(.18);model.name=`cinematic-station-${id}`;
   freezeStaticTransforms(model);
   model.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){m.fog=false;m.envMapIntensity=.3;this.patchMaterial?.(m);for(const t of Object.values(m))if(t?.isTexture){t.anisotropy=2;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.NearestFilter;}}});
   this.scene.add(model);return true;
  }).catch(error=>{if(generation===this.generation){this.id=undefined;this.ready=undefined;}throw error;});return this.ready;
 }
 configure(pivot,environment,id,direction,data={},profile){
  this.scene.add(pivot);this.scene.environment=environment;this.direction=direction;this.duration=STATION_TRANSIT_DURATION[direction];
  this.cameraLayout=stationDockSpec(id)?.cinematic;
  // The cliff port's inhabited caves sit above its exposed landing terrace.
  this.cameraElevation=id==='blackglass'?.25:(this.cameraLayout?.elevation??.3);
  this.cliffPort=id==='blackglass';
  const height=data.height??6,berth=data.berth??playerBerth(id,height),location=LOCATIONS[id],scale=18/stationVisualSurfaceRadius(id);
  const origin=new THREE.Vector3(...stationRotatePoint(id,[location.position[0],location.position[1],location.position[2]+stationModelOffsetZ(id)],location.position));
  if(this.model){this.model.rotation.y=stationYaw(id);this.model.updateMatrix();this.model.updateMatrixWorld(true);}
  this.pad.fromArray(berth.pad).sub(origin).multiplyScalar(scale);this.pad.y-=height*scale;
  this.gate.fromArray(berth.gate).sub(origin).multiplyScalar(scale);this.gate.y-=height*scale;
  this.out.subVectors(this.gate,this.pad).normalize();this.right.crossVectors(new THREE.Vector3(0,1,0),this.out).normalize();
  const length=Math.max(.5,Math.min(1.5,2*Math.max(...(data.extents??[8,6,12]))*scale));this.shipLength=length;this.shipScale=length/(data.hullLength??4);this.shipHeight=(data.hullHeight??1)*this.shipScale;this.engineLight.distance=length*2;
  this.rotation.setFromUnitVectors(forward,this.point.copy(this.out).multiplyScalar(direction==='entry'?-1:1));this.euler.setFromQuaternion(this.rotation);
  this.moon.visible=id==='blackglass';
  this.moon.position.fromArray(stationRotatePoint(id,[0,0,-75.15]));
  applySpaceLighting(this,location.systemId);this.scene.environmentIntensity=1;
  this.update(0);
 }
 resize(aspect){this.background.uniforms.uAspect.value=aspect;this.camera.aspect=aspect;this.camera.zoom=Math.min(1,aspect/1.35);this.camera.updateProjectionMatrix();}
 update(t){
  if(this.berthTime)this.berthTime.value=t*this.duration/1000;
  this.progress=t;
  const entry=this.direction==='entry',q=ease(THREE.MathUtils.clamp(t,0,1));
  // Brake early on approach. Give the engines a beat to spool up on exit.
  const travel=entry?q+.78*q*(1-q):q-.72*q*(1-q);
  this.point.lerpVectors(entry?this.gate:this.pad,entry?this.pad:this.gate,travel);
  const close=ease(THREE.MathUtils.clamp((t-.05)/.67,0,1));
  const near=Math.max(.94,this.shipLength*1.86);
  const distance=entry?THREE.MathUtils.lerp(Math.max(8,this.shipLength*7),near,close):near*(1+.87*travel)+travel*1.12;
  const side=entry?THREE.MathUtils.lerp(this.cameraLayout?.entrySide??.1,.42,close):.46-.31*q;
  this.background.uniforms.uPan.value.set(-side*.65,.1);
  if(this.deck){
   const u=this.deck.uniforms;
   u.uLane.value=Math.max(.42,this.shipLength*.71);
   u.uShipZ.value=this.pad.distanceTo(this.point);
   u.uTime.value=t*this.duration*.001*(entry?-1:1);
  }
  this.look.copy(this.point);this.look.y+=this.shipHeight*.5;
  // Establish the cliff galleries above the pad; settle back onto the hull
  // for the close shot. The craft stays in the lower third of the wide shot.
  if(this.cliffPort&&entry)this.look.y+=2.5*(1-close);
  this.camera.position.copy(this.look).addScaledVector(this.out,distance).addScaledVector(this.right,distance*side);this.camera.position.y+=distance*this.cameraElevation+(this.cameraLayout?.lift??.2);this.camera.lookAt(this.look);this.camera.updateMatrixWorld();
  this.engineLight.position.copy(this.point).addScaledVector(this.out,(entry?1:-1)*this.shipLength*.4);this.engineLight.position.y+=this.shipHeight*.5;
  const thrust=entry?.12+.67*(1-travel):.18+1.05*ease(Math.min(1,t*2.7));
  this.engineLight.intensity=(.18+.85*thrust)*this.shipLength**2;
  return {x:this.point.x,y:this.point.y,z:this.point.z,pitch:this.euler.x,yaw:this.euler.y,roll:this.euler.z,scale:this.shipScale,thrust,fade:Math.max(0,Math.min(1,t/.09,(1-t)/.12))};
 }
 release(){this.scene.environment=null;this.clearTraffic();}
 dispose(){if(this.disposed)return;this.disposed=true;this.releaseStationRanges?.();this.generation=(this.generation??0)+1;this.release();if(this.model)disposeObject(this.model);this.geometry.dispose();this.deck?.dispose();this.background.uniforms.uNoise.value.dispose();this.background.dispose();this.moon.geometry.dispose();this.moon.material.dispose();}
}
