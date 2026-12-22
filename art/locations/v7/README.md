# Location art v7

Dedicated 1672×941 PNG station backdrops. The game uses dedicated clean plates at Twinlift, Coppercut, Torchline, Sidereal, Wardline, Crownlight, Ash Register, Serein, Glass Wash and Anvil. The local [review page](../../../output/station-art-review/index.html) compares borrowed art, intermediate rounds and active clean plates. Its overlay shows hotspot placement.

## Round 15

Fifteen ports from Wardstone Keep to Ringflame Works have newly composed rooms. The last fifteen, from Sable Stockade to Slatefall Quarry, have their own concourses, social rooms and markets. The 90 rooms include 30 concourses, 30 markets, nine staffed bars and 21 unmanned contract terminals. Injector Bank carries one painted Lancer on its certified cradle.

The 90 first passes and 90 clean PNG masters are 1672×941. The game loads 1280×720 WebPs on demand. The build derives the 960×540 variants. The local review compares borrowed art, round 14, and the final plates with controls and landing pads overlaid.

- [Review page](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/index.html>) and [composition plan](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/composition-plan.md>)
- [Composition sheets](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/sheets/comparison-all.jpg>) and [repaint decisions](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/composition-review.md>)
- [Room audit](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/audit-table.md>) and [per-plate measurements](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/audit.tsv>)
- [Desktop captures](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/captures/desktop.json>) and [Pixel 7 landscape captures](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/captures/pixel7-landscape.json>)

### Paint finish

| Set | Rooms | Median texture | Texture p90 | Median luminance range |
| --- | ---: | ---: | ---: | ---: |
| Redone ports | 45 | 1.15 | 1.31 | 39.1–52.7 |
| New ports | 45 | 1.18 | 1.28 | 40.6–52.8 |
| concourse | 30 | 1.07 | 1.19 | 40.9–52.7 |
| market | 30 | 1.19 | 1.39 | 39.5–52.8 |
| bar | 9 | 1.23 | 1.50 | 44.0–50.8 |
| mission | 21 | 1.18 | 1.21 | 39.1–50.7 |
| All rooms | 90 | 1.18 | 1.30 | 39.1–52.8 |

Luminance uses a 0–255 scale. Texture is trimmed RMS colour variation within flat material surfaces.

### Checks

- All 2,160 automated tests passed. [Test log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/npm-test.log>)
- The build passed. Its offline install used 2,313,382 of 3,000,000 bytes. [Build log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/build.log>)
- The cold Pixel 7 landscape first flight downloaded 13,006,454 of 18,000,000 bytes. [Download report](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/downloads/report.json>)
- The desktop and Pixel 7 landscape checks decoded 90 rooms each and exercised the scene controls.
- All 89 dockable ports have their own art for every offered service. Cairn Yard, Gatehouse Twelve, and Shepherd Relay have no market service. [Routing audit](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-745a7895-de1e87dcd7879425/output/station-art-review/borrowing.json>)

## Round 14

Fifteen ports from Wardstone Keep through Ringflame Works gained dedicated paintings for their concourses, social rooms and markets. Whitewater, Lumen, Harrow Range and Triskel have staffed bars with separate casts. The other eleven ports have unmanned contract terminals. Injector Bank displays a painted Lancer from its stock. The other fourteen market berths are empty.

The 38 round 13 plates retain their compositions and hotspot anchors. A bilateral guide and local color regression smooth the wall and floor variation. Towline’s terminal and the Kestrel and Keelworks bars received clean repaints to keep dark structure and furniture legible. The Sawline Prospector, Rivet Atlas and Keelworks Mule were painted into their berths with supports, contact shadows and warm practical light. The production renders supplied hull shape references.

The 129 PNGs include 45 first passes and 84 clean plates. The masters are 1672×941. Runtime artwork uses 1280×720 WebPs. The build derives the 960×540 variants. The artwork loads on demand.

- [Review page](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-7e003141-7954da8298f99449/output/station-art-review/index.html>) with native-resolution crops, borrowed and new rooms, hotspot and landing overlays, and dock captures
- [Updated port ranking](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-7e003141-7954da8298f99449/output/station-art-review/ranking.md>) with fifteen ports remaining
- [Texture audit](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-7e003141-7954da8298f99449/output/station-art-review/audit-table.md>) and [per-plate measurements](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-7e003141-7954da8298f99449/output/station-art-review/audit.tsv>)
- [Image prompts](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-7e003141-7954da8298f99449/output/station-art-review/prompts.md>)

### Flat-surface texture

Texture measures RMS color variation between two blur scales away from strong edges. The round 13 repaint comparison uses the same source-defined pixels in both versions. All 84 active masters meet the 38–54 median-luminance target.

| Set | Plates | Texture median | Texture p90 | Median luminance range |
| --- | ---: | ---: | ---: | ---: |
| Round 11 | 28 | 1.10 | 1.43 | 38.9–53.6 |
| Round 12 | 34 | 0.97 | 1.09 | 38.7–53.5 |
| Round 13 | 38 | 1.25 | 1.56 | 38.7–53.2 |
| Round 11 finish references | 4 | 1.15 | 1.87 | 29.5–47.7 |
| Round 14 · round 13 rooms | 38 | 0.75 | 1.00 | 39.4–53.1 |
| Round 14 · new rooms | 45 | 0.66 | 1.01 | 38.3–53.1 |
| Round 14 · all active edits | 84 | 0.70 | 1.01 | 38.3–53.1 |

### Runtime checks

- 2,160 tests passed. [Test log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-7e003141-7954da8298f99449/output/station-art-review/npm-test.log>)
- The production build passed. Its offline install used 2,312,134 of 3,000,000 bytes. [Build log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-7e003141-7954da8298f99449/output/station-art-review/build.log>)
- The cold Pixel 7 landscape first-flight download used 13,363,839 of 18,000,000 bytes. [Download report](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-7e003141-7954da8298f99449/output/station-art-review/downloads/report.json>)
- Both desktop and Pixel 7 landscape decoded all 87 captured rooms and verified their controls. [Desktop captures](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-7e003141-7954da8298f99449/output/station-art-review/captures/desktop.json>) · [Pixel 7 landscape captures](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-7e003141-7954da8298f99449/output/station-art-review/captures/pixel7-landscape.json>)

## Round 13

Twelve ports gained 36 dedicated rooms. Boreal and Rivet Yard have staffed bars with separate casts. The ten other ports have unmanned contract terminals with their own consoles and abstract display glyphs. Rivet Yard shows an Atlas and Sawline Depot shows a Prospector, each rendered from the production GLB and seated in its painted bay. The other market berths are empty.

Oath Quay has glacial-gray inspection buttresses with brass inlay. Stringer is a long navy freight shed. Handshake's deep-jade ferry arches and paired tanker collars differ from Tripoint's chalk triangular receiving spars. Baseline stages cargo beneath thermal curtains in a stack of loading locks. Boreal sits below teal glacial strata and an old hoist. Dovetail has charcoal sorting sheds with lime braces, while Sawline uses diagonal vermilion cutting bays. Rivet's orange radial yard machinery differs from Towline's pine-green arcade and cable spools. Shorecall uses low bone-enamel and rescue-blue portals, and Vireo uses tall violet-gray partitions with smoked turquoise glass.

Keelworks keeps its three patrons and gains grounded booths, steel plating, pools of amber light and a cropped table edge. Kestrel's foreground now continues as steel floor. The built-in image generator used Coppercut's concourse, Serein's bar and the round 11 Lantern bar as paint references. The 36 new rooms have first passes and clean repaints. All 74 round 13 PNGs are 1672×941. The active runtime plates are 1280×720 WebPs. The build derives the 960×540 variants. The new artwork loads on demand.

- [Review page](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-420311a9-ef9deccf37e64ca5/output/station-art-review/index.html>) with borrowed rooms, round 12 and 13 bar comparisons, hotspot overlays and dock captures
- [Updated port ranking](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-420311a9-ef9deccf37e64ca5/output/station-art-review/ranking.md>) with the twelve completed ports and thirty remaining
- [Full audit](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-420311a9-ef9deccf37e64ca5/output/station-art-review/audit.tsv>) with clipping and adjacent-pixel contrast
- [Image prompts](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-420311a9-ef9deccf37e64ca5/output/station-art-review/prompts.md>)

### Clean audit

The 38 active masters have median luminance from 38.70 to 53.18 on a 0–255 scale. Values below compare the two bars across rounds and the 36 new rooms against their first pass.

| Room | p05 | Median | p95 | Mean delta | Mean relative contrast |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Kestrel Shelter bar](bar-kestrel-hd-clean-v3.png) | 23.36 → 24.43 | 51.10 → 43.49 | 95.27 → 87.57 | 2.70 → 2.45 | 2.10 → 2.03% |
| [Keelworks Yard bar](bar-keelworks-hd-clean-v3.png) | 28.45 → 23.59 | 41.09 → 41.51 | 117.20 → 104.92 | 2.18 → 2.49 | 1.71 → 2.06% |
| [Oath Quay concourse](concourse-oath-hd-clean-v2.png) | 14.02 → 13.16 | 56.68 → 48.44 | 108.91 → 94.33 | 3.86 → 2.83 | 2.80 → 2.26% |
| [Oath Quay contract terminal](mission-oath-hd-clean-v2.png) | 24.79 → 27.45 | 49.07 → 47.79 | 100.13 → 85.88 | 2.80 → 1.56 | 2.13 → 1.25% |
| [Oath Quay market](market-oath-hd-clean-v2.png) | 20.59 → 19.73 | 55.38 → 49.65 | 114.07 → 94.71 | 4.12 → 2.61 | 2.85 → 2.04% |
| [Stringer Freight Pier concourse](concourse-stringer-hd-clean-v2.png) | 17.16 → 18.37 | 54.43 → 53.15 | 117.89 → 108.40 | 3.65 → 2.75 | 2.92 → 2.23% |
| [Stringer Freight Pier contract terminal](mission-stringer-hd-clean-v2.png) | 20.23 → 19.87 | 50.84 → 49.93 | 105.87 → 97.94 | 2.93 → 2.54 | 2.28 → 2.06% |
| [Stringer Freight Pier market](market-stringer-hd-clean-v2.png) | 15.66 → 16.80 | 38.14 → 38.70 | 98.54 → 89.60 | 2.39 → 1.75 | 2.27 → 1.75% |
| [Handshake Pier concourse](concourse-handshake-hd-clean-v2.png) | 12.09 → 12.94 | 44.64 → 48.22 | 110.00 → 122.84 | 3.45 → 2.56 | 2.72 → 2.01% |
| [Handshake Pier contract terminal](mission-handshake-hd-clean-v2.png) | 23.80 → 25.16 | 51.94 → 52.94 | 120.29 → 133.05 | 3.11 → 2.96 | 2.17 → 2.01% |
| [Handshake Pier market](market-handshake-hd-clean-v2.png) | 10.37 → 12.73 | 46.19 → 50.14 | 129.84 → 139.19 | 3.31 → 3.17 | 2.73 → 2.48% |
| [Tripoint Relay concourse](concourse-tripoint-hd-clean-v2.png) | 17.16 → 18.23 | 50.13 → 46.35 | 138.67 → 123.54 | 3.55 → 2.79 | 2.47 → 2.12% |
| [Tripoint Relay contract terminal](mission-tripoint-hd-clean-v2.png) | 25.29 → 26.80 | 51.21 → 50.92 | 109.76 → 94.13 | 2.38 → 1.68 | 1.73 → 1.28% |
| [Tripoint Relay market](market-tripoint-hd-clean-v2.png) | 18.44 → 18.23 | 60.63 → 50.28 | 136.19 → 123.46 | 3.71 → 2.40 | 2.49 → 1.85% |
| [Baseline Depot concourse](concourse-baseline-hd-clean-v2.png) | 17.72 → 23.22 | 44.93 → 49.92 | 88.92 → 89.10 | 2.78 → 2.44 | 2.48 → 1.98% |
| [Baseline Depot contract terminal](mission-baseline-hd-clean-v2.png) | 25.08 → 26.81 | 52.37 → 50.02 | 105.50 → 95.92 | 3.05 → 2.24 | 2.27 → 1.77% |
| [Baseline Depot market](market-baseline-hd-clean-v2.png) | 18.00 → 16.44 | 62.46 → 49.78 | 118.10 → 96.80 | 4.66 → 2.61 | 3.45 → 2.26% |
| [Boreal concourse](concourse-boreal-fracture-hd-clean-v2.png) | 21.46 → 23.78 | 47.74 → 46.35 | 95.78 → 83.00 | 3.15 → 2.42 | 2.63 → 2.12% |
| [Boreal bar](bar-boreal-fracture-hd-clean-v2.png) | 27.29 → 29.29 | 46.08 → 45.39 | 93.86 → 92.92 | 3.63 → 2.43 | 2.83 → 1.89% |
| [Boreal market](market-boreal-fracture-hd-clean-v2.png) | 20.24 → 22.39 | 52.52 → 50.56 | 105.14 → 92.22 | 3.14 → 2.46 | 2.43 → 1.99% |
| [Dovetail Cooperative Plant concourse](concourse-dovetail-hd-clean-v2.png) | 24.00 → 27.57 | 44.63 → 48.28 | 90.51 → 96.78 | 2.60 → 2.20 | 2.17 → 1.71% |
| [Dovetail Cooperative Plant contract terminal](mission-dovetail-hd-clean-v2.png) | 23.00 → 26.43 | 45.14 → 45.27 | 93.80 → 88.72 | 2.61 → 1.73 | 2.10 → 1.43% |
| [Dovetail Cooperative Plant market](market-dovetail-hd-clean-v2.png) | 13.79 → 17.08 | 47.05 → 47.77 | 96.08 → 94.36 | 2.89 → 2.27 | 2.56 → 1.96% |
| [Rivet Yard concourse](concourse-rivet-hd-clean-v2.png) | 14.65 → 19.37 | 35.22 → 41.14 | 68.83 → 77.04 | 1.91 → 1.99 | 1.95 → 1.78% |
| [Rivet Yard bar](bar-rivet-hd-clean-v2.png) | 30.02 → 34.27 | 48.57 → 51.99 | 86.10 → 86.24 | 3.27 → 2.95 | 2.50 → 2.18% |
| [Rivet Yard market](market-rivet-hd-clean-v2.png) | 15.09 → 18.80 | 36.07 → 40.53 | 87.76 → 89.59 | 2.59 → 2.28 | 2.46 → 2.03% |
| [Sawline Depot concourse](concourse-sawline-hd-clean-v2.png) | 20.85 → 22.29 | 44.33 → 46.61 | 80.75 → 83.89 | 2.29 → 1.88 | 1.96 → 1.53% |
| [Sawline Depot contract terminal](mission-sawline-hd-clean-v2.png) | 26.05 → 25.22 | 54.32 → 49.76 | 83.46 → 75.44 | 2.42 → 2.05 | 1.89 → 1.71% |
| [Sawline Depot market](market-sawline-hd-clean-v2.png) | 21.43 → 23.08 | 48.97 → 53.18 | 89.32 → 94.15 | 2.80 → 2.80 | 2.36 → 2.22% |
| [Shorecall Clinic concourse](concourse-shorecall-hd-clean-v2.png) | 23.58 → 28.22 | 49.51 → 50.08 | 143.30 → 136.99 | 2.79 → 2.50 | 1.96 → 1.71% |
| [Shorecall Clinic contract terminal](mission-shorecall-hd-clean-v2.png) | 27.67 → 26.16 | 50.52 → 45.59 | 131.03 → 130.38 | 2.98 → 2.41 | 1.96 → 1.71% |
| [Shorecall Clinic market](market-shorecall-hd-clean-v2.png) | 21.21 → 9.79 | 80.38 → 50.11 | 140.17 → 112.98 | 2.99 → 2.31 | 1.91 → 1.97% |
| [Towline Exchange concourse](concourse-towline-hd-clean-v2.png) | 10.44 → 13.16 | 34.04 → 39.43 | 85.20 → 94.22 | 3.04 → 2.89 | 2.97 → 2.51% |
| [Towline Exchange contract terminal](mission-towline-hd-clean-v2.png) | 21.65 → 25.51 | 45.28 → 46.62 | 99.74 → 110.41 | 3.29 → 2.30 | 2.63 → 1.79% |
| [Towline Exchange market](market-towline-hd-clean-v2.png) | 17.20 → 20.01 | 37.32 → 42.43 | 93.06 → 100.30 | 2.85 → 3.01 | 2.70 → 2.48% |
| [Vireo Quarantine Annex concourse](concourse-vireo-hd-clean-v2.png) | 39.93 → 25.43 | 78.00 → 50.28 | 116.94 → 79.47 | 2.80 → 1.63 | 1.66 → 1.38% |
| [Vireo Quarantine Annex contract terminal](mission-vireo-hd-clean-v2.png) | 37.57 → 26.21 | 67.77 → 49.87 | 115.63 → 91.71 | 2.52 → 1.88 | 1.60 → 1.57% |
| [Vireo Quarantine Annex market](market-vireo-hd-clean-v2.png) | 35.42 → 26.07 | 69.21 → 49.91 | 134.15 → 93.62 | 3.24 → 2.19 | 2.05 → 1.81% |

### Runtime checks

- 2,160 tests passed. [Test log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-420311a9-ef9deccf37e64ca5/output/station-art-review/npm-test.log>)
- The production build passed. Its offline install was 2,310,734 bytes against a 3,000,000-byte budget. [Build log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-420311a9-ef9deccf37e64ca5/output/station-art-review/build.log>)
- The Pixel 7 landscape cold first-flight probe used 13,001,392 bytes against an 18,000,000-byte budget. [Download report](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-420311a9-ef9deccf37e64ca5/output/station-art-review/downloads/report.json>)
- Both devices decoded all 38 changed rooms and verified their controls. [Desktop captures](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-420311a9-ef9deccf37e64ca5/output/station-art-review/captures/desktop.json>) · [Pixel 7 landscape captures](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-420311a9-ef9deccf37e64ca5/output/station-art-review/captures/pixel7-landscape.json>)

## Round 12

Ten ports have 30 dedicated dock rooms. Kestrel Shelter and Keelworks Yard have staffed bars. The other eight use unmanned contract terminals. Keelworks displays a Mule from its shipyard stock, rendered directly from the production GLB and seated in the painted berth. The other nine markets have empty bays.

Netloft uses ivory trusses over a crater rim. Siltbank occupies brick-red pressure vaults on the basin floor. Tideglass is built into a glacial basin under moss-green buttresses. Weir uses tall blue transfer locks in polar orbit. Bonded Pier uses graphite customs cages in the shaded lobe of the Spindle. Spindle Exchange has an open amber freight gantry on the sunward side. Kestrel is a rescue shelter built around an orange tow saddle. Cipher uses a flint-blue signal collar, while Needlepoint has copper acoustic louvers and slender masts. Keelworks frames its construction racks with navy steel and ochre blast baffles.

Highglass has three gallery patrons with separate gestures and props. Resolute's garrison uses a raised patrol plotting desk with grid and sector motifs. Foundry uses a cast-steel anvil console with slag-flow ribbons. Sentinel uses an upright hexagonal pedestal with a radar fan and sweep arcs. New contract terminals each use their own console and two abstract displays.

The built-in image generator produced the first passes and clean repaints. All 64 round 12 PNGs are 1672×941. The active runtime backdrops are 1280×720 WebPs. The build derives the 960×540 variants. These plates load on demand.

- [Review page](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-88a6af69-6825cb620553d438/output/station-art-review/index.html>) with borrowed rooms, before-and-after repaints, hotspot overlays and both capture sets
- [Updated port ranking](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-88a6af69-6825cb620553d438/output/station-art-review/ranking.md>) with the ten completed rows and 42 remaining ports
- [Full audit](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-88a6af69-6825cb620553d438/output/station-art-review/audit.tsv>) with clipping and adjacent-pixel contrast
- [Image prompts](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-88a6af69-6825cb620553d438/output/station-art-review/prompts.md>)

### Clean audit

The 34 active masters range from 38.71 to 53.50 in median luminance on a 0–255 scale. Values below compare round 11 with round 12 for the four repaints, and the first pass with the active clean plate for the new rooms.

