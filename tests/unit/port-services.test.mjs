import test from 'node:test';
import assert from 'node:assert/strict';
import {COMMODITIES, DOCK_LOCATION_IDS, LOCATIONS, MARKET_LOCATION_IDS, commodityIds} from '../../src/game/data.js';
import {marketLists} from '../../src/game/economy.js';
import {careerEquipmentTier} from '../../src/game/careerDanger.js';
import {BASE_OUTFIT_ITEMS, itemAvailable, shopEquipmentStock, shopItemTiers} from '../../src/game/outfitting.js';
import {equipmentFitsMount, inventoryMounts, shopEquipmentTiers, specialEquipmentOffers} from '../../src/game/equipmentInventory.js';
import {PLAYER_FLYABLE_HULLS} from '../../src/game/shipPool.js';

const docks = size => DOCK_LOCATION_IDS.filter(id => LOCATIONS[id].portSize === size);
const staples = ['water', 'food', 'medicine'];
const legal = commodityIds.filter(g => COMMODITIES[g].legal);

test('authored yards, bars and garrisons determine size before universal services', () => {
    assert.deepEqual(['hub','port','outpost'].map(size => docks(size).length), [18,28,43]);
    assert.deepEqual(MARKET_LOCATION_IDS, DOCK_LOCATION_IDS);
    assert.equal(LOCATIONS.cairn.portSize, 'port');
    assert.equal(LOCATIONS.cairn.services.missions, false);
    assert.equal(LOCATIONS['march-resolute-garrison'].portSize, 'port');
    assert.equal(LOCATIONS['gatehouse-twelve'].portSize, 'outpost');
    assert.equal(LOCATIONS.shardbelt.portSize, undefined);
    for (const id of DOCK_LOCATION_IDS) {
        const {services,portSize} = LOCATIONS[id];
        assert.ok(services.market && services.outfitting && services.ordnance && services.repair, id);
        assert.equal(portSize === 'hub', !!services.shipyard, id);
        if (services.bar) assert.notEqual(portSize, 'outpost', id);
    }
});

test('local staples, exports, guilds, imports, relief desks and gold limits', () => {
    for (const id of DOCK_LOCATION_IDS) {
        const {portSize, marketBias = {}, guilds, economy, systemId} = LOCATIONS[id];
        const listed = legal.filter(g => marketLists(id, g));
        assert.ok(listed.length >= {hub:8, port:6, outpost:4}[portSize], id);
        assert.ok(staples.every(g => listed.includes(g)), id);
        assert.equal(listed.includes('gold'), guilds.includes('mining') && economy?.ore < 1, id);
        assert.ok(marketLists(id, 'arms'));
        const ordinary = legal.filter(g => g !== 'gold');
        if (portSize === 'hub') assert.ok(ordinary.every(g => listed.includes(g)), id);
        const exports = ordinary.filter(g => marketBias[g] >= 6).sort((a,b) => marketBias[b] - marketBias[a]);
        if (portSize === 'outpost') {
            assert.ok(exports.slice(0,2).every(g => listed.includes(g)), id);
            assert.ok(listed.length < ordinary.length);
        } else if (portSize === 'port') {
            const imports = ordinary.filter(g => marketBias[g] < 0).sort((a,b) => marketBias[a] - marketBias[b]);
            assert.ok([...exports,...imports.slice(0,2)].every(g => listed.includes(g)), id);
            if (guilds.includes('merchant')) assert.ok(listed.includes('electronics') && listed.includes('machinery'), id);
            if (guilds.includes('salvage')) assert.ok(listed.includes('scrap'), id);
            if (guilds.includes('mining')) assert.ok(listed.includes('ore'), id);
        }
        if (systemId === 'triskel') assert.ok(listed.includes('machinery'), id);
        if (systemId === 'ironlock') assert.ok(listed.includes('electronics'), id);
    }
    assert.ok(marketLists('march-cipher-relay','electronics'));
    assert.ok(marketLists('ember-drift-ember-quarry','ore'));
    assert.ok(!marketLists('shepherd','electronics'));
});

