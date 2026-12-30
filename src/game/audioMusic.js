import { clamp } from './random.js';
import { hz, weightedIndex } from './musicKit.js';
import { PIECE_BY_ID, PIECES_BY_CONTEXT, ROTATION, isApproved, dockThemeFor, sessionOpenerFor, pieceWeight } from './musicScore.js';
import { INSTRUMENTS } from './musicInstruments.js';

// Adaptive score director.
//
// The music itself lives in the score modules (musicSpace.js, musicFlight.js,
// musicDocked.js) as pieces: each one has a context, tempo, meter and a
// `bar()` function that writes one bar at a time, so nothing ever loops
// identically. The director decides which piece plays and runs it:
//
// - Bars are scheduled against the audio clock with a short look-ahead (not
//   the frame timer), so rhythm stays tight through frame hitches.
// - Every piece owns a voice group; a change crossfades groups, which lets
//   long tails ring out instead of being cut.
// - Rotating contexts (open space, planets, fields, the graveyard) play a
//   piece for a few minutes, close it with a cadence and then rest in
//   silence before the next one. Choices are weighted by star system and
//   nearby region and avoid the most recent pieces.
// - Docked, the theme belongs to the station or planet.
// - Only approved pieces reach the game; the music review page can audition
//   any piece through `audition`.
//
// Instruments: detuned wavetable pads through a stereo chorus, soft FM keys
// and bells into a tempo-synced ping-pong delay, formant choir, bowed string
// ensemble, mallets, monophonic synths (persistent oscillators, sequenced by
// automation: no per-note nodes), a forged percussion kit from the sound
// bank (group 'music') and recorded acoustic instruments (guitar, steel,
// banjo, fiddle, harmonica, upright bass; tools/audio/instruments.mjs), each
// loaded only while a piece that names it in `instruments` plays.
const LOOKAHEAD = 0.22;
// A calm place must hold this long before the score follows it, so skirting
// a field edge or a planet's range does not swap pieces back and forth.
const SETTLE_SECONDS = 6;
const convoyTheme = PIECE_BY_ID['stealth-running-without-lights'];
// The trumpet peaks at 76s and recedes into a quiet passage for the tugs.
const CONVOY_PEAK = 76;
// Calm flight shares one score: passing a planet, a belt or the graveyard
// never cuts the piece that plays. The place only chooses the next piece,
// after the current one has closed and the silence has passed (owner: the
// ambient music switched too often).
const CALM = new Set(['open', 'planet', 'field', 'graveyard']);
// A fight that flares up again this soon resumes its piece instead of
// starting a new one.
const COMBAT_MEMORY = 90;
// Calm locations share the same four-song history, including interruptions.
const HISTORY = { combat: 3, open: 4 };
const historyKey = context => CALM.has(context) ? 'open' : context;
// A long fight hands a recorded track over to another one at the first seam
// after this many seconds, so a short loop never wears on the player.
const TRACK_TURN = 180;
// How one place hands over to the next: the outgoing piece fades for
// `fadeOut`, the new one starts after `delay` and swells in over `swell`.
// Combat lands at once on its opening hit; everything else breathes.
const transition = (previous, context) => {
    if (context === 'race') return { fadeOut: 1.5, delay: .1, swell: 1 };
    if (context === 'combat') return { fadeOut: 1.2, delay: 0.06, swell: 0 };
    if (previous === 'combat') return { fadeOut: 4, delay: 3.5, swell: 5 };
    if (context === 'station' || previous === 'station') return { fadeOut: 3.5, delay: 2, swell: 4 };
    if (!previous) return { fadeOut: 2, delay: 0.1, swell: 3 };
    return { fadeOut: 6, delay: 3, swell: 6 };
};
// Formants as [frequency, gain, Q]: soft vowels only.
const VOWELS = {
    oo: [[310, 1, 3.5], [870, 0.32, 6], [2250, 0.08, 9]],
    oh: [[450, 1, 3.5], [820, 0.55, 6], [2700, 0.1, 9]],
    ah: [[720, 1, 3.5], [1100, 0.5, 6], [2500, 0.12, 9]],
    mm: [[260, 1, 2.5], [600, 0.18, 4], [1800, 0.03, 6]],
};
// Level compensation so the same `level` argument sounds equally loud on
// every sustained instrument (measured offline against `pad`).
const CHOIR_GAIN = 3.8;
const STRINGS_GAIN = 1.4;

// Plucked strings (Karplus-Strong). Each tone is rendered once per pitch on
// a three-semitone grid at 24 kHz and replayed with playbackRate, so a strum
// costs a few buffer sources, never a running filter loop. Pitches between
// grid points play up to two semitones fast, which the ear takes as the
// same string. `loop` (0..0.5) is the damping filter's lean: small values
// keep the highs ringing (a bridge-pickup twang), 0.5 is the classic dull
// string. `pick` is the plucking point as a fraction of the string; `pickup`
// adds an electric pickup's comb.
const STRING_RATE = 24000;
const STRING_TONES = {
    twang: { loop: 0.2, pick: 0.13, pickup: 0.09, t60: 4.5, soften: 0.25 },
    round: { loop: 0.42, pick: 0.24, pickup: 0, t60: 3.6, soften: 0.55 },
    banjo: { loop: 0.16, pick: 0.09, pickup: 0, t60: 1, soften: 0.12 },
};
const STRING_GRID = 3, STRING_LOW = 28;
function renderString(context, midi, tone) {
    const { loop, pick, pickup, t60, soften } = STRING_TONES[tone];
    const frequency = hz(midi), period = STRING_RATE / frequency;
    // Higher strings die sooner, as on a real neck.
    const ring = t60 * Math.min(1.3, Math.max(0.55, Math.pow(110 / frequency, 0.3)));
    const length = Math.ceil(Math.min(2.8, Math.max(0.5, ring * 1.15)) * STRING_RATE);
    const buffer = context.createBuffer(1, length, STRING_RATE), out = buffer.getChannelData(0);
    // Loop delay = whole samples + damping filter delay + allpass fraction.
    let whole = Math.floor(period - loop), fraction = period - loop - whole;
    if (fraction < 0.1) { whole -= 1; fraction += 1; }
    // The damping filter already loses some of the fundamental on every
    // pass; compensate so the fundamental rings for exactly `ring` seconds.
    const omega = 2 * Math.PI * frequency / STRING_RATE;
    const filterGain = Math.sqrt((1 - loop) ** 2 + loop ** 2 + 2 * loop * (1 - loop) * Math.cos(omega));
    const allpass = (1 - fraction) / (1 + fraction), rho = Math.min(0.9995, Math.pow(10, -3 / (ring * frequency)) / filterGain);
    // Excitation: one period of seeded noise, combed at the plucking point
    // and softened by a one-pole lowpass.
    let seed = (midi * 2654435761 + tone.length * 40503) >>> 0 || 1;
    const noise = new Float32Array(whole), notch = Math.max(1, Math.round(pick * whole));
    for (let n = 0; n < whole; n += 1) { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; noise[n] = seed / 2147483648 - 1; }
    let smooth = 0, peak = 1e-9;
    for (let n = 0; n < whole; n += 1) {
        const combed = noise[n] - (n >= notch ? noise[n - notch] : 0);
        smooth += (combed - smooth) * (1 - soften);
        out[n] = smooth; peak = Math.max(peak, Math.abs(smooth));
    }
    for (let n = 0; n < whole; n += 1) out[n] /= peak;
    let input = 0, output = 0;
    for (let n = whole; n < length; n += 1) {
        const back = n - whole;
        const filtered = rho * ((1 - loop) * out[back] + loop * (back > 0 ? out[back - 1] : 0));
        output = allpass * filtered + input - allpass * output; input = filtered;
        out[n] += output;
    }
    // Pickup comb and DC block.
    const tap = pickup ? Math.max(1, Math.round(pickup * period)) : 0;
    let previousIn = 0, previousOut = 0; peak = 1e-9;
    for (let n = length - 1; n >= tap && tap; n -= 1) out[n] -= 0.7 * out[n - tap];
    for (let n = 0; n < length; n += 1) {
        const value = out[n] - previousIn + 0.995 * previousOut;
        previousIn = out[n]; previousOut = value; out[n] = value;
        peak = Math.max(peak, Math.abs(value));
    }
    // Level by the body of the note (30-80 ms in), not the pick transient,
    // so high strings sound as loud as low ones; the attack may peak higher.
    let energy = 0;
    const from = Math.floor(STRING_RATE * 0.03), to = Math.min(length, Math.floor(STRING_RATE * 0.08));
    for (let n = from; n < to; n += 1) energy += out[n] * out[n];
    const scale = Math.min(0.25 / Math.max(1e-6, Math.sqrt(energy / Math.max(1, to - from))), 2.5 / peak);
    for (let n = 0; n < length; n += 1) out[n] *= scale;
    // Fade the last 20 ms so a long note never clicks off.
    const fade = Math.floor(STRING_RATE * 0.02);
    for (let n = 0; n < fade; n += 1) out[length - 1 - n] *= n / fade;
    return buffer;
}

