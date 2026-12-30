import * as THREE from 'three';
import {LOCATIONS} from './data.js';
import {hashString} from './random.js';
import {applySpaceLighting} from './spaceLighting.js';
import {smooth} from './descentTerrain.js';
import {DESCENT_DURATION,DescentPath} from './descentPath.js';
import {DescentScenery} from './descentScenery.js';
import {DescentEffects} from './descentEffects.js';
import {DescentPort} from './descentPort.js';
import {descentWorld} from './descentWorlds.js';
import {approachOf} from './descentApproach.js';

// The exterior film between flight and a surface port. It borrows the painted
// hull and the dock renderer. The planet, its weather and its port are made
// here, so no landing downloads anything.
export const PLANET_TRANSIT_DURATION=DESCENT_DURATION;
export function planetTransitPalette(id){
 const palettes={
  vesper:{sky:0x6796b8,haze:0xe3bd91,land:0xa67149,sea:0x584a3b,cloud:0xefe0c9,water:0,seed:3},
  azure:{sky:0x569aba,haze:0xb4e2de,land:0x719675,sea:0x1d627d,cloud:0xe5f0e9,water:1,seed:11},
  'meridian-prime':{sky:0x689cb5,haze:0xc6d9cc,land:0x7f9673,sea:0x345c6d,cloud:0xe7e5d4,water:1,seed:19},
  boreal:{sky:0x638ba8,haze:0xc2dbe5,land:0xb6c4c7,sea:0x3c657c,cloud:0xe9edf0,water:1,seed:29},
 };
 if(palettes[id])return palettes[id];
 const location=LOCATIONS[id],host=LOCATIONS[location?.surfaceHostId]??location;
 const icy=host?.bodyKind?.startsWith('ice'),ocean=host?.bodyKind==='ocean';
 const base=palettes[location?.visual?.sourceLocationId]??(icy?palettes.boreal:ocean?palettes.azure:palettes.vesper);
 return {...base,land:host?.secondary?new THREE.Color(host.secondary).getHex():base.land,
     sky:icy?0x7893a1:base.sky,water:ocean?1:0,seed:37+hashString(id)%65521};
}
// Where each port sits on the chart its planet wears in flight.
const CHART={vesper:[.32,.56],azure:[.30,.55],'meridian-prime':[.64,.58]};
function chartPosition(id,out){
 const n=LOCATIONS[id]?.surfaceNormal;
 if(n)return out.set((Math.atan2(n[2],-n[0])/(2*Math.PI)+1)%1,1-Math.acos(THREE.MathUtils.clamp(n[1],-1,1))/Math.PI);
 return out.fromArray(CHART[id]??[.4,.55]);
}
const UP=new THREE.Vector3(0,1,0);
export class PlanetTransit{
 constructor(pivot,environment,id,direction,surface){
  this.scene=new THREE.Scene();
  // Terrain reaches past the horizon at the top of the climb.
  this.camera=new THREE.PerspectiveCamera(36,1,.1,6000);
  this.scenery=new DescentScenery({lite:Boolean(globalThis.matchMedia?.('(pointer:coarse)').matches)});
  this.uniforms=this.scenery.uniforms;
  this.path=new DescentPath();this.port=new DescentPort(this.scenery);this.effects=new DescentEffects(this.scenery.uniforms.uNoise.value);
  this.scene.add(this.scenery.background,this.scenery.foreground,this.port.group,this.effects.group);
  this.hemi=new THREE.HemisphereLight();this.key=new THREE.DirectionalLight();this.fill=new THREE.AmbientLight();this.rim=new THREE.DirectionalLight();
  // Light thrown back by the ground and the air beneath the hull.
  this.atmosphereFill=new THREE.DirectionalLight();this.atmosphereFill.position.set(3,-5,3);
  this.heatLight=new THREE.DirectionalLight(0xffffff,0);
  this.engineLight=new THREE.PointLight(0x61bfff,0,10,2);
  this.scene.add(this.hemi,this.key,this.fill,this.rim,this.atmosphereFill,this.heatLight,this.engineLight);
  this.flight={};this.pose={};this.flow=new THREE.Vector3();this.velocity=new THREE.Vector3();this.quaternion=new THREE.Quaternion();this.euler=new THREE.Euler();
  this.order=new THREE.Euler(0,0,0,'YXZ');this.origin3=new THREE.Vector3();this.look=new THREE.Vector3();this.tail=new THREE.Vector3();this.chart=new THREE.Vector2();
  this.spaceSky=new THREE.Color();this.spaceGround=new THREE.Color();this.spaceKey=new THREE.Color();this.nearKey=new THREE.Color();this.nearSky=new THREE.Color();this.nearGround=new THREE.Color();
  this.configure(pivot,environment,id,direction,surface);
 }
 configure(pivot,environment,id,direction,surface){
  this.scene.add(pivot);this.scene.environment=environment;this.scene.environmentIntensity=1;
  this.direction=direction;this.duration=PLANET_TRANSIT_DURATION[direction];
  const location=LOCATIONS[id],palette=this.palette=planetTransitPalette(id);
  const world=this.world=descentWorld(id,LOCATIONS[location?.surfaceHostId]??location,palette);
  applySpaceLighting(this,location?.systemId);
  this.spaceSky.copy(this.hemi.color);this.spaceGround.copy(this.hemi.groundColor);this.spaceKey.copy(this.key.color);
  this.space={hemi:this.hemi.intensity,key:this.key.intensity};
  // The film keeps the flight's own star. Its bearing chooses the course: low
  // over the port's far side on the way in, across the climb on the way out.
  const sun=this.sun=this.key.position.clone().sub(this.key.target.position).normalize();
  sun.y=Math.max(.10,sun.y);sun.normalize();
  this.scenery.configure(world,palette,sun,this.key.color,chartPosition(id,this.chart),surface);
  const bearing=Math.atan2(-sun.x,-sun.z),[inbound,outbound]=world.sun,plan=approachOf(id),hand=this.hand=plan.side,arrival=bearing-hand*inbound;
  this.scenery.turnRing(arrival,hand);
  this.port.configure(world,arrival,hand);
  this.path.configure(direction,world.air,direction==='entry'?arrival:bearing-hand*outbound,this.port.deck,plan);
  this.scenery.placeOrb(...this.orbPlace(world,arrival));
  this.effects.attach(pivot);this.effects.configure(world,this.scenery);
  // Long and broad hulls get the camera distance they need.
  this.stand=Math.max(1,this.effects.size.length()/5.2);
  const vacuum=world.air==='vacuum';this.soundKind=vacuum?'planet-vacuum':'planet';
  this.nearSky.setHex(vacuum?world.pall:palette.sky);this.nearGround.setHex(world.ground[1]);
  this.nearKey.copy(this.spaceKey);if(!vacuum)this.nearKey.lerp(new THREE.Color(0xffd9ac),.5);
  this.near=vacuum?{hemi:1.15,key:Math.min(4.4,this.space.key),bounce:.75}:{hemi:2.1,key:3.9,bounce:1.5};
  this.atmosphereFill.color.setHex(vacuum?world.ground[1]:palette.haze);this.heatLight.color.setHex(world.plasma?.[1]??0xffffff);
  this.update(0);
  // Every effect takes part in the warm-up draw that follows.
  this.effects.reveal();if(world.cloud)this.scenery.foreground.visible=true;
 }
 // Inbound the neighbouring world hangs over the port. Outbound it comes up
 // from behind the limb as the horizon falls away.
 orbPlace(world,arrival){
  if(!world.orb)return [0,0];
  if(this.direction==='entry')return [arrival+this.hand*world.orb.at[0],world.orb.at[1]];
  const last=this.path.sample(1,this.flight),view=last.heading+Math.PI-Math.atan2(last.side-last.aimSide,last.aimBack-last.back);
  return [view+this.hand*.20,-.235+world.orb.size*.35];
 }
 resize(aspect){this.camera.aspect=aspect;this.camera.zoom=Math.min(1,aspect/1.35);this.camera.updateProjectionMatrix();}
 update(t){
  this.progress=t;
  const f=this.path.sample(t,this.flight);
  // A launch blasts its pad. An arrival stirs the ground on the way there.
  const leaving=this.direction==='exit';f.gap=leaving?f.height:f.altitude-this.scenery.height(f.x,f.z);
  f.wash=(1-smooth(5,19,f.gap))*(.35+.65*f.lift);f.padX=leaving?-f.x:0;f.padZ=leaving?-f.z:0;
  const seconds=t*this.duration/1000,pose=this.pose,vacuum=this.world.air==='vacuum';
  // The stream shakes the hull most where it is hottest, and the pad's own
  // wash rocks it a little at the end.
  const shake=f.heat*.030+(vacuum?0:f.wash*.010)+(this.direction==='exit'?.010*smooth(.9,1.2,f.thrust)*(1-smooth(60,180,f.height)):0);
  this.origin3.set(Math.sin(seconds*47)*shake,Math.sin(seconds*61+1)*shake,Math.sin(seconds*53+2)*shake*.5);
  this.order.set(f.nose+Math.sin(seconds*39)*shake*.22,f.heading,f.bank+Math.sin(seconds*43+.6)*shake*.35);
  this.quaternion.setFromEuler(this.order);
  // The dock renderer applies its poses in XYZ order.
  this.euler.setFromQuaternion(this.quaternion,'XYZ');
  const sy=Math.sin(f.heading),cy=Math.cos(f.heading);
  this.velocity.set(-sy*f.speed,f.climb,-cy*f.speed).normalize();this.flow.copy(this.velocity).negate();
  // Heading frame: right is (cos, 0, -sin) and back is (sin, 0, cos).
  const place=(out,right,up,back)=>out.set(cy*right+sy*back,up,cy*back-sy*right);
  const jolt=f.heat*.018+f.wash*.006,k=this.stand;
  place(this.camera.position,f.side*k+Math.sin(seconds*29)*jolt,f.rise*k+Math.sin(seconds*33+.8)*jolt,f.back*k);
  place(this.look,f.aimSide*k,f.aimRise*k+this.effects.centre.y,f.aimBack*k);
  this.camera.up.copy(UP);this.camera.lookAt(this.look);this.camera.updateMatrixWorld();
  const reach=Math.max(1,this.camera.position.distanceTo(this.effects.centre)-this.effects.u.uGirth.value);
  this.scenery.update(this.camera,f,seconds,reach);this.port.update(seconds);
  this.effects.update(f,this.quaternion,this.origin3,seconds,this.flow);
  const orbit=smooth(24,200,f.height),low=1-orbit,mix=THREE.MathUtils.lerp;
  this.hemi.color.copy(this.nearSky).lerp(this.spaceSky,orbit);this.hemi.groundColor.copy(this.nearGround).lerp(this.spaceGround,orbit);
  this.hemi.intensity=mix(this.near.hemi,this.space.hemi,orbit);
  this.key.color.copy(this.nearKey).lerp(this.spaceKey,orbit);this.key.intensity=mix(this.near.key,this.space.key,orbit);
  this.atmosphereFill.intensity=this.near.bounce*low;
  this.heatLight.position.copy(this.velocity).multiplyScalar(10);this.heatLight.intensity=f.heat*3.4;
  this.tail.set(this.effects.centre.x,this.effects.centre.y,this.effects.box.max.z+.35).applyQuaternion(this.quaternion).add(this.origin3);
  this.engineLight.position.copy(this.tail);this.engineLight.intensity=2.6*f.thrust;
  pose.x=this.origin3.x;pose.y=this.origin3.y;pose.z=this.origin3.z;
  pose.pitch=this.euler.x;pose.yaw=this.euler.y;pose.roll=this.euler.z;pose.scale=1;
  pose.thrust=f.thrust;pose.fade=f.fade;pose.altitude=f.height;
  return pose;
 }
 release(){this.effects.detach();this.scene.environment=null;this.scenery.release();}
 dispose(){this.release();this.effects.dispose();this.port.dispose();this.scenery.dispose();}
}
