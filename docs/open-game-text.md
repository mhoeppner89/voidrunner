# Open-game text review

Compared with `f2a9105c`, 111 bilingual lines changed and 9 were removed. Each distinct original line counts once, including separate singular and plural variants. Shared text counts once across speakers and call sites.

The tables use the voice script’s placeholders for dialogue and short names for runtime values. “Voiced” means the script allows a recording. “No → Yes” marks a line that lost its last runtime placeholder. The change includes no new audio.

| Category | Lines | Changed script IDs |
| --- | ---: | ---: |
| A · Flight events and pirate demands | 27 | 0 |
| B · Travel, rewards, standing and berth notices | 16 | 0 |
| C · Monitor and recovery messages | 15 | 0 |
| D · Port contacts and passage discoveries | 32 | 22 |
| E · Bar replies | 5 | 105 |
| F · Distress calls and escort cards | 25 | 12 |
| **Total** | **120** | **139** |

The 22 port greetings and 10 descriptions of scanned signals are grouped together. The requested price comparison, passage rumours, maydays, prologue and tutorial remain unchanged.

## A · Flight events and pirate demands

| Source | Voiced | English before | English after | German before | German after |
| --- | --- | --- | --- | --- | --- |
| [game.js](../src/game/game.js) | No | Raiders are waiting at the jump point — they scanned your cargo. | Raiders at the jump point. | Piraten warten am Sprungpunkt — sie haben deine Fracht gescannt. | Piraten am Sprungpunkt. |
| [game.js](../src/game/game.js) | No | Jump-point interception: your hold drew attention. | *Removed* | Am Sprungpunkt abgefangen: Deine Fracht hat Aufmerksamkeit erregt. | *Removed* |
| [game.js](../src/game/game.js) | No | Claim traffic detected — the warrant board is not the only one watching this seam. | Claim traffic on your seam. | Konkurrenz am Abbaugebiet — die Fahndung ist nicht die einzige, die diese Ader im Blick hat. | Schiffe an deiner Erzader. |
| [game.js](../src/game/game.js) | No | Recovery traffic detected — unstable wreckage is drawing scavengers. | Scavengers at the wreck. | Bergungsbetrieb in der Nähe — instabile Wracks locken Plünderer an. | Plünderer am Wrack. |
| [game.js](../src/game/game.js) | No | Sealed cargo stays quiet, but the route is not empty. | *Removed* | Versiegelte Fracht bleibt unauffällig, aber die Route ist nicht leer. | *Removed* |
| [game.js](../src/game/game.js) | No | Manifest traffic detected — your sealed cargo is attracting attention. | Contacts on your route. | Kontrolle in der Nähe — deine versiegelte Fracht fällt auf. | Kontakte auf deiner Route. |
| [game.js](../src/game/game.js) | No | Pirates closing — they were watching you work. | Pirates closing. | Piraten kommen näher — sie haben dir bei der Arbeit zugesehen. | Piraten nähern sich. |
| [game.js](../src/game/game.js) | No | Pirates closing — your beam is broadcasting your position. | Pirates closing. | Piraten kommen näher — dein Strahl sendet deine Position. | Piraten nähern sich. |
| [game.js](../src/game/game.js) | No | Pirates closing — they saw your haul and are hailing you. | Pirates closing. | Piraten kommen näher — sie haben deine Beute gesehen und rufen dich. | Piraten nähern sich. |
| [game.js](../src/game/game.js) | No | Pirates break off: your hold is empty. | Pirates breaking off. | Piraten brechen ab: Dein Frachtraum ist leer. | Piraten drehen ab. |
| [game.js](../src/game/game.js) | No | Pirates closing — then breaking off: nothing worth the risk. | Pirates breaking off. | Piraten kommen näher — dann brechen sie ab: Nichts, das das Risiko wert wäre. | Piraten drehen ab. |
| [game.js](../src/game/game.js) | No | Pirates closing — then breaking off: the beam lit the field but the hold is empty. | Pirates breaking off. | Piraten kommen näher — dann brechen sie ab: Der Strahl hat das Feld erleuchtet, aber der Frachtraum ist leer. | Piraten drehen ab. |
| [game.js](../src/game/game.js) | No | Standoff: drop the salvage or fight. | They want the salvage. | Die Angreifer fordern dein Bergungsgut. Wirf es ab oder kämpfe. | Sie wollen das Bergungsgut. |
| [game.js](../src/game/game.js) | No | Standoff: jettison gold from the hold before they fire. | They want the gold. | Konfrontation: Wirf das Gold aus dem Frachtraum, bevor sie feuern. | Sie wollen das Gold. |
| [game.js](../src/game/game.js) | No | Standoff: an opportunist wants your haul. | They want your haul. | Konfrontation: Ein Gelegenheitsräuber will deine Beute. | Sie wollen deine Beute. |
| [game.js](../src/game/game.js) | No | Standoff: the beam drew a crowd. | *Removed* | Konfrontation: Der Strahl hat Zuschauer angelockt. | *Removed* |
| [game.js](../src/game/game.js) | No | Standoff: comply before they fire. | *Removed* | Konfrontation: Füge dich, bevor sie feuern. | *Removed* |
| [game.js](../src/game/game.js) | No | The board marks the sale — expect company on the Shattered Crown lanes. | *Removed* | Der Verkauf ist öffentlich bekannt. Rechne auf die Shattered Crown-Routen mit unerwünschten Besuchern. | *Removed* |
| [game.js](../src/game/game.js) | No | The den pays untraceable — no manifest entry. | *Removed* | Der Schwarzmarkt zahlt unter der Hand. Der Verkauf wird nicht registriert. | *Removed* |
| [ui.js](../src/game/ui.js) | No | They take the cargo and leave. Fight and they open fire. | *Removed* | Sie nehmen die Fracht und drehen ab. Wer kämpft, bekommt ihr Feuer. | *Removed* |
| [ui.js](../src/game/ui.js) | No | They take the toll and leave. Fight and they open fire. | *Removed* | Sie nehmen den Wegzoll und drehen ab. Wer kämpft, bekommt ihr Feuer. | *Removed* |
| [ui.js](../src/game/ui.js) | No | Credit short by {credits}. Jettison cargo or fight. | Short by {credits}. | Es fehlen {credits} Guthaben. Fracht abwerfen oder kämpfen. | Es fehlen {credits}. |
| [game.js](../src/game/game.js) | No | Unidentified attack reported. No identity trace; local patrols alerted. | Unidentified attack reported. Local patrols alerted. | Angriff ohne Kennung gemeldet. Keine Identitätsspur; örtliche Patrouillen sind alarmiert. | Angriff ohne Kennung gemeldet. Örtliche Patrouillen alarmiert. |
| [game.js](../src/game/game.js) | No | Unidentified vessel destroyed. Local security alert raised; no identity trace. | Unidentified vessel destroyed. Local security alerted. | Schiff ohne Kennung zerstört. Lokaler Sicherheitsalarm; keine Identitätsspur. | Schiff ohne Kennung zerstört. Örtlicher Sicherheitsdienst alarmiert. |
| [game.js](../src/game/game.js) | No | Assay lot cut. Return the ore to {station}. | Assay lot cut. Delivery to {station}. | Erzprobe abgebaut. Bring das Erz nach {station}. | Erzprobe abgebaut. Lieferziel {station}. |
| [game.js](../src/game/game.js) | No | Claim met: {claim} is dry. Return the ore to {station}. | {claim} depleted. Delivery to {station}. | Abbau abgeschlossen: {claim} ist erschöpft. Bring das Erz zu {station}. | {claim} erschöpft. Lieferziel {station}. |
| [game.js](../src/game/game.js) | No | Recovery complete: {wreck}. Return the components to {station}. | Recovery complete at {wreck}. Delivery to {station}. | Bergung abgeschlossen: {wreck}. Bring die Teile zurück zu {station}. | Bergung bei {wreck} abgeschlossen. Lieferziel {station}. |

