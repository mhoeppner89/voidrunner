// Two devices a pilot places by hand: a radar decoy that carries off the
// hunters' track, and proximity charges dropped astern. Callers own energy,
// ammunition and cooldowns. State is pooled on the session and keyed by owner.
// A career checkpoint carries live devices, since their cooldown and rounds
// are already spent. An Arena level restarts without them.
import {Quaternion,Vector3} from '../../vendor/three.module.min.js';
import {closestHullPoint,guideMissile} from './weaponFlight.js';
import {segmentSphereHit} from './fieldCollision.js';
import {combatTargetEligible} from './combatTargeting.js';
import {interceptTime} from './combatTactics.js';
import {npcForwardCone} from './npcGunnery.js';
import {WEAPONS,weaponRange} from './weapons.js';
import {isWing} from './sensors.js';
import {clearSignal,npcGain} from './sensorFlight.js';
import {noteBarFact} from './barRegulars.js';
import {squadSide} from './multiplayer/squadSide.js';
import {hashString,mulberrySample} from './random.js';
import {t} from './i18n.js';

export const CHARGE_LIMIT = 3;
export const CHARGE_ARM_SECONDS = 1;
export const CHARGE_FUSE_SECONDS = .5;
export const CHARGE_DRAG = 2.2;
export const DECOY_LIFE = Object.freeze([6,7,8]);
const DECOY_HULL = [150,190,230];
// Chance that a pilot takes the false return, by skill and device tier.
const FOOLS = {novice:[1,1,1], veteran:[.8,.85,.9], ace:[.5,.6,.7]};
const DECOY_RANGE = 2200, SEE_THROUGH = 120, NOSE_RANGE = 130, ROUND_FLOOR = 150, ROUND_RANGE = 1200;
const DECOY_RADIUS = 5, CHARGE_RADIUS = 4;
const SCAN = .1, NOTICE_RANGE = 340;
// Seconds from sighting a charge to steering, and the berth a pilot gives it.
const REACTION = {veteran:1, ace:.6}, BERTH = 45;

export const chargeTriggerRadius = blast => .6*blast;
// Full damage against the plating, a quarter at the edge of the blast.
export const chargeDamage = (damage,blast,distance) => distance>=blast ? 0 : damage*(1-.75*Math.max(0,distance)/blast);
export const decoyChance = (pilot,tier=1) => (FOOLS[pilot]??FOOLS.novice)[Math.max(0,Math.min(2,tier-1))];
// A seeker takes the canister when it lies inside the seeker's own cone.
// Close to the ship the hull's return is too strong to steal the track.
export function seekerTakesDecoy(position,velocity,decoy,target,coneDegrees=45) {
    const own=position.distanceToSquared(target);
    if(own<ROUND_FLOOR**2 || own>ROUND_RANGE**2)return false;
    const x=decoy.x-position.x,y=decoy.y-position.y,z=decoy.z-position.z;
    const length=Math.hypot(x,y,z)*velocity.length();
    return length>0 && (x*velocity.x+y*velocity.y+z*velocity.z)/length>=Math.cos(coneDegrees*Math.PI/180);
}

const point=new Vector3(),surface=new Vector3(),aim=new Vector3(),nose=new Vector3(),origin=new Vector3(),from=new Vector3(),q=new Quaternion();
const canister=()=>({live:false,serial:0,ownerId:'player',tier:1,roll:0,refused:undefined,age:0,life:0,hull:0,announced:false,drawn:0,
    position:[0,0,0],velocity:[0,0,0],point:new Vector3(),previous:new Vector3(),motion:new Vector3()});
const charge=()=>({live:false,serial:0,ownerId:'player',age:0,life:0,armed:false,armedAge:0,fuse:-1,nearest:Infinity,
    damage:0,blast:0,trigger:0,weapon:undefined,point:new Vector3(),previous:new Vector3(),motion:new Vector3(),seen:new Map()});

