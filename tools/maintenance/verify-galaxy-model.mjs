import assert from 'node:assert/strict';
import {access, readFile} from 'node:fs/promises';
import {COMMODITIES, DEFAULT_DOCK_LOCATION_BY_SYSTEM, DEFAULT_NAV_LOCATION_BY_SYSTEM, DOCK_LOCATION_IDS, LOCATIONS, SHIPS} from '../../src/game/data.js';
import {careerPortId} from '../../src/game/sectorLocations.js';
import {JUMP_ROUTES, SYSTEMS} from '../../src/game/galaxy.js';
import {TRAFFIC_HULLS} from '../../src/game/corvetteMounts.js';
import {FACTION_FLEETS} from '../../src/game/factions.js';
import {GENERIC_STATION_PORTS} from '../../src/game/genericStationPorts.js';
import {RETIRED_HELIOS_PORTS} from '../../src/game/heliosMarch.js';
import {STATION_TEMPLATES} from '../../src/game/stationTemplates.js';

const root = new URL('../../', import.meta.url);
const readJson = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const model = await readJson('authoring/galaxy-model.json');
const [jumpMap, civilianVariants] = await Promise.all([
    readJson('authoring/' + model.jumpMap),
    readJson('authoring/civilian-variants.json'),
]);

function index(records) {
    const entries = new Map(records.map(record => [record.id, record]));
    assert.equal(entries.size, records.length, 'Duplicate model ID');
    return entries;
}

const systems = index(model.systems);
const ports = index(model.systems.flatMap(system => system.ports));
const sites = index(model.systems.flatMap(system => system.workSites));
const bodies = index(model.systems.flatMap(system => system.bodies));
const services = index(model.civilianServices);
const routes = new Map(jumpMap.routes.map(route => [
    [route.fromSystemId, route.toSystemId].sort().join('/'), route,
]));
const assets = new Set();
const registeredCapital = new Set(['concord-frigate', 'concord-cruiser', ...Object.keys(TRAFFIC_HULLS)]);
const solidSurfaces = new Set(['rocky', 'ocean', 'ice-planet', 'dwarf-planet', 'temperate',
    'rocky-moon', 'ice-moon', 'volcanic-moon', 'asteroid']);
const originalHelios = ['helix', 'rook', 'vesper', 'azure', 'cairn'];
const factions = Object.keys(FACTION_FLEETS);
const visitedPorts = new Set();
const timetable = new Map([...systems.keys()].map(id => [id, new Set()]));
const ledger = new Map([...ports.keys()].map(id => [id, new Map()]));

assert.equal(model.startSystemId, jumpMap.startSystemId);
assert.deepEqual(model.sectors, jumpMap.sectors);
assert.deepEqual([...systems.keys()].sort(), jumpMap.systems.map(system => system.id).sort());

function verifyFormation(faction, formation, role) {
    assert.ok(factions.includes(faction));
    assert.ok(formation.length > 0);
    const fleet = FACTION_FLEETS[faction];
    const registered = fleet[role] ?? fleet.pirate ?? [];
    const chartered = faction === 'independents' && role === 'escort' ? fleet.patrol : [];
    for (const {hullId, count} of formation) {
        assert.ok(Number.isInteger(count) && count > 0, hullId);
        if (registeredCapital.has(hullId)) {
            assert.equal(role, 'patrol');
            if (TRAFFIC_HULLS[hullId]) assert.equal(TRAFFIC_HULLS[hullId].faction, faction);
            else assert.equal(faction, 'concord');
        } else {
            assert.ok(registered.includes(hullId) || chartered.includes(hullId), faction + ' ' + role + ' ' + hullId);
        }
    }
}