// Recorded instruments: a note at the attack level the samples are cut to
// sounds about as loud as a synth voice at the same `level`.
const SAMPLE_GAIN = 10;
// The kit is cut with its loudest layer at full scale.
const KIT_GAIN = 1;
// guitar() tones that play recordings once loaded; the plucked-string
// model stands in until then.
const SAMPLED_TONES = { acoustic: 'round', banjo: 'banjo', tele: 'twang', mute: 'twang' };
// A guitar() level on a recording matches the plucked-string model's body.
const SAMPLED_GUITAR = 0.2;
// Players are never on the grid: recorded notes and hits land within a few
// milliseconds of the beat and vary a little in level.
const HUMAN_TIME = 0.007, HUMAN_LEVEL = 0.12;
// A piece with recorded instruments holds its first bar until they are
// decoded, for at most this long.
const LOAD_WAIT = 2.5;

// A solo voice on a recorded instrument, with the MonoSynth note()
// signature so the same melody helpers drive it. Each note is its own
// buffer source; vibrato and slides are automation on that source.
class SampledVoice {
    constructor(director, group, name, options) {
        this.director = director; this.group = group; this.name = name; this.options = options;
    }
    note(at, midi, seconds, level, cutoff, glide = 0, from = 0) {
        this.director.sample(at, this.name, midi, level, { ...this.options, seconds, from, glide: from ? Math.max(glide, this.options.glide ?? 0.05) : 0 }, this.group);
    }
    stop() { /* notes end on their own */ }
}

// A persistent two-oscillator mono synth. Notes are automation events on its
// pitch, filter and level, so a 16th-note ostinato costs no node churn.
class MonoSynth {
    constructor(director, target, { type = 'sawtooth', wave, detune = 9, q = 0.9, attack = 0.006, release = 0.035, vibrato = 0, rate = 5 } = {}) {
        const context = director.context;
        this.attack = attack; this.release = release;
        this.oscillators = [-detune, detune].map((cents) => {
            const oscillator = context.createOscillator();
            if (wave) oscillator.setPeriodicWave(wave); else oscillator.type = type;
            oscillator.detune.value = cents;
            return oscillator;
        });
        this.filter = context.createBiquadFilter();
        this.filter.type = 'lowpass'; this.filter.Q.value = q; this.filter.frequency.value = 400;
        this.gain = context.createGain();
        this.gain.gain.value = 0;
        for (const oscillator of this.oscillators) { oscillator.connect(this.filter); oscillator.start(); }
        if (vibrato > 0) {
            this.lfo = context.createOscillator(); this.lfo.frequency.value = rate;
            const depth = context.createGain(); depth.gain.value = vibrato;
            this.lfo.connect(depth);
            for (const oscillator of this.oscillators) depth.connect(oscillator.detune);
            this.lfo.start();
        }
        this.filter.connect(this.gain); this.gain.connect(target);
    }
    // `glide` > 0 slides into the pitch (portamento time constant, seconds).
    // `from` (semitones) starts the note bent away and glides it home: a
    // harmonica bend or a steel bar sliding in.
    note(at, midi, seconds, level, cutoff, glide = 0, from = 0) {
        const frequency = hz(midi);
        for (const oscillator of this.oscillators) {
            if (from) {
                oscillator.frequency.setValueAtTime(hz(midi + from), at);
                oscillator.frequency.setTargetAtTime(frequency, at + 0.012, glide > 0 ? glide : 0.05);
            }
            else if (glide > 0) oscillator.frequency.setTargetAtTime(frequency, at, glide);
            else oscillator.frequency.setValueAtTime(frequency, at);
        }
        this.filter.frequency.setValueAtTime(cutoff * 2.2, at);
        this.filter.frequency.setTargetAtTime(cutoff, at, 0.07);
        this.gain.gain.setTargetAtTime(level, at, this.attack);
        this.gain.gain.setTargetAtTime(0, at + seconds, this.release);
    }
    stop(at) {
        for (const oscillator of [...this.oscillators, this.lfo]) { try { oscillator?.stop(at); } catch { /* already stopped */ } }
    }
}

export class MusicDirector {
    current = null; // context being scored
    piece = null; // piece playing, null while resting
    slot = ''; // context (+ dock) that chose the piece
    group = null;
    bar = 0;
    nextBar = 0;
    length = Infinity; // bars until the piece closes
    restUntil = 0;
    // The first piece of the session has been chosen (SESSION_OPENERS).
    opened = false;
    tier = 0;
    intensity = 0.8;
    systemId = undefined;
    regionId = undefined;
    dockId = undefined;
    // Review page only: { id, bars?, rest? } plays that piece (approved or
    // not) whenever its own context is scored; `pace` = { bars, rest }
    // shortens every rotating piece so the rotation can be heard quickly.
    audition = null;
    pace = null;
    constructor(manager) {
        this.manager = manager;
        const context = this.context = manager.context;
        const gain = (value, target) => { const node = context.createGain(); node.gain.value = value; if (target) node.connect(target); return node; };
        this.out = gain(0.75, manager.musicGain);
        // Pads pass through a slow stereo chorus: one detuned pair becomes an ensemble.
        this.padIn = gain(1);
        this.padIn.connect(gain(0.75, this.out));
        this.lfos = [];
        for (const [seconds, rate, pan] of [[0.017, 0.23, -0.75], [0.023, 0.31, 0.75]]) {
            const delay = context.createDelay(0.06), lfo = context.createOscillator(), depth = gain(0.0038), panner = context.createStereoPanner();
            delay.delayTime.value = seconds; lfo.frequency.value = rate; panner.pan.value = pan;
            lfo.connect(depth); depth.connect(delay.delayTime); lfo.start();
            this.padIn.connect(delay); delay.connect(panner); panner.connect(gain(0.5, this.out));
            this.lfos.push(lfo);
        }
        // Tempo-synced ping-pong delay for keys, bells and metal.
        this.echoIn = gain(1);
        this.echoLeft = context.createDelay(1.5); this.echoRight = context.createDelay(1.5);
        const tone = context.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2600;
        const left = context.createStereoPanner(), right = context.createStereoPanner();
        left.pan.value = -0.6; right.pan.value = 0.6;
        this.echoIn.connect(tone); tone.connect(this.echoLeft);
        this.echoLeft.connect(left); left.connect(this.out);
        this.echoLeft.connect(this.echoRight); this.echoRight.connect(right); right.connect(this.out);
        this.echoRight.connect(gain(0.32, this.echoLeft));
        // Stingers and cadences live outside the piece groups so a change never cuts them.
        this.sting = { bus: gain(1, this.out), pad: gain(1, this.padIn), echo: gain(1, this.echoIn), wet: gain(1, manager.musicReverbGain), trim: 1 };
        const table = (count, amplitude) => {
            const real = new Float32Array(count + 1), imag = new Float32Array(count + 1);
            for (let n = 1; n <= count; n += 1) imag[n] = amplitude(n);
            return context.createPeriodicWave(real, imag);
        };
        this.waves = {
            warm: table(24, (n) => 1 / Math.pow(n, 1.6)),
            glass: table(12, (n) => (n % 2 ? 1 : 0.35) / Math.pow(n, 1.9)),
            pluck: table(32, (n) => 1 / Math.pow(n, 1.15)),
            bass: table(16, (n) => (n === 1 ? 1.4 : 1) / Math.pow(n, 1.35)),
            // Hollow, square-ish: pulse basses and arpeggios.
            pulse: table(24, (n) => (n % 2 ? 1 : 0.22) / n),
            // Clarinet-like: odd partials lead, for solo lines.
            reed: table(18, (n) => (n % 2 ? 1 : 0.3) / Math.pow(n, 1.25)),
            // Soft drawbar organ.
            organ: table(16, (n) => ({ 1: 1, 2: 0.55, 3: 0.35, 4: 0.22, 6: 0.12, 8: 0.1 })[n] ?? 0),
            // Brassy: a saw with the top rolled off by the filter.
            brass: table(28, (n) => 1 / Math.pow(n, 1.05)),
            // Pedal steel through a clean amp: strong second and third
            // partials, a sweet, singing top.
            steel: table(20, (n) => ({ 1: 1, 2: 0.72, 3: 0.48, 4: 0.3, 5: 0.2, 6: 0.12 })[n] ?? 0.35 / Math.pow(n, 1.3)),
        };
        this.stringBuffers = new Map();
        // Session-seeded xorshift: varied between sessions, cheap, allocation free.
        this.seed = (Date.now() & 0x7fffffff) || 1;
        this.history = new Map();
    }

