import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { modelGeometry, stationModel } from '../helpers/station-model.mjs';
import { LOCATIONS, SHIPS, dockLocationIdsForSystem } from '../../src/game/data.js';
import { GENERIC_STATION_PORTS } from '../../src/game/genericStationPorts.js';
import { careerPortId } from '../../src/game/sectorLocations.js';
import { stationApproach, stationBerth, stationTrafficBerthCount, reserveStationDock, updateStationDock } from '../../src/game/stationTraffic.js';
import { fittedPlayerBerths } from '../../src/game/shipLanding.js';
import { shipVsStation } from '../../src/game/shipCollision.js';
import { addStationDressing, paintStation, stationFinish, stationFinishIndex } from '../../src/game/stationDressing.js';
import { buildStationCollider } from '../../src/game/stationCollision.js';
import { STATION_TEMPLATES, stationModelId } from '../../src/game/stationTemplates.js';
import { GameSession } from '../../src/game/game.js';
import { loadStationAssemblyShip, npcShipScaleForVariant } from '../../src/game/render.js';

test('each generic station family has three separate Career layouts', () => {
    const ports = Object.values(GENERIC_STATION_PORTS);
    const layoutsByFamily = Map.groupBy(ports, port => port.stationTemplate);
    assert.equal(layoutsByFamily.size, 12);
    for (const [family, layouts] of layoutsByFamily) {
        assert.equal(layouts.length, 3, family);
        assert.equal(new Set(layouts.map(stationModelId)).size, 3, family);
    }
});

test('freight roofs and floors have one visible surface at each cargo seat', () => {
    const model = new THREE.Group();
    const socket = new THREE.Group();
    socket.name = 'socket_cargo_001';
    socket.userData.stationProp = {width: 1, height: 1, depth: 1};
    model.add(socket);
    const fittings = addStationDressing(model, 'independents');
    fittings.updateWorldMatrix(true, true);
    for (const sign of [-1, 1]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(.12, .5 + sign * 2, .13),
            new THREE.Vector3(0, -sign, 0));
        const hits = ray.intersectObject(fittings, true);
        assert.equal(hits[0].object.name, 'Freight container frames');
        const paint = hits.find(hit => hit.object.name === 'Corrugated freight containers');
        assert.ok(paint.distance - hits[0].distance > .01);
    }
});

test('station paint reaches the broad hull surfaces and preserves mapped and luminous detail', () => {
    const atlas = new THREE.Texture();
    const make = name => Object.assign(new THREE.MeshStandardMaterial({map: atlas, color: 0x888888}), {name});
    const hull = ['armor', 'gunmetal', 'frame', 'galvanized rail', 'Unmoored weathered copper', 'torchwell · metal'].map(make);
    const protectedSurfaces = [
        make('ceramic stencil'), make('basalt'), make('suite windows'),
        Object.assign(make('frame'), {transparent: true}),
        Object.assign(make('armor'), {emissiveMap: atlas}),
        Object.assign(make('armor'), {emissive: new THREE.Color(0x883300)}),
        Object.assign(make('oxide stripe'), {polygonOffset: true}),
    ];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), [...hull, ...protectedSurfaces]);
    const finish = stationFinish('concord', 0, 'generic-garrison');
    paintStation(mesh, finish, 'redwake');
    const firstCoat = hull.map(m => m.color.clone());
    for (const material of hull) {
        assert.equal(material.userData.stationPaint, finish.key, material.name);
        assert.equal(material.map, atlas);
    }
    assert.ok(hull[0].color.b > hull[0].color.r, 'blue main plating');
    assert.ok(hull[2].color.g > hull[0].color.g * 2, 'pale structural frame');
    for (const material of protectedSurfaces) {
        assert.equal(material.userData.stationPaint, undefined, material.name);
        assert.equal(material.color.getHex(), 0x888888);
    }
    paintStation(mesh, stationFinish('pirates', 1, 'generic-stockade'), 'hushstep');
    paintStation(mesh, finish, 'redwake');
    hull.forEach((m, i) => assert.ok(m.color.equals(firstCoat[i]), m.name));
    const panel = make('pale armor');
    const panelMesh = new THREE.Mesh(mesh.geometry, panel);
    const ceiling = new THREE.Color(0xcccccc).r;
    for (const type of ['generic-garrison', 'generic-quarantine', 'generic-refinery']) {
        for (const system of ['argent', 'redwake', 'serein']) {
            paintStation(panelMesh, stationFinish('concord', 0, type), system);
            assert.ok(Math.max(panel.color.r, panel.color.g, panel.color.b) <= ceiling + 1e-12);
            assert.equal(panel.map, atlas);
        }
    }
});