test('dealer tiers use authored danger, legacy floors and tier I drones', () => {
    const player = {shipId:'wayfarer'};
    for (const id of DOCK_LOCATION_IDS) {
        const {portSize,security} = LOCATIONS[id];
        const floor = ['rook','argent','league-yard','haven','cinderfall'].includes(id) ? 3
            : ['helix','azure','vesper','blackglass'].includes(id) ? 2 : 1;
        const max = Math.max(careerEquipmentTier(security), floor);
        assert.deepEqual(shopEquipmentTiers(id), [1,2,3].filter(t => t <= max && !(portSize === 'outpost' && max === 3 && t === 2)), id);
        assert.deepEqual(shopItemTiers(BASE_OUTFIT_ITEMS['pdc-drone'],id), [1]);
        if (portSize !== 'outpost') assert.deepEqual(shopEquipmentStock(player,id),
            Object.values(BASE_OUTFIT_ITEMS).filter(base => itemAvailable(player,base,id)), id);
    }
    assert.deepEqual(shopEquipmentTiers('blackglass'), [1,2,3]);
    assert.deepEqual(shopEquipmentTiers('shepherd'), [1,2]);
    assert.deepEqual(shopEquipmentTiers('slatefall-slatefall-quarry'), [1,3]);
    assert.equal(itemAvailable(player,'mortar','helix'), false);
    assert.equal(itemAvailable(player,'mortar','haven'), true);
    assert.equal(itemAvailable(player,'countermeasures','haven'), false);
    assert.equal(itemAvailable(player,'cargo-pods','shepherd'), false);
});

test('outposts rotate eight distinct base parts with compatible choices for every active hull', () => {
    for (const shipId of PLAYER_FLYABLE_HULLS) {
        const player = {shipId}, mounts = inventoryMounts(shipId);
        for (const [seed,id] of docks('outpost').entries()) {
            const world = {seed,time:seed*1800};
            const stock = shopEquipmentStock(player,id,world);
            assert.equal(new Set(stock).size,8,id);
            assert.ok(stock.every(item => !item.lootOnly && itemAvailable(player,item,id)));
            assert.deepEqual(shopEquipmentStock(player,id,{seed,time:world.time+1799}),stock);
            assert.notDeepEqual(shopEquipmentStock(player,id,{seed,time:world.time+1800}),stock);
            for (const category of ['gun','launcher','defense','power','drive']) {
                const fits = base => base.category === category && mounts.some(slot => equipmentFitsMount(base,slot));
                if (Object.values(BASE_OUTFIT_ITEMS).some(base => fits(base) && itemAvailable(player,base,id)))
                    assert.ok(stock.some(fits),[id,shipId,category].join('/'));
            }
        }
    }
});

test('special frequency, slots and grades over 10,000 periods per size', () => {
    for (const [id,chance,slots,rare,epic] of [['rook',.7,2,.24,.06],['cairn',.5,1,.15,0],['shepherd',.3,1,0,0]]) {
        const counts = {uncommon:0, rare:0, epic:0};
        let total = 0;
        for (let period = 0; period < 10000; period++) {
            const offers = specialEquipmentOffers({},id,{seed:718,time:1800*period});
            if (!offers.length) continue;
            assert.equal(offers.length,slots,id);
            for (const {baseId,tier,rarity} of offers) {
                assert.ok(Object.hasOwn(counts,rarity));
                assert.ok(!BASE_OUTFIT_ITEMS[baseId].lootOnly && shopEquipmentTiers(id).includes(tier));
                counts[rarity]++;
                total++;
            }
        }
        assert.ok(Math.abs(total / slots / 10000 - chance) < .02, id);
        for (const [grade,rate] of Object.entries({rare,epic}))
            assert.ok(rate ? Math.abs(counts[grade] / total - rate) < .02 : counts[grade] === 0, id);
    }
});
