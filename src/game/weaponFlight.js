import * as THREE from '../../vendor/three.module.min.js';
import {interceptTime} from './combatTactics.js';
import {FAILURE_WEAR} from './fighterWear.js';
import {hitSide, struckSystem} from './fighterImpact.js';
export const MISSILE_PADDING=.25;
const q=new THREE.Quaternion(),identity=new THREE.Quaternion(),from=new THREE.Vector3(),to=new THREE.Vector3();
const relative=new THREE.Vector3(),transverse=new THREE.Vector3();
const aftAxis=new THREE.Vector3();
function readAftAxis(rotation){
    q.fromArray(rotation);
    const norm=q.lengthSq();
    if(!(norm>0) || !Number.isFinite(norm))return false;
    aftAxis.set(0,0,1).applyQuaternion(q.normalize());
    return true;
}
const radians=Math.PI/180;
export function breakCueEnd(rack){
    if(rack?.id==='torpedo')return 1;
    const end=rack?.id==='snare' ? .625 : .5;
    return Math.min(.75,end+Math.max(0,(rack?.gunneryAccuracy??1)-1));
}
// Cockpit and pilot timing, measured on the fighter trials.
export function breakCueStart(rack){
    if(rack?.id==='torpedo')return 2;
    const start=rack?.id==='snare'?1.25:(rack?.volley??1)>1?1.5:1.75;
    return Math.max(1,start/Math.max(1,rack?.gunneryAccuracy??1));
}
// Allow time to react, then to build pitch or yaw on the stick. Torpedoes
// use their own slow turn limit. The audio path adds device latency separately.
export const BREAK_REACTION=.3;
const TURN_LEAD=.18, MAX_AUDIO_LEAD=.2;
export const breakCueTime=rack=>(breakCueEnd(rack)+breakCueStart(rack))/2+BREAK_REACTION+(rack?.trackRate?TURN_LEAD:0);
// Fighters and capital tubes keep the receiver reading with the rack itself.
export function beginRackLock(fit, target, rack, time, dt) {
    if (fit.lockTarget !== target || fit.lockRack !== rack || time - (fit.lockCheckedAt ?? time) > dt + .001) {
        fit.lock = 0;
        fit.warned = false;
    }
    fit.lockTarget = target;
    fit.lockRack = rack;
    fit.lockCheckedAt = time;
}
// A pilot that has broken off can retain its last rack reading until the next
// attack pass. Only a lock checked on the latest simulation step is live.
export function cockpitLockState(ships, time, trackingMissile, flight) {
    let state = 'off', sound = 'off';
    for (const ship of ships) {
        const fit = ship.combatFit;
        if (!ship.hostile || ship.hull <= 0 || ship.surrendered
            || fit?.lockTarget !== 'player' || fit.lockCheckedAt !== time) continue;
        const locked = fit.lock === 1;
        if (!locked && !(fit.warned && fit.lock > 0)) continue;
        if (state !== 'locked') state = locked ? 'locked' : 'acquiring';
        // The dish can hold a lock through several salvos. Sound only the
        // start of each charge, even if the previous rockets are still up.
        if (fit.lockRack === 'barge') {
            if (ship.bargeLaunch?.warbleUntil > time) sound = 'locked';
        } else if (!trackingMissile && sound !== 'locked') sound = locked ? 'locked' : 'acquiring';
    }
    if (flight) flight.lockSound = sound;
    return trackingMissile ? 'missile' : state;
}
// Select the first closing round so a later swarm lane cannot mask a more
// urgent warning. This writes the reused mixer model, including on docking.
// missileBreak is true for the one frame the nearest round reaches its cue
// time (once per salvo); missileCommitted while that round is past its cue,
// so the approach pips fall silent and the cue stands alone.
export function updateMissileWarning(flight,projectiles,store,player,latency=0){
    flight.missileThreat=0;
    flight.missileApproach=0;
    flight.trackingMissile=false;
    flight.missileBreak=false;
    flight.missileCommitted=false;
    if(!projectiles)return;
    let nearest=Infinity,urgent,flakTime=Infinity,flak;
    for(const shot of projectiles){
        if(shot.targetId!=='player' || shot.lostTrack || shot.life<=0 || (shot.kind!=='missile' && shot.kind!=='torpedo'))continue;
        // A live seeker can still be turning toward us outside the audio cue window.
        flight.trackingMissile=true;
        const i=shot.slot*3;
        const x=store.pos[i]-player.position[0],y=store.pos[i+1]-player.position[1],z=store.pos[i+2]-player.position[2];
        const vx=store.vel[i]-player.velocity[0],vy=store.vel[i+1]-player.velocity[1],vz=store.vel[i+2]-player.velocity[2];
        const time=shot.flakVolley?shot.flakVolley.interceptTime-(shot.flightTime-shot.life):-(x*vx+y*vy+z*vz)/Math.max(1,vx*vx+vy*vy+vz*vz);
        if(time<=0 || !shot.flakVolley && time>shot.life)continue;
        const range=Math.hypot(x,y,z);
        flight.missileThreat=Math.max(flight.missileThreat,1-range/700,.05);
        // Guided weapons still warn only for the nearest closing round.
        // Artillery has a separate cue tied to each volley's course update.
        if(shot.flakVolley){
            if(time>shot.flakVolley.cueAt+latency)continue;
            flight.missileCommitted=true;
            if(!shot.flakVolley.cued&&time<flakTime){flakTime=time;flak=shot;}
        }else if(time<nearest){
            nearest=time;urgent=shot;
            // Keep the full threat for the HUD and rendering. Only a guided
            // round in the last two seconds before BREAK can drive the pips.
            flight.missileApproach=!shot.breakCued && time<=breakCueTime(shot.hitWeapon)+latency+2
                ? Math.max(.05,1-range/700) : 0;
        }
    }
    if(urgent&&nearest<=breakCueTime(urgent.hitWeapon)+latency){
        flight.missileCommitted=true;
        if(urgent.breakCued)urgent=undefined;
    }else urgent=undefined;
    if(flak&&(!urgent||flakTime<nearest)){
        urgent=flak;nearest=flakTime;
        flak.flakVolley.cued=true;
    }
    if(!urgent)return;
    // A round first seen too late for a break gets no cue at all.
    flight.missileBreak=nearest>=breakCueEnd(urgent.hitWeapon);
    for(const shot of projectiles)if(shot===urgent || urgent.salvo!==undefined && shot.salvo===urgent.salvo)shot.breakCued=true;
}
// A piloted ship can pull a terminal seeker off the hull even on a crossing
// shot that never acquired a precise plume lock. Sample the turn before the
// earliest possible cue, independent of sound, frame rate or network display.
// Only a fresh, sustained pitch/yaw change counts. Rolling, easing the stick
// back to centre and holding a steady circle are not new breaks.
function pilotBreakTime(missile,rack,spin,time,dt){
    if(time<=0 || time>breakCueTime(rack)+MAX_AUDIO_LEAD){
        missile.breakHold=0;
        return 0;
    }
    const pitch=spin[0],yaw=spin[1];
    missile.breakPitch??=pitch;
    missile.breakYaw??=yaw;
    const dx=pitch-missile.breakPitch,dy=yaw-missile.breakYaw;
    const threshold=.29*(rack.gunneryAccuracy??1); // radians per second
    const turning=pitch*pitch+yaw*yaw>=threshold*threshold;
    const changed=dx*dx+dy*dy>=threshold*threshold && pitch*dx+yaw*dy>0;
    missile.breakHold=turning && changed ? (missile.breakHold??0)+dt : 0;
    return missile.breakHold;
}
// The plume starts on the hull intercept. Turning after lock swings the
// apparent spot by the change in the ship's local +Z axis in world space.
export function guideMissile(velocity,offset,missile,dt,targetVelocity,targetRotation,pilotSpin) {
    if(missile.lostTrack)return false;
    const rack=missile.hitWeapon??missile;
    const speed=velocity.length(),cruise=missile.homingSpeed??260,distance=offset.length();
    if(distance<1e-6)return true;
    to.copy(offset).divideScalar(distance);
    from.copy(speed>1e-6?velocity:to).normalize();
    if(from.angleTo(to)>(rack.seekerCone??45)*radians)return false;
    if(rack.trackRate && targetVelocity){
        relative.copy(velocity).sub(targetVelocity);
        const closing=relative.dot(to);
        if(transverse.crossVectors(to,relative).length()>distance*rack.trackRate*radians)return false;
        const time=distance*closing/Math.max(1,relative.lengthSq());
        const turn=pilotSpin && targetRotation ? pilotBreakTime(missile,rack,pilotSpin,time,dt) : 0;
        if(turn>=.15)return false; // Coast on the last heading. Hull collisions still apply.
        if(missile.plumeOffset===undefined){
            const aligned=time>0 && transverse.copy(offset).addScaledVector(relative,-time).lengthSq()<.4**2;
            missile.alignedTime=aligned?(missile.alignedTime??0)+dt:0;
            if(distance<=rack.terminalRange && missile.alignedTime>=.15){
                missile.plumeOffset=distance*rack.plumeFraction;
                if(targetRotation && readAftAxis(targetRotation)){
                    missile.lockAxis=aftAxis.clone();
                    missile.lockVelocity=targetVelocity.clone();
                }
            }
        }
        // Capitals, selected mounts and drones coast once aligned.
        if(missile.plumeOffset!==undefined && !targetRotation)return true;
        const trackingPlume=missile.lockAxis && readAftAxis(targetRotation);
        // Carry the steady motion used for the hull intercept into plume lock.
        // A bad fighter pose uses the ordinary hull lead for this step.
        const motion=trackingPlume?missile.lockVelocity:targetVelocity;
        const lead=.8*distance/Math.max(1,cruise-motion.dot(to));
        to.copy(offset).addScaledVector(motion,lead);
        if(trackingPlume)
            to.addScaledVector(aftAxis.sub(missile.lockAxis),missile.plumeOffset);
        // Briefly follow the sweeping exhaust before losing lock. The local
        // aft axis rotates toward (yaw, -pitch, 0). Keep the normal missile
        // turn limit below, and taper the offset at low speed and close range.
        if(turn>=.05 && (trackingPlume || readAftAxis(targetRotation))){
            transverse.set(pilotSpin[1],-pilotSpin[0],0).applyQuaternion(q);
            to.addScaledVector(transverse,Math.min(distance*.26,12)*Math.min(1,targetVelocity.length()/40));
        }
        to.normalize();
    }
    const angle=from.angleTo(to),step=(missile.homingTurn??1.8)*dt;
    q.setFromUnitVectors(from,to).slerp(identity,1-Math.min(1,step/Math.max(angle,1e-8)));
    from.applyQuaternion(q).normalize();
    const change=(missile.acceleration??520)*dt;
    velocity.copy(from).multiplyScalar(speed+Math.max(-change,Math.min(change,cruise-speed)));
    return true;
}
export function relativeIntercept(position,targetPosition,velocity,targetVelocity,speed,out) {
    const rx=targetPosition[0]-position.x,ry=targetPosition[1]-position.y,rz=targetPosition[2]-position.z;
    const vx=(targetVelocity?.[0]??0)-velocity[0],vy=(targetVelocity?.[1]??0)-velocity[1],vz=(targetVelocity?.[2]??0)-velocity[2];
    const time=interceptTime(rx,ry,rz,vx,vy,vz,speed);
    if(!Number.isFinite(time))return Infinity;
    out.set(rx+vx*time,ry+vy*time,rz+vz*time);return time;
}
export function wearFighterDrive(ship,damage,position,origin,extended=false) {
    if (!ship.combatFit?.stats || ship.capitalClass || ship.tutorialCompanion || ship.tutorialEnemy && !ship.campaignCombat ||
        ship.race || ship.surrendered || ship.captured || ship.role==='trader' || ship.role==='miner' || !(damage>0) || !origin || !position) return;
    const zone = struckSystem(ship, position, origin);
    if (extended && zone === 'radar')
        ship.radarWear = Math.min(1, (ship.radarWear ?? 0) + damage / ship.maxHull);
    if (zone === 'guns' && !ship.gunsDamaged) {
        ship.gunWear = (ship.gunWear ?? 0) + damage / ship.maxHull;
        if (ship.gunWear >= FAILURE_WEAR) { ship.gunsDamaged = true; return 'guns'; }
    }
    if (zone !== 'drive' || ship.crippled) return;
    if (extended) ship.driveSide = hitSide();
    ship.driveWear=(ship.driveWear??0)+damage/ship.maxHull;
    if(ship.driveWear<FAILURE_WEAR)return;
    crippleDrive(ship);
    return 'drive';
}
export function restoreFighterDrive(ship,snapshot) {
    if (Number.isFinite(snapshot?.snaredUntil)) ship.snaredUntil=snapshot.snaredUntil;
    if (Number.isFinite(snapshot?.radarWear) && snapshot.radarWear>0) ship.radarWear = snapshot.radarWear;
    if (snapshot?.driveSide===-1 || snapshot?.driveSide===1) ship.driveSide = snapshot.driveSide;
    if(Number.isFinite(snapshot?.driveWear) && snapshot.driveWear>0)ship.driveWear=snapshot.driveWear;
    if(Number.isFinite(snapshot?.gunWear) && snapshot.gunWear>0)ship.gunWear=snapshot.gunWear;
    ship.gunsDamaged=snapshot?.gunsDamaged===true;
    if(snapshot?.crippled===true)crippleDrive(ship);
}
export function crippleDrive(ship) {
    if(ship.crippled || !ship.combatFit?.stats)return;
    ship.crippled=true;
    ship.burning=false;
    const stats=ship.combatFit.stats, speed=stats.maxSpeed*.5;
    ship.combatFit.stats={...stats,maxSpeed:speed,afterburnSpeed:speed,acceleration:stats.acceleration*.45};
}
// Exact nearest point on the same oriented ellipsoid used by ship hits.
// Bisection is only needed on a blast, not in the per-frame navigation loop.
export function closestHullPoint(point,actor,extents,out) {
    q.fromArray(actor.rotation).invert();from.copy(point).sub(to.fromArray(actor.position)).applyQuaternion(q);
    const x=from.x,y=from.y,z=from.z,[a,b,c]=extents;
    if(x*x/(a*a)+y*y/(b*b)+z*z/(c*c)<=1)return out.copy(point);
    const f=t=>(a*x/(t+a*a))**2+(b*y/(t+b*b))**2+(c*z/(t+c*c))**2;
    let low=0,high=Math.max(a,b,c)*from.length();
    for(let i=0;i<28;i++){const mid=(low+high)/2;if(f(mid)>1)low=mid;else high=mid;}
    out.set(a*a*x/(high+a*a),b*b*y/(high+b*b),c*c*z/(high+c*c));
    return out.applyQuaternion(q.invert()).add(to.fromArray(actor.position));
}

