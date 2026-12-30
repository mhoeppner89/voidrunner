import {CONTACT_MEMORY_SECONDS,addEmissionHeat,bearingAt,distanceSq,echoAt,formationReturns,interceptReach,physicalSignatureRangeValues,
    pulseReach,radarGain,stepDriveHeat,stepEmissionHeat,stepSensorAwareness,
    PULSE_COOLDOWN,ECHO_SECONDS,SENSOR_TRACK_THRESHOLD,SENSOR_CONTACT_THRESHOLD,SENSOR_IDENTIFY_THRESHOLD} from '../sensors.js';
import {radarOffline} from '../locations/thunderheadWeather.js';
import {localSignatureMask,clearSignal,pulseExposureAt} from '../sensorFlight.js';
import {driftCoasting} from './pilotFlight.js';

const sameWing=(a,b)=>a.team && a.team===b.team;
export function resetReceiver(actor,drift=false){
    actor.dark=drift;
    actor.raidPilot=drift;
    actor.driveHeat=actor.emissionHeat=0;
    actor.receiver={tracks:new Set(),levels:new Map(),groups:new Map(),returns:[],echoes:[],readyAt:0};
}

export function botSenses(actor,target){
    // Bots already test cover on the fire tick. Avoid a 100 ms delay on
    // opening sightlines for a live transponder.
    return target.dark || actor.raidPilot ? actor.receiver.tracks.has(target.id) :
        distanceSq(actor.position,target.position)<=(signature(target)*radarGain(actor.stats))**2;
}
function signature(a){
    return physicalSignatureRangeValues(a.variant,a.driveHeat,a.emissionHeat,false,false,1-a.hull/a.maxHull,a.receiver?.mask??1,a.dark);
}
function ping(world,actor,actors,now){
    const rx=actor.receiver,gain=radarGain(actor.stats)*(world.drift?.radarFactor(actor)??1);
    if(now<rx.readyAt || radarOffline(world.session,actor))return;
    rx.readyAt=now+PULSE_COOLDOWN;
    rx.pulseExposure=pulseExposureAt(world.session,actor,gain);
    world.drift?.pulse(actor);
    rx.echoes=[];
    // Decide at transmission time, before anonymous echoes go on the wire.
    // Bots still use the full sweep for their own investigation and pursuit.
    const bot=world.bots.get(actor.id);
    for(const other of actors){
        if(actor===other || sameWing(actor,other))continue;
        if((bot || !rx.tracks.has(other.id)) && clearSignal(world.session,actor,other,pulseReach(signature(other),gain)))
            rx.echoes.push(echoAt(other.position,other.variant,now));
        if(clearSignal(world.session,other,actor,interceptReach(gain)))
            other.receiver.warning=bearingAt(other.position,actor.position,now);
    }
    if(world.drift && rx.echoes.length)world.drift.traffic.get(actor.id)?.investigate(rx.echoes[0].position,26,2);
    if(bot?.target && rx.echoes.length && actor.patrolMemoryActive){
        const fix=rx.echoes.find(e=>distanceSq(e.position,bot.target.position)<1);
        if(fix)bot.lastSeen.fromArray(fix.position);
    }
}

function sample(world,actor,actors,now){
    const rx=actor.receiver, gain=radarGain(actor.stats)*(world.drift?.radarFactor(actor)??1);
    const candidates=[], faint=[];
    const dt=rx.sampled ? Math.min(.1,Math.max(0,now-rx.sampledAt)) : .1;
    rx.sampledAt=now;
    rx.tracks.clear();
    for(const other of actors){
        if(other===actor)continue;
        if(sameWing(actor,other)){rx.tracks.add(other.id);continue;}
        const sig=signature(other),d=Math.sqrt(distanceSq(actor.position,other.position));
        // A distant solo contact cannot form an aggregate return. Avoid the
        // long mesh ray unless another hull is inside the grouping radius.
        const previous=rx.levels.get(other.id);
        const same=previous && previous.life===other.life;
        const range=Math.max(70,sig*gain);
        const clear=!(world.drift && d>range && !other.raidGroup) &&
            clearSignal(world.session,actor,other,Math.max(8000*gain,range));
        if(!clear || d>range){
            // Remember only the observed fix. Never send live poses or grant
            // weapon tracks while the target is behind cover.
            if(same && previous.fix && now-previous.seenAt<CONTACT_MEMORY_SECONDS){
                faint.push({position:previous.fix.slice(),ghost:true});
            }else{
                rx.levels.delete(other.id);
                if(clear)candidates.push({id:other.id,position:other.position,signature:sig});
            }
            continue;
        }
        const retain=same && (!previous.fix || now-previous.seenAt<CONTACT_MEMORY_SECONDS);
        const level=stepSensorAwareness(retain?previous.level:0,d,range,false,!other.dark,dt);
        const record=retain?previous:{life:other.life};
        record.level=d<=70 ? Math.max(SENSOR_TRACK_THRESHOLD,level) : level;
        rx.levels.set(other.id,record);
        if(level>=SENSOR_TRACK_THRESHOLD || d<=70){
            rx.tracks.add(other.id);
            record.seenAt=now;
            const fix=record.fix??=[0,0,0];
            for(let i=0;i<3;i++)fix[i]=other.position[i];
        }
        else if(level>=SENSOR_CONTACT_THRESHOLD)faint.push({position:other.position.map(x=>Math.round(x/50)*50)});
    }
    rx.returns=formationReturns(candidates,rx.groups,gain)
        .filter(g=>distanceSq(actor.position,g.position)<=g.range**2)
        .map(g=>({position:g.position.map(x=>Math.round(x/100)*100),strength:g.strength})).concat(faint);
    world.drift?.returns(actor,actors,rx);
    if(rx.warning?.until<=now)rx.warning=undefined;
    if(rx.pulseExposure && now>=rx.readyAt-PULSE_COOLDOWN+ECHO_SECONDS)rx.pulseExposure=undefined;
    if(rx.echoes[0]?.until<=now)rx.echoes=[];
    rx.sampled=true;
}

