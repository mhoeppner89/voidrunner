# Chapter 1: The Last Call (draft plan)

The first chapter of the Janus arc in [STORY.md](STORY.md). Tier I, Helios Verge and Meridian, roughly 60–90 minutes of play with two boss fights, spread across normal career flying. Revised after the first playable version felt too short and the player too much in control. The game carries the dialogue in English and German.

## Rules for this chapter

The dialogue below is the plan. The final wording, revised for natural speech in English and German, lives in `src/game/storyCampaign.js` and `authoring/voice/script.json`.


- **Hold back the twists.** Chapter 1 only establishes its own mystery: the parents made a call during the battle, the flagship cleared them, Concord's record calls them deserters, four minutes of the call are missing, and someone with a fleet is willing to kill to bury it. No line names Janus, Lanewright, the machine, the League, Rask, Corne, the Ellida or the Listeners' faith. Clues may point (Haven scrip, a Heimdall's silhouette, Mara's evasions); nobody explains them.

- Nobody explains the game. No dialogue names a button, a menu, a price or a mechanic. Objectives in the log are one short line in the world's terms ("Mara wants to talk. Not over the radio.").
- Radio stays realistic: no one discusses the recorder on an open channel. Sensitive things happen face to face in a bar or a back office.
- The truth needs two sources. The recording is the first, the gate relay log the second.
- Story steps pay nothing themselves. Fights pay ordinary flight bounties.
- Voiced lines addressed to the player stay gender-neutral and never use a name for the player.

## Start

Twenty flight minutes after the prologue ends, Mara calls while the pilot is in Helios Verge:

> **Mara (radio):** "It's done. Come to the bar when you can. Not over the radio."

If the pilot is elsewhere, the call waits for the next arrival in Helios Verge. Objective line: *Mara wants to talk at Helix.*

## Steps

### 1. The call (Helix bar)

Mara and Rin are at a back table. Mara plays the decoded recording. The player hears it as the cockpit hears radio. It opens inside the Wanderer's cockpit, the parents alone for a moment before the call; then two voices on a bad line, then a third.

> **Aron Vek:** "That's as close as she goes. Any closer and we're scraping paint."
> **Ada Vek:** "Then it's close enough. Aron… if this goes wrong…"
> **Aron Vek:** "It won't. Mara's got the kids till Sunday. We promised them pancakes."
> **Ada Vek:** "Pancakes. Right. Open the channel."

> **Ada Vek:** "Flagship, this is Wanderer. Ada and Aron Vek. We're alongside it now. We can stop it from here."
> **Aron Vek:** "We need forty seconds and no fire on this section."
> **Flagship:** "Wanderer, say again. You are alongside the hostile?"
> **Ada Vek:** "Forty seconds. Then pull your ships back from it. All of them."
> **Flagship:** "Understood, Wanderer. All ships, hold fire on the dorsal section. God help you."

The recording ends in a burst of noise.

> **Rin:** "That's Mum."
> **Mara:** "Concord's record says they turned away without clearance. Deserters. You just heard the flagship clear them."
> **Rin:** "Stop what?"
> **Mara:** "It breaks off there. That's all the recorder kept."
> **Rin:** "One recording against Concord's word. They'll say it's fake."
> **Mara:** "Then find a second copy. A call like that went through the gate relay. Gatehouse Twelve keeps the relay logs."
> **Rin:** "I'll pull Concord's own record at Rookhaven. You take Meridian."

Player choices (silent): "We'll prove it." / "Why did Concord bury this?" (Mara: "Ask them. I'd like to know too.")

Objective line: *Find the relay log at Gatehouse Twelve, Meridian.*

### 2. Gatehouse Twelve (Meridian)

The pilot crosses the reopened gate and docks at Gatehouse Twelve. The gate clerk, **Tamsin Orl**, works the night shift in the relay office.

> **Tamsin:** "Relay logs from fifteen years back? Nobody's asked for those since the inquiry."
> **Tamsin:** "They were never moved to the new system. The old relay buoy by the gate still holds them. I can give you the maintenance code. If anyone asks, you were checking its lamp."

Objective line: *Read the old relay buoy near the Meridian gate.*

### 3. The relay buoy (Meridian, flight)

A small, dark buoy sits inside the restricted approach on the Meridian side of the gate. The pilot flies to it, holds within scan range and reads it with the normal scan. The buoy only kept headers: sender, receiver, time and length, not the content, which was encrypted end to end.

