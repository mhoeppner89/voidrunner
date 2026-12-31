import {approaching,companionCall,companionReady} from './companionRadio.js';
import {LOCATIONS,COMMODITIES} from './data.js';
import {REPAIR_DRONE_RANGE} from './droneData.js';
import {cargoFree} from './economy.js';
import {localField,chargedBuoy,liveCharge,nearbyBuoy} from './fieldBuoys.js';
import {atSurveyLookout,surveyStopped} from './flagshipFleet.js';
import {SURVEY_HIDE_SECONDS} from './tutorialCampaign.js';
import {getLanguage} from './i18n.js';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const delays={rock:12,course:12,signal:9,blue:4,jump:5,scoop:6,draw:2,repair:4,brake:.4};
const liveEnemy=h=>h.hull>0 && !h.derelict && !h.poweredDown && !h.surrendered && !h.breakOffAt;

// The flight model can keep a ship moving at boost speed with zero throttle.
// Compare successive samples so a pilot already braking or turning gets silence.
function bearing(p,[a,b,c]){
    const [x,y,z,w]=p.rotation;
    const dx=a-p.position[0],dy=b-p.position[1],dz=c-p.position[2];
    return (-2*(x*z+w*y)*dx+2*(w*x-y*z)*dy+(-1+2*(x*x+y*y))*dz)/Math.hypot(dx,dy,dz);
}

function turningTowardVesper(s){
    const dot=bearing(s.save.player,LOCATIONS.vesper.position),previous=s.tutorialBearing;
    s.tutorialBearing=dot;
    return dot>previous+.0001;
}

const VESPER=LOCATIONS.vesper;

// Only the destination advances the quest. The instructor watches the actual
// controls and lock, so practising out of order or plotting early is fine.
function departure(s,a,f,ship,now){
    const p=s.save.player;
    if(f['used-chart'] || s.flightMiss?.jump ||
       p.currentTargetId==='vesper' && s.driveAligned(VESPER))a.navigating=true;
    if(a.navigating || !ship)return;
    const pod=s.flightCase;
    if(pod?.source==='practice'){
        if(now<pod.safeUntil)return 'pod';
        return p.currentTargetId===pod.id?'shoot':'priority';
    }
    if(f.rinChallenge)return 'chart';
    if(p.currentTargetId===ship.id)a.foundRin=true;
    if(!a.foundRin){
        if(!f['learned-thrust'] && !f['used-targeting'])return 'throttle';
        return 'targeting';
    }
    if(p.currentTargetId!==ship.id)return 'targeting';
    // Hold the launch once lined up. A small correction during Rin's call
    // must not send the lesson back to steering.
    if(a.key==='pod'||bearing(p,ship.position)>.994)return 'pod';
    return 'steer';
}

function flightProblem(s,a,speed,now,f){
    const p=s.save.player;
    if(p.navTargetId!=='vesper' || p.currentTargetId!=='vesper')
        return a.local?'reacquire':'courseVesper';
    if(a.local){
        if(a.range<=0){
            if(speed<=s.landingSpeedLimit())return;
            if(s.coasting)return 'drift';
            if(p.throttle>.01||s.afterburning)return 'slow';
            return;
        }
        const closing=approaching(p,VESPER.position);
        if(!s.driveAligned(VESPER) && !closing)return 'nose';
        if(!closing && (speed<2 || p.throttle<=.01 && !s.coasting))return 'glide';
        // At the normal drop there are about 900 km left. Stop offering
        // acceleration before a successful burn could carry us into landing.
        const ready=speed>=s.playerStats().maxSpeed*.9;
        if(s.afterburning && ready && p.energy>0)f['learned-boost']=true;
        if(!f['learned-boost'] && !s.coasting && p.energy>0 && closing &&
           a.range>Math.max(300,speed*6) && now-a.arrived<12){
            if(p.throttle<.99)return 'full';
            if(ready)return 'burn';
        }
        return;
    }
    return s.driveAligned(VESPER)?'steady':'align';
}

function clearLessonCall(s,a){
    if(a?.message && s.ui.commsMessage===a.message)s.ui.clearPilotLine();
    if(a)a.message=undefined;
}

