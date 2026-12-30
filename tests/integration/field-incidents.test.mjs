import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from 'three';
import {career} from '../helpers/crew.mjs';
import {createNewSave,hydrateSave} from '../../src/game/save.js';
import {LOCATIONS} from '../../src/game/data.js';
import {miningNodes,asteroidCollisionRadius} from '../../src/game/worldData.js';
import {updateCombatLoot} from '../../src/game/careerLoot.js';
import {FIELDS} from '../../src/game/fieldIncidentsSites.js';
import {distanceSq} from '../../src/game/sensors.js';

const event=s=>s.save.world.fieldIncidents?.active;
const node=(s,id=event(s).id)=>s.wreckNodes.find(n=>n.id===id);
const wreck=s=>s.save.world.combatWrecks[event(s).id];
const tick=(s,dt=.3)=>{s.save.world.time+=dt;s.updateFieldIncidents();};
const place=(s,d=0)=>{s.save.player.position=[...event(s).position];s.save.player.position[0]+=d;};
const scan=s=>{
    s.selectTarget('wreck',event(s).id);
    s.scanCooldown=0;
    s.scanTarget();
    assert.ok(node(s).scanned);
};
function flight(site='mourning-line',seed=718,loaded) {
    // career() temporarily docks to construct the session without WebGL.
    // Keep in-flight passengers away from that artificial port settlement.
    const passengers=loaded?.player.sealedCargo;
    if (loaded) loaded.player.sealedCargo=[];
    const s=career(loaded??createNewSave(seed,{tutorial:false})), p=s.save.player;
    if (loaded) p.sealedCargo=passengers;
    if (!loaded) {
        delete p.dockedAt;
        p.systemId=LOCATIONS[site].systemId;
        p.position=[...LOCATIONS[site].position];
        p.position[2]+=LOCATIONS[site].radius-100;
    }
    s.updateActiveInstance(true);
    s.persistSave=()=>s.checkpointFieldIncidents();
    return s;
}
function reload(s) {
    s.checkpointFieldIncidents();
    const load=flight(null,null,hydrateSave(JSON.parse(JSON.stringify(s.save))));
    tick(load);
    return load;
}
function tap(s,verb) {
    const hud=s.fieldIncidentHud(node(s,s.save.player.currentTargetId));
    assert.equal(hud?.verb,verb);
    assert.ok(hud.plate);
    assert.doesNotMatch(hud.plate,/HOLD|HALTEN/);
    assert.ok(s.handleFieldIncidentPress({autopilot:true,autopilotHeld:false},0));
    assert.equal(s.fieldIncidentHold.started,undefined);
    assert.equal(s.autopilot,false);
}
function hold(s,verb) {
    const hud=s.fieldIncidentHud(node(s,s.save.player.currentTargetId));
    assert.equal(hud?.verb,verb);
    assert.ok(hud.plate);
    assert.ok(s.handleFieldIncidentPress({autopilot:true,autopilotHeld:true},0));
    assert.ok(s.handleFieldIncidentPress({autopilotHeld:true},680));
}

test('career geometry gives each field a real, clear incident site and mineral targets use actual gold deposits',()=>{
    for (const [site,kinds] of Object.entries(FIELDS)) {
        const s=flight(site),obs=s.activeFieldObstacles();
        for (const kind of kinds) {
            const c=s.startFieldIncident(kind);
            assert.ok(c,site+' '+kind);
            assert.deepEqual(c,s.fieldIncidentContact());
            assert.ok(wreck(s).derelict);
            const point=new Vector3(...c.position);
            assert.ok(s.entryPositionClear(point,obs,52,site==='shardbelt'));
            point.z-=65;
            assert.ok(s.entryPositionClear(point,obs,55,site==='shardbelt'));
            if (event(s).seam) assert.ok(miningNodes(s).find(n=>n.id===event(s).seam)?.richGold);
            assert.equal(s.wreckNodes.filter(n=>n.id.startsWith('wreck-field-')).length,1);
        }
    }
    const blocked=flight();
    blocked.entryPositionClear=()=>false;
    assert.equal(blocked.startFieldIncident('marta'),null);
    assert.equal(blocked.fieldIncidentContact(),null);
});

