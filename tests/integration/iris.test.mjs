import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {SHIPS} from '../../src/game/data.js';
import {FLEET_EQUIPMENT} from '../../src/game/fleetEquipmentData.js';
import {SHIP_MOUNT_ANCHORS} from '../../src/game/shipMounts.js';
import {commitShipTrade, quoteShipTrade} from '../../src/game/shipTrade.js';
import {hydrateSave} from '../../src/game/save.js';

test('Iris keeps its own guns and drives when a pilot resumes in the shared Mercury cockpit', () => {
    const s = session();
    const player = s.save.player;
    player.credits = 500000;
    player.dockedAt = 'nacre';
    const quote = quoteShipTrade(player, 'iris', {keepCurrent:true});
    assert.ok(commitShipTrade(player, quote).ok);
    s.save = hydrateSave(JSON.parse(JSON.stringify(s.save)));
    assert.equal(s.save.player.shipId, 'iris');
    s.save.player.dockedAt = null;
    const fit = s.save.player.outfitting.loadouts.iris;
    assert.equal(fit.guns.length, 2);
    assert.ok(fit.guns.every(Boolean));
    const anchors = SHIP_MOUNT_ANCHORS.iris;
    assert.deepEqual(FLEET_EQUIPMENT.iris.config.enginePorts, anchors.drive);
    for (const group of ['A', 'B']) {
        fit.fireGroups.activeGroup = group;
        s.fireMountedPlayerGuns();
    }
    const origins = s.projectiles.map(({slot}) => Array.from(s.projStore.pos.subarray(3*slot, 3*slot+3)));
    assert.deepEqual(origins, anchors.guns.map(point => point.map(Math.fround)));
});

test('Concord escorts fly the Iris with both weapon mounts active', () => {
    const s = session();
    const scout = s.spawnShip('escort', [0,0,180], undefined, undefined, {tier:'veteran'}, {hullId:'iris'});
    assert.equal(scout.variant, 'iris');
    assert.equal(scout.speed, SHIPS.iris.maxSpeed);
    assert.equal(scout.maxHull, SHIPS.iris.hull);
    assert.deepEqual(scout.combatFit.gunIndices, [0,1]);
    assert.deepEqual(scout.combatFit.weapons, ['pulse','ion']);
});
