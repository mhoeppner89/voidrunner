import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3, Quaternion} from 'three';
import {LOCATIONS, hyperdriveArrivalRadius, locationIdsForSystem} from '../../src/game/data.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {locationTargetable, resolveLocationId} from '../../src/game/locationTargets.js';
import {makeTimetable, stageMarchTraffic} from '../../src/game/marchTraffic.js';
import {getTransferApproach} from '../../src/game/transferBerths.js';
import {createSmuggleTask, updateShipAI} from '../../src/game/shipAI.js';
import {career} from '../helpers/crew.mjs';

const pads = Object.values(LOCATIONS).filter(p => p.surfaceHostId);
const vector = tuple => new Vector3(...tuple);
const forward = p => new Vector3(0,0,-1).applyQuaternion(new Quaternion(...p.rotation));
const step = 1/60;
function pilot(port) {
    const s = career(createNewSave(718,{tutorial:false}));
    Object.assign(s.save.player,{dockedAt:undefined,systemId:port.systemId,navTargetId:port.id,
        position:port.surfaceArrival.slice(),throttle:0});
    s.combatEncounterScale = () => 0;
    return s;
}

test('the globe resolves to the planned or contracted Siltbank pad, then the closest pad', () => {
    const body = LOCATIONS['siltbank:siltbank'], [colony, workshop] = body.surfaceLandingPortIds;
    const s = pilot(LOCATIONS[workshop]), {player,world} = s.save;
    const pick = expected => {
        s.selectPickedTarget({kind:'location',id:body.id});
        assert.equal(player.currentTargetId,expected);
        assert.equal(player.navTargetId,expected);
        assert.deepEqual(s.getTargetRef().position,LOCATIONS[expected].position);
    };
    player.navTargetId = colony; // the default alone is not a plan
    pick(workshop);
    s.save.activeMissions.push({kind:'delivery',destination:colony,status:'active'});
    pick(colony);
    world.plannedDestinationId = workshop;
    pick(workshop);
    for (const id of [colony,workshop]) {
        s.selectTarget('location',id,'map');
        assert.equal(player.navTargetId,id);
        assert.equal(player.currentTargetId,id);
    }
    const ids = s.targetCandidates().map(c=>c.id);
    for (const id of [colony,workshop]) assert.equal(ids.filter(key=>key===id).length,1);
    assert.ok(!ids.includes(body.id));
    s.save.activeMissions.length = 0;
    player.position = LOCATIONS[colony].surfaceArrival.slice();
    pick(colony);
    const cycled = new Set();
    for (let i=0;i<ids.length;i++) {
        s.cycleTarget();
        cycled.add(player.currentTargetId);
        assert.equal(player.currentTargetId,player.navTargetId);
    }
    assert.ok(cycled.has(colony) && cycled.has(workshop));
});

test('surface ports share the landing scale of inhabited planets and have clear orbital lifts', () => {
    assert.equal(pads.length,6);
    for (const port of pads) {
        const host = LOCATIONS[port.surfaceHostId], normal = vector(port.surfaceNormal);
        const point = vector(port.position);
        assert.ok(Math.abs(point.distanceTo(vector(host.position))-host.radius)<1e-8,port.id);
        assert.ok(Math.abs(normal.length()-1)<1e-10);
        assert.equal(port.dockRadius,Math.round(host.radius*.30));
        for (const id of host.surfaceLandingPortIds) if (id!==port.id)
            assert.ok(point.distanceTo(vector(LOCATIONS[id].position)) > port.dockRadius + LOCATIONS[id].dockRadius);
        for (const type of port.berthClasses) {
            const berth = getTransferApproach(port,type,30);
            if (type==='pad') {
                assert.deepEqual(berth.fixture,port.position);
                continue;
            }
            const offset = vector(berth.fixture).sub(point);
            assert.ok(offset.length()>port.dockRadius);
            assert.ok(offset.clone().cross(normal).length()>=899.99);
            assert.ok(vector(berth.fixture).distanceTo(vector(port.surfaceArrival))>1000);
            assert.ok(vector(berth.outward).dot(offset)>0);
        }
    }
});

