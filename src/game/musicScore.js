import { LOCATIONS } from './data.js';
import { SYSTEMS } from './galaxy.js';
import SPACE from './musicSpace.js';
import FLIGHT from './musicFlight.js';
import DOCKED from './musicDocked.js';
import BACKROADS from './musicBackroads.js';
import BEACONS from './musicBeacons.js';
import RECORDED from './musicRecorded.js';

// The score catalogue: every piece, which ones are cleared for live play,
// how the rotating contexts pace themselves and which theme each dock gets.
export const MUSIC_CONTEXTS = Object.freeze(['open', 'planet', 'field', 'graveyard', 'stealth', 'combat', 'station', 'race', 'story', 'title']);
const sectorHome = {'helios-march':'helios-verge', 'meridian-core':'meridian', 'acheron-reach':'acheron', 'pale-survey':'pale-ring', 'redwake-expanse':'redwake'};
function regionalPiece(piece) {
    if (piece.systems) {
        const systems = {...piece.systems};
        for (const system of Object.values(SYSTEMS)) {
            const weight = systems[sectorHome[system.sectorId]];
            if (weight) systems[system.id] ??= weight;
        }
        return {...piece, systems};
    }
    if (!piece.regions) return piece;
    const regions = {};
    for (const location of Object.values(LOCATIONS)) {
        const sector = SYSTEMS[location.systemId]?.sectorId;
        const reference = location.kind === 'field' || location.kind === 'rings'
            ? ({'redwake-expanse':'redwake-belt','pale-survey':'pale-rings','acheron-reach':'acheron-belt','meridian-core':'foundry-lanes'}[sector] ?? 'shardbelt')
            : location.kind === 'planet' ? (/ice|frost/.test(location.bodyKind) ? 'boreal' : location.bodyKind === 'ocean' ? 'azure' : 'vesper') : undefined;
        const weight = piece.regions[location.id] ?? piece.regions[location.authoredPortId] ?? piece.regions[reference];
        if (weight) regions[location.id] = weight;
    }
    return {...piece, regions};
}
export const MUSIC_PIECES = Object.freeze([...SPACE.map(regionalPiece), ...FLIGHT.map(regionalPiece), ...DOCKED, ...RECORDED, ...BEACONS, ...BACKROADS.map(regionalPiece)]);
export const PIECE_BY_ID = Object.freeze(Object.fromEntries(MUSIC_PIECES.map((piece) => [piece.id, piece])));
export const PIECES_BY_CONTEXT = Object.freeze(Object.fromEntries(MUSIC_CONTEXTS.map((context) => [context, MUSIC_PIECES.filter((piece) => piece.context === context)])));

// Rotating contexts: a piece plays for `minutes`, closes with its cadence,
// then the music rests (`rest`, seconds) before another piece begins.
// Contexts not listed (docked, stealth, combat) hold their piece.
export const ROTATION = Object.freeze({
    open: { minutes: [4, 7], rest: [60, 150] },
    planet: { minutes: [4, 6], rest: [45, 120] },
    field: { minutes: [4, 6], rest: [45, 120] },
    graveyard: { minutes: [4, 6], rest: [45, 120] },
});

