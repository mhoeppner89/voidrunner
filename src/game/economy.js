import {careerLootTier,liveRegion} from './careerDanger.js';
import {tutorialTradePrice} from './tutorialCampaign.js';
import {equipmentRecord} from './equipmentCatalog.js';
import { earnStanding } from './factions.js';
import { supplySponsor, COMMODITIES, LOCATIONS, MARKET_LOCATION_IDS, commodityIds } from './data.js';
import { clamp, randomBetween, seededRandom } from './random.js';
import { getEffectiveShipStats } from './shipStats.js';
import { miningReservedMass } from './droneMining.js';
import { t } from './i18n.js';
import { recordSortieCredit } from './careerMetrics.js';
// Selling gold is loud: word reaches the syndicate and pirates watch the
// Shardbelt lanes for this long after the sale (see updateDynamicEncounters).
const GOLD_HEAT_SECONDS = 360;
// Once a dock's underworld ledger crosses this total, the local fixer opens
// the smuggler's den to the pilot who paid for it (see game.js
// paySyndicateBerth / denUnlockedAt).
export const SYNDICATE_DEN_FAVOR = 600;
// Restricted purchases include the same premium at either counter. Only
// the den pays it back. Switching counters cannot turn a profit.
const BLACK_MARKET_PREMIUM = 1.25;
export const denPrice = (locationId, commodityId, item, seed, economyClock, world) =>
    COMMODITIES[commodityId].legal ? undefined : marketPrice(locationId, commodityId, item, seed, economyClock, world);

// Stock depth controls the price change per unit, independently of a port's
// production bias. Refineries buy bullion at the full assay price. Only ore
// exporters with a mining desk put a small lot back on the counter.
const MARKET_DEPTH = { water: 300, food: 300, ore: 300, scrap: 300, machinery: 300,
    medicine: 200, electronics: 200, luxuries: 150, arms: 100 };
// Major importers pay extra while their shelves are thin. The premium
// rises from zero at a 20-unit shortfall to one local base price per regional tier at 30.
// Each unit over normal stock retires an equal share of that premium.
const IMPORT_THRESHOLD = 20;
const IMPORT_RAMP = 10;
const IMPORT_DEPTH = 200;
// A local distribution desk replenishes the goods its partner consumes.
// Both counters move toward normal stock on the same economy tick.
const reliefGoods = {
    triskel: ['medicine', 'machinery'],
    ironlock: ['water', 'food', 'medicine', 'electronics'],
};
const goldLimit = id => LOCATIONS[id].guilds?.includes('mining') && LOCATIONS[id].economy?.ore < 1 ? 3 : 0;
const guildGoods = { mining: ['ore'], salvage: ['scrap'], merchant: ['electronics', 'machinery'] };
const ordinaryGoods = commodityIds.filter(id => COMMODITIES[id].legal && id !== 'gold');

// The retail list is independent of warehouse stock. A delivery changes the
// bid, but never turns an importer into a shop for that cargo.
function marketListings(id) {
    const {portSize, systemId, marketBias = {}, economy = {}, guilds = []} = LOCATIONS[id];
    const listed = new Set(['water', 'food', 'medicine']);
    const byPrice = [...ordinaryGoods].sort((a,b) => (economy[a] ?? 1) - (economy[b] ?? 1));
    const exports = ordinaryGoods.filter(g => marketBias[g] >= 6).sort((a,b) => marketBias[b] - marketBias[a]);
    const guild = guilds.flatMap(g => guildGoods[g] ?? []);
    if (portSize === 'hub') {
        for (const good of ordinaryGoods) listed.add(good);
    } else if (portSize === 'port') {
        const imports = ordinaryGoods.filter(g => marketBias[g] < 0).sort((a,b) => marketBias[a] - marketBias[b]);
        for (const good of [...exports, ...guild, ...imports.slice(0, 2)]) listed.add(good);
    } else {
        const local = new Set([...exports, ...guild, ...byPrice]);
        for (const good of [...local].slice(0, 2)) listed.add(good);
    }
    for (const good of reliefGoods[systemId] ?? []) listed.add(good);
    for (const good of byPrice) {
        if (listed.size >= (portSize === 'port' ? 6 : 4)) break;
        listed.add(good);
    }
    if (goldLimit(id)) listed.add('gold');
    // Restricted counters keep their own licence and pricing rules.
    for (const good of commodityIds) if (!COMMODITIES[good].legal) listed.add(good);
    return listed;
}
const listings = new Map(MARKET_LOCATION_IDS.map(id => [id, marketListings(id)]));
export const marketLists = (port, good) => listings.get(port)?.has(good) ?? false;