## B · Travel, rewards, standing and berth notices

| Source | Voiced | English before | English after | German before | German after |
| --- | --- | --- | --- | --- | --- |
| [game.js](../src/game/game.js) | No | Route plotted: {system} · {hops} jump(s) · no travel cost. | Route to {system} · Jumps {hops} | Route festgelegt: {system} · {hops} Sprünge · keine Reisekosten. | Route nach {system} · Sprünge {hops} |
| [game.js](../src/game/game.js) | No | GATE TRANSIT · {system} · NO COST | GATE TRANSIT · {system} | TORPASSAGE · {system} · KOSTENLOS | TORPASSAGE · {system} |
| [game.js](../src/game/game.js) | No | Arrived in {system}. Inter-system travel cost: 0. | Arrived in {system}. | In {system} angekommen. Reisekosten zwischen Systemen: 0. | In {system} angekommen. |
| [game.js](../src/game/game.js) | No | Pilot captured alive. You collected a bounty of {credits} (+20%). | Pilot captured alive. Bounty paid · {credits}. | Pilot lebend gefangen. Du erhältst {credits} Kopfgeld (+20 %). | Pilot lebend gefasst. Kopfgeld ausgezahlt · {credits}. |
| [game.js](../src/game/game.js) | No | Acknowledged by {name}. Concord courtesy +{rep}. | Acknowledged by {name}. | Von {name} bestätigt. Concord-Ansehen +{rep}. | Von {name} bestätigt. |
| [game.js](../src/game/game.js) | No | CONCORD +{rep} | ACKNOWLEDGED | KONKORD +{rep} | BESTÄTIGT |
| [game.js](../src/game/game.js) | No | Inspection refused. Concord standing {rep}. | Inspection refused. | Kontrolle verweigert. Concord-Ansehen {rep}. | Kontrolle verweigert. |
| [game.js](../src/game/game.js) | No | CONCORD {rep} | SCAN REFUSED | KONKORD {rep} | SCAN VERWEIGERT |
| [game.js](../src/game/game.js) | No | Busted by {patrol}: {units} units of syndicate cargo seized, {fine} fine, Concord standing {rep}.{note} | Busted by {patrol}: {units} units seized, {fine} fine.{note} | Von {patrol} erwischt: {units} Einheiten Syndikatsfracht beschlagnahmt, {fine} Bußgeld, Concord-Ansehen {rep}.{note} | Von {patrol} erwischt. {units} Einheiten beschlagnahmt, {fine} Bußgeld.{note} |
| [missions.js](../src/game/missions.js) | No | Ace warrant confirmed — {rep} registry rep. | Ace warrant confirmed. | Ass-Kopfgeld bestätigt – +{rep} Ansehen im Register. | Kopfgeld für ein Ass bestätigt. |
| [ui.js](../src/game/ui.js) | No | This dock did not report your arrival. Ledger: {credits} paid to date | This dock did not report your arrival. | Dieses Dock hat deine Ankunft nicht gemeldet. Bisher gezahlt: {credits} | Dieses Dock hat deine Ankunft nicht gemeldet. |
| [ui.js](../src/game/ui.js) | No | — the smuggler's den is open to you. | The smuggler's den is open to you. | – du hast Zugang zum Schwarzmarkt. | Du hast Zugang zum Schwarzmarkt. |
| [ui.js](../src/game/ui.js) | No | — {credits} more buys the den. | *Removed* | – nach weiteren {credits} erhältst du Zugang zum Schwarzmarkt. | *Removed* |
| [ui.js](../src/game/ui.js) | No | The station took your landing, but the ledger has no manifest for you. Pay the berth fee — or launch back into space. | No manifest on file. | Die Station hat dich landen lassen, aber im Register fehlt dein Manifest. Zahl die Liegegebühr — oder starte wieder ins All. | Kein Manifest hinterlegt. |
| [ui.js](../src/game/ui.js) | No | Covers this arrival · ledger credit toward the den | For this arrival only | Gilt für diesen Aufenthalt · zählt für den Zugang zum Schwarzmarkt | Nur für diese Landung |
| [ui.js](../src/game/ui.js) | No | You have {credits} — not enough. Launch to leave. | Insufficient funds · {credits} available | Deine {credits} reichen nicht für die Liegegebühr. Du kannst wieder starten. | Guthaben reicht nicht · {credits} verfügbar |

## C · Monitor and recovery messages

