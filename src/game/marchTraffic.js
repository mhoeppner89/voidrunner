import { Quaternion, Vector3 } from 'three';
import {baseSignatureForVariant,radarGain,combinedRange} from './sensors.js';
import {groupRadio} from './combatRadio.js';
import {fleetRoom} from './fleet.js';
import { LOCATIONS } from './data.js';
import {fitsGate,gateRun,gateWaypoint} from './gateGeometry.js';
import { deliverCargo } from './economy.js';
import { getRoute, SYSTEMS } from './galaxy.js';
import { careerPortId } from './sectorLocations.js';
import { seededRandom } from './random.js';
import { loadCivilianCollider, SHIP_COLLIDERS, SHIP_COLLIDER_EXTENTS, MARCH_HULL_EXTENTS } from './shipCollision.js';
import { NPC_CAPITAL_SCALE, npcShipScaleForVariant } from './render.js';
import { reserveStationDock } from './stationTraffic.js';
import { lighterRoute } from './transferFlight.js';
import { getTransferApproach, settleOnPad, broadsideApproach, stationPatrolStart } from './transferBerths.js';
import { MARCH_HULLS, MARCH_SERVICES, MARCH_TRAFFIC_CAPS, MARCH_TRAFFIC_SYSTEMS } from './marchTrafficData.js';

const forward = new Vector3(0, 0, -1);
export const STAGING_RANGE = 6800;
const workSites = {
    'helios-verge:work-shattered-crown-workface': 'shardbelt',
    'helios-verge:work-carrier-tow-mark': 'mourning-line',
};
const offset = (point, direction, distance) => point.map((n, i) => n + direction[i] * distance);
const distance = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
const unit = v => new Vector3(...v).normalize().toArray();

export function marchTrafficSystem(systemId) {
    return SYSTEMS[systemId]?.trafficModel ? MARCH_TRAFFIC_SYSTEMS[systemId] : undefined;
}

export function stagesMarchTraffic(systemId) {
    return systemId !== 'helios-verge' && Boolean(marchTrafficSystem(systemId));
}

// A service makes calls in the order port, gate departure, gate arrival, ...,
// destination. Each direction has its own clock. A work sortie's return shares
// the outbound departure number and its escort roll.
export function serviceStops(service) {
    if (!service.itinerary.every(stop => marchTrafficSystem(stop.systemId))) return [];
    const stops = [];
    for (let i = 0; i < service.itinerary.length; i++) {
        const stop = service.itinerary[i], previous = service.itinerary[i - 1];
        if (previous && previous.systemId !== stop.systemId) {
            const route = service.routeIds.map(id => getRoute(id)).find(route =>
                route?.systemIds.includes(previous.systemId) && route.systemIds.includes(stop.systemId));
            if (!route || route.kind === 'ungated') return [];
            stops.push(route.endpoints[previous.systemId], route.endpoints[stop.systemId]);
        }
        if (stop.portId) stops.push(careerPortId(stop.portId));
        if (stop.workSiteId) stops.push(workSites[stop.workSiteId] ?? stop.workSiteId);
    }
    return stops;
}

function transferAt(id, hull, patrol, variant) {
    const location = LOCATIONS[id];
    if (!location) return;
    if (location.kind === 'jump-point') {
        // From the gate toward the system. Inbound ships emerge here and
        // departing ships approach the centre of the aperture on this axis.
        const outward = unit(location.position.map(n => -n));
        return {position: location.position, outward};
    }
    if (id === 'shardbelt' || id === 'mourning-line' || id.includes(':work-')) {
        const outward = unit([.3, .86, -.4]);
        return {position: offset(location.position, outward, location.radius + 160), outward};
    }
    if(patrol && location.kind==='station')return stationPatrolStart(location,hull.length);
    const berth = getTransferApproach(location, patrol ? 'capital' : hull.berthClass, hull.length);
    if (patrol && berth) return {position: offset(berth.position, berth.outward, 500 + hull.length), outward: berth.outward};
    if(variant && berth?.rotation && location.berthClasses?.includes(hull.berthClass)){
        const extent=MARCH_HULL_EXTENTS[variant] ?? SHIP_COLLIDER_EXTENTS[variant].map(n=>n*npcShipScaleForVariant(variant));
        return broadsideApproach(berth,variant,hull.berthClass,extent);
    }
    return berth;
}

