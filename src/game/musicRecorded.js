// Recorded score. See assets/audio/SOURCES.md for the origins of the tracks.
// Each piece plays its file through the music director (`track`), looping on bar lines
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
    note: `Recorded blues rock (${extra.source ?? 'ElevenLabs Music'}${extra.reworked ? ', re-arranged with added guitar melody and solos' : ''}), ${tempo} BPM; loops ${loop[0]}–${loop[1]} s.`,
});

// Calm-flight songs: about two minutes of western ambient each, the whole
// calm score in open space, near planets, in fields and graveyards (owner,
// 2026-12-20). Four were composed and rendered from the recorded CC0
// instrument notes (output/music-ambient/songs.py); the EXTENDED ones began
// as one-minute ElevenLabs Music pieces and were extended from their stems
// with parts on the same notes (output/music-ambient/extended/). Each plays
// once, then the calm score rests and picks again.
const EXTENDED = 'One-minute ElevenLabs Music piece extended from its stems with parts on the recorded instrument notes';
const BUILT_OUT = 'One-minute ElevenLabs Music piece built out from its own stems, with linking parts and a guitar solo on the recorded instrument notes';
const OWNER = 'Two-minute ElevenLabs Music song, as recorded';
const song = (id, title, tempo, { minutes = 'about two minutes', ...extra } = {}) => ({
    id: `open-${id}`, context: 'open', title, tempo, track: `score/${id}.mp3`, once: true, trim: 0.6, ...extra,
    note: `${extra.source ?? 'Western ambient song on recorded guitars, steel and friends'}, ${tempo} BPM; plays once through, ${minutes}.`,
});
const SONGS = [
    song('miles-of-amber', 'Miles of Amber', 52),
    song('coffee-on-the-coals', 'Coffee on the Coals', 60, { beats: 3 }),
    song('sunday-at-the-depot', 'Sunday at the Depot', 46),
    song('cottonwood-crossing', 'Cottonwood Crossing', 60),
    song('starlight-on-the-range', 'Starlight on the Range', 72, { source: EXTENDED }),
    song('rain-on-the-tin-roof', 'Rain on the Tin Roof', 92, { source: EXTENDED }),
    song('adobe-archways', 'Adobe Archways', 70, { source: EXTENDED }),
    song('haze-over-the-meridian', 'Haze Over the Meridian', 68, { source: EXTENDED }),
    song('red-rock-first-light', 'Red Rock First Light', 66, { source: 'One-minute ElevenLabs Music piece (guitar and trumpet) extended from its own stems with recorded guitar parts' }),
    // Owner songs (2026-12-21). The two Stellar minutes were built out from
    // their own stems with linking parts and one guitar solo each (Take 4);
    // Highway Bandit also opens every session that starts docked at Helix
    // (SESSION_OPENERS in musicScore.js). Rebel and Deep Space play as recorded.
    song('stellar-highway-bandit', 'Stellar Highway Bandit', 85, { source: BUILT_OUT, minutes: 'about three minutes' }),
    song('stellar-horizon-free', 'Stellar Horizon Free', 92, { source: BUILT_OUT, minutes: 'about three minutes' }),
    song('stellar-horizon-rebel', 'Stellar Horizon Rebel', 92, { source: OWNER }),
    song('dust-and-deep-space', 'Dust and Deep Space', 81, { source: OWNER, trim: 0.7 }),
    song('redwake-rattler', 'Redwake Rattler', 107, { source: 'Space-western blues rock with slide guitar, generated with OpenAI Sound', minutes: 'about three minutes' }),
];

// Running dark: western pieces that hold while the pilot hides from a
// patrol, looping on their bar lines (owner-approved 2026-12-20; masters in
// output/music-ambient/places/). They replace the synthesized stealth themes.
const stealth = (id, title, tempo, beats, loop, note) => ({
    id, context: 'stealth', title, tempo, beats, track: `score/${id}.mp3`, loop, xfade: 0.08, trim: 0.5,
    note: `${note} Recorded instruments, ${tempo} BPM; loops ${loop[0]}–${loop[1]} s.`,
});
const STEALTH = [
    stealth('stealth-heart', 'Riders on the Rim', 72, 4, [0.2, 106.867], 'A muffled double beat falters and stops. A bent guitar fifth hangs in the gap before the riders move on.'),
    stealth('stealth-held-breath', 'Behind the Water Tower', 66, 4, [0.2, 116.564], 'Muted guitar keeps uneven time. A brush draws breath under a half-step that moves from the electric guitar to steel.'),
    stealth('stealth-shadow-line', 'Five Steps to Cover', 80, 5, [0.2, 120.2], 'Three steps, then two. A low E figure slips between upright bass and palm-muted strings and goes still mid-stride.'),
];

export default [
    ...SONGS,
    ...STEALTH,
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
    combat('hell-bent-for-helix', 'Hell-Bent for Helix', 162.5, [3.8, 169.49], { source: 'OpenAI Sound' }),
    combat('ironjaw', 'Ironjaw', 116.4, [17.59, 156.21], { source: 'OpenAI Sound' }),
    combat('snake-oil-special', 'Snake Oil Special', 144.8, [12.01, 163.17], { source: 'OpenAI Sound', start: 0.1 }),
    combat('blackstar-showdown', 'Blackstar Showdown', 129.5, [5.71, 149.17], { source: 'OpenAI Sound', start: 0.7 }),
];
