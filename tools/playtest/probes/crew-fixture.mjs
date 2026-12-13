// Seed already-owned, fully serviced fighters without changing the route
// budget. Sign-on and hull acquisition are reported separately by the bot.
import {createOutfittingState} from '../../../src/game/outfitting.js';
import {normalizeEquipmentInventory,registerInventoryDefinitions} from '../../../src/game/equipmentInventory.js';
import {getEffectiveShipStats} from '../../../src/game/shipStats.js';
import {fillLauncherMagazines,AMMO_CAPACITY} from '../../../src/game/weapons.js';
import {crewAction,crewOffers,crewHull} from '../../../src/game/careerCrew.js';
export function addCrew(save,count,models=['talon','lancer']){
    const p=save.player,cash=p.credits;
    for(let i=0;i<count;i++){
        const model=models[i],id=p.ownedShips.includes(model)?model+'~2':model;
        const state=createOutfittingState([model]),fit=state.loadouts[model];
        fit.guns.fill('pulse-cannon');fit.launchers.fill('swarm-launcher');fit.turrets.fill('tracking-turret');
        fit.utility=['sustained-reactor','shield-mk2','capacitor-bank'].slice(0,fit.utility.length);
        p.ownedShips.push(id);
        p.outfitting.loadouts[id]=fit;p.outfitting.factory[id]=state.factory[model];
        const berth=p.storedShips[id]={locationId:p.dockedAt,resources:{}};
        normalizeEquipmentInventory(p);
        for(const item of Object.values(p.inventory.items))if(item.location.shipId===id)item.tier=i+2;
        registerInventoryDefinitions(p.inventory);
        const h=crewHull(p,id),stats=getEffectiveShipStats(h);fillLauncherMagazines(h);
        berth.resources={hull:stats.hull,shield:stats.shield,energy:stats.energyCapacity,missiles:h.missiles,launcherMagazines:h.launcherMagazines,ammo:{...AMMO_CAPACITY}};
        const pilot=crewOffers(save)[i+1];
        p.credits+=pilot.fee;
        if(!crewAction(save,'hire',pilot.id,id))throw Error('Could not hire '+id);
        if(i)save.wing.pilots[i].order='aggressive';
    }
    if(p.credits!==cash)throw Error('Fixture altered route budget');
}
