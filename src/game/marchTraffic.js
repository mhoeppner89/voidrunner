import { Quaternion, Vector3 } from 'three';
import { LOCATIONS } from './data.js';
import { deliverCargo } from './economy.js';
import { getRoute } from './galaxy.js';
import { marchPortId } from './heliosMarch.js';
import { seededRandom } from './random.js';
import { loadMarchColliders, marchCollidersReady } from './shipCollision.js';
import { reserveStationDock } from './stationTraffic.js';
import { getTransferApproach } from './transferBerths.js';
import { MARCH_HULLS, MARCH_SERVICES, MARCH_TRAFFIC_CAPS, MARCH_TRAFFIC_SYSTEMS } from './marchTrafficData.js';

const forward = new Vector3(0, 0, -1);
const STAGING_RANGE = 6800;
const SAILING_HISTORY = 128;
const workSites = {
    'helios-verge:work-shattered-crown-workface': 'shardbelt',
    'helios-verge:work-carrier-tow-mark': 'mourning-line',
    'kestrel-gap:work-cleft-recovery-mark': 'kestrel-gap:work-cleft-recovery-mark',
};
const offset = (point, direction, distance) => point.map((n, i) => n + direction[i] * distance);
const distance = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
const unit = v => new Vector3(...v).normalize().toArray();

export function marchTrafficSystem(systemId) {
    return MARCH_TRAFFIC_SYSTEMS[systemId];
}

// A service makes calls in the order port, gate departure, gate arrival, ...,
// destination. Each direction has its own clock. A work sortie's return shares
// the outbound departure number and its escort roll.
function serviceStops(service) {
    const stops = [];
    for (let i = 0; i < service.itinerary.length; i++) {
        const stop = service.itinerary[i], previous = service.itinerary[i - 1];
        if (previous && previous.systemId !== stop.systemId) {
            const route = service.routeIds.map(id => getRoute(id)).find(route =>
                route?.systemIds.includes(previous.systemId) && route.systemIds.includes(stop.systemId));
            if (!route || route.kind === 'ungated') return [];
            stops.push(route.endpoints[previous.systemId], route.endpoints[stop.systemId]);
        }
        if (stop.portId) stops.push(marchPortId(stop.portId));
        if (stop.workSiteId) stops.push(workSites[stop.workSiteId]);
    }
    return stops;
}

function transferAt(id, hull, patrol) {
    const location = LOCATIONS[id];
    if (!location) return;
    if (location.kind === 'jump-point') {
        // From the gate toward the system. Inbound ships emerge here and
        // departing ships approach the centre of the aperture on this axis.
        const outward = unit(location.position.map(n => -n));
        return {position: location.position, outward};
    }
    if (id === 'shardbelt' || id === 'mourning-line' || id === workSites['kestrel-gap:work-cleft-recovery-mark']) {
        const outward = unit([.3, .86, -.4]);
        return {position: offset(location.position, outward, location.radius + 160), outward};
    }
    const berth = getTransferApproach(location, patrol ? 'capital' : hull.berthClass, hull.length);
    if (patrol && berth) return {position: offset(berth.position, berth.outward, 500 + hull.length), outward: berth.outward};
    return berth;
}

function sailingPhase(service, seed, period, reverse, index, stops) {
    const offset = seededRandom(seed + ':sailing:' + service.id)() * period;
    return offset + (reverse ? period * .5 : 0) + index * Math.min(75, period * .4 / (stops - 1));
}

function sailingToken(systemId, name, reverse, index, departure) {
    return [systemId,name,reverse?1:0,index,departure].join('/');
}

