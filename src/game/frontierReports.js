import {LOCATIONS, COMMODITIES} from './data.js';
import {locationTargetable} from './locationTargets.js';
import {SYSTEMS} from './galaxy.js';
import {getLanguage, t} from './i18n.js';

const labels={
    convoy:['Missing convoy','Konvoi vermisst'],strike:['Mine strike','Streik'],blockade:['Blockade','Blockade'],
    festival:['Festival','Fest'],glut:['Surplus','Überangebot'],nest:['Talon nest','Talon-Nest'],
    distress:['Mayday','Notruf'],rival:['Last sighting','Zuletzt gesehen'],signal:['Partial fix','Teilpeilung'],
};
const marks={alert:'!',trade:'↕',rival:'◎',signal:'◇'};

// Read the pilot's observations only when opening the chart. Never consult
// scheduled encounters or reveal the destination of an uncharted passage.
export function frontierReports(save){
    const {world:w}=save, de=getLanguage()==='de', rows=[];
    function add(system,kind,tone,detail,when,location){
        if(!SYSTEMS[system])return;
        const age=Number.isFinite(when)?Math.max(0,Math.floor((w.time-when)/60)):null;
        const stale=age===null||age>=10;
        const stamp=age===null?'':age===0?(de?'jetzt':'now'):de?'vor '+age+' Min.':age+'m ago';
        const exact=location && locationTargetable(LOCATIONS[location],save);
        const waypoint=kind==='distress' && system===save.player.systemId && w.distress.active.id;
        rows.push({system,sector:SYSTEMS[system].sectorId,kind,tone,gate:kind==='nest'?location:undefined,
            targetKind:waypoint?'waypoint':exact?'location':'system',targetId:waypoint||(exact?location:system),
            mark:marks[tone],label:labels[kind][+de],detail,stamp,stale});
    }
    const call=w.distress?.active;
    if(call && !call.progress?.pickup && !call.progress?.exposed && call.phase!=='resolved')add(call.systemId,'distress','alert',call.caller,call.createdAt);
    for(const {nest} of Object.values(w.frontier?.sectors??{})){
        if(!nest)continue;
        const at=Math.max(-Infinity,...Object.values(nest.heard??{}));
        const tracked=save.activeMissions?.some(job=>job.id===nest.id);
        if(tracked||Number.isFinite(at))add(nest.system,'nest','alert',tracked?t(LOCATIONS[nest.zone].shortName):'',tracked?w.time:at,tracked?nest.zone:undefined);
    }
    const rival=w.rival;
    if(rival)add(rival.lastSystem,'rival','rival',rival.callsign,rival.seenAt);
    for(const e of w.marketEvents?.active??[]){
        const seen=Object.values(w.marketIntel?.[e.port]??{}).filter(q=>q.source==='visited').map(q=>q.seenAt);
        const when=Math.max(-Infinity,...Object.values(e.heard??{}),...seen);
        if(e.until<=w.time||when<e.at||!Number.isFinite(when)||!labels[e.kind])continue;
        const goods=Object.entries(e.goods).map(([id,bias])=>(bias>0?'↑':'↓')+t(COMMODITIES[id].name));
        const place=LOCATIONS[e.port];
        add(place.systemId,e.kind,e.kind==='blockade'?'alert':'trade',[t(place.shortName),...goods].join(' · '),when,e.port);
    }
    const discoveries=new Set(w.discoveredRouteIds);
    for(const id of w.scannedNodes??[]){
        const site=LOCATIONS[id];
        if(site?.scanRouteId&&!discoveries.has(site.scanRouteId))add(site.systemId,'signal','signal',t(site.shortName),undefined,id);
    }
    return rows;
}
