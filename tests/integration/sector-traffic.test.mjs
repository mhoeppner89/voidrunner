import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Quaternion,Vector3} from 'three';
import {CAPITAL_HULLS} from '../../src/game/capitalHulls.js';
import {LOCATIONS} from '../../src/game/data.js';
import {SYSTEMS} from '../../src/game/galaxy.js';
import {MARCH_SERVICES} from '../../src/game/marchTrafficData.js';
import {settleUnloadedMarchFreight,stageMarchTraffic,stagesMarchTraffic,tickMarchTraffic} from '../../src/game/marchTraffic.js';
import {npcShipScaleForVariant} from '../../src/game/render.js';
import {hydrateSave} from '../../src/game/save.js';
import {SHIP_COLLIDERS,shipVsStation} from '../../src/game/shipCollision.js';
import {updateShipAI} from '../../src/game/shipAI.js';
import {buildStationCollider} from '../../src/game/stationCollision.js';
import {fieldWorld} from '../helpers/field-world.mjs';
import {session} from '../helpers/session.mjs';
import {stationModel} from '../helpers/station-model.mjs';

function timetable(game,systemId) {
    game.arena = undefined;
    game.stationTrafficVisits ??= new Map();
    game.save.player.systemId = systemId;
    game.save.player.position = [2e6,0,0];
    stageMarchTraffic(game);
    return game.marchTraffic.calls;
}
function visit(game,call) {
    const center = call.berth.gate ?? call.berth.position;
    game.save.player.position = center.map((n,i) => n + [400,150,0][i]);
    game.save.world.time = call.phase + 1;
    game.marchTraffic.next = 0;
    stageMarchTraffic(game);
    return game.ships.find(s => s.schedule?.serviceId === (call.service?.id ?? call.key)
        && s.schedule.direction === (call.reverse ? 'return' : 'outbound'));
}
function flyToTransfer(game,lead) {
    game.tmpCollide ??= new Vector3();
    const port = LOCATIONS[lead.schedule.targetId];
    game.renderer.stationColliders = new Map([[port.id,buildStationCollider(stationModel(port.id),port.position)]]);
    for (let i=0; i<10800 && lead.schedule.phase === 'approach'; i++) {
        game.save.world.time += 1/60;
        updateShipAI(game,lead,1/60);
        game.resolveNpcCollisions(lead);
    }
    assert.equal(lead.schedule.phase,'transfer',port.id);
    assert.equal(lead.combatBumpAt,undefined,port.id);
}
const enabled = MARCH_SERVICES.filter(s => s.itinerary.every(stop => SYSTEMS[stop.systemId]?.trafficModel));

for (const sectorId of new Set(Object.values(SYSTEMS).filter(s => s.trafficModel).map(s => s.sectorId))) {
    test(sectorId + ' fleets use their shipping hull and clear the station throughout the exterior turn', () => {
        const game = session(), found = new Set();
        for (const system of Object.values(SYSTEMS).filter(s => stagesMarchTraffic(s.id) && s.sectorId === sectorId)) {
            const calls = timetable(game,system.id);
            const surfaces = new Map(), checked = new Set();
            for (const call of calls) {
                const id = call.id, port = LOCATIONS[id];
                assert.equal(port.systemId,system.id,id);
                assert.ok(call.berth?.position.every(Number.isFinite),id);
                if (call.service) found.add(call.service.id + '/' + system.id);
                if (port.kind !== 'station' || call.berth.gate) continue;
                // Fighters use the shared patrol approach. Check the actual civilian and capital silhouettes.
                if (call.watch && !call.capital) continue;
                const variant = call.watch ? call.watch.formation[0].hullId : call.service.hullId;
                const shape = variant === 'wayfarer' ? 'kestrel' : variant;
                assert.ok(SHIP_COLLIDERS[shape],shape);
                const key = [id,shape,!!call.watch].join('/');
                if (checked.has(key)) continue;
                checked.add(key);
                if (!surfaces.has(id)) surfaces.set(id,buildStationCollider(stationModel(id),port.position));
                const collider = surfaces.get(id), scale = npcShipScaleForVariant(shape);
                const normal = new Vector3(...call.berth.outward);
                const facing = new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),normal);
                for (const distance of [0,20,80,350,700]) {
                    const pos = new Vector3(...call.berth.position).addScaledVector(normal,distance);
                    for (const angle of [0,Math.PI/2,Math.PI]) {
                        const turn = facing.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),angle));
                        assert.equal(shipVsStation(pos,turn,shape,scale,collider,{}),false,key+' at '+distance);
                    }
                    if (id === 'blackglass') assert.ok(pos.distanceTo(new Vector3(...port.position))
                        > port.radius*.82 + SHIP_COLLIDERS[shape].radius*scale,'Blackglass cliff approach');
                }
            }
            for (const service of enabled.filter(s => s.itinerary.some(stop => stop.systemId === system.id)))
                assert.ok(found.has(service.id + '/' + system.id),service.id + ' at ' + system.name);
        }
    });
}

