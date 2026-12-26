// node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/multiplayer-roles.mjs
// Each pair plays both spawn orders with the same veteran bot profile and seed.
// This tests the kits in open space. Human aim and cover still need playtesting.
import assert from 'node:assert/strict';
import { MATCH_ROLES } from '../../../src/game/multiplayer/matchRoles.js';
import { createMultiplayerMatch } from '../../../src/game/multiplayer/matchRules.js';
import { MatchWorld, MATCH_STEP } from '../../../src/game/multiplayer/matchWorld.js';
import { BOT_CHARACTERS } from '../../../src/game/multiplayer/botProfiles.js';

const noop = () => {};
const profiles = Object.keys(BOT_CHARACTERS);
const roles = Object.keys(MATCH_ROLES);
const seeds = Number(process.env.SEEDS ?? 30);
const offset = Number(process.env.OFFSET ?? 0);

function duel(first, second, index) {
    const match = createMultiplayerMatch({ hostId: 'host', settings: { mode: 'quick-dm' }, seed: 397 + index * 31 });
    match.addPlayer('guest');
    assert.ok(match.selectRole('host', first).ok && match.selectRole('guest', second).ok);
    for (const pilot of match.connectedPlayers()) {
        pilot.bot = { characterId: profiles[index % profiles.length], difficulty: 'veteran' };
    }
    const session = { save: { player: { position: [0, 0, 0] }, world: {} }, renderer: { updateWorld: noop }, siteSpotClear: () => true };
    const { actors } = match.start('host');
    const world = new MatchWorld(match, session, noop, noop);
    for (const actor of actors) assert.ok(world.spawn(actor));
    const [a, b] = match.connectedPlayers();
    while (match.phase === 'playing' && a.alive && b.alive) world.advance(MATCH_STEP);
    return a.alive === b.alive ? 'draw' : a.alive ? first : second;
}

for (const [i, role] of roles.entries()) {
    for (const other of roles.slice(i + 1)) {
        const results = { [role]: 0, [other]: 0, draw: 0 };
        for (let k = 0; k < seeds; k++) {
            results[duel(role, other, k + offset)]++;
            results[duel(other, role, k + offset)]++;
        }
        console.log(results);
    }
}