const dealerStock = (id, good, supply) => good === 'gold' ? Math.min(goldLimit(id), supply) : supply;
export const createInitialMarket = (seed) => {
    const market = {};
    for (const locationId of MARKET_LOCATION_IDS) {
        market[locationId] = {};
        for (const commodityId of commodityIds) {
            const rng = seededRandom(`${seed}:${locationId}:${commodityId}`);
            const bias = LOCATIONS[locationId].marketBias?.[commodityId] ?? 0;
            const supply = clamp(Math.round(45 + bias + randomBetween(rng, -14, 14)), 4, 95);
            const demand = clamp(Math.round(48 - bias * 0.45 + randomBetween(rng, -12, 12)), 5, 95);
            market[locationId][commodityId] = {
                supply: dealerStock(locationId, commodityId, supply),
                demand,
                lastPrice: 0,
            };
        }
    }
    refreshAllPrices(market, seed, 0);
    return market;
};
// The unit removed from stock S is the unit returned to stock S-1.
// Compute the cycle once per order and round each crossing independently.
function stockCurve(locationId, commodityId, item, seed, economyClock, licensedSale = false, world) {
    const commodity = COMMODITIES[commodityId];
    const location = LOCATIONS[locationId];
    const bias = location.marketBias?.[commodityId] ?? 0;
    const normal = 48 + bias;
    const importPremium = careerLootTier(liveRegion(world, location.systemId, locationId)) * clamp((-bias - IMPORT_THRESHOLD) / IMPORT_RAMP, 0, 1);
    const depth = MARKET_DEPTH[commodityId] ?? Infinity;
    const cycleRng = seededRandom(`${seed}:${locationId}:${commodityId}:${Math.floor(economyClock / 180)}`);
    const cycle = randomBetween(cycleRng, -0.08, 0.08);
    const scale = commodity.basePrice * (1 + (item.eventBias ?? 0)) * (location.economy?.[commodityId] ?? 1)
        * (!commodity.legal && locationId !== 'rook' ? 1.1 : 1);
    const premium = !commodity.legal && !licensedSale ? BLACK_MARKET_PREMIUM : 1;
    return stock => {
        const pressure = clamp((item.demand - normal) / 85 + (normal - stock) / depth, -0.45, 0.8);
        const demandPremium = importPremium * clamp(1 + (normal - stock) / IMPORT_DEPTH, 0, 1);
        return Math.max(3, Math.round(scale * premium * (1 + pressure + demandPremium + cycle)));
    };
}
export const marketPrice = (locationId, commodityId, item, seed, economyClock, world) =>
    stockCurve(locationId, commodityId, item, seed, economyClock, false, world)(item.supply);