test('Helios has its original local traffic and its ore convoy appears from Meridian onward', () => {
    const game = fieldWorld(175), serviceId = 'argent-vesper-ore-orders';
    game.arena = undefined;
    game.save.player.systemId = 'helios-verge';
    game.save.player.position = [...LOCATIONS['verge-meridian-point'].position];
    stageMarchTraffic(game);
    assert.equal(game.marchTraffic, undefined);
    assert.ok(game.ships.every(ship => !ship.schedule));
    game.spawnInitialTraffic();
    assert.deepEqual(game.ships.map(ship => ship.role), ['trader', 'patrol', 'miner']);
    settleUnloadedMarchFreight(game);
    assert.ok(game.marchFreightCalendar.every(call => call.systemId !== 'helios-verge'));
    for (const [system,id] of [['meridian','meridian-verge-point'],['argent','foundry-exchange']]) {
        game.ships.length = 0;
        const call = timetable(game,system).find(c => c.service?.id === serviceId && !c.reverse && c.id === id);
        const lead = visit(game,call);
        assert.equal(lead.variant,'aegir-alpha');
        assert.equal(lead.schedule.destinationId,'foundry-exchange');
        assert.deepEqual(game.ships.filter(s => s.convoyLeader === lead).map(s => s.hullId),['lancer','legionary']);
        if (system !== 'argent') continue;
        const market = game.save.world.market[id].ore, before = market.supply;
        const load = lead.cargo.ore;
        flyToTransfer(game,lead);
        assert.equal(market.supply,Math.min(99,before+Math.ceil(load*.8)));
    }
});

test('the Sentinel rotation and Njord sailing each field exactly one real capital with their assigned escorts', () => {
    const game = session(), call = timetable(game,'bulwark').find(c => c.capital && c.watch);
    const cruiser = visit(game,call);
    assert.equal(cruiser.variant,'concord-cruiser');
    assert.equal(cruiser.capitalClass,'cruiser');
    assert.deepEqual(game.ships.filter(s => s.convoyLeader === cruiser).map(s => s.hullId),['blade','blade']);
    assert.ok(call.hull.length >= 1066);
    game.ships.length = 0;
    const convoy = timetable(game,'spindle').find(c => !c.reverse && c.id === 'spindle-spindle-exchange'
        && c.service?.id === 'njord-march-heavy-convoy');
    const lead = visit(game,convoy);
    assert.equal(lead.variant,'drover');
    assert.equal(lead.capitalClass,'corvette');
    assert.ok(lead.capitalMountHull.length);
    assert.deepEqual(game.ships.filter(s => s.convoyLeader === lead).map(s => s.hullId),['lancer','legionary']);
});