| Room | p05 | Median | p95 | Mean delta | Mean relative contrast |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Highglass Gallery bar](bar-highglass-hd-clean-v3.png) | 24.77 → 25.99 | 40.97 → 39.51 | 83.11 → 81.90 | 2.14 → 1.91 | 1.81 → 1.63% |
| [Resolute Garrison (Palisade) contract terminal](mission-resolute-hd-clean-v3.png) | 14.32 → 14.11 | 41.03 → 38.96 | 87.51 → 83.81 | 1.55 → 1.60 | 1.40 → 1.48% |
| [Foundry Exchange contract terminal](mission-foundry-hd-clean-v3.png) | 25.39 → 20.86 | 50.25 → 43.14 | 94.88 → 95.26 | 1.51 → 1.61 | 1.21 → 1.36% |
| [Sentinel Anchorage contract terminal](mission-sentinel-hd-clean-v3.png) | 29.62 → 25.25 | 52.99 → 46.13 | 95.26 → 93.36 | 1.74 → 1.94 | 1.31 → 1.54% |
| [Netloft Workshop concourse](concourse-netloft-hd-clean-v2.png) | 27.61 → 11.38 | 61.35 → 43.34 | 145.77 → 113.14 | 3.61 → 2.17 | 2.38 → 2.01% |
| [Netloft Workshop contract terminal](mission-netloft-hd-clean-v2.png) | 30.52 → 16.31 | 69.13 → 53.48 | 145.75 → 115.89 | 2.72 → 1.90 | 1.75 → 1.52% |
| [Netloft Workshop market](market-netloft-hd-clean-v2.png) | 34.53 → 13.30 | 97.54 → 49.76 | 171.09 → 122.41 | 5.09 → 2.55 | 2.82 → 2.22% |
| [Siltbank Colony concourse](concourse-siltbank-hd-clean-v2.png) | 25.41 → 20.44 | 36.79 → 40.92 | 58.97 → 66.99 | 1.49 → 1.07 | 1.43 → 0.95% |
| [Siltbank Colony contract terminal](mission-siltbank-hd-clean-v2.png) | 20.72 → 23.86 | 42.47 → 49.25 | 71.68 → 81.63 | 1.86 → 1.40 | 1.77 → 1.19% |
| [Siltbank Colony market](market-siltbank-hd-clean-v2.png) | 17.59 → 14.52 | 65.11 → 50.97 | 115.87 → 101.26 | 3.34 → 1.66 | 2.39 → 1.44% |
| [Tideglass Cooperative concourse](concourse-tideglass-hd-clean-v2.png) | 30.57 → 16.78 | 52.29 → 47.05 | 97.73 → 87.84 | 2.52 → 1.80 | 1.97 → 1.57% |
| [Tideglass Cooperative contract terminal](mission-tideglass-hd-clean-v2.png) | 39.09 → 23.44 | 81.93 → 51.00 | 129.65 → 96.14 | 3.52 → 1.65 | 2.06 → 1.41% |
| [Tideglass Cooperative market](market-tideglass-hd-clean-v2.png) | 40.36 → 17.79 | 98.14 → 51.15 | 146.50 → 105.20 | 3.38 → 1.47 | 1.82 → 1.29% |
| [Weir Exchange concourse](concourse-weir-hd-clean-v2.png) | 23.89 → 15.58 | 53.09 → 44.54 | 122.11 → 82.69 | 3.53 → 2.05 | 2.46 → 1.68% |
| [Weir Exchange contract terminal](mission-weir-hd-clean-v2.png) | 27.18 → 14.81 | 62.46 → 46.79 | 132.65 → 95.51 | 2.49 → 1.56 | 1.60 → 1.32% |
| [Weir Exchange market](market-weir-hd-clean-v2.png) | 25.43 → 14.95 | 73.62 → 45.65 | 144.82 → 83.20 | 4.06 → 1.43 | 2.37 → 1.29% |
| [Bonded Pier concourse](concourse-bonded-hd-clean-v2.png) | 17.72 → 18.58 | 41.36 → 43.55 | 80.93 → 76.04 | 2.48 → 1.84 | 2.21 → 1.58% |
| [Bonded Pier contract terminal](mission-bonded-hd-clean-v2.png) | 23.21 → 18.86 | 57.71 → 43.63 | 102.35 → 89.85 | 2.90 → 1.39 | 2.11 → 1.30% |
| [Bonded Pier market](market-bonded-hd-clean-v2.png) | 21.22 → 15.65 | 65.21 → 45.71 | 135.25 → 99.87 | 3.66 → 1.70 | 2.48 → 1.57% |
| [Kestrel Shelter concourse](concourse-kestrel-hd-clean-v2.png) | 11.72 → 8.94 | 37.06 → 41.07 | 85.92 → 85.96 | 2.93 → 1.85 | 3.04 → 1.83% |
| [Kestrel Shelter bar](bar-kestrel-hd-clean-v2.png) | 24.57 → 23.36 | 61.58 → 51.10 | 142.83 → 95.27 | 4.62 → 2.70 | 3.10 → 2.10% |
| [Kestrel Shelter market](market-kestrel-hd-clean-v2.png) | 29.49 → 15.09 | 76.16 → 48.99 | 141.24 → 98.03 | 3.41 → 1.45 | 2.16 → 1.29% |
| [Cipher Relay (Thread) concourse](concourse-cipher-hd-clean-v2.png) | 16.66 → 14.02 | 37.89 → 40.17 | 85.68 → 99.28 | 2.07 → 1.69 | 1.89 → 1.45% |
| [Cipher Relay (Thread) contract terminal](mission-cipher-hd-clean-v2.png) | 21.08 → 16.02 | 53.47 → 45.92 | 106.21 → 98.77 | 3.32 → 2.74 | 2.23 → 1.98% |
| [Cipher Relay (Thread) market](market-cipher-hd-clean-v2.png) | 23.30 → 11.30 | 65.14 → 41.35 | 130.32 → 88.67 | 3.98 → 1.74 | 2.57 → 1.69% |
| [Spindle Exchange concourse](concourse-spindle-hd-clean-v2.png) | 20.14 → 10.80 | 41.68 → 44.77 | 85.17 → 84.33 | 2.87 → 1.97 | 2.41 → 1.82% |
| [Spindle Exchange contract terminal](mission-spindle-hd-clean-v2.png) | 26.42 → 20.07 | 54.55 → 38.71 | 132.11 → 79.30 | 3.41 → 1.31 | 2.48 → 1.28% |
| [Spindle Exchange market](market-spindle-hd-clean-v2.png) | 23.70 → 21.57 | 75.12 → 45.76 | 166.15 → 91.22 | 3.08 → 1.63 | 1.88 → 1.39% |
| [Needlepoint Relay (Orris) concourse](concourse-needlepoint-hd-clean-v2.png) | 18.72 → 13.16 | 38.71 → 44.14 | 68.06 → 76.73 | 2.21 → 1.28 | 2.09 → 1.15% |
| [Needlepoint Relay (Orris) contract terminal](mission-needlepoint-hd-clean-v2.png) | 19.21 → 21.94 | 40.50 → 40.65 | 80.40 → 74.38 | 2.23 → 1.53 | 2.04 → 1.42% |
| [Needlepoint Relay (Orris) market](market-needlepoint-hd-clean-v2.png) | 22.77 → 11.58 | 68.53 → 53.50 | 150.34 → 107.49 | 3.81 → 1.73 | 2.54 → 1.53% |
| [Keelworks Yard concourse](concourse-keelworks-hd-clean-v2.png) | 12.14 → 8.37 | 41.68 → 45.57 | 88.48 → 88.23 | 3.56 → 2.13 | 3.33 → 1.97% |
| [Keelworks Yard bar](bar-keelworks-hd-clean-v2.png) | 18.14 → 28.45 | 41.13 → 41.09 | 110.15 → 117.20 | 3.51 → 2.18 | 2.86 → 1.71% |
| [Keelworks Yard market](market-keelworks-hd-clean-v2.png) | 23.86 → 11.94 | 46.43 → 39.67 | 105.83 → 115.70 | 2.84 → 1.76 | 2.18 → 1.76% |

### Runtime checks

- 2,160 tests passed. [Test log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-88a6af69-6825cb620553d438/output/station-art-review/npm-test.log>)
- The production build passed. Its offline install was 2,309,756 bytes against a 3,000,000-byte budget. [Build log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-88a6af69-6825cb620553d438/output/station-art-review/build.log>)
- The Pixel 7 landscape cold first-flight probe used 12,999,511 bytes against an 18,000,000-byte budget. [Download report](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-88a6af69-6825cb620553d438/output/station-art-review/downloads/report.json>)
- Both devices decoded 42 dock rooms and verified their controls, including all 34 changed rooms. [Desktop captures](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-88a6af69-6825cb620553d438/output/station-art-review/captures/desktop.json>) · [Pixel 7 landscape captures](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-88a6af69-6825cb620553d438/output/station-art-review/captures/pixel7-landscape.json>)

## Round 11

Resolute Garrison, Argent Shipworks, Foundry Exchange, Bulwark Garrison, Sentinel Anchorage, Drifthead Terminal, Highglass Gallery and Horizon Terraces have 24 dedicated rooms. Argent displays a Lancer from its shipyard stock. The other seven markets have vacant ship bays. Argent, Highglass and Horizon use staffed bars. The other five ports use contract terminals.

Resolute has a whitestripe crane pier over the rings of Palisade. Bulwark has red-striped blast shutters and a narrow view of icy Pharos. Sentinel overlooks Ward's aurora from tall mooring piers. Argent's silver ribs frame the construction torus. Foundry uses square tungsten pillars and amber slag chutes. Drifthead's steel-blue passenger bridges overlook Vela. Highglass frames Porcelain's crater with angular wine-red galleries. Horizon uses low sea-glass terraces over Halcyon's twilight limb.

Aperture's three rooms now look over the night side of Meridian Prime. The old concourse, terminal and market window samples had median luminances of 119, 131 and 115. The repaints measure 24, 29 and 31 in those same regions. Lantern's bar uses evening light. Its three patrons look out the window, eat and read. The new bars also use seated patrons occupied at their own tables, with torso positions close to 18%, 47% and 75% of the plate width.

The built-in image generator produced the first passes and clean repaints. Clean edits used each initial composition and the matte finish of Coppercut. The repaint and alignment passes retained the scene architecture, lowered exterior exposure at Aperture and used restrained practical lights. Three outputs that differed by one pixel were normalized to 1672×941. The active runtime plates are 1280×720 WebPs. The build derives the 960×540 variants. The new art loads on demand.

- [Review page](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-5820c1b5-d6005d0f7ba34493/output/station-art-review/index.html>) with borrowed rooms, round 10 repaint comparisons, hotspot overlays and both capture sets
- [Port ranking](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-5820c1b5-d6005d0f7ba34493/output/station-art-review/ranking.md>) with the eight completed rows and 52 remaining ports
- [Full audit](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-5820c1b5-d6005d0f7ba34493/output/station-art-review/audit.tsv>) with clipping and adjacent-pixel contrast
- [First-pass prompts](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-5820c1b5-d6005d0f7ba34493/output/station-art-review/prompts-v1.md>)

### Clean audit

All active PNG masters are 1672×941. Values compare round 10 with round 11 for the four repaints, and the first pass with the active clean plate for the new rooms. Luminance uses a 0–255 scale. Final medians range from 38.95 to 53.62. Mean relative contrast is a percentage.

| Room | p05 | Median | p95 | Mean delta | Mean relative contrast |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Aperture Exchange concourse](concourse-aperture-hd-clean-v3.png) | 26.52 → 10.88 | 64.68 → 39.78 | 149.09 → 80.45 | 2.39 → 1.97 | 1.47 → 1.90% |
| [Aperture Exchange contract terminal](mission-aperture-hd-clean-v3.png) | 26.87 → 24.26 | 52.60 → 47.75 | 140.98 → 92.34 | 2.40 → 1.95 | 1.61 → 1.59% |
| [Aperture Exchange market](market-aperture-hd-clean-v3.png) | 23.93 → 22.23 | 55.71 → 38.95 | 143.82 → 91.24 | 2.76 → 2.29 | 1.77 → 1.85% |
| [Lantern Promenade (Tern) bar](bar-lantern-hd-clean-v4.png) | 25.64 → 30.00 | 55.18 → 47.67 | 130.00 → 102.96 | 2.87 → 2.48 | 1.97 → 1.85% |
| [Resolute Garrison (Palisade) concourse](concourse-resolute-hd-clean-v2.png) | 8.30 → 15.60 | 34.80 → 52.11 | 107.98 → 98.34 | 4.37 → 2.53 | 3.96 → 2.05% |
| [Resolute Garrison (Palisade) contract terminal](mission-resolute-hd-clean-v2.png) | 14.10 → 14.32 | 33.96 → 41.03 | 88.43 → 87.51 | 2.42 → 1.55 | 2.20 → 1.40% |
| [Resolute Garrison (Palisade) market](market-resolute-hd-clean-v2.png) | 4.37 → 4.66 | 23.37 → 53.62 | 81.64 → 132.60 | 3.35 → 2.86 | 3.82 → 2.29% |
| [Argent Shipworks concourse](concourse-argent-shipworks-hd-clean-v2.png) | 15.51 → 17.88 | 38.78 → 44.34 | 102.10 → 94.61 | 3.68 → 2.08 | 3.16 → 1.74% |
| [Argent Shipworks bar](bar-argent-shipworks-hd-clean-v2.png) | 9.65 → 21.88 | 31.15 → 41.67 | 86.64 → 82.69 | 3.61 → 1.74 | 3.54 → 1.49% |
| [Argent Shipworks market](market-argent-shipworks-hd-clean-v2.png) | 15.02 → 17.46 | 36.95 → 49.16 | 105.81 → 96.95 | 4.12 → 1.36 | 3.57 → 1.09% |
| [Foundry Exchange concourse](concourse-foundry-hd-clean-v2.png) | 10.65 → 25.30 | 31.96 → 52.73 | 85.11 → 92.39 | 2.93 → 1.55 | 3.09 → 1.24% |
| [Foundry Exchange contract terminal](mission-foundry-hd-clean-v2.png) | 12.31 → 25.39 | 36.22 → 50.25 | 81.60 → 94.88 | 2.30 → 1.51 | 2.24 → 1.21% |
| [Foundry Exchange market](market-foundry-hd-clean-v2.png) | 7.93 → 21.65 | 25.81 → 52.85 | 79.61 → 107.24 | 3.14 → 1.83 | 3.59 → 1.38% |
| [Bulwark Garrison concourse](concourse-bulwark-garrison-hd-clean-v2.png) | 11.65 → 17.72 | 29.72 → 42.73 | 79.99 → 82.88 | 2.29 → 1.46 | 2.44 → 1.36% |
| [Bulwark Garrison contract terminal](mission-bulwark-garrison-hd-clean-v2.png) | 12.44 → 24.17 | 33.31 → 39.89 | 78.04 → 83.33 | 2.09 → 1.30 | 2.12 → 1.13% |
| [Bulwark Garrison market](market-bulwark-garrison-hd-clean-v2.png) | 4.44 → 12.31 | 28.28 → 43.66 | 76.03 → 88.35 | 2.82 → 1.57 | 3.20 → 1.40% |
| [Sentinel Anchorage concourse](concourse-sentinel-hd-clean-v2.png) | 14.95 → 19.31 | 33.66 → 43.11 | 88.16 → 90.33 | 2.72 → 1.63 | 2.71 → 1.39% |
| [Sentinel Anchorage contract terminal](mission-sentinel-hd-clean-v2.png) | 14.31 → 29.62 | 35.98 → 52.99 | 83.90 → 95.26 | 2.14 → 1.74 | 2.01 → 1.31% |
| [Sentinel Anchorage market](market-sentinel-hd-clean-v2.png) | 14.24 → 20.96 | 28.56 → 46.42 | 76.06 → 96.61 | 2.70 → 1.66 | 2.86 → 1.33% |
| [Drifthead Terminal concourse](concourse-drifthead-hd-clean-v2.png) | 7.09 → 11.09 | 34.43 → 42.74 | 97.03 → 95.43 | 3.63 → 1.98 | 3.39 → 1.74% |
| [Drifthead Terminal contract terminal](mission-drifthead-hd-clean-v2.png) | 14.88 → 24.02 | 39.73 → 40.74 | 99.37 → 89.17 | 2.68 → 1.99 | 2.29 → 1.66% |
| [Drifthead Terminal market](market-drifthead-hd-clean-v2.png) | 6.95 → 16.52 | 33.02 → 44.48 | 101.58 → 94.22 | 3.82 → 2.05 | 3.79 → 1.74% |
| [Highglass Gallery concourse](concourse-highglass-hd-clean-v2.png) | 10.85 → 22.84 | 31.42 → 51.89 | 84.78 → 105.48 | 3.01 → 2.15 | 3.08 → 1.62% |
| [Highglass Gallery bar](bar-highglass-hd-clean-v2.png) | 9.06 → 24.77 | 22.66 → 40.97 | 83.17 → 83.11 | 3.44 → 2.14 | 3.86 → 1.81% |
| [Highglass Gallery market](market-highglass-hd-clean-v2.png) | 10.71 → 24.34 | 35.64 → 48.74 | 102.38 → 96.34 | 3.92 → 2.44 | 3.51 → 1.82% |
| [Horizon Terraces (Halcyon) concourse](concourse-horizon-hd-clean-v2.png) | 19.24 → 23.52 | 43.54 → 42.97 | 98.21 → 95.40 | 2.87 → 1.78 | 2.38 → 1.39% |
| [Horizon Terraces (Halcyon) bar](bar-horizon-hd-clean-v2.png) | 12.14 → 30.71 | 36.06 → 49.96 | 86.94 → 97.65 | 2.93 → 2.02 | 3.01 → 1.48% |
| [Horizon Terraces (Halcyon) market](market-horizon-hd-clean-v2.png) | 22.78 → 17.96 | 48.12 → 48.56 | 92.30 → 98.89 | 3.11 → 2.02 | 2.48 → 1.52% |

### Runtime checks

- 2,160 tests passed. [Test log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-5820c1b5-d6005d0f7ba34493/output/station-art-review/npm-test.log>)
- The production build passed. Its offline install was 2,308,885 bytes against a 3,000,000-byte budget. [Build log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-5820c1b5-d6005d0f7ba34493/output/station-art-review/build.log>)
- The Pixel 7 landscape cold first-flight probe used 12,997,825 bytes against an 18,000,000-byte budget. [Download report](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-5820c1b5-d6005d0f7ba34493/output/station-art-review/downloads/report.json>)
- Both devices decoded 30 dock rooms and verified their controls. [Desktop captures](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-5820c1b5-d6005d0f7ba34493/output/station-art-review/captures/desktop.json>) · [Pixel 7 landscape captures](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-5820c1b5-d6005d0f7ba34493/output/station-art-review/captures/pixel7-landscape.json>)

## Round 10

Aperture Exchange, Crosswind Exchange, Lantern Promenade, Turntable Mooring and Breakwater Bastion have 15 dedicated dock rooms. Aperture has a local contract terminal. None of the five has ships for sale, so the right-hand market bays are empty. The active runtime plates are 1280×720 WebPs. The build derives the 960×540 variants. The new plates load on demand.
The built-in image generator produced the first passes and clean repaints. The 1672×940 first pass for the Breakwater market was normalized to 1672×941.

- [Review page](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-60841656-9ded173ec6a0a293/output/station-art-review/index.html>) with borrowed rooms, new rooms, hotspot overlays and the desktop and Pixel 7 landscape captures
- [Port ranking](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-60841656-9ded173ec6a0a293/output/station-art-review/ranking.md>) covering all 65 eligible borrowing ports. Sort by shortest public-gate path from Helios Verge, system danger tier, traffic density and location ID.
- [Full audit](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-60841656-9ded173ec6a0a293/output/station-art-review/audit.tsv>) with clipping and the fractions of adjacent pixels above the high-contrast thresholds

### Clean audit

All active PNG masters are 1672×941. Values compare the first pass with the active clean plate. Luminance uses a 0–255 scale. Mean relative contrast is a percentage.

| Room | p05 | Median | p95 | Mean delta | Mean relative contrast |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Aperture Exchange concourse](concourse-aperture-hd-clean-v2.png) | 30.05 → 26.52 | 65.39 → 64.68 | 167.12 → 149.09 | 3.82 → 2.39 | 2.19 → 1.47% |
| [Aperture Exchange mission](mission-aperture-hd-clean-v2.png) | 23.02 → 26.87 | 53.98 → 52.60 | 157.86 → 140.98 | 3.07 → 2.40 | 2.07 → 1.61% |
| [Aperture Exchange market](market-aperture-hd-clean-v2.png) | 28.73 → 23.93 | 68.18 → 55.71 | 160.19 → 143.82 | 3.69 → 2.76 | 2.13 → 1.77% |
| [Crosswind Exchange concourse](concourse-crosswind-hd-clean-v2.png) | 28.51 → 17.23 | 62.80 → 49.28 | 132.76 → 128.07 | 3.94 → 2.98 | 2.51 → 2.32% |
| [Crosswind Exchange bar](bar-crosswind-hd-clean-v3.png) | 22.22 → 21.72 | 45.21 → 49.21 | 129.29 → 141.46 | 3.95 → 3.28 | 2.89 → 2.33% |
| [Crosswind Exchange market](market-crosswind-hd-clean-v2.png) | 18.72 → 18.65 | 47.79 → 42.58 | 131.80 → 114.87 | 3.87 → 2.52 | 2.85 → 2.04% |
| [Lantern Promenade concourse](concourse-lantern-hd-clean-v2.png) | 30.17 → 16.09 | 68.61 → 45.42 | 127.97 → 102.90 | 4.25 → 3.06 | 2.68 → 2.34% |
| [Lantern Promenade bar](bar-lantern-hd-clean-v3.png) | 26.93 → 25.64 | 54.26 → 55.18 | 131.01 → 130.00 | 3.93 → 2.87 | 2.68 → 1.97% |
| [Lantern Promenade market](market-lantern-hd-clean-v2.png) | 29.80 → 22.86 | 76.94 → 56.89 | 156.04 → 141.26 | 6.65 → 3.57 | 3.88 → 2.50% |
| [Turntable Mooring concourse](concourse-turntable-hd-clean-v2.png) | 15.81 → 13.95 | 41.43 → 43.43 | 93.12 → 90.13 | 2.67 → 1.80 | 2.44 → 1.73% |
| [Turntable Mooring mission](mission-turntable-hd-clean-v2.png) | 9.80 → 18.14 | 30.41 → 40.36 | 92.16 → 101.64 | 3.16 → 2.49 | 3.21 → 2.05% |
| [Turntable Mooring market](market-turntable-hd-clean-v2.png) | 15.94 → 17.16 | 39.35 → 44.91 | 97.23 → 103.31 | 4.11 → 2.56 | 3.68 → 2.19% |
| [Breakwater Bastion concourse](concourse-breakwater-hd-clean-v2.png) | 20.03 → 13.88 | 55.60 → 49.50 | 127.50 → 101.44 | 3.89 → 2.57 | 2.67 → 2.07% |
| [Breakwater Bastion mission](mission-breakwater-hd-clean-v2.png) | 15.03 → 20.24 | 36.01 → 38.02 | 92.16 → 100.09 | 2.35 → 1.88 | 2.10 → 1.60% |
| [Breakwater Bastion market](market-breakwater-hd-clean-v2.png) | 22.51 → 17.37 | 57.81 → 49.42 | 120.08 → 104.46 | 4.39 → 2.62 | 2.96 → 2.09% |

