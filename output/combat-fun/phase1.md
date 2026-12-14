# Career combat · Phase 1

**81 scenes, 486 fights and 243 early retreats.** This is a fixed-step baseline for design review. No gameplay changes were made.

ACE won 177 of 243 fights. In 47 scenes ACE won all three seeds. Only **bounty3, hyper2, shakedown and relay** also finished every seed in the requested health band. No scene passed every target. AVERAGE won 43 of 114 tier I fights excluding optional home defenses, and escaped 230 of 243 times across the full panel. Every failed retreat was at Shardbelt or the Crucible.

These counts weight each fixture equally. A rare hostile capital patrol counts as often as an ordinary warrant. They describe the test panel, not the odds of dying during a career. The three seeds screen for problems and cannot establish a nine-in-ten win probability.

[Inventory](#inventory-and-triggers) · [Diagnosis by scene](#diagnosis-and-proposed-experiments) · [Scorecard](#scorecard) · [Combat, income and individual seeds](#combat-and-economy)

## What hurts most

Ranked by exposure during progression, severity of the consequence and availability of a way out. Each item names the first experiment to consider.

1. **The starter ship meets sustained raids while working.** Across beam extraction, field contract pressure and rich wreck salvage, both pilots lost all 18 fights. Even the early escape failed twice on the beam. Tier I hyperdrive interceptions produced zero ACE wins, although all early retreats worked. In `careerDanger.js`, raid groups grow at .30 danger while equipment stays tier I until .45. Shardbelt and Mourning Line fall in that interval. First test fewer reserves on low-tier work and a clear route back to open space.
2. **The prologue punishes bringing help.** The rescue takes at least 201 seconds for ACE, with two timeouts. Asking Paul along for the recorder adds seven opponents. AVERAGE wins go from 3/3 to 0/3. Fighting the Redwake patrol kills both pilots in every opening group. First test smaller rescue and recorder rosters and a visible opportunity to break contact after detection.
3. **The dispute can misidentify the other side.** Five of six runs forfeit payment. Follow-up traces show all five triggering hits landed on Gannet Recovery, the opposing claimant, after surrender. In `distressEvents.onDistressActorHit` the exemption tests the ship's current hostility. It disappears when Gannet surrenders. Check the original side assignment and distinguish a shot already in flight from deliberate fire after surrender. This is separate from the caller collision on the reactor job.
4. **There is little breathing room between groups, yet long stretches without a shot.** Only 10 of 203 observed ACE gaps fall between four and fifteen seconds. 142 are zero. The five-second warning in `careerWaves.js` can run while a previous opponent is still active. New ships then have to close from roughly 1,500–2,000 units. The median ACE fight spends 41.6% without a hostile in view and gun range. Only five ACE runs beat 20%. Mean time lost per fight is 16.7 seconds closing, 11.2 searching and 2.1 waiting. Try a visible crossing approach timed to the last opponent's exit. Adding a fixed delay alone would increase dead time.
5. **The chapter-one objectives need different kinds of feedback.** Kestrel's fleet kills every pilot who stays, yet all three early escapes succeed. The courier can be stopped, at 4–25% remaining health. Paul dies permanently in one ACE run, while another leaves almost 46 seconds to wait after danger has passed. Prioritize a clear escape cue, an opening for the second engine and an early end to a safe retreat.
6. **A paid job can still have an armed opponent.** Ten wins across three named contracts leave an escort active. The eleventh case, Cinder's port defense on 1501, is a responder turned hostile by AVERAGE friendly fire. Only three ACE wins take over three seconds from the last active threat to clearance. By contrast, 75 of 105 wins with a recorded kill exceed three seconds from that kill. Surrender, pursuit, boarding and timed objectives explain why those clocks diverge. Start with the named escort release and Paul's timer.
7. **Raw idle flags overstate navigation trouble.** 215 of 243 ACE runs include a firing pause longer than ten seconds. Just four include an opponent stationary that long, three at Kestrel's blockade. A warning, a long approach, a fixed tug and a pilot trapped in terrain require different responses. Check the entry line and target assignments first. Fourteen scenes show just one hull type in every observed multi-group ACE run, including the rescue. Give a second pilot a distinct job before adding bodies.

### Reading the targets

|Measure|Pass rule|
|---|---|
|ACE wins and finish|At least 90% observed wins. Every combined finish from 30 through 75% of maximum hull plus shield. Hull and shield percentages are also reported separately.|
|AVERAGE|At least one win on easier tier I jobs. The table flags every tier I row for review. Win counts above I are descriptive. All three separate early retreats must succeed regardless of tier.|
|Opening|First sight within 10 seconds and first shot at the player within 20 seconds.|
|Pacing|Under 20% dead time, at most 15 seconds continuously, 4–15 seconds between groups, total 40–150 seconds. Port raids, Kestrel and the courier have no upper duration limit.|
|Hostiles|No firing or movement gap over 10 seconds, no active stragglers and at least two distinct roles in a multi-group fight.|
|End|At most three seconds after the last kill. No grade without a win and a kill. The extra clear clock identifies time after the last threat.|

The tables retain zero-income failures and optional assaults. For example, ACE's mean combat income on the three sweep tiers is 9,799, 35,120 and 68,699 cr/min, compared with 169 on the failed salvage defenses. These figures exclude travel, repairs, resale and job work after the fight. A lucrative short named job can have a poor ending even if its income looks attractive.

## What was measured

This is a career simulation audit of commit `7b853cb7`. All proposed changes below are untested. The runtime, saves, assets and balance data are unchanged.

Run from the root with Node 24, pinned dependencies installed and the project models available.

```sh
node --import ./tests/helpers/offline-imports.mjs tools/playtest/probes/career-fun.mjs
```

If the checkout lacks the model library, temporarily link the full checkout’s `authoring/models` directory at the same path here, then remove the link after the run. The probe writes one record per fight to `output/combat-fun/runs.jsonl` and regenerates the scorecard in `output/combat-fun/runs.md`. This reviewed file keeps its narrative when the probe runs again. For a smaller panel, prefix the command with e.g. `SCENES=ash,paul,courier SEEDS=718`. This writes separate sample files. Use `RESUME=1` only with an unchanged build and selection after an interruption.

- Seeds 718, 1501 and 9007 each get an ACE fight, an AVERAGE fight and a separate AVERAGE retreat. The same seed starts both pilots. Three wins pass the observed 90% threshold. Even three wins cannot establish a 90% population win rate. The tables apply the “some wins” screen to every tier I row so that the reader can identify exceptions such as picking a fight with the home fleet.
- The probe uses `tests/helpers/crew.mjs` to run a real career session without graphics, audio, autosaving, hired crew or unrelated traffic. One `updateSimulation(1/60)` per tick. The probe polls the prologue campaign every step, so quest changes are detected without the usual radio polling delay. Pending route graphs finish before the next step to remove machine-dependent slice timing. No Arena statistics, forced kills, scripted hits during combat or healing. Collision, wear, aim assist, surrender, boarding, bounties, reserves and allied ships run in the game. The two provoked patrol fixtures start just over the real warning threshold and convoy raids start with a one-point hit.
- Tier I uses stock Hestia. II and III use Mercury and Artemis with common matching-tier pulse guns, swarm launchers, reactor and shield booster, plus a capacitor and tracking turret where sockets allow. All forward guns are selected. Chapter one uses the fitted Mercury throughout as a post-prologue reference. The three guard scenes deliberately test what a local ship can survive at hostile standing. They are optional deterrents.
- ACE uses the game's half-damage setting, relative velocity lead, full tracking gain, locked missiles, boosted lateral breaks 0.25 seconds after missile, barrage or lance cues, and a short search for reachable cover below 30% shield. No cover is assumed in open space. AVERAGE uses ordinary damage, partial lead, angular error and slower tracking, without missiles or tactical evasion. Both use the normal flight controls, steer around immediate obstacles, approach disabled marks and attempt a stopping shot on a fleeing prize. The pilot can turn toward the simulation bearing of a hidden contact. It does not model a human recognizing allies in the firing line or deliberately staying dark. This is optimistic for human search. Cover routing and escort protection are simple and can underperform a human.
- A retreat starts two seconds after the first threat. The pilot steers toward a distant local port on the side away from the contact, retries the drive and burns under normal collision rules. Success requires separating by more than 2,600 units from every threat, entering hyperdrive without a following ship, docking alive or shaking all active opponents. A 45-second limit catches failure to get clear. This tests one early route per seed. A failed route does not prove that all exits are blocked. A passed route does not guarantee safe arrival at the next port.
- The clock starts on arrival or accepting the combat branch. A pursuit fixture starts at the intercept or patrol spawn, excluding the calendar wait for its roll. Timed setup, entry retries, inter-wave warning and unavoidable objective holds count. Travel to the beacon and quiet choices do not. For a reactor, repair, container or debris job, victory means the fight has cleared and work can resume. Later transfers, navigation and payment are excluded. Other calls use the actual event result. A bounty needs settlement, a patrol or nest needs clearance and a raid ends on release. A trader must survive. The fleet objective is to get clear or survive extraction. Paul's death and a courier jump count as objective losses even though the story continues. Timeout is 210 seconds, 300 for chapter one and port raids, 155 for deterrent fleets. A live timeout is a survival and a failed win.
- Sight means a targetable hostile inside radar range with a clear line and within about 49° of the nose. This is a geometric and sensor proxy, with weather and terrain, without cockpit pixels. The first shot must be directed at the player. A ship firing at Paul can be active before the pilot takes fire. Dead time is the union of ticks without any such contact inside fitted forward-gun range. Search means nobody in view, approach means visible but out of range, wait means no active threat yet or between groups, including a final objective hold. The longest interval crosses category boundaries. A missile shot can occur during gun-range dead time.
- A group gap measures time with **zero** opponents before the next arrival. Arrival here means the first active tick, so a former ally turning hostile or the return of a lost mark can also register. Overlap scores zero. The appendix also gives the arrival clock for each group. Physical bay launches appear there but do not count as separate scripted waves. Roles use distinct observed hull types as a conservative measure. Skill or a different callsign alone earns no credit. Missing later waves in a lost run do not establish role variety.
- Idle counts distinct active enemies with any firing gap over 10 seconds, including their approach, searches and negotiated holds. Still counts those moving no more than half a unit for over 10 seconds. These are literal flags, not proof of a navigation bug. Terrain counts player corrections and hostile collision timestamps, merging consecutive contacts within 0.25 seconds. Near misses are player-targeted projectiles seen in the forward cone on a close pass within 25 units that recede without a direct hit. Beams, peripheral passes and other targets are excluded.
- Left counts still-active opponents at a win or timeout. Fled includes running surrenders. Ordered counts escorts told to leave after a mark falls. These escorts hold fire and have a five-second exit timer. A non-hostile prize is not a straggler. Kill→end is the literal time from the last destroyed opponent to a win, even if the remaining opponents later surrendered. A fight with only captures has no kill clock. Clear→end starts when the last active threat ceased to fight. Compare the two before changing a victory timer.
- Board fixtures pin the mark by tier and a local rank-zero clean-flight quote using the runtime reward and plan premium plus the published local intercept formula. No private commission, cargo forfeiture, relief or escrow profit. Other payouts use actual credit changes, including captures and tips. No value is assigned to later loot. Rates cover combat time only. Optional branches are deliberately selected, so these rows cannot estimate how often a career encounters them.

## Inventory and triggers

Source names are relative to `src/game/`. A number on a scene ID is the tier. Variants on the same row share a combat path. Station, route, caller and paint choices are recorded here even when only one representative is flown.

### Contracts, gates and local traffic

|Panel|Source and trigger|Variants and resolution|
|---|---|---|
|bounty1–3, sweep1–3| `missions.js` generates public, guild and friendly faction work. `game.js` drops a lane job at mid-leg or starts a hideout job on entry. `careerWaves.js` stages it.|Public and members-only marks use the last group. A captured or destroyed mark ends the bounty and surviving escorts withdraw. A faction sweep requires every slot. Ordinary 600–1,000 cr patrol reports in `completeSiteWork` have no guaranteed combat.|
|oldPlan1, oldPlan2| `warrantPlan.js`, `careerWaves.tickBattle`. Accepted older jobs keep their saved version.|Legacy scouts vary with mark, tier and quick roll. V2 adds an opening. Both keep the ten-second single-survivor rule. These are compatibility controls.|
|nest1–3| `frontier.js` places a band after 30–45 minutes per sector outside Helios Verge. `game.updateNest` checks within 1,100 of its gate.|Wild and posted bands share the mask and guard fight. The probe takes the warrant. Three, five or eight guards plus leader. Survivors persist. An unopposed band can relocate after an hour. Old unplanned nests use fixed gate offsets.|
|port1–3| `careerWaves.checkPortRaid` checks quiet approaches outside Helios Verge, danger ≥.30, within docking radius +1,500 after a 30–45 minute clock.|Cinderfall, Shepherd and Cinder. Two local responders, all slots required. Participation pays 2,500 cr plus normal earnings. This is an ambient defense, without board acceptance.|
|All new plans| `warrantPlan.warrantPlan` v3 and `careerWaves.tickBattle`, `reserveEntry`, `formation`.|I has 2+2, II 3+3, III 3+3+3. One survivor or a 30-second gate starts a five-second warning subject to the four-active cap. A blocked group retries. After ten seconds it tries wider bearings and after twenty it may use cover. Scout loot is suppressed.|
|belt, graveyard, rings| `missions.combatSite`, `game.updateBountySpawns`, `fieldCollision.js`.|Shardbelt, Mourning Line and Pale Rings stand for fields, wrecks and rings. Extra registry draws also use Foundry Lanes, Redwake Belt and Acheron Belt. Other systems reuse field geometry. The ten named marker layouts in `missions.HIDEOUT_MARKERS` are Blind Vault, Black Mare, Demolition Pocket, Hammer Scar, Breaker Ribs, Cold Shelf, Bastion Break, Keytail Intercept, the Veil and Petrel Plumes.|
|crucible, drydock, minefield| `game.updateBountySpawns` and `locations/crucibleFlight.js`, `drydock.js`, `minefield.js`.|Coppercut shaft with moving machinery, the dedicated Keelworks local berth draw with cranes, shadows and floodlights, and Wardline's surveyed lanes with shooting, contact and chain detonations. Wardline patrols also follow a local sweep.|
|thunderhead, deckWarrant, veil, veilWarrant| `locations/thunderheadWeather.js`, `locations/veil.js`, `game.updateDynamicEncounters`, `missions.js`.|Thunderhead uses cloud shoulders, concealment, lifts, lightning and radar outages. Sidereal can roll a dark lane pirate or a peaceful smuggler in gas. Its dust, short radar horizon and ion curtains also affect the local warrant. Both the ambient and warrant branches are flown.|
|mourning-ledger, foundry-audit, quiet-signal, cinder-crown| `localContracts.js`, `missions.pinWarrant`, `game.updateBountySpawns`. Second stage of the respective chain.|Vigil-Actual at Mourning Line, Ledger Ghost at Foundry Lanes, The Pale Listener at Pale Rings and Ash Crown at Redwake Belt. These use the old named spawn, with a close escort for rank ≥1 or reward above 6,500. Completion is on the mark.|
|driftglass| `exploration.js`, collect Kestrel Nine's logs, then fight for the manifest or hit the salvagers.|Sera and Vale at close range. Sharing is peaceful. Victory unlocks the full salvage, including equipment. Separate from chapter one's Kestrel.|

### Ambushes, allegiance and capitals

|Panel|Source and trigger|Variants and resolution|
|---|---|---|
|raid1–3, shakedown, gold| `game.updateDynamicEncounters`, `careerDanger.ambientEncounterCutoffs`, `shipAI.tryEmergentMug`.|The zone, police, signature and recent gold sale affect the roll. Raid bands change at .30 and .65. Direct attack, deferred demand at 260, and gold hunters are flown separately. A first hit can scare pirates off. Payment, empty opportunities and stand-downs cancel reserves.|
|sealed, fieldClaim| `game.missionEncounterPressure`, `updateDynamicEncounters`.|Sealed delivery, transport, bright or dark smuggling, a staked mining seam and a salvage contract have different exposure weights. Combat opens on the same immediate group. The fixtures condition on the raid and use sealed cargo or a wreck-field start.|
|beam, opportunist| `game.updateDynamicEncounters`. A running extraction beam in a field, extraction in the last six seconds or at least 400 cr of cargo under weak policing.|The group demands part of the hold immediately or walks away empty. The beam has its own retry clock. These differ from the deferred hail above.|
|hyper1–3, gate| `game.toggleHyperdrive`, `spawnHyperdriveIntercept`, `finishGalaxyJump`, `spawnJumpPointPirates`.|A local intercept interrupts 40–75% along a leg, uses equipment tier, fighter-only groups and a 70% demand roll, including recent-work dialogue. An intersystem arrival rolls route risk, cargo and exposure, uses raid bands and can draw capitals. The gate fixture carries cargo. `combatTravel.js` separately allows existing close pursuers to follow a visible escape and imposes 12 seconds of drive recovery.|
|claim, salvage| `game.triggerClaimDispute` and `triggerSalvageAmbush`.|After two units a rival miner can contest a staked seam. A wreck rolls after four seconds of beaming. The value remaining drives the chance and opening escorts. Holding recovered goods adds a demand. The probe conditions on a successful node roll and a rich wreck.|
|trader| `game.updateDynamicEncounters` trader branch and `tryRescueGratitude`.|A lone pirate targets a generated or scheduled civilian. The pilot intervenes. A timely rescue after actual damage can earn thanks.|
|security, relay| `game.damageShip`, `alertPatrols`, `updatePatrolInspection`, `storyRuntime.tickRelay`.|Unauthorized fire beyond the warning threshold, witnesses, hostile standing or attacking the Meridian inspection can start combat. The buoy pauses at ten seconds for two Mercury patrol ships. Compliance, flying dark behind the gate, an inspection refusal, fines and the patrol's NPC smuggler arrest do not by themselves script a firefight.|
|backup, hunters, rival| `careerMemory.scheduleMemoryArrival`, `tickMemory`, `spawnPatrol`, `spawnRival`.|An allied jurisdiction sends two fighters after 20 seconds, once per fight and 300 seconds apart, except during an engaged warrant. A hostile jurisdiction rolls 10–40% for a pair after 30–60 seconds. A remembered veteran or ace can return from jump two, 600 seconds apart, or appear on a sector warrant. The third meeting brings an escort. A mobile rival can escape five seconds after half-hull damage.|
|drover, caravan| `corvetteMounts.convoyVariant`, `game.spawnShip`, `damageShip`, `marchTraffic.js`.|Piracy against independent Njord traffic (15%, one or two escorts) or Brigid (5% from band II, two or three escorts, possible Njord tow and repair drones). Scheduled sailings reuse the capitals. Brigid's convoy response waits for half shield. Engine loss permits boarding.|
|ironjaw, barge, rookery| `game.stageRaid`, `addRaidCorvette`, `spawnCareerRaider`, `bargeLaunchers.js`.|Band II+ has a separate 15% corvette draw. Red Njord or, one third of the time, the Barrage accompanies the fighters. In band III a 5% Red Brigid roll replaces the ordinary lead and reserve path. Its hangar supplies the screen.|
|siege, picket, skidbladnir| `game.leagueTrafficOptions`, `spawnShip`, `siegeLance.js`, `corvetteMounts.js` and carrier flight logic.|Hostile League Heimdall with lance, Concord Tacita with lock jamming, each with two escorts, or League Skidbladnir with hangar fighters. Cold patrol, scramble, recovery and survivors use the live carrier AI.|
|rookGuard, gateGuard, homeGuard| `game.updateCapitalTraffic` and `spawnCapitalShip` on a hostile approach.|Rookhaven's Last Beacon frigate, Gatehouse Twelve's Still Horizon cruiser, and Meridian Prime's Iron Covenant battleship, Quiet Promise carrier and Morning Watch frigate. These are local defenses, not contracts.|

### Calls and story

`distressEvents.js` schedules optional signals after 120–240 flight seconds and then 150–210 seconds, including mid-leg diversions. Passing is free. The first listed setup is flown unless noted. `distressData.js` holds both setups and `distressWaves.js` gives each fighting side its own regional group clocks and four-ship cap. Old saves without a force keep their authored actors. The panel uses new calls in Helios Verge. A voluntary attack on a neutral crew can also forfeit the event and enter ordinary crime combat.

|Panel|Trigger and variants|Combat objective|
|---|---|---|
|convoy|Help Lantern or Ash Gambit during a prefight.|Protect at least one ship through the last reserve. Lantern pays per survivor.|
|wreck|Pale Ledger brings attackers back after 14 seconds. Cold Harbor has no return attack.|Clear the returning raiders. The fixture starts with an empty manifest to isolate combat. Pod rescue remains optional.|
|trap, recorder|Expose Bright Mercy or Vela, or read the North Star or Calico recorder and hit its 20% trap roll.|Fight off every reserve. Reading a safe recorder yields market intelligence.|
|power, disabled|Tallow or Nettle reactor transfer, Orchard Star or Calder parts repair. A third of these jobs are interrupted four seconds in.|Survive the interruption and leave the caller able to resume. The full transfer requires twelve seconds alongside. Donation, crew and drone options are data or service branches.|
|debris, jettison|Join Hollow Tide or Sable, or agree to return Copper Wren or Ember cargo.|Escort raiders start five seconds after joining. Return raiders start after four. The storm clock, corridor and return handoff remain separate job requirements.|
|dispute|Back a side in Marrow vs Gannet or Blue Hour vs Rook Field.|Keep the selected crew alive against the opponent and pirate reserves. Negotiation avoids the fight.|
|skirmish, skirmish-red|Wayward or Swift Tern. Choose Concord or Red Talons.|Both sides get waves. Concord starts one ship short. Test both allegiances. A win changes standing and pays a regional bonus.|
|sighting|Chase the Copper Rose or Green River report.|The named mark flies in the final group. Credit requires a kill or capture. A distant mark or the route timer can end the opportunity.|
|No forced combat|Grey Petrel or Little Luck handoff.|Taking the contraband explicitly skips the interruption roll in `beginDistressWork`. Later sealed-cargo risk and inspections are covered above.|
|ash| `tutorialRuntime.js` and `tutorialCampaign.js`. Return toward Vesper after mining and refuse Ash Moth.|Rin assists. Ash Moth surrenders at 40% hull. Resolve the boarding lesson before the second Balor.|
|rescue, redwake|Reach Paul's cruiser distress call, then later enter the carrier hide sequence.|The checked-out rescue roster is **three groups of three Balors**. The patrol has 3+3 veteran Balors and Morrigans. The probe fights. Hiding dark inside the hangar for 20 seconds or letting the patrol pass also advances the story.|
|recorderRin, recorderPaul|Recover the black box with Rin, optionally inviting Paul.|The live roster is 3+2 with Rin, **4+4+4** with Paul. These are different from older briefing notes and from the optional route recorder.|
|kestrel| `storyRuntime.beginScene` near the Mourning Line flagship after Tamsin.|Kestrel's Artemis, two Morrigans, Red Brigid, two Njord conversions and two cutting tugs. Kestrel has a 35% hull floor. Get clear, jump or last 90 seconds. A tow advances the plot but counts as pilot loss.|
|paul| `storyRuntime.tickAmbush` beyond 5,500 from the wreck field on the return to Helix, `storyCampaign.ambush`.|Giving up the copy or refusing leads to 2+2+3. Paul joins after the first pair. His drive fails by the second pair's end or twelve seconds. Later attackers focus him until threatened. Protect him for 90 seconds and clear the raid. Death is permanent.|
|courier|After Mara, the replacement clerk and the relay tag, approach Breakwater Jump Point within 1,200.|A Njord, Heimdall and two Balors. The first attack starts a 25-second spool. Both engines down scuttles the courier. An escape records a vector. Recovering the key is subsequent loot work.|

## Diagnosis and proposed experiments

All comparisons below use ACE unless labeled otherwise. These are hypotheses for the next design pass. A missing shot can be a quick victory, and the same high dead-time score can mean a blind search, a deliberate intermission or a long closing run. The split in the second table distinguishes them.

### Contracts and locations

|Scenes|What stands out and likely cause|Change worth testing and expected result|
|---|---|---|
|bounty1, bounty2, bounty3|Seed 1501 suspends both lower jobs with health left. The other four finish quickly. A fleeing mark can leave via `careerWaves.leaveBattle`, and the site also suspends after ten seconds beyond 3,000 without a nearby pursuer. III wins all three but averages 52% out of view or range.|Log which exit fired and show the mark's escape vector and a stopping-shot prompt. Try a reliable intercept lane inside the site. Fewer abandoned chases should improve completion without weakening the mark.|
|sweep1, sweep2, sweep3|Nine wins, 33–44% dead time. The last pilot must be accounted for. V3's first two tiers often bring repeated Balors, with new pilots appearing before their predecessors leave.|Make a screening pilot cover a closing partner and cue the next run when the last one stands down. Retain the four-ship cap. Expect less circling and a recognizable change in tactics.|
|nest1, nest2, nest3|The nest guard slots in `warrantPlan` change from novice Balors to mixed veterans and Morrigans. I sometimes exceeds 150 seconds with 91–100% health left. III has a death and a 12% finish.|Try one fewer outer guard on I and stagger the last heavy guard on III. Keep the saved guard mask stable. This trims repetition at the bottom and reduces simultaneous heavy fire at the top.|
|port1, port2, port3|Nine wins with 78–100% health. Two responders engage while reinforcements are still beyond the pilot's guns. Roughly half the fight is dead time.|Have responders cover a separate approach and cue the pilot's intercept before the reinforcement turn. More pilot involvement should preserve the feeling of help. Avoid adding another group.|
|oldPlan1, oldPlan2|The saved quick roll and opening sizes vary. A short job can end before a second attack run. Replacing the plan would also change persisted slot identities.|Preserve rosters and price. Try an earlier bearing marker and a clearly signalled withdrawal on old saves. Limit compatibility changes to removing lost time or confusion.|
|belt, graveyard, rings|Two wins each at Shardbelt and Mourning Line, three at Pale Rings. Out-of-range and hidden time reaches 56% at the rings. No Shardbelt retreat succeeded from this approach.|Rank entry and escape bearings by a clear path through the field, then try the same seeds from the opposite side. A clear first turn should cut failed escapes without removing cover.|
|crucible|Entry at the shaft gives three first sightings around 11 seconds, 60% dead time, about four player terrain contacts per run and no successful retreat. The fixture shares the same position each time.|Try the shaft mouth as the warning point and display an exit through the next machinery cycle. Expect earlier contact and fewer forced braking turns. Check the retreat controller here before changing the rocks.|
|drydock|Two losses and one suspension. A crane or berth can split the pursuit from the target while the usual site and escape rules still apply. The pilot also commits time to cover.|Test a mark that returns over the lit work lane and a warning that follows the berth opening. Shorter blind pursuits could preserve the crane hazard.|
|minefield|Two wins and a suspension. The ordinary fleeing-mark logic runs in a constrained lane. No player terrain corrections on average does not exclude mine damage.|Try escape points on the surveyed lane and give the mark a visible turn before leaving. Keep the mine triggers. Expect fewer chases abandoned beyond the site.|
|thunderhead, deckWarrant|The ambient group can take 41 seconds to shoot despite a sighting near ten seconds. Cloud cover and radar loss can separate the first track from a usable shot. The warrant also needs the mark. On 1501 it takes 24.8 seconds after the last active threat to finish.|Prefer a shared clear shoulder for the initial crossing and show the last bearing through the first outage. Keep subsequent weather. Expect fewer long searches at the start.|
|veil, veilWarrant|The lone dark pirate lasts 10–16 seconds against ACE with no lasting damage. A full board group in the same gas needs repeated target acquisition. The sight proxy omits manual visual selection beyond a sensor track.|Let the lone pilot trail the ship to a lit gap before committing. Cue the board reserve at the edge of a visible lane. Aim for one readable opening pass and faster reacquisition.|
|mourning-ledger, foundry-audit|The unplanned named spawn checks live mission ships. On 1501 at Mourning Line the same hull arrives again at 114 seconds after 90 seconds empty. Foundry has an active ship left on one ACE win.|Persist the named mark's retreat for the visit and apply the planned escort release on completion. This should prevent a silent respawn or an unpaid cleanup fight.|
|quiet-signal, cinder-crown|ACE takes 12–22 seconds to settle the mark and leaves armed escorts on five of six wins. The older escort branch has no planned group withdrawal.|Give the escort an intercept role on approach, then issue the ordinary five-second breakoff at settlement. Expect a meaningful first pass and an unmistakable end.|
|driftglass|Sera and Vale are already within striking distance. Shots start in 1–3 seconds. Health at victory varies from 19% to 86%.|Cue the second salvager's flanking pass after the first approaches. Spread the opening damage while keeping the close confrontation and peaceful choice.|

### Raids and faction responses

|Scenes|What stands out and likely cause|Change worth testing and expected result|
|---|---|---|
|raid1, raid2, raid3|One win on I. Three each on II and III, but II leaves 86–92% health and III twice leaves under 22%. Raid band and hull draws vary separately from gear tier.|Cap the combined Morrigan count on I, assign one deliberate pursuer on II and separate the final III intercepts. Aim to reduce variance on either side of the fitted Mercury.|
|hyper1, hyper2, hyper3|Zero, three and one win respectively. On I a pair of Morrigans can follow the first pair and one remains at 210 seconds. Fitted II already ends inside the health band. All nine early retreats succeed.|Try one low-tier interceptor followed by a conditional wingmate, and a delayed heavy reserve on III. Keep II damage. Test a shorter closing distance after a missed demand to cut the quiet part of a forced interruption.|
|shakedown, gate|The deferred hail needs a close approach. At the gate two ACE runs end in about eight seconds without a shot back. A first hit can end a mug. Shakedown ends inside the health band.|Keep surrender as a valid fast win. Indicate the pirates' stand-down immediately and introduce an earlier warning on distant hails. This separates earned intimidation from time spent looking for the next ship.|
|gold, beam, opportunist|An exposed cargo pilot can meet a full group while working among rocks. Gold gets a reserve at 160.6 seconds on 9007 and four active ships remain at cutoff. Beam loses every fight while opportunist ends twice without a shot back. The local .30 raid boundary can already select three ships per group.|Use the value of the exposed load to gate the reserve. Keep the first demand visible until resolved and route reserves along a clear mining lane. This should reduce long low-value pursuits and make retreat legible.|
|sealed, fieldClaim|Cargo and work change the chance of a raid. The pressure branch still builds a whole local group. ACE wins all three sealed runs but loses every field run. A short delivery in a field can therefore have the same roster burden as a deliberate combat job.|Try a single pursuer and a conditional response if the player stays to fight. Preserve the exposure odds initially to isolate the effect on combat duration and survival.|
|claim, salvage|The claim rival barely dents ACE, yet all three early escapes fail in the belt. The rich wreck spawns two plus three and both pilots die every time. The reserve uses the site's raid band even though the opener scales with cargo.|Give the claimant a clear exit lane after one pass. Scale the wreck reserve to the first group and flag it before the pilot resumes beaming. Expect fewer forced losses while preserving the choice to defend valuable goods.|
|trader, security, relay|The lone trader attacker divides attention and the isolated patrol begins with warning damage already applied. Trader and security end in under 37 seconds with full ACE health. The buoy has two inspectors and takes 78–137 seconds, with every ACE finish in band.|Treat the first two as brief interventions. Give the threatened ship a visible escape course and keep a way out of the inspection. A visible goal can add urgency without extending a minor crime encounter.|
|backup, hunters, rival|Backup swings the fight after the 20-second check. The hunters finish in about 35 seconds. The returning rival has a five-second escape rule and can be gone in a single pass.|Announce backup's assigned target. Stagger the hunters' bearings and show the rival's escape commitment. Expect more decisions about whom to intercept, with the existing cooldowns intact.|

### Calls, convoys and capital ships

|Scenes|What stands out and likely cause|Change worth testing and expected result|
|---|---|---|
|convoy, recorder, sighting|All nine wins. The convoy shares incoming fire. Recorder ambushers and early sighting pilots are often identical novice hulls. Firing gaps include the approach of the final group.|Give one opponent a route across the caller or mark's flank. Use an audible bearing and a visible intercept path. This should make a rescue and a chase feel different even at the same group size.|
|wreck, trap|One win apiece. Pale Ledger's 14-second delay alone fails the sight target, and fire arrives around 24 seconds. Bright Mercy opens immediately and the only win leaves 14% health.|Bring the wreck warning forward while the pilot can still disengage. Try a single flanker after the decoy on the trap. Aim for a readable betrayal and time to turn before the first concentrated attack.|
|power, disabled, jettison|Each gives two wins plus a betrayal on 9007. One parts rescue takes 187 seconds. A trace on power shows contact with Tallow before the player fires. `distressEvents` forfeits the job for hitting the protected ship, including a ram. Power and return cargo have matching measured setups.|Test an approach with explicit avoidance around the stationary caller. Then test off-axis entries and a highlighted safe side of the caller. Expect fewer accidental forfeits and less time circling a stationary ally.|
|debris|Two wins with 10% and 0.5% combined health. The storm clock runs while groups enter from outside gun range. Both winners take 15 weapon hits.|Keep the storm and try one pursuing pair on the escape corridor with a clear end marker. Expect less attrition and less time pulling away from the rescue course.|
|dispute|Gannet is the opponent. On all three ACE runs and two AVERAGE runs, a hit after surrender makes the job count as a betrayal. The live hostility check in `onDistressActorHit` no longer identifies Gannet as the opposing claimant.|Check the identity saved at the side choice and the timing of the shot. Preserve penalties for hitting the crew the player backed. This would prevent a legitimate attack from retroactively costing the reward.|
|skirmish, skirmish-red|Both pilots win every fight on either side. Each faction has its own reserve and other targets, so more than half of ACE time lacks a reachable opponent in view.|Show a specific ally under pressure and place one hostile on a crossing run. Expect more time with a clear target and a reason to choose where to help.|
|drover, caravan|Njord ends in 19–30 seconds. Brigid's escorts become active together around 7.5 seconds, and two of three ACE pilots die before 27 seconds. The delayed defense can include a tow.|Give Njord an early covering pass. Telegraph Brigid's call for help, then stagger the response. Expect fewer sudden deaths without making high-value piracy safe.|
|ironjaw, barge|Matched fighters yield two wins with Red Njord and one with the Barrage. An extra capital can attack during the same window as the fighter reserve. A break can sacrifice a firing pass.|Defer reserve entry until the first broadside or barrage passes. Expect fewer conflicting demands on the pilot while leaving the capital's signature attack intact.|
|rookery, skidbladnir|Red Brigid yields one near-death victory, one loss and one 95% finish. Skidbladnir reaches seven simultaneous threats and kills ACE in 35–41 seconds. Deployed fighters stay in the fight.|Try launching in pairs with a visible scramble interval. Preserve physical launches. This should make the source of the reinforcements clearer and give the player time to move.|
|siege, picket|Both patrols lose every ACE fight, often in under 40 seconds. Last-kill delays reach 21 and 35 seconds while the last active threat ends at the win. Their lance and jamming favor different approach distances.|Call out the lance charge or emitter before the escort crosses. Show surrender immediately. Test a wider escort pass to spread pressure over time. A blanket reduction to the end timer would miss the observed cause.|
|rookGuard, gateGuard, homeGuard|These are persistent defenses with capital-scale durability and fixed patrol positions. Rookhaven and Meridian take out every Hestia that stays, while every early departure works. The Gatehouse cruiser can outlast the 155-second observation window even when the pilot is healthy.|Keep a strong deterrent. Warn before entering the engagement radius and show an exit outside the patrol arc. Judge the optional assault separately from the safety of a hostile arrival.|

### Prologue and chapter one

|Scenes|What stands out and likely cause|Change worth testing and expected result|
|---|---|---|
|ash|The scripted surrender and boarding lesson produce a useful seven-second gap. Rin can draw the first fire for 42 seconds or the entire fight. Two identical hulls meet the player in sequence.|Keep the boarding gap. Let the second Balor make a visible pursuit run on the player while Rin pauses. This should teach a defensive turn with limited risk.|
|rescue|Nine Balors. The last three enter at 140–156 seconds. Two ACE timeouts still have three enemies and every AVERAGE pilot dies. A scripted recruitment scene is harder to finish than the following recorder fight with Rin.|Try two attackers on Paul and a single pursuer after a short rescue beat. Give Paul a clear crossing toward the player. Expect a shorter first rescue with a distinct change of target.|
|recorderRin, recorderPaul|Inviting Paul increases the roster from five to twelve and adds two Morrigans. AVERAGE goes from three wins to none. The fastest ACE finish with Paul is 170 seconds.|Start from Rin's roster and add a single attacker assigned to Paul. Give the player a choice between protecting him and intercepting the reserve. Expect reinforcement to feel helpful and the two routes to converge in length.|
|redwake|Neither pilot survives the opening trio on any seed. No second group is observed. `updateTutorialPatrol` allows avoidance until exposed, but the fight choice commits a starter hull against veterans.|Keep hiding as the low-risk option. Warn when the lead acquires the player and delay a wingman's turn until the pilot can react. A retreat or a deliberate split should become viable after detection.|
|kestrel|Eight ships start together and four more launch by 13 seconds. All committed pilots die, ACE in 26–29 seconds. AVERAGE escapes three times. The 35% floor and extraction clock make this a survival scene.|Show the exit and extraction time immediately. Test the first launch pair after Kestrel's recognition line. This preserves an overwhelming fleet while explaining why survival is a win.|
|paul|The first gap is five seconds and the last overlaps. Paul dies on 718. On 1501 the last threat ends 45.5 seconds before the story advances. His disabled retreat must run for 90 seconds even after the attackers are gone.|Mark the ships targeting Paul and finish the retreat once the area is safe, or accelerate his recovery outside combat. Expect fewer silent losses and less empty waiting. Preserve consequences for leaving him exposed.|
|courier|ACE disables the engines every time in 31–34 seconds at 4–25% health. All three AVERAGE pilots die. Heimdall and the two guards can engage while the 25-second spool punishes a turn away.|Test a short delay to the first escort pass and make the engine lock obvious on approach. If needed, add one turning pass to the spool. Expect room for a defensive break and a second engine approach.|

## Scorecard

P and F mean pass and fail across the observed seeds. Ranges give the smallest and largest observations in seconds or percent. One outlier fails a timing or health target. Missing contact or fire fails. A dash means no applicable observation. The final column measures the delay after the last active threat, including surrender. It helps interpret the preceding last-kill test.

|Scene|Tier|Pilot|Wins|HP %|Escape|Sight|Shot|Length|Dead %|Longest|Gap|Roles|Idle/still|Left|Kill→end|Clear→end|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|bounty1|1|ACE|F 2/3|P 61.3–73.9|—|P 0|P 9.3–12.5|P 70–101.8|F 31.2–36.5|P 11.2–11.5|F 0|F 1|F 11/0|P 0|—|0|
|bounty1|1|AVERAGE|P 1/3|—|P 3/3|P 0|P 10.4–12.5|P 54.1–66.5|F 32.2–61|P 12.3–12.7|F 0|F 1|F 12/0|P 0|—|0|
|sweep1|1|ACE|P 3/3|F 54.7–98|—|P 0|P 10.4–11.1|P 94–98.8|F 31–35.9|P 10.9–11.9|F 0|F 1|F 12/0|P 0|—|0|
|sweep1|1|AVERAGE|P 1/3|—|P 3/3|P 0|P 11.1–12.6|P 63.3–106.5|F 16.5–32.9|P 12–13.6|F 0|F 1|F 12/0|P 0|—|0|
|nest1|1|ACE|P 3/3|F 90.6–100|—|P 0.6|P 11.7–11.8|F 117.4–163.9|F 24.6–42.9|P 12.7–12.8|F 0|F 1|F 12/0|P 0|—|0|
|nest1|1|AVERAGE|P 2/3|—|P 3/3|P 0.9|P 13.3–13.8|P 61.7–137.5|F 27.3–42.7|P 14.2–14.4|F 0|F 1|F 12/0|P 0|—|0|
|port1|1|ACE|P 3/3|F 86–100|—|P 0.8|P 9.8–11.7|P 65.2–77.5|F 41.4–57.4|P 11.7–12.6|F 0|P 2|F 9/0|P 0|F 0–44|0|
|port1|1|AVERAGE|P 3/3|—|P 3/3|P 1.3|P 11–13|P 87.6–91.8|F 45.5–61|F 13.9–21.9|F 0–0.5|P 2|F 12/0|P 0|F 0–44.8|0|
|raid1|1|ACE|F 1/3|F 0–67.3|—|P 5.9–6.3|P 9.1–14.6|F 94.7–173.9|F 20.8–34.2|P 10.3–12.4|F 0|F 1–2|F 11/0|P 0|—|0|
|raid1|1|AVERAGE|F 0/3|—|P 3/3|P 6.5–6.9|P 10.1–11.8|P 52.5–61.6|F 35.2–47|P 11.3–12|F 0|F 1–2|F 12/0|P 0|—|—|
|hyper1|1|ACE|F 0/3|F 0–86.7|—|P 6.5–6.8|P 9.7–10.1|F 89.6–210|F 28.3–35.8|P 10.8–12.1|F 0|P 2|F 12/0|F 1|—|—|
|hyper1|1|AVERAGE|F 0/3|—|P 3/3|P 7.2–7.5|P 10.8–11.1|F 29.7–60.4|F 43–47.2|P 11.9–12.4|F 0|P 2|F 10/0|P 0|—|—|
|bounty2|2|ACE|F 2/3|F 73.3–100|—|P 0|P 7.8–8.7|P 51.5–113.4|F 33.3–56.7|F 7.8–45.6|F 0|P 2|F 15/0|P 0|F 30.9|0|
|bounty2|2|AVERAGE|0/3|—|P 3/3|P 0|P 9.3–10|P 60.2–96.6|F 17.5–30.6|P 9.3–9.7|F 0–0.6|P 2|F 12/0|P 0|—|—|
|sweep2|2|ACE|P 3/3|F 60.2–82.6|—|P 0|P 6.8–8|P 49.9–72|F 28.8–41.7|P 7.8–8|F 0–0.3|P 2|F 3/0|P 0|F 30.3–48.4|0|
|sweep2|2|AVERAGE|0/3|—|P 3/3|P 0|P 8.1–9.2|P 65.5–74|F 15–34.5|P 9–9.2|F 0|P 2|F 13/0|P 0|—|—|
|nest2|2|ACE|P 3/3|F 68–89|—|P 0.3|P 7.7–8.9|P 50.9–67.2|F 33.6–40.4|P 8.6–8.9|F 0|P 2|F 9/0|P 0|F 4|0|
|nest2|2|AVERAGE|1/3|—|P 3/3|P 0.5|P 9.4–10.1|P 81.9–107.5|F 16.8–20.1|P 10.1–10.5|F 0|P 2|F 17/0|P 0|—|0|
|port2|2|ACE|P 3/3|F 81.4–93.9|—|P 0.5|P 7–8.3|P 42.6–74.9|F 34.3–50.3|P 8.1–9.9|F 0–1.2|P 2|F 9/0|P 0|F 0–5.5|0|
|port2|2|AVERAGE|1/3|—|P 3/3|P 0.7|P 8.2–9.7|P 59.7–73.6|F 22.1–40.6|P 8.8–9.6|F 0|P 2|F 15/0|P 0|P 1.1|0|
|raid2|2|ACE|P 3/3|F 86.4–92.1|—|P 4.4–4.8|P 6.7–8.3|P 50.4–77.6|F 30.2–39.7|P 7.5–7.7|F 0|P 2|F 14/0|P 0|F 34–45.2|0|
|raid2|2|AVERAGE|0/3|—|P 3/3|P 5.1–5.5|P 7.8–12.5|F 39.2–151.9|F 11.4–26.6|P 8.5–8.8|F 0|P 2|F 12/0|P 0|—|—|
|hyper2|2|ACE|P 3/3|P 41.8–66.3|—|P 4.3–5.1|P 7.5–8.8|P 65.2–83|F 23–32.7|P 6.9–7.8|F 0|P 2|F 9/0|P 0|F 5.3–40.7|0|
|hyper2|2|AVERAGE|0/3|—|P 3/3|P 4.9–6|P 8.5–9|F 22.2–73.2|F 16.1–40.6|P 7.9–9.1|—|—|F 7/0|P 0|—|—|
|bounty3|3|ACE|P 3/3|P 51.6–72.5|—|P 0|P 7.6–7.9|P 59.2–69.4|F 44.8–58.1|P 7.7–10.4|F 0–2.1|P 2|F 6/0|P 0|F 19.3–24.3|0|
|bounty3|3|AVERAGE|0/3|—|P 3/3|P 0|P 8.5–9.4|F 32.8–106.5|F 15.3–26|P 8.5–9.1|F 0|F 1–2|F 14/0|P 0|—|—|
|sweep3|3|ACE|P 3/3|F 47.5–85.5|—|P 0|P 6.7–8.2|P 68.3–83.4|F 41–47.2|P 7.7–9.8|F 0–2.8|P 2|F 6/0|P 0|F 2.5–26.6|0|
|sweep3|3|AVERAGE|0/3|—|P 3/3|P 0|P 7.9–9.5|P 61.7–101.3|F 26.6–33.2|P 9–10.3|F 0–0.9|F 1–2|F 15/0|P 0|—|—|
|nest3|3|ACE|F 2/3|F 0–60.9|—|P 0.3|P 7.8–8.7|P 72.7–97.9|F 35.1–47.2|P 8.3–10.3|F 0–2.5|P 3|F 8/0|P 0|F 41.6–56.2|0|
|nest3|3|AVERAGE|0/3|—|P 3/3|P 0.5|P 9.7–10.5|F 31.6–59.9|F 37–39.6|P 9.2–9.9|F 0|P 2|F 14/0|P 0|—|—|
|port3|3|ACE|P 3/3|F 77.9–95.8|—|P 0.5|P 7.9–9.1|P 58.6–67|F 45.2–55.2|P 8.7–9|F 0–1.4|P 2|F 6/0|P 0|F 4.5–10.5|0|
|port3|3|AVERAGE|2/3|—|P 3/3|P 0.7|P 9.1–10.2|P 85.7–119.1|F 20.2–40.9|P 9.2–13.3|F 0–3.7|P 2–4|F 20/0|F 1|F 0–30.1|0|
|raid3|3|ACE|P 3/3|F 18.2–40.6|—|P 3.9–4.7|P 6.5–10.1|P 74.1–82.2|F 44.2–54.1|P 8.5–12.1|F 0–1.8|F 1–2|F 11/0|P 0|F 3.5–41.7|0|
|raid3|3|AVERAGE|0/3|—|P 3/3|P 4.4–5.4|P 7.7–11.3|P 52.6–60|F 22.8–32.5|P 7.3–8.6|F 0|F 1–2|F 14/0|P 0|—|—|
|hyper3|3|ACE|F 1/3|F 0–52.7|—|P 4.2–4.9|P 7.3–9.5|P 65.5–83.3|F 37.9–48.1|P 7.6–9.8|F 0–1.7|F 1–2|F 13/0|P 0|F 30.9|0|
|hyper3|3|AVERAGE|0/3|—|P 3/3|P 4.8–5.9|P 8.3–9|F 29.2–42.3|F 25.6–31.7|P 7.7–8.8|F 0|F 1–2|F 12/0|P 0|—|—|
|belt|1|ACE|F 2/3|F 0–91.9|—|P 0.9|P 10.4–12.7|P 65.1–67.9|F 35.5–50.2|P 11.4–12.6|F 0|F 1|F 12/0|P 0|—|0|
|belt|1|AVERAGE|P 2/3|—|F 0/3|P 1.5–1.6|P 12.2–13.5|P 55.5–64.6|F 35.9–55.1|P 13.1–13.9|F 0|F 1|F 12/0|P 0|—|0|
|graveyard|1|ACE|F 2/3|F 0–84.8|—|P 0|P 10.2–10.5|P 63.2–85.8|F 35.2–57.2|F 11.1–17.1|F 0|F 1–2|F 12/0|P 0|F 32.8–38.4|0|
|graveyard|1|AVERAGE|P 1/3|—|P 3/3|P 0|P 11.3–12.4|P 49.1–72.5|F 34–48.5|P 12.2–13.7|F 0|F 1–2|F 12/0|P 0|—|0|
|rings|3|ACE|P 3/3|F 49.7–80.8|—|P 0.5|P 7.3–8.8|P 60.8–63.5|F 54.8–57.2|P 10.1–10.7|F 0–2.6|P 2|F 11/0|P 0|F 13.9–37.7|0|
|rings|3|AVERAGE|0/3|—|P 3/3|P 0.8|P 8.7–10.2|P 77.5–95.3|F 18.5–26|P 9.4|F 0|F 1–2|F 17/0|P 0|—|—|
|crucible|3|ACE|P 3/3|F 66.1–87.5|—|F 11.4–11.5|F 19.1–20.7|P 78.3–84.4|F 56.9–63.2|F 20–20.7|F 0–5.4|P 2|F 14/0|P 0|F 12.4–26.1|0|
|crucible|3|AVERAGE|0/3|—|F 0/3|F 12.3|F 20.7–21.9|P 74.7–133.6|F 28–52.3|F 21.5–22.4|F 0–4.3|F 1–2|F 21/0|P 0|—|—|
|drydock|1|ACE|F 0/3|F 0–96.2|—|P 0.2–1.7|P 10–11|P 87.9–114.3|F 39.7–59|F 12.4–17.9|F 0|F 1|F 12/0|P 0|—|—|
|drydock|1|AVERAGE|F 0/3|—|P 3/3|P 0.3–3.1|P 11–12.3|P 52.5–62|F 42–49.4|P 11.9–14.1|F 0|F 1|F 12/0|P 0|—|—|
|minefield|1|ACE|F 2/3|F 54.7–98.5|—|P 0|P 10–11.6|P 61.6–114|F 38.2–42.6|P 11.2–14|F 0|F 1–2|F 12/0|P 0|—|0|
|minefield|1|AVERAGE|F 0/3|—|P 3/3|P 0|P 11.8–12.8|P 48.6–71|F 42.5–52.7|P 12.7–13.4|F 0|F 1–2|F 12/0|P 0|—|—|
|thunderhead|3|ACE|P 3/3|F 74.4–84.6|—|F 6.8–10.4|F 10.1–41.3|P 97.2–128.7|F 43.5–52.3|F 9.9–21.5|F 0–2.1|P 2–3|F 23/0|P 0|F 7.8–54.6|0|
|thunderhead|3|AVERAGE|0/3|—|P 3/3|F 10.9–15.9|F 11–21.1|F 106.3–210|F 31.5–56.9|F 10.9–25.4|F 0|P 2–3|F 21/0|F 1|—|—|
|veil|2|ACE|P 3/3|F 100|—|P 7.1–9.4|P 7.4–8.3|F 9.9–15.9|F 48–83.4|P 7.7–9.4|—|—|P 0/0|P 0|P 0|0|
|veil|2|AVERAGE|3/3|—|P 3/3|F 9.4–11|P 8.9–9.9|F 12.5–21.8|F 44.3–78.6|P 9.4–11|—|—|P 0/0|P 0|—|0|
|mourning-ledger|1|ACE|P 3/3|F 53.7–88.8|—|P 0.4–1.1|P 8.7–9|F 28.6–144.5|F 43.1–81.2|F 9.6–99.6|F 89.8|F 1|P 0/0|P 0|—|2|
|mourning-ledger|1|AVERAGE|P 2/3|—|P 3/3|P 0.7–2|P 9.3–9.8|F 27–49.8|F 53.3–69.8|F 10.4–16.1|—|—|F 1/0|P 0|—|2|
|foundry-audit|1|ACE|P 3/3|F 97.8–100|—|P 1.2–1.7|P 9.9–11.7|F 27.4–72.7|F 36.3–57.5|P 11.2–13.4|—|—|F 5/0|F 1|—|0–4.5|
|foundry-audit|1|AVERAGE|P 3/3|—|P 3/3|P 2–3.4|P 11.3–13.2|F 36.4–70.5|F 41.4–45.7|F 13.3–15.7|—|—|F 6/0|F 1|—|0–2|
|quiet-signal|3|ACE|P 3/3|F 82.7–97.7|—|P 0.3–0.8|P 6.8–8.2|F 13.4–22.2|F 55.5–78.6|P 7.7–8.2|—|—|P 0/0|F 2|P 0|0–2|
|quiet-signal|3|AVERAGE|3/3|—|P 3/3|P 0.5–1.2|P 8.1–9.6|F 14.8–84.3|F 51.2–69.9|F 9.2–48.8|—|—|F 3/0|F 1|—|0–48.8|
|cinder-crown|3|ACE|P 3/3|F 87.1–100|—|P 0–0.3|P 7–11.6|F 12.2–15|F 53.7–68.3|P 6.5–7|—|—|F 4/0|F 3|P 0|0|
|cinder-crown|3|AVERAGE|3/3|—|P 3/3|P 0–0.5|P 8.2–18.6|F 28.6–174.8|F 15.4–78.5|F 7.6–127.1|—|—|F 4/0|F 2|—|0–127.1|
|driftglass|1|ACE|P 3/3|F 18.8–86.1|—|P 0|P 1.3–2.5|F 39.4–60.9|F 15.7–37.3|F 1.6–16.8|—|—|F 2/0|P 0|F 32.5|0.3–0.5|
|driftglass|1|AVERAGE|P 1/3|—|P 3/3|P 0|P 1.3–2.5|F 35.7–66.4|F 14–54.8|F 1.9–17|—|—|F 2/0|P 0|—|0.5|
|shakedown|2|ACE|P 3/3|P 42.7–64.8|—|P 4.4–4.8|P 8.1–8.3|P 67.5–78.2|F 25–33.6|P 7.4–7.7|F 0|P 2|F 15/0|P 0|F 33.3–59|0|
|shakedown|2|AVERAGE|0/3|—|P 3/3|P 5.1–5.5|P 11.9–12.6|F 39.1–119.4|F 10.9–24.8|P 8.5–8.8|F 0|P 2|F 12/0|P 0|—|—|
|gold|1|ACE|F 1/3|F 0–41.2|—|F 6.3–10.5|P 12.5–13.4|F 139.5–210|F 28.5–42.1|F 12.8–21.9|F 0|P 2|F 15/0|F 4|—|0|
|gold|1|AVERAGE|F 0/3|—|F 1/3|F 9.1–15.3|F 12.9–20.7|P 49.6–84.1|F 33.8–54.5|F 12.5–20.3|F 0|F 1–2|F 15/0|P 0|—|—|
|gate|2|ACE|P 3/3|F 54.3–100|—|P 3.5–4.6|F 6.7 (2 absent)|F 7.7–67.2|F 34.9–92.6|P 7–9.3|F 0|P 2|F 4/0|P 0|—|0|
|gate|2|AVERAGE|0/3|—|P 3/3|P 3.9–5.4|P 8–12.4|P 46.4–65|F 15.4–33.7|P 6.8–8.9|F 0|P 2|F 10/0|P 0|—|—|
|claim|1|ACE|P 3/3|F 97.4–99.7|—|P 0.9–1.5|F 12.7–25.4|F 20.7–41.5|F 38.2–78.4|F 14.6–28.2|—|—|F 3/0|P 0|—|0|
|claim|1|AVERAGE|P 3/3|—|F 0/3|P 1.6–8|F 14.7–21.3|F 20.4–104|F 21.6–82.2|F 16.5–22.4|—|—|F 3/0|P 0|—|0|
|salvage|1|ACE|F 0/3|F 0|—|P 6.3–7.9|P 9.7–12|F 74.6–172.1|F 25.4–43.9|P 10.5–12.7|F 0|F 1|F 15/0|P 0|—|—|
|salvage|1|AVERAGE|F 0/3|—|P 3/3|P 7–9|P 10.6–13.2|P 57.3–59|F 36.4–44.5|P 11.4–14.1|F 0|F 1|F 12/0|P 0|—|—|
|trader|1|ACE|P 3/3|F 100|—|P 5.8–7.8|P 9.8–17.5|F 24.4–36.2|F 39.9–70.6|P 10.2–14.1|—|—|F 3/0|P 0|—|0|
|trader|1|AVERAGE|P 3/3|—|P 3/3|P 6.3–8.6|P 10.5–13.5|P 46.6–63.6|F 41.8–54.6|F 10.1–15.5|—|—|F 3/0|P 0|—|0|
|rookGuard|1|ACE|F 0/3|F 0|—|P 1.2|F 18.5–20.1|P 46.3–68.5|F 42.9–51.5|F 23.9–31.4|—|—|F 3/0|P 0|—|—|
|rookGuard|1|AVERAGE|F 0/3|—|P 3/3|P 2–2.1|F 26.2–38.4|F 34.9–56.6|F 55.9–84.7|F 29.6–39.1|—|—|F 3/0|P 0|—|—|
|gateGuard|1|ACE|F 0/3|F 100|—|P 1.3|F 22.8–50.1|F 155|F 17.1–100|F 26.5–155|—|—|F 3/0|F 3|—|—|
|gateGuard|1|AVERAGE|F 0/3|—|P 3/3|P 2.2|F 45.8–56.5|F 155|F 21.6–100|F 33.4–155|—|—|F 3/0|F 3|—|—|
|homeGuard|1|ACE|F 0/3|F 0|—|P 1.2|F 17.9–24.1|P 49–65.8|F 34.9–46.5|F 22.8–27.4|—|—|F 9/1|P 0|—|—|
|homeGuard|1|AVERAGE|F 0/3|—|P 3/3|P 2.1|F 24.9–33|F 31.6–49.1|F 61.2–87.8|F 27.8–32.5|—|—|F 9/1|P 0|—|—|
|security|1|ACE|P 3/3|F 100|—|P 0|P 2.3–3.8|F 15.3–32.2|F 49.2–70.6|P 3.9–14.9|—|—|F 3/0|P 0|—|0|
|security|1|AVERAGE|P 3/3|—|P 3/3|P 0|P 2.3–3.8|P 44.1–45.6|F 39.6–66.4|F 7.1–17|—|—|F 3/0|P 0|—|0|
|backup|2|ACE|P 3/3|F 86.9–100|—|P 4.4–4.8|P 6.7–8.3|P 46.3–82|F 30.3–44|P 7.4–7.7|F 0|P 2|F 11/0|P 0|F 0–9.3|0|
|backup|2|AVERAGE|3/3|—|P 3/3|P 5.1–5.5|P 7.8–12.5|P 80.2–107.2|F 11.3–20.7|P 8.5–8.8|F 0|P 2|F 13/0|P 0|P 0|0|
|hunters|2|ACE|P 3/3|F 67–93.6|—|P 0.8–1|P 7.7–12.7|F 34.2–36.5|F 25.3–49.5|P 7.7–12.6|—|—|F 6/0|P 0|F 9.6–13.5|0|
|hunters|2|AVERAGE|1/3|—|P 3/3|P 1.3–1.8|P 10.1–16.2|F 55–210|F 12.5–31.1|F 10.1–16.2|—|—|F 6/0|F 1|—|0|
|rival|2|ACE|P 3/3|F 90.4–96.4|—|P 0.8–1|P 8.1–8.8|F 20.3–25.6|F 44.8–53.9|P 8.1–8.8|—|—|F 2/0|P 0|F 3.9–8.7|0|
|rival|2|AVERAGE|1/3|—|P 3/3|P 1.3–1.8|P 9.4–10.3|F 31.3–72.9|F 18.5–37.8|P 9.4–10.3|—|—|F 4/0|P 0|F 15|0|
|convoy|1|ACE|P 3/3|F 74.8–100|—|P 0|P 9.9–10.3|P 90.4–127.4|F 29.6–34|P 10.8–12.4|F 0|F 1|F 11/0|P 0|—|0.1–0.2|
|convoy|1|AVERAGE|P 2/3|—|P 3/3|P 0|P 11–11.4|P 98.1–129.4|F 26.7–35.8|P 12.1–12.4|F 0|F 1|F 12/0|P 0|—|0.3–0.5|
|wreck|1|ACE|F 1/3|F 0–43.2|—|F 14.5|F 24.1–24.6|P 83.3–147|F 32.8–47.5|F 24.9–25.4|F 0|P 2|F 12/0|P 0|—|0.4|
|wreck|1|AVERAGE|F 0/3|—|P 3/3|F 14.5|F 25–25.6|P 83–104.7|F 35–52.1|F 25.8–26.4|F 0|P 2|F 12/0|P 0|—|—|
|trap|1|ACE|F 1/3|F 0–14|—|P 0|P 8.7–12.3|P 59.5–120.4|F 21.1–49.8|P 9.4–13.1|F 0|P 2|F 12/0|P 0|—|0.3|
|trap|1|AVERAGE|F 0/3|—|P 3/3|P 0|P 9.3–13|F 19.3–59.1|F 28.7–76|P 10.1–13.9|F 0|P 2|F 8/0|P 0|—|—|
|power|1|ACE|F 2/3|F 52.3–100|—|P 4.2|F 14.7–15.3 (1 absent)|F 9.5–158.2|F 24.5–100|F 9.5–16.3|F 0|F 1|F 8/0|P 0|—|0|
|power|1|AVERAGE|F 0/3|—|P 3/3|P 4.2|P 15.8–16.6|P 59.9–70.5|F 37.7–50.5|F 16.7–17.6|F 0|F 1|F 12/0|P 0|—|—|
|disabled|1|ACE|F 2/3|F 54.1–100|—|P 4.2|F 14.7–15.3 (1 absent)|F 9.5–186.8|F 20.8–100|F 9.5–16.3|F 0|F 1|F 8/0|P 0|F 115.1|0|
|disabled|1|AVERAGE|P 1/3|—|P 3/3|P 4.2|P 15.8–16.6|P 60.4–113.9|F 31.8–50.9|F 16.7–17.6|F 0|F 1|F 12/0|P 0|—|0|
|debris|1|ACE|F 2/3|F 0–10|—|P 5.2|P 15.3–15.5|P 64.2–67.3|F 41.2–63.2|F 16.3–16.4|F 0|F 1|F 12/0|P 0|—|0|
|debris|1|AVERAGE|F 0/3|—|P 3/3|P 5.2|P 16.4–16.6|F 33–50|F 46.5–58.5|F 17.3–17.5|F 0|F 1|F 6/0|P 0|—|—|
|jettison|1|ACE|F 2/3|F 52.3–100|—|P 4.2|F 14.7–15.3 (1 absent)|F 9.5–158.2|F 24.5–100|F 9.5–16.3|F 0|F 1|F 8/0|P 0|—|0|
|jettison|1|AVERAGE|F 0/3|—|P 3/3|P 4.2|P 15.8–16.6|P 59.9–70.5|F 37.7–50.5|F 16.7–17.6|F 0|F 1|F 12/0|P 0|—|—|
|dispute|1|ACE|F 0/3|F 86.8–99.9|—|P 0|P 0.3–2.5|F 9.3–36|F 8.4–58|P 0.8–4.3|F 0|P 2|F 2/0|P 0|—|—|
|dispute|1|AVERAGE|F 0/3|—|P 3/3|P 0|P 0.3–4.5|F 9.2–92.3|F 11.6–42.9|P 1.2–8|F 0|P 2|F 6/0|P 0|—|—|
|skirmish|1|ACE|P 3/3|F 100|—|P 0|P 10.9–12|P 57.4–69.9|F 53.9–57.4|F 12.9–18.2|F 0.6–5.3|F 1|F 11/0|P 0|F 0.1–34.8|0.1–0.4|
|skirmish|1|AVERAGE|P 3/3|—|P 3/3|P 0|P 12.6–15.5|P 63.4–84.4|F 45.9–62.8|F 14.1–20.6|F 0|F 1|F 12/0|P 0|F 0.2–11.4|0.2–0.5|
|skirmish-red|1|ACE|P 3/3|F 94.2–100|—|P 2.3|P 10.1–10.6|P 80.4–103.9|F 34.1–70.6|F 10.1–29.6|F 0|F 1|F 9/0|P 0|F 0.3–22.4|0.3|
|skirmish-red|1|AVERAGE|P 3/3|—|P 3/3|P 4–4.3|F 22.2–37.5|P 111.9–128.4|F 48.4–63.6|F 11.4–24|F 0|F 1|F 9/0|P 0|P 0.2–0.3|0.2–0.3|
|recorder|1|ACE|P 3/3|F 81.7–100|—|P 0|P 10.6–12.3|P 84.4–126.9|F 28–33.1|P 10.9–12.1|F 0|F 1|F 12/0|P 0|—|0.1–0.4|
|recorder|1|AVERAGE|P 1/3|—|P 3/3|P 0|P 11.2–11.3|P 60.7–87.4|F 29.3–49.5|P 12.1–13.1|F 0|F 1|F 12/0|P 0|—|0.5|
|sighting|1|ACE|P 3/3|F 71.7–92.7|—|P 0|P 10.6–12.3|P 64.9–92.9|F 36.8–44.4|P 11–12.9|F 0|F 1|F 12/0|P 0|—|0|
|sighting|1|AVERAGE|P 2/3|—|P 3/3|P 0|P 11.2–11.3|P 55–62.9|F 29.5–41.6|P 12.1–12.3|F 0|F 1|F 12/0|P 0|—|0|
|drover|2|ACE|P 3/3|F 56.3–75.2|—|P 0|P 3.2–6.9|F 19.4–30.4|F 27–34.9|P 4.3–5.5|—|—|F 3/0|P 0|F 2.4–11.1|0|
|drover|2|AVERAGE|3/3|—|P 3/3|P 0|P 3.3–7.1|F 16.6–37.5|F 18.8–41.6|P 4.3–5.7|—|—|F 3/0|P 0|F 0–21.4|0|
|caravan|2|ACE|F 1/3|F 0–9.6|—|P 0|P 7.7–8.9|F 22.5–71.3|F 27.9–41.8|P 6.1–6.4|—|—|F 5/0|P 0|F 4.9|0|
|caravan|2|AVERAGE|0/3|—|P 3/3|P 0|P 7.9–9.3|F 20.6–28.1|F 27.7–33.5|P 6.5–6.9|—|—|F 4/0|P 0|—|—|
|ironjaw|2|ACE|F 2/3|F 0–62|—|P 0.7–0.8|P 6.7–8.3|P 56.2–95.8|F 22–37.3|P 7.5–10.2|F 0|P 3|F 18/0|P 0|F 24.7–57.5|0|
|ironjaw|2|AVERAGE|0/3|—|P 3/3|P 1.2–1.4|P 7.8–12.1|P 40.2–89.1|F 10.7–27.7|P 8.5–8.8|—|—|F 11/0|P 0|—|—|
|barge|2|ACE|F 1/3|F 0–82.5|—|P 0.7–0.8|P 6.7–8.3|P 65.4–81.7|F 35.3–39.6|P 7.7–12.8|F 0|P 3|F 18/0|P 0|F 40.6|0|
|barge|2|AVERAGE|0/3|—|P 3/3|P 1.2–1.4|P 7.8–12.1|P 51.3–91.9|F 12.3–25.9|P 8.5–8.8|F 0|P 3|F 14/0|P 0|—|—|
|rookery|3|ACE|F 2/3|F 0–95.3|—|P 0|P 10.3–11.3|F 39–60.8|F 45–47.6|P 10.6–11.5|—|—|F 7/0|P 0|F 0–4.4|0|
|rookery|3|AVERAGE|2/3|—|P 3/3|P 0|P 12–13.1|F 33–47.8|F 39.8–48|P 12.9–13.7|—|—|F 4/0|P 0|P 0|0|
|siege|2|ACE|P 3/3|F 60.2–100|—|P 0|P 13.8–16.8|F 35.3–41.4|F 29.8–41.4|P 11.2–12.3|—|—|F 9/0|P 0|F 14.9–20.5|0|
|siege|2|AVERAGE|0/3|—|P 3/3|P 0|P 15.9–17.5|F 35.6–210|F 12.5–50|F 16.3–16.5|—|—|F 9/0|F 1|—|—|
|picket|2|ACE|P 3/3|F 49.4–91.6|—|P 0|P 13.2–16.9|F 37.4–51.5|F 30.4–38.4|P 10.7–10.9|—|—|F 9/0|P 0|F 20–35.2|0|
|picket|2|AVERAGE|1/3|—|P 3/3|P 0|F 22.1–23.1|F 31.9–175|F 10–42.5|P 13.6–13.8|—|—|F 9/0|P 0|P 0|0|
|skidbladnir|3|ACE|F 0/3|F 0|—|P 0|P 9.7–11.4|F 34.8–40.6|F 38.8–52.2|P 9.7–10.7|—|—|F 6/0|P 0|—|—|
|skidbladnir|3|AVERAGE|0/3|—|P 3/3|P 0|P 11.6–12.3|F 21.2–24.2|F 52.3–60.2|P 11.8–12.9|—|—|F 3/0|P 0|—|—|
|ash|1|ACE|P 3/3|F 90.8–100|—|P 0|F 11.3–41.6 (1 absent)|P 61.3–89.3|F 50.6–65.9|F 18.6–26.9|P 7|F 1|F 6/0|P 0|P 0|0|
|ash|1|AVERAGE|P 3/3|—|P 3/3|P 0|P 13.2–16.5|P 88–108.6|F 65.1–68.3|F 18.8–36|P 7|F 1|F 6/0|P 0|P 0|0|
|rescue|1|ACE|F 1/3|F 40.6–95.5|—|P 0|P 11–13.3|F 200.7–210|F 33.1–42|P 11.9–13.5|F 0–1.1|F 1|F 27/0|F 6|P 0|0|
|rescue|1|AVERAGE|F 0/3|—|P 3/3|P 0|P 12.2–13.6|F 73.8–178.2|F 30.6–43.4|P 11.8–11.9|F 0|F 1|F 21/0|P 0|—|—|
|recorderRin|1|ACE|P 3/3|F 86.5–100|—|P 0|P 11–13.5|F 92.7–158.8|F 44.8–53.1|F 15.1–44.6|F 0–1.5|P 2|F 14/0|P 0|P 0|0|
|recorderRin|1|AVERAGE|P 3/3|—|P 3/3|P 0|P 12.2–13.5|P 97–123.8|F 35.5–50.7|F 12.2–18.5|F 0|P 2|F 15/0|P 0|P 0|0|
|recorderPaul|1|ACE|F 2/3|F 50.2–80.2|—|P 0|P 10.2–11.4|F 170–210|F 31.6–41.4|F 10.7–15.4|F 0–2.5|P 2|F 36/0|F 3|P 0|0|
|recorderPaul|1|AVERAGE|F 0/3|—|P 3/3|P 0|P 11.4–12.8|P 64.9–132.2|F 39.1–51|P 12–12.2|F 0|P 2|F 27/0|P 0|—|—|
|redwake|1|ACE|F 0/3|F 0|—|P 0.8|P 12.9–13.3|F 21.1–49.7|F 44.2–70.1|P 13.7–14.1|—|—|F 9/0|P 0|—|—|
|redwake|1|AVERAGE|F 0/3|—|P 3/3|P 1.3|P 15.2–15.9|F 25.4–26.2|F 63.4–64.7|F 16.1–16.8|—|—|F 9/0|P 0|—|—|
|kestrel|2|ACE|F 0/3|F 0|—|P 0–0.5|P 0.3–0.8|F 26.1–28.8|F 22.2–34.4|P 3.7–8.2|—|—|F 22/12|P 0|—|—|
|kestrel|2|AVERAGE|0/3|—|P 3/3|P 0|P 0.3|F 14.7–16.3|F 21–24.7|P 3.4–3.6|—|—|F 17/12|P 0|—|—|
|paul|2|ACE|F 2/3|F 75–100|—|P 0|P 7.6–8.8|P 105.3–131.6|F 37.3–58.4|F 12.1–45.8|F 0–5|P 2|F 15/0|P 0|F 24.9–45.5|2.8–45.8|
|paul|2|AVERAGE|0/3|—|P 3/3|P 0|P 9–10.7|F 170.4–300|F 15.6–38.7|F 17–85.5|F 0–5|P 2|F 15/0|P 0|—|—|
|courier|2|ACE|P 3/3|F 4.5–25|—|P 0|P 4.4|F 31–34.5|F 42.6–50.3|P 8–8.3|—|—|F 9/0|P 0|P 0|0|
|courier|2|AVERAGE|0/3|—|P 3/3|P 0|P 4.4|F 24.8–27.3|F 48.4–52.4|P 9.4–9.9|—|—|F 9/0|P 0|—|—|
|relay|1|ACE|P 3/3|P 40.3–72.7|—|P 0|P 14.4–17.3|P 78.3–137.4|F 30.8–34.6|F 12.9–15.4|—|—|F 6/0|P 0|—|0|
|relay|1|AVERAGE|F 0/3|—|P 3/3|P 0|P 15.2–17.4|P 48.4–71.7|F 37–56.9|F 16–18.2|—|—|F 6/0|P 0|—|—|
|beam|1|ACE|F 0/3|F 0|—|P 6.2–7.3|P 9.5–17.6|F 46.2–177.3|F 30.5–57.4|P 10.3–12.2|F 0|P 2|F 12/0|P 0|—|—|
|beam|1|AVERAGE|F 0/3|—|F 1/3|P 6.6–9.9|P 10.2–12.6|F 21.6–70.5|F 27.8–63.5|P 11–13.9|—|—|F 9/0|P 0|—|—|
|opportunist|2|ACE|P 3/3|F 82.1–100|—|P 4.8–5.1|F 8.4 (2 absent)|F 8–70.8|F 30–92.3|P 7.4–7.8|F 0|P 2|F 5/0|P 0|F 9.8|0|
|opportunist|2|AVERAGE|0/3|—|P 3/3|P 5.5–6|P 9–9.9|F 31.3–75.5|F 16.1–32|P 8.5–9|—|—|F 6/0|P 0|—|—|
|sealed|2|ACE|P 3/3|F 38.2–76.7|—|P 4.8–5.1|P 7.4–7.7|P 67.5–92.4|F 25–39.9|P 8.8–10.2|F 0.4–2.5|P 2|F 8/0|P 0|F 10–43.5|0|
|sealed|2|AVERAGE|0/3|—|P 3/3|P 5.5–6|P 8.5–8.9|F 39–71.7|F 16.5–24.9|P 8.5–9|—|—|F 7/0|P 0|—|—|
|fieldClaim|1|ACE|F 0/3|F 0|—|P 6.2–6.4|P 9.5–12.5|F 61.9–174.9|F 23.1–37.8|P 10.3–10.5|F 0|P 2|F 14/0|P 0|—|—|
|fieldClaim|1|AVERAGE|F 0/3|—|P 3/3|P 6.8–6.9|P 10.4–11.2|F 28.3–33.8|F 37.4–46|P 11.3|—|—|F 9/0|P 0|—|—|
|veilWarrant|2|ACE|P 3/3|F 88.9–98.5|—|P 8.2|P 11.5–13.3|F 33.9–49.1|F 48.4–66.5|P 12.4–12.5|F 0–2.6|P 2|F 7/0|P 0|F 0–17.1|0|
|veilWarrant|2|AVERAGE|0/3|—|P 3/3|P 9.6|P 13.2–15|F 37–161.6|F 12.9–38.3|P 14.1–14.2|F 0|P 2|F 15/0|P 0|—|—|
|deckWarrant|3|ACE|P 3/3|F 34.1–83.8|—|P 0.5|P 6.6–8.2|P 67.5–92|F 46.4–59.5|F 8.3–24.8|F 0–2|P 2|F 10/0|P 0|F 21.7–47.1|0–24.8|
|deckWarrant|3|AVERAGE|0/3|—|P 3/3|P 0.7|P 8–9.8|P 42–101.5|F 22.6–34.5|P 9.3–12.1|F 0|P 2|F 16/0|P 0|—|—|
|oldPlan1|2|ACE|P 3/3|F 90.3–100|—|P 0|P 6.9–9.1|F 13.5–26.6|F 70.6–87|P 6.9–12.4|P 4.5–4.6|P 2|P 0/0|P 0|—|0|
|oldPlan1|2|AVERAGE|3/3|—|P 3/3|P 0|P 7.9–13|F 18.1–43.8|F 42–57.5|P 7.9–10.5|F 0|P 2|F 5/0|P 0|—|0|
|oldPlan2|2|ACE|P 3/3|F 79.3–93.5|—|P 0|P 7–7.6|P 58.6–60.3|F 45.3–52.5|P 7.6–10.7|F 0–2.5|P 2|F 7/0|P 0|F 23.3–41.8|0|
|oldPlan2|2|AVERAGE|1/3|—|P 3/3|P 0|P 8.4–9.2|P 87.7–94.4|F 17.9–21.3|P 9–9.2|F 0|P 2|F 15/0|P 0|F 61.9|0|

## Combat and economy

Arithmetic means across all runs, including losses, except for maximum concurrency and counts of departures. Rates use each run’s own duration. Terrain counts separate the player and opponents. Flight income excludes the returned deposit, resale value and subsequent noncombat work.

|Scene|Tier|Pilot|Outcomes|Alive|Seconds|Search/close/wait|Peak/mean|Taken/near per min|Fired/hit per min|Hull/shield %|Terrain self/NPC|Fled/running at end/ordered|cr|cr/min|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|bounty1|1|ACE|2 win, 1 suspended|3/3|81.1|6/21.1/0|4/2.5|15.4/51.7|67.5/64.7|98.7/39.6|0/0|2/0/5|10408|8820|
|bounty1|1|AVERAGE|2 lost, 1 win|1/3|58.5|3.6/23.3/0|4/2.5|11.4/75|70.1/64.5|11.3/2|0/0|1/0/2|5272|4765|
|sweep1|1|ACE|3 win|3/3|96.7|9.4/22.2/0|4/2.1|9.4/57.7|78.7/75.8|97.4/56.8|0/0|3/0/0|15784|9799|
|sweep1|1|AVERAGE|1 win, 2 lost|1/3|85.4|6/16/0|4/2.6|14.2/66.2|71.2/69.3|6.8/0.4|0/0|2/0/0|5164|2933|
|nest1|1|ACE|3 win|3/3|140.9|14.5/28.9/0|4/2.2|8.2/40.3|65.7/62.9|100/88.8|0/0|8/4/0|10174|4406|
|nest1|1|AVERAGE|1 lost, 2 win|2/3|95.4|11.2/19.8/0|3/2.2|8.3/59.3|77.8/75.9|60.9/43.5|0/0|3/0/0|6999|3983|
|port1|1|ACE|3 win|3/3|69.8|7.3/25.6/0|3/1.8|12.8/43.6|64.1/60.3|100/90.7|0/0|3/1/0|2959|2564|
|port1|1|AVERAGE|3 win|3/3|89.9|6.5/41.4/0.2|4/1.7|5.5/36.4|55.2/50.8|100/96.7|0/0|3/1/0|2667|1780|
|raid1|1|ACE|2 lost, 1 win|1/3|136.2|26.1/9.2/0|4/2.7|23.6/99.4|68/66.6|33.3/11.5|0/0|3/0/0|299|161|
|raid1|1|AVERAGE|3 lost|0/3|55.7|14.4/7.8/0|4/2.6|14/103.4|59.4/56.5|0/0|0/0|0/0/0|62|61|
|hyper1|1|ACE|2 lost, 1 timeout|1/3|132.2|25.7/15.7/0|4/2.6|21.3/117.2|52.3/49.1|33.3/24.5|0/0|1/1/0|171|71|
|hyper1|1|AVERAGE|3 lost|0/3|48.6|13.2/8.9/0|4/2.4|24.7/105.5|52.3/49.6|0/0|0/0|1/1/0|0|0|
|bounty2|2|ACE|2 win, 1 suspended|3/3|73.4|6/12.5/15.2|4/2.4|12/81|193.6/107.3|100/77.7|0/0|6/0/5|23019|25353|
|bounty2|2|AVERAGE|3 lost|0/3|73.9|2.9/14.4/0.2|4/2.7|18.1/108.6|304.1/79.6|0/0|0/0|2/0/0|1393|1167|
|sweep2|2|ACE|3 win|3/3|59.7|7.4/13.8/0.1|4/2.2|16.5/94.6|273.3/153.5|100/59|0/0|9/1/0|34164|35120|
|sweep2|2|AVERAGE|3 lost|0/3|70.5|3.6/13/0|4/2.6|21.8/84.8|314.8/72|0/0|0/0|5/0/0|1262|1083|
|nest2|2|ACE|3 win|3/3|58.5|8.5/12.7/0|4/2.5|13.3/74|256.3/159.8|100/67.2|0/0|13/3/0|29476|30605|
|nest2|2|AVERAGE|2 lost, 1 win|1/3|92.6|5.6/10.9/0|4/2.6|19.8/96.3|330.9/77.6|15.2/3.8|0/0|9/2/0|11195|7539|
|port2|2|ACE|3 win|3/3|56.1|5.7/17/0.4|4/2.3|12.2/50.5|206/132.8|100/82.9|0/0|7/0/0|4456|4991|
|port2|2|AVERAGE|1 win, 2 lost|1/3|68.3|5.3/15.5/0|4/2.7|28.1/69.7|301/34.7|3.1/3|0/0|3/0/0|1010|842|
|raid2|2|ACE|3 win|3/3|63.5|15.8/6.6/0|4/2.4|13.9/79.4|246.1/161.4|100/82.6|0/0|7/2/0|3442|3289|
|raid2|2|AVERAGE|3 lost|0/3|81.6|8.7/4/0|4/2.5|26.1/160.1|314.6/45.4|0/0|0/0|3/0/0|840|612|
|hyper2|2|ACE|3 win|3/3|73.4|14.3/5.6/0|4/2.3|29.5/128.1|251.1/149.9|92.9/36.7|0/0|8/2/0|3995|3307|
|hyper2|2|AVERAGE|3 lost|0/3|39.6|6.8/3/0|3/2.9|52.6/166.1|247.7/56.9|0/0|0/0|0/0/0|404|1034|
|bounty3|3|ACE|3 win|3/3|63.7|9.8/21.2/2|4/2.4|21.9/43.6|232.3/152.9|100/38.1|0/0|9/0/6|84061|79540|
|bounty3|3|AVERAGE|3 lost|0/3|69.2|3.5/9.9/0|4/3|49.2/81.9|384.6/62.4|0/0|0/0|4/1/0|1918|1414|
|sweep3|3|ACE|3 win|3/3|74.7|9.1/20.6/3.2|4/2.3|19/46.6|291.3/173|100/50.8|0/0|13/1/0|84947|68699|
|sweep3|3|AVERAGE|3 lost|0/3|82.6|6/18/0.3|4/2.7|27.9/76.5|354.3/102.9|0/0|0.3/0|11/1/0|4366|3316|
|nest3|3|ACE|1 lost, 2 win|2/3|86.2|12.2/19.9/1.8|4/2.5|42.7/81.8|237.8/136.5|43.4/11.7|0.3/0|14/0/0|52927|34716|
|nest3|3|AVERAGE|3 lost|0/3|46.4|4.9/13/0|4/2.6|51.9/106.1|359.9/110.3|0/0|0.3/0|6/2/0|4036|4712|
|port3|3|ACE|3 win|3/3|62.8|8.1/21.4/1.4|4/2.2|19.6/45.6|231.1/133.8|100/76.9|0/0|12/1/0|7964|7622|
|port3|3|AVERAGE|1 lost, 2 win|2/3|96.8|7.3/17.7/1.2|6/2.8|30.3/44.6|340.1/66.3|28/0.1|0.3/0|7/1/0|5424|3523|
|raid3|3|ACE|3 win|3/3|77.6|27.8/10.1/0.9|4/2.5|52.6/89|263.6/165.9|64.2/2|0/0|13/1/0|10442|8098|
|raid3|3|AVERAGE|3 lost|0/3|56.3|10.1/5.5/0|4/2.8|55.5/154.2|333.2/83.6|0/0|0/0|5/1/0|2956|3152|
|hyper3|3|ACE|2 lost, 1 win|1/3|75.1|23.9/7.5/0.7|4/2.6|70.7/125.7|285.1/163.6|33.3/7.2|0/0|12/0/0|9465|7792|
|hyper3|3|AVERAGE|3 lost|0/3|35.6|7/3.4/0|4/3|74.5/208.1|253/110.1|0/0|0/0|4/2/0|2386|3860|
|belt|1|ACE|2 win, 1 lost|2/3|66.7|8.7/18.7/0|4/2.6|18.5/52.8|59/56.9|66.7/36.6|0/0|0/0/4|10676|9496|
|belt|1|AVERAGE|2 win, 1 lost|2/3|61|7.2/20.4/0|4/2.5|10.6/58.6|67.4/63.4|66.7/16.2|0.3/0|2/0/5|10680|10064|
|graveyard|1|ACE|1 lost, 2 win|2/3|70.8|8.2/23.7/0|4/2.7|15.5/74.6|64.3/60.9|66.7/46.3|0.3/0|0/0/4|10651|10103|
|graveyard|1|AVERAGE|2 lost, 1 win|1/3|60.5|2.2/23.7/0|4/2.8|12.2/63.6|65.7/62|1.6/0.1|0/0|0/0/3|5280|4371|
|rings|3|ACE|3 win|3/3|62.1|10/21.2/3.4|4/2.4|28.8/45.4|236.8/153.7|100/49|0.7/0|10/0/6|84274|81500|
|rings|3|AVERAGE|3 lost|0/3|83.8|3.7/15/0|4/2.6|28.1/69.8|400.4/82.6|0/0|0/0|1/0/0|3550|2467|
|crucible|3|ACE|3 win|3/3|82.3|13.2/21.7/14.7|4/2.1|14.5/29|200/123.4|99.7/57.6|4/0|6/0/6|84067|61358|
|crucible|3|AVERAGE|3 lost|0/3|107.4|9.2/16.8/12.4|4/2.4|24.6/52.5|325.6/79.7|0/0|1/0|7/0/0|4467|2530|
|drydock|1|ACE|1 suspended, 2 lost|1/3|101|18.3/29.8/0|4/2.7|17.2/58.3|50.9/47.5|33.3/30.8|0.7/0|3/0/0|60|31|
|drydock|1|AVERAGE|3 lost|0/3|55.8|3.4/21.4/0|4/2.5|13.6/83.6|66.9/61.2|0/0|0/0|0/0/0|148|154|
|minefield|1|ACE|2 win, 1 suspended|3/3|81|9.5/22.5/0|3/2.4|10.3/64.7|67.8/64.1|100/53.8|0/0|2/0/4|10657|9928|
|minefield|1|AVERAGE|3 lost|0/3|58.8|1.4/27.2/0|4/2.6|12.8/69.2|63.1/56.5|0/0|0/0|0/0/0|56|59|
|thunderhead|3|ACE|3 win|3/3|116.5|51.6/3/1.3|4/2.4|19.9/65.8|222.6/119.1|100/63.6|0/1|13/1/0|9788|5148|
|thunderhead|3|AVERAGE|2 lost, 1 timeout|1/3|141.7|56.7/0/0|4/2.7|22/48.1|231.9/64|5.5/2.9|1.3/2.3|4/0/0|7044|2960|
|veil|2|ACE|3 win|3/3|13.3|7.9/0.5/0|1/1|0/34.6|191.2/119.1|100/100|0/0|1/0/0|103|442|
|veil|2|AVERAGE|3 win|3/3|17.4|10.1/0.1/0|1/1|0.9/76.1|193.3/74.8|100/98.5|0/0|2/2/0|0|0|
|mourning-ledger|1|ACE|3 win|3/3|68.9|4.6/12.3/31.9|1/0.7|40.1/64.9|54.6/53.1|100/40.4|0/0|1/0/0|6140|8796|
|mourning-ledger|1|AVERAGE|1 lost, 2 win|2/3|34.9|5.3/15/1.3|1/1|49.7/73.3|76.9/72.4|45.6/3.6|0/0|0/0/0|4093|6882|
|foundry-audit|1|ACE|3 win|3/3|51.6|5.8/15.8/2.2|2/1.6|3/51.1|61/56.4|100/98.5|0/0|1/0/0|7549|10314|
|foundry-audit|1|AVERAGE|3 win|3/3|58.2|5.7/18.8/1.3|2/1.7|6.6/64.9|67.7/64.6|86.6/50.7|0/0|3/1/0|7516|8459|
|quiet-signal|3|ACE|3 win|3/3|16.4|2.9/7.4/0.7|2/1.8|31/68.5|151.6/102.2|100/82.9|0/0|1/0/0|9556|36320|
|quiet-signal|3|AVERAGE|3 win|3/3|41.6|2/8.4/16.9|2/1.4|27.5/53.4|180.6/72.8|100/66.3|0/0|2/0/0|10009|23307|
|cinder-crown|3|ACE|3 win|3/3|13.3|1.3/6.6/0|2/2|16.2/94.4|273.3/133.3|100/90.1|0/0|2/0/0|9950|45225|
|cinder-crown|3|AVERAGE|3 win|3/3|86.4|1.6/7.6/42.4|2/1.4|20.1/46.6|123.6/45.3|100/74.6|0/0|1/0/0|10818|12185|
|driftglass|1|ACE|3 win|3/3|47.7|4.4/7.8/0.4|2/1.4|47.9/50.7|85.3/82.8|67.7/45.7|0/0|0/0/0|0|0|
|driftglass|1|AVERAGE|1 win, 2 lost|1/3|54.4|10.7/12.1/0.2|2/1.2|27.8/63.2|81/79.1|22.6/17.2|0/0|2/1/0|0|0|
|shakedown|2|ACE|3 win|3/3|74.4|17/5.6/0|4/2.5|26.1/101.2|227.6/135.4|99.4/31.2|0/0|8/2/0|3453|2816|
|shakedown|2|AVERAGE|3 lost|0/3|68.8|7.5/3.5/0|4/2.9|24.2/162.7|286.4/42.6|0/0|0/0|1/0/0|618|579|
|gold|1|ACE|1 win, 1 lost, 1 timeout|2/3|179|52.7/13.3/0|4/2.6|21.7/57.8|47.5/46|24.1/30.6|2/2.7|3/0/0|315|106|
|gold|1|AVERAGE|3 lost|0/3|71.8|20.7/7.9/0|4/3|16.8/87.9|70.1/66.2|0/0|0.7/1|1/1/0|292|214|
|gate|2|ACE|3 win|3/3|27.8|8.7/4/0|4/2.8|6.8/33|158.1/65.6|100/75.6|0/0|3/0/0|1406|1255|
|gate|2|AVERAGE|3 lost|0/3|57.9|8.5/4.9/0|4/2.6|34/121.2|268.9/52.7|0/0|0/0|2/1/0|942|884|
|claim|1|ACE|3 win|3/3|33|7.3/12.8/0|1/1|52.6/23.2|59/50.1|100/97.6|4/0|3/2/0|0|0|
|claim|1|AVERAGE|3 win|3/3|48.3|3.7/14.9/0|1/1|61.8/69.9|49.8/48.5|100/54.5|0/0|1/0/0|0|0|
|salvage|1|ACE|3 lost|0/3|111.5|28.9/8.5/0|4/2.9|26.9/97.7|55.2/53.8|0/0|0/0|0/0/0|258|169|
|salvage|1|AVERAGE|3 lost|0/3|58.3|16.8/6.3/0|4/2.4|21.9/109.4|63.1/60.4|0/0|0/0|1/1/0|170|176|
|trader|1|ACE|3 win|3/3|29.4|7.9/8.5/0|1/1|3.9/41.8|60.6/52.4|100/100|0/0|1/1/0|0|0|
|trader|1|AVERAGE|3 win|3/3|57.1|12.3/16.1/0|1/1|5.1/72.7|53.5/48.6|100/82.8|0/0|1/0/0|0|0|
|rookGuard|1|ACE|3 lost|0/3|57|1.2/25.3/0|1/1|55.3/33.3|113/109.4|0/0|0/0|0/0/0|0|0|
|rookGuard|1|AVERAGE|3 lost|0/3|48.6|2.1/30.9/0|1/1|28.7/26.7|73.6/73.6|0/0|0/0|0/0/0|0|0|
|gateGuard|1|ACE|3 timeout|3/3|155|1.3/68.1/0|1/1|0.1/2.6|96.9/96.9|100/100|0/0|0/0/0|0|0|
|gateGuard|1|AVERAGE|3 timeout|3/3|155|2.2/72/0|1/1|0/3.2|85.2/85.2|100/100|0/0|0/0/0|0|0|
|homeGuard|1|ACE|3 lost|0/3|59.4|1.2/23.2/0|3/3|54.3/25|119.6/118.2|0/0|0/0|0/0/0|0|0|
|homeGuard|1|AVERAGE|3 lost|0/3|42.7|2.1/28/0|3/3|32.6/17.8|69.3/69.3|0/0|0/0|0/0/0|0|0|
|security|1|ACE|3 win|3/3|24.3|0.7/14.7/0|1/1|0/15.5|63.2/54.6|100/100|0/0|1/0/0|0|0|
|security|1|AVERAGE|3 win|3/3|44.9|6.3/15.6/0|1/1|8/51.8|57.9/52.5|100/39.6|0/0|3/2/0|0|0|
|backup|2|ACE|3 win|3/3|60.9|15.5/6.5/0|4/2.4|9.8/70.3|208.1/130.2|100/90.8|0/0|7/0/0|2428|2418|
|backup|2|AVERAGE|3 win|3/3|94.8|9.7/4.5/0|4/2.4|12.6/97.5|306.8/44.2|83.8/46.9|0/0|4/0/0|1110|715|
|hunters|2|ACE|3 win|3/3|35.4|3.9/10.3/0|2/1.8|10.7/89|226.2/136.7|100/75.4|0/0|2/1/0|0|0|
|hunters|2|AVERAGE|1 lost, 1 win, 1 timeout|2/3|119.1|8/12/0|2/1.5|14.8/121.5|241/36|66.7/35.3|0/0|2/1/0|0|0|
|rival|2|ACE|3 win|3/3|22.3|3.3/7.6/0|2/1.8|6.3/102.5|240.5/159.7|100/90.2|0/0|2/2/0|675|1833|
|rival|2|AVERAGE|1 lost, 1 win, 1 escaped|2/3|45.2|3.9/8.4/0|2/1.8|19.5/99.6|288.8/75.6|66.7/32.9|0/0|0/0/0|225|432|
|convoy|1|ACE|3 win|3/3|103.8|13.4/19.4/0.1|4/2|11.7/52.6|74/73|100/67.8|0/0|3/2/0|3000|1777|
|convoy|1|AVERAGE|2 win, 1 lost|2/3|113.5|12.5/22.8/0.3|3/2.1|7.3/68.5|69/67.7|52.3/32.6|0/0|3/2/0|2000|995|
|wreck|1|ACE|2 lost, 1 win|1/3|122.3|15.1/15.1/14.6|4/2.2|11.8/54.4|53.2/51.1|9.2/19.6|0/0|2/2/0|0|0|
|wreck|1|AVERAGE|3 lost|0/3|90.8|7.5/16.3/14.5|4/2.2|6.3/60.7|51.8/50|0/0|0/0|0/0/0|0|0|
|trap|1|ACE|1 win, 2 lost|1/3|90.9|11.9/14.9/0.1|4/2.7|13.5/56.8|61/59.6|7.1/2.2|0/0|2/1/0|0|0|
|trap|1|AVERAGE|3 lost|0/3|35.9|2.8/13.2/0|4/2.3|13.3/65.9|38.9/34.8|0/0|0/0|0/0/0|0|0|
|power|1|ACE|2 win, 1 betrayed|3/3|95.4|8.3/17/4.2|3/1.6|6.4/43.1|44/43.2|81.8/85.1|0/0|4/1/0|0|0|
|power|1|AVERAGE|3 lost|0/3|63.7|4.4/18.5/4.2|4/2.3|12.5/59.7|62.4/58.5|0/0|0/0|0/0/0|0|0|
|disabled|1|ACE|2 win, 1 betrayed|3/3|121.6|12.6/16/4.2|4/1.9|6.4/32.8|41.9/41.4|77.4/90.7|0/0|4/2/0|0|0|
|disabled|1|AVERAGE|2 lost, 1 win|1/3|78.4|7.9/18.3/4.2|4/2.1|9.7/59.8|67.9/65.2|26.8/20.6|0/0|3/3/0|0|0|
|debris|1|ACE|2 win, 1 lost|2/3|66.2|6/21.1/5.2|4/2.2|11.8/61.9|50.8/49.9|7/0|0/0|4/2/0|0|0|
|debris|1|AVERAGE|3 lost|0/3|43.1|2.4/14.6/5.2|4/2|10.7/78.8|51.9/47.8|0/0|0/0|0/0/0|0|0|
|jettison|1|ACE|2 win, 1 betrayed|3/3|95.4|8.3/17/4.2|3/1.6|6.4/43.1|44/43.2|81.8/85.1|0/0|4/1/0|0|0|
|jettison|1|AVERAGE|3 lost|0/3|63.7|4.4/18.5/4.2|4/2.3|12.5/59.7|62.4/58.5|0/0|0/0|0/0/0|0|0|
|dispute|1|ACE|3 betrayed|3/3|18.3|0.8/2.5/0|4/2.9|116.3/51.3|122.1/118.9|100/90.3|0/0|3/0/0|0|0|
|dispute|1|AVERAGE|1 lost, 2 betrayed|2/3|37.3|4.7/5.8/0|4/2.8|102.7/61.4|146/141.4|66.7/54.4|0/0|4/2/0|0|0|
|skirmish|1|ACE|3 win|3/3|62.1|3.1/28.5/2.7|2/1.7|3.4/43.5|59.2/55.9|100/100|0/0|4/3/0|750|730|
|skirmish|1|AVERAGE|3 win|3/3|75.4|6.6/33.1/0.4|3/1.8|3/31.8|53.7/49.3|100/94.3|0/0|4/2/0|750|606|
|skirmish-red|1|ACE|3 win|3/3|89.8|6.7/43.1/0.3|3/2|5.4/23.1|51.1/46.3|100/92.7|0/0|1/0/0|750|508|
|skirmish-red|1|AVERAGE|3 win|3/3|120.8|13.8/52.8/0.2|3/2.1|3/23.7|40.8/36.5|80.9/99.3|0/0|2/2/0|750|374|
|recorder|1|ACE|3 win|3/3|103.6|10.7/21.7/0.3|3/2.1|7.6/63|80.5/78.1|100/87.8|0/0|3/2/0|0|0|
|recorder|1|AVERAGE|1 win, 2 lost|1/3|70.4|5.2/20.2/0.2|3/2.3|10.5/85.2|76/73.2|18.6/1.2|0/0|1/0/0|0|0|
|sighting|1|ACE|3 win|3/3|74.6|8.6/20.8/0|4/2.7|9.8/73.6|64.4/60.2|100/68.5|0/0|1/0/0|5380|4528|
|sighting|1|AVERAGE|2 win, 1 lost|2/3|58.6|3.4/17/0|3/2.3|10.7/75.2|80.6/76.5|39.4/1.6|0/0|1/0/0|3440|3404|
|drover|2|ACE|3 win|3/3|23.4|2.2/4.9/0|3/2.1|239.6/30.7|288.8/259.5|100/46|0/0|2/1/0|0|0|
|drover|2|AVERAGE|3 win|3/3|29.7|2.1/5.3/0|3/1.7|186.9/77|337.1/241.7|69.1/9.5|0/0|3/1/0|0|0|
|caravan|2|ACE|1 win, 2 lost|1/3|40.1|6.3/6.2/0|4/2.7|279.8/29.1|288.3/276.5|8.6/0|0/0|2/1/0|0|0|
|caravan|2|AVERAGE|3 lost|0/3|23.3|0.5/6.6/0|4/2.7|228.4/16.1|383.5/381.6|0/0|0/0|0/0/0|0|0|
|ironjaw|2|ACE|2 win, 1 lost|2/3|73.4|10.1/11.4/0|5/3.5|30.4/103.8|265.8/173.7|66.7/25.3|0/0|9/2/0|3326|2682|
|ironjaw|2|AVERAGE|3 lost|0/3|58.9|2.8/7.8/0|4/3.7|34.3/117.6|267.1/36.7|0/0|0/0|2/0/0|333|461|
|barge|2|ACE|1 win, 2 lost|1/3|74|13.7/14.4/0|5/3.6|25.6/101.8|213.9/125.5|33.3/24|0/0|7/1/0|2684|2150|
|barge|2|AVERAGE|3 lost|0/3|69.8|4.4/7.9/0|5/3.7|22/122.4|283.6/47.5|0/0|0/0|4/1/0|575|632|
|rookery|3|ACE|2 win, 1 lost|2/3|50.8|11.5/12.1/0|5/3|64.5/90.2|303.1/238.1|34.7/30.7|0.3/0|4/0/0|4096|5257|
|rookery|3|AVERAGE|2 win, 1 lost|2/3|41.8|2.5/15.3/0|5/2.6|61.1/88.2|431/241.5|6.2/3.6|0/0|5/0/0|6935|9642|
|siege|2|ACE|3 win|3/3|37.5|1.8/11.6/0|3/2.3|17.1/27.1|251.4/194|97.8/78.6|0/0|4/1/0|0|0|
|siege|2|AVERAGE|1 timeout, 2 lost|1/3|96.2|3.9/16.4/0|3/2.3|18.9/30.7|217.2/86.5|33.3/32.6|0/0|1/0/0|0|0|
|picket|2|ACE|3 win|3/3|42.7|4/10.8/0|3/2.1|53.4/138.6|282/232.1|100/50.6|0/0|3/0/0|0|0|
|picket|2|AVERAGE|2 lost, 1 win|1/3|89.4|0.2/14.7/0|3/2.4|44.4/112.1|279.6/98.9|33.3/33.3|0/0|2/1/0|0|0|
|skidbladnir|3|ACE|3 lost|0/3|37.6|6.6/10.2/0|7/4.8|119.9/80|160.4/89.9|0/0|0/0|1/0/0|0|0|
|skidbladnir|3|AVERAGE|3 lost|0/3|23.1|0.6/12.3/0|7/3.8|94.4/92.7|258.6/73.3|0/0|0/0|2/0/0|0|0|
|ash|1|ACE|3 win|3/3|79.1|0.1/41.8/7|1/0.9|0/4.4|51.4/47|100/93.8|0/0|0/0/0|300|247|
|ash|1|AVERAGE|3 win|3/3|95.1|0.6/56.1/7|1/0.9|0/1.5|62.4/52.5|100/100|0/0|0/0/0|306|192|
|rescue|1|ACE|2 timeout, 1 win|3/3|206.9|21.3/54.4/0.5|4/2.8|7/36.5|63.2/59.7|78.7/61.6|0/0|0/0/0|403|118|
|rescue|1|AVERAGE|3 lost|0/3|118.3|10.6/34/0|4/3|11.2/40|75.5/70.7|0/0|0/0|0/0/0|117|49|
|recorderRin|1|ACE|3 win|3/3|120.2|8.4/52.2/0.5|3/2|7.6/31.8|57.8/53.2|100/90.6|0/0|0/0/0|450|229|
|recorderRin|1|AVERAGE|3 win|3/3|108.7|11.5/36.8/0|3/2.2|6.5/34.3|68.6/63.8|67.8/52.6|0/0|0/0/0|630|354|
|recorderPaul|1|ACE|2 win, 1 timeout|3/3|194.6|25.4/40.6/1.6|5/3.2|9.6/49.5|70/65.6|93.5/34.6|0/0|0/0/0|484|146|
|recorderPaul|1|AVERAGE|3 lost|0/3|97.7|12.3/29/0|5/3.4|11.8/47.1|71.1/64.4|0/0|0/0|0/0/0|97|66|
|redwake|1|ACE|3 lost|0/3|33.4|5.3/13.5/0|3/2.9|85.9/106.4|34/31.5|0/0|0/0|0/0/0|75|152|
|redwake|1|AVERAGE|3 lost|0/3|25.8|1.4/15.2/0|3/3|47.9/173.3|46.3/41.7|0/0|0/0|0/0/0|0|0|
|kestrel|2|ACE|3 lost|0/3|27.7|6.8/0.5/0.2|11/9.6|156.6/142.5|251.1/227.1|0/0|2.7/0|0/0/0|198|424|
|kestrel|2|AVERAGE|3 lost|0/3|15.7|3.4/0.1/0|11/9.3|161.5/182.6|367.2/343.9|0/0|1/0|0/0/0|104|398|
|paul|2|ACE|1 Paul lost, 2 win|3/3|120.7|10.7/24.1/21.2|4/1.9|8.9/33.4|210.9/102.8|100/86.7|0/0|16/0/0|1122|557|
|paul|2|AVERAGE|2 lost, 1 timeout|1/3|224.3|5.6/21.6/33.5|4/1.9|11.5/82.7|245.2/36.3|33.3/33.3|0/0|6/1/0|564|157|
|courier|2|ACE|3 win|3/3|33|5.4/9.7/0|4/4|114.6/0|217.8/67|35.5/0.1|0/0|0/0/0|0|0|
|courier|2|AVERAGE|3 lost|0/3|25.8|0/13.1/0|4/4|70.3/0|186.1/2.9|0/0|0/0|0/0/0|0|0|
|relay|1|ACE|3 win|3/3|108.3|15.3/19.2/0|2/1.8|8.5/47.6|53.4/51.2|77.3/41.6|0/0|2/2/0|0|0|
|relay|1|AVERAGE|3 lost|0/3|58.3|6.5/19.5/0|2/1.9|17.2/54.6|41.7/39.6|0/0|0/0|1/1/0|0|0|
|beam|1|ACE|3 lost|0/3|100.1|34.1/7/0|4/2.6|48.6/104.9|46.3/44.6|0/0|1/1|2/1/0|226|76|
|beam|1|AVERAGE|3 lost|0/3|50.7|12.3/4.7/0|3/3|35.1/78.2|59.7/56.6|0/0|0/0.3|0/0/0|0|0|
|opportunist|2|ACE|3 win|3/3|29|8.5/3.5/0|4/2.8|6.2/33.6|154.8/63.2|100/90.5|0/0|3/1/0|1168|990|
|opportunist|2|AVERAGE|3 lost|0/3|52.7|8.5/3/0|3/2.6|33.4/137.9|246.4/44.3|0/0|0/0|1/0/0|568|613|
|sealed|2|ACE|3 win|3/3|83.5|18.1/5.5/1.4|3/2.4|19.6/101.9|240.9/124.8|99.9/32.5|0.3/0|13/1/0|3558|2609|
|sealed|2|AVERAGE|3 lost|0/3|55.9|8.4/3/0|3/2.8|23.8/105.7|216/42.2|0/0|0/0|1/0/0|428|451|
|fieldClaim|1|ACE|3 lost|0/3|132.4|29.5/6.7/0|4/2.9|32.5/134.4|63.9/62.1|0/0|0/0|3/1/0|298|106|
|fieldClaim|1|AVERAGE|3 lost|0/3|31.2|8/5.1/0|3/3|34.7/176|60.8/56.9|0/0|0/0|0/0/0|0|0|
|veilWarrant|2|ACE|3 win|3/3|41.4|6.8/9.8/6.1|4/2.1|12.4/83.4|233.1/160.6|100/91.1|0/0|3/0/6|33359|49410|
|veilWarrant|2|AVERAGE|3 lost|0/3|105.2|8.8/5/4.8|4/2.8|28.4/75.2|256.6/25|0/0|0/0|3/0/0|632|286|
|deckWarrant|3|ACE|3 win|3/3|76.6|10.3/20.1/9.6|4/2.3|27.4/41.1|240.7/137.3|95.2/45.1|0/3.7|10/1/4|79307|63169|
|deckWarrant|3|AVERAGE|3 lost|0/3|80.8|12.5/13.6/0|4/2.8|34/60|334.5/78.9|0/0|2/1|3/0/0|3846|2302|
|oldPlan1|2|ACE|3 win|3/3|21.7|1.7/12.9/3|2/1.4|8.2/77.6|177/140.1|100/94.8|0/0|3/0/3|28265|85059|
|oldPlan1|2|AVERAGE|3 win|3/3|31.8|2.3/12.9/0|3/1.8|29.3/120.7|241.1/97|75.2/25.1|0/0|3/0/3|28265|60521|
|oldPlan2|2|ACE|3 win|3/3|59.3|7.4/20.6/0.8|3/1.9|11.2/87.7|184.6/123.8|100/80.5|0/0|9/0/3|30911|31288|
|oldPlan2|2|AVERAGE|2 lost, 1 win|1/3|90.7|4.2/13.5/0|4/2.7|13.3/79.2|301.3/63.4|12.7/0|0/0|3/0/3|10761|7176|

<details>
<summary>Individual trials, including actions and arrival times</summary>

Events show idle, stationary, ever fleeing, still fleeing at the endpoint, unresolved and ordered withdrawals. Actions show missile rounds, break cues and seconds steering for cover. Arrivals give seconds and counts by internal hull ID. A shot is one physical projectile or beam. Hits count direct weapon impacts on ships, excluding rams and splash.

|Scene|Tier|Pilot|Seed|Result|s|Sight|Shot|Search/close/wait|Longest|Gaps|Peak/mean|Taken/near/fired/hit per min|Hull/shield/HP %|Alive|Escape|Events|Terrain self/NPC|Kill→end|Clear→end|cr/per min|Actions|Arrivals|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|bounty1|1|ACE|718|win|71.4|0|12.5|5.1/19/0|11.5|0|4/3|12.6/46.2/63.8/60.5|100/22.6/61.3|yes|—|4/0/0/0/0/3|0/0|—|0|15465/12990|4/5/0|0s (2 scrapper), 35s (2 scrapper)|
|bounty1|1|ACE|1501|suspended|101.8|0|11.7|6.9/24.9/0|11.2|0|3/2.1|20.6/44.8/73.7/70.1|96/48.4/72.2|yes|—|4/0/2/0/0/0|0/0|—|—|106/62|4/3/0|0s (2 scrapper), 31.4s (2 scrapper)|
|bounty1|1|ACE|9007|win|70|0|9.3|6/19.5/0|11.3|0|3/2.4|12.8/64.2/65.1/63.4|100/47.8/73.9|yes|—|3/0/0/0/0/2|0/0|—|0|15652/13406|4/5/0|0s (2 scrapper), 31.7s (2 scrapper)|
|bounty1|1|AVERAGE|718|lost|54.1|0|11.8|3.6/22.3/0|12.7|0|4/2.7|11.1/70.9/73.1/66.5|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|bounty1|1|AVERAGE|1501|lost|54.9|0|12.5|3.9/29.6/0|12.3|0|4/2.4|13.1/66.6/52.4/45.9|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|164/179|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|bounty1|1|AVERAGE|9007|win|66.5|0|10.4|3.4/18.1/0|12.3|0|3/2.4|9.9/87.5/84.8/81.2|33.9/6.1/20|yes|yes|4/0/1/0/0/2|0/0|—|0|15652/14115|0/0/0|0s (2 scrapper), 30.7s (2 scrapper)|
|sweep1|1|ACE|718|win|98.8|0|10.4|10.3/20.4/0|10.9|0|3/2|6.7/55.3/74.7/72.9|100/95.9/98|yes|—|4/0/1/0/0/0|0/0|—|0|15705/9541|4/3/0|0s (2 scrapper), 28.3s (2 scrapper)|
|sweep1|1|ACE|1501|win|97.3|0|11|10.1/24.8/0|11.9|0|3/2|5.5/61/77.1/75.2|100/57.1/78.5|yes|—|4/0/0/0/0/0|0/0|—|0|15811/9747|4/4/0|0s (2 scrapper), 30.8s (2 scrapper)|
|sweep1|1|ACE|9007|win|94|0|11.1|7.9/21.4/0|11.9|0|4/2.2|16/56.8/84.3/79.2|92.1/17.4/54.7|yes|—|4/0/2/0/0/0|0/0|—|0|15836/10110|4/3/0|0s (2 scrapper), 35s (2 scrapper)|
|sweep1|1|AVERAGE|718|win|106.5|0|11.1|4.6/13/0|12|0|4/2.3|13.5/65.9/83.3/82.2|20.4/1.3/10.9|yes|yes|4/0/2/0/0/0|0/0|—|0|15154/8533|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|sweep1|1|AVERAGE|1501|lost|86.5|0|12.6|7.9/19.8/0|13.6|0|4/2.8|9/56.9/63.8/61|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|212/147|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|sweep1|1|AVERAGE|9007|lost|63.3|0|12.4|5.6/15.2/0|13.3|0|4/2.7|19.9/75.9/66.4/64.5|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|125/119|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|nest1|1|ACE|718|win|117.4|0.6|11.7|15.7/34.7/0|12.8|0|3/1.9|7.2/41.9/69.5/64.4|100/81.3/90.6|yes|—|4/0/4/2/0/0|0/0|—|0|9966/5094|4/5/0|0s (2 scrapper), 29.9s (2 scrapper)|
|nest1|1|ACE|1501|win|163.9|0.6|11.8|13.8/26.5/0|12.8|0|4/2.3|9.5/37/56.4/55.6|100/100/100|yes|—|4/0/2/1/0/0|0/0|—|0|10293/3768|4/6/0|0s (2 scrapper), 35s (2 scrapper)|
|nest1|1|ACE|9007|win|141.4|0.6|11.8|13.9/25.4/0|12.7|0|4/2.3|8.1/42/71.3/68.7|100/85.1/92.5|yes|—|4/0/2/1/0/0|0/0|—|0|10263/4355|4/6/0|0s (2 scrapper), 35s (2 scrapper)|
|nest1|1|AVERAGE|718|lost|61.7|0.9|13.8|8.8/17.5/0|14.4|0|3/2.4|16.5/61.3/75.9/73.9|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|228/222|0/0/0|0s (2 scrapper), 30s (2 scrapper)|
|nest1|1|AVERAGE|1501|win|86.9|0.9|13.6|7.5/16.3/0|14.3|0|3/1.9|4.1/65.6/87/85.6|100/55.1/77.5|yes|yes|4/0/0/0/0/0|0/0|—|0|10491/7242|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|nest1|1|AVERAGE|9007|win|137.5|0.9|13.3|17.4/25.7/0|14.2|0|3/2.2|4.4/51.1/70.7/68.1|82.8/75.6/79.2|yes|yes|4/0/3/0/0/0|0/0|—|0|10278/4485|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|port1|1|ACE|718|win|77.5|0.8|11.7|8.6/23.5/0|12.6|0|3/1.7|10.8/24.8/77.5/73.6|100/100/100|yes|—|3/0/0/0/0/0|0/0|44|0|2861/2216|4/2/0|0s (2 scrapper), 23.9s (1 demon, 1 scrapper)|
|port1|1|ACE|1501|win|66.8|0.8|9.8|5/33.4/0|11.7|0|3/1.7|8.1/75.5/53.9/49.4|100/100/100|yes|—|2/0/2/1/0/0|0/0|16.6|0|2901/2607|4/2/0|0s (2 scrapper), 20.4s (2 demon)|
|port1|1|ACE|9007|win|65.2|0.8|11.3|8.2/20.1/0|12.3|0|3/2|19.3/30.4/60.8/58|100/72/86|yes|—|4/0/1/0/0/0|0/0|0|0|3115/2868|4/2/0|0s (2 scrapper), 23.8s (1 demon, 1 scrapper)|
|port1|1|AVERAGE|718|win|87.6|1.3|13|8.2/31.7/0|13.9|0|4/2|4.1/29.4/61.6/57.5|100/100/100|yes|yes|4/0/1/1/0/0|0/0|44.8|0|2626/1798|0/0/0|0s (2 scrapper), 35s (1 demon, 1 scrapper)|
|port1|1|AVERAGE|1501|win|90.4|1.3|11|5.9/42.5/0|21.9|0|3/1.6|7.3/50.5/50.5/46.5|100/100/100|yes|yes|4/0/0/0/0/0|0/0|0|0|2650/1759|0/0/0|0s (2 scrapper), 24.3s (2 demon)|
|port1|1|AVERAGE|9007|win|91.8|1.3|12.8|5.4/50.1/0.5|20.6|0.5|2/1.6|5.2/29.4/53.6/48.4|100/90.2/95.1|yes|yes|4/0/2/0/0/0|0/0|0|0|2726/1782|0/0/0|0s (2 scrapper), 32.7s (1 demon, 1 scrapper)|
|raid1|1|ACE|718|lost|173.9|6.3|9.6|29.4/6.7/0|10.3|0|4/3.2|26.9/101.4/59/57.3|0/0/0|no|—|4/0/1/0/0/0|0/0|—|—|146/50|4/11/0|0s (1 demon, 1 scrapper), 35s (2 scrapper)|
|raid1|1|ACE|1501|win|94.7|6.2|9.1|27.4/5/0|11|0|3/2|17.7/62.1/83.6/83|100/34.6/67.3|yes|—|3/0/2/0/0/0|0/0|—|0|547/346|4/4/0|0s (2 scrapper), 31.3s (2 scrapper)|
|raid1|1|ACE|9007|lost|139.8|5.9|14.6|21.5/16/0|12.4|0|4/3|26.2/134.7/61.4/59.6|0/0/0|no|—|4/0/0/0/0/0|0/0|—|—|203/87|4/10/0|0s (2 scrapper), 35s (2 demon)|
|raid1|1|AVERAGE|718|lost|53|6.9|10.4|14.4/5.6/0|11.3|0|4/2.7|15.9/140.4/47.6/45.3|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 demon, 1 scrapper), 35s (2 scrapper)|
|raid1|1|AVERAGE|1501|lost|61.6|6.9|10.1|14.6/7.1/0|12|0|4/2.6|13.6/69.1/64.3/62.3|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|187/182|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|raid1|1|AVERAGE|9007|lost|52.5|6.5|11.8|14.1/10.6/0|11.7|0|4/2.7|12.6/100.6/66.3/61.8|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 35s (2 demon)|
|hyper1|1|ACE|718|lost|96.9|6.8|10.1|23/9.7/0|10.8|0|4/2.8|17.3/129.4/52/48.3|0/0/0|no|—|4/0/0/0/0/0|0/0|—|—|199/123|4/10/0|0s (1 demon, 1 scrapper), 35s (2 scrapper)|
|hyper1|1|ACE|1501|lost|89.6|6.8|10.1|21.9/10.2/0|10.9|0|4/3.2|24.1/98.4/52.2/48.9|0/0/0|no|—|4/0/0/0/0/0|0/0|—|—|0/0|4/9/0|0s (1 scrapper, 1 demon), 35s (2 scrapper)|
|hyper1|1|ACE|9007|timeout|210|6.5|9.7|32.1/27.2/0|12.1|0|3/1.9|22.6/123.7/52.6/50.3|100/73.4/86.7|yes|—|4/0/1/1/1/0|0/0|—|—|313/89|4/7/0|0s (2 scrapper), 34.3s (2 demon)|
|hyper1|1|AVERAGE|718|lost|29.7|7.5|11.1|9.6/4.4/0|11.9|—|2/2|38.4/101.1/44.5/40.4|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 demon, 1 scrapper)|
|hyper1|1|AVERAGE|1501|lost|60.4|7.5|11.1|16.6/9.3/0|11.9|0|4/2.8|24.9/114.3/45.7/41.8|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 scrapper, 1 demon), 35s (2 scrapper)|
|hyper1|1|AVERAGE|9007|lost|55.8|7.2|10.8|13.3/12.9/0|12.4|0|3/2.4|10.8/101.1/66.7/66.7|0/0/0|no|yes|4/0/1/1/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 27.5s (2 demon)|
|bounty2|2|ACE|718|win|51.5|0|8.7|6.6/10.6/0|8.2|0|4/3.1|12.8/93.1/230.5/110.6|100/75.7/84.8|yes|—|5/0/1/0/0/3|0/0|—|0|33030/38457|16/5/0|0s (3 scrapper), 27.7s (1 demon, 2 scrapper)|
|bounty2|2|ACE|1501|suspended|113.4|0|8.1|5.8/12.9/45.6|45.6|0|4/1.4|6.9/66.1/152.3/79.9|100/100/100|yes|—|6/0/4/0/0/0|0/0|—|—|2806/1484|16/5/0|0s (3 scrapper), 37.7s (1 demon, 2 scrapper)|
|bounty2|2|ACE|9007|win|55.2|0|7.8|5.5/14.2/0|7.8|0|4/2.6|16.3/83.7/197.9/131.6|100/57.3/73.3|yes|—|4/0/1/0/0/2|0/0|30.9|0|33220/36120|16/5/0|0s (3 scrapper), 29.3s (1 demon, 2 scrapper)|
|bounty2|2|AVERAGE|718|lost|60.2|0|10|3.5/14.9/0|9.6|0|4/2.7|19.9/102.7/327.1/93.7|0/0/0|no|yes|5/0/0/0/0/0|0/0|—|—|1555/1551|0/0/0|0s (3 scrapper), 43s (1 demon, 2 scrapper)|
|bounty2|2|AVERAGE|1501|lost|96.6|0|9.7|4.9/17/0.6|9.7|0.6|3/2.7|16.8/101.8/276.3/75.8|0/0/0|no|yes|3/0/1/0/0/0|0/0|—|—|1567/973|0/0/0|0s (3 scrapper), 84.2s (1 demon, 2 scrapper)|
|bounty2|2|AVERAGE|9007|lost|64.9|0|9.3|0.1/11.2/0|9.3|0|4/2.6|17.6/121.2/308.9/69.4|0/0/0|no|yes|4/0/1/0/0/0|0/0|—|—|1056/977|0/0/0|0s (3 scrapper), 48.6s (1 demon, 2 scrapper)|
|sweep2|2|ACE|718|win|57.3|0|6.8|8.1/14.1/0|7.8|0|4/2.2|15.7/133/280.7/161.3|100/68.2/80.1|yes|—|0/0/3/0/0/0|0/0|30.3|0|34123/35741|16/5/0|0s (3 scrapper), 24.9s (1 demon, 2 scrapper)|
|sweep2|2|ACE|1501|win|72|0|8|8.1/12.7/0|8|0|4/2.4|21.7/72.5/278.4/128.4|100/36.4/60.2|yes|—|2/0/4/1/0/0|0/0|48.4|0|34087/28412|16/5/0|0s (3 scrapper), 28.6s (1 demon, 2 scrapper)|
|sweep2|2|ACE|9007|win|49.9|0|7.7|5.9/14.6/0.3|7.8|0.3|3/2.1|12/78.1/260.8/170.7|100/72.2/82.6|yes|—|1/0/2/0/0/0|0/0|40.6|0|34282/41207|16/3/0|0s (3 scrapper), 23s (1 demon, 2 scrapper)|
|sweep2|2|AVERAGE|718|lost|65.5|0|8.1|5.9/16.7/0|9.1|0|4/2.4|20.2/124.6/274.9/92.6|0/0/0|no|yes|3/0/2/0/0/0|0/0|—|—|1442/1322|0/0/0|0s (3 scrapper), 53.7s (1 demon, 2 scrapper)|
|sweep2|2|AVERAGE|1501|lost|74|0|9.2|3.2/13.3/0|9.2|0|4/2.6|24.3/72.1/331.5/63.2|0/0/0|no|yes|5/0/2/0/0/0|0/0|—|—|1178/955|0/0/0|0s (3 scrapper), 61.9s (1 demon, 2 scrapper)|
|sweep2|2|AVERAGE|9007|lost|71.9|0|8.7|1.8/9/0|9|0|4/3|20.9/57.6/337.8/60.1|0/0/0|no|yes|5/0/1/0/0/0|0/0|—|—|1167/973|0/0/0|0s (3 scrapper), 49.9s (1 demon, 2 scrapper)|
|nest2|2|ACE|718|win|57.4|0.3|8.7|8.7/11.8/0|8.6|0|4/2.6|7.3/82.6/272.8/170.4|100/82.5/89|yes|—|3/0/5/1/0/0|0/0|4|0|29595/30936|16/5/0|0s (3 scrapper), 26.2s (1 demon, 2 scrapper)|
|nest2|2|ACE|1501|win|50.9|0.3|8.9|6.8/13.8/0|8.9|0|4/2.5|20.1/59/261.9/172.3|100/48.9/68|yes|—|4/0/3/1/0/0|0/0|4|0|29057/34286|16/4/0|0s (3 scrapper), 23.9s (1 demon, 2 scrapper)|
|nest2|2|ACE|9007|win|67.2|0.3|7.7|10.1/12.5/0|8.7|0|4/2.4|12.5/80.4/234/136.6|100/70.2/81.4|yes|—|2/0/5/1/0/0|0/0|—|0|29777/26593|16/7/0|0s (3 scrapper), 35.9s (1 demon, 2 scrapper)|
|nest2|2|AVERAGE|718|lost|81.9|0.5|9.9|4.2/9.5/0|10.1|0|4/2.9|27.8/88.7/285.8/71.8|0/0/0|no|yes|6/0/1/0/0/0|0/0|—|—|1468/1076|0/0/0|0s (3 scrapper), 51.6s (1 demon, 2 scrapper)|
|nest2|2|AVERAGE|1501|lost|107.5|0.5|10.1|8.2/10/0|10.5|0|4/2.7|16.8/97.7/369.7/62|0/0/0|no|yes|6/0/4/0/0/0|0/0|—|—|2141/1196|0/0/0|0s (3 scrapper), 55.3s (1 demon, 2 scrapper)|
|nest2|2|AVERAGE|9007|win|88.4|0.5|9.4|4.5/13.3/0|10.3|0|4/2.3|14.9/102.5/337.3/99.1|45.5/11.5/24.3|yes|yes|5/0/4/2/0/0|0/0|—|0|29976/20346|0/0/0|0s (3 scrapper), 39.8s (1 demon, 2 scrapper)|
|port2|2|ACE|718|win|42.6|0.5|7|5/15.2/1.2|8.1|1.2|3/2.2|7/66.2/235.4/162.1|100/90.2/93.9|yes|—|1/0/3/0/0/0|0/0|5.5|0|4348/6129|16/3/0|0s (3 scrapper), 22.1s (1 demon, 2 scrapper)|
|port2|2|ACE|1501|win|50.9|0.5|8.3|4/13.4/0|8.1|0|4/2.4|11.8/41.2/199.1/135.5|100/88.1/92.5|yes|—|5/0/2/0/0/0|0/0|4.6|0|4289/5054|16/4/0|0s (3 scrapper), 24.3s (1 demon, 2 scrapper)|
|port2|2|ACE|9007|win|74.9|0.5|8.2|8.2/22.3/0|9.9|0|4/2.2|17.6/44.1/183.4/100.9|100/70.3/81.4|yes|—|3/0/2/0/0/0|0/0|0|0|4732/3791|16/5/0|0s (3 scrapper), 25s (1 demon, 2 scrapper)|
|port2|2|AVERAGE|718|win|71.6|0.7|8.2|7.1/22/0|8.8|0|4/2.5|23.5/67/310.7/45.2|9.3/9.1/9.2|yes|yes|5/0/3/0/0/0|0/0|1.1|0|2500/2094|0/0/0|0s (3 scrapper), 36s (1 demon, 2 scrapper)|
|port2|2|AVERAGE|1501|lost|59.7|0.7|9.7|5.5/11.7/0|9.4|0|4/2.7|38.2/92.4/297.3/18.1|0/0/0|no|yes|6/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (3 scrapper), 43.8s (1 demon, 2 scrapper)|
|port2|2|AVERAGE|9007|lost|73.6|0.7|9.7|3.5/12.8/0|9.6|0|4/2.8|22.8/49.7/295/40.7|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|530/432|0/0/0|0s (3 scrapper), 44.5s (1 demon, 2 scrapper)|
|raid2|2|ACE|718|win|50.4|4.8|7.4|14.2/5.8/0|7.7|0|4/2.5|4.8/95.3/279.9/184.6|100/87.3/92.1|yes|—|5/0/1/1/0/0|0/0|34|0|2724/3245|16/4/0|0s (1 demon, 2 scrapper), 26.5s (3 scrapper)|
|raid2|2|ACE|1501|win|62.5|4.6|6.7|17/6.7/0|7.7|0|4/2.4|23.1/67.2/238.2/152.7|100/78.3/86.4|yes|—|4/0/4/1/0/0|0/0|45.2|0|3975/3818|16/4/0|0s (2 scrapper, 1 demon), 21.8s (1 demon, 2 scrapper)|
|raid2|2|ACE|9007|win|77.6|4.4|8.3|16.1/7.3/0|7.5|0|4/2.4|13.9/75.7/220.3/146.8|100/82.3/88.9|yes|—|5/0/2/0/0/0|0/0|—|0|3627/2803|16/4/0|0s (1 scrapper, 2 demon), 27.5s (3 demon)|
|raid2|2|AVERAGE|718|lost|151.9|5.5|8.5|12/5.3/0|8.5|0|4/2.5|13/125.2/263.5/38.7|0/0/0|no|yes|6/0/2/0/0/0|0/0|—|—|1608/635|0/0/0|0s (1 demon, 2 scrapper), 132.5s (3 scrapper)|
|raid2|2|AVERAGE|1501|lost|39.2|5.3|7.8|7/3.4/0|8.8|—|3/2.7|42.8/175.9/307.5/45.9|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|438/670|0/0/0|0s (2 scrapper, 1 demon)|
|raid2|2|AVERAGE|9007|lost|53.6|5.1|12.5|7.1/3.4/0|8.5|—|3/2.4|22.4/179/372.6/51.5|0/0/0|no|yes|3/0/1/0/0/0|0/0|—|—|473/529|0/0/0|0s (1 scrapper, 2 demon)|
|hyper2|2|ACE|718|win|65.2|5.1|8.3|15.5/5.8/0|7.7|0|4/2.4|19.3/93.8/241.9/157.3|100/44.3/65.2|yes|—|5/0/3/1/0/0|0/0|40.7|0|3530/3247|16/6/0|0s (2 demon, 1 scrapper), 29.3s (3 scrapper)|
|hyper2|2|ACE|1501|win|83|5.1|8.8|16.4/5.4/0|7.8|0|4/2.5|15.2/138.1/240.8/130.9|100/46.2/66.3|yes|—|3/0/2/1/0/0|0/0|5.3|0|3365/2433|16/5/0|0s (1 scrapper, 2 demon), 34.2s (1 demon, 2 scrapper)|
|hyper2|2|ACE|9007|win|72|4.3|7.5|10.9/5.6/0|6.9|0|4/2|54.1/152.4/270.7/161.6|78.6/19.7/41.8|yes|—|1/0/3/0/0/0|0/0|—|0|5090/4240|16/4/0|0s (1 scrapper, 2 demon), 23.3s (3 demon)|
|hyper2|2|AVERAGE|718|lost|22.2|6|9|6/3/0|9|—|3/3|75.6/140.4/145.8/59.4|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 demon, 1 scrapper)|
|hyper2|2|AVERAGE|1501|lost|73.2|6|9|8.8/3/0|9.1|—|3/3|13.1/160.6/228.6/34.4|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 scrapper, 2 demon)|
|hyper2|2|AVERAGE|9007|lost|23.4|4.9|8.5|5.6/3/0|7.9|—|3/2.8|69.1/197.2/368.7/76.8|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|1212/3103|0/0/0|0s (1 scrapper, 2 demon)|
|bounty3|3|ACE|718|win|59.2|0|7.7|8.5/20.7/2|8.4|0/2|4/2.4|25.3/44.6/227/155.1|100/40.1/63.9|yes|—|0/0/2/0/0/2|0/0|19.6|0|83890/85024|32/7/0|0s (3 scrapper), 19.4s (3 scrapper), 41.6s (1 lancer, 2 scrapper)|
|bounty3|3|ACE|1501|win|62.5|0|7.9|11.2/21.4/3.8|10.4|2.1/1.7|3/2.4|15.4/40.3/255.5/158.5|100/54.4/72.5|yes|—|2/0/4/0/0/2|0/0|24.3|0|84228/80902|32/7/0|0s (3 scrapper), 21.8s (3 scrapper), 42.8s (1 lancer, 2 scrapper)|
|bounty3|3|ACE|9007|win|69.4|0|7.6|9.6/21.4/0.1|7.7|0.1/0|4/2.5|25.1/45.8/214.5/145.3|100/19.6/51.6|yes|—|4/0/3/0/0/2|0/0|19.3|0|84064/72695|32/7/0|0s (3 scrapper), 26.9s (3 scrapper), 48s (1 lancer, 2 scrapper)|
|bounty3|3|AVERAGE|718|lost|68.3|0|8.5|1.6/8.8/0|8.8|0|4/3.2|38.7/63.3/359.6/53.6|0/0/0|no|yes|4/0/2/1/0/0|0/0|—|—|738/649|0/0/0|0s (3 scrapper), 32.9s (3 scrapper)|
|bounty3|3|AVERAGE|1501|lost|32.8|0|9.4|0/8.5/0|8.5|—|3/2.8|89.7/113.5/353.4/51.3|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|604/1106|0/0/0|0s (3 scrapper)|
|bounty3|3|AVERAGE|9007|lost|106.5|0|8.9|8.8/12.3/0|9.1|0/0|4/2.8|19.2/68.8/440.8/82.3|0/0/0|no|yes|8/0/2/0/0/0|0/0|—|—|4413/2487|0/0/0|0s (3 scrapper), 50.3s (3 scrapper), 91.5s (1 lancer, 2 scrapper)|
|sweep3|3|ACE|718|win|68.3|0|6.7|6.5/21.1/4.7|9.8|2.5/2.2|3/2.2|11.4/64.1/324.1/190.6|100/75.9/85.5|yes|—|0/0/3/0/0/0|0/0|26.6|0|85023/74673|32/5/0|0s (3 scrapper), 19.4s (3 scrapper), 44s (1 lancer, 2 scrapper)|
|sweep3|3|ACE|1501|win|72.5|0|8.1|12.2/19.8/0.3|7.7|0/0.3|4/2.5|19/39.8/263.4/171.4|100/63.5/78|yes|—|6/0/6/1/0/0|0/0|2.5|0|84865/70282|32/8/0|0s (3 scrapper), 22.4s (3 scrapper), 45s (1 lancer, 2 scrapper)|
|sweep3|3|ACE|9007|win|83.4|0|8.2|8.8/20.8/4.5|9.8|1.8/2.8|3/2.3|26.6/36/286.4/156.9|100/12.9/47.5|yes|—|0/0/4/0/0/0|0/0|14.1|0|84954/61142|32/6/0|0s (3 scrapper), 23.7s (3 scrapper), 45.9s (1 lancer, 2 scrapper)|
|sweep3|3|AVERAGE|718|lost|84.7|0|7.9|5.3/17.3/0|9.7|0|3/2.6|34/94.2/335.8/53.8|0/0/0|no|yes|3/0/2/0/0/0|0/0|—|—|1982/1404|0/0/0|0s (3 scrapper), 70.8s (3 scrapper)|
|sweep3|3|AVERAGE|1501|lost|61.7|0|9.5|3.8/16.7/0|9|0/0|4/2.8|24.3/71.9/314.9/158.4|0/0/0|no|yes|6/0/5/1/0/0|1/0|—|—|5159/5014|0/0/0|0s (3 scrapper), 17.8s (3 scrapper), 46.5s (1 lancer, 2 scrapper)|
|sweep3|3|AVERAGE|9007|lost|101.3|0|9.4|9/19.9/0.9|10.3|0/0.9|4/2.7|25.5/63.4/412.2/96.5|0/0/0|no|yes|6/0/4/0/0/0|0/0|—|—|5957/3528|0/0/0|0s (3 scrapper), 41.2s (3 scrapper), 88.5s (1 lancer, 2 scrapper)|
|nest3|3|ACE|718|lost|72.7|0.3|7.8|12.4/20.8/1.1|8.3|0/1.1|4/2.6|67.7/118/198.1/119.7|0/0/0|no|—|4/0/3/0/0/0|0/0|—|—|8420/6951|32/9/0|0s (2 scrapper, 1 demon), 21.5s (2 demon, 1 scrapper), 63s (1 lancer, 1 scrapper, 1 demon)|
|nest3|3|ACE|1501|win|88.2|0.3|7.8|12.4/18.6/1.8|8.4|0/1.8|4/2.5|28.6/71.5/276.3/153.8|100/35.1/60.9|yes|—|2/0/7/0/0/0|0/0|41.6|0|74416/50652|32/10/0|0s (2 scrapper, 1 demon), 21.7s (2 demon, 1 scrapper), 51.2s (1 lancer, 1 scrapper, 1 demon)|
|nest3|3|ACE|9007|win|97.9|0.3|8.7|11.7/20.2/2.5|10.3|2.5/0|4/2.4|31.9/55.8/239/136.1|30.2/0/12|yes|—|2/0/4/0/0/0|1/0|56.2|0|75946/46545|32/8/0|0s (2 scrapper, 1 demon), 21.1s (2 demon, 1 scrapper), 46.6s (1 lancer, 1 scrapper, 1 demon)|
|nest3|3|AVERAGE|718|lost|47.9|0.5|9.8|4.8/13.7/0|9.9|0|4/2.5|57.7/129.1/397.4/157.9|0/0/0|no|yes|5/0/3/0/0/0|0/0|—|—|7968/9988|0/0/0|0s (2 scrapper, 1 demon), 26.5s (2 demon, 1 scrapper)|
|nest3|3|AVERAGE|1501|lost|31.6|0.5|9.7|3/8.7/0|9.2|—|3/2.9|60.8/76/258.5/62.7|0/0/0|no|yes|3/0/1/1/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper, 1 demon)|
|nest3|3|AVERAGE|9007|lost|59.9|0.5|10.5|6.9/16.8/0|9.3|0|4/2.4|37.1/113.3/423.9/110.2|0/0/0|no|yes|6/0/2/1/0/0|1/0|—|—|4139/4148|0/0/0|0s (2 scrapper, 1 demon), 30.5s (2 demon, 1 scrapper)|
|port3|3|ACE|718|win|67|0.5|8.1|7.2/22/1.1|8.8|1.1/0|4/2.2|16.1/57.3/211.2/128.9|100/93.1/95.8|yes|—|4/0/6/0/0/0|0/0|10.5|0|8017/7174|32/3/0|0s (3 scrapper), 23.1s (3 scrapper), 44.6s (1 demon, 2 scrapper)|
|port3|3|ACE|1501|win|62.6|0.5|9.1|8.1/20.6/1.4|9|0/1.4|4/2.2|18.2/20.1/238.5/129.3|100/74.3/84.5|yes|—|2/0/2/0/0/0|0/0|4.5|0|8443/8086|32/5/0|0s (3 scrapper), 15.5s (3 scrapper), 36.6s (1 demon, 2 scrapper)|
|port3|3|ACE|9007|win|58.6|0.5|7.9|9/21.7/1.7|8.7|0.7/1|3/2.2|24.6/59.4/243.5/143.3|100/63.4/77.9|yes|—|0/0/4/1/0/0|0/0|7.7|0|7432/7605|32/5/0|0s (3 scrapper), 20.9s (3 scrapper), 42.4s (1 demon, 2 scrapper)|
|port3|3|AVERAGE|718|lost|119.1|0.7|9.3|7.9/16.2/0|9.2|0/0/0|6/3|29.2/39.3/315.9/53.9|0/0/0|no|yes|6/0/1/0/0/0|0/0|—|—|4177/2104|0/0/0|0s (3 scrapper), 26.1s (3 scrapper), 67.1s (1 demon, 2 scrapper), 67.8s (1 lancer, 1 legionary)|
|port3|3|AVERAGE|1501|win|85.7|0.7|10.2|6/13.4/0|9.3|0/0/0|5/3.1|31.5/33.6/417.5/65.8|58/0/23.1|yes|yes|9/0/4/1/1/0|1/0|0|0|4612/3231|0/0/0|0s (3 scrapper), 21.9s (3 scrapper), 45.9s (1 demon, 2 scrapper), 49.3s (1 lancer)|
|port3|3|AVERAGE|9007|win|85.8|0.7|9.1|7.8/23.5/3.7|13.3|0/3.7|4/2.2|30.1/60.9/286.9/79.1|26.1/0.2/10.5|yes|yes|5/0/2/0/0/0|0/0|30.1|0|7482/5235|0/0/0|0s (3 scrapper), 27.5s (3 scrapper), 59.3s (1 demon, 2 scrapper)|
|raid3|3|ACE|718|win|82.2|4.7|7.2|25.5/8.2/2.6|9.8|1.8/0.8|3/2.4|57/100/295.7/154.1|49.8/2.6/21.4|yes|—|1/0/3/0/0/0|0/0|3.5|0|10246/7482|32/8/0|0s (2 demon, 1 scrapper), 23.7s (3 scrapper), 56.6s (1 demon, 2 scrapper)|
|raid3|3|ACE|1501|win|76.6|4.5|6.5|27.6/12.3/0|8.5|0/0|4/2.5|57.2/71.3/230.3/162.9|99.4/1.8/40.6|yes|—|5/0/4/0/0/0|0/0|40.3|0|9756/7642|32/8/7|0s (2 scrapper, 1 demon), 16.6s (2 demon, 1 scrapper), 54.7s (1 demon, 2 scrapper)|
|raid3|3|ACE|9007|win|74.1|3.9|10.1|30.4/9.7/0|12.1|0/0|4/2.5|43.7/95.5/264.8/180.6|43.5/1.6/18.2|yes|—|5/0/6/1/0/0|0/0|41.7|0|11324/9169|32/8/0|0s (3 demon), 17.1s (3 demon), 55.8s (3 demon)|
|raid3|3|AVERAGE|718|lost|52.6|5.4|8.3|9.1/2.9/0|8.3|0|4/2.6|63.8/145.9/251.9/58.1|0/0/0|no|yes|3/0/1/0/0/0|0/0|—|—|1944/2216|0/0/0|0s (2 demon, 1 scrapper), 50.7s (3 scrapper)|
|raid3|3|AVERAGE|1501|lost|60|5.2|7.7|10/6.6/0|8.6|0|4/3|42/160.1/425.2/98.1|0/0/0|no|yes|5/0/3/1/0/0|0/0|—|—|2063/2064|0/0/0|0s (2 scrapper, 1 demon), 19.8s (2 demon, 1 scrapper)|
|raid3|3|AVERAGE|9007|lost|56.4|4.4|11.3|11.3/7/0|7.3|0|4/2.8|60.7/156.5/322.5/94.7|0/0/0|no|yes|6/0/1/0/0/0|0/0|—|—|4861/5174|0/0/0|0s (3 demon), 41.8s (3 demon)|
|hyper3|3|ACE|718|lost|76.5|4.9|9.5|27.6/7.4/1.7|9.8|1.7/0|4/2.6|83.9/116.8/266.6/145.9|0/0/0|no|—|4/0/3/0/0/0|0/0|—|—|9665/7579|32/10/7|0s (3 demon), 29.9s (3 scrapper), 57s (1 demon, 2 scrapper)|
|hyper3|3|ACE|1501|win|65.5|4.9|8.6|17/7.8/0|7.6|0/0|4/2.4|64.1/150.2/351.8/211.6|100/21.5/52.7|yes|—|5/0/5/0/0/0|0/0|30.9|0|11778/10789|32/4/0|0s (1 scrapper, 2 demon), 19.4s (2 demon, 1 scrapper), 39.5s (1 demon, 2 scrapper)|
|hyper3|3|ACE|9007|lost|83.3|4.2|7.3|27/7.4/0.4|8.8|0.4/0|4/2.8|64.1/110.2/236.9/133.2|0/0/0|no|—|4/0/4/0/0/0|0/0|—|—|6953/5007|32/9/14|0s (3 demon), 15.4s (3 demon), 51s (3 demon)|
|hyper3|3|AVERAGE|718|lost|29.2|5.8|9|6.3/2.9/0|8.8|—|3/2.9|55.5/263.3/176.9/61.7|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|1205/2479|0/0/0|0s (3 demon)|
|hyper3|3|AVERAGE|1501|lost|42.3|5.9|9|8.6/4.4/0|8.8|0|4/3|79.4/187.2/333.3/122|0/0/0|no|yes|4/0/2/1/0/0|0/0|—|—|3662/5194|0/0/0|0s (1 scrapper, 2 demon), 18.2s (2 demon, 1 scrapper)|
|hyper3|3|AVERAGE|9007|lost|35.2|4.8|8.3|6.1/2.9/0|7.7|0|4/3.1|88.6/173.9/248.9/146.6|0/0/0|no|yes|5/0/2/1/0/0|0/0|—|—|2292/3907|0/0/0|0s (3 demon), 17.2s (3 demon)|
|belt|1|ACE|718|win|67.9|0.9|12.7|8.3/15.8/0|12.6|0|3/2.6|12.4/31.8/56.6/54.8|100/26.2/63.1|yes|—|4/0/0/0/0/2|0/0|—|0|16003/14148|4/5/0|0s (2 scrapper), 23s (2 scrapper)|
|belt|1|ACE|1501|lost|65.1|0.9|10.4|10.3/22.4/0|11.4|0|4/2.9|34.1/71.9/53.4/49.8|0/0/0|no|—|4/0/0/0/0/0|0/0|—|—|0/0|4/6/7|0s (2 scrapper), 35.5s (2 scrapper)|
|belt|1|ACE|9007|win|67|0.9|11.3|7.5/17.9/0|12.4|0|3/2.4|8.9/54.6/67.1/66.2|100/83.7/91.9|yes|—|4/0/0/0/0/2|0/0|—|0|16025/14340|4/4/0|0s (2 scrapper), 30.1s (2 scrapper)|
|belt|1|AVERAGE|718|win|64.6|1.6|13.5|4.3/18.9/0|13.9|0|4/2.9|5.6/62.2/65/61.3|100/2.4/51.2|yes|no|4/0/1/0/0/3|0/0|—|0|15840/14716|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|belt|1|AVERAGE|1501|lost|55.5|1.6|12.2|12.2/18.4/0|13.1|0|3/2.3|20.5/64.8/62.7/58.3|0/0/0|no|no|4/0/1/0/0/0|1/0|—|—|176/190|0/0/0|0s (2 scrapper), 32.5s (2 scrapper)|
|belt|1|AVERAGE|9007|win|62.9|1.5|12.7|5/23.9/0|13.8|0|3/2.4|5.7/48.6/74.4/70.6|100/46.3/73.2|yes|no|4/0/0/0/0/2|0/0|—|0|16025/15286|0/0/0|0s (2 scrapper), 29.9s (2 scrapper)|
|graveyard|1|ACE|718|lost|85.8|0|10.4|13.5/35.5/0|17.1|0|4/3.2|26.6/48.3/44.1/41.3|0/0/0|no|—|4/0/0/0/0/0|1/0|—|—|0/0|4/9/7|0s (2 scrapper), 35s (2 scrapper)|
|graveyard|1|ACE|1501|win|63.2|0|10.2|6.8/17.7/0|11.1|0|3/2.4|7.6/87.4/78.8/76|100/69.4/84.7|yes|—|4/0/0/0/0/2|0/0|38.4|0|15971/15170|4/5/0|0s (2 scrapper), 29.2s (2 scrapper)|
|graveyard|1|ACE|9007|win|63.4|0|10.5|4.3/18.1/0|12.4|0|3/2.3|12.3/88.1/70.1/65.4|100/69.6/84.8|yes|—|4/0/0/0/0/2|0/0|32.8|0|15983/15138|4/1/0|0s (2 scrapper), 35s (1 scrapper, 1 demon)|
|graveyard|1|AVERAGE|718|lost|49.1|0|12.4|1.5/20.7/0|12.3|0|4/2.6|18.3/35.5/63.6/59.9|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|graveyard|1|AVERAGE|1501|lost|59.9|0|11.3|2.4/17.9/0|12.2|0|4/2.8|10/55.1/77.2/73.1|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|graveyard|1|AVERAGE|9007|win|72.5|0|11.8|2.7/32.5/0|13.7|0|4/3|8.3/100.2/56.3/53|4.8/0.3/2.5|yes|yes|4/0/0/0/0/3|0/0|—|0|15840/13112|0/0/0|0s (2 scrapper), 35s (1 scrapper, 1 demon)|
|rings|3|ACE|718|win|61.9|0.5|7.3|9.3/21.4/4.8|10.1|2.1/2.6|3/2.4|15.5/40.7/231.8/157.1|100/62.5/77.4|yes|—|2/0/5/0/0/2|0/0|37.7|0|84477/81928|32/5/0|0s (3 scrapper), 25.8s (3 scrapper), 46.6s (1 lancer, 2 scrapper)|
|rings|3|ACE|1501|win|63.5|0.5|8.8|10.9/21.2/2.8|10.6|2.1/0.7|3/2.4|28.3/28.3/266.4/155.9|100/68.1/80.8|yes|—|5/0/3/0/0/2|2/0|21.5|0|84306/79638|32/5/0|0s (3 scrapper), 24s (3 scrapper), 44.9s (1 lancer, 2 scrapper)|
|rings|3|ACE|9007|win|60.8|0.5|8.8|9.9/21/2.5|10.7|2.5/0|4/2.5|42.4/67.1/212.2/148|100/16.5/49.7|yes|—|4/0/2/0/0/2|0/0|13.9|0|84039/82933|32/6/0|0s (3 scrapper), 24.3s (3 scrapper), 45.5s (1 lancer, 2 scrapper)|
|rings|3|AVERAGE|718|lost|78.6|0.8|9.3|3.9/13.2/0|9.4|0|4/2.7|26.7/59.5/409.1/69.5|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|2521/1924|0/0/0|0s (3 scrapper), 52.5s (3 scrapper)|
|rings|3|AVERAGE|1501|lost|77.5|0.8|10.2|3.1/11.2/0|9.4|0|4/2.7|31.7/66.6/421.2/85.2|0/0/0|no|yes|6/0/0/0/0/0|0/0|—|—|2474/1915|0/0/0|0s (3 scrapper), 60.3s (3 scrapper)|
|rings|3|AVERAGE|9007|lost|95.3|0.8|8.7|4.1/20.7/0|9.4|0/0|4/2.4|25.8/83.2/371/93.2|0/0/0|no|yes|7/0/1/0/0/0|0/0|—|—|5654/3562|0/0/0|0s (3 scrapper), 40.6s (3 scrapper), 84.4s (1 lancer, 2 scrapper)|
|crucible|3|ACE|718|win|78.3|11.4|19.1|17.4/19.3/12.8|20|0/2.5|4/2.3|2.3/31.4/180/123.3|99/79.9/87.5|yes|—|7/0/3/0/0/2|12/0|12.4|0|84038/64383|32/2/0|10.3s (3 scrapper), 32s (3 scrapper), 61.1s (1 lancer, 2 scrapper)|
|crucible|3|ACE|1501|win|84.4|11.5|19.3|11.4/23.1/13.5|20|0.2/3|3/2.1|19.2/37.7/208.3/124.4|100/49.1/69.3|yes|—|3/0/3/0/0/2|0/0|26.1|0|84084/59787|32/7/0|10.3s (3 scrapper), 40s (3 scrapper), 61s (1 lancer, 2 scrapper)|
|crucible|3|ACE|9007|win|84.2|11.5|20.7|10.7/22.7/17.7|20.7|5.4/2|3/2|22.1/17.8/211.6/122.5|100/43.8/66.1|yes|—|4/0/0/0/0/2|0/0|23.6|0|84080/59903|32/6/0|10.3s (3 scrapper), 39.1s (3 scrapper), 62.5s (1 lancer, 2 scrapper)|
|crucible|3|AVERAGE|718|lost|113.8|12.3|20.7|5.9/18.3/14.7|21.6|0/4.3|4/2.2|23.7/54.3/355.8/82.2|0/0/0|no|no|6/0/3/0/0/0|0/0|—|—|5399/2846|0/0/0|10.3s (3 scrapper), 44.9s (3 scrapper), 104.6s (1 lancer, 2 scrapper)|
|crucible|3|AVERAGE|1501|lost|74.7|12.3|21.3|10.4/16.5/12.2|21.5|1.8|3/2.2|31.3/61.8/289.2/82.7|0/0/0|no|no|6/0/2/0/0/0|3/0|—|—|3247/2608|0/0/0|10.3s (3 scrapper), 34.8s (3 scrapper)|
|crucible|3|AVERAGE|9007|lost|133.6|12.3|21.9|11.4/15.7/10.3|22.4|0/0|4/2.8|18.9/41.3/331.8/74.1|0/0/0|no|no|9/0/2/0/0/0|0/0|—|—|4754/2135|0/0/0|10.3s (3 scrapper), 55.5s (3 scrapper), 121.4s (1 lancer, 2 scrapper)|
|drydock|1|ACE|718|suspended|114.3|0.3|10|14/31.3/0|13.2|0|3/2.3|9.4/39.9/70.9/67.7|100/92.3/96.2|yes|—|4/0/2/0/0/0|0/0|—|—|180/94|4/6/0|0s (2 scrapper), 29.4s (2 scrapper)|
|drydock|1|ACE|1501|lost|87.9|0.2|11|12.5/39.3/0|17.9|0|4/3.2|17.7/77.8/35.5/31.4|0/0/0|no|—|4/0/0/0/0/0|0/0|—|—|0/0|4/10/0|0s (2 scrapper), 35s (2 scrapper)|
|drydock|1|ACE|9007|lost|100.8|1.7|10.3|28.5/18.6/0|12.4|0|3/2.7|24.4/57.2/46.4/43.5|0/0/0|no|—|4/0/1/0/0/0|2/0|—|—|0/0|4/5/21|0s (2 scrapper), 29.8s (2 scrapper)|
|drydock|1|AVERAGE|718|lost|52.9|0.4|11|1.8/20.4/0|11.9|0|3/2.3|14.8/54.5/74.9/70.4|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|180/204|0/0/0|0s (2 scrapper), 30.2s (2 scrapper)|
|drydock|1|AVERAGE|1501|lost|62|0.3|12.3|4/22.1/0|13.2|0|3/2.4|14.5/84.1/75.4/69.6|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|265/256|0/0/0|0s (2 scrapper), 33.5s (2 scrapper)|
|drydock|1|AVERAGE|9007|lost|52.5|3.1|12.2|4.2/21.7/0|14.1|0|4/2.7|11.4/112.1/50.3/43.5|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|minefield|1|ACE|718|win|67.2|0|10|8.3/18.1/0|11.2|0|3/2.6|8.9/39.3/68.7/65.2|100/55/77.5|yes|—|4/0/1/0/0/2|0/0|—|0|15840/14139|4/3/0|0s (2 scrapper), 23.1s (2 scrapper)|
|minefield|1|ACE|1501|suspended|114|0|11.6|9.4/34.1/0|14|0|3/2.4|15.3/77.9/76.3/71.6|100/9.5/54.7|yes|—|4/0/1/0/0/0|0/0|—|—|139/73|4/6/0|0s (2 scrapper), 25.3s (2 scrapper)|
|minefield|1|ACE|9007|win|61.6|0|10.6|10.9/15.3/0|11.8|0|3/2.4|6.8/76.9/58.4/55.5|100/97/98.5|yes|—|4/0/0/0/0/2|0/0|—|0|15991/15571|4/2/0|0s (2 scrapper), 35s (1 scrapper, 1 demon)|
|minefield|1|AVERAGE|718|lost|71|0|11.8|0/37.4/0|13.4|0|4/3|10.1/52.4/65.9/57.4|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 35s (2 scrapper)|
|minefield|1|AVERAGE|1501|lost|56.7|0|12.8|3/21.1/0|12.7|0|3/2.3|14.8/68.8/74.1/67.7|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|167/177|0/0/0|0s (2 scrapper), 33s (2 scrapper)|
|minefield|1|AVERAGE|9007|lost|48.6|0|11.8|1.1/23.2/0|12.8|0|4/2.6|13.6/86.3/49.3/44.4|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 35s (1 scrapper, 1 demon)|
|thunderhead|3|ACE|718|win|128.7|6.8|10.1|57.6/1/2.1|11.3|0/2.1|4/2.5|20.5/33.6/188.3/103.9|100/58.9/75.2|yes|—|9/0/3/0/0/0|0/3|43.4|0|9894/4612|32/3/0|0s (1 lancer, 1 demon, 1 scrapper), 43.3s (3 scrapper), 87.1s (3 scrapper)|
|thunderhead|3|ACE|1501|win|123.6|10.4|41.3|61.8/2.9/0|21.5|0/0|4/2.5|10.7/41.7/198/102.9|100/74.4/84.6|yes|—|9/0/4/1/0/0|0/0|7.8|0|8970/4353|28/2/0|0s (1 demon, 2 scrapper), 58.2s (1 demon, 2 scrapper), 93.6s (1 demon, 2 scrapper)|
|thunderhead|3|ACE|9007|win|97.2|9.9|11.5|35.3/5.1/1.9|9.9|0/1.9|4/2.3|28.4/122.2/281.4/150.6|100/57.6/74.4|yes|—|5/0/6/0/0/0|0/0|54.6|0|10499/6480|32/3/0|0s (1 scrapper, 2 demon), 40.1s (3 demon), 73.2s (2 demon, 1 scrapper)|
|thunderhead|3|AVERAGE|718|lost|106.3|10.9|11|42/0/0|10.9|0/0|4/2.9|35/56.4/232/67.2|0/0/0|no|yes|6/0/1/0/0/0|0/7|—|—|6153/3473|0/0/0|0s (1 lancer, 1 demon, 1 scrapper), 38.4s (3 scrapper), 101.3s (3 scrapper)|
|thunderhead|3|AVERAGE|1501|lost|108.7|11.8|21.1|61.8/0.1/0|25.4|0|4/2.7|14.4/29.8/221.4/47.5|0/0/0|no|yes|6/0/1/0/0/0|4/0|—|—|4235/2338|0/0/0|0s (1 demon, 2 scrapper), 94.2s (1 demon, 2 scrapper)|
|thunderhead|3|AVERAGE|9007|timeout|210|15.9|14.1|66.2/0/0|15.9|0/0|4/2.5|16.6/58/242.3/77.4|16.6/8.6/11.8|yes|yes|9/0/2/0/1/0|0/0|—|—|10744/3070|0/0/0|0s (1 scrapper, 2 demon), 69.5s (3 demon), 157.3s (2 demon, 1 scrapper)|
|veil|2|ACE|718|win|15.9|7.3|7.7|7.3/0.4/0|7.7|—|1/1|0/26.3/248.3/112.9|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|12/0/0|0s (1 demon)|
|veil|2|ACE|1501|win|9.9|7.1|7.4|7.1/1.2/0|8.3|—|1/1|0/0/205/132.7|100/100/100|yes|—|0/0/1/0/0/0|0/0|—|0|0/0|4/0/0|0s (1 scrapper)|
|veil|2|ACE|9007|win|13.9|9.4|8.3|9.4/0/0|9.4|—|1/1|0/77.4/120.4/111.8|100/100/100|yes|—|0/0/0/0/0/0|0/0|0|0|308/1325|4/0/0|0s (1 scrapper)|
|veil|2|AVERAGE|718|win|21.8|9.4|8.9|9.7/0/0|9.4|—|1/1|2.8/148.6/222.9/82.6|100/95.4/97.1|yes|yes|0/0/0/0/0/0|0/0|—|0|0/0|0/0/0|0s (1 demon)|
|veil|2|AVERAGE|1501|win|12.5|9.6|9.8|9.6/0.3/0|9.8|—|1/1|0/19.2/206.1/81.5|100/100/100|yes|yes|0/0/1/1/0/0|0/0|—|0|0/0|0/0/0|0s (1 scrapper)|
|veil|2|AVERAGE|9007|win|17.9|11|9.9|11/0/0|11|—|1/1|0/60.4/151/60.4|100/100/100|yes|yes|0/0/1/1/0/0|0/0|—|0|0/0|0/0/0|0s (1 scrapper)|
|mourning-ledger|1|ACE|718|win|28.6|1.1|9|3.2/9.4/2|10.6|—|1/0.9|25.2/98.7/65.1/63|100/77.5/88.8|yes|—|0/0/0/0/0/0|0/0|—|2|6140/12896|3/1/0|0s (1 demon)|
|mourning-ledger|1|ACE|1501|win|144.5|0.6|8.8|7.3/18.2/91.8|99.6|89.8|1/0.4|29.1/22.8/29.1/28.6|100/7.4/53.7|yes|—|0/0/1/0/0/0|0/0|—|2|6140/2549|4/2/0|0s (1 demon), 114.2s (1 demon)|
|mourning-ledger|1|ACE|9007|win|33.7|0.4|8.7|3.3/9.2/2|9.6|—|1/0.9|65.9/73.1/69.5/67.7|100/36.4/68.2|yes|—|0/0/0/0/0/0|0/0|—|2|6140/10943|3/1/0|0s (1 demon)|
|mourning-ledger|1|AVERAGE|718|lost|27|2|9.8|5.8/9.5/0|11.6|—|1/1|75.5/79.9/75.5/71|0/0/0|no|yes|0/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 demon)|
|mourning-ledger|1|AVERAGE|1501|win|49.8|0.9|9.4|7.1/25.7/2|16.1|—|1/1|32.5/60.2/60.2/55.4|73.8/8.1/41|yes|yes|1/0/0/0/0/0|0/0|—|2|6140/7395|0/0/0|0s (1 demon)|
|mourning-ledger|1|AVERAGE|9007|win|27.8|0.7|9.3|3.1/9.7/2|10.4|—|1/0.9|41/79.9/95/90.6|63/2.8/32.9|yes|yes|0/0/0/0/0/0|0/0|—|2|6140/13252|0/0/0|0s (1 demon)|
|foundry-audit|1|ACE|718|win|72.7|1.7|9.9|6.7/24.4/4.5|13.4|—|2/1.3|2.5/30.5/60.2/55.3|100/100/100|yes|—|1/0/1/0/0/0|0/0|—|4.5|7540/6220|4/2/0|0s (2 scrapper)|
|foundry-audit|1|ACE|1501|win|27.4|1.3|11.7|4.3/11.4/0|12.7|—|2/1.9|2.2/48.2/54.8/48.2|100/95.6/97.8|yes|—|2/0/0/0/1/0|0/0|—|0|7440/16302|3/1/0|0s (2 scrapper)|
|foundry-audit|1|ACE|9007|win|54.6|1.2|10.3|6.3/11.6/2|11.2|—|2/1.6|4.4/74.7/68.1/65.9|100/100/100|yes|—|2/0/0/0/0/0|0/0|—|2|7668/8419|4/2/0|0s (1 scrapper, 1 demon)|
|foundry-audit|1|AVERAGE|718|win|67.7|3.4|11.4|9.3/18.8/2|13.3|—|2/1.9|9.8/26.6/65.6/63.8|59.9/0/29.9|yes|yes|2/0/2/1/0/0|0/0|—|2|7440/6597|0/0/0|0s (2 scrapper)|
|foundry-audit|1|AVERAGE|1501|win|36.4|2.3|13.2|3.3/11.8/0|14.1|—|2/1.9|8.2/140/59.3/56|100/52.1/76.1|yes|yes|2/0/1/0/1/0|0/0|—|0|7440/12258|0/0/0|0s (2 scrapper)|
|foundry-audit|1|AVERAGE|9007|win|70.5|2|11.3|4.5/25.8/2|15.7|—|2/1.4|1.7/28.1/78.2/74|100/100/100|yes|yes|2/0/0/0/0/0|0/0|—|2|7668/6521|0/0/0|0s (1 scrapper, 1 demon)|
|quiet-signal|3|ACE|718|win|13.4|0.3|6.8|3.1/7.5/0|7.8|—|2/2|13.4/80.5/129.7/98.4|100/96.2/97.7|yes|—|0/0/1/0/1/0|0/0|0|0|9000/40248|8/2/0|0s (2 scrapper)|
|quiet-signal|3|ACE|1501|win|13.5|0.6|8.2|2.1/7.7/0|8.2|—|2/2|31/57.6/106.4/97.5|100/81.2/88.7|yes|—|0/0/0/0/1/0|0/0|0|0|9000/39901|8/1/0|0s (2 scrapper)|
|quiet-signal|3|ACE|9007|win|22.2|0.8|7.7|3.4/6.9/2|7.7|—|2/1.6|48.6/67.5/218.8/110.7|100/71.3/82.7|yes|—|0/0/0/0/0/0|0/0|—|2|10668/28811|12/1/0|0s (1 scrapper, 1 demon)|
|quiet-signal|3|AVERAGE|718|win|84.3|0.5|8.1|1.7/8.5/48.8|48.8|—|2/0.6|7.8/29.2/96.8/32.7|100/100/100|yes|yes|1/0/2/0/0/0|0/0|—|48.8|10000/7117|0/0/0|0s (2 scrapper)|
|quiet-signal|3|AVERAGE|1501|win|14.8|0.9|9.6|0.9/8.8/0|9.7|—|2/1.9|12.2/56.9/215.6/81.4|100/72.4/83.4|yes|yes|1/0/0/0/1/0|0/0|—|0|9360/38075|0/0/0|0s (2 scrapper)|
|quiet-signal|3|AVERAGE|9007|win|25.9|1.2|9.2|3.3/8/2|9.2|—|2/1.7|62.6/74.2/229.5/104.3|100/26.5/55.7|yes|yes|1/0/0/0/0/0|0/0|—|2|10668/24729|0/0/0|0s (1 scrapper, 1 demon)|
|cinder-crown|3|ACE|718|win|12.2|0|11.6|0.3/6.5/0|6.5|—|2/2|0/0/231.8/152.9|100/100/100|yes|—|2/0/1/0/1/0|0/0|0|0|9950/49068|8/0/0|0s (2 demon)|
|cinder-crown|3|ACE|1501|win|12.8|0.3|7|2/6.7/0|7|—|2/2|4.7/155.1/267.9/126.9|100/91.8/95.1|yes|—|1/0/0/0/1/0|0/0|0|0|9950/46762|8/1/0|0s (2 demon)|
|cinder-crown|3|ACE|9007|win|15|0|7.6|1.5/6.5/0|6.5|—|2/1.9|44/128.1/320.4/120.1|100/78.6/87.1|yes|—|1/0/1/0/1/0|0/0|0|0|9950/39844|12/1/0|0s (2 demon)|
|cinder-crown|3|AVERAGE|718|win|55.7|0|18.6|1/7.6/0|7.6|—|2/2|1.1/39.8/128.1/38.8|100/100/100|yes|yes|2/0/0/0/1/0|0/0|—|0|10220/11002|0/0/0|0s (2 demon)|
|cinder-crown|3|AVERAGE|1501|win|174.8|0.5|8.2|2.4/7.7/127.1|127.1|—|2/0.4|11/20.3/87.5/19.6|100/100/100|yes|yes|1/0/1/0/0/0|0/0|—|127.1|12014/4124|0/0/0|0s (2 demon)|
|cinder-crown|3|AVERAGE|9007|win|28.6|0|8.6|1.4/7.6/0|7.6|—|2/1.9|48.2/79.7/155.2/77.6|100/23.9/54.1|yes|yes|1/0/0/0/1/0|0/0|—|0|10220/21428|0/0/0|0s (2 demon)|
|driftglass|1|ACE|718|win|60.9|0|1.6|5.6/16.8/0.3|16.8|—|2/1.2|29.6/50.2/57.1/54.2|67.7/62.8/65.2|yes|—|1/0/0/0/0/0|0/0|—|0.3|0/0|4/2/0|0s (1 wayfarer, 1 talon)|
|driftglass|1|ACE|1501|win|42.9|0|1.3|2.8/5.7/0.5|6.2|—|2/1.2|18.2/69.9/95.1/92.3|100/72.2/86.1|yes|—|1/0/0/0/0/0|0/0|32.5|0.5|0/0|4/1/0|0s (1 wayfarer, 1 talon)|
|driftglass|1|ACE|9007|win|39.4|0|2.5|4.9/0.9/0.3|1.6|—|2/1.8|95.9/32/103.6/102|35.5/2.1/18.8|yes|—|0/0/0/0/0/0|0/0|—|0.3|0/0|4/2/0|0s (1 wayfarer, 1 talon)|
|driftglass|1|AVERAGE|718|win|66.4|0|1.6|16.6/19.3/0.5|16.6|—|2/1.1|9/56.9/68.7/65.1|67.9/51.7/59.8|yes|yes|1/0/1/0/0/0|0/0|—|0.5|0/0|0/0/0|0s (1 wayfarer, 1 talon)|
|driftglass|1|AVERAGE|1501|lost|61|0|1.3|10.5/17/0|17|—|2/1.2|20.7/68.9/76.8/74.8|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 wayfarer, 1 talon)|
|driftglass|1|AVERAGE|9007|lost|35.7|0|2.5|5/0/0|1.9|—|2/1.3|53.8/63.9/97.5/97.5|0/0/0|no|yes|0/0/1/1/0/0|0/0|—|—|0/0|0/0/0|0s (1 wayfarer, 1 talon)|
|shakedown|2|ACE|718|win|78.2|4.8|8.1|13.6/6/0|7.4|0|4/2.6|18.4/73.7/228.7/120.5|100/40.4/62.7|yes|—|5/0/2/0/0/0|0/0|33.3|0|3006/2307|16/5/0|0s (1 demon, 2 scrapper), 34.4s (3 scrapper)|
|shakedown|2|ACE|1501|win|77.4|4.6|8.3|22.4/3.4/0|7.7|0|4/2.6|34.1/80.6/224.7/129.4|98.2/9.5/42.7|yes|—|5/0/3/1/0/0|0/0|59|0|3476/2693|16/6/7|0s (2 scrapper, 1 demon), 23.4s (1 demon, 2 scrapper)|
|shakedown|2|ACE|9007|win|67.5|4.4|8.3|15.2/7.4/0|7.5|0|4/2.3|25.8/149.3/229.3/156.4|100/43.7/64.8|yes|—|5/0/3/1/0/0|0/0|—|0|3878/3447|16/4/0|0s (1 scrapper, 2 demon), 29.6s (3 demon)|
|shakedown|2|AVERAGE|718|lost|119.4|5.5|11.9|10/3/0|8.5|0|4/3|17.1/141.2/315.5/41.2|0/0/0|no|yes|6/0/0/0/0/0|0/0|—|—|943/474|0/0/0|0s (1 demon, 2 scrapper), 96.4s (3 scrapper)|
|shakedown|2|AVERAGE|1501|lost|39.1|5.3|12.6|5.7/4/0|8.8|—|3/2.9|36.8/130.4/267/49.1|0/0/0|no|yes|3/0/1/0/0/0|0/0|—|—|438/672|0/0/0|0s (2 scrapper, 1 demon)|
|shakedown|2|AVERAGE|9007|lost|47.9|5.1|12.5|6.9/3.4/0|8.5|—|3/2.7|18.8/216.6/276.6/37.6|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|473/592|0/0/0|0s (1 scrapper, 2 demon)|
|gold|1|ACE|718|win|187.6|6.3|13.4|30.1/23.4/0|13.4|0|4/2.3|19.2/65.2/68.8/67.2|10.7/70.9/40.8|yes|—|6/0/3/0/0/0|0/1|—|0|280/90|4/10/0|0s (1 demon, 2 scrapper), 85.5s (3 scrapper)|
|gold|1|ACE|1501|lost|139.5|10.5|12.7|53.8/2.4/0|12.8|—|3/2.3|29.2/49.9/34.4/32.3|0/0/0|no|—|3/0/0/0/0/0|6/0|—|—|256/110|4/5/49|0s (3 scrapper)|
|gold|1|ACE|9007|timeout|210|7.9|12.5|74.2/14.2/0|21.9|0|4/3.1|16.6/58.3/39.4/38.6|61.5/21/41.2|yes|—|6/0/0/0/4/0|0/7|—|—|409/117|4/10/38.5|0s (2 scrapper, 1 demon), 160.6s (3 demon)|
|gold|1|AVERAGE|718|lost|84.1|9.3|12.9|25.2/3.3/0|12.5|0|4/3.1|12.1/99.1/61.3/59.9|0/0/0|no|yes|6/0/1/1/0/0|1/3|—|—|199/142|0/0/0|0s (1 demon, 2 scrapper), 60.5s (3 scrapper)|
|gold|1|AVERAGE|1501|lost|81.5|15.3|20.7|21.8/8.3/0|20.3|0|4/2.8|11.8/67.8/78.8/75.9|0/0/0|no|no|6/0/0/0/0/0|0/0|—|—|678/499|0/0/0|0s (3 scrapper), 58.9s (3 scrapper)|
|gold|1|AVERAGE|9007|lost|49.6|9.1|14.3|15/12.1/0|14|—|3/3|26.6/96.7/70.1/62.8|0/0/0|no|no|3/0/0/0/0/0|1/0|—|—|0/0|0/0/0|0s (2 scrapper, 1 demon)|
|gate|2|ACE|718|win|7.7|4.4|—|4.4/2.6/0|7|—|3/3|0/0/124.7/23.4|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|4/0/0|0s (2 demon, 1 scrapper)|
|gate|2|ACE|1501|win|67.2|3.5|6.7|17.2/6.2/0|9.3|0|4/2.6|20.5/99.1/234.8/151.7|100/26.9/54.3|yes|—|4/0/3/0/0/0|0/0|—|0|4217/3764|16/4/0|0s (2 demon, 1 scrapper), 23.5s (1 demon, 2 scrapper)|
|gate|2|ACE|9007|win|8.3|4.6|—|4.6/3.1/0|7.7|—|3/3|0/0/115/21.6|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|4/0/0|0s (3 scrapper)|
|gate|2|AVERAGE|718|lost|46.4|5.1|12.4|5.9/3/0|8.1|—|3/3|36.2/77.6/240.7/25.9|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 demon, 1 scrapper)|
|gate|2|AVERAGE|1501|lost|62.2|3.9|8|5.6/4/0|6.8|—|3/2.1|45.3/145.7/246/49.2|0/0/0|no|yes|2/0/1/0/0/0|0/0|—|—|1066/1028|0/0/0|0s (2 demon, 1 scrapper)|
|gate|2|AVERAGE|9007|lost|65|5.4|9.8|14.1/7.8/0|8.9|0|4/2.5|20.3/140.2/320.1/83|0/0/0|no|yes|5/0/1/1/0/0|0/0|—|—|1759/1623|0/0/0|0s (3 scrapper), 40.9s (3 demon)|
|claim|1|ACE|718|win|20.7|1.5|15|1.5/14.7/0|16.2|—|1/1|23.2/29/75.5/61|100/99.4/99.7|yes|—|1/0/1/1/0/0|0/0|—|0|0/0|3/0/0|0s (1 prospector)|
|claim|1|ACE|1501|win|41.5|0.9|12.7|2.2/13.7/0|14.6|—|1/1|105.5/40.4/46.2/40.4|100/94.8/97.4|yes|—|1/0/1/0/0/0|0/0|—|0|0/0|4/1/0|0s (1 prospector)|
|claim|1|ACE|9007|win|36.9|0.9|25.4|18.2/10.1/0|28.2|—|1/1|29.3/0/55.3/48.8|100/98.7/99.4|yes|—|1/0/1/1/0/0|12/0|—|0|0/0|4/0/0|0s (1 prospector)|
|claim|1|AVERAGE|718|win|104|8|21.3|8/14.5/0|22.4|—|1/1|129.8/118.8/26.5/25.4|100/38/69|yes|no|1/0/1/0/0/0|0/0|—|0|0/0|0/0/0|0s (1 prospector)|
|claim|1|AVERAGE|1501|win|20.4|1.6|14.7|1.6/15.2/0|16.8|—|1/1|26.5/55.9/58.9/58.9|100/63/81.5|yes|no|1/0/0/0/0/0|0/0|—|0|0/0|0/0/0|0s (1 prospector)|
|claim|1|AVERAGE|9007|win|20.6|1.6|15.4|1.6/14.9/0|16.5|—|1/1|29.1/35/64.1/61.2|100/62.4/81.2|yes|no|1/0/0/0/0/0|0/0|—|0|0/0|0/0/0|0s (1 prospector)|
|salvage|1|ACE|718|lost|74.6|7|12|24.6/5.4/0|11.9|0|4/3.3|29/49.9/49.9/49.9|0/0/0|no|—|5/0/0/0/0/0|0/0|—|—|199/160|4/6/0|0s (2 scrapper), 22.6s (3 scrapper)|
|salvage|1|ACE|1501|lost|87.9|7.9|11.8|30.2/8.4/0|12.7|0|4/2.8|30.7/49.1/65.5/64.2|0/0/0|no|—|5/0/0/0/0/0|0/0|—|—|443/302|4/8/0|0s (2 scrapper), 28.8s (3 scrapper)|
|salvage|1|ACE|9007|lost|172.1|6.3|9.7|32/11.7/0|10.5|0|4/2.7|20.9/194.2/50.2/47.4|0/0/0|no|—|5/0/0/0/0/0|0/0|—|—|132/46|4/13/0|0s (2 demon), 108.3s (3 demon)|
|salvage|1|AVERAGE|718|lost|57.3|7.8|13.2|20.3/5.2/0|13.1|0|4/2.6|18.8/68/69.1/67|0/0/0|no|yes|5/0/0/0/0/0|0/0|—|—|324/339|0/0/0|0s (2 scrapper), 33.3s (3 scrapper)|
|salvage|1|AVERAGE|1501|lost|59|9|13.2|17.5/5.2/0|14.1|0|4/2.7|14.2/83.4/65.1/63.1|0/0/0|no|yes|5/0/1/1/0/0|0/0|—|—|187/190|0/0/0|0s (2 scrapper), 32.6s (3 scrapper)|
|salvage|1|AVERAGE|9007|lost|58.7|7|10.6|12.7/8.7/0|11.4|—|2/2|32.7/176.8/55.2/51.1|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 demon)|
|trader|1|ACE|718|win|24.4|7.8|17.5|8.3/4.2/0|12|—|1/1|0/17.2/63.8/54|100/100/100|yes|—|1/0/0/0/0/0|0/0|—|0|0/0|4/0/0|0s (1 scrapper)|
|trader|1|ACE|1501|win|36.2|5.8|9.8|8/17.6/0|14.1|—|1/1|11.6/49.8/53.1/44.8|100/100/100|yes|—|1/0/1/1/0/0|0/0|—|0|0/0|4/0/0|0s (1 demon)|
|trader|1|ACE|9007|win|27.7|6.6|12|7.5/3.6/0|10.2|—|1/1|0/58.4/64.9/58.4|100/100/100|yes|—|1/0/0/0/0/0|0/0|—|0|0/0|4/0/0|0s (1 demon)|
|trader|1|AVERAGE|718|win|46.6|8.6|13.5|8.6/16.2/0|13.1|—|1/1|0/18/56.6/51.4|100/100/100|yes|yes|1/0/1/0/0/0|0/0|—|0|0/0|0/0/0|0s (1 scrapper)|
|trader|1|AVERAGE|1501|win|61.1|6.3|10.5|12.8/12.7/0|10.1|—|1/1|4.9/99.2/51.1/47.1|100/78/89|yes|yes|1/0/0/0/0/0|0/0|—|0|0/0|0/0/0|0s (1 demon)|
|trader|1|AVERAGE|9007|win|63.6|7.1|12.3|15.4/19.3/0|15.5|—|1/1|10.4/100.9/52.8/47.1|100/70.3/85.1|yes|yes|1/0/0/0/0/0|0/0|—|0|0/0|0/0/0|0s (1 demon)|
|rookGuard|1|ACE|718|lost|46.3|1.2|18.6|1.2/22.7/0|23.9|—|1/1|58.4/24.6/107.6/102.5|0/0/0|no|—|1/0/0/0/0/0|0/0|—|—|0/0|4/0/0|0s (1 concord-frigate)|
|rookGuard|1|ACE|1501|lost|68.5|1.2|20.1|1.2/30.2/0|31.4|—|1/1|54.3/41.2/113/109.5|0/0/0|no|—|1/0/0/0/0/0|0/0|—|—|0/0|4/0/0|0s (1 concord-frigate)|
|rookGuard|1|ACE|9007|lost|56.2|1.2|18.5|1.2/22.9/0|24.1|—|1/1|53.3/34.1/118.4/116.3|0/0/0|no|—|1/0/0/0/0/0|0/0|—|—|0/0|4/0/0|0s (1 concord-frigate)|
|rookGuard|1|AVERAGE|718|lost|34.9|2.1|26.2|2.1/27.5/0|29.6|—|1/1|18.9/17.2/51.6/51.6|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 concord-frigate)|
|rookGuard|1|AVERAGE|1501|lost|56.6|2|38.4|2/37/0|39.1|—|1/1|32.9/28.6/73.1/73.1|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 concord-frigate)|
|rookGuard|1|AVERAGE|9007|lost|54.4|2.1|30.9|2.1/28.3/0|30.4|—|1/1|34.2/34.2/96/96|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 concord-frigate)|
|gateGuard|1|ACE|718|timeout|155|1.3|24.8|1.3/25.2/0|26.5|—|1/1|0/1.2/145.5/145.5|100/100/100|yes|—|1/0/0/0/1/0|0/0|—|—|0/0|4/0/0|0s (1 concord-cruiser)|
|gateGuard|1|ACE|1501|timeout|155|1.3|50.1|1.3/153.7/0|155|—|1/1|0.4/6.6/1.5/1.5|100/100/100|yes|—|1/0/0/0/1/0|0/0|—|—|0/0|4/0/0|0s (1 concord-cruiser)|
|gateGuard|1|ACE|9007|timeout|155|1.3|22.8|1.3/25.4/0|26.7|—|1/1|0/0/143.6/143.6|100/100/100|yes|—|1/0/0/0/1/0|0/0|—|—|0/0|4/0/0|0s (1 concord-cruiser)|
|gateGuard|1|AVERAGE|718|timeout|155|2.2|45.8|2.2/31.2/0|33.4|—|1/1|0/1.2/134.7/134.7|100/100/100|yes|yes|1/0/0/0/1/0|0/0|—|—|0/0|0/0/0|0s (1 concord-cruiser)|
|gateGuard|1|AVERAGE|1501|timeout|155|2.2|56.5|2.2/152.8/0|155|—|1/1|0/8.1/0/0|100/100/100|yes|yes|1/0/0/0/1/0|0/0|—|—|0/0|0/0/0|0s (1 concord-cruiser)|
|gateGuard|1|AVERAGE|9007|timeout|155|2.2|55.3|2.2/31.9/0|34.1|—|1/1|0/0.4/120.8/120.8|100/100/100|yes|yes|1/0/0/0/1/0|0/0|—|—|0/0|0/0/0|0s (1 concord-cruiser)|
|homeGuard|1|ACE|718|lost|63.4|1.2|24.1|1.2/26.2/0|27.4|—|3/3|58.7/21.8/117.4/115.5|0/0/0|no|—|3/0/0/0/0/0|0/0|—|—|0/0|4/0/0|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|homeGuard|1|ACE|1501|lost|65.8|1.2|19.9|1.2/21.8/0|23|—|3/3|56.5/23.7/128.5/127.6|0/0/0|no|—|3/0/0/0/0/0|0/0|—|—|0/0|4/0/0|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|homeGuard|1|ACE|9007|lost|49|1.2|17.9|1.2/21.6/0|22.8|—|3/3|47.8/29.4/112.8/111.5|0/0/0|no|—|3/1/0/0/0/0|0/0|—|—|0/0|4/0/0|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|homeGuard|1|AVERAGE|718|lost|47.5|2.1|33|2.1/30.4/0|32.5|—|3/3|39.1/20.2/77/77|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|homeGuard|1|AVERAGE|1501|lost|49.1|2.1|30.6|2.1/28/0|30.1|—|3/3|37.9/25.7/89.3/89.3|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|homeGuard|1|AVERAGE|9007|lost|31.6|2.1|24.9|2.1/25.7/0|27.8|—|3/3|20.9/7.6/41.7/41.7|0/0/0|no|yes|3/1/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 concord-battleship, 1 concord-carrier, 1 concord-frigate)|
|security|1|ACE|718|win|25.5|0|3.5|0/18/0|14.8|—|1/1|0/9.4/47/42.3|100/100/100|yes|—|1/0/1/0/0/0|0/0|—|0|0/0|4/0/0|0s (1 talon)|
|security|1|ACE|1501|win|15.3|0|2.3|0.9/6.6/0|3.9|—|1/1|0/0/94.1/82.4|100/100/100|yes|—|1/0/0/0/0/0|0/0|—|0|0/0|4/0/0|0s (1 talon)|
|security|1|ACE|9007|win|32.2|0|3.8|1.1/19.6/0|14.9|—|1/1|0/37.2/48.4/39.1|100/100/100|yes|—|1/0/0/0/0/0|0/0|—|0|0/0|4/0/0|0s (1 talon)|
|security|1|AVERAGE|718|win|44.1|0|3.5|6.3/11.2/0|7.1|—|1/1|2.7/66.6/54.4/48.9|100/96.7/98.3|yes|yes|1/0/1/1/0/0|0/0|—|0|0/0|0/0/0|0s (1 talon)|
|security|1|AVERAGE|1501|win|45.6|0|2.3|10.5/19.7/0|17|—|1/1|10.5/47.4/60.5/55.3|100/16.9/58.5|yes|yes|1/0/1/1/0/0|0/0|—|0|0/0|0/0/0|0s (1 talon)|
|security|1|AVERAGE|9007|win|44.9|0|3.8|2.1/15.9/0|11.3|—|1/1|10.7/41.4/58.8/53.4|100/5.2/52.6|yes|yes|1/0/1/0/0/0|0/0|—|0|0/0|0/0/0|0s (1 talon)|
|backup|2|ACE|718|win|46.3|4.8|7.4|12/5.3/0|7.4|0|4/2.4|3.9/60.9/231.8/163.2|100/93.3/95.8|yes|—|3/0/1/0/0/0|0/0|0|0|1497/1939|16/3/0|0s (1 demon, 2 scrapper), 26.5s (3 scrapper)|
|backup|2|ACE|1501|win|54.3|4.6|6.7|17.3/6.7/0|7.7|0|4/2.5|23.2/86.2/195.6/136|100/79/86.9|yes|—|4/0/4/0/0/0|0/0|9.3|0|2895/3200|16/3/0|0s (2 scrapper, 1 demon), 21.8s (1 demon, 2 scrapper)|
|backup|2|ACE|9007|win|82|4.4|8.3|17.1/7.7/0|7.5|0|4/2.4|2.2/63.7/196.9/91.5|100/100/100|yes|—|4/0/2/0/0/0|0/0|0|0|2892/2117|16/4/0|0s (1 scrapper, 2 demon), 27.5s (3 demon)|
|backup|2|AVERAGE|718|win|80.2|5.5|8.5|10.8/5.8/0|8.5|0|4/2.5|8.2/76.4/320.4/38.2|100/69.1/80.7|yes|yes|3/0/0/0/0/0|0/0|0|0|1139/853|0/0/0|0s (1 demon, 2 scrapper), 49.4s (3 scrapper)|
|backup|2|AVERAGE|1501|win|97.1|5.3|7.8|9.9/4.1/0|8.8|0|4/2.5|17.9/83.4/287.3/50.7|51.4/21.1/32.5|yes|yes|5/0/2/0/0/0|0/0|0|0|1165/720|0/0/0|0s (2 scrapper, 1 demon), 57.8s (1 demon, 2 scrapper)|
|backup|2|AVERAGE|9007|win|107.2|5.1|12.5|8.6/3.6/0|8.5|0|4/2.3|11.8/132.6/312.8/43.6|100/50.6/69.1|yes|yes|5/0/2/0/0/0|0/0|0|0|1025/574|0/0/0|0s (1 scrapper, 2 demon), 41.6s (3 demon)|
|hunters|2|ACE|718|win|34.2|0.8|12.7|3.6/13.3/0|12.6|—|2/1.7|8.8/80.7/242.2/136.9|100/89.2/93.3|yes|—|2/0/1/0/0/0|0/0|9.6|0|0/0|16/1/0|0s (1 talon, 1 blade)|
|hunters|2|ACE|1501|win|36.5|1|10.5|5.9/10.8/0|10.9|—|2/1.9|14.8/100.3/217/136.4|100/47.2/67|yes|—|2/0/1/1/0/0|0/0|—|0|0/0|16/3/0|0s (1 talon, 1 blade)|
|hunters|2|ACE|9007|win|35.5|0.8|7.7|2.1/6.9/0|7.7|—|2/1.6|8.4/86.1/219.4/136.7|100/89.8/93.6|yes|—|2/0/0/0/0/0|0/0|13.5|0|0/0|16/1/0|0s (1 talon, 1 blade)|
|hunters|2|AVERAGE|718|lost|55|1.4|16.2|2.3/14.8/0|16.2|—|2/2|16.4/111.3/173.5/13.1|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 talon, 1 blade)|
|hunters|2|AVERAGE|1501|win|92.4|1.8|13.7|4.5/12.3/0|14.1|—|2/1.3|21.4/176.6/299.9/66.2|100/19.5/49.6|yes|yes|2/0/1/1/0/0|0/0|—|0|0/0|0/0/0|0s (1 talon, 1 blade)|
|hunters|2|AVERAGE|9007|timeout|210|1.3|10.1|17.3/8.9/0|10.1|—|2/1.3|6.6/76.6/249.7/28.6|100/86.5/91.6|yes|yes|2/0/1/0/1/0|0/0|—|—|0/0|0/0/0|0s (1 talon, 1 blade)|
|rival|2|ACE|718|win|25.6|0.8|8.8|4.5/8/0|8.8|—|2/1.7|4.7/58.7/248.9/133.9|100/94.2/96.4|yes|—|1/0/1/1/0/0|0/0|8.7|0|675/1585|16/2/0|0s (1 demon, 1 scrapper)|
|rival|2|ACE|1501|win|21.1|1|8.1|4.2/7.2/0|8.1|—|2/1.8|11.4/59.7/230.3/162.1|100/84.7/90.4|yes|—|1/0/0/0/0/0|0/0|3.9|0|675/1919|12/2/0|0s (1 demon, 1 scrapper)|
|rival|2|ACE|9007|win|20.3|0.8|8.5|1.4/7.8/0|8.5|—|2/1.8|3/189.2/242.4/183.3|100/91.6/94.7|yes|—|0/0/1/1/0/0|0/0|4.4|0|675/1995|12/1/0|0s (2 demon)|
|rival|2|AVERAGE|718|lost|72.9|1.5|10.3|4.7/8.9/0|10.3|—|2/2|33.7/88.1/282.3/42.8|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 demon, 1 scrapper)|
|rival|2|AVERAGE|1501|win|31.3|1.8|9.4|4.1/7.7/0|9.4|—|2/1.5|5.8/119/286.1/115.2|100/60.6/75.4|yes|yes|1/0/0/0/0/0|0/0|15|0|675/1296|0/0/0|0s (1 demon, 1 scrapper)|
|rival|2|AVERAGE|9007|escaped|31.4|1.3|9.9|2.9/8.6/0|9.9|—|2/2|19.1/91.7/297.9/68.8|100/38.1/61.3|yes|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 demon)|
|convoy|1|ACE|718|win|90.4|0|10.3|9.1/17.5/0.2|11.3|0|3/1.9|6.6/56.4/74.3/73.7|100/100/100|yes|—|4/0/0/0/0/0|0/0|—|0.2|3000/1991|4/4/0|0s (2 scrapper), 29.4s (2 scrapper)|
|convoy|1|ACE|1501|win|93.4|0|9.9|13.7/14.7/0.1|10.8|0|3/1.8|18/43/70/68.7|100/49.7/74.8|yes|—|3/0/2/1/0/0|0/0|—|0.1|3000/1927|4/4/0|0s (2 scrapper), 29.9s (2 scrapper)|
|convoy|1|ACE|9007|win|127.4|0|9.9|17.4/25.9/0.1|12.4|0|4/2.4|10.4/58.4/77.7/76.8|100/53.9/76.9|yes|—|4/0/1/1/0/0|0/0|—|0.1|3000/1413|4/7/0|0s (2 scrapper), 35.4s (2 scrapper)|
|convoy|1|AVERAGE|718|win|112.9|0|11.4|16.9/12.9/0.3|12.3|0|3/2|6.4/67/73.3/72.3|76.5/15.9/46.2|yes|yes|4/0/1/1/0/0|0/0|—|0.3|3000/1594|0/0/0|0s (2 scrapper), 35.4s (2 scrapper)|
|convoy|1|AVERAGE|1501|win|129.4|0|11|9.3/31.9/0.5|12.4|0|3/2|6.5/71.4/67.7/65.8|80.3/82/81.1|yes|yes|4/0/2/1/0/0|0/0|—|0.5|3000/1391|0/0/0|0s (2 scrapper), 34.4s (2 scrapper)|
|convoy|1|AVERAGE|9007|lost|98.1|0|11.2|11.4/23.7/0|12.1|0|3/2.5|9.2/67.3/66.1/64.9|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 35.4s (2 scrapper)|
|wreck|1|ACE|718|lost|147|14.5|24.2|17.4/16.4/14.5|25|0|3/2.4|13.9/59.2/55.9/55.1|0/0/0|no|—|4/0/1/1/0/0|0/0|—|—|0/0|4/8/0|14.5s (1 scrapper, 1 talon), 43.4s (2 scrapper)|
|wreck|1|ACE|1501|win|136.4|14.5|24.1|16.6/15.2/14.9|24.9|0|3/1.8|7/44.9/59.8/58.5|27.7/58.7/43.2|yes|—|4/0/1/1/0/0|0/0|—|0.4|0/0|4/5/0|14.5s (1 scrapper, 1 talon), 44.4s (2 scrapper)|
|wreck|1|ACE|9007|lost|83.3|14.5|24.6|11.4/13.7/14.5|25.4|0|4/2.3|14.4/59/43.9/39.6|0/0/0|no|—|4/0/0/0/0/0|0/0|—|—|0/0|4/7/0|14.5s (1 scrapper, 1 talon), 49.9s (2 scrapper)|
|wreck|1|AVERAGE|718|lost|104.7|14.5|25.1|7.8/14.4/14.5|25.9|0|3/2.2|7.4/65.9/59.6/58.4|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|14.5s (1 scrapper, 1 talon), 49.9s (2 scrapper)|
|wreck|1|AVERAGE|1501|lost|84.7|14.5|25|7.3/13.3/14.5|25.8|0|3/2.1|5.7/49.6/48.2/46.7|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|14.5s (1 scrapper, 1 talon), 49.9s (2 scrapper)|
|wreck|1|AVERAGE|9007|lost|83|14.5|25.6|7.6/21.1/14.5|26.4|0|4/2.4|5.8/66.5/47.7/44.8|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|14.5s (1 scrapper, 1 talon), 49.9s (2 scrapper)|
|trap|1|ACE|718|win|120.4|0|8.7|13.5/11.6/0.3|9.4|0|4/2.4|14.4/60.8/81.7/79.2|21.4/6.6/14|yes|—|4/0/1/1/0/0|0/0|—|0.3|0/0|4/6/0|0s (1 scrapper, 1 talon), 35.4s (2 scrapper)|
|trap|1|ACE|1501|lost|92.8|0|10|14.5/11/0|10.8|0|4/3.2|14.9/62/54.9/54.3|0/0/0|no|—|4/0/1/0/0/0|0/0|—|—|0/0|4/7/0|0s (1 scrapper, 1 talon), 35.4s (2 scrapper)|
|trap|1|ACE|9007|lost|59.5|0|12.3|7.6/22/0|13.1|0|4/2.6|11.1/47.4/46.4/45.4|0/0/0|no|—|4/0/0/0/0/0|0/0|—|—|0/0|4/6/0|0s (1 scrapper, 1 talon), 35.4s (2 scrapper)|
|trap|1|AVERAGE|718|lost|59.1|0|9.3|3.5/13.4/0|10.1|0|4/2.8|10.1/71/44.7/42.6|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 scrapper, 1 talon), 35.4s (2 scrapper)|
|trap|1|AVERAGE|1501|lost|29.3|0|10.2|5/11.4/0|10.9|—|2/2|20.5/67.5/40.9/36.8|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 scrapper, 1 talon)|
|trap|1|AVERAGE|9007|lost|19.3|0|13|0/14.6/0|13.9|—|2/2|9.4/59.2/31.2/24.9|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 scrapper, 1 talon)|
|power|1|ACE|718|win|158.2|4.2|14.7|14.7/19.9/4.2|15.6|0|3/2.1|16.3/58.4/62.2/61.8|45.3/59.3/52.3|yes|—|4/0/2/1/0/0|0/0|—|0|0/0|4/8/0|4.2s (2 scrapper), 31.4s (2 scrapper)|
|power|1|ACE|1501|win|118.7|4.2|15.3|10.1/25.6/4.2|16.3|0|3/1.7|3/70.8/69.8/67.8|100/100/100|yes|—|4/0/2/0/0/0|0/0|—|0|0/0|4/3/0|4.2s (2 scrapper), 33.9s (2 scrapper)|
|power|1|ACE|9007|betrayed|9.5|4.2|—|0/5.3/4.2|9.5|—|2/1.1|0/0/0/0|100/96.1/98.1|yes|—|0/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper)|
|power|1|AVERAGE|718|lost|60.8|4.2|15.8|4.4/22.1/4.2|16.7|0|3/2.2|11.8/54.3/55.2/53.3|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper), 33.4s (2 scrapper)|
|power|1|AVERAGE|1501|lost|59.9|4.2|16.6|5/15/4.2|17.6|0|4/2.4|13/61.1/62.1/60.1|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper), 39.4s (2 scrapper)|
|power|1|AVERAGE|9007|lost|70.5|4.2|16.6|3.9/18.5/4.2|17.6|0|3/2.3|12.8/63.9/69.8/62.2|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper), 35.4s (2 scrapper)|
|disabled|1|ACE|718|win|186.8|4.2|14.7|25.3/24.1/4.2|15.6|0|3/2.3|14.1/55.3/61.7/61.4|32.2/76.1/54.1|yes|—|4/0/2/0/0/0|0/0|—|0|0/0|4/10/0|4.2s (2 scrapper), 31.4s (2 scrapper)|
|disabled|1|ACE|1501|win|168.7|4.2|15.3|12.6/18.4/4.2|16.3|0|4/2.2|5/43/64/63|100/100/100|yes|—|4/0/2/2/0/0|0/0|115.1|0|0/0|4/6/0|4.2s (2 scrapper), 39.4s (2 scrapper)|
|disabled|1|ACE|9007|betrayed|9.5|4.2|—|0/5.3/4.2|9.5|—|2/1.1|0/0/0/0|100/96.1/98.1|yes|—|0/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper)|
|disabled|1|AVERAGE|718|lost|60.9|4.2|15.8|4.5/22.4/4.2|16.7|0|3/2.2|11.8/61.1/61.1/59.2|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper), 33.4s (2 scrapper)|
|disabled|1|AVERAGE|1501|lost|60.4|4.2|16.6|5/15/4.2|17.6|0|4/2.4|10.9/58.7/67.6/63.6|0/0/0|no|yes|4/0/1/1/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper), 39.4s (2 scrapper)|
|disabled|1|AVERAGE|9007|win|113.9|4.2|16.6|14.4/17.7/4.2|17.6|0|3/1.8|6.3/59.5/74.8/72.7|80.5/61.8/71.1|yes|yes|4/0/2/2/0/0|0/0|—|0|0/0|0/0/0|4.2s (2 scrapper), 35.4s (2 scrapper)|
|debris|1|ACE|718|win|67.3|5.2|15.5|5.4/32/5.2|16.4|0|3/2|13.4/74.9/51.7/49.9|20/0/10|yes|—|4/0/2/2/0/0|0/0|—|0|0/0|4/3/0|5.2s (2 scrapper), 34.4s (2 scrapper)|
|debris|1|ACE|1501|win|64.2|5.2|15.3|3.5/18/5.2|16.3|0|3/2|14/58.9/54.2/54.2|1/0/0.5|yes|—|4/0/2/0/0/0|0/0|—|0|0/0|4/3/0|5.2s (2 scrapper), 40.4s (2 scrapper)|
|debris|1|ACE|9007|lost|67.1|5.2|15.4|9/13.5/5.2|16.4|0|4/2.6|8/51.9/46.5/45.6|0/0/0|no|—|4/0/0/0/0/0|0/0|—|—|0/0|4/5/0|5.2s (2 scrapper), 40.4s (2 scrapper)|
|debris|1|AVERAGE|718|lost|50|5.2|16.6|1.3/16.7/5.2|17.5|0|4/2.2|7.2/79.3/45.6/43.2|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|5.2s (2 scrapper), 40.4s (2 scrapper)|
|debris|1|AVERAGE|1501|lost|33|5.2|16.4|0.5/13.6/5.2|17.3|—|2/1.7|14.5/81.7/58.1/50.8|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|5.2s (2 scrapper)|
|debris|1|AVERAGE|9007|lost|46.2|5.2|16.5|5.3/13.4/5.2|17.4|0|4/2|10.4/75.3/51.9/49.4|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|5.2s (2 scrapper), 40.4s (2 scrapper)|
|jettison|1|ACE|718|win|158.2|4.2|14.7|14.7/19.9/4.2|15.6|0|3/2.1|16.3/58.4/62.2/61.8|45.3/59.3/52.3|yes|—|4/0/2/1/0/0|0/0|—|0|0/0|4/8/0|4.2s (2 scrapper), 31.4s (2 scrapper)|
|jettison|1|ACE|1501|win|118.7|4.2|15.3|10.1/25.6/4.2|16.3|0|3/1.7|3/70.8/69.8/67.8|100/100/100|yes|—|4/0/2/0/0/0|0/0|—|0|0/0|4/3/0|4.2s (2 scrapper), 33.9s (2 scrapper)|
|jettison|1|ACE|9007|betrayed|9.5|4.2|—|0/5.3/4.2|9.5|—|2/1.1|0/0/0/0|100/96.1/98.1|yes|—|0/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper)|
|jettison|1|AVERAGE|718|lost|60.8|4.2|15.8|4.4/22.1/4.2|16.7|0|3/2.2|11.8/54.3/55.2/53.3|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper), 33.4s (2 scrapper)|
|jettison|1|AVERAGE|1501|lost|59.9|4.2|16.6|5/15/4.2|17.6|0|4/2.4|13/61.1/62.1/60.1|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper), 39.4s (2 scrapper)|
|jettison|1|AVERAGE|9007|lost|70.5|4.2|16.6|3.9/18.5/4.2|17.6|0|3/2.3|12.8/63.9/69.8/62.2|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.2s (2 scrapper), 35.4s (2 scrapper)|
|dispute|1|ACE|718|betrayed|36|0|1|2.5/1.4/0|1.7|0/0|4/2.7|96.6/78.3/80/76.6|100/73.6/86.8|yes|—|2/0/1/0/0/0|0/0|—|—|0/0|4/2/0|0s (1 prospector), 0s (2 scrapper), 35.4s (2 scrapper)|
|dispute|1|ACE|1501|betrayed|9.3|0|2.5|0/5.4/0|4.3|0|3/2.9|25.9/6.5/122.8/116.3|100/99.7/99.9|yes|—|0/0/1/0/0/0|0/0|—|—|0/0|3/0/0|0s (1 prospector), 0s (2 scrapper)|
|dispute|1|ACE|9007|betrayed|9.5|0|0.3|0/0.8/0|0.8|0|3/3|226.6/69.2/163.6/163.6|100/97.5/98.7|yes|—|0/0/1/0/0/0|0/0|—|—|0/0|2/0/0|0s (1 prospector), 0s (2 scrapper)|
|dispute|1|AVERAGE|718|lost|92.3|0|1|14.1/12.4/0|8|0/0|4/2.4|18.2/62.4/83.2/82.6|0/0/0|no|yes|4/0/2/2/0/0|0/0|—|—|0/0|0/0/0|0s (1 prospector), 0s (2 scrapper), 35.4s (2 scrapper)|
|dispute|1|AVERAGE|1501|betrayed|9.2|0|4.5|0/3.9/0|3.9|0|3/3|78.5/58.9/183.3/170.2|100/68.4/84.2|yes|yes|0/0/1/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 prospector), 0s (2 scrapper)|
|dispute|1|AVERAGE|9007|betrayed|10.5|0|0.3|0/1.2/0|1.2|0|3/3|211.4/62.9/171.4/171.4|100/94.8/97.4|yes|yes|2/0/1/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 prospector), 0s (2 scrapper)|
|skirmish|1|ACE|718|win|57.4|0|10.9|1.8/27.4/2|18.2|1.6|2/1.6|1/50.2/58.5/54.3|100/100/100|yes|—|3/0/3/2/0/0|0/0|28.6|0.4|750/784|4/1/0|0s (2 scrapper), 30.4s (2 scrapper)|
|skirmish|1|ACE|1501|win|69.9|0|12|5/32/0.7|12.9|0.6|2/1.8|6/32.6/49.8/48.1|100/100/100|yes|—|4/0/1/1/0/0|0/0|0.1|0.1|750/644|4/2/0|0s (2 scrapper), 30.4s (2 scrapper)|
|skirmish|1|ACE|9007|win|58.9|0|11.5|2.5/25.9/5.4|17.6|5.3|2/1.6|3.1/47.9/69.3/65.2|100/100/100|yes|—|4/0/0/0/0/0|0/0|34.8|0.1|750/764|4/2/0|0s (2 scrapper), 29.4s (2 scrapper)|
|skirmish|1|AVERAGE|718|win|63.4|0|15.5|7/21.9/0.2|15.7|0|3/2|3.8/31.2/60.6/54.9|100/82.9/91.4|yes|yes|4/0/2/1/0/0|0/0|0.2|0.2|750/710|0/0/0|0s (2 scrapper), 21.2s (2 scrapper)|
|skirmish|1|AVERAGE|1501|win|78.4|0|13.1|4.2/33.3/0.4|14.1|0|3/1.8|1.5/32.1/53.6/47.4|100/100/100|yes|yes|4/0/2/1/0/0|0/0|11.4|0.4|750/574|0/0/0|0s (2 scrapper), 30.9s (2 scrapper)|
|skirmish|1|AVERAGE|9007|win|84.4|0|12.6|8.5/44.1/0.5|20.6|0|3/1.7|3.6/32/46.9/45.5|100/100/100|yes|yes|4/0/0/0/0/0|0/0|0.5|0.5|750/533|0/0/0|0s (2 scrapper), 28.9s (2 scrapper)|
|skirmish-red|1|ACE|718|win|80.4|2.3|10.6|5.9/21.2/0.3|10.1|0|3/1.7|5.2/11.2/62.7/58.2|100/100/100|yes|—|3/0/0/0/0/0|0/0|0.3|0.3|750/560|4/1/0|0s (1 talon), 5.2s (2 talon)|
|skirmish-red|1|ACE|1501|win|103.9|2.3|10.1|7.6/65.4/0.3|29.6|0|3/2.1|5.2/27.7/42.7/34.1|100/88.5/94.2|yes|—|3/0/1/0/0/0|0/0|22.4|0.3|750/433|4/2/0|0s (1 talon), 5.2s (2 talon)|
|skirmish-red|1|ACE|9007|win|84.9|2.3|10.2|6.5/42.6/0.3|19.9|0|3/2.1|5.7/30.4/48/46.6|100/89.6/94.8|yes|—|3/0/0/0/0/0|0/0|0.3|0.3|750/530|4/1/0|0s (1 talon), 5.2s (2 talon)|
|skirmish-red|1|AVERAGE|718|win|111.9|4.3|25.5|14.8/39.2/0.2|11.4|0|3/1.9|1.6/24.7/41.8/36.5|100/100/100|yes|yes|3/0/1/1/0/0|0/0|0.2|0.2|750/402|0/0/0|0s (1 talon), 5.2s (2 talon)|
|skirmish-red|1|AVERAGE|1501|win|128.4|4|22.2|12.1/69.3/0.3|24|0|3/2.1|0.9/15.4/38.3/34.6|100/100/100|yes|yes|3/0/1/1/0/0|0/0|0.3|0.3|750/350|0/0/0|0s (1 talon), 5.2s (2 talon)|
|skirmish-red|1|AVERAGE|9007|win|121.9|4|37.5|14.4/49.9/0.2|15.5|0|3/2.3|6.4/31/42.3/38.4|42.6/97.8/70.2|yes|yes|3/0/0/0/0/0|0/0|0.3|0.2|750/369|0/0/0|0s (1 talon), 5.2s (2 talon)|
|recorder|1|ACE|718|win|99.4|0|10.6|11.3/20.9/0.1|10.9|0|3/2.3|10.9/64/82.1/80.3|100/63.4/81.7|yes|—|4/0/1/1/0/0|0/0|—|0.1|0/0|4/4/0|0s (2 scrapper), 29.4s (2 scrapper)|
|recorder|1|ACE|1501|win|84.4|0|12.3|6/17.2/0.4|11.1|0|3/2|4.3/65.4/83.2/80.3|100/100/100|yes|—|4/0/1/1/0/0|0/0|—|0.4|0/0|4/3/0|0s (2 scrapper), 31.9s (2 scrapper)|
|recorder|1|ACE|9007|win|126.9|0|11.8|14.8/26.9/0.3|12.1|0|3/1.9|7.6/59.6/76.1/73.7|100/100/100|yes|—|4/0/1/0/0/0|0/0|—|0.3|0/0|4/5/0|0s (2 scrapper), 29.4s (2 scrapper)|
|recorder|1|AVERAGE|718|win|87.4|0|11.2|7.9/17.2/0.5|12.1|0|3/2|8.2/98.2/89.9/87.2|55.9/3.6/29.8|yes|yes|4/0/0/0/0/0|0/0|—|0.5|0/0|0/0/0|0s (2 scrapper), 34.9s (2 scrapper)|
|recorder|1|AVERAGE|1501|lost|60.7|0|11.3|2/17.8/0|12.2|0|3/2.4|12.9/85/77.1/75.1|0/0/0|no|yes|4/0/1/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 29.4s (2 scrapper)|
|recorder|1|AVERAGE|9007|lost|63|0|11.2|5.5/25.6/0|13.1|0|3/2.4|10.5/72.4/61/57.2|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 34.9s (2 scrapper)|
|sighting|1|ACE|718|win|65.9|0|10.6|11.8/17.5/0|12.9|0|3/2.4|11.8/61.9/65.5/62.8|100/43.4/71.7|yes|—|4/0/1/0/0/0|0/0|—|0|5820/5298|4/4/0|0s (2 scrapper), 28.9s (2 scrapper)|
|sighting|1|ACE|1501|win|92.9|0|12.3|9/25.9/0|11.8|0|4/3.2|8.4/68.4/49.1/43.9|100/85.5/92.7|yes|—|4/0/0/0/0/0|0/0|—|0|4500/2906|4/6/0|0s (2 scrapper), 35.4s (2 scrapper)|
|sighting|1|ACE|9007|win|64.9|0|12|5/19/0|11|0|3/2.4|9.2/90.6/78.6/73.9|100/76.7/88.4|yes|—|4/0/0/0/0/0|0/0|—|0|5820/5379|4/3/0|0s (2 scrapper), 29.9s (2 scrapper)|
|sighting|1|AVERAGE|718|win|62.9|0|11.2|3.7/17.5/0|12.1|0|3/2.3|7.6/81.1/83/79.2|83/1.3/42.2|yes|yes|4/0/0/0/0/0|0/0|—|0|5820/5550|0/0/0|0s (2 scrapper), 34.9s (2 scrapper)|
|sighting|1|AVERAGE|1501|win|57.9|0|11.3|2/15.1/0|12.3|0|3/2.4|11.4/72.5/91.2/87|35.1/3.5/19.3|yes|yes|4/0/1/0/0/0|0/0|—|0|4500/4662|0/0/0|0s (2 scrapper), 29.4s (2 scrapper)|
|sighting|1|AVERAGE|9007|lost|55|0|11.3|4.5/18.4/0|12.2|0|3/2.3|13.1/72/67.6/63.3|0/0/0|no|yes|4/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper), 34.9s (2 scrapper)|
|drover|2|ACE|718|win|30.4|0|3.2|4/4.2/0|4.3|—|3/2.5|264.9/31.6/282.7/249.1|100/30.1/56.3|yes|—|1/0/1/0/0/0|0/0|11.1|0|0/0|16/2/0|0s (1 drover, 1 torsas, 1 astra)|
|drover|2|ACE|1501|win|19.4|0|6.9|1.3/5.5/0|5.5|—|2/1.9|234.8/34/296.7/271.9|100/47.4/67.1|yes|—|1/0/1/1/0/0|0/0|2.4|0|0/0|8/1/0|0s (1 drover, 1 torsas)|
|drover|2|ACE|9007|win|20.3|0|6.4|1.3/5.1/0|5.1|—|2/1.9|218.9/26.6/286.9/257.4|100/60.4/75.2|yes|—|1/0/0/0/0/0|0/0|2.8|0|0/0|12/1/0|0s (1 drover, 1 torsas)|
|drover|2|AVERAGE|718|win|37.5|0|3.3|2.1/4.9/0|4.3|—|3/2|147.3/56/341/228.9|70.1/8.1/31.3|yes|yes|1/0/1/0/0/0|0/0|0|0|0/0|0/0/0|0s (1 drover, 1 torsas, 1 astra)|
|drover|2|AVERAGE|1501|win|16.6|0|7.1|1.2/5.7/0|5.7|—|2/1.8|209/36/382/331.5|100/20.2/50.1|yes|yes|1/0/1/1/0/0|0/0|3.5|0|0/0|0/0/0|0s (1 drover, 1 torsas)|
|drover|2|AVERAGE|9007|win|35|0|6.5|2.9/5.3/0|5.3|—|2/1.4|204.3/139.1/288.4/164.8|37.2/0/13.9|yes|yes|1/0/1/0/0/0|0/0|21.4|0|0/0|0/0/0|0s (1 drover, 1 torsas)|
|caravan|2|ACE|718|win|71.3|0|8.9|13.8/6.1/0|6.1|—|4/2.7|233.1/19.4/247.4/212.1|25.7/0/9.6|yes|—|2/0/2/1/0/0|0/0|4.9|0|0/0|16/5/21|0s (1 caravan), 7.5s (1 torsas, 1 astra, 1 wayfarer)|
|caravan|2|ACE|1501|lost|26.5|0|7.7|2.2/6.1/0|6.1|—|4/3.1|264.9/38.5/321.5/321.5|0/0/0|no|—|2/0/0/0/0/0|0/0|—|—|0/0|4/3/0|0s (1 caravan), 7.5s (1 torsas, 1 astra, 1 drover)|
|caravan|2|ACE|9007|lost|22.5|0|8.4|3/6.4/0|6.4|—|3/2.3|341.3/29.3/296/296|0/0/0|no|—|1/0/0/0/0/0|0/0|—|—|0/0|4/3/0|0s (1 caravan), 7.7s (1 torsas, 1 astra)|
|caravan|2|AVERAGE|718|lost|28.1|0|9.3|1.3/6.5/0|6.5|—|4/3.1|226.2/17.1/373.4/373.4|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 caravan), 7.9s (1 torsas, 1 astra, 1 wayfarer)|
|caravan|2|AVERAGE|1501|lost|21.3|0|7.9|0/6.5/0|6.5|—|4/2.9|231.2/28.2/394.7/391.9|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 caravan), 7.9s (1 torsas, 1 astra, 1 drover)|
|caravan|2|AVERAGE|9007|lost|20.6|0|8.6|0/6.9/0|6.9|—|3/2.2|227.7/2.9/382.5/379.6|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 caravan), 8.3s (1 torsas, 1 astra)|
|ironjaw|2|ACE|718|win|68.2|0.8|7.4|14.9/10.6/0|10.2|0|5/3.3|27.3/55.4/292.1/217.3|100/39.2/62|yes|—|6/0/4/1/0/0|0/0|24.7|0|3237/2848|16/4/0|0s (1 demon, 2 scrapper, 1 ironjaw), 26.1s (3 scrapper)|
|ironjaw|2|ACE|1501|lost|56.2|0.8|6.7|7.7/10.2/0|7.7|0|5/3.8|36.3/117.5/272.3/129.2|0/0/0|no|—|6/0/1/0/0/0|0/0|—|—|2210/2360|16/7/0|0s (2 scrapper, 1 demon, 1 ironjaw), 31.2s (1 demon, 2 scrapper)|
|ironjaw|2|ACE|9007|win|95.8|0.7|8.3|7.8/13.3/0|7.5|0|5/3.3|27.5/138.4/232.9/174.7|100/36.7/60.4|yes|—|6/0/4/1/0/0|0/0|57.5|0|4531/2837|16/6/0|0s (1 scrapper, 2 demon, 1 ironjaw), 27s (3 demon)|
|ironjaw|2|AVERAGE|718|lost|89.1|1.4|8.5|2.2/7.3/0|8.5|—|4/4|12.1/121.9/174.4/16.8|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 demon, 2 scrapper, 1 ironjaw)|
|ironjaw|2|AVERAGE|1501|lost|40.2|1.3|7.8|2.7/8.4/0|8.8|—|4/3.5|47.8/70.2/259.8/55.2|0/0/0|no|yes|4/0/1/0/0/0|0/0|—|—|526/785|0/0/0|0s (2 scrapper, 1 demon, 1 ironjaw)|
|ironjaw|2|AVERAGE|9007|lost|47.4|1.2|12.1|3.4/7.8/0|8.5|—|4/3.4|43/160.7/367/38|0/0/0|no|yes|4/0/1/0/0/0|0/0|—|—|473/599|0/0/0|0s (1 scrapper, 2 demon, 1 ironjaw)|
|barge|2|ACE|718|win|81.7|0.8|7.4|18.7/13.6/0|12.8|0|5/2.9|18.4/76.4/255/154.3|100/72.1/82.5|yes|—|6/0/4/1/0/0|0/0|40.6|0|3924/2884|16/6/0|0s (1 demon, 2 scrapper, 1 barge), 25.9s (3 scrapper)|
|barge|2|ACE|1501|lost|65.4|0.8|6.7|10.8/12.3/0|7.7|0|5/3.7|32.1/79.8/179.8/101.8|0/0/0|no|—|6/0/2/0/0/0|0/0|—|—|2210/2028|16/8/0|0s (2 scrapper, 1 demon, 1 barge), 34.2s (1 demon, 2 scrapper)|
|barge|2|ACE|9007|lost|74.8|0.7|8.3|11.7/17.2/0|11.4|0|5/4.2|26.5/149.1/206.8/120.2|0/0/0|no|—|6/0/1/0/0/0|0/0|—|—|1919/1538|16/8/0|0s (1 scrapper, 2 demon, 1 barge), 25.5s (3 demon)|
|barge|2|AVERAGE|718|lost|91.9|1.4|8.5|4.2/7.1/0|8.5|—|4/4|10.4/162.5/207.6/19.6|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 demon, 2 scrapper, 1 barge)|
|barge|2|AVERAGE|1501|lost|51.3|1.3|7.8|4.8/8.4/0|8.8|—|4/3.4|21.1/100.7/303.2/59.7|0/0/0|no|yes|4/0/2/0/0/0|0/0|—|—|1253/1467|0/0/0|0s (2 scrapper, 1 demon, 1 barge)|
|barge|2|AVERAGE|9007|lost|66.4|1.2|12.1|4.3/8/0|8.5|0|5/3.6|34.4/104/339.9/63.3|0/0/0|no|yes|7/0/2/1/0/0|0/0|—|—|473/428|0/0/0|0s (1 scrapper, 2 demon, 1 barge), 53s (3 demon)|
|rookery|3|ACE|718|win|60.8|0|10.3|17.6/11.4/0|10.7|—|5/3.1|74/101.6/285/215|4/0/1.6|yes|—|2/0/3/0/0/0|0/0|4.4|0|4587/4524|32/9/14.2|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|rookery|3|ACE|1501|lost|52.6|0|10.6|13.5/10.6/0|10.6|—|5/3.7|102.6/96.9/198.4/185.8|0/0/0|no|—|2/0/0/0/0/0|1/0|—|—|1485/1693|12/10/15.3|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|rookery|3|ACE|9007|win|39|0|11.3|3.4/14.1/0|11.5|—|5/2.4|16.9/72.2/425.8/313.6|100/92.2/95.3|yes|—|3/0/1/0/0/0|0/0|0|0|6216/9555|32/1/0|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|rookery|3|AVERAGE|718|win|47.8|0|12|2.3/16.7/0|12.9|—|5/2.3|45.2/91.6/471.8/298.6|10.4/3.3/6.1|yes|yes|1/0/2/0/0/0|0/0|0|0|8521/10692|0/0/0|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|rookery|3|AVERAGE|1501|win|44.7|0|12.8|3.1/15.6/0|12.9|—|5/2.4|67.1/81.9/409.5/312.9|8.3/7.6/7.9|yes|yes|1/0/2/0/0/0|0/0|0|0|8645/11608|0/0/0|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|rookery|3|AVERAGE|9007|lost|33|0|13.1|2.1/13.7/0|13.7|—|5/3.1|71/91/411.5/112.9|0/0/0|no|yes|2/0/1/0/0/0|0/0|—|—|3638/6625|0/0/0|0s (1 rookery), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|siege|2|ACE|718|win|35.8|0|16.8|1.2/12.3/0|12.3|—|3/2.3|3.4/33.5/256.5/197.9|100/95.4/97.1|yes|—|3/0/1/0/0/0|0/0|15|0|0/0|16/1/0|0s (1 siege, 1 speedster, 1 andromeda)|
|siege|2|ACE|1501|win|41.4|0|13.8|1.2/11.2/0|11.2|—|3/2.2|17.4/29/227.5/176.8|100/100/100|yes|—|3/0/1/0/0/0|0/0|20.5|0|0/0|16/1/0|0s (1 siege, 1 speedster, 1 andromeda)|
|siege|2|ACE|9007|win|35.3|0|15.7|3.1/11.5/0|11.5|—|3/2.4|30.6/18.7/270.1/207.3|93.4/40.3/60.2|yes|—|3/0/2/1/0/0|0/0|14.9|0|0/0|16/2/0|0s (1 siege, 1 speedster, 1 andromeda)|
|siege|2|AVERAGE|718|timeout|210|0|15.9|9.7/16.4/0|16.5|—|3/1.3|2.3/54.3/236.9/41.4|100/97.7/98.5|yes|yes|3/0/1/0/1/0|0/0|—|—|0/0|0/0/0|0s (1 siege, 1 speedster, 1 andromeda)|
|siege|2|AVERAGE|1501|lost|42.9|0|15.9|0.7/16.3/0|16.3|—|3/2.7|22.4/4.2/212.4/103.4|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 siege, 1 speedster, 1 andromeda)|
|siege|2|AVERAGE|9007|lost|35.6|0|17.5|1.3/16.5/0|16.5|—|3/2.9|32/33.7/202.3/114.7|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 siege, 1 speedster, 1 andromeda)|
|picket|2|ACE|718|win|37.4|0|13.2|3.4/10.9/0|10.9|—|3/2.1|30.5/133.3/311.5/258.5|100/86.6/91.6|yes|—|3/0/1/0/0/0|0/0|20|0|0/0|16/1/0|0s (1 picket, 1 blade, 1 vanguard)|
|picket|2|ACE|1501|win|51.5|0|16.6|5/10.7/0|10.7|—|3/2.1|48.9/151.5/249.3/207.4|100/46.2/66.4|yes|—|3/0/1/0/0/0|0/0|35.2|0|0/0|16/3/0|0s (1 picket, 1 blade, 1 vanguard)|
|picket|2|ACE|9007|win|39.3|0|16.9|3.6/10.9/0|10.9|—|3/2.1|80.8/131.2/285.3/230.3|100/19.1/49.4|yes|—|3/0/1/0/0/0|0/0|22.8|0|0/0|16/2/0|0s (1 picket, 1 blade, 1 vanguard)|
|picket|2|AVERAGE|718|lost|61.2|0|22.1|0/13.7/0|13.7|—|3/2.4|44.1/185.3/301/107.8|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 picket, 1 blade, 1 vanguard)|
|picket|2|AVERAGE|1501|lost|31.9|0|22.7|0/13.5/0|13.6|—|3/2.7|73.4/86.5/223.8/131.7|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 picket, 1 blade, 1 vanguard)|
|picket|2|AVERAGE|9007|win|175|0|23.1|0.5/16.9/0|13.8|—|3/2.2|15.8/64.5/314.1/57.3|100/100/100|yes|yes|3/0/2/1/0/0|0/0|0|0|0/0|0/0/0|0s (1 picket, 1 blade, 1 vanguard)|
|skidbladnir|3|ACE|718|lost|40.6|0|10.6|7.7/10.3/0|9.8|—|7/4.3|100.5/94.6/261.7/139|0/0/0|no|—|2/0/1/0/0/0|0/0|—|—|0/0|28/7/0|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 10.2s (1 speedster), 12.3s (1 speedster), 14.4s (1 speedster), 16.5s (1 speedster)|
|skidbladnir|3|ACE|1501|lost|34.8|0|9.7|8.4/9.7/0|9.7|—|7/4.8|150/81/155.2/81|0/0/0|no|—|2/0/0/0/0/0|0/0|—|—|0/0|20/8/0|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 10.2s (1 speedster), 12.3s (1 speedster), 14.4s (1 speedster), 16.5s (1 speedster)|
|skidbladnir|3|ACE|9007|lost|37.3|0|11.4|3.8/10.7/0|10.7|—|7/5.2|109.3/64.3/64.3/49.8|0/0/0|no|—|2/0/0/0/0/0|0/0|—|—|0/0|20/11/0|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 10.2s (1 speedster), 12.3s (1 speedster), 14.4s (1 speedster), 16.5s (1 speedster)|
|skidbladnir|3|AVERAGE|718|lost|21.2|0|11.8|0.6/12.2/0|12.2|—|7/3.8|115.9/70.6/158.2/39.6|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 10.2s (1 speedster), 12.3s (1 speedster), 14.4s (1 speedster), 16.5s (1 speedster)|
|skidbladnir|3|AVERAGE|1501|lost|23.8|0|11.6|0.7/11.8/0|11.8|—|6/3.6|83.1/108.3/319.9/105.8|0/0/0|no|yes|1/0/2/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 10.2s (1 speedster), 12.3s (1 speedster), 14.4s (1 speedster), 16.5s (1 speedster)|
|skidbladnir|3|AVERAGE|9007|lost|24.2|0|12.3|0.5/12.8/0|12.9|—|6/3.9|84.4/99.2/297.7/74.4|0/0/0|no|yes|1/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 skidbladnir), 6s (1 speedster), 8.1s (1 speedster), 10.2s (1 speedster), 12.3s (1 speedster), 14.4s (1 speedster), 16.5s (1 speedster)|
|ash|1|ACE|718|win|86.7|0|11.3|0/50.1/7|26.9|7|1/0.9|0/3.5/51.2/47.1|100/100/100|yes|—|2/0/0/0/0/0|0/0|0|0|274/190|4/0/0|0s (1 scrapper), 24.8s (1 scrapper)|
|ash|1|ACE|1501|win|61.3|0|41.6|0.2/23.8/7|18.6|7|1/0.9|0/9.8/58.7/52.8|100/81.5/90.8|yes|—|2/0/0/0/0/0|0/0|0|0|419/410|4/0/0|0s (1 scrapper), 27.6s (1 scrapper)|
|ash|1|ACE|9007|win|89.3|0|—|0/51.5/7|24.4|7|1/0.9|0/0/44.4/41|100/100/100|yes|—|2/0/0/0/0/0|0/0|0|0|208/140|4/0/0|0s (1 scrapper), 30.8s (1 scrapper)|
|ash|1|AVERAGE|718|win|88|0|13.2|0/52.9/7|18.8|7|1/0.9|0/0/66.8/58|100/100/100|yes|yes|2/0/0/0/0/0|0/0|0|0|228/155|0/0/0|0s (1 scrapper), 52.7s (1 scrapper)|
|ash|1|AVERAGE|1501|win|108.6|0|16|1.9/61.8/7|36|7|1/0.9|0/4.4/48.6/45.3|100/100/100|yes|yes|2/0/0/0/0/0|0/0|0|0|364/201|0/0/0|0s (1 scrapper), 43.1s (1 scrapper)|
|ash|1|AVERAGE|9007|win|88.7|0|16.5|0/53.5/7|21.6|7|1/0.9|0/0/71.7/54.1|100/100/100|yes|yes|2/0/0/0/0/0|0/0|0|0|326/221|0/0/0|0s (1 scrapper), 42.1s (1 scrapper)|
|rescue|1|ACE|718|timeout|210|0|12.4|28.2/60.1/0|11.9|0/0|4/3.1|8/39.4/57.4/53.7|36/45.1/40.6|yes|—|9/0/0/0/3/0|0/0|—|—|0/0|4/11/28|0s (3 scrapper), 55.1s (3 scrapper), 140.3s (3 scrapper)|
|rescue|1|ACE|1501|win|200.7|0|11|15.3/50.1/1.1|13.5|0/1.1|4/2.6|6.9/29.3/61.3/57.4|100/91.1/95.5|yes|—|9/0/0/0/0/0|0/0|0|0|571/171|4/9/0|0s (3 scrapper), 34.8s (3 scrapper), 140.3s (3 scrapper)|
|rescue|1|ACE|9007|timeout|210|0|13.3|20.3/52.9/0.5|12.6|0/0.5|4/2.8|6/40.9/70.9/68|100/48.7/74.3|yes|—|9/0/0/0/3/0|0/0|—|—|638/182|4/9/0|0s (3 scrapper), 59.3s (3 scrapper), 155.8s (3 scrapper)|
|rescue|1|AVERAGE|718|lost|103|0|13.6|10.8/20.7/0|11.8|0|4/2.9|13.4/40.2/73.4/69.9|0/0/0|no|yes|6/0/0/0/0/0|0/0|—|—|124/72|0/0/0|0s (3 scrapper), 50.5s (3 scrapper)|
|rescue|1|AVERAGE|1501|lost|178.2|0|12.2|19.2/58.1/0|11.9|0/0|4/2.7|7.1/40.7/73.4/66.7|0/0/0|no|yes|9/0/0/0/0/0|0/0|—|—|226/76|0/0/0|0s (3 scrapper), 49.8s (3 scrapper), 130.5s (3 scrapper)|
|rescue|1|AVERAGE|9007|lost|73.8|0|12.8|1.7/23.3/0|11.8|0|4/3.2|13/39/79.7/75.6|0/0/0|no|yes|6/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (3 scrapper), 40.1s (3 scrapper)|
|recorderRin|1|ACE|718|win|158.8|0|12.3|5/77.8/1.5|44.6|1.5|3/1.7|4.2/21.9/44.6/39.7|100/100/100|yes|—|4/0/0/0/0/0|0/0|0|0|569/215|4/3/0|0s (3 scrapper), 50.8s (1 demon, 1 scrapper)|
|recorderRin|1|ACE|1501|win|92.7|0|11|9.9/31.6/0|15.1|0|3/2.3|14.9/50.5/64.1/58.3|100/73.1/86.5|yes|—|5/0/0/0/0/0|0/0|0|0|423/274|4/4/0|0s (3 scrapper), 38.6s (1 demon, 1 scrapper)|
|recorderRin|1|ACE|9007|win|109.2|0|13.5|10.2/47.2/0|20.1|0|3/2.1|3.8/23.1/64.8/61.5|100/98.7/99.3|yes|—|5/0/0/0/0/0|0/0|0|0|358/197|4/4/0|0s (3 scrapper), 45.4s (1 demon, 1 scrapper)|
|recorderRin|1|AVERAGE|718|win|97|0|13.5|11/23.5/0|12.2|0|3/2.2|5.6/23.5/83.5/77.9|34.5/42.6/38.6|yes|yes|5/0/0/0/0/0|0/0|0|0|814/503|0/0/0|0s (3 scrapper), 37.1s (1 demon, 1 scrapper)|
|recorderRin|1|AVERAGE|1501|win|123.8|0|12.2|14.3/42.9/0|18.5|0|3/2.3|5.3/38.8/49.4/46|91.5/65.9/78.7|yes|yes|5/0/0/0/0/0|0/0|0|0|654/317|0/0/0|0s (3 scrapper), 41.3s (1 demon, 1 scrapper)|
|recorderRin|1|AVERAGE|9007|win|105.2|0|12.8|9.3/44/0|12.3|0|3/2|8.6/40.5/73/67.3|77.5/49.1/63.3|yes|yes|5/0/0/0/0/0|0/0|0|0|423/241|0/0/0|0s (3 scrapper), 63.1s (1 demon, 1 scrapper)|
|recorderPaul|1|ACE|718|win|170|0|11|32.5/37.5/0.5|15.4|0.5/0|5/3.1|10.2/47.3/70.9/67.4|80.6/19.8/50.2|yes|—|12/0/0/0/0/0|0/0|0|0|287/101|4/12/14|0s (4 scrapper), 43.3s (1 demon, 3 scrapper), 93s (1 demon, 3 scrapper)|
|recorderPaul|1|ACE|1501|win|203.8|0|11.4|21.3/40.4/2.6|12.8|2.5/0|5/3.1|10.9/73.3/70.1/65.1|100/23.5/61.8|yes|—|12/0/0/0/0/0|0/0|0|0|542/160|4/12/7|0s (4 scrapper), 43.4s (1 demon, 3 scrapper), 108.7s (1 demon, 3 scrapper)|
|recorderPaul|1|ACE|9007|timeout|210|0|10.2|22.6/43.8/1.8|10.7|1.8/0|5/3.2|7.7/28/69.1/64.3|100/60.3/80.2|yes|—|12/0/0/0/3/0|0/0|—|—|622/178|4/13/0|0s (4 scrapper), 51s (1 demon, 3 scrapper), 118.4s (1 demon, 3 scrapper)|
|recorderPaul|1|AVERAGE|718|lost|132.2|0|12.8|18/33.7/0|12|0/0|5/3.2|10.4/39/68.1/62.2|0/0/0|no|yes|11/0/0/0/0/0|0/0|—|—|95/43|0/0/0|0s (4 scrapper), 35.6s (1 demon, 3 scrapper), 116.3s (1 demon, 3 scrapper)|
|recorderPaul|1|AVERAGE|1501|lost|64.9|0|12.6|9.3/23.9/0|12.2|0|5/3.3|15.7/74.9/62.9/59.2|0/0/0|no|yes|8/0/0/0/0/0|0/0|—|—|110/102|0/0/0|0s (4 scrapper), 44.4s (1 demon, 3 scrapper)|
|recorderPaul|1|AVERAGE|9007|lost|96.1|0|11.4|9.6/29.6/0|12.1|0|5/3.5|9.4/27.5/82.4/71.8|0/0/0|no|yes|8/0/0/0/0/0|0/0|—|—|87/54|0/0/0|0s (4 scrapper), 59.9s (1 demon, 3 scrapper)|
|redwake|1|ACE|718|lost|21.1|0.8|12.9|1.9/12.9/0|13.7|—|3/3|68.3/128.1/37/34.1|0/0/0|no|—|3/0/0/0/0/0|0/0|—|—|0/0|1/1/0|0s (2 scrapper, 1 demon)|
|redwake|1|ACE|1501|lost|29.6|0.8|13.3|5.4/14.1/0|14.1|—|3/3|121.8/87.3/14.2/12.2|0/0/0|no|—|3/0/0/0/0/0|0/0|—|—|225/457|1/4/0|0s (2 scrapper, 1 demon)|
|redwake|1|ACE|9007|lost|49.7|0.8|12.9|8.6/13.4/0|14|—|3/2.7|67.6/103.8/50.7/48.3|0/0/0|no|—|3/0/0/0/0/0|0/0|—|—|0/0|4/4/0|0s (2 scrapper, 1 demon)|
|redwake|1|AVERAGE|718|lost|25.4|1.3|15.3|1.5/14.9/0|16.1|—|3/3|47.2/172.3/37.8/33|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper, 1 demon)|
|redwake|1|AVERAGE|1501|lost|25.9|1.3|15.9|1.3/15.5/0|16.8|—|3/3|41.7/162.2/37.1/32.4|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper, 1 demon)|
|redwake|1|AVERAGE|9007|lost|26.2|1.3|15.2|1.3/15.3/0|16.6|—|3/3|54.9/185.4/64.1/59.5|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 scrapper, 1 demon)|
|kestrel|2|ACE|718|lost|28.2|0.5|0.8|8.2/1/0.5|8.2|—|11/9.7|140.3/117/287.1/242.4|0/0/0|no|—|8/4/0/0/0/0|2/0|—|—|253/538|8/8/7|0.5s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 6.5s (1 scrapper), 8.6s (1 scrapper), 10.7s (1 scrapper), 12.8s (1 scrapper)|
|kestrel|2|ACE|1501|lost|28.8|0|0.3|6.1/0.3/0|3.7|—|11/9.2|166.6/172.8/266.5/241.5|0/0/0|no|—|7/4/0/0/0/0|4/0|—|—|240/500|12/6/7|0s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|kestrel|2|ACE|9007|lost|26.1|0|0.3|6/0.2/0|4.1|—|11/9.9|163/137.8/199.7/197.4|0/0/0|no|—|7/4/0/0/0/0|2/0|—|—|102/234|4/6/7|0s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|kestrel|2|AVERAGE|718|lost|16.2|0|0.3|3.4/0.1/0|3.4|—|11/9.3|163.1/178/333.7/333.7|0/0/0|no|yes|6/4/0/0/0/0|1/0|—|—|81/300|0/0/0|0s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|kestrel|2|AVERAGE|1501|lost|16.3|0|0.3|3.4/0.1/0|3.4|—|11/9.3|158.4/162.1/364.8/331.6|0/0/0|no|yes|6/4/0/0/0/0|1/0|—|—|130/479|0/0/0|0s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|kestrel|2|AVERAGE|9007|lost|14.7|0|0.3|3.6/0/0|3.6|—|11/9.2|162.9/207.7/403.2/366.5|0/0/0|no|yes|5/4/0/0/0/0|1/0|—|—|102/415|0/0/0|0s (1 rookery, 1 ironjaw, 1 barge, 1 lancer, 2 demon, 2 wayfarer), 6s (1 scrapper), 8.1s (1 scrapper), 10.2s (1 scrapper), 12.3s (1 scrapper)|
|paul|2|ACE|718|Paul lost|105.3|0|7.6|4/30.3/5|15|5/0|4/2.3|23.4/49.6/241.6/120.8|100/60.1/75|yes|—|6/0/3/0/0/0|0/0|—|—|953/543|16/3/0|0s (1 demon, 1 scrapper), 26.4s (1 demon, 1 scrapper), 55.2s (1 demon, 2 scrapper)|
|paul|2|ACE|1501|win|131.6|0|8.8|2.6/23.3/50.9|45.8|5/0|4/1.3|1.4/30.6/171/88.9|100/100/100|yes|—|4/0/6/0/0/0|0/0|45.5|45.8|1206/550|16/0/0|0s (1 demon, 1 scrapper), 29.6s (1 demon, 1 scrapper), 51.2s (1 demon, 2 scrapper)|
|paul|2|ACE|9007|win|125.1|0|8.8|25.6/18.8/7.8|12.1|5/0|4/1.9|1.9/20.1/220.1/98.8|100/100/100|yes|—|5/0/7/0/0/0|0/0|24.9|2.8|1207/579|16/0/0|0s (1 demon, 1 scrapper), 23.1s (1 demon, 1 scrapper), 64.7s (1 demon, 2 scrapper)|
|paul|2|AVERAGE|718|lost|202.3|0|10.7|6.5/20.1/5|17|5/0|4/2|18.4/119.2/271.3/39.1|0/0/0|no|yes|6/0/3/0/0/0|0/0|—|—|548/162|0/0/0|0s (1 demon, 1 scrapper), 121.5s (1 demon, 1 scrapper), 173s (1 demon, 2 scrapper)|
|paul|2|AVERAGE|1501|timeout|300|0|9|4.7/20.9/90.5|85.5|5/0|4/1.4|1.2/34.6/201.6/25.4|100/100/100|yes|yes|3/0/1/0/0/0|0/0|—|—|618/124|0/0/0|0s (1 demon, 1 scrapper), 51.6s (1 demon, 1 scrapper), 209.4s (1 demon, 2 scrapper)|
|paul|2|AVERAGE|9007|lost|170.4|0|9|5.7/23.7/5|19.8|5/0|4/2.2|14.8/94.3/262.6/44.4|0/0/0|no|yes|6/0/2/1/0/0|0/0|—|—|527/186|0/0/0|0s (1 demon, 1 scrapper), 81.1s (1 demon, 1 scrapper), 121s (1 demon, 2 scrapper)|
|courier|2|ACE|718|win|31|0|4.4|4.5/8.7/0|8|—|4/4|131.5/0/253.3/75.4|28.2/0/10.6|yes|—|3/0/0/0/0/0|0/0|0|0|0/0|8/4/0|0s (1 drover, 1 siege, 2 scrapper)|
|courier|2|ACE|1501|win|33.4|0|4.4|5.2/11.6/0|8.3|—|4/4|111.4/0/222.9/66.5|11.6/0.2/4.5|yes|—|3/0/0/0/0/0|0/0|0|0|0/0|8/6/0|0s (1 drover, 1 siege, 2 scrapper)|
|courier|2|ACE|9007|win|34.5|0|4.4|6.3/8.7/0|8.3|—|4/4|100.9/0/177.4/59.1|66.7/0/25|yes|—|3/0/0/0/0/0|0/0|0|0|0/0|8/6/0|0s (1 drover, 1 siege, 2 scrapper)|
|courier|2|AVERAGE|718|lost|24.8|0|4.4|0/12.8/0|9.4|—|4/4|55.6/0/174.2/0|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 drover, 1 siege, 2 scrapper)|
|courier|2|AVERAGE|1501|lost|25.4|0|4.4|0/13.3/0|9.8|—|4/4|85.2/0/182.1/0|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 drover, 1 siege, 2 scrapper)|
|courier|2|AVERAGE|9007|lost|27.3|0|4.4|0/13.2/0|9.9|—|4/4|70.2/0/202/8.8|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 drover, 1 siege, 2 scrapper)|
|relay|1|ACE|718|win|137.4|0|17.3|20.2/22.1/0|12.9|—|2/1.9|8.7/55.5/50.6/48|50.4/30.1/40.3|yes|—|2/0/1/1/0/0|0/0|—|0|0/0|4/7/0|0s (2 talon)|
|relay|1|ACE|1501|win|109.1|0|14.6|14.6/19.5/0|15.4|—|2/1.9|8.3/27/52.8/51.2|85.5/59.9/72.7|yes|—|2/0/0/0/0/0|0/0|—|0|0/0|4/4/0|0s (2 talon)|
|relay|1|ACE|9007|win|78.3|0|14.4|11/16.1/0|15.2|—|2/1.8|8.4/60.5/56.7/54.4|96/34.8/65.4|yes|—|2/0/1/1/0/0|0/0|—|0|0/0|4/3/0|0s (2 talon)|
|relay|1|AVERAGE|718|lost|54.7|0|15.2|7.8/16.3/0|16|—|2/2|17.6/48.3/41.7/39.5|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 talon)|
|relay|1|AVERAGE|1501|lost|71.7|0|16.9|8.6/17.9/0|17.6|—|2/1.7|14.2/56.1/53.6/51.9|0/0/0|no|yes|2/0/1/1/0/0|0/0|—|—|0/0|0/0/0|0s (2 talon)|
|relay|1|AVERAGE|9007|lost|48.4|0|17.4|3.1/24.4/0|18.2|—|2/2|19.8/59.5/29.7/27.3|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 talon)|
|beam|1|ACE|718|lost|76.7|6.2|9.5|39/5/0|10.3|—|3/3|22.7/120.5/31.3/29.7|0/0/0|no|—|3/0/0/0/0/0|1/2|—|—|0/0|4/6/22.2|0s (1 demon, 2 scrapper)|
|beam|1|ACE|1501|lost|177.3|6.3|9.6|43/11/0|10.9|0|4/2.5|19.3/113.7/58.2/57.2|0/0/0|no|—|6/0/1/0/0/0|2/0|—|—|678/229|4/9/16.1|0s (2 demon, 1 scrapper), 115.8s (3 scrapper)|
|beam|1|ACE|9007|lost|46.2|7.3|17.6|20.2/4.9/0|12.2|—|3/2.4|104/80.6/49.4/46.8|0/0/0|no|—|3/0/1/1/0/0|0/1|—|—|0/0|4/3/7|0s (2 demon, 1 scrapper)|
|beam|1|AVERAGE|718|lost|59.8|6.6|10.2|11.7/5/0|11|—|3/3|12/92.3/63.2/61.2|0/0/0|no|no|3/0/0/0/0/0|0/1|—|—|0/0|0/0/0|0s (1 demon, 2 scrapper)|
|beam|1|AVERAGE|1501|lost|70.5|9.9|12.2|16.6/4/0|13.9|—|3/3|12.8/117.5/49.4/47.7|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 demon, 1 scrapper)|
|beam|1|AVERAGE|9007|lost|21.6|8.6|12.6|8.6/5.2/0|13.8|—|3/3|80.4/24.9/66.5/61|0/0/0|no|no|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 demon, 1 scrapper)|
|opportunist|2|ACE|718|win|8|4.8|—|4.8/2.6/0|7.4|—|3/3|0/0/119.5/22.4|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|4/0/0|0s (1 demon, 2 scrapper)|
|opportunist|2|ACE|1501|win|70.8|5.1|8.4|15.9/5.3/0|7.8|0|4/2.4|18.6/100.8/226.3/144.9|100/71.4/82.1|yes|—|5/0/3/1/0/0|0/0|9.8|0|3503/2969|16/4/0|0s (2 demon, 1 scrapper), 40.7s (1 demon, 2 scrapper)|
|opportunist|2|ACE|9007|win|8.1|4.8|—|4.8/2.6/0|7.4|—|3/3|0/0/118.8/22.3|100/100/100|yes|—|0/0/0/0/0/0|0/0|—|0|0/0|4/0/0|0s (2 demon, 1 scrapper)|
|opportunist|2|AVERAGE|718|lost|31.3|5.5|9|7/3/0|8.5|—|3/3|46/203/183.8/23|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 demon, 2 scrapper)|
|opportunist|2|AVERAGE|1501|lost|75.5|6|9|9.2/3/0|9|—|3/2.6|21.5/119.2/294/52.5|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|421/335|0/0/0|0s (2 demon, 1 scrapper)|
|opportunist|2|AVERAGE|9007|lost|51.2|5.5|9.9|9.4/3/0|8.5|—|3/2.3|32.8/91.4/261.2/57.4|0/0/0|no|yes|2/0/1/0/0/0|0/0|—|—|1283/1503|0/0/0|0s (2 demon, 1 scrapper)|
|sealed|2|ACE|718|win|67.5|4.8|7.4|19.7/5.8/1.4|8.9|1.4|3/2.4|16.9/82.7/261.3/149.3|100/33.4/58.3|yes|—|1/0/6/0/0/0|0/0|43.5|0|3514/3124|16/6/0|0s (1 demon, 2 scrapper), 28.1s (3 scrapper)|
|sealed|2|ACE|1501|win|92.4|5.1|7.7|15.4/5.3/2.5|10.2|2.5|3/2.4|18.2/109.1/252.6/107.8|100/62.7/76.7|yes|—|5/0/5/1/0/0|0/0|—|0|3031/1969|16/5/0|0s (2 demon, 1 scrapper), 48.6s (1 demon, 2 scrapper)|
|sealed|2|ACE|9007|win|90.6|4.8|7.7|19.4/5.3/0.4|8.8|0.4|3/2.5|23.8/113.9/208.6/117.2|99.8/1.4/38.2|yes|—|2/0/2/0/0/0|1/0|10|0|4130/2735|16/7/0|0s (2 demon, 1 scrapper), 34.2s (3 demon)|
|sealed|2|AVERAGE|718|lost|39|5.5|8.5|6.8/3/0|8.5|—|3/3|33.8/103/202.9/38.4|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 demon, 2 scrapper)|
|sealed|2|AVERAGE|1501|lost|71.7|6|8.9|8.8/3/0|9|—|3/3|21.8/150.7/187.5/38.5|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 demon, 1 scrapper)|
|sealed|2|AVERAGE|9007|lost|56.9|5.5|8.6|9.5/3/0|8.5|—|3/2.3|15.8/63.3/257.5/49.6|0/0/0|no|yes|2/0/1/0/0/0|0/0|—|—|1283/1354|0/0/0|0s (2 demon, 1 scrapper)|
|fieldClaim|1|ACE|718|lost|160.3|6.2|9.5|28.2/8.8/0|10.3|0|4/2.9|29.2/82.7/68.8/67.4|0/0/0|no|—|6/0/2/1/0/0|0/0|—|—|403/151|4/12/0|0s (1 demon, 2 scrapper), 134.7s (3 scrapper)|
|fieldClaim|1|ACE|1501|lost|174.9|6.2|9.5|41/7/0|10.3|0|4/2.8|22.6/122.8/61.8/60.7|0/0/0|no|—|5/0/1/0/0/0|0/0|—|—|491/168|4/11/0|0s (2 demon, 1 scrapper), 147.3s (3 scrapper)|
|fieldClaim|1|ACE|9007|lost|61.9|6.4|12.5|19.3/4.1/0|10.5|—|3/3|45.5/197.6/61/58.1|0/0/0|no|—|3/0/0/0/0/0|0/0|—|—|0/0|4/6/0|0s (2 demon, 1 scrapper)|
|fieldClaim|1|AVERAGE|718|lost|31.5|6.9|10.4|7.4/4.4/0|11.3|—|3/3|28.6/226.9/34.3/30.5|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (1 demon, 2 scrapper)|
|fieldClaim|1|AVERAGE|1501|lost|33.8|6.8|10.4|9/6.5/0|11.3|—|3/3|37.3/152.7/67.5/63.9|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 demon, 1 scrapper)|
|fieldClaim|1|AVERAGE|9007|lost|28.3|6.9|11.2|7.8/4.5/0|11.3|—|3/3|38.2/148.5/80.6/76.4|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (2 demon, 1 scrapper)|
|veilWarrant|2|ACE|718|win|49.1|8.2|12.9|7.2/9.1/7.5|12.5|2.6|3/2.1|6.1/72/227.1/129.4|100/97.7/98.5|yes|—|2/0/2/0/0/2|0/0|—|0|33375/40743|16/0/0|4.8s (3 scrapper), 37.3s (1 demon, 2 scrapper)|
|veilWarrant|2|ACE|1501|win|33.9|8.2|11.5|6/10.4/6.2|12.4|1.4|3/2.1|10.6/109.7/217.6/189.3|100/93.5/95.9|yes|—|1/0/0/0/0/2|0/0|0|0|33214/58757|16/0/0|4.8s (3 scrapper), 24.3s (1 demon, 2 scrapper)|
|veilWarrant|2|ACE|9007|win|41.2|8.2|13.3|7.2/9.9/4.8|12.4|0|4/2.2|20.4/68.4/254.6/163|100/82.3/88.9|yes|—|4/0/1/0/0/2|0/0|17.1|0|33488/48730|16/1/0|4.8s (3 scrapper), 29.2s (1 demon, 2 scrapper)|
|veilWarrant|2|AVERAGE|718|lost|117|9.6|13.8|10.3/5.4/4.8|14.2|0|4/3|23.1/68.2/260.6/32.8|0/0/0|no|yes|6/0/2/0/0/0|0/0|—|—|1086/557|0/0/0|4.8s (3 scrapper), 81s (1 demon, 2 scrapper)|
|veilWarrant|2|AVERAGE|1501|lost|161.6|9.6|13.2|11.2/4.9/4.8|14.1|0|4/2.8|13.4/82.8/267.3/32.3|0/0/0|no|yes|6/0/1/0/0/0|0/0|—|—|809/300|0/0/0|4.8s (3 scrapper), 133.8s (1 demon, 2 scrapper)|
|veilWarrant|2|AVERAGE|9007|lost|37|9.6|15|4.8/4.5/4.8|14.2|—|3/2.6|48.7/74.7/241.8/9.7|0/0/0|no|yes|3/0/0/0/0/0|0/0|—|—|0/0|0/0/0|4.8s (3 scrapper)|
|deckWarrant|3|ACE|718|win|70.2|0.5|8.2|11.1/22.1/0.9|8.3|0/0.9|4/2.6|48.7/38.5/237.7/140.2|85.7/0/34.1|yes|—|4/0/3/0/0/2|0/4|31.8|0|78942/67504|32/6/0|0s (3 scrapper), 22.9s (3 scrapper), 47.1s (1 lancer, 2 scrapper)|
|deckWarrant|3|ACE|1501|win|92|0.5|6.6|8.8/20/25.9|24.8|1.1/0|4/1.7|17.6/37.8/222.4/125.9|100/73.1/83.8|yes|—|2/0/4/0/0/0|0/3|47.1|24.8|81480/53149|32/4/0|0s (3 scrapper), 24.4s (3 scrapper), 43.3s (1 lancer, 2 scrapper)|
|deckWarrant|3|ACE|9007|win|67.5|0.5|7.6|11.1/18.2/2|10|0/2|4/2.6|16/47.1/262.1/145.7|100/62/77.1|yes|—|4/0/3/1/0/2|0/4|21.7|0|77499/68854|32/5/0|0s (3 scrapper), 26.4s (3 scrapper), 50.9s (1 lancer, 2 scrapper)|
|deckWarrant|3|AVERAGE|718|lost|42|0.7|9.5|0.7/8.8/0|9.5|—|3/3|54.2/89.9/291.2/31.4|0/0/0|no|yes|2/0/0/0/0/0|0/0|—|—|0/0|0/0/0|0s (3 scrapper)|
|deckWarrant|3|AVERAGE|1501|lost|99|0.7|8|25.5/8.7/0|12.1|0/0|4/2.8|22.4/35.8/373.4/104.3|0/0/0|no|yes|7/0/1/0/0/0|6/3|—|—|5722/3468|0/0/0|0s (3 scrapper), 36.6s (3 scrapper), 77.4s (1 lancer, 2 scrapper)|
|deckWarrant|3|AVERAGE|9007|lost|101.5|0.7|9.8|11.4/23.3/0|9.3|0/0|4/2.6|25.4/54.4/338.8/101.1|0/0/0|no|yes|7/0/2/0/0/0|0/0|—|—|5815/3439|0/0/0|0s (3 scrapper), 32.6s (3 scrapper), 69.3s (1 lancer, 2 scrapper)|
|oldPlan1|2|ACE|718|win|13.5|0|6.9|2.6/6.9/0|6.9|—|2/1.9|22.3/102.3/222.5/164.6|100/84.5/90.3|yes|—|0/0/1/0/0/1|0/0|—|0|27319/121568|8/2/0|0s (1 demon, 1 scrapper)|
|oldPlan1|2|ACE|1501|win|25.1|0|8.9|1.6/15.6/4.6|11|4.6|2/1.1|2.4/69.4/148.4/131.6|100/100/100|yes|—|0/0/1/0/0/1|0/0|—|0|28733/68776|8/2/0|0s (1 scrapper), 15s (1 demon, 1 scrapper)|
|oldPlan1|2|ACE|9007|win|26.6|0|9.1|0.8/16.3/4.5|12.4|4.5|2/1.2|0/60.9/160.2/124.1|100/100/100|yes|—|0/0/1/0/0/1|0/0|—|0|28743/64834|8/1/0|0s (1 scrapper), 15s (1 demon, 1 scrapper)|
|oldPlan1|2|AVERAGE|718|win|18.1|0|7.9|2.5/7.9/0|7.9|—|2/1.9|43.2/159.6/239.3/119.7|97/0/36.3|yes|yes|0/0/1/0/0/1|0/0|—|0|27319/90811|0/0/0|0s (1 demon, 1 scrapper)|
|oldPlan1|2|AVERAGE|1501|win|43.8|0|10.5|3.2/15.2/0|10.5|0|3/1.7|41.1/109.6/230.2/76.7|28.6/3.3/12.8|yes|yes|2/0/1/0/0/1|0/0|—|0|28733/39375|0/0/0|0s (1 scrapper), 15s (1 demon, 1 scrapper)|
|oldPlan1|2|AVERAGE|9007|win|33.6|0|13|1.1/15.5/0|9.7|0|3/1.7|3.6/92.9/253.8/94.7|100/72/82.5|yes|yes|3/0/1/0/0/1|0/0|—|0|28743/51378|0/0/0|0s (1 scrapper), 15s (1 demon, 1 scrapper)|
|oldPlan2|2|ACE|718|win|58.6|0|7.6|7.4/20.7/0|8.4|0/0|3/1.9|19.4/56.3/178.1/124.8|100/66.8/79.3|yes|—|3/0/3/0/0/1|0/0|41.8|0|30786/31504|16/4/0|0s (2 scrapper), 21.8s (2 scrapper), 39.7s (1 demon, 1 scrapper)|
|oldPlan2|2|ACE|1501|win|60.3|0|7|7.8/19.5/0|7.6|0/0|3/1.9|9/79.6/177.1/124.3|100/85.1/90.7|yes|—|3/0/4/0/0/1|0/0|—|0|31060/30897|16/4/0|0s (2 scrapper), 18s (2 scrapper), 42s (1 demon, 1 scrapper)|
|oldPlan2|2|ACE|9007|win|58.9|0|7.3|6.9/21.4/2.5|10.7|2.5/0|3/1.8|5.1/127.3/198.6/122.2|100/89.6/93.5|yes|—|1/0/2/0/0/1|0/0|23.3|0|30886/31463|16/4/0|0s (2 scrapper), 21.3s (2 scrapper), 40.6s (1 demon, 1 scrapper)|
|oldPlan2|2|AVERAGE|718|lost|94.4|0|9|3.5/13.4/0|9.1|0/0|4/2.9|10.8/37.5/307.6/57.8|0/0/0|no|yes|6/0/2/0/0/0|0/0|—|—|869/552|0/0/0|0s (2 scrapper), 35s (2 scrapper), 74.7s (1 demon, 1 scrapper)|
|oldPlan2|2|AVERAGE|1501|win|90|0|8.4|4.2/13.4/0|9|0/0|4/2.7|12/93.4/319.5/65.4|38/0/14.2|yes|yes|5/0/0/0/0/3|0/0|61.9|0|30044/20037|0/0/0|0s (2 scrapper), 32.7s (2 scrapper), 67.7s (1 demon, 1 scrapper)|
|oldPlan2|2|AVERAGE|9007|lost|87.7|0|9.2|4.8/13.8/0|9.2|0/0|4/2.6|17.1/106.7/277/67|0/0/0|no|yes|4/0/1/0/0/0|0/0|—|—|1371/938|0/0/0|0s (2 scrapper), 22s (2 scrapper), 57s (1 demon, 1 scrapper)|

</details>
