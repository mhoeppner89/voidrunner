import {Vector3,Quaternion} from '../../vendor/three.module.min.js';
import {segmentSphereHit} from './fieldCollision.js';
import {companionReady} from './companionRadio.js';
import {getTutorialQuest} from './tutorialCampaign.js';
import {evidenceLabel,evidenceJobs} from './sideStories.js';
import {t} from './i18n.js';

// These are the only shootable pickups. A normal fight does not scan loot
// per shot. Both warrants are in different systems and follow the prologue.
const center=new Vector3();
function caseAt(s,kind,point,life){
    const p=s.spawnPickup('electronics',point,kind==='practice'?'practice':'evidence',1,true);
    p.caseKind=kind;p.life=life;
    s.pickupStore.setPos(p.slot,...point);
    s.pickupStore.setVel(p.slot,0,0,0);
    s.pickupStore.snapshot(p.slot);
    s.flightCase=p;
    return p;
}
export function caseHit(s,start,end){
    const p=s.flightCase;
    if(!p||p.life<=0||s.save.world.time<p.safeUntil)return;
    return segmentSphereHit(start,end,s.pickupStore.getPos(p.slot,center),p.source==='practice'?6.6:3.7);
}
export function dropEvidence(s,ship){
    const kind=evidenceJobs[ship.missionId];
    if(!Object.hasOwn(evidenceJobs,ship.missionId) || s.arena)return;
    const {world,player}=s.save;
    const file=world.sideStories??={};
    if(file[kind])return;
    if(!ship.position){file[kind]='lost';world.localContractOffersDirty=true;return;}
    const from=new Vector3(...ship.position);
    const toward=new Vector3(...player.position).sub(from).normalize();
    const point=from.addScaledVector(toward,16).toArray();
    const p=caseAt(s,kind,point,140);
    p.safeUntil=world.time+1.5; // let the lethal volley pass
    file[kind]={point,until:world.time+p.life,system:player.systemId};
    world.localContractOffersDirty=true;
    s.ui.pushEvent(t('Hold fire! Fly close to the marked case to bring it aboard.'),'info',6500,evidenceLabel(kind));
}
export function resumeEvidence(s){
    const {world,player}=s.save;
    if(player.dockedAt||s.arena||s.flightCase)return;
    for(const kind of Object.values(evidenceJobs)){
        const record=world.sideStories?.[kind];
        if(record?.system===player.systemId && record.until>world.time){
            const pickup=caseAt(s,kind,record.point,record.until-world.time);
            pickup.safeUntil=record.until-140+1.5;
            return;
        }
    }
}
export function finishCase(s,outcome){
    const p=s.flightCase;
    if(!p)return;
    p.life=0;
    s.flightCase=undefined;
    if(s.save.player.currentTargetId===p.id)s.clearTarget();
    if(p.source==='practice'){
        const quest=getTutorialQuest(s.save);
        if(quest)quest.flags.rinChallenge=outcome;
        if(outcome!=='skip'){
            s.practiceReplyUntil=s.save.world.time+3;
            s.setMonitorStatus(outcome==='hit'?t('POD HIT'):t('RIN WINS'),2600,'reward');
        }
        return;
    }
    const {world}=s.save;
    world.sideStories[p.caseKind]=outcome;
    world.localContractOffersDirty=true;
    const port=p.caseKind==='beacon'?'Rookhaven':'Argent Shipworks';
    s.ui.pushEvent(outcome==='saved'?t('Case aboard. Check the job board at {port} for the next flight.',{port})
        :t('The case is lost. Return to the job board at {port} for another way to help.',{port}),
        outcome==='saved'?'success':'warning',5100,evidenceLabel(p.caseKind));
}
export function startPractice(s,quest){
    if(quest.stepId!=='fly-vesper'||quest.flags.rinChallenge||s.flightCase||s.ui.isModalOpen||s.storyLineActive()||s.autopilot||s.tutorialVesperApproach())return;
    if(s.save.world.time<(s.practiceRetryAt??0)||s.missionCommsActive?.())return;
    s.practiceRetryAt=s.save.world.time+.5;
    const rin=s.ships.find(h=>h.tutorialCompanion&&h.storyPersonId==='rin'&&companionReady(h));
    if(!rin)return;
    const player=s.save.player,orientation=new Quaternion(...player.rotation);
    const origin=new Vector3(...player.position);
    const point=new Vector3(22,4,-185).applyQuaternion(orientation).add(origin);
    const start=new Vector3(...rin.position);
    if(s.lineBlocked(origin,point)||s.lineBlocked(start,point))return;
    const p=caseAt(s,'practice',rin.position,40);
    p.thrownAt=s.save.world.time;
    // Rin peels off to port as the pod clears her rack. Keep the shot clear.
    s.rinLeadOffset=new Vector3(-52,10,-96).applyQuaternion(orientation);
    p.throwFrom=start;p.throwTo=point;
    // Match the pilot's speed along the firing line, without inheriting
    // the sideways slide from the turn onto Rin.
    p.drift=new Vector3(.35,-.1,-Math.hypot(...player.velocity)).applyQuaternion(orientation);
    p.safeUntil=s.save.world.time+.9;
    quest.flags.rinChallenge='thrown';
}
export function movePractice(s,p,position,dt){
    if(s.autopilot||s.save.player.dockedAt||getTutorialQuest(s.save)?.stepId!=='fly-vesper'||s.tutorialVesperApproach()){
        finishCase(s,'skip');return;
    }
    p.throwTo.addScaledVector(p.drift,dt);
    const u=Math.min(1,s.save.world.time-p.thrownAt);
    position.lerpVectors(p.throwFrom,p.throwTo,u*(2-u));
    if(p.life>0)return;
    const rin=s.ships.find(h=>h.tutorialCompanion&&h.storyPersonId==='rin'&&companionReady(h));
    if(!rin||s.lineBlocked(center.fromArray(rin.position),position)){finishCase(s,'skip');return;}
    s.renderer.showPdcTracer?.(center,position,0x7affff);
    s.renderer.spawnImpact(position.toArray(),0xffb84a,true);
    finishCase(s,'rin');
}
