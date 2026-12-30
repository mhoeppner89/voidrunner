import {Vector3} from 'three';
import {isTutorialGuided} from './tutorialCampaign.js';
import {getLanguage,t} from './i18n.js';
import {LOCATIONS, hyperdriveArrivalRadius, JUMP_POINT_ACTIVATION_RADIUS} from './data.js';
import {buoyApproach, fieldEnabled, localField, nearbyBuoy, chargedBuoy, liveCharge, remainingDistance,
    startCharge, tickVoyage, KEELWARD} from './fieldBuoys.js';
export {fieldEnabled} from './fieldBuoys.js';
import {corridorClear} from './fieldRoadmap.js';
import {BUOY_CHARGE,fieldLanes,laneDistance} from './fieldLanes.js';
import {departureCourse,followBend,rimBearing} from './fieldRoute.js';
import {distanceSq,radarGain,pulseReach} from './sensors.js';
import {driveRecoveryRemaining} from './combatTravel.js';
import {miningNodes} from './deepMining.js';
import {settleMourningDrift} from './mourningCorridors.js';

const tr=(en,de)=>getLanguage()==='de'?de:en;
const empty=Object.freeze([]);
const WRECKS='mourning-line';

export function approachRadius(s,nav) {
    return nav.buoyDrop ? 0 : hyperdriveArrivalRadius(nav);
}

const known=(s,lane)=>!lane.secluded || s.save.world.scannedNodes?.includes(lane.id);
export function surveyedLanes(s) {
    const id=localField(s);
    return id ? fieldLanes(id).filter(lane=>known(s,lane)) : empty;
}
export function laneName(lane) { return tr(...lane.name); }
export function laneLabel(lane) {
    return lane.rim ? tr('FIELD EDGE','FELDRAND')
        : lane.secluded ? tr('HIDDEN BUOY','VERBORGENE BOJE')
        : tr('NAVIGATION BUOY','NAVIGATIONSBOJE');
}

function localException(s,nav,id) {
    if (nav.chartFix) return false;
    if (nav.kind==='jump-point' && distanceSq(s.save.player.position,nav.position)<=(JUMP_POINT_ACTIVATION_RADIUS+.5)**2) return true;
    // Keep an authored rescue leg *within* the same site. Distant signals
    // must use exactly the same extraction as a flight back to port.
    return nav.kind==='waypoint' && !nav.fieldExit && nav.position &&
        distanceSq(nav.position,LOCATIONS[id].position)<=LOCATIONS[id].radius**2;
}

export function fieldBlock(s,nav) {
    const id=localField(s);
    if (!id || !nav || localException(s,nav,id)) return;
    if (nav.chartFix) return {kind:'debris',message:tr('Fly to the marker on main engines.','Flieg mit normalem Antrieb zur Markierung.')};
    const jam=s.fieldIncidentJam?.();
    if (jam) return {kind:'interference',message:jam};
    if (nav.id===KEELWARD && id===WRECKS) return {kind:'debris',message:
        tr('Fly to the passage on engines.','Flieg mit normalem Antrieb zum Durchgang.')};
    if (chargedBuoy(s,id)) return;
    return {kind:'debris',message:tr('Charge a navigation buoy or fly clear of the interference.',
        'Lade eine Navigationsboje oder flieg aus dem Störfeld.')};
}

function signal(s,id) {
    if (id) return s.mailWaypoint?.(id) ?? s.distressWaypoint?.(id) ?? s.explorationWaypoint?.(id);
}
export function departureIntent(s) {
    if (s.fieldCourse?.lane.id===s.save.player.currentTargetId) return signal(s,s.fieldCourse?.intent);
}

