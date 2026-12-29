import { DRIFT_CARGO } from './driftHangar.js';

// Shared by the worker, the cockpit and the live chart. Times on a running
// mechanism use simulation ticks. The closing schedule uses the raid clock.
export const RAID_MINUTES = 15;
export const CONTACT_RANGE = 260;
export const HOLD = 4;
export const GATE_CHARGE = 30;
export const GATE_WINDOW = 25;
export const CORE_SECONDS = 15;
export const SLIP_CHARGE = 6;
export const SLIP_RADIUS = 65;
export const WORK_RANGE = 110;
export const SWEEP_RANGE = 900;
export const GATE_PICKUP_RANGE = 1400;
export const LOOT_RANGE = 600;
export const PULSE_RANGE = 2000;
export const BEARING_RANGE = 1450;
export const STORM_RADIUS = 1450;
export const STORM_GAIN = .36;
export function inStorm(position,event){
    return event?.kind==='storm' && dist2(position,event.position)<STORM_RADIUS**2;
}
export const DRIFT_FINISH = 21;
export const TUG_BASELINE = 520;
export function baseline(position,{origin,direction}) {
    const x=position[0]-origin[0], y=position[1]-origin[1], z=position[2]-origin[2];
    const [u,v,w]=direction;
    return Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/Math.hypot(u,v,w);
}
export const MAJOR_SITES = ['carrier','battleship','west','east'];
export const HARDWARE_RADIUS = { pallet:12, vault:17, relay:16, tug:30, freighter:48, decoy:6, pod:13, sentry:16, wreckage:27 };
export const dist2 = (a,b) => (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2;
export const km = (a,b) => Math.round(Math.sqrt(dist2(a,b)));
export const isSlip = gate => gate.id==='D' || gate.id==='E';
export const remainingGateTime = (gate,remaining) => remaining-(gate.closesAt??0);
export const gateSeconds = (cycle,tick) => Math.max(0,Math.ceil((cycle.until-tick)/60));
export const workSeconds = kind => kind==='tug'||kind==='pod' ? 4 : kind==='freighter' ? 8 : kind==='sentry'?3:6;
export const RESTART_SECONDS=6;
export const BAY_SECONDS=5;

// The action is repeated by the host. A delayed packet can never spend an
// item on a new action after a gate opens or a cache has already been looted.
export function gateCommand(gate,remaining,cargo) {
    if (gate.closed || remainingGateTime(gate,remaining)<=0) return 'closed';
    if (gate.busy) return 'busy';
    if (gate.restart) return 'restarting';
    if (gate.fault) return remainingGateTime(gate,remaining)>RESTART_SECONDS+(cargo.includes('core')?GATE_CHARGE-CORE_SECONDS:GATE_CHARGE)?'restart':'late';
    if (gate.cycle?.open) return 'cross';
    if (isSlip(gate)) {
        if (gate.cycle) return 'charging';
        if (remainingGateTime(gate,remaining)<=SLIP_CHARGE) return 'late';
        return cargo.includes('cipher') ? 'slip' : 'locked';
    }
    if (gate.cycle) return !gate.cycle.burnt && cargo.includes('core') ? 'burn' : 'charging';
    const seconds=remainingGateTime(gate,remaining);
    if(seconds<=GATE_CHARGE) {
        if(seconds<=GATE_CHARGE-CORE_SECONDS)return 'late';
        if(!gate.surge)return cargo.includes('core')?'rush':'late';
    }
    return 'call';
}
export function cacheCommand(cache,cargo,id) {
    if(cache.open) return 'empty';
    if(cache.working) return cache.working===id ? 'working' : 'busy';
    if(cache.kind==='bay')return cache.moving?'opening':'sealed';
    if(cache.kind==='pallet') return 'shoot';
    if(cache.kind==='vault') return cargo.includes('cipher') ? 'unlock' : 'shoot';
    if(cache.kind==='decoy') return 'noise';
    return 'power';
}

export const cargoValue = cargo => cargo.reduce((sum,id)=>sum+DRIFT_CARGO[id].price,0);
export function replaceable(cargo,item) {
    // Never trade away an exit key or the last core automatically.
    let low=-1;
    for(let i=0;i<cargo.length;i++){
        const held=cargo[i];
        if((held==='cipher'||held==='core') && cargo.indexOf(held)===i)continue;
        if(DRIFT_CARGO[held].price<DRIFT_CARGO[low<0?item:cargo[low]].price)low=i;
    }
    return low;
}
