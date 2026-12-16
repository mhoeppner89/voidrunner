# Pirate fighter block-outs

This is a geometry review. The scripts do not export shipping GLBs, bake the game colliders, apply paint or register NPC loadouts. Editable scenes, static collision triangles, socket checks and review files go into the ignored `output/pirate-fighters-v3` directory. Run from the repository root with Blender 5.2, NumPy, SciPy, Pillow and the project's pinned Playwright.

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
python3 "$S/report.py"
node "$S/check-views.mjs"
```

Open `output/pirate-fighters-v3/index.html` locally for stills and the ten largest errors per ship. Use the served gallery for the orbit viewer. Each row highlights its trace and model segment on the original crop. The report lists any miss and the assumptions for each hull.

## Coordinate systems and measurements

The loft scripts work in Blender axes, with X across, Y aft and Z up. They use construction units for which focal length and the depth of the working origin have the same numerical value. After reconstruction the authored hull length fixes the conversion to game units. `landmarks.py` holds the symmetric pairs in far and near order. The optional fifth number is the weight of an uncertain far observation. The paired rays share the X = 0 plane. Longshot instead uses the projected main tube to orient the hull on the floor, then intersects traced rays with section and height planes.

The named edges in each builder are linked to mesh vertex pairs. Both Blender and the browser check those projections. Measurements are residuals of the fitted geometry, including points constructed from the drawing. Directly back-projected points can match to machine precision. The other views are essential to judging the assumed depth.

`build.py` retains separate turret pivots and creates a locked camera. The Three.js viewer rotates the inspection mesh into flight coordinates. The browser registers Reaver's three-part dorsal model only for this review and passes it through the existing turret factory. The small shoulder sockets use the factory's generic PDCs. Production triangle reduction, paint, gameplay integration and packaging are outside this review.