// A Squadron Run guest flies on its own flight object with its own devices.
// Its serials start in a range of their own, so a track or a round can only
// ever follow the canister that took it.
const ownerOf = session => session.guestShipId??'player';
function devices(session) {
    return session.tacticalDevices??={live:false,serial:session.deviceSerial??0,launches:0,scanAt:0,decoySerial:0,struck:undefined,
        decoy:canister(),charges:Array.from({length:CHARGE_LIMIT},charge),shot:{target:undefined,targetId:'decoy',index:0}};
}
const refresh = state => { state.live=state.decoy.live||state.charges.some(c=>c.live); };
// One line on the pilot's monitor. A Squadron Run host passes the catalogue
// keys on instead, so that each pilot reads it in their own language.
export function deviceNote(session,note) {
    if(session.noteDevice)return session.noteDevice(note);
    const {key,params,summary,sound,tone,ms=2000}=note;
    if(sound)session.audio?.playCockpit?.(sound);
    if(tone)session.setMonitorStatus?.(t(key,params),ms,tone);
    else session.setOwnMonitorStatus?.(t(key,params),ms,summary && t(summary,params));
}
const status = (session,key,summary,params) => deviceNote(session,{key,params,summary,ms:2000});
const unavailable = session => {
    const p=session.save.player;
    return p.dockedAt || p.hull<=0 || session.arena?.observer || session.autopilot || session.galaxyJump || session.playerDocking;
};

// The survey fleet watches the wreck for any sign of a pilot in hiding.
const exposeHiding = session => { if(session.tutorialFleet)session.tutorialFleet.fired=true; };

export function clearTacticalDevices(session) {
    const state=session.tacticalDevices;
    if(!state)return;
    endDecoy(session,state);
    for(const c of state.charges)c.live=false;
    state.live=false;
}

export function checkpointTacticalDevices(session) {
    const {world,player}=session.save,state=session.tacticalDevices;
    delete world.tacticalDevices;
    if(!state?.live||player.dockedAt||player.hull<=0)return;
    const saved={system:player.systemId,charges:[]},d=state.decoy;
    if(d.live){
        const {tier,roll,age,life,hull,announced,drawn}=d;
        // Pilots who saw through it, or never fell for it, stay that way.
        const refused=session.ships.filter(ship=>ship.decoyRoll===d.serial&&!followsDecoy(session,ship)).map(ship=>ship.id);
        saved.decoy={tier,roll,age,life,hull,announced,drawn,refused:[...refused,...d.refused??[]],position:d.point.toArray(),velocity:d.motion.toArray()};
    }
    for(const c of state.charges)if(c.live){
        const {age,life,armed,armedAge,fuse,nearest,weapon}=c;
        saved.charges.push({age,life,armed,armedAge,fuse,nearest:Number.isFinite(nearest)?nearest:undefined,weapon,position:c.point.toArray(),velocity:c.motion.toArray()});
    }
    world.tacticalDevices=saved;
}
const placed = entry => [entry?.position,entry?.velocity].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)) && entry.life>entry.age;
export function restoreTacticalDevices(session) {
    const {world,player}=session.save,saved=world.tacticalDevices;
    delete world.tacticalDevices;
    if(!saved||player.dockedAt||saved.system!==player.systemId)return;
    const state=devices(session),{decoy}=saved;
    const place=(device,{position,velocity,...rest})=>{
        Object.assign(device,rest,{live:true,serial:++state.serial,ownerId:'player'});
        device.point.fromArray(position);device.previous.copy(device.point);device.motion.fromArray(velocity);
    };
    if(placed(decoy)){
        const d=state.decoy;
        place(d,decoy);
        state.decoySerial=d.serial;
        d.point.toArray(d.position);d.motion.toArray(d.velocity);
    }
    for(const entry of (Array.isArray(saved.charges)?saved.charges:[]).slice(0,CHARGE_LIMIT)){
        if(!placed(entry)||!(entry.weapon?.damageFlat>0)||!(entry.weapon.splashRadius>0))continue;
        const c=state.charges.find(slot=>!slot.live);
        place(c,entry);
        c.nearest=entry.nearest??Infinity;c.seen.clear();
        c.damage=c.weapon.damageFlat;c.blast=c.weapon.splashRadius;c.trigger=chargeTriggerRadius(c.blast);
    }
    refresh(state);
}

