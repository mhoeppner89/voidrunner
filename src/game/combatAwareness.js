import {npcPathBlocked} from './npcNav.js';
import * as THREE from '../../vendor/three.module.min.js';
import {interceptTime} from './combatTactics.js';
import {npcForwardCone,npcGunneryProfile} from './npcGunnery.js';
import {WEAPONS,weaponRange} from './weapons.js';
import {combatTargetEligible} from './combatTargeting.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const FORWARD=new THREE.Vector3(0,0,-1);

// A lone pilot faces overlapping attack runs, not every opponent firing
// continuously. Rebuild the small local group at 4 Hz; all gun and missile
// paths share the same decision. No changes to rounds already in flight.
function playerAttackGroup(session, now) {
 const g=session.playerAttackGroup??={next:-Infinity,members:[],lead:undefined,leadUntil:0};
 if(now>=g.sampleAt&&now<g.next&&(!g.lead||combatTargetEligible(g.lead)&&g.lead.targetId==='player'))return g;
 g.sampleAt=now;g.next=now+.25;g.members.length=0;g.allies=1;
 const player=session.save.player;
 let best,bestScore=Infinity,flanker;
 for(const actor of session.ships){
  if(actor.targetId!=='player'||!combatTargetEligible(actor)||actor.capitalClass||actor.fleeing||actor.fieldTactic?.kind&&!actor.fieldTactic.firingUntil||actor.patrolMemoryActive||actor.recoveryTargetHidden||actor.combatPlan?.recovery?.active)continue;
  const x=player.position[0]-actor.position[0],y=player.position[1]-actor.position[1],z=player.position[2]-actor.position[2],distance=Math.hypot(x,y,z);
  if(distance>900)continue;
  g.members.push(actor);
  if (now < (actor.flankShotUntil ?? 0) && actor.flankShotTarget === 'player') flanker=actor;
  const [qx,qy,qz,qw]=actor.rotation;
  const facing=(-2*(qx*qz+qw*qy)*x-2*(qy*qz-qw*qx)*y-(1-2*(qx*qx+qy*qy))*z)/Math.max(1,distance);
  const score=distance/Math.max(30,actor.speed)+(1-facing)*3+(actor.combatIntent==='evade'?4:0);
  if(score<bestScore){best=actor;bestScore=score;}
 }
 if(flanker && g.lead!==flanker){g.lead=flanker;g.leadUntil=flanker.flankShotUntil;}
 if(!g.members.includes(g.lead)||now>=g.leadUntil||g.lead?.combatIntent==='evade'){
  g.lead=best;g.leadUntil=now+1.5;
 }
 for(const ally of session.ships){
  if(ally.hostile||ally.faction==='pirates'||!combatTargetEligible(ally)||ally.fleeing||!ally.targetId)continue;
  if(g.members.some(enemy=>enemy.id===ally.targetId)){
   const x=ally.position[0]-player.position[0],y=ally.position[1]-player.position[1],z=ally.position[2]-player.position[2];
   if(x*x+y*y+z*z<900*900)g.allies++;
  }
 }
 return g;
}

export function npcPlayerAttackWindow(session,ship,targetId=ship.targetId) {
 if(targetId!=='player'||session.arena?.observer||ship.capitalClass||ship.tutorialEnemy||ship.tutorialCompanion)return true;
 const now=session.save.world.time;
 // A supporting fighter that has missed a pass must not lose the next
 // settled opportunity to a fixed support phase. Keep the muzzle/LOS gates.
 if(!session.arena && ship.attackRole && now-(ship.lastCombatShotAt??ship.spawnTime)>=4)return true;
 const g=playerAttackGroup(session,now);
 const rank=g.members.indexOf(ship);
 if(g.members.length<=g.allies||rank<0||g.lead===ship){ship.supportAlignedAt=undefined;return true;}
 // Supporting pilots take short firing passes between their approaches.
 // Different phases let the player respond to pressure without a safe pause
 // in which every enemy is artificially forbidden from attacking.
 const phase=(now+(rank+1)*1.1)%3.2;
 // An ally creates more openings, but a 2v3 remains paced while outnumbered.
 const passDuration=Math.min(2,1.15+(g.allies-1)*.4);
 if(phase>=passDuration){ship.supportAlignedAt=undefined;return false;}
 const p=session.save.player,x=p.position[0]-ship.position[0],y=p.position[1]-ship.position[1],z=p.position[2]-ship.position[2];
 const distance=Math.max(1,Math.hypot(x,y,z));
 const vx=p.velocity[0],vy=p.velocity[1],vz=p.velocity[2],radial=(vx*x+vy*y+vz*z)/distance;
 const transverse=Math.sqrt(Math.max(0,vx*vx+vy*vy+vz*vz-radial*radial));
 if(transverse>20&&transverse/distance>.12){
  const [qx,qy,qz,qw]=ship.rotation;
  const facing=(-2*(qx*qz+qw*qy)*x-2*(qy*qz-qw*qx)*y-(1-2*(qx*qx+qy*qy))*z)/distance;
  if(facing<.94){ship.supportAlignedAt=undefined;return false;}
  ship.supportAlignedAt??=now;
  return now-ship.supportAlignedAt>=(ship.pilot?.tier==='ace'?.22:.38);
 }
 ship.supportAlignedAt=undefined;
 return true;
}

