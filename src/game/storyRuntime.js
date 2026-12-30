import {approaching,companionCall} from './companionRadio.js';
import {FLAGSHIP_GROUP} from './flagshipFleet.js';
import {retirePaulContracts} from './localContracts.js';
import {nearestWingThreat} from './wingOrders.js';
import {capitalHull,capitalMountPosition,COURIER_BAY,selectableMount} from './capitalHulls.js';
import {launchCargo} from './pickupLaunch.js';
import {HULL_NPC_FITS} from './enemyLoadouts.js';
import {REPAIR_DRONE_RANGE} from './repairDrones.js';
import {crippleDrive} from './weaponFlight.js';
import {stationApproach,reserveStationDock,updateStationDock} from './stationTraffic.js';
import {restoreNpcDrones} from './npcDrones.js';
import {checkpointShip,restoreEncounterMembers} from './frigateEncounters.js';
import {GRAVEYARD_MODEL_WRECKS} from './graveyardLayout.js';
import {Vector3,Quaternion} from 'three';
import {LOCATIONS} from './data.js';
import {isTutorialActive} from './tutorialCampaign.js';
import {memoryEncounterOpen} from './careerMemory.js';
import {HOSTILE_ENTRY} from './combatTravel.js';
import {formation,snapshot,restoreShip,startBattle,release} from './careerWaves.js';
import {normalizeStory,storyObjective,storyDestination,CLERK,ambush,CALL_DELAY,COPY,HOME,READ_SECONDS,RELAY,STORY_LINES,KEY,TAG_READ,WRECKS,MEETING,EXTRACTION,SPOOL,YARD,SURVEY,MEETING_CALLS,CONTACT_CALL} from './storyCampaign.js';
import {getLanguage,t} from './i18n.js';

function transmit(s,key,name,relation='story-friend',ship,duration=7000){
    const line=STORY_LINES[key];
    s.ui.showPilotLine(name,line.text[getLanguage()],relation,duration,true,undefined,undefined,name,ship?.id,false,line.speaker);
    s.nextChatterAt=s.save.world.time+9;
}

function depart(s,ship){
    if(!ship || ship.hull<=0)return;
    s.renderer.spawnHyperdriveStreak?.(ship.position,ship.velocity,undefined,ship.id);
    if(s.save.player.currentTargetId===ship.id)s.clearTarget();
    ship.hull=-1;
}

const a=new Vector3(),b=new Vector3();

function spawnPatrolShip(s,index,position,state){
    const ship=s.spawnShip('patrol',position,undefined,undefined,{tier:'novice',temperament:'steady'},
        {placed:true,faction:'concord',hostile:false,hullId:'talon',snapshot:state,fitSeed:s.save.world.seed+'-relay-'+index});
    Object.assign(ship,{id:'relay-patrol-'+index,relayPatrol:true,routineInspectionDone:true,catchCooldownUntil:Infinity,
        playerAwareness:1,playerSensorAwareness:1,resolvedPlayerLast:true,lastResolvedPlayer:[...s.save.player.position],
        playerIdentified:s.playerIdentityBroadcasting(),saidStanding:true});
    if(state){
        restoreShip(ship,state);
        for(const field of patrolFields)ship[field]=state[field];
        ship.jumpArrivalAt=undefined;
        ship.searchHold=!!(ship.inspection||ship.search);
        if(state.surrendered || state.poweredDown || state.captured || state.claimed){
            s.migrateDerelict(ship,state.captured || state.claimed);
            return null;
        }
    }else s.renderer.spawnHyperdriveStreak?.(position,ship.velocity,undefined,ship.id);
    return ship;
}
const patrolFields=['inspection','search','resolvedPlayerLast','lastResolvedPlayer','playerAwareness','playerIdentified','hostile','targetId','name'];
function patrolState(ship){
    if(!ship || ship.hull<=0 || ship.derelict)return null;
    const state=snapshot(ship);
    for(const field of patrolFields)state[field]=ship[field];
    return state;
}
function tickRelay(s,c,dt){
    const p=s.save.player;
    if(s.relayPatrol){
        const [lead]=s.relayPatrol;
        // A cancelled inspection releases the patrol to fight at the relay.
        if(lead?.hull>0 && !lead.hostile && (lead.inspection || s.patrolInspectionBlocked()))return;
        // An attacked patrol remains in the normal crime/combat simulation.
        for(const ship of s.relayPatrol)if(ship && !ship.hostile && !ship.surrendered && !ship.derelict)depart(s,ship);
        s.relayPatrol=undefined;
        delete c.patrol;
        c.cleared=true;
        s.persistSave();
        return;
    }
    if(p.systemId!=='meridian' || p.currentTargetId!==RELAY || s.autopilot)return;
    const range=s.playerStats().scanRange;
    if(a.fromArray(p.position).distanceToSquared(relayCenter)>range*range)return;
    if(c.tag){
        if(!c.tagRead)s.audio.play('scan');
        c.tagRead=(c.tagRead??0)+dt;
        if(c.tagRead>=TAG_READ-1e-6){
            c.step=8;
            delete c.tag;
            delete c.tagRead;
            s.selectTarget('location',storyDestination(s.save),'automatic');
            s.audio.play('confirm');
            s.ui.showStory({
                title:t('Maintenance tag · Tamsin Orl'),
                body:t('I’ve marked one ship for you. It met a courier at the Breakwater jump point. If anyone asks, you checked the battery.'),
                detail:t('The ship’s transponder code matches one in Paul’s survey log.'),
            });
            s.persistSave();
        }
        return;
    }
    if(!c.read)s.audio.play('scan');
    c.read=Math.min(c.cleared?READ_SECONDS:READ_SECONDS/2,c.read+dt);
    if(!c.cleared && c.read>=READ_SECONDS/2-1e-6){
        if(!memoryEncounterOpen(s) || s.distressSectorBusy() || s.patrolInspectionBlocked())return;
        if(s.save.world.time<(s.waveRetry??0))return;
        const entry=formation(s,2);
        if(!entry)return;
        c.read=READ_SECONDS/2;
        s.relayPatrol=entry.points.map((pos,i)=>spawnPatrolShip(s,i,pos));
        const [lead,wing]=s.relayPatrol;
        wing.convoyLeader=lead;wing.formationSlot=1;wing.formationPoint=[0,0,0];
        s.beginPatrolInspection(lead);
        s.persistSave();
    }else if(c.read>=READ_SECONDS-1e-6){
        c.read=READ_SECONDS;
        c.step=4;
        s.audio.music?.queueStory?.('reveal');
        if(!s.save.world.scannedNodes.includes(RELAY))s.save.world.scannedNodes.push(RELAY);
        s.selectTarget('location',CLERK,'automatic');
        s.setMonitorStatus(t('RELAY LOG SAVED'));
        s.audio.play('confirm');
        s.persistSave();
    }
}
const relayCenter=new Vector3(...LOCATIONS[RELAY].position);

