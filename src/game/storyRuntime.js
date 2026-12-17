import {retirePaulContracts} from './localContracts.js';
import {restoreNpcDrones} from './npcDrones.js';
import {checkpointShip,restoreEncounterMembers} from './frigateEncounters.js';
import {GRAVEYARD_MODEL_WRECKS} from './graveyardLayout.js';
import {Vector3,Quaternion} from 'three';
import {LOCATIONS} from './data.js';
import {isTutorialActive} from './tutorialCampaign.js';
import {memoryEncounterOpen} from './careerMemory.js';
import {formation,snapshot,restoreShip,startBattle} from './careerWaves.js';
import {normalizeStory,storyObjective,storyDestination,CLERK,ambush,CALL_DELAY,COPY,HOME,READ_SECONDS,RELAY,STORY_LINES,KEY,TAG_READ,WRECKS,MEETING,EXTRACTION,SPOOL,COVER} from './storyCampaign.js';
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
            banner(s,'Breakwater Jump Point','An unregistered ship met the raiders here.');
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
        if(!s.save.world.scannedNodes.includes(RELAY))s.save.world.scannedNodes.push(RELAY);
        s.selectTarget('location',CLERK,'automatic');
        s.setMonitorStatus(t('RELAY LOG SAVED'));
        s.audio.play('confirm');
        s.persistSave();
    }
}
const relayCenter=new Vector3(...LOCATIONS[RELAY].position);

function paul(s,position,state){
    const ship=s.spawnCampaignCompanion('paul',position,{placed:true,fitSeed:s.save.world.seed+'-story-paul',snapshot:state});
    ship.storyWing=true;
    ship.id='last-call-paul';
    ship.combatFit.droneTypes=['repair','repair'];
    ship.combatFit.droneCount=2;
    if(state){
        restoreShip(ship,state);
        if(state.drones)restoreNpcDrones(s,ship,state.drones);
        ship.poweredDown=false;
        ship.jumpArrivalAt=undefined;
    }else ship.careerJump=true;
    s.storyPaul=ship;
}


const field=new Vector3(...LOCATIONS[WRECKS].position);
const meeting=new Vector3(...LOCATIONS[MEETING].position);
const wreck=GRAVEYARD_MODEL_WRECKS.find(w=>w.class==='battleship');
const flagshipCenter=new Vector3(...wreck.local).add(field);
export const FLAGSHIP_POSITION=flagshipCenter.toArray();
const nose=new Vector3(0,0,-1);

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
function strip(s,ship,status,progress,tone='hostile'){
    if(s.save.world.time<(s.storyDisplayAt??0))return;
    s.storyDisplayAt=s.save.world.time+.1;
    s.ui.setObjectiveStrip?.({name:ship.name,status,hull:ship.hull/ship.maxHull,
        shield:ship.maxShield?ship.shield/ship.maxShield:0,progress,tone});
}

function tickAmbush(s,c,dt){
    if(s.save.player.systemId!==HOME)return;
    const pos=a.fromArray(s.save.player.position);
    if(!s.waveOwner && !c.clearedRaid){
        if(pos.distanceToSquared(field)<5500**2 || s.waveRestore || s.waveRetry>s.save.world.time)return;
        if(!c.raid && s.hyperdriveDestination().id!=='helix')return;
        // A suspended raid can resume in normal flight, but must never
        // intercept the escape leg again. Let the pilot finish spooling.
        if(s.autopilot && (s.hyperdriveFx!=='active' || s.laneJob || c.raid))return;
        if(!memoryEncounterOpen(s) || s.distressSectorBusy({cruiseIntercept:s.autopilot}))return;
        const job=c.raid??ambush(s.save.world.seed);
        if(!startBattle(s,job))return;
        // Comms, incoming rounds and formation retries can all delay entry.
        // Only a flight that actually arrived can pull the pilot out of cruise.
        if(s.autopilot)s.disengageHyperdrive({intercept:true});
        c.raid=job;
        s.persistSave();
    }
    if(s.waveRestore || c.paulDead || (!c.clearedRaid && (s.waveOwner!==c.raid || c.raid.battle.index<2)))return;
    if(!s.storyPaul)s.joinStoryWing();
    const ship=s.storyPaul;
    if(!ship)return;
    const battle=c.raid?.battle;
    // The second pair can hit the threshold themselves. Their last pass
    // still breaks the drives if the pilot shoots them down unusually fast.
    if(!c.enginesOut && (!battle || battle.index>=3 || (battle.resolved&12)===12 || s.save.world.time-battle.arrivedAt>=12))
        s.disableStoryWing();
    if(!c.enginesOut)return;
    c.cover=Math.min(COVER,(c.cover??0)+dt);
    if(c.clearedRaid){
        const nearby=s.ships.some(h=>h.hostile && h.hull>0 && !h.surrendered && !h.captured && !h.poweredDown && !h.breakOffAt
            && a.fromArray(h.position).distanceToSquared(b.fromArray(ship.position))<=2000**2);
        c.clearSeconds=nearby?0:(c.clearSeconds??0)+dt;
        if(c.clearSeconds>=5-1e-6)return s.finishAmbush();
    }
    if(c.clearedRaid)strip(s,ship,t('Cover Paul · {seconds} s',{seconds:Math.ceil(5-c.clearSeconds)}),c.clearSeconds/5,'friendly');
    else strip(s,ship,c.cover>=COVER-1e-6?t('Drive off the unmarked ships.'):t('Cover Paul · {seconds} s',{seconds:Math.ceil(COVER-c.cover)}),c.cover/COVER,'friendly');
}