for (const design of Object.values(GENERIC_STATION_PORTS)) {
    const location = LOCATIONS[careerPortId(design.id)];
    const {id, systemId, stationTemplate, stationLayout, faction, assemblyHull} = location;
    const {trafficHulls} = design;
    const layoutVariant = stationLayout && stationLayout !== stationTemplate;
    test(`${id}: shared fittings and both finishes keep every active route clear`, async () => {
        assert.ok(dockLocationIdsForSystem(systemId).includes(id));
        if (layoutVariant) {
            const original = Object.values(GENERIC_STATION_PORTS).find(port =>
                port.stationTemplate === stationTemplate && !port.stationLayout);
            assert.ok(original && stationModelId(original) !== stationModelId(location));
        }
        assert.notEqual(stationFinishIndex(id, 4242), stationFinishIndex(id, 4243));
        assert.notDeepEqual(stationFinish(faction, 0, stationTemplate), stationFinish(faction, 1, stationTemplate));
        const model = stationModel(id);
        const fittings = addStationDressing(model, faction, 0, 0, stationTemplate);
        assert.ok(fittings.getObjectByName('Corrugated freight containers')?.count > 0);
        if (['generic-fortress', 'generic-garrison'].includes(stationTemplate))
            assert.ok(fittings.getObjectByName('Station point-defence mount'));
        assert.equal(addStationDressing(model, faction), fittings);
        // New exports record the deck floor and clearance in normalized units.
        for (const [index, bay] of STATION_TEMPLATES[stationModelId(location)].bays.entries()) {
            const name = `socket_dock_${String(index + 1).padStart(2,'0')}`;
            const socket = model.getObjectByName(name)?.userData.dockSocket;
            if (!layoutVariant && !Number.isFinite(socket?.floorHeight)) continue;
            assert.ok(Number.isFinite(socket?.floorHeight), `${id} has a measured deck at ${name}`);
            const measured = [socket.position[0], socket.floorHeight, socket.position[2],
                ...socket.outward, socket.clearWidth, socket.clearInwardLength];
            const configured = [...bay.position, ...bay.outward, bay.width, bay.depth];
            measured.forEach((value, coordinate) =>
                assert.ok(Math.abs(value - configured[coordinate]) < .002, `${id} ${name} coordinate ${coordinate}`));
        }
        if (assemblyHull) {
            const seat = await loadStationAssemblyShip(model, location, modelGeometry);
            assert.ok(seat.children[0].children.length);
            const socket = model.getObjectByName('socket_service_ship_001');
            const center = seat.getWorldPosition(new THREE.Vector3());
            assert.ok(center.distanceTo(socket.getWorldPosition(new THREE.Vector3())) < 1e-5);
        }
        const origin = LOCATIONS[id].position;
        const collider = buildStationCollider(model, origin);
        for (const [hullId, def] of Object.entries(SHIPS).filter(([,ship])=>!ship.npcOnly)) {
            const variant = def.variant ?? hullId;
            assert.equal(fittedPlayerBerths(id,variant,collider).length,1,`player berth for ${hullId}`);
        }

        const position = new THREE.Vector3(), rotation = new THREE.Quaternion(), contact = {};
        const count = stationTrafficBerthCount(id);
        const checkedTraffic = layoutVariant && !trafficHulls.includes('atlas') ? [...trafficHulls, 'atlas'] : trafficHulls;
        for (let lane = 0; lane < count; lane++) for (const hullId of checkedTraffic) {
            const variant = SHIPS[hullId]?.variant ?? hullId;
            const hull = GameSession.prototype.npcHullExtents({variant});
            const ship = {hull:100, variant, stationTrafficLane:lane, position:[...stationApproach(id)], velocity:[0,0,0], rotation:[0,0,0,1]};
            const session = {ships:[ship], save:{world:{time:0}}, npcHullExtents:() => hull};
            assert.ok(reserveStationDock(session, ship, id));
            assert.equal(ship.stationDock.lane,lane);
            const phases = new Set();
            for (let step = 0; step < 2400 && ship.stationDock; step++) {
                const dt = .1;
                session.save.world.time += dt;
                updateStationDock(session,ship,dt);
                const phase = ship.stationDock?.phase ?? 'complete';
                phases.add(phase);
                assert.equal(shipVsStation(position.fromArray(ship.position),rotation.fromArray(ship.rotation),variant,
                    npcShipScaleForVariant(variant),collider,contact),false,`${variant}, berth ${lane}, ${phase}`);
            }
            assert.equal(ship.stationDockCompleted,id);
            for (const phase of ['landing','docked','launch','outbound','complete']) assert.ok(phases.has(phase),phase);
        }
    });
}

