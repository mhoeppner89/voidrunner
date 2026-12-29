import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Quaternion,Vector3} from 'three';
import {CAPITAL_HULLS} from '../../src/game/capitalHulls.js';
import {LOCATIONS} from '../../src/game/data.js';
import {planRoute,SYSTEMS} from '../../src/game/galaxy.js';
import {MARCH_SERVICES,MARCH_TRAFFIC_SYSTEMS} from '../../src/game/marchTrafficData.js';
import {makeTimetable,settleUnloadedMarchFreight,stageMarchTraffic,stagesMarchTraffic,tickMarchTraffic,transferReleaseDistance} from '../../src/game/marchTraffic.js';
import {npcShipScaleForVariant} from '../../src/game/render.js';
import {hydrateSave} from '../../src/game/save.js';
import {startTutorialCampaign} from '../../src/game/tutorialCampaign.js';
import {SHIP_COLLIDERS,shipVsStation} from '../../src/game/shipCollision.js';
import {updateShipAI} from '../../src/game/shipAI.js';
import {buildStationCollider} from '../../src/game/stationCollision.js';
import {fieldWorld} from '../helpers/field-world.mjs';
import {session} from '../helpers/session.mjs';
import {stationModel,modelGeometry} from '../helpers/station-model.mjs';
import {createTransferFixtures} from '../../src/game/transferModels.js';

const fittings=modelGeometry('assets/models/props/transfer-berths.glb');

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
                if (!surfaces.has(id)) {
                    const station=stationModel(id);
                    station.add(createTransferFixtures(port,fittings,undefined,station));
                    surfaces.set(id,buildStationCollider(station,port.position));
                }
                const collider = surfaces.get(id), scale = npcShipScaleForVariant(shape);
                const normal = new Vector3(...call.berth.outward);
                const facing = new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),normal);
                // Fly the real slide along berth +Z in both directions. The
                // controller releases the bow only once the ship is clear.
                const slide=call.berth.facing && new Quaternion(...call.berth.facing);
                const release=slide ? transferReleaseDistance(call.hull) : 0;
                for (const distance of [0,3,10,20,40,80,release,350,700]) {
                    const pos = new Vector3(...call.berth.position).addScaledVector(normal,distance);
                    if(slide)assert.equal(shipVsStation(pos,slide,shape,scale,collider,{}),false,key+' broadside at '+distance);
                    if(distance>=release)for (const angle of [0,Math.PI/2,Math.PI]) {
                        const turn = facing.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),angle));
                        assert.equal(shipVsStation(pos,turn,shape,scale,collider,{}),false,key+' turn at '+distance);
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

test('every non-pad berth has a repeatable, matching civilian call in the live timetable', () => {
    let count = 0;
    for (const system of Object.keys(MARCH_TRAFFIC_SYSTEMS)) {
        const calls = makeTimetable(system,718);
        const plan = list => list.map(c => [c.slot,c.service?.id,c.incoming,c.phase,c.period]);
        assert.deepEqual(plan(calls),plan(makeTimetable(system,718)),system);
        for (const port of Object.values(LOCATIONS).filter(p => p.systemId === system && p.berthClasses)) {
            for (const type of port.berthClasses) {
                if (type === 'pad') continue;
                const slot = port.id + '/' + type;
                const matches = calls.filter(c => c.service && c.slot === slot);
                assert.ok(matches.length,slot);
                for (const call of matches) {
                    assert.equal(call.hull.berthClass,type,slot);
                    assert.equal(call.berth.type,type,slot);
                    assert.ok(call.berth.facing.every(Number.isFinite),slot);
                }
                count++;
            }
        }
    }
    assert.equal(count,157);
});

