# Ship visibility in flight

Paths below use line numbers from the implementation checkout. Arena, career and Spectator use the same ship renderer. Each live ship keeps its simulation pose. The renderer interpolates that pose, then applies the jump offset and material coverage to the visual hull.

| Appearance or disappearance | Source in `src/game/` | Presentation |
| --- | --- | --- |
| Arena deployment, opening group and reinforcements | `game.js:7869`, `arenaBattle.js:339`, `arenaBattle.js:626` | Pilot and wingmen follow the deployment path. In-view free-flight arrivals flash and brake down a streak. All group members can enter together. |
| Objective hostiles, escaping intercept and escorted Njord | `arenaBattle.js:54`, `arenaBattle.js:115`, `arenaBattle.js:651` | The retreat keeps the last rendered hull on screen as it accelerates through the departure flash. |
| Career lanes, patrols, convoys, corvettes and heavy ships | `game.js:13113`, `game.js:13132`, `game.js:13383`, `game.js:13471` | First presentation covers new and restored traffic. Ordinary offscreen and distant traffic fades in over 1.1 seconds. |
| Mission targets, salvage ambush, bounty and distress reinforcements | `game.js:6410`, `game.js:6458`, `game.js:11865`, `game.js:12445`, `game.js:12996`, `distressEvents.js:517` | Fresh hostile arrivals in career, prologue and story start the shared flash and braking streak even outside the camera view. The effect stays at the jump point as the pilot turns. Its scale increases with distance up to 2.4× for fighters. The same jump cue fires only once. |
| Range cull, pursuit, race, story and scheduled traffic exits | `game.js:4091`, `game.js:8084`, `game.js:8147`, `combatTravel.js:22`, `combatTravel.js:27`, `marchTraffic.js:353`, `tutorialRuntime.js:116`, `distressEvents.js:1806` | A visible warp carries the hull along its heading. Distant and physical exits dissolve for 1.1 seconds. Returning pursuers get a fresh arrival. |
| Fighter launch, landing rail and stowage | `arenaBattle.js:360`, `arenaBattle.js:405`, `arenaBattle.js:412`, `arenaBattle.js:601` | Fighters follow their physical launch and recovery paths, with a fade at the bay handoff. |
| Drone at its dock, launch, recovery, loss and cockpit proximity | `render.js:4313`, `render.js:4352`, `render.js:4433`, `render.js:4576` | Dock and free-flight models fade across the handoff. The cockpit masks an approaching own drone progressively from eight to four units. Retiring free drones finish their fade before disposal. |
| Thunderhead cloud and Veil dust | `locations/thunderheadWeather.js:17`, `locations/thunderheadLayout.js:64`, `locations/veil.js:43`, `hullPresentation.js:13`, `render.js:4185` | Local density or the eye-to-ship dust chord sets transmission. Hull paint, glazing, turrets and engine lights approach it over 0.7 seconds. Close-range Thunderhead contacts retain a silhouette. |
| Model delivery and recycled identities | `render.js:3999`, `render.js:4078`, `render.js:4099`, `render.js:4352` | A late GLB crossfades with the voxel or drone proxy for 0.4 seconds. The retired ship stops participating in target lookup immediately. |
| Destruction, detached pods and physical wreck sections | `game.js:12195`, `render.js:6118`, `render.js:6153`, `shipWreckFx.js:343`, `shipWreckFx.js:362` | The intact hull overlaps the blast for 0.18 seconds. Fracture sections and detached pods take over. Early eviction gives an old wreck a final second to disappear. |
| Streamed Mourning Line wreck, loose sections and salvage nodes | `render.js:3025`, `render.js:3132`, `render.js:3147`, `render.js:3352` | The collision-model proxy overlaps the painted wreck. Large hulls dissolve in the outer 34–40 km band. Instanced fragments reduce their footprint before range culling. Frustum rejection uses the object's bounds. |
| Exploration derelicts and distress plating | `render.js:3297`, `render.js:3329`, `render.js:5150` | Streamed derelicts fade in, fade at range and retire over 1.1 seconds. A distress pocket fades out before its plating is repositioned. |
| Site and system changes | `game.js:2745`, `game.js:7378`, `game.js:7477`, `arenaStaging.js:60`, `render.js:5820`, `render.js:6647` | Crossing a local field boundary retires nearby combat debris over one second. A system transit or Arena staging cut replaces the world under its existing transition. |
| HUD, sensors, warmup and camera bounds | `game.js:7220`, `game.js:13739`, `render.js:4286`, `render.js:7044` | Range checks govern detection and targeting. Material coverage belongs to rendering. Hidden shader preparation uses an offscreen render target. |

## Regression probe

Serve the checkout, then run the following command. The probe uses a fresh muted Chromium session, Arena seed 718, all 25 levels, a real career traffic distance cull, and a Thunderhead crossing. On macOS, set `VR_GPU=metal` to use the hardware renderer.

```sh
VR_BASE_URL=http://127.0.0.1:4173 node tools/playtest/probes/ship-continuity.mjs
```

The probe advances the production renderer at 30 Hz with a fixed camera for each event. It projects the visible hull bounds into CSS pixels and examines solid-material opacity and alpha hashing. A step between zero and more than six pixels requires a matching jump effect or an active material fade. The JSON records each frame and its coverage flag in `output/ship-continuity.json`. Set `OUT` to choose another file. These measurements describe the projected hull silhouette before cockpit and terrain occlusion.
