import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../../vendor/three.module.min.js';
import {session} from '../helpers/session.mjs';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {acceptMission,completeMissionsAtDock,hearBarMessage,refreshMissionOffers,missionBriefing} from '../../src/game/missions.js';
import {frontierReports} from '../../src/game/frontierReports.js';
import {startLead,resumeLead,updateLead,leadReadout} from '../../src/game/sideFlights.js';
import {LOCAL_CONTRACT_CATALOG,localContractToMissionOffer,retirePaulContracts} from '../../src/game/localContracts.js';
import {setLanguage,getLanguage} from '../../src/game/i18n.js';
import {communityStory,endingText,storyDecision,visitCommunity,sideHint,signStoryJob} from '../../src/game/sideStories.js';
import {startPractice,resumeEvidence} from '../../src/game/flightCases.js';
import {getTutorialQuest} from '../../src/game/tutorialCampaign.js';

test('Merrit takes over every signed Reverse Thrust plan on loss and on loading older saves',()=>{
    for(const choice of ['guide','wake','call']){
        const save=createNewSave(175,{tutorial:false});
        save.world.localContractProgress['paul-tag']=1;
        save.world.sideStories.leads={range:true};
        refreshMissionOffers(save,true);
        assert.ok(acceptMission(save,'cairn','paul-tag-2',choice).ok);
        const job=save.activeMissions[0];
        assert.equal(job.storyPath,choice);
        const {deadline,deposit,reward}=job;
        Object.assign(save.story.ch1,{step:7,paulDead:true});
        const old=JSON.parse(JSON.stringify(save));
        retirePaulContracts(save);
        for(const state of [save,hydrateSave(old)]){
            const m=state.activeMissions[0];
            assert.equal(m.issuer,'Merrit Voss');
            assert.equal(m.storyPath,undefined);
            assert.match(missionBriefing(m),/Rookhaven/);
            assert.doesNotMatch(missionBriefing(m),/Paul/);
            assert.deepEqual([m.deadline,m.deposit,m.reward],[deadline,deposit,reward]);
            assert.equal(completeMissionsAtDock(state,'rook').length,1);
            assert.equal(state.world.missionSettlements.at(-1).issuer,'Merrit Voss');
            assert.equal(endingText(state,m.id),undefined);
            assert.equal(communityStory(state,'rook'),undefined);
        }
    }
});