test('Verge ferries and the Bastion tender take a local slot outside the tutorial', () => {
    for (const [id,type] of [['helix','passenger'],['azure','passenger'],['rook','capital']]) {
        const game = fieldWorld(718), slot = id + '/' + type;
        game.arena = undefined;
        const call = makeTimetable('helios-verge',718).find(c => c.slot === slot && c.incoming);
        game.save.world.time = call.phase + 1;
        game.save.player.position = call.berth.position.map((n,i) => n + [400,150,0][i]);
        for (let i=0; i<5; i++) game.updateStationTraffic();
        const visits = game.ships.filter(s => s.schedule?.slot === slot);
        assert.equal(visits.length,1,slot);
        assert.equal(visits[0].variant,call.service.hullId);
        assert.ok(game.ships.filter(s => s.stationTraffic === id).length <= 3);
        if (LOCATIONS[id].kind === 'station') flyToTransfer(game,visits[0]);
    }
});

test('the guided prologue keeps Helix lanes free of scheduled ferries', () => {
    const game = fieldWorld(718);
    game.arena = undefined;
    startTutorialCampaign(game.save);
    const call = makeTimetable('helios-verge',718).find(c => c.slot === 'helix/passenger' && c.incoming);
    game.save.world.time = call.phase + 1;
    game.save.player.position = call.berth.position.map((n,i) => n + [400,150,0][i]);
    game.updateStationTraffic();
    assert.ok(game.ships.length && game.ships.every(s => !s.schedule));
});

test('a scheduled Brigid waits for combat room and misses an expired rotation', () => {
    const game = session(), call = timetable(game,'watchfire').find(c => c.slot === 'reserve-collar/capital' && c.incoming);
    game.marchTraffic.calls = [call];
    for (let i=0; i<19; i++) game.spawnShip('patrol',[100000+i*300,0,0]);
    assert.equal(visit(game,call),undefined);
    game.ships.pop();
    game.save.world.time = call.phase + 151;
    stageMarchTraffic(game);
    assert.ok(!game.ships.some(s => s.schedule?.slot === call.slot));
    game.save.world.time = call.phase + call.period + 1;
    stageMarchTraffic(game);
    assert.ok(game.ships.some(s => s.schedule?.slot === call.slot));
});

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
    assert.ok(game.marchFreightCalendar.some(call => call.systemId === 'helios-verge' && call.targetId === 'helix' && call.name === 'freeport-freight' && call.reverse && call.cargo.food > 0));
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