const interceptor={guns:['beam-emitter','beam-emitter','beam-emitter','beam-emitter'],power:'sustained-reactor',launcher:'seeker-launcher'};
const kestrelFit={guns:['pulse-cannon-t2','pulse-cannon-t2','gauss-cannon'],turret:'tracking-turret',power:'sustained-reactor',
    defense:'shield-mk2',drive:'thrusters-mk2',launchers:['swarm-launcher','seeker-launcher']};
function storyFighter(s,role,position,hullId,tier,name,voiceId){
    const ship=s.spawnShip('escort',position,undefined,name,{tier,temperament:'aggressive'},
        {hullId,voiceId,placed:true,physical:s.save.story.ch1.step===5,livery:'original',fitSeed:s.save.world.seed+'-'+s.save.story.ch1.step+'-'+role,
            fit:role==='kestrel'?kestrelFit:role.startsWith('guard-')?interceptor:undefined});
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
    const ship=storyFighter(s,'cutter-'+side,point.toArray(),'wayfarer','novice',t('Cutter tug'));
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

function beginScene(s,c){
    if(s.save.world.time<(s.waveRetry??0) || !memoryEncounterOpen(s) || s.distressSectorBusy())return;
    const flagship=c.step===5;
    const entry=flagship?blockade(s):formation(s,5);
    if(!entry)return;
    const points=entry.points;
    const group=[];
    let target;
    if(flagship){
        // The player doesn't learn Corne's name in this chapter.
        target=storyFighter(s,'kestrel',points[1],'lancer','ace',t('Unmarked Artemis'),'vey-corne');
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
            }
        }
        group.push(target,guard);
    }
    for(const i of [0,1]){
        const fighter=storyFighter(s,'guard-'+i,points[flagship?i*2:i+3],flagship?'demon':'scrapper',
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
        group.push(stationCapital(s,'rookery',points[3]),stationCapital(s,'ironjaw',points[4]),stationCapital(s,'barge',points[5]));
    }
    s.stageHunterGroup(group[0],group.slice(1));
    if(flagship)group.push(cutter(s,-1),cutter(s,1));
    s.storyGroup=group;
    c.scene={elapsed:0,attacked:false};
    if(flagship){
        transmit(s,'paulWarning','Paul','story-friend',undefined,4000);
        banner(s,'Flagship wreck','Get clear of the wreck.');
    }else banner(s,'Unmarked courier','Disable the courier’s engines before it jumps.');
    s.persistSave();
}

