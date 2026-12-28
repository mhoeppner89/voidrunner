# LAN host simulation and frame timing

On an M3 Pro Mac, a packaged Heart tunnel round drew 30.0 fps with either host implementation. Moving the simulation to a worker added 0.1 ms at p95 from sending host input to the first submitted draw. Under cold software rendering, the worker sustained the match clock even while the cockpit fell to 9.1 fps. Physical iPhone frame pacing, memory pressure and sustained performance still need measurement.

## Host frame times

Chrome 158.0.8127.89 on macOS 14.6 ran the normal **Play vs bots** lobby with seed 718, one human and three Ace bots. The viewport was 812 × 375 at DPR 1, audio muted, with the game's 30 fps battery setting. Each side used a fresh profile. Baseline revision `4ec89202` ran the original main-thread authority. The first cold and Node baselines were captured before the runtime edit. The packaged comparison used the same original revision rebuilt with its own packaging script.

| Packaged game, Metal, simulation ticks 480–1140 | Before | Worker |
| --- | ---: | ---: |
| Drawn frames/s | 30.00 | 30.00 |
| Interval between draws, mean / p95 / max (ms) | 33.33 / 34.5 / 45.2 | 33.33 / 34.4 / 36.3 |
| Animation callback interval, mean / p95 / max (ms) | 16.67 / 22.6 / 35.1 | 16.67 / 22.3 / 31.4 |
| CPU time in render call, mean / p95 (ms) | 4.29 / 6.3 | 4.05 / 5.9 |
| Main-thread long tasks ≥50 ms | 0 | 0 |
| Observed simulation ticks/s | 59.98 | 60.08 |
| Simulation step, mean / p95 / max (ms) | 1.58 / 2.9 / 5.4 | 0.43 / 0.9 / 2.0 |
| Input delivery to authority, mean / p95 / max (ms) | 0.01 / 0.0 / 0.5 | 0.09 / 0.3 / 0.8 |
| Host input to next simulation step (ms) | 8.71 / 14.8 / 30.5 | 9.23 / 17.9 / 21.0 |
| Snapshot created to host view updated (ms) | 0.36 / 0.8 / 1.1 | 1.13 / 2.7 / 16.3 |
| Host input to first applied snapshot (ms) | 28.49 / 48.8 / 63.7 | 25.82 / 49.2 / 55.1 |
| Host input to first submitted draw (ms) | 46.85 / 71.5 / 75.4 | 44.77 / 71.6 / 87.6 |

The input measurement starts when the flight controller sends its command and follows it through a simulation step, the next published snapshot and the first subsequent render call. The p95 increase was 3.1 ms to the simulation step and 0.1 ms to the draw. The observed draw maximum rose by 12.2 ms. All three differences fit within a single 16.7 ms simulation tick in this run. Physical touch sampling, the GPU/display queue and scanout lie outside this measurement. Tick rates in the live test come from the first and last snapshot visible at the page, so the short interval can read just above 60 Hz.

| Cold source game, SwiftShader, 15 s after deployment | Before | Worker |
| --- | ---: | ---: |
| Drawn frames/s | 16.7 | 9.1 |
| Draw interval, mean / p95 / max (ms) | 60.0 / 161.3 / 578.2 | 110.5 / 570.9 / 1,332.2 |
| Animation callback interval, mean / p95 / max (ms) | 60.0 / 161.2 / 576.7 | 110.5 / 573.5 / 1,327.8 |
| Main-thread long tasks, count / longest (ms) | 16 / 577 | 85 / 1,317 |
| Observed simulation ticks/s | 43.13 | 60.27 |
| Simulation step, mean / p95 / max (ms) | 0.86 / 2.2 / 10.5 | 0.43 / 0.9 / 2.2 |

The cold test covers equal wall time. The worker advanced more combat ticks in that interval, so the renderer saw different parts of the encounter. A separate cold page profile attributed about 145 ms of self time to wreck geometry creation, 106 ms to WebGL program queries, 70 ms to garbage collection and 58 ms to shader source submission. Most samples were unattributed native time. The cold startup slowdown remains relevant for device testing.

Both Chrome runs used CDP page CPU throttling at 4×. This is a rough CPU proxy. The Mac GPU, virtual viewport and SwiftShader exercise different rendering conditions from an A13. Chrome rejected the throttle command on the dedicated worker target, and a calibration loop in that worker took 49.5 ms before and 49.7 ms after throttling the page. The live before/after step costs therefore compare different CPU throttle conditions.

## Simulation headroom

The lobby has **four seats total**, including bots. For the requested five- and seven-actor loads the probe combines ordinary fitted actors from two lobbies, preserving the public four-seat limit. On Heart tunnel, four humans plus three Ace bots gave the following results over 900 steps. The second row runs the production authority and field on a foreground target with no cockpit draws, where CDP can apply the full throttle.

