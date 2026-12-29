import {holdVeilFire} from './locations/veil.js';
import {sightBlocked} from './locations/thunderheadWeather.js';
import {segmentShipColliderHit} from './shipCollision.js';
import {modifiedWeapon} from './equipmentCatalog.js';
import {FLEET_TURRET_CLEARANCE} from './fleetTurretClearance.js';
import {dockConceals} from './locations/drydockLayout.js';
import { combatTargetEligible, tracksActivePlayer } from './combatTargeting.js';
import { disruptionFactor } from './weaponDamage.js';
import * as THREE from '../../vendor/three.module.min.js';
import {OUTFIT_ITEMS} from './outfitting.js';
import {ordnanceEnemy} from './picketField.js';
import {TRAFFIC_HULLS} from './corvetteMounts.js';
import {TURRET_LAYOUTS} from './turretLayouts.js';
import {spendEnergy} from './combatResources.js';
import {PDC_TURRET,TRACKING_LASER,WEAPON_DAMAGE_SCALE} from './weapons.js';
import {relativeIntercept} from './weaponFlight.js';
import {TURRET_CLEARANCE} from './turretClearance.js';
import {getPdcDefenseChannel} from './pdcFireControl.js';
import {seededRandom} from './random.js';
import {npcGunneryProfile,npcAimErrorFactor,closeDefenceDirection} from './npcGunnery.js';
import {npcPlayerAttackWindow} from './combatAwareness.js';
const laser=TRACKING_LASER;
// These values apply to ship targets only. Missile interception keeps the
// standard weapon.
export const NJORD_TURRET_RANGE=400;
const veteranLaser=Object.freeze({...TRACKING_LASER,range:NJORD_TURRET_RANGE});
const veteranPdc=Object.freeze({...PDC_TURRET,range:NJORD_TURRET_RANGE,life:NJORD_TURRET_RANGE/PDC_TURRET.speed});
const njordLaser=Object.freeze({...veteranLaser,damageFlat:10*WEAPON_DAMAGE_SCALE});
const barrageLaser=Object.freeze({...njordLaser,damageFlat:2*WEAPON_DAMAGE_SCALE});
const njordPdc=Object.freeze({...veteranPdc,damageFlat:9*WEAPON_DAMAGE_SCALE});
export {PDC_TURRET} from './weapons.js';
// The Concord frigate is designed to suppress fighters. Its ship-target PDC
// fire hits much harder, but tracks evasive craft less tightly. Interception
// rounds still use the standard PDC values so torpedo shields remain useful.
export const FRIGATE_PDC_TURRET=Object.freeze({...PDC_TURRET,damageFlat:35.2*WEAPON_DAMAGE_SCALE,shieldMul:.30,aimSpread:.028,turnRate:3.8});
const identity=new THREE.Quaternion();
const DEG=Math.PI/180;
const FRIGATE_STERN_BLIND_HALF_ANGLE=55*DEG;
const FRIGATE_POLAR_BLIND_HALF_ANGLE=12*DEG;
// Missile positions use Float32 storage; tolerate its rounding at the range edge.
const rangeEpsilon=0.0001;
// The forward sector crosses the mounting plane, but never the owner's hull.
export function clearTurretArc(actor,mount,extents,point,state) {
    if(mount.visualScale && actor.capitalClass){
        const surface=state.scratch.copy(state.position).addScaledVector(state.normal,mount.visualScale*.6);
        if(state.local.copy(point).sub(surface).dot(state.normal)<0)return false;
        return segmentShipColliderHit(surface,point,actor.position,actor.rotation,actor.collisionVariant??actor.variant,2,0,undefined,actor.rotorAngle)===undefined;
    }
    const local=state.local.copy(point).sub(state.scratch.fromArray(actor.position)).applyQuaternion(state.inverse);
    if(actor.capitalClass==='frigate'&&mount.label==='MAIN BATTERY') {
        const distance=local.length();
        // The four side-mounted main batteries cover both flanks and forward
        // approaches, but cannot bear directly aft or straight above/below.
        if(local.z>distance*Math.cos(FRIGATE_STERN_BLIND_HALF_ANGLE)
            || Math.abs(local.y)>distance*Math.cos(FRIGATE_POLAR_BLIND_HALF_ANGLE)) return false;
    }
    const forward=mount.forwardCone && -local.z>local.length()*Math.cos(mount.forwardCone*Math.PI/180);
    if((mount.normal ? local.x*mount.normal[0]+local.y*mount.normal[1]+local.z*mount.normal[2] : local.getComponent(mount.axis??1)*mount.side) < -1e-6 && !forward)return false;
    if(state.clearance){
        const ray=state.scratch.set(local.x-mount.position[0]*extents[0],local.y-mount.position[1]*extents[1],local.z-mount.position[2]*extents[2]);
        const az=Math.atan2(ray.x,-ray.z)*180/Math.PI,el=Math.atan2(ray.y,Math.hypot(ray.x,ray.z))*180/Math.PI;
        const x=Math.min(71.999999,Math.max(0,(az+180)/5)),y=Math.min(35.999999,Math.max(0,(el+90)/5));
        const ix=Math.floor(x),iy=Math.floor(y),grid=state.clearance;
        const nearest=Math.min(grid[iy*73+ix],grid[iy*73+ix+1],grid[(iy+1)*73+ix],grid[(iy+1)*73+ix+1]);
        return ray.length()<nearest*extents[2]-.01;
    }
    let near=0,far=1;
    for(let axis=0;axis<3;axis++){
        const start=mount.position[axis]*extents[axis],delta=local.getComponent(axis)-start,h=extents[axis];
        if(Math.abs(delta)<1e-9){if(Math.abs(start)>h)return true;continue;}
        let a=(-h-start)/delta,b=(h-start)/delta;if(a>b){const temp=a;a=b;b=temp;}
        near=Math.max(near,a);far=Math.min(far,b);if(near>far)return true;
    }
    return false;
}
export function shipBlocksRay(session,actor,ownerId,target,point,state) {
    const direction=state.scratch.copy(point).sub(state.position);
    const distance=direction.length();
    direction.divideScalar(distance||1);
    // Include the player when an NPC fires past them at another ship/missile.
    const player=session.save.player;
    const includePlayer=actor!==player && ownerId!=='player' && target!==player;
    for(let i=includePlayer?-1:0;i<session.ships.length;i++){
        const other=i<0?player:session.ships[i];
        if(i>=0&&(other===actor||other.id===ownerId||other===target||!(other.hull>0)))continue;
        const delta=state.local.fromArray(other.position).sub(state.position),along=delta.dot(direction);
        if(!(along>0 && along<distance))continue;
        const extents=i>=0&&session.npcHullExtents(other);
        const radius=i<0?session.playerCollisionRadius():Math.max(extents[0],extents[1],extents[2]);
        if(delta.addScaledVector(direction,-along).length()<radius)return true;
    }
    return false;
}
function selectedHostile(session,actor,ownerId,player) {
    if(actor.fieldTactic?.kind==='ambush' || actor.patrolMemoryActive || actor.recoveryTargetHidden || actor.terrainManeuver?.active&&actor.terrainManeuver.targetHidden || (actor.fleeing&&!actor.cargoHolds) || actor.holdFire || actor.pursuitHoldFire || actor.combatPlan?.recovery?.active || (player && actor.mode!=='combat'))return;
    const selected=player ? session.getTargetRef() : undefined;
    const targetId=player ? (selected?.kind==='ship' ? selected.id : undefined) : actor.targetId;
    if(!targetId)return;
    if (!player && targetId === 'player') {
        if (dockConceals(session,session.save.player.position,actor.position) || actor.capitalShieldCapacity && !tracksActivePlayer(session, actor)) return;
        return actor.hostile && session.save.player.hull > 0 ? session.save.player : undefined;
    }
    for(let i=0;i<session.ships.length;i++){
        const ship=session.ships[i];
        if(ship.id!==targetId || !combatTargetEligible(ship) || dockConceals(session,ship.position,actor.position))continue;
        if(player)return ship.hostile ? ship : undefined;
        const probe=actor.turretTargetProbe??={ownerId};
        probe.faction=actor.faction;probe.targetId=targetId;
        if(session.projectileCanHitShip(probe,ship))return ship;
    }
}
export function updateAutomaticTurrets(session,actor,ownerId,dt,pilotControl) {
    const player=ownerId==='player'||Boolean(pilotControl),fit=player?actor.outfitting?.loadouts?.[actor.shipId]:actor.combatFit;
    const hullId=player?actor.shipId:fit?.hullId,layouts=TURRET_LAYOUTS[hullId]??[],items=fit?.turrets??[];
    if(!items.some(Boolean))return;
    const stats=player?session.playerStats():fit.stats;
    const frigate=hullId==='concord-frigate';
    const veteranTurrets=TRAFFIC_HULLS[actor.variant]?.veteranTurrets;
    const shipLaser=actor.variant==='barge'?barrageLaser:actor.variant==='ironjaw'?njordLaser:veteranLaser;
    const shipPdc=actor.variant==='ironjaw'?njordPdc:veteranPdc;
    const extents=session.turretHullExtents(actor,ownerId),now=session.save.world.time;
    const assignments=session.pdcAssignments,defense=getPdcDefenseChannel(session,ownerId);
    if(actor.turretRuntime?.[0] && !(actor.turretRuntime[0].position instanceof THREE.Vector3))actor.turretRuntime=[];
    actor.turretRuntime??=[];
    let hostile, checkedHostile=false, firstOrdnance=0;
    for(let index=0;index<layouts.length;index++) {
        const mount=layouts[index];
        const item=OUTFIT_ITEMS[items[index]];if(!item || actor.capitalMountHull?.[index]<=0)continue;
        const pdc=item.turretKind==='pdc';
        const interceptWeapon=pdc?modifiedWeapon(PDC_TURRET,item):undefined;
        const pdcWeapon=pdc&&veteranTurrets?shipPdc:pdc&&frigate?modifiedWeapon(FRIGATE_PDC_TURRET,item):interceptWeapon;
        const laser=pdc?undefined:veteranTurrets?shipLaser:modifiedWeapon(TRACKING_LASER,item);
        const state=actor.turretRuntime[index]??= {position:new THREE.Vector3(),normal:new THREE.Vector3(),direction:new THREE.Vector3(),goal:new THREE.Vector3(),scratch:new THREE.Vector3(),desired:new THREE.Vector3(),q:new THREE.Quaternion(),turn:new THREE.Quaternion(),inverse:new THREE.Quaternion(),local:new THREE.Vector3(),fireAt:actor.turretClocks?.[index]?.fireAt??0};
        if(state.itemId!==item.id){
            const saved=actor.turretClocks?.[index];
            state.itemId=item.id;state.burstRemaining=saved?.burstRemaining??0;state.interceptAt=saved?.interceptAt??0;
            if(saved)actor.turretClocks[index]=null;
        }
        state.clearance=(FLEET_TURRET_CLEARANCE[hullId]??TURRET_CLEARANCE[hullId])?.[index];
        state.muzzle??=new THREE.Vector3();state.lead??=new THREE.Vector3();
        state.targetPosition??=[0,0,0];state.targetVelocity??=[0,0,0];
        state.phase??=Array.from(ownerId).reduce((hash,c)=>(hash*31+c.charCodeAt(0))>>>0, index+1)%628/100;
        state.q.fromArray(actor.rotation);state.inverse.copy(state.q).invert();
        const modelScale=mount.visualScale??extents[2]/mount.hullHalfLength;
        state.position.fromArray(mount.position);
        if(!(actor.capitalClass && mount.visualScale))state.position.multiply(state.scratch.fromArray(extents));
        state.position.applyQuaternion(state.q).add(state.scratch.fromArray(actor.position));
        if(mount.normal)state.normal.fromArray(mount.normal).applyQuaternion(state.q);else state.normal.set(0,0,0).setComponent(mount.axis??1,mount.side).applyQuaternion(state.q);
        if(mount.visualScale && actor.capitalClass)state.position.addScaledVector(state.normal,.59*modelScale-.045);
        if(state.direction.lengthSq()<0.1) {
            if(mount.restDirection)state.direction.fromArray(mount.restDirection).applyQuaternion(state.q);
            else state.direction.copy(state.normal);
        }
        const disabled=actor.turretsHeld || actor.dockedAt || actor.surrendered || actor.poweredDown || actor.captured || (player && session.autopilot);
        state.status=disabled?'TURRETS HOLD FIRE':'TURRETS READY';
        let target,point,intercept=false,tracking=false;
        if(!disabled && pdc && now>=defense.readyAt) {
            let nearest=interceptWeapon.range;
            // Sibling mounts share the same projectiles in this fixed tick.
            // Skip the leading gunfire again only if a beam changed the fight.
            for(let j=firstOrdnance;j<session.projectiles.length;j++) {
                const p=session.projectiles[j];
                if(p.kind!=='missile'&&p.kind!=='torpedo'){
                    if(firstOrdnance===j)firstOrdnance++;
                    continue;
                }
                if(p.life<=0||p.ownerId===ownerId||(actor.variant==='picket'?!ordnanceEnemy(session,actor,p):p.targetId!==ownerId)||(assignments?assignments.get(p.id)?.until:p.pdcAssignedUntil)>now)continue;
                const pos=session.projStore.getPos(p.slot,state.goal),distance=pos.distanceTo(state.position);
                if(distance<=nearest+rangeEpsilon && clearTurretArc(actor,mount,extents,pos,state) && !session.lineBlocked(state.position,pos,ownerId) && !shipBlocksRay(session,actor,ownerId,p,pos,state)){
                    nearest=distance;target=p;
                }
            }
            if(target){point=session.projStore.getPos(target.slot,state.goal);intercept=true;}
        }
        // Reconsider missiles on every simulation step, including burst pauses.
        if(!disabled && !target){
            // The chosen ship belongs to the pilot. Each barrel still checks
            // its own lead, range, occlusion, arc and fire-control state.
            if(!checkedHostile){
                hostile=pilotControl ? pilotControl.target : selectedHostile(session,actor,ownerId,player);
                checkedHostile=true;
            }
            target=hostile;
            if(target)point=state.goal.fromArray(target.position);
        }
        if(disabled || !target || intercept)state.burstRemaining=0;
        if(!target || disabled)state.targetId=null;
        if(point) {
            const distance=point.distanceTo(state.position);
            const closeDefense=veteranTurrets&&!intercept&&distance<400;
            const interval=actor.variant==='ironjaw'&&actor.hull<=actor.maxHull/2?.8:1;
            // Acquisition runs even outside gun range. Lead, spread and
            // bearing only affect a barrel that can reach the target.
            const pilot=!player&&!intercept?npcGunneryProfile(actor,closeDefense):undefined;
            if(!intercept){
                const key=target.id??'player';
                if(state.targetId!==key){state.targetId=key;state.acquireAt=now+(pilot?.turretAcquire??.3);}
            }
            if(distance<=(pdc?pdcWeapon.range:laser.range)+rangeEpsilon){
                let flightTime=0;
                if(pdc){
                    const targetVelocity=intercept?session.projStore.getVel(target.slot,state.lead).toArray(state.targetVelocity):target.velocity??[0,0,0];
                    flightTime=relativeIntercept(state.position,point.toArray(state.targetPosition),actor.velocity??[0,0,0],targetVelocity,PDC_TURRET.speed,state.lead);
                    if(Number.isFinite(flightTime))point.copy(state.position).add(state.lead);
                }
                if(!intercept){
                    // A pilot hovering over the deck is easy to track. Moving
                    // at 20 or faster restores the usual veteran tracking error.
                    const speed=closeDefense&&target.velocity?Math.hypot(target.velocity[0],target.velocity[1],target.velocity[2]):Infinity;
                    const steady=Math.min(1,.5+speed/40);
                    const spread=steady*(pdc ? (pdcWeapon.aimSpread??.020) : .018)*distance*(pilot?.turretError??1)*(pilot ? npcAimErrorFactor(actor) : 1)/((pdc?pdcWeapon:laser).gunneryAccuracy??1);
                    const phase=now*2.1+state.phase;
                    point.x+=Math.sin(phase)*spread;
                    point.y+=Math.sin(phase*1.37+1.2)*spread;
                    point.z+=Math.cos(phase*.83)*spread*.5;
                }
                let rearAllowed=true;
                if(!intercept&&mount.rearBias){
                    const localTarget=state.local.copy(point).sub(state.scratch.fromArray(actor.position)).applyQuaternion(state.inverse);
                    rearAllowed=localTarget.z>=-localTarget.length()*.2;
                }
                const inArc=rearAllowed&&(!pdc||flightTime<=pdcWeapon.life)&&clearTurretArc(actor,mount,extents,point,state);
                if(inArc) {
                    const desired=state.desired.copy(point).sub(state.position).normalize();
                    tracking=true;
                    const angle=state.direction.angleTo(desired),step=(pdc?(pdcWeapon.turnRate??4.5):1.2)*dt*(pilot?.turretTurn??1);
                    state.turn.setFromUnitVectors(state.direction,desired);
                    state.turn.slerp(identity,1-Math.min(1,step/Math.max(angle,0.0001)));
                    state.direction.applyQuaternion(state.turn).normalize();
                    const disruption=disruptionFactor(actor,now);
                    const cost=(intercept?interceptWeapon.interceptEnergy:pdc?pdcWeapon.energyCost:laser.energyCost)*disruption;
                    // Ship bursts also leave the energy for one missile intercept.
                    const reserve=Math.max(12,stats.energyCapacity*0.25)+(pdc&&!intercept?interceptWeapon.interceptEnergy:0);
                    if(actor.energy<reserve+cost)state.status='TURRETS WAITING FOR ENERGY';
                    else if((intercept||now>=state.acquireAt) && state.direction.dot(desired)>Math.cos(0.001) && now>=(intercept?state.interceptAt:state.fireAt) && (intercept||player||target!==session.save.player||npcPlayerAttackWindow(session,actor,'player')) && !sightBlocked(session,state.position,point,ownerId) && !shipBlocksRay(session,actor,ownerId,target,point,state) && (pdc||player||!holdVeilFire(session,actor,laser.kind)) && spendEnergy(actor,cost)) {
                        const color=player?0xdce9ff:0xff8a5b;
                        state.muzzle.copy(state.position).addScaledVector(state.direction,(pdc ? .94 : .82)*(mount.size==='M'?1.3:1)*modelScale);
                        let shot=state.direction;
                        if(closeDefense&&pilot){
                            // Do not advance the broadside or launcher random stream.
                            state.aimRng??=seededRandom(`${session.save.world.seed}:${ownerId}:turret:${index}`);
                            const radius=!pdc?0:target===session.save.player?session.playerCollisionRadius():Math.max(...session.npcHullExtents(target));
                            shot=closeDefenceDirection(state,pilot,now,distance,radius,!pdc,npcAimErrorFactor(actor));
                        }
                        if(intercept) {
                            state.interceptAt=now+PDC_TURRET.interceptInterval*disruption;
                            defense.readyAt=state.interceptAt;
                            const round=session.spawnGunProjectile(ownerId,interceptWeapon,state.muzzle,state.direction,actor.velocity??[0,0,0],undefined,`${ownerId}-turret-${index}`);
                            if(round){
                                round.targetMissile=target;
                                if(assignments)assignments.set(target.id,{defenderId:`${ownerId}-turret-${index}`,until:now+flightTime+.12,round});
                                else target.pdcAssignedUntil=now+flightTime+.12;
                            }
                        } else if(pdc) {
                            if(!state.burstRemaining)state.burstRemaining=PDC_TURRET.burstSize;
                            state.burstRemaining--;
                            state.fireAt=now+(state.burstRemaining?pdcWeapon.shotInterval:pdcWeapon.burstPause)*disruption*interval*(closeDefense?.5:1);
                            session.spawnGunProjectile(ownerId,pdcWeapon,state.muzzle,shot,actor.velocity??[0,0,0],target.id??'player',`${ownerId}-turret-${index}`);
                        } else {
                            state.fireAt=now+laser.cooldown*disruption*interval;
                            session.fireBeam(ownerId,laser,state.muzzle,shot,`${ownerId}-turret-${index}`);
                            // Beams resolve damage synchronously, including
                            // ejection or destruction before the next mount.
                            checkedHostile=false;
                            firstOrdnance=0;
                        }
                        session.renderer.spawnMuzzleFlash?.(state.muzzle.x,state.muzzle.y,state.muzzle.z,pdc?(pdcWeapon.tint??color):(laser.tint??0x7cffff));
                        if(now>=(state.soundAt??0)){
                            const offset=state.scratch.fromArray(actor.position).sub(state.local.fromArray(session.save.player.position));
                            const distance=offset.length();offset.applyQuaternion(state.turn.fromArray(session.save.player.rotation).invert());
                            const sound = pdc ? 'pdc' : 'beam';
                            if (player) session.audio?.playCockpit?.(sound, pdc ? .9 : .8);
                            else session.audio?.playAtDirection?.(sound, .4, distance, offset.x, offset.z);
                            state.soundAt=now+(pdc ? .07 : .2);
                        }
                    }
                }
            }
        }
        // When banking carries a held barrel into the deck, retract its aim
        // outward. The base remains attached to the hull throughout the turn.
        state.goal.copy(state.position).addScaledVector(state.direction,1.1*(mount.size==='M'?1.3:1)*modelScale);
        if(actor.variant==='picket' && (!point || disabled))state.direction.fromArray(mount.restDirection).applyQuaternion(state.q);
        // The short stow ray starts above the pivot. Applying its deck
        // test to a valid, shallow tracking ray resets the barrel every tick.
        else if(!(veteranTurrets&&tracking)&&!clearTurretArc(actor,mount,extents,state.goal,state))state.direction.copy(state.normal);
        session.renderer.showTurret?.((state.meshId??=ownerId+'-'+index),state.position,state.direction,mount.size,pdc?'pdc':'laser',state.q,mount.side,mount.pedestal,modelScale,mount.axis??1,actor,index);
    }
}
