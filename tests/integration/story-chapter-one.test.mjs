import test from 'node:test';
import assert from 'node:assert/strict';
import {career,rig as mercury} from '../helpers/crew.mjs';
import {createNewSave,hydrateSave,saveGame,SAVE_KEY} from '../../src/game/save.js';
import {setLanguage} from '../../src/game/i18n.js';
import {getTutorialQuest,advanceTutorialCampaign,skipTutorialCampaign} from '../../src/game/tutorialCampaign.js';
import {LOCATIONS,hyperdriveArrivalRadius} from '../../src/game/data.js';
import {chapterBeats,chapterOptions,createChapterStart} from '../../src/game/chapterPlaytest.js';
import {checkpointBattle,interruptedBattle,startBattle} from '../../src/game/careerWaves.js';
import {updateCombatLoot,combatWreckNode} from '../../src/game/careerLoot.js';
import {missionGoals,missionMarkers,missionWreck} from '../../src/game/missionMarkers.js';
import {FLAGSHIP_POSITION,PAUL_POSITION} from '../../src/game/storyRuntime.js';
import {capitalHull} from '../../src/game/capitalHulls.js';
import {frigateMountHitPosition} from '../../src/game/capitalCombat.js';
import {Quaternion,Vector3} from 'three';
import {barMessagesAt,refreshMissionOffers} from '../../src/game/missions.js';
import {COPY,SURVEY,SCRIP,KEY,YARD,RELAY,WRECKS,MEETING,EXTRACTION,SPOOL,paulAvailable,storyObjective,storyConversation,finishStoryScene,STORY_LINES} from '../../src/game/storyCampaign.js';

const dt=1/60;
function rig(save,lines=[],banners=[]){
    const s=career(save);
    setLanguage('en');
    s.lines=lines;
    s.banners=banners;
    s.ui.showPilotLine=(name,line)=>lines.push(line);
    s.ui.showObjectiveBanner=banner=>banners.push(banner);
    s.ui.setObjectiveStrip=model=>s.strip=model;
    s.persistSave=()=>{checkpointBattle(s);s.checkpointStory();};
    // Keep unrelated traffic and random distress calls out of this fixed-seed sortie.
    s.spawnInitialTraffic=s.updateDynamicEncounters=s.updateDistress=()=>{};
    if(!save.player.dockedAt){
        s.updateActiveInstance(true);
        const raid=interruptedBattle(save);
        if(raid)assert.ok(startBattle(s,raid));
        s.restoreStory();
        s.wreckNodes=Object.values(save.world.combatWrecks??{}).map(combatWreckNode);
    }
    return s;
}
function reload(s,step){
    s.persistSave();
    const storage=new Map();
    window.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
    assert.ok(saveGame(s.save));
    const next=rig(hydrateSave(JSON.parse(storage.get(SAVE_KEY))),s.lines,s.banners);
    assert.equal(next.save.story.ch1.step,step);
    assert.equal(next.save.story.ch1.read,s.save.story.ch1.read);
    return next;
}
function tick(s,n=1){
    for(let i=0;i<n;i++)s.updateSimulation(dt,{throttleSet:0});
}
function jump(s,id){
    const gate=LOCATIONS[id];
    assert.ok(s.finishGalaxyJump({routeId:gate.routeId,fromSystemId:gate.systemId,fromLocationId:id,
        toSystemId:gate.destinationSystemId,toLocationId:gate.destinationLocationId},false,false));
}
function talk(s,id,expected,choice=0){
    const script=storyConversation(s.save,id,s.save.player.dockedAt);
    assert.equal(script.chapterStep,expected);
    const heard=[];
    for(let key=script.start;key;){
        heard.push(key);
        const node=script.nodes[key];
        key=node.choices?.[choice]?.next??node.next;
    }
    finishStoryScene(s.save,expected);
    return heard;
}
function park(s,id,offset=100,select=true){
    const p=s.save.player;
    p.position=[...LOCATIONS[id].position];p.position[2]+=offset;p.throttle=0;p.velocity.fill(0);
    if(select)s.selectTarget('location',id,'map');
    s.resetPlayerInterpolation(true);
}
function checkRelayDeparture(s,manual){
    const p=s.save.player;
    assert.equal(p.navTargetId,RELAY);
    assert.equal(p.currentTargetId,RELAY);
    assert.ok(range(s,LOCATIONS[RELAY])>s.playerStats().radarRange);
    assert.ok(s.buildNavigationMapModel().navLocationIds.includes(RELAY));
    assert.equal(s.buildNavigationMapModel().storyDestination,RELAY);
    tick(s);
    assert.equal(s.getTargetRef().id,RELAY);
    if(manual){
        s.clearTarget();tick(s);
        assert.equal(p.currentTargetId,undefined);
        assert.ok(s.targetCandidates().some(t=>t.id===RELAY));
        Object.assign(s.renderer,{viewportWidth:900,viewportHeight:500,
            projectTargetToScreen:()=>({x:450,y:250,visible:false,behind:true})});
        const marker=s.buildHudModel().missionMarkers.find(m=>m.id===RELAY);
        assert.ok(!('name' in marker) && !('distance' in marker));
        assert.equal(marker.y,468,'the arrow for a point directly aft reaches the lower edge');
        s.selectTarget('location','meridian-verge-point','map');tick(s);
        assert.equal(p.currentTargetId,'meridian-verge-point');
        s.selectTarget('location',RELAY,'map');
    }
    park(s,RELAY,100,false);
}
function range(s,ship){
    return Math.hypot(...ship.position.map((n,k)=>n-s.save.player.position[k]));
}
function checkEntry(s,group,n=2){
    assert.equal(group.length,n);
    for(const h of group)assert.ok(range(s,h)>1498 && range(s,h)<2002,range(s,h));
}

