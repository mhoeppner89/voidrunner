import { GALAXY_LOCATIONS } from './galaxyContent.js';
import { GENERIC_STATION_PORTS } from './genericStationPorts.js';
import { surfacePad, marchPortId, MARCH_SYSTEMS, MARCH_GATE_POSITIONS, MARCH_LOCATIONS } from './heliosMarch.js';
import { MODEL_ROUTES, MODEL_SECTORS, MODEL_SYSTEMS } from './sectorModel.js';
import { SECTOR_LAYOUTS } from './sectorLayouts.js';

export const GALAXY_SECTORS = MODEL_SECTORS.filter(({id}) => id === 'helios-march' || SECTOR_LAYOUTS[id]);
const integrated = MODEL_SYSTEMS.filter(system => SECTOR_LAYOUTS[system.sectorId]);
const modelPorts = new Map(MODEL_SYSTEMS.flatMap(system => system.ports.map(port => [port.id, port])));
export function careerPortId(authoredId) {
    const port = modelPorts.get(authoredId);
    return port?.legacySystemId && port.legacySystemId !== port.systemId
        ? port.systemId + '-' + port.id : marchPortId(authoredId);
}

export const relocatedPortIds = new Set([...Object.keys(GENERIC_STATION_PORTS), ...modelPorts.keys()].filter(id => careerPortId(id) !== id));

