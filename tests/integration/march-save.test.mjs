import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOCATIONS } from '../../src/game/data.js';
import { getRoute, planRoute } from '../../src/game/galaxy.js';

import { createNewSave, hydrateSave, loadGame, SAVE_KEY, SETTINGS_KEY } from '../../src/game/save.js';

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

test('pre-frontier docked and airborne saves start over and preserve global records', t => {
    const store = new Map([['voidrunner-arena-record-v1','earned']]);
    const previous = globalThis.window;
    globalThis.window = {localStorage:{getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)}};
    try {
        for (const dockedAt of ['crosswind-exchange',undefined]) {
            const save = createNewSave(512);
            save.version=21;
            save.player.dockedAt=dockedAt;
            store.set(SAVE_KEY,JSON.stringify(save));
            let retired=false;
            assert.equal(loadGame(()=>{retired=true;}),undefined);
            assert.equal(retired,true);
            // The notice and new-career prompt show once, not on every start.
            assert.equal(store.has(SAVE_KEY),false);
            retired=false;
            assert.equal(loadGame(()=>{retired=true;}),undefined);
            assert.equal(retired,false);
            assert.equal(JSON.parse(store.get(SETTINGS_KEY)).music,save.settings.music);
            assert.equal(store.get('voidrunner-arena-record-v1'),'earned');
        }
        for (const tutorial of [true,false]) assert.equal(createNewSave(512,{tutorial}).player.credits,3500);
    } finally { globalThis.window=previous; }
});
