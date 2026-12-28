// Transient sortie state. Only the checkpoint at level start goes into the save.
import * as THREE from 'three';
import {fleetReady, fleetRoom, joinFleet, FLEET_INTERVAL} from './fleet.js';
import {groupRadio} from './combatRadio.js';
import {capitalHull,capitalMountPosition} from './capitalHulls.js';
import {bargeLauncher} from './bargeLaunchers.js';
import {CORVETTE_BROADSIDE} from './weapons.js';
import {NJORD_TURRET_RANGE} from './turrets.js';
import {trafficTier} from './careerDanger.js';
import {arenaSite} from './arenaSites.js';
import {SHIP_COLLIDERS,shipVsSphere} from './shipCollision.js';
import {npcShipScaleForVariant} from './render.js';
import {SHIPS} from './data.js';
import {t} from './i18n.js';
import {combatTargetEligible, tracksActivePlayer} from './combatTargeting.js';
import {factionsOpposed} from './factions.js';

const REGION_TIERS=['novice','veteran','ace'];
const WARNING = 5;
const MIN_GROUP_INTERVAL = 15;
const NOSE = new THREE.Vector3(0,0,-1);
const promotedTier=tier=>tier==='novice'?'veteran':tier==='veteran'?'ace':tier;
const alive = ship => ship && ship.hull > 0;
export const isRunCapital = spec => spec.capital || spec.role==='frigate';
export function battleState(wave, index, hard) {
    const fleet=wave.allies && {friends:{index:0},foes:{},id:'arena-'+index};
    const finalAct = index >= 20;
    const groups = wave.groups.map(group => {
        let aceSlots = finalAct ? 2 - group.enemies.filter(s=>!isRunCapital(s)&&s.tier==='ace').length : Infinity;
        const enemies = group.enemies.map(spec=>{
            const promote = hard && spec.tier==='veteran' && (isRunCapital(spec) || aceSlots-- > 0);
            return {...spec,tier:promote||hard&&spec.tier==='novice'?promotedTier(spec.tier):spec.tier};
        });
        return {...group,enemies};
    });
    const auxiliary=spec=>hard&&spec?{...spec,tier:promotedTier(spec.tier)}:spec;
    return {groups,fleet,launchFighter:auxiliary(wave.launch?.fighter),group:0,serial:0,lastArrival:0,interval:fleet?FLEET_INTERVAL:index<5?45:60,limit:fleet?10:finalAct?4:3,
        aceLimit:finalAct?2:Infinity,
        thresholds:[60,30,10],outcome:null};
}
function fits(session, battle, specs, limit=battle.limit) {
    if(battle.fleet&&!fleetRoom(session,specs.length))return false;
    let fighters=0, aces=0;
    for(const ship of session.ships){
        if(!ship.arenaRunEnemy||!alive(ship)||ship.capitalClass||ship.arenaLaunched)continue;
        fighters++;if(ship.pilot?.tier==='ace')aces++;
    }
    for(const spec of specs)if(!isRunCapital(spec)){fighters++;if(spec.tier==='ace')aces++;}
    return fighters<=limit && aces<=battle.aceLimit;
}
function entry(session,index,rear) {
    const plan=session.arenaSiteEntry(index,rear);
    if(plan)return plan;
    const position=session.runEntryPosition(index%3);
    return position&&{position};
}
// Defer objective translation until each co-op cockpit receives the event.
export const objectiveKey=(key,params)=>({key,params});
function logObjective(session,body,tone='info',title,params) {
    if(session.squad){
        session.ui.pushEvent(objectiveKey(body,params),tone,6000,objectiveKey(title,params));
        return;
    }
    const line=t(body,params);
    session.ui.pushEvent(line,tone,6000,t(title,params));
    session.ui.logCommsLine?.(t('Range control'),line,'ally');
    session.voice?.play('stock-range',line,{radio:true,story:false});
}
function jump(session,ship) {
    const direction = new THREE.Vector3().fromArray(ship.velocity);
    if(direction.lengthSq()<1)direction.copy(NOSE).applyQuaternion(new THREE.Quaternion().fromArray(ship.rotation));
    session.renderer.spawnHyperdriveStreak?.(ship.position,direction.toArray(), undefined, ship.id);
    ship.arenaJumped=true;ship.hull=-1;
}
const KICKER={destroy:'Primary target',stop:'Intercept',defend:'Escort'};
function decide(session,battle,outcome,elapsed,wave) {
    battle.outcome=outcome;battle.warning=null;battle.hunterWarning=null;battle.endAt=undefined;
    session.ui.setRunInbound?.(null);
    const objective=wave?.objective;
    const text=session.squad?objectiveKey:t;
    if(objective)session.ui.showObjectiveBanner?.({kicker:text(outcome==='success'?'Objective complete':'Objective failed'),
        title:text(outcome==='success'?objective.done??objective.label:objective.failed??objective.label),
        line:outcome!=='success'?text('No equipment reward this level.')
            :session.ships.some(s=>s.arenaRunEnemy&&alive(s))?text('Remaining hostiles are breaking off.')
            :objective.kind==='defend'?text('The Njord is jumping out.'):'',tone:outcome==='success'?'success':'failed',ms:4000});
    logObjective(session,outcome==='success'?'Objective complete.':'Objective failed. No equipment reward.',outcome==='success'?'success':'warning',outcome==='success'?'OBJECTIVE MET':'OBJECTIVE FAILED');
    let count=0;
    for(const ship of session.ships)if(ship.arenaRunEnemy&&alive(ship)){
        ship.arenaRetreatAt=elapsed+Math.min(9.5,2+count++*.6);
        ship.targetId=undefined;ship.holdFire=true;ship.pursuitHoldFire=true;
        const direction=new THREE.Vector3().fromArray(ship.position).sub(new THREE.Vector3().fromArray(session.save.player.position)).normalize();
        ship.arenaExit=direction.multiplyScalar(1500).add(new THREE.Vector3().fromArray(ship.position)).toArray();
    }
}
// The convoy flies straight along a clear lane at a known cruise speed. Its
// distance to the jump point determines both the jump and the radio countdown.
function runTransport(session,ship,seconds) {
    const speed=ship.speed*.75, origin=new THREE.Vector3().fromArray(ship.position);
    const dir=new THREE.Vector3(),end=new THREE.Vector3();
    for(let i=0;i<32;i++){
        const angle=i*2.399963;
        dir.set(Math.cos(angle),.35+i*.06,Math.sin(angle)).normalize();
        end.copy(origin).addScaledVector(dir,speed*seconds);
        if(!session.lineBlocked(origin,end,ship.id))break;
    }
    ship.arenaJumpPoint=end.toArray();ship.arenaCruise=speed;
    ship.rotation=new THREE.Quaternion().setFromUnitVectors(NOSE,dir).toArray();
    dir.multiplyScalar(speed).toArray(ship.velocity);
}
function objectiveTick(session,wave,battle,elapsed) {
    const objective=wave.objective,target=battle.target;
    if(!objective || !target)return;
    if(objective.kind==='destroy'){
        if(alive(target))return;
        if(objective.clearLaunches && session.ships.some(s=>s.launchOwner===target.id&&alive(s))){
            if(!battle.carrierDown)logObjective(session,'Carrier down. Destroy the launched fighters.','warning','Clear fighters');
            battle.carrierDown=true;return;
        }
        decide(session,battle,target.arenaJumped?'failed':'success',elapsed,wave);return;
    }
    const intercept=objective.kind==='stop';
    const drivesDead=intercept&&capitalHull(target).engines.every(m=>target.capitalMountHull[m.index]<=0);
    if(!alive(target)||drivesDead){
        if(drivesDead&&alive(target)){
            target.arenaRunEnemy=false;target.hostile=false;target.poweredDown=true;target.targetId=undefined;
            target.holdFire=true;target.pursuitHoldFire=true;
            target.velocity.fill(0);target.engineThrust=0;
        }
        decide(session,battle,intercept?'success':'failed',elapsed,wave);return;
    }
    const goal=target.arenaJumpPoint,pos=target.position;
    const remaining=Math.hypot(goal[0]-pos[0],goal[1]-pos[1],goal[2]-pos[2])/(target.arenaCruise*target.engineThrust);
    battle.remaining=remaining;
    if(remaining<=1/30){
        if(!intercept)thank(session,target);
        jump(session,target);decide(session,battle,intercept?'failed':'success',elapsed,wave);return;
    }
    // An escort that has beaten every wave is done: the Drover thanks the
    // pilot and jumps a moment later instead of flying out its clock.
    if(!intercept&&battle.group===battle.groups.length&&!battle.warning&&!session.ships.some(s=>s.arenaRunEnemy&&alive(s))){
        thank(session,target);battle.outro={jumpAt:elapsed+2.5};
        decide(session,battle,'success',elapsed,wave);return;
    }
    if(battle.thresholds.length&&remaining<=battle.thresholds[0]){
        const seconds=battle.thresholds.shift();
        logObjective(session,'Njord jumps in {seconds} s.','warning','Njord · {seconds} s',{seconds});
    }
}
function thank(session,ship) {
    const line=t('All clear! Thank you, pilot. Jumping out.');
    session.ui.showPilotLine?.(ship.name,line,'ally',6000,false,ship.faction,ship.portraitIndex,ship.name,ship.id);
    session.ui.logCommsLine?.(ship.name,line,'ally');
}
const clock=seconds=>{const s=Math.max(0,Math.ceil(seconds));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};
// The objective strip: name, shield and hull of the ship the level is about,
// and one status word. Published at 10 Hz; the UI repaints only on change.
function publishObjective(session,wave,battle,elapsed) {
    const objective=wave.objective,target=battle.target;
    if(!objective||!target||!session.ui.setObjectiveStrip)return;
    const text=session.squad?objectiveKey:t;
    if(!battle.bannered){
        battle.bannered=true;
        session.ui.showObjectiveBanner?.({kicker:text(objective.clearLaunches?'Carrier strike':KICKER[objective.kind]??'Objective'),title:text(objective.label),line:text(wave.hint)});
    }
    if(elapsed<(battle.stripAt??0))return;
    battle.stripAt=elapsed+.1;
    const live=alive(target)&&!target.arenaJumped,decided=battle.outcome;
    let status;
    if(decided)status=text(decided==='success'?objective.done??'Complete':objective.failed??'Failed');
    else if(objective.kind!=='destroy')status=text('Jump {time}',{time:clock(battle.remaining??objective.seconds)});
    else if(battle.carrierDown){let n=0;for(const ship of session.ships)if(ship.launchOwner===target.id&&alive(ship))n++;status=text('Fighters {count}',{count:n});}
    else if(objective.clearLaunches){const bays=capitalHull(target).mounts.filter(m=>m.kind==='bay');status=text('Bays {left}/{total}',{left:bays.filter(m=>target.capitalMountHull[m.index]>0).length,total:bays.length});}
    else status=text('Destroy');
    session.ui.setObjectiveStrip({name:session.squad&&target.variant==='concord-frigate'?text('Arena frigate'):target.name,status,
        shield:live&&target.maxShield?target.shield/target.maxShield:0,hull:live?target.hull/target.maxHull:0,
        tone:decided?(decided==='success'?'done':'hostile'):objective.kind==='defend'?'friendly':'hostile'});
}
function announce(session,warning,elapsed) {
    if(!warning.announced){
        if(!warning.bay)warning.at=Math.max(warning.at,elapsed+WARNING);
        warning.announced=true;
        const battle=session.runBattle;
        const text=session.squad?objectiveKey:t;
        const title=warning.bay||warning.hunters?text('CONTACTS'):text('WAVE {wave}/{total}',{wave:battle.group+1,total:battle.groups.length});
        const seconds=warning.bay?Math.max(1,Math.ceil(warning.at-elapsed-.0001)):WARNING;
        session.runRadio(warning.line,title,warning.hunters?warning.line:text('INBOUND {seconds} S',{seconds}));
    }
    const point=warning.entry.position;
    if(!session.renderer.camera)return;
    const projection=session.renderer.projectToScreen(point,warning.projection??={});
    const marker=warning.marker??={};
    const edge=session.targetEdge(projection,false,marker);
    if(!edge){marker.x=projection.x;marker.y=projection.y;}
    marker.angle=marker.angleDeg;marker.edge=Boolean(edge);
    marker.seconds=Math.max(0,Math.ceil(warning.at-elapsed));
    session.ui.setRunInbound?.(marker);
}
// Each hangar owns one fighter. An intact bay keeps its slot occupied for the
// full life of that fighter, regardless of where it flies.
export const CARRIER_REPLACEMENT_SECONDS = 40;
const CARRIER_PAIR_PAUSE = 30;
const CARRIER_ANNOUNCEMENT_GAP = 90;
const FIRST_LAUNCH_SECONDS = 6;
const LAUNCH_STAGGER_SECONDS = 1.5;
const RAIL_RETRY_SECONDS = 2;
const PATROL_ESCORTS = 2;
const COMBAT_LAUNCH_RANGE = 1650;
const RECOVERY_QUIET_SECONDS = 12;
export const CARRIER_RECOVERY_DISTANCE = 80;
const RECOVERY_CAPTURE_RANGE = 200;
const RAIL_CLEAR_SECONDS = .3;

