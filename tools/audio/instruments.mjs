#!/usr/bin/env node
// Recorded instruments for the score: acoustic guitar, steel, electric
// guitar (open and muted), banjo, fiddle, harmonica, upright bass and a
// brush drum kit, one note every few semitones.
//
//   node tools/audio/instruments.mjs            download (cached), process, write
//   node tools/audio/instruments.mjs --check    verify the manifest matches the files
//
// Sources are CC0 or unrestricted (see assets/audio/SOURCES.md). Downloads
// are cached under output/instrument-sources/. Each note is cut at its
// onset, its tuning measured, levelled on its attack, faded and encoded as
// 24 kHz mono MP3 into assets/audio/music/. The generated manifest
// src/game/musicInstruments.js lists the notes with their tuning offsets.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = join(ROOT, 'output/instrument-sources');
const OUT = join(ROOT, 'assets/audio/music');
const MANIFEST = join(ROOT, 'src/game/musicInstruments.js');
const RATE = 48000, OUT_RATE = 24000;

const github = (repo, path, branch = 'HEAD') => `https://raw.githubusercontent.com/${repo}/${branch}/${path.split('/').map(encodeURIComponent).join('/')}`;
const PITCH = { c: 0, db: 1, d: 2, eb: 3, e: 4, f: 5, gb: 6, g: 7, ab: 8, a: 9, bb: 10, b: 11 };
const SHARP = { 'c#': 1, 'd#': 3, 'f#': 6, 'g#': 8, 'a#': 10 };
// Name → MIDI with the source's own octave convention (`shift` octaves).
const midiOf = (name, shift = 0) => {
    const match = /^([a-g](?:#|b)?)(-?\d)$/i.exec(name);
    const pc = match[1].toLowerCase();
    return (Number(match[2]) + 1 + shift) * 12 + (PITCH[pc] ?? SHARP[pc]);
};
const NAMES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];

// One entry per instrument: the notes it keeps, where each comes from, how
// long a note may ring and how its level is measured.
const INSTRUMENTS = {
    // Martin HD28 steel-string acoustic, Jeff Learman (Discord SFZ GM bank, CC0).
    acoustic: {
        seconds: 2.4, attack: 0.35,
        notes: ['040__E2', '043__G2', '046_Bb2', '049_Db3', '052__E3', '055__G3', '058_Bb3', '061_Db4', '064__E4', '068_Ab4', '071__B4', '074__D5'].map((name) => ({
            midi: Number(name.slice(0, 3)), url: github('sfzinstruments/Discord-SFZ-GM-Bank', `Discord GM/Melodic/026-Acoustic Guitar (steel)/MartinGM2_${name}_1.wav`),
        })),
    },
    // Gretsch Anniversary, Karoryfer "Black and Green Guitars" (CC0). Played
    // as a lap steel: swelled in and slid at run time.
    steel: {
        seconds: 3.2, attack: 0.5,
        notes: [52, 55, 58, 61, 64, 67, 70, 73, 76, 79, 82].map((midi) => ({
            midi, url: github('sfzinstruments/karoryfer.black-and-green-guitars', `Samples/green/ord/twang_${NAMES[midi % 12]}${Math.floor(midi / 12)}_mf_rr1.wav`),
        })),
    },
    // The "black" electric from the same library: the twang lead, and its
    // staccato (muted) notes for palm-muted riffs, two takes each so a
    // repeated note never sounds the same twice.
    tele: {
        seconds: 2, attack: 0.3,
        notes: [40, 43, 46, 49, 52, 55, 58, 61, 64, 67, 70, 73, 76, 79, 82].map((midi) => ({
            midi, url: github('sfzinstruments/karoryfer.black-and-green-guitars', `Samples/black/ord/twang_${NAMES[midi % 12]}${Math.floor(midi / 12)}_f_rr1.wav`),
        })),
    },
    mute: {
        seconds: 0.6, attack: 0.15, measure: 0.04,
        notes: [40, 43, 46, 49, 52, 55, 58, 61, 64, 67].flatMap((midi) => [1, 2].map((take) => ({
            midi, take, url: github('sfzinstruments/karoryfer.black-and-green-guitars', `Samples/black/stac/staccato_${NAMES[midi % 12]}${Math.floor(midi / 12)}_rr${take}.wav`),
        }))),
    },
    // SX six-string guitar banjo, itsclipping "ganjo" (CC0).
    banjo: {
        seconds: 1.4, attack: 0.2,
        notes: [[40, 'E3'], [43, 'G3'], [46, 'A#3'], [49, 'C#4'], [52, 'E4'], [55, 'G4'], [58, 'A#4'], [61, 'C#5'], [63, 'D#5'], [67, 'G5'], [70, 'A#5']].map(([midi, name]) => ({
            midi, url: github('sfzinstruments/ganjo', `Common/Banjo_Common - ${name}.wav`),
        })),
    },
    // Violin, University of Iowa MIS 2012, arco mf (free for any use):
    // chromatic runs cut into notes.
    fiddle: {
        seconds: 2.4, attack: 0.4, runs: [
            { url: 'https://theremin.music.uiowa.edu/sound%20files/MIS/Strings/violin2012/Violin.arco.mf.sulG.G3B3.mono.aif', from: 55, keep: [55, 58] },
            { url: 'https://theremin.music.uiowa.edu/sound%20files/MIS/Strings/violin2012/Violin.arco.mf.sulG.C4B5.mono.aif', from: 60, keep: [61] },
            { url: 'https://theremin.music.uiowa.edu/sound%20files/MIS/Strings/violin2012/Violin.arco.mf.sulD.D4B4.mono.aif', from: 62, keep: [64, 67] },
            { url: 'https://theremin.music.uiowa.edu/sound%20files/MIS/Strings/violin2012/Violin.arco.mf.sulA.A4B4.mono.aif', from: 69, keep: [70] },
            { url: 'https://theremin.music.uiowa.edu/sound%20files/MIS/Strings/violin2012/Violin.arco.mf.sulA.C5B5.mono.aif', from: 72, keep: [73, 76, 79, 82] },
        ],
    },
    // Hohner Special 20 in C and F, Versilian Community Sample Library (CC0).
    harmonica: {
        seconds: 2.4, attack: 0.4,
        notes: [['C', 'C3'], ['C', 'E3'], ['F', 'F3'], ['C', 'G3', 'Vib'], ['F', 'A3'], ['C', 'C4'], ['C', 'E4'], ['F', 'F4'], ['C', 'G4'], ['F', 'A4'], ['C', 'C5'], ['C', 'E5'], ['C', 'G5']].map(([key, name, style = 'Normal']) => ({
            midi: midiOf(name, 1), url: github('sgossner/VCSL', `Aerophones/Free Aerophones/Harmonica-Hohner-Special20-${key}/Sustains/${style}/Hohner-Special20${key === 'F' ? '-F' : ''}_${style}_${name}.wav`, 'master'),
        })),
    },
    // 1958 Otto Rubner double bass, pizzicato mf, D. Smolken (CC0).
    bass: {
        seconds: 1.6, attack: 0.15,
        notes: ['c1', 'eb1', 'g1', 'bb1', 'd2', 'f2', 'a2', 'c3', 'e3', 'g3'].map((name) => ({
            midi: midiOf(name), url: github('sfzinstruments/dsmolken.double-bass', `pizz/pizz_${name}_ma.wav`),
        })),
    },
};

// Brush kit, Karoryfer "Swirly Drums" (CC0): each hit keeps a few velocity
// layers (`layers`, the library's own numbers) and two takes of each. Mics
// are summed with `mix` weights. A hit keeps its layers' natural levels.
const swirly = (path) => github('sfzinstruments/karoryfer.swirly-drums', `Samples/${path}`);
const KIT = {
    kick: { seconds: 0.8, layers: [8, 14, 20], top: 22, path: (v, r) => [[`marching_kick/marching_kick_vl${v}_rr${r}_beater.wav`, 0.6], [`marching_kick/marching_kick_vl${v}_rr${r}_reso.wav`, 0.8]] },
    snare: { seconds: 0.9, layers: [3, 6, 9, 12], top: 12, path: (v, r) => [[`snare_main/snare_hit_vl${v}_rr${r}_top.wav`, 0.8], [`snare_main/snare_hit_vl${v}_rr${r}_btm.wav`, 0.4]] },
    stir: { seconds: 2.4, layers: [1, 2], top: 2, from: 0.5, path: (v, r) => [[`snare_stir/stir_dl${v}_rr${r}.wav`, 1]] },
    hat: { seconds: 0.5, layers: [4, 8, 12], top: 12, path: (v, r) => [[`hat_closed/hh_closed_vl${v}_rr${r}.wav`, 1]] },
    foot: { seconds: 0.4, layers: [6], top: 9, path: (v, r) => [[`hat_foot/hh_foot_vl${v}_rr${r}.wav`, 1]] },
    ride: { seconds: 2.4, layers: [6, 12], top: 15, path: (v, r) => [[`ride/ride_vl${v}_rr${r}.wav`, 1]] },
    crash: { seconds: 3, layers: [10], top: 12, takes: [1], path: (v, r) => [[`crash/crash_vl${v}_rr${r}.wav`, 1]] },
    tom: { seconds: 1.2, layers: [9], top: 12, takes: [1], path: (v, r) => [[`tom_mhi/tom_mhi_vl${v}_rr${r}.wav`, 1]] },
    'tom-low': { seconds: 1.4, layers: [9], top: 12, takes: [1], path: (v, r) => [[`tom_floor/tom_floor_vl${v}_rr${r}.wav`, 1]] },
};

function fetchCached(url) {
    const file = join(CACHE, encodeURIComponent(url).replace(/%/g, '_').slice(-180));
    if (!existsSync(file) || statSync(file).size < 1000) {
        mkdirSync(CACHE, { recursive: true });
        execFileSync('curl', ['-sSfL', '--retry', '3', '-o', file, url]);
    }
    return file;
}
// Any audio file → mono float samples at RATE.
function decode(file) {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
    return new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
}
function encode(samples, file) {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-ar', String(OUT_RATE), '-c:a', 'libmp3lame', '-b:a', '48k', file], { input: Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength) });
}
const peakOf = (x) => x.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0);
function rms(x, from, to) {
    let sum = 0; const end = Math.min(x.length, to);
    for (let i = from; i < end; i += 1) sum += x[i] * x[i];
    return Math.sqrt(sum / Math.max(1, end - from));
}
// Normalised autocorrelation with parabolic refinement; the expected note
// resolves octave ambiguity.
function pitch(x, from, expected) {
    const size = 4096, start = Math.min(from, Math.max(0, x.length - size * 2));
    const f0 = 440 * 2 ** ((expected - 69) / 12);
    const lo = Math.floor(RATE / (f0 * 1.25)), hi = Math.ceil(RATE / (f0 / 1.25));
    let best = -1, lag = 0;
    const score = (tau) => {
        let r = 0, a = 0, b = 0;
        for (let i = 0; i < size; i += 1) { const p = x[start + i], q = x[start + i + tau] ?? 0; r += p * q; a += p * p; b += q * q; }
        return r / Math.sqrt(a * b || 1);
    };
    for (let tau = lo; tau <= hi; tau += 1) { const s = score(tau); if (s > best) { best = s; lag = tau; } }
    const l = score(lag - 1), c = best, r = score(lag + 1), shift = (l - r) / (2 * (l - 2 * c + r) || 1);
    const measured = 69 + 12 * Math.log2(RATE / (lag + shift) / 440);
    return { midi: measured, clarity: best };
}
// Onset: first sample above 6 % of the peak, 3 ms early.
function onset(x, from = 0, to = x.length) {
    let peak = 0;
    for (let i = from; i < to; i += 1) peak = Math.max(peak, Math.abs(x[i]));
    for (let i = from; i < to; i += 1) if (Math.abs(x[i]) > peak * 0.06) return Math.max(from, i - Math.round(RATE * 0.003));
    return from;
}
// Silence-separated notes of a chromatic run.
function segments(x) {
    const hop = Math.round(RATE * 0.01), env = [];
    for (let i = 0; i < x.length; i += hop) env.push(rms(x, i, i + hop));
    const peak = Math.max(...env), on = peak * 10 ** (-30 / 20), off = peak * 10 ** (-42 / 20);
    const runs = []; let start = -1, quiet = 0;
    env.forEach((level, i) => {
        if (start < 0) { if (level > on) { start = i; quiet = 0; } return; }
        if (level < off) { if ((quiet += 1) >= 15) { runs.push([start * hop, (i - quiet) * hop]); start = -1; } }
        else quiet = 0;
    });
    if (start >= 0) runs.push([start * hop, x.length]);
    return runs.filter(([a, b]) => b - a > RATE * 0.3);
}

