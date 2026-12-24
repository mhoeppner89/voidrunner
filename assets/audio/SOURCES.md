# Voidrunner sound credits

## Kenney — CC0
Impact Sounds: https://kenney.nl/assets/impact-sounds
Sci-Fi Sounds: https://kenney.nl/assets/sci-fi-sounds
License: https://creativecommons.org/publicdomain/zero/1.0/
Metal/plate/mining impacts, lasers, force fields, engine and thruster recordings form the basis of the energy weapons, impacts, engine loops and several ship-system cues. Edited through filtering, pitch adjustment, envelopes and mixing.

## Free Firearm Sound Library — CC0
By Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney.
https://opengameart.org/content/the-free-firearm-sound-library
AR-15/D_24P.wav (PDC), Model 12/K_17P.wav (Ripper and pressure effects), Mosin Nagant/M_21P.wav (Magrail). Isolated reports, filtering, envelopes and gain adjustment.

## Explosion foundation — CC BY 4.0
“Explosion” by Iwiploppenisse: https://freesound.org/people/Iwiploppenisse/sounds/156031/
https://creativecommons.org/licenses/by/4.0/
Public HQ MP3 preview used as a foundation for capital explosions and some filtered pressure textures. Modified through trimming, filtering, resampling, layering and gain adjustment. The creator describes it as a composite of CinematicBoomNorm, glashouse and grenade.

## Workshop and docking recordings — CC0
“Arc Welding.wav” by squashy555: https://freesound.org/people/squashy555/sounds/256915/
“Electric Drill” by stomachache: https://freesound.org/people/stomachache/sounds/262213/
“door, close, space hatch, hydrolic.wav” by pointparkcinema: https://freesound.org/people/pointparkcinema/sounds/402501/
Public HQ MP3 previews used, with excerpts, filtering, boundary fades and gain adjustment; welding peaks softly limited.

## ElevenLabs generated effects
Shield hits and regular explosions: three variants each generated in the project owner's ElevenLabs account on 2026-09-22. Sunlance: supplied by the owner as a_spaceship_fires_a__#3-1790080855029.mp3. Generated with ElevenLabs (https://elevenlabs.io/); these are not CC0 recordings. Applicable ElevenLabs/account license governs these outputs. Designs retained with level adjustment and short boundary fades.

## OpenAI Sound

The twenty tracks on **Out Past the Beacons** were generated for Wild Wild Space with OpenAI Sound. The game uses six flight songs, six combat tracks, four stealth tracks and four port themes. See `src/game/musicBeacons.js` for the MP3 filenames, playback levels and loop points.

**Backroads** adds 37 original OpenAI Sound instrumentals. The game uses loudness-matched MP3s, with quiet gaps shortened where needed. The catalogue in `src/game/musicBackroads.js` lists the playback levels and loop points. The chapter reprise uses the closing minute of the title recording.

The earlier OpenAI Sound recordings Redwake Rattler, Hell-Bent for Helix, Ironjaw, Snake Oil Special and Blackstar Showdown remain available for local review. The runtime package omits all recordings outside the active score.

