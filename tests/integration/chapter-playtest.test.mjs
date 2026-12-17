import test from 'node:test';
import assert from 'node:assert/strict';
import {career} from '../helpers/crew.mjs';
import {chapterBeats,chapterBeat,chapterOptions,chapterParams,createChapterStart,navigateBeat} from '../../src/game/chapterPlaytest.js';
import {PAUL_POSITION} from '../../src/game/storyRuntime.js';
import {CALL_DELAY,CLERK,COPY,SURVEY,HOME,KEY,MEETING,READ_SECONDS,RELAY,SCRIP,STORY_LINES,WRECKS,
    paulAvailable,storyConversation,storyObjective} from '../../src/game/storyCampaign.js';
import {LOCATIONS} from '../../src/game/data.js';
import {getLanguage} from '../../src/game/i18n.js';
import {hydrateSave} from '../../src/game/save.js';
import {storyReadiness} from '../../src/game/playerStrength.js';
import {isTutorialActive} from '../../src/game/tutorialCampaign.js';
import {AMMO_CAPACITY,missileCapacityForPlayer} from '../../src/game/weapons.js';

const defaults=chapterOptions(new URLSearchParams());
const alternate={...defaults,seed:4242,loggedByConcord:false,copySurrendered:true,paulDead:true};
const helix='helix';
const expected=[
    [0,helix,helix],[1,helix],[2,CLERK],[3,CLERK,RELAY],[4,CLERK],[5,helix,WRECKS],[6,helix,WRECKS],[6,helix,WRECKS],[6,helix,WRECKS],[6,helix,WRECKS],
    [7,helix],[7,CLERK],[7,CLERK,RELAY],[8,helix,MEETING],[9,helix],[10,helix,null],
];
async function start(beat,options=defaults) {
    const params=chapterParams(options,beat);
    const setup=createChapterStart(chapterBeat(params),chapterOptions(params));
    const s=career(setup.save);
    s.lines=[];
    s.ui.showPilotLine=(name,line)=>s.lines.push(line);
    await setup.start(s);
    return s;
}
function checkFit(s,options) {
    const p=s.save.player,stats=s.playerStats();
    const [ship,guns,credits]={
        loki:['speedster',['pulse-cannon','pulse-cannon'],1000],
        balor:['scrapper',Array(4).fill('pulse-cannon'),4800],
        hestia:['wayfarer',['beam-emitter','beam-emitter'],5000],
        mercury:['talon',['pulse-cannon','gauss-cannon','pulse-cannon'],5000],
    }[options.ship];
    assert.deepEqual(p.ownedShips,[ship]);
    assert.equal(p.shipId,ship);
    const fit=p.outfitting.loadouts[ship],base=id=>p.inventory.items[id].baseId;
    assert.deepEqual(fit.guns.map(base),guns);
    assert.deepEqual(fit.launchers.map(base),['seeker-launcher']);
    assert.deepEqual(fit.utility.filter(Boolean).map(base),options.ship==='balor'?['sustained-reactor']:[]);
    for(const item of Object.values(p.inventory.items)) {
        assert.equal(item.tier,1);
        assert.equal(item.rarity,'common');
        assert.equal(item.location.kind,'installed');
    }
    assert.equal(p.credits,credits);
    assert.deepEqual([p.hull,p.shield,p.energy,p.missiles],[stats.hull-(s.save.story.ch1.step===6 && s.save.story.ch1.meeting===3 ? 24:0),stats.shield,stats.energyCapacity,missileCapacityForPlayer(p)]);
    assert.ok(p.missiles>0);
    assert.deepEqual(p.ammo,AMMO_CAPACITY);
    assert.deepEqual(s.save.wing.pilots,[]);
    if (ship==='speedster' || ship==='scrapper') {
        assert.equal(storyReadiness(p),ship==='speedster'?54700:50000);
        assert.equal(fit.fireGroups.activeGroup,'ALL');
    }
}
function checkBeat(s,index,options) {
    const [step,port,target]=expected[index],{player:p,world,story:{ch1:c}}=s.save;
    assert.ok(!isTutorialActive(s.save));
    assert.equal(world.seed,options.seed);
    assert.equal(p.lastDockedAt,port);
    assert.equal(p.systemId,port===CLERK?'meridian':HOME);
    assert.equal(p.dockedAt,target===undefined?port:undefined);
    if(index===9)assert.ok(world.combatWrecks[p.currentTargetId].contents.some(e=>e.commodity===SURVEY));
    else assert.equal(p.currentTargetId,target??undefined);
    if(target) assert.equal(p.navTargetId,target);
    const site=step===6?{position:PAUL_POSITION}:LOCATIONS[target??port];
    const distance=Math.hypot(...p.position.map((n,i)=>n-site.position[i]));
    if(step===6) assert.equal(distance,index===9?320:100);
    else if(index===5) assert.equal(s.activeInstanceId,WRECKS);
    else if(index===15) assert.ok(distance>0 && distance<2000);
    else assert.equal(distance,target===RELAY?100:target===MEETING?750:target?1500:0);
    assert.equal(c.step,step);
    assert.equal(c.elapsed,step?CALL_DELAY:CALL_DELAY-10);
    assert.equal(c.read,step>=4?READ_SECONDS:0);
    assert.equal(world.scannedNodes.includes(RELAY),step>=4);
    assert.equal(c.loggedByConcord,step>=4 && options.loggedByConcord);
    assert.equal(c.paulDead,index===9 || step>=7 && options.paulDead);
    assert.equal(c.copySurrendered,index>=8 && options.copySurrendered);
    assert.equal(c.enginesOut,step>=7);
    assert.equal(c.foundScrip,index>=8);
    assert.equal(c.foundKey,step>=9);
    assert.equal(!!c.briefed,index===11||index===12);
    assert.equal(!!c.tag,index===12);
    assert.equal(!!c.departed,index===15);
    assert.equal(!!c.clearedRaid,index===9);
    assert.equal(c.raid?.battle.index,index===8?2:undefined);
    assert.ok(!c.scene && !c.patrol);
    assert.equal(s.save.story.ch2.unlocked,false);
    const cargo={};
    if(step>=2 && step<=9 && !c.copySurrendered)cargo[COPY]=1;
    if(index>=8)cargo[SCRIP]=3;
    if(index===10)cargo[SURVEY]=1;
    if(step>=9)cargo[KEY]=1;
    assert.deepEqual(c.cargo,cargo);
    checkFit(s,options);
}
test('all chapter starts and adjacent jumps use fresh careers with the selected history',async()=>{
    assert.equal(chapterBeats.length,expected.length);
    assert.deepEqual(defaults,{ship:'loki',seed:718,loggedByConcord:true,copySurrendered:false,paulDead:false,invulnerable:false});
    for(const [index,beat] of chapterBeats.entries()) {
        const s=await start(beat);
        checkBeat(s,index,defaults);
        s.save.player.hull=s.save.player.energy=s.save.player.missiles=1;
        s.save.story.ch1.cargo={};
        for(const [action,delta] of [['previous',-1],['restart',0],['next',1]]) {
            const target=navigateBeat(beat,action);
            assert.equal(target,chapterBeats[index+delta]);
            if(!target)continue;
            const options=action==='restart'?defaults:alternate;
            checkBeat(await start(target,options),index+delta,options);
        }
        assert.equal(navigateBeat(beat,'list'),null);
    }
});
test('all four ships retain their loadouts and full magazines after hydration',async()=>{
    for(const ship of ['loki','balor','hestia','mercury']) {
        const options={...alternate,ship};
        const s=await start(chapterBeats[6],options);
        checkBeat(s,6,options);
        checkFit(career(hydrateSave(JSON.parse(JSON.stringify(s.save)))),options);
    }
});
test('the first Gatehouse visit lets the pilot explain the call and ask how Tamsin knew Ada',async()=>{
    const {save}=await start(chapterBeats[2]);
    const {start:first,nodes}=storyConversation(save,'tamsin-orl',CLERK);
    assert.equal(first,'inquiry');
    assert.ok(Object.values(nodes).every(n=>n.speaker==='tamsin-orl' && !n.radio));
    const replies=Object.values(nodes).flatMap(n=>n.choices??[]);
    assert.deepEqual(replies.map(r=>r.next),['face','nightShift']);
    for(const lang of ['en','de']){
        assert.match(nodes.inquiry.choices[0].label[lang],/Wanderer/);
        assert.match(nodes.face.choices[0].label[lang],/mum|Mutter/);
        assert.match(nodes.nightShift.text[lang],/Ada.*Aron/);
        assert.match(nodes.lamp.text[lang],/battery|Batterie/);
        assert.match(nodes.risk.text[lang],/Concord/);
        assert.match(nodes.unseen.text[lang],/transponder off|ausgeschaltetem Transponder/);
    }
});
test('independent history choices reach the real clerk and family dialogue branches',async()=>{
    for(const loggedByConcord of [true,false]){
        const {save}=await start(chapterBeats[11],{...defaults,loggedByConcord});
        assert.equal(storyConversation(save,'relay-clerk',CLERK).start,loggedByConcord?'detained':'absent');
    }
    for(const paulDead of [false,true])for(const copySurrendered of [false,true]){
        const {save}=await start(chapterBeats[14],{...defaults,paulDead,copySurrendered});
        const {nodes}=storyConversation(save,'rin-vek',helix);
        assert.ok(nodes.scrip && nodes.ellida);
        assert.equal(nodes.static.next,copySurrendered?'lost':'doubt');
        assert.equal(nodes.deny.next,paulDead?'death':'repair');
        assert.equal(paulAvailable(save),false);
        save.story.ch2.unlocked=true;
        assert.equal(paulAvailable(save),!paulDead);
        assert.equal(!!save.story.ch1.cargo[COPY],!copySurrendered);
    }
});
test('radio starts, both buoy reads and their targets use the live story triggers',async()=>{
    const call=await start(chapterBeats[0]);
    call.updateStory(9);
    assert.equal(call.save.story.ch1.step,0);
    call.updateStory(1);
    assert.deepEqual(call.lines,[STORY_LINES.call.text[getLanguage()]]);
    const relay=await start(chapterBeats[3]);
    relay.updateStory(9);
    assert.ok(!relay.relayPatrol);
    relay.updateStory(1);
    assert.ok(relay.playerInspectionPatrol());
    const note=await start(chapterBeats[12]);
    note.updateStory(5);
    assert.equal(note.save.story.ch1.step,8);
    assert.ok(!note.relayPatrol);
    const end=await start(chapterBeats[15]);
    assert.equal(storyObjective(end.save),null);
    end.updateStory(1/60);
    end.updateStory(1/60);
    assert.deepEqual(end.lines,[STORY_LINES.lanes.text[getLanguage()]]);
    assert.equal(end.save.story.ch1.step,11);
});