| Source | Voiced | English before | English after | German before | German after |
| --- | --- | --- | --- | --- | --- |
| [game.js](../src/game/game.js) | No | Not enough energy to fire. Let the capacitor recharge. | Not enough energy to fire. | Nicht genug Energie zum Feuern. Lass den Energiespeicher aufladen. | Zu wenig Energie zum Feuern. |
| [game.js](../src/game/game.js), [careerLoot.js](../src/game/careerLoot.js) | No | Your cargo hold is full. Sell or jettison cargo to make room. | Cargo hold full. | Dein Frachtraum ist voll. Verkaufe Fracht oder wirf sie ab, um Platz zu schaffen. | Frachtraum voll. |
| [game.js](../src/game/game.js) | No | This fire group has no weapons. Switch groups or fit weapons at a station. | No weapons in this fire group. | Diese Feuergruppe hat keine Waffen. Wechsle die Gruppe oder rüste an einer Station Waffen aus. | Keine Waffen in dieser Feuergruppe. |
| [game.js](../src/game/game.js) | No | Point defence is cooling down. It will fire again when ready. | Point defence is cooling down. | Die Punktverteidigung kühlt ab. Sie feuert wieder, sobald sie bereit ist. | Punktabwehr kühlt ab. |
| [game.js](../src/game/game.js) | No | Identity offline. Cut thrust and avoid weapons or beams to cool your signature. | Identity offline. | Dein Transponder ist ausgeschaltet. Drossle den Schub und benutze keine Waffen oder Werkzeuge, damit du auf Sensoren weniger auffällst. | Kennung offline. |
| [game.js](../src/game/game.js) | No | Identity online. Sensors can resolve your ship at full range. | Identity online. | Dein Transponder sendet. Andere Schiffe können dich auf volle Sensorreichweite identifizieren. | Kennung online. |
| [game.js](../src/game/game.js) | No | SURRENDERED · RUNNING · HIT TO DISABLE | SURRENDERED · RUNNING | ERGEBEN · FLIEHT · TREFFER LEGT IHN LAHM | ERGEBEN · FLIEHT |
| [game.js](../src/game/game.js) | No | GOLD FOUND · Free cargo space to collect it | GOLD FOUND · CARGO FULL | GOLD GEFUNDEN · Schaffe Frachtraum zum Einsammeln | GOLD GEFUNDEN · FRACHTRAUM VOLL |
| [game.js](../src/game/game.js) | No | Hyperdrive requires a clear vector: align your ship with the nav point. | Ship not aligned with jump target. | Richte das Schiff auf dein Navigationsziel aus, um den Hyperdrive zu starten. | Schiff nicht auf Sprungziel ausgerichtet. |
| [game.js](../src/game/game.js) | No | Close the last stretch on normal engines. | Too close for hyperdrive. | Schließe das letzte Stück mit normalem Antrieb ab. | Zu nah für den Hyperantrieb. |
| [game.js](../src/game/game.js) | No | Approach the wreck on normal engines. | Too close for hyperdrive. | Nähere dich dem Wrack mit normalem Antrieb. | Zu nah für den Hyperantrieb. |
| [game.js](../src/game/game.js) | No | Hold within scan range until the boarding party is aboard. | Boarding party en route. | Bleib in Scanreichweite, bis das Enterkommando an Bord ist. | Enterkommando unterwegs. |
| [careerLoot.js](../src/game/careerLoot.js) | No | Move clear before collecting dropped cargo. | Dropped cargo too close. | Entferne dich zuerst, bevor du abgeworfene Fracht einsammelst. | Abgeworfene Fracht zu nah. |
| [explorationData.js](../src/game/explorationData.js) | No | Triangulation complete. You can target the wreck from the ship journal. | Triangulation complete. | Peilung abgeschlossen. Du kannst das Wrack im Bordlogbuch anvisieren. | Peilung abgeschlossen. |
| [explorationData.js](../src/game/explorationData.js) | No | Three bearings reveal the final position in deep space. | Wreck located in deep space. | Drei Peilungen ergeben die letzte Position im freien Raum. | Wrack im freien Raum geortet. |

## D · Port contacts and passage discoveries