### Runtime checks

- 2,160 tests passed. [Test log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-60841656-9ded173ec6a0a293/output/station-art-review/npm-test.log>)
- The production build passed. Its offline install was 2,308,144 bytes. [Build log](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-60841656-9ded173ec6a0a293/output/station-art-review/build-final.log>)
- Pixel 7 landscape used 12,996,308 bytes in the cold first-flight probe against an 18,000,000-byte budget. [Download report](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-60841656-9ded173ec6a0a293/output/station-art-review/downloads-verified/report.json>)
- The dock check confirmed decoded backdrops and reachable controls in all 15 rooms on each device. [Desktop report](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-60841656-9ded173ec6a0a293/output/station-art-review/captures/desktop.json>) · [Pixel 7 report](</Users/mhoeppner/.t3/worktrees/Voidrunner/t3-60841656-9ded173ec6a0a293/output/station-art-review/captures/pixel7-landscape.json>)

### First-pass prompts

**concourse-aperture**

> Create original Voidrunner 1672 by 941 wide game environment concept art, a docked station CONCOURSE for independent Aperture Exchange in the Meridian system. First-pass painterly 1990s space-sim environmental matte gouache with crisp steel edges, low-key navy, muted steel blue and verdigris, sparse warm practical lamps, broad shadow detail. Aperture is high daylight orbit over coastal temperate Meridian Prime, with a large pale-blue oceanic limb, a hint of amber cities near the terminator, and a distinctive outboard clean-water coupling beside compact machinery export cranes. Depict a single wide clear floor PAD with a complete plainly defined low trapezoid from y=67% to 92%, roughly x=13% to 87%, straight-on view from a balcony gently looking down, subdued pad-edge lights and no glyphs. Empty pad and clear foreground for live ship overlay. Midground scene behind pad: separate fittings-alcove left, understated doors near center, subdued pallet exchange on right, huge two green-blue inverted water-coupling loops at the sides of the daylight opening. Distinct simple silhouettes, quiet highlight placement, large readable surfaces. No ships, vehicles, people, letters, digits, logos, mockup, UI, border, grunge, bloom, grain or watermark.

**mission-aperture**

> Create an original 1672 by 941 landscape 16:9 Voidrunner in-game station room painted environment. Low-key navy space privateer mood. Painterly matte gouache with large coherent color planes and crisp architectural edges, shadow detail, sparse individual practical lights. Worn but clean. No noise, grain, busy clutter, bloom, readable text, numbers, logos, UI, border, watermarks or annotations. Independent Aperture Exchange in the Meridian system, steel blue and verdigris. Temperate oceanic Meridian Prime's daylight limb and distant amber coastline, with two distinctive verdigris inverted water-coupling loops. The port consolidates electronics and machinery exports and buys clean water. Convey it with uncluttered machinery cases, sealed electronics and a single water coupler. Circular green insets in navy industrial walls. A sparse unmanned working contract-terminal room. Clearly framed abstract jobs display centred at x=20% y=28%, clearly framed abstract guild/network display at x=81% y=28%. Displays have few unlettered schematic shapes. One low central console in front of modest window with the location's exterior landmark, broad floor. No people or ships.

**market-aperture**

> Create an original 1672 by 941 landscape 16:9 Voidrunner in-game station room painted environment. Low-key navy space privateer mood. Painterly matte gouache with large coherent color planes and crisp architectural edges, shadow detail, sparse individual practical lights. Worn but clean. No noise, grain, busy clutter, bloom, readable text, numbers, logos, UI, border, watermarks or annotations. Independent Aperture Exchange in the Meridian system, steel blue and verdigris. Temperate oceanic Meridian Prime's daylight limb and distant amber coastline, with two distinctive verdigris inverted water-coupling loops. The port consolidates electronics and machinery exports and buys clean water. Convey it with uncluttered machinery cases, sealed electronics and a single water coupler. Circular green insets in navy industrial walls. Unmanned service market. Precisely three clearly spaced destinations: a small number of legible commodity cases on the left around x=17%, a service equipment display/workbench around x=45%, and one vacant ship-sized service bay on the right around x=80%. Right berth stays empty, no ship dealership at this port. Keep a quiet floor and sidewall, distinct window revealing the location's exterior landmark if possible. No ships or people.

**concourse-crosswind**

> Create an original 1672 by 941 landscape 16:9 Voidrunner in-game station room painted environment. Low-key navy space privateer mood. Painterly matte gouache with large coherent color planes and crisp architectural edges, shadow detail, sparse individual practical lights. Worn but clean. No noise, grain, busy clutter, bloom, readable text, numbers, logos, UI, border, watermarks or annotations. Independent Crosswind Exchange, busy main freight node in Crosswind's Leading Swarm near dusty temperate Bale. Earthy ochre and cream on navy structure, wide heavy rectangular overhead container gantry and parallel external racks, distant spread of softly lit ochre asteroids with a low muted limb of Bale. Exports ore, food and machinery, consumes Electronics. Ore bins, food cases and straightforward freight apparatus. Bar has a working freight dispatcher, a tug pilot and a cargo tally hand seated apart. A concourse with one entirely vacant, fully visible wide trapezoidal landing pad occupying the lower third, back corners around x=24%/76%, y=67%, forward corners near x=7%/93%, y=90%. Camera slightly elevated, quiet matte floor with minimal simple pad edge lines. Three separate architecture cues behind pad for live interaction: a small maintenance recess left, a personnel access door around center, a freight counter or passage right. No people, crew, ships or vehicles anywhere. Strictly no objects on the pad.

**bar-crosswind**

> Create an original 1672 by 941 landscape 16:9 Voidrunner in-game station room painted environment. Low-key navy space privateer mood. Painterly matte gouache with large coherent color planes and crisp architectural edges, shadow detail, sparse individual practical lights. Worn but clean. No noise, grain, busy clutter, bloom, readable text, numbers, logos, UI, border, watermarks or annotations. Independent Crosswind Exchange, busy main freight node in Crosswind's Leading Swarm near dusty temperate Bale. Earthy ochre and cream on navy structure, wide heavy rectangular overhead container gantry and parallel external racks, distant spread of softly lit ochre asteroids with a low muted limb of Bale. Exports ore, food and machinery, consumes Electronics. Ore bins, food cases and straightforward freight apparatus. Bar has a working freight dispatcher, a tug pilot and a cargo tally hand seated apart. A restrained working pilots' bar. Exactly three seated adults, each facing slightly toward viewer, with torso centre lines at x=18%, 47%, and 75% of the full image and faces at about y=52%. Place each under their own task light at their own small table or counter seat. No fourth person or background silhouette. Mission display in upper-left, guild/network display in upper-right, containing sparse abstract marks. A single modest counter, no more than three tables, central open aisle, no rows of bottles. Outside landmark glimpsed through a small window.

**market-crosswind**

> Create an original 1672 by 941 landscape 16:9 Voidrunner in-game station room painted environment. Low-key navy space privateer mood. Painterly matte gouache with large coherent color planes and crisp architectural edges, shadow detail, sparse individual practical lights. Worn but clean. No noise, grain, busy clutter, bloom, readable text, numbers, logos, UI, border, watermarks or annotations. Independent Crosswind Exchange, busy main freight node in Crosswind's Leading Swarm near dusty temperate Bale. Earthy ochre and cream on navy structure, wide heavy rectangular overhead container gantry and parallel external racks, distant spread of softly lit ochre asteroids with a low muted limb of Bale. Exports ore, food and machinery, consumes Electronics. Ore bins, food cases and straightforward freight apparatus. Bar has a working freight dispatcher, a tug pilot and a cargo tally hand seated apart. Unmanned service market. Precisely three clearly spaced destinations: a small number of legible commodity cases on the left around x=17%, a service equipment display/workbench around x=45%, and one vacant ship-sized service bay on the right around x=80%. Right berth stays empty, no ship dealership at this port. Keep a quiet floor and sidewall, distinct window revealing the location's exterior landmark if possible. No ships or people.

**concourse-lantern**

> Create an original 1672 by 941 landscape 16:9 Voidrunner in-game station room painted environment. Low-key navy space privateer mood. Painterly matte gouache with large coherent color planes and crisp architectural edges, shadow detail, sparse individual practical lights. Worn but clean. No noise, grain, busy clutter, bloom, readable text, numbers, logos, UI, border, watermarks or annotations. Independent Lantern Promenade crew apartments in Crosswind above the rocky moon Tern at dawn. Warm cream enamel and tightly controlled vermilion trim around elegant, repeated rounded residential arches. Softly lit gray craters and peach sunrise raking the rim, sparse starfield. Passenger crews purchase provisions, luxuries and medicine. Broad lantern-shaped amber shades, quiet crew commons, upholstered seating and small cases of hospitality supplies. Bar has a promenade host off duty, a liner crew member and a shuttle pilot seated apart. A concourse with one entirely vacant, fully visible wide trapezoidal landing pad occupying the lower third, back corners around x=24%/76%, y=67%, forward corners near x=7%/93%, y=90%. Camera slightly elevated, quiet matte floor with minimal simple pad edge lines. Three separate architecture cues behind pad for live interaction: a small maintenance recess left, a personnel access door around center, a freight counter or passage right. No people, crew, ships or vehicles anywhere. Strictly no objects on the pad.

**bar-lantern**

> Create an original 1672 by 941 landscape 16:9 Voidrunner in-game station room painted environment. Low-key navy space privateer mood. Painterly matte gouache with large coherent color planes and crisp architectural edges, shadow detail, sparse individual practical lights. Worn but clean. No noise, grain, busy clutter, bloom, readable text, numbers, logos, UI, border, watermarks or annotations. Independent Lantern Promenade crew apartments in Crosswind above the rocky moon Tern at dawn. Warm cream enamel and tightly controlled vermilion trim around elegant, repeated rounded residential arches. Softly lit gray craters and peach sunrise raking the rim, sparse starfield. Passenger crews purchase provisions, luxuries and medicine. Broad lantern-shaped amber shades, quiet crew commons, upholstered seating and small cases of hospitality supplies. Bar has a promenade host off duty, a liner crew member and a shuttle pilot seated apart. A restrained working pilots' bar. Exactly three seated adults, each facing slightly toward viewer, with torso centre lines at x=18%, 47%, and 75% of the full image and faces at about y=52%. Place each under their own task light at their own small table or counter seat. No fourth person or background silhouette. Mission display in upper-left, guild/network display in upper-right, containing sparse abstract marks. A single modest counter, no more than three tables, central open aisle, no rows of bottles. Outside landmark glimpsed through a small window.

**market-lantern**

> Original 1672 by 941 16:9 player-facing Voidrunner station environment concept painting in moody deep navy, painterly matte gouache with crisp architecture, restrained practical lights. No noise, grain, clutter, bloom, readable text, numbers, logos, UI or watermark. Independent Lantern Promenade crew apartments in Crosswind above the rocky moon Tern at dawn. Warm cream enamel and tightly controlled vermilion trim around elegant rounded residential arches. Softly lit gray craters and peach sunrise raking the rim, sparse starfield. Passenger crews purchase provisions, luxuries and medicine. Broad lantern-shaped amber shades, quiet crew commons, upholstered seating and small cases of hospitality supplies. Unmanned service market, precisely three destinations: commodity cases left around x=17%, a service equipment display/workbench in center around x=45%, and one open vacant ship-sized service bay on right around x=80%. Keep right berth empty because there is no ship dealership at this port. Keep a quiet floor and sidewall, distinct window revealing the location's exterior landmark if possible. No ships or people.

**concourse-turntable**

> Original 1672 by 941 16:9 player-facing Voidrunner station environment concept painting in moody deep navy, painterly matte gouache with crisp architecture, restrained practical lights. No noise, grain, clutter, bloom, readable text, numbers, logos, UI or watermark. Independent Turntable Mooring, a secondary tug transfer rack in Crosswind's Leading Swarm amid muted tan rock and distant Bale. Charcoal ship steel and signal yellow, strongly asymmetric central rotary coupling and one massive circular turntable ring mounted vertically beside the bay; blocky side racks. Compact workhouse and repurposed equipment. Exports scrap and machinery, buys water. Big salvage parts and a hydraulic coupling. Distinct from a sunny freight hub: darker backdrop, sharper industrial silhouette, restrained amber hazard lights. Concourse, with one broad entirely empty trapezoidal landing pad fully visible across the lower third roughly x=8 to 92%, back edge y=66%, near edge y=89%, clear for the live ship model. Slightly above deck view. Back wall has separate left service area, central personnel door and right cargo door. Use simple unlettered landing edge markings. No ships, crew, vehicles, clutter or equipment on or behind the pad.

**mission-turntable**

> Original 1672 by 941 16:9 player-facing Voidrunner station environment concept painting in moody deep navy, painterly matte gouache with crisp architecture, restrained practical lights. No noise, grain, clutter, bloom, readable text, numbers, logos, UI or watermark. Independent Turntable Mooring, a secondary tug transfer rack in Crosswind's Leading Swarm amid muted tan rock and distant Bale. Charcoal ship steel and signal yellow, strongly asymmetric central rotary coupling and one massive circular turntable ring mounted vertically beside the bay; blocky side racks. Compact workhouse and repurposed equipment. Exports scrap and machinery, buys water. Big salvage parts and a hydraulic coupling. Distinct from a sunny freight hub: darker backdrop, sharper industrial silhouette, restrained amber hazard lights. Sparse unmanned mission terminal. Place an abstract dim rectangular mission display upper left (x=20% y=28%), guild/network display upper right (x=81% y=28%), and a single central console low in front of modest exterior window. Only a few unlettered graphic shapes. Quiet foreground. No people or spacecraft.

**market-turntable**

> Original 1672 by 941 16:9 player-facing Voidrunner station environment concept painting in moody deep navy, painterly matte gouache with crisp architecture, restrained practical lights. No noise, grain, clutter, bloom, readable text, numbers, logos, UI or watermark. Independent Turntable Mooring, a secondary tug transfer rack in Crosswind's Leading Swarm amid muted tan rock and distant Bale. Charcoal ship steel and signal yellow, strongly asymmetric central rotary coupling and one massive circular turntable ring mounted vertically beside the bay; blocky side racks. Compact workhouse and repurposed equipment. Exports scrap and machinery, buys water. Big salvage parts and a hydraulic coupling. Distinct from a sunny freight hub: darker backdrop, sharper industrial silhouette, restrained amber hazard lights. Unmanned service market, precisely three destinations: commodity cases left around x=17%, a service equipment display/workbench in center around x=45%, and one open vacant ship-sized service bay on right around x=80%. Keep right berth empty because there is no ship dealership at this port. Keep a quiet floor and sidewall, distinct window revealing the location's exterior landmark if possible. No ships or people.

**concourse-breakwater**

> Original 1672 by 941 16:9 player-facing Voidrunner station environment concept painting in moody deep navy, painterly matte gouache with crisp architecture, restrained practical lights. No noise, grain, clutter, bloom, readable text, numbers, logos, UI or watermark. Concord Breakwater Bastion on high watch above Casque, a gray rocky moon of ringed Palisade in the Breakwater system. Frost-gray armour and deep navy with subtle brass accents, fortress-like angled embrasures, spare armored shutters and one distinctive massive starship refit collar visible beyond. Casque's cold rocky arc and fine broad receding rings of Palisade at the edge. Imports medicine, machinery and food for watch crews. Disciplined sparse geometry, tiny warm practicals and cold exterior. Concourse, with one broad entirely empty trapezoidal landing pad fully visible across the lower third roughly x=8 to 92%, back edge y=66%, near edge y=89%, clear for the live ship model. Slightly above deck view. Back wall has separate left service area, central personnel door and right cargo door. Use simple unlettered landing edge markings. No ships, crew, vehicles, clutter or equipment on or behind the pad.

**mission-breakwater**

> Original 1672 by 941 16:9 player-facing Voidrunner station environment concept painting in moody deep navy, painterly matte gouache with crisp architecture, restrained practical lights. No noise, grain, clutter, bloom, readable text, numbers, logos, UI or watermark. Concord Breakwater Bastion on high watch above Casque, a gray rocky moon of ringed Palisade in the Breakwater system. Frost-gray armour and deep navy with subtle brass accents, fortress-like angled embrasures, spare armored shutters and one distinctive massive starship refit collar visible beyond. Casque's cold rocky arc and fine broad receding rings of Palisade at the edge. Imports medicine, machinery and food for watch crews. Disciplined sparse geometry, tiny warm practicals and cold exterior. Sparse unmanned mission terminal. Place an abstract dim rectangular mission display upper left (x=20% y=28%), guild/network display upper right (x=81% y=28%), and a single central console low in front of modest exterior window. Only a few unlettered graphic shapes. Quiet foreground. No people or spacecraft.

**market-breakwater**

> Original 1672 by 941 16:9 player-facing Voidrunner station environment concept painting in moody deep navy, painterly matte gouache with crisp architecture, restrained practical lights. No noise, grain, clutter, bloom, readable text, numbers, logos, UI or watermark. Concord Breakwater Bastion on high watch above Casque, a gray rocky moon of ringed Palisade in the Breakwater system. Frost-gray armour and deep navy with subtle brass accents, fortress-like angled embrasures, spare armored shutters and one distinctive massive starship refit collar visible beyond. Casque's cold rocky arc and fine broad receding rings of Palisade at the edge. Imports medicine, machinery and food for watch crews. Disciplined sparse geometry, tiny warm practicals and cold exterior. Unmanned service market, precisely three destinations: commodity cases left around x=17%, a service equipment display/workbench in center around x=45%, and one open vacant ship-sized service bay on right around x=80%. Keep right berth empty because there is no ship dealership at this port. Keep a quiet floor and sidewall, distinct window revealing the location's exterior landmark if possible. No ships or people.

### Clean repaint and patron alignment

Each clean repaint used its first pass as image 1 and `concourse-coppercut-hd-clean-v2.png` as image 2 for the finish.

> Use image 1 as the composition and content. Use image 2 only as the paint finish. Repaint image 1 as low-noise v7 Voidrunner location art in broad matte gouache color planes, restrained color families, crisp structural edges and gentle shading within large areas. Group and remove scratches, fine seams, grain, mottling and small specular flecks. Match the source's darkest shadows, overall middle tones and highlights. Preserve its camera, perspective, feature placement, practical lights and exactly 1672 by 941 widescreen framing. No filter haze, crude outline, extra people or objects, readable text, numbers, UI or watermark.

- **concourse**. Preserve the complete empty landing pad outline, its exact corners and shape and side exits. Quiet matte deck. No ships or people.
- **market**. Preserve the three distinct zones and right empty hangar bay. Concentrate left cargo and center equipment into broad shapes, preserve existing placement. No ships or people.
- **mission**. Preserve the paired corner displays and central console. Keep symbols geometric and subdued. Preserve distinctive exterior and materials. No ships or people.
- **bar**. Preserve all three seated adults, move their torso centerlines if needed to exactly x=301, 786, 1254 pixels from left edge (18%, 47%, and 75%), same poses and garments, moving the nearby seat with them. No fourth figure or shadows shaped as people. Preserve the upper corner displays, room structure and window, group small details.

Aperture's concourse repaint also specified keeping the empty pad polygon, inverted verdigris couplings, steel-blue walls and Meridian Prime's blue limb. Simplify the planet clouds and coastline into light gouache shapes.

