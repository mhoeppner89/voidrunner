import * as THREE from 'three';
import {transitNoise,transitSkyGLSL} from './transitSky.js';
import {TransitDeck} from './transitDeck.js';
import {loadGlb} from './glbLoader.js';
import {disposeObject} from './shipPreview.js';
import {LOCATIONS} from './data.js';
import {playerBerth} from './playerDocking.js';
import {stationDockSpec,stationModelOffsetZ,stationVisualSurfaceRadius} from './stationTraffic.js';
import {addPortLaunch,updatePortLaunch} from './portLaunch.js';
import {addStationActivity,updateStationActivity} from './stationActivity.js';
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
import {approachShot,frameApproach} from './portCamera.js';

export const STATION_TRANSIT_DURATION={entry:4200,exit:3600};
const white=new THREE.Color(0xffffff);
const ease=t=>t*t*(3-2*t),forward=new THREE.Vector3(0,0,-1);
// The cliff and its moon use the same projected rock strata. Reuse the
// mipmapped sky noise so they never need a second surface download.
function cliffSurface(material,noise){
 const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.uniforms.uRock=noise;
  shader.vertexShader='varying vec3 vCrag;\n'+shader.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n vCrag=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader='varying vec3 vCrag; uniform sampler2D uRock;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 bed=vCrag.xy+vec2(.53,-.42)*vCrag.z;
   vec2 fault=texture2D(uRock,bed*.036).rg;
   vec2 grain=texture2D(uRock,bed*vec2(.13,.21)+fault*.19).rg;
   float relief=(grain.x-.5)*.8+(fault.y-.5)*1.25+(fault.x-.5)*.65;
   diffuseColor.rgb*=clamp(.87+relief,.38,1.44);
  `);
 };
 material.customProgramCacheKey=()=>key+'-cliff';
}
// Real authored berth coordinates and the same normalized GLB transform as
// flight. The film owns only one station at a time and reuses the dock renderer.
export class StationTransit {
 constructor(patchMaterial,occupantScale,renderer){
  this.loadModel=(url,exactPositions=false)=>loadGlb(url,undefined,{renderer,exactPositions});
  this.patchMaterial=patchMaterial;this.occupantScale=occupantScale;this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(38,1,.04,350);
  if(renderer?.renderBufferDirect)this.releaseStationRanges=installStationDrawRanges(renderer,this.camera);
  this.scene.matrixAutoUpdate=false;
  this.skyFrame=new THREE.Matrix3();
  this.point=new THREE.Vector3();this.look=new THREE.Vector3();this.out=new THREE.Vector3();this.right=new THREE.Vector3();this.pad=new THREE.Vector3();this.gate=new THREE.Vector3();this.rotation=new THREE.Quaternion();this.euler=new THREE.Euler();
  this.hemi=new THREE.HemisphereLight(0x809cbd,0x182636,1.5);this.key=new THREE.DirectionalLight(0xffebcf,2.6);this.key.position.set(-18,30,24);this.rim=new THREE.DirectionalLight(0x79baf5,1.8);this.rim.position.set(20,6,-20);this.scene.add(this.hemi,this.key,this.rim);
  this.fill=new THREE.AmbientLight();this.scene.add(this.fill);
  this.engineLight=new THREE.PointLight(0x70ceff,.32,2,2);this.scene.add(this.engineLight);
  this.geometry=new THREE.PlaneGeometry(2,2);
  this.background=new THREE.ShaderMaterial({
   uniforms:{uNoise:{value:transitNoise()},uAspect:{value:1},uField:{value:1},uSky:{value:new THREE.Matrix3()},uTint:{value:new THREE.Color()}},
   depthTest:false,depthWrite:false,toneMapped:false,
   vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',
   fragmentShader:`varying vec2 vUv;
    uniform float uAspect,uField;
    uniform mat3 uSky;
    uniform vec3 uTint;
    ${transitSkyGLSL}
    void main(){
     vec3 r=uSky*vec3((vUv-.5)*vec2(uAspect,1.)*uField,-1.);
     vec2 sky=2.63*r.xy/(length(r)-r.z);
     gl_FragColor=vec4(transitSky(sky)*uTint,1.);
    }`});
  const sky=new THREE.Mesh(this.geometry,this.background);sky.frustumCulled=false;sky.renderOrder=-100;this.scene.add(sky);
  this.moon=new THREE.Mesh(new THREE.SphereGeometry(73.8,40,24),new THREE.MeshStandardMaterial({color:0x343947,roughness:1,metalness:0}));cliffSurface(this.moon.material,this.background.uniforms.uNoise);this.moon.position.set(0,0,-75.15);this.moon.visible=false;this.scene.add(this.moon);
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
    const rocks=new Set();
    model.traverse(o=>{
     if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(m.name.endsWith(' · rock'))rocks.add(m);
      else this.deck.apply(m);
     }
    });
    for(const rock of rocks)cliffSurface(rock,this.background.uniforms.uNoise);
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
   // The same machinery, passenger service and docked hulls as the
   // exterior. The berth builder measures real metres before film scaling.
   model.scale.setScalar(stationVisualSurfaceRadius(id)/100);
   const activity=this.activity=addStationActivity(model,stationModelId(location));
   activity.launch=addPortLaunch(model,stationModelId(location),model.scale.x);
   this.model=model;model.scale.setScalar(.18);model.name=`cinematic-station-${id}`;
   freezeStaticTransforms(model,new Set(activity.lifts.map(entry=>entry.lift)));
   model.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){m.fog=false;m.envMapIntensity=.3;this.patchMaterial?.(m);for(const t of Object.values(m))if(t?.isTexture){t.anisotropy=2;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.NearestFilter;}}});
   this.scene.add(model);return true;
  }).catch(error=>{if(generation===this.generation){this.id=undefined;this.ready=undefined;}throw error;});return this.ready;
 }
 configure(pivot,environment,id,direction,data={},profile){
  this.scene.add(pivot);this.scene.environment=environment;this.direction=direction;this.duration=STATION_TRANSIT_DURATION[direction];
  this.stationTime=data.stationTime??0;
  this.angle=approachShot(LOCATIONS[id]);
  this.deck?.uniforms.uPortColor.value.set(LOCATIONS[id].accent).lerp(white,.16);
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
  // Centre the stereographic sky on the inbound bearing. It stays
  // fixed to the stars throughout the sweep, without a longitude seam.
  this.skyFrame.set(this.right.x,0,this.right.z,0,1,0,this.out.x,0,this.out.z);
  this.background.uniforms.uTint.value.copy(this.hemi.color).lerp(this.rim.color,.25).lerp(white,.5).multiplyScalar(1.38);
  this.update(0);
 }
 resize(aspect){this.background.uniforms.uAspect.value=aspect;this.camera.aspect=aspect;this.camera.zoom=Math.min(1,aspect/1.35);this.background.uniforms.uField.value=2*Math.tan(this.camera.fov*Math.PI/360)/this.camera.zoom;this.camera.updateProjectionMatrix();}
 update(t){
  const seconds=this.stationTime+t*this.duration/1000;
  if(this.berthTime)this.berthTime.value=seconds;
  if(this.activity){
   updateStationActivity(this.activity,seconds);
   updatePortLaunch(this.activity.launch,seconds);
  }
  this.progress=t;
  const entry=this.direction==='entry',q=ease(THREE.MathUtils.clamp(t,0,1));
  // Brake early on approach. Give the engines a beat to spool up on exit.
  const travel=entry?q+.78*q*(1-q):q-.72*q*(1-q);
  this.point.lerpVectors(entry?this.gate:this.pad,entry?this.pad:this.gate,travel);
  const thrust=entry?.12+.67*(1-travel):.18+1.05*ease(Math.min(1,t*2.7));
  frameApproach(this,t,travel);
  this.background.uniforms.uSky.value.setFromMatrix4(this.camera.matrixWorld).premultiply(this.skyFrame);
  if(this.deck){
   const u=this.deck.uniforms;
   u.uLane.value=Math.max(.42,this.shipLength*.71);
   u.uShipZ.value=this.pad.distanceTo(this.point);
   u.uTime.value=t*this.duration*.001*(entry?-1:1);
   u.uExhaust.value.set((entry?1:-1)*this.shipLength*.71/u.uLane.value,1.8*thrust);
  }

  this.engineLight.position.copy(this.point).addScaledVector(this.out,(entry?1:-1)*this.shipLength*.4);this.engineLight.position.y+=this.shipHeight*.5;
  this.engineLight.intensity=(.18+.85*thrust)*this.shipLength**2;
  return {x:this.point.x,y:this.point.y,z:this.point.z,pitch:this.euler.x,yaw:this.euler.y,roll:this.euler.z,scale:this.shipScale,thrust,fade:Math.max(0,Math.min(1,t/.09,(1-t)/.12))};
 }
 release(){this.scene.environment=null;this.clearTraffic();}
 dispose(){if(this.disposed)return;this.disposed=true;this.releaseStationRanges?.();this.generation=(this.generation??0)+1;this.release();if(this.model)disposeObject(this.model);this.geometry.dispose();this.deck?.dispose();this.background.uniforms.uNoise.value.dispose();this.background.dispose();this.moon.geometry.dispose();this.moon.material.dispose();}
}