test('one seeded visit, ordinary misses, reload, boundary recrossing and campaign exclusions',()=>{
    const s=flight('mourning-line',941), other=flight('mourning-line',941), missed=flight('mourning-line',718);
    tick(s);tick(other);tick(missed);
    assert.ok(event(s));
    assert.deepEqual(s.fieldIncidentContact(),other.fieldIncidentContact());
    assert.equal(missed.fieldIncidentContact(),null);
    assert.equal(s.fieldIncidentBusy(),false);
    const loaded=reload(s);
    assert.deepEqual(loaded.fieldIncidentContact(),s.fieldIncidentContact());
    const id=event(loaded).id;
    loaded.activeInstanceId=undefined;tick(loaded);
    assert.equal(loaded.save.world.combatWrecks[id],undefined);
    loaded.activeInstanceId='mourning-line';tick(loaded);
    assert.equal(event(loaded),undefined);
    tick(loaded,1000);
    assert.equal(event(loaded),undefined);
    const first=event(s).kind;
    loaded.activeInstanceId=undefined;tick(loaded);
    loaded.activeInstanceId='mourning-line';tick(loaded);
    assert.notEqual(event(loaded)?.kind,first);
    assert.equal(loaded.save.world.fieldIncidents.draw,2);
    assert.equal(reload(missed).save.world.fieldIncidents.draw,1);
    const locked=flight();
    for (const gate of ['activeRace','arena','squad','storyGroup','waveOwner','raidReserve','liveFleet','flightCase','tutorialFleet']) {
        locked[gate]={};
        assert.equal(locked.startFieldIncident('marta'),null,gate);
        delete locked[gate];
    }
    locked.save.player.raceReturn={};assert.equal(locked.startFieldIncident('marta'),null);delete locked.save.player.raceReturn;
    locked.save.activeMissions.push({kind:'mining',fieldCharter:true});
    assert.equal(locked.startFieldIncident('marta'),null);
    locked.save.activeMissions=[{kind:'delivery'}];assert.equal(locked.startFieldIncident('marta'),null);
    locked.save.activeMissions=[];
    locked.save.story.ch1.step=6;assert.equal(locked.startFieldIncident('marta'),null);
    locked.save.story.ch1.step=0;locked.save.quests=createNewSave(718,{tutorial:true}).quests;
    assert.equal(locked.startFieldIncident('marta'),null);
});

test('Marta has a normal shootable locker and the pulse is optional. Cleanup cannot delete released salvage or missions',()=>{
    const s=flight();s.startFieldIncident('marta');
    place(s,145);tick(s);scan(s);
    assert.ok(s.fieldIncidentJam());
    tap(s,'locker');
    tap(s,'drive');
    assert.equal(s.save.player.currentTargetId,event(s).id);
    tap(s,'locker');
    const locker=node(s,event(s).locker), stock=locker.remaining;
    assert.equal(s.save.player.currentTargetId,locker.id);
    assert.ok(locker.fieldIncidentLocker);
    s.scanCooldown=0;s.scanTarget();
    s.hitSalvageWreck(locker.id,31,locker.position,new Vector3(1,0,0));
    assert.ok(locker.remaining<stock);
    const loose=Object.values(s.save.world.combatWrecks).find(w=>w.contents[0]?.sourceNodeId===locker.id);
    assert.ok(loose);
    assert.equal(event(s).flight,undefined);
    assert.equal(s.ships.length,0);
    place(s,1510);assert.equal(s.fieldIncidentJam(),undefined);
    const id=event(s).id;
    const unrelated=s.save.world.combatWrecks['wreck-mission']={id:'wreck-mission',contents:[]};
    s.save.activeMissions=[{kind:'salvage'}];tick(s);
    assert.equal(s.save.world.combatWrecks[id],undefined);
    assert.equal(s.save.world.combatWrecks[loose.id],loose);
    assert.equal(s.save.world.combatWrecks[unrelated.id],unrelated);
    assert.equal(locker.fieldIncidentLocker,undefined);
    assert.equal(s.save.world.depletedWrecks[locker.id],locker.remaining);
});

