import test from 'node:test';
import assert from 'node:assert/strict';
import {career} from '../helpers/crew.mjs';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {physicalSignatureRangeValues,stepDriveHeat,baseSignatureForVariant,formationReturns,interceptReach,pulseReach} from '../../src/game/sensors.js';
import {pingRadar,updateFormationSensors} from '../../src/game/sensorFlight.js';
import {planSilentPatrol,advanceSilentPatrol,checkpointSilentPatrol,stalk} from '../../src/game/silentPatrol.js';
import {stepReceivers,resetReceiver,receiverView} from '../../src/game/multiplayer/matchSensors.js';

function flight(){
    const s=career(createNewSave(4242,{tutorial:false}));
    Object.assign(s.save.player,{dockedAt:undefined,position:[-30000,200,-30000],rotation:[0,0,0,1]});
    s.save.world.time=60;
    s.ships=[];
    s.lineBlocked=()=>false;
    return s;
}

test('standard passive ranges, drive heat, independent gun flash and radar reach',()=>{
    assert.deepEqual(['iris','talon','mule','picket','caravan','concord-carrier'].map(baseSignatureForVariant),[600,1000,2000,2000,4000,8000]);
    for(const [speed,burn,range] of [[0,false,2000],[.5,false,2000],[.75,false,2500],[1,false,3000],[1,true,5000]]){
        const heat=stepDriveHeat(0,speed,burn,1/60);
        assert.equal(physicalSignatureRangeValues('talon',heat,0,false,false,0,1,false),range);
        assert.equal(physicalSignatureRangeValues('talon',heat,400),range/4+400);
    }
    assert.deepEqual([pulseReach(500),pulseReach(4000),pulseReach(4000,1.5),interceptReach(),interceptReach(1.5)],[1000,2000,3000,8000,12000]);
});

test('formation returns have hysteresis and no identities or targeting data',()=>{
    const groups=new Map();
    const returns=gap=>formationReturns([{id:'a',signature:500,position:[0,0,0]},{id:'b',signature:500,position:[gap,0,0]}],groups);
    assert.deepEqual(returns(401),[]);
    assert.deepEqual(returns(400),[{position:[200,0,0],range:1000}]);
    assert.equal(returns(600).length,1);
    assert.deepEqual(returns(601),[]);
});

test('an active sweep leaves only a frozen echo and costs ten seconds, even after a save',()=>{
    const s=flight(),p=s.save.player;
    const h=s.spawnShip('pirate',[-29200,200,-30000],undefined,undefined,{tier:'novice'},{physical:true,hullId:'talon'});
    Object.assign(h,{dark:true,targetId:'player',driveHeat:0});
    const energy=p.energy;
    assert.equal(pingRadar(s),true);
    assert.deepEqual(s.pulseEchoes,[{position:[...h.position],size:1,until:64}]);
    assert.equal(s.canTargetShip(h),false);
    assert.equal(p.energy,energy);
    assert.equal(s.save.world.pulseReadyAt,70);
    h.position[0]+=100;
    assert.equal(s.pulseEchoes[0].position[0],-29200);
    s.save.world.time=64;updateFormationSensors(s);
    assert.equal(s.pulseEchoes.length,0);
    const resumed=career(hydrateSave(JSON.parse(JSON.stringify(s.save))));
    assert.equal(pingRadar(resumed),false);
    s.save.world.time=70;
    s.lineBlocked=()=>true;
    assert.equal(pingRadar(s),true);
    assert.deepEqual(s.pulseEchoes,[]);
});

test('silent pirates cross the same space before and after reload without arrival flares or resurrection',()=>{
    const s=flight();
    assert.ok(planSilentPatrol(s,[{tier:'novice',hullId:'talon',fitSeed:'test'}]));
    assert.equal(s.ships.length,0);
    const first=s.save.world.silentPatrol.flight[0].position[2];
    s.save.world.time+=10;
    advanceSilentPatrol(s);
    assert.ok(s.save.world.silentPatrol.flight[0].position[2]>first);
    for(let i=0;i<130 && !s.ships.length;i++){s.save.world.time++;advanceSilentPatrol(s);}
    const h=s.ships[0];
    assert.ok(h?.stalking && h.dark && !h.careerJump && !h.jumpArrivalAt);
    s.updateSensorAwareness(h,1/60);
    assert.equal(stalk(s,h,1/60),true);
    checkpointSilentPatrol(s);
    const saved=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    const r=flight();r.save=saved;
    advanceSilentPatrol(r,true);
    assert.equal(r.ships.length,1);
    assert.deepEqual(r.ships[0].position,h.position);
    assert.ok(r.ships[0].stalking && !r.ships[0].jumpArrivalAt);
    checkpointSilentPatrol(r);
    r.ships[0].hull=0;
    advanceSilentPatrol(r);
    assert.equal(r.save.world.silentPatrol,undefined);
});

