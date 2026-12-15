# Career combat and pay review

## Whole groups and combat pay

New warrants, faction patrols, gate nests and port raids use version 3 plans. The former variable scouting groups become **2+2 / 3+3 / 3+3+3** by tier. The mark arrives with the last group. The five-second warning starts with one fighter left or none, or 20 seconds after arrival if more are still fighting. The whole incoming group must fit under the four-fighter limit. Accepted version 3 jobs retain the original seeded roster across the tuning change. Versions 1 and 2 retain their groups, seeds and fees. English and German boards and briefings omit opponent counts. Pricing still uses the posted escort count.

Ordinary raids use the same group sizes, stepping at .45 and .70 danger. Capital traffic and rival equipment keep their previous regional rolls. Salvage claims keep their cargo-dependent opening and carriers keep their own deployment. The group still waits through a demand. Fresh attackers jump in at 1,500–2,000 units. The renderer starts the shared flash and braking streak even if the pilot is looking away. Jumping fighters follow the pilot until first clear sensor contact or 18 flight seconds, whichever comes first. Normal tracking and search rules then resume. Standoffs and hiding still work.

### Career pacing and exits

A fresh fighter enters at combat speed on an intercept. One wingman takes a crossing approach. The support timer yields after four seconds without a shot. The pilot can complete a return turn under grazing fire, subject to clearance, power, missile evasion, friendly fire and the actual gun solution. Range recovery ends after 3.5 seconds. Terrain cover uses its own checks. The near-miss distribution and hostile shield multiplier are unchanged.

The posted mark keeps its grade and hull. Tier I opens with Balors and fields one Morrigan in the final group. Later flights add veterans and aces. An authored mark's surviving escorts leave on a five-second timer. If a mark escapes, revisit the site to find it again. A surrender that still needs boarding keeps the job open.

Work ambushes use the lowest of regional tier, ship tier and exposed value. Under 400 cr permits a single attacker, 400–2,399 cr caps the fight at tier II and 2,400 cr or more allows tier III. Sealed units contribute 400 cr each. Tier I has no reserve. Higher tiers need a contested opening before the reserve can arrive. A blocked drive can suggest a clear port or gate bearing. Normal alignment, obstacles, pursuit and recovery rules still apply.

The false call brings a decoy and a flanker. A tier I debris escort draws a single pursuing pair. Wreck attackers start six seconds after the recovery begins. Repair, power and cargo calls keep the entry off the caller's centreline. The claimant chosen in a dispute remains protected if the opposing crew surrenders.

Hostile Heimdall and Tacita patrols commit a steady veteran first. An aggressive ace screens for ten seconds before attacking. Brigid's first pair answers at once and remaining escorts answer fifteen seconds later if present. Career Skidbladnir leaves twenty seconds between pairs with four fighters maximum. The first Red Njord broadside or Barrage salvo releases the ordinary reserve timer. A tier II reserve supporting a corvette has a veteran and two novices. Home guards give a radio warning on arrival.

Use `node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/career-fun.mjs` to measure combat. The seeded pilot panel uses full career simulation at 60 Hz. Set `SCENES=raid1,raid2,raid3` for a subset or `PANEL=review` for a separate results directory. Each AVERAGE pilot also flies an independent escape attempt. The historical comparisons below describe their named builds.

### Matched solo hunter runs

Arrows compare `7b7eca12` with the final combat and route changes. Each cell gives the earlier result followed by the new result.

| Tier | Paid on booked leg / booked | Seconds | Ships | Hull damage | Shield damage | Tows / departures | Operating cr/min |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| I | 15/15 → 8/14 | 45.5 → 61.1 | 2.3 → 4.0 | 4.9 → 95.2 | 166.6 → 267.3 | 0/29 → 7/31 | 6,505 → 2,071 |
| II | 13/13 → 11/14 | 51.2 → 37.4 | 5.5 → 6.0 | 10.7 → 19.4 | 262.1 → 322.0 | 0/32 → 4/35 | 9,110 → 6,004 |
| III | 16/16 → 10/16 | 61.5 → 54.4 | 7.2 → 9.0 | 14.7 → 65.0 | 426.0 → 513.9 | 0/24 → 8/33 | 28,125 → 9,966 |