const legacy = {...GALAXY_LOCATIONS, ...GENERIC_STATION_PORTS};
export const SECTOR_SYSTEMS = {};
export const SECTOR_LOCATIONS = {};
export const SECTOR_LEGACY_METADATA = {};
export const SECTOR_DEFAULT_DOCKS = {};
export const SECTOR_SUN_POSITIONS = {};
const bodyColors = {
    rocky:['#ad9482','#574f51'], temperate:['#84b29b','#30576b'], ocean:['#629eb9','#224864'],
    'gas-giant':['#caa57c','#835e56'], 'ice-giant':['#84b8cd','#4e708d'],
    'rogue-giant':['#a8927d','#494459'], 'ice-planet':['#9db4c3','#556774'],
    'ice-moon':['#bbd0d5','#657e8e'], 'rocky-moon':['#c0b5a6','#665e59'],
    'volcanic-moon':['#c9885e','#514343'], 'dwarf-planet':['#a69a99','#635d6d'],
    ring:['#c6b899','#756963'], 'accretion-disk':['#f4b77c','#995637'],
};
const debris = new Set(['asteroid','asteroid-belt','asteroid-group','debris-arc','debris-disk','orbital-debris']);
const dockArt = {
    'generic-data-relay':'shepherd', 'generic-observatory':'nacre', 'generic-resort':'azure',
    'generic-refinery':'cinder', 'generic-gasworks':'torchwell', 'generic-fortress':'rook',
    'generic-garrison':'gatehouse-twelve', 'generic-shipyard':'argent', 'generic-trade-port':'helix',
    'generic-quarantine':'boreal', 'generic-stockade':'blackglass', 'generic-biosphere':'vesper',
};
const scaled = pose => pose.slice(0,3).map(n => Math.round(1000*n));
const shifted = (origin, delta) => origin.map((n,i) => Math.round(n + 1000*delta[i]));
const systemFaction = system => system.ports[0]?.factionId ?? 'independents';
const resolveLocation = id => SECTOR_LOCATIONS[id] ?? legacy[id] ?? MARCH_LOCATIONS[id];
for (const system of integrated) {
    const layout = SECTOR_LAYOUTS[system.sectorId];
    const {id:systemId, name, sectorId, chart, density, authority, economicRole, landmark, flightSite, stellar} = system;
    const alias = id => layout.bodyAliases?.[id] ?? id;
    const faction = systemFaction(system);
    SECTOR_SYSTEMS[systemId] = {id:systemId, name, sectorId, chart, density, authority, economicRole, landmark,
        flightSite, stellar, faction, shortName:name.toUpperCase(), character:authority, displayName:name,
        visible:true, visibleFromStart:true, discoveryRequired:false, background:[]};
    SECTOR_SUN_POSITIONS[systemId] = layout.sunPositions[systemId];
    for (const body of system.bodies) {
        const id = alias(body.id), parentId = alias(body.parentId);
        const metadata = {authoredBodyId:body.id, parentId, surfaceLandingPortIds:body.surfaceLandingPortIds.map(careerPortId)};
        if (legacy[id]) {
            // Keep original planet and cliff surfaces. Crownfall uses its retained chart
            // anchor and the asteroid-belt profile for both its rendered and physical rocks.
            if (id === 'acheron-belt') metadata.bodyKind = body.kind;
            if (body.kind === 'ring') {
                const primary = resolveLocation(parentId);
                metadata.orbitRadius = Math.hypot(...legacy[id].position.map((n,i) => n - primary.position[i]));
                metadata.ringOuterRadius = metadata.orbitRadius + legacy[id].radius;
            }
            SECTOR_LEGACY_METADATA[id] = metadata;
            continue;
        }
        const pose = layout.bodyPoses[body.id];
        const position = scaled(pose);
        if (body.kind === 'background') {
            // A sky reference supplies a bearing, not a hyperdrive destination.
            SECTOR_SYSTEMS[systemId].background.push({...body, position});
            continue;
        }
        const field = debris.has(body.kind);
        const kind = field ? 'field' : body.kind === 'ring' ? 'rings'
            : body.kind === 'accretion-disk' ? 'waypoint' : 'planet';
        const [accent, secondary] = bodyColors[body.kind] ?? ['#a18b76','#574d47'];
        const record = {...metadata, id, systemId, name:body.name, shortName:body.name.toUpperCase(),
            bodyKind:body.kind, kind, faction, position, radius:pose[3], accent, secondary, description:landmark};
        if (kind === 'rings') {
            const primary = resolveLocation(parentId);
            record.orbitRadius = Math.hypot(...position.map((n,i) => n - primary.position[i]));
            record.ringOuterRadius = record.orbitRadius + record.radius;
        }
        SECTOR_LOCATIONS[id] = record;
    }
    for (const port of system.ports) {
        const id = careerPortId(port.id);
        const anchorId = alias(port.placement.anchorId);
        const metadata = {
            authoredPortId:port.id, placement:{...port.placement, anchorId}, visual:port.visual,
            berthClasses:port.berthClasses, remoteTransferClasses:port.remoteTransferClasses ?? [],
        };
        SECTOR_DEFAULT_DOCKS[systemId] ??= id;
        const economy = layout.markets[port.id], contact = layout.contacts?.[port.id];
        const marketBias = Object.fromEntries(Object.entries(economy).map(([commodity, multiplier]) =>
            [commodity, Math.round((1 - multiplier) * 70)]));
        if (legacy[id]) {
            SECTOR_LEGACY_METADATA[id] = {...SECTOR_LEGACY_METADATA[id], ...metadata, economy:{...legacy[id].economy,...economy},
                marketBias:{...legacy[id].marketBias,...marketBias}};
            continue;
        }
        const host = resolveLocation(anchorId);
        const surface = port.visual.type === 'surface-landing-template';
        const variant = port.visual.variantId;
        const family = variant.replace(/-(alt|gamma)$/, '');
        const source = legacy[port.id];
        const yard = family === 'generic-shipyard' || family === 'argent';
        const patrol = ['generic-fortress','generic-garrison'].includes(family);
        const radius = surface ? 110 : source?.radius ?? (yard ? 510 : patrol ? 920 : 740);
        const [accent,secondary] = layout.portPaint[port.id];
        const guilds = source?.guilds ?? (patrol ? ['bounty'] : family === 'generic-refinery' ? ['mining','merchant'] : ['merchant']);
        SECTOR_LOCATIONS[id] = {
            ...metadata, id, systemId, faction:port.factionId, name:port.name,
            shortName:port.name.split(' ')[0].toUpperCase(), description:port.placement.description,
            kind:surface ? 'planet' : 'station', major:true,
            radius, accent, secondary, economy, marketBias, guilds,
            services:{repair:true,ordnance:true,market:true,missions:true,outfitting:yard || patrol,shipyard:yard,bar:!!contact || !!source?.services?.bar},
            shipsForSale:yard ? source?.shipsForSale ?? (port.factionId === 'alliance' ? ['astra','speedster','lancer'] : ['prospector','mule','atlas']) : [],
            people:[...(source?.people ?? []), ...(contact ? [{...contact, dockRegular:true}] : [])],
            ...(surface ? {...surfacePad(host,layout.portOffsets[port.id]), dockArt:port.visual.sourceLocationId}
                : {position:shifted(host.position,layout.portOffsets[port.id]), dockRadius:radius + 650,
                    stationLayout:variant, dockArt:source?.dockArt ?? dockArt[family] ?? (legacy[variant] ? variant : 'haven'),
                    ...(family.startsWith('generic-') ? {stationTemplate:family} : {}),
                    ...(source?.assemblyHull ? {assemblyHull:source.assemblyHull} : {})}),
        };
    }
    const addFix = fix => {
        const anchorId = alias(fix.anchorId), host = resolveLocation(anchorId);
        SECTOR_LOCATIONS[fix.id] = {id:fix.id, name:fix.name, shortName:fix.name.toUpperCase(), systemId, faction,
            anchorId, kind:fix.kind ?? 'waypoint', radius:fix.radius ?? (fix.scanRouteId ? 12 : 42),
            position:shifted(host.position,fix.offset), accent:fix.scanRouteId ? '#e6b271' : '#83bcc9', secondary:'#385662',
            description:fix.description ?? flightSite, ...(fix.scanRouteId ? {scanRouteId:fix.scanRouteId} : {})};
    };
    for (const fix of layout.fixes.filter(fix => fix.id.startsWith(systemId + ':'))) addFix(fix);
    for (const site of system.workSites) {
        if (!SECTOR_LOCATIONS[site.id]) {
            const host = resolveLocation(alias(site.anchorId));
            addFix({...site, offset:[0,(host.radius + 850)/1000,0]});
        }
    }
}

