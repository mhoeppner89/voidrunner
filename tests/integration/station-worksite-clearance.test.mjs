import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {deckFits, layouts, surveyStation, wallFits} from '../../tools/assets/fit-station-worksites.mjs';
import {STATION_WORKSITES} from '../../src/game/stationWorksites.generated.js';
import {segmentStationHit} from '../../src/game/stationCollision.js';

// Measure every site again on the shipping mesh with its dressing, parked
// hulls, lanes, moorings, launch and radar. A changed station has to be refitted.
for (const id of layouts.keys()) test(`${id}: works stand on real plating, clear of traffic`, async () => {
    const s = await surveyStation(id), plan = STATION_WORKSITES[id];
    assert.ok(Math.abs(plan.metres - s.unit) < .001, 'the station changed size');
    const point = (x, y, z) => new THREE.Vector3(x, y, z).multiplyScalar(s.unit), feet = [];
    for (const [kind, x, y, z, yaw, ...size] of plan.sites) {
        const at = point(x, y, z), a = yaw * Math.PI / 180, name = `${kind} at ${[x, y, z]}`;
        const fits = kind === 'patch' ? wallFits({point: at, normal: new THREE.Vector3(Math.sin(a), 0, Math.cos(a))}, size, s, .32)
            : deckFits({point: at, yaw: kind === 'mast' ? 0 : a}, size, s, .32);
        assert.ok(fits, name);
        const reach = kind === 'mast' ? 2 : Math.hypot(size[0], size[1]) / 2;
        for (const other of feet) assert.ok(other.at.distanceTo(at) > other.reach + reach, `${name} meets ${other.name}`);
        feet.push({at, reach, name});
    }
    for (const [x, y, z] of plan.pools) {
        const at = point(x, y, z), t = segmentStationHit(at.clone().setY(at.y + 1), at.clone().setY(at.y - 1), s.hull);
        assert.ok(Math.abs(t * 2 - 1) < .05, 'work light lies on the deck');
    }
});