The solo hunter took the first eligible local warrant. It started with a Hestia at Helix and bought utility upgrades as funds allowed. Higher tiers started with a fitted Mercury at Rivet Yard and a fitted Artemis at Slatefall. The script prioritizes the mark, tracks a simple lead at up to 1.2 radians per second and fires guns within 450 units for up to 65 of every 90 ticks. It boards surrendered ships, uses no missiles and has no evasive routine. Its aim is precise. There is no selectable human skill level.

The archived career harness ran sequentially at 60 Hz with seeds 4242–4244, 15 minutes per seed and tier plus the last leg. Fight means cover booked jobs paid on that leg, from first arrival to closure. Ships count distinct roster slots. Damage sums decreases each step, including damage later repaired or recharged. Tows and income cover every departure, including repositioning, losses and later payments on resumed jobs. Operating income includes service costs, menus and films and adds back one-time equipment purchases. No leg timed out.

This pilot lost frequently, especially in tier III. Fight lengths exclude failed attempts, so shorter wins can coincide with more losses. The small sample and the cost of tows make these rates sensitive to the pilot’s tactics. The roughly 25% cut applies to individual fees. The larger rosters also change contract totals and flight bounties.

### Prologue

Headless flights at seed 4242 used the same steering and burst fire, actual companions and wrecks, and skipped dialogue playback. Damage is cumulative.

| Fight | Roster before → after | Ship | Outcome | Seconds | Hull / shield damage |
| --- | --- | --- | --- | ---: | ---: |
| Ash Moth | 1+1 unchanged | Stock Hestia | Return to Vesper | 148.5 | 0 / 12 |
| Cruiser rescue with Paul | 2+1 → 3+3+3 | Stock Hestia | Reached Paul’s transmission with 89 hull | 202.0 | 288.9 / 621.1 |
| Recorder with Paul and Rin | 3+2 → 4+4+4 | Stock Hestia | Lost in group two after eight arrivals | 79.3 | 200 / 353.8 |
| Same recorder fight | 3+2 → 4+4+4 | Fitted Mercury | Cleared all twelve and reached delivery | 92.4 | 0 / 537.9 |

The recorder with Rin alone keeps 3+2. The Redwake patrol still allows hiding or fighting 3+3. Ash Moth retains the boarding lesson and unique loot.

### Current pay ledger

Credits before existing multipliers. Freight, mining, salvage, survey and chart rates are unchanged.

| Combat term | Before | Now |
| --- | ---: | ---: |
| Warrant base / veteran / ace | 2,000 / 1,500 / 3,000 | 1,500 / 1,100 / 2,250 |
| Per hull tier above I / close escort or nest guard / rank | 2,500 / 3,000 / 300 | 1,900 / 2,250 / 225 |
| Intercept maxima I / II / III | 14,000 / 20,000 / 60,000 | 10,500 / 15,000 / 45,000 |
| Maximum III with relief before combat share | 72,000 | 54,000 |
| Per added scout or arrival, local | 300 | 225 |
| Per added scout or arrival, remote I / II / III | 700 / 1,000 / 1,500 | 500 / 750 / 1,100 |
| Port raid participation | 3,500 | 2,500 |
| Ordinary pirate / named mark | 100–300 / 600 | 75–225 / 450 |
| Per regional tier above I, hull tier / veteran / ace | 300 / 300 / 600 | 225 / 225 / 450 |
| Rival per meeting, warrant / flight | 700 / 300 | 500 / 225 |
| Lantern per survivor / Ash Gambit | 2,000 / 1,300 | 1,500 / 1,000 |
| Taking a side / skirmish | 1,500 / 1,000 | 1,100 / 750 |

### Hyperdrive encounters

The old calls used individual authored rosters or no attackers. The new route fights and direct drive ambushes use 4 / 6 / 9 fighters. Concord fields 3 / 5 / 8 against the Red Talons. Backing a disputed claim also leaves the rival claimant in the fight. Paying off a shakedown cancels the reserves. The recorder keeps its 20% ambush chance. Power and repair calls have a one-in-three chance of interruption four seconds into the job. The debris escort and cargo return now wait for the fight to end. Power, parts and smuggler transfers take 12 seconds alongside, pausing under attack. Peaceful payouts are unchanged.

Each entry shows **seconds and cumulative hull/shield damage** from contact to resolution, original → revised. Unmarked runs succeeded. A loss means the pilot was destroyed. A storm means the transport missed its 210-second deadline. A friendly hit ended the job unpaid. The original tier I convoy failed.