function sailingPhase(service, seed, period, reverse, index, stops) {
    const offset = seededRandom(seed + ':sailing:' + service.id)() * period;
    return offset + (reverse ? period * .5 : 0) + index * Math.min(75, period * .4 / (stops - 1));
}

function sailingToken(systemId, name, reverse, index, departure) {
    return [systemId,name,reverse?1:0,index,departure].join('/');
}

export function makeTimetable(systemId, seed) {
    const calls = [];
    for (const service of MARCH_SERVICES) {
        if (!service.itinerary.some(stop => stop.systemId === systemId)) continue;
        const stops = serviceStops(service), period = 600 / service.cadence.departuresPerTenMinutes;
        for (const reverse of [false, true]) {
            const route = reverse ? stops.slice().reverse() : stops;
            for (let i = 0; i < route.length; i++) {
                const id = route[i], location = LOCATIONS[id];
                if (location?.systemId !== systemId) continue;
                // The workface visit includes recovery and departure on the
                // same hull. The home port still sees the inbound return leg.
                if (service.cadence.basis === 'round-trip' && reverse && i === 0) continue;
                const hull = MARCH_HULLS[service.hullId], berth = transferAt(id, hull, false, service.hullId);
                // Even at intermediate gates the same ship and escorts are
                // represented. Never invent an extra loading stop at a gate.
                const incoming = i > 0 && LOCATIONS[route[i-1]].systemId === systemId;
                calls.push({service, reverse, id, index:i, incoming, hull, berth, route, period, capital:!!hull.capital,
                    phase:sailingPhase(service,seed,period,reverse,i,route.length),
                    slot:id + '/' + (location.kind === 'jump-point' ? 'gate' : hull.berthClass)});
            }
        }
    }
    for (const [index, watch] of MARCH_TRAFFIC_SYSTEMS[systemId].patrols.entries()) {
        if (!watch.sortiesPerTenMinutes || !watch.formation.length) continue;
        const id = careerPortId(watch.basePortId), period = 600 / watch.sortiesPerTenMinutes;
        const variant = watch.formation[0].hullId;
        const capital = watch.deployment === 'outbound-formation';
        const hull = {length:capital ? 2 * SHIP_COLLIDER_EXTENTS[variant][2] * NPC_CAPITAL_SCALE : 22};
        const berth = transferAt(id, hull, true);
        const key = systemId + '-watch-' + index;
        calls.push({watch, key, capital, id, hull, berth, period, slot:key,
            phase:seededRandom(seed + ':watch:' + key)() * period});
    }
    return calls;
}

// A market served only by crew, mail or specialist equipment takes a
// small stores consignment on one regular inbound sailing.
const marketSupplies = new Map();
const freightMarkets = new Set();
for (const service of MARCH_SERVICES) {
    for (const reverse of [false, true]) {
        const stop = reverse ? service.itinerary[0] : service.itinerary.at(-1);
        const portId = careerPortId(stop.portId);
        if (!LOCATIONS[portId]?.services?.market) continue;
        const manifest = reverse ? service.backhaul : service.outbound;
        if (manifest.some(item => item.commodityId)) freightMarkets.add(portId);
        else if (!marketSupplies.has(portId)) marketSupplies.set(portId, manifest);
    }
}
const storesManifests = new Set([...marketSupplies].filter(([id]) => !freightMarkets.has(id)).map(([,manifest]) => manifest));
export const sailingManifest = entries => storesManifests.has(entries) ? [...entries,{commodityId:'food', plannedUnitsPerDeparture:2}] : entries;

const manifestCargo = (entries, hull) => Object.fromEntries(entries.filter(item => item.commodityId)
    .map(item => [item.commodityId, item.plannedUnitsPerDeparture ?? (hull.berthClass === 'pad' ? 2 : Math.max(3, Math.round(hull.length / 12)))]));

// A raid can break a cargo pod before the pilot follows the convoy through
// the gate. Keep the remaining commodity amounts for that particular sailing.
function cargoInTransit(world,serviceId,reverse,departure,planned) {
    const record = world.freightInTransit?.[serviceId + (reverse ? '/return' : '/outbound')];
    if (record?.departure !== departure) return {...planned};
    return Object.fromEntries(Object.entries(planned).map(([id,count]) => [
        id, Math.min(count, Math.max(0, Math.floor(Number(record.cargo?.[id]) || 0))),
    ]).filter(([,count]) => count > 0));
}