// Radar decoy -------------------------------------------------------------

// The false track lasts exactly as long as the canister that carries it.
export const followsDecoy = (session,ship) => ship.decoyed!==undefined && ship.decoyed===session.tacticalDevices?.decoySerial;

export function deployDecoy(session,tier=1) {
    if(unavailable(session))return false;
    const state=devices(session),d=state.decoy,p=session.save.player;
    if(d.live){status(session,'Decoy already flying.','DECOY ACTIVE');return false;}
    q.fromArray(p.rotation);origin.fromArray(p.position);
    // Ahead and to one side, so that a break the other way opens the gap.
    const first=state.launches++%2 ? -1 : 1;
    let clear=false;
    for(const side of [first,-first]){
        aim.set(side*.62,.2,-.76).normalize().applyQuaternion(q);
        if(!session.lineBlocked(origin,point.copy(origin).addScaledVector(aim,90))){clear=true;break;}
    }
    if(!clear){status(session,'No room to launch the decoy.','DECOY BLOCKED');return false;}
    d.live=true;d.announced=false;d.drawn=0;d.ownerId=ownerOf(session);
    d.serial=state.decoySerial=++state.serial;
    d.roll=hashString(String(Math.round(session.save.world.time*60)),session.save.world.seed>>>0);
    d.refused=undefined;
    d.tier=Math.max(1,Math.min(3,tier));
    d.age=0;d.life=DECOY_LIFE[d.tier-1];d.hull=DECOY_HULL[d.tier-1];
    d.point.copy(origin).addScaledVector(aim,Math.max(...session.playerHullExtents())+2);
    d.previous.copy(d.point);
    // It carries on along the old course. A parked pilot still gets a runner.
    d.motion.fromArray(p.velocity).addScaledVector(aim,38);
    const speed=d.motion.length();
    if(speed<90)d.motion.addScaledVector(aim,90-speed);
    d.point.toArray(d.position);d.motion.toArray(d.velocity);
    state.live=true;state.scanAt=0;
    exposeHiding(session);
    session.playWorldSound?.('flak-launch',.6,d.point.x,d.point.y,d.point.z);
    status(session,'Decoy away.','DECOY AWAY');
    return true;
}

const hunts = (ship,id) => ship.hostile && ship.targetId===id && !ship.capitalClass && !ship.fleeing
    && !ship.mug && !ship.inspection && combatTargetEligible(ship);

function release(session,ship) {
    ship.decoyed=undefined;
    if(session.guestShipId)return;
    // The set needs a moment to rebuild a solution on a dark ship. A lit
    // transponder still gives the pilot away at once.
    ship.playerAwareness=Math.min(ship.playerAwareness??0,.3);
}
function endDecoy(session,state) {
    const d=state.decoy;
    if(!d.live)return;
    for(const ship of session.ships)if(followsDecoy(session,ship))release(session,ship);
    d.live=false;state.decoySerial=0;
}
function burstDecoy(session,state) {
    const d=state.decoy;
    session.renderer.spawnImpact?.(d.point.toArray(),0x8fe4f0,true);
    session.playWorldSound?.('impact',.8,d.point.x,d.point.y,d.point.z);
    endDecoy(session,state);
    status(session,'Decoy destroyed.','DECOY LOST');
}

