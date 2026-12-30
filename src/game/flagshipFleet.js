// The same unmarked group passes the carrier before the flagship extraction.
// The six warships switch from flyby poses to combat on detection. The two
// salvage tugs stay on their original course and clear the engagement.
import {Euler,Quaternion,Vector3} from 'three';
import {TRAFFIC_HULLS} from './corvetteMounts.js';
import {LOCATIONS,SHIPS} from './data.js';
import {GRAVEYARD_MODEL_WRECKS} from './graveyardLayout.js';
import {graveyardWreckInteriorAt} from './worldData.js';
import {snapshot,restoreShip} from './careerWaves.js';
import {validSurvivor} from './warrantPlan.js';
import {checkpointShip,restoreEncounterMembers} from './frigateEncounters.js';
import {SURVEY_HIDE_SECONDS} from './tutorialCampaign.js';
import {t} from './i18n.js';
import {distanceSq,interceptReach,radarGain,SENSOR_CLOSE_VISUAL_RANGE,SENSOR_HORIZON} from './sensors.js';

export const FLAGSHIP_GROUP={
    leader:'lancer',escort:'demon',tug:'wayfarer',capitals:['rookery','ironjaw','barge'],
};
const {leader,escort,tug,capitals}=FLAGSHIP_GROUP;
const carrier=GRAVEYARD_MODEL_WRECKS.find(w=>w.id==='concord-carrier-wreck');
const attitude=new Euler(...carrier.rotation);
const field=LOCATIONS['mourning-line'].position;
const origin=new Vector3(...carrier.local).add(new Vector3(...field));
const direction=new Vector3(1,0,0).applyEuler(attitude);
// Bank the broad decks toward the opening so the ships read in silhouette.
const heading=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),direction)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),-.59));
const local=(x,y,z)=>new Vector3(x,y,z).applyEuler(attitude).add(origin);
// Continue the survey approach through the open side of the flight deck.
// The lower deck hides the entire crossing from the centre of the bay.
export const SURVEY_LOOKOUT=local(0,115,-185).toArray();
// Both berths stay in the carrier frame when the pilot looks around.
export const PAUL_BERTH=local(67,104,-177).toArray();
export function atSurveyLookout(position,goal=SURVEY_LOOKOUT){
    return distanceSq(position,goal)<=34**2 && insideSurveyHangar(position);
}
// Hull centres in the carrier frame. Stagger ships along the lane and
// vertically across the opening, with room for the banked frigate's beam.
const slots=[
    [escort,272,95,-518],[escort,219,38,-520],[leader,319,128,-550],
    [capitals[0],0,116,-586,'frigate'],[capitals[1],137,63,-597,'corvette'],[capitals[2],-132,28,-555,'corvette'],
    [tug,-242,90,-585],[tug,-309,28,-552],
];
const warshipCount=slots.findIndex(([id])=>id===tug);
const scratch=new Vector3(),eye=new Vector3();
const seed=(s,index)=>s.save.world.seed+'-survey-'+index;

// No speed change when the frigate breaks formation to pursue.
const CRUISE=TRAFFIC_HULLS.rookery.speed;
const RESOLVE_RANGE=1550;
function positionFleet(fleet,now){
    const f=fleet.flags;
    // The formation keeps its course while the pilot enters the bay, hides
    // and leaves. Elapsed simulation time also restores the same pose on load.
    const speed=CRUISE;
    const x=fleet.along=(now-f.fleetArrivedAt)*speed-(f.fleetRunIn??1600);
    for(const ship of fleet.ships){
        scratch.copy(ship.station).addScaledVector(direction,x).toArray(ship.position);
        scratch.copy(direction).multiplyScalar(speed).toArray(ship.velocity);
    }
}

