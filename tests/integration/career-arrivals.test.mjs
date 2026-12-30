import {SURVEY_FIXES} from '../../src/game/mourningCorridors.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler, Vector3, Group, PerspectiveCamera} from 'three';
import {SpaceRenderer} from '../../src/game/render.js';
import {ambush} from '../../src/game/storyCampaign.js';
import {career} from '../helpers/crew.mjs';
import {createNewSave} from '../../src/game/save.js';
import {LOCATIONS} from '../../src/game/data.js';
import {getRoute} from '../../src/game/galaxy.js';
import {veilTraffic} from '../../src/game/locations/veil.js';
import {deckAmbush} from '../../src/game/locations/thunderheadWeather.js';
import {mineWarrantPosition} from '../../src/game/locations/crucibleFlight.js';
import {seededRandom} from '../../src/game/random.js';
import {rememberPilot, spawnPatrol, spawnRival} from '../../src/game/careerMemory.js';
import {formation, startBattle, tickBattle, tickRaidReserve} from '../../src/game/careerWaves.js';
import {warrantPlan} from '../../src/game/warrantPlan.js';
import {takeShipJumpArrival} from '../../src/game/jumpArrival.js';
import {driveRecoveryRemaining,updateLocalPursuit} from '../../src/game/combatTravel.js';
import {pingRadar} from '../../src/game/sensorFlight.js';
import {advanceSurveyFleet,SURVEY_LOOKOUT} from '../../src/game/flagshipFleet.js';
import {getTutorialQuest} from '../../src/game/tutorialCampaign.js';

function flight(tutorial = false) {
    const s = career(createNewSave(4242,{tutorial}));
    Object.assign(s.save.player,{dockedAt:undefined,position:[-30000,200,-30000]});
    s.save.world.time = 60;
    return s;
}
function check(s,label,ships = s.ships.filter(h => h.hostile)) {
    assert.ok(ships.length,label);
    for (const h of ships) {
        const d = new Vector3(...h.position).distanceTo(new Vector3(...s.save.player.position));
        if(label==='rescue-paul'){
            assert.ok(d>=2000 && d<2100);
            assert.ok(!takeShipJumpArrival(h,s.save.world.time));
        }else{
            assert.ok(d >= 1500 && d <= 2000, label+' at '+d);
            assert.ok(takeShipJumpArrival(h,s.save.world.time),label+' jump');
        }
        if (h.capitalClass) continue;
        assert.equal(h.maxShield,h.combatFit.stats.shield*(h.role === 'miner' ? 1 : 1.5),label);
        assert.equal(h.maxHull,h.combatFit.stats.hull,label);
    }
}
const pilot = {tier:'veteran',temperament:'steady'};
const mark = {id:'test',kind:'bounty',targetName:'Red',targetZone:'rook',pilot,hullId:'scrapper',escortCount:1,postedDanger:.2};