| Source | Voiced | English before | English after | German before | German after |
| --- | --- | --- | --- | --- | --- |
| [acheronReach.js](../src/game/acheronReach.js) · lale-fras | Yes | We buy drive spares and sell reclaimed metal. Unity takes steel by the hold. Approach Breaker’s Arc over the broken rib and the tow has room to swing. | I bent a tow bar at Breaker’s Arc last week. That broken rib sticks out farther than it looks. | Wir kaufen Ersatzteile für Antriebe und verkaufen geborgenes Metall. Unity nimmt ganze Laderäume voll Stahl ab. Flieg Breaker’s Arc über die gebrochene Strebe an. So hat der Schleppzug beim Schwenken genug Platz. | Letzte Woche hab ich mir am Breaker’s Arc die Schleppstange verbogen. Die gebrochene Strebe ragt weiter raus, als man denkt. |
| [acheronReach.js](../src/game/acheronReach.js) · mira-bas | Yes | A test pod went missing at the far end of the Dead Straight. Read its two stored bearings and you can follow the old Morrow flight. | We lost a test pod on the Morrow run, at the far end of the Dead Straight. Nobody ever went looking. | Am anderen Ende des Dead Straight ist eine Messkapsel verloren gegangen. Lesen Sie die beiden gespeicherten Peilungen aus, dann können Sie den alten Kurs nach Morrow fliegen. | Beim Flug nach Morrow ist uns am Ende des Dead Straight eine Messkapsel verloren gegangen. Gesucht hat sie nie jemand. |
| [acheronReach.js](../src/game/acheronReach.js) · nis-kern | Yes | Water comes from Braidwater. We ship Protein out. Unmoored feeds a carrier full of families and buys whatever our tanks can grow. | I tend six Protein tanks. The families on Unmoored could empty twice that many. | Unser Wasser kommt aus Braidwater. Dafür liefern wir Protein. In Unmoored leben ganze Familien an Bord eines Trägers. Die kaufen uns alles ab, was in unseren Becken wächst. | Ich betreue sechs Proteinbecken. Die Familien auf Unmoored würden doppelt so viele leer essen. |
| [acheronReach.js](../src/game/acheronReach.js) · ari-tovin | Yes | The old flight deck takes passengers. Habitation crews collect parts and provisions at the cargo collar. Verdant is our nearest food supplier. | I meet the freighter from Verdant on the old flight deck. The kids always ask if there’s fruit. | Die Passagiere gehen auf dem alten Flugdeck von Bord. Ersatzteile und Proviant holen die Leute aus den Wohnmodulen an der Frachtschleuse ab. Verdant ist unser nächster Lebensmittellieferant. | Ich nehme den Frachter aus Verdant auf dem alten Flugdeck in Empfang. Die Kinder fragen jedes Mal, ob es Obst gibt. |
| [heliosMarch.js](../src/game/heliosMarch.js) · mara-quill | Yes | Bulk ships unload here and local crews split the cargo. The machinery shops on Siltbank sell the finished parts. Dovetail pays for them. | I’ve got three crews waiting on one freighter. They all want the parts from Siltbank. | Hier entladen die Großfrachter. Die Besatzungen vor Ort teilen die Ladung auf. Siltbanks Werkstätten verkaufen fertige Maschinenteile. In Dovetail werden sie gebraucht. | Bei mir warten drei Mannschaften auf denselben Frachter. Alle wollen die Teile aus Siltbank. |
| [heliosMarch.js](../src/game/heliosMarch.js) · elias-neve | Yes | The liner crews come ashore here. They buy food and luxuries before the shuttles leave for Horizon Drift. | I can tell when the Horizon Drift shuttle’s late. My bar fills up in minutes. | Hier gehen die Besatzungen der Passagierschiffe von Bord. Sie kaufen Vorräte und Luxusgüter, bevor die Shuttles nach Horizon Drift ablegen. | Wenn das Shuttle nach Horizon Drift Verspätung hat, merke ich das sofort. Dann ist bei mir an der Bar jeder Hocker besetzt. |
| [heliosMarch.js](../src/game/heliosMarch.js) · sana-veyr | Yes | When a liner is late, the Halcyon kitchens still have to feed everyone. Protein and luxuries sell quickly here. | Another late liner. How am I supposed to feed half of Halcyon on one crate of Protein? | Auch wenn ein Passagierschiff verspätet ist, müssen Halcyons Küchen alle versorgen. Protein und Luxusgüter verkaufen sich hier schnell. | Schon wieder hat ein Linienschiff Verspätung. Wie soll ich mit einer Kiste Protein halb Halcyon satt kriegen? |
| [heliosMarch.js](../src/game/heliosMarch.js) · ren-cair | Yes | Our rescue crews marked two distress relays in the Outer Fork. A close scan of both gives you the bearings for the old Siltbank passage. | My crews found two distress relays in the Outer Fork. Both still call out to Siltbank. | Unsere Rettungscrews haben zwei Notfunkrelais in Outer Fork markiert. Scanne beide aus der Nähe, um den alten Sprungkurs nach Siltbank zu ermitteln. | Meine Leute haben in Outer Fork zwei Notfunkrelais gefunden. Beide funken immer noch nach Siltbank. |
| [meridianCore.js](../src/game/meridianCore.js) · ida-tell | Yes | Come round Tenon on the shadow side. The last frame in the reserve still has its transfer craft. Read the recorder under the engine and you can plot its passage to Acheron. | I used to service that old shuttle in Tenon’s shadow. They say it flew a secret run to Acheron. | Flieg auf der Schattenseite um Tenon herum. Im letzten Gestell der Reserve liegt noch das alte Zubringerschiff. Unter seinem Triebwerk sitzt der Flugschreiber. Daraus bekommst du den Sprungkurs nach Acheron. | Den alten Zubringer im Schatten von Tenon hab ich früher gewartet. Der soll mal heimlich nach Acheron geflogen sein. |
| [meridianCore.js](../src/game/meridianCore.js) · elin-rua | Yes | The colony makes Medigel. Bring us clean water. The clinic sends chilled pallets through Thalassa and the fleet buys them at Bulwark. | I’ve got a whole shift waiting to pack Medigel. We’re short of clean water again. | Die Kolonie stellt Medigel her. Wir brauchen sauberes Wasser. Die Klinik verschickt Kühlpaletten über Thalassa. In Bulwark kauft die Flotte sie auf. | Die ganze Schicht wartet darauf, Medigel zu verpacken. Uns fehlt schon wieder sauberes Wasser. |
| [meridianCore.js](../src/game/meridianCore.js) · ottil-veen | Yes | Two drums survived at the Ash Index. The pale stripe marks the muster duplicate. The charcoal drum contains the old salvage rolls. | I’d give a month’s pay for the muster roll from the Ash Index. My father’s name might be on it. | Am Ash Index sind zwei Speichertrommeln erhalten. Die mit dem hellen Streifen enthält die Abschrift der Musterrolle. In der dunkelgrauen liegen die alten Bergungsverzeichnisse. | Für die Musterrolle vom Ash Index würde ich einen Monatslohn geben. Vielleicht steht mein Vater drauf. |
| [meridianCore.js](../src/game/meridianCore.js) · corin-noll | Yes | Crownlight finishes the lots. Liner crews buy them for Meridian Prime and Horizon Drift. I pay well for fresh provisions before each auction. | I pay well for fresh food on auction days. Hungry bidders leave early. | In Crownlight bekommen die Stücke ihren letzten Schliff. Die Besatzungen der Linienschiffe kaufen sie für Meridian Prime und Horizon Drift. Vor jeder Auktion zahle ich gut für frischen Proviant. | An Auktionstagen zahle ich gut für frischen Proviant. Wer Hunger hat, geht früher heim. |
| [paleSurvey.js](../src/game/paleSurvey.js) · oss-perrin | Yes | Full tanks leave our high couplings for Handshake Pier. Buy water at Whitewater if you can find a tanker slot. The empties come back with pump spares. | Every tank at Whitewater is full to the brim. Where are all the tankers? | Von unseren oberen Anschlüssen gehen volle Tanks nach Handshake Pier. Wenn du einen Verladeplatz bekommst, kauf dein Wasser hier bei Whitewater. Auf dem Rückweg bringen die Tanker Ersatzteile für unsere Pumpen mit. | Hier in Whitewater sind alle Wassertanks randvoll. Wo bleiben die Tanker? |
| [paleSurvey.js](../src/game/paleSurvey.js) · rae-gonto | Yes | One range clock came loose. Its log and the two timing buoys still agree on a Longwatch bearing. All three are on the sky side of Vernier. | We lost a clock above Vernier. I still get the same Longwatch bearing from it as I do from both buoys. | Eine Uhr hat sich auf der Messstrecke losgerissen. Ihr Protokoll und die beiden Zeitbojen ergeben noch immer dieselbe Peilung nach Longwatch. Alle drei findest du auf der weltraumzugewandten Seite von Vernier. | Über Vernier hat sich eine Uhr losgerissen. Für Longwatch kriege ich damit immer noch dieselbe Peilung wie mit den beiden Bojen. |
| [paleSurvey.js](../src/game/paleSurvey.js) · mei-val | Yes | One sampler drifted clear of the Petrel ice. Scan its recorder on the outside of the plume. It came in on an unlisted bearing from Torchline. | One of my samplers drifted out of the plume at Petrel. How did it get here from Torchline? | Ein Probensammler ist aus Petrels Eisfontäne herausgetrieben. Scanne seinen Flugschreiber am äußeren Rand der Fontäne. Er kam von Torchline auf einem Kurs, der in keiner Karte steht. | Einer meiner Probensammler treibt jetzt außerhalb der Eisfontäne von Petrel. Wie ist der bloß von Torchline hierhergekommen? |
| [paleSurvey.js](../src/game/paleSurvey.js) · jules-kell | Yes | Our receivers need new Electronics. Bring provisions on the same run. We keep the outer boom quiet when a courier comes in. | I spend half my watch coaxing that receiver back to life. We need new electronics. | Unsere Empfänger brauchen neue Elektronik. Bringen Sie auf dem Flug bitte auch Proviant mit. Wenn ein Kurier anfliegt, halten wir am äußeren Ausleger Funkstille. | Die halbe Wache bin ich damit beschäftigt, den Empfänger wieder zum Laufen zu bringen. Wir brauchen neue Elektronik. |
| [redwakeExpanse.js](../src/game/redwakeExpanse.js) · vitti-dall | Yes | Go down the deep cut to see both scales. We sell ore straight off the upper deck. The furnaces at Ember Quarry buy raw loads. | I weigh every load that leaves the upper deck. Most of it’s ore for Ember Quarry. | Flieg in den tiefen Einschnitt, dann siehst du beide Waagen. Wir verkaufen das Erz direkt am oberen Deck. Die Schmelzöfen von Ember Quarry nehmen ganze Ladungen Roherz ab. | Ich wiege jede Ladung, die vom Oberdeck geht. Meistens ist es Erz für Ember Quarry. |
| [redwakeExpanse.js](../src/game/redwakeExpanse.js) · lis-aru | Yes | A released shuttle left a distress pod just past the neutral marker. Its pilot flew relief into Watchfire. The backup recorder still holds the route. | I saw a distress pod just past the neutral marker. I’d swear it came off the Watchfire relief shuttle. | Ein freigegebenes Shuttle hat kurz hinter der neutralen Markierung eine Notrufkapsel zurückgelassen. Sein Pilot ist Hilfseinsätze nach Watchfire geflogen. Auf dem Ersatzrekorder ist der Kurs noch gespeichert. | Gleich hinter der neutralen Markierung hab ich eine Notrufkapsel gesehen. Ich könnte schwören, die stammt vom Hilfsshuttle nach Watchfire. |
| [redwakeExpanse.js](../src/game/redwakeExpanse.js) · orin-mae | Yes | Follow Deadwater on the far side of Anchor. The old passive marker carries our return from Ember Drift. Leave the lit approach to the tug. | We came back from Ember Drift through Deadwater. That old marker behind Anchor was still there. | Folge der Deadwater-Route auf der Rückseite von Anchor. Die alte passive Bake hat unseren Rückflug von Ember Drift aufgezeichnet. Lass den beleuchteten Anflug für den Schlepper frei. | Wir sind von Ember Drift über Deadwater zurückgekommen. Die alte Bake hinter Anchor war immer noch da. |
| [genericStationPorts.js](../src/game/genericStationPorts.js) · sela-orr | Yes | The glass gardens are open to flight crews between shifts. The market pays well for fresh supplies. | I open the glass gardens early for the night shift. Some of those pilots sleep right through sunrise. | Die Glasgärten stehen Flugbesatzungen zwischen den Schichten offen. Der Markt zahlt gut für frische Vorräte. | Für die Nachtschicht mache ich die Glasgärten früher auf. Manche Piloten verschlafen glatt den Sonnenaufgang. |
| [genericStationPorts.js](../src/game/genericStationPorts.js) · ira-venn | Yes | Take the garden walk while the deck crews turn your ship around. Fresh provisions sell well here. | My regulars used to come for the gardens. Now they come for the fresh bread. | Spazieren Sie durch die Gärten, während die Deckmannschaft Ihr Schiff abfertigt. Frische Vorräte verkaufen sich hier gut. | Früher kamen meine Stammgäste wegen der Gärten. Heute kommen sie wegen des frischen Brots. |
| [genericStationPorts.js](../src/game/genericStationPorts.js) · juno-reed | Yes | Take the upper promenade if you have an hour. The terrace kitchens are buying fresh provisions. | I’ve got a wedding on the upper terrace tonight. The kitchen’s asking for fresh supplies. | Wenn Sie eine Stunde Zeit haben, nehmen Sie die obere Promenade. Die Terrassenküchen kaufen frische Vorräte. | Heute Abend habe ich eine Hochzeit auf der oberen Terrasse. Die Küche braucht noch frische Vorräte. |
| [heliosMarch.js](../src/game/heliosMarch.js) | No | An old distress relay holds half of the Kestrel evacuation vector. Scan both cleft relays at close range. | This relay still carries half the Kestrel evacuation vector. | Ein altes Notfunkrelais speichert die Hälfte des Evakuierungskurses von Kestrel. Scanne beide Relais in der Spalte aus der Nähe. | Auf diesem Relais ist noch die Hälfte des Evakuierungskurses von Kestrel gespeichert. |
| [meridianCore.js](../src/game/meridianCore.js) | No | Scan the recorder under the open engine cowling to recover the transfer pilot’s Acheron bearing. | The recorder under the open cowling still holds a bearing to Acheron. | Scanne den Flugschreiber unter der offenen Triebwerkshaube. Er enthält die Peilung des Transferpiloten nach Acheron. | Der Flugschreiber unter der offenen Triebwerkshaube enthält noch eine Peilung nach Acheron. |
| [acheronReach.js](../src/game/acheronReach.js) | No | Scan the detached module beside the last range gate. Its two stored reference fixes resolve a bearing for Morrow. | The pod by the last gate recorded a bearing to Morrow. | Scanne das abgetrennte Modul neben dem letzten Streckentor. Seine beiden Referenzpunkte ergeben eine Peilung nach Morrow. | Die Kapsel am letzten Tor hat eine Peilung nach Morrow aufgezeichnet. |
| [paleSurvey.js](../src/game/paleSurvey.js) | No | Read the first fixed timing reference. The second buoy and loose clock are on the same baseline. | The first timing buoy is still ticking. | Lies die erste feste Zeitreferenz aus. Die zweite Boje und die losgerissene Uhr liegen auf derselben Messlinie. | Die erste Zeitboje tickt noch. |
| [paleSurvey.js](../src/game/paleSurvey.js) | No | Read the second reference time near the far end of the Vernier baseline. | The second buoy marks the far end of the Vernier baseline. | Lies die zweite Referenzzeit am hinteren Ende der Vernier-Messlinie aus. | Die zweite Boje markiert das Ende der Messstrecke von Vernier. |
| [paleSurvey.js](../src/game/paleSurvey.js) | No | The backup log records the missing phase difference. Compare it with both range buoys. | The backup log still holds the missing phase difference. | Das Ersatzprotokoll enthält die fehlende Phasendifferenz. Vergleiche sie mit den Daten beider Messbojen. | Im Ersatzprotokoll steht noch die fehlende Phasendifferenz. |
| [paleSurvey.js](../src/game/paleSurvey.js) | No | Scan the detached sampler for its previous flight log and the natural opening toward Torchline. | The loose sampler last flew in from Torchline. | Scanne die losgerissene Sonde. Ihr Flugprotokoll führt zur natürlichen Passage nach Torchline. | Die losgerissene Sonde kam zuletzt aus Torchline. |
| [redwakeExpanse.js](../src/game/redwakeExpanse.js) | No | Scan the relief pilot’s abandoned pod to read the return bearing for Watchfire. | The abandoned pod holds a relief pilot’s return bearing to Watchfire. | Scanne die aufgegebene Kapsel des Hilfsflugs. Sie enthält die Rückflugpeilung nach Watchfire. | In der verlassenen Kapsel ist der Rückkurs eines Hilfsflugs nach Watchfire gespeichert. |
| [redwakeExpanse.js](../src/game/redwakeExpanse.js) | No | Scan the old passive marker in Anchor’s shadow. Its maintenance log holds a quiet bearing to Ember Drift. | The marker in Anchor’s shadow logged a crossing to Ember Drift. | Scanne die alte passive Markierung im Schatten von Anchor. Ihr Wartungsbuch enthält einen unbewachten Kurs nach Ember Drift. | Die Bake im Schatten von Anchor hat einen Flug nach Ember Drift aufgezeichnet. |
| [sectorModel.js](../src/game/sectorModel.js) | No | Scan the flight recorder of an old foundry tender as a tug rotates its salvaged framework clear. | A tug has rolled the foundry tender over. Its flight recorder is intact. | Scanne den Flugschreiber des alten Gießereitenders, wenn der Schlepper sein Gerippe freidreht. | Ein Schlepper hat den Gießereitender umgedreht. Der Flugschreiber ist intakt. |

