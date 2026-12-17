import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3, Quaternion} from 'three';
import {career} from '../helpers/crew.mjs';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {LOCATIONS, MISSION_LOCATION_IDS, hyperdriveArrivalRadius} from '../../src/game/data.js';
import {completeSiteWork, fliesLane, generateMissionOffers, missionBriefing, missionTargetId} from '../../src/game/missions.js';
import {checkPortRaid} from '../../src/game/careerWaves.js';
import {getLanguage, setLanguage} from '../../src/game/i18n.js';

function offers(save, port, test) {
    for (let i=0; i<100; i++) {
        const job = generateMissionOffers(port,save,7,i).find(test);
        if (job) return {...job,status:'active'};
    }
    assert.fail(port);
}
function visit(s,id,offset=0) {
    const site = LOCATIONS[id], p = s.save.player;
    p.systemId = site.systemId;
    p.position = [...site.position];
    p.position[2] += hyperdriveArrivalRadius(site) + offset;
    p.dockedAt = undefined;
    s.updateActiveInstance(true);
}

test('procedural boards post hideouts or public lanes, including both kinds of patrol', () => {
    const save = createNewSave(4242,{tutorial:false});
    Object.assign(save.player.reputation,{concord:40,alliance:40});
    let total=0, lanes=0, patrols=0, sweeps=0;
    const sites = new Set();
    for (const port of MISSION_LOCATION_IDS) for (let i=0;i<20;i++) {
        for (const job of generateMissionOffers(port,save,7,i)) {
            if (job.authored || job.rival || job.nest || !['patrol','bounty'].includes(job.kind)) continue;
            const site = LOCATIONS[job.targetZone ?? job.destination];
            assert.ok(!site.dockRadius && !site.discoveryRouteId,site.id);
            if (job.factionPatrol) patrols++;
            if (job.kind === 'patrol') sweeps++;
            else if (!job.factionPatrol) { total++; if (job.laneFrom) lanes++; }
            if (job.laneFrom) {
                assert.equal(LOCATIONS[job.laneFrom].systemId,site.systemId);
                assert.ok(['jump-point','planet'].includes(site.kind));
            } else {
                assert.ok(['field','rings','graveyard','waypoint'].includes(site.kind));
                assert.doesNotMatch(site.id,/inspection|transfer|relay|recorder/);
                sites.add(site.id);
            }
        }
    }
    assert.ok(patrols && sweeps);
    assert.ok(lanes/total > .25 && lanes/total < .5, String(lanes/total));
    for (const id of ['shardbelt','mourning-line','pale-rings','thunderhead-deck','sidereal:the-veil',
        'needlepoint:blind-vault','siltbank:black-mare','dovetail:demolition-pocket','keelward:breaker-ribs','anvil:hammer-scar'])
        assert.ok(sites.has(id),id);
});

test('a Helios hideout keeps the original Rook posting, including its pilot draw and purse', () => {
    const save = createNewSave(4242,{tutorial:false});
    // The same Helix registry slot in the port-only board at ranks 0 and 2.
    for (const [rank, grade, escorts, reward] of [[0,'novice',1,4875],[2,'novice',1,5325]]) {
        save.player.guildRank.bounty = rank;
        const mark = generateMissionOffers('helix',save,7,1).find(m => m.id === 'helix-1-5-58033');
        assert.equal(mark.warrantDestination,'rook');
        assert.equal(mark.targetZone,'shardbelt');
        assert.equal(mark.postedDanger,.05);
        assert.equal(mark.pilot.tier,grade);
        assert.equal(mark.hullId,'scrapper');
        assert.equal(mark.escortCount,escorts);
        assert.equal(mark.reward,reward);
        assert.equal(mark.deposit,Math.round(reward * .05));
        assert.equal(mark.complication.bonus,10500);
    }
});