test('fresh hostile contacts enter in radar with a drive cue and stronger fitted shields', () => {
    const paths = {
        salvage(s) {
            for (let i=0;i<100 && !s.ships.length;i++)
                s.triggerSalvageAmbush({id:'wreck-'+i,salvage:'ore',remaining:1000,ambushEligibleAt:0});
        },
        claim(s) {
            s.activeMiningClaim=()=>({mined:20});
            for(let i=0;i<200 && !s.ships.length;i++) s.triggerClaimDispute('seam-'+i);
        },
        jumpPoint(s) {
            s.save.player.systemId='redwake';
            s.holdWorth=()=>10000;
            s.openMug=()=>{};
            for(let i=0;i<100 && !s.ships.length;i++) s.spawnJumpPointPirates(getRoute('pale-redwake'));
        },
        veil(s) {
            s.save.player.systemId='sidereal';
            s.save.player.position=[...LOCATIONS['sidereal:the-veil'].position];
            veilTraffic(s,()=>.1);
        },
        corvette(s) {
            s.spawnCorvette('ironjaw',s.save.player.position.map(v=>v+200),true);
        },
        wardline(s) {
            s.activeInstanceId='wardline-minefield';
            s.save.player.position=[...LOCATIONS[s.activeInstanceId].position];
            const rng=seededRandom('wardline');
            s.spawnCareerRaider('pirate',s.encounterPosition(rng,800),s.careerRegionAt(),rng,true);
        },
        thunderhead(s) {
            s.save.player.position=[...LOCATIONS['thunderhead-deck'].position];
            const rng=seededRandom('deck');
            s.spawnCareerRaider('pirate',deckAmbush(rng,0),s.careerRegionAt(),rng,true);
        },
        crucible(s) {
            const origin=s.save.player.position;
            s.crucible={origin};
            const at=mineWarrantPosition(s,new Vector3(...origin),new Vector3());
            s.spawnWarrantTarget(mark,at);
        },
        hunters(s) { spawnPatrol(s,false,null,seededRandom('hunters'),'concord'); },
        rival(s) {
            const h = s.spawnShip('pirate',[0,0,0],undefined,undefined,pilot);
            assert.ok(rememberPilot(s,h,'player-ran'));
            s.ships.length=0;
            spawnRival(s,s.encounterPosition(seededRandom('rival'),1200),mark);
        },
        sighting(s) {
            s.debugStartDistress('sighting',1,{seed:42,phase:'discovered'});
            assert.ok(s.chooseDistress('chase').ok);
        },
        intercept(s) { s.openMug=()=>{}; s.spawnHyperdriveIntercept(); },
        distress(s) {
            s.spawnDistressActors({id:'test',variant:'convoy',seed:42,actors:[],position:[...s.save.player.position],progress:{},setup:0},60);
        },
        warrant(s) { s.spawnWarrantTarget(mark,new Vector3(...s.save.player.position).addScalar(450)); },
        ambient(s) { s.spawnCareerRaider('pirate',s.encounterPosition(seededRandom('raid'),780),s.careerRegionAt(),seededRandom('group'),true); },
        pursuit(s) {
            const h=s.spawnShip('pirate',[0,0,0]);
            h.jumpArrivalAt=undefined;
            h.jumpPursuit={arrivalAt:60,target:[...s.save.player.position],position:s.save.player.position.map(v=>v+300)};
            updateLocalPursuit(s);
        },
    };
    for (const [label,spawn] of Object.entries(paths)) {
        const s=flight();
        spawn(s);
        check(s,label);
        if(['salvage','claim','jumpPoint','veil','hunters','rival','sighting','intercept'].includes(label))
            assert.equal(driveRecoveryRemaining(s),30,label);
    }
    for (const kind of ['bounty','raid','nest']) {
        const s=flight(), job={...mark,kind,factionPatrol:kind==='raid',escortCount:kind==='nest'?4:1};
        job.plan=warrantPlan(job,4242,1);
        assert.ok(startBattle(s,job));
        check(s,kind);
        assert.equal(driveRecoveryRemaining(s),kind==='rescue-paul'?0:30,kind);
    }
    for (const step of ['defeat-raider','rescue-paul','black-box-fight']) {
        const s=flight(true);
        s.activeInstanceId='mourning-line';
        getTutorialQuest(s.save).stepId=step;
        if(step==='rescue-paul')s.save.player.position=[...SURVEY_FIXES[1]];
        s.ensureTutorialEnemy();
        check(s,step);
    }
});

