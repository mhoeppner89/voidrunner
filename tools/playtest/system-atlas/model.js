import {isSurfaceHost, locationCharted, locationTargetable} from '../../../src/game/locationTargets.js';
import {groupSize} from '../../../src/game/warrantPlan.js';
import {SYSTEMS, JUMP_ROUTES, GALAXY_SECTORS, routeAvailable, planRoute, LOCATIONS as CHART} from '../../../src/game/galaxy.js';
import {LOCATIONS, SHIPS, dockLocationIdsForSystem, locationIdsForSystem, hyperdriveArrivalRadius, locationCollisionRadius} from '../../../src/game/data.js';
import {getTransferApproach} from '../../../src/game/transferBerths.js';
import {careerPortId} from '../../../src/game/sectorLocations.js';
import {STAGING_RANGE, sailingApproach, transferSeconds, civilianCruiseSpeed, makeTimetable, serviceStops, stagesMarchTraffic, sailingManifest} from '../../../src/game/marchTraffic.js';
import {MARCH_SERVICES, MARCH_TRAFFIC_SYSTEMS, MARCH_TRAFFIC_CAPS} from '../../../src/game/marchTrafficData.js';
import {ambientEncounterCutoffs, traderRaidChance, encounterDelay, careerRaidTier, portPoliceStrength,
    POLICE_RADIUS, STATION_TRAFFIC_RANGE, STATION_TRAFFIC_TARGET} from '../../../src/game/careerDanger.js';
import {CORVETTE_TRAFFIC,FRIGATE_TRAFFIC,TRAFFIC_HULLS} from '../../../src/game/corvetteMounts.js';
import {RACE_COURSES, generateRaceCourse} from '../../../src/game/racing.js';
import {FREIGHTER_LOGS, GRAVEYARD_CACHES, FREIGHTER_POSITION, CONVOY_POSITION} from '../../../src/game/explorationData.js';
import {DISTRESS_FIRST_MIN,DISTRESS_FIRST_MAX,DISTRESS_GAP_MIN,DISTRESS_GAP_MAX,
    DISTRESS_SIGNAL_MIN_DISTANCE,DISTRESS_SIGNAL_MAX_DISTANCE} from '../../../src/game/distressData.js';

export {GALAXY_SECTORS, LOCATIONS, SYSTEMS, STAGING_RANGE, POLICE_RADIUS, STATION_TRAFFIC_RANGE};
export const distress = {first:[DISTRESS_FIRST_MIN,DISTRESS_FIRST_MAX],gap:[DISTRESS_GAP_MIN,DISTRESS_GAP_MAX],
    distance:[DISTRESS_SIGNAL_MIN_DISTANCE,DISTRESS_SIGNAL_MAX_DISTANCE]};
const delta = (a,b) => a.map((v,i)=>v-b[i]);
const dot = (a,b) => a.reduce((n,v,i)=>n+v*b[i],0);
const offset = (a,b,k) => a.map((v,i)=>v+b[i]*k);
const formationSize = f => f?.reduce((n,s)=>n+s.count,0) || 0;