// The saved extraction clock also marks which transmissions have played.
// The two short opening calls leave the recognition and first launch at 8 s.
function flagshipRadio(s,target,prev,elapsed,cutting){
    if(prev<4 && elapsed>=4)transmit(s,'warning',target.name,'hostile',target,4000);
    else if(prev<8 && elapsed>=8)transmit(s,'recognize',target.name,'hostile',target);
    else if(prev<15.5 && elapsed>=15.5)transmit(s,'paulCore','Paul');
    else if(prev<23 && elapsed>=23)transmit(s,'paulCover','Paul');
    else if(prev<30 && elapsed>=30)transmit(s,cutting?'cutCore':'grappleCore',t('Fleet comms'),'hostile',target);
    else if(prev<52 && elapsed>=52)transmit(s,'screenBridge',t('Fleet comms'),'hostile',target);
    else if(prev<74 && elapsed>=74)transmit(s,'holdScreen',t('Fleet comms'),'hostile',target);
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
    if(!target || leaving)return flagship?s.leaveFlagship():s.finishCourier(false);
    if(flagship){
        const prev=scene.elapsed;
        scene.elapsed+=dt;
        if(scene.elapsed>=EXTRACTION-1e-6)return s.leaveFlagship();
        const cutting=s.storyGroup.some(h=>h.storyRole==='tug'&&h.hull>0);
        flagshipRadio(s,target,prev,scene.elapsed,cutting);
        strip(s,target,t(cutting?'Cutting · {seconds} s':'Grapple · {seconds} s',{seconds:Math.ceil(EXTRACTION-scene.elapsed)}),scene.elapsed/EXTRACTION);
    }else{
        if(scene.attacked)scene.elapsed+=dt;
        if(scene.elapsed>=SPOOL-1e-6)return s.finishCourier(false);
        strip(s,target,scene.attacked?t('Jump · {seconds} s',{seconds:Math.ceil(SPOOL-scene.elapsed)}):t('Disable engines'),scene.elapsed/SPOOL);
    }
}