test('a fresh hyperdrive interception can be cycled and locked at the edge of radar',()=>{
    const s=flight(),p=s.save.player;
    s.openMug=()=>{};
    s.cycleTarget();
    const previous=p.currentTargetId;
    s.spawnHyperdriveIntercept();
    assert.equal(p.currentTargetId,previous,'a fresh threat leaves the pilot’s choice alone');
    const [lead,wing]=s.raidReserve.group;
    assert.ok(lead.dark && wing.dark);
    check(s,'interception');
    // Keep the seeded encounter and put its outer slot exactly on the boundary.
    wing.position=[p.position[0],p.position[1],p.position[2]-2000];
    for(const ship of [lead,wing]){
        s.cycleTarget();
        assert.equal(p.currentTargetId,ship.id);
        s.maintainTargetLock();
        assert.equal(p.currentTargetId,ship.id);
    }
    s.clearTarget();
    s.targetNearestHostile();
    assert.equal(p.currentTargetId,lead.id);
    s.selectTarget('ship',wing.id,'visual');
    assert.equal(p.currentTargetId,wing.id);
    s.save.world.time+=13;
    s.updateSensorAwareness(wing,1/60);
    s.updateSensorAwareness(wing,1/60);
    s.maintainTargetLock();
    assert.equal(p.currentTargetId,wing.id,'the approach outlasts the initial jump signature');
    wing.position[2]--;
    s.maintainTargetLock();
    assert.equal(p.currentTargetId,undefined);
    s.lineBlocked=()=>true;
    assert.ok(!s.canTargetShip(lead),'the jump signature cannot see through cover');
    s.lineBlocked=()=>false;
    lead.targetId=undefined;
    assert.ok(!s.canTargetShip(lead),'a dark fighter out of combat keeps its ordinary visual range');
});

test('Thunderhead jumps stay outside Bellows even though it has no landing port',()=>{
    const s=flight(),p=s.save.player,deck=LOCATIONS['thunderhead-deck'],planet=LOCATIONS['torchline:bellows'];
    p.systemId=deck.systemId;
    p.position=[...deck.position];
    const below=new Vector3(...p.position);
    below.y-=1580;
    // The first bearing points into Bellows. Allow the time-sliced search
    // to continue through all eight bearings on slower machines.
    let entry=formation(s,3,below);
    for(let i=1;i<8 && !entry;i++){
        s.save.world.time=s.waveRetry;
        entry=formation(s,3,below);
    }
    assert.ok(entry);
    const solo=s.spawnShip('pirate',below.toArray());
    for(const point of [...entry.points,solo.position]){
        const v=new Vector3(...point);
        assert.ok(v.distanceTo(new Vector3(...planet.position))>planet.radius+20);
        const range=v.distanceTo(new Vector3(...p.position));
        assert.ok(range>=1500&&range<=2000);
    }
});

test('raid and warrant warnings keep their five seconds and recheck range after the pilot moves', () => {
    for (const raid of [false,true]) {
        const s=flight(), {player,world}=s.save;
        const job={...mark,template:'screen'};
        job.plan=warrantPlan(job,4242,1);
        if (raid) {
            s.openMug=()=>{};
            s.spawnHyperdriveIntercept();
        } else {
            s.save.activeMissions.push(job);
            assert.ok(startBattle(s,job));
        }
        const update=raid?tickRaidReserve:tickBattle;
        for (const ship of s.ships) ship.hull=0;
        update(s);
        const warning=(raid?s.raidReserve:job.battle).warning;
        assert.equal(warning.at,world.time+5);
        player.position=player.position.map((v,i)=>v+.4*(warning.point[i]-v));
        world.time+=4;
        update(s);
        assert.ok(!s.ships.some(h=>h.hull>0));
        world.time++;
        update(s);
        assert.equal(driveRecoveryRemaining(s),25,'reserves leave the original deadline alone');
        check(s,raid?'raid reserve':'warrant reserve',s.ships.filter(h=>h.hull>0));
    }
});

test('a drive shakedown holds its reserves through the demand and cancels them on payment', () => {
    const s = flight();
    s.openMug = () => {};
    s.sayPilotLine = () => {};
    s.spawnHyperdriveIntercept();
    const [lead, ...escorts] = s.raidReserve.group;
    assert.equal(escorts.length, 1);
    s.beginMug(lead, escorts, {kind:'credits',amount:100}, {seconds:60});
    s.save.world.time += 31;
    tickRaidReserve(s);
    assert.ok(!s.raidReserve.warning);
    s.standDownMug(lead);
    tickRaidReserve(s);
    assert.ok(!s.raidReserve);
    assert.equal(s.hyperdriveInterceptIds.size, 0);
    assert.ok(s.ships.every(ship=>ship.standingDown && !ship.hostile));
});

