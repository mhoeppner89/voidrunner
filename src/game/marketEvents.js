import {COMMODITIES, LOCATIONS, MARKET_LOCATION_IDS, marketLocationIdsForSystem} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {marketPrice} from './economy.js';
import {clamp, pick, randomInt, seededRandom} from './random.js';
import {getLanguage, t} from './i18n.js';
import {independentFlight} from './pilotLog.js';

const FADE = 300;
const SECTOR_DELAY = 120;
const sector = port => SYSTEMS[LOCATIONS[port].systemId].sectorId;
const sectors = new Set(MARKET_LOCATION_IDS.map(sector));
const nextStart = (seed, now) => now + 60 * randomInt(seededRandom(seed + ':market-delay:' + now), 15, 25);

// A port's strongest imbalance determines the consignment. Keep scarce gold
// out of ordinary export lots. Only ore producers have bullion on the desk.
export function goodsAt(port, kind) {
    const location = LOCATIONS[port];
    const bias = location.marketBias ?? {};
    const goods = Object.keys(bias).filter(id => COMMODITIES[id]?.legal && id !== 'gold')
        .sort((a,b) => bias[a] - bias[b]);
    const incoming = goods[0], outgoing = goods.at(-1);
    const imports = bias[incoming] < 0, exports = bias[outgoing] > 0;
    switch (kind) {
        case 'convoy': return imports && {[incoming]: .30};
        case 'strike': return location.guilds?.includes('mining') && location.economy?.ore < 1 && {ore: .25};
        case 'blockade': return location.security.danger >= .45 && imports && exports && {[incoming]: .40, [outgoing]: -.20};
        case 'festival': return {food: .30, luxuries: .30};
        case 'glut': return exports && {[outgoing]: -.25};
    }
}

// Reports come on a schedule. A freighter lost in flight doesn't wait for one,
// so it has its own two places. No sector has more than one of each.
function room(state, port, lost = false) {
    const same = state.active.filter(e => !!e.good === lost);
    return same.length < 2 && !same.some(e => sector(e.port) === sector(port))
        && !state.active.some(e => e.port === port);
}

// A derived value like lastPrice. Rebuild both on load and as the effect
// fades so deliveries, quotes and the counter use the very same stock curve.
function reprice(world, event) {
    const strength = clamp((event.until + FADE - Math.floor(world.time)) / FADE, 0, 1);
    for (const [id, bias] of Object.entries(event.goods)) {
        const item = world.market[event.port][id];
        if (strength) item.eventBias = bias * strength;
        else delete item.eventBias;
        item.lastPrice = marketPrice(event.port, id, item, world.seed, world.economyClock);
    }
}

export function createMarketEvents(seed, now = 0) {
    return {active: [], protectedSectors: [], nextAt: nextStart(seed, now)};
}

// What the buyer at the other end was really waiting for. Gold and contraband
// never leave a shortage, and neither do goods the port sells itself.
const awaited = (port, id) => !!COMMODITIES[id]?.legal && id !== 'gold' && !((LOCATIONS[port].marketBias?.[id] ?? 0) > 0);

function addEvent(state, event) {
    // A loss is what people talk about first.
    if (event.good) state.active.unshift(event);
    else state.active.push(event);
    return event;
}