export function liveBid(world, locationId, commodityId) {
    const item = world.market[locationId]?.[commodityId];
    if (!item) return undefined;
    return stockCurve(locationId, commodityId, item, world.seed, world.economyClock, true, world)(item.supply + 1);
}
export const refreshAllPrices = (market, seed, economyClock, world) => {
    for (const locationId of MARKET_LOCATION_IDS) {
        for (const commodityId of commodityIds) {
            const item = market[locationId][commodityId];
            item.supply = dealerStock(locationId, commodityId, item.supply);
            item.lastPrice = marketPrice(locationId, commodityId, item, seed, economyClock, world);
        }
    }
};
export const tickEconomy = (world, seconds) => {
    const previousCycle = Math.floor(world.economyClock / 45);
    world.economyClock += seconds;
    const currentCycle = Math.floor(world.economyClock / 45);
    if (currentCycle === previousCycle)
        return;
    for (const locationId of MARKET_LOCATION_IDS) {
        for (const commodityId of commodityIds) {
            const item = world.market[locationId][commodityId];
            const rng = seededRandom(`${world.seed}:economy:${currentCycle}:${locationId}:${commodityId}`);
            const bias = LOCATIONS[locationId].marketBias?.[commodityId] ?? 0;
            const supplyTarget = clamp(48 + bias, 10, 90);
            const demandTarget = clamp(48 - bias * 0.45, 10, 90);
            const turnover = reliefGoods[LOCATIONS[locationId].systemId]?.includes(commodityId) ? .7 : .08;
            item.supply = commodityId === 'gold' ? Math.min(goldLimit(locationId), item.supply + 1)
                : clamp(Math.round(item.supply + (supplyTarget - item.supply) * turnover + randomBetween(rng, -3, 3)), 2, Math.max(99, item.supply));
            item.demand = clamp(Math.round(item.demand + (demandTarget - item.demand) * 0.08 + randomBetween(rng, -3, 3)), 2, 99);
        }
    }
    refreshAllPrices(world.market, world.seed, world.economyClock, world);
    return true;
};
const safeCargoNumber = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0
        ? Math.min(parsed, Number.MAX_SAFE_INTEGER)
        : 0;
};
export const cargoMass = (player) => {
    // Installed drones occupy their bay. Spare drones count once as cargo;
    // station storage and their equipment presentation records add no mass.
    let mass = Number(player?._inventoryCargoMass) || Object.values(player?.inventory?.items??{}).reduce((n,item)=>n+(!item.droneUnitId&&item.location?.kind==='cargo'?(equipmentRecord(item.id)?.mass??1):0),0);
    const drones = player?.droneFleet?.unitsById;
    for (const id of player?.droneFleet?.lockerIds??[]) if (drones[id]?.hull > 0 && drones[id].state !== 'destroyed'&&(!player.inventory?.items?.[`eq-${id}`]||player.inventory.items[`eq-${id}`].location?.kind==='cargo')) mass++;
    for (const item of Array.isArray(player?.sealedCargo) ? player.sealedCargo : []) {
        if (!item || typeof item !== 'object')
            continue;
        mass += safeCargoNumber(item.units);
    }
    for (const commodityId of commodityIds) {
        mass += safeCargoNumber(player?.cargo?.[commodityId]) * COMMODITIES[commodityId].mass;
    }
    return Number.isFinite(mass) ? mass : Number.MAX_SAFE_INTEGER;
};
export const cargoCapacity = (player) => getEffectiveShipStats(player).cargo;
export const cargoReserved = (player) => player?.droneFleet?.unitsById ? miningReservedMass(player.droneFleet) : 0;
export const cargoFree = (player) => Math.max(0, cargoCapacity(player) - cargoMass(player) - cargoReserved(player));

// These codes are intentionally short and data-only. UI callers can map them
// to localized copy without parsing a translated message, and a failed quote
// remains useful to previews as well as to the transaction path.
export const TRADE_FAILURE_REASONS = Object.freeze({
    INVALID_KIND: 'kind',
    INVALID_MARKET: 'market',
    INVALID_QUANTITY: 'quantity',
    NOT_STOCKED: 'unlisted',
    STOCK_EXHAUSTED: 'stock',
    INSUFFICIENT_CREDITS: 'credits',
    INSUFFICIENT_CAPACITY: 'capacity',
    NO_CARGO: 'cargo',
});

const worldFor = (source) => source?.world && typeof source.world === 'object' ? source.world : source;
const finitePositive = (value) => Number.isFinite(Number(value)) && Number(value) > 0;
const finiteNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : undefined;
const clockFor = (world) => {
    const time = finiteNumber(world?.time);
    if (time !== undefined)
        return time;
    const economyClock = finiteNumber(world?.economyClock);
    return economyClock;
};