test('host filters hidden actors, sends only bearings within the emitting radar range and enforces cooldown',()=>{
    const actor=(id,x)=>{
        const a={id,life:1,variant:'talon',position:[x,0,0],velocity:[0,0,0],speed:50,hull:100,maxHull:100,stats:{radarRange:2000}};
        resetReceiver(a);a.dark=true;return a;
    };
    const actors=[actor('a',0),actor('b',900),actor('c',8000),actor('d',8001),actor('e',12001)];
    const [a,b,c,d,e]=actors;
    const world={tick:6,bots:new Map(),session:{save:{world:{time:0}}},match:{players:new Map(actors.map(a=>[a.id,{alive:true,actor:a}]))}};
    const step=now=>stepReceivers(world,actors,new Map([['a',{radarPulse:true}]]),now,1/60);
    step(1);
    const view=receiverView(world,{actors:actors.map(({id})=>({id}))},'a');
    assert.deepEqual(view.actors,[{id:'a'}]);
    assert.deepEqual(view.sensor.echoes,[{position:[900,0,0],size:1,until:5}]);
    assert.deepEqual(c.receiver.warning,{direction:[-1,0,0],until:5});
    assert.equal(d.receiver.warning,undefined);
    b.position[0]=2000;
    step(10.99);
    assert.equal(a.receiver.readyAt,11);
    assert.equal(c.receiver.warning,undefined);
    a.stats.radarRange=3000;
    step(11);
    assert.equal(d.receiver.warning.until,15);
    assert.equal(e.receiver.warning,undefined);
    assert.equal(a.receiver.readyAt,21);
});

test('dark wings mirror the lead, add their own signature and give only a search area away',()=>{
    const s=flight(),p=s.save.player;
    p.transponder=true;
    const spawn=(role,x)=>s.spawnShip(role,[x,200,-30000],undefined,undefined,{tier:'novice'},{physical:true,hullId:'talon'});
    const wing=spawn('patrol',-29900);
    wing.practiceWingman=true;
    const listener=spawn('pirate',-29100);
    Object.assign(listener,{targetId:'player',hostile:true});
    s.persistSave=()=>{};
    s.ui.pushSensor=()=>{};
    s.toggleTransponder();
    assert.equal(p.transponder,false);
    assert.equal(wing.dark,true);
    updateFormationSensors(s);
    assert.equal(s.formationExposure,s.playerExposureRange()+500);
    assert.ok(listener.search);
    assert.equal(s.shipTracksPlayer(listener),false);
    wing.position[0]=-29450;
    s.save.world.time++;updateFormationSensors(s);
    assert.equal(s.wingExposure.length,1);
    wing.position[0]=-29390;
    s.save.world.time++;updateFormationSensors(s);
    assert.equal(s.wingExposure.length,0);
    s.toggleTransponder();
    assert.equal(wing.dark,false);
});

test('formation returns split into tracks, and actual cover blocks the pulse in both directions',()=>{
    const s=flight();
    const pair=[-29140,-29000].map(x=>s.spawnShip('pirate',[x,200,-30000],undefined,undefined,{tier:'novice'},{physical:true,hullId:'talon'}));
    for(const h of pair)Object.assign(h,{dark:true,driveHeat:0,playerSensorAwareness:0});
    updateFormationSensors(s);
    assert.equal(s.formationReturns.length,1);
    assert.ok(pair.every(h=>!s.canTargetShip(h)));
    s.lineBlocked=()=>true;
    s.save.world.time++;
    updateFormationSensors(s);
    assert.equal(s.formationReturns.length,0);
    assert.equal(pingRadar(s),true);
    assert.ok(pair.every(h=>!h.search));
    assert.deepEqual(s.pulseEchoes,[]);
    s.lineBlocked=()=>false;
    for(const h of pair){h.dark=false;s.updateSensorAwareness(h,1/60);}
    s.save.world.time++;
    updateFormationSensors(s);
    assert.ok(pair.every(h=>s.canTargetShip(h)));
    assert.equal(s.formationReturns.length,0);
});

test('the multiplayer HUD keeps sweep, warning and anonymous returns without exposing names',async()=>{
    const {MatchFlight}=await import('../../src/game/multiplayer/matchFlight.js');
    const f=new MatchFlight({state:{settings:{siteId:'verge-lanes'}},remainingSeconds:60,localPilot:()=>({score:0})});
    f.center=[0,0,0];
    f.signals={};
    f.session={save:{player:{position:f.center,currentTargetId:'b'}},ships:[{id:'b',identifiedByPlayer:false}]};
    const types=['echo','intercept','formation','unresolved','unknown','friendly','hostile'];
    const model={target:{kind:'ship',subtitle:'No ID'},contacts:[...types,'location'].map(type=>({type}))};
    f.decorateHud(model);
    assert.deepEqual(model.contacts.map(c=>c.type),types);
    assert.equal(model.target.subtitle,'No ID');
});
