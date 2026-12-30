import {approaching,companionReady} from './companionRadio.js';
import {updateCompanionCoaching} from './tutorialCoaching.js';
import {ensureSurveyFleet,finishSurveyPatrol,surveyFleetDefeated,insideSurveyHangar,surveyHidden,SURVEY_LOOKOUT,PAUL_BERTH} from './flagshipFleet.js';
import {SURVEY_FIXES,RESCUE_ENTRY} from './mourningCorridors.js';
import {buoyApproach,entryBuoy,liveCharge,localField,nearbyBuoy} from './fieldBuoys.js';
import {crownTrainingDeposit} from './deepMining.js';
import {fieldLanes,laneDistance} from './fieldLanes.js';
import {restoreEjections} from './careerEjection.js';
import {groupRadio} from './combatRadio.js';
import {wingOrderGate} from './wingOrders.js';
import {paulAvailable} from './storyCampaign.js';
import {formation, reserveEntry, reserveReady} from './careerWaves.js';
import {HOSTILE_ENTRY, hostileEntry} from './combatTravel.js';
import {shipVsObstacle,PLAYER_CONTACT_SCALE} from './shipCollision.js';
import {playerShipVariant} from './voxelModels.js';
import * as THREE from 'three';
import {LOCATIONS,COMMODITIES,hyperdriveArrivalRadius} from './data.js';
import {waitingForSurveyBriefing,miningPodIndex,RESCUE_RAIDERS,isPaulSurveyStep,isRinFlightStep,tutorialGuide,getTutorialQuest,isTutorialActive,isTutorialGuided,tutorialContentUnlocked,migrateTutorialCampaign,TUTORIAL_REQUIRED_SUPPLIES,TUTORIAL_MINING_CONTRACT_ID,TUTORIAL_MINING_QUANTITY,TUTORIAL_MINING_REWARD,tutorialMiningQuantity,TUTORIAL_MARA_CALL_MIN_COMBAT_VALUE} from './tutorialCampaign.js';
import {GRAVEYARD_MODEL_WRECKS} from './worldData.js';
import {loadoutFor,normalizeOutfitting} from './outfitting.js';
import {equipmentBaseId} from './equipmentCatalog.js';
import {refreshInventoryProjection} from './equipmentInventory.js';
import {createDroneUnit,droneInventoryId,DRONE_BAY_CAPACITY} from './droneData.js';
import {refreshMissionOffers} from './missions.js';
import {cargoFree} from './economy.js';
import {storyReadiness} from './playerStrength.js';
import {HULL_NPC_FITS} from './enemyLoadouts.js';
import {getLanguage,t} from './i18n.js';
import {ADVENTURE_DIALOGUES,dialogueText} from './adventureDialogues.js';
const fieldLessons = {
    slow:"Ease off the throttle. See that opening in the carrier? That’s our way in.",
    contact:"I’ve got something on radar. No ID. Coming this way.",
    seam:"There’s gold deeper in the Crown. Trouble is, the pirates know it too.",
    buoy:"All this rock throws off the hyperdrive. The buoy can plot us a way out. Give it a signal with your drive.",
    charge:"Watch the lights. Once they turn blue, we’ve got twenty seconds to jump.",
    coast:"Coasting keeps your speed up. With the engines cut, you’re much harder to spot on radar.",
    hidden:"We used to have a service buoy near this hangar. Try a radar pulse. See if it’s still there.",
};
const flights = {
    mining:['scrapper','scrapper'],
    rescue:RESCUE_RAIDERS,
    'black-box':['scrapper','scrapper','scrapper','demon','scrapper'],
};
// Without Paul's invitation the recorder encounter keeps Rin's original escort flight.
const fullWing = ['scrapper','scrapper','scrapper','scrapper',
    'scrapper','scrapper','scrapper','scrapper','demon','scrapper','scrapper','scrapper'];
const roster = (q, encounter) => encounter === 'black-box' && q.flags.paulInvited ? fullWing : flights[encounter];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const point=a=>new THREE.Vector3().fromArray(a);
const surveyPoint=(flags,i)=>flags['survey-position-'+i]??=[...SURVEY_FIXES[i]];
// The port slot runs into plating on the last survey leg. Slide across
// behind the pilot while the route is still open, well before the bay.
function parkPaul(q,p){
    return q?.stepId==='hide-patrol' && q.flags.fleetAlertAt==null &&
        distance(p.position,q.flags.hidingPosition??SURVEY_LOOKOUT)<170;
}
function paulWingOffset(q,p){
    if(q?.flags.surveyIndex>=4 && (q.stepId==='survey-carrier'||q.stepId==='carrier-wait'||q.stepId==='hide-patrol')){
        const km=distance(p.position,surveyPoint(q.flags,4));
        return -96*Math.max(0,Math.min(1,(km-1350)/450));
    }
    return -96;
}
const service=fieldLanes('mourning-line').find(l=>l.id==='field-exit-service');
const rinOnWing=session=>session.ships.some(h=>h.tutorialCompanion && h.storyPersonId==='rin' && companionReady(h));
const dockBriefings=Object.freeze({
    'launch-helix':['helix','cargo-ready'],
    'sell-supplies':['vesper','vesper-arrival'],
    'fit-upgrade':['vesper','reactor-gift'],
    'mining-contract':['vesper','reactor-ready'],
    'salvage-briefing':['vesper','mining-return'],
    'survey-graveyard':['vesper','survey-ready'],
    'meet-cairn':[undefined,'mara-cairn'],
});
export const tutorialWreckPoint=(id,inside=false)=>{
    const wreck=GRAVEYARD_MODEL_WRECKS.find(w=>w.id===id);if(!wreck)return;
    const offset=inside&&wreck.interior?[...wreck.interior.center]:[0,0.3,0.55];
    return point(offset).multiplyScalar(wreck.scale).applyEuler(new THREE.Euler(...wreck.rotation)).add(point(wreck.local)).add(point(LOCATIONS['mourning-line'].position)).toArray();
};
const actorState=(q,ship)=>{q.flags['actor-'+ship.storyPersonId]=[ship.hull,ship.shield,Number(Boolean(ship.poweredDown))];};
const FIRST_STANDOFF_SECONDS=4;
const praise={rin:'Nice shot!',paul:'Nice flying!'};
const rescueFixId='tutorial-rescue-cruiser';
const rescueHints=new Set(['rescue-paul:incoming','rescue-paul:search','rescue-paul:regroup']);
const immediateHint=key=>key?.endsWith(':select-raider')||rescueHints.has(key)
    ||key==='hide-patrol:escape'||key==='hide-patrol:cover';

// Park the Freya off the approach from the frigate. Keep the centre of
// the fix clear even if the pilot comes straight through at full speed.
function stageRescueShip(session,ship,flags){
    const fix=point(ship.position);
    const bearing=point(surveyPoint(flags,1)).sub(fix).normalize();
    const across=bearing.clone().cross(new THREE.Vector3(0,1,0)).normalize();
    const nav={q:new THREE.Quaternion(),departureContact:{},obstacles:session.activeFieldObstacles()};
    nav.q.setFromUnitVectors(new THREE.Vector3(0,0,-1),bearing).toArray(ship.rotation);
    const position=new THREE.Vector3();
    for(const offset of [68,-68,42,-42]){
        position.copy(fix).addScaledVector(across,offset);
        if(!session.npcDepartureClear(ship,position,nav))continue;
        position.toArray(ship.position);
        break;
    }
    ship.destination=[...ship.position];
    ship.velocity.fill(0);
    ship.jumpArrivalAt=undefined;
}

// Approach from beyond the cruiser, on the far side of the rescue.
function rescueFormation(s,origin,index){
    const toward=point(RESCUE_ENTRY).sub(point(SURVEY_FIXES[2])).normalize();
    const side=toward.clone().cross(new THREE.Vector3(0,1,0)).normalize();
    const lead=point(origin).addScaledVector(toward,index?1850:1000);
    if(index)lead.addScaledVector(side,index===3?450:-450);
    const eye=point(s.save.player.position);
    if(lead.distanceTo(eye)<1500)lead.addScaledVector(toward,3300);
    const obstacles=s.activeFieldObstacles();
    return [0,-1,1].map(wing=>{
        const station=lead.clone().addScaledVector(side,wing*96).addScaledVector(toward,Math.abs(wing)*80);
        if(s.entryPositionClear(station,obstacles,35))return station.toArray();
        return s.visibleSpawnPosition(station,{hostile:true,clearance:35}).toArray();
    });
}

// A single Balor can use the gaps above and below the ore field that
// the normal (nearly level) formation search skips on a busy frame.
function miningEntry(session){
    const points=formation(session,1)?.points;
    if(points)return points;
    const player=session.save.player;
    const forward=new THREE.Vector3(0,0,-HOSTILE_ENTRY).applyQuaternion(new THREE.Quaternion(...player.rotation)).add(point(player.position));
    const clear=hostileEntry(session,forward.toArray(),{required:true,clearance:45});
    if(clear)return [clear.toArray()];
}

function rescueContact(session){
    if(session.activeInstanceId!=='mourning-line')return 'return';
    let live=false;
    for(const ship of session.ships){
        if(ship.tutorialEncounter!=='rescue'||ship.hull<=0)continue;
        live=true;
        if(session.canTargetShip(ship))return 'visible';
    }
    return live?'search':'incoming';
}

