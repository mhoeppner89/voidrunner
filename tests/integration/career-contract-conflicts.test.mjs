import test from 'node:test';
import assert from 'node:assert/strict';
import {createNewSave} from '../../src/game/save.js';
import {getTutorialQuest} from '../../src/game/tutorialCampaign.js';
import {acceptMission, activateMission, completeBountyMission, generateMissionOffers} from '../../src/game/missions.js';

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
