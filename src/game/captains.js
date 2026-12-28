import {SHIPS} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {independentFlight} from './pilotLog.js';

// These are people, not a second traffic simulation. A berth or a system
// crossing separates a rescue from the next outing. Keep the last six crews.
const voices = ['announcer-b','civil-a','civil-b','civil-c','civil-d'];
const short = value => typeof value === 'string' ? value.trim().slice(0,64) : '';
const vector = (v, n=3) => Array.isArray(v) && v.length===n && v.every(x=>Number.isFinite(x) && Math.abs(x)<1e8);
const states = ['homebound','ready','flying','returned','lost','estranged'];
function contact(raw) {
    if (!raw || typeof raw.system!=='string' || !Object.hasOwn(SYSTEMS,raw.system) || !short(raw.name)) return;
    const vessel=short(raw.vessel) || short(raw.name);
    const key=short(raw.key) || vessel;
    return {key, name:short(raw.name), vessel, system:raw.system,
        voiceId:voices.includes(raw.voiceId)?raw.voiceId:'announcer-b',
        portraitIndex:Number.isInteger(raw.portraitIndex) && raw.portraitIndex>=0 && raw.portraitIndex<6 ? raw.portraitIndex : 0,
        hullId:typeof raw.hullId==='string' && Object.hasOwn(SHIPS,raw.hullId) ? raw.hullId : 'torsas'};
}
export function normalizeCaptains(raw,now,player) {
    const list=[];
    if (!Array.isArray(raw)) return list;
    for (const entry of raw.slice(-6)) {
        const c=contact(entry);
        if (!c || !states.includes(entry.state) || !Number.isFinite(entry.at) || entry.at<0 || entry.at>now ||
            list.some(other=>other.key===c.key || other.vessel===c.vessel)) continue;
        c.at=entry.at;
        c.state=entry.state;
        if (['returned','lost','estranged'].includes(c.state) &&
            Number.isFinite(entry.resolvedAt) && entry.resolvedAt>=c.at && entry.resolvedAt<=now) c.resolvedAt=entry.resolvedAt;
        if (c.state==='flying') {
            const f=entry.flight;
            if (!player.dockedAt && f?.system===player.systemId && !list.some(other=>other.flight) &&
                vector(f.position) && vector(f.velocity) && vector(f.rotation,4) &&
                Number.isFinite(f.hull) && f.hull>0 && Number.isFinite(f.shield) && f.shield>=0) {
                c.flight={system:f.system,position:f.position,velocity:f.velocity,rotation:f.rotation,
                    hull:f.hull,shield:f.shield,announced:!!f.announced};
            } else c.state='returned';
        }
        list.push(c);
    }
    return list;
}

export function rememberCaptain(session, person, system=session.save.player.systemId) {
    if (session.arena || session.squad || session.activeRace || session.regularRun?.run || !independentFlight(session.save)) return;
    const c=contact({...person,system});
    if (!c) return;
    const world=session.save.world, list=world.captains??=[];
    const prior=list.find(other=>other.key===c.key || other.vessel===c.vessel);
    if (prior) return;
    if (list.length>=6) {
        const settled=list.findIndex(other=>['returned','lost','estranged'].includes(other.state));
        list.splice(settled<0 ? list.findIndex(other=>other.state!=='flying') : settled,1);
    }
    list.push({...c,at:world.time,state:'homebound'});
}

export function nearbyCaptain(save) {
    const sector=SYSTEMS[save.player.systemId]?.sectorId;
    return save.world.captains?.find(c=>c.state==='ready' && sector && SYSTEMS[c.system].sectorId===sector);
}

export function finishCaptainFlight(world,c,state) {
    if(c.state==='flying') c.resolvedAt=world.time;
    c.state=state;
    delete c.flight;
}

export function changeVoyage(session) {
    session.captainFightSince=undefined;
    session.save.world.captainAnswered=false;
    // Docking can keep local traffic alive. The captain's one flight ends
    // here even if the player launches again without reloading the save.
    for(let i=(session.ships?.length??0)-1;i>=0;i--)
        if (session.ships[i].returningCaptain) session.ships.splice(i,1);
    for(const c of session.save.world.captains??[]) {
        if (c.state==='homebound') c.state='ready';
        if (c.state==='flying') finishCaptainFlight(session.save.world,c,'returned');
    }
}

export function severContact(session,ship,state) {
    if (session.arena || !session.save.world.captains?.length) return;
    const c=session.save.world.captains.find(other=>ship.returningCaptain
        ? other.key===ship.returningCaptain : other.vessel===ship.name && other.state==='homebound');
    if (!c || c.state==='estranged') return;
    finishCaptainFlight(session.save.world,c,state);
    if (ship.returningCaptain) {
        delete ship.returningCaptain;
        delete ship.backupTarget;
    }
}