for (const system of systems.values()) {
    assert.equal(system.sectorId, jumpMap.systems.find(entry => entry.id === system.id).sector, system.name);
    assert.ok(system.ports.length >= 1 && system.ports.length <= 5, system.name);
    const primaries = new Set(system.stellar.primaries.map(body => body.id));
    if (system.stellar.innerBarycenterId) primaries.add(system.stellar.innerBarycenterId);
    const localBodies = index(system.bodies);
    const inSystem = id => primaries.has(id) || localBodies.has(id);

    for (const body of system.bodies) {
        let parent = body.parentId;
        const seen = new Set([body.id]);
        while (parent) {
            assert.ok(inSystem(parent) && !seen.has(parent), 'Invalid orbit for ' + body.id);
            seen.add(parent);
            parent = localBodies.get(parent)?.parentId;
        }
        if (body.surfaceLandingPortIds.length) assert.ok(solidSurfaces.has(body.kind), body.id);
        for (const portId of body.surfaceLandingPortIds) {
            const port = ports.get(portId);
            assert.equal(port.placement.anchorId, body.id);
            assert.ok(['surface', 'asteroid-attached'].includes(port.placement.kind), portId);
        }
    }

    for (const port of system.ports) {
        assert.equal(port.systemId, system.id);
        assert.ok(inSystem(port.placement.anchorId), port.id);
        assert.ok(factions.includes(port.factionId), port.id);
        assert.ok(port.berthClasses.includes('pad'), port.id);
        assert.ok(port.berthClasses.every(berth => Object.hasOwn(model.berthClasses, berth)), port.id);
        const body = localBodies.get(port.placement.anchorId);
        if (port.placement.kind === 'surface' || port.placement.kind === 'asteroid-attached') {
            assert.ok(body?.surfaceLandingPortIds.includes(port.id), port.id);
            if (port.placement.kind === 'asteroid-attached') assert.equal(body.kind, 'asteroid', port.id);
        }
        if (port.placement.kind === 'surface') {
            assert.deepEqual(port.remoteTransferClasses ?? [], port.berthClasses.filter(berth => berth !== 'pad'), port.id);
        }
        const {variantId, sourceAsset, sourceLocationId} = port.visual;
        if (sourceAsset) assets.add(sourceAsset);
        if (sourceLocationId) assert.equal(LOCATIONS[sourceLocationId]?.kind, 'planet', port.id);
        if (variantId.startsWith('generic-')) {
            assert.ok(STATION_TEMPLATES[variantId], port.id);
            assert.equal(sourceAsset, 'assets/models/stations/' + variantId + '.glb', port.id);
        }
        if (port.legacyLocationId) {
            const legacy = GENERIC_STATION_PORTS[port.legacyLocationId];
            assert.equal((LOCATIONS[port.legacyLocationId] ?? legacy)?.name, port.name, port.id);
            if (legacy) assert.equal(variantId, legacy.stationLayout ?? legacy.stationTemplate, port.id);
        }
    }

    for (const site of system.workSites) {
        assert.ok(inSystem(site.anchorId), site.id);
        assert.equal(site.supportsLanding, false, site.id);
    }
    assert.ok(system.patrols.length, system.id);
    for (const patrol of system.patrols) {
        if (patrol.sortiesPerTenMinutes === 0) {
            assert.equal(patrol.formation.length, 0, system.id);
            assert.ok(patrol.duties.length > 0, system.id);
            continue;
        }
        assert.ok(patrol.sortiesPerTenMinutes > 0, system.id);
        assert.equal(ports.get(patrol.basePortId)?.systemId, system.id);
        verifyFormation(patrol.factionId, patrol.formation, 'patrol');
        if (patrol.formation.some(member => registeredCapital.has(member.hullId))) {
            assert.equal(patrol.deployment, 'outbound-formation', system.id);
        }
    }
}
assert.deepEqual(model.systems.flatMap(system => system.ports)
    .filter(port => port.placement.keepAuthoredPose).map(port => port.id).sort(), originalHelios.sort());
const expectedDocks = new Set([...ports.values()].map(port => port.legacyLocationId)
    .filter(id => id && !RETIRED_HELIOS_PORTS.has(id)));
