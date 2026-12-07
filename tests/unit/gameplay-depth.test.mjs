import test from 'node:test';
import assert from 'node:assert/strict';
import {hunterChance,growRivalGun,MEMORY_LINES} from '../../src/game/careerMemory.js';
import {wingOrderTarget,drawWingFire,drawingWing,WING_REPLIES} from '../../src/game/wingOrders.js';
import {restoreFighterDrive,wearFighterDrive} from '../../src/game/weaponFlight.js';
import {DE_CATALOG} from '../../src/game/i18n-de.js';

test('hunter odds are linear across hostile standing and zero above it',()=>{
    for(const [standing,chance] of [[30,0],[-29,0],[-30,.1],[-65,.25],[-100,.4],[-200,.4]])
        assert.ok(Math.abs(hunterChance(standing)-chance)<1e-8);
});
test('a rival improves one grade per return and respects the regional tier ceiling',()=>{
    const gun={tier:1,rarity:'common'};
    for(const expected of [[2,'common'],[2,'uncommon'],[2,'uncommon']]){
        growRivalGun(gun,{danger:.1});assert.deepEqual([gun.tier,gun.rarity],expected);
    }
    growRivalGun(gun,{danger:.5});assert.equal(gun.tier,3);
    growRivalGun(gun,{danger:.5});assert.equal(gun.rarity,'rare');
    growRivalGun(gun,{danger:.7});assert.equal(gun.rarity,'epic');
    growRivalGun(gun,{danger:.7});assert.equal(gun.rarity,'epic');
});
test('every faction, rival and wing transmission has a German recording script',()=>{
    for(const pool of [...Object.values(MEMORY_LINES),...Object.values(WING_REPLIES.rin),...Object.values(WING_REPLIES.crew)])
        for(const line of pool)assert.ok(DE_CATALOG[line],line);
});
test('a fighter tracks front and rear damage independently, including partial wear on reload',()=>{
    const fighter=()=>({maxHull:100,combatFit:{stats:{maxSpeed:80,acceleration:40}},rotation:[0,0,0,1]});
    const ship=fighter(),hit=(s,damage,source)=>wearFighterDrive(s,damage,[0,0,0],source);
    hit(ship,30,[10,0,0]);assert.equal(ship.gunWear,undefined);
    hit(ship,10,[0,0,-10]);hit(ship,18,[0,0,10]);
    const loaded=fighter();restoreFighterDrive(loaded,ship);
    assert.equal(loaded.crippled,true);assert.equal(loaded.gunWear,.1);assert.equal(loaded.gunsDamaged,false);
    assert.equal(hit(loaded,8,[0,0,-10]),'guns');assert.ok(loaded.gunsDamaged);
    assert.equal(hit(loaded,50,[0,0,-10]),undefined);
    for(const flags of [{capitalClass:'frigate'},{tutorialCompanion:true},{race:true},{role:'miner'}]){
        const actor=Object.assign(fighter(),flags);hit(actor,50,[0,0,-10]);assert.equal(actor.gunWear,undefined);
    }
});
test('wing orders select the mark, tail, nearest pursuer, or no target, and attention has two slots',()=>{
    const actor=(id,x)=>({id,position:[x,0,0],hull:50,hostile:true,targetId:'player'});
    const wing={...actor('wing',0),hostile:false,wingOrder:'drawfire',coverTailId:'tail'};
    const mark=actor('mark',450),tail=actor('tail',200),near=actor('near',120);
    const s={ships:[wing,mark,tail,near],save:{world:{time:5},player:{currentTargetId:'mark',position:[0,0,0]}}};
    assert.equal(wingOrderTarget(s,wing,'aggressive'),mark);
    assert.equal(wingOrderTarget(s,wing,'defensive'),tail);
    assert.equal(wingOrderTarget(s,wing,'drawfire'),near);
    assert.equal(wingOrderTarget(s,wing,'breakoff'),undefined);
    for(const actor of [near,mark,tail])drawWingFire(s,wing,actor);
    assert.equal(drawingWing(s,near),wing);assert.equal(drawingWing(s,mark),wing);assert.equal(drawingWing(s,tail),undefined);
    near.position[0]=810;drawWingFire(s,wing,tail);assert.equal(drawingWing(s,tail),wing);
    near.position[0]=10;assert.equal(drawingWing(s,near),undefined);
    wing.wingOrder='breakoff';assert.equal(drawingWing(s,tail),undefined);
});
