import {careerRegion,routePiratePressure} from './careerDanger.js';
import { GENERIC_STATION_PORTS } from './genericStationPorts.js';
import {MARCH_SYSTEMS, MARCH_LOCATIONS, RETIRED_HELIOS_PORTS} from './heliosMarch.js';
import { relocatedPortIds, SECTOR_SYSTEMS, SECTOR_LOCATIONS, CAREER_ROUTES } from './sectorLocations.js';
export { GALAXY_SECTORS } from './sectorLocations.js';
import {MARCH_CHART, MARCH_ROUTES} from './heliosMarchModel.js';
// Galaxy data and navigation helpers.
//
// This module deliberately owns no rendering or game-state code.  It is a
// small, JSON-shaped catalogue that can be consumed by the save, map, and
// flight layers without introducing a data.js dependency (and therefore no
// import cycle).

const deepFreeze = (value) => {
    if (!value || typeof value !== 'object' || Object.isFrozen(value))
        return value;
    Object.freeze(value);
    for (const child of Object.values(value))
        deepFreeze(child);
    return value;
};

const SYSTEM_DEFINITIONS = {
    'helios-verge': {
        id: 'helios-verge',
        name: 'Helios Verge',
        displayName: 'Helios Verge',
        shortName: 'HELIOS',
        visible: true,
        visibleFromStart: true,
        discoveryRequired: false,
        character: 'frontier crossroads',
        economicRole: 'raw materials and regional trade',
        locations: [
            'helix',
            'rook',
            'vesper',
            'azure',
            'shardbelt',
            'mourning-line',
            'cairn',
            'verge-meridian-point',
        ],
    },
    meridian: {
        id: 'meridian',
        name: 'Meridian',
        displayName: 'Meridian',
        shortName: 'MERIDIAN',
        visible: true,
        visibleFromStart: true,
        discoveryRequired: false,
        character: 'wealthy and regulated',
        economicRole: 'manufacturing and consumption',
        locations: [
            'meridian-prime',
            'argent',
            'gatehouse-twelve',
            'foundry-lanes',
            'meridian-verge-point',
            'verge-pale-point',
            // Chapter 1 reads this buoy twice; it must exist in flight.
            'meridian:old-relay',
        ],
    },
    redwake: {
        id: 'redwake',
        name: 'Redwake',
        displayName: 'Redwake',
        shortName: 'REDWAKE',
        visible: true,
        visibleFromStart: true,
        discoveryRequired: false,
        character: 'sparse and lawless',
        economicRole: 'contraband and scarce goods',
        locations: [
            'blackglass',
            'cinder',
            'torchwell',
            'redwake-belt',
            'redwake-verge-point',
        ],
    },
    'pale-ring': {
        id: 'pale-ring',
        name: 'Pale Ring',
        displayName: 'Pale Ring',
        shortName: 'PALE RING',
        visible: true,
        visibleFromStart: true,
        discoveryRequired: false,
        character: 'remote and unexplored',
        economicRole: 'science and specialist resources',
        locations: [
            'nacre',
            'boreal',
            'shepherd',
            'pale-rings',
            'pale-acheron-point',
            'pale-verge-point',
            'verge-redwake-point',
        ],
    },
    acheron: {id:'acheron',name:'Acheron',displayName:'Acheron',shortName:'ACHERON',visible:true,visibleFromStart:true,discoveryRequired:false,character:'Alliance stronghold around a black hole',economicRole:'independent shipbuilding and frontier exports',locations:['haven','league-yard','cinderfall','acheron-belt','acheron-pale-point']},
};