export function checkpointSailingCargo(session,ship) {
    const s = ship.schedule;
    if (!s?.hullId || ship.surrendered || ship.hull <= 0 || s.terminal && !s.returnTo && s.phase !== 'approach') return;
    const world = session.save.world;
    const key = s.serviceId + '/' + s.direction;
    const planned = manifestCargo(s.manifest,MARCH_HULLS[s.hullId]);
    if (Object.keys(planned).some(id => (ship.cargo?.[id] ?? 0) < planned[id])) {
        (world.freightInTransit ??= {})[key] = {departure:s.departure,cargo:{...ship.cargo}};
    } else if (world.freightInTransit?.[key]?.departure <= s.departure) {
        delete world.freightInTransit[key];
    }
}

function fitFor(service) {
    const family = service.hullId.split('-')[0];
    if (family === 'dvergr' || family === 'khepri') return 'prospector';
    if (family === 'hermod') return 'wayfarer';
    return 'mule';
}

function face(ship, direction) {
    const heading = new Vector3(...direction).normalize();
    new Quaternion().setFromUnitVectors(forward, heading).toArray(ship.rotation);
    heading.multiplyScalar(4).toArray(ship.velocity);
}

const gateSpacing = hull => Math.min(115,hull.length/2+60);

function escortPositions(call, departure, pos, outward, gateHeading) {
    const {watch,service,hull} = call;
    const rule = service?.escort;
    const formation = watch?.formation ?? (rule && Math.abs(departure) % rule.everyNthDeparture === 0 ? rule.formation : []);
    const frame = gateHeading && new Quaternion().setFromUnitVectors(forward,new Vector3(...gateHeading));
    const side = new Vector3(...outward).cross(new Vector3(0,1,0)).normalize();
    // A berth on a horizontal deck has a vertical slide axis. Use its
    // transverse direction so both escorts have distinct staging positions.
    if(!side.lengthSq() && call.berth.rotation)side.set(1,0,0).applyQuaternion(call.berth.rotation);
    const result = [];
    for (const [row,entry] of formation.entries()) {
        const count = entry.count - Number(!!watch && row === 0);
        for (let i=0; i<count; i++) {
            const index = result.length;
            const slot = (index%2 ? -1 : 1) * (1 + Math.floor(index/2));
            // Stage gate flights in their actual formation frame, including
            // roll. A world-up offset can put an escort on the opposite wing.
            const position = frame
                ? new Vector3(slot*gateSpacing(hull),10,hull.length/2+90).applyQuaternion(frame).add(new Vector3(...pos)).toArray()
                : new Vector3(...pos).addScaledVector(side,slot * (hull.length/2 + 70))
                    .addScaledVector(new Vector3(...outward),hull.length/2 + 95).toArray();
            result.push({slot,hullId:entry.hullId,position,
                token:sailingToken('escort',service?.id ?? call.key,call.reverse && service?.cadence.basis !== 'round-trip',index,departure)});
        }
    }
    return result;
}

function stagingClear(session, pos, radius) {
    if (distance(pos,session.save.player.position) < radius + 55) return false;
    return session.ships.every(ship => ship.hull <= 0
        || distance(pos,ship.position) > radius + Math.hypot(...session.npcHullExtents(ship)) + 16);
}

export const transferSeconds = 12;
export const transferReleaseDistance = hull => hull.length*.65+55;
export const civilianCruiseSpeed = hull => hull.berthClass === 'pad' ? 65 : 38;

// Local flight geometry for one timetable call, before traffic separation.
export function sailingApproach(call) {
    const {watch, incoming, id, hull, berth} = call;
    const gate = LOCATIONS[id].kind === 'jump-point';
    const target = berth.gate ?? berth.position;
    const range = watch ? 180 : incoming ? 480 + hull.length : gate ? -220 : berth.gate ? 0 : 24;
    const exit = offset(target,berth.outward,watch ? 1500 : 2600);
    const patrolStart = watch && (id === 'keelworks-twinlift-drydock'
        ? offset(LOCATIONS['keelworks:battleship-berth'].position,[0,1,0],650)
        : offset(target,unit([berth.outward[2],.15,-berth.outward[0]]),850));
    return {target, range, exit, patrolStart, visitSeconds:Math.min(135,call.period*.65)};
}

