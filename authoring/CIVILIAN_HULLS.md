# Civilian hulls

These eight NPC hulls use the same flight units as the existing fleet. The scale references are the shipped meshes at their rendered NPC size. Hestia is 19.5 units long, Mule 41.6, Atlas 54.2, Njord 56, Brigid 104, Skíðblaðnir 115.2 and the Concord frigate 213.3.

| Hull | Role | Design length | Use and berth |
| --- | --- | ---: | --- |
| Aegir | Heavy bulk hauler | 168 | Sixteen containers ride in paired stacks on an exposed load-bearing spine. An external berth leaves room for loaders on both sides. |
| Dvergr | Asteroid miner | 49 | A raised starboard bridge overlooks the cutting arms and open ore bed. The service berth leaves the bow clear for tool access. |
| Hermod | Light courier | 16 | A two-seat dispatch craft with paired parcel lockers and a belly cargo lift. It fits shuttle hangars. |
| Portunus | Modular freighter | 106 | Two cargo rails hold up to twelve independent modules. One empty slot shows the handling rollers. Transfers use an external cargo berth. |
| Khepri | Salvage tug | 38 | A forward wheelhouse gives the pilot low sightlines into the jaws. The aft winch and towing bridle stay clear of the crew collar. |
| Theia | Passenger liner | 132 | Three accommodation tiers house roughly 120 passengers and 24 crew. Two exterior transfer galleries handle tenders or gangways. |
| Rán | Gas harvester and tanker | 152 | Two pressure vessels over 20 units across take up most of the hull. Offloading uses dedicated external couplings with room for the radiator wings. |
| Daedalus | Mobile repair ship | 67 | A raised bridge overlooks the service trench between the port crane and starboard arm. The aft machinery deck carries the hoist and its support equipment. |

The Blender scenes use negative Y forward and Z up. The GLBs use the game's flight axes at full scale, with negative Z forward, positive X to starboard, and positive Y up. Named dock and engine sockets face outward along their local negative Z. The models and sockets are ready for staging. Career traffic, cargo transfer and repair behavior require their own gameplay definitions.

## Family variants

| Family | First variant | Second variant |
| --- | --- | --- |
| Aegir | **Straddle** loads a broad block deck with traveling portal cranes. | **Spindle** carries construction cable on two transverse reels along a long truss. |
| Dvergr | **Longwall** feeds a long conveyor boom from its exposed bucket wheel. | **Sifter** feeds a wide separator from its forward rubble intake. |
| Hermod | **Turnstone** has a compact forward cab, removable parcel rack, and outboard drives. | **Nightjar** uses a long delta wing and enclosed vault for overnight dispatch. |
| Portunus | **Crossdock** loads detachable packs across its short rails. | **Switchyard** distributes pallets across three frames behind a tractor cab. |
| Khepri | **Linkspan** puts its low bridge between the rails of a narrow clamp. | **Highpull** uses a tall recovery frame, winch, and widely spaced controls and jaws. |
| Theia | **Crosssound** carries commuters between parallel hulls with several gangways. | **Solstice** stacks sleeper cabins and observation gardens on a long keel. |
| Rán | **Estuary** uses three tanks abreast for short transfer runs. | **Fractionator** carries separation columns and condenser banks over its product tanks. |
| Daedalus | **Slipway** holds both sides of a repair job in an open service cradle. | **Millwright** carries enclosed workshop bays and outboard lifting equipment. |

The [variant catalog](civilian-variants.json) records the exported hull IDs, roles, and lengths in flight units.

The finishes use larger paint areas that hold up at flight distance. Work markings and surface details identify the parts crews use, including freight handling gear, recovery jaws, parcel racks and passenger gangways.

## Build and review

The paint generators use Python with Pillow and NumPy. Freight borrows its plate finish from the shipped Njord.

```sh
python3 tools/assets/civilian-hulls/freight_paint.py
python3 tools/assets/civilian-hulls/industry_paint.py authoring/models/dvergr/support/paint
blender --background --python-exit-code 1 --python tools/assets/civilian-hulls/freight.py
blender --background --python-exit-code 1 --python tools/assets/civilian-hulls/industry.py
blender --background --python-exit-code 1 --python tools/assets/civilian-hulls/transit.py
node tools/playtest/civilian-hulls.mjs
```

The freight and industrial variants extend the original paint libraries with shared variant atlases. The transit builder applies the courier and passenger finishes. All variants use the same export frame as their originals.

```sh
python3 tools/assets/civilian-hulls/freight_variant_paint.py
python3 tools/assets/civilian-hulls/industry_variant_paint.py
blender --background --python-exit-code 1 --python tools/assets/civilian-hulls/freight_variants.py
blender --background --python-exit-code 1 --python tools/assets/civilian-hulls/industry_variants.py -- --no-render
blender --background --python-exit-code 1 --python tools/assets/civilian-hulls/transit_variants.py
```

The review uses Voidrunner's GLB loader, space lighting and material normals. It measures the exported meshes and checks the crew collars and engine sockets. It captures three inspection angles, a flyby using the flight camera's field of view, and a shared-scale broadside under `output/civilian-hulls/`. Set `VR_REVIEW_ROOT=dist` after `npm run build` to inspect the packaged assets.

Set `VR_HULLS=variants` to review all eight originals and sixteen variants together. The outputs under `output/civilian-variants/` include broadside views at a common scale for each family and silhouette comparisons at equal length in bow, side, and top views.

Set `VR_REVIEW_SYSTEM` to preview another system's flight lighting and `VR_OUTPUT_DIR` to keep the results alongside a Meridian comparison.