export function carrierSlots(battle, config, startTime) {
    if (!battle.lanes) {
        const mounts = capitalHull(battle.target).mounts;
        battle.mastIndex = config.mast ? mounts.findIndex(m => m.node === config.mast) : undefined;
        battle.lanes = config.bays.map((bay, order) => ({
            ...bay, order, index: mounts.findIndex(m => m.node === bay.subsystem),
            anchor: config.sockets?.[bay.socket], nextAt: startTime + FIRST_LAUNCH_SECONDS + order * LAUNCH_STAGGER_SECONDS,
        }));
    }
    return battle.lanes;
}
function loseFighter(bay, at) {
    bay.fighter = undefined;
    bay.fighterId = undefined;
    bay.nextAt = at + CARRIER_REPLACEMENT_SECONDS;
    bay.retryAt = undefined;
    bay.replacement = true;
    bay.warned = false;
    bay.parked = undefined;
}
export function carrierFighterDestroyed(session, fighter) {
    if (!fighter.launchOwner || !fighter.launchBay) return;
    const owner = session.ships.find(ship => ship.id === fighter.launchOwner);
    const battle = session.runBattle?.target === owner ? session.runBattle : owner?.carrierBattle;
    const bay = battle?.lanes?.find(slot => slot.subsystem === fighter.launchBay);
    if (bay?.fighterId === fighter.id) loseFighter(bay, session.save.world.time);
}
function launchEntry(battle, bay) {
    const ship = battle.target;
    if (!bay.pose) {
        const mount = bay.anchor ? null : capitalHull(ship).mounts.find(m => m.node === bay.socket);
        if (!bay.anchor && !mount) return null;
        bay.mount = mount;
        bay.pose = {position: [0,0,0]};
        bay.point = new THREE.Vector3();bay.origin = new THREE.Vector3();
        bay.outward = new THREE.Vector3();bay.rotation = new THREE.Quaternion();
    }
    bay.rotation.fromArray(ship.rotation);
    if (bay.anchor) bay.point.fromArray(bay.anchor.game_position).applyQuaternion(bay.rotation).add(bay.origin.fromArray(ship.position));
    else capitalMountPosition(ship,bay.mount.index,bay.point);
    bay.point.toArray(bay.pose.position);
    return bay.pose;
}
const capPosition=new THREE.Vector3(),capRotation=new THREE.Quaternion(),contact={};
function railFighterRadius(hullId) {
    const variant=SHIPS[hullId]?.variant??hullId;
    return Math.max(18,(SHIP_COLLIDERS[variant]?.contactRadius??18)*npcShipScaleForVariant(variant)+3);
}
function trafficClearAt(session, point, radius, ignored, secondIgnored) {
    for(const ship of session.ships){
        if(!alive(ship)||ship===ignored||ship===secondIgnored)continue;
        if(shipVsSphere(capPosition.fromArray(ship.position),capRotation.fromArray(ship.rotation),
            ship.collisionVariant??ship.variant,npcShipScaleForVariant(ship.variant),point.x,point.y,point.z,radius,contact))return false;
    }
    const player=session.save.player;
    if(session.arena?.observer||player.dockedAt)return true;
    return capPosition.fromArray(player.position).distanceTo(point)>=radius+session.playerCollisionRadius();
}
// Find the closest clear exit outside the carrier. Rechecking from the
// moving socket keeps a blocked hangar from launching through cover or traffic.
function railExit(session, carrier, bay, anchor, spec, recovering) {
    const radius=railFighterRadius(spec.hullId);
    const {point,outward}=bay,origin=bay.origin.fromArray(anchor.position);
    outward.fromArray(bay.anchor?.direction_game ?? bay.mount.normal).applyQuaternion(bay.rotation).normalize();
    capPosition.fromArray(carrier.position);capRotation.fromArray(carrier.rotation);
    let distance=recovering?CARRIER_RECOVERY_DISTANCE:16;
    for(;distance<=256;distance+=8){
        point.copy(origin).addScaledVector(outward,distance);
        if(!shipVsSphere(capPosition,capRotation,carrier.collisionVariant??carrier.variant,npcShipScaleForVariant(carrier.variant),point.x,point.y,point.z,radius,contact))break;
    }
    if(distance>256)return null;
    const start=bay.anchor?.start_game_position;
    const interior=start?point.fromArray(start).distanceTo(capPosition.fromArray(bay.anchor.game_position)):0;
    const obstacles=session.launchRailObstacles(),site=arenaSite(session.arenaStage?.siteId);
    // Inflating by half the sample interval encloses the entire swept volume.
    if(obstacles.length)for(let d=-interior;d<distance+8;d+=8){
        point.copy(origin).addScaledVector(outward,Math.min(d,distance));
        if(!session.siteSpotClear(site,point,obstacles,radius+4))return null;
    }
    for(let d=start?-interior:distance;d<distance+8;d+=8){
        point.copy(origin).addScaledVector(outward,Math.min(d,distance));
        if(!trafficClearAt(session,point,radius,carrier,recovering))return null;
    }
    if(start){
        point.fromArray(start).applyQuaternion(bay.rotation).add(capPosition.fromArray(carrier.position));
        anchor.railLength=distance+interior;
    }
    point.toArray(anchor.position);
    return anchor;
}
// Find space near the advertised entry for conventional group arrivals.
function formationEntry(session,anchor,index,spec,capitals,obstacles){
    const point=new THREE.Vector3(), origin=new THREE.Vector3().fromArray(anchor.position);
    const rotation=new THREE.Quaternion().fromArray(session.save.player.rotation);
    const variant=SHIPS[spec.hullId]?.variant??spec.hullId??'concord-frigate';
    const radius=Math.max(18,(SHIP_COLLIDERS[variant]?.contactRadius??18)*npcShipScaleForVariant(variant)+3);
    const site=arenaSite(session.arenaStage?.siteId);
    const clear=()=>{
        if(!session.siteSpotClear(site,point,obstacles,Math.max(22,radius)))return false;
        for(const cap of capitals){
            if(shipVsSphere(capPosition.fromArray(cap.position),capRotation.fromArray(cap.rotation),
                cap.collisionVariant??cap.variant,npcShipScaleForVariant(cap.variant),point.x,point.y,point.z,radius,contact))return false;
        }
        return true;
    };
    if (anchor.slots?.[index]) origin.fromArray(anchor.slots[index]);
    else if(index){
        const angle=(index-1)*Math.PI*2/3+(session.runBattle?.fleet && index>=4 && index<=6?Math.PI/3:0);
        const spacing=session.runBattle?.fleet && index>6?120:58;
        origin.add(point.set(Math.cos(angle)*spacing,Math.sin(angle)*spacing,10*index).applyQuaternion(rotation));
    }
    point.copy(origin);
    if(!clear()){
        // Increasing eight-unit shells keep displacement local even when a
        // capital's long axis crosses the original formation.
        let found=false;
        for(let distance=8;distance<=512&&!found;distance+=8){
            for(let i=0;i<32;i++){
                const y=1-2*(i+.5)/32,r=Math.sqrt(1-y*y),a=i*2.399963;
                point.set(r*Math.cos(a),y,r*Math.sin(a)).multiplyScalar(distance).add(origin);
                if(clear()){found=true;break;}
            }
        }
        if(!found)return null;
    }
    return {...anchor,position:point.toArray(),largeClear:Boolean(isRunCapital(spec))};
}
function groupPlans(session,specs,anchor) {
    let center=anchor;
    const obstacles=session.activeFieldObstacles(),capitals=session.ships.filter(ship=>ship.capitalClass&&alive(ship));
    const plans=new Array(specs.length);
    // Reserve every arriving capital before placing its escort, even when
    // the author lists a fighter first. No partial group is spawned on failure.
    for(const capitalPass of [true,false])for(const [i,spec] of specs.entries()){
        if(Boolean(isRunCapital(spec))!==capitalPass)continue;
        const station=anchor.groupPositions?.[i];
        const plan=formationEntry(session,station?{position:station}:center,station?0:i,spec,capitals,obstacles);
        if(!plan)return false;
        plans[i]=plan;
        if(i===0)center=plan;
        if(capitalPass){
            const heading=new THREE.Vector3().fromArray(session.save.player.position).sub(capPosition.fromArray(plan.position)).normalize();
            capitals.push({variant:spec.hullId??'concord-frigate',position:plan.position,rotation:new THREE.Quaternion().setFromUnitVectors(NOSE,heading).toArray()});
        }
    }
    return plans;
}
function arrive(session,battle,specs,anchor) {
    const plans=groupPlans(session,specs,anchor);
    if(!plans)return false;
    const flight=[];
    for(const [i,spec] of specs.entries()){
        const ship=session.spawnRunShip(spec,battle.serial++,plans[i]);
        if(!ship)return false;
        if(spec.arenaHunter)ship.arenaHunter=true;
        if(session.arenaStage?.siteId==='thunderhead-deck')ship.batteryStation=[...ship.position];
        if (ship.hostile) flight.push(ship);
        if(spec.primary){
            battle.target=ship;
            battle.objectiveSite=[...ship.position];
        }
        if(spec.attackObjective){ship.arenaObjectiveAttacker=true;ship.targetId=battle.target?.id;}
    }
    if(battle.fleet){
        for(const ship of flight)joinFleet(ship,battle.fleet.id,battle.fleet.foes);
        battle.fleet.foes.strength=session.ships.filter(h=>h.arenaRunEnemy&&alive(h)).length;
    }else groupRadio(flight);
    if(battle.groups[battle.group]?.guard){
        // Share formation steering without enrolling the capital in career
        // convoy speed limits or delayed relief calls.
        const slots=[-1,1,-2,2,-3,3];
        let index=0;
        for(const escort of flight)if(!escort.capitalClass){
            Object.assign(escort,{arenaGuard:battle.target,formationPoint:[0,0,0],formationSpacing:150,
                formationSlot:slots[index++],targetId:undefined});
        }
    }
    const picket=flight.find(ship=>ship.variant==='picket');
    if(picket){
        let slot=-1;
        for(const escort of flight)if(escort!==picket){
            Object.assign(escort,{convoyLeader:picket,formationPoint:[0,0,0],formationTrail:-85,formationSlot:slot});slot=1;
        }
    }
    return true;
}
function deployFighter(session, battle, bay, spec) {
    if(!fleetRoom(session))return false;
    const carrier = battle.target, origin = launchEntry(battle, bay);
    const plan = origin && railExit(session, carrier, bay, origin, spec);
    if (!plan) return false;
    const traffic = battle.trafficCarrier;
    const parked = bay.parked;
    let fighter;
    if (traffic) {
        const tier=carrier.observerTeam?carrier.pilot.tier:REGION_TIERS[trafficTier(session.careerRegionAt(carrier.position))-1];
        fighter=session.spawnShip('escort',plan.position,undefined,parked?.name,parked?.pilot??{tier},
            {faction:carrier.faction,hullId:spec.hullId,physical:true,parkedFighter:parked});
    } else fighter=session.spawnRunShip(spec,battle.serial++,plan);
    if (!fighter) return false;
    if(parked){
        fighter.hull=Math.min(fighter.maxHull,parked.hull);
        fighter.shield=Math.min(fighter.maxShield,parked.shield);
        fighter.crippled=parked.crippled;
        fighter.driveWear=parked.driveWear;
        fighter.gunWear=parked.gunWear;fighter.gunsDamaged=parked.gunsDamaged;
        bay.parked=undefined;
    }
    if(carrier.storyRole==='blockade'){
        fighter.storyRole='sortie';
        fighter.id=carrier.id+'-'+bay.subsystem+'-'+session.save.world.time;
        fighter.noSurrender=true;
        session.storyGroup.push(fighter);
    }
    fighter.launchOwner=carrier.id;
    fighter.launchBay=bay.subsystem;
    fighter.frigateEncounterId=carrier.frigateEncounterId;
    if (traffic) {
        fighter.targetId=battle.combatUntil>session.save.world.time?carrier.targetId:undefined;
        fighter.hostile=carrier.hostile;fighter.observerTeam=carrier.observerTeam;
        fighter.observerShipType=carrier.observerTeam?spec.hullId:undefined;
        if (!carrier.observerTeam) {
            fighter.convoyLeader=carrier;
            fighter.formationSlot=(Math.sign(bay.anchor?.direction_game[0]) || 1)*(1+bay.order%3*.45);
            fighter.formationPoint=[0,0,0];
            fighter.formationTrail=55+bay.order%3*20;
        }
    } else fighter.arenaLaunched=true;
    if(carrier.fleetId){
        joinFleet(fighter,carrier.fleetId,{radio:carrier.radioGroup});
        fighter.authorizedTarget=fighter.hostile;
        if(carrier.distressEventId)Object.assign(fighter,{distressEventId:carrier.distressEventId,
            distressVariant:'skirmish',distressRole:'pirate',distressActor:fighter.id});
    }else if (fighter.hostile) {
        const group = carrier.radioGroup ??= {size: 1, radioOpened: true};
        fighter.radioGroup = group;
        group.size++;
    }
    if(bay.anchor?.start_game_position){
        startFighterRail(carrier,bay,fighter,plan.railLength);
        bay.rotation.setFromUnitVectors(NOSE,bay.point.fromArray(bay.anchor.direction_game))
            .premultiply(capRotation.fromArray(carrier.rotation)).toArray(fighter.rotation);
    }else bay.rotation.setFromUnitVectors(NOSE,bay.outward).toArray(fighter.rotation);
    const rail=fighter.carrierLaunch;
    const speed=rail?rail.length*.2/rail.duration:fighter.speed*.5;
    bay.point.fromArray(carrier.velocity).addScaledVector(bay.outward,speed).toArray(fighter.velocity);
    bay.fighter=fighter;bay.fighterId=fighter.id;
    return true;
}
function startFighterRail(carrier, bay, fighter, length, returning = false) {
    fighter.carrierLaunch={
        localStart:bay.anchor.start_game_position,localDirection:bay.anchor.direction_game,length,
        duration:Math.max(1.8,length/(fighter.speed*.48)),elapsed:0,returning,
        framePosition:[...carrier.position],frameRotation:[...carrier.rotation],frameVelocity:[...carrier.velocity],
    };
}
function dockWingFighter(fighter,bay,now) {
    bay.parked={name:fighter.name,pilot:fighter.pilot,hull:fighter.hull,shield:fighter.shield,
        gunWear:fighter.gunWear,gunsDamaged:fighter.gunsDamaged,driveWear:fighter.driveWear,crippled:fighter.crippled,combatFit:fighter.combatFit,
        equipmentRecords:fighter.equipmentRecords,lootKey:fighter.lootKey};
    bay.fighter=bay.fighterId=undefined;
    bay.nextAt=now;
    bay.retryAt=undefined;
    bay.warned=false;
    if(fighter.fleetId)fighter.radioGroup.size--; // Stowage is not a casualty.
    fighter.hull=-1; // Stowed, with no kill or debris.
}
function recoveryApproachClear(session,fighter,bay,rendezvous,distance) {
    const from=(bay.approachStart??=new THREE.Vector3()).fromArray(fighter.position);
    const to=(bay.approachEnd??=new THREE.Vector3()).fromArray(rendezvous);
    const radius=railFighterRadius(fighter.hullId)+4;
    const obstacles=session.launchRailObstacles(),site=arenaSite(session.arenaStage?.siteId);
    const samples=Math.max(1,Math.ceil(distance/8));
    for(let step=1;step<=samples;step++){
        bay.point.lerpVectors(from,to,step/samples);
        if(obstacles.length&&!session.siteSpotClear(site,bay.point,obstacles,radius))return false;
        if(!trafficClearAt(session,bay.point,radius,fighter))return false;
    }
    return true;
}

