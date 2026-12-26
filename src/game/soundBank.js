// Sound bank: every decoded buffer the game plays, loaded by group.
//
// Two sources feed it. RECORDED are the licensed/owner-supplied bodies in
// assets/audio (see SOURCES.md); FORGED_SOUNDS are the designed layers
// rendered by tools/audio/forge.mjs into assets/audio/fx. soundEvents.js
// stacks both into finished events.
import { FORGED_SOUNDS } from './soundBankManifest.js';
import { INSTRUMENTS, INSTRUMENT_RATE } from './musicInstruments.js';

const recorded = (group, files, loop) => ({ files, group, ...(loop ? { loop } : {}) });
const RECORDED = {
    'laser': recorded('flight', ['laser-0.mp3']),
    'beam': recorded('flight', ['beam-0.mp3']),
    'gauss': recorded('flight', ['gauss-0.mp3']),
    'pdc': recorded('flight', ['pdc-0.mp3']),
    'ripper': recorded('flight', ['ripper-0.mp3']),
    'ion': recorded('flight', ['ion-0.mp3']),
    'mortar': recorded('flight', ['mortar-0.mp3']),
    'missile': recorded('flight', ['missile-0.mp3']),
    'shield': recorded('flight', ['shield-0.mp3', 'shield-1.mp3', 'shield-2.mp3']),
    'hit': recorded('flight', ['hit-0.mp3']),
    'impact': recorded('flight', ['impact-0.mp3']),
    'rock': recorded('flight', ['rock-0.mp3']),
    'explosion': recorded('flight', ['explosion-0.mp3', 'explosion-1.mp3', 'explosion-2.mp3']),
    'capitalExplosion': recorded('flight', ['capitalExplosion-0.mp3']),
    'repair': recorded('flight', ['repair-0.mp3']),
    'mining': recorded('flight', ['mining-0.mp3']),
    'salvage': recorded('flight', ['salvage-0.mp3']),
    'hyperSpool': recorded('flight', ['hyperSpool-0.mp3']),
    'hyperDrop': recorded('flight', ['hyperDrop-0.mp3']),
    'hyperActive': recorded('flight', ['hyperActive-0.mp3']),
    'slipstream': recorded('flight', ['slipstream-0.mp3']),
    'pickup': recorded('flight', ['pickup-0.mp3']),
    'dock': recorded('flight', ['dock-0.mp3']),
    'engine-idle': recorded('flight', ['engine-idle.mp3']),
    'engine-thrust': recorded('flight', ['engine-thrust.mp3']),
    'engine-afterburner': recorded('flight', ['engine-afterburner.mp3']),
};
// The score's recorded instruments (tools/audio/instruments.mjs): one entry
// per instrument, a file per sampled note, each instrument its own group so
// only the instruments of the playing piece are decoded. They decode at
// their own low rate to keep memory small.
const SAMPLED = Object.fromEntries(Object.entries(INSTRUMENTS).map(([name, instrument]) =>
    [`i-${name}`, { files: instrument.notes.map((note) => note.file), group: `inst-${name}`, rate: INSTRUMENT_RATE }]));
// The dock's recorded ambience already includes these room details.
const FORGED = Object.fromEntries(Object.entries(FORGED_SOUNDS).map(([id, sound]) =>
    [id, id.startsWith('room-') ? { ...sound, group: 'dock' } : sound]));
export const SOUNDS = { ...RECORDED, ...FORGED, ...SAMPLED };
// Load order inside a group: every continuous engine layer and primary cockpit
// feedback comes first so the drive and weapons are audible immediately.
const PRIORITY = [
    'ui-click', 'ui-tab', 'ui-hover',
    'engine-idle', 'engine-thrust', 'engine-afterburner',
    'loop-engine-sub', 'loop-engine-whine', 'loop-ab-roar',
    'lock-warble', 'missile-alert', 'break-cue', 'countdown', 'race-go',
    'laser', 'laser-snap', 'energy-tail', 'thump',
    'hit', 'hull-thud', 'shield', 'shield-zap', 'explosion',
];
// Specialized Arena hazards, capital-only ordnance, work loops and regional
// scatter load when their mode, fight or event enters play (or via samplesReady).
const DEFERRED_FLIGHT = new Set([
    'storm-crackle', 'thunderclap', 'ion-charge', 'ion-arc', 'mine-arm',
    'crane-alarm', 'drill-klaxon', 'drill-bore',
    'lance-whine', 'lance-shot', 'lance-lock', 'ecm-loop', 'ecm-die', 'jam-static',
    'flak-launch', 'flak-burst', 'flak-shrapnel', 'shell-pass', 'rocket-pass',
    'capitalExplosion', 'capital-groan', 'mining', 'repair',
    'rock-knock', 'metal-groan', 'void-whisper',
]);
const COMBAT_FLIGHT_IDS = [
    'lance-whine', 'lance-lock', 'lance-shot', 'ecm-loop', 'ecm-die', 'jam-static',
    'flak-launch', 'flak-burst', 'flak-shrapnel', 'shell-pass', 'rocket-pass',
    'capitalExplosion', 'capital-groan',
];
const MUSIC_STINGER_IDS = ['m-taiko', 'm-rev-cym', 'm-impact', 'm-sub-drop'];
// Start the hazard sounds on entry, before the first warning can fire. Some
// career instances have different identifiers from their Arena counterparts.
const HAZARDS = {
    'the-veil': ['ion-charge', 'ion-arc'],
    'thunderhead-deck': ['storm-crackle', 'thunderclap'],
    'wardline-minefield': ['mine-arm', 'flak-burst'],
    'twinlift-drydock': ['crane-alarm'],
    crucible: ['drill-klaxon', 'drill-bore'],
    shardbelt: ['mining'],
};
const SITE_ALIASES = {
    'coppercut:crucible': 'crucible',
    'keelworks:battleship-berth': 'twinlift-drydock',
    'sidereal:the-veil': 'the-veil',
};
const rankOf = (id) => { const idx = PRIORITY.indexOf(id); return idx >= 0 ? idx : 999; };
export const ESSENTIAL_FLIGHT_IDS = Object.keys(SOUNDS)
    .filter(id => SOUNDS[id].group === 'flight' && !DEFERRED_FLIGHT.has(id))
    .sort((a,b) => rankOf(a) - rankOf(b));
