import {sightBlocked} from './locations/thunderheadWeather.js';
import {npcPathBlocked} from './npcNav.js';
import * as THREE from '../../vendor/three.module.min.js';
import {combatPatienceExpired,combatTargetEligible} from './combatTargeting.js';
import {WEAPONS,weaponRange,weaponShotDamage} from './weapons.js';
import {observeNpcTargetMotion} from './npcGunnery.js';
import {planCrossfire,npcPlayerAttackWindow} from './combatAwareness.js';
import {advanceCoverSearches,planTerrainFlank,planApproachAmbush} from './combatTactics.js';
import {planShieldRecovery} from './combatRecovery.js';
import {observeCamper} from './standoffTactics.js';
import {planIntercept} from './factionTactics.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const UP=new THREE.Vector3(0,1,0),FORWARD=new THREE.Vector3(0,0,-1);
// Short tactical breaks belong to the same fight. A prolonged pause in combat
// planning starts a new engagement even if the previous target returns.
const ENGAGEMENT_GAP=20;
// Nature changes choices, not skill, propulsion or collision clearance.
const STYLES={
 timid:{range:1.12,lead:.82,commit:.8,risk:.78,shield:.5,away:.34,vertical:0},
 steady:{range:1,lead:1,commit:1,risk:1,shield:.35,away:.22,vertical:0},
 aggressive:{range:.9,lead:1.12,commit:1.1,risk:1.12,shield:.27,away:.12,vertical:0},
 flamboyant:{range:1.02,lead:1.04,commit:.9,risk:.95,shield:.35,away:.22,vertical:.18},
};

function state() {
 return {next:0,plans:0,q:new THREE.Quaternion(),position:new THREE.Vector3(),nose:new THREE.Vector3(),travel:new THREE.Vector3(),relative:new THREE.Vector3(),direct:new THREE.Vector3(),targetVelocity:new THREE.Vector3(),targetNose:new THREE.Vector3(),threatPosition:new THREE.Vector3(),threatNose:new THREE.Vector3(),right:new THREE.Vector3(),up:new THREE.Vector3(),candidate:new THREE.Vector3(),end:new THREE.Vector3(),delta:new THREE.Vector3(),escape:new THREE.Vector3(),passDirection:new THREE.Vector3(),reapproach:new THREE.Vector3(),offset:new THREE.Vector3(),teamAxis:new THREE.Vector3(),teamUp:new THREE.Vector3(),lastProgress:0,bestFacing:-1,bestRangeError:Infinity,reapproachUntil:0};
}
function basis(direction,right,up) {
 right.crossVectors(direction,UP);if(right.lengthSq()<.001)right.set(1,0,0);else right.normalize();
 up.crossVectors(right,direction).normalize();
}
function allied(a,b){return a!==b&&a.faction===b.faction&&b.hull>0;}

// A shared, short-lived assignment prevents every wing member choosing itself
// as the pressure pilot. Only nearby allies already attacking this target join.
function attackTeam(session,ship,target,now) {
 if(!ship.targetId)return;
 const teams=session.combatTeams??=new Map(),key=`${ship.faction}:${ship.targetId}`;
 let team=teams.get(key);
 if(!team){team={next:0,leaderUntil:0,members:[]};teams.set(key,team);}
 if(now>=team.next||!combatTargetEligible(team.leader)){
  team.next=now+.5;team.members.length=0;
  let best,bestScore=Infinity;
  for(const other of session.ships){
   if(other.faction!==ship.faction||other.targetId!==ship.targetId||!combatTargetEligible(other)||other.fleeing||other.fieldTactic?.kind||other.patrolMemoryActive||other.combatPlan?.recovery?.active)continue;
   const x=target.x-other.position[0],y=target.y-other.position[1],z=target.z-other.position[2],distance=Math.hypot(x,y,z);
   if(distance>900)continue;
   team.members.push(other);
   const [qx,qy,qz,qw]=other.rotation;
   const facing=(-2*(qx*qz+qw*qy)*x-2*(qy*qz-qw*qx)*y-(1-2*(qx*qx+qy*qy))*z)/Math.max(1,distance);
   const score=(other.attackRole==='flank'?5:0)+distance/Math.max(20,other.speed)+(1-facing)*2+(other.combatIntent==='evade'?5:0)+(other.hull<other.maxHull*.4?5:0);
   if(score<bestScore){best=other;bestScore=score;}
  }
  if(now>=team.leaderUntil||!team.members.includes(team.leader)||team.leader?.combatIntent==='evade'){
   team.leader=best;team.leaderUntil=now+2;
  }
  team.members.sort((a,b)=>a.id.localeCompare(b.id));
 }
 // Old engagements must not accumulate references for a whole career session.
 if(now>=(session.nextCombatTeamCleanup??0)){
  session.nextCombatTeamCleanup=now+5;
  for(const [id,entry] of teams)if(entry.next<now-5)teams.delete(id);
 }
 return team;
}

