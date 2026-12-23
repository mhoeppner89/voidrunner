import {COMMODITIES, LOCATIONS, MARKET_LOCATION_IDS} from './data.js';
import {SYSTEMS} from './galaxy.js';
import {marketPrice} from './economy.js';
import {clamp, pick, randomInt, seededRandom} from './random.js';
import {getLanguage, t} from './i18n.js';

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

function room(state, port) {
    return state.active.length < 2 && !state.active.some(e => sector(e.port) === sector(port));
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
    for (const entry of raw.active.slice(0, 2)) {
        const {kind, port, at, until} = entry ?? {};
        if (!MARKET_LOCATION_IDS.includes(port) || !room(state, port) || !Number.isFinite(at) || at < 0 || at > now
            || !Number.isFinite(until) || until < at + 1200 || until > at + 2400 || until + FADE <= now) continue;
        const goods = goodsAt(port, kind);
        if (!goods) continue;
        const heard = {};
        for (const channel of ['traffic', 'patron']) {
            const when = entry.heard?.[channel];
            if (Number.isFinite(when) && when >= at && when <= now) heard[channel] = when;
        }
        const event = {kind, port, goods, at, until, heard};
        if (entry.supplier === true) event.supplier = true;
        state.active.push(event);
        reprice(world, event);
    }
}

export function startMarketEvent(world, kind, port) {
    const state = world.marketEvents;
    if (!MARKET_LOCATION_IDS.includes(port) || !room(state, port)) return;
    const goods = goodsAt(port, kind);
    if (!goods) return;
    const at = Math.floor(world.time);
    state.nextAt = nextStart(world.seed, at);
    const protection = state.protectedSectors.indexOf(sector(port));
    if (kind === 'convoy' && protection >= 0) {
        state.protectedSectors.splice(protection, 1);
        return;
    }
    const rng = seededRandom(world.seed + ':market-duration:' + at);
    const event = {kind, port, goods, at, until: at + 60 * randomInt(rng, 20, 40), heard: {}};
    if (kind === 'strike') {
        const item = world.market[port].ore;
        item.supply = Math.floor(item.supply / 2);
    }
    state.active.push(event);
    reprice(world, event);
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
    if (world.time < nextAt || active.length >= 2) return;
    const rng = seededRandom(world.seed + ':market-news:' + nextAt);
    const open = MARKET_LOCATION_IDS.filter(port => room(world.marketEvents, port));
    const local = open.filter(port => sector(port) === SYSTEMS[player.systemId].sectorId);
    const ports = local.length ? local : open;
    const kinds = Object.keys(MARKET_RADIO).filter(kind => ports.some(port => goodsAt(port, kind)));
    const kind = pick(rng, kinds);
    const candidates = ports.filter(port => goodsAt(port, kind));
    return startMarketEvent(world, kind, pick(rng, candidates));
}

export function convoyLost(session, ship) {
    if (session.arena || session.activeRace || session.save.player.raceReturn || session.save.player.dockedAt || ship.captured
        || ship.role !== 'trader' || !['drover', 'caravan'].includes(ship.variant)) return;
    const lead = ship.convoyLeader ?? ship;
    const port = lead.schedule?.destinationId ?? lead.task?.port ?? lead.task?.prior?.port;
    return startMarketEvent(session.save.world, 'convoy', port);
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
