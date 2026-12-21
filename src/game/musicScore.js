import { LOCATIONS } from './data.js';
import { SYSTEMS } from './galaxy.js';
import SPACE from './musicSpace.js';
import FLIGHT from './musicFlight.js';
import DOCKED from './musicDocked.js';
import RECORDED from './musicRecorded.js';

// The score catalogue: every piece, which ones are cleared for live play,
// how the rotating contexts pace themselves and which theme each dock gets.
export const MUSIC_CONTEXTS = Object.freeze(['open', 'planet', 'field', 'graveyard', 'stealth', 'combat', 'station']);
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
export const MUSIC_PIECES = Object.freeze([...SPACE.map(regionalPiece), ...FLIGHT.map(regionalPiece), ...DOCKED, ...RECORDED]);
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

// Pieces approved for the game. Everything else plays only on the music
// review page (tools/playtest/sound-review/music.html) until approved.
export const APPROVED_PIECES = new Set([
    // Calm flight: western ambient songs (musicRecorded.js) and Dry Gulch.
    // Planets, fields and graveyards have no pieces of their own now and
    // play from the open-space pool (owner, 2026-12-20).
    'open-dry-gulch',
    'open-miles-of-amber', 'open-coffee-on-the-coals', 'open-sunday-at-the-depot', 'open-cottonwood-crossing',
    'open-starlight-on-the-range', 'open-rain-on-the-tin-roof', 'open-adobe-archways', 'open-haze-over-the-meridian', 'open-red-rock-first-light',
    'open-stellar-highway-bandit', 'open-stellar-horizon-free', 'open-stellar-horizon-rebel', 'open-dust-and-deep-space',
    'stealth-heart', 'stealth-held-breath', 'stealth-shadow-line',
    // Combat: recorded blues rock only (owner, 2026-12-20; musicRecorded.js).
    'combat-thrusters-at-redline', 'combat-dust-and-danger', 'combat-dust-devil-pursuit', 'combat-gator-tooth',
    'combat-dust-and-grit', 'combat-red-dust-run', 'combat-dust-and-bone', 'combat-dust-and-sinew',
    'combat-space-western-test', 'combat-friction-slow-burn', 'combat-friction-in-the-dust',
    'dock-lounge', 'dock-bastion', 'dock-harbour', 'dock-shipworks', 'dock-cinderfall', 'dock-pitlane', 'dock-blackglass',
    'dock-cinder', 'dock-nacre', 'dock-vesper', 'dock-azure', 'dock-meridian', 'dock-boreal',
]);
// Pieces the owner rejected (2026-12-20). They stay in the catalogue for
// reference on the review page but never play in the game.
export const RETIRED_PIECES = new Set([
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

// Docked themes by location; unknown or unapproved docks get the lounge.
export const DOCK_FALLBACK = 'dock-lounge';
const originalDocks = Object.fromEntries(DOCKED.flatMap(piece => piece.locations.map(id => [id,piece.id])));
export const DOCK_THEMES = Object.freeze(Object.fromEntries(Object.values(LOCATIONS)
    .filter(location => ['station','planet'].includes(location.kind))
    .map(location => [location.id, originalDocks[location.id] ?? originalDocks[location.authoredPortId]
        ?? originalDocks[location.dockArt] ?? (location.faction === 'pirates' ? 'dock-blackglass'
            : location.kind === 'planet' ? (/ice/.test(location.bodyKind) ? 'dock-boreal' : 'dock-vesper')
            : location.faction === 'concord' ? 'dock-bastion' : 'dock-harbour')])));
export function dockThemeFor(dockId) {
    const piece = PIECE_BY_ID[DOCK_THEMES[dockId]];
    return piece && isApproved(piece) ? piece : PIECE_BY_ID[DOCK_FALLBACK];
}
// The first music of a session that starts docked here: a calm-flight song
// that plays once before the dock's own theme (owner, 2026-12-21: Stellar
// Highway Bandit always opens at Helix).
export const SESSION_OPENERS = Object.freeze({ helix: 'open-stellar-highway-bandit' });
export function sessionOpenerFor(dockId) {
    const piece = PIECE_BY_ID[SESSION_OPENERS[dockId]];
    return piece && isApproved(piece) ? piece : undefined;
}

// Selection weight: the nearest region wins, then the star system, then the
// piece's general weight (default 1). Signature pieces use weight 0 so they
// stay at home.
export function pieceWeight(piece, systemId, regionId) {
    if (piece.regions && regionId && regionId in piece.regions) return piece.regions[regionId];
    if (piece.systems && systemId && systemId in piece.systems) return piece.systems[systemId];
    return piece.weight ?? 1;
}