function hullCrossesLane(session,actor,start,direction,distance) {
 const position=actor.position;
 const x=position[0]-start.x,y=position[1]-start.y,z=position[2]-start.z;
 const along=x*direction.x+y*direction.y+z*direction.z;
 if(along<=0||along>=distance)return false;
 const extents=actor===session.save.player?session.playerHullExtents():session.npcHullExtents(actor);
 const radius=Math.max(extents[0],extents[1],extents[2])+2;
 return x*x+y*y+z*z-along*along<radius*radius;
}
export function friendlyFiringLaneBlocked(session,ship,start,direction,distance,targetId=ship.targetId) {
 const player=session.save.player;
 // Allied forward guns can physically hit the pilot, just like their turrets.
 if(!ship.hostile&&!ship.observerTeam&&targetId!=='player'&&player.hull>0&&!player.dockedAt
    &&hullCrossesLane(session,player,start,direction,distance))return true;
 for(const other of session.ships){
  if(!allied(ship,other)||other.id===targetId)continue;
  if(hullCrossesLane(session,other,start,direction,distance))return true;
 }
 return false;
}

function chooseEscape(session,ship,s,now,novice) {
 const stats=ship.combatFit.stats,speed=Math.max(ship.speed*.65,s.travel.length());
 const style=STYLES[ship.pilot?.temperament]??STYLES.steady;
 // Evaluate finite acceleration and turn time, not an instantaneous sideways jump.
 const horizon=novice?.7:ship.pilot?.tier==='ace'?1.3:1;
 // Under fire, a trained pilot can use a passing plate to cut the
 // attacker's sightline. Compare only the exits already being considered.
 const seekCover=!novice&&s.visible&&ship.fieldNav?.obstacles?.length
  &&now<ship.evasiveUntil&&now<ship.combatThreatUntil&&ship.combatThreatId===s.threatId;
 let best=-Infinity;
 for(let i=0;i<(novice?2:4);i++){
  s.candidate.copy(i<2?s.right:s.up).multiplyScalar(i%2===0?1:-1).addScaledVector(s.direct,-style.away);
  if(s.travel.lengthSq()>1)s.candidate.addScaledVector(s.delta.copy(s.travel).normalize(),.25);
  s.candidate.normalize();
  const angle=Math.acos(clamp(s.nose.dot(s.candidate),-1,1));
  const turnTime=Math.max(Math.sqrt(2*angle/stats.angularAcceleration),angle/(stats.angularAcceleration/stats.angularDamping));
  s.delta.copy(s.candidate).multiplyScalar(speed).sub(s.travel).clampLength(0,stats.acceleration*horizon);
  s.end.copy(s.position).addScaledVector(s.travel,horizon).addScaledVector(s.delta,.5*horizon*clamp(horizon/Math.max(.2,turnTime),0,1));
  const blocked=npcPathBlocked(session,s.position,s.end,ship.id);
  // Also check the exit corridor after the turn; immediate drift can still be safe.
  s.delta.copy(s.end).addScaledVector(s.candidate,speed*.8);
  const exitBlocked=npcPathBlocked(session,s.end,s.delta,ship.id);
  const screened=seekCover&&!blocked&&!exitBlocked&&npcPathBlocked(session,s.threatPosition,s.delta,ship.id);
  s.delta.copy(s.end).sub(s.threatPosition).normalize();
  const offNose=1-s.threatNose.dot(s.delta);
  const score=offNose*4+(1-Math.abs(s.candidate.dot(s.direct)))*.25-turnTime*.08-(blocked?8:0)-(exitBlocked?4:0)+(i>=2?style.vertical:0)+(screened?1:0);
  if(score>best){best=score;s.escape.copy(s.candidate);s.escapeChoice=i;s.screenedEscape=Boolean(screened);}
 }
 s.escapePlannedUntil=now+(novice?1.1:.8);
}

