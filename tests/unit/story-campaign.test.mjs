import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Line3} from 'three';
import {LOCATIONS,navLocationIdsForSystem,COMMODITIES} from '../../src/game/data.js';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {COPY,SCRIP,RELAY,storyObjective,storyPeople,storyConversation,finishStoryScene,STORY_LINES} from '../../src/game/storyCampaign.js';
import {career} from '../helpers/crew.mjs';
import {GameUI} from '../../src/game/ui.js';
import {getTutorialQuest,skipTutorialCampaign} from '../../src/game/tutorialCampaign.js';

test('only pilots who missed the prologue introduce the recorder and Paul at Helix',()=>{
    for(const mode of ['absent','skipped','played']){
        const save=createNewSave(4242,{tutorial:mode!=='absent'});
        if(mode==='skipped')skipTutorialCampaign(save);
        if(mode==='played')getTutorialQuest(save).completedAt=1;
        save.story.ch1.step=1;
        const ui=Object.assign(Object.create(GameUI.prototype),{save});
        const script=storyConversation(save,'mara-vek','helix');
        ui.adventure={script,nodeId:script.start,noPrologue:ui.prologueUnplayed(),asked:new Set()};
        const reply=ui.adventureNode().choices?.[0];
        if(mode==='played')assert.equal(reply,undefined);
        else{
            assert.match(reply.label.en,/recorder.*frigate.*Paul.*SOS/);
            assert.match(reply.label.de,/Rekorder.*Fregatte.*Paul.*Notruf/);
            assert.equal(reply.next,'impatient');
        }
    }
});

test('the Helix debrief follows the clerk’s account and only offers a bearing the pilot saw',()=>{
    for(const logged of [false,true])for(const evidence of ['key','bearing','neither']){
        const save=createNewSave(4242);
        Object.assign(save.story.ch1,{step:9,loggedByConcord:logged,foundKey:evidence==='key',outboundVector:evidence==='bearing'});
        const {nodes}=storyConversation(hydrateSave(save),'mara-vek','helix');
        const reply=nodes.static.choices[0];
        assert.match(reply.label.en,logged?/questioning/:/drawers/);
        assert.match(reply.label.de,logged?/Verhör/:/Schubladen/);
        assert.equal(!!nodes.ellida,evidence==='key');
        assert.equal(!!nodes.trace,evidence==='bearing');
        if(nodes.trace){
            assert.match(nodes.doubt.choices[0].label.en,/jump bearing/);
            assert.match(nodes.doubt.choices[0].label.de,/Sprungkurs/);
            assert.equal(nodes.trace.next,'repair');
        }
    }
});

test('Meridian relay lies inside the approach and clear of the aperture, plant, and every incoming traffic lane',()=>{
    const gate=LOCATIONS['meridian-verge-point'], buoy=LOCATIONS[RELAY];
    const center=new Vector3(...gate.position), point=new Vector3(...buoy.position), closest=new Vector3();
    assert.ok(point.distanceTo(center)<1000 && point.distanceTo(center)>gate.radius+buoy.radius+100);
    const normal=center.clone().normalize(), side=new Vector3().crossVectors(normal,new Vector3(1,0,0)).normalize();
    assert.ok(new Vector3().subVectors(point,center).cross(normal).length()>gate.radius+100);
    for(const id of navLocationIdsForSystem('meridian')){
        if(id===gate.id||id===RELAY)continue;
        const lane=new Line3(center,new Vector3(...LOCATIONS[id].position));
        assert.ok(lane.closestPointToPoint(point,true,closest).distanceTo(point)>buoy.radius+200,id);
    }
    const session=career();
    session.save.player.systemId=gate.systemId;
    const ray=r=>[1,-1].map(sign=>center.clone().addScaledVector(side,r*gate.radius).addScaledVector(normal,sign*400));
    assert.ok(session.lineBlocked(...ray(.65)));
    for(const r of [0,.5,.9])assert.ok(!session.lineBlocked(...ray(r)));
});

test('both family contacts can start the recording, questions stay silent and Tamsin is available only for her two visits',()=>{
    const save=createNewSave(4242),c=save.story.ch1;
    const ui=Object.assign(Object.create(GameUI.prototype),{save,dockLocation:'helix'});
    c.step=1;
    for(const id of ['mara-vek','rin-vek']){
        const scene=storyConversation(save,id,'helix');
        assert.equal(scene.start,'welcome');
        assert.deepEqual(['welcome','impatient','playback'].map(key=>scene.nodes[key].speaker),['mara','rin','mara']);
        assert.equal(scene.nodes.playback.next,'conduit');
        assert.deepEqual(Object.values(scene.nodes).filter(n=>n.radio).map(n=>n.speaker),
            ['ada-vek','aron-vek','concord-flagship','aron-vek','ada-vek','concord-flagship']);
        assert.equal(scene.nodes.hold.next,'mum');
        assert.deepEqual(scene.nodes.rook.choices.map(ch=>ch.label.en),["I'll get the Meridian log.","Why did Concord bury this?"]);
        assert.equal(scene.nodes.strike.speaker,'mara');
    }
    assert.ok(Object.values(STORY_LINES).every(l=>l.text.en && l.text.de && l.text.en!==l.text.de));
    assert.equal(storyPeople(save,'gatehouse-twelve').length,0);
    finishStoryScene(save,1);
    assert.equal(c.cargo[COPY],1);
    assert.equal(ui.contactInPort({id:'rin-vek'}),false);
    assert.equal(storyPeople(save,'gatehouse-twelve')[0].id,'tamsin-orl');
    assert.equal(COMMODITIES[SCRIP],undefined);
    assert.equal(COMMODITIES[COPY],undefined);
    c.step=10;
    assert.equal(storyObjective(save),null);
    c.step=11;
    assert.equal(storyConversation(save,'lane-patron','helix'),undefined);
    save.story.ch2.unlocked=true;
    const future=hydrateSave(save);
    assert.equal(storyConversation(future,'lane-patron','helix').nodes.patron.text.en,STORY_LINES.patron.text.en);
});

test('legacy saves preserve completed calls, surrendered copies and pending departures',()=>{
    for(const [oldStep,expected] of [[0,0],[3,3],[4,4],[5,5],[6,7],[7,10],[8,11]]){
        const save=createNewSave(4242);
        save.story.ch1={step:oldStep,departed:true,copySurrendered:oldStep===6,read:12,foundScrip:true};
        const c=hydrateSave(save).story.ch1;
        assert.equal(c.step,expected);
        assert.equal(c.cargo[SCRIP],3);
        assert.equal(c.cargo[COPY],oldStep>=2 && oldStep<=5?1:undefined);
        if(oldStep===7)assert.ok(c.departed);
    }
});