test('regulator requires cargo space, sight, fresh hold and correct range. Signal, damage, deaths and jam survive reload',()=>{
    let s=flight();s.startFieldIncident('marta');place(s,60);tick(s);scan(s);
    const gear=wreck(s).contents[0].id;
    const sight=s.lineBlocked;
    s.lineBlocked=()=>true;
    assert.equal(s.fieldIncidentHud(node(s)).verb,undefined);
    s.lineBlocked=sight;
    s.save.player.cargo.ore=10000;
    assert.equal(s.fieldIncidentHud(node(s)).verb,undefined);
    s.save.player.cargo.ore=0;
    assert.equal(s.fieldIncidentHud(node(s)).verb,'pull');
    s.handleFieldIncidentPress({autopilot:true,autopilotHeld:true},50);
    place(s,110);s.handleFieldIncidentPress({autopilotHeld:true},800);
    assert.equal(s.save.player.inventory.items[gear],undefined);
    place(s,60);
    hold(s,'pull');
    assert.equal(s.save.player.inventory.items[gear].location.kind,'cargo');
    assert.equal(wreck(s).contents.length,0);
    assert.ok(s.fieldIncidentJam());
    assert.ok(s.playerEmissionHeat>1000);
    assert.equal(event(s).flight.kind,'raiders');
    assert.equal(s.ships.length,0);
    const heat=s.playerEmissionHeat;
    s=reload(s);
    assert.equal(s.playerEmissionHeat,heat);
    assert.ok(s.fieldIncidentJam());
    assert.ok(node(s).derelict);
    assert.equal(wreck(s).contents.length,0);
    tick(s,6);
    assert.equal(s.ships.length,2);
    assert.ok(s.ships.every(h=>h.hostile && distanceSq(h.position,s.save.player.position)>=1500**2));
    assert.ok(s.fieldIncidentJam());
    const first=s.ships[0];first.hull=19;first.shield=0;s.ships[1].hull=0;
    s=reload(s);tick(s,4);
    assert.equal(s.ships.length,1);
    assert.equal(s.ships[0].hull,19);
    assert.equal(s.ships[0].shield,0);
    assert.equal(s.ships[0].id,first.id);
    assert.equal(s.fieldIncidentJam(),undefined);
    assert.equal(s.save.player.inventory.items[gear].location.kind,'cargo');
    assert.equal(s.fieldIncidentContact().id,event(s).locker);
    assert.equal(s.save.player.stats.salvaged,1);
});

test('a pulse can be unanswered, divert a real hunter, or draw an independent salvager instead of pirates',()=>{
    for (const [seed,answer] of [[1,undefined],[2,'scavenger'],[718,'local']]) {
        const s=flight('mourning-line',seed);
        s.startFieldIncident('marta');place(s,40);tick(s);scan(s);
        if (answer==='local') {
            const h=s.spawnShip('pirate',event(s).position,undefined,undefined,undefined,{physical:true,placed:true});
            h.position[2]+=1600;
        }
        hold(s,'pull');tick(s,7);
        assert.equal(event(s).answered,answer);
        assert.equal(s.ships.length,answer?1:0);
        if (answer==='local') assert.deepEqual(s.ships[0].search.anchor,event(s).position);
        if (answer==='scavenger') assert.equal(s.ships[0].hostile,false);
    }
});