export function planCombatFlight(session,ship,targetPosition,targetVelocity,lead,distance,closing) {
 const now=session.save.world.time,s=ship.combatPlan??=state();
 const targetChanged=s.targetId!==ship.targetId;
 if(targetChanged){s.targetId=ship.targetId;s.next=0;s.lastProgress=now;s.bestFacing=-1;s.bestRangeError=Infinity;s.reapproachUntil=0;s.passUntil=0;s.escapePlannedUntil=0;ship.repositionUntil=0;ship.fireCommitUntil=0;}
 if(targetChanged||s.engagementStartedAt===undefined||now-s.engagementUpdatedAt>ENGAGEMENT_GAP)s.engagementStartedAt=now;
 s.engagementUpdatedAt=now;
 const impatient=combatPatienceExpired(ship,now);
 if(s.impatient!==impatient){s.impatient=impatient;s.next=0;}
 if(ship.coverSearch?.pending)advanceCoverSearches(session);
 if(now<s.next)return s;
 const novice=ship.pilot?.tier==='novice',ace=ship.pilot?.tier==='ace';
 s.next=now+(novice?.3:.2);s.plans++;
 const stats=ship.combatFit.stats;
 const style=STYLES[ship.pilot?.temperament]??STYLES.steady;
 s.attackWindowOpen=npcPlayerAttackWindow(session,ship);
 s.supportApproach=!s.attackWindowOpen;
 // An inexperienced marksman closes to a usable shot instead of missing
 // indefinitely from the railgun's maximum standoff distance.
 const baseRange=novice&&ship.combatFit.weapons?.at(-1)==='gauss'?300:ship.combatFit.profile.range;
 const mainWeapon=WEAPONS[ship.combatFit.weapons?.at(-1)];
 // In open water a novice with ordinary guns follows through on a pass.
 // Field pilots keep their extra turning room near rock and wreckage.
 const passRange=novice&&!session.activeInstanceId&&(mainWeapon?.kind==='laser'||mainWeapon?.kind==='beam')?baseRange*.8:baseRange;
 const effectiveRange=mainWeapon?Math.min(weaponRange(mainWeapon),(ship.fireRange??weaponRange(mainWeapon))*(ship.pilot?.fireRangeMul??1)):Infinity;
 const preferred=style.range===1?passRange:Math.min(passRange*style.range,effectiveRange*.82);
 s.engagementRange=preferred;
 s.position.fromArray(ship.position);s.travel.fromArray(ship.velocity);s.nose.copy(FORWARD).applyQuaternion(s.q.fromArray(ship.rotation));
 s.relative.copy(targetPosition).sub(s.position);s.direct.copy(s.relative).normalize();
 s.targetVelocity.copy(targetVelocity??s.delta.set(0,0,0));
 s.visible=!ship.patrolMemoryActive&&!ship.recoveryTargetHidden&&!sightBlocked(session,s.position,targetPosition,ship.id);
 observeNpcTargetMotion(ship,targetVelocity,now,s.visible);
 const target=s.visible?(ship.targetId==='player'?session.save.player:session.ships.find(x=>x.id===ship.targetId)):undefined;
 s.targetNose.copy(s.direct);
 if(target?.rotation)s.targetNose.copy(FORWARD).applyQuaternion(s.q.fromArray(target.rotation));
 const facing=s.nose.dot(lead),targetSpeed=s.targetVelocity.length();
 s.targetRadial=s.targetVelocity.dot(s.direct);
 s.delta.copy(s.targetVelocity).sub(s.travel);
 s.angularRate=s.delta.cross(s.relative).length()/Math.max(1,distance*distance);
 // A crossing target needs more room than a parked one. Keep this bounded by
 // the fitting's useful range so close-range weapons retain their role.
 s.movingEngagement=!novice&&targetSpeed>15;
 const turnAuthority=stats.angularAcceleration/stats.angularDamping;
 s.preferredRange=s.movingEngagement&&mainWeapon?Math.min(weaponRange(mainWeapon)*.85,preferred+Math.min(100,preferred*.9),Math.max(preferred*1.1,s.angularRate*distance/Math.max(.2,turnAuthority*.35)+ship.speed*.4)):preferred;
 // A cautious marksman still needs to enter their own trigger envelope. Extra
 // tracking room must not turn their shorter firing range into a quiet orbit.
 if(style.range!==1)s.preferredRange=Math.min(s.preferredRange,effectiveRange*.82);
 const future=Math.min(novice?.6:1.2,distance/Math.max(30,Math.abs(closing)));
 s.delta.copy(s.targetVelocity).sub(s.travel).multiplyScalar(future).add(s.relative).normalize();
 const angle=Math.acos(clamp(s.nose.dot(s.delta),-1,1));
 s.turnTime=Math.max(Math.sqrt(2*angle/stats.angularAcceleration),angle/(stats.angularAcceleration/stats.angularDamping));
 s.clearance=novice?Math.max(24,Math.min(180,preferred*.35)):Math.max(24,Math.min(preferred*.35,60,ship.speed/turnAuthority*.45));
 // Begin the crossing turn before the NPC contact bubble can remove all
 // closing velocity. Hull sizes matter even for stationary, unthreatened foes.
 const ownRadius=Math.max(...session.npcHullExtents(ship));
 const targetRadius=target?Math.max(...(ship.targetId==='player'?session.playerHullExtents():session.npcHullExtents(target))):ownRadius;
 s.clearance=Math.max(s.clearance,ownRadius+targetRadius+24+Math.max(12,ship.speed*.25));
 const room=Math.max(0,distance-Math.max(s.clearance,preferred*.55)),reaction=novice?.3:ace?.1:.18;
 const deceleration=stats.acceleration*1.25;
 s.brakingDistance=Math.max(0,closing)**2/(2*deceleration)+Math.max(0,closing)*(reaction+Math.min(1.5,s.turnTime)*.35);
 s.overshoot=closing>12&&room<s.brakingDistance;
 s.safeClosing=Math.max(0,Math.sqrt(2*deceleration*room)-deceleration*reaction);
 s.pursuit=targetSpeed>10&&distance>preferred*1.15?'lead':targetSpeed>10&&distance<preferred*1.1&&(s.angularRate>.12||s.overshoot)&&s.targetNose.dot(s.direct)>.3?'lag':'direct';
 s.pursuitTime=s.pursuit==='lead'?Math.min(novice?.45:ace?1.2:.85,distance/Math.max(40,ship.speed+targetSpeed)):s.pursuit==='lag'?-.35:0;
 s.pursuitTime*=style.lead;

 // Preserve a short, affordable firing opportunity. A heavy incoming hit always
 // cancels this; novices retain their unconditional light-hit break behavior.
 const weapon=ship.combatFit.weaponDefinitions?.[ship.combatWeaponIndex]??WEAPONS[ship.combatFit.weapons?.[ship.combatWeaponIndex]];
 const trackingWeapon=weapon??mainWeapon;
 s.aimingRun=s.visible&&trackingWeapon&&distance<weaponRange(trackingWeapon)&&facing>.35;
 // Under sustained grazing fire a pilot can otherwise start a second
 // defensive break before turning far enough to take even one shot.
 // Finish the return turn, but yield to terrain, missiles and close passes.
 s.returnPass=!session.arena && !!ship.attackRole && s.visible && trackingWeapon
  && distance<weaponRange(trackingWeapon) && distance>s.clearance+Math.max(0,closing)*.8
  && now-(ship.lastCombatShotAt??ship.spawnTime)>3.5 && now>=(ship.missileBreakUntil??0)
  && !ship.fleeing && !ship.holdFire && !ship.pursuitHoldFire && !ship.fieldTactic?.kind;
 const effectiveReserve=ship.shield+ship.hull*.4;
 ship.fireCommitDamageLimit=Math.max(5,effectiveReserve*(ace?.3:.22)*style.risk*(impatient?1.5:1));
 let salvo=0;for(const id of ship.combatFit.weapons)salvo+=weaponShotDamage(WEAPONS[id]);
 const finishing=target&&target.hull+target.shield<=salvo*3;
 // Scatter fits must first close to useful pellet density; an early aiming
 // coast at maximum reach gives long-range opponents a free standoff.
 const commitRange=weapon?.id==='ripper'?175:weapon?weaponRange(weapon):0;
 s.finishing=ace&&finishing&&ship.hull+ship.shield>(target.hull+target.shield)*1.3&&distance>45&&facing>.94;
 const canCommit=ship.shield>ship.maxShield*style.shield||ace&&finishing&&ship.hull>ship.maxHull*.6||impatient&&ship.hull>ship.maxHull*.35;
 if(!novice&&s.attackWindowOpen&&s.visible&&weapon&&facing>.94&&distance>s.clearance+Math.max(0,closing)*.8&&distance<commitRange&&ship.energy>=weapon.energyCost&&now>=(ship.combatFit.fireAt[ship.combatWeaponIndex]??0)-.2&&now>=(ship.gunBurstPauseUntil??0)&&now>=(ship.fireCommitReadyAt??0)&&canCommit&&!friendlyFiringLaneBlocked(session,ship,s.position,lead,distance)){
  ship.fireCommitUntil=now+(ace?1:.8)*style.commit*(impatient?1.5:1);ship.fireCommitReadyAt=now+1.8;
  ship.fireCommitStarted=now;ship.fireCommitPressure=(ship.combatPressure??0)*Math.exp(-Math.max(0,now-(ship.combatPressureAt??now))/1.5);
 }

 // Plan against the observed attacker, which need not be the current target.
 s.threatId=ship.targetId;s.threatPosition.copy(targetPosition);s.threatNose.copy(s.direct).negate();
 const threatId=now<(ship.combatThreatUntil??0)?ship.combatThreatId:ship.targetId;
 const threat=threatId==='player'?session.save.player:session.ships.find(x=>x.id===threatId);
 if(threat?.position&&!ship.patrolMemoryActive&&(threatId!=='player'||ship.targetId==='player'||session.shipTracksPlayer(ship))){
  s.delta.fromArray(threat.position);
  // The target often is the attacker. Reuse this plan's sight test only
  // for the exact point the pilot just observed.
  if((s.visible&&threat===target&&s.delta.equals(targetPosition))||!sightBlocked(session,s.position,s.delta,ship.id)){
   s.threatId=threatId;s.threatPosition.copy(s.delta);if(threat.rotation)s.threatNose.copy(FORWARD).applyQuaternion(s.q.fromArray(threat.rotation));
  }
 }
 s.delta.copy(s.threatPosition).sub(s.position).normalize();basis(s.delta,s.right,s.up);
 observeCamper(session,ship,s,targetPosition,now);
 planShieldRecovery(session,ship,s,target,now,distance);
 if(ship.targetId==='player' && session.activeInstanceId)planApproachAmbush(session,ship,s,targetPosition,now);
 planCrossfire(session,ship,s,now,distance);
 const closePass=distance<s.clearance||closing>10&&distance<s.clearance+Math.min(65,closing*.65);
 if(ship.wingOrder==='drawfire' && s.visible && distance<preferred && now>=(ship.drawJinkAt??0)){
  ship.evasiveUntil=now+1;ship.drawJinkAt=now+4;
 }
 const needsBreak=now<(ship.evasiveUntil??0)||s.overshoot||closePass;
 if(needsBreak&&now>=(s.escapePlannedUntil??0))chooseEscape(session,ship,s,now,novice);
 // Hold a world-space exit heading through the merge. Re-aiming this vector
 // every planning tick turns a clearance maneuver into an orbit at contact range.
 if(closePass&&now>=(s.passUntil??0)&&!s.recovery.active&&!ship.covering&&!ship.fleeing){
  // Preserve most of the existing velocity heading, adding an evasive bend
  // instead of asking the pilot to snap onto a perpendicular escape vector.
  const momentum=s.travel.lengthSq()>.5?s.passDirection.copy(s.travel).normalize():s.passDirection.copy(s.nose);
  momentum.multiplyScalar(.65).addScaledVector(s.escape,.35).addScaledVector(s.direct,-.18).normalize();
  s.passUntil=now+clamp(s.clearance/Math.max(30,ship.speed)+.65,1.3,2.3);
  if(!session.arena && ship.attackRole)s.passUntil=Math.min(s.passUntil,now+1.4);
  ship.repositionUntil=Math.max(ship.repositionUntil??0,s.passUntil);
 }

 const rangeError=Math.abs(distance-preferred);
 if(now-(ship.lastCombatShotAt??-Infinity)<.6||facing>s.bestFacing+.08||rangeError<s.bestRangeError-Math.max(25,preferred*.15)){
  s.lastProgress=now;s.bestFacing=facing;s.bestRangeError=rangeError;
 }
 const navigated=ship.fieldNav?.active||ship.fieldNav?.roundField;
 if(!s.visible||navigated||distance>preferred*2.5){s.lastProgress=now;s.bestFacing=facing;s.bestRangeError=rangeError;s.reapproachUntil=0;}
 if(!navigated&&!s.recovery.active&&s.visible&&!needsBreak&&now-s.lastProgress>(novice?7:ace?4:5)&&now>=(s.reapproachReadyAt??0)){
  const side=((s.reapproachCount=(s.reapproachCount??0)+1)%2?1:-1);
  s.reapproach.copy(s.up).multiplyScalar(side*.85).addScaledVector(s.right,.4).addScaledVector(s.direct,-.25).normalize();
  s.reapproachUntil=now+1.3;s.reapproachReadyAt=now+7;s.lastProgress=now;s.bestFacing=-1;s.bestRangeError=Infinity;
 }
 s.offset.set(0,0,0);s.teamRole='solo';
 const team=s.visible?attackTeam(session,ship,targetPosition,now):undefined;
 if(team && (team.leader===ship || team.members.length===1) && ship.wingOrder==='aggressive' && session.save.player.currentTargetId===ship.targetId)
  planTerrainFlank(session,ship,s,team,targetPosition,now);
 if(team?.leader&&team.members.length>1){
  s.teamRole=team.leader===ship?'pressure':'flank';s.teamLeaderId=team.leader.id;
  if(s.teamRole==='flank'){
   planTerrainFlank(session,ship,s,team,targetPosition,now);
   let rank=0;for(const other of team.members){if(other===ship)break;if(other!==team.leader)rank++;}
   s.delta.copy(targetPosition).sub(s.candidate.fromArray(team.leader.position)).normalize();basis(s.delta,s.teamAxis,s.teamUp);
   const phase=rank*Math.PI*2/Math.max(2,team.members.length-1);
   s.offset.copy(s.teamAxis).multiplyScalar(Math.cos(phase)*Math.min(110,preferred*.4)).addScaledVector(s.teamUp,Math.sin(phase)*Math.min(90,preferred*.35));
  }
 }
 s.interceptRole=planIntercept(session,ship,s,team,target,distance);
 return s;
}