// Market intel is deliberately sparse: a location appears only after the
// player has visited it. The normalizer also accepts the early numeric/price
// shapes so importing a hand-edited or pre-release save cannot crash the HUD.
export const normalizeMarketIntel = (candidate) => {
    const result = {};
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate))
        return result;
    for (const locationId of MARKET_LOCATION_IDS) {
        const source = candidate[locationId];
        if (!source || typeof source !== 'object' || Array.isArray(source))
            continue;
        const port = {};
        for (const commodityId of commodityIds) {
            const raw = source[commodityId];
            if (raw === undefined || raw === null)
                continue;
            const record = typeof raw === 'number' ? { price: raw } : raw;
            if (!record || typeof record !== 'object')
                continue;
            const price = finiteNumber(record.price ?? record.quote ?? record.lastPrice);
            if (!finitePositive(price))
                continue;
            const previousPrice = finiteNumber(record.previousPrice ?? record.previousQuote);
            const seenAt = finiteNumber(record.seenAt);
            port[commodityId] = {
                price,
                previousPrice: finitePositive(previousPrice) ? previousPrice : null,
                seenAt: seenAt === undefined ? null : seenAt,
                source: typeof record.source === 'string' && record.source ? record.source : 'visited',
            };
        }
        if (Object.keys(port).length)
            result[locationId] = port;
    }
    return result;
};

const ensureMarketIntel = (world) => {
    if (!world || typeof world !== 'object')
        return {};
    if (!world.marketIntel || typeof world.marketIntel !== 'object' || Array.isArray(world.marketIntel))
        world.marketIntel = {};
    return world.marketIntel;
};
const intelPrice = (record) => {
    const price = finiteNumber(typeof record === 'number' ? record : record?.price ?? record?.quote ?? record?.lastPrice);
    return finitePositive(price) ? price : undefined;
};
const directionFor = (price, previousPrice) => {
    if (!finitePositive(previousPrice))
        return 'new';
    if (price > previousPrice)
        return 'up';
    if (price < previousPrice)
        return 'down';
    return 'flat';
};

// Record the current quotes at a port. `world.time` is the game clock, which
// keeps age deterministic in tests and in offline play; callers may pass an
// explicit seenAt when importing a market observation.
export const recordMarketVisit = (worldOrSave, locationId, seenAt) => {
    const world = worldFor(worldOrSave);
    const market = world?.market?.[locationId];
    if (!market || !LOCATIONS[locationId])
        return {};
    const intel = ensureMarketIntel(world);
    const previous = intel[locationId] && typeof intel[locationId] === 'object' ? intel[locationId] : {};
    const timestamp = finiteNumber(seenAt) ?? clockFor(world) ?? 0;
    const snapshot = {};
    for (const commodityId of commodityIds) {
        const item = market[commodityId];
        if (!item)
            continue;
        const livePrice = tutorialTradePrice(worldOrSave, locationId, commodityId) ?? liveBid(world, locationId, commodityId);
        if (!finitePositive(livePrice))
            continue;
        const previousPrice = intelPrice(previous[commodityId]);
        snapshot[commodityId] = {
            price: livePrice,
            previousPrice: previousPrice ?? null,
            seenAt: timestamp,
            source: 'visited',
        };
    }
    if (Object.keys(snapshot).length)
        intel[locationId] = snapshot;
    return snapshot;
};

const tradeMessage = (reason) => {
    switch (reason) {
        case TRADE_FAILURE_REASONS.NOT_STOCKED:
            return t('Not stocked here');
        case TRADE_FAILURE_REASONS.STOCK_EXHAUSTED:
            return t('Market stock exhausted.');
        case TRADE_FAILURE_REASONS.INSUFFICIENT_CREDITS:
            return t('Insufficient credits.');
        case TRADE_FAILURE_REASONS.INSUFFICIENT_CAPACITY:
            return t('Cargo hold has insufficient free mass.');
        case TRADE_FAILURE_REASONS.NO_CARGO:
            return t('No matching cargo in the hold.');
        case TRADE_FAILURE_REASONS.INVALID_QUANTITY:
            return t('Enter a positive quantity.');
        case TRADE_FAILURE_REASONS.INVALID_MARKET:
            return t('Market unavailable.');
        default:
            return t('Trade unavailable.');
    }
};

