import {restoreCrewStory,answerCrewStory,schoolService} from './crewStories.js';
import {shipModel} from './shipInstances.js';
import {LOCATIONS, SHIPS, dealerOpen, dealerPrice} from './data.js';
import {seededRandom} from './random.js';
import {isTutorialActive} from './tutorialCampaign.js';
import {getEffectiveShipStats, repairCost, refillCost} from './shipStats.js';
import {loadoutFor,createOutfittingState} from './outfitting.js';
import {AMMO_CAPACITY, clearLauncherMagazines, fillLauncherMagazines, weaponForOutfit} from './weapons.js';
import {captureEquipmentAmmo,normalizeEquipmentInventory,equipmentAction,refreshInventoryProjection} from './equipmentInventory.js';
import {recordSortieCredit} from './careerMetrics.js';
import {WING_ORDERS} from './wingOrders.js';

export const emptyWing = () => ({version:1, pilots:[], deployed:[], pay:0, service:0});
export const crewAvailable = save => !!save?.player && !save.arena && !isTutorialActive(save) && !save.player.raceReturn;
export const wingSeats = save => crewAvailable(save) && SHIPS[save.player.shipId]?.tier >= 2 ? SHIPS[save.player.shipId].tier-1 : 0;
const grades = ['novice','veteran','ace'];
const styles = ['steady','timid','flamboyant','aggressive'];
const names = ['Kit','Ari','Sam','Dani','Eli','Ash','Jo','Remy','Alex','Kai','Lou','Val'];
const families = ['Bell','Dorn','Hale','Ives','Keel','Lyre','Nash','Ortega','Penn','Roth','Stone','Voss'];
export function crewOffers(save) {
    const port=save.player.dockedAt;
    if (!port || !crewAvailable(save)) return [];
    const key=port+'-'+Math.floor(save.world.time/1800);
    const rng=seededRandom(save.world.seed+'-crew-'+key);
    const pick=list=>list[Math.floor(rng()*list.length)];
    const used=new Set();
    return grades.map((tier,i)=>{
        let name;
        do name=pick(names)+' '+pick(families); while(used.has(name));
        used.add(name);
        return {id:key+'-'+i,name,tier,fee:[50000,150000,300000][i],temperament:pick(styles),
            portraitIndex:Math.floor(rng()*6),voiceId:pick(['wing-a','wing-b']),order:'defensive'};
    });
}
export function normalizeWing(save, raw) {
    const wing=emptyWing(), stored=save.player.storedShips;
    for(const berth of Object.values(stored)) delete berth.wingId;
    if(raw?.version!==1 || !Array.isArray(raw.pilots)) return wing;
    for(const pilot of raw.pilots.slice(0,2)) {
        if(!pilot || typeof pilot.id!=='string' || !/^[\w-]+$/.test(pilot.id) || typeof pilot.name!=='string'
            || wing.pilots.some(p=>p.id===pilot.id) || !grades.includes(pilot.tier) || !styles.includes(pilot.temperament)) continue;
        const p=structuredClone(pilot);
        p.sorties=Number.isSafeInteger(p.sorties)&&p.sorties>=0?p.sorties:({novice:0,veteran:10,ace:30})[p.tier];
        p.portraitIndex=Number.isInteger(p.portraitIndex)&&p.portraitIndex>=0&&p.portraitIndex<6?p.portraitIndex:0;
        delete p.flight;
        restoreCrewStory(p,pilot.story,wing.pilots);
        if(!WING_ORDERS.includes(p.order)) p.order='defensive';
        if(!['wing-a','wing-b'].includes(p.voiceId)) p.voiceId='wing-a';
        const berth=Object.hasOwn(stored,p.ship)?stored[p.ship]:null;
        if(!berth || berth.wingId || berth.lost) delete p.ship;
        else berth.wingId=p.id;
        wing.pilots.push(p);
        if(!save.player.dockedAt && Array.isArray(raw.deployed) && raw.deployed.includes(p.id)) {
            const f=pilot.flight;
            p.flight={job:!!f?.job,fight:!!f?.fight,retreat:!!f?.retreat,
                defeated:typeof f?.defeated==='string'?f.defeated:undefined,
                drawn:Array.isArray(f?.drawn)?f.drawn.filter(id=>typeof id==='string'):[],
                position:f?.position,velocity:f?.velocity,rotation:f?.rotation};
            if (p.story?.stage==='flying' && f?.recorded===true) p.flight.recorded=true;
            wing.deployed.push(p.id);
        }
    }
    for(const key of ['pay','service']) if(Number.isSafeInteger(raw[key]) && raw[key]>0) wing[key]=raw[key];
    wing.log=Array.isArray(raw.log)?raw.log.filter(x=>typeof x==='string').slice(0,6):[];
    return wing;
}
export function crewHull(player,id) {
    const berth=player.storedShips[id];
    return {...player,shipId:id,fighterDamage:undefined,hullImpacts:undefined,...berth.resources,ammo:{...berth.resources.ammo},
        launcherMagazines:structuredClone(berth.resources.launcherMagazines??{}),missiles:berth.resources.missiles??0};
}
export function eligibleHulls(player) {
    return Object.keys(player.storedShips??{}).filter(id=>{
        const berth=player.storedShips[id];
        return !berth.lost && !berth.wingId && berth.locationId===player.dockedAt && player.ownedShips.includes(id)
            && id!==player.shipId && SHIPS[shipModel(id)] && !SHIPS[shipModel(id)].npcOnly && player.outfitting.loadouts[id];
    });
}
function charge(save,cost,category) {
    save.player.credits-=cost;
    if(cost) recordSortieCredit(save,-cost,category);
}
export function serviceCrew(save,id) {
    const player=save.player, berth=player.storedShips[id];
    if(!player.dockedAt || !berth || berth.locationId!==player.dockedAt || berth.lost) return false;
    const hull=crewHull(player,id), stats=getEffectiveShipStats(hull), services=LOCATIONS[player.dockedAt].services;
    const repairs=repairCost(hull), refill=refillCost(hull);
    const cost=schoolService(save,berth)?Math.ceil((repairs+refill)/2):repairs+refill;
    berth.reason=repairs&&!services.repair?'Repairs unavailable':refill&&!services.ordnance?'Ordnance unavailable':
        cost>player.credits?'Insufficient credits':undefined;
    if(berth.reason) return false;
    charge(save,cost,'crewService');
    save.wing.service+=cost;
    fillLauncherMagazines(hull);
    captureEquipmentAmmo(hull);
    for(const gun of loadoutFor(hull).guns) {
        const key=weaponForOutfit(gun)?.ammoId;
        if(key) hull.ammo[key]=AMMO_CAPACITY[key];
    }
    Object.assign(berth.resources,{hull:stats.hull,shield:stats.shield,energy:stats.energyCapacity,
        ammo:hull.ammo,missiles:hull.missiles,launcherMagazines:hull.launcherMagazines});
    delete berth.wear;
    delete berth.resources.hullImpacts;
    delete berth.resources.fighterDamage;
    return true;
}
export const deductible = id => Math.round(SHIPS[shipModel(id)].price/4);
export function crewAction(save,action,id,ship) {
    const {player,wing}=save;
    if(!crewAvailable(save)||!player.dockedAt||!wing) return false;
    if(action==='buy')return buyForWing(save,ship,id);
    let pilot=wing.pilots.find(p=>p.id===id);
    if(action==='letter') return answerCrewStory(save,pilot,ship);
    if(action==='replace') {
        const berth=player.storedShips[ship];
        if(!berth?.lost || berth.lost!==id || !pilot || player.credits<deductible(ship)) return false;
        charge(save,deductible(ship),'crewHull');
        const hull=crewHull(player,ship), stats=getEffectiveShipStats(hull);
        clearLauncherMagazines(hull);
        captureEquipmentAmmo(hull);
        berth.resources={hull:stats.hull,energy:stats.energyCapacity,shield:stats.shield,
            ammo:{},missiles:0,launcherMagazines:hull.launcherMagazines};
        delete berth.lost;
        delete berth.wear;
        berth.locationId=player.dockedAt;
        if(!pilot.ship) {pilot.ship=ship;berth.wingId=id;}
        return true;
    }
    if(action==='service') return !!pilot?.ship && serviceCrew(save,pilot.ship);
    if(action==='bench' && pilot?.ship) {
        delete player.storedShips[pilot.ship].wingId;
        delete pilot.ship;
        return true;
    }
    if(!eligibleHulls(player).includes(ship)) return false;
    if(action==='hire') {
        if(pilot || wing.pilots.length>=wingSeats(save)) return false;
        pilot=crewOffers(save).find(p=>p.id===id);
        if(!pilot || player.credits<pilot.fee) return false;
        charge(save,pilot.fee,'crewHire');
        pilot.sorties=pilot.tier==='ace'?30:pilot.tier==='veteran'?10:0;
        wing.pilots.push(pilot);
    } else if(action!=='assign'|| !pilot || pilot.ship) return false;
    pilot.ship=ship;
    player.storedShips[ship].wingId=id;
    return true;
}