test('the Heimdall guards the courier when the pilot stays out of sensor range',async()=>{
    const s=rig(createNewSave(4242,{tutorial:false}));
    await s.startStoryStep(8);
    s.damagePlayer=()=>{};
    tick(s,60*60);
    const [courier,guard]=s.storyGroup;
    assert.equal(guard.storyRole,'heimdall');
    assert.ok(!s.shipTracksPlayer(guard));
    assert.ok(new Vector3(...guard.position).distanceTo(new Vector3(...courier.position))<400);
    assert.ok(!s.save.story.ch1.scene.attacked);
});

test('the 20 minute clock starts after the prologue or at legacy load, waits for Helios and an open channel',()=>{
    const save=createNewSave(4242,{tutorial:true});
    const s=rig(save),q=getTutorialQuest(save),c=save.story.ch1;
    s.updateStory(1200);
    assert.equal(c.elapsed,0);
    save.player.dockedAt=undefined;
    q.stepId='earn-standing';s.updateStory(1200);
    assert.equal(c.elapsed,0);
    q.stepId='decode-black-box';
    advanceTutorialCampaign(save,{type:'talked',personId:'mara-vek',topicId:'greeting',locationId:'helix'});
    assert.ok(q.completedAt!=null);
    save.player.systemId='meridian';
    s.updateStory(1200);
    assert.equal(c.step,0);
    save.player.systemId='helios-verge';
    for(const [obj,key] of [[s,'activeRace'],[s,'waveOwner'],[s,'raidReserve'],[s.ui,'adventure'],[save.world.distress,'active']]){
        obj[key]={};s.updateStory(dt);assert.equal(c.step,0,key);obj[key]=null;
    }
    s.updateStory(dt);
    assert.equal(c.step,1);
    const old=createNewSave(4242,{tutorial:true});
    skipTutorialCampaign(old);delete old.story;old.world.time=5000;
    const resumed=rig(hydrateSave(old));
    resumed.save.player.dockedAt=undefined;
    resumed.updateStory(1199);
    assert.equal(resumed.save.story.ch1.step,0);
    resumed.updateStory(1);
    assert.equal(resumed.save.story.ch1.step,1);
});

test('the relay waits out combat and its patrol stays to fight after a cancelled scan',()=>{
    const s=rig(createNewSave(4242,{tutorial:false})),{player,world,story}=s.save;
    Object.assign(player,{systemId:'meridian',dockedAt:undefined});
    Object.assign(story.ch1,{step:3,read:10});
    park(s,RELAY);
    world.inspectionHoldUntil=world.time+30;
    s.updateStory(dt);
    assert.ok(!s.relayPatrol && !story.ch1.cleared);
    world.time+=30;
    s.updateStory(dt);
    const lead=s.playerInspectionPatrol();
    assert.ok(lead);
    const pirate=s.spawnShip('pirate',player.position);
    s.updateShips(dt);
    s.updateStory(dt);
    assert.ok(!lead.inspection && !story.ch1.loggedByConcord);
    assert.equal(s.relayPatrol[0],lead);
    assert.ok(lead.hull>0);
    pirate.hull=0;
    world.time+=30;
    s.updateStory(dt);
    assert.ok(!s.relayPatrol && story.ch1.cleared);
});