const emptyTradeQuote = (save, locationId, commodityId, kind, requestedQuantity, unitPrice, reason) => {
    const player = save?.player;
    const postCargoMass = player ? cargoMass(player) : 0;
    const postCargoFreeMass = player ? cargoFree(player) : 0;
    const postCredits = finiteNumber(player?.credits) ?? 0;
    return {
        ok: false,
        reason,
        failureReason: reason,
        locationId,
        commodityId,
        kind,
        requestedQuantity,
        quantity: 0,
        executableQuantity: 0,
        unitPrice: finitePositive(unitPrice) ? Number(unitPrice) : 0,
        total: 0,
        massDelta: 0,
        postCredits,
        postCargoMass,
        postCargoFreeMass,
    };
};

// Quote and execute through the same arithmetic. This function has no writes:
// callers can safely render a preview, clamp a quantity control, or compare a
// route without changing market supply, demand, cargo, or credits.
export const quoteCommodityTrade = (save, locationId, commodityId, kind, requestedQuantity = 1) => {
    const isBuy = kind === 'buy' || kind === 'den-buy';
    const isSell = kind === 'sell' || kind === 'den-sell';
    if (!isBuy && !isSell)
        return emptyTradeQuote(save, locationId, commodityId, kind, requestedQuantity, 0, TRADE_FAILURE_REASONS.INVALID_KIND);
    const item = save?.world?.market?.[locationId]?.[commodityId];
    const commodity = COMMODITIES[commodityId];
    const player = save?.player;
    if (!item || !commodity || !player || !finitePositive(commodity.mass))
        return emptyTradeQuote(save, locationId, commodityId, kind, requestedQuantity, 0, TRADE_FAILURE_REASONS.INVALID_MARKET);
    if (kind.startsWith('den-') && commodity.legal)
        return emptyTradeQuote(save, locationId, commodityId, kind, requestedQuantity, 0, TRADE_FAILURE_REASONS.INVALID_MARKET);
    if (isBuy && !marketLists(locationId, commodityId))
        return emptyTradeQuote(save, locationId, commodityId, kind, requestedQuantity, 0, TRADE_FAILURE_REASONS.NOT_STOCKED);
    const fixed = tutorialTradePrice(save, locationId, commodityId);
    const { seed, economyClock } = save.world;
    const curve = stockCurve(locationId, commodityId, item, seed, economyClock, kind === 'sell', save.world);
    const unitAt = offset => fixed ?? curve(item.supply + (isBuy ? -offset : offset + 1));
    const price = unitAt(0);
    if (!finitePositive(price))
        return emptyTradeQuote(save, locationId, commodityId, kind, requestedQuantity, price, TRADE_FAILURE_REASONS.INVALID_MARKET);
    const requested = finiteNumber(requestedQuantity);
    if (requested === undefined || requested <= 0)
        return emptyTradeQuote(save, locationId, commodityId, kind, requestedQuantity, price, TRADE_FAILURE_REASONS.INVALID_QUANTITY);
    const requestedUnits = Math.floor(requested);
    if (requestedUnits <= 0)
        return emptyTradeQuote(save, locationId, commodityId, kind, requestedQuantity, price, TRADE_FAILURE_REASONS.INVALID_QUANTITY);
    const credits = Math.max(0, finiteNumber(player.credits) ?? 0);
    const currentMass = cargoMass(player);
    const capacity = cargoCapacity(player);
    const currentFree = Math.max(0, capacity - currentMass - cargoReserved(player));
    let quantity;
    let total = 0;
    let reason;
    if (isBuy) {
        const stock = Math.max(0, Math.floor(finiteNumber(item.supply) ?? 0));
        const byCapacity = Math.max(0, Math.floor(currentFree / commodity.mass));
        const limit = Math.min(requestedUnits, stock, byCapacity);
        for (quantity = 0; quantity < limit; quantity++) {
            const next = unitAt(quantity);
            if (total + next > credits) break;
            total += next;
        }
        if (quantity <= 0) {
            if (stock <= 0)
                reason = TRADE_FAILURE_REASONS.STOCK_EXHAUSTED;
            else if (credits < price)
                reason = TRADE_FAILURE_REASONS.INSUFFICIENT_CREDITS;
            else
                reason = TRADE_FAILURE_REASONS.INSUFFICIENT_CAPACITY;
        }
    }
    else {
        const owned = Math.max(0, Math.floor(finiteNumber(player.cargo?.[commodityId]) ?? 0));
        quantity = Math.max(0, Math.min(requestedUnits, owned));
        for (let i = 0; i < quantity; i++) total += unitAt(i);
        if (quantity <= 0)
            reason = TRADE_FAILURE_REASONS.NO_CARGO;
    }
    if (quantity <= 0)
        return emptyTradeQuote(save, locationId, commodityId, kind, requestedQuantity, price, reason);

    const massDelta = (isBuy ? 1 : -1) * commodity.mass * quantity;
    const postCredits = credits + (isBuy ? -total : total);
    const postCargoMass = currentMass + massDelta;
    const postCargoFreeMass = Math.max(0, capacity - postCargoMass - cargoReserved(player));
    return {
        ok: true,
        reason: null,
        failureReason: null,
        locationId,
        commodityId,
        kind,
        requestedQuantity,
        quantity,
        executableQuantity: quantity,
        unitPrice: price,
        total,
        massDelta,
        postCredits,
        postCargoMass,
        postCargoFreeMass,
    };
};