    random() {
        let x = this.seed;
        x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
        this.seed = x >>> 0;
        return this.seed / 4294967296;
    }
    range(lo, hi) { return lo + this.random() * (hi - lo); }
    pick(list) { return list[Math.floor(this.random() * list.length)]; }
    chance(probability) { return this.random() < probability; }

    // Radio scenes can begin during the combat hold. Let the fight resolve,
    // but never play a delayed story cue in an unrelated scene.
    queueStory(cue) {
        const piece = cue === 'reprise' ? PIECE_BY_ID['title-wild-wild-space'] :
            PIECES_BY_CONTEXT.story.find(item => item.cue === cue);
        if (piece && isApproved(piece)) {
            // The chapter closes with the last section of the title recording.
            this.story = { piece: cue === 'reprise' ? {...piece, start: 94} : piece, until: this.context.currentTime + 35 };
        }
    }

    // `place` is the caller's flight scratch: { systemId, regionId, dockId }.
    update(dt, context, danger, place) {
        const { manager } = this, now = this.context.currentTime;
        if (manager.musicVolume <= 0.01) {
            if (this.group) this.retire(this.group, 0.3);
            this.group = null; this.piece = null; this.current = null; this.slot = '';
            this.nextCombat = undefined;
            manager.pruneTracks?.();
            return;
        }
        this.sweep(now);
        if (now < (this.holdUntil ?? 0)) return;
        if (place) { this.systemId = place.systemId; this.regionId = place.regionId; this.dockId = place.dockId; }
        this.combatCue = place?.combatCue;
        // Replace an unstarted skirmish guess when sensors identify a specific threat.
        if (context !== 'combat' && context !== 'station' && context !== 'race' && this.nextCombat &&
            this.combatCue && this.combatCue !== 'skirmish' && this.nextCombat.cue &&
            this.nextCombat.cue !== this.combatCue && !manager.hasTrack?.(this.nextCombat.track)) {
            this.nextCombat = undefined;
            this.prefetchCombat();
            manager.pruneTracks?.();
        }
        // A sustained low-shield burn is a deliberate break, not a short
        // strafing pass. Allow one change per fight, never on a single tap.
        if (context === 'combat' && this.current === 'combat' && this.combatCue === 'escape' && !this.audition) {
            this.escapeSince ??= now;
            if (!this.escaped && now - this.escapeSince >= 2 && this.piece?.cue !== 'escape') {
                const escape = PIECES_BY_CONTEXT.combat.find(p => p.cue === 'escape' && isApproved(p));
                this.escaped = true;
                if (escape) this.enter(context, 'combat', now, escape);
            }
        } else {
            this.escapeSince = undefined;
            if (context !== 'combat') this.escaped = false;
        }
        if (this.story && (this.story.until < now || context === 'station')) this.story = null;
        if (this.story && CALM.has(context) && !this.audition) {
            this.enter(context, 'calm', now, this.story.piece);
            this.story = null;
        }
        if (context === 'station' && (this.stationSlot === undefined || this.slotDockId !== this.dockId)) {
            this.slotDockId = this.dockId;
            this.stationSlot = `station:${this.dockId ?? ''}`;
        }
        const convoy = context==='stealth' && Number.isFinite(place?.surveyEta) && !this.audition && isApproved(convoyTheme);
        this.surveyEta = convoy ? place.surveyEta : undefined;
        const slot = convoy ? 'survey-pass' : context === 'station' ? this.stationSlot : CALM.has(context) ? 'calm' : context;
        if (slot !== this.slot) {
            // Combat, docking and undocking change at once; calm places settle first.
            // An emptied slot is a forced restart (death, the review page).
            const urgent = context === 'race' || this.current === 'race' || !this.current || !this.slot || context === 'combat' || context === 'station' || this.current === 'combat' || this.current === 'station';
            if (this.pendingSlot !== slot) { this.pendingSlot = slot; this.pendingSince = now; }
            if (convoy || urgent || now - this.pendingSince >= SETTLE_SECONDS) {
                this.pendingSlot = '';
                this.enter(context, slot, now, convoy ? convoyTheme : undefined);
            }
        }
        else {
            this.pendingSlot = '';
            // Within calm flight a new place waits for the silence between pieces.
            if (!this.piece && CALM.has(context)) this.current = context;
            if (!this.piece) {
                if (now < this.restUntil) return;
                this.begin(this.choose(context), now, 'rest');
            }
        }
        if (!this.piece) return;
        if (this.piece.track) { this.updateTrack(now); return; }
        if (this.current === 'combat') this.updateTier(danger, now);
        // After a stall (hidden tab, long frame) rejoin the clock instead of bursting.
        if (this.nextBar < now - 0.05) this.nextBar = now + 0.06;
        // Recorded instruments still decoding: hold the first bar.
        if (this.bar === 0 && now < (this.group?.loadUntil ?? 0)) { this.nextBar = Math.max(this.nextBar, now + 0.06); return; }
        while (this.piece && this.nextBar < now + LOOKAHEAD) {
            if (this.bar >= this.length) { this.finish(this.nextBar); break; }
            this.playBar(this.nextBar);
            this.nextBar += this.barSeconds;
            this.bar += 1;
        }
    }

    // A new place: fade out whatever plays and start that place's music.
    enter(context, slot, now, selection) {
        const previous = this.current, outgoing = this.piece;
        let handover = slot==='survey-pass' ? {fadeOut:4,delay:.35,swell:4} : transition(previous, context);
        // A forced restart (review page auditions) switches briskly.
        if (!this.slot) handover = { fadeOut: 1.2, delay: Math.min(0.3, handover.delay), swell: Math.min(1.5, handover.swell) };
        // A fight that ends is remembered twice: briefly, so a re-engagement
        // resumes it, and in the history, so the next fresh fight gets another
        // piece (combat never runs out its length, so it never reaches finish()).
        if (previous === 'combat' && outgoing) {
            this.remember('combat', outgoing.id);
            this.lastCombat = this.freshFightPending ? null : { piece: outgoing, at: now };
        }
        if (outgoing && previous !== 'combat' && (previous !== 'station' || outgoing.once) && this.group?.track?.current)
            this.remember(outgoing.context, outgoing.id);
        this.freshFightPending = false;
        if (this.group) this.retire(this.group, handover.fadeOut);
        // Resting (no group) there is nothing to wait for.
        if (!this.group && context !== 'combat') handover.delay = Math.min(handover.delay, 0.1);
        this.group = null;
        this.current = context; this.slot = slot;
        this.piece = null;
        if (context === 'station') this.nextCombat = undefined;
        this.begin(selection ?? this.choose(context), now, previous, outgoing, handover);
        this.manager.pruneTracks?.();
    }

