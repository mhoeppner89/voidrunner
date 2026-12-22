import {
    MARCH_BODIES, MARCH_CHART, MARCH_MODEL_SYSTEMS, MARCH_PORTS, MARCH_ROUTES, MARCH_WORK_SITES,
} from './heliosMarchModel.js';

// These ports have stable IDs in the expanded system layouts.
const branchNames = {
    'crosswind-exchange': 'Crosswind Exchange (Bale)',
    'lantern-promenade': 'Lantern Promenade (Tern)',
    'needlepoint-relay': 'Needlepoint Relay (Orris)',
    'breakwater-bastion': 'Breakwater Bastion (Casque)',
    'resolute-garrison': 'Resolute Garrison (Palisade)',
    'horizon-terraces': 'Horizon Terraces (Halcyon)',
    'cipher-relay': 'Cipher Relay (Thread)',
};
export const marchPortId = id => Object.hasOwn(branchNames, id) ? 'march-' + id : id;
export const HELIOS_BERTH_CLASSES = Object.fromEntries(MARCH_PORTS
    .filter(port => port.systemId === 'helios-verge').map(port => [port.id, port.berthClasses]));
export const RETIRED_HELIOS_PORTS = new Map(MARCH_PORTS
    .filter(port => port.legacySystemId === 'helios-verge' && port.systemId !== 'helios-verge')
    .map(port => [port.legacyLocationId, marchPortId(port.id)]));

export const MARCH_SYSTEMS = Object.fromEntries(MARCH_MODEL_SYSTEMS.map(system => [system.id, {
    ...system, chart: MARCH_CHART.find(entry => entry.id === system.id).chart,
    displayName: system.name, shortName: system.name.toUpperCase(), character: system.authority,
    visible: true, visibleFromStart: true, discoveryRequired: false, locations: [],
}]));

// Local flight coordinates in thousands of units, followed by radius in units.
// Each moon is near its primary and each approach is in the same frame as its host.
const bodyPoses = {
    'thalassa:gale': [-142, 8, -62, 7900],
    'thalassa:eider': [96, 4, 78, 18400],
    'thalassa:rimewall': [130, 14, 91, 6200],
    'thalassa:wick': [76, -13, 41, 3900],
    'crosswind:bale': [56, -15, 109, 20100],
    'crosswind:tern': [89, -6, 123, 5400],
    'crosswind:leading-swarm': [-101, 8, 83, 3300],
    'crosswind:trailing-swarm': [134, -4, -61, 3200],
    'crosswind:vane': [-158, 19, -106, 6900],
    'needlepoint:orris': [-64, 9, 81, 9600],
    'needlepoint:ferrule': [119, -17, -88, 16200],
    'needlepoint:bail': [149, -9, -101, 4300],
    'breakwater:shoaler': [-125, 8, -51, 7600],
    'breakwater:palisade': [65, -4, 82, 17500],
    'breakwater:palisade-rings': [98, -4, 82, 3600],
    'breakwater:casque': [112, 5, 68, 4900],
    'dovetail:inner-debris-disk': [-72, -5, -40, 4100],
    'dovetail:thimble': [89, 7, 109, 15100],
    'dovetail:clinker': [122, 7, 118, 5600],
    'siltbank:siltbank': [76, -4, 64, 7200],
    'siltbank:bluedust': [-128, 19, -114, 15400],
    'siltbank:millstone': [-103, 12, -134, 4700],
    'horizon-drift:halcyon': [-37, 9, 103, 12900],
    'horizon-drift:vela': [-77, 13, 121, 4800],
    'horizon-drift:shale-green': [146, -14, -83, 8900],
    'kestrel-gap:karst': [-136, -6, -79, 6600],
    'kestrel-gap:kestrel-belt': [92.5, 5, 71.9, 4100],
    'kestrel-gap:outer-fork': [64, 5, 68, 2500],
    'kestrel-gap:inner-fork': [69.3, 5.5, 68.8, 2200],
    'latchkey:warder': [61, -5, -112, 18300],
    'latchkey:thread': [88, 2, -91, 5500],
    'latchkey:keytail': [-81, 8, 35, 680],
};
const bodyPalette = {
    rocky: ['#a7978c', '#514c49'], ocean: ['#579fb6', '#173c58'],
    'gas-giant': ['#d1b18d', '#855c54'], 'ice-giant': ['#88c8d1', '#3f718d'],
    'ice-planet': ['#a6bcad', '#566e72'], 'ice-moon': ['#bfd1d6', '#697e84'],
    'rocky-moon': ['#c2b8af', '#666365'], comet: ['#aed8db', '#547987'],
    ring: ['#c7b9a4', '#736b64'], asteroid: ['#9b8470', '#564a47'],
    'asteroid-group': ['#b0977e', '#61554c'], 'debris-disk': ['#b1b7b6', '#666769'],
    'asteroid-belt': ['#948173', '#50453f'],
};
const fieldKinds = new Set(['asteroid', 'asteroid-group', 'debris-disk', 'asteroid-belt']);
const scaled = coords => coords.slice(0,3).map(n => Math.round(n * 1000));
const offset = (origin, delta) => origin.map((n, axis) => Math.round(n + delta[axis] * 1000));
const locations = {};
for (const body of MARCH_BODIES) {
    if (body.systemId === 'helios-verge') continue;
    const pose = bodyPoses[body.id];
    const [accent, secondary] = bodyPalette[body.kind];
    const system = MARCH_SYSTEMS[body.systemId];
    locations[body.id] = {
        ...body, bodyKind: body.kind, kind: fieldKinds.has(body.kind) ? 'field' : body.kind === 'ring' ? 'rings' : 'planet',
        surfaceLandingPortIds: body.surfaceLandingPortIds.map(marchPortId),
        position: scaled(pose), radius: pose[3], shortName: body.name.toUpperCase(),
        faction: body.systemId === 'breakwater' ? 'concord' : 'independents',
        accent, secondary, description: system.landmark,
        ...(body.kind === 'ring' ? {orbitRadius: 33000, ringOuterRadius: 36800} : {}),
    };
}