const salvageFit={...HULL_NPC_FITS.torsas,drive:'engine-mk2',turret:'tracking-turret'};
function paul(s,position,state){
    const c=s.save.story.ch1;
    const ship=s.spawnCampaignCompanion('paul',[...position],{placed:true,physical:true,fit:salvageFit,fitSeed:s.save.world.seed+'-story-paul',snapshot:state});
    ship.storyWing=true;
    ship.jumpArrivalAt=undefined;
    ship.velocity.fill(0);
    ship.cargo={[SURVEY]:1};
    ship.repairDronesHeld=c.meeting<MEETING_CALLS.length;
    ship.holdFire=ship.pursuitHoldFire=!c.raid || c.demandUntil!=null;
    ship.id='last-call-paul';
    ship.combatFit.droneTypes=['repair','repair'];
    ship.combatFit.droneCount=2;
    if(state){
        restoreShip(ship,c.relocate?{...state,crippled:c.enginesOut}:state);
        if(!c.relocate && state.drones)restoreNpcDrones(s,ship,state.drones);
        ship.poweredDown=false;
        if(c.relocate)ship.velocity.fill(0);
    }
    if(c.enginesOut)crippleDrive(ship);
    s.storyPaul=ship;
    s.voice?.step?.('cairn-escort');
}


const field=new Vector3(...LOCATIONS[WRECKS].position);
const meeting=new Vector3(...LOCATIONS[MEETING].position);
const wreck=GRAVEYARD_MODEL_WRECKS.find(w=>w.class==='battleship');
const flagshipCenter=new Vector3(...wreck.local).add(field);
export const FLAGSHIP_POSITION=flagshipCenter.toArray();
const nose=new Vector3(0,0,-1);
const frigate=GRAVEYARD_MODEL_WRECKS.find(w=>w.id==='concord-frigate-epsilon-wreck');
// Open water on the Cairn side of the frigate, with a clear line from the flagship drop.
export const PAUL_POSITION=new Vector3(...frigate.local).add(field).add(new Vector3(-480,220,320)).toArray();
const yard=LOCATIONS[YARD],approach=stationApproach(YARD);
const surveyId=save=>'wreck-loot-'+save.world.seed+'-story-paul';
export function storySite(save){
    const c=save.story.ch1;
    if(c.relocate)return PAUL_POSITION;
    if(c.paulDead)return save.world.combatWrecks?.[surveyId(save)]?.position??c.raid?.battle.origin??PAUL_POSITION;
    return c.paul?.position??PAUL_POSITION;
}


// Fixed offsets from the flagship, in the same world axes as the graveyard.
// The outer edge of the torn hull below this drop provides immediate cover.
const flagshipDrop=new Vector3(1600,200,500).add(flagshipCenter);
const bridgeView=new Vector3(550,310,165).add(flagshipCenter);
export function setFlagshipEntry(s,position,orientation,obstacles){
    const point=flagshipDrop.clone();
    for(let i=0;i<10;i++,point.y+=40){
        if(!s.entryPositionClear(point,obstacles,s.playerSpawnClearance()+40))continue;
        position.copy(point);
        orientation?.setFromUnitVectors(nose,bridgeView.clone().sub(point).normalize());
        return true;
    }
    return false;
}

function banner(s,title,line){
    s.ui.showObjectiveBanner?.({kicker:t('The Last Call'),title:t(title),line:t(line),ms:6500});
}
function strip(s,ship,status,progress,tone='hostile',name=ship.name){
    if(s.save.world.time<(s.storyDisplayAt??0))return;
    s.storyDisplayAt=s.save.world.time+.1;
    s.ui.setObjectiveStrip?.({name,status,hull:ship.hull/ship.maxHull,
        shield:ship.maxShield?ship.shield/ship.maxShield:0,progress,tone});
}

function meetingRadio(s,c,range){
    const {world,player}=s.save;
    if(world.time<(c.radioAt??0) || s.missionCommsActive())return false;
    if(c.meeting>=CONTACT_CALL && (range>REPAIR_DRONE_RANGE || s.autopilot || !s.storyPaul))return false;
    if(c.meeting===MEETING_CALLS.length)return true;
    const call=MEETING_CALLS[c.meeting++];
    const key=call==='patch' && player.hull>=s.playerStats().hull-.001?'intact':call;
    transmit(s,key,'Paul','story-friend',s.storyPaul,8000);
    c.radioAt=world.time+8;
    if(call==='patch')s.storyPaul.repairDronesHeld=false;
    s.persistSave();
    return false;
}