export function restoreMarketEvents(world, raw) {
    const now = world.time;
    const state = world.marketEvents = createMarketEvents(world.seed, now);
    for (const port of Object.values(world.market))
        for (const item of Object.values(port)) delete item.eventBias;
    if (!raw) return;
    if (Number.isFinite(raw.nextAt) && raw.nextAt >= 0 && raw.nextAt <= now + 1500) state.nextAt = raw.nextAt;
    if (Array.isArray(raw.protectedSectors))
        state.protectedSectors = [...sectors].filter(id => raw.protectedSectors.includes(id));
    if (!Array.isArray(raw.active)) return;
    for (const entry of raw.active.slice(0, 4)) {
        const {kind, port, at, until, good, units, net, vessel} = entry ?? {};
        const lost = kind === 'convoy' && good !== undefined;
        if (!MARKET_LOCATION_IDS.includes(port) || !room(state, port, lost) || !Number.isFinite(at) || at < 0 || at > now
            || !Number.isFinite(until) || until < at + (lost ? 0 : 1200) || until > at + 2400 || until + FADE <= now) continue;
        if (lost && (typeof good !== 'string' || !awaited(port, good) || !Number.isInteger(units) || units < 1 || units > 200
            || !Number.isInteger(net) || typeof vessel !== 'string')) continue;
        const goods = lost ? {[good]: .30} : goodsAt(port, kind);
        if (!goods) continue;
        const heard = {};
        for (const channel of ['traffic', 'patron']) {
            const when = entry.heard?.[channel];
            if (Number.isFinite(when) && when >= at && when <= now) heard[channel] = when;
        }
        const event = {kind, port, goods, at, until, heard};
        if (lost) Object.assign(event, {good, units, net, vessel:vessel.slice(0, 64)});
        if (entry.supplier === true) event.supplier = true;
        reprice(world, addEvent(state, event));
    }
}

const duration = (seed, at) => 60 * randomInt(seededRandom(seed + ':market-duration:' + at), 20, 40);

// A convoy the pilot saved covers the next loss in the same sector.
function spared(state, port) {
    const protection = state.protectedSectors.indexOf(sector(port));
    if (protection < 0) return false;
    state.protectedSectors.splice(protection, 1);
    return true;
}

export function startMarketEvent(world, kind, port) {
    const state = world.marketEvents;
    if (!MARKET_LOCATION_IDS.includes(port) || !room(state, port)) return;
    const goods = goodsAt(port, kind);
    if (!goods) return;
    const at = Math.floor(world.time);
    state.nextAt = nextStart(world.seed, at);
    if (kind === 'convoy' && spared(state, port)) return;
    const event = {kind, port, goods, at, until: at + duration(world.seed, at), heard: {}};
    if (kind === 'strike') {
        const item = world.market[port].ore;
        item.supply = Math.floor(item.supply / 2);
    }
    reprice(world, addEvent(state, event));
    return event;
}

export function tickMarketEvents(save) {
    const {world, player} = save;
    const {active, nextAt} = world.marketEvents;
    for (let i = active.length - 1; i >= 0; i--) {
        const event = active[i];
        if (world.time <= event.until) continue;
        reprice(world, event);
        if (world.time >= event.until + FADE) active.splice(i, 1);
    }
    // A due report waits for a slot, including the last five minutes of fade.
    if (world.time < nextAt || active.filter(event => !event.good).length >= 2) return;
    const rng = seededRandom(world.seed + ':market-news:' + nextAt);
    const open = MARKET_LOCATION_IDS.filter(port => room(world.marketEvents, port));
    const local = open.filter(port => sector(port) === SYSTEMS[player.systemId].sectorId);
    const ports = local.length ? local : open;
    const kinds = Object.keys(MARKET_RADIO).filter(kind => ports.some(port => goodsAt(port, kind)));
    const kind = pick(rng, kinds);
    const candidates = ports.filter(port => goodsAt(port, kind));
    return startMarketEvent(world, kind, pick(rng, candidates));
}

// Convoys and escorted freighters carry goods somebody ordered. A distress
// call fails with its last freighter, which was on its way to a port nearby.
function consignment(session, ship) {
    if (ship.role !== 'trader' && ship.role !== 'miner') return;
    const lead = ship.convoyLeader ?? ship;
    if (ship.distressVariant === 'convoy') {
        if (session.ships.some(other => other !== ship && other.distressEventId === ship.distressEventId
            && other.distressRole !== 'pirate' && other.hull > 0)) return;
        return marketLocationIdsForSystem(session.save.player.systemId);
    }
    if (!['drover', 'caravan'].includes(ship.variant) && !ship.schedule?.escorted) return;
    return [lead.schedule?.destinationId ?? lead.task?.port ?? lead.task?.prior?.port];
}

