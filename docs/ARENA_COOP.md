# Squadron Run: co-op Arena Run

Status: design accepted (2026-12-08). Only the score rule is built (solo Arena, see Score and record); co-op itself is not.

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

- Every group gains **one fighter**. It copies the group's most common pilot spec. An ace slot never multiplies: the copy is the veteran version.
- The live hostile-fighter limit rises by **1** (3 → 3 + E, Act V 4 → 4 + E). The Act V ace limit rises by 1 only from E = 2.
- Capital ships, frigates and carriers gain **+50 % hull and shields**. Subsystem values scale with them, and the Barrage, lance and hangar timings stay the same.
- The next group arrives when **E + 1** survivors remain, instead of one.
- Objective timers (Convoy, Strike) stay as they are. The squad gets more firepower, not more time.

Humans fly better than the AI wingman they replace. The squad probe (see "Measuring") checks the result against the solo duration targets with Ace bots standing in for humans. The +1 fighter and +50 % values are starting numbers, and the probe decides the final ones.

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

A human whose hull would reach zero is **knocked out**, not destroyed. This reuses `powerDownRunWingman`: the hull is floored at 1, the ship goes dark and unarmed, it drifts, and hostiles stop targeting it.

- **Revive:** a squadmate brings their ship within **150 units** of the knocked-out ship and stays below **80 speed** for **4 seconds**. Hull damage to the rescuer restarts the 4 seconds. The revived pilot comes back with **30 % hull** and empty shields.
- **Once per level:** a pilot knocked out a second time in the same level stays dark until the level ends.
- **Wipe:** the run ends when every human is knocked out at the same moment. AI wingmen keep their solo rule and never count towards a wipe.
- **Hard mode** (owner: keep it): no revives. A knocked-out pilot is out until the level ends, and a wipe still ends the run.
- **Level end:** knocked-out pilots return at their floored hull and recover through the normal `recoverRun` rule.

These are taught without on-screen instructions (no meta-text):

- The knocked-out pilot's ship transmits a distress loop on the radio. Their callsign and "Mayday" come in through the existing comms channel.
- Teammates see the existing hollow-diamond marker on the dark hull.
- The rescuer's own-ship monitor fills a link bar while in range and slow, using the same cell style as THR.
- The dark cockpit keeps the canopy view and shows the squad on the radar. Its target monitor reads the rescuer's distance.

### Talking to each other

There is no voice chat. Two quick calls go through the existing radio channel and use the pilot's stock voice:

- **Mark:** shares the caller's locked target. Squadmates see the bracket get a small corner tick.
- **On me:** a hollow marker on the caller for 5 seconds.

On desktop the calls are two keys. A controller uses the D-pad. On touch, a long press on the target monitor sends Mark, and the same gesture with no target sends On me. Calls share the 9-second chatter gap but never block mission lines.

### Dropping, rejoining, leaving

- **Mid-level drop:** the dropped pilot's ship continues under wingman AI with the aggressive order, so the squad keeps its strength. If the pilot reconnects with the same seat token, they take control back at the next snapshot.
- **Joining between levels:** a new pilot can take a free seat in the ready room and starts with the current tier's stock hull. They get one reward pick for each decision stage already passed, so they arrive with a fitted ship but no hidden colour.
- **The host leaves:** v1 does not migrate the host. After every cleared level the host sends the run checkpoint (all pilots' saves and the run state) to every guest. Any pilot can then host a resume from the last cleared level. Missing pilots' ships become AI wingmen.

### Score and record

The score rewards active play (owner). Damage a pilot's own weapons deal to opponents earns points measured against that pilot's own ship strength: each hit adds `dealt / (shield + hull capacity)` of the hull flown at that moment, overkill excluded, and dealing a whole own ship's worth earns 250 points (`SHIP_WORTH_POINTS`). A light hull therefore earns more for the same damage. Damage taken plays no part. Solo Arena already scores this way (`runScore` in `arenaRun.js`, fields `dealt` and `dealtWorth`).

Each pilot gets their own score: the squad's cleared levels, victory bonus and time, plus their own damage dealt, minus their own missiles, minus **1,000 points per knockout** (a level's worth). Because damage is measured against each pilot's own ship, pilot scores in a squad compare directly with solo scores, so there is one record table; each record notes its squad size. The result screen lists each pilot's score, damage dealt, kills, knockouts, revives given and levels flown.

## Architecture

### One simulation: the real Arena session on the host

The PvP mode's `MatchWorld` is a lightweight, pilots-only simulation:

- It has no NPC ships, capitals, objectives or wreck cover (`matchWorld.js:157-159`).
- Porting the Arena Run into it would duplicate every capital-ship and objective rule and let the two drift apart.

So the host runs the real `GameSession` with `save.arenaRun` instead. It already runs headless in Node tests (`tests/helpers/session.mjs`, `tools/playtest/probes/simulation-cost.mjs`). One measurement of a carrier wave on an M3 Pro gave 0.69 ms mean, 1.6 ms p95 and 12.6 ms max per step, with 390 KB allocated per step. That is about 2–10× a PvP step, and both the peak and the allocation need work before a phone can host.

**Remote pilots in the session.** Today the session has one `save.player`. Guests become *piloted ships* in `session.ships`:

- **Flight:** each guest's ship is driven by a pilot command through the same `stepPilotFlight`/`flightDynamics` model the PvP bots and pilots use. It does not use NPC steering.
- **Weapons:** guns, groups, racks, locks and the BREAK cue follow the player-fit rules, with the same `hitWeapon`, `critEvery` and `siphon` handling at impact as the host's own ship.
- **AI awareness:** hostile AI targets humans and AI wingmen alike. Range control, sweeps and callouts treat every human as "the pilot", so the nearest unseen human is swept.