The two bar alignment edits used the clean repaint and its matching red-guide copy. The guide positions were 301, 786 and 1254 px on the 1,672 px plate.

> Precise placement correction for image 1, same camera, structure, lighting, sizes, clothing, furniture, clean gouache finish, colors and crop. Image 2 is a copy annotated with red guide lines showing where the seated patrons' torso centerlines must be. Copy only the positions from image 2, no annotations, guide lines, symbols or markings in the finished plate. Final centers are at x=301, 786 and 1254 of the 1672px wide image. Keep exactly three seated adults, same gestures and presence, same window and display surrounds. 1672 by 941.

- **bar-crosswind**. Keep the left woman and middle man centered very close to the guides as currently. Move the right woman and her seat a little to the LEFT so the centerline of her torso is precisely on the right red guide at x=1254, approximately 48 pixels left.
- **bar-lantern**. Keep the left woman centered very close to the left guide as currently. Move the middle man and chair a little RIGHT, approximately 37 pixels, so his torso centerline meets the center guide. Move the right woman and her chair a little LEFT, approximately 34 pixels, so her torso centerline meets the right guide.

## Round 9

- [Serein canteen v3](bar-serein-hd-v3.png) keeps the communal tables, serving hatch, workwear and three patron positions. Warm practicals light the tables under warm-grey walls and the existing orange stripe. The window matches the colony's blue hour. The live canteen's median luminance fell from 73.81 to 32.84 on the 0–255 scale.
- [Glass Wash concourse v2](concourse-glass-wash-hd-v2.png) adds a ceramic decontamination arch, ward observation windows, green medical crosses and amber-white quarantine lighting behind its empty pad. Serein remains visible through the opening.

Glass Wash and Anvil have dedicated room routing, service hotspots, ship placement and pad masks. Their markets retain the real Rán Estuary (`ran-alpha`) and Portunus Switchyard (`portunus-beta`), respectively. The seven active rooms use 1280×720 WebPs. The build derives the compact 960×540 versions.

### Clean audit

All seven PNG masters are 1672×941. The [full v6 audit](../../../output/station-art/round8/audit.json) also records the previous live canteen's values.

| Active art | Source | p05 | Median | p95 | Mean delta | Mean relative contrast |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Serein canteen](bar-serein-hd-clean-v3.png) | v3 | 14.01 → 13.87 | 32.92 → 32.84 | 75.78 → 75.53 | 2.43 → 1.72 | 2.45% → 1.74% |
| [Glass Wash concourse](concourse-glass-wash-hd-clean-v2.png) | v2 | 21.38 → 21.37 | 78.29 → 78.01 | 166.40 → 166.37 | 3.01 → 2.31 | 1.65% → 1.30% |
| [Glass Wash terminal](mission-glass-wash-hd-clean-v2.png) | v1 | 23.08 → 23.16 | 56.30 → 56.22 | 147.94 → 148.09 | 3.05 → 2.26 | 1.96% → 1.43% |
| [Glass Wash market](market-glass-wash-hd-clean-v2.png) | v1 | 22.37 → 22.68 | 58.51 → 58.58 | 158.85 → 159.10 | 2.70 → 2.16 | 1.82% → 1.43% |
| [Anvil concourse](concourse-anvil-hd-clean-v2.png) | v1 | 26.51 → 26.68 | 48.51 → 48.59 | 155.85 → 155.68 | 3.68 → 3.16 | 2.25% → 1.94% |
| [Anvil terminal](mission-anvil-hd-clean-v2.png) | v1 | 12.72 → 12.59 | 32.52 → 32.67 | 109.98 → 109.87 | 3.03 → 2.17 | 2.71% → 1.98% |
| [Anvil market](market-anvil-hd-clean-v2.png) | v1 | 16.17 → 16.01 | 39.87 → 40.02 | 125.94 → 125.69 | 3.93 → 2.45 | 3.12% → 1.85% |

- [Desktop station captures](../../../output/station-art/live/round8/desktop-dock-screens.jpg) · [Serein canteen](../../../output/station-art/live/round8/desktop-serein-bar.png)
- [Pixel 7 landscape station captures](../../../output/station-art/live/round8/pixel7-landscape-dock-screens.jpg) · [Serein canteen](../../../output/station-art/live/round8/pixel7-landscape-serein-bar.png)
- [Build log](../../../output/station-art/live/round8/build.log) · [Node test log](../../../output/station-art/live/round8/npm-test.log) · [Concourse browser report](../../../output/station-art/live/round8/concourse-report.json) · [Cold first-flight download](../../../output/station-art/live/round8/downloads/report.json)

### Round 9 prompts

**Serein canteen**. `art/locations/v7/bar-serein-hd-v2.png` and `art/locations/v7/concourse-serein-hd-clean-v2.png`.

> Edit image 1 in place into the same Serein Colony shift canteen at evening. Image 2 is ONLY the time-of-day and shadow color reference for the view through the existing small window. Keep image 1’s exact original camera, layout, plain communal tables, benches, serving hatch, salt-stained work gear, no lounge furniture, and exactly three seated patrons at the same scale, pose and precise torso centers at x=18%, 47%, 75%. Preserve the edge of the small square window. It shows the dry White Eye basin at late blue hour, deep navy blue clouds, a dusty mauve hint on the horizon, never blue daylight. Replace the bright cream walls with muted warm medium grey plaster panels in navy shadow, with the original weathered burnt orange stripe, and preserve the practical trim. Turn on warm amber ceiling practicals above the tables as the main light source, gently focused pools of light on faces, work surfaces and wood, with warm rims and short believable falloff. The canteen looks used and quiet. Substantially reduce the ambient and wall levels to match the low-key navy Privateer-like mood of the other location rooms. Broad dark grey wall planes, dark slate floor, deep blue shadow under and between the tables. Small lamp faces plus a few restrained warm accents. No bright off-white walls, sunlit patches, haze, gloom that hides the three patrons, signage, readable text, watermarks or UI. Painterly v6 concept art with crisp forms, fully framed 1672 by 941.

**Glass Wash concourse**. `art/locations/v7/concourse-glass-wash-hd-v1.png`.

> Revise this Glass Wash Clinic game backdrop into an unmistakable orbital medical quarantine and wash concourse. Preserve this exact camera and perspective, original broad empty foreground landing pad and its entire outline, and preserve Serein’s curved limb and faint White Eye salt basin clearly visible through the opening. The station is Concord, high limb-side cold-chain transfer and clean-water coupling outside the dusty ascent path. At the REAR edge of the pad, behind the outline, install a clearly visible clinical decontamination arch or pair of nested wash portal frames to the left of the planet view. Segmented ivory ceramic enclosures with muted mint trims, recessed sprayers and two pale mint green plus-shaped medical markers, one on the wall over the wash arch and one on a small side panel. Green cross shapes only without type, logos or numbers. Show a row of calm lit ward observation windows in the left upper bay, with white privacy glass, broad cold mint patches and a couple of faint unoccupied bed-bay partitions. Along the pad edge and wash lane show restrained alternating amber and white quarantine stripe lights with tight halos. Preserve room scale and empty matte charcoal pad; route a few pale insulated mains behind the station architecture. Decon plants, ward glazing and practical strip lamps should read immediately. No pipes obstructing the ward, high-tech neon, people, unnecessary props or spacecraft. Deep navy shadows and moody v6 surfaces, restrained ceramic white and green highlights, clear simple perspective, no grain or bright wall wash, no readable lettering, watermark or UI. Widescreen 1672 by 941.

**Clean repaints**

Image 1 was the source listed in the audit. Image 2 was `concourse-coppercut-hd-clean-v2.png` and supplied the finish.

> Repaint image 1 in place as low-noise v7 location art. Image 2 is a finish reference only. Preserve image 1's exact camera, silhouette, subject positions, perspective, tone and coherent light. Make large matte gouache planes with five to seven subdued hue families, broad continuous shadows, crisp architectural edges, isolated practical highlights and gentle form shading. Reduce surface mottling, scratches, pinpoints, micro seams and speckle. Keep the source's darkest shadows, overall middle tones and highlights. No added objects, filter haze, harsh outlines, readable text, numbers, UI or watermark. Exactly 1672 by 941 widescreen.

- **Serein canteen**. Treat its dark warm-gray walls, muted orange stripe and blue-hour window as calm broad planes. Keep the evening values, small amber practicals with restricted light on tables and faces, and dark navy shadows between benches. Exactly three seated patrons centered on x=18%, 47%, and 75% in their exact same seats and poses. Same no-frills communal mess tables, attached benches, serving hatch, salt-stained workwear rack and small window. No compositional drift or brighter ambiance.
- **Glass Wash concourse**. Keep the precise empty painted pad and framing, Serein's limb and White Eye, the off-white and mint decontamination arches and visible wash heads, the green plus markers, the lit ward glazing and restrained amber-white quarantine lighting. Spaces and marks must stay clear and crisp. No people or craft. Group discreet surface details and keep clear orbital depths.
- **Glass Wash terminal**. Lock the left clean-water supply diagram, right network diagram, single clean process console and central round porthole with coupling and Serein. Preserve simple thin mint icon lines and dark display glass. Keep the white filter housing row, mint insulating clamps and restrained warm light within navy shadow. Quiet broad matte floor, exact framing.
- **Glass Wash market**. Keep sterile Medigel freight and potable water tanks left, pressure exchange skid center and the actual Rán Estuary tanker grounded in the right transfer berth. Lock twin rusty-red tanks, round white core, bridge and low rectangular front housings, colors and position, support pads, shadows. Preserve clinical ivory/mint, navy orbit and Serein’s blue limb, large matte deck surfaces.
- **Anvil concourse**. Keep the full empty pad and its thin pale outline, three repeated silver/slate assembly gantries and slotted mooring jaws beyond it, Callus's pale impact basin and the severe orbital light with amber markers. Exact composition and no people or spacecraft. Calm the moon texture into broad rocky forms without hiding the Hammer Scar.
- **Anvil terminal**. Keep exactly one left alignment-gate display with three simple icons, right linked-network display, single central dark work console and the oblique window to the silver yard frames and Callus with its recognizable pale impact basin. Match navy and slate-blue values, tiny amber worklights and dim blue screen marks. No people or craft.
- **Anvil market**. Keep component stock and harness crates left, large drive-alignment machine center, and real Portunus Switchyard moored right. Lock the teal forward pod with its wide dark glazing, amber rimmed housings, articulated spine, white cylinders, pale blue rectangular container and rear russet block. Keep existing struts and contact shadows, lighting, structural silver rails and Callus limb. Quiet broad slate planes and ordinary dull blue floor.

## Round 8

### Ash Register Vault and Serein Colony

- [Ash Register bar v2](bar-ash-register-hd-v2.png) seats a muster clerk, a courier and a technician under the archive vault ribs, between filing alcoves and along a brass rail.
- [Serein bar v2](bar-serein-hd-v2.png) seats the dispatcher and two crew members on benches at communal tables. The serving hatch and work gear frame a small view of the basin at blue hour.

Both bars use newly generated room layouts. Their patron centers follow the 18%, 47% and 75% hotspot guides. The market scenes retain the actual Hermod Nightjar (`hermod-beta`) at Ash Register and the actual Portunus Crossdock (`portunus-alpha`) at Serein.

The two stations have dedicated dock routing, service hotspots, player ship placement and pad masks. The game uses 1280×720 room WebPs and the build derives 960×540 versions for small displays.

### Clean audit

All six PNG masters are 1672×941. The [full v6 audit](../../../output/station-art/round7/audit.json) includes clipping and the fractions of adjacent pixels with high contrast.

| Active art | Source | p05 | Median | p95 | Mean delta | Mean relative contrast |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Ash Register concourse](concourse-ash-register-hd-clean-v2.png) | v1 | 6.02 → 6.30 | 18.10 → 18.07 | 82.43 → 82.38 | 3.80 → 2.29 | 4.38% → 2.70% |
| [Ash Register bar](bar-ash-register-hd-clean-v2.png) | v2 | 14.00 → 14.07 | 28.43 → 28.35 | 82.84 → 82.79 | 1.92 → 1.74 | 2.05% → 1.78% |
| [Ash Register market](market-ash-register-hd-clean-v2.png) | v1 | 8.44 → 8.66 | 31.65 → 31.72 | 92.97 → 92.91 | 3.44 → 2.86 | 3.65% → 2.69% |
| [Serein concourse](concourse-serein-hd-clean-v2.png) | v1 | 41.77 → 41.48 | 62.35 → 62.15 | 130.26 → 130.42 | 2.86 → 1.26 | 1.81% → 0.82% |
| [Serein bar](bar-serein-hd-clean-v2.png) | v2 | 27.92 → 27.79 | 73.69 → 73.81 | 128.92 → 128.82 | 2.29 → 1.94 | 1.54% → 1.31% |
| [Serein market](market-serein-hd-clean-v2.png) | v1 | 35.42 → 35.19 | 58.66 → 58.79 | 127.42 → 127.33 | 3.01 → 2.06 | 2.13% → 1.42% |

- [Desktop dock screens](../../../output/station-art/live/round7/desktop-dock-screens.jpg) · [Individual PNG paths](../../../output/station-art/live/round7/desktop-screenshots.json)
- [Pixel 7 landscape dock screens](../../../output/station-art/live/round7/pixel7-landscape-dock-screens.jpg) · [Individual PNG paths](../../../output/station-art/live/round7/pixel7-landscape-screenshots.json)
- [Build log](../../../output/station-art/live/round7/build.log) · [Node test log](../../../output/station-art/live/round7/npm-test.log) · [Concourse browser report](../../../output/station-art/live/round7/concourse-report.json) · [Cold first-flight download](../../../output/station-art/live/round7/downloads/report.json)

### First passes for review

Glass Wash Clinic receives clean water and transfers chilled medicine in Concord orbit above Serein. Its ceramic and mint service spaces use insulated mains and sterile couplings, with Serein's limb below the transfer berth. The market shows the Rán Estuary (`ran-alpha`) from the clean-water route.

Anvil Assembly Yard builds civilian freighter frames above Callus. The silver and pale slate-blue gantries repeat along the Hammer Scar trial lane. The market shows the Portunus Switchyard (`portunus-beta`) from Anvil's freight dispatch route.

| Station | Concourse | Mission terminal | Market |
| --- | --- | --- | --- |
| Glass Wash Clinic | [Concourse v1](concourse-glass-wash-hd-v1.png) | [Mission terminal v1](mission-glass-wash-hd-v1.png) | [Market v1](market-glass-wash-hd-v1.png) |
| Anvil Assembly Yard | [Concourse v1](concourse-anvil-hd-v1.png) | [Mission terminal v1](mission-anvil-hd-v1.png) | [Market v1](market-anvil-hd-v1.png) |

Both market bases were staged with actual game hull renders before the lighting and landing-support edits. The v1 plates are in the art review.

### Round 8 prompts

**New bars**

**bar-ash-register**. Generated from the station’s room brief.

> Generate an original 1672 by 941 widescreen environment concept painting for Voidrunner. Place exactly three adult seated patrons with torso centerlines at exactly x=301, 786, 1254 pixels from the left (18, 47, 75 percent); their shoulders around y=545 with distinct dark space between. At 301 an older female muster clerk with practical Concord charcoal uniform and a cup; at 786 a freight courier in a washed dark jacket, seated reading a paper; at 1254 an archive technician leaning on a rail holding a mug. No fourth person or background silhouettes. Interior of the Ash Register Vault archives in cold orbit above Sere. Low curved vault ribs, cream-striped lateral archive drum housings exposed in two niches, dark shelving alcoves full of uniform filing casings, solid charcoal brick-metal and parchment enamel under restrained antique-brass task lights. An old long brass rail across the midground, under it a single line of inset narrow work-and-drink ledges and fixed backless stools, the figures each in a different recess facing the camera at slight angles. The brass rail is flat across the image behind them. Original architecture and silhouette, far wall solid, no panorama or window. Slightly off-center eye-level shot down a paved walkway with the strong rhythm of the overhead vaults. Give the room a clear silhouette and matte tactile materials. Foreground simply empty charcoal walkway, no lanterns, corner table, armchairs, lounge seats or isolated circular tables. Preserve calm shadowed space for upper-left and upper-right user interface. Restrained charcoal, parchment and antique brass, deep indigo-black shadow, painterly low-key v6 Voidrunner art, readable shapes and minimal surface chatter. No readable text, numbers, logos, UI or watermark, no spacecraft. The three patron marks are placement instructions and must never be shown in the finished picture.

**bar-serein**. Generated from the station’s room brief.

> Generate an original 1672 by 941 widescreen game location concept painting for Voidrunner. Place exactly three adult workers with torso centerlines at exactly x=301, 786, 1254 pixels (18, 47, 75 percent) across the frame approximately y=545; separated, clearly visible at sensible scale. Left a woman cold-chain dispatcher in worn off-white field jacket with subdued coral piping, center a salt-basin worker at a bench with dusty navy coveralls, right a medical-lift technician with a thermal jacket and work gloves, seated in a separate place on the next bench. No fourth person, silhouettes or busy background. This is Serein Colony's practical surface mess hall for crews, on the dry White Eye salt basin. Make it feel like a remote utilitarian shift canteen, with two broad parallel rectangular communal dining tables and simple bolted steel benches, receding diagonally at an oblique angle. Foreground a calm open aisle and only the unoccupied ends of the communal tables. In the background, a closed-back serving hatch with dark square recessed opening, a few plain dishes, and a shallow rack with salt-stained work gear, no server visible. One SMALL squat rectangular window near the left behind the serving area shows a strip of chalk salt basin, a low distant mesa and the deep navy blue-hour sky. Large unlettered salt-white wall panels with dull coral trim, rubberized dark navy floor, sparse warm utilitarian ceiling lights. Grounded subdued v6 painterly sci-fi, even dark values and deliberate shapes. Leave calm wall areas above the patrons for the game interface. No right-hand bar counter, no lounge chairs, no coffee or lantern tables, no panoramic window, no lanterns, no stars, no ships, no text, numbers, logos, UI, guides or watermark. x coordinates are invisible staging marks.

**Patron alignment**

The first input for each edit was its own new bar. The second input was that same bar with a temporary placement guide.

> Subtle composition correction of image 1, same camera, structure, lighting, sizes, clothing and furniture. Image 2 is a copy annotated with red guide lines that mark the REQUIRED NEW patron torso center positions. Do not copy any annotations, guides, symbols or lines into the finished painting. At every line there should be one patron's torso and neck aligned ON the line, at x=301, 786 and 1254 of the 1672px original. Exactly three seated adults, same roles, image 1 composition. The three targets are LEFT of their starting positions. Shift each seated adult to center on the respective line, without changing the existing room design.

- **Ash Register**. Shift the woman 60 px left; shift the middle courier about 44 px left; shift the right technician about 53 px left. Keep their respective seats under them. Preserve the vault ribs, brass rail, filing alcoves and dark floor.
- **Serein**. Move the left dispatcher about 42px to the left, the middle worker about 28px to the left, and the right worker about 173px left along the far bench. The right worker is currently under the corner, far from the center. Leave the far right end of the bench empty. Preserve the hatch, plain walls, modest window and floor.

The last Ash Register edit used its own aligned output.

> Precisely reposition the left woman and the brass stool underneath her in the provided new Ash Register Vault game art. She is currently centered around x=347–354. Move her and her stool horizontally LEFT by about 48 pixels so her chest's vertical centerline is x=301 out of 1672 (18% width). She stays seated with same expression, cup, clothes and size. Remove the prior position and fill behind with same brass rail. Keep the two other seated adults at visually 47% and 75%, untouched, with the same props. Exact original dark vaulted architecture, charcoal shades, drum niches, filing alcoves and brass rail uninterrupted. Only move left woman and her seat, no other composition changes. No glyphs, guides, writing, people added, or watermark. Exactly 1672 by 941.

**Clean repaints**

Image 1 was the approved source listed in the audit. Image 2 was `concourse-coppercut-hd-clean-v2.png` and supplied the finish.

> Use image 1 as the exact composition and content. Use image 2 only as the paint finish. Repaint the source as low-noise v7 location art with broad matte gouache color planes, a restrained palette of five to seven hue families, legible crisp structural edges, and gentle shading within large areas. Group and remove scratches, fine seams, grain, mottling and small specular flecks. Match the source's darkest shadows, overall middle tones and highlights. Preserve its camera, perspective, feature placement, practical lights and exactly 1672 by 941 widescreen framing. No filter haze, crude outline, extra people or objects, readable text, numbers, UI or watermark.