| Event | Tier I | Tier II | Tier III |
| --- | --- | --- | --- |
| Convoy | 63.4s 0/12 failed → 53.4s 200/277.7 loss | 29.4s 0/0 → 41.9s 0/393.6 | 29.4s 0/0 → 52s 315/545.9 loss |
| Wreck with raiders | 10.3s 0/0 → 69.1s 200/231.2 loss | 7.2s 0/0 → 60.9s 0/340.8 | 6.7s 0/0 → 65.4s 177/576.9 |
| False mayday | 55.9s 148.8/262.8 → 57.2s 200/252.5 loss | 23.3s 0/231.6 → 50.4s 0/388.8 | 19.1s 0/290.4 → 50.3s 315/544.3 loss |
| Reactor | 0s 0/0 → 69.6s 200/307.9 loss | 0s 0/0 → 57.8s 200/405.5 loss | 0s 0/0 → 99.9s 220.5/609.4 |
| Crew repair | 56.4s 0/0 → 69.6s 200/307.9 loss | 56.4s 0/0 → 57.8s 200/405.5 loss | 56.4s 0/0 → 126.9s 220.5/609.4 |
| Debris escort | 122s 0/52.1 → 210s 62/344 storm | 119.5s 0/312.1 → 190.3s 0/706.1 | 119.4s 0/342.1 → 210s 0/573.8 storm |
| Cargo return | 23s 0/0 → 6.2s 0/3.5 friendly hit | 16s 0/0 → 71s 67.7/391 | 14.5s 0/0 → 57s 315/573.9 loss |
| Back claimant A | 12s 0/0 friendly hit → 63.3s 200/285.5 loss | 3.1s 0/0 → 3.6s 0/0 friendly hit | 3.1s 0/0 friendly hit → 3.6s 0/0 friendly hit |
| Back Concord | 26.4s 0/0 → 50.4s 0/144 | 11.9s 0/0 → 44.4s 0/244.8 | 11.9s 0/0 → 58.9s 203/573.1 |
| Smuggler handoff | 0s 0/0 → 11.9s 0/0 | 0s 0/0 → 11.9s 0/0 | 0s 0/0 → 11.9s 0/0 |
| Recorder ambush | 21.2s 0/72 → 111.9s 180/393.6 | 11.9s 0/84 → 41.9s 0/352.8 | 11.4s 0/0 → 68.4s 280.4/639.4 |
| Bounty sighting | 22.7s 4/200 → 94.5s 200/332.6 loss | 14s 0/144 → 31.9s 0/340.8 | 11.9s 0/0 → 50s 315/547.2 loss |
| Drive ambush | 37.9s 0/180 → 68.3s 200/305.6 loss | 56.8s 0/402 → 39.7s 0/304.8 | 34.9s 0/330.6 → 30.1s 315/490.7 loss |

These are single matched headless runs per cell at 60 Hz with the same solo pilot, stock Hestia and fitted Mercury and Artemis. World seed 4242 and call seed 18 select both the recorder ambush and interrupted work. With seed 17, uninterrupted power and crew work took 11.9 and 56.4 seconds in every tier with zero damage. The first work tick can fall inside the first half-second. The original code was loaded from `7b7eca12`.

Calls began 120 units away. The pilot took the first setup except for the returning raiders at the wreck and the escorted sighting. It took cargo for an unlocked den, recovered wreck contents on approach and held position to fire during the debris run. The clock excludes approach and dialogue. The handoff ends when the delivery contract starts. The drive ambush skips the demand to time combat. These runs show the cost of standing and fighting, including early losses and accidental hits on civilians. They do not estimate win rates.

---

## Historical review before version 3

The following measurements and tuning ledger describe the earlier build at `7b7eca12`. Arrows compare release 0.8.2sn at `02f57783` with that build. The tier III follow-up below compares the two rounds of pay tuning.

### What the pilot encounters

