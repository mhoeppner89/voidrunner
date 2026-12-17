import test from 'node:test';
import assert from 'node:assert/strict';
import {career,rig as mercury} from '../helpers/crew.mjs';
import {createNewSave,hydrateSave,saveGame,SAVE_KEY} from '../../src/game/save.js';
import {setLanguage} from '../../src/game/i18n.js';
import {getTutorialQuest,advanceTutorialCampaign,skipTutorialCampaign} from '../../src/game/tutorialCampaign.js';
import {LOCATIONS} from '../../src/game/data.js';
import {checkpointBattle,interruptedBattle,startBattle} from '../../src/game/careerWaves.js';
import {updateCombatLoot,combatWreckNode} from '../../src/game/careerLoot.js';
import {capitalHull} from '../../src/game/capitalHulls.js';
import {frigateMountHitPosition} from '../../src/game/capitalCombat.js';
import {Vector3} from 'three';
import {barMessagesAt,refreshMissionOffers} from '../../src/game/missions.js';
import {COPY,SCRIP,KEY,RELAY,WRECKS,MEETING,EXTRACTION,SPOOL,paulAvailable,storyObjective,storyConversation,finishStoryScene,STORY_LINES} from '../../src/game/storyCampaign.js';

const dt=1/60;
function rig(save,lines=[],banners=[]){
    const s=career(save);
    setLanguage('en');
    s.lines=lines;
    s.banners=banners;
    s.ui.showPilotLine=(name,line)=>lines.push(line);
    s.ui.showObjectiveBanner=banner=>banners.push(banner);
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
        assert.ok(marker.distance>s.playerStats().radarRange);
        assert.equal(marker.y,431,'the arrow for a point directly aft reaches the lower edge');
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
    checkEntry(s,s.storyGroup.slice(0,3),3);
    const [ace,,,brigid,cannon,barrage,tug,other]=s.storyGroup;
    assert.deepEqual([brigid.variant,cannon.variant,barrage.variant],['rookery','ironjaw','barge']);
    assert.equal(storyObjective(s.save),'Get clear of the wreck.');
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
    assert.equal(s.save.player.currentTargetId,'helix');
    assert.ok(!s.storyGroup);
    assert.equal(s.lines.filter(l=>l===STORY_LINES.leave.text.en).length,1);
    s.banners.length=0;
    park(s,WRECKS,5800);
    for(let i=0;i<650 && !s.waveOwner;i++)tick(s);
    checkEntry(s,s.ships.filter(h=>h.unmarked && h.hull>0));
    s=reload(s,6);
    assert.equal(s.activeMugCargoCommodity(),COPY);
    if(evade){
        s.handleActions({jettison:true});
        assert.equal(s.save.story.ch1.cargo[COPY],undefined);
        assert.ok(s.lines.includes(STORY_LINES.cleanup.text.en));
    }else assert.ok(s.refuseCopy());
    assert.ok(!s.surrenderCopy());
    assert.ok(s.waveOwner && s.ships.filter(h=>h.unmarked).every(h=>h.hostile && !h.holdFire));
    assert.ok(!s.storyPaul);
    for(const ship of s.ships.filter(h=>h.unmarked))s.destroyShip(ship,'player');
    tick(s,2);
    assert.ok(s.waveOwner.battle.warning);
    s=reload(s,6);
    assert.equal(s.waveOwner.battle.resolved,3);
    assert.ok(s.waveOwner.battle.warning);
    untilWave(s,2);
    checkEntry(s,s.ships.filter(h=>h.encounterSlot>=2));
    assert.ok(s.storyPaul && range(s,s.storyPaul)>1495);
    assert.ok(s.ships.filter(h=>h.encounterSlot>=2).every(h=>h.targetId===s.storyPaul.id));
    s.damageShip(s.storyPaul,s.storyPaul.shield+s.storyPaul.maxHull*.3,'environment',s.storyPaul.position);
    assert.ok(s.save.story.ch1.enginesOut);
    tick(s,4);
    s=reload(s,6);
    assert.ok(s.storyPaul && !s.campaignWingActive());
    const carrier=s.ships.find(h=>h.cargo?.[SCRIP]);
    if(!evade){
        assert.ok(!s.ejectPilot(carrier));
        s.destroyShip(carrier,'player');
        assert.ok(!s.save.story.ch1.foundScrip);
        collect(s,SCRIP);
    }else s.destroyShip(carrier,'player');
    for(const h of s.ships.filter(h=>h.unmarked && h.hostile && h.hull>0))s.destroyShip(h,'player');
    untilWave(s,3);
    const third=s.ships.filter(h=>h.encounterSlot>=4);
    checkEntry(s,third,3);
    assert.equal(third[0].pilot.tier,'veteran');
    assert.ok(third.every(h=>h.targetId===s.storyPaul.id));
    if(evade){
        s.damageShip(s.storyPaul,1e6,'environment',s.storyPaul.position);
        s=reload(s,6);
        assert.equal(s.banners.length,0);
        assert.ok(s.save.story.ch1.paulDead && !s.storyPaul);
        assert.equal(barMessagesAt(s.save,'rook').some(m=>m.personId==='paul'),false);
        s.save.world.localContractOffersDirty=true;
        refreshMissionOffers(s.save);
        assert.ok(!s.save.world.offers.rook.some(m=>m.chainId==='paul-tag'));
    }
    for(const h of s.ships.filter(h=>h.encounterSlot>=4))s.destroyShip(h,'player');
    if(!evade){
        tick(s,120);
        s=reload(s,6);
        const start=s.storyPaul.position.slice();
        assert.ok(s.save.story.ch1.clearedRaid && s.storyPaul);
        tick(s,120);
        assert.notDeepEqual(s.storyPaul.position,start);
        assert.equal(s.save.story.ch1.step,6);
        assert.equal(s.banners.length,0);
        assert.ok(!s.lines.includes(STORY_LINES.thanks.text.en));
        tick(s,60);
        assert.equal(s.save.story.ch1.step,7);
    }
    assert.ok(s.save.player.credits>credits);
    for(const key of ['demand','help','engines','pursuit'])assert.equal(s.lines.filter(l=>l===STORY_LINES[key].text.en).length,1,key);
    s=reload(s,7);
    assert.deepEqual(s.banners,[{kicker:'The Last Call',title:evade?'Paul is dead':'Paul is safe',line:'Talk to Mara at Helix.',ms:6500}]);
    assert.equal(s.lines.filter(l=>l===STORY_LINES.thanks.text.en).length,evade?0:1);
    assert.equal(s.save.story.ch1.foundScrip,!evade);
    assert.equal(s.save.story.ch1.copySurrendered,evade);
    assert.ok(!paulAvailable(s.save));
    s.dockAt('helix',true);
    assert.deepEqual(talk(s,'mara-vek',7),['certify','findTamsin']);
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
    tick(s,181);
    assert.ok(!s.relayPatrol);
    s=reload(s,8);
    assert.equal(s.save.world.plannedDestinationId,MEETING);
    jump(s,'meridian-verge-point');
    assert.equal(s.save.player.currentTargetId,MEETING);
    park(s,MEETING,750);
    tick(s,2);
    checkEntry(s,s.storyGroup,4);
    assert.equal(s.storyGroup[1].variant,'siege');
    assert.equal(s.save.player.currentTargetId,MEETING,'the courier does not take over the site lock');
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
function untilWave(s,index){
    for(let i=0;i<320 && s.waveOwner.battle.index<index;i++)tick(s);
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

test('the blockade stays on station, resumes a warning and a physical launch, and jumps out with Kestrel',async()=>{
    let s=rig(mercury(createNewSave(4242,{tutorial:false})));
    await s.startStoryStep(5);
    awaitFleet(s);
    const stations=s.storyGroup.filter(h=>h.capitalClass).map(h=>[...h.position]);
    for(const [x,y,z] of stations){
        const [px,py,pz]=s.save.player.position;
        assert.ok(z<pz && Math.abs(x-px)<(pz-z)*.65 && Math.abs(y-py)<(pz-z)*.4);
    }
    s.damagePlayer=()=>{};
    tick(s,364);
    assert.ok(!s.storyGroup.some(h=>h.launchOwner));
    const launcher=s.storyGroup.find(h=>h.variant==='barge');
    assert.equal(launcher.bargeLaunch.phase,'warning');
    tick(s,120);
    assert.ok(s.lines.includes(STORY_LINES.recognize.text.en));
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
    tick(s,420);
    assert.ok(burst>7&&burst<20);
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
    await s.startStoryStep(6);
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
    assert.equal(s.waveOwner.battle.resolved,1);
    assert.equal(s.waveOwner.battle.survivors.length,7);
    assert.equal(s.save.story.ch1.cargo[COPY],1);
    assert.ok(!s.activeMug());
});
