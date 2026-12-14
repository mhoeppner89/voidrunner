# Prologue rewrite: no hand-holding

Written by Claude (lead designer) from `docs/hand-holding-audit.md`, 2026-12-14. Owner decision: characters talk like people. Mechanical how-to leaves speech and survives only as one short silent line in the objective log (tutorialCampaign step detail or tutorialFlightGuidance). Lines not listed here keep their exact wording (their recorded takes stay valid).

## 1. Voiced lines: replace text (EN / DE)

| Key | New English | New German |
|---|---|---|
| `mara.work` | The ship is yours. Protein's cheap here on Helix, and Vesper is short of it. A full hold makes her sluggish, but it pays. | Das Schiff gehört dir. Protein ist hier auf Helix billig, und auf Vesper fehlt es. Mit vollem Laderaum ist sie träge, aber es lohnt sich. |
| `mara.work.noPrologue` | The ship is yours. Helix has cargo and the bar has work. The rest is up to you. | Das Schiff gehört dir. Helix hat Fracht, die Bar hat Arbeit. Der Rest liegt bei dir. |
| `rin.trade` | Mara's right about the Protein. Fill the hold, and I'll fly out with you. | Mara hat recht mit dem Protein. Mach den Laderaum voll, dann fliege ich mit dir raus. |
| `rin.trade.noPrologue` | She flies beautifully once you know her. Don't scratch the paint. | Sie fliegt wunderbar, wenn man sie kennt. Mach mir keine Kratzer in den Lack. |
| `rin.legal` | Just Protein. Keep anything on a weapons manifest out of your hold. Concord inspects on these lanes. | Nur Protein. Lass alles mit Waffenfracht aus dem Laderaum. Concord kontrolliert auf diesen Routen. |
| `rin.legal.noPrologue` | Keep weapons out of your hold. Concord inspects on these lanes. | Lass Waffen aus dem Laderaum. Concord kontrolliert auf diesen Routen. |
| `cargo-ready.launch` | Cargo's aboard? Then let's go. I'll meet you outside. | Ladung an Bord? Dann los. Wir treffen uns draußen. |
| `mara-cairn.call` | Rin is back with a lead on your parents. She's waiting at the {ui.raceDesk} on Cairn Yard. | Rin ist zurück und hat eine Spur zu euren Eltern. Sie wartet am {ui.raceDesk} auf Cairn Yard. |
| `vesper-arrival.smooth` | Looked that way too. Now let's see what Vesper pays. | Sah auch so aus. Jetzt schauen wir, was Vesper zahlt. |
| `vesper-arrival.rough` | That comes with practice. You and the cargo made it in one piece. | Das kommt mit der Übung. Du und die Ladung, ihr seid heil angekommen. |
| `reactor-gift.gift` | Your first profit! I've had a spare reactor gathering dust here. Take it. Your guns will thank you. | Dein erster Gewinn! Hier liegt noch ein Reaktor, der nur Staub fängt. Nimm ihn. Deine Geschütze werden es dir danken. |
| `mining.profit` | The reactor suits her. Want a job? The foundry here needs ore. | Der Reaktor steht ihr gut. Lust auf einen Auftrag? Die Gießerei hier braucht Erz. |
| `mining.contract` | They posted it on the board: six units from the Shattered Crown, three thousand on delivery. Whatever extra you dig up, you can sell. | Sie haben es ans Brett gehängt: sechs Einheiten aus der Shattered Crown, dreitausend bei Lieferung. Was du mehr abbaust, kannst du verkaufen. |
| `mining.drones` | I'll come along. Your drone's already aboard. It does the digging; you keep watch. | Ich komme mit. Deine Drohne ist schon an Bord. Sie gräbt, du hältst Wache. |
| `combat.scrapper` | One pirate in a rusty Balor. We're not letting that scare us. Keep moving and keep him in front of you. Hurt him enough and he'll probably give up or run. | Ein Pirat in einem rostigen Balor. Davon lassen wir uns nicht einschüchtern. Bleib in Bewegung und halt ihn vor dir. Wenn er genug abbekommt, gibt er wahrscheinlich auf oder flieht. |
| `combat.weapons` | Short bursts. Give the guns time to recharge. | Kurze Feuerstöße. Gib den Geschützen Zeit zum Aufladen. |
| `combat.wing` | I've got your wing. Say the word if you want me to do something else. | Ich bin an deiner Seite. Sag Bescheid, wenn ich etwas anderes tun soll. |
| `surrender.capture` | Get close and hold steady, and the prize crew goes aboard. He's worth more alive, and his cargo is ours. | Geh nah ran und halt still, dann geht die Prisenmannschaft an Bord. Lebend ist er mehr wert, und seine Ladung gehört uns. |
| `loot.find` | Look at that. He dropped something worth keeping. | Sieh mal an. Er hat etwas verloren, das sich lohnt. |
| `loot-surrender-killed.find` | At least he left something behind. | Immerhin hat er etwas zurückgelassen. |
| `salvage.risk` | I have a job for you in Mourning Line. Chart the wrecks; it might turn up something about our parents. Pirates pick through that field, so take one of my point-defence drones. It shoots down whatever comes at you. | Ich habe eine Aufgabe für dich in der Mourning Line. Kartiere die Wracks, vielleicht finden wir etwas über unsere Eltern. Piraten durchsuchen das Feld, also nimm eine meiner Abwehrdrohnen. Sie schießt ab, was auf dich zukommt. |
| `survey-ready.survey` | All set? Fly out to Mourning Line and get close to each wreck on the list. The scanner does the rest. | Alles bereit? Flieg zur Mourning Line und geh nah an jedes Wrack auf der Liste. Den Rest macht der Scanner. |
| `paul-rescue.support` | Repair drones. They patch me first, then whoever's close. | Reparaturdrohnen. Die flicken erst mich, dann alle in der Nähe. |
| `paul-hide.transponder` | Five of them. We don't stand a chance. Kill your transponder; we go dark. | Fünf. Keine Chance. Transponder aus, wir tauchen ab. |
| `paul-hide.cover` | Into the carrier hangar. Engines off, guns cold. The hull hides us. | Rein in den Hangar des Trägers. Triebwerke aus, Waffen kalt. Der Rumpf versteckt uns. |
| `paul-clear.identity` | Gone. Transponder back on. Patrols get nervous about ships that won't say who they are. | Weg sind sie. Transponder wieder an. Patrouillen werden nervös bei Schiffen, die nicht sagen, wer sie sind. |
| `cairn.gate` | There you are. While I waited, this guy would not stop talking. But about our parents: I finally have a useful lead. | Da bist du. Während ich gewartet habe, hat der hier nicht aufgehört zu reden. Aber zu unseren Eltern: Ich habe endlich eine brauchbare Spur. |
| `cairn.company` | I'm coming with you. Mara says it got dangerous last time. The recorder should still be stuck in the frigate's wreckage; we'll have to shoot it loose. | Ich komme mit. Mara sagt, letztes Mal wurde es gefährlich. Der Rekorder müsste noch in den Trümmern der Fregatte stecken; wir müssen ihn freischießen. |
| `tutorialDialogue.rin-vek.mining-contract` (tutorialCampaign.js) | The foundry job is on the board. Take it and we go. | Der Auftrag der Gießerei hängt am Brett. Nimm ihn an, dann geht's los. |
| bar `dialogueResponse.2` (ui.js) | Nothing new on the board. Come back later. | Nichts Neues am Brett. Komm später wieder. |
| bar `dialogueResponse.5` (ui.js) | Back already? Your job's still open. | Schon zurück? Dein Auftrag läuft noch. |

