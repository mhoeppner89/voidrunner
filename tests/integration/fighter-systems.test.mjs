import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Quaternion } from 'three';
import { session } from '../helpers/session.mjs';
import { rig } from '../helpers/crew.mjs';
import { hydrateSave, createNewSave } from '../../src/game/save.js';
import { quoteShipTrade, commitShipTrade } from '../../src/game/shipTrade.js';
import { WEAPONS } from '../../src/game/weapons.js';
import { struckSystem } from '../../src/game/fighterImpact.js';
import { damagedThrust, restorePilotSystems, receiverGain, radarDamaged } from '../../src/game/fighterSystems.js';
import { wearFighterDrive, restoreFighterDrive } from '../../src/game/weaponFlight.js';
import { npcGain } from '../../src/game/sensorFlight.js';

function setup() {
    const s = session(), p = s.save.player;
    delete s.arena;
    s.save.world.time = 10;
    p.shield = 0;
    const hit = (dir, fraction=.48, point=[0,0,0]) => s.damagePlayer(
        s.playerStats().hull*fraction, 'weapons fire', true, WEAPONS.pulse, point, dir, 'shooter');
    const tick = n => {for (let i=0;i<n;++i) {
        s.save.world.time += 1/60;
        s.updateDamageControl(1/60);
    }};
    return {s,p,hit,tick};
}

test('only exposed weapon hits trip a circuit on a badly damaged Career fighter',()=>{
    for (const flags of [{arena:{}},{squad:{}},{activeRace:{state:'running'}}]){
        const {s,p,hit}=setup();
        Object.assign(s,flags);
        hit([0,0,50]);
        assert.equal(p.fighterDamage,undefined);
    }
    const {s,p,hit}=setup();
    p.shield=1;
    hit([0,0,50],.25);
    assert.equal(p.fighterDamage,undefined,'no wear on shield overflow');
    hit([0,0,50],.18);
    assert.equal(s.pilotFault(),undefined,'hull is still too healthy');
    s.damagePlayer(7,'asteroid',false,{},undefined,[0,0,10]);
    assert.equal(s.pilotFault(),undefined);
    hit([0,0,50],.01);
    assert.equal(s.pilotFault().kind,'drive');
    hit([80,0,0],.2);
    assert.equal(s.pilotFault().kind,'drive','no cascading system failures');
    assert.equal(struckSystem(p,[0,0,0],[0,0,0]),undefined);
    const story=setup();
    story.s.save.story.ch1={step:4};
    story.hit([80,0,0]);
    assert.equal(story.p.fighterDamage,undefined);
    story.p.fighterDamage={kind:'radar',quiet:0};
    assert.equal(story.s.pilotFault(),undefined,'no legacy faults while on a story flight');
    story.s.save.story.ch1.step=11;
    assert.equal(story.s.pilotFault().kind,'radar');
    const guided=setup();
    guided.s.save=createNewSave(718,{tutorial:true});
    guided.s.save.player.shield=0;
    guided.hit([0,0,50]);
    assert.equal(guided.s.save.player.fighterDamage,undefined);
});

test('one hardpoint cycles slowly, bypass takes five uninterrupted seconds and costs no ammo',()=>{
    const {s,p,hit,tick}=setup();
    hit([-.4,0,-80],.48,[-.3,0,-6]);
    assert.equal(p.fighterDamage.kind,'guns');
    assert.equal(p.fighterDamage.mount,0);
    const fire=()=>{
        s.firePlayerGuns();
        const [left,right]=Object.values(s.mountFireAt).map(t=>t-s.save.world.time);
        return left/right;
    };
    assert.ok(Math.abs(fire()-2)<1e-6);
    tick(280);
    s.afterburning=true;tick(1);s.afterburning=false;
    assert.equal(p.fighterDamage.quiet,0);
    tick(295);fire();tick(1);
    assert.equal(p.fighterDamage.quiet,0);
    tick(280);hit([80,0,0],.01);
    const before=JSON.stringify([p.ammo,p.energy,p.hull]);
    tick(299);assert.equal(s.damageReport().bypass,false);
    tick(1);assert.equal(s.damageReport().bypass,true);
    assert.equal(JSON.stringify([p.ammo,p.energy,p.hull]),before);
    assert.ok(Math.abs(fire()-1.25)<1e-6);
    hit([0,0,-80],.19);
    assert.equal(s.damageReport().bypass,false);
});

test('rotated, off-centre rear hits pull toward the right nozzle under power, then stabilise',()=>{
    const {p,hit,tick}=setup();
    const turn=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI/2);
    p.rotation=turn.toArray();
    hit([80,0,-.52],.48,[6,0,-.52]);
    assert.equal(p.fighterDamage.kind,'drive');
    assert.equal(p.fighterDamage.side,1);
    const v=new Vector3();
    assert.ok(damagedThrust(p.fighterDamage,v,turn,20,0,.1)<20);
    assert.ok(v.z<0);
    tick(300);
    v.set(0,0,0);
    assert.equal(damagedThrust(p.fighterDamage,v,turn,20,1.66,.1),18);
    assert.equal(v.lengthSq(),0);
});