    // Which piece plays here. Weighted by system/region, never the same
    // piece twice running when the pool allows it.
    choose(context) {
        const audition = this.audition && PIECE_BY_ID[this.audition.id];
        if (audition?.context === context) return audition;
        // The session's very first piece: a dock with an opener (Helix) plays
        // that song once, then its own theme after the usual rest.
        const opening = !this.opened;
        this.opened = true;
        if (context === 'station') return (opening && sessionOpenerFor(this.dockId)) || dockThemeFor(this.dockId);
        // One fight, one piece: a quick re-engagement picks up where it left off.
        const last = this.lastCombat;
        if (context === 'combat' && last && this.context.currentTime - last.at < COMBAT_MEMORY && isApproved(last.piece)) return last.piece;
        let pool = (PIECES_BY_CONTEXT[context] ?? PIECES_BY_CONTEXT.open).filter(isApproved);
        if (!pool.length && CALM.has(context)) pool = PIECES_BY_CONTEXT.open.filter(isApproved);
        const recent = this.history.get(historyKey(context)) ?? [];
        const cue = context === 'combat' && this.combatCue;
        if (context === 'combat') {
            // Reserve competition tracks for the appropriate mode. Allow
            // standard combat tracks between exclusives to avoid repeats.
            pool = pool.filter(p => !p.cue || p.cue === cue);
            const next = this.nextCombat;
            this.nextCombat = undefined;
            if (next && pool.includes(next) && !recent.includes(next.id) && next.cue === cue) return next;
            const matches = cue && pool.filter(p => p.cue === cue && !recent.includes(p.id));
            if (matches?.length) return this.pick(matches);
            if (next && pool.includes(next) && !recent.includes(next.id)) return next;
        }
        if (pool.length <= 1) return pool[0];
        const weights = pool.map(piece => pieceWeight(piece, this.systemId, this.regionId, context));
        if (!weights.some(weight => weight > 0)) weights.fill(1);
        const fresh = weights.map((weight, index) => recent.includes(pool[index].id) ? 0 : weight);
        const index = weightedIndex(fresh.some((weight) => weight > 0) ? fresh : weights, this.random());
        return pool[Math.max(0, index)];
    }

    // A new fight by design (an Arena wave): it never resumes the previous
    // piece. Mid-fight (the score still holding from the last wave) it lands
    // on a new piece at once, with the full opening hit.
    freshFight(cue) {
        if (cue) this.combatCue = cue;
        this.lastCombat = null;
        if (this.current !== 'combat' || !this.piece) return;
        this.freshFightPending = true;
        this.enter('combat', 'combat', this.context.currentTime);
    }

    remember(context, id) {
        context = historyKey(context);
        const recent = this.history.get(context) ?? [];
        const index = recent.indexOf(id);
        if (index >= 0) recent.splice(index, 1);
        recent.unshift(id);
        recent.length = Math.min(recent.length, HISTORY[context] ?? 2);
        this.history.set(context, recent);
    }

    begin(piece, now, previous, outgoing, handover = transition(previous === 'rest' ? undefined : previous, this.current)) {
        if (!piece) return;
        const context = this.current;
        this.piece = piece;
        this.beat = 60 / piece.tempo;
        this.barSeconds = this.beat * (piece.beats ?? 4);
        this.bar = 0; this.tier = 0;
        const rotation = ROTATION[context];
        const bars = this.audition?.id === piece.id ? this.audition.bars : rotation && this.pace?.bars;
        if (bars) this.length = bars;
        else if (rotation) {
            const [lo, hi] = piece.minutes ?? rotation.minutes;
            this.length = Math.max(8, Math.round(this.range(lo, hi) * 60 / this.barSeconds / 4) * 4);
        }
        else this.length = Infinity;
        const trim = piece.trim ?? 1;
        const fresh = (target) => { const node = this.context.createGain(); node.gain.value = trim; node.connect(target); return node; };
        const group = this.group = { bus: fresh(this.out), pad: fresh(this.padIn), echo: fresh(this.echoIn), wet: fresh(this.manager.musicReverbGain), synths: [], nodes: [], trim, state: {} };
        group.nodes.push(group.bus, group.pad, group.echo, group.wet);
        const combat = context === 'combat';
        // Ambient themes wait for the outgoing piece to thin out, then swell
        // in (out of a rest they simply rise); combat lands at once.
        const delay = previous === 'rest' ? 0.1 : handover.delay;
        const swell = previous === 'rest' ? 3 : handover.swell;
        // A finished song (`once`) opens on its own first note: no swell.
        if (!combat && swell > 0 && !piece.once) {
            for (const node of group.nodes) {
                node.gain.setValueAtTime(0.0001, now);
                node.gain.setValueAtTime(0.0001, now + delay);
                node.gain.linearRampToValueAtTime(trim, now + delay + swell);
            }
        }
        const echo = this.beat * (piece.echo ?? 0.75);
        this.echoLeft.delayTime.setTargetAtTime(echo, now, 0.05);
        this.echoRight.delayTime.setTargetAtTime(echo, now, 0.05);
        this.loadInstruments(piece, group, now);
        piece.setup?.(this, group);
        if (piece.track) {
            // A finished recording: no bars to write, no synthesized opening.
            this.nextBar = Infinity;
            this.startTrack(piece, group, now + (combat ? 0.03 : Math.max(0.1, delay)));
            if (!combat && previous === 'combat' && outgoing) this.resolveCombat(now, outgoing);
            // Fights only happen in flight: a dock fetches no combat recording.
            if (!combat && context !== 'station') this.prefetchCombat();
            return;
        }
        if (combat) {
            // The fight opens with a hit, not a fade; a resumed fight gets a
            // lighter one. A band piece opens on its own first bar instead.
            const resumed = this.lastCombat?.piece === piece;
            if (piece.opening) group.opening = resumed ? 0.5 : 1;
            else {
                this.drum(now + 0.02, 'm-impact', resumed ? 0.32 : 0.6, { wet: 0.6 }, this.sting);
                if (!resumed) this.drum(now + 0.02, 'm-sub-drop', 0.35, {}, this.sting);
            }
            this.nextBar = now + 0.06;
        }
        else {
            // A fight without a combat piece was silent; it needs no resolve.
            if (previous === 'combat' && outgoing) this.resolveCombat(now, outgoing);
            if (context !== 'station') this.prefetchCombat();
            this.nextBar = now + Math.max(0.1, delay);
        }
    }

    // The piece has run its length: a closing cadence, then silence.
    finish(at) {
        const piece = this.piece, rotation = ROTATION[this.current] ?? { rest: [20, 40] };
        piece.end?.(this, at, this.sting);
        this.retire(this.group, Math.min(4, this.barSeconds * 1.2));
        this.group = null; this.piece = null;
        this.remember(piece.context, piece.id);
        const rest = this.audition?.id === piece.id ? this.audition.rest ?? 4 : this.pace?.rest ?? this.range(...rotation.rest);
        this.restUntil = at + rest;
    }

    synth(group, target, options) {
        const synth = new MonoSynth(this, target, options);
        group.synths.push(synth);
        return synth;
    }
    // A mono synth for a solo voice (steel, harmonica, fiddle, whistle): its
    // own pan and reverb/echo sends, where plain synths play dry.
    solo(group, options, { pan = 0, wet = 0.4, echo = 0 } = {}) {
        const input = this.context.createGain();
        this.route(input, pan, group.bus, wet, echo, group);
        return this.synth(group, input, options);
    }

    // A solo voice on a recorded instrument. Options: pan, wet, echo, attack
    // (a steel swell is slow), release, vibrato (cents) at `rate` after
    // `delay`, offset (seconds into the recording, past a pick).
    instrument(group, name, options = {}) {
        return new SampledVoice(this, group, name, options);
    }

