// Explicit runtime board-cycle cache. No save schema change is required.
// Each world has its own cache; imported/restored saves cannot share entries.
const EMPTY_OFFERS = Object.freeze([]);

// Only a board that has never been handed to a reader can reuse its JSON.
// The first read (including a UI lookup or an in-place edit) or assignment
// restores an ordinary data property. No tracking on mission objects or on
// arrays held by callers. A newly generated board can start fresh.
const unreadBoards = new WeakMap();
function post(table, slots, id, board) {
    // Nest warrants can share a plan with the live encounter.
    if (!slots || !Array.isArray(board) || board.some(m => m?.nest)) {
        table[id] = board;
        return;
    }
    const expose = value => {
        slots.delete(id);
        Object.defineProperty(table, id, {value, writable:true, enumerable:true, configurable:true});
        return value;
    };
    const read = () => expose(board);
    slots.set(id, {board, read});
    Object.defineProperty(table, id, {get:read, set:expose, enumerable:true, configurable:true});
}

// Called only at creation and after hydration, before the save escapes.
export function trackNewBoards(table) {
    const slots = new Map();
    unreadBoards.set(table, slots);
    for (const id of Object.keys(table)) post(table, slots, id, table[id]);
}

export function postedBoardsJSON(table) {
    const slots = unreadBoards.get(table);
    if (!slots?.size) return;
    const fields = [];
    for (const id of Object.keys(table)) {
        const slot = slots.get(id);
        const json = slot && Object.getOwnPropertyDescriptor(table, id).get === slot.read
            ? (slot.json ??= JSON.stringify(slot.board)) : JSON.stringify(table[id]);
        if (json !== undefined) fields.push(JSON.stringify(id) + ':' + json);
    }
    return '{' + fields.join(',') + '}';
}

// Accepting a warrant or a mining claim removes duplicate postings across
// the galaxy. Check unchanged ports without opening all their boards.
export function removeConflictingOffers(table, conflicts) {
    const slots = unreadBoards.get(table);
    for (const id of Object.keys(table)) {
        const board = slots?.get(id)?.board ?? table[id];
        if (board.some(conflicts)) table[id] = board.filter(offer => !conflicts(offer));
    }
}

export function offerCycleFromId(offers, locationId) {
    const prefix = `${locationId}-`;
    for (const offer of offers) {
        if (offer?.authored || typeof offer?.id !== 'string'
            || !offer.id.startsWith(prefix)) continue;
        const end = offer.id.indexOf('-', prefix.length);
        if (end < 0) continue;
        const token = offer.id.slice(prefix.length, end);
        if (!/^\d+$/.test(token)) continue;
        const cycle = Number(token);
        if (Number.isSafeInteger(cycle)) return cycle;
    }
    return undefined;
}

/**
 * Preserve procedural generation and authored synchronization; avoid deriving
 * a cycle from IDs every simulation step. Array replacement invalidates a
 * board entry automatically. After an in-place external rewrite, use force.
 * An empty or race-only generated board is valid for its current cycle too.
 */
export function createMissionOfferRefresher({
    locationIds, generateOffers, syncAuthored, syncRaces, cycleSeconds = 150,
}) {
    if (!Array.isArray(locationIds) || typeof generateOffers !== 'function'
        || typeof syncAuthored !== 'function'
        || !Number.isFinite(cycleSeconds) || cycleSeconds <= 0) {
        throw new TypeError('Invalid mission offer refresher configuration.');
    }
    const worlds = new WeakMap();
    return function refreshMissionOffers(save, force = false) {
        const world = save.world;
        const slots = unreadBoards.get(world.offers);
        const authoredDirty = world.localContractOffersDirty === true;
        const racesDirty = world.raceOffersDirty === true;
        let boards = worlds.get(world);
        let remaining = boards && !force ? 1 : Infinity;
        if (!boards) worlds.set(world, boards = new Map());
        for (let index = 0; index < locationIds.length; index++) {
            const locationId = locationIds[index];
            const cycle = Math.floor(world.time / cycleSeconds + index / locationIds.length);
            const slot = slots?.get(locationId);
            const current = slot && Object.hasOwn(world.offers, locationId)
                ? slot.board : world.offers[locationId];
            const existing = Array.isArray(current) ? current : EMPTY_OFFERS;
            let entry = boards.get(locationId);
            if (!entry) {
                entry = { offers: undefined, cycle: undefined };
                boards.set(locationId, entry);
            }
            const knownCycle = entry.offers === existing
                ? entry.cycle : offerCycleFromId(existing, locationId);
            if (force || knownCycle !== cycle && remaining > 0) {
                remaining--;
                // Cache only successfully generated boards. A thrown generator
                // leaves the dirty flag set and can be retried on the next call.
                const next = generateOffers(locationId, save, cycle);
                post(world.offers, slots, locationId, next);
                entry.offers = next;
                entry.cycle = cycle;
            } else {
                let next = existing;
                if (authoredDirty) next = syncAuthored(next, locationId, save);
                if (racesDirty && syncRaces && next.some(offer => offer.kind === 'race'))
                    next = syncRaces(next, locationId, save);
                if (slot && (authoredDirty || racesDirty)) slot.json = undefined;
                if (next !== existing) {
                    // A refresh may retain a mission that a reader already holds.
                    post(world.offers, slot ? slots : null, locationId, next);
                }
                entry.offers = next;
                entry.cycle = knownCycle;
            }
        }
        if (authoredDirty) delete world.localContractOffersDirty;
        if (racesDirty && syncRaces) delete world.raceOffersDirty;
    };
}