// At sensor cadence: who takes the bait, and who has seen through it.
function scanDecoy(session,state,now) {
    const d=state.decoy,p=session.save.player,id=ownerOf(session),noisy=session.lastWingFire>now-d.age;
    for(const ship of session.ships){
        if(!hunts(ship,id)){if(followsDecoy(session,ship))ship.decoyed=undefined;continue;}
        origin.fromArray(ship.position);
        const range=origin.distanceTo(d.point);
        if(followsDecoy(session,ship)){
            const own=point.fromArray(p.position).sub(origin),distance=own.length();
            nose.set(0,0,-1).applyQuaternion(q.fromArray(ship.rotation));
            const sighted=range<SEE_THROUGH && !session.lineBlocked(origin,d.point,ship.id);
            const exposed=(session.lastWingFire>=ship.decoyedAt && distance<1500 || now-ship.decoyedAt>=1.5 && distance<NOSE_RANGE && own.dot(nose)>.9*distance)
                && !session.lineBlocked(origin,surface.fromArray(p.position),ship.id);
            if(sighted||exposed)release(session,ship);
        }else if(ship.decoyRoll!==d.serial && !noisy && session.shipTracksPlayer(ship)
            && range>SEE_THROUGH && clearSignal(session,ship,d,DECOY_RANGE*npcGain(ship))){
            ship.decoyRoll=d.serial;
            if(d.refused?.includes(ship.id))continue;
            if(mulberrySample(hashString(ship.id,d.roll))>=decoyChance(ship.pilot?.tier,d.tier))continue;
            ship.decoyed=d.serial;ship.decoyedAt=now;
            if(id==='player')ship.resolvedPlayerLast=false;
            if(++d.drawn===1 && !session.arena)noteBarFact(session.save,'decoy');
        }
    }
}
// The ordinary lost-contact search carries the pilot after the canister. The
// anchor moves with the return, as a real track would.
function leadHunters(session,state) {
    // Hunters of a guest attack the canister itself (guestDecoy).
    if(session.guestShipId)return;
    const d=state.decoy,now=session.save.world.time;
    for(const ship of session.ships){
        if(!followsDecoy(session,ship))continue;
        if(ship.search?.kind!=='hostile')session.beginSearch(ship,d.point,'hostile');
        const search=ship.search;
        for(let i=0;i<3;i++)search.anchor[i]=d.position[i];
        const last=ship.lastResolvedPlayer??=[0,0,0];
        for(let i=0;i<3;i++)last[i]=d.position[i];
        search.phase='approach';search.urgent=true;search.approachDeadline=now+4;
        search.startedAt=now;search.approachNearest=Infinity;search.approachImprovedAt=undefined;
        fireAtDecoy(session,ship,state);
    }
}
// A pilot who believes the return shoots at it with the guns that bear.
function fireAtDecoy(session,ship,state) {
    const fit=ship.combatFit,d=state.decoy,now=session.save.world.time;
    if(!fit?.weapons||!fit.attackOrder||ship.pursuitHoldFire||now<(ship.gunBurstPauseUntil??0)||now<(ship.energyRecoverUntil??0))return;
    origin.fromArray(ship.position);aim.copy(d.point).sub(origin);
    const distance=aim.length();
    nose.set(0,0,-1).applyQuaternion(q.fromArray(ship.rotation));
    if(aim.dot(nose)<.9*distance)return;
    for(const index of fit.attackOrder){
        const weapon=fit.weaponDefinitions?.[index]??WEAPONS[fit.weapons[index]];
        if(!weapon||distance>weaponRange(weapon)||now<(fit.fireAt?.[index]??0)||ship.energy<weapon.energyCost)continue;
        surface.copy(d.motion).sub(point.fromArray(ship.velocity));
        const time=weapon.kind==='beam'?0:interceptTime(aim.x,aim.y,aim.z,surface.x,surface.y,surface.z,weapon.speed);
        if(!Number.isFinite(time)||time>weapon.life)continue;
        surface.multiplyScalar(time).add(aim).normalize();
        if(surface.dot(nose)<Math.cos(npcForwardCone(weapon))||session.lineBlocked(origin,d.point,ship.id))return;
        state.shot.target=d;state.shot.index=index;
        session.fireNpcGun(ship,surface,state.shot);
        return;
    }
}
function drawRounds(session,state) {
    const d=state.decoy,store=session.projStore,id=ownerOf(session);
    origin.fromArray(session.save.player.position);
    for(const shot of session.projectiles){
        if(shot.targetId!==id||shot.lostTrack||shot.life<=0||shot.launcherId==='flak'
            ||shot.kind!=='missile'&&shot.kind!=='torpedo')continue;
        store.getPos(shot.slot,point);store.getVel(shot.slot,aim);
        if(!seekerTakesDecoy(point,aim,d.point,origin,(shot.hitWeapon??shot).seekerCone)||session.lineBlocked(point,d.point))continue;
        shot.targetId=undefined;shot.decoySerial=d.serial;
        // Drop the plume lock on the ship's hull along with its track.
        shot.plumeOffset=shot.lockAxis=shot.lockVelocity=undefined;shot.alignedTime=0;
    }
}
// Called from the projectile step for a round that has taken the canister.
export function guideToDecoy(session,shot,position,velocity,dt) {
    let d=session.tacticalDevices?.decoy;
    if(session.squadFlights)for(const flight of session.squadFlights.values())
        if(flight.tacticalDevices?.decoy.serial===shot.decoySerial)d=flight.tacticalDevices.decoy;
    if(!d?.live||d.serial!==shot.decoySerial){shot.lostTrack=true;return;}
    shot.lostTrack=!guideMissile(velocity,aim.copy(d.point).sub(position),shot,dt,d.motion);
    session.projStore.setVelV(shot.slot,velocity);
}
function tickDecoy(session,state,dt,now) {
    const d=state.decoy;
    d.age+=dt;d.previous.copy(d.point);
    from.copy(d.point);d.point.addScaledVector(d.motion,dt);
    if(session.firstObstacleHitInfo(from,d.point,undefined,false,true)){d.point.copy(from);burstDecoy(session,state);return;}
    d.point.toArray(d.position);
    if(d.age>=d.life){
        session.renderer.spawnImpact?.(d.position,0x8fe4f0,false);
        endDecoy(session,state);
        return;
    }
    if(now>=state.scanAt)scanDecoy(session,state,now);
    leadHunters(session,state);
    drawRounds(session,state);
    if(!d.announced && d.age>=.6){
        d.announced=true;
        if(d.drawn)status(session,d.drawn===1?'Decoy drew off one hunter.':'Decoy drew off {count} hunters.','{count} FOOLED',{count:d.drawn});
    }
}

