// Review starts for the bar regulars: game.html?test=regulars. Every start
// builds a fresh career, so a reload repeats the same evening.
import {Quaternion,Vector3} from 'three';
import {LOCATIONS} from './data.js';
import {normalizeDroneFleet} from './droneData.js';
import {normalizeEquipmentInventory} from './equipmentInventory.js';
import {createOutfittingState,projectLegacyWeaponId} from './outfitting.js';
import {playtestList} from './playtestList.js';
import {createNewSave} from './save.js';
import {getEffectiveShipStats} from './shipStats.js';
import {fillLauncherMagazines} from './weapons.js';
import {regularState,STAY} from './barRegulars.js';
import {BERTH} from './barFlight.js';

const favours=['pump-taken','pump-delivered','pump-truth','sheet-bought','sheet-told','filters-clean','kit-call','amos-patrol','cass-lent','cass-licensed','cass-wing'];
// `turn` picks a stay on everybody's round, so the right people share a room.
export const regularStarts=[
    {id:'first',port:'helix',turn:0,met:[],facts:[],label:'First evening at Helix',
        description:'A new career. Gage deals cards at the table and Cass is in the same bar.'},
    {id:'pump',port:'helix',turn:1,met:['gage'],facts:['gage-past'],label:'Gage’s pump',
        description:'A second visit. Gage has something on his mind, and Suki sits in the same bar.'},
    {id:'crates',port:'vesper',turn:0,met:[],facts:[],label:'Kit’s crates',
        description:'Kit Sayer has a delivery for Azure. Pearl is at the bar too.'},
    {id:'statement',port:'helix',turn:3,met:['gage','suki','pearl','amos'],
        facts:['gage-past','suki-won','pump-taken','pump-delivered','pump-truth','named-pearl','pearl-asked','statement-taken'],label:'Eight years',
        description:'You hold the paper Gage signed. He and Pearl are both here.'},
    {id:'marigold',flight:true,turn:1,met:['gage','suki'],facts:['suki-raids','sheet-bought','run-accepted'],label:'The Marigold',
        description:'Two flights of raiders, and her pump fails on the way.'},
    {id:'marigold-friends',flight:true,turn:1,met:['gage','suki','pearl','amos','kit','cass'],
        facts:['suki-raids','run-accepted',...favours],label:'The Marigold with friends',
        description:'The same flight after every favour. Cass, a patrol and the new pump are there.'},
    {id:'schedule',flight:true,ambush:true,turn:1,met:['gage','pearl'],facts:['pearl-asked','statement-taken','pearl-lied'],label:'Pearl’s customers',
        description:'You lied to Pearl. Somebody has bought your flight plan.'},
    {id:'after',port:'vesper',turn:2,met:['gage','suki','pearl'],
        facts:['gage-past','suki-won','suki-raids','run-accepted','run-stalled','run-lost','used-decoy'],label:'After the Marigold',
        description:'She was lost. Suki flies for the colony now and Gage has heard.'},
];
const ships={hestia:'wayfarer',mercury:'talon'};

export function createRegularStart(start,{seed=718,ship='hestia'}={}){
    const save=createNewSave(seed,{tutorial:false}),p=save.player,{world}=save;
    const shipId=ships[ship]??ships.hestia;
    if(p.shipId!==shipId){
        Object.assign(p,{shipId,ownedShips:[shipId],outfitting:createOutfittingState([shipId]),inventory:undefined,equipment:[]});
        p.weaponId=projectLegacyWeaponId(p);
        p.droneFleet=normalizeDroneFleet(undefined,p.outfitting.loadouts,{grantInitial:true,activeShipId:shipId});
        normalizeEquipmentInventory(p);
        fillLauncherMagazines(p);
        const stats=getEffectiveShipStats(p);
        Object.assign(p,{hull:stats.hull,shield:stats.shield,energy:stats.energyCapacity});
    }
    if(start.id!=='first')p.credits=12000;
    world.time=start.turn*STAY+(start.turn?60:0);
    const state=regularState(save),before=Math.max(0,world.time-300);
    for(const key of start.met)(world.npcMemory??={})['regular-'+key]={met:true,metAt:before,lastTalkedAt:before,talks:1,topics:{}};
    for(const fact of start.facts)state.facts[fact]=before;
    const port=start.port??'helix',place=LOCATIONS[port];
    Object.assign(p,{dockedAt:port,lastDockedAt:port,systemId:place.systemId,position:[...place.position],navTargetId:port,currentTargetId:undefined});
    if(start.flight){
        delete p.dockedAt;
        // Outside the point where Suki starts her drive, looking at her.
        const approach=new Vector3(...place.position).sub(new Vector3(...BERTH)).normalize();
        p.position=new Vector3(...BERTH).addScaledVector(approach,start.ambush?6000:1500).toArray();
        p.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),approach.negate()).toArray();
        p.velocity=[0,0,0];
        if(start.ambush)state.ambushAt=world.time+8;
    }
    return save;
}

function showList(params,error){
    document.title='Wild Wild Space — Bar regulars';
    const {page,line}=playtestList();
    line('h1','The regulars');
    if(error)line('p',error);
    line('p','These scenes use a separate save. Reload to start the same evening again. Open the game normally to return to your career.');
    const list=line('ol','');
    for(const start of regularStarts){
        const row=line('li','',list);
        row.style.paddingBlock='5px';
        for(const ship of start.flight?Object.keys(ships):['']){
            const query=new URLSearchParams({test:'regulars',scene:start.id});
            if(ship)query.set('ship',ship);
            if(params.has('seed'))query.set('seed',params.get('seed'));
            const link=line('a',start.label+(ship?' · '+ship[0].toUpperCase()+ship.slice(1):''),row);
            link.href='?'+query;
            link.style.cssText='color:#8edaff;margin-right:1em';
        }
        row.append(start.description);
    }
    document.body.replaceChildren(page);
}

export function regularsPlaytest(params){
    const id=params.get('scene'),start=regularStarts.find(entry=>entry.id===id);
    if(!start)return showList(params,id && 'Unknown start: '+id);
    const seed=Number(params.get('seed') || 718);
    if(!Number.isSafeInteger(seed))return showList(new URLSearchParams(),'Use a whole number for the seed.');
    document.title='Wild Wild Space — '+start.label+' · '+seed;
    return {
        save:createRegularStart(start,{seed,ship:params.get('ship')??undefined}),
        stage(session){session.persistSave();},
    };
}
