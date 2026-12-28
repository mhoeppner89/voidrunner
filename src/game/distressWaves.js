// Route encounters keep their own settlement, civilians and saved actors.
// Only the two faction cursors advance. Each prefix reconstructs the same
// actor keys on reload, including the pilots already defeated or boarded.
import {pirateFighter} from './careerDanger.js';
import {seededRandom} from './random.js';
import {SHIPS} from './data.js';
import {Vector3} from '../../vendor/three.module.min.js';
import {formation, reserveEntry, reserveReady} from './careerWaves.js';
import {groupCount, groupSize} from './warrantPlan.js';

const fighting = h => h.hull > 0 && !h.surrendered && !h.captured && !h.poweredDown && !h.breakOffAt;

export function forcePending(active, faction='pirates') {
    const f = active.force;
    return !!f && f.start != null && f[faction] < flightCount(active);
}

export function clearDistressInbound(s) {
    if (!s.distressInbound) return;
    s.ui.setRunInbound?.(null);
    s.distressInbound = s.waveRetry = s.waveBlocked = undefined;
    s.waveSearch = 0;
}

function flightCount(active) {
    // A truce over the trapped survivor draws a single flight.
    return active.variant==='trap' || active.scene?.id==='someone-inside' && active.scene.until || active.variant==='debris' && active.force.tier===1 ? 1 : groupCount(active.force.tier);
}

function flight(active, faction, wave, templates, warrant) {
    const patrol = faction === 'concord', tier = active.force.tier;
    const size = groupSize(tier), last = wave === groupCount(tier)-1;
    const count = active.variant==='trap'?2:size - Number(patrol && !wave);
    return Array.from({length:count}, (_,i) => {
        if (warrant && last && !i) return {key:'mark',name:warrant.targetName,
            role:'bounty',hullId:warrant.hullId,faction};
        const slot = wave*size+i;
        const grade = tier === 1 || (!last && i < (wave ? 1 : 2)) ? 'novice' : 'veteran';
        const template = templates[slot];
        const flank=i>0 && i===count-1;
        const entry=template??{key:faction+'-'+slot,role:patrol?'patrol':'pirate',faction};
        const heavy=last && flank && (!warrant || SHIPS[warrant.hullId]?.tier===1);
        const hullId=patrol ? (flank && last?(templates[0].hullId==='talon'?'blade':'talon'):entry.hullId??templates[0].hullId) : active.force.drawVersion >= 5
            ? pirateFighter(tier,heavy,seededRandom(active.id+':hull:'+slot)())
            : heavy?'demon':'scrapper';
        return {...entry,grade,hullId,flank,snareLead:i===0};
    });
}

export function routePirateHulls(active,warrant) {
    return Array.from({length:flightCount(active)},(_,wave)=>flight(active,'pirates',wave,[],warrant))
        .flat().map(entry=>entry.hullId);
}

function pointsFor(s, active, faction, count, now, reserved) {
    const f = active.force;
    if (now < f.start || now < (s.waveRetry ?? 0)) return;
    const inbound = s.distressInbound ??= {};
    const reserve = inbound[faction] ??= {};
    if (!f[faction]) {
        // Keep the first approach near the call. A patrol crosses from
        // the opposite bearing so the two sides don't spawn on top of one another.
        const eye = new Vector3(...s.save.player.position);
        const dir = new Vector3(...active.position).sub(eye);
        if (!dir.lengthSq()) dir.set(0,0,-1);
        dir.normalize();
        // Keep the entry off the centreline through the disabled caller.
        if(['power','disabled','jettison'].includes(active.variant)){
            const side=new Vector3(-dir.z,0,dir.x);
            if(!side.lengthSq())side.set(1,0,0);
            dir.addScaledVector(side.normalize(),.46).normalize();
        }
        if(active.variant==='debris'){
            const yaw=active.progress.exitYaw??0;
            dir.set(-Math.cos(yaw),0,-Math.sin(yaw));
        }
        const preferred = eye.addScaledVector(dir, faction === 'pirates' ? 1580 : -1580);
        const entry = formation(s,count,preferred,undefined,undefined,reserved);
        if (entry) s.waveBlocked = s.waveRetry = undefined;
        return entry?.points;
    }
    // During hydration the ships have yet to be recreated from their
    // snapshots. Do not treat an empty scene as a defeated flight.
    if (active.actors.some(a=>a.faction === faction && !a.destroyed && !a.surrendered
        && !s.ships.some(h=>h.distressEventId===active.id && h.distressActor===a.key))) return;
    const live = s.ships.filter(h => h.distressEventId === active.id && fighting(h)
        && (h.faction === faction || active.variant === 'dispute' && h.hostile)).length;
    if (!reserveReady(live,f[faction+'At'],now) || live + count > 4) return;
    return reserveEntry(s,reserve,count);
}

export function routeRoster(s, active, roster, now, warrant) {
    const f = active.force, skirmish = active.variant === 'skirmish';
    const result = roster.filter(h => h.role !== 'pirate' && !skirmish);
    if (f.start == null) return result;
    for (const faction of skirmish ? ['pirates','concord'] : ['pirates']) {
        const templates = roster.filter(h => h.faction === faction);
        for (let wave=0; wave<f[faction]; wave++)
            result.push(...flight(active,faction,wave,templates,warrant));
        if (!forcePending(active,faction)) continue;
        // Let the other side occupy its positions before rechecking this
        // reserve. Both warnings may have pointed to the same clear lane.
        if (f[faction] && result.some(e=>e.jump)) continue;
        const group = flight(active,faction,f[faction],templates,warrant);
        const points = pointsFor(s,active,faction,group.length,now,result.filter(h=>h.jump).map(h=>h.point));
        if (!points) {
            // If either opening bearing is blocked, retry both together.
            if (!f[faction] && (skirmish || active.variant === 'sighting' || active.variant === 'convoy')) return null;
            continue;
        }
        group.forEach((entry,i) => result.push({...entry,point:points[i],jump:true}));
    }
    for (const faction of new Set(result.filter(h=>h.jump).map(h=>h.faction))) {
        f[faction]++;
        f[faction+'At']=now;
    }
    return result;
}
