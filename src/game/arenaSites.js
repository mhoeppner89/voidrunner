// Arena sites: real places from the career map, each staged for a fight.
//
// A site names where the pilot starts and where opponents come from.
// Most sites use the career's terrain. A few have additional cover or a
// wider flight path in Arena. The staging itself lives in arenaStaging.js. This
// module stays data-only so the run rules and the menus can read it headless.
//
// `stage` picks the staging recipe:
//   open      open space, opponents ahead; reinforcements swing in on a flank
//   horizon   open space facing the Acheron black hole: they come out of the disk
//   rim       a clear view of the incoming fleet along the fractured lip of Shardbelt
//   tunnel    inside a Shardbelt passage: head-on down the bore, late arrivals behind
//   mouth     off a tunnel mouth facing the rock: they come around its shoulders
//   pocket    a clear pocket inside a field, opponents hidden among the pieces
//   bay       at the open end of the carrier wreck's hangar: they come down the deck
//   wreck     beside the wrecked battleship: they come over and under the hull
//   lane      at one end of a cleared freight lane: a joust between the rock walls
//   shell     inside a belt's rock shell, opponents behind the large rocks
//   sheet     above a thin ice ring: they rise through the ice
//   basin     low flight over a crater with a breached rim
//   fork      a reverse bend between paired cliffs
//   kiln      through the missing side of a volcanic caldera
//   yard      inside the partly dismantled hull at Breaker's Arc
//   array     through a ruptured solar collector in orbit over Cowl
//   dawn      open carrier battle above Azure's morning coastline
//   comet     escort lane beside Keytail's nucleus and ice fan
//   strait    through the shoals in Crucible's rings
//   wheel     through the missing hub of a prison centrifuge
export const ARENA_SITES = Object.freeze({
    'the-veil': Object.freeze({name:'The Veil', place:'Sidereal', systemId:'sidereal', environment:'open', stage:'veil', navId:'sidereal:the-veil',
        tip:'Gas limits radar to 600 and doubles lock time. The beacon marks clear space. Energy fire charges the sheets. Cross the gaps or leave on the hiss.'}),
    'thunderhead-deck': Object.freeze({name:'Thunderhead Deck',place:'Bellows',systemId:'torchline',environment:'asteroid-field',instanceId:'thunderhead-deck',stage:'storm',
        tip:'The saddle exposes you to the battery. Use either cloud canyon to break sight. Move away from a lightning glow.'}),
    'verge-lanes': Object.freeze({ name: 'Verge lanes', place: 'Helios Verge', systemId: 'helios-verge', environment: 'open', stage: 'open',
        tip: 'Open space. Nothing to hide behind; late arrivals swing in on a flank.' }),
    'wardline-minefield': Object.freeze({name:'Wardline Minefield',place:'Wardline',systemId:'wardline',environment:'debris-field',instanceId:'wardline-minefield',stage:'mines',
        tip:'Follow the green lamps through the sweep. Red lamps quicken before a mine bursts.'}),
    'acheron-horizon': Object.freeze({ name: 'Event horizon', place: 'Acheron', systemId: 'acheron', environment: 'open', stage: 'horizon',
        tip: 'Open space facing the black hole. They come out of the glare.' }),
    'shardbelt-rim': Object.freeze({ name: 'Shardbelt rim', place: 'Helios Verge', systemId: 'helios-verge', environment: 'asteroid-field', instanceId: 'shardbelt', stage: 'rim',
        tip: 'The edge of the rock. Open space behind you, cover ahead.' }),
    'shardbelt-heart': Object.freeze({ name: 'Heart tunnel', place: 'Shardbelt', systemId: 'helios-verge', environment: 'asteroid-field', instanceId: 'shardbelt', stage: 'tunnel', passage: 'heart',
        tip: 'Inside the main bore. They come head-on down the tunnel; late arrivals from behind.' }),
    'shardbelt-chimney': Object.freeze({ name: 'Broken chimney', place: 'Shardbelt', systemId: 'helios-verge', environment: 'asteroid-field', instanceId: 'shardbelt', stage: 'mouth', passage: 'chimney',
        tip: 'Off the chimney mouth, facing the rock. They come around its shoulders; the shaft is your way out.' }),
    'mourning-center': Object.freeze({ name: 'Grave pocket', place: 'Mourning Line', systemId: 'helios-verge', environment: 'debris-field', instanceId: 'mourning-line', stage: 'pocket',
        tip: 'A clear pocket among the dead. Contacts appear from behind the wreckage.' }),
    'mourning-carrier': Object.freeze({ name: 'Carrier hangar', place: 'Mourning Line', systemId: 'helios-verge', environment: 'debris-field', instanceId: 'mourning-line', stage: 'bay',
        tip: 'The open hangar deck of a dead carrier. They come straight down it.' }),
    'mourning-battleship': Object.freeze({ name: 'Battleship wreck', place: 'Mourning Line', systemId: 'helios-verge', environment: 'debris-field', instanceId: 'mourning-line', stage: 'wreck',
        tip: 'Beside a broken battleship. They come over and under the hull.' }),
    'foundry-lanes': Object.freeze({ name: 'Foundry Lanes', place: 'Meridian', systemId: 'meridian', environment: 'asteroid-field', instanceId: 'foundry-lanes', stage: 'lane',
        tip: 'A cleared freight lane between rock walls. A joust down the lane.' }),
    crucible: Object.freeze({name:'The Crucible',place:'Coppercut',systemId:'coppercut',instanceId:'coppercut:crucible',environment:'asteroid-field',stage:'mine',
        tip:'Follow the amber lamps into the main shaft. The galleries bypass the drill floor.'}),
    'redwake-belt': Object.freeze({ name: 'Redwake Belt', place: 'Redwake', systemId: 'redwake', environment: 'asteroid-field', instanceId: 'redwake-belt', stage: 'shell',
        tip: 'Pirate rock. Contacts use the big rocks for cover.' }),
    'twinlift-drydock': Object.freeze({name:'Twinlift Drydock', place:'Keelworks', systemId:'keelworks', environment:'debris-field', instanceId:'keelworks:battleship-berth', stage:'drydock',
        tip:'The floodlights expose ships. Use the plated galleries for cover or lose a pursuer in the dark ribs.'}),
    'pale-rings': Object.freeze({ name: 'Pale Rings', place: 'Pale Ring', systemId: 'pale-ring', environment: 'asteroid-field', instanceId: 'pale-rings', stage: 'sheet',
        tip: 'Above a thin ice ring. They rise through the ice below you.' }),
    'azure-dawn': Object.freeze({ name: 'Azure Dawn', place: 'Helios Verge', systemId: 'helios-verge', environment: 'open', instanceId: 'azure', stage: 'dawn',
        contact: 'Contact over the coast.', reinforcement: 'Contacts off the morning limb.',
        tip: 'Keep the horizon in sight. The carrier has a clear launch lane above the clouds.' }),
    'keytail-wake': Object.freeze({ name: 'Keytail Wake', place: 'Latchkey', systemId: 'latchkey', environment: 'asteroid-field', instanceId: 'latchkey:keytail', stage: 'comet',
        contact: 'Bombers off the comet.', reinforcement: 'Contacts in the dust tail.',
        tip: 'Stay on the open side of the comet. The nucleus can hide an incoming bomber.' }),
    'cinder-strait': Object.freeze({ name: 'Cinder Strait', place: 'Ringflame', systemId: 'ringflame', environment: 'asteroid-field', instanceId: 'ringflame:crucible-rings', stage: 'strait',
        contact: 'Fleet crossing the rings.', reinforcement: 'Contacts below the ring plane.',
        tip: 'The middle lane is clear. Cut through the shards on either side to break pursuit.' }),
    'lockwheel': Object.freeze({ name: 'Lockwheel', place: 'Ironlock', systemId: 'ironlock', environment: 'debris-field', instanceId: 'ironlock:outer-debris-belt', stage: 'wheel',
        contact: 'Picket beyond the hub.', reinforcement: 'Contacts off the cell blocks.',
        tip: 'Fly through the empty hub of the prison wheel. The broken rim opens to starboard.' }),
    'shattered-array': Object.freeze({ name: 'Shattered Array', place: 'Farwatch', systemId: 'farwatch', environment: 'debris-field', instanceId: 'farwatch:dead-transit', stage: 'array',
        contact: 'Contacts beyond the mirrors.', reinforcement: 'Contact off the array.',
        tip: 'The broken collector is open through the middle. Bank behind a mirror to break line of sight.' }),
    'tern-basin': Object.freeze({ name: 'Tern Basin', place: 'Crosswind', systemId: 'crosswind', environment: 'asteroid-field', instanceId: 'crosswind:tern', stage: 'basin',
        contact: 'Patrol over the far rim.', reinforcement: 'Contacts crossing the ridge.',
        tip: 'Keep the towers on your right to cross the crater. The central peak shields the low approach.' }),
    'outer-fork': Object.freeze({ name: 'Outer Fork', place: 'Kestrel Gap', systemId: 'kestrel-gap', environment: 'asteroid-field', instanceId: 'kestrel-gap:outer-fork', stage: 'fork',
        contact: 'Contact in the bend.', reinforcement: 'More contacts at the fork.',
        tip: 'The canyon bends twice under the overhang. Drop below the cliffs to cut across.' }),
    'the-kiln': Object.freeze({ name: 'The Kiln', place: 'Ember Drift', systemId: 'ember-drift', environment: 'asteroid-field', instanceId: 'ember-drift:kiln', stage: 'kiln',
        contact: 'Contacts inside the caldera.', reinforcement: 'More ships coming around the rim.',
        tip: 'The breach leads into the caldera. Slip under the rim to shake a pursuer.' }),
    'breaker-yard': Object.freeze({ name: 'Breaker’s Yard', place: 'Keelward', systemId: 'keelward', environment: 'debris-field', instanceId: 'keelward:breakers-arc', stage: 'yard',
        contact: 'Contacts between the hull sections.', reinforcement: 'Contacts off the broken bow.',
        tip: 'The bow has twisted away from the keel. Cut through the gap or turn between the exposed ribs.' }),
});
export const ARENA_SITE_IDS = Object.freeze(Object.keys(ARENA_SITES));
// Old saves and non-run sorties name an environment, not a site.
export const SITE_FOR_ENVIRONMENT = Object.freeze({ open: 'verge-lanes', 'asteroid-field': 'shardbelt-rim', 'debris-field': 'mourning-center' });
export const arenaSite = (id) => ARENA_SITES[id] ?? ARENA_SITES['verge-lanes'];
