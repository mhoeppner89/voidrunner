# Squadron Run: co-op Arena Run

Implementation for review, December 2026. All 25 waves are enabled. The packaged game runs the match on the host’s worker. Use a Mac or PC as host for the first playtest. Physical phone performance still needs verification.

Squadron Run is the Arena Run for two to four human pilots. It uses the same 25 levels, sites, groups, objectives and capital ships. Each pilot flies their own hull, picks their own rewards and can be pulled back from a knockout by a squadmate. The run ends when every human is down at once.

## Design goals

1. **The same run.** Co-op does not get its own content. Every level, rule and capital ship from the solo run applies (`arenaRun.js`, `arenaBattle.js`, `docs/ARENA_PROGRESSION.md`). A balance change to the solo run also reaches the squadron.
2. **Humans fill the wing.** The solo run already grows from one ship to three. Human pilots take those seats first. AI wingmen only fill seats no human takes.
3. **Nobody sits out for long.** A knocked-out pilot can be revived. Leaving or dropping costs the squad a pilot, not the run.
4. **Every supported phone can join.** iPhone SE 2 (A13, 3 GB) is the floor for guests. The host needs headroom (see "Host" below).
5. **Scarcity holds.** Loot rules, reward offers and grades work the same way per pilot. Co-op is not a faster way to get colour.

## How a run plays

### Lobby and ready room

- *Multiplayer → Squadron Run → Host / Join* uses the existing room code, room link and LAN bridge (`peerLink.js`, `nativeLink.js`). There are 2–4 seats and no bots. Empty seats become AI wingmen when the schedule allows them.
- The ready room is the solo preparation view (`renderArenaRun`) with a squad column. It shows each pilot's callsign, hull silhouette, the "Ship after" totals for their current fit and a ready lamp. Pilots fit and choose rewards at the same time.
- The host launches once every pilot is ready. After the first pilot readies up, a 60-second countdown starts so one undecided pilot cannot hold the squad. When it expires, an undecided pilot keeps their current fit and loses this level's reward pick.
- All pilots fly in together on the existing staged approaches (`placeDeploymentStart`). They come in as one formation, with human slots first.

### Squad size and scaling

The solo run's squad size by level is *S*:

| Levels | Solo squad *S* |
|---|---|
| 1–8 | 1 (pilot) |
| 9–24 | 2 (pilot + wingman) |
| 25 | 3 (pilot + two wingmen) |

With *N* humans the squad flies **max(N, S)** ships. AI wingmen fill the remaining **max(0, S − N)** seats. The **extra pilots** beyond the solo schedule are **E = max(0, N − S)**. Encounters scale only by *E*, so a 2-pilot squad at level 12 fights exactly the solo encounter, with a human in the wingman seat.

For each extra pilot:

- Every group gains **one fighter**. Copy its most common fighter or interceptor, breaking ties in favour of the lighter hull. Use a veteran for an ace. If the group has no suitable escort, borrow one from the same wave, or use a Badb for the mining convoy. Never duplicate an objective attacker, bomber, hauler or capital.
- The live hostile-fighter limit rises by **1** (3 → 3 + E, Act V 4 → 4 + E). The Act V ace limit rises by 1 only from E = 2.
- Capital ships, frigates and carriers gain **+50 % hull and shields**. Subsystem values scale with them, and the Barrage, lance and hangar timings stay the same.
- The next group arrives when **E + 1** survivors remain, instead of one.
- Objective timers (Convoy, Strike) stay as they are. The squad gets more firepower, not more time.

The fleet cap stays at 20 combatants. A disabled pilot keeps a place so a rescue can never push the battle over the limit. The group template and its spawn limit are local to the fight. Solo wave data stays unchanged.

### Hull and wingman decisions

- **Hull stages (waves 0, 4, 16):** every pilot gets their own three offers (`runHullOffers` per pilot) and chooses independently. Duplicate hulls are allowed.
- **Wingman stages (waves 8, 12, 20, 24):** these only happen while an AI seat exists. The squad lead (the host) makes the choice, and the others see the cards and the pick live.
  - If no AI seat exists at a hire stage, each human gets an extra reward pick instead. This happens with 2 humans at wave 8 and with 3+ humans at wave 24.
  - An AI wingman whose seat a joining human takes is dismissed at the next ready room.
- **Wing orders:** the squad lead commands the AI wingmen through the existing four orders. Humans are never ordered.

### Rewards and recovery

- Each pilot gets their own offers, scored against their own ship (`runOffers` / `rewardFitScore` per pilot). Each pilot also gets their own repair offer and recovery (`recoverRun`).
- A failed objective skips **everyone's** reward pick, as in solo.
- Kills by any squad member count for the whole squad. Loot crates do not exist in the Arena, so there is nothing to split.

### Knocked out, revived, wiped

