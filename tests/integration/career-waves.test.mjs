import test from 'node:test';
import assert from 'node:assert/strict';
import {warrantPlan, warrantRisk} from '../../src/game/warrantPlan.js';
import {generateMissionOffers, warrantReward} from '../../src/game/missions.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';

const job = {id:'test', pilot:{tier:'ace', temperament:'steady'}, hullId:'lancer', escortCount:1, membersOnly:true};
test('extra pilots and arrivals increase guaranteed pay once and extend only timed jobs', () => {
    const patrol = warrantPlan({...job, pilot:{tier:'veteran'}, escortCount:0, factionPatrol:true}, 1, 2);
    assert.deepEqual(patrol.groups, [[1,2],[0]]);
    assert.equal(43813 + patrol.premium, 51313);
    assert.equal(patrol.extension, 30);
    const plan = warrantPlan(job, 1, 3);
    assert.deepEqual(plan.groups, [[1,2],[3],[0,4]]);
    assert.equal(warrantRisk({...job, plan}), 3);
    assert.equal(plan.extension, 60);
    assert.equal(18240 + plan.premium, 43240);
    assert.equal(105600 + plan.premium, 130600);
    const nest = warrantPlan({...job, nest:true, escortCount:4}, 1, 3);
    assert.equal(78000 + nest.premium, 88000);
    assert.equal(nest.extension, 0);
});

test('tier I and novice marks stay immediate, legacy jobs retain their terms', () => {
    const save = createNewSave(4242, {tutorial:false});
    save.player.guildRank.bounty = 2;
    const marks = Array.from({length:20}, (_, i) => generateMissionOffers('helix', save, 7, i)).flat()
        .filter(m => m.plan?.tier === 1 && !m.factionPatrol);
    assert.ok(marks.length > 10);
    for (const m of marks) {
        assert.equal(m.plan.groups.length, 1);
        assert.equal(m.reward, warrantReward(m.origin,m.targetZone,m.pilot.tier,m.hullId,m.escortCount,2,save.world));
    }
    assert.equal(warrantPlan({...job, pilot:{tier:'novice'}}, 1, 3).groups.length, 1);
    const legacy = {...marks[0], status:'active'};
    delete legacy.plan;
    save.activeMissions.push(legacy);
    const restored = hydrateSave(save).activeMissions[0];
    assert.equal(restored.plan, undefined);
    assert.equal(restored.reward, legacy.reward);
});