// Parameter interval where a straight 3D leg passes through a sphere.
function interval(a,b,centre,radius) {
    const d=delta(b,a), q=delta(a,centre), length=dot(d,d);
    if (!length) return dot(q,q)<radius**2 ? [0,1] : null;
    const t=-dot(q,d)/length, disc=(radius**2-dot(q,q))/length+t*t;
    if (disc<=0) return null;
    const start=Math.max(0,t-Math.sqrt(disc)), end=Math.min(1,t+Math.sqrt(disc));
    return end>start ? [start,end] : null;
}
export function hull(points) {
    const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const half = list => {
        const out=[];
        for(const p of list) {
            while(out.length>=2) {
                const a=out.at(-2), b=out.at(-1);
                if ((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0])) break;
                out.pop();
            }
            out.push(p);
        }
        return out.slice(0,-1);
    };
    return [...half(sorted),...half(sorted.reverse())];
}
function uncoveredLeg(nodes,pockets,planets) {
    let best={length:0};
    for(const [i,a] of nodes.entries()) for(const b of nodes.slice(i+1)) {
        if(planets.some(p=>interval(a.position,b.position,p.position,locationCollisionRadius(p)))) continue;
        const length=Math.hypot(...delta(b.position,a.position));
        const spans=pockets.map(p=>interval(a.position,b.position,p.position,p.radius)).filter(Boolean).sort((a,b)=>a[0]-b[0]);
        let end=0;
        for(const [lo,hi] of [...spans,[1,1]]) {
            if ((lo-end)*length>best.length) best={length:(lo-end)*length,from:a.name,to:b.name};
            end=Math.max(end,hi);
        }
    }
    return best;
}
// Open-space reference pilot: calm, fully exposed, no cargo, no police.
function ambient(system,scheduled) {
    const r=system.security, tier=careerRaidTier(r), rolls=600/encounterDelay(r,()=>.5);
    const c=ambientEncounterCutoffs('open',false,r,0,1);
    const traders=c.traderCutoff-c.minerCutoff, raid=c.pirateCutoff-c.patrolCutoffAdjusted;
    const civilianAttack=traders*traderRaidChance(r,0);
    const frigate=tier>=FRIGATE_TRAFFIC.minRaidTier ? FRIGATE_TRAFFIC.raidChance : 0;
    const corvette=tier>=CORVETTE_TRAFFIC.minRaidTier ? CORVETTE_TRAFFIC.raidChance : 0;
    const convoy=scheduled?0:traders*CORVETTE_TRAFFIC.convoyChance;
    const caravan=scheduled||tier<FRIGATE_TRAFFIC.minConvoyTier?0:traders*FRIGATE_TRAFFIC.convoyChance;
    const group=groupSize(tier);
    const perRoll={miners:scheduled?0:c.minerCutoff,traders:scheduled?civilianAttack:traders-convoy-caravan,
        patrols:scheduled?0:c.patrolCutoffAdjusted-c.traderCutoff,pirates:civilianAttack+raid*(1-frigate)*group,
        corvettes:raid*(1-frigate)*corvette+convoy+caravan*FRIGATE_TRAFFIC.towChance,frigates:raid*frigate+caravan,
        'convoy escorts':convoy*1.5+caravan*2.5};
    const rates=Object.fromEntries(Object.entries(perRoll).map(([k,v])=>[k,v*rolls]));
    // In open space there is no fixed lifetime. Use 60 seconds per contact as a review scenario.
    return {rolls,rates,expected:Object.values(rates).reduce((a,b)=>a+b,0)/10};
}
function callEstimate(call) {
    const escorts=call.watch?formationSize(call.watch.formation)-1:
        formationSize(call.service.escort?.formation)/(call.service.escort?.everyNthDeparture||1);
    const id=call.watch?.formation[0].hullId ?? call.service.hullId;
    const speed=TRAFFIC_HULLS[id]?.speed ?? SHIPS[id]?.maxSpeed ?? civilianCruiseSpeed(call.hull);
    const path=sailingApproach(call), leg=Math.hypot(...delta(path.exit,path.target));
    const duration=call.watch ? path.visitSeconds+leg/speed : call.incoming
        ? path.range/speed+(LOCATIONS[call.id].kind==='jump-point'?0:transferSeconds+leg/speed)
        : (leg-path.range)/speed;
    return duration*(1+escorts)/call.period;
}
// The default view is a free-flight career before contracts or discoveries.
export function buildAtlas(save = {world:{},activeMissions:[]}) {
    const fixes=Object.values(LOCATIONS).filter(l=>l.scanRouteId);
    const links=JUMP_ROUTES.map(r=>({...r,charted:routeAvailable(r),fixes:fixes.filter(l=>l.scanRouteId===r.id)}));
    const services=MARCH_SERVICES.map(s=>({...s,stops:serviceStops(s),outbound:sailingManifest(s.outbound),backhaul:sailingManifest(s.backhaul)}));
    const checks=[];
    const flag=(system,kind,message)=>checks.push({system,kind,message});
    const reachable=new Set(['helios-verge']);
    for(let prev=-1;prev!==reachable.size;) {
        prev=reachable.size;
        for (const r of links) if ((r.charted || (r.discovery?.action && r.fixes.some(f=>reachable.has(f.systemId))))
            && r.systemIds.some(id=>reachable.has(id))) r.systemIds.forEach(id=>reachable.add(id));
    }
    for(const r of links) {
        if (!r.charted && (!r.discovery?.action || !r.fixes.some(f=>reachable.has(f.systemId)))) flag(r.from,'Missing unlock',r.id);
        for(const [id,other] of [[r.fromLocationId,r.toLocationId],[r.toLocationId,r.fromLocationId]])
            if (LOCATIONS[id]?.destinationLocationId!==other || LOCATIONS[other]?.destinationSystemId!==LOCATIONS[id]?.systemId)
                flag(r.from,'Unpaired gate',id);
    }
    const systems=Object.values(SYSTEMS).map(s=>{
        const id=s.id, scheduled=stagesMarchTraffic(id), locations=locationIdsForSystem(id).map(k=>LOCATIONS[k]);
        const targets=locations.filter(l=>locationTargetable(l,save));
        const scenery=locations.filter(l=>locationCharted(l,save) && !targets.includes(l));
        const hidden=locations.filter(l=>!locationCharted(l,save));
        const ports=dockLocationIdsForSystem(id).map(k=>LOCATIONS[k]);
        const gates=locations.filter(l=>l.kind==='jump-point'), routes=links.filter(r=>r.systemIds.includes(id));
        const local=services.filter(s=>s.itinerary.some(stop=>stop.systemId===id));
        const calls=makeTimetable(id,718), lanes=[], pockets=[];
        const unique=new Set();
        for(const c of calls) {
            if (!c.berth) continue;
            const pos=c.berth.gate??c.berth.position;
            const key=pos.join(',');
            if(scheduled && !unique.has(key)) {pockets.push({position:pos,radius:STAGING_RANGE});unique.add(key);}
            if(c.watch||c.reverse) continue;
            const next=calls.find(n=>n.service===c.service&&!n.reverse&&n.index===c.index+1);
            if(!next?.berth) continue;
            // A surface shuttle climbs straight out before the onward leg.
            // A direct line between the pad and a gate can cut through the moon.
            const path = [pos];
            if(c.berth.surfacePad) path.push(sailingApproach(c).exit);
            if(next.berth.surfacePad) path.push(sailingApproach(next).exit);
            path.push(next.berth.gate??next.berth.position);
            for(let i=1;i<path.length;i++)
                lanes.push({service:c.service.id,a:path[i-1],b:path[i],from:c.id,to:next.id});
        }
        const patrols=MARCH_TRAFFIC_SYSTEMS[id].patrols.map(w=>{
            const c=calls.find(c=>c.watch===w), path=c?.berth && sailingApproach(c);
            return {...w,base:careerPortId(w.basePortId),path:path?[path.patrolStart,path.target,path.exit]:[]};
        });
        const legacy=ports.filter(p=>!scheduled||!p.authoredPortId);
        for(const p of legacy) pockets.push({position:p.position,radius:p.dockRadius+STATION_TRAFFIC_RANGE});
        const amb=ambient(s,scheduled), scheduledShips=scheduled?calls.filter(c=>c.berth).reduce((n,c)=>n+callEstimate(c),0):0;
        const expected=scheduledShips+amb.expected+legacy.length*STATION_TRAFFIC_TARGET;
        const boundary=hull(locations.map(l=>[l.position[0],l.position[2]]));
        const area=Math.abs(boundary.reduce((n,[x,z],i)=>{const b=boundary[(i+1)%boundary.length];return n+x*b[1]-z*b[0];},0))/2;
        const planets=locations.filter(l=>l.kind==='planet'&&!l.surfaceHostId&&(l.bodyKind||l.dockRadius));
        const origins=[...ports.map(p=>({...p,position:getTransferApproach(p,'cargo',30)?.position??p.position})),...gates];
        for(const gate of gates) {
            if (!routes.some(r=>r.endpoints[id]===gate.id)) flag(id,'Unpaired gate',gate.name+' has no chart endpoint');
        }
        const visited=new Set();
        for(const l of lanes) for(const p of planets) {
            if(interval(l.a,l.b,p.position,locationCollisionRadius(p))) {
                const label=LOCATIONS[l.from].name+' → '+LOCATIONS[l.to].name+' crosses '+p.name;
                if(!visited.has(label)){flag(id,'Lane crosses clearance',label);visited.add(label);}
            }
        }
        for(const l of locations) {
            if (isSurfaceHost(l)) continue;
            const arrival=hyperdriveArrivalRadius(l);
            for(const p of planets) if(p!==l) {
                const d=Math.hypot(...delta(l.position,p.position));
                const nearest=l.surfaceArrival ? Math.hypot(...delta(l.surfaceArrival,p.position))
                    : l.kind==='jump-point'?Math.hypot(...delta(offset(l.position,l.position,arrival/(Math.hypot(...l.position)||1)),p.position)):Math.abs(d-arrival-8);
                if(nearest<locationCollisionRadius(p)) flag(id,'Arrival intersects clearance',l.name+' / '+p.name);
            }
        }
        if(!reachable.has(id)) flag(id,'Unreachable system',s.name);
        for(const p of ports) {
            if(!reachable.has(id)||!planRoute({systemId:'helios-verge'},{locationId:p.id},{discoveredRouteIds:links.map(r=>r.id)}).ok) flag(id,'Unreachable port',p.name);
            if (!scheduled || !local.some(v=>v.stops.includes(p.id))) flag(id,'No scheduled service',p.name);
            if (CHART[p.id]?.services.includes('missions')&&!p.services?.missions) flag(id,'Missing mission board',p.name);
        }
        if (!amb.expected) flag(id,'Zero ambient traffic',s.name);
        const races=Object.values(RACE_COURSES).filter(c=>LOCATIONS[c.zone].systemId===id).map(c=>generateRaceCourse(c.id,718));
        const discoveries=id===LOCATIONS.shardbelt.systemId?[...FREIGHTER_LOGS,...GRAVEYARD_CACHES,
            {id:'Kestrel Nine',position:FREIGHTER_POSITION},{id:'Lost convoy',position:CONVOY_POSITION}]:[];
        return {...s,locations,targets,scenery,hidden,ports,gates,routes,services:local,scheduled,lanes,patrols,pockets,legacy,races,discoveries,
            amb,scheduledShips,expected,area,per1000:1000*expected/area,gap:uncoveredLeg(origins,pockets,planets),
            boards:ports.filter(p=>p.services.missions).length,police:ports.map(p=>({port:p,strength:portPoliceStrength(p)})),
            caps:MARCH_TRAFFIC_CAPS[s.density],sailings:local.reduce((n,l)=>n+l.cadence.departuresPerTenMinutes*(l.cadence.basis==='per-direction'?2:1),0)};
    });
    return {systems,links,checks,services};
}