for(const evade of [false,true])test('seed 4242 · skipped tutorial · '+(evade?'evade and surrender the copy':'comply and fight'),async()=>{
    let s=rig(createNewSave(4242,{tutorial:false}));
    assert.ok(await s.launch());
    const credits=s.save.player.credits;
    for(let i=0;i<71999;i++)s.updateStory(dt);
    assert.equal(s.save.story.ch1.step,0);
    s=reload(s,0);
    tick(s,2);
    assert.equal(s.lines.filter(l=>l===STORY_LINES.call.text.en).length,1);
    s.dockAt('helix',true);
    s=reload(s,1);
    const bar=talk(s,evade?'rin-vek':'mara-vek',1,Number(evade));
    assert.deepEqual(bar.slice(0,10),['welcome','impatient','playback','conduit','cover','repeat','dorsal','withdraw','hold','mum']);
    assert.equal(bar.includes('strike'),evade);
    s=reload(s,2);
    assert.ok(await s.launch());
    jump(s,'verge-meridian-point');
    s.selectTarget('location','gatehouse-twelve','map');
    s.dockAt('gatehouse-twelve',true);
    assert.deepEqual(talk(s,'tamsin-orl',2),['inquiry','face','nightShift','favour','lamp','risk','unseen']);
    s=reload(s,3);
    assert.ok(await s.launch());
    checkRelayDeparture(s,evade);
    tick(s,240);
    const read=s.save.story.ch1.read;
    assert.ok(Math.abs(read-4)<.001);
    park(s,RELAY,900);tick(s,60);
    assert.equal(s.save.story.ch1.read,read);
    s=reload(s,3);
    park(s,RELAY);
    tick(s,360);
    checkEntry(s,s.relayPatrol);
    assert.ok(s.playerInspectionPatrol());
    assert.equal(s.save.story.ch1.read,10);
    if(evade){s.toggleTransponder();park(s,RELAY,3300);}
    tick(s,360);
    s=reload(s,3);
    assert.equal(s.relayPatrol.length,2);
    assert.ok(s.playerInspectionPatrol());
    if(evade)assert.ok(s.playerInspectionPatrol().search);
    for(let i=0;i<4200 && s.relayPatrol;i++){
        assert.ok(s.relayPatrol.every(h=>!h.hostile));
        tick(s);
    }
    assert.ok(!s.relayPatrol);
    assert.equal(s.save.story.ch1.loggedByConcord,!evade);
    if(evade){s.toggleTransponder();park(s,RELAY);}
    tick(s,601);
    s=reload(s,4);
    assert.equal(s.save.player.currentTargetId,'gatehouse-twelve');
    s.dockAt('gatehouse-twelve',true);
    assert.deepEqual(talk(s,'tamsin-orl',4),['match','missing','envelope']);
    s=reload(s,5);
    assert.ok(await s.launch());
    assert.equal(s.waveOwner,undefined);
    assert.equal(s.save.world.plannedDestinationId,WRECKS);
    jump(s,'meridian-verge-point');
    assert.equal(s.save.player.currentTargetId,WRECKS);
    tick(s);
    assert.ok(!s.waveOwner && !s.storyGroup);
    park(s,WRECKS,3400);
    awaitFleet(s);
    assert.ok(s.storyGroup.every(h=>h.jumpArrivalAt===undefined));
    const [ace,,,brigid,cannon,barrage,tug,other]=s.storyGroup;
    assert.deepEqual([brigid.variant,cannon.variant,barrage.variant],['rookery','ironjaw','barge']);
    assert.equal(storyObjective(s.save),'Hide in the wreck.');
    assert.equal(ace.pilot.tier,'ace');
    assert.equal(ace.hullId,'lancer');
    assert.ok(s.storyGroup.filter(h=>!h.capitalClass).every(h=>h.unmarked));
    assert.equal(s.save.player.credits,credits);
    s.destroyShip(tug,'player');
    s.destroyShip(other,'player');
    s=reload(s,5);
    assert.equal(s.storyGroup.length,6);
    if(evade){
        s.save.story.ch1.scene.elapsed=EXTRACTION-dt;
        tick(s);
    }else{
        const kestrel=s.storyGroup[0];
        s.damageShip(kestrel,1e6,'player',kestrel.position);
        assert.equal(kestrel.hull,kestrel.maxHull*.35);
        tick(s);
        assert.equal(s.save.story.ch1.step,5);
        park(s,WRECKS,4920);
        tick(s);
    }
    assert.equal(s.save.story.ch1.step,6);
    assert.equal(s.save.player.currentTargetId,WRECKS);
    assert.deepEqual(s.hyperdriveDestination().position,PAUL_POSITION);
    assert.ok(!s.storyGroup);
    assert.equal(s.lines.filter(l=>l===STORY_LINES.leave.text.en).length,1);
    s.banners.length=0;
    tick(s,930);
    assert.ok(s.lines.includes(STORY_LINES.meetPaul.text.en));
    assert.ok(s.lines.includes(STORY_LINES.survey.text.en));
    assert.ok(!s.waveOwner && !s.storyPaul);
    s=reload(s,6);
    parkByPaul(s,240);
    const max=s.playerStats().hull;
    s.save.player.hull=max-36;
    tick(s,900);
    assert.ok(s.storyPaul && !s.waveOwner);
    assert.equal(s.save.player.hull,max-36);
    parkByPaul(s,100);
    for(let i=0;i<1200 && s.save.player.hull===max-36;i++)tick(s);
    assert.ok(s.save.player.hull>max-36 && s.save.player.hull<max);
    assert.ok(Object.values(s.storyPaul.droneFleet.unitsById).some(d=>d.repairTargetId==='player' && d.repairAttached && d.repairing));
    const repaired=s.save.player.hull;
    s=reload(s,6);
    assert.equal(s.save.player.hull,repaired);
    assert.ok(Object.values(s.storyPaul.droneFleet.unitsById).some(d=>d.repairTargetId==='player' && d.repairAttached));
    for(let i=0;i<1300 && !s.waveOwner;i++)tick(s);
    assert.ok(s.save.player.hull>=max-.001);
    checkEntry(s,s.ships.filter(h=>h.unmarked && h.hull>0));
    assert.equal(s.activeInstanceId,WRECKS);
    assert.ok(s.storyPaul && s.campaignWingActive() && s.storyPaul.holdFire);
    assert.equal(s.storyPaul.cargo[SURVEY],1);
    assert.ok(!s.save.story.ch1.cargo[SURVEY]);
    s=reload(s,6);
    assert.equal(s.activeMugCargoCommodity(),COPY);
    if(evade){
        s.handleActions({jettison:true});
        assert.equal(s.save.story.ch1.cargo[COPY],undefined);
        assert.ok(s.lines.includes(STORY_LINES.cleanup.text.en));
    }else assert.ok(s.refuseCopy());
    assert.ok(!s.surrenderCopy());
    tick(s);
    assert.ok(s.waveOwner && s.ships.filter(h=>h.unmarked).every(h=>h.hostile && !h.holdFire));
    if(evade)assert.ok(s.ships.filter(h=>h.unmarked).every(h=>h.targetId===s.storyPaul.id));
    const speed=s.storyPaul.combatFit.stats.maxSpeed;
    for(const ship of s.ships.filter(h=>h.unmarked))s.destroyShip(ship,'player');
    // The entry search can wait a frame or two for clear space.
    for(let i=0;i<120 && !s.waveOwner.battle.warning;i++)tick(s);
    assert.ok(s.waveOwner.battle.warning);
    s=reload(s,6);
    assert.equal(s.waveOwner.battle.resolved,3);
    assert.ok(s.waveOwner.battle.warning);
    untilWave(s,2);
    checkEntry(s,s.ships.filter(h=>h.encounterSlot>=2));
    assert.ok(s.storyPaul && s.campaignWingActive());
    s.damageShip(s.storyPaul,s.storyPaul.shield+s.storyPaul.maxHull*.3,'environment',s.storyPaul.position);
    assert.ok(!s.save.story.ch1.enginesOut);
    tick(s,4);
    s=reload(s,6);
    assert.ok(s.storyPaul && s.campaignWingActive());
    const carrier=s.ships.find(h=>h.cargo?.[SCRIP]);
    if(!evade){
        assert.ok(!s.ejectPilot(carrier));
        s.destroyShip(carrier,'player');
        assert.ok(!s.save.story.ch1.foundScrip);
        collect(s,SCRIP);
        parkByPaul(s,100);
    }else s.destroyShip(carrier,'player');
    for(const h of s.ships.filter(h=>h.unmarked && h.hostile && h.hull>0))s.destroyShip(h,'player');
    untilWave(s,3);
    tick(s);
    assert.ok(s.save.story.ch1.enginesOut && !s.campaignWingActive());
    assert.equal(s.save.player.navTargetId,YARD);
    assert.equal(storyObjective(s.save),'Cover Paul on the way to Cairn Yard.');
    const third=s.ships.filter(h=>h.encounterSlot>=4 && h.encounterSlot<=6);
    checkEntry(s,third,3);
    assert.deepEqual(third.map(h=>[h.variant,h.pilot.tier]),[['scrapper','novice'],['jackal','novice'],['jackal','novice']]);
    assert.equal(third[0].targetId,s.storyPaul.id);
    assert.equal(s.storyPaul.combatFit.stats.maxSpeed,speed/2);
    assert.equal(s.storyPaul.combatFit.stats.afterburnSpeed,speed/2);
    tick(s,180);
    const previous=s.storyPaul.position.slice();
    s=reload(s,6);
    assert.deepEqual(s.storyPaul.position,previous);
    assert.ok(s.storyPaul.crippled && !s.storyPaul.burning);
    assert.equal(s.storyPaul.combatFit.stats.maxSpeed,speed/2);
    assert.equal(s.waveOwner.battle.index,3);
    for(const slot of [4,5])s.destroyShip(s.ships.find(h=>h.encounterSlot===slot),'player');
    untilWave(s,4);
    tick(s);
    const fourth=s.ships.filter(h=>h.encounterSlot>=7);
    checkEntry(s,fourth,3);
    assert.deepEqual(fourth.map(h=>[h.variant,h.pilot.tier]),[['maul','veteran'],['jackal','novice'],['jackal','novice']]);
    assert.equal(fourth[0].targetId,s.storyPaul.id);
    if(evade){
        s.damageShip(s.storyPaul,1e6,'environment',s.storyPaul.position);
        s=reload(s,6);
        assert.ok(s.save.story.ch1.paulDead && !s.storyPaul);
        assert.equal(barMessagesAt(s.save,'rook').some(m=>m.personId==='paul'),false);
        s.save.world.localContractOffersDirty=true;
        refreshMissionOffers(s.save);
        assert.ok(!s.save.world.offers.rook.some(m=>m.chainId==='paul-tag'));
    }
    // A reloaded flight is restored over the next frames.
    for(let i=0;i<10;i++){
        for(const h of s.ships.filter(h=>h.encounterSlot>=6 && h.hull>0))s.destroyShip(h,'player');
        tick(s);
    }
    tick(s,110);
    s=reload(s,6);
    assert.ok(s.save.story.ch1.clearedRaid);
    assert.ok(!s.lines.includes(STORY_LINES.thanks.text.en));
    if(evade){
        const log=missionGoals(s).find(g=>g.kind==='wreck' && g.id.includes('story-paul'));
        assert.ok(log && missionWreck(s,log.id));
        assert.match(storyObjective(s.save),/survey log/);
        assert.equal(s.save.story.ch1.cargo[SURVEY],undefined);
        collect(s,SURVEY);
        s=reload(s,6);
        tick(s);
    }else{
        const paul=s.storyPaul;
        assert.ok(paul && !paul.burning);
        // The Cethlenn's last seeker may still be flying at Paul.
        for(let i=0;i<900 && !(s.save.story.ch1.clearSeconds>=1.99);i++)tick(s);
        const start=rangeFromYard(paul);
        assert.ok(s.save.story.ch1.clearSeconds>=1.99 && s.save.story.ch1.clearSeconds<5);
        tick(s,180);
        assert.ok(paul.storyDocking && !s.storyPaul);
        assert.ok(start>rangeFromYard(paul));
    }
    assert.equal(s.save.story.ch1.step,7);
    assert.equal(s.save.player.currentTargetId,'helix');
    assert.ok(s.save.player.credits>credits);
    for(const key of ['meetPaul','survey','pings','copyLog','patch','demand','engines','pursuit'])
        assert.equal(s.lines.filter(l=>l===STORY_LINES[key].text.en).length,1,key);
    s=reload(s,7);
    assert.equal(s.banners.at(-1).line,'Talk to Mara at Helix.');
    assert.equal(s.lines.filter(l=>l===STORY_LINES.thanks.text.en).length,evade?0:1);
    assert.equal(s.save.story.ch1.foundScrip,!evade);
    assert.equal(s.save.story.ch1.copySurrendered,evade);
    assert.ok(!paulAvailable(s.save));
    assert.equal(s.save.story.ch1.cargo[SURVEY],1);
    assert.ok(!s.save.player.cargo[SURVEY]);
    s.dockAt('helix',true);
    assert.deepEqual(talk(s,'mara-vek',7),[evade?'surveyLost':'surveySafe','certify',evade?'findTamsin':'checkTamsin']);
    assert.ok(!s.save.story.ch1.cargo[SURVEY]);
    assert.equal(storyObjective(s.save),'Ask for Tamsin at Gatehouse Twelve.');
    s=reload(s,7);
    await s.launch();
    jump(s,'verge-meridian-point');
    s.selectTarget('location','gatehouse-twelve','map');
    s.dockAt('gatehouse-twelve',true);
    assert.deepEqual(talk(s,'relay-clerk',7),[evade?'absent':'detained','tag']);
    assert.ok(await s.launch());
    checkRelayDeparture(s,evade);
    tick(s,120);
    s=reload(s,7);
    assert.ok(s.save.story.ch1.tagRead>1.9);
    const notes=[];
    s.ui.showStory=note=>notes.push(note);
    tick(s,181);
    assert.equal(notes.length,1);
    assert.match(notes[0].title,/Tamsin Orl/);
    assert.match(notes[0].body,/courier.*Breakwater/);
    assert.match(notes[0].detail,/transponder code.*Paul’s survey log/);
    assert.ok(!s.relayPatrol);
    s=reload(s,8);
    assert.equal(s.save.world.plannedDestinationId,MEETING);
    jump(s,'meridian-verge-point');
    assert.equal(s.save.player.currentTargetId,MEETING);
    park(s,MEETING,750);
    tick(s,2);
    checkEntry(s,s.storyGroup,4);
    assert.equal(s.storyGroup[1].variant,'siege');
    const [courier,heimdall]=s.storyGroup;
    assert.equal(s.save.player.currentTargetId,courier.id);
    assert.equal(capitalHull(courier).mounts[s.getTargetRef().mount].kind,'engine');
    assert.equal(s.save.player.navTargetId,MEETING);
    assert.equal(s.strip.name,'Courier engines 2/2');
    assert.match(heimdall.name,/escort/);
    assert.deepEqual(missionGoals(s).filter(g=>g.kind==='ship'||g.id===MEETING).map(g=>g.id),[courier.id]);
    s.selectTarget('ship',heimdall.id);
    assert.equal(s.save.player.currentTargetId,heimdall.id);
    const original=courier.position;
    courier.position=[...s.save.player.position];courier.position[2]-=3000;
    Object.assign(s.renderer,{viewportWidth:900,viewportHeight:500,
        projectTargetToScreen:()=>({x:450,y:200,visible:true,behind:false})});
    const marker=missionMarkers(s).find(m=>m.id===courier.id);
    assert.ok(marker && !('name' in marker) && !('distance' in marker));
    s.selectTarget('ship',courier.id,'visual');
    s.maintainTargetLock();
    assert.equal(s.save.player.currentTargetId,courier.id);
    courier.position=original;
    assert.ok(!s.save.story.ch1.scene.attacked);
    const guard=s.storyGroup[1];
    hitMount(s,guard,0);
    assert.equal(guard.capitalMountHull[0],0);
    tick(s,180);
    s=reload(s,8);
    assert.ok(s.save.story.ch1.scene.elapsed>=2.99);
    assert.equal(s.storyGroup[1].capitalMountHull[0],0);
    if(evade){
        s.save.story.ch1.scene.elapsed=SPOOL-dt;
        tick(s);
        assert.ok(s.save.story.ch1.outboundVector);
        assert.ok(!s.save.story.ch1.cargo[KEY]);
    }else{
        const engines=capitalHull(s.storyGroup[0]).mounts.filter(m=>m.kind==='engine');
        hitMount(s,s.storyGroup[0],engines[0].index);
        s=reload(s,8);
        assert.equal(s.storyGroup[0].engineThrust,.5);
        tick(s);
        assert.equal(s.strip.name,'Courier engines 1/2');
        assert.match(s.strip.status,/Jump/);
        hitMount(s,s.storyGroup[0],engines[1].index);
        assert.ok(!s.save.story.ch1.foundKey);
        s=reload(s,9);
        collect(s,KEY);
    }
    s=reload(s,9);
    assert.equal(s.save.story.ch1.cargo[KEY],evade?undefined:1);
    s.dockAt('helix',true);
    const closing=talk(s,'rin-vek',9);
    for(const key of ['lost','death'])assert.equal(closing.includes(key),evade);
    for(const key of ['scrip','ellida','deny','repair'])assert.equal(closing.includes(key),!evade);
    s=reload(s,10);
    assert.ok(await s.launch());
    tick(s,5);
    assert.equal(s.lines.filter(l=>l===STORY_LINES.lanes.text.en).length,1);
    s=reload(s,11);
    assert.equal(storyObjective(s.save),'The relay says four minutes are missing.');
    assert.equal(s.save.story.ch2.unlocked,false);
    s.save.story.ch2.unlocked=true;
    assert.equal(paulAvailable(s.save),!evade);
});

