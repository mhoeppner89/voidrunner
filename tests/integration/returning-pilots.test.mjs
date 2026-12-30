import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {career,hire,rig} from '../helpers/crew.mjs';
import {crewAction,shareAward} from '../../src/game/careerCrew.js';
import {restoreCrewStory,shiftSignal,schoolService,waitingLetter,crewLetter} from '../../src/game/crewStories.js';
import {orderCrew,listenAtCrown,updateCrew} from '../../src/game/crewFlight.js';
import {drawWingFire} from '../../src/game/wingOrders.js';
import {rememberCaptain,changeVoyage,nearbyCaptain,normalizeCaptains} from '../../src/game/captains.js';
import {checkpointCaptain,tickCaptains} from '../../src/game/captainFlight.js';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {portWire} from '../../src/game/portWire.js';
import {tickMemory} from '../../src/game/careerMemory.js';

const restore=save=>hydrateSave(JSON.parse(JSON.stringify(save)));
function flight(save) {
    const s=session();
    if(save)s.save=save;
    s.arena=undefined;
    delete s.save.player.dockedAt;
    s.save.player.hull=200;
    s.shipTracksPlayer=()=>true;
    s.persistSave=()=>{};
    s.ui.showPilotLine=s.ui.pushSensor=()=>{};
    s.wreckNodes=[];
    s.hyperdriveInterceptIds=new Set();
    s.save.world.time=Math.max(s.save.world.time,50);
    return s;
}
function hunter(s) {
    const pirate=s.spawnShip('pirate',[80,0,-410],undefined,'Smiler',{temperament:'aggressive'},{placed:true});
    pirate.targetId='player';
    return pirate;
}
const rescue={key:'mercy',name:'Leonie Marsh',role:'captain',vessel:'Bright Mercy',hullId:'torsas',voiceId:'civil-c',portraitIndex:3};
const ally=s=>s.ships.find(h=>h.returningCaptain && h.hull>0);

test('a normal trader needs a real rescue, a later outing and a visible pirate before returning',()=>{
    const s=flight(),p=s.save.player,w=s.save.world;
    const trader=s.spawnShip('trader',[10,0,-220]),raider=hunter(s);
    s.damageShip(trader,2,raider.id,trader.position);
    s.destroyShip(raider,'player');
    assert.equal(w.captains[0].name,trader.name);
    assert.equal(nearbyCaptain(s.save),undefined);
    changeVoyage(s);
    s.ships=[];
    const h=hunter(s);
    p.transponder=false;
    tickMemory(s);w.time+=10;tickMemory(s);
    assert.equal(ally(s),undefined);
    p.transponder=true;
    s.shipTracksPlayer=()=>false;
    tickMemory(s);w.time+=10;tickMemory(s);
    assert.equal(ally(s),undefined);
    s.shipTracksPlayer=()=>true;
    tickMemory(s);w.time+=5.5;tickMemory(s);
    assert.equal(ally(s),undefined);
    w.time+=.5;
    tickMemory(s);
    const escort=ally(s);
    assert.equal(escort.name,trader.name);
    assert.equal(escort.hullId,trader.hullId);
    assert.equal(escort.voiceId,trader.voiceId);
    assert.equal(escort.jumpArrivalAt,w.time);
    assert.equal(escort.hostile,false);
    assert.ok(s.resolveShipTarget(escort));
    assert.equal(escort.targetId,h.id);
    h.hull=0;
    tickMemory(s);
    let streak=0;s.renderer.spawnHyperdriveStreak=()=>streak++;
    w.time+=10;tickMemory(s);
    assert.equal(streak,1);
    assert.equal(w.captains[0].state,'returned');
    assert.equal(ally(s),undefined);
    changeVoyage(s);
    hunter(s);
    w.pulseReadyAt=w.time+10;
    tickMemory(s);
    assert.equal(ally(s),undefined);
});