// The location catalogue is intentionally independent of data.js.  Existing
// locations are represented by their stable IDs here, while the game can
// continue to use the richer rendering/economy records from data.js until
// the galaxy migration is complete.
const LOCATION_DEFINITIONS = {
    "acheron-belt": {"id": "acheron-belt", "name": "The Shattered Crown", "kind": "field", "systemId": "acheron", "major": false, "services": ["mining"]},
    "cinderfall": {"id": "cinderfall", "name": "Cinderfall Habitat", "kind": "station", "systemId": "acheron", "major": true, "services": ["market", "missions", "repairs", "ordnance", "ships", "outfitting"]},
    "league-yard": {"id": "league-yard", "name": "Unity Shipworks", "kind": "station", "systemId": "acheron", "major": true, "services": ["market", "missions", "repairs", "ordnance", "ships", "outfitting"]},
    "haven": {"id": "haven", "name": "Haven Freeport", "kind": "station", "systemId": "acheron", "major": true, "services": ["market", "missions", "repairs", "ordnance", "ships", "outfitting"]},
    helix: { id: 'helix', name: 'Helix Freeport', kind: 'station', systemId: 'helios-verge', major: true, services: ['market', 'missions', 'repairs', 'ordnance', 'ships', 'outfitting'] },
    rook: { id: 'rook', name: 'Rookhaven Bastion', kind: 'station', systemId: 'helios-verge', major: true, services: ['market', 'missions', 'repairs', 'ordnance', 'ships', 'bounties'] },
    vesper: { id: 'vesper', name: 'Vesper Colony', kind: 'planet', systemId: 'helios-verge', major: true, services: ['market', 'missions', 'repairs', 'ordnance'] },
    azure: { id: 'azure', name: 'Azure Reach', kind: 'planet', systemId: 'helios-verge', major: true, services: ['market', 'missions', 'repairs', 'ordnance'] },
    shardbelt: { id: 'shardbelt', name: 'The Shattered Crown', kind: 'field', systemId: 'helios-verge', major: false, services: ['mining', 'missions'] },
    'mourning-line': { id: 'mourning-line', name: 'Mourning Line', kind: 'graveyard', systemId: 'helios-verge', major: false, services: ['salvage', 'missions', 'racing'] },
    cairn: { id: 'cairn', name: 'Cairn Yard', kind: 'station', systemId: 'helios-verge', major: false, services: ['ordnance', 'repairs', 'racing'] },

    'meridian-prime': { id: 'meridian-prime', name: 'Meridian Prime', kind: 'planet', systemId: 'meridian', major: true, services: ['market', 'missions', 'repairs', 'ordnance'] },
    argent: { id: 'argent', name: 'Argent Shipworks', kind: 'station', systemId: 'meridian', major: true, services: ['market', 'missions', 'repairs', 'ordnance', 'ships', 'outfitting'] },
    'gatehouse-twelve': { id: 'gatehouse-twelve', name: 'Gatehouse Twelve', kind: 'station', systemId: 'meridian', major: false, services: ['ordnance', 'repairs', 'customs'] },
    'foundry-lanes': { id: 'foundry-lanes', name: 'The Foundry Lanes', kind: 'field', systemId: 'meridian', major: false, services: ['missions'] },

    blackglass: { id: 'blackglass', name: 'Blackglass', kind: 'settlement', systemId: 'redwake', major: true, services: ['market', 'missions', 'repairs', 'ordnance', 'bounties'] },
    cinder: { id: 'cinder', name: 'Cinder Station', kind: 'station', systemId: 'redwake', major: true, services: ['market', 'missions', 'repairs', 'ordnance'] },
    torchwell: { id: 'torchwell', name: 'Torchwell', kind: 'station', systemId: 'redwake', major: false, services: ['ordnance', 'repairs'] },
    'redwake-belt': { id: 'redwake-belt', name: 'Redwake Belt', kind: 'field', systemId: 'redwake', major: false, services: ['missions', 'bounties'] },

    nacre: { id: 'nacre', name: 'Nacre Station', kind: 'station', systemId: 'pale-ring', major: true, services: ['market', 'missions', 'repairs', 'ordnance', 'research'] },
    boreal: { id: 'boreal', name: 'Boreal', kind: 'planet', systemId: 'pale-ring', major: true, services: ['market', 'missions', 'repairs', 'ordnance'] },
    shepherd: { id: 'shepherd', name: 'Shepherd Relay', kind: 'station', systemId: 'pale-ring', major: false, services: ['ordnance', 'repairs', 'navigation'] },
    'pale-rings': { id: 'pale-rings', name: 'The Pale Rings', kind: 'field', systemId: 'pale-ring', major: false, services: ['missions', 'research'] },
};

