# Twinlift Drydock block-out, round 2

Choose **Twinlift Drydock** in the location review tool to compare the two block-outs. Five flight paths visit the galleries, ribs, keel and crane lane. The top and side plans show the armour, light cones, shadow, stern patrol and overhead relief. All eight captures are in `output/drydock/round-2/`.

The 1,378-unit unfinished battleship remains 3,812 flight units from Twinlift Drydock port in Keelworks. Three gallery levels flank eight exposed ribs. Both rail cranes carry solid plates and sound their warning two seconds before reversing.

## Gallery cover

Five of the fourteen middle bays have a solid armour plate. The opposite gallery keeps a firing gap at each plated bay. A four-unit grid sampled both galleries across the full 220-by-197-unit bays. Every ray travelled from outside the frame to inside the gallery using the live projectile collision query.

| Horizontal / vertical angle | Open bays blocked | Plated bays blocked |
| --- | ---: | ---: |
| 0° / 0° | 30.4% | 78.6% |
| +25° / +10° | 37.2% | 85.9% |
| −35° / −15° | 38.0% | 86.0% |

Each angle covers 24,255 open-bay shots and 13,475 plated-bay shots. Run `node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/drydock-cover.mjs` to reproduce the survey.

## Upper and lower approaches

Fixed floodlights shine across the upper galleries from eight towers. Their visible cones reveal dark or broadcasting ships to sensors out to at least 2,200 units and extend missile acquisition range by 35%. Steel still interrupts sight and lock. A projected crossing warns the pilot up to two seconds ahead.

Inside the ribs and under the keel, a ship drops off a pursuer's live track beyond 145 units. The pursuer searches the last sighting and can reacquire at close range. The existing shield recovery tactic now checks these shadows as well as solid cover. In the fixed-step flight check a damaged veteran entered the keel shadow and confirmed cover after 1.55 seconds, across a physically clear firing line. A healthy ace searching the last sighting climbed from 65 to 239 units above the dock centre in three seconds and crossed the upper gallery. The four measured roadmap approaches from the stern, both sides and under the keel remain clear across a fighter's width.

## Level 16

The original seed 718 patrol arrived in a group 917–952 units from the pilot. Its first tracked shot at the pilot came 4.20 seconds after the countdown and its first hit landed at 6.78 seconds. The pilot died at 19.32 seconds.

The new drop overlooks the yard from above the starboard bow. The patrol emerges through three separate openings at the stern, 1,396–1,551 units from the pilot. On seed 718 the first tracked shot came at 6.18 seconds and the first hit at 7.60 seconds. For comparison, the same pilot's first hit on seed 718 came at 8.53 seconds on level 17 and 16.32 seconds on level 15.

| Seed | Endurance clear | Endurance damage | Ordinary flight | Ordinary damage |
| --- | ---: | ---: | --- | ---: |
| 175 | 90.30 s | 725.4 | Pilot lost at 77.47 s | 576.0 |
| 718 | 102.48 s | 831.1 | Cleared in 94.97 s | 321.4 |
| 941 | 91.20 s | 307.7 | Cleared in 99.15 s | 246.0 |

The endurance median was 91.20 seconds and 725.4 damage. The ordinary-flight panel had one loss. Every run peaked at three hostiles.

## Render cost

The empty-gallery frame-time probe used high quality, scale 0.72 and GPU readback on an Apple M3 Pro with ANGLE Metal. The Pixel 7 landscape profile emulated its viewport and touch settings.

| Profile | Drydock median render | Pale Rings median render | Median frame interval, both sites |
| --- | ---: | ---: | ---: |
| Desktop | 2.0 ms | 2.9 ms | 16.7 ms |
| Pixel 7 landscape | 1.4 ms | 2.7 ms | 16.7 ms |
