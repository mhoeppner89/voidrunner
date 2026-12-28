import {settleCrewStory,shiftSignal} from './crewStories.js';
import {independentFlight} from './pilotLog.js';
import {restoreFighterDrive} from './weaponFlight.js';
import {shipModel} from './shipInstances.js';
import {crewAvailable, crewHull, serviceCrew} from './careerCrew.js';
import {loadoutFor} from './outfitting.js';
import {launcherMagazineEntries, syncLauncherMissileTotal} from './weapons.js';
import {captureEquipmentAmmo} from './equipmentInventory.js';
import {getEffectiveShipStats} from './shipStats.js';
import {combatTargetEligible} from './combatTargeting.js';
import {TIER_LABELS} from './pilots.js';
import {CAREER_WING_LINES,acknowledgeWing,nextWingOrder,WING_ORDERS,wingOrderTarget,wingOrderPilotDistance} from './wingOrders.js';
import {t} from './i18n.js';

export const WING_STORY_CALLS = {
    reel: "Did you get that? Leave the breathing in.",
    knocks: "There. Two knocks. That's my dad."
};

// Stable shooter IDs survive an ejection until the last projectile expires.
export const crewShot = id => typeof id==='string' && id.startsWith('hire-');
const legal = {isOpponent:s=>s.hostile && !s.mug && !s.inspection && !s.jumpPursuit && !s.derelict};
const negotiating = s => s.hull>0 && (s.pendingMug || s.mug || s.inspection);
const live = s => s.crewPilot && s.hull>0;
const vector = a => Array.isArray(a) && a.length===3 && a.every(Number.isFinite);
function formation(session,index) {
    const goal=session.tutorialFormationGoal();
    if(index) goal.addScaledVector(session.tmpTutorialRight,-96);
    return goal;
}
function place(session,ship) {
    const p=session.save.player;
    const goal=formation(session,ship.crewSlot);
    if(session.lineBlocked(session.tmpTutorialForward.fromArray(p.position),goal,ship.id)) {
        const clear=session.visibleSpawnPosition?.(goal);
        if(clear?.isVector3) goal.copy(clear);
    }
    goal.toArray(ship.position);
    for(let i=0;i<3;i++)ship.velocity[i]=p.velocity[i];
    for(let i=0;i<4;i++)ship.rotation[i]=p.rotation[i];
    ship.prevPosition?.set(ship.position);
    ship.prevRotation?.set(ship.rotation);
    ship.jumpArrivalAt=session.save.world.time;
}
export function spawnCrew(session,arrival=false) {
    const {save}=session,{wing,player}=save;
    if(session.arena || session.activeRace || player.dockedAt || !wing?.deployed.length || !crewAvailable(save)) return;
    for(const [index,id] of wing.deployed.entries()){
        const pilot=wing.pilots.find(p=>p.id===id);
        if(!pilot?.ship || session.ships.some(s=>s.crewPilot===pilot))continue;
        const hull=crewHull(player,pilot.ship),fit=loadoutFor(hull),stats=getEffectiveShipStats(hull);
        const ship=session.spawnShip('escort',player.position,undefined,pilot.name,pilot,
            {faction:'independents',hullId:shipModel(hull.shipId),fit,crew:true,voiceGroup:'stock-wing',voiceId:pilot.voiceId});
        const flight=pilot.flight??={},berth=player.storedShips[pilot.ship];
        Object.assign(ship,{id:'hire-'+id,crewPilot:pilot,crewSlot:index,portraitIndex:pilot.portraitIndex,
            noSurrender:true,hostile:false,authorizedTarget:false,identifiedByPlayer:true,playerSensorAwareness:1,
            dark:player.transponder===false,wingOrder:pilot.order,task:{kind:'wing'},ammo:hull.ammo,
            maxHull:stats.hull,maxShield:stats.shield,hull:hull.hull??stats.hull,shield:hull.shield??stats.shield,
            energy:hull.energy??stats.energyCapacity,speed:stats.maxSpeed,afterburnSpeed:stats.afterburnSpeed,
            shieldDelay:berth.wear?.shieldDelay??0});
        const combat=ship.combatFit;
        combat.stats=stats;combat.resources={...stats};
        restoreFighterDrive(ship,berth.wear);
        // The NPC controller owns flight poses. Only installed, surviving
        // units supply those poses and their damage follows the owned unit.
        combat.crewBays=[];
        for(const [index,bay] of (fit.droneBays??[]).entries()){
            const unit=player.droneFleet.unitsById[bay.unitIds[0]];
            if(bay.mode!=='mining' && unit?.type===bay.mode && unit.hull>0)
                combat.crewBays.push({index,unit});
        }
        combat.droneTypes=combat.crewBays.map(b=>b.unit.type);
        combat.missiles=0;
        for(const entry of launcherMagazineEntries(hull)){
            const rack=combat.racks?.find(r=>r.index===entry.index);
            if(rack){rack.missiles=entry.rounds;combat.missiles+=entry.rounds;}
        }
        if(!arrival && vector(flight.position) && vector(flight.velocity) && Array.isArray(flight.rotation) && flight.rotation.length===4 && flight.rotation.every(Number.isFinite)){
            ship.position=[...flight.position];ship.velocity=[...flight.velocity];ship.rotation=[...flight.rotation];
            ship.jumpArrivalAt=undefined;
        } else place(session,ship);
    }
    publishCrew(session);
}
export function checkpointCrew(session) {
    if(!session.save.wing?.deployed.length || session.arena || session.activeRace) return;
    for(const s of session.ships) {
        if(!live(s)) continue;
        const pilot=s.crewPilot,p=session.save.player,berth=p.storedShips[pilot.ship];
        if(!berth)continue;
        const hull=crewHull(p,pilot.ship);
        for(const entry of launcherMagazineEntries(hull)) {
            const rack=s.combatFit.racks?.find(r=>r.index===entry.index);
            if(rack)hull.launcherMagazines[entry.mount.id]={launcherId:entry.launcherId,rounds:rack.missiles};
        }
        syncLauncherMissileTotal(hull);captureEquipmentAmmo(hull);
        Object.assign(berth.resources,{hull:s.hull,shield:s.shield,energy:s.energy,ammo:{...s.ammo},
            missiles:hull.missiles,launcherMagazines:hull.launcherMagazines});
        berth.wear={snaredUntil:s.snaredUntil,driveWear:s.driveWear,gunWear:s.gunWear,crippled:s.crippled,gunsDamaged:s.gunsDamaged,shieldDelay:s.shieldDelay};
        Object.assign(pilot.flight,{position:[...s.position],rotation:[...s.rotation],velocity:[...s.velocity]});
    }
}
export function dockCrew(session,port,recovered=false) {
    const {save}=session,wing=save.wing;
    if(session.arena || session.squad || session.activeRace || save.player.raceReturn) return;
    if (!recovered && independentFlight(save) && shiftSignal(save,port)) session.audio?.play?.('shiftKnocks',.75);
    if(!wing?.deployed.length) return;
    checkpointCrew(session);
    for(const pilot of wing.pilots) {
        if(!wing.deployed.includes(pilot.id))continue;
        const {flight,name}=pilot;
        if(flight?.job || flight?.fight){
            pilot.sorties=(pilot.sorties??0)+1;
            const tier=pilot.sorties>=30?'ace':pilot.sorties>=10?'veteran':'novice';
            if(tier!==pilot.tier){
                pilot.tier=tier;
                wing.log.push(t('{name} promoted to {rank}.',{name,rank:t(TIER_LABELS[tier])}));
            }
        }
        const count=flight?.drawn?.length;
        if(!pilot.ship)wing.log.push(t('{name} ejected.',{name}));
        else if(count)wing.log.push(t(count===1?'{name} drew a pursuer off you.':'{name} drew {count} pursuers off you.',{name,count}));
        else if(flight?.defeated)wing.log.push(t('{name} took down {target}.',{name,target:flight.defeated}));
        else if(flight?.fight && pilot.order==='defensive')wing.log.push(t('{name} flew cover.',{name}));
        if (!recovered) settleCrewStory(save,pilot,port);
        delete pilot.flight;
        if(!pilot.ship)continue;
        save.player.storedShips[pilot.ship].locationId=port;
        if(!save.world.syndicatePending)serviceCrew(save,pilot.ship);
        else save.player.storedShips[pilot.ship].reason='Service pending';
        const reason=save.player.storedShips[pilot.ship].reason;
        if(reason)wing.log.push(t('{name} stood down.',{name})+' '+t(reason));
    }
    wing.deployed=[];
    session.ships=session.ships.filter(s=>!s.crewPilot);
    session.ui.setWingTactics?.([],0);
}
export function withdrawCrew(session,s) {
    if(s.crewPilot.flight.retreat)return;
    s.crewPilot.flight.retreat=true;
    s.targetId=s.wingmanTargetId=undefined;
    s.turretsHeld=s.pursuitHoldFire=true;
    s.wingOrder='breakoff';
    session.sayPilotLine(s,CAREER_WING_LINES.retreat);
    publishCrew(session);
}
export function ejectCrew(session,s,killer) {
    const pilot=s.crewPilot;
    if(!pilot.ship)return;
    const berth=session.save.player.storedShips[pilot.ship];
    const rival=session.save.world.rival;
    if(rival && session.ships.some(actor=>actor.rival && actor.id===killer))
        pilot.grudge={name:rival.callsign,meeting:rival.meetings};
    session.sayPilotLine(s,CAREER_WING_LINES.eject);
    berth.lost=pilot.id;
    delete berth.wingId;
    delete pilot.ship;
    session.ui.pushEvent(t('{name} ejected. Pilot recovered.',{name:pilot.name}),'warning',5000,t('PILOT SAFE'));
    publishCrew(session);
    session.persistSave();
}
export function readyEscorts(session,lead) {
    let count=0;
    for(const s of session.ships) if(live(s) && !s.dark && !s.crewPilot.flight?.retreat && s.wingOrder!=='breakoff'
        && wingOrderPilotDistance(s,lead.position)<=1000 && !session.lineBlocked(session.tmpI.fromArray(lead.position),session.tmpJ.fromArray(s.position),lead.id)) count++;
    return count;
}
// Neither recording is made by accepting the letter. A real opponent has
// to take the bait, or the wing has to hear a real radar pulse at the Crown.
export function listenAtCrown(session) {
    if (session.activeInstanceId!=='shardbelt' || !independentFlight(session.save) || session.arena ||
        session.squad || session.activeRace || session.regularRun?.run) return;
    for (const ship of session.ships) {
        const pilot=ship.crewPilot, story=pilot?.story;
        if (story?.kind!=='knocks' || story.stage!=='flying' || !live(ship) || !pilot.flight ||
            pilot.flight.recorded || pilot.flight.retreat) continue;
        session.audio?.play?.('shiftKnocks',1);
        captureCrewTake(session,ship);
    }
}
function captureCrewTake(session,ship) {
    const {flight,story}=ship.crewPilot;
    flight.recorded=true;
    ship.takeRadioAt=session.save.world.time+(story.kind==='knocks'?1.85:.35);
    ship.takeRadioUntil=ship.takeRadioAt+16;
    session.persistSave?.();
    session.ui.pushEvent(t('Recording saved. Read the reply at the next port.'),'success',3800,t('Recording saved'));
}
function crewTake(session,s) {
    const {flight,story}=s.crewPilot, now=session.save.world.time;
    if (!flight.recorded && !flight.retreat && story.kind==='reel' && flight.drawn?.length &&
        !session.activeRace && !session.regularRun?.run && independentFlight(session.save)) {
        if (s.divertedFire) captureCrewTake(session,s);
        else for(const target of session.ships) {
            if (target.hull>0 && target.targetId===s.id && target.drawnBy===s && flight.drawn.includes(target.id)) {
                captureCrewTake(session,s);
                break;
            }
        }
    }
    if (s.takeRadioAt!=null && now>=s.takeRadioAt) {
        if (now>s.takeRadioUntil || session.sayPilotLine(s,WING_STORY_CALLS[story.kind],{tier:'tactical'})) s.takeRadioAt=undefined;
        else s.takeRadioAt+=.5;
    }
}
export function updateCrew(session,s,dt) {
    const p=session.save.player,pilot=s.crewPilot;
    s.dark=p.transponder===false;
    if(s.hull<=s.maxHull*.25)withdrawCrew(session,s);
    if (pilot.story?.stage==='flying') crewTake(session,s);
    const rival=session.save.world.rival;
    if(pilot.grudge && pilot.grudge.name===rival?.callsign && rival.meetings>pilot.grudge.meeting
        && session.ships.some(actor=>actor.rival && actor.hull>0) && session.sayPilotLine(s,CAREER_WING_LINES.rival))delete pilot.grudge;
    const order=s.wingOrder=pilot.flight.retreat?'breakoff':pilot.order;
    // Arrival ends the autopilot a frame before the effect state clears.
    const warp=session.hyperdriveFx==='active' && session.autopilot;
    // Leaving hyperdrive, including an interdiction, the wing drops beside
    // the lead and sheds the cruise velocity it was carried along with.
    if(s.inWarp && !warp){
        s.inWarp=false;
        place(session,s);
    } else if(!warp){
        const top=(s.afterburnSpeed??s.speed)*1.5,speed=Math.hypot(...s.velocity);
        if(speed>top)for(let i=0;i<3;i++)s.velocity[i]*=top/speed;
    }
    const target=warp || session.ships.some(negotiating) ? undefined : wingOrderTarget(session,s,order,s.targetId,legal);
    // A pursuer can turn to face the intercept before the wing's guns bear.
    // Remember who it was chasing, but only count a real shot and a real turn.
    if (order!=='drawfire' || target!==s.intercepting) s.intercepting=undefined;
    if (order==='drawfire' && target?.targetId==='player') s.intercepting=target;
    s.targetId=s.wingmanTargetId=target?.id;
    s.turretsHeld=s.pursuitHoldFire=!target;
    if(target) {
        if(target.targetId===s.id || target.targetId==='player' && wingOrderPilotDistance(target,p.position)<600)pilot.flight.fight=true;
        session.updateAttackAI(s,session.tmpTutorialGoal.fromArray(target.position),session.tmpTutorialForward.fromArray(target.velocity),dt);
    } else {
        s.combatFit.lock=0;s.combatFit.lockTarget=undefined;
        const goal=order==='breakoff' && !warp && session.ships.some(other=>other.hostile&&combatTargetEligible(other))
            ?session.campaignBreakGoal(s,session.tmpTutorialGoal):formation(session,s.crewSlot);
        const distance=goal.distanceToSquared(session.tmpTutorialForward.fromArray(s.position));
        // Past 3 km the wing is out of the fight it would leave, so a hostile that
        // followed it cannot strand it there.
        if(warp || distance>800**2 && (distance>3000**2 || !session.hostilesNear(session.tmpTutorialForward,1200) && !session.hostilesNear(session.tmpTutorialUp.fromArray(p.position),1200))){
            if(!s.inWarp)session.renderer.spawnHyperdriveStreak?.(s.position,s.velocity,undefined,s.id);
            place(session,s);
            s.inWarp=warp;
        } else {
            if(s.inWarp){s.inWarp=false;s.jumpArrivalAt=session.save.world.time;}
            session.flyTutorialWingTo(s,goal,dt);
        }
    }
    if(session.save.world.time>=(s.nextCardAt??0)){s.nextCardAt=session.save.world.time+.1;publishCrew(session);}
}
export function publishCrew(session) {
    const cards=[];
    for(const s of session.ships) if(live(s))cards.push({index:s.crewSlot,name:s.name,hullId:s.hullId,
        order:s.crewPilot.flight.retreat?'breakoff':s.crewPilot.order,hull:s.hull,maxHull:s.maxHull,shield:s.shield,
        maxShield:s.maxShield,retreat:s.crewPilot.flight.retreat});
    const paul=session.storyPaul;
    if(paul?.hull>0)cards.push({index:2,name:paul.name,hullId:paul.hullId,order:session.save.wingOrder,hull:paul.hull,
        maxHull:paul.maxHull,shield:paul.shield,maxShield:paul.maxShield,poweredDown:!!paul.poweredDown});
    session.ui.setWingTactics?.(cards,cards.length);
}
export function orderCrew(session,order,index) {
    const pilots=session.ships.filter(s=>live(s)&&!s.crewPilot.flight.retreat&&(index==null||s.crewSlot===index));
    if(!pilots.length)return false;
    const next=WING_ORDERS.includes(order)?order:nextWingOrder(pilots[0].crewPilot.order);
    for(const s of pilots){
        if (next!==s.wingOrder) s.intercepting=undefined;
        s.crewPilot.order=s.wingOrder=next;
        s.targetId=s.wingmanTargetId=undefined;
        s.combatFit.lock=0;
    }
    acknowledgeWing(session,pilots[0],next);
    publishCrew(session);
    return true;
}