const routeDefinition = (id, fromSystemId, toSystemId, fromLocationId, toLocationId, pirateMultiplier = 1) => ({
    id,
    from: fromSystemId,
    to: toSystemId,
    fromSystemId,
    toSystemId,
    sourceSystemId: fromSystemId,
    destinationSystemId: toSystemId,
    systemIds: [fromSystemId, toSystemId],
    fromLocationId,
    toLocationId,
    endpointLocationIds: [fromLocationId, toLocationId],
    endpoints: {
        [fromSystemId]: fromLocationId,
        [toSystemId]: toLocationId,
    },
    // Inter-system jumps are free. These flat fields make the zero-cost rule
    // easy for callers to inspect, while the nested form is convenient when
    // summing a multi-jump plan.
    creditCost: 0,
    creditsCost: 0,
    cost: { credits: 0 },
    jumpCost: { credits: 0 },
    pirateMultiplier,
});

// Keep the four original IDs, arrival anchors and pressure multipliers.
const legacyRouteOrder = ['verge-meridian', 'meridian-pale', 'pale-redwake', 'pale-acheron'];
const marchRouteIds = new Set(MARCH_ROUTES.map(route => route.id));
const routeRegistry = [
    ...legacyRouteOrder.map(id => CAREER_ROUTES.find(route => route.id === id)),
    ...MARCH_ROUTES.filter(route => !route.endpointLocationIds),
    ...CAREER_ROUTES.filter(route => !marchRouteIds.has(route.id)),
];
const ROUTE_DEFINITIONS = routeRegistry.map(route => {
    const {fromSystemId: from, toSystemId: to} = route;
    const [departure, arrival] = route.endpointLocationIds ?? [from + '--' + to + '-point', to + '--' + from + '-point'];
    const pressure = {'pale-redwake':1.85, 'pale-acheron':1.25}[route.id]
        ?? (route.endpointLocationIds ? 1 : {patrolled:.75, open:1, exposed:1.55}[route.security]);
    return {...routeDefinition(route.id, from, to, departure, arrival, pressure), ...route};
});

const jumpPoint = (id, systemId, routeId, pairedLocationId) => ({
    id,
    name: 'Jump point',
    kind: 'jump-point',
    systemId,
    routeId,
    pairedLocationId,
    major: false,
    services: ['navigation'],
});

for (const system of Object.values({...MARCH_SYSTEMS,...SECTOR_SYSTEMS})) {
    const existing = SYSTEM_DEFINITIONS[system.id];
    SYSTEM_DEFINITIONS[system.id] = {...system, ...existing, sectorId:system.sectorId, chart:system.chart,
        stellar:system.stellar, density:system.density, authority:system.authority, landmark:system.landmark,
        economicRole:system.economicRole, flightSite:system.flightSite, trafficModel:true, locations:existing?.locations ?? []};
}
for (const {id, chart, sector} of MARCH_CHART) {
    Object.assign(SYSTEM_DEFINITIONS[id], {chart, sectorId:sector});
}
function addChartRoute(route) {
    for (const [systemId, id, paired] of [
        [route.fromSystemId, route.fromLocationId, route.toLocationId],
        [route.toSystemId, route.toLocationId, route.fromLocationId],
    ]) {
        LOCATION_DEFINITIONS[id] = jumpPoint(id, systemId, route.id, paired);
        if (route.kind === 'ungated') LOCATION_DEFINITIONS[id].discoveryRouteId = route.id;
        const ids = SYSTEM_DEFINITIONS[systemId].locations;
        if (!ids.includes(id)) ids.push(id);
    }
}

