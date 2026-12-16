# Pirate fighter authoring and review

The construction pass saves the editable grey hulls, inspection meshes, socket checks and camera evidence under ignored `output/pirate-fighters-v3`. The separate delivery pass exports the approved geometry and its paint schemes. The live fleet and NPC loadouts are unchanged. Run from the repository root with Blender 5.2, NumPy, SciPy, Pillow and the project's pinned Playwright.

## Camera lock

`calibrate.py` samples the ground grids independently from the original 1000 × 750 reference crops. It writes the fitted camera diagnostics into the output directory. The checked-in `frozen.json` is the camera set used to construct these meshes. The two orthogonal directions leave the principal point underdetermined. The working assumption is a centred lens with square pixels and no skew. Use the frozen file for repeat captures. To reproduce the calibration separately, set `PIRATE_REFS`, run `python3 tools/assets/pirate-blockouts/calibrate.py` and compare the result to `frozen.json`. Variations in numerical libraries can change the last decimals.

## Rebuild

Start the local server with `npm run serve -- 4246`. Run the following in a second terminal. The capture scripts use the main checkout as Chrome's working directory and accept `VR_BASE_URL` for another server.

```sh
set -e
export PIRATE_REFS=/Users/mhoeppner/Desktop/Voidrunner/authoring/references/pirate-fighters
S=tools/assets/pirate-blockouts
OUT=output/pirate-fighters-v3
B=/Applications/Blender.app/Contents/MacOS/Blender
mkdir -p "$OUT/.work"
cp "$S/frozen.json" "$OUT/cameras.json"
for ship in jackal maul reaver longshot
do
    python3 "$S/$ship.py"
done
"$B" -b --factory-startup --python-exit-code 1 -P "$S/build.py" -- jackal maul reaver longshot
"$B" -b --factory-startup --python-exit-code 1 -P "$S/connectivity.py" -- jackal maul reaver longshot
node "$S/capture.mjs"
node "$S/check-views.mjs" --sheets
python3 "$S/coverage_metrics.py"
python3 "$S/report.py"
node "$S/check-views.mjs"
```

Open `output/pirate-fighters-v3/geometry.html` locally for stills, the ten largest errors on each hull and any additional misses. Use the served gallery for the orbit viewer. Select an edge to highlight its trace and model segment on the original crop. Select a face to compare its traced contour with its depth-tested samples. The four isolated cabin views are below Longshot. The report lists any miss and the assumptions for each hull.

## Coordinate systems and measurements

The loft scripts work in Blender axes, with X across, Y aft and Z up. They use construction units for which focal length and the depth of the working origin have the same numerical value. After reconstruction the authored hull length fixes the conversion to game units. `landmarks.py` holds the symmetric pairs in far and near order. The optional fifth number is the weight of an uncertain far observation. The paired rays share the X = 0 plane. Longshot uses the projected main tube to set its heading. Four pairs of circular features set the bank about that axis before the mesh is built. The ship is posed in the locked grid frame for the hero view. Orthographic views use its local axes. Both starboard wing assemblies reflect across local Z = 0. The compartment has its own vertical plane through the centre of its round cap. The symmetry audit in the report checks paired marks and a one-to-one reflection of the assembled Blender triangles. The local left and right sides use the same diagonals on non-planar facets.

The named edges in each builder are linked to mesh vertex pairs. Both Blender and the browser check those projections. Measurements are residuals of the fitted geometry, including points constructed from the drawing. Directly back-projected points can match to machine precision. The other views are essential to judging the assumed depth.

`build.py` retains separate turret pivots and creates a locked camera. The Three.js viewer rotates the inspection mesh into flight coordinates. The browser registers Reaver's three-part dorsal model only for this review and passes it through the existing turret factory. The small shoulder sockets use the factory's generic PDCs. The painted viewer loads the separate dorsal GLB and uses the same seat transform. The hull, fixed ring, yaw housing and pitch assembly all retain independent origins.

