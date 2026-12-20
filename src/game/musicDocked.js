// Docked themes: western pieces, one per kind of port, each belonging to
// the stations or planets in `locations` (minor outposts share a theme with a
// close sibling; see DOCK_THEMES in musicScore.js). Composed for Voidrunner
// and rendered from the recorded CC0 instrument notes (owner-approved
// 2026-12-20; masters and scripts in output/music-ambient/places/). Each
// recording holds while the pilot stays docked, looping on its bar lines.
// They replace the synthesized themes of 0.8.2th and earlier.
const dock = (id, title, tempo, beats, locations, loop, note) => ({
    id: `dock-${id}`, context: 'station', title, tempo, beats, locations, track: `score/dock-${id}.mp3`, loop, xfade: 0.08, trim: 0.7,
    note: `${note} Western dock theme on recorded instruments, ${tempo} BPM; loops ${loop[0]}–${loop[1]} s.`,
});

export default [
dock('lounge', 'The Door Is Open', 80, 4, ['helix'], [0.2, 120.2], 'Three rising guitar notes welcome you home. The harmonica takes them through a softer verse before the guitars sing the last line together.'),
    dock('bastion', 'Colours at Rest', 72, 4, ['rook', 'gatehouse-twelve'], [0.2, 106.867], 'Low picked strings and a brushed march support a three-note call. Steel and harmonica trade it across the parade ground.'),
    dock('harbour', 'Paddlewheel Landing', 82, 4, ['haven'], [0.2, 117.273], 'A banjo rocks in triplets while guitar and harmonica trade a dipping tune over a moving bass.'),
    dock('shipworks', 'Hammer and Tongs', 96, 4, ['league-yard', 'argent'], [0.2, 120.2], 'Three short strokes and a long one pass from stopped strings to a sliding electric. Tom and brush keep the shift moving.'),
    dock('cinderfall', 'Vespers at Cinderfall', 60, 4, ['cinderfall'], [0.2, 112.2], 'A low guitar offers a hymn in long lines. Two steel strings move in harmony and a distant harmonica finishes each response.'),
    dock('pitlane', 'Eight Seconds Flat', 112, 4, ['cairn'], [0.2, 120.2], 'A banjo skips over the bass in twos. Electric guitar catches the last two notes and spins them into a rodeo tune.'),
    dock('blackglass', 'Aces Under the Table', 74, 4, ['blackglass'], [0.2, 116.957], 'The electric guitar bends a minor blues lick over brushes. A low harmonica steals it halfway through the second chorus.'),
    dock('cinder', 'Last Waltz at Torchwell', 90, 3, ['cinder', 'torchwell'], [0.2, 112.2], 'Harmonica leans into the third beat of a saloon waltz. The banjo borrows the turn, and guitar takes it into the major key.'),
    dock('nacre', 'Seven Miles by Starlight', 74, 7, ['nacre', 'shepherd'], [0.2, 119.389], 'Two guitars count three, two, two. The last note of a small climbing question hangs over the next chord until the steel answers.'),
    dock('vesper', 'Where the Fence Runs Out', 76, 4, ['vesper'], [0.2, 126.516], 'The guitar climbs three notes over an open D. Harmonica takes the last step, and steel carries it across the fields.'),
    dock('azure', 'White Steps to the Sea', 84, 3, ['azure'], [0.2, 120.2], 'Two fingerstyle guitars shift between twos and threes. An A minor descent turns to C, with steel gliding under the return.'),
    dock('meridian', 'The Pullman Parlour', 86, 4, ['meridian-prime'], [0.2, 111.828], 'A clean electric guitar plays a late, lilting phrase over a walking bass. Acoustic chords and lap steel finish it in close harmony.'),
    dock('boreal', 'Snow on the Woodpile', 64, 3, ['boreal'], [0.2, 112.7], 'A quiet minor waltz curls round a falling bass line. The steel takes the guitar’s little rise and opens it into a major tune.'),
];
