import {LOCATIONS, SHIPS} from './data.js';
import {seededRandom} from './random.js';
import {isTutorialActive} from './tutorialCampaign.js';
import {getEffectiveShipStats, repairCost, refillCost} from './shipStats.js';
import {loadoutFor} from './outfitting.js';
import {AMMO_CAPACITY, clearLauncherMagazines, fillLauncherMagazines, weaponForOutfit} from './weapons.js';
import {captureEquipmentAmmo} from './equipmentInventory.js';
import {recordSortieCredit} from './careerMetrics.js';
import {WING_ORDERS} from './wingOrders.js';

export const emptyWing = () => ({version:1, pilots:[], deployed:[], pay:0, service:0});
export const crewAvailable = save => !!save?.player && !save.arena && !isTutorialActive(save) && !save.player.raceReturn;
export const wingSeats = save => crewAvailable(save) && SHIPS[save.player.shipId]?.tier >= 2 ? 1 : 0;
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
        if(!WING_ORDERS.includes(p.order)) p.order='defensive';
        if(!['wing-a','wing-b'].includes(p.voiceId)) p.voiceId='wing-a';
        const berth=Object.hasOwn(stored,p.ship)?stored[p.ship]:null;
        if(!berth || berth.wingId || berth.lost) delete p.ship;
        else berth.wingId=p.id;
        wing.pilots.push(p);
        if(!save.player.dockedAt && Array.isArray(raw.deployed) && raw.deployed.includes(p.id)) wing.deployed.push(p.id);
    }
    for(const key of ['pay','service']) if(Number.isSafeInteger(raw[key]) && raw[key]>0) wing[key]=raw[key];
    return wing;
}
export function crewHull(player,id) {
    const berth=player.storedShips[id];
    return {...player,shipId:id,...berth.resources,ammo:{...berth.resources.ammo},
        launcherMagazines:structuredClone(berth.resources.launcherMagazines??{}),missiles:berth.resources.missiles??0};
}
export function eligibleHulls(player) {
    return Object.keys(player.storedShips??{}).filter(id=>{
        const berth=player.storedShips[id];
        return !berth.lost && !berth.wingId && berth.locationId===player.dockedAt && player.ownedShips.includes(id)
            && id!==player.shipId && SHIPS[id] && player.outfitting.loadouts[id];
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
    const repairs=repairCost(hull), refill=refillCost(hull), cost=repairs+refill;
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
    return true;
}
export const deductible = id => Math.round(SHIPS[id].price/4);
export function crewAction(save,action,id,ship) {
    const {player,wing}=save;
    if(!crewAvailable(save)||!player.dockedAt||!wing) return false;
    let pilot=wing.pilots.find(p=>p.id===id);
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
        wing.pilots.push(pilot);
    } else if(action!=='assign'|| !pilot || pilot.ship) return false;
    pilot.ship=ship;
    player.storedShips[ship].wingId=id;
    return true;
}

export function startCrewSortie(save,port) {
    const {wing,player}=save;
    if(!wing || !wing.pilots.length || !crewAvailable(save)) return;
    wing.deployed=[];
    wing.pay=wing.service=0;
    for(const pilot of wing.pilots.slice(0,wingSeats(save))) {
        const berth=player.storedShips[pilot.ship];
        if(!berth || berth.locationId!==port || berth.lost || berth.reason) continue;
        wing.deployed.push(pilot.id);
        pilot.flight={};
    }
    for(const mission of save.activeMissions)
        if(wing.deployed.length>(mission.crewSeats??0)) mission.crewSeats=wing.deployed.length;
}
export function shareAward(save,gross,mission) {
    const wing=save.wing;
    if(!wing || mission?.kind==='race' || !crewAvailable(save)) return;
    const seats=Math.min(2,Math.max(wing.deployed.length,mission?.crewSeats||0));
    const pay=Math.floor(gross/10)*seats;
    if(pay>0) {charge(save,pay,'crewPay');wing.pay+=pay;}
}
