// Six of the bar regulars lead their own lives. They move between the ports of
// Helios Verge on fixed flight time, so everybody at a table can say truthfully
// where the others are. All consequences are dated facts in world.regulars.
import {isTutorialActive} from './tutorialCampaign.js';

export const CAST = ['gage', 'suki', 'pearl', 'amos', 'kit', 'cass'];
export const regularId = key => 'regular-' + key;
export const regularKey = id => CAST.find(key => regularId(key) === id);
export const ROLES = {gage:'Card dealer', suki:'Freighter captain', pearl:'Buys and sells news',
    amos:'Retired customs officer', kit:'Deals in anything', cass:'Yard mechanic'};
export const NAMES = {gage:'Gage Okoro', suki:'Suki Ahn', pearl:'Pearl Rowan', amos:'Amos Pike', kit:'Kit Sayer', cass:'Cass Ward'};
export const RUN_SITE = 'helios-verge--crosswind-point';

// A stay is long enough to finish an errand elsewhere and still meet the
// same person in the port they named.
export const STAY = 900;
const ROUNDS = {
    gage: ['helix', 'helix', 'vesper', 'helix'],
    suki: ['azure', 'helix', 'rook', 'vesper'],
    pearl: ['vesper', 'azure', 'helix', 'helix'],
    amos: ['rook', 'cairn', 'helix', 'rook'],
    kit: ['vesper', 'rook', 'cairn', 'cairn'],
    cass: ['helix', 'vesper', 'rook', 'azure'],
};
const BARS = ['helix', 'azure', 'vesper', 'rook', 'cairn'];

const table = ['drifter', 'docker', 'stock-traffic', 'crew'];
// Gage deals at Helix. Everyone else leaves that chair to him while he is in.
const SEATS = {
    helix: {dealer:['drifter'], counter:['lane-patron', 'stock-traffic', 'drifter'], opponent:['crew'], third:table},
    azure: {rail:['lane-patron'], sheller:['crew'], storyteller:['drifter', 'stock-traffic'], counter:['drifter']},
    vesper: {counter:['lane-patron'], bettor:table, opponent:table},
};

// A rescued captain takes a chair with its own prop, or joins a card game.
const guestSeat = (port, slot, rig) => slot.startsWith('lounge') || ['rail', 'third', 'bettor'].includes(slot)
    || slot === 'counter' && !(port === 'azure' && rig === 'crew');

// Find a place for each of the cast around the other contacts in the room.
export function castSeats(port, contacts, cast, rigOf, guest) {
    const free = SEATS[port] ? Object.entries(SEATS[port]).filter(([slot]) =>
            !(contacts.includes('lane-patron') && ['counter', 'rail'].includes(slot))
            && !(port === 'azure' && slot === 'counter' && contacts.includes('stock-traffic')))
        : Array.from({length:Math.max(0, 4 - contacts.length)}, (_, i) => ['lounge' + (i + contacts.length), null]);
    let best = {};
    function place(index, seats) {
        if (Object.keys(seats).length > Object.keys(best).length) best = {...seats};
        if (index === cast.length || Object.keys(best).length === cast.length) return;
        for (const [slot, rigs] of free) {
            if (seats[slot] || rigs && !rigs.includes(rigOf(cast[index]))) continue;
            place(index + 1, {...seats, [slot]:cast[index]});
        }
        place(index + 1, seats);
    }
    place(0, {});
    // A visitor takes what is left and never moves anybody.
    const chair = guest && free.find(([slot]) => !best[slot] && guestSeat(port, slot, guest.rig));
    return chair ? {...best, [chair[0]]:guest} : best;
}

export function regularState(save) {
    return save.world.regulars ??= normalizeRegulars(undefined, save.world.time);
}
export const has = (save, fact) => save.world.regulars?.facts[fact] !== undefined;
export const since = (save, fact) => has(save, fact) ? save.world.time - save.world.regulars.facts[fact] : -1;
export function note(save, fact) {
    regularState(save).facts[fact] ??= save.world.time;
}

const clock = (value, now) => Number.isFinite(value) && value >= 0 && value <= now ? value : undefined;
const vector = (value, size) => Array.isArray(value) && value.length === size && value.every(Number.isFinite) ? [...value] : undefined;
const within = (value, low, high) => Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : undefined;

export function normalizeRegulars(raw, now = 0) {
    const state = {facts:{}, heard:[], wager:{n:0, purse:PURSE, at:now}};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return state;
    for (const [key, at] of Object.entries(raw.facts ?? {}))
        if (/^[a-z-]{1,40}$/.test(key) && clock(at, now) !== undefined) state.facts[key] = at;
    if (Array.isArray(raw.heard))
        state.heard = raw.heard.filter(key => typeof key === 'string' && key.length <= 80).slice(-300);
    const {n, purse, at, hand} = raw.wager ?? {};
    if (Number.isInteger(n) && n >= 0) state.wager.n = n;
    if (Number.isFinite(purse)) state.wager.purse = Math.round(within(purse, 0, 20000));
    state.wager.at = clock(at, now) ?? now;
    if (hand && STAKES.includes(hand.stake) && ['swap', 'bet', 'answer'].includes(hand.phase))
        state.wager.hand = {stake:hand.stake, phase:hand.phase, ...([0, 1, 2].includes(hand.swap) ? {swap:hand.swap} : {})};
    const here = raw.here;
    if (BARS.includes(here?.port) && clock(here.at, now) !== undefined && Array.isArray(here.cast))
        state.here = {port:here.port, at:here.at, cast:CAST.filter(key => here.cast.includes(key))};
    if (Number.isFinite(raw.ambushAt) && raw.ambushAt >= 0) state.ambushAt = raw.ambushAt;
    const run = raw.run;
    const position = vector(run?.position, 3);
    if (position && Number.isFinite(run.elapsed)) state.run = {
        position, rotation:vector(run.rotation, 4) ?? [0, 0, 0, 1], elapsed:within(run.elapsed, 0, 600), stall:within(run.stall, 0, 120) ?? 0,
        hull:within(run.hull, .01, 1) ?? 1, shield:within(run.shield, 0, 1) ?? 1,
        wave:Math.round(within(run.wave, 0, 5) ?? 0), live:Math.round(within(run.live, 0, 4) ?? 0),
        cass:run.cass === true, patrol:run.patrol === true,
        said:Array.isArray(run.said) ? run.said.filter(key => typeof key === 'string').slice(0, 20) : [],
    };
    return state;
}

