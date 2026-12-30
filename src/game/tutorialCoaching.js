import {approaching,companionCall,companionReady} from './companionRadio.js';
import {LOCATIONS,COMMODITIES} from './data.js';
import {REPAIR_DRONE_RANGE} from './droneData.js';
import {cargoFree} from './economy.js';
import {localField,chargedBuoy,liveCharge,nearbyBuoy} from './fieldBuoys.js';
import {atSurveyLookout,surveyStopped} from './flagshipFleet.js';
import {SURVEY_HIDE_SECONDS} from './tutorialCampaign.js';
import {getLanguage} from './i18n.js';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const delays={wing:1,align:2.5,steady:1,glide:.5,rock:12,course:12,signal:9,blue:4,jump:5,scoop:6,draw:2,repair:4,brake:.4};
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

function firstFlightCue(s,f,now){
    const p=s.save.player,v=LOCATIONS.vesper;
    if(p.navTargetId!=='vesper'||s.flightCase||now<s.practiceReplyUntil)return;
    if(!s.tutorialVesperApproach()){
        if(!s.driveAligned(v))return turningTowardVesper(s)?undefined:'align';
        return 'steady';
    }
    if(p.currentTargetId!==v.id||s.afterburning||s.coasting||!approaching(p,v.position))return;
    const clearance=distance(p.position,v.position)-v.dockRadius;
    if(clearance>500&&!f['learned-boost']&&p.throttle>=.99&&Math.hypot(...p.velocity)<=s.playerStats().maxSpeed)return 'approach';
    if(clearance<250&&p.throttle<=.01)return 'glide';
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
    let key,ship;
    const paul=step==='rescue-paul'||step==='survey-carrier'||step==='carrier-wait'||step==='hide-patrol'||step==='return-helix';
    if(!s.autopilot&&!s.ui.isModalOpen&&!s.playerDocking&&!s.galaxyJump&&!s.storyLineActive()){
        ship=s.ships.find(h=>h.tutorialCompanion && h.storyPersonId===(paul?'paul':'rin') && companionReady(h));
        if(ship)switch(step){
            case 'flight-checks':
                if(!s.departureHandoff && p.throttle<.3 && !s.afterburning && !s.coasting)key='wing';
                break;
            case 'fly-vesper': key=firstFlightCue(s,f,now);break;
            case 'mine-shardbelt': {
                if(s.activeInstanceId!=='shardbelt')break;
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
    if((key==='steady'||key==='jump') && !f['heard-'+key] && s.companionWait?.key===key &&
        now-s.companionWait.since>=delays[key] && s.hyperdriveBlockReason(LOCATIONS.vesper))key=undefined;
    companionCall(s,f,key,ship,getLanguage(),delays[key]);
}
