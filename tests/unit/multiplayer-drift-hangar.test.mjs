import assert from 'node:assert/strict';
import test from 'node:test';
import {
    abandonDrift, createDriftHangar, DRIFT_INTEL, DRIFT_PAINT, driftLoadout, driftShop, driftTrade, launchDrift,
    loadDriftHangar, saveDriftHangar, settleDrift,
} from '../../src/game/multiplayer/driftHangar.js';
import { starterMultiplayerFit } from '../../src/game/multiplayer/matchShop.js';
import { createPilotFitting } from '../../src/game/multiplayer/pilotFitting.js';

const run = { runId: 'room-1', playerId: 'pilot' };
const extract = (h, cargo) => settleDrift(launchDrift(h, run), { ...run, extracted: true, cargo });
const buy = (h, id) => driftTrade(h, { type: 'equipment', id });
const parts = { cells: 9, circuits: 9, core: 9, cipher: 9 };

test('Drift purchases remain compatible with multiplayer factory fits on all three starters', () => {
    const start = createDriftHangar();
    assert.equal(driftTrade(start, { type: 'hull', id: 'speedster' }), start);
    assert.equal(buy(start, 'ripper'), start);
    assert.equal(buy(start, 'beam-emitter'), start);
    assert.equal(driftTrade(start, { type: 'equipment', slot: 'utility', id: 'pulse-cannon' }), start);
    const rich = { ...start, credits: 5000, cargo: parts };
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
    assert.deepEqual(equip.cargo, h.cargo);
    assert.equal(equip.credits, start.credits);
    const sale = { type: 'sellEquipment', id: 'ripper' };
    const sold = driftTrade(equip, sale);
    assert.equal(sold.items.ripper, 1);
    assert.equal(driftTrade(sold, sale), sold);
    assert.equal(sold.credits, h.credits + 250);
    const one = driftTrade(sold, { type: 'sell', id: 'cells' });
    assert.deepEqual(one.cargo, { cells: 1, cipher: 1 });
    assert.equal(one.credits, sold.credits + 120);
    assert.deepEqual(driftTrade(one, { type: 'sell', id: 'cells' }).cargo, { cipher: 1 });
    assert.equal(driftTrade(one, { type: 'sell', id: 'core' }), one);
    assert.deepEqual(h.items, { ripper: 2, 'recovery-shield': 1 });
});