test('civilian, friendly and Arena fits retain their shields and position', () => {
    const s=flight(), point=s.save.player.position.map(v=>v+100);
    for (const role of ['trader','miner','patrol','pirate']) {
        if(role==='pirate')s.arena={};
        const h=s.spawnShip(role,[...point]);
        assert.equal(h.maxShield,h.combatFit.stats.shield);
        assert.deepEqual(h.position,point);
    }
});

test('incoming hunters track a moving pilot beyond sensor range until local contact, then lose contact behind cover', () => {
    for (const kind of ['bounty','rescue-paul','black-box-fight','story','ambient']) {
        const tutorial = kind === 'rescue-paul' || kind === 'black-box-fight';
        const s=flight(tutorial);
        // A lit starter now reaches the whole jump band. Run dark so this
        // still tests the handoff from pursuit intel to a local sighting.
        s.save.player.transponder=false;
        if (tutorial) {
            s.activeInstanceId='mourning-line';
            const quest=getTutorialQuest(s.save);
            quest.stepId=kind;
            quest.flags.paulInvited=true;
            s.ensureTutorialEnemy();
        } else if (kind === 'ambient') {
            const h=s.spawnShip('pirate',s.save.player.position.map(x=>x+1000));
            h.search={kind:'hostile'};
            s.stageHunterGroup(h);
        } else {
            const job=kind==='story' ? ambush(4242) : {...mark,plan:warrantPlan(mark,4242,1)};
            assert.ok(startBattle(s,job));
            if(kind==='story')s.refuseCopy();
        }
        const attackers=s.ships.filter(h=>h.hostile);
        assert.ok(attackers.length,kind);
        assert.equal(driveRecoveryRemaining(s),kind==='rescue-paul'?0:30,kind);
        s.lineBlocked=()=>true;
        for(const h of attackers){
            assert.equal(h.targetId,'player',kind);
            assert.deepEqual(h.lastResolvedPlayer,s.save.player.position);
            assert.notEqual(h.lastResolvedPlayer,s.save.player.position);
            let attacked=false;
            s.updateAttackAI=()=>{attacked=true;};
            s.updateTravelAI=()=>{};
            s.updateShip(h,1/60,new Vector3(...s.save.player.position));
            assert.ok(attacked,kind);
            assert.equal(h.search,undefined);
            const pilot=s.save.player.position;
            s.lineBlocked=()=>false;
            pilot[0]+=10;
            s.updateSensorAwareness(h,4);
            assert.ok(h.playerAwareness<.52,kind);
            assert.equal(s.updateSearchAI(h,1/60),false,kind);
            assert.deepEqual(h.lastResolvedPlayer,pilot);
            assert.ok(s.shipTracksPlayer(h),kind);
            h.position=[pilot[0],pilot[1],pilot[2]+100];
            s.updateSensorAwareness(h,1/60);
            assert.ok(s.shipTracksPlayer(h));
            s.lineBlocked=()=>true;
            pilot[0]+=10;
            s.updateSensorAwareness(h,1/60);
            assert.equal(s.shipTracksPlayer(h),false);
            assert.notDeepEqual(h.lastResolvedPlayer,pilot);
            pilot[0]-=20;
        }
    }
});

test('a jump fix expires after eighteen flight seconds without a sighting',()=>{
    const s=flight(),{player,world}=s.save;
    const h=s.spawnShip('pirate',player.position.map(v=>v+1000));
    s.stageHunterGroup(h);
    s.lineBlocked=()=>true;
    s.updateSensorAwareness(h,1/60);
    world.time+=17.99;
    s.updateSensorAwareness(h,17.99);
    assert.ok(s.shipTracksPlayer(h));
    const last=[...player.position];
    player.position[0]+=25;
    world.time+=.01;
    s.updateSensorAwareness(h,.01);
    assert.ok(!s.shipTracksPlayer(h));
    assert.deepEqual(h.lastResolvedPlayer,last);
});

