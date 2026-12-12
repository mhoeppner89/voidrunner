import assert from 'node:assert/strict';
import {
    bestKnownTradeRoute,
    buyCommodity,
    marketPrice,
    tradeCommodity,
    tickEconomy,
    deliverCargo,
    cargoCapacity,
    cargoMass,
    currentProfitableRoutes,
    createInitialMarket,
    knownMarketQuotes,
    quoteCommodityTrade,
    recordMarketVisit,
    sellCommodity,
    TRADE_FAILURE_REASONS,
} from '../../src/game/economy.js';
import { MARKET_LOCATION_IDS, commodityIds } from '../../src/game/data.js';
import { createNewSave, hydrateSave } from '../../src/game/save.js';

const fresh = (seed = 0xdecafbad) => createNewSave(seed);
const setStock = (world, locationId, commodityId, supply) => {
    const item = world.market[locationId][commodityId];
    item.supply = supply;
    item.demand = 50;
    item.lastPrice = marketPrice(locationId, commodityId, item, world.seed, world.economyClock);
};

// A quote is a read-only preview, and executing the exact quote produces the
// same quantity, price, total, and post-state values.
{
    const save = fresh(11);
    setStock(save.world, 'helix', 'food', 7);
    save.player.credits = 1000;
    save.player.cargo = {};
    const before = JSON.stringify({ credits: save.player.credits, cargo: save.player.cargo, item: save.world.market.helix.food });
    const quote = quoteCommodityTrade(save, 'helix', 'food', 'buy', 5);
    assert.equal(quote.ok, true);
    assert.equal(quote.quantity, 5);
    assert.equal(quote.executableQuantity, 5);
    const units = [7, 6, 5, 4, 3].map(supply => marketPrice('helix', 'food', { supply, demand: 50 }, 11, 0));
    assert.equal(quote.unitPrice, units[0]);
    assert.equal(quote.total, units.reduce((a,b) => a+b));
    assert.equal(quote.massDelta, 5);
    assert.equal(quote.postCredits, 1000 - quote.total);
    // Equipment carried in the hold counts too; measure it instead of assuming a starter loadout.
    const baseMass = cargoMass(save.player);
    assert.equal(quote.postCargoMass, baseMass + 5);
    assert.equal(quote.postCargoFreeMass, cargoCapacity(save.player) - baseMass - 5);
    assert.equal(quote.failureReason, null);
    assert.equal(JSON.stringify({ credits: save.player.credits, cargo: save.player.cargo, item: save.world.market.helix.food }), before, 'quote does not mutate the save');
    const result = buyCommodity(save, 'helix', 'food', 5);
    for (const key of ['quantity', 'unitPrice', 'total', 'massDelta', 'postCredits', 'postCargoMass', 'postCargoFreeMass'])
        assert.equal(result[key], quote[key], `${key} matches the quote`);
    assert.equal(save.player.credits, quote.postCredits);
    assert.equal(save.player.cargo.food, quote.quantity);
    assert.equal(save.world.market.helix.food.supply, 2);
}