// Proximity charges -------------------------------------------------------

export function dropProximityCharge(session,launcher) {
    if(unavailable(session))return false;
    // A charge in the approach lane would sit on the pad's traffic.
    if(session.stationLandingClearanceId||session.departureClearance){
        status(session,'Charges are locked in the docking lane.','DOCKING LANE');return false;
    }
    const state=devices(session),p=session.save.player,c=state.charges.find(slot=>!slot.live);
    if(!c){status(session,'Three charges are already out.','3 CHARGES OUT');return false;}
    q.fromArray(p.rotation);origin.fromArray(p.position);
    aim.set(0,0,1).applyQuaternion(q);
    const reach=session.playerHullExtents()[2]+3;
    point.copy(origin).addScaledVector(aim,reach);
    if(session.lineBlocked(origin,surface.copy(point).addScaledVector(aim,CHARGE_RADIUS))){
        status(session,'No room behind the ship.','DROP BLOCKED');return false;
    }
    c.live=true;c.serial=++state.serial;c.ownerId=ownerOf(session);c.weapon=launcher;
    c.damage=launcher.damageFlat;c.blast=launcher.splashRadius;c.trigger=chargeTriggerRadius(c.blast);
    c.age=0;c.life=launcher.life;c.armed=false;c.armedAge=0;c.fuse=-1;c.nearest=Infinity;c.seen.clear();
    c.point.copy(point);c.previous.copy(point);
    c.motion.fromArray(p.velocity).addScaledVector(aim,28);
    state.live=true;
    session.playWorldSound?.('clank',.9,point.x,point.y,point.z);
    session.playWorldSound?.('pneumatic',.8,point.x,point.y,point.z);
    return true;
}

const chargeEnemy = ship => ship.hostile && !isWing(ship) && !ship.arenaAlly && !ship.jumpPursuit
    && !ship.mug && !ship.inspection && combatTargetEligible(ship);