for (const port of pads) test(port.id + ' drops facing the pad, lands with a lock and launches outward', async () => {
    const s = pilot(port), p = s.save.player, host = LOCATIONS[port.surfaceHostId];
    const pad = vector(port.position), normal = vector(port.surfaceNormal);
    assert.ok(locationTargetable(host,s.save));
    assert.equal(resolveLocationId(host.id,s.save),port.id);
    s.selectTarget('location',host.id,'map');
    assert.equal(p.currentTargetId,port.id);
    assert.equal(p.navTargetId,port.id);
    // Fly an oblique route, including the far-side Crosswind leg to Siltbank.
    const gate = locationIdsForSystem(port.systemId).map(id=>LOCATIONS[id])
        .find(l=>l.kind==='jump-point'&&!l.discoveryRouteId);
    const start = vector(gate.position);
    start.addScaledVector(start.clone().normalize(),-1500);
    p.position = start.toArray();
    p.rotation = new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),pad.clone().sub(start).normalize()).toArray();
    s.updateActiveInstance(true);
    s.toggleHyperdrive();
    assert.ok(s.autopilot,s.hyperdriveStatus);
    s.hyperdriveEncounterAt = s.distressPickupAt = null;
    for (let i=0;i<1200 && s.autopilot;i++) {
        s.updateSimulation(step,{});
        assert.ok(vector(p.position).distanceTo(vector(host.position))>host.radius);
    }
    assert.equal(s.hyperdriveFx,'drop');
    assert.equal(hyperdriveArrivalRadius(port),port.dockRadius+900);
    assert.ok(vector(p.position).distanceTo(pad.clone().addScaledVector(normal,port.dockRadius+908))<1e-7);
    assert.ok(forward(p).dot(normal)<-.999999);
    assert.equal(s.dockCandidate(),undefined);
    const contacts = s.radarContacts().filter(c=>c.type==='location');
    assert.ok(contacts.some(c=>c.id===port.id && c.selected && c.y<0 && Math.abs(c.x)<1e-6));
    assert.ok(!contacts.some(c=>c.id===host.id));
    s.clearTarget();
    let ticks=0;
    while (!s.dockCandidate() && ticks++<1200) {
        const brake = vector(p.position).distanceTo(pad)-port.dockRadius<115;
        s.updateSimulation(step,{throttleSet:brake ? .2 : 1,afterburner:!brake && Math.hypot(...p.velocity)>44});
    }
    assert.equal(s.dockCandidate(),port.id);
    assert.equal(p.dockedAt,undefined);
    assert.equal(p.navTargetId,port.id);
    s.selectTarget('location',port.id,'map');
    p.velocity = [16,0,0];
    s.autoDockCheck();
    assert.equal(p.dockedAt,undefined);
    p.velocity.fill(0);
    s.autoDockCheck();
    assert.equal(p.dockedAt,port.id);
    assert.deepEqual(p.position,port.position);
    await s.launch();
    assert.ok(vector(p.position).distanceTo(pad.clone().addScaledVector(normal,port.dockRadius+8))<1e-7);
    assert.ok(forward(p).dot(normal)>.999999);
    assert.ok(LOCATIONS[p.navTargetId]);
    assert.notEqual(p.currentTargetId,port.id);
});

test('legacy saves anchor docked ships, retain real flight coordinates and rebind old globe locks', () => {
    const save = createNewSave(718,{tutorial:false}), id='tideglass-cooperative';
    const old = [130000,21200,91000], port = LOCATIONS[id];
    Object.assign(save.player,{systemId:port.systemId,position:old,dockedAt:id,lastDockedAt:id,navTargetId:id,currentTargetId:id});
    const dock = hydrateSave(save);
    assert.deepEqual(dock.player.position,port.position);
    assert.equal(dock.player.dockedAt,id);
    assert.equal(dock.player.navTargetId,id);
    assert.notEqual(dock.player.position,port.position);
    delete save.player.dockedAt;
    for (const target of [id,port.surfaceHostId]) {
        save.player.currentTargetId = save.player.navTargetId = target;
        const {player} = hydrateSave(save);
        assert.deepEqual(player.position,old);
        assert.equal(player.currentTargetId,id);
        assert.equal(player.navTargetId,id);
    }
    delete save.player.currentTargetId;
    Object.assign(save.world,{plannedSystemId:'siltbank',plannedDestinationId:'netloft-workshop'});
    const restored = hydrateSave(save);
    assert.equal(restored.player.currentTargetId,undefined);
    assert.equal(restored.world.plannedDestinationId,'netloft-workshop');
});

test('independent traffic uses hull clearance above the pad and holds still during unloading', () => {
    const port = LOCATIONS['siltbank-colony'], s = pilot(port);
    s.updateActiveInstance(true);
    const start = vector(port.position).addScaledVector(vector(port.surfaceNormal),150);
    const ship = s.spawnShip('trader',start.toArray(),undefined,undefined,undefined,{hullId:'wayfarer'});
    ship.rotation = new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),vector(port.surfaceNormal).negate()).toArray();
    ship.task = createSmuggleTask(ship,s,port.id);
    const point = getTransferApproach(port,'pad',s.npcHullExtents(ship)[2]*2).position;
    assert.deepEqual(ship.destination,point);
    const fly = () => {
        s.save.world.time+=step;
        updateShipAI(s,ship,step);
        s.resolveNpcCollisions(ship);
        assert.equal(ship.combatBumpAt,undefined);
    };
    for(let i=0;i<1800 && ship.task.phase==='leg';i++) fly();
    assert.equal(ship.task.phase,'dwell');
    for(let i=0;i<60;i++) fly();
    assert.deepEqual(ship.position,point);
    assert.deepEqual(ship.velocity,[0,0,0]);
});

test('the Boreal courier settles over the actual pad and flies back out without terrain contact', () => {
    const port = LOCATIONS['boreal-boreal'], s = pilot(port), {world, player} = s.save;
    const call = makeTimetable(port.systemId,world.seed).find(c=>c.id===port.id && c.incoming);
    player.position = vector(port.position).addScaledVector(vector(port.surfaceNormal),700).add(new Vector3(750,0,0)).toArray();
    s.updateActiveInstance(true);
    world.time = call.phase+.01;
    stageMarchTraffic(s);
    const ship = s.ships.find(h=>h.schedule?.phase==='approach' && h.schedule.targetId===port.id);
    assert.ok(ship);
    const fly = () => {
        world.time+=step;
        updateShipAI(s,ship,step);
        s.resolveNpcCollisions(ship);
        assert.equal(ship.combatBumpAt,undefined);
    };
    for(let i=0;i<3000 && ship.schedule.phase==='approach';i++) fly();
    assert.equal(ship.schedule.phase,'transfer');
    assert.deepEqual(ship.position,call.berth.position);
    assert.deepEqual(ship.velocity,[0,0,0]);
    assert.ok(vector(ship.position).distanceTo(vector(port.position))<16);
    for(let i=0;i<1200;i++) fly();
    assert.equal(ship.schedule.phase,'depart');
    assert.ok(vector(ship.position).distanceTo(vector(port.position))>150);
});