| Tier | Paid fights | Fight, seconds | Fighter, seconds | Ships per fight | Pilot damage | Tows / hunter departures |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| I | 41 → 27 | 16.6 → 47.8 | 12.8 → 31.6 | 1.4 → 2.4 | 141 → 223 | 0/72 → 7/59 |
| II | 32 → 28 | 18.0 → 50.1 | 6.9 → 15.7 | 2.7 → 5.4 | 141 → 287 | 0/89 → 0/62 |
| III | 38 → 27 | 27.3 → 62.5 | 5.4 → 13.1 | 3.4 → 7.4 | 253 → 438 | 2/72 → 5/54 |

Fight length runs from the first group in radar to the last required defeat. A mark ends its warrant and remaining escorts withdraw. The fighter column measures mean time from entry to defeat, including approach and surrender. Fighter lifetimes can overlap. The release log recorded the last active tick for each fighter. To exclude escaping escorts consistently, the calculation counts the mark, every patrol fighter and companions that left combat more than 0.05 seconds before the warrant closed. Damage sums decreases in the pilot’s combined shields and hull each simulation step. It includes damage subsequently repaired or recharged.

Time, roster and damage means use paid fights. Tows cover all departures, including repositioning. The highest simultaneous fighter counts observed in the hunter runs were 2 → 3, 3 → 4 and 2 → 4. No hunter or freight leg hit the harness timeout. The largest difficulty increase for a new pilot was in tier I. The stock starter still won the scripted prologue fights.

| Prologue fight | Ships | Seconds | Pilot damage | Losses |
| --- | ---: | ---: | ---: | ---: |
| Ash Moth | 1 → 2 | 10 → 77 | 0 → 0 | 0 → 0 |
| Rescue Paul | 2 → 3 | 25 → 49 | 0 → 60 | 0 → 0 |
| Recorder | 4 → 5 | 74 → 104 | 292 → 244 | 0 → 0 |

These are single headless flight simulations at seed 4242, from combat start to the next quest step, with steering, guns and boarding enabled and dialogue playback skipped. Ash Moth includes capture. They reached the return to Vesper, Paul’s transmission and the return to Helix respectively. The patrol also supports hiding.

### Earnings

The target rates are 5,000 / 10,000 / 20,000 credits per minute. Operating income includes losses, repairs, ammunition, repositioning, menus, films and incidental income. It adds back one-time equipment purchases. The cash rows include those purchases. Tiers II and III start fitted.

| Work, cr/min | I | II | III |
| --- | ---: | ---: | ---: |
| Local hunter, operating | 7,887 → 4,711 | 16,324 → 10,294 | 36,630 → 19,834 |
| Local hunter, cash | 6,979 → 3,798 | 16,324 → 10,294 | 36,630 → 19,834 |
| Sealed freight, operating | 6,429 → 4,657 | 18,425 → 10,694 | 27,830 → 21,207 |
| Sealed freight, cash | 5,517 → 3,744 | 18,425 → 10,694 | 27,830 → 21,207 |
| Standard delivery contribution | 2,595 → 1,953 | 9,925 → 6,235 | 17,578 → 11,289 |
| Express contribution | 3,810 → 2,668 | 8,080 → 4,886 | 11,581 → 8,068 |
| Smuggling, operating | 5,774 → 3,824 | 20,216 → 11,017 | 35,723 → 19,903 |
| Local mining | 7,251 → 4,870 | — | — |
| Local salvage | 7,324 → 4,904 | — | — |
| Mining charter, estimated | — | 16,714 → 11,375 | 28,568 → 19,577 |
| Salvage charter, estimated | — | 19,708 → 13,490 | 35,035 → 23,892 |

The review used the archived hideouts harness, runs in sequence, seeds 4242–4244, no hires, 30 minutes per seed, tier and occupation. Each run finished its last leg. The hunter took the first eligible local procedural warrant, including faction patrols, and repositioned when necessary. Freight took the highest combined local delivery and express quote. Both use the same policy on both builds. Delivery and express contributions divide each type’s settlements by the shared freight run time. Freight tows across all legs were 0/82 → 0/70, 0/95 → 2/86 and 2/87 → 0/72.

The starter was a Wayfarer buying upgrades as funds allowed. The fitted Talon and Lancer flew in the Rivet Yard and Slatefall regions. Tier I’s longer fights and tow costs made a straight reduction to its intercept fee too severe. At a 6,000 maximum, the hunter made 2,853 cr/min before equipment purchases. Raising that maximum to 14,000 brought operating income to 4,711.