function firstFlight(s,q,now,ship){
    const p=s.save.player,f=q.flags;
    s.flightCue=s.flightPanel=undefined;
    if(s.playerDocking || s.galaxyJump || p.dockedAt || s.departureHandoff || p.hull<=0){
        clearLessonCall(s,s.firstFlight);s.firstFlight=undefined;s.flightMiss=undefined;return;
    }
    if(s.ui.isModalOpen||s.ui.adventure||s.storyLineActive()||s.audioFlight?.missileThreat||s.audioFlight?.missileBreak)return;
    const a=s.firstFlight??={last:now,departing:s.activeInstanceId==='helix'};
    if(s.autopilot){
        clearLessonCall(s,a);
        a.key=undefined;a.departing=false;s.flightMiss=undefined;return;
    }
    const elapsed=Math.max(0,Math.min(.4,now-a.last));a.last=now;
    const speed=Math.hypot(...p.velocity);
    a.range=distance(p.position,VESPER.position)-VESPER.dockRadius;
    a.local=s.tutorialVesperApproach();
    if(a.local)a.arrived??=f.vesperDropAt??now;
    const steering=Math.hypot(...(p.angularVelocity??[]))>.05;
    if(p.throttle>=.99)f['learned-thrust']=true;
    const exercise=a.departing && !a.local ? departure(s,a,f,ship,now) : undefined;
    const key=exercise??flightProblem(s,a,speed,now,f);
    const turning=key==='align'||key==='nose'||key==='steer';
    const landing=a.local && a.range<=0;
    const aim=key==='steer'?ship.position:VESPER.position;
    if(turning)a.dot=bearing(p,aim);
    const control=turning?'stick':key==='steady'?'drive':
        key==='chart'||key==='courseVesper'||key==='reacquire'?'radar':
        key==='targeting'||key==='priority'?'target':key==='shoot'?'fire':
        key==='pod'?'pod':key==='burn'?'boost':'throttle';
    if(a.key!==key && a.message && a.message===s.ui.commsMessage){
        // Finish the sentence before displaying another task. A jump, an
        // explicit course change or an urgent landing overrides the lesson.
        const skipLesson=a.navigating && ['throttle','targeting','steer','pod','priority','shoot','chart'].includes(a.key);
        if(!landing && !skipLesson && s.voice?.current && a.message.voice===s.voice.current)return;
        clearLessonCall(s,a);
    }
    if(now<s.practiceReplyUntil && !a.local && !a.navigating)return;
    const miss=s.flightMiss;s.flightMiss=undefined;
    const failed=miss?.control===control && now-miss.time<1;
    if(key!==a.key){
        a.key=key;a.stall=0;a.best=a.dot;a.speed=speed;a.attempts=0;a.direct=false;
        a.throttle=p.throttle;a.lastProgress=now;
    }
    const progress=turning && a.dot>a.best+.001 || landing && key==='slow' && speed<a.speed-.45 ||
        control==='throttle' && Math.abs(p.throttle-a.throttle)>.04;
    if(progress){
        a.best=a.dot;a.speed=speed;a.throttle=p.throttle;a.stall=0;a.lastProgress=now;
        a.direct=false;a.attempts=0;
    }else if(failed){
        a.attempts++;
        a.direct=miss.explicit||a.attempts>=2;
    }else a.stall+=elapsed;
    const correcting=progress && !failed || turning && steering && now-a.lastProgress<.8;
    const blocked=key==='steady' && s.hyperdriveBlockReason(VESPER);
    let call=key,angle=0;
    if(turning){
        const point=s.renderer?.projectToScreen?.(aim,{},true);
        if(point){
            if(key!=='steer')call=s.markerPointVisible(point,true)?'nose':'align';
            // Pulling back pitches up with the default flight controls.
            const side=point.behind?-1:1;
            const x=(point.x-s.renderer.viewportWidth/2)*side*(s.input?.tiltInvertYaw?-1:1);
            const y=(point.y-s.renderer.viewportHeight/2)*side*(s.input?.tiltInvertPitch?1:-1);
            angle=Math.round(Math.atan2(y,x)*180/Math.PI);
        }
    }
    if(!key || blocked || correcting && !exercise)return;
    const direct=a.direct || a.stall>=(landing?2:4) || !turning || key==='steer';
    s.flightCue={key:call,control,level:direct?3:2,angle};
    if(control==='target')s.flightPanel=key;
    else if(control==='radar')s.flightPanel='chart';
    else if(key==='throttle')s.flightPanel='instruments';
    else if(key==='align'||key==='steer')s.flightPanel='bearings';
    const voice=key==='full'?'burn':call;
    if(!ship || f['heard-'+voice] || (key==='align'||key==='nose') && (f['heard-align']||f['heard-nose']))return;
    if(a.warming!==voice){
        a.warming=voice;
        const id='rin.companionradio.'+voice.toLowerCase();
        void s.voice?.warm?.(candidate=>candidate===id);
    }
    if((exercise || a.stall>=.4 || failed) && companionCall(s,f,voice,ship,getLanguage())){
        a.lastCall=now;
        a.message=s.ui.commsMessage;
    }
}

