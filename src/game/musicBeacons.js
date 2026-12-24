// Out Past the Beacons. Loop points and entry offsets are seconds in the packed MP3s.
// Flight songs play through once. The other recordings hold until the scene changes.
export default [
    {
        id: "open-freewheeling-to-vesper", title: "Freewheeling to Vesper", context: "open",
        track: "score/freewheeling-to-vesper.mp3", tempo: 92.3, trim: 0.6, once: true,
        note: "Clean electric guitar skips over a lazy bass groove on the last freight run into Vesper.",
    },
    {
        id: "open-the-long-blue-mile", title: "The Long Blue Mile", context: "open",
        track: "score/the-long-blue-mile.mp3", tempo: 69.8, beats: 3, trim: 0.529, once: true,
        note: "Pedal steel and fingerpicked guitar drift over Azure’s ocean in a slow sway.",
    },
    {
        id: "open-salvage-rights", title: "Salvage Rights", context: "open",
        track: "score/salvage-rights.mp3", tempo: 99.4, trim: 0.6, once: true,
        note: "A scrapper’s thumb-picked resonator blues with a boot heel keeping time.",
    },
    {
        id: "open-beyond-the-pale-ring", title: "Beyond the Pale Ring", context: "open",
        track: "score/beyond-the-pale-ring.mp3", tempo: 80.7, trim: 0.6, once: true,
        note: "Warm brass rises over nylon strings as the sun clears the rings.",
    },
    {
        id: "open-noon-on-the-night-side", title: "Noon on the Night Side", context: "open",
        track: "score/noon-on-the-night-side.mp3", tempo: 112.3, trim: 0.541, once: true,
        note: "A low surf guitar and a long tremolo tail follow a stranger across the terminator.",
    },
    {
        id: "open-orchards-of-cinder", title: "Orchards of Cinder", context: "open",
        track: "score/orchards-of-cinder.mp3", tempo: 103.4, trim: 0.535, once: true,
        note: "Mandolin and fiddle trade a tune as the green moon comes into view.",
    },
    {
        id: "combat-cut-the-towline", title: "Cut the Towline", context: "combat",
        track: "score/cut-the-towline.mp3", tempo: 143.5, trim: 1.08, loop: [24.0, 144.0],
        note: "Clipped guitar accents and a charging bass for a freight-lane ambush.",
    },
    {
        id: "combat-saints-of-the-shardbelt", title: "Saints of the Shardbelt", context: "combat",
        track: "score/saints-of-the-shardbelt.mp3", tempo: 137.0, trim: 1.08, loop: [6.0, 140.52],
        note: "Harmonized guitars race between the rocks over a grinding organ.",
    },
    {
        id: "combat-six-tons-of-trouble", title: "Six Tons of Trouble", context: "combat",
        track: "score/six-tons-of-trouble.mp3", tempo: 101, trim: 1.08, loop: [14.0, 155.41],
        note: "Slow, heavy slide guitar and fuzz bass for a fight against an armored hauler.",
    },
    {
        id: "combat-rattlesnake-relay", title: "Rattlesnake Relay", context: "combat",
        track: "score/rattlesnake-relay.mp3", tempo: 168, trim: 1.08, start: 0.274, loop: [6.0, 162.45],
        note: "Banjo and fiddle race the electric guitar in a runaway train beat.",
    },
    {
        id: "combat-matador-at-perihelion", title: "Matador at Perihelion", context: "combat",
        track: "score/matador-at-perihelion.mp3", tempo: 122.4, trim: 1.008, loop: [22.0, 153.71],
        note: "Flamenco strums and electric guitar face off under short brass calls.",
    },
    {
        id: "combat-dead-mans-switch", title: "Dead Man's Switch", context: "combat",
        track: "score/dead-mans-switch.mp3", tempo: 155, trim: 1.269, start: 0.719, loop: [12.0, 170.45],
        note: "A rough-edged power trio tears through a stop-start garage blues riff.",
    },
    {
        id: "stealth-running-without-lights", title: "Running Without Lights", context: "stealth",
        track: "score/running-without-lights.mp3", tempo: 79.0, trim: 0.402, start: 1.462, loop: [7.0, 166.05], xfade: 0.08,
        note: "Muted trumpet leans over a creeping bass line during a night smuggling run.",
    },
    {
        id: "stealth-cold-iron-hideout", title: "Cold Iron Hideout", context: "stealth",
        track: "score/cold-iron-hideout.mp3", tempo: 63, trim: 0.43, start: 0.062, loop: [6.0, 154.08], xfade: 0.08,
        note: "Bowed bass and distant steel hang in the dark of a drifting freighter.",
    },
    {
        id: "stealth-the-marshal-counts-to-five", title: "The Marshal Counts to Five", context: "stealth",
        track: "score/the-marshal-counts-to-five.mp3", tempo: 96.2, beats: 5, trim: 0.421, start: 0.089, loop: [5.0, 145.4], xfade: 0.08,
        note: "Light plucked strings trace a crooked path through a cargo inspection.",
    },
    {
        id: "stealth-beneath-the-patrol-line", title: "Beneath the Patrol Line", context: "stealth",
        track: "score/beneath-the-patrol-line.mp3", tempo: 86.0, trim: 0.411, loop: [24.0, 140.32], xfade: 0.08,
        note: "Two guitars and soft hand drums weave a way past a blockade.",
    },
    {
        id: "dock-the-house-takes-ten", title: "The House Takes Ten", context: "station",
        track: "score/the-house-takes-ten.mp3", tempo: 118.3, trim: 0.638, start: 0.315, loop: [27.0, 165.0], xfade: 0.08,
        locations: ["blackglass", "cairn"],
        note: "Stride piano and lap steel square off across an orbital card table.",
    },
    {
        id: "dock-two-seats-at-the-rail", title: "Two Seats at the Rail", context: "station",
        track: "score/two-seats-at-the-rail.mp3", tempo: 88, beats: 3, trim: 0.7, start: 0.715, loop: [17.0, 164.24], xfade: 0.08,
        locations: ["haven", "nacre", "shepherd", "cinderfall", "boreal"],
        note: "A fiddle waltz for the last dance before the morning shuttle.",
    },
    {
        id: "dock-clocking-out-at-argent", title: "Clocking Out at Argent", context: "station",
        track: "score/clocking-out-at-argent.mp3", tempo: 102.4, trim: 0.7, start: 0.279, loop: [21.0, 152.75], xfade: 0.08,
        locations: ["argent", "league-yard", "rook", "gatehouse-twelve", "cinder", "torchwell"],
        note: "Funky guitar and saxophone welcome the shipyard’s night shift.",
    },
    {
        id: "dock-coffee-before-reentry", title: "Coffee Before Reentry", context: "station",
        track: "score/coffee-before-reentry.mp3", tempo: 93.1, trim: 0.576, loop: [7.0, 156.97], xfade: 0.08,
        locations: ["azure", "vesper", "meridian-prime", "helix"],
        note: "Nylon guitar and soft brushes ease into a morning above Azure.",
    },
];
