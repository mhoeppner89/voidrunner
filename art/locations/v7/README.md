# Location art v7

Dedicated 1672×941 PNG station backdrops. The game uses dedicated clean plates at Twinlift, Coppercut, Torchline, Sidereal, Wardline and Crownlight. The local [review page](../../../output/station-art-review/index.html) compares borrowed art, intermediate rounds and active clean plates. Its overlay shows hotspot placement.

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
