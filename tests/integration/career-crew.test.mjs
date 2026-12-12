import test from 'node:test';
import assert from 'node:assert/strict';
import {career,hire} from '../helpers/crew.mjs';
import {crewAction,crewOffers,deductible,shareAward} from '../../src/game/careerCrew.js';
import {checkpointCrew} from '../../src/game/crewFlight.js';
import {hydrateSave} from '../../src/game/save.js';
import {quoteShipTrade} from '../../src/game/shipTrade.js';

test('local hire reserves a single hull and charges once',()=>{
    const {save}=career(), p=save.player;
    assert.deepEqual(crewOffers(save),crewOffers(save));
    const pilot=hire(save);
    assert.equal(p.credits,850000);
    assert.equal(crewAction(save,'hire',pilot.id,'wayfarer'),false);
    assert.equal(quoteShipTrade(p,'wayfarer').ok,false);
    save.world.time+=1800;
    assert.notEqual(crewOffers(save)[1].id,pilot.id);
});
test('sortie survives a checkpoint, one share and real service',async()=>{
    const s=career(),{save}=s,pilot=hire(save);
    await s.launch();
    const ship=s.ships.find(a=>a.crewPilot);
    assert.deepEqual(ship.combatFit.guns,save.player.outfitting.loadouts.wayfarer.guns);
    assert.deepEqual(ship.combatFit.droneTypes,[]);
    for(let i=0;i<60;i++)s.updateSimulation(1/60,{});
    assert.ok(ship.hull>0);
    ship.hull-=12;
    ship.gunWear=.1;
    shareAward(save,123);
    checkpointCrew(s);
    const copy=hydrateSave(JSON.parse(JSON.stringify(save)));
    const resumed=career(copy);
    const live=resumed.ships.filter(a=>a.crewPilot);
    assert.equal(live.length,1);
    assert.equal(live[0].crewPilot.id,pilot.id);
    assert.equal(live[0].hull,ship.hull);
    assert.equal(live[0].gunWear,.1);
    resumed.dockAt('helix',true);
    assert.equal(copy.wing.pay,12);
    assert.equal(copy.wing.service,168);
    assert.equal(copy.player.storedShips.wayfarer.resources.hull,ship.maxHull);
});
test('ejection leaves a locked claim, no loot, one deductible',async()=>{
    const s=career(),pilot=hire(s.save),p=s.save.player;
    await s.launch();
    const ship=s.ships.find(a=>a.crewPilot);
    s.damageShip(ship,1e6,'player');
    assert.equal(pilot.ship,undefined);
    assert.equal(p.stats.kills,0);
    assert.equal(p.credits,850000);
    s.dockAt('helix',true);
    const copy=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    assert.equal(crewAction(copy,'replace',pilot.id,'wayfarer'),true);
    assert.equal(crewAction(copy,'replace',pilot.id,'wayfarer'),false);
    assert.equal(copy.player.credits,850000-deductible('wayfarer'));
    assert.equal(copy.player.storedShips.wayfarer.resources.missiles,0);
});
test('Attack respects negotiations, delayed hits, dark running and a forced retreat',async()=>{
    const s=career();hire(s.save);await s.launch();
    const wing=s.ships.find(a=>a.crewPilot);
    const enemy=s.spawnShip('pirate',[...wing.position]);
    s.ships=[wing,enemy];enemy.position[0]+=180;
    s.wingOrderCommand('aggressive');
    s.updateAttackAI=()=>{};s.resolveNpcCollisions=()=>{};
    const step=()=>s.updateShip(wing,1/60,s.tmpShipPlayer.fromArray(s.save.player.position));
    for(const key of ['mug','pendingMug','inspection','standingDown','captured','surrendered']){
        enemy[key]=true;
        step();
        assert.equal(wing.targetId,undefined,key);
        assert.equal(wing.turretsHeld,true);
        if(key!=='pendingMug'){
            const shield=enemy.shield;
            s.damageShip(enemy,1,wing.id);
            assert.equal(enemy.shield,shield);
        }
        enemy[key]=undefined;
    }
    step();assert.equal(wing.targetId,enemy.id);
    enemy.pilot.temperament='timid';enemy.aiRng=()=>.55;enemy.mug={};
    s.sayGroupLine=()=>{};s.lineBlocked=()=>false;
    assert.equal(s.tryScareOffMug(enemy),true);
    s.save.player.transponder=false;step();
    enemy.mug={};
    assert.equal(s.tryScareOffMug(enemy),false);
    wing.hull=wing.maxHull/4;step();
    assert.equal(s.wingOrderCommand('aggressive'),false);
    assert.equal(wing.wingOrder,'breakoff');
});
test('a later kill still belongs to the ejected pilot, never the personal tally',async()=>{
    const s=career();hire(s.save);await s.launch();
    const wing=s.ships.find(a=>a.crewPilot);
    const enemy=s.spawnShip('pirate',[...wing.position]);
    s.damageShip(wing,1e6,enemy.id);
    s.ships=[enemy];
    s.damageShip(enemy,1e6,wing.id);
    assert.equal(s.save.player.stats.kills,0);
    assert.equal(s.save.player.credits,850000+enemy.bountyValue-Math.floor(enemy.bountyValue/10));
});
test('two pilots keep independent orders and qualify once per sortie',async()=>{
    const {rig}=await import('../helpers/crew.mjs');
    const {createNewSave}=await import('../../src/game/save.js');
    const s=career(rig(createNewSave(122,{tutorial:false}),'lancer',['wayfarer','talon']));
    const a=hire(s.save,'wayfarer',0),b=hire(s.save,'talon',1);
    a.sorties=9;b.sorties=29;
    await s.launch();
    s.wingOrderCommand('aggressive',1);
    assert.deepEqual([a.order,b.order],['defensive','aggressive']);
    s.wingOrderCommand();
    assert.deepEqual([a.order,b.order],['drawfire','drawfire']);
    shareAward(s.save,100,{kind:'delivery'});shareAward(s.save,80,{kind:'delivery'});
    s.dockAt('helix',true);
    assert.deepEqual([a.tier,b.tier],['veteran','ace']);
    assert.deepEqual([a.sorties,b.sorties],[10,30]);
    assert.equal(s.save.wing.pay,36);
    await s.launch();s.dockAt('helix',true);
    assert.deepEqual([a.sorties,b.sorties],[10,30]);
});