- **concourse-ash-register**. Preserve the complete empty landing pad outline, icy thin Sere crescent, original two fixed archive drums with pale muster band and charcoal salvage finish and obsolete inspection frame. Dark indigo space; keep the brass and parchment subdued. Paint the landing pavement and charcoal drum surfaces as broad calm masses. No ships or people.
- **bar-ash-register**. Keep the original exactly three patrons at the same torso and seat positions at x=18%, 47%, 75%. Preserve their individual gestures, reading paper and comfortable separation. Keep the low structural arch ribs, filing alcoves, old brass rail and white bands of the two archive drum niches. Subdue tiny shelf marks while keeping the compartments legible. Preserve the broad shadowed walkway and the room’s charcoal and antique brass palette.
- **market-ash-register**. Preserve charcoal cargo racks left, protected cylindrical archive reader centered in its work cradle, and genuine Hermod Nightjar bonded courier on its existing landing struts at right. Lock the long slim taper, original fins, white upper trim, blue-grey cockpit, landing contacts, scale and livery. Retain the close orbital service bay and amber lamps, inspection track and Sere’s arc in the upper slit. Quiet broad matte floor.
- **concourse-serein**. Keep the empty landing pad's existing ellipse, deck and approach, salt-white low colony and weathered coral trim at left, the pallet elevator, amber beacons and dry near-circular White Eye basin. Broaden the chalk salt surface and navy dusk clouds, keep the low muted mauve horizon and distant mesas. No ships or people; no form changes.
- **bar-serein**. Exactly the same three seated adult workers, poses and their same exact torso centers at x=18%, 47%, 75%. Keep the two rectangular parallel communal tables and straight edges of the benches, closed-back serving hatch, salt-stained work gear, plain coral-white wall panels, small blue-hour window and the amber lamps. Use very sparse folds and broad matte surfaces, no mirrored floor, without shifting any person or piece of furniture.
- **market-serein**. Keep medical pallet cases and insulated pressure cylinders left, grounded refrigeration skid and its fan at center, the exact game Portunus Crossdock at right on its landing supports. Lock the high rimmed bridge, stacked cabins, teal sponsons, cartridge-shaped body and muted copper containers, original compact perspective and contact shadows. Preserve the practical pallet lift and dark blue-hour salt basin sky. Simplify the sky, concrete and large wall surfaces.

**Glass Wash and Anvil first passes**

> Use case: original painterly environment concept painting for a Voidrunner station backdrop, exactly 1672 by 941 widescreen. Grounded Privateer-like v6 art, deep navy or graphite shadows, strongly readable simple forms, believable industrial scale, limited practical light pools, matte materials and calm foreground areas for UI. No text, numbers, logos, signage, embedded game UI, people, unnecessary props, grain, watermarks or extra craft.

**concourse-glass-wash**.

> Glass Wash Clinic, Concord orbital cold-chain and clean-water coupling high above Serein, away from the dusty ascent. Coherent ceramic white and muted celadon mint insulation over navy structures. A sanitary orbital receiving pad with a subtly rounded rectangular painted landing outline, single empty broad pad across the lower third. On the left behind the pad are short stacked aseptic airlocks with two large sterile couplings and very restrained light. On the right are two arc-shaped insulated water mains and substantial closed quick-disconnect housings, openly overlooking Serein's dark curved limb and a faint circular pale White Eye salt basin. One blue rim to the planet, no vivid sky, no surface skyline. Build an original wide asymmetric working platform with a clear unobstructed pad and few columns. No ships, people or equipment on the pad and no craft in the background.

**mission-glass-wash**.

> The clinic's dark water and vaccine dispatch office, a close low ceiling and modular glazed ceramic ivory with muted mint gaskets and deep navy shadow. Use an echeloned row of filter housings to frame a narrow center porthole onto Serein's curve, an orbital flex coupling and dark space. Exactly one distinct dark rectangular abstract upper-left monitor showing thin mint supply coupling symbols, one dark upper-right network display with a few descending linked nodes, and one freestanding broad central console below. The left and right displays and console are clearly separated for interaction. Dense clinical engineering with restrained old-fashioned matte finishes and muted technical lights; space around the active objects. No words, charts, medical crosses, graphic labels, or crew.

**market-glass-wash**.

> An orbital sterile transfer chandlery in the same ceramic-white and muted mint Glass Wash palette, deep blue shadow. A matte anthracite loading floor with broad cross-lines. Left at x=8–31 percent, sealed rectangular Medigel shipping cases and two stout linked potable-water tanks on clean industrial pallets near a bulkhead. Center x=38–59 percent one durable disinfection and pressure exchange pump skid with one big pipe joint beneath a built-in cool work light. Right x=61–98 percent a distinct EMPTY open orbital tanker berth, architecturally huge, with a robust mechanical docking bed, plain dark vacant scenery beyond it, a bank of cool task lamps and the blue edge of Serein in the distance. The right area should have room for a horizontal actual 500px long tanker render inserted later, at y=.45–.72. No imaginary ships in this base. Clinical materials, tiny wafts of vapor only around couplings, no cyan neon, no glossy showroom or floating platform.

**concourse-anvil**.

> Anvil Assembly Yard, Concord civilian freighter series assembly above Callus's pale circular Hammer Scar impact basin. Recessed foreground deck bridge with exactly one broad clear empty trapezoidal landing pad in lower third; a simple off-white outline and minimal amber edge lamps. Beyond the pad, the open assembly line offers a deeply receding diagonal sequence of three immense bare silver and pale slate-blue industrial gantry frames with travelling lifts and open, empty mooring jaws. The rigs repeat their beams and orange alignment pins for the payload trial. Leave them visibly stationary and attached to the yard. Through wide gaps reveal Callus's dark and grey-ochre horizon and its recognizable softly luminous circular impact basin, not a gas giant or atmospheric landscape. The foreground has deep navy shadows with silver rail structure to one side. Visible construction depth and scale. The full view contains no ship, people or machinery on the empty pad and no spacecraft in the background.

**mission-anvil**.

> Anvil's foreman's orbital payload-trial dispatch station. Practical pale slate-blue and Concord-silver plates in dark navy shadow, a few dim amber task lamps. It is an asymmetric elevated engineering booth that looks diagonally down the bare production gantries through a narrow slit at centre; in the distance the circular pale impact basin of Callus sits within its grey-brown cratered limb. At upper left exactly one rectangular dim abstract test-sequence display of three alignment-gate icons, at upper right one separate abstract node-link display for the gantry network, and at lower centre one heavy single work console with a sloping dark face. No readable characters, numbers, grid graphs, people or ship. Let the familiar dual left/right display interaction sit within this original working booth, with angular heavy window slit and realistic industrial scale.

**market-anvil**.

> A civilian freighter outfitting and dispatch yard on a long orbital assembly gantry above Callus. The same deep navy, pale slate-blue and silver hard light materials, black steel floor and short amber safety rails. At far left x=6–30 percent, two stacks of silver frame segments and boxed electronic harnesses on low pallets. At x=37–60 percent, one convincingly large industrial joining and drive-alignment unit installed on a heavy low work cradle with a simple overhead task lamp or stand, separate from the cargo. Right x=62–99 percent a distinct vacant huge right dispatch berth with a dark floor, suspended yard work lamps, physical floor-level mooring jaws and a wide view partly onto the muted Callus limb outside. Clear space for a 500px-wide horizontal freight ship to be composited at y=.41–.73 afterwards. Sturdy modular frames in silvery slate, plain matte deck, restrained practical yellow trim, no decorative runway or glossy sheen. No people or craft in the base and no small fantastical items.

**Market hull lighting**

The first input for each edit was its market base with the game hull composited into the right berth. The second input was the neutral game hull render.

**Glass Wash**.

> Edit image 1 only in the right berth to ground and relight the existing Rán Estuary clean-water tanker from the actual game. Image 2 is the real neutral hull reference. Keep image 1’s exact camera, silhouette, angle, scale and grounded position for the ship, with original paired rust-red cylindrical water tanks, white cylindrical core and circular bulkhead, low bridge, blue glazing and the three flat-fronted rectangular landing housings exactly retained. It is an industrial 120m tanker moored in the vast working berth. Add a couple of broad simple transfer-berth shoes or short landing struts beneath the existing lower hull, deflected soft contact shadows and one squat utility coupling near an aft docking face, grounded into the deck. Apply pale cool overhead fixtures across a few upper planes and dark side shadows, picking up a little muted blue light from Serein. Preserve muted red, white and grey paint. No pedestal, float, new guns or decorative lights. Preserve the existing left sterile pallets and the center pressure exchange skid, open bay structure, lighting, floor and Serein beyond. No extra craft, writing, numbers, UI or watermark. Exactly widescreen 1672 by 941.

**Anvil**.

> Edit image 1 exclusively within the right dispatch berth to ground and relight the existing actual Portunus Switchyard civilian pallet train. Image 2 is the real neutral hull reference. Keep image 1’s exact camera, position, size, angle, silhouette and proportions: the forward low teal pod with wide slanted dark glass and two circular amber-rimmed side housings, the narrow articulated middle spine, the rectangular pale box and blue metal case, white twin cylindrical containers farther aft and the higher russet rear cargo module. No shape substitutions or redesign. Show the real train supported on two or three low dark heavy landing feet or flush rail-clamp shoes that carry real weight on the matte dock floor. Add tight muted contact shadows, lighting from the existing warm overhead fixtures and blue reflected light from Callus on the edges. Enclosed steel in deep shadow and subdued teal metal under practicals. Retain the left pallets and electronics, center drive alignment equipment, silver gantries, safety rails, Callus limb, and original floor pattern exactly. No pedestal, no levitation, no writing, logos, UI, people, additional ship, numbers or watermark. Exactly widescreen 1672 by 941.

## Round 7 review

Ash Register Vault is a Concord records stop in cold orbit above Sere. Its obsolete inspection track links the pale muster drum and the charcoal salvage drum. The rooms use charcoal and parchment finishes, warm task lamps and the blue rim of Sere through the apertures. The market reader handles archive cassettes next to the courier berth.

Serein Colony is a Concord medical-processing port on the sheltered rim of the dry White Eye basin. The open pad and medical loading yard look across the salt flats under a navy blue-hour sky. Salt-white insulated buildings, weathered coral trim and the pallet lift connect the three rooms. The market handles Medigel freight. At both stations, the bar hosts the missions interface.

| Station | Concourse | Bar | Market |
| --- | --- | --- | --- |
| Ash Register Vault | [Concourse v1](concourse-ash-register-hd-v1.png) | [Bar v1](bar-ash-register-hd-v1.png) | [Market v1](market-ash-register-hd-v1.png), Hermod Nightjar (`hermod-beta`) |
| Serein Colony | [Concourse v1](concourse-serein-hd-v1.png) | [Bar v1](bar-serein-hd-v1.png) | [Market v1](market-serein-hd-v1.png), Portunus Crossdock (`portunus-alpha`) |

The market bases were staged with the game’s Hermod and Portunus renders before their grounding and lighting passes. The Hermod flies Ash Register’s records routes, and the Portunus flies Serein’s medical lift to Glass Wash Clinic. The concourses have empty pads. Each bar has three seated patrons for the 18%, 47% and 75% hotspot guides. The Serein market uses the second composition, which shares the concourse’s pallet lift and salt-basin horizon.

### First-pass prompts

> Voidrunner widescreen 16:9 station plate. Painterly v6 space-sim environmental art, coherent large forms, deliberate cold shadows and restrained practical highlights, low visual clutter, matte materials, precise edges, no grain. No baked interface, labels, numbers, readable text, watermarks or logos.

**concourse-ash-register**. References `art/locations/v6/concourse-shepherd-hd-v2.png` and `art/locations/v7/concourse-wardline-hd-v2.png`.

> Ash Register Vault, a cold outer-orbit Concord public records office above pale rocky Sere, near the old Ash Index track. Charcoal steel shell with parchment-painted armor stripes, edges of dim aged amber service light, deep indigo-black space and a thin grey lunar crescent of pale rocky ribs. A severe quiet industrial archive, with recognizable round storage drums and obsolete inspection frames. Create a distinct horizontal cold archive service pier, not a military hangar. The single broad empty matte pad spans the lower 35 percent of the screen and keeps a distinct unlettered landing outline, inclined slightly down for the game ship. Just beyond the pad, two giant horizontal strapped cylindrical archive drums suspended in a fixed external handling rack follow the Ash Index lore: a pale off-white band on one drum for the duplicate muster roll, other charcoal drum for the retired salvage rolls, no writing. An old rectilinear inspection socket and a fading string of amber clearance lamps lead past them into dark space. Put the thin pale crescent of Sere far behind the installation. Keep one open, coherent skyline and console-safe space. No people, spacecraft, or cargo on the landing pad. No spacecraft in the background.

**bar-ash-register**. References `art/locations/v6/mission-shepherd-hd-v1.png` and `art/locations/v7/bar-sidereal-hd-v1.png`.

> Ash Register Vault, a cold outer-orbit Concord public records office above pale rocky Sere, near the old Ash Index track. Charcoal steel shell with parchment-painted armor stripes, edges of dim aged amber service light, deep indigo-black space and a thin grey lunar crescent of pale rocky ribs. A severe quiet industrial archive, with recognizable round storage drums and obsolete inspection frames. A reserved public records waiting lounge with three separate adult patrons. Use the Sidereal image only to lock torso placement at x=18%, 47%, 75%; invent entirely different people and room. Left, an older woman muster clerk in a subdued charcoal uniform with a parchment collar and no marks, at a recessed small check desk. Centre, a tired courier in a faded neutral jacket at a modest freestanding round table, hands near a cup. Right, an applicant in slate civil coat on a small counter stool. Exactly three, no bartender. Matte charcoal steel, parchment enamel service panels, dim amber reading lamps, an abstract filing wall, and a long quiet observation slit to one archive drum and Sere's thin grey crescent. Spacious, official and used. Small objects only. No craft or extra figures.

**market-ash-register**. References `art/locations/v7/market-wardline-hd-v1.png` and `art/locations/v6/concourse-shepherd-hd-v2.png`.

> Ash Register Vault, a cold outer-orbit Concord public records office above pale rocky Sere, near the old Ash Index track. Charcoal steel shell with parchment-painted armor stripes, edges of dim aged amber service light, deep indigo-black space and a thin grey lunar crescent of pale rocky ribs. A severe quiet industrial archive, with recognizable round storage drums and obsolete inspection frames. A bonded archive-supply quay, with deliberately separate game hotspots. At left x=6–32% put sealed parcel and archival electronics crates in tidy charcoal and parchment pallet racks. At centre x=39–61% show a heavy compact cylindrical reader with a cassette-coupling ring in a low work cradle, lit by one amber task lamp. At right x=65–99% provide a generously large isolated flat parked-ship berth around x=68–96%, y=61–76%, with dark continuous charcoal floor floor and muted overhead or side light so a real 440-pixel-wide Hermod courier can be composited later. Wide outboard slit shows a shadowed striped archive drum on its rack and the distant pale limb. Use functional station fixtures specific to the archive, no military scene. The berth is currently empty. No ships or people in this base.

**concourse-serein**. References `art/locations/v7/concourse-crownlight-hd-v2.png` and `art/locations/v6/concourse-boreal-hd-v2.png`.

> Serein Colony, a working Concord medical port on the sheltered White Eye salt-basin rim, on the surface of an actual planet. A wide empty nearly circular dry salt flat under a deep navy and muted mauve blue-hour atmosphere; chalky pale salt, scarps and dusty distant mesas darkened by evening. Low modular salt-white processing stations, understated muted coral service bands, slate concrete, amber doorway pools, sparse cold-chain ascent markers and one practical pallet-lift tower. A civilian medical logistics colony, quiet practical evening light, no ocean, no outer-space window, no fantasy palaces, bright midday, neon or snow. Use first reference for quiet dusk exposure and broad pad, and second only for industrial scale and silhouettes. Invent a distinctive open, ground-level rural medical loading pad on a salt-basin ledge, one single empty broad pad across the lower 35% with an unlettered white outline and a few small amber cold-chain beacons. Beyond its low safety rail, the arc of the almost circular White Eye salt basin sweeps across the middle distance, horizontal dusk clouds and low mesas visible over it. Off the left shoulder are one or two low salt-white prefabricated processing blocks, practical cargo lift mast and muted coral safety trim. Very little around the broad open pad, no spacecraft, no people, no equipment on pad or aircraft in the background.

**bar-serein**. References `art/locations/v7/bar-sidereal-hd-v1.png` and `art/locations/v7/concourse-crownlight-hd-v2.png`.

> Serein Colony, a working Concord medical port on the sheltered White Eye salt-basin rim, on the surface of an actual planet. A wide empty nearly circular dry salt flat under a deep navy and muted mauve blue-hour atmosphere; chalky pale salt, scarps and dusty distant mesas darkened by evening. Low modular salt-white processing stations, understated muted coral service bands, slate concrete, amber doorway pools, sparse cold-chain ascent markers and one practical pallet-lift tower. A civilian medical logistics colony, quiet practical evening light, no ocean, no outer-space window, no fantasy palaces, bright midday, neon or snow. A practical staff canteen with a large flat-cased window across the back overlooking the White Eye salt basin and dim dusty blue hour. Salt-gray prefabricated panels, a restrained coral wall band, warm reading lamps, dark navy workbench floor. Place exactly three separate seated adults, centered at x=18%, x=47%, and x=75% of canvas width. Follow the Sidereal reference only for anchor positions. At left a woman cold-chain dispatcher in slate jacket with a muted coral collar, seated in profile at an individual table. Middle an older medic in dark work clothes and light coat sits at another separate table with a cup. Right a pilot in dark blue coveralls at a low counter facing the viewport. No copied people, portraits, additional figures or bartender. Sparse, quiet, no craft.

**market-serein**. References `art/locations/v7/market-crownlight-hd-v2.png` and `art/locations/v6/concourse-boreal-hd-v2.png`.

> Serein Colony, a working Concord medical port on the sheltered White Eye salt-basin rim, on the surface of an actual planet. A wide empty nearly circular dry salt flat under a deep navy and muted mauve blue-hour atmosphere; chalky pale salt, scarps and dusty distant mesas darkened by evening. Low modular salt-white processing stations, understated muted coral service bands, slate concrete, amber doorway pools, sparse cold-chain ascent markers and one practical pallet-lift tower. A civilian medical logistics colony, quiet practical evening light, no ocean, no outer-space window, no fantasy palaces, bright midday, neon or snow. Working cold-chain dispatch yard under a simple open-sided loading canopy, low-key blue hour. Distinct hotspots: left third x=5–32% strapped sterile medical crates, insulated cold-chain pallets and clean water tanks, ordinary cargo scale. Centre x=39–61% one heavy medical refrigeration and pallet-seal inspection unit with a dim abstract schematic under a single work lamp. Right x=66–99% wide empty open ground-level parking bay, flat matte slate floor around x=69–96%, y=60–77% of image, lit by cool dusk and one warm caution lamp. It will take the actual Portunus carrier after generation. Behind the yard a long horizontal view over the dusty White Eye salt flats, dark mesa silhouettes and muted blue sky, with the low utility lift visible well in the distance. No sea, harbor, vaulted arcade or hangar. No people or craft in this empty base.

**Serein cold-chain yard composition**

Reference `concourse-serein-hd-v1.png`.

> Create a new 1672 by 941 game screen plate for the Serein Colony cold-chain market, same exact surface colony as the reference but a different, closer loading-yard camera at blue hour. The foreground is calm. In the left quarter, bulk salt-white polymer medical shipping cases, a couple of broad insulated cylinders with unmarked coral bands, and equally spaced pallets at a low prefab insulated loading wall. At x about 47 percent sits one weighty floor-mounted refrigeration skid, near frontal view, with two broad matte white insulated end plates, dark recessed fan and one industrial coolant arm under a single task lamp. A practical open pallet elevator stands behind it, to the left of the bay. The rightmost 38 percent is unobstructed matte apron floor, empty space for a 450px-wide ship to be composited later, with discrete existing amber guidance lamps. Maintain enough vertical space for a parked freighter, low quays and no foreground rails. Look from a sheltered low open-air loading court across the dry White Eye salt basin. The open navy evening sky and thin dusty mauve horizon are visible above the facility and across the right, with a chalky curving salt rim and mesas. Serein handles surface medical cargo, with low practical utility buildings, clean muted coral trim, slate concrete, and warm small lamps. Strongly distinguish it from a space hangar or civic city terminal. Keep photographic perspective as restrained painted sci-fi concept art with moody navy values matching the reference, soft warm practicals and matte surfaces. Separate the three horizontal slots and leave usable overlay space below their centers. No people, ships, vehicles, writing, numbers, logos, bright signage, dramatic sun, city skyline, foreground clutter or grain.

**Market lighting and bar placement edits**

**ash-market**. References `output/station-art/round6/market-ash-register-staged.png` and `output/station-art/round6/hermod-beta-neutral.png`.

> Edit Image 1 in place exclusively to ground and relight the existing actual Hermod Nightjar bonded courier within the right-hand berth. Image 2 is a neutral render of the real exact game hull. Keep its long low slim forward wedge pointing right, low swept side fins, blue hull markings and accents, paired small dorsal fins, cockpit and navy proportions. Retain the exact complete silhouette, framing, position and scale of the staged craft. Add two believable small dark load-bearing landing struts beneath the existing belly reaching down to the lot floor with tight contact shadows. Give the ship grounded mass. Warm low-key lamps overhead should catch a couple of broad upper planes, while the sides and underside fall into dark warm-neutral occlusion with a little cold window light, reducing the electric blue saturation. No runway glow, floating, pedestal, display stand, added engine glow or lights on the craft. The entire scene remains the same existing Ash Register Vault archive freight bay, with the original cargo shelves left, drum reader centre and unobstructed slate foreground. Do not edit the bay geometry or anything outside the ship and ground immediately beneath it. No lettering, no symbols, no logos, no people, no additional craft. Full 1672 by 941 frame.