## E · Bar replies

| Source | Voiced | English before | English after | German before | German after |
| --- | --- | --- | --- | --- | --- |
| [ui.js](../src/game/ui.js) · dialogueResponse.0 | No | You still have {title} on your slate. Check the contract for the next step before you launch. | You've still got {title} to finish. | Der Auftrag {title} steht noch auf deiner Liste. Prüfe vor dem Start den nächsten Schritt. | Du hast {title} noch offen. |
| [ui.js](../src/game/ui.js) · dialogueResponse.1 | No | There are {count} live postings on the local board. Read the route and risks before you put down a bond. | {count} jobs on the board today. | Auf der lokalen Tafel hängen {count} aktuelle Aufträge. Lies Route und Risiken, bevor du Kaution hinterlegst. | Heute hängen {count} Aufträge am Brett. |
| [ui.js](../src/game/ui.js) · dialogueResponse.2 | Yes | Nothing fresh is posted right now. Check back after the board turns over. | Nothing new on the board. | Im Moment hängt nichts Neues aus. Schau wieder vorbei, wenn die Tafel neu bestückt ist. | Nichts Neues am Brett. |
| [ui.js](../src/game/ui.js) · dialogueResponse.3 | Yes | No clean margin stands out on the prices we know. Visit another port and bring back a fresh quote. | Nothing worth hauling from here, as far as I know. | Bei den bekannten Preisen zeichnet sich keine sichere Marge ab. Besuche einen anderen Hafen und bring ein frisches Angebot mit. | Soweit ich weiß, lohnt sich von hier aus gerade keine Fuhre. |
| [ui.js](../src/game/ui.js) · dialogueResponse.5 | Yes | Back already? Your contract is still active. If the situation changed, the board has the current details. | Back already? Your job's still open. | Schon wieder da? Dein Auftrag läuft noch. Wenn sich etwas geändert hat, findest du die aktuellen Details an der Tafel. | Schon wieder da? Dein Auftrag ist noch offen. |