function demandFinished(ui){
    const message=ui.commsMessage;
    if(message?.callsign!=='Ash Moth')return true;
    // The ticket spans loading and playback. The comms channel holds the
    // last subtitle briefly after the actual English or German clip ends.
    if(message.voice && ui.voice?.current===message.voice)return false;
    return !(message.voiceHoldUntil>performance.now());
}
export const SURVEY_VISIT_RADIUS=100;
export const SURVEY_JUMP_MIN_DISTANCE=2000;
const surveySteps=new Set(['survey-graveyard','paul-sos','survey-carrier']);
const hidingConversation=[
    ['hideRemark',0,'We’re in cover. If we have to move, keep it below half speed. Cold engines are harder to pick up.'],
    ['hideMemory',7,'They brought two tugs. What are they here to haul away?'],
    ['hideDebt',14,'Thanks for coming back for me. Most pilots would have kept flying.'],
];
export const TutorialRuntimeMethods={
    // During the survey this is a reminder under thrust. On departure
    // failed alignment checks must never count as a pilot's first attempt.
    paulDriveWarning(nav){
        const q=getTutorialQuest(this.save);
        if(!q||!isTutorialActive(this.save))return false;
        const dark=this.save.player.transponder===false;
        const survey=q.stepId==='survey-carrier' && nav.id==='tutorial-survey-3' && !dark && !q.flags.paulWarnedCruiser;
        const home=q.stepId==='return-helix' && nav.id==='helix' && dark;
        if(!survey&&!home)return false;
        const key=survey?'paulWarnedCruiser':'paulWarnedHelix';
        if(q.flags[key]){
            if(q.flags[key]===1){
                q.flags[key]=2;
                if(home)this.voice?.step('helix-patrol');
                this.ui.showPilotLine?.('Paul',t('Have it your way...'),'ally',3500,false,undefined,undefined,'Paul',undefined,true,'paul');
                this.persistSave();
            }
            return false;
        }
        q.flags[key]=1;
        if(survey)this.ui.showPilotLine?.('Paul',t('Your transponder’s still on. Let’s go dark before we get any closer.'),'ally',7500,true);
        else this.ui.showPilotLine?.('Paul',t('Wait. Turn your transponder back on. Helix patrol will stop us if we go in dark.'),'ally',7000,false,undefined,undefined,'Paul',undefined,true,'paul');
        this.persistSave();
        return true;
    },
    tutorialDriveArrival(nav){
        const q=getTutorialQuest(this.save);
        if(!q||!isTutorialActive(this.save))return;
        if(q.stepId==='return-helix' && nav.id==='helix' && this.save.player.transponder===false
            && !q.flags['briefingRead-helix-patrol']){
            q.flags.helixPatrolPending=true;
            this.playTutorialBriefing('helix-patrol');
        }
    },
    tutorialLocalWaypoint(){
        const q=getTutorialQuest(this.save),p=this.save.player;
        if(!isTutorialActive(this.save)||!surveySteps.has(q.stepId)||p.dockedAt||this.activeInstanceId!=='mourning-line')return;
        const marker=this.tutorialFieldTarget();if(!marker||p.currentTargetId!==marker.id)return;
        if(this.tutorialSurveyNav?.id!==marker.id)this.tutorialSurveyNav={...marker,shortName:marker.name,radius:0};
        this.tutorialSurveyNav.name=this.tutorialSurveyNav.shortName=marker.name;
        return this.tutorialSurveyNav;
    },
    updateTutorialSurveyProgress(){
        const q=getTutorialQuest(this.save),p=this.save.player;
        if(!isTutorialActive(this.save)||!surveySteps.has(q.stepId)||p.dockedAt||this.activeInstanceId!=='mourning-line'||this.autopilot){this.tutorialSurveyTrack=undefined;return false;}
        const marker=this.tutorialFieldTarget();if(!marker)return false;
        let track=this.tutorialSurveyTrack;
        if(!track||track.id!==marker.id)track=this.tutorialSurveyTrack={id:marker.id,position:[...p.position]};
        const a=track.position,b=p.position,c=marker.position,dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        const length=dx*dx+dy*dy+dz*dz,t=length?Math.max(0,Math.min(1,((c[0]-a[0])*dx+(c[1]-a[1])*dy+(c[2]-a[2])*dz)/length)):0;
        const near=Math.hypot(a[0]+dx*t-c[0],a[1]+dy*t-c[1],a[2]+dz*t-c[2])<SURVEY_VISIT_RADIUS;
        a[0]=b[0];a[1]=b[1];a[2]=b[2];
        if(!near)return false;
        const index=q.flags.surveyIndex??0;
        this.handleTutorialEvent('waypoint-reached',{last:index===4});
        this.tutorialSurveyTrack=undefined;this.ensureTutorialFieldTarget();return true;
    },
    tutorialMusicContext(){
        if(!isTutorialActive(this.save)||getTutorialQuest(this.save).stepId!=='hide-patrol'||this.save.player.dockedAt)return;
        return this.ships.some(s=>s.tutorialPatrol&&s.hull>0&&!s.holdFire&&(s.targetId==='player'||this.ships.some(ally=>ally.tutorialCompanion&&ally.id===s.targetId)))?'combat':'stealth';
    },
    spawnCampaignCompanion(person,position,options){
        const hull=person==='paul'?'torsas':'lancer';
        // Memento's stock cruise is below the Hestia's. Fit a real drive
        // so the normal energy, acceleration and damage rules still apply.
        const fit=person==='paul'?{...HULL_NPC_FITS.torsas,drive:'engine-mk2'}:undefined;
        const ship=this.spawnShip('patrol',position,undefined,person==='paul'?'Paul · Memento':'Rin Vek · Valkyrie',{tier:person==='paul'?'ace':'veteran',temperament:'steady'},{hullId:hull,fit,faction:'independents',voiceId:person,...options});
        Object.assign(ship,{tutorialCompanion:true,campaignCombat:true,storyPersonId:person,task:{kind:'tutorial-wing'},destination:[...ship.position],faction:'independents',hostile:false,authorizedTarget:false,dark:false,mugCapable:false,routineInspectionDue:false,noSurrender:true,identifiedByPlayer:true,playerIdentified:true,playerSensorAwareness:1,playerAwareness:1});
        this.renderer.ensureGlbShipModel?.(hull);
        return ship;
    },
    ensureTutorialCompanion(forcePosition=false){
        const q=getTutorialQuest(this.save);if(!this.renderer||this.save.player.dockedAt||!isTutorialActive(this.save))return;
        const people=[];
        if(isRinFlightStep(q.stepId))people.push('rin');
        const waiting=q.stepId==='paul-sos'||q.stepId==='survey-graveyard'&&q.flags.surveyIndex===1;
        if(waiting&&this.activeInstanceId==='mourning-line'&&q.stepId==='survey-graveyard')people.push('paul');
        const localRescue=waiting||q.stepId==='rescue-paul';
        if(isPaulSurveyStep(q.stepId)&&(!localRescue||this.activeInstanceId==='mourning-line')||(q.flags.paulInvited&&(['salvage-black-box','black-box-fight'].includes(q.stepId)||q.stepId==='deliver-black-box'&&!q.flags.paulDeparted)))people.push('paul');
        if(!paulAvailable(this.save) && people.includes('paul'))people.splice(people.indexOf('paul'),1);
        for(const ship of this.ships)if(ship.tutorialCompanion&&!people.includes(ship.storyPersonId))ship.hull=-1;
        let first;
        for(const person of people){
            let ship=this.ships.find(s=>s.tutorialCompanion&&s.storyPersonId===person&&s.hull>0);
            const goal=this.tutorialFormationGoal();
            if(person==='paul'){
                if(parkPaul(q,this.save.player))goal.fromArray(PAUL_BERTH);
                else goal.addScaledVector(this.tmpTutorialRight,paulWingOffset(q,this.save.player));
            }
            if(!ship){
                ship=this.spawnCampaignCompanion(person,waiting?surveyPoint(q.flags,2):goal.toArray());
                if(waiting){
                    stageRescueShip(this,ship,q.flags);
                    ship.fieldApproach=true;
                }
                const state=q.flags['actor-'+person];if(state){ship.hull=Math.max(1,state[0]);ship.shield=Math.max(0,state[1]);if(state[2]){ship.poweredDown=true;ship.holdFire=true;ship.pursuitHoldFire=true;}}

            }
            if(ship.voiceId!==person){ship.voiceId=person;this.voice?.pilot(person);}
            if(person==='paul'&&ship.combatFit.droneTypes?.[0]!=='repair'){ship.combatFit.droneTypes=['repair','repair'];ship.combatFit.droneCount=2;}
            ship.awaitingRescue=waiting;
            ship.repairDronesHeld=waiting||q.stepId==='hide-patrol'||person==='paul'&&q.stepId==='deliver-black-box'&&Boolean(q.flags['briefingRead-paul-farewell']);
            if(forcePosition&&!ship.poweredDown&&!localRescue){ship.position.splice(0,3,...goal.toArray());ship.velocity.splice(0,3,...this.save.player.velocity);ship.rotation.splice(0,4,...this.save.player.rotation);}
            first??=ship;
        }
        return first;
    },
    updateTutorialCompanion(ship,dt){
        const q=ship.storyWing?undefined:getTutorialQuest(this.save);
        if(!ship.storyWing&&!isTutorialActive(this.save)){ship.hull=-1;return;}
        ship.hostile=false;ship.identifiedByPlayer=true;ship.playerSensorAwareness=1;
        if(ship.awaitingRescue){
            ship.holdFire=ship.pursuitHoldFire=true;
            ship.targetId=undefined;
            return;
        }
        if(ship.storyWing && (!this.save.story.ch1.raid && !this.save.story.ch1.clearedRaid || this.save.story.ch1.demandUntil!=null)){
            ship.holdFire=ship.pursuitHoldFire=true;
            ship.targetId=undefined;
            ship.velocity.fill(0);
            return;
        }
        if(ship.storyWing && this.save.story.ch1.enginesOut){
            this.flyStoryRetreat(ship,dt);
            this.publishCampaignWing();
            return;
        }
        if(ship.poweredDown){
            // Wait for a quiet interval; lock changes and momentary occlusion do not end a fight.
            if(this.campaignOpponentsInFight().length){ship.quietSince=undefined;}else ship.quietSince??=this.save.world.time;
            if(ship.quietSince!==undefined&&this.save.world.time-ship.quietSince>=8){this.powerUpEssentialCompanion(ship);if(q)actorState(q,ship);}
            else{ship.holdFire=true;ship.pursuitHoldFire=true;ship.targetId=undefined;for(let a=0;a<3;a++){ship.velocity[a]*=Math.max(0,1-dt*.6);ship.position[a]+=ship.velocity[a]*dt;}this.publishCampaignWing();return;}
        }
        if(ship.storyPersonId==='paul'&&q?.stepId==='deliver-black-box'&&q.flags['briefingRead-paul-farewell']){
            // The closing conversation finishes before Paul breaks formation.
            // Reuse travel avoidance, then show an ordinary NPC jump departure.
            ship.holdFire=true;ship.pursuitHoldFire=true;ship.targetId=undefined;ship.repairDronesHeld=true;
            if(!ship.tutorialDepartureGoal){
                const forward=this.tmpTutorialForward.set(0,0,-1).applyQuaternion(this.tmpQ2.fromArray(ship.rotation));
                ship.tutorialDepartureGoal=[ship.position[0]+forward.x*1200,ship.position[1]+forward.y*1200+120,ship.position[2]+forward.z*1200];
                ship.tutorialDepartureAt=this.save.world.time;
            }
            ship.destination=ship.tutorialDepartureGoal;
            this.updateTravelAI(ship,dt);
            if(this.save.world.time-ship.tutorialDepartureAt>=6){
                this.renderer.spawnHyperdriveStreak?.(ship.position,ship.velocity, undefined, ship.id);
                ship.hull=-1;q.flags.paulDeparted=true;
                if(this.save.player.currentTargetId===ship.id)this.clearTarget();
                this.persistSave();
            }
            this.publishCampaignWing();return;
        }
        const peaceful=['raider-standoff','talk-paul','carrier-wait'].includes(q?.stepId)||(q?.stepId==='hide-patrol'&&(q.flags.fleetLostAt!=null||!this.ships.some(s=>s.tutorialPatrol&&s.hull>0&&!s.holdFire)));
        const pursuit=q?.stepId==='defeat-raider' && this.ships.some(h=>h.tutorialEnemy && h.hull>0 && h.pursuitUntil>this.save.world.time);
        const order=peaceful||pursuit?{order:'defensive',target:undefined}:this.applyCampaignWingOrder(ship);
        if(pursuit){ship.targetId=undefined;ship.holdFire=ship.pursuitHoldFire=true;}
        if((order.order==='defensive'||order.order==='aggressive') && (q?.stepId==='rescue-paul'||q?.stepId==='black-box-fight'||q?.stepId==='hide-patrol' && !peaceful)){
            // Finish a vulnerable attacker on a clear pass. Otherwise stay
            // with the defensive target, or meet our assigned pursuer.
            const gate=wingOrderGate(order.order);
            let enemy=order.target,best=Infinity;
            for(const h of this.ships){
                if(!h.tutorialEnemy || h.hull<=0 || h.surrendered || !this.canTargetShip(h))continue;
                if(distance(this.save.player.position,h.position)>gate.acquire)continue;
                const range=distance(ship.position,h.position);
                if(range<1100 && (h.hull<h.maxHull || h.shield<h.maxShield*.35)){
                    const score=h.hull+h.shield+range*.035;
                    if(score<best && !this.lineBlocked(this.tmpTutorialGoal.fromArray(ship.position),this.tmpTutorialForward.fromArray(h.position),ship.id)){
                        best=score;enemy=h;
                    }
                }else if(!enemy && (h.tutorialPursuit===ship.id || h.targetId==='player'))enemy=h;
            }
            if(enemy){
                order.target=enemy;ship.wingTargetId=ship.targetId=enemy.id;
                ship.holdFire=ship.pursuitHoldFire=false;
            }
        }
        const teaching=ship.storyPersonId==='rin'&&q?.stepId==='defeat-raider';
        if(!teaching&&ship.tutorialCoverShotAt!==undefined){
            if(ship.gunBurstPauseUntil===ship.tutorialCoverShotAt)ship.gunBurstPauseUntil=0;
            delete ship.tutorialCoverShotAt;
        }
        if(order.target){
            // The first duel belongs to the player. Rin flies real attack passes
            // but offers occasional forward-gun shots, rather than emptying a
            // Lancer's guns, turrets and missile racks into one training target.
            const fit=ship.combatFit,held=ship.turretsHeld,launchAt=fit?.launchAt,lastShot=ship.lastCombatShotAt;
            if(teaching){
                ship.tutorialCoverShotAt??=this.save.world.time+3;
                ship.gunBurstPauseUntil=Math.max(ship.gunBurstPauseUntil??0,ship.tutorialCoverShotAt);
                ship.turretsHeld=true;
                if(fit)fit.launchAt=this.save.world.time+1;
            }
            try{this.updateAttackAI(ship,this.tmpTutorialGoal.fromArray(order.target.position),this.tmpTutorialForward.fromArray(order.target.velocity),dt);}
            finally{if(teaching){
                ship.turretsHeld=held;
                if(fit)fit.launchAt=launchAt;
                if(ship.lastCombatShotAt!==lastShot){
                    ship.tutorialCoverShotAt=this.save.world.time+(order.order==='aggressive'?3:5);
                    ship.gunBurstPauseUntil=Math.max(ship.gunBurstPauseUntil??0,ship.tutorialCoverShotAt);
                }
            }}
        }
        else{
            ship.holdFire=true;ship.pursuitHoldFire=true;ship.targetId=undefined;
            const goal=order.order==='breakoff'?this.campaignBreakGoal(ship,this.tmpTutorialGoal):this.tutorialFormationGoal(this.tmpTutorialGoal,!peaceful && ship.storyPersonId==='rin' && order.order==='defensive' ? .5 : 1);
            const berth=ship.storyPersonId==='paul' && parkPaul(q,this.save.player);
            if(berth)goal.fromArray(PAUL_BERTH);
            else if(ship.storyPersonId==='paul')goal.addScaledVector(this.tmpTutorialRight,paulWingOffset(q,this.save.player));
            // Fly the rendezvous under power, including on a resumed rescue.
            const joining=q?.stepId==='rescue-paul'||q?.stepId==='talk-paul'||
                q?.stepId==='survey-carrier'&&q.flags.surveyIndex===3;
            this.flyTutorialWingTo(ship,goal,dt,!joining&&!localField(this),berth);
        }
        this.publishCampaignWing();
    },
    acknowledgeTutorialKill(ship,attackerId){
        if(attackerId!=='player' || !ship.tutorialEnemy || !this.chatterOpen() || this.ui.isModalOpen)return;
        const q=getTutorialQuest(this.save),encounter=ship.tutorialEncounter;
        const person=encounter==='rescue'?'paul':encounter==='black-box'?'rin':undefined;
        if(!person || !q || q.flags['praised-'+encounter])return;
        const wing=this.ships.find(h=>h.tutorialCompanion && h.storyPersonId===person && h.hull>0 && !h.poweredDown);
        if(!wing || distance(wing.position,ship.position)>1500)return;
        if(this.sayPilotLine(wing,praise[person],{tier:'tactical'}))q.flags['praised-'+encounter]=true;
    },
    playMiningBriefing(flags,restoring=false){
        const id=miningPodIndex(flags)!=null?'ejection':!flags['defeated-mining-0']?'combat':undefined;
        if(id && (restoring || !flags['briefingShown-'+id]))this.playTutorialBriefing(id);
    },
    announceMiningReserve(){
        if(!rinOnWing(this))return;
        this.ui.showPilotLine?.('Rin Vek',t('Another one!'),'ally',2500,true);
    },
    spawnTutorialEncounter(encounter,hulls){
        const q=getTutorialQuest(this.save),p=this.save.player;
        const rescue=encounter==='rescue';
        const origin = encounter === 'mining' ? p.position : (q.flags['origin-'+encounter] ??= [...(rescue?surveyPoint(q.flags,2):p.position)]);
        const size = encounter === 'mining' ? 1 : hulls === fullWing ? 4 : 3;
        const actors=[];
        let points, flight, announceReserve=false;
        for(let index=0;index<hulls.length;index++){
            if (index % size === 0) {
                const key = 'reinforced-'+encounter+(index > size ? '-'+index : '');
                points = flight = undefined;
                if(rescue){
                    // The next trio flies in when one raider is left.
                    if(index && !q.flags[key]){
                        if(q.stepId==='paul-sos'||actors.length>1)break;
                        q.flags[key]=true;
                    }
                    q.flags['entered-rescue']=true;
                }else if (index && encounter==='mining' && !q.flags[key]) {
                    if(!q.flags['defeated-mining-0'] || actors.length || q.stepId==='raider-standoff')break;
                    // The kill is the cue. Use the normal clear jump-in formation
                    // without a second countdown or a detour to collect a pod.
                    delete q.flags['reserve-mining'];
                    if(this.save.world.time < (this.waveRetry ?? 0))break;
                    points=miningEntry(this);
                    if(!points)break;
                    this.waveBlocked=this.waveRetry=undefined;
                    q.flags[key]=true;
                    announceReserve=true;
                } else if (index && !q.flags[key]) {
                    const reserve=q.flags['reserve-'+encounter] ??= {};
                    const count=Math.min(size,hulls.length-index);
                    reserve.arrivedAt ??= this.save.world.time;
                    if (!reserveReady(actors.length,reserve.arrivedAt,this.save.world.time) || actors.length+count>4) break;
                    points = reserveEntry(this,reserve,count);
                    if (!points) break;
                    reserve.arrivedAt=this.save.world.time;
                    q.flags[key] = true;
                } else if (!index && !q.flags['entered-'+encounter]) {
                    if (this.save.world.time < (this.waveRetry ?? 0)) break;
                    points = encounter==='mining'?miningEntry(this):formation(this,size)?.points;
                    if (!points) break;
                    this.waveBlocked = this.waveRetry = undefined;
                    q.flags['entered-'+encounter] = true;
                }
            }
            if(q.flags[`defeated-${encounter}-${index}`])continue;
            let ship=this.ships.find(s=>s.tutorialEncounter===encounter&&s.tutorialIndex===index&&s.hull>0);
            if(!ship){
                if(rescue)points??=rescueFormation(this,origin,index-index%size);
                const ash=encounter==='mining' && !index;
                const restorePod=encounter==='mining' && miningPodIndex(q.flags)===index;
                // Earlier saves can be between the two kills with no launcher yet.
                const lessonLoot=encounter==='mining' && !q.flags.launcherRecovered
                    && (ash || !q.flags.tutorialLootWreckId && !q.flags.firstRaiderEjected);
                const name=ash?'Ash Moth':encounter==='mining'?'Balor':`Graveyard raider ${index+1}`;
                const offset=new THREE.Vector3(Math.cos(index*1.4),.2,Math.sin(index*1.4));
                const aim=offset.setLength(HOSTILE_ENTRY).add(point(origin));
                const position=points?.[index%size] ?? hostileEntry(this,aim.toArray()).toArray();
                const latePass=(encounter==='rescue'||hulls===fullWing) && index===hulls.length-2;
                const tier=latePass ? 'veteran' : 'novice';
                const temperament=latePass || index%size===1 ? 'aggressive' : 'steady';
                ship=this.spawnShip('pirate',position,undefined,name,{tier,temperament},{hullId:hulls[index],physical:rescue,faction:'pirates',placed:true,tutorialEncounter:lessonLoot?'mining':undefined,voiceId:ash?'ash-moth':undefined});
                Object.assign(ship,{tutorialEnemy:true,campaignCombat:true,tutorialEncounter:encounter,tutorialIndex:index,noSurrender:true,dark:false,mugCapable:false,targetId:undefined,playerAwareness:1,playerSensorAwareness:1,playerIdentified:true,identifiedByPlayer:true});
                this.stageHunterGroup(ship,[],{opening:!rescue && !index && !!points});
                if(rescue){
                    const heading=point(origin).sub(point(ship.position)).normalize();
                    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,-1),heading).toArray(ship.rotation);
                    heading.multiplyScalar(72).toArray(ship.velocity);
                    ship.fieldApproach=true;
                    ship.jumpArrivalAt=undefined;
                }
                if (!flight) groupRadio([ship]);
                else { ship.radioGroup=flight; flight.size++; }
                if(index%size===1)ship.attackRole='flank';
                if(encounter==='mining' && index===1)ship.pursuitUntil=this.save.world.time+13;
                if(encounter==='rescue'||encounter==='black-box'){
                    const partners=this.ships.filter(h=>h.tutorialCompanion && !h.poweredDown && h.hull>0);
                    const partner=partners[index%size];
                    if(partner)ship.tutorialPursuit=partner.id;
                }
                if(encounter==='mining' && !lessonLoot)ship.noFleetLoot=true;
                if(restorePod){
                    // Old lessons and a tow that cleared space both need a
                    // recoverable pod, never a second kill or bounty.
                    if(Array.isArray(q.flags.firstRaiderSurrenderPosition))
                        ship.position.splice(0,3,...q.flags.firstRaiderSurrenderPosition);
                    ship.hull=ship.maxHull*.25;
                    ship.velocity.fill(0);
                    if(ash)q.flags.firstRaiderEjected=true;
                    delete q.flags.firstRaiderSurrendered;
                    this.ejectPilot(ship,'environment',true);
                    return [];
                }
                if(announceReserve)this.announceMiningReserve();
                if(encounter==='mining'&&q.stepId==='raider-standoff'){ship.holdFire=true;ship.pursuitHoldFire=true;ship.demandUntil=Number.MAX_SAFE_INTEGER;ship.destination=[...ship.position];}
            }
            flight=ship.radioGroup;
            actors.push(ship);
        }
        return actors;
    },
    ensureTutorialEnemy(){
        const q=getTutorialQuest(this.save);if(!isTutorialActive(this.save)||!this.renderer||this.save.player.dockedAt)return;
        const encounter=['raider-standoff','defeat-raider'].includes(q.stepId)?'mining':['paul-sos','rescue-paul'].includes(q.stepId)?'rescue':['carrier-wait','hide-patrol'].includes(q.stepId)?'patrol':q.stepId==='black-box-fight'?'black-box':undefined;
        if(!encounter||encounter!=='mining'&&this.activeInstanceId!=='mourning-line')return;
        if (encounter==='mining' && miningPodIndex(q.flags)!=null) {
            restoreEjections(this);
            if (this.pickups.some(p=>p.tutorialLoot && p.life>0)) return;
        }
        this.ensureTutorialCompanion();
        if(encounter==='patrol')return ensureSurveyFleet(this,q.flags,q.stepId==='carrier-wait');
        return this.spawnTutorialEncounter(encounter,roster(q,encounter))[0];
    },
    updateRescueSearch(q,now){
        // A hunter with no track loiters around its original fix. After
        // a running fight that can be well outside both pilots’ radar.
        // Rally at the surveyed cruiser, never at the player's live position.
        const p=this.save.player;
        if(rescueContact(this)!=='search'){
            this.rescueLostAt=this.rescueFix=undefined;
            if(p.currentTargetId===rescueFixId)this.clearTarget();
            return;
        }
        this.rescueLostAt??=now;
        if(now-this.rescueLostAt<10)return;
        if(!this.rescueFix){
            const position=surveyPoint(q.flags,2);
            this.rescueFix={kind:'waypoint',chartFix:true,id:rescueFixId,position,name:t('CRUISER WRECK'),destinationId:'mourning-line'};
            if(!this.autopilot&&!this.lostTargetId&&(!p.currentTargetId||p.currentTargetId==='mourning-line'))this.applyTarget(this.rescueFix);
        }
        for(const h of this.ships){
            if(h.tutorialEncounter!=='rescue'||h.hull<=0||h.jumpPursuit||h.search||h.task?.kind!=='hunt'
                ||h.targetId!=='player'||this.shipTracksPlayer(h)||h.rescueRally===this.rescueFix)continue;
            h.rescueRally=this.rescueFix;
            h.task.anchor=[...this.rescueFix.position];
            this.beginSearch(h,h.task.anchor,'hostile');
            h.search.urgent=true;
        }
    },
    ensureTutorialDelivery(){
        const q=getTutorialQuest(this.save);if(!isTutorialActive(this.save)||q.stepId!=='sell-supplies'||this.save.player.dockedAt!=='vesper')return;
        const missing=Math.max(0,(q.flags.deliveryRequired??16)-(q.flags.suppliesSold??0)-(this.save.player.cargo.food??0));
        const amount=Math.min(missing,Math.floor(cargoFree(this.save.player)/COMMODITIES.food.mass));
        if(amount>0){this.save.player.cargo.food=(this.save.player.cargo.food??0)+amount;this.ui.showToast(t('Rin replaced the lost delivery cargo.'),'info',5000, t('CARGO REPLACED'));}
    },
    showTutorialDockBriefing(){
        if(this.ui.concourseArrivalPending)return;
        const q=getTutorialQuest(this.save),port=this.save.player.dockedAt;
        if(!isTutorialActive(this.save)||!port)return;
        if(q.stepId==='earn-standing'&&this.ui.dockLocation===port&&!this.ui.isTitleVisible
            &&this.ui.root?.querySelector('#loading-screen')?.classList.contains('is-hidden')!==false){this.queueTutorialMaraCall();return;}
        if(q.flags.freeStart && (q.stepId==='salvage-briefing' || q.stepId==='survey-graveyard'))return;
        const lesson=dockBriefings[q.stepId];
        const id=lesson?.[1];
        if(!id||lesson[0]&&lesson[0]!==port||q.flags['briefingShown-'+id]||q.flags['briefingRead-'+id]
            ||this.pendingTutorialBriefings?.has(id)||q.stepId==='mining-contract'&&q.flags.miningExplained)return;
        if(this.ui.dockLocation!==port||this.ui.isTitleVisible||this.ui.isModalOpen
            ||this.save.world.missionSettlements?.length
            ||this.ui.root?.querySelector('#loading-screen')?.classList.contains('is-hidden')===false)return;
        // Dialogue introduces the next normal control, never performs its action.
        q.flags['briefingShown-'+id]=true;
        this.playTutorialBriefing(id);
        this.persistSave();
    },
    ensureTutorialEquipment(){
        const q=getTutorialQuest(this.save);if(!isTutorialActive(this.save))return;
        normalizeOutfitting(this.save.player);
        const fit=loadoutFor(this.save.player);
        if(q.stepId==='fit-upgrade'){
            if(fit.utility.some(id=>equipmentBaseId(id)==='sustained-reactor')){this.handleTutorialEvent('outfitted',{locationId:this.save.player.dockedAt,reactorInstalled:true});return;}
            if(!q.flags.reactorProvided){this.save.player.outfitting.locker['sustained-reactor']=(this.save.player.outfitting.locker['sustained-reactor']??0)+1;q.flags.reactorProvided=true;this.persistSave();}
        }
        const surveyGift=q.stepId==='survey-graveyard' && q.flags.freeStart;
        if(q.stepId==='fit-pdc' || surveyGift){
            const player=this.save.player,fleet=player.droneFleet;
            if(!q.flags.pdcProvided){
                for(let i=0;i<DRONE_BAY_CAPACITY.pdc;i++){
                    const id=`drone-${fleet.nextUnitId++}`,store=surveyGift && cargoFree(player)<1;
                    fleet.unitsById[id]=createDroneUnit(id,'pdc');
                    fleet.lockerIds.push(id);
                    refreshInventoryProjection(player);
                    if(store){
                        player.inventory.items[droneInventoryId(id)].location={kind:'station',stationId:'vesper'};
                        this.ui.pushEvent(t('Hold full. Your PDC drone is in storage on Vesper.'),'info',4200,t('PDC AT VESPER'));
                    }
                }
                q.flags.pdcProvided=true;
                this.persistSave();
            }
            if(surveyGift)return;
            const bay=fit.droneBays?.find(b=>b.mode==='pdc'&&b.unitIds.some(id=>fleet.unitsById[id]?.hull>0));
            if(bay)this.handleTutorialEvent('drone-configured',{locationId:this.save.player.dockedAt,mode:'pdc',loaded:true});
        }
    },
    ensureTutorialMiningContract(){
        const q=getTutorialQuest(this.save);if(!q||q.stepId!=='mining-contract')return;
        const active=this.save.activeMissions.find(m=>m.id===TUTORIAL_MINING_CONTRACT_ID);
        if(active)return; // Keep already accepted contracts and their progress intact.
        let node=this.asteroids.find(n=>n.id===q.flags.oreTargetId);
        if(!q.flags.miningEntryPosition||!node){
            const entry=entryBuoy('shardbelt',LOCATIONS.vesper.position).arrival;
            node=crownTrainingDeposit(this.asteroids,entry);
            if(!node)return;
            q.flags.miningEntryPosition=[...entry];q.flags.oreTargetId=node.id;
            // Leave additional ore for pilots who choose to keep mining.
            node.remaining=Math.max(node.remaining,TUTORIAL_MINING_QUANTITY+6);
            this.save.world.depletedAsteroids[node.id]=node.remaining;
        }
        const offers=this.save.world.offers.vesper??=[];
        const terms={quantity:TUTORIAL_MINING_QUANTITY,reward:TUTORIAL_MINING_REWARD,claimNodeId:node.id,claimPosition:[...node.position],commodity:'ore',briefing:t('Mine six units from the marked Shattered Crown deposit and bring them back to Vesper. Bought ore does not count.')};
        const offer=offers.find(m=>m.id===TUTORIAL_MINING_CONTRACT_ID);
        if(offer)Object.assign(offer,terms);
        else offers.unshift({id:TUTORIAL_MINING_CONTRACT_ID,tutorial:true,kind:'mining',title:t('Vesper starter mining claim'),issuer:'Vesper Mining Cooperative',origin:'vesper',destination:'vesper',claimName:t('Rin’s training deposit'),mined:0,deposit:0,deadline:null,status:'offered',guild:'mining',guildRep:6,faction:'independents',...terms});
    },
    setTutorialRecorder(node) {
        if (this.tutorialRecorder === node) return;
        if (this.tutorialRecorder) this.tutorialRecorder.flightRecorder = false;
        this.tutorialRecorder = node;
        if (node) node.flightRecorder = true;
        this.renderer?.setRecorderNode?.(node);
        this.obstacleGridBuiltAt = -Infinity;
    },
    // Both the drive preview and the actual drop need the same wreck. Only
    // the latter may repair old saves, move the recorder or change a lock.
    tutorialSalvageNode(flags){
        const nodes = this.wreckNodes;
        return (flags.blackBoxDropId ? nodes.find(n => n.id === flags.blackBoxDropId && n.remaining > 0) : undefined)
            ?? nodes.find(n => n.id === flags.blackBoxTargetId)
            ?? nodes.find(n => n.zone === 'frigate-alpha' && !n.insideWreckId && n.remaining > 0)
            ?? nodes.find(n => n.zone === 'frigate-alpha');
    },
    ensureTutorialFieldTarget(){
        const q=getTutorialQuest(this.save);if(!isTutorialActive(this.save)||!this.renderer||this.save.player.systemId!=='helios-verge')return;
        if(q.stepId==='mine-shardbelt'){
            const node=this.asteroids.find(n=>n.id===q.flags.oreTargetId);if(node){if(node.remaining<tutorialMiningQuantity(this.save)-(q.flags.oreRecovered??0)){node.remaining=tutorialMiningQuantity(this.save)-(q.flags.oreRecovered??0);this.save.world.depletedAsteroids[node.id]=node.remaining;}this.selectTarget('asteroid',node.id,'tutorial');}return node;
        }
        if(q.stepId==='salvage-black-box'){
            const node=this.tutorialSalvageNode(q.flags);
            if(node && node.id===q.flags.blackBoxDropId && node.remaining>0){this.selectTarget('wreck',node.id,'tutorial');return node;}
            if(q.flags.blackBoxDropId&&!this.save.world.combatWrecks?.[q.flags.blackBoxDropId])delete q.flags.blackBoxDropId;
            if(node){this.setTutorialRecorder(node);q.flags.blackBoxTargetId=node.id;if(node.remaining<=0){node.remaining=1;this.save.world.depletedWrecks[node.id]=1;}this.selectTarget('wreck',node.id,'tutorial');}return node;
        }
        const marker=this.tutorialFieldTarget();if(marker){if(this.tutorialMaySelectTarget())this.applyTarget(marker);this.renderer.setMissionMarker?.(marker);}return marker;
    },
    tutorialHidingPositionClear(position,obstacles=this.activeFieldObstacles('mourning-line')){
        const rotation=new THREE.Quaternion().fromArray(this.save.player.rotation),variant=playerShipVariant(this.save.player.shipId),hit={};
        return !obstacles.some(obstacle=>shipVsObstacle(position,rotation,variant,PLAYER_CONTACT_SCALE,obstacle,hit));
    },
    ensureTutorialHidePosition(){
        const q=getTutorialQuest(this.save),wreck=GRAVEYARD_MODEL_WRECKS.find(w=>w.id==='concord-carrier-wreck');
        if(!q||!wreck?.interior||this.activeInstanceId!=='mourning-line')return;
        const obstacles=this.activeFieldObstacles();
        const bay=wreck.interior,rotation=new THREE.Euler(...wreck.rotation),origin=point(wreck.local).add(point(LOCATIONS['mourning-line'].position));
        if(this.tutorialHidingPositionClear(point(SURVEY_LOOKOUT),obstacles))
            return q.flags.hidingPosition=[...SURVEY_LOOKOUT];
        // Keep a clear fallback if loose debris obstructs the lookout.
        for(const y of [.7,.45,0,-.45,-.7])for(const z of [-.7,-.45,0,.45,.7])for(const x of [0,-.2,.2,-.4,.4,-.6,.6,-.8,.8]){
            const candidate=new THREE.Vector3(bay.center[0]+bay.halfLength*x,bay.center[1]+bay.halfHeight*y,bay.center[2]+bay.halfWidth*z).multiplyScalar(wreck.scale).applyEuler(rotation).add(origin);
            if(this.tutorialHidingPositionClear(candidate,obstacles))return q.flags.hidingPosition=candidate.toArray();
        }
    },
    tutorialFieldTarget(){
        const q=getTutorialQuest(this.save);if(!isTutorialActive(this.save)||this.save.player.systemId!=='helios-verge')return;
        const s=q.stepId;
        if(s==='rescue-paul'&&this.activeInstanceId==='mourning-line')return this.rescueFix;
        if(surveySteps.has(s)||s==='carrier-wait'){
            const index=s==='carrier-wait'?SURVEY_FIXES.length-1:s==='paul-sos'?2:Math.min(q.flags.surveyIndex??0,SURVEY_FIXES.length-1);
            return {kind:'waypoint',chartFix:true,charted:s==='carrier-wait',id:`tutorial-survey-${index}`,position:surveyPoint(q.flags,index),name:s==='paul-sos'?t('SOS · CRUISER'):t('Wreck survey')+' '+(index+1)+'/5',destinationId:'mourning-line'};
        }
        if(s==='hide-patrol'&&q.flags.fleetAlertAt==null)return {kind:'waypoint',chartFix:true,id:'tutorial-hide',position:q.flags.hidingPosition??SURVEY_LOOKOUT,name:t('CARRIER HANGAR · HIDE'),destinationId:'mourning-line'};
        const mining=s==='mine-shardbelt';if(!mining&&s!=='salvage-black-box')return;
        const targetId=mining?q.flags.oreTargetId:q.flags.blackBoxDropId??q.flags.blackBoxTargetId;
        const node=(mining?this.asteroids:this.wreckNodes)?.find(n=>n.id===targetId&&n.remaining>0);
        return node?{kind:mining?'asteroid':'wreck',id:node.id,position:node.position,name:t(mining?'RIN’S MINING MARKER':'BLACK BOX SIGNAL'),destinationId:mining?'shardbelt':'mourning-line'}:undefined;
    },
    applyTutorialTransition(result){
        const q=getTutorialQuest(this.save),s=result.stepId;
        this.lastTutorialHint=undefined;this.tutorialNudge=undefined;this.tutorialGuidanceAt=0;this.ui.setTutorialHint?.();
        if (this.tutorialRecorder && s !== 'salvage-black-box') this.setTutorialRecorder();
        if(result.skipped)return;
        this.voice?.step(s);
        if(['fit-upgrade','fit-pdc'].includes(s) || s==='survey-graveyard' && q.flags.freeStart)this.ensureTutorialEquipment();
        if(s==='mining-contract')this.ensureTutorialMiningContract();
        if(s==='earn-standing'){
            this.removeTutorialActors();this.save.world.localContractOffersDirty=true;refreshMissionOffers(this.save);this.save.player.transponder=true;
        }else if(s==='complete'){
            this.removeTutorialActors();this.save.world.localContractOffersDirty=true;refreshMissionOffers(this.save);
        }else if(s!=='raider-standoff'&&s!=='defeat-raider'&&s!=='earn-standing'&&s!=='return-mining'){
            const destination=this.tutorialSummary()?.destinationId;if(destination)this.setTutorialDestination(destination);
        }
        // Give the pilot time to hear Rin and line up before she offers target practice.
        if(s==='fly-vesper')this.practiceRetryAt=this.save.world.time+14;
        if(s==='return-mining'&&rinOnWing(this))this.ui.showPilotLine?.('Rin Vek',t('That’s enough ore. Set a course for Vesper and use the hyperdrive to find our way back to the buoy.'),'ally',12000,true);
        if(s==='raider-standoff'){
            this.save.player.mode='combat';
            this.utilityActive=false;
            if(this.ensureTutorialEnemy()){
                q.flags.standoffStartedAt=this.save.world.time;
                this.ui.showPilotLine?.('Ash Moth',t('Nice cargo. I will take it! Cut your drive and drop the ore, then you can go.'),'hostile',12000,true);
            }
        }
        if(s==='defeat-raider'){
            const enemy=this.ensureTutorialEnemy();if(enemy&&!enemy.surrendered){enemy.holdFire=false;enemy.pursuitHoldFire=false;enemy.demandUntil=0;enemy.targetId='player';}
            this.save.player.mode='combat';this.utilityActive=false;this.introduceCampaignWingOrders();
            this.playMiningBriefing(q.flags);
        }
        if(['rescue-paul','black-box-fight','hide-patrol'].includes(s)){q.flags.encounterStartedAt=this.save.world.time;this.ensureTutorialCompanion();this.ensureTutorialEnemy();}
        if(s==='paul-sos'){
            q.flags.paulCalled=true;
            this.ensureTutorialEnemy();
            this.ui.showPilotLine?.('Paul',t('Mayday! Balors on my tail by the cruiser. I could use a hand!'),'ally',12000,true);
        }
        if(s==='talk-paul'){
            this.audio?.music?.queueStory?.('rescue');
            this.playTutorialBriefing('paul-rescue');
        }
        if(s==='land-mining'&&this.save.world.combatWrecks?.[q.flags.tutorialLootWreckId])this.playTutorialBriefing('loot');
        if(s==='carrier-wait'){
            this.ensureTutorialEnemy();
            if(this.tutorialFleet)this.tutorialFleet.phase='wait';
        }
        if(s==='return-helix')q.flags.returnAt=this.save.world.time;
        if(s==='hide-patrol'){
            this.tutorialSurveyTrack=undefined;
            q.flags.fleetResolvedAt??=this.save.world.time;
            if(this.tutorialFleet)this.tutorialFleet.approaching=false;
            this.ensureTutorialHidePosition();
        }
        if(s==='meet-cairn'){delete q.flags['actor-rin'];delete q.flags['actor-paul'];}
        if(s==='meet-cairn')this.playTutorialBriefing('mara-cairn');
        if(s==='deliver-black-box'&&q.flags.paulInvited&&!q.flags.paulDeparted)this.playTutorialBriefing('paul-farewell');
        if(s==='salvage-black-box')this.ensureTutorialFieldTarget();
        if(s==='black-box-fight'&&!this.save.player.sealedCargo.some(c=>c.missionId==='tutorial-black-box')){const node=this.wreckNodes.find(n=>n.id===q.flags.blackBoxTargetId);if(node)this.save.player.cargo[node.salvage]=Math.max(0,(this.save.player.cargo[node.salvage]??0)-1);this.save.player.sealedCargo.push({missionId:'tutorial-black-box',label:'Encrypted flight recorder',units:1,mass:node?COMMODITIES[node.salvage].mass:1});}
        if(s==='complete'){this.ui.setTutorialHint?.();this.renderer?.setMissionMarker?.();this.ui.showPilotLine?.('Rin Vek',t('I will scout ahead. Keep your eyes open too; we will compare notes when Mara has decoded the recorder.'),'ally',15000,true);}
        if(s==='complete')this.save.player.sealedCargo=this.save.player.sealedCargo.filter(c=>c.missionId!=='tutorial-black-box');
        if(!this.save.player.dockedAt){this.ensureTutorialCompanion(!['return-mining','deliver-black-box','talk-paul','survey-carrier','carrier-wait','hide-patrol','return-helix'].includes(s));if(surveySteps.has(s)||s==='carrier-wait'||s==='hide-patrol')this.ensureTutorialFieldTarget();}
    },
    warnSurveyFleet(){
        this.ui.showPilotLine?.('Paul',t('The whole fleet is turning on us. Break away!'),'ally',5500,true);
    },
    restartTutorialFlight(dock){
        // Retry the flight the player accepted. Keep dock conversations,
        // purchases, one-time gifts, and the choice to invite Paul.
        const {player,world,activeMissions}=this.save;
        const q=getTutorialQuest(this.save),f=q.flags,s=q.stepId;
        const forget=(...keys)=>{for(const key of keys)delete f[key];};
        const replay=(...ids)=>{
            for(const id of ids)forget('briefingShown-'+id,'briefingRead-'+id);
        };
        const discardDrop=id=>{
            if(!world.combatWrecks?.[id])return;
            delete world.combatWrecks[id];
            const index=this.wreckNodes.findIndex(n=>n.id===id);
            if(index>=0)this.wreckNodes.splice(index,1);
            this.renderer.removeCombatLootNode?.(id);
        };
        if(['flight-checks','fly-vesper'].includes(s)){
            q.stepId=dock==='helix'?'launch-helix':'flight-checks';
            for(const key of Object.keys(f))if(key.startsWith('learned-'))delete f[key];
            forget('rinChallenge');
        }else if(['mine-shardbelt','return-mining','raider-standoff','defeat-raider','land-mining'].includes(s)){
            q.stepId='mine-shardbelt';
            const claim=activeMissions.find(m=>m.id===TUTORIAL_MINING_CONTRACT_ID);
            if(claim)claim.mined=0;
            if(f.oreRecovered)player.cargo.ore=Math.max(0,(player.cargo.ore??0)-f.oreRecovered);
            f.oreRecovered=0;
            // A loss during a cut destroys the deployed miner. The training
            // claim must still be flyable even if the pilot has no credits.
            const fleet=player.droneFleet;
            const bay=player.outfitting.loadouts[player.shipId].droneBays.find(b=>b.mode==='mining');
            if(bay && !bay.unitIds.some(id=>fleet.unitsById[id]?.hull>0)
                && !Object.values(fleet.unitsById).some(unit=>unit.type==='mining' && unit.hull>0)){
                const id='drone-unit-'+fleet.nextUnitId++;
                fleet.unitsById[id]=createDroneUnit(id,'mining');
                bay.unitIds[0]=id;
                refreshInventoryProjection(player);
            }
            const node=this.asteroids.find(n=>n.id===f.oreTargetId);
            if(node)world.depletedAsteroids[node.id]=node.remaining=Math.max(node.remaining,tutorialMiningQuantity(this.save));
            // An unclaimed launcher will drop again. Never mint a second
            // guaranteed launcher if the first is already in the pilot's hold.
            if(f.tutorialLootWreckId && !world.combatWrecks?.[f.tutorialLootWreckId])f.launcherRecovered=true;
            discardDrop(f.tutorialLootWreckId);
            forget('tutorialLootWreckId','tutorialEnemyDefeated','firstRaiderEjected','firstRaiderSurrendered',
                'firstRaiderSurrenderPosition','secondRaiderEjected','standoffStartedAt','lesson-seam','lesson-buoy','lesson-charge');
            replay('combat','ejection','loot');
        }else if(surveySteps.has(s)||['rescue-paul','talk-paul','carrier-wait','hide-patrol','return-helix'].includes(s)){
            q.stepId='survey-graveyard';
            f.surveyIndex=0;
            for(const key of Object.keys(f))if(key.startsWith('fleet')||key.startsWith('survey-position-'))delete f[key];
            forget('paulCalled','paulRescued','paulWarnedCruiser','paulWarnedHelix','helixPatrolPending',
                'carrierRemark','returnAt','hiddenSince','hidingPosition','flewAt','radioAfter','lesson-coast','lesson-hidden',
                ...hidingConversation.map(([flag])=>flag));
            replay('paul-rescue','paul-hide','helix-patrol');
            delete world.surveyScreen;
            this.tutorialSurveyTrack=this.tutorialSurveyNav=undefined;
            this.rescueFix=this.rescueLostAt=undefined;
            this.ui.setRunInbound?.(null);
        }else if(['salvage-black-box','black-box-fight','deliver-black-box'].includes(s)){
            q.stepId=dock==='cairn'?'launch-black-box':'salvage-black-box';
            player.sealedCargo=player.sealedCargo.filter(c=>c.missionId!=='tutorial-black-box');
            this.setTutorialRecorder();
            discardDrop(f.blackBoxDropId);
            const node=this.wreckNodes.find(n=>n.id===f.blackBoxTargetId);
            if(node)world.depletedWrecks[node.id]=node.remaining=Math.max(node.remaining,1);
            forget('blackBoxRecovered','blackBoxDropId','paulDeparted');
            replay('paul-farewell');
        }else return;
        for(const key of Object.keys(f)){
            if(/^(actor|origin|entered|reinforced|reserve|defeated|praised|said)-/.test(key))delete f[key];
        }
        forget('encounterStartedAt');
        this.pendingTutorialBriefings?.clear();
        this.pendingStoryConversations=this.pendingStoryConversations?.filter(line=>!line.tutorialStepId);
        this.storyLineUntil=this.paulRescueRetryAt=undefined;
        this.tutorialBoostTime=this.tutorialRadioUntil=0;
        this.companionWait=this.tutorialBearing=this.tutorialBaySpeed=undefined;
        this.tutorialDroneMiss=this.tutorialOreAt=this.tutorialUnscannedShot=undefined;
        forget('heard-brake','heard-dark','heard-lost','heard-help','heard-draw','heard-repair');
        this.ui.clearPilotLine?.();
        this.lastTutorialHint=this.tutorialNudge=undefined;
        this.tutorialGuidanceAt=0;
        this.ui.setTutorialHint?.();
        this.renderer.setMissionMarker?.();
        const destination=this.tutorialSummary()?.destinationId;
        if(destination)player.navTargetId=destination;
    },
    restoreTutorialRuntime(){
        migrateTutorialCampaign(this.save);const q=getTutorialQuest(this.save);if(!isTutorialActive(this.save))return this.tutorialSummary();
        this.save.world.campaignUnlocked=tutorialContentUnlocked(this.save);
        if(isTutorialGuided(this.save)){this.hyperdriveEncounterAt=null;this.beamAmbushNextAt=0;}
        this.ensureTutorialEquipment();this.ensureTutorialDelivery();this.ensureTutorialMiningContract();
        this.voice?.step(q.stepId);
        if(waitingForSurveyBriefing(q))return this.tutorialSummary();
        if(!this.save.player.dockedAt){if(!['earn-standing','raider-standoff','defeat-raider','hide-patrol','talk-paul','return-mining'].includes(q.stepId))this.setTutorialDestination(this.tutorialSummary().destinationId);this.ensureTutorialCompanion();this.ensureTutorialEnemy();if(q.stepId==='hide-patrol')this.ensureTutorialHidePosition();this.ensureTutorialFieldTarget();if(q.stepId==='talk-paul')this.playTutorialBriefing('paul-rescue');if(q.stepId==='defeat-raider')this.playMiningBriefing(q.flags,true);if(q.stepId==='land-mining'&&this.save.world.combatWrecks?.[q.flags.tutorialLootWreckId])this.playTutorialBriefing('loot');}
        if(!this.save.player.dockedAt&&q.stepId==='return-helix'&&q.flags.helixPatrolPending)
            this.playTutorialBriefing('helix-patrol');
        if(!this.save.player.dockedAt&&q.stepId==='deliver-black-box'&&q.flags.paulInvited&&!q.flags.paulDeparted)this.playTutorialBriefing('paul-farewell');
        this.queueTutorialMaraCall();return this.tutorialSummary();
    },
    queueTutorialMaraCall(){
        // Do not value a borrowed racing hull or interrupt a live race briefing.
        if(this.activeRace)return;
        const q=getTutorialQuest(this.save);if(!q||q.stepId!=='earn-standing'||!isTutorialActive(this.save)||this.deathTimer>0||this.save.player.hull<=0||this.galaxyJump||this.ui.isModalOpen||this.save.world.missionSettlements?.length||this.storyLineActive()||this.campaignOpponentsInFight().length)return;
        if(storyReadiness(this.save.player)>=TUTORIAL_MARA_CALL_MIN_COMBAT_VALUE)this.handleTutorialEvent('mara-call');
    },
    tutorialVesperApproach(){
        const p=this.save.player,location=LOCATIONS.vesper;
        return getTutorialQuest(this.save)?.stepId==='fly-vesper'&&!p.dockedAt&&!this.autopilot
            &&p.navTargetId==='vesper'&&(this.activeInstanceId==='vesper'||distance(p.position,location.position)<=hyperdriveArrivalRadius(location)+160);
    },
    tutorialFlightGuidance(){
        const q=getTutorialQuest(this.save),summary=this.tutorialSummary();if(!summary?.active)return;
        const s=q.stepId,p=this.save.player,stats=this.playerStats();
        if(this.playerDocking || this.galaxyJump)return;
        const now=this.save.world.time;
        const firing=now-this.lastPlayerGunAt<2;
        const closingOn=position=>position&&approaching(p,position);
        const say=(stage,text,vars)=>{
            let speaker=tutorialGuide(s,stage);
            if(speaker==='Rin Vek'&&!rinOnWing(this)){
                // Keep instructions readable without attributing personal radio lines to the ship.
                if(stage==='practice'||stage==='beat-rin'||stage==='rin-won')return;
                speaker='Wanderer';
            }
            return {key:`${s}:${stage}`,speaker,text:t(text,vars)};
        };
        const transit=id=>{
            const location=LOCATIONS[id],name=t(location.shortName),range=distance(p.position,location.position);
            // null means still in transit, with no advice to give. Only an
            // arrival (undefined) should fall through to local instructions.
            if(this.autopilot)return null;
            if(range<=hyperdriveArrivalRadius(location)+160||this.activeInstanceId===id)return;
            if(localField(this)||p.navTargetId!==id)return null;
            if(!this.driveAligned(buoyApproach(this,location)))return null;
            return say('drive','Tap HYPERDRIVE to travel to {destination}.',{destination:name});
        };
        if(s==='fly-vesper'&&!this.autopilot){
            if(this.flightCase?.source==='practice')return say('practice','Empty pod off my wing. Bet I can hit it before you do.');
            if(this.save.world.time<this.practiceReplyUntil)return q.flags.rinChallenge==='hit'
                ?say('beat-rin','Hey! I was still lining up.')
                :say('rin-won','That one was mine. Next one’s yours.');
        }
        if(s==='fly-vesper'&&p.navTargetId!=='vesper'&&!this.autopilot)return this.ui.root?.querySelector('#map-panel:not(.is-hidden)')?say('select-vesper','Select Vesper on the navigation map.'):say('map','Tap the centre radar to open the navigation map.');
        if(s==='flight-checks'){
            if(summary.lessonId==='thrust' && p.throttle>=.3)return;
            return say(summary.lessonId,summary.detail);
        }
        if(['fly-vesper','return-mining','land-mining','return-helix','meet-cairn','deliver-black-box'].includes(s)){
            const id=summary.destinationId,travel=transit(id);if(travel!==undefined)return travel??undefined;
            const location=LOCATIONS[id],surface=distance(p.position,location.position)-location.radius;
            if(p.currentTargetId!==id)return;
            if(location.kind==='planet'){
                if(s==='fly-vesper'&&this.tutorialVesperApproach()&&!this.afterburning&&!q.flags['learned-boost']){
                    if(surface>5500&&!this.coasting)return p.throttle<.99?say('boost-thrust','Give her full thrust first. You need some speed before the afterburner kicks in.'):say('boost-approach',"Use the afterburner to get there quicker.");
                }
                if(surface>5000)return;
                if(p.throttle>.01)return say('brake','Ease all the way off the throttle. Let the landing computer take over.');
                return;
            }
            if(!this.stationLandingClearanceGranted || p.throttle<=.01)return;
            return say('station-dock','Set thrust to zero. Docking control will take you in.');
        }
        if(s==='hide-patrol'&&q.flags.fleetAlertAt!=null){
            if(q.flags.fleetLostAt!=null)return;
            return say('escape','Get clear of the fleet. Use the wrecks for cover.');
        }
        if(surveySteps.has(s)||s==='mine-shardbelt'||s==='salvage-black-box'){
            const travel=transit(summary.destinationId);if(travel!==undefined)return travel??undefined;
            const marker=this.tutorialFieldTarget();if(!marker)return;
            if(marker.kind==='waypoint'||p.currentTargetId!==marker.id||distance(p.position,marker.position)>stats.scanRange)return;
            const node=this.asteroids.find(n=>n.id===marker.id)??this.wreckNodes.find(n=>n.id===marker.id);
            if(!node?.scanned)return;
            if(s==='mine-shardbelt'){
                if(q.flags.oreRecovered>0)return;
                const action=this.miningDroneActionState();
                if(action.code==='out-of-range' && !closingOn(marker.position))return say('mining-range','Move within {range} km of the deposit to deploy your miners.',{range:action.range});
                if(action.code!=='can-start')return;
                return say('deploy','Deploy your miners.');
            }
            if(node?.combatLoot || firing || this.utilityActive)return;
            return say('salvage','Shoot the marked wreckage, then fly over the released flight recorder.');
        }
        if(s==='hide-patrol'){
            if(q.flags.fleetCovered||now<(q.flags.fleetRadioAfter??0))return;
            if(!insideSurveyHangar(p.position) && !closingOn(this.tutorialFieldTarget()?.position))return say('cover','Fly into the marked carrier hangar. No weapons, boost or radar pulse.');
        }
        if(s==='defeat-raider'){
            if(miningPodIndex(q.flags)!=null){
                const pod=this.pickups.find(pickup=>pickup.tutorialLoot && pickup.life>0);
                if(!pod || this.utilityActive || closingOn(this.pickupStore.getPos(pod.slot,this.tmpP0).toArray()))return;
                return say('pod',"Fly into the escape pod or use a tractor beam.");
            }
            if(q.flags['defeated-mining-0'])return;
            const first=this.ships.find(h=>h.tutorialEncounter==='mining' && h.tutorialIndex===0 && h.hull>0 && !h.derelict);
            if(!first || !this.canTargetShip(first))return;
            if(first.id===p.currentTargetId || firing){
                q.flags.targetLessonDone=true;
                return;
            }
            if(!q.flags.targetLessonDone || this.lastTutorialHint==='defeat-raider:select-raider')
                return say('select-raider','Select the raider as your target.');
        }
        if(s==='rescue-paul'){
            const contact=rescueContact(this);
            if(contact==='return')return;
            if(contact==='incoming'){
                if(RESCUE_RAIDERS.every((_,i)=>q.flags['defeated-rescue-'+i]))return;
                return say('incoming','More raiders inbound. Stay near the cruiser.');
            }
            if(contact==='search'){
                if(!this.rescueFix || this.save.world.pulseReadyAt>now || firing || closingOn(this.rescueFix?.position))return;
                if(distance(this.rescueFix.position,p.position)>500)return say('regroup','Circle back to the marked cruiser and look for the remaining raiders.');
                return say('search','Lost them behind the wrecks. Try a radar pulse.');
            }
        }
        const oneTask={'carrier-wait':'Stay near the carrier while Paul checks the flight deck.','talk-paul':'Open Paul’s transmission.'};
        if(oneTask[s])return say(s,oneTask[s]);
    },
    updateTutorialGuidance(guidance){
        if(this.lastTutorialHint && (this.lastTutorialHint!==guidance?.key ||
            this.ui.tutorialHint && this.ui.tutorialHint.speaker!==guidance?.speaker)){
            // A new task can arrive mid-sentence. Let the pilot finish, then
            // re-evaluate the live task instead of queuing stale instructions.
            const message=this.ui.commsMessage;
            if(message?.hint&&message.voice&&this.voice?.current===message.voice)return;
            this.ui.setTutorialHint?.();
            this.lastTutorialHint=undefined;
        }
        if(!guidance){this.tutorialNudge=undefined;return;}
        if(this.storyLineActive()||this.ui.isModalOpen)return;
        const q=getTutorialQuest(this.save),now=this.save.world.time;
        const transient=immediateHint(guidance.key)||guidance.key==='defeat-raider:pod';
        const show=()=>{
            if(this.voice?.current || this.ui.commsMessage?.reserved && !this.ui.commsMessage.hint)return false;
            if(transient && (q.flags['said-'+guidance.key] || this.audioFlight?.missileThreat || this.audioFlight?.missileBreak))return false;
            if(this.ui.setTutorialHint?.(guidance.speaker,guidance.text,guidance.key,transient)===false)return false;
            if(transient){
                q.flags['said-'+guidance.key]=true;
                this.noteChatter(guidance.text,now);
            }
            this.lastTutorialHint=guidance.key;
            if(guidance.key==='defeat-raider:select-raider')q.flags.targetLessonDone=true;
            return true;
        };
        if(immediateHint(guidance.key)||['flight-checks','fly-vesper'].includes(q.stepId)){
            if(this.lastTutorialHint!==guidance.key&&(!this.ui.commsMessage?.story||this.ui.commsMessage.hint))show();
            return;
        }
        // Keep passive waits and the transmission prompt on the Story card.
        // Familiar tasks get a reminder only after a minute without progress.
        if(['carrier-wait','talk-paul'].includes(q.stepId))return;
        const target=this.tutorialFieldTarget()?.position??LOCATIONS[this.tutorialSummary()?.destinationId]?.position;
        const range=target?distance(this.save.player.position,target):Infinity;
        let nudge=this.tutorialNudge;
        if(!nudge||nudge.key!==guidance.key){this.tutorialNudge={key:guidance.key,since:now,bestRange:range,ore:q.flags.oreRecovered??0};this.ui.setTutorialHint?.();return;}
        const ore=q.flags.oreRecovered??0;
        if(range<nudge.bestRange-Math.min(25,Math.max(2,nudge.bestRange*.05))||ore>nudge.ore){nudge.since=now;nudge.bestRange=range;nudge.ore=ore;return;}
        const firstUse=guidance.key==='mine-shardbelt:deploy'||guidance.key==='mine-shardbelt:mining-range'
            ||guidance.key==='salvage-black-box:salvage'||guidance.key==='defeat-raider:pod';
        const failedRange=guidance.key==='mine-shardbelt:mining-range' && now-this.tutorialDroneMiss<3;
        if(!nudge.shown && (failedRange || now-nudge.since>=(firstUse?10:60)) && !this.ui.commsMessage?.story)nudge.shown=show();
    },
    surveyRadio(flags,now,key,line,seconds){
        if(flags[key] || now<(flags.fleetRadioAfter??0) || this.ui.isModalOpen || this.storyLineActive())return;
        if(this.ui.commsMessage?.voice && this.voice?.current===this.ui.commsMessage.voice)return;
        const remark=key.startsWith('hide');
        const text=t(line);
        this.ui.showPilotLine?.('Paul',text,'ally',seconds*1000,!remark,undefined,undefined,'Paul',undefined,remark,'paul');
        if(remark)this.noteChatter?.(text,now);
        flags[key]=true;
        flags.fleetRadioAfter=now+seconds;
    },
    fieldLesson(q,now){
        const {player:p,world}=this.save, f=q.flags, step=q.stepId;
        if(this.autopilot||this.ui.isModalOpen||this.storyLineActive()||this.ui.commsMessage?.voice&&this.voice?.current===this.ui.commsMessage.voice)return;
        let key,who='Rin Vek';
        if(step==='mine-shardbelt'&&f.oreRecovered>0&&this.activeInstanceId==='shardbelt')key='seam';
        if(step==='return-mining'&&localField(this)==='shardbelt'&&p.navTargetId==='vesper'){
            const lane=nearbyBuoy(this),charge=liveCharge(this);
            if(!charge && !f['lesson-charge'] && (lane || this.fieldCourse && laneDistance(p.position,this.fieldCourse.lane)<650))key='buoy';
            if(charge&&now<charge.readyAt+1)key='charge';
        }
        if(step==='survey-carrier'&&!f.fleetContact&&!f.carrierRemark&&this.activeInstanceId==='mourning-line'){
            who='Paul';
            if(Math.hypot(...p.velocity)<20)return;
            f.flewAt??=now;
            if(now-f.flewAt<2)return;
            if(p.transponder!==false && !f.paulWarnedCruiser){
                this.paulDriveWarning(this.tutorialFieldTarget());
                f.radioAfter=now+7;
                return;
            }
            if(now>=(f.radioAfter??0))key='coast';
        }
        if(step==='return-helix'&&!f.helixPatrolPending&&now>=(f.returnAt??0)+2&&localField(this)==='mourning-line'
            && !this.fieldCourse && !world.scannedNodes?.includes(service.id)&&laneDistance(p.position,service)<2800){
            who='Paul';key='hidden';
        }
        if(!key||f['lesson-'+key]||who==='Rin Vek'&&!rinOnWing(this))return;
        this.ui.showPilotLine?.(who,t(fieldLessons[key]),'ally',key==='coast'?6000:8000,who!=='Paul',undefined,undefined,who,undefined,who==='Paul',who==='Paul'?'paul':undefined);
        if(who==='Paul'){
            this.noteChatter?.(t(fieldLessons[key]),now);
            f.fleetRadioAfter=now+5;
        }
        f['lesson-'+key]=true;
        const touch=this.ui.root?.dataset?.cockpitTouch==='true';
        if(key==='coast'&&!this.coasting)this.setMonitorStatus?.(t(touch?'SWIPE THROTTLE ↔':'COAST · I'),8500,'signal');
        if(key==='hidden')this.setMonitorStatus?.(t(touch?'HOLD RADAR':'RADAR PULSE · C'),5500,'signal');
    },
    updateTutorialCampaignRuntime(){
        const q=getTutorialQuest(this.save);if(!isTutorialActive(this.save)){this.renderer?.setMissionMarker?.();this.ui.setTutorialHint?.();return;}
        const s=q.stepId,p=this.save.player,now=this.save.world.time;
        const marker=this.tutorialFieldTarget();this.renderer?.setMissionMarker?.(marker?.kind==='waypoint'?marker:undefined);
        this.queueTutorialMaraCall();
        if(p.dockedAt){this.ui.setTutorialHint?.();return;}
        if(s==='paul-sos'&&!q.flags.paulCalled&&this.activeInstanceId==='mourning-line'){
            this.applyTutorialTransition({stepId:s});
            this.persistSave();
        }
        this.ensureTutorialCompanion();
        for(const ship of this.ships)if(ship.tutorialCompanion&&ship.hull>0)actorState(q,ship);
        if(s==='return-mining'&&this.autopilot&&p.navTargetId==='vesper'&&this.hyperdriveFx==='active'
            && localField(this)!=='shardbelt'){
            this.disengageHyperdrive();this.handleTutorialEvent('hyperdrive-intercept');return;
        }
        if(s==='raider-standoff'){
            if(q.flags.standoffStartedAt==null){
                if(now>=(this.waveRetry??0))this.applyTutorialTransition({stepId:s});
                return;
            }
            if(now-q.flags.standoffStartedAt>=FIRST_STANDOFF_SECONDS&&demandFinished(this.ui))this.handleTutorialEvent('standoff-ended');
        }
        if(s==='paul-sos' && this.activeInstanceId==='mourning-line'&&!this.autopilot){
            this.ensureTutorialEnemy();
            const fix=surveyPoint(q.flags,2);
            if(distance(p.position,fix)<500 || this.ships.some(h=>h.tutorialEncounter==='rescue'&&distance(h.position,fix)<500)){
                this.handleTutorialEvent('waypoint-reached');
                return;
            }
        }
        if(s==='defeat-raider'||s==='hide-patrol')this.ensureTutorialEnemy();
        if(s==='defeat-raider')this.playMiningBriefing(q.flags);
        if(['rescue-paul','black-box-fight'].includes(s)){
            const encounter=s==='rescue-paul'?'rescue':'black-box',count=roster(q,encounter).length;
            this.ensureTutorialEnemy();
            if(encounter==='rescue')this.updateRescueSearch(q,now);
            if(Array.from({length:count},(_,i)=>q.flags[`defeated-${encounter}-${i}`]).every(Boolean)){
                this.handleTutorialEvent('encounter-cleared',{encounter});
                return;
            }
        }
        // Closing the panel (including Escape) releases the pending briefing.
        // The call is the only route to the next fix, so offer it again in flight.
        if(s==='talk-paul'&&!this.ui.isModalOpen&&!this.storyLineActive()&&now>=(this.paulRescueRetryAt??0)){
            if(q.flags['briefingRead-paul-rescue'])this.handleTutorialEvent('conversation-completed',{id:'paul-rescue'});
            else this.playTutorialBriefing('paul-rescue');
        }
        if(s==='survey-carrier' && this.activeInstanceId==='mourning-line' && !this.autopilot){
            const f=q.flags;
            const inbound=f.surveyIndex===3 && distance(p.position,surveyPoint(f,3))<750;
            if(!this.tutorialFleet && (f.fleetRunIn!=null || f.surveyIndex===4 || inbound)){
                // Time the flyby along the bends the player has to fly,
                // including the last turn into the bay, not the straight chord.
                const last=surveyPoint(f,4),next=inbound?surveyPoint(f,3):last;
                const routeKm=distance(p.position,next)+distance(next,last)+distance(last,SURVEY_LOOKOUT);
                ensureSurveyFleet(this,f,true,routeKm);
            }
            // Give the pilot time to ease back on the final leg before
            // calling out the bearing. Don't ask a stopped pilot to brake.
            const nearCarrier=inbound || f.surveyIndex===4 && distance(p.position,surveyPoint(f,4))<=1800;
            if(nearCarrier&&!f.carrierRemark&&!f.fleetContact&&f.fleetResolvedAt==null){
                if(p.throttle>.35)this.surveyRadio(f,now,'carrierRemark',fieldLessons.slow,6);
                else if(!this.tutorialFleet?.contact&&distance(p.position,surveyPoint(f,4))<=650&&!this.ui.commsMessage?.voice){
                    f.carrierRemark=true;
                    f.fleetRadioAfter=now+6;
                    this.ui.showPilotLine?.('Paul',t('A Concord carrier. Still huge, even as a wreck.'),'story-friend',6000,true);
                }
            }
        }
        if(s==='carrier-wait')this.ensureTutorialEnemy();
        if(s==='carrier-wait'||s==='survey-carrier'&&this.tutorialFleet){
            const f=q.flags,fleet=this.tutorialFleet;
            if(fleet?.approaching && fleet.contact && fleet.along<0 && (f.carrierRemark||p.throttle<=.35||s==='carrier-wait'))
                this.surveyRadio(f,now,'fleetContact',fieldLessons.contact,5);
        }
        if(this.updateTutorialSurveyProgress())return;
        if(s==='deliver-black-box'&&q.flags.paulInvited&&!q.flags.paulDeparted)this.playTutorialBriefing('paul-farewell');
        if(s==='hide-patrol'){
            const f=q.flags,alerted=f.fleetAlertAt!=null;
            const clear=this.tutorialFleet?.along>820;
            if(!alerted&&!clear&&!f['briefingRead-paul-hide']&&!f.fleetGone){
                const call=ADVENTURE_DIALOGUES['paul-hide'].nodes;
                // Both identification recordings last 2.85s. Follow straight
                // through with the cover order as soon as the channel clears.
                if(!f.fleetIdentified)this.surveyRadio(f,now,'fleetIdentified',dialogueText(call.transponder.text,getLanguage()),2.85);
                else if(!insideSurveyHangar(p.position))this.surveyRadio(f,now,'fleetCovered',dialogueText(call.cover.text,getLanguage()),11);
            }
            const hidden=surveyHidden(this);
            if(hidden){
                q.flags.hiddenSince??=now;
                q.flags.fleetPassAt??=now;
                for(const [flag,after,line]of hidingConversation){
                    if(clear || alerted || f.fleetGone)break;
                    if(f[flag]||now-f.hiddenSince<after)continue;
                    // Leave the frigate's closest pass to the music. The tugs
                    // trail her by 242 and 309 km and cross the opening last.
                    const along=this.tutorialFleet?.along;
                    if(flag==='hideRemark' && along>-340)continue;
                    if(flag==='hideMemory' && along<230)break;
                    if(flag==='hideDebt' && along<440)break;
                    this.surveyRadio(f,now,flag,line,7);
                    break;
                }
            }
            else q.flags.hiddenSince=undefined;
            const killed=surveyFleetDefeated(q.flags);
            const escaped=now-(q.flags.fleetArrivedAt??now)>25 && distance(p.position,SURVEY_LOOKOUT)>this.playerStats().radarRange*1.3
                && !this.tutorialFleet?.guards.some(ship=>ship.hull>0 && distance(ship.position,p.position)<=this.playerStats().radarRange*1.3);
            // Don't tell a late pilot to hide from a convoy that's already past.
            const passed=!alerted && (q.flags.fleetGone||clear);
            if(killed||escaped||passed){
                const inSight=this.tutorialFleet?.ships.some(ship=>distance(ship.position,p.position)<2700);
                finishSurveyPatrol(this,q.flags,hidden||inSight);
            }
        }
        if(now<(this.tutorialGuidanceAt??0))return;
        this.tutorialGuidanceAt=now+.2;
        this.fieldLesson(q,now);
        const guidance=this.tutorialFlightGuidance();
        this.updateTutorialGuidance(guidance);
        updateCompanionCoaching(this,q,now);
    },
};