export function ensureSurveyFleet(s,flags,approaching=false,routeKm){
    if(s.tutorialFleet)return;
    const now=s.save.world.time;
    // Legacy hide saves can already be partway through Paul's conversation.
    // Start the whole formation beyond even an upgraded receiver. Keep
    // this origin across reloads, regardless of subsequent pilot motion.
    if(approaching && flags.fleetRunIn==null){
        const range=s.playerStats().radarRange;
        const pilot=eye.fromArray(s.save.player.position);
        // Schedule the pass from two legs out. Leave time to reach the bay
        // at the pilot's current cruising speed, even at partial throttle.
        const km=routeKm??pilot.distanceTo(scratch.fromArray(SURVEY_LOOKOUT));
        const approach=Math.max(25,Math.hypot(...s.save.player.velocity));
        let runIn=Math.max(1550,CRUISE*(km/approach+31));
        // Intersect each ship's track with the edge of the pilot's radar.
        for(const [,x,y,z] of slots){
            const offset=local(x,y,z).sub(pilot);
            const along=offset.dot(direction);
            const reachSq=(range+80)**2-(offset.lengthSq()-along*along);
            if(reachSq>0)runIn=Math.max(runIn,along+Math.sqrt(reachSq));
        }
        flags.fleetRunIn=runIn;
    }
    flags.fleetArrivedAt??=flags.hiddenSince??now;
    flags.fleetPassAt??=flags.hiddenSince;
    const ships=slots.map(([hullId,x,y,z,capitalClass],i)=>({
        id:'survey-fleet-'+i,hullId,variant:SHIPS[hullId]?.variant??hullId,
        capitalClass,
        role:'escort',faction:'pirates',livery:'original',surveyFlyby:true,
        station:local(x,y,z),position:[],rotation:heading.toArray(),velocity:[],hull:1,maxHull:1,
    }));
    const fleet=s.tutorialFleet={flags,ships,guards:[],approaching:approaching&&flags.fleetResolvedAt==null,
        phase:approaching?(flags.surveyIndex<5?'survey':'wait'):'pass'};
    positionFleet(fleet,now);
    if(flags.fleetAlertAt!=null)engageFleet(s,fleet);
    if(flags.fleetGone)ships.length=0;
}

function engageFleet(s,fleet){
    const {flags,guards,ships}=fleet;
    const now=s.save.world.time;
    flags.fleetPassAt??=now;
    flags.fleetAlertAt??=now;
    delete flags.hiddenSince;
    if(s.save.player.currentTargetId==='tutorial-hide')s.clearTarget();
    const paul=s.ships.find(h=>h.tutorialCompanion && h.storyPersonId==='paul');
    for(const [index,slot] of ships.splice(0,warshipCount).entries()){
        if(flags['defeated-screen-'+index])continue;
        const saved=s.save.world.surveyScreen?.[index];
        let ship,resume;
        if(slot.capitalClass){
            const state=saved?.state;
            resume=state?.id===slot.id && state.variant===slot.variant && state.hull>0
                && Array.isArray(state.capitalMountHull) && state.position?.length===3;
            ship=resume?restoreEncounterMembers(s,[saved])[0]
                :s.spawnTrafficCapital(slot.variant,slot.position,false,{tier:'veteran'},true);
        }else{
            // The first two indices and their equipment seeds also work with
            // saves from the earlier two-escort encounter.
            const fitSeed=seed(s,index),state=saved && validSurvivor(saved,{fitSeed})?saved:undefined;
            const lead=slot.hullId===leader;
            ship=s.spawnShip('escort',state?.position??slot.position,undefined,lead?t('[no_ID] Artemis'):t('Unmarked escort')+' '+(index+1),
                {tier:lead?'ace':'veteran',temperament:'aggressive'},
                {hullId:slot.hullId,livery:'original',fitSeed,physical:true,placed:true,snapshot:state});
            resume=!!state;
            if(state)restoreShip(ship,state);
            if(index===1 && paul)ship.tutorialPursuit=paul.id;
        }
        if(!resume){
            ship.rotation=slot.rotation;
            ship.velocity=slot.velocity;
        }
        Object.assign(ship,{id:slot.id,tutorialPatrol:true,tutorialEnemy:true,campaignCombat:true,tutorialEncounter:'screen',
            tutorialIndex:index,noSurrender:true,mugCapable:false,unmarked:true,hostile:true,dark:false,identifiedByPlayer:true,
            playerIdentified:true,jumpArrivalAt:undefined,careerJump:false,holdFire:false,pursuitHoldFire:false});
        guards.push(ship);
    }
    if(guards.length)s.stageHunterGroup(guards[0],guards.slice(1),{opening:false,restoring:!!s.save.world.surveyScreen});
    for(const ship of guards){
        // The ships saw the alarm from the flyby. They did not jump in with
        // a live feed of the pilot's position through the carrier walls.
        ship.entryIntelUntil=undefined;
        const contact=s.save.world.surveyScreen?.[ship.tutorialIndex]?.contact;
        if(contact?.last?.length!==3 || !contact.last.every(Number.isFinite) || !Number.isFinite(contact.awareness))continue;
        ship.playerAwareness=contact.awareness;
        ship.playerTrackOccluded=contact.occluded;
        ship.lastResolvedPlayer=[...contact.last];
        ship.playerIntelPosition=[...contact.last];
        if(ship.task?.kind==='hunt')ship.task.anchor=ship.playerIntelPosition;
        if(!s.shipTracksPlayer(ship))s.beginSearch(ship,contact.last,'hostile');
    }
}