function stageCall(session, call, departure, token, preview) {
    const {watch, service, hull, berth, incoming, id} = call;
    if (!preview && hull.asset && !Object.hasOwn(SHIP_COLLIDERS,service.hullId)) {
        const state = session.marchTraffic;
        if (!state.loading.has(service.hullId)) {
            state.loading.add(service.hullId);
            loadCivilianCollider(service.hullId)
                .then(() => {state.next = 0;})
                .catch(() => {})
                .finally(() => state.loading.delete(service.hullId));
        }
        return 'loading';
    }
    const player = session.save.player.position, zone = LOCATIONS[id];
    const gate = zone.kind === 'jump-point';
    const isPad = !!berth.gate;
    if (gate) {
        const variant=watch?.formation[0].hullId ?? service.hullId;
        const extent=MARCH_HULL_EXTENTS[variant] ?? SHIP_COLLIDER_EXTENTS[variant];
        if (extent && !fitsGate(zone,extent,npcShipScaleForVariant(variant))) return;
    }
    const approach = sailingApproach(call), berthTarget = approach.target;
    let range = approach.range;
    if (distance(offset(berthTarget,berth.outward,range),player) < 240 + hull.length)
        range += Math.sign(range || 1) * (420 + hull.length);
    const pos = offset(berthTarget,berth.outward,range);
    const heading = incoming ? berth.outward.map(n=>-n) : berth.outward;
    const escorts = escortPositions(call,departure,pos,berth.outward,gate && heading).filter(escort => !alreadyCompleted(session,escort.token));
    const combatants = escorts.length + Number(!!watch || call.capital);
    if (combatants && !fleetRoom(session,combatants)) return;
    if (!stagingClear(session,pos,hull.length*.65) || escorts.some(escort => !stagingClear(session,escort.position,22))) return;
    const faction = watch?.factionId ?? service.operatorFactionId;
    if (preview) {
        return {lead:service.hullId, faction, escorts, escortFaction:service.escort?.factionId, capital:call.capital};
    }
    let lead;
    if (watch) {
        const hullId = watch.formation[0].hullId;
        lead = call.capital ? session.spawnCapitalShip(hullId,pos,id)
            : session.spawnShip('patrol',pos,undefined,undefined,undefined,{hullId,faction});
    } else if (hull.capital) {
        const key = 'voyage:' + service.id + (call.reverse ? ':return' : ':outbound');
        lead = session.spawnTrafficCapital(service.hullId,pos,{key,departure},undefined,gate);
        if (lead) lead.name = service.name;
    } else {
        const hullId = hull.asset ? fitFor(service) : service.hullId;
        lead = session.spawnShip(service.hullId.startsWith('dvergr') ? 'miner' : 'trader',pos,undefined,
            service.name,undefined,{hullId,faction,placed:gate});
        if (hull.asset) {
            lead.variant = service.hullId;
            lead.speed = civilianCruiseSpeed(hull);
            lead.afterburnSpeed = lead.speed;
            lead.turnRate = Math.min(1.3, 17 / hull.length);
            lead.combatFit.stats = {...lead.combatFit.stats, maxSpeed:lead.speed,
                afterburnSpeed:lead.speed, angularAcceleration:lead.turnRate};
        }
    }
    if (!lead) return;
    const manifest = watch ? [] : sailingManifest(call.reverse ? service.backhaul : service.outbound);
    const name = service?.id ?? call.key;
    const destination = approach.exit;
    const schedule = {serviceId:name,departure,direction:call.reverse?'return':'outbound',
        targetId:id, route:call.route, destinationId:call.route?.at(-1), manifest, slot:call.slot, token, berth,
        patrol:!!watch, phase:watch ? 'sweep' : incoming ? 'approach' : 'depart', exit:destination,
        terminal:incoming && call.index === call.route?.length - 1, hullId:service?.hullId,
        incoming, isPad, gate, visitUntil:session.save.world.time + approach.visitSeconds,
        airspace:watch?.airspace, escorted:escorts.length > 0};
    if (service?.cadence.basis === 'round-trip' && !call.reverse) schedule.roundTrip = true;
    if (incoming && schedule.roundTrip) {
        schedule.returnManifest = sailingManifest(service.backhaul);
        schedule.returnTo = call.route[0];
    }
    lead.schedule = schedule;
    lead.scheduleGroup = lead.id;
    lead.stationTraffic = id;
    lead.task = {kind:'scheduled'};
    lead.destination = watch || !incoming ? destination : berthTarget;
    if (watch) lead.destination = approach.patrolStart;
    else lead.cargo = cargoInTransit(session.save.world,name,call.reverse,departure,manifestCargo(manifest,hull));
    if (gate && incoming) schedule.run = gateRun(zone,pos,true);
    face(lead, heading);
    if(berth.facing){
        schedule.releaseDistance=transferReleaseDistance(hull);
        for(let i=0;i<4;i++)lead.rotation[i]=berth.facing[i];
    }
    if (isPad && !incoming && !watch && range === 0)
        reserveStationDock(session,lead,id,true);
    const patrol = watch && lead.hostile ? [lead] : undefined;
    for (const {slot,hullId,position,token:escortToken} of escorts) {
        const escort = session.spawnShip('patrol',position,undefined,undefined,undefined,
            {hullId,faction:watch?.factionId ?? service.escort.factionId,placed:gate});
        Object.assign(escort,{convoyLeader:lead,formationSlot:slot,formationTrail:hull.length/2 + 90,
            formationSpacing:gate ? gateSpacing(hull) : hull.length/2 + 60,formationPoint:[...pos],scheduleGroup:lead.id,escortToken});
        face(escort,gate ? heading : berth.outward);
        if (escort.hostile) patrol?.push(escort);
    }
    if (patrol?.length > 1) groupRadio(patrol);
    return lead;
}