test('the approach stays clear while a warrant waits for terrain and during its fight', () => {
    const s = career(), {world, player} = s.save;
    const job = offers(s.save,'helix',m => m.targetZone === 'mourning-line' && m.plan?.template === 'screen');
    s.save.activeMissions = [job];
    visit(s,job.targetZone,8);
    const danger = s.careerRegionAt().danger;
    assert.ok(danger > job.postedDanger);
    s.activeInstanceId = undefined;
    s.updateBountySpawns();
    assert.ok(!s.waveOwner);
    for (const waiting of [true,false]) {
        if (!waiting) {
            s.updateActiveInstance(true);
            s.updateBountySpawns();
            assert.equal(s.waveOwner,job);
        }
        const counter = s.encounterCounter;
        s.nextEncounterAt = 0;
        s.updateDynamicEncounters();
        assert.equal(s.encounterCounter,counter);
        assert.ok(s.nextEncounterAt > world.time);
        assert.equal(s.careerFrigateEncounterOpen(),false);
        assert.equal(s.spawnHyperdriveIntercept(),false);
        assert.equal(s.distressSectorBusy(),true);
        const lead = {pilot:{},position:player.position};
        s.openMug(lead,[]);
        assert.ok(!lead.mug);
        assert.ok(s.ships.every(h=>!h.hostile || h.encounterId === job.id));
    }
    assert.equal(s.careerRegionAt().danger,danger);
    for (let i=1;i<job.plan.groups.length;i++) {
        for (const h of s.ships) if (h.encounterId===job.id && h.hull>0) s.destroyShip(h,'player');
        // Placement is time-sliced. Allow a retry if terrain consumed the first slice.
        for (let attempt=0;attempt<20 && job.battle.index===i;attempt++) {
            s.updateBountySpawns();
            world.time=job.battle.warning?.at ?? world.time+.5;
        }
        assert.equal(job.battle.index,i+1);
    }
    const mark = s.ships.find(h=>h.missionId===job.id);
    s.destroyShip(mark,'player');
    assert.ok(!s.warrantVisit());
});

test('a charted lane drops the drive halfway, with the scouts first and the mark last', () => {
    const s = career(), p = s.save.player;
    const m = offers(s.save,'rivet-yard',m => m.laneFrom === 'rivet-yard' && m.plan?.template === 'screen');
    s.save.activeMissions = [m];
    const lang = getLanguage();
    try {
        for (const code of ['en','de']) {
            setLanguage(code);
            const brief = missionBriefing(m);
            for (const text of [m.targetName,LOCATIONS[m.laneFrom].name,LOCATIONS[m.targetZone].name])
                assert.ok(brief.includes(text),brief);
        }
    } finally { setLanguage(lang); }
    visit(s,m.laneFrom);
    const start = new Vector3(...p.position), end = new Vector3(...LOCATIONS[m.targetZone].position);
    p.navTargetId = missionTargetId(s.save,m);
    assert.equal(p.navTargetId,m.targetZone);
    const reverse = {...p, position:end.toArray()};
    assert.ok(fliesLane(reverse,m,m.laneFrom));
    assert.ok(!fliesLane(reverse,m,m.targetZone));
    p.rotation = new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),end.clone().sub(start).normalize()).toArray();
    s.updateBountySpawns();
    assert.equal(s.waveOwner,undefined);
    s.toggleHyperdrive();
    assert.equal(s.hyperdriveFx,'spooling');
    for (let i=0;i<800 && s.autopilot;i++) s.updateSimulation(1/60,{});
    assert.equal(s.hyperdriveFx,'interrupt');
    assert.ok(Math.abs(start.distanceTo(new Vector3(...p.position))/start.distanceTo(end)-.5)<.05);
    assert.equal(s.waveOwner?.id,m.id);
    const scouts=s.ships.filter(h => h.encounterId === m.id);
    assert.equal(scouts.length,m.plan.groups[0].length);
    for (const ship of scouts) {
        assert.ok(ship.scout && s.hyperdriveInterceptIds.has(ship.id));
        s.destroyShip(ship,'player');
    }
    for (let i=1;i<m.plan.groups.length;i++) {
        for(const h of s.ships) if(h.hull>0 && h.encounterId===m.id) s.destroyShip(h,'player');
        s.updateBountySpawns();
        s.save.world.time+=5;
        s.updateBountySpawns();
    }
    const mark = s.ships.find(h => h.missionId === m.id);
    assert.ok(mark && s.hyperdriveInterceptIds.has(mark.id));
    s.destroyShip(mark,'player');
    assert.equal(s.hyperdriveInterceptIds.size,0);
    assert.equal(s.save.activeMissions.length,0);
});

