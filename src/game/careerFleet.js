// Route clashes and port defence share the same two independent flight clocks.
// Pin every slot before the fight. Never draw equipment tiers or hulls on reload.
import {LOCATIONS} from './data.js';
import {Vector3} from 'three';
import {seededRandom} from './random.js';
import {careerCombatHull, careerLootTier, careerPilotTier, postedRegion, portPoliceStrength, strengthenHostileFighter} from './careerDanger.js';
import {pirateFleetOptions} from './enemyLoadouts.js';
import {formation, reserveEntry} from './careerWaves.js';
import {checkpointShip, restoreEncounterMembers} from './frigateEncounters.js';
import {fighting, fleetReady, fleetRoom, joinFleet} from './fleet.js';

export function fleetPlan(id, seed, region, port, world) {
    const tier=careerLootTier(region), rng=seededRandom(seed+':fleet:'+id);
    const band={...postedRegion(region.danger),lootTier:tier};
    const big=tier===3;
    const support=big || port || rng()<.5;
    const pirateHull=big?['ironjaw','ironjaw','barge','rookery'][Math.floor(rng()*4)]:rng()<2/3?'ironjaw':'barge';
    const defence=port?Math.max(2,Math.round(3*portPoliceStrength(port,world))):big?4:3;
    // Extra escorts must not reroll the original pilots or Concord's Tacita.
    const original=big?[5,4,4]:[4,3,3];
    const reserves=seededRandom(seed+':escorts:'+id);
    function side(faction, sizes, capital) {
        const pirates=faction==='pirates';
        const groups=sizes.map((count,wave)=>{
            const specs=[];
            for(let i=0;i<count;i++){
                const role=pirates?(i?'escort':'pirate'):'patrol';
                const draw=pirates && i>=original[wave]?reserves:rng;
                let grade=careerPilotTier(band,draw);
                if(i && grade==='ace')grade='veteran';
                const hullId=careerCombatHull(faction,role,band,draw,grade,5);
                specs.push({role,hullId,grade,fitSeed:seed+':'+id+':'+faction+':'+wave+':'+i});
            }
            if(wave===1 && capital)specs.push({capital,hullId:capital,grade:'veteran'});
            return specs;
        });
        return {faction,groups,index:0,strength:0,total:groups.flat().length};
    }
    const flights=port
        ? (defence===2?[6,4,5]:[8,6,6])
        : (big?[10,4,5]:[7,4,4]);
    const attackers=side('pirates',flights,support && pirateHull);
    const defenders=side(port?.faction??'concord',[defence,defence,defence],!port && big && rng()<.5 && 'picket');
    return {id,scale:'fleet',version:1,drawVersion:5,tier,station:!!port,attackers,defenders};
}

export function fleetHulls(force) {
    const hulls=new Set();
    for(const side of [force.attackers,force.defenders])for(const wave of side.groups)
        for(const spec of wave)hulls.add(spec.hullId);
    if(hulls.has('rookery'))hulls.add('scrapper');
    return [...hulls];
}

export function checkpointFleet(s,f) {
    if(s.liveFleet!==f)return;
    f.members=s.ships.filter(h=>h.fleetId===f.id && fighting(h)).map(checkpointShip);
    f.entityCounter=s.entityCounter;
}

function bind(h,f,side,restoring=false) {
    joinFleet(h,f.id,side,restoring);
    if(!f.station)Object.assign(h,{distressEventId:f.id,distressActor:h.id,distressVariant:'skirmish',
        distressRole:side===f.attackers?'pirate':'patrol'});
    h.routineInspectionDone=true;
    h.mugCapable=h.dark=false;
}

function deploy(s,f,side,points,choice) {
    const hostile=!!choice && choice!==side.faction;
    const group=side.groups[side.index++];
    for(const [i,spec] of group.entries()){
        const pilot={tier:spec.grade};
        const h=spec.capital?s.spawnTrafficCapital(spec.capital,points[i],false,pilot,true)
            :s.spawnShip(spec.role,points[i],undefined,undefined,pilot,{...spec,faction:side.faction,
                ...(side===f.attackers?pirateFleetOptions(spec.hullId):{}),
                placed:true,postedTier:f.tier,hostile});
        bind(h,f,side);
        h.hostile=h.authorizedTarget=hostile;
        h.holdFire=false;
        h.attackRole=i?'flank':'pressure';
        h.targetId=undefined;
        if(hostile)s.stageHunterGroup(h,[],{opening:side.index===1 && i===0});
    }
    side.arrivedAt=s.save.world.time;
    side.strength=liveCount(s,f,side);
}

function liveCount(s,f,side) {
    let count=0;
    for(const h of s.ships)if(h.fleetId===f.id && h.faction===side.faction && fighting(h))count++;
    return count;
}