const executeTradeQuote = (save, quote) => {
    if (!quote.ok)
        return { ...quote, message: tradeMessage(quote.reason) };
    const item = save.world.market[quote.locationId][quote.commodityId];
    const commodity = COMMODITIES[quote.commodityId];
    const isBuy = quote.kind === 'buy' || quote.kind === 'den-buy';
    if (isBuy) {
        save.player.credits -= quote.total;
        recordSortieCredit(save, -quote.total, 'trades');
        save.player.cargo[quote.commodityId] = (save.player.cargo[quote.commodityId] ?? 0) + quote.quantity;
        item.supply -= quote.quantity;
    }
    else {
        save.player.credits += quote.total;
        recordSortieCredit(save, quote.total, 'trades');
        save.player.cargo[quote.commodityId] = (save.player.cargo[quote.commodityId] ?? 0) - quote.quantity;
        // Never clip an ordinary sale at 99. A split buyback must traverse
        // every level, including overflow, even after a save and reload.
        item.supply = dealerStock(quote.locationId, quote.commodityId, item.supply + quote.quantity);
    }
    item.lastPrice = marketPrice(quote.locationId, quote.commodityId, item, save.world.seed, save.world.economyClock, save.world);
    save.player.stats.trades += quote.quantity;
    // Net licensed deliveries, once per trip. Splitting a sale, reloading or
    // buying and selling at the same counter cannot earn extra standing.
    const trip = save.world.sortie;
    if (commodity.legal && trip?.dockedAt === quote.locationId && trip.originId !== quote.locationId && !trip.supplyCredited) {
        trip.netImports = (trip.netImports ?? 0) + (isBuy ? -quote.quantity : quote.quantity);
        const sponsor = supplySponsor(quote.locationId);
        if (sponsor && trip.netImports >= 10) {
            earnStanding(save.player, sponsor, 1);
            trip.supplyCredited = true;
        }
    }
    if (!isBuy && quote.commodityId === 'gold') {
        // The exchange tips the syndicate: pirates converge on the Shardbelt to
        // hunt the lucky miner while the sale is still fresh.
        save.world.goldHeatUntil = save.world.time + GOLD_HEAT_SECONDS;
    }
    return {
        ...quote,
        message: isBuy
            ? t('Loaded {quantity} {commodity}.', { quantity: quote.quantity, commodity: t(commodity.name) })
            : t('Sold {quantity} {commodity}.', { quantity: quote.quantity, commodity: t(commodity.name) }),
    };
};

