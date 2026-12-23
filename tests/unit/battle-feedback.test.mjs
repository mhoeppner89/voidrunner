import {test} from 'node:test';
import assert from 'node:assert/strict';
import {capitalWarning, recordImpact, lossReport, confirmImpact, shieldCollapse} from '../../src/game/combatFeedback.js';
import {internetOffer,inviteLink} from '../../src/game/multiplayer/peerSignal.js';
import {setLanguage} from '../../src/game/i18n.js';
setLanguage('en');

test('the loss report keeps eight recent seconds, separates lives and escapes pilot text',()=>{
    const r={save:{world:{time:0}},ships:[{id:'p',name:'<pilot>'}]};
    for (let i=0;i<600;i++){
        r.save.world.time=i/60;
        recordImpact(r,1,0,'beam fire');
    }
    assert.equal(r.impactLog.length,8);
    const report=recordImpact(r,0,45,'blast damage',{id:'flak'},'p',true);
    assert.deepEqual([report.kind,report.shield,report.hull],['flak',480,45]);
    assert.match(lossReport(report,s=>s.replaceAll('<','&lt;')),/&lt;pilot> · Flak burst/);
    const next=recordImpact(r,0,12,'blast damage',{kind:'mortar'},'p',true);
    assert.equal(next.shield,0);
    assert.equal(next.kind,'guns');
    assert.equal(recordImpact(r,1,1,'beam fire',{id:'lance'},'p',true).kind,'lance');
});
test('capital warnings only count down timed attacks, with torpedoes first',()=>{
    const state={capitalAttack:'CHARGING',capitalAttackRemaining:1.04,variant:'barge'};
    assert.equal(capitalWarning(state),'FLAK 1.1 s');
    state.variant='siege';
    assert.equal(capitalWarning(state),'LANCE 1.1 s');
    assert.equal(capitalWarning({...state,variant:'cruiser'}),'CHARGING');
    assert.equal(capitalWarning({...state,capitalDisarmed:true}),'DISARMED');
    assert.equal(capitalWarning({...state,capitalTorpedoWarning:true}),'TORPEDO');
});
test('collapse cues are independent, weapon confirmation is limited across rapid hits',()=>{
    const cues=[];
    const r={save:{world:{time:1}},setOwnMonitorStatus(){},setMonitorStatus(){},audio:{playCockpit:s=>cues.push(s)}};
    assert.ok(shieldCollapse(r,true));
    assert.ok(shieldCollapse(r,false));
    assert.ok(!shieldCollapse(r,false));
    confirmImpact(r,0,{kind:'beam'});
    confirmImpact(r,4,{kind:'ripper'});
    assert.equal(r.hitStyle,'beam');
    r.save.world.time+=.25;
    confirmImpact(r,2,{category:'launcher'});
    assert.equal(r.hitStyle,'heavy');
    assert.deepEqual(cues,['targetShieldBreak','confirmShield','confirmHull']);
});
test('browser invite strips test parameters and keeps the offer in the fragment only',()=>{
    const code='VR1.A-b_1',link=inviteLink(code,'https://example.test/wws/game.html?test=combat#other');
    assert.equal(link,'https://example.test/wws/game.html#invite='+code);
    assert.equal(internetOffer(link),code);
    for(const input of [code,'1234','https://example.test/?invite='+code,link+'?extra=1','data:,#invite='+code])
        assert.equal(internetOffer(input),undefined);
});