test('a ring requires its live instance, while an anchored hideout triggers at waypoint drop distance', () => {
    for (const [port,id] of [['nacre','pale-rings'],['march-needlepoint-relay','needlepoint:blind-vault']]) {
        const s=career();
        const job=offers(s.save,port,m => m.targetZone===id);
        s.save.activeMissions=[job];
        visit(s,id,8);
        if (job.fieldEntrance) {
            s.activeInstanceId=undefined;
            s.updateBountySpawns();
            assert.ok(!s.waveOwner);
            s.updateActiveInstance(true);
        }
        s.updateBountySpawns();
        assert.equal(s.waveOwner?.id,job.id);
    }
});

test('legacy accepted port warrants still fly, stale port postings retire', () => {
    const s=career();
    const job=offers(s.save,'helix',m => m.hideout && m.plan?.tier===1);
    delete job.plan;
    delete job.hideout;
    delete job.fieldEntrance;
    job.targetZone='rook';
    s.save.activeMissions=[job];
    s.save.world.offers.helix=[{...job,status:'offered',id:'helix-0-legacy'}];
    s.save=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    assert.ok(!s.save.world.offers.helix.some(m => m.id==='helix-0-legacy'));
    visit(s,'rook');
    s.save.player.position[2]=LOCATIONS.rook.position[2]+LOCATIONS.rook.dockRadius+150;
    s.updateBountySpawns();
    assert.ok(s.ships.some(h=>h.missionId===job.id));
});

test('raids wait for clear space away from Helios and the tutorial, then docking passes for free', () => {
    const s=career(), {world,player}=s.save;
    visit(s,'rook');
    checkPortRaid(s);
    assert.ok(world.portRaids.due>=1800 && world.portRaids.due<=2700);
    world.time=world.portRaids.due;
    checkPortRaid(s);
    assert.ok(!s.waveOwner);
    const guided=career(createNewSave(212,{tutorial:true}));
    visit(guided,'rivet-yard');
    guided.save.world.portRaids={due:0,last:{}};
    checkPortRaid(guided);
    assert.ok(!guided.waveOwner);
    visit(s,'rivet-yard');
    world.distress.active={};
    checkPortRaid(s);
    assert.ok(!s.waveOwner);
    world.distress.active=null;
    const other=s.spawnShip('pirate',[...player.position]);
    checkPortRaid(s);
    assert.ok(!s.waveOwner);
    other.hull=0;
    checkPortRaid(s);
    const raid=s.waveOwner;
    assert.equal(raid?.kind,'raid');
    assert.deepEqual(raid.force.attackers.groups.map(g=>g.length),[6,5,5]);
    assert.ok(s.ships.filter(h=>h.fleetId===raid.id && !h.hostile).length>=2);
    assert.ok(world.portRaids.due-world.time>=1800 && world.portRaids.due-world.time<=2700);
    const cash=player.credits, standing={...player.reputation};
    world.portRaids.due=0;
    checkPortRaid(s);
    assert.equal(s.waveOwner,raid);
    s.dockAt('rivet-yard');
    assert.ok(!s.waveOwner);
    assert.ok(!s.ships.some(h=>h.fleetId===raid.id && h.hull>0 && !h.breakOffAt));
    assert.deepEqual(player.reputation,standing);
    assert.equal(player.credits,cash);
    const resumed=career(hydrateSave(JSON.parse(JSON.stringify(s.save))));
    visit(resumed,'rivet-yard');
    resumed.save.world.time+=1799;
    checkPortRaid(resumed);
    assert.ok(!resumed.waveOwner);
});

