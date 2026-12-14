# Career combat · Phase 2

**ACE won 221 of 243 fights, up from 177. AVERAGE won 109, up from 71.** The most consistent gains came from restoring a break between groups, preventing accidental forfeits and getting the prologue wing to finish damaged attackers. The pressure and pacing targets remain open. No scene passes every ACE test on every seed.

[Before and after](#before-and-after) · [Unmet targets by scene](#unmet-targets-by-scene) · [Scorecard](#scorecard) · [Individual trials](#combat-and-economy) · [Phase 1 inventory](phase1.md#inventory-and-triggers)

|Matched measure|Phase 1|Phase 2|
|---|---|---|
|ACE wins / 243|177|221|
|Scenes won on all ACE seeds / 81|47|69|
|AVERAGE wins / 243|71|109|
|Successful early escapes / 243|230|240|
|Mean ACE dead time, %|44.4|45.5|
|ACE gaps of 4–15 seconds / observed gaps|10/203|144/196|
|ACE fights with any enemy silent >10 s anywhere|215|172|
|Active hostiles left after ACE victories|6|1|

The sample includes all four deterrents. Guard timeouts count as denied victories. For Heimdall and Tacita, “ending low” means at most 50% combined health on every winning seed. For work ambushes, I used 400 and 2,400 cr as exposure thresholds and valued each sealed unit at 400 cr. Each scene has the same weight regardless of how often it occurs in a career. The same three seeds test the same branches. These results describe the scripted pilots and cannot establish how often a human pilot would win or whether the fight feels good.

## What changed in play

- **ACE wins** 6 → 12 across twelve rescue, recorder and Redwake trials. Rescue takes 137.5–147.9 seconds and the full recorder wing takes 122.5–158.3. All twelve now finish within 180 seconds.
- **Work ambushes** 10 → 21 for ACE and 3 → 16 for AVERAGE across 21 fights for each pilot. All 21 early departures succeeded.
- **Route calls** 8 → 15 ACE wins in fifteen trials. No betrayal in the final panel for these five calls. The dispute keeps the original sides after surrender. Collision damage remains real. It no longer creates a weapons offence against a protected caller.
- **Traffic** Red Njord and the Barrage go from 3/6 to 6/6. The first broadside or salvo must occur before the reserve. With a capital present, a veteran leads the tier II reserve instead of an ace.
- **Chapter one** ACE stops all three couriers at 29.2–44.5% health. Kestrel defeats all three committed pilots and the three retreat trials escape. Paul survives all three ACE runs. Once his last threat clears, his retreat takes 5.0 seconds.

## Remaining problems in priority order

1. **Time outside the firing envelope.** Only 24/243 ACE fights and 85/243 AVERAGE fights keep dead time below 30%. Across ACE runs, 15.5 seconds go to closing on visible contacts, 9.2 to finding or turning to them and 3.9 to waiting with nobody active. The 1,500–2,000 entry shell, intact groups and five-second warnings impose a minimum. A 60-second three-group fight with three six-second approaches and two five-second empty warnings already spends 28 seconds outside forward-gun range. The pilot also loses sight on crossing passes. Shorter fights can make this percentage worse.
2. **Long silent passes.** 192/243 ACE trials still have a hostile in gun range without firing for more than six continuous seconds. The old ten-second flag included travel, cover and hails. A short support window, repeated reactive breaks and a long range-recovery leg also cost real shots. The new AI shortens its extension, lets a delayed pilot finish a turn and removes the support timer as a veto after four seconds. It keeps physical turn rate, gun arcs, reloads, terrain, deliberate near misses and friendly-fire checks. A target inside geometric range can still be behind the ship, screened by a wingmate or hidden by a wreck. The two scorecards use different silence tests. The summary compares the original test on both builds.
3. **Pressure is uneven.** 66 scenes miss their ACE health band on at least one seed. Health is the actual combined remaining hull and shields, including recharge and friendly repair. Rescue ends at 74.0, 62.6, 100.0% and the full recorder fight at 52.0, 100.0, 67.0%. Ending at full health can follow heavy earlier damage. Heimdall wins for ACE are 59.2, 35.5, 66.3%. Tacita gives 75.8, 0.0, 46.0% including the loss. Both meet the win threshold and miss the low-health test. Skidbladnir has a low finish of 17.5%. Changes to the shield multiplier, enemy count, payoff, loot odds and pirate Artemis rule were outside this pass.
4. **Committed losses and exits.** The tier I lane bounty and Mourning Line field warrant can suspend during pursuit. Mourning Ledger has one loss and one suspension. A rival escapes once. Shakedown, Brigid and Red Brigid each still cost one ACE ship. In the early-exit test, hyper2 seed 9007 survives but is followed across jumps. Veil seed 718 stays alive behind a blocked drive path. Mourning Ledger seed 9007 dies while trying to align. All three Shardbelt warrant escapes and all three Crucible escapes succeed. The new field suggestion checks the path to a port or gate at request time. Moving debris can close it again.
5. **Last kill and actual clearance differ.** 43 ACE rows fail the literal last-kill rule. An earlier kill followed by a surrender, capture, or a later group can score a long delay even when the objective pays immediately. ACE clear delays over three seconds occur on ‘minefield’, ‘mourning-ledger’, ‘cinder-crown’, ‘sighting’, ‘paul’. The marks need boarding or a stopping shot. Paul explicitly needs five quiet seconds. An armed Blade remains after one tier II port victory, seed 718. The pilot hit a responding patrol during the fight. The three named escort jobs no longer leave active escorts on payment.
6. **Hard limits and special cases.** A survivor still fighting 15 seconds after its two wingmates went down can overlap the incoming group after the warning. A four-ship flight waits for room under the four-fighter cap. Ash Moth and the second Balor cannot meet the two-hull target. Accepted old plans keep their posted rosters. The Kestrel blockade holds station by design and cannot be beaten. Gatehouse's cruiser survives all six trials, but the pilots also survive to the cutoff. The guard therefore denies a win without compelling flight. A stationary guard and physical launch rails can register as idle or still. The courier can be scuttled in about 31 seconds, below the general minimum, while meeting its engine and health targets.

### Where the rules live

- `src/game/warrantPlan.js`, `careerWaves.js` and `distressWaves.js` assign the roster, first route and warning clock. Version 3 saves from phase 1 are validated against their original seeded plans on load.
- `game.js`, `combatAwareness.js`, `combatPlanning.js`, `combatPiloting.js` and `combatRecovery.js` handle intercept motion, firing opportunities and return turns. `shipAI.js` sends running marks back across the Drydock or surveyed mine lane.
- `tutorialRuntime.js` and `storyRuntime.js` control the partner assignments, rescue, patrol and chapter clocks. `arenaBattle.js` gates physical bay launches. `frigateEncounters.js` saves the launch and escort clocks.
- `storyCampaign.js` supplies Paul's pursuit call and the guard warning in English and German. Both are in the extracted voice script. No recording service was used.

## Before and after

Each pair reads phase 1 → phase 2. Wins and escapes are counts out of three. Other columns are rounded ACE means including losses, except the gap counts. The table covers the same 81 branches as phase 1. The retreat pilot now rechecks blocked routes and chooses a fresh destination after a pursuit jump. The escape gain includes this pilot correction.

|Scene|ACE W|AVG W|Escapes|ACE s|HP %|Dead %|Good gaps|cr/min|
|---|---|---|---|---|---|---|---|---|
|bounty1|2 → 2|1 → 2|3 → 3|81 → 114|69 → 75|34 → 46|0/3 → 2/3|8820 → 7634|
|sweep1|3 → 3|1 → 2|3 → 3|97 → 120|77 → 82|33 → 33|0/3 → 0/3|9799 → 7786|
|nest1|3 → 3|2 → 1|3 → 3|141 → 119|94 → 98|32 → 34|0/3 → 0/3|4406 → 5306|
|port1|3 → 3|3 → 2|3 → 3|70 → 66|95 → 53|47 → 50|0/3 → 3/3|2564 → 2544|
|raid1|1 → 3|0 → 1|3 → 3|136 → 127|22 → 73|27 → 30|0/3 → 1/3|161 → 220|
|hyper1|0 → 3|0 → 1|3 → 3|132 → 110|29 → 89|33 → 31|0/3 → 2/3|71 → 252|
|bounty2|2 → 3|0 → 0|3 → 3|73 → 41|86 → 70|42 → 51|0/3 → 3/3|25353 → 49133|
|sweep2|3 → 3|0 → 0|3 → 3|60 → 51|74 → 74|36 → 43|0/3 → 3/3|35120 → 40321|
|nest2|3 → 3|1 → 0|3 → 3|58 → 56|79 → 55|37 → 46|0/3 → 3/3|30605 → 32449|
|port2|3 → 3|1 → 0|3 → 3|56 → 56|89 → 71|42 → 45|0/3 → 3/4|4991 → 5130|
|raid2|3 → 3|0 → 0|3 → 3|63 → 65|89 → 51|36 → 44|0/3 → 3/3|3289 → 3663|
|hyper2|3 → 3|0 → 1|3 → 2|73 → 43|58 → 61|27 → 58|0/3 → 1/2|3307 → 2788|
|bounty3|3 → 3|0 → 0|3 → 3|64 → 65|63 → 51|52 → 57|0/6 → 6/6|79540 → 79653|
|sweep3|3 → 3|0 → 0|3 → 3|75 → 75|70 → 45|44 → 49|0/6 → 6/6|68699 → 68237|
|nest3|2 → 3|0 → 0|3 → 3|86 → 74|24 → 58|40 → 51|0/6 → 6/6|34716 → 60776|
|port3|3 → 3|2 → 1|3 → 3|63 → 60|86 → 83|49 → 58|0/6 → 6/6|7622 → 8299|
|raid3|3 → 3|0 → 0|3 → 3|78 → 73|27 → 62|50 → 53|0/6 → 6/6|8098 → 9204|
|hyper3|1 → 3|0 → 1|3 → 3|75 → 47|18 → 62|43 → 64|0/6 → 4/4|7792 → 6352|
|belt|2 → 3|2 → 2|0 → 3|67 → 96|52 → 74|41 → 33|0/3 → 3/3|9496 → 10178|
|graveyard|2 → 1|1 → 1|3 → 3|71 → 111|57 → 80|44 → 39|0/3 → 1/3|10103 → 4374|
|rings|3 → 3|0 → 0|3 → 3|62 → 66|69 → 47|56 → 56|0/6 → 6/6|81500 → 77069|
|crucible|3 → 3|0 → 0|0 → 3|82 → 69|74 → 66|60 → 59|1/6 → 6/6|61358 → 74735|
|drydock|0 → 3|0 → 2|3 → 3|101 → 80|32 → 76|48 → 45|0/3 → 1/3|31 → 13059|
|minefield|2 → 3|0 → 1|3 → 3|81 → 72|77 → 87|40 → 56|0/3 → 3/3|9928 → 14714|
|thunderhead|3 → 3|0 → 0|3 → 3|117 → 81|78 → 87|48 → 51|0/6 → 6/6|5148 → 6434|
|veil|3 → 3|3 → 3|3 → 2|13 → 16|100 → 99|66 → 50|0/0 → 0/0|442 → 2672|
|mourning-ledger|3 → 1|2 → 2|3 → 2|69 → 53|70 → 57|58 → 58|0/1 → 0/0|8796 → 3684|
|foundry-audit|3 → 3|3 → 2|3 → 3|52 → 36|99 → 88|48 → 44|0/0 → 0/0|10314 → 14508|
|quiet-signal|3 → 3|3 → 3|3 → 3|16 → 17|90 → 94|69 → 63|0/0 → 0/0|36320 → 33585|
|cinder-crown|3 → 3|3 → 3|3 → 3|13 → 14|94 → 98|59 → 74|0/0 → 0/0|45225 → 58087|
|driftglass|3 → 3|1 → 1|3 → 3|48 → 48|57 → 57|25 → 25|0/0 → 0/0|0 → 0|
|shakedown|3 → 2|0 → 0|3 → 3|74 → 61|57 → 42|31 → 43|0/3 → 3/3|2816 → 3226|
|gold|1 → 3|0 → 3|1 → 3|179 → 45|27 → 99|37 → 42|0/2 → 0/0|106 → 126|
|gate|3 → 3|0 → 1|3 → 3|28 → 43|85 → 72|73 → 67|0/1 → 2/2|1255 → 2522|
|claim|3 → 3|3 → 3|0 → 3|33 → 44|99 → 96|64 → 53|0/0 → 0/0|0 → 0|
|salvage|0 → 3|0 → 3|3 → 3|112 → 36|0 → 94|37 → 52|0/3 → 0/0|169 → 306|
|trader|3 → 3|3 → 3|3 → 3|29 → 31|100 → 98|54 → 45|0/0 → 0/0|0 → 76|
|security|3 → 3|3 → 3|3 → 3|24 → 24|100 → 100|61 → 61|0/0 → 0/0|0 → 0|
|backup|3 → 3|3 → 2|3 → 3|61 → 55|94 → 65|37 → 50|0/3 → 3/3|2418 → 3670|
|hunters|3 → 3|1 → 3|3 → 3|35 → 25|85 → 86|40 → 38|0/0 → 0/0|0 → 0|
|rival|3 → 2|1 → 1|3 → 3|22 → 18|94 → 89|49 → 54|0/0 → 0/0|1833 → 1305|
|convoy|3 → 3|2 → 2|3 → 3|104 → 103|84 → 91|31 → 28|0/3 → 0/3|1777 → 1773|
|wreck|1 → 3|0 → 2|3 → 3|122 → 109|14 → 93|38 → 36|0/3 → 1/3|0 → 0|
|trap|1 → 3|0 → 2|3 → 3|91 → 39|5 → 86|33 → 32|0/3 → 0/0|0 → 0|
|power|2 → 3|0 → 3|3 → 3|95 → 108|83 → 91|53 → 33|0/2 → 1/3|0 → 0|
|disabled|2 → 3|1 → 0|3 → 3|122 → 110|84 → 78|50 → 34|0/2 → 0/3|0 → 0|
|debris|2 → 3|0 → 0|3 → 3|66 → 44|3 → 80|49 → 41|0/3 → 0/0|0 → 0|
|jettison|2 → 3|0 → 3|3 → 3|95 → 108|83 → 91|53 → 33|0/2 → 1/3|0 → 0|
|dispute|0 → 3|0 → 2|3 → 3|18 → 127|95 → 73|26 → 26|0/4 → 2/6|0 → 597|
|skirmish|3 → 3|3 → 3|3 → 3|62 → 80|100 → 100|55 → 48|1/3 → 3/3|730 → 567|
|skirmish-red|3 → 3|3 → 2|3 → 3|90 → 99|96 → 100|54 → 51|0/3 → 0/3|508 → 465|
|recorder|3 → 3|1 → 3|3 → 3|104 → 110|94 → 96|31 → 35|0/3 → 2/3|0 → 0|
|sighting|3 → 3|2 → 3|3 → 3|75 → 78|84 → 88|40 → 48|0/3 → 2/3|4528 → 4319|
|drover|3 → 3|3 → 3|3 → 3|23 → 23|66 → 66|31 → 31|0/0 → 0/0|0 → 0|
|caravan|1 → 2|0 → 0|3 → 3|40 → 53|3 → 32|34 → 30|0/0 → 0/0|0 → 0|
|ironjaw|2 → 3|0 → 0|3 → 3|73 → 80|41 → 61|30 → 36|0/3 → 0/3|2682 → 3206|
|barge|1 → 3|0 → 0|3 → 3|74 → 94|28 → 70|38 → 37|0/3 → 0/3|2150 → 2625|
|rookery|2 → 2|2 → 2|3 → 3|51 → 51|32 → 32|46 → 46|0/0 → 0/0|5257 → 5257|
|siege|3 → 3|0 → 3|3 → 3|38 → 42|86 → 54|36 → 42|0/0 → 0/0|0 → 0|
|picket|3 → 2|1 → 0|3 → 3|43 → 41|69 → 41|35 → 41|0/0 → 0/0|0 → 0|
|skidbladnir|0 → 3|0 → 0|3 → 3|38 → 69|0 → 40|45 → 42|0/0 → 0/0|0 → 0|
|ash|3 → 3|3 → 3|3 → 3|79 → 58|97 → 100|61 → 46|3/3 → 3/3|247 → 358|
|rescue|1 → 3|0 → 2|3 → 3|207 → 141|70 → 79|37 → 38|0/6 → 5/6|118 → 205|
|recorderRin|3 → 3|3 → 3|3 → 3|120 → 81|95 → 100|50 → 34|0/3 → 2/3|229 → 410|
|recorderPaul|2 → 3|0 → 1|3 → 3|195 → 142|64 → 73|35 → 39|0/6 → 6/6|146 → 173|
|redwake|0 → 3|0 → 1|3 → 3|33 → 119|0 → 53|60 → 52|0/0 → 3/3|152 → 185|
|kestrel|0 → 0|0 → 0|3 → 3|28 → 25|0 → 0|27 → 28|0/0 → 0/0|424 → 249|
|paul|2 → 3|0 → 0|3 → 3|121 → 106|92 → 100|46 → 41|3/6 → 5/6|557 → 652|
|courier|3 → 3|0 → 0|3 → 3|33 → 31|13 → 38|45 → 45|0/0 → 0/0|0 → 0|
|relay|3 → 3|0 → 1|3 → 3|108 → 80|59 → 80|32 → 41|0/0 → 0/0|0 → 0|
|beam|0 → 3|0 → 3|1 → 3|100 → 38|0 → 98|47 → 47|0/1 → 0/0|76 → 279|
|opportunist|3 → 3|0 → 1|3 → 3|29 → 47|94 → 62|71 → 57|0/1 → 2/2|990 → 2361|
|sealed|3 → 3|0 → 0|3 → 3|83 → 64|58 → 52|31 → 39|0/3 → 3/3|2609 → 3840|
|fieldClaim|0 → 3|0 → 3|3 → 3|132 → 25|0 → 100|29 → 51|0/2 → 0/0|106 → 0|
|veilWarrant|3 → 3|0 → 0|3 → 3|41 → 40|94 → 95|56 → 61|0/3 → 3/3|49410 → 50430|
|deckWarrant|3 → 3|0 → 0|3 → 3|77 → 72|65 → 65|51 → 54|0/6 → 6/6|63169 → 67662|
|oldPlan1|3 → 3|3 → 3|3 → 3|22 → 17|97 → 96|79 → 73|2/2 → 2/2|85059 → 111911|
|oldPlan2|3 → 3|1 → 1|3 → 3|59 → 49|88 → 89|49 → 50|0/6 → 0/6|31288 → 37591|
|rookGuard|0 → 0|0 → 0|3 → 3|57 → 57|0 → 0|47 → 47|0/0 → 0/0|0 → 0|
|gateGuard|0 → 0|0 → 0|3 → 3|155 → 155|100 → 100|45 → 45|0/0 → 0/0|0 → 0|
|homeGuard|0 → 0|0 → 0|3 → 3|59 → 59|0 → 0|42 → 42|0/0 → 0/0|0 → 0|

## Unmet targets by scene

Each cell lists every failed test for that pilot. Numbers and the tested ranges appear in the scorecard below. The explanations identify relevant mechanics. They are diagnoses from the simulation and code, with no attempt to infer player enjoyment from a threshold alone.

- **Wins, HP and Exit** cover victory, remaining combined health and independent early disengagement. AVERAGE gets a win test on tier I, with the deterrents scored separately.
- **Sight, Shot, Length, Dead, Stretch, Gap and Close** cover initial sight within 10 seconds, a shot at the pilot within 20, a 40–150 second fight, under 30% dead time, at most 15 seconds continuously, 4–15 seconds between groups and no more than eight seconds closing after a flight arrives. Rescue and recorder use 180 seconds. Port raids and story bosses have no upper duration limit.
- **Mix, Silent, Still, Left and Kill** cover two hulls and two roles, no more than six seconds silent in range, movement within ten seconds, no hostile left active at victory or cutoff and resolution within three seconds after the last kill. A zero gap means the group overlapped an active ship. A dash means no failure in this index.

|Scene|ACE misses|AVERAGE misses|Why this fight differs|
|---|---|---|---|
|bounty1|Wins, HP, Length, Dead, Stretch, Gap, Close, Silent|Dead, Gap, Close, Silent|Mark-first targeting ends the job early. A running surrender requires a stop and boarding before the pilot leaves the lane.|
|sweep1|HP, Dead, Gap, Close, Silent|Dead, Gap, Close, Silent|Every escort must yield. A lone flanker can outlast the grace period. Shield recovery between passes widens the finishing range.|
|nest1|HP, Dead, Gap, Close, Silent|Length, Dead, Gap, Close, Silent|Gate clearance offsets the first approach. Each guard must be defeated. The opening turn and the last pursuit both count.|
|port1|HP, Dead, Close, Silent, Kill|Dead, Stretch, Close, Silent, Kill|Jurisdiction fighters split the attackers’ attention. An ally can remove the threat before the pilot takes sustained damage.|
|raid1|HP, Length, Dead, Gap, Close, Silent|Dead, Gap, Close, Silent|Independent opening bearings and a late mixed flight spread the passes. The last pilot can keep fighting through the warning.|
|hyper1|HP, Dead, Gap, Close, Silent|Dead, Gap, Close, Silent|The intercept includes the demand. A scared crew can leave after the first hit. A committed crew can follow an early jump.|
|bounty2|HP, Length, Dead, Silent, Kill|Length, Dead, Silent|Mark-first targeting ends the job early. A running surrender requires a stop and boarding before the pilot leaves the lane.|
|sweep2|HP, Dead, Silent, Kill|Length, Silent|Every escort must yield. A lone flanker can outlast the grace period. Shield recovery between passes widens the finishing range.|
|nest2|Dead, Silent, Kill|Gap, Close, Silent|Gate clearance offsets the first approach. Each guard must be defeated. The opening turn and the last pursuit both count.|
|port2|HP, Dead, Gap, Left, Kill|Length, Gap, Silent|Jurisdiction fighters split the attackers’ attention. An ally can remove the threat before the pilot takes sustained damage.|
|raid2|Dead, Silent, Kill|Length, Gap, Close, Silent|Independent opening bearings and a late mixed flight spread the passes. The last pilot can keep fighting through the warning.|
|hyper2|HP, Shot, Length, Dead, Gap, Close, Silent, Kill|Exit, Shot, Length, Dead, Gap, Close, Silent|The intercept includes the demand. A scared crew can leave after the first hit. A committed crew can follow an early jump.|
|bounty3|Dead, Silent, Kill|Dead, Gap, Mix, Silent|Mark-first targeting ends the job early. A running surrender requires a stop and boarding before the pilot leaves the lane.|
|sweep3|HP, Dead, Silent, Kill|Dead, Mix, Silent|Every escort must yield. A lone flanker can outlast the grace period. Shield recovery between passes widens the finishing range.|
|nest3|Dead, Silent, Kill|Dead, Mix, Close, Silent|Gate clearance offsets the first approach. Each guard must be defeated. The opening turn and the last pursuit both count.|
|port3|HP, Dead, Silent, Kill|Dead, Silent|Jurisdiction fighters split the attackers’ attention. An ally can remove the threat before the pilot takes sustained damage.|
|raid3|HP, Dead, Stretch, Close, Silent, Kill|Dead, Gap, Mix, Silent|Independent opening bearings and a late mixed flight spread the passes. The last pilot can keep fighting through the warning.|
|hyper3|HP, Shot, Length, Dead, Silent, Kill|Shot, Length, Dead, Gap, Silent|The intercept includes the demand. A scared crew can leave after the first hit. A committed crew can follow an early jump.|
|belt|HP, Dead, Close, Silent|Dead, Gap, Close, Silent|Obstacle avoidance and a chase after surrender can carry the pilot out of the active instance. A departure suspends the warrant.|
|graveyard|Wins, HP, Dead, Gap, Close, Silent, Kill|Dead, Gap, Close, Silent|Obstacle avoidance and a chase after surrender can carry the pilot out of the active instance. A departure suspends the warrant.|
|rings|HP, Dead, Silent, Kill|Dead, Gap, Mix, Close, Silent|Cover interrupts line of sight. Even the shortest legal jump and two empty warnings consume much of a short Artemis fight.|
|crucible|HP, Dead, Silent, Kill|Dead, Gap, Close, Silent|Cover interrupts line of sight. Even the shortest legal jump and two empty warnings consume much of a short Artemis fight.|
|drydock|HP, Dead, Gap, Close, Silent, Kill|Dead, Gap, Close, Silent|The mark turns toward the work lane after surrender. The approach, turns around cover and stop for boarding count against active time.|
|minefield|HP, Dead, Close, Silent, Kill|Length, Dead, Close, Silent|The mark turns toward the work lane after surrender. The approach, turns around cover and stop for boarding count against active time.|
|thunderhead|HP, Dead, Silent, Kill|Length, Dead, Gap, Close, Silent, Left|The clear shoulder improves the opening. The bank can still hide a crossing or return leg. A fast clear magnifies the empty warning time.|
|veil|Length, Dead, Silent, Kill|Exit, Sight, Length, Dead, Close, Silent|Gas limits acquisition and tracking. A committed pair can cross the sensor boundary in one pass. A warrant adds a second approach.|
|mourning-ledger|Wins, HP, Length, Dead, Stretch, Close, Silent|Exit, Length, Dead, Close, Silent|An authored mark can yield or flee before its escort does. Boarding time counts. Escape ends this visit. A paid mark orders its escort away.|
|foundry-audit|HP, Length, Dead, Close, Silent|Length, Dead, Stretch, Close, Silent|An authored mark can yield or flee before its escort does. Boarding time counts. Escape ends this visit. A paid mark orders its escort away.|
|quiet-signal|HP, Length, Dead, Kill|Length, Dead, Close, Silent|An authored mark can yield or flee before its escort does. Boarding time counts. Escape ends this visit. A paid mark orders its escort away.|
|cinder-crown|HP, Length, Dead|Length, Dead, Silent|An authored mark can yield or flee before its escort does. Boarding time counts. Escape ends this visit. A paid mark orders its escort away.|
|driftglass|HP, Length, Dead, Stretch, Silent, Kill|Length, Dead, Stretch, Silent|A scripted choice and local wreck cover shape the opening. Several opponents can break away before their next pass.|
|shakedown|Wins, HP, Dead, Silent, Kill|Length, Gap, Close, Silent|A pending demand holds fire until the hail or refusal. Successful intimidation can end the fight before the first shot.|
|gold|HP, Length, Dead, Close, Silent|Sight, Shot, Length, Dead, Stretch, Close, Silent|The value and hull cap can leave only one attacker or pair. A refusal, surrender or departure cuts the fight short. A working ship can start facing away.|
|gate|Shot, Length, Dead, Silent, Kill|Shot, Length, Dead, Silent|A pending demand holds fire until the hail or refusal. Successful intimidation can end the fight before the first shot.|
|claim|HP, Shot, Length, Dead, Stretch, Close|Length, Dead, Stretch, Close|The value and hull cap can leave only one attacker or pair. A refusal, surrender or departure cuts the fight short. A working ship can start facing away.|
|salvage|HP, Length, Dead, Close, Silent|Dead, Close, Silent|The value and hull cap can leave only one attacker or pair. A refusal, surrender or departure cuts the fight short. A working ship can start facing away.|
|trader|Length, Dead, Close, Silent|Length, Dead, Close, Silent|An intervention starts with another ship involved. Fire can go to that ship and the pilot can clear a small force on one pass.|
|security|Length, Dead, Silent|Dead, Stretch, Silent|An intervention starts with another ship involved. Fire can go to that ship and the pilot can clear a small force on one pass.|
|backup|HP, Dead, Silent, Kill|Dead, Gap, Close, Silent, Kill|Patrol escorts cross on separate lines. Friendly aid splits incoming pressure. A fast first pass leaves little time for a second.|
|hunters|HP, Length, Dead, Close, Silent|Close, Silent|Patrol escorts cross on separate lines. Friendly aid splits incoming pressure. A fast first pass leaves little time for a second.|
|rival|Wins, HP, Length, Dead, Silent, Kill|Length, Close, Silent, Kill|The returning pilot keeps a seeded fit and may leave alive. The departure can cut the exchange short even when the pilot survives.|
|convoy|HP, Dead, Gap, Close, Silent, Kill|Dead, Gap, Close, Silent|The call and its initial approach precede the attack. The reserve still needs its own warning and closing leg. A sighted mark can require boarding.|
|wreck|HP, Dead, Stretch, Gap, Close, Silent|Dead, Stretch, Gap, Close, Silent|The call and its initial approach precede the attack. The reserve still needs its own warning and closing leg. A sighted mark can require boarding.|
|trap|HP, Length, Dead, Close, Silent|Length, Dead, Close, Silent|Only the decoy and its flanker appear. Either can surrender early. There is no reserve to prolong the exchange.|
|power|HP, Dead, Gap, Close, Silent|Dead, Gap, Close, Silent|The four-second interruption delay and a route around the caller precede combat. Later transfers and payment are outside the combat clock.|
|disabled|HP, Dead, Gap, Close, Silent|Wins, Dead, Gap, Close, Silent|The four-second interruption delay and a route around the caller precede combat. Later transfers and payment are outside the combat clock.|
|debris|HP, Length, Dead, Close, Silent|Wins, Length, Dead, Stretch, Close, Silent|The pair approaches from behind the corridor. The escorted ship can cross a firing line. A weapon hit on the protected ship forfeits the job.|
|jettison|HP, Dead, Gap, Close, Silent|Dead, Gap, Close, Silent|The four-second interruption delay and a route around the caller precede combat. Later transfers and payment are outside the combat clock.|
|dispute|HP, Length, Dead, Gap, Close, Silent|Gap, Close, Silent|The opposing claimant can fire immediately. Other arriving raiders, surrender and clearing the supported crew’s lane set the duration.|
|skirmish|HP, Shot, Dead, Stretch, Close, Silent, Kill|Dead, Stretch, Close, Silent, Kill|Opposed groups arrive separately. An ally draws the crossing pass. Early faction losses and simultaneous wings can change who fires at the player.|
|skirmish-red|HP, Dead, Stretch, Gap, Close, Silent, Kill|Shot, Length, Dead, Stretch, Gap, Close, Silent, Kill|Opposed groups arrive separately. An ally draws the crossing pass. Early faction losses and simultaneous wings can change who fires at the player.|
|recorder|HP, Dead, Gap, Close, Silent|Dead, Gap, Close, Silent|The call and its initial approach precede the attack. The reserve still needs its own warning and closing leg. A sighted mark can require boarding.|
|sighting|HP, Dead, Gap, Close, Silent|Dead, Gap, Close, Silent|The call and its initial approach precede the attack. The reserve still needs its own warning and closing leg. A sighted mark can require boarding.|
|drover|HP, Length, Dead, Kill|Length, Dead, Kill|The trader tries to leave. The convoy turns hostile in stages. Direct fire on the transport can end the trial before later escorts reach the pilot.|
|caravan|Wins, HP, Dead, Silent, Kill|Length, Silent|The trader tries to leave. The convoy turns hostile in stages. Direct fire on the transport can end the trial before later escorts reach the pilot.|
|ironjaw|Dead, Gap, Close, Silent, Kill|Length, Silent|The first broadside or salvo gates the reserve. Guns, rockets and fighter approaches have different cycles. A spoiled salvo can leave the pilot nearly untouched.|
|barge|Dead, Gap, Close, Silent, Kill|Length, Gap, Close, Silent|The first broadside or salvo gates the reserve. Guns, rockets and fighter approaches have different cycles. A spoiled salvo can leave the pilot nearly untouched.|
|rookery|Wins, HP, Length, Dead, Close, Silent, Kill|Length, Dead, Close, Silent|Physical launches and bay loss change fighter availability. Quiet timers, launch rails and point defence do not behave like forward fighter guns.|
|siege|HP, Length, Dead, Close, Silent, Kill|Stretch, Close, Silent, Kill|One escort screens for ten seconds. An early subsystem kill, jammer coverage or a successful lance break changes how much damage the next pass can do.|
|picket|HP, Length, Dead, Close, Kill|Shot, Length, Dead, Close, Silent|One escort screens for ten seconds. An early subsystem kill, jammer coverage or a successful lance break changes how much damage the next pass can do.|
|skidbladnir|HP, Dead, Close, Silent, Kill|Length, Dead, Close, Silent|Physical launches and bay loss change fighter availability. Quiet timers, launch rails and point defence do not behave like forward fighter guns.|
|ash|HP, Shot, Dead, Stretch, Mix, Close, Silent|Dead, Stretch, Mix, Close, Silent|The boarding lesson deliberately separates two Balors. Rin holds back on the second pursuit. The mandatory roster cannot pass a two-hull test.|
|rescue|HP, Dead, Gap, Close, Silent|Length, Dead, Close, Silent|Friendly targeting and repairs spread the damage. Turning back to finish a wounded fighter and waiting for intact groups adds time. Hiding remains available at Redwake.|
|recorderRin|HP, Dead, Gap, Close, Silent|Dead, Gap, Close, Silent|Friendly targeting and repairs spread the damage. Turning back to finish a wounded fighter and waiting for intact groups adds time. Hiding remains available at Redwake.|
|recorderPaul|HP, Dead, Close, Silent|Dead, Close, Silent|Friendly targeting and repairs spread the damage. Turning back to finish a wounded fighter and waiting for intact groups adds time. Hiding remains available at Redwake.|
|redwake|HP, Dead, Stretch, Close, Silent|Length, Dead, Stretch, Close, Silent|Friendly targeting and repairs spread the damage. Turning back to finish a wounded fighter and waiting for intact groups adds time. Hiding remains available at Redwake.|
|kestrel|Length, Dead, Silent, Still|Length, Still|This encounter is a forced retreat. The close blockade fires before recognition. Delaying the first bay launch does not remove its initial broadside.|
|paul|HP, Dead, Stretch, Gap, Close, Silent, Kill|Length, Stretch, Gap, Close, Silent|Raiders redirect to Paul. His retreat needs five quiet seconds after clearance, longer than the ordinary three-second objective target.|
|courier|Length, Dead, Close, Silent|Length, Dead, Close|A successful engine attack scuttles the courier immediately. A pilot that stays on the engines can finish before forty seconds, while the Heimdall punishes a missed break.|
|relay|HP, Dead, Close, Silent|Dead, Stretch, Close, Silent|The inspection becomes hostile on provocation. Patrol tracking and cover near the relay can lengthen the turn back onto the pilot.|
|beam|HP, Sight, Length, Dead, Close, Silent|Sight, Shot, Dead, Stretch, Close, Silent|The value and hull cap can leave only one attacker or pair. A refusal, surrender or departure cuts the fight short. A working ship can start facing away.|
|opportunist|HP, Shot, Length, Dead, Silent, Kill|Shot, Length, Dead, Silent|The value and hull cap can leave only one attacker or pair. A refusal, surrender or departure cuts the fight short. A working ship can start facing away.|
|sealed|HP, Dead, Silent, Kill|Length, Dead, Silent|The value and hull cap can leave only one attacker or pair. A refusal, surrender or departure cuts the fight short. A working ship can start facing away.|
|fieldClaim|HP, Length, Dead, Close, Silent|Length, Dead, Close, Silent|The value and hull cap can leave only one attacker or pair. A refusal, surrender or departure cuts the fight short. A working ship can start facing away.|
|veilWarrant|HP, Length, Dead, Silent, Kill|Dead, Gap, Close, Silent|Gas limits acquisition and tracking. A committed pair can cross the sensor boundary in one pass. A warrant adds a second approach.|
|deckWarrant|HP, Dead, Silent, Kill|Dead, Gap, Mix, Close, Silent|The clear shoulder improves the opening. The bank can still hide a crossing or return leg. A fast clear magnifies the empty warning time.|
|oldPlan1|HP, Length, Dead|Length, Dead, Stretch, Gap, Close, Silent|A previously issued plan preserves its small roster, original escort roll and earlier reinforcement clock. It does not get the new hull mix.|
|oldPlan2|HP, Dead, Gap, Close, Silent, Kill|Gap, Close, Silent|A previously issued plan preserves its small roster, original escort roll and earlier reinforcement clock. It does not get the new hull mix.|
|rookGuard|Shot, Dead, Stretch, Close|Shot, Length, Dead, Stretch, Close, Silent|Guards hold a jurisdiction and have no clear objective. Range, turret arcs and blind spots can let a committed attacker survive until cutoff.|
|gateGuard|Shot, Length, Dead, Stretch, Close, Silent, Left|Shot, Length, Dead, Stretch, Close, Silent, Left|Guards hold a jurisdiction and have no clear objective. Range, turret arcs and blind spots can let a committed attacker survive until cutoff.|
|homeGuard|Shot, Dead, Stretch, Close, Silent, Still|Shot, Length, Dead, Stretch, Close, Silent, Still|Guards hold a jurisdiction and have no clear objective. Range, turret arcs and blind spots can let a committed attacker survive until cutoff.|

## Reproduction and limits

Run from the project root with Node 24, pinned dependencies installed and the project models available.

```sh
node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/career-fun.mjs
```

The probe writes `runs.jsonl` and `runs.md` under `output/combat-fun/`. Use `SCENES=rescue,recorderPaul` or `SEEDS=718` to investigate a subset. The phase 1 baseline is commit `937a246e`. This comparison uses the full second panel with affected rows remeasured after final grade, caller and retreat changes. A check matches each scene, pilot and seed to a single baseline row. The individual records appear below.

Each scene starts on seeds 718, 1501 and 9007, at 60 simulation steps per second without unrelated traffic. ACE uses the existing half-damage option, lead, missiles, cue-driven breaks and a cover search on low shields. AVERAGE has normal damage, partial lead and no tactical breaks or missiles. The separate AVERAGE escape trial starts its retreat two seconds after the first threat. The exit clock allows 45 seconds. The stock Hestia represents tier I. Fitted Mercury and Artemis represent tiers II and III. Chapter one uses Mercury. The probe checks geometric sight and tracking inside a roughly 49° forward half-angle. It does not render cockpit pixels or test voice playback.

The combat clock includes hails, warning waits, turns, pursuit and boarding. Delivery, transfer and recovery work after fighting is excluded. Mean rates keep zero-income runs. The closing clock stops at the first member in pilot gun range or at disappearance or cutoff, so an interrupted approach is a lower bound. Roles are observed assignments. A locked hull and an intended flank do not prove the manoeuvre was completed. The per-run Events column retains the old ten-second idle counter for comparison. The Silent test uses the current target's distance and the attacker's gun range. A hit means direct projectile or beam contact. Near misses are visible, receding, unconnected rounds within 25 units. Field search can vary slightly with the real-time placement budget.

## Scorecard

ACE must win every seed at 30–75% combined health. Trader, security, shakedown, gate and ambient Veil waive the upper cap. Courier uses 20–50%. Heimdall and Tacita need two wins in three, with surviving wins at or below 50%. Guards and Kestrel should defeat committed pilots while permitting early escape. Pacing tests remain visible for these special cases. Closing measures jump to first forward-gun range for each flight, or elapsed time until it exits the trial. Silence is the longest continuous interval within the attacker’s current gun range without firing. Physical carrier launches are excluded from scripted gap and closing targets.

P and F mean pass and fail across the observed seeds. Ranges give the smallest and largest observations in seconds or percent. One outlier fails a timing or health target. Missing contact or fire fails. A dash means no applicable observation. The final column measures the delay after the last active threat, including surrender. It helps interpret the preceding last-kill test.

|Scene|Tier|Pilot|Wins|HP %|Escape|Sight|Shot|Length|Dead %|Longest|Gap|Hulls/roles|Closing|Silence|Still|Left|Kill→end|Clear→end|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|bounty1|1|ACE|F 2/3|F 57.6–100|—|P 0|P 8.1|F 73.9–172.6|F 40.1–55|F 8.9–47|F 0.2–5|P 2/2|F 8.9|F 8.6–13.3|P 0|P 0|—|0|
|bounty1|1|AVERAGE|P 2/3|—|P 3/3|P 0|P 8.8|P 57.5–90.8|F 36.7–42|P 9.7–13|F 1.5–5|P 2/2|F 9.7|F 8–12.8|P 0|P 0|—|0|
|sweep1|1|ACE|P 3/3|F 70.6–90.3|—|P 0|P 7.3–8.1|P 112.8–126.7|F 30.1–34.6|P 8.9–9|F 0|P 2/2|F 10.1–10.8|F 10.3–12.3|P 0|P 0|—|0|
|sweep1|1|AVERAGE|P 2/3|—|P 3/3|P 0|P 8–8.8|P 76.5–130|F 28.5–32.4|P 9.7–12.9|F 0–5|P 2/2|F 9.7–13.2|F 7.9–9.2|P 0|P 0|—|0|
|nest1|1|ACE|P 3/3|F 93.8–100|—|P 0.6|P 9.8–10.2|P 108.8–126.1|F 32.5–35.8|P 11|F 0–1.7|P 2/2|F 11|F 9.9–11.8|P 0|P 0|—|0|
|nest1|1|AVERAGE|P 1/3|—|P 3/3|P 0.9|P 10.7–11.2|F 35–108.3|F 24.6–52.8|P 12.2|F 0|P 2/2|F 12.2|F 7.5–15|P 0|P 0|—|0|
|port1|1|ACE|P 3/3|F 23.3–72.6|—|P 0.8|P 8.8–8.9|P 58.7–74.3|F 47–54|P 13.6–14.3|P 5|P 2/2|F 9.7–9.8|F 6.1–10.4|P 0|P 0|F 0–6.9|0|
|port1|1|AVERAGE|P 2/3|—|P 3/3|P 1.3|P 9.5|P 48.9–102.4|F 62.9–68.4|F 13.2–23.3|P 5|P 2/2|F 10.4–10.5|F 5.4–13.9|P 0|P 0|F 0–10.6|0|
|raid1|1|ACE|P 3/3|F 62.8–78.1|—|P 4.6–6.1|P 8.4–9.9|F 101.8–157|F 25.6–32.1|P 9.8–12.8|F 0–5|P 2/2|F 9.3–10.9|F 7.5–11.7|P 0|P 0|—|0|
|raid1|1|AVERAGE|P 1/3|—|P 3/3|P 4.9–6.8|P 9.1–11.1|P 80.8–93.9|F 31.4–43.1|P 11–13.3|F 0–5|P 2/2|F 10.1–12|F 8.4–8.8|P 0|P 0|—|0|
|hyper1|1|ACE|P 3/3|F 70.1–100|—|P 4.3|P 8.1–9|P 104.9–113.5|F 26.9–39.3|P 11.3–12.5|F 3.9–5|P 2/2|F 8.9|F 7–10.9|P 0|P 0|—|0|
|hyper1|1|AVERAGE|P 1/3|—|P 3/3|P 4.5|P 8.8–9|P 72.3–104.1|F 26.5–58.4|P 9.7–12.8|F 0–5|P 2/2|F 9.7–11.6|F 7.8–12|P 0|P 0|—|0|
|bounty2|2|ACE|P 3/3|F 51.3–87.6|—|P 0|P 6.2|F 37.9–43.9|F 48.1–54.9|P 10.4|P 5|P 2/2|P 6.3|F 5.7–11|P 0|P 0|F 14.4–36.2|0|
|bounty2|2|AVERAGE|0/3|—|P 3/3|P 0|P 6.9|F 37.4–66|F 22.9–33.5|P 7–10.9|P 5|P 2/2|P 7|F 7.3–8.8|P 0|P 0|—|—|
|sweep2|2|ACE|P 3/3|F 60.8–85.9|—|P 0|P 5.8–6.2|P 45.9–56.8|F 41.4–46.5|P 10.4|P 5|P 2/2|P 6.3|F 6.8–8.7|P 0|P 0|F 6.4–49|0|
|sweep2|2|AVERAGE|0/3|—|P 3/3|P 0|P 6.5–6.9|F 36.1–60.6|P 14–23.1|P 7|—|—|P 7|F 8.8–12.7|P 0|P 0|—|—|
|nest2|2|ACE|P 3/3|P 44.2–68.4|—|P 0.3|P 7.8|P 52–59.3|F 42.3–51.1|P 10.4|P 5|P 2/2|P 7.8|F 6–9.2|P 0|P 0|F 32.6–45.6|0|
|nest2|2|AVERAGE|0/3|—|P 3/3|P 0.5|P 8.9|P 46–84.7|P 17.7–21.8|P 8.9|F 0|P 2/2|F 8.9–13.6|F 8.6–9.8|P 0|P 0|—|—|
|port2|2|ACE|P 3/3|F 59.1–83.3|—|P 0.5|P 6.6|P 51.6–61.9|F 40.6–51.6|P 10.3–10.6|F 0–5|P 2–3/2–3|P 6.1–6.2|P 5.7–5.9|P 0|F 1|F 0–17.7|0|
|port2|2|AVERAGE|0/3|—|P 3/3|P 0.7|P 7.3|F 27.8–74.6|P 25.8–29.7|P 7.2–10.9|F 3.1–4|P 2/2|P 6.8–7.2|F 6.8–10|P 0|P 0|—|—|
|raid2|2|ACE|P 3/3|P 36.9–60.3|—|P 3.5–4|P 6.5–6.8|P 55–72.6|F 38.9–51.6|P 10.4–10.5|P 5|P 2/2|P 6.5–6.8|F 5.9–9.4|P 0|P 0|F 5.8–52.2|0|
|raid2|2|AVERAGE|0/3|—|P 3/3|P 3.9–4.4|P 7.2–7.7|F 34.9–107.7|P 15.8–24.5|P 7.2–7.8|F 0|P 2/2|F 7.2–10.8|F 7.1–9.4|P 0|P 0|—|—|
|hyper2|2|ACE|P 3/3|F 30.1–100|—|P 2.9–3|F 6.1–6.2 (1 absent)|F 6.2–71.1|F 37.3–89.8|P 5.5–10.5|F 0–5|P 2/2|F 5.5–8.5|F 1.1–7.7|P 0|P 0|F 36.8–56.6|0|
|hyper2|2|AVERAGE|1/3|—|F 2/3|P 3.1–3.2|F 6.6–7.4 (1 absent)|F 7.9–82|F 17.3–77.2|P 6–6.6|F 0|P 2/2|F 6–9.4|F 2.3–8.4|P 0|P 0|—|0|
|bounty3|3|ACE|P 3/3|P 39.7–71.6|—|P 0|P 5.7–6|P 61.1–70.2|F 55.8–57|P 11.2|P 5|P 2/2|P 6.2|F 5.6–9.5|P 0|P 0|F 18.4–19.2|0|
|bounty3|3|AVERAGE|0/3|—|P 3/3|P 0|P 6.3–6.7|P 52–88.4|F 32.5–39|P 10.7–11.8|F 3.4–5|F 1–2/2|P 6.8|F 7.5–8.8|P 0|P 0|—|—|
|sweep3|3|ACE|P 3/3|F 21–60.4|—|P 0|P 6.2|P 71.9–80.2|F 45.3–52.8|P 11.1–11.2|P 5|P 2/2|P 6.2|F 10–10.5|P 0|P 0|F 2–27.6|0|
|sweep3|3|AVERAGE|0/3|—|P 3/3|P 0|P 6.8|P 47–57.3|F 34.6–44.6|P 11.8|P 5|F 1/2|P 6.8|F 7.4–10.2|P 0|P 0|—|—|
|nest3|3|ACE|P 3/3|P 47.7–69|—|P 0.3|P 7.1–7.5|P 69.1–81.1|F 47.6–56.1|P 11.1–11.2|P 5|P 2/2|P 7.5|F 6.7–8.8|P 0|P 0|F 3.3–12.5|0|
|nest3|3|AVERAGE|0/3|—|P 3/3|P 0.5|P 8.2–8.7|P 51.3–78.3|F 40.9–44.8|P 11.8|P 5|F 1–2/2|F 8.7|F 6.9–8|P 0|P 0|—|—|
|port3|3|ACE|P 3/3|F 76.8–92.6|—|P 0.5|P 6.5|P 56.8–62|F 55.8–60.6|P 10.9–11.2|P 5|P 2/2|P 6.2–6.5|F 5.5–9.1|P 0|P 0|F 1.8–5.4|0|
|port3|3|AVERAGE|1/3|—|P 3/3|P 0.7|P 7.2|P 57.7–83.2|F 43.9–57.9|P 11.8–11.9|P 5|P 2/2|P 7.1–7.2|F 6.6–7.9|P 0|P 0|P 0|0|
|raid3|3|ACE|P 3/3|F 45.1–83.9|—|P 3.1–3.9|P 5.5–6.8|P 68.9–80.3|F 50.4–54.8|F 10.3–16.5|P 5|P 2/2|F 5.5–11.3|F 7.8–11|P 0|P 0|F 2.8–32.5|0|
|raid3|3|AVERAGE|0/3|—|P 3/3|P 3.3–4.4|P 6–7.5|P 47–65.3|F 21.6–34.2|P 7.3–10.8|F 0–5|F 1–2/2|P 6–7.6|F 6.5–9.4|P 0|P 0|—|—|
|hyper3|3|ACE|P 3/3|F 40.8–100|—|P 2.9|F 5.9–6 (1 absent)|F 6–70.9|F 48.7–89.4|P 5.3–11.1|P 5|P 2/2|P 5.3–6.1|F 1–8.1|P 0|P 0|F 7.3–9.1|0|
|hyper3|3|AVERAGE|1/3|—|P 3/3|P 3–3.1|F 6.6–7.6 (1 absent)|F 6.6–45.8|F 25.3–88.6|P 5.8–5.9|F 0|P 2/2|P 5.8–5.9|F 1.1–6.2|P 0|P 0|—|0|
|belt|1|ACE|P 3/3|F 64.8–84.8|—|P 0.9|P 9.1–9.4|P 81.1–111.9|F 28.1–40.7|P 12.5–14.2|P 5–5.5|P 2/2|F 10.4|F 16.5–41.1|P 0|P 0|—|0|
|belt|1|AVERAGE|P 2/3|—|P 3/3|P 1.6|P 9.9–11|P 64.6–80.1|F 28.9–42|P 11.3–11.9|F 0–1.6|P 2/2|F 11.3–11.9|F 13.6–24.2|P 0|P 0|—|0|
|graveyard|1|ACE|F 1/3|F 55.9–100|—|P 0|P 9.1|P 75.5–139.2|F 36.8–42.9|P 10.1–13.1|F 0–5|P 2/2|F 10.1|F 7.8–18.1|P 0|P 0|F 51.1|0|
|graveyard|1|AVERAGE|P 1/3|—|P 3/3|P 0|P 9.9|P 76–137.2|F 41–52.6|P 10.8–13.1|F 2.3–5|P 2/2|F 10.8|F 12.8–13.9|P 0|P 0|—|0|
|rings|3|ACE|P 3/3|F 24.6–66.1|—|P 0.5|P 6.6–7|P 62.1–73.6|F 51–58.8|P 11.1–11.2|P 5|P 2/2|P 7|F 8.8–9.3|P 0|P 0|F 20–23.5|0|
|rings|3|AVERAGE|0/3|—|P 3/3|P 0.8|P 7.6–8.1|P 53.6–77.6|F 31.9–51.8|P 8–11.8|F 0–5|F 1–2/2|F 8–11.1|F 8.1–8.9|P 0|P 0|—|—|
|crucible|3|ACE|P 3/3|F 53.7–78.5|—|P 1.1|P 7.5–8|P 64.1–75|F 55.6–60.6|P 11.7–12.6|P 5|P 2/2|P 7.9|F 6.3–8|P 0|P 0|F 20.1–23|0|
|crucible|3|AVERAGE|0/3|—|P 3/3|P 2.2|P 8.9–9.3|P 73.7–96.7|F 36.4–47|P 11.6–12.7|F 0–5|P 2/2|F 9.3|F 10.7–13.7|P 0|P 0|—|—|
|drydock|1|ACE|P 3/3|F 69.1–81.3|—|P 0.2–1.6|P 9.1–10|P 64.6–92|F 42.5–47.7|P 11–12.8|F 0–5|P 2/2|F 10–11|F 6.9–11.5|P 0|P 0|F 44.6|0|
|drydock|1|AVERAGE|P 2/3|—|P 3/3|P 0.3–3.2|P 9.8–11.2|P 72.1–73.4|F 37.1–41.7|P 12.1–13.1|F 0–5|P 2/2|F 10.8–12.1|F 8.2–12.5|P 0|P 0|—|0|
|minefield|1|ACE|P 3/3|F 79.4–98.5|—|P 0|P 8.7|P 54.7–107.1|F 54.2–57.9|P 12.9|P 5|P 2/2|F 9.6|F 7.5–14|P 0|P 0|F 32.7–83.9|0–8.8|
|minefield|1|AVERAGE|P 1/3|—|P 3/3|P 0|P 9.1|F 35–72.7|F 45.8–58.5|P 10–13.1|P 5|P 2/2|F 10|F 7.3–11.4|P 0|P 0|—|0|
|thunderhead|3|ACE|P 3/3|F 69.6–96|—|P 3.2–3.5|P 5.9–7.4|P 70.1–87.6|F 48.6–55.8|P 10.9–13|P 5|P 2/2|P 5.9–6.5|F 7.8–12|P 0|P 0|F 1.7–9.5|0|
|thunderhead|3|AVERAGE|0/3|—|P 3/3|P 3.5–3.9|P 6.5–8.4|F 112.4–210|F 27.4–38.6|P 8.7–14.8|F 0–5|P 2/2|F 7.7–14.6|F 18.9–27.4|P 0|F 3|—|—|
|veil|2|ACE|P 3/3|P 98.5–100|—|P 7–9.1|P 7.2–8|F 15.2–17.3|F 45.8–57.5|P 7.2–9.1|—|—|P 7.2–8|F 5.2–6.1|P 0|P 0|F 0–7.8|0|
|veil|2|AVERAGE|3/3|—|F 2/3|F 9–10.4|P 8.3–9.4|F 28.2–66.1|F 17.6–36.6|P 9–10.4|—|—|F 8.3–9.4|F 5.9–11.5|P 0|P 0|P 0|0|
|mourning-ledger|1|ACE|F 1/3|F 0–93.6|—|P 0.4–1.1|P 7.4–7.6|F 33.3–90.4|F 50.3–67.6|F 8.6–22.4|—|—|F 8.6–8.9|F 5.7–8.3|P 0|P 0|—|4.1|
|mourning-ledger|1|AVERAGE|P 2/3|—|F 2/3|P 0.7–2|P 7.8–8|F 20.9–26.8|F 51.2–56.7|P 9.1–9.6|—|—|F 9.1–9.6|F 5.1–6.3|P 0|P 0|—|2|
|foundry-audit|1|ACE|P 3/3|F 78.2–95.4|—|P 1.1–1.7|P 8.4–9.8|F 22–56|F 28.8–57.7|P 8.5–10.7|—|—|F 8.5–10.7|F 6.4–12.6|P 0|P 0|P 0|0|
|foundry-audit|1|AVERAGE|P 2/3|—|P 3/3|P 2–3.5|P 9–11.2|F 26–112.4|F 30.8–76.1|F 9–69.6|—|—|F 9–12.1|F 10.3–12.4|P 0|P 0|—|0|
|quiet-signal|3|ACE|P 3/3|F 90–96.2|—|P 0.3–0.8|P 6.3–7|F 12.8–19.3|F 41.6–78.3|P 6.2–7.2|—|—|P 6.2–7.2|P 2.9–4|P 0|P 0|F 0–3.8|0–2.2|
|quiet-signal|3|AVERAGE|3/3|—|P 3/3|P 0.5–1.2|P 6.9–7.9|F 11.8–37.9|F 27.8–66.1|P 7–8.2|—|—|F 7–8.2|F 1.1–6.2|P 0|P 0|—|0–2|
|cinder-crown|3|ACE|P 3/3|F 95.6–100|—|P 0–0.3|P 5.8–6.6|F 7.3–26.2|F 71.3–80|P 5.8–10.6|—|—|P 5.8–6|P 0.9–4.2|P 0|P 0|P 0|0–10.6|
|cinder-crown|3|AVERAGE|3/3|—|P 3/3|P 0–0.5|P 6.5–6.6|F 22.6–38.8|F 19.4–33.3|P 6.5–6.6|—|—|P 6.5–6.6|F 6.2–11.3|P 0|P 0|—|0|
|driftglass|1|ACE|P 3/3|F 18.8–86.1|—|P 0|P 1.3–2.5|F 39.4–60.9|F 15.7–37.3|F 1.6–16.8|—|—|P 0|F 6.1–8.2|P 0|P 0|F 32.5|0.3–0.5|
|driftglass|1|AVERAGE|P 1/3|—|P 3/3|P 0|P 1.3–2.5|F 35.7–66.4|F 14–54.8|F 1.9–17|—|—|P 0|F 5.2–8.8|P 0|P 0|—|0.5|
|shakedown|2|ACE|F 2/3|F 0–70.9|—|P 3.5–4|P 7.5–9.5|P 56.5–68.8|F 39.5–46.3|P 10.4|P 5|P 2/2|P 6.6–6.8|F 7.3–9.9|P 0|P 0|F 30.6–40.6|0|
|shakedown|2|AVERAGE|0/3|—|P 3/3|P 3.9–4.4|P 9–15.6|F 38.2–101.5|P 11.6–23.6|P 7.2–7.8|F 0|P 2/2|F 7.8–13.2|F 6.7–10.6|P 0|P 0|—|—|
|gold|1|ACE|P 3/3|F 96.8–100|—|P 6.1–7.3|P 11.3–11.8|F 31.6–53.4|F 39.5–42.8|P 10.9–11.9|—|—|F 10.6–11|F 7.1–16.6|P 0|P 0|—|0|
|gold|1|AVERAGE|P 3/3|—|P 3/3|F 8–17.5|F 13.6–19.6 (1 absent)|F 13.7–67|F 33.5–97.6|F 13.2–17.5|—|—|F 12–13.3|F 2.7–20.9|P 0|P 0|—|0|
|gate|2|ACE|P 3/3|P 55.8–100|—|P 2.8–3.5|F 6–6.7 (1 absent)|F 6.8–65|F 53–90.7|P 6.1–10.5|P 5|P 2/2|P 5.5–6.1|F 0.6–8.7|P 0|P 0|F 13.3|0|
|gate|2|AVERAGE|1/3|—|P 3/3|P 3–3.8|F 6.5–9.4 (1 absent)|F 8.1–44.9|F 21.1–82.9|P 5.8–6.7|—|—|P 5.8–6.7|F 1.4–6|P 0|P 0|—|0|
|claim|1|ACE|P 3/3|F 94.3–99.6|—|P 0.9–1.5|F 12.7–22.9|F 21.1–86.8|F 28.2–70.7|F 14–24.5|—|—|F 14–24.5|P 1.4–2|P 0|P 0|—|0|
|claim|1|AVERAGE|P 3/3|—|P 3/3|P 1.5–8.1|P 14.4–19.6|F 20.1–25.6|F 64.7–80.9|F 16–20.8|—|—|F 16–20.8|P 0.4–0.6|P 0|P 0|—|0|
|salvage|1|ACE|P 3/3|F 90.9–98.9|—|P 5.3|P 9.2–9.3|F 31–44.1|F 49.7–54.7|P 10.2|—|—|F 10.2|F 7.7–10.1|P 0|P 0|—|0|
|salvage|1|AVERAGE|P 3/3|—|P 3/3|P 5.8|P 10–10.1|P 52.6–59.3|F 28.7–41.8|P 10.9–11|—|—|F 10.9–11|F 9.2–11|P 0|P 0|—|0|
|trader|1|ACE|P 3/3|P 97.2–99.4|—|P 4.7–6.7|P 8.6–16|F 23.8–39.1|F 40.2–50.7|P 8.3–10.8|—|—|F 8.3–10.8|F 5.9–8|P 0|P 0|P 0|0|
|trader|1|AVERAGE|P 3/3|—|P 3/3|P 4.9–7.3|P 9.4–11.8|F 23.2–41.7|F 49.2–54.7|P 8.7–11.8|—|—|F 8.7–11.8|F 5.1–6.7|P 0|P 0|—|0|
|rookGuard|1|ACE|P 0/3|—|—|P 1.2|F 18.5–20.1|P 46.3–68.5|F 42.9–51.5|F 23.9–31.4|—|—|F 23.9–31.4|P 4.3–4.6|P 0|P 0|—|—|
|rookGuard|1|AVERAGE|P 0/3|—|P 3/3|P 2–2.1|F 26.2–38.4|F 34.9–56.6|F 55.9–84.7|F 29.6–39.1|—|—|F 29.6–39.1|F 7.3–15.8|P 0|P 0|—|—|
|gateGuard|1|ACE|P 0/3|—|—|P 1.3|F 22.8–50.1|F 155|F 17.1–100|F 26.5–155|—|—|F 26.5–155|F 50.1–127.3|P 0|F 3|—|—|
|gateGuard|1|AVERAGE|P 0/3|—|P 3/3|P 2.2|F 45.8–56.5|F 155|F 21.6–100|F 33.4–155|—|—|F 33.4–155|F 56.5–99.7|P 0|F 3|—|—|
|homeGuard|1|ACE|P 0/3|—|—|P 1.2|F 17.9–24.1|P 49–65.8|F 34.9–46.5|F 22.8–27.4|—|—|F 22.8–27.4|F 38.1–55.2|F 1|P 0|—|—|
|homeGuard|1|AVERAGE|P 0/3|—|P 3/3|P 2.1|F 24.9–33|F 31.6–49.1|F 61.2–87.8|F 27.8–32.5|—|—|F 27.8–32.5|F 17–34.7|F 1|P 0|—|—|
|security|1|ACE|P 3/3|P 100|—|P 0|P 2.3–3.8|F 15.3–32.2|F 49.2–70.6|P 3.9–14.9|—|—|P 2.7–4.7|F 6.3–9.5|P 0|P 0|—|0|
|security|1|AVERAGE|P 3/3|—|P 3/3|P 0|P 2.3–3.8|P 44.1–45.6|F 39.6–66.4|F 7.1–17|—|—|P 2.7–4.6|F 5.8–6.4|P 0|P 0|—|0|
|backup|2|ACE|P 3/3|F 51.9–86.4|—|P 3.5–4|P 6.5–6.8|P 51.8–56.4|F 43.8–54.8|P 10.4–10.5|P 5|P 2/2|P 6.5–6.8|F 5.6–6.8|P 0|P 0|F 2.5–15|0|
|backup|2|AVERAGE|2/3|—|P 3/3|P 3.9–4.4|P 7.2–7.7|P 68.7–108.2|F 15.6–36|P 7.2–10.9|F 0–5|P 2/2|F 7.2–11.6|F 7.7–9.8|P 0|P 0|F 0.4–21.2|0|
|hunters|2|ACE|P 3/3|F 66.3–100|—|P 0.8–1|P 6.5–8.5|F 20.6–29.2|F 26.1–53.2|P 6.5–8.5|—|—|F 6.5–8.5|F 1.3–7.1|P 0|P 0|—|0|
|hunters|2|AVERAGE|3/3|—|P 3/3|P 1.3–1.7|P 8.1–12|P 58–149.5|P 8.2–24.9|P 8.1–12|—|—|F 8.1–12|F 6.5–7.5|P 0|P 0|—|0|
|rival|2|ACE|F 2/3|F 85.8–90.3|—|P 0.8–1|P 6.4–7.4|F 13.4–23.3|F 49.5–61.5|P 6.3–7.4|—|—|P 6.3–7.4|F 5.1–6.1|P 0|P 0|F 4.8–7|0|
|rival|2|AVERAGE|1/3|—|P 3/3|P 1.3–1.7|P 7.1–8.5|F 31.9–80|P 12.6–29.5|P 7.1–8.5|—|—|F 7.1–8.5|F 6.4–11.2|P 0|P 0|F 53.3|0|
|convoy|1|ACE|P 3/3|F 73.9–100|—|P 0|P 8.2|P 89.4–121.9|F 25.7–30.4|P 9.2|F 0–0.6|P 2/2|F 9.2–11|F 7–8.9|P 0|P 0|F 75.7|0–0.3|
|convoy|1|AVERAGE|P 2/3|—|P 3/3|P 0|P 8.8|P 96.8–129.4|F 28.6–44|P 9.8–13.1|F 1.7–5|P 2/2|F 9.8|F 8.2–14.8|P 0|P 0|—|0.3|
|wreck|1|ACE|P 3/3|F 84.5–100|—|P 6.2|P 14.4|P 106.4–110.9|F 31.9–41.2|F 15.4|F 1.3–5.3|P 2/2|F 9.2|F 9.3–12.6|P 0|P 0|—|0.2–0.5|
|wreck|1|AVERAGE|P 2/3|—|P 3/3|P 6.2|P 15.1|P 69.5–114.9|F 35.9–49.7|F 16|F 0–5.4|P 2/2|F 9.8|F 8.8–9.3|P 0|P 0|—|0–0.4|
|trap|1|ACE|P 3/3|F 76.4–100|—|P 0|P 8.7–9.3|F 31.4–43.9|F 26.7–36.2|P 9.6–10.3|—|—|F 9.6–10.3|F 7.1–9.8|P 0|P 0|—|0.3|
|trap|1|AVERAGE|P 2/3|—|P 3/3|P 0|P 9.1–9.5|F 39.7–49.9|F 32.7–49.6|P 10–10.5|—|—|F 10–10.5|F 7.2–9.2|P 0|P 0|—|0.4–0.5|
|power|1|ACE|P 3/3|F 86.2–93.4|—|P 4.2|P 12.3|P 87.7–131.6|F 31.3–35|P 13.2|F 0–5.5|P 2/2|F 9.1–10.6|F 7.9–12.5|P 0|P 0|—|0|
|power|1|AVERAGE|P 3/3|—|P 3/3|P 4.2|P 12.9|P 111.3–139.1|F 29.8–37.9|P 13.8|F 1.1–5.4|P 2/2|F 9.7|F 8.7–10.8|P 0|P 0|—|0|
|disabled|1|ACE|P 3/3|F 62.5–100|—|P 4.2|P 12.3|P 100.8–127.4|F 30.8–36.7|P 13.2|F 0|P 2/2|F 9.1–10.6|F 8.2–11.2|P 0|P 0|—|0|
|disabled|1|AVERAGE|F 0/3|—|P 3/3|P 4.2|P 12.9|P 65.7–90.4|F 28.7–43.9|P 13.8|F 0–5.5|P 2/2|F 9.7–10.5|F 8.1–8.9|P 0|P 0|—|—|
|debris|1|ACE|P 3/3|F 62–100|—|P 5.2–6.8|P 13.3–13.7|F 38.7–51.9|F 40.2–42.7|P 14.3–14.7|—|—|F 9.1–9.5|F 7.8–10.6|P 0|P 0|—|0|
|debris|1|AVERAGE|F 0/3|—|P 3/3|P 5.2–8|P 13.9–14.9|F 18–38.1|F 50.4–88|F 14.9–15.8|—|—|F 9.7–10.6|F 1.4–7.8|P 0|P 0|—|—|
|jettison|1|ACE|P 3/3|F 86.2–93.4|—|P 4.2|P 12.3|P 87.7–131.6|F 31.3–35|P 13.2|F 0–5.5|P 2/2|F 9.1–10.6|F 7.9–12.5|P 0|P 0|—|0|
|jettison|1|AVERAGE|P 3/3|—|P 3/3|P 4.2|P 12.9|P 111.3–139.1|F 29.8–37.9|P 13.8|F 1.1–5.4|P 2/2|F 9.7|F 8.7–10.8|P 0|P 0|—|0|
|dispute|1|ACE|P 3/3|F 69.7–76.2|—|P 0|P 0.3–2.5|F 101.9–156.4|F 19.6–32.8|P 8.2–13.4|F 0–5.3|P 3/3|F 10.7–14.9|F 7.8–10.6|P 0|P 0|—|0.2–0.3|
|dispute|1|AVERAGE|P 2/3|—|P 3/3|P 0|P 0.3–4.5|P 102.9–106.4|P 21.6–29.7|P 8.7–13.4|F 0–5.4|P 3/3|F 11.3–13.7|F 7.3–10.3|P 0|P 0|—|0.1|
|skirmish|1|ACE|P 3/3|F 100|—|P 0|F 9.1 (1 absent)|P 70.9–91.9|F 39.9–56.8|F 13.2–19.1|P 5.1–5.5|P 2/3|F 9.7|F 5.6–12.5|P 0|P 0|F 0.4–34.6|0.3–0.5|
|skirmish|1|AVERAGE|P 3/3|—|P 3/3|P 0|P 10.6–10.9|P 64.4–102.9|F 45.3–69.7|F 14.3–29.5|P 5.1–5.3|P 2/3|F 10.5–10.6|F 7.4–8.3|P 0|P 0|F 12.8–60.6|0.1–0.5|
|skirmish-red|1|ACE|P 3/3|F 100|—|P 2.3|P 8.9–9.9|P 84.4–121.4|F 39.6–58.1|F 15.2–23.9|F 0–0.3|P 2/3|F 9.1–9.6|F 5.9–10|P 0|P 0|F 7.3–71|0.1–0.3|
|skirmish-red|1|AVERAGE|P 2/3|—|P 3/3|P 4–4.3|F 31.1–72.2 (1 absent)|F 22.8–142.9|F 44.7–65.2|F 9.7–19.6|F 0|P 2/3|F 9.7–15.7|F 5.9–11.9|P 0|P 0|F 36.4|0.1–0.2|
|recorder|1|ACE|P 3/3|F 88.5–100|—|P 0|P 8.2|P 95.4–135.4|F 25.8–39.4|P 9.1–12.8|F 0–5.3|P 2/2|F 9.1–11.7|F 8.1–12.7|P 0|P 0|—|0–0.4|
|recorder|1|AVERAGE|P 3/3|—|P 3/3|P 0|P 8.8|P 100.4–104.4|F 24.6–34.1|P 9.8–13.1|F 0.2–5.1|P 2/2|F 9.8|F 10.6–11.1|P 0|P 0|—|0.1–0.3|
|sighting|1|ACE|P 3/3|F 81.8–92.3|—|P 0|P 8.2|P 61.4–102.4|F 46.4–51.5|P 10.3–12.8|F 2–5.2|P 2/2|F 9.1|F 8.2–12.9|P 0|P 0|—|0–4.2|
|sighting|1|AVERAGE|P 3/3|—|P 3/3|P 0|P 8.8|P 70.4–78.4|F 32.9–38.6|P 9.8|F 0–0.7|P 2/2|F 9.8–10.2|F 8–13.9|P 0|P 0|—|0|
|drover|2|ACE|P 3/3|F 56.3–75.2|—|P 0|P 3.2–6.9|F 19.4–30.4|F 27–34.9|P 4.3–5.5|—|—|P 4.3–5.5|P 0.4–4|P 0|P 0|F 2.4–11.1|0|
|drover|2|AVERAGE|3/3|—|P 3/3|P 0|P 3.3–7.1|F 16.6–37.5|F 18.8–41.6|P 4.3–5.7|—|—|P 4.3–5.7|P 0.4–1.1|P 0|P 0|F 0–21.4|0|
|caravan|2|ACE|F 2/3|F 0–57.7|—|P 0|P 8.1–8.8|P 45–64.5|F 24.6–32.4|P 6.1–6.4|—|—|P 6.1–6.4|F 4.1–13.4|P 0|P 0|F 0–10.7|0|
|caravan|2|AVERAGE|0/3|—|P 3/3|P 0|P 8.3–9.9|F 34.7–43.5|P 19.4–24.4|P 6.4–6.9|—|—|P 6.4–6.9|F 6.8–9.7|P 0|P 0|—|—|
|ironjaw|2|ACE|P 3/3|P 51.4–68.8|—|P 0.7–0.8|P 6.5–6.8|P 70–98|F 29.7–47.5|P 6.5–6.8|F 0|P 3/3|F 9.9–14.3|F 6.7–9.6|P 0|P 0|F 34.9–45.1|0|
|ironjaw|2|AVERAGE|0/3|—|P 3/3|P 1.2–1.4|P 7.2–7.7|F 35.7–66.1|P 15.7–21.9|P 7.2–7.8|—|—|P 7.2–7.8|F 7.6–10.8|P 0|P 0|—|—|
|barge|2|ACE|P 3/3|P 67.6–72|—|P 0.7–0.8|P 6.5–6.8|P 90–96.6|F 30.8–41.6|P 6.8–12.7|F 0|P 3/3|F 12.6–17.4|F 6.4–10.7|P 0|P 0|F 30.4–50.8|0|
|barge|2|AVERAGE|0/3|—|P 3/3|P 1.2–1.4|P 7.2–7.7|F 31.6–89.7|P 13.3–28.2|P 7.2–7.8|F 0|P 3/3|F 7.2–12.5|F 6.5–10.8|P 0|P 0|—|—|
|rookery|3|ACE|F 2/3|F 0–95.3|—|P 0|P 10.3–11.3|F 39–60.8|F 45–47.6|P 10.6–11.5|—|—|F 11.3–12.3|F 11.7–13.1|P 0|P 0|F 0–4.4|0|
|rookery|3|AVERAGE|2/3|—|P 3/3|P 0|P 12–13.1|F 33–47.8|F 39.8–48|P 12.9–13.7|—|—|F 14.8–33|F 4.7–13.2|P 0|P 0|P 0|0|
|siege|2|ACE|P 3/3|F 35.5–66.3|—|P 0|P 13.3–14.4|F 36.4–46.8|F 37.5–47.7|P 10.9–12|—|—|F 10.9–12|F 5.3–11.8|P 0|P 0|F 14.1–22.6|0|
|siege|2|AVERAGE|3/3|—|P 3/3|P 0|P 15.8–16.3|P 72.2–106.4|P 24.2–28.6|F 13.9–17.2|—|—|F 13.9–16.8|F 14.1–39.5|P 0|P 0|F 0–43.4|0|
|picket|2|ACE|P 2/3|F 46–75.8|—|P 0|P 13–16.7|F 39.8–42.1|F 39.4–43.2|P 11.1–11.6|—|—|F 11.1–11.6|P 4.2–5.1|P 0|P 0|F 24.6–25.7|0|
|picket|2|AVERAGE|0/3|—|P 3/3|P 0|F 21.2–22.7|F 29.4–35.7|F 39.4–46.7|P 13.6–14|—|—|F 13.6–14|F 7.2–8.4|P 0|P 0|—|—|
|skidbladnir|3|ACE|P 3/3|F 17.5–72.8|—|P 0|P 9.7–11.4|P 45.9–95.5|F 38.5–43.4|P 9.7–10.7|—|—|F 11.2–11.4|F 5.5–14.8|P 0|P 0|F 0–28.6|0|
|skidbladnir|3|AVERAGE|0/3|—|P 3/3|P 0|P 11.6–12.3|F 31–47.4|F 29.2–48.2|P 11.8–12.9|—|—|F 17.5–31|F 5.1–8.5|P 0|P 0|—|—|
|ash|1|ACE|P 3/3|F 99–100|—|P 0|F 9.2–22.7|P 55–60.4|F 43.7–49.5|F 16.2|P 7|F 1/2|F 9.2|F 8.2–14.2|P 0|P 0|P 0|0|
|ash|1|AVERAGE|P 3/3|—|P 3/3|P 0|P 12.1–13.3|P 60.8–80.5|F 36–45.1|F 16.7–16.8|P 7|F 1/2|F 9.7–9.8|F 6.8–8.8|P 0|P 0|P 0|0|
|rescue|1|ACE|P 3/3|F 62.6–100|—|P 0|P 8.3|P 137.5–147.9|F 37–39.7|P 14|F 2.5–5|P 2/3|F 9|F 7.3–13.6|P 0|P 0|P 0|0|
|rescue|1|AVERAGE|P 2/3|—|P 3/3|P 0|P 8.9|F 97.3–181.5|F 28.3–44.5|P 14.1–14.3|P 5|P 2/3|F 9.1–9.3|F 7.3–8.8|P 0|P 0|P 0|0|
|recorderRin|1|ACE|P 3/3|F 100|—|P 0|P 8.3|P 74–87.2|F 29.1–40.1|P 9.2–12.9|F 0.4–5|P 2/3|F 9.2|F 7.1–8.2|P 0|P 0|P 0|0|
|recorderRin|1|AVERAGE|P 3/3|—|P 3/3|P 0|P 8.9|P 83.5–119.4|F 29–37.2|P 9.8–13.5|F 0.6–5|P 2/3|F 9.8|F 6.9–9.4|P 0|P 0|P 0|0|
|recorderPaul|1|ACE|P 3/3|F 52–100|—|P 0|P 8.6|P 122.5–158.3|F 33.9–48.4|P 13.4–14|P 5|P 2/2|F 8.9–9|F 9.2–12.3|P 0|P 0|P 0|0|
|recorderPaul|1|AVERAGE|P 1/3|—|P 3/3|P 0|P 9–9.3|P 102.3–152.1|F 35.5–45|P 14–14.7|P 5|P 2/2|F 9.6–9.7|F 9–11.1|P 0|P 0|P 0|0|
|redwake|1|ACE|P 3/3|F 32.8–82.1|—|P 0.8|P 12–12.9|P 106.5–131.3|F 50–55.9|F 19.5–31.8|P 5–5.5|P 2/2|F 14.5–26.8|F 8.1–11|P 0|P 0|P 0|0|
|redwake|1|AVERAGE|P 1/3|—|P 3/3|P 1.3|P 15|F 29–163.6|F 58.8–72.4|F 15.9–65.9|P 5|P 2/2|F 15.9–28.9|F 6.5–6.7|P 0|P 0|P 0|0|
|kestrel|2|ACE|P 0/3|—|—|P 0–0.5|P 0.3–0.8|F 23.1–27.7|F 25.6–31.9|P 3.9|—|—|P 0|F 10.8–13.1|F 12|P 0|—|—|
|kestrel|2|AVERAGE|P 0/3|—|P 3/3|P 0–0.5|P 0.3–0.8|F 13.8–15.3|P 24.3–25.3|P 3.2–3.5|—|—|P 0|P 5.5–5.8|F 12|P 0|—|—|
|paul|2|ACE|P 3/3|F 99–100|—|P 0|P 6.1|P 104.3–108.6|F 38.4–44.6|F 16.3–18.4|F 0.7–5.5|P 2/2|F 5.9–13.3|F 8.6–11.6|P 0|P 0|F 4.8–18.5|5|
|paul|2|AVERAGE|0/3|—|P 3/3|P 0|P 6.6|F 132.1–181.6|P 18.1–19.4|F 13.8–20.9|F 0–5|P 2/2|F 9–15.8|F 8.2–13.7|P 0|P 0|—|—|
|courier|2|ACE|P 3/3|P 29.2–44.5|—|P 0|P 3|F 31.1–31.5|F 44.9–46|P 9|—|—|F 9|F 7.4–9.1|P 0|P 0|P 0|0|
|courier|2|AVERAGE|0/3|—|P 3/3|P 0|P 3|F 21.7–23.9|F 55.5–61.3|P 11.2|—|—|F 11.2|P 4.9|P 0|P 0|—|—|
|relay|1|ACE|P 3/3|F 49.6–98.5|—|P 0|P 9.2–13.4|P 68.2–96.3|F 23.7–54.8|P 9.8–14.6|—|—|F 9.8–14.2|F 7.6–14.1|P 0|P 0|—|0|
|relay|1|AVERAGE|P 1/3|—|P 3/3|P 0|P 11–15.3|P 48.8–130.6|F 35.2–44.9|F 11.8–16.1|—|—|F 11.8–16.1|F 8.4–13.1|P 0|P 0|—|0|
|beam|1|ACE|P 3/3|F 92.7–100|—|F 6–10.5|P 9.9–10.9|F 31.7–42.4|F 37–59.3|P 10.7–12.6|—|—|F 10.7–11.7|F 7.2–12|P 0|P 0|—|0|
|beam|1|AVERAGE|P 3/3|—|P 3/3|F 6.5–16.5|F 10.7–22.6|P 44.6–64.4|F 46–48.6|F 11.6–17.3|—|—|F 11.6–14|F 12.2–14.7|P 0|P 0|—|0|
|opportunist|2|ACE|P 3/3|F 39.2–100|—|P 3.9–4.2|F 7.4–8.4 (1 absent)|F 7.1–79.1|F 34–91.1|P 6.4–10.5|P 4.2–5|P 2/2|P 6.4–6.8|F 0.6–7.8|P 0|P 0|F 39.5–48.8|0|
|opportunist|2|AVERAGE|1/3|—|P 3/3|P 4.3–4.7|F 9.1–9.8 (1 absent)|F 8.2–75.9|F 30.7–88.8|P 7.3–10.9|P 5|P 2/2|P 7.3–7.7|F 0.9–7.5|P 0|P 0|—|0|
|sealed|2|ACE|P 3/3|F 35.7–76.1|—|P 3.9–4.2|P 6.4–6.7|P 62.8–64.1|F 38.6–40.2|P 10.4–10.5|P 5|P 2/2|P 6.4–6.8|F 6.2–10.4|P 0|P 0|F 3.8–49.8|0|
|sealed|2|AVERAGE|0/3|—|P 3/3|P 4.3–4.7|P 7.3–7.7|F 34.3–58.4|F 15.4–30.3|P 7.3–7.7|—|—|P 7.3–7.7|F 6.3–10|P 0|P 0|—|—|
|fieldClaim|1|ACE|P 3/3|F 98.5–100|—|P 6–6.3|P 9.9–10.2|F 18.9–30.4|F 43.8–56.5|P 10.7–11.1|—|—|F 10.7–11.1|F 6.3–10.4|P 0|P 0|—|0|
|fieldClaim|1|AVERAGE|P 3/3|—|P 3/3|P 6.6–7.3|P 10.9–11.5|F 25–37.1|F 42.9–56|P 11.8–12.4|—|—|F 11.8–12.4|F 7–12.2|P 0|P 0|—|0|
|veilWarrant|2|ACE|P 3/3|F 92–97.1|—|P 8.2|P 12.1|F 36.1–42.1|F 57.6–66.3|P 12.1–12.3|P 5|P 2/2|P 7.3|F 5.8–10.8|P 0|P 0|F 0–15.5|0|
|veilWarrant|2|AVERAGE|0/3|—|P 3/3|P 9.6|P 13.3–13.7|P 60.6–109.7|F 17.8–30.3|P 13.7|F 0|P 2/2|F 8.9–10.3|F 11.2–15.6|P 0|P 0|—|—|
|deckWarrant|3|ACE|P 3/3|F 45.3–84|—|P 0.5|P 6.2–6.7|P 65.2–84.3|F 44.5–58.4|P 10.8–12.7|P 5|P 2/2|P 6.7|F 6.3–14.6|P 0|P 0|F 0–22.3|0|
|deckWarrant|3|AVERAGE|0/3|—|P 3/3|P 0.7|P 7.1–8|P 57.8–118.4|F 30.1–39|P 8–12.6|F 0–5|F 1–2/2|F 7.6–12.3|F 14.3–15.4|P 0|P 0|—|—|
|oldPlan1|2|ACE|P 3/3|F 94.4–98.6|—|P 0|P 5.5–6.4|F 9.4–22|F 58.3–81.2|P 5.5–10.4|P 5|P 2/2|P 5.5–6.4|P 1.3–1.7|P 0|P 0|P 0|0|
|oldPlan1|2|AVERAGE|3/3|—|P 3/3|P 0|P 6–7|F 34–43.7|F 33.1–74.9|F 7–23.3|F 0|P 2/2|F 6–8.8|F 5.2–7.6|P 0|P 0|—|0–23.3|
|oldPlan2|2|ACE|P 3/3|F 81.2–94.6|—|P 0|P 5.9–6.3|P 47.1–52.9|F 47.3–51.6|P 6.3–6.7|F 0|P 2/2|F 7.4–9.8|F 5.7–6.1|P 0|P 0|F 30.3–31.9|0|
|oldPlan2|2|AVERAGE|1/3|—|P 3/3|P 0|P 6.6–7|P 85.2–95.2|P 14.5–15.9|P 7|F 0|P 2/2|F 14.3–18.3|F 9.6–11.5|P 0|P 0|—|0|

## Combat and economy

Arithmetic means across all runs, including losses, except for maximum concurrency and counts of departures. Rates use each run’s own duration. Terrain counts separate the player and opponents. Flight income excludes the returned deposit, resale value and subsequent noncombat work.

|Scene|Tier|Pilot|Outcomes|Alive|Seconds|Search/close/wait|Peak/mean|Taken/near per min|Fired/hit per min|Hull/shield %|Terrain self/NPC|Fled/running at end/ordered|cr|cr/min|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|bounty1|1|ACE|2 win, 1 suspended|3/3|113.8|11.3/24.7/19.1|2/1.5|14.6/111.4|58.4/55.3|100/49.2|0/0|4/0/2|10634|7634|
|bounty1|1|AVERAGE|2 win, 1 lost|2/3|72.6|6.2/18.5/3.5|2/1.7|18.9/102.2|84.1/80.7|43.3/10.1|0/0|5/0/2|10600|8103|
|sweep1|1|ACE|3 win|3/3|119.6|15.8/23.1/0|3/1.7|15.8/96.8|71.4/68.2|100/63.6|0/0|8/1/0|15490|7786|
|sweep1|1|AVERAGE|2 win, 1 lost|2/3|102.2|10/19.4/1.7|3/1.7|15.5/118|86.9/83.5|27.6/25.9|0/0|4/3/0|10351|5520|
|nest1|1|ACE|3 win|3/3|118.9|13/26.3/0.9|3/1.6|11.6/96.4|75.4/72.3|100/95.8|0/0|5/2/0|10474|5306|
|nest1|1|AVERAGE|2 lost, 1 win|1/3|82.7|8.9/15.7/0|3/1.9|15.7/105.4|83.2/79.4|33.3/12.5|0/0|2/1/0|3421|1958|
|port1|1|ACE|3 win|3/3|65.8|6.9/20.9/5|2/1.6|31.3/46|62.6/60.1|82.2/23.8|0/0|1/0/0|2791|2544|
|port1|1|AVERAGE|2 win, 1 lost|2/3|67.9|8.7/31.4/5|2/1.5|25.3/52.1|64.8/59.2|37.5/33.3|0/0|4/2/0|1958|1818|
|raid1|1|ACE|3 win|3/3|126.7|19.6/16.7/1.7|3/1.8|12.4/87.3|78.3/74.2|100/45.7|0/0|6/0/0|437|220|
|raid1|1|AVERAGE|1 win, 2 lost|1/3|85.2|20.1/9.7/2.8|3/1.7|11.9/119|73.8/71.4|33.3/9.4|0/0|4/1/0|275|196|
|hyper1|1|ACE|3 win|3/3|110|16.6/13.4/4.7|2/1.5|13.2/98.4|76.7/72.9|100/77.6|0/0|4/1/0|458|252|
|hyper1|1|AVERAGE|2 lost, 1 win|1/3|87.7|14.7/16.6/2.5|3/1.7|9.4/107.9|84.9/80.6|33.3/28.3|0/0|5/2/0|282|187|
|bounty2|2|ACE|3 win|3/3|40.8|4.1/11.7/5|3/2.1|25.1/139.1|201.7/151.3|100/51.8|0/0|5/0/6|33293|49133|
|bounty2|2|AVERAGE|3 lost|0/3|54.6|2.4/11.2/3.3|3/2.3|29.2/123.4|302.7/79.8|0/0|0/0|5/1/0|917|985|
|sweep2|2|ACE|3 win|3/3|51.1|5.3/11.7/5|3/1.9|19.1/119.2|267.7/177|100/57.6|0/0|6/2/0|34120|40321|
|sweep2|2|AVERAGE|3 lost|0/3|44.8|1.5/7/0|3/2.5|35.6/137.8|334.1/61.3|0/0|0/0|3/1/0|243|313|
|nest2|2|ACE|3 win|3/3|55.6|7.6/12.8/5|3/2|26.8/99.2|246.1/162.7|100/27.8|0/0|8/1/0|29969|32449|
|nest2|2|AVERAGE|3 lost|0/3|62.2|2.3/9.5/0|4/2.4|27.8/95|328.4/66.3|0/0|0/0|2/0/0|1312|1091|
|port2|2|ACE|3 win|3/3|55.6|7/13/5|3/2|21.2/65.3|250.9/139.1|100/53|0/0|7/1/0|4710|5130|
|port2|2|AVERAGE|3 lost|0/3|55.9|3/10.4/2.4|3/2.5|32.6/71.5|258.5/20.1|0/0|0/0|1/0/0|437|367|
|raid2|2|ACE|3 win|3/3|64.7|17/5.8/5|3/2.1|33.5/95|256/161.9|99.2/22.9|0/0|8/2/0|3867|3663|
|raid2|2|AVERAGE|3 lost|0/3|61.9|6.8/4.4/0|4/2.7|28.4/173.3|328.1/62.7|0/0|0/0|4/1/0|713|733|
|hyper2|2|ACE|3 win|3/3|42.7|12.5/4.4/1.7|4/2.4|26.8/85|232.4/120.9|92.1/43.1|0.3/0|9/0/0|2792|2788|
|hyper2|2|AVERAGE|2 lost, 1 win|1/3|37.2|4.8/4/0|4/2.8|46.1/167.9|282.8/64.9|33.3/33.3|0.3/0|3/0/0|942|690|
|bounty3|3|ACE|3 win|3/3|64.5|8.8/17.7/10|3/2.1|37.9/77.1|243/159.9|99.9/19.2|0.3/0|6/0/6|85345|79653|
|bounty3|3|AVERAGE|3 lost|0/3|67.3|1.7/15.3/6.1|3/2|35/106|416.9/103.3|0/0|0/0|10/0/0|4263|3857|
|sweep3|3|ACE|3 win|3/3|75.2|9.1/17.5/10|3/2.1|37.5/61|256.7/161.6|83.9/20.1|0/0|15/3/0|85283|68237|
|sweep3|3|AVERAGE|3 lost|0/3|50.6|2.1/13.5/5|3/2.1|47.1/112.6|354.8/100.8|0/0|0/0|8/1/0|3139|3667|
|nest3|3|ACE|3 win|3/3|73.7|8.9/18.5/10|3/2|31.6/51.3|293.7/168.1|100/29.9|0/0|14/1/0|74253|60776|
|nest3|3|AVERAGE|3 lost|0/3|60.5|2.3/16.8/6.7|3/1.9|35.3/87.9|369.1/110.7|0/0|0/0|10/1/0|3937|3838|
|port3|3|ACE|3 win|3/3|59.7|6.4/18.1/10|3/1.9|21.6/67.6|205.8/123.1|99.9/71.3|0.3/0|7/1/0|8242|8299|
|port3|3|AVERAGE|2 lost, 1 win|1/3|70.4|4.4/20.4/10|3/2|30.7/82|323.8/71.8|33.3/13|0.7/0|9/0/0|6524|6059|
|raid3|3|ACE|3 win|3/3|73|20.2/8.6/10.1|3/2|30.7/124.2|274.9/176.7|99.8/37.2|1/0|11/0/0|11082|9204|
|raid3|3|AVERAGE|3 lost|0/3|56|8.6/5.1/1.7|4/2.2|45/181.5|426.7/88.1|0/0|0/0|6/2/0|2632|2570|
|hyper3|3|ACE|3 win|3/3|46.7|12.3/5.8/6.7|3/2.3|40.5/70.7|239/135.2|100/37.3|0/0|9/1/0|7034|6352|
|hyper3|3|AVERAGE|2 lost, 1 win|1/3|23.5|5.4/2.8/0|4/2.4|98.5/112.9|362/104.4|33.3/33.3|0/0|1/0/0|2236|5296|
|belt|1|ACE|3 win|3/3|96.1|7.4/18.9/5.2|2/1.8|12.7/91.3|61.2/58.3|100/47.8|0/0|5/3/3|16031|10178|
|belt|1|AVERAGE|2 win, 1 lost|2/3|73.4|9.5/17/0.5|3/1.8|13.5/87.1|84.6/81.1|45.9/11.7|0.3/0|1/0/2|10835|9344|
|graveyard|1|ACE|1 win, 2 suspended|3/3|111|16.1/25.7/1.9|3/1.6|15.4/107.2|68.7/66.7|100/59|3.3/0.3|4/0/1|5604|4374|
|graveyard|1|AVERAGE|2 suspended, 1 win|3/3|108.4|10.4/33.5/4.1|2/1.6|8.5/119.6|78/72|68.5/42.8|0/0|5/0/1|5575|4359|
|rings|3|ACE|3 win|3/3|66.3|9.1/17.9/10|3/2.2|31.9/52.4|233.3/145.8|87.3/21.3|0.3/0|8/0/6|84722|77069|
|rings|3|AVERAGE|3 lost|0/3|64.4|3.9/17.3/6.7|4/2|26.9/71.9|416.5/127.2|0/0|0/0|13/1/0|5321|4943|
|crucible|3|ACE|3 win|3/3|68.6|11.4/18.9/10|3/2.2|28.3/69.7|245.4/146.8|100/44|0/0|12/1/6|85131|74735|
|crucible|3|AVERAGE|3 lost|0/3|85.7|5.8/20.6/8.4|4/1.9|27.7/76.9|383.9/100.8|0/0|0/0|13/2/0|6481|4603|
|drydock|1|ACE|3 win|3/3|80.2|11.6/21.7/2.9|3/1.7|13/106.4|69.2/67.4|100/52.9|0/0|1/0/3|17071|13059|
|drydock|1|AVERAGE|2 win, 1 lost|2/3|72.9|6.5/18.3/3.3|3/1.8|12.9/117.8|73.6/69.2|30.1/1.7|0/0|4/1/3|11338|9370|
|minefield|1|ACE|3 win|3/3|72.3|6.4/25.7/8|2/1.6|12.7/86|71.8/66.4|99.9/74.7|0/0|2/0/2|16135|14714|
|minefield|1|AVERAGE|1 win, 2 lost|1/3|53.4|5.3/18.4/3.3|2/1.8|10.1/74.9|68.9/60.3|5.7/0|0/0|4/2/1|5340|4407|
|thunderhead|3|ACE|3 win|3/3|81.3|25.8/5.9/10|3/2|16.6/85.6|284.3/168.6|100/78.1|0.3/1|19/0/0|8751|6434|
|thunderhead|3|AVERAGE|2 lost, 1 timeout|1/3|148.4|40.6/3/2.8|4/2.3|31.8/74.2|340.6/61.5|10.1/4.7|0.3/0|9/1/0|3920|1660|
|veil|2|ACE|3 win|3/3|16.1|7.7/0.3/0|2/1.6|2.3/76.1|264.5/179.3|100/99.2|0/0|2/1/0|704|2672|
|veil|2|AVERAGE|3 win|3/3|45.3|10.6/0/0|2/1.4|3.9/99.7|296.8/77.5|100/84.9|0/0|2/0/0|745|1177|
|mourning-ledger|1|ACE|1 win, 1 lost, 1 suspended|2/3|53.4|17.2/14.2/1.4|1/1|57/87.7|44.8/42|66.7/48|0/0|1/1/0|2047|3684|
|mourning-ledger|1|AVERAGE|2 win, 1 lost|2/3|23.5|3.2/8.1/1.4|1/0.9|74.4/132.3|108/102.8|8.9/0|0/0|1/0/0|4093|9953|
|foundry-audit|1|ACE|3 win|3/3|35.6|5/9/0|2/2|7/95.9|63/60.2|100/76.5|0/0|0/0/3|7410|14508|
|foundry-audit|1|AVERAGE|2 win, 1 suspended|3/3|60.2|5.3/8.3/23.2|2/1.5|8.5/57.4|68.9/66|95.3/44.5|1/0|1/0/2|5018|9283|
|quiet-signal|3|ACE|3 win|3/3|16.8|3.4/6.2/0.7|2/1.8|24.4/92.3|178/128.7|100/89.9|0/0|2/0/1|9136|33585|
|quiet-signal|3|AVERAGE|3 win|3/3|20.9|1.4/6.8/0.7|2/1.7|53.9/125.3|348.8/96.6|88/37|0/0|1/0/2|9796|35979|
|cinder-crown|3|ACE|3 win|3/3|14.3|0.9/6.1/3.5|2/1.6|10.4/66|255.9/153.4|100/97|0/0|1/0/2|10728|58087|
|cinder-crown|3|AVERAGE|3 win|3/3|30|1.3/6.4/0|2/1.9|19.2/56.6|240.1/60.4|100/71.9|0/0|1/0/3|10220|21425|
|driftglass|1|ACE|3 win|3/3|47.7|4.4/7.8/0.4|2/1.4|47.9/50.7|85.3/82.8|67.7/45.7|0/0|0/0/0|0|0|
|driftglass|1|AVERAGE|1 win, 2 lost|1/3|54.4|10.7/12.1/0.2|2/1.2|27.8/63.2|81/79.1|22.6/17.2|0/0|2/1/0|0|0|
|shakedown|2|ACE|2 win, 1 lost|2/3|60.7|15.2/6/5|3/2.1|43.1/110.3|239.4/156.6|66.7/26.9|0/0|5/1/0|3241|3226|
|shakedown|2|AVERAGE|3 lost|0/3|70.8|7.1/3.7/0|4/2.6|25.4/146.3|345.9/61|0/0|0/0|6/0/0|942|652|
|gold|1|ACE|3 win|3/3|44.6|11.4/7.3/0|2/1.6|6.1/43.5|73.7/71|100/97.9|0.3/0|2/2/0|66|126|
|gold|1|AVERAGE|3 win|3/3|41.6|14.9/4.7/0|2/1.7|4/26.8|56.9/52.2|100/88.8|0.3/0|0/0/0|127|133|
|gate|2|ACE|3 win|3/3|43.2|15.9/5.4/3.4|3/2.3|20.3/69.1|191.9/120.9|100/54.8|0/0|5/1/0|2545|2522|
|gate|2|AVERAGE|2 lost, 1 win|1/3|27.5|4.4/3.3/0|3/2.9|27.2/148.4|256.5/37.4|33.3/33.3|0/0|1/0/0|222|296|
|claim|1|ACE|3 win|3/3|44.3|5.7/12.4/0|1/1|78.7/30.4|55.8/49.7|100/92.1|2.7/0|2/2/0|0|0|
|claim|1|AVERAGE|3 win|3/3|23.8|3.9/13.9/0|1/1|48.1/39.9|68.8/67.2|100/51.7|0/0|2/1/0|0|0|
|salvage|1|ACE|3 win|3/3|35.6|10.2/8.1/0|2/1.6|6.3/51.7|86.7/82.3|100/88.1|0/0|2/1/0|173|306|
|salvage|1|AVERAGE|3 win|3/3|55.3|11.1/9.3/0|2/1.7|4/57.9|81/76.7|100/88.9|0/0|1/1/0|172|189|
|trader|1|ACE|3 win|3/3|30.7|6.2/7.5/0|1/1|4.1/58|69.6/62|100/96.4|0/0|2/0/0|37|76|
|trader|1|AVERAGE|3 win|3/3|34.3|9.3/8.4/0|1/1|5.3/89.7|70.6/66.5|100/81.9|0/0|2/1/0|0|0|
|rookGuard|1|ACE|3 lost|0/3|57|1.2/25.3/0|1/1|55.3/33.3|113/109.4|0/0|0/0|0/0/0|0|0|
|rookGuard|1|AVERAGE|3 lost|0/3|48.6|2.1/30.9/0|1/1|28.7/26.7|73.6/73.6|0/0|0/0|0/0/0|0|0|
|gateGuard|1|ACE|3 timeout|3/3|155|1.3/68.1/0|1/1|0.1/2.6|96.9/96.9|100/100|0/0|0/0/0|0|0|
|gateGuard|1|AVERAGE|3 timeout|3/3|155|2.2/72/0|1/1|0/3.2|85.2/85.2|100/100|0/0|0/0/0|0|0|
|homeGuard|1|ACE|3 lost|0/3|59.4|1.2/23.2/0|3/3|54.3/25|119.6/118.2|0/0|0/0|0/0/0|0|0|
|homeGuard|1|AVERAGE|3 lost|0/3|42.7|2.1/28/0|3/3|32.6/17.8|69.3/69.3|0/0|0/0|0/0/0|0|0|
|security|1|ACE|3 win|3/3|24.3|0.7/14.7/0|1/1|0/15.5|63.2/54.6|100/100|0/0|1/0/0|0|0|
|security|1|AVERAGE|3 win|3/3|44.9|6.3/15.6/0|1/1|8/51.8|57.9/52.5|100/39.6|0/0|3/2/0|0|0|
|backup|2|ACE|3 win|3/3|54.7|15.3/7.2/5|3/2.1|29/93.6|246.5/157.7|100/43.6|0/0|7/1/0|3316|3670|
|backup|2|AVERAGE|2 win, 1 lost|2/3|89.8|11.4/7.2/1.7|4/2.4|20.6/97.6|300.2/58.6|22.6/8.9|0/0|7/2/0|2130|1440|
|hunters|2|ACE|3 win|3/3|25.3|2.7/6.6/0|2/1.5|24.1/141|269.3/176.4|100/77.3|0/0|3/1/0|0|0|
|hunters|2|AVERAGE|3 win|3/3|92.5|4/9.1/0|2/1.4|10.9/165.2|326.2/64.3|66.1/55.6|0/0|2/1/0|0|0|
|rival|2|ACE|2 win, 1 escaped|3/3|18.4|3.8/5.9/0|2/1.8|19.1/83.6|230.6/166.1|100/81.7|0/0|2/2/0|450|1305|
|rival|2|AVERAGE|2 escaped, 1 win|3/3|47.9|3.2/6.3/0|2/1.8|25.6/154.5|348.6/62.2|92.7/27.6|0/0|1/0/0|225|169|
|convoy|1|ACE|3 win|3/3|103.3|10/19/0.3|3/1.7|10.3/104.7|80.1/77.5|100/82.6|0/0|6/2/0|3000|1773|
|convoy|1|AVERAGE|1 lost, 2 win|2/3|107.7|10.6/23.8/4.1|2/1.7|8.8/95.5|89.5/84.7|66.7/32.2|0/0|9/3/0|2078|1131|
|wreck|1|ACE|3 win|3/3|108.6|6.8/21.9/10|2/1.4|11.4/120|73.3/70.4|100/85.7|0/0|7/4/0|0|0|
|wreck|1|AVERAGE|2 win, 1 lost|2/3|97.3|8.1/21/9.2|3/1.5|7.9/88.4|76.6/72.8|50.1/43|0/0|4/1/0|0|0|
|trap|1|ACE|3 win|3/3|39.3|2.3/9.8/0.3|2/1.5|10.5/75.9|77.1/74.9|100/72.8|0/0|0/0/0|0|0|
|trap|1|AVERAGE|1 lost, 2 win|2/3|44.8|3.4/13.6/0.3|2/1.9|11.8/111.5|74.4/71.7|11.3/3.1|0/0|1/1/0|0|0|
|power|1|ACE|3 win|3/3|107.6|9.5/19/6.8|3/1.6|8.6/112.1|77.6/75.2|100/81.7|0/0|7/6/0|0|0|
|power|1|AVERAGE|3 win|3/3|122.5|11/21.3/8.1|2/1.4|6.3/104.8|74.1/71.3|99.5/78.3|0/0|6/3/0|0|0|
|disabled|1|ACE|3 win|3/3|110.3|11.5/21.3/4.2|3/1.7|11/128.5|82.8/79.8|100/56.4|0/0|8/3/0|0|0|
|disabled|1|AVERAGE|3 lost|0/3|78.5|5.1/16.8/6.4|3/1.7|16.5/143.7|72.4/69.8|0/0|0/0|2/1/0|0|0|
|debris|1|ACE|3 win|3/3|44.1|4.5/8.4/5.2|2/1.5|6.5/72.3|77.1/75.7|100/59.5|0/0|1/1/0|0|0|
|debris|1|AVERAGE|3 lost|0/3|25.7|3/8.6/5.2|2/1.5|7.9/94.1|44.7/39.5|0/0|0/0|0/0/0|0|0|
|jettison|1|ACE|3 win|3/3|107.6|9.5/19/6.8|3/1.6|8.6/112.1|77.6/75.2|100/81.7|0/0|7/6/0|0|0|
|jettison|1|AVERAGE|3 win|3/3|122.5|11/21.3/8.1|2/1.4|6.3/104.8|74.1/71.3|99.5/78.3|0/0|6/3/0|0|0|
|dispute|1|ACE|3 win|3/3|127.4|14.8/14.2/3.4|3/1.8|28.2/108.3|81.6/80.3|100/46|0/0|9/2/0|1224|597|
|dispute|1|AVERAGE|2 win, 1 lost|2/3|104.1|9.3/15.5/2.4|3/1.6|23.1/112.3|98/94.9|55.3/16.8|0/0|9/4/0|807|464|
|skirmish|1|ACE|3 win|3/3|80.3|0.4/32.4/5.7|2/1.5|0/2.2|59.9/53|100/100|0/0|4/1/0|750|567|
|skirmish|1|AVERAGE|3 win|3/3|78.8|2.3/38.3/5.5|2/1.5|0/2.2|69.1/61.5|100/100|0/0|5/3/0|750|596|
|skirmish-red|1|ACE|3 win|3/3|99.1|4.2/46.6/0.3|3/1.6|0.2/5.8|79.3/73.1|100/100|0/0|1/1/0|750|465|
|skirmish-red|1|AVERAGE|2 win, 1 betrayed|3/3|93.4|6.6/36.9/0.1|3/1.7|1.2/10.6|66.9/58.8|100/100|0/0|1/1/0|500|236|
|recorder|1|ACE|3 win|3/3|110.4|9.9/23.6/3.6|3/1.5|8.7/127.5|76.2/72.4|100/92.3|0/0|5/2/0|0|0|
|recorder|1|AVERAGE|3 win|3/3|102.3|7.5/21.4/2.1|2/1.5|9.8/114.5|84.9/81.6|100/37.6|0/0|9/6/0|0|0|
|sighting|1|ACE|3 win|3/3|77.9|8.3/23.5/5.5|2/1.5|10.5/127.5|74.8/71.2|100/76.8|0/0|5/1/0|5380|4319|
|sighting|1|AVERAGE|3 win|3/3|75.3|6.4/20.4/0.2|3/1.8|9.7/113|85.2/79.9|71.3/10.2|0/0|4/0/0|5380|4307|
|drover|2|ACE|3 win|3/3|23.4|2.2/4.9/0|3/2.1|239.6/30.7|288.8/259.5|100/46|0/0|2/1/0|0|0|
|drover|2|AVERAGE|3 win|3/3|29.7|2.1/5.3/0|3/1.7|186.9/77|337.1/241.7|69.1/9.5|0/0|3/1/0|0|0|
|caravan|2|ACE|1 lost, 2 win|2/3|53.1|7.2/8.6/0|4/2.3|249.9/33.7|304.4/283.1|61.9/14.5|0.7/0|4/2/0|0|0|
|caravan|2|AVERAGE|3 lost|0/3|37.7|1.8/6.6/0|4/2.4|250.8/31|380.4/337.9|0/0|0/0|1/0/0|0|0|
|ironjaw|2|ACE|3 win|3/3|80.2|15.5/13/0|4/2.7|17.4/117|266.1/196.4|100/37.4|0.3/0|10/2/0|4128|3206|
|ironjaw|2|AVERAGE|3 lost|0/3|48.3|2.5/6.5/0|4/3.7|25/137.3|273.3/38.2|0/0|0/0|1/1/0|175|244|
|barge|2|ACE|3 win|3/3|93.6|18.4/16.2/0|5/2.7|13.8/100|238.2/143.9|100/52.1|0/0|9/0/0|4102|2625|
|barge|2|AVERAGE|3 lost|0/3|52.4|2.8/6.5/0|5/3.8|25.4/167.3|269/48|0/0|0/0|2/0/0|490|543|
|rookery|3|ACE|2 win, 1 lost|2/3|50.8|11.5/12.1/0|5/3|64.5/90.2|303.1/238.1|34.7/30.7|0.3/0|4/0/0|4096|5257|
|rookery|3|AVERAGE|2 win, 1 lost|2/3|41.8|2.5/15.3/0|5/2.6|61.1/88.2|431/241.5|6.2/3.6|0/0|5/0/0|6935|9642|
|siege|2|ACE|3 win|3/3|42.2|6.5/11.4/0|3/2.3|45.8/30|239.8/185.5|95.5/28.6|0.3/0|4/1/0|0|0|
|siege|2|AVERAGE|3 win|3/3|84.1|3.2/18.7/0|3/2.1|17.7/53.4|301.9/98.7|80.2/37.2|0/0|3/0/0|0|0|
|picket|2|ACE|2 win, 1 lost|2/3|40.9|5.2/11.4/0|3/2.2|88.6/137.7|274.4/222.1|65.9/25.4|0/0|3/2/0|0|0|
|picket|2|AVERAGE|3 lost|0/3|33.2|0.1/13.8/0|3/2.7|93.3/110|272.3/161.1|0/0|0/0|0/0/0|0|0|
|skidbladnir|3|ACE|3 win|3/3|68.6|13.7/14.5/0|4/1.9|58.8/50.4|332.5/229.3|66.4/22.5|0.3/0|7/1/0|0|0|
|skidbladnir|3|AVERAGE|3 lost|0/3|41.7|2.2/14.2/0|4/2.2|64.2/89.4|389.2/190.7|0/0|0/0|3/0/0|0|0|
|ash|1|ACE|3 win|3/3|58|1.6/18.2/7|1/0.9|1.4/23.3|70.3/66.9|100/99.3|0/0|0/0/0|347|358|
|ash|1|AVERAGE|3 win|3/3|68.5|1.2/19.5/7|1/0.9|0.9/23.6|71.9/68.3|100/97.7|0/0|0/0/0|372|336|
|rescue|1|ACE|3 win|3/3|141.3|15.8/29/9.2|3/2|12.7/53.8|66.6/63.2|81.7/76.1|0/0|0/0/0|482|205|
|rescue|1|AVERAGE|1 lost, 2 win|2/3|141|12.6/29.5/10|3/2|11.6/84.2|89/84.2|28.2/27.3|0/0|0/0/0|521|206|
|recorderRin|1|ACE|3 win|3/3|81.3|5.1/19.2/3.5|3/1.9|5.9/43.4|89.2/83.1|100/100|0/0|0/0/0|556|410|
|recorderRin|1|AVERAGE|3 win|3/3|100.1|6.5/24.4/3.5|3/1.8|3.3/35.1|82.7/76.4|100/100|0/0|0/0/0|200|119|
|recorderPaul|1|ACE|3 win|3/3|141.8|15.1/29.2/10|4/2.4|11.1/40.5|77.5/73.2|100/46|0/0|0/0/0|417|173|
|recorderPaul|1|AVERAGE|1 win, 2 lost|1/3|124.6|11/28.7/10|4/2.6|10/45.5|87.8/83.5|33.3/22.7|0.7/0|0/0/0|491|233|
|redwake|1|ACE|3 win|3/3|119.2|17/40/5.2|3/2.2|32.5/53|53.5/50.3|56.9/49.9|0/0|0/0/0|351|185|
|redwake|1|AVERAGE|2 lost, 1 win|1/3|83.6|5.2/49.4/3.3|3/2.4|27/59|51.4/47.8|3.6/9.2|0.3/0|0/0/0|240|233|
|kestrel|2|ACE|3 lost|0/3|25.1|6.9/0/0.2|11/9.5|181.9/135.7|265.1/241.9|0/0|1.7/0|0/0/0|104|249|
|kestrel|2|AVERAGE|3 lost|0/3|14.7|3.3/0/0.3|11/8.4|203.4/199.4|395.1/367.5|0/0|1.7/0|0/0/0|104|430|
|paul|2|ACE|3 win|3/3|106.5|8.4/21.2/13.8|3/1.5|1.3/36.8|210.3/118.3|100/99.5|0.3/0|17/0/0|1156|652|
|paul|2|AVERAGE|1 Paul lost, 2 lost|1/3|151.6|3.5/19.9/5|4/2|21.4/116.2|300/65.3|33.3/8.4|0/0|11/2/0|698|279|
|courier|2|ACE|3 win|3/3|31.3|5.5/8.7/0|4/4|101.7/0|230.8/66.5|92.7/5.7|0/0|0/0/0|0|0|
|courier|2|AVERAGE|3 lost|0/3|22.5|0/13.3/0|4/4|96.9/0|185.8/0|0/0|0/0|0/0/0|0|0|
|relay|1|ACE|3 win|3/3|80.5|7.6/24.1/0|2/1.6|7.7/60.2|54.6/48.1|95.1/64.6|0/0|2/2/0|0|0|
|relay|1|AVERAGE|2 lost, 1 win|1/3|77|10.9/19.2/0|2/2|13.5/70.8|40/37.5|9.2/26.4|0/0|2/1/0|0|0|
|beam|1|ACE|3 win|3/3|38.2|11.6/5.9/0|2/1.6|4.2/60.6|81.1/76.9|100/95.1|0/0|3/2/0|172|279|
|beam|1|AVERAGE|3 win|3/3|57|20.3/6.4/0|2/1.7|5.3/40.7|75.6/71.7|100/64.5|0/0.3|3/1/0|171|179|
|opportunist|2|ACE|3 win|3/3|47|12.1/4.5/3.1|3/2.4|26.8/73.9|202/114.2|100/38.8|0/0|6/0/0|2545|2361|
|opportunist|2|AVERAGE|2 lost, 1 win|1/3|34.8|7.5/3.9/1.7|3/2.8|21.5/108.1|240.3/61.5|33.3/33.3|0/0|0/0/0|626|495|
|sealed|2|ACE|3 win|3/3|63.6|14.9/5.1/5|3/2.1|33.7/107.5|244.4/161.1|98.4/24.4|0/0|6/1/0|4070|3840|
|sealed|2|AVERAGE|3 lost|0/3|44.3|5.9/3.1/0|3/2.8|33.6/155.8|276.4/54.9|0/0|0/0|0/0/0|428|748|
|fieldClaim|1|ACE|3 win|3/3|24.9|6.1/6.4/0|1/1|0.7/17.1|77.8/65|100/99|0/0|1/0/0|0|0|
|fieldClaim|1|AVERAGE|3 win|3/3|29.9|7.3/7.7/0|1/1|2.8/53.2|71.4/67|100/85|0/0|1/1/0|0|0|
|veilWarrant|2|ACE|3 win|3/3|39.8|5.7/8.7/9.8|3/1.9|9.5/71.1|240.5/160.6|100/91.5|0/0|2/0/6|33265|50430|
|veilWarrant|2|AVERAGE|3 lost|0/3|84.8|10.6/5.7/4.8|4/2.4|20.3/94.7|272.7/45.4|0/0|0/0|2/0/0|772|519|
|deckWarrant|3|ACE|3 win|3/3|72|15/13.1/10|3/2.1|23.9/50|263.5/150.7|100/42.2|0/3|12/0/6|80173|67662|
|deckWarrant|3|AVERAGE|3 lost|0/3|89.1|12.7/13.8/3.3|4/2.3|40.3/50|411.7/73.1|0/0|0/1.3|5/0/0|4453|2923|
|oldPlan1|2|ACE|3 win|3/3|17.3|0.3/9.7/3.3|2/1.3|9/108|232.8/210.6|100/93.8|0/0|2/0/3|28190|111911|
|oldPlan1|2|AVERAGE|3 win|3/3|38.9|1.5/9.9/7.8|3/1.7|13.9/86.5|249.4/76.3|100/54.2|0/0|3/0/4|28421|44281|
|oldPlan2|2|ACE|3 win|3/3|49.1|8/16.6/0|3/1.8|11.6/100.4|232.5/156.4|100/81.7|0/0|8/1/3|30710|37591|
|oldPlan2|2|AVERAGE|2 lost, 1 win|1/3|89.4|2.9/10.5/0|4/2.6|15.3/116.8|327.1/60.7|5.7/0|0/0|7/0/3|10812|7369|

<details>
<summary>Individual trials, including actions and arrival times</summary>

Events show idle, stationary, ever fleeing, still fleeing at the endpoint, unresolved and ordered withdrawals. Actions show missile rounds, break cues and seconds steering for cover. Arrivals give seconds and counts by internal hull ID. A shot is one physical projectile or beam. Hits count direct weapon impacts on ships, excluding rams and splash.

|Scene|Tier|Pilot|Seed|Result|s|Sight|Shot|Search/close/wait|Longest|Gaps|Peak/mean|Taken/near/fired/hit per min|Hull/shield/HP %|Alive|Escape|Events|Terrain self/NPC|Kill→end|Clear→end|cr/per min|Actions|Closing|Max silence|Arrivals|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|bounty1|1|ACE|718|win|94.9|0|8.1|15.8/22.1/0.2|8.9|0.2|2/1.8|20.2/111.9/60.7/57.5|100/15.2/57.6|yes|—|1/0/1/0/0/1|0/0|—|0|15689/9919|4/5/0|8.9/8.7|13.3|0s (2 scrapper), 53.9s (1 scrapper, 1 demon)|
|bounty1|1|ACE|1501|suspended|172.6|0|8.1|10.9/32/52|47|5|2/1.1|5.6/102.9/45.5/41.7|100/100/100|yes|—|2/0/2/0/0/0|0/0|—|—|406/141|4/4/0|8.9/7.6|8.6|0s (2 scrapper), 40.4s (1 scrapper, 1 demon)|
|bounty1|1|ACE|9007|win|73.9|0|8.1|7.2/20.1/5|12.7|5|2/1.6|17.9/119.4/69/66.6|100/32.4/66.2|yes|—|1/0/1/0/0/1|0/0|—|0|15808/12840|4/4/0|8.9/7.7|12.5|0s (2 scrapper), 39.9s (1 scrapper, 1 demon)|
|bounty1|1|AVERAGE|718|win|69.6|0|8.8|4.1/17.6/3.9|11.8|3.9|2/1.6|19/108.6/89.7/86.2|50.2/0.1/25.1|yes|yes|0/0/2/0/0/1|0/0|—|0|15587/13437|0/0/0|9.7/8|8.8|0s (2 scrapper), 41.4s (1 scrapper, 1 demon)|
|bounty1|1|AVERAGE|1501|lost|57.5|0|8.8|5.2/17.4/1.5|9.7|1.5|2/1.6|29.2/114.7/83.4/79.2|0/0/0|no|yes|0/0/1/0/0/0|0/0|—|—|406/423|0/0/0|9.7/7.7|8|0s (2 scrapper), 46.7s (1 scrapper, 1 demon)|
|bounty1|1|AVERAGE|9007|win|90.8|0|8.8|9.3/20.5/5|13|5|2/1.8|8.6/83.3/79.3/76.7|79.8/30.1/54.9|yes|yes|2/0/2/0/0/1|0/0|—|0|15808/10450|0/0/0|9.7/8|12.8|0s (2 scrapper), 67.2s (1 scrapper, 1 demon)|
|sweep1|1|ACE|718|win|119.2|0|7.3|13.7/26/0|8.9|0|3/1.6|17.1/81.5/73.5/68.4|100/69.1/84.5|yes|—|2/0/2/0/0/0|0/0|—|0|15705/7904|4/4/0|8.9/10.8|12.3|0s (2 scrapper), 42.1s (1 scrapper, 1 demon)|
|sweep1|1|ACE|1501|win|112.8|0|8.1|15.3/23.7/0|9|0|3/1.7|17.5/100/73.9/71.8|100/80.5/90.3|yes|—|3/0/3/0/0/0|0/0|—|0|15174/8069|4/6/0|9/10.2|10.3|0s (2 scrapper), 52.7s (1 scrapper, 1 demon)|
|sweep1|1|ACE|9007|win|126.7|0|8.1|18.4/19.7/0|9|0|3/1.7|12.8/108.9/66.8/64.4|100/41.2/70.6|yes|—|3/0/3/1/0/0|0/0|—|0|15590/7384|4/7/0|9/10.1|10.3|0s (2 scrapper), 52.8s (1 scrapper, 1 demon)|
|sweep1|1|AVERAGE|718|win|130|0|8|16/22.8/0|9.7|0|3/1.8|14.8/112.6/83.5/79.8|22.5/21.7/22.1|yes|yes|3/0/2/2/0/0|0/0|—|0|15285/7054|0/0/0|9.7/13.2|7.9|0s (2 scrapper), 43s (1 scrapper, 1 demon)|
|sweep1|1|AVERAGE|1501|lost|76.5|0|8.8|5.9/15.9/0|9.7|0|3/1.8|25.1/126.3/86.3/83.2|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|346/271|0/0/0|9.7/10.9|9.1|0s (2 scrapper), 39.9s (1 scrapper, 1 demon)|
|sweep1|1|AVERAGE|9007|win|100.2|0|8.8|8/19.4/5|12.9|5|2/1.6|6.6/115/91/87.4|60.2/56/58.1|yes|yes|1/0/2/1/0/0|0/0|—|0|15422/9235|0/0/0|9.7/7.9|9.2|0s (2 scrapper), 40s (1 scrapper, 1 demon)|
|nest1|1|ACE|718|win|126.1|0.6|9.8|16.7/27.3/1.1|11|1.1|2/1.6|12.4/84.2/67.1/64.7|100/100/100|yes|—|2/0/1/0/0/0|0/0|—|0|10506/5000|4/4/0|11/8|10.9|0s (2 scrapper), 45.1s (1 scrapper, 1 demon)|
|nest1|1|ACE|1501|win|108.8|0.6|10.2|11.3/24.8/0|11|0|3/1.5|6.1/121.9/82.7/78.8|100/100/100|yes|—|4/0/2/1/0/0|0/0|—|0|10491/5785|4/3/0|11/10.7|11.8|0s (2 scrapper), 40.6s (1 scrapper, 1 demon)|
|nest1|1|ACE|9007|win|121.9|0.6|10.2|11/26.8/1.7|11|1.7|2/1.6|16.2/83.2/76.3/73.4|100/87.5/93.8|yes|—|4/0/2/1/0/0|0/0|—|0|10426/5133|4/4/0|11/7.9|9.9|0s (2 scrapper), 41s (1 scrapper, 1 demon)|
|nest1|1|AVERAGE|718|lost|35|0.9|10.7|5/13.4/0|12.2|—|2/2|27.5/73.8/89.3/82.4|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|12.2|15|0s (2 scrapper)|
|nest1|1|AVERAGE|1501|lost|108.3|0.9|11.2|8.9/20.5/0|12.2|0|3/1.8|12.7/117.5/74.2/72|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|376/208|0/0/0|12.2/7.7|7.5|0s (2 scrapper), 42.7s (1 scrapper, 1 demon)|
|nest1|1|AVERAGE|9007|win|104.7|0.9|11.2|12.7/13.1/0|12.2|0|3/1.7|6.9/124.9/85.9/83.7|100/37.5/68.8|yes|yes|4/0/2/1/0/0|0/0|—|0|9886/5664|0/0/0|12.2/11.3|8.5|0s (2 scrapper), 42.6s (1 scrapper, 1 demon)|
|port1|1|ACE|718|win|74.3|0.8|8.9|7/24.4/5|14.3|5|2/1.5|25/34.7/71.8/70.2|100/45.2/72.6|yes|—|1/0/1/0/0/0|0/0|0|0|3147/2540|4/2/0|9.8/9.3|6.1|0s (2 scrapper), 36s (1 demon, 1 scrapper)|
|port1|1|ACE|1501|win|58.7|0.8|8.8|8.2/18.5/5|13.7|5|2/1.6|21.5/53.2/68.5/64.4|100/26.3/63.1|yes|—|1/0/0/0/0/0|0/0|5.2|0|2500/2557|4/3/0|9.7/7.8|6.4|0s (2 scrapper), 28.3s (1 demon, 1 scrapper)|
|port1|1|ACE|9007|win|64.5|0.8|8.8|5.5/19.8/5|13.6|5|2/1.7|47.5/50.2/47.5/45.6|46.6/0.1/23.3|yes|—|2/0/0/0/0/0|0/0|6.9|0|2726/2536|4/3/0|9.7/8.6|10.4|0s (2 scrapper), 29.8s (1 demon, 1 scrapper)|
|port1|1|AVERAGE|718|win|102.4|1.3|9.5|10.4/54.7/5|23.3|5|2/1.4|12.3/29.9/62.1/57.4|62.4/100/81.2|yes|yes|2/0/1/0/0/0|0/0|0|0|2704/1585|0/0/0|10.5/9.1|13.9|0s (2 scrapper), 36.4s (1 demon, 1 scrapper)|
|port1|1|AVERAGE|1501|win|48.9|1.3|9.5|6.9/20.5/5|13.2|5|2/1.5|27/76/56.4/49.1|50.1/0/25.1|yes|yes|0/0/2/1/0/0|0/0|10.6|0|2944/3611|0/0/0|10.4/8.2|5.4|0s (2 scrapper), 22.5s (1 demon, 1 scrapper)|
|port1|1|AVERAGE|9007|lost|52.3|1.3|9.5|8.8/19.1/5|14.9|5|2/1.5|36.7/50.5/75.7/71.1|0/0/0|no|yes|0/0/1/1/0/0|0/0|—|—|226/259|0/0/0|10.4/9.9|8.6|0s (2 scrapper), 27.8s (1 demon, 1 scrapper)|
|raid1|1|ACE|718|win|101.8|6.1|9.9|15.8/16.7/0|10.9|0|3/1.7|10.6/115/86.1/81.9|100/56.2/78.1|yes|—|3/0/1/0/0/0|0/0|—|0|426/251|4/4/0|10.9/8.8|7.5|0s (2 scrapper), 40.8s (1 demon, 1 scrapper)|
|raid1|1|ACE|1501|win|121.3|5.1|9|18/13/0|9.8|0|3/1.8|16.3/78.2/78.2/74.2|100/25.6/62.8|yes|—|3/0/2/0/0/0|0/0|—|0|617/305|4/7/0|9.8/10.3|9.5|0s (2 scrapper), 46.1s (1 demon, 1 scrapper)|
|raid1|1|ACE|9007|win|157|4.6|8.4|24.9/20.5/5|12.8|5|2/1.8|10.3/68.8/70.7/66.5|100/55.3/77.7|yes|—|4/0/3/0/0/0|0/0|—|0|268/102|4/10/0|9.3/7.8|11.7|0s (2 scrapper), 68.9s (1 demon, 1 scrapper)|
|raid1|1|AVERAGE|718|win|93.9|6.8|11.1|19.9/9.7/0|12|0|3/1.6|12.8/127.8/86.2/83.7|100/28.3/64.2|yes|yes|3/0/2/0/0/0|0/0|—|0|250/160|0/0/0|12/9.9|8.4|0s (2 scrapper), 41.5s (1 demon, 1 scrapper)|
|raid1|1|AVERAGE|1501|lost|80.8|5.6|9.8|20.3/9.8/3.4|11|3.4|2/1.7|11.9/127.8/69.8/68.4|0/0/0|no|yes|1/0/1/0/0/0|0/0|—|—|443/329|0/0/0|10.8/7.5|8.8|0s (2 scrapper), 43.5s (1 demon, 1 scrapper)|
|raid1|1|AVERAGE|9007|lost|80.9|4.9|9.1|20.1/9.8/5|13.3|5|2/1.7|11.1/101.6/65.2/62.3|0/0/0|no|yes|2/0/1/1/0/0|0/0|—|—|132/98|0/0/0|10.1/8.3|8.5|0s (2 scrapper), 69.1s (1 demon, 1 scrapper)|
|hyper1|1|ACE|718|win|113.5|4.3|8.1|20.7/19.9/3.9|11.3|3.9|2/1.4|16.9/93/76.7/72.4|100/40.1/70.1|yes|—|2/0/3/1/0/0|0/0|—|0|324/171|4/4/0|8.9/7.4|10.9|0s (2 scrapper), 41.7s (1 demon, 1 scrapper)|
|hyper1|1|ACE|1501|win|104.9|4.3|9|14/9.1/5|12.5|5|2/1.6|8.6/81.8/77.2/74.4|100/100/100|yes|—|2/0/0/0/0/0|0/0|—|0|610/349|4/2/0|8.9/7.5|7|0s (2 scrapper), 35.5s (1 demon, 1 scrapper)|
|hyper1|1|ACE|9007|win|111.8|4.3|8.1|14.9/11.1/5|12.5|5|2/1.6|14/120.3/76.2/71.9|100/92.5/96.3|yes|—|1/0/1/0/0/0|0/0|—|0|441/237|4/4/0|8.9/7.5|7.6|0s (2 scrapper), 35.8s (1 demon, 1 scrapper)|
|hyper1|1|AVERAGE|718|lost|86.6|4.5|8.8|9.1/13.9/0|9.7|0|3/1.8|9.7/124.7/92.8/90|0/0/0|no|yes|3/0/1/0/0/0|0/0|—|—|199/138|0/0/0|9.7/11.6|11.3|0s (2 scrapper), 45.3s (1 demon, 1 scrapper)|
|hyper1|1|AVERAGE|1501|win|104.1|4.5|9|16.8/14.6/5|12.8|5|2/1.6|8.6/115.3/88.8/85.3|100/84.8/92.4|yes|yes|0/0/2/1/0/0|0/0|—|0|443/255|0/0/0|9.7/7.8|7.8|0s (2 scrapper), 44.9s (1 demon, 1 scrapper)|
|hyper1|1|AVERAGE|9007|lost|72.3|4.5|8.8|18.4/21.3/2.5|11.5|2.5|2/1.7|10/83.9/73.1/66.4|0/0/0|no|yes|3/0/2/1/0/0|0/0|—|—|203/169|0/0/0|9.7/8.9|12|0s (2 scrapper), 59s (1 demon, 1 scrapper)|
|bounty2|2|ACE|718|win|37.9|0|6.2|4.1/11.7/5|10.4|5|3/2.2|23.8/144.1/213.8/167.9|100/52.9/70.6|yes|—|0/0/4/0/0/2|0/0|29.9|0|33365/52844|8/3/0|6.3/5.4|5.7|0s (3 scrapper), 23.2s (1 demon, 2 scrapper)|
|bounty2|2|ACE|1501|win|40.6|0|6.2|2.8/11.7/5|10.4|5|3/2.1|11.8/143.3/226/153.6|100/80.2/87.6|yes|—|0/0/1/0/0/2|0/0|14.4|0|33181/49016|16/3/0|6.3/5.4|7.2|0s (3 scrapper), 31.3s (1 demon, 2 scrapper)|
|bounty2|2|ACE|9007|win|43.9|0|6.2|5.3/11.7/5|10.4|5|3/2|39.6/129.8/165.3/132.5|100/22.1/51.3|yes|—|1/0/0/0/0/2|0/0|36.2|0|33333/45540|16/4/0|6.3/5.4|11|0s (3 scrapper), 31.1s (1 demon, 2 scrapper)|
|bounty2|2|AVERAGE|718|lost|66|0|6.9|3.1/13.8/5|10.9|5|3/2.2|20.9/116.4/293.6/90.9|0/0/0|no|yes|0/0/2/1/0/0|0/0|—|—|1167/1061|0/0/0|7/5.9|7.3|0s (3 scrapper), 56.4s (1 demon, 2 scrapper)|
|bounty2|2|AVERAGE|1501|lost|37.4|0|6.9|1.6/7/0|7|—|3/2.5|36.9/114/321.1/64.2|0/0/0|no|yes|0/0/1/0/0/0|0/0|—|—|529/849|0/0/0|7|8.8|0s (3 scrapper)|
|bounty2|2|AVERAGE|9007|lost|60.6|0|6.9|2.4/12.9/5|10.9|5|3/2.1|29.7/139.7/293.2/84.2|0/0/0|no|yes|0/0/2/0/0/0|0/0|—|—|1056/1046|0/0/0|7/5.9|8.6|0s (3 scrapper), 52.4s (1 demon, 2 scrapper)|
|sweep2|2|ACE|718|win|45.9|0|5.8|4.7/11.7/5|10.4|5|3/1.9|32.7/108.5/283.6/190.8|100/37.4/60.8|yes|—|0/0/3/1/0/0|0/0|6.4|0|33987/44411|16/4/0|6.3/5.4|6.8|0s (3 scrapper), 23.5s (1 demon, 2 scrapper)|
|sweep2|2|ACE|1501|win|50.7|0|6.2|4.3/11.7/5|10.4|5|3/2|11.8/134.9/262.7/178.7|100/77.5/85.9|yes|—|0/0/3/1/0/0|0/0|24.5|0|33961/40191|16/3/0|6.3/5.4|7.2|0s (3 scrapper), 31.3s (1 demon, 2 scrapper)|
|sweep2|2|ACE|9007|win|56.8|0|6.2|7.1/11.7/5|10.4|5|3/1.9|12.7/114.1/256.8/161.7|100/58/73.7|yes|—|0/0/0/0/0/0|0/0|49|0|34412/36361|16/5/0|6.3/5.4|8.7|0s (3 scrapper), 28.1s (1 demon, 2 scrapper)|
|sweep2|2|AVERAGE|718|lost|60.6|0|6.5|1.5/7/0|7|—|3/2.4|28.7/132.6/347.3/45.5|0/0/0|no|yes|1/0/1/0/0/0|0/0|—|—|368/364|0/0/0|7|12.7|0s (3 scrapper)|
|sweep2|2|AVERAGE|1501|lost|37.8|0|6.9|1.6/7/0|7|—|3/2.5|36.6/114.4/327.4/63.6|0/0/0|no|yes|0/0/1/0/0/0|0/0|—|—|361/574|0/0/0|7|8.8|0s (3 scrapper)|
|sweep2|2|AVERAGE|9007|lost|36.1|0|6.9|1.4/7/0|7|—|3/2.5|41.6/166.3/327.6/74.8|0/0/0|no|yes|0/0/1/1/0/0|0/0|—|—|0/0|0/0/0|7|8.8|0s (3 scrapper)|
|nest2|2|ACE|718|win|59.3|0.3|7.8|8.4/12.8/5|10.4|5|3/2.1|32.4/92.1/266.2/161.9|100/23.2/51.9|yes|—|0/0/3/1/0/0|0/0|45.6|0|30000/30363|16/6/0|7.8/5.4|6|0s (3 scrapper), 36s (1 demon, 2 scrapper)|
|nest2|2|ACE|1501|win|52|0.3|7.8|8.7/12.8/5|10.4|5|3/1.9|21.9/103.9/245.9/161.6|100/10.8/44.2|yes|—|0/0/3/0/0/0|0/0|32.6|0|29798/34404|16/6/0|7.8/5.4|9.2|0s (3 scrapper), 24.3s (1 demon, 2 scrapper)|
|nest2|2|ACE|9007|win|55.5|0.3|7.8|5.6/12.8/5|10.4|5|3/2|26/101.7/226.2/164.5|100/49.4/68.4|yes|—|0/0/2/0/0/0|0/0|42|0|30108/32579|16/4/0|7.8/5.4|7.4|0s (3 scrapper), 38s (1 demon, 2 scrapper)|
|nest2|2|AVERAGE|718|lost|46|0.5|8.9|1.6/8.4/0|8.9|—|3/2.7|34/96.6/347.3/54.8|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|532/695|0/0/0|8.9|9.8|0s (3 scrapper)|
|nest2|2|AVERAGE|1501|lost|55.9|0.5|8.9|2/8.4/0|8.9|—|3/2.4|26.8/62.3/302.7/50.4|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|457/491|0/0/0|8.9|8.7|0s (3 scrapper)|
|nest2|2|AVERAGE|9007|lost|84.7|0.5|8.9|3.4/11.7/0|8.9|0|4/2.2|22.7/126.1/335.1/93.5|0/0/0|no|yes|3/0/2/0/0/0|0/0|—|—|2947/2088|0/0/0|8.9/13.6|8.6|0s (3 scrapper), 53.6s (1 demon, 2 scrapper)|
|port2|2|ACE|718|win|61.9|0.5|6.6|10.3/16.7/5|10.3|5/0|3/2.1|28.1/58.2/214.2/131.8|100/34.6/59.1|yes|—|0/0/1/0/1/0|0/0|0|0|4469/4332|16/3/7|6.2/5.3/0|5.9|0s (3 scrapper), 24.8s (1 demon, 2 scrapper), 44.1s (1 blade)|
|port2|2|ACE|1501|win|51.6|0.5|6.6|5.4/11.3/5|10.6|5|3/1.9|13.9/81.4/276.7/148.8|100/73.3/83.3|yes|—|0/0/2/0/0/0|0/0|17.7|0|4615/5365|16/3/0|6.1/5.6|5.7|0s (3 scrapper), 26.7s (1 demon, 2 scrapper)|
|port2|2|ACE|9007|win|53.2|0.5|6.6|5.5/11.1/5|10.3|5|3/1.9|21.4/56.4/261.8/136.6|100/51.2/69.5|yes|—|0/0/4/1/0/0|0/0|15.7|0|5046/5695|16/2/0|6.2/5.3|5.8|0s (3 scrapper), 26.6s (1 demon, 2 scrapper)|
|port2|2|AVERAGE|718|lost|65.4|0.7|7.3|4.7/11.7/3.1|8.8|3.1|3/2.2|23.9/84.4/270.7/28.4|0/0/0|no|yes|0/0/1/0/0/0|0/0|—|—|419/385|0/0/0|7/5.7|10|0s (3 scrapper), 47.3s (1 demon, 2 scrapper)|
|port2|2|AVERAGE|1501|lost|74.6|0.7|7.3|3.6/12.9/4|10.9|4|3/2.2|26.6/54.7/263.1/14.5|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|891/717|0/0/0|6.8/6.8|8|0s (3 scrapper), 56.6s (1 demon, 2 scrapper)|
|port2|2|AVERAGE|9007|lost|27.8|0.7|7.3|0.7/6.5/0|7.2|—|3/3|47.5/75.5/241.6/17.3|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|0/0|0/0/0|7.2|6.8|0s (3 scrapper)|
|raid2|2|ACE|718|win|72.6|4|6.5|18.1/5.1/5|10.4|5|3/2.1|16.5/71.9/258.8/134.8|100/36.6/60.3|yes|—|0/0/2/0/0/0|0/0|47.6|0|3318/2743|16/7/0|6.5/5.4|9.4|0s (1 demon, 2 scrapper), 41.2s (1 demon, 2 scrapper)|
|raid2|2|ACE|1501|win|55|3.9|6.8|16.8/6.5/5|10.5|5|3/2.1|31.6/85.1/242.1/187.6|100/31.7/57.3|yes|—|1/0/2/1/0/0|0/0|5.8|0|4101/4472|16/5/0|6.8/5.4|5.9|0s (2 scrapper, 1 demon), 27.1s (1 demon, 2 scrapper)|
|raid2|2|ACE|9007|win|66.5|3.5|6.6|16.1/5.7/5|10.4|5|3/2|52.3/128.1/267.1/163.3|97.6/0.6/36.9|yes|—|1/0/4/1/0/0|0/0|52.2|0|4181/3772|16/5/0|6.6/5.4|6.5|0s (1 scrapper, 2 demon), 34.7s (2 demon, 1 scrapper)|
|raid2|2|AVERAGE|718|lost|107.7|4.4|7.4|10.6/6.4/0|7.4|0|4/2.6|13.9/167.1/316.9/64.1|0/0/0|no|yes|4/0/2/1/0/0|0/0|—|—|1139/634|0/0/0|7.4/10.8|7.1|0s (1 demon, 2 scrapper), 92.6s (1 demon, 2 scrapper)|
|raid2|2|AVERAGE|1501|lost|34.9|4.3|7.7|5.1/3.4/0|7.8|—|3/2.9|37.8/168.5/312.9/51.6|0/0/0|no|yes|2/0/1/0/0/0|0/0|—|—|526/904|0/0/0|7.8|9.4|0s (2 scrapper, 1 demon)|
|raid2|2|AVERAGE|9007|lost|43|3.9|7.2|4.7/3.3/0|7.2|—|3/2.6|33.5/184.2/354.4/72.6|0/0/0|no|yes|1/0/1/0/0/0|0/0|—|—|473/660|0/0/0|7.2|9.4|0s (1 scrapper, 2 demon)|
|hyper2|2|ACE|718|win|71.1|2.9|6.1|21.1/5.4/0|7.8|0|4/2.1|55.7/174.6/259.8/143.4|76.2/2.6/30.1|yes|—|2/0/4/0/0/0|0/0|56.6|0|4551/3839|16/7/7|5.5/8.5|7.7|0s (2 demon, 1 scrapper), 45.7s (1 demon, 2 scrapper)|
|hyper2|2|ACE|1501|win|50.7|3|6.2|13.4/5.2/5|10.5|5|3/2|24.8/80.4/282.7/190.4|100/26.7/54.2|yes|—|0/0/5/0/0/0|1/0|36.8|0|3826/4525|16/6/0|5.5/5.5|6.5|0s (1 scrapper, 2 demon), 23.7s (1 demon, 2 scrapper)|
|hyper2|2|ACE|9007|win|6.2|3|—|3/2.6/0|5.5|—|3/3|0/0/154.8/29|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|4/0/0|5.5|1.1|0s (1 scrapper, 2 demon)|
|hyper2|2|AVERAGE|718|lost|21.8|3.1|6.6|3.1/2.9/0|6|—|3/3|115.5/327.3/294.3/79.8|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|0/0|0/0/0|6|5.9|0s (2 demon, 1 scrapper)|
|hyper2|2|AVERAGE|1501|lost|82|3.2|7.4|8/6.1/0|6.6|0|4/2.4|22.7/176.4/303/92.2|0/0/0|no|yes|2/0/3/0/0/0|1/0|—|—|2827/2069|0/0/0|6.1/9.4|8.4|0s (1 scrapper, 2 demon), 63.9s (1 demon, 2 scrapper)|
|hyper2|2|AVERAGE|9007|win|7.9|3.2|—|3.2/2.9/0|6.1|—|3/3|0/0/251.2/22.8|100/100/100|yes|no|0/0/0/0/0/0|0/0|—|0|0/0|0/0/0|6.1|2.3|0s (1 scrapper, 2 demon)|
|bounty3|3|ACE|718|win|70.2|0|6|12.3/17.5/10|11.2|5/5|3/2.2|40.2/68.4/235.2/147.1|100/4.6/42.5|yes|—|0/0/4/0/0/2|0/0|18.5|0|85358/72990|32/9/0|6.2/6.1/5.2|5.6|0s (3 scrapper), 23.1s (3 scrapper), 56.4s (1 lancer, 2 scrapper)|
|bounty3|3|ACE|1501|win|61.1|0|5.7|6.2/17.9/10|11.2|5/5|3/2.1|24.6/60.9/243.5/171.8|99.8/53/71.6|yes|—|0/0/1/0/0/2|1/0|18.4|0|85377/83840|32/5/0|6.2/6.1/5.8|9.5|0s (3 scrapper), 23.8s (3 scrapper), 47.4s (1 lancer, 2 scrapper)|
|bounty3|3|ACE|9007|win|62.3|0|5.7|8/17.5/10|11.2|5/5|3/2.1|49.1/102.1/250.3/160.8|99.8/0/39.7|yes|—|0/0/1/0/0/2|0/0|19.2|0|85301/82130|32/8/0|6.2/6.2/5.2|8|0s (3 scrapper), 23.5s (3 scrapper), 48.2s (1 lancer, 2 scrapper)|
|bounty3|3|AVERAGE|718|lost|52|0|6.7|1.8/13.5/5|11.8|5|3/2.2|43.9/122.3/378.6/114.3|0/0/0|no|yes|0/0/2/0/0/0|0/0|—|—|4112/4746|0/0/0|6.8/6.7|7.5|0s (3 scrapper), 41.1s (3 scrapper)|
|bounty3|3|AVERAGE|1501|lost|88.4|0|6.3|1.4/19/8.4|10.7|3.4/5|3/1.8|25.1/89.6/451.4/107.9|0/0/0|no|yes|0/0/5/0/0/0|0/0|—|—|5500/3733|0/0/0|6.8/6.5/5.7|7.5|0s (3 scrapper), 48.9s (3 scrapper), 79.5s (1 lancer, 2 scrapper)|
|bounty3|3|AVERAGE|9007|lost|61.6|0|6.3|2/13.5/5|11.8|5|3/2|36/106.1/420.7/87.6|0/0/0|no|yes|0/0/3/0/0/0|0/0|—|—|3176/3093|0/0/0|6.8/6.7|8.8|0s (3 scrapper), 52.4s (3 scrapper)|
|sweep3|3|ACE|718|win|80.2|0|6.2|8.8/17.5/10|11.2|5/5|3/2.1|45.6/46.4/243.9/155.6|51.6/0.9/21|yes|—|1/0/5/1/0/0|0/0|24.8|0|82642/61840|32/7/0|6.2/6.2/5.1|10.3|0s (3 scrapper), 22.1s (3 scrapper), 60s (1 lancer, 2 scrapper)|
|sweep3|3|ACE|1501|win|73.6|0|6.2|8.1/17.5/10|11.2|5/5|3/2.2|31.8/53/260.9/163.9|100/25/54.8|yes|—|1/0/3/0/0/0|0/0|27.6|0|87486/71320|32/7/0|6.2/6.1/5.2|10.5|0s (3 scrapper), 22.3s (3 scrapper), 53.2s (1 lancer, 2 scrapper)|
|sweep3|3|ACE|9007|win|71.9|0|6.2|10.5/17.4/10|11.1|5/5|3/2.1|35.1/83.5/265.4/165.3|100/34.4/60.4|yes|—|1/0/7/2/0/0|0/0|2|0|85721/71550|32/9/0|6.2/6.1/5.1|10|0s (3 scrapper), 26.5s (3 scrapper), 50.5s (1 lancer, 2 scrapper)|
|sweep3|3|AVERAGE|718|lost|57.3|0|6.8|1.3/13.5/5|11.8|5|3/2.1|45.1/105.9/347.9/99.6|0/0/0|no|yes|1/0/3/0/0/0|0/0|—|—|4212/4414|0/0/0|6.8/6.7|10.2|0s (3 scrapper), 37.4s (3 scrapper)|
|sweep3|3|AVERAGE|1501|lost|47.6|0|6.8|2.8/13.5/5|11.8|5|3/2.1|54.1/110.8/326.1/107|0/0/0|no|yes|0/0/3/0/0/0|0/0|—|—|3177/4000|0/0/0|6.8/6.7|7.4|0s (3 scrapper), 37.2s (3 scrapper)|
|sweep3|3|AVERAGE|9007|lost|47|0|6.8|2.4/13.5/5|11.8|5|3/2|42.1/121.2/390.4/95.7|0/0/0|no|yes|0/0/2/1/0/0|0/0|—|—|2027/2586|0/0/0|6.8/6.7|8.8|0s (3 scrapper), 38.1s (3 scrapper)|
|nest3|3|ACE|718|win|81.1|0.3|7.5|10.1/18.5/10|11.2|5/5|3/2|19.2/47.4/321.2/158.4|100/27.9/56.5|yes|—|0/0/3/0/0/0|0/0|3.3|0|74523/55157|32/6/0|7.5/6.2/5.2|8.8|0s (3 scrapper), 31.4s (3 scrapper), 58.1s (1 lancer, 2 scrapper)|
|nest3|3|ACE|1501|win|70.8|0.3|7.5|6.3/18.4/10|11.1|5/5|3/2|29.7/48.3/287.4/163.6|100/48.6/69|yes|—|0/0/5/1/0/0|0/0|12.5|0|73976/62706|32/5/0|7.5/6.1/5.1|8.5|0s (3 scrapper), 22.3s (3 scrapper), 45.7s (1 lancer, 2 scrapper)|
|nest3|3|ACE|9007|win|69.1|0.3|7.1|10.3/18.5/10|11.1|5/5|3/2.1|46/58.2/272.6/182.3|100/13.2/47.7|yes|—|0/0/6/0/0/0|0/0|9.2|0|74260/64465|32/8/0|7.5/6.1/5.2|6.7|0s (3 scrapper), 23s (3 scrapper), 47.5s (1 lancer, 2 scrapper)|
|nest3|3|AVERAGE|718|lost|78.3|0.5|8.7|2.5/20.6/10|11.8|5/5|3/1.8|22.2/74.4/328.2/131.9|0/0/0|no|yes|0/0/4/1/0/0|0/0|—|—|5586/4283|0/0/0|8.7/6.7/5.7|8|0s (3 scrapper), 39.5s (3 scrapper), 69.3s (1 lancer, 2 scrapper)|
|nest3|3|AVERAGE|1501|lost|51.3|0.5|8.7|3/14.9/5|11.8|5|3/2|43.3/78.3/395.2/108.7|0/0/0|no|yes|0/0/3/0/0/0|0/0|—|—|2809/3284|0/0/0|8.7/6.7|6.9|0s (3 scrapper), 40.5s (3 scrapper)|
|nest3|3|AVERAGE|9007|lost|51.9|0.5|8.2|1.3/14.9/5|11.8|5|3/2|40.5/111/383.8/91.3|0/0/0|no|yes|0/0/3/0/0/0|0/0|—|—|3415/3948|0/0/0|8.7/6.7|7.6|0s (3 scrapper), 42.7s (3 scrapper)|
|port3|3|ACE|718|win|60.2|0.5|6.5|6.6/16.9/10|10.9|5/5|3/1.8|25.9/54.8/254.1/149.5|99.8/61.7/76.8|yes|—|0/0/5/1/0/0|1/0|1.8|0|7602/7575|32/5/0|6.4/5.9/5.1|9.1|0s (3 scrapper), 22.9s (3 scrapper), 44.5s (1 demon, 2 scrapper)|
|port3|3|ACE|1501|win|62|0.5|6.5|7.5/20.1/10|11.1|5/5|3/1.8|12.6/44.5/174.2/102.6|100/87.8/92.6|yes|—|0/0/0/0/0/0|0/0|5.4|0|8613/8335|32/4/0|6.2/6/5.6|5.5|0s (3 scrapper), 23.8s (3 scrapper), 43s (1 demon, 2 scrapper)|
|port3|3|ACE|9007|win|56.8|0.5|6.5|5/17.5/10|11.2|5/5|3/2.1|26.4/103.5/189/117.2|100/64.4/78.6|yes|—|0/0/2/0/0/0|0/0|2.1|0|8512/8986|28/3/0|6.5/6.2/5.3|8.3|0s (3 scrapper), 18.9s (3 scrapper), 41s (1 demon, 2 scrapper)|
|port3|3|AVERAGE|718|lost|70.4|0.7|7.2|4.6/19.9/10|11.9|5/5|3/2.1|38.4/81/358/62.2|0/0/0|no|yes|0/0/3/0/0/0|1/0|—|—|3570/3043|0/0/0|7.2/6.9/6.5|7|0s (3 scrapper), 36.2s (3 scrapper), 62.3s (1 demon, 2 scrapper)|
|port3|3|AVERAGE|1501|win|57.7|0.7|7.2|3.9/19.5/10|11.9|5/5|3/1.8|17.7/82.1/248.5/94.6|100/39/63.2|yes|yes|0/0/3/0/0/0|0/0|0|0|11283/11729|0/0/0|7.1/6.9/6.1|6.6|0s (3 scrapper), 18.7s (3 scrapper), 43s (1 demon, 2 scrapper)|
|port3|3|AVERAGE|9007|lost|83.2|0.7|7.2|4.7/21.8/10|11.8|5/5|3/2.1|36.1/83/365.1/58.4|0/0/0|no|yes|0/0/3/0/0/0|1/0|—|—|4719/3404|0/0/0|7.2/6.8/6.4|7.9|0s (3 scrapper), 37.7s (3 scrapper), 68s (1 demon, 2 scrapper)|
|raid3|3|ACE|718|win|80.3|3.9|6.4|27/7/10.1|16.5|5/5|3/2.2|42.6/85.1/262.1/159.8|99.5/9.2/45.1|yes|—|3/0/3/0/0/0|2/0|4.4|0|9700/7243|32/9/7|6.4/6.1/11.3|10.2|0s (2 demon, 1 scrapper), 23.3s (3 scrapper), 50.6s (1 demon, 2 scrapper)|
|raid3|3|ACE|1501|win|68.9|3.8|6.8|17.4/10/10.1|10.4|5/5|3/2|40.1/97.6/282.2/174.2|100/29/57.2|yes|—|2/0/4/0/0/0|0/0|2.8|0|10968/9554|32/7/0|6.8/5.3/5.3|11|0s (2 scrapper, 1 demon), 22.3s (2 demon, 1 scrapper), 48.8s (1 demon, 2 scrapper)|
|raid3|3|ACE|9007|win|69.8|3.1|5.5|16.3/8.8/10.1|10.3|5/5|3/1.9|9.5/190/280.3/196|100/73.3/83.9|yes|—|1/0/4/0/0/0|1/0|32.5|0|12577/10814|32/5/0|5.5/5.3/5.3|7.8|0s (3 demon), 22.7s (3 demon), 49.8s (2 demon, 1 scrapper)|
|raid3|3|AVERAGE|718|lost|47|4.4|7.3|7.3/2.9/0|7.3|—|3/2.3|47.3/187.9/458.8/57.5|0/0/0|no|yes|0/0/1/1/0/0|0/0|—|—|0/0|0/0/0|7.3|7.7|0s (2 demon, 1 scrapper)|
|raid3|3|AVERAGE|1501|lost|55.8|4.3|7.5|7.5/6.1/0|7.6|0|4/2.2|46.3/141/434.8/89.3|0/0/0|no|yes|2/0/2/1/0/0|0/0|—|—|2911/3133|0/0/0|7.6/6.3|9.4|0s (2 scrapper, 1 demon), 46.8s (2 demon, 1 scrapper)|
|raid3|3|AVERAGE|9007|lost|65.3|3.3|6|11.1/6.3/5|10.8|5|3/2|41.3/215.8/386.5/117.5|0/0/0|no|yes|1/0/3/0/0/0|0/0|—|—|4986/4578|0/0/0|6/5.8|6.5|0s (3 demon), 38s (3 demon)|
|hyper3|3|ACE|718|win|63.2|2.9|5.9|16.9/7.7/10.1|11.1|5/5|3/2|68.3/122.4/291.3/200.2|100/1.7/40.8|yes|—|0/0/4/0/0/0|0/0|7.3|0|11691/11093|32/5/0|5.3/6.1/5.3|6.3|0s (3 demon), 19.1s (3 scrapper), 44.3s (1 demon, 2 scrapper)|
|hyper3|3|ACE|1501|win|70.9|2.9|6|17.1/7.3/10.1|10.3|5/5|3/1.9|53.3/89.7/264.8/175.1|100/10.2/45.9|yes|—|0/0/5/1/0/0|0/0|9.1|0|9410/7961|32/6/0|5.4/5.3/5.3|8.1|0s (1 scrapper, 2 demon), 24.9s (2 demon, 1 scrapper), 49.7s (1 demon, 2 scrapper)|
|hyper3|3|ACE|9007|win|6|2.9|—|2.9/2.4/0|5.3|—|3/3|0/0/160.9/30.2|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|4/0/0|5.3|1|0s (3 demon)|
|hyper3|3|AVERAGE|718|lost|18.2|3|6.6|4.4/2.8/0|5.8|—|3/2.3|231.2/168.4/386.4/191.6|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|3564/11771|0/0/0|5.8|4.5|0s (3 demon)|
|hyper3|3|AVERAGE|1501|lost|45.8|3.1|7.6|8.8/2.8/0|5.9|0|4/2|64.2/170.2/563.1/94.3|0/0/0|no|yes|0/0/1/0/0/0|0/0|—|—|3143/4116|0/0/0|5.9/2.2|6.2|0s (1 scrapper, 2 demon), 43.6s (2 demon, 1 scrapper)|
|hyper3|3|AVERAGE|9007|win|6.6|3|—|3/2.8/0|5.8|—|3/3|0/0/136.4/27.3|100/100/100|yes|yes|0/0/0/0/0/0|0/0|—|0|0/0|0/0/0|5.8|1.1|0s (3 demon)|
|belt|1|ACE|718|win|111.9|0.9|9.1|9.3/17.1/5|12.6|5|2/1.8|12.3/79.3/56.8/53.1|100/44.2/72.1|yes|—|2/0/2/1/0/1|0/0|—|0|16110/8635|4/6/0|10.4/7.6|41.1|0s (2 scrapper), 83.4s (1 scrapper, 1 demon)|
|belt|1|ACE|1501|win|81.1|0.9|9.4|5/22.6/5.5|14.2|5.5|2/1.7|12.6/104.3/68.8/65.8|100/69.7/84.8|yes|—|2/0/2/2/0/1|0/0|—|0|15840/11714|4/3/0|10.4/8.7|16.5|0s (2 scrapper), 50.7s (1 scrapper, 1 demon)|
|belt|1|ACE|9007|win|95.1|0.9|9.4|7.9/17.1/5|12.5|5|2/1.8|13.2/90.2/58/56.1|100/29.5/64.8|yes|—|3/0/1/0/0/1|0/0|—|0|16144/10184|4/5/0|10.4/7.5|23.9|0s (2 scrapper), 67.2s (1 scrapper, 1 demon)|
|belt|1|AVERAGE|718|win|64.6|1.6|9.9|8.2/16.3/1.6|11.3|1.6|2/1.6|16.7/110.5/85.4/83.5|100/33.3/66.6|yes|yes|2/0/0/0/0/1|0/0|—|0|16273/15106|0/0/0|11.3/8.9|15.8|0s (2 scrapper), 42.5s (1 scrapper, 1 demon)|
|belt|1|AVERAGE|1501|win|75.3|1.6|11|12.3/19.3/0|11.9|0|3/1.7|7.2/56.5/86.8/81.2|37.7/1.8/19.7|yes|yes|4/0/0/0/0/1|1/0|—|0|16232/12925|0/0/0|11.9/8.2|13.6|0s (2 scrapper), 46.8s (1 scrapper, 1 demon)|
|belt|1|AVERAGE|9007|lost|80.1|1.6|10.3|7.9/15.3/0|11.3|0|3/2.1|16.5/94.4/81.7/78.7|0/0/0|no|yes|3/0/1/0/0/0|0/0|—|—|0/0|0/0/0|11.3/10.1|24.2|0s (2 scrapper), 55.8s (1 scrapper, 1 demon)|
|graveyard|1|ACE|718|win|75.5|0|9.1|11.2/17.7/0|10.1|0|3/1.7|27.8/98.5/72.3/71.5|100/11.7/55.9|yes|—|0/0/0/0/0/1|0/0|51.1|0|16121/12803|4/4/0|10.1/8.1|8.7|0s (2 scrapper), 44.4s (1 scrapper, 1 demon)|
|graveyard|1|ACE|1501|suspended|118.1|0|9.1|22.2/28.5/0|10.1|0|3/1.5|10.7/112.2/69.1/67.6|100/65.4/82.7|yes|—|2/0/2/0/0/0|10/1|—|—|281/143|4/6/0|10.1/8.6|18.1|0s (2 scrapper), 48.8s (1 scrapper, 1 demon)|
|graveyard|1|ACE|9007|suspended|139.2|0|9.1|14.8/30.7/5.7|13.1|5|2/1.5|7.8/110.8/64.7/61.2|100/100/100|yes|—|3/0/2/0/0/0|0/0|—|—|411/177|4/7/0|10.1/8.1|7.8|0s (2 scrapper), 63.1s (1 scrapper, 1 demon)|
|graveyard|1|AVERAGE|718|suspended|112|0|9.9|11.1/31.6/5|13.1|5|2/1.5|7/78.8/80.4/75.6|39.1/35.6/37.3|yes|yes|2/0/1/0/0/0|0/0|—|—|318/170|0/0/0|10.8/8|13.5|0s (2 scrapper), 55.5s (1 scrapper, 1 demon)|
|graveyard|1|AVERAGE|1501|suspended|137.2|0|9.9|10.6/40.7/5|12.8|5|2/1.5|12.2/121.2/70/64.7|85.7/45.1/65.4|yes|yes|3/0/3/0/0/0|0/0|—|—|157/69|0/0/0|10.8/7.8|13.9|0s (2 scrapper), 65.8s (1 scrapper, 1 demon)|
|graveyard|1|AVERAGE|9007|win|76|0|9.9|9.4/28.3/2.3|10.8|2.3|2/1.7|6.3/158.8/83.7/75.8|80.6/47.8/64.2|yes|yes|2/0/1/0/0/1|0/0|—|0|16251/12838|0/0/0|10.8/7.6|12.8|0s (2 scrapper), 47.7s (1 scrapper, 1 demon)|
|rings|3|ACE|718|win|73.6|0.5|6.6|9.6/17.9/10|11.2|5/5|3/2.3|45.7/48.9/218.5/133.7|61.9/0/24.6|yes|—|1/0/1/0/0/2|1/0|23.5|0|85293/69548|32/7/0|7/6.1/5.2|8.8|0s (3 scrapper), 27.9s (3 scrapper), 55.1s (1 lancer, 2 scrapper)|
|rings|3|ACE|1501|win|62.1|0.5|7|8.6/17.9/10|11.2|5/5|3/2.2|30.9/54.1/233.9/159.5|100/20/51.8|yes|—|1/0/4/0/0/2|0/0|20|0|84374/81543|32/6/0|7/6.1/5.2|9.3|0s (3 scrapper), 25.3s (3 scrapper), 47.1s (1 lancer, 2 scrapper)|
|rings|3|ACE|9007|win|63.3|0.5|7|9.1/17.8/10|11.1|5/5|3/2.2|19/54/247.5/144.1|100/43.8/66.1|yes|—|1/0/3/0/0/2|0/0|22.4|0|84499/80115|32/6/0|7/6.1/5.2|9.3|0s (3 scrapper), 24.8s (3 scrapper), 49.2s (1 lancer, 2 scrapper)|
|rings|3|AVERAGE|718|lost|77.6|0.8|7.6|4.8/19.6/10|11.8|5/5|3/1.8|24.7/58.8/357.1/125.2|0/0/0|no|yes|0/0/5/1/0/0|0/0|—|—|5562/4300|0/0/0|8/6.7/5.7|8.3|0s (3 scrapper), 44.1s (3 scrapper), 68.7s (1 lancer, 2 scrapper)|
|rings|3|AVERAGE|1501|lost|62|0.8|8.1|2.5/19.6/10|11.7|5/5|3/1.9|21.3/83.2/381.9/162.4|0/0/0|no|yes|0/0/6/0/0/0|0/0|—|—|7297/7056|0/0/0|8/6.7/5.7|8.1|0s (3 scrapper), 27.3s (3 scrapper), 53.2s (1 lancer, 2 scrapper)|
|rings|3|AVERAGE|9007|lost|53.6|0.8|8.1|4.4/12.7/0|8|0|4/2.2|34.7/73.9/510.3/94|0/0/0|no|yes|3/0/2/0/0/0|0/0|—|—|3104/3474|0/0/0|8/11.1|8.9|0s (3 scrapper), 38.5s (3 scrapper)|
|crucible|3|ACE|718|win|75|1.1|7.5|12.3/19.4/10|12.6|5/5|3/2|30.4/60.8/249.8/132.1|100/44.4/66.5|yes|—|0/0/2/0/0/2|0/0|20.6|0|85386/68354|32/9/0|7.9/7.6/5.9|6.3|0s (3 scrapper), 26.3s (3 scrapper), 59.3s (1 lancer, 2 scrapper)|
|crucible|3|ACE|1501|win|66.9|1.1|8|11.5/19/10|12.6|5/5|3/2.2|19.7/76.3/248.6/147.2|100/64.3/78.5|yes|—|0/0/5/0/0/2|0/0|23|0|85802/76991|32/6/0|7.9/7.5/6.1|7.4|0s (3 scrapper), 23.3s (3 scrapper), 51.3s (1 lancer, 2 scrapper)|
|crucible|3|ACE|9007|win|64.1|1.1|8|10.4/18.2/10|11.7|5/5|3/2.2|34.7/72.1/237.9/161.1|100/23.3/53.7|yes|—|0/0/5/1/0/2|0/0|20.1|0|84205/78860|32/6/0|7.9/6.7/5.7|8|0s (3 scrapper), 24.4s (3 scrapper), 49s (1 lancer, 2 scrapper)|
|crucible|3|AVERAGE|718|lost|86.7|2.2|8.9|7.2/19.3/5|11.6|0/5|4/2|23.5/76.1/423.4/105.9|0/0/0|no|yes|1/0/4/1/0/0|0/0|—|—|6044/4182|0/0/0|9.3/8/6.6|10.7|0s (3 scrapper), 51.1s (3 scrapper), 78.4s (1 lancer, 2 scrapper)|
|crucible|3|AVERAGE|1501|lost|73.7|2.2|9.3|3.6/21/10|12.7|5/5|3/2|33.4/83.1/366.4/114|0/0/0|no|yes|1/0/5/1/0/0|0/0|—|—|6766/5510|0/0/0|9.3/7.7/6.5|12.9|0s (3 scrapper), 38.5s (3 scrapper), 65.4s (1 lancer, 2 scrapper)|
|crucible|3|AVERAGE|9007|lost|96.7|2.2|9.3|6.5/21.4/10|12.5|5/5|3/1.9|26.1/71.4/361.9/82.6|0/0/0|no|yes|1/0/4/0/0/0|0/0|—|—|6634/4118|0/0/0|9.3/7.5/7.5|13.7|0s (3 scrapper), 39.5s (3 scrapper), 87.5s (1 lancer, 2 scrapper)|
|drydock|1|ACE|718|win|64.6|0.3|9.1|9.4/17.9/3.6|11.1|3.6|2/1.6|23.2/91/80.8/78.9|100/38.1/69.1|yes|—|0/0/0/0/0/1|0/0|44.6|0|17055/15836|4/5/0|10/7.4|6.9|0s (2 scrapper), 39.1s (1 scrapper, 1 demon)|
|drydock|1|ACE|1501|win|84|0.2|9.5|8.9/21.8/5|12.8|5|2/1.7|9.3/135.7/69.3/67.1|100/62.7/81.3|yes|—|1/0/1/0/0/1|0/0|—|0|17165/12261|4/5/0|10.4/7.8|10.1|0s (2 scrapper), 43.7s (1 scrapper, 1 demon)|
|drydock|1|ACE|9007|win|92|1.6|10|16.6/25.5/0|11|0|3/1.8|6.5/92.6/57.4/56.1|100/57.8/78.9|yes|—|4/0/0/0/0/1|0/0|—|0|16994/11081|4/6/0|11/9.3|11.5|0s (2 scrapper), 50.2s (1 scrapper, 1 demon)|
|drydock|1|AVERAGE|718|win|72.1|0.4|9.8|3.3/18.4/5|13.1|5|2/1.6|14.2/130.7/76.6/73.2|50.8/5.1/28|yes|yes|1/0/2/0/0/1|0/0|—|0|17085/14221|0/0/0|10.8/8.1|8.2|0s (2 scrapper), 44.6s (1 scrapper, 1 demon)|
|drydock|1|AVERAGE|1501|lost|73.4|0.3|10.3|3.6/21.9/5|13.1|5|2/1.8|11.4/93.2/70.3/63.8|0/0/0|no|yes|2/0/1/1/0/0|0/0|—|—|265/217|0/0/0|11.3/8|12.5|0s (2 scrapper), 62s (1 scrapper, 1 demon)|
|drydock|1|AVERAGE|9007|win|73.1|3.2|11.2|12.6/14.6/0|12.1|0|3/2|13.1/129.6/73.8/70.6|39.5/0/19.7|yes|yes|4/0/1/0/0/2|0/0|—|0|16665/13672|0/0/0|12.1/10.2|8.5|0s (2 scrapper), 47.6s (1 scrapper, 1 demon)|
|minefield|1|ACE|718|win|107.1|0|8.7|13.8/30.5/13.9|12.9|5|2/1.3|14/122.7/61.6/58.2|99.7/59.1/79.4|yes|—|3/0/2/0/0/0|0/0|83.9|8.8|16377/9172|4/4/0|9.6/7.9|7.5|0s (2 scrapper), 25.1s (1 scrapper, 1 demon)|
|minefield|1|ACE|1501|win|54.7|0|8.7|2.9/23.9/5|12.9|5|2/1.7|17.5/48.2/73.4/66.9|100/68.1/84|yes|—|2/0/0/0/0/1|0/0|32.7|0|16007/17547|4/0/0|9.6/7.9|14|0s (2 scrapper), 25.9s (1 scrapper, 1 demon)|
|minefield|1|ACE|9007|win|55.2|0|8.7|2.7/22.9/5|12.9|5|2/1.7|6.5/87/80.5/74|100/97/98.5|yes|—|2/0/0/0/0/1|0/0|33.2|0|16020/17424|4/0/0|9.6/7.9|13.8|0s (2 scrapper), 25.6s (1 scrapper, 1 demon)|
|minefield|1|AVERAGE|718|win|72.7|0|9.1|6.7/22.6/5|13.1|5|2/1.7|9.1/113.9/77.6/71.8|17.2/0/8.6|yes|yes|2/0/2/1/0/1|0/0|—|0|16019/13221|0/0/0|10/8|11.4|0s (2 scrapper), 43.4s (1 scrapper, 1 demon)|
|minefield|1|AVERAGE|1501|lost|35|0|9.1|3.4/12.6/0|10|—|2/2|12/51.4/78.7/63.3|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|10|8.4|0s (2 scrapper)|
|minefield|1|AVERAGE|9007|lost|52.4|0|9.1|5.7/19.9/5|13|5|2/1.7|9.2/59.5/50.4/45.8|0/0/0|no|yes|2/0/2/1/0/0|0/0|—|—|0/0|0/0/0|10/8|7.3|0s (2 scrapper), 42.6s (1 scrapper, 1 demon)|
|thunderhead|3|ACE|718|win|86.4|3.5|5.9|33/5.2/10|12.1|5/5|3/1.9|6.9/52.1/234.1/139.6|100/93.4/96|yes|—|4/0/6/0/0/0|0/3|9.5|0|9892/6871|32/4/0|6.3/5.5/6|12|0s (2 scrapper, 1 demon), 31.9s (3 scrapper), 57.5s (1 demon, 2 scrapper)|
|thunderhead|3|ACE|1501|win|70.1|3.2|7.4|19.6/5/10.1|13|5/5|3/2.1|15.4/67.6/330.5/204.6|100/91.2/94.7|yes|—|2/0/5/0/0/0|1/0|3.1|0|7155/6126|32/2/0|5.8/6.5/6|7.8|0s (2 demon, 1 scrapper), 23.7s (1 demon, 2 scrapper), 50.6s (1 demon, 2 scrapper)|
|thunderhead|3|ACE|9007|win|87.6|3.2|7|24.9/7.7/10|10.9|5/5|3/2.1|27.4/137/288.4/161.7|100/49.6/69.6|yes|—|3/0/8/0/0/0|0/0|1.7|0|9206/6307|32/4/0|5.8/5.9/5.9|8.2|0s (3 demon), 34.3s (3 demon), 69s (1 demon, 2 scrapper)|
|thunderhead|3|AVERAGE|718|lost|122.8|3.9|6.5|39.3/3.1/5|14.8|5|3/2.1|33.7/66.9/308.2/55.2|0/0/0|no|yes|5/0/4/0/0/0|0/0|—|—|1979/967|0/0/0|7.1/8.1|18.9|0s (2 scrapper, 1 demon), 85.5s (3 scrapper)|
|thunderhead|3|AVERAGE|1501|lost|112.4|3.5|8.2|27.9/2.9/3.5|12.9|3.5|3/2.2|39.5/37.9/363.6/68.9|0/0/0|no|yes|4/0/1/0/0/0|1/0|—|—|4905/2619|0/0/0|6.4/7.7|21.7|0s (2 demon, 1 scrapper), 93.1s (1 demon, 2 scrapper)|
|thunderhead|3|AVERAGE|9007|timeout|210|3.5|8.4|54.6/2.9/0|8.7|0/0|4/2.5|22.3/117.7/350/60.6|30.4/14.1/20.6|yes|yes|9/0/4/1/3/0|0/0|—|—|4876/1393|0/0/0|6.4/13.5/14.6|27.4|0s (3 demon), 127.6s (3 demon), 195.4s (1 demon, 2 scrapper)|
|veil|2|ACE|718|win|15.2|7.1|7.2|7.1/0.1/0|7.2|—|2/1.6|0/59.4/285.1/213.9|100/100/100|yes|—|0/0/1/0/0/0|0/0|0|0|1132/4483|12/0/0|7.2|5.3|0s (1 demon, 1 scrapper)|
|veil|2|ACE|1501|win|17.3|7|7.9|7/0.9/0|7.9|—|2/1.6|7/66/298.8/156.4|100/97.6/98.5|yes|—|0/0/1/1/0/0|0/0|7.8|0|611/2123|12/0/0|7.9|6.1|0s (2 scrapper)|
|veil|2|ACE|9007|win|15.8|9.1|8|9.1/0/0|9.1|—|2/1.7|0/102.9/209.5/167.6|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|370/1410|4/0/0|8|5.2|0s (2 scrapper)|
|veil|2|AVERAGE|718|win|41.6|9|8.3|9.7/0/0|9|—|2/1.4|4.3/96.7/265.5/89.5|100/84.2/90.1|yes|no|0/0/0/0/0/0|0/0|0|0|1132/1633|0/0/0|8.3|6.3|0s (1 demon, 1 scrapper)|
|veil|2|AVERAGE|1501|win|28.2|9.3|9.3|10.3/0/0|9.3|—|2/1.5|6.4/117.2/328/95.9|100/70.4/81.5|yes|yes|0/0/1/0/0/0|0/0|—|0|733/1561|0/0/0|9.3|5.9|0s (2 scrapper)|
|veil|2|AVERAGE|9007|win|66.1|10.4|9.4|11.6/0/0|10.4|—|2/1.3|0.9/85.3/296.9/47.2|100/100/100|yes|yes|1/0/1/0/0/0|0/0|—|0|370/336|0/0/0|9.4|11.5|0s (2 scrapper)|
|mourning-ledger|1|ACE|718|win|33.3|1.1|7.4|3.2/11.7/4.1|8.9|—|1/0.9|50.4/45/57.6/52.2|100/57/78.5|yes|—|1/0/0/0/0/0|0/0|—|4.1|6140/11052|4/1/0|8.9|8.3|0s (1 demon)|
|mourning-ledger|1|ACE|1501|lost|90.4|0.6|7.6|43.5/17.7/0|22.4|—|1/1|80.9/104.2/23.9/22.6|0/0/0|no|—|1/0/0/0/0/0|0/0|—|—|0/0|4/2/35|8.6|5.7|0s (1 demon)|
|mourning-ledger|1|ACE|9007|suspended|36.4|0.4|7.6|4.9/13.4/0|8.6|—|1/1|39.6/113.8/52.8/51.1|100/87.1/93.6|yes|—|0/0/1/1/0/0|0/0|—|—|0/0|4/2/0|8.6|6|0s (1 demon)|
|mourning-ledger|1|AVERAGE|718|win|22.9|2|7.8|3.4/7.6/2|9.6|—|1/0.9|68.1/125.8/104.8/99.6|12.5/0/6.2|yes|yes|0/0/0/0/0/0|0/0|—|2|6140/16087|0/0/0|9.6|5.1|0s (1 demon)|
|mourning-ledger|1|AVERAGE|1501|lost|20.9|0.9|8|2.3/8.2/0.2|9.1|—|1/1|94.6/111.8/120.4/114.7|0/0/0|no|yes|0/0/1/0/0/0|0/0|—|—|0/0|0/0/0|9.1|6.1|0s (1 demon)|
|mourning-ledger|1|AVERAGE|9007|win|26.8|0.7|8|3.9/8.4/2|9.1|—|1/0.9|60.6/159.3/98.7/94.2|14.2/0/7.1|yes|no|0/0/0/0/0/0|0/0|—|2|6140/13772|0/0/0|9.1|6.3|0s (1 demon)|
|foundry-audit|1|ACE|718|win|22|1.7|9.8|3.7/9/0|10.7|—|2/2|8.2/122.5/68.1/68.1|100/82.4/91.2|yes|—|1/0/0/0/0/1|0/0|0|0|7350/20015|3/2/0|10.7|6.4|0s (2 scrapper)|
|foundry-audit|1|ACE|1501|win|28.7|1.3|9.3|4.2/8.9/0|10.2|—|2/1.9|6.3/73.1/50.1/43.9|100/90.8/95.4|yes|—|1/0/0/0/0/1|0/0|—|0|7440/15536|4/1/0|10.2|7.4|0s (2 scrapper)|
|foundry-audit|1|ACE|9007|win|56|1.1|8.4|7.1/9/0|8.5|—|2/2|6.4/92.2/70.7/68.6|100/56.4/78.2|yes|—|2/0/0/0/0/1|0/0|—|0|7440/7974|4/4/0|8.5|12.6|0s (1 scrapper, 1 demon)|
|foundry-audit|1|AVERAGE|718|win|26|3.5|11.2|3.5/8.6/0|12.1|—|2/1.9|9.2/73.8/73.8/69.1|100/33.4/66.7|yes|yes|2/0/0/0/0/1|0/0|—|0|7440/17147|0/0/0|12.1|12|0s (2 scrapper)|
|foundry-audit|1|AVERAGE|1501|suspended|112.4|2.3|10.3|6.9/9/69.6|69.6|—|2/0.6|2.1/23/33.1/32|100/100/100|yes|yes|2/0/1/0/0/0|3/0|—|—|174/93|0/0/0|11.2|12.4|0s (2 scrapper)|
|foundry-audit|1|AVERAGE|9007|win|42.1|2|9|5.5/7.4/0|9|—|2/2|14.3/75.6/99.8/97|85.8/0/42.9|yes|yes|2/0/0/0/0/1|0/0|—|0|7440/10608|0/0/0|9|10.3|0s (1 scrapper, 1 demon)|
|quiet-signal|3|ACE|718|win|19.3|0.3|6.3|4.6/6.5/2.2|6.8|—|2/1.7|15.6/59.2/137/118.3|100/93.7/96.2|yes|—|0/0/1/0/0/0|0/0|3.8|2.2|9893/30809|8/2/0|6.8|3.9|0s (2 scrapper)|
|quiet-signal|3|ACE|1501|win|12.8|0.6|7|3.5/6.6/0|7.2|—|2/2|28.1/93.5/177.7/107.5|100/92.5/95.5|yes|—|0/0/0/0/0/1|0/0|0|0|9000/42078|8/2/0|7.2|2.9|0s (2 scrapper)|
|quiet-signal|3|ACE|9007|win|18.3|0.8|6.5|2.2/5.4/0|6.2|—|2/1.8|29.5/124.4/219.3/160.4|100/83.4/90|yes|—|0/0/1/0/0/0|0/0|0|0|8515/27867|12/1/0|6.2|4|0s (1 scrapper, 1 demon)|
|quiet-signal|3|AVERAGE|718|win|11.8|0.5|7.1|0.5/7.3/0|7.8|—|2/1.8|25.5/188.4/280.1/91.7|100/66.2/79.6|yes|yes|0/0/0/0/0/1|0/0|—|0|9360/47661|0/0/0|7.8|1.1|0s (2 scrapper)|
|quiet-signal|3|AVERAGE|1501|win|12.9|0.9|7.9|0.9/7.3/0|8.2|—|2/1.8|64.9/101.9/338.2/115.8|100/44.8/66.7|yes|yes|0/0/0/0/0/1|0/0|—|0|9360/43367|0/0/0|8.2|1.2|0s (2 scrapper)|
|quiet-signal|3|AVERAGE|9007|win|37.9|1.2|6.9|2.8/5.7/2|7|—|2/1.5|71.3/85.6/428/82.4|64/0/25.4|yes|yes|0/0/1/0/0/0|0/0|—|2|10668/16911|0/0/0|7|6.2|0s (1 scrapper, 1 demon)|
|cinder-crown|3|ACE|718|win|9.4|0|6.6|0/6.7/0|6|—|2/1.8|0/89.2/318.6/133.8|100/100/100|yes|—|0/0/0/0/0/1|0/0|—|0|10220/65119|8/0/0|6|1.2|0s (2 demon)|
|cinder-crown|3|ACE|1501|win|26.2|0.3|5.9|2.6/5.6/10.6|10.6|—|2/1|22.9/59.6/194.9/121.5|100/92.7/95.6|yes|—|0/0/1/0/0/0|0/0|—|10.6|12014/27548|8/1/0|5.9|4.2|0s (2 demon)|
|cinder-crown|3|ACE|9007|win|7.3|0|5.8|0/5.8/0|5.8|—|2/2|8.2/49.2/254.2/205|100/98.4/99|yes|—|0/0/0/0/0/1|0/0|0|0|9950/81595|4/0/0|5.8|0.9|0s (2 demon)|
|cinder-crown|3|AVERAGE|718|win|38.8|0|6.5|1/6.5/0|6.5|—|2/1.9|10.8/23.2/218.3/48|100/91.6/95|yes|yes|2/0/0/0/0/1|0/0|—|0|10220/15825|0/0/0|6.5|11.3|0s (2 demon)|
|cinder-crown|3|AVERAGE|1501|win|22.6|0.5|6.6|1.4/6.1/0|6.6|—|2/1.9|42.5/90.3/231/77|100/49.3/69.5|yes|yes|0/0/0/0/0/1|0/0|—|0|10220/27133|0/0/0|6.6|6.2|0s (2 demon)|
|cinder-crown|3|AVERAGE|9007|win|28.8|0|6.5|1.4/6.5/0|6.5|—|2/1.9|4.2/56.3/271.1/56.3|100/74.7/84.7|yes|yes|0/0/1/0/0/1|0/0|—|0|10220/21316|0/0/0|6.5|6.6|0s (2 demon)|
|driftglass|1|ACE|718|win|60.9|0|1.6|5.6/16.8/0.3|16.8|—|2/1.2|29.6/50.2/57.1/54.2|67.7/62.8/65.2|yes|—|1/0/0/0/0/0|0/0|—|0.3|0/0|4/2/0|0|6.1|0s (1 wayfarer, 1 talon)|
|driftglass|1|ACE|1501|win|42.9|0|1.3|2.8/5.7/0.5|6.2|—|2/1.2|18.2/69.9/95.1/92.3|100/72.2/86.1|yes|—|1/0/0/0/0/0|0/0|32.5|0.5|0/0|4/1/0|0|7.4|0s (1 wayfarer, 1 talon)|
|driftglass|1|ACE|9007|win|39.4|0|2.5|4.9/0.9/0.3|1.6|—|2/1.8|95.9/32/103.6/102|35.5/2.1/18.8|yes|—|0/0/0/0/0/0|0/0|—|0.3|0/0|4/2/0|0|8.2|0s (1 wayfarer, 1 talon)|
|driftglass|1|AVERAGE|718|win|66.4|0|1.6|16.6/19.3/0.5|16.6|—|2/1.1|9/56.9/68.7/65.1|67.9/51.7/59.8|yes|yes|1/0/1/0/0/0|0/0|—|0.5|0/0|0/0/0|0|8.8|0s (1 wayfarer, 1 talon)|
|driftglass|1|AVERAGE|1501|lost|61|0|1.3|10.5/17/0|17|—|2/1.2|20.7/68.9/76.8/74.8|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0|5.5|0s (1 wayfarer, 1 talon)|
|driftglass|1|AVERAGE|9007|lost|35.7|0|2.5|5/0/0|1.9|—|2/1.3|53.8/63.9/97.5/97.5|0/0/0|no|yes|0/0/1/1/0/0|0/0|—|—|0/0|0/0/0|0|5.2|0s (1 wayfarer, 1 talon)|
|shakedown|2|ACE|718|win|56.7|4|8|12.2/5.2/5|10.4|5|3/2|24.3/83.6/264.5/167.1|100/53.4/70.9|yes|—|0/0/2/1/0/0|0/0|40.6|0|2311/2445|16/5/0|6.6/5.4|7.3|0s (1 demon, 2 scrapper), 25.5s (1 demon, 2 scrapper)|
|shakedown|2|ACE|1501|win|56.5|3.9|7.5|14.6/6.6/5|10.4|5|3/2|41.4/110.5/244.4/179.6|100/27.1/54.4|yes|—|1/0/2/0/0/0|0/0|30.6|0|4041/4294|16/5/0|6.8/5.4|9.9|0s (2 scrapper, 1 demon), 30.5s (1 demon, 2 scrapper)|
|shakedown|2|ACE|9007|lost|68.8|3.5|9.5|18.8/6.2/5|10.4|5|3/2.2|63.7/136.9/209.3/123|0/0/0|no|—|1/0/1/0/0/0|0/0|—|—|3372/2941|16/8/0|6.6/5.4|7.8|0s (1 scrapper, 2 demon), 41.1s (2 demon, 1 scrapper)|
|shakedown|2|AVERAGE|718|lost|101.5|4.4|9|7.5/4.4/0|7.4|0|4/2.3|15.4/151.4/315.2/72.1|0/0/0|no|yes|3/0/4/0/0/0|0/0|—|—|1608/951|0/0/0|7.4/10.3|6.7|0s (1 demon, 2 scrapper), 81.7s (1 demon, 2 scrapper)|
|shakedown|2|AVERAGE|1501|lost|38.2|4.3|15.6|5.6/3.4/0|7.8|—|3/3|39.3/103.7/359.8/39.3|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|7.8|10.6|0s (2 scrapper, 1 demon)|
|shakedown|2|AVERAGE|9007|lost|72.8|3.9|9.9|8.3/3.4/0|7.2|0|4/2.4|21.4/183.7/362.6/71.7|0/0/0|no|yes|5/0/2/0/0/0|0/0|—|—|1219/1004|0/0/0|7.2/13.2|8|0s (1 scrapper, 2 demon), 56.8s (2 demon, 1 scrapper)|
|gold|1|ACE|718|win|31.6|6.1|11.3|7.5/4.9/0|11|—|2/1.5|1.9/43.7/96.8/93|100/100/100|yes|—|2/0/0/0/0/0|0/0|—|0|199/378|4/0/0|11|7.1|0s (2 scrapper)|
|gold|1|ACE|1501|win|53.4|7.3|11.3|12.3/10.4/0|10.9|—|2/1.6|7.9/46/65.1/60.6|100/100/100|yes|—|2/0/1/1/0/0|1/0|—|0|0/0|4/1/0|10.9|16.6|0s (2 scrapper)|
|gold|1|ACE|9007|win|48.6|6.8|11.8|14.3/6.5/0|11.9|—|2/1.8|8.6/40.7/59.2/59.2|100/93.6/96.8|yes|—|2/0/1/1/0/0|0/0|—|0|0/0|4/2/0|10.6|8.6|0s (2 scrapper)|
|gold|1|AVERAGE|718|win|44.2|11.5|13.6|14.2/8.8/0|13.2|—|2/1.5|4.1/51.6/86.9/81.5|100/75.8/87.9|yes|yes|2/0/0/0/0/0|1/0|—|0|125/170|0/0/0|13.2|11.1|0s (2 scrapper)|
|gold|1|AVERAGE|1501|win|67|17.5|19.6|22.5/0/0|17.5|—|2/1.6|8.1/28.7/66.3/66.3|100/90.7/95.4|yes|yes|2/0/0/0/0/0|0/0|—|0|256/229|0/0/0|13.3|20.9|0s (2 scrapper)|
|gold|1|AVERAGE|9007|win|13.7|8|—|8/5.4/0|13.3|—|2/2|0/0/17.6/8.8|100/100/100|yes|yes|2/0/0/0/0/0|0/0|—|0|0/0|0/0/0|12|2.7|0s (2 scrapper)|
|gate|2|ACE|718|win|65|3.5|6.7|24.2/8.1/5|10.5|5|3/2|27.7/84/221.7/158.9|100/29.3/55.8|yes|—|2/0/2/0/0/0|0/0|13.3|0|3075/2840|16/6/0|6.1/5.5|8.7|0s (2 demon, 1 scrapper), 33.9s (1 demon, 2 scrapper)|
|gate|2|ACE|1501|win|57.9|2.8|6|20.5/5.1/5|10.5|5|3/1.9|33.2/123.4/212.5/177.3|100/35.2/59.5|yes|—|1/0/3/1/0/0|0/0|—|0|4559/4726|16/4/0|5.4/5.5|5.3|0s (2 demon, 1 scrapper), 34.4s (1 demon, 2 scrapper)|
|gate|2|ACE|9007|win|6.8|3|—|3/3.1/0|6.1|—|3/3|0/0/141.5/26.5|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|4/0/0|6.1|0.6|0s (3 scrapper)|
|gate|2|AVERAGE|718|lost|44.9|3.8|9.4|5.9/3.5/0|6.7|—|3/2.6|26.7/139/306/57.5|0/0/0|no|yes|2/0/1/0/0/0|0/0|—|—|665/889|0/0/0|6.7|6|0s (2 demon, 1 scrapper)|
|gate|2|AVERAGE|1501|lost|29.6|3|6.5|3.9/2.9/0|5.8|—|3/3|54.7/306.1/285.8/32.4|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|5.8|6|0s (2 demon, 1 scrapper)|
|gate|2|AVERAGE|9007|win|8.1|3.3|—|3.3/3.4/0|6.7|—|3/3|0/0/177.8/22.2|100/100/100|yes|yes|0/0/0/0/0/0|0/0|—|0|0/0|0/0/0|6.7|1.4|0s (3 scrapper)|
|claim|1|ACE|718|win|21.1|1.5|13.7|1.5/13.4/0|14.9|—|1/1|34.1/2.8/65.5/54.1|100/99.1/99.6|yes|—|1/0/0/0/0/0|0/0|—|0|0/0|3/0/0|14.9|2|0s (1 prospector)|
|claim|1|ACE|1501|win|25|0.9|12.7|2.1/13.1/0|14|—|1/1|91.3/28.8/67.2/62.4|100/88.5/94.3|yes|—|1/0/1/1/0/0|0/0|—|0|0/0|2/1/0|14|1.4|0s (1 prospector)|
|claim|1|ACE|9007|win|86.8|0.9|22.9|13.6/10.9/0|24.5|—|1/1|110.6/59.4/34.6/32.5|100/88.6/94.3|yes|—|1/0/1/1/0/0|8/0|—|0|0/0|4/0/0|24.5|1.9|0s (1 prospector)|
|claim|1|AVERAGE|718|win|25.6|8.1|19.6|8.1/12.7/0|20.8|—|1/1|28.1/28.1/60.8/56.1|100/62.6/81.3|yes|yes|1/0/1/0/0/0|0/0|—|0|0/0|0/0/0|20.8|0.6|0s (1 prospector)|
|claim|1|AVERAGE|1501|win|25.6|1.5|14.4|2/14.5/0|16|—|1/1|89.2/58.7/79.8/79.8|100/23.8/61.9|yes|yes|1/0/1/1/0/0|0/0|—|0|0/0|0/0/0|16|0.4|0s (1 prospector)|
|claim|1|AVERAGE|9007|win|20.1|1.6|14.9|1.6/14.4/0|16|—|1/1|26.9/32.8/65.7/65.7|100/68.8/84.4|yes|yes|1/0/0/0/0/0|0/0|—|0|0/0|0/0/0|16|0.6|0s (1 prospector)|
|salvage|1|ACE|718|win|31.6|5.3|9.3|10.8/4.9/0|10.2|—|2/1.6|5.7/62.6/94.9/93|100/84.6/92.3|yes|—|1/0/0/0/0/0|0/0|—|0|199/378|4/1/0|10.2|8.4|0s (2 scrapper)|
|salvage|1|ACE|1501|win|31|5.3|9.2|12.1/4.8/0|10.2|—|2/1.5|7.7/63.9/89.1/87.1|100/81.9/90.9|yes|—|1/0/1/1/0/0|0/0|—|0|187/362|4/1/0|10.2|7.7|0s (2 scrapper)|
|salvage|1|ACE|9007|win|44.1|5.3|9.2|7.7/14.6/0|10.2|—|2/1.6|5.4/28.6/76.2/66.6|100/97.7/98.9|yes|—|2/0/1/0/0/0|0/0|—|0|132/180|4/1/0|10.2|10.1|0s (2 scrapper)|
|salvage|1|AVERAGE|718|win|59.3|5.8|10.1|12.1/11.3/0|11|—|2/1.7|3/54.7/81/76.9|100/76/88|yes|yes|2/0/0/0/0/0|0/0|—|0|125/127|0/0/0|11|9.2|0s (2 scrapper)|
|salvage|1|AVERAGE|1501|win|54|5.8|10|12.1/10.5/0|10.9|—|2/1.5|5.5/64.4/77.7/71|100/90.6/95.3|yes|yes|2/0/0/0/0/0|0/0|—|0|187/208|0/0/0|10.9|11|0s (2 scrapper)|
|salvage|1|AVERAGE|9007|win|52.6|5.8|10|9.1/6/0|10.9|—|2/1.8|3.4/54.7/84.4/82.1|100/100/100|yes|yes|2/0/1/1/0/0|0/0|—|0|203/231|0/0/0|10.9|10.2|0s (2 scrapper)|
|trader|1|ACE|718|win|23.8|6.7|16|6.7/4.2/0|10.8|—|1/1|2.5/20.1/57.9/50.4|100/98.9/99.4|yes|—|1/0/1/0/0/0|0/0|—|0|0/0|3/0/0|10.8|6.8|0s (1 scrapper)|
|trader|1|ACE|1501|win|39.1|5|9|6.4/9.3/0|8.5|—|1/1|7.7/110.5/64.5/55.3|100/94.4/97.2|yes|—|1/0/1/0/0/0|0/0|—|0|0/0|4/0/0|8.5|5.9|0s (1 demon)|
|trader|1|ACE|9007|win|29.1|4.7|8.6|5.7/9.1/0|8.3|—|1/1|2.1/43.3/86.5/80.4|100/95.9/98|yes|—|1/0/0/0/0/0|0/0|0|0|110/227|4/0/0|8.3|8|0s (1 demon)|
|trader|1|AVERAGE|718|win|23.2|7.3|11.8|7.3/4.5/0|11.8|—|1/1|0/25.8/67.1/67.1|100/100/100|yes|yes|1/0/0/0/0/0|0/0|—|0|0/0|0/0/0|11.8|5.6|0s (1 scrapper)|
|trader|1|AVERAGE|1501|win|37.9|5.4|9.6|7.9/10.7/0|9.2|—|1/1|1.6/126.6/69.7/63.3|100/75/87.5|yes|yes|0/0/1/1/0/0|0/0|—|0|0/0|0/0/0|9.2|5.1|0s (1 demon)|
|trader|1|AVERAGE|9007|win|41.7|4.9|9.4|12.9/9.9/0|8.7|—|1/1|14.4/116.6/74.8/69.1|100/70.6/85.3|yes|yes|1/0/1/0/0/0|0/0|—|0|0/0|0/0/0|8.7|6.7|0s (1 demon)|
|rookGuard|1|ACE|718|lost|46.3|1.2|18.6|1.2/22.7/0|23.9|—|1/1|58.4/24.6/107.6/102.5|0/0/0|no|—|1/0/0/0/0/0|0/0|—|—|0/0|4/0/0|23.9|4.5|0s (1 concord-frigate)|
|rookGuard|1|ACE|1501|lost|68.5|1.2|20.1|1.2/30.2/0|31.4|—|1/1|54.3/41.2/113/109.5|0/0/0|no|—|1/0/0/0/0/0|0/0|—|—|0/0|4/0/0|31.4|4.3|0s (1 concord-frigate)|
|rookGuard|1|ACE|9007|lost|56.2|1.2|18.5|1.2/22.9/0|24.1|—|1/1|53.3/34.1/118.4/116.3|0/0/0|no|—|1/0/0/0/0/0|0/0|—|—|0/0|4/0/0|24.1|4.6|0s (1 concord-frigate)|
|rookGuard|1|AVERAGE|718|lost|34.9|2.1|26.2|2.1/27.5/0|29.6|—|1/1|18.9/17.2/51.6/51.6|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|29.6|7.3|0s (1 concord-frigate)|
|rookGuard|1|AVERAGE|1501|lost|56.6|2|38.4|2/37/0|39.1|—|1/1|32.9/28.6/73.1/73.1|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|39.1|15.8|0s (1 concord-frigate)|
|rookGuard|1|AVERAGE|9007|lost|54.4|2.1|30.9|2.1/28.3/0|30.4|—|1/1|34.2/34.2/96/96|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|30.4|12.1|0s (1 concord-frigate)|
|gateGuard|1|ACE|718|timeout|155|1.3|24.8|1.3/25.2/0|26.5|—|1/1|0/1.2/145.5/145.5|100/100/100|yes|—|1/0/0/0/1/0|0/0|—|—|0/0|4/0/0|26.5|99.1|0s (1 concord-cruiser)|
|gateGuard|1|ACE|1501|timeout|155|1.3|50.1|1.3/153.7/0|155|—|1/1|0.4/6.6/1.5/1.5|100/100/100|yes|—|1/0/0/0/1/0|0/0|—|—|0/0|4/0/0|155|50.1|0s (1 concord-cruiser)|
|gateGuard|1|ACE|9007|timeout|155|1.3|22.8|1.3/25.4/0|26.7|—|1/1|0/0/143.6/143.6|100/100/100|yes|—|1/0/0/0/1/0|0/0|—|—|0/0|4/0/0|26.7|127.3|0s (1 concord-cruiser)|
|gateGuard|1|AVERAGE|718|timeout|155|2.2|45.8|2.2/31.2/0|33.4|—|1/1|0/1.2/134.7/134.7|100/100/100|yes|yes|1/0/0/0/1/0|0/0|—|—|0/0|0/0/0|33.4|93.6|0s (1 concord-cruiser)|
|gateGuard|1|AVERAGE|1501|timeout|155|2.2|56.5|2.2/152.8/0|155|—|1/1|0/8.1/0/0|100/100/100|yes|yes|1/0/0/0/1/0|0/0|—|—|0/0|0/0/0|155|56.5|0s (1 concord-cruiser)|
|gateGuard|1|AVERAGE|9007|timeout|155|2.2|55.3|2.2/31.9/0|34.1|—|1/1|0/0.4/120.8/120.8|100/100/100|yes|yes|1/0/0/0/1/0|0/0|—|—|0/0|0/0/0|34.1|99.7|0s (1 concord-cruiser)|
|homeGuard|1|ACE|718|lost|63.4|1.2|24.1|1.2/26.2/0|27.4|—|3/3|58.7/21.8/117.4/115.5|0/0/0|no|—|3/0/0/0/0/0|0/0|—|—|0/0|4/0/0|27.4|52.4|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|homeGuard|1|ACE|1501|lost|65.8|1.2|19.9|1.2/21.8/0|23|—|3/3|56.5/23.7/128.5/127.6|0/0/0|no|—|3/0/0/0/0/0|0/0|—|—|0/0|4/0/0|23|55.2|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|homeGuard|1|ACE|9007|lost|49|1.2|17.9|1.2/21.6/0|22.8|—|3/3|47.8/29.4/112.8/111.5|0/0/0|no|—|3/1/0/0/0/0|0/0|—|—|0/0|4/0/0|22.8|38.1|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|homeGuard|1|AVERAGE|718|lost|47.5|2.1|33|2.1/30.4/0|32.5|—|3/3|39.1/20.2/77/77|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|32.5|32.6|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|homeGuard|1|AVERAGE|1501|lost|49.1|2.1|30.6|2.1/28/0|30.1|—|3/3|37.9/25.7/89.3/89.3|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|30.1|34.7|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|homeGuard|1|AVERAGE|9007|lost|31.6|2.1|24.9|2.1/25.7/0|27.8|—|3/3|20.9/7.6/41.7/41.7|0/0/0|no|yes|3/1/0/0/0/0|0/0|—|—|0/0|0/0/0|27.8|17|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|security|1|ACE|718|win|25.5|0|3.5|0/18/0|14.8|—|1/1|0/9.4/47/42.3|100/100/100|yes|—|1/0/1/0/0/0|0/0|—|0|0/0|4/0/0|3.2|6.6|0s (1 talon)|
|security|1|ACE|1501|win|15.3|0|2.3|0.9/6.6/0|3.9|—|1/1|0/0/94.1/82.4|100/100/100|yes|—|1/0/0/0/0/0|0/0|—|0|0/0|4/0/0|2.7|9.5|0s (1 talon)|
|security|1|ACE|9007|win|32.2|0|3.8|1.1/19.6/0|14.9|—|1/1|0/37.2/48.4/39.1|100/100/100|yes|—|1/0/0/0/0/0|0/0|—|0|0/0|4/0/0|4.7|6.3|0s (1 talon)|
|security|1|AVERAGE|718|win|44.1|0|3.5|6.3/11.2/0|7.1|—|1/1|2.7/66.6/54.4/48.9|100/96.7/98.3|yes|yes|1/0/1/1/0/0|0/0|—|0|0/0|0/0/0|3.2|6|0s (1 talon)|
|security|1|AVERAGE|1501|win|45.6|0|2.3|10.5/19.7/0|17|—|1/1|10.5/47.4/60.5/55.3|100/16.9/58.5|yes|yes|1/0/1/1/0/0|0/0|—|0|0/0|0/0/0|2.7|6.4|0s (1 talon)|
|security|1|AVERAGE|9007|win|44.9|0|3.8|2.1/15.9/0|11.3|—|1/1|10.7/41.4/58.8/53.4|100/5.2/52.6|yes|yes|1/0/1/0/0/0|0/0|—|0|0/0|0/0/0|4.6|5.8|0s (1 talon)|
|backup|2|ACE|718|win|56.4|4|6.5|14.4/5.2/5|10.5|5|3/2.3|34.1/101.1/248/141.6|100/23.1/51.9|yes|—|0/0/2/0/0/0|0/0|4.6|0|2630/2800|16/5/0|6.5/5.5|6.8|0s (1 demon, 2 scrapper), 34.3s (1 demon, 2 scrapper)|
|backup|2|ACE|1501|win|51.8|3.9|6.8|16.8/6.5/5|10.5|5|3/2.2|33.6/90.4/230.7/201.7|100/29.4/55.8|yes|—|1/0/2/1/0/0|0/0|2.5|0|4101/4755|16/5/0|6.8/5.4|5.6|0s (2 scrapper, 1 demon), 27.1s (1 demon, 2 scrapper)|
|backup|2|ACE|9007|win|55.9|3.5|6.6|14.7/9.8/5|10.4|5|3/2|19.3/89.1/260.9/129.9|100/78.2/86.4|yes|—|1/0/3/0/0/0|0/0|15|0|3218/3455|16/3/0|6.6/5.4|6.5|0s (1 scrapper, 2 demon), 32.1s (2 demon, 1 scrapper)|
|backup|2|AVERAGE|718|win|108.2|4.4|7.4|13.2/3.8/0|7.4|0|4/2.6|16.1/109.8/298.8/53.2|56.9/14.6/30.4|yes|yes|3/0/1/0/0/0|0/0|0.4|0|1497/830|0/0/0|7.4/11.6|7.7|0s (1 demon, 2 scrapper), 64.3s (1 demon, 2 scrapper)|
|backup|2|AVERAGE|1501|lost|68.7|4.3|7.7|9.8/10/5|10.9|5|3/2.3|23.6/100.4/287.3/67.2|0/0/0|no|yes|2/0/2/1/0/0|0/0|—|—|1397/1220|0/0/0|7.8/5.9|9.5|0s (2 scrapper, 1 demon), 55.9s (1 demon, 2 scrapper)|
|backup|2|AVERAGE|9007|win|92.3|3.9|7.2|11.3/7.8/0|7.2|0|4/2.2|22.1/82.5/314.5/55.2|11/12.1/11.7|yes|yes|1/0/4/1/0/0|0/0|21.2|0|3495/2271|0/0/0|7.2/6.3|9.8|0s (1 scrapper, 2 demon), 55s (2 demon, 1 scrapper)|
|hunters|2|ACE|718|win|25.9|0.8|8.5|1.6/7.7/0|8.5|—|2/1.6|13.9/157.2/268.2/164.2|100/85.8/91.1|yes|—|1/0/0/0/0/0|0/0|—|0|0/0|16/1/0|8.5|4.5|0s (1 talon, 1 blade)|
|hunters|2|ACE|1501|win|20.6|1|7.3|4.6/6.4/0|7.3|—|2/1.4|52.3/177.4/285/215.2|100/46.1/66.3|yes|—|0/0/1/0/0/0|0/0|—|0|0/0|8/2/0|7.3|1.3|0s (1 talon, 1 blade)|
|hunters|2|ACE|9007|win|29.2|0.8|6.5|1.9/5.8/0|6.5|—|2/1.4|6.2/88.4/254.8/150|100/100/100|yes|—|0/0/2/1/0/0|0/0|—|0|0/0|16/0/0|6.5|7.1|0s (1 talon, 1 blade)|
|hunters|2|AVERAGE|718|win|58|1.4|12|2.8/11.6/0|12|—|2/1.5|12.4/179.1/324.1/81.8|95.6/71.1/80.3|yes|yes|2/0/1/1/0/0|0/0|—|0|0/0|0/0/0|12|6.5|0s (1 talon, 1 blade)|
|hunters|2|AVERAGE|1501|win|70.2|1.7|9|4.2/8.5/0|9|—|2/1.4|14.5/219.6/356.3/70.1|13.2/10.9/11.7|yes|yes|0/0/1/0/0/0|0/0|—|0|0/0|0/0/0|9|6.7|0s (1 talon, 1 blade)|
|hunters|2|AVERAGE|9007|win|149.5|1.3|8.1|5/7.3/0|8.1|—|2/1.2|5.6/96.7/298.2/40.9|89.5/85/86.6|yes|yes|0/0/0/0/0/0|0/0|—|0|0/0|0/0/0|8.1|7.5|0s (1 talon, 1 blade)|
|rival|2|ACE|718|win|23.3|0.8|7.4|5/6.5/0|7.4|—|2/1.7|31/77.4/258.1/170.3|100/77.3/85.8|yes|—|0/0/1/1/0/0|0/0|7|0|675/1742|12/2/0|7.4|6.1|0s (1 demon, 1 scrapper)|
|rival|2|ACE|1501|win|18.6|1|6.7|3.8/5.7/0|6.7|—|2/1.7|12.9/70.8/250.9/189.8|100/84.6/90.3|yes|—|0/0/1/1/0/0|0/0|4.8|0|675/2172|12/2/0|6.7|5.7|0s (1 demon, 1 scrapper)|
|rival|2|ACE|9007|escaped|13.4|0.8|6.4|2.7/5.5/0|6.3|—|2/2|13.4/102.6/182.9/138.3|100/83.1/89.4|yes|—|0/0/0/0/0/0|0/0|—|—|0/0|8/2/0|6.3|5.1|0s (2 demon)|
|rival|2|AVERAGE|718|escaped|31.9|1.4|8.5|2.4/7/0|8.5|—|2/2|15/139.1/344/71.4|100/30/56.2|yes|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|8.5|6.4|0s (1 demon, 1 scrapper)|
|rival|2|AVERAGE|1501|win|80|1.7|7.7|4.1/6/0|7.7|—|2/1.3|9/93/361.6/49.5|100/52.2/70.1|yes|yes|1/0/1/0/0/0|0/0|53.3|0|675/506|0/0/0|7.7|11.2|0s (1 demon, 1 scrapper)|
|rival|2|AVERAGE|9007|escaped|31.9|1.3|7.1|3.1/5.8/0|7.1|—|2/2|52.6/231.2/340.3/65.8|78/0.7/29.6|yes|yes|0/0/0/0/0/0|0/0|—|—|0/0|0/0/0|7.1|7|0s (2 demon)|
|convoy|1|ACE|718|win|89.4|0|8.2|8.3/14.7/0|9.2|0|3/1.6|11.4/91.9/82.5/81.9|100/100/100|yes|—|1/0/3/1/0/0|0/0|—|0|3000/2013|4/2/0|9.2/10.1|7.1|0s (2 scrapper), 42.9s (1 scrapper, 1 demon)|
|convoy|1|ACE|1501|win|98.4|0|8.2|9/20.7/0.1|9.2|0|3/1.7|14/105.5/82.9/79.3|100/47.9/73.9|yes|—|3/0/1/0/0/0|0/0|75.7|0.1|3000/1829|4/4/0|9.2/11|8.9|0s (2 scrapper), 43.4s (1 scrapper, 1 demon)|
|convoy|1|ACE|9007|win|121.9|0|8.2|12.6/21.7/0.8|9.2|0.6|2/1.7|5.4/116.6/74.8/71.4|100/100/100|yes|—|1/0/2/1/0/0|0/0|—|0.3|3000/1476|4/3/0|9.2/7.7|7|0s (2 scrapper), 43.4s (1 scrapper, 1 demon)|
|convoy|1|AVERAGE|718|lost|96.8|0|8.8|13.5/24.1/5|13.1|5|2/1.8|11.2/117.7/92.3/83.6|0/0/0|no|yes|2/0/3/0/0/0|0/0|—|—|0/0|0/0/0|9.8/8.1|14.8|0s (2 scrapper), 49.9s (1 scrapper, 1 demon)|
|convoy|1|AVERAGE|1501|win|129.4|0|8.8|8.7/23.1/5.2|12.9|5|2/1.7|7.9/95/80.2/78.4|100/74.2/87.1|yes|yes|3/0/3/1/0/0|0/0|—|0.3|3000/1391|0/0/0|9.8/8|12.3|0s (2 scrapper), 48.4s (1 scrapper, 1 demon)|
|convoy|1|AVERAGE|9007|win|96.9|0|8.8|9.6/24.4/2|9.8|1.7|2/1.5|7.4/73.7/96/92.2|100/22.3/61.2|yes|yes|1/0/3/2/0/0|0/0|—|0.3|3235/2003|0/0/0|9.8/7.5|8.2|0s (2 scrapper), 47.9s (1 scrapper, 1 demon)|
|wreck|1|ACE|718|win|110.9|6.2|14.4|7.1/22.6/7.7|15.4|1.3|2/1.5|11.4/89.3/74.1/71.4|100/69/84.5|yes|—|2/0/2/1/0/0|0/0|—|0.2|0/0|4/4/0|9.2/8.7|11.1|6.2s (2 scrapper), 46.9s (1 scrapper, 1 demon)|
|wreck|1|ACE|1501|win|108.4|6.2|14.4|6.3/26.4/12|15.4|5.3|2/1.3|16.6/167.1/70.8/67|100/88.2/94.1|yes|—|1/0/2/1/0/0|0/0|—|0.4|0/0|4/3/0|9.2/7.6|9.3|6.2s (2 scrapper), 44.4s (1 scrapper, 1 demon)|
|wreck|1|ACE|9007|win|106.4|6.2|14.4|7/16.6/10.4|15.4|3.7|2/1.4|6.2/103.7/75/72.7|100/100/100|yes|—|2/0/3/2/0/0|0/0|—|0.5|0/0|4/2/0|9.2/7.4|12.6|6.2s (2 scrapper), 48.9s (1 scrapper, 1 demon)|
|wreck|1|AVERAGE|718|win|107.4|6.2|15.1|11.3/21.1/6.2|16|0|3/1.5|7.3/92.7/80.4/77.6|100/69.6/84.8|yes|yes|1/0/2/1/0/0|0/0|—|0|0/0|0/0/0|9.8/8.8|8.8|6.2s (2 scrapper), 51.4s (1 scrapper, 1 demon)|
|wreck|1|AVERAGE|1501|lost|69.5|6.2|15.1|6.2/16.8/11.6|16|5.4|2/1.6|6/53.5/67.3/63.9|0/0/0|no|yes|2/0/2/0/0/0|0/0|—|—|0/0|0/0/0|9.8/3.6|8.8|6.2s (2 scrapper), 65.9s (1 scrapper, 1 demon)|
|wreck|1|AVERAGE|9007|win|114.9|6.2|15.1|6.7/25/9.6|16|3|2/1.4|10.4/119/82/76.8|50.3/59.4/54.8|yes|yes|1/0/0/0/0/0|0/0|—|0.4|0/0|0/0/0|9.8/7.6|9.3|6.2s (2 scrapper), 54.4s (1 scrapper, 1 demon)|
|trap|1|ACE|718|win|42.4|0|9.3|3.6/10.3/0.3|10.3|—|2/1.5|9.9/76.4/75/73.6|100/65.6/82.8|yes|—|0/0/0/0/0/0|0/0|—|0.3|0/0|4/1/0|10.3|7.1|0s (2 scrapper)|
|trap|1|ACE|1501|win|43.9|0|8.7|1.8/9.7/0.3|9.7|—|2/1.4|8.2/80.6/72.4/71|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0.3|0/0|4/1/0|9.7|9.8|0s (2 scrapper)|
|trap|1|ACE|9007|win|31.4|0|8.7|1.4/9.6/0.3|9.6|—|2/1.6|13.4/70.7/84/80.2|100/52.8/76.4|yes|—|0/0/0/0/0/0|0/0|—|0.3|0/0|4/1/0|9.6|9.3|0s (2 scrapper)|
|trap|1|AVERAGE|718|lost|39.7|0|9.5|1.2/18.4/0|10.5|—|2/2|10.6/122.4/48.4/45.3|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|10.5|7.2|0s (2 scrapper)|
|trap|1|AVERAGE|1501|win|44.9|0|9.2|4.2/11.1/0.4|10.2|—|2/1.9|8/101.5/88.2/85.5|32.9/3.6/18.3|yes|yes|1/0/1/1/0/0|0/0|—|0.4|0/0|0/0/0|10.2|9.2|0s (2 scrapper)|
|trap|1|AVERAGE|9007|win|49.9|0|9.1|4.7/11.2/0.5|10|—|2/1.8|16.8/110.6/86.5/84.1|1.1/5.6/3.4|yes|yes|1/0/0/0/0/0|0/0|—|0.5|0/0|0/0/0|10|7.5|0s (2 scrapper)|
|power|1|ACE|718|win|87.7|4.2|12.3|5.9/17.4/4.2|13.2|0|3/1.6|6.2/106.8/80.1/75.3|100/72.5/86.2|yes|—|2/0/3/3/0/0|0/0|—|0|0/0|4/3/0|9.1/10.6|12.5|4.2s (2 scrapper), 43.4s (1 scrapper, 1 demon)|
|power|1|ACE|1501|win|103.5|4.2|12.3|9.1/16.7/6.6|13.2|2.5|2/1.6|7/94.5/83.5/82.3|100/85.6/92.8|yes|—|1/0/2/1/0/0|0/0|—|0|0/0|4/4/0|9.1/7.3|9.9|4.2s (2 scrapper), 42.9s (1 scrapper, 1 demon)|
|power|1|ACE|9007|win|131.6|4.2|12.3|13.6/22.9/9.6|13.2|5.5|2/1.7|12.8/135/69.3/67.9|100/86.9/93.4|yes|—|2/0/2/2/0/0|0/0|—|0|0/0|4/6/0|9.1/7.5|7.9|4.2s (2 scrapper), 42.4s (1 scrapper, 1 demon)|
|power|1|AVERAGE|718|win|111.3|4.2|12.9|9.1/23.5/9.6|13.8|5.4|2/1.3|4.9/96/78.7/74.4|98.6/89/93.8|yes|yes|1/0/1/1/0/0|0/0|—|0|0/0|0/0/0|9.7/8.1|9.3|4.2s (2 scrapper), 48.9s (1 scrapper, 1 demon)|
|power|1|AVERAGE|1501|win|139.1|4.2|12.9|13.8/18.3/9.3|13.8|5.2|2/1.7|6.5/108.3/69.9/69|100/68.7/84.4|yes|yes|2/0/4/2/0/0|0/0|—|0|0/0|0/0/0|9.7/8|8.7|4.2s (2 scrapper), 49.9s (1 scrapper, 1 demon)|
|power|1|AVERAGE|9007|win|117.3|4.2|12.9|10.1/22/5.2|13.8|1.1|2/1.4|7.7/110/73.7/70.6|100/77.2/88.6|yes|yes|2/0/1/0/0/0|0/0|—|0|0/0|0/0/0|9.7/9|10.8|4.2s (2 scrapper), 48.9s (1 scrapper, 1 demon)|
|disabled|1|ACE|718|win|102.7|4.2|12.3|8.1/22.2/4.2|13.2|0|3/1.6|5.8/147.2/82.4/80|100/100/100|yes|—|2/0/2/1/0/0|0/0|—|0|0/0|4/3/0|9.1/8.1|8.6|4.2s (2 scrapper), 43.4s (1 scrapper, 1 demon)|
|disabled|1|ACE|1501|win|100.8|4.2|12.3|10.6/22.2/4.2|13.2|0|3/1.7|14.9/137.5/91.1/86.3|100/44.3/72.1|yes|—|3/0/3/2/0/0|0/0|—|0|0/0|4/4/0|9.1/8.6|11.2|4.2s (2 scrapper), 43.4s (1 scrapper, 1 demon)|
|disabled|1|ACE|9007|win|127.4|4.2|12.3|15.7/19.4/4.2|13.2|0|3/1.7|12.2/100.8/74.9/73|100/25.1/62.5|yes|—|2/0/3/0/0/0|0/0|—|0|0/0|4/7/0|9.1/10.6|8.2|4.2s (2 scrapper), 42.9s (1 scrapper, 1 demon)|
|disabled|1|AVERAGE|718|lost|65.7|4.2|12.9|1.4/17.7/9.7|13.8|5.5|2/1.6|13.7/138.8/76.7/73|0/0/0|no|yes|0/0/1/1/0/0|0/0|—|—|0/0|0/0/0|9.7/8.1|8.9|4.2s (2 scrapper), 42.4s (1 scrapper, 1 demon)|
|disabled|1|AVERAGE|1501|lost|90.4|4.2|12.9|6.6/15.2/4.2|13.8|0|3/1.7|13.9/144.6/66.3/65|0/0/0|no|yes|1/0/1/0/0/0|0/0|—|—|0/0|0/0/0|9.7/10.5|8.1|4.2s (2 scrapper), 48.9s (1 scrapper, 1 demon)|
|disabled|1|AVERAGE|9007|lost|79.2|4.2|12.9|7.2/17.6/5.4|13.8|1.2|2/1.6|22/147.7/74.2/71.2|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|9.7/8.3|8.3|4.2s (2 scrapper), 48.9s (1 scrapper, 1 demon)|
|debris|1|ACE|718|win|38.7|5.2|13.3|2.3/9.1/5.2|14.3|—|2/1.4|4.6/69.7/83.7/82.1|100/24/62|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|4/1/0|9.1|7.8|5.2s (2 scrapper)|
|debris|1|ACE|1501|win|41.7|6.3|13.7|3.3/8.3/5.2|14.7|—|2/1.4|5.8/72/80.6/79.2|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|4/2/0|9.5|9.1|5.2s (2 scrapper)|
|debris|1|ACE|9007|win|51.9|6.8|13.7|7.8/7.8/5.2|14.6|—|2/1.7|9.2/75.1/67/65.9|100/54.4/77.2|yes|—|2/0/1/1/0/0|0/0|—|0|0/0|4/3/0|9.4|10.6|5.2s (2 scrapper)|
|debris|1|AVERAGE|718|lost|38.1|5.2|13.9|4.3/9.7/5.2|14.9|—|2/1.6|4.7/58.3/59.9/56.7|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|0/0|0/0/0|9.7|7.8|5.2s (2 scrapper)|
|debris|1|AVERAGE|1501|lost|21.1|7.2|14.4|2/8.2/5.2|15.3|—|2/1.5|5.7/130.6/34.1/28.4|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|0/0|0/0/0|10.1|4.9|5.2s (2 scrapper)|
|debris|1|AVERAGE|9007|lost|18|8|14.9|2.9/7.8/5.2|15.8|—|2/1.4|13.4/93.5/40.1/33.4|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|10.6|1.4|5.2s (2 scrapper)|
|jettison|1|ACE|718|win|87.7|4.2|12.3|5.9/17.4/4.2|13.2|0|3/1.6|6.2/106.8/80.1/75.3|100/72.5/86.2|yes|—|2/0/3/3/0/0|0/0|—|0|0/0|4/3/0|9.1/10.6|12.5|4.2s (2 scrapper), 43.4s (1 scrapper, 1 demon)|
|jettison|1|ACE|1501|win|103.5|4.2|12.3|9.1/16.7/6.6|13.2|2.5|2/1.6|7/94.5/83.5/82.3|100/85.6/92.8|yes|—|1/0/2/1/0/0|0/0|—|0|0/0|4/4/0|9.1/7.3|9.9|4.2s (2 scrapper), 42.9s (1 scrapper, 1 demon)|
|jettison|1|ACE|9007|win|131.6|4.2|12.3|13.6/22.9/9.6|13.2|5.5|2/1.7|12.8/135/69.3/67.9|100/86.9/93.4|yes|—|2/0/2/2/0/0|0/0|—|0|0/0|4/6/0|9.1/7.5|7.9|4.2s (2 scrapper), 42.4s (1 scrapper, 1 demon)|
|jettison|1|AVERAGE|718|win|111.3|4.2|12.9|9.1/23.5/9.6|13.8|5.4|2/1.3|4.9/96/78.7/74.4|98.6/89/93.8|yes|yes|1/0/1/1/0/0|0/0|—|0|0/0|0/0/0|9.7/8.1|9.3|4.2s (2 scrapper), 48.9s (1 scrapper, 1 demon)|
|jettison|1|AVERAGE|1501|win|139.1|4.2|12.9|13.8/18.3/9.3|13.8|5.2|2/1.7|6.5/108.3/69.9/69|100/68.7/84.4|yes|yes|2/0/4/2/0/0|0/0|—|0|0/0|0/0/0|9.7/8|8.7|4.2s (2 scrapper), 49.9s (1 scrapper, 1 demon)|
|jettison|1|AVERAGE|9007|win|117.3|4.2|12.9|10.1/22/5.2|13.8|1.1|2/1.4|7.7/110/73.7/70.6|100/77.2/88.6|yes|yes|2/0/1/0/0/0|0/0|—|0|0/0|0/0/0|9.7/9|10.8|4.2s (2 scrapper), 48.9s (1 scrapper, 1 demon)|
|dispute|1|ACE|718|win|156.4|0|1|20.5/9.9/0.3|8.2|0/0|3/2.2|36.8/98.6/75.2/74|100/39.4/69.7|yes|—|4/0/4/1/0/0|0/0|—|0.3|1250/479|4/8/0|1.4/14.2/14.9|10.6|0s (1 prospector), 0s (2 scrapper), 61.9s (1 scrapper, 1 demon)|
|dispute|1|ACE|1501|win|123.9|0|2.5|12.4/14.9/5.5|13.4|0/5.3|3/1.7|15.5/116.2/81.3/79.9|100/52.4/76.2|yes|—|1/0/3/0/0/0|0/0|—|0.2|1100/533|4/6/0|4.3/10.7/8.1|8.4|0s (1 prospector), 0s (2 scrapper), 66.4s (1 scrapper, 1 demon)|
|dispute|1|ACE|9007|win|101.9|0|0.3|11.3/17.8/4.4|11.7|0/4.1|3/1.5|32.4/110.1/88.3/87.1|100/46.2/73.1|yes|—|3/0/2/1/0/0|0/0|—|0.3|1322/778|4/5/0|0/13.1/7.5|7.8|0s (1 prospector), 0s (2 scrapper), 46.4s (1 scrapper, 1 demon)|
|dispute|1|AVERAGE|718|win|102.9|0|1|9.7/19.2/1.7|9.7|0/1.6|3/1.5|16.9/119.5/96.8/93.3|84.4/36.8/60.6|yes|yes|4/0/3/1/0/0|0/0|—|0.1|1100/641|0/0/0|1.4/11.3/8.2|10.3|0s (1 prospector), 0s (2 scrapper), 43.9s (1 scrapper, 1 demon)|
|dispute|1|AVERAGE|1501|win|106.4|0|4.5|8.9/14.3/5.6|13.4|0/5.4|3/1.6|14.1/101.5/99.2/95.8|81.4/13.5/47.4|yes|yes|2/0/3/1/0/0|0/0|—|0.1|1100/620|0/0/0|3.9/11.6/8|9.5|0s (1 prospector), 0s (2 scrapper), 47.9s (1 scrapper, 1 demon)|
|dispute|1|AVERAGE|9007|lost|103|0|0.3|9.4/12.8/0|8.7|0/0|3/1.9|38.4/115.9/97.8/95.5|0/0/0|no|yes|4/0/3/2/0/0|0/0|—|—|222/129|0/0/0|0/13.7/10|7.3|0s (1 prospector), 0s (2 scrapper), 51.4s (1 scrapper, 1 demon)|
|skirmish|1|ACE|718|win|77.9|0|—|0/25.5/5.6|13.2|5.1|2/1.5|0/0/64.7/55.4|100/100/100|yes|—|2/0/1/0/0/0|0/0|34.6|0.5|750/578|4/0/0|9.7/8.1|5.6|0s (2 scrapper), 48.4s (1 scrapper, 1 demon)|
|skirmish|1|ACE|1501|win|70.9|0|9.1|0.2/34.5/5.6|13.8|5.3|2/1.4|0/2.5/74.5/67.7|100/100/100|yes|—|1/0/1/1/0/0|0/0|0.4|0.3|750/635|4/0/0|9.7/8.6|7.3|0s (2 scrapper), 29.9s (1 scrapper, 1 demon)|
|skirmish|1|ACE|9007|win|91.9|0|9.1|1.1/37.2/6|19.1|5.5|2/1.5|0/3.9/40.5/35.9|100/100/100|yes|—|2/0/2/0/0/0|0/0|28.5|0.5|750/490|4/0/0|9.7/8.4|12.5|0s (2 scrapper), 38.4s (1 scrapper, 1 demon)|
|skirmish|1|AVERAGE|718|win|102.9|0|10.9|2.4/63.9/5.4|29.5|5.1|2/1.6|0/0/51.3/41.4|100/100/100|yes|yes|2/0/1/1/0/0|0/0|60.6|0.3|750/437|0/0/0|10.5/8.7|8.3|0s (2 scrapper), 47.4s (1 scrapper, 1 demon)|
|skirmish|1|AVERAGE|1501|win|68.9|0|10.6|4.3/21.1/5.7|14.5|5.3|2/1.5|0/0/59.2/57.5|100/100/100|yes|yes|3/0/2/1/0/0|0/0|—|0.5|750/653|0/0/0|10.6/9.3|7.7|0s (2 scrapper), 39.4s (1 scrapper, 1 demon)|
|skirmish|1|AVERAGE|9007|win|64.4|0|10.9|0/29.8/5.4|14.3|5.3|2/1.5|0/6.5/96.9/85.7|100/100/100|yes|yes|4/0/2/1/0/0|0/0|12.8|0.1|750/699|0/0/0|10.5/8.9|7.4|0s (2 scrapper), 33.4s (1 scrapper, 1 demon)|
|skirmish-red|1|ACE|718|win|121.4|2.3|9.9|4.2/66/0.3|23.9|0|3/1.8|0.5/8.4/65.2/56.8|100/100/100|yes|—|3/0/1/1/0/0|0/0|7.3|0.3|750/371|4/0/0|9.4/9.6|7.7|0s (1 talon), 20.7s (1 talon, 1 blade)|
|skirmish-red|1|ACE|1501|win|91.4|2.3|9.6|3.6/45.3/0.5|15.9|0.3|2/1.5|0/4.6/78.8/72.9|100/100/100|yes|—|1/0/0/0/0/0|0/0|71|0.3|750/492|4/0/0|9.1/8.2|10|0s (1 talon), 20.7s (1 talon, 1 blade)|
|skirmish-red|1|ACE|9007|win|84.4|2.3|8.9|4.8/28.6/0.1|15.2|0|3/1.5|0/4.3/93.8/89.6|100/100/100|yes|—|1/0/0/0/0/0|0/0|—|0.1|750/533|4/0/0|8.9/9.5|5.9|0s (1 talon), 20.7s (1 talon, 1 blade)|
|skirmish-red|1|AVERAGE|718|win|114.4|4.3|72.2|6.5/45.6/0.1|10.7|0|3/1.9|1/7.9/72.4/66.1|100/100/100|yes|yes|3/0/0/0/0/0|0/0|36.4|0.1|750/393|0/0/0|10.7/15.7|10.3|0s (1 talon), 20.7s (1 talon, 1 blade)|
|skirmish-red|1|AVERAGE|1501|win|142.9|4|31.1|9.3/54.4/0.2|19.6|0|3/2|2.5/23.9/75.6/68|100/100/100|yes|yes|3/0/1/1/0/0|0/0|—|0.2|750/315|0/0/0|9.8/11.8|11.9|0s (1 talon), 20.7s (1 talon, 1 blade)|
|skirmish-red|1|AVERAGE|9007|betrayed|22.8|4.1|—|4.1/10.8/0|9.7|0|3/1.2|0/0/52.7/42.2|100/100/100|yes|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|9.7/2.1|5.9|0s (1 talon), 20.7s (1 talon, 1 blade)|
|recorder|1|ACE|718|win|95.4|0|8.2|8.4/22.8/5.4|12.6|5|2/1.4|9.4/137.1/79.9/76.7|100/77/88.5|yes|—|1/0/1/0/0/0|0/0|—|0.4|0/0|4/3/0|9.1/7.5|8.2|0s (2 scrapper), 37.9s (1 scrapper, 1 demon)|
|recorder|1|ACE|1501|win|135.4|0|8.2|11.3/23.6/0|9.1|0|3/1.8|8.4/118.7/75.8/72.2|100/100/100|yes|—|3/0/2/1/0/0|0/0|—|0|0/0|4/5/0|9.1/11.7|12.7|0s (2 scrapper), 40.4s (1 scrapper, 1 demon)|
|recorder|1|ACE|9007|win|100.4|0|8.2|9.8/24.3/5.3|12.8|5.3|2/1.4|8.4/126.7/72.9/68.1|100/100/100|yes|—|1/0/2/1/0/0|0/0|—|0.1|0/0|4/3/0|9.1/7.5|8.1|0s (2 scrapper), 39.4s (1 scrapper, 1 demon)|
|recorder|1|AVERAGE|718|win|104.4|0|8.8|5.8/19/0.9|9.8|0.6|2/1.7|6.9/100/86.2/82.2|100/42.2/71.1|yes|yes|2/0/3/2/0/0|0/0|—|0.3|0/0|0/0/0|9.8/7.4|11.1|0s (2 scrapper), 47.4s (1 scrapper, 1 demon)|
|recorder|1|AVERAGE|1501|win|100.4|0|8.8|10.3/22.2/0.2|9.8|0.2|2/1.5|9.6/154.2/88.4/84.8|100/41.7/70.8|yes|yes|3/0/3/2/0/0|0/0|—|0.1|0/0|0/0/0|9.8/8.8|11.1|0s (2 scrapper), 46.4s (1 scrapper, 1 demon)|
|recorder|1|AVERAGE|9007|win|101.9|0|8.8|6.6/22.9/5.3|13.1|5.1|2/1.4|13/89.5/80.1/77.7|100/29/64.5|yes|yes|2/0/3/2/0/0|0/0|—|0.2|0/0|0/0/0|9.8/8|10.6|0s (2 scrapper), 50.4s (1 scrapper, 1 demon)|
|sighting|1|ACE|718|win|61.4|0|8.2|6.9/16.6/5|12.6|5|2/1.6|8.8/142.6/77.2/74.2|100/82.2/91.1|yes|—|0/0/1/0/0/0|0/0|—|0|5820/5686|4/3/0|9.1/7.5|8.2|0s (2 scrapper), 37.9s (1 scrapper, 1 demon)|
|sighting|1|ACE|1501|win|69.9|0|8.2|7/27/2|10.3|2|2/1.6|12/113.3/76.4/72.1|100/63.7/81.8|yes|—|2/0/1/0/0/0|0/0|—|0|4500/3862|4/4/0|9.1/8.3|12.9|0s (2 scrapper), 40.4s (1 scrapper, 1 demon)|
|sighting|1|ACE|9007|win|102.4|0|8.2|11.1/27/9.4|12.8|5.2|2/1.3|10.5/126.5/70.9/67.4|100/84.6/92.3|yes|—|1/0/3/1/0/0|0/0|—|4.2|5820/3410|4/3/0|9.1/7.5|8.2|0s (2 scrapper), 39.4s (1 scrapper, 1 demon)|
|sighting|1|AVERAGE|718|win|78.4|0|8.8|11.4/18.9/0|9.8|0|3/1.7|13.8/131.6/79.6/75|69.7/0/34.9|yes|yes|1/0/2/0/0/0|0/0|—|0|5820/4453|0/0/0|9.8/10.2|9.8|0s (2 scrapper), 47.9s (1 scrapper, 1 demon)|
|sighting|1|AVERAGE|1501|win|76.9|0|8.8|1.4/23.9/0|9.8|0|3/2.1|8.6/97.5/87.4/79.6|44/0/22|yes|yes|2/0/1/0/0/0|0/0|—|0|4500/3510|0/0/0|9.8/7.6|13.9|0s (2 scrapper), 46.4s (1 scrapper, 1 demon)|
|sighting|1|AVERAGE|9007|win|70.4|0|8.8|6.5/18.3/0.7|9.8|0.7|2/1.7|6.8/109.9/88.6/85.2|100/30.5/65.2|yes|yes|1/0/1/0/0/0|0/0|—|0|5820/4959|0/0/0|9.8/8.9|8|0s (2 scrapper), 46.4s (1 scrapper, 1 demon)|
|drover|2|ACE|718|win|30.4|0|3.2|4/4.2/0|4.3|—|3/2.5|264.9/31.6/282.7/249.1|100/30.1/56.3|yes|—|1/0/1/0/0/0|0/0|11.1|0|0/0|16/2/0|4.3|4|0s (1 drover, 1 torsas, 1 astra)|
|drover|2|ACE|1501|win|19.4|0|6.9|1.3/5.5/0|5.5|—|2/1.9|234.8/34/296.7/271.9|100/47.4/67.1|yes|—|1/0/1/1/0/0|0/0|2.4|0|0/0|8/1/0|5.5|0.5|0s (1 drover, 1 torsas)|
|drover|2|ACE|9007|win|20.3|0|6.4|1.3/5.1/0|5.1|—|2/1.9|218.9/26.6/286.9/257.4|100/60.4/75.2|yes|—|1/0/0/0/0/0|0/0|2.8|0|0/0|12/1/0|5.1|0.4|0s (1 drover, 1 torsas)|
|drover|2|AVERAGE|718|win|37.5|0|3.3|2.1/4.9/0|4.3|—|3/2|147.3/56/341/228.9|70.1/8.1/31.3|yes|yes|1/0/1/0/0/0|0/0|0|0|0/0|0/0/0|4.3|1.1|0s (1 drover, 1 torsas, 1 astra)|
|drover|2|AVERAGE|1501|win|16.6|0|7.1|1.2/5.7/0|5.7|—|2/1.8|209/36/382/331.5|100/20.2/50.1|yes|yes|1/0/1/1/0/0|0/0|3.5|0|0/0|0/0/0|5.7|0.5|0s (1 drover, 1 torsas)|
|drover|2|AVERAGE|9007|win|35|0|6.5|2.9/5.3/0|5.3|—|2/1.4|204.3/139.1/288.4/164.8|37.2/0/13.9|yes|yes|1/0/1/0/0/0|0/0|21.4|0|0/0|0/0/0|5.3|0.4|0s (1 drover, 1 torsas)|
|caravan|2|ACE|718|lost|45|0|8.3|8.5/6/0|6.1|—|4/2.6|290.6/33.3/315.9/289.2|0/0/0|no|—|2/0/1/0/0/0|0/0|—|—|0/0|12/5/0|6.1|13.4|0s (1 caravan), 7.5s (1 torsas, 1 astra), 22.5s (1 wayfarer)|
|caravan|2|ACE|1501|win|64.5|0|8.1|7.3/13.4/0|6.3|—|4/2.3|208.5/23.3/291.3/279.2|85.6/11.2/39|yes|—|2/0/1/1/0/0|0/0|0|0|0/0|16/3/7|6.2|9.7|0s (1 caravan), 7.6s (1 torsas, 1 astra), 22.6s (1 drover)|
|caravan|2|ACE|9007|win|49.8|0|8.8|5.8/6.4/0|6.4|—|3/2.1|250.7/44.6/306.1/280.8|100/32.3/57.7|yes|—|1/0/2/1/0/0|2/0|10.7|0|0/0|16/3/0|6.4|4.1|0s (1 caravan), 7.7s (1 torsas, 1 astra)|
|caravan|2|AVERAGE|718|lost|35.1|0|9.9|1.9/6.4/0|6.4|—|4/2.5|234.4/39.4/352.5/326.8|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|6.4|6.8|0s (1 caravan), 7.9s (1 torsas, 1 astra), 22.9s (1 wayfarer)|
|caravan|2|AVERAGE|1501|lost|43.5|0|8.3|1.9/6.5/0|6.5|—|4/2.5|236/27.6/369.8/340.8|0/0/0|no|yes|2/0/1/0/0/0|0/0|—|—|0/0|0/0/0|6.5|9.7|0s (1 caravan), 8s (1 torsas, 1 astra), 23s (1 drover)|
|caravan|2|AVERAGE|9007|lost|34.7|0|8.8|1.6/6.9/0|6.9|—|3/2.3|282.1/26/418.8/346.2|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|6.9|7.7|0s (1 caravan), 8.3s (1 torsas, 1 astra)|
|ironjaw|2|ACE|718|win|98|0.8|6.5|18.9/11.7/0|6.5|0|4/2.9|12.9/121.9/244.4/168.4|100/50.2/68.8|yes|—|4/0/3/1/0/0|0/0|45.1|0|3471/2126|16/9/0|6.5/14.3|9.6|0s (1 demon, 2 scrapper, 1 ironjaw), 43.9s (1 demon, 2 scrapper)|
|ironjaw|2|ACE|1501|win|70|0.8|6.8|19.1/14.2/0|6.8|0|4/2.4|17.1/84.9/228.9/202.3|100/39.6/62.3|yes|—|5/0/3/1/0/0|1/0|34.9|0|4312/3696|16/3/21|6.8/9.9|8.7|0s (2 scrapper, 1 demon, 1 ironjaw), 28.9s (1 demon, 2 scrapper)|
|ironjaw|2|ACE|9007|win|72.7|0.7|6.6|8.6/12.9/0|6.6|0|4/2.7|22.3/144.4/325/218.6|100/22.3/51.4|yes|—|5/0/4/0/0/0|0/0|36.4|0|4600/3795|16/5/0|6.6/11.9|6.7|0s (1 scrapper, 2 demon, 1 ironjaw), 42.1s (2 demon, 1 scrapper)|
|ironjaw|2|AVERAGE|718|lost|66.1|1.4|7.4|3.3/7.1/0|7.4|—|4/3.6|10/127/287.7/51.7|0/0/0|no|yes|2/0/1/1/0/0|0/0|—|—|0/0|0/0/0|7.4|7.6|0s (1 demon, 2 scrapper, 1 ironjaw)|
|ironjaw|2|AVERAGE|1501|lost|43.1|1.4|7.7|3.1/6.4/0|7.8|—|4/3.6|26.4/125.2/276.8/37.6|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|526/732|0/0/0|7.8|9.4|0s (2 scrapper, 1 demon, 1 ironjaw)|
|ironjaw|2|AVERAGE|9007|lost|35.7|1.2|7.2|1.2/6/0|7.2|—|4/4|38.7/159.7/255.5/25.2|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|7.2|10.8|0s (1 scrapper, 2 demon, 1 ironjaw)|
|barge|2|ACE|718|win|90|0.8|6.5|18/16.8/0|7.8|0|4/2.8|10.7/64/221.3/144.7|100/52.9/70.5|yes|—|4/0/2/0/0/0|0/0|30.4|0|3695/2463|16/9/0|6.5/17.4|10.7|0s (1 demon, 2 scrapper, 1 barge), 49.1s (1 demon, 2 scrapper)|
|barge|2|ACE|1501|win|94.3|0.8|6.8|11.3/17.7/0|6.8|0|4/2.6|12.7/126/242.5/139.4|100/55.2/72|yes|—|5/0/3/0/0/0|0/0|50.8|0|4168/2652|16/9/0|6.8/12.6|10.1|0s (2 scrapper, 1 demon, 1 barge), 35.6s (1 demon, 2 scrapper)|
|barge|2|ACE|9007|win|96.6|0.7|6.6|26/14.2/0|12.7|0|5/2.7|18/109.9/250.9/147.8|100/48.2/67.6|yes|—|5/0/4/0/0/0|0/0|35|0|4444/2760|16/9/0|6.6/16.2|6.4|0s (1 scrapper, 2 demon, 1 barge), 40.9s (2 demon, 1 scrapper)|
|barge|2|AVERAGE|718|lost|89.7|1.4|7.4|5.5/6.5/0|7.4|0|5/3.5|12/125.7/268.1/61.5|0/0/0|no|yes|5/0/1/0/0/0|0/0|—|—|943/631|0/0/0|7.4/12.5|6.5|0s (1 demon, 2 scrapper, 1 barge), 74.6s (1 demon, 2 scrapper)|
|barge|2|AVERAGE|1501|lost|31.6|1.4|7.7|1.8/7.1/0|7.8|—|4/3.9|34.2/188.2/290.8/47.5|0/0/0|no|yes|3/0/1/0/0/0|0/0|—|—|526/1000|0/0/0|7.8|9.4|0s (2 scrapper, 1 demon, 1 barge)|
|barge|2|AVERAGE|9007|lost|36|1.2|7.2|1.2/6/0|7.2|—|4/4|30/188.2/248.1/35|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|7.2|10.8|0s (1 scrapper, 2 demon, 1 barge)|
|rookery|3|ACE|718|win|60.8|0|10.3|17.6/11.4/0|10.7|—|5/3.1|74/101.6/285/215|4/0/1.6|yes|—|2/0/3/0/0/0|0/0|4.4|0|4587/4524|32/9/14.2|11.3|12.3|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|rookery|3|ACE|1501|lost|52.6|0|10.6|13.5/10.6/0|10.6|—|5/3.7|102.6/96.9/198.4/185.8|0/0/0|no|—|2/0/0/0/0/0|1/0|—|—|1485/1693|12/10/15.3|11.3|13.1|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|rookery|3|ACE|9007|win|39|0|11.3|3.4/14.1/0|11.5|—|5/2.4|16.9/72.2/425.8/313.6|100/92.2/95.3|yes|—|3/0/1/0/0/0|0/0|0|0|6216/9555|32/1/0|12.3|11.7|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|rookery|3|AVERAGE|718|win|47.8|0|12|2.3/16.7/0|12.9|—|5/2.3|45.2/91.6/471.8/298.6|10.4/3.3/6.1|yes|yes|1/0/2/0/0/0|0/0|0|0|8521/10692|0/0/0|15.2|6|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|rookery|3|AVERAGE|1501|win|44.7|0|12.8|3.1/15.6/0|12.9|—|5/2.4|67.1/81.9/409.5/312.9|8.3/7.6/7.9|yes|yes|1/0/2/0/0/0|0/0|0|0|8645/11608|0/0/0|14.8|4.7|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|rookery|3|AVERAGE|9007|lost|33|0|13.1|2.1/13.7/0|13.7|—|5/3.1|71/91/411.5/112.9|0/0/0|no|yes|2/0/1/0/0/0|0/0|—|—|3638/6625|0/0/0|33|13.2|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|siege|2|ACE|718|win|36.4|0|13.6|3/12/0|12|—|3/2.4|42.9/36.3/274/208|97.8/36.1/59.2|yes|—|3/0/1/0/0/0|0/0|15.5|0|0/0|16/3/0|12|11.8|0s (1 siege, 1 speedster, 1 andromeda)|
|siege|2|ACE|1501|win|46.8|0|13.3|11.4/10.9/0|10.9|—|3/2.1|46.2/37.2/217.9/166.7|91/2.3/35.5|yes|—|3/0/1/1/0/0|1/0|14.1|0|0/0|16/4/7|10.9|5.3|0s (1 siege, 1 speedster, 1 andromeda)|
|siege|2|ACE|9007|win|43.5|0|14.4|5.1/11.2/0|11.2|—|3/2.2|48.2/16.5/227.4/181.9|97.8/47.4/66.3|yes|—|3/0/2/0/0/0|0/0|22.6|0|0/0|16/3/0|11.2|8.1|0s (1 siege, 1 speedster, 1 andromeda)|
|siege|2|AVERAGE|718|win|106.4|0|15.9|3.8/21.9/0|13.9|—|3/2.2|7.9/29.3/247.6/76.7|100/55.1/71.9|yes|yes|3/0/2/0/0/0|0/0|0|0|0/0|0/0/0|13.9|39.5|0s (1 siege, 1 speedster, 1 andromeda)|
|siege|2|AVERAGE|1501|win|72.2|0|15.8|3.6/17/0|16.8|—|3/2|24.9/71.5/334.1/105.6|76.5/29.7/47.2|yes|yes|3/0/1/0/0/0|0/0|42.5|0|0/0|0/0/0|16.8|14.1|0s (1 siege, 1 speedster, 1 andromeda)|
|siege|2|AVERAGE|9007|win|73.7|0|16.3|2.2/17.2/0|17.2|—|3/2|20.3/59.4/323.9/114|64/26.8/40.7|yes|yes|3/0/0/0/0/0|0/0|43.4|0|0/0|0/0/0|16.3|17.1|0s (1 siege, 1 speedster, 1 andromeda)|
|picket|2|ACE|718|win|40.8|0|16.5|5.1/11/0|11.1|—|3/2.2|67.7/114.8/272.2/225.1|100/61.4/75.8|yes|—|3/0/2/1/0/0|0/0|24.6|0|0/0|16/3/0|11.1|5.1|0s (1 picket, 1 blade, 1 vanguard)|
|picket|2|ACE|1501|lost|39.8|0|13|6.2/11.1/0|11.1|—|3/2.2|105.5/135.6/274.3/220|0/0/0|no|—|3/0/0/0/0/0|0/0|—|—|0/0|16/3/0|11.1|4.2|0s (1 picket, 1 blade, 1 vanguard)|
|picket|2|ACE|9007|win|42.1|0|16.7|4.4/12.1/0|11.6|—|3/2.2|92.7/162.6/276.7/221.1|97.8/14.9/46|yes|—|3/0/1/1/0/0|0/0|25.7|0|0/0|16/3/0|11.6|4.8|0s (1 picket, 1 blade, 1 vanguard)|
|picket|2|AVERAGE|718|lost|34.4|0|21.2|0/13.6/0|13.6|—|3/2.6|95.8/92.4/282.3/181.2|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|13.6|7.3|0s (1 picket, 1 blade, 1 vanguard)|
|picket|2|AVERAGE|1501|lost|29.4|0|21.4|0/13.8/0|13.8|—|3/2.8|101.9/110/232.3/161|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|13.8|7.2|0s (1 picket, 1 blade, 1 vanguard)|
|picket|2|AVERAGE|9007|lost|35.7|0|22.7|0.1/14/0|14|—|3/2.6|82.3/127.7/302.4/141.1|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|14|8.4|0s (1 picket, 1 blade, 1 vanguard)|
|skidbladnir|3|ACE|718|win|64.4|0|10.6|18.1/9.8/0|9.8|—|3/1.8|82/36.4/304.8/220|63/7.5/29.6|yes|—|2/0/3/0/0/0|1/0|28.6|0|0/0|28/5/14|11.2|14.8|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 28.1s (1 speedster), 30.2s (1 speedster)|
|skidbladnir|3|ACE|1501|win|95.5|0|9.7|14.1/22.7/0|9.7|—|4/2.2|56.5/53.4/336.1/191|36.1/5.2/17.5|yes|—|1/0/3/1/0/0|0/0|0|0|0/0|32/7/0|11.2|5.8|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 28.1s (1 speedster), 30.2s (1 speedster), 50.2s (1 speedster), 52.3s (1 speedster), 72.3s (1 speedster)|
|skidbladnir|3|ACE|9007|win|45.9|0|11.4|8.9/11.1/0|10.7|—|3/1.8|37.9/61.4/356.6/276.9|100/54.9/72.8|yes|—|1/0/1/0/0/0|0/0|13.3|0|0/0|28/5/0|11.4|5.5|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 28.1s (1 speedster), 32.2s (1 speedster)|
|skidbladnir|3|AVERAGE|718|lost|31|0|11.8|2.2/12.7/0|12.2|—|4/2.6|81.4/75.6/263.5/48.4|0/0/0|no|yes|1/0/1/0/0/0|0/0|—|—|0/0|0/0/0|31|7.9|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 28.1s (1 speedster), 30.2s (1 speedster)|
|skidbladnir|3|AVERAGE|1501|lost|46.6|0|11.6|0.6/13.1/0|11.8|—|3/1.8|70.8/79.8/455.8/263.9|0/0/0|no|yes|1/0/2/0/0/0|0/0|—|—|0/0|0/0/0|19.9|5.1|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 28.1s (1 speedster), 30.2s (1 speedster)|
|skidbladnir|3|AVERAGE|9007|lost|47.4|0|12.3|3.8/16.9/0|12.9|—|3/2.2|40.5/112.7/448.3/259.6|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|17.5|8.5|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 28.1s (1 speedster), 30.2s (1 speedster)|
|ash|1|ACE|718|win|55|0|9.2|2/18.2/7|16.2|7|1/0.9|1.1/31.6/65.5/64.4|100/100/100|yes|—|0/0/0/0/0/0|0/0|0|0|294/321|4/1/0|9/9.2|8.2|0s (1 scrapper), 22.5s (1 scrapper)|
|ash|1|ACE|1501|win|60.4|0|20.5|2.1/18.2/7|16.2|7|1/0.9|1/17.9/65.6/62.6|100/100/100|yes|—|0/0/0/0/0/0|0/0|0|0|388/386|4/1/0|9/9.2|8.2|0s (1 scrapper), 29.6s (1 scrapper)|
|ash|1|ACE|9007|win|58.7|0|22.7|0.5/18.1/7|16.2|7|1/0.9|2/20.4/79.7/73.6|100/98/99|yes|—|1/0/0/0/0/0|0/0|0|0|360/368|4/1/0|9/9.2|14.2|0s (1 scrapper), 31.1s (1 scrapper)|
|ash|1|AVERAGE|718|win|80.5|0|13.3|2.6/19.4/7|16.7|7|1/0.9|0.7/20.9/65.6/63.4|100/100/100|yes|yes|1/0/0/0/0/0|0/0|0|0|314/234|0/0/0|9.7/9.7|8.8|0s (1 scrapper), 45s (1 scrapper)|
|ash|1|AVERAGE|1501|win|60.8|0|12.1|0.9/19.5/7|16.8|7|1/0.9|1/24.7/78.9/75|100/95.2/97.6|yes|yes|0/0/0/0/0/0|0/0|0|0|435/429|0/0/0|9.8/9.8|6.8|0s (1 scrapper), 30.7s (1 scrapper)|
|ash|1|AVERAGE|9007|win|64.1|0|12.8|0/19.4/7|16.8|7|1/0.9|0.9/25.3/71.1/66.5|100/98/99|yes|yes|0/0/0/0/0/0|0/0|0|0|367/344|0/0/0|9.7/9.8|7|0s (1 scrapper), 32.9s (1 scrapper)|
|rescue|1|ACE|718|win|137.5|0|8.3|17.8/26.8/10|14|5/5|3/2|14/62.8/55.8/52.4|54.8/93.2/74|yes|—|2/0/0/0/0/0|0/0|0|0|599/261|4/6/7|8.4/9/8|7.7|0s (3 scrapper), 36.1s (3 scrapper), 85.2s (2 scrapper, 1 demon)|
|rescue|1|ACE|1501|win|147.9|0|8.3|23/25.6/7.5|14|5/2.5|3/1.9|14.2/61.7/75.5/72.6|90.2/35/62.6|yes|—|1/0/0/0/0/0|0/0|0|0|532/216|4/8/14|8.5/9/7.4|13.6|0s (3 scrapper), 33.2s (3 scrapper), 81.2s (2 scrapper, 1 demon)|
|rescue|1|ACE|9007|win|138.5|0|8.3|6.7/34.5/10|14|5/5|3/2|10/36.8/68.4/64.5|100/100/100|yes|—|3/0/0/0/0/0|0/0|0|0|316/137|4/6/0|8.5/9/7.4|7.3|0s (3 scrapper), 29.3s (3 scrapper), 77.7s (2 scrapper, 1 demon)|
|rescue|1|AVERAGE|718|lost|97.3|0|8.9|6.8/26.4/10|14.3|5/5|3/2.1|14.8/77.1/87.5/84.5|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|201/124|0/0/0|9/9.3/8.1|8.8|0s (3 scrapper), 39.5s (3 scrapper), 83.2s (2 scrapper, 1 demon)|
|rescue|1|AVERAGE|1501|win|181.5|0|8.9|12.7/28.7/10|14.1|5/5|3/1.9|6.3/94.9/86.6/82.3|51.4/81.9/66.6|yes|yes|1/0/0/0/0/0|0/0|0|0|850/281|0/0/0|9.2/9.1/8|8.3|0s (3 scrapper), 45s (3 scrapper), 92.4s (2 scrapper, 1 demon)|
|rescue|1|AVERAGE|9007|win|144.1|0|8.9|18.3/33.5/10|14.1|5/5|3/2|13.7/80.8/92.9/85.8|33.2/0/16.6|yes|yes|4/0/0/0/0/0|0/0|0|0|512/213|0/0/0|9.1/9.1/8.1|7.3|0s (3 scrapper), 54.7s (3 scrapper), 97.5s (2 scrapper, 1 demon)|
|recorderRin|1|ACE|718|win|74|0|8.3|2.6/17.1/5|12.9|5|3/1.8|4.9/42.2/94.9/89.2|100/100/100|yes|—|0/0/0/0/0/0|0/0|0|0|441/358|4/2/0|9.2/7.9|8.2|0s (3 scrapper), 50s (1 demon, 1 scrapper)|
|recorderRin|1|ACE|1501|win|82.8|0|8.3|8/20.2/5|12.9|5|3/1.9|8/53.6/78.9/74.6|100/100/100|yes|—|0/0/0/0/0/0|0/0|0|0|709/513|4/3/0|9.2/8|7.1|0s (3 scrapper), 42.7s (1 demon, 1 scrapper)|
|recorderRin|1|ACE|9007|win|87.2|0|8.3|4.6/20.3/0.5|9.2|0.4|3/1.9|4.8/34.4/93.6/85.4|100/100/100|yes|—|0/0/0/0/0/0|0/0|0|0|519/357|4/3/0|9.2/8.2|7.7|0s (3 scrapper), 48.8s (1 demon, 1 scrapper)|
|recorderRin|1|AVERAGE|718|win|97.4|0|8.9|7.8/19.9/0.6|9.8|0.6|3/1.8|3.7/31.4/82.6/77.6|100/100/100|yes|yes|0/0/0/0/0/0|0/0|0|0|326/201|0/0/0|9.8/8.3|7.8|0s (3 scrapper), 57.7s (1 demon, 1 scrapper)|
|recorderRin|1|AVERAGE|1501|win|119.4|0|8.9|7.7/31.3/5|13|5|3/2|2/35.2/79.4/71.8|100/100/100|yes|yes|2/0/0/0/0/0|0/0|0|0|185/93|0/0/0|9.8/8|9.4|0s (3 scrapper), 60.1s (1 demon, 1 scrapper)|
|recorderRin|1|AVERAGE|9007|win|83.5|0|8.9|4.1/21.9/5|13.5|5|3/1.7|4.3/38.8/86.3/79.8|100/100/100|yes|yes|1/0/0/0/0/0|0/0|0|0|89/64|0/0/0|9.8/8.5|6.9|0s (3 scrapper), 46.2s (1 demon, 1 scrapper)|
|recorderPaul|1|ACE|718|win|144.7|0|8.6|13.6/25.6/10|13.9|5/5|4/2.5|14.9/48.9/82.9/80|100/4/52|yes|—|5/0/0/0/0/0|0/0|0|0|361/150|4/6/2.5|9/8.9/7.5|12.3|0s (4 scrapper), 51.3s (4 scrapper), 100.8s (1 demon, 3 scrapper)|
|recorderPaul|1|ACE|1501|win|158.3|0|8.6|13.3/31.2/10|13.4|5/5|4/2.4|7.6/29.6/73.5/68.2|100/100/100|yes|—|5/0/0/0/0/0|0/0|0|0|609/231|4/7/0|8.9/8.4/7.5|11.6|0s (4 scrapper), 45.1s (4 scrapper), 101.9s (1 demon, 3 scrapper)|
|recorderPaul|1|ACE|9007|win|122.5|0|8.6|18.5/30.8/10|14|5/5|4/2.4|10.8/43.1/75.9/71.5|100/33.9/67|yes|—|2/0/0/0/0/0|0/0|0|0|282/138|4/3/7|9/9/7.5|9.2|0s (4 scrapper), 34.9s (4 scrapper), 79.5s (1 demon, 3 scrapper)|
|recorderPaul|1|AVERAGE|718|win|152.1|0|9|13/31/10|14.7|5/5|4/2.5|8.3/40.6/79.7/76.5|100/68.1/84.1|yes|yes|2/0/0/0/0/0|0/0|0|0|720/284|0/0/0|9.6/9.7/8.2|9|0s (4 scrapper), 48.5s (4 scrapper), 92.3s (1 demon, 3 scrapper)|
|recorderPaul|1|AVERAGE|1501|lost|119.4|0|9.2|11.4/27.7/10|14.3|5/5|4/2.8|9.5/55.3/91/85.9|0/0/0|no|yes|3/0/0/0/0/0|1/0|—|—|319/160|0/0/0|9.6/9.3/7.8|9.3|0s (4 scrapper), 45.2s (4 scrapper), 93.8s (1 demon, 3 scrapper)|
|recorderPaul|1|AVERAGE|9007|lost|102.3|0|9.3|8.4/27.6/10|14|5/5|4/2.6|12.3/40.5/92.7/88|0/0/0|no|yes|2/0/0/0/0/0|1/0|—|—|434/255|0/0/0|9.6/9/8.1|11.1|0s (4 scrapper), 37.4s (4 scrapper), 90.3s (1 demon, 3 scrapper)|
|redwake|1|ACE|718|win|131.3|0.8|12.9|20.5/41/5.5|25|5.5|3/2.1|34.3/61.7/53.9/50.3|23.5/66.9/45.2|yes|—|6/0/0/0/0/0|0/0|0|0|222/101|4/6/7|13.7/19.5|8.4|0s (3 scrapper), 49.1s (1 demon, 2 scrapper)|
|redwake|1|ACE|1501|win|106.5|0.8|12.9|18.4/36.2/5|19.5|5|3/2.2|37.7/41.1/52.4/48.5|47.1/18.4/32.8|yes|—|6/0/0/0/0/0|0/0|0|0|580/327|4/5/7|13.5/14.5|11|0s (3 scrapper), 46s (1 demon, 2 scrapper)|
|redwake|1|ACE|9007|win|119.8|0.8|12|12.1/42.7/5|31.8|5|3/2.2|25.6/56.1/54.1/52.1|100/64.3/82.1|yes|—|6/0/0/0/0/0|0/0|0|0|251/126|4/4/7|13.7/26.8|8.1|0s (3 scrapper), 42.3s (1 demon, 2 scrapper)|
|redwake|1|AVERAGE|718|lost|29|1.3|15|2.5/14.6/0|15.9|—|3/3|39.3/53.7/49.6/45.5|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|222/459|0/0/0|15.9|6.5|0s (3 scrapper)|
|redwake|1|AVERAGE|1501|win|163.6|1.3|15|5.3/108/5|65.9|5|3/1.8|11.7/36.7/44.8/42.2|10.9/27.5/19.2|yes|yes|6/0/0/0/0/0|1/0|0|0|410/150|0/0/0|15.9/28.9|6.7|0s (3 scrapper), 41.1s (1 demon, 2 scrapper)|
|redwake|1|AVERAGE|9007|lost|58.2|1.3|15|7.8/25.7/5|16.1|5|3/2.4|29.9/86.5/59.8/55.6|0/0/0|no|yes|6/0/0/0/0/0|0/0|—|—|87/90|0/0/0|15.9/11.1|6.6|0s (3 scrapper), 42.3s (1 demon, 2 scrapper)|
|kestrel|2|ACE|718|lost|23.1|0|0.3|7.4/0/0|3.9|—|11/9.5|218.5/132.7/275.7/234.1|0/0/0|no|—|7/4/0/0/0/0|2/0|—|—|81/211|8/5/7|0|12.9|0s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 8s (1 scrapper), 10.1s (1 scrapper), 12.2s (1 scrapper), 14.3s (1 scrapper)|
|kestrel|2|ACE|1501|lost|24.6|0.5|0.8|6.3/0/0.5|3.9|—|11/9.3|177.7/172.8/275.1/255.6|0/0/0|no|—|7/4/0/0/0/0|1/0|—|—|130/316|12/4/7|0|10.8|0.5s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 8.5s (1 scrapper), 10.6s (1 scrapper), 12.7s (1 scrapper), 14.8s (1 scrapper)|
|kestrel|2|ACE|9007|lost|27.7|0|0.3|7.1/0/0|3.9|—|11/9.7|149.4/101.7/244.6/236|0/0/0|no|—|8/4/0/0/0/0|2/0|—|—|102/221|12/5/7.3|0|13.1|0s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 8s (1 scrapper), 10.1s (1 scrapper), 12.2s (1 scrapper), 14.3s (1 scrapper)|
|kestrel|2|AVERAGE|718|lost|15.3|0.5|0.8|3.2/0/0.5|3.2|—|11/8.3|203.9/203.9/411.8/352.9|0/0/0|no|yes|5/4/0/0/0/0|2/0|—|—|81/318|0/0/0|0|5.5|0.5s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 8.5s (1 scrapper), 10.6s (1 scrapper), 12.7s (1 scrapper), 14.8s (1 scrapper)|
|kestrel|2|AVERAGE|1501|lost|13.8|0|0.3|3.5/0/0|3.5|—|10/8.5|190.8/190.8/390.4/390.4|0/0/0|no|yes|5/4/0/0/0/0|1/0|—|—|130/564|0/0/0|0|5.8|0s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 8s (1 scrapper), 10.1s (1 scrapper), 12.2s (1 scrapper)|
|kestrel|2|AVERAGE|9007|lost|15|0.5|0.8|3.2/0/0.5|3.2|—|11/8.3|215.5/203.5/383.1/359.2|0/0/0|no|yes|5/4/0/0/0/0|2/0|—|—|102/407|0/0/0|0|5.5|0.5s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 8.5s (1 scrapper), 10.6s (1 scrapper), 12.7s (1 scrapper), 14.8s (1 scrapper)|
|paul|2|ACE|718|win|108.6|0|6.1|3.5/23.7/15.5|18.4|5/5.5|3/1.5|1.1/34.8/196.7/109.4|100/100/100|yes|—|4/0/6/0/0/0|0/0|4.8|5|1024/566|16/1/0|5.5/13.3/5.4|11.6|0s (1 demon, 1 scrapper), 32.3s (1 demon, 1 scrapper), 65.5s (1 demon, 2 scrapper)|
|paul|2|ACE|1501|win|106.5|0|6.1|2.4/23.4/15|17.8|5/5|3/1.5|1.1/40/218/117.2|100/98.4/99|yes|—|4/0/5/0/0/0|0/0|11.4|5|1308/737|16/1/0|5.5/12.7/5.2|8.6|0s (1 demon, 1 scrapper), 30.9s (1 demon, 1 scrapper), 80s (1 demon, 2 scrapper)|
|paul|2|ACE|9007|win|104.3|0|6.1|19.3/16.5/10.7|16.3|5/0.7|3/1.6|1.7/35.7/216.3/128.3|100/100/100|yes|—|3/0/6/0/0/0|1/0|18.5|5|1136/654|16/1/0|5.5/5.4/5.9|8.6|0s (1 demon, 1 scrapper), 23.6s (1 demon, 1 scrapper), 66s (1 demon, 2 scrapper)|
|paul|2|AVERAGE|718|Paul lost|181.6|0|6.6|5.3/23.8/5|20.9|5/0|4/1.8|10.2/117.3/284.2/64.8|100/25.2/53.2|yes|yes|3/0/6/2/0/0|0/0|—|—|792/262|0/0/0|6/15.8/12.4|11|0s (1 demon, 1 scrapper), 52.4s (1 demon, 1 scrapper), 123.3s (1 demon, 2 scrapper)|
|paul|2|AVERAGE|1501|lost|132.1|0|6.6|2.4/18.3/5|13.8|5/0|4/1.9|23.2/130.8/311/67.2|0/0/0|no|yes|3/0/3/0/0/0|0/0|—|—|719/326|0/0/0|6/8.8/9|13.7|0s (1 demon, 1 scrapper), 49.4s (1 demon, 1 scrapper), 101.2s (1 demon, 2 scrapper)|
|paul|2|AVERAGE|9007|lost|140.9|0|6.6|2.9/17.6/5|16.5|5/0|4/2.2|30.6/100.5/304.8/63.9|0/0/0|no|yes|3/0/2/0/0/0|0/0|—|—|582/248|0/0/0|6/11.5/12.1|8.2|0s (1 demon, 1 scrapper), 40.3s (1 demon, 1 scrapper), 108.2s (1 demon, 2 scrapper)|
|courier|2|ACE|718|win|31.2|0|3|5.7/8.7/0|9|—|4/4|90.3/0/228.7/63.4|100/11.3/44.5|yes|—|3/0/0/0/0/0|0/0|0|0|0/0|8/5/0|9|9.1|0s (1 drover, 1 siege, 2 scrapper)|
|courier|2|ACE|1501|win|31.1|0|3|5.4/8.7/0|9|—|4/4|119.4/0/231.1/67.4|78/0/29.2|yes|—|3/0/0/0/0/0|0/0|0|0|0/0|8/5/0|9|7.4|0s (1 drover, 1 siege, 2 scrapper)|
|courier|2|ACE|9007|win|31.5|0|3|5.5/8.7/0|9|—|4/4|95.3/0/232.5/68.6|100/5.7/41|yes|—|3/0/0/0/0/0|0/0|0|0|0/0|8/5/0|9|9|0s (1 drover, 1 siege, 2 scrapper)|
|courier|2|AVERAGE|718|lost|23.9|0|3|0/13.3/0|11.2|—|4/4|90.3/0/203.2/0|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|11.2|4.9|0s (1 drover, 1 siege, 2 scrapper)|
|courier|2|AVERAGE|1501|lost|21.7|0|3|0/13.3/0|11.2|—|4/4|102.5/0/174.5/0|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|11.2|4.9|0s (1 drover, 1 siege, 2 scrapper)|
|courier|2|AVERAGE|9007|lost|22.1|0|3|0/13.3/0|11.2|—|4/4|98/0/179.6/0|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|11.2|4.9|0s (1 drover, 1 siege, 2 scrapper)|
|relay|1|ACE|718|win|96.3|0|9.2|11.6/11.2/0|9.8|—|2/1.8|12.5/68.6/54.9/49.2|85.3/13.8/49.6|yes|—|2/0/1/1/0/0|0/0|—|0|0/0|4/3/0|9.8|14.1|0s (2 talon)|
|relay|1|ACE|1501|win|68.2|0|13.1|6/31.4/0|14.6|—|2/1.4|4.4/39.6/52.8/46.7|100/83/91.5|yes|—|2/0/1/1/0/0|0/0|—|0|0/0|4/2/0|13.9|8.2|0s (2 talon)|
|relay|1|ACE|9007|win|77.1|0|13.4|5.2/29.7/0|14.4|—|2/1.5|6.2/72.4/56.1/48.3|100/97/98.5|yes|—|2/0/0/0/0/0|0/0|—|0|0/0|4/1/0|14.2|7.6|0s (2 talon)|
|relay|1|AVERAGE|718|lost|51.6|0|11|9.4/13.2/0|11.8|—|2/2|15.1/76.7/37.2/34.9|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|11.8|13.1|0s (2 talon)|
|relay|1|AVERAGE|1501|lost|48.8|0|15.3|5/17/0|16.1|—|2/2|20.9/81.1/29.5/27|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|16.1|8.4|0s (2 talon)|
|relay|1|AVERAGE|9007|win|130.6|0|15.3|18.4/27.5/0|16.1|—|2/1.9|4.6/54.7/53.3/50.5|27.5/79.1/53.3|yes|yes|2/0/2/1/0/0|0/0|—|0|0/0|0/0/0|16.1|12|0s (2 talon)|
|beam|1|ACE|718|win|42.4|6|9.9|8.9/9.7/0|10.7|—|2/1.5|2.8/87.7/79.2/73.6|100/100/100|yes|—|2/0/0/0/0/0|0/0|—|0|125/177|4/1/0|10.7|12|0s (2 scrapper)|
|beam|1|ACE|1501|win|40.5|10.5|10.9|11.8/3.1/0|12.6|—|2/1.7|5.9/56.3/77.1/75.6|100/100/100|yes|—|2/0/2/1/0/0|0/0|—|0|187/277|4/1/0|11.7|7.2|0s (2 scrapper)|
|beam|1|ACE|9007|win|31.7|6.2|10.1|14/4.8/0|10.9|—|2/1.6|3.8/37.9/87.1/81.4|100/85.4/92.7|yes|—|2/0/1/1/0/0|0/0|—|0|203/384|4/1/0|10.9|7.7|0s (2 scrapper)|
|beam|1|AVERAGE|718|win|44.6|6.5|10.7|11.9/9.7/0|11.6|—|2/1.5|2.7/47/91.4/83.3|100/100/100|yes|yes|2/0/1/0/0/0|0/0|—|0|125/168|0/0/0|11.6|14.7|0s (2 scrapper)|
|beam|1|AVERAGE|1501|win|62.1|16|22.6|27.6/1.3/0|16.9|—|2/1.7|6.8/36.7/62.8/62.8|100/32.5/66.2|yes|yes|2/0/1/1/0/0|0/1|—|0|256/247|0/0/0|14|12.2|0s (2 scrapper)|
|beam|1|AVERAGE|9007|win|64.4|16.5|21.1|21.3/8.3/0|17.3|—|2/1.8|6.5/38.2/72.7/69|100/61.1/80.6|yes|yes|2/0/1/0/0/0|0/0|—|0|132/123|0/0/0|13.4|12.6|0s (2 scrapper)|
|opportunist|2|ACE|718|win|54.8|4|8.4|15.5/5.2/5|10.5|5|3/2.2|49.3/94.2/244.4/180.8|100/2.8/39.2|yes|—|0/0/3/0/0/0|0/0|39.5|0|3836/4204|16/6/0|6.5/5.5|7.8|0s (1 demon, 2 scrapper), 26.6s (1 demon, 2 scrapper)|
|opportunist|2|ACE|1501|win|79.1|4.2|7.4|16.9/5.9/4.2|9.5|4.2|3/2.1|31.1/127.4/226/136.5|100/13.6/46|yes|—|3/0/3/0/0/0|0/0|48.8|0|3798/2880|16/7/0|6.8/5.4|6.5|0s (2 demon, 1 scrapper), 50s (1 demon, 2 scrapper)|
|opportunist|2|ACE|9007|win|7.1|3.9|—|3.9/2.5/0|6.4|—|3/3|0/0/135.5/25.4|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|4/0/0|6.4|0.6|0s (2 demon, 1 scrapper)|
|opportunist|2|AVERAGE|718|lost|75.9|4.4|9.1|12.4/5.8/5|10.9|5|3/2.3|26.1/125.6/322.4/76.6|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|1878/1484|0/0/0|7.4/5.9|7.5|0s (1 demon, 2 scrapper), 68.3s (1 demon, 2 scrapper)|
|opportunist|2|AVERAGE|1501|lost|20.2|4.7|9.8|5.7/3/0|7.7|—|3/3|38.5/198.7/266.9/86|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|7.7|3.5|0s (2 demon, 1 scrapper)|
|opportunist|2|AVERAGE|9007|win|8.2|4.3|—|4.3/3/0|7.3|—|3/3|0/0/131.7/22|100/100/100|yes|yes|0/0/0/0/0/0|0/0|—|0|0/0|0/0/0|7.3|0.9|0s (2 demon, 1 scrapper)|
|sealed|2|ACE|718|win|64.1|4|6.5|15.6/5.2/5|10.5|5|3/2|16.8/108.6/248/146|100/61.8/76.1|yes|—|1/0/3/1/0/0|0/0|49.8|0|3715/3476|16/6/0|6.5/5.5|10.4|0s (1 demon, 2 scrapper), 32s (1 demon, 2 scrapper)|
|sealed|2|ACE|1501|win|62.8|4.2|6.7|14.5/5.2/5|10.4|5|3/2.2|44/89.8/245.6/168.2|95.2/0/35.7|yes|—|2/0/2/0/0/0|0/0|3.8|0|3659/3497|16/6/0|6.8/5.3|6.3|0s (2 demon, 1 scrapper), 33.9s (1 demon, 2 scrapper)|
|sealed|2|ACE|9007|win|63.8|3.9|6.4|14.6/5.1/5|10.5|5|3/2|40.4/124.1/239.7/169.2|100/11.4/44.6|yes|—|1/0/1/0/0/0|0/0|48.5|0|4837/4547|16/5/0|6.4/5.5|6.2|0s (2 demon, 1 scrapper), 39.8s (2 demon, 1 scrapper)|
|sealed|2|AVERAGE|718|lost|40.2|4.4|7.4|4.6/3/0|7.4|—|3/3|32.8/149.2/262.6/41.8|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|0/0|0/0/0|7.4|6.3|0s (1 demon, 2 scrapper)|
|sealed|2|AVERAGE|1501|lost|58.4|4.7|7.7|6/3/0|7.7|—|3/3|27.7/164.4/258.9/26.7|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|7.7|6.8|0s (2 demon, 1 scrapper)|
|sealed|2|AVERAGE|9007|lost|34.3|4.3|7.3|6.9/3.5/0|7.3|—|3/2.3|40.2/153.9/307.7/96.2|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|1283/2243|0/0/0|7.3|10|0s (2 demon, 1 scrapper)|
|fieldClaim|1|ACE|718|win|30.4|6.1|10|6.1/9.8/0|10.8|—|1/1|2/39.4/74.9/61.1|100/97/98.5|yes|—|1/0/0/0/0/0|0/0|—|0|0/0|4/0/0|10.8|10.4|0s (1 scrapper)|
|fieldClaim|1|ACE|1501|win|25.2|6.3|10.2|6.3/4.7/0|11.1|—|1/1|0/11.9/76.2/64.3|100/100/100|yes|—|1/0/0/0/0/0|0/0|—|0|0/0|4/0/0|11.1|8.8|0s (1 scrapper)|
|fieldClaim|1|ACE|9007|win|18.9|6|9.9|6/4.8/0|10.7|—|1/1|0/0/82.3/69.7|100/100/100|yes|—|0/0/1/0/0/0|0/0|—|0|0/0|4/0/0|10.7|6.3|0s (1 scrapper)|
|fieldClaim|1|AVERAGE|718|win|37.1|6.8|11|8.1/12.7/0|11.9|—|1/1|1.6/63/58.1/51.7|100/100/100|yes|yes|1/0/1/1/0/0|0/0|—|0|0/0|0/0/0|11.9|7|0s (1 scrapper)|
|fieldClaim|1|AVERAGE|1501|win|25|7.3|11.5|7.3/5.2/0|12.4|—|1/1|2.4/33.6/86.5/84.1|100/77.1/88.6|yes|yes|1/0/0/0/0/0|0/0|—|0|0/0|0/0/0|12.4|12.2|0s (1 scrapper)|
|fieldClaim|1|AVERAGE|9007|win|27.6|6.6|10.9|6.6/5.2/0|11.8|—|1/1|4.3/63.1/69.6/65.3|100/77.8/88.9|yes|yes|1/0/0/0/0/0|0/0|—|0|0/0|0/0/0|11.8|7.7|0s (1 scrapper)|
|veilWarrant|2|ACE|718|win|42.1|8.2|12.1|7.2/8/9.8|12.3|5|3/2|2.9/82.7/242.3/142.5|100/87.1/92|yes|—|1/0/1/0/0/2|0/0|0|0|33150/47245|16/0/0|7.3/7.3|10.8|4.8s (3 scrapper), 32.5s (1 demon, 2 scrapper)|
|veilWarrant|2|ACE|1501|win|36.1|8.2|12.1|4.3/9.8/9.8|12.1|5|3/1.9|18.3/64.8/229.5/171.3|100/91.9/94.9|yes|—|0/0/1/0/0/2|0/0|0|0|33275/55330|16/0/0|7.3/6.6|5.8|4.8s (3 scrapper), 27.5s (1 demon, 2 scrapper)|
|veilWarrant|2|ACE|9007|win|41.1|8.2|12.1|5.7/8.2/9.8|12.1|5|3/1.9|7.3/65.7/249.6/167.9|100/95.3/97.1|yes|—|0/0/0/0/0/2|0/0|15.5|0|33370/48715|16/0/0|7.3/6.5|8.8|4.8s (3 scrapper), 30.6s (1 demon, 2 scrapper)|
|veilWarrant|2|AVERAGE|718|lost|109.7|9.6|13.3|19.4/9.1/4.8|13.7|0|4/2.2|14.8/79.3/282.7/59.1|0/0/0|no|yes|5/0/1/0/0/0|0/0|—|—|1431/783|0/0/0|8.9/10.3|15.6|4.8s (3 scrapper), 92.7s (1 demon, 2 scrapper)|
|veilWarrant|2|AVERAGE|1501|lost|84.1|9.6|13.7|6.1/4.1/4.8|13.7|—|3/2.6|19.3/115.6/261.2/30.7|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|367/262|0/0/0|8.9|11.2|4.8s (3 scrapper)|
|veilWarrant|2|AVERAGE|9007|lost|60.6|9.6|13.7|6.4/4.1/4.8|13.7|—|3/2.5|26.7/89.1/274.1/46.5|0/0/0|no|yes|2/0/1/0/0/0|0/0|—|—|517/512|0/0/0|8.9|11.3|4.8s (3 scrapper)|
|deckWarrant|3|ACE|718|win|65.2|0.5|6.7|18.8/9.2/10|12.7|5/5|3/2.1|26.7/54.3/284.4/166.6|100/43.7/66.1|yes|—|0/0/3/0/0/2|0/3|0|0|79610/73279|32/4/0|6.7/6.5/5.9|8.9|0s (3 scrapper), 27.9s (3 scrapper), 51.9s (1 lancer, 2 scrapper)|
|deckWarrant|3|ACE|1501|win|84.3|0.5|6.2|14.3/13.2/10|10.8|5/5|3/2.1|27/47/224.2/122.4|100/9.3/45.3|yes|—|2/0/3/0/0/2|0/3|22.3|0|80664/57412|32/6/0|6.7/3.6/5.8|14.6|0s (3 scrapper), 31.4s (3 scrapper), 66.6s (1 lancer, 2 scrapper)|
|deckWarrant|3|ACE|9007|win|66.6|0.5|6.7|11.7/16.9/10|10.8|5/5|3/2.1|18/48.6/282/163.1|100/73.5/84|yes|—|1/0/6/0/0/2|0/3|20.8|0|80246/72294|32/7/0|6.7/4.9/5.8|6.3|0s (3 scrapper), 25.4s (3 scrapper), 50.7s (1 lancer, 2 scrapper)|
|deckWarrant|3|AVERAGE|718|lost|91.3|0.7|8|8.5/18.9/0|8|0|4/2.4|44.7/43.4/424/65.7|0/0/0|no|yes|6/0/3/0/0/0|0/0|—|—|2991/1966|0/0/0|7.5/12.3|15.4|0s (3 scrapper), 65.1s (3 scrapper)|
|deckWarrant|3|AVERAGE|1501|lost|118.4|0.7|7.1|26.6/7.9/5|11.9|0/5|4/2.1|29.4/42.1/407/69.4|0/0/0|no|yes|8/0/1/0/0/0|0/4|—|—|7460/3781|0/0/0|7.5/9.8/6.9|14.6|0s (3 scrapper), 69.3s (3 scrapper), 105.5s (1 lancer, 2 scrapper)|
|deckWarrant|3|AVERAGE|9007|lost|57.8|0.7|8|3.1/14.4/5|12.6|5|3/2.3|46.7/64.4/404/84.1|0/0/0|no|yes|2/0/1/0/0/0|0/0|—|—|2909/3021|0/0/0|7.5/7.6|14.3|0s (3 scrapper), 47.1s (3 scrapper)|
|oldPlan1|2|ACE|718|win|9.4|0|5.5|0/5.5/0|5.5|—|2/1.8|12.8/146.8/306.4/287.2|100/97.8/98.6|yes|—|0/0/0/0/0/1|0/0|—|0|27319/174377|4/1/0|5.5|1.7|0s (1 demon, 1 scrapper)|
|oldPlan1|2|ACE|1501|win|20.6|0|6.3|0/11.7/5|10.4|5|2/1.1|11.6/84.4/206.6/186.3|100/92.4/95.3|yes|—|0/0/1/0/0/1|0/0|0|0|28508/82966|8/0/0|6.3/5.4|1.3|0s (1 scrapper), 12.8s (1 demon, 1 scrapper)|
|oldPlan1|2|ACE|9007|win|22|0|6.4|0.9/11.8/5|10.4|5|2/1.1|2.7/92.7/185.5/158.2|100/91/94.4|yes|—|0/0/1/0/0/1|0/0|—|0|28743/78390|8/1/0|6.4/5.4|1.3|0s (1 scrapper), 12.9s (1 demon, 1 scrapper)|
|oldPlan1|2|AVERAGE|718|win|39|0|6|0/6/23.3|23.3|—|2/0.6|7.7/76.9/141.4/86.1|100/86.4/91.5|yes|yes|0/0/2/0/0/0|0/0|—|23.3|28625/44001|0/0/0|6|5.2|0s (1 demon, 1 scrapper)|
|oldPlan1|2|AVERAGE|1501|win|34|0|7|1.9/11.8/0|7|0|3/2.1|10.6/74.1/284.1/68.8|100/64.1/77.5|yes|yes|1/0/0/0/0/2|0/0|—|0|28319/49975|0/0/0|7/8.8|7.6|0s (1 scrapper), 15s (1 demon, 1 scrapper)|
|oldPlan1|2|AVERAGE|9007|win|43.7|0|7|2.7/11.8/0|7|0|3/2.3|23.3/108.4/322.5/74.1|100/12.2/45.1|yes|yes|1/0/1/0/0/2|0/0|—|0|28319/38867|0/0/0|7/8.5|7.2|0s (1 scrapper), 15s (1 demon, 1 scrapper)|
|oldPlan2|2|ACE|718|win|47.4|0|6.3|8.6/15.8/0|6.3|0/0|3/1.8|17.7/86/241.6/175.8|100/69.9/81.2|yes|—|1/0/1/0/0/1|0/0|30.3|0|30710/38846|16/4/0|6.3/7.4/7.8|6.1|0s (2 scrapper), 15s (2 scrapper), 30s (1 demon, 1 scrapper)|
|oldPlan2|2|ACE|1501|win|47.1|0|5.9|7.7/16.7/0|6.3|0/0|3/1.7|11.5/90.4/247/151.5|100/83.8/89.9|yes|—|0/0/4/1/0/1|0/0|—|0|30539/38889|16/4/0|6.3/7.1/7.4|5.7|0s (2 scrapper), 15s (2 scrapper), 30s (1 demon, 1 scrapper)|
|oldPlan2|2|ACE|9007|win|52.9|0|6.3|7.6/17.4/0|6.7|0/0|3/1.9|5.7/124.8/208.8/141.8|100/91.3/94.6|yes|—|1/0/3/0/0/1|0/0|31.9|0|30882/35038|16/4/0|6.3/9.8/9.1|6.1|0s (2 scrapper), 18s (2 scrapper), 34.3s (1 demon, 1 scrapper)|
|oldPlan2|2|AVERAGE|718|lost|95.2|0|7|2.7/11.2/0|7|0/0|4/2.6|13.2/112.9/331/60.5|0/0/0|no|yes|4/0/2/0/0/0|0/0|—|—|1294/816|0/0/0|7/14.5/9.3|11.1|0s (2 scrapper), 34.1s (2 scrapper), 83.4s (1 demon, 1 scrapper)|
|oldPlan2|2|AVERAGE|1501|lost|85.2|0|6.6|1.1/11.3/0|7|0/0|4/2.6|14.8/126.8/312.2/46.5|0/0/0|no|yes|3/0/2/0/0/0|0/0|—|—|1013/714|0/0/0|7/18.3/7.5|11.5|0s (2 scrapper), 31s (2 scrapper), 74.7s (1 demon, 1 scrapper)|
|oldPlan2|2|AVERAGE|9007|win|87.8|0|7|5/9/0|7|0/0|4/2.7|17.8/110.6/338.1/75.1|17.1/0/6.4|yes|yes|3/0/3/0/0/3|0/0|—|0|30129/20578|0/0/0|7/14.3/9.7|9.6|0s (2 scrapper), 31.9s (2 scrapper), 66.9s (1 demon, 1 scrapper)|

</details>