test('the survey frigate detects a broadcasting pilot as soon as the carrier stops masking the signal',()=>{
    const s=flight(true),{player,world}=s.save,q=getTutorialQuest(s.save);
    s.activeInstanceId='mourning-line';
    q.stepId='hide-patrol';
    player.position=[...SURVEY_LOOKOUT];player.transponder=true;
    s.ensureTutorialEnemy();
    s.lineBlocked=()=>true;
    advanceSurveyFleet(s);assert.equal(s.tutorialFleet.guards.length,0);
    const calls=[];
    s.ui.showPilotLine=(name,line)=>calls.push([name,line]);
    const frigate=s.tutorialFleet.ships[3];
    s.lineBlocked=from=>from.distanceToSquared({x:frigate.position[0],y:frigate.position[1],z:frigate.position[2]})>1;
    world.time++;advanceSurveyFleet(s);
    assert.equal(s.tutorialFleet.guards.length,6);
    world.time++;advanceSurveyFleet(s);
    assert.deepEqual(calls.map(c=>c[0]),['Paul'],'warn the player once when the fleet turns');
    const [guard]=s.tutorialFleet.guards;
    assert.ok(!takeShipJumpArrival(guard,world.time),'the escort is already in flight');
    assert.equal(guard.targetId,'player');
    player.transponder=false;
    s.updateTutorialCampaignRuntime();
    assert.equal(q.flags.hiddenSince,undefined,'flipping the switch back cannot erase a sighting');
    world.time+=10;
    s.updateTutorialCampaignRuntime();
    assert.equal(guard.targetId,'player');assert.equal(guard.holdFire,false);
    assert.equal(q.flags.hiddenSince,undefined);
    assert.equal(s.tutorialFlightGuidance().key,'hide-patrol:escape');
});

test('a tow after detection resets the survey and clears the pursuing fleet',()=>{
    const s=flight(true),{player,world}=s.save,q=getTutorialQuest(s.save);
    s.activeInstanceId='mourning-line';
    q.stepId='hide-patrol';
    Object.assign(q.flags,{surveyIndex:5,'briefingRead-paul-hide':true,'defeated-rescue-0':true});
    Object.assign(player,{position:[...SURVEY_LOOKOUT],transponder:true,throttle:0});
    player.velocity.fill(0);
    s.ensureTutorialEnemy();
    s.lineBlocked=()=>false;
    advanceSurveyFleet(s);
    assert.equal(s.tutorialFleet.guards.length,6);
    q.flags['defeated-screen-0']=true;
    s.recoverPlayer();
    assert.ok(player.dockedAt);
    assert.equal(q.stepId,'survey-graveyard');
    assert.equal(q.flags.surveyIndex,0);
    assert.equal(q.flags['defeated-rescue-0'],undefined);
    for(const key of ['fleetAlertAt','fleetPassAt','fleetArrivedAt','briefingRead-paul-hide','defeated-screen-0'])
        assert.equal(q.flags[key],undefined,key);
    assert.equal(s.tutorialFleet,undefined);
    assert.equal(world.surveyScreen,undefined);
    assert.equal(s.tutorialFieldTarget().id,'tutorial-survey-0');
});