// Only a deliberate lock on an exit can change the target automatically on
// arrival. Its real destination remains in navTargetId throughout the flight.
export function exitTarget(s,id=s.save.player.currentTargetId) {
    if (!id?.startsWith?.('field-exit-')) return;
    const field=localField(s);
    if (!field) return;
    const course=s.fieldCourse;
    const selected=course?.lane.id===id && course.lane.field===field;
    const lane=selected ? course.lane : fieldLanes(field).find(l=>l.id===id && known(s,l));
    if (!lane) return;
    const bend=selected && course.index+1<course.path.length;
    return {kind:'waypoint',fieldExit:true,id,name:laneName(lane),subtitle:laneLabel(lane),
        position:selected ? course.path[course.index] : lane.position,
        readout:selected && course.extending ? tr('FLY TO CLEAR JUMP LINE','ZUM FREIEN SPRUNGPUNKT') : bend ? tr('FOLLOW THE PASSAGE','PASSAGE FOLGEN') : lane.rim ? tr('FLY OUT OF THE FIELD','FELD VERLASSEN')
            : lane.secluded ? tr('APPROACH HIDDEN BUOY','ZUR VERBORGENEN BOJE') : tr('PASS BETWEEN BUOYS','ZWISCHEN DIE BOJEN FLIEGEN')};
}

// A passage can be clear lengthwise while a wreck still cuts across
// the line to a particular port. Check several places *along* the passage.
function windowAlong(s,lane,nav,after=-Infinity) {
    if (!nav || nav.id===lane.field) return lane.position;
    const point=new Vector3(...lane.position);
    if (lane.rim) return !s.driveObstruction(nav,point) ? lane.position : null;
    const axis=new Vector3(...lane.axis);
    for (const fraction of [0,.15,.32,.42,.55,.64,.8,1]) {
        const d=lane.length*fraction;
        if (d<after) continue;
        point.fromArray(lane.position).addScaledVector(axis,d);
        if (!s.driveObstruction(nav,point)) return point.toArray();
    }
    return null;
}

// The pilot might already be inside the channel after a jump, with
// a bulkhead across the return heading. Point out a clear firing line
// for the drive before consuming any of the short departure window.
function clearLaunchPoint(s,lane,nav,pos) {
    const along=pos.clone().sub(new Vector3(...lane.position)).dot(new Vector3(...lane.axis));
    const point=windowAlong(s,lane,nav,along+50) ?? windowAlong(s,lane,nav);
    if (point && corridorClear(s,pos,new Vector3(...point))) return point;
}

function plot(s,lane,path) {
    const intent=departureIntent(s)?.id ?? signal(s,s.save.player.currentTargetId)?.id;
    s.fieldCourse={lane,path,index:0,checkAt:0,intent};
    s.applyTarget(exitTarget(s,lane.id));
    return true;
}
export function selectExit(s,id) {
    const field=localField(s);
    if (!field || s.autopilot || s.galaxyJump) return false;
    const lane=id==='field-exit-rim' ? rimBearing(s,field) : surveyedLanes(s).find(l=>l.id===id);
    if (!lane) return false;
    const path=lane.rim ? [lane.position] : departureCourse(s,lane);
    if (path) return plot(s,lane,path);
    s.setMonitorStatus(tr('PATH BLOCKED · MOVE CLEAR','WEG VERSPERRT · FREIFLIEGEN'));
    return false;
}

// Prefer a clear departure towards the plotted port. Do not send the pilot
// through the centre of a wreck just because the opposite exit is closer.
function plotNext(s,nav) {
    const p=s.save.player.position, current=s.save.player.currentTargetId;
    const options=surveyedLanes(s);
    const ranked=options.map(lane=>{
        const launch=windowAlong(s,lane,nav);
        const extra=launch ? Math.sqrt(distanceSq(lane.position,launch)) : 2*LOCATIONS[lane.field].radius;
        return {lane,score:Math.sqrt(distanceSq(p,lane.position))+extra};
    });
    ranked.sort((a,b)=>a.score-b.score);
    const last=ranked.findIndex(r=>r.lane.id===current);
    for (let i=1;i<=ranked.length;i++) {
        const {lane}=ranked[(last+i)%ranked.length];
        const path=lane.rim ? [lane.position] : departureCourse(s,lane);
        if (path) return plot(s,lane,path);
    }
    const rim=rimBearing(s,localField(s));
    if (rim) return plot(s,rim,[rim.position]);
    s.setMonitorStatus(tr('MOVE INTO OPEN SPACE','IN FREIEN RAUM FLIEGEN'));
    return true;
}