// The old picket line lies outside Brindle's civilian handoff.
SECTOR_LOCATIONS['wardline-minefield'] = {
    id:'wardline-minefield', systemId:'wardline', kind:'field', faction:'concord',
    name:'Wardline Minefield',shortName:'WARDLINE MINES',position:[-96200,24600,116200],
    radius:2450,accent:'#8ab8a6',secondary:'#645b4e',
    description:'Picket hulks mark the Concord–League front of the last war. Green lamps mark the last sweep. Loose mines drift across the bend and the spur to Picket Nine.',
};
SECTOR_LOCATIONS['wardline:picket-recorder'] = {
    id:'wardline:picket-recorder',systemId:'wardline',kind:'waypoint',faction:'concord',
    anchorId:'wardline-minefield',name:'Picket Nine',shortName:'PICKET NINE',
    position:SECTOR_LOCATIONS['wardline-minefield'].position.map((v,i)=>v+[455,96,-573][i]),radius:12,
    description:'The recorder locker sits beneath the broken bridge of Picket Nine.',
};

const bellows = SECTOR_LOCATIONS['torchline:bellows'];
SECTOR_LOCATIONS['thunderhead-deck'] = {
    id:'thunderhead-deck',systemId:'torchline',parentId:bellows.id,kind:'field',faction:'pirates',
    name:'Thunderhead Deck',shortName:'THUNDERHEAD',radius:2950,accent:'#e5bf89',secondary:'#575569',
    position:[bellows.position[0],bellows.position[1]+bellows.radius+620,bellows.position[2]],
    description:'Below High Draw, raiders hide in the anvil clouds over Bellows. Charged cloud banks disrupt radar before a lightning strike.',
};
const enabled = new Set([...Object.keys(MARCH_SYSTEMS), ...Object.keys(SECTOR_SYSTEMS),
    'meridian','acheron','pale-ring','redwake']);
export const CAREER_ROUTES = MODEL_ROUTES.filter(r => r.endpointLocationIds ||
    (enabled.has(r.fromSystemId) && enabled.has(r.toSystemId)));

// Scan targets are local places, with the route's own instructions and risk on the chart.
const marchRecorders = [
    {id:'dovetail:foundry-recorder', route:'dovetail--argent', site:'dovetail:demolition-pocket', name:'Foundry Tender Recorder', delta:[-.32,.08,.26]},
];
for (const {id, route, site, name, delta} of marchRecorders) {
    const definition = CAREER_ROUTES.find(r => r.id === route);
    if (!definition) continue;
    const origin = MARCH_LOCATIONS[site].position;
    SECTOR_LOCATIONS[id] = {id, name, shortName:name.toUpperCase(), systemId:definition.discovery.systemId,
        kind:'waypoint', radius:12, anchorId:site, position:shifted(origin,delta), faction:'independents',
        accent:'#e6b271', secondary:'#385662', description:definition.discovery.action, scanRouteId:route};
}

