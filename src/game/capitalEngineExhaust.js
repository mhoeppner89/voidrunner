import {createFlightEffectMaterial} from './flightDepth.js';
import * as THREE from 'three';
import {CAPITAL_HULLS} from './capitalHulls.js';
import {CRUISER_MOUNTS} from './cruiserModelData.js';
import {FRIGATE_MOUNTS,FRIGATE_ENGINE_MOUNTS} from './frigateMounts.js';
import {BATTLESHIP_ENGINE_GLOWS} from './battleshipModelData.js';
import {CARRIER_ENGINE_GLOWS} from './carrierModelData.js';

const quad=new THREE.PlaneGeometry(1,1);quad.userData.shared=true;
const haloPixels=new Uint8Array(64*64*4);
for(let y=0;y<64;y++)for(let x=0;x<64;x++){
 const r=Math.hypot((x-31.5)/31.5,(y-31.5)/31.5),i=(y*64+x)*4;
 haloPixels.set([100,195,255,Math.round(255*Math.exp(-r*r*5)*Math.max(0,1-r))],i);
}
const haloMap=new THREE.DataTexture(haloPixels,64,64);haloMap.colorSpace=THREE.SRGBColorSpace;haloMap.needsUpdate=true;haloMap.userData.shared=true;
const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
const fragmentShader=`varying vec2 vUv;uniform float uTime,uOutput,uDrive,uJet,uInnerRadius;
void main(){
 vec2 p=(vUv-.5)*2.;float r=length(p);vec3 color;float alpha;
 if(uJet>.5){
  float q=vUv.y,width=mix(.78,.12,q),crossSection=abs(p.x)/width;
  float density=exp(-crossSection*crossSection*4.5);
  alpha=density*(1.-smoothstep(.0,1.,q))*(1.-smoothstep(.7,1.,crossSection))*smoothstep(.02,.24,q)*(.11+.15*uDrive);
  color=mix(vec3(.05,.30,.8),vec3(.24,.69,1.),exp(-q*3.));
  color+=vec3(.42,.34,.15)*uDrive*uDrive*(1.-q);
  alpha*=.45+1.4*uDrive;
 }else{
  float edge=1.-smoothstep(.83,1.,r),core=exp(-r*r*7.);
  float rings=.055*pow(.5+.5*cos(r*38.-uTime*.9),4.)*smoothstep(.2,.6,r);
  color=mix(vec3(.015,.22,.58),vec3(.18,.72,1.),exp(-r*r*2.));
  color=mix(color,vec3(.82,.97,1.),core)+rings;
  color+=vec3(.32,.23,.09)*uDrive*uDrive;
  alpha=edge*(.82+.12*sin(uTime*2.)*sin(uTime*1.3));
  if(uInnerRadius>0.)alpha*=smoothstep(uInnerRadius,uInnerRadius+.03,r);
 }
 gl_FragColor=vec4(color,alpha*uOutput);
 #include <colorspace_fragment>
}`;
function shader(jet,phase,innerRadius=0){return createFlightEffectMaterial({vertexShader,fragmentShader,uniforms:{uTime:{value:phase},uOutput:{value:1},uDrive:{value:.35},uJet:{value:jet},uInnerRadius:{value:innerRadius}},transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4,toneMapped:false});}
function renderOnly(o){o.raycast=()=>{};return o;}
export function capitalExhaustLayout(variant){
 if(variant==='concord-battleship')return BATTLESHIP_ENGINE_GLOWS;
 if(variant==='concord-carrier')return CARRIER_ENGINE_GLOWS;
 if(variant==='concord-cruiser')return CRUISER_MOUNTS.filter(m=>m.kind==='engine').map(m=>({index:m.index,maxHull:m.hull,radius:m.radius*.77,position:[m.position[0],m.position[1],564.0942*1.001]}));
 if(variant==='concord-frigate')return FRIGATE_ENGINE_MOUNTS.map(index=>{const m=FRIGATE_MOUNTS[index];return {index,maxHull:m.hull,radius:m.radius*.68,position:[m.position[0]*37.46,m.position[1]*44.92,m.position[2]*112.9+.46]};});
 return CAPITAL_HULLS[variant]?.mounts.filter(m=>m.exhaustRadius).map(m=>({index:m.index,maxHull:m.hull,radius:m.exhaustRadius,position:[m.position[0],m.position[1],m.position[2]+.1]}))??[];
}
export function createCapitalEngineExhaust(variant){
 const root=new THREE.Group();root.name='capital-engine-exhaust';
 for(const [i,m] of capitalExhaustLayout(variant).entries()){
  const drive=new THREE.Group();drive.position.fromArray(m.position);drive.userData.layout=m;
  const face=renderOnly(new THREE.Mesh(quad,shader(0,i*.8,m.innerRadius??0)));face.name='exhaust-core';face.scale.set(m.radius*2,m.radius*2,1);drive.add(face);
  const halo=renderOnly(new THREE.Mesh(quad,new THREE.MeshBasicMaterial({map:haloMap,color:0x8cdcff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.22,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4,toneMapped:false})));
  halo.name='exhaust-halo';halo.position.z=.08;halo.scale.set(m.radius*3.3,m.radius*3.3,1);halo.visible=m.halo!==false;drive.add(halo);
  const jets=[];
  for(let k=0;k<(m.jets===false?0:2);k++){
   const jet=renderOnly(new THREE.Mesh(quad,shader(1,i*.8)));jet.name='exhaust-plume';jet.rotation.x=Math.PI/2;
   if(k)jet.rotateOnWorldAxis(new THREE.Vector3(0,0,1),Math.PI/2);
   drive.add(jet);jets.push(jet);
  }
  drive.userData.face=face;drive.userData.halo=halo;drive.userData.jets=jets;root.add(drive);
 }
 return root;
}
// Render state only. Use speed change because NPCs can brake, turn or coast
// with their nose pointed at a target. Never mutate the simulation throttle.
export function engineOutput(state,ship,dt){
 const v=ship.velocity, speed=v?Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]):0;
 const cruise=Math.max(1,ship.capitalBaseSpeed??ship.speed??60);
 // Sample across several fixed steps, including on 120 Hz displays that
 // present the same simulation velocity on two consecutive frames.
 state.engineSpeed??=speed;
 state.engineInterval=(state.engineInterval??0)+dt;
 if(state.engineInterval>=.05){
  state.engineChange=(speed-state.engineSpeed)/(state.engineInterval*cruise);
  if(v){
   const dv2=(v[0]-(state.engineX??v[0]))**2+(v[1]-(state.engineY??v[1]))**2+(v[2]-(state.engineZ??v[2]))**2;
   // A change of heading can demand full thrust even at constant speed.
   state.turnLoad=Math.min(1,Math.sqrt(Math.max(0,dv2-(speed-state.engineSpeed)**2))/(cruise*state.engineInterval));
   state.engineX=v[0];state.engineY=v[1];state.engineZ=v[2];
  }
  state.engineSpeed=speed;
  state.engineInterval=0;
 }
 const change=state.engineChange??0;
 // Pushback uses manoeuvring jets. Main drive ignites after the outside turn.
 const phase=ship.stationDock?.phase;
 const off=phase==='docked'||phase==='launch'||phase==='outbound'||phase==='turnout'||ship.poweredDown||ship.derelict||ship.engineThrust===0;
 const heavy=ship.capitalClass||ship.role==='trader'||ship.hullId==='atlas'||ship.hullId==='mule';
 const target=off?0:ship.burning||ship.carrierLaunch?1:change<-.08?.055:
     change>.08?.74:.18+.26*Math.min(1,speed/cruise);
 const prior=state.enginePower;
 const gain=1-Math.exp(-Math.max(0,dt)*(heavy?3.5:12));
 state.turnThrust=off||heavy?0:(state.turnThrust??0)+((state.turnLoad??0)-(state.turnThrust??0))*gain;
 const power=Math.min(1,target+.26*state.turnThrust);
 return state.enginePower=off||prior===undefined?power:prior+(power-prior)*gain;
}

export function updateCapitalEngineExhaust(root,ship,time=0,coverage=1,drive){
 if(drive===undefined){
  const elapsed=Math.max(0,time-(root.userData.lastTime??time));
  root.userData.lastTime=time;
  drive=engineOutput(root.userData,ship,elapsed);
 }
 for(let i=0;i<root.children.length;i++){
  const engine=root.children[i],{layout:m,face,halo,jets}=engine.userData;
  const health=Math.max(0,Math.min(1,(ship.capitalMountHull?.[m.index]??m.maxHull)/m.maxHull));engine.visible=health>0&&drive>0;
  face.material.uniforms.uTime.value=time+i*.8;face.material.uniforms.uOutput.value=health*coverage*(.48+.65*drive);face.material.uniforms.uDrive.value=drive;
  halo.material.opacity=coverage*health*(.07+.26*drive);
  const length=m.radius*(.36+drive*2.85);
  for(const jet of jets){jet.scale.set(m.radius*1.65,length,1);jet.position.z=length/2+.1;jet.material.uniforms.uTime.value=time+i*.8;jet.material.uniforms.uOutput.value=health*coverage;jet.material.uniforms.uDrive.value=drive;}
 }
}