export function updateCarrierRecovery(session,fighter,dt) {
    if(!fighter.carrierReturning)return false;
    const carrier=fighter.convoyLeader??session.ships.find(ship=>ship.id===fighter.launchOwner);
    const battle=carrier?.carrierBattle;
    const bay=battle?.lanes.find(slot=>slot.fighterId===fighter.id);
    if(!alive(carrier)||!combatTargetEligible(fighter)||!bay?.open||battle.combatUntil>session.save.world.time){
        fighter.carrierReturning=false;
        return false;
    }
    const origin=launchEntry(battle,bay);
    const {point,outward}=bay;
    outward.fromArray(bay.anchor.direction_game).applyQuaternion(bay.rotation);
    // Join outside the broad ship-avoidance radius. The checked final approach
    // then follows the rail through the open mouth instead of circling it.
    point.addScaledVector(outward,CARRIER_RECOVERY_DISTANCE);
    const rendezvous=bay.rendezvous??=[0,0,0];
    point.toArray(rendezvous);
    const now=session.save.world.time;
    const distance=Math.hypot(rendezvous[0]-fighter.position[0],rendezvous[1]-fighter.position[1],rendezvous[2]-fighter.position[2]);
    if(distance<=RECOVERY_CAPTURE_RANGE&&now>=(bay.recoveryRetryAt??0)&&!battle.lanes.some(slot=>slot.fighter?.carrierLaunch)){
        const plan=railExit(session,carrier,bay,origin,battle.fighter,fighter);
        if(plan&&recoveryApproachClear(session,fighter,bay,rendezvous,distance)){
            startFighterRail(carrier,bay,fighter,plan.railLength,true);
            if(distance>.5){
                const local=bay.point.fromArray(fighter.position).sub(bay.origin.fromArray(carrier.position))
                    .applyQuaternion(bay.rotation.invert()).toArray();
                fighter.carrierLaunch.approach={local,duration:Math.max(.5,distance/(fighter.speed*.75)),elapsed:0};
            }
            fighter.carrierReturning=false;
            return true;
        }
        bay.recoveryRetryAt=now+RAIL_RETRY_SECONDS;
    }
    fighter.targetId=undefined;
    session.updateTravelAI(fighter,dt,rendezvous,Math.min(fighter.speed*.8,64));
    return true;
}