// Visible attackers only. Keep the small working set and vectors between scans;
// a pilot does not learn about hidden ships, their controls or their equipment.
function awareness(session,ship,now){
 const s=ship.combatAwareness??={next:0,contacts:[],pool:new Map(),position:new THREE.Vector3(),nose:new THREE.Vector3(),q:new THREE.Quaternion(),delta:new THREE.Vector3(),center:new THREE.Vector3(),edge:new THREE.Vector3(),direction:new THREE.Vector3(),end:new THREE.Vector3(),approachEdge:new THREE.Vector3()};
 if(now<s.next)return s;
 s.next=now+.25;s.position.fromArray(ship.position);s.nose.copy(FORWARD).applyQuaternion(s.q.fromArray(ship.rotation));s.contacts.length=0;s.center.set(0,0,0);s.allies=0;
 for(const other of session.ships){
  if(other===ship||!combatTargetEligible(other))continue;
  s.delta.fromArray(other.position).sub(s.position);const distance=s.delta.length();
  if(distance>1000)continue;
  if(other.faction===ship.faction){if(other.targetId===ship.targetId&&!other.fleeing)s.allies++;continue;}
  if(other.targetId!==ship.id&&other.id!==ship.targetId&&!(other.id===ship.combatThreatId&&now<ship.combatThreatUntil))continue;
  s.end.fromArray(other.position);
  if(session.lineBlocked(s.position,s.end,ship.id)||session.canSee&&!session.canSee(ship.position,other.position,other.dark,Math.hypot(...other.velocity),other.speed,other,ship))continue;
  let c=s.pool.get(other.id);
  if(!c){c={id:other.id,ship:other,position:new THREE.Vector3(),nose:new THREE.Vector3()};s.pool.set(other.id,c);}
  c.ship=other;c.seenAt=now;c.position.copy(s.end);c.distance=distance;c.nose.copy(FORWARD).applyQuaternion(s.q.fromArray(other.rotation));c.facing=-c.nose.dot(s.delta)/Math.max(1,distance);
  s.contacts.push(c);s.center.add(c.position);
 }
 const player=session.save.player;
 if(!player.dockedAt&&combatTargetEligible(player)&&(ship.targetId==='player'||ship.combatThreatId==='player'&&now<ship.combatThreatUntil||ship.hostile&&player.currentTargetId===ship.id)&&session.shipTracksPlayer(ship)){
  s.delta.fromArray(player.position).sub(s.position);const distance=s.delta.length();s.end.fromArray(player.position);
  if(distance<=1000&&!session.lineBlocked(s.position,s.end,ship.id)){
   let c=s.pool.get('player');
   if(!c){c={id:'player',ship:player,position:new THREE.Vector3(),nose:new THREE.Vector3()};s.pool.set('player',c);}
   c.seenAt=now;c.position.copy(s.end);c.distance=distance;c.nose.copy(FORWARD).applyQuaternion(s.q.fromArray(player.rotation));c.facing=-c.nose.dot(s.delta)/Math.max(1,distance);
   s.contacts.push(c);s.center.add(c.position);
  }
 }
 if(s.contacts.length)s.center.multiplyScalar(1/s.contacts.length);
 for(const [id,c] of s.pool)if(now-c.seenAt>5)s.pool.delete(id);
 s.outnumbered=s.contacts.length>s.allies+1;
 return s;
}

// A stable target choice gives an isolated or damaged pursuer time to die.
// Score travel/turn costs as well as damage; avoid switching on every grazing hit.
export function selectCombatFocus(session,ship){
 if(ship.pilot?.tier!=='ace'||!ship.combatFit||ship.capitalClass||ship.tutorialEnemy||ship.tutorialCompanion||!combatTargetEligible(ship)||ship.holdFire||ship.pursuitHoldFire||ship.fleeing||ship.patrolMemoryActive||ship.combatPlan?.recovery?.active)return;
 const now=session.save.world.time,s=awareness(session,ship,now);
 let reach=0;for(const id of ship.combatFit.weapons??[]){const weapon=WEAPONS[id];if(weapon)reach=Math.max(reach,weaponRange(weapon));}
 if(!s.outnumbered)return;
 // Patrol target acquisition may nominate a nearer ship before this call.
 // Preserve the pilot's chosen opponent for the whole firing commitment.
 if(now<(s.focusUntil??0)&&s.contacts.some(c=>c.id===s.focusId&&combatTargetEligible(c.ship)&&c.distance<reach)){ship.targetId=s.focusId;return;}
 let best,current,bestScore=Infinity,currentScore=Infinity;
 for(const c of s.contacts){
  if(!combatTargetEligible(c.ship))continue;
  s.delta.copy(c.position).sub(s.position).normalize();
  let crowd=0;for(const other of s.contacts)if(other!==c)crowd+=Math.max(0,1-other.position.distanceTo(c.position)/350);
  const danger=clamp((c.facing-.7)/.3,0,1)*clamp((500-c.distance)/180,0,1);
  const finish=(c.ship.hull+c.ship.shield)<80?3:0;
  const score=Math.max(0,c.distance-reach*.85)/35+c.distance/130+(1-s.nose.dot(s.delta))*2+(c.ship.hull+c.ship.shield)/70+crowd*.6-danger*6-finish;
  if(c.id===ship.targetId){current=c;currentScore=score;}
  if(score<bestScore){best=c;bestScore=score;}
 }
 if(best&&(!current||bestScore<currentScore-1)){ship.targetId=best.id;s.focusId=best.id;s.focusUntil=now+.75;}
 else {s.focusId=ship.targetId;s.focusUntil=now+.3;}
}