test('only the deployed pilot can lose the active hull and one copy of each upgrade', () => {
    const start = { ...createDriftHangar(), credits: 3000, cargo: { circuits: 4, cells: 2, core: 1, cipher: 1 } };
    const h = extract(start, ['cells', 'gun:ripper', 'gun:ripper']);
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

test('hulls and specialist parts consume the exact components, and spare sales protect the next build', () => {
    const start = { ...createDriftHangar(), credits: 900, cargo: { circuits: 2, blackbox: 1 } };
    const balor = { type: 'hull', id: 'scrapper' };
    const offer = h => driftShop(h).hulls.find(hull => hull.id === 'scrapper');
    assert.deepEqual(offer(start).parts.map(({ id, have, need }) => [id, have, need]), [['circuits', 2, 2], ['core', 0, 1]]);
    assert.equal(offer(start).affordable, false);
    assert.equal(driftTrade(start, balor), start);
    const stocked = { ...start, cargo: { circuits: 5, core: 2, cells: 1, blackbox: 1 } };
    assert.equal(driftTrade({ ...stocked, credits: 899 }, balor).shipId, 'wayfarer');
    const built = driftTrade(stocked, balor);
    assert.deepEqual(built.cargo, { circuits: 3, core: 1, cells: 1, blackbox: 1 });
    assert.equal(built.credits, 0);
    assert.deepEqual(stocked.cargo, { circuits: 5, core: 2, cells: 1, blackbox: 1 });

    const sold = driftTrade(stocked, { type: 'sellSpares' });
    assert.deepEqual(sold.cargo, { circuits: 2, core: 1, cells: 1 });
    assert.equal(sold.credits, 900 + 3 * 240 + 450 + 1000);
    assert.equal(driftTrade(sold, { type: 'sellSpares' }), sold);
    assert.equal(driftTrade(sold, balor).shipId, 'scrapper');
    const complete = { ...stocked, hulls: ['wayfarer', 'scrapper', 'speedster'],
        items: { ripper: 1, 'capacitor-bank': 1, 'recovery-shield': 1, 'thrusters-mk2': 1 } };
    assert.deepEqual(driftTrade(complete, { type: 'sellSpares' }).cargo, {});
});

test('the raid tool has its own slot and goes when used or lost', () => {
    const start = { ...createDriftHangar(), credits: 400 };
    const tool = (h, id) => driftTrade(h, { type: 'tool', id });
    assert.equal(tool(start, 'constructor'), start);
    assert.equal(tool(start, null), start);
    const decoy = tool(start, 'decoy');
    assert.equal(decoy.credits, 250);
    assert.equal(driftLoadout(decoy).tool, 'decoy');
    assert.deepEqual(decoy.gear, start.gear);
    const both = tool(decoy, 'repair');
    assert.deepEqual([both.credits, both.tool, both.tools], [50, 'repair', { decoy: 1, repair: 1 }]);
    assert.equal(tool(both, 'decoy').credits, 50);
    assert.equal(tool(tool(both, null), 'repair').credits, 50);
    const live = launchDrift(both, run);
    assert.equal(tool(live, null), live);
    const end = result => settleDrift(live, { ...run, extracted: true, ...result });
    assert.deepEqual([end({}).tool, end({}).tools], ['repair', both.tools]);
    for (const h of [end({ toolUsed: true }), end({ extracted: false }), abandonDrift(live)])
        assert.deepEqual([h.tool, h.tools], [null, { decoy: 1 }]);
    assert.deepEqual(settleDrift(launchDrift(start, run), { ...run, extracted: true, toolUsed: true }).tools, {});
    assert.deepEqual(both.tools, { decoy: 1, repair: 1 });
});

test('charted places survive death, merge once and ignore anything unknown', () => {
    const live = launchDrift({ ...createDriftHangar(), intel: ['west'] }, run);
    const lost = settleDrift(live, { ...run, extracted: false, intel: ['E', 'carrier', 'west', '__proto__', 7] });
    assert.deepEqual(lost.intel, ['carrier', 'west', 'E']);
    assert.deepEqual(driftLoadout(lost).intel, lost.intel);
    assert.deepEqual(settleDrift(live, { ...run, extracted: true, intel: 'carrier' }).intel, ['west']);
    assert.deepEqual(abandonDrift(live, { intel: ['D'] }).intel, ['west', 'D']);
    assert.deepEqual(abandonDrift(live).intel, ['west']);
    assert.equal(driftShop(lost).intel.filter(place => place.known).length, 3);
    assert.equal(Object.values(DRIFT_INTEL).filter(row=>row.group!=='file').length, 10);
    assert.deepEqual(Object.keys(DRIFT_INTEL).filter(id=>DRIFT_INTEL[id].group==='file'),['band','lock','iff']);
});

test('three extracted Black Boxes unlock the livery for good', () => {
    const paint = (h, id) => driftTrade(h, { type: 'paint', id });
    const two = extract(createDriftHangar(), ['blackbox', 'blackbox']);
    assert.equal(paint(two, DRIFT_PAINT.id), two);
    const second = { runId: 'room-2', playerId: 'pilot' };
    const dropped = settleDrift(launchDrift(two, second), { ...second, extracted: false, cargo: ['blackbox'] });
    assert.equal(dropped.boxes, 2);
    const three = settleDrift(launchDrift(two, second), { ...second, extracted: true, cargo: ['blackbox'] });
    const worn = paint(driftTrade(three, { type: 'sellSpares' }), DRIFT_PAINT.id);
    assert.deepEqual([worn.cargo, worn.boxes, driftLoadout(worn).paint], [{}, 3, 'recorder']);
    assert.equal(abandonDrift(launchDrift(worn, { ...run, runId: 'room-3' })).paint, 'recorder');
    assert.equal(paint(worn, null).paint, null);
    assert.equal(paint(worn, 'other'), worn);
});

test('older hangars keep their ship, gear and Black Boxes, and damaged fields fall back', () => {
    const load = data => loadDriftHangar({ getItem: () => JSON.stringify(data) });
    const old = load({ credits: 820, shipId: 'speedster', hulls: ['wayfarer', 'speedster'], items: { ripper: 1 },
        gear: { guns: 'ripper', utility: null }, cargo: { blackbox: 3, cells: 2 }, settled: ['["a","b"]'], pending: null });
    assert.deepEqual([old.credits, old.shipId, old.gear.guns, old.boxes], [820, 'speedster', 'ripper', 3]);
    assert.deepEqual([old.tools, old.tool, old.intel, old.paint], [{}, null, [], null]);
    assert.deepEqual(load(old), old);
    const bad = load({ credits: 5, tools: { repair: -1, constructor: 2 }, tool: 'constructor', intel: 'carrier',
        boxes: 1.5, paint: 'recorder' });
    assert.deepEqual(bad, { ...createDriftHangar(), credits: 5 });
    const live = launchDrift({ ...createDriftHangar(), tools: { repair: 1 }, tool: 'repair', intel: ['D'], boxes: 4, paint: 'recorder' }, run);
    assert.deepEqual(load(live), live);
});