## F · Distress calls and escort cards

| Source | Voiced | English before | English after | German before | German after |
| --- | --- | --- | --- | --- | --- |
| [distressData.js](../src/game/distressData.js) | No | Trap sprung · fight or break off | Ambush | Falle offen · kämpfen oder abdrehen | Hinterhalt |
| [distressData.js](../src/game/distressData.js) | No | Check the call · signature does not match the manifest | Signature mismatch | Funk prüfen · Signatur passt nicht zur Fracht | Signatur stimmt nicht überein |
| [distressData.js](../src/game/distressData.js) | No | Dispute over {wreckName} · negotiate or take a side | Dispute over {wreckName} | Streit um {wreckName} · verhandeln oder Partei ergreifen | Streit um {wreckName} |
| [distressData.js](../src/game/distressData.js) · dialogue.debris.scene-tail | Yes | Come alongside, drop your beacons, and we will follow your trail. | We need a trail of beacons through the debris. | Komm längsseits, dann wirf deine Bojen — wir hängen uns an deine Spur. | Wir brauchen eine Bojenspur durch die Trümmer. |
| [distressData.js](../src/game/distressData.js) · dialogue.convoy.weak | Yes | Nothing but static. Get closer and we can talk. | I can barely hear you. | Nur noch Rauschen. Komm näher ran, dann können wir reden. | Ich kann dich kaum hören. |
| [distressData.js](../src/game/distressData.js) · dialogue.power.charged | No | Your capacitor reads {charge}. {energy} of that gets our reactor going again. | {energy} from your capacitor gets us going. | Dein Kondensator zeigt {charge}. {energy} davon bringen unseren Reaktor wieder in Gang. | Mit {energy} aus deinem Kondensator kommen wir wieder in Gang. |
| [distressData.js](../src/game/distressData.js) · dialogue.power.low | No → Yes | Your capacitor only reads {charge}. That will not restart our reactor. | That's not enough to restart us. | Dein Kondensator zeigt nur {charge}. Das reicht nicht für unseren Reaktor. | Das reicht nicht, um den Reaktor zu starten. |
| [distressData.js](../src/game/distressData.js) · dialogue.debris.joined | No → Yes | We are on your trail. Hull {hull}%, storm in {clock}. If you go wide, we see the metal too late. | We're right behind you. | Wir hängen an deiner Spur. Hülle {hull}%, Sturm in {clock}. Wenn du zu weit rausfliegst, sehen wir die Brocken zu spät. | Wir sind direkt hinter dir. |
| [distressData.js](../src/game/distressData.js) · dialogue.debris.waiting | No → Yes | We are holding position — our nav is dead. Come alongside and we do this together. Hull {hull}%, storm in {clock}. | We're holding here. Can you come alongside? | Wir halten Position — unser Nav ist tot. Komm längsseits, dann legen wir die Spur zusammen. Hülle {hull}%, Sturm in {clock}. | Wir halten die Position. Kannst du längsseits kommen? |
| [distressData.js](../src/game/distressData.js) | No | Follow the beacons until the transport can jump clear | Escort to open space | Bojen folgen, bis der Frachter draußen springen kann | Geleit ins freie All |
| [distressData.js](../src/game/distressData.js) | No | Come alongside, then lay the beacons for the trail | Lay a beacon trail | Längsseits gehen, dann die Bojen für die Spur legen | Bojenspur legen |
| [distressData.js](../src/game/distressData.js) | No | Solar front in {clock} after handover · jump only outside | Solar front · {clock} from handover | Sonnenfront in {clock} ab Übergabe · Sprung nur draußen | Sonnenfront · {clock} ab Übergabe |
| [distressData.js](../src/game/distressData.js) | No | Straying off the trail damages you and the transport | Debris outside the trail | Vom Kurs abkommen beschädigt dich und den Frachter | Trümmer abseits der Spur |
| [distressData.js](../src/game/distressData.js) · dialogue.jettison.full | Yes | Your hold is full — make room and come back. | Your hold is full. | Dein Laderaum ist voll — schaff Platz und komm wieder. | Dein Frachtraum ist voll. |
| [distressEvents.js](../src/game/distressEvents.js) | No | Bearing taken. Coordinates are in the journal, jump with J. | Distress coordinates logged. | Peilung übernommen. Koordinaten im Logbuch, Sprung mit J. | Notrufkoordinaten gespeichert. |
| [distressEvents.js](../src/game/distressEvents.js) | No | The signal is too weak. Follow it from the ship journal. | Signal too weak. | Der Notruf ist zu schwach. Folge dem Signal im Logbuch. | Signal zu schwach. |
| [distressEvents.js](../src/game/distressEvents.js) · chooseDistress.escape.showPilotLine.1 | Yes | Vector received. We are holding position in the field — come alongside and we are on your trail. | Vector received. Holding position in the field. | Kurs empfangen. Wir halten Position im Feld — komm längsseits, dann hängen wir uns an deine Spur. | Kurs empfangen. Wir halten die Position im Feld. |
| [distressEvents.js](../src/game/distressEvents.js) | No | Handover · solar front in {burstClock} · stay on the trail | Handover · solar front in {burstClock} | Übergabe · Sonnenfront in {burstClock} · bleib auf der Spur | Übergabe · Sonnenfront in {burstClock} |
| [distressEvents.js](../src/game/distressEvents.js) | No | Solar front in {burstClock} · clock starts when you are alongside | Solar front · {burstClock} from handover | Sonnenfront in {burstClock} · Uhr startet, wenn du längsseits bist | Sonnenfront · {burstClock} ab Übergabe |
| [distressEvents.js](../src/game/distressEvents.js) | No | Hold full · make room first. | Cargo hold full. | Laderaum voll · erst Platz schaffen. | Frachtraum voll. |
| [distressEvents.js](../src/game/distressEvents.js) | No | The solar front is taking the beacons. The course is yours now. | Beacon signal fading. | Die Sonnenfront erreicht die Bojen. Der Kurs liegt jetzt bei dir. | Bojensignal wird schwächer. |
| [distressData.js](../src/game/distressData.js) · dialogue.disabled.short.0 | No | I need {parts} units of parts, and I have none. A repair drone would do it too — or you come aboard and help with the repairs. | {parts} units of parts and we're running again. | Ich brauche {parts} Einheiten Ersatzteile, und ich habe keine. Eine Reparaturdrohne tut es auch — oder du kommst selbst rüber und hilfst bei der Reparatur. | Noch {parts} Einheiten Ersatzteile, dann läuft alles wieder. |
| [distressData.js](../src/game/distressData.js) · dialogue.disabled.short.1 | Yes | I need one unit of parts, and I have none. A repair drone would do it too — or you come aboard and help with the repairs. | One unit of parts and we're running again. | Ich brauche eine Einheit Ersatzteile, und ich habe keine. Eine Reparaturdrohne tut es auch — oder du kommst selbst rüber und hilfst bei der Reparatur. | Eine Einheit Ersatzteile, dann läuft alles wieder. |
| [distressData.js](../src/game/distressData.js) · dialogue.disabled.supplied.0 | No → Yes | You have the {parts} units aboard, right? A repair drone would do it too — or you come aboard and help with the repairs. | You've got the parts? Then we're running again. | Du hast die {parts} Einheiten an Bord, oder? Eine Reparaturdrohne tut es auch — oder du kommst selbst rüber und hilfst bei der Reparatur. | Du hast die Teile? Dann kommen wir hier weg. |
| [distressData.js](../src/game/distressData.js) · dialogue.disabled.supplied.1 | Yes | You have the one unit aboard, right? A repair drone would do it too — or you come aboard and help with the repairs. | You've got the parts? Then we're running again. | Du hast die eine Einheit an Bord, oder? Eine Reparaturdrohne tut es auch — oder du kommst selbst rüber und hilfst bei der Reparatur. | Du hast die Teile? Dann kommen wir hier weg. |

