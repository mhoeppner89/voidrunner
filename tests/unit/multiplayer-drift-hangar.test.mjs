import assert from 'node:assert/strict';
import test from 'node:test';
import {
    abandonDrift, createDriftHangar, driftLoadout, driftShop, driftTrade, launchDrift,
    loadDriftHangar, saveDriftHangar, settleDrift,
} from '../../src/game/multiplayer/driftHangar.js';
import { starterMultiplayerFit } from '../../src/game/multiplayer/matchShop.js';
import { createPilotFitting } from '../../src/game/multiplayer/pilotFitting.js';

const run = { runId: 'room-1', playerId: 'pilot' };
const extract = (h, cargo) => settleDrift(launchDrift(h, run), { ...run, extracted: true, cargo });
const buy = (h, id) => driftTrade(h, { type: 'equipment', id });

test('Drift purchases remain compatible with multiplayer factory fits on all three starters', () => {
    const start = createDriftHangar();
    assert.equal(driftTrade(start, { type: 'hull', id: 'speedster' }), start);
    assert.equal(buy(start, 'ripper'), start);
    assert.equal(buy(start, 'beam-emitter'), start);
    assert.equal(driftTrade(start, { type: 'equipment', slot: 'utility', id: 'pulse-cannon' }), start);
    const rich = { ...start, credits: 5000 };
    assert.equal(driftShop(rich).hulls.length, 3);
    for (const { id } of driftShop(rich).hulls) {
        const h = driftTrade(rich, { type: 'hull', id });
        for (const item of driftShop(h).equipment.filter(item => !item.stock)) {
            const equipped = buy(h, item.id);
            assert.equal(equipped.credits, h.credits - item.price);
            const { shipId, gear } = driftLoadout(equipped);
            const fit = createPilotFitting(shipId, starterMultiplayerFit(shipId, gear));
            assert.equal(fit.player.outfitting.loadouts[id][item.slot][0], item.id);
            const off = driftTrade(equipped, { type: 'equipment', slot: item.slot, id: null });
            assert.equal(off.gear[item.slot], null);
            assert.deepEqual(buy(off, item.id), equipped);
        }
    }
    assert.deepEqual(start, createDriftHangar());
});

test('extraction stores cargo and salvaged gear once, stacks sell independently of equipped gear', () => {
    const start = createDriftHangar();
    const h = extract(start, ['cells', 'cells', 'cipher', 'gun:ripper', 'gun:ripper', 'utility:recovery-shield',
        'unknown', '__proto__', 'constructor', null]);
    assert.deepEqual(h.cargo, { cells: 2, cipher: 1 });
    assert.equal(h.credits, start.credits);
    assert.equal(launchDrift(h, run), h);
    const equip = buy(buy(h, 'ripper'), 'recovery-shield');
    assert.equal(equip.credits, start.credits);
    const sale = { type: 'sellEquipment', id: 'ripper' };
    const sold = driftTrade(equip, sale);
    assert.equal(sold.items.ripper, 1);
    assert.equal(driftTrade(sold, sale), sold);
    assert.equal(sold.credits, h.credits + 250);
    const stack = driftTrade(sold, { type: 'sell', id: 'cells' });
    assert.deepEqual(stack.cargo, { cipher: 1 });
    assert.equal(stack.credits, sold.credits + 240);
    const all = driftTrade(stack, { type: 'sellAll' });
    assert.deepEqual(all.cargo, {});
    assert.equal(all.credits, stack.credits + 700);
    assert.deepEqual(h.items, { ripper: 2, 'recovery-shield': 1 });
});

test('only the deployed pilot can lose the active hull and one copy of each upgrade', () => {
    const h = extract({ ...createDriftHangar(), credits: 3000 }, ['cells', 'gun:ripper', 'gun:ripper']);
    const parked = driftTrade(h, { type: 'hull', id: 'speedster' });
    const ship = driftTrade(parked, { type: 'hull', id: 'scrapper' });
    const fit = buy(buy(ship, 'ripper'), 'capacitor-bank');
    assert.equal(abandonDrift(fit), fit);
    const guest = { ...run, playerId: 'guest' };
    const live = launchDrift(fit, guest);
    assert.equal(buy(live, 'beam-emitter'), live);
    assert.equal(settleDrift(live, { ...run, extracted: false }), live);
    const lost = settleDrift(live, { ...guest, extracted: false, cargo: ['blackbox'] });
    assert.deepEqual(lost, abandonDrift(live));
    assert.deepEqual(lost.hulls, ['wayfarer', 'speedster']);
    assert.deepEqual(lost.cargo, { cells: 1 });
    assert.deepEqual(lost.items, { ripper: 1 });
    assert.deepEqual(driftLoadout(lost), driftLoadout(createDriftHangar()));
    assert.equal(driftTrade(lost, { type: 'hull', id: 'speedster' }).credits, fit.credits);
    assert.equal(settleDrift(lost, { ...guest, extracted: true, cargo: ['blackbox'] }), lost);
});

test('Drift storage separates career, persists active deployments and receipts, and reports write failure', () => {
    const data = new Map([['career', 'untouched']]);
    const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
    const live = launchDrift(buy(loadDriftHangar(storage), 'pulse-cannon'), run);
    assert.ok(saveDriftHangar(storage, live));
    assert.deepEqual(loadDriftHangar(storage), live);
    const lost = abandonDrift(loadDriftHangar(storage));
    assert.deepEqual(lost.items, {});
    assert.ok(saveDriftHangar(storage, lost));
    assert.deepEqual(launchDrift(loadDriftHangar(storage), run), lost);
    assert.equal(data.size, 2);
    assert.equal(data.get('career'), 'untouched');
    assert.equal(saveDriftHangar({ setItem() { throw Error('quota'); } }, lost), false);
    assert.deepEqual(loadDriftHangar({ getItem: () => '{' }), createDriftHangar());
});