// The same function supplies the plate and executes its action. A press
// never both plots a route and spools the drive. The hold action on a
// salvage target, if present, takes priority over this control.
export function fieldControl(s,nav,press=false) {
    if (!nav) return;
    const id=localField(s);
    if (!id || localException(s,nav,id)) return;
    // The carrier marker remains selected during the pass. Do not invite
    // a pilot holding position to start hunting for the departure buoy.
    if(!press && s.save.player.currentTargetId==='tutorial-hide' && s.tutorialFleet?.flags.hiddenSince!=null)
        return tr('BUOY NAV','BOJEN-NAV');
    if (nav.chartFix) return press ? undefined : tr('MAIN ENGINES','NORMALER ANTRIEB');
    if (id===WRECKS && nav.id===KEELWARD) return press ? undefined : tr('FLY TO PASSAGE','ZUM DURCHGANG');
    const p=s.save.player, q=liveCharge(s), now=s.save.world.time;
    const lane=nearbyBuoy(s,id);
    if (!lane && !chargedBuoy(s,id)) {
        if (press) {
            const handled=plotNext(s,nav);
            // Locking a port leaves the miners working. Plotting the way
            // out calls them home while the pilot flies back to the buoy.
            if (s.fieldCourse && p.droneFleet?.controller?.phase==='running') s.recallMiningDrones('hyperdrive');
            return handled;
        }
        if (p.currentTargetId?.startsWith('field-exit-')) return tr('NEXT BUOY','NÄCHSTE BOJE');
        return tr('FIND BUOY','BOJE SUCHEN');
    }
    if (s.fieldIncidentJam?.()) return;
    if (nav.id===id) {
        const contact=s.fieldIncidentContact?.();
        if (contact && p.currentTargetId===nav.id) {
            if (!press) return tr('LOCK SIGNAL','SIGNAL ORTEN');
            s.selectTarget(contact.kind,contact.id);
        } else {
            if (!press) return tr('SET COURSE','KURS WÄHLEN');
            s.openMap();
        }
        return true;
    }
    if (lane && press && (!q || q.id!==lane.id || now>=q.readyAt)) {
        const pos=new Vector3(...p.position);
        if (s.driveObstruction(nav,pos)) {
            const point=clearLaunchPoint(s,lane,nav,pos);
            if (point) {
                plot(s,lane,[point]);
                s.fieldCourse.extending=true;
                s.setMonitorStatus(tr('CLEAR JUMP LINE MARKED','SPRUNGPUNKT MARKIERT'),2200,'signal');
            } else {
                s.setMonitorStatus(tr('JUMP LINE BLOCKED','SPRUNGBAHN BLOCKIERT'),2200);
            }
            return true;
        }
    }
    const recovery=driveRecoveryRemaining(s);
    if ((recovery>BUOY_CHARGE && !q) || (recovery>0 && chargedBuoy(s,id))) {
        if (press) return;
        return tr('RECOVERY ','ANTRIEB ')+Math.ceil(recovery)+' s';
    }
    if (chargedBuoy(s,id)) {
        // Hand the actual press to the normal recovery, heading, terrain
        // and drone checks. A missed window never fires a delayed jump.
        if (!press) return (s.driveAligned(buoyApproach(s,nav)) ? tr('JUMP ','SPRUNG ') : tr('ALIGN ','AUSRICHTEN '))+Math.ceil(q.until-now)+' s';
        return;
    }
    if (q && lane?.id===q.id) {
        if (!press) return tr('CHARGING ','LÄDT ')+Math.ceil(q.readyAt-now)+' s';
        return true;
    }
    if (!press && s.fieldCourse?.extending) return tr('MOVE CLEAR','FREIFLIEGEN');
    if (!press) return tr('CHARGE BUOY','BOJE LADEN');
    if (lane) startCharge(s,lane);
    return true;
}