// Both previews and transactions clamp to stock, wallet, and hold capacity,
// while failures expose stable short reason codes.
{
    const stockLimited = fresh(12);
    setStock(stockLimited.world, 'helix', 'ore', 2);
    stockLimited.player.credits = 1000;
    const stock = quoteCommodityTrade(stockLimited, 'helix', 'ore', 'buy', 5);
    assert.equal(stock.quantity, 2);
    assert.equal(buyCommodity(stockLimited, 'helix', 'ore', 5).quantity, 2);

    const noCredits = fresh(13);
    setStock(noCredits.world, 'helix', 'food', 20);
    noCredits.player.credits = quoteCommodityTrade(noCredits, 'helix', 'food', 'buy').unitPrice - 1;
    const credits = quoteCommodityTrade(noCredits, 'helix', 'food', 'buy', 1);
    assert.equal(credits.ok, false);
    assert.equal(credits.reason, TRADE_FAILURE_REASONS.INSUFFICIENT_CREDITS);
    assert.equal(buyCommodity(noCredits, 'helix', 'food', 1).reason, TRADE_FAILURE_REASONS.INSUFFICIENT_CREDITS);

    const noCapacity = fresh(14);
    setStock(noCapacity.world, 'helix', 'water', 20);
    noCapacity.player.credits = 1000;
    noCapacity.player.cargo = { food: 32 };
    const capacity = quoteCommodityTrade(noCapacity, 'helix', 'water', 'buy', 1);
    assert.equal(capacity.ok, false);
    assert.equal(capacity.reason, TRADE_FAILURE_REASONS.INSUFFICIENT_CAPACITY);

    const noStock = fresh(15);
    setStock(noStock.world, 'helix', 'food', 0);
    const stockEmpty = quoteCommodityTrade(noStock, 'helix', 'food', 'buy', 1);
    assert.equal(stockEmpty.reason, TRADE_FAILURE_REASONS.STOCK_EXHAUSTED);

    const noCargo = fresh(16);
    setStock(noCargo.world, 'helix', 'food', 20);
    const cargo = quoteCommodityTrade(noCargo, 'helix', 'food', 'sell', 1);
    assert.equal(cargo.reason, TRADE_FAILURE_REASONS.NO_CARGO);
    noCargo.player.cargo = { food: 3 };
    const sellQuote = quoteCommodityTrade(noCargo, 'helix', 'food', 'sell', 2);
    const sellResult = sellCommodity(noCargo, 'helix', 'food', 2);
    assert.equal(sellResult.total, sellQuote.total);
    assert.equal(sellResult.massDelta, -2);
    assert.equal(noCargo.player.cargo.food, 1);
}

// Intel is visit-only, carries the previous quote, and ages against the game
// clock so the UI can show both direction and freshness.
{
    const save = fresh(17);
    const { world } = save;
    world.time = 100;
    save.player.cargo.food = 1;
    const bid = port => quoteCommodityTrade(save, port, 'food', 'sell').total;
    const original = bid('helix');
    const first = recordMarketVisit(world, 'helix');
    assert.equal(first.food.price, original);
    assert.equal(first.food.previousPrice, null);
    assert.equal(first.food.seenAt, 100);
    assert.deepEqual(knownMarketQuotes(world, 'food', 'helix'), [], 'unvisited remote ports are not revealed');
    world.time = 145;
    world.market.helix.food.demand += 30;
    recordMarketVisit(world, 'helix');
    assert.equal(world.marketIntel.helix.food.previousPrice, original);
    assert.equal(world.marketIntel.helix.food.seenAt, 145);
    const remotePrice = bid('vesper');
    world.time = 150;
    recordMarketVisit(world, 'vesper');
    world.market.vesper.food.demand -= 20;
    const remote = knownMarketQuotes(world, 'food', 'helix');
    assert.equal(remote.length, 1);
    assert.deepEqual(remote[0], {
        locationId: 'vesper', commodityId: 'food', price: remotePrice, quote: remotePrice,
        seenAt: 150, previousPrice: null, source: 'visited', direction: 'new', ageSeconds: 0,
    });
    world.time = 190;
    const helix = knownMarketQuotes(world, 'food').find(quote => quote.locationId === 'helix');
    assert.equal(helix.ageSeconds, 45);
    assert.equal(helix.previousPrice, original);
    assert.equal(helix.direction, 'up');
}

// Advice quotes the first executable crossing, even if the last visit is stale.
{
    const save = fresh(18), {world} = save;
    const price = quoteCommodityTrade(save, 'azure', 'food', 'buy').total;
    world.marketIntel = {azure:{food:99}, helix:{food:40}, vesper:{food:80}};
    const known = bestKnownTradeRoute(world, 'azure', 'food');
    assert.equal(known.destinationId, 'vesper');
    assert.equal(known.buyPrice, price);
    assert.equal(known.sellPrice, 80);
    for (const key of ['profitPerUnit', 'profitPerMass', 'creditsPerUnit', 'creditsPerMass'])
        assert.equal(known[key], 80 - price);
    const current = currentProfitableRoutes(save, 'helix', 3);
    assert.equal(current.length, 3);
    for (const route of current) {
        const {commodityId, destinationId} = route;
        assert.ok(!['arms','gold'].includes(commodityId));
        save.player.cargo = {[commodityId]: 1};
        assert.equal(route.buyPrice, quoteCommodityTrade(save, 'helix', commodityId, 'buy').total);
        assert.equal(route.sellPrice, quoteCommodityTrade(save, destinationId, commodityId, 'sell').total);
        assert.ok(route.profitPerUnit > 0 && route.profitPerMass > 0);
    }
}