function hitMount(s,ship,index){
    const point=frigateMountHitPosition(ship,index,new Vector3()).toArray();
    s.damageShip(ship,ship.shield+ship.capitalMountHull[index]+1,'player',point);
}
function parkByPaul(s,offset){
    const p=s.save.player;
    p.position=[...PAUL_POSITION];
    p.position[2]+=offset;
    p.velocity.fill(0);
    s.resetPlayerInterpolation(true);
    s.updateActiveInstance(true);
}
function rangeFromYard(h){return new Vector3(...h.position).distanceTo(new Vector3(...LOCATIONS[YARD].position));}
// Escort flights come in threes, and the next one only fits once a single
// raider is left: stand in for the pilot by thinning the live flight.
function thin(s){
    const live=s.ships.filter(h=>h.encounterId==='last-call' && h.hull>0 && !h.surrendered && !h.derelict);
    for(const h of live.slice(1))s.damageShip(h,1e6,'player',h.position);
}
function untilWave(s,index){
    for(let i=0;i<2400 && s.waveOwner.battle.index<index;i++){
        if(index>=4 && s.waveOwner.battle.index===3 && i%60===59)thin(s);
        tick(s);
    }
    assert.equal(s.waveOwner.battle.index,index);
}
function collect(s,id){
    const wreck=Object.values(s.save.world.combatWrecks).find(w=>w.contents.some(e=>e.commodity===id));
    assert.ok(wreck,id);
    if(wreck.blast)updateCombatLoot(s,wreck.blast.clearAt);
    s.save.player.position=[...wreck.position];
    updateCombatLoot(s,0);
    assert.equal(s.save.story.ch1.cargo[id],id===SCRIP?3:1);
}