Smuggling used the same flight driver for a separate eight-minute sample per tier at seed 4242. Each departure took one generated dark run of 4 / 5 / 7 units on a fixed local circuit. The pilot switched off the transponder. All 22 release and 19 revised runs delivered. This measures a supplied route, excluding time spent unlocking or finding a den.

The field review ran 26 mining and 23 salvage claims per build at seed 4242, using the harness’s travel and handling allowances. Charter estimates use actual offers for the Prospector at Boreal and Atlas at Ember Quarry, charted round trips of 220 and 250 seconds, 45 seconds handling, and observed field work of 71 and 36 seconds for the 20- and 10-unit seams or 16 seconds for two salvage units. The estimates exclude interruptions and return-leg combat. Charter rates, especially salvage, can exceed par on an uninterrupted trip.

### Tier III pay follow-up

The same harness ran each flight in sequence under the policies above. The tier III baseline comes from the archived combat-depth review. Rates divide total operating income by total elapsed minutes, including the last leg.

| Work, cr/min | Before | After | Difference from 20,000 |
| --- | ---: | ---: | ---: |
| Tier III hunter | 17,801 | 19,834 | −0.8% |
| Tier III smuggling | 16,862 | 19,903 | −0.5% |
| Tier III sealed freight | 21,207 | 21,207 | +6.0% |

The dedicated intercept cap rose from 50,000 to 60,000, or from 60,000 to 72,000 with full relief. The combat multiplier stayed at 1.5. All 54 hunter departures matched the archived flight times, spawns and damage, including five tows. The pilot paid more for each tow because the fee takes 15% of available credits. Individual seeds returned 13,704, 29,294 and 16,861 cr/min.

Tier III smuggling lots of at least five units now pay 1,300 per unit, up from 1,000, before the existing 30% premium. All six seven-unit runs delivered. Standard and express freight kept the 1,000 cr rate per unit. All 72 freight legs matched the archived logs exactly.

The tier II spot check at seed 4242 returned 9,934 cr/min for 30 minutes of hunting and 11,017 for eight minutes of smuggling, unchanged in both cases. The archived hunter sample included 400 more credits in incidental bounties, so the comparison uses a fresh run on `51447b52`. Its complete flight log matched the revised run byte for byte, as did the archived smuggling log.

### Isolated encounters

| Credits per active minute | I | II | III |
| --- | ---: | ---: | ---: |
| Port raid with defenders | 12,491 → 4,160 | 19,376 → 6,642 | 27,191 → 12,012 |
| Ash Gambit convoy call | 8,717 → 3,625 | 13,163 → 6,126 | 13,953 → 6,667 |
| Faction patrol | Loss → loss | 145,535 → 37,396 | No posting sampled |

These are one-off combat checks at seed 4242, including flight bounties, from engagement to resolution. They omit travel, docking, maintenance and the long wait between events. They cannot be treated as repeatable career income. Port raids took 24 → 58, 21 → 56 and 19 → 53 seconds. The Haven ace patrol defeated the starter on both builds. The Nacre patrol took 18.5 → 52.2 seconds. No tier III faction patrol was available in the sampled boards. The convoy is one representative route event. Other event payouts are listed below.

### Entry audit

Minimum distance in units at placement, rounded to the closest unit, from matched seed 4242 fixtures. These are sample minima. The enforced limits for fresh combat arrivals are 1,500 and 2,000. The checks use the pilot’s current position and consume the renderer’s jump cue. Saved positions, already visible pilots changing sides, pre-existing ships beyond radar and physical hangar launches retain continuity.

| Entry path | Release | Revised |
| --- | ---: | ---: |
| Salvage ambush | 119 | 1,700 |
| Mining dispute | 150 | 1,700 |
| Jump point | 849 | 1,649 |
| Veil | 546 | 1,700 |
| Hostile corvette | 346 | 1,700 |
| Wardline | 1,180 | 1,700 |
| Thunderhead | 539 | 1,700 |
| Crucible | 721 | 1,740 |
| Jurisdiction hunters | 400 | 1,700 |
| Rival and escort | 1,200 | 1,700 |
| Sighting and escort | 656 | 1,700 |
| Hyperdrive intercept | 739 | 1,567 |
| Convoy distress | 1,208 | 1,700 |
| Direct warrant | 779 | 1,700 |
| Ambient raider | 780 | 1,700 |
| Following a local jump | 520 | 1,700 |
| Planned bounty | 774 | 1,700 |
| Port raid | 800 | 1,700 |
| Gate nest | 774 | 1,674 |
| Ash Moth, Paul rescue and recorder openings | 247 | 1,700 |
| Redwake patrol | 2,018 | 1,700 |