**ash-bar**. Reference `output/station-art/round6/bar-ash-register-base.png`.

> Make a subtle tightly constrained edit to this widescreen image. Keep precisely the same camera, composition, library-like bar, cool archive drum and planet limb, amber lamps, values, furniture and the same three adults and their outfits. Exactly three separated patrons. Move the seated left clerk and her stool, book and writing gesture about 38 pixels to the RIGHT, to put the center of her head and torso on x=301 out of 1672 (18 percent); she still writes and her elbows rest naturally at the bar. Keep middle person on x=786 (47 percent). Keep right person on x=1254 (75 percent). No lines, guides, lettering, added items or people. Everything outside the tiny local left area is identical. 1672 by 941.

**serein-bar**. Reference `output/station-art/round6/bar-serein-base.png`.

> Make a subtle tightly constrained edit to this widescreen image. Same blue-hour salt-basin window, lighting, viewpoint, furniture, warm muted coral colour, and exactly the same three separated patrons. Move only the right-hand person and his stool about 44 pixels to the LEFT so the centre of his head and torso fall at x=1254 of 1672 (75 percent), where he is still naturally supported and turned toward the window. Keep left on x=301 (18 percent) and centre on x=786 (47 percent). The people should remain naturally seated at the same heights and readable as distinct figures. Everything outside the local right-hand area is identical. Do not draw guide lines, numbers, lettering or extra patrons. 1672 by 941.

**serein-market**. References `output/station-art/round6/market-serein-staged.png` and `output/station-art/round6/portunus-alpha-neutral.png`.

> Edit Image 1 only within the right lift berth to ground and relight the existing actual Portunus Crossdock carrier. Image 2 is the real neutral game model. Match the exact hull design, proportions, position and scale in Image 1, conserving the high round aft bridge block and collar windows, chunky stacked white aft cabins, teal paired side sponsons, modular sea-green body, three muted copper central containers and flat facing end. Retain the existing shape and paint boundaries everywhere. Add practical dark retractable freight supports or wide landing feet directly underneath, touching the pavement with tight soft contact shadows and carrying weight, no display stand or pedestal. Match the dark blue sky and let the existing amber industrial light warmly kiss a couple of broad side planes without overlighting. Treat the canopy and frame as painted metal in the shade, not toy plastic. Keep the entire left and middle scene identical, with the medical cargo left, refrigeration skid center, sheltered White Eye salt basin and navy blue-hour sky. Preserve the perspective and flat unobstructed apron. No other ships, vehicles, people, letters, numbers, logos or watermark. Exactly widescreen 1672 by 941.

## Round 6

### Active Wardline Garrison and Crownlight City plates

The six approved backdrops were repainted with simpler matte planes and fewer small marks. A global curve restores each source's black point, midtone and highlights. Wardline retains the mine curtains, green and white lane strobes and Picket Nine beyond the concourse. Its terminal includes the archival Picket Nine inset, and its market uses the Victoria (`blade`). Crownlight keeps the dusk harbour, grounded civic architecture and the Mercury (`talon`) in the customs berth.

Both stations now use dedicated concourse and service art. The game places the live ship on each station's painted landing pad, with a separate fit for phones and pad bounds for ship placement. The market labels reflect the available services. Wardline offers Trade and Equipment, and Crownlight offers Trade. The simplified WebPs are 1280×720. The build derives the compact WebPs.

### Clean audit

All six PNG masters are 1672×941. The [full v6 audit](../../../output/station-art/round6/audit.json) includes clipping and high-contrast pixel fractions.

| Active art | Source | p05 | Median | p95 | Mean delta | Mean relative contrast |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Wardline concourse](concourse-wardline-hd-clean-v2.png) | v2 | 9.95 → 9.80 | 31.52 → 31.66 | 95.81 → 95.73 | 3.26 → 1.56 | 3.28% → 1.57% |
| [Wardline terminal](mission-wardline-hd-clean-v2.png) | v1 | 6.37 → 6.37 | 19.09 → 19.09 | 86.10 → 86.09 | 3.77 → 1.85 | 4.57% → 2.09% |
| [Wardline market](market-wardline-hd-clean-v2.png) | v1 | 9.72 → 9.66 | 35.03 → 35.09 | 103.44 → 103.15 | 3.83 → 1.96 | 3.87% → 1.68% |
| [Crownlight concourse](concourse-crownlight-hd-clean-v2.png) | v2 | 26.69 → 26.67 | 48.03 → 48.32 | 86.63 → 86.65 | 2.90 → 1.74 | 2.46% → 1.38% |
| [Crownlight terminal](mission-crownlight-hd-clean-v2.png) | v2 | 19.37 → 19.40 | 47.30 → 47.46 | 92.63 → 92.58 | 3.51 → 2.01 | 3.06% → 1.72% |
| [Crownlight market](market-crownlight-hd-clean-v2.png) | v2 | 20.59 → 20.44 | 53.53 → 53.64 | 113.83 → 114.05 | 4.30 → 2.61 | 3.19% → 1.94% |

- [Desktop dock screens](../../../output/station-art/live/round6/desktop-dock-screens.jpg) · [Individual PNG paths](../../../output/station-art/live/round6/desktop-screenshots.json)
- [Pixel 7 landscape dock screens](../../../output/station-art/live/round6/pixel7-landscape-dock-screens.jpg) · [Individual PNG paths](../../../output/station-art/live/round6/pixel7-landscape-screenshots.json)
- [Build log](../../../output/station-art/live/round6/build.log) · [Node test log](../../../output/station-art/live/round6/npm-test.log) · [Cold first-flight download](../../../output/station-art/live/round6/downloads/report.json)

### Round 6 prompts

**Clean repaints**

The first reference was the approved plate named in the audit. The second was `concourse-coppercut-hd-clean-v2.png`. Each prompt starts with this shared instruction.

> Edit image 1 in place as a polished clean widescreen game backdrop. Image 2 supplies the finish only: sparse matte gouache planes, low visual noise, hard deliberate edges on structures and no fine surface marks. Preserve the exact framing, subject placements, scale, silhouettes, highlights and deepest shadow values of image 1. Group surfaces into five to seven subdued hue families, broad matte color fields with just enough smooth shading to describe volume. Remove rivet clutter, scratches, grain, mottling and tiny seams. Keep meaningful outlines sharply drawn, actual lamps and windows. No haze, filter look, harsh cartoon outline, added objects, readable text, numbers, logos or watermark. Exactly 16:9.

- **Wardline concourse**. Keep the single empty pad outline, ice-white and navy armoured hangar, small warning-amber threshold trim and broad aperture exactly. Keep the Wardline Minefield clearly readable beyond the pad: distinct small spiked spherical mines in orderly receding curtains on the same fine straight/slack cables, precise paired green and white lane strobes, Vigil's rusty limb and the exact broken Picket Nine wreck silhouette at the right edge, including the separated stern. Make the dark floor and bulkheads calm; keep the fine cable geometry crisp and simplify stars and limb texture. No people or craft on the pad.
- **Wardline terminal**. Keep the dark left mine-curtain plot with its thin green signatures and actual small Picket Nine archive inset, the right network display and one central heavy console, with the same window and lane strobes. Preserve dark navy and ice-white, dim green screens and the sharp room geometry. Unmanned; no other ships.
- **Wardline market**. Keep left cargo racks, central patrol sensor on its heavy working cradle and the actual Victoria grounded on its existing landing gear in the right bay, with weight and contacts. Lock its sharply tapered nose, canopy, tall twin fin shape, twin six-port intakes, swept wings, nationality paint and proportions. Preserve the cold overhead task light, thin green lane accents and vigilance window. Simplify the matte working floor and armor panels.
- **Crownlight concourse**. Keep the single empty pad and painted outline, exact open bayside framing, concrete parapet, blocky terraces, ordinary transit bridge, sea walls, layered blue-hour clouds and restrained amber window and landing lights. Make the sea slate-blue, coherent quiet broads of dusk, and the sky a few broad shaded fields. Preserve deep shadows and ground the practical architecture; no resort look, arches, people or aircraft.
- **Crownlight terminal**. Keep the exact upper-left mission display, upper-right network and one central dispatch console with sparse fine-line schematics, rectilinear window and rail bridge, slate-blue harbour and the same subdued blue-hour shadows and narrow warm light pools. Keep glazing dark. Repaint the concrete, navy panels and floor as large precise planes. No people or craft.
- **Crownlight market**. Keep cargo crates left, the central cargo inspection scanner and real Mercury courier on its existing short struts in the right berth. Lock the pointed white nose, blue-grey canopy, rear fins, twin blue cylindrical engines, stubby swept white wings, orientation, grounded footprint and silhouettes. Preserve the open rectilinear canopy, civic city, muted slate-blue coast and narrow warm practical lights. Crop nothing. Calm sea, city and floor surfaces; no magazine shine, arches, people or extra aircraft.

## Round 5 review

| Plate | Hull | Revision |
| --- | --- | --- |
| [Wardline concourse v2](concourse-wardline-hd-v2.png) | Picket Nine wreck | The garrison opening overlooks cabled mine curtains, green and white lane strobes, Picket Nine and Vigil's limb. Amber trim marks the threshold. |
| [Crownlight concourse v2](concourse-crownlight-hd-v2.png) | None | An empty pad on an open landing terrace at blue hour, with slate-blue water, sea walls, civic towers and transit bridges. |
| [Crownlight mission v2](mission-crownlight-hd-v2.png) | None | Port authority office with an upper-left mission display, an upper-right network display and one central console. The window looks out on the harbour. |
| [Crownlight market v2](market-crownlight-hd-v2.png) | Mercury (`talon`) | Sealed cargo left, inspection equipment centre and the Mercury on its struts in the right berth. The open customs canopy overlooks the harbour. |

Wardline mission v1 and market v1 are approved. The designer approved Wardline concourse v2 and the three Crownlight v2 plates for the round 6 clean pass. All four revisions use the built-in reference-edit workflow.

### Round 5 prompts

**Wardline concourse**

The first input is the v1 hangar with the actual Picket Nine render composited into the opening. The second and third inputs are `lane.png` and `layout.png` from the Wardline flight review under `output/minefield/round3/after/` in its worktree.

> Edit image 1 in place, keeping the Wardline Garrison hangar's exact camera, wide open aperture, navy/ice-white armoured wall geometry and single large empty landing pad. The view outside the aperture must unmistakably be the game's Wardline Minefield. Image 2 is the real flight view and image 3 is the in-game plan. Use them only for the paired green lantern towers and regular mine curtains, never copy labels or cockpit. Show numerous clearly readable small dark worn-metal spherical spiked mines strung at regular intervals on several fine taut catenary cables, in distinct parallel curtains standing to either side of the safe lane. Include a few distinctly spiked nearer mines spaced well beyond the hangar rail then multiple receding strings. Ordered curtains and paired green and cold-white strobes recede in depth into dark space; keep the lane center clean. Lights are small with a restrained halo. Keep the actual derelict minelayer already composited at the right edge of the opening, including its distinctive separate stern and broken midsection silhouette, no glowing engines and no other craft. Planet Vigil's dim rusty limb stays visible behind the wreck. Inside keep the empty clear 3D overlay pad matte, with just a little warning-amber painted trim on the aperture corner armor and warm amber floor-edge fixtures amid cold steel, no clutter or people. Industrial v6 sci-fi concept-art quality, close to the source shadows, no baked interface, labels, letters, numbers, logos or watermark. Exactly widescreen 16:9.

**Crownlight concourse**

Image 1 is Crownlight concourse v1. Image 2 is Meridian Prime concourse v2.

> Use image 1 only as the composition guide, and image 2 only for subdued value and material quality. Rebuild the Crownlight city concourse as a widescreen 16:9 game backdrop. Grounded working coastal civic science fiction, blue hour over Crownlight's own island port. Deep desaturated ink-blue atmosphere, slate and navy steel, concrete and muted pale limestone in shadow, blue-gray sea, a low faint cool horizon and sparse restrained amber windows, lane lights and waterfront lamps. Restrained cinematic low-key exposure and matte values like v6. Keep large dark low-contrast areas for game hotspot labels. The skyline consists of engineered rectangular terraced civic towers, segmented sea walls, rooftop landing platforms, rail viaducts and practical transit bridges. Restrained blocky midrise masses recede along the islands. Completely rebuild the bright ornate skyline and trim with sober civic architecture; no domes, palaces, minarets, pointed spires, ornate arches, lush resort pavilions, luminous turquoise, neon, or bright sky. It is an open coastal planet surface with cloudy sky and water, no outer space, no hangar. Painterly forms, grounded scale, no grain, no baked UI, readable writing, numbers, logos or watermark. Exact one broad, empty slate landing pad in lower third for the player's ship, slightly elevated viewpoint, painted landing ring and discrete amber safety marks. Simple concrete parapet, an open view of the extensive archipelago city skyline entirely behind the pad, sea-wall terraces, ordinary square bridge piers and a few small red or amber beacon lights, under deep dusk blue sky. Preserve the pad footprint, position and perspective of image 1. No people, spacecraft, flying vehicles or equipment on the pad and no craft in the background.

**Crownlight mission**

Inputs are Crownlight mission v1 and Crownlight concourse v2. The revision brief called for a grounded port dispatch office in the approved concourse’s blue-hour palette, with separate upper displays, one central console and a window onto the harbour.

**Crownlight market**

Inputs are Crownlight market v1, Crownlight concourse v2 and the neutral Mercury render. The revision brief called for a coastal customs canopy at blue hour, with sealed cargo left, inspection equipment centre and the Mercury in the right berth.

## Round 4

### Torchline Gasworks and Sidereal Laboratory

All six clean plates use the approved v1 compositions and the Coppercut concourse finish. Torchline keeps the ochre-violet storm bands, amber work lights and red alarms. Sidereal uses fewer, broader blue-violet and muted teal fields in the Veil while retaining the moon, calibration markers and three bar patrons. The markets show the Morrigan (`demon`) at Torchline and the Hestia (`wayfarer`) at Sidereal. A global luminance curve for each repaint matches its own v1 black point, midtone and highlights.

Both ports now resolve their concourse and service art locally. The six simplified WebPs ship at 1280×720 and the build derives 960×540 compact WebPs. Each concourse has its own live-ship pose, pad bounds and lighting. Torchline exposes missions through its dispatch terminal. Sidereal's bar has one interactable regular, and both markets offer Trade.

### Clean audit

All six masters are 1672×941 PNGs. Values use `git show 3a639f1d:scripts/audit_location_art.py`. The [full audit](../../../output/station-art/round4/audit.json) includes clipping and high-contrast pixel fractions.

| Active art | p05 | Median | p95 | Mean delta | Mean relative contrast |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Torchline concourse](concourse-torchline-hd-clean-v2.png) | 1.21 → 1.07 | 12.99 → 13.14 | 96.95 → 96.71 | 3.45 → 1.71 | 4.72% → 2.30% |
| [Torchline mission](mission-torchline-hd-clean-v2.png) | 0.64 → 1.00 | 16.20 → 16.26 | 54.31 → 54.18 | 3.53 → 1.76 | 6.09% → 2.77% |
| [Torchline market](market-torchline-hd-clean-v2.png) | 5.99 → 6.00 | 36.07 → 36.12 | 128.96 → 128.97 | 5.17 → 3.05 | 5.58% → 3.08% |
| [Sidereal concourse](concourse-sidereal-hd-clean-v2.png) | 16.16 → 16.30 | 49.16 → 48.88 | 138.01 → 138.07 | 3.61 → 2.60 | 2.61% → 1.85% |
| [Sidereal bar](bar-sidereal-hd-clean-v2.png) | 25.70 → 25.59 | 64.74 → 64.66 | 119.63 → 119.55 | 3.78 → 2.36 | 2.62% → 1.70% |
| [Sidereal market](market-sidereal-hd-clean-v2.png) | 28.14 → 28.23 | 66.53 → 66.44 | 137.41 → 137.52 | 4.64 → 3.12 | 2.97% → 1.92% |

- [Desktop dock screens](../../../output/station-art/live/round4/desktop-dock-screens.jpg) · [Individual PNG paths](../../../output/station-art/live/round4/desktop-screenshots.json)
- [Pixel 7 landscape dock screens](../../../output/station-art/live/round4/pixel7-landscape-dock-screens.jpg) · [Individual PNG paths](../../../output/station-art/live/round4/pixel7-landscape-screenshots.json)
- [Cold first-flight download](../../../output/station-art/live/round4/downloads/report.json)

### First passes for review

Wardline Garrison stages Concord escorts above Vigil before the civilian handoff. Its deck and dispatch room use navy steel, ice-white armour and green clearance strobes. The mission board plots ordered mine curtains and carries a muted archival rendering of Picket Nine isolated from the actual `wardline-pickets.glb` mesh. The market depicts electronics and medical reserves beside a patrol readiness bay.

Crownlight is a surface port on the main archipelago. Its concourse overlooks a daylight skyline, gardens, bridged water channels and the distant orbital lifts. The dispatch room and cargo arcade use the same limestone and marine-blue materials. The market represents a bonded luxury and passenger transfer area.

| Station | Concourse | Mission terminal | Market |
| --- | --- | --- | --- |
| Wardline Garrison | [Concourse v1](concourse-wardline-hd-v1.png) | [Mission terminal v1](mission-wardline-hd-v1.png), archived Picket Nine | [Market v1](market-wardline-hd-v1.png), Victoria (`blade`) |
| Crownlight City | [Concourse v1](concourse-crownlight-hd-v1.png) | [Mission terminal v1](mission-crownlight-hd-v1.png) | [Market v1](market-crownlight-hd-v1.png), Mercury (`talon`) |

The market compositions use the actual game-model renders as the base for the landing-gear and lighting edits. These were the first review plates for Wardline and Crownlight.

### Round 4 prompts

**Clean repaints**

Each edit used its approved v1 as image 1 and the Coppercut concourse clean v2 as image 2.

> Edit image 1 in place as a polished clean widescreen game backdrop. Image 2 supplies the finish only: sparse matte gouache planes, low visual noise, hard deliberate edges on structures and no fine surface marks. Preserve the exact framing, subject placements, scale, silhouettes, highlights and deepest shadow values of image 1. Group surfaces into a limited palette of five to seven subdued hue families, broad matte color fields with just enough smooth shading to describe volume. Remove rivet clutter, scratches, grain, mottling and tiny seams. Keep a few meaningful outlines, sharply drawn. Keep actual lamps and windows. No haze, filter look, harsh cartoon outline, added objects, readable text, numbers, logos or watermark. Exactly 16:9.

- **Torchline concourse**. Keep a completely empty broad open landing pad with the exact deck perimeter and stripe. Lock the silhouette of the collector booms, large hoses, two flare stacks and red guide lights around the pad. Paint the gas giant's ochre and bruised-violet cloud bands in a few broad flowing value shapes with one or two small distant lightning accents; keep the gasworks recognisable in dark rust and soot. No spacecraft or people.
- **Torchline mission**. Preserve exactly the left tanker schedule, right network diagram, one central console and central window onto violet ochre cloud tops with a small lightning accent and collector boom. Keep the red lamps and a few dim amber diagram lines. Simplify the dark rust and soot without brightening the walls or deleting the two upper screens. Unmanned; no ships.
- **Torchline market**. Keep the pressure tanks and canisters left, compressor on service cradle centre, and the actual scarred red and charcoal Morrigan resting on its skids directly on the floor in the right bay, with weight and contacts. Lock its twin pointed parallel fuselages, narrow center gap, canopy, engines and aft wing silhouette. Calm the storm giant into broad flowing dark ochre and violet bands with one distant lightning accent. Preserve the flare stack and heavy hoses, and simplify the ground, rust and other surfaces. No extra vehicles or people.
- **Sidereal concourse**. Keep the empty landing pad's original oval outline, massive deck edge, broad dark matte floor, masts, white and teal Alloy architecture and simple clean view into the instrument arrays. Preserve the exact camera and perspective. No ships, people or equipment on the pad. Calm the Veil into a few very broad muted blue-indigo and violet sheets, with restrained cool turquoise in one or two folds. Keep the Veil unmistakably blue-violet and retain the softly lit lunar limb and precise receding marker lights. Broad smooth values and no bright saturated ribbons, mottled wisps, or tiny swirls.
- **Sidereal bar**. Keep exactly three separated seated patrons with their original sizes, poses, clothing and exact torso anchor locations: older woman at 18% image width, younger researcher at 47%, pilot at 75%. Keep their tables, subdued lamps, sill, window framing and moon. Simplify the furniture and trim while retaining the quiet lounge. No other people or craft. Calm the Veil into a few very broad muted blue-indigo and violet sheets, with restrained cool turquoise in one or two folds. Keep the Veil unmistakably blue-violet and retain the softly lit lunar limb and precise receding marker lights. Broad smooth values and no bright saturated ribbons, mottled wisps, or tiny swirls.
- **Sidereal market**. Keep sealed electronics on pallets on the left, scientific armillary sensor on its rig in the center, and real Hestia cutter grounded on its existing skids in the right bay. Lock the paired blue engine pods, charcoal canopy, stubby off-white and navy fuselage, muted copper deck block, angles, livery boundaries, scale and proportions. Preserve the placement, the exact floor contacts and soft shadows. Remove small panel lines and wear, simplify matte floor and steel architecture. Calm the Veil into a few very broad muted blue-indigo and violet sheets, with restrained cool turquoise in one or two folds. Keep the Veil unmistakably blue-violet and retain the softly lit lunar limb and precise receding marker lights. Broad smooth values and no bright saturated ribbons, mottled wisps, or tiny swirls.

