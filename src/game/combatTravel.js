import * as THREE from '../../vendor/three.module.min.js';
import { LOCATIONS } from './data.js';
import { SENSOR_TRACK_THRESHOLD } from './sensors.js';
import { t } from './i18n.js';
export const COMBAT_DRIVE_RECOVERY = 30;
export const PIRATE_ARRIVAL_MIN = 1500;
export const PLAYER_RADAR_RANGE = 2000;
export const HOSTILE_ENTRY = 1700;

// Preserve the authored bearing, including a valid off-axis formation slot.
// Keep the full search inside radar even when the ordinary visibility search
// would shorten a ray to get around terrain.
export function hostileEntry(session, position, options = {}) {
    const eye = new THREE.Vector3(...session.save.player.position);
    const point = new THREE.Vector3(...position).sub(eye);
    const range = point.length();
    if (!range) point.set(0,0,-1).applyQuaternion(new THREE.Quaternion(...session.save.player.rotation));
    if (range < PIRATE_ARRIVAL_MIN || range > PLAYER_RADAR_RANGE) point.setLength(HOSTILE_ENTRY);
    point.add(eye);
    return session.visibleSpawnPosition(point, {...options, hostile:true});
}

// A jump briefing bridges the gap between touchdown and local sensors.
// A tail chase at the outer edge of radar can take over 12 seconds to
// reach the sensor horizon. A real sighting ends the briefing immediately.
export function briefHunter(ship, now) {
    ship.search = undefined;
    ship.searchHold = ship.playerTrackOccluded = false;
    ship.arrivalTrack = true;
    if (!ship.capitalClass) ship.entryIntelUntil = now + 18;
}

// The drive and the cockpit use the same flight clock, including after reload.
// The separate encounter cooldown only suppresses rolls after the fight.
export function recoverDrive(session) {
    if (session.arena || session.activeRace || session.save.player.dockedAt) return;
    const {world} = session.save;
    world.combatDriveReadyAt = Math.max(world.combatDriveReadyAt ?? 0, world.time + COMBAT_DRIVE_RECOVERY);
}
export function driveRecoveryRemaining(session) {
    const {world} = session.save;
    return session.arena ? 0 : Math.max(0, (world.combatDriveReadyAt ?? 0) - world.time);
}
// Capture only pursuers that can observe this departure, never every hostile in the sector.
export function prepareLocalPursuit(session) {
    if(session.localPursuitPrepared || session.arena)return;
    session.localPursuitPrepared=true;
    const p=new THREE.Vector3(...session.save.player.position);
    let count=0;
    for(const ship of session.ships) {
        if(ship.hull<=0||!ship.hostile||ship.encounterId||ship.storyRole||ship.capitalClass||ship.surrendered||ship.poweredDown||ship.fleeing||ship.combatPlan?.recovery?.active||ship.jumpPursuit)continue;
        if(ship.targetId!=='player'||(ship.playerAwareness??0)<.52)continue;
        const at=new THREE.Vector3(...ship.position);
        if(at.distanceTo(p)>1200||session.lineBlocked(at,p,ship.id))continue;
        ship.jumpPursuit={arrivalAt:null};
        session.renderer?.spawnHyperdriveStreak?.(ship.position,ship.velocity,0xf0b66b, ship.id);
        count++;
    }
    if(count)session.setMonitorStatus(t('PURSUIT · HOSTILES FOLLOWING'),4000);
}
export function updateLocalPursuit(session) {
    const time=session.save.world.time;
    let index=0;
    for(const ship of session.ships) {
        const jump=ship.jumpPursuit;if(!jump||ship.hull<=0)continue;
        if(session.autopilot)continue;
        if(jump.arrivalAt===null) {
            const player=session.save.player.position,nav=LOCATIONS[session.save.player.navTargetId];
            const outward=new THREE.Vector3(...player).sub(new THREE.Vector3(...nav.position)).normalize();
            if(outward.lengthSq()<.01)outward.set(0,0,1);
            const side=new THREE.Vector3(outward.z,0,-outward.x).normalize();
            const at=new THREE.Vector3(...player).addScaledVector(outward,HOSTILE_ENTRY+index*50).addScaledVector(side,(index%2?1:-1)*100);
            const obstacles=session.activeFieldObstacles?.(nav.id)??[];
            const clearance=session.npcHullExtents?Math.max(...session.npcHullExtents(ship))+8:24;
            let clear=true;
            if(obstacles.length){
                clear=false;
                for(let attempt=0;attempt<16;attempt++){
                    if(session.entryPositionClear(at,obstacles,clearance)){clear=true;break;}
                    at.addScaledVector(outward,100);
                }
            }
            if(!clear){delete ship.jumpPursuit;continue;}
            // Arrival is fixed now: moving behind cover does not drag pursuers to the player.
            jump.position=at.toArray();jump.arrivalAt=time+3.5+index*.75;
            if (!index) recoverDrive(session);
            index++;
        }
        if(time<jump.arrivalAt)continue;
        // Recheck the pilot at touchdown. Keep the reserved entry bearing.
        const arrival = hostileEntry(session,jump.position,{required:true});
        if (!arrival) { jump.arrivalAt=time+.5; continue; }
        jump.position=arrival.toArray();
        for(let i=0;i<3;i++){ship.position[i]=jump.position[i];ship.velocity[i]=0;if(ship.prevPosition)ship.prevPosition[i]=ship.position[i];}
        const target=[...session.save.player.position];
        briefHunter(ship,time);
        session.targetCycle=undefined;
        ship.playerSensorAwareness=Math.max(ship.playerSensorAwareness??0,SENSOR_TRACK_THRESHOLD);
        ship.lastResolvedPlayer=target;ship.playerIntelPosition=target;ship.destination=target;
        if(ship.task?.kind==='hunt')ship.task.anchor=target;
        ship.attackPhase='approach';ship.targetId='player';ship.playerAwareness=1;
        ship.arrivalSignatureUntil=time+12;ship.pursuitLeaseUntil=time+45;
        const heading=new THREE.Vector3(...target).sub(arrival).addScaledVector(new THREE.Vector3(...session.save.player.velocity),2).normalize();
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,-1),heading).toArray(ship.rotation);
        heading.multiplyScalar(ship.afterburnSpeed??ship.speed??0).toArray(ship.velocity);
        if(ship.prevRotation)for(let i=0;i<4;i++)ship.prevRotation[i]=ship.rotation[i];
        ship.jumpArrivalAt=time;
        delete ship.jumpPursuit;
        session.setMonitorStatus(t('PURSUERS ARRIVING'),2600);
    }
    if(!session.autopilot)session.localPursuitPrepared=false;
}