function returnCue(s,f,now){
    const p=s.save.player;
    if(localField(s)!=='shardbelt'||s.pendingDroneDeparture||s.fieldCourse?.extending)return;
    if(p.navTargetId!=='vesper')return s.fieldCourse?undefined:'course';
    const charge=liveCharge(s);
    if(!charge)return nearbyBuoy(s)?'signal':undefined;
    if(!chargedBuoy(s)||charge.until-now<4||f['heard-blue']||f['heard-jump'])return;
    if(!s.driveAligned(LOCATIONS.vesper))return turningTowardVesper(s)?undefined:'blue';
    if(now>=charge.readyAt+4)return 'jump';
}

function convoyCue(s,f,now){
    if(f.fleetGone || s.tutorialFleet?.departing)return;
    const p=s.save.player;
    if(f.fleetAlertAt!=null){
        if(p.transponder!==false && now-f.fleetAlertAt>=7)return 'dark';
        if(f.fleetLostAt!=null && now-f.fleetLostAt>=1.5 && now-f.fleetLostAt<SURVEY_HIDE_SECONDS-5)return 'lost';
        return;
    }
    if(!f.fleetContact && !f.fleetIdentified || s.tutorialFleet?.along>820)return;
    if(p.transponder!==false)return 'dark';
    if(!f.fleetIdentified || surveyStopped(p))return;
    const speed=Math.hypot(...p.velocity),slowing=speed<s.tutorialBaySpeed-.05;
    s.tutorialBaySpeed=speed;
    if(slowing || speed<3)return;
    if(atSurveyLookout(p.position,f.hidingPosition))return 'brake';
    const bay=s.tutorialFieldTarget()?.position;
    if(bay && s.coasting && speed>50 && approaching(p,bay) && distance(p.position,bay)<speed*4)return 'brake';
}

function recorderCue(s,f,now){
    const p=s.save.player;
    if(s.activeInstanceId!=='mourning-line'||f.blackBoxRecovered||s.utilityActive)return;
    if(!f.blackBoxDropId){
        if(now-s.tutorialUnscannedShot<3 && p.currentTargetId===f.blackBoxTargetId &&
            s.wreckNodes.some(n=>n.id===f.blackBoxTargetId&&!n.scanned))return 'scan';
        return;
    }
    const drop=s.save.world.combatWrecks?.[f.blackBoxDropId];
    const item=drop?.contents.find(entry=>entry.tutorialRecorder);
    if(!item||distance(p.position,drop.position)>1200)return;
    if(cargoFree(p)<COMMODITIES[item.commodity].mass)return 'full';
    if(!approaching(p,drop.position))return 'scoop';
}

function combatCue(s,q,wing){
    const p=s.save.player,f=q.flags;
    if(q.stepId==='rescue-paul'){
        if(!wing || f['heard-repair'] || wing.repairDronesHeld || wing.hull<wing.maxHull ||
            p.hull>=s.playerStats().hull*.5 || !(wing.energy>wing.combatFit.stats.energyCapacity*.25))return;
        const range=distance(p.position,wing.position);
        if(range<=REPAIR_DRONE_RANGE || range>1500 || approaching(p,wing.position) ||
            s.ships.some(h=>h.tutorialEnemy && liveEnemy(h) && h.targetId==='player'))return;
        if(Object.values(wing.droneFleet?.unitsById??{}).some(u=>u.type==='repair'&&u.hull>0&&!u.recallRequested&&!u.orphaned))return 'repair';
    }else if(wing && !f.usedDrawFire && !f['heard-draw'] && s.save.wingOrder!=='drawfire' &&
        wing.hull>wing.maxHull*.6 && p.shield<s.playerStats().shield*.35 && s.campaignWingActive()){
        let threats=0;
        for(const h of s.ships)if(h.tutorialEnemy && liveEnemy(h) && h.targetId==='player' &&
            distance(h.position,wing.position)<=800 && bearing(p,h.position)<-.5 && s.shipTracksPlayer(h))threats++;
        if(threats===2)return 'draw';
    }
}