## Recorded combat score — ElevenLabs Music
The earlier combat tracks in `score/` were generated with ElevenLabs Music (https://elevenlabs.io/music) in the project owner's account on the Starter plan, which includes a commercial licence, in December 2026. The briefs, including every prompt, are in `authoring/music/combat-briefs.json`. The masters were trimmed after their loop end, loudness-normalised to −16 LUFS and re-encoded at 160 kbps by `tools/audio/score-pack.mjs`. Loop points on bar lines come from `tools/audio/score-loops.py`. These are not CC0 recordings. ElevenLabs' terms apply.

Gator Tooth Clench, Dust and Bone, Dust and Sinew, Dust Devil Pursuit and Friction in the Dust were re-arranged after generation. Their own instruments were separated with Demucs (htdemucs_6s), remixed into two to three minutes, and given added guitar melodies, solos and bass lines played on the CC0 steel, acoustic guitar, electric guitar and upright bass notes listed below. The edited masters and their render scripts are kept with the project's generated audio (`output/music-eleven/astra/`).

## Open-space songs — composed for the project
`score/miles-of-amber.mp3`, `coffee-on-the-coals.mp3`, `sunday-at-the-depot.mp3` and `cottonwood-crossing.mp3` were composed for Voidrunner (December 2026) and rendered entirely from the CC0 instrument notes below; the render scripts are kept with the project's generated audio (`output/music-ambient/`). Packed by `tools/audio/score-pack.mjs` like the combat score.

`score/starlight-on-the-range.mp3`, `red-rock-first-light.mp3`, `rain-on-the-tin-roof.mp3`, `adobe-archways.mp3` and `haze-over-the-meridian.mp3` began as one-minute pieces generated with ElevenLabs Music in the project owner's account (Starter plan, commercial licence) in December 2026; the prompts are in `authoring/music/ambient-briefs.json`. They were extended to about two minutes from their own Demucs stems with added parts played on the CC0 instrument notes below. These are not CC0 recordings. ElevenLabs' terms apply.

## Docked and hiding themes — composed for the project
`score/dock-*.mp3` (thirteen port themes) and `score/stealth-*.mp3` (three pieces for running dark) were composed for Voidrunner (December 2026) and rendered entirely from the CC0 instrument notes and brush kit below; the render scripts are kept in `output/music-ambient/places/`. Each loops on bar lines inside the file.

## Score instruments — CC0 and unrestricted recordings
`music/` holds single notes cut by `tools/audio/instruments.mjs` (onset trim, tuning measured and stored as a detune, attack levelling, fade, 24 kHz mono MP3 at 48 kbps). Played and repitched at run time by the score in `src/game/audioMusic.js`.
- Acoustic guitar: Martin HD28, recorded by Jeff Learman for the Discord SFZ GM Bank. CC0. https://github.com/sfzinstruments/Discord-SFZ-GM-Bank
- Steel (played as a lap steel with swells and slides): Gretsch Anniversary from "Black And Green Guitars", Karoryfer Lecolds. CC0. https://github.com/sfzinstruments/karoryfer.black-and-green-guitars
- Electric guitar (open twang and muted staccato notes): the "black" guitar from the same "Black And Green Guitars". CC0.
- Drum kit (brush stirs, snare, kick, hi-hat, ride, crash, toms; velocity layers and two takes, `kit-*`): "Swirly Drums", Karoryfer Lecolds. CC0. https://github.com/sfzinstruments/karoryfer.swirly-drums
- Banjo: SX six-string guitar banjo, "ganjo" by itsclipping. CC0. https://github.com/sfzinstruments/ganjo
- Fiddle: violin, arco mf, University of Iowa Musical Instrument Samples (2012), Lawrence Fritts: "may be downloaded and used for any projects, without restrictions". https://theremin.music.uiowa.edu/MIS.html
- Harmonica: Hohner Special 20 in C and F, Versilian Community Sample Library. CC0. https://github.com/sgossner/VCSL
- Upright bass: 1958 Otto Rubner double bass, pizzicato, D. Smolken. CC0. https://github.com/sfzinstruments/dsmolken.double-bass

## Voidrunner sound forge — original synthesis
Everything in `fx/` is rendered by `tools/audio/forge.mjs` from the recipes in `tools/audio/forge/`: additive, FM, modal and filtered-noise synthesis written for this project. No recordings, samples or third-party material are involved. The files are regenerated with `npm run audio:forge`; `src/game/soundBankManifest.js` is generated alongside them. These layers (recoil, transients, energy tails, debris, hull and shield bodies, fly-bys, engine and hyperdrive loops, interface and alert tones, ambience details and the score's percussion) are stacked with the recordings above at run time; see `src/game/soundEvents.js`. Mono or stereo MP3 at 44.1 kHz, LAME VBR. Loop files carry 0.12 s of their own material before and after the loop window so decoder delay cannot open a gap.

The earlier synthesised interface tones (`ui-0`, `success-0`, `warning-0`, `scan-0`) were retired in 0.8.2ou in favour of the forged interface set.

All recorded assets above are mono MP3 at 44.1 kHz / 128 kbps. Engine beds have an overlap crossfade at the loop boundary. The local development scripts preserve original downloads and exact processing recipes.

## Dock ambience

The 34 recordings in `rooms/` were created for Wild Wild Space with OpenAI Sound. Sixteen stereo environments use overlapping ends, a quarter-second handle at each end and 24 kHz MP3 delivery. Crowd mixes include quieter, offset layers of their own recordings. Eighteen mono spot effects were trimmed and levelled separately. The game places them in stereo using the room and visible action. All are requested on demand.