    // One recorded note: the nearest loaded sample, repitched. `seconds` > 0
    // releases the note then (else it rings out); `from` starts it that many
    // semitones away and glides home after `hold` (a slide or a bend).
    // Returns false while the instrument is not loaded.
    sample(at, name, midi, level, { seconds = 0, attack = 0.004, release = 0.08, from = 0, hold = 0, glide = 0.05, vibrato = 0, rate = 5, delay = 0.3, offset = 0, cutoff = 0, pan = 0, wet = 0.35, echo = 0, human = 1 } = {}, group = this.group) {
        const notes = INSTRUMENTS[name]?.notes, slots = this.manager.bank.slots?.(`i-${name}`);
        if (!notes || !slots || !group) return false;
        // The nearest recorded note; between takes of it, a random one.
        let pick = -1, ties = 0;
        for (let index = 0; index < notes.length; index += 1) {
            if (!slots[index]) continue;
            const distance = Math.abs(notes[index].midi - midi), best = pick < 0 ? Infinity : Math.abs(notes[pick].midi - midi);
            if (distance < best) { pick = index; ties = 1; }
            else if (distance === best && notes[index].midi === notes[pick].midi && this.random() * (ties += 1) < 1) pick = index;
        }
        if (pick < 0) return false;
        if (human) [at, level] = this.humanize(at, level, human);
        const context = this.context, buffer = slots[pick], note = notes[pick];
        const source = context.createBufferSource(), gain = context.createGain();
        const speed = Math.pow(2, (midi - note.midi) / 12);
        const natural = Math.max(0.05, (buffer.duration - offset) / speed);
        const sounding = seconds > 0 ? Math.min(seconds, natural) : natural;
        const stopAt = at + Math.min(natural, sounding + release * 6) + 0.02;
        source.buffer = buffer;
        source.playbackRate.setValueAtTime(speed, at);
        // Vibrato fades in after `delay`, as a player's would.
        const span = stopAt - at - delay;
        if (vibrato > 0 && span > 0.15) {
            const points = Math.ceil(span * 40) + 2, curve = new Float32Array(points);
            for (let index = 0; index < points; index += 1) {
                const time = span * index / (points - 1);
                curve[index] = speed * Math.pow(2, vibrato * Math.min(1, time / 0.4) * Math.sin(2 * Math.PI * rate * time) / 1200);
            }
            source.playbackRate.setValueCurveAtTime(curve, at + delay, span);
        }
        if (from) {
            source.detune.setValueAtTime(note.tune + from * 100, at);
            source.detune.setValueAtTime(note.tune + from * 100, at + hold);
            source.detune.setTargetAtTime(note.tune, at + hold, glide);
        }
        else source.detune.value = note.tune;
        const peak = level * SAMPLE_GAIN;
        if (attack > 0.006) { gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(peak, at + attack); }
        else gain.gain.setValueAtTime(peak, at);
        if (sounding < natural) gain.gain.setTargetAtTime(0, at + sounding, release);
        let tail = source;
        if (cutoff > 0) {
            const filter = context.createBiquadFilter();
            filter.type = 'lowpass'; filter.Q.value = 0.7; filter.frequency.value = cutoff;
            source.connect(filter); tail = filter;
        }
        tail.connect(gain);
        source.start(at, offset); source.stop(stopAt);
        this.route(gain, pan, group.bus, wet, echo, group);
        return true;
    }

    // A few milliseconds off the beat and a little louder or softer, as a
    // player would be; never earlier than the audio clock allows.
    humanize(at, level, amount = 1) {
        const shifted = at + (this.random() - 0.5) * 2 * HUMAN_TIME * amount;
        return [Math.max(this.context.currentTime, shifted), level * (1 + (this.random() - 0.5) * 2 * HUMAN_LEVEL * amount)];
    }

    // One hit on the recorded brush kit: `vel` (0–1) picks the velocity
    // layer, so a soft tap also sounds soft; takes alternate at random.
    // `seconds` cuts a long sound (a stir, a cymbal) short.
    hit(at, name, level, { vel = 0.7, seconds = 0, rate = 1, pan = 0, wet = 0.2, echo = 0, human = 1 } = {}, group = this.group) {
        const notes = INSTRUMENTS.kit?.notes, slots = this.manager.bank.slots?.('i-kit');
        if (!notes || !slots || !group) return false;
        let pick = -1, ties = 0;
        for (let index = 0; index < notes.length; index += 1) {
            if (!slots[index] || notes[index].hit !== name) continue;
            const distance = Math.abs(notes[index].vel - vel), best = pick < 0 ? Infinity : Math.abs(notes[pick].vel - vel);
            if (distance < best - 1e-6) { pick = index; ties = 1; }
            else if (Math.abs(distance - best) <= 1e-6 && this.random() * (ties += 1) < 1) pick = index;
        }
        if (pick < 0) return false;
        if (human) [at, level] = this.humanize(at, level, human);
        const context = this.context, source = context.createBufferSource(), gain = context.createGain();
        source.buffer = slots[pick];
        source.playbackRate.value = rate * (human ? 1 + (this.random() - 0.5) * 0.02 : 1);
        gain.gain.setValueAtTime(level * KIT_GAIN, at);
        const natural = slots[pick].duration / source.playbackRate.value;
        if (seconds > 0 && seconds < natural) gain.gain.setTargetAtTime(0, at + seconds, 0.08);
        source.connect(gain);
        source.start(at); source.stop(at + (seconds > 0 ? Math.min(natural, seconds + 0.5) : natural) + 0.02);
        this.route(gain, pan, group.bus, wet, echo, group);
        return true;
    }

