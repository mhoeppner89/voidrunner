// Small composition helpers shared by the score modules (musicSpace.js,
// musicFlight.js, musicDocked.js). Everything here is plain data or pure
// functions: pieces call them while scheduling a bar, never per frame.

export const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// Rhythm strings, parsed once at module load. 'x' accent, 'o' normal,
// '-' ghost, anything else a rest. Returns [[step, weight], ...].
export function hits(pattern) {
    const out = [];
    for (let step = 0; step < pattern.length; step += 1) {
        const weight = pattern[step] === 'x' ? 1 : pattern[step] === 'o' ? 0.65 : pattern[step] === '-' ? 0.35 : 0;
        if (weight) out.push([step, weight]);
    }
    return out;
}

// Scale degree with octave wrap: degree(scale, -1) is the top note an octave down.
export function degree(scale, index) {
    const size = scale.length, octave = Math.floor(index / size);
    return scale[((index % size) + size) % size] + 12 * octave;
}

// Modes as semitone offsets from the root.
export const MODE = {
    ionian: [0, 2, 4, 5, 7, 9, 11],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    aeolian: [0, 2, 3, 5, 7, 8, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
    pentatonic: [0, 2, 4, 7, 9],
    minorPentatonic: [0, 3, 5, 7, 10],
};
export const scaleOf = (root, mode) => MODE[mode].map((step) => root + step);

// Weighted choice; returns the index. `weights` may contain zeros.
export function weightedIndex(weights, random) {
    let total = 0;
    for (const weight of weights) total += Math.max(0, weight);
    if (!(total > 0)) return -1;
    let roll = random * total;
    for (let index = 0; index < weights.length; index += 1) {
        roll -= Math.max(0, weights[index]);
        if (roll < 0) return index;
    }
    return weights.length - 1;
}

// Play a written line: notes are [beat, midi, beats] relative to `at`.
export function phrase(m, at, notes, play) {
    for (const [beat, midi, beats] of notes) play(at + beat * m.beat, midi, beats * m.beat);
}

// Which section of a piece this bar is in: sections of `size` bars, cycling.
export const section = (m, size = 8, count = 4) => Math.floor(m.bar / size) % count;

// ------------------------------------------------------- country helpers

// Train beat on brushes: sixteenths with the backbeat on 2 and 4 and the
// rest ghosted (`eighths` thins it out). `kick` plays on 1 and 3, `snare`
// doubles the backbeat. Ghost taps stay dry and centred to keep node churn low.
export function trainBeat(m, at, level, { eighths = false, kick = 0.3, snare = 0, ghost = 0.045, accent = 0.15, pan = 0.25 } = {}) {
    const beat = m.beat, steps = (m.piece?.beats ?? 4) * 4;
    for (let step = 0; step < steps; step += eighths ? 2 : 1) {
        const back = step % 8 === 4, onBeat = step % 4 === 0;
        if (back) m.drum(at + step * beat * 0.25, 'm-brush-tap', accent * level, { rate: m.range(0.95, 0.99), pan: -pan * 0.4, wet: 0.2 });
        else m.drum(at + step * beat * 0.25 + (step % 2 ? beat * 0.015 : 0), 'm-brush-tap', ghost * (onBeat ? 1.25 : step % 2 ? 0.8 : 1) * level, { rate: m.range(0.98, 1.07), pan: onBeat ? pan : 0 });
        if (back && snare) m.drum(at + step * beat * 0.25, 'm-snare', snare * level, { rate: 1.05, wet: 0.2 });
    }
    if (kick) for (let b = 0; b < (m.piece?.beats ?? 4); b += 2) m.drum(at + b * beat, 'm-kick', kick * level, { rate: 1.06 });
}

// The same train beat on the recorded brush kit (pieces naming 'kit'): a
// brush stir across the bar, sixteenth taps on the soft layer with the
// backbeat on 2 and 4, kick on 1 and 3. `snare` > 0 hits the backbeat
// full; `hat` adds closed eighths. Ghost taps stay dry and centred.
export function brushTrain(m, at, level, { eighths = false, kick = 0.5, stir = 0.4, backbeat = 0.45, ghost = 0.3, snare = 0, hat = 0 } = {}) {
    const beat = m.beat, beats = m.piece?.beats ?? 4, steps = beats * 4;
    if (stir) m.hit(at, 'stir', stir * level, { vel: eighths ? 0.5 : 1, seconds: m.barSeconds, pan: 0.15, wet: 0.2 });
    for (let step = 0; step < steps; step += eighths ? 2 : 1) {
        const time = at + step * beat * 0.25;
        if (step % 8 === 4) m.hit(time, 'snare', (snare || backbeat) * level, { vel: snare ? 1 : 0.75, pan: 0.05, wet: 0.2 });
        // Off-sixteenths sit a touch late, the way a brush drags.
        else m.hit(time + (step % 2 ? beat * 0.02 : 0), 'snare', ghost * (step % 4 === 0 ? 1.2 : step % 2 ? 0.7 : 0.9) * level, { vel: step % 4 === 0 ? 0.5 : 0.25, wet: 0 });
    }
    if (kick) for (let b = 0; b < beats; b += 2) m.hit(at + b * beat, 'kick', kick * level, { vel: 0.64, wet: 0 });
    if (hat) for (let step = 0; step < beats * 2; step += 1) m.hit(at + step * beat * 0.5, 'hat', hat * level * (step % 2 ? 0.7 : 1), { vel: step % 2 ? 0.33 : 0.67, pan: -0.3, wet: 0 });
}

// A written solo line on a mono synth: notes are [beat, midi, beats, from?].
// Notes that follow on without a gap slide into each other like a steel
// bar; `from` bends into the note.
export function soloLine(m, at, synth, notes, level, cutoff, { glide = 0.05, transpose = 0, gap = 0.92 } = {}) {
    for (let index = 0; index < notes.length; index += 1) {
        const [beat, midi, beats, from = 0] = notes[index], next = notes[index + 1];
        const joined = index > 0 && Math.abs(notes[index - 1][0] + notes[index - 1][2] - beat) < 0.01;
        const tied = next && Math.abs(beat + beats - next[0]) < 0.01;
        synth.note(at + beat * m.beat, midi + transpose, beats * m.beat * (tied ? 1 : gap), level, cutoff, joined ? glide : 0, from);
    }
}

// A written guitar part: [beat, midi or [double stop], beats, from?].
// `ring` (beats) damps every note after that long; 0 lets it ring out.
export function guitarLine(m, at, notes, level, { ring = 0, transpose = 0, ...options } = {}) {
    for (const [beat, pitch, beats, from = 0] of notes) {
        const sounding = ring > 0 ? Math.min(ring, beats) * m.beat : 0;
        for (const midi of Array.isArray(pitch) ? pitch : [pitch])
            m.guitar(at + beat * m.beat, midi + transpose, level * (Array.isArray(pitch) ? 0.8 : 1), { ...options, ring: sounding, from });
    }
}

// Harmony under a melody note: the nearest tone of the chord at least a
// minor third below it, so a second voice never rubs against the harmony.
export function chordBelow(midi, chord) {
    for (let gap = 3; gap <= 9; gap += 1) if (chord.some((note) => ((note - midi + gap) % 12 + 12) % 12 === 0)) return midi - gap;
    return midi - 5;
}