// The build combines small clips requested together. Development still uses
// the original individual recordings, as do alternate takes and rare effects.
const PACKED_CLIPS = {};
const CONCURRENCY = 6;

export class SoundBank {
    constructor(context) {
        this.context = context;
        this.buffers = new Map();
        this.last = new Map();
        this.groups = new Map();
        this.inflight = new Map();
        this.packs = new Map();
        this.variantsWarmed = new Set();
        this.failed = new Map();
        this.tokens = new Map();
        this.decoders = {};
    }
    async readClip(file) {
        const part = PACKED_CLIPS[file];
        const read = async path => {
            const response = await fetch(new URL(`../../assets/audio/${path}`, import.meta.url));
            if (!response.ok) throw new Error(`${response.status}`);
            return response.arrayBuffer();
        };
        if (!part) return read(file);
        const [pack, start, end, count] = part;
        let job = this.packs.get(pack);
        if (!job) {
            job = {bytes:read(pack), remaining:count};
            this.packs.set(pack, job);
            job.bytes.catch(() => this.packs.delete(pack));
        }
        const bytes = await job.bytes;
        if (--job.remaining === 0) this.packs.delete(pack);
        if (bytes.byteLength < end) throw new Error('Incomplete clip pack: '+pack);
        // decodeAudioData may detach its input. Hand each decoder a private slice.
        return bytes.slice(start, end);
    }
    loadSlot(id, index, group, token) {
        if (this.closed || (token && this.tokens.get(group) !== token)) return Promise.resolve();
        const sound = SOUNDS[id], file = sound?.files[index];
        if (!file || this.buffers.get(id)?.[index] || (this.failed.has(file) && this.failed.get(file) > Date.now())) return;
        const key = `${id}:${index}`;
        if (this.inflight.has(key)) return this.inflight.get(key);
        const job = (async () => {
            try {
                const bytes = await this.readClip(file);
                if (this.closed || (token && this.tokens.get(group) !== token)) return;
                const buffer = await this.decode(bytes, sound.rate);
                if (this.closed || (token && this.tokens.get(group) !== token)) return;
                let slots = this.buffers.get(id);
                if (!slots) this.buffers.set(id, slots = []);
                slots[index] = buffer;
            }
            catch (error) {
                if (!this.closed && !this.failed.has(file)) console.warn('Could not load sound', file, error);
                // A missing working loop or offline effect can be requested
                // every tick. Back off without losing it after reconnection.
                this.failed.set(file, Date.now() + 30000);
            }
        })().finally(() => {
            if (this.inflight.get(key) === job) this.inflight.delete(key);
        });
        this.inflight.set(key, job);
        return job;
    }
    runQueue(queue, concurrency, group, token) {
        const count = Math.min(concurrency, Math.max(1, queue.length));
        const worker = async () => {
            for (let job = queue.shift(); job; job = queue.shift()) {
                if (this.closed || (token && this.tokens.get(group) !== token)) return;
                await this.loadSlot(job.id, job.index, group, token);
            }
        };
        return Promise.all(Array.from({ length: count }, worker)).then(() => undefined);
    }
    // Idempotent: a second call for the same group returns the first promise.
    load(group) {
        if (this.groups.has(group)) return this.groups.get(group);
        const ids = Object.keys(SOUNDS).filter((id) => SOUNDS[id].group === group)
            .sort((a, b) => rankOf(a) - rankOf(b));
        const queue = ids.flatMap((id) => SOUNDS[id].files.map((_, index) => ({ id, index })));
        const token = {};
        this.tokens.set(group, token);
        const ready = this.runQueue(queue, CONCURRENCY, group, token);
        this.groups.set(group, ready);
        return ready;
    }
    // Loads the first take of core flight layers so engines, HUD and weapons
    // work immediately without downloading every variant or rare boss/site asset.
    loadEssentialFlight() {
        if (this.essentialFlight) return this.essentialFlight;
        const queue = ESSENTIAL_FLIGHT_IDS.filter((id) => !this.buffers.get(id)?.[0]).map((id) => ({ id, index: 0 }));
        return this.essentialFlight = this.runQueue(queue, 4);
    }
    loadCombat() {
        return this.combat ??= this.loadIds(COMBAT_FLIGHT_IDS, { firstOnly: true, concurrency: 2 });
    }
    loadStingers() {
        return this.stingers ??= this.loadIds(MUSIC_STINGER_IDS, { concurrency: 2 });
    }
    loadSite(site) {
        const ids = HAZARDS[SITE_ALIASES[site] ?? site];
        if (ids) return this.loadIds(ids, { firstOnly: true, concurrency: 2 });
    }
    loadIds(ids, { firstOnly = false, concurrency = 3 } = {}) {
        const queue = [];
        for (const id of ids) {
            const sound = SOUNDS[id];
            if (!sound) continue;
            const limit = firstOnly ? Math.min(1, sound.files.length) : sound.files.length;
            for (let index = 0; index < limit; index += 1) {
                if (!this.buffers.get(id)?.[index]) queue.push({ id, index });
            }
        }
        return queue.length ? this.runQueue(queue, concurrency) : Promise.resolve();
    }
    has(id) {
        return this.buffers.has(id);
    }
    // Every slot of an entry in file order (a sampled instrument's notes);
    // unloaded slots are empty.
    slots(id) {
        return this.buffers.get(id);
    }
    // Drops a group's buffers (an instrument no piece is playing); a later
    // load fetches them again.
    release(group) {
        this.tokens.delete(group);
        this.groups.delete(group);
        for (const [id, sound] of Object.entries(SOUNDS)) if (sound.group === group) {
            this.buffers.delete(id);
            // A new piece can request the same instrument before its old
            // fetch settles. Don't let it join a superseded generation.
            for (let i = 0; i < sound.files.length; i++) this.inflight.delete(`${id}:${i}`);
        }
    }
    // Score and effect masters top out at 44.1 kHz. Avoid expanding the
    // whole library to a device's 48 or 96 kHz output rate. Instruments,
    // speech and room beds specify their lower native rate explicitly.
    async decode(data, rate = this.context.sampleRate > 44100 ? 44100 : undefined) {
        if (rate && rate !== this.context.sampleRate && this.decoders[rate] !== false && typeof OfflineAudioContext === 'function') {
            try { return await (this.decoders[rate] ??= new OfflineAudioContext(1, 1, rate)).decodeAudioData(data.slice(0)); }
            catch { this.decoders[rate] = false; }
        }
        return this.context.decodeAudioData(data);
    }
    // A random variant that never repeats the previous pick, so rapid fire
    // cannot machine-gun one take.
    buffer(id) {
        const slots = this.buffers.get(id);
        if (!slots) return undefined;
        const sound = SOUNDS[id];
        if (sound && sound.group === 'flight' && sound.files.length > 1 && !this.variantsWarmed.has(id)) {
            const net = globalThis.navigator?.connection;
            if (!net?.saveData && !/(^|-)2g$/.test(net?.effectiveType ?? '')) {
                this.variantsWarmed.add(id);
                void this.loadIds([id], { concurrency: 2 });
            }
        }
        const loaded = slots.length === 1 ? slots : slots.filter(Boolean);
        if (loaded.length <= 1) return loaded[0];
        const previous = this.last.get(id);
        if (id === 'shell-pass' || id === 'rocket-pass' || id === 'whizz') {
            const index = ((previous ?? -1) + 1) % loaded.length;
            this.last.set(id, index);
            return loaded[index];
        }
        let index = Math.floor(Math.random() * (loaded.length - 1));
        if (index >= previous) index += 1;
        this.last.set(id, index);
        return loaded[index] ?? loaded[0];
    }
    // [startSeconds, periodSeconds] for forged loops; recorded loops span the file.
    loopOf(id, buffer) {
        const loop = SOUNDS[id]?.loop;
        return loop ? [loop[0], loop[0] + loop[1]] : [0, buffer.duration];
    }
    // A looping source, not yet started or connected.
    loopSource(id) {
        const buffer = this.buffer(id);
        if (!buffer) return undefined;
        const source = this.context.createBufferSource();
        source.buffer = buffer; source.loop = true;
        [source.loopStart, source.loopEnd] = this.loopOf(id, buffer);
        return source;
    }
    close() {
        this.closed = true;
        this.buffers.clear();
        this.packs.clear();
        this.inflight.clear();
    }
}