export function fieldReadout(s,nav) {
    const id=localField(s);
    if (!id || s.autopilot || !nav || localException(s,nav,id)) return;
    if (nav.chartFix) return tr('FLY TO MARKER','ZUR MARKIERUNG FLIEGEN');
    if (id===WRECKS && nav.id===KEELWARD) return tr('FLY TO PASSAGE','ZUM DURCHGANG FLIEGEN');
    const q=liveCharge(s), lane=nearbyBuoy(s,id);
    if (chargedBuoy(s,id)) return s.driveAligned(buoyApproach(s,nav)) ? tr('JUMP WINDOW OPEN','SPRUNG MÖGLICH')
        : tr('TURN TOWARD TARGET','AUF ZIEL AUSRICHTEN');
    if (q && q.id===lane?.id) return tr('STAY NEAR THE BUOY','BEI DER BOJE BLEIBEN');
    if (lane && nav.id===id) return laneName(lane).toUpperCase()+tr(' · BUOY',' · BOJE');
    if (lane) return tr('CHARGING SENDS A SIGNAL','LADEN SENDET EIN SIGNAL');
    if (!lane) return tr('CLEAR SPACE · ','STÖRFELDRAND · ')+Math.ceil(remainingDistance(s,id))+' km';
}

export function endFieldVisit(s) {
    settleMourningDrift(s);
    delete s.save.world.fieldVoyage;
    delete s.save.world.fieldDeparture;
    s.fieldCourse=s.fieldEcho=undefined;
}

export function checkpointDeparture(s) {
    const {player,world}=s.save;
    // Persist only a validated route identity and solve again after reload.
    const lane=s.fieldCourse?.lane;
    if (lane && lane.id===player.currentTargetId && fieldEnabled(s,lane.field))
        world.fieldDeparture={field:lane.field,id:lane.id,intent:s.fieldCourse.intent};
    else if (s.departureRestored) delete world.fieldDeparture;
}

export function restoreDeparture(s) {
    if (s.departureRestored) return;
    s.departureRestored=true;
    const {player,world}=s.save, saved=world.fieldDeparture;
    if (!saved) return;
    delete world.fieldDeparture;
    if (saved.field!==localField(s) || player.currentTargetId) return;
    selectExit(s,saved.id);
    if (s.fieldCourse && typeof saved.intent==='string') s.fieldCourse.intent=saved.intent;
}

// A pulse can pick out a strong reflection. It is a bearing, not a scan of
// the cargo. A lock keeps that real node in view while the pilot closes.
export function fieldEcho(s) {
    const echo=s.fieldEcho;
    if (!echo || echo.field!==s.activeInstanceId || echo.node.remaining<=0 || echo.node.scanned) return;
    if (s.save.world.time<echo.until || s.save.player.currentTargetId===echo.id) return echo;
}
function prospect(s,range) {
    const current=fieldEcho(s), {player,world}=s.save;
    if (current && player.currentTargetId===current.id) return current;
    const salvage=s.activeInstanceId===WRECKS;
    const points=salvage ? s.wreckNodes : miningNodes(s);
    const candidates=[];
    for (const node of points) {
        if (node.scanned || !(node.remaining>0) || (salvage ? !node.insideWreckId : !node.richGold)) continue;
        const d=distanceSq(player.position,node.position);
        if (d>range**2 || (salvage ? s.activeSalvageClaim(node.id) : s.activeMiningClaim(node.id))) continue;
        candidates.push({node,d});
    }
    const eye=new Vector3(...player.position), point=new Vector3();
    candidates.sort((a,b)=>a.d-b.d);
    for (const {node} of candidates) {
        if (s.lineBlocked(eye,point.fromArray(node.position),node.id)) continue;
        return s.fieldEcho={id:node.id,node,kind:salvage?'wreck':'asteroid',field:s.activeInstanceId,
            position:node.position, name:salvage ? tr('Wreck signal','Wracksignal') : tr('Mineral signal','Erzsignal'),
            until:world.time+30};
    }
}