The moving-pilot regression advances four seconds into the warning, verifies that nothing has arrived, then checks every slot after the fifth second. The three full tutorial simulations saw reinforcement minima of 1,701, 1,746 and 1,656 respectively.

### Tuning ledger

All pay figures are in credits before existing multipliers unless specified. The gear, rarity weights, hull values, flight controls, steering, Arena tuning, campaign recordings and release version are unchanged.

| Combat setting | Release | Revised |
| --- | --- | --- |
| Hostile career and tutorial fighter shields | Fitted | 1.5 × fitted |
| Raid bands at danger .30 and .65 | 1 / 1–2 / 1–3 | 1–2 at equal odds / 2–3 / 2–4 |
| Ordinary raid groups | One | Up to three on entry, then one plus any fourth fighter |
| Warrant, patrol and port raid scouts | Some jobs had no scouts | Add one novice in I, two in II and III, or two novices and a veteran for III with no prior scouts. Add one novice to each prior scouting group. |
| Tier I Morrigan ace escort | None | One |
| Arriving / active fighters | 2 / 3 | 3 / 4 |
| Prologue ships | 1 / 2 / 4 / 5 | 1+1 / 2+1 / 3+2 / 3+3 |
| Wave radius / expanded radius / minimum | 800 / 1,200 / 500 | 1,700 / 1,900 / 1,500 |
| Generic fresh hostile placement | Authored offset, sometimes shortened to 80% or 60% | Keep valid 1,500–2,000 ranges, otherwise project to 1,700. Search at 1,900 and 1,600 as needed. |
| Ambient raid distance by index i | 700 + 90i + 0–140 | 1,500 + 100i + 0–100 |
| Jump intercept minimum | 700 | 1,500 |
| Local pursuit distance | 500 + 70i | 1,700 + 50i, recheck every 0.5 s if blocked |
| Hunters / random rival / contracted rival | 400 / 1,000–2,000 / 1,200 | 1,700 / 1,500–2,000 / 1,700 |
| Hideout / other bounty aim | 800 / 700–950 | 1,700 / 1,600–1,900 |
| Gate nest offset | 700 | 1,700 |
| Crucible guard post range | 100–1,200 | 1,500–2,000 |
| Prologue aim | 240 + 95i, patrol near radar edge | 1,700 with bearing and clearance checks |

The hostile bearing search adds vertical angles of ±45° and ±90° to the original 0° and ±15°. Fresh individual entries allow 25 units of clearance by default and check existing ships with 20 extra units. Warrant formations retain their own 45-unit clearance and 60-unit spacing. The warning lasts five seconds. In this historical sample, the timer allowed the next group immediately after a wipe, after ten seconds with one survivor or after thirty with more, subject to the live cap. A blocked wave expands its search after ten seconds and can use physically clear cover after twenty. Raid reserves cancel on payment, system change, departure, docking or travel beyond 3,000 units from the encounter. The story waits for Ash Moth’s defeat or capture before her reinforcement. Other scripted groups wait until at most one original fighter remains. Paying a demand cancels the raid reserve. Gate nest rosters retain their saved guard counts. Existing version-one warrant plans retain their original roster, slot seeds and fees.

