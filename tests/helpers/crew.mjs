import {spawnCrew} from '../../src/game/crewFlight.js';
import {GameSession} from '../../src/game/game.js';
import {createNewSave} from '../../src/game/save.js';
import {crewAction,crewOffers} from '../../src/game/careerCrew.js';
import {createOutfittingState} from '../../src/game/outfitting.js';
import {normalizeEquipmentInventory} from '../../src/game/equipmentInventory.js';
import {getEffectiveShipStats} from '../../src/game/shipStats.js';
import {fillLauncherMagazines} from '../../src/game/weapons.js';
const noop=()=>{};
const stub=o=>new Proxy(o,{get:(o,k)=>k in o?o[k]:noop});
export function rig(save,model='talon',stored=['wayfarer']){
    const p=save.player;
    p.shipId=model;p.credits=1e6;p.ownedShips=[model,...stored];
    p.outfitting=createOutfittingState(p.ownedShips);
    p.inventory=undefined;
    normalizeEquipmentInventory(p);
    for(const id of p.ownedShips){
        const hull={...p,shipId:id},stats=getEffectiveShipStats(hull);
        fillLauncherMagazines(hull);
        const resources={hull:stats.hull,shield:stats.shield,energy:stats.energyCapacity,missiles:hull.missiles,launcherMagazines:hull.launcherMagazines,ammo:{}};
        if(id===model)Object.assign(p,resources);
        else p.storedShips[id]={locationId:p.dockedAt,resources};
    }
    return save;
}
export function career(save=rig(createNewSave(42,{tutorial:false}))){
    globalThis.window={addEventListener:noop,removeEventListener:noop};
    globalThis.requestAnimationFrame=noop;
    const ui=stub({adventure:null,isTitleVisible:false,isModalOpen:false,commsMessage:null,root:{querySelectorAll:()=>[],querySelector:noop},planetTransitOverlay:null,afterDockArrival:null});
    const flying=!save.player.dockedAt;
    if(flying)save.player.dockedAt=save.player.lastDockedAt;
    const s=new GameSession(save,ui,noop,null,undefined,stub({outputLatency:()=>0}));
    s.renderer=stub({renderer:null,preloadGlbShips:null,derelictCollisionObstacles:new Map(),stationColliders:new Map(),stationModels:new Map()});
    s.flightPrepared=true;s.persistSave=s.updateAssetWarmup=noop;
    if(flying){delete save.player.dockedAt;spawnCrew(s);}
    return s;
}
export function hire(save,ship='wayfarer',index=1){
    const pilot=crewOffers(save)[index];
    if(!crewAction(save,'hire',pilot.id,ship))throw Error('Hire failed');
    return save.wing.pilots.at(-1);
}