// Formation search is time-sliced, including on a heavily loaded test host.
function awaitFleet(s){
    for(let i=0;i<650&&!s.storyGroup;i++)tick(s);
    assert.ok(s.storyGroup);
}

function alignNav(s){
    const p=s.save.player;
    const course=new Vector3(...s.hyperdriveDestination().position).sub(new Vector3(...p.position)).normalize();
    new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),course).toArray(p.rotation);
    p.angularVelocity.fill(0);
    s.resetPlayerInterpolation(true);
}

for(const grapple of [false,true])test('flagship radio follows the '+(grapple?'grapple':'cutters')+' across a checkpoint',async()=>{
    let s=rig(mercury(createNewSave(4242,{tutorial:false})));
    const calls=[];
    function listen(){
        s.ui.showPilotLine=(name,line,relation,ms,story,faction,portrait,identity,id,chatter,voice)=>{
            if(!story)return;
            const key=Object.keys(STORY_LINES).find(k=>STORY_LINES[k].text.en===line);
            assert.equal(voice,STORY_LINES[key].speaker);
            assert.ok(!chatter);
            if(voice==='paul'){
                assert.equal(name,'Paul');
                assert.equal(id,undefined);
                assert.ok(!s.storyPaul);
            }else{
                assert.equal(id,'last-call-kestrel');
                assert.equal(relation,'hostile');
                assert.equal(name,['warning','leave'].includes(key)?'[no_ID] Artemis':'Fleet comms');
            }
            const at=s.save.story.ch1.scene.elapsed;
            if(calls.length)assert.ok(at+dt>=calls.at(-1).end,key);
            calls.push({key,at,end:at+ms/1000});
        };
    }
    listen();
    await s.startStoryStep(5);
    awaitFleet(s);
    while(s.save.story.ch1.scene.elapsed<20)s.updateStory(dt);
    if(grapple)for(const h of s.storyGroup.filter(h=>h.storyRole==='tug'))s.destroyShip(h,'player');
    s=reload(s,5);
    listen();
    while(s.storyGroup)s.updateStory(dt);
    assert.deepEqual(calls.map(c=>c.key),grapple?['paulWarning','warning','leave']:['paulWarning','warning','cutCore','leave']);
    assert.deepEqual(calls.map(c=>Math.round(c.at*2)/2),grapple?[0,4,90]:[0,4,30,90]);
});

