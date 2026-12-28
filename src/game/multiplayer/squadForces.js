import { SHIPS } from '../data.js';
import { squadExtra } from './squadRun.js';

// Added pilots draw extra fighter cover. A hauler with a point-defence
// battery or a torpedo boat is a different encounter, even in a tied draw.
function canCover(spec){
    const type=SHIPS[spec.hullId]?.role;
    return !spec.primary&&!spec.attackObjective&&!spec.capital&&!spec.friendly&&!spec.ally
        &&(type==='interceptor'||type==='fighter');
}
export function coverFighter(specs,backup){
    let best;
    const counts=new Map();
    for(const spec of specs){
        if(!canCover(spec))continue;
        const key=JSON.stringify(spec);
        const row=counts.get(key)??{spec,count:0};
        counts.set(key,row);
        row.count++;
        if(!best||row.count>best.count||row.count===best.count&&SHIPS[spec.hullId].hull<SHIPS[best.spec.hullId].hull)best=row;
    }
    if(!best)return backup;
    const {arenaHunter,...copy}=best.spec;
    if(copy.tier==='ace')copy.tier='veteran';
    return copy;
}

// Claim Jumpers is a mining convoy without a fighter in any group.
// A Badb is an independent escort. Include the same hull in both the
// worker's collision manifest and the client's graphics warmup.
export const MINING_ESCORT=Object.freeze({hullId:'jackal',role:'escort',tier:'veteran',faction:'independents',missiles:0});
export function squadOpponents(wave,index,count){
    return squadExtra(index,count)&&!wave.enemies.some(canCover)?[...wave.enemies,MINING_ESCORT]:wave.enemies;
}