**First-pass station plates**

> Widescreen 16:9 hand-painted sci-fi location backdrop for Voidrunner. Match the coherent forms, controlled detail, matte surfaces and atmospheric v6 environment-art quality. Tasteful practical lighting, large quiet areas, no visual grain or clutter. No baked interface, writing, numbers, logos or watermark.

**concourse-wardline**. References `art/locations/v6/concourse-gatehouse-twelve-hd-v2.png`, `output/release-qz/minefield-merged.png`.

> Wardline Garrison, secondary-star Concord escort staging in orbit above Vigil, with navy steel and ice-white bulkheads. Disciplined reinforced military geometry, narrow orderly lighting, muted green lane strobes, and a cool blue and green subdued palette against a trace of red evening light from Vigil. Gatehouse is a material and mood reference only. The minefield review is a reference for lane lights and regular mine curtains only; no cockpit or UI. Open launch aperture seen from a broad shadowed tactical-ready deck with one entirely empty landing pad across the lower third, viewed slightly down for the game ship. Place broad stepped armour walls to the sides, modular ice-white blocks, a dark navy steel canopy across the top and a long unmistakable pair of ordered green clearance strobes receding straight out towards the rusty rim of rocky Vigil. The lane is clear. Subdued cold white task lighting, few safety stripes, original architecture, no spacecraft, people or equipment on the pad and no craft in the background.

**mission-wardline**. References `art/locations/v6/mission-gatehouse-twelve-hd-v1.png`, `output/release-qz/minefield-merged.png`.

> Wardline Garrison, secondary-star Concord escort staging in orbit above Vigil, with navy steel and ice-white bulkheads. Disciplined reinforced military geometry, narrow orderly lighting, muted green lane strobes, and a cool blue and green subdued palette against a trace of red evening light from Vigil. Gatehouse is a material and mood reference only. The minefield review is a reference for lane lights and regular mine curtains only; no cockpit or UI. Hard military dispatch room recessed into a blast wall. One broad, flat, front-facing dark tactical monitor upper left around x=12–45%, y=18–47%, clean angular green linework on its left two thirds for orderly parallel mine curtains flanking a swept lane. Leave its lower right third as dark empty screen glass to take a small Picket Nine infrared survey image later. One dim thin-line escort network monitor upper right, one heavy dispatch console at the lower center, and between the displays a narrow observation slit overlooking the straight paired green clearance strobes and Vigil's reddish rim. Strong distinct consoles and very dark navy, cold whites and dim green. No fake aircraft, people, letters or labels.

**market-wardline**. References `art/locations/v6/market-argent-hd-v2.png`, `art/locations/v6/concourse-gatehouse-twelve-hd-v2.png`.

> Wardline Garrison, secondary-star Concord escort staging in orbit above Vigil, with navy steel and ice-white bulkheads. Disciplined reinforced military geometry, narrow orderly lighting, muted green lane strobes, and a cool blue and green subdued palette against a trace of red evening light from Vigil. Gatehouse is a material and mood reference only. The minefield review is a reference for lane lights and regular mine curtains only; no cockpit or UI. An orderly supply apron set in a hardened garrison, open enough for sight of a green-lit outbound lane beyond an upper slit. Left x=7–31% secure sealed electronics and medical reserve crates held in a pale rack or on pallets. Centre x=38–61% one patrol sensor or ordnance inspection unit on a heavy service cradle under a tight work light. Right x=66–98% an empty large separate grey refit bay with a level dark landing floor at about y=65% and cool ceiling work lights, wide enough for a real 440-pixel Victoria combat model added later. Recessed ice-white blast-wall panels, a few restrained practical green lights, matte floor, working military scale and no showroom platform. No ship or people in this base.

**concourse-crownlight**. References `art/locations/simplified/azure-hd-v1.webp`, `art/locations/v6/concourse-meridian-prime-hd-v2.png`.

> Crownlight City, a temperate Concord marine archipelago surface port in warm daylight, specifically an elegant island capital with weathered pale limestone, marine-blue ceramic and glass architectural fins, terraces, bridged water channels and slender pale towers. White cloud layers, deep teal water, distant island ridges and hints of orbital-lift infrastructure as slender separate towers far across the channel. Ground-level aerial perspective, real daylight and shaded interiors with v6 painterly depth. Azure is architectural and lighting inspiration only. One broad entirely empty pad across the lower third on an open landing terrace above a coastal city, viewed slightly downward. Limestone parapet and quiet slate-blue marked deck in the lower view. Across the middle distance reveal a layered vertical skyline of joined white port terraces and narrow towers on inhabited headlands, terraced gardens, pedestrian bridges and inlets that recede into sunlit teal haze. The top third is pale blue atmospheric sky with beautiful bright clouds, no stars, no enclosed hangar. Bright but restrained late-afternoon light with realistic depth and painted sunlit planes, maritime civic identity. No ship, vehicle, people or equipment on the pad, and no aircraft elsewhere.

**mission-crownlight**. References `art/locations/v6/mission-torchwell-hd-v1.png`, `art/locations/simplified/bar-azure-hd-v1.webp`.

> Crownlight City, a temperate Concord marine archipelago surface port in warm daylight, specifically an elegant island capital with weathered pale limestone, marine-blue ceramic and glass architectural fins, terraces, bridged water channels and slender pale towers. White cloud layers, deep teal water, distant island ridges and hints of orbital-lift infrastructure as slender separate towers far across the channel. Ground-level aerial perspective, real daylight and shaded interiors with v6 painterly depth. Azure is architectural and lighting inspiration only. An elegant quiet customs and transfer office beside a civic port promenade, with limestone desk structure, muted blue panel seams, natural diffuse sunlight and darker navy shade under the window. Exactly one rectangular framed abstract passenger-and-luxury-transfer display upper left, with dim simple linked berth symbols, one dim abstract network display upper right, and one freestanding central limestone dispatch console. A wide sunlit inset central window between the displays offers an unambiguous view of Crownlight's island skyline, stepped limestone terraces and white clouds over deep teal water. Dark low-glare monitor glass, no charts or labels. Moderately bright outdoors, quiet soft shade indoors. Unmanned; no ships.

**market-crownlight**. References `art/locations/simplified/market-azure-hd-v1.webp`, `art/locations/v5/market-meridian-prime-hd-v1.png`.

> Crownlight City, a temperate Concord marine archipelago surface port in warm daylight, specifically an elegant island capital with weathered pale limestone, marine-blue ceramic and glass architectural fins, terraces, bridged water channels and slender pale towers. White cloud layers, deep teal water, distant island ridges and hints of orbital-lift infrastructure as slender separate towers far across the channel. Ground-level aerial perspective, real daylight and shaded interiors with v6 painterly depth. Azure is architectural and lighting inspiration only. Real surface trade concourse on a shaded open arcade overlooking the city port, blue sky and water past the arcade, no giant hangar roof. Left third x=5–33% bonded crates of cultured goods and luxury parcel caskets on a low pallet beside limestone arches, orderly airport transfer scale. Centre x=38–59% a brass-and-marine-blue cargo inspection scanner on a heavy bench with a dim abstract schematic. Right x=66–99% a large vacant marked parking apron on the same shaded dark blue-gray floor around y=66%, with reflected cool sky and diagonal light from warm sun, ready for a real 430-pixel-wide Mercury courier. Far beyond the arcade the limestone towers and channels sit under real clouds. Keep the 3 work zones distinct. Worksite, matte floor, no display stand, no people, no ships in this base.

**Wardline hull integration**

> Precisely retouch image 1 in the right-hand Wardline readiness bay. Image 2 is the real Victoria (blade) from the game. Keep the existing composited actual hull at precisely its current scale, angle and location. Preserve its low angular wedge nose, swept wings, six-port paired intake boxes, tall upright wingtip fins, and navy/off-white Concord paint. Add the fighter's own three short practical landing struts visibly joined beneath it and firm contact shadows on the matte bay floor. Cool white overhead task lights on its upper planes, discreet subdued green lane-light bounce below and on the metal behind. The aircraft is parked full-size on the floor. Retain the cargo racks left, sensor equipment centre, view and the entire scene outside the bay. No pedals, showroom, stands, people, letters, logos, numerals or watermark. Exactly same 16:9 framing.

**Crownlight hull integration**

> Precisely retouch the existing Crownlight surface trade arcade composite, image 1, only on the right apron. Image 2 is the real Mercury (talon) game hull. Preserve the actual composited Mercury's exact placement, full-size silhouette, slender tapered white nose, blue-grey canopy, rear fins, twin blue cylindrical engines and stubby swept white wings, same 3/4 angle and scale. Add its own three short, functional integrated landing struts and firm subtle contact shadows. Paint across the actual hull the cool reflected blue from the sea and sky, and a quiet diagonal late-day warm reflected sun highlight from the left arch. The hull is full-size and parked directly on the floor, no display stand. Match v6 environment-art matte materials. Keep the limestone arcade, sky, island capital and bridge, crated goods left, scanner center and apron unobscured. Preserve everything outside the right berth. No text, numbers, logos, watermark, people or extra vehicles. Exact same 16:9 framing.

## Round 3

### Coppercut market and clean plates

[Coppercut market v3](market-coppercut-hd-v3.png) enlarges the Balor (`scrapper`) to fill the right bay, adds short landing struts connected to the ship, and grounds each foot on the floor. The rest of the plate uses the prior art. The Twinlift market uses Victoria (`blade`). The concourse, mission terminal and bar plates contain no ships. Twinlift's concourse and window show an unfinished hull section fixed to the lifts.

For each clean plate, a built-in reference edit used the approved scene and the Coppercut concourse repaint as the finish reference. A luminance-only curve matches the approved source at its fifth, 50th and 95th percentiles. This retains the dark exposure of the accepted v2/v3 images, particularly the Twinlift mission and market, where the rejected v1 was much brighter.

### Clean audit

All plates are 1672×941 PNGs. Values use the original v6 audit from `git show 3a639f1d:scripts/audit_location_art.py`. The [full audit](../../../output/station-art/round3/audit.json) also includes the original v1 values, clipping fractions and high-contrast pixel fractions.

| Clean plate | Tone reference | p05 | Median | p95 | Mean delta | Mean relative contrast |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Twinlift concourse](concourse-twinlift-hd-clean-v2.png) | v2 | 8.23 → 8.09 | 22.57 → 22.80 | 87.83 → 87.76 | 4.04 → 2.09 | 4.81% → 2.52% |
| [Twinlift mission](mission-twinlift-hd-clean-v2.png) | v2 | 1.79 → 1.86 | 16.29 → 16.30 | 63.90 → 64.04 | 2.98 → 1.68 | 4.97% → 2.86% |
| [Twinlift market](market-twinlift-hd-clean-v2.png) | v2 | 6.86 → 6.65 | 20.06 → 20.00 | 64.55 → 64.45 | 2.80 → 1.95 | 3.53% → 2.42% |
| [Coppercut concourse](concourse-coppercut-hd-clean-v2.png) | v1 | 8.06 → 7.94 | 29.14 → 29.50 | 92.30 → 92.23 | 5.61 → 2.47 | 6.41% → 2.68% |
| [Coppercut bar](bar-coppercut-hd-clean-v2.png) | v2 | 3.42 → 3.79 | 21.28 → 21.34 | 66.25 → 66.38 | 4.75 → 2.23 | 6.63% → 3.13% |
| [Coppercut market](market-coppercut-hd-clean-v2.png) | v3 | 7.06 → 7.00 | 26.72 → 26.72 | 80.45 → 80.49 | 4.06 → 2.33 | 5.07% → 2.71% |

### Runtime delivery

The six clean PNGs map to the 1280×720 WebPs in `art/locations/simplified/`. The existing packaging step derives 960×540 compact WebPs. Both station IDs resolve to their own concourse and service art. The concourse pose, pad bounds and light rig are calibrated per station, and room controls use anchors on the painted features. The game keeps its existing service availability, including Coppercut's trade-only market. The service worker fetches and caches these docks on demand.

- [Desktop dock screens](../../../output/station-art/live/desktop-dock-screens.jpg) · [Individual PNG paths](../../../output/station-art/live/desktop-screenshots.json)
- [Pixel 7 landscape dock screens](../../../output/station-art/live/pixel7-landscape-dock-screens.jpg) · [Individual PNG paths](../../../output/station-art/live/pixel7-landscape-screenshots.json)
- [Cold first-flight download](../../../output/station-art/live/downloads/report.json)

### First passes for review

| Station | Concourse | Social room | Market |
| --- | --- | --- | --- |
| Torchline Gasworks | [Concourse v1](concourse-torchline-hd-v1.png) | [Mission terminal v1](mission-torchline-hd-v1.png) | [Market v1](market-torchline-hd-v1.png), Morrigan (`demon`) |
| Sidereal Laboratory | [Concourse v1](concourse-sidereal-hd-v1.png) | [Bar v1](bar-sidereal-hd-v1.png) | [Market v1](market-sidereal-hd-v1.png), Hestia (`wayfarer`) |

The market hulls were composited from the game's GLB renders before the landing-strut and lighting edits. The scene sets are v1 review art. Torchline draws on the nearby Thunderhead cloud palette and Sidereal on Nacre's Alliance architecture and the Veil's ion sheets.

### Round 3 prompts

**Coppercut market v3**

> Precisely revise the right bay of image 1, the Coppercut Quarry market. Image 2 is the real Balor game hull; preserve its shape and details. Remove every display pedestal, maintenance stand, loose support and raised display platform under the aircraft. A full-size working Balor pirate fighter now fills nearly the full 465-pixel width of this bay, from about x=1170 to x=1628 on a 1672px-wide canvas. It is parked low on its own short rugged under-fuselage landing struts or integrated skids with firmly grounded feet on the continuous lot floor around image y=606. Match the size to a fighter flown by a person, with grounded weight, contact shadows directly beneath every landing foot, warm amber light on the upper charcoal and muted red planes from the existing two lights. Keep the four long forward guns, twin engine booms, wedge canopy and paint faithful. The ship is a functional vehicle parked at the quarry, no display stand. Keep the ore and tanks left, drill and schematic center, window, scenery, overall atmosphere, and everything outside the right bay exactly where they are. Matte painterly widescreen 16:9 sci-fi station backdrop. No people, readable text, numbers, watermark or logo.

**Clean repaints**

Shared setup, followed by the entry for each screen.

> Repaint image 1 for a clean widescreen game backdrop. Image 2 is the approved finish reference only: match its simplified matte gouache with a few large, calm color fields and crisp structural outlines. Preserve image 1's exact camera, silhouette, subject positions, perspective, and darkness. Use only five to seven subdued hue families from image 1, reserve amber highlights for lamps and their direct pools. Preserve the deepest near-black areas, and the original brightness of the highlights. Simplify tiny rivets, scratches, grain, mottling, clutter, texture, busy seams and excess tiny highlights. Allow restrained controlled form shading within each plane. Hard geometry, no blurry haze, no noise, no faceted low-poly look. No readable text, numbers, logos or watermark. Exact 16:9.

- **Twinlift concourse**. The same huge navy and cream open pier assembly: frame both towers and the unfinished rib section between them. Preserve the two amber work beams and the exact boundary of the single completely empty dark landing pad across the lower third. Reduce scaffold density while preserving the engineering. No craft, people or equipment on the pad.
- **Twinlift mission**. Preserve the upper-left mission schematic, upper-right network and one central console exactly with the panes dark and symbols dim, plus the same small cradle window and navy framing. Screens are dark flat fields with a few muted wireframe lines. Leave the room unmanned.
- **Twinlift market**. Keep the same left cargo pallets and hoist, central drive on its cradle and the exact Victoria on the right, with its tapered nose, upward fins, paired six-port intakes, and dark navy, white panel boundaries, at the same scale and position. Simplify surfaces only. Keep the angles and supports under the ship. Keep the matte quiet empty floor and charcoal sky.
- **Coppercut bar**. Keep exactly three separated seated patrons at the precise x positions of the input: left figure center x=18%, middle x=47%, right x=75%. Preserve the silhouettes, posture, seating and facing of each patron. Preserve the ore-cart table, amber lanterns, dark quarry window and the iron bar. Simplify the rock to a few large planes with teal and copper mineral accents, and simplify the figures' clothing and all bar surfaces. No extra people.
- **Coppercut market**. Keep ore sacks and gas tanks left, center salvage drill, and the full-size clearly recognisable angular charcoal-and-red Balor parked on its own short skids on the right bay's continuous floor. Lock hull geometry, size, individual long gun barrels, twin engines, wing and canopy outlines exactly. No pedestals, separate stands or lifting platforms. Preserve all contact points, weighted dark shadows and amber bay light, with calm painted surfaces. Preserve the original quarry view.

**First-pass station plates**

> Classic space-sim docking backdrop, widescreen 16:9. Hand-painted cinematic v6-like industrial concept art, coherent large forms and clean edges, substantial quiet dark areas, controlled detail, matte surfaces, no noise or grain, no readable text, numbers, logos or watermark. Artwork only; no interface or HUD.

**concourse-torchline**. References `art/locations/v6/concourse-torchwell-hd-v2.png`, `assets/textures/locations/thunderhead-sea.webp`.

> Torchline Gasworks, pirate-held High Draw orbital staging high above a giant's storm bands. Ochre and bruised-violet cloud bands, like the supplied cloud texture, flare-lit rust and soot-black iron, small red pirate lamps. Collector booms and thick tanker hoses operate from orbit above the lightning-lit weather. One wide completely clear landing pad on a projecting open gantry platform fills the lower 34% of the frame from about x=12% to 90%, low camera looking a little downward, shadowed charcoal deck with subtle unlettered landing edge stripes. Lower distant view shows the planet's enormous shadowed ochre and violet cloud tops and curved horizon. Place two collector booms, flex hose spools and a pair of flaring stacks at the pad edges and behind it, with a mostly empty dark sky above. Small flame scale. Station lighting is amber and red, dimly lit top faces and quiet clear space for the live ship. No ships, people or equipment on the pad and no spacecraft in the background.

**mission-torchline**. References `art/locations/v6/mission-torchwell-hd-v1.png`, `assets/textures/locations/thunderhead-sea.webp`.

> Torchline Gasworks, pirate-held High Draw orbital staging high above a giant's storm bands. Ochre and bruised-violet cloud bands, like the supplied cloud texture, flare-lit rust and soot-black iron, small red pirate lamps. Collector booms and thick tanker hoses operate from orbit above the lightning-lit weather. Grimy underlit dispatch room with one large framed dim abstract tanker-schedule display upper left (a few dark amber symbols and hose berth tracks, no chart or labels), one framed dim network node display upper right, one sturdy central dispatch console below and in front of one viewport. The window shows violet ochre cloud tops with a single far lightning flash and silhouette of a collector strut. Rust, soot on wall edges, red lamps and thin warm practical highlights. Unmanned; no ships.

**market-torchline**. References `art/locations/v6/concourse-torchwell-hd-v2.png`, `art/locations/v6/market-cinder-hd-v2.png`, `assets/textures/locations/thunderhead-sea.webp`.

> Torchline Gasworks, pirate-held High Draw orbital staging high above a giant's storm bands. Ochre and bruised-violet cloud bands, like the supplied cloud texture, flare-lit rust and soot-black iron, small red pirate lamps. Collector booms and thick tanker hoses operate from orbit above the lightning-lit weather. A working gasworks supply market with three very clearly separated areas. Left x=8–32%, squat worn pressure tanks and sealed gas canisters on a wall manifold and heavy racks. Center x=39–62%, one large salvaged compressor on a service cradle, under a narrow practical work lamp. Right x=66–99%, large open-front hangar bay and unobstructed flat metal parking floor between x=70% and 97% near y=65%, broad dark back wall and two dim amber roof lights. The bay is empty in this background so the real game-model Morrigan can be inserted later. Lower foreground matte; window or open superstructure shows the giant's curved cloud horizon above and behind stations. No ships or people.

**concourse-sidereal**. References `art/locations/v6/concourse-nacre-hd-v2.png`, `output/release-qz/veil-merged.png`.