export const tradeCommodity = (save, locationId, commodityId, kind, quantity = 1) =>
    executeTradeQuote(save, quoteCommodityTrade(save, locationId, commodityId, kind, quantity));
export const buyCommodity = (save, locationId, commodityId, quantity) => tradeCommodity(save, locationId, commodityId, 'buy', quantity);
// A delivered NPC cargo softens the destination market: the inbound stock
// lands on the exchange and also meets local demand. Deterministic — supply/
// demand math, no rng. Traders call this when their trade task reaches a port
// (see shipAI.legTick); smugglers deliberately bypass the licensed market.
export const deliverCargo = (market, locationId, cargo, seed, economyClock, world) => {
    const prices = market?.[locationId];
    if (!prices)
        return;
    for (const [commodityId, qty] of Object.entries(cargo ?? {})) {
        if (qty <= 0)
            continue;
        const item = prices[commodityId];
        if (!item)
            continue;
        item.supply = dealerStock(locationId, commodityId, Math.min(Math.max(99, item.supply), item.supply + Math.ceil(qty * 0.8)));
        item.demand = clamp(item.demand - Math.ceil(qty * 0.3), 0, 99);
        item.lastPrice = marketPrice(locationId, commodityId, item, seed, economyClock, world);
    }
};
export const sellCommodity = (save, locationId, commodityId, quantity) => tradeCommodity(save, locationId, commodityId, 'sell', quantity);

const routeSort = (a, b) => {
    const byMass = b.profitPerMass - a.profitPerMass;
    if (byMass)
        return byMass;
    const byUnit = b.profitPerUnit - a.profitPerUnit;
    if (byUnit)
        return byUnit;
    const destinationA = String(a.destinationId);
    const destinationB = String(b.destinationId);
    if (destinationA < destinationB)
        return -1;
    if (destinationA > destinationB)
        return 1;
    const commodityA = String(a.commodityId);
    const commodityB = String(b.commodityId);
    return commodityA < commodityB ? -1 : commodityA > commodityB ? 1 : 0;
};
const routeCommodityIds = (commodityId) => commodityId === undefined
    ? commodityIds
    : COMMODITIES[commodityId]
        ? [commodityId]
        : [];

// Return the prices the pilot has actually learned, never silently filling
// missing destinations from the live market. This keeps route advice honest:
// a bartender can only repeat a price someone has brought back from that port.
export const knownMarketQuotes = (worldOrSave, commodityId, originId) => {
    const world = worldFor(worldOrSave);
    const intel = world?.marketIntel;
    if (!intel || typeof intel !== 'object' || Array.isArray(intel))
        return [];
    const now = clockFor(world);
    const result = [];
    for (const locationId of MARKET_LOCATION_IDS) {
        if (originId && locationId === originId)
            continue;
        const port = intel[locationId];
        if (!port || typeof port !== 'object' || Array.isArray(port))
            continue;
        for (const id of routeCommodityIds(commodityId)) {
            const entry = port[id];
            const price = intelPrice(entry);
            if (price === undefined)
                continue;
            const previousPrice = finiteNumber(entry?.previousPrice ?? entry?.previousQuote);
            const seenAt = finiteNumber(entry?.seenAt);
            result.push({
                locationId,
                commodityId: id,
                price,
                quote: price,
                seenAt: seenAt ?? null,
                previousPrice: finitePositive(previousPrice) ? previousPrice : null,
                source: typeof entry?.source === 'string' && entry.source ? entry.source : 'visited',
                direction: directionFor(price, previousPrice),
                ageSeconds: seenAt !== undefined && now !== undefined ? Math.max(0, now - seenAt) : null,
            });
        }
    }
    return result;
};