// Vesper and Azure give clearance at about 30% of the planet radius.
// Measure that same distance from a surface pad. Even at ground level this
// covers only a 17° cap, keeping the two Siltbank approaches (63° apart) separate.
export function surfacePad(host, offset) {
    const length = Math.hypot(...offset);
    const surfaceNormal = offset.map(n => n / length);
    const position = host.position.map((n,i) => n + host.radius * surfaceNormal[i]);
    return {surfaceHostId:host.id, surfaceNormal, position, dockRadius:Math.round(host.radius * .30)};
}

// Offsets in thousands of units. Surface entries specify a bearing only.
const portOffsets = {
    'tideglass-cooperative': [0, 7.2, 0],
    'weir-exchange': [12, 15, -11],
    'crosswind-exchange': [7.5, 3, -6],
    'lantern-promenade': [8, 10, -9],
    'turntable-mooring': [-6.5, 2, 8],
    'needlepoint-relay': [-11.5, 9.812, 2.908],
    'breakwater-bastion': [6, 13, 9],
    'resolute-garrison': [-31, 17, -16],
    'dovetail-cooperative-plant': [5, 12, 5],
    'sawline-depot': [-6.465, 15.505, 6.465],
    'siltbank-colony': [5, 5.7, 3],
    'netloft-workshop': [-3.5, 6.8, 2.8],
    'horizon-terraces': [4.585, 13.742, 13.533],
    'drifthead-terminal': [-13, 8, 6],
    'kestrel-shelter': [-4.7, 1.2, 3.3],
    'cipher-relay': [2, 12, 6],
};
// Prices are relative to the standard commodity price. Stock moves in the
// opposite direction: exporters stock their product and importers pay more.
const markets = {
    'tideglass-cooperative': {water:1.26, machinery:1.19, medicine:.86},
    'weir-exchange': {medicine:.77, water:.90, electronics:1.10},
    'crosswind-exchange': {ore:.82, food:.87, machinery:.90, electronics:1.06},
    'lantern-promenade': {food:1.31, luxuries:1.38, medicine:1.09},
    'turntable-mooring': {scrap:.87, machinery:.93, water:1.12},
    'needlepoint-relay': {electronics:1.42, machinery:1.14, food:1.09},
    'breakwater-bastion': {medicine:1.35, machinery:1.26, food:1.21},
    'resolute-garrison': {machinery:1.31, food:1.29, medicine:1.16},
    'dovetail-cooperative-plant': {scrap:.65, ore:.85, machinery:1.25, water:1.14},
    'sawline-depot': {scrap:.78, machinery:1.35, electronics:1.17},
    'siltbank-colony': {scrap:1.34, electronics:1.23, machinery:.66, food:1.18},
    'netloft-workshop': {scrap:1.25, electronics:1.37, machinery:.70},
    'horizon-terraces': {luxuries:1.50, food:1.35, water:1.13},
    'drifthead-terminal': {food:1.23, medicine:1.10, luxuries:1.21},
    'kestrel-shelter': {medicine:1.44, water:1.30, machinery:1.24, scrap:.89},
    'cipher-relay': {electronics:1.43, machinery:1.15, food:1.12},
};
// First paint is the high-visibility trim. The second carries the operator's base finish.
const portPaint = {
    'tideglass-cooperative':['#dbece9','#5c745f'], 'weir-exchange':['#aadbe6','#af864c'],
    'crosswind-exchange':['#eadab4','#b48649'], 'lantern-promenade':['#f1ddbd','#ad5946'],
    'turntable-mooring':['#e3bd54','#475058'], 'needlepoint-relay':['#bd8e71','#526479'],
    'breakwater-bastion':['#b7c5d1','#314966'], 'resolute-garrison':['#d5e0e8','#2b4663'],
    'dovetail-cooperative-plant':['#b9c86f','#4a4c51'], 'sawline-depot':['#c97762','#777f84'],
    'siltbank-colony':['#b76c60','#6d6b69'], 'netloft-workshop':['#e6d8bc','#bc7d52'],
    'horizon-terraces':['#a1cebf','#baaa87'], 'drifthead-terminal':['#dde3e3','#638397'],
    'kestrel-shelter':['#e1e1d4','#cf8151'], 'cipher-relay':['#d9ce74','#506b83'],
};
const dockInteriors = {
    'generic-data-relay':'shepherd', 'generic-resort':'azure', 'generic-refinery':'cinder',
    'generic-fortress':'rook', 'generic-garrison':'gatehouse-twelve', 'generic-shipyard':'argent',
    'generic-trade-port':'helix',
};
const barContacts = {
    'crosswind-exchange': {
        id: 'mara-quill', name: 'Mara Quill', role: 'Freight dispatcher', portraitFaction: 'independents',
        marketTipster: true,
        lines: ['I’ve got three crews waiting on one freighter. They all want the parts from Siltbank.'],
    },
    'lantern-promenade': {
        id: 'elias-neve', name: 'Elias Neve', role: 'Promenade host', portraitFaction: 'independents',
        marketTipster: true,
        lines: ['I can tell when the Horizon Drift shuttle’s late. My bar fills up in minutes.'],
    },
    'horizon-terraces': {
        id: 'sana-veyr', name: 'Sana Veyr', role: 'Terrace host', portraitFaction: 'independents',
        marketTipster: true,
        lines: ['Another late liner. How am I supposed to feed half of Halcyon on one crate of Protein?'],
    },
    'kestrel-shelter': {
        id: 'ren-cair', name: 'Ren Cair', role: 'Rescue coordinator', portraitFaction: 'independents',
        lines: ['My crews found two distress relays in the Outer Fork. Both still call out to Siltbank.'],
    },
};
for (const port of MARCH_PORTS) {
    if (port.systemId === 'helios-verge') continue;
    const id = marchPortId(port.id);
    const metadata = {
        authoredPortId:port.id, placement:port.placement, visual:port.visual,
        berthClasses:port.berthClasses, remoteTransferClasses:port.remoteTransferClasses ?? [],
    };
    const host = locations[port.placement.anchorId];
    const surface = port.placement.kind === 'surface';
    const variant = port.visual.variantId;
    const family = variant.replace(/-(alt|gamma)$/, '');
    const yard = family === 'generic-shipyard';
    const garrison = port.factionId === 'concord';
    const economy = markets[port.id];
    const [accent, secondary] = portPaint[port.id];
    const radius = surface ? 110 : yard ? 500 : garrison ? 920 : 760;
    const contact = barContacts[port.id];
    locations[id] = {
        ...metadata, id, systemId:port.systemId, name:branchNames[port.id] ?? port.name,
        shortName:port.name.split(' ')[0].toUpperCase(), kind:surface ? 'planet' : 'station',
        radius,
        major:true, faction:port.factionId, guilds:garrison ? ['bounty'] : port.systemId === 'dovetail' ? ['salvage','merchant'] : ['merchant'],
        accent, secondary, description:port.placement.description, economy,
        marketBias:Object.fromEntries(Object.entries(economy).map(([commodity, multiplier]) => [commodity,Math.round((1 - multiplier) * 70)])),
        services:{repair:true, ordnance:true, market:true, missions:true, outfitting:yard || garrison, shipyard:yard, bar:!!contact},
        shipsForSale:yard ? ['prospector','mule'] : [], people:contact ? [{...contact, dockRegular:true}] : [],
        ...(surface ? {...surfacePad(host,portOffsets[port.id]), dockArt:port.visual.sourceLocationId}
            : {position:offset(host.position,portOffsets[port.id]), dockRadius:radius + 650,
                stationTemplate:family, stationLayout:variant, dockArt:dockInteriors[family]}),
    };
}