test('the pass is visible on passive radar and a clear view of a flash gives the lookout away',()=>{
    for(const action of ['boost','pulse','transponder','throttle','quiet','blocked']){
        const s=flight(true),{player,world}=s.save,q=getTutorialQuest(s.save);
        s.activeInstanceId='mourning-line';
        q.stepId='hide-patrol';
        Object.assign(player,{position:[...SURVEY_LOOKOUT],transponder:false,throttle:0});
        player.velocity.fill(0);
        s.ensureTutorialEnemy();
        s.updateTutorialCampaignRuntime();
        assert.equal(q.flags.hiddenSince,world.time);
        s.lineBlocked=()=>true;
        world.time+=120.99;
        advanceSurveyFleet(s);
        const marks=()=>s.radarContacts([]).filter(c=>c.surveyFlyby);
        const before=marks();
        assert.equal(before.length,8);
        assert.equal(before.filter(m=>m.capitalClass).length,3);
        assert.ok(before.every(m=>m.type==='hostile'&&!m.selected));
        s.lineBlocked=()=>action==='blocked';
        if(action==='boost'||action==='blocked')s.afterburning=true;
        if(action==='pulse')assert.equal(pingRadar(s),true);
        if(action==='transponder')player.transponder=true;
        if(action==='throttle')player.throttle=.2;
        if(action==='quiet'){
            world.pulseReadyAt=world.time+1;
            assert.equal(pingRadar(s),false,'a blocked command emits nothing');
            player.rotation=[0,1,0,0];
        }
        world.time+=1/60;
        advanceSurveyFleet(s);
        s.updateTutorialCampaignRuntime();
        if(['quiet','blocked','throttle'].includes(action)){
            assert.equal(q.stepId,'return-helix');
            assert.equal(s.tutorialFleet.guards.length,0);
            continue;
        }
        assert.equal(q.stepId,'hide-patrol',action);
        assert.equal(q.flags.hiddenSince,undefined,action);
        assert.equal(s.tutorialFleet.guards.length,6,action);
        assert.equal(marks().length,2,'only the salvage tugs retain flyby markers');
        assert.ok(s.tutorialFleet.guards.every(h=>h.hostile&&h.targetId==='player'&&!h.holdFire));
    }
});

function arrivalRenderer(s) {
    const camera=new PerspectiveCamera(50,1,1,10000);
    camera.position.fromArray(s.save.player.position);
    camera.rotateY(Math.PI);
    return Object.assign(Object.create(SpaceRenderer.prototype),{
        camera,scene:new Group(),dynamicRoot:new Group(),effects:[],
        shipMeshes:new Map(),shipSyncRevision:0,glbShipModels:new Map(),glbShipLoading:new Map(),
        tmpPosition:new Vector3(),queueTrafficHull(){},
        createShipMesh:h=>Object.assign(new Group(),{userData:{variant:h.variant}}),
    });
}

test('the Redwake approach allows quiet braking but one frame of afterburner turns the fleet hostile',async()=>{
    const {createCombatStart,scenes,isolateCombat,stageCombat}=await import('../../src/game/combatScenes.js');
    const start=createCombatStart(scenes.find(d=>d.id==='redwake'),718);
    const s=career(start.save);
    isolateCombat(s,start);stageCombat(s,start);
    s.updateSimulation(1/60,{throttleSet:0});
    assert.equal(s.tutorialFleet.guards.length,0);
    s.updateSimulation(1/60,{throttleSet:0,afterburner:true});
    assert.equal(s.tutorialFleet.guards.length,6);
});