test('miners use real survivor pods and port settlement. A reload between rescues cannot duplicate either pod',()=>{
    let s=flight('shardbelt');
    s.startFieldIncident('miners');place(s,65);tick(s);scan(s);
    assert.equal(s.pickups.length,2);
    tap(s,'plot');
    assert.equal(s.save.player.currentTargetId,event(s).seam);
    assert.equal(s.save.player.mode,'mining');
    const first=s.pickups[0].id;
    const second=s.pickupStore.getPos(s.pickups[1].slot,new Vector3());
    s.collectPickup(s.pickups[0]);
    s=reload(s);
    assert.equal(s.pickups.length,1);
    assert.equal(s.save.player.currentTargetId,event(s).seam);
    assert.notEqual(s.pickups[0].id,first);
    assert.deepEqual(s.pickupStore.getPos(s.pickups[0].slot,new Vector3()),second);
    assert.equal(s.save.player.sealedCargo.length,1);
    s.collectPickup(s.pickups[0]);tick(s);
    assert.equal(s.save.player.sealedCargo.length,2);
    assert.equal(s.save.world.deeds.filter(d=>d.kind==='rescue').length,1);
    assert.ok(!wreck(s).locked);
    place(s);updateCombatLoot(s);
    assert.equal(s.save.player.cargo.gold,2);
    const money=s.save.player.credits;
    s.save.player.dockedAt='helix';
    s.settleDistressSurvivors();s.settleDistressSurvivors();
    assert.equal(s.save.player.credits-money,2600);
});

test('a vein charts an actual mineable seam and releases a single assay case only after a cut',()=>{
    let s=flight('keelworks:outer-ice-belt');s.startFieldIncident('vein');place(s);tick(s);scan(s);
    updateCombatLoot(s);assert.ok(wreck(s).locked);
    tap(s,'plot');
    const rock=miningNodes(s).find(n=>n.id===event(s).seam);
    assert.equal(s.save.player.currentTargetId,rock.id);
    assert.ok(rock.richGold);
    const p=s.save.player, center=new Vector3(...LOCATIONS[s.activeInstanceId].position);
    const end=new Vector3(...rock.position), axis=end.clone().sub(center.setZ(end.z)).normalize();
    p.position=end.addScaledVector(axis,-asteroidCollisionRadius(rock)-55).toArray();
    p.rotation=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),axis).toArray();
    s.scanCooldown=0;s.scanTarget();
    assert.ok(s.toggleMiningDrones().ok);
    for(let i=0;i<1800 && wreck(s).locked;i++) {
        tick(s,1/60);
        s.updateMiningDrones(1/60);
    }
    assert.ok(rock.remaining<event(s).stock);
    assert.ok(!wreck(s).locked);
    place(s);updateCombatLoot(s);
    assert.equal(s.save.player.cargo.gold,3);
    s=reload(s);updateCombatLoot(s);
    assert.equal(s.save.player.cargo.gold,3);
    assert.equal(s.fieldIncidentContact(),null);
});

test('reactor waves grow on the flight clock, respect solid cover, stop after five pulses and survive reload',()=>{
    let s=flight();s.startFieldIncident('reactor');
    place(s,800);tick(s);
    const before=s.save.player.shield;
    place(s,100);
    const line=s.lineBlocked;s.lineBlocked=()=>true;tick(s,9);
    assert.equal(s.save.player.shield,before);
    s.lineBlocked=line;
    s=reload(s);
    assert.equal(event(s).pulses,1);
    place(s,100);tick(s,8);
    assert.ok(s.save.player.shield<before);
    place(s,700);for(let i=0;i<5;i++)tick(s,8);
    assert.equal(event(s).pulses,5);
});