| Price or fee | Release | Revised |
| --- | ---: | ---: |
| Trip / planet approach / rank | 4,500 / 1,500 / 500 | 3,000 / 1,000 / 300 |
| First gate / further gates | 4,000 / 3,000 | 3,000 / 2,000 |
| Full freight lot per unit I / II / III | 150 / 1,500 / 1,800 | 100 / 900 / 1,000 |
| Full smuggling lot per unit I / II / III | 150 / 1,500 / 1,800 | 100 / 900 / 1,300 |
| Smaller parcels per unit | 150 | 100 |
| Express bonus per charted second | 50 | 35 |
| Mining base / per unit | 10,000 / 550 | 7,000 / 350 |
| Assay supplement / per sample unit | 3,000 / 450 | 2,000 / 300 |
| Salvage base / per unit | 18,500 / 1,000 | 12,500 / 650 |
| Warrant base / veteran / ace | 2,500 / 2,000 / 4,000 | 2,000 / 1,500 / 3,000 |
| Each hull tier above I / escort | 3,500 / 4,500 | 2,500 / 3,000 |
| Dedicated intercept maxima | 8,000 / 30,000 / 60,000 | 14,000 / 20,000 / 60,000 |
| Maximum III with relief before combat share | 72,000 | 72,000 |
| Added scout or arrival, local | 500 | 300 |
| Added scout or arrival, remote | 1,000 / 1,500 / 2,500 | 700 / 1,000 / 1,500 |
| Pirate base / named mark | 170–420 / 900 | 100–300 / 600 |
| Flight bounty per regional tier above I, hull tier / veteran / ace | 500 / 500 / 1,000 | 300 / 300 / 600 |
| Rival per meeting, warrant / flight | 1,000 / 500 | 700 / 300 |
| Port raid | 5,000 | 3,500 |
| Survey or patrol report | 900–1,500 | 600–1,000 |
| Chart, before ×2.5 | 900 + 600 × danger | 600 + 400 × danger |
| Power / repairs, by variant | 1,200 or 900 / 1,800 or 1,200 | 800 or 600 / 1,200 or 800 |
| Escort / returned goods | 1,600 or 1,300 / 1,600 or 1,400 | 1,100 or 900 / 1,100 or 900 |
| Negotiation / taking a side | 1,400 or 1,500 / 2,200 or 2,300 | 900 or 1,000 / 1,500 |
| Skirmish base | 1,500 | 1,000 |
| Survivor pod / Ash Gambit | 2,000 / 2,000 | 1,300 / 1,300 |

Smuggling and express retain their 30% and 15% premiums on the trip and cargo fees. A seven-unit tier III station run at ×1.6 danger and rank zero quotes 16,000 for standard freight, 18,400 for express and 25,168 for smuggling before optional bonuses. A freight departure can combine multiple jobs. Charters use the revised field and gate fees. The recorded Lantern call still pays its promised 2,000 per surviving ship. Threatened cargo, optional contraband, equipment drops and trade prices keep their existing rules.

### Board reproduction and safeguards

At Helix in prologue free flight, seed 4242, board cycle 1, the release offered both public bounties `helix-1-5-26278` and `helix-1-6-38026` at Mourning Line. Both could be accepted. Tala Ulan “Glass Jackal” and Eli Vek “Hollowpoint” were distinct pilots. The closed gate skipped wave planning, so both jobs could spawn at the same encounter. Settling the first ID in isolation paid once and left the other active. A single kill paying two identical IDs was not reproduced.

The board now reserves a callsign, hideout or unordered lane across accepted combat jobs. A conflict uses another site in the same system where possible. Different boards cannot sell the pilot a second claim on an accepted fight. Stale offers face the same check at acceptance. A system with too few safe lanes fills a competing sweep slot with freight. The prologue now uses the same wave ownership and settlement rules as other careers.

### Files and verification

- The rules live in `AGENTS.md`. The board and reward formulas live in `missions.js`, `warrantPlan.js`, `distressData.js`, `distressEvents.js`, `careerMemory.js`, `careerWaves.js` and `game.js`.
- Entry and durability changes also touch `careerDanger.js`, `combatTravel.js`, `jumpArrival.js`, `exploration.js`, `locations/crucibleFlight.js`, `locations/veil.js` and the physical carrier-launch branch in `arenaBattle.js`.
- `tutorialCampaign.js`, `tutorialRuntime.js`, `tutorialText.js`, `i18n-de.js` and the silent rows of `authoring/voice/script.json` track the new objectives. All spoken rows were compared with the checked-in inventory and matched.
- `tests/integration/career-arrivals.test.mjs` and `career-contract-conflicts.test.mjs` cover entry and conflicting contracts. The existing career, tutorial, save, collision, equipment and targeting fixtures account for the longer approach. Browser tutorial scripts advance through both waves. The flight review used the headless simulation. Browser rendering and phone performance were not measured.

The final `npm test` run passed all 2,325 tests with no skips. The isolated collider rerun passed all 56 tests. Both used temporary links for the eight missing authoring support directories. The links were removed after each run. `npm run build` packaged the runtime successfully. No deployment, push or release was performed.