test('a distant port in the current system settles a sailing once, even after more than 128 other calls', () => {
    const game = session(), {world} = game.save;
    const call = timetable(game,'serein').find(c => c.service?.id === 'serein-orbital-lift' && c.id === 'glass-wash-clinic' && !c.reverse);
    world.time = call.phase + 1;
    settleUnloadedMarchFreight(game);
    const stock = world.market['glass-wash-clinic'].medicine;
    const after = stock.supply;
    const token = world.marchTrafficCalls.find(id => id.startsWith('serein/serein-orbital-lift/0/'));
    assert.ok(token);
    // Other calls can settle and be saved while the slower vessel is absent.
    for (let i=0;i<160;i++) world.marchTrafficCalls.push('test/service'+i+'/0/1/10');
    const reloaded = session();
    reloaded.save = hydrateSave(JSON.parse(JSON.stringify(game.save)));
    const arrival = timetable(reloaded,'serein').find(c => c.service?.id === 'serein-orbital-lift' && c.id === 'glass-wash-clinic' && !c.reverse);
    assert.equal(visit(reloaded,arrival),undefined);
    settleUnloadedMarchFreight(reloaded);
    assert.equal(reloaded.save.world.market['glass-wash-clinic'].medicine.supply,after);
});

test('the three-sector cold chain keeps its 42 medicine at Weir and unloads it at Shorecall', () => {
    const game = fieldWorld(175);
    const callsAt = (system,port) => timetable(game,system).find(c => c.service?.id === 'reach-medical-cold-chain' && !c.reverse && c.id === port);
    const weir = callsAt('thalassa','weir-exchange');
    const transfer = visit(game,weir);
    assert.equal(transfer.variant,'portunus-alpha');
    assert.equal(transfer.cargo.medicine,42);
    const before = game.save.world.market[weir.id].medicine.supply;
    flyToTransfer(game,transfer);
    assert.equal(transfer.cargo.medicine,42);
    assert.equal(game.save.world.market[weir.id].medicine.supply,before);
    game.save.world.time += 13;
    tickMarchTraffic(game,transfer);
    assert.equal(transfer.schedule.phase,'depart');
    assert.equal(transfer.schedule.destinationId,'shorecall-clinic');
    game.ships.length = 0;
    const final = visit(game,callsAt('vireo','shorecall-clinic'));
    const medicine = game.save.world.market['shorecall-clinic'].medicine, stock = medicine.supply;
    assert.deepEqual(game.ships.filter(s => s.convoyLeader === final).map(s => s.hullId),['lancer','legionary']);
    flyToTransfer(game,final);
    assert.deepEqual(final.cargo,{});
    assert.equal(medicine.supply,Math.min(99,stock+34));
});

test('the Brigid recovery frigate clears Unity Shipworks with its League escorts', () => {
    const game = fieldWorld(175);
    const arrival = timetable(game,'acheron').find(c => c.service?.id === 'brigid-recovery-convoy' && !c.reverse && c.id === 'league-yard');
    const lead = visit(game,arrival);
    assert.equal(lead.variant,'caravan');
    assert.equal(lead.capitalClass,'frigate');
    assert.deepEqual(game.ships.filter(s => s.convoyLeader === lead).map(s => [s.faction,s.hullId]),
        [['alliance','speedster'],['alliance','legionary']]);
    flyToTransfer(game,lead);
});

test('surrendered escorts and seized cargo stay off the later legs of the same sailing', () => {
    const game = session(), serviceId = 'argent-vesper-ore-orders';
    game.hyperdriveInterceptIds = new Set();
    game.chatterOpen = () => false;
    const first = timetable(game,'meridian').find(c => c.service?.id === serviceId && !c.reverse && c.id === 'meridian-verge-point');
    const convoy = visit(game,first);
    const lost = game.ships.find(ship => ship.convoyLeader === convoy && ship.hullId === 'legionary');
    game.surrenderShip(lost,{action:'down'});
    game.ships.length = 0;
    const gate = timetable(game,'meridian').find(c => c.service?.id === serviceId && !c.reverse && c.id === 'meridian--argent-point');
    const arriving = visit(game,gate);
    assert.deepEqual(game.ships.filter(s => s.convoyLeader === arriving).map(s => s.hullId),['lancer']);
    game.surrenderShip(arriving,{action:'down'});
    const stock = game.save.world.market['foundry-exchange'].ore;
    const before = stock.supply;
    game.ships.length = 0;
    const arrival = timetable(game,'argent').find(c => c.service?.id === serviceId && !c.reverse && c.id === 'foundry-exchange');
    assert.equal(visit(game,arrival),undefined);
    game.save.player.position = [2e6,0,0];
    settleUnloadedMarchFreight(game);
    assert.equal(stock.supply,before);
});

