import {Vector3,Quaternion} from 'three';
import {seededRandom} from './random.js';
import {distanceSq} from './sensors.js';
import {fleetRoom,fighting} from './fleet.js';
import {groupRadio} from './combatRadio.js';
import {checkpointShip,restoreEncounterMembers} from './frigateEncounters.js';
import {clearPoint,report} from './fieldIncidentsSites.js';

const nose = new Vector3(0,0,-1);
const rosters = {
    rivals:['wayfarer','atlas'], prototype:['wayfarer'], scavenger:['wayfarer'],
    bait:['scrapper','jackal'], raiders:['scrapper','demon'], flotilla:['demon','scrapper','jackal'],
};

// The signal is an intelligence point, not a sensor track. An existing hunter
// can turn on it even if the player has already slipped away behind a wall.
export function signalMarta(s,event) {
    s.addPlayerEmission(1550);
    event.fadeAt=s.save.world.time+9;
    const roll=seededRandom(event.seed+':transmitter')();
    if (roll < .3) return;
    for (const h of s.ships) {
        if (!fighting(h) || !h.hostile || h.faction!=='pirates' || h.fleeing || h.mug || h.holdFire ||
            h.missionId || h.encounterId || h.fleetId || h.capitalClass || h.convoyLeader || h.rival ||
            h.distressActor || h.explorationActor || h.storyRole || h.jumpPursuit || h.silentPatrol ||
            h.targetId && h.targetId!=='player' || distanceSq(h.position,event.position)>3400**2) continue;
        if (!s.shipTracksPlayer(h)) {
            h.targetId='player';
            s.beginSearch(h,event.position,'hostile');
        }
        h.fieldIncident=event.id;
        event.answered='local';
        report(s,event,['Ein Schiff in der Nähe hat auf den Impuls reagiert.', 'A nearby ship has answered the pulse.'],'warning');
        return;
    }
    warnFlight(s,event,roll<.55 ? 'scavenger' : 'raiders');
}

export function warnFlight(s,event,flight) {
    event.flight={kind:flight,at:s.save.world.time+6};
    if (flight==='raiders' || flight==='scavenger') {
        report(s,event,['Antwort vom Feldrand. Jemand sucht die Signalquelle.', 'Reply from the edge of the field. Someone is looking for the source.'],'warning');
    } else if (flight==='flotilla') {
        report(s,event,['Drei Piraten auf Kreuzkurs. Transponder aus und in Deckung bleiben.', 'Three pirates crossing. Switch off your transponder and stay in cover.'],'warning');
    } else if (flight==='bait') {
        report(s,event,['Der Notruf ist verstummt. Zwei Triebwerke am Feldrand.', 'The distress call cut out. Two drives on the fringe.'],'warning');
    } else {
        report(s,event,flight==='prototype'
            ? ['Die Bergungscrew hält auf den Prototyp zu. Wer zuerst dort ist, bekommt die Waffe.', 'Salvagers are heading for the prototype. First to the gun keeps it.']
            : ['Die Bergungscrew ist unterwegs. Bestätige die Teilung am Wrack.', 'The salvage crew is inbound. Agree to a split at the wreck.']);
    }
}

// These pilots are already in the field. Fly in under engine power beyond
// radar or from actual cover. Never jump into a corridor or spawn on top of
// the pilot. Reject the entire flight if any member lacks a safe berth.
function approaches(s,event,count) {
    const rng=seededRandom(event.seed+':approach'), center=new Vector3(...event.position);
    const eye=new Vector3(...s.save.player.position), obstacles=s.activeFieldObstacles();
    const competing=event.kind==='rivals' || event.kind==='prototype';
    const bearing=Math.atan2(center.z-eye.z,center.x-eye.x);
    for (let attempt=0;attempt<24;attempt++) {
        // The competing crew heard the original beacon too. Approach from
        // the far side so both parties can reach the same compartment.
        const competingLeg=competing && attempt<10;
        const a=competingLeg ? bearing+(rng()-.5)*1.3 : rng()*Math.PI*2;
        const side=new Vector3(-Math.sin(a),0,Math.cos(a));
        const axis=new Vector3(Math.cos(a),(rng()-.5)*.4,Math.sin(a)).normalize();
        const at=center.clone().addScaledVector(axis,competingLeg ? 740+attempt*65 : attempt<16 ? 1850 : 2950);
        const legs=[];
        for (let i=0;i<count;i++) {
            const start=at.clone().addScaledVector(side,(i-(count-1)/2)*140);
            const d=start.distanceTo(eye);
            if (d<1500 || d<2500 && !s.lineBlocked(eye,start) || !clearPoint(s,start,obstacles,45)) break;
            const target=center.clone().addScaledVector(side,i*32);
            if (event.kind==='flotilla') target.addScaledVector(axis,-3600);
            legs.push({start,target});
        }
        if (legs.length===count) return legs;
    }
}