{
    let save = fresh(42);
    save.player.credits = 100000;
    const original = save.player.credits;
    for (const good of commodityIds) {
        const port = good === 'gold' ? 'vesper' : 'helix';
        const item = save.world.market[port][good], demand = item.demand;
        const buy = buyCommodity(save, port, good, 999);
        assert.ok(buy.ok);
        if (buy.quantity > 1) sellCommodity(save, port, good, 1);
        sellCommodity(save, port, good, 999);
        assert.equal(item.demand, demand);
        assert.ok(save.player.credits <= original);
        if (good !== 'arms') assert.equal(save.player.credits, original);
        save.player.credits = original;
    }
    const item = save.world.market.helix.electronics;
    item.supply = 99;
    item.demand = 85; // Keep these crossings above the floor price.
    save.player.cargo = {electronics: 30};
    const sale = sellCommodity(save, 'helix', 'electronics', 999);
    assert.equal(item.supply, 129);
    save = hydrateSave(save);
    buyCommodity(save, 'helix', 'electronics', 17);
    buyCommodity(save, 'helix', 'electronics', 13);
    assert.equal(save.player.credits, original);
    assert.equal(save.world.market.helix.electronics.supply, 99);
    assert.ok(sale.total < 30 * sale.unitPrice);
    for (const buy of ['buy', 'den-buy']) for (const sell of ['sell', 'den-sell']) {
        save.player.cargo = {arms: 10};
        const before = save.player.credits;
        tradeCommodity(save, 'rook', 'arms', sell, 10);
        tradeCommodity(save, 'rook', 'arms', buy, 10);
        assert.ok(save.player.credits <= before);
    }
    const {world} = save;
    save.player.cargo = {gold: 3};
    const gold = sellCommodity(save, 'helix', 'gold', 3);
    assert.equal(gold.total, 3 * world.market.helix.gold.lastPrice);
    assert.equal(world.market.helix.gold.supply, 0);
    tickEconomy(world, 45);
    for (const id of MARKET_LOCATION_IDS)
        assert.ok(world.market[id].gold.supply <= (id === 'helix' ? 0 : 3));
    const ore = world.market.rook.ore, demand = ore.demand;
    deliverCargo(world.market, 'rook', {ore:10}, world.seed, world.economyClock);
    assert.ok(ore.demand < demand);
    save.player.cargo = {};
    const load = buyCommodity(save, 'vesper', 'ore', 30);
    assert.ok(sellCommodity(save, 'azure', 'ore', 30).total > load.total);
}

// A pre-intel save hydrates to an empty sparse ledger, while older numeric and
// object snapshots survive in the normalized shape.
{
    const legacy = hydrateSave({
        version: 1,
        player: { dockedAt: 'helix', position: [0, 0, 0] },
        world: {
            seed: 19,
            marketIntel: {
                helix: { food: 66 },
                rook: { food: { price: 77, previousPrice: 71, seenAt: 12, source: 'rumor' } },
                unknown: { food: 999 },
            },
        },
    });
    assert.equal(legacy.world.marketIntel.helix.food.price, 66);
    assert.equal(legacy.world.marketIntel.helix.food.previousPrice, null);
    assert.equal(legacy.world.marketIntel.rook.food.price, 77);
    assert.equal(legacy.world.marketIntel.rook.food.previousPrice, 71);
    assert.equal(legacy.world.marketIntel.rook.food.seenAt, 12);
    assert.equal(legacy.world.marketIntel.rook.food.source, 'rumor');
    assert.equal('unknown' in legacy.world.marketIntel, false);
    const noLedger = hydrateSave({ version: 1, player: { dockedAt: 'helix', position: [0, 0, 0] }, world: { seed: 20 } });
    assert.deepEqual(noLedger.world.marketIntel, {});
}

// Keep this test's market fixture intentionally independent from the generated
// market so route tests don't accidentally rely on a seed-specific price.
assert.equal(Object.keys(createInitialMarket(21)).length, MARKET_LOCATION_IDS.length);
console.log('all economy assertions passed');