assert.deepEqual(Object.keys(SYSTEMS).sort(), [...systems.keys()].sort());
for (const system of model.systems) {
    assert.ok(SYSTEMS[system.id].trafficModel, system.id);
    if (system.sectorId !== 'helios-march') {
        for (const body of system.bodies) {
            const live = Object.values(LOCATIONS).find(l => l.authoredBodyId === body.id)
                ?? SYSTEMS[system.id].background.find(reference => reference.id === body.id);
            assert.ok(live, body.id);
            assert.ok(live.position.every(Number.isFinite), body.id);
            if (body.kind !== 'background') {
                assert.equal(live.systemId,system.id);
                assert.deepEqual(live.surfaceLandingPortIds,body.surfaceLandingPortIds.map(careerPortId));
            }
        }
        for (const site of system.workSites) assert.equal(LOCATIONS[site.id]?.systemId,system.id,site.id);
    }
    assert.equal(LOCATIONS[DEFAULT_NAV_LOCATION_BY_SYSTEM[system.id]].systemId, system.id);
    assert.equal(LOCATIONS[DEFAULT_DOCK_LOCATION_BY_SYSTEM[system.id]].systemId, system.id);
    for (const port of system.ports) {
        const id = careerPortId(port.id);
        expectedDocks.add(id);
        const live = LOCATIONS[id];
        assert.equal(live.systemId, system.id, port.id);
        if (system.id === 'helios-verge') {
            assert.ok(port.placement.keepAuthoredPose);
            assert.equal(live.berthClasses, undefined);
            continue;
        }
        assert.equal(live.authoredPortId, port.id);
        assert.deepEqual(live.berthClasses, port.berthClasses);
        assert.deepEqual(live.visual, port.visual);
    }
}
assert.deepEqual([...expectedDocks].sort(), DOCK_LOCATION_IDS.slice().sort());

for (const route of JUMP_ROUTES) {
    const from = LOCATIONS[route.fromLocationId], to = LOCATIONS[route.toLocationId];
    assert.equal(from.destinationLocationId,to.id,route.id);
    assert.equal(to.destinationLocationId,from.id,route.id);
    for (const end of [from,to]) {
        assert.equal(end.position.length,3, end.id);
        assert.ok(end.position.every(Number.isFinite), end.id);
        for (const place of Object.values(LOCATIONS)) {
            if (place.systemId !== end.systemId || place.id === end.id ||
                !['planet','station','jump-point'].includes(place.kind)) continue;
            const distance = Math.hypot(...end.position.map((v,i) => v - place.position[i]));
            assert.ok(distance > end.radius + place.radius, end.id + ' overlaps ' + place.id);
        }
    }
    if (route.kind === 'ungated') {
        const fixes = Object.values(LOCATIONS).filter(l => l.scanRouteId === route.id);
        assert.ok(fixes.length > 0, route.id + ' requires a discoverable flight fix');
        assert.ok(fixes.every(fix => fix.systemId === route.discovery.systemId), route.id);
    }
}
const civilianIds = new Set();
for (const service of services.values()) {
    civilianIds.add(service.hullId);
    const hull = model.civilianHulls[service.hullId];
    assert.ok(hull, service.id);
    assert.ok(factions.includes(service.operatorFactionId), service.id);
    const {itinerary, cadence, routeIds} = service;
    const rate = cadence.departuresPerTenMinutes;
    assert.ok(Number.isFinite(rate) && rate > 0, service.id);
    assert.ok(itinerary.length >= 2, service.id);
    const requiredJumps = [];
    for (const [i, stop] of itinerary.entries()) {
        assert.ok(systems.has(stop.systemId), service.id);
        timetable.get(stop.systemId).add(service.id);
        if (stop.portId) {
            const port = ports.get(stop.portId);
            assert.equal(port.systemId, stop.systemId, service.id);
            assert.ok(port.berthClasses.includes(hull.berthClass), service.id + ' at ' + port.name);
            visitedPorts.add(stop.portId);
        }
        if (stop.workSiteId) {
            assert.ok(sites.has(stop.workSiteId), service.id);
            assert.ok(systems.get(stop.systemId).workSites.some(site => site.id === stop.workSiteId), service.id);
            assert.equal(i, itinerary.length - 1, service.id);
        }
        const previous = itinerary[i - 1]?.systemId;
        if (previous && previous !== stop.systemId) {
            const route = routes.get([previous, stop.systemId].sort().join('/'));
            assert.equal(route?.kind, 'gate', service.id + ' has no public jump');
            requiredJumps.push(route.id);
        }
    }
    assert.deepEqual(routeIds, requiredJumps, service.id);
    const origin = itinerary[0].portId;
    const destination = itinerary.at(-1).portId;
    assert.ok(origin && (destination || itinerary.at(-1).workSiteId), service.id);
    assert.equal(cadence.basis, destination ? 'per-direction' : 'round-trip', service.id);
    if (service.escort) {
        const {factionId, formation, everyNthDeparture} = service.escort;
        assert.ok(Number.isInteger(everyNthDeparture) && everyNthDeparture > 0, service.id);
        verifyFormation(factionId, formation, 'escort');
    }
    for (const [items, from, to] of [[service.outbound, origin, destination], [service.backhaul, destination, origin]]) {
        assert.ok(items.length, service.id);
        for (const item of items) {
            if (item.commodityId) assert.ok(Object.hasOwn(COMMODITIES, item.commodityId), service.id);
            else assert.ok(item.manifest.length > 0, service.id);
            if (!Object.hasOwn(item, 'plannedUnitsPerDeparture')) continue;
            const units = item.plannedUnitsPerDeparture;
            assert.ok(Number.isFinite(units) && units > 0, service.id);
            const material = item.commodityId ?? item.manifest;
            if (from) addMaterial(from, material, -units * rate);
            if (to) addMaterial(to, material, units * rate);
        }
    }
}