// Keep previous recordings available for local review. Only approved tracks ship.
export const APPROVED_PIECES = new Set([...BEACONS, ...BACKROADS].map(piece => piece.id));
export const RETIRED_PIECES = new Set([
    'open-dry-gulch',
    'open-miles-of-amber', 'open-coffee-on-the-coals', 'open-sunday-at-the-depot', 'open-cottonwood-crossing',
    'open-starlight-on-the-range', 'open-rain-on-the-tin-roof', 'open-adobe-archways', 'open-haze-over-the-meridian', 'open-red-rock-first-light',
    'open-stellar-highway-bandit', 'open-stellar-horizon-free', 'open-stellar-horizon-rebel', 'open-dust-and-deep-space',
    'open-redwake-rattler',
    'stealth-heart', 'stealth-held-breath', 'stealth-shadow-line',
    // Combat: recorded blues rock only (owner, 2026-12-20; musicRecorded.js).
    'combat-thrusters-at-redline', 'combat-dust-and-danger', 'combat-dust-devil-pursuit', 'combat-gator-tooth',
    'combat-dust-and-grit', 'combat-red-dust-run', 'combat-dust-and-bone', 'combat-dust-and-sinew',
    'combat-space-western-test', 'combat-friction-slow-burn', 'combat-friction-in-the-dust',
    'dock-lounge', 'dock-bastion', 'dock-harbour', 'dock-shipworks', 'dock-cinderfall', 'dock-pitlane', 'dock-blackglass',
    'dock-cinder', 'dock-nacre', 'dock-vesper', 'dock-azure', 'dock-meridian', 'dock-boreal',
    'open-long-haul', 'open-porch-light', 'planet-trade-winds',
    // The synthesized calm-flight score, replaced by the western songs.
    'open-drift', 'open-long-wave', 'open-tidal-lock', 'open-helios-horizon', 'open-helios-haulers',
    'open-meridian-lattice', 'open-meridian-concourse', 'open-redwake-ember', 'open-redwake-smuggler',
    'open-pale-rime', 'open-pale-survey', 'open-acheron-horizon', 'open-acheron-vigil',
    'planet-wind', 'planet-high-altitude', 'planet-frostline',
    'field-steel', 'field-foundry', 'field-red-shoals', 'field-icefall',
    'graveyard-lament', 'graveyard-requiem', 'graveyard-debris-hymn',
    'combat-drums', 'combat-breakneck', 'combat-broadside', 'combat-cutthroat', 'combat-drum-line',
    'combat-low-orbit', 'combat-iron-gamelan', 'combat-burn-pattern', 'combat-ride-out',
]);
export const isApproved = (piece) => APPROVED_PIECES.has(piece.id);

// Named ports take priority over the shared themes for similar facilities.
export const DOCK_FALLBACK = 'dock-coffee-before-reentry';
// The newer port-specific recordings override the shared assignments.
const namedDocks = Object.fromEntries(PIECES_BY_CONTEXT.station.filter(isApproved)
    .flatMap(piece => piece.locations.map(id => [id, piece.id])));
function portTheme(location) {
    const named = namedDocks[location.id] ?? namedDocks[location.authoredPortId] ?? namedDocks[location.dockArt];
    if (named) return named;
    if (location.faction === 'pirates' || location.stationTemplate === 'generic-resort') return 'dock-the-house-takes-ten';
    if (location.kind === 'planet') return /ice|frost/.test(location.bodyKind) ? 'dock-two-seats-at-the-rail' : DOCK_FALLBACK;
    if (location.faction === 'concord' || ['generic-shipyard', 'generic-refinery', 'generic-gasworks', 'generic-garrison'].includes(location.stationTemplate)) return 'dock-clocking-out-at-argent';
    return location.portSize === 'outpost' ? 'dock-two-seats-at-the-rail' : DOCK_FALLBACK;
}
export const DOCK_THEMES = Object.freeze(Object.fromEntries(Object.values(LOCATIONS)
    .filter(location => ['station','planet'].includes(location.kind))
    .map(location => [location.id, portTheme(location)])));
export function dockThemeFor(dockId) {
    const piece = PIECE_BY_ID[DOCK_THEMES[dockId]];
    if (piece && isApproved(piece)) return piece;
    return APPROVED_PIECES.has(DOCK_FALLBACK) ? PIECE_BY_ID[DOCK_FALLBACK] : PIECES_BY_CONTEXT.station.find(isApproved);
}
// On a fresh session at Helix, play one flight song before the port theme.
export const SESSION_OPENERS = Object.freeze({ helix: 'open-freewheeling-to-vesper' });
export function sessionOpenerFor(dockId) {
    const piece = PIECE_BY_ID[SESSION_OPENERS[dockId]];
    return piece && isApproved(piece) ? piece : undefined;
}

// Selection weight: the nearest region wins, then the star system, then the
// piece's general weight (default 1). Signature pieces use weight 0 so they
// stay at home.
export function pieceWeight(piece, systemId, regionId, context) {
    if (piece.terrain) return piece.terrain === context ? 10 : 0;
    if (piece.regions && regionId && regionId in piece.regions) return piece.regions[regionId];
    if (piece.systems && systemId && systemId in piece.systems) return piece.systems[systemId];
    return piece.weight ?? 1;
}
