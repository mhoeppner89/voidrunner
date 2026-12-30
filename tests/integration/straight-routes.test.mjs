import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Quaternion, Vector3} from 'three';
import {fieldWorld} from '../helpers/field-world.mjs';
import {stationModel} from '../helpers/station-model.mjs';
import {DOCK_LOCATION_IDS, LOCATIONS, navLocationIdsForSystem} from '../../src/game/data.js';
import {ROUTE_IDS, SYSTEM_IDS} from '../../src/game/galaxy.js';
import {gateNormal} from '../../src/game/gateGeometry.js';
import {playerBerths} from '../../src/game/playerDocking.js';
import {buildStationCollider, segmentStationHit} from '../../src/game/stationCollision.js';

const landmarks = new Set(['wardline-minefield', 'wardline:picket-recorder', 'keelworks:battleship-berth', 'coppercut:crucible','keelworks:outer-ice-belt','kestrel-gap:kestrel-belt']);
const isDeparture = site => DOCK_LOCATION_IDS.includes(site.id) || site.kind === 'jump-point';

// A straight departure from a pad or gate may be needed to clear the hull
// before engaging the drive. Never search for a sideways bypass here.
test('outside Helios Verge each port and gate has direct courses to the other ports, gates and survey targets', t => {
    const session = fieldWorld(718);
    session.arena = undefined;
    delete session.activeDockObstacle;
    session.renderer.stationColliders = new Map();
    session.save.world.discoveredRouteIds = ROUTE_IDS.slice();
    const player = session.save.player;
    player.dockedAt = undefined;
    let count = 0, immediate = 0;
    const blocked = [];
    for (const system of SYSTEM_IDS) {
        if (system === 'helios-verge') continue;
        player.systemId = system;
        session.renderer.stationColliders.clear();
        const sites = navLocationIdsForSystem(system).map(id => LOCATIONS[id]);
        const targets = sites.filter(site => isDeparture(site) || site.scanRouteId || landmarks.has(site.id));
        for (const origin of sites.filter(isDeparture)) {
            const station = origin.kind === 'station';
            const mesh = station && buildStationCollider(stationModel(origin.id), origin.position);
            if (mesh) session.renderer.stationColliders.set(origin.id, mesh);
            const pads = station ? Math.max(1, playerBerths(origin.id).length) : 1;
            for (let pad = 0; pad < pads; pad++) {
                const out = new Vector3(0, 0, -1);
                const start = new Vector3(...origin.position);
                if (origin.kind === 'jump-point') {
                    gateNormal(origin, out).negate();
                    start.addScaledVector(out, origin.discoveryRouteId ? Math.max(180, origin.radius * .82) : 100);
                } else {
                    player.stationPadIndex = pad;
                    session.positionForLaunch(origin.id);
                    start.fromArray(player.position);
                    out.applyQuaternion(new Quaternion(...player.rotation));
                }
                let pending = targets.filter(site => site !== origin);
                count += pending.length;
                for (const distance of [0, 100, 250, 500, 750, 1000]) {
                    const point = start.clone().addScaledVector(out, distance);
                    if (distance && (session.lineBlocked(start, point) ||
                        (mesh && segmentStationHit(start, point, mesh, true) !== undefined))) break;
                    player.position = point.toArray();
                    session.updateActiveInstance(true);
                    const remaining = pending.filter(site => session.hyperdriveBlockReason(site, true));
                    if (!distance) immediate += pending.length - remaining.length;
                    pending = remaining;
                    if (!pending.length) break;
                }
                for (const site of pending) blocked.push([origin.id, pad, site.id]);
            }
        }
    }
    t.diagnostic(`${immediate} of ${count} routes clear immediately`);
    assert.ok(count >= 1249);
    assert.deepEqual(blocked, []);
});