function addMaterial(portId, material, quantity) {
    const stock = ledger.get(portId);
    stock.set(material, (stock.get(material) ?? 0) + quantity);
}

for (const industry of model.industry) {
    assert.ok(ports.has(industry.portId));
    for (const [material, amount] of Object.entries(industry.inputsPerTenMinutes ?? {})) {
        assert.ok(amount > 0, industry.portId);
        addMaterial(industry.portId, material, -amount);
    }
    for (const [material, amount] of Object.entries(industry.outputsPerTenMinutes)) {
        assert.ok(amount > 0, industry.portId);
        addMaterial(industry.portId, material, amount);
    }
}
for (const [portId, stock] of ledger) {
    for (const [material, units] of stock) {
        assert.ok(units >= -0.000001, portId + ' has a ' + material + ' deficit of ' + -units);
    }
}

for (const system of systems.values()) {
    const scheduled = timetable.get(system.id);
    assert.ok(scheduled.size > 0, system.id);
    assert.deepEqual(system.serviceIds.slice().sort(), [...scheduled].sort(), system.id);
}
assert.equal(visitedPorts.size, ports.size);
assert.deepEqual([...civilianIds].sort(), Object.keys(model.civilianHulls).sort());
for (const variant of civilianVariants) {
    assert.equal(model.civilianHulls[variant.id]?.length, variant.length, variant.id);
}
for (const [id, hull] of Object.entries(model.civilianHulls)) {
    assert.ok(hull.asset || SHIPS[id] || TRAFFIC_HULLS[id], id);
    if (hull.asset) assets.add(hull.asset);
    assert.ok(hull.length > 0 && hull.length <= model.berthClasses[hull.berthClass].maxNpcDesignLength, id);
}
await Promise.all([...assets].map(asset => access(new URL(asset, root))));
const landable = [...bodies.values()].filter(body => body.surfaceLandingPortIds.length).length;
console.log(`Verified ${systems.size} systems, ${ports.size} ports, ${landable} landable bodies and ${services.size} services.`);
console.log('Legacy ports, patrol formations, public routes, berth classes, assets and quantified material balances match.');