function shape(x, start, spec) {
    const length = Math.round(RATE * spec.seconds), out = new Float32Array(length);
    out.set(x.subarray(start, Math.min(x.length, start + length)));
    // Level on the attack so every note of an instrument sits alike, then
    // fade the tail.
    const level = rms(out, 0, Math.round(RATE * spec.attack)), gain = Math.min(0.12 / (level || 1), 0.89 / (peakOf(out) || 1));
    const fade = Math.round(RATE * Math.min(0.4, spec.seconds * 0.25));
    for (let i = 0; i < length; i += 1) out[i] *= gain * (i > length - fade ? ((length - i) / fade) ** 2 : 1);
    // Remove DC.
    let mean = 0; for (const v of out) mean += v; mean /= length;
    for (let i = 0; i < length; i += 1) out[i] -= mean * Math.min(1, i / 48, (length - i) / 48);
    return out;
}

// Unpitched hits: summed mics, cut at the onset, one gain per hit so the
// velocity layers keep their natural dynamics.
function buildKit() {
    const notes = [];
    for (const [hit, spec] of Object.entries(KIT)) {
        const cuts = [];
        for (const layer of spec.layers) for (const rr of spec.takes ?? [1, 2]) {
            const parts = spec.path(layer, rr).map(([path, weight]) => [decode(fetchCached(swirly(path))), weight]);
            const length = Math.max(...parts.map(([x]) => x.length)), sum = new Float32Array(length);
            for (const [x, weight] of parts) for (let i = 0; i < x.length; i += 1) sum[i] += x[i] * weight;
            const begin = spec.from ? Math.round(RATE * spec.from) : onset(sum);
            const size = Math.round(RATE * spec.seconds), out = new Float32Array(size);
            out.set(sum.subarray(begin, Math.min(sum.length, begin + size)));
            // A stir is cut from inside a long swirl: fade both ends.
            const rise = spec.from ? Math.round(RATE * 0.08) : 0, fade = Math.round(RATE * Math.min(0.3, spec.seconds * 0.3));
            for (let i = 0; i < size; i += 1) out[i] *= Math.min(1, rise ? i / rise : 1, i > size - fade ? ((size - i) / fade) ** 2 : 1);
            cuts.push({ layer, rr, out });
        }
        const gain = 0.89 / Math.max(...cuts.map(({ out }) => peakOf(out)));
        for (const { layer, rr, out } of cuts) {
            for (let i = 0; i < out.length; i += 1) out[i] *= gain;
            const file = `kit-${hit}-${layer}-${rr}.mp3`;
            encode(out, join(OUT, file));
            notes.push({ hit, vel: Math.round(layer / spec.top * 100) / 100, file: `music/${file}` });
        }
    }
    return { seconds: Math.max(...Object.values(KIT).map((spec) => spec.seconds)), notes };
}

