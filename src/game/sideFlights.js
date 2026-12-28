// Short, local manoeuvres use the existing target, radar and pickup meshes.
// Store the route on the job. A reload must not restart a timed run or move it.
import {Vector3,Quaternion} from '../../vendor/three.module.min.js';
import {t} from './i18n.js';
import {sideHint,sideLead,BEACON_TEST_SPEED} from './sideStories.js';
import {displaySpeed} from './data.js';

const labels={lap:'Timing gate',range:'Approach beacon',echo:'Clinic relay',rescue:'Shuttle pilot'};
const discoveries={
    lap:'The camera fired twice in 1.8 seconds. Tilda could use that split in her flying class.',
    range:'All three height calls were accurate. The former owner could guide Paul in by ear.',
    echo:'Two clearances, the same cough. You have a clean sample of the forgery.',
    rescue:'The pilot is aboard. His mother runs the bar on Blackglass.',
};
// These are intercepted fragments. Keep the clue in the log if a story or
// rescue already has the channel, and never steal a live conversation.
const fragments={
    lap:['Tilda','Rin? Your engine’s out. I’m coming alongside. … Yes, I can see your hand.'],
    range:['Voice unit','Ten metres. Five. Two. Easy, love. … How do I switch this thing off?'],
    echo:['Clinic relay','Ferry four, cleared for … [cough] … berth seven. Ferry four, cleared for … [cough] … berth nine.'],
    rescue:['Shuttle pilot','Can anybody hear me? Did the goal stand? I lost the picture just as he took the kick.'],
};
function intercept(s,lead){
    const [speaker,line]=fragments[lead];
    if(s.storyLineActive()||s.ui.commsMessage?.reserved||s.ui.commsMessage?.pinned||s.ui.commsMessage?.story){
        s.ui.logCommsLine?.(t(speaker),t(line),'neutral',true);
        return;
    }
    s.ui.showPilotLine?.(t(speaker),t(line),'neutral',5800,true,undefined,undefined,t(speaker),undefined,false,'intercept-'+lead);
}
export function leadName(p){
    return t(labels[p.lead])+(p.lead==='lap'?' '+(p.job.trail.index+1)+'/2':'');
}
export function leadReadout(p){
    const trail=p.job.trail;
    switch(p.lead){
        case 'lap':return trail.index?t('GATE 2 · {n} s LEFT',{n:Math.ceil(trail.left)}):t('GATE 1 · WITHIN 60 km');
        case 'range':return t('10–40 km · MAX {speed} km/s',{speed:displaySpeed(BEACON_TEST_SPEED)});
        case 'echo':return t('TRANSPONDER OFF · 90 km');
        case 'rescue':return t('REACH POD · 32 km · {n} s',{n:Math.ceil(trail.left)});
    }
}
function spawn(s,job,lead){
    const point=job.trail.points[job.trail.index];
    const p=s.spawnPickup('electronics',point,'lead',1,true);
    p.lead=lead;p.job=job;p.life=job.deadline-s.save.world.time;
    if(lead==='lap')p.timingRadius=60;
    s.pickupStore.setPos(p.slot,...point);
    s.pickupStore.setVel(p.slot,0,0,0);
    s.pickupStore.snapshot(p.slot);
    job.trail.pickupId=p.id;
    s.sideBeacon=p;
    return p;
}
export function resumeLead(s){
    if(s.arena || s.sideBeacon || s.save.player.dockedAt)return;
    for(const job of s.save.activeMissions){
        const trail=job.trail,lead=sideLead[job.id];
        if(!trail||!lead||trail.done||trail.system!==s.save.player.systemId
            ||s.save.world.sideStories?.leads?.[lead]||s.save.world.time>=job.deadline)continue;
        if(!Array.isArray(trail.points)||trail.points.length!==(lead==='lap'?2:1)
            ||!Number.isInteger(trail.index)||!Number.isFinite(trail.left)||!Number.isFinite(trail.held)
            ||!trail.points[trail.index]||!trail.points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))continue;
        const p=spawn(s,job,lead);
        if(trail.locked&&!s.save.player.currentTargetId)s.selectTarget('pickup',p.id,'automatic');
        return;
    }
}
export function startLead(s,port,mark){
    if(s.arena||s.sideBeacon||s.activeRace)return;
    const {player,world,activeMissions}=s.save;
    const job=mark??activeMissions.find(m=>m.origin===port && sideLead[m.id] && sideLead[m.id]!=='rescue' && !m.trail);
    const lead=sideLead[job?.id];
    if(!lead||job.trail||world.sideStories?.leads?.[lead])return;
    const origin=new Vector3(...player.position),rotation=new Quaternion(...player.rotation);
    const points=[];
    for(const [x,y,z] of lead==='lap'?[[65,15,-310],[-70,45,-740]]:[[58,24,-370]]){
        const point=new Vector3(x,y,z).applyQuaternion(rotation).add(origin);
        const clear=s.visibleSpawnPosition(point,{clearance:30,maxAngle:24,required:true});
        if(!clear||s.lineBlocked(origin,clear))return;
        if(points.length && s.lineBlocked(new Vector3(...points[0]),clear))return;
        points.push(clear.toArray());
    }
    job.trail={points,system:player.systemId,index:0,held:0,left:lead==='rescue'?45:7};
    const p=spawn(s,job,lead);
    s.ui.pushEvent(sideHint(job),'info',9500,leadName(p));
    if(lead==='rescue')intercept(s,lead);
    const followingJob=mark ? player.currentTargetId===job.targetZone :
        player.currentTargetId===player.navTargetId &&
        (player.navTargetId===job.destination || world.plannedDestinationId===job.destination);
    if(!player.currentTargetId || followingJob)
        s.selectTarget('pickup',p.id,'automatic');
}

