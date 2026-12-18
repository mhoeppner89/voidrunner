# Career system atlas

From the repository root, run `node tools/playtest/system-atlas/serve.mjs` and open [the atlas](http://127.0.0.1:4173/tools/playtest/system-atlas/). Set `PORT` to choose another port. The page imports the live career catalogues. Click a system, select a service to highlight its legs, or click a location in the inventory to centre and zoom. The table sorts by any column.

## Measure traffic

With the server running, use the pinned Playwright dependency from `npm ci`. The probe uses installed Google Chrome on macOS or Playwright Chromium elsewhere (`npx playwright install chromium`).

```sh
node --import ./tests/helpers/offline-imports.mjs tools/playtest/system-atlas/sample.mjs
```

`VR_BASE_URL` selects the server. `WORKERS=3` runs three independent browser sessions concurrently. `SYSTEMS=bulwark,coppercut` refreshes just those entries in `output/system-atlas/traffic.json`. Run filtered invocations sequentially. Reload the page to read the results.

The probe starts a fresh, non-tutorial career with seed 718 at each observation point. It advances five minutes at 60 steps per second with an invulnerable stationary starter ship, first near the default port’s cargo approach and then at the system origin. Once per simulated second it records the live fleet by hull and the ships inside the pilot’s 3D radar radius. Distinct contacts count unique ship IDs in those samples. The ranking gives the two positions equal weight. Occlusion, identification and active tracking are separate sensor mechanics.

## Reading the map

The inventory separates targets, dim scenery and hidden passages for a fresh free-flight career. Selecting an inhabited globe targets one of its surface pads. The pad owns the arrival point. Scenery stays available for inspection in the atlas. A live job can temporarily make it selectable in flight.

## Reading the estimates

- Local axes and radii use HUD kilometres. The map projects X and Z at equal scale. Navigation, staging and clearance checks retain altitude. The arrivals layer shows nominal drop shells and fixed approach points for gates and surface pads. Field terrain and final clearance correction can change a drop.
- Scheduled lines connect real transfer berths and gate calls. In 49 of the current 50 systems, the simulation stages short approaches and departures near eligible stops. Helios Verge has an authored freight timetable and uses legacy port traffic in flight. Sailings count both directions of bidirectional services and departures of round trips.
- Expected ships estimates the population if each eligible stop were observed. It sums call frequency × nominal seconds at the stop × formation size, including duty cycles for escorts and patrols. It adds the legacy port targets and one calm, fully exposed open-space encounter stream. The ambient scenario assumes 60 seconds of residence because the simulation retires ships by distance, combat and docking. Rates include civilian attacks, raiders, eligible capital ships and convoy escorts. Local caps, berth queues, player proximity, ongoing encounters and recovery change how many actually spawn. The estimate excludes mission-specific and distress-event rosters.
- Density divides that estimate by the convex hull of all navigation points in the X/Z plane. The longest gap is the longest uninterrupted stretch outside staging pockets on a planet-clear straight leg between ports or gates. It measures scheduled and port coverage. The pilot can also roll an ambient encounter along that stretch.
- Geometry findings identify direct service legs that cross a planetary obstruction radius and nominal arrival shells that can enter another body. The game stages traffic near endpoints, so a crossing calls for inspection before treating it as a flight collision.
