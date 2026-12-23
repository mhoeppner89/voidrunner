import test from 'node:test';
import assert from 'node:assert/strict';
import {reportSave, saveFailed, watchSave} from '../../src/game/saveStatus.js';
import {writeArenaRun, retryArenaCheckpoint} from '../../src/game/arenaRun.js';
import {ARENA_RUN_KEY} from '../../src/game/storageKeys.js';

test('a failed autosave warns once and only a successful write of that save clears it', () => {
    const career = {}, arena = {}, notices = [];
    watchSave(career, ok => notices.push(ok));
    reportSave(career, false);
    reportSave(career, false);
    reportSave(arena, true);
    assert.deepEqual(notices, [false]);
    assert.ok(saveFailed(career));
    reportSave(career, true);
    assert.deepEqual(notices, [false, true]);
    watchSave(career, null);
    reportSave(career, false);
    assert.equal(notices.length, 2);
});

test('retry in combat writes the original failed Arena checkpoint, including the starting ammunition', t => {
    const previous = globalThis.window;
    t.after(() => { if (previous) globalThis.window = previous; else delete globalThis.window; });
    const data = new Map();
    let full = true;
    globalThis.window = {localStorage:{setItem(key,value) {
        if (full) throw Error('Storage full');
        data.set(key, JSON.parse(value));
    }}};
    const save = {arena:{run:true}, arenaRun:{phase:'combat',countdown:3,checkpoint:{position:[0,0,0]}},
        player:{position:[2,2,2], missiles:4}};
    assert.equal(writeArenaRun(save), false);
    save.player.missiles = 1;
    save.arenaRun.countdown = 0;
    assert.equal(retryArenaCheckpoint(save), false);
    full = false;
    assert.equal(retryArenaCheckpoint(save), true);
    assert.equal(saveFailed(save), false);
    assert.deepEqual(data.get(ARENA_RUN_KEY).player,{position:[0,0,0], missiles:4});
    assert.equal(data.size, 1);
});
