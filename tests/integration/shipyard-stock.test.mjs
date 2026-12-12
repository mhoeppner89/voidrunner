import test from 'node:test';import assert from 'node:assert/strict';
import {SHIPS,LOCATIONS} from '../../src/game/data.js';
import {careerRegion,TIER_II_DANGER} from '../../src/game/careerDanger.js';

const yards = Object.values(LOCATIONS).filter(location => location.services?.shipyard);
const sellers = shipId => yards.filter(location => (location.shipsForSale ?? []).includes(shipId));

test('every purchasable hull has a dealer', () => {
    for (const [id, ship] of Object.entries(SHIPS)) {
        if (id === 'wayfarer') continue;
        assert.ok(sellers(id).length, `${ship.name} is sold nowhere`);
    }
});

test('tier III hulls are sold only in systems of tier II danger or worse', () => {
    for (const location of yards) {
        const danger = careerRegion(location.systemId).danger;
        for (const id of location.shipsForSale ?? []) {
            if (SHIPS[id].tier < 3) continue;
            assert.ok(danger >= TIER_II_DANGER, `${SHIPS[id].name} at ${location.id} (${location.systemId} ${danger})`);
        }
    }
});

test('Alliance-built hulls are sold in Acheron space', () => {
    for (const id of ['speedster', 'legionary', 'andromeda', 'torsas', 'astra'])
        for (const location of sellers(id))
            assert.equal(location.faction ?? location.factionId, 'alliance', `${SHIPS[id].name} at ${location.id}`);
});