test('a deliberate jump to Helix stays uninterrupted and cannot start the raid',async()=>{
    const s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(5);
    awaitFleet(s);
    s.selectTarget('location','helix','map');
    alignNav(s);
    s.toggleHyperdrive();
    assert.ok(!s.autopilot);
    s.save.world.time+=30;
    s.toggleHyperdrive();
    for(let i=0;i<1500 && s.autopilot;i++)tick(s);
    assert.equal(s.save.story.ch1.step,6);
    assert.equal(s.save.player.currentTargetId,'helix');
    assert.ok(range(s,LOCATIONS.helix)<=hyperdriveArrivalRadius(LOCATIONS.helix)+20);
    assert.ok(!s.waveOwner && !s.storyPaul);
    assert.deepEqual(missionGoals(s).find(g=>g.id===WRECKS).position,PAUL_POSITION);
    s.selectTarget('location','gatehouse-twelve','map');
    jump(s,'verge-meridian-point');
    assert.equal(s.localNavigationTarget(s.buildNavigationMapModel().storyDestination).id,'meridian-verge-point');
    assert.ok(!s.waveOwner && !s.storyPaul);
});

for(const exit of ['extraction','fleet lock','reload'])test('flagship '+exit+' · chart the frigate and fly the actual jump',async()=>{
    const setup=createChapterStart(chapterBeats[5],chapterOptions(new URLSearchParams()));
    let s=rig(setup.save);
    await setup.start(s);
    awaitFleet(s);
    s.damagePlayer=()=>{};
    tick(s,920);
    const carrier=s.storyGroup.find(h=>h.variant==='rookery');
    assert.equal(s.storyGroup.filter(h=>h.launchOwner===carrier.id).length,4);
    if(exit==='fleet lock')s.selectTarget('ship',carrier.id,'map');
    s.save.story.ch1.scene.elapsed=EXTRACTION-dt;
    tick(s);
    assert.equal(s.save.story.ch1.step,6);
    assert.ok(!s.storyGroup && !s.ships.some(h=>h.hull>0 && (h.storyRole || h.launchOwner===carrier.id)));
    if(exit==='reload')s=reload(s,6);
    assert.equal(s.save.player.currentTargetId,WRECKS);
    assert.deepEqual(s.getTargetRef().position,PAUL_POSITION);
    assert.deepEqual(s.hyperdriveDestination().position,PAUL_POSITION);
    s.clearTarget();
    Object.assign(s.renderer,{viewportWidth:900,viewportHeight:500,projectTargetToScreen:()=>({x:450,y:200,visible:true,behind:false})});
    const marker=s.buildHudModel().missionMarkers.find(m=>m.id===WRECKS);
    assert.ok(marker && !('name' in marker) && !('distance' in marker));
    s.selectTarget('location',WRECKS,'map');
    tick(s,930);
    alignNav(s);
    assert.equal(s.hyperdriveBlockReason(),null);
    s.toggleHyperdrive();
    assert.ok(s.autopilot);
    for(let i=0;i<600 && s.autopilot;i++)tick(s);
    tick(s);
    assert.ok(!s.autopilot && s.storyPaul);
    assert.ok(range(s,s.storyPaul)<510 && range(s,s.storyPaul)>490);
    assert.equal(s.getTargetRef().name,s.storyPaul.name);
    assert.equal(s.activeInstanceId,WRECKS);
    assert.ok(!s.waveOwner);
    assert.ok(s.lines.includes(STORY_LINES.survey.text.en));
});

test('Memento continues to the real Cairn berth after handing off the log',async()=>{
    const s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(6,{part:'escort'});
    s.renderer.stationModelLoads=null;
    s.renderer.stationDockObstacles=new Map();
    untilWave(s,3);
    const at=s.save.world.time,paul=s.storyPaul;
    for(const slot of [4,5])s.destroyShip(s.ships.find(h=>h.encounterSlot===slot),'player');
    untilWave(s,4);
    for(const h of s.ships.filter(h=>h.encounterSlot>=6 && h.hull>0))s.destroyShip(h,'player');
    for(let i=0;i<8000 && !paul.stationDock;i++)tick(s);
    assert.ok(s.save.world.time-at>60 && s.save.world.time-at<=120,s.save.world.time-at);
    assert.equal(paul.stationDock?.id,YARD);
    assert.ok(rangeFromYard(paul)<=LOCATIONS[YARD].dockRadius);
    for(let i=0;i<6000 && paul.hull>0;i++)tick(s);
    assert.equal(paul.stationDock.phase,'docked');
    assert.equal(s.save.story.ch1.cargo[SURVEY],1);
});