// `locationIds` is the integration-facing name.  Keep `locations` as a
// readable alias for consumers that treat a system record as a catalogue.
const chartServiceNames = {repair: 'repairs', shipyard: 'ships'};
function addChartLocation({id, name, kind, systemId, major, services}) {
    LOCATION_DEFINITIONS[id] = {id, name, kind, systemId, major, services: Object.keys(services ?? {})
        .filter(service => services[service]).map(service => chartServiceNames[service] ?? service)};
    SYSTEM_DEFINITIONS[systemId].locations.push(id);
}
// Retain the original chart ordering for saved targets and seeded selectors.
ROUTE_DEFINITIONS.slice(0,MARCH_ROUTES.length).forEach(addChartRoute);
Object.values({...GENERIC_STATION_PORTS,...MARCH_LOCATIONS})
    .filter(location => !RETIRED_HELIOS_PORTS.has(location.id)).forEach(addChartLocation);
ROUTE_DEFINITIONS.slice(MARCH_ROUTES.length).forEach(addChartRoute);
Object.values(SECTOR_LOCATIONS).forEach(addChartLocation);
for (const id of relocatedPortIds) delete LOCATION_DEFINITIONS[id];
for (const system of Object.values(SYSTEM_DEFINITIONS)) {
    system.locations = system.locations.filter(id => !relocatedPortIds.has(id));
    system.locationIds = system.locations.slice();
    system.security = careerRegion(system.id);
}

// Public definitions are frozen so a caller cannot accidentally alter route
// topology for the rest of a session.  They remain ordinary JSON data.
export const SYSTEMS = deepFreeze(SYSTEM_DEFINITIONS);
export const LOCATIONS = deepFreeze(LOCATION_DEFINITIONS);
export const JUMP_ROUTES = deepFreeze(ROUTE_DEFINITIONS);
export const SYSTEM_IDS = Object.freeze(Object.keys(SYSTEMS));
export const LOCATION_IDS = Object.freeze(Object.keys(LOCATIONS));
export const ROUTE_IDS = Object.freeze(JUMP_ROUTES.map((route) => route.id));

// Descriptive aliases keep the data catalogue pleasant to consume from code
// that uses either "route" or "location" terminology.
export const GALAXY_SYSTEMS = SYSTEMS;
export const GALAXY_LOCATIONS = LOCATIONS;
export const ROUTES = JUMP_ROUTES;
export const JUMP_ROUTE_BY_ID = Object.freeze(Object.fromEntries(JUMP_ROUTES.map((route) => [route.id, route])));
export const JUMP_POINTS = Object.freeze(Object.fromEntries(
    Object.entries(LOCATIONS).filter(([, location]) => location.kind === 'jump-point'),
));

const asString = (value) => typeof value === 'string' && value.length > 0 ? value : undefined;
const numberOrUndefined = (value) => {
    if (typeof value === 'number')
        return Number.isFinite(value) ? value : undefined;
    if (typeof value !== 'string' || value.trim() === '')
        return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
};
const nonNegativeNumber = (value, fallback = 0) => {
    const parsed = numberOrUndefined(value);
    return parsed === undefined ? fallback : Math.max(0, parsed);
};
const clamp01 = (value) => Math.max(0, Math.min(1, nonNegativeNumber(value)));

const inputId = (input, key) => {
    if (typeof input === 'string')
        return input;
    if (!input || typeof input !== 'object')
        return undefined;
    return asString(input[key]);
};

export const getSystem = (systemId) => {
    const id = inputId(systemId, 'systemId') ?? asString(systemId);
    return id ? SYSTEMS[id] : undefined;
};

export const systemById = getSystem;

export const hasSystem = (systemId) => Boolean(getSystem(systemId));
export const isKnownSystem = hasSystem;
export const isSystemVisible = (systemId) => Boolean(getSystem(systemId)?.visibleFromStart ?? getSystem(systemId)?.visible);

export const getLocation = (locationId) => {
    const id = inputId(locationId, 'locationId') ?? asString(locationId);
    return id ? LOCATIONS[id] : undefined;
};

export const hasLocation = (locationId) => Boolean(getLocation(locationId));