export function updateCompanionCoaching(s,q,now){
    const step=q.stepId,f=q.flags,p=s.save.player;
    if(step==='fly-vesper'){
        firstFlight(s,q,now,s.ships.find(h=>h.tutorialCompanion && h.storyPersonId==='rin' && companionReady(h)));
        return;
    }
    s.flightCue=s.flightPanel=s.firstFlight=undefined;
    let key,ship;
    const paul=step==='rescue-paul'||step==='survey-carrier'||step==='carrier-wait'||step==='hide-patrol'||step==='return-helix';
    if(!s.autopilot&&!s.ui.isModalOpen&&!s.playerDocking&&!s.galaxyJump&&!s.storyLineActive()){
        ship=s.ships.find(h=>h.tutorialCompanion && h.storyPersonId===(paul?'paul':'rin') && companionReady(h));
        if(ship)switch(step){
            case 'mine-shardbelt': {
                if(s.flightCase?.source==='practice'||now<s.practiceReplyUntil)break;
                if(s.activeInstanceId!=='shardbelt')break;
                const target=s.tutorialFieldTarget();
                if(!f['learned-boost']&&target&&!f.oreRecovered&&!s.afterburning&&!s.coasting&&p.throttle>.3&&
                   p.currentTargetId===target.id&&distance(p.position,target.position)>1600&&approaching(p,target.position)&&
                   !s.lineBlocked(s.tmpTutorialGoal.fromArray(p.position),s.tmpTutorialForward.fromArray(target.position).lerp(s.tmpTutorialGoal,600/distance(p.position,target.position)))){
                    key='burn';break;
                }
                if(f.oreRecovered>=3 && f['lesson-seam'] && now-s.tutorialOreAt<4)key='mining';
                if(f.oreRecovered || p.droneFleet?.controller?.phase==='running' || s.save.world.scannedNodes.includes(f.oreTargetId))break;
                const marker=s.tutorialFieldTarget();
                if(marker && !approaching(p,marker.position) &&
                    (p.currentTargetId!==marker.id||distance(p.position,marker.position)>s.playerStats().scanRange))key='rock';
                break;
            }
            case 'return-mining': key=returnCue(s,f,now);break;
            case 'return-helix':
                if(!f.helixPatrolPending && localField(s)==='mourning-line' && !liveCharge(s) &&
                    s.fieldCourse?.lane?.secluded && !nearbyBuoy(s))key='beacon';
                break;
            case 'salvage-black-box': key=recorderCue(s,f,now);break;
            case 'rescue-paul': case 'black-box-fight': key=combatCue(s,q,ship);break;
            case 'survey-carrier': case 'carrier-wait': case 'hide-patrol': key=convoyCue(s,f,now);break;
        }
    }
    // Rin has priority for the recorder itself. Paul only offers cover
    // on the approach if the player invited him and he's actually there.
    if(step==='salvage-black-box' && f.paulInvited && !key && s.activeInstanceId==='mourning-line' &&
        !f.blackBoxDropId && !s.storyLineActive() && !s.autopilot){
        ship=s.ships.find(h=>h.tutorialCompanion && h.storyPersonId==='paul' && companionReady(h));
        if(ship && distance(ship.position,p.position)<800)key='cover';
    }
    // Trace the route only once the pilot has actually hesitated.
    if(key==='jump' && !f['heard-'+key] && s.companionWait?.key===key &&
        now-s.companionWait.since>=delays[key] && s.hyperdriveBlockReason(LOCATIONS.vesper))key=undefined;
    companionCall(s,f,key,ship,getLanguage(),delays[key]);
}
