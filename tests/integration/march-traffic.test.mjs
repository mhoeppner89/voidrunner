import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOCATIONS } from '../../src/game/data.js';
import { GameSession } from '../../src/game/game.js';
import { settleUnloadedMarchFreight, stageMarchTraffic } from '../../src/game/marchTraffic.js';
import { updateShipAI } from '../../src/game/shipAI.js';
import { buildStationCollider } from '../../src/game/stationCollision.js';
import { getTransferApproach } from '../../src/game/transferBerths.js';
import { fieldWorld } from '../helpers/field-world.mjs';
import { session } from '../helpers/session.mjs';
import { stationModel } from '../helpers/station-model.mjs';

const port = LOCATIONS['weir-exchange'];

test('a Mirror Basin tanker flies to its exterior coupling and unloads the authored 35 water', () => {
    const game = fieldWorld(175);
    game.arena = undefined;
    game.save.player.systemId = port.systemId;
    game.activeInstanceId = port.id;
    game.activeDockObstacle = GameSession.prototype.activeDockObstacle;
    game.renderer.stationColliders = new Map([[port.id, buildStationCollider(stationModel(port.id),port.position)]]);
    const berth = getTransferApproach(port,'tanker',120);
    game.save.player.position = berth.position.map((n,i) => n + [450,250,-200][i]);
    game.save.world.time = 150;
    game.spawnInitialTraffic();

    const tanker = game.ships.find(ship => ship.schedule?.serviceId === 'mirror-basin-shuttles');
    assert.equal(tanker.variant,'ran-alpha');
    assert.equal(tanker.schedule.phase,'approach');
    assert.deepEqual(tanker.cargo,{water:35});
    assert.ok(game.ships.some(ship => ship.convoyLeader === tanker && ship.hullId === 'lancer'));
    const item = game.save.world.market[port.id].water;
    const {supply,lastPrice} = item, hull = tanker.hull;
    for (let step=0; step<3600 && tanker.schedule.phase === 'approach'; step++) {
        game.save.world.time += 1/60;
        updateShipAI(game,tanker,1/60);
        game.resolveNpcCollisions(tanker);
    }
    assert.equal(tanker.schedule.phase,'transfer');
    assert.equal(tanker.hull,hull);
    assert.equal(tanker.stationDock,undefined);
    assert.deepEqual(tanker.cargo,{});
    assert.equal(item.supply,Math.min(99,supply+28));
    assert.ok(item.lastPrice < lastPrice);
    assert.ok(game.save.world.marchTrafficCalls.includes(tanker.schedule.token));
});

test('an unloaded delivery changes stock once and cannot be repeated by entering its approach', () => {
    const game = session(), world = game.save.world;
    game.arena = undefined;
    game.save.player.systemId = 'meridian';
    world.time = 0;
    settleUnloadedMarchFreight(game);
    const call = game.marchFreightCalendar.find(call => call.targetId === port.id && call.cargo.water);
    const item = world.market[port.id].water, before = item.supply;
    world.time = call.phase + call.period + 10;
    settleUnloadedMarchFreight(game);
    assert.equal(item.supply, Math.min(99,before+28));
    const completed = world.marchTrafficCalls.find(key => key.startsWith('thalassa/mirror-basin-shuttles/0/'));
    assert.ok(completed);
    settleUnloadedMarchFreight(game);
    assert.equal(item.supply,Math.min(99,before+28));
    assert.equal(game.ships.length,0);

    game.save.player.systemId = port.systemId;
    game.save.player.position = getTransferApproach(port,'tanker',120).position;
    stageMarchTraffic(game);
    assert.ok(game.ships.some(ship => ship.schedule));
    assert.ok(game.ships.every(ship => ship.schedule?.token !== completed));
});