// One shuttle per nearby port, included in the existing civilian budget.
// Start at a physical dock, and wait if a pilot or another ship is there.
export function stageLighter(session,port) {
    if(session.ships.some(s=>s.hull>0 && s.lighter && s.stationTraffic===port.id))return;
    if(session.lighterLoading?.has(port.id))return 'loading';
    if((session.lighterRetry?.get(port.id)??0)>session.save.world.time)return;
    const route=lighterRoute(port);
    if(distance(session.save.player.position,route.points[0])>STAGING_RANGE)return;
    session.lighterRetry??=new Map();
    if(!Object.hasOwn(SHIP_COLLIDERS,'lighter')){
        (session.lighterLoading??=new Set()).add(port.id);
        loadCivilianCollider('lighter')
            .then(()=>{if(session.marchTraffic)session.marchTraffic.next=0;})
            .catch(()=>session.lighterRetry.set(port.id,session.save.world.time+20))
            .finally(()=>session.lighterLoading.delete(port.id));
        return 'loading';
    }
    session.lighterRetry.set(port.id,session.save.world.time+4);
    const last=route.points.length-1;
    const next=stagingClear(session,route.points[0],12)?1:stagingClear(session,route.points[last],12)?last-1:0;
    if(!next)return;
    const start=route.points[next===1?0:last];
    const ship=session.spawnShip('trader',start,undefined,'LS-04 · '+port.shortName,undefined,
        {hullId:'wayfarer',faction:port.faction,placed:true,convoy:false});
    if(!ship)return;
    Object.assign(ship,{variant:'lighter',stationTraffic:port.id,task:{kind:'lighter'},speed:68,afterburnSpeed:68,turnRate:1.28,
        lighter:{...route,next,direction:next===1?1:-1,wait:2},destination:route.points[next]});
    session.lighterRetry.set(port.id,session.save.world.time+90);
    ship.velocity.fill(0);
    for(let i=0;i<4;i++)ship.rotation[i]=(next===1?route.down:route.up)[i];
    return ship;
}

