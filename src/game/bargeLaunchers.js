// Red Njord Barrage launcher racks. Missile artillery (owner, 0.8.2su): while
// its fire-control dish stands, a full salvo follows every eight seconds in
// range and nothing breaks the lock, however close or fast the pilot passes.
// Destroying the dish leaves blind racks on a twelve-second cycle: speed then
// only slows the lock (full rate up to 50, four times slower from 100) and
// line-of-sight rate breaks it, so a hard pass across the bearing is the
// defence, and closer in the same speed crosses faster. Each salvo is announced three
// seconds ahead (CHARGING on the target monitor, LOCK lamp, rack flashes);
// nothing fires inside BARGE.minRange. Every launch needs a lock (owner): a
// close, fast pass across its bearing is safe.
// Allocation-free per step: one scratch record per barge.
import * as THREE from 'three';
import {fieldRackProgress} from './picketField.js';
import {beginRackLock,relativeIntercept} from './weaponFlight.js';
import {capitalHull} from './capitalHulls.js';
import {tracksActivePlayer} from './combatTargeting.js';
import {t} from './i18n.js';

export const BARGE=Object.freeze({
    // Salvo clock from launch: eight seconds with fire control, twelve blind.
    every:8, blindEvery:12, warning:3, ripple:.15,
    // User (0.8.2qb): it locks and fires from 100 on, not 250.
    lockTime:4, lockRange:1200, minRange:100,
    abortReload:5,
    // Lock rate against target speed: full up to 50, a quarter from 100 on.
    lockFullSpeed:50, lockSlowSpeed:100, lockSlowFactor:4,
    // Tracker limit (line-of-sight rate): full rate up to 3°/s, lost at 6°/s.
    fullTrack:3*Math.PI/180, lostTrack:6*Math.PI/180,
    // After a full salvo the barge relocates at full speed for this long.
    relocate:6,
});
// Pirate fire control: one re-lead at correctAt of the flight, turning at
// most correctTurn, then straight again; the BREAK cue follows that update.
export const FLAK=Object.freeze({id:'flak',speed:90,damage:90,radius:70,minimum:20,burstInterval:.2,
    // A passing rocket can clear the pilot fuse and still be heard inside 30.
    proximity:45,pilotProximity:20,spread:6*Math.PI/180,jitter:.4,correctAt:.4,correctTurn:10*Math.PI/180,lockRange:BARGE.lockRange,lockTime:BARGE.lockTime});
const BLIND=Object.freeze({...FLAK,lockRange:BARGE.lockRange/2,lockTime:BARGE.lockTime*2});