// The authoritative world owns the pulse clock and track eligibility. Sample
// passive contacts at 10 Hz. Switch edges always affect the current tick.
export function stepReceivers(world,actors,actions,now,dt){
    let sampleDue=world.tick%6===0;
    for(const a of actors){
        const input=actions.get(a.id);
        if(a.raidHandshake && world.tick>=a.raidHandshake){
            a.raidHandshake=0;
            a.dark=true;
            sampleDue=true;
        }
        if(input?.transponder && !a.raidHandshake){a.dark=!a.dark;sampleDue=true;}
        const v=a.velocity;
        const coasting=world.drift && driftCoasting(a,input);
        a.driveHeat=coasting?0:stepDriveHeat(a.driveHeat,Math.hypot(v[0],v[1],v[2])/a.speed,a.afterburning,dt);
        a.emissionHeat=stepEmissionHeat(a.emissionHeat,dt);
        if(!a.receiver.sampled)sampleDue=true;
    }
    if(sampleDue)for(const a of actors)a.receiver.mask=localSignatureMask(world.session,a);
    if(sampleDue && world.drift){
        for(const a of actors){
            a.raidGroup=false;
            for(const b of actors)if(a!==b && distanceSq(a.position,b.position)<=600**2){a.raidGroup=true;break;}
        }
    }
    for(const a of actors){
        if(sampleDue)sample(world,a,actors,now);
        const bot=world.bots.get(a.id);
        if(actions.get(a.id)?.radarPulse || bot?.target && a.patrolMemoryActive && now-bot.seenAt>2)
            ping(world,a,actors,now);
    }
}
export function shotEmission(world,event){
    if(event.type!=='shot' && event.type!=='beam')return;
    const a=world.match.players.get(event.ownerId)?.actor;
    world.drift?.shot(a);
    if(a)a.emissionHeat=addEmissionHeat(a.emissionHeat,event.launcherId || event.kind==='missile'?900:420);
}

export function receiverView(world,snapshot,id){
    const a=world.match.players.get(id)?.actor,rx=a?.receiver;
    // A spectator keeps the ordinary match view. In a raid eliminated pilots
    // must not provide a remote surveillance camera.
    if(!a || !rx || !world.match.players.get(id).alive)
        return world.drift ? {...snapshot,actors:[],projectiles:[]} : snapshot;
    const actors=snapshot.actors.filter(b=>b.id===id || rx.tracks.has(b.id))
        .map(b=>{
            if(b.id===id)return b;
            const identified=!b.dark || sameWing(a,b) || rx.levels.get(b.id)?.level>=SENSOR_IDENTIFY_THRESHOLD;
            const visible={...b,identifiedByPlayer:!!identified,scanned:!!identified && distanceSq(a.position,b.position)<=(a.stats?.scanRange??500)**2};
            if(!identified)visible.name='';
            if(b.targetId && b.targetId!==id && !rx.tracks.has(b.targetId)){
                visible.targetId=null;
                visible.lockProgress=0;
            }
            return visible;
        });
    const sensor={readyAt:rx.readyAt,echoes:rx.echoes,warning:rx.warning,returns:rx.returns,
        exposure:signature(a)};
    if(rx.pulseExposure)sensor.pulseExposure=rx.pulseExposure;
    if(world.drift){
        const projectiles=snapshot.projectiles.filter(p=>p.ownerId===id || p.kind==='missile' && p.targetId===id ||
            rx.tracks.has(p.ownerId) || distanceSq(a.position,p.position)<650**2);
        return {...snapshot,actors,projectiles,sensor};
    }
    const calls=world.squadron?.view(a);
    return calls ? {...snapshot,actors,sensor,calls} : {...snapshot,actors,sensor};
}
