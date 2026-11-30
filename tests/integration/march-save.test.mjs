import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOCATIONS } from '../../src/game/data.js';
import { getRoute, planRoute } from '../../src/game/galaxy.js';
import { createEquipmentRecord } from '../../src/game/equipmentInventory.js';
import { createNewSave, hydrateSave } from '../../src/game/save.js';

test('March saves keep the charted passage and resume transit only for a valid route', () => {
    const route = getRoute('siltbank--kestrel-gap');
    const save = createNewSave(512);
    const origin = route.toLocationId;
    const destination = route.fromLocationId;
    save.player.systemId = route.toSystemId;
    save.player.dockedAt = undefined;
    save.player.lastDockedAt = 'kestrel-shelter';
    save.player.navTargetId = origin;
    save.player.currentTargetId = origin;
    save.player.position = [...LOCATIONS[origin].position];
    const transit = {
        routeId: route.id,
        fromSystemId: route.toSystemId,
        fromLocationId: origin,
        toSystemId: route.fromSystemId,
        toLocationId: destination,
        startedAt: 6,
        completeAt: 8,
        returnThrottle: 0,
    };
    save.world.pendingJump = transit;
    const hidden = hydrateSave(save);
    assert.equal(hidden.world.pendingJump, null);
    assert.equal(hidden.player.currentTargetId, undefined);
    assert.notEqual(hidden.player.navTargetId, origin);
    assert.equal(planRoute(hidden.player.systemId, route.fromSystemId).hops, 2);

    save.world.scannedNodes = ['kestrel-gap:distress-relay-1', 'kestrel-gap:distress-relay-2'];
    save.world.discoveredRouteIds = [route.id, route.id, 'verge-meridian', 'unknown-route'];
    save.world.marchTrafficCalls = ['thalassa/mirror-basin-shuttles/1/0/3'];
    const charted = hydrateSave(save);
    assert.deepEqual(charted.world.discoveredRouteIds, [route.id]);
    assert.deepEqual(charted.world.scannedNodes, save.world.scannedNodes);
    assert.deepEqual(charted.world.marchTrafficCalls, save.world.marchTrafficCalls);
    assert.deepEqual(charted.world.pendingJump, transit);
    assert.equal(charted.player.navTargetId, origin);
    assert.equal(charted.player.currentTargetId, origin);
    assert.equal(planRoute(charted.player.systemId, route.fromSystemId, charted.world).hops, 1);

    save.world.pendingJump = { ...transit, toLocationId: 'siltbank-colony' };
    assert.equal(hydrateSave(save).world.pendingJump, null);
});

test('prototype port saves preserve docked ships, lockers, contracts and the planned destination', () => {
    const save = createNewSave(512, { tutorial: false });
    save.version = 21;
    save.player.dockedAt = save.player.lastDockedAt = 'crosswind-exchange';
    save.player.ownedShips.push('scrapper');
    save.player.storedShips.scrapper = {locationId: 'crosswind-exchange'};
    const item = createEquipmentRecord('pulse-cannon', {location: {kind: 'station', stationId: 'cipher-relay'}});
    save.player.inventory = {version: 1, items: {[item.id]: item}};
    save.activeMissions = [{id: 'demo-courier', kind: 'transport', origin: 'crosswind-exchange', destination: 'cipher-relay'}];
    save.world.plannedDestinationId = 'cipher-relay';
    save.world.plannedSystemId = 'helios-verge';
    save.world.scannedNodes = ['helios-verge:tug-itinerary'];
    save.world.discoveredRouteIds = ['helios-verge--keelward'];

    const resumed = hydrateSave(save);
    assert.equal(resumed.player.systemId, 'crosswind');
    assert.equal(resumed.player.dockedAt, 'march-crosswind-exchange');
    assert.deepEqual(resumed.player.position, LOCATIONS['march-crosswind-exchange'].position);
    assert.equal(resumed.player.storedShips.scrapper.locationId, 'march-crosswind-exchange');
    assert.equal(resumed.player.inventory.items[item.id].location.stationId, 'march-cipher-relay');
    assert.deepEqual(resumed.activeMissions[0], {
        id: 'demo-courier', kind: 'transport', origin: 'march-crosswind-exchange', destination: 'march-cipher-relay',
    });
    assert.equal(resumed.world.plannedDestinationId, 'march-cipher-relay');
    assert.equal(resumed.world.plannedSystemId, 'latchkey');
    assert.deepEqual(resumed.world.scannedNodes, ['mourning-line']);
    assert.deepEqual(resumed.world.discoveredRouteIds, ['helios-verge--keelward']);
    assert.equal(save.player.dockedAt, 'crosswind-exchange');
});

test('pilots still in the prologue resume at Helix, and flights keep their position', () => {
    const save = createNewSave(512, { tutorial: true });
    save.version = 21;
    save.player.dockedAt = save.player.lastDockedAt = 'crosswind-exchange';
    const docked = hydrateSave(save);
    assert.equal(docked.player.dockedAt, 'helix');
    assert.equal(docked.player.systemId, 'helios-verge');
    save.player.dockedAt = undefined;
    save.player.position = [-19900, 21200, 48000];
    const flying = hydrateSave(save);
    assert.equal(flying.player.dockedAt, undefined);
    assert.equal(flying.player.lastDockedAt, 'helix');
    assert.deepEqual(flying.player.position, save.player.position);
});