function build() {
    mkdirSync(OUT, { recursive: true });
    for (const file of readdirSync(OUT)) if (file.endsWith('.mp3')) rmSync(join(OUT, file));
    const manifest = {}, problems = [];
    for (const [name, spec] of Object.entries(INSTRUMENTS)) {
        const notes = [];
        const take = (x, from, to, expected, source, rr = 0) => {
            const start = onset(x, from, to), measured = pitch(x, start + Math.round(RATE * (spec.measure ?? 0.12)), expected);
            const tune = Math.round((expected - measured.midi) * 100);
            if (Math.abs(tune) > 60 || measured.clarity < 0.6) problems.push(`${name} ${expected}: measured ${measured.midi.toFixed(2)} clarity ${measured.clarity.toFixed(2)} (${source})`);
            const file = `${name}-${expected}${rr ? `-${rr}` : ''}.mp3`;
            encode(shape(x, start, spec), join(OUT, file));
            notes.push({ midi: expected, file: `music/${file}`, tune: Math.abs(tune) <= 60 ? tune : 0 });
        };
        if (spec.notes) for (const note of spec.notes) { const x = decode(fetchCached(note.url)); take(x, 0, x.length, note.midi, note.url, note.take); }
        for (const run of spec.runs ?? []) {
            const x = decode(fetchCached(run.url)), parts = segments(x);
            // Pick each kept note by its measured pitch, not by position:
            // a bow change can split a note into two segments.
            for (const midi of run.keep) {
                const scored = parts.map((part) => {
                    const start = onset(x, part[0], part[1]), measured = pitch(x, start + Math.round(RATE * 0.12), midi);
                    return { part, error: Math.abs(measured.midi - midi), clarity: measured.clarity };
                }).filter((s) => s.error < 0.5 && s.part[1] - s.part[0] > RATE * spec.seconds * 0.6).sort((a, b) => a.error - b.error);
                if (!scored.length) { problems.push(`${name} ${midi}: not found in run`); continue; }
                take(x, scored[0].part[0], scored[0].part[1], midi, run.url);
            }
        }
        notes.sort((a, b) => a.midi - b.midi || a.file.localeCompare(b.file));
        manifest[name] = { seconds: spec.seconds, notes };
        console.log(`${name}: ${notes.map((n) => `${n.midi}${n.tune ? (n.tune > 0 ? '+' : '') + n.tune : ''}`).join(' ')}`);
    }
    manifest.kit = buildKit();
    console.log(`kit: ${manifest.kit.notes.length} hits`);
    if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; }
    const bytes = readdirSync(OUT).reduce((sum, file) => sum + statSync(join(OUT, file)).size, 0);
    writeFileSync(MANIFEST, `// Generated by tools/audio/instruments.mjs. Do not edit.\n// Recorded notes for the score's acoustic instruments: \`tune\` is the\n// detune in cents that brings each recording onto its MIDI note.\nexport const INSTRUMENT_RATE = ${OUT_RATE};\nexport const INSTRUMENTS = ${JSON.stringify(manifest, null, 1).replace(/\n\s*(?=[\]}]|"(?:file|tune|vel)")/g, ' ').replace(/\{ "(midi|hit)"/g, '{"$1"')};\n`);
    console.log(`${readdirSync(OUT).length} files, ${(bytes / 1024).toFixed(0)} KB`);
}

if (process.argv.includes('--check')) {
    const { INSTRUMENTS: manifest } = await import(MANIFEST);
    const missing = Object.values(manifest).flatMap((i) => i.notes).filter((n) => !existsSync(join(ROOT, 'assets/audio', n.file)));
    if (missing.length) { console.error('missing', missing.map((n) => n.file)); process.exit(1); }
    console.log('instrument manifest matches');
}
else build();

