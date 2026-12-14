import test from 'node:test';
import assert from 'node:assert/strict';
import {career} from '../helpers/crew.mjs';
import {createNewSave,hydrateSave,saveGame,SAVE_KEY} from '../../src/game/save.js';
import {setLanguage} from '../../src/game/i18n.js';
import {getTutorialQuest,advanceTutorialCampaign,skipTutorialCampaign} from '../../src/game/tutorialCampaign.js';
import {LOCATIONS} from '../../src/game/data.js';
import {checkpointBattle,interruptedBattle,startBattle} from '../../src/game/careerWaves.js';
import {updateCombatLoot,combatWreckNode} from '../../src/game/careerLoot.js';
import {COPY,SCRIP,RELAY,storyObjective,storyConversation,finishStoryScene,STORY_LINES} from '../../src/game/storyCampaign.js';

const dt=1/60;
function rig(save,lines=[]){
    const s=career(save);
    setLanguage('en');
    s.lines=lines;
    s.ui.showPilotLine=(name,line)=>lines.push(line);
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
    const next=rig(hydrateSave(JSON.parse(storage.get(SAVE_KEY))),s.lines);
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
function park(s,id,offset=100){
    const p=s.save.player;
    p.position=[...LOCATIONS[id].position];p.position[2]+=offset;p.throttle=0;p.velocity.fill(0);
    s.selectTarget('location',id,'map');
    s.resetPlayerInterpolation(true);
}
function range(s,ship){
    return Math.hypot(...ship.position.map((n,k)=>n-s.save.player.position[k]));
}
function checkEntry(s,group){
    assert.equal(group.length,2);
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
    assert.equal(talk(s,'mara-vek',1,Number(evade)).includes('strike'),evade);
    s=reload(s,2);
    assert.ok(await s.launch());
    jump(s,'verge-meridian-point');
    s.dockAt('gatehouse-twelve',true);
    assert.deepEqual(talk(s,'tamsin-orl',2),['inquiry','lamp','fault']);
    s=reload(s,3);
    assert.ok(await s.launch());
    park(s,RELAY);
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
    s.dockAt('gatehouse-twelve',true);
    assert.deepEqual(talk(s,'tamsin-orl',4),['match','missing','envelope']);
    s=reload(s,5);
    assert.ok(await s.launch());
    assert.equal(s.waveOwner,undefined);
    jump(s,'meridian-verge-point');
    tick(s,1);
    checkEntry(s,s.ships.filter(h=>h.unmarked));
    assert.ok(s.ships.filter(h=>h.unmarked).every(h=>h.dark && !h.name.includes('Talon')));
    s=reload(s,5);
    assert.equal(s.activeMugCargoCommodity(),COPY);
    assert.equal(s.save.player.credits,credits);
    if(evade){
        s.handleActions({jettison:true});
        assert.equal(s.save.story.ch1.cargo[COPY],undefined);
        assert.equal(s.save.player.credits,credits);
        assert.ok(!s.waveOwner&&!s.ships.some(h=>h.unmarked&&h.hull>0));
    }else{
        tick(s,600);
        assert.ok(s.storyPaul && range(s,s.storyPaul)>1400);
        const lead=s.ships.find(h=>h.encounterSlot===0);
        s.destroyShip(lead,'player',lead.position);
        s.damageShip(s.storyPaul,1e6,'environment',s.storyPaul.position);
        assert.ok(s.storyPaul.poweredDown);
        tick(s,3);
        assert.ok(s.waveOwner.battle.warning);
        s=reload(s,5);
        assert.equal(s.waveOwner.battle.resolved,1);
        assert.ok(s.storyPaul.poweredDown);
        assert.equal(s.storyPaul.hull,1);
        assert.ok(s.waveOwner.battle.warning);
        for(let i=0;i<310 && s.waveOwner.battle.index===1;i++)tick(s);
        checkEntry(s,s.ships.filter(h=>h.encounterSlot>=2));
        s=reload(s,5);
        const carrier=s.ships.find(h=>h.cargo?.[SCRIP]);
        s.surrenderShip(carrier,{action:'down',credited:true});
        assert.ok(s.claimSurrendered(carrier));
        assert.ok(!s.save.story.ch1.foundScrip);
        const crate=Object.values(s.save.world.combatWrecks).find(w=>w.contents.some(e=>e.commodity===SCRIP));
        s.save.player.position=[...crate.position];updateCombatLoot(s,0);
        assert.equal(s.save.story.ch1.cargo[SCRIP],3);
        for(const h of s.ships.filter(h=>h.unmarked && h.hostile))s.destroyShip(h,'player',h.position);
        assert.ok(s.save.player.credits>credits);
        assert.equal(s.lines.filter(l=>l===STORY_LINES.help.text.en).length,1);
    }
    assert.equal(s.lines.filter(l=>l===STORY_LINES.demand.text.en).length,1);
    s=reload(s,6);
    assert.equal(s.save.story.ch1.foundScrip,!evade);
    assert.equal(s.save.story.ch1.copySurrendered,evade);
    s.dockAt('helix',true);
    const closing=talk(s,'rin-vek',6);
    assert.equal(closing.includes('lost'),evade);
    assert.equal(closing.includes('scrip'),!evade);
    s=reload(s,7);
    assert.ok(await s.launch());
    tick(s,5);
    assert.equal(s.lines.filter(l=>l===STORY_LINES.lanes.text.en).length,1);
    s=reload(s,8);
    assert.equal(storyObjective(s.save),'The relay says four minutes are missing.');
    assert.equal(s.save.story.ch2.unlocked,false);
});

test('refusing the demand locks in combat and the destroyed carrier leaves collectible scrip across reloads',async()=>{
    let s=rig(createNewSave(4242,{tutorial:false}));
    Object.assign(s.save.story.ch1,{step:5,cargo:{[COPY]:1}});
    assert.ok(await s.launch());
    jump(s,'verge-meridian-point');
    jump(s,'meridian-verge-point');
    tick(s);
    assert.ok(s.refuseCopy());
    assert.equal(s.surrenderCopy(),false);
    assert.ok(s.ships.filter(h=>h.unmarked).every(h=>!h.holdFire));
    for(const h of s.ships.filter(h=>h.unmarked))s.destroyShip(h,'player',h.position);
    tick(s,305);
    const carrier=s.ships.find(h=>h.cargo?.[SCRIP]);
    assert.ok(carrier);
    s.destroyShip(carrier,'player',carrier.position);
    assert.ok(!s.save.story.ch1.foundScrip);
    s=reload(s,5);
    const wreck=Object.values(s.save.world.combatWrecks).find(w=>w.contents.some(e=>e.commodity===SCRIP));
    assert.ok(wreck);
    assert.ok(!s.ships.some(h=>h.cargo?.[SCRIP]));
    s.save.player.position=[...wreck.position];
    updateCombatLoot(s,0);
    assert.ok(s.save.story.ch1.foundScrip);
    assert.equal(s.save.story.ch1.cargo[SCRIP],3);
    assert.equal(s.save.story.ch1.cargo[COPY],1);
});
