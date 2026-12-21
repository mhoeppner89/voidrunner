// The same unmarked group passes the carrier before the flagship extraction.
// Only the two interceptors ever leave formation to investigate the survey.
import {Euler,Quaternion,Vector3} from 'three';
import {LOCATIONS,SHIPS} from './data.js';
import {GRAVEYARD_MODEL_WRECKS} from './graveyardLayout.js';
import {graveyardWreckInteriorAt} from './worldData.js';
import {snapshot,restoreShip} from './careerWaves.js';
import {validSurvivor} from './warrantPlan.js';
import {groupRadio} from './combatRadio.js';
import {t} from './i18n.js';

export const FLAGSHIP_GROUP={
    leader:'lancer',escort:'demon',tug:'wayfarer',capitals:['rookery','ironjaw','barge'],
};
const {leader,escort,tug,capitals}=FLAGSHIP_GROUP;
const carrier=GRAVEYARD_MODEL_WRECKS.find(w=>w.id==='concord-carrier-wreck');
const attitude=new Euler(...carrier.rotation);
const field=LOCATIONS['mourning-line'].position;
const origin=new Vector3(...carrier.local).add(new Vector3(...field));
const direction=new Vector3(1,0,0).applyEuler(attitude);
const heading=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),direction);
const local=(x,y,z)=>new Vector3(x,y,z).applyEuler(attitude).add(origin);
// Continue the survey approach through the open side of the flight deck.
// The lower deck hides the entire crossing from the centre of the bay.
export const SURVEY_LOOKOUT=local(0,115,-185).toArray();
// Local offsets from Red Brigid. Keep the two lead escort slots first.
const slots=[
    [escort,185,40,65],[escort,155,-58,30],[leader,220,-5,0],
    [capitals[0],0,0,0,'frigate'],[capitals[1],95,66,-65,'corvette'],[capitals[2],-90,-70,55,'corvette'],
    [tug,-145,32,20],[tug,-196,-14,-20],
];
const scratch=new Vector3(),eye=new Vector3();
const seed=(s,index)=>s.save.world.seed+'-survey-'+index;

function positionFleet(fleet,now){
    const f=fleet.flags;
    // Ease towards the near end of the crossing while the pilot finds the bay.
    // Once underway the pass never rewinds, even if the pilot breaks cover.
    const start=f.fleetPassAt??now;
    const approach=290*Math.exp(-Math.max(0,start-f.fleetArrivedAt)/12);
    const speed=f.fleetPassAt==null?approach/12:26+approach/20;
    const x=-185-approach+(now-start)*speed;
    for(const ship of fleet.ships){
        scratch.copy(ship.station).addScaledVector(direction,x).toArray(ship.position);
        scratch.copy(direction).multiplyScalar(speed).toArray(ship.velocity);
    }
}

export function ensureSurveyFleet(s,flags){
    if(s.tutorialFleet)return;
    const now=s.save.world.time;
    // Legacy hide saves can already be partway through Paul's conversation.
    flags.fleetArrivedAt??=flags.hiddenSince??now;
    flags.fleetPassAt??=flags.hiddenSince;
    const ships=slots.map(([hullId,x,y,z,capitalClass],i)=>({
        id:'survey-fleet-'+i,hullId,variant:SHIPS[hullId]?.variant??hullId,
        capitalClass,
        role:'escort',faction:'pirates',livery:'original',surveyFlyby:true,
        station:local(x,y-20,z-830),position:[],rotation:heading.toArray(),velocity:[],hull:1,maxHull:1,
    }));
    const fleet=s.tutorialFleet={flags,ships,guards:[]};
    positionFleet(fleet,now);
    if(flags.fleetAlertAt!=null)deployScreen(s,fleet);
    if(flags.fleetGone)ships.length=0;
}

