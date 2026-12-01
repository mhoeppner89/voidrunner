// Location hazards: the Crucible drills, Twinlift Drydock, Thunderhead Deck,
// the Veil's ion sheets and the Wardline mines.
//
// Every telegraph lasts the two seconds its hazard warns for, so the sound
// itself counts the pilot down. The DSP filters are mono, so each layer is
// built in mono and widened or placed onto a stereo canvas at the end.
import * as d from './dsp.mjs';
import { blend, tick, thud, burst } from './kit.mjs';

// Sparse electrical snaps whose density follows `rate(t)` (snaps per second).
function crackles(R, seconds, rate, { lo = 1800, hi = 6500, gain = 1 } = {}) {
    const out = d.canvas(seconds);
    for (let t = 0; t < seconds;) {
        t += -Math.log(1 - R() * 0.999) / Math.max(0.5, rate(t));
        if (t >= seconds - 0.02) break;
        const snap = d.mul(d.bandpass(d.noise(0.018, R), R.range(lo, hi), 1.4), d.perc(0.018, 0.0003, R.range(0.002, 0.006)));
        d.place(out, snap, t, gain * R.range(0.4, 1), R.bipolar() * 0.8);
    }
    return out;
}

export default {
    // ------------------------------------------------------- Thunderhead Deck
    // Two seconds of charge building around the marked ship: a rising hum and
    // static that thickens into a hiss right before the bolt.
    'storm-crackle': {
        variants: 1, peak: -4, group: 'flight', mono: true,
        make: (v, R) => {
            const T = 2.05, out = d.canvas(T + 0.1);
            const rise = (t) => Math.pow(Math.min(1, t / T), 2.2);
            const hum = d.mul(d.lowpass(d.osc(T, d.line(T, [[0, 52 + v * 4], [T, 104 + v * 6]], 'exp'), 'saw'), 420, 1.2), d.curve(T, (t) => 0.05 + 0.95 * rise(t)));
            const hiss = d.mul(d.bandpass(d.noise(T, R, 'pink'), d.line(T, [[0, 900], [T, 4800]], 'exp'), 0.6), d.curve(T, (t) => rise(t) * (0.8 + 0.2 * Math.sin(t * 70))));
            d.place(out, d.widen(d.highpass(d.drive(hum, 1.6), 70), R, 0.4), 0, 0.18);
            d.place(out, d.widen(hiss, R, 0.9), 0, 1.4);
            d.place(out, crackles(R, T, (t) => 6 + 90 * rise(t)), 0, 0.9);
            return d.reverb(d.fade(out, 0.15, 0.02), { time: 1.4, size: 1.2, mix: 0.2, damp: 0.4, seed: 401 + v });
        },
    },
    // The strike: a white crack and tearing rip, a chest-deep boom, then
    // thunder that rolls away in uneven waves across the cloud deck.
    'thunderclap': {
        variants: 1, peak: -1, group: 'flight', mono: true,
        make: (v, R) => {
            const T = 5.2, out = d.canvas(T);
            const crack = blend([tick(R, { hz: 4200, ms: 1.5 }), 1.4], [burst(R, 0.09, { from: 14000, to: 4000, sweep: 0.012, tau: 0.01, attack: 0.0002 }), 1.2]);
            let gate = 1, until = 0;
            const rip = d.mul(d.highpass(d.noise(0.34, R).map((x, i) => { if (i >= until) { gate = R() < 0.5 ? R.range(0.8, 1.6) : R.range(0.05, 0.3); until = i + Math.floor(d.SR / R.range(120, 400)); } return x * gate; }), 700),
                d.perc(0.34, 0.001, 0.09));
            const ripTail = d.fade(rip, 0, 0.06);
            const boom = d.lowpass(d.drive(d.mul(d.osc(1.6, d.curve(1.6, (t) => 34 + (82 + v * 6 - 34) * Math.exp(-t / 0.12))), d.perc(1.6, 0.004, 0.45)), 2.4), 220);
            const boomTail = d.fade(boom, 0, 0.4);
            const waves = d.curve(T, (t) => Math.min(1, t / 0.12) * Math.exp(-t / 1.5));
            const roll = d.mul(d.mul(d.lowpass(d.noise(T, R, 'brown'), d.line(T, [[0, 2400], [1.2, 700], [T, 160]], 'exp'), 0.8), waves),
                d.curve(T, () => 1).map((_, i, a) => 0.55 + 0.45 * Math.sin(i / d.SR * (2.6 + v * 0.4) + Math.sin(i / d.SR * 1.1) * 2)));
            // The cloud deck answering: a mid growl that carries on small speakers.
            const growl = d.fade(d.mul(d.bandpass(d.noise(T, R, 'pink'), d.line(T, [[0, 700], [T, 260]], 'exp'), 0.7), d.mul(waves, d.wander(T, R, 3).map((x) => 0.6 + 0.4 * x))), 0, 0.3);
            const mono = d.drive(blend([d.pad(crack, T), 1.6], [d.pad(ripTail, T), 1.8], [d.pad(boomTail, T), 1.1], [d.fade(roll, 0, 0.3), 1.2], [growl, 1.6]), 1.5);
            const wide = d.widen(d.highpass(mono, 26), R, 0.7, 140);
            d.place(out, wide, 0, 1);
            return d.reverb(out, { time: 3.2, size: 1.6, mix: 0.22, damp: 0.55, predelay: 0.03, seed: 411 + v });
        },
    },

    // -------------------------------------------------------------- the Veil
    // An ion sheet reaching full charge: a tremolo whine that climbs an octave
    // and a half over the two-second warning while sparks multiply.
    'ion-charge': {
        variants: 1, peak: -2, group: 'flight', mono: true,
        make: (v, R) => {
            const T = 2.05, out = d.canvas(T + 0.1);
            const pitch = d.line(T, [[0, 190 + v * 15], [T, 560 + v * 40]], 'exp');
            let phase = 0;
            const trem = d.curve(T, (t) => { phase += (5 + 22 * Math.pow(t / T, 1.6)) / d.SR; return 0.55 + 0.45 * Math.sin(phase * Math.PI * 2); });
            const body = d.mul(d.bandpass(d.sum(d.osc(T, pitch, 'saw'), d.scale(d.fm(T, d.scale(pitch, 2), 1.5, 2.4), 0.5)), d.scale(pitch, 3), 1.1), trem);
            const env = d.curve(T, (t) => 0.2 + 0.8 * Math.pow(t / T, 1.5));
            d.place(out, d.widen(d.mul(body, env), R, 0.6), 0, 0.8);
            d.place(out, crackles(R, T, (t) => 4 + 50 * Math.pow(t / T, 2), { lo: 2500, hi: 8000 }), 0, 0.7);
            return d.reverb(d.fade(out, 0.08, 0.02), { time: 1.2, size: 1, mix: 0.25, damp: 0.3, seed: 421 + v });
        },
    },
    // The sheet discharging: a snapping arc front and a buzzing ion arc that
    // writhes and gutters out into sizzle.
    'ion-arc': {
        variants: 1, peak: -2, group: 'flight', mono: true,
        make: (v, R) => {
            const T = 1.6, out = d.canvas(T);
            const snap = blend([tick(R, { hz: 5200, ms: 1 }), 1.3], [burst(R, 0.06, { from: 12000, to: 3000, sweep: 0.008, tau: 0.008, attack: 0.0002 }), 1]);
            const writhe = d.wander(T, R, 9);
            const buzzHz = d.curve(T, (t, u) => (118 + v * 9) * (1 + 0.18 * writhe[Math.min(writhe.length - 1, Math.floor(u * writhe.length))]));
            const buzz = d.bandpass(d.drive(d.osc(T, buzzHz, 'saw'), 3), d.line(T, [[0, 2600], [T, 700]], 'exp'), 0.7);
            let gate = 1, until = 0;
            const flutter = d.curve(T, () => 1).map((_, i) => { if (i >= until) { gate = R() < 0.75 ? R.range(0.7, 1) : R.range(0, 0.25); until = i + Math.floor(d.SR / R.range(25, 70)); } return gate; });
            const arc = d.mul(d.mul(buzz, flutter), d.perc(T, 0.004, 0.42));
            const sizzle = d.mul(d.highpass(d.noise(T, R, 'pink'), 3000), d.curve(T, (t) => Math.min(1, t / 0.05) * Math.exp(-t / 0.5)));
            const mono = blend([d.pad(snap, T), 1.4], [arc, 1.6], [sizzle, 0.5], [d.pad(thud(0.4, 120, 45, { tau: 0.08 }), T), 0.35]);
            d.place(out, d.widen(mono, R, 0.75), 0, 1);
            return d.reverb(out, { time: 1.1, size: 1, mix: 0.18, damp: 0.4, seed: 431 + v });
        },
    },

    // ---------------------------------------------------- Wardline Minefield
    // A mine waking up: the relay clacks, then a pip train that speeds up and
    // climbs until the 1.85-second fuze.
    'mine-arm': {
        variants: 1, peak: -5, group: 'flight', mono: true,
        make: (v, R) => {
            const T = 1.9, out = d.canvas(T + 0.1);
            const relay = blend([tick(R, { hz: 2200, ms: 2 }), 1], [d.mul(d.bandpass(d.noise(0.05, R), 900 + v * 80, 4), d.perc(0.05, 0.0004, 0.01)), 0.9]);
            d.place(out, relay, 0, 0.8);
            d.place(out, relay, 0.045, 0.5);
            let t = 0.16, gap = 0.3;
            for (let i = 0; t < 1.82; i += 1) {
                const hz = (1250 + v * 90) * Math.pow(2, Math.min(1, t / 1.82) * 0.5);
                const pip = d.mul(d.osc(0.045, hz, 'square'), d.curve(0.045, (s) => Math.min(1, s / 0.002) * Math.min(1, (0.045 - s) / 0.01)));
                d.place(out, d.highpass(d.lowpass(pip, 5000), 400), t, 0.32 + 0.25 * t / 1.82);
                t += gap; gap = Math.max(0.055, gap * 0.8);
            }
            return d.reverb(d.fade(out, 0.0005, 0.02), { time: 0.5, size: 0.4, mix: 0.1, damp: 0.5, seed: 441 + v });
        },
    },

    // ------------------------------------------------------ Twinlift Drydock
    // Crane traverse warning heard over the comm: an industrial two-note horn
    // blown twice across the yard.
    'crane-alarm': {
        variants: 1, peak: -6, group: 'flight',
        make: (v, R) => {
            const T = 2, out = d.canvas(T + 0.6);
            const blast = (hz, len) => {
                const shape = d.curve(len, (t) => Math.min(1, t / 0.04) * Math.min(1, (len - t) / 0.08));
                const tone = d.sum(d.osc(len, hz, 'saw'), d.scale(d.osc(len, hz * 1.26, 'saw'), 0.8), d.scale(d.osc(len, hz * 0.5, 'square'), 0.12));
                return d.mul(d.highpass(d.lowpass(d.drive(tone, 1.8), 1500, 0.9), 160), shape);
            };
            d.place(out, d.widen(blast(233, 0.7), R, 0.3), 0, 0.75);
            d.place(out, d.widen(blast(196, 0.7), R, 0.3), 0.85, 0.75);
            return d.reverb(out, { time: 2.2, size: 1.5, mix: 0.35, damp: 0.5, predelay: 0.04, seed: 451 });
        },
    },
    // ----------------------------------------------------------- the Crucible
    // The mine's drill warning: a rotating siren whooping twice through the
    // hollow rock over its two-second warning.
    'drill-klaxon': {
        variants: 1, peak: -3, group: 'flight', mono: true,
        make: (v, R) => {
            const T = 2, out = d.canvas(T + 0.8);
            const pitch = d.curve(T, (t) => { const u = (t % 1) / 1; return 290 + 230 * Math.sin(Math.min(1, u / 0.7) * Math.PI / 2); });
            const siren = d.mul(d.lowpass(d.drive(d.sum(d.osc(T, pitch, 'saw'), d.scale(d.osc(T, d.scale(pitch, 1.5), 'square'), 0.4)), 1.6), 2200, 0.8),
                d.curve(T, (t) => { const u = t % 1; return Math.min(1, u / 0.05) * Math.min(1, (1 - u) / 0.12); }));
            d.place(out, d.widen(d.highpass(siren, 200), R, 0.4), 0, 0.8);
            return d.reverb(out, { time: 2.6, size: 1.7, mix: 0.4, damp: 0.6, predelay: 0.05, seed: 471 });
        },
    },
    // The drill head sweeping the bore: motor howl and grinding rock for the
    // four-second sweep, with gravel spitting off the cutter.
    'drill-bore': {
        variants: 1, peak: -3, group: 'flight', mono: true,
        make: (v, R) => {
            const T = 4.3, out = d.canvas(T + 0.4);
            const env = d.curve(T, (t) => Math.min(1, t / 0.35) * Math.min(1, (T - t) / 0.5));
            const wobble = d.wander(T, R, 3);
            const motor = d.mul(d.lowpass(d.drive(d.osc(T, d.curve(T, (t, u) => (46 + v * 4) * (1 + 0.04 * wobble[Math.min(wobble.length - 1, Math.floor(u * wobble.length))])), 'saw'), 1.4), 380), env);
            let gate = 1, until = 0;
            const grind = d.mul(d.bandpass(d.noise(T, R, 'pink').map((x, i) => { if (i >= until) { gate = R.range(0.4, 1.3); until = i + Math.floor(d.SR / R.range(30, 80)); } return x * gate; }), 900 + v * 60, 0.7), env);
            d.place(out, d.widen(d.highpass(motor, 60), R, 0.3), 0, 0.3);
            d.place(out, d.widen(grind, R, 0.9), 0, 1.4);
            // The cutter biting rock: a screech that pulses with the head's rotation.
            const screech = d.mul(d.mul(d.bandpass(d.noise(T, R), 1800 + v * 150, 3), d.curve(T, (t) => 0.55 + 0.45 * Math.sin(t * Math.PI * 2 * 7))), env);
            d.place(out, d.widen(screech, R, 0.8), 0, 0.55);
            d.place(out, crackles(R, T, (t) => (t > 0.3 && t < T - 0.4 ? 35 : 3), { lo: 900, hi: 3200, gain: 0.8 }), 0, 0.6);
            return d.reverb(out, { time: 2.2, size: 1.5, mix: 0.3, damp: 0.6, seed: 481 + v });
        },
    },
};