| Authority, seven actors | Ticks/s | Step mean / p95 / max (ms) |
| --- | ---: | ---: |
| Dedicated worker, native CPU speed | 59.94 | 0.584 / 1.1 / 7.3 |
| Same authority on a 4× throttled page | 59.96 | 2.286 / 4.3 / 32.3 |

The slowest throttled step exceeded the 16.7 ms budget. The clock caught up over the sample. The probe records a per-function CPU profile if the throttled authority averages below 59.5 Hz. The tests used the normal Ace behaviour throughout.

The Node probe measures elapsed time inside `MatchWorld.advance(1/60)` on Node v24.22.3. Rows contain 900 steps after deployment. Each triplet is mean / p95 / max in milliseconds. One simulated second sums 60 advances, excluding input generation. With 15 one-second samples the nearest-rank p95 is the maximum. These comparisons use the same staged field fixture and exclude inter-thread messages and WebGL.

| Site | Humans + Ace bots | Step before | Step after | Per second before | Per second after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Verge lanes | 2 + 0 | 0.008 / 0.014 / 1.039 | 0.008 / 0.016 / 1.118 | 0.475 / 2.247 / 2.247 | 0.508 / 2.463 / 2.463 |
| Verge lanes | 4 + 0 | 0.007 / 0.011 / 0.115 | 0.007 / 0.012 / 0.130 | 0.419 / 0.830 / 0.830 | 0.429 / 0.868 / 0.868 |
| Verge lanes | 1 + 3 | 0.062 / 0.115 / 3.571 | 0.064 / 0.131 / 3.734 | 3.690 / 7.674 / 7.674 | 3.828 / 8.234 / 8.234 |
| Verge lanes | 2 + 3 | 0.044 / 0.082 / 1.688 | 0.046 / 0.096 / 0.527 | 2.654 / 4.492 / 4.492 | 2.765 / 3.832 / 3.832 |
| Verge lanes | 4 + 3 | 0.046 / 0.087 / 1.500 | 0.050 / 0.106 / 0.498 | 2.785 / 4.520 / 4.520 | 3.022 / 5.521 / 5.521 |
| Heart tunnel | 2 + 0 | 0.151 / 0.460 / 1.917 | 0.158 / 0.478 / 2.355 | 9.037 / 29.999 / 29.999 | 9.497 / 30.744 / 30.744 |
| Heart tunnel | 4 + 0 | 0.276 / 0.753 / 2.884 | 0.296 / 0.795 / 7.983 | 16.548 / 50.868 / 50.868 | 17.762 / 53.103 / 53.103 |
| Heart tunnel | 1 + 3 | 0.148 / 0.324 / 2.604 | 0.163 / 0.381 / 2.557 | 8.860 / 12.457 / 12.457 | 9.757 / 12.901 / 12.901 |
| Heart tunnel | 2 + 3 | 0.260 / 0.662 / 1.200 | 0.270 / 0.675 / 1.270 | 15.602 / 37.088 / 37.088 | 16.184 / 38.939 / 38.939 |
| Heart tunnel | 4 + 3 | 0.380 / 0.903 / 1.859 | 0.393 / 0.928 / 1.867 | 22.818 / 57.827 / 57.827 | 23.608 / 59.048 / 59.048 |

## How the host works

- The page owns peer connections, the lobby UI, controls and `MatchFlight`. It forwards host and peer commands, join/disconnect messages and pilot inputs to [HostLink](../src/game/multiplayer/hostLink.js). Discrete pilot actions keep their immediate send path. Held input retains its 30 Hz cadence.
- A [module worker](../src/game/multiplayer/matchHostWorker.js) runs [MatchHost](../src/game/multiplayer/matchHost.js). It owns the rules, purchases, readiness, respawns, bots, clock and `MatchWorld`. The round starts when each human is ready and the host has staged its field. The first fit and snapshot reach the cockpit before the clock starts. The accumulator advances at 60 Hz with the existing six-step catch-up cap.
- Once per round the page sends [active field geometry and launch entries](../src/game/multiplayer/matchFieldData.js). The [worker field](../src/game/multiplayer/matchField.js) shares [collision queries](../src/game/fieldCollision.js) and [obstacle motion](../src/game/fieldMotion.js) with ordinary flight. Only the worker simulates authoritative contact. The page advances visual obstacle motion from snapshot ticks, just as a guest does.
- The worker emits targeted fittings, shop state and errors, reliable match events and the existing 20 Hz world snapshots. The page applies the snapshots to the host cockpit and forwards them through the existing WebRTC or native transport. Round and life identifiers keep their original meaning. Game rules, equipment and the guest packet format retain their prior behaviour.
- Commands queue until the worker has loaded its modules and packed colliders. A construction or startup failure selects the same authority on a local `MessageChannel`, preserving ordering and structured cloning. Leaving closes its ports or terminates the worker. A live worker failure surfaces as a disconnect.
- Worker imports resolve relative to the vendored Three.js module in source and packaged builds. The [packager](../tools/maintenance/package-runtime.mjs) verifies the emitted module graph and packed collider URLs. The service worker installs the worker entry and caches the flight dependencies and archives as used. The packaged offline shell grew by 208 bytes to 2,244,972 bytes.

