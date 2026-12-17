# Chapter 1: The Last Call (draft plan)

The first chapter of the Janus arc in [STORY.md](STORY.md). Tier I, Helios Verge and Meridian, roughly 60–90 minutes of play with two boss fights, spread across normal career flying. Revised after the first playable version felt too short and the player too much in control. Dialogue is English; German follows once approved.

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

Objective line: *Get clear of the wreck.*

The pilot drops beside a torn section of hull, facing the fleet. A Red Njord and a Red Njord Barrage cover opposite sides of the approach. At 700–900 units from the nearest capital, the pilot is inside the Barrage’s lock range and beyond the Njord’s broadside. The first salvo should reach a pilot who holds course within 20 seconds, with the usual warning and BREAK cue.

Corne and two escorts guard the cutters at the bridge. They hold until the recognition call unless attacked. A Red Brigid between the Njords launches Balors from four damageable bays after the call. A lost fighter takes 30 seconds to replace.

> **Corne:** "Ada Vek's kid. Thought so."

Corne knows whose child the pilot is. The other side knows the family, and the player knows it.

The pilot overhears Corne on the fleet channel during the 90-second extraction. With one minute left, Corne orders the cutters to free the core or switches to the grapple if both tugs are lost. Corne tells the escorts to keep the pilot away from the bridge and hold position until the core is aboard.

Corne is an ace and the Artemis holds at 35% hull even under sustained fire. Damaging Corne cannot end the operation early. The escorts and cutters can be destroyed. If both cutters are lost, Corne uses the Artemis grapple to take the core.

A pilot who turns away promptly should get clear under fire. A pilot who stays to fight should lose a stock Mercury well before the cutters finish. The heavy ships hold station. Crossing 3,000 units from the flagship, jumping away or taking a tow ends the encounter immediately. If the pilot stays, the surviving ships jump out with the core when the extraction ends. The core is lost in every case.

> **Corne (leaving):** "You were never here. Keep it that way."

Objective line: *Take the log back to Helix.*

### 6. No transponders (Helios Verge, set piece)

On the way from the Mourning Line back to Helix (both are in Helios Verge), once the pilot is clear of the wreck field, ships jump in 1,500–2,000 units out. They carry no transponders and are not Red Talons. Their lead hails once:

> **Raider lead:** "You've got a recorder copy aboard. Drop it and fly on. Nobody needs to get hurt."

Complying no longer buys safety (change from the first draft, owner: the player is too much in control). If the pilot drops the copy, the lead collects it and then attacks anyway:

> **Raider lead:** "Got it. Now clean up."

Three groups attack, using the career group sizes: two, then two, then three with a veteran lead. Paul, working elsewhere in the Mourning Line, hears the shots and jumps in after the first group:

> **Paul:** "Heard that from the wrecks. On my way, keep them busy."

During the second group, the raiders turn on Paul and shoot out his engines (scripted at a hull threshold). He limps toward the Mourning Line wrecks at a crawl:

> **Paul:** "Engines are gone. I'm making for the wrecks. Don't let them finish me."

When the third group goes for Paul he calls “They're on me!” The pilot covers him on the way to the wrecks. Once the raiders are beaten, Paul gets away after five continuous seconds without a hostile within 2,000 units. The flight clock and quiet interval survive a reload. **If Paul's ship is destroyed, Paul dies** and stays dead for the rest of the arc (owner decision). His later appearances are removed or replaced, and the debrief changes.

A disabled raider can be boarded as usual. Its hold carries a few **Haven scrip** chits.

### 7. Tamsin is gone (Gatehouse Twelve)

Back at Helix, Mara wants Tamsin's certified relay header before anyone else hears about it. At Gatehouse Twelve a different clerk sits in the relay office.

- **If Concord logged the pilot at the buoy:** "Orl? Concord took her for questioning last night. You'd better not be the reason."
- **If the pilot went dark:** "Orl didn't come in. Her office looked like this when I got here."

Tamsin is detained or missing, not dead (owner decision), and may return in a later chapter. On her desk is a maintenance tag for the old buoy in her handwriting. Reading the buoy again (a short scan) shows a fresh header she flagged: an unregistered transponder met the raiders' ships at a point in Helios Verge two hours before the ambush.

Objective line: *Find the unregistered transponder in Helios Verge.*

### 8. The courier (Helios Verge, boss fight 2)

At the meeting point an unmarked courier waits, guarded by an unmarked **Heimdall** siege corvette and fighters. The Heimdall charges its bow lance at the pilot (its existing charge, BREAK cue and lance rules). Knocking out its capacitor stops the lance. Once the pilot attacks, the courier spools its jump (a visible clock). The escorts screen the courier for the first five seconds. Its initial heading exposes both engines on the approach. The pilot must stop the courier by taking out its engines before the jump.

The fight is winnable. When the courier's engines fail, its crew scuttles it before anyone can board. In the debris the pilot recovers an **encrypted transponder key**. Nothing on it can be read yet. (It belongs to the Ellida; chapter 3 decodes it.) If the courier jumps, the key is lost and the pilot only gets a scan of its outbound vector. Either way the chapter continues.

### 9. Short (Helix bar)

Rin is back from Rookhaven with Concord's public record.

> **Rin:** "Concord's record: 'Wanderer turned away without clearance during the engagement.' Nothing about a call."
> **Rin:** "Eleven forty. Ours is seven forty."
> **Mara:** "Old recorders drop frames. Four minutes of static, most likely."
> **Rin:** "Someone just tried to take it off you at the gate. For static?"
> **Mara (if scrip was found):** "Haven scrip. Whoever paid them wasn't a Talon."
> **Rin (if the key was recovered):** "And this key? It won't open for us."
> **Mara:** "Leave it with me." (She keeps it; the player sees it again only when Mara confesses in chapter 3.)
> **Rin (if Paul lived):** "Paul's in the repair bay. He'll fly again. Not soon."
> **Rin (if Paul died):** "Paul's gone. They killed him for a recording." (Mara says nothing.)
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
- The ambush: three unmarked groups through the shared wave system, compliance followed by an attack, Paul's arrival, his scripted engine loss, the cover leg to the wrecks and his possible permanent death.
- Tamsin's disappearance (two variants), a second buoy read and the unregistered transponder lead.
- The courier boss: an unmarked Heimdall with escorts, a courier with a jump clock and disabling engines, scuttling, and the encrypted transponder key.
- Haven scrip and the transponder key as story cargo.
- The off-band broadcast on the next Helix departure.
- New voices to cast (original voices, no community library): Ada Vek, Aron Vek, the flagship officer, Tamsin Orl, Mother Ione, Vey Corne, the second clerk. Lead roles, Mara, Rin and Paul, already exist.

## Decided

- The enforcer is **Vey Corne**, Captain Rask's operative, in an unmarked Artemis. Chapter 1 is escape-only; the real fight comes in a later chapter.
- Tamsin Orl is detained (if Concord logged the pilot) or missing. She can return later.
- Paul can die covering the retreat in step 6 and then stays dead for the arc.
- Complying with the raiders no longer avoids the fight.

- Rin's trip to Rookhaven happens off screen. The player only flies steps with real play in them.