// The escort uses the same radio and cooldown as tutorial flights. Only
// credit a diversion when a raider actually switches targets after a hit.
export function escortRadio(s,c,range){
    const now=s.save.world.time, ship=s.storyPaul;
    if(now<(s.escortAdviceAt??0))return;
    s.escortAdviceAt=now+.2;
    let key;
    if(ship && !c.paulDead && now>=(c.radioAt??0) && !c.clearedRaid){
        if(!c.raid && c.meeting>=CONTACT_CALL && range>REPAIR_DRONE_RANGE &&
            !approaching(s.save.player,ship.position))key='range';
        if(c.enginesOut && c.raid && c.demandUntil==null){
            let attackers=0,diverted=false;
            for(const h of s.ships){
                if(h.encounterId!=='last-call'||h.hull<=0||h.holdFire||h.poweredDown||h.surrendered||h.derelict)continue;
                if(h.targetId===ship.id)attackers++;
                if(h.targetId==='player' && h.storyRetaliateUntil>now)diverted=true;
            }
            if(attackers && (ship.hull<=ship.maxHull*.4 || attackers>=2 && ship.shield<=0) &&
                !diverted && !(now-s.lastPlayerGunAt<5))key='help';
            if(!attackers && diverted && c['heard-help'])key='saved';
            if(!key && !c['heard-help'] && range<=900 && ship.shield>0 && !ship.holdFire &&
                c.escortDistance && !c.relocate && c.raid.battle?.suspendedAt==null)key='escort';
        }
    }
    companionCall(s,c,key,ship,getLanguage(),key==='range'?12:key==='saved'?2:0);
}
function tickAmbush(s,c,dt){
    const {player,world}=s.save;
    if(player.systemId!==HOME || s.waveRestore)return;
    const now=world.time;
    const site=storySite(s.save);
    const range=a.fromArray(player.position).distanceTo(b.fromArray(s.storyPaul?.position??site));
    escortRadio(s,c,range);
    if(!c.raid && !c.clearedRaid && !c.paulDead){
        c.meeting??=0;
        if(!s.storyPaul && !s.autopilot && range<=900)paul(s,site,c.paul);
        if(!meetingRadio(s,c,range))return;
        // The physical tools can only work in contact. Losing both drones
        // must not strand the chapter with an unrepaired hull.
        if(player.hull<s.playerStats().hull-.001 && (!s.storyPaul.droneFleet ||
            Object.values(s.storyPaul.droneFleet.unitsById).some(unit=>unit.hull>0)))return;
    }
    if(!s.waveOwner && !c.clearedRaid){
        if(range>1000 || s.autopilot || s.waveRetry>now || !memoryEncounterOpen(s) || s.distressSectorBusy())return;
        const job=c.raid??ambush(world.seed);
        if(!startBattle(s,job))return;
        c.raid=job;
        if(!c.paulDead && !s.storyPaul)paul(s,site,c.paul);
        delete c.relocate;
        s.persistSave();
    }
    if(!c.clearedRaid && (!c.raid || s.waveOwner!==c.raid))return;
    if(c.paulDead){
        if(!c.cargo[SURVEY]){
            // Old interceptions did not leave a recoverable wreck.
            if(!s.save.world.combatWrecks?.[surveyId(s.save)])s.dropSurveyLog(site);
        }else if(c.clearedRaid)s.finishAmbush();
        return;
    }
    if(!s.storyPaul){
        if(s.autopilot || range>1200 && (!c.clearedRaid || c.relocate))return;
        paul(s,site,c.paul);
        delete c.relocate;
    }
    const ship=s.storyPaul;
    if(!c.warned && !c.enginesOut && c.demandUntil==null && now>=(c.radioAt??0) && !s.missionCommsActive()){
        transmit(s,'pursuit','Paul','story-friend',ship,8000);
        c.warned=true;
        c.radioAt=now+8;
        s.persistSave();
    }
    if(!c.enginesOut)return;
    const remaining=Math.max(0,a.fromArray(ship.position).distanceTo(b.fromArray(yard.position))-yard.dockRadius);
    if(!remaining && (c.clearedRaid || c.raid.battle.index===c.raid.plan.groups.length))return s.finishAmbush();
    if(c.clearedRaid){
        const danger=s.ships.some(h=>h.hostile && h.hull>0 && !h.surrendered && !h.poweredDown && !h.breakOffAt
            && a.fromArray(h.position).distanceToSquared(b.fromArray(ship.position))<=2000**2)
            || s.projectiles.some(h=>h.life>0 && h.targetId===ship.id);
        c.clearSeconds=danger?0:(c.clearSeconds??0)+dt;
        if(c.clearSeconds>=5-1e-6)return s.finishAmbush();
    }
    strip(s,ship,t('Cairn Yard · {distance} km',{distance:Math.ceil(remaining)}),1-Math.min(1,remaining/c.escortDistance),'friendly');
}

const courierEscort={...HULL_NPC_FITS.scrapper,missiles:1};
const interceptor={guns:['beam-emitter','beam-emitter','beam-emitter','beam-emitter'],power:'sustained-reactor',launcher:'seeker-launcher'};
const kestrelFit={guns:['pulse-cannon-t2','pulse-cannon-t2','gauss-cannon'],turret:'tracking-turret',power:'sustained-reactor',
    defense:'shield-mk2',drive:'thrusters-mk2',launchers:['swarm-launcher','seeker-launcher']};
function storyFighter(s,role,position,hullId,tier,name,voiceId){
    const ship=s.spawnShip('escort',position,undefined,name,{tier,temperament:'aggressive'},
        {hullId,voiceId,placed:true,physical:s.save.story.ch1.step===5,livery:'original',fitSeed:s.save.world.seed+'-'+s.save.story.ch1.step+'-'+role,
            fit:role==='kestrel'?kestrelFit:s.save.story.ch1.step===8?courierEscort:interceptor});
    return Object.assign(ship,{id:'last-call-'+role,storyRole:role,noSurrender:true,unmarked:true,dark:true,cargo:{},identifiedByPlayer:true});
}

