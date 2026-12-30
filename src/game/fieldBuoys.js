// A buoy solves a local jump, not the ship's heading or the route through
// solid matter. All clocks run on the simulation so pausing or reloading a
// career cannot extend the window.
import {Vector3} from 'three';
import {getLanguage,t} from './i18n.js';
import {LOCATIONS} from './data.js';
import {expeditionSite} from './locationTargets.js';
import {isTutorialGuided} from './tutorialCampaign.js';
import {fieldLanes,laneDistance,BUOY_CHARGE,BUOY_WINDOW,FIELD_FRINGE} from './fieldLanes.js';
import {distanceSq} from './sensors.js';

const tr=(en,de)=>getLanguage()==='de'?de:en;
export const KEELWARD='helios-verge--keelward-point';
const WRECKS='mourning-line';
export const interferenceRadius=id=>LOCATIONS[id].radius+FIELD_FRINGE;
export function fieldEnabled(s,id=s.activeInstanceId) {
    if (!expeditionSite(id) || s.arena || s.squad || s.activeRace || s.save.player.raceReturn ||
        s.save.player.dockedAt || LOCATIONS[id].systemId!==s.save.player.systemId) return false;
    const c=s.save.story?.ch1;
    return !isTutorialGuided(s.save) && !(id===WRECKS && (c?.step===5 || c?.step===6 || c?.step===7 && !c.briefed));
}

// Loading the outer reaches is separate from imposing interference. A ship
// leaving a neighbouring port or crossing on an unrelated jump is unaffected.
// Once inside, even a vertical departure must clear the full sphere.
export function voyageSite(s,position=s.save.player.position) {
    const id=s.save.world?.fieldVoyage?.field;
    if (id && fieldEnabled(s,id) && distanceSq(position,LOCATIONS[id].position)<interferenceRadius(id)**2) return id;
}
export function localField(s) {
    return voyageSite(s) ?? (fieldEnabled(s) && distanceSq(s.save.player.position,LOCATIONS[s.activeInstanceId].position)<
        LOCATIONS[s.activeInstanceId].radius**2 ? s.activeInstanceId : undefined);
}

export function remainingDistance(s,id=localField(s)) {
    return id ? interferenceRadius(id)-Math.sqrt(distanceSq(s.save.player.position,LOCATIONS[id].position)) : 0;
}

// Pick the surveyed entrance facing the inbound route. A dark service
// mast is deliberately never used for an unsolicited drop.
export function entryBuoy(id,from) {
    let best,nearest=Infinity;
    for (const lane of fieldLanes(id)) {
        if (lane.secluded) continue;
        const d=distanceSq(from,lane.arrival);
        if (d<nearest) {nearest=d; best=lane;}
    }
    return best;
}
const inbound=new Map();
export function buoyApproach(s,nav,from=s.save.player.position) {
    if (!nav || nav.buoyDrop || nav.kind==='waypoint') return nav;
    const id=nav.id===KEELWARD ? WRECKS : nav.id;
    if (!fieldEnabled(s,id) || localField(s)===id) return nav;
    const lane=entryBuoy(id,from);
    if (!lane) return nav;
    const key=nav.id+'/'+lane.id;
    if (!inbound.has(key)) inbound.set(key,{...nav,buoyDrop:id,buoyId:lane.id,
        surfaceArrival:lane.arrival,surfaceNormal:lane.axis});
    return inbound.get(key);
}

export function nearbyBuoy(s,id=localField(s)) {
    for (const lane of fieldLanes(id)) {
        if (laneDistance(s.save.player.position,lane)===0) return lane;
    }
}
export function liveCharge(s) {
    const v=s.save.world.fieldVoyage, q=v?.charge, now=s.save.world.time;
    if (!q || !(q.until>now) || q.until>now+BUOY_CHARGE+BUOY_WINDOW+.01 ||
        q.until!==q.readyAt+BUOY_WINDOW || !fieldLanes(v.field).some(l=>l.id===q.id)) return;
    return q;
}
export function chargedBuoy(s,id=localField(s)) {
    const q=liveCharge(s);
    if (!q || s.save.world.time<q.readyAt) return;
    const lane=fieldLanes(id).find(l=>l.id===q.id);
    // A little room to turn or evade incoming fire. This is measured
    // from the channel rather than an arbitrary point on the antenna.
    if (lane && laneDistance(s.save.player.position,lane)<=260) return lane;
}

