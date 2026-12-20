#!/usr/bin/env node
// Packs approved recorded score tracks for the game.
//
//   node tools/audio/score-pack.mjs dust-and-grit red-dust-run ...
//
// Reads the masters in output/music-eleven/ (or the `file` a loops entry names)
// and their loop points from
// output/music-eleven/loops/loops.json (tools/audio/score-loops.py), trims
// the tail one second past the loop end, normalises every track to the same
// integrated loudness (two-pass loudnorm, -16 LUFS, -1.5 dBTP) and writes
// assets/audio/score/<id>.mp3 (stereo, 44.1 kHz, 160 kbps). Prints the
// `loop` for each piece in src/game/musicRecorded.js.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(new URL('../..', import.meta.url).pathname);
const masters = join(root, 'output', 'music-eleven');
const target = join(root, 'assets', 'audio', 'score');
const loops = JSON.parse(readFileSync(join(masters, 'loops', 'loops.json'), 'utf8'));
const ids = process.argv.slice(2);
if (!ids.length) throw new Error('name the tracks to pack');
mkdirSync(target, { recursive: true });

const LOUDNESS = '-16', PEAK = '-1.5', RANGE = '11';
for (const id of ids) {
    const loop = loops[id];
    if (!loop) throw new Error(`${id}: no loop points; run tools/audio/score-loops.py first`);
    const input = join(masters, loop.file ?? `${id}.mp3`), output = join(target, `${id}.mp3`);
    const end = Math.min(loop.duration, loop.loop[1] + 1);
    const { stderr: text } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', input, '-t', String(end),
        '-af', `loudnorm=I=${LOUDNESS}:TP=${PEAK}:LRA=${RANGE}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
    const json = JSON.parse(text.slice(text.lastIndexOf('{'), text.lastIndexOf('}') + 1));
    const filter = `loudnorm=I=${LOUDNESS}:TP=${PEAK}:LRA=${RANGE}:linear=true:measured_I=${json.input_i}:measured_TP=${json.input_tp}:measured_LRA=${json.input_lra}:measured_thresh=${json.input_thresh}:offset=${json.target_offset}`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-t', String(end), '-af', `${filter},aresample=44100`,
        '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '160k', output]);
    console.log(`${id}: ${(statSync(output).size / 1e6).toFixed(2)} MB, measured ${json.input_i} LUFS, loop: [${loop.loop[0]}, ${loop.loop[1]}], bpm ${loop.bpm}`);
}
