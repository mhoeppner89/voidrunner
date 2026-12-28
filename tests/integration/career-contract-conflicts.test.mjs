import test from 'node:test';
import assert from 'node:assert/strict';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {career} from '../helpers/crew.mjs';
import {getTutorialQuest} from '../../src/game/tutorialCampaign.js';
import {acceptMission, activateMission, completeBountyMission, generateMissionOffers, smuggleOffer} from '../../src/game/missions.js';

test('a mixed manifest gives the same exposure and warning in either order across saves', () => {
    for (const smuggleFirst of [true,false]) {
        const save=createNewSave(42,{tutorial:false});
        save.player.credits=500000;
        const smuggle=smuggleOffer(save,{id:'proof',locationId:'helix',destination:'rook',commodity:'medicine',quantity:1,rng:()=>.5});
        const freight=Array.from({length:15},(_,i)=>generateMissionOffers('helix',save,7,i))
            .flat().find(m=>m.kind==='delivery' && !m.membersOnly && m.quantity<5);
        for(const job of smuggleFirst?[smuggle,freight]:[freight,smuggle])assert.ok(activateMission(save,job).ok);
        for(const state of [save,hydrateSave(JSON.parse(JSON.stringify(save)))]) {
            const s=career(state);
            s.save.player.transponder=false;
            assert.deepEqual(s.missionEncounterPressure(),{kind:'sealed-route-dark',level:.72,message:null});
            s.save.player.transponder=true;
            const visible=s.missionEncounterPressure();
            assert.equal(visible.level,1.05);
            assert.ok(visible.message);
        }
    }
});

test('prologue Helix cycle 1 separates the two Mourning Line warrants and reserves accepted sites across boards', () => {
    const save = createNewSave(4242,{tutorial:true});
    const quest = getTutorialQuest(save);
    quest.stepId = 'earn-standing';
    quest.flags.openWorld = true;
    const board = save.world.offers.helix = generateMissionOffers('helix',save,7,1);
    const marks = board.filter(m => m.kind === 'bounty');
    assert.equal(marks.length,2);
    assert.notEqual(marks[0].targetZone,marks[1].targetZone);
    const [first,second] = marks;
    const duplicate = {...first,id:'other',origin:'rook',targetName:'Other'};
    save.world.offers.rook = [duplicate];
    assert.ok(acceptMission(save,'helix',first.id).ok);
    assert.equal(save.world.offers.rook.length,0);
    for (const offer of [duplicate, {...second,targetName:first.targetName},
        {kind:'patrol',status:'offered',destination:first.targetZone,id:'sweep',origin:'helix'}])
        assert.equal(activateMission(save,offer).ok,false);
    assert.ok(acceptMission(save,'helix',second.id).ok);
    assert.ok(completeBountyMission(save,first.id).ok);
    assert.equal(completeBountyMission(save,first.id).ok,false);
    assert.equal(save.world.missionSettlements.length,1);
    assert.deepEqual(save.activeMissions.map(m => m.id),[second.id]);
});
