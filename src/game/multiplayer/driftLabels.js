import { t } from '../i18n.js';
import { DRIFT_INTEL, DRIFT_CARGO } from './driftHangar.js';
import { gateSeconds, isSlip, remainingGateTime, workSeconds } from './driftRules.js';

// An exit may retire before the nominal green window ends. The chart and
// the switch must agree on how many seconds are actually left to cross.
export function exitSeconds(gate,tick,remaining) {
    const seconds=gateSeconds(gate.cycle,tick);
    return gate.cycle.open?Math.min(seconds,Math.max(0,Math.ceil(remainingGateTime(gate,remaining)))):seconds;
}

const shortSites={northwest:'NW frigate',northeast:'NE frigate',southwest:'SW frigate',southeast:'SE frigate'};
export const shortSiteName=id=>shortSites[id]?t(shortSites[id]):siteName(id);
export const siteName=id=>DRIFT_INTEL[id]?t(DRIFT_INTEL[id].name):t('Gate {id}',{id});
export const gateName=gate=>isSlip(gate)?t('Slip {id}',{id:gate.id}):siteName(gate.id);
export const objectName=obj=>obj.item ? t(DRIFT_CARGO[obj.item].name) : t({
    relay:'Flight relay', vault:'Armoured vault', pallet:'Cargo clamps', tug:'Recovery tug',
    freighter:'Stricken freighter', decoy:'Decoy', pod:'Escape pod', wreckage:'Hull fragment',
    sentry:'Sentry gun', bay:'Carrier bay',
}[obj.kind]);
export const incidentName=kind=>t({distress:'Distress call',reactor:'Reactor restart',storm:'Ion storm',radiation:'Radiation leak',sweep:'Radar sweep'}[kind]);
export const signalName=kind=>t({
    shot:'Gunfire', hail:'Open channel', approach:'Gate traffic', call:'Gate call', breach:'Hull breach', cut:'Cutting torch', decoy:'Engine noise',
    pod:'Life signs', wreckage:'Cargo beacon', sentry:'Sentry gun',bay:'Carrier bay',
    slip:'Faint beacon', tug:'Tow signal', freighter:'Distress beacon', relay:'Lost transmission',
    distress:'Distress call', reactor:'Reactor restart', cargo:'Cargo signal', vault:'Faint signal', pallet:'Cargo signal',
}[kind]??'Faint signal');

export function commandLabel(action,target,seconds) {
    switch(action){
    case 'restart': return t('RESTART {gate}',{gate:target.id});
    case 'restarting': return t('RESTART {s}s',{s:seconds});
    case 'call': return t('CALL {gate}',{gate:target.id});
    case 'burn': case 'rush': return t('HOLD · CORE');
    case 'slip': case 'unlock': return t('HOLD · KEY');
    case 'power': return target.kind==='sentry'?t('DISARM'):target.kind==='pod'?t('RESCUE'):
        target.kind==='wreckage'?t('SEARCH'):target.kind==='tug'?t('READ LOG'):target.kind==='freighter'?t('LEND POWER'):t('POWER UP');
    case 'read': return t('READ LOG');
    case 'working': return t('WORK · {s}s',{s:seconds});
    case 'charging': return t('GATE {gate} {s}s',{gate:target.id,s:seconds});
    case 'cross': return t('EXIT {gate} {s}s',{gate:target.id,s:seconds});
    default: return '';
    }
}

export function approachHint(target,action,full,near) {
    if(target.item)return full?t('Hold full · check cargo'):t('Fly within 50 km');
    switch(action){
    case 'empty': return t('Already opened');
    case 'shoot': return target.kind==='vault'?t('SHOOT TO RELEASE CARGO'):t('Shoot the clamps');
    case 'busy': return t('In use');
    case 'working': return t('Stay within 110 km');
    case 'opening': return t('Wait for the door');
    case 'sealed': return t('Check the comms log');
    case 'restart': return near?t('Restart · stay 6 s'):t('Stay within 260 km');
    case 'restarting': return target.restart.mine?t('Stay within 260 km'):t('Restart in progress');
    case 'power':
        if(target.kind==='sentry')return near?t('Disarm or fire'):t('Shoot or approach dark');
        return near?t('Hold position · {s} s',{s:workSeconds(target.kind)}):t('Close to 110 km');
    case 'read': return near?t('Read the log'):t('Close to 110 km');
    case 'unlock': return near?t('Key or gunfire'):t('Close to 110 km');
    case 'slip': return near?t('One key · solo exit'):t('Call within 260 km');
    case 'call': return !near?t('Call within 260 km'):t('Broadcast · {s}s charge',{s:target.surge?15:30});
    case 'burn': return near?t('1 core · save up to 15 s'):t('Wait for green');
    case 'rush': return near?t('Call now · costs 1 core'):t('Call within 260 km');
    case 'charging': return t('Wait for green');
    case 'cross': return t('Fly through the ring');
    case 'late': return t('Too late to call');
    case 'locked': return t('Cipher key required');
    case 'closed': return t('Gate closed');
    default: return t('Search the wreck');
    }
}

export const towLogs=[
    ['“Tow Two, we counted the pods twice. Who went back aboard?”',
        '“I did. The bridge recorder caught the order to fire. I locked it in the vault.”'],
    ['“Tow Two, you can’t pull a cruiser with that rig. Cut the cable!”',
        '“Cable’s gone. So’s the cruiser. I stashed the black box in the vault.”'],
    ['“Tow Two, they wiped the convoy log. Did you keep a copy?”',
        '“Check the vault. They forgot about the black box.”'],
];