// Helios keeps its scripted lanes. The local spawner can spend one of its
// available station slots on a scheduled ferry or frigate at this port.
// A booked passenger liner or capital takes the first departure slot in
// Helios. Predict only models for that visit. Use the same timetable, berth,
// capacity and clearance checks without advancing the clock or spawning ships.
export function forecastLocalSailing(session, localPortId, at) {
    if (!localPortId || session.save.player.systemId!=='helios-verge') return;
    return selectSailings(session, localPortId, at, true);
}
// A gate has one shared lane. Ask for the same winning call the arrival
// would stage, without using the origin's ships, timetable or pilot counters.
export function forecastGateSailing(world, exit, at) {
    if (exit?.kind !== 'jump-point' || !stagesMarchTraffic(exit.systemId)) return;
    const arrival = {save:{world, player:{systemId:exit.systemId, position:exit.position}}, ships:[]};
    return selectSailings(arrival, exit.id, at, true);
}
export function stageMarchTraffic(session, localPortId) {
    return selectSailings(session, localPortId, session.save.world.time, false);
}
// Carry only the route geometry and seeded phases across a gate. Recheck
// the live time, occupied berths, active ships and completed calls on arrival.
const approachTimetables = new WeakMap();
function sailingCalls(world, systemId, gatePreview) {
    const prepared = approachTimetables.get(world);
    if (prepared?.systemId === systemId && prepared.seed === world.seed) {
        if (!gatePreview) approachTimetables.delete(world);
        return prepared.calls;
    }
    const calls = makeTimetable(systemId, world.seed);
    if (gatePreview) approachTimetables.set(world, {systemId, seed:world.seed, calls});
    return calls;
}
function selectSailings(session, localPortId, at, preview) {
    const {player,world} = session.save, systemId = player.systemId;
    const gatePreview = preview && LOCATIONS[localPortId]?.kind === 'jump-point';
    if (!stagesMarchTraffic(systemId) && !(systemId === 'helios-verge' && localPortId)) return;
    let state = session.marchTraffic;
    if (state?.systemId !== systemId) state = {
        systemId, calls:sailingCalls(world,systemId,gatePreview), last:new Map(), loading:new Set(), next:0,
    };
    if (!preview) session.marchTraffic = state;
    if (state.next > at) return !preview && localPortId && state.loading.size > 0;
    if (!preview) state.next = at + 4;
    if (!localPortId) session.updateStationTraffic?.(true);
    const caps = MARCH_TRAFFIC_CAPS[MARCH_TRAFFIC_SYSTEMS[systemId].density];
    const active = session.ships.filter(ship => ship.schedule && ship.hull > 0);
    const occupied = new Set(active.filter(ship => ship.stationDock || ship.stationQueue || ship.schedule.phase !== 'depart'
        // An arrival stages up to about 1,200 units out when the pilot is
        // near its lane. Let the departing hull pass that entry point first.
        || distance(ship.position,ship.schedule.berth.gate ?? ship.schedule.berth.position) < 1400)
        .map(ship=>ship.schedule.slot));
    let patrols = active.filter(ship=>ship.schedule.patrol).length, civilians = active.length-patrols;
    let capital = session.ships.some(ship=>ship.capitalClass && ship.hull>0);
    for(const ship of session.ships)if(ship.lighter && ship.hull>0)civilians++;
    if (!localPortId) for(const id of session.currentDockLocationIds?.()??[]){
        const port=LOCATIONS[id];
        if(port.kind!=='planet'||!port.berthClasses)continue;
        if(civilians<caps.civilian && stageLighter(session,port))civilians++;
    }
    const due = [];
    // Reuse the timetable and approach geometry for a distant return.
    // No collision hull, pilot or mesh until the usual staging boundary.
    const gain=preview ? 0 : radarGain(session.playerStats?.());
    if(!preview)state.distant=undefined;
    for (const call of state.calls) {
        if (localPortId && call.id !== localPortId) continue;
        if (gatePreview ? !call.service : localPortId && !['passenger','capital'].includes(call.hull.berthClass)) continue;
        if (!call.berth || occupied.has(call.slot)) continue;
        const reach = distance(player.position,call.berth.gate ?? call.berth.position);
        if (reach > STAGING_RANGE && (localPortId || !call.capital && !call.watch)) continue;
        const departure = Math.floor((at - call.phase) / call.period);
        const age = at - (call.phase + departure * call.period);
        // A rare rotation occupies the airspace only during its actual sortie.
        // Ordinary vessels can already be on their leg when the pilot arrives.
        if (((localPortId && !gatePreview) || call.watch || call.capital || call.period > 1200) && age > Math.min(150,call.period * .7)) continue;
        if (state.last.get(call) === departure) continue;
        const token = sailingToken(systemId,call.service?.id ?? call.key,call.reverse,call.index??0,departure);
        if (alreadyCompleted(session,token)) continue;
        due.push({call,departure,token,reach,rank:reach + age / call.period * 1800});
    }
    due.sort((a,b)=>a.rank-b.rank);
    for (const {call,departure,token,reach} of due) {
        if (occupied.has(call.slot) || (call.watch ? patrols>=caps.patrol : civilians>=caps.civilian) || (call.capital && capital)) continue;
        if(reach>STAGING_RANGE){
            if(state.distant)continue;
            const approach=sailingApproach(call);
            const position=offset(approach.target,call.berth.outward,approach.range);
            let sum=0,largest=0;
            for(const h of call.watch?.formation ?? [call.service]){
                const range=2*baseSignatureForVariant(h.hullId);
                sum+=range*(h.count??1);
                largest=Math.max(largest,range);
            }
            const signature=combinedRange(sum,largest);
            if(distance(player.position,position)<=signature*gain)state.distant={position,signature};
            continue;
        }
        if (preview) {
            const sailing=stageCall(session,call,departure,token,true);
            if (sailing) return sailing;
            continue;
        }
        const originalCount = session.ships.length;
        let staged;
        try {
            staged = stageCall(session,call,departure,token);
        } catch (error) {
            session.ships.splice(originalCount);
            console.error('Unable to stage scheduled flight', token, error);
            state.last.set(call,departure);
            continue;
        }
        if (!staged) continue;
        occupied.add(call.slot);
        if (staged !== 'loading') state.last.set(call,departure);
        if (localPortId) return true;
        if (call.watch) patrols++; else civilians++;
        if (call.capital) capital = true;
    }
}

