# Flight hulls

## Balor B5 and Loki L6

The two hulls keep their save IDs, `scrapper` and `speedster`. Model coordinates are in flight units, with +Y up and −Z forward. `Hull.local` reverses the existing model yaw and the writer divides by the installed ship scale. Geometry, nozzles, hardpoints and paint use the same physical frame.

The named assemblies are for Blender. The flight files merge rigid parts into two primitives, hull and glazing. The pirate Balor carries the wing stencil. The player version uses the civilian coating and the other fleets use separate textures on identical geometry.

### Rebuild

From the repository root, use Python 3 with NumPy and Pillow, Blender 5.2, and the project's Node dependencies. Set `BLENDER` to the Blender executable. Preserve any hand edits to the versioned Blender files before regenerating them. The original masters stay in their previous locations.

```sh
python3 tools/assets/interceptors/build.py
"$BLENDER" -b --factory-startup --python-exit-code 1 -P tools/assets/interceptors/editable.py
"$BLENDER" -b --factory-startup --python-exit-code 1 -P tools/assets/bake-contact-shadows.py -- assets/models/ships/scrapper.glb assets/models/ships/speedster.glb
node --import ./tests/helpers/offline-imports.mjs tools/assets/bake-ship-colliders.mjs
node --import ./tests/helpers/offline-imports.mjs tools/assets/bake-ship-schematics.mjs
node --import ./tests/helpers/offline-imports.mjs tools/assets/interceptors/sync.mjs
python3 tools/assets/build-paint-masks.py scrapper speedster
node --import ./tests/helpers/offline-imports.mjs tools/assets/generate-wreck-layouts.mjs
```

If a gun, launcher or drive moves, update its flight coordinates in `src/game/shipMounts.js` before running `sync.mjs`. The script checks actual geometry in both directions, measures Loki's four nozzle rings and records the new engine clearances. Review the projected outlines and color panels in `src/game/paintDesign.js` whenever the planform changes.

With `VR_BASE_URL` set to a served checkout, regenerate the shipyard and multiplayer portraits.

```sh
node tools/icons/sortieHulls.mjs scrapper speedster scrapper-pirates
VR_MATCH_PAINT=1 node tools/icons/sortieHulls.mjs scrapper speedster
npm run verify:sources
npm run build
```

## Victoria, Freya, Odin, Thor, Tyr and Artemis

The six ships retain the IDs `blade`, `torsas`, `astra`, `andromeda`, `legionary` and `lancer`. Their glass, pilots, weapon housings, engine bells and drone seats are part of the hull. The game mounts rotating turrets and stowed drones separately.

Run the following from the repository root with the same dependencies as above. The first step also writes the named assemblies and the coordinates for the equipment under `output/five-hulls/`. Keep them until both the Blender import and the equipment sync finish.

```sh
python3 tools/assets/interceptors/fleet.py
"$BLENDER" -b --factory-startup --python-exit-code 1 -P tools/assets/interceptors/editable.py -- --fleet
"$BLENDER" -b --factory-startup --python-exit-code 1 -P tools/assets/bake-contact-shadows.py -- assets/models/ships/{blade,torsas,astra,andromeda,legionary,lancer}.glb
node --import ./tests/helpers/offline-imports.mjs tools/assets/bake-ship-colliders.mjs
node --import ./tests/helpers/offline-imports.mjs tools/assets/bake-ship-schematics.mjs
node --import ./tests/helpers/offline-imports.mjs tools/assets/interceptors/sync.mjs --fleet
python3 tools/assets/build-paint-masks.py blade torsas astra andromeda legionary lancer
node --import ./tests/helpers/offline-imports.mjs tools/assets/generate-wreck-layouts.mjs
```

The sync reads each hull's actual nozzle lips and traces turret arcs in five-degree steps. It updates drives, fixed guns, launchers, turret bases and docking points. Give each cannon its zero-based fitting slot in the hull builder. The sync checks counts against outfitting and rejects overlapping bores. Every gun and launcher must fire clear and sit within 0.15 flight units of a physical muzzle.

With `VR_BASE_URL` set to the served checkout, finish with the portraits and validation.

```sh
node tools/icons/sortieHulls.mjs blade torsas astra andromeda legionary lancer
VR_MATCH_PAINT=1 node tools/icons/sortieHulls.mjs blade torsas astra andromeda legionary lancer
node --import ./tests/helpers/offline-imports.mjs --test tests/integration/engine-port-alignment.test.mjs
npm run verify:sources
npm run build
```


### Artemis and launcher alignment

To rebuild just Artemis, pass `lancer` to `fleet.py`, use `--fleet lancer` in the Blender import and equipment sync, and select `lancer` in the paint, contact shadow and portrait steps. Keep the fleet-wide collision, schematic and fracture bakes. The new Artemis uses the same +90° yaw and 1.02 base scale as the original. The hull, wing and engine stations follow the original Blender drawings. Two slim missile receivers occupy the shoulders and the third cannon sits between the long nose guns. The medium turret uses a 1.3 scale factor in flight and in the shipyard.

Hestia fires from the round nose port and Gaia from the narrow fitting below the sensor dome. Balor and Loki have recessed keel tubes. Player and NPC swarm paths diverge at the tube. Run the engine alignment, ordnance and lancer integration tests after changes to these positions.
