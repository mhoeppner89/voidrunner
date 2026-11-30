# Flight depth

The flight camera spans 0.08 to 2,000,000 units. At 3,000 units the original 24-bit perspective buffer mapped about 6.7 world units to one depth step. The station sweep found separately modeled panels swapping visibility. Reversing the projection with clip control and a floating-point scene depth attachment preserves near-canopy and distant-panel precision in the same draw.

| Mobile profile | WebGL backend on the test host | Clip control | Flight scene MSAA | Default path |
|---|---|---|---|---|
| Playwright iPhone 13, landscape | WebKit, Apple GPU | Yes | 2× | Reversed D32F |
| Playwright Pixel 7, landscape | Chromium, SwiftShader | Yes | Off | Reversed D32F |

WebKit shipped the extension for iOS in Safari 17.4. Chrome added the API in 122, including Android. Chromium exposes it only if the underlying graphics context supports it. The game checks the context at startup. [WebKit release](https://webkit.org/blog/15063/webkit-features-in-safari-17-4/) · [Browser compatibility data](https://github.com/mdn/browser-compat-data/blob/main/api/EXT_clip_control.json) · [Chromium capability check](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/modules/webgl/ext_clip_control.cc)

Hardware depth allows early depth rejection. Opaque batches draw front to back and transparent objects draw back to front. Three r179 sends polygon offset directly to WebGL. The flight context reverses the signs of both factor and units when reverse depth is active. The bundled Three.js files are upstream bytes. The browser depth test checks the actual GL offset, draw order and pixel occlusion in each mode.

The multisampled D32F attachment uses eight bytes per pixel at 2×, twice the single-sample depth storage. A resolved D32F texture adds four bytes per pixel. The old path already requested up to 2× on D24, whose actual backing can use four bytes per sample. The game requests 2× only when both RGBA16F and the selected depth format support exactly that count. Without clip control, logarithmic fragment shaders write `gl_FragDepth`, which disables the usual early depth test. Overdraw can therefore increase shading cost and battery use on a phone. [Three.js renderer documentation](https://threejs.org/docs/pages/WebGLRenderer.html)

## Near-plane alternative

At 160 × 100, the authored canopy covered 9,920 pixels at near planes 0.08, 1.97, 1.979 and 1.98. Moving the plane to 2 removed all 9,920. The canopy is a flat mesh at camera Z = −1.98. Instruments and target markers are DOM overlays. Dock and hangar films use separate cameras, including a 0.04 near plane for the station film.

A two-sided geometry mask found no station surface closer than 1.97 at the inbound gate and outbound berth of Helix or Rook. The same mask found none at the entrance, middle or halfway from the middle to the exit of the Concord carrier and battleship wreck corridors. These ten authored poses establish clearance on those routes. The canopy supplies the upper bound for ordinary flight. Free flight can approach other surfaces more closely, and ring grains already start fading inside two units.

| Unstable station pixels at 3,000 units | Original standard, near 0.08 | Standard, near 1.97 | Standard, near 1.98 | Reversed | Forced logarithmic |
|---|---:|---:|---:|---:|---:|
| Cipher Relay | 19.02% | 5.37% | 4.82% | 0.19% | 0.21% |
| Needlepoint Relay | 17.38% | 4.67% | 5.02% | 0.24% | 0.20% |
| Claim Step | 17.31% | 5.18% | 5.16% | 0.04% | 0.06% |

The full revised sweep covered 80 stations in 49 systems at 300, 1,000 and 3,000 units. Median far-view instability fell from 5.63% to 0.026%, with a maximum of 0.30%. Even at the canopy limit, conventional depth leaves roughly 5% of the worst panels flickering. The compatibility path therefore keeps the original camera near plane and logarithmic depth.

## Phone-sized frame times

Chrome ran the supplemental frame-time probe in fresh profiles on SwiftShader. The touch viewport was 915 × 412, flight used the Apple touch settings at Low quality, and every draw resolved to 458 × 206 with bloom off. Each scene used the same seed, camera setup and quality scale. The Shardbelt and dogfight snapshots reset the world clock and actors. The dogfight advanced two seconds at 60 Hz. Each fixed-scene sample includes flight synchronization, drawing and a one-pixel GPU readback. The baseline is f77bf482.

| Scene | Standard p50 / p90, ms | Reversed p50 / p90, ms | Change in p50 | Forced log p50 / p90, ms | Change in p50 |
|---|---:|---:|---:|---:|---:|
| Helix approach | 13.0 / 13.4 | 13.1 / 13.4 | +0.8% | 13.3 / 13.5 | +2.3% |
| Shardbelt | 33.1 / 34.5 | 34.9 / 37.6 | +5.4% | 34.1 / 35.0 | +3.0% |
| 1v3 dogfight | 11.7 / 12.9 | 12.2 / 13.5 | +4.3% | 12.4 / 13.5 | +6.0% |

Each column below is the median / 90th percentile of live animation-frame intervals during the separate 2.5-second gameplay sample. Shardbelt had intermittent stalls in all three builds, so its live tail is a poor estimate of depth-format cost. The fixed render panel isolates the rendering comparison.

| Live scene | Standard, ms | Reversed, ms | Forced log, ms |
|---|---:|---:|---:|
| Helix approach | 16.7 / 16.7 | 16.7 / 16.7 | 16.7 / 16.7 |
| Shardbelt | 33.4 / 66.6 | 33.4 / 250.0 | 33.4 / 1316.6 |
| 1v3 dogfight | 16.7 / 16.7 | 16.7 / 16.7 | 16.7 / 16.7 |

A separate six-second Shardbelt sample after 18 seconds of additional flight gave the same live p50 / p90 in all three modes, 33.4 / 50.0 ms. The worst single intervals were 566.7 ms standard, 333.3 ms reversed and 350.0 ms logarithmic. The repeated fixed-scene medians were 33.1, 34.9 and 33.6 ms respectively.

SwiftShader measures software rendering. Actual iPhone and Android GPU frame times, power draw and sustained thermal performance were not measured.

Run the same scene panel against either checkout's served game with the following command. Set `NO_CLIP_CONTROL=1` on the revised build to force the compatibility path.

```sh
VR_BASE_URL=http://127.0.0.1:4173/game.html VR_SEED=4242 VR_PHONE=1 \
VR_PERF_MODES=low VR_PERF_SCENES=station-approach,asteroid-field,open \
node tools/playtest/probes/perf-probe.mjs
```

## Flight shader audit

| Shader sources in src/game | Depth handling |
|---|---|
| render.js atmosphere, planet ring plane, Tacita field and shield-hit field | Flight effect material. Depth-tested effects use Three's logarithmic fragment encoding on fallback. |
| blackHole.js disc, capitalEngineExhaust.js cones and jets, derelictFx.js drive leak, laserFx.js smoke, flareFx.js countermeasures | Same flight effect material. |
| explosionFx.js explosion particles, impactFx.js streaks, shock rings and arcs | Same flight effect material, including the cloned impact variants. |
| marchScenery.js Petrel plumes and comet tail, voxelModels.js hull rim | Same flight effect material. |
| ringParticles.js | Hardware depth testing/writing is off. Nearby grains compare their depth against the scene using the active encoding. Screen-space canopy contacts skip that comparison. |
| ringVolume.js annulus and fullscreen volume | No hardware depth test/write. Uses analytic planet occlusion. The fullscreen variant reconstructs distance from the sampled scene depth for each encoding. Its inverse-projection ray uses the ratio of X/Y to view Z, independent of the sampled plane. |
| pixelResolve.js, render.js bloom extraction and blur | Fullscreen passes. Only the pixel resolve reads depth. It reconstructs distance for standard, reversed and logarithmic scenes. |
| stationTransit.js backdrop, planetTransit.js backdrop and clouds, concourseFinish.js composite, concourseReflection.js deck reflection | Separate dock/transit renderer and cameras. Backdrops and finish disable depth tests/writes. The reflection uses the dock's conventional depth test. |

Flight effects carry the conditional code in their shader source. Cloning a material, adding a finish in its own compile hook or returning early from the fragment body preserves the depth operation. Orthographic passes use window depth. There are no RawShaderMaterial instances in src.

The standard-material hooks in **asteroidMaterials, asteroidTerrain, concourseDeck, customShipPaint, graveyardArt, independentPaints, materialNormals, render, shipLivery, shipWreckFx** and **wayfarerLiveries** retain Three's depth chunks. **illustratedLighting** changes direct lighting only.

## Screen projection audit

The common flight projector uses signed camera-space distance for front/behind and near/far clipping. It projects X/Y afterward. A point beyond the far plane keeps its forward bearing. Target brackets, lead sights, capital mounts, missiles and torpedoes, incoming ships, race arrows, comms speakers, Arena reinforcement warnings and the debug screen projection share that result. HUD edge placement reads the projected bearing and behind flag. The jump-arrival effect independently tests camera-space Z before checking its screen footprint.

Touch selection and flight aiming cast perspective rays through the pointer. Three unprojects NDC Z = 0.5, valid in both clip conventions. World-space ship, obstacle and capital-mount visibility rays use ordinary geometric intersections. Wreck load ordering, wreck section culling and the flight view frustum use the camera's reversed-depth flag. Projections used for dock framing, reflections and atmospheric transit have separate cameras.

The pixel-display tests cover a rotated, translated camera in both modes, near clipping, far clipping, behind-camera targets and off-centre touch-ray round trips. The mobile WebGL test also hides clip control and reads back stock/custom occlusion in both submission orders.

## Verification

The 1,960 unit, integration and performance tests passed. The browser model suite checked all 13 authored stations on desktop and iPhone and all 390 desktop hull/lane combinations. The fixture now uses the career port ID, the authored frame for parked bounds and the flight heading through each berth. The model review coalesces rapid URL updates to stay within WebKit's history rate limit. Surface checks, entry/departure films and station performance checks passed. All 15 cockpit hulls passed hardware/geometry checks in the four configured profiles. Cockpit artwork and touch-control checks passed. The packaged install was 2,771,449 bytes and cold first flight transferred 13,636,185 bytes with zero failed requests.