const acquireCone=Math.cos(20*Math.PI/180),holdCone=Math.cos(30*Math.PI/180);
// The line-of-sight angular speed is |unit bearing × relative velocity| / range.
const lockFalloff=(value,full,zero)=>Math.min(1,Math.max(0,(zero-value)/(zero-full)));
export function torpedoMobilityFactor(launcher,shooterVelocity,targetVelocity,bearing,distance){
    if(launcher.zeroLockSpeed===undefined)return 1;
    if(!targetVelocity||!shooterVelocity)return 0;
    const speed=Math.hypot(targetVelocity[0],targetVelocity[1],targetVelocity[2]);
    const speedFactor=lockFalloff(speed,launcher.fullLockSpeed,launcher.zeroLockSpeed);
    if(!speedFactor||distance<=0)return 0;
    relative.fromArray(targetVelocity).sub(transverse.fromArray(shooterVelocity));
    const angularRate=relative.cross(bearing).length()/distance;
    return speedFactor*lockFalloff(angularRate,launcher.fullLockAngularRate,launcher.zeroLockAngularRate);
}
export function rackLockSeconds(launcher,pilot,aspect){
    const scale=pilot==='novice'?2:pilot==='veteran'?1.5:1;
    return launcher.lockTime*scale*(.75-.25*Math.max(-1,Math.min(1,aspect)));
}
export function rackLockProgress(progress,launcher,pilot,distance,alignment,aspect,dt,mobility=1){
    if(distance>launcher.lockRange || alignment<(progress===1?holdCone:acquireCone))return 0;
    const seconds=rackLockSeconds(launcher,pilot,aspect);
    if(mobility===0)return Math.max(0,progress-dt/seconds);
    const next=progress+mobility*dt/seconds;
    return next>=1-1e-12?1:next;
}
