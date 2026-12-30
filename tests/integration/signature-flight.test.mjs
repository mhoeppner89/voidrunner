import {LOCATIONS} from '../../src/game/data.js';
import {SURVEY_LOOKOUT,PAUL_BERTH} from '../../src/game/flagshipFleet.js';
import {GRAVEYARD_MODEL_WRECKS} from '../../src/game/graveyardLayout.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceScope, radarWarpFraction} from '../../src/game/radarScope.js';
import {career} from '../helpers/crew.mjs';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {physicalSignatureRangeValues,stepDriveHeat,baseSignatureForVariant,formationReturns,interceptReach,pulseReach} from '../../src/game/sensors.js';
import {pingRadar,updateFormationSensors} from '../../src/game/sensorFlight.js';
import {center as veilCenter, radarLimit} from '../../src/game/locations/veil.js';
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
    assert.deepEqual([pulseReach(500),pulseReach(4000),pulseReach(4000,1.5),interceptReach(),interceptReach(1.5)],[2000,4000,6000,8000,12000]);
});

test('formation returns have hysteresis and no identities or targeting data',()=>{
    const groups=new Map();
    const returns=gap=>formationReturns([{id:'a',signature:500,position:[0,0,0]},{id:'b',signature:500,position:[gap,0,0]}],groups);
    assert.deepEqual(returns(401),[]);
    assert.deepEqual(returns(400),[{position:[200,0,0],range:1000,strength:1}]);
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
    assert.equal(s.save.world.pulseExposure,8000);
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
    assert.equal(s.save.world.pulseExposure,8000);
});