test('damaged passive receiver misses distant sweeps, keeping optical and locked contacts',()=>{
    const {s,p,hit,tick}=setup();
    hit([80,0,0]);
    assert.equal(s.pilotFault().kind,'radar');
    s.playerExposureRange=()=>1200;
    s.npcSignatureRange=()=>1000;
    s.lineBlocked=()=>false;
    s.planetBlocksSignal=()=>false;
    const contact=(x,id)=>({id,position:[x,0,0],velocity:[0,0,0],hull:50,maxHull:100,playerSensorAwareness:1});
    const near=contact(430,'near'),far=contact(700,'far'),locked=contact(720,'lock');
    p.currentTargetId='lock';
    const sweep=t=>{s.save.world.time=t;for(const c of [near,far,locked])s.updateSensorAwareness(c,.8);};
    sweep(9.75);
    assert.equal(near.playerSensorAwareness,1);
    assert.equal(locked.playerSensorAwareness,1);
    assert.ok(far.playerSensorAwareness<.16);
    sweep(11);assert.equal(far.playerSensorAwareness,1);
    tick(300);
    assert.equal(receiverGain(p.fighterDamage,9.75),.85);
    sweep(9.75);assert.equal(far.playerSensorAwareness,1);
});

test('an NPC with a damaged receiver loses and reacquires an existing distant track on every sweep',()=>{
    const {s,p}=setup();
    s.playerExposureRange=s.npcSignatureRange=()=>1000;
    s.lineBlocked=s.planetBlocksSignal=()=>false;
    p.transponder=true;
    const contacts=[430,700,700,1100].map((x,i)=>({id:'c'+i,position:[x,0,0],hull:50,maxHull:100,
        velocity:[0,0,0],radarWear:i===2?0:.22,playerAwareness:1}));
    const [near,far,intact,beyond]=contacts;
    for(let i=0;i<60*20;i++){
        s.save.world.time=9.6+i/60;
        for(const c of contacts)s.updateSensorAwareness(c,1/60);
        if (i===45)assert.ok(beyond.playerAwareness>.85,'ordinary out of range fade');
        if (i%192===62)assert.equal(far.playerAwareness,0);
        if (i%192===120)assert.equal(far.playerAwareness,1);
        assert.equal(near.playerAwareness,1);
        assert.equal(intact.playerAwareness,1);
    }
});

test('enemy sensor damage and the affected exhaust bank survive a fighter checkpoint',()=>{
    const fighter=()=>({hull:54,maxHull:100,rotation:[0,0,0,1],position:[7,0,0],combatFit:{stats:{maxSpeed:80,acceleration:40}}});
    const ship=fighter();
    wearFighterDrive(ship,19,[8,0,0],[80,0,0],true);
    wearFighterDrive(ship,19,[6,0,3],[6,0,50],true);
    const copy=fighter();
    restoreFighterDrive(copy,ship);
    assert.ok(radarDamaged(copy));
    assert.equal(copy.driveSide,-1);
    assert.ok(npcGain(copy,.5)<npcGain(copy,1.5));
    assert.equal(npcGain(copy),npcGain(fighter()),'active transmission is unchanged');
});

test('a live bypass stays on the owned hull across load, swap and service',()=>{
    const {s,p,hit,tick}=setup();
    hit([0,0,70]);tick(91);
    const copy=hydrateSave(JSON.parse(JSON.stringify(s.save))).player;
    restorePilotSystems(copy,200);
    assert.deepEqual(copy.fighterDamage,p.fighterDamage);
    const other=rig(createNewSave(29,{tutorial:false})).player;
    other.dockedAt='rook';
    const berth=other.storedShips.wayfarer;
    berth.locationId='rook';
    Object.assign(berth.resources,{hull:p.hull,fighterDamage:p.fighterDamage});
    const swap=id=>assert.equal(commitShipTrade(other,quoteShipTrade(other,id)).ok,true);
    swap('wayfarer');
    assert.equal(other.fighterDamage.kind,'drive');
    swap('talon');
    assert.equal(other.fighterDamage,undefined);
    assert.equal(other.storedShips.wayfarer.resources.fighterDamage.kind,'drive');
    s.dockHasService=()=>true;s.dronesSafelyStowed=()=>true;
    s.ui.refreshDock=()=>{};s.persistSave=()=>{};p.credits=1e6;p.dockedAt='helix';
    s.repair();
    assert.equal(p.fighterDamage,undefined);
    assert.equal(p.hull,s.playerStats().hull);
    copy.fighterDamage={kind:'database'};restorePilotSystems(copy,200);
    assert.equal(copy.fighterDamage,undefined);
});