> Sidereal Laboratory, an Alliance calibration station on a high moon approach just outside a drift-test line. The precise restrained Alliance architecture follows Nacre's elegant pale paneling, navy and muted teal structural trim, polished instruments, broad windows with blue-violet and muted cyan ion sheets in the dark sky (from the Veil screenshot palette only). Tiny magnetic marker lights recede in a straight line. An open orbital calibration deck, observed slightly from above, with one generous broad dark matte landing pad across the lower third, wide enough for a live hull. White unlettered pad edges, comfortable empty foreground, sparse slim instrument masts around the perimeter and blue-white marker lights receding toward the blue-violet Veil with a perspective vanishing point. Climate is cool, calm, high contrast with restrained teal accents and nebula luminance. Optionally a small lunar limb well beneath the platform. No ships, no people, no equipment on the pad.

**bar-sidereal**. References `art/locations/v5/bar-nacre-hd-v1.png`, `art/locations/v7/bar-coppercut-hd-v2.png`, `output/release-qz/veil-merged.png`.

> Sidereal Laboratory, an Alliance calibration station on a high moon approach just outside a drift-test line. The precise restrained Alliance architecture follows Nacre's elegant pale paneling, navy and muted teal structural trim, polished instruments, broad windows with blue-violet and muted cyan ion sheets in the dark sky (from the Veil screenshot palette only). Tiny magnetic marker lights recede in a straight line. An understated researchers' and pilots' lounge, with a broad observation window onto the luminous blue-violet Veil and the tiny magnetic marker lights, quiet ivory and teal panels, simple tables and subtle warm reading lamps. Use the Coppercut image only to lock character placement. Exactly three separate seated adult patrons centered at x=18%, 47%, and 75% of the total image width, each clearly separated by empty space. Left researcher at a small table, middle researcher alone at a freestanding cafe table, right pilot on a stool beside a low counter. No other figures, no portraits or reflections of people, no bartender or spacecraft. Shadows and low-key practical lights like Nacre.

**market-sidereal**. References `art/locations/v5/market-nacre-hd-v1.png`, `output/release-qz/veil-merged.png`.

> Sidereal Laboratory, an Alliance calibration station on a high moon approach just outside a drift-test line. The precise restrained Alliance architecture follows Nacre's elegant pale paneling, navy and muted teal structural trim, polished instruments, broad windows with blue-violet and muted cyan ion sheets in the dark sky (from the Veil screenshot palette only). Tiny magnetic marker lights recede in a straight line. Quiet working science supply bay, painterly and low-key. Three clearly spaced destinations at workstation scale. Left at x=8–30%: neat sealed electronics crates on low white metal pallets, backed by an orderly teal panel. Centre x=39–60%: one distinctive armillary sensor head or directional scientific instrument on an industrial service jig with a dim abstract schematic. Right x=65–99%: large clean maintenance berth with a flat matte floor and two diffuse cool overhead lamps, enough space for a 430-pixel-wide real game Hestia to land near y=64% on this 1672px-wide frame. The berth is currently empty for later compositing. Panoramic window above looks out on softly glowing ion sheets and a narrow row of marker lights. No people or ships.

**Torchline hull integration**

> Precisely retouch the existing Torchline gasworks market composite, image 1. Image 2 is the real game-model Morrigan (demon) hull for identity. The actual composited ship already sits in the right bay of image 1. Keep the two distinct pointed parallel fuselages, narrow center gap, broad dark rear faces, swept aft fins and scarred red/charcoal livery. Retain the exact 3/4 camera angle, size, outlines and position. Add short mechanical landing legs visibly joined to the underside so the full-size aircraft rests directly on the flat marked bay floor, with close contact shadows. Paint restrained amber illumination on the hull's upper planes and warm practical bounce, blue-violet reflected near the dark canopy. Use v6 station-art painterly texture and plausible grounded scale. No stand, platform, extra ships or people. Keep all cargo left, compressor centre, bay geometry, clouds, and everything outside the right bay unchanged. No text, signs, numbers, logos or watermark. Exactly the same widescreen framing.

**Sidereal hull integration**

> Precisely retouch image 1, the Sidereal science bay composite. Image 2 is the real Hestia (wayfarer) utility cutter model. Keep the existing actual game hull in the right berth with the exact camera, silhouette, stubby off-white and navy fuselage, paired blue engine pods to the rear, dark cockpit, proportions and small muted copper deck block. Never invent extra hull parts. Add two or three short, visible low landing skids or functional struts under the hull, integrated into it and resting firmly on the bay floor. Cool soft overhead light on the top planes, a little adjacent teal and violet bounce, and floor contact shadows integrate the hull; keep design color. Keep all cargo left, sensor equipment centre, canopy view, bay architecture, and everything outside the right berth unchanged. Worksite scale, grounded, no pedestal, extra aircraft, people, letters, labels, numbers, watermark or logo. Same widescreen framing and painterly v6 ambient depth.

**Sidereal patron placement and clothing**

> Precisely revise only the three patrons and their immediate seats in this Sidereal science lounge. Keep the beautiful room, wide Veil window, moon, marker lights, layout, furnishings and subdued exposure. Move the entire left patron and chair about 40 pixels right on 1672px width so their shoulder/torso center is at x=301 (18%); rejoin their pose to the existing table. Redesign them as an older woman scientist wearing a practical uncluttered ivory and gray utility jacket with muted teal trim and no badge, seated in profile. The middle patron remains centered at x=786 (47%); redesign them as a younger seated male researcher in a teal-gray lab work jacket with short uncovered hair. The right patron is a seated pilot, center x=1254 (75%), facing left and away in the same posture, wearing navy flight coveralls. Exactly three adults, consistently scaled, clearly separated. Keep the same warm reading lights and calm atmosphere. No caption, labels, letters, badges, watermark, extra figures or ships. Widescreen 16:9.

## Round 2 plates

| Plate | Game hull | Visual check |
| --- | --- | --- |
| [Twinlift concourse](concourse-twinlift-hd-v2.png) | None | One empty landing pad on an open pier. The lifts hold a fixed unfinished hull section beyond the pad. |
| [Twinlift mission terminal](mission-twinlift-hd-v2.png) | None | Dim crane-and-berth schematic upper left, dim network upper right, one dispatch console, and the same unfinished assembly through the window. |
| [Twinlift market](market-twinlift-hd-v2.png) | Victoria (`blade`) | Palletized parts beneath the left hoist, full-size drive on a work cradle at centre, and the Victoria in the right-hand refit bay. |
| [Coppercut bar](bar-coppercut-hd-v2.png) | None | Three separate seated patrons. Guide lines at 18%, 47%, and 75% cross their bodies. |
| [Coppercut market](market-coppercut-hd-v2.png) | Balor (`scrapper`) | Original commodity and equipment areas with a relit Balor in the right bay. |
| [Coppercut concourse clean repaint](concourse-coppercut-hd-clean-v2.png) | None | Flat rock planes and simplified deck seams, with the original trusses, stairs, landing pad and dark quarry opening retained. |

The art uses built-in image generation in reference-edit mode. Both markets began from staged game-hull composites. The final figures use the bay-lit GLB renders with their original proportions and alpha outlines. A localized transfer of broad illumination from the third edit put the ship and its surroundings under the same light while retaining the rendered contours. Coppercut also uses the original v1 pixels outside the bay. The source renders, guides and finishing scripts are in [output/station-art](../../../output/station-art/).

## Coppercut clean repaint

The retained image edit groups rock and steel into large matte planes. A global luminance curve matches the v1 shadow, middle and highlight anchors without smoothing the image. The repaint simplifies the foreground drainage channels to seams and reduces the star field to a few points.

Measured with `git show 3a639f1d:scripts/audit_location_art.py`. The two clipping columns count pixels with luminance below 8 or above 247 on a 0–255 scale.

| Plate | p05 | Median | p95 | Shadow clip | Highlight clip | Mean delta | Delta > 48 | Mean relative contrast | Relative contrast > 25% |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Approved v1 | 8.1 | 29.1 | 92.3 | 4.89% | 0.001% | 5.61 | 0.72% | 6.41% | 4.47% |
| Clean v2 | 7.9 | 29.5 | 92.2 | 5.65% | 0.010% | 2.47 | 0.57% | 2.68% | 1.89% |

## Round 1 references

- Twinlift concourse used `v6/concourse-argent-hd-v2.png` and inherited too much of its hangar architecture.
- Twinlift mission used `v6/mission-torchwell-hd-v1.png`. The result had pale bulkheads and bright chart-like displays.
- Twinlift market used `v6/market-argent-hd-v2.png`. The result read as a bright showroom with a glossy floor and invented fighter.
- Coppercut concourse used `v6/concourse-cinder-hd-v2.png` and was approved as-is. The earlier deterministic `concourse-coppercut-hd-clean.png` was rejected for raised shadows, mottled rock and softened trusses.
- Coppercut bar used `v6/bar-cinder-hd-v2.png`. The patrons landed near 13%, 52% and 86%.
- Coppercut market used `v6/market-cinder-hd-v2.png`. Its layout and mood were approved for the Balor refit.

## Round 2 prompts

### Twinlift concourse

Input was the approved Coppercut concourse, for lighting and pad proportions only.

> Create a new widescreen 16:9 backdrop painting for Twinlift Drydock, a Concord naval orbital shipyard. Image 1 is only a guide to the depth of shadows, controlled accent lighting and very broad empty landing-pad footprint across the bottom third. Invent completely different architecture from the reference: the camera is on an open-sided exposed pier over deep space with no ceiling or enclosing hangar walls. Dark navy steel deck, muted off-white painted edges, low safety rail, restrained yellow-black hazard bands. One uninterrupted matte navy steel landing pad across the lower third, centered, generously wide, seen from modest height, entirely clear for the game ship. Across a large gap behind the pad, two towering vertical ship lifts left and right of center hold a huge unfinished section of warship hull under construction, exposed ribs and interrupted navy and off-white armor plates, fixed in its gantry. The structure reads as an unfinished bay assembly, with scaffold obscuring the ends and no complete spacecraft silhouette, cockpit, wings or flying ship. Broad panoramic space between sparsely lit towers. Low-key amber sodium work lamps send two cones across the exposed ribs, deep shadows, indigo void, sparse stars. Restrained hand-painted industrial science-fiction concept art with large coherent forms and readable edges, matte surfaces, no noise or grain, no people, no readable writing, letters, numerals, logos, or watermark. One landing pad only.

### Twinlift mission terminal

Inputs were Twinlift mission v1, Torchwell mission v1, and Twinlift concourse v2 in that order.

> Repaint image 1, the Concord naval drydock mission terminal, as a quiet, very low-key dispatch office. Keep its three hotspot locations: one large dark mission display in the upper left, one dark network display in the upper right, one freestanding central dispatch console below and in front of a single observation window. Use image 2 only for its shadow level and the fine low-intensity lighting of its charcoal screens. Use image 3 only for the precise scene visible through the observation window: two open-space lift towers, navy/white plated ribs in their fixed refit cradle and warm amber work lights across the gap. Show a framed view of the same stationary unfinished construction, with no identifiable complete spacecraft. Interior is dark matte navy steel, very subdued off-white structural trim and a few small amber practical lights. Display artwork is a sparse dim schematic top view of crane hooks and berth footprints on the left, faint network node links on the right, and an understated fine-line berth outline on the central console. They are almost-black glass with fine muted ochre and slate lines. No infographic bars or graphs, logos, numerals, letters, readable writing or watermark. Leave the room unmanned. Coherent soft work-light reflections, quiet dark corners, legible forms, no noise or grain, restrained painterly industrial science-fiction concept art, widescreen 16:9.

### Twinlift market

The starting edit used `market-twinlift-composite.png` and Coppercut market v1.

> Rebuild image 1 as a new low-key Concord naval yard chandlery painting in widescreen 16:9. Preserve only the exact composited real Victoria fighter in its right third, including angle, outline, navy and off-white livery, swept wings, low wedge nose, twin-box intakes and upright wingtip fins. Treat image 2 as lighting and worksite-scale reference only. Transform all surrounding architecture into a very dark open-backed navy steel industrial worksite with broad shadowed beams, matte near-black scuffed decking, stencilless off-white livery strips, restrained yellow-black hazard bands and warm sodium work light. Across the image show three clearly spaced destinations at a believable scale: left third squat sturdy machine-part and electronics crates on pallets under a compact working gantry hoist; center third a large stripped naval drive supported in a low heavy steel service cradle under one targeted work lamp, approximately a third of the fighter's length; right third the existing Victoria hull supported at its existing height by a broad dark refit cradle and enclosed on its rear edge by service gantries and scaffold under orange work floodlights, navy hull visible by warm and cool bounce. Yard darkness beyond. Ground the fighter with realistic contacts and shadow. Maintain wide quiet negative space on the lower foreground matte deck and the three clear silhouettes. Deep dark color and modest work lights, sparse coherent industrial detail, hand-painted sci-fi environment art, no glossy floor or showroom architecture, no writing or watermark, no people, one real fighter only.

The next edit made a clear bay for the original Victoria render.

> Precisely edit only the right-third refit bay of image 1. Remove the Victoria fighter from the open cradle so the actual game render can be laid over it. Fill its silhouette with the same nearly black bay interior, scaffold and stairs already behind it and retain the whole ground-mounted refit cradle and the angled clamps at both ends. At most add two low dark support saddles on top of the cradle beneath the original fighter's midsection. Leave some empty volume above the cradle for a 450 pixel wide hull in exactly the same position. Preserve the reference image composition, image lighting and colors, floor, cargo and drive, geometry and framing exactly. The bay is empty. Widescreen, no writing or watermark.

The final edit lit the reinserted render and the supporting cradle.

> Local lighting-only edit of image 1 in the right bay of the Concord chandlery. Preserve the existing actual Victoria ship from the input pixel for pixel in its geometry and painted panels, preserving every intake port and existing canopy and fin angle. Do not redraw, rotate or change anything in the silhouette. Use a little soft warm reflected floodlight on its upper blue and white planes, tie its grayer ambient fill to the navy framing, and ground it onto the two existing dark metal saddles with low-key contact shadows. Preserve all shapes and positions in the rest of the plate. Dim atmospheric shadows. Absolutely no new elements or text. Same exact widescreen framing.

### Coppercut bar

Inputs were `bar-coppercut-guide.png` and Coppercut bar v1.

> Repair image 1 in place as an exact widescreen layout-controlled background edit. Image 2 is the uncut reference for the rock-carved Coppercut miners' bar, mood, surface color and architecture only. Keep the three figures WHERE THEY ALREADY ARE IN IMAGE 1. Lock their centerlines at 18%, 47%, and 75% of total canvas width, from left to right, using the head and torso as anchors. Preserve their size and facing and preserve all other framing. Paint clean continuity behind and around them wherever the rough rectangular pasted strips and discontinuities appear: reconnect the rock wall, recessed quarry window casing, continuous long salvaged iron counter, stool and ore-cart tables, and floor tile diagonals. In particular heal the horizontal smear at left, the patch beside the center patron, and vertical cuts across the bar counter and floor at right. Exactly three clearly separated seated patrons; the right hand end of the bar is empty. Retain the detailed dark matte teal-veined rock, copper lamps and muted red doorway lamps, two dim abstract geometric wall panels, and quarry terraces. Matte low-key painted concept art. No readable text, numbers, logos or watermark, no bartender or additional people. Exact widescreen 16:9 full composition.

### Coppercut market

The first edit used `market-coppercut-composite.png` and the neutral Balor render.

> Precisely retouch image 1, the Coppercut Quarry market plate, in place. Image 2 is the actual game-model Balor identity reference. Keep the composited Balor in image 1 at the same scale, angle, pixel position and exact silhouette. Keep its wing outlines, four slender forward guns, canopy and twin engine booms. It is the only ship. Adjust only its bay for integration: cast coherent muted amber light on the upper planes, preserve the charcoal with subdued red livery, darken any bright red that reads as emissive, add short low cradle supports beneath the fuselage and a softly edged floor contact shadow aligned to the bay lamps. Carry the gritty industrial dark mood through matte materials and crisp silhouettes without adding grain. Preserve image 1 outside the bay, its composition, low-key exposure, details and quarry view. Ore sacks and cylindrical tanks left, salvaged drill unit at center, Balor in right bay. Zero writing, logos, watermarks or people. Widescreen 16:9.

The next edit cleared the bay interior for the original Balor render.

> A localized restoration edit of image 1, the Coppercut Quarry market. In the right-hand gantry opening, remove only the red fighter's body, wings and guns. Retain the three supporting steel stands and soft floor contact shadows, the wall as a dark matte steel bay back wall, and the subtle warm illumination from the two existing amber overhead strips. The bay should be ready for the exact game-model cutout to be added at the same spot. Retain the bay opening's exact dimensions, exact frame position, floor, walls, quarry and every object outside the opening. Use the same overall dark exposure and painterly style. No spacecraft anywhere in this intermediate background, no text, logo, or watermark. Exactly the same widescreen framing as the reference.

The final edit lit the reinserted render and the supporting stands.

> Local lighting-only edit of image 1 in the right bay of the Coppercut market. Preserve the actual game-model Balor exactly as composited in the input, including its angular charcoal canopy, size, orientation, each of its existing gun barrels, fin shape, red wing patterns and engine booms. Keep all outlines and adjust the materials only through subtle warmer illumination from the two existing bay lamps. Tone down uniform red where needed, give existing supports convincing contact shading and let a little amber bounce reveal the dark canopy and central fuselage. Leave every feature and pixel outside the immediate ship and supports as in the input. No new elements, writing or graphics. Same exact widescreen framing.

### Coppercut concourse clean repaint

All three edits used Coppercut concourse v1. The first was too orange and geometric, and the second retained too much contrast in the small edges. The third provided the final repaint.

1. Repaint image 1 as a polished widescreen game environment plate in a deliberately simplified cel-painted / hard-edged gouache style. Preserve its exact camera, silhouette of the open canyon, empty landing pad footprint and perspective, foreground tunnel with red lamps, and the placement and crisp, thin straight members of the two lift trusses, stairs and bridges. Preserve the nearly black tunnel and blue-black void, and the original brightness of the amber lamps and lit pad. Paint the cliff faces as a few large angular planes with clear, deliberate hard boundaries and broad clean fields of color, and reduce the pad to broad flat steel panels with a few purposeful rails and seams. Palette roughly six families: blue-black, slate indigo, charcoal brown, muted verdigris, rust red, sodium ochre. Deep shadows and the same contrast as the reference. Keep negative space calm. Remove every little speckle, scratch, fine rock vein, panel stipple, and excess stars. Light glows can graduate narrowly around their sources. This is a new painting of the same scene, with drawing-quality truss silhouettes and straight hard structural edges, completely clean flat open surfaces, no airbrushed haze, washed blacks, blur, mottling, oil-paint blotches, texture overlay, text, watermarks, people, or ships. Widescreen 16:9.

2. Create a restrained painterly simplification of image 1, the approved Coppercut quarry landing pad. Precisely preserve the camera, empty pad and near-black tunnel footprint, cliff profiles, upper bridge, two narrow-lattice lift towers, smaller catwalk, stairs, lamps, guardrail and black indigo space. Repaint in matte background gouache with sharp architectural edges and carefully grouped broad flat color fields. Use the same desaturated darkness and natural color distribution as image 1, predominantly graphite gray and blue-black, with intermittent dark oxidized copper and cool slate, restrained desaturated teal ore, tiny red lamps, and ochre only locally around individual tungsten lights. The broad foreground pad is charcoal metal, with dim pools of warm light fading across its dark value, never solid orange. Keep the cliff shapes sculpturally convincing with medium and large planes and selective edge accents, fewer colors and substantially lower high-frequency detail. Keep thin truss members clearly drawn where they meet open sky and behind the stairs. Keep the near-black void and tunnel at the same deepest shadow value as the source, with the brightest lamp cores and reflected lights similar in intensity. Five to seven muted hue families across the image. No oil-smearing, faceted low-poly appearance, hard cutout striping across the entire rock, texture, grain, mottling, haze, people, ship, text or logos. Widescreen 16:9.

3. Precisely repaint image 1, an approved game background, into a cleaner background painting with its original restrained industrial realism and identical layout, view and shadow depth. Treat this as a deliberate matte gouache repaint on smooth stock, using black-blue for the canyon opening and almost black neutral brown inside the tunnel. Keep those black regions visibly as dark as the input. Preserve the amber local pools and their intensity, but the pad around them remains very dark charcoal. Repaint the cliff with a few painterly medium and large smooth fields of dark slate, oxidized brown and sparse dark verdigris. Use 5–7 muted hues overall. Broad calm planes with no brush texture, no mottling, no tiny bright cracks, no closed-cell polygon or cut-paper look. Put the tonal shifts at rock ledges and keep subtle controlled form shading within each plane. Keep all thin industrial edges, tower cross-bracing, stairs, safety rails, red tunnel lamps, pad outline, camera and the whole visible geometry in place, but remove their tiny scratches, grating texture and excess panel seams. Render a mostly plain blue-black sky with a few isolated distant stars. Do not lift the black point or add ambient light or haze. Hold the original near-black darks and luminous highlights. No text, logo, watermarks, people or ships. Widescreen 16:9.
