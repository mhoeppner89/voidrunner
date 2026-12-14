import {Vector3} from 'three';
import {LOCATIONS} from './data.js';
import {isTutorialActive} from './tutorialCampaign.js';
import {memoryEncounterOpen} from './careerMemory.js';
import {formation,snapshot,restoreShip,startBattle,release} from './careerWaves.js';
import {ambush,CALL_DELAY,COPY,HOME,READ_SECONDS,RELAY,STORY_LINES} from './storyCampaign.js';
import {getLanguage,t} from './i18n.js';

function transmit(s,key,name,relation='story-friend',ship){
    const line=STORY_LINES[key];
    s.ui.showPilotLine(name,line.text[getLanguage()],relation,7000,true,undefined,undefined,name,ship?.id,false,line.speaker);
    s.nextChatterAt=s.save.world.time+9;
}

function depart(s,ship){
    if(!ship || ship.hull<=0)return;
    s.renderer.spawnHyperdriveStreak?.(ship.position,ship.velocity,undefined,ship.id);
    if(s.save.player.currentTargetId===ship.id)s.clearTarget();
    ship.hull=-1;
}

// Only the solid pressure ring blocks the relay patrol's sight. The gate's
// axis and annulus match createJumpGateStructure, leaving the portal open.
const gate=LOCATIONS['meridian-verge-point'];
const normal=new Vector3(...gate.position).normalize();
const a=new Vector3(),b=new Vector3();
export function behindGate(from,to){
    a.fromArray(from).sub(gateCenter);
    b.fromArray(to).sub(gateCenter);
    const start=a.dot(normal),end=b.dot(normal);
    if(start*end>=0)return false;
    const r2=a.lerp(b,start/(start-end)).lengthSq()/gate.radius**2;
    return r2>=.557**2 && r2<=.755**2;
}
const gateCenter=new Vector3(...gate.position);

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
    }else s.renderer.spawnHyperdriveStreak?.(position,ship.velocity,undefined,ship.id);
    return ship;
}
const patrolFields=['inspection','search','resolvedPlayerLast','lastResolvedPlayer','playerAwareness','playerIdentified','hostile','targetId','name'];
function patrolState(ship){
    if(!ship || ship.hull<=0 || ship.captured)return null;
    const state=snapshot(ship);
    for(const field of patrolFields)state[field]=ship[field];
    return state;
}
function tickRelay(s,c,dt){
    const p=s.save.player;
    if(s.relayPatrol){
        const [lead]=s.relayPatrol;
        if(lead?.hull>0 && lead.inspection && !lead.hostile){
            return;
        }
        // An attacked patrol remains in the normal crime/combat simulation.
        for(const ship of s.relayPatrol)if(ship && !ship.hostile && !ship.surrendered)depart(s,ship);
        s.relayPatrol=undefined;
        delete c.patrol;
        c.cleared=true;
        s.persistSave();
        return;
    }
    if(p.systemId!=='meridian' || p.currentTargetId!==RELAY || s.autopilot)return;
    const range=s.playerStats().scanRange;
    if(a.fromArray(p.position).distanceToSquared(relayCenter)>range*range)return;
    if(!c.read)s.audio.play('scan');
    c.read=Math.min(c.cleared?READ_SECONDS:READ_SECONDS/2,c.read+dt);
    if(!c.cleared && c.read>=READ_SECONDS/2-1e-6){
        if(!memoryEncounterOpen(s) || s.distressSectorBusy())return;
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
        ship.jumpArrivalAt=undefined;
    }else s.renderer.spawnHyperdriveStreak?.(position,ship.velocity,undefined,ship.id);
    s.storyPaul=ship;
}

const arrival=new Vector3(...LOCATIONS['verge-meridian-point'].position);
function tickAmbush(s,c){
    if(!c.exited || s.save.player.systemId!==HOME || s.autopilot)return;
    if(!s.waveOwner){
        if(!memoryEncounterOpen(s) || s.distressSectorBusy())return;
        // A pilot who left the fight can return to the approach. Never put a
        // suspended ambush on top of an unrelated flight or a departing dock.
        if(c.raid?.battle.suspendedAt!=null && a.fromArray(s.save.player.position).distanceToSquared(arrival)>3000**2)return;
        const job=c.raid??ambush(s.save.world.seed);
        if(!startBattle(s,job))return;
        c.raid=job;
        s.persistSave();
    }
    if(s.waveOwner!==c.raid || c.demandUntil!=null || s.storyPaul || s.waveRestore)return;
    if(c.paul){
        const entry=formation(s,1);
        if(entry)paul(s,entry.points[0],c.paul);
        return;
    }
    if(s.save.world.time<c.raid.battle.arrivedAt+2 || s.missionCommsActive() || s.save.world.time<(s.waveRetry??0))return;
    const entry=formation(s,1);
    if(!entry)return;
    transmit(s,'help','Paul');
    paul(s,entry.points[0]);
    s.persistSave();
}

export const StoryRuntimeMethods={
    updateStory(dt){
        const {player,story,world}=this.save,c=story?.ch1;
        if(!c || this.arena || player.dockedAt || player.hull<=0 || isTutorialActive(this.save))return;
        if(!c.step)c.elapsed=Math.min(CALL_DELAY,c.elapsed+dt);
        if(this.activeRace || player.raceReturn || world.distress?.active || this.playerDocking || this.galaxyJump)return;
        if(!c.step && c.elapsed>=CALL_DELAY-1e-6 && player.systemId===HOME && !this.distressSectorBusy()){
            c.step=1;
            transmit(this,'call','Mara Vek');
            this.persistSave();
        }else if(c.step===3)tickRelay(this,c,dt);
        else if(c.step===5)tickAmbush(this,c);
        else if(c.step===7 && c.departed && !this.distressSectorBusy()){
            c.step=8;
            this.audio.play('lane-handshake');
            transmit(this,'lanes',t('Mother Ione'),'neutral');
            this.persistSave();
        }
    },
    checkpointStory(){
        const c=this.save.story?.ch1;
        if(this.relayPatrol)c.patrol=this.relayPatrol.map(patrolState);
        if(this.storyPaul?.hull>0 && c.raid)c.paul=snapshot(this.storyPaul);
    },
    restoreStory(){
        const c=this.save.story?.ch1;
        if(!c || this.save.player.dockedAt)return;
        if(c.patrol && this.save.player.systemId==='meridian'){
            this.relayPatrol=c.patrol.map((state,i)=>state && spawnPatrolShip(this,i,state.position,state));
            const [lead,wing]=this.relayPatrol;
            if(lead&&wing)Object.assign(wing,{convoyLeader:lead,formationSlot:1,formationPoint:[0,0,0]});
        }
        if(c.paul && this.waveOwner===c.raid && !this.waveRestore)paul(this,c.paul.position,c.paul);
    },
    leaveStorySite(){
        if(this.relayPatrol){
            const c=this.save.story.ch1;
            delete c.patrol;
            c.cleared=true;
            this.relayPatrol=undefined;
        }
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
        for(const ship of this.ships)if(ship.encounterId===c.raid.id){
            ship.mug=undefined;
            depart(this,ship);
        }
        release(this,c.raid);
        this.finishAmbush();
        this.persistSave();
        return true;
    },
    finishAmbush(){
        const c=this.save.story.ch1;
        depart(this,this.storyPaul);
        this.storyPaul=undefined;
        delete c.raid;
        delete c.demandUntil;
        delete c.paul;
        c.step=6;
        this.publishCampaignWing();
    },
};