export const PURSE = 4000;
export const STAKES = [100, 500, 1000];

// They belong to open play. The prologue, the Arena and races never see them.
export const regularsActive = save => !!save?.world && !save.arena && !isTutorialActive(save);

// Consequences that need time. The due moment is stored, not the landing that
// noticed it, so a reload or a long absence never changes the order of events.
const LATER = [
    ['cass-lent', 900, 'cass-licensed'],
    ['cass-kit', 900, 'cass-caught'],
    ['filters-dirty', 900, 'azure-sick'],
    ['kit-refused', 1200, 'azure-sick'],
    ['gage-willing', 600, 'gage-confessed'],
    ['statement-sold', 900, 'sale-known'],
    ['pearl-lied', 900, 'lie-found'],
];
export function settleRegulars(save) {
    if (!regularsActive(save) || !save.world.regulars) return;
    const {facts} = save.world.regulars, now = save.world.time;
    const job = 'kit-filters';
    if (facts['kit-job'] !== undefined && !save.activeMissions.some(m => m.id === job)) {
        const done = save.world.completedMissionIds.includes(job);
        const clean = facts['kit-clean'] !== undefined;
        const result = done ? clean ? 'filters-clean' : 'filters-dirty' : 'filters-lost';
        if (facts['filters-surrendered'] === undefined) facts[result] ??= now;
    }
    for (const [cause, delay, effect] of LATER) {
        if (facts[cause] === undefined || facts[effect] !== undefined || now - facts[cause] < delay) continue;
        if (cause === 'kit-refused' && facts['kit-reported'] !== undefined) continue;
        facts[effect] = facts[cause] + delay;
    }
    if (facts['run-saved'] !== undefined && facts['run-stalled'] !== undefined && facts['pump-delivered'] === undefined && facts['suki-lent'] === undefined
        && now - facts['run-saved'] >= STAY) facts['marigold-sold'] ??= now;
}

function placeOf(save, key, at) {
    const facts = save.world.regulars?.facts ?? {};
    const gone = facts['pearl-truth'] !== undefined || facts['statement-sold'] !== undefined || facts['marigold-sold'] !== undefined;
    if (key === 'gage' && gone) return 'cairn';
    if (key === 'suki') {
        if (facts['run-lost'] !== undefined || facts['marigold-sold'] !== undefined) return 'vesper';
        if (facts['run-accepted'] !== undefined && facts['run-saved'] === undefined) return RUN_SITE;
    }
    if (key === 'cass') {
        if (facts['cass-caught'] !== undefined) return 'rook';
        if (facts['cass-suki'] !== undefined && facts['run-lost'] === undefined && facts['marigold-sold'] === undefined)
            return placeOf(save, 'suki', at);
    }
    return ROUNDS[key][Math.floor(at / STAY) % 4];
}
export const whereIs = (save, key) => placeOf(save, key, save.world.time);
// The next port on the round, or undefined for somebody who has stopped moving.
export function whereNext(save, key) {
    const now = whereIs(save, key);
    for (let i = 1; i < 4; i++) {
        const next = placeOf(save, key, save.world.time + i * STAY);
        if (next !== now) return next;
    }
}

// Nobody leaves a room while the pilot is standing in it. Flight time is
// frozen at the dock, so the port and clock name one visit.
export function castAt(save, port, contacts = []) {
    if (!regularsActive(save) || !BARS.includes(port)) return [];
    const at = save.world.time, state = regularState(save);
    settleRegulars(save);
    if (state.here?.port !== port || state.here.at !== at)
        state.here = {port, at, cast:CAST.filter(key => whereIs(save, key) === port)};
    const seated = Object.values(castSeats(port, contacts, state.here.cast, key => RIGS[key]));
    return state.here.cast.filter(key => seated.includes(key));
}
// Match the costumes in barCustomers.js. Captains are listed by portrait.
export const CAPTAIN_RIGS = ['drifter', 'docker', 'docker', 'crew', 'drifter', 'stock-traffic'];
export const RIGS = {gage:'drifter', suki:'stock-traffic', pearl:'lane-patron', amos:'drifter', kit:'stock-traffic', cass:'crew'};

export const metRegular = (save, key) => save.world.npcMemory?.[regularId(key)]?.met === true;

// Spares fitted by the pilot come up once at a table. Reports outside open
// play are ignored, so callers do not have to check the mode.
export function noteBarFact(save, kind) {
    if (!regularsActive(save) || !['decoy', 'charge'].includes(kind)) return;
    note(save, 'used-' + kind);
}

// The one place that holds an open promise. It gets the chart marker.
export function regularDestination(save) {
    if (!regularsActive(save) || !has(save, 'run-accepted') || has(save, 'run-saved') || has(save, 'run-lost')) return;
    return RUN_SITE;
}