## Face and silhouette checks

The reference contours in `traces.py` are hand marks in crop coordinates. The browser records the frontmost solid at each half-pixel sample using a separate WebGL target. A face is the area inside its projected corner polygon occupied by its named solids and their inserts. The other components are occluders. Each face row links to the exact visible sample mask. The 12% tolerance is relative to the reference area. The silhouette uses all visible solids. Its minimum intersection over union is 0.93. Jackal also has a raw score against the drawing with both removed tip guns included.

The triptych uses the unscaled original, the same inspection render and a half-opacity canvas composite. The report checks all three panels against the match image. The isolated perspective cockpit uses a cropped window of the same lens at three times the sample density. The orthographic cockpit views use the same parts as the assembled ship.

## Delivery pass

Run after the grey pass with the same shell variables and local server. The painting process uses DIN Condensed Bold on macOS and the Python executable selected by `PAINT_PYTHON`. The atlas planner uses Blender’s BVH and calls that executable for Pillow, NumPy and SciPy. Clang builds the visibility helper in the ignored working directory. The extra tooling can be installed locally under the output directory.

```sh
export PAINT_PYTHON="$(command -v python3)"
python3 -m pip install --target "$OUT/.work/geometrylib" --no-deps shapely==2.2.0
npm install --prefix "$OUT/.tools" --no-save @gltf-transform/core@4.2.1 @gltf-transform/functions@4.2.1 @gltf-transform/extensions@4.5.1 gltf-validator@2.0.0-dev.3.10 sharp@0.35.6
python3 "$S/optimise.py"
python3 "$S/compare_delivery.py"
DELIVERY=1 node "$S/capture.mjs"
python3 "$S/coverage_metrics.py" --delivery
"$B" -b --factory-startup --python-exit-code 1 -P "$S/finish.py" --
"$B" -b --factory-startup --python-exit-code 1 -P "$S/lettering.py" -- --strict
node "$S/package.mjs"
node --import ./tests/helpers/offline-imports.mjs tools/assets/bake-ship-colliders.mjs --review-fighters
node --import ./tests/helpers/offline-imports.mjs tools/assets/bake-ship-schematics.mjs --review-fighters
node "$S/painted-capture.mjs"
node "$S/delivery.mjs"
npm test
```

The versioned scripts reconstruct the full block-outs. Painted Blender sources live under `authoring/models/<id>/<id>-v3.blend`, with atlas plans, packed map sources and stencil measurements under the adjacent `v3` directory. A paint-only edit can reuse unchanged UV coordinates and sampled occlusion with `finish.py -- --reuse`. Rebuild the atlas after any geometry change.

Jackal and Maul retain the construction triangles. Reaver and Longshot keep the traced edges and replace the recessed detail of small circular apertures with painted caps inside their original lips. The visibility pass tests 128 directions and the six axis views. Longshot’s reduced circular detail keeps all exposed profile points. The comparison script tests the union of projected triangles in plan, side, front/rear and perspective. The capture also checks the exported hulls against the depth-tested source masks. The two generic shoulder turrets participate in the rendered masks. They stay separate from the hull budget and static collision.

`review-fighter-paints.mjs` stages catalog entries in the shape used by `FLEET_PAINTS`. Each base GLB carries its first scheme. The other schemes replace sRGB albedo maps on the same UVs using the existing model image decoder. Night raider also replaces emission and the linear occlusion, roughness and metallic map. The dorsal model has its own matching atlas for each paint. The gallery keeps independent material sets on shared geometry. No new variant enters the live paint resolver or spawn tables.

The served `output/pirate-fighters-v3/index.html` has the scheme switcher, orbit viewer, side views, close-ups, three-scheme sheets and true-scale lineup. `DELIVERY.md` lists payload sizes and final metrics. `REPORT.md` retains camera measurements, construction details and assumptions.