export function approachFlight(s,event) {
    const flight=event.flight, now=s.save.world.time;
    if (!flight || now<flight.at) return;
    const roster=rosters[flight.kind];
    if (!fleetRoom(s,roster.length)) return;
    const legs=approaches(s,event,roster.length);
    if (!legs) {
        // A blocked approach is a miss, never an excuse to teleport a crew.
        if (now-flight.at<16) { flight.retryAt=now+3; return; }
        delete event.flight;
        return;
    }
    delete event.flight;
    const civilian=['prototype','rivals','scavenger'].includes(flight.kind);
    const group=legs.map(({start,target},i)=>{
        const fitSeed=event.seed+'-'+event.id+'-pilot-'+i, role=civilian ? 'miner' : i ? 'escort' : 'pirate';
        const ship=s.spawnShip(role,start.toArray(),undefined,undefined,{tier:i ? 'novice':'regular'},
            {fitSeed,hullId:roster[i],placed:true,physical:true,faction:civilian?'independents':'pirates'});
        const destination=target.toArray();
        // Keep IDs distinct from the ordinary traffic replayed on load.
        Object.assign(ship,{id:'ship-'+event.id+'-'+i,fieldIncident:event.id,
            jumpArrivalAt:undefined,arrivalSignatureUntil:0,mugCapable:false,stalking:!civilian,
            targetId:civilian ? undefined : 'player',destination,pursuitLeaseUntil:now+95,
            task:civilian ? {kind:'salvage',phase:'transit'} : {kind:'hunt',anchor:destination}});
        const direction=target.sub(start).normalize();
        new Quaternion().setFromUnitVectors(nose,direction).toArray(ship.rotation);
        direction.multiplyScalar(ship.speed*.8).toArray(ship.velocity);
        return ship;
    });
    event.answered=flight.kind;
    if (!civilian) groupRadio(group);
}

export function saveFlight(s,event) {
    const ships=s.ships.filter(h => h.fieldIncident===event.id && fighting(h));
    event.counter=s.entityCounter;
    if (event.kind==='marta' && event.fadeAt) event.emissionHeat=s.playerEmissionHeat;
    event.members=structuredClone(ships.map(h=>{
        const row=checkpointShip(h);
        for (const key of ['fieldIncident','stalking','search','searchHold','resolvedPlayerLast','pursuitLeaseUntil',
            'driveHeat','emissionHeat','pulseReadyAt']) if (h[key]!==undefined) row.state[key]=h[key];
        return row;
    }));
    event.radio=ships[0]?.radioGroup && {...ships[0].radioGroup};
}

export function resumeFlight(s,event) {
    if (s.fieldIncidentLive===event.id) return true;
    const rows=(Array.isArray(event.members)?event.members:[]).filter(row=>{
        const h=row?.state;
        return h?.fieldIncident===event.id && h.hull>0 && Array.isArray(h.position) &&
            h.position.length===3 && h.position.every(Number.isFinite);
    });
    if (!fleetRoom(s,rows.length)) return false;
    if (rows.length) {
        // An ambient pilot diverted by Marta can have a numeric traffic ID.
        // Reserve it before allocating ships, or replace it if already taken.
        s.entityCounter=Math.max(s.entityCounter,event.counter??0);
        for (const [i,{state:h}] of rows.entries()) {
            if (s.ships.some(other=>other.id===h.id)) h.id='ship-'+event.id+'-return-'+i;
            for (const key of ['targetId','combatThreatId']) {
                if (h[key] && h[key]!=='player' && !rows.some(row=>row.state.id===h[key])) delete h[key];
            }
        }
        for (const h of restoreEncounterMembers(s,rows)) {
            h.careerJump=false;
            h.jumpArrivalAt=undefined;
            if (event.radio) h.radioGroup=event.radio;
        }
    }
    if (event.kind==='marta' && Number.isFinite(event.emissionHeat))
        s.playerEmissionHeat=Math.max(s.playerEmissionHeat,Math.min(1600,event.emissionHeat));
    s.fieldIncidentLive=event.id;
    return true;
}

export function salvagers(s,event) {
    return s.ships.filter(h => h.fieldIncident===event.id && h.role==='miner' && fighting(h) &&
        !h.hostile && !h.fleeing && h.task?.kind!=='flee');
}

export function departCrew(s,event) {
    for (const h of salvagers(s,event)) {
        const out=new Vector3(...h.position).sub(new Vector3(...event.position));
        if (out.lengthSq()<1) out.set(0,0,1);
        h.destination=out.setLength(4500).add(new Vector3(...h.position)).toArray();
        h.task={kind:'salvage',phase:'transit'};
        delete h.pursuitLeaseUntil;
    }
}
