# Twinlift Drydock block-out

In the location review tool, choose **Twinlift Drydock**. The five flight paths show the approach, the length of the starboard gallery, the open ribs, the space below the keel and the suspended plate in the crane lane. Captures are in `output/drydock/blockout/`. The top and side plans mark the pilot drop, the stern entry positions and the reinforcements above the stern.

The construction berth lies 3,812 flight units from Twinlift Drydock port in Keelworks. The 1,378-unit unfinished hull has eight exposed transverse ribs. Three scaffold levels flank its sides. Each overhead bridge carries a hanging plate along 192 units of rail. The bridge flashes and sounds the yard alarm for two seconds before reversing. Floodlights are visual fixtures in this prototype.

## Collision and routing

A four-unit grid of 36,190 shots crossed the starboard scaffold, from local x = 380 to x = 250. Of those, 7,072 hit a beam or gallery and 29,118 passed through. A separate shot crossed the suspended plate’s previous position after the bridge moved. The plate stopped the same shot at its new position.

The combat roadmap found fighter-width routes into the ribs from the open stern, either side and below the keel. All four routes passed the corridor check. A cover search also found a reachable point hidden from a pilot outside the lattice.

## Level 16

The opening patrol comes from the stern. Reinforcements arrive above it. Both Victoria fighters carry full pulse-cannon banks and screen the wingman. The level retains its roster, missile stocks and three-hostile cap.

| Seed | Endurance time | Endurance damage | Ordinary flight |
| --- | ---: | ---: | --- |
| 175 | 91.70 s | 554.7 | Cleared in 88.37 s |
| 718 | 97.33 s | 866.5 | Pilot lost at 19.32 s |
| 941 | 94.13 s | 167.9 | Cleared in 91.12 s |

The endurance median was 94.13 seconds. All six runs peaked at three hostiles. The pilot and both supported wing slots cleared their full 1,200-unit approaches.

## Render cost

The frame-time probe used high quality, scale 0.72, empty flight scenes and GPU readback. The desktop and Pixel 7 landscape profiles ran on the same Apple M3 Pro with ANGLE Metal. The Pixel profile emulates its viewport and touch settings.

| Profile | Drydock gallery median | Pale Rings median | Drydock frame interval | Pale Rings frame interval |
| --- | ---: | ---: | ---: | ---: |
| Desktop | 1.8 ms | 2.5 ms | 16.7 ms | 16.7 ms |
| Pixel 7 landscape | 1.4 ms | 4.0 ms | 16.7 ms | 16.7 ms |

The packaged offline install is 2,786,678 bytes. The final cold first-flight check transferred 13,993,534 bytes against the 18,000,000-byte budget. An earlier cold run under load also fetched the 22 MB Torsas model and exceeded budget.

For layout review, the main question is whether the staggered deck plates give pilots enough reason to change levels during a close pursuit.
