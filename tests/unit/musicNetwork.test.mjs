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

test('abandoned score streams abort mid-transfer, skip decoding and hold speculative prefetches', async (t) => {
    const fetch = globalThis.fetch, caches = globalThis.caches;
    const signals = new Map(), resolvers = new Map(), fetched = [];
    let decoded = 0;
    globalThis.caches = undefined;
    globalThis.fetch = async (url, init) => {
        const name = String(url).split('/').pop();
        fetched.push(name);
        signals.set(name, init?.signal);
        return {
            ok: true,
            arrayBuffer: () => new Promise((resolve, reject) => {
                init?.signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
                resolvers.set(name, () => resolve(new ArrayBuffer(8)));
            }),
        };
    };
    t.after(() => { globalThis.fetch = fetch; globalThis.caches = caches; });
    const wanted = new Set(['score/calm.mp3', 'score/fight.mp3']);
    const audio = Object.assign(Object.create(AudioManager.prototype), {
        context: {},
        networkHold: () => false,
        networkQuiet: () => true,
        music: { wants: (file) => wanted.has(file) },
        bank: { decode: async () => { decoded += 1; return { duration: 10 }; } },
    });
    const calm = audio.loadTrack('score/calm.mp3', true);
    audio.prefetchTrack('score/fight.mp3');
    await tick(60);
    assert.deepEqual(fetched, ['calm.mp3'], 'speculative combat prefetch waits while an active track is downloading');
    wanted.delete('score/calm.mp3');
    wanted.delete('score/fight.mp3');
    audio.pruneTracks();
    assert.equal(signals.get('calm.mp3')?.aborted, true, 'docking or switching aborts the in-flight MP3 stream');
    await assert.rejects(calm);
    assert.equal(decoded, 0, 'abandoned tracks are never decoded');
    assert.deepEqual(fetched, ['calm.mp3'], 'cancelled speculative prefetch never starts');
});

test('closing a flight releases network callbacks even when audio is unavailable', () => {
    const audio = new AudioManager();
    audio.networkHold = audio.networkQuiet = () => true;
    audio.dispose();
    assert.equal(audio.networkHold, undefined);
    assert.equal(audio.networkQuiet, undefined);
});

test('leaving before first paint cannot build a mixer on a retired audio context', async t => {
    const original = globalThis.window;
    let resume, paint, resumed = false;
    const painted = new Promise(done => { paint = done; });
    const running = new Promise(done => { resume = done; });
    class Context {
        resume() { resumed = true; return running; }
        createGain() { assert.fail('mixing on retired context'); }
        close() { return Promise.resolve(); }
    }
    globalThis.window = { AudioContext: Context };
    t.after(() => { if (original) globalThis.window = original; else delete globalThis.window; });
    const audio = new AudioManager();
    const enabled = audio.enable(painted);
    assert.ok(resumed, 'iOS resume starts inside the initiating gesture');
    const retried = audio.enable();
    audio.dispose();
    paint();
    await audio.mixReady;
    resume();
    assert.equal(await enabled, undefined);
    assert.equal(await retried, undefined);
    assert.equal(audio.context, undefined);
    assert.equal(audio.enabled, false);
});