test('a rescued captain answers a pulse once, keeps damage on reload and can be lost',()=>{
    const s=flight(),w=s.save.world;
    s.onDistressOutcome({rescued:[rescue,{...rescue,key:'tech',vessel:'One',role:'engineer'}]});
    s.onDistressOutcome({rescued:[rescue]});
    assert.equal(w.captains.length,1);
    changeVoyage(s);
    hunter(s);
    w.pulseReadyAt=w.time+10;
    s.liveFleet={};
    tickCaptains(s);
    assert.equal(ally(s),undefined);
    s.liveFleet=null;
    const safe=s.visibleSpawnPosition;
    s.visibleSpawnPosition=()=>undefined;
    tickCaptains(s);
    assert.equal(w.captains[0].state,'ready');
    s.visibleSpawnPosition=safe;
    tickCaptains(s);
    const saved=ally(s);
    assert.equal(saved.portraitIndex,3);
    saved.hull=28;saved.shield=4;
    const healthySpeed=saved.combatFit.stats.maxSpeed;
    Object.assign(saved,{driveSide:-1,driveWear:.2,crippled:true,radarWear:.24,gunWear:.1});
    checkpointCaptain(s);
    const resumed=flight(restore(s.save));
    hunter(resumed);
    resumed.visibleSpawnPosition=()=>assert.fail('restoring a snapshot must not re-roll an entry corridor');
    tickCaptains(resumed);tickCaptains(resumed);
    assert.equal(resumed.ships.filter(h=>h.returningCaptain).length,1);
    assert.deepEqual(ally(resumed).position,saved.position);
    assert.equal(ally(resumed).hull,28);
    assert.equal(ally(resumed).shield,4);
    assert.equal(ally(resumed).driveSide,-1);
    assert.equal(ally(resumed).combatFit.stats.maxSpeed,healthySpeed*.5);
    assert.equal(ally(resumed).radarWear,.24);
    assert.equal(ally(resumed).gunWear,.1);
    assert.deepEqual(ally(resumed).velocity,saved.velocity);
    assert.equal(ally(resumed).jumpArrivalAt,undefined);
    resumed.destroyShip(ally(resumed),'environment');
    assert.equal(restore(resumed.save).world.captains[0].state,'lost');
});

test('a captain who has been fired on does not come back as an ally',()=>{
    const s=flight(),w=s.save.world;
    rememberCaptain(s,rescue);
    changeVoyage(s);
    hunter(s);w.pulseReadyAt=w.time+10;
    tickCaptains(s);
    const ship=ally(s);
    s.damageShip(ship,Math.max(28,(ship.maxHull+ship.maxShield)*.22),'player',ship.position);
    assert.equal(w.captains[0].state,'estranged');
    assert.equal(ship.hostile,true);
    assert.equal(ship.returningCaptain,undefined);
});

test('memory is bounded and ignores old, invalid and fabricated active flights',()=>{
    const s=flight();
    for(let i=0;i<10;i++) rememberCaptain(s,{name:'Ship '+i});
    assert.equal(s.save.world.captains.length,6);
    assert.equal(s.save.world.captains[0].name,'Ship 4');
    const bad={...rescue,at:1,system:s.save.player.systemId,state:'flying',flight:{hull:NaN}};
    assert.deepEqual(normalizeCaptains(undefined,50,{}),[]);
    assert.deepEqual(normalizeCaptains([null,{},bad,{...bad,system:'__proto__'}],50,{}).map(c=>c.state),['returned']);
    const pilot={};
    restoreCrewStory(pilot,{kind:'reel',stage:'sent',choice:'bell',port:'helix'},[]);
    assert.equal(pilot.story,undefined);
});