const systemIdFromInput = (input) => {
    const direct = asString(input);
    if (direct && SYSTEMS[direct])
        return direct;
    if (direct && LOCATIONS[direct])
        return LOCATIONS[direct].systemId;
    if (input && typeof input === 'object') {
        const systemId = asString(input.systemId);
        if (systemId && SYSTEMS[systemId])
            return systemId;
        const locationId = asString(input.locationId) ?? asString(input.id);
        if (locationId && LOCATIONS[locationId])
            return LOCATIONS[locationId].systemId;
    }
    return undefined;
};

export const systemIdForLocation = (locationId) => getLocation(locationId)?.systemId;
export const locationSystemId = systemIdForLocation;
export const getSystemForLocation = (locationId) => {
    const systemId = systemIdForLocation(locationId);
    return systemId ? SYSTEMS[systemId] : undefined;
};

export const locationIdsForSystem = (systemId) => {
    const id = systemIdFromInput(systemId);
    return id ? SYSTEMS[id].locations.slice() : [];
};

export const locationsForSystem = (systemId) => locationIdsForSystem(systemId)
    .map((locationId) => LOCATIONS[locationId])
    .filter(Boolean);

export const getLocationsForSystem = locationsForSystem;
export const locationsBySystem = (systemId) => locationsForSystem(systemId);
export const groupLocationsBySystem = () => Object.fromEntries(
    SYSTEM_IDS.map((systemId) => [systemId, locationIdsForSystem(systemId)]),
);

const routeById = (routeId) => JUMP_ROUTES.find((route) => route.id === routeId);
const routeReferenceId = (reference) => {
    if (typeof reference === 'string')
        return reference;
    if (!reference || typeof reference !== 'object')
        return undefined;
    return asString(reference.routeId) ?? asString(reference.id);
};

const routeMatchesSystems = (route, first, second) =>
    (route.fromSystemId === first && route.toSystemId === second) ||
    (route.fromSystemId === second && route.toSystemId === first);

export const routeBetween = (first, second) => {
    const firstSystemId = systemIdFromInput(first);
    const secondSystemId = systemIdFromInput(second);
    if (!firstSystemId || !secondSystemId || firstSystemId === secondSystemId)
        return undefined;
    return JUMP_ROUTES.find((route) => routeMatchesSystems(route, firstSystemId, secondSystemId));
};

export const routeBetweenSystems = routeBetween;

export const getRoute = (reference, second) => {
    const referenceId = routeReferenceId(reference);
    if (referenceId) {
        const exact = routeById(referenceId);
        if (exact)
            return exact;
        const endpointRoute = JUMP_ROUTES.find((route) => route.endpointLocationIds.includes(referenceId));
        if (endpointRoute)
            return endpointRoute;
    }
    if (second !== undefined)
        return routeBetween(reference, second);
    if (reference && typeof reference === 'object')
        return routeBetween(reference.fromSystemId ?? reference.from, reference.toSystemId ?? reference.to);
    return undefined;
};

const orientedRoute = (route, originSystemId) => {
    if (!route || route.fromSystemId === originSystemId)
        return route;
    if (route.toSystemId !== originSystemId)
        return undefined;
    return {
        ...route,
        from: route.toSystemId,
        to: route.fromSystemId,
        fromSystemId: route.toSystemId,
        toSystemId: route.fromSystemId,
        sourceSystemId: route.toSystemId,
        destinationSystemId: route.fromSystemId,
        fromLocationId: route.toLocationId,
        toLocationId: route.fromLocationId,
        systemIds: [route.toSystemId, route.fromSystemId],
        endpointLocationIds: [route.toLocationId, route.fromLocationId],
        endpoints: {
            [route.toSystemId]: route.toLocationId,
            [route.fromSystemId]: route.fromLocationId,
        },
    };
};

// The raw catalogue also contains uncharted vectors. Every route planner
// defaults to the public gate network until the pilot supplies discoveries.
export const routeAvailable = (route, discoveredRouteIds = []) => Boolean(route &&
    (route.kind !== 'ungated' || (Array.isArray(discoveredRouteIds) && discoveredRouteIds.includes(route.id))));