function deployScreen(s,fleet){
    const {flags,guards,ships}=fleet;
    const now=s.save.world.time;
    flags.fleetPassAt??=now;
    flags.fleetAlertAt??=now;
    for(const [index,slot] of ships.splice(0,2).entries()){
        if(flags['defeated-screen-'+index])continue;
        const fitSeed=seed(s,index),saved=s.save.world.surveyScreen?.[index];
        const state=saved && validSurvivor(saved,{fitSeed})?saved:undefined;
        const ship=s.spawnShip('escort',state?.position??slot.position,undefined,t('Unmarked escort')+' '+(index+1),
            {tier:'novice',temperament:'steady'},{hullId:escort,livery:'original',fitSeed,physical:true,placed:true,snapshot:state});
        Object.assign(ship,{id:slot.id,tutorialPatrol:true,tutorialEnemy:true,campaignCombat:true,tutorialEncounter:'screen',
            tutorialIndex:index,noSurrender:true,mugCapable:false,unmarked:true,dark:false,identifiedByPlayer:true,
            playerIdentified:true,playerAwareness:1,playerSensorAwareness:1,jumpArrivalAt:undefined,careerJump:false,
            tutorialDetectedUntil:Number.isFinite(state?.detectedUntil)?state.detectedUntil:now+10,
            rotation:slot.rotation,velocity:slot.velocity,destination:slot.station.addScaledVector(direction,3000).toArray()});
        if(state)restoreShip(ship,state);
        guards.push(ship);
    }
    if(guards.length)groupRadio(guards);
}

export function checkpointSurveyFleet(s){
    const fleet=s.tutorialFleet;
    if(!fleet?.guards.length)return;
    const states=s.save.world.surveyScreen=[];
    for(const ship of fleet.guards){
        if(ship.hull>0)states[ship.tutorialIndex]={...snapshot(ship),detectedUntil:ship.tutorialDetectedUntil};
        else fleet.flags['defeated-screen-'+ship.tutorialIndex]=true;
    }
}

export function clearSurveyFleet(s,coast=false){
    for(const ship of s.tutorialFleet?.guards??[]){
        if(s.save.player.currentTargetId===ship.id)s.clearTarget();
        if(s.lostTargetId===ship.id)s.lostTargetId=undefined;
        ship.hull=-1;
    }
    if(coast && s.tutorialFleet?.ships.length){
        s.tutorialFleet.guards.length=0;
        s.tutorialFleet.departing=true;
    }else s.tutorialFleet=undefined;
    delete s.save.world.surveyScreen;
}

function quiet(s){
    const p=s.save.player;
    return p.transponder===false && Math.hypot(...p.velocity)<12 && (s.playerEmissionHeat??0)<40 && !s.utilityActive;
}

const bayPosition=[0,0,0];
export function insideSurveyHangar(position){
    for(let i=0;i<3;i++)bayPosition[i]=position[i]-field[i];
    return graveyardWreckInteriorAt(bayPosition,5)===carrier.id;
}

export function surveyHidden(s){
    if(!quiet(s) || s.tutorialFleet?.flags.fleetFiredUntil>s.save.world.time)return false;
    return insideSurveyHangar(s.save.player.position);
}

export function advanceSurveyFleet(s){
    const fleet=s.tutorialFleet,{flags,ships}=fleet,now=s.save.world.time,p=s.save.player;
    positionFleet(fleet,now);
    const fired=fleet.fired || s.lastPlayerGunAt===now;
    fleet.fired=false;
    if(!fleet.departing){
        if(fired){
            // A burst can cool between radio ticks. Remember the shot even
            // when the pilot immediately cuts power again.
            flags.fleetFiredUntil=now+3;
            for(const ship of fleet.guards)ship.tutorialDetectedUntil=now+10;
        }
        if(fired || flags.hiddenSince!=null && !quiet(s))flags.hiddenSince=undefined;
    }
    if(!fired && now<fleet.nextScan)return;
    fleet.nextScan=now+.25;
    // Break pursuit as soon as the ship goes quiet. Waiting for the next
    // radio tick can give the escorts another shot and heat the hull again.
    if(fleet.guards.length && flags.hiddenSince==null && surveyHidden(s))flags.hiddenSince=now;
    if(!ships.length)return;
    eye.fromArray(p.position);
    // Keep the distant hulls out of reach, including on a deliberate rush.
    // Removing them through syncShips gives visible hulls their usual jump out.
    const close=ships.some(ship=>scratch.fromArray(ship.position).distanceToSquared(eye)<350**2);
    const passed=now-flags.fleetPassAt>46;
    if(fleet.departing){
        if(close || passed || s.activeInstanceId!=='mourning-line')s.tutorialFleet=undefined;
        return;
    }
    if(flags.fleetAlertAt==null){
        const range=s.playerExposureRange();
        const seen=now-flags.fleetArrivedAt>=20 && ships.some((ship,index)=>index<2 &&
            scratch.fromArray(ship.position).distanceToSquared(eye)<range*range && !s.lineBlocked(scratch,eye));
        if(fired || close || seen)deployScreen(s,fleet);
    }
    if(close || passed){
        flags.fleetGone=true;
        ships.length=0;
    }
}