function announce(s,lane) {
    // The emission is at the buoy, not the ship. Only an uncommitted pilot
    // with an unobstructed view of the transmitter hears the request.
    const source=lane.marks[0].position, range=lane.secluded ? 1150 : 3600;
    const from=new Vector3(...source), to=new Vector3();
    for (const h of s.ships) {
        if (!h.hostile || h.faction!=='pirates' || h.hull<=0 || h.fleeing || h.surrendered || h.holdFire ||
            h.missionId || h.fleetId || h.storyRole || h.rival || h.capitalClass || h.distressActor ||
            h.jumpPursuit || h.fieldIncident || h.mug || h.targetId && h.targetId!=='player' ||
            distanceSq(source,h.position)>range**2 || s.shipTracksPlayer(h)) continue;
        to.fromArray(h.position);
        // Trace from just outside the beacon's own hull.
        from.fromArray(source).lerp(to,Math.min(1,38/Math.max(1,from.distanceTo(to))));
        if (s.lineBlocked(from,to,h.id)) continue;
        h.shouldWait=false;
        s.beginSearch(h,lane.arrival,'hostile');
    }
}

export function startCharge(s,lane) {
    const w=s.save.world;
    if (w.fieldVoyage?.field!==lane.field) w.fieldVoyage={field:lane.field};
    const readyAt=w.time+BUOY_CHARGE;
    w.fieldVoyage.charge={id:lane.id,readyAt,until:readyAt+BUOY_WINDOW};
    s.audio.play('gateArm');
    announce(s,lane);
    s.setMonitorStatus(lane.secluded ? tr('SHORT-RANGE SIGNAL','NAHFUNKSIGNAL') :
        tr('BUOY TRANSMITTING','BOJE SENDET'),2200,'signal');
}

export function tickVoyage(s) {
    const {world,player}=s.save;
    if (s.arena || !world.fieldVoyage && !expeditionSite(s.activeInstanceId)) return;
    if (world.fieldVoyage && !voyageSite(s)) {
        const clear=fieldEnabled(s,world.fieldVoyage.field) && !s.autopilot;
        delete world.fieldVoyage;
        if (clear) {
            s.audio.play('scan',.55);
            s.setMonitorStatus(tr('CLEAR OF INTERFERENCE','STÖRFELD VERLASSEN'),2500,'reward');
        }
    }
    if (s.autopilot) return;
    const id=localField(s);
    if (!id) return;
    if (id===WRECKS && !world.visitedMourning) world.visitedMourning=true;
    const trip=world.fieldVoyage??={field:id};
    if (trip.charge) {
        const charge=liveCharge(s);
        if (!charge) {
            delete trip.charge;
            s.audio.play('deny',.45);
            s.setMonitorStatus(tr('WINDOW CLOSED · RECHARGE','FENSTER ZU · NEU LADEN'),2600);
        } else if (charge.readyAt<=world.time && !charge.announced) {
            charge.announced=true;
            s.audio.play('scan',.75);
            const present=chargedBuoy(s,id);
            s.setMonitorStatus(present ? tr('BUOY READY','BOJE BEREIT')
                : tr('RETURN TO THE BUOY','ZURÜCK ZUR BOJE'),2200,present ? 'reward' : 'signal');
        }
    }
    if (!trip.outward && distanceSq(player.position,LOCATIONS[id].position)>(LOCATIONS[id].radius+250)**2) {
        trip.outward=true;
        s.ui?.pushSensor?.(tr('Sparse cover ahead. Patrols can see you farther out here.',
            'Kaum noch Deckung. Patrouillen können dich hier früher orten.'),'warning',5800,t('SPARSE COVER'));
    }
    return id;
}