// The first collision section is the detached bridge. Use its own pose,
// including the section offset and rotation, for the two cutting stations.
function cutter(s,side){
    const obstacles=s.activeFieldObstacles();
    const section=obstacles.find(h=>h.id===wreck.id+':section:0');
    const {qx,qy,qz,qw,hy}=section.box;
    const rotation=new Quaternion(qx,qy,qz,qw);
    const center=new Vector3(section.x,section.y,section.z),point=new Vector3();
    for(let y=hy;y<hy+500;y+=10){
        point.set(side*38,y,0).applyQuaternion(rotation).add(center);
        if(s.entryPositionClear(point,obstacles,20))break;
    }
    const ship=storyFighter(s,'cutter-'+side,point.toArray(),FLAGSHIP_GROUP.tug,'novice',t('Cutter tug'));
    Object.assign(ship,{storyRole:'tug',jumpArrivalAt:undefined,careerJump:false,mugCapable:false});
    ship.velocity.fill(0);
    return ship;
}

// The guards wait above the detached bridge. The three broadside stations
// face out across the approach, clear of the bridge and the carrier rails.
function blockade(s){
    const obstacles=s.activeFieldObstacles();
    const points=[];
    for(const [x,y,z,clearance] of [
        [430,620,20,30],[550,650,150,30],[390,620,320,30],
        [850,590,180,100],[815,500,-75,75],[770,480,490,75],
    ]){
        const point=new Vector3(x,y,z).add(flagshipCenter);
        while(!s.entryPositionClear(point,obstacles,clearance)){
            if(point.y>=flagshipCenter.y+y+500)return;
            point.y+=20;
        }
        points.push(point.toArray());
    }
    return {points};
}

function stationCapital(s,variant,position){
    const ship=s.spawnTrafficCapital(variant,position,false,{tier:'veteran'},true);
    Object.assign(ship,{id:'last-call-'+variant,storyRole:'blockade',hostile:true,authorizedTarget:true,
        identifiedByPlayer:true,careerJump:false,jumpArrivalAt:undefined,noSurrender:true});
    const outward=flagshipDrop.clone().sub(new Vector3(...position)).normalize();
    new Quaternion().setFromUnitVectors(new Vector3(1,0,0),outward)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),-.75)).toArray(ship.rotation);
    ship.velocity.fill(0);
    return ship;
}

// Put the courier just off the pilot's nose, clear of the gate on the usual
// approach. Use the capital formation width and orient its line across the
// arrival bearing, so the end ships stay in range on a side approach too.
function courierEntry(s){
    const p=s.save.player;
    const bearing=new Vector3(.55,.12,-1).setLength(HOSTILE_ENTRY)
        .applyQuaternion(new Quaternion().fromArray(p.rotation)).add(a.fromArray(p.position));
    return formation(s,5,bearing,null,null,null,true);
}

function beginScene(s,c){
    if(s.save.world.time<(s.waveRetry??0) || !memoryEncounterOpen(s) || s.distressSectorBusy())return;
    const flagship=c.step===5;
    const entry=flagship?blockade(s):courierEntry(s);
    if(!entry)return;
    const points=entry.points;
    const group=[];
    let target;
    if(flagship){
        // The player doesn't learn Corne's name in this chapter.
        target=storyFighter(s,'kestrel',points[1],FLAGSHIP_GROUP.leader,'ace',t('[no_ID] Artemis'),'vey-corne');
        group.push(target);
    }else{
        // Leave an empty formation slot between the capital hulls.
        target=s.spawnCorvette('drover',points[0]);
        const guard=s.spawnCorvette('siege',points[2]);
        for(const h of [target,guard]){
            const courier=h===target;
            Object.assign(h,{id:courier?'last-call-courier':'last-call-heimdall',storyRole:courier?'courier':'heimdall',hostile:true,authorizedTarget:true,
                careerJump:true,identifiedByPlayer:true,faction:'pirates',unmarked:true,cargo:{}});
            const bearing=a.fromArray(s.save.player.position).sub(b.fromArray(h.position)).normalize();
            if(courier)bearing.applyAxisAngle(new Vector3(0,1,0),2.12);
            new Quaternion().setFromUnitVectors(nose,bearing).toArray(h.rotation);
            if(courier){
                h.name=h.recognitionName=t('Unmarked courier');
                h.unmarked=true;
                h.cargoHolds=0;
                h.destination=b.fromArray(h.position).addScaledVector(bearing,5000).toArray();
                h.voiceId='courier-captain';
            }else h.name=h.recognitionName=t('Heimdall escort');
        }
        group.push(target,guard);
    }
    for(const i of [0,1]){
        const fighter=storyFighter(s,'guard-'+i,points[flagship?i*2:i+3],flagship?FLAGSHIP_GROUP.escort:'scrapper',
            flagship||i===0?'veteran':'novice',t('Unmarked escort')+' '+(i+1));
        if(!flagship){
            fighter.faction='alliance';
            fighter.formationSlot=i?1:-1;
            fighter.screenUntil=s.save.world.time+5;
        }
        group.push(fighter);
    }
    if(flagship){
        for(const h of group){
            h.jumpArrivalAt=undefined;
            h.velocity.fill(0);
            new Quaternion().setFromUnitVectors(nose,flagshipDrop.clone().sub(a.fromArray(h.position)).normalize()).toArray(h.rotation);
        }
        for(const [i,variant] of FLAGSHIP_GROUP.capitals.entries())group.push(stationCapital(s,variant,points[3+i]));
    }
    s.stageHunterGroup(group[0],group.slice(1));
    if(flagship)group.push(cutter(s,-1),cutter(s,1));
    s.storyGroup=group;
    c.scene={elapsed:0,attacked:false};
    if(flagship){
        transmit(s,'paulWarning','Paul','story-friend',undefined,4000);
        banner(s,'Flagship wreck','Hide in the wreck.');
    }else{
        s.selectTarget('ship',target.id,'mission');
        banner(s,'Unmarked courier',storyObjective(s.save));
    }
    s.persistSave();
}

// The saved extraction clock also marks which transmissions have played.
function flagshipRadio(s,target,prev,elapsed,cutting){
    if(prev<4 && elapsed>=4)transmit(s,'warning',target.name,'hostile',target,4000);
    else if(prev<30 && elapsed>=30 && cutting)transmit(s,'cutCore',t('Fleet comms'),'hostile',target);
}