test('the Redwake playtest stages the carrier approach and a real shot interrupts hiding',async()=>{
    const {createCombatStart,scenes,isolateCombat,stageCombat}=await import('../../src/game/combatScenes.js');
    const start=createCombatStart(scenes.find(d=>d.id==='redwake'),718);
    const s=career(start.save),{player}=s.save,q=getTutorialQuest(s.save);
    isolateCombat(s,start);stageCombat(s,start);
    assert.equal(player.currentTargetId,'tutorial-hide');
    assert.equal(player.transponder,false);
    assert.equal(player.navTargetId,'mourning-line');
    assert.equal(s.tutorialFleet.ships.length,8);
    const r=arrivalRenderer(s);
    const sync=()=>r.syncShips(s.tutorialFleet.guards,-1,s.save.world.time,0,undefined,false,s.tutorialFleet.ships);
    sync();
    const before=new Map(r.shipMeshes);
    assert.equal(before.size,8);
    player.position=[...q.flags.hidingPosition];player.transponder=false;
    // Keep the exposed test ship alive long enough to inspect the frigate
    // and missile rack. Hits still spend its shields and damage its hull.
    s.chapterTest={invulnerable:true};
    s.updateTutorialCampaignRuntime();assert.notEqual(q.flags.hiddenSince,undefined);
    for(let i=0;i<120;i++)s.updateSimulation(1/60,{throttleSet:0,fire:i===0});
    s.updateTutorialCampaignRuntime();
    assert.equal(q.flags.hiddenSince,undefined,'the burst is remembered after its heat fades');
    assert.equal(s.tutorialMusicContext(),'combat');
    assert.equal(s.tutorialFleet.guards.length,6);
    assert.equal(s.tutorialFleet.ships.length,2);
    sync();
    assert.equal(r.shipMeshes.size,8);
    for(const [id,mesh] of before)assert.equal(r.shipMeshes.get(id),mesh,'same mesh when splitting off');
    assert.equal(r.effects.length,0,'no second jump');
    for(let i=0;i<180;i++)s.updateSimulation(1/60,{throttleSet:0});
    assert.equal(q.flags.hiddenSince,undefined,'the fleet stays hostile after the weapon signature fades');
    // The convoy is still on its inbound leg at the alarm.
    for(let i=0;i<690;i++)s.updateSimulation(1/60,{throttleSet:0});
    s.updateTutorialCampaignRuntime();s.updateSimulation(1/60,{throttleSet:0});
    assert.equal(s.tutorialMusicContext(),'combat');
    assert.equal(q.flags.hiddenSince,undefined,'sitting still after discovery cannot restart the hide timer');
    assert.ok(player.hull<s.playerStats().hull || player.shield<s.playerStats().shield,'the exposed pilot takes fire');
    assert.ok(s.tutorialFleet.guards.some(h=>h.variant==='barge'&&h.bargeLaunch));
    const frigate=s.tutorialFleet.guards.find(h=>h.variant==='rookery');
    assert.ok(frigate.capitalPreferredRange<550,'the frigate closes to broadside range');
    assert.ok(!s.ships.some(h=>h.launchOwner),'the survey fight has no off-roster reinforcements');
});

for(const fightersDown of [2,3])test(fightersDown===2
    ? 'a dark Hestia can lose the Artemis and three capitals behind the carrier with Paul disabled'
    : 'a dark Hestia can lose the surviving capitals inside the carrier with Paul disabled',async()=>{
    const {createCombatStart,scenes,isolateCombat,stageCombat}=await import('../../src/game/combatScenes.js');
    const {tutorialWreckPoint}=await import('../../src/game/tutorialRuntime.js');
    const start=createCombatStart(scenes.find(d=>d.id==='redwake'),718);
    const s=career(start.save),{player:p,world}=s.save,q=getTutorialQuest(s.save);
    isolateCombat(s,start);stageCombat(s,start);
    assert.equal(p.shipId,'wayfarer');
    p.position=[...SURVEY_LOOKOUT];p.velocity.fill(0);p.throttle=0;p.transponder=true;
    s.updateTutorialCampaignRuntime();advanceSurveyFleet(s);
    const paul=s.ships.find(h=>h.tutorialCompanion);
    const guards=[...s.tutorialFleet.guards];
    assert.equal(guards.length,6);
    for(let i=0;i<60;i++)s.updateSimulation(1/60,{throttleSet:0});
    for(const h of guards.slice(0,fightersDown)){
        h.hull=0;
        s.handleTutorialEvent('ship-defeated',h);
    }
    s.powerDownEssentialCompanion(paul);
    p.transponder=false;p.velocity.fill(0);
    p.position=tutorialWreckPoint('concord-carrier-wreck',true);
    if(fightersDown===2){
        // The ace checks the hangar. Break sight on the far side instead,
        // still well inside the distance that would end the chase outright.
        const {GRAVEYARD_MODEL_WRECKS}=await import('../../src/game/graveyardLayout.js');
        const carrier=GRAVEYARD_MODEL_WRECKS.find(w=>w.id==='concord-carrier-wreck');
        new Vector3(50,0,600).applyEuler(new Euler(...carrier.rotation)).add(new Vector3(...p.position)).toArray(p.position);
    }
    let lost;
    for(let i=0;i<60*35 && q.stepId==='hide-patrol';i++){
        s.updateSimulation(1/60,{throttleSet:0});
        if(lost==null && q.flags.fleetLostAt!=null){
            lost=q.flags.fleetLostAt;
            assert.equal(s.ships.filter(h=>h.tutorialPatrol && h.hull>0).length,6-fightersDown);
        }
        if(i%60===0)s.updateTutorialCampaignRuntime();
    }
    assert.ok(lost && world.time-lost>=20 && world.time-lost<20.02);
    assert.equal(q.stepId,'return-helix');
    assert.equal(p.navTargetId,'helix');
    assert.ok(guards.every(h=>h.hull<=0));
    for(let i=0;i<60*9;i++)s.updateSimulation(1/60,{throttleSet:0});
    assert.equal(paul.poweredDown,false);
    assert.ok(p.hull>0);
});

