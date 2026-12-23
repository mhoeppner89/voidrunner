import test from 'node:test';
import assert from 'node:assert/strict';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {acceptMission, completeMissionsAtDock, generateMissionOffers, hearBarMessage, journeySeconds} from '../../src/game/missions.js';
import {LOCAL_CONTRACT_CATALOG} from '../../src/game/localContracts.js';

const reload = save => hydrateSave(JSON.parse(JSON.stringify(save)));

test('all seven story chains pay above normal rates without raising bonds or adding escorts', () => {
    const save = createNewSave(34,{tutorial:false});
    for (const stage of LOCAL_CONTRACT_CATALOG) {
        save.world.localContractProgress[stage.chainId] = stage.stageIndex-1;
        const job = generateMissionOffers(stage.origin,save,7,0).find(o=>o.id===stage.id);
        const finale = !LOCAL_CONTRACT_CATALOG.some(s=>s.chainId===stage.chainId && s.stageIndex>stage.stageIndex);
        const percent = finale ? 75 : stage.stageIndex===1 ? 30 : 50;
        const standard = job.reward-job.storyPremium;
        assert.ok(standard>0 && job.storyPremium>=Math.ceil(standard*percent/100),stage.id);
        assert.ok(job.reward>=stage.reward,stage.id);
        assert.equal(job.deposit,stage.deposit);
        if (job.kind==='bounty') {
            assert.equal(job.escortCount,Number(stage.reward>6500));
            assert.ok(standard>=(stage.id==='quiet-signal-2'||stage.id==='cinder-crown-2'?45000:10500));
        }
    }
});

test('the public express rate and early bonus establish the floor, then the signed amount is final', () => {
    let save=createNewSave(171,{tutorial:false});
    hearBarMessage(save,'helix','mara-bell-1');
    const offer=save.world.offers.helix.find(o=>o.id==='mara-bell-1');
    // Two units, a planet approach, express rate and the full early bonus.
    const express=Math.round((3000+1000+2*100)*1.15)+35*journeySeconds('helix','vesper');
    assert.equal(offer.reward,express+Math.ceil(express*.30));
    const {reward,storyPremium}=offer;
    const before=save.player.credits;
    assert.ok(acceptMission(save,'helix',offer.id).ok);
    save.player.guildRank.merchant=3;
    save=reload(save);
    assert.equal(save.activeMissions[0].reward,reward);
    assert.equal(completeMissionsAtDock(save,'vesper').length,1);
    assert.equal(save.player.credits-before,reward);
    const [receipt]=reload(save).world.missionSettlements;
    assert.equal(receipt.storyPremium,storyPremium);
    assert.equal(receipt.reward,reward);
    assert.equal(receipt.total,reward+offer.deposit);
    assert.equal(receipt.bonus,0);
});

test('legacy unsigned postings upgrade once and do not compound on reload',()=>{
    const save=createNewSave(81,{tutorial:false});
    const old=save.world.offers.cairn.find(o=>o.id==='mourning-ledger-1');
    delete old.storyPremium;
    old.reward=3200;
    const read=s=>s.world.offers.cairn.find(o=>o.id===old.id);
    const upgraded=reload(save);
    assert.ok(read(upgraded).reward>old.reward);
    assert.equal(read(reload(upgraded)).reward,read(upgraded).reward);
});