test('helping local security clear all station waves earns one authority payment and standing', () => {
    const s=career(), {world,player}=s.save;
    visit(s,'rivet-yard');
    world.portRaids={due:0,last:{}};
    checkPortRaid(s);
    const job=s.waveOwner, faction=LOCATIONS[job.targetZone].faction;
    const security=s.ships.find(h=>h.fleetId===job.id && !h.hostile);
    const attackers=()=>s.ships.filter(h=>h.fleetId===job.id && h.hostile && h.hull>0);
    for(let i=1;i<job.force.attackers.groups.length;i++){
        for(const h of attackers())s.destroyShip(h,'player');
        world.time+=1;
        s.updateBountySpawns();
        world.time+=5;
        s.updateBountySpawns();
        assert.equal(job.force.attackers.index,i+1);
    }
    const [leader]=attackers();
    const cash=player.credits, rep=player.reputation[faction];
    for(const h of attackers())s.destroyShip(h,security.id);
    s.destroyShip(leader,security.id);
    world.time+=1;
    s.updateBountySpawns();
    assert.ok(!s.waveOwner);
    assert.equal(player.credits,cash+2500);
    assert.equal(player.reputation[faction],rep+2);
});

test('a survey patrol on a lane reports at the midpoint without an ambush or an endpoint shortcut', () => {
    const s=career(), p=s.save.player;
    const job=offers(s.save,'march-needlepoint-relay',m=>m.kind==='patrol' && m.laneFrom);
    s.save.activeMissions=[job];
    visit(s,job.destination);
    assert.deepEqual(completeSiteWork(s.save,'patrol'),[]);
    visit(s,job.laneFrom);
    p.navTargetId=job.destination;
    const heading=new Vector3(...LOCATIONS[job.destination].position).sub(new Vector3(...p.position)).normalize();
    p.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),heading).toArray();
    s.toggleHyperdrive();
    for(let i=0;i<800 && s.save.activeMissions.length;i++) s.updateSimulation(1/60,{});
    assert.equal(s.save.activeMissions.length,0);
    assert.equal(s.hyperdriveFx,'active');
    assert.ok(!s.waveOwner);
});

test('the Breakers Arc drop clears Rivet Yard, and Slatefall lanes avoid Gable', () => {
    const s=career(), p=s.save.player;
    const id='keelward:breakers-arc', site=LOCATIONS[id];
    s.save.activeMissions=[offers(s.save,'rivet-yard',m=>m.targetZone===id)];
    visit(s,'rivet-yard');
    const drop=new Vector3(), bearing=new Vector3(...LOCATIONS['rivet-yard'].position).sub(new Vector3(...site.position));
    s.setFieldEntryPosition(drop,id,bearing);
    p.position=drop.toArray();
    s.updateActiveInstance(true);
    assert.equal(s.activeInstanceId,id);
    assert.ok(s.entryPositionClear(drop,s.activeFieldObstacles()));
    s.updateBountySpawns();
    assert.equal(s.waveOwner?.id,s.save.activeMissions[0].id);
    assert.ok(s.hyperdriveBlockReason());
    s.save.world.time+=30;
    visit(s,'claim-step');
    const lane=offers(s.save,'claim-step',m=>m.laneFrom==='claim-step');
    s.save.activeMissions=[lane];
    assert.ok(s.setNav(lane.targetZone));
    const direction=new Vector3(...LOCATIONS[lane.targetZone].position).sub(new Vector3(...p.position)).normalize();
    p.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),direction).toArray();
    assert.equal(s.hyperdriveBlockReason(),null);
});

test('a return from open space recovers a missed port approach at cruise speed', () => {
    const s=career(), p=s.save.player;
    visit(s,'rivet-yard',26000);
    p.navTargetId='rivet-yard';
    p.rotation=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI/2).toArray();
    s.autopilot=true;
    s.hyperdriveFx='active';
    for (let i=0;i<120 && s.autopilot;i++) s.updateSimulation(1/60,{});
    assert.ok(!s.autopilot);
    assert.ok(new Vector3(...p.position).distanceTo(new Vector3(...LOCATIONS['rivet-yard'].position))
        < hyperdriveArrivalRadius(LOCATIONS['rivet-yard'])+20);
});