function readyCrew(save,port) {
    return save.wing.pilots.slice(0,wingSeats(save)).filter(pilot=>{
        const berth=save.player.storedShips[pilot.ship];
        return berth&&berth.locationId===port&&!berth.lost&&!berth.reason;
    });
}
export function startCrewSortie(save,port) {
    const {wing}=save;
    if(!wing || !wing.pilots.length || !crewAvailable(save)) return;
    wing.log=[];
    wing.deployed=[];
    wing.pay=wing.service=0;
    for(const pilot of readyCrew(save,port)) {
        wing.deployed.push(pilot.id);
        pilot.flight={};
    }
    for(const mission of save.activeMissions)
        if(wing.deployed.length>(mission.crewSeats??0)) mission.crewSeats=wing.deployed.length;
}
export function crewShare(save,gross,mission,preview=false) {
    if(!save.wing||mission?.kind==='race'||!crewAvailable(save))return 0;
    const port=save.player.dockedAt;
    const count=preview&&port?readyCrew(save,port).length:save.wing.deployed.length;
    return Math.floor(gross/10)*Math.min(2,Math.max(count,mission?.crewSeats||0));
}
export function shareAward(save,gross,mission) {
    const wing=save.wing;
    if(!wing || mission?.kind==='race' || !crewAvailable(save)) return;
    if(mission && gross>0)for(const p of wing.pilots)if(p.flight)p.flight.job=true;
    const pay=crewShare(save,gross,mission);
    if(pay>0) {charge(save,pay,'crewPay');wing.pay+=pay;}
}

