import test from 'node:test';
import assert from 'node:assert/strict';
import {career} from '../helpers/crew.mjs';
import {hydrateSave,saveGame,SAVE_KEY} from '../../src/game/save.js';
import {scenes,createCombatStart,isolateCombat,stageCombat} from '../../src/game/combatScenes.js';
import {distressDialogue} from '../../src/game/distressData.js';

const scene=scenes.find(d=>d.id==='jettison' && d.kind==='call');
function start(save){
    const fixture=createCombatStart(scene,718);
    const s=career(save??fixture.save);
    isolateCombat(s,fixture);
    s.hails=[];
    s.ui.showStoryLine=(name,line,tone,id)=>{if(id)s.hails.push(id);};
    if(!save)stageCombat(s,fixture);
    return s;
}
function tick(s,n=1){
    for(let i=0;i<n;i++)s.updateSimulation(1/60,{throttleSet:0});
}
function reload(s){
    s.snapshotDistressActors(s.save.world.distress.active);
    const storage=new Map();
    window.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
    assert.ok(saveGame(s.save));
    const next=start(hydrateSave(JSON.parse(storage.get(SAVE_KEY))));
    tick(next);
    return next;
}
const caller=s=>s.ships.find(h=>h.distressNeutral);
const crates=s=>Object.values(s.save.world.combatWrecks).filter(w=>w.distressEventId===s.save.world.distress.active.id);
function move(s,position,offset=0){
    const p=s.save.player;
    p.position=[...position];p.position[0]+=offset;p.velocity.fill(0);p.throttle=0;
    s.resetPlayerInterpolation(true);
}
function collect(s){
    for(const crate of crates(s)){
        move(s,crate.position);
        tick(s,2);
        assert.ok(!s.save.world.combatWrecks[crate.id]);
    }
    assert.equal(s.save.player.cargo.electronics,3);
}

for(const eject of [false,true])test('Copper Wren · collect '+(eject?'before the raid, pirates eject':'after destroying the pirates')+' and hand over once',()=>{
    let s=start();
    if(eject)collect(s);
    for(let wave=0;wave<2;wave++){
        const enemies=()=>s.ships.filter(h=>h.distressActor && h.hostile && h.hull>0);
        for(let i=0;i<1200&&!enemies().length;i++)tick(s);
        assert.equal(enemies().length,2);
        assert.equal(s.hails.length,0);
        assert.equal(s.chooseDistress('handover').ok,false);
        for(const h of enemies()){
            if(eject)assert.ok(s.ejectPilot(h));
            else s.destroyShip(h,'player');
        }
        if(!wave)s=reload(s);
    }
    if(eject)move(s,caller(s).position,4000);
    tick(s,60);
    assert.ok(s.save.world.distress.active.progress.returnClear);
    if(eject){
        const id=s.save.world.distress.active.id;
        assert.deepEqual(s.hails,[]);
        assert.ok(!distressDialogue(id,s.save).nodes.main.choices.some(c=>c.distressChoice==='handover'));
        assert.equal(s.chooseDistress('handover').ok,false);
        move(s,caller(s).position,120);
    }else collect(s);
    tick(s,120);
    const {world,player}=s.save;
    assert.deepEqual(s.hails,[world.distress.active.id]);
    assert.ok(distressDialogue(s.hails[0],s.save).nodes.main.choices.some(c=>c.distressChoice==='handover'));
    const before=player.credits;
    assert.ok(s.chooseDistress('handover').ok);
    assert.equal(world.distress.active,null);
    assert.equal(world.distress.history[0].outcome,'returned');
    assert.equal(player.cargo.electronics,undefined);
    assert.equal(s.chooseDistress('handover').ok,false);
    assert.equal(player.credits-before,1100);
});

test('the freighter and its containers retain bearings outside radar without exposing a raider',()=>{
    const s=start();
    tick(s,300);
    const ship=caller(s),pirate=s.ships.find(h=>h.hostile),crate=crates(s)[0];
    assert.ok(ship && pirate);
    move(s,ship.position,8000);
    tick(s,2);
    const goals=[ship, ...crates(s)];
    const contacts=s.buildNavigationMapModel().contacts, list=s.targetCandidates();
    for(const obj of goals){
        const contact=contacts.find(c=>c.id===obj.id);
        assert.ok(contact?.distance>s.playerStats().radarRange);
        assert.ok(list.some(t=>t.id===obj.id));
        s.selectTarget(contact.kind,obj.id,'map');
        tick(s);
        assert.equal(s.getTargetRef()?.id,obj.id);
    }
    assert.ok(!list.some(t=>t.id===pirate.id));
    s.selectTarget('ship',pirate.id,'map');
    assert.notEqual(s.save.player.currentTargetId,pirate.id);
    s.clearTarget();
    Object.assign(s.renderer,{viewportWidth:900,viewportHeight:500,
        projectTargetToScreen:()=>({x:-800,y:100,visible:false,behind:false})});
    const markers=s.buildHudModel().missionMarkers;
    for(const obj of goals){
        const marker=markers.find(m=>m.id===obj.id);
        assert.ok(Number.isFinite(marker.angle));
        assert.ok(!('name' in marker) && !('distance' in marker));
        assert.equal(Math.round(marker.x),32);
    }
    assert.equal(new Set(markers.map(m=>m.y)).size,markers.length);
    assert.ok(!markers.some(m=>m.id===pirate.id));
    s.renderer.projectTargetToScreen=()=>({x:450,y:200,visible:true,behind:false});
    const visible=s.buildHudModel().missionMarkers;
    assert.equal(visible.length,markers.length);
    assert.equal(new Set(visible.map(m=>m.x)).size,visible.length);
    assert.ok(visible.every(m=>m.angle==null && m.y===200));
});