    // A piece's recorded instruments load when it begins and are released
    // once no playing or fading piece needs them. Until they are decoded
    // (or LOAD_WAIT passes) the piece holds its first bar.
    loadInstruments(piece, group, now) {
        group.instruments = piece.instruments ?? [];
        const loads = group.instruments.map((name) => this.manager.bank.load?.(`inst-${name}`));
        if (!piece.track) loads.push(this.manager.bank.load?.('music'));
        if (!loads.some((load) => typeof load?.then === 'function')) return;
        group.loadUntil = now + LOAD_WAIT;
        Promise.all(loads).then(() => { group.loadUntil = 0; }, () => { group.loadUntil = 0; });
    }
    // A recording is still wanted by the playing piece or the next fight.
    wants(file) {
        return this.group?.track?.piece.track === file || this.nextCombat?.track === file;
    }
    // Choose the next fight's recording now and fetch its bytes in calm
    // flight, so the fight does not wait on the network.
    prefetchCombat() {
        if (this.nextCombat || !this.manager.prefetchTrack || this.current === 'race') return;
        const next = this.choose('combat');
        if (!next?.track) return;
        this.nextCombat = next;
        this.manager.prefetchTrack(next.track);
    }
    // Recorded pieces (`track`: a file under assets/audio/, `loop`: [start,
    // end] seconds on bar lines, `xfade`: seam crossfade) hold their context
    // and never finish. A song (`once`, calm flight) plays its file through
    // to the end and then rests like a written piece.
    // The decoded buffer lives only while its piece plays or fades; the
    // compressed bytes of recent tracks stay cached so a fight starts fast.
    // A fight that flares up again resumes where its recording stopped.
    startTrack(piece, group, at) {
        const track = group.track = { piece, sources: [], buffer: null }, turning = this.turning;
        const resume = this.lastCombat?.piece === piece && this.trackResume?.file === piece.track ? this.trackResume.offset : undefined;
        const flyby = this.slot==='survey-pass';
        const load = this.manager.loadTrack?.(piece.track, flyby || piece.context === 'combat');
        if (!load) { if (piece.once) this.finish(this.context.currentTime); return; }
        const play = (buffer) => {
            if (!buffer || group.deadAt || this.group !== group) return;
            track.buffer = buffer;
            const [loopStart, loopEnd] = !piece.once && piece.loop || [piece.start ?? 0, buffer.duration];
            track.loop = [loopStart, Math.min(loopEnd, buffer.duration)];
            const offset = resume !== undefined && resume >= (piece.start ?? 0) && resume < track.loop[1] ? resume : piece.start ?? 0;
            const fadeIn = turning ? 2.5 : resume !== undefined ? 0.6 : 0.02;
            const start = Math.max(at, this.context.currentTime + 0.03);
            if(flyby && Number.isFinite(this.surveyEta)){
                // Align once, after download and decode. No seeks during flight.
                const eta=this.surveyEta-(start-this.context.currentTime);
                const from=clamp(CONVOY_PEAK-eta, piece.start, Math.max(piece.start,track.loop[1]-10));
                this.trackSegment(track,group,start,from,1.4);
                const gain=track.current.gain.gain;
                const peak=start+Math.max(1.5,eta);
                if(eta>15)gain.setValueAtTime(1,peak-13);
                gain.linearRampToValueAtTime(1+0.5*clamp(1+eta/12,0,1),peak);
                gain.linearRampToValueAtTime(1,peak+10);
            }else this.trackSegment(track, group, start, offset, fadeIn);
            track.startedAt = track.current.at;
        };
        // An already decoded buffer (the offline mix) starts at once.
        // A song that cannot load (offline, never cached) yields to the rest.
        const failed = () => { if (piece.once && this.group === group) this.finish(this.context.currentTime); };
        if (typeof load.then === 'function') load.then((buffer) => (buffer ? play(buffer) : failed()), failed);
        else play(load);
    }
    // One pass from `offset` to the loop end; the next pass is scheduled
    // shortly before this one reaches the seam (updateTrack).
    trackSegment(track, group, at, offset, fadeIn) {
        const context = this.context, source = context.createBufferSource(), gain = context.createGain();
        source.buffer = track.buffer;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.linearRampToValueAtTime(1, at + fadeIn);
        source.connect(gain); gain.connect(group.bus);
        source.start(at, offset);
        group.nodes.push(gain);
        track.sources.push(source);
        track.current = { source, gain, at, offset, seam: at + track.loop[1] - offset };
    }
    updateTrack(now) {
        const group = this.group, track = group?.track, current = track?.current;
        if (!current || current.seam - now > LOOKAHEAD + 0.5) return;
        // A song ends where its recording ends.
        if (this.piece.once) { if (now >= current.seam) this.finish(current.seam); return; }
        const xfade = this.piece.xfade ?? 0.04, seam = current.seam;
        if (this.current === 'combat' && seam - track.startedAt >= TRACK_TURN && this.turnTrack(now)) return;
        current.gain.gain.setValueAtTime(1, seam - xfade / 2);
        current.gain.gain.linearRampToValueAtTime(0.0001, seam + xfade / 2);
        current.source.stop(seam + xfade / 2 + 0.02); current.source.stopped = true;
        this.trackSegment(track, group, seam - xfade / 2, Math.max(0, track.loop[0] - xfade / 2), xfade);
    }
    // Crossfade into another recording; false when there is none to turn to.
    turnTrack(now) {
        const piece = this.piece;
        this.remember('combat', piece.id);
        let next = this.choose('combat');
        if (next === piece) {
            const others = PIECES_BY_CONTEXT.combat.filter(other => other !== piece && other.track && isApproved(other) && (!other.cue || other.cue === this.combatCue));
            next = others.length ? this.pick(others) : undefined;
        }
        if (!next?.track) return false;
        this.retire(this.group, 3);
        this.group = null; this.piece = null;
        this.turning = true;
        this.begin(next, now, 'turn', null, { fadeOut: 3, delay: 0, swell: 0 });
        this.turning = false;
        this.manager.pruneTracks?.();
        return true;
    }
    // Where the recording stood when its group faded (for a resumed fight).
    trackPosition(group, now) {
        const current = group.track?.current, loop = group.track?.loop;
        if (!current || now < current.at) return undefined;
        const position = current.offset + (now - current.at);
        return position < loop[1] ? position : loop[0];
    }
    releaseInstruments(group) {
        const live = new Set([...(this.group?.instruments ?? []), ...(this.retired ?? []).flatMap((other) => other.instruments ?? [])]);
        for (const name of group.instruments ?? []) if (!live.has(name)) this.manager.bank.release?.(`inst-${name}`);
    }

    // Fade a group out, then stop its synths and drop it from the graph.
    retire(group, seconds) {
        const now = this.context.currentTime;
        for (const node of group.nodes) {
            node.gain.cancelScheduledValues(now);
            node.gain.setValueAtTime(Math.max(node.gain.value, 0.0001), now);
            node.gain.linearRampToValueAtTime(0.0001, now + seconds);
        }
        for (const synth of group.synths) synth.stop(now + seconds + 0.1);
        if (group.track) {
            const offset = this.trackPosition(group, now);
            if (offset !== undefined) this.trackResume = { file: group.track.piece.track, offset, at: now };
            for (const source of group.track.sources) if (!source.stopped) { source.stop(now + seconds + 0.1); source.stopped = true; }
        }
        group.deadAt = now + seconds + 0.25;
        (this.retired ??= []).push(group);
    }
    // Drop faded groups from the graph, timed on the audio clock.
    sweep(now) {
        if (!this.retired?.length || now < this.retired[0].deadAt) return;
        const group = this.retired.shift();
        for (const node of group.nodes) node.disconnect();
        if (group.track) group.track = null;
        this.releaseInstruments(group);
    }

    // Discrete combat escalation (0/1/2) with hysteresis, so a single
    // straggler does not flicker the arrangement.
    updateTier(danger) {
        const desired = danger >= 0.8 ? 2 : danger >= 0.55 ? 1 : 0;
        if (desired > this.tier) this.tier = desired;
        else if (desired < this.tier && danger < (this.tier === 2 ? 0.7 : 0.45)) this.tier = desired;
    }

    playBar(at) {
        const phrase = this.bar % 8;
        // Eight-bar breathing: four bars build, four relax.
        this.intensity = phrase < 4 ? 0.72 + phrase * 0.09 : 0.99 - (phrase - 3) * 0.075;
        if (this.group.opening) { this.piece.opening(this, at, this.group, this.group.opening); this.group.opening = 0; }
        this.piece.bar(this, at, this.group);
    }

    // What the review page shows.
    nowPlaying() {
        const now = this.context?.currentTime ?? 0;
        return { id: this.piece?.id ?? null, title: this.piece?.title ?? null, context: this.current, bar: this.bar, length: this.length, resting: !this.piece && now < this.restUntil, restLeft: Math.max(0, this.restUntil - now) };
    }

    // ------------------------------------------------------------ instruments

    // Sustained ensemble voice: two detuned wavetable oscillators through a
    // filter that opens with the swell.
    // `bend` rises and returns; `fall` slides away for the whole note.
    pad(at, midi, seconds, level, { cutoff = 1400, attack = 0.9, release = 1.6, pan = 0, wave = 'warm', detune = 7, wet = 0.5, bend = 0, fall = 0 } = {}, group = this.group) {
        const context = this.context, filter = context.createBiquadFilter(), gain = context.createGain(), frequency = hz(midi);
        const end = at + Math.max(seconds, attack) + release;
        for (const cents of [-detune, detune]) {
            const oscillator = context.createOscillator();
            oscillator.setPeriodicWave(this.waves[wave]);
            oscillator.frequency.setValueAtTime(frequency, at);
            if (bend) {
                oscillator.frequency.exponentialRampToValueAtTime(frequency * Math.pow(2, bend / 12), at + seconds * 0.45);
                oscillator.frequency.exponentialRampToValueAtTime(frequency, at + seconds);
            }
            else if (fall) oscillator.frequency.exponentialRampToValueAtTime(frequency * Math.pow(2, fall / 12), at + seconds);
            oscillator.detune.value = cents;
            oscillator.connect(filter); oscillator.start(at); oscillator.stop(end + 0.05);
        }
        filter.type = 'lowpass'; filter.Q.value = 0.6;
        filter.frequency.setValueAtTime(cutoff * 0.45, at);
        filter.frequency.linearRampToValueAtTime(cutoff, at + attack);
        filter.frequency.setTargetAtTime(cutoff * 0.6, at + attack, Math.max(0.2, seconds));
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.linearRampToValueAtTime(level, at + attack);
        gain.gain.setTargetAtTime(0.0001, at + Math.max(seconds, attack), release / 5);
        filter.connect(gain);
        this.route(gain, pan, group.pad, wet, 0, group);
    }