function endCall(session,ship) {
    session.checkpointCorvette(ship);
    finishCall(session,ship.schedule.token);
    for (const member of session.ships) if (member === ship || member.convoyLeader === ship && !member.captured && !member.surrendered) {
        // A trailing escort finishes its own pass instead of vanishing
        // short of the gate when the freighter crosses.
        if (member !== ship && ship.schedule.run) {
            member.escortRun = gateRun(LOCATIONS[ship.schedule.targetId],member.position,true);
            continue;
        }
        session.renderer?.spawnHyperdriveStreak?.(member.position,member.velocity,0xa8dce4, member.id);
        member.hull = -1;
    }
}
// Keep the last completed sailing for each call. A rare rotation can stay
// current for hours while hundreds of faster consignments complete elsewhere.
function sailingHistory(session) {
    if (!session.completedSailings) {
        const history = session.save.world.marchTrafficCalls ??= [];
        session.completedSailings = new Map();
        for (const [index,token] of history.entries())
            session.completedSailings.set(token.slice(0,token.lastIndexOf('/')),index);
    }
    return session.completedSailings;
}
function alreadyCompleted(session, token) {
    if (!session.save.world.marchTrafficCalls?.length) return false;
    const split = token.lastIndexOf('/');
    const index = sailingHistory(session).get(token.slice(0,split));
    if (index === undefined) return false;
    const previous = session.save.world.marchTrafficCalls[index];
    return Number(previous.slice(split+1)) >= Number(token.slice(split+1));
}
function finishCall(session, token, targetId, cargo) {
    if (alreadyCompleted(session,token)) return;
    const world = session.save.world;
    if (targetId) deliverCargo(world.market,targetId,cargo,world.seed,world.economyClock, world);
    const key = token.slice(0,token.lastIndexOf('/'));
    const history = sailingHistory(session);
    const index = history.get(key) ?? world.marchTrafficCalls.length;
    world.marchTrafficCalls[index] = token;
    history.set(key,index);
}

// Surrender or destruction ends this sailing before its other gate and market
// calls. Losing an escort removes only that formation slot from later calls.
export function cancelScheduledSailing(session, ship) {
    if (ship.escortToken) finishCall(session,ship.escortToken);
    const call = ship.schedule;
    if (!call) return;
    finishCall(session,call.token);
    if (!call.route) return;
    const reverse = call.direction === 'return';
    const close = (route,returning) => {
        for (const [index,id] of route.entries())
            finishCall(session,sailingToken(LOCATIONS[id].systemId,call.serviceId,returning,index,call.departure));
    };
    close(call.route,reverse && !call.returnTo);
    if (call.roundTrip) close(call.route.slice().reverse(),true);
}