const departurePoint=new THREE.Vector3(),departureDirection=new THREE.Vector3(),departureApproachStart=new THREE.Vector3();
const departureRotation=new THREE.Quaternion(),departureFrame=new THREE.Quaternion();
export function updateCarrierDeparture(session,fighter,dt){
    const rail=fighter.carrierLaunch;
    if(!rail)return false;
    if(fighter.captured||fighter.surrendered||fighter.poweredDown){
        fighter.carrierLaunch=undefined;
        return false;
    }
    const carrier=session.ships.find(ship=>ship.id===fighter.launchOwner&&alive(ship));
    const battle=carrier?.carrierBattle;
    const bay=rail.returning?battle?.lanes.find(slot=>slot.fighterId===fighter.id):undefined;
    if(rail.returning&&(!bay||carrier.capitalMountHull[bay.index]<=0||battle.combatUntil>session.save.world.time)){
        if(rail.approach){
            fighter.carrierLaunch=undefined;
            return false;
        }
        rail.returning=false;
        rail.elapsed=rail.duration-rail.elapsed;
        if(battle)battle.nextLaunchAt=Math.max(battle.nextLaunchAt??0,session.save.world.time+rail.duration-rail.elapsed+RAIL_CLEAR_SECONDS);
    }
    for(let i=0;i<3;i++){
        rail.framePosition[i]=carrier?carrier.position[i]:rail.framePosition[i]+rail.frameVelocity[i]*dt;
        if(carrier)rail.frameVelocity[i]=carrier.velocity[i];
    }
    if(carrier)for(let i=0;i<4;i++)rail.frameRotation[i]=carrier.rotation[i];
    departureFrame.fromArray(rail.frameRotation);
    departureDirection.fromArray(rail.localDirection);
    const approach=rail.approach;
    if(approach){
        approach.elapsed=Math.min(approach.duration,approach.elapsed+dt);
        departureApproachStart.fromArray(approach.local);
        departurePoint.fromArray(rail.localStart).addScaledVector(departureDirection,rail.length);
        departureDirection.copy(departurePoint).sub(departureApproachStart).normalize();
        departurePoint.lerp(departureApproachStart,1-approach.elapsed/approach.duration);
        if(approach.elapsed>=approach.duration)rail.approach=undefined;
    }else{
        rail.elapsed=Math.min(rail.duration,rail.elapsed+dt);
        const progress=rail.returning?1-rail.elapsed/rail.duration:rail.elapsed/rail.duration;
        const distance=rail.length*progress*(.2+.8*progress);
        departurePoint.fromArray(rail.localStart).addScaledVector(departureDirection,distance);
        if(rail.returning)departureDirection.negate();
    }
    departurePoint.applyQuaternion(departureFrame);
    departurePoint.x+=rail.framePosition[0];departurePoint.y+=rail.framePosition[1];departurePoint.z+=rail.framePosition[2];
    departureRotation.setFromUnitVectors(NOSE,departureDirection).premultiply(departureFrame).toArray(fighter.rotation);
    if(dt>0){
        fighter.velocity[0]=(departurePoint.x-fighter.position[0])/dt;
        fighter.velocity[1]=(departurePoint.y-fighter.position[1])/dt;
        fighter.velocity[2]=(departurePoint.z-fighter.position[2])/dt;
    }
    departurePoint.toArray(fighter.position);
    if(rail.elapsed>=rail.duration){
        fighter.carrierLaunch=undefined;
        if(rail.returning) dockWingFighter(fighter,bay,session.save.world.time);
    }
    return true;
}
function opposingPilot(session, ship, id) {
    if(!id)return;
    const other=session.ships.find(actor=>actor.id===id&&combatTargetEligible(actor));
    if(other&&(ship.observerTeam
        ? other.observerTeam&&other.observerTeam!==ship.observerTeam
        : factionsOpposed(ship.faction,other.faction)))return other;
}
function approachingCombat(session, ship) {
    if(!combatTargetEligible(ship)||ship.pursuitHoldFire)return false;
    if(ship.combatThreatUntil>session.save.world.time){
        if(ship.combatThreatId==='player'&&!session.arena?.observer&&ship.hostile)return true;
        if(opposingPilot(session,ship,ship.combatThreatId))return true;
    }
    const target=ship.targetId==='player'
        ? ship.hostile&&tracksActivePlayer(session,ship)&&session.save.player
        : opposingPilot(session,ship,ship.targetId);
    return Boolean(target&&Math.hypot(target.position[0]-ship.position[0],
        target.position[1]-ship.position[1],target.position[2]-ship.position[2])<=COMBAT_LAUNCH_RANGE);
}
function updateCarrierWing(session,battle,config,spec) {
    const carrier=battle.target;
    if(!alive(carrier)||carrier.poweredDown||carrier.captured||carrier.surrendered)return [];
    const now=session.save.world.time;
    const lanes=carrierSlots(battle,config,carrier.spawnTime??now);
    const mastDisabled=battle.mastIndex!==undefined&&!(carrier.capitalMountHull[battle.mastIndex]>0);
    const legacyLaunchClock=battle.nextLaunchAt===undefined;
    let aloft=0, recovering=false, engaged=Boolean(battle.trafficCarrier&&approachingCombat(session,carrier));
    for(const fighter of session.ships){
        if(fighter.launchOwner!==carrier.id||!alive(fighter))continue;
        aloft++;
        if(fighter.carrierLaunch?.returning)recovering=true;
        // Older checkpoints have rail progress but no carrier-wide launch clock.
        if(legacyLaunchClock&&fighter.carrierLaunch&&!fighter.carrierLaunch.returning)
            battle.nextLaunchAt=Math.max(battle.nextLaunchAt??0,now+fighter.carrierLaunch.duration-fighter.carrierLaunch.elapsed+RAIL_CLEAR_SECONDS);
        if(battle.trafficCarrier&&!engaged&&approachingCombat(session,fighter))engaged=true;
    }
    if(engaged)battle.combatUntil=now+RECOVERY_QUIET_SECONDS;
    const pairs=!session.arena && battle.trafficCarrier && carrier.variant==='skidbladnir';
    const limit=!battle.trafficCarrier||battle.combatUntil>now?(pairs?Math.min(4,lanes.length):lanes.length):PATROL_ESCORTS;
    if(carrier.storyRole==='blockade' && (session.save.story.ch1.scene?.elapsed??0)<8)return lanes;
    let escorts=0;
    for(const bay of lanes){
        if(bay.fighterId&&!alive(bay.fighter))loseFighter(bay,now);
        bay.open=carrier.capitalMountHull[bay.index]>0;
        if(!bay.open&&bay.fighterId)escorts++;
    }
    for(const bay of lanes){
        if(bay.fighterId){
            if(limit===PATROL_ESCORTS){
                bay.fighter.targetId=undefined;
                if(bay.open&&escorts++>=PATROL_ESCORTS&&!bay.fighter.carrierLaunch&&bay.anchor?.start_game_position)
                    bay.fighter.carrierReturning=true;
            }
            continue;
        }
        if(!bay.open||aloft>=limit||recovering||now+1e-6<(battle.nextLaunchAt??0))continue;
        // Flight-control loss delays the opening launch only. Combat losses
        // always get their full replacement interval.
        if(mastDisabled&&!bay.replacement&&!bay.controlLost){
            bay.nextAt+=Math.max(0,bay.nextAt-now);
            bay.controlLost=true;
        }
        if(now+1e-6<Math.max(bay.nextAt,bay.retryAt??0))continue;
        if(!deployFighter(session,battle,bay,spec))bay.retryAt=now+RAIL_RETRY_SECONDS;
        else {
            aloft++;
            battle.nextLaunchAt=now+Math.max(LAUNCH_STAGGER_SECONDS,(bay.fighter.carrierLaunch?.duration??0)+RAIL_CLEAR_SECONDS);
            if(pairs){
                battle.pairOpen=!battle.pairOpen;
                if(!battle.pairOpen)battle.nextLaunchAt=Math.max(battle.nextLaunchAt,now+CARRIER_PAIR_PAUSE);
            }
        }
    }
    return lanes;
}
export function updateTrafficLaunches(session,ship,config) {
    const battle=ship.carrierBattle??={target:ship,trafficCarrier:ship,fighter:{hullId:config.fighter}};
    return updateCarrierWing(session,battle,config,battle.fighter??={hullId:config.fighter});
}
function warnCarrierWing(session,battle,lanes,elapsed) {
    const now=session.save.world.time;
    let warning=battle.wingWarning;
    if(warning&&(!warning.bay.open||warning.bay.fighterId||!alive(battle.target))){
        battle.wingWarning=null;
        if(!battle.warning)session.ui.setRunInbound?.(null);
        warning=null;
    }
    if(battle.warning)return;
    if(!warning){
        const bay=lanes.find(slot=>slot.open&&!slot.fighterId&&!slot.warned&&slot.nextAt-now<=WARNING+.001);
        if(!bay)return;
        const anchor=launchEntry(battle,bay);
        if(!anchor)return;
        warning=battle.wingWarning={bay,at:elapsed+Math.max(0,bay.nextAt-now),entry:anchor,line:(session.squad?objectiveKey:t)('Carrier fighter inbound.')};
        // Decide once per warning. A delayed launch keeps its marker without
        // announcing halfway through a blocked rail or a fleet-cap wait.
        const carrier=battle.target;
        if(now-(carrier.lastWingAnnouncementAt??-Infinity)<CARRIER_ANNOUNCEMENT_GAP)warning.announced=true;
        else carrier.lastWingAnnouncementAt=now;
        bay.warned=true;
    }
    warning.entry=launchEntry(battle,warning.bay);
    warning.at=elapsed+Math.max(0,warning.bay.nextAt-now,(warning.bay.retryAt??0)-now,(battle.nextLaunchAt??0)-now);
    announce(session,warning,elapsed);
}
function njordReach(ship) {
    let reach=0;
    for(const mount of capitalHull(ship).mounts){
        if(ship.capitalMountHull[mount.index]<=0)continue;
        if(mount.kind==='rack')return bargeLauncher(ship).lockRange;
        if(mount.kind==='broadside')return CORVETTE_BROADSIDE.range;
        if(mount.kind==='laser'||mount.kind==='pdc')reach=NJORD_TURRET_RANGE;
    }
    return reach;
}
function callHunters(session,battle,elapsed,survivors,huntersAlive) {
    const boss=battle.target;
    if(boss?.variant!=='barge'&&boss?.variant!=='ironjaw')return;
    const p=session.save.player.position,b=boss.position;
    if(huntersAlive||Math.hypot(p[0]-b[0],p[1]-b[1],p[2]-b[2])<=njordReach(boss)+250+1e-6){
        battle.hunterSince=elapsed;
        if(battle.hunterWarning)session.ui.setRunInbound?.(null);
        battle.hunterWarning=null;
        return;
    }
    // Reserve the field for authored groups and their escorts. Time spent
    // outside reach still counts while the boss waits for its screen to fall.
    battle.hunterSince??=elapsed;
    if(elapsed-battle.hunterSince<10-1e-6||survivors>1||battle.group<battle.groups.length||battle.warning)return;
    let warning=battle.hunterWarning;
    if(!warning){
        const hunter={hullId:'scrapper',tier:boss.variant==='barge'?'novice':'veteran',arenaHunter:true};
        const specs=[hunter,hunter];
        if(!fits(session,battle,specs))return;
        const anchor=entry(session,battle.serial,true);
        if(!anchor)return;
        warning=battle.hunterWarning={hunters:true,specs,at:elapsed+WARNING,line:(session.squad?objectiveKey:t)('Hunters inbound.'),
            entry:{...anchor,position:[...anchor.position]}};
    }
    announce(session,warning,elapsed);
    if(elapsed+1e-6>=warning.at&&fits(session,battle,warning.specs)&&arrive(session,battle,warning.specs,warning.entry)){
        battle.hunterSince=elapsed;
        battle.hunterWarning=null;session.ui.setRunInbound?.(null);
    }
}
// Allies approach from the pilot's flank. Their warning and clock never
// consume a hostile trigger or overwrite its Range Control announcement.
function alliedFlight(session,wave,battle,elapsed) {
    const {friends,id}=battle.fleet, specs=wave.allies[friends.index];
    if(!specs)return;
    let live=0;
    for(const h of session.ships)if(h.arenaAlly&&alive(h))live++;
    if(!fleetRoom(session,specs.length))return;
    if(!friends.warning){
        if(friends.index&&!fleetReady(friends,live,elapsed,WARNING))return;
        const p=session.save.player;
        const position=new THREE.Vector3(friends.index?-450:450,150,300)
            .applyQuaternion(new THREE.Quaternion().fromArray(p.rotation)).add(new THREE.Vector3(...p.position)).toArray();
        friends.warning={position,at:elapsed+(friends.index?WARNING:0)};
        if(friends.index)session.audio.play('signal-ping',.35);
    }
    const warning=friends.warning;
    if(elapsed<warning.at){
        if(!battle.warning&&session.renderer.camera){
            const projection=session.renderer.projectToScreen(warning.position,warning.projection??={});
            const marker=warning.marker??={};
            marker.edge=Boolean(session.targetEdge(projection,false,marker));
            if(!marker.edge){marker.x=projection.x;marker.y=projection.y;}
            marker.angle=marker.angleDeg;marker.seconds=Math.ceil(warning.at-elapsed);
            session.ui.setRunInbound?.(marker);
        }
        return;
    }
    const plans=groupPlans(session,specs,warning);
    if(!plans)return;
    const foes=session.ships.filter(h=>h.arenaRunEnemy&&alive(h));
    for(const [i,spec] of specs.entries()){
        const h=session.spawnRunShip(spec,battle.serial++,plans[i]);
        joinFleet(h,id,friends);
        h.targetId=foes[(i+1)%foes.length]?.id;
    }
    friends.index++;friends.arrivedAt=elapsed;friends.strength=live+specs.length;
    friends.warning=null;
    if(!battle.warning)session.ui.setRunInbound?.(null);
}
function opening(session,wave,battle,elapsed) {
    const group=battle.groups[0],transport=wave.objective?.transport;
    if(battle.fleet&&!fleetRoom(session,group.enemies.length))return false;
    if(transport&&!battle.target){
        // Put the convoy off the pilot's shoulder, within escort range.
        const origin=new THREE.Vector3().fromArray(session.save.player.position);
        const pos=new THREE.Vector3(120,45,-260).applyQuaternion(new THREE.Quaternion().fromArray(session.save.player.rotation)).add(origin);
        const ship=session.spawnRunShip({...transport,friendly:true},0,{position:pos.toArray()});
        if(!ship)return false;
        battle.target=ship;ship.arenaFriendlyObjective=true;
    }
    const anchor=entry(session,0,false);
    if(!anchor||!arrive(session,battle,group.enemies,anchor))return false;
    battle.group=1;battle.lastArrival=elapsed;
    if(battle.fleet)alliedFlight(session,wave,battle,elapsed);
    if(wave.objective){
        if(wave.objective.seconds&&battle.target)runTransport(session,battle.target,wave.objective.seconds);
        logObjective(session,wave.hint,'info',wave.objective.kind === 'defend' ? 'DEFEND NJORD' : wave.objective.kind === 'stop' ? 'STOP NJORD' : 'DESTROY TARGET');
    }
    return true;
}
export function tickBattle(session,wave,elapsed) {
    const battle=session.runBattle;
    if(!battle.group){opening(session,wave,battle,elapsed);return false;}
    if(!battle.outcome)objectiveTick(session,wave,battle,elapsed);
    publishObjective(session,wave,battle,elapsed);
    if(battle.outcome){
        for(const ship of session.ships)if(alive(ship)&&elapsed>=ship.arenaRetreatAt)jump(session,ship);
        const outro=battle.outro;
        if(outro&&!outro.jumped&&elapsed>=outro.jumpAt){if(alive(battle.target))jump(session,battle.target);outro.jumped=true;}
        // Let the last jump read before the level ends: one more second.
        if(session.ships.some(s=>s.arenaRunEnemy&&alive(s))||outro&&!outro.jumped){battle.endAt=undefined;return false;}
        battle.endAt??=elapsed+1;
        return elapsed>=battle.endAt;
    }
    if(battle.fleet)alliedFlight(session,wave,battle,elapsed);
    let survivors=0,huntersAlive=false;
    for(const ship of session.ships)if(ship.arenaRunEnemy&&alive(ship)){
        if(ship.arenaHunter)huntersAlive=true;
        else survivors++;
    }
    const group=battle.groups[battle.group];
    const lanes=wave.launch&&battle.target?updateCarrierWing(session,battle,wave.launch,battle.launchFighter):[];
    let pending=battle.warning;
    if(!pending&&group&&fits(session,battle,group.enemies,group.limit)){
        let deadline=battle.lastArrival+battle.interval;
        if(group.at!==undefined)deadline=Math.min(deadline,(battle.primaryAt??0)+group.at);
        const hullGate=group.hullBelow&&battle.target?.hull<battle.target.maxHull*group.hullBelow;
        const earliest=battle.lastArrival+(battle.fleet?0:MIN_GROUP_INTERVAL);
        if(elapsed>=earliest-WARNING&&(survivors<=(battle.fleet?battle.fleet.foes.strength/2:1+(battle.extra??0))||hullGate||elapsed>=deadline-WARNING)){
            const specs=group.enemies;
            let anchor=entry(session,battle.serial,true);
            if(anchor&&isRunCapital(specs[0]))anchor=session.runCapitalEntry(specs[0],anchor);
            if(anchor)pending=battle.warning={specs,at:Math.max(earliest,elapsed+WARNING),
                line:(session.squad?objectiveKey:t)('Group {group}/{total} inbound.',{group:battle.group+1,total:battle.groups.length}),
                entry:{...anchor,position:[...anchor.position]},limit:group.limit};
        }
    }
    if(pending){
        announce(session,pending,elapsed);
        const {specs}=pending;
        if(elapsed>=pending.at&&fits(session,battle,specs,pending.limit)&&arrive(session,battle,specs,pending.entry)){
            battle.group++;battle.lastArrival=elapsed;
            const arrival=(session.squad?objectiveKey:t)('Group {group}/{total}',{group:battle.group,total:battle.groups.length});
            session.ui.pushEvent(arrival,'info',4000,arrival);
            if(specs.some(s=>s.primary)){
                battle.primaryAt=elapsed;
                if(wave.objective?.seconds)runTransport(session,battle.target,wave.objective.seconds);
                if(wave.objective)logObjective(session,wave.hint,'info',wave.objective.kind === 'defend' ? 'DEFEND NJORD' : wave.objective.kind === 'stop' ? 'STOP NJORD' : 'DESTROY TARGET');
            }
            battle.warning=null;session.ui.setRunInbound?.(null);
        }
    }
    if(wave.objective?.kind==='destroy'&&alive(battle.target))callHunters(session,battle,elapsed,survivors,huntersAlive);
    if(wave.launch)warnCarrierWing(session,battle,lanes,elapsed);
    return !wave.objective && battle.group===battle.groups.length && !session.ships.some(s=>s.arenaRunEnemy&&alive(s));
}
