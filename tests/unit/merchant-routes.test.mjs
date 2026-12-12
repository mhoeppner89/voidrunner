import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMODITIES, LOCATIONS, commodityIds } from '../../src/game/data.js';
import { buyCommodity, quoteCommodityTrade, recordMarketVisit, sellCommodity, tickEconomy } from '../../src/game/economy.js';
import { systemHops } from '../../src/game/galaxy.js';
import { createNewSave } from '../../src/game/save.js';

// Give both itineraries fresh bids and the same 30-unit hold. Charge the
// extra gate time even though this test isolates prices from combat and jobs.
function returnsPerMinute(itinerary) {
    const save = createNewSave(4242);
    const { world, player } = save;
    const startingCash = player.credits;
    let from = 'helix', seconds = 0;
    for (const to of itinerary) {
        const hops = systemHops(LOCATIONS[from].systemId, LOCATIONS[to].systemId);
        const bids = recordMarketVisit(world, to);
        let best, margin = 0;
        for (const id of commodityIds) {
            if (!COMMODITIES[id].legal) continue;
            const buy = quoteCommodityTrade(save, from, id, 'buy', 30);
            if (!buy.ok) continue;
            const profit = bids[id].price * buy.quantity - buy.total;
            if (profit > margin) {
                best = id;
                margin = profit;
            }
        }
        if (best) buyCommodity(save, from, best, 30);
        tickEconomy(world, 20);
        for (let i = 0; i < hops; i++) tickEconomy(world, 25);
        seconds += 70 + 25 * hops;
        if (best) sellCommodity(save, to, best, 30);
        from = to;
    }
    return (player.credits - startingCash) * 60 / seconds;
}

test('rotating among import markets beats shuttling Helix–Rook even after gate time', () => {
    const circuit = ['azure', 'vesper', 'argent-argent', 'meridian-prime', 'aperture-exchange', 'helix',
        'march-needlepoint-relay', 'march-lantern-promenade', 'march-cipher-relay', 'march-horizon-terraces', 'rook', 'helix'];
    const shuttle = circuit.map((_, i) => i % 2 ? 'helix' : 'rook');
    const varied = returnsPerMinute(circuit), repeated = returnsPerMinute(shuttle);
    assert.ok(varied > 2 * repeated, `varied ${varied}, repeated ${repeated}`);
});

test('bulk import premiums fade with deliveries and reverse exactly across split orders', () => {
    const save = createNewSave(4242);
    const port = 'march-cipher-relay', good = 'electronics';
    const item = save.world.market[port][good];
    const cash = 100000;
    save.player.credits = cash;
    const normal = 48 + LOCATIONS[port].marketBias[good];
    // A full shelf removes the import premium even when ordinary stock
    // pressure has already hit its floor. Check both ends of the ramp.
    const prices = [];
    for (const stock of [normal - 5, normal + 190]) {
        item.supply = stock;
        save.player.cargo = {[good]: 30};
        const sale = sellCommodity(save, port, good, 30);
        prices.push(sale.unitPrice);
        assert.equal(sale.quantity, 30);
        assert.ok(sale.total < sale.unitPrice * 30);
        buyCommodity(save, port, good, 12);
        buyCommodity(save, port, good, 18);
        assert.equal(item.supply, stock);
        assert.equal(save.player.credits, cash);
    }
    assert.ok(prices[0] - prices[1] > 1.5 * COMMODITIES[good].basePrice);
});

test('a tier III ore importer pays the scarcity premium on both sides of the counter', () => {
    const save = createNewSave(42), port = 'ember-drift-ember-quarry';
    const item = save.world.market[port].ore;
    const normal = 48 + LOCATIONS[port].marketBias.ore;
    const base = COMMODITIES.ore.basePrice * (LOCATIONS[port].economy.ore ?? 1);
    item.supply = normal;
    item.demand = normal;
    save.player.credits = 100000;
    save.player.cargo = {ore: 30};
    const sale = sellCommodity(save, port, 'ore', 30);
    assert.ok(sale.total > 30 * base * 3.5);
    assert.equal(buyCommodity(save, port, 'ore', 30).total, sale.total);
    assert.equal(save.player.credits, 100000);
    assert.equal(item.supply, normal);
});

test('frontier supply desks refill on economy ticks and do not pay for instant returns', () => {
    for (const [source, buyer, good] of [
        ['clean-berth','triskel-triskel-annex','medicine'],
        ['triskel-triskel-annex','clean-berth','machinery'],
        ['truce-mooring','ironlock-ironlock-stockade','medicine'],
        ['ironlock-ironlock-stockade','truce-mooring','electronics'],
    ]) {
        const save = createNewSave(4242), {world, player} = save;
        player.credits = 100000;
        const buy = buyCommodity(save, source, good, 30);
        assert.equal(buy.quantity, 30);
        assert.equal(sellCommodity(save, source, good, 30).total, buy.total);
        buyCommodity(save, source, good, 30);
        assert.ok(sellCommodity(save, buyer, good, 30).total > buy.total);
        const stock = id => world.market[id][good].supply;
        const before = [stock(source), stock(buyer)];
        tickEconomy(world, 44);
        assert.deepEqual([stock(source), stock(buyer)], before);
        tickEconomy(world, 1);
        assert.ok(stock(source) > before[0] && stock(buyer) < before[1]);
    }
});
