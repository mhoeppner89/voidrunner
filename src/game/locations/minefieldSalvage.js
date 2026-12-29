import {LOCATIONS} from '../data.js';

export const PICKET_LOCKER='wardline:picket-recorder';
export function picketLocker(world){
    return {id:PICKET_LOCKER,name:'Picket Nine recorder locker',position:LOCATIONS[PICKET_LOCKER].position,
        radius:14,rotation:[0,0,0],salvage:'electronics',remaining:world.depletedWrecks?.[PICKET_LOCKER]??24,
        scanned:world.scannedNodes?.includes(PICKET_LOCKER)};
}
export function picketClaim(save,origin,cycle){
    const locker=picketLocker(save.world);
    if(!locker.remaining||save.activeMissions.some(m=>m.targetNodeId===locker.id))return;
    return {id:origin+'-picket-'+cycle,kind:'salvage',issuer:'Wardline Recovery Desk',origin,destination:origin,
        title:'Recover Picket Nine electronics',targetZone:'wardline-minefield',targetNodeId:locker.id,
        targetName:locker.name,targetPosition:[...locker.position],targetRemaining:locker.remaining,salvaged:0,
        quantity:Math.min(2,locker.remaining),commodity:locker.salvage,reward:2480,deposit:140,danger:1,
        deadline:null,status:'offered',guild:'salvage',guildRep:6,faction:'concord',
        briefing:'Follow the swept lane to Picket Nine. Select the picket and close to scan its bridge. Shoot the bridge locker, collect the electronics and return them to the issuing port.'};
}