## Voice script changes

All 4,336 IDs remain. Of the 139 changed IDs, 87 remain voiced, 4 became eligible for speech and 48 remain silent. No IDs were added or removed. The lists below give the exact IDs in [the script](../authoring/voice/script.json).

### Voiced before and after (87)

```text
ari-tovin.acheronreach.ari-tovin.lines.0
ari-tovin.ui.dialogueresponse.2
ari-tovin.ui.dialogueresponse.3
ari-tovin.ui.dialogueresponse.5
corin-noll.meridiancore.corin-noll.lines.0
corin-noll.ui.dialogueresponse.2
corin-noll.ui.dialogueresponse.3
corin-noll.ui.dialogueresponse.5
elias-neve.heliosmarch.elias-neve.lines.0
elias-neve.ui.dialogueresponse.2
elias-neve.ui.dialogueresponse.3
elias-neve.ui.dialogueresponse.5
elin-rua.meridiancore.elin-rua.lines.0
elin-rua.ui.dialogueresponse.2
elin-rua.ui.dialogueresponse.3
elin-rua.ui.dialogueresponse.5
ida-tell.meridiancore.ida-tell.lines.0
ida-tell.ui.dialogueresponse.2
ida-tell.ui.dialogueresponse.5
ira-venn.genericstationports.ira-venn.lines.0
jules-kell.palesurvey.jules-kell.lines.0
jules-kell.ui.dialogueresponse.2
jules-kell.ui.dialogueresponse.3
jules-kell.ui.dialogueresponse.5
juno-reed.genericstationports.juno-reed.lines.0
lale-fras.acheronreach.lale-fras.lines.0
lale-fras.ui.dialogueresponse.2
lale-fras.ui.dialogueresponse.3
lale-fras.ui.dialogueresponse.5
lis-aru.redwakeexpanse.lis-aru.lines.0
lis-aru.ui.dialogueresponse.2
lis-aru.ui.dialogueresponse.5
mara-quill.heliosmarch.mara-quill.lines.0
mara-quill.ui.dialogueresponse.2
mara-quill.ui.dialogueresponse.3
mara-quill.ui.dialogueresponse.5
mara.ui.dialogueresponse.2
mara.ui.dialogueresponse.3
mara.ui.dialogueresponse.5
mei-val.palesurvey.mei-val.lines.0
mei-val.ui.dialogueresponse.2
mei-val.ui.dialogueresponse.5
mira-bas.acheronreach.mira-bas.lines.0
mira-bas.ui.dialogueresponse.2
mira-bas.ui.dialogueresponse.5
nis-kern.acheronreach.nis-kern.lines.0
nis-kern.ui.dialogueresponse.2
nis-kern.ui.dialogueresponse.3
nis-kern.ui.dialogueresponse.5
orin-mae.redwakeexpanse.orin-mae.lines.0
orin-mae.ui.dialogueresponse.2
orin-mae.ui.dialogueresponse.5
oss-perrin.palesurvey.oss-perrin.lines.0
oss-perrin.ui.dialogueresponse.2
oss-perrin.ui.dialogueresponse.3
oss-perrin.ui.dialogueresponse.5
ottil-veen.meridiancore.ottil-veen.lines.0
ottil-veen.ui.dialogueresponse.2
ottil-veen.ui.dialogueresponse.5
paul.ui.dialogueresponse.2
paul.ui.dialogueresponse.5
rae-gonto.palesurvey.rae-gonto.lines.0
rae-gonto.ui.dialogueresponse.2
rae-gonto.ui.dialogueresponse.5
ren-cair.heliosmarch.ren-cair.lines.0
ren-cair.ui.dialogueresponse.2
ren-cair.ui.dialogueresponse.5
rin.ui.dialogueresponse.2
rin.ui.dialogueresponse.5
sana-veyr.heliosmarch.sana-veyr.lines.0
sana-veyr.ui.dialogueresponse.2
sana-veyr.ui.dialogueresponse.3
sana-veyr.ui.dialogueresponse.5
sela-orr.genericstationports.sela-orr.lines.0
sela-orr.ui.dialogueresponse.2
sela-orr.ui.dialogueresponse.3
sela-orr.ui.dialogueresponse.5
stock-distress.distressdata.dialogue.convoy.weak
stock-distress.distressdata.dialogue.debris.scene-tail
stock-distress.distressdata.dialogue.disabled.short.1
stock-distress.distressdata.dialogue.disabled.supplied.1
stock-distress.distressdata.dialogue.jettison.full
stock-distress.distressevents.choosedistress.escape.showpilotline.1
vitti-dall.redwakeexpanse.vitti-dall.lines.0
vitti-dall.ui.dialogueresponse.2
vitti-dall.ui.dialogueresponse.3
vitti-dall.ui.dialogueresponse.5
```