// Purchase into a free berth. No trade-in, player cargo transfer or change
// to the cockpit. The quote is rechecked at the moment of purchase.
export function wingPurchase(save,model) {
    const p=save.player,port=LOCATIONS[p.dockedAt],ship=SHIPS[model];
    if(!crewAvailable(save)||!port?.services.shipyard||!dealerOpen(p)||!port.shipsForSale?.includes(model)
        || !ship || ship.npcOnly || ship.requiredFaction && (p.reputation[ship.requiredFaction]??0)<ship.requiredReputation)return;
    const id=p.ownedShips.includes(model)?model+'~2':model;
    if(p.ownedShips.includes(id))return;
    return {id,cost:dealerPrice(p,ship.price)};
}
function buyForWing(save,model,expected) {
    const quote=wingPurchase(save,model),p=save.player;
    if(!quote || quote.cost!==Number(expected) || p.credits<quote.cost)return false;
    const {id,cost}=quote;
    captureEquipmentAmmo(p);
    const fresh=createOutfittingState([model]);
    p.ownedShips.push(id);
    for(const table of ['loadouts','factory'])p.outfitting[table][id]=fresh[table][model];
    const berth=p.storedShips[id]={locationId:p.dockedAt,resources:{}};
    normalizeEquipmentInventory(p);
    const hull=crewHull(p,id),stats=getEffectiveShipStats(hull);
    fillLauncherMagazines(hull);captureEquipmentAmmo(hull);
    berth.resources={hull:stats.hull,shield:stats.shield,energy:stats.energyCapacity,missiles:hull.missiles,
        launcherMagazines:hull.launcherMagazines,ammo:{...AMMO_CAPACITY}};
    charge(save,cost,'crewHull');
    return true;
}

// Stage the chosen ship as the fitting context only. Commit inventory and
// that ship's magazines together without moving the pilot or the cargo.
export function refitStored(p,action,args) {
    const id=args.fitShip,berth=p.storedShips[id];
    if(!p.dockedAt || !berth || berth.lost || berth.locationId!==p.dockedAt || !['install','remove'].includes(action))
        return {ok:false,code:'Equipment unavailable.'};
    const draft=crewHull(p,id);
    const result=equipmentAction(draft,action,{...args,holdShip:p.shipId});
    if(!result.ok)return result;
    const stats=getEffectiveShipStats(draft);
    Object.assign(berth.resources,{hull:Math.min(draft.hull,stats.hull),shield:Math.min(draft.shield,stats.shield),
        energy:Math.min(draft.energy,stats.energyCapacity),launcherMagazines:draft.launcherMagazines,missiles:draft.missiles});
    berth.fittedDrones=true;
    p.inventory=draft.inventory;p.outfitting=draft.outfitting;p.droneFleet=draft.droneFleet;
    refreshInventoryProjection(p);
    return result;
}