function flight(){
    const s=session();
    s.arena=undefined;
    s.persistSave=()=>true;
    s.firstObstacleHitInfo=()=>undefined;
    s.lineBlocked=()=>false;
    s.renderer.setTarget=()=>{};
    s.setMonitorStatus=()=>{};
    return s;
}
function shoot(s){
    const aim=s.pickupStore.getPos(s.flightCase.slot,new Vector3()).normalize();
    s.fireBeam('player',{kind:'beam',range:500,damageFlat:4},new Vector3(),aim,'test');
}
test('reports hide unheard leads and age sightings without giving away a nest location',()=>{
    const save=createNewSave(175),w=save.world;
    w.time=1200;
    const nest={system:'crosswind',id:'band',heard:{}};
    w.frontier={sectors:{one:{nest}}};
    const event={port:'vesper',goods:{ore:.25},kind:'strike',at:100,heard:{}};
    w.marketEvents={active:[event]};
    assert.deepEqual(frontierReports(save),[]);
    nest.heard.patron=300;
    event.heard.traffic=1150;
    const [band,trade]=frontierReports(save);
    assert.equal(band.detail,'');
    assert.equal(band.stale,true);
    assert.equal(trade.stale,false);
    assert.match(trade.detail,/↑/);
    assert.equal(trade.targetId,'vesper');
    assert.equal(band.targetKind,'system');
    w.distress={active:{systemId:save.player.systemId,id:'help',caller:'Hauler',createdAt:1190}};
    assert.equal(frontierReports(save)[0].targetId,'help');
    w.distress.active.progress={exposed:true};
    w.marketEvents.active=[];
    assert.equal(frontierReports(save).length,1);
});
test('Mara and Lene remember the workshop agreement across saves and changes on a later visit',()=>{
    function run(choice){
        let s=createNewSave(171);
        hearBarMessage(s,'helix','mara-bell-1');
        assert.ok(acceptMission(s,'helix','mara-bell-1').ok);
        completeMissionsAtDock(s,'vesper');
        s=hydrateSave(s);
        assert.ok(acceptMission(s,'vesper','mara-bell-2',choice).ok);
        s=hydrateSave(s);
        assert.equal(communityStory(s,'helix'),undefined);
        assert.equal(completeMissionsAtDock(s,'helix').length,1);
        visitCommunity(s.world,'helix');
        s=hydrateSave(s);
        const first=communityStory(s,'helix');
        assert.equal(first.path,choice);
        visitCommunity(s.world,'helix');
        assert.notEqual(communityStory(s,'helix').text,first.text);
        assert.equal(completeMissionsAtDock(s,'helix').length,0);
        return s.player.credits;
    }
    assert.equal(run('office')-run('crew'),2000);
});
for(const choice of ['union','bidder','ashes'])test('Vigil-Actual case, '+choice,()=>{
    const s=flight();
    s.save.world.localContractProgress['mourning-ledger']=1;
    refreshMissionOffers(s.save,true);
    assert.ok(acceptMission(s.save,'rook','mourning-ledger-2').ok);
    s.settleWarrant({missionId:'mourning-ledger-2',position:[0,0,-120]});
    assert.equal(s.flightCase.caseKind,'beacon');
    shoot(s);
    assert.ok(s.flightCase,'initial volley is harmless');
    s.save.world.time+=3;
    const other=flight();
    other.save=hydrateSave(s.save);
    resumeEvidence(other);
    assert.equal(other.flightCase.caseKind,'beacon');
    if(choice==='ashes')shoot(other);
    else other.collectPickup(other.flightCase);
    assert.equal(other.flightCase,undefined);
    const save=hydrateSave(other.save);
    refreshMissionOffers(save,true);
    assert.ok(acceptMission(save,'rook','mourning-ledger-3',choice).ok);
    const loaded=hydrateSave(save),job=loaded.activeMissions[0];
    assert.equal(job.storyPath,choice);
    assert.equal(job.destination,choice==='bidder'?'vesper':'cairn');
    if(choice==='ashes')assert.equal(job.commodity,'electronics');
    else assert.equal(loaded.player.sealedCargo[0].label,'Claim beacon');
    assert.equal(completeMissionsAtDock(loaded,job.destination).length,1);
    assert.equal(communityStory(loaded,'cairn').path,choice);
});
test('Rin’s discarded pod cannot be collected or farmed and practice never gates travel',()=>{
    const s=flight();
    const q=getTutorialQuest(createNewSave(171,{tutorial:true}));
    s.save.quests=[q];q.stepId='mine-shardbelt';
    s.storyLineActive=s.tutorialVesperApproach=()=>false;
    s.ships=[{tutorialCompanion:true,storyPersonId:'rin',position:[20,0,-10],hull:1}];
    startPractice(s,q);
    assert.equal(s.flightCase,undefined);
    q.stepId='fly-vesper';
    startPractice(s,q);
    const cargo=JSON.stringify(s.save.player.cargo);
    s.collectPickup(s.flightCase);
    assert.ok(s.flightCase);
    assert.equal(JSON.stringify(s.save.player.cargo),cargo);
    s.save.world.time+=2;
    s.ships=[];
    shoot(s);
    assert.equal(q.flags.rinChallenge,'hit');
    assert.equal(q.stepId,'fly-vesper');
    assert.equal(s.flightCase,undefined);
});
test('a failed trade leaves the bar alone and a food sale leaves a lasting change',()=>{
    const s=flight(),port='unmoored-assembly';
    s.save.player.dockedAt=port;
    s.save.player.systemId='unmoored';
    s.save.player.cargo.food=0;
    assert.equal(s.trade('sell','food',1,{quiet:true}).ok,false);
    assert.equal(communityStory(s.save,port),undefined);
    s.save.player.cargo.food=2;
    assert.ok(s.trade('sell','food',1,{quiet:true}).ok);
    const saved=hydrateSave(s.save);
    assert.equal(communityStory(saved,port).visits,1);
    visitCommunity(saved.world,port);
    assert.equal(communityStory(saved,port).visits,2);
});
test('the foundry spool expires across a save and the blank delivery remains playable',()=>{
    const s=flight();
    s.save.player.systemId='meridian';
    s.save.world.localContractProgress['foundry-audit']=1;
    refreshMissionOffers(s.save,true);
    assert.ok(acceptMission(s.save,'argent-argent','foundry-audit-2').ok);
    s.settleWarrant({missionId:'foundry-audit-2',position:[0,0,-120]});
    assert.equal(s.flightCase.caseKind,'record');
    s.save.world.time+=145;
    const save=hydrateSave(s.save);
    assert.equal(save.world.sideStories.record,'lost');
    assert.ok(acceptMission(save,'argent-argent','foundry-audit-3').ok);
    assert.equal(completeMissionsAtDock(save,'nacre').length,1);
    assert.equal(communityStory(save,'nacre').path,'blank');
});