A pilot whose hull would reach zero is **knocked out**. The ship drifts dark and unarmed with one point of hull. Hostiles switch to live targets.

- **Revive:** a squadmate brings their ship within **150 units** of the knocked-out ship and stays below **80 speed** for **4 seconds**. Hull damage to the rescuer restarts the 4 seconds. A solid obstacle breaks the link. A closer wingmate flying past cannot interrupt an active link. The revived pilot comes back with **30 % hull** and empty shields.
- **Once per level:** a pilot knocked out a second time in the same level stays dark until the level ends.
- **Wipe:** the run ends when every human is knocked out at the same moment. AI wingmen keep their solo rule and never count towards a wipe.
- **Hard mode** (owner: keep it): no revives. A knocked-out pilot is out until the level ends, and a wipe still ends the run.
- **Level end:** knocked-out pilots return at their floored hull and recover through the normal `recoverRun` rule.

The cockpit shows what is happening.

- A knockout sends a single distress call over the radio, identified by callsign.
- Teammates see the existing hollow-diamond marker on the dark hull.
- The rescuer's own-ship monitor fills a link bar while in range and slow, using the same cell style as THR.
- The dark cockpit keeps the canopy view and shows the squad on the radar. Its target monitor reads the rescuer's distance.

### Talking to each other

There is no voice chat. Two quick calls go through the existing radio channel and use the pilot's stock voice:

- **Mark** shares a confirmed hostile lock for five seconds. On a capital, the receiving pilot sees which intact part to hit. Their own lock stays where they left it. The cue clears as soon as the part is destroyed.
- **On me** marks the caller for five seconds.

Press **J** or D-pad right to mark a hostile, **O** or D-pad left to regroup. On touch, tap the target monitor to cycle targets or hold for 360 ms to call. Without a hostile lock the call means On me. Each pilot can make one call every nine seconds.

### Dropping, rejoining, leaving

- **Signal loss and reloads.** The missing pilot’s ship keeps fighting under wingman AI. A returning pilot takes control once the cockpit has loaded. After a reload, open Multiplayer in the same tab within 60 seconds. A room code reconnects automatically. A manual invitation requires a fresh invite from the host. If every connected pilot goes down while the last active pilot reconnects, the crew has up to 60 seconds to recover the connection. The ship is still vulnerable. An explicit departure gives no grace period.
- **Joining between levels:** a new pilot can take a free seat in the ready room and starts with the current tier's stock hull. They get one reward pick for each decision stage already passed, so they arrive with a fitted ship but no hidden colour.
- **The host leaves.** The current fight stops. After each successful level the host distributes the whole roster, individual fits and next choices. Any pilot with a copy can start a room from **Multiplayer → Squadron Run → Resume saved run**. Returning pilots reclaim their fit. Autopilot takes any unclaimed seats, and at least two people must be present for launch.
- **Storage.** Each browser keeps the three most recent runs and its seat in each roster in `wild-wild-space-squad-run-v1`. A wipe or final victory clears only the matching run and records the result locally. The short-lived reconnect ticket stays in the current tab’s session storage. Solo Arena and career keep their own slots.

### Score and record

The score rewards active play (owner). Damage a pilot's own weapons deal to opponents earns points measured against that pilot's own ship strength: each hit adds `dealt / (shield + hull capacity)` of the hull flown at that moment, overkill excluded, and dealing a whole own ship's worth earns 250 points (`SHIP_WORTH_POINTS`). A light hull therefore earns more for the same damage. Damage taken plays no part. Solo Arena already scores this way (`runScore` in `arenaRun.js`, fields `dealt` and `dealtWorth`).

Each pilot gets their own score: the squad's cleared levels, victory bonus and time, plus their own damage dealt, minus their own missiles, minus **1,000 points per knockout** (a level's worth). Because damage is measured against each pilot's own ship, pilot scores in a squad compare directly with solo scores, so there is one record table; each record notes its squad size. The result screen lists each pilot's score, damage dealt, kills, knockouts, revives given and levels flown.

## Implementation

### Simulation and seats

The lobby (`SquadHost` and `SquadRun`) survives the wave. The packaged game starts a separate module worker for each fight. A handshake waits for the worker imports and colliders before sending the roster. A source checkout uses the document import map and runs the same simulation locally. A worker that cannot start also has this fallback.

`SquadSession` runs the real Arena session at 60 Hz with a maximum of six catch-up steps. The host flies the ordinary player ship. `squadPilot.js` attaches pilot controls, fitting, devices, rack state and damage attribution to each guest ship. NPCs, terrain, objectives and hit decisions all stay on the host. A disconnected pilot’s copy of the ship stays in that world and takes wingman orders until the connection returns.

The lobby gives every browser only its own options during fitting. Each clear sends a complete resumable checkpoint before the next ready room. It excludes connection tokens, simulation objects and unselected equipment definitions. A fresh worker loads the equipped hulls, escorts, fighters, allies and transports for the next site.