function makeTimetable(systemId, seed) {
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
                const hull = MARCH_HULLS[service.hullId], berth = transferAt(id, hull);
                // Even at intermediate gates the same ship and escorts are
                // represented. Never invent an extra loading stop at a gate.
                const incoming = i > 0 && LOCATIONS[route[i-1]].systemId === systemId;
                calls.push({service, reverse, id, index:i, incoming, hull, berth, route, period,
                    phase:sailingPhase(service,seed,period,reverse,i,route.length),
                    slot:id + '/' + (location.kind === 'jump-point' ? 'gate' : hull.berthClass)});
            }
        }
    }
    for (const [index, watch] of MARCH_TRAFFIC_SYSTEMS[systemId].patrols.entries()) {
        if (!watch.sortiesPerTenMinutes || !watch.formation.length) continue;
        const id = marchPortId(watch.basePortId), period = 600 / watch.sortiesPerTenMinutes;
        const variant = watch.formation[0].hullId;
        const capital = ['picket','concord-frigate'].includes(variant);
        const hull = {length:variant === 'concord-frigate' ? 215 : capital ? 48 : 22};
        const berth = transferAt(id, hull, true);
        const key = systemId + '-watch-' + index;
        calls.push({watch, key, capital, id, hull, berth, period, slot:key,
            phase:seededRandom(seed + ':watch:' + key)() * period});
    }
    return calls;
}

const manifestCargo = (entries, hull) => Object.fromEntries(entries.filter(item => item.commodityId)
    .map(item => [item.commodityId, item.plannedUnitsPerDeparture ?? (hull.berthClass === 'pad' ? 2 : Math.max(3, Math.round(hull.length / 12)))]));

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

function addEscort(session, lead, hullId, faction, index, pos, outward, length) {
    const slot = index % 2 === 0 ? 1 + Math.floor(index / 2) : -1 - Math.floor(index / 2);
    const side = new Vector3(...outward).cross(new Vector3(0, 1, 0)).normalize();
    const origin = new Vector3(...pos).addScaledVector(side,slot * (length / 2 + 70))
        .addScaledVector(new Vector3(...outward),length / 2 + 95);
    const escort = session.spawnShip('patrol',origin.toArray(),undefined,undefined,undefined,{hullId,faction});
    Object.assign(escort,{convoyLeader:lead,formationSlot:slot,formationTrail:length / 2 + 90,
        formationSpacing:length / 2 + 60,formationPoint:[...pos],scheduleGroup:lead.id});
    face(escort, outward);
}

function stageCall(session, call, departure, token) {
    const {watch, service, hull, berth, incoming, id} = call;
    if (hull.asset && !marchCollidersReady()) {
        const state = session.marchTraffic;
        if (!state.loading) state.loading = loadMarchColliders()
            .then(() => {state.next = 0;})
            .catch(() => {})
            .finally(() => {state.loading = undefined;});
        return;
    }
    const player = session.save.player.position, zone = LOCATIONS[id];
    const gate = zone.kind === 'jump-point';
    const isPad = !!berth.gate;
    const berthTarget = berth.gate ?? berth.position;
    let range = watch ? 180 : incoming ? 480 + hull.length : gate ? 220 : isPad ? 0 : 24;
    if (distance(offset(berthTarget,berth.outward,range),player) < 240 + hull.length)
        range += 420 + hull.length;
    const pos = offset(berthTarget,berth.outward,range);
    if (session.ships.some(ship => ship.hull > 0 && distance(pos,ship.position) < hull.length / 2 + 65)) return;
    const faction = watch?.factionId ?? service.operatorFactionId;
    let lead;
    if (watch) {
        const hullId = watch.formation[0].hullId;
        lead = call.capital ? session.spawnCapitalShip(hullId,pos,id)
            : session.spawnShip('patrol',pos,undefined,undefined,undefined,{hullId,faction});
    } else {
        const hullId = hull.asset ? fitFor(service) : service.hullId;
        lead = session.spawnShip(service.hullId.startsWith('dvergr') ? 'miner' : 'trader',pos,undefined,
            service.name,undefined,{hullId,faction});
        if (hull.asset) {
            lead.variant = service.hullId;
            lead.speed = hull.berthClass === 'pad' ? 65 : 38;
            lead.afterburnSpeed = lead.speed;
            lead.turnRate = Math.min(1.3, 17 / hull.length);
            lead.combatFit.stats = {...lead.combatFit.stats, maxSpeed:lead.speed,
                afterburnSpeed:lead.speed, angularAcceleration:lead.turnRate};
        }
    }
    if (!lead) return;
    const manifest = watch ? [] : call.reverse ? service.backhaul : service.outbound;
    const name = service?.id ?? call.key;
    const destination = offset(berthTarget,berth.outward,watch ? 1500 : 2600);
    const schedule = {serviceId:name,departure,direction:call.reverse?'return':'outbound',
        targetId:id, destinationId:call.route?.at(-1), manifest, slot:call.slot, token, berth,
        patrol:!!watch, phase:watch ? 'sweep' : incoming ? 'approach' : 'depart', exit:destination,
        incoming, isPad, gate, visitUntil:session.save.world.time + Math.min(135,call.period*.65),
        airspace:watch?.airspace};
    if (incoming && service?.cadence.basis === 'round-trip' && !call.reverse) {
        schedule.returnManifest = service.backhaul;
        schedule.returnTo = call.route[0];
    }
    lead.schedule = schedule;
    lead.scheduleGroup = lead.id;
    lead.stationTraffic = id;
    lead.task = {kind:'scheduled'};
    lead.destination = watch || !incoming ? destination : berthTarget;
    if (watch) lead.destination = offset(berthTarget,unit([berth.outward[2],.15,-berth.outward[0]]),850);
    else lead.cargo = manifestCargo(manifest,hull);
    face(lead, incoming ? berth.outward.map(n=>-n) : berth.outward);
    if (isPad && !incoming && !watch && range === 0)
        reserveStationDock(session,lead,id,true);
    let formation = watch?.formation;
    const rule = service?.escort;
    if (rule && (Math.abs(departure) % rule.everyNthDeparture === 0)) formation = rule.formation;
    let index = 0;
    for (const [row, entry] of (formation ?? []).entries()) {
        const count = entry.count - Number(!!watch && row === 0);
        for (let i=0;i<count;i++) addEscort(session,lead,entry.hullId,watch?.factionId ?? rule.factionId,index++,pos,berth.outward,hull.length);
    }
    return lead;
}