## Repeat on a Mac

From the checkout run the following. The Python server serves both the game and the shared probe scene.

```sh
npm ci
npx playwright install chromium webkit
npm run build
python3 -m http.server 4173 --bind 0.0.0.0
```

In a second terminal in the same checkout run:

```sh
probe=tools/playtest/probes/multiplayer-host-cost.mjs
PART=node LABEL=local node --import ./tests/helpers/offline-imports.mjs "$probe"
VR_BASE_URL=http://127.0.0.1:4173/ PART=browser LABEL=cold node --import ./tests/helpers/offline-imports.mjs "$probe"
VR_BASE_URL=http://127.0.0.1:4173/dist/ GPU=metal START_TICK=480 END_TICK=1140 PART=browser LABEL=packed node --import ./tests/helpers/offline-imports.mjs "$probe"
VR_BASE_URL=http://127.0.0.1:4173/ PART=stress LABEL=seven node --import ./tests/helpers/offline-imports.mjs "$probe"
VR_BASE_URL=http://127.0.0.1:4173/dist/ node tests/browser/multiplayer-worker-offline.mjs
```

The cost probe writes JSON to `output/mp-host/`. Set `PROFILE_PAGE=1` for a cold main-thread profile or `VR_CHROME` to select a Chrome executable. For another baseline, use revision `4ec89202` in a separate checkout, copy the cost and scene probes into the same relative paths, install dependencies and build there. Run the Node and browser commands against that checkout. The seven-actor authority probe uses the new worker modules.

## Repeat on a physical iPhone

1. Put the Mac and iPhone on the same Wi-Fi and start the Python server above. On the Mac, run `printf 'http://%s:4173/dist/game.html?multiplayer-test=1\n' "$(ipconfig getifaddr en0)"`. Open the printed URL in landscape Safari. Substitute the active Wi-Fi interface if it differs from `en0`.
2. Connect the phone to the Mac and enable Web Inspector in the phone's Safari Advanced settings. In Mac Safari's Develop menu, select the iPhone's game tab. At the title screen, use the console to set the same power and audio settings, then reload.

```js
localStorage.setItem('voidrunner-lang', 'en');
const settingsKey = 'void-privateer-settings-v1';
localStorage.setItem(settingsKey, JSON.stringify({
    ...JSON.parse(localStorage.getItem(settingsKey) || '{}'),
    language: 'en', powerMode: 'battery', music: 0, effects: 0
}));
location.reload();
```

3. Start a Safari Timelines recording for rendering frames, JavaScript and memory. At the title screen run the following in Web Inspector. It enters the same seeded round through the normal lobby and reports the matched combat interval.

```js
(async () => {
    const scene = await import('/tools/playtest/probes/multiplayer-host-scene.mjs');
    await scene.launchHostScene(718, 'shardbelt-heart');
    const flight = __VOID_PRIVATEER__.getRuntime().arena.multiplayer;
    while (flight.matchTick < 480 && flight.controller.screen === 'flight')
        await new Promise(resolve => setTimeout(resolve, 16));
    const s = await scene.sampleHostFrames(15, 1140);
    const draws = s.renders.slice().sort((a, b) => a - b);
    console.table({
        worker: Boolean(flight.controller.authority.worker),
        firstTick: s.firstTick, lastTick: s.lastTick,
        tickHz: s.ticks * 1000 / s.wallMs,
        drawFps: 1000 * draws.length / draws.reduce((sum, ms) => sum + ms, 0),
        p95DrawMs: draws[Math.ceil(draws.length * 0.95) - 1],
        longestDrawMs: Math.max(...draws),
        longTasks: s.longTasks?.length ?? 'Use Safari Timelines'
    });
})();
```

