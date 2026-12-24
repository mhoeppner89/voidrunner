// One unscripted flight. Outside local space it has only a roster, clocks and
// an inertial leg. Inside it, use real fitted ships and normal terrain steering.
import {Vector3,Quaternion} from 'three';
import {fleetRoom} from './fleet.js';
import {groupRadio} from './combatRadio.js';
import {checkpointShip,restoreEncounterMembers} from './frigateEncounters.js';
import {distanceSq,radarGain,interceptReach} from './sensors.js';
import {SHIPS} from './data.js';
import {recoverDrive} from './combatTravel.js';

const nose=new Vector3(0,0,-1);
const localDistance=3600;
const point=new Vector3(), heading=new Vector3();
function clear(s,v,obstacles) {
    return s.clearOfPlanets(v,45) && s.entryPositionClear(v,obstacles,32) &&
        !s.ships.some(h=>h.hull>0 && point.fromArray(h.position).distanceToSquared(v)<100**2);
}
// Stage every hull in real occlusion, or abandon this placement. Check the
// edges as well as the centre to avoid silhouettes appearing at a rock's rim.
function behindCover(s,obstacles,eye,count){
    const v=new Vector3(), offset=new Vector3(), side=new Vector3(), up=new Vector3();
    let tried=0;
    for(const o of obstacles){
        if(!(o.radius>40) || o.radius>550 || o.cover)continue;
        v.set(o.x,o.y,o.z);
        const d=eye.distanceTo(v);
        if(d<700 || d>2200 || ++tried>36)continue;
        heading.subVectors(v,eye).normalize();
        v.addScaledVector(heading,o.radius+80);
        side.set(-heading.z,0,heading.x).normalize();
        up.crossVectors(side,heading);
        if(!side.lengthSq())continue;
        const positions=[];
        for(let i=0;i<count;i++){
            const start=v.clone().addScaledVector(heading,i*85);
            if(!clear(s,start,obstacles) || !s.lineBlocked(eye,start))break;
            if([side,up].some(axis=>[-15,15].some(n=>!s.lineBlocked(eye,offset.copy(start).addScaledVector(axis,n)))))break;
            positions.push(start.toArray());
        }
        if(positions.length===count)return positions;
    }
}

export function planSilentPatrol(s,roster) {
    const {world,player:p}=s.save;
    if(world.silentPatrol || !fleetRoom(s,roster.length))return false;
    const eye=new Vector3().fromArray(p.position), obstacles=s.activeFieldObstacles();
    const hidden=behindCover(s,obstacles,eye,roster.length);
    // Fly a crossing course toward the last reported lane, never track the
    // player's exact position from outside sensor range.
    const forward=nose.clone().applyQuaternion(new Quaternion().fromArray(p.rotation));
    const anchor=eye.clone().addScaledVector(forward,hidden?0:750);
    const side=new Vector3(1,0,0).applyQuaternion(new Quaternion().fromArray(p.rotation));
    const start=eye.clone().addScaledVector(forward,4800).addScaledVector(side,450);
    const flight=[];
    for(const [i,spec] of roster.entries()){
        const v=hidden?new Vector3().fromArray(hidden[i]):start.clone().addScaledVector(side,i*680);
        if(!hidden && (!clear(s,v,obstacles)||s.planetBlocksSignal?.(v,anchor)||s.lineBlocked(v,anchor)))return false;
        const destination=anchor.clone().addScaledVector(side,i*100);
        const velocity=destination.clone().sub(v).normalize().multiplyScalar((SHIPS[spec.hullId]?.maxSpeed??40)*.5);
        flight.push({...spec,position:v.toArray(),velocity:velocity.toArray(),destination:destination.toArray()});
    }
    world.silentPatrol={system:p.systemId,flight,hidden:!!hidden,at:world.time,expires:world.time+190};
    advanceSilentPatrol(s);
    return true;
}