const livePriceFor = (world, locationId, commodityId) => {
    const item = world?.market?.[locationId]?.[commodityId];
    const price = finiteNumber(item?.lastPrice);
    return finitePositive(price) ? price : undefined;
};
const routeRecord = ({ originId, destinationId, commodityId, buyPrice, sellPrice, source, seenAt, previousPrice, includeCreditAliases = false }) => {
    const profitPerUnit = sellPrice - buyPrice;
    const profitPerMass = profitPerUnit / COMMODITIES[commodityId].mass;
    const route = {
        originId,
        destinationId,
        commodityId,
        buyPrice,
        sellPrice,
        profitPerUnit,
        profitPerMass,
    };
    // Known routes are also consumed by copy that labels the margin in
    // credits. Keep these aliases off live route rows so their public shape
    // stays the seven fields used by the bartender route contract.
    if (includeCreditAliases) {
        route.creditsPerUnit = profitPerUnit;
        route.creditsPerMass = profitPerMass;
    }
    if (source)
        route.source = source;
    if (seenAt !== undefined)
        route.seenAt = seenAt;
    if (previousPrice !== undefined)
        route.previousPrice = previousPrice;
    return route;
};

// Find the most attractive positive route using the origin's known/current
// quote and destination intel. If the player has not recorded the origin yet,
// being docked there still makes its live price a truthful buy quote.
export const bestKnownTradeRoute = (worldOrSave, originId, commodityId) => {
    const world = worldFor(worldOrSave);
    if (!world?.market?.[originId] || !LOCATIONS[originId])
        return undefined;
    const routes = [];
    for (const id of routeCommodityIds(commodityId)) {
        if (!marketLists(originId, id) || !world.market[originId][id]?.supply) continue;
        const buyPrice = tutorialTradePrice(worldOrSave, originId, id) ?? livePriceFor(world, originId, id);
        if (buyPrice === undefined)
            continue;
        for (const quote of knownMarketQuotes(world, id, originId)) {
            if (quote.price <= buyPrice)
                continue;
            routes.push(routeRecord({
                originId,
                destinationId: quote.locationId,
                commodityId: id,
                buyPrice,
                sellPrice: quote.price,
                source: quote.source,
                seenAt: quote.seenAt,
                previousPrice: quote.previousPrice,
                includeCreditAliases: true,
            }));
        }
    }
    routes.sort(routeSort);
    return routes[0];
};

// Bartender route advice is based on the live market at every dock and legal
// cargo only. It intentionally does not use stale intel: the returned route is
// executable now, subject to the player's credits, hold, and stock.
export const currentProfitableRoutes = (worldOrSave, originId, limit = 3) => {
    const world = worldFor(worldOrSave);
    if (!world?.market?.[originId] || !LOCATIONS[originId])
        return [];
    const routes = [];
    for (const id of commodityIds) {
        const commodity = COMMODITIES[id];
        if (!commodity.legal || !marketLists(originId, id))
            continue;
        const originItem = world.market[originId][id];
        const buyPrice = tutorialTradePrice(worldOrSave, originId, id) ?? livePriceFor(world, originId, id);
        if (buyPrice === undefined)
            continue;
        if (finiteNumber(originItem?.supply) !== undefined && originItem.supply <= 0)
            continue;
        for (const destinationId of MARKET_LOCATION_IDS) {
            if (destinationId === originId)
                continue;
            const sellPrice = tutorialTradePrice(worldOrSave, destinationId, id) ?? liveBid(world, destinationId, id);
            if (sellPrice === undefined || sellPrice <= buyPrice)
                continue;
            routes.push(routeRecord({ originId, destinationId, commodityId: id, buyPrice, sellPrice }));
        }
    }
    routes.sort(routeSort);
    const count = Math.max(0, Math.floor(finiteNumber(limit) ?? 3));
    return routes.slice(0, count);
};