// Approach across the port's face. A direct bearing from a nearby pilot
// would put an entire group inside the station or behind its hull.
function approach(s,position,station,side,index) {
    const eye=new Vector3(...s.save.player.position);
    const dir=new Vector3(...position).sub(eye);
    if(!dir.lengthSq())dir.set(0,0,-1);
    dir.normalize();
    if(station){
        const across=new Vector3(0,1,0).cross(dir);
        if(across.lengthSq()<.01)across.set(1,0,0);
        across.normalize().applyAxisAngle(dir,index*Math.PI/2);
        dir.multiplyScalar(.25).addScaledVector(across,side).normalize();
    }else dir.multiplyScalar(side);
    return eye.addScaledVector(dir,1580);
}

export function startFleet(s,f,position,choice) {
    if(s.liveFleet===f)return true;
    const {attackers:a,defenders:d}=f;
    if(f.members){
        for(const h of restoreEncounterMembers(s,f.members))bind(h,f,h.faction==='pirates'?a:d,true);
        s.entityCounter=Math.max(s.entityCounter,f.entityCounter);
    }else{
        const n=a.groups[0].length,m=d.groups[0].length;
        if(!fleetRoom(s,n+m))return false;
        const first=formation(s,n,approach(s,position,f.station,1,0),null,null,null,true);
        if(!first)return false;
        const second=formation(s,m,approach(s,position,f.station,-1,0),null,null,first.points,true);
        if(!second)return false;
        deploy(s,f,a,first.points,choice);
        deploy(s,f,d,second.points,choice);
        s.waveBlocked=s.waveRetry=undefined;
    }
    s.liveFleet=f;
    s.renderer.preloadGlbShips?.(fleetHulls(f),{encounter:true});
    return true;
}

// The lead presses the pilot. Screens pair off across the two formations
// and answer fire through the ordinary combat AI.
export function assignFleet(s,f,choice) {
    const forces=[[],[]];
    for(const h of s.ships)if(h.fleetId===f.id && fighting(h) && !h.breakOffAt)
        forces[Number(h.faction==='pirates')].push(h);
    for(let i=0;i<2;i++){
        const targets=forces[1-i];
        for(const [j,h] of forces[i].entries()){
            h.hostile=h.authorizedTarget=!!choice && choice!==h.faction;
            if(h.hostile)strengthenHostileFighter(h);
            if(h.hostile && (h.attackRole==='pressure'||!targets.length))h.targetId='player';
            else if(!targets.some(t=>t.id===h.targetId))h.targetId=targets[j%targets.length]?.id;
            h.distressTargetId=h.targetId;
        }
    }
}

export function departFleet(s,f) {
    let index=0;
    for(const h of s.ships)if(h.fleetId===f.id && fighting(h)){
        h.breakOffAt??=s.save.world.time+2+index++*.4;
        h.holdFire=h.pursuitHoldFire=h.standingDown=true;
        h.targetId=undefined;
    }
    s.liveFleet=undefined;
    s.ui.setRunInbound?.(null);
    s.waveBlocked=s.waveRetry=undefined;
    s.waveSearch=0;
}

export function breakPirates(s,f) {
    if(s.arena || f.broken)return;
    const a=f.attackers;
    // Uncommitted flights are still alive. A launched replacement increases
    // both the roster and the number that must be lost before the retreat.
    let pending=a.total;
    for(let i=0;i<a.index;i++)pending-=a.groups[i].length;
    if(4*(pending+liveCount(s,f,a))>pending+a.radio.size)return;
    let index=0;
    for(const h of s.ships)if(h.fleetId===f.id && h.faction==='pirates' && fighting(h)){
        if(h.rival || h.warrantMark || h.noSurrender)continue;
        if(!h.capitalClass && h.hull<h.maxHull*.25 && s.ejectPilot(h,h.fleetLastHit??'environment'))continue;
        h.breakOffAt=s.save.world.time+2+index++*.5;
        h.holdFire=h.pursuitHoldFire=h.fleeing=true;
        h.targetId=undefined;
    }
    f.broken=true;
    delete a.warning;
}

export function advanceFleet(s,f,choice) {
    breakPirates(s,f);
    const now=s.save.world.time;
    for(const side of [f.attackers,f.defenders]){
        const next=side.groups[side.index];
        if(!next || f.broken)continue;
        if(!fleetRoom(s,next.length)){
            if(side.warning)s.ui.setRunInbound?.(null);
            delete side.warning;
            continue;
        }
        if(!fleetReady(side,liveCount(s,f,side),now,5))continue;
        const preferred=f.station && !side.warning ? approach(s,LOCATIONS[s.waveOwner.targetZone].position,true,
            side===f.attackers?1:-1,side.index) : undefined;
        const points=reserveEntry(s,side,next.length,preferred,true);
        if(points)deploy(s,f,side,points,choice);
    }
    assignFleet(s,f,choice);
}

export function defeated(s,f,side) {
    if(f.broken && side===f.attackers)
        return !s.ships.some(h=>h.fleetId===f.id && h.faction==='pirates' && fighting(h) && !h.breakOffAt);
    return side.index===side.groups.length && !liveCount(s,f,side);
}