// Navigation fixes for the places described in the model. The gate plotter
// and traffic can use these ordinary, save-stable location IDs.
const fixes = [
    ['thalassa:cold-shelf', 'Cold Shelf', 'thalassa:rimewall', [4, 10, -5]],
    ['crosswind:turntable', 'Turntable Cluster', 'crosswind:leading-swarm', [2.8, 1.6, 3]],
    ['needlepoint:blind-vault', 'Blind Vault', 'needlepoint:orris', [-17, 6, 8]],
    ['breakwater:bastion-break', 'Bastion Break', 'breakwater:palisade', [27, 9, 16]],
    ['dovetail:demolition-pocket', 'Demolition Pocket', 'dovetail:clinker', [-10.203, 14.745, 15.892]],
    ['siltbank:black-mare', 'Black Mare', 'siltbank:siltbank', [1, 9, 4]],
    ['horizon-drift:far-transfer', 'Far Transfer', 'horizon-drift:vela', [-15, 6, 9]],
    ['kestrel-gap:work-cleft-recovery-mark', MARCH_WORK_SITES.find(site => site.systemId === 'kestrel-gap').name, 'kestrel-gap:outer-fork', [-1, .55, 1.7]],
    ['kestrel-gap:distress-relay-1', 'Cleft Distress Relay One', 'kestrel-gap:outer-fork', [-.37, .1, .77]],
    ['kestrel-gap:distress-relay-2', 'Cleft Distress Relay Two', 'kestrel-gap:outer-fork', [.43, .16, -.59]],
    ['latchkey:keytail-intercept', 'Keytail Intercept', 'latchkey:keytail', [3, -.3, 2]],
];
for (const [id, name, anchorId, delta] of fixes) {
    const anchor = locations[anchorId];
    const relay = id.startsWith('kestrel-gap:distress-relay-');
    locations[id] = {
        id, name, shortName:name.toUpperCase(), position:offset(anchor.position,delta),
        systemId:anchor.systemId, kind:'waypoint', radius:relay ? 12 : 48, anchorId,
        faction:anchor.faction, accent:relay ? '#e8af64' : '#82bfcb', secondary:'#33515d',
        description:relay ? 'This relay still carries half the Kestrel evacuation vector.' : MARCH_SYSTEMS[anchor.systemId].flightSite,
        ...(relay ? {scanRouteId:'siltbank--kestrel-gap'} : {}),
    };
}
export const MARCH_LOCATIONS = locations;

