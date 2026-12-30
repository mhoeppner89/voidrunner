import {fighterWearSnapshot} from './fighterWear.js';
import {SHIPS, COMMODITIES, LOCATIONS, DOCK_LOCATION_IDS} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {independentFlight} from './pilotLog.js';
import {seededRandom} from './random.js';

// These are people, not a second traffic simulation. A berth or a system
// crossing separates a rescue from the next outing. Keep the last six crews.
const voices = ['announcer-b','civil-a','civil-b','civil-c','civil-d'];
const short = value => typeof value === 'string' ? value.trim().slice(0,64) : '';
const vector = (v, n=3) => Array.isArray(v) && v.length===n && v.every(x=>Number.isFinite(x) && Math.abs(x)<1e8);
const states = ['homebound','ready','flying','returned','lost','estranged'];
// How the pilot helped. It decides what the captain can truthfully say later.
export const DISTRESS_CAUSE = {convoy:'pirates',trap:'hijack',power:'power',disabled:'repair',debris:'debris',jettison:'cargo'};
const causes = Object.values(DISTRESS_CAUSE);
const hasBar = id => Object.hasOwn(LOCATIONS,id) && DOCK_LOCATION_IDS.includes(id) && (!LOCATIONS[id].services || !!LOCATIONS[id].services.bar);
// Freighters call under the ship's name. The captain has one too. Portraits
// 3 and 5 are the two women in the independent pilot set.
const people = {
    women:['Hanne Orlow','Sofie Marchetti','Greta Falk','Noor Idris','Tamar Quist','Klara Benning','Zofia Lund','Imke Harms'],
    men:['Dario Leclerc','Karim Haddad','Marek Lindt','Tobias Ferro','Ruben Castell','Anselm Boyd','Yusuf Demir','Henk Visser'],
};
function captainName(key,portrait) {
    const list=portrait===3 || portrait===5 ? people.women : people.men;
    return list[Math.floor(seededRandom('captain:'+key)()*list.length)];
}
// Freighters come home to a port with a bar. Prefer where the ship was
// actually heading, then the same system, then the nearest part of the sector.
function homePort(system,heading,key) {
    const {sectorId}=SYSTEMS[system];
    if (hasBar(heading) && SYSTEMS[LOCATIONS[heading].systemId].sectorId===sectorId) return heading;
    const bars=DOCK_LOCATION_IDS.filter(hasBar);
    const local=bars.filter(id=>LOCATIONS[id].systemId===system);
    const ports=local.length ? local : bars.filter(id=>SYSTEMS[LOCATIONS[id].systemId].sectorId===sectorId);
    return ports[Math.floor(seededRandom('berth:'+key)()*ports.length)];
}
function contact(raw) {
    if (!raw || typeof raw.system!=='string' || !Object.hasOwn(SYSTEMS,raw.system) || !short(raw.name)) return;
    const vessel=short(raw.vessel) || short(raw.name);
    const key=short(raw.key) || vessel;
    const portraitIndex=Number.isInteger(raw.portraitIndex) && raw.portraitIndex>=0 && raw.portraitIndex<6 ? raw.portraitIndex : raw.key==='mercy' ? 3 : 0;
    const c={key, name:short(raw.name), vessel, system:raw.system,
        voiceId:voices.includes(raw.voiceId)?raw.voiceId:'announcer-b', portraitIndex,
        hullId:typeof raw.hullId==='string' && Object.hasOwn(SHIPS,raw.hullId) ? raw.hullId : 'torsas'};
    c.person=short(raw.person) || (c.name===vessel ? captainName(key,portraitIndex) : c.name);
    const port=homePort(raw.system,raw.port,key);
    if (port) c.port=port;
    if (causes.includes(raw.how)) c.how=raw.how;
    if (typeof raw.good==='string' && Object.hasOwn(COMMODITIES,raw.good) && COMMODITIES[raw.good].legal) c.good=raw.good;
    if (raw.worn===true) c.worn=true;
    return c;
}
// Facts the pilot could see at the moment of the rescue.
function sighting(ship) {
    if (!ship.maxHull) return {};
    const task=ship.task?.prior ?? ship.task;
    const [good]=Object.entries(ship.cargo ?? {}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1])[0] ?? [];
    return {how:'pirates', port:ship.schedule?.destinationId ?? task?.port, good, worn:ship.hull<ship.maxHull*.6};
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
        c.heard={};
        for (const talk of ['rescue','cover']) {
            const when=entry.heard?.[talk];
            if (Number.isFinite(when) && when>=c.at && when<=now) c.heard[talk]=when;
        }
        if (Number.isFinite(entry.aloftAt) && entry.aloftAt>=c.at && entry.aloftAt<=now) c.aloftAt=entry.aloftAt;
        if (['returned','lost','estranged'].includes(c.state) &&
            Number.isFinite(entry.resolvedAt) && entry.resolvedAt>=c.at && entry.resolvedAt<=now) c.resolvedAt=entry.resolvedAt;
        if (c.state==='flying') {
            const f=entry.flight;
            if (!player.dockedAt && f?.system===player.systemId && !list.some(other=>other.flight) &&
                vector(f.position) && vector(f.velocity) && vector(f.rotation,4) &&
                Number.isFinite(f.hull) && f.hull>0 && Number.isFinite(f.shield) && f.shield>=0) {
                c.flight={system:f.system,position:f.position,velocity:f.velocity,rotation:f.rotation,
                    hull:f.hull,shield:f.shield,announced:!!f.announced,...fighterWearSnapshot(f)};
            } else c.state='returned';
        }
        list.push(c);
    }
    return list;
}

export function rememberCaptain(session, person, system=session.save.player.systemId) {
    if (session.arena || session.squad || session.activeRace || session.regularRun?.run || !independentFlight(session.save)) return;
    const c=contact({...person,...sighting(person),system});
    if (!c) return;
    const world=session.save.world, list=world.captains??=[];
    const prior=list.find(other=>other.key===c.key || other.vessel===c.vessel);
    if (prior) return;
    // Freighters keep flying after the thank-you. Follow this very ship, so
    // its captain can't be lost out here and turn up at a bar all the same.
    if (person.maxHull) person.rescuedCaptain=c.key;
    if (list.length>=6) {
        const settled=list.findIndex(other=>['returned','lost','estranged'].includes(other.state));
        list.splice(settled<0 ? list.findIndex(other=>other.state!=='flying') : settled,1);
    }
    list.push({...c,at:world.time,state:'homebound',heard:{}});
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
        // Nobody sits in the bar while their freighter is still outside.
        if (session.ships?.some(h=>h.rescuedCaptain===c.key && h.hull>0)) c.aloftAt=session.save.world.time;
    }
}

export function severContact(session,ship,state) {
    if (session.arena || !session.save.world.captains?.length) return;
    const c=session.save.world.captains.find(other=>ship.returningCaptain
        ? other.key===ship.returningCaptain : ship.rescuedCaptain ? other.key===ship.rescuedCaptain
        : other.vessel===ship.name && other.state==='homebound');
    if (!c || c.state==='estranged' || c.state==='lost') return;
    finishCaptainFlight(session.save.world,c,state);
    if (ship.returningCaptain) {
        delete ship.returningCaptain;
        delete ship.backupTarget;
    }
}