function dismissGroup(s,c){
    for(const ship of s.storyGroup??[])depart(s,ship);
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
        const {briefed,tag,loggedByConcord=true,copySurrendered,paulDead}=options;
        this.save.story=normalizeStory({ch1:{version:2,step,briefed,tag,
            elapsed:step===0?CALL_DELAY-10:CALL_DELAY,read:step>=4?READ_SECONDS:0,
            loggedByConcord:step>=4 && loggedByConcord,copySurrendered:step>=7 && copySurrendered,
            paulDead:step>=7 && paulDead,foundScrip:step>=7,foundKey:step>=9}},world);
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
        else position.z+=site===RELAY?100:step===6?5800:step===0?1500:750;
        player.position=position.toArray();
        player.velocity.fill(0);
        player.angularVelocity.fill(0);
        player.throttle=0;
        this.resetPlayerInterpolation(true);
        this.updateActiveInstance(true);
        this.selectTarget('location',step===6?'helix':site,'map');
    },
    updateStory(dt){
        const {player,story,world}=this.save,c=story?.ch1;
        if(!c || this.arena || player.dockedAt || player.hull<=0 || isTutorialActive(this.save))return;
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
        if(c?.scene && this.storyGroup)c.scene.members=this.storyGroup.filter(h=>h.hull>0).map(checkpointShip);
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
            const courier=this.storyGroup.find(h=>h.storyRole==='courier');
            if(courier)courier.cargoHolds=0;
        }
        if(c.paul && (c.clearedRaid || this.waveOwner===c.raid) && !this.waveRestore)paul(this,c.paul.position,c.paul);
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
        // A ship lock leaves NAV on the old site. Advance that course too,
        // without replacing a different course or a pilot's unrelated lock.
        if(p.navTargetId===WRECKS && !this.autopilot){
            const home=storyDestination(this.save);
            if(fleetLock)this.lostTargetId=undefined;
            if(fleetLock || p.currentTargetId===WRECKS)this.selectTarget('location',home,'automatic');
            else this.changeNavTarget(home);
        }
        banner(this,'Core removed','Take the log back to Helix.');
        this.persistSave();
    },
    storyUnderFire(){
        const c=this.save.story.ch1;
        if(c.step!==8 || !c.scene || c.scene.attacked)return;
        c.scene.attacked=true;
        const courier=this.storyGroup[0];
        transmit(this,'spool',courier.name,'hostile',courier);
    },
    scuttleCourier(ship){
        ship.scuttled=true;
        ship.cargo={[KEY]:1};
        transmit(this,'scuttle',ship.name,'hostile',ship);
        this.destroyShip(ship,'environment');
    },
    finishCourier(scuttled){
        const c=this.save.story.ch1;
        if(c.step!==8 || !c.scene)return;
        const wreckId='wreck-'+this.storyGroup[0].lootKey;
        dismissGroup(this,c);
        c.step=9;
        if(scuttled){
            this.selectTarget('wreck',wreckId,'auto');
            banner(this,'Courier scuttled','Recover the transponder key from the wreck.');
        }else{
            c.outboundVector=true;
            this.audio.play('scan');
            banner(this,'Outbound vector recorded','Meet Rin and Mara in the Helix bar.');
        }
        this.persistSave();
    },
    leaveStorySite(){
        if(this.storyGroup){
            if(this.save.story.ch1.step===5)this.leaveFlagship();
            else this.finishCourier(false);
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
        if(restoring && c.demandUntil==null)return;
        const mug={demand:{kind:'cargo',commodity:COPY,quantity:1}};
        c.demandUntil??=this.save.world.time+9;
        for(const ship of group)Object.assign(ship,{mug,holdFire:true,demandUntil:c.demandUntil});
        if(!restoring)transmit(this,'demand',group[0].name,'hostile',group[0]);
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
        this.persistSave();
        return true;
    },
    joinStoryWing(){
        const c=this.save.story.ch1;
        if(c.paulDead || this.storyPaul || this.save.world.time<(this.waveRetry??0))return;
        const entry=formation(this,1,field);
        if(!entry)return;
        if(!c.paul)transmit(this,'help','Paul');
        paul(this,entry.points[0],c.paul);
        this.persistSave();
    },
    warnStoryWing(){
        if(this.storyPaul?.hull>0)transmit(this,'pursuit','Paul','story-friend',this.storyPaul);
    },
    warnCapitalApproach(ship){
        transmit(this,'guard',ship.name,'hostile',ship);
    },
    disableStoryWing(){
        const ship=this.storyPaul,c=this.save.story.ch1;
        if(!ship || c.enginesOut || c.paulDead)return;
        c.enginesOut=true;
        ship.hull=Math.min(ship.hull,ship.maxHull*.75);
        ship.crippled=true;
        c.cover=0;
        transmit(this,'engines','Paul','story-friend',ship);
        this.persistSave();
    },
    flyStoryRetreat(ship,dt){
        const c=this.save.story.ch1;
        ship.targetId=ship.wingTargetId=undefined;
        ship.holdFire=ship.pursuitHoldFire=true;
        ship.repairDronesHeld=true;
        if(!c.refuge){
            const start=a.fromArray(ship.position);
            const distance=Math.max(900,Math.min(1800,start.distanceTo(field)-4300));
            c.refuge=start.addScaledVector(b.copy(field).sub(start).normalize(),distance).toArray();
        }
        const remaining=a.fromArray(ship.position).distanceTo(b.fromArray(c.refuge));
        this.updateTravelAI(ship,dt,c.refuge,Math.min(22,remaining/Math.max(1,COVER-c.cover)));
    },
    loseStoryWing(ship){
        const c=this.save.story.ch1;
        c.paulDead=true;
        retirePaulContracts(this.save);
        delete c.paul;
        this.storyPaul=undefined;
        if(this.save.player.currentTargetId===ship.id)this.clearTarget();
        this.ui.setObjectiveStrip?.(null);
        this.publishCampaignWing();
        if(c.clearedRaid)this.finishAmbush();
        else this.persistSave();
    },
    clearStoryRaid(){
        const c=this.save.story.ch1;
        delete c.raid;
        delete c.demandUntil;
        c.clearedRaid=true;
        if(c.paulDead)this.finishAmbush();
        else this.persistSave();
    },
    finishAmbush(){
        const c=this.save.story.ch1;
        if(!c.paulDead)transmit(this,'thanks','Paul','story-friend',this.storyPaul);
        depart(this,this.storyPaul);
        this.storyPaul=undefined;
        delete c.paul;
        delete c.refuge;
        delete c.cover;
        delete c.clearedRaid;
        c.step=7;
        if(!this.save.player.currentTargetId && !this.autopilot)this.selectTarget('location','helix','automatic');
        this.ui.setObjectiveStrip?.(null);
        banner(this,c.paulDead?'Paul is dead':'Paul is safe',storyObjective(this.save));
        this.publishCampaignWing();
        this.persistSave();
    },
};