const localRoutes = Object.fromEntries(SYSTEM_IDS.map(id => [id, JUMP_ROUTES.filter(route =>
    route.fromSystemId === id || route.toSystemId === id)]));
export const directlyConnectedRoutes = (systemId, options = {}) => {
    const id = systemIdFromInput(systemId);
    if (!id)
        return [];
    return localRoutes[id]
        .filter((route) => routeAvailable(route, options?.discoveredRouteIds))
        .map((route) => orientedRoute(route, id));
};

export const connectedRoutes = directlyConnectedRoutes;
export const routesForSystem = directlyConnectedRoutes;
export const directRoutesFrom = directlyConnectedRoutes;
export const directlyConnectedSystems = (systemId, options) => directlyConnectedRoutes(systemId, options)
    .map((route) => route.toSystemId);
export const neighborsOf = directlyConnectedSystems;

const routeBetweenIds = (firstSystemId, secondSystemId) => {
    const route = routeBetween(firstSystemId, secondSystemId);
    return route ? orientedRoute(route, firstSystemId) : undefined;
};

export const shortestSystemPath = (from, to, options) => {
    const fromSystemId = systemIdFromInput(from);
    const toSystemId = systemIdFromInput(to);
    if (!fromSystemId || !toSystemId)
        return null;
    if (fromSystemId === toSystemId)
        return [fromSystemId];

    const queue = [fromSystemId];
    const previous = new Map([[fromSystemId, null]]);
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
        const current = queue[cursor];
        for (const route of localRoutes[current]) {
            if (!routeAvailable(route, options?.discoveredRouteIds)) continue;
            const neighbor = route.fromSystemId === current ? route.toSystemId : route.fromSystemId;
            if (previous.has(neighbor))
                continue;
            previous.set(neighbor, current);
            queue.push(neighbor);
            if (neighbor === toSystemId)
                break;
        }
        if (previous.has(toSystemId))
            break;
    }
    if (!previous.has(toSystemId))
        return null;

    const path = [];
    for (let current = toSystemId; current !== null; current = previous.get(current))
        path.push(current);
    path.reverse();
    return path;
};

export const shortestPath = shortestSystemPath;
export const findShortestPath = shortestSystemPath;

export const shortestRoutePath = (from, to, options) => {
    const path = shortestSystemPath(from, to, options);
    if (!path)
        return null;
    const routes = [];
    for (let index = 1; index < path.length; index += 1)
        routes.push(routeBetweenIds(path[index - 1], path[index]));
    return routes;
};

export const systemHops = (from, to, options) => {
    const path = shortestSystemPath(from, to, options);
    return path ? path.length - 1 : null;
};

export const shortestSystemHops = systemHops;
export const hopsBetweenSystems = systemHops;
export const shortestHops = systemHops;

const zeroCost = () => ({ credits: 0 });

const planFailure = (reason, origin, destination) => ({
    ok: false,
    valid: false,
    reason,
    error: reason,
    origin,
    destination,
    originSystemId: systemIdFromInput(origin) ?? null,
    destinationSystemId: systemIdFromInput(destination) ?? null,
    systemPath: null,
    routes: [],
    hopCount: null,
    hops: null,
    cost: zeroCost(),
    creditCost: 0,
});