    // Wordless choir: a detuned saw pair through three vowel formants, with
    // vibrato that blooms after the attack. Keep it in the low-mid register.
    // `scoop` (semitones, usually negative) slides up into the note: a wail.
    choir(at, midi, seconds, level, { vowel = 'oo', attack = 1.4, release = 2.2, pan = 0, wet = 0.7, detune = 8, vibrato = 14, scoop = 0 } = {}, group = this.group) {
        const context = this.context, frequency = hz(midi), hold = Math.max(seconds, attack), end = at + hold + release + 0.05;
        const envelope = context.createGain();
        envelope.gain.setValueAtTime(0.0001, at);
        envelope.gain.linearRampToValueAtTime(level * CHOIR_GAIN, at + attack);
        envelope.gain.setTargetAtTime(0.0001, at + hold, release / 5);
        const lfo = context.createOscillator(), depth = context.createGain();
        lfo.frequency.value = this.range(4.4, 5.4);
        depth.gain.setValueAtTime(0, at);
        depth.gain.linearRampToValueAtTime(vibrato, at + attack);
        lfo.connect(depth); lfo.start(at); lfo.stop(end);
        // Lower voices sit on slightly lower formants.
        const shift = midi < 50 ? 0.86 : midi < 57 ? 0.93 : 1;
        const filters = VOWELS[vowel].map(([formant, weight, q]) => {
            const filter = context.createBiquadFilter(), amount = context.createGain();
            filter.type = 'bandpass'; filter.frequency.value = formant * shift; filter.Q.value = q;
            amount.gain.value = weight;
            filter.connect(amount); amount.connect(envelope);
            return filter;
        });
        for (const cents of [-detune, detune]) {
            const oscillator = context.createOscillator();
            oscillator.type = 'sawtooth'; oscillator.detune.value = cents;
            oscillator.frequency.setValueAtTime(frequency * Math.pow(2, scoop / 12), at);
            if (scoop) oscillator.frequency.exponentialRampToValueAtTime(frequency, at + Math.min(attack, 0.8) * 0.7);
            depth.connect(oscillator.detune);
            for (const filter of filters) oscillator.connect(filter);
            oscillator.start(at); oscillator.stop(end);
        }
        this.route(envelope, pan, group.pad, wet, 0, group);
    }

    // Bowed string section: three detuned saws, a filter that opens with the
    // bow and vibrato that arrives late. Short attacks give brass-like swells.
    strings(at, midi, seconds, level, { attack = 0.9, release = 1.6, cutoff = 2200, pan = 0, wet = 0.55, detune = 9, vibrato = 10, wave } = {}, group = this.group) {
        const context = this.context, frequency = hz(midi), hold = Math.max(seconds, attack), end = at + hold + release + 0.05;
        const filter = context.createBiquadFilter(), envelope = context.createGain();
        filter.type = 'lowpass'; filter.Q.value = 0.5;
        filter.frequency.setValueAtTime(cutoff * 0.35, at);
        filter.frequency.linearRampToValueAtTime(cutoff, at + attack);
        filter.frequency.setTargetAtTime(cutoff * 0.75, at + attack, Math.max(0.3, seconds * 0.5));
        envelope.gain.setValueAtTime(0.0001, at);
        envelope.gain.linearRampToValueAtTime(level * STRINGS_GAIN, at + attack);
        envelope.gain.setTargetAtTime(0.0001, at + hold, release / 5);
        const lfo = context.createOscillator(), depth = context.createGain();
        lfo.frequency.value = this.range(4.8, 5.6);
        depth.gain.setValueAtTime(0, at);
        depth.gain.setValueAtTime(0, at + attack * 0.6);
        depth.gain.linearRampToValueAtTime(vibrato, at + attack + 0.8);
        lfo.connect(depth); lfo.start(at); lfo.stop(end);
        for (const cents of [-detune, 0, detune]) {
            const oscillator = context.createOscillator();
            if (wave) oscillator.setPeriodicWave(this.waves[wave]); else oscillator.type = 'sawtooth';
            oscillator.frequency.value = frequency; oscillator.detune.value = cents;
            depth.connect(oscillator.detune);
            oscillator.connect(filter); oscillator.start(at); oscillator.stop(end);
        }
        filter.connect(envelope);
        this.route(envelope, pan, group.pad, wet, 0, group);
    }