test('hitting one escort raider turns its whole flight on the pilot for 30 seconds',async()=>{
    const s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(6,{part:'escort'});
    untilWave(s,3);
    tick(s);
    const flight=s.ships.filter(h=>h.encounterSlot>=4 && h.encounterSlot<=6);
    assert.equal(flight.length,3);
    assert.ok(flight.every(h=>h.targetId===s.storyPaul.id));
    const now=s.save.world.time;
    s.damageShip(flight[1],1,'player',flight[1].position);
    assert.ok(flight.every(h=>Math.abs(h.storyRetaliateUntil-now-30)<1e-6));
    s.save.player.position=flight[0].position.map((x,j)=>j===1?x+150:x);
    s.resetPlayerInterpolation(true);
    tick(s,30);
    assert.ok(flight.every(h=>h.hull<=0 || h.targetId!==s.storyPaul?.id));
    s.save.world.time+=31;
    tick(s);
    assert.ok(flight.every(h=>!(h.storyRetaliateUntil>s.save.world.time)));
});

test('the escort crosses the field boundary with the turret firing and the raiders still chasing Paul',async()=>{
    const s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(6,{part:'escort'});
    const paul=s.storyPaul;
    let shots=0;
    const fire=s.fireBeam.bind(s);
    s.fireBeam=(id,...args)=>{if(id===paul.id)shots++;return fire(id,...args);};
    for(let i=0;i<2700 && paul.hull>0;i++){
        if(i%30===0){
            s.save.player.position=paul.position.map((x,j)=>j===1?x+100:x);
            s.resetPlayerInterpolation(true);
        }
        if(s.waveOwner?.battle.index===3 && i%600===599)thin(s);
        tick(s);
    }
    assert.notEqual(s.activeInstanceId,WRECKS);
    assert.equal(s.waveOwner?.battle.index,4);
    assert.ok(shots>0);
    assert.ok(!paul.burning);
});

test('the flagship screen belongs to the wreck, independent of the pilot’s position and facing',async()=>{
    const s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(5);
    awaitFleet(s);
    const center=new Vector3(...FLAGSHIP_POSITION);
    const stations=session=>session.storyGroup.map(h=>[h.id,new Vector3(...h.position).sub(center).toArray()]);
    const expected=stations(s);
    assert.equal(expected.length,8);
    const tugs=s.storyGroup.filter(h=>h.storyRole==='tug');
    const bridge=new Vector3(...tugs[0].position).lerp(new Vector3(...tugs[1].position),.5);
    for(const h of s.storyGroup){
        const point=new Vector3(...h.position);
        assert.ok(s.entryPositionClear(point,s.activeFieldObstacles(),h.capitalClass?75:20),h.id);
        assert.ok(point.distanceTo(bridge)<(h.capitalClass?650:220),h.id);
        assert.equal(h.jumpArrivalAt,undefined);
        assert.ok(!h.careerJump);
    }
    const other=rig(mercury(createNewSave(718,{tutorial:false})));
    await other.startStoryStep(5);
    park(other,WRECKS,3400);
    other.save.player.rotation=[0,1,0,0];
    awaitFleet(other);
    assert.deepEqual(stations(other),expected);
    assert.deepEqual(stations(reload(other,5)),expected);
});

test('the gate approach and chapter start share a clear drop in sight of the screen and beside cover',async()=>{
    const start=createChapterStart(chapterBeats[5],chapterOptions(new URLSearchParams()));
    const review=rig(start.save);
    await start.start(review);
    const s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(4);
    finishStoryScene(s.save,4);
    await s.launch();
    jump(s,'meridian-verge-point');
    const p=s.save.player;
    assert.equal(s.hyperdriveDestination().id,WRECKS);
    const course=new Vector3(...LOCATIONS[WRECKS].position).sub(new Vector3(...p.position)).normalize();
    new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),course).toArray(p.rotation);
    s.resetPlayerInterpolation(true);
    s.hyperdriveEncounterCooldownUntil=s.save.world.time+60;
    s.toggleHyperdrive();
    assert.ok(s.autopilot);
    for(let i=0;i<1500 && s.autopilot;i++)tick(s);
    assert.deepEqual(p.position,review.save.player.position);
    assert.deepEqual(p.rotation,review.save.player.rotation);
    awaitFleet(s);
    const capitals=s.storyGroup.filter(h=>h.capitalClass);
    const nearest=Math.min(...capitals.map(h=>range(s,h)));
    assert.ok(nearest>=700 && nearest<=900,nearest);
    assert.ok(range(s,capitals.find(h=>h.variant==='barge'))<1200);
    assert.ok(range(s,capitals.find(h=>h.variant==='ironjaw'))>550);
    const drop=new Vector3(...p.position);
    Object.assign(s.renderer,{viewportWidth:900,viewportHeight:500,
        projectTargetToScreen:()=>({x:450,y:200,visible:true,behind:false})});
    const {target}=s.buildHudModel();
    assert.equal(target.name,'Flagship wreck');
    assert.ok(Math.abs(target.distance-drop.distanceTo(new Vector3(...FLAGSHIP_POSITION)))<1e-6);
    const cover=drop.clone().add(new Vector3(0,-280,-120));
    assert.ok(s.entryPositionClear(drop,s.activeFieldObstacles(),s.playerSpawnClearance()+40));
    assert.ok(s.entryPositionClear(cover,s.activeFieldObstacles()));
    assert.ok(!s.lineBlocked(drop,cover));
    for(const h of capitals){
        const point=new Vector3(...h.position);
        assert.ok(!s.lineBlocked(drop,point),h.id);
        assert.ok(s.lineBlocked(cover,point),h.id);
    }
});