export function planCrossfire(session,ship,plan,now,distance){
 if(ship.pilot?.tier!=='ace'){plan.crossfire=undefined;return;}
 const s=awareness(session,ship,now);
 plan.crossfire=s;s.active=false;s.mode=undefined;
 if(!s.outnumbered||!combatTargetEligible(ship)||ship.fleeing||ship.pursuitHoldFire||!plan.visible||plan.recovery?.active){if(!s.outnumbered){s.approachStarted=undefined;s.approachEdge.set(0,0,0);}return s;}
 const focus=s.contacts.find(c=>c.id===ship.targetId);
 if(!focus)return s;
 s.approachStarted??=now;
 if(distance>550&&now-s.approachStarted<3&&now-(ship.lastCombatShotAt??-Infinity)>5){
  if(s.approachEdge.lengthSq()===0){
   s.edge.copy(focus.position).sub(s.center).addScaledVector(plan.direct,-s.delta.copy(focus.position).sub(s.center).dot(plan.direct));
   if(s.edge.lengthSq()<100)s.edge.copy(plan.right);
   s.edge.normalize();s.approachEdge.copy(s.edge);
  }
  s.direction.copy(plan.relative).addScaledVector(s.approachEdge,700).normalize();
  s.end.copy(plan.position).addScaledVector(s.direction,Math.max(150,ship.speed*2));
  s.active=!npcPathBlocked(session,plan.position,s.end,ship.id);s.mode='flank';
 }
 return s;
}

export function fireCrossfireOpportunity(session,ship){
 const now=session.save.world.time,s=ship.combatAwareness;
 if(ship.pilot?.tier!=='ace'||!s?.outnumbered||now-(ship.lastCombatShotAt??-Infinity)<.001||!combatTargetEligible(ship)||ship.fleeing||ship.pursuitHoldFire||ship.patrolMemoryActive||ship.recoveryTargetHidden||now<(ship.energyRecoverUntil??0)||ship.combatPlan?.recovery?.active)return;
 const fit=ship.combatFit;if(!fit?.weapons||!fit?.attackOrder)return;
 const index=fit.attackOrder.find(i=>{const weapon=fit.weaponDefinitions?.[i]??WEAPONS[fit.weapons[i]];return weapon&&now>=(fit.fireAt?.[i]??0)&&ship.energy>=weapon.energyCost;});
 if(index===undefined)return;
 const weapon=fit.weaponDefinitions?.[index]??WEAPONS[fit.weapons[index]];
 s.position.fromArray(ship.position);s.nose.copy(FORWARD).applyQuaternion(s.q.fromArray(ship.rotation));
 let best,bestFacing=Math.cos(npcForwardCone(weapon));
 for(const c of s.contacts){
  const other=c.ship;if(c.id===ship.targetId||!combatTargetEligible(other)||c.id!=='player'&&other.faction===ship.faction||c.id==='player'&&(other.dockedAt||!session.shipTracksPlayer(ship)))continue;
  s.delta.fromArray(other.position).sub(s.position);const distance=s.delta.length();
  if(distance>weaponRange(weapon)){c.alignedAt=undefined;continue;}
  s.end.fromArray(other.velocity).sub(s.direction.fromArray(ship.velocity));
  const time=weapon.kind==='beam'?0:interceptTime(s.delta.x,s.delta.y,s.delta.z,s.end.x,s.end.y,s.end.z,weapon.speed);
  if(!Number.isFinite(time)||time>weapon.life)continue;
  s.delta.addScaledVector(s.end,time).normalize();const facing=s.nose.dot(s.delta);
  if(facing<=Math.cos(npcForwardCone(weapon))){c.alignedAt=undefined;continue;}
  c.alignedAt??=now;
  if(facing<=bestFacing||(weapon.id==='gauss'||weapon.id==='mortar')&&now-c.alignedAt<npcGunneryProfile(ship).settle)continue;
  if(c.id!=='player'&&session.canSee&&!session.canSee(ship.position,other.position,other.dark,Math.hypot(...other.velocity),other.speed,other,ship))continue;
  s.end.fromArray(other.position);if(session.lineBlocked(s.position,s.end,ship.id))continue;
  best=c;bestFacing=facing;s.edge.copy(s.delta);
 }
 if(best)session.fireNpcGun(ship,s.edge,{target:best.ship,targetId:best.id,index});
}