    // Marimba-like mallet: a sine body and a quickly fading fourth partial.
    // Woody rather than bright; stays below C6.
    mallet(at, midi, level, { decay = 1.1, pan = 0, echo = 0.2, wet = 0.4, hard = 0.25 } = {}, group = this.group) {
        const context = this.context, frequency = hz(midi), envelope = context.createGain(), overtone = context.createGain();
        const body = context.createOscillator(), partial = context.createOscillator();
        body.frequency.value = frequency; partial.frequency.value = frequency * 3.93;
        envelope.gain.setValueAtTime(0.0001, at);
        envelope.gain.linearRampToValueAtTime(level, at + 0.01);
        envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.01 + decay);
        overtone.gain.setValueAtTime(hard, at);
        overtone.gain.exponentialRampToValueAtTime(0.0001, at + 0.01 + decay * 0.22);
        partial.connect(overtone); overtone.connect(envelope); body.connect(envelope);
        const end = at + decay + 0.06;
        body.start(at); partial.start(at); body.stop(end); partial.stop(end);
        this.route(envelope, pan, group.bus, wet, echo, group);
    }

    // FM voice. ratio 1 with a low index is a mellow electric piano; ratio
    // 3.5 is a glassy bell. A soft attack keeps it from ever reading as a "ding".
    bell(at, midi, level, { decay = 1.8, attack = 0.04, ratio = 3.5, index = 1.6, pan = 0, echo = 0.35, wet = 0.5 } = {}, group = this.group) {
        const context = this.context, frequency = hz(midi);
        const carrier = context.createOscillator(), modulator = context.createOscillator(), depth = context.createGain(), gain = context.createGain();
        carrier.frequency.value = frequency; modulator.frequency.value = frequency * ratio;
        depth.gain.setValueAtTime(frequency * index, at);
        depth.gain.exponentialRampToValueAtTime(Math.max(1, frequency * index * 0.08), at + attack + decay * 0.5);
        modulator.connect(depth); depth.connect(carrier.frequency);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.linearRampToValueAtTime(level, at + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
        carrier.connect(gain);
        const end = at + attack + decay + 0.05;
        carrier.start(at); modulator.start(at); carrier.stop(end); modulator.stop(end);
        this.route(gain, pan, group.bus, wet, echo, group);
    }

    // Filtered wavetable pluck: warm, short, woody.
    pluck(at, midi, level, { decay = 1.2, attack = 0.03, cutoff = 1600, pan = 0, echo = 0.3, wet = 0.4 } = {}, group = this.group) {
        const context = this.context, oscillator = context.createOscillator(), filter = context.createBiquadFilter(), gain = context.createGain();
        oscillator.setPeriodicWave(this.waves.pluck);
        oscillator.frequency.value = hz(midi);
        filter.type = 'lowpass'; filter.Q.value = 1.1;
        filter.frequency.setValueAtTime(cutoff, at);
        filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoff * 0.22), at + decay * 0.6);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.linearRampToValueAtTime(level, at + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
        oscillator.connect(filter); filter.connect(gain);
        oscillator.start(at); oscillator.stop(at + attack + decay + 0.05);
        this.route(gain, pan, group.bus, wet, echo, group);
    }

    // Plucked string: electric twang, a round acoustic or a banjo. `ring`
    // damps the note after that many seconds (a palm mute is a short ring
    // and a low cutoff). `from` starts the note that many semitones away and
    // glides home after `hold` seconds: a bend (from -2, hold .05) or a
    // slide (from -1, hold 0).
    // Tones 'acoustic' and 'banjo' play the recorded instruments once loaded.
    guitar(at, midi, level, { tone = 'twang', ring = 0, cutoff = 0, from = 0, hold = 0.04, glide = 0.035, pan = 0, echo = 0.2, wet = 0.35 } = {}, group = this.group) {
        if (tone in SAMPLED_TONES) {
            if (this.sample(at, tone, midi, level * SAMPLED_GUITAR, { seconds: ring, release: 0.03, from, hold, glide, cutoff, pan, echo, wet }, group)) return;
            tone = SAMPLED_TONES[tone];
        }
        const base = midi - (((midi - STRING_LOW) % STRING_GRID) + STRING_GRID) % STRING_GRID, key = tone + base;
        let buffer = this.stringBuffers.get(key);
        if (!buffer) { buffer = renderString(this.context, base, tone); this.stringBuffers.set(key, buffer); }
        const context = this.context, source = context.createBufferSource(), gain = context.createGain();
        const rate = Math.pow(2, (midi - base) / 12);
        source.buffer = buffer;
        if (from) {
            source.playbackRate.setValueAtTime(rate * Math.pow(2, from / 12), at);
            source.playbackRate.setValueAtTime(rate * Math.pow(2, from / 12), at + hold);
            source.playbackRate.setTargetAtTime(rate, at + hold, glide);
        }
        else source.playbackRate.value = rate;
        const length = buffer.duration / rate, sounding = ring > 0 ? Math.min(ring, length) : length;
        gain.gain.setValueAtTime(level, at);
        if (ring > 0) gain.gain.setTargetAtTime(0.0001, at + sounding, 0.03);
        let tail = source;
        if (cutoff > 0) {
            const filter = context.createBiquadFilter();
            filter.type = 'lowpass'; filter.Q.value = 0.7; filter.frequency.value = cutoff;
            source.connect(filter); tail = filter;
        }
        tail.connect(gain);
        source.start(at); source.stop(at + Math.min(length, sounding + 0.2) + 0.02);
        this.route(gain, pan, group.bus, wet, echo, group);
    }

    // A strummed chord: strings in order, a few milliseconds apart, the
    // inner strings a little softer. `up` strums from the top string down.
    strum(at, notes, level, { spread = 0.011, up = false, ...options } = {}, group = this.group) {
        const order = up ? [...notes].reverse() : notes;
        order.forEach((midi, index) => this.guitar(at + index * spread, midi, level * (index === 0 || index === order.length - 1 ? 1 : 0.8), options, group));
    }

    // One percussion hit from the forged kit. Silent until the kit has loaded.
    drum(at, id, level, { pan = 0, rate = 1, wet = 0, echo = 0 } = {}, group = this.group) {
        const buffer = this.manager.bank.buffer(id);
        if (!buffer) return;
        const source = this.context.createBufferSource(), gain = this.context.createGain();
        source.buffer = buffer; source.playbackRate.value = rate;
        gain.gain.value = level;
        source.connect(gain);
        source.start(at);
        this.route(gain, pan, group.bus, wet, echo, group);
    }

    // Filtered noise swell: wind, breath, distant surf.
    air(at, seconds, level, { frequency = 600, q = 0.8, pan = 0 } = {}, group = this.group) {
        const context = this.context, source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
        source.buffer = this.manager.pinkBuffer; source.loop = true;
        filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = q;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.linearRampToValueAtTime(level, at + seconds * 0.45);
        gain.gain.linearRampToValueAtTime(0.0001, at + seconds);
        source.connect(filter); filter.connect(gain);
        source.start(at, this.random() * 2); source.stop(at + seconds + 0.05);
        this.route(gain, pan, group.bus, 0.4, 0, group);
    }

    route(node, pan, target, wet, echo, group) {
        let tail = node;
        if (pan !== 0) {
            const panner = this.context.createStereoPanner();
            panner.pan.value = clamp(pan, -0.9, 0.9);
            node.connect(panner); tail = panner;
        }
        tail.connect(target);
        const send = (level, bus) => {
            if (!(level > 0)) return;
            const amount = this.context.createGain();
            amount.gain.value = level;
            tail.connect(amount); amount.connect(bus);
        };
        send(wet, group.wet); send(echo, group.echo);
    }

    // Briefly dips the pad bus on a kick so the low end punches through.
    pump(at, depth = 0.55, group = this.group) {
        const gain = group.pad.gain, full = group.trim ?? 1;
        gain.setValueAtTime(depth * full, at);
        gain.linearRampToValueAtTime(full, at + this.beat * 0.5);
    }

    // The fight is over: one last hit, then the chord finally resolves into
    // the outgoing combat piece's home key.
    resolveCombat(now, outgoing) {
        if (outgoing?.resolution) { outgoing.resolution(this, now + 0.05, this.sting); return; }
        void this.manager.bank?.loadIds?.(['m-taiko']);
        const chord = outgoing?.resolve ?? [40, 47, 52, 56, 59];
        this.drum(now + 0.05, 'm-taiko', 0.4, { rate: 0.85, wet: 0.8 }, this.sting);
        chord.forEach((midi, voice) => this.pad(now + 0.1 + voice * 0.05, midi, 2.2, 0.03, { cutoff: 1500, attack: 0.5, release: 2.4, pan: [-0.4, 0.4, -0.2, 0.2, 0][voice] ?? 0, wet: 0.8 }, this.sting));
    }

    // Short accents on top of whatever is playing.
    stinger(name) {
        if (this.manager.musicVolume <= 0.01 || !this.current) return;
        const now = this.context.currentTime + 0.02, sting = this.sting;
        if (name === 'threat') {
            // Something has noticed you: a low swell and a breath of cymbal.
            [28, 40, 47, 52].forEach((midi, voice) => this.pad(now, midi, 1.3, voice ? 0.03 : 0.07, { cutoff: voice ? 1500 : 320, attack: 0.55, release: 1.1, wave: voice ? 'warm' : 'bass', pan: [0, -0.4, 0.4, 0][voice], wet: 0.6, detune: 10 }, sting));
            this.drum(now, 'm-rev-cym', 0.22, { wet: 0.5 }, sting);
            this.drum(now + 1.55, 'm-taiko', 0.3, { rate: 0.9, wet: 0.6 }, sting);
        }
        else if (name === 'kill') {
            if (this.current !== 'combat' || !this.piece || this.piece.track) return;
            this.drum(now, 'm-taiko', 0.4, { wet: 0.5, pan: -0.2 }, sting);
            this.drum(now + 0.075, 'm-taiko', 0.46, { rate: 1.08, wet: 0.5, pan: 0.2 }, sting);
            [52, 59, 64, 66].forEach((midi, voice) => this.pad(now, midi, 0.5, 0.03, { cutoff: 2600, attack: 0.02, release: 0.8, pan: [-0.4, 0.4, -0.15, 0.15][voice], wet: 0.6, detune: 10 }, sting));
        }
        else if (name === 'death') {
            if (this.group) this.retire(this.group, 1.2);
            this.group = null; this.piece = null; this.current = null; this.slot = '';
            this.drum(now, 'm-impact', 0.8, { wet: 0.7 }, sting);
            this.drum(now, 'm-sub-drop', 0.5, {}, sting);
            [52, 51, 46, 40].forEach((midi, voice) => this.pad(now + voice * 0.35, midi, 3.5, 0.035, { cutoff: 700, attack: 1.2, release: 3, pan: [-0.4, 0.4, -0.2, 0.2][voice], wet: 0.9 }, sting));
            // Hold the silence before any theme returns.
            this.holdUntil = now + 5;
        }
    }

    dispose() {
        const now = this.context.currentTime;
        for (const synth of this.group?.synths ?? []) synth.stop(now);
        for (const lfo of this.lfos) { try { lfo.stop(); } catch { /* already stopped */ } }
        this.group = null; this.piece = null; this.current = null; this.slot = '';
        this.nextCombat = undefined;
        this.manager.pruneTracks?.();
    }
}