export function endLead(s,won=false){
    const p=s.sideBeacon;
    if(!p)return;
    const {player,world}=s.save;
    s.sideBeacon=undefined;
    p.life=0;
    p.job.trail.done=true;
    if(won){
        if(p.lead!=='rescue')s.renderer.leaveSideBeacon?.(p);
        const state=world.sideStories??={};
        (state.leads??={})[p.lead]=true;
        s.ui.pushEvent(t(discoveries[p.lead]),'success',8500,leadName(p));
        s.audio.play('pickup',.7);
        if(p.lead!=='rescue')intercept(s,p.lead);
    }
    if(player.currentTargetId===p.id){
        s.clearTarget();
        if(won && !player.dockedAt && !s.autopilot && p.job.destination
            && (p.job.destination===player.navTargetId || world.plannedDestinationId===p.job.destination))
            s.applyTarget({kind:'location',id:player.navTargetId});
    }
    if(won)s.persistSave();
}
const pos=new Vector3(),pilot=new Vector3();
export function updateLead(s,dt){
    const p=s.sideBeacon;
    const {player,world,activeMissions}=s.save,trail=p.job.trail;
    if(!activeMissions.includes(p.job)){
        if(p.lead==='rescue')s.ui.pushEvent(t('The pilot’s signal is gone.'),'warning',3400,t('SIGNAL LOST'));
        endLead(s);return;
    }
    if(player.dockedAt||s.autopilot||world.time>=p.job.deadline||trail.system!==player.systemId){
        endLead(s);return;
    }
    s.pickupStore.getPos(p.slot,pos);
    const d=pilot.fromArray(player.position).distanceTo(pos);
    if(p.lead==='lap'){
        if(trail.index && (trail.left-=dt)<=0){
            trail.index=0;trail.left=7;
            s.pickupStore.setPos(p.slot,...trail.points[0]);s.pickupStore.snapshot(p.slot);
            s.setMonitorStatus(t('MISSED · TRY GATE 1'));return;
        }
        if(d>p.timingRadius)return;
        if(trail.index){endLead(s,true);return;}
        trail.index=1;
        s.pickupStore.setPos(p.slot,...trail.points[1]);s.pickupStore.snapshot(p.slot);
        s.setMonitorStatus(t('SECOND GATE · 7 s'),1800,'signal');
    }else if(p.lead==='rescue'){
        trail.left-=dt;
        if(trail.left>=0 && d<=32&&!s.lineBlocked(pilot,pos))endLead(s,true);
        else if(trail.left<=0){
            s.ui.pushEvent(t('The shuttle pilot has stopped transmitting.'),'warning',3400,t('SIGNAL LOST'));
            endLead(s);
        }
    }else{
        const test=p.lead==='range';
        const near=test?d>=10&&d<=40&&Math.hypot(...player.velocity)<=BEACON_TEST_SPEED:d<=90&&player.transponder===false;
        const before=trail.held;
        trail.held=near?before+dt:0;
        if(trail.held>=3)endLead(s,true);
        else if(Math.floor(before)!==Math.floor(trail.held))s.setMonitorStatus(
            near?t('RECORDING · {n}/3',{n:Math.floor(trail.held)}):leadReadout(p),1100,'signal');
    }
}