test('approaching a new port preloads its real bays before spawning traffic', () => {
    const location = LOCATIONS['march-crosswind-exchange'];
    const requested = [];
    const session = {
        save: {world:{time:0}},
        stationTrafficVisits: new Map(),
        renderer: {
            stationModelLoads: new Map(),
            stationColliders: new Map(),
            ensureStationModels(systemId, id) {
                requested.push([systemId,id]);
                this.stationModelLoads.set(id, Promise.resolve());
            },
        },
        spawnShip() { assert.fail('Traffic spawned before its bays loaded'); },
    };
    GameSession.prototype.updateTemplateTraffic.call(session,location,2000);
    GameSession.prototype.updateTemplateTraffic.call(session,location,2000);
    assert.deepEqual(requested,[[location.systemId,location.id]]);
});


test('queued Farwatch traffic waits above the gate until the departure clears its lane', () => {
    const id = careerPortId('farwatch-observatory');
    const gate = stationBerth(id).gate;
    const holding = stationApproach(id);
    assert.equal(holding[0],gate[0]);
    assert.equal(holding[2],gate[2]);
    assert.ok(holding[1] - gate[1] >= 150);
    const ships = Array.from({length:2}, () => ({
        hull:100, position:[...holding], velocity:[0,0,0], rotation:[0,0,0,1],
    }));
    const [departing, arriving] = ships;
    const session = {ships, save:{world:{time:0}}, npcHullExtents:() => [3,2,5]};
    assert.ok(reserveStationDock(session,departing,id,true));
    departing.stationDock.until = 0;
    let checkedBeyondGate = false;
    for (let step=0; step<1200 && departing.stationDock; step++) {
        session.save.world.time += .1;
        updateStationDock(session,departing,.1);
        if (!departing.stationDock) break;
        assert.equal(reserveStationDock(session,arriving,id),false);
        const fromGate = Math.hypot(...departing.position.map((x,i) => x-gate[i]));
        if (departing.stationDock.phase==='clearing' && fromGate>35) checkedBeyondGate = true;
    }
    assert.ok(checkedBeyondGate,'outbound ship owns the lane beyond turnout');
    assert.equal(departing.stationDockCompleted,id);
    assert.ok(Math.hypot(...departing.position.map((x,i) => x-gate[i]))>=150);
    assert.ok(reserveStationDock(session,arriving,id));
    assert.equal(arriving.stationDock.lane,0);
    assert.deepEqual(arriving.position,holding);
});