**What stays on the host only:** the fixed 60 Hz accumulator, AI, roadmap, objectives, wreck physics and damage. Guests never simulate other ships.

### Network

The PvP transport is a single reliable, ordered channel carrying JSON at roughly 600–800 bytes per ship and 250 bytes per projectile. An Arena level has up to about 20 ships plus wreck sections and missiles. At that rate each guest would need about 2.5 Mbit/s and the host would upload three times that. The co-op transport changes three things:

1. **Two channels.** Snapshots go on an unordered, unreliable WebRTC channel (`maxRetransmits: 0`). Events and the checkpoint go on the existing reliable channel. The native LAN bridge gets the same split.
2. **Binary, quantised snapshots at 20 Hz.** Each ship sends:
   - id (u16)
   - position (3 × f32)
   - smallest-three quaternion (4 bytes)
   - velocity (3 × i16 at 1/16 unit/s)
   - shield and hull fractions (u8 each)
   - a flags byte (afterburner, dark, cloaked in gas, hit flash)

   That is about 34 bytes per ship. Ships that haven't changed are sent at 5 Hz. Capital subsystems, hangar doors, Barrage racks and Heimdall charge state go out as reliable events only when they change.
3. **Projectiles from events.** A gun burst is a reliable event: shooter, mount, tick, seed and aim. Guests spawn its visual bolts locally and step them with the same straight-line flight, so cosmetic bolts can be dropped under load. Hits, impacts and kills are host events.
   - Guided rounds (missiles, torpedoes, Barrage rockets after the re-lead) are replicated as small entities at 10 Hz.
   - Wreck sections send pose at 10 Hz while moving, then a final rest pose. Break-ups are seeded (`createShipExplosion` picks from its seed), so guests reproduce the visual from seed and hull.

Target budget: **≤ 25 KB/s down per guest** in the busiest level (Act V, 4 humans, frigate), and **≤ 80 KB/s up for the host**.

### Guest responsiveness

Guests in PvP see their own ship only after a round trip. A co-op shooter needs better:

- **Own-ship prediction.** The guest runs `stepPilotFlight` locally on its own inputs, which is the same deterministic model the host uses. Each snapshot carries the last input sequence the host applied. The guest rewinds to that and replays what's left. Corrections under 2 units blend over 100 ms; larger ones snap.
- **Local muzzle feedback.** Muzzle flash, sound and recoil play at once. The host decides hits.
- **Lag compensation for guest guns.** When a guest's burst event arrives, the host rewinds hostile poses by that guest's measured one-way delay plus the interpolation delay, capped at 150 ms. It tests the burst there. This is PvE only, so rewinding NPCs is never unfair to another human.
- **Everything else** is interpolated 100 ms behind the latest snapshot, using the existing `prevPosition`/`prevRotation` slots.

### Host

- **v1:** the authority runs on the host's main thread, with a recommendation in the lobby. Desktop/laptop or a phone at least as fast as a Pixel 8a is marked "best host". An A13 iPhone can join but is not offered as host for 3–4 pilots until it has been measured on device.
- **v2:** move the session authority into a module worker, as the PvP host already does (`matchHostWorker.js`, `docs/multiplayer-host-cost.md`).
  - Prerequisites: `updateSimulation` must stop calling `renderer.updateWorld` directly (`game.js:3153`), and the three guarded renderer touches in `arenaBattle.js` must become events.
  - Before phones can host, per-step allocation (390 KB) has to come down.
- **Memory:** every device loads every human hull model plus the level's roster. The SE 2 (3 GB) run with four different tier-3 hulls at level 25 is a release gate.

## Measuring

- **`squad-run` probe** (new, after `arena-progression.mjs`): runs all 25 levels with N = 2, 3, 4 on three seeds. Ace bots stand in for the extra humans, through the same piloted-ship path.
  - Records per level: duration, damage absorbed, knockouts, revives, wipes and peak live hostiles.
  - Target: median duration within ±15 % of the solo target for that act, and no wipe before Act V with Ace stand-ins.
- **`squad-net` probe:** measures bytes per second per guest and for the host, snapshot loss tolerance at 5 % and 15 % packet loss, prediction corrections per minute and input-to-visible latency on the guest.
- **Host cost:** extend `docs/multiplayer-host-cost.md` with the Arena session, at levels 10, 15 and 25 with 4 pilots. Report mean, p95 and max step, plus heap per step.
- **Devices:** a physical iPhone 11 and SE 2 as guests through level 25. Then a Pixel 8a hosting a 4-pilot run.
- **Parity:** a solo run and a 1-human squad run with the same seed give identical encounter outcomes. With N ≤ S, scaling must be a no-op.

## Phases

1. **Spike:** a headless `GameSession` flies two piloted ships from command streams through level 1 in Node. A parity test checks a 1-pilot squad run against the solo run.
2. **Two pilots, fighters only:** the binary snapshot, two channels, own-ship prediction, ready room, per-pilot rewards, revive and wipe. Levels without capitals play; the others are locked.
3. **Capitals and objectives:** subsystem and hangar events, guided-round replication, scaling by E, and all 25 levels.
4. **Four pilots and phones:** worker authority, allocation work, device gates and host recommendation from measurements.
5. **Resume:** the checkpoint goes to every pilot and any pilot can host the resume. Join between levels with the catch-up picks.

## Owner decisions (2026-12-08)

- **Name:** Squadron Run.
- **Hard mode:** stays, without revives.
- **Joining between levels:** catch-up picks, one per decision stage already passed.
- **Score:** damage dealt, measured against the pilot's own ship strength, in co-op and in solo Arena. Damage taken plays no part; a knockout in Squadron Run costs 1,000. One shared record table.