test('pulse exposure uses the transmitter at emission, even with no listeners',()=>{
    const s=flight(), {player,world}=s.save;
    s.playerStats=()=>({radarRange:3000});
    assert.equal(pingRadar(s),true);
    assert.equal(world.pulseExposure,12000);
    player.systemId='sidereal';
    player.position=[...veilCenter];
    player.position[0]+=500;
    assert.equal(pingRadar(s),false);
    assert.equal(world.pulseExposure,12000);
    world.time+=10;
    assert.equal(pingRadar(s),true);
    assert.equal(world.pulseExposure,radarLimit);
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
    assert.equal(view.sensor.pulseExposure,8000);
    assert.equal(c.receiver.pulseExposure,undefined);
    assert.deepEqual(view.sensor.echoes,[{position:[900,0,0],size:1,until:5}]);
    assert.deepEqual(c.receiver.warning,{direction:[-1,0,0],until:5});
    assert.equal(d.receiver.warning,undefined);
    b.position[0]=2000;
    step(10.99);
    assert.equal(a.receiver.readyAt,11);
    assert.equal(a.receiver.pulseExposure,undefined);
    assert.equal(c.receiver.warning,undefined);
    a.stats.radarRange=3000;
    step(11);
    assert.equal(d.receiver.warning.until,15);
    assert.equal(e.receiver.warning,undefined);
    assert.equal(a.receiver.readyAt,21);
    assert.equal(a.receiver.pulseExposure,12000);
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

test('the scope holds a close fight, sweeps for the echo lifetime and resets on a new flight clock',()=>{
    const s={};
    assert.equal(advanceScope(s,0,0),5000);
    s.nearest=950;
    assert.equal(advanceScope(s,.1,0),5000);
    const mid=advanceScope(s,.5,0);
    assert.ok(mid>2000 && mid<5000);
    assert.equal(advanceScope(s,1,0),2000);
    s.nearest=1350;
    assert.equal(advanceScope(s,2.5,0),2000);
    assert.equal(advanceScope(s,4,0),2000);
    assert.equal(advanceScope(s,4,10),2000);
    assert.equal(advanceScope(s,4.6,9.4),10000);
    s.nearest=400;
    assert.equal(advanceScope(s,7.99,6.01),10000);
    assert.equal(advanceScope(s,8,6),10000);
    assert.equal(advanceScope(s,9,5),2000);
    advanceScope(s,11.1,2.9);
    assert.equal(advanceScope(s,12,2),5000);
    assert.equal(advanceScope(s,0,0),5000);
    for(const range of [2000,3000,5000,7100,10000]){
        for(const scan of [500,750]){
            const project=km=>radarWarpFraction(km/range,200/range,scan/range);
            assert.ok(Math.abs(project(150)-.3375)<1e-8);
            assert.equal(project(range),1);
            for(let d=0;d<range;d+=50)assert.ok(project(d+50)>project(d));
        }
    }
});

test('scaling the scope reveals no hidden actors and cannot lose a long echo',()=>{
    const s=flight(),scope={range:10000,nearest:Infinity};
    const h=s.spawnShip('pirate',[-25100,200,-30000],undefined,undefined,{tier:'novice'},{physical:true,hullId:'talon'});
    Object.assign(h,{dark:true,hostile:true,playerSensorAwareness:0,identifiedByPlayer:true});
    s.pulseEchoes=[{position:[...h.position],size:1,until:64}];
    s.formationReturns=[{position:[-22000,200,-30000],strength:3}];
    const contacts=s.radarContacts([],scope);
    assert.equal(contacts.find(c=>c.type==='echo').x,.49);
    assert.equal(contacts.find(c=>c.type==='formation').x,.8);
    assert.equal(contacts.find(c=>c.type==='formation').strength,3);
    assert.ok(!contacts.some(c=>c.type==='hostile'));
    scope.range=2000;
    assert.ok(s.radarContacts([],scope).find(c=>c.type==='echo').beyond);
    h.position[0]=-29800;
    s.radarContacts([],scope);
    assert.equal(scope.nearest,Infinity);
    h.playerSensorAwareness=1;
    s.radarContacts([],scope);
    assert.equal(scope.nearest,200);
    s.save.world.time=64;
    assert.ok(!s.radarContacts([],scope).some(c=>c.type==='echo'));
});

test('Silent Sweep and a pulse reach a dark fighter at 3200 km without a lock, through clear space only',()=>{
    const actors=['pilot','edge','far','covered'].map((id,i)=>{
        const a={id,life:1,variant:'talon',position:[[0,3200,3201,-3100][i],0,0],velocity:[0,0,0],
            speed:50,hull:100,maxHull:100,stats:{radarRange:2000}};
        resetReceiver(a,true);return a;
    });
    const world={tick:60,bots:new Map(),session:{save:{world:{time:1}},lineBlocked:(a,b)=>a.x<0||b.x<0},
        drift:{traffic:new Map(),radarFactor:a=>a.id==='pilot'?1.6:1,returns(){},pulse(){}},
        match:{players:new Map(actors.map(a=>[a.id,{alive:true,actor:a}]))}};
    stepReceivers(world,actors,new Map([['pilot',{radarPulse:true}]]),1,1/60);
    const view=receiverView(world,{actors:actors.map(({id})=>({id})),projectiles:[]},'pilot');
    assert.deepEqual(view.actors,[{id:'pilot'}]);
    assert.deepEqual(view.sensor.echoes,[{position:[3200,0,0],size:1,until:5}]);
    assert.equal(view.sensor.readyAt,11);
    assert.equal(view.sensor.pulseExposure,12800);
    const s=flight();
    s.save.player.position.fill(0);s.save.world.time=1;
    s.pulseEchoes=view.sensor.echoes;
    assert.equal(s.radarContacts([],{range:10000}).find(c=>c.type==='echo').x,.32);
});

test('a dark listener can investigate without disclosing its bearing on the scope or chart',()=>{
    const s=flight();
    const h=s.spawnShip('pirate',[-24000,200,-30000],undefined,undefined,{tier:'novice'},{physical:true,hullId:'talon'});
    Object.assign(h,{dark:true,hostile:true,targetId:'player',driveHeat:0,playerSensorAwareness:0,playerAwareness:0});
    assert.ok(pingRadar(s));
    assert.ok(h.search);
    assert.deepEqual(s.pulseEchoes,[]);
    const check=count=>{
        assert.equal(s.searchRings(10000).length,count);
        assert.equal(s.buildNavigationMapModel().searchRings.length,count);
    };
    check(0);
    h.position[0]=-29700;
    Object.assign(h,{playerSensorAwareness:.6,identifiedByPlayer:false,scanned:false});
    check(0);
    assert.ok(s.radarContacts([]).some(c=>c.type==='unknown'));
    h.identifiedByPlayer=true;
    check(1);
    s.lineBlocked=()=>true;
    check(0);
});

test('crew and multiplayer teammates are wing contacts, patrols and traders stay separate',()=>{
    const s=flight();
    const ship={id:'pilot',position:[-29800,200,-30000],hull:50,role:'escort',identifiedByPlayer:true,playerSensorAwareness:1};
    s.ships=[ship];
    const contact=()=>s.radarContacts([])[0];
    assert.equal(contact().type,'neutral');
    ship.crewPilot={};
    assert.equal(contact().type,'friendly');
    assert.equal(contact().wing,true);
    delete ship.crewPilot;
    ship.role='patrol';
    assert.equal(contact().type,'friendly');
    assert.equal(contact().wing,false);
    Object.assign(ship,{team:'red',matchPilot:true});
    assert.equal(contact().wing,true);
    ship.hostile=true;
    assert.equal(contact().type,'hostile');
    assert.equal(contact().wing,false);
});

test('a live track does not mask a second anonymous pulse echo at almost the same position',()=>{
    const s=flight();
    const a={id:'a',position:[-29200,200,-30000],hull:50,variant:'talon',dark:true,playerSensorAwareness:1};
    const b={...a,id:'b',position:[-29199,200,-30000],playerSensorAwareness:0};
    s.ships=[a,b];
    s.save.player.currentTargetId=b.id;
    b.playerLockOccludedUntil=s.save.world.time-1;
    assert.ok(pingRadar(s));
    assert.deepEqual(s.pulseEchoes,[{position:b.position,size:1,until:64}]);
    b.position[0]+=200;
    assert.equal(s.pulseEchoes[0].position[0],-29199);
});

test('both multiplayer HUD filters retain live incoming missiles and torpedoes',async()=>{
    const {MatchFlight}=await import('../../src/game/multiplayer/matchFlight.js');
    const {SquadFlight}=await import('../../src/game/multiplayer/squadFlight.js');
    const s=flight();
    for(const kind of ['missile','torpedo']){
        const slot=s.projStore.alloc();
        s.projStore.setPos(slot,-29970,200,-30100);
        s.projectiles.push({slot,kind,life:2,targetId:'player'});
    }
    const ctx={session:s,signals:{},wave:{},center:s.save.player.position,
        controller:{state:{settings:{}},remainingSeconds:60,localPilot:()=>({})}};
    for(const mode of [MatchFlight,SquadFlight]){
        const model={contacts:s.radarContacts([])};
        mode.prototype.decorateHud.call(ctx,model);
        assert.deepEqual(model.contacts.map(c=>c.type),['missile','missile']);
    }
    s.projectiles[0].lostTrack=true;
    s.projectiles[1].life=0;
    assert.equal(s.radarContacts([]).filter(c=>c.type==='missile').length,0);
});

test('quiet pilots, NPCs and moved Drift wrecks share the same local cover',()=>{
    const s=flight(),p=s.save.player;
    p.transponder=false;
    s.playerDriveHeat=s.playerEmissionHeat=0;
    assert.equal(s.playerPhysicalSignatureRange(),500);
    s.activeInstanceId='mourning-line';
    p.position=[...SURVEY_LOOKOUT];
    assert.equal(s.playerPhysicalSignatureRange(),200);
    const h={variant:'talon',dark:true,position:[...PAUL_BERTH],hull:100,maxHull:100};
    assert.equal(s.shipSignature(h),200);
    const carrier=GRAVEYARD_MODEL_WRECKS.find(w=>w.id==='concord-carrier-wreck');
    s.driftField={wrecks:[{...carrier,local:carrier.local.map((v,i)=>i===0?v+800:v)}]};
    h.position[0]+=800;
    assert.equal(s.shipSignature(h),200);
    s.activeInstanceId='shardbelt';
    p.position=[...LOCATIONS.shardbelt.position];
    const [x,y,z]=p.position;
    const cover=[];
    s.forEachObstacleInBox=(...args)=>cover.some(args.at(-1));
    assert.equal(s.playerPhysicalSignatureRange(),420);
    for(const dx of [-100,50,100])cover.push({x:x+dx,y,z,radius:20,shape:'asteroid'});
    s.save.world.time+=.25;
    assert.ok(Math.abs(s.playerPhysicalSignatureRange()-325)<1e-6);
    p.transponder=true;
    assert.equal(s.playerPhysicalSignatureRange(),1680);
});

test('host keeps a frozen return for three seconds without streaming a hidden opponent',()=>{
    const actors=['a','b'].map((id,i)=>{
        const a={id,life:1,variant:'talon',position:[50*i,0,0],velocity:[0,0,0],speed:50,hull:100,maxHull:100};
        resetReceiver(a,true);return a;
    });
    const [a,b]=actors,session=flight();
    const world={tick:6,bots:new Map(),session,match:{players:new Map(actors.map(a=>[a.id,{alive:true,actor:a}]))}};
    const step=now=>stepReceivers(world,actors,new Map(),now,1/60);
    step(1);
    assert.ok(a.receiver.tracks.has('b'));
    session.lineBlocked=()=>true;
    b.position[0]=200;
    step(3.99);
    assert.equal(a.receiver.tracks.has('b'),false);
    const view=receiverView(world,{actors:actors.map(({id})=>({id}))},'a');
    assert.deepEqual(view.actors,[{id:'a'}]);
    assert.deepEqual(view.sensor.returns,[{position:[50,0,0],ghost:true}]);
    step(4);
    assert.deepEqual(a.receiver.returns,[]);
});