test('two wingmates with identical voices get their own correspondence and need an actual recording',async()=>{
    const s=career(rig(createNewSave(122,{tutorial:false}),'lancer',['wayfarer','talon']));
    const a=hire(s.save,'wayfarer',0),b=hire(s.save,'talon',1);
    a.voiceId=b.voiceId='wing-a';
    await s.launch();
    s.dockAt('helix',true);
    assert.equal(waitingLetter(s.save),undefined);
    await s.launch();shareAward(s.save,100,{kind:'courier'});s.dockAt('helix',true);
    assert.deepEqual([a.story.kind,b.story.kind],['reel','knocks']);
    assert.match(crewLetter(a,false).preview,/record our next fight/);
    assert.match(crewLetter(b,true).preview,/Aufnahme von Papas letzter Schicht/);
    assert.equal(crewAction(s.save,'letter',a.id,'class'),false);
    for(const pilot of [a,b]){
        assert.ok(crewAction(s.save,'letter',pilot.id,'agree'));
        for(const de of [true,false]){
            const letter=crewLetter(pilot,de);
            assert.equal(letter.choices.length,0);
            assert.doesNotMatch(letter.body,/\?/);
        }
    }
    assert.match(crewLetter(a,true).detail,/FEUER ZIEHEN/);
    assert.match(crewLetter(b,false).detail,/radar pulse/);
    await s.launch();
    const [one,two]=[a,b].map(p=>s.ships.find(h=>h.crewPilot===p));
    listenAtCrown(s);
    assert.equal(!!b.flight.recorded,false);
    const h=s.spawnShip('pirate',one.position.map(x=>x+100),undefined,'Test pilot',undefined,{placed:true});
    h.targetId='player';
    one.wingOrder=a.order='drawfire';
    drawWingFire(s,one,h);
    h.targetId=one.id;
    updateCrew(s,one,1/60);
    assert.equal(a.flight.recorded,true);
    const prev=s.activeInstanceId;
    s.activeInstanceId='shardbelt';
    listenAtCrown(s);
    assert.equal(two.crewPilot.flight.recorded,true);
    s.activeInstanceId=prev;
    const saved=restore(s.save);
    assert.ok(saved.wing.pilots.every(p=>p.flight.recorded));
    assert.equal(crewAction(saved,'letter',a.id,'class'),false);
    s.dockAt('helix',true);
    assert.equal(a.story.stage,'answer');
    assert.equal(b.story.stage,'answer');
    for(const pilot of [a,b])for(const de of [true,false]){
        const {choices,detail}=crewLetter(pilot,de);
        assert.equal(choices.length,2);
        assert.equal(detail,undefined);
        for(const [key,label,...preview] of choices){
            assert.ok(key && label);
            assert.deepEqual(preview,[]);
            assert.doesNotMatch(label,/[%+]|training|discount|repairs|Übungsflüge|Rabatt|Reparatur/i);
        }
    }
    assert.ok(crewAction(s.save,'letter',a.id,'class'));
    assert.equal(schoolService(s.save,s.save.player.storedShips[a.ship]),true);
    assert.equal(schoolService(s.save,s.save.player.storedShips[b.ship]),false);
    assert.ok(crewAction(s.save,'letter',b.id,'bell'));
    assert.equal(shiftSignal(s.save,'helix'),true);
    assert.equal(crewLetter(a,false).detail,undefined);
    assert.equal(crewLetter(b,true).detail,undefined);
    assert.equal(shiftSignal(s.save,'rook'),false);
    assert.equal(crewAction(s.save,'letter',a.id,'private'),false);
    await s.launch();shareAward(s.save,100,{kind:'courier'});s.dockAt('helix',true);
    assert.equal(waitingLetter(s.save).story.stage,'home');
    for (const p of [a,b]) assert.ok(crewAction(s.save,'letter',p.id,'file'));
    assert.equal(waitingLetter(restore(s.save)),undefined);
});

test('a captain joins before the reserve, fights near the port and stays when the wing draws fire',async()=>{
    const s=career(createNewSave(122,{tutorial:false})), {player:p,world:w}=s.save;
    s.shipTracksPlayer=()=>true;
    await s.launch();
    rememberCaptain(s,{...rescue,hullId:'mule'});
    changeVoyage(s);
    const [x,y,z]=p.position;
    const h=s.spawnShip('pirate',[x+80,y,z-410],undefined,'Smiler',{tier:'novice',temperament:'aggressive'},{placed:true});
    h.targetId='player';
    s.stageRaid(h,[],s.careerRegionAt(p.position),h.aiRng,false,1);
    assert.ok(s.raidReserve);
    w.pulseReadyAt=w.time+10;
    tickMemory(s);
    const captain=ally(s);
    assert.ok(captain);
    assert.equal(captain.identifiedByPlayer,true);
    assert.equal(captain.playerSensorAwareness,1);
    p.reputation.independents=-40;
    assert.equal(s.shipRelation(captain),'ally');
    assert.ok(Math.hypot(...captain.position.map((n,i)=>n-p.position[i]))<300);
    h.targetId='hire-pilot-1';
    tickCaptains(s);
    w.time+=10;tickCaptains(s);
    assert.equal(captain.backupTarget,h);
    assert.equal(w.captains[0].state,'flying');
    s.dockAt('helix',true);
    assert.equal(ally(s),undefined);
    assert.equal(w.captains[0].state,'returned');
    assert.equal(portWire(restore(s.save),'helix').notes[0].from,'Bright Mercy');
    await s.launch();
    assert.equal(ally(s),undefined);
});