function tickScene(s,c,dt){
    const flagship=c.step===5;
    if(!c.scene){
        if(s.save.player.systemId!==HOME || s.autopilot)return;
        const pos=a.fromArray(s.save.player.position);
        if(flagship ? s.activeInstanceId!==WRECKS || pos.distanceToSquared(flagshipCenter)>3000**2 : pos.distanceToSquared(meeting)>1200**2)return;
        return beginScene(s,c);
    }
    const target=s.storyGroup?.[0],scene=c.scene;
    const leaving=s.hyperdriveFx==='active' || a.fromArray(s.save.player.position).distanceToSquared(flagship?flagshipCenter:meeting)>(flagship?3000:5000)**2;
    if(leaving || flagship && !target)return flagship?s.leaveFlagship():s.finishCourier(true);
    if(flagship){
        const prev=scene.elapsed;
        scene.elapsed+=dt;
        if(scene.elapsed>=EXTRACTION-1e-6)return s.leaveFlagship();
        const cutting=s.storyGroup.some(h=>h.storyRole==='tug'&&h.hull>0);
        flagshipRadio(s,target,prev,scene.elapsed,cutting);
        strip(s,target,t(cutting?'Cutting · {seconds} s':'Grapple · {seconds} s',{seconds:Math.ceil(EXTRACTION-scene.elapsed)}),scene.elapsed/EXTRACTION);
    }else tickCourier(s,c,scene,dt);
}

function tickCourier(s,c,scene,dt){
    const lead=s.storyGroup[0];
    const courier=lead?.storyRole==='courier' && lead.hull>0 ? lead : undefined;
    if(courier && scene.attacked){
        scene.elapsed+=dt;
        if(scene.elapsed>=SPOOL-1e-6){
            if(!scene.keyId)return s.finishCourier();
            depart(s,courier);
            s.persistSave();
        }
    }
    if(scene.orderAt<=s.save.world.time && !s.missionCommsActive()){
        delete scene.orderAt;
        const guard=s.storyGroup.find(h=>h.storyRole==='heimdall' && h.hull>0);
        if(guard && s.storyGroup.some(h=>h.storyRole.startsWith('guard-') && h.hull>0))
            transmit(s,'recoverKey',guard.name,'hostile',guard,3500);
    }
    if(scene.keyId && !c.foundKey && !scene.keyLost && !s.pickups.some(p=>p.id===scene.keyId && p.life>0)){
        scene.keyLost=true;
        routeHome(s,scene.keyId);
        banner(s,'Key lost',storyObjective(s.save));
        s.persistSave();
    }
    if((c.foundKey || scene.keyLost) && !s.storyGroup.some(h=>h.storyRole!=='courier' && h.hull>0))
        return s.finishCourier();
    if(s.save.world.time<(s.storyDisplayAt??0))return;
    const status=courier?.hull>0 && scene.attacked?t(scene.keyId?'Courier {seconds}s':'Jump {seconds}s',{seconds:Math.ceil(SPOOL-scene.elapsed)}):'';
    if(scene.keyId){
        s.storyDisplayAt=s.save.world.time+.1;
        s.ui.setObjectiveStrip?.({name:t(c.foundKey?'Get away':scene.keyLost?'Key lost':'Pick up key'),status,
            tone:c.foundKey?'friendly':'hostile'});
    }else if(courier){
        const health=courier.capitalMountHull[COURIER_BAY.index]/COURIER_BAY.hull;
        s.storyDisplayAt=s.save.world.time+.1;
        s.ui.setObjectiveStrip?.({name:t('Cargo bay {percent}%',{percent:Math.ceil(health*100)}),status,
            shield:courier.maxShield?courier.shield/courier.maxShield:0,hull:health,tone:'hostile'});
    }
}

// Hand the lock from the objective to Helix once. Leave a pilot's combat
// target, deliberate unlock, other planned route or active jump alone.
function routeHome(s,objective){
    const {player,world}=s.save;
    const locked=player.currentTargetId===objective;
    if(!s.autopilot && !world.plannedSystemId && player.navTargetId===MEETING){
        if(locked)return s.selectTarget('location','helix','automatic');
        s.changeNavTarget('helix');
    }
    if(locked)s.clearTarget();
}

function dismissGroup(s,c){
    for(const ship of s.storyGroup??[])depart(s,ship);
    clearScene(s,c);
}

function clearScene(s,c){
    s.storyGroup=undefined;
    delete c.scene;
    s.ui.setObjectiveStrip?.(null);
}

export function storyStepPort(step,{briefed=false}={}){
    return [2,3,4].includes(step) || (step===7 && briefed) ? CLERK : 'helix';
}

