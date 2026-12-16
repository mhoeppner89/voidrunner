import test from 'node:test';
import assert from 'node:assert/strict';
import { LOCATIONS, SHIPS } from '../../src/game/data.js';
import { SECTOR_LOCATIONS } from '../../src/game/sectorLocations.js';
import { addStationDressing } from '../../src/game/stationDressing.js';
import { createTransferFixtures } from '../../src/game/marchScenery.js';
import { loadStationAssemblyShip } from '../../src/game/render.js';
import { stationYaw } from '../../src/game/stationOrientation.js';
import { modelGeometry, stationModel } from '../helpers/station-model.mjs';
import { buildStationCollider } from '../../src/game/stationCollision.js';
import { fittedPlayerBerths } from '../../src/game/shipLanding.js';
import { stationTrafficBerthCount } from '../../src/game/stationTraffic.js';

for (const port of Object.values(SECTOR_LOCATIONS).filter(l => l.kind === 'station')) {
    test(port.id + ' has an accessible deck for each player hull', async () => {
        const mesh = stationModel(port.id);
        if (port.stationTemplate) addStationDressing(mesh,port.faction,0,0,port.stationTemplate,port);
        if (port.assemblyHull) await loadStationAssemblyShip(mesh,port,modelGeometry);
        if (port.berthClasses.some(type => type !== 'pad')) {
            const rigs = createTransferFixtures(port);
            rigs.scale.setScalar(1 / mesh.scale.x);
            rigs.rotation.y = -stationYaw(port.id);
            mesh.add(rigs);
        }
        const collider = buildStationCollider(mesh, port.position);
        const host = LOCATIONS[port.placement.anchorId];
        for (const [id,ship] of Object.entries(SHIPS).filter(([,ship])=>!ship.npcOnly)) {
            const berths = fittedPlayerBerths(port.id, ship.variant ?? id, collider);
            assert.ok(berths.length, id);
            if (host?.kind === 'planet') for (const berth of berths) {
                for (const point of [berth.pad,berth.gate]) {
                    assert.ok(Math.hypot(...point.map((x,i) => x - host.position[i])) > host.radius + 25,
                        id + ' approach crosses ' + host.name);
                }
            }
        }
        assert.ok(stationTrafficBerthCount(port.id) >= 1);
    });
}
