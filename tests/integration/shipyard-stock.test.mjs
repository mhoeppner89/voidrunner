import test from 'node:test';import assert from 'node:assert/strict';
import {SHIPS,LOCATIONS} from '../../src/game/data.js';
import {careerRegion,TIER_II_DANGER} from '../../src/game/careerDanger.js';

const yards = Object.values(LOCATIONS).filter(location => location.services?.shipyard);
const sellers = shipId => yards.filter(location => (location.shipsForSale ?? []).includes(shipId));

test('every purchasable hull has a dealer', () => {
    for (const [id, ship] of Object.entries(SHIPS)) {
        if (ship.npcOnly) { assert.equal(sellers(id).length,0,id); continue; }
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

test('Alliance-built hulls are sold in Acheron space, and the Loki also at home', () => {
    for (const id of ['speedster', 'legionary', 'andromeda', 'torsas', 'astra'])
        for (const location of sellers(id)) {
            if (id === 'speedster' && location.systemId === 'helios-verge') continue;
            assert.equal(location.faction ?? location.factionId, 'alliance', `${SHIPS[id].name} at ${location.id}`);
        }
});

test('home yards sell the first purchase: tier I hulls and the Mercury at Rook (owner)', () => {
    const home = yards.filter(location => location.systemId === 'helios-verge');
    const stock = new Set(home.flatMap(location => location.shipsForSale ?? []));
    assert.deepEqual([...stock].sort(), ['scrapper', 'speedster', 'talon']);
    for (const location of home)
        for (const id of location.shipsForSale ?? [])
            assert.ok(SHIPS[id].tier === 1 || id === 'talon' && location.id === 'rook', `${SHIPS[id].name} at ${location.id}`);
    assert.equal(SHIPS.speedster.price, 50000);
    assert.ok(SHIPS.wayfarer.starter && !sellers('wayfarer').length, 'the Hestia is the unsold family starter');
});