export function stageMarchTraffic(session) {
    const {player,world} = session.save, systemId = player.systemId;
    if (!marchTrafficSystem(systemId)) return;
    let state = session.marchTraffic;
    if (state?.systemId !== systemId) state = session.marchTraffic = {
        systemId, calls:makeTimetable(systemId,world.seed), last:new Map(), next:0,
    };
    if (state.next > world.time) return;
    state.next = world.time + 4;
    const caps = MARCH_TRAFFIC_CAPS[MARCH_TRAFFIC_SYSTEMS[systemId].density];
    const active = session.ships.filter(ship => ship.schedule && ship.hull > 0);
    const occupied = new Set(active.filter(ship => ship.schedule.phase !== 'depart'
        || distance(ship.position,ship.schedule.berth.gate ?? ship.schedule.berth.position) < 380)
        .map(ship=>ship.schedule.slot));
    let patrols = active.filter(ship=>ship.schedule.patrol).length, civilians = active.length-patrols;
    let capital = session.ships.some(ship=>ship.capitalClass && ship.hull>0);
    const due = [];
    for (const call of state.calls) {
        if (!call.berth || occupied.has(call.slot)) continue;
        const reach = distance(player.position,call.berth.gate ?? call.berth.position);
        if (reach > STAGING_RANGE) continue;
        const departure = Math.floor((world.time - call.phase) / call.period);
        const age = world.time - (call.phase + departure * call.period);
        // A rare rotation occupies the airspace only during its actual sortie.
        // Ordinary vessels can already be on their leg when the pilot arrives.
        if (call.watch && age > Math.min(150,call.period * .7)) continue;
        if (state.last.get(call) === departure) continue;
        const token = sailingToken(systemId,call.service?.id ?? call.key,call.reverse,call.index??0,departure);
        if (world.marchTrafficCalls?.includes(token)) continue;
        due.push({call,departure,token,rank:reach + age / call.period * 1800});
    }
    due.sort((a,b)=>a.rank-b.rank);
    for (const {call,departure,token} of due) {
        if (occupied.has(call.slot) || (call.watch ? patrols>=caps.patrol : civilians>=caps.civilian) || (call.capital && capital)) continue;
        if (!stageCall(session,call,departure,token)) continue;
        state.last.set(call,departure);
        occupied.add(call.slot);
        if (call.watch) patrols++; else civilians++;
        if (call.capital) capital = true;
    }
}