function detonate(session,state,c) {
    c.live=false;c.fuse=-1;
    const p=session.save.player,at=origin.copy(c.point);
    exposeHiding(session);
    session.renderer.spawnFlakBurst?.(at,'ward-mine-burst');
    session.playWorldSound?.('ward-mine-burst',1,at.x,at.y,at.z);
    let hit=false;
    // A kill can add ships. Only those present at the blast take part.
    for(let i=0,count=session.ships.length;i<count;i++){
        const ship=session.ships[i];
        if(!chargeEnemy(ship))continue;
        const extents=session.npcHullExtents(ship),reach=c.blast+Math.max(...extents);
        if(point.fromArray(ship.position).distanceToSquared(at)>reach*reach)continue;
        const distance=closestHullPoint(at,ship,extents,surface).distanceTo(at),amount=chargeDamage(c.damage,c.blast,distance);
        if(!amount||session.lineBlocked(at,surface,ship.id))continue;
        session.damageShip(ship,amount,c.ownerId,surface.toArray(),c.weapon,at.toArray(),true);
        hit=true;
    }
    if(p.hull>0){
        const distance=closestHullPoint(at,p,session.playerHullExtents(),surface).distanceTo(at),amount=chargeDamage(c.damage,c.blast,distance)/2;
        if(amount && !session.lineBlocked(at,surface))session.damagePlayer(amount,'blast damage',true,c.weapon,surface.toArray(),at.toArray(),c.ownerId);
    }
    if(hit){
        if(!session.arena)noteBarFact(session.save,'charge');
        deviceNote(session,{key:'CHARGE HIT',ms:1800,tone:'reward'});
    }
}
function tickCharge(session,state,c,dt,scan,now) {
    c.age+=dt;c.previous.copy(c.point);
    if(c.age>=c.life){
        c.live=false;session.renderer.spawnImpact?.(c.point.toArray(),0xffa04d,false);
        return;
    }
    // The retro puff takes off the ship's speed, so the charge stays behind.
    const speed=c.motion.length();
    if(speed>.5){
        from.copy(c.point);c.point.addScaledVector(c.motion,dt);
        if(session.firstObstacleHitInfo(from,c.point,undefined,false,true)){c.point.copy(from);c.motion.set(0,0,0);}
        else c.motion.multiplyScalar(Math.exp(-CHARGE_DRAG*dt));
    }else c.motion.set(0,0,0);
    if(!c.armed){
        // Never armed on top of the ship that laid it.
        const clear=c.age>=CHARGE_ARM_SECONDS && c.point.distanceToSquared(point.fromArray(session.save.player.position))>c.trigger**2;
        if(!clear)return;
        c.armed=true;
        session.playWorldSound?.('signal-ping',.45,c.point.x,c.point.y,c.point.z);
    }
    c.armedAge+=dt;
    let nearest=Infinity;
    for(const ship of session.ships){
        if(!chargeEnemy(ship))continue;
        const extents=session.npcHullExtents(ship),reach=c.trigger+Math.max(...extents);
        const gap=point.fromArray(ship.position).distanceToSquared(c.point);
        if(scan && gap<NOTICE_RANGE**2)noticeCharge(session,c,ship,now);
        if(gap>reach*reach)continue;
        const distance=closestHullPoint(c.point,ship,extents,surface).distanceTo(c.point);
        if(distance>c.trigger||distance>=nearest)continue;
        // A tripped fuse runs on. Before that the sensor needs a clear view.
        if(c.fuse<0 && (!scan||session.lineBlocked(c.point,surface,ship.id)))continue;
        nearest=distance;
    }
    if(c.fuse<0){
        if(nearest===Infinity)return;
        c.fuse=0;c.nearest=nearest;
        session.playWorldSound?.('ward-mine-alert',1,c.point.x,c.point.y,c.point.z);
        return;
    }
    c.fuse+=dt;
    // Closest approach, or the end of the fuse against a hull that stays.
    if(c.fuse>=CHARGE_FUSE_SECONDS || c.fuse>=.1 && nearest>c.nearest+.05)detonate(session,state,c);
    else c.nearest=Math.min(c.nearest,nearest);
}