4. Record cold launch, memory after the colliders and ships load, and the worst frames at the first ship breakup. Repeat after a full match and several rematches to catch thermal slowdown, WebGL context loss or tab reloads. Record the model, iOS version, power setting, viewport and native device pixel ratio. The SE 2 needs its own 3 GB memory run.
5. For a real LAN pair, run `PORT=4174 npm run host:multiplayer` on the Mac. Open its printed Wi-Fi URL on the iPhone and Pixel 8a or desktop. Create a room on the iPhone and join it from the other device, then reverse host and guest. With two humans there are two seats available for Ace bots. Record cockpit frame intervals on both devices, touch-to-visible turn, packet gaps and clock drift over a match. Repeat in the native builds to exercise their LAN bridge. The server accepts `TLS_CERT` and `TLS_KEY` for a trusted HTTPS origin when needed.

## Verification

- `npm test` passed **2,066 of 2,066**, with zero skips. The full suite uses eight ignored authoring collision JSON fixtures. This worktree obtained them from the project's authoring checkout.
- The [protocol test](../tests/integration/multiplayer-host-worker.test.mjs) applies 600 seeded input steps to a real module worker and a Worker-construction fallback. It compares all outbound messages, including snapshots, events, fittings and results, and checks staged collision geometry at every Arena site.
- `npm run test:browser:multiplayer` passed twice. A source Chromium host and iPhone WebKit guest used manual codes. A packaged iPhone WebKit host and Android Chromium guest used a room link. Checks cover three guest seats, movement, collision, death, credits, purchases, relaunch, end of match and disconnect.
- `npm run test:browser:multiplayer-bots` passed a desktop free-for-all with one bot and packaged WebKit 2v2 with three bots. The simulated native-bridge solo bot run also passed.
- `npm run build` passed. A [packaged offline check](../tests/browser/multiplayer-worker-offline.mjs) installed the ordinary service worker, flew Heart tunnel online, took the browser offline and started a new tab and worker with three Ace bots from cache.

## Squadron Run

The packaged co-op host runs the Arena session in a dedicated worker. The lobby replaces it between levels. Use a Mac or PC as host for the first playtests. No physical phone was attached during this pass.

Two paired Node runs measured four pilot seats with the same seed (718) and 32-character guest IDs. One measured the cost of the simulation, snapshot construction and per-guest encoding. The other passed all three streams through the normal packet writer with in-memory channels and recovered the frames under synthetic loss. Each sample runs for 60 seconds or until defeat. The level 25 sample ended after 2,938 steps (48.97 seconds).

| Level | Peak actors | Combined step (mean / p95 / max, ms) | Allocated bytes per step | Guest bytes/s (mean / busiest second) | Host bytes/s upper bound |
| --- | ---: | ---: | ---: | ---: | ---: |
| 10 | 9 | 0.33 / 0.65 / 12.19 | 159,984 | 7,139 / 9,966 | 29,886 |
| 15 | 9 | 0.62 / 1.41 / 8.87 | 338,356 | 8,053 / 11,860 | 35,425 |
| 25 | 20 | 1.80 / 3.35 / 20.12 | 583,357 | 16,379 / 24,871 | 74,613 |

The upper bound sums the three individual peak seconds, which may occur at different times. The last sample was close to the design target of 25,000 payload bytes per guest in one second. These counts include motion, actor changes, ordnance and events. Transport overhead, pings, signalling, checkpoint transfers and control traffic are outside this figure. Actual link traffic will be higher. The largest measured step exceeded one 16.67 ms tick. Averages alone cannot establish frame pacing.

An earlier paired level 25 run reduced temporary allocations from 684,883 to 554,991 bytes per step, about 19%. The final version also moves the collision field and handles individual warnings. That changed the fight’s duration, so its numbers are shown separately in the table. Garbage collection and peak step times vary between runs. The Node probe excludes drawing and physical input.

A separate local WebRTC test launched from a level 25 checkpoint. A desktop Chromium host and three phone-sized guests (one WebKit, two Chromium) ran on the same Mac. Scripted controls sent normal commands. Three out of every 20 guest motion frames were discarded together. The first run ended in victory with one 67 ms host frame. In a second sample covering 75 seconds of combat, the 95th-percentile render intervals were 18 ms on the host and 34–35 ms on the three guests. The longest interval was 47 ms, with a constant number of GPU programs in each cockpit. Neither run showed a position snap of two or more units. These measurements do not establish device performance or real Wi-Fi latency.

On a separate field replay, catching up 130 moving rocks after five minutes of Shardbelt travel took about 20 ms on this Mac, down from about 92 ms. A ten-minute deterministic test verified every position and rotation through repeated wraps.

Run from the root with the pinned development dependencies installed.

```sh
node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/squad-net.mjs
VR_HOST_COST=1 node --expose-gc --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/squad-net.mjs
```

For the independent WebRTC clients, application-level loss test and multi-wave browser checks see [Squadron Run verification](ARENA_COOP.md#verification).
