import assert from 'node:assert/strict';
import test from 'node:test';
import { createNewSave } from '../../src/game/save.js';
import { createOutfittingState } from '../../src/game/outfitting.js';
import { playerStrengthBreakdown, playerStrengthValue } from '../../src/game/playerStrength.js';
import { SHIPS } from '../../src/game/data.js';

test('combat-strength proxy uses full hull and equipment value, half cash, and no cargo', () => {
    const save = createNewSave(0x51, { tutorial: true });
    const player = save.player;
    player.shipId = 'vanguard';
    player.ownedShips = ['vanguard'];
    player.outfitting = createOutfittingState(['vanguard']);
    player.credits = 1000;
    player.cargo = { gold: 999 };
    player.outfitting.loadouts.vanguard.guns = ['pulse-mk2', 'gauss-cannon'];
    player.outfitting.loadouts.vanguard.utility = ['cargo-pods', 'radar-mk2'];
    player.outfitting.locker['torpedo-launcher'] = 1;

    const breakdown = playerStrengthBreakdown(player);
    // The hull counts at its full current list price.
    const hullPrice = SHIPS.vanguard.price;
    assert.equal(breakdown.shipValue, hullPrice);
    assert.equal(breakdown.installedEquipmentValue, 36000 + 15000 + 3 * 8000 + 5000 + 10000);
    assert.equal(breakdown.storedEquipmentValue, 20000 + 2 * 8000 + 250);
    assert.equal(breakdown.cashValue, 500);
    assert.equal(breakdown.cargoValue, 0);
    assert.equal(breakdown.total, hullPrice + 126750);
    assert.equal(playerStrengthValue(player), hullPrice + 126750);
    assert.equal(player.cargo.gold, 999, 'cargo remains outside the proxy and unchanged');
});

test('legacy equipment is still valued without mutating the player save', () => {
    const save = createNewSave(0x52, { tutorial: true });
    const player = {
        ...save.player,
        outfitting: undefined,
        equipment: ['pulse-mk2'],
        credits: 200,
        cargo: { ore: 100 },
    };
    const before = JSON.stringify(player);
    const breakdown = playerStrengthBreakdown(player);
    assert.equal(breakdown.shipValue, 0);
    assert.equal(breakdown.equipmentValue, 87250);
    assert.equal(breakdown.total, 87350);
    assert.equal(JSON.stringify(player), before);
});