export function surveyFleetDefeated(flags){
    if(flags.fleetAlertAt==null)return false;
    for(let i=0;i<warshipCount;i++)if(!flags['defeated-screen-'+i])return false;
    return true;
}

export function checkpointSurveyFleet(s){
    const fleet=s.tutorialFleet;
    if(!fleet?.guards.length)return;
    const states=s.save.world.surveyScreen=[];
    for(const ship of fleet.guards){
        if(ship.hull<=0){fleet.flags['defeated-screen-'+ship.tutorialIndex]=true;continue;}
        const state=states[ship.tutorialIndex]=ship.capitalClass?checkpointShip(ship):snapshot(ship);
        if(ship.lastResolvedPlayer)state.contact={last:[...ship.lastResolvedPlayer],awareness:ship.playerAwareness,occluded:ship.playerTrackOccluded};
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

export function finishSurveyPatrol(s,flags,coast){
    s.ui.setRunInbound?.(null);
    clearSurveyFleet(s,coast);
    delete flags.fleetLostAt;
    s.handleTutorialEvent('patrol-passed');
}

export function surveyStopped(p){
    return (p.throttle??0)<=.01 && Math.hypot(...p.velocity)<3;
}

function silent(s){
    return s.save.player.transponder===false && !s.afterburning && (s.playerEmissionHeat??0)<40 && !s.utilityActive;
}

function quiet(s){
    return silent(s) && surveyStopped(s.save.player);
}

// Use the same contacts as combat. A hunter searching its last fix (or
// fighting Paul) doesn't necessarily know where the pilot is now.
function updatePursuit(s,fleet,now,signal){
    if(!signal && silent(s) && !s.autopilot && s.save.player.hull>0){
        let tracked=false;
        for(const guard of fleet.guards){
            if(guard.hull>0 && !guard.poweredDown && s.shipTracksPlayer(guard)){tracked=true;break;}
        }
        if(!tracked){
            fleet.flags.fleetLostAt??=now;
            return;
        }
    }
    fleet.flags.fleetLostAt=undefined;
}

const bayPosition=[0,0,0];
export function insideSurveyHangar(position){
    for(let i=0;i<3;i++)bayPosition[i]=position[i]-field[i];
    return graveyardWreckInteriorAt(bayPosition,5)===carrier.id;
}

// The marker guides a moving pilot to the best view. Once stopped,
// any berth inside the hangar is good enough for Paul's conversation.
export function settledInHangar(p,goal){
    return surveyStopped(p) ? insideSurveyHangar(p.position) : atSurveyLookout(p.position,goal);
}

export function surveyHidden(s){
    if(!quiet(s) || s.tutorialFleet?.flags.fleetAlertAt!=null)return false;
    return insideSurveyHangar(s.save.player.position);
}

export function advanceSurveyFleet(s){
    const fleet=s.tutorialFleet,{flags,ships}=fleet,now=s.save.world.time,p=s.save.player;
    positionFleet(fleet,now);
    // A single simulation step can give us away, even between sensor scans.
    // Turning in place is safe. Thrust and ID change the detectable range.
    if(fleet.approaching){
        // A single bearing until the front rank is near enough to separate.
        // Paul can also resolve it from the carrier if the player flew away.
        eye.fromArray(p.position);
        let nearest=Infinity;
        fleet.contact=undefined;
        for(const ship of ships){
            const d=scratch.fromArray(ship.position).distanceToSquared(eye);
            if(d<nearest){nearest=d;fleet.contact=ship.position;}
        }
        if(nearest>s.playerStats().radarRange**2)fleet.contact=undefined;
        const nearCarrier=fleet.phase==='wait' && fleet.along>=-1100;
        if(!nearCarrier && nearest>RESOLVE_RANGE**2 && !(fleet.contact&&(fleet.fired||fleet.pulsed||s.afterburning))){
            fleet.fired=fleet.pulsed=false;
            return;
        }
        fleet.approaching=false;
        flags.fleetResolvedAt=now;
    }
    // Don't fly past cover just to tick off the old observation point.
    if(fleet.phase==='wait'||fleet.phase==='survey'&&flags.surveyIndex===4){
        fleet.phase='pass';
        s.handleTutorialEvent('patrol-arrived');
    }
    const signal=fleet.fired || s.lastPlayerGunAt===now || s.afterburning || fleet.pulsed;
    const pulse=fleet.pulsed;
    const shot=fleet.fired || s.lastPlayerGunAt===now;
    const checkNow=signal || flags.hiddenSince!=null && !quiet(s);
    fleet.fired=fleet.pulsed=false;
    // The tugs can be long gone before the last fighter loses contact.
    // Check every fixed step, independently of the flyby's 4 Hz scan.
    if(!fleet.departing && flags.fleetAlertAt!=null){
        updatePursuit(s,fleet,now,signal);
        // Resolve on the step that earns the escape. Contact on the next
        // step must not undo it while waiting for the next radio update.
        if(fleet.phase==='pass' && flags.fleetLostAt!=null && now-flags.fleetLostAt>=SURVEY_HIDE_SECONDS){
            finishSurveyPatrol(s,flags,true);
            return;
        }
    }
    if(!fleet.departing && checkNow)flags.hiddenSince=undefined;
    if(!checkNow && now<fleet.nextScan)return;
    fleet.nextScan=now+.25;
    if(!ships.length){if(fleet.departing)s.tutorialFleet=undefined;return;}
    eye.fromArray(p.position);
    // Tugs stay on course when pursued. Retire only out of sight.
    const passed=fleet.along>2700 && ships.every(ship=>scratch.fromArray(ship.position).distanceToSquared(eye)>2700**2);
    if(fleet.departing){
        if(passed || s.activeInstanceId!=='mourning-line')s.tutorialFleet=undefined;
        return;
    }
    if(flags.fleetAlertAt==null){
        // The hull can scatter a passive return, but it never makes the
        // pilot immune. A solid deck also blocks a flash or a radar pulse.
        const range=Math.max(SENSOR_CLOSE_VISUAL_RANGE,s.playerExposureRange(),
            pulse?interceptReach(radarGain(s.playerStats())):0,shot || s.afterburning?SENSOR_HORIZON:0);
        const seen=ships.some((ship,index)=>index<warshipCount &&
            scratch.fromArray(ship.position).distanceToSquared(eye)<=range*range && !s.lineBlocked(scratch,eye));
        if(seen){
            if(s.ui.commsMessage?.portraitIdentity==='Paul')s.ui.clearPilotLine?.();
            engageFleet(s,fleet);
            s.warnSurveyFleet();
        }
    }
    if(passed){
        flags.fleetGone=true;
        ships.length=0;
    }
}
