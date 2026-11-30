# Voidrunner galaxy model

The career expansion has a system, port and traffic roster in [galaxy-model.json](../authoring/galaxy-model.json). Its schedules reference the public gates in the [jump map](../authoring/universe-jump-map.json). The [universe design](UNIVERSE_LAYOUT.md) describes the five sectors, landmarks and local stories.

The model covers **50 systems, 168 charted bodies and fields, 89 landing ports, and 114 civilian services**. Helios Verge keeps its original five ports and two flight sites. Six prototype ports from Helios Verge now have their finished locations in other systems. Eight civilian ship families and their sixteen variants are scheduled alongside five existing hulls. All 50 systems have a security roster. Eighty services have a convoy escort rule.

## Landing and berths

Every port specifies its host, placement, finish and a concrete station variant, surface template or source mesh. A port above a planet or beside a field offers docking at the port. A surface or asteroid-attached port also gives the host a landing destination. The surface destinations in this model are:

| System | Landable body | Landing ports |
| --- | --- | --- |
| Helios Verge | Vesper and Azure Reach | Vesper Colony and Azure Reach |
| Thalassa | Rimewall | Tideglass Cooperative |
| Siltbank | Siltbank | Siltbank Colony and Netloft Workshop |
| Meridian | Meridian Prime | Meridian Prime |
| Spindle | The Spindle asteroid | Bonded Pier |
| Serein | Serein | Serein Colony |
| Crownlight | Crownlight | Crownlight City |
| Boreal | Boreal moon | Boreal |
| Redwake | Blackglass moon | Blackglass |
| Ember Drift | Kiln asteroid | Ember Quarry |
| Slatefall | Slategate asteroid | Slatefall Quarry and Claim Step |
| Coppercut | Talus asteroid | Coppercut Quarry |

The remaining port records assign orbital, free-orbit or formation approaches. At Triskel, the player can fly near Petrel’s plumes and dock at Triskel Annex in high orbit. Clean Berth uses a separate approach around Gull. The Crownfall Belt and Mourning Line remain flight areas.

| NPC berth class | Design length envelope in flight units | Service |
| --- | ---: | --- |
| Courier apron | 22 | Hermods or a similarly sized dispatch ship |
| Utility collar | 86 | Dvergr mining craft, Khepri tugs and Daedalus repair ships |
| Cargo crane berth | 212 | Portunus and Aegir freighters |
| Liquid coupling | 190 | Rán tankers and refinery variants |
| Passenger gangway | 178 | Theia ferries and sleepers |
| Capital cradle | 240 | Corvettes and frigates in specialized yards |

These are NPC design envelopes. Player pad access uses the existing landing rules. The Azure lift and Vesper ore hopper rendezvous are part of the trade model. Helios Verge uses its original local traffic and port geometry. At other ports, large cargo, tanker and passenger ships use exterior fixtures. The kilometre-long Concord cruiser assembles beyond Sentinel’s approach as part of an occasional fleet rotation. Unmoored Assembly uses the Concord carrier as its adaptation source, with a repurposed flight deck and new exterior service collars.

The model checks that the assets and berth classes exist and that assigned ships fit the class’s length envelope. The active exterior fixtures use the same hull sizes in the station scene, traffic routes and clearance checks, including the converted carrier at Unmoored.

## Traffic and security

Rates use ten active simulation minutes. A port-to-port service lists departures **per direction**. For example, 1.5 means a departure about every 6 minutes 40 seconds in each direction. A local work sortie lists **round trips**, so a Dvergr’s return from the workface belongs to its original departure. Every service identifies the exact hull, operator, ordered stops, public gate IDs, outbound manifest and backhaul. A life-support crate on a Hermod is a small parcel. Bulk water takes a tanker.

An escort rule specifies the faction, formation and which departures it joins. For example, Crosswind’s port transfer runs without attached escorts inside the protected cargo approaches. The Kestrel recovery tow takes an Artemis and a Tyr on every departure. Tripoint to Cinder takes a hired wing on every supply leg, and that wing stays outside the Blackglass corridor. Patrols have separate rates, home ports, formations and airspace. Needlepoint, Farwatch, Sidereal and Longwatch have no standing patrol. Protected rendezvous and local patrol boundaries are authored separately from faction standing.

Leave the larger economy on its timetable when a system is unloaded. When the pilot is present, stagger departures and stage the nearest leg that has a free compatible approach. Escorts count with their own group and the capital budget is one group at a time. The local caps are two civilian groups in quiet scenes, four in working scenes and six in hubs, alongside one or two patrol groups. Guided Helios tutorial encounters take priority.

## Material flows

The normal schedule pairs freight with a real buyer or working site, and return loads with an actual need. Empty hoppers, sterile containers and pressure vessels are useful backhauls where packaging must circulate. Representative chains have explicit per-load quantities and source output so the timetable can be checked against their capacity.

- **Water.** The Boreal bore field lifts water to Whitewater. Large Rán tankers call at Handshake Pier on the way to Braidwater. Locks allocate stock to Common Tank Pier and Millpond. Those hubs supply Morrow, Vireo and Verdant. Separate loads reach Serein, Thalassa and Meridian.
- **Medigel.** Serein imports Boreal water and cultivated Morrow feedstock. The surface plant sends Medigel to Glass Wash in insulated modules. The Reach service stops at Weir Exchange on the way to Shorecall Clinic. A separate licensed freighter supplies Bulwark.
- **Volatiles.** Torchline’s orbital collectors feed the High Draw harvest. Rán Fractionators haul raw volatiles to Ringflame, which supplies Coldtrap reserve tanks and the Kiln furnaces. Coldtrap sends industrial coolant to Cinder.
- **Ore.** Talus’s fixed face and Dvergr shifts supply the Coppercut loadout. Aegir haulers take ore to Kiln, return with drills and empty hoppers, and carry finished metal from Kiln to Cinder on a distinct service.

All five sectors are flyable in Career. Their ports use the listed station variants, and active schedules stage ships and escorts at the modeled approaches outside Helios Verge. Freight deliveries affect market stock and prices in those systems. Career saves refer to the finished ports when a prototype closes. The system-specific stories remain in the universe design.

Run `node tools/maintenance/verify-galaxy-model.mjs` to check the model against the current asset, location, faction and route catalogues, including landing assignments, service coverage, berth compatibility and the quantified material balances.