// Plan a trip from a system or location to another system or location.  The
// final location is optional: when it is a station inside the destination
// system, the plan reports the jump-point arrival separately so the caller can
// follow it with an ordinary local hyperdrive trip.
export const planRemoteDestination = (origin, destination, options = {}) => {
    if (destination === undefined && origin && typeof origin === 'object') {
        destination = origin.destination ?? origin.to ?? origin.destinationId;
        origin = origin.origin ?? origin.from ?? origin.originId;
    }
    const originSystemId = getLocation(origin)?.systemId ?? systemIdFromInput(origin);
    const destinationSystemId = getLocation(destination)?.systemId ?? systemIdFromInput(destination);
    if (!originSystemId)
        return planFailure('invalid-origin', origin, destination);
    if (!destinationSystemId)
        return planFailure('invalid-destination', origin, destination);

    const originLocationId = getLocation(origin)?.id;
    const destinationLocation = getLocation(destination);
    const destinationLocationId = destinationLocation?.id;
    if (destinationLocation?.discoveryRouteId && !routeAvailable(getRoute(destinationLocation.discoveryRouteId), options?.discoveredRouteIds))
        return planFailure('uncharted-destination', origin, destination);
    const systemPath = shortestSystemPath(originSystemId, destinationSystemId, options);
    if (!systemPath)
        return planFailure('unreachable-destination', origin, destination);

    const routes = shortestRoutePath(originSystemId, destinationSystemId, options) ?? [];
    const firstRoute = routes.length > 0 ? routes[0] : null;
    const lastRoute = routes.length > 0 ? routes[routes.length - 1] : null;
    const jumpArrivalLocationId = lastRoute?.toLocationId ?? null;
    const localDestinationId = destinationLocationId ?? null;
    const useDestinationLocation = options && options.arriveAtDestination === true;
    return {
        ok: true,
        valid: true,
        origin,
        destination,
        originSystemId,
        destinationSystemId,
        originLocationId: originLocationId ?? null,
        destinationLocationId: localDestinationId,
        systemPath,
        systems: systemPath.map((systemId) => SYSTEMS[systemId]),
        routes,
        routeIds: routes.map((route) => route.id),
        hopCount: routes.length,
        hops: routes.length,
        firstRoute,
        nextRoute: firstRoute,
        nextSystemId: systemPath.length > 1 ? systemPath[1] : null,
        nextJumpPointId: firstRoute?.fromLocationId ?? null,
        jumpArrivalLocationId,
        arrivalLocationId: systemPath.length === 1 && localDestinationId
            ? localDestinationId
            : (useDestinationLocation && localDestinationId ? localDestinationId : jumpArrivalLocationId),
        requiresLocalTransfer: Boolean(localDestinationId && localDestinationId !== jumpArrivalLocationId),
        cost: zeroCost(),
        creditCost: 0,
    };
};

export const planRemoteTrip = planRemoteDestination;
export const planInterSystemTravel = planRemoteDestination;
export const planJump = planRemoteDestination;
export const planRoute = planRemoteDestination;

const routeFromPressureReference = (reference) => {
    if (reference && typeof reference === 'object' && reference.id && reference.fromSystemId && reference.toSystemId)
        return getRoute(reference);
    const exact = getRoute(reference);
    if (exact)
        return exact;
    const systemId = systemIdFromInput(reference);
    if (!systemId)
        return undefined;
    const routes = directlyConnectedRoutes(systemId);
    return routes.length === 1 ? routes[0] : undefined;
};

const looksLikeRouteReference = (value) => {
    if (typeof value !== 'string')
        return Boolean(value && typeof value === 'object' && (value.routeId || (value.fromSystemId && value.toSystemId)));
    return Boolean(getRoute(value) || SYSTEMS[value] || LOCATIONS[value]);
};

const itemValue = (item, unitValues = {}) => {
    if (typeof item === 'number')
        return Math.max(0, Number.isFinite(item) ? item : 0);
    if (!item || typeof item !== 'object')
        return 0;
    const total = numberOrUndefined(item.totalValue ?? item.total ?? item.value);
    if (total !== undefined && item.units === undefined && item.quantity === undefined)
        return Math.max(0, total);
    const units = nonNegativeNumber(item.units ?? item.quantity ?? item.count, 1);
    const unit = numberOrUndefined(item.unitValue ?? item.unitPrice ?? item.price ?? item.valuePerUnit);
    if (unit !== undefined)
        return units * Math.max(0, unit);
    return units * Math.max(0, numberOrUndefined(unitValues[item.commodityId ?? item.id]) ?? 1);
};

