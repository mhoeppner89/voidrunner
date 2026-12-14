# Hand-holding audit

This inventory covers English player-facing text after the flight radio cuts in 765c925f. It includes mission directions, natural warnings and requested bar advice so a writer can judge each line in context. Inclusion alone is no recommendation to cut a line.

Start with [prologue dialogue](#adventuredialoguesjs), [flight guidance](#tutorialruntimejs), [campaign objectives and radio](#tutorialcampaignjs), [wing calls](#campaignwingjs), [personal jobs](#localcontractsjs), [route calls](#routeradiojs), [distress dialogue](#distressdatajs), [flight events](#gamejs) or [bar and cockpit text](#uijs). [Silent control hints](#acceptable-control-hints) are separate.

## How to read the inventory

- **Yes** means a speaking entry in the [voice script](../authoring/voice/script.json). **No †** means the script explicitly marks the entry silent, even if a named pilot appears on screen. **No** means no matching cue. These flags describe scripting, independent of recorded take availability.
- The personal jobs include the six bar recordings from `BAR_MESSAGES`. Each row identifies a source occurrence or a distinct script key. Repeated instructions at different call sites, alternative branches and inherited dialogue keys stay separate. For unscripted text the key is the authored ID, enclosing field or local call site. Source links are relative to [the game directory](../src/game/).
- English retains the source placeholders, including the 25 interface references in the prologue. Dynamic distress responses use the script’s English variants without the changing speaker prefix. Plain labels, raw statistics, status reports, ordinary conversation and translation-only remnants are outside this review.
- Each row has one primary category. UI instructions take precedence in speech. Advice includes tactical orders and objectives. Mechanic explanations describe triggers, outcomes or limits. The last section collects usable silent input and navigation help.

| Category | Voiced | Silent in script | No cue | Total |
| --- | ---: | ---: | ---: | ---: |
| UI instruction in speech | 19 | 0 | 0 | 19 |
| Advice | 114 | 27 | 372 | 513 |
| Mechanic explanation | 55 | 27 | 355 | 437 |
| Acceptable control hint | 0 | 12 | 151 | 163 |
| **Total** | 188 | 66 | 878 | 1132 |

## Dialogue, objectives and explanations

Other sources include [travel radio](#tutorialradiojs), [distress events](#distresseventsjs), [acheronReach.js](#acheronreachjs), [arenaBattle.js](#arenabattlejs), [arenaRun.js](#arenarunjs), [arenaRunSession.js](#arenarunsessionjs), [arenaRunView.js](#arenarunviewjs), [arenaSites.js](#arenasitesjs), [arenaSweep.js](#arenasweepjs), [asteroidRoutes.js](#asteroidroutesjs), [bargeLaunchers.js](#bargelaunchersjs), [careerLoot.js](#careerlootjs), [careerMemory.js](#careermemoryjs), [data.js](#datajs), [equipmentCatalog.js](#equipmentcatalogjs), [equipmentInventory.js](#equipmentinventoryjs), [equipmentUi.js](#equipmentuijs), [exploration.js](#explorationjs), [explorationData.js](#explorationdatajs), [fullscreenUi.js](#fullscreenuijs), [genericStationPorts.js](#genericstationportsjs), [heliosMarch.js](#heliosmarchjs), [heliosMarchModel.js](#heliosmarchmodeljs), [locations/minefieldSalvage.js](#locationsminefieldsalvagejs), [marketEvents.js](#marketeventsjs), [meridianCore.js](#meridiancorejs), [missions.js](#missionsjs), [multiplayer/multiplayer.js](#multiplayermultiplayerjs), [multiplayer/multiplayerView.js](#multiplayermultiplayerviewjs), [outfitting.js](#outfittingjs), [paleSurvey.js](#palesurveyjs), [passageDiscovery.js](#passagediscoveryjs), [pilots.js](#pilotsjs), [racing.js](#racingjs), [redwakeExpanse.js](#redwakeexpansejs), [sectorLocations.js](#sectorlocationsjs), [sectorModel.js](#sectormodeljs), [weapons.js](#weaponsjs), [wingOrders.js](#wingordersjs), [worldDeeds.js](#worlddeedsjs).

### adventureDialogues.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [adventureDialogues.js:8](../src/game/adventureDialogues.js#L8) | `mara.nodes.work.text` | Yes | `The ship is yours. I have an idea for earning some money on your first flight: Protein is cheap here on Helix, and Vesper needs it. The cargo will make your ship a little more sluggish than usual, but the profit is definitely worth it.` | Advice | Mara recommends a profitable first run and explains the handling penalty. |
| [adventureDialogues.js:8](../src/game/adventureDialogues.js#L8) | `mara.nodes.work.noPrologue.text` | Yes | `The ship is yours. Under {ui.trade}, you can buy goods cheaply and sell them where they are needed. You can take contracts in the bar to earn money.` | UI instruction in speech | Mara names the Trade tab in the alternate introduction. |
| [adventureDialogues.js:9](../src/game/adventureDialogues.js#L9) | `mara.nodes.rin.noPrologue.text` | Yes | `Rin flies her own routes. Ask her if you want to know anything about the "Wanderer".` | Advice | Mara directs the pilot to Rin for ship advice. |
| [adventureDialogues.js:13](../src/game/adventureDialogues.js#L13) | `rin.nodes.trade.text` | Yes | `To earn money trading, go to {ui.market} and choose {ui.trade}. Select Protein and {ui.buyMax}. You can see the quantity and cost before you buy. I will fly with you to make sure nothing goes wrong.` | UI instruction in speech | Rin walks through the purchase and its confirmation screen. |
| [adventureDialogues.js:13](../src/game/adventureDialogues.js#L13) | `rin.nodes.trade.noPrologue.text` | Yes | `You can trade, mine ore or take contracts from the bar. Have fun!` | Mechanic explanation | Rin lists the available career activities. |
| [adventureDialogues.js:16](../src/game/adventureDialogues.js#L16) | `rin.nodes.legal.text` | Yes | `Stick to Protein for now. Weapons cargo marked red under {ui.trade} is contraband — carrying it could get you into trouble if a Concord patrol inspects you.` | UI instruction in speech | Rin names the red marking in Trade and recommends a specific cargo. |
| [adventureDialogues.js:16](../src/game/adventureDialogues.js#L16) | `rin.nodes.legal.noPrologue.text` | Yes | `Weapons carried as cargo are marked red under {ui.trade} because transporting them is illegal.` | UI instruction in speech | The alternate introduction also explains the red marking in Trade. |
| [adventureDialogues.js:17](../src/game/adventureDialogues.js#L17) | `rin.nodes.parents.text` | Yes | `Nothing certain yet. I am checking some old missing-person records. First, let us make sure you can fly and earn a living with the Wanderer. Time you learned to stand on your own!` | Advice | Rin frames the first flights as training in self-sufficiency. |
| [adventureDialogues.js:20](../src/game/adventureDialogues.js#L20) | `cargo-ready.nodes.launch.text` | Yes | `The cargo is aboard. Launch your ship from the dock hall. I will meet you outside.` | UI instruction in speech | Rin names the departure screen in her launch instructions. |
| [adventureDialogues.js:23](../src/game/adventureDialogues.js#L23) | `reactor-ready.nodes.bar.text` | Yes | `The reactor is running. Well done. Come meet me in the bar; I have a job for us.` | Advice | Rin directs the pilot back to the bar after a completed step. |
| [adventureDialogues.js:26](../src/game/adventureDialogues.js#L26) | `mining-return.nodes.bar.text` | Yes | `Good flying. The contract has paid out. Come meet me in the bar; I have something else for you.` | Advice | Rin directs the pilot back to the bar after a completed step. |
| [adventureDialogues.js:29](../src/game/adventureDialogues.js#L29) | `mara-cairn.nodes.call.text` | Yes | `Rin is back with a lead on your parents. She is waiting at the {ui.raceDesk} on Cairn Yard. Fly there and speak with her.` | UI instruction in speech | The named race desk doubles as the next objective marker. |
| [adventureDialogues.js:36](../src/game/adventureDialogues.js#L36) | `vesper-arrival.nodes.smooth.text` | Yes | `It looked that way too. Now let us turn your cargo into your first profit.` | Advice | Both landing responses cue the Protein sale. |
| [adventureDialogues.js:37](../src/game/adventureDialogues.js#L37) | `vesper-arrival.nodes.rough.text` | Yes | `That comes with practice. You made it here safely, and so did the cargo — so all is well. Now let us sell the Protein.` | Advice | Both landing responses cue the Protein sale. |
| [adventureDialogues.js:38](../src/game/adventureDialogues.js#L38) | `vesper-arrival.nodes.market.text` | Yes | `Open {ui.market}, then {ui.trade}. Select Protein from your cargo and choose {ui.sellAll}. You can see what you will earn before confirming.` | UI instruction in speech | Rin walks through selling the whole load and previewing proceeds. |
| [adventureDialogues.js:41](../src/game/adventureDialogues.js#L41) | `reactor-gift.nodes.gift.text` | Yes | `Your first profit! I still have a spare reactor in storage here. It will surely do more good in your ship than gathering dust here — you can have it. It will recharge your energy reserves faster.` | Mechanic explanation | Rin explains the gifted reactor’s effect on recharge. |
| [adventureDialogues.js:42](../src/game/adventureDialogues.js#L42) | `reactor-gift.nodes.fitting.text` | Yes | `Open {ui.equipment} at {ui.market}, then {ui.storage}. From {ui.trade}, use {ui.equipment} at the top. Select the reactor upgrade and choose {ui.install}. A free compatible mount is suggested. Installing or removing a part you own is free.` | UI instruction in speech | Rin explains three screens, mount selection and free refits. |
| [adventureDialogues.js:45](../src/game/adventureDialogues.js#L45) | `mining.nodes.profit.text` | Yes | `The new reactor has you well equipped. Interested in a job? There is no cargo to buy first.` | Mechanic explanation | Rin explains that the job has no upfront cargo cost. |
| [adventureDialogues.js:46](../src/game/adventureDialogues.js#L46) | `mining.nodes.contract.text` | Yes | `Open the {ui.missionBoard} here in the bar. Select the mining contract and {ui.accept}. It requires six units from the marked Shattered Crown deposit. Bring them back to Vesper and you will get 3,000 cr. That is a decent start, and if you mine more, you can sell the extra at the market.` | UI instruction in speech | Rin names the board and Accept action, quotes the reward and recommends a sale. |
| [adventureDialogues.js:47](../src/game/adventureDialogues.js#L47) | `mining.nodes.drones.text` | Yes | `I will come along again. Your mining drone is already aboard. At the marked rock, launch it with {ui.mine}. It brings ore into your hold. When you engage hyperdrive, they return automatically, so do not worry.` | UI instruction in speech | Rin names the mining action and explains automatic recall. |
| [adventureDialogues.js:50](../src/game/adventureDialogues.js#L50) | `combat.nodes.scrapper.text` | Yes | `Just one pirate in a rusty Balor — we will not let that intimidate us. The universe can be dangerous, but you can handle this. Keep moving and bring the enemy into your sights. The shields absorb a few hits; after that, the hull takes damage. Many pirates will surrender or try to run once that happens.` | Mechanic explanation | Rin predicts shield loss, hull damage, surrender and flight during combat. |
| [adventureDialogues.js:51](../src/game/adventureDialogues.js#L51) | `combat.nodes.weapons.text` | Yes | `Fire when he crosses your sights. Release the trigger when your energy runs low.` | Advice | Rin coaches shot timing and energy management. |
| [adventureDialogues.js:52](../src/game/adventureDialogues.js#L52) | `combat.nodes.targeting.text` | Yes | `The pirate is already selected. To select another ship, pick it out in view or cycle targets with the right monitor. Its shields and hull appear there too.` | UI instruction in speech | Rin describes target selection and the right monitor’s readouts. |
| [adventureDialogues.js:53](../src/game/adventureDialogues.js#L53) | `combat.nodes.wing.text` | Yes | `I will cover you and stay close. Give me new orders if you want me to change tactics.` | Mechanic explanation | Rin explains that orders change her tactics without naming the controls. |
| [adventureDialogues.js:56](../src/game/adventureDialogues.js#L56) | `surrender.nodes.stop.text` | Yes | `He has surrendered. You can stop firing.` | Advice | Rin tells the pilot when to cease fire after surrender. |
| [adventureDialogues.js:57](../src/game/adventureDialogues.js#L57) | `surrender.nodes.capture.text` | Yes | `Fly within 400 km and stay close for two seconds, and our prize crew boards him. Alive he pays more bounty than a wreck, and his cargo is yours. Not every module of his made it through the fight, though.` | Mechanic explanation | Rin gives the exact boarding radius and delay, then explains rewards. |
| [adventureDialogues.js:60](../src/game/adventureDialogues.js#L60) | `loot.nodes.find.text` | Yes | `Well done! You can sometimes recover equipment or cargo from a wreck and install or sell it later.` | Mechanic explanation | Both outcomes teach what wrecks yield and how to use it. |
| [adventureDialogues.js:64](../src/game/adventureDialogues.js#L64) | `loot.nodes.rarity.text` | Yes | `White is common, green uncommon, blue rare. Green parts have one bonus modifier, blue parts two. Technology tiers I, II and III are separate: higher tiers offer more performance, but usually need more energy. For your current ship in particular, you should stick to tier I.` | Mechanic explanation | Rin decodes colours, modifier counts and tiers, then recommends a tier. |
| [adventureDialogues.js:64](../src/game/adventureDialogues.js#L64) | `loot-surrender-killed.nodes.rarity.text` | Yes | `White is common, green uncommon, blue rare. Green parts have one bonus modifier, blue parts two. Technology tiers I, II and III are separate: higher tiers offer more performance, but usually need more energy. For your current ship in particular, you should stick to tier I.` | Mechanic explanation | Shared with the ordinary loot lesson through the spread on line 130. |
| [adventureDialogues.js:65](../src/game/adventureDialogues.js#L65) | `loot.nodes.recover.text` | Yes | `Fly directly over the loot and it will go into your hold, provided you have room. A tractor-beam upgrade could later beam it aboard automatically from a distance.` | Mechanic explanation | Rin explains pickup proximity, capacity and automatic collection. |
| [adventureDialogues.js:65](../src/game/adventureDialogues.js#L65) | `loot-surrender-killed.nodes.recover.text` | Yes | `Fly directly over the loot and it will go into your hold, provided you have room. A tractor-beam upgrade could later beam it aboard automatically from a distance.` | Mechanic explanation | Shared with the ordinary loot lesson through the spread on line 130. |
| [adventureDialogues.js:68](../src/game/adventureDialogues.js#L68) | `salvage.nodes.risk.text` | Yes | `I have a task for you in Mourning Line. Please chart the wrecks; it might help us find a lead on our parents. But be careful! Pirates roam among the wrecks too. Here, take one of my PDC drones: they automatically intercept incoming projectiles.` | Mechanic explanation | Rin explains point defence and warns of pirates during the survey. |
| [adventureDialogues.js:69](../src/game/adventureDialogues.js#L69) | `salvage.nodes.fitting.text` | Yes | `Open {ui.equipment} and select the PDC drone in your cargo. Install it in {ui.droneBay} 1. The mining drone stays in your hold; you can swap drones in flight too. Then we will go over the survey.` | UI instruction in speech | Rin specifies the equipment panel and bay, then explains swapping in flight. |
| [adventureDialogues.js:72](../src/game/adventureDialogues.js#L72) | `survey-ready.nodes.survey.text` | Yes | `Everything fitted? Good. Now for the survey: fly to Mourning Line and approach each marked waypoint within 100 km. The scan will run automatically. If the wrecks are far apart, you can also use your hyperdrive when they are more than 2,000 km away.` | Mechanic explanation | Rin gives exact survey and local jump distances. |
| [adventureDialogues.js:73](../src/game/adventureDialogues.js#L73) | `survey-ready.nodes.farewell.text` | Yes | `The wrecks are from the lost Concord fleet. Our parents disappeared back then, but I am not giving up; I will keep looking for them. This time you fly alone, so be careful. Take the scans to Mara on Helix afterwards.` | Advice | Rin warns about the solo leg and specifies the handoff. |
| [adventureDialogues.js:77](../src/game/adventureDialogues.js#L77) | `survey-ready.nodes.salvage.text` | Yes | `Select a piece of wreckage and approach until it is scanned automatically; the scan shows what it contains. Shoot it to release cargo or scrap, then fly over the drops to collect them. You do not need to salvage anything for the survey. Be careful: some scrap has already been claimed by others.` | Mechanic explanation | Rin teaches scanning, breaking, collecting and claim risk. |
| [adventureDialogues.js:85](../src/game/adventureDialogues.js#L85) | `paul-rescue.nodes.support.text` | Yes | `Those are repair drones. They use my Freya’s energy to patch my hull first, then nearby allies. Stay within 200 km of me for repairs.` | Mechanic explanation | Paul gives repair priority, cost and radius. |
| [adventureDialogues.js:86](../src/game/adventureDialogues.js#L86) | `paul-rescue.nodes.route.text` | Yes | `You are surveying the field? Let us visit the remaining points together. I remember that carrier from better days. I owe you a favour anyway.` | Advice | Paul points to the next survey or delivery step. |
| [adventureDialogues.js:89](../src/game/adventureDialogues.js#L89) | `paul-farewell.nodes.goodbye.text` | Yes | `You have the recorder. Take it to Mara. We are even now — safe flying.` | Advice | Paul points to the next survey or delivery step. |
| [adventureDialogues.js:92](../src/game/adventureDialogues.js#L92) | `paul-hide.nodes.transponder.text` | Yes | `Damn! Five pirates; we do not stand a chance. Time to disappear. See that green XPDR switch on the dash? If it’s lit, you’re still broadcasting. Switch it off to go dark. The ship monitor reads {ui.transponderOn} while you’re broadcasting. Without a transponder we send no identity signal and will not show up on their radar from far away.` | UI instruction in speech | Paul reads the transponder label aloud and teaches detection range. |
| [adventureDialogues.js:93](../src/game/adventureDialogues.js#L93) | `paul-hide.nodes.cover.text` | Yes | `Then fly into the marked carrier hangar. Set thrust to zero and do not fire. The wreck blocks their sensors; without engines or weapons, we stay inconspicuous.` | Mechanic explanation | Paul explains how cover, thrust and firing affect concealment. |
| [adventureDialogues.js:96](../src/game/adventureDialogues.js#L96) | `paul-clear.nodes.identity.text` | Yes | `Phew, they are gone. Does the ship monitor still read {ui.transponderOff}? Switch the XPDR back on. When it lights up green, you’re broadcasting again. Without an identity signal, patrols are more likely to stop you and scan your cargo. Of course, it also takes them longer to spot you if you ever have something to hide...` | UI instruction in speech | Paul quotes the monitor and describes patrol behaviour with identification off. |
| [adventureDialogues.js:97](../src/game/adventureDialogues.js#L97) | `paul-clear.nodes.ports.text` | Yes | `You can land at stations with or without your transponder. Some ask for a bri... uh, an extra berth fee if you arrive without an identity signal. You need to go to Helix too? That works out.` | Mechanic explanation | Paul explains the fee for docking without identification. |
| [adventureDialogues.js:100](../src/game/adventureDialogues.js#L100) | `debrief.nodes.survey.text` | Yes | `Good work. Those new scans will surely help the salvage crews. I saw you arrive with another ship? Be careful who you trust.` | Advice | Mara cautions the pilot about trusting companions. |
| [adventureDialogues.js:101](../src/game/adventureDialogues.js#L101) | `debrief.nodes.freedom.text` | Yes | `Rin is still away. Gear up your ship meanwhile. Trade, mining, contracts — now you decide for yourself. Only the jump gate is still broken.` | Advice | Mara recommends refitting and lists ways to earn money. |
| [adventureDialogues.js:105](../src/game/adventureDialogues.js#L105) | `cairn.nodes.gate.text` | Yes | `There you are. While I was waiting for you here at the {ui.raceDesk}, this guy would not stop talking. But about our parents: I finally have a useful lead.` | UI instruction in speech | The race desk is also a physical place. Check whether the UI token is necessary. |
| [adventureDialogues.js:107](../src/game/adventureDialogues.js#L107) | `cairn.nodes.company.text` | Yes | `I will come with you again — Mara said things got a little dangerous last time? At the frigate wreck, select {ui.blackbox}, approach for the scan, then shoot the marked wreckage. Collect the released recorder.` | UI instruction in speech | Rin reads out the selectable signal and walks through how to collect it. |
| [adventureDialogues.js:111](../src/game/adventureDialogues.js#L111) | `cairn.nodes.gate-status.text` | Yes | `Apparently the repairs are done and the gate is open again. After the salvage, we can continue our search in the neighbouring systems too.` | Mechanic explanation | Rin ties access to other systems to gate repairs. |
| [adventureDialogues.js:117](../src/game/adventureDialogues.js#L117) | `paul-offer.nodes.debt.text` | Yes | `Sorry, I overheard a little. You and Rin are heading to the frigate wreck? If you want support, I would be happy to join you.` | Advice | Paul offers optional help for the next sortie. |
| [adventureDialogues.js:123](../src/game/adventureDialogues.js#L123) | `delivery.nodes.rin.text` | Yes | `Rin is already checking the next lead. Keep your eyes open too, earn some money and take care of yourself. The jump gate is open again — where you fly is up to you.` | Advice | Mara points to earning money and unrestricted travel. |
| [adventureDialogues.js:132](../src/game/adventureDialogues.js#L132) | `loot-surrender-killed.nodes.find.text` | Yes | `You can sometimes recover equipment or cargo from a wreck and install or sell it later.` | Mechanic explanation | Both outcomes teach what wrecks yield and how to use it. |
| [adventureDialogues.js:61](../src/game/adventureDialogues.js#L61) | `ADVENTURE_DIALOGUES.loot.nodes.find.choices.0.label` | No | `What do the colours and tiers mean?` | Mechanic explanation | Silent choice solicits an explanation of the loot system. |
| [adventureDialogues.js:62](../src/game/adventureDialogues.js#L62) | `ADVENTURE_DIALOGUES.loot.nodes.find.choices.1.label` | No | `How do I collect it?` | Mechanic explanation | Silent choice solicits an explanation of the loot system. |
| [adventureDialogues.js:74](../src/game/adventureDialogues.js#L74) | `ADVENTURE_DIALOGUES.survey-ready.nodes.farewell.choices.0.label` | No | `What if I want to salvage something from a wreck?` | Mechanic explanation | Silent choice invites a lesson about equipment or salvage. |
| [adventureDialogues.js:82](../src/game/adventureDialogues.js#L82) | `ADVENTURE_DIALOGUES.paul-rescue.nodes.repairs.choices.0.label` | No | `What kind of drones are those?` | Mechanic explanation | Silent choice invites a lesson about equipment or salvage. |

### tutorialRuntime.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [tutorialRuntime.js:47](../src/game/tutorialRuntime.js#L47) | `hidingConversation.hideRemark` | Yes | `Good. Their sensors cannot see us through this hull.` | Mechanic explanation | Paul confirms the carrier hull blocks detection. |
| [tutorialRuntime.js:359](../src/game/tutorialRuntime.js#L359) | `applyTutorialTransition.showPilotLine.0` | Yes | `That covers the contract. We can return to Vesper whenever you are ready.` | Mechanic explanation | Rin confirms the mining quota and suggests the next destination. |
| [tutorialRuntime.js:360](../src/game/tutorialRuntime.js#L360) | `applyTutorialTransition.showPilotLine.1` | Yes | `Nice cargo. I will take it! Cut your drive and drop the ore, then you can go.` | Advice | Ash Moth states how to comply. In-world demand in the tutorial. |
| [tutorialRuntime.js:367](../src/game/tutorialRuntime.js#L367) | `applyTutorialTransition.showPilotLine.2` | Yes | `Mayday! Two Balors on my tail by the cruiser. I could use a hand!` | Advice | Paul requests intervention. Compare the count with the rescue objective. |
| [tutorialRuntime.js:378](../src/game/tutorialRuntime.js#L378) | `applyTutorialTransition.showPilotLine.3` | Yes | `I will scout ahead. Keep your eyes open too; we will compare notes when Mara has decoded the recorder.` | Advice | Rin prompts continued exploration after the handoff. |
| [tutorialRuntime.js:224](../src/game/tutorialRuntime.js#L224) | `TutorialRuntimeMethods.ensureTutorialDelivery` | No | `Rin replaced the lost delivery cargo.` | Mechanic explanation | Explains the tutorial’s replacement cargo. |
| [tutorialRuntime.js:285](../src/game/tutorialRuntime.js#L285) | `TutorialRuntimeMethods.ensureTutorialMiningContract.terms.briefing` | No | `Mine six units from the marked Shattered Crown deposit and bring them back to Vesper. Bought ore does not count.` | Mechanic explanation | The mission brief explicitly excludes bought ore. |
| [tutorialRuntime.js:339](../src/game/tutorialRuntime.js#L339) | `TutorialRuntimeMethods.tutorialFieldTarget.name` | No | `CARRIER HANGAR · HIDE` | Advice | The waypoint name includes the intended action. |
| [tutorialRuntime.js:411](../src/game/tutorialRuntime.js#L411) | `tutorialFlightGuidance.cruise` | No † | `Stay on course until hyperdrive drops at {destination}.` | Advice | Cruise instruction repeats during long and local jumps. |
| [tutorialRuntime.js:413](../src/game/tutorialRuntime.js#L413) | `tutorialFlightGuidance.route` | No † | `Select {destination} on the navigation map.` | Advice | Points to map selection or the edge marker for alignment. |
| [tutorialRuntime.js:416](../src/game/tutorialRuntime.js#L416) | `tutorialFlightGuidance.align` | No † | `Turn towards {destination}. Follow its edge marker.` | Advice | Points to map selection or the edge marker for alignment. |
| [tutorialRuntime.js:419](../src/game/tutorialRuntime.js#L419) | `tutorialFlightGuidance.select-vesper` | No † | `Select Vesper on the navigation map.` | Advice | Points to map selection or the edge marker for alignment. |
| [tutorialRuntime.js:428](../src/game/tutorialRuntime.js#L428) | `tutorialFlightGuidance.lock` | No † | `Select {destination} as your target.` | Advice | Coaches target selection, throttle and the final approach. |
| [tutorialRuntime.js:431](../src/game/tutorialRuntime.js#L431) | `tutorialFlightGuidance.boost-thrust` | No † | `Raise thrust to maximum.` | Advice | Coaches target selection, throttle and the final approach. |
| [tutorialRuntime.js:432](../src/game/tutorialRuntime.js#L432) | `tutorialFlightGuidance.release-boost` | No † | `Release the afterburner.` | Advice | Coaches target selection, throttle and the final approach. |
| [tutorialRuntime.js:434](../src/game/tutorialRuntime.js#L434) | `tutorialFlightGuidance.approach` | No † | `Approach to 5,000 km above the surface. Watch the distance on your target monitor.` | Advice | Coaches target selection, throttle and the final approach. |
| [tutorialRuntime.js:435](../src/game/tutorialRuntime.js#L435) | `tutorialFlightGuidance.brake` | No † | `Set thrust to zero to slow down for landing.` | Advice | Coaches target selection, throttle and the final approach. |
| [tutorialRuntime.js:436](../src/game/tutorialRuntime.js#L436) | `tutorialFlightGuidance.land` | No † | `Hold position. Landing starts automatically below 5,000 km.` | Mechanic explanation | Specifies landing or docking range and automatic takeover. |
| [tutorialRuntime.js:438](../src/game/tutorialRuntime.js#L438) | `tutorialFlightGuidance.station-approach` | No † | `Approach to 200 km from the station.` | Mechanic explanation | Specifies landing or docking range and automatic takeover. |
| [tutorialRuntime.js:439](../src/game/tutorialRuntime.js#L439) | `tutorialFlightGuidance.station-dock` | No † | `Set thrust to zero. Docking control will take you in.` | Mechanic explanation | Specifies landing or docking range and automatic takeover. |
| [tutorialRuntime.js:446](../src/game/tutorialRuntime.js#L446) | `tutorialFlightGuidance.cruise` | No † | `Stay on course until hyperdrive drops at {destination}.` | Advice | Cruise instruction repeats during long and local jumps. |
| [tutorialRuntime.js:447](../src/game/tutorialRuntime.js#L447) | `tutorialFlightGuidance.select-marker` | No † | `Select the highlighted marker as your target.` | Advice | Directs selection and approach to the highlighted waypoint. |
| [tutorialRuntime.js:448](../src/game/tutorialRuntime.js#L448) | `tutorialFlightGuidance.local-jump` | No † | `Aim at the survey star and engage HYPERDRIVE.` | Advice | Directs selection and approach to the highlighted waypoint. |
| [tutorialRuntime.js:448](../src/game/tutorialRuntime.js#L448) | `tutorialFlightGuidance.waypoint` | No † | `Fly within 100 km of the survey star.` | Mechanic explanation | Gives the survey completion radius. |
| [tutorialRuntime.js:450](../src/game/tutorialRuntime.js#L450) | `tutorialFlightGuidance.marker` | No † | `Fly towards the highlighted marker.` | Advice | Directs selection and approach to the highlighted waypoint. |
| [tutorialRuntime.js:451](../src/game/tutorialRuntime.js#L451) | `tutorialFlightGuidance.select-marker` | No † | `Select the highlighted marker as your target.` | Advice | Directs selection and approach to the highlighted waypoint. |
| [tutorialRuntime.js:453](../src/game/tutorialRuntime.js#L453) | `tutorialFlightGuidance.scan` | No † | `Keep the marker selected while the scan completes.` | Mechanic explanation | Explains maintaining a scan, mining delivery or deployment range. |
| [tutorialRuntime.js:455](../src/game/tutorialRuntime.js#L455) | `tutorialFlightGuidance.mining` | No † | `Wait for your miners to deliver the contract ore.` | Mechanic explanation | Explains maintaining a scan, mining delivery or deployment range. |
| [tutorialRuntime.js:457](../src/game/tutorialRuntime.js#L457) | `tutorialFlightGuidance.mining-range` | No † | `Move within {range} km of the deposit to deploy your miners.` | Mechanic explanation | Explains maintaining a scan, mining delivery or deployment range. |
| [tutorialRuntime.js:460](../src/game/tutorialRuntime.js#L460) | `tutorialFlightGuidance.salvage-pickup` | No † | `Fly over the released flight recorder to collect it.` | Mechanic explanation | Explains how to release and pick up the recorder. |
| [tutorialRuntime.js:461](../src/game/tutorialRuntime.js#L461) | `tutorialFlightGuidance.salvage` | No † | `Shoot the marked wreckage, then fly over the released flight recorder.` | Mechanic explanation | Explains how to release and pick up the recorder. |
| [tutorialRuntime.js:466](../src/game/tutorialRuntime.js#L466) | `tutorialFlightGuidance.cover` | No † | `Fly into the marked carrier hangar. Its hull will block their sensors.` | Mechanic explanation | Explains why the marked hangar works as cover. |
| [tutorialRuntime.js:467](../src/game/tutorialRuntime.js#L467) | `tutorialFlightGuidance.stop` | No † | `Set thrust to zero inside the hangar.` | Advice | Specifies how to wait out the patrol. |
| [tutorialRuntime.js:468](../src/game/tutorialRuntime.js#L468) | `tutorialFlightGuidance.hidden` | No † | `Stay hidden while the patrol passes.` | Advice | Specifies how to wait out the patrol. |
| [tutorialRuntime.js:470](../src/game/tutorialRuntime.js#L470) | `tutorialFlightGuidance.capture` | No † | `Fly within 400 km of the pirate and hold there for two seconds to board.` | Mechanic explanation | Gives the exact boarding radius and dwell time. |
| [tutorialRuntime.js:473](../src/game/tutorialRuntime.js#L473) | `tutorialFlightGuidance.select-raider` | No † | `Select the raider as your target.` | Advice | Gives the live combat, waiting or comms objective. |
| [tutorialRuntime.js:474](../src/game/tutorialRuntime.js#L474) | `oneTask.rescue-paul` | No † | `Help Paul defeat the three Balors.` | Advice | Gives the live combat, waiting or comms objective. |
| [tutorialRuntime.js:474](../src/game/tutorialRuntime.js#L474) | `oneTask.black-box-fight` | No † | `Defeat the five pirate ships.` | Advice | Gives the live combat, waiting or comms objective. |
| [tutorialRuntime.js:474](../src/game/tutorialRuntime.js#L474) | `oneTask.carrier-wait` | No † | `Stay near the carrier while Paul checks the flight deck.` | Advice | Gives the live combat, waiting or comms objective. |
| [tutorialRuntime.js:474](../src/game/tutorialRuntime.js#L474) | `oneTask.talk-paul` | No † | `Open Paul’s transmission.` | Advice | Gives the live combat, waiting or comms objective. |

### tutorialCampaign.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [tutorialCampaign.js:177](../src/game/tutorialCampaign.js#L177) | `tutorialDialogue.mara-vek` | Yes | `The black box is safe. Decoding it takes time. I will call when I have something you can use.` | Mechanic explanation | Mara explains that the recording is decoded later. |
| [tutorialCampaign.js:178](../src/game/tutorialCampaign.js#L178) | `tutorialDialogue.mara-vek.earn-standing` | Yes | `Rin is following a lead. Take contracts and invest in your ship. I will call when she is back.` | Advice | Mara recommends taking contracts and upgrading. |
| [tutorialCampaign.js:179](../src/game/tutorialCampaign.js#L179) | `tutorialDialogue.rin-vek.mining-contract` | Yes | `Open the mission board and accept the marked mining contract.` | UI instruction in speech | Rin directs the pilot to a particular posting on the board. |
| [tutorialCampaign.js:181](../src/game/tutorialCampaign.js#L181) | `tutorialDialogue.rin-vek.launch-black-box` | Yes | `I am ready. Launch when you have prepared your ship.` | Advice | Rin prompts ship preparation and launch. |
| [tutorialCampaign.js:182](../src/game/tutorialCampaign.js#L182) | `tutorialDialogue.paul.rin-cairn.launch-black-box` | Yes | `I will meet you outside. My repair drones are ready.` | Advice | Paul signals the available repair support before launch. |
| [tutorialCampaign.js:14](../src/game/tutorialCampaign.js#L14) | `TUTORIAL_STEPS.meet-family.objective` | No | `Meet Mara and Rin in the Helix bar.` | Advice | Introduces both contacts and the order of the first trade. |
| [tutorialCampaign.js:14](../src/game/tutorialCampaign.js#L14) | `TUTORIAL_STEPS.meet-family.detail` | No | `Talk to both of them before buying your first cargo.` | Advice | Introduces both contacts and the order of the first trade. |
| [tutorialCampaign.js:15](../src/game/tutorialCampaign.js#L15) | `TUTORIAL_STEPS.buy-supplies.objective` | No | `Buy the maximum Protein at Helix.` | Advice | Specifies the initial cargo or purchase quantity. |
| [tutorialCampaign.js:16](../src/game/tutorialCampaign.js#L16) | `TUTORIAL_STEPS.launch-helix.objective` | No | `Launch from Helix.` | Advice | Directs departure and the rendezvous with Rin. |
| [tutorialCampaign.js:16](../src/game/tutorialCampaign.js#L16) | `TUTORIAL_STEPS.launch-helix.detail` | No | `The cargo is aboard. Rin will meet you outside.` | Advice | Directs departure and the rendezvous with Rin. |
| [tutorialCampaign.js:17](../src/game/tutorialCampaign.js#L17) | `TUTORIAL_STEPS.plot-vesper.objective` | No | `Select Vesper on the navigation map.` | Advice | Calls for the Vesper map selection. |
| [tutorialCampaign.js:18](../src/game/tutorialCampaign.js#L18) | `TUTORIAL_STEPS.flight-checks.objective` | No | `Try the flight controls with Rin.` | Advice | Points to the flight lesson and its comms instructions. |
| [tutorialCampaign.js:18](../src/game/tutorialCampaign.js#L18) | `TUTORIAL_STEPS.flight-checks.detail` | No | `Follow Rin’s instructions on the comms display.` | Advice | Points to the flight lesson and its comms instructions. |
| [tutorialCampaign.js:19](../src/game/tutorialCampaign.js#L19) | `TUTORIAL_STEPS.fly-vesper.objective` | No | `Fly to Vesper and land.` | Advice | Directs the first approach and refers to Rin’s guidance. |
| [tutorialCampaign.js:19](../src/game/tutorialCampaign.js#L19) | `TUTORIAL_STEPS.fly-vesper.detail` | No | `Follow Rin’s approach instructions after hyperdrive ends at Vesper.` | Advice | Directs the first approach and refers to Rin’s guidance. |
| [tutorialCampaign.js:20](../src/game/tutorialCampaign.js#L20) | `TUTORIAL_STEPS.sell-supplies.objective` | No | `Sell all Protein at Vesper.` | Advice | Sets the first sale objective. |
| [tutorialCampaign.js:21](../src/game/tutorialCampaign.js#L21) | `TUTORIAL_STEPS.fit-upgrade.objective` | No | `Install the gifted reactor.` | Advice | Names the required upgrade. |
| [tutorialCampaign.js:22](../src/game/tutorialCampaign.js#L22) | `TUTORIAL_STEPS.mining-contract.objective` | No | `Talk to Rin, then accept the mining contract.` | Advice | Directs the pilot to Rin and the marked board posting. |
| [tutorialCampaign.js:22](../src/game/tutorialCampaign.js#L22) | `TUTORIAL_STEPS.mining-contract.detail` | No | `Talk to Rin, then accept the marked mining contract on the bar’s mission board.` | Advice | Directs the pilot to Rin and the marked board posting. |
| [tutorialCampaign.js:23](../src/game/tutorialCampaign.js#L23) | `TUTORIAL_STEPS.mine-shardbelt.objective` | No | `Mine 6 units of ore from the marked deposit.` | Advice | States the required quantity and source of ore. |
| [tutorialCampaign.js:23](../src/game/tutorialCampaign.js#L23) | `TUTORIAL_STEPS.mine-shardbelt.detail` | No | `Fly to the Shattered Crown. Select the marked deposit, wait for its scan, then deploy your miners.` | Mechanic explanation | Explains the scan and mining sequence. |
| [tutorialCampaign.js:24](../src/game/tutorialCampaign.js#L24) | `TUTORIAL_STEPS.return-mining.objective` | No | `Return to Vesper with the ore.` | Advice | Directs the return with ore. |
| [tutorialCampaign.js:24](../src/game/tutorialCampaign.js#L24) | `TUTORIAL_STEPS.return-mining.detail` | No | `Select Vesper and engage HYPERDRIVE. Your drones return automatically.` | Mechanic explanation | Explains automatic recall when jumping. |
| [tutorialCampaign.js:25](../src/game/tutorialCampaign.js#L25) | `TUTORIAL_STEPS.raider-standoff.objective` | No | `Face the pirate intercept.` | Advice | Directs the response to the first interception. |
| [tutorialCampaign.js:25](../src/game/tutorialCampaign.js#L25) | `TUTORIAL_STEPS.raider-standoff.detail` | No | `Keep moving. Rin is checking the pirate’s ship.` | Advice | Directs the response to the first interception. |
| [tutorialCampaign.js:26](../src/game/tutorialCampaign.js#L26) | `TUTORIAL_STEPS.defeat-raider.objective` | No | `Defeat Ash Moth.` | Advice | Specifies the combat or capture objective for this branch. |
| [tutorialCampaign.js:27](../src/game/tutorialCampaign.js#L27) | `TUTORIAL_STEPS.land-mining.objective` | No | `Land at Vesper and collect your contract payment.` | Advice | Directs landing for settlement. |
| [tutorialCampaign.js:27](../src/game/tutorialCampaign.js#L27) | `TUTORIAL_STEPS.land-mining.detail` | No | `Select Vesper and approach slowly. Your mining contract settles on landing.` | Mechanic explanation | Explains slow approach and automatic landing or payout. |
| [tutorialCampaign.js:28](../src/game/tutorialCampaign.js#L28) | `TUTORIAL_STEPS.salvage-briefing.objective` | No | `Talk to Rin in Vesper’s bar.` | Advice | Points to Rin’s next job in the bar. |
| [tutorialCampaign.js:28](../src/game/tutorialCampaign.js#L28) | `TUTORIAL_STEPS.salvage-briefing.detail` | No | `Rin has a survey job for you before she leaves to gather information.` | Advice | Points to Rin’s next job in the bar. |
| [tutorialCampaign.js:29](../src/game/tutorialCampaign.js#L29) | `TUTORIAL_STEPS.fit-pdc.objective` | No | `Switch your drone bay to PDC drones.` | Advice | Specifies the required drone change. |
| [tutorialCampaign.js:30](../src/game/tutorialCampaign.js#L30) | `TUTORIAL_STEPS.survey-graveyard.objective` | No | `Chart the major wrecks in Mourning Line.` | Advice | Directs the solo survey. |
| [tutorialCampaign.js:30](../src/game/tutorialCampaign.js#L30) | `TUTORIAL_STEPS.survey-graveyard.detail` | No | `Fly alone to Mourning Line. Fly within 100 km of each survey star to chart it.` | Mechanic explanation | Gives the survey trigger distance. |
| [tutorialCampaign.js:31](../src/game/tutorialCampaign.js#L31) | `TUTORIAL_STEPS.rescue-paul.objective` | No | `Help Paul defeat the three Balors.` | Advice | Sets the rescue objective and identifies the attackers. |
| [tutorialCampaign.js:31](../src/game/tutorialCampaign.js#L31) | `TUTORIAL_STEPS.rescue-paul.detail` | No | `Paul’s Freya is under attack beside the cruiser. Destroy the pirate ships.` | Advice | Sets the rescue objective and identifies the attackers. |
| [tutorialCampaign.js:32](../src/game/tutorialCampaign.js#L32) | `TUTORIAL_STEPS.talk-paul.objective` | No | `Answer Paul’s transmission.` | Advice | Prompts opening Paul’s transmission. |
| [tutorialCampaign.js:32](../src/game/tutorialCampaign.js#L32) | `TUTORIAL_STEPS.talk-paul.detail` | No | `Paul wants to thank you. Open his comms message.` | Advice | Prompts opening Paul’s transmission. |
| [tutorialCampaign.js:33](../src/game/tutorialCampaign.js#L33) | `TUTORIAL_STEPS.survey-carrier.objective` | No | `Chart the remaining wrecks with Paul.` | Advice | Directs the remaining survey with Paul. |
| [tutorialCampaign.js:33](../src/game/tutorialCampaign.js#L33) | `TUTORIAL_STEPS.survey-carrier.detail` | No | `Follow the survey markers to the carrier. Paul is on your wing.` | Advice | Directs the remaining survey with Paul. |
| [tutorialCampaign.js:34](../src/game/tutorialCampaign.js#L34) | `TUTORIAL_STEPS.carrier-wait.objective` | No | `Stay near the carrier with Paul.` | Advice | Instructs the pilot to wait by the carrier. |
| [tutorialCampaign.js:34](../src/game/tutorialCampaign.js#L34) | `TUTORIAL_STEPS.carrier-wait.detail` | No | `Keep close to the carrier while Paul checks the old flight deck.` | Advice | Instructs the pilot to wait by the carrier. |
| [tutorialCampaign.js:35](../src/game/tutorialCampaign.js#L35) | `TUTORIAL_STEPS.hide-patrol.objective` | No | `Switch off your transponder and hide inside the carrier.` | Advice | Directs the concealment sequence. |
| [tutorialCampaign.js:36](../src/game/tutorialCampaign.js#L36) | `TUTORIAL_STEPS.return-helix.objective` | No | `Return to Helix and dock.` | Advice | Directs the return, identification and docking approach. |
| [tutorialCampaign.js:36](../src/game/tutorialCampaign.js#L36) | `TUTORIAL_STEPS.return-helix.detail` | No | `Switch your transponder ON, select Helix and slow down near the station.` | Advice | Directs the return, identification and docking approach. |
| [tutorialCampaign.js:37](../src/game/tutorialCampaign.js#L37) | `TUTORIAL_STEPS.mara-debrief.objective` | No | `Talk to Mara at Helix.` | Advice | Points to Mara’s bar debrief. |
| [tutorialCampaign.js:37](../src/game/tutorialCampaign.js#L37) | `TUTORIAL_STEPS.mara-debrief.detail` | No | `Mara is waiting in the bar.` | Advice | Points to Mara’s bar debrief. |
| [tutorialCampaign.js:38](../src/game/tutorialCampaign.js#L38) | `TUTORIAL_STEPS.earn-standing.objective` | No | `Earn and equip your ship.` | Advice | Lists ways to prepare for Mara’s call. |
| [tutorialCampaign.js:38](../src/game/tutorialCampaign.js#L38) | `TUTORIAL_STEPS.earn-standing.detail` | No | `Trade, mine and take contracts in the starting system. Mara will call when your ship and equipment are ready. The jump gate is closed for repairs.` | Advice | Lists ways to prepare for Mara’s call. |
| [tutorialCampaign.js:39](../src/game/tutorialCampaign.js#L39) | `TUTORIAL_STEPS.meet-cairn.objective` | No | `Meet Rin at Cairn Yard.` | Advice | Prompts the trip to Cairn. |
| [tutorialCampaign.js:39](../src/game/tutorialCampaign.js#L39) | `TUTORIAL_STEPS.meet-cairn.detail` | No | `Mara has news from Rin. Fly to Cairn and land.` | Advice | Prompts the trip to Cairn. |
| [tutorialCampaign.js:40](../src/game/tutorialCampaign.js#L40) | `TUTORIAL_STEPS.rin-cairn.objective` | No | `Talk to Rin at the {ui.raceDesk} on Cairn Yard.` | Advice | Names the race desk for the rendezvous. |
| [tutorialCampaign.js:40](../src/game/tutorialCampaign.js#L40) | `TUTORIAL_STEPS.rin-cairn.detail` | No | `Rin has a lead on your parents. She is waiting at the {ui.raceDesk}.` | Advice | Names the race desk for the rendezvous. |
| [tutorialCampaign.js:41](../src/game/tutorialCampaign.js#L41) | `TUTORIAL_STEPS.launch-black-box.objective` | No | `Launch from Cairn.` | Advice | Directs preparation and departure for the last sortie. |
| [tutorialCampaign.js:41](../src/game/tutorialCampaign.js#L41) | `TUTORIAL_STEPS.launch-black-box.detail` | No | `Rin will join you. Prepare your ship before launching.` | Advice | Directs preparation and departure for the last sortie. |
| [tutorialCampaign.js:42](../src/game/tutorialCampaign.js#L42) | `TUTORIAL_STEPS.salvage-black-box.objective` | No | `Salvage the black box beside the frigate wreck.` | Advice | Specifies the wreck and recovery objective. |
| [tutorialCampaign.js:42](../src/game/tutorialCampaign.js#L42) | `TUTORIAL_STEPS.salvage-black-box.detail` | No | `Fly to Mourning Line, scan and shoot the marked wreckage, then collect the recorder.` | Mechanic explanation | Gives the black box collection sequence. |
| [tutorialCampaign.js:43](../src/game/tutorialCampaign.js#L43) | `TUTORIAL_STEPS.black-box-fight.objective` | No | `Defeat the five pirate ships.` | Advice | Directs the fight and protection of the recorder. |
| [tutorialCampaign.js:43](../src/game/tutorialCampaign.js#L43) | `TUTORIAL_STEPS.black-box-fight.detail` | No | `Four Balors and a Morrigan are closing in. Protect the black box and stay with your wing.` | Advice | Directs the fight and protection of the recorder. |
| [tutorialCampaign.js:44](../src/game/tutorialCampaign.js#L44) | `TUTORIAL_STEPS.deliver-black-box.objective` | No | `Bring the black box to Mara at Helix.` | Advice | Gives the return and delivery route. |
| [tutorialCampaign.js:44](../src/game/tutorialCampaign.js#L44) | `TUTORIAL_STEPS.deliver-black-box.detail` | No | `Fly to Helix, dock and take the black box to the bar.` | Advice | Gives the return and delivery route. |
| [tutorialCampaign.js:45](../src/game/tutorialCampaign.js#L45) | `TUTORIAL_STEPS.decode-black-box.objective` | No | `Give Mara the black box.` | Advice | Identifies the final handoff and recipient’s location. |
| [tutorialCampaign.js:45](../src/game/tutorialCampaign.js#L45) | `TUTORIAL_STEPS.decode-black-box.detail` | No | `Talk to Mara in the Helix bar. She will decode the recorder.` | Advice | Identifies the final handoff and recipient’s location. |
| [tutorialCampaign.js:46](../src/game/tutorialCampaign.js#L46) | `TUTORIAL_STEPS.complete.objective` | No | `Explore on your own terms.` | Advice | Suggests activities after the gate opens. |
| [tutorialCampaign.js:46](../src/game/tutorialCampaign.js#L46) | `TUTORIAL_STEPS.complete.detail` | No | `Mara is decoding the black box. Rin is following the next lead. Trade, explore and take contracts across the open jump gate.` | Advice | Suggests activities after the gate opens. |
| [tutorialCampaign.js:50](../src/game/tutorialCampaign.js#L50) | `flightLesson.thrust.objective` | No | `Raise thrust and get moving.` | Advice | Gives the next control exercise. |
| [tutorialCampaign.js:51](../src/game/tutorialCampaign.js#L51) | `flightLesson.steering.objective` | No | `Turn the ship.` | Advice | Gives the next control exercise. |
| [tutorialCampaign.js:52](../src/game/tutorialCampaign.js#L52) | `flightLesson.target-monitor.objective` | No | `Try the target monitor.` | Advice | Gives the next control exercise. |
| [tutorialCampaign.js:53](../src/game/tutorialCampaign.js#L53) | `flightLesson.ship-monitor.objective` | No | `Open your ship monitor.` | Advice | Gives the next control exercise. |
| [tutorialCampaign.js:83](../src/game/tutorialCampaign.js#L83) | `tutorialLaunchBlock` | No | `You do not have the keys to this ship yet.` | Mechanic explanation | Explains the launch restriction before meeting the family. |
| [tutorialCampaign.js:173](../src/game/tutorialCampaign.js#L173) | `tutorialCampaignSummary.objective` | No | `Mine ${tutorialMiningQuantity(save)} units of ore from the marked deposit.` | Advice | Live quantity replaces the default mining objective. |
| [tutorialCampaign.js:196](../src/game/tutorialCampaign.js#L196) | `CARD_COPY.meet-family.objective` | No | `Meet Mara and Rin in the bar.` | Advice | Introduces both contacts and the order of the first trade. |
| [tutorialCampaign.js:197](../src/game/tutorialCampaign.js#L197) | `CARD_COPY.buy-supplies.objective` | No | `Buy Protein on Helix.` | Advice | Specifies the initial cargo or purchase quantity. |
| [tutorialCampaign.js:198](../src/game/tutorialCampaign.js#L198) | `CARD_COPY.launch-helix.objective` | No | `Launch from Helix.` | Advice | Directs departure and the rendezvous with Rin. |
| [tutorialCampaign.js:199](../src/game/tutorialCampaign.js#L199) | `CARD_COPY.plot-vesper.objective` | No | `Select Vesper on the map.` | Advice | Calls for the Vesper map selection. |
| [tutorialCampaign.js:200](../src/game/tutorialCampaign.js#L200) | `CARD_COPY.flight-checks.objective` | No | `Follow Rin’s flight instructions.` | Advice | Points to the flight lesson and its comms instructions. |
| [tutorialCampaign.js:201](../src/game/tutorialCampaign.js#L201) | `CARD_COPY.fly-vesper.objective` | No | `Fly to Vesper.` | Advice | Directs the first approach and refers to Rin’s guidance. |
| [tutorialCampaign.js:201](../src/game/tutorialCampaign.js#L201) | `CARD_COPY.fly-vesper.instruction` | No | `Follow the instructions on the comms display.` | Advice | Directs the first approach and refers to Rin’s guidance. |
| [tutorialCampaign.js:202](../src/game/tutorialCampaign.js#L202) | `CARD_COPY.sell-supplies.objective` | No | `Sell your Protein at Vesper.` | Advice | Sets the first sale objective. |
| [tutorialCampaign.js:203](../src/game/tutorialCampaign.js#L203) | `CARD_COPY.fit-upgrade.objective` | No | `Install the gifted reactor.` | Advice | Names the required upgrade. |
| [tutorialCampaign.js:204](../src/game/tutorialCampaign.js#L204) | `CARD_COPY.mining-contract.objective` | No | `Talk to Rin in the bar.` | Advice | Directs the pilot to Rin and the marked board posting. |
| [tutorialCampaign.js:205](../src/game/tutorialCampaign.js#L205) | `CARD_COPY.mine-shardbelt.objective` | No | `Mine 6 units of ore at the marked deposit.` | Advice | States the required quantity and source of ore. |
| [tutorialCampaign.js:205](../src/game/tutorialCampaign.js#L205) | `CARD_COPY.mine-shardbelt.instruction` | No | `Scan the rock, then tap MINE.` | Mechanic explanation | Explains the scan and mining sequence. |
| [tutorialCampaign.js:206](../src/game/tutorialCampaign.js#L206) | `CARD_COPY.return-mining.objective` | No | `Return to Vesper.` | Advice | Directs the return with ore. |
| [tutorialCampaign.js:207](../src/game/tutorialCampaign.js#L207) | `CARD_COPY.raider-standoff.objective` | No | `Read the pirate’s message.` | Advice | Directs the response to the first interception. |
| [tutorialCampaign.js:208](../src/game/tutorialCampaign.js#L208) | `CARD_COPY.defeat-raider.objective` | No | `Defeat Ash Moth.` | Advice | Specifies the combat or capture objective for this branch. |
| [tutorialCampaign.js:209](../src/game/tutorialCampaign.js#L209) | `CARD_COPY.land-mining.objective` | No | `Land at Vesper.` | Advice | Directs landing for settlement. |
| [tutorialCampaign.js:209](../src/game/tutorialCampaign.js#L209) | `CARD_COPY.land-mining.instruction` | No | `Approach slowly; landing is automatic.` | Mechanic explanation | Explains slow approach and automatic landing or payout. |
| [tutorialCampaign.js:210](../src/game/tutorialCampaign.js#L210) | `CARD_COPY.salvage-briefing.objective` | No | `Talk to Rin in the bar.` | Advice | Points to Rin’s next job in the bar. |
| [tutorialCampaign.js:211](../src/game/tutorialCampaign.js#L211) | `CARD_COPY.fit-pdc.objective` | No | `Switch your drone bay to PDC.` | Advice | Specifies the required drone change. |
| [tutorialCampaign.js:212](../src/game/tutorialCampaign.js#L212) | `CARD_COPY.survey-graveyard.objective` | No | `Chart the marked wrecks in Mourning Line.` | Advice | Directs the solo survey. |
| [tutorialCampaign.js:212](../src/game/tutorialCampaign.js#L212) | `CARD_COPY.survey-graveyard.instruction` | No | `Fly within 100 km of each survey star.` | Mechanic explanation | Gives the survey trigger distance. |
| [tutorialCampaign.js:213](../src/game/tutorialCampaign.js#L213) | `CARD_COPY.rescue-paul.objective` | No | `Help Paul defeat the three Balors.` | Advice | Sets the rescue objective and identifies the attackers. |
| [tutorialCampaign.js:214](../src/game/tutorialCampaign.js#L214) | `CARD_COPY.talk-paul.objective` | No | `Open Paul’s comms message.` | Advice | Prompts opening Paul’s transmission. |
| [tutorialCampaign.js:215](../src/game/tutorialCampaign.js#L215) | `CARD_COPY.survey-carrier.instruction` | No | `Fly within 100 km of each survey star.` | Mechanic explanation | Gives the survey trigger distance. |
| [tutorialCampaign.js:215](../src/game/tutorialCampaign.js#L215) | `CARD_COPY.survey-carrier.objective` | No | `Chart the remaining wrecks with Paul.` | Advice | Directs the remaining survey with Paul. |
| [tutorialCampaign.js:216](../src/game/tutorialCampaign.js#L216) | `CARD_COPY.carrier-wait.objective` | No | `Stay with Paul near the carrier.` | Advice | Instructs the pilot to wait by the carrier. |
| [tutorialCampaign.js:217](../src/game/tutorialCampaign.js#L217) | `CARD_COPY.hide-patrol.objective` | No | `Switch your transponder OFF.` | Advice | Directs the concealment sequence. |
| [tutorialCampaign.js:218](../src/game/tutorialCampaign.js#L218) | `CARD_COPY.return-helix.objective` | No | `Return to Helix.` | Advice | Directs the return, identification and docking approach. |
| [tutorialCampaign.js:219](../src/game/tutorialCampaign.js#L219) | `CARD_COPY.mara-debrief.objective` | No | `Talk to Mara in the bar.` | Advice | Points to Mara’s bar debrief. |
| [tutorialCampaign.js:220](../src/game/tutorialCampaign.js#L220) | `CARD_COPY.earn-standing.objective` | No | `Earn money and upgrade your ship.` | Advice | Lists ways to prepare for Mara’s call. |
| [tutorialCampaign.js:221](../src/game/tutorialCampaign.js#L221) | `CARD_COPY.meet-cairn.objective` | No | `Meet Rin at Cairn.` | Advice | Prompts the trip to Cairn. |
| [tutorialCampaign.js:222](../src/game/tutorialCampaign.js#L222) | `CARD_COPY.rin-cairn.objective` | No | `Talk to Rin at the {ui.raceDesk} on Cairn Yard.` | Advice | Names the race desk for the rendezvous. |
| [tutorialCampaign.js:223](../src/game/tutorialCampaign.js#L223) | `CARD_COPY.launch-black-box.objective` | No | `Launch from Cairn.` | Advice | Directs preparation and departure for the last sortie. |
| [tutorialCampaign.js:223](../src/game/tutorialCampaign.js#L223) | `CARD_COPY.launch-black-box.instruction` | No | `Check your equipment and supplies before launching.` | Advice | Directs preparation and departure for the last sortie. |
| [tutorialCampaign.js:224](../src/game/tutorialCampaign.js#L224) | `CARD_COPY.salvage-black-box.objective` | No | `Salvage the black box beside the frigate wreck.` | Advice | Specifies the wreck and recovery objective. |
| [tutorialCampaign.js:224](../src/game/tutorialCampaign.js#L224) | `CARD_COPY.salvage-black-box.instruction` | No | `Approach to scan, shoot, then collect the recorder.` | Mechanic explanation | Gives the black box collection sequence. |
| [tutorialCampaign.js:225](../src/game/tutorialCampaign.js#L225) | `CARD_COPY.black-box-fight.objective` | No | `Defeat the five pirate ships.` | Advice | Directs the fight and protection of the recorder. |
| [tutorialCampaign.js:226](../src/game/tutorialCampaign.js#L226) | `CARD_COPY.deliver-black-box.objective` | No | `Return to Helix.` | Advice | Gives the return and delivery route. |
| [tutorialCampaign.js:227](../src/game/tutorialCampaign.js#L227) | `CARD_COPY.decode-black-box.objective` | No | `Give Mara the black box.` | Advice | Identifies the final handoff and recipient’s location. |
| [tutorialCampaign.js:227](../src/game/tutorialCampaign.js#L227) | `CARD_COPY.decode-black-box.instruction` | No | `She is in the bar.` | Advice | Identifies the final handoff and recipient’s location. |
| [tutorialCampaign.js:228](../src/game/tutorialCampaign.js#L228) | `CARD_COPY.complete.objective` | No | `Explore on your own terms.` | Advice | Suggests activities after the gate opens. |
| [tutorialCampaign.js:235](../src/game/tutorialCampaign.js#L235) | `tutorialCardContent.objective` | No | `Mine ${tutorialMiningQuantity(save)} units of ore at the marked deposit.` | Advice | Live quantity replaces the default mining card. |
| [tutorialCampaign.js:236](../src/game/tutorialCampaign.js#L236) | `tutorialCardContent` | No | `Accept the marked mining contract on the mission board.` | Advice | Directs the pilot to Rin and the marked board posting. |
| [tutorialCampaign.js:237](../src/game/tutorialCampaign.js#L237) | `tutorialCardContent` | No | `Defeat the remaining raider.` | Advice | Specifies the combat or capture objective for this branch. |
| [tutorialCampaign.js:239](../src/game/tutorialCampaign.js#L239) | `tutorialCardContent` | No | `Capture the surrendered pirate.` | Advice | Specifies the combat or capture objective for this branch. |
| [tutorialCampaign.js:240](../src/game/tutorialCampaign.js#L240) | `tutorialCardContent` | No | `Fly within 400 km of the pirate and hold there for two seconds to board.` | Mechanic explanation | Specifies the boarding distance and time. |
| [tutorialCampaign.js:243](../src/game/tutorialCampaign.js#L243) | `tutorialCardContent` | No | `Hide inside the marked carrier hangar.` | Advice | Directs the concealment sequence. |
| [tutorialCampaign.js:244](../src/game/tutorialCampaign.js#L244) | `tutorialCardContent` | No | `Lower thrust and hold fire.` | Advice | Directs the concealment sequence. |

### campaignWing.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [campaignWing.js:136](../src/game/campaignWing.js#L136) | `powerDownEssentialCompanion.showPilotLine.0` | Yes | `Hull breach. I am disabled. I will restart once the fighting is over.` | Mechanic explanation | Paul states exactly when the disabled ship will restart. |
| [campaignWing.js:136](../src/game/campaignWing.js#L136) | `powerDownEssentialCompanion.showPilotLine.1` | Yes | `Hull breach. I am out for now and need time for repairs.` | Mechanic explanation | The alternative radio call describes downtime without stating a trigger. |
| [campaignWing.js:148](../src/game/campaignWing.js#L148) | `powerUpEssentialCompanion.showPilotLine.0` | Yes | `Reactor online. I am back on your wing. The hull is still damaged.` | Mechanic explanation | Restart call clarifies that structural damage persists. |
| [campaignWing.js:148](../src/game/campaignWing.js#L148) | `powerUpEssentialCompanion.showPilotLine.1` | Yes | `Reactor online. I am back on your wing.` | Mechanic explanation | Short restart call signals that the companion is active again. |
| [campaignWing.js:137](../src/game/campaignWing.js#L137) | `CampaignWingMethods.powerDownEssentialCompanion.pushEvent` | No | `{name} is disabled until the fighting ends.` | Mechanic explanation | The notice states the restart condition outside speech. |

### localContracts.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [localContracts.js:32](../src/game/localContracts.js#L32) | `mara-bell-1.briefing` | Yes | `The old shift bell cracked. Take it down to Vesper. The foundry owes me a favor.` | Advice | Mara’s recording gives the delivery destination or deadline. |
| [localContracts.js:40](../src/game/localContracts.js#L40) | `mara-bell-2.briefing` | Yes | `They melted it down! Twelve little bells, one for each of the old crew. Get them to Helix before the last shift clocks out.` | Advice | Mara’s recording gives the delivery destination or deadline. |
| [localContracts.js:49](../src/game/localContracts.js#L49) | `rin-film-1.briefing` | Yes | `I left a reel on Azure. Take it to the race desk at Cairn. I want a print of my first win.` | Advice | Rin’s recording names the handoff venue. |
| [localContracts.js:57](../src/game/localContracts.js#L57) | `rin-film-2.briefing` | Yes | `Dead heat. Two noses on the line. Take both prints to the bar on Azure. I'll tell them about the tie myself.` | Advice | Rin’s recording names the handoff venue. |
| [localContracts.js:66](../src/game/localContracts.js#L66) | `paul-tag-1.briefing` | Yes | `I pulled a bag of name tags out of a wreck. Take them to Merrit Voss at Cairn Yard. They’re for the recovery ledger.` | Advice | Paul’s recording gives the destination and delivery conditions. |
| [localContracts.js:74](../src/game/localContracts.js#L74) | `paul-tag-2.briefing` | Yes | `One of those tags is mine. They’re about to pay out on me! Get it back to Rookhaven before my sister gets the letter.` | Advice | Paul’s recording gives the destination and delivery conditions. |
| [localContracts.js:23](../src/game/localContracts.js#L23) | `CAIRN_LEAD` | No | `Merrit Voss has a sealed ledger waiting at the {ui.raceDesk} in Cairn Yard.` | Advice | Names the race desk as the location of the next posting. |
| [localContracts.js:96](../src/game/localContracts.js#L96) | `mourning-ledger-1.briefing` | No | `Merrit Voss needs a sealed recovery ledger moved from Cairn Yard to Rookhaven before a Concord claim hearing. Do not open the case or let the wreck crews learn which hulls are named inside.` | Advice | Ledger posting gives handling, identification or handoff instructions. |
| [localContracts.js:119](../src/game/localContracts.js#L119) | `mourning-ledger-2.briefing` | No | `Vigil-Actual stole a claim beacon from the Mourning Line and is selling the recovery ledger to the highest bidder. Confirm the callsign, destroy the ship, and keep the beacon intact if you can.` | Advice | Ledger posting gives handling, identification or handoff instructions. |
| [localContracts.js:141](../src/game/localContracts.js#L141) | `mourning-ledger-3.briefing` | No | `Bring the recovered beacon cores back to Merrit Voss at Cairn Yard. Once the Union can read the cores, it can settle the Mourning Line claim without sending another crew into the carrier wake.` | Advice | Ledger posting gives handling, identification or handoff instructions. |
| [localContracts.js:165](../src/game/localContracts.js#L165) | `foundry-audit-1.briefing` | No | `Argent Shipworks is waiting on three crates of pressure-rated machinery, but Meridian customs says the shipment never left the planet. Deliver the sealed crates and ask no questions about the duplicate manifest.` | Advice | Manifest posting gives delivery or verification instructions. |
| [localContracts.js:186](../src/game/localContracts.js#L186) | `foundry-audit-2.briefing` | No | `Ledger Ghost is the courier who has been rewriting customs records in the Foundry Lanes. Confirm the target before firing; the Concord wants the ship gone, but the identity record must survive the encounter.` | Advice | Manifest posting gives delivery or verification instructions. |
| [localContracts.js:206](../src/game/localContracts.js#L206) | `foundry-audit-3.briefing` | No | `Mira Kest has a prototype sensor core that must leave Meridian before the audit closes. Carry it across the jump to Nacre Station and deliver it without letting the old manifest follow it.` | Advice | Manifest posting gives delivery or verification instructions. |
| [localContracts.js:232](../src/game/localContracts.js#L232) | `quiet-signal-1.briefing` | No | `Boreal is short on anti-radiation medigel after a fracture opened beneath the eastern settlement. Deliver three cold-chain cases before the clinic starts choosing who can wait.` | Advice | Survey posting gives a delivery deadline or target procedure. |
| [localContracts.js:253](../src/game/localContracts.js#L253) | `quiet-signal-2.briefing` | No | `The Pale Listener is broadcasting a stolen survey signature from inside the rings. Find the ship before it sells the route to raiders, confirm the signal, and end the transmission.` | Advice | Survey posting gives a delivery deadline or target procedure. |
| [localContracts.js:273](../src/game/localContracts.js#L273) | `quiet-signal-3.briefing` | No | `Soren Vek recovered the survey core from the dead beacon. Carry it back to Nacre Station so the scientists can close the exposed route before the next ring shift moves it again.` | Advice | Survey posting gives a delivery deadline or target procedure. |
| [localContracts.js:299](../src/game/localContracts.js#L299) | `cinder-crown-1.briefing` | No | `Two sealed sensor cores are leaving Blackglass without a manifest. Run dark to Cinder Station, keep the patrols from resolving you, and hand the crates to the refinery crew on the quiet side of the dock.` | Advice | Blackglass posting explains running dark or confirming a target. |
| [localContracts.js:320](../src/game/localContracts.js#L320) | `cinder-crown-2.briefing` | No | `Ash Crown has been ambushing refinery haulers and selling their transponder keys. Find the raider in the Redwake Belt, confirm the callsign, and take back the keys before another convoy disappears.` | Advice | Blackglass posting explains running dark or confirming a target. |
| [localContracts.js:342](../src/game/localContracts.js#L342) | `cinder-crown-3.briefing` | No | `Cinder owes Blackglass three cases of medigel after the belt attack. The shipment cannot pass through the Concord ledger; run dark to Blackglass and leave the cases with the clinic contact before anyone asks why they are free.` | Advice | Blackglass posting explains running dark or confirming a target. |

### tutorialRadio.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [tutorialRadio.js:10](../src/game/tutorialRadio.js#L10) | `TRAVEL_RADIO.helios-harvest` | Yes | `Refrigerated containers on the approach. Outer docks are handling the Azure Reach freighters — keep the lane clear.` | Advice | Routine traffic request to keep a freight lane clear. |
| [tutorialRadio.js:16](../src/game/tutorialRadio.js#L16) | `TRAVEL_RADIO.helios-tags` | Yes | `Personal effects found in the field: log the location. Families are still looking for traces.` | Advice | Asks crews to log sites where they find personal effects. |
| [tutorialRadio.js:22](../src/game/tutorialRadio.js#L22) | `TRAVEL_RADIO.helios-names` | Yes | `The book of remembrance stays open. Adding a name goes through the port office.` | Mechanic explanation | Directs memorial requests to the port office. |
| [tutorialRadio.js:28](../src/game/tutorialRadio.js#L28) | `TRAVEL_RADIO.meridian-yard` | Yes | `Yard traffic has priority in the test corridor. Frigates are braking today — give them room.` | Advice | Traffic control asks crews to leave braking room for frigates. |
| [tutorialRadio.js:34](../src/game/tutorialRadio.js#L34) | `TRAVEL_RADIO.meridian-customs` | Yes | `Transponders on during approach. No identity, no fast inspection.` | Mechanic explanation | Links identification to faster clearance. |
| [tutorialRadio.js:40](../src/game/tutorialRadio.js#L40) | `TRAVEL_RADIO.meridian-city` | Yes | `Outer rings are waiting on freight. Water and medical shipments first, please.` | Advice | A local supply request gives water and medicine priority. |
| [tutorialRadio.js:46](../src/game/tutorialRadio.js#L46) | `TRAVEL_RADIO.redwake-pump` | Yes | `Replacement pump is inbound; refinery is on reduced output. Set usable seals aside from scrap.` | Advice | Refinery report asks workers to separate usable seals. |
| [tutorialRadio.js:52](../src/game/tutorialRadio.js#L52) | `TRAVEL_RADIO.pale-survey` | Yes | `Passages through the ring bands keep shifting. Old coordinates are a guide, not a promise.` | Advice | Survey radio warns against relying on old bearings. |
| [tutorialRadio.js:58](../src/game/tutorialRadio.js#L58) | `TRAVEL_RADIO.pale-clinic` | Yes | `Clinic needs refrigerated containers. Medical shipments accepted only with transport seals intact.` | Mechanic explanation | Clinic broadcast states the acceptance condition for medical shipments. |

### routeRadio.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [routeRadio.js:11](../src/game/routeRadio.js#L11) | `skirmish.1.signal` | Yes | `Watch out! A Talon just opened up on a patrol.` | Advice | Immediate skirmish warning from a witness. |
| [routeRadio.js:16](../src/game/routeRadio.js#L16) | `handoff.0.arrival` | Yes | `Leave the seals on. The den pays well if you get past the patrol.` | Advice | Explains the den payout and the patrol risk during a handoff. |
| [routeRadio.js:18](../src/game/routeRadio.js#L18) | `handoff.1.arrival` | Yes | `Three crates, still sealed. If they stop you, you never saw me.` | Advice | Courier coaches the pilot on what to say if stopped. |
| [routeRadio.js:22](../src/game/routeRadio.js#L22) | `recorder.0.arrival` | Yes | `See that light blinking? Maybe we can hear what happened.` | Advice | Directs attention to the blinking recorder. |
| [routeRadio.js:24](../src/game/routeRadio.js#L24) | `recorder.1.arrival` | Yes | `She’s still sending something. Can you pick it up from there?` | Advice | Nudges the pilot to pick up the transmission. |
| [routeRadio.js:27](../src/game/routeRadio.js#L27) | `sighting.0.signal` | Yes | `I just saw that pirate they’re paying for. Flying alone.` | Advice | Witness supplies the sighting target’s escort count. |
| [routeRadio.js:28](../src/game/routeRadio.js#L28) | `sighting.0.arrival` | Yes | `Went that way. You can still catch up.` | Advice | Witness encourages immediate pursuit. |
| [routeRadio.js:29](../src/game/routeRadio.js#L29) | `sighting.1.signal` | Yes | `That wanted pilot just passed me. With a wingman.` | Advice | Witness supplies the sighting target’s escort count. |
| [routeRadio.js:30](../src/game/routeRadio.js#L30) | `sighting.1.arrival` | Yes | `There they go. Mind the one hanging back.` | Advice | Witness points out the trailing escort. |

### distressData.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [distressData.js:49](../src/game/distressData.js#L49) | `intercepts.8` | Yes | `Distress call. We are no threat — we are just broken. Please come closer.` | Advice | Distress caller prompts a closer approach. |
| [distressData.js:121](../src/game/distressData.js#L121) | `convoy.0.signal` | Yes | `Mayday, this is the Lantern convoy. Two raiders are on us and cutting off our way out. We are two unarmed freighters. The company pays two thousand for every ship you get out of here.` | Mechanic explanation | Convoy crew explains the per-ship reward or future recognition. |
| [distressData.js:137](../src/game/distressData.js#L137) | `convoy.0.endings.rescued.farewell` | Yes | `Both freighters made it. The company pays today — and you are on their list.` | Mechanic explanation | Convoy crew explains the per-ship reward or future recognition. |
| [distressData.js:202](../src/game/distressData.js#L202) | `wreck.1.recorder` | Yes | `Pale Ledger, final recording. We wiped the transponder so they would not follow our signal home. The rest of the crew is in the pod. If those ships come back, they are not here to help.` | Advice | Signals an ambush or suggests checking the signal. |
| [distressData.js:226](../src/game/distressData.js#L226) | `trap.0.signal` | Yes | `Bright Mercy, civilian freight. Drive damaged, we need assistance. Please come closer — we have no reserve left.` | Advice | Distress caller prompts a closer approach. |
| [distressData.js:286](../src/game/distressData.js#L286) | `power.0.signal` | Yes | `Tallow to all. Our reactor is dead. A jump-start from your capacitor or we drift. Paying twelve hundred.` | Mechanic explanation | Caller identifies a resource requirement, alternative or payout. |
| [distressData.js:309](../src/game/distressData.js#L309) | `power.1.signal` | Yes | `Nettle here. My reactor will not restart. One jolt of power and I can make it back to Rook. Paying what I have.` | Mechanic explanation | Caller identifies a resource requirement, alternative or payout. |
| [distressData.js:341](../src/game/distressData.js#L341) | `disabled.0.signal` | Yes | `Orchard Star, machinery failure. Two units of spare parts and the coolant pump runs again. We pay eighteen hundred.` | Mechanic explanation | Caller identifies a resource requirement, alternative or payout. |
| [distressData.js:360](../src/game/distressData.js#L360) | `disabled.1.signal` | Yes | `Calder here. Crack in the feed arm, one unit of spare parts short. Paying twelve hundred — for the parts or for a pair of skilled hands.` | Mechanic explanation | Caller identifies a resource requirement, alternative or payout. |
| [distressData.js:388](../src/game/distressData.js#L388) | `debris.0.signal` | Yes | `Hollow Tide. The hit took out our nav computer — we can see the field, but we cannot get through it. And the solar front is inbound. Fly us out and the company pays.` | Mechanic explanation | Caller explains how to guide the ship through the field. |
| [distressData.js:414](../src/game/distressData.js#L414) | `debris.1.signal` | Yes | `Sable here. My nav is scrap, there is a field turning between me and open space, and a storm is building outside. Lay me beacons and I will fly your trail.` | Mechanic explanation | Caller explains how to guide the ship through the field. |
| [distressData.js:449](../src/game/distressData.js#L449) | `jettison.0.signal` | Yes | `Copper Wren, mayday. Three containers tore loose in the evasive burn. Bring them back and sixteen hundred is yours.` | Mechanic explanation | Caller specifies container count and payout. |
| [distressData.js:472](../src/game/distressData.js#L472) | `jettison.1.signal` | Yes | `Ember here. Two medical cases are drifting beside me. Bring them in and you get fourteen hundred.` | Mechanic explanation | Caller specifies container count and payout. |
| [distressData.js:1098](../src/game/distressData.js#L1098) | `disabled.1.arrival` | Yes | `Careful, the arm is hanging loose. One of us has to go outside if this is going to work.` | Advice | Crew warns about the repair and the need for a spacewalk. |
| [distressData.js:1140](../src/game/distressData.js#L1140) | `dialogue.debris.scene-tail` | Yes | `Come alongside, drop your beacons, and we will follow your trail.` | Advice | Crew specifies the escort or cargo procedure. |
| [distressData.js:1143](../src/game/distressData.js#L1143) | `dialogue.jettison.scene-tail` | Yes | `We know what is inside them. Bring them back anyway.` | Advice | Crew specifies the escort or cargo procedure. |
| [distressData.js:1296](../src/game/distressData.js#L1296) | `dialogue.convoy.weak` | Yes | `Nothing but static. Get closer and we can talk.` | Advice | Distress caller prompts a closer approach. |
| [distressData.js:1417](../src/game/distressData.js#L1417) | `dialogue.disabled.short.1` | Yes | `I need one unit of parts, and I have none. A repair drone would do it too — or you come aboard and help with the repairs.` | Mechanic explanation | Crew lists the parts, drone and manual repair alternatives. |
| [distressData.js:1417](../src/game/distressData.js#L1417) | `dialogue.disabled.supplied.1` | Yes | `You have the one unit aboard, right? A repair drone would do it too — or you come aboard and help with the repairs.` | Mechanic explanation | Crew lists the parts, drone and manual repair alternatives. |
| [distressData.js:1492](../src/game/distressData.js#L1492) | `dialogue.jettison.full` | Yes | `Your hold is full — make room and come back.` | Advice | The caller knows the player’s capacity and recommends freeing space. |
| [distressData.js:186](../src/game/distressData.js#L186) | `VARIANTS.1.setups.0.endings.salvaged.message.1` | No | `Cold Harbor stripped · pod settled on docking` | Mechanic explanation | Pod reward settles on docking. |
| [distressData.js:227](../src/game/distressData.js#L227) | `VARIANTS.2.setups.0.context.1` | No | `The call sounds clean. Perhaps too clean.` | Advice | Signals an ambush or suggests checking the signal. |
| [distressData.js:235](../src/game/distressData.js#L235) | `VARIANTS.2.setups.0.clue.1` | No | `The engines are cold, and the signature does not match the manifest.` | Advice | Signals an ambush or suggests checking the signal. |
| [distressData.js:252](../src/game/distressData.js#L252) | `VARIANTS.2.setups.1.context.1` | No | `A prospector with no debris beside it?` | Advice | Signals an ambush or suggests checking the signal. |
| [distressData.js:260](../src/game/distressData.js#L260) | `VARIANTS.2.setups.1.clue.1` | No | `The call comes from a spot with no debris — and the drive is running hot.` | Advice | Signals an ambush or suggests checking the signal. |
| [distressData.js:291](../src/game/distressData.js#L291) | `VARIANTS.3.setups.0.labels.give.1` | No | `{energy} energy across · {payment} cr.` | Mechanic explanation | The silent choice pairs the energy transfer with its fee. |
| [distressData.js:314](../src/game/distressData.js#L314) | `VARIANTS.3.setups.1.labels.give.1` | No | `{energy} energy tapped off · {payment} cr.` | Mechanic explanation | The silent choice pairs the energy transfer with its fee. |
| [distressData.js:393](../src/game/distressData.js#L393) | `VARIANTS.5.setups.0.labels.accept.1` | No | `ACCEPT MISSION · lay beacons for the Tide` | Advice | Mission acceptance text names the beacon task. |
| [distressData.js:419](../src/game/distressData.js#L419) | `VARIANTS.5.setups.1.labels.accept.1` | No | `ACCEPT MISSION · lay a trail for Sable` | Advice | Mission acceptance text names the beacon task. |
| [distressData.js:478](../src/game/distressData.js#L478) | `VARIANTS.6.setups.1.labels.keep.1` | No | `Medicine always finds a buyer.` | Advice | A silent choice hints at resale value. |
| [distressData.js:973](../src/game/distressData.js#L973) | `distressObjective.1` | No | `Distress call · follow the bearing` | Advice | Journal supplies the next move or a choice of responses. |
| [distressData.js:992](../src/game/distressData.js#L992) | `distressObjective.wreck` | No | `Recover the wreck · ${remaining} units · ${pods} pod${pods === 1 ? '' : 's'}` | Advice | Journal directs wreck and pod recovery. |
| [distressData.js:996](../src/game/distressData.js#L996) | `distressObjective.1` | No | `Trap sprung · fight or break off` | Advice | Journal supplies the next move or a choice of responses. |
| [distressData.js:997](../src/game/distressData.js#L997) | `distressObjective.1` | No | `Check the call · signature does not match the manifest` | Advice | Journal supplies the next move or a choice of responses. |
| [distressData.js:1000](../src/game/distressData.js#L1000) | `distressObjective.power` | No | `Energy ${data.energy} · capacitor ${charge}` | Mechanic explanation | Shows the transfer requirement against current charge. |
| [distressData.js:1005](../src/game/distressData.js#L1005) | `distressObjective.disabled.target` | No | `Repair · target ${target}% hull` | Mechanic explanation | Shows the required repair threshold. |
| [distressData.js:1007](../src/game/distressData.js#L1007) | `distressObjective.disabled.hull` | No | `Repair · hull ${hull}% → ${target}%` | Mechanic explanation | Compares current and target hull condition. |
| [distressData.js:1021](../src/game/distressData.js#L1021) | `distressObjective.debris.join` | No | `Transport holding · come alongside · then storm ${clock(left)}` | Advice | Prompts the handover and previews storm timing. |
| [distressData.js:1022](../src/game/distressData.js#L1022) | `distressObjective.debris.trail` | No | `Follow the beacons · hull ${hull}% · storm ${clock(left)}` | Advice | Prompts beacon tracking with hull and time remaining. |
| [distressData.js:1024](../src/game/distressData.js#L1024) | `distressObjective.1` | No | `Clear vector · lay the beacons` | Advice | Journal supplies the next move or a choice of responses. |
| [distressData.js:1030](../src/game/distressData.js#L1030) | `distressObjective.jettison.signal` | No | `Recover containers · ${total} units adrift` | Advice | Prompts container recovery. |
| [distressData.js:1032](../src/game/distressData.js#L1032) | `distressObjective.1` | No | `Keep the cargo · return to dock` | Advice | Journal supplies the next move or a choice of responses. |
| [distressData.js:1034](../src/game/distressData.js#L1034) | `distressObjective.1` | No | `Return the cargo · answer the call` | Advice | Journal supplies the next move or a choice of responses. |
| [distressData.js:1036](../src/game/distressData.js#L1036) | `distressObjective.jettison.remaining` | No | `Recover containers · ${Math.max(0, remaining)}/${total} left` | Advice | Prompts recovery of the remaining containers. |
| [distressData.js:1044](../src/game/distressData.js#L1044) | `distressObjective.dispute.sided` | No | `Engage ${enemy?.name ?? 'the rival'} · cover ${backed?.name ?? 'the ally'}` | Advice | Specifies which side to attack and defend. |
| [distressData.js:1046](../src/game/distressData.js#L1046) | `distressObjective.dispute.open` | No | `Dispute over ${data.wreckName} · negotiate or take a side` | Advice | Lists ways to resolve the dispute. |
| [distressData.js:1137](../src/game/distressData.js#L1137) | `sceneTail.1` | No | `The voice is calm. Too calm for a ship in distress.` | Advice | Signals an ambush or suggests checking the signal. |
| [distressData.js:1244](../src/game/distressData.js#L1244) | `resourceBlocked.range` | No | `Too much static. Get within ${Math.round(DISTRESS_ANSWER_RANGE)} km.` | Mechanic explanation | Gives the dialogue distance threshold. |
| [distressData.js:1281](../src/game/distressData.js#L1281) | `distressDialogue.0.1` | No | `Follow the signal.` | Advice | Signal or scan prompt directs investigation. |
| [distressData.js:1385](../src/game/distressData.js#L1385) | `distressDialogue.0.1` | No | `Run a sensor check.` | Advice | Signal or scan prompt directs investigation. |
| [distressData.js:1400](../src/game/distressData.js#L1400) | `dialogue.power.charged` | No † | `Your capacitor reads {charge}. {energy} of that gets our reactor going again.` | Mechanic explanation | Caller reads out the pilot’s energy and the exact transfer cost. |
| [distressData.js:1402](../src/game/distressData.js#L1402) | `dialogue.power.low` | No † | `Your capacitor only reads {charge}. That will not restart our reactor.` | Mechanic explanation | Caller knows the pilot’s remaining capacitor charge. |
| [distressData.js:1404](../src/game/distressData.js#L1404) | `distressDialogue.0.1` | No | `Hand over {energy} energy · {payment} cr.` | Mechanic explanation | A response quantifies energy and payment. |
| [distressData.js:1417](../src/game/distressData.js#L1417) | `dialogue.disabled.short.0` | No † | `I need {parts} units of parts, and I have none. A repair drone would do it too — or you come aboard and help with the repairs.` | Mechanic explanation | Crew lists the parts, drone and manual repair alternatives. |
| [distressData.js:1417](../src/game/distressData.js#L1417) | `dialogue.disabled.supplied.0` | No † | `You have the {parts} units aboard, right? A repair drone would do it too — or you come aboard and help with the repairs.` | Mechanic explanation | Crew lists the parts, drone and manual repair alternatives. |
| [distressData.js:1420](../src/game/distressData.js#L1420) | `distressDialogue.1.0.1` | No | `Send a repair drone.` | Advice | Silent option identifies the drone solution. |
| [distressData.js:1439](../src/game/distressData.js#L1439) | `dialogue.debris.joined` | No † | `We are on your trail. Hull {hull}%, storm in {clock}. If you go wide, we see the metal too late.` | Mechanic explanation | Caller reports the timer, hull percentage and deviation rule. |
| [distressData.js:1440](../src/game/distressData.js#L1440) | `dialogue.debris.waiting` | No † | `We are holding position — our nav is dead. Come alongside and we do this together. Hull {hull}%, storm in {clock}.` | Mechanic explanation | Caller prompts handover and reports live mission values. |
| [distressData.js:1446](../src/game/distressData.js#L1446) | `distressDialogue.rows.0.value.1` | No | `Follow the beacons until the transport can jump clear` | Advice | Escort card specifies how to join or follow the trail. |
| [distressData.js:1447](../src/game/distressData.js#L1447) | `distressDialogue.rows.0.value.1` | No | `Come alongside, then lay the beacons for the trail` | Advice | Escort card specifies how to join or follow the trail. |
| [distressData.js:1448](../src/game/distressData.js#L1448) | `distressDialogue.debris.clock` | No | `${clock(left)} after handover` | Mechanic explanation | Ties the countdown to handover. |
| [distressData.js:1464](../src/game/distressData.js#L1464) | `distressDialogue.rows.0.value.1` | No | `Come alongside, then lay the beacons for the trail` | Advice | Escort card specifies how to join or follow the trail. |
| [distressData.js:1465](../src/game/distressData.js#L1465) | `distressDialogue.debris.window` | No | `Solar front in ${clock(DISTRESS_ESCORT_BURST)} after handover · jump only outside` | Mechanic explanation | Explains the storm timer and jump condition. |
| [distressData.js:1466](../src/game/distressData.js#L1466) | `distressDialogue.rows.2.value.1` | No | `Straying off the trail damages you and the transport` | Mechanic explanation | The risk row explains the consequences of straying. |
| [distressData.js:1467](../src/game/distressData.js#L1467) | `distressDialogue.debris.payment` | No | `${payment} cr · clean run +${clean} cr` | Mechanic explanation | Gives the clean-run bonus. |
| [distressData.js:1471](../src/game/distressData.js#L1471) | `distressDialogue.0.1` | No | `ACCEPT MISSION · lay the beacons` | Advice | Mission acceptance text names the beacon task. |
| [distressData.js:1516](../src/game/distressData.js#L1516) | `dialogue.dispute.backed` | No † | `We are staying down. {enemy} is coming for you — guns up.` | Advice | Crew gives a tactical warning after the player takes a side. |

### distressEvents.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [distressEvents.js:1571](../src/game/distressEvents.js#L1571) | `chooseDistress.help.playDistressLine.0` | Yes | `We have you. Keep them off us!` | Advice | Crew requests protection, salvage or drone deployment. |
| [distressEvents.js:1586](../src/game/distressEvents.js#L1586) | `chooseDistress.accept.playDistressLine.0` | Yes | `The cargo is in the wreck. Take what you can carry.` | Advice | Crew requests protection, salvage or drone deployment. |
| [distressEvents.js:1595](../src/game/distressEvents.js#L1595) | `chooseDistress.expose.playDistressLine.0` | Yes | `You should have kept flying.` | Advice | The pirate taunts the pilot for stopping at the signal. |
| [distressEvents.js:1647](../src/game/distressEvents.js#L1647) | `chooseDistress.drone.playDistressLine.0` | Yes | `We are holding still. Send the drone.` | Advice | Crew requests protection, salvage or drone deployment. |
| [distressEvents.js:1658](../src/game/distressEvents.js#L1658) | `chooseDistress.crew.playDistressLine.0` | Yes | `Good. We are opening the hatch. This will take a while.` | Mechanic explanation | Crew describes repair timing or how to start the escort. |
| [distressEvents.js:1711](../src/game/distressEvents.js#L1711) | `chooseDistress.escape.showPilotLine.0` | Yes | `Vector received. We are on your trail — the front is moving.` | Mechanic explanation | Crew describes repair timing or how to start the escort. |
| [distressEvents.js:1712](../src/game/distressEvents.js#L1712) | `chooseDistress.escape.showPilotLine.1` | Yes | `Vector received. We are holding position in the field — come alongside and we are on your trail.` | Mechanic explanation | The transport explains the approach that triggers the escort. |
| [distressEvents.js:1970](../src/game/distressEvents.js#L1970) | `updateDistressEscort.playDistressLine.0` | Yes | `We are on your trail. The front is moving — get us out.` | Mechanic explanation | Crew describes repair timing or how to start the escort. |
| [distressEvents.js:1987](../src/game/distressEvents.js#L1987) | `updateDistressEscort.playDistressLine.1` | Yes | `Two minutes until the front is here.` | Mechanic explanation | Escort countdown gives a deadline or departure delay. |
| [distressEvents.js:1990](../src/game/distressEvents.js#L1990) | `updateDistressEscort.playDistressLine.2` | Yes | `One minute. Your beacons are dropping — we only see you.` | Mechanic explanation | The crew calls the exact time at which the beacons fail. |
| [distressEvents.js:1993](../src/game/distressEvents.js#L1993) | `updateDistressEscort.playDistressLine.3` | Yes | `Thirty seconds! Where is the vector?` | Mechanic explanation | Escort countdown gives a deadline or departure delay. |
| [distressEvents.js:2009](../src/game/distressEvents.js#L2009) | `updateDistressEscort.playDistressLine.4` | Yes | `Vector clear. Spinning up — eight seconds!` | Mechanic explanation | Signals beacon failure or the jump delay. |
| [distressEvents.js:2041](../src/game/distressEvents.js#L2041) | `updateDistressEscort.playDistressLine.5` | Yes | `You are too wide! We see the metal too late.` | Advice | The transport explains why the pilot must stay on the trail. |
| [distressEvents.js:2057](../src/game/distressEvents.js#L2057) | `updateDistressEscort.playDistressLine.6` | Yes | `We clipped metal. Hold the line!` | Advice | The pilot calls for a course correction after hitting debris. |
| [distressEvents.js:504](../src/game/distressEvents.js#L504) | `DistressMethods.followDistressPickup.1.setHyperdriveStatus` | No | `BEARING TAKEN · JOURNAL HAS THE COURSE` | Advice | Directs the pilot to the journal to follow the signal. |
| [distressEvents.js:1007](../src/game/distressEvents.js#L1007) | `DistressMethods.onDistressActorHit.1.pushEvent` | No | `They have cut the channel. The payment is gone.` | Mechanic explanation | The notice ties a lost payment to a broken channel. |
| [distressEvents.js:1019](../src/game/distressEvents.js#L1019) | `pushEvent.escort` | No | `You are in the fight · ${pay} per ship that makes it out.` | Mechanic explanation | Explains the per-survivor reward. |
| [distressEvents.js:1454](../src/game/distressEvents.js#L1454) | `setMonitorStatus.signal` | No | `Signal too weak · get within ${Math.round(DISTRESS_ANSWER_RANGE)} km` | Mechanic explanation | States the range for answering. |
| [distressEvents.js:1455](../src/game/distressEvents.js#L1455) | `DistressMethods.distressJournalAction.1.pushSensor` | No | `The signal is too weak. Follow it from the ship journal.` | Advice | Directs the pilot to the journal to follow the signal. |
| [distressEvents.js:1608](../src/game/distressEvents.js#L1608) | `DistressMethods.chooseDistress.1.setMonitorStatus` | No | `Too far or too fast · close in and slow down.` | Advice | Specifies the corrective action for a failed interaction. |
| [distressEvents.js:1612](../src/game/distressEvents.js#L1612) | `DistressMethods.chooseDistress.1.setMonitorStatus` | No | `Not enough energy for the transfer.` | Mechanic explanation | Describes a missing resource or range requirement. |
| [distressEvents.js:1627](../src/game/distressEvents.js#L1627) | `setMonitorStatus.repair` | No | `${setup.parts}× machinery parts required.` | Mechanic explanation | States the parts requirement. |
| [distressEvents.js:1715](../src/game/distressEvents.js#L1715) | `pushEvent.handover` | No | `Handover · solar front in ${burstClock} · stay on the trail` | Advice | Tells the pilot to stay on the trail. |
| [distressEvents.js:1716](../src/game/distressEvents.js#L1716) | `pushEvent.start` | No | `Solar front in ${burstClock} · clock starts when you are alongside` | Mechanic explanation | Explains when the storm timer starts. |
| [distressEvents.js:1724](../src/game/distressEvents.js#L1724) | `DistressMethods.chooseDistress.1.setMonitorStatus` | No | `Hold full · make room first.` | Advice | Specifies the corrective action for a failed interaction. |
| [distressEvents.js:1753](../src/game/distressEvents.js#L1753) | `DistressMethods.chooseDistress.1.setMonitorStatus` | No | `You are missing part of the cargo.` | Mechanic explanation | Describes a missing resource or range requirement. |
| [distressEvents.js:1959](../src/game/distressEvents.js#L1959) | `DistressMethods.updateDistressEscort.1` | No | `The transport has drifted out of range.` | Mechanic explanation | Describes a missing resource or range requirement. |
| [distressEvents.js:1971](../src/game/distressEvents.js#L1971) | `pushEvent.joined` | No | `Handover · solar front in ${Math.floor(DISTRESS_ESCORT_BURST / 60)}:${String(DISTRESS_ESCORT_BURST % 60).padStart(2, '0')} · stay on the trail` | Advice | Repeats the instruction on physical handover. |
| [distressEvents.js:1991](../src/game/distressEvents.js#L1991) | `DistressMethods.updateDistressEscort.1.pushEvent` | No | `The solar front is taking the beacons. The course is yours now.` | Mechanic explanation | Signals beacon failure or the jump delay. |
| [distressEvents.js:2010](../src/game/distressEvents.js#L2010) | `DistressMethods.updateDistressEscort.1.pushEvent` | No | `Jump vector · 8 s to departure` | Mechanic explanation | Escort countdown gives a deadline or departure delay. |

### game.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [game.js:450](../src/game/game.js#L450) | `PATROL_REPLY_LINES.1` | Yes | `Good flying, spacer. Report any trouble on the lanes.` | Advice | Routine patrol advice after a reply. |
| [game.js:451](../src/game/game.js#L451) | `PATROL_REPLY_LINES.2` | Yes | `Noted. Keep the peace and we stay friendly.` | Advice | Routine patrol advice after a reply. |
| [game.js:501](../src/game/game.js#L501) | `PATROL_INSPECTION_LINES.hail.1` | Yes | `Concord patrol: bring your transponder online and reduce speed for a cargo scan.` | Mechanic explanation | Patrol specifies how to comply with inspection. |
| [game.js:541](../src/game/game.js#L541) | `RESCUE_GRATITUDE_LINES.0` | Yes | `You saved my hull back there. Credits are on their way — stay sharp, spacer.` | Advice | Thanks include a general warning to the pilot. |
| [game.js:579](../src/game/game.js#L579) | `PATROL_BUST_LINES.0` | Yes | `Sealed cargo logged. You are flagged, pilot — the cordon will not forget this.` | Mechanic explanation | Patrol describes consequences of a sealed manifest or running dark. |
| [game.js:580](../src/game/game.js#L580) | `PATROL_BUST_LINES.1` | Yes | `Cut engines. The syndicate cargo is seized, and the fine is yours.` | Mechanic explanation | Patrol describes consequences of a sealed manifest or running dark. |
| [game.js:581](../src/game/game.js#L581) | `PATROL_BUST_LINES.2` | Yes | `Running dark with a sealed manifest. Consider this your one warning — logged and fined.` | Mechanic explanation | Patrol describes consequences of a sealed manifest or running dark. |
| [game.js:716](../src/game/game.js#L716) | `TACTICAL_LINES.drive.0` | Yes | `Drive's hit. No boost!` | Mechanic explanation | Pilot links drive damage to loss of boost. |
| [game.js:718](../src/game/game.js#L718) | `TACTICAL_LINES.tail.0` | Yes | `Break! Bandit on your six!` | Advice | Wing warning directs a defensive manoeuvre. |
| [game.js:718](../src/game/game.js#L718) | `TACTICAL_LINES.tail.1` | Yes | `Check six. You've got company.` | Advice | Wing warning directs a defensive manoeuvre. |
| [game.js:718](../src/game/game.js#L718) | `TACTICAL_LINES.tail.2` | Yes | `Tail! Get off that line!` | Advice | Wing warning directs a defensive manoeuvre. |
| [game.js:11738](../src/game/game.js#L11738) | `damageShip.playStoryLine.0` | Yes | `Watch your line. I am on your wing, remember?` | Advice | Friendly-fire warning tells the player to check their aim. |
| [game.js:320](../src/game/game.js#L320) | `MINING_DRONE_ACTION_LABELS.recalling` | No | `DRONES RECALLING · WAIT FOR RETURN` | Mechanic explanation | Recall blocks immediate redeployment. |
| [game.js:320](../src/game/game.js#L320) | `MINING_DRONE_ACTION_LABELS.no-bay` | No | `NO DRONE BAYS ON THIS HULL` | Mechanic explanation | Shows the bay or drone availability requirement. |
| [game.js:321](../src/game/game.js#L321) | `MINING_DRONE_ACTION_LABELS.no-mining-bay` | No | `NO BAY SET TO MINING` | Mechanic explanation | Shows the bay or drone availability requirement. |
| [game.js:321](../src/game/game.js#L321) | `MINING_DRONE_ACTION_LABELS.no-stock` | No | `NO OPERATIONAL MINING DRONES · FIT AT DOCK` | Advice | Gives the next step when mining cannot start. |
| [game.js:322](../src/game/game.js#L322) | `MINING_DRONE_ACTION_LABELS.no-miners` | No | `NO MINING DRONES READY` | Mechanic explanation | Shows the bay or drone availability requirement. |
| [game.js:322](../src/game/game.js#L322) | `MINING_DRONE_ACTION_LABELS.unscanned` | No | `SCAN ASTEROID FIRST` | Advice | Gives the next step when mining cannot start. |
| [game.js:323](../src/game/game.js#L323) | `MINING_DRONE_ACTION_LABELS.out-of-range` | No | `DRONES OUT OF RANGE · WITHIN {range} km OF SURFACE` | Mechanic explanation | Explains deployment range, reservation or flight conditions. |
| [game.js:324](../src/game/game.js#L324) | `MINING_DRONE_ACTION_LABELS.deposit-reserved` | No | `ORE ALREADY RESERVED` | Mechanic explanation | Explains deployment range, reservation or flight conditions. |
| [game.js:325](../src/game/game.js#L325) | `MINING_DRONE_ACTION_LABELS.invalid-target` | No | `SELECT AN ASTEROID` | Advice | Gives the next step when mining cannot start. |
| [game.js:325](../src/game/game.js#L325) | `MINING_DRONE_ACTION_LABELS.cargo-full` | No | `CARGO FULL · INCLUDING INBOUND ORE` | Mechanic explanation | Explains deployment range, reservation or flight conditions. |
| [game.js:326](../src/game/game.js#L326) | `MINING_DRONE_ACTION_LABELS.target-changed` | No | `SELECT AN ASTEROID` | Advice | Gives the next step when mining cannot start. |
| [game.js:327](../src/game/game.js#L327) | `MINING_DRONE_ACTION_LABELS.docking` | No | `LAUNCH BEFORE DEPLOYING DRONES` | Mechanic explanation | Explains deployment range, reservation or flight conditions. |
| [game.js:328](../src/game/game.js#L328) | `MINING_DRONE_ACTION_LABELS.miners-busy` | No | `DRONES BUSY · RECALL REQUIRED` | Advice | Gives the next step when mining cannot start. |
| [game.js:328](../src/game/game.js#L328) | `MINING_DRONE_ACTION_LABELS.hyperdrive` | No | `EXIT HYPERDRIVE BEFORE DEPLOYING` | Mechanic explanation | Explains deployment range, reservation or flight conditions. |
| [game.js:500](../src/game/game.js#L500) | `PATROL_INSPECTION_LINES.hail.0` | No † | `{name} to unidentified vessel: transmit ID, slow below {speed}, and hold for inspection.` | Mechanic explanation | Patrol specifies how to comply with inspection. |
| [game.js:1803](../src/game/game.js#L1803) | `skipTutorial.showToast` | No | `Tutorial skipped. Free flight, local stories and ordinary contracts are unlocked.` | Mechanic explanation | Skipping the tutorial unlocks other activities. |
| [game.js:2553](../src/game/game.js#L2553) | `restartArena.pushEvent` | No | `Ship destroyed — arena reset.` | Mechanic explanation | Describes the arena reset on death. |
| [game.js:3485](../src/game/game.js#L3485) | `handleActions.setMonitorStatus` | No | `PRIZE · CLOSE IN TO BOARD` | Advice | Gives the approach instruction for a surrendered ship. |
| [game.js:3873](../src/game/game.js#L3873) | `updateRace` | No | `RACE ENTRY EXPIRED · ENTRY FORFEIT` | Mechanic explanation | Explains how an expired entry, abandoning or ship loss affects the race. |
| [game.js:3891](../src/game/game.js#L3891) | `updateRace` | No | `RACE ABANDONED · ENTRY FORFEIT` | Mechanic explanation | Explains how an expired entry, abandoning or ship loss affects the race. |
| [game.js:3941](../src/game/game.js#L3941) | `updateRace` | No | `SHIP LOST · RACE ENDED` | Mechanic explanation | Explains how an expired entry, abandoning or ship loss affects the race. |
| [game.js:4408](../src/game/game.js#L4408) | `updatePlayer.setHyperdriveStatus` | No | `DISENGAGED · MANUAL INPUT` | Mechanic explanation | Manual input interrupts automatic flight. |
| [game.js:4448](../src/game/game.js#L4448) | `updatePlayer.setHyperdriveStatus` | No | `HYPERDRIVE BREAK · INTERCEPT` | Mechanic explanation | Explains a drive interruption, drone loss or recall, or signal limit. |
| [game.js:5149](../src/game/game.js#L5149) | `fireMountedPlayerGuns.setOwnMonitorStatus` | No | `{weapon} EMPTY — SWAP` | Advice | Prompts swapping an empty weapon. |
| [game.js:5249](../src/game/game.js#L5249) | `fireMountedPlayerGuns.setOwnMonitorStatus` | No | `{weapon} EMPTY — SWAP` | Advice | Prompts swapping an empty weapon. |
| [game.js:5295](../src/game/game.js#L5295) | `setOwnMonitorStatus.explanations` | No | `Not enough energy to fire. Let the capacitor recharge.` | Advice | The capacitor warning returns before this explanatory log entry can appear. |
| [game.js:5296](../src/game/game.js#L5296) | `setOwnMonitorStatus.explanations` | No | `Your cargo hold is full. Sell or jettison cargo to make room.` | Advice | Suggests freeing cargo space or changing the weapon group. |
| [game.js:5297](../src/game/game.js#L5297) | `setOwnMonitorStatus.explanations` | No | `This fire group has no weapons. Switch groups or fit weapons at a station.` | Advice | Suggests freeing cargo space or changing the weapon group. |
| [game.js:5298](../src/game/game.js#L5298) | `setOwnMonitorStatus.explanations` | No | `Point defence is cooling down. It will fire again when ready.` | Mechanic explanation | Explains automatic fire after cooling. |
| [game.js:5307](../src/game/game.js#L5307) | `warnPlayerLock.summary` | No | `BREAK LOCK` | Advice | Recommends a missile break. |
| [game.js:5396](../src/game/game.js#L5396) | `fireMountedMissiles.setMonitorStatus` | No | `MISSILES: COMBAT MODE ONLY` | Mechanic explanation | Explains mode, target or range restrictions. |
| [game.js:5405](../src/game/game.js#L5405) | `fireMountedMissiles.setMonitorStatus` | No | `NO SHIP TARGET LOCKED` | Mechanic explanation | Explains mode, target or range restrictions. |
| [game.js:5427](../src/game/game.js#L5427) | `fireMountedMissiles.setMonitorStatus` | No | `MISSILE TARGET OUT OF RANGE` | Mechanic explanation | Explains mode, target or range restrictions. |
| [game.js:6163](../src/game/game.js#L6163) | `toggleMiningDrones.label` | No | `DRONES RECALLING · WAIT FOR RETURN` | Mechanic explanation | Recall blocks immediate redeployment. |
| [game.js:6204](../src/game/game.js#L6204) | `updateMiningDrones` | No | `DRONES RECALLING · WAIT FOR RETURN` | Mechanic explanation | Recall blocks immediate redeployment. |
| [game.js:6245](../src/game/game.js#L6245) | `processMiningDroneEvent.pushEvent` | No | `Mining drone lost · {ore} ore lost · {reason}` | Mechanic explanation | Explains a drive interruption, drone loss or recall, or signal limit. |
| [game.js:6248](../src/game/game.js#L6248) | `processMiningDroneEvent.pushSensor` | No | `Mining drones recalling: {reason}` | Mechanic explanation | Explains a drive interruption, drone loss or recall, or signal limit. |
| [game.js:6324](../src/game/game.js#L6324) | `hitSalvageWreck.setMonitorStatus` | No | `Scan this wreck first.` | Advice | Requires scanning before salvage or space before collection. |
| [game.js:6392](../src/game/game.js#L6392) | `strikeGoldPocket.pushEvent` | No | `GOLD FOUND · Free cargo space to collect it` | Advice | Requires scanning before salvage or space before collection. |
| [game.js:6450](../src/game/game.js#L6450) | `recordClaimMining.pushEvent` | No | `Assay lot cut. Return the ore to {station}.` | Advice | Claim completion prompts a return to the buyer. |
| [game.js:6450](../src/game/game.js#L6450) | `recordClaimMining.pushEvent` | No | `Claim met: {claim} is dry. Return the ore to {station}.` | Advice | Claim completion prompts a return to the buyer. |
| [game.js:6465](../src/game/game.js#L6465) | `recordClaimSalvage.pushEvent` | No | `Recovery complete: {wreck}. Return the components to {station}.` | Advice | Claim completion prompts a return to the buyer. |
| [game.js:6572](../src/game/game.js#L6572) | `triggerSalvageAmbush.event` | No | `Standoff: drop the salvage or fight.` | Advice | Standoff notice tells the player how to comply or resist. |
| [game.js:6783](../src/game/game.js#L6783) | `scanTarget.setMonitorStatus` | No | `OUT OF RANGE · {current}/{max} km` | Mechanic explanation | Shows scan distance against maximum range. |
| [game.js:6791](../src/game/game.js#L6791) | `scanTarget.setMonitorStatus` | No | `CONTACT LOST · SIGNAL BLOCKED` | Mechanic explanation | Explains a drive interruption, drone loss or recall, or signal limit. |
| [game.js:6862](../src/game/game.js#L6862) | `updateBoarding.line.showObjectiveBanner` | No | `Hold within scan range until the boarding party is aboard.` | Mechanic explanation | The boarding banner teaches the range and wait condition. |
| [game.js:7145](../src/game/game.js#L7145) | `plotSystemRoute.pushSensor` | No | `Route plotted: {system} · {hops} jump(s) · no travel cost.` | Mechanic explanation | Explicitly tells the pilot that travel is free. |
| [game.js:7196](../src/game/game.js#L7196) | `selectTarget.setMonitorStatus` | No | `CONTACT TOO WEAK TO LOCK` | Mechanic explanation | Explains a drive interruption, drone loss or recall, or signal limit. |
| [game.js:7455](../src/game/game.js#L7455) | `startGalaxyJump.setHyperdriveStatus` | No | `JUMP GATE CLOSED · REPAIRS IN PROGRESS` | Mechanic explanation | Explains why the gate cannot be used. |
| [game.js:7469](../src/game/game.js#L7469) | `startGalaxyJump.setHyperdriveStatus` | No | `GATE LIVE · FLY THROUGH THE APERTURE` | Advice | Explains how to cross or rearm a gate. |
| [game.js:7474](../src/game/game.js#L7474) | `beginGalaxyGateTransition.setHyperdriveStatus` | No | `JUMP GATE CLOSED · REPAIRS IN PROGRESS` | Mechanic explanation | Explains why the gate cannot be used. |
| [game.js:7507](../src/game/game.js#L7507) | `beginGalaxyGateTransition.setHyperdriveStatus` | No | `GATE TRANSIT · {system} · NO COST` | Mechanic explanation | Explicitly tells the pilot that travel is free. |
| [game.js:7524](../src/game/game.js#L7524) | `checkArmedGalaxyGateCrossing` | No | `GATE DISARMED · RETURN WITHIN 1 KM` | Advice | Explains how to cross or rearm a gate. |
| [game.js:7558](../src/game/game.js#L7558) | `checkArmedGalaxyGateCrossing.setHyperdriveStatus` | No | `MISSED APERTURE · TURN AND PASS THROUGH THE GATE` | Advice | Explains how to cross or rearm a gate. |
| [game.js:7568](../src/game/game.js#L7568) | `checkArmedGalaxyGateCrossing.setHyperdriveStatus` | No | `Finish or abandon the active race before jumping systems.` | Mechanic explanation | Explains the race restriction on system jumps. |
| [game.js:7655](../src/game/game.js#L7655) | `spawnJumpPointPirates.sensor` | No | `Raiders are waiting at the jump point — they scanned your cargo.` | Mechanic explanation | Connects an interception to the pilot’s cargo. |
| [game.js:7656](../src/game/game.js#L7656) | `spawnJumpPointPirates.event` | No | `Jump-point interception: your hold drew attention.` | Mechanic explanation | Connects an interception to the pilot’s cargo. |
| [game.js:7740](../src/game/game.js#L7740) | `finishGalaxyJump.pushEvent` | No | `Arrived in {system}. Inter-system travel cost: 0.` | Mechanic explanation | Explicitly tells the pilot that travel is free. |
| [game.js:7810](../src/game/game.js#L7810) | `toggleHyperdrive.setHyperdriveStatus` | No | `GATE LIVE · FLY THROUGH THE APERTURE` | Advice | Explains how to cross or rearm a gate. |
| [game.js:7906](../src/game/game.js#L7906) | `hyperdriveBlockReason.message` | No | `Close the last stretch on normal engines.` | Advice | Directs the pilot to use normal engines for the final approach. |
| [game.js:7906](../src/game/game.js#L7906) | `hyperdriveBlockReason.message` | No | `Approach the wreck on normal engines.` | Advice | Directs the pilot to use normal engines for the final approach. |
| [game.js:7910](../src/game/game.js#L7910) | `hyperdriveBlockReason.message` | No | `Already inside the selected nav drop zone.` | Mechanic explanation | Explains proximity, alignment or clearance limits on hyperdrive. |
| [game.js:7914](../src/game/game.js#L7914) | `hyperdriveBlockReason.message` | No | `Hyperdrive requires a clear vector: align your ship with the nav point.` | Mechanic explanation | Explains proximity, alignment or clearance limits on hyperdrive. |
| [game.js:7928](../src/game/game.js#L7928) | `hyperdriveBlockReason.message` | No | `Hyperdrive path obstructed by {name}.` | Mechanic explanation | Explains proximity, alignment or clearance limits on hyperdrive. |
| [game.js:7931](../src/game/game.js#L7931) | `hyperdriveBlockReason.message` | No | `Hyperdrive path obstructed.` | Mechanic explanation | Explains proximity, alignment or clearance limits on hyperdrive. |
| [game.js:8028](../src/game/game.js#L8028) | `finishDeployment.pushEvent` | No | `Hostiles inbound. Weapons free.` | Advice | Authorises firing during an intercept. |
| [game.js:8081](../src/game/game.js#L8081) | `spawnHyperdriveIntercept.sensor` | No | `Pirates closing — they were watching you work.` | Mechanic explanation | Explains why pirates followed the player or broke off. |
| [game.js:8082](../src/game/game.js#L8082) | `spawnHyperdriveIntercept.emptySensor` | No | `Pirates break off: your hold is empty.` | Mechanic explanation | Explains why pirates followed the player or broke off. |
| [game.js:8086](../src/game/game.js#L8086) | `spawnHyperdriveIntercept.pushSensor` | No | `Pirate intercept. Weapons free.` | Advice | Authorises firing during an intercept. |
| [game.js:8794](../src/game/game.js#L8794) | `patrolReply.pushEvent` | No | `Acknowledged by {name}. Concord courtesy +{rep}.` | Mechanic explanation | Explains patrol reputation, alert or inspection consequences. |
| [game.js:9213](../src/game/game.js#L9213) | `beginPatrolInspection.pushSensor` | No | `PATROL HAIL · TRANSMIT ID · SLOW BELOW {speed}` | Advice | Condenses inspection compliance into two actions. |
| [game.js:9296](../src/game/game.js#L9296) | `updatePatrolInspection.pushEvent` | No | `Inspection refused. Concord standing {rep}.` | Mechanic explanation | Explains patrol reputation, alert or inspection consequences. |
| [game.js:9300](../src/game/game.js#L9300) | `updatePatrolInspection.pushEvent` | No | `Unidentified vessel escaped inspection. Local patrols are alert.` | Mechanic explanation | Explains patrol reputation, alert or inspection consequences. |
| [game.js:9341](../src/game/game.js#L9341) | `bustSmuggler.pushEvent` | No | `Busted by {patrol}: {units} units of syndicate cargo seized, {fine} fine, Concord standing {rep}.{note}` | Mechanic explanation | Explains patrol reputation, alert or inspection consequences. |
| [game.js:11081](../src/game/game.js#L11081) | `updateNpcOrdnance` | No | `MISSILE LOCK — BREAK AWAY` | Advice | Recommends a missile break. |
| [game.js:11890](../src/game/game.js#L11890) | `damageShip.pushEvent` | No | `Watch your fire — {vessel} hit!` | Advice | Friendly-fire warning tells the player to check their aim. |
| [game.js:11890](../src/game/game.js#L11890) | `damageShip.pushEvent` | No | `WATCH YOUR FIRE` | Advice | Friendly-fire warning tells the player to check their aim. |
| [game.js:11903](../src/game/game.js#L11903) | `damageShip.pushEvent` | No | `Unauthorized attack identified: {faction} reputation damaged.` | Mechanic explanation | Links identification to reputation or security consequences. |
| [game.js:11907](../src/game/game.js#L11907) | `damageShip.pushEvent` | No | `Unidentified attack reported. No identity trace; local patrols alerted.` | Mechanic explanation | Links identification to reputation or security consequences. |
| [game.js:12248](../src/game/game.js#L12248) | `openMug.pushSensor` | No | `Pirates closing — then breaking off: nothing worth the risk.` | Mechanic explanation | Explains why pirates followed the player or broke off. |
| [game.js:12254](../src/game/game.js#L12254) | `openMug.event` | No | `Standoff: comply before they fire.` | Advice | Standoff notice tells the player how to comply or resist. |
| [game.js:12318](../src/game/game.js#L12318) | `payOffMug.pushEvent` | No | `Toll paid ({credits}). Pirates break off.` | Mechanic explanation | Explains why the pirates disengaged. |
| [game.js:12336](../src/game/game.js#L12336) | `jettisonCargo.showToast` | No | `Keep the delivery cargo aboard until you sell it at Vesper.` | Advice | Protects the prologue delivery from disposal or early sale. |
| [game.js:12336](../src/game/game.js#L12336) | `jettisonCargo.showToast` | No | `KEEP CARGO` | Advice | Protects the prologue delivery from disposal or early sale. |
| [game.js:12351](../src/game/game.js#L12351) | `jettisonCargo.pushEvent` | No | `Cargo jettisoned — pirates break off.` | Mechanic explanation | Explains why the pirates disengaged. |
| [game.js:12400](../src/game/game.js#L12400) | `claimSurrendered.pushEvent` | No | `Pilot captured alive. You collected a bounty of {credits} (+20%).` | Mechanic explanation | The event exposes the live-capture percentage bonus. |
| [game.js:12533](../src/game/game.js#L12533) | `destroyShip.pushEvent` | No | `Civilian loss identified. {faction} standing severely reduced.` | Mechanic explanation | Links identification to reputation or security consequences. |
| [game.js:12537](../src/game/game.js#L12537) | `destroyShip.pushEvent` | No | `Unidentified vessel destroyed. Local security alert raised; no identity trace.` | Mechanic explanation | Links identification to reputation or security consequences. |
| [game.js:12698](../src/game/game.js#L12698) | `recoverPlayer.showToast` | No | `Rin pulled the Wanderer home. The tutorial objective is ready to retry.` | Mechanic explanation | States that the tutorial can be retried after rescue. |
| [game.js:12747](../src/game/game.js#L12747) | `recoverPlayer.pushEvent` | No | `Emergency tow complete. Recovery fee: {credits}.` | Mechanic explanation | Explains the recovery charge. |
| [game.js:12968](../src/game/game.js#L12968) | `missionEncounterPressure.message` | No | `Claim traffic detected — the warrant board is not the only one watching this seam.` | Mechanic explanation | Reveals the trigger for traffic, a raid or a withdrawal. |
| [game.js:12970](../src/game/game.js#L12970) | `missionEncounterPressure.message` | No | `Recovery traffic detected — unstable wreckage is drawing scavengers.` | Mechanic explanation | Reveals the trigger for traffic, a raid or a withdrawal. |
| [game.js:12974](../src/game/game.js#L12974) | `missionEncounterPressure.message` | No | `Sealed cargo stays quiet, but the route is not empty.` | Mechanic explanation | Reveals the trigger for traffic, a raid or a withdrawal. |
| [game.js:12974](../src/game/game.js#L12974) | `missionEncounterPressure.message` | No | `Manifest traffic detected — your sealed cargo is attracting attention.` | Mechanic explanation | Reveals the trigger for traffic, a raid or a withdrawal. |
| [game.js:13101](../src/game/game.js#L13101) | `updateDynamicEncounters.sensor` | No | `Pirates closing — your beam is broadcasting your position.` | Mechanic explanation | Reveals the trigger for traffic, a raid or a withdrawal. |
| [game.js:13102](../src/game/game.js#L13102) | `updateDynamicEncounters.event` | No | `Standoff: the beam drew a crowd.` | Mechanic explanation | Reveals the trigger for traffic, a raid or a withdrawal. |
| [game.js:13114](../src/game/game.js#L13114) | `updateDynamicEncounters.pushSensor` | No | `Pirates closing — then breaking off: the beam lit the field but the hold is empty.` | Mechanic explanation | Reveals the trigger for traffic, a raid or a withdrawal. |
| [game.js:13146](../src/game/game.js#L13146) | `updateDynamicEncounters.sensor` | No | `Pirates closing — they saw your haul and are hailing you.` | Mechanic explanation | Reveals the trigger for traffic, a raid or a withdrawal. |
| [game.js:13147](../src/game/game.js#L13147) | `updateDynamicEncounters.event` | No | `Standoff: an opportunist wants your haul.` | Mechanic explanation | Reveals the trigger for traffic, a raid or a withdrawal. |
| [game.js:13160](../src/game/game.js#L13160) | `updateDynamicEncounters.pushSensor` | No | `Pirates closing — then breaking off: nothing worth the risk.` | Mechanic explanation | Explains why pirates followed the player or broke off. |
| [game.js:13231](../src/game/game.js#L13231) | `updateDynamicEncounters.mugOptions.event` | No | `Standoff: jettison gold from the hold before they fire.` | Advice | Standoff notice tells the player how to comply or resist. |
| [game.js:14237](../src/game/game.js#L14237) | `stealthHudStatus.label` | No | `PURSUIT · EVADE` | Advice | The sensor summary prescribes evasion or compliance. |
| [game.js:14238](../src/game/game.js#L14238) | `stealthHudStatus.label` | No | `PATROL · ID + SLOW` | Advice | The sensor summary prescribes evasion or compliance. |
| [game.js:14429](../src/game/game.js#L14429) | `autoDockCheck.setMonitorStatus` | No | `DOCKING DENIED · TRANSPONDER REQUIRED` | Mechanic explanation | Explains transponder or payment requirements for docking. |
| [game.js:14464](../src/game/game.js#L14464) | `paySyndicateBerth.showToast` | No | `The syndicate wants {credits} — not enough credits.` | Mechanic explanation | Explains transponder or payment requirements for docking. |
| [game.js:15259](../src/game/game.js#L15259) | `trade.message` | No | `Keep the delivery cargo aboard until you sell it at Vesper.` | Advice | Protects the prologue delivery from disposal or early sale. |
| [game.js:15268](../src/game/game.js#L15268) | `trade.showToast` | No | `The den does not trade legal goods.` | Mechanic explanation | Explains den restrictions, manifest visibility or the risk of a sale. |
| [game.js:15287](../src/game/game.js#L15287) | `trade.goldHeatNote` | No | ` The board marks the sale — expect company on the Shattered Crown lanes.` | Mechanic explanation | Explains den restrictions, manifest visibility or the risk of a sale. |
| [game.js:15288](../src/game/game.js#L15288) | `trade.denNote` | No | ` The den pays untraceable — no manifest entry.` | Mechanic explanation | Explains den restrictions, manifest visibility or the risk of a sale. |
| [game.js:15327](../src/game/game.js#L15327) | `sellAllCargo.showToast` | No | ` The board marks the sale — expect company on the Shattered Crown lanes.` | Mechanic explanation | Explains den restrictions, manifest visibility or the risk of a sale. |
| [game.js:15336](../src/game/game.js#L15336) | `acceptMission.message` | No | `Talk to Rin and accept the marked mining contract first.` | Advice | Tells the pilot which prerequisite to finish first. |
| [game.js:15341](../src/game/game.js#L15341) | `acceptMission.message` | No | `Dock before accepting a contract.` | Advice | Tells the pilot which prerequisite to finish first. |
| [game.js:15365](../src/game/game.js#L15365) | `discardMission.message` | No | `Finish this training contract with Rin first.` | Advice | Tells the pilot which prerequisite to finish first. |
| [game.js:15367](../src/game/game.js#L15367) | `discardMission.message` | No | `Dock before discarding a contract.` | Advice | Tells the pilot which prerequisite to finish first. |
| [game.js:15400](../src/game/game.js#L15400) | `acceptRace.message` | No | `Finish the guided lessons before entering a race.` | Advice | Tells the pilot which prerequisite to finish first. |
| [game.js:15420](../src/game/game.js#L15420) | `acceptRace.message` | No | `Race entries are accepted only at {origin}.` | Mechanic explanation | Explains location or progression requirements for racing. |
| [game.js:15425](../src/game/game.js#L15425) | `acceptRace.message` | No | `That course is still locked. Finish the earlier circuit first.` | Mechanic explanation | Explains location or progression requirements for racing. |
| [game.js:15468](../src/game/game.js#L15468) | `acceptRace.message` | No | `{course} entry paid. Fly to the {zone} gathering marker.` | Advice | Gives the race destination or the gate objective. |
| [game.js:15567](../src/game/game.js#L15567) | `startRaceAt.pushEvent` | No | `{course} · FOUR SHIPS · PASS ALL {count} GATES` | Advice | Gives the race destination or the gate objective. |
| [game.js:15797](../src/game/game.js#L15797) | `inventoryCommand.code` | No | `Career inventory only.` | Mechanic explanation | Explains inventory restrictions or automatic recall. |
| [game.js:15812](../src/game/game.js#L15812) | `inventoryCommand.code` | No | `Drones are returning automatically.` | Mechanic explanation | Explains inventory restrictions or automatic recall. |
| [game.js:15817](../src/game/game.js#L15817) | `inventoryCommand.code` | No | `Only cargo can be jettisoned.` | Mechanic explanation | Explains inventory restrictions or automatic recall. |
| [game.js:15818](../src/game/game.js#L15818) | `inventoryCommand.code` | No | `Only cargo can be jettisoned.` | Mechanic explanation | Explains inventory restrictions or automatic recall. |
| [game.js:15820](../src/game/game.js#L15820) | `inventoryCommand.code` | No | `Drones are returning automatically.` | Mechanic explanation | Explains inventory restrictions or automatic recall. |
| [game.js:15845](../src/game/game.js#L15845) | `applyOutfitting.showToast` | No | `DOCK TO REFIT` | Advice | Directs the pilot to dock to change a fitting. |
| [game.js:15868](../src/game/game.js#L15868) | `applyOutfitting.message` | No | `Current cargo would exceed the new capacity.` | Mechanic explanation | Explains a cargo or standing constraint on changing ships or equipment. |
| [game.js:15878](../src/game/game.js#L15878) | `applyOutfitting.showToast` | No | `Install the gifted reactor before selling it.` | Advice | Requires fitting the tutorial gift before selling. |
| [game.js:15938](../src/game/game.js#L15938) | `buyEquipment.showToast` | No | `DOCK TO REFIT` | Advice | Directs the pilot to dock to change a fitting. |
| [game.js:15980](../src/game/game.js#L15980) | `buyShip.message` | No | `{faction} standing {value} required` | Mechanic explanation | Explains a cargo or standing constraint on changing ships or equipment. |
| [game.js:15983](../src/game/game.js#L15983) | `buyShip.message` | No | `Current cargo exceeds the new hull capacity.` | Mechanic explanation | Explains a cargo or standing constraint on changing ships or equipment. |
| [game.js:16079](../src/game/game.js#L16079) | `toggleTransponder.pushSensor` | No | `Identity offline. Cut thrust and avoid weapons or beams to cool your signature.` | Advice | Gives two ways to suppress detection when identification is off. |
| [game.js:16080](../src/game/game.js#L16080) | `toggleTransponder.pushSensor` | No | `Identity online. Sensors can resolve your ship at full range.` | Mechanic explanation | Explains sensor range when identity is broadcast. |
| [game.js:16522](../src/game/game.js#L16522) | `buildHudModel.surrenderReadout` | No | `SURRENDERED · RUNNING · HIT TO DISABLE` | Advice | Tells the pilot how to disable a fleeing prize or identify a contact. |
| [game.js:16525](../src/game/game.js#L16525) | `buildHudModel.surrenderReadout` | No | `SURRENDERED · CLOSE IN TO BOARD` | Advice | Gives the approach instruction for a surrendered ship. |
| [game.js:16565](../src/game/game.js#L16565) | `buildHudModel.readout` | No | `TRACK STABLE · CLOSE TO IDENTIFY` | Advice | Explains how to resolve a contact. |
| [game.js:16574](../src/game/game.js#L16574) | `buildHudModel.readout` | No | `OUT OF RANGE · {current}/{max} km` | Mechanic explanation | Compares live distance with a range limit. |
| [game.js:16599](../src/game/game.js#L16599) | `buildHudModel.scanStatus` | No | `OUT OF RANGE · {current}/{max} km` | Mechanic explanation | Compares live distance with a range limit. |
| [game.js:16612](../src/game/game.js#L16612) | `buildHudModel.scanStatus` | No | `SHOOT TO RELEASE CARGO` | Advice | Explains how to release the wreck’s cargo. |
| [game.js:16614](../src/game/game.js#L16614) | `buildHudModel.scanStatus` | No | `OUT OF RANGE · {current}/{max} km` | Mechanic explanation | Compares live distance with a range limit. |
| [game.js:16620](../src/game/game.js#L16620) | `buildHudModel.contents.detail` | No | `{amount} PIECES · SCRAP POSSIBLE` | Mechanic explanation | Explains possible scrap or the automatic collection range. |
| [game.js:16622](../src/game/game.js#L16622) | `buildHudModel.readout` | No | `AUTO COLLECTION · {range} km` | Mechanic explanation | Explains possible scrap or the automatic collection range. |
| [game.js:16622](../src/game/game.js#L16622) | `buildHudModel.readout` | No | `FLY OVER TO COLLECT` | Advice | Explains manual pickup. |
| [game.js:16632](../src/game/game.js#L16632) | `buildHudModel.readout` | No | `AUTO COLLECTION · {range} km` | Mechanic explanation | Explains possible scrap or the automatic collection range. |
| [game.js:16632](../src/game/game.js#L16632) | `buildHudModel.readout` | No | `FLY OVER TO COLLECT` | Advice | Explains manual pickup. |
| [game.js:16643](../src/game/game.js#L16643) | `buildHudModel.readout.1` | No | `FOLLOW THE BEACONS` | Advice | Gives the next distress interaction or escort manoeuvre. |
| [game.js:16643](../src/game/game.js#L16643) | `buildHudModel.readout.1` | No | `COME ALONGSIDE` | Advice | Gives the next distress interaction or escort manoeuvre. |
| [game.js:16645](../src/game/game.js#L16645) | `buildHudModel.readout.1` | No | `CLOSE TO ANSWER` | Advice | Gives the next distress interaction or escort manoeuvre. |
| [game.js:16646](../src/game/game.js#L16646) | `buildHudModel.readout.1` | No | `APPROACH TO MAKE CONTACT` | Advice | Gives the next distress interaction or escort manoeuvre. |
| [game.js:16649](../src/game/game.js#L16649) | `buildHudModel.readout` | No | `HOLD POSITION` | Advice | Guides the carrier hiding sequence. |
| [game.js:16649](../src/game/game.js#L16649) | `buildHudModel.readout` | No | `ENTER HANGAR` | Advice | Guides the carrier hiding sequence. |
| [game.js:16649](../src/game/game.js#L16649) | `buildHudModel.readout` | No | `WITHIN 100 KM` | Mechanic explanation | States the survey or scan radius. |
| [game.js:16667](../src/game/game.js#L16667) | `buildHudModel.readout` | No | `GATHERING POINT · LINE UP TO START` | Advice | Explains lining up and passing race checkpoints. |
| [game.js:16671](../src/game/game.js#L16671) | `buildHudModel.readout` | No | `NEXT CHECKPOINT · FLY THROUGH` | Advice | Explains lining up and passing race checkpoints. |
| [game.js:16685](../src/game/game.js#L16685) | `buildHudModel.readout` | No | `SCAN WITHIN {scanRange} km` | Mechanic explanation | States the survey or scan radius. |
| [game.js:16707](../src/game/game.js#L16707) | `buildHudModel` | No | `LOCK {location} · LAND` | Mechanic explanation | Identifies lock, identity or speed conditions for docking or landing. |
| [game.js:16708](../src/game/game.js#L16708) | `buildHudModel` | No | `LOCK {location} · DOCK` | Mechanic explanation | Identifies lock, identity or speed conditions for docking or landing. |
| [game.js:16712](../src/game/game.js#L16712) | `buildHudModel` | No | `TRANSMIT ID TO DOCK` | Mechanic explanation | Identifies lock, identity or speed conditions for docking or landing. |
| [game.js:16715](../src/game/game.js#L16715) | `buildHudModel` | No | `SLOW BELOW {speed}` | Mechanic explanation | Identifies lock, identity or speed conditions for docking or landing. |
| [game.js:16720](../src/game/game.js#L16720) | `buildHudModel` | No | `TRANSMIT ID TO DOCK` | Mechanic explanation | Identifies lock, identity or speed conditions for docking or landing. |
| [game.js:16726](../src/game/game.js#L16726) | `buildHudModel` | No | `SLOW BELOW {speed}` | Mechanic explanation | Identifies lock, identity or speed conditions for docking or landing. |

### ui.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [ui.js:4025](../src/game/ui.js#L4025) | `dialogueResponse.2` | Yes | `Nothing fresh is posted right now. Check back after the board turns over.` | UI instruction in speech | Explains the board refresh through a bar contact. |
| [ui.js:4044](../src/game/ui.js#L4044) | `dialogueResponse.3` | Yes | `No clean margin stands out on the prices we know. Visit another port and bring back a fresh quote.` | Advice | Bar contact describes the price history loop and recommends visiting another port. |
| [ui.js:4068](../src/game/ui.js#L4068) | `dialogueResponse.5` | Yes | `Back already? Your contract is still active. If the situation changed, the board has the current details.` | UI instruction in speech | Bar contact refers the pilot to the active contract on the board. |
| [ui.js:125](../src/game/ui.js#L125) | `sortieImpactMarkup.lines.capacitor-bank` | No | `Longer firing window: capacitor {before} → {after}; reactor output {output}%` | Mechanic explanation | The comparison translates equipment stats into flight or economic effects. |
| [ui.js:126](../src/game/ui.js#L126) | `sortieImpactMarkup.lines.sustained-reactor` | No | `More sustained fire: reactor output {before} → {after}; capacitor reserve stays {reserve}.` | Mechanic explanation | The comparison translates equipment stats into flight or economic effects. |
| [ui.js:127](../src/game/ui.js#L127) | `sortieImpactMarkup.lines.recovery-shield` | No | `Shorter recovery windows: shield capacity {before} → {after}; recharge {multiplier}×.` | Mechanic explanation | The comparison translates equipment stats into flight or economic effects. |
| [ui.js:128](../src/game/ui.js#L128) | `sortieImpactMarkup.lines.shield-mk2` | No | `More damage buffered before a repair: shield {before} → {after}.` | Mechanic explanation | The comparison translates equipment stats into flight or economic effects. |
| [ui.js:129](../src/game/ui.js#L129) | `sortieImpactMarkup.lines.armor-mk2` | No | `More damage survives after shields fail: hull {before} → {after}.` | Mechanic explanation | The comparison translates equipment stats into flight or economic effects. |
| [ui.js:130](../src/game/ui.js#L130) | `sortieImpactMarkup.lines.engine-mk2` | No | `Longer attack passes: speed {before} → {after}; boost energy {energy}×.` | Mechanic explanation | The comparison translates equipment stats into flight or economic effects. |
| [ui.js:131](../src/game/ui.js#L131) | `sortieImpactMarkup.lines.thrusters-mk2` | No | `Tighter evasion: turning {before} → {after}; speed {speed} km/s.` | Mechanic explanation | The comparison translates equipment stats into flight or economic effects. |
| [ui.js:132](../src/game/ui.js#L132) | `sortieImpactMarkup.lines.radar-mk2` | No | `Earlier contact and safer scans: radar {before} → {after} km; scan {scanBefore} → {scanAfter} km.` | Mechanic explanation | The comparison translates equipment stats into flight or economic effects. |
| [ui.js:133](../src/game/ui.js#L133) | `sortieImpactMarkup.lines.cargo-pods` | No | `More earning capacity per run: cargo {before} → {after} mass.` | Mechanic explanation | The comparison translates equipment stats into flight or economic effects. |
| [ui.js:134](../src/game/ui.js#L134) | `sortieImpactMarkup.lines.salvage-mk2` | No | `Break wreckage faster: salvage impact {beforeRate} → {rate}×; drone recovery range {beforeRange} → {range} km.` | Mechanic explanation | The comparison translates equipment stats into flight or economic effects. |
| [ui.js:1019](../src/game/ui.js#L1019) | `GUILD_BENEFIT_KEYS.merchant.0` | No | `Standard freight contracts` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1019](../src/game/ui.js#L1019) | `GUILD_BENEFIT_KEYS.merchant.1` | No | `Larger loads and better route intelligence` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1019](../src/game/ui.js#L1019) | `GUILD_BENEFIT_KEYS.merchant.2` | No | `Specialist cargo equipment` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1019](../src/game/ui.js#L1019) | `GUILD_BENEFIT_KEYS.merchant.3` | No | `Highest-value commercial work` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1020](../src/game/ui.js#L1020) | `GUILD_BENEFIT_KEYS.bounty.0` | No | `Civilian warrants` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1020](../src/game/ui.js#L1020) | `GUILD_BENEFIT_KEYS.bounty.1` | No | `Veteran target dossiers` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1020](../src/game/ui.js#L1020) | `GUILD_BENEFIT_KEYS.bounty.2` | No | `Ace authentication and combat equipment` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1020](../src/game/ui.js#L1020) | `GUILD_BENEFIT_KEYS.bounty.3` | No | `Marshal-grade warrants` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1021](../src/game/ui.js#L1021) | `GUILD_BENEFIT_KEYS.mining.0` | No | `Public mineral claims` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1021](../src/game/ui.js#L1021) | `GUILD_BENEFIT_KEYS.mining.1` | No | `Richer deposit intelligence` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1021](../src/game/ui.js#L1021) | `GUILD_BENEFIT_KEYS.mining.2` | No | `Higher-paying mining contracts` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1021](../src/game/ui.js#L1021) | `GUILD_BENEFIT_KEYS.mining.3` | No | `Deep-core claims` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1022](../src/game/ui.js#L1022) | `GUILD_BENEFIT_KEYS.salvage.0` | No | `Public recovery claims` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1022](../src/game/ui.js#L1022) | `GUILD_BENEFIT_KEYS.salvage.1` | No | `Priority wreck coordinates` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1022](../src/game/ui.js#L1022) | `GUILD_BENEFIT_KEYS.salvage.2` | No | `Long-range recovery equipment` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1022](../src/game/ui.js#L1022) | `GUILD_BENEFIT_KEYS.salvage.3` | No | `Relic-grade claims` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1023](../src/game/ui.js#L1023) | `GUILD_BENEFIT_KEYS.syndicate.0` | No | `Low-level dark runs` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1023](../src/game/ui.js#L1023) | `GUILD_BENEFIT_KEYS.syndicate.1` | No | `Restricted cargo contacts` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1023](../src/game/ui.js#L1023) | `GUILD_BENEFIT_KEYS.syndicate.2` | No | `Specialist covert equipment` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:1023](../src/game/ui.js#L1023) | `GUILD_BENEFIT_KEYS.syndicate.3` | No | `Syndicate priority work` | Mechanic explanation | The rank display identifies the work or equipment a rank opens. |
| [ui.js:2217](../src/game/ui.js#L2217) | `shellMarkup` | No | `Your current career autosave will be replaced. This cannot be undone.` | Mechanic explanation | Explains the consequence of starting a new career. |
| [ui.js:2239](../src/game/ui.js#L2239) | `shellMarkup` | No | `Voidrunner is built for horizontal play.` | Mechanic explanation | Explains the orientation requirement. |
| [ui.js:2993](../src/game/ui.js#L2993) | `showNewCareerConfirmation` | No | `Your current career autosave will be replaced. This cannot be undone.` | Mechanic explanation | Explains the consequence of starting a new career. |
| [ui.js:3456](../src/game/ui.js#L3456) | `renderDockNotice` | No | `This dock did not report your arrival. Ledger: {credits} paid to date` | Mechanic explanation | Describes the unreported arrival and how berth payments open the den. |
| [ui.js:3456](../src/game/ui.js#L3456) | `renderDockNotice` | No | ` — the smuggler's den is open to you.` | Mechanic explanation | Describes the unreported arrival and how berth payments open the den. |
| [ui.js:3456](../src/game/ui.js#L3456) | `renderDockNotice` | No | ` — {credits} more buys the den.` | Mechanic explanation | Describes the unreported arrival and how berth payments open the den. |
| [ui.js:3468](../src/game/ui.js#L3468) | `renderTutorialNotice.investmentProgress` | No | `Ship readiness: {current} / {goal} ({percent}%).` | Mechanic explanation | Shows the readiness calculation and progress toward Mara’s call. |
| [ui.js:3468](../src/game/ui.js#L3468) | `renderTutorialNotice.investmentProgress` | No | `Mara rates your ship and equipment for readiness. Half your cash also counts. Cargo does not count.` | Mechanic explanation | Lists every component of the readiness formula, including half the cash. |
| [ui.js:3468](../src/game/ui.js#L3468) | `renderTutorialNotice.investmentProgress` | No | `{remaining} remaining until Mara calls.` | Mechanic explanation | Shows the readiness calculation and progress toward Mara’s call. |
| [ui.js:3540](../src/game/ui.js#L3540) | `renderSyndicateCard` | No | `UNLICENSED ARRIVAL · THIS DOCK DID NOT REPORT YOU` | Mechanic explanation | Describes the unreported arrival and how berth payments open the den. |
| [ui.js:3542](../src/game/ui.js#L3542) | `renderSyndicateCard` | No | `The station took your landing, but the ledger has no manifest for you. Pay the berth fee — or launch back into space.` | Advice | Directs the pilot to pay or leave. |
| [ui.js:3543](../src/game/ui.js#L3543) | `renderSyndicateCard` | No | `Covers this arrival · ledger credit toward the den` | Mechanic explanation | Describes the unreported arrival and how berth payments open the den. |
| [ui.js:3543](../src/game/ui.js#L3543) | `renderSyndicateCard` | No | `You have {credits} — not enough. Launch to leave.` | Advice | Directs the pilot to pay or leave. |
| [ui.js:3902](../src/game/ui.js#L3902) | `renderCrew` | No | `10% each on jobs and bounties` | Mechanic explanation | Gives the wing’s cut of earnings. |
| [ui.js:4016](../src/game/ui.js#L4016) | `dialogueResponse.0` | No † | `You still have {title} on your slate. Check the contract for the next step before you launch.` | Advice | Bar contact refers the pilot back to the active contract before departure. |
| [ui.js:4024](../src/game/ui.js#L4024) | `dialogueResponse.1` | No † | `There are {count} live postings on the local board. Read the route and risks before you put down a bond.` | Advice | Bar contact reports the live posting count and recommends checking risks. |
| [ui.js:4046](../src/game/ui.js#L4046) | `dialogueResponse.4` | No † | `{commodity} is {buyPrice} here. {destination} last paid {sellPrice}; that leaves about {profit} per unit before trouble.` | Mechanic explanation | On-request bar quote gives the estimated spread before costs. Retained by direction. |
| [ui.js:4518](../src/game/ui.js#L4518) | `renderMarketIntel.bestBanner` | No | `Estimate from your last observed destination price.` | Mechanic explanation | Explains how the estimated destination quote was obtained. |
| [ui.js:4527](../src/game/ui.js#L4527) | `renderMarketIntel` | No | `Visit another port to record a comparison price.` | Advice | Prompts a visit to populate price comparisons. |
| [ui.js:4586](../src/game/ui.js#L4586) | `renderCommodityExchange` | No | `Untraceable cargo. The den pays off-manifest and never writes the transaction to a licensed manifest.` | Mechanic explanation | Explains how den sales avoid the manifest. |
| [ui.js:4720](../src/game/ui.js#L4720) | `missionProgress` | No | `Drive off all raiders at {site}.` | Advice | Contract reminder gives the next action or warns against identification. |
| [ui.js:4721](../src/game/ui.js#L4721) | `missionProgress` | No | `Destroy or capture {name}.` | Advice | Contract reminder gives the next action or warns against identification. |
| [ui.js:4734](../src/game/ui.js#L4734) | `missionProgress` | No | `Intercept {name} at the edge of {site}.` | Advice | Names the edge of the site as the place to intercept. |
| [ui.js:4736](../src/game/ui.js#L4736) | `missionProgress` | No | `Locate and identify {target}` | Advice | Contract reminder gives the next action or warns against identification. |
| [ui.js:4740](../src/game/ui.js#L4740) | `missionProgress` | No | `Entry filed · launch for the start gate` | Advice | Contract reminder gives the next action or warns against identification. |
| [ui.js:4743](../src/game/ui.js#L4743) | `missionProgress` | No | `Sealed dark cargo aboard · avoid identification` | Advice | Contract reminder gives the next action or warns against identification. |
| [ui.js:4753](../src/game/ui.js#L4753) | `missionEligibility` | No | `This contract is reserved for guild members.` | Mechanic explanation | Explains membership, contract, bond or cargo requirements. |
| [ui.js:4759](../src/game/ui.js#L4759) | `missionEligibility` | No | `Active-contract limit reached.` | Mechanic explanation | Explains membership, contract, bond or cargo requirements. |
| [ui.js:4761](../src/game/ui.js#L4761) | `missionEligibility` | No | `You need {credits} for the bond.` | Mechanic explanation | Explains membership, contract, bond or cargo requirements. |
| [ui.js:4765](../src/game/ui.js#L4765) | `missionEligibility` | No | `Free {mass} cargo mass before accepting.` | Mechanic explanation | Explains membership, contract, bond or cargo requirements. |
| [ui.js:4800](../src/game/ui.js#L4800) | `renderMissionListRow.hold` | No | `Needs {mass} · {free} free` | Mechanic explanation | Explains membership, contract, bond or cargo requirements. |
| [ui.js:4857](../src/game/ui.js#L4857) | `renderMissionDossier` | No | `Launch without trade goods or sealed cargo until the mark is down.` | Mechanic explanation | Spells out an optional bonus condition. |
| [ui.js:4857](../src/game/ui.js#L4857) | `renderMissionDossier` | No | `Keep structural damage at zero after acceptance.` | Mechanic explanation | Spells out an optional bonus condition. |
| [ui.js:4857](../src/game/ui.js#L4857) | `renderMissionDossier` | No | `Deliver within {time} to earn the bonus.` | Mechanic explanation | Spells out an optional bonus condition. |
| [ui.js:4864](../src/game/ui.js#L4864) | `renderMissionDossier` | No | `Talk to Rin first.` | Advice | Directs the player to the tutorial contact first. |
| [ui.js:4866](../src/game/ui.js#L4866) | `renderMissionDossier` | No | `Finish the family prologue to take on contracts and races.` | Mechanic explanation | Explains prologue restrictions or costs of discarding work. |
| [ui.js:4867](../src/game/ui.js#L4867) | `renderMissionDossier` | No | `Discard this contract? The bond stays lost, reserved mission cargo is removed, and guild and faction standing fall.` | Mechanic explanation | Explains prologue restrictions or costs of discarding work. |
| [ui.js:4934](../src/game/ui.js#L4934) | `renderMissions` | No | `Finish the family prologue to take on contracts and races.` | Mechanic explanation | Explains prologue restrictions or costs of discarding work. |
| [ui.js:4934](../src/game/ui.js#L4934) | `renderMissions` | No | `Launch, trade, or return after the board cycles.` | Advice | Suggests actions while waiting for new work. |
| [ui.js:5044](../src/game/ui.js#L5044) | `renderDroneBayRows` | No | `Resume flight to switch to {role}. Drones return automatically.` | Mechanic explanation | Explains automatic recall, loading or the cost in cargo space. |
| [ui.js:5052](../src/game/ui.js#L5052) | `renderDroneStock` | No | `Each drone uses 1 cargo space. Switching roles returns deployed drones and loads the selected type from cargo automatically.` | Mechanic explanation | Explains automatic recall, loading or the cost in cargo space. |
| [ui.js:5061](../src/game/ui.js#L5061) | `renderDroneShipStatus` | No | `Select a role for each bay. Deployed drones return automatically before switching.` | Mechanic explanation | Explains automatic recall, loading or the cost in cargo space. |
| [ui.js:5088](../src/game/ui.js#L5088) | `renderServices` | No | `Hull and ordnance in one go` | Mechanic explanation | Explains what the combined service includes. |
| [ui.js:5198](../src/game/ui.js#L5198) | `outfittingErrorLabel.labels.incompatible-mount` | No | `That module does not fit this mount.` | Mechanic explanation | Explains fitting constraints for the chosen group or hull. |
| [ui.js:5199](../src/game/ui.js#L5199) | `outfittingErrorLabel.labels.too-many-items` | No | `Too many modules in this group.` | Mechanic explanation | Explains fitting constraints for the chosen group or hull. |
| [ui.js:5200](../src/game/ui.js#L5200) | `outfittingErrorLabel.labels.cargo-over-capacity` | No | `Current cargo would exceed the new capacity.` | Mechanic explanation | Explains fitting constraints for the chosen group or hull. |
| [ui.js:5201](../src/game/ui.js#L5201) | `outfittingErrorLabel.labels.duplicate-unique-module` | No | `This utility can only be fitted once.` | Mechanic explanation | Explains fitting constraints for the chosen group or hull. |
| [ui.js:5325](../src/game/ui.js#L5325) | `installSelectedOutfittingItem` | No | `{name} installed. Removed hardware was returned to your locker.` | Mechanic explanation | Explains where replaced or removed gear goes. |
| [ui.js:5473](../src/game/ui.js#L5473) | `renderOutfitting` | No | `This group can fire continuously.` | Mechanic explanation | Explains sustained fire and the assumptions behind the estimate. |
| [ui.js:5473](../src/game/ui.js#L5473) | `renderOutfitting` | No | `About {seconds}s of continuous group fire.` | Mechanic explanation | Explains sustained fire and the assumptions behind the estimate. |
| [ui.js:5473](../src/game/ui.js#L5473) | `renderOutfitting` | No | `From full energy, with shields idle and missile defence inactive.` | Mechanic explanation | Explains sustained fire and the assumptions behind the estimate. |
| [ui.js:5484](../src/game/ui.js#L5484) | `renderOutfitting` | No | `{name} returns to your locker.` | Mechanic explanation | Explains where replaced or removed gear goes. |
| [ui.js:5515](../src/game/ui.js#L5515) | `renderOutfitting` | No | `Tap the weapon name to cycle populated groups and Fire all. Fire all uses every forward gun; missiles and automatic turrets stay separate. In Outfitting, open a gun’s details to assign A or B. Try beams in A and your other weapon in B to control energy use.` | Advice | Help text names several controls and recommends a specific grouping strategy. |
| [ui.js:5579](../src/game/ui.js#L5579) | `renderShipCard.blockedMessage` | No | `{faction} standing {value} required` | Mechanic explanation | A standing threshold controls access to the hull. |
| [ui.js:5602](../src/game/ui.js#L5602) | `renderShipCard` | No | `Allow {low}–{high} for fittings.` | Advice | Suggests setting aside money for equipment. |
| [ui.js:5604](../src/game/ui.js#L5604) | `renderShipCard` | No | `Handling falls up to 24% as the cargo hold fills.` | Mechanic explanation | Quantifies the handling penalty for cargo. |
| [ui.js:5718](../src/game/ui.js#L5718) | `renderGuilds` | No | `This port relays contracts but does not register new members.` | Mechanic explanation | Explains why registration is unavailable at a relay. |
| [ui.js:5736](../src/game/ui.js#L5736) | `renderBountyRegistry` | No | `No confirmed kills. The board remembers the names you clear.` | Mechanic explanation | Describes the board’s record of kills. |
| [ui.js:6222](../src/game/ui.js#L6222) | `updateDroneTelemetry` | No | `Inbound cargo reserves hold space until delivery.` | Mechanic explanation | Explains reservation of hold space by inbound ore. |
| [ui.js:6333](../src/game/ui.js#L6333) | `updateWeaponButtons` | No | `Prize — close in to board` | Advice | Tells the pilot how to board a prize. |
| [ui.js:7428](../src/game/ui.js#L7428) | `showMap` | No | `Select Vesper on the navigation map.` | Advice | Names the tutorial destination and map. |
| [ui.js:7458](../src/game/ui.js#L7458) | `showMap` | No | `Only contacts inside sensor range appear here.` | Mechanic explanation | Explains a sensor-range filter or drive inhibition. |
| [ui.js:7479](../src/game/ui.js#L7479) | `showMap` | No | `HYPERDRIVE LOCKED — {threat}.` | Mechanic explanation | Explains a sensor-range filter or drive inhibition. |
| [ui.js:7572](../src/game/ui.js#L7572) | `renderShipWeaponControls.launchers` | No | `SELECTED RACK ONLY` | Mechanic explanation | Explains which launcher fires. |
| [ui.js:7594](../src/game/ui.js#L7594) | `showShipMenu.missionRows.where` | No | `HUNT NEAR {name}` | Advice | Gives the mission monitor’s next navigation or collection action. |
| [ui.js:7597](../src/game/ui.js#L7597) | `showShipMenu.missionRows.where` | No | `RETURN TO {name}` | Advice | Gives the mission monitor’s next navigation or collection action. |
| [ui.js:7598](../src/game/ui.js#L7598) | `showShipMenu.missionRows.where` | No | `MINE {name}` | Advice | Gives the mission monitor’s next navigation or collection action. |
| [ui.js:7601](../src/game/ui.js#L7601) | `showShipMenu.missionRows.where` | No | `RETURN TO {name}` | Advice | Gives the mission monitor’s next navigation or collection action. |
| [ui.js:7602](../src/game/ui.js#L7602) | `showShipMenu.missionRows.where` | No | `SALVAGE {name}` | Advice | Gives the mission monitor’s next navigation or collection action. |
| [ui.js:7603](../src/game/ui.js#L7603) | `showShipMenu.missionRows.where` | No | `FLY TO {name}` | Advice | Gives the mission monitor’s next navigation or collection action. |
| [ui.js:7654](../src/game/ui.js#L7654) | `showShipMenu.standoffBanner.terms` | No | `They take the cargo and leave. Fight and they open fire.` | Mechanic explanation | Predicts both outcomes of a pirate ultimatum. |
| [ui.js:7656](../src/game/ui.js#L7656) | `showShipMenu.standoffBanner.terms` | No | `They take the toll and leave. Fight and they open fire.` | Mechanic explanation | Predicts both outcomes of a pirate ultimatum. |
| [ui.js:7657](../src/game/ui.js#L7657) | `showShipMenu.standoffBanner.terms` | No | `Credit short by {credits}. Jettison cargo or fight.` | Advice | Lists the remaining actions if payment is impossible. |
| [ui.js:7682](../src/game/ui.js#L7682) | `showShipMenu.journalPanel` | No | `SHIP + EQUIPMENT · HALF CASH · NO CARGO` | Mechanic explanation | Summarises the combat-value formula in the journal. |
| [ui.js:7742](../src/game/ui.js#L7742) | `controllerBindingMarkup` | No | `Changes save automatically for every career.` | Mechanic explanation | Explains persistence of settings across careers. |
| [ui.js:7796](../src/game/ui.js#L7796) | `settingsSections` | No | `Easy mode · 50% damage taken` | Mechanic explanation | Quantifies the difficulty modifier. |

### acheronReach.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [acheronReach.js:72](../src/game/acheronReach.js#L72) | `lale-fras.lines.0` | Yes | `We buy drive spares and sell reclaimed metal. Unity takes steel by the hold. Approach Breaker’s Arc over the broken rib and the tow has room to swing.` | Advice | Bar contact suggests an approach or explains how to recover a route. |
| [acheronReach.js:73](../src/game/acheronReach.js#L73) | `mira-bas.lines.0` | Yes | `A test pod went missing at the far end of the Dead Straight. Read its two stored bearings and you can follow the old Morrow flight.` | Advice | Bar contact suggests an approach or explains how to recover a route. |
| [acheronReach.js:74](../src/game/acheronReach.js#L74) | `nis-kern.lines.0` | Yes | `Water comes from Braidwater. We ship Protein out. Unmoored feeds a carrier full of families and buys whatever our tanks can grow.` | Advice | Bar contact identifies an import opportunity or handoff point. |
| [acheronReach.js:75](../src/game/acheronReach.js#L75) | `ari-tovin.lines.0` | Yes | `The old flight deck takes passengers. Habitation crews collect parts and provisions at the cargo collar. Verdant is our nearest food supplier.` | Advice | Bar contact identifies an import opportunity or handoff point. |
| [acheronReach.js:66](../src/game/acheronReach.js#L66) | `fixes.7` | No | `Scan the detached module beside the last range gate. Its two stored reference fixes resolve a bearing for Morrow.` | Advice | The location description tells the pilot which route evidence to scan or compare. |

### arenaBattle.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [arenaBattle.js:68](../src/game/arenaBattle.js#L68) | `decide.line.showObjectiveBanner` | No | `No equipment reward this level.` | Mechanic explanation | Explains the loss of the level reward. |
| [arenaBattle.js:71](../src/game/arenaBattle.js#L71) | `decide.logObjective.1` | No † | `Objective failed. No equipment reward.` | Mechanic explanation | Explains the loss of the level reward. |
| [arenaBattle.js:101](../src/game/arenaBattle.js#L101) | `objectiveTick.logObjective.0` | No † | `Carrier down. Destroy the launched fighters.` | Advice | Directs cleanup of launched fighters. |
| [arenaBattle.js:101](../src/game/arenaBattle.js#L101) | `objectiveTick` | No | `Clear fighters` | Advice | Condensed objective in the combat log. |
| [arenaBattle.js:131](../src/game/arenaBattle.js#L131) | `objectiveTick.logObjective.1` | No † | `Njord jumps in {seconds} s.` | Mechanic explanation | Gives the time remaining to stop the escape. |
| [arenaBattle.js:643](../src/game/arenaBattle.js#L643) | `opening` | No | `DEFEND NJORD` | Advice | Condensed objective in the combat log. |
| [arenaBattle.js:643](../src/game/arenaBattle.js#L643) | `opening` | No | `STOP NJORD` | Advice | Condensed objective in the combat log. |
| [arenaBattle.js:643](../src/game/arenaBattle.js#L643) | `opening` | No | `DESTROY TARGET` | Advice | Condensed objective in the combat log. |
| [arenaBattle.js:690](../src/game/arenaBattle.js#L690) | `tickBattle` | No | `DEFEND NJORD` | Advice | Condensed objective in the combat log. |
| [arenaBattle.js:690](../src/game/arenaBattle.js#L690) | `tickBattle` | No | `STOP NJORD` | Advice | Condensed objective in the combat log. |
| [arenaBattle.js:690](../src/game/arenaBattle.js#L690) | `tickBattle` | No | `DESTROY TARGET` | Advice | Condensed objective in the combat log. |

### arenaRun.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [arenaRun.js:84](../src/game/arenaRun.js#L84) | `wave.1.hint` | No | `Novice Balors patrol the lane entrance.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:87](../src/game/arenaRun.js#L87) | `wave.2.hint` | No | `Watch the horizon for Balors and flanking Loki fighters.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:91](../src/game/arenaRun.js#L91) | `wave.3.hint` | No | `Clear the scouts, then duel the four-gun Morrigan.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:95](../src/game/arenaRun.js#L95) | `wave.4.hint` | No † | `Two Loki fighters screen a Red Njord Barrage. Its fire control cannot follow a pilot crossing fast.` | Mechanic explanation | Wave hint explains a vulnerability, objective rule or environmental hazard. |
| [arenaRun.js:97](../src/game/arenaRun.js#L97) | `wave.4.hint` | No | `Destroy Barrage` | Advice | Objective banner names the current combat task. |
| [arenaRun.js:98](../src/game/arenaRun.js#L98) | `wave.5.hint` | No † | `Break through the scouts and destroy the Red Njord among its Balor escorts.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:101](../src/game/arenaRun.js#L101) | `wave.5.hint` | No | `Destroy Red Njord` | Advice | Objective banner names the current combat task. |
| [arenaRun.js:104](../src/game/arenaRun.js#L104) | `wave.6.hint` | No | `An Argo and its escort lead the merchant patrol.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:108](../src/game/arenaRun.js#L108) | `wave.7.hint` | No | `The claims crews call for armed escorts inside the heart tunnel.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:112](../src/game/arenaRun.js#L112) | `wave.8.hint` | No † | `Break through the convoy screen. Destroy the Njord or both engines before it jumps.` | Mechanic explanation | Wave hint explains a vulnerability, objective rule or environmental hazard. |
| [arenaRun.js:115](../src/game/arenaRun.js#L115) | `wave.8.hint` | No | `Stop the Njord` | Advice | Objective banner names the current combat task. |
| [arenaRun.js:116](../src/game/arenaRun.js#L116) | `wave.9.hint` | No | `Intercept the Brigid and its escorts. Its drone hangar supplies repairs.` | Mechanic explanation | Wave hint explains a vulnerability, objective rule or environmental hazard. |
| [arenaRun.js:120](../src/game/arenaRun.js#L120) | `wave.10.hint` | No † | `Red Brigid launches four Balors. Disable its hangars to stop replacements.` | Mechanic explanation | Wave hint explains a vulnerability, objective rule or environmental hazard. |
| [arenaRun.js:123](../src/game/arenaRun.js#L123) | `wave.10.hint` | No | `Destroy carrier` | Advice | Objective banner names the current combat task. |
| [arenaRun.js:126](../src/game/arenaRun.js#L126) | `wave.11.hint` | No | `Intercept the League patrols above Acheron.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:130](../src/game/arenaRun.js#L130) | `wave.12.hint` | No | `A Thor is coming through the vent. The drills alternate: two seconds of warning, four seconds of cutting. Take the galleries or cross on the changeover.` | Mechanic explanation | Wave hint explains a vulnerability, objective rule or environmental hazard. |
| [arenaRun.js:134](../src/game/arenaRun.js#L134) | `wave.13.hint` | No † | `Protect the Njord until it jumps. Intercept the Thor torpedo bombers.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:137](../src/game/arenaRun.js#L137) | `wave.13.hint` | No | `Defend Njord` | Advice | Objective banner names the current combat task. |
| [arenaRun.js:138](../src/game/arenaRun.js#L138) | `wave.14.hint` | No | `Use the battleship wreck for cover when Heimdall charges its lance.` | Advice | Advises using the wreck for cover during the charge. |
| [arenaRun.js:142](../src/game/arenaRun.js#L142) | `wave.15.hint` | No † | `The Skidbladnir fields six Loki fighters. Disable its hangars to prevent replacements.` | Mechanic explanation | Wave hint explains a vulnerability, objective rule or environmental hazard. |
| [arenaRun.js:145](../src/game/arenaRun.js#L145) | `wave.15.hint` | No | `Destroy carrier` | Advice | Objective banner names the current combat task. |
| [arenaRun.js:148](../src/game/arenaRun.js#L148) | `wave.16.hint` | No | `A Mercury ace leads the patrol out of the open stern. Watch above the cranes.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:152](../src/game/arenaRun.js#L152) | `wave.17.hint` | No | `Victoria fighters take turns covering the carrier deck.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:156](../src/game/arenaRun.js#L156) | `wave.18.hint` | No | `Victoria fighters screen the Bellona batteries.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:160](../src/game/arenaRun.js#L160) | `wave.19.hint` | No | `Take the clear eye. Its sensors work at full range, but the Tacita can jam locks there.` | Mechanic explanation | Explains the safe zone and the limits of its protection. |
| [arenaRun.js:164](../src/game/arenaRun.js#L164) | `wave.20.hint` | No | `Break the fleet screen before the heavy ace pair arrives.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:170](../src/game/arenaRun.js#L170) | `wave.21.hint` | No | `The capital picket sends its aces in succession.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:174](../src/game/arenaRun.js#L174) | `wave.22.hint` | No | `Fleet reserves are on station in the belt.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:178](../src/game/arenaRun.js#L178) | `wave.23.hint` | No | `Pairs of aces hold the swept lanes through the Wardline Minefield.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:182](../src/game/arenaRun.js#L182) | `wave.24.hint` | No | `A reserve Mercury escorts the last Artemis ace.` | Advice | Wave briefing previews opposition, positioning or attack priority. |
| [arenaRun.js:186](../src/game/arenaRun.js#L186) | `wave.25.hint` | No † | `Destroy the frigate. More escorts answer as its hull gives way.` | Mechanic explanation | Wave hint explains a vulnerability, objective rule or environmental hazard. |
| [arenaRun.js:189](../src/game/arenaRun.js#L189) | `wave.25.hint` | No | `Destroy frigate` | Advice | Objective banner names the current combat task. |
| [arenaRun.js:210](../src/game/arenaRun.js#L210) | `DECISION_STAGES.0.label` | No | `Choose your starting hull` | Advice | Specifies the next hull or wing upgrade. |
| [arenaRun.js:211](../src/game/arenaRun.js#L211) | `DECISION_STAGES.4.label` | No | `Choose a tier-2 hull` | Advice | Specifies the next hull or wing upgrade. |
| [arenaRun.js:212](../src/game/arenaRun.js#L212) | `DECISION_STAGES.8.label` | No | `Choose your first wingman (Tier 1)` | Advice | Specifies the next hull or wing upgrade. |
| [arenaRun.js:213](../src/game/arenaRun.js#L213) | `DECISION_STAGES.12.label` | No | `Upgrade your first wingman to Tier 2` | Advice | Specifies the next hull or wing upgrade. |
| [arenaRun.js:214](../src/game/arenaRun.js#L214) | `DECISION_STAGES.16.label` | No | `Choose a tier-3 hull` | Advice | Specifies the next hull or wing upgrade. |
| [arenaRun.js:215](../src/game/arenaRun.js#L215) | `DECISION_STAGES.20.label` | No | `Upgrade your first wingman to Tier 3` | Advice | Specifies the next hull or wing upgrade. |
| [arenaRun.js:216](../src/game/arenaRun.js#L216) | `DECISION_STAGES.24.label` | No | `Choose your second wingman (Tier 3)` | Advice | Specifies the next hull or wing upgrade. |

### arenaRunSession.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [arenaRunSession.js:142](../src/game/arenaRunSession.js#L142) | `ArenaRunMethods.arenaRunAction` | No | `That hull cannot take your forward guns. Choose another.` | Advice | Prompts choosing another hull for the current loadout. |
| [arenaRunSession.js:147](../src/game/arenaRunSession.js#L147) | `ArenaRunMethods.arenaRunAction` | No | `Your wing is already at full strength.` | Mechanic explanation | Explains wing size, equipment constraints or recovery timing. |
| [arenaRunSession.js:149](../src/game/arenaRunSession.js#L149) | `ArenaRunMethods.arenaRunAction` | No | `That fitting exceeds the limits or leaves no forward gun.` | Mechanic explanation | Explains wing size, equipment constraints or recovery timing. |
| [arenaRunSession.js:277](../src/game/arenaRunSession.js#L277) | `ArenaRunMethods.powerDownRunWingman.pushEvent` | No | `{name} is disabled for the rest of this level.` | Mechanic explanation | Explains wing size, equipment constraints or recovery timing. |
| [arenaRunSession.js:464](../src/game/arenaRunSession.js#L464) | `ArenaRunMethods.spawnRunShip.pushEvent` | No | `Frigate entering. Lure it into the rocks, then torpedo its rear engines. Select systems on the target monitor.` | Advice | Names the target monitor and prescribes the entire encounter tactic. |

### arenaRunView.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [arenaRunView.js:127](../src/game/arenaRunView.js#L127) | `renderArenaRun.blurb` | No | `Patch up half the hull damage and reload every launcher.` | Mechanic explanation | Explains a reward, skip benefit or energy penalty. |
| [arenaRunView.js:127](../src/game/arenaRunView.js#L127) | `renderArenaRun.blurb` | No | `Reload every launcher to full.` | Mechanic explanation | Explains a reward, skip benefit or energy penalty. |
| [arenaRunView.js:127](../src/game/arenaRunView.js#L127) | `renderArenaRun.blurb` | No | `Top up energy before the next wave.` | Mechanic explanation | Explains a reward, skip benefit or energy penalty. |
| [arenaRunView.js:137](../src/game/arenaRunView.js#L137) | `renderArenaRun` | No | `Repair 50% hull, refill missiles; next round rewards are one rarity higher.` | Mechanic explanation | Explains a reward, skip benefit or energy penalty. |
| [arenaRunView.js:156](../src/game/arenaRunView.js#L156) | `renderArenaRun.readout` | No | `Higher-tier load: up to −{amount}/s.` | Mechanic explanation | Explains a reward, skip benefit or energy penalty. |

### arenaSites.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [arenaSites.js:23](../src/game/arenaSites.js#L23) | `ARENA_SITES.the-veil.tip` | No | `Gas limits radar to 600 and doubles lock time. The beacon marks clear space. Energy fire charges the sheets. Cross the gaps or leave on the hiss.` | Mechanic explanation | Site tip explains a hazard, detection rule or visual warning. |
| [arenaSites.js:25](../src/game/arenaSites.js#L25) | `ARENA_SITES.thunderhead-deck.tip` | No | `The saddle exposes you to the battery. Use either cloud canyon to break sight. Move away from a lightning glow.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:27](../src/game/arenaSites.js#L27) | `ARENA_SITES.verge-lanes.tip` | No | `Open space. Nothing to hide behind; late arrivals swing in on a flank.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:29](../src/game/arenaSites.js#L29) | `ARENA_SITES.wardline-minefield.tip` | No | `Follow the green lamps through the sweep. Red lamps quicken before a mine bursts.` | Mechanic explanation | Site tip explains a hazard, detection rule or visual warning. |
| [arenaSites.js:31](../src/game/arenaSites.js#L31) | `ARENA_SITES.acheron-horizon.tip` | No | `Open space facing the black hole. They come out of the glare.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:33](../src/game/arenaSites.js#L33) | `ARENA_SITES.shardbelt-rim.tip` | No | `The edge of the rock. Open space behind you, cover ahead.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:35](../src/game/arenaSites.js#L35) | `ARENA_SITES.shardbelt-heart.tip` | No | `Inside the main bore. They come head-on down the tunnel; late arrivals from behind.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:37](../src/game/arenaSites.js#L37) | `ARENA_SITES.shardbelt-chimney.tip` | No | `Off the chimney mouth, facing the rock. They come around its shoulders; the shaft is your way out.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:39](../src/game/arenaSites.js#L39) | `ARENA_SITES.mourning-center.tip` | No | `A clear pocket among the dead. Contacts appear from behind the wreckage.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:41](../src/game/arenaSites.js#L41) | `ARENA_SITES.mourning-carrier.tip` | No | `The open hangar deck of a dead carrier. They come straight down it.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:43](../src/game/arenaSites.js#L43) | `ARENA_SITES.mourning-battleship.tip` | No | `Beside a broken battleship. They come over and under the hull.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:45](../src/game/arenaSites.js#L45) | `ARENA_SITES.foundry-lanes.tip` | No | `A cleared freight lane between rock walls. A joust down the lane.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:47](../src/game/arenaSites.js#L47) | `ARENA_SITES.crucible.tip` | No | `Follow the amber lamps into the main shaft. The galleries bypass the drill floor.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:49](../src/game/arenaSites.js#L49) | `ARENA_SITES.redwake-belt.tip` | No | `Pirate rock. Contacts use the big rocks for cover.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |
| [arenaSites.js:51](../src/game/arenaSites.js#L51) | `ARENA_SITES.twinlift-drydock.tip` | No | `The floodlights expose ships. Use the plated galleries for cover or lose a pursuer in the dark ribs.` | Mechanic explanation | Site tip explains a hazard, detection rule or visual warning. |
| [arenaSites.js:53](../src/game/arenaSites.js#L53) | `ARENA_SITES.pale-rings.tip` | No | `Above a thin ice ring. They rise through the ice below you.` | Advice | Site tip identifies an approach, cover or a likely enemy position. |

### arenaSweep.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [arenaSweep.js:79](../src/game/arenaSweep.js#L79) | `updateArenaSweep.runRadio.0` | No † | `Range control sweep in {seconds} seconds.` | Mechanic explanation | Announces the sweep timer or its detection effect. |
| [arenaSweep.js:91](../src/game/arenaSweep.js#L91) | `updateArenaSweep` | No | `Range sweep: your position is out.` | Mechanic explanation | Announces the sweep timer or its detection effect. |

### asteroidRoutes.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [asteroidRoutes.js:42](../src/game/asteroidRoutes.js#L42) | `SHARD_RACE_LAYOUTS.shard-gauntlet.description` | No | `Through the long central bore, then a sweeping return around the eastern crater rim.` | Advice | Gives the racing line and sequence of landmarks. |
| [asteroidRoutes.js:46](../src/game/asteroidRoutes.js#L46) | `SHARD_RACE_LAYOUTS.shard-switchback.description` | No | `Cross the mineral gallery, climb over the broken crown and dive through the chimney. Return beneath the western fragments.` | Advice | Gives the racing line and sequence of landmarks. |
| [asteroidRoutes.js:50](../src/game/asteroidRoutes.js#L50) | `SHARD_RACE_LAYOUTS.shard-miners-knife.description` | No | `The full circuit: central bore, western fracture, mineral gallery, crown and chimney, then the deep southern rim.` | Advice | Gives the racing line and sequence of landmarks. |

### bargeLaunchers.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [bargeLaunchers.js:152](../src/game/bargeLaunchers.js#L152) | `updateBargeLaunchers` | No | `BARRAGE LAUNCH — BREAK LOCK` | Advice | Gives an evasion command on launch. |
| [bargeLaunchers.js:167](../src/game/bargeLaunchers.js#L167) | `updateBargeLaunchers` | No | `BARRAGE LOCK · CROSS FAST` | Advice | Reveals the manoeuvre that defeats the tracker. |
| [bargeLaunchers.js:170](../src/game/bargeLaunchers.js#L170) | `updateBargeLaunchers` | No | `BARRAGE LAUNCH — BREAK LOCK` | Advice | Repeats the launch advice on a second code path. |

### careerLoot.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [careerLoot.js:197](../src/game/careerLoot.js#L197) | `updateCombatLoot` | No | `Your cargo hold is full. Sell or jettison cargo to make room.` | Advice | Suggests freeing space or moving away before collection. |
| [careerLoot.js:212](../src/game/careerLoot.js#L212) | `recoverWreckEntry.code` | No | `Career salvage only.` | Mechanic explanation | Explains the mode, timing, range or line-of-sight condition on loot. |
| [careerLoot.js:215](../src/game/careerLoot.js#L215) | `recoverWreckEntry.code` | No | `Move clear before collecting dropped cargo.` | Advice | Suggests freeing space or moving away before collection. |
| [careerLoot.js:216](../src/game/careerLoot.js#L216) | `recoverWreckEntry.code` | No | `Loot is not ready for collection.` | Mechanic explanation | Explains the mode, timing, range or line-of-sight condition on loot. |
| [careerLoot.js:217](../src/game/careerLoot.js#L217) | `recoverWreckEntry.code` | No | `Loot is outside collection range.` | Mechanic explanation | Explains the mode, timing, range or line-of-sight condition on loot. |
| [careerLoot.js:218](../src/game/careerLoot.js#L218) | `recoverWreckEntry.code` | No | `BEAM OBSTRUCTED` | Mechanic explanation | Explains the mode, timing, range or line-of-sight condition on loot. |

### careerMemory.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [careerMemory.js:21](../src/game/careerMemory.js#L21) | `MEMORY_LINES.backup.2` | Yes | `Stay on them. We're with you.` | Advice | Backup patrol advises continued pursuit. |

### data.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [data.js:118](../src/game/data.js#L118) | `COMMODITIES.gold.flavor` | No | `Assayed, compact, and loud enough to attract pirates.` | Mechanic explanation | Commodity copy signals piracy risk or manifest restrictions. |
| [data.js:156](../src/game/data.js#L156) | `COMMODITIES.arms.description` | No | `Sealed weapon components. Legal only under licensed manifests.` | Mechanic explanation | Commodity copy signals piracy risk or manifest restrictions. |
| [data.js:157](../src/game/data.js#L157) | `COMMODITIES.arms.flavor` | No | `Manifest-controlled hardware with a second price off the books.` | Mechanic explanation | Commodity copy signals piracy risk or manifest restrictions. |
| [data.js:540](../src/game/data.js#L540) | `EQUIPMENT.engine-mk2.description` | No | `Higher sustained thrust and a cooler afterburn cycle.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:548](../src/game/data.js#L548) | `EQUIPMENT.thrusters-mk2.description` | No | `Reinforced attitude jets with faster spool and recovery.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:556](../src/game/data.js#L556) | `EQUIPMENT.shield-mk2.description` | No | `A larger shield reserve with improved recharge control.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:564](../src/game/data.js#L564) | `EQUIPMENT.armor-mk2.description` | No | `Segmented sacrificial plating around the pressure hull.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:572](../src/game/data.js#L572) | `EQUIPMENT.pulse-mk2.description` | No | `Tighter pulse timing and higher-energy emitter chambers.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:582](../src/game/data.js#L582) | `EQUIPMENT.pdc-cluster.description` | No | `Prioritises incoming missiles. Fires ten-round bursts at your selected hostile within 90 units; weak against shields, effective against exposed hull.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:590](../src/game/data.js#L590) | `EQUIPMENT.ripper-scattergun.description` | No | `Seven-pellet shell cloud for turning fights. Devastating inside their turn circle, useless beyond it.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:598](../src/game/data.js#L598) | `EQUIPMENT.ion-lance.description` | No | `Shield-cracking discharge that jams target guns on every hit. The opener that makes kinetics land harder.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:606](../src/game/data.js#L606) | `EQUIPMENT.sunlance-mortar.description` | No | `Lobbed plasma orbs with splash falloff and clinging burn. Siege ordnance for camps, freighters, and patience.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:614](../src/game/data.js#L614) | `EQUIPMENT.radar-mk2.description` | No | `Improves target acquisition, scan range, and threat classification.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:632](../src/game/data.js#L632) | `EQUIPMENT.salvage-mk2.description` | No | `Optimizes weapon impact on wreckage and extends recovery range for disabled drones.` | Mechanic explanation | Equipment copy explains a performance change or interaction. |
| [data.js:661](../src/game/data.js#L661) | `SHIPS.wayfarer.description` | No | `A modest multipurpose ship with enough hardpoints and utility gear to attempt every frontier career.` | Advice | Hull description suggests a role or explains a trade-off. |
| [data.js:685](../src/game/data.js#L685) | `SHIPS.vanguard.description` | No | `Three heavy launcher racks and defensive turrets support sustained attack runs. Strong armor, slow pursuit and a large turning circle.` | Advice | Hull description suggests a role or explains a trade-off. |
| [data.js:723](../src/game/data.js#L723) | `SHIPS.mule.description` | No | `An armored transport with a substantial hold, three drives and two defensive PDC positions. Less cargo and industry capacity than Atlas.` | Advice | Hull description suggests a role or explains a trade-off. |
| [data.js:812](../src/game/data.js#L812) | `SHIPS.atlas.description` | No | `Four drone bays, four defensive turrets and a vast hold support mining and bulk freight. Slow acceleration makes route planning and escorts valuable.` | Advice | Hull description suggests a role or explains a trade-off. |
| [data.js:833](../src/game/data.js#L833) | `SHIPS.blade.description` | No | `Heavy forward guns and three defensive turret positions. Strong sustained pressure, limited cargo and less agility than an interceptor.` | Advice | Hull description suggests a role or explains a trade-off. |

### equipmentCatalog.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [equipmentCatalog.js:62](../src/game/equipmentCatalog.js#L62) | `NAMED_EQUIPMENT.pulse-cannon.trait` | No | `Every fourth bolt strikes for double damage.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:63](../src/game/equipmentCatalog.js#L63) | `NAMED_EQUIPMENT.beam-emitter.trait` | No | `Each hit returns half of its energy.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:64](../src/game/equipmentCatalog.js#L64) | `NAMED_EQUIPMENT.gauss-cannon.trait` | No | `Slugs pass through the first ship they hit.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:65](../src/game/equipmentCatalog.js#L65) | `NAMED_EQUIPMENT.ripper.trait` | No | `Fires nine pellets instead of seven.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:66](../src/game/equipmentCatalog.js#L66) | `NAMED_EQUIPMENT.ion-blaster.trait` | No | `Weapon jamming lasts twice as long.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:67](../src/game/equipmentCatalog.js#L67) | `NAMED_EQUIPMENT.mortar.trait` | No | `A 60% wider blast that hits 30% harder.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:68](../src/game/equipmentCatalog.js#L68) | `NAMED_EQUIPMENT.seeker-launcher.trait` | No | `30% longer lock range and sharper tracking.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:69](../src/game/equipmentCatalog.js#L69) | `NAMED_EQUIPMENT.torpedo-launcher.trait` | No | `A 50% wider warhead blast.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:70](../src/game/equipmentCatalog.js#L70) | `NAMED_EQUIPMENT.shield-mk2.trait` | No | `Also regenerates shields 25% faster.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:71](../src/game/equipmentCatalog.js#L71) | `NAMED_EQUIPMENT.armor-mk2.trait` | No | `Also adds 30 shield capacity.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:72](../src/game/equipmentCatalog.js#L72) | `NAMED_EQUIPMENT.sustained-reactor.trait` | No | `Also stores 20% more energy.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:73](../src/game/equipmentCatalog.js#L73) | `NAMED_EQUIPMENT.engine-mk2.trait` | No | `Boost costs 30% less energy.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |
| [equipmentCatalog.js:74](../src/game/equipmentCatalog.js#L74) | `NAMED_EQUIPMENT.thrusters-mk2.trait` | No | `Also adds 10% top speed.` | Mechanic explanation | Named trait specifies a change to equipment behaviour. |

### equipmentInventory.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [equipmentInventory.js:156](../src/game/equipmentInventory.js#L156) | `equipmentSaleEligibility.code` | No | `Bundled equipment has no separate resale value.` | Mechanic explanation | Explains resale, automatic recall or fitting requirements. |
| [equipmentInventory.js:159](../src/game/equipmentInventory.js#L159) | `equipmentSaleEligibility.code` | No | `Install another ammo-free weapon before selling this laser.` | Advice | Gives a prerequisite for a sale, transfer or refit. |
| [equipmentInventory.js:167](../src/game/equipmentInventory.js#L167) | `equipmentAction.code` | No | `Dock at a station to change equipment.` | Advice | Gives a prerequisite for a sale, transfer or refit. |
| [equipmentInventory.js:190](../src/game/equipmentInventory.js#L190) | `equipmentAction.code` | No | `Drones are returning automatically.` | Mechanic explanation | Explains resale, automatic recall or fitting requirements. |
| [equipmentInventory.js:196](../src/game/equipmentInventory.js#L196) | `equipmentAction.code` | No | `Drones are returning automatically.` | Mechanic explanation | Explains resale, automatic recall or fitting requirements. |
| [equipmentInventory.js:208](../src/game/equipmentInventory.js#L208) | `equipmentAction.code` | No | `This equipment does not fit this mount.` | Mechanic explanation | Explains resale, automatic recall or fitting requirements. |
| [equipmentInventory.js:218](../src/game/equipmentInventory.js#L218) | `equipmentAction.code` | No | `Remove the item before transferring it.` | Advice | Gives a prerequisite for a sale, transfer or refit. |
| [equipmentInventory.js:220](../src/game/equipmentInventory.js#L220) | `equipmentAction.code` | No | `Remove the item before selling it.` | Advice | Gives a prerequisite for a sale, transfer or refit. |

### equipmentUi.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [equipmentUi.js:96](../src/game/equipmentUi.js#L96) | `renderEquipmentInventory.shipAfter` | No | `This ship has no compatible mount.` | Mechanic explanation | Explains compatibility, recall, energy, replacement or resale. |
| [equipmentUi.js:105](../src/game/equipmentUi.js#L105) | `renderEquipmentInventory` | No | `Drones are returning automatically.` | Mechanic explanation | Explains compatibility, recall, energy, replacement or resale. |
| [equipmentUi.js:123](../src/game/equipmentUi.js#L123) | `renderEquipmentInventory` | No | `Higher-tier load: up to −{amount}/s.` | Mechanic explanation | Explains compatibility, recall, energy, replacement or resale. |
| [equipmentUi.js:125](../src/game/equipmentUi.js#L125) | `renderEquipmentInventory` | No | `Fly over dropped loot to collect it.` | Advice | Gives a collection or scan instruction inside inventory. |
| [equipmentUi.js:129](../src/game/equipmentUi.js#L129) | `renderEquipmentInventory` | No | `Replaces {item}. The old item stays in station storage.` | Mechanic explanation | Explains compatibility, recall, energy, replacement or resale. |
| [equipmentUi.js:138](../src/game/equipmentUi.js#L138) | `renderEquipmentInventory` | No | `Replaces {item}. The old drone stays in cargo.` | Mechanic explanation | Explains compatibility, recall, energy, replacement or resale. |
| [equipmentUi.js:138](../src/game/equipmentUi.js#L138) | `renderEquipmentInventory` | No | `Replaces {item}. The old item stays in station storage.` | Mechanic explanation | Explains compatibility, recall, energy, replacement or resale. |
| [equipmentUi.js:139](../src/game/equipmentUi.js#L139) | `renderEquipmentInventory` | No | `This ship has no compatible mount.` | Mechanic explanation | Explains compatibility, recall, energy, replacement or resale. |
| [equipmentUi.js:148](../src/game/equipmentUi.js#L148) | `renderEquipmentInventory` | No | `Bundled — no resale` | Mechanic explanation | Explains compatibility, recall, energy, replacement or resale. |
| [equipmentUi.js:155](../src/game/equipmentUi.js#L155) | `renderEquipmentInventory.list` | No | `Scan this wreck first.` | Advice | Gives a collection or scan instruction inside inventory. |

### exploration.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [exploration.js:127](../src/game/exploration.js#L127) | `ExplorationMethods.onExplorationLoot.1` | No | `Kestrel Nine located · coordinates in the journal.` | Advice | Points to the journal for a wreck target. |

### explorationData.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [explorationData.js:45](../src/game/explorationData.js#L45) | `explorationScript.nodes.log.text.1` | No | `Triangulation complete. You can target the wreck from the ship journal.` | Advice | Points to the journal for a wreck target. |
| [explorationData.js:54](../src/game/explorationData.js#L54) | `explorationJournal.text.1` | No | `Three bearings reveal the final position in deep space.` | Mechanic explanation | Explains how many bearings reveal the wreck. |

### fullscreenUi.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [fullscreenUi.js:127](../src/game/fullscreenUi.js#L127) | `help.note` | No | `Bring your career along — the Home Screen app keeps its own saves.` | Mechanic explanation | Explains separate storage in the installed app. |
| [fullscreenUi.js:127](../src/game/fullscreenUi.js#L127) | `help.note` | No | `Keep a backup of your career and settings.` | Advice | Advises a backup of the career and settings. |

### genericStationPorts.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [genericStationPorts.js:69](../src/game/genericStationPorts.js#L69) | `sela-orr.lines.0` | Yes | `The glass gardens are open to flight crews between shifts. The market pays well for fresh supplies.` | Advice | Local host identifies demand for provisions. |
| [genericStationPorts.js:147](../src/game/genericStationPorts.js#L147) | `ira-venn.lines.0` | Yes | `Take the garden walk while the deck crews turn your ship around. Fresh provisions sell well here.` | Advice | Local host identifies demand for provisions. |
| [genericStationPorts.js:215](../src/game/genericStationPorts.js#L215) | `juno-reed.lines.0` | Yes | `Take the upper promenade if you have an hour. The terrace kitchens are buying fresh provisions.` | Advice | Local host identifies demand for provisions. |

### heliosMarch.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [heliosMarch.js:150](../src/game/heliosMarch.js#L150) | `mara-quill.lines.0` | Yes | `Bulk ships unload here and local crews split the cargo. The machinery shops on Siltbank sell the finished parts. Dovetail pays for them.` | Advice | Bar contact points out a supply route or likely buyers. |
| [heliosMarch.js:155](../src/game/heliosMarch.js#L155) | `elias-neve.lines.0` | Yes | `The liner crews come ashore here. They buy food and luxuries before the shuttles leave for Horizon Drift.` | Advice | Bar contact points out a supply route or likely buyers. |
| [heliosMarch.js:160](../src/game/heliosMarch.js#L160) | `sana-veyr.lines.0` | Yes | `When a liner is late, the Halcyon kitchens still have to feed everyone. Protein and luxuries sell quickly here.` | Advice | Bar contact points out a supply route or likely buyers. |
| [heliosMarch.js:164](../src/game/heliosMarch.js#L164) | `ren-cair.lines.0` | Yes | `Our rescue crews marked two distress relays in the Outer Fork. A close scan of both gives you the bearings for the old Siltbank passage.` | Mechanic explanation | Bar contact specifies both scans needed for a bearing. |
| [heliosMarch.js:220](../src/game/heliosMarch.js#L220) | `description` | No | `An old distress relay holds half of the Kestrel evacuation vector. Scan both cleft relays at close range.` | Advice | The location description tells the pilot which route evidence to scan or compare. |

### heliosMarchModel.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [heliosMarchModel.js:24](../src/game/heliosMarchModel.js#L24) | `MARCH_ROUTES.5.purpose` | No | `Ship dispatch orders and send repair tenders to where freight is consolidated.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [heliosMarchModel.js:26](../src/game/heliosMarchModel.js#L26) | `MARCH_ROUTES.7.purpose` | No | `Ship replacement seals out and return with Electronics and graded feedstock.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [heliosMarchModel.js:28](../src/game/heliosMarchModel.js#L28) | `MARCH_ROUTES.9.purpose` | No | `Send hull titles and samples to escrow. Couriers bring disposition notices back.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [heliosMarchModel.js:29](../src/game/heliosMarchModel.js#L29) | `MARCH_ROUTES.10.purpose` | No | `Get sealed records and manifests onto scheduled freight.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [heliosMarchModel.js:35](../src/game/heliosMarchModel.js#L35) | `MARCH_ROUTES.16.purpose` | No | `The direct one-jump Redwake Belt approach. Useful for urgent freight or bounties, with an exposed arrival.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [heliosMarchModel.js:36](../src/game/heliosMarchModel.js#L36) | `MARCH_ROUTES.17.discovery.action` | No | `Scan the two old distress relays along the cleft to reconstruct the shelter’s missing evacuation vector.` | Advice | Authored discovery action identifies a route solution. Check exposure before editing. |
| [heliosMarchModel.js:40](../src/game/heliosMarchModel.js#L40) | `MARCH_MODEL_SYSTEMS.1.flightSite` | No | `At the Cold Shelf, low-orbit mirrors feed the refrigerated docks below. Fly the rim’s service markers to locate a failed mirror and bring the correct replacement.` | Advice | Site description gives a search, delivery or identification procedure. |
| [heliosMarchModel.js:41](../src/game/heliosMarchModel.js#L41) | `MARCH_MODEL_SYSTEMS.2.flightSite` | No | `Three cargo corridors meet in the Turntable cluster. Container tags, painted on different faces of each load, let pilots track a misplaced module through the transfer.` | Advice | Site description gives a search, delivery or identification procedure. |
| [heliosMarchModel.js:42](../src/game/heliosMarchModel.js#L42) | `MARCH_MODEL_SYSTEMS.3.flightSite` | No | `At the Blind Vault, an outbound Hermod waits to clear the horizon before it can transmit. Carry the sealed records or meet the courier beyond the limb.` | Advice | Site description gives a search, delivery or identification procedure. |
| [heliosMarchModel.js:43](../src/game/heliosMarchModel.js#L43) | `MARCH_MODEL_SYSTEMS.4.flightSite` | No | `The Bastion Break marks the lane over the ring edge. Pick up the convoy at its high marker or look for an overdue escort on the shadow side.` | Advice | Site description gives a search, delivery or identification procedure. |
| [heliosMarchModel.js:44](../src/game/heliosMarchModel.js#L44) | `MARCH_MODEL_SYSTEMS.5.flightSite` | No | `At the Demolition Pocket, cutters store hull plates among the boulders. A recoverable memorial panel has to come out of a stack tilted across the tow line.` | Advice | Site description gives a search, delivery or identification procedure. |
| [heliosMarchModel.js:45](../src/game/heliosMarchModel.js#L45) | `MARCH_MODEL_SYSTEMS.6.flightSite` | No | `Netloft’s workshop spans are anchored at the basin rim. Approaching freighters can scan the exposed reject bins for the suspect seal batch before landing.` | Advice | Site description gives a search, delivery or identification procedure. |
| [heliosMarchModel.js:46](../src/game/heliosMarchModel.js#L46) | `MARCH_MODEL_SYSTEMS.7.flightSite` | No | `The Far Transfer lies above Vela’s limb. Follow the shuttle and liner approaches between overlapping shadows to identify the passenger’s missed connection.` | Advice | Site description gives a search, delivery or identification procedure. |
| [heliosMarchModel.js:47](../src/game/heliosMarchModel.js#L47) | `MARCH_MODEL_SYSTEMS.8.flightSite` | No | `The shelter’s marker gives a safe route around the fragments. For a close rescue, read the two drifting beacons against the near wall before entering the cleft.` | Advice | Site description gives a search, delivery or identification procedure. |

### locations/minefieldSalvage.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [minefieldSalvage.js:17](../src/game/locations/minefieldSalvage.js#L17) | `picketClaim.briefing` | No | `Follow the swept lane to Picket Nine. Select the picket and close to scan its bridge. Shoot the bridge locker, collect the electronics and return them to the issuing port.` | Advice | The salvage desk specifies the approach, target selection, scan and recovery sequence. |

### marketEvents.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [marketEvents.js:137](../src/game/marketEvents.js#L137) | `MARKET_RADIO.strike` | Yes | `Miners walked off shift. Don't count on ore from us.` | Advice | A public warning about supply during a strike. Market news stays intact. |
| [marketEvents.js:143](../src/game/marketEvents.js#L143) | `MARKET_RUMOURS.convoy` | Yes | `A convoy went missing out here. Whoever lost it is paying well now.` | Advice | Market news or bar rumour cues a trade opportunity. Retained by direction. |
| [marketEvents.js:144](../src/game/marketEvents.js#L144) | `MARKET_RUMOURS.strike` | Yes | `Miners out here walked off the job. Ore's going to cost you.` | Advice | Market news or bar rumour cues a trade opportunity. Retained by direction. |
| [marketEvents.js:145](../src/game/marketEvents.js#L145) | `MARKET_RUMOURS.blockade` | Yes | `Pirates have a port bottled up out here. Anyone who gets through names their price.` | Advice | Market news or bar rumour cues a trade opportunity. Retained by direction. |
| [marketEvents.js:146](../src/game/marketEvents.js#L146) | `MARKET_RUMOURS.festival` | Yes | `There's a festival on out here. They'll eat and drink anything you bring.` | Advice | Market news or bar rumour cues a trade opportunity. Retained by direction. |
| [marketEvents.js:147](../src/game/marketEvents.js#L147) | `MARKET_RUMOURS.glut` | Yes | `Somebody's warehouses are overflowing. Cheap cargo, if you find them first.` | Advice | Market news or bar rumour cues a trade opportunity. Retained by direction. |

### meridianCore.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [meridianCore.js:101](../src/game/meridianCore.js#L101) | `ida-tell.lines.0` | Yes | `Come round Tenon on the shadow side. The last frame in the reserve still has its transfer craft. Read the recorder under the engine and you can plot its passage to Acheron.` | Advice | Bar contact gives directions to the route recorder. |
| [meridianCore.js:102](../src/game/meridianCore.js#L102) | `elin-rua.lines.0` | Yes | `The colony makes Medigel. Bring us clean water. The clinic sends chilled pallets through Thalassa and the fleet buys them at Bulwark.` | Advice | Bar contact names suppliers or buyers for the next run. |
| [meridianCore.js:103](../src/game/meridianCore.js#L103) | `ottil-veen.lines.0` | Yes | `Two drums survived at the Ash Index. The pale stripe marks the muster duplicate. The charcoal drum contains the old salvage rolls.` | Advice | Colour clue distinguishes the two records. |
| [meridianCore.js:104](../src/game/meridianCore.js#L104) | `corin-noll.lines.0` | Yes | `Crownlight finishes the lots. Liner crews buy them for Meridian Prime and Horizon Drift. I pay well for fresh provisions before each auction.` | Advice | Bar contact names suppliers or buyers for the next run. |
| [meridianCore.js:93](../src/game/meridianCore.js#L93) | `fixes.6` | No | `Scan the recorder under the open engine cowling to recover the transfer pilot’s Acheron bearing.` | Advice | The location description tells the pilot which route evidence to scan or compare. |

### missions.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [missions.js:378](../src/game/missions.js#L378) | `smuggleOffer.briefing` | No | `{quantity} units of {commodity} that the manifest cannot show. Collect the sealed crate, run dark, and deliver to {station}. A patrol that resolves you seizes the crate and fines you — stay off the cordon.` | Mechanic explanation | Explains the inspection penalty and how to avoid it. |
| [missions.js:451](../src/game/missions.js#L451) | `laneBrief` | No | `Fly from {from} towards {to} under hyperdrive. Report halfway there.` | Advice | Briefing specifies an intercept, identification or route procedure. |
| [missions.js:452](../src/game/missions.js#L452) | `laneBrief` | No | `Take the hyperdrive lane from {from} to {to}. Stop {name} and the other raiders.` | Advice | Briefing specifies an intercept, identification or route procedure. |
| [missions.js:453](../src/game/missions.js#L453) | `laneBrief` | No | `{name} was last seen halfway between {from} and {to}. Take that route under hyperdrive.` | Advice | Briefing specifies an intercept, identification or route procedure. |
| [missions.js:459](../src/game/missions.js#L459) | `formationBrief.lines.0` | No | `Drive off all {count} raiders at {site}, including their leader, {name}.` | Advice | Briefing specifies an intercept, identification or route procedure. |
| [missions.js:460](../src/game/missions.js#L460) | `formationBrief.lines.0` | No | `Sweep {site}. Stop {name} and any other raiders.` | Advice | Briefing specifies an intercept, identification or route procedure. |
| [missions.js:526](../src/game/missions.js#L526) | `missionBriefing` | No | `The Red Talons are staging raids near {gate}. Drive off the whole band, including their leader, {name}.` | Advice | Briefing specifies an intercept, identification or route procedure. |
| [missions.js:531](../src/game/missions.js#L531) | `missionBriefing.story` | No | `Review the route and contract terms before accepting.` | Advice | Generic posting advises a review of terms. |
| [missions.js:537](../src/game/missions.js#L537) | `missionBriefing` | No | `Race the marked course and beat the rival pilots.` | Advice | Gives a racing objective or a warning about pursuit. |
| [missions.js:543](../src/game/missions.js#L543) | `missionBriefing` | No | `Entry is {fee} cr. Payouts by rank: {ranks}.` | Mechanic explanation | Explains entry, payout or podium progression. |
| [missions.js:550](../src/game/missions.js#L550) | `missionBriefing.pilotProfile.note` | No | ` — expect relentless pursuit.` | Advice | Gives a racing objective or a warning about pursuit. |
| [missions.js:553](../src/game/missions.js#L553) | `missionBriefing` | No | `{name} has been positively identified near {station}. Locate the ship, confirm identity, and destroy it. Expect armed resistance{escorts}.{profile}` | Advice | Briefing specifies an intercept, identification or route procedure. |
| [missions.js:561](../src/game/missions.js#L561) | `missionBriefing` | No | `{quantity} units of {commodity} that the manifest cannot show. Collect the sealed crate, run dark, and deliver to {station}. A patrol that resolves you seizes the crate and fines you — stay off the cordon.` | Mechanic explanation | Explains the inspection penalty and how to avoid it. |
| [missions.js:563](../src/game/missions.js#L563) | `missionBriefing` | No | `Cut {quantity} units of ore from {claim} for the assay office at {station}. Keep the rest.` | Mechanic explanation | Describes qualifying cargo, surplus, capacity or settlement rules. |
| [missions.js:567](../src/game/missions.js#L567) | `missionBriefing` | No | `{station} holds the papers on the {claim} in the Shattered Crown. Cut the whole seam — {quantity} units — and deliver it back. No deadline: the claim is yours until it runs dry. Bought ore won't clear the manifest.` | Mechanic explanation | Describes qualifying cargo, surplus, capacity or settlement rules. |
| [missions.js:570](../src/game/missions.js#L570) | `missionBriefing` | No | `Recover {quantity} units of {commodity} from {wreck} in the Mourning Line and bring them back to {station}. Only components cut from that deposit count; market cargo cannot clear the claim.` | Mechanic explanation | Describes qualifying cargo, surplus, capacity or settlement rules. |
| [missions.js:572](../src/game/missions.js#L572) | `missionBriefing` | No | `{quantity} units of {commodity} are sealed and waiting. Deliver them intact to {station}. Cargo mass is reserved on acceptance.` | Mechanic explanation | Describes qualifying cargo, surplus, capacity or settlement rules. |
| [missions.js:574](../src/game/missions.js#L574) | `missionBriefing` | No | `Carry a {cargo} to {station}. The case occupies {mass} cargo mass and the client values punctuality above discretion.` | Mechanic explanation | Describes qualifying cargo, surplus, capacity or settlement rules. |
| [missions.js:575](../src/game/missions.js#L575) | `missionBriefing` | No | `Review the route and contract terms before accepting.` | Advice | Generic posting advises a review of terms. |
| [missions.js:686](../src/game/missions.js#L686) | `syncPatrol.patrol.briefingKey` | No | `Patrol the lane to {site}. Stop {name} from raiding the freighters.` | Advice | Briefing specifies an intercept, identification or route procedure. |
| [missions.js:768](../src/game/missions.js#L768) | `generateMissionOffers.unlockLabel` | No | `Podium in {course} to unlock.` | Mechanic explanation | Explains entry, payout or podium progression. |
| [missions.js:807](../src/game/missions.js#L807) | `generateMissionOffers.briefing` | No | `Entry is {fee} cr. Payouts by rank: {ranks}.` | Mechanic explanation | Explains entry, payout or podium progression. |
| [missions.js:841](../src/game/missions.js#L841) | `generateMissionOffers.briefingKey` | No | `Our recovery tugs need a second way home. Follow the signals near {site} in {system} and bring us a confirmed jump bearing.` | Advice | Briefing specifies an intercept, identification or route procedure. |
| [missions.js:958](../src/game/missions.js#L958) | `generateMissionOffers.briefingKey` | No | `Fly within 600 units of {site} to report on the patrol lane.` | Mechanic explanation | Gives the patrol or scan completion threshold. |
| [missions.js:958](../src/game/missions.js#L958) | `generateMissionOffers.briefingKey` | No | `Scan {site} within sensor range.` | Mechanic explanation | Gives the patrol or scan completion threshold. |
| [missions.js:1013](../src/game/missions.js#L1013) | `generateMissionOffers.full.briefing` | No | `{station} holds the papers on the {claim} in the Shattered Crown. Cut the whole seam — {quantity} units — and deliver it back. No deadline: the claim is yours until it runs dry. Bought ore won't clear the manifest.` | Mechanic explanation | Describes qualifying cargo, surplus, capacity or settlement rules. |
| [missions.js:1083](../src/game/missions.js#L1083) | `generateMissionOffers.briefing` | No | `{quantity} units of {commodity} are sealed and waiting. Deliver them intact to {station}. Cargo mass is reserved on acceptance.` | Mechanic explanation | Describes qualifying cargo, surplus, capacity or settlement rules. |
| [missions.js:1084](../src/game/missions.js#L1084) | `generateMissionOffers.briefing` | No | `Carry a {cargo} to {station}. The case occupies {mass} cargo mass and the client values punctuality above discretion.` | Mechanic explanation | Describes qualifying cargo, surplus, capacity or settlement rules. |
| [missions.js:1142](../src/game/missions.js#L1142) | `generateMissionOffers.recovery.briefing` | No | `Scan and shoot {wreck} in the Mourning Line, collect {quantity} units of {commodity}, then bring them to {station}. Only cargo recovered from this wreck counts; market cargo cannot clear the claim.` | Mechanic explanation | Describes qualifying cargo, surplus, capacity or settlement rules. |
| [missions.js:1142](../src/game/missions.js#L1142) | `generateMissionOffers.recovery.briefing` | No | `Scan the crusher drive spindle in The Crucible. Shoot it to free the machinery, collect your contracted load and return to Coppercut Quarry.` | Advice | Explains how to release and return the contracted salvage. |
| [missions.js:1184](../src/game/missions.js#L1184) | `activateMission.message` | No | `This contract is reserved for guild members.` | Mechanic explanation | Explains eligibility, capacity, deposit or cancellation rules. |
| [missions.js:1193](../src/game/missions.js#L1193) | `activateMission.message` | No | `Mission computer has reached its active-contract limit.` | Mechanic explanation | Explains eligibility, capacity, deposit or cancellation rules. |
| [missions.js:1195](../src/game/missions.js#L1195) | `activateMission.message` | No | `A {credits} credit bond is required.` | Mechanic explanation | Explains eligibility, capacity, deposit or cancellation rules. |
| [missions.js:1223](../src/game/missions.js#L1223) | `activateMission.message` | No | `Free {mass} cargo mass before accepting this contract.` | Mechanic explanation | Explains eligibility, capacity, deposit or cancellation rules. |
| [missions.js:1533](../src/game/missions.js#L1533) | `discardMission.message` | No | `Story contracts cannot be discarded.` | Mechanic explanation | Explains eligibility, capacity, deposit or cancellation rules. |
| [missions.js:1535](../src/game/missions.js#L1535) | `discardMission.message` | No | `Race entries cannot be discarded here.` | Mechanic explanation | Explains eligibility, capacity, deposit or cancellation rules. |
| [missions.js:1540](../src/game/missions.js#L1540) | `discardMission.message` | No | `Contract discarded: {title}. The bond is lost and standing falls.` | Mechanic explanation | Explains eligibility, capacity, deposit or cancellation rules. |
| [missions.js:1588](../src/game/missions.js#L1588) | `joinGuild.message` | No | `Membership requires {credits} credits.` | Mechanic explanation | Explains eligibility, capacity, deposit or cancellation rules. |

### multiplayer/multiplayer.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [multiplayer.js:15](../src/game/multiplayer/multiplayer.js#L15) | `COMMAND_ERRORS.not-enough-pilots` | No | `More pilots are needed to start.` | Mechanic explanation | Explains a lobby, purchase or respawn condition. |
| [multiplayer.js:16](../src/game/multiplayer/multiplayer.js#L16) | `COMMAND_ERRORS.loadouts-not-ready` | No | `Waiting for every pilot to confirm their loadout.` | Mechanic explanation | Explains a lobby, purchase or respawn condition. |
| [multiplayer.js:17](../src/game/multiplayer/multiplayer.js#L17) | `COMMAND_ERRORS.team-full` | No | `That team already has two pilots.` | Mechanic explanation | Explains a lobby, purchase or respawn condition. |
| [multiplayer.js:19](../src/game/multiplayer/multiplayer.js#L19) | `COMMAND_ERRORS.lobby-full` | No | `All four pilot seats are booked.` | Mechanic explanation | Explains a lobby, purchase or respawn condition. |
| [multiplayer.js:21](../src/game/multiplayer/multiplayer.js#L21) | `COMMAND_ERRORS.insufficient-credits` | No | `You need more credits for this upgrade.` | Mechanic explanation | Explains a lobby, purchase or respawn condition. |
| [multiplayer.js:22](../src/game/multiplayer/multiplayer.js#L22) | `COMMAND_ERRORS.shop-closed` | No | `The shop opens after your ship is lost.` | Mechanic explanation | Explains a lobby, purchase or respawn condition. |

### multiplayer/multiplayerView.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [multiplayerView.js:149](../src/game/multiplayer/multiplayerView.js#L149) | `lobby.hint` | No | `Waiting for every pilot to confirm their loadout.` | Mechanic explanation | Explains readiness or the player limit. |
| [multiplayerView.js:150](../src/game/multiplayer/multiplayerView.js#L150) | `lobby.hint` | No | `Two pilots per team are needed to start.` | Mechanic explanation | Explains readiness or the player limit. |
| [multiplayerView.js:234](../src/game/multiplayer/multiplayerView.js#L234) | `shop.title` | No | `Refit before relaunch` | Advice | The shop title recommends changing the loadout between sorties. |
| [multiplayerView.js:291](../src/game/multiplayer/multiplayerView.js#L291) | `home` | No | `Play against bots or with up to three friends on the same Wi-Fi.` | Mechanic explanation | Explains readiness or the player limit. |

### outfitting.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [outfitting.js:59](../src/game/outfitting.js#L59) | `mining-drone.description` | No | `Extracts up to two units per trip.` | Mechanic explanation | Describes a drone or turret’s targeting, range or resource rules. |
| [outfitting.js:59](../src/game/outfitting.js#L59) | `repair-drone.description` | No | `Repairs your ship or friendlies within 200 km.` | Mechanic explanation | Describes a drone or turret’s targeting, range or resource rules. |
| [outfitting.js:59](../src/game/outfitting.js#L59) | `pdc-drone.description` | No | `Intercepts incoming missiles and defends your ship.` | Mechanic explanation | Describes a drone or turret’s targeting, range or resource rules. |
| [outfitting.js:63](../src/game/outfitting.js#L63) | `tracking-turret.description` | No | `Instant supporting fire at your selected hostile within 300 km. Reserves energy for forward guns; the hull limits its firing arc.` | Mechanic explanation | Describes a drone or turret’s targeting, range or resource rules. |
| [outfitting.js:66](../src/game/outfitting.js#L66) | `capacitor-bank.description` | No | `Stores more energy for longer firing bursts.` | Mechanic explanation | Explains the benefit of the fitted module. |
| [outfitting.js:69](../src/game/outfitting.js#L69) | `sustained-reactor.description` | No | `Supports sustained fire without sacrificing the normal capacitor reserve.` | Mechanic explanation | Explains the benefit of the fitted module. |
| [outfitting.js:72](../src/game/outfitting.js#L72) | `recovery-shield.description` | No | `Recovers shields quickly after breaking contact.` | Mechanic explanation | Explains the benefit of the fitted module. |
| [outfitting.js:77](../src/game/outfitting.js#L77) | `beam-emitter.description` | No | `Instant beam pulses make aiming easy. Moderate damage and efficient sustained fire; 350 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [outfitting.js:84](../src/game/outfitting.js#L84) | `pulse-cannon.description` | No | `Normal-speed fire. Shares its lead with pulse, ion and scatterguns. 450 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [outfitting.js:91](../src/game/outfitting.js#L91) | `gauss-cannon.description` | No | `Very fast precision shots bypass 15% of shields. Slow firing; 600 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [outfitting.js:98](../src/game/outfitting.js#L98) | `pdc.description` | No | `Missiles first; shared 2.5 s interception recovery with escort drones. Ten-round bursts at selected hostiles; 15% shield damage. 300 km range against ships and missiles.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [outfitting.js:105](../src/game/outfitting.js#L105) | `ripper.description` | No | `Normal-speed pellet spread deals extra hull damage. Shares the standard lead; 350 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [outfitting.js:112](../src/game/outfitting.js#L112) | `ion-blaster.description` | No | `Normal-speed shots strip shields and briefly halve exposed weapon fire rate and double energy per shot. Shares the standard lead; 400 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [outfitting.js:119](../src/game/outfitting.js#L119) | `mortar.description` | No | `Slow plasma rewards accurate direct hits with high damage and energy efficiency. Small blast; 500 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [outfitting.js:128](../src/game/outfitting.js#L128) | `seeker-launcher.description` | No | `Guided anti-hull seekers deal double damage to exposed hull. One powerful warhead is vulnerable to point defense.` | Mechanic explanation | Identifies guidance or damage restrictions. |
| [outfitting.js:135](../src/game/outfitting.js#L135) | `swarm-launcher.description` | No | `Four fast anti-hull micro-warheads overwhelm point defense. Best fired at close range.` | Advice | Recommends a firing range or when to change ammunition. |
| [outfitting.js:142](../src/game/outfitting.js#L142) | `shield-seeker-launcher.description` | No | `Guided ion warheads deal double shield damage. Swap to anti-hull seekers after shields collapse.` | Advice | Recommends a firing range or when to change ammunition. |
| [outfitting.js:149](../src/game/outfitting.js#L149) | `shield-swarm-launcher.description` | No | `Four fast ion micro-warheads overwhelm point defense and strip shields. Best fired at close range.` | Advice | Recommends a firing range or when to change ammunition. |
| [outfitting.js:156](../src/game/outfitting.js#L156) | `torpedo-launcher.description` | No | `Pierces corvette and capital-ship shields. Locks only onto slow, steady targets such as transports, corvettes and capital ships.` | Mechanic explanation | Identifies guidance or damage restrictions. |
| [outfitting.js:163](../src/game/outfitting.js#L163) | `engine-mk2.description` | No | `Higher speed and acceleration for long passes.` | Mechanic explanation | Explains the benefit of the fitted module. |
| [outfitting.js:170](../src/game/outfitting.js#L170) | `thrusters-mk2.description` | No | `Stronger turning and drift correction.` | Mechanic explanation | Explains the benefit of the fitted module. |
| [outfitting.js:177](../src/game/outfitting.js#L177) | `shield-mk2.description` | No | `Absorbs more damage and recharges at the standard rate.` | Mechanic explanation | Explains the benefit of the fitted module. |
| [outfitting.js:191](../src/game/outfitting.js#L191) | `radar-mk2.description` | No | `A longer baseline sensor array that finds contacts and survey signatures before they find you.` | Mechanic explanation | Explains the benefit of the fitted module. |
| [outfitting.js:198](../src/game/outfitting.js#L198) | `cargo-pods.description` | No | `Armored external pods that add room for a profitable haul without changing the ship’s core hold.` | Mechanic explanation | Explains the benefit of the fitted module. |
| [outfitting.js:205](../src/game/outfitting.js#L205) | `fire-control.description` | No | `Steers gunfire toward the lead diamond, even with aim assistance off. Only the strongest fitted unit counts.` | Mechanic explanation | Explains automatic activation, stacking limits or recovery conditions. |
| [outfitting.js:211](../src/game/outfitting.js#L211) | `countermeasures.description` | No | `Automatically deploys flares when a guided missile closes within 800 km. Each incoming missile within 1,200 km can be diverted. Recharges in 30 seconds.` | Mechanic explanation | Explains automatic activation, stacking limits or recovery conditions. |
| [outfitting.js:220](../src/game/outfitting.js#L220) | `loot-collector.description` | No | `Automatically beams loose cargo and dropped equipment into the hold. Clear line of sight and cargo space required. The strongest fitted collector determines range.` | Mechanic explanation | Explains automatic activation, stacking limits or recovery conditions. |
| [outfitting.js:227](../src/game/outfitting.js#L227) | `salvage-mk2.description` | No | `Optimizes weapon impact on wreckage and extends recovery range for disabled drones.` | Mechanic explanation | Explains automatic activation, stacking limits or recovery conditions. |
| [outfitting.js:234](../src/game/outfitting.js#L234) | `description` | No | `A heavy anti-fighter cannon recovered from a frigate. Capital range and impact, but 40 energy per shot and heavy machinery demand a substantial power system.` | Mechanic explanation | Explains the energy demands of recovered equipment. |
| [outfitting.js:235](../src/game/outfitting.js#L235) | `description` | No | `A recovered heavy rail barrel. Long range and high impact, with the cruiser’s seven-second reload; each shot consumes a large share of a small ship’s capacitor.` | Mechanic explanation | Explains the energy demands of recovered equipment. |
| [outfitting.js:236](../src/game/outfitting.js#L236) | `description` | No | `Adds 150 shield capacity and increases regeneration demand. Heavy equipment competes with guns for reactor energy.` | Mechanic explanation | Explains the energy demands of recovered equipment. |

### paleSurvey.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [paleSurvey.js:67](../src/game/paleSurvey.js#L67) | `oss-perrin.lines.0` | Yes | `Full tanks leave our high couplings for Handshake Pier. Buy water at Whitewater if you can find a tanker slot. The empties come back with pump spares.` | Advice | Bar contact recommends a purchase or combined load. |
| [paleSurvey.js:68](../src/game/paleSurvey.js#L68) | `rae-gonto.lines.0` | Yes | `One range clock came loose. Its log and the two timing buoys still agree on a Longwatch bearing. All three are on the sky side of Vernier.` | Advice | Bar contact identifies the route clues to find or scan. |
| [paleSurvey.js:69](../src/game/paleSurvey.js#L69) | `mei-val.lines.0` | Yes | `One sampler drifted clear of the Petrel ice. Scan its recorder on the outside of the plume. It came in on an unlisted bearing from Torchline.` | Advice | Bar contact identifies the route clues to find or scan. |
| [paleSurvey.js:70](../src/game/paleSurvey.js#L70) | `jules-kell.lines.0` | Yes | `Our receivers need new Electronics. Bring provisions on the same run. We keep the outer boom quiet when a courier comes in.` | Advice | Bar contact recommends a purchase or combined load. |
| [paleSurvey.js:49](../src/game/paleSurvey.js#L49) | `fixes.0` | No | `Follow three forecast sensors along the diagonal shadow crossing. Tankers stay above the survey line.` | Advice | Names the markers to follow. |
| [paleSurvey.js:54](../src/game/paleSurvey.js#L54) | `fixes.5` | No | `A silent research beacon marks the clear eye. Dust lanes hide smugglers. Charged filaments drain shields.` | Mechanic explanation | Explains environmental danger or navigation cues. |
| [paleSurvey.js:55](../src/game/paleSurvey.js#L55) | `fixes.6` | No | `Two timing buoys bracket a failed reference clock. Scan all three to reconstruct the Longwatch transfer bearing.` | Advice | The location description tells the pilot which route evidence to scan or compare. |
| [paleSurvey.js:56](../src/game/paleSurvey.js#L56) | `fixes.7` | No | `Read the first fixed timing reference. The second buoy and loose clock are on the same baseline.` | Advice | The location description tells the pilot which route evidence to scan or compare. |
| [paleSurvey.js:57](../src/game/paleSurvey.js#L57) | `fixes.8` | No | `Read the second reference time near the far end of the Vernier baseline.` | Advice | The location description tells the pilot which route evidence to scan or compare. |
| [paleSurvey.js:58](../src/game/paleSurvey.js#L58) | `fixes.9` | No | `The backup log records the missing phase difference. Compare it with both range buoys.` | Advice | The location description tells the pilot which route evidence to scan or compare. |
| [paleSurvey.js:62](../src/game/paleSurvey.js#L62) | `fixes.13` | No | `Scan the detached sampler for its previous flight log and the natural opening toward Torchline.` | Advice | The location description tells the pilot which route evidence to scan or compare. |

### passageDiscovery.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [passageDiscovery.js:48](../src/game/passageDiscovery.js#L48) | `rumourLines.helios-verge--keelward.0` | Yes | `My sister towed scrap out of Mourning Line. Swore she heard a Keelward tug on the short band.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:49](../src/game/passageDiscovery.js#L49) | `rumourLines.helios-verge--keelward.1` | Yes | `Listen at the edge of Mourning Line sometime. Those dead ships still get an answer from somewhere.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:52](../src/game/passageDiscovery.js#L52) | `rumourLines.siltbank--kestrel-gap.0` | Yes | `Both relays in the Kestrel cleft still answer roll call. My gran used to run evacuees through there.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:53](../src/game/passageDiscovery.js#L53) | `rumourLines.siltbank--kestrel-gap.1` | Yes | `The shelter lost its charts in the evacuation. The old distress sets along the cleft are still bolted down, though.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:56](../src/game/passageDiscovery.js#L56) | `rumourLines.dovetail--argent.0` | Yes | `A tug rolled a foundry tender over in Demolition Pocket. Its recorder light was still on.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:57](../src/game/passageDiscovery.js#L57) | `rumourLines.dovetail--argent.1` | Yes | `The foundry crews got to Argent before the pay boat did. Ask what they left in Demolition Pocket.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:60](../src/game/passageDiscovery.js#L60) | `rumourLines.keelworks--acheron.0` | Yes | `That transfer boat at Tenon Reserve made the Acheron run. Nobody ever stripped its flight recorder.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:61](../src/game/passageDiscovery.js#L61) | `rumourLines.keelworks--acheron.1` | Yes | `Look under the open cowling at Tenon. The ferry pilot kept a record of every crossing.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:64](../src/game/passageDiscovery.js#L64) | `rumourLines.harrowbank--morrow.0` | Yes | `They swept Dead Straight after the trials. Funny how nobody went past the last gate to look for the pod.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:65](../src/game/passageDiscovery.js#L65) | `rumourLines.harrowbank--morrow.1` | Yes | `I worked the far gate at Dead Straight. That last test boat came back from the Morrow side a pod short.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:68](../src/game/passageDiscovery.js#L68) | `rumourLines.sidereal--longwatch.0` | Yes | `My watch lost a minute at Vernier Range. The two buoys kept perfect time with each other.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:69](../src/game/passageDiscovery.js#L69) | `rumourLines.sidereal--longwatch.1` | Yes | `The clock that slipped its mooring at Vernier used to set the Longwatch ferries straight.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:72](../src/game/passageDiscovery.js#L72) | `rumourLines.triskel--torchline.0` | Yes | `A sampler broke loose in the Petrel Plumes. Last time it drifted off, a Torchline tanker brought it home.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:73](../src/game/passageDiscovery.js#L73) | `rumourLines.triskel--torchline.1` | Yes | `Listen outside the ice at Petrel. That ticking is a buoy calling for the crew that dropped it.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:76](../src/game/passageDiscovery.js#L76) | `rumourLines.ember-drift--hushstep.0` | Yes | `We lost the repair crew behind Anchor. By supper they were buying rounds in Ember Drift.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:77](../src/game/passageDiscovery.js#L77) | `rumourLines.ember-drift--hushstep.1` | Yes | `Deadwater crews never lit their way home. They left a marker where Anchor blocks the light.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:80](../src/game/passageDiscovery.js#L80) | `rumourLines.ironlock--watchfire.0` | Yes | `The relief shuttle came through Truce Gap flying light. Its distress pod is still out past neutral space.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |
| [passageDiscovery.js:81](../src/game/passageDiscovery.js#L81) | `rumourLines.ironlock--watchfire.1` | Yes | `A Watchfire pilot got medicine through Truce Gap in one shift. Her spare log went out with the pod.` | Advice | A bar rumour points to route evidence. Compare indirect clues with explicit directions. |

### pilots.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [pilots.js:421](../src/game/pilots.js#L421) | `PILOT_LINES.steady.greet.1` | Yes | `Lanes look clear. Watch your six.` | Advice | Passing pilot volunteers a general lookout warning. |

### racing.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [racing.js:154](../src/game/racing.js#L154) | `RACE_COURSES.mourning-run.briefing` | No | `Descend into the carrier hangar, pass the torn bow and skim the nearby frigate. Follow the carrier flank and drive before turning through its break debris.` | Advice | The race description gives a turn-by-turn route. |
| [racing.js:182](../src/game/racing.js#L182) | `RACE_COURSES.mourning-breach.briefing` | No | `Cross the battleship’s forward fracture, descend into its spine and leave through the aft break. Stay close around the drive and keel, then finish through the bow debris cloud.` | Advice | The race description gives a turn-by-turn route. |
| [racing.js:210](../src/game/racing.js#L210) | `RACE_COURSES.mourning-relict-gauntlet.briefing` | No | `Follow the carrier fracture, escort wrecks and the broadside cruiser’s interior. Cross the port debris cloud, skim the battleship’s broken hull and weave past two more frigates before the final cruiser break.` | Advice | The race description gives a turn-by-turn route. |
| [racing.js:1129](../src/game/racing.js#L1129) | `raceBriefingLine` | No | `Race the marked course and beat the rival pilots.` | Advice | Gives the win condition on the race card. |

### redwakeExpanse.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [redwakeExpanse.js:72](../src/game/redwakeExpanse.js#L72) | `vitti-dall.lines.0` | Yes | `Go down the deep cut to see both scales. We sell ore straight off the upper deck. The furnaces at Ember Quarry buy raw loads.` | Advice | Bar contact points to a trade or hidden passage. |
| [redwakeExpanse.js:73](../src/game/redwakeExpanse.js#L73) | `lis-aru.lines.0` | Yes | `A released shuttle left a distress pod just past the neutral marker. Its pilot flew relief into Watchfire. The backup recorder still holds the route.` | Advice | Bar contact points to a trade or hidden passage. |
| [redwakeExpanse.js:74](../src/game/redwakeExpanse.js#L74) | `orin-mae.lines.0` | Yes | `Follow Deadwater on the far side of Anchor. The old passive marker carries our return from Ember Drift. Leave the lit approach to the tug.` | Advice | Bar contact points to a trade or hidden passage. |
| [redwakeExpanse.js:63](../src/game/redwakeExpanse.js#L63) | `fixes.6` | No | `Follow the service markers above the dark break in the rings. Tankers pass from warm sun into shadow on the way to storage.` | Advice | Names the markers to follow. |
| [redwakeExpanse.js:66](../src/game/redwakeExpanse.js#L66) | `fixes.9` | No | `Scan the relief pilot’s abandoned pod to read the return bearing for Watchfire.` | Advice | The location description tells the pilot which route evidence to scan or compare. |
| [redwakeExpanse.js:69](../src/game/redwakeExpanse.js#L69) | `fixes.12` | No | `Scan the old passive marker in Anchor’s shadow. Its maintenance log holds a quiet bearing to Ember Drift.` | Advice | The location description tells the pilot which route evidence to scan or compare. |

### sectorLocations.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [sectorLocations.js:150](../src/game/sectorLocations.js#L150) | `description` | No | `Picket hulks mark the Concord–League front of the last war. Green lamps mark the last sweep. Loose mines drift across the bend and the spur to Picket Nine.` | Mechanic explanation | Explains environmental danger or navigation cues. |
| [sectorLocations.js:156](../src/game/sectorLocations.js#L156) | `description` | No | `The recorder locker sits beneath the broken bridge of Picket Nine.` | Advice | Points to the hidden recorder. |
| [sectorLocations.js:164](../src/game/sectorLocations.js#L164) | `description` | No | `Below High Draw, raiders hide in the anvil clouds over Bellows. Charged cloud banks disrupt radar before a lightning strike.` | Mechanic explanation | Explains environmental danger or navigation cues. |

### sectorModel.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [sectorModel.js:15](../src/game/sectorModel.js#L15) | `MODEL_ROUTES.5.purpose` | No | `Ship dispatch orders and send repair tenders to where freight is consolidated.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [sectorModel.js:17](../src/game/sectorModel.js#L17) | `MODEL_ROUTES.7.purpose` | No | `Ship replacement seals out and return with Electronics and graded feedstock.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [sectorModel.js:19](../src/game/sectorModel.js#L19) | `MODEL_ROUTES.9.purpose` | No | `Send hull titles and samples to escrow. Couriers bring disposition notices back.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [sectorModel.js:20](../src/game/sectorModel.js#L20) | `MODEL_ROUTES.10.purpose` | No | `Get sealed records and manifests onto scheduled freight.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [sectorModel.js:77](../src/game/sectorModel.js#L77) | `MODEL_ROUTES.67.purpose` | No | `The neutral heavy-tow and freight lane to Unity. Carry frames and scrap out and return with parts.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [sectorModel.js:82](../src/game/sectorModel.js#L82) | `MODEL_ROUTES.72.purpose` | No | `The direct one-jump Redwake Belt approach. Useful for urgent freight or bounties, with an exposed arrival.` | Advice | Route copy recommends freight, a return load or a shortcut. |
| [sectorModel.js:86](../src/game/sectorModel.js#L86) | `MODEL_ROUTES.76.discovery.action` | No | `After the prologue gate reopens, lock Mourning Line and scan it from the edge of the wreck field.` | Advice | Authored discovery action identifies a route solution. Check exposure before editing. |
| [sectorModel.js:87](../src/game/sectorModel.js#L87) | `MODEL_ROUTES.77.discovery.action` | No | `Scan the two old distress relays along the cleft to reconstruct the shelter’s missing evacuation vector.` | Advice | Authored discovery action identifies a route solution. Check exposure before editing. |
| [sectorModel.js:88](../src/game/sectorModel.js#L88) | `MODEL_ROUTES.78.discovery.action` | No | `Scan the flight recorder of an old foundry tender as a tug rotates its salvaged framework clear.` | Advice | Authored discovery action identifies a route solution. Check exposure before editing. |
| [sectorModel.js:89](../src/game/sectorModel.js#L89) | `MODEL_ROUTES.79.discovery.action` | No | `Read the test recorder from a decommissioned transfer craft beside the parked refit fleet.` | Advice | Authored discovery action identifies a route solution. Check exposure before editing. |
| [sectorModel.js:90](../src/game/sectorModel.js#L90) | `MODEL_ROUTES.80.discovery.action` | No | `Recover the lost instrument pod at the far end of the trial course. Two recorded reference fixes resolve the opening.` | Advice | Authored discovery action identifies a route solution. Check exposure before editing. |
| [sectorModel.js:91](../src/game/sectorModel.js#L91) | `MODEL_ROUTES.81.discovery.action` | No | `Compare two calibration buoys with the failed clock’s stored reference to reveal a repeatable transfer bearing.` | Advice | Authored discovery action identifies a route solution. Check exposure before editing. |
| [sectorModel.js:92](../src/game/sectorModel.js#L92) | `MODEL_ROUTES.82.discovery.action` | No | `Recover a loose sample buoy from outside the plume. Its old field log identifies the natural jump opening.` | Advice | Authored discovery action identifies a route solution. Check exposure before editing. |
| [sectorModel.js:93](../src/game/sectorModel.js#L93) | `MODEL_ROUTES.83.discovery.action` | No | `Trace the repair crew’s unlit escape line and scan a passive marker hidden behind Anchor.` | Advice | Authored discovery action identifies a route solution. Check exposure before editing. |
| [sectorModel.js:94](../src/game/sectorModel.js#L94) | `MODEL_ROUTES.84.discovery.action` | No | `Scan the released shuttle’s distress pod after it clears neutral space. Its backup recorder contains a relief pilot’s route.` | Advice | Authored discovery action identifies a route solution. Check exposure before editing. |
| [sectorModel.js:136](../src/game/sectorModel.js#L136) | `MODEL_SYSTEMS.39.landmark` | No | `Anchor’s black limb almost disappears against the Ember Veil. A pale impact stripe on Hush provides a reliable alignment mark when local beacons go silent.` | Advice | Describes a fallback alignment cue. |

### weapons.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [weapons.js:43](../src/game/weapons.js#L43) | `descriptions.pulse` | No | `Normal-speed fire. Shares its lead with pulse, ion and scatterguns. 450 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [weapons.js:44](../src/game/weapons.js#L44) | `descriptions.gauss` | No | `Very fast precision shots bypass 15% of shields. Slow firing; 600 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [weapons.js:45](../src/game/weapons.js#L45) | `descriptions.ripper` | No | `Normal-speed pellet spread deals extra hull damage. Shares the standard lead; 350 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [weapons.js:46](../src/game/weapons.js#L46) | `descriptions.ion` | No | `Normal-speed shots strip shields and briefly halve exposed weapon fire rate and double energy per shot. Shares the standard lead; 400 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [weapons.js:47](../src/game/weapons.js#L47) | `descriptions.mortar` | No | `Slow plasma rewards accurate direct hits with high damage and energy efficiency. Small blast; 500 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [weapons.js:48](../src/game/weapons.js#L48) | `descriptions.pdc` | No | `Missiles first. Ten-round bursts at selected hostiles; 15% shield damage. 300 km range against ships and missiles.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |
| [weapons.js:49](../src/game/weapons.js#L49) | `descriptions.beam` | No | `Instant beam pulses make aiming easy. Moderate damage and efficient sustained fire; 350 km range.` | Mechanic explanation | Explains aiming, lead, firing cadence or the effect of a hit. |

### wingOrders.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [wingOrders.js:18](../src/game/wingOrders.js#L18) | `WING_ORDER_HINT.aggressive` | No | `Attack my mark or the nearest hostile.` | Mechanic explanation | Wing order hint describes the behaviour the command selects. |
| [wingOrders.js:19](../src/game/wingOrders.js#L19) | `WING_ORDER_HINT.defensive` | No | `Stay close and clear my tail.` | Mechanic explanation | Wing order hint describes the behaviour the command selects. |
| [wingOrders.js:20](../src/game/wingOrders.js#L20) | `WING_ORDER_HINT.drawfire` | No | `Pull attackers off my ship.` | Mechanic explanation | Wing order hint describes the behaviour the command selects. |
| [wingOrders.js:21](../src/game/wingOrders.js#L21) | `WING_ORDER_HINT.breakoff` | No | `Leave the fight.` | Mechanic explanation | Wing order hint describes the behaviour the command selects. |

### worldDeeds.js

| Source | ID or key | Voiced | English | Category | Note |
| --- | --- | --- | --- | --- | --- |
| [worldDeeds.js:19](../src/game/worldDeeds.js#L19) | `DEED_LINES.family.warrant.2` | Yes | `I heard who you went after. Next time, call me before you take on someone like that.` | Advice | Family or traffic warns about future encounters. |
| [worldDeeds.js:37](../src/game/worldDeeds.js#L37) | `DEED_LINES.traffic.nest.0` | Yes | `Watch the gates, pilot. We’ve lost two freighters to the Talons.` | Advice | Family or traffic warns about future encounters. |

## Acceptable control hints

Every row below has the category **Acceptable control hint**. These silent prompts cover bindings, touch gestures, menu paths and recovery actions. Expand a file for the exact text.

<details><summary>cockpitArtwork.js (1)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [cockpitArtwork.js:133](../src/game/cockpitArtwork.js#L133) | `setHardware` | No | `Transponder. Hold and release to switch.` | The cockpit switch’s accessible label explains the gesture. |

</details>

<details><summary>controllerUi.js (6)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [controllerUi.js:71](../src/game/controllerUi.js#L71) | `startBinding` | No | `Press a button…` | Identifies the input expected by the binding editor. |
| [controllerUi.js:72](../src/game/controllerUi.js#L72) | `startBinding` | No | `Release all buttons, then press the button to assign. Esc cancels.` | Gives controller setup, cancellation or testing steps. |
| [controllerUi.js:87](../src/game/controllerUi.js#L87) | `startButtonTest` | No | `Press buttons to test. Back or Esc ends the test.` | Gives controller setup, cancellation or testing steps. |
| [controllerUi.js:220](../src/game/controllerUi.js#L220) | `tick.statusText` | No | `Connect a controller and press a button.` | Gives controller setup, cancellation or testing steps. |
| [controllerUi.js:249](../src/game/controllerUi.js#L249) | `tick.text` | No | `Press a button to test its assignment.` | Gives controller setup, cancellation or testing steps. |
| [controllerUi.js:271](../src/game/controllerUi.js#L271) | `tick` | No | `Press one button at a time.` | Identifies the input expected by the binding editor. |

</details>

<details><summary>distressEvents.js (1)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [distressEvents.js:505](../src/game/distressEvents.js#L505) | `DistressMethods.followDistressPickup.1.pushSensor` | No | `Bearing taken. Coordinates are in the journal, jump with J.` | The sensor card identifies the journal and the J binding. |

</details>

<details><summary>economy.js (1)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [economy.js:271](../src/game/economy.js#L271) | `tradeMessage` | No | `Enter a positive quantity.` | Validates the quantity input. |

</details>

<details><summary>equipmentInventory.js (2)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [equipmentInventory.js:194](../src/game/equipmentInventory.js#L194) | `equipmentAction.code` | No | `Select a mount.` | Identifies the next inventory selection. |
| [equipmentInventory.js:206](../src/game/equipmentInventory.js#L206) | `equipmentAction.code` | No | `Select a mount.` | Identifies the next inventory selection. |

</details>

<details><summary>equipmentUi.js (5)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [equipmentUi.js:118](../src/game/equipmentUi.js#L118) | `renderEquipmentInventory` | No | `Select a mount.` | Identifies the next inventory selection. |
| [equipmentUi.js:139](../src/game/equipmentUi.js#L139) | `renderEquipmentInventory` | No | `All compatible mounts are occupied. Choose what to replace.` | Identifies the next inventory selection. |
| [equipmentUi.js:140](../src/game/equipmentUi.js#L140) | `renderEquipmentInventory` | No | `Choose another mount` | Identifies the next inventory selection. |
| [equipmentUi.js:140](../src/game/equipmentUi.js#L140) | `renderEquipmentInventory` | No | `Choose a mount` | Identifies the next inventory selection. |
| [equipmentUi.js:165](../src/game/equipmentUi.js#L165) | `renderEquipmentInventory` | No | `Select an item to compare it with your equipment.` | Identifies the next inventory selection. |

</details>

<details><summary>fullscreenUi.js (8)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [fullscreenUi.js:17](../src/game/fullscreenUi.js#L17) | `installStripMarkup` | No | `Add Voidrunner to your Home Screen` | Installation or update instructions identify OS controls and launch steps. |
| [fullscreenUi.js:27](../src/game/fullscreenUi.js#L27) | `updateStripMarkup` | No | `Restart to play the new version.` | Installation or update instructions identify OS controls and launch steps. |
| [fullscreenUi.js:117](../src/game/fullscreenUi.js#L117) | `help.steps.0.1` | No | `Tap Share` | Installation or update instructions identify OS controls and launch steps. |
| [fullscreenUi.js:117](../src/game/fullscreenUi.js#L117) | `help.steps.0.2` | No | `On newer iOS versions, open the ••• menu first.` | Installation or update instructions identify OS controls and launch steps. |
| [fullscreenUi.js:118](../src/game/fullscreenUi.js#L118) | `help.steps.1.1` | No | `Choose Add to Home Screen` | Installation or update instructions identify OS controls and launch steps. |
| [fullscreenUi.js:118](../src/game/fullscreenUi.js#L118) | `help.steps.1.2` | No | `Leave “Open as Web App” on.` | Installation or update instructions identify OS controls and launch steps. |
| [fullscreenUi.js:119](../src/game/fullscreenUi.js#L119) | `help.steps.2.1` | No | `Start Voidrunner from your Home Screen` | Installation or update instructions identify OS controls and launch steps. |
| [fullscreenUi.js:125](../src/game/fullscreenUi.js#L125) | `help.directions` | No | `Install Voidrunner and launch it from its app icon.` | Installation or update instructions identify OS controls and launch steps. |

</details>

<details><summary>game.js (11)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [game.js:319](../src/game/game.js#L319) | `MINING_DRONE_ACTION_LABELS.can-start` | No | `DEPLOY MINING DRONES` | Identifies the current mining action. |
| [game.js:319](../src/game/game.js#L319) | `MINING_DRONE_ACTION_LABELS.can-recall` | No | `RECALL MINING DRONES` | Identifies the current mining action. |
| [game.js:2487](../src/game/game.js#L2487) | `setupArena.pushEvent` | No | `Reload to return to the carrier bay.` | Gives a recovery action for the simulator or a disconnected controller. |
| [game.js:2953](../src/game/game.js#L2953) | `updateFrame.showToast` | No | `Controller disconnected. Reconnect it or use keyboard/touch controls.` | Gives a recovery action for the simulator or a disconnected controller. |
| [game.js:15090](../src/game/game.js#L15090) | `prepareDockedFlightRuntime.preparation.showToast` | No | `Flight systems could not be loaded. Reload and try again.` | Gives a recovery action when flight assets fail. |
| [game.js:15870](../src/game/game.js#L15870) | `applyOutfitting.message` | No | `The fitting changed; review and apply again.` | Asks for a fresh review after the underlying offer changes. |
| [game.js:15886](../src/game/game.js#L15886) | `applyOutfitting.showToast` | No | `The fitting changed; review and apply again.` | Asks for a fresh review after the underlying offer changes. |
| [game.js:15990](../src/game/game.js#L15990) | `buyShip.showToast` | No | `Ship trade changed; review it again.` | Asks for a fresh review after the underlying offer changes. |
| [game.js:16622](../src/game/game.js#L16622) | `buildHudModel.readout` | No | `ACTIVATE HYPERDRIVE` | Identifies the monitor’s contextual jump action. |
| [game.js:16649](../src/game/game.js#L16649) | `buildHudModel.readout` | No | `ACTIVATE HYPERDRIVE` | Identifies the monitor’s contextual jump action. |
| [game.js:16691](../src/game/game.js#L16691) | `buildHudModel.subtitle` | No | `ACTIVATE HYPERDRIVE` | Identifies the monitor’s contextual jump action. |

</details>

<details><summary>multiplayer/multiplayer.js (7)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [multiplayer/multiplayer.js:23](../src/game/multiplayer/multiplayer.js#L23) | `COMMAND_ERRORS.no-clear-spawn` | No | `No clear spawn is available. Try relaunching again.` | Explains a lobby, purchase or respawn condition. |
| [multiplayer/multiplayer.js:140](../src/game/multiplayer/multiplayer.js#L140) | `connection.status` | No | `Select and copy the code.` | Gives a connection or recovery step. |
| [multiplayer/multiplayer.js:219](../src/game/multiplayer/multiplayer.js#L219) | `connection.status` | No | `Allow Voidrunner to access the local network, then try again.` | Gives a connection or recovery step. |
| [multiplayer/multiplayer.js:220](../src/game/multiplayer/multiplayer.js#L220) | `connection.status` | No | `Could not connect on Wi-Fi. Check the network and try again.` | Gives a connection or recovery step. |
| [multiplayer/multiplayer.js:262](../src/game/multiplayer/multiplayer.js#L262) | `connection.status` | No | `Use invite codes to connect on this site.` | Gives a connection or recovery step. |
| [multiplayer/multiplayer.js:270](../src/game/multiplayer/multiplayer.js#L270) | `connection.status` | No | `Enter the room code, a room link or an invite code.` | Gives a connection or recovery step. |
| [multiplayer/multiplayer.js:306](../src/game/multiplayer/multiplayer.js#L306) | `connection.status` | No | `Reload both devices to the same build.` | Gives a connection or recovery step. |

</details>

<details><summary>multiplayer/multiplayerView.js (11)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [multiplayer/multiplayerView.js:79](../src/game/multiplayer/multiplayerView.js#L79) | `roomCode` | No | `Pilots on this Wi-Fi open Multiplayer → Join and type this code.` | Names the menu, code exchange or loadout action for multiplayer setup. |
| [multiplayer/multiplayerView.js:91](../src/game/multiplayer/multiplayerView.js#L91) | `invitation` | No | `Pilots with the app can join through Find rooms on this Wi-Fi.` | Names the menu, code exchange or loadout action for multiplayer setup. |
| [multiplayer/multiplayerView.js:95](../src/game/multiplayer/multiplayerView.js#L95) | `invitation` | No | `Send this code to one pilot. They paste it under Multiplayer → Join on the website. Paste their reply below.` | Names the menu, code exchange or loadout action for multiplayer setup. |
| [multiplayer/multiplayerView.js:102](../src/game/multiplayer/multiplayerView.js#L102) | `invitation` | No | `Send the invite code to one pilot. Paste the reply they send back.` | Names the menu, code exchange or loadout action for multiplayer setup. |
| [multiplayer/multiplayerView.js:149](../src/game/multiplayer/multiplayerView.js#L149) | `lobby.hint` | No | `Choose and confirm your loadout to get ready.` | Names the menu, code exchange or loadout action for multiplayer setup. |
| [multiplayer/multiplayerView.js:150](../src/game/multiplayer/multiplayerView.js#L150) | `lobby.hint` | No | `Add a bot or invite a pilot to start.` | Names the menu, code exchange or loadout action for multiplayer setup. |
| [multiplayer/multiplayerView.js:168](../src/game/multiplayer/multiplayerView.js#L168) | `startingLoadout` | No | `Choose a starting hull` | Names the menu, code exchange or loadout action for multiplayer setup. |
| [multiplayer/multiplayerView.js:195](../src/game/multiplayer/multiplayerView.js#L195) | `startingLoadout` | No | `Fit your starting equipment` | Names the menu, code exchange or loadout action for multiplayer setup. |
| [multiplayer/multiplayerView.js:204](../src/game/multiplayer/multiplayerView.js#L204) | `joining` | No | `Send the reply code to the host to finish joining.` | Names the menu, code exchange or loadout action for multiplayer setup. |
| [multiplayer/multiplayerView.js:211](../src/game/multiplayer/multiplayerView.js#L211) | `joining` | No | `Open this room while connected to the host’s Wi-Fi.` | Names the menu, code exchange or loadout action for multiplayer setup. |
| [multiplayer/multiplayerView.js:213](../src/game/multiplayer/multiplayerView.js#L213) | `joining` | No | `Paste the invite code from the host’s app or browser. You can also use a room link or four-digit code.` | Names the menu, code exchange or loadout action for multiplayer setup. |

</details>

<details><summary>multiplayer/peerLink.js (1)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [multiplayer/peerLink.js:73](../src/game/multiplayer/peerLink.js#L73) | `peer.deadline` | No | `The connection timed out. Send a fresh invite.` | Explains how to retry an expired invitation. |

</details>

<details><summary>tutorialCampaign.js (20)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [tutorialCampaign.js:15](../src/game/tutorialCampaign.js#L15) | `TUTORIAL_STEPS.buy-supplies.detail` | No | `Select Protein in {ui.trade}, then choose {ui.buyMax}.` | Gives the path to the maximum purchase. |
| [tutorialCampaign.js:17](../src/game/tutorialCampaign.js#L17) | `TUTORIAL_STEPS.plot-vesper.detail` | No | `Open the centre radar, select VESPER and close the map.` | Identifies the radar as the map control. |
| [tutorialCampaign.js:20](../src/game/tutorialCampaign.js#L20) | `TUTORIAL_STEPS.sell-supplies.detail` | No | `Open {ui.trade}, select the Protein from Helix and tap {ui.sellAll}.` | Identifies the sell-all action for Protein. |
| [tutorialCampaign.js:21](../src/game/tutorialCampaign.js#L21) | `TUTORIAL_STEPS.fit-upgrade.detail` | No | `Open {ui.equipment}, select the Reactor Upgrade and tap {ui.install} to fit it in a free utility mount.` | Gives the installation path for the gift. |
| [tutorialCampaign.js:26](../src/game/tutorialCampaign.js#L26) | `TUTORIAL_STEPS.defeat-raider.detail` | No | `Tap or click a ship to target it, or cycle with the right monitor. Hold Space or the right FIRE button to shoot. Press Y or tap Rin’s upper-right display to change her orders.` | Lists desktop and touch inputs for targeting, firing or wing orders. |
| [tutorialCampaign.js:29](../src/game/tutorialCampaign.js#L29) | `fit-pdc.detail` | No † | `Open {ui.equipment}, select the PDC drone in cargo and install it in {ui.droneBay} 1.` | Gives the equipment path. Rin also uses the long version in a silent reply. |
| [tutorialCampaign.js:35](../src/game/tutorialCampaign.js#L35) | `TUTORIAL_STEPS.hide-patrol.detail` | No | `Open the left ship monitor, choose Flight and switch the transponder OFF. Enter the marked carrier hangar, lower thrust and do not fire. Five pirates are passing through.` | Identifies the ship monitor and transponder control. |
| [tutorialCampaign.js:50](../src/game/tutorialCampaign.js#L50) | `flightLesson.thrust` | No † | `Drag the thrust slider on the left upward.` | Explains the gesture, keys or monitor involved in the lesson. |
| [tutorialCampaign.js:51](../src/game/tutorialCampaign.js#L51) | `flightLesson.steering` | No † | `Desktop: WASD or arrow keys. Phone: use the joystick. The edge marker points to your selected target.` | Explains the gesture, keys or monitor involved in the lesson. |
| [tutorialCampaign.js:52](../src/game/tutorialCampaign.js#L52) | `flightLesson.target-monitor` | No † | `Tap the right monitor to cycle contacts. It shows your target and its distance.` | Explains the gesture, keys or monitor involved in the lesson. |
| [tutorialCampaign.js:53](../src/game/tutorialCampaign.js#L53) | `flightLesson.ship-monitor.detail` | No | `Tap the left monitor to see your equipment, cargo and mission. Close it to return to flight.` | Explains the gesture, keys or monitor involved in the lesson. |
| [tutorialCampaign.js:196](../src/game/tutorialCampaign.js#L196) | `CARD_COPY.meet-family.instruction` | No | `Select Story to see these hints.` | Identifies where to reopen the hint card. |
| [tutorialCampaign.js:197](../src/game/tutorialCampaign.js#L197) | `CARD_COPY.buy-supplies.instruction` | No | `{ui.trade} → Protein → {ui.buyMax}.` | Gives the path to the maximum purchase. |
| [tutorialCampaign.js:198](../src/game/tutorialCampaign.js#L198) | `CARD_COPY.launch-helix.instruction` | No | `Tap or click your ship in the dock hall.` | Identifies the ship itself as the launch control. |
| [tutorialCampaign.js:199](../src/game/tutorialCampaign.js#L199) | `CARD_COPY.plot-vesper.instruction` | No | `Open the centre radar.` | Identifies the radar as the map control. |
| [tutorialCampaign.js:202](../src/game/tutorialCampaign.js#L202) | `CARD_COPY.sell-supplies.instruction` | No | `{ui.trade} → Protein → {ui.sellAll}.` | Identifies the sell-all action for Protein. |
| [tutorialCampaign.js:203](../src/game/tutorialCampaign.js#L203) | `CARD_COPY.fit-upgrade.instruction` | No | `{ui.equipment} → {ui.storage} → Reactor Upgrade → {ui.install}.` | Gives the installation path for the gift. |
| [tutorialCampaign.js:208](../src/game/tutorialCampaign.js#L208) | `CARD_COPY.defeat-raider.instruction` | No | `Tap or click a target, or cycle the right monitor. Give Rin orders with Y or her upper-right display.` | Lists desktop and touch inputs for targeting, firing or wing orders. |
| [tutorialCampaign.js:211](../src/game/tutorialCampaign.js#L211) | `CARD_COPY.fit-pdc.instruction` | No | `{ui.equipment} → {ui.cargo} → PDC Drone.` | Gives the equipment path. Rin also uses the long version in a silent reply. |
| [tutorialCampaign.js:217](../src/game/tutorialCampaign.js#L217) | `CARD_COPY.hide-patrol.instruction` | No | `Open the left ship monitor.` | Identifies the ship monitor and transponder control. |

</details>

<details><summary>tutorialRuntime.js (8)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [tutorialRuntime.js:417](../src/game/tutorialRuntime.js#L417) | `tutorialFlightGuidance.drive` | No † | `Tap HYPERDRIVE to travel to {destination}.` | Silent flight prompt identifies the relevant monitor, key or touch gesture. |
| [tutorialRuntime.js:419](../src/game/tutorialRuntime.js#L419) | `tutorialFlightGuidance.map` | No † | `Tap the centre radar to open the navigation map.` | Silent flight prompt identifies the relevant monitor, key or touch gesture. |
| [tutorialRuntime.js:421](../src/game/tutorialRuntime.js#L421) | `tutorialFlightGuidance.ship-monitor` | No † | `Tap the left monitor to open your ship status.` | Silent flight prompt identifies the relevant monitor, key or touch gesture. |
| [tutorialRuntime.js:424](../src/game/tutorialRuntime.js#L424) | `tutorialFlightGuidance.transponder` | No † | `The patrol has passed. Turn the transponder ON in the left monitor, hold and release the dark XPDR switch, or press B.` | Silent flight prompt identifies the relevant monitor, key or touch gesture. |
| [tutorialRuntime.js:431](../src/game/tutorialRuntime.js#L431) | `tutorialFlightGuidance.boost-approach` | No † | `Hold the afterburner until 5,000 km: Shift on desktop, the gold button on phone.` | Silent prompt gives both afterburner inputs and the release distance. |
| [tutorialRuntime.js:458](../src/game/tutorialRuntime.js#L458) | `tutorialFlightGuidance.deploy` | No † | `Deploy your miners: tap MINE, or press M on desktop.` | Maps mining to touch and desktop controls. |
| [tutorialRuntime.js:464](../src/game/tutorialRuntime.js#L464) | `tutorialFlightGuidance.dark` | No † | `Turn the transponder OFF in the left monitor, hold and release the green XPDR switch, or press B.` | Identifies all ways to switch the transponder off. |
| [tutorialRuntime.js:474](../src/game/tutorialRuntime.js#L474) | `oneTask.defeat-raider` | No † | `Fire as the pirate crosses your sights: hold Space on desktop or FIRE on phone.` | Combines a firing cue with keyboard and touch bindings. |

</details>

<details><summary>ui.js (81)</summary>

| Source | ID or key | Voiced | English | Note |
| --- | --- | --- | --- | --- |
| [ui.js:2134](../src/game/ui.js#L2134) | `shellMarkup` | No | `Own ship status display; tap to open ship menu` | Describes the action behind a cockpit control or display. |
| [ui.js:2137](../src/game/ui.js#L2137) | `shellMarkup` | No | `Switch fire group — press X or tap` | Describes the action behind a cockpit control or display. |
| [ui.js:2139](../src/game/ui.js#L2139) | `shellMarkup` | No | `Radar display; tap to open navigation map` | Describes the action behind a cockpit control or display. |
| [ui.js:2140](../src/game/ui.js#L2140) | `shellMarkup` | No | `Open navigation map` | Describes the action behind a cockpit control or display. |
| [ui.js:2142](../src/game/ui.js#L2142) | `shellMarkup` | No | `Target status display; tap to cycle targets` | Describes the action behind a cockpit control or display. |
| [ui.js:2150](../src/game/ui.js#L2150) | `shellMarkup` | No | `Hyperdrive: engage jump to nav point` | Describes the action behind a cockpit control or display. |
| [ui.js:2161](../src/game/ui.js#L2161) | `shellMarkup` | No | `Open comms log` | Describes the action behind a cockpit control or display. |
| [ui.js:2162](../src/game/ui.js#L2162) | `shellMarkup` | No | `Reply to the patrol greeting` | Describes the action behind a cockpit control or display. |
| [ui.js:2171](../src/game/ui.js#L2171) | `shellMarkup` | No | `Afterburner — hold` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:2174](../src/game/ui.js#L2174) | `shellMarkup` | No | `Afterburner — hold` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:2175](../src/game/ui.js#L2175) | `shellMarkup` | No | `Fire — hold` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:2176](../src/game/ui.js#L2176) | `shellMarkup` | No | `Cycle launcher — press L or tap` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:2196](../src/game/ui.js#L2196) | `shellMarkup` | No | `The game could not start. Check your connection and reload the page.` | Describes the browser or device action needed to proceed. |
| [ui.js:2236](../src/game/ui.js#L2236) | `shellMarkup` | No | `Rotate your screen to landscape` | Describes the browser or device action needed to proceed. |
| [ui.js:2238](../src/game/ui.js#L2238) | `shellMarkup` | No | `FLIP TO LANDSCAPE` | Describes the browser or device action needed to proceed. |
| [ui.js:2239](../src/game/ui.js#L2239) | `shellMarkup` | No | `Rotate your device — or widen the window — to continue.` | Describes the browser or device action needed to proceed. |
| [ui.js:3159](../src/game/ui.js#L3159) | `launchFromDock` | No | `Unable to launch. Please try again.` | Describes the browser or device action needed to proceed. |
| [ui.js:3772](../src/game/ui.js#L3772) | `renderConcourse.previewToolbar` | No | `Select a Vesper ship` | Identifies a ship selection or the mission-board control. |
| [ui.js:3867](../src/game/ui.js#L3867) | `renderBar` | No | `Open the mission board` | Identifies a ship selection or the mission-board control. |
| [ui.js:4819](../src/game/ui.js#L4819) | `renderMissionDossier` | No | `SELECT A CONTRACT` | Identifies the list selection that reveals terms. |
| [ui.js:4819](../src/game/ui.js#L4819) | `renderMissionDossier` | No | `Choose a posting to inspect its route, risks, and terms.` | Identifies the list selection that reveals terms. |
| [ui.js:4934](../src/game/ui.js#L4934) | `renderMissions` | No | `Accepted work and live progress will appear here.` | Explains the empty active-contract view. |
| [ui.js:5021](../src/game/ui.js#L5021) | `handleDroneCommand` | No | `Drone quote changed. Review the new total.` | Directs the pilot to verify a drone transaction or its prerequisites. |
| [ui.js:5021](../src/game/ui.js#L5021) | `handleDroneCommand` | No | `Drone action unavailable. Check stock, credits and dock services.` | Directs the pilot to verify a drone transaction or its prerequisites. |
| [ui.js:5024](../src/game/ui.js#L5024) | `handleDroneCommand` | No | `Drone action unavailable. Check stock, credits and dock services.` | Directs the pilot to verify a drone transaction or its prerequisites. |
| [ui.js:5102](../src/game/ui.js#L5102) | `renderPaintWorkshop` | No | `Drag to rotate` | Explains the ship preview gesture. |
| [ui.js:5205](../src/game/ui.js#L5205) | `outfittingErrorLabel.labels.invalid-credits` | No | `Credit balance is invalid. Reload the save.` | Identifies a recovery or selection step in outfitting. |
| [ui.js:5206](../src/game/ui.js#L5206) | `outfittingErrorLabel.labels.stale-quote` | No | `The fitting changed; review and apply again.` | Identifies a recovery or selection step in outfitting. |
| [ui.js:5317](../src/game/ui.js#L5317) | `installSelectedOutfittingItem.setOutfittingNotice` | No | `Choose an item and a compatible mount.` | Identifies a recovery or selection step in outfitting. |
| [ui.js:5387](../src/game/ui.js#L5387) | `renderOutfittingMountRack` | No | `Pick an item to see where it fits.` | Identifies a recovery or selection step in outfitting. |
| [ui.js:5442](../src/game/ui.js#L5442) | `renderOutfitting` | No | `Choose a compatible module.` | Identifies a recovery or selection step in outfitting. |
| [ui.js:5830](../src/game/ui.js#L5830) | `updateHud` | No | `Hyperdrive: engage jump to nav point` | Identifies the target monitor action or subsystem selector. |
| [ui.js:5904](../src/game/ui.js#L5904) | `updateHud` | No | `Switch fire group — press X or tap` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:5904](../src/game/ui.js#L5904) | `updateHud` | No | `Cycle launcher — press L or tap` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:5910](../src/game/ui.js#L5910) | `updateHud` | No | `Switch fire group — press X or tap` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:6022](../src/game/ui.js#L6022) | `updateHud.boostLabel` | No | `Thrust — hold` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:6022](../src/game/ui.js#L6022) | `updateHud.boostLabel` | No | `Afterburner — hold` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:6083](../src/game/ui.js#L6083) | `updateTarget` | No | `Choose a subsystem or hull` | Identifies the target monitor action or subsystem selector. |
| [ui.js:6316](../src/game/ui.js#L6316) | `updateWeaponButtons` | No | `Selected launcher: {name}, {current}/{capacity}. Cycle launcher — press L or tap.` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:6329](../src/game/ui.js#L6329) | `updateWeaponButtons` | No | `Brake — hold` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:6331](../src/game/ui.js#L6331) | `updateWeaponButtons` | No | `Fire — hold` | Identifies a held input, tap or keyboard alternative. |
| [ui.js:7215](../src/game/ui.js#L7215) | `showPilotLine` | No | `Open comms log` | Identifies the comms history control in each state. |
| [ui.js:7234](../src/game/ui.js#L7234) | `clearPilotLine` | No | `Open comms log` | Identifies the comms history control in each state. |
| [ui.js:7294](../src/game/ui.js#L7294) | `dismissStory` | No | `Open comms log` | Identifies the comms history control in each state. |
| [ui.js:7725](../src/game/ui.js#L7725) | `testControllerVibration.messages.not-connected` | No | `Connect a controller and press a button first.` | Explains how to connect, test, rebind or cancel an input. |
| [ui.js:7727](../src/game/ui.js#L7727) | `testControllerVibration.messages.failed` | No | `The controller rejected the vibration test. Try another connection or browser.` | Explains how to connect, test, rebind or cancel an input. |
| [ui.js:7741](../src/game/ui.js#L7741) | `controllerBindingMarkup` | No | `Select an action, release all buttons, then press its new button. Occupied buttons swap actions. Stick movement stays unchanged.` | Explains how to connect, test, rebind or cancel an input. |
| [ui.js:7743](../src/game/ui.js#L7743) | `controllerBindingMarkup` | No | `Press a button to test its assignment.` | Explains how to connect, test, rebind or cancel an input. |
| [ui.js:7746](../src/game/ui.js#L7746) | `controllerBindingMarkup` | No | `Press a button…` | Explains how to connect, test, rebind or cancel an input. |
| [ui.js:7746](../src/game/ui.js#L7746) | `controllerBindingMarkup` | No | `Confirm and Back must keep a button.` | Explains how to connect, test, rebind or cancel an input. |
| [ui.js:7749](../src/game/ui.js#L7749) | `controllerBindingMarkup` | No | `Confirm and Back must keep a button. Use Esc to cancel an assignment.` | Explains how to connect, test, rebind or cancel an input. |
| [ui.js:7777](../src/game/ui.js#L7777) | `assignControllerBinding` | No | `Confirm and Back must keep a button. Choose another button.` | Explains how to connect, test, rebind or cancel an input. |
| [ui.js:7783](../src/game/ui.js#L7783) | `keyboardReference.W/S · ↑/↓` | No | `Pitch` | Keyboard binding for W/S · ↑/↓. |
| [ui.js:7783](../src/game/ui.js#L7783) | `keyboardReference.A/D · ←/→` | No | `Yaw` | Keyboard binding for A/D · ←/→. |
| [ui.js:7783](../src/game/ui.js#L7783) | `keyboardReference.Q/E` | No | `Roll` | Keyboard binding for Q/E. |
| [ui.js:7783](../src/game/ui.js#L7783) | `keyboardReference.R/F · =/− · Num +/−` | No | `Throttle` | Keyboard binding for R/F · =/− · Num +/−. |
| [ui.js:7784](../src/game/ui.js#L7784) | `keyboardReference.Shift` | No | `Boost / afterburner` | Keyboard binding for Shift. |
| [ui.js:7784](../src/game/ui.js#L7784) | `keyboardReference.Space` | No | `Primary fire` | Keyboard binding for Space. |
| [ui.js:7784](../src/game/ui.js#L7784) | `keyboardReference.1–6` | No | `Select gun group` | Keyboard binding for 1–6. |
| [ui.js:7784](../src/game/ui.js#L7784) | `keyboardReference.X` | No | `Cycle fire group` | Keyboard binding for X. |
| [ui.js:7785](../src/game/ui.js#L7785) | `keyboardReference.L` | No | `Cycle launcher` | Keyboard binding for L. |
| [ui.js:7785](../src/game/ui.js#L7785) | `keyboardReference.M` | No | `Missile / mining drones` | Keyboard binding for M. |
| [ui.js:7785](../src/game/ui.js#L7785) | `keyboardReference.T / Tab` | No | `Cycle target` | Keyboard binding for T / Tab. |
| [ui.js:7785](../src/game/ui.js#L7785) | `keyboardReference.H` | No | `Nearest hostile` | Keyboard binding for H. |
| [ui.js:7786](../src/game/ui.js#L7786) | `keyboardReference.V` | No | `Cycle capital subsystem` | Keyboard binding for V. |
| [ui.js:7786](../src/game/ui.js#L7786) | `keyboardReference.Y / Z` | No | `Cycle wing order` | Keyboard binding for Y / Z. |
| [ui.js:7786](../src/game/ui.js#L7786) | `keyboardReference.N` | No | `Cycle navigation destination` | Keyboard binding for N. |
| [ui.js:7787](../src/game/ui.js#L7787) | `keyboardReference.J` | No | `Hyperdrive` | Keyboard binding for J. |
| [ui.js:7787](../src/game/ui.js#L7787) | `keyboardReference.K` | No | `Navigation map` | Keyboard binding for K. |
| [ui.js:7787](../src/game/ui.js#L7787) | `keyboardReference.B` | No | `Toggle transponder` | Keyboard binding for B. |
| [ui.js:7787](../src/game/ui.js#L7787) | `keyboardReference.G` | No | `Drop cargo` | Keyboard binding for G. |
| [ui.js:7787](../src/game/ui.js#L7787) | `keyboardReference.Esc / P` | No | `Pause` | Keyboard binding for Esc / P. |
| [ui.js:7799](../src/game/ui.js#L7799) | `settingsSections` | No | `Inversion applies to the joystick, keyboard and controller.` | Explains shared control settings or controller navigation. |
| [ui.js:7799](../src/game/ui.js#L7799) | `settingsSections` | No | `Connect a controller and press a button.` | Explains shared control settings or controller navigation. |
| [ui.js:7799](../src/game/ui.js#L7799) | `settingsSections` | No | `Menus: left stick navigate · {confirm} confirm · {back} back · {next} next control · right stick scroll.` | Explains shared control settings or controller navigation. |
| [ui.js:7799](../src/game/ui.js#L7799) | `settingsSections` | No | `Controller: left stick steer · right stick roll / throttle. See Button assignments for your current buttons.` | Explains shared control settings or controller navigation. |
| [ui.js:7995](../src/game/ui.js#L7995) | `setWingTactics` | No | `Press Y or tap` | Gives the wing-order binding. |
| [ui.js:8067](../src/game/ui.js#L8067) | `showObserverView` | No | `Select a ship, then tap the map to place it.` | Explains observer fleet placement or repositioning. |
| [ui.js:8172](../src/game/ui.js#L8172) | `updateObserverView.placementHint` | No | `TAP TO PLACE {ship} FOR {team}` | Explains observer fleet placement or repositioning. |
| [ui.js:8173](../src/game/ui.js#L8173) | `updateObserverView.placementHint` | No | `DRAG TO REPOSITION OR SELECT ANOTHER SHIP` | Explains observer fleet placement or repositioning. |
| [ui.js:8173](../src/game/ui.js#L8173) | `updateObserverView.placementHint` | No | `SELECT A SHIP TO PLACE` | Explains observer fleet placement or repositioning. |

</details>