export function advanceSilentPatrol(s,restoring=false){
    const {world,player:p}=s.save, state=world.silentPatrol;
    if(!state)return;
    if(state.system!==p.systemId || p.dockedAt){delete world.silentPatrol;return;}
    if(state.members){
        if(restoring && !s.ships.some(h=>h.silentPatrol && h.hull>0)){
            s.entityCounter=Math.max(s.entityCounter,state.serial);
            const restored=restoreEncounterMembers(s,state.members);
            for(const h of restored){h.careerJump=false;h.jumpArrivalAt=undefined;}
            groupRadio(restored);
        }
        delete state.members;
    }
    if(!state.flight){
        if(!s.ships.some(h=>h.silentPatrol && h.hull>0))delete world.silentPatrol;
        return;
    }
    const age=world.time-state.at;
    if(age<1 && !state.hidden)return;
    if(world.time>state.expires){delete world.silentPatrol;return;}
    state.at=world.time;
    let nearest=Infinity;
    for(const member of state.flight){
        const {position,velocity,destination}=member;
        const dt=state.hidden?0:Math.min(age,Math.sqrt(distanceSq(position,destination))/Math.max(1,Math.hypot(...velocity)));
        for(let i=0;i<3;i++)position[i]+=velocity[i]*dt;
        nearest=Math.min(nearest,distanceSq(position,p.position));
    }
    if(nearest>localDistance**2)return;
    // Do not materialize delayed reinforcements in sight when a slot opens.
    if(!fleetRoom(s,state.flight.length)){
        delete world.silentPatrol;
        return;
    }
    if(!state.hidden && nearest<2500**2){
        delete world.silentPatrol;
        return;
    }
    const obstacles=s.activeFieldObstacles();
    if(state.flight.some(h=>!clear(s,new Vector3().fromArray(h.position),obstacles))){
        delete world.silentPatrol;
        return;
    }
    const members=state.flight.map(({position,velocity,destination,hullId,tier,fitSeed},i)=>{
        const h=s.spawnShip(i?'escort':'pirate',position,undefined,undefined,{tier},
            {hullId,fitSeed,placed:true,physical:true});
        Object.assign(h,{silentPatrol:true,stalking:true,dark:true,arrivalSignatureUntil:0,
            jumpArrivalAt:undefined,mugCapable:false,shouldWait:state.hidden,targetId:'player',
            destination,holdFire:false,task:{kind:'hunt',anchor:destination}});
        new Quaternion().setFromUnitVectors(nose,heading.fromArray(velocity).normalize()).toArray(h.rotation);
        for(let axis=0;axis<3;axis++)h.velocity[axis]=state.hidden?0:velocity[axis];
        return h;
    });
    groupRadio(members);
    delete state.flight;
}
export function checkpointSilentPatrol(s){
    const {world,player}=s.save,state=world.silentPatrol;
    if(!state)return;
    if(player.dockedAt || state.system!==player.systemId){delete world.silentPatrol;return;}
    if(state.flight)return;
    const members=s.ships.filter(h=>h.silentPatrol && h.hull>0 && !h.captured && !h.derelict);
    if(!members.length){delete world.silentPatrol;return;}
    // Never leave references to live actors in the persistent world.
    state.members=structuredClone(members.map(h=>{
        const row=checkpointShip(h);
        for(const key of ['silentPatrol','stalking','shouldWait','search','resolvedPlayerLast','lastResolvedPlayer',
            'driveHeat','emissionHeat','pulseReadyAt','playerAwareness','playerSensorAwareness','dark'])
            if(h[key]!==undefined)row.state[key]=h[key];
        return row;
    }));
    state.serial=s.entityCounter;
}

export function hearDistantPulse(s){
    const state=s.save.world.silentPatrol,p=s.save.player;
    if(!state?.flight)return;
    const reach=interceptReach(radarGain(s.playerStats()));
    for(const h of state.flight){
        if(distanceSq(p.position,h.position)>reach**2 || s.planetBlocksSignal?.(point.fromArray(p.position),heading.fromArray(h.position)) || s.lineBlocked(point,heading))continue;
        // Only direction is known. Search one fixed leg down that bearing.
        const speed=Math.hypot(...h.velocity);
        heading.fromArray(p.position).sub(point.fromArray(h.position)).normalize();
        point.addScaledVector(heading,4000).toArray(h.destination);
        heading.multiplyScalar(speed).toArray(h.velocity);
    }
}

// Run after the ordinary sensor update. Search waypoints use the existing
// hunting AI, including obstacle avoidance and a finite search deadline.
export function stalk(s,h,dt){
    const now=s.save.world.time, p=s.save.player;
    if(h.combatThreatUntil>now || h.fleeing || h.surrendered || h.hull<h.maxHull || h.shield<h.maxShield ||
        s.shipTracksPlayer(h) && distanceSq(h.position,p.position)<650**2){
        h.stalking=h.shouldWait=false;
        recoverDrive(s);
        return false;
    }
    if(h.search || !h.destination)return false;
    if(s.shipTracksPlayer(h)){
        h.shouldWait=false;
        h.destination=h.lastResolvedPlayer??h.destination;
        h.resolvedPlayerLast=true;
    }else if(h.resolvedPlayerLast)return false;
    if(h.shouldWait){
        if(now-h.spawnTime>65)h.shouldWait=false;
        else return true;
    }
    if(distanceSq(h.position,h.destination)<100**2){
        s.beginSearch(h,h.destination,'hostile');
        return false;
    }
    s.updateTravelAI(h,dt);
    return true;
}
