// Music is optional traffic: an uncached recording waits for the flight's own
// downloads, a fight's recording does not, and a cached one starts at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioManager } from '../../src/game/audio.js';

const tick = (ms) => new Promise((done) => setTimeout(done, ms));
function manager(t, { cached = [] } = {}) {
    const fetched = [], fetch = globalThis.fetch, caches = globalThis.caches;
    globalThis.fetch = async (url) => { fetched.push(String(url).split('/').pop()); return { ok: true, arrayBuffer: async () => new ArrayBuffer(4) }; };
    globalThis.caches = { match: async (url) => cached.some((file) => String(url).endsWith(file)) ? { ok: true, arrayBuffer: async () => new ArrayBuffer(4) } : undefined };
    t.after(() => { globalThis.fetch = fetch; globalThis.caches = caches; });
    const audio = Object.assign(Object.create(AudioManager.prototype), { context: {}, music: { wants: () => true } });
    return { audio, fetched };
}

test('startup holds an uncached recording until a fight needs it', async (t) => {
    const { audio, fetched } = manager(t);
    audio.networkHold = () => true;
    audio.networkQuiet = () => true;
    const calm = audio.trackBytes('score/calm.mp3');
    await tick(600);
    assert.deepEqual(fetched, [], 'nothing downloads behind the loading veil');
    audio.trackBytes('score/calm.mp3', true);
    await calm;
    assert.deepEqual(fetched, ['calm.mp3'], 'a fight takes its recording at once');
});

test('a cached recording plays without waiting and a dropped piece is never fetched', async (t) => {
    const { audio, fetched } = manager(t, { cached: ['score/dock.mp3'] });
    audio.networkHold = () => true;
    await audio.trackBytes('score/dock.mp3');
    assert.deepEqual(fetched, [], 'the release cache answers');
    audio.networkHold = () => false;
    audio.networkQuiet = () => false;
    audio.music.wants = (file) => file !== 'score/old-dock.mp3';
    await assert.rejects(audio.trackBytes('score/old-dock.mp3'));
    assert.deepEqual(fetched, [], 'the dock theme that ended while it waited stays on the server');
});

test('without a session the review pages and the offline mix load at once', async (t) => {
    const { audio, fetched } = manager(t);
    audio.music.wants = () => false; // the offline mix decodes ahead of the director
    await audio.trackBytes('score/audition.mp3');
    assert.deepEqual(fetched, ['audition.mp3']);
});