test('tow ends a live call and a coasting physical gate cannot restore a previous system’s escort',async()=>{
    const s=career(createNewSave(122,{tutorial:false})), {player:p,world:w}=s.save;
    await s.launch();
    p.position=[0,0,0];
    s.shipTracksPlayer=()=>true;
    rememberCaptain(s,rescue);
    changeVoyage(s);
    hunter(s);
    w.pulseReadyAt=w.time+10;
    tickCaptains(s);
    assert.ok(ally(s));
    rememberCaptain(s,{name:'Lina Beck'});
    const resumed=flight(restore(s.save));
    resumed.save.player.systemId='acheron';
    resumed.galaxyJump={emerging:true};
    tickCaptains(resumed);
    assert.equal(ally(resumed),undefined);
    resumed.galaxyJump=undefined;
    tickCaptains(resumed);
    assert.equal(ally(resumed),undefined);
    s.recoverPlayer();
    assert.equal(ally(s),undefined);
    assert.equal(w.captainAnswered,false);
    assert.deepEqual(w.captains.map(c=>c.state),['returned','ready']);
});

for(const hull of ['wayfarer','talon']) test('Draw Fire records the real diversion with a '+hull+' even if the pirate turns first',async()=>{
    const s=career(rig(createNewSave(122,{tutorial:false}),'lancer',[hull]));
    const pilot=hire(s.save,hull,0);
    pilot.voiceId='wing-a';
    await s.launch();
    shareAward(s.save,100,{kind:'courier'});
    s.dockAt('helix',true);
    assert.ok(crewAction(s.save,'letter',pilot.id,'agree'));
    await s.launch();
    const p=s.save.player,wing=s.ships.find(h=>h.crewPilot===pilot);
    Object.assign(p,{position:[10000,0,10000],velocity:[0,0,0],hull:5000,shield:5000});
    Object.assign(wing,{position:[10040,0,10000],velocity:[0,0,0],hull:5000,maxHull:5000});
    s.shipTracksPlayer=()=>true;
    const pirate=s.spawnShip('pirate',[10000,0,hull==='talon'?9700:9780],undefined,'Pursuer',
        {tier:'novice',temperament:'aggressive'},{placed:true});
    Object.assign(pirate,{targetId:'player',hostile:true,hull:5000,maxHull:5000,playerAwareness:1});
    let saves=0;
    s.persistSave=()=>{if(pilot.flight?.recorded)saves++;};
    orderCrew(s,'drawfire');
    assert.ok(!pilot.flight.recorded);
    for(let i=0;i<900 && !pilot.flight.recorded;i++) s.updateSimulation(1/60,{throttleSet:0});
    assert.equal(pirate.targetId,wing.id);
    assert.ok(pirate.lastCombatShotAt!=null || wing.lastCombatShotAt!=null);
    assert.equal(pilot.flight.recorded,true);
    assert.deepEqual(pilot.flight.drawn,[pirate.id]);
    assert.ok(saves>0);
    assert.ok(restore(s.save).wing.pilots[0].flight.recorded);
    s.sayPilotLine=()=>false;
    for(let i=0;i<35;i++) {
        s.save.world.time+=.5;
        updateCrew(s,wing,1/60);
    }
    assert.equal(wing.takeRadioAt,undefined);
    if(hull==='wayfarer') {
        s.recoverPlayer();
        assert.equal(pilot.story.stage,'flying','towing does not count as getting everyone home');
    } else {
        s.dockAt('helix',true);
        assert.equal(pilot.story.stage,'answer');
    }
});
