// Docked rooms: sparse details for the living bar, concourse and market.
//
// AmbienceAudio places these at random intervals over the synthesized room
// bed, so each is a short mono one-shot; the variety comes from the timing,
// pitch variation and stereo placement at playback.
import * as d from './dsp.mjs';
import { blend, tick, thud } from './kit.mjs';

// Vowel formants (F1, F2) a voice moves between, syllable by syllable.
const VOWELS = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870], [660, 1720], [440, 1020]];

// One distant talker: a buzzing glottal source through two formant filters
// that jump between vowels, gated into syllables and phrases.
function talker(R, seconds, pitch) {
    const n = d.len(seconds);
    const f0 = d.curve(seconds, () => 1).map((_, i) => pitch * (1 + 0.06 * Math.sin(i / d.SR * 2.1 + pitch)));
    const source = d.sum(d.osc(seconds, f0, 'saw'), d.scale(d.noise(seconds, R, 'pink'), 0.25));
    const f1 = new Float32Array(n), f2 = new Float32Array(n), gate = new Float32Array(n);
    let i = Math.floor(R.range(0, 0.4) * d.SR);
    while (i < n) {
        const words = 2 + Math.floor(R() * 5);
        for (let w = 0; w < words && i < n; w += 1) {
            const syllables = 1 + Math.floor(R() * 3);
            for (let s = 0; s < syllables && i < n; s += 1) {
                const [a, b] = VOWELS[Math.floor(R() * VOWELS.length)], length = Math.floor(R.range(0.09, 0.2) * d.SR), level = R.range(0.55, 1);
                for (let k = 0; k < length && i + k < n; k += 1) {
                    const u = k / length;
                    f1[i + k] = a; f2[i + k] = b; gate[i + k] = level * Math.sin(Math.PI * u) ** 0.6;
                }
                i += length;
            }
            i += Math.floor(R.range(0.03, 0.09) * d.SR);
        }
        i += Math.floor(R.range(0.25, 0.8) * d.SR);
    }
    // Smooth the formant jumps so vowels glide like speech.
    const glide = (x) => { let y = x[0] || 500; for (let k = 0; k < n; k += 1) { if (x[k]) y += (x[k] - y) * 0.004; x[k] = y; } return x; };
    const voiced = d.sum(d.bandpass(source, glide(f1), 5), d.scale(d.bandpass(source, glide(f2), 7), 0.6));
    let g = 0; const env = gate.map((x) => (g += (x - g) * 0.01));
    return d.mul(voiced, env);
}

export default {
    // A table of conversation heard across the room: several talkers
    // overlapping, softened by distance. Never intelligible, never a loop.
    'room-babble': {
        variants: 2, peak: -10, group: 'ui', mono: true,
        make: (v, R) => {
            const T = 3.2;
            const voices = [118, 205, 142, 232].map((p, k) => d.scale(talker(R, T, p * (1 + v * 0.04)), k < 2 ? 1 : 0.6));
            const mix = d.lowpass(d.highpass(d.sum(...voices), 180), 2600, 0.6);
            return d.reverb(d.fade(mix, 0.4, 0.6), { time: 1.1, size: 0.9, mix: 0.35, damp: 0.6, seed: 601 + v });
        },
    },
    // A glass set down on a counter: a short, bright modal ring.
    'room-clink': {
        variants: 2, peak: -9, group: 'ui', mono: true,
        make: (v, R) => {
            const T = 0.7, base = 2650 + v * 380;
            const ring = d.modal(tick(R, { hz: 6000, ms: 1 }), [1, 2.32, 4.25, 5.1].map((r, k) => ({ f: base * r, t60: 0.5 / (k + 1), gain: 1 / (k + 1) })), T);
            const knock = d.mul(d.bandpass(d.noise(0.05, R), 900, 2), d.perc(0.05, 0.0005, 0.012));
            return d.reverb(blend([ring, 0.6], [d.pad(knock, T), 0.5]), { time: 0.7, size: 0.6, mix: 0.25, damp: 0.5, seed: 611 + v });
        },
    },
    // A mug set down on a metal table: a dull ceramic tock.
    'room-cup': {
        variants: 1, peak: -10, group: 'ui', mono: true,
        make: (v, R) => {
            const T = 0.4;
            const tock = d.modal(tick(R, { hz: 3000, ms: 2 }), [{ f: 980, t60: 0.08 }, { f: 2210, t60: 0.05, gain: 0.5 }, { f: 3400, t60: 0.03, gain: 0.3 }], T);
            return d.reverb(blend([tock, 0.8], [d.pad(thud(0.15, 160, 90, { tau: 0.03 }), T), 0.4]), { time: 0.6, size: 0.6, mix: 0.2, damp: 0.6, seed: 621 });
        },
    },
    // A chair or bench dragged a little across a deck plate.
    'room-chair': {
        variants: 1, peak: -11, group: 'ui', mono: true,
        make: (v, R) => {
            const T = 0.75;
            const judder = d.curve(T, (t) => 0.5 + 0.5 * Math.sign(Math.sin(t * Math.PI * 2 * (38 + 10 * t))));
            const scrape = d.mul(d.mul(d.bandpass(d.noise(T, R), d.line(T, [[0, 700], [T, 520]]), 3), judder), d.swell(T, 0.25, 1.5, 1.5));
            return d.reverb(d.lowpass(scrape, 2400), { time: 0.8, size: 0.7, mix: 0.25, damp: 0.5, seed: 631 });
        },
    },
    // A crate set down on the cargo floor.
    'room-crate': {
        variants: 1, peak: -8, group: 'ui', mono: true,
        make: (v, R) => {
            const T = 0.6;
            const body = d.modal(thud(0.06, 120, 70, { tau: 0.02 }), [{ f: 96, t60: 0.18 }, { f: 231, t60: 0.1, gain: 0.5 }, { f: 410, t60: 0.06, gain: 0.3 }], T);
            const rattle = d.mul(d.bandpass(d.noise(0.12, R), 1800, 2), d.perc(0.12, 0.002, 0.03));
            return d.reverb(blend([body, 1], [d.pad(rattle, T), 0.35]), { time: 1.2, size: 1.2, mix: 0.3, damp: 0.5, seed: 641 });
        },
    },
    // A cargo scanner or loader acknowledging a tag: two soft low beeps.
    'room-beep': {
        variants: 1, peak: -14, group: 'ui', mono: true,
        make: () => {
            const T = 0.42, out = d.silence(T);
            const pip = (hz) => d.mul(d.osc(0.09, hz, 'tri'), d.curve(0.09, (t) => Math.min(1, t / 0.006) * Math.min(1, (0.09 - t) / 0.03)));
            out.set(pip(880), 0); out.set(pip(660), Math.floor(0.14 * d.SR));
            return d.reverb(d.lowpass(out, 3000), { time: 0.9, size: 1, mix: 0.3, damp: 0.5, seed: 651 });
        },
    },
};