// Reserve a distinct perimeter approach for each end in the complete chart. Existing and
// authored local poses take precedence, so opening another sector never moves a known gate.
export const SECTOR_GATE_POSITIONS = {...MARCH_GATE_POSITIONS,
    // These hub lanes approach the original stations from their hangar side.
    'meridian--crownlight-point':[87000,35000,-215000], 'meridian--argent-point':[45000,-26000,-180000],
    'meridian--spindle-point':[212000,-26000,-94000], 'meridian--bulwark-point':[174000,35000,-63000],
    'acheron--braidwater-point':[-185000,35000,0], 'acheron--lumen-point':[-8000,35000,-232000],
    'acheron--keelward-point':[8000,-26000,232000], 'acheron--harrowbank-point':[-212000,35000,-94000],
    'acheron--watchfire-point':[-102000,35000,-209000], 'acheron--keelworks-point':[-43000,35000,-133000],
    'pale-ring--boreal-point':[-232000,35000,0], 'pale-ring--wardstone-point':[231000,-26000,-16000],
    'pale-ring--tripoint-point':[-56000,-26000,-225000],
    'redwake--hushstep-point':[-102000,35000,-209000], 'redwake--ember-drift-point':[40000,-26000,-228000],
    'redwake--ringflame-point':[-169000,35000,-75000], 'redwake--sable-cut-point':[-34000,-26000,-136000],
    'redwake--tripoint-point':[103000,-26000,-153000],
    'dovetail--argent-point':shifted(MARCH_LOCATIONS['dovetail:demolition-pocket'].position,[.8,.4,-1.2]),
    'helios-verge--keelward-point':[-153200,22900,145600],
    ...Object.assign({},...Object.values(SECTOR_LAYOUTS).map(layout => layout.gatePositions))};
const perimeter = [
    [-209,22,-156], [200,-22,163], [202,34,-141], [-205,-18,145],
    [62,19,228], [-69,-20,-227], [-237,5,-13], [237,26,24],
];
for (const systemId of new Set(MODEL_ROUTES.flatMap(r => [r.fromSystemId,r.toSystemId]))) {
    const used = new Set(Object.entries(SECTOR_GATE_POSITIONS).filter(([key]) => key.startsWith(systemId + '--')).map(([,pos]) => String(pos)));
    for (const route of MODEL_ROUTES.filter(r => r.fromSystemId === systemId || r.toSystemId === systemId)) {
        if (route.endpointLocationIds) continue;
        const other = route.fromSystemId === systemId ? route.toSystemId : route.fromSystemId;
        const key = systemId + '--' + other + '-point';
        if (SECTOR_GATE_POSITIONS[key]) continue;
        const position = perimeter.map(scaled).find(point => !used.has(String(point)));
        SECTOR_GATE_POSITIONS[key] = position;
        used.add(String(position));
    }
}