function leadFlight(id,restored){
    const s=flight();
    s.visibleSpawnPosition=point=>point;
    s.selectTarget=(_,id)=>s.save.player.currentTargetId=id;
    s.applyTarget=target=>s.save.player.currentTargetId=target.id;
    if(restored){
        s.save=hydrateSave(restored);
        resumeLead(s);
        return s;
    }
    const job=localContractToMissionOffer(LOCAL_CONTRACT_CATALOG.find(j=>j.id===id));
    s.save.activeMissions=[job];
    s.save.player.currentTargetId=s.save.player.navTargetId=job.destination??job.targetZone;
    startLead(s,job.origin,job.kind==='bounty'?job:undefined);
    assert.ok(s.sideBeacon);
    return s;
}
function approach(s,offset=0){
    const trail=s.sideBeacon.job.trail;
    s.save.player.position=[...trail.points[trail.index]];
    s.save.player.position[0]+=offset;
}
test('Rin’s split can be retried, survives a reload and opens a lesson at Cairn',()=>{
    const s=leadFlight('rin-film-1');
    const choices=save=>storyDecision(save,'rin-film-2').options.map(o=>o.key);
    assert.deepEqual(choices(s.save),['tie','bet']);
    s.collectPickup(s.sideBeacon);
    assert.ok(s.sideBeacon);
    approach(s);updateLead(s,1/60);
    updateLead(s,2);
    const r=leadFlight(null,s.save),trail=r.sideBeacon.job.trail;
    assert.equal(r.save.player.currentTargetId,r.sideBeacon.id);
    assert.equal(trail.left,5);
    updateLead(r,5.1);
    assert.equal(trail.index,0);
    approach(r);updateLead(r,1/60);
    approach(r);updateLead(r,4);
    assert.equal(r.sideBeacon,undefined);
    assert.equal(r.save.player.currentTargetId,'cairn');
    assert.deepEqual(choices(hydrateSave(r.save)),['tie','school','bet']);
});
test('Paul needs a steady range check, and a manual unlock stays clear',()=>{
    const s=leadFlight('paul-tag-1');
    assert.match(sideHint(s.sideBeacon.job),/30 km\/s/);
    assert.match(leadReadout(s.sideBeacon),/10–40 km · MAX\.? 30 km\/s/);
    s.clearTarget();approach(s,25);s.save.player.velocity[0]=15;updateLead(s,2);
    assert.equal(s.sideBeacon.job.trail.held,2);
    s.save.player.velocity[0]=16;updateLead(s,1);
    assert.equal(s.sideBeacon.job.trail.held,0);
    s.save.player.velocity[0]=0;updateLead(s,1);
    const r=leadFlight(null,s.save);
    assert.ok(!r.save.player.currentTargetId);
    updateLead(r,2);
    assert.equal(r.save.world.sideStories.leads.range,true);
    assert.ok(!r.save.player.currentTargetId);
});
test('the relay needs three seconds of radio silence and leaving without a sample is final',()=>{
    const s=leadFlight('quiet-signal-1');
    const calls=[];
    s.ui.showPilotLine=(...args)=>calls.push(args);
    approach(s,65);updateLead(s,4);
    assert.equal(s.sideBeacon.job.trail.held,0);
    s.save.player.transponder=false;
    updateLead(s,3);
    assert.equal(s.save.world.sideStories.leads.echo,true);
    assert.equal(calls.length,1);
    assert.equal(calls[0][10],'intercept-echo');
    const blocked=leadFlight('quiet-signal-1');
    blocked.save.player.transponder=false;
    blocked.ui.commsMessage={reserved:true};
    blocked.ui.showPilotLine=()=>assert.fail('stole the channel');
    const log=[];
    blocked.ui.logCommsLine=(...args)=>log.push(args);
    approach(blocked,65);updateLead(blocked,3);
    assert.deepEqual(log[0].slice(0,2),calls[0].slice(0,2));
    const skip=leadFlight('quiet-signal-1');
    skip.autopilot=true;
    updateLead(skip,1/60);
    assert.equal(skip.sideBeacon,undefined);
    const saved=hydrateSave(skip.save);
    assert.equal(storyDecision(saved,'quiet-signal-3').options.length,2);
    assert.equal(saved.activeMissions[0].trail.done,true);
});
test('the Cinder pilot needs a clear approach while the jammer is still live',()=>{
    for(const outcome of ['saved','timeout','killed']){
        const s=leadFlight('cinder-crown-2');
        assert.equal(s.save.player.currentTargetId,s.sideBeacon.id);
        approach(s,20);s.lineBlocked=()=>true;
        updateLead(s,1);assert.ok(s.sideBeacon);
        if(outcome==='killed')s.settleWarrant({missionId:'cinder-crown-2',position:[0,0,-200]});
        if(outcome!=='timeout')s.lineBlocked=()=>false;
        updateLead(s,44);
        assert.equal(s.sideBeacon,undefined);
        assert.equal(!!s.save.world.sideStories.leads?.rescue,outcome==='saved');
        assert.equal(storyDecision(s.save,'cinder-crown-3').options.length,outcome==='saved'?3:2);
    }
});
test('the first port to read the original beacon decides the claim even after a change of course',()=>{
    for(const [choice,port,ending] of [['bidder','cairn','union'],['union','vesper','bidder']]){
        const save=createNewSave(175,{tutorial:false});
        save.world.localContractProgress['mourning-ledger']=2;
        save.world.sideStories.beacon='saved';
        refreshMissionOffers(save,true);
        assert.ok(acceptMission(save,'rook','mourning-ledger-3',choice).ok);
        const s=hydrateSave(save);
        assert.equal(completeMissionsAtDock(s,'helix').length,0);
        assert.equal(completeMissionsAtDock(s,port).length,1);
        assert.equal(communityStory(s,'cairn').path,ending);
        assert.equal(completeMissionsAtDock(s,port==='cairn'?'vesper':'cairn').length,0);
        assert.equal(s.player.sealedCargo.length,0);
    }
});
test('older cargo keeps the signed price and deadline but reads as the new story',()=>{
    const s=createNewSave(175,{tutorial:false});
    hearBarMessage(s,'helix','mara-bell-1');
    assert.ok(acceptMission(s,'helix','mara-bell-1').ok);
    const old=s.activeMissions[0];
    Object.assign(old,{chainLabel:'Old story',title:'Bell',reward:1278,deadline:336});
    s.player.sealedCargo[0].label='Bell';
    const r=hydrateSave(s);
    assert.equal(r.player.sealedCargo[0].label,'A battered bar stool');
    assert.equal(r.activeMissions[0].reward,1278);
    assert.equal(r.activeMissions[0].deadline,336);
});
test('all seven decisions, follow-ups and return visits have German text',()=>{
    const save=createNewSave(175,{tutorial:false}),old=getLanguage();
    const state=save.world.sideStories={leads:{lap:true,range:true,books:true,rescue:true,echo:true},beacon:'saved',record:'saved'};
    try{
        for(const [id,port] of Object.entries({'mara-bell-2':'helix','rin-film-2':'azure','paul-tag-2':'rook',
            'mourning-ledger-3':'cairn','foundry-audit-3':'nacre','quiet-signal-3':'boreal-boreal','cinder-crown-3':'blackglass'})){
            setLanguage('en');
            const en=storyDecision(save,id);
            setLanguage('de');
            const de=storyDecision(save,id);
            assert.notEqual(en.text,de.text);
            assert.ok(en.task && de.task && en.task!==de.task,id);
            const portName={rook:'Rookhaven',cairn:'Cairn',nacre:'Nacre','boreal-boreal':'Nacre',blackglass:'Blackglass',azure:'Azure',helix:'Helix'}[port];
            for (const choice of en.options) {
                const job=signStoryJob(save,{authored:true,id,kind:'transport',reward:1200},choice.key);
                const plan=missionBriefing(job);
                setLanguage('en');
                const english=missionBriefing(job);
                assert.notEqual(english,plan,id);
                for(const text of [english,plan]){
                    assert.ok(text.includes(portName),id+': '+text);
                    assert.doesNotMatch(text,/undefined|\{|\[object|\+\d+|[−+]\d/i,id);
                }
                setLanguage('de');
            }
            for (const decision of [en,de]) {
                assert.ok(decision.options.length>=2 && decision.options.length<=3,id);
                for(const option of decision.options)
                    assert.doesNotMatch(option.label,/\+\d|\bcr\b|will lose|wird entlassen|Ruf [−+]/i,id);
            }
            for(const [index,option] of en.options.entries()){
                assert.notEqual(option.label,de.options[index].label);
                state[id]=option.key;
                for(const n of [1,2]){
                    state.visits={[port]:n};
                    setLanguage('en');const a=communityStory(save,port);
                    setLanguage('de');const b=communityStory(save,port);
                    assert.notEqual(a.text,b.text,id);
                    assert.notEqual(a.letter,b.letter,id);
                }
            }
        }
    }finally{setLanguage(old);}
});
