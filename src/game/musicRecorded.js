// Recorded score: finished tracks generated with ElevenLabs Music (Starter
// plan, commercial licence) from the briefs in authoring/music/. Each piece
// plays its file through the music director (`track`), looping on bar lines
// between `loop` [start, end] seconds with a short crossfade at the seam;
// `start` skips a quiet opening. Files live in assets/audio/score/ (packed by
// tools/audio/score-pack.mjs, loop points from tools/audio/score-loops.py)
// and stream on first use. Owner picks, 2026-12-20. The files share one
// loudness (-16 LUFS); `trim` 1.08 lands them on the combat target (about
// -25.3 LUFS in npm run audio:mix). REWORKED tracks were re-arranged to two to
// three minutes from their Demucs stems, with added guitar melodies and solos
// played on the recorded instrument notes (output/music-eleven/astra/*.py;
// owner-approved 2026-12-20, masters named in output/music-eleven/loops).
const REWORKED = { reworked: true };
const combat = (id, title, tempo, loop, extra = {}) => ({
    id: `combat-${id}`, context: 'combat', title, tempo, track: `score/${id}.mp3`, loop, trim: 1.08, ...extra,
    note: `Recorded blues rock (ElevenLabs Music${extra.reworked ? ', re-arranged with added guitar melody and solos' : ''}), ${tempo} BPM; loops ${loop[0]}–${loop[1]} s.`,
});

export default [
    combat('thrusters-at-redline', 'Thrusters at Redline', 150, [17.67, 51.27]),
    combat('dust-and-danger', 'Dust and Danger', 120, [19.556, 59.576]),
    combat('dust-devil-pursuit', 'Dust Devil Pursuit', 140, [13.743, 164.6], REWORKED),
    combat('gator-tooth', 'Gator Tooth Clench', 128, [6.133, 178.633], { ...REWORKED, trim: 1 }),
    combat('dust-and-grit', 'Dust and Grit', 104, [6.416, 101.031]),
    combat('red-dust-run', 'Red Dust Run', 136, [17.717, 104.187]),
    combat('dust-and-bone', 'Dust and Bone', 108, [8.923, 168.923], REWORKED),
    combat('dust-and-sinew', 'Dust and Sinew', 148, [6.511, 175.16], REWORKED),
    combat('space-western-test', 'Dust and Starbeams', 85, [25.468, 104.195]),
    combat('friction-in-the-dust', 'Friction in the Dust', 120, [4.037, 132.037], { ...REWORKED, trim: 1.15 }),
    combat('friction-slow-burn', 'Friction, Slow Burn', 104, [6.993, 96.993]),
];