// Tune the local end only, after perimeter allocation so neighbouring gates keep
// their slots. The Crosswind approach leaves Bale above the starboard strut.
export const RECHARTED_GATES = Object.freeze({
    'meridian--crownlight-point': [91989, 40702, -211897],
    'redwake--tripoint-point': [68624, -25432, -171283],
    'pale-ring--wardstone-point': [227023, -50061, -15725],
    'thalassa--serein-point': [202217, -29785, 158978],
    'crosswind--helios-verge-point': [-203833, 26538, -162015],
    'crosswind--breakwater-point': [175553, -67976, 177802],
    'crosswind--latchkey-point': [-205413, 8345, 145292],
    'needlepoint--crosswind-point': [161617, -21519, 201171],
    'breakwater--crosswind-point': [185322, 17135, 180042],
    'dovetail--argent-point': [108457, 22844, 133896],
    'siltbank--crosswind-point': [-178773, 33387, -188219],
    'siltbank--kestrel-gap-point': [-72642, 12376, -133345],
    'argent--anvil-point': [167947, 5302, 197025],
    'anvil--spindle-point': [183967, 66231, 169773],
    'bulwark--keelworks-point': [158724, 12139, 204236],
    'keelworks--argent-point': [-208257, 31088, -155446],
    'spindle--anvil-point': [188101, -21946, 176605],
    'morrow--lumen-point': [168554, -21666, 195379],
    'morrow--harrowbank-point': [-88492, 16400, -108378],
    'keelward--acheron-point': [-194560, 21916, -173687],
    'braidwater--acheron-point': [-198418, 31043, -167832],
    'watchfire--ironlock-point': [38102, 23717, 105416],
    'sidereal--parallax-point': [197539, -14189, 166823],
    'tripoint--lazaret-point': [178612, 94427, -144990],
    'triskel--boreal-point': [-198957, 56846, -160268],
    'lazaret--triskel-point': [-208257, 31088, -155446],
    'wardstone--sidereal-point': [170289, -10070, 194816],
    'ringflame--redwake-point': [-189824, 47451, -173828],
    'ringflame--torchline-point': [181694, 24937, 182807],
    // Break up repeated approach bearings and frame nearby worlds off-axis.
    'thalassa--crosswind-point': [-231291, 33387, -117858],
    'crosswind--horizon-drift-point': [223355, -59347, -91823],
    'crosswind--thalassa-point': [116737, 34180, 203453],
    'crosswind--siltbank-point': [-83135, -5302, -223048],
    'crosswind--kestrel-gap-point': [232015, 4922, 59715],
    'needlepoint--dovetail-point': [-258891, -14698, -35505],
    'needlepoint--kestrel-gap-point': [206789, 13132, -137502],
    'breakwater--helios-verge-point': [-233010, 21666, -117209],
    'horizon-drift--crownlight-point': [210005, -7836, -132957],
    'kestrel-gap--needlepoint-point': [-220790, 10551, -140149],
    'kestrel-gap--crosswind-point': [220082, -44067, 129131],
    'latchkey--horizon-drift-point': [-102722, 19053, -239971],
    'latchkey--crosswind-point': [240474, -43513, 85627],
    'argent--meridian-point': [-206157, -39, -161245],
    'anvil--argent-point': [-250442, -35171, -67399],
    'anvil--serein-point': [197210, -7836, -151287],
    'bulwark--meridian-point': [-260998, 18021, -7484],
    'bulwark--ash-register-point': [190766, -3563, -159489],
    'keelworks--bulwark-point': [210863, -97095, 114727],
    'spindle--wardline-point': [161400, 16340, -188478],
    'wardline--spindle-point': [-250442, -35171, -67399],
    'wardline--ash-register-point': [135403, 2166, 220713],
    'harrowbank--watchfire-point': [246177, -48160, 64268],
    'braidwater--morrow-point': [132207, 104431, -182911],
    'braidwater--tripoint-point': [-233373, -34207, 87981],
    'watchfire--acheron-point': [-208886, -23622, -155915],
    'watchfire--harrowbank-point': [232941, -38534, 106333],
    'watchfire--sable-cut-point': [222417, -41017, -103389],
    'unmoored--verdant-point': [-249940, 20673, -74856],
    'boreal--pale-ring-point': [-123582, 48466, -225565],
    'boreal--triskel-point': [233478, -64795, 91338],
    'boreal--farwatch-point': [223648, 33483, -103448],
    'farwatch--parallax-point': [-258891, -14698, -35505],
    'farwatch--longwatch-point': [153430, -3967, 208558],
    'farwatch--boreal-point': [210005, -7836, -132957],
    'parallax--farwatch-point': [257663, -18021, 18390],
    'wardstone--pale-ring-point': [-242991, 75048, -61838],
    'ember-drift--ringflame-point': [220082, -44067, 129131],
    'coppercut--slatefall-point': [-194627, 27799, -172767],
    'coppercut--sable-cut-point': [96403, 14336, 239904],
    'saltvault--ironlock-point': [-81407, 18021, -248091],
    'saltvault--sable-cut-point': [244739, 34581, 77200],
});
Object.assign(SECTOR_GATE_POSITIONS, RECHARTED_GATES);