test('the Boreal tanker holds its 300 water at Tripoint and supplies Braidwater', () => {
    const game = fieldWorld(175);
    for (const [system,id,delivered] of [['tripoint','handshake-pier',false],['braidwater','braidwater-locks',true]]) {
        game.ships.length = 0;
        const call = timetable(game,system).find(c => c.service?.id === 'survey-and-reach-water' && !c.reverse && c.id === id);
        const tanker = visit(game,call), water = game.save.world.market[id].water, before = water.supply;
        assert.equal(tanker.variant,'ran');
        assert.equal(tanker.cargo.water,300);
        flyToTransfer(game,tanker);
        assert.equal(tanker.cargo.water,delivered ? undefined : 300);
        assert.equal(water.supply,delivered ? 99 : before);
    }
});

test('the Pale neutral courier lands on a Tripoint apron, rests, and clears the door', () => {
    const game = fieldWorld(175);
    const arrival = timetable(game,'tripoint').find(c => c.service?.id === 'pale-neutral-courier' && !c.reverse && c.id === 'tripoint-tripoint-relay');
    const courier = visit(game,arrival);
    assert.equal(courier.variant,'hermod');
    assert.ok(courier.schedule.isPad);
    const port = LOCATIONS[arrival.id];
    game.renderer.stationColliders = new Map([[port.id,buildStationCollider(stationModel(port.id),port.position)]]);
    let parked = false;
    for (let i=0; i<18000 && courier.schedule.phase === 'approach'; i++) {
        game.save.world.time += 1/60;
        updateShipAI(game,courier,1/60);
        game.resolveNpcCollisions(courier);
        parked ||= courier.stationDock?.phase === 'docked';
    }
    assert.ok(parked);
    assert.equal(courier.stationDockCompleted,port.id);
    assert.equal(courier.schedule.phase,'depart');
    assert.equal(courier.combatBumpAt,undefined);
});

test('a dropped Njord pod and its lost machinery stay lost across the gate', () => {
    const game = session(), id = 'njord-march-heavy-convoy';
    const from = timetable(game,'meridian').find(c => c.service?.id === id && !c.reverse && c.id === 'meridian--spindle-point');
    const first = visit(game,from);
    const stock = first.cargo.machinery;
    const pod = CAPITAL_HULLS.drover.mounts.find(m => m.kind === 'pod');
    first.capitalMountHull[pod.index] = 0;
    game.spawnPickup = () => {};
    game.corvetteSubsystemDestroyed(first,pod.index);
    game.checkpointCorvette(first);
    assert.ok(first.cargo.machinery < stock);
    game.ships.length = 0;
    const to = timetable(game,'spindle').find(c => c.service?.id === id && !c.reverse && c.id === 'spindle--meridian-point');
    const next = visit(game,to);
    assert.equal(next.missingPods,first.missingPods);
    assert.equal(next.capitalMountHull[pod.index],0);
    assert.equal(next.cargo.machinery,first.cargo.machinery);
});

test('Redwake ore goes to the Kiln and the independent Blackglass freighter stays above the moon', () => {
    const game = fieldWorld(175);
    for (const [system,id,service,variant,commodity] of [
        ['ember-drift','ember-drift-ember-quarry','coppercut-feedstock','aegir','ore'],
        ['redwake','blackglass','blackglass-civil-trade','portunus','food'],
    ]) {
        game.ships.length = 0;
        const arrival = timetable(game,system).find(c => c.service?.id === service && !c.reverse && c.id === id);
        const lead = visit(game,arrival);
        assert.equal(lead.variant,variant);
        const count = lead.cargo[commodity];
        if (commodity === 'ore') {
            assert.equal(count,145);
            assert.deepEqual(game.ships.filter(s => s.convoyLeader === lead).map(s => s.hullId),['scrapper','demon']);
        }
        const stock = game.save.world.market[id][commodity], before = stock.supply;
        flyToTransfer(game,lead);
        assert.equal(stock.supply,Math.min(99,before+Math.ceil(count*.8)));
    }
});