test('bait gives away the loop before arming, and the crossing flotilla keeps a fixed track. Both respect fleet capacity',()=>{
    for (const kind of ['bait','flotilla']) {
        const s=flight();s.startFieldIncident(kind);place(s,420);scan(s);tick(s);
        if (kind==='bait') {
            assert.equal(event(s).suspect,true);
            assert.equal(event(s).flight,undefined);
            place(s,300);tick(s);
        }
        assert.ok(event(s).flight);
        const full=Array.from({length:19},()=>({hull:50,hostile:true}));
        s.ships.push(...full);tick(s,7);
        assert.equal(s.ships.length,19);
        s.ships.length=0;tick(s);
        assert.equal(s.ships.length,kind==='bait'?2:3);
        assert.ok(s.ships.every(h=>h.stalking && h.dark && !h.playerIdentified && h.jumpArrivalAt===undefined));
        if (kind==='flotilla') {
            assert.ok(distanceSq(s.ships[0].destination,event(s).position)>3000**2);
            const first=s.ships[0],before=[...first.position];
            s.updateShips(1/60);
            assert.notDeepEqual(first.position,before);
        }
    }
});

test('a real competitor can take the prototype, or the pilot can recover it first. A negotiated split pays only the agreed share',()=>{
    for (const result of ['crew','player','split','driven-off']) {
        const rival=result==='split'||result==='driven-off';
        const s=flight();s.startFieldIncident(rival?'rivals':'prototype');place(s,2050);tick(s);
        const item=wreck(s).contents[0].id;
        tick(s,6.1);
        const crew=s.ships[0];
        assert.equal(crew.role,'miner');
        assert.ok(distanceSq(crew.position,s.save.player.position)>1500**2);
        place(s,55);scan(s);
        if (result==='player') {
            place(s);updateCombatLoot(s);
            assert.equal(s.save.player.inventory.items[item].location.kind,'cargo');
        }
        if (result==='split') hold(s,'split');
        if (result==='driven-off') for (const h of s.ships) h.fleeing=true;
        for(let i=0;i<60*50 && !event(s).settled;i++) {
            tick(s,1/60);
            s.updateShips(1/60);
            s.cleanupEntities();
        }
        assert.ok(event(s).settled);
        if (result==='crew') {
            assert.equal(node(s).remaining,0);
            assert.ok(crew.equipmentRecords.some(entry=>entry.item.id===item));
            assert.equal(s.save.player.inventory.items[item],undefined);
        } else if (result==='player') {
            assert.ok(!crew.equipmentRecords.some(entry=>entry.item.id===item));
        } else {
            place(s);updateCombatLoot(s);
            assert.equal(s.save.player.cargo.gold,result==='split'?3:6);
            if(result==='split')assert.equal(crew.cargo.gold,3);
        }
    }
});

test('the assay coordinates survive a long approach and abandoned loot does not suppress patrols',()=>{
    let s=flight('keelworks:outer-ice-belt',55);
    s.startFieldIncident('vein');place(s);tick(s);scan(s);tap(s,'plot');
    const seam=event(s).seam;
    const deposit=miningNodes(s).find(n=>n.id===seam);
    assert.ok(distanceSq(deposit.position,s.save.player.position)>s.playerStats().radarRange**2);
    s.maintainTargetLock();
    assert.equal(s.save.player.currentTargetId,seam);
    assert.ok(s.fieldIncidentBusy());
    s=reload(s);s.maintainTargetLock();
    assert.equal(s.save.player.currentTargetId,seam);
    tick(s,60);
    assert.ok(!s.fieldIncidentBusy());
});

test('the reactor remains an active hazard on the chart after collection and through a reload',()=>{
    let s=flight();
    s.startFieldIncident('reactor');place(s);tick(s);scan(s);
    const id=event(s).id;
    updateCombatLoot(s);
    assert.equal(node(s).remaining,0);
    assert.equal(s.getTargetRef()?.id,id);
    assert.equal(s.fieldIncidentContact()?.id,id);
    s=reload(s);
    assert.equal(s.getTargetRef()?.id,id);
    s.clearTarget();s.selectTarget('wreck',id,'map');
    assert.match(s.fieldIncidentHud(node(s)).info,/Pulse|Schub/);
    place(s,700);
    for(let i=0;i<5;i++)tick(s,9);
    assert.equal(s.fieldIncidentContact(),null);
    assert.notEqual(s.getTargetRef()?.id,id);
});