const ZERO=[0,0,0];
function stateFor(ship){
    return ship.bargeLaunch??={phase:'ready',readyAt:0,fireAt:0,salvoUntil:0,flashAt:0,queue:[],cursor:0,
        position:new THREE.Vector3(),target:new THREE.Vector3(),bearing:new THREE.Vector3(),q:new THREE.Quaternion(),
        muzzle:new THREE.Vector3(),shot:new THREE.Vector3(),up:new THREE.Vector3(),right:new THREE.Vector3(),scratch:new THREE.Vector3(),
        racks:[]};
}
// Save the launch clock and the unfired racks, never the aiming scratch.
export function checkpointBarrage(ship){
    const {phase,readyAt,fireAt,salvoUntil,flashAt,launchedAt,retryAt,queue,cursor,nextAt,volley}=ship.bargeLaunch;
    return {phase,readyAt,fireAt,salvoUntil,flashAt,launchedAt,retryAt,nextAt,volley,
        remaining:queue.slice(cursor).map(m=>m.index)};
}
export function restoreBarrage(ship,record){
    // Older checkpoints carry the retired snap-volley clock.
    const {remaining,snapAt,...clocks}=record;
    const state=stateFor(ship);
    Object.assign(state,clocks);
    const mounts=capitalHull(ship).mounts;
    for(const i of remaining)if(mounts[i]?.kind==='rack')state.queue.push(mounts[i]);
}
// Rockets outlive their launcher. Store world-space channels independently
// of the encounter, including contacts waiting for their slot in the ripple.
export function checkpointFlak(session){
    const {world,player}=session.save,store=session.projStore;
    delete world.flak;
    if(player.dockedAt)return;
    const rounds=[];
    for(const round of session.projectiles??[]){
        if(round.launcherId!=='flak'||round.life<=0)continue;
        const {slot,hitWeapon,...shot}=round;
        const i=slot*3;
        rounds.push({shot,position:Array.from(store.pos.subarray(i,i+3)),velocity:Array.from(store.vel.subarray(i,i+3))});
    }
    const bursts=session.pendingFlakBursts?.map(({shot:{slot,hitWeapon,...shot},position,at})=>({shot,position,at}));
    if(rounds.length||bursts?.length)world.flak={system:player.systemId,counter:session.projectileCounter,rounds,bursts};
}
export function restoreFlak(session){
    const {world,player}=session.save,store=session.projStore;
    const saved=world.flak;
    if(!saved||player.dockedAt||saved.system!==player.systemId||!Array.isArray(saved.rounds))return;
    delete world.flak;
    // JSON splits shared objects. Rejoin each salvo to its own cue and
    // spacing clock, including racks still queued on a restored launcher.
    const volleys=new Map();
    for(const ship of session.ships){
        const volley=ship.bargeLaunch?.volley;
        if(volley)volleys.set(volley.id,volley);
    }
    session.projectileCounter=Math.max(session.projectileCounter,saved.counter??0);
    for(const {shot,position,velocity} of saved.rounds){
        const slot=store.alloc();
        store.setPos(slot,...position);store.setVel(slot,...velocity);store.snapshot(slot);
        if(!volleys.has(shot.salvo))volleys.set(shot.salvo,shot.flakVolley);
        session.projectiles.push({...shot,slot,hitWeapon:FLAK,flakVolley:volleys.get(shot.salvo)});
    }
    for(const burst of saved.bursts??[]){
        burst.shot.hitWeapon=FLAK;
        (session.pendingFlakBursts??=[]).push(burst);
    }
}
function intactRacks(ship,out){
    out.length=0;
    for(const m of capitalHull(ship).mounts)if(m.kind==='rack'&&ship.capitalMountHull[m.index]>0)out.push(m);
    return out;
}
export function bargeLauncher(ship){
    for(const m of capitalHull(ship).mounts)if(m.kind==='dish'&&ship.capitalMountHull[m.index]>0)return FLAK;
    return BLIND;
}
// Top centre of a rack's tube deck in world space.
function rackTop(ship,mount,s,out){
    const side=mount.normal[0];
    return out.set(mount.position[0]-side*mount.hitHalfExtents[0],mount.position[1]+mount.hitHalfExtents[1],mount.position[2])
        .applyQuaternion(s.q).add(s.position);
}
// Fraction of the full lock rate against a target at this speed and
// line-of-sight rate (radians per second). Zero only when the tracker loses it.
export function bargeLockRate(speed,angularRate){
    if(angularRate>=BARGE.lostTrack)return 0;
    const track=Math.min(1,(BARGE.lostTrack-angularRate)/(BARGE.lostTrack-BARGE.fullTrack));
    const over=Math.min(1,Math.max(0,(speed-BARGE.lockFullSpeed)/(BARGE.lockSlowSpeed-BARGE.lockFullSpeed)));
    return track/(1+(BARGE.lockSlowFactor-1)*over);
}
// Each tube uses the pilot's current course once, at ignition. A target
// outrunning the solution leaves a timed burst on the last reachable bearing.
function fireNext(session,ship,s,victim){
    while(s.cursor<s.queue.length){
        const rack=s.queue[s.cursor++];
        if(ship.capitalMountHull[rack.index]<=0)continue;
        rackTop(ship,rack,s,s.muzzle);
        let time=relativeIntercept(s.muzzle,victim.position,ZERO,victim.velocity,FLAK.speed,s.shot);
        if(!Number.isFinite(time)){
            s.shot.copy(s.target).sub(s.muzzle);time=s.shot.length()/FLAK.speed;
        }
        s.shot.normalize();
        s.up.set(0,Math.abs(s.shot.y)<.9?1:0,Math.abs(s.shot.y)<.9?0:1);
        s.right.crossVectors(s.shot,s.up).normalize();s.up.crossVectors(s.right,s.shot);
        const angle=Math.random()*2*Math.PI,radius=Math.sqrt(Math.random())*Math.tan(FLAK.spread);
        s.shot.addScaledVector(s.right,radius*Math.cos(angle)).addScaledVector(s.up,radius*Math.sin(angle)).normalize().multiplyScalar(FLAK.speed);
        const fuseJitter=(2*Math.random()-1)*FLAK.jitter;
        const slot=session.projStore.alloc(),life=Math.max(.01,time+fuseJitter);
        session.projStore.setPosV(slot,s.muzzle);session.projStore.snapshot?.(slot);session.projStore.setVelV(slot,s.shot);
        const salvo=s.volley;
        salvo.interceptTime??=time;
        // Remaining time at which BREAK sounds: just after the mid-course re-lead.
        salvo.cueAt??=time*(1-FLAK.correctAt)-.2;
        ship.openedFire=true;
        session.projectiles.push({id:`p-${++session.projectileCounter}`,kind:'missile',launcherId:'flak',ownerId:ship.id,slot,
            salvo:salvo.id,flakVolley:salvo,life,damage:FLAK.damage,hitWeapon:FLAK,faction:ship.faction,targetId:ship.targetId,
            arenaSide:ship.arenaRunEnemy,threatensPilot:ship.hostile||ship.targetId==='player',flightTime:life,fuseJitter,correctAt:time*FLAK.correctAt,wobblePhase:angle,
            wobbleX:s.right.x,wobbleY:s.right.y,wobbleZ:s.right.z});
        session.renderer?.spawnMuzzleFlash?.(s.muzzle.x,s.muzzle.y,s.muzzle.z,0xff8532);
        session.playWorldSound?.('flak-launch',1,s.muzzle.x,s.muzzle.y,s.muzzle.z);
        s.nextAt+=BARGE.ripple;
        break;
    }
}
function launch(session,ship,s,count,victim,now){
    s.queue.length=0;
    for(let i=0;i<count;i++)s.queue.push(s.racks[i]);
    s.cursor=0;s.nextAt=now;s.volley={id:session.projectileCounter+1,targetId:ship.targetId,cued:false};
    fireNext(session,ship,s,victim);
}
function resetLock(ship,s,reload,now){
    ship.combatFit.lock=0;ship.combatFit.warned=false;
    if(s.phase==='warning'){s.phase='ready';s.launchedAt=undefined;s.retryAt=s.readyAt=now+reload;}
}
// Called from the corvette weapon step with the resolved target point.
export function updateBargeLaunchers(session,ship,dt,targetPosition){
    const s=stateFor(ship),fit=ship.combatFit,now=session.save.world.time;
    const racks=intactRacks(ship,s.racks);
    ship.capitalDisarmed=racks.length===0;
    ship.capitalAttack=s.phase==='warning'?'CHARGING':now<s.salvoUntil?'SALVO':'RECOVERING';
    ship.capitalAttackRemaining=s.phase==='warning'?Math.max(0,s.fireAt-now):0;
    const targetId=ship.targetId;
    const victim=targetId==='player'?session.save.player:session.ships.find(actor=>actor.id===targetId);
    if(!racks.length||!targetPosition||!targetId||!victim||ship.holdFire||ship.pursuitHoldFire||ship.fleeing||ship.patrolMemoryActive
        ||ship.surrendered||ship.poweredDown||ship.captured||targetId==='player'&&!tracksActivePlayer(session,ship)){
        s.queue.length=0;resetLock(ship,s,BARGE.abortReload,now);return;
    }
    s.position.fromArray(ship.position);s.q.fromArray(ship.rotation);s.target.copy(targetPosition);
    s.bearing.copy(s.target).sub(s.position);
    const distance=s.bearing.length();if(distance<1e-6)return;s.bearing.multiplyScalar(1/distance);

    const launcher=bargeLauncher(ship);
    const blocked=session.lineBlocked(s.position,s.target,ship.id);
    if(distance<BARGE.minRange||distance>launcher.lockRange||blocked){s.queue.length=0;resetLock(ship,s,BARGE.abortReload,now);return;}
    if(s.cursor<s.queue.length){
        // Fire control keeps tracking through the ripple.
        if(launcher===FLAK&&fit.lockTarget===targetId)fit.lockCheckedAt=now;
        if(s.volley.targetId!==targetId)s.queue.length=0;
        else if(now+1e-8>=s.nextAt)fireNext(session,ship,s,victim);
        return;
    }
    const v=victim.velocity,speed=v?Math.hypot(v[0],v[1],v[2]):0;
    // Reload and tracking run concurrently. Reserve the final three seconds
    // for the warning and honour a broken warning's separate recovery time.
    if(now<s.retryAt){fit.lock=0;return;}
    const guided=launcher===FLAK,reload=guided?BARGE.every:BARGE.blindEvery;
    if(s.launchedAt!==undefined)s.readyAt=s.launchedAt+reload;
    beginRackLock(fit,targetId,'barge',now,dt);
    // Line-of-sight rate from the relative velocity across the bearing.
    s.scratch.fromArray(v??ZERO).sub(s.shot.fromArray(ship.velocity));
    // Fire control holds the track; only blind racks lose a fast crossing.
    const mobility=guided?1:bargeLockRate(speed,s.scratch.cross(s.bearing).length()/distance);
    if(s.phase==='warning'){
        // The salvo needs the track to hold through the warning. Crossing the
        // tracker's view too fast breaks it and the racks reload short.
        if(mobility===0){s.queue.length=0;resetLock(ship,s,BARGE.abortReload,now);return;}
        fit.lock=1;
        if(targetId==='player')session.warnPlayerLock?.(t(guided?'BARRAGE LAUNCH':'BARRAGE LAUNCH — BREAK LOCK'),false);
        if(now>=s.flashAt){
            s.flashAt=now+.5;
            for(const rack of racks){rackTop(ship,rack,s,s.muzzle);session.renderer?.spawnMuzzleFlash?.(s.muzzle.x,s.muzzle.y,s.muzzle.z,0xff8a3a);}
        }
        if(now+1e-8<s.fireAt)return;
        launch(session,ship,s,racks.length,victim,now);
        // Fire control keeps the track through the reload; blind racks start over.
        s.phase='ready';s.launchedAt=now;s.readyAt=now+reload;s.salvoUntil=now+1;fit.lock=guided?1:0;fit.warned=guided;
        ship.capitalRelocateUntil=now+BARGE.relocate;
        return;
    }
    const previous=fit.lock??0;
    fit.lock=fieldRackProgress(session,ship,victim,fit,previous,launcher,ship.pilot?.tier,distance,1,0,dt,mobility);
    // A building lock lights the LOCK lamp (acquiring) while the pilot can still break it.
    fit.warned=fit.lock>0;
    if(fit.lock>0&&targetId==='player')session.warnPlayerLock?.(t(guided?'BARRAGE LOCK':'BARRAGE LOCK · CROSS FAST'),!previous);
    if(fit.lock<1||now+BARGE.warning+1e-8<s.readyAt)return;
    s.phase='warning';s.fireAt=now+BARGE.warning;s.flashAt=now;
    if(targetId==='player'){
        // One low/high cycle of the LOCK warble at its locked playback rate.
        s.warbleUntil=now+.3;
        session.warnPlayerLock?.(t(guided?'BARRAGE LAUNCH':'BARRAGE LAUNCH — BREAK LOCK'),true);
    }
}