test('the blockade stays on station, resumes a warning and a physical launch, and jumps out with Kestrel',async()=>{
    let s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(5);
    awaitFleet(s);
    const stations=s.storyGroup.filter(h=>h.capitalClass).map(h=>[...h.position]);
    const view=new Quaternion(...s.save.player.rotation).invert();
    for(const point of stations){
        const {x,y,z}=new Vector3(...point).sub(new Vector3(...s.save.player.position)).applyQuaternion(view);
        assert.ok(z<0 && Math.abs(x)<-z*.65 && Math.abs(y)<-z*.4);
    }
    s.damagePlayer=()=>{};
    tick(s,364);
    assert.deepEqual(s.lines,[STORY_LINES.paulWarning.text.en,STORY_LINES.warning.text.en]);
    assert.ok(!s.storyGroup.some(h=>h.launchOwner || h.openedFire));
    assert.equal(s.projectiles.length,0);
    const launcher=s.storyGroup.find(h=>h.variant==='barge');
    assert.equal(launcher.bargeLaunch.phase,'warning');
    tick(s,120);
    assert.equal(s.lines.length,2);
    const first=s.storyGroup.find(h=>h.launchOwner);
    assert.ok(first?.carrierLaunch);
    s=reload(s,5);
    const carrier=s.storyGroup.find(h=>h.variant==='rookery');
    assert.equal(carrier.carrierBattle.lanes[0].fighter.id,first.id);
    assert.ok(carrier.carrierBattle.lanes[0].fighter.carrierLaunch);
    assert.equal(s.storyGroup.find(h=>h.variant==='barge').bargeLaunch.fireAt,launcher.bargeLaunch.fireAt);
    let burst;
    s.damagePlayer=()=>{};
    s.playWorldSound=sound=>{if(sound==='flak-burst')burst??=s.save.story.ch1.scene.elapsed;};
    tick(s,710);
    assert.ok(burst>7&&burst<20,burst);
    assert.deepEqual(s.storyGroup.filter(h=>h.capitalClass).map(h=>h.position),stations);
    assert.equal(s.storyGroup.filter(h=>h.launchOwner).length,4);
    s=reload(s,5);
    assert.equal(s.storyGroup.filter(h=>h.launchOwner).length,4);
    s.hyperdriveFx='active';
    s.updateStory(dt);
    assert.equal(s.save.story.ch1.step,6);
    assert.ok(!s.ships.some(h=>h.storyRole&&h.hull>0));
});

for(const tow of [false,true])test('the core is lost on '+(tow?'a tow':'leaving the wreck field'),async()=>{
    let s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(5);
    awaitFleet(s);
    if(tow){
        s.save.player.hull=0;
        s.recoverPlayer();
        assert.ok(s.save.player.dockedAt);
    }else{
        park(s,WRECKS,5800);
        tick(s);
    }
    s=reload(s,6);
    assert.ok(!s.storyGroup);
});

test('legacy mid-ambush migration preserves a kill and does not roll a second copy',async()=>{
    let s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(6,{part:'raid'});
    tick(s);
    s.refuseCopy();
    s.destroyShip(s.ships.find(h=>h.encounterSlot===0),'player');
    s.persistSave();
    const c=s.save.story.ch1;
    delete c.version;
    c.step=5;
    c.raid.battle.survivors.length=4;
    c.raid.battle.site='verge-meridian-point';
    s=reload(s,6);
    tick(s);
    assert.equal(s.waveOwner.battle.resolved,1);
    assert.equal(s.waveOwner.battle.survivors.length,10);
    assert.equal(s.save.story.ch1.cargo[COPY],1);
    assert.ok(!s.activeMug());
});

test('a version 2 interception moves from Helix to the frigate without repeating the demand',async()=>{
    let s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(6,{part:'raid'});
    tick(s);
    assert.ok(s.surrenderCopy());
    park(s,'helix',1500);
    const c=s.save.story.ch1;
    c.version=2;
    c.raid.battle.site='helix';
    c.raid.battle.survivors.length=7;
    s=reload(s,6);
    tick(s);
    assert.ok(!s.waveOwner && !s.storyPaul);
    assert.equal(s.save.player.navTargetId,WRECKS);
    assert.deepEqual(s.hyperdriveDestination().position,PAUL_POSITION);
    parkByPaul(s,100);
    tick(s);
    assert.ok(s.storyPaul && s.waveOwner);
    assert.ok(s.save.story.ch1.copySurrendered && !s.activeMug());
    assert.equal(s.save.story.ch1.cargo[COPY],undefined);
    assert.equal(s.waveOwner.battle.survivors.length,10);
});

test('recovering the log under fire keeps it through reload and leaves the remaining waves to fight',async()=>{
    let s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(6,{part:'raid'});
    tick(s);
    assert.ok(s.refuseCopy());
    s.damageShip(s.storyPaul,1e6,'environment',s.storyPaul.position);
    collect(s,SURVEY);
    s=reload(s,6);
    tick(s);
    assert.equal(s.save.story.ch1.cargo[SURVEY],1);
    assert.ok(s.save.story.ch1.paulDead && !s.storyPaul);
    assert.equal(storyObjective(s.save),'Drive off the unmarked ships.');
    assert.ok(!missionGoals(s).some(g=>g.kind==='wreck' && g.id.includes('story-paul')));
    for(let i=1;i<=4;i++){
        untilWave(s,i);
        for(const h of s.ships.filter(h=>h.unmarked && h.hull>0))s.destroyShip(h,'player');
    }
    assert.equal(s.save.story.ch1.step,7);
    assert.equal(s.save.story.ch1.cargo[SURVEY],1);
    assert.ok(!s.lines.includes(STORY_LINES.engines.text.en) && !s.lines.includes(STORY_LINES.thanks.text.en));
});
