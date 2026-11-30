# Pale Rings

Serve the repository and open `/tools/playtest/location-review/index.html`. The eight paths use the flight renderer, including a close approach to a cover berg and a pass over its shed fragments. The combat path advances the fixed-step simulation. The other paths hold the encounter while moving the camera.

## Original flight views

Level eight stages above Cantle in the Pale Ring system. Its original annulus was a double-sided triangle mesh of zero thickness. All triangles had opacity 0.68. The radial divisions darkened the vertex colours while transmitting the same 32% of the background as the bright bands. Looking across it produced a sharp horizon, and crossing it switched sides in one frame.

The old navigable arc already contained 168 solid rocks and 220 static dust points. They were distributed around the field waypoint independently of the visible planetary bands. The sheet had no collider or nearby grains that could show speed and parallax during a crossing. Azure’s finite-volume shader and canopy particles belong to a different planet.

## Rebuilt flight views

Cantle's radial optical-depth profile places the divisions, the denser bands and the ice fragments. The distant ring integrates up to five weighted heights across 280 flight units. Lower settings use one height within the mist and separate two or three heights on the climb, preserving total optical depth. Above the sheet, broad sunlit dust streams and divisions stay visible. Dust thins within 620 units of the pilot. At grazing angles only the broad structure remains. Five samples along each viewing ray integrate a smooth vertical density across the broader ice streams. Forward scattering brightens sunward views. Nearby fragments and fine frost wrap around the camera. Seven hand-placed bergs form the fractured ridge flanking the opening climb.

The navigable arc has 103 solid bergs, including four slowly drifting fragments. Ships, projectiles, sensors and AI use the same asteroid surfaces. The landmarks have welded, higher-resolution silhouettes. The recessed shelves and the lips above them participate in collision and shot blocking. Filtered relief normals and a finer layer of frost distinguish sunlit shelves from the blue sheltered core. Brown mineral inclusions follow narrow bedding joints and fractures. Farther ice takes on the colour of the band haze. Smaller shards and frost are cosmetic. The flight renderer reuses their geometry and reduces the draw counts on phones and on Low.

## Reproduce the comparison

Run the capture tool from the project root against a served checkout. It opens a disposable browser context, stages level eight with seed 718 and uses the same camera transforms for both versions.

```sh
VR_BASE_URL=http://127.0.0.1:4173 node tools/playtest/location-review/capture-pale-rings.mjs second-pass
VR_BASE_URL=http://127.0.0.1:4174 node tools/playtest/location-review/capture-pale-rings.mjs after
```

The review page reads the two sets of ten PNGs from `output/pale-rings/{second-pass,after}/`. The second-pass set uses commit `6b762a74`. The two additional views show the berg face and a crossing through the fragments. The original six pre-rebuild images remain under `before/`. The completed-frame benchmark uses the inside-along view. Use `VR_PERF_SCENES=pale-rings VR_SEED=718 VR_PERF_MODES=auto` with `tools/playtest/probes/perf-probe.mjs`, adding `VR_PHONE=1` for the Pixel 7 landscape profile.
