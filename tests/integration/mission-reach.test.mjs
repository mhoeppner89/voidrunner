import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createNewSave} from '../../src/game/save.js';
import {createOutfittingState} from '../../src/game/outfitting.js';
import {LOCATIONS, MISSION_LOCATION_IDS, DOCK_LOCATION_IDS} from '../../src/game/data.js';
import {SYSTEMS, JUMP_ROUTES, systemHops} from '../../src/game/galaxy.js';
import {generateMissionOffers, contractDangerCeiling} from '../../src/game/missions.js';
import {SYNDICATE_DEN_FAVOR} from '../../src/game/economy.js';

test('freight, dark runs and unreserved warrants follow the reach roll and favour nearby sectors', () => {
    const save = createNewSave(317);
    save.world.underworld = {helix: SYNDICATE_DEN_FAVOR};
    const home = SYSTEMS[LOCATIONS.helix.systemId];
    const neighbours = new Set();
    for (const route of JUMP_ROUTES) {
        const ends = [route.fromSystemId, route.toSystemId].map(id => SYSTEMS[id].sectorId);
        if (ends.includes(home.sectorId)) neighbours.add(ends.find(id => id !== home.sectorId));
    }
    const counts = new Map();
    let remote = 0, near = 0, far = 0;
    for (let cycle = 0; cycle < 500; cycle++) {
        const board = generateMissionOffers('helix', save, 12, cycle);
        const warrants = board.filter(m => !m.authored && m.kind === 'bounty');
        assert.equal(LOCATIONS[warrants.at(-2).targetZone].systemId, home.id);
        const outbound = SYSTEMS[LOCATIONS[warrants.at(-1).targetZone].systemId];
        assert.equal(outbound.sectorId, home.sectorId);
        assert.notEqual(outbound.id, home.id);
        for (const m of board) {
            if (m.authored || !['delivery','transport','smuggle','bounty'].includes(m.kind) || warrants.slice(-2).includes(m)) continue;
            const zone = LOCATIONS[m.targetZone ?? m.destination];
            if (m.kind === 'smuggle') assert.notEqual(zone.id, 'rook');
            const sector = SYSTEMS[zone.systemId].sectorId;
            const bucket = zone.systemId === home.id ? 0 : sector === home.sectorId ? 1 : 2;
            if (!counts.has(m.kind)) counts.set(m.kind, [0,0,0]);
            counts.get(m.kind)[bucket]++;
            if (bucket === 2) {
                remote++;
                if (neighbours.has(sector)) near++;
                if (systemHops(home.id, zone.systemId) >= 8) far++;
            }
        }
    }
    assert.equal(counts.size, 4);
    for (const [kind, totals] of counts) {
        const n = totals.reduce((a,b) => a+b);
        [.6,.3,.1].forEach((share,i) => assert.ok(Math.abs(totals[i]/n-share)<.05, kind + ' ' + totals));
    }
    assert.ok(near > remote * .5);
    assert.ok(far < remote * .25);
});

test('ship fit changes the ceiling and stronger pilots see more Helios to Redwake freight', () => {
    const save = createNewSave(724);
    let starterShare;
    for (const [hull, ceiling] of [['wayfarer',.45], ['talon',.7], ['lancer',1]]) {
        if (hull !== 'wayfarer') {
            save.player.shipId = hull;
            save.player.outfitting = createOutfittingState([hull]);
        }
        assert.equal(contractDangerCeiling(save.player), ceiling);
        if (hull === 'talon') {
            save.player.outfitting.loadouts.talon.utility[0] = 'fire-control';
            const upgraded = contractDangerCeiling(save.player);
            assert.ok(upgraded > ceiling && upgraded < 1);
            continue;
        }
        let redwake = 0, freight = 0;
        for (let cycle = 0; cycle < 2000; cycle++) {
            for (const m of generateMissionOffers('helix', save, 7, cycle)) {
                if (m.authored || !['transport','delivery'].includes(m.kind)) continue;
                freight++;
                if (SYSTEMS[LOCATIONS[m.destination].systemId].sectorId === 'redwake-expanse') redwake++;
            }
        }
        const share = redwake / freight;
        if (hull === 'wayfarer') {
            starterShare = share;
            assert.ok(share > 0 && share < .01, String(share));
        } else assert.ok(share > starterShare * 2, String(share));
    }
});

test('single-port boards fill all seven slots and preserve the local warrant at a site', () => {
    const save = createNewSave(729);
    const ports = MISSION_LOCATION_IDS.filter(port => !DOCK_LOCATION_IDS.some(other =>
        port !== other && LOCATIONS[port].systemId === LOCATIONS[other].systemId));
    assert.ok(ports.length);
    for (const port of ports) {
        const board = generateMissionOffers(port, save, 7, 10);
        assert.deepEqual(generateMissionOffers(port, save, 7, 10), board);
        const work = board.filter(m => !m.authored && m.kind !== 'race');
        assert.ok(work.length >= 7, port);
        assert.ok(work.some(m => m.kind === 'bounty' && LOCATIONS[m.targetZone].systemId === LOCATIONS[port].systemId), port);
    }
});