## 2. Voiced nodes to remove

Delete these nodes and re-route the conversation to the next node the player would have reached. Remove the silent choice that led to a removed node.

- `vesper-arrival.market` (selling walkthrough): `smooth`/`rough` end the conversation or go where `market` went.
- `reactor-gift.fitting` (equipment walkthrough).
- `combat.targeting` (target selection walkthrough).
- `loot.rarity` and `loot.recover`, plus the choices "What do the colours and tiers mean?" and "How do I collect it?" (both in `loot` and `loot-surrender-killed`).
- `salvage.fitting` (drone-bay walkthrough).
- `survey-ready.salvage`, plus the choice "What if I want to salvage something from a wreck?".

## 3. Silent objective lines (one short line each)

Each step that lost its spoken how-to must still say what to do in its log line, in one short sentence. Plain verbs. Name a screen only if there is no other way. Correct stale instructions (the transponder is the XPDR switch on the dash now, not a menu). Proposed details:

- buy cargo: "Buy Protein at the Helix market."
- sell cargo: "Sell the Protein at the Vesper market."
- reactor: "Fit the reactor in Equipment."
- mining contract: "Take the foundry's mining contract from the bar board."
- fit-pdc: "Fit the point-defence drone in Equipment."
- hide-patrol: "Switch off the transponder (XPDR) and hide in the carrier hangar."
- salvage-black-box: "Shoot the frigate wreckage loose and collect the recorder."

Keep the existing `tutorialFlightGuidance` lines (they are the silent guidance); only shorten any that run past one sentence.

## 4. Silent meta text to remove or trim

- Dock readiness card (`renderTutorialNotice.investmentProgress`): remove "Ship readiness: {current} / {goal} ({percent}%)", "Mara rates your ship and equipment for readiness. Half your cash also counts. Cargo does not count." and "{remaining} remaining until Mara calls." Mara simply calls when the pilot is ready. Keep the trigger unchanged.
- `skipTutorial.showToast` "Tutorial skipped. Free flight, local stories and ordinary contracts are unlocked." Remove the toast.
- Zero-cost readouts: "Inter-system travel cost: 0." in `finishGalaxyJump`, "· no travel cost." in `plotSystemRoute`, "· NO COST" in the gate transit status. Drop the cost part.
- `claimSurrendered`: drop "(+20%)".
- `toggleTransponder`: "Identity offline." and "Identity online." only (drop the advice sentences).
