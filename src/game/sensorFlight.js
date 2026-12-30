import {Vector3} from '../../vendor/three.module.min.js';
import {PULSE_COOLDOWN, fieldSignatureMask, bearingAt, combinedRange, distanceSq, echoAt, formationReturns,
    interceptReach, isWing, pulseReach, radarGain, SENSOR_CONTACT_THRESHOLD,SENSOR_TRACK_THRESHOLD} from './sensors.js';
import {inGas,radarLimit} from './locations/veil.js';
import {radarOffline,hiddenByCloud,sensorFactor} from './locations/thunderheadWeather.js';
import {dockConceals} from './locations/drydockLayout.js';
import {t} from './i18n.js';
import {radarDamaged,receiverSweep} from './fighterWear.js';

import {LOCATIONS} from './data.js';
import {graveyardWreckInteriorAt} from './worldData.js';

// Sample only the local obstacle grid. Count separate substantial pieces,
// never impact particles, fighter fragments or several faces of one wreck.
const masking = new WeakMap(), local = [0,0,0];
let x,y,z,density;
function countCover(o) {
    if (o.fringe || o.modelWreckId || o.cover || !(o.radius>=12) ||
        (o.shape!=='asteroid' && o.shape!=='debris-mesh' && o.shape!=='ring' && o.shape!=='engine')) return;
    const d = Math.sqrt((o.x-x)**2+(o.y-y)**2+(o.z-z)**2)-Math.min(90,o.radius);
    density += Math.max(0,Math.min(1,(240-d)/110));
    return density>=3;
}
export function localSignatureMask(s,actor,dark=actor.dark) {
    const field=LOCATIONS[s.activeInstanceId], p=actor.position;
    const base=fieldSignatureMask(field,p);
    // A transponder actively sends the ID. Only a quiet hull can blend
    // into the local clutter. Solid geometry always blocks either signal.
    if(!dark || base===1 || field.id==='keelworks:outer-ice-belt' || s.arenaLandscape?.replacesField)return base;
    const now=s.save.world.time;
    let sample=masking.get(actor);
    if(sample && sample.field===field && sample.layout===s.driftField && now>=sample.at && now-sample.at<.2 &&
        (sample.x-p[0])**2+(sample.y-p[1])**2+(sample.z-p[2])**2<12**2)return sample.mask;
    if(!sample){sample={};masking.set(actor,sample);}
    sample.field=field;sample.layout=s.driftField;sample.at=now;
    x=sample.x=p[0];y=sample.y=p[1];z=sample.z=p[2];
    if(field.id==='mourning-line'){
        for(let i=0;i<3;i++)local[i]=p[i]-field.position[i];
        if(graveyardWreckInteriorAt(local,0,s.driftField?.wrecks))return sample.mask=.4;
    }
    density=0;
    s.forEachObstacleInBox?.(x-330,y-330,z-330,x+330,y+330,z+330,countCover);
    return sample.mask=base-.19*Math.min(1,Math.max(0,(density-1)/2));
}

const eye=new Vector3(), point=new Vector3();
export function clearSignal(session,observer,source,range) {
    const a=observer.position,b=source.position,d2=distanceSq(a,b);
    if(d2>range*range || radarOffline(session,observer))return false;
    if((inGas(session,a)||inGas(session,b)) && d2>radarLimit**2)return false;
    if(session.deckWeather && (hiddenByCloud(a,b,session.deckWeather) ||
        d2>(range*sensorFactor(a,b,session.deckWeather))**2))return false;
    eye.fromArray(a);
    point.fromArray(b);
    return !dockConceals(session,b,a) && !session.planetBlocksSignal?.(eye,point) && !session.lineBlocked?.(eye,point,source.id);
}

// An active pulse uses the intact transmitter. A passive receiver can lose a sweep.
export const npcGain = (ship,time) => radarGain(ship.combatFit?.stats ?? ship.stats) *
    (time != null && radarDamaged(ship) ? receiverSweep(time) : 1);
// Snapshot the transmitter's maximum reach when it fires. Cover and weather
// at the receiving end may shorten it, but must never reveal a listener.
export function pulseExposureAt(session, emitter, gain) {
    const p = emitter.position;
    const factor = session.deckWeather ? sensorFactor(p,p,session.deckWeather) : 1;
    return Math.min(interceptReach(gain) * factor, inGas(session,p) ? radarLimit : Infinity);
}
// Range ambiguity is intentional. Save a search waypoint on the bearing,
// at a fixed distance from the listener, rather than the emitter's position.
function investigate(session,ship,fix) {
    if(ship.search){
        ship.search.anchor=fix;
        ship.search.phase='approach';
        ship.search.approachDeadline=session.save.world.time+16;
        ship.search.approachNearest=Infinity;
        ship.search.approachImprovedAt=undefined;
    }else session.beginSearch(ship,fix,ship.hostile?'hostile':'patrol');
}
function canInvestigate(s,ship){
    return !s.arena?.observer && !isWing(ship) && !ship.tutorialPatrol && !ship.relayPatrol && !ship.storyRole && !ship.encounterId && !ship.tutorialEnemy &&
        !ship.surrendered && !ship.fleeing && !ship.inspection && !s.shipTracksPlayer(ship) &&
        (ship.hostile && ship.targetId==='player'||ship.role==='patrol'&&!ship.targetId);
}