// The port goes without exactly what this ship had aboard. Pods the crew lost
// earlier are already out of its hold, and an empty ship leaves nobody short.
export function convoyLost(session, ship) {
    const {save} = session, {world} = save;
    if (session.arena || session.activeRace || !independentFlight(save) || save.player.raceReturn || save.player.dockedAt
        || ship.captured || ship.storyRole || ship.regularShip) return;
    const aboard = Object.entries(ship.cargo ?? {}).filter(([, units]) => units >= 1).sort((a, b) => b[1] - a[1]);
    const state = world.marketEvents;
    for (const [good, count] of aboard) {
        const port = consignment(session, ship)?.find(id => MARKET_LOCATION_IDS.includes(id) && awaited(id, good));
        if (!port) continue;
        if (!room(state, port, true) || spared(state, port)) return;
        const at = Math.floor(world.time), units = Math.floor(count);
        const event = {kind: 'convoy', port, goods: {[good]: .30}, good, units, net: 0, vessel: ship.name,
            at, until: at + duration(world.seed, at), heard: {}};
        const item = world.market[port][good];
        item.supply -= Math.min(units, Math.floor(item.supply / 2));
        reprice(world, addEvent(state, event));
        return event;
    }
}

export const stillShort = event => clamp(event.units - event.net, 0, event.units);

// Replacement cargo counts against what was lost. Purchases at the counter
// count the other way, so the same crates can't be delivered twice. Prices
// settle back over the usual five minutes once the order is filled.
export function relieveShortage(save, {locationId, commodityId, kind, quantity}) {
    const {world} = save;
    const event = world.marketEvents.active.find(e => e.port === locationId && e.good === commodityId && world.time <= e.until);
    if (!event) return;
    event.net += kind === 'sell' ? quantity : -quantity;
    if (!stillShort(event)) event.until = world.time;
}

export function protectConvoy(save) {
    const protectedSectors = save.world.marketEvents.protectedSectors;
    const id = SYSTEMS[save.player.systemId].sectorId;
    if (!protectedSectors.includes(id)) protectedSectors.push(id);
}

export const MARKET_RADIO = {
    convoy: 'We lost the inbound convoy. Can anyone bring us {good}?',
    strike: "Miners walked off shift. Don't count on ore from us.",
    blockade: 'Pirates are turning freighters back. We need supplies.',
    festival: 'Festival crowds are already here. Who’s bringing the food?',
    glut: 'Our warehouses are full. We’ll take any hauler with an empty hold.',
};
export const MARKET_RUMOURS = {
    convoy: "A convoy went missing out here. Whoever lost it is paying well now.",
    strike: "Miners out here walked off the job. Ore's going to cost you.",
    blockade: "Pirates have a port bottled up out here. Anyone who gets through names their price.",
    festival: "There's a festival on out here. They'll eat and drink anything you bring.",
    glut: "Somebody's warehouses are overflowing. Cheap cargo, if you find them first.",
};

export function marketReport(save, channel) {
    const system = save.player.systemId;
    return save.world.marketEvents?.active.find(event => (channel === 'tip' || event.heard[channel] === undefined)
        && (LOCATIONS[event.port].systemId === system || channel !== 'traffic'
            && sector(event.port) === SYSTEMS[system]?.sectorId && save.world.time - event.at >= SECTOR_DELAY));
}

export function marketLine(event, channel) {
    if (channel === 'patron') return t(MARKET_RUMOURS[event.kind]);
    const good = Object.keys(event.goods)[0];
    // English speech names cargo in lower case; German nouns keep their capital.
    const name = t(COMMODITIES[good].name);
    return t(MARKET_RADIO[event.kind], {good: getLanguage() === 'de' ? name : name.toLowerCase()});
}