// Unloaded markets receive the same consignments on the active simulation
// clock. A pilot arriving later cannot unload that particular consignment again.
export function settleUnloadedMarchFreight(session) {
    const {world,player} = session.save;
    if (!session.marchFreightCalendar) {
        session.marchFreightCalendar = [];
        for (const service of MARCH_SERVICES) {
            const stops = serviceStops(service), period = 600 / service.cadence.departuresPerTenMinutes;
            if (!stops.length) continue;
            for (const reverse of [false,true]) {
                const targetId = reverse ? stops[0] : stops.at(-1), systemId = LOCATIONS[targetId]?.systemId;
                if (!marchTrafficSystem(systemId)) continue;
                const cargo = manifestCargo(sailingManifest(reverse ? service.backhaul : service.outbound), MARCH_HULLS[service.hullId]);
                if (!world.market?.[targetId] || !Object.keys(cargo).length) continue;
                const index = stops.length - 1, phase = sailingPhase(service,world.seed,period,reverse,index,stops.length);
                const approach = transferAt(targetId,MARCH_HULLS[service.hullId],false,service.hullId);
                session.marchFreightCalendar.push({targetId,systemId,cargo,name:service.id,index,phase,period,reverse,
                    approach:approach.gate ?? approach.position});
            }
        }
    }
    for (const call of session.marchFreightCalendar) {
        const departure = Math.floor((world.time - call.phase) / call.period);
        const arrival = call.phase + departure * call.period;
        if (arrival <= 0 || (arrival <= world.time - 45 && call.pending !== departure)) continue;
        if (stagesMarchTraffic(call.systemId) && call.systemId === player.systemId && distance(player.position,call.approach) <= STAGING_RANGE) {
            call.pending = departure;
            continue;
        }
        const token = sailingToken(call.systemId,call.name,call.reverse,call.index,departure);
        if (call.systemId === player.systemId && session.ships.some(ship => ship.hull > 0 && ship.schedule?.token === token)) {
            call.pending = departure;
            continue;
        }
        finishCall(session,token,call.targetId,cargoInTransit(world,call.name,call.reverse,departure,call.cargo));
        call.pending = undefined;
    }
}

export function tickMarchTraffic(session,ship) {
    const s = ship.schedule, now = session.save.world.time;
    if (s.phase === 'sweep') {
        if (now > s.visitUntil) {s.phase='depart';ship.destination=s.exit;}
        else if (!ship.destination || distance(ship.position,ship.destination)<75)
            ship.destination = ship.destination === s.berth.position ? s.exit : s.berth.position;
        return;
    }
    if (s.phase === 'transfer') {
        // Swing the bow out during the scheduled handover, before engaging
        // thrust. Long tankers cannot reverse inside a station approach.
        const turn = session.tmpQ.fromArray(ship.rotation);
        const heading = session.tmpQ2.setFromUnitVectors(forward,session.tmpD.fromArray(s.berth.outward));
        if(!s.berth.facing)turn.rotateTowards(heading, Math.PI / (12 * 60)).toArray(ship.rotation);
        if (now >= s.until) {
            s.phase='depart';
            ship.destination=s.exit;
            if (s.returnManifest) {
                s.manifest=s.returnManifest;
                s.direction='return';
                s.destinationId=s.returnTo;
                ship.cargo=manifestCargo(s.manifest,MARCH_HULLS[s.hullId]);
            }
        }
        return;
    }
    if (s.phase === 'depart') {
        ship.destination = s.exit;
        if (distance(ship.position,s.exit)<80) endCall(session,ship);
        return;
    }
    if (s.run) {
        ship.destination = gateWaypoint(s.run,LOCATIONS[s.targetId],ship.position);
        if (!ship.destination) endCall(session,ship);
        return;
    }
    ship.destination = s.berth.gate ?? s.berth.position;
    if (s.isPad && ship.stationDockCompleted !== s.targetId) {
        if (ship.stationQueue === s.targetId || distance(ship.position,s.berth.gate)<70) reserveStationDock(session,ship,s.targetId);
        return;
    }
    // Dockside cranes and hoses have reach along their exterior lane.
    // Begin the handover before a long hull overshoots the coupling and
    // attempts a full turn beside the station.
    if (s.berth.surfacePad || s.berth.facing) {
        if (!settleOnPad(ship,s.berth.position)) return;
    } else if (!s.isPad) {
        const capture = Math.max(30,(MARCH_HULLS[s.hullId]?.length ?? 0) * .85);
        if (distance(ship.position,s.berth.position) > capture) return;
    }
    if (s.terminal) {
        finishCall(session,s.token,s.targetId,ship.cargo);
        ship.cargo = {};
    }
    if (s.isPad) {s.phase='depart';ship.destination=s.exit;return;}
    s.phase='transfer';
    s.until=now + transferSeconds;
    ship.velocity.fill(0);
    ship.destination=ship.position.slice();
}