### Network and controls

- The ordered channel handles admission, equipment, calls, events, projectile births, changing actor definitions and checkpoints. A new stream gets an ordered baseline before any transient frame. The native bridge carries the same payload.
- At 20 Hz the host sends binary motion frames on the unordered channel. Each has a round, stream identity, tick and roster revision. A frame gives the current roster, poses, live projectile IDs and guided rounds. It needs no previous motion frame. Shots that travel straight use the host's starting pose, velocity and lifetime. Wreckage, damaged mounts, drones, warnings and contact effects follow the host.
- The pilot's own ship gets full hull, shield and energy values plus acknowledgement of the last accepted input. The predictor uses the same fixed-step flight model, replays at most 150 ms of unacknowledged input and blends position errors below two units over 100 ms. Large corrections apply immediately. Deployment follows the scripted track until the wing reaches the field. Blackouts and stale links suspend prediction.
- A trigger press plays the initial gun cue locally. The host decides whether it hit. Guest gun compensation is bounded at 150 ms. Local prediction never edits another ship or the saved loadout.
- Guests send held controls at 30 Hz. Edge commands, trigger changes and steering transitions are sent promptly. A press and a release that arrive on the same host step still produce a single trigger pull.
- Missing wingmen and failed radio deliveries never block a launch. A ready-room clock sends only seconds remaining. A pilot who has readied can stand down to change equipment before the host launches.

See [multiplayer host cost](multiplayer-host-cost.md#squadron-run) for measurements and limits.

## Verification

Run the browser checks against a served package by setting `VR_BASE_URL` to its root. They use muted clients, independent profiles and local WebRTC connections. They disable public signalling and external ICE servers. The nearby-room check starts its own local server from `dist` when `VR_BASE_URL` is unset.

| Check | What it exercises |
| --- | --- |
| `VR_FOUR=1 VR_WEBKIT=1 VR_TOUCH=1 VR_RECONNECT=1 VR_RELOAD=1 VR_BOUNDARY=1 VR_RESUME=1 npm run test:browser:squadron` | Ready room, touchscreen gun cues, four-second rescue, mid-flight reconnect, rejoining after missing the first checkpoint, new host, wipe, rematch, capital selection and final results. The knockout, meeting position and level boundary are staged. |
| `VR_SQUAD=1 VR_SQUAD_RELOAD=1 node tests/browser/multiplayer-nearby.mjs` | Discovery, host approval, a WebKit reload in combat and a room-code guest returning across the first clear. Run with the local room service. |
| `VR_WEBKIT=1 VR_SQUAD_LEVEL=12 node tests/browser/squadron-encounters.mjs` | Both cockpits load the correct field, use the same time as their hazard animation, and see the same target call. Also covers levels 16, 18, 19 and 23 by changing the level number. |
| `VR_WEBKIT=1 VR_DROP=15 node tools/playtest/probes/squad-live.mjs` | Two clients aim and fly using pilot commands through the first battle. Drops 15% of transient guest updates. No staged hits or clears. |
| `VR_WEBKIT=1 node tools/playtest/probes/squad-chain.mjs` | One room across all 25 levels with a late arrival on level nine. Checks local saves, worker replacement and graphics resources. Each victory is staged. |
| `node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/squad-run.mjs` | Seeded combat with two, three and four synthetic pilots. Each report identifies any forced advance. A timeout counts as an incomplete fight. |
| `node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/squad-net.mjs` | Four-seat traffic at levels 10, 15 and 25, including 5% and 15% loss trials. |

The browser checks cover loading and progression. They leave human win rates and physical iPhone 11, SE 2 and Pixel 8a performance open.

### Encounters to try with friends

- **Level 4, Barrage.** Check the reactor penalty before fitting a higher-tier gun. Put a mark on the fire-control dish, break hard on the warning, and brake before the hull. The two-pilot simulation survived on seed 175 and lost on 718. The four-pilot wing cleared both.
- **Level 13, convoy.** Split the wing between torpedo interception and fighter cover. Both crew sizes protected the convoy on both seeds.

These were isolated fights. Earlier victories were staged to reach the intended level, with ordinary ship and equipment offers. The pilots used live controls for each measured fight. Reproduce the checks with the following command.

```sh
SEEDS=718,175 PILOTS=2,4 LEVELS=4,13 ISOLATE=1 SECONDS=240 TRACE=1 DISCIPLINE=1 TIER_SAFE=1 STANDOFF=1 \
  node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/squad-run.mjs
```

## Owner decisions (2026-12-08)

- **Name:** Squadron Run.
- **Hard mode:** stays, without revives.
- **Joining between levels:** catch-up picks, one per decision stage already passed.
- **Score:** damage dealt, measured against the pilot's own ship strength, in co-op and in solo Arena. Damage taken plays no part; a knockout in Squadron Run costs 1,000. One shared record table.