test('lost escorts and fleeing traders stay off the later legs of the same sailing', () => {
    const game = session(), serviceId = 'argent-vesper-ore-orders';
    game.hyperdriveInterceptIds = new Set();
    game.chatterOpen = () => false;
    const first = timetable(game,'meridian').find(c => c.service?.id === serviceId && !c.reverse && c.id === 'meridian-verge-point');
    const convoy = visit(game,first);
    const lost = game.ships.find(ship => ship.convoyLeader === convoy && ship.hullId === 'legionary');
    game.persistSave=()=>{};
    game.ejectPilot(lost,'pirate');
    game.ships.length = 0;
    const gate = timetable(game,'meridian').find(c => c.service?.id === serviceId && !c.reverse && c.id === 'meridian--argent-point');
    const arriving = visit(game,gate);
    assert.deepEqual(game.ships.filter(s => s.convoyLeader === arriving).map(s => s.hullId),['lancer']);
    game.surrenderShip(arriving,{action:'flee'});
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
    game.corvetteSubsystemDestroyed(first,pod.index);
    assert.equal(game.pickups.find(p => p.commodity === 'machinery').amount, stock - first.cargo.machinery);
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

test('every scheduled approach and departure stays above all local planets with hull clearance', () => {
    const game = session();
    for (const system of Object.values(SYSTEMS).filter(s => stagesMarchTraffic(s.id))) {
        const planets = Object.values(LOCATIONS).filter(p => p.systemId === system.id && p.kind === 'planet' && !p.surfaceHostId);
        for (const call of timetable(game,system.id)) {
            const start = new Vector3(...(call.berth.gate ?? call.berth.position));
            const direction = new Vector3(...call.berth.outward);
            for (const planet of planets) {
                const relative = start.clone().sub(new Vector3(...planet.position));
                const t = Math.max(0,Math.min(2600,-relative.dot(direction)));
                const clearance = relative.addScaledVector(direction,t).length() - planet.radius;
                assert.ok(clearance >= call.hull.length / 2, system.id+' '+call.id+' '+planet.id+' '+clearance);
            }
        }
    }
});

test('a patrol recovering a lost sweep destination resumes its own route', () => {
    const s=session(),ship={schedule:{phase:'sweep',exit:[1200,0,0],berth:{position:[50,0,0]},visitUntil:Infinity},position:[600,0,0]};
    tickMarchTraffic(s,ship);
    assert.equal(ship.destination,ship.schedule.berth.position);
});

test('each market has a scheduled consignment and every contract port is unique and served', async () => {
    const {MARKET_LOCATION_IDS,DOCK_LOCATION_IDS}=await import('../../src/game/data.js');
    const {careerPortId}=await import('../../src/game/sectorLocations.js');
    const {DE_CATALOG}=await import('../../src/game/i18n-de.js');
    const {generateMissionOffers}=await import('../../src/game/missions.js');
    const names=DOCK_LOCATION_IDS.map(id=>LOCATIONS[id].name);
    assert.equal(new Set(names).size,names.length);
    const served=new Set(MARCH_SERVICES.flatMap(s=>s.itinerary.map(stop=>careerPortId(stop.portId))));
    const game=session();
    settleUnloadedMarchFreight(game);
    for(const id of MARKET_LOCATION_IDS) assert.ok(game.marchFreightCalendar.some(call=>call.targetId===id),id);
    for(const id of DOCK_LOCATION_IDS) {
        assert.ok(served.has(id),id);
        for(const offer of generateMissionOffers(id,game.save)) {
            for(const target of [offer.destination,offer.targetZone].filter(Boolean)) {
                const route = planRoute(LOCATIONS[id].systemId,LOCATIONS[target].systemId);
                assert.ok(route.ok,target);
                if(LOCATIONS[target].dockRadius) assert.ok(served.has(target),target);
                if (route.hops && offer.deadline != null)
                    assert.ok(offer.deadline - game.save.world.time >= 90 * route.hops + 50,offer.id);
            }
        }
    }
    for(const service of MARCH_SERVICES) for(const item of [...service.outbound,...service.backhaul])
        if(item.manifest) assert.ok(DE_CATALOG[item.manifest],item.manifest);
});

test('a failed flight update removes only the faulty ship and logs it once', t => {
    const game = session();
    const faulty = {id:'faulty',hull:10}, healthy = {id:'healthy',hull:10};
    game.ships = [faulty, healthy];
    const log = t.mock.method(console, 'error', () => {});
    let updates = 0;
    game.updateShip = ship => {
        if (ship === faulty) throw Error('invalid flight state');
        updates++;
    };
    game.updateShips(1/60);
    game.updateShips(1/60);
    assert.ok(faulty.hull <= 0);
    assert.equal(healthy.hull, 10);
    assert.equal(updates, 2);
    assert.equal(log.mock.calls.length, 1);
});

test('a missing station collider retries on a clock and never on every step', () => {
    const game = session();
    const port = LOCATIONS['march-crosswind-exchange'];
    let requests = 0;
    game.stationTrafficVisits = new Map();
    game.renderer = {stationColliders:new Map(), ensureStationModels:() => { requests++; }};
    for (let i = 0; i < 60; i++) {
        game.updateTemplateTraffic(port, 2768);
        game.save.world.time += 1/60;
    }
    assert.equal(requests, 1);
    game.save.world.time += 15;
    game.updateTemplateTraffic(port, 2768);
    assert.equal(requests, 2);
});

test('local site jobs settle once on patrol arrival and on a selected survey scan', async () => {
    const {acceptMission,completeSiteWork} = await import('../../src/game/missions.js');
    const game = session(), save = game.save;
    const port = 'march-needlepoint-relay';
    game.ui.showToast = () => {};
    game.persistSave = () => {};
    game.audio.play = () => {};
    save.player.systemId = LOCATIONS[port].systemId;
    save.player.dockedAt = port;
    for (const kind of ['patrol','survey']) {
        const offer = save.world.offers[port].find(entry => entry.kind === kind);
        const credits = save.player.credits;
        assert.ok(acceptMission(save,port,offer.id).ok);
        const site = LOCATIONS[offer.destination];
        assert.equal(site.systemId,save.player.systemId);
        save.player.position = site.position.map(n => n + 10000);
        if (kind === 'patrol') assert.deepEqual(completeSiteWork(save,kind),[]);
        else {
            game.getTargetRef = () => ({kind:'location', id:site.id});
            game.autoScanTarget();
            assert.ok(save.activeMissions.some(m => m.id === offer.id));
        }
        save.player.position = [...site.position];
        if (kind === 'patrol') {
            assert.equal(completeSiteWork(save,kind).length,1);
            assert.deepEqual(completeSiteWork(save,kind),[]);
        } else game.autoScanTarget();
        assert.equal(save.player.credits,credits + offer.reward);
        assert.ok(save.world.completedMissionIds.includes(offer.id));
    }
});

test('a failed local spawn rolls back and later traffic can use the same port', t => {
    const game = session();
    game.activeFrigateEncounterNearby = () => false;
    game.currentDockLocationIds = () => ['helix'];
    game.save.player.position = [...LOCATIONS.helix.position];
    const log = t.mock.method(console,'error',() => {});
    let calls = 0;
    game.stageLocalPortTraffic = () => {
        game.ships.push({id:'local',hull:1});
        if (++calls < 3) throw Error('invalid spawn');
    };
    for (let i=0;i<60;i++) game.updateStationTraffic();
    assert.equal(calls,1);
    assert.equal(game.ships.length,0);
    game.save.world.time += 21;
    game.updateStationTraffic();
    assert.equal(game.ships.length,0);
    game.save.world.time += 21;
    game.updateStationTraffic();
    assert.equal(game.ships.length,1);
    assert.equal(log.mock.calls.length,1);
});

for (const [port,seed,first] of [
    ['helix',718,'jackal'], ['helix',1,'theia-alpha'], ['rook',3,'caravan'],
    ['helix',3463409564,'drover'], ['cairn',130,'drover'], ['cairn',281,'kestrel'],
]) test(`departure preview matches the next three traffic ticks without spawning ships (${port} ${seed})`, t => {
    const makeSession = () => {
        const game = session();
        game.arena = undefined;
        game.save.world.seed = seed;
        game.save.player.position = [...LOCATIONS[port].position];
        game.stationTrafficCounter = 0;
        game.currentDockLocationIds = () => [port];
        return game;
    };
    const game = makeSession(), control = makeSession();
    const before = JSON.stringify(game.save);
    const predicted = game.departureTrafficHulls(LOCATIONS[port]);
    assert.equal(predicted[0].variant,first);
    assert.deepEqual(game.departureTrafficHulls(LOCATIONS[port]),predicted);
    assert.equal(JSON.stringify(game.save),before);
    assert.equal(game.marchTraffic,undefined);
    assert.equal(game.entityCounter, 0);
    assert.equal(game.stationTrafficCounter, 0);
    assert.equal(game.ships.length, 0);
    // Equipment serials are intentionally unique, even for an identical world seed.
    let serial = 0;
    t.mock.method(globalThis.crypto, 'randomUUID', () => String(++serial));
    for (let i=0; i<3; i++) {
        game.save.world.time+=1/60;
        control.save.world.time+=1/60;
        const tickStart = serial;
        game.updateStationTraffic();
        serial = tickStart;
        control.updateStationTraffic();
    }
    assert.deepEqual(game.ships.map(({variant,role,faction,hostile})=>({variant,role,faction,hostile})), predicted);
    assert.deepEqual(JSON.parse(JSON.stringify(game.ships)), JSON.parse(JSON.stringify(control.ships)));
    assert.deepEqual(game.ships.map(s=>s.aiRng()), control.ships.map(s=>s.aiRng()));
});