Halfway through the read, a Concord patrol on the approach hails the pilot for loitering in the restricted zone. The pilot can comply (the inspection logs the visit, and Concord's later interest in the family starts here) or cut the transponder and slip behind the gate structure until the patrol passes, as Paul taught in the prologue, then finish the read.

### 4. Four minutes (Gatehouse Twelve)

> **Tamsin:** "Here. Wanderer to the flagship, sixteen minutes past the hour. That matches your copy."
> **Tamsin:** "Length doesn't. The relay carried eleven minutes and forty seconds. Your copy runs seven forty. Four minutes are missing."
> **Tamsin:** "The relay only kept the envelope. The words are on your recorder, or in the flagship's comms core. Nobody ever pulled that. It's still out in the Mourning Line."

Objective line: *Find the flagship's comms core in the Mourning Line.*

### 5. The flagship (Mourning Line, boss fight 1: escape)

The pilot returns through the gate to the Mourning Line in Helios Verge. Two unmarked cutter tugs are clamped to the bridge of the wrecked Concord flagship. **Vey Corne**, Captain Rask's enforcer, commands the operation from an unmarked Artemis. The player learns neither name in this chapter: the HUD and radio show an unmarked Artemis.

Paul spots the guns from his salvage site and tells the pilot to take cover. He can see the cutters going after the flagship’s comms core. He is too far away to cover the pilot.

> **Corne:** "Wrong wreck, pilot. Turn around."

Objective line: *Hide in the wreck.*

The pilot drops beside a torn section of hull, facing the fleet. A Red Njord and a Red Njord Barrage cover opposite sides of the approach. At 700–900 units from the nearest capital, the pilot is inside the Barrage’s lock range and beyond the Njord’s broadside. The first salvo should reach a pilot who holds course within 20 seconds, with the usual warning and BREAK cue.

Corne and two escorts guard the cutters at the bridge. They hold for eight seconds unless attacked. A Red Brigid between the Njords launches Balors from four damageable bays. With one minute left, Corne orders the cutters to free the core or switches to the grapple if both tugs are lost.

Corne is an ace and the Artemis holds at 35% hull even under sustained fire. Damaging Corne cannot end the operation early. The escorts and cutters can be destroyed. If both cutters are lost, Corne uses the Artemis grapple to take the core.

A pilot who turns away promptly should get clear under fire. A pilot who stays to fight should lose a stock Mercury well before the cutters finish. The heavy ships hold station. Crossing 3,000 units from the flagship, jumping away or taking a tow ends the encounter immediately. If the pilot stays, the surviving ships jump out with the core when the extraction ends. The core is lost in every case.

> **Corne (leaving):** "Core's aboard. All ships, prepare to jump."

### 6. Paul's survey log (Mourning Line and Cairn Yard)

Paul sends his position beside the wrecked frigate nearest Cairn Yard. On the way, he explains that his salvage cameras caught the cutters at work. The fleet detected his survey pings and someone told him to erase the log. At the frigate he offers to copy it, including the hull numbers and transponder codes. His two drones patch the pilot's hull if it needs repairs.

Unmarked raiders jump in 1,500–2,000 units away. Paul recognizes the voice that ordered him to erase the log. He still has the only copy aboard his ship.

> **Raider lead:** "Drop the recorder copy and keep flying. That's all we want."

If the pilot hands over the copy, the raiders concentrate on Paul. Otherwise they go after both witnesses.

> **Raider lead (on surrender):** "Got it. Now the ship."

Paul fights alongside the pilot against two successive pairs of a Morrigan and a Balor. One raider carries three Haven chits. The third wave cripples Paul's drive. He heads for Cairn Yard at half speed without boost, firing back with his turret. The pilot covers him against two more Balors, one per wave.

Paul sends his survey log once he reaches Cairn Yard or the last wave has fallen and he has been safe for five seconds. He docks for repairs either way. If Paul dies, the pilot must recover the log from his wreck and drive off the remaining raiders. His death is permanent.

### 7. Tamsin is gone (Helix, Gatehouse Twelve and the Meridian buoy)

Mara keeps the survey log as evidence. The raiders knew about the recorder copy, so she asks who saw it. If Concord logged the pilot at the buoy, Mara worries about Tamsin having to explain the visit. Otherwise she asks the pilot to warn Tamsin about the raiders.

At Gatehouse Twelve a replacement clerk says that Concord took Tamsin in for questioning if the inspection was logged. Otherwise Tamsin never came to work and someone searched her desk. She may return in a later chapter.

The replacement clerk sends the pilot back to the old Meridian buoy. After five seconds locked in range, flight pauses for a silent maintenance note in Tamsin’s handwriting.

> I’ve marked one ship for you. It met a courier at the Breakwater jump point. If anyone asks, you checked the battery.

The comparison appears below her note. *The ship’s transponder code matches one in Paul’s survey log.* Closing the panel resumes flight with the route to Breakwater set.

Objective line: *Find the unregistered transponder at Breakwater Jump Point.*

### 8. The courier (Helios Verge, boss fight 2)

The **Unmarked courier** is a Njord. The pilot starts locked on its aft starboard cargo bay. A marker points back to that bay if the pilot changes targets. The strip shows the bay’s health. Opening fire starts a 25-second jump countdown. Even losing both engines leaves the jump drive running.

An unmarked **Heimdall** stays close to the courier and trains its bow lance on the pilot. Its silhouette is a clue. The pilot can disable the lance by hitting its capacitor or ignore the guard entirely. Two Balors screen the courier for the first five seconds. Each carries its standard pulse cannons and one seeker.

Destroying the marked bay releases a canister with an **encrypted transponder key**. The marker moves to the canister. Fly through it or use a tractor beam to collect it. The three Haven chits come from the earlier ambush at the frigate. Both items stay outside trade. Nothing on the key can be read yet. It belongs to the Ellida, which chapter 3 reveals.

The courier jumps when the clock runs out. If the bay is intact, the pilot records the outbound vector and the escort follows the courier out one ship at a time. If the key dropped, the escort stays to recover it and silence the witness. The pilot can collect it even after the courier jumps, then escape or finish the fight. A tow preserves a collected key. Leaving it behind or letting the canister expire costs the pilot the key. Either way, the next meeting is at Helix.

### 9. Short (Helix bar)

Rin is back from Rookhaven with Concord's public record.

> **Rin:** "Concord's record: 'Wanderer turned away without clearance during the engagement.' Nothing about a call."
> **Rin:** "Eleven forty. Ours is seven forty."
> **Mara:** "Old recorders drop frames. Four minutes of static, most likely."
> **Rin (kept the copy):** "Why would anyone send that many ships after you over a few minutes of static?"
> **Rin (surrendered the copy):** "They already had your copy. Why go after Paul too if it was just static?"
> **Mara (if scrip was found):** "Haven scrip. Whoever paid them wasn't a Talon."
> **Rin (if the key was recovered):** "And this key? It won't open for us."
> **Mara:** "Leave it with me." (She keeps it; the player sees it again only when Mara confesses in chapter 3.)
> **Rin (if Paul lived):** "Paul called. He's all right. It'll take the crew at Cairn Yard a while to fix his drive."
> **Rin (if Paul died):** "I keep wanting to call Paul and tell him what we found."
> **Mara:** "Go get some rest. Both of you."

Paul cannot fly as a wingman again until chapter 2 starts, if he lived.

### 10. The lane reader (hook)

On the next departure from Helix, the cockpit radio briefly catches an off-band voice, calm and slow, under a repeating tone:

> **Mother Ione (off-band):** "Lane seven, open. Lane twelve, open. Lane nineteen, open. We are listening."

No marker, no objective. Later, at any bar after chapter 2 unlocks, a patron can mention it: "That's the lane readers from Unmoored. They read the gates all night." That is the lead into chapter 2.

Chapter 1 ends here. The log line reads: *The relay says four minutes are missing.*

## What has to be built

- A post-prologue story campaign module (steps, triggers, saves), separate from the tutorial quest.
- Mara's delayed call and the back-table conversation scene with Rin and Mara.
- The recording playback: three new voices on a radio filter in the bar.
- Gatehouse Twelve's relay office as a talk point, with Tamsin Orl.
- A scannable relay buoy near the Meridian gate.
- The flagship wreck encounter: Vey Corne (unmarked Artemis ace, escape-only, hull floor 35 %), two escorts, Red Njord, Red Njord Barrage, Red Brigid with four Balor bays, two cutter tugs and a 90-second extraction.
- The frigate meeting, repair drones, four unmarked waves, the escort to Cairn Yard and recovery of Paul's survey log if he dies.
- Tamsin's disappearance (two variants), a second buoy read and the unregistered transponder lead.
- The courier fight includes an unmarked Heimdall, two Balors, a timed Njord jump and a marked cargo bay that drops the encrypted transponder key.
- The recorder copy, Paul's survey log, Haven scrip and the transponder key as story cargo.
- The off-band broadcast on the next Helix departure.
- New voices to cast (original voices, no community library): Ada Vek, Aron Vek, the flagship officer, Tamsin Orl, Mother Ione, Vey Corne, the second clerk. Lead roles, Mara, Rin and Paul, already exist.

## Decided

- The enforcer is **Vey Corne**, Captain Rask's operative, in an unmarked Artemis. Chapter 1 is escape-only; the real fight comes in a later chapter.
- Tamsin Orl is detained (if Concord logged the pilot) or missing. She can return later.
- Paul can die in step 6 and then stays dead for the arc.
- Complying with the raiders no longer avoids the fight.

- Rin's trip to Rookhaven happens off screen. The player only flies steps with real play in them.