export function combatPursuitDirection(ship,targetPosition,lead,distance,out) {
 const s=ship.combatPlan,preferred=s?.engagementRange??ship.combatFit.profile.range;
 out.copy(lead);
 if(!s)return out;
 // Pursuit geometry steers the approach, but it must not continuously point
 // forward guns outside their own firing window once the shot is available.
 if(ship.gunsDamaged && !ship.crippled && ship.pilot?.temperament !== 'aggressive'
    && s.targetNose.dot(s.direct) < -.65 && distance < preferred * 2)
  return out.addScaledVector(s.right, .8).normalize();
 if((s.interceptRole==='cutoff' && distance>ship.fireRange) || (s.interceptRole==='contain' && ship.holdFire))
  return out.copy(s.teamAxis);
 if(s.aimingRun&&!s.supportApproach)return out;
 if(ship.attackRole==='flank'&&distance>preferred*1.6&&s.teamRole!=='pressure'){
  // Cross off the leader's nose, then roll onto the same lead solution.
  return out.addScaledVector(s.right,Math.min(.24,(distance/preferred-1.6)*.18)).normalize();
 }
 if(s.pursuit!=='direct'){
  s.delta.copy(targetPosition).sub(s.position).addScaledVector(s.targetVelocity,s.pursuitTime).normalize();
  // Close guns still need a useful forward bearing. Coasting maneuvers use
  // their independent firing lead directly in the attitude controller.
  out.lerp(s.delta,s.pursuit==='lead'?.65:.3).normalize();
 }
 const spread=Math.max(s.supportApproach?.8:0,clamp((distance-preferred*.8)/(preferred*.5),0,1));
 if(spread>0&&s.teamRole==='flank')out.multiplyScalar(distance).addScaledVector(s.offset,spread).normalize();
 return out;
}