function endCall(session,ship) {
    for (const member of session.ships) if (member === ship || member.convoyLeader === ship && !member.captured && !member.surrendered) {
        session.renderer?.spawnHyperdriveStreak?.(member.position,member.velocity,0xa8dce4);
        member.hull = -1;
    }
}
function settleCargo(world, targetId, cargo, token) {
    const calls = world.marchTrafficCalls ??= [];
    if (calls.includes(token)) return;
    deliverCargo(world.market,targetId,cargo,world.seed,world.economyClock);
    calls.push(token);
    if (calls.length > SAILING_HISTORY) calls.shift();
}

// Unloaded markets receive the same consignments on the active simulation
// clock. A pilot arriving later cannot unload that particular consignment again.
export function settleUnloadedMarchFreight(session) {
    const {world,player} = session.save;
    if (!session.marchFreightCalendar) {
        session.marchFreightCalendar = [];
        for (const service of MARCH_SERVICES) {
            const stops = serviceStops(service), period = 600 / service.cadence.departuresPerTenMinutes;
            for (const reverse of [false,true]) {
                const targetId = reverse ? stops[0] : stops.at(-1), systemId = LOCATIONS[targetId]?.systemId;
                const cargo = manifestCargo(reverse ? service.backhaul : service.outbound, MARCH_HULLS[service.hullId]);
                if (!world.market?.[targetId] || !Object.keys(cargo).length) continue;
                const index = stops.length - 1, phase = sailingPhase(service,world.seed,period,reverse,index,stops.length);
                session.marchFreightCalendar.push({targetId,systemId,cargo,name:service.id,index,phase,period,reverse});
            }
        }
    }
    for (const call of session.marchFreightCalendar) {
        if (call.systemId === player.systemId) continue;
        const departure = Math.floor((world.time - call.phase) / call.period);
        const arrival = call.phase + departure * call.period;
        if (arrival <= Math.max(0,world.time - 45)) continue;
        settleCargo(world,call.targetId,call.cargo,sailingToken(call.systemId,call.name,call.reverse,call.index,departure));
    }
}

export function tickMarchTraffic(session,ship) {
    const s = ship.schedule, now = session.save.world.time;
    if (s.phase === 'sweep') {
        if (now > s.visitUntil) {s.phase='depart';ship.destination=s.exit;}
        else if (distance(ship.position,ship.destination)<75)
            ship.destination = ship.destination === s.berth.position ? s.exit : s.berth.position;
        return;
    }
    if (s.phase === 'transfer') {
        if (now >= s.until) {
            s.phase='depart';
            ship.destination=s.exit;
            if (s.returnManifest) {
                s.manifest=s.returnManifest;
                s.direction='return';
                s.destinationId=s.returnTo;
                ship.cargo=manifestCargo(s.manifest,MARCH_HULLS[ship.variant]);
            }
        }
        return;
    }
    if (s.phase === 'depart') {
        if (distance(ship.position,s.exit)<80) endCall(session,ship);
        return;
    }
    if (s.isPad && ship.stationDockCompleted !== s.targetId) {
        if (distance(ship.position,s.berth.gate)<70) reserveStationDock(session,ship,s.targetId);
        return;
    }
    if (!s.isPad && distance(ship.position,s.berth.position)>Math.max(16,Math.min(38,ship.speed))) return;
    if (s.gate) {endCall(session,ship);return;}
    settleCargo(session.save.world,s.targetId,ship.cargo,s.token);
    ship.cargo = {};
    if (s.isPad) {s.phase='depart';ship.destination=s.exit;return;}
    s.phase='transfer';
    s.until=now + 12;
    ship.velocity.fill(0);
    ship.destination=ship.position.slice();
}