export function pingRadar(s) {
    const {player:p,world}=s.save, now=world.time;
    if(p.dockedAt || p.hull<=0 || s.arena?.observer || s.autopilot || s.galaxyJump ||
        radarOffline(s,p) || world.pulseReadyAt>now)return false;
    const gain=radarGain(s.playerStats());
    world.pulseReadyAt=now+PULSE_COOLDOWN;
    world.pulseExposure=pulseExposureAt(s,p,gain);
    s.pulseEchoes=[];
    s.updateNightMail?.(true);
    // The survey ships pass directly across the open hangar. A real pulse
    // escapes through the opening even if a strut masks a particular escort.
    if(s.tutorialFleet && !s.tutorialFleet.departing)s.tutorialFleet.pulsed=true;
    s.audio?.play?.('scan',.7);
    for(const ship of s.ships){
        if(ship.hull<=0 || ship.jumpPursuit || isWing(ship) || ship.derelict)continue;
        // A selected but lost target can still produce a new anonymous fix.
        const live=ship.playerSensorAwareness>=SENSOR_TRACK_THRESHOLD ||
            (ship.id===p.currentTargetId && s.canTargetShip(ship));
        if(!live && clearSignal(s,p,ship,pulseReach(s.shipSignature(ship),gain))){
            s.pulseEchoes.push(echoAt(ship.position,ship.variant,now));
        }
        if(!canInvestigate(s,ship)||!clearSignal(s,ship,p,interceptReach(gain)))continue;
        const {direction}=bearingAt(ship.position,p.position,now);
        investigate(s,ship,direction.map((v,i)=>ship.position[i]+v*1000));
    }
    s.setMonitorStatus?.(t('RADAR PULSE'),1500);
    return true;
}

function npcPulse(s,ship,now) {
    const p=s.save.player, gain=npcGain(ship);
    ship.pulseReadyAt=now+20;
    s.nextSearchPulse=now+PULSE_COOLDOWN;
    if(clearSignal(s,p,ship,interceptReach(gain))){
        s.radarWarning=bearingAt(p.position,ship.position,now);
        s.audio?.play?.('radar-jam',.45);
        s.setMonitorStatus?.(t('RADAR SWEEP DETECTED'),2200);
    }
    if(clearSignal(s,ship,p,pulseReach(s.playerPhysicalSignatureRange(),gain)))
        investigate(s,ship,[...p.position]);
}

export function updateFormationSensors(s) {
    const {player:p,world}=s.save,now=world.time;
    if(s.afterburning)s.lastWingBoost=now;
    if(s.nextSensorSweep>now && s.nextSensorSweep<=now+.51)return;
    s.nextSensorSweep=now+.5;
    const gain=radarGain(s.playerStats()), candidates=[], wings=[];
    let sum=s.playerExposureRange(), largest=sum;
    for(const ship of s.ships){
        if(!ship.position || ship.hull<=0 || ship.jumpPursuit || ship.derelict || ship.race)continue;
        if(isWing(ship)){
            ship.dark=p.transponder===false;
            const distance=distanceSq(p.position,ship.position);
            ship.inSensorGroup=distance<=(ship.inSensorGroup?600:400)**2;
            if(!ship.inSensorGroup)continue;
            const range=s.shipSignature(ship);
            wings.push({ship,range});
            sum+=range;
            largest=Math.max(largest,range);
            continue;
        }
        if(ship.search && canInvestigate(s,ship) && now-ship.search.startedAt>3 &&
            !(ship.pulseReadyAt>now || s.nextSearchPulse>now) && !radarOffline(s,ship))
            npcPulse(s,ship,now);
        if(s.playerTracksShip(ship) || ship.playerSensorAwareness>=SENSOR_CONTACT_THRESHOLD)continue;
        const signature=s.shipSignature(ship);
        if(clearSignal(s,p,ship,Math.max(signature,8000)*gain))candidates.push({id:ship.id,position:ship.position,signature});
    }
    s.wingExposure=wings.map(({ship,range})=>({name:ship.name,range}));
    s.formationExposure=combinedRange(sum,largest);
    // A wing can advertise a formation, but never confer a firing solution.
    if(wings.length)for(const ship of s.ships){
        if(ship.hull<=0 || !canInvestigate(s,ship) || ship.search ||
            !clearSignal(s,ship,p,s.formationExposure*npcGain(ship,s.save.world.time)))continue;
        let signal=s.playerExposureRange(),peak=signal;
        for(const wing of wings)if(clearSignal(s,ship,wing.ship,s.formationExposure*npcGain(ship,s.save.world.time))){
            signal+=wing.range;peak=Math.max(peak,wing.range);
        }
        if(distanceSq(ship.position,p.position)<=(combinedRange(signal,peak)*npcGain(ship,s.save.world.time))**2)
            investigate(s,ship,p.position.map(n=>Math.round(n/200)*200));
    }
    s.formationReturns=formationReturns(candidates,s.sensorGroups??=new Map(),gain)
        .filter(group=>distanceSq(p.position,group.position)<=group.range**2);
    const distant=s.marchTraffic?.distant;
    if(distant && clearSignal(s,p,distant,distant.signature*gain))s.formationReturns.push({position:distant.position,strength:1});
    if(s.pulseEchoes?.length && s.pulseEchoes[0].until<=now)s.pulseEchoes=[];
}
