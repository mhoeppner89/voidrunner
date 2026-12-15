import * as THREE from '../../vendor/three.module.min.js';
import {weaponAssistCone} from './weapons.js';
const DEG=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const profiles={
 novice:{onTarget:.6,settle:.08,shots:7,pause:.55,spread:2.6*DEG,lead:.90,wander:.5*DEG,curve:.12,beam:.4*DEG,beamSlip:.22,beamWide:1.4*DEG,turretError:1.25,turretAcquire:.45,turretTurn:.85},
 veteran:{onTarget:.6,settle:.12,shots:5,pause:.35,spread:.6*DEG,lead:.99,wander:.25*DEG,curve:.55,beam:.18*DEG,beamSlip:.09,beamWide:1*DEG,turretError:.65,turretAcquire:.3,turretTurn:1},
 ace:{onTarget:.6,settle:0,shots:8,pause:.15,spread:.28*DEG,lead:.998,wander:.16*DEG,curve:.85,beam:.055*DEG,beamSlip:.015,beamWide:.55*DEG,turretError:.35,turretAcquire:.18,turretTurn:1.15},
};
export const npcGunneryProfile=(ship,closeDefense=false)=>closeDefense?profiles.veteran:profiles[ship.pilot?.tier]??profiles.veteran;
// Near misses. Each burst is either on target (profile.onTarget, the same for
// every tier, so skill shows only in precision and tracking) or lined up
// just off the hull: NEAR_MISS_RING target radii from its centre, walking
// slowly around it while the burst lasts. Most misses then pass close enough
// to see and hear instead of scattering wide. The offset scales with the
// target's size and distance, so it reads the same at any range.
export const NEAR_MISS_RING=Object.freeze([1.5,2.5]);
// Each independent broadside discharge is a single-round burst. Offset
// the projectile in the turret's plane, without slewing the ship's bow.
export function broadsideDirection(ship,direction,distance,radius,out,side,up){
 const rng=ship.aiRng??Math.random;
 out.copy(direction);
 if(distance<=radius||rng()<npcGunneryProfile(ship).onTarget)return out;
 const angle=rng()*Math.PI*2;
 const spread=(NEAR_MISS_RING[0]+rng()*(NEAR_MISS_RING[1]-NEAR_MISS_RING[0]))*radius/distance;
 up.set(0,Math.abs(direction.y)<.9?1:0,Math.abs(direction.y)<.9?0:1);
 side.crossVectors(direction,up).normalize();up.crossVectors(side,direction);
 return out.addScaledVector(side,spread*Math.cos(angle)).addScaledVector(up,spread*Math.sin(angle)).normalize();
}
const NEAR_MISS_WALK=1.2;
export const DEFAULT_NPC_AIM_ERROR=1.5;
// Give every non-frigate NPC a modest, trajectory-independent fairness buffer.
// The observer may override it for controlled NPC-vs-NPC studies. Concord
// frigates keep their authored capital accuracy in every mode.
export const npcAimErrorFactor=ship=>{
 if(ship.capitalClass==='frigate')return 1;
 const observerFactor=Number(ship.observerAimErrorFactor);
 if(Number.isFinite(observerFactor))return observerFactor;
 return DEFAULT_NPC_AIM_ERROR;
};
export const npcForwardCone=weapon=>weapon?.kind==='beam'?weaponAssistCone(weapon):(weapon?.id==='ripper'?7:weapon?.id==='pulse'||weapon?.id==='pulse-mk2'?6:4)*DEG;
// Start a short ranging burst while bringing the nose onto the lead point.
// This widens only trigger permission: rounds outside the normal correction
// cone still leave along the barrel and can miss by the full pointing error.
const RANGING_CONES=Object.freeze({pulse:18,'pulse-mk2':18,ripper:20,ion:14,gauss:8,mortar:10,pdc:14});
const sprayCone=weapon=>(RANGING_CONES[weapon?.id]??0)*DEG;
export const npcTriggerCone=(ship,weapon,now=0)=>ship.gunSpeculateWeapon===weapon?.id&&now<(ship.gunSpeculateUntil??0)?sprayCone(weapon):npcForwardCone(weapon);
export function npcTriggerReady(ship,weapon,facing,now){
 if(ship.gunDecisionTarget!==ship.targetId){ship.gunDecisionTarget=ship.targetId;ship.gunAlignedSince=undefined;ship.gunLastAlignedAt=-Infinity;ship.gunSpeculateUntil=0;ship.gunDecisionAt=-Infinity;}
 const previousAt=ship.gunDecisionAt??-Infinity,previousFacing=ship.gunDecisionFacing??facing;
 ship.gunDecisionAt=now;ship.gunDecisionFacing=facing;
 if(facing<Math.cos(npcForwardCone(weapon)))ship.gunAlignedSince=undefined;
 if(now<(ship.gunBurstPauseUntil??0))return false;
 if(facing<Math.cos(npcForwardCone(weapon))){
  ship.gunAlignedSince=undefined;
  const cone=sprayCone(weapon);
  if(!cone||facing<Math.cos(cone))return false;
  const approaching=now>previousAt&&now-previousAt<=.25&&(facing-previousFacing)/(now-previousAt)>.005;
  if(now>=(ship.gunSpeculateReadyAt??0)&&(approaching||now-(ship.gunLastAlignedAt??-Infinity)<.35)){
   const duration=weapon.id==='pulse'||weapon.id==='pulse-mk2'?.9:weapon.id==='ripper'?.85:.55;
   ship.gunSpeculateWeapon=weapon.id;ship.gunSpeculateUntil=now+duration;ship.gunSpeculateReadyAt=now+duration+.6;
  }
  return ship.gunSpeculateWeapon===weapon.id&&now<(ship.gunSpeculateUntil??0);
 }
 ship.gunLastAlignedAt=now;
 ship.gunAlignedSince??=now;
 const easy=weapon?.kind==='beam'||weapon?.id==='pulse'||weapon?.id==='pulse-mk2'||weapon?.id==='ripper';
 return now-ship.gunAlignedSince>=(easy?0:npcGunneryProfile(ship).settle);
}
export function recordNpcShot(ship,now){ship.lastCombatShotAt=now;const p=npcGunneryProfile(ship);ship.gunBurstCount=(ship.gunBurstCount??0)+1;if(ship.gunBurstCount>=p.shots){ship.gunBurstCount=0;ship.gunBurstPauseUntil=now+p.pause;}}
function aimState(ship){
 if(!ship.gunAim){let hash=0;for(const c of ship.id??'pilot')hash=(hash*31+c.charCodeAt(0))>>>0;
  ship.gunAim={missRadii:0,missAngle:0,missAt:0,missBurst:undefined,rotation:new THREE.Quaternion(),error:new THREE.Vector3(),velocity:new THREE.Vector3(),trackedVelocity:new THREE.Vector3(),acceleration:new THREE.Vector3(),delta:new THREE.Vector3(),phase:hash%628/100,observedAt:-Infinity};}
 return ship.gunAim;
}
// Called by the visible-target planner at 5 Hz (3.3 Hz for novices). Never
// sample controls or a hidden target; reacquisition starts with no acceleration.
export function observeNpcTargetMotion(ship,velocity,now,visible){
 const s=aimState(ship),dt=now-s.observedAt;
 if(!visible||!velocity){s.visible=false;s.acceleration.set(0,0,0);return;}
 if(!s.visible||s.targetId!==ship.targetId||dt<=0||dt>.6){s.acceleration.set(0,0,0);s.trackedVelocity.copy(velocity);}
 else {s.delta.copy(velocity).sub(s.velocity).multiplyScalar(1/dt).clampLength(0,40);s.acceleration.lerp(s.delta,1-Math.exp(-6*dt));s.trackedVelocity.lerp(velocity,1-Math.exp(-(ship.pilot?.tier==='ace'?5:ship.pilot?.tier==='novice'?2:3)*dt));}
 s.velocity.copy(velocity);s.targetId=ship.targetId;s.observedAt=now;s.visible=true;
}
export function applyNpcTurnLead(ship,predicted,leadTime,now){
 const s=ship.gunAim;
 if(!s?.visible||s.targetId!==ship.targetId||ship.patrolMemoryActive||now-s.observedAt>.4||!Number.isFinite(leadTime))return predicted;
 const horizon=Math.min(.75,Math.max(0,leadTime));
 s.delta.copy(s.acceleration).multiplyScalar(.5*horizon*horizon*npcGunneryProfile(ship).curve).clampLength(0,Math.min(12,predicted.length()*Math.tan(2*DEG)));
 return predicted.add(s.delta);
}
// Speculative rounds still follow the barrel; their wider trigger window does
// not grant wider aim correction. Pointing errors move the actual beam/ray.
// A new burst starts when the burst counter is back at zero; roll its intent once.
function rollNearMiss(s,p,now,rng){
 s.missRadii=rng()<p.onTarget?0:NEAR_MISS_RING[0]+(NEAR_MISS_RING[1]-NEAR_MISS_RING[0])*rng();
 s.missAngle=rng()*Math.PI*2;s.missAt=now;
}
function nearMissOffset(ship,s,p,now,rng){
 const burst=(ship.gunBurstCount??0)===0?(ship.gunBurstPauseUntil??0):s.missBurst;
 if(burst!==s.missBurst){
  s.missBurst=burst;
  rollNearMiss(s,p,now,rng);
 }
 return s.missRadii;
}
const beamSpread=(p,rng)=>rng()<p.beamSlip?p.beamWide:p.beam;
// Deck mounts track independently of the nose. Keep each burst's miss
// roll on its mount and apply slip in the barrel plane only at discharge.
export function closeDefenceDirection(s,p,now,distance,targetRadius,beam,error){
 const rng=s.aimRng;
 let angle,offset;
 if(beam){
  const spread=beamSpread(p,rng)*error;
  offset=Math.sqrt(rng())*Math.tan(spread);angle=rng()*Math.PI*2;
 }else{
  if(!s.burstRemaining||s.missRadii===undefined)rollNearMiss(s,p,now,rng);
  if(!s.missRadii||distance<=targetRadius)return s.direction;
  angle=s.missAngle+NEAR_MISS_WALK*(now-s.missAt);offset=s.missRadii*targetRadius/distance;
 }
 const side=s.scratch.set(0,Math.abs(s.direction.y)<.9?1:0,Math.abs(s.direction.y)<.9?0:1);
 side.crossVectors(s.direction,side).normalize();
 const up=s.local.crossVectors(side,s.direction);
 return s.desired.copy(s.direction).addScaledVector(side,offset*Math.cos(angle)).addScaledVector(up,offset*Math.sin(angle)).normalize();
}
export function npcShotDirection(ship,weapon,targetDirection,out,now=0,distance=0,targetRadius=0){
 const s=aimState(ship),rotation=s.rotation.fromArray(ship.rotation);
 out.set(0,0,-1).applyQuaternion(rotation);
 if(out.dot(targetDirection)<Math.cos(npcTriggerCone(ship,weapon,now)))return false;
 const rng=ship.aiRng??Math.random,p=npcGunneryProfile(ship),beam=weapon?.kind==='beam',gauss=weapon?.kind==='gauss',aimError=npcAimErrorFactor(ship)/(weapon?.gunneryAccuracy??1);
 let spread=p.spread*aimError;
 if(beam){out.copy(targetDirection);spread=beamSpread(p,rng)*aimError;}
 else {
  const tier=ship.pilot?.tier??'veteran',hard=gauss||weapon?.id==='mortar';
  // Precision weapons demand deliberate tracking; forgiving guns retain a
  // useful stream of speculative fire even with inexperienced pilots.
  if(hard)spread*=tier==='novice'?(gauss?1.2:1.35):tier==='veteran'?1.4:1;
  else spread*=tier==='novice'?.65:1;
  if(gauss)spread*=.45+.6*clamp(distance/weapon.range,0,1);
  if(out.dot(targetDirection)>=Math.cos(npcForwardCone(weapon)))out.lerp(targetDirection,tier==='ace'?(hard?.96:.94):tier==='veteran'?(hard?.55:.97):gauss?.85:hard?.25:.65).normalize();
 }
 // Beams keep their own slip model; projectile bursts may line up just off the hull.
 let missX=0,missY=0;
 if(!beam&&targetRadius>0&&distance>targetRadius){
  const radii=nearMissOffset(ship,s,p,now,rng);
  if(radii>0){const angle=s.missAngle+NEAR_MISS_WALK*(now-s.missAt),offset=radii*targetRadius/distance;missX=Math.cos(angle)*offset;missY=Math.sin(angle)*offset;}
 }
 const radius=Math.sqrt(rng())*Math.tan(spread),angle=rng()*Math.PI*2;
 const wander=p.wander*(beam?.2:gauss?.5:1)*aimError,phase=now*1.7+s.phase;
 s.error.set(Math.cos(angle)*radius+Math.sin(phase)*wander+missX,Math.sin(angle)*radius+Math.sin(phase*1.31+1.2)*wander+missY,0).applyQuaternion(rotation);
 out.add(s.error).normalize();
 return true;
}

export function npcTrackedVelocity(ship,velocity,out){const s=ship.gunAim;return out.copy(s?.visible&&s.targetId===ship.targetId?s.trackedVelocity:velocity);}
