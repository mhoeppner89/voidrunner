import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stationModel } from '../helpers/station-model.mjs';
import { LOCATIONS, SHIPS, dockLocationIdsForSystem } from '../../src/game/data.js';
import { GENERIC_STATION_PORTS } from '../../src/game/genericStationPorts.js';
import { stationBerth, stationTrafficBerthCount, reserveStationDock, updateStationDock } from '../../src/game/stationTraffic.js';
import { fittedPlayerBerths } from '../../src/game/shipLanding.js';
import { shipVsStation } from '../../src/game/shipCollision.js';
import { addStationDressing, stationFinish, stationFinishIndex } from '../../src/game/stationDressing.js';
import { buildStationCollider } from '../../src/game/stationCollision.js';
import { GameSession } from '../../src/game/game.js';
import { npcShipScaleForVariant } from '../../src/game/render.js';

for (const {id, systemId, faction, trafficHulls} of Object.values(GENERIC_STATION_PORTS)) {
    test(`${id}: shared fittings and both finishes keep every active route clear`, () => {
        assert.ok(dockLocationIdsForSystem(systemId).includes(id));
        assert.notEqual(stationFinishIndex(id, 4242), stationFinishIndex(id, 4243));
        assert.notDeepEqual(stationFinish(faction, 0), stationFinish(faction, 1));
        const model = stationModel(id);
        const fittings = addStationDressing(model, faction);
        assert.ok(fittings.getObjectByName('Corrugated freight containers')?.count > 0);
        assert.equal(Boolean(fittings.getObjectByName('Station point-defence mount')), faction === 'concord');
        assert.equal(addStationDressing(model, faction), fittings);
        const origin = LOCATIONS[id].position;
        const collider = buildStationCollider(model, origin);
        for (const [hullId, def] of Object.entries(SHIPS)) {
            const variant = def.variant ?? hullId;
            assert.equal(fittedPlayerBerths(id,variant,collider).length,1,`player berth for ${hullId}`);
        }

        const position = new THREE.Vector3(), rotation = new THREE.Quaternion(), contact = {};
        const count = stationTrafficBerthCount(id);
        for (let lane = 0; lane < count; lane++) for (const hullId of trafficHulls) {
            const variant = SHIPS[hullId]?.variant ?? hullId;
            const hull = GameSession.prototype.npcHullExtents({variant});
            const gate = stationBerth(id, 0, hull[1]).gate;
            const ship = {hull:100, variant, stationTrafficLane:lane, position:[...gate], velocity:[0,0,0], rotation:[0,0,0,1]};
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
    const location = LOCATIONS['crosswind-exchange'];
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