// Read a value from the common player/manifest shapes without importing the
// economy catalogue.  A caller can pass `unitValues` when a cargo quantity
// map needs to be converted to credits.
export const cargoHoldValue = (input, options = {}) => {
    const direct = numberOrUndefined(input);
    if (direct !== undefined)
        return Math.max(0, direct);
    if (!input || typeof input !== 'object')
        return 0;

    for (const key of ['cargoValue', 'holdValue', 'manifestValue', 'cargoCredits', 'totalCargoValue']) {
        const value = numberOrUndefined(input[key]);
        if (value !== undefined)
            return Math.max(0, value);
    }

    const unitValues = options && typeof options.unitValues === 'object' ? options.unitValues : {};
    let total = 0;
    if (Array.isArray(input.sealedCargo))
        for (const item of input.sealedCargo)
            total += itemValue(item, unitValues);
    if (Array.isArray(input.cargo))
        for (const item of input.cargo)
            total += itemValue(item, unitValues);
    else if (input.cargo && typeof input.cargo === 'object') {
        for (const [commodityId, quantity] of Object.entries(input.cargo)) {
            const unitValue = numberOrUndefined(unitValues[commodityId]);
            if (quantity && typeof quantity === 'object')
                total += itemValue({ ...quantity, commodityId }, unitValues);
            else
                total += nonNegativeNumber(quantity) * Math.max(0, unitValue ?? 1);
        }
    }
    return Math.max(0, Number.isFinite(total) ? total : 0);
};

export const cargoValue = cargoHoldValue;

const pressureArgs = (routeReference, cargoInput, options) => {
    // Accept both `(route, cargo)` and the natural-language-shaped
    // `(cargo, route)` form.  The former remains the documented form.
    if (!looksLikeRouteReference(routeReference) && looksLikeRouteReference(cargoInput))
        return { routeReference: cargoInput, cargoInput: routeReference, options: options ?? {} };
    return { routeReference, cargoInput, options: options ?? {} };
};

const pressureDetails = (routeReference, cargoInput, options = {}) => {
    const args = pressureArgs(routeReference, cargoInput, options);
    const route = routeFromPressureReference(args.routeReference);
    const holdValue = cargoHoldValue(args.cargoInput, args.options);
    if (!route) {
        return {
            routeId: null,
            cargoValue: holdValue,
            proximity: 0,
            basePressure: 0,
            routeMultiplier: 0,
            pressure: 0,
            risk: 0,
            interceptChance: 0,
        };
    }

    const configuredScale = numberOrUndefined(args.options.valueScale ?? args.options.cargoValueScale);
    const valueScale = configuredScale !== undefined && configuredScale > 0 ? configuredScale : 5000;
    // A saturating curve keeps normal holds readable while guaranteeing that
    // more valuable cargo never lowers the pressure.
    const cargoFraction = holdValue <= 0 ? 0 : holdValue / (holdValue + valueScale);
    const basePressure = 0.025 + cargoFraction * 0.55;
    const routeMultiplier = nonNegativeNumber(route.pirateMultiplier, 1) || 1;
    let proximity = numberOrUndefined(args.options.proximity ?? args.options.jumpPointProximity);
    if (proximity === undefined)
        proximity = args.options.atJumpPoint === false ? 0.55 : 1;
    proximity = clamp01(proximity);
    const regionalPressure = routePiratePressure(route, args.options.arrivalSystemId, args.options.world);
    const pressure = clamp01(basePressure * routeMultiplier * proximity * regionalPressure);
    return {
        routeId: route.id,
        route,
        cargoValue: holdValue,
        cargoFraction,
        proximity,
        basePressure,
        routeMultiplier,
        regionalPressure,
        pressure,
        risk: pressure,
        interceptChance: pressure,
    };
};

export const piratePressureDetails = pressureDetails;
export const cargoPiratePressure = (routeReference, cargoInput, options = {}) => pressureDetails(routeReference, cargoInput, options).pressure;
export const piratePressureAtJumpPoint = cargoPiratePressure;
export const pirateInterceptRisk = cargoPiratePressure;
export const piratePressureForCargo = (cargoInput, routeReference, options = {}) => cargoPiratePressure(routeReference, cargoInput, options);
export const jumpPiracyRisk = cargoPiratePressure;