test('each career jump creates a shared arrival flash even outside the first camera view', () => {
    const s=flight();
    assert.ok(startBattle(s,{...mark,plan:warrantPlan(mark,4242,1)}));
    const r=arrivalRenderer(s);
    const sync=()=>r.syncShips(s.ships,1,s.save.world.time);
    sync();sync();
    assert.deepEqual(r.effects.map(f=>f.object.userData.hullId),s.ships.map(h=>h.id));
    for (const fx of r.effects) {
        assert.equal(fx.object.name,'ship-jump-arrival');
        const reveal=r.shipMeshes.get(fx.object.userData.hullId).userData.jumpReveal;
        assert.ok(reveal.offset>0);
        fx.update(.7);
        assert.ok(reveal.done);
        assert.equal(reveal.offset,0);
        fx.dispose();
        assert.equal(fx.object.parent,null);
    }
    assert.equal(r.jumpRipples.children.length,0);
});

test('scheduled ships and escorts emerge independently on the plane with no second jump offset', () => {
    const s=flight(),r=arrivalRenderer(s);
    const [x,y,z]=s.save.player.position;
    const leader=s.spawnShip('trader',[x,y,z+305]);
    const escort=s.spawnShip('patrol',[x,y,z+400]);
    leader.schedule={gate:true, incoming:false, berth:{position:[x,y,z+300],outward:[0,0,-1]}};
    escort.convoyLeader=leader;
    const sync=()=>r.syncShips(s.ships,1,s.save.world.time);
    sync();
    assert.equal(r.effects.length,0);
    for(const ship of [leader,escort]) {
        const mesh=r.shipMeshes.get(ship.id);
        assert.equal(mesh.visible,false);
        ship.position[2]=z+299;
        sync();sync();
        assert.equal(r.effects.at(-1).object.userData.hullId,ship.id);
        assert.equal(mesh.userData.jumpReveal.offset,0);
        assert.deepEqual(mesh.position.toArray(),ship.position);
    }
    assert.equal(r.effects.length,2);
});

test('retiring a gate flight keeps the hull and each escort moving into the mouth',()=>{
    const s=flight(),r=arrivalRenderer(s);
    const [x,y,z]=s.save.player.position;
    for(const escort of [false,true]){
        const ship=s.spawnShip(escort?'patrol':'trader',[x,y,z+305]);
        const run={aligned:true,along:.1};
        if(escort)ship.escortRun=run;
        else ship.schedule={gate:true,incoming:true,run};
        ship.velocity=[0,0,45];
        r.syncShips(s.ships,1,s.save.world.time);
        const mesh=r.shipMeshes.get(ship.id);
        mesh.userData.entryCoverage=1;
        r.syncShips(s.ships,1,s.save.world.time);
        ship.hull=-1;
        r.syncShips(s.ships,1,s.save.world.time);
        const effect=r.effects.find(e=>e.object===mesh);
        assert.ok(effect);
        effect.update(.2);
        assert.ok(mesh.position.z>ship.position[2]+8);
        assert.ok(mesh.userData.coverage>0 && mesh.userData.coverage<1);
        assert.equal(mesh.userData.softCoverage,true,'departing hulls fade without random holes');
    }
});