export const StoryRuntimeMethods={
    async startStoryStep(step,options={}){
        const {player,world}=this.save;
        const port=storyStepPort(step,options);
        if(port!==player.dockedAt)this.dockAt(port,true);
        const {briefed,tag,loggedByConcord=true,copySurrendered,paulDead,part}=options;
        const escort=step===6 && part==='escort',pickup=step===6 && part==='pickup';
        this.save.story=normalizeStory({ch1:{version:3,step,briefed,tag,
            elapsed:step===0?CALL_DELAY-10:CALL_DELAY,read:step>=4?READ_SECONDS:0,
            loggedByConcord:step>=4 && loggedByConcord,copySurrendered:(step>=7 || escort || pickup) && copySurrendered,
            paulDead:pickup || step>=7 && paulDead,foundScrip:step>=7 || escort || pickup,
            meeting:part==='raid'||escort?MEETING_CALLS.length:step===6?CONTACT_CALL:0,clearedRaid:pickup,warned:escort,foundKey:step>=9}},world);
        const c=this.save.story.ch1;
        if(c.paulDead)retirePaulContracts(this.save);
        if(step>=4 && !world.scannedNodes.includes(RELAY))world.scannedNodes.push(RELAY);
        if(![0,3,5,6,8,10].includes(step) && !c.tag)return this.ui.refreshDock(this.save);
        if(!await this.launch())throw Error('Chapter test launch failed');
        // Use the real Helix departure and its one-shot transmission.
        if(step===10)return;
        const site=step===0?'helix':step===3 || c.tag?RELAY:step===8?MEETING:WRECKS;
        const position=new Vector3(...LOCATIONS[site].position);
        player.rotation=[0,0,0,1];
        if(step===5){
            const orientation=new Quaternion();
            this.setMourningEntryPosition(position,undefined,orientation);
            orientation.toArray(player.rotation);
        }
        else if(step===6){
            position.fromArray(PAUL_POSITION);
            position.z+=pickup?320:100;
            if(!part)player.hull=Math.max(1,player.hull-24);
        }else position.z+=site===RELAY?100:step===0?1500:750;
        player.position=position.toArray();
        player.velocity.fill(0);
        player.angularVelocity.fill(0);
        player.throttle=0;
        this.resetPlayerInterpolation(true);
        this.updateActiveInstance(true);
        this.selectTarget('location',site,'map');
        if(pickup)this.dropSurveyLog(PAUL_POSITION);
        if(escort){
            const job=c.raid=ambush(world.seed);
            job.battle={id:job.id,site:WRECKS,origin:[...player.position],index:2,arrivedAt:world.time,
                resolved:15,paid:0,loot:15,participated:true,survivors:job.plan.slots.map(()=>null)};
            this.updateStory(0);
        }
    },
    updateStory(dt){
        const {player,story,world}=this.save,c=story?.ch1;
        if(!c || story.awaitingSurvey || this.arena || player.dockedAt || player.hull<=0 || isTutorialActive(this.save))return;
        if(!c.step)c.elapsed=Math.min(CALL_DELAY,c.elapsed+dt);
        if(this.activeRace || player.raceReturn || world.distress?.active || this.playerDocking || this.galaxyJump)return;
        if(!c.step && c.elapsed>=CALL_DELAY-1e-6 && player.systemId===HOME && !this.distressSectorBusy()){
            c.step=1;
            transmit(this,'call','Mara Vek');
            this.persistSave();
        }else if(c.step===3 || c.step===7 && c.tag)tickRelay(this,c,dt);
        else if(c.step===5 || c.step===8)tickScene(this,c,dt);
        else if(c.step===6)tickAmbush(this,c,dt);
        else if(c.step===10 && c.departed && !this.distressSectorBusy()){
            c.step=11;
            this.audio.music?.queueStory?.('reprise');
            this.audio.play('lane-handshake');
            transmit(this,'lanes',t('Off-band signal'),'neutral');
            this.persistSave();
        }
    },
    checkpointStory(){
        const c=this.save.story?.ch1;
        if(this.relayPatrol)c.patrol=this.relayPatrol.map(patrolState);
        if(this.storyPaul?.hull>0){
            c.paul=snapshot(this.storyPaul);
            c.paul.drones=checkpointShip(this.storyPaul).drones;
        }
        if(c?.scene && this.storyGroup){
            const scene=c.scene;
            scene.members=this.storyGroup.filter(h=>h.hull>0).map(checkpointShip);
            if(c.step===8){
                const id=this.save.player.currentTargetId;
                scene.lock=id===scene.keyId || scene.members.some(m=>m.state.id===id) ? id : undefined;
                scene.mount=scene.lock && this.capitalSubtarget?.id===id?this.capitalSubtarget.index:undefined;
            }
        }
        if(this.storyDepartures){
            c.departures=this.storyDepartures.filter(h=>h.hull>0).map(checkpointShip);
            if(!c.departures.length){
                delete c.departures;
                this.storyDepartures=undefined;
            }
        }
    },
    restoreStory(){
        const c=this.save.story?.ch1;
        if(!c || this.save.player.dockedAt)return;
        if(c.patrol && this.save.player.systemId==='meridian'){
            this.relayPatrol=c.patrol.map((state,i)=>state && spawnPatrolShip(this,i,state.position,state));
            const [lead,wing]=this.relayPatrol;
            if(lead&&wing)Object.assign(wing,{convoyLeader:lead,formationSlot:1,formationPoint:[0,0,0]});
        }
        if(c.scene){
            this.storyGroup=restoreEncounterMembers(this,c.scene.members);
            const {lock,mount,keyId}=c.scene;
            const courier=this.storyGroup.find(h=>h.storyRole==='courier');
            if(courier){
                courier.cargoHolds=0;
                // A checkpoint from the engine objective can already be missing this pod.
                if(!keyId && courier.capitalMountHull[COURIER_BAY.index]===0)this.dropCourierKey(courier);
            }
            if(lock && !this.save.player.currentTargetId){
                const ship=this.storyGroup.find(h=>h.id===lock);
                if(ship){
                    this.applyTarget({kind:'ship',id:lock});
                    this.capitalSubtarget=selectableMount(ship,capitalHull(ship)?.mounts[mount])?{id:lock,index:mount}:undefined;
                }else if(lock===keyId)this.selectTarget('pickup',keyId,'automatic');
            }
        }
        if(c.departures)this.storyDepartures=restoreEncounterMembers(this,c.departures);
        if(c.paul && !c.relocate && this.save.player.systemId===HOME && (!c.raid || this.waveOwner===c.raid) &&
            !this.waveRestore && (c.raid || c.clearedRaid || a.fromArray(c.paul.position).distanceToSquared(b.fromArray(this.save.player.position))<1200**2))
            paul(this,c.paul.position,c.paul);
    },
    leaveFlagship(){
        const c=this.save.story.ch1;
        if(c.step!==5 || !c.scene)return;
        const p=this.save.player;
        const fleetLock=this.storyGroup?.some(h=>h.id===p.currentTargetId || h.id===this.lostTargetId);
        const lead=this.storyGroup?.[0];
        if(lead)transmit(this,'leave',lead.name,'hostile',lead);
        dismissGroup(this,c);
        c.step=6;
        c.meeting=0;
        c.radioAt=this.save.world.time+7;
        // Keep a deliberate jump or unrelated lock. The field's local fix
        // now points to Paul's frigate even when a fleet lock just cleared.
        if(!this.autopilot && (p.navTargetId===WRECKS || fleetLock && !this.save.world.plannedSystemId)){
            if(fleetLock)this.lostTargetId=undefined;
            if(!p.currentTargetId || fleetLock || p.currentTargetId===WRECKS)this.selectTarget('location',WRECKS,'automatic');
        }
        banner(this,'Core was removed',storyObjective(this.save));
        this.persistSave();
    },
    storyUnderFire(){
        const c=this.save.story.ch1;
        if(c.step!==8 || !c.scene || c.scene.attacked)return;
        c.scene.attacked=true;
        const courier=this.storyGroup[0];
        if(courier?.hull>0)transmit(this,'spool',t('Courier'),'hostile',courier,3500);
    },
    dropCourierKey(ship){
        const c=this.save.story.ch1,scene=c.scene;
        if(c.step!==8 || !scene || scene.keyId)return;
        if(!scene.attacked)this.storyUnderFire();
        const origin=capitalMountPosition(ship,COURIER_BAY.index,a).toArray();
        const pickup=launchCargo(this,ship,KEY,1,0,origin);
        scene.keyId=pickup.id;
        if(ship.hull>0 && !this.missionCommsActive())transmit(this,'bayLost',t('Courier'),'hostile',ship,3500);
        scene.orderAt=this.save.world.time+(ship.hull>0?3.5:0);
        if(this.save.player.currentTargetId===ship.id && this.capitalSubtarget?.index===COURIER_BAY.index)
            this.selectTarget('pickup',pickup.id,'automatic');
        this.storyDisplayAt=0;
        banner(this,'Cargo bay destroyed',storyObjective(this.save));
        if(ship.hull>0)this.persistSave();
    },
    collectCourierKey(pickup){
        const c=this.save.story.ch1;
        pickup.life=0;
        if(c.step!==8 || c.scene?.keyId!==pickup.id || c.foundKey)return;
        c.foundKey=true;
        c.cargo[KEY]=1;
        this.audio.play('pickup',.7);
        routeHome(this,pickup.id);
        this.storyDisplayAt=0;
        banner(this,'Key aboard',storyObjective(this.save));
        this.persistSave();
    },
    finishCourier(leaving=false){
        const c=this.save.story.ch1,scene=c.scene;
        if(c.step!==8 || !scene)return;
        const pickup=this.pickups.find(p=>p.id===scene.keyId);
        if(pickup)pickup.life=0;
        if(!c.foundKey && !scene.keyLost)routeHome(this,scene.keyId??this.storyGroup[0].id);
        if(!scene.keyId && !leaving){
            depart(this,this.storyGroup[0]);
            c.outboundVector=true;
            this.audio.play('scan');
        }
        // When the pilot stays to watch, let the surviving ships make their
        // own jumps. A lone courier still has to finish its original spool.
        let delay=0;
        for(const h of this.storyGroup){
            if(h.hull<=0)continue;
            if(leaving){
                if(this.save.player.currentTargetId===h.id)this.clearTarget();
                h.hull=-1;
            }else{
                h.breakOffAt=this.save.world.time+(h.storyRole==='courier'?SPOOL-scene.elapsed:++delay);
                h.holdFire=h.pursuitHoldFire=h.standingDown=true;
                h.targetId=undefined;
                (this.storyDepartures??=[]).push(h);
            }
        }
        clearScene(this,c);
        c.step=9;
        banner(this,c.foundKey?'Key aboard':c.outboundVector?'Outbound vector recorded':'Key lost',storyObjective(this.save));
        this.persistSave();
    },
    restartStoryEncounter(){
        // A tow is not a successful escape. In particular, leaveFlagship and
        // finishCourier would both advance the story and save it mid-recovery.
        const {player,story}=this.save,c=story?.ch1;
        if(!c)return;
        if(c.step===3){
            for(const ship of this.relayPatrol??[])if(ship)ship.hull=-1;
            this.relayPatrol=undefined;
            delete c.patrol;
            c.read=0;
            c.cleared=false;
        }else if(c.step===7 && c.tag){
            c.tagRead=0;
        }else if((c.step===5 || c.step===8) && c.scene){
            for(const ship of this.storyGroup??[])ship.hull=-1;
            if(c.step===8){
                const key=this.pickups.find(p=>p.id===c.scene.keyId);
                if(key)key.life=0;
                delete c.cargo[KEY];
                c.foundKey=false;
            }
            clearScene(this,c);
        }else if(c.step===6){
            // Preserve permanent story choices, including Paul's fate and
            // surrendering the copy, but discard all suspended wave state.
            if(this.storyPaul)this.storyPaul.hull=-1;
            this.storyPaul=undefined;
            for(const key of ['raid','demandUntil','paul','warned','radioAt','clearSeconds','escortDistance','relocate'])delete c[key];
            delete c['heard-help'];delete c['heard-saved'];
            c.clearedRaid=c.enginesOut=false;
            c.meeting=c.paulDead?MEETING_CALLS.length:0;
        }else return this.leaveStorySite();
        this.storyDisplayAt=0;
        player.currentTargetId=undefined;
        const destination=storyDestination(this.save);
        if(destination && LOCATIONS[destination].systemId===player.systemId)player.navTargetId=destination;
    },
    leaveStorySite(){
        if(this.storyDepartures){
            for(const h of this.storyDepartures)if(h.hull>0)h.hull=-1;
            this.storyDepartures=undefined;
            delete this.save.story.ch1.departures;
        }
        if(this.storyGroup){
            if(this.save.story.ch1.step===5)this.leaveFlagship();
            else this.finishCourier(true);
        }
        if(this.relayPatrol){
            const c=this.save.story.ch1;
            delete c.patrol;
            c.cleared=true;
            this.relayPatrol=undefined;
        }
        if(this.storyPaul)this.checkpointStory();
        this.storyPaul=undefined;
    },
    storyStandoff(group,restoring){
        const c=this.save.story.ch1;
        if(c.copySurrendered || restoring && c.demandUntil==null)return;
        const mug={demand:{kind:'cargo',commodity:COPY,quantity:1}};
        c.demandUntil??=this.save.world.time+9;
        for(const ship of group)Object.assign(ship,{mug,holdFire:true,demandUntil:c.demandUntil});
        if(!restoring){
            transmit(this,'demand',group[0].name,'hostile',group[0]);
            c.radioAt=this.save.world.time+7;
        }
    },
    refuseCopy(){
        const ship=this.ships.find(h=>h.mug?.demand.commodity===COPY);
        if(!ship)return false;
        this.endMugStandoff(ship);
        this.persistSave();
        return true;
    },
    surrenderCopy(){
        const c=this.save.story?.ch1;
        if(this.arena || this.save.player.dockedAt || !c?.cargo[COPY] || !c.raid || this.waveOwner!==c.raid
            || this.activeMugCargoCommodity()!==COPY || this.save.world.time>=c.demandUntil)return false;
        delete c.cargo[COPY];
        c.copySurrendered=true;
        const lead=this.ships.find(h=>h.mug?.demand.commodity===COPY);
        this.endMugStandoff(lead);
        transmit(this,'cleanup',lead.name,'hostile',lead);
        c.radioAt=this.save.world.time+7;
        this.persistSave();
        return true;
    },
    warnCapitalApproach(ship){
        transmit(this,'guard',ship.name,'hostile',ship);
    },
    disableStoryWing(){
        const ship=this.storyPaul,c=this.save.story.ch1;
        if(!ship || c.enginesOut || c.paulDead)return;
        c.enginesOut=true;
        crippleDrive(ship);
        c.escortDistance=Math.max(1,a.fromArray(ship.position).distanceTo(b.fromArray(yard.position))-yard.dockRadius);
        if(this.save.player.navTargetId===WRECKS){
            if(this.save.player.currentTargetId===WRECKS)this.selectTarget('location',YARD,'automatic');
            else this.changeNavTarget(YARD);
        }
        transmit(this,'engines','Paul','story-friend',ship);
        c.radioAt=this.save.world.time+8;
        this.persistSave();
    },
    flyStoryRetreat(ship,dt){
        // Travel steering keeps the turret live while the nose stays on Cairn.
        ship.holdFire=ship.pursuitHoldFire=false;
        ship.targetId=nearestWingThreat(this,ship)?.id;
        this.updateTravelAI(ship,dt,approach,ship.combatFit.stats.maxSpeed);
    },
    dockStoryWing(ship,dt){
        if(!ship.stationDock){
            if(a.fromArray(ship.position).distanceToSquared(b.fromArray(yard.position))>yard.dockRadius**2){
                this.updateTravelAI(ship,dt,approach,ship.combatFit.stats.maxSpeed);
                return;
            }
            if(!reserveStationDock(this,ship,YARD))return;
        }
        updateStationDock(this,ship,dt);
        if(ship.stationDock?.phase==='docked')ship.hull=-1;
    },
    dropSurveyLog(position){
        const wreck=this.addCareerWreck({name:'Paul · Memento',lootKey:'loot-'+this.save.world.seed+'-story-paul',
            hullId:'torsas',position,cargo:{[SURVEY]:1}},{blast:true});
        if(wreck)this.selectTarget('wreck',wreck.id,'automatic');
    },
    loseStoryWing(ship){
        const c=this.save.story.ch1;
        c.paulDead=true;
        this.audio.music?.queueStory?.('loss');
        retirePaulContracts(this.save);
        // The player can still see and hit Memento on its final approach
        // after Paul has already passed the log to them.
        if(ship.storyDocking)return this.persistSave();
        delete c.paul;
        this.storyPaul=undefined;
        if(this.save.player.currentTargetId===ship.id)this.clearTarget();
        this.ui.setObjectiveStrip?.(null);
        if(this.save.player.navTargetId===YARD)this.changeNavTarget(WRECKS);
        this.addCareerWreck(ship,{blast:true});
        if(c.clearedRaid)this.selectTarget('wreck',surveyId(this.save),'automatic');
        banner(this,'Paul is dead',storyObjective(this.save));
        this.publishCampaignWing();
        this.persistSave();
    },
    clearStoryRaid(){
        const c=this.save.story.ch1;
        delete c.raid;
        delete c.demandUntil;
        c.clearedRaid=true;
        if(c.paulDead && c.cargo[SURVEY])return this.finishAmbush();
        if(c.paulDead)this.selectTarget('wreck',surveyId(this.save),'automatic');
        this.persistSave();
    },
    finishAmbush(){
        const c=this.save.story.ch1;
        if(c.raid){
            for(const h of this.ships)if(h.encounterId===c.raid.id)depart(this,h);
            release(this,c.raid);
            delete c.raid;
        }
        if(!c.paulDead){
            const ship=this.storyPaul;
            transmit(this,'thanks','Paul','story-friend',ship);
            c.cargo[SURVEY]=1;
            ship.cargo={};
            ship.storyWing=ship.tutorialCompanion=false;
            ship.storyDocking=ship.repairDronesHeld=ship.holdFire=true;
            this.storyPaul=undefined;
        }
        for(const key of ['paul','meeting','radioAt','warned','escortDistance','clearedRaid','clearSeconds','relocate'])delete c[key];
        c.step=7;
        if(!c.paulDead)this.audio.music?.queueStory?.('homecoming');
        if(!this.autopilot)this.selectTarget('location','helix','automatic');
        this.ui.setObjectiveStrip?.(null);
        banner(this,c.paulDead?"Paul's survey log":'Paul is safe',storyObjective(this.save));
        this.publishCampaignWing();
        this.persistSave();
    },
};