export function scanPassages(s,pulse=false) {
    if (!fieldEnabled(s)) return;
    const limit=pulse ? pulseReach(850,radarGain(s.playerStats())) : 180;
    let found=false;
    for (const lane of fieldLanes(s.activeInstanceId)) {
        if (!lane.secluded || known(s,lane) || laneDistance(s.save.player.position,lane)>limit) continue;
        (s.save.world.scannedNodes??=[]).push(lane.id);
        found=true;
        const name=laneName(lane);
        s.ui?.pushSensor?.(tr(name+' · Hidden buoy added to the chart.',name+' · Verborgene Boje auf der Karte markiert.'),'success',5200,t('BUOY CHARTED'));
        s.setMonitorStatus(tr('BUOY FOUND · ','BOJE · ')+name,3200,'signal');
    }
    if (pulse) {
        const echo=prospect(s,limit);
        if (!found && echo && echo.id!==s.save.player.currentTargetId)
            s.setMonitorStatus(echo.name+tr(' · see chart',' · siehe Karte'),2600,'signal');
    }
}

export function updateFieldTravel(s) {
    const {player:p,world}=s.save;
    const field=tickVoyage(s);
    if (s.fieldCourse && p.currentTargetId!==s.fieldCourse.lane.id) s.fieldCourse=undefined;
    if (s.fieldEcho && !fieldEcho(s)) s.fieldEcho=undefined;
    const course=s.fieldCourse;
    if (!field || s.autopilot || course && course.lane.field!==field) {
        if (course) {
            if (!s.autopilot && !field && fieldEnabled(s,course.lane.field)) handoff(s,course);
            else if (!s.autopilot) s.clearTarget();
            s.fieldCourse=undefined;
        }
        return;
    }
    if (!(world.time<s.nextPassageScan)) {
        s.nextPassageScan=world.time+.25;
        scanPassages(s);
        if (!world.fieldExitTip && !isTutorialGuided(s.save) && !world.fieldIncidents?.active && !s.save.activeMissions?.length) {
            world.fieldExitTip=true;
            s.ui?.pushSensor?.(tr('For a jump, select your destination and charge a buoy. A radar pulse can find hidden buoys.',
                'Wähle dein Sprungziel und lade eine Boje auf. Ein Radarimpuls kann verborgene Bojen aufspüren.'),'info',8000,t('NAV BUOYS'));
        }
    }
    if (!course || course.lane.rim) return;
    const lane=nearbyBuoy(s,field);
    if (lane?.id!==course.lane.id) {
        followBend(s,course);
        return;
    }
    if (world.time<course.departureCheckAt) return;
    const nav=departureIntent(s) ?? LOCATIONS[p.navTargetId], onward=nav && nav.id!==course.lane.field;
    const pos=new Vector3(...p.position);
    const blocked=onward && s.driveObstruction(nav,pos);
    if (blocked && lane && lane.id===course.lane.id) {
        // Do not turn the pilot back to the blocked bearing upon entering
        // the first end cap. Allow the flight to continue down the channel.
        course.departureCheckAt=world.time+.2;
        if (course.extending && distanceSq(p.position,course.path[course.index])>75**2) return;
        const point=clearLaunchPoint(s,lane,nav,pos);
        if (point) {
            course.extending=true;
            course.path=[point];
            course.index=0;
            return;
        }
    }
    handoff(s,course);
    const recovery=Math.ceil(driveRecoveryRemaining(s));
    const jam=s.fieldIncidentJam?.();
    const status=jam ?? (blocked ? blocked.message
        : recovery ? tr('DRIVE RECOVERY · ','ANTRIEB LÄDT · ')+recovery+'s'
        : onward ? tr('BUOY IN RANGE','BOJE IN REICHWEITE') : tr('SET COURSE','KURS WÄHLEN'));
    s.setMonitorStatus(status,2000,blocked || recovery || jam ? 'alert' : 'signal');
}

function handoff(s,course) {
    const destination=departureIntent(s), nav=LOCATIONS[s.save.player.navTargetId];
    s.fieldCourse=undefined;
    if (destination) s.applyTarget(destination);
    else if (nav && nav.id!==course.lane.field) s.applyTarget(s.locationTarget(nav));
    else s.clearTarget();
}