export const MARCH_SUN_POSITIONS = {
    thalassa:[-750000, 120000, -470000], crosswind:[580000, 165000, -680000],
    needlepoint:[-540000, 75000, 695000], breakwater:[690000, 190000, 560000],
    dovetail:[-580000, 240000, -620000], siltbank:[-420000, 95000, 790000],
    'horizon-drift':[610000, -95000, 630000], 'kestrel-gap':[-650000, 90000, -540000],
    latchkey:[420000, 95000, -790000],
};
export const MARCH_DEFAULT_DOCKS = {};
for (const port of MARCH_PORTS) {
    if (port.systemId !== 'helios-verge') MARCH_DEFAULT_DOCKS[port.systemId] ??= marchPortId(port.id);
}
// A system's gates sit around its perimeter on separate flight approaches.
// The unmarked evacuation route instead emerges beside the western fork.
export const MARCH_GATE_POSITIONS = {};
// The two new Verge approaches remain on the landing side of all three original hangars.
const vergeGatePositions = {crosswind:[-209, 22, -156], breakwater:[85, 38, 147]};
const gateSlots = [
    [-209, 22, -156], [200, -22, 163], [202, 34, -141], [-205, -18, 145],
    [62, 19, 228], [-69, -20, -227], [-237, 5, -13], [237, 26, 24],
];
{
    const counts = {};
    for (const route of MARCH_ROUTES.filter(route => !route.endpointLocationIds)) {
        for (const [system, other] of [[route.fromSystemId, route.toSystemId], [route.toSystemId, route.fromSystemId]]) {
            const id = system + '--' + other + '-point';
            if (system === 'helios-verge') {
                MARCH_GATE_POSITIONS[id] = scaled(vergeGatePositions[other]);
            } else if (route.kind === 'ungated') {
                MARCH_GATE_POSITIONS[id] = scaled(system === 'kestrel-gap' ? [60.6, 3.7, 65.4] : [-81, 3, -129]);
            } else {
                const slot = counts[system] ?? 0;
                MARCH_GATE_POSITIONS[id] = scaled(gateSlots[slot]);
                counts[system] = slot + 1;
            }
        }
    }
}