// Trained pilots watch the space ahead. Novices fly into it.
function noticeCharge(session,c,ship,now) {
    const tier=ship.pilot?.tier;
    if(tier!=='veteran'&&tier!=='ace'||ship.capitalClass||c.seen.has(ship.id))return;
    aim.copy(c.point).sub(origin.fromArray(ship.position));
    nose.set(0,0,-1).applyQuaternion(q.fromArray(ship.rotation));
    if(aim.dot(nose)>.5*aim.length() && !session.lineBlocked(origin,c.point,ship.id))c.seen.set(ship.id,now);
}
export function chargeAvoidance(session,ship,desired) {
    if(session.squadFlights)for(const flight of session.squadFlights.values())if(flight.tacticalDevices?.live)avoidCharges(flight,ship,desired);
    if(session.tacticalDevices?.live)avoidCharges(session,ship,desired);
}
function avoidCharges(session,ship,desired) {
    const now=session.save.world.time,delay=REACTION[ship.pilot?.tier];
    for(const c of session.tacticalDevices.charges){
        if(!c.live||!(now-c.seen.get(ship.id)>=delay))continue;
        const p=ship.position,v=ship.velocity,dx=p[0]-c.point.x,dy=p[1]-c.point.y,dz=p[2]-c.point.z;
        if(dx*v[0]+dy*v[1]+dz*v[2]>0)continue;
        const distance=Math.max(1,Math.hypot(dx,dy,dz)),margin=c.trigger+BERTH;
        const push=Math.max(0,margin-distance)*.03/distance;
        desired.x+=dx*push;desired.y+=dy*push;desired.z+=dz*push;
    }
}

// The canister that an opponent of a guest pilot has taken for the ship. Its
// ordinary attack run then flies and fires at the false return.
export function guestDecoy(session,ship) {
    const flight=session.squadFlights?.get(ship.targetId);
    if(flight && followsDecoy(flight,ship))return flight.tacticalDevices.decoy;
}

// Shared --------------------------------------------------------------------

export function updateTacticalDevices(session,dt) {
    const state=session.tacticalDevices;
    if(!state?.live)return;
    const now=session.save.world.time,scan=now>=state.scanAt;
    if(state.decoy.live)tickDecoy(session,state,dt,now);
    for(const c of state.charges)if(c.live)tickCharge(session,state,c,dt,scan,now);
    if(scan)state.scanAt=now+SCAN;
    refresh(state);
}
// Nearest device on a shot's path. The caller compares the fraction with its
// other candidates and passes state.struck to strikeDevice.
export function deviceHit(session,start,end,ownerId) {
    let best=ownDeviceHit(session,start,end,ownerId);
    if(session.squadFlights){
        session.struckDevices=session;
        for(const flight of session.squadFlights.values()){
            const hit=ownDeviceHit(flight,start,end,ownerId);
            if(hit!==undefined && !(hit>=best)){best=hit;session.struckDevices=flight;}
        }
    }
    return best;
}
function ownDeviceHit(session,start,end,ownerId) {
    const state=session.tacticalDevices;
    if(!state?.live)return;
    let best;
    const d=state.decoy;
    if(d.live && d.ownerId!==ownerId && !squadSide(session,d.ownerId,ownerId)){
        const hit=segmentSphereHit(start,end,d.point,DECOY_RADIUS);
        if(hit!==undefined){best=hit;state.struck=d;}
    }
    for(const c of state.charges){
        if(!c.live)continue;
        // Its own launch cannot set it off while it clears the hull.
        const hit=c.age>.15?segmentSphereHit(start,end,c.point,CHARGE_RADIUS):undefined;
        if(hit!==undefined && !(hit>=best)){best=hit;state.struck=c;}
    }
    return best;
}
export function strikeDevice(session,damage,guided=false) {
    if(session.squadFlights)session=session.struckDevices;
    const state=session.tacticalDevices,struck=state.struck;
    state.struck=undefined;
    if(!struck?.live)return;
    if(struck===state.decoy){
        struck.hull-=guided?struck.hull:damage;
        if(struck.hull<=0)burstDecoy(session,state);
    }else if(struck.armed)detonate(session,state,struck);
    else {
        struck.live=false;
        session.renderer.spawnImpact?.(struck.point.toArray(),0xffa04d,true);
    }
    refresh(state);
}