### Newly eligible for speech (4)

```text
stock-distress.distressdata.dialogue.debris.joined
stock-distress.distressdata.dialogue.debris.waiting
stock-distress.distressdata.dialogue.disabled.supplied.0
stock-distress.distressdata.dialogue.power.low
```

### Silent before and after (48)

```text
ari-tovin.ui.dialogueresponse.0
ari-tovin.ui.dialogueresponse.1
corin-noll.ui.dialogueresponse.0
corin-noll.ui.dialogueresponse.1
elias-neve.ui.dialogueresponse.0
elias-neve.ui.dialogueresponse.1
elin-rua.ui.dialogueresponse.0
elin-rua.ui.dialogueresponse.1
ida-tell.ui.dialogueresponse.0
ida-tell.ui.dialogueresponse.1
jules-kell.ui.dialogueresponse.0
jules-kell.ui.dialogueresponse.1
lale-fras.ui.dialogueresponse.0
lale-fras.ui.dialogueresponse.1
lis-aru.ui.dialogueresponse.0
lis-aru.ui.dialogueresponse.1
mara-quill.ui.dialogueresponse.0
mara-quill.ui.dialogueresponse.1
mara.ui.dialogueresponse.0
mara.ui.dialogueresponse.1
mei-val.ui.dialogueresponse.0
mei-val.ui.dialogueresponse.1
mira-bas.ui.dialogueresponse.0
mira-bas.ui.dialogueresponse.1
nis-kern.ui.dialogueresponse.0
nis-kern.ui.dialogueresponse.1
orin-mae.ui.dialogueresponse.0
orin-mae.ui.dialogueresponse.1
oss-perrin.ui.dialogueresponse.0
oss-perrin.ui.dialogueresponse.1
ottil-veen.ui.dialogueresponse.0
ottil-veen.ui.dialogueresponse.1
paul.ui.dialogueresponse.0
paul.ui.dialogueresponse.1
rae-gonto.ui.dialogueresponse.0
rae-gonto.ui.dialogueresponse.1
ren-cair.ui.dialogueresponse.0
ren-cair.ui.dialogueresponse.1
rin.ui.dialogueresponse.0
rin.ui.dialogueresponse.1
sana-veyr.ui.dialogueresponse.0
sana-veyr.ui.dialogueresponse.1
sela-orr.ui.dialogueresponse.0
sela-orr.ui.dialogueresponse.1
stock-distress.distressdata.dialogue.disabled.short.0
stock-distress.distressdata.dialogue.power.charged
vitti-dall.ui.dialogueresponse.0
vitti-dall.ui.dialogueresponse.1
```
